import { Injectable, Optional } from '@nestjs/common';
import { RealtimeGateway } from '../realtime/realtime.gateway.js';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { IsNull, LessThan, Repository } from 'typeorm';
import { randomToken, sha256 } from '../../common/utils/hash.js';
import { RefreshToken } from './entities/refresh-token.entity.js';

export { sha256 };

export const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 ngày

export class InvalidRefreshTokenError extends Error {}
/** Token đã bị xoay mà vẫn có người dùng lại → dấu hiệu bị đánh cắp. */
export class ReuseDetectedError extends Error {}
/** Token vừa bị xoay trong khoảng này mà bị gửi lại → coi là gửi trùng / mất response, vẫn cấp token mới. */
export const CONCURRENT_GRACE_MS = 20_000;

/** Chỉ thu hồi token còn hiệu lực: không ghi đè thời điểm/lý do của token đã xoay trước đó. */
const REVOKE = () => ({ revokedAt: new Date(), revokeReason: 'REVOKED' as const });

type Meta = { ip?: string | null; userAgent?: string | null };

@Injectable()
export class TokenService {
  constructor(
    @InjectRepository(RefreshToken) private readonly repo: Repository<RefreshToken>,
    @Optional() private readonly realtime?: RealtimeGateway,
  ) {}

  /** Phát refresh token mới. familyId không truyền = lần đăng nhập mới. */
  async issue(userId: number, meta: Meta, familyId: string = randomUUID()) {
    const token = randomToken();
    const row = await this.repo.save(
      this.repo.create({
        userId,
        tokenHash: sha256(token),
        familyId,
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
        ip: meta.ip ?? null,
        userAgent: meta.userAgent ?? null,
      }),
    );
    return { token, row };
  }

  /**
   * Xoay vòng: "giành" token cũ bằng MỘT câu UPDATE có điều kiện `revoked_at IS NULL`.
   * PostgreSQL khóa dòng khi UPDATE → 2 request cùng lúc thì chỉ 1 request cập nhật được (affected = 1).
   * - Giành được: phát token mới cùng family.
   * - Token vừa bị XOAY < 20 giây ("reuse interval", giống Auth0): nhiều tab cùng làm mới, hoặc response
   *   làm mới bị mất (F5 liên tục, mạng chập) nên trình duyệt chưa có cookie mới → vẫn cấp token mới cùng family.
   *   Trừ khi family đã bị thu hồi (đăng xuất / đổi mật khẩu / bị khóa) → không cho vượt.
   * - Token đã bị xoay từ lâu mà vẫn bị dùng: dấu hiệu bị đánh cắp → thu hồi MỌI token của user.
   */
  async rotate(token: string, meta: Meta): Promise<{ token: string; userId: number; familyId: string }> {
    const tokenHash = sha256(token);
    const claimed = await this.repo.update({ tokenHash, revokedAt: IsNull() }, { revokedAt: new Date(), revokeReason: 'ROTATED' });
    const current = await this.repo.findOne({ where: { tokenHash } });
    if (!current) throw new InvalidRefreshTokenError();

    if (!claimed.affected) {
      // Token đã bị thu hồi chủ động (đăng xuất, đổi mật khẩu, bị khóa) → chỉ là token hết hiệu lực
      if (current.revokeReason !== 'ROTATED') throw new InvalidRefreshTokenError();
      const sinceRevoked = Date.now() - (current.revokedAt?.getTime() ?? 0);
      if (sinceRevoked < CONCURRENT_GRACE_MS) {
        if (current.expiresAt.getTime() <= Date.now()) throw new InvalidRefreshTokenError();
        return { ...(await this.issueIfFamilyAlive(current.userId, current.familyId, meta)), familyId: current.familyId };
      }
      await this.revokeAllForUser(current.userId);
      throw new ReuseDetectedError();
    }
    if (current.expiresAt.getTime() <= Date.now()) throw new InvalidRefreshTokenError();

    const next = await this.issueIfFamilyAlive(current.userId, current.familyId, meta);
    await this.repo.update({ id: current.id }, { replacedById: next.rowId });
    return { token: next.token, userId: current.userId, familyId: current.familyId };
  }

  /**
   * Family đã có token bị thu hồi chủ động (đăng xuất / đổi mật khẩu / khóa) = phiên đó đã kết thúc → không cấp nữa.
   * Kiểm tra cả TRƯỚC và SAU khi cấp: nếu một lần đăng xuất chen vào đúng giữa, token vừa cấp bị thu hồi ngay.
   */
  private async issueIfFamilyAlive(userId: number, familyId: string, meta: Meta) {
    const killed = () => this.repo.existsBy({ familyId, revokeReason: 'REVOKED' });
    if (await killed()) throw new InvalidRefreshTokenError();
    const next = await this.issue(userId, meta, familyId);
    if (await killed()) {
      await this.repo.update({ id: next.row.id, revokedAt: IsNull() }, REVOKE());
      throw new InvalidRefreshTokenError();
    }
    return { token: next.token, userId, rowId: next.row.id };
  }

  /** Đăng xuất: thu hồi CẢ family của token (gồm các token "anh em" sinh ra trong cửa sổ 20 giây). */
  async revokeFamilyOf(token: string): Promise<void> {
    const row = await this.repo.findOne({ where: { tokenHash: sha256(token) } });
    if (row) await this.revokeFamily(row.familyId);
  }

  async revoke(token: string): Promise<void> {
    await this.repo.update({ tokenHash: sha256(token), revokedAt: IsNull() }, REVOKE());
  }

  /** Kết thúc 1 phiên (đăng xuất) + ngắt socket realtime của đúng phiên đó. */
  async revokeFamily(familyId: string): Promise<void> {
    await this.repo.update({ familyId, revokedAt: IsNull() }, REVOKE());
    this.realtime?.disconnectSession(familyId);
  }

  /** Thu hồi mọi phiên (khóa tài khoản, đặt lại mật khẩu, token bị đánh cắp) + ngắt socket realtime đang mở. */
  async revokeAllForUser(userId: number): Promise<void> {
    await this.repo.update({ userId, revokedAt: IsNull() }, REVOKE());
    this.realtime?.disconnectUser(userId);
  }

  /** 3h sáng mỗi ngày: dọn token đã hết hạn quá 1 ngày. */
  @Cron('0 3 * * *', { timeZone: 'Asia/Ho_Chi_Minh' })
  async purgeExpired(): Promise<number> {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const r = await this.repo.delete({ expiresAt: LessThan(cutoff) });
    await this.repo.manager.query(`DELETE FROM email_tokens WHERE expires_at < $1`, [cutoff]);
    return r.affected ?? 0;
  }
}
