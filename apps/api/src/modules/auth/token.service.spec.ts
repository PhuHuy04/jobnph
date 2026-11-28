import { RefreshToken } from './entities/refresh-token.entity.js';
import {
  InvalidRefreshTokenError,
  ReuseDetectedError,
  TokenService,
  sha256,
} from './token.service.js';

/** Repository giả lưu trong bộ nhớ — chỉ cài những hàm TokenService dùng. */
class FakeRepo {
  rows: RefreshToken[] = [];
  private seq = 1;
  create(data: Partial<RefreshToken>) {
    return Object.assign(new RefreshToken(), data);
  }
  async save(row: RefreshToken) {
    if (!row.id) row.id = this.seq++;
    if (!this.rows.includes(row)) this.rows.push(row);
    return row;
  }
  async findOne({ where }: { where: Partial<RefreshToken> }) {
    return this.rows.find((r) => r.tokenHash === where.tokenHash) ?? null;
  }
  /** Giống UPDATE của DB: hỗ trợ điều kiện IsNull(), trả về số dòng bị ảnh hưởng. */
  async update(where: Partial<Record<keyof RefreshToken, unknown>>, patch: Partial<RefreshToken>) {
    let affected = 0;
    for (const r of this.rows) {
      const match = Object.entries(where).every(([k, v]) => {
        const cur = (r as unknown as Record<string, unknown>)[k];
        if (v && typeof v === 'object' && (v as { _type?: string })._type === 'isNull') return cur == null;
        return cur === v;
      });
      if (match) {
        Object.assign(r, patch);
        affected += 1;
      }
    }
    return { affected };
  }
  async existsBy(where: Partial<Record<keyof RefreshToken, unknown>>) {
    return this.rows.some((r) => Object.entries(where).every(([k, v]) => (r as unknown as Record<string, unknown>)[k] === v));
  }
}

describe('TokenService', () => {
  let repo: FakeRepo;
  let service: TokenService;
  const meta = { ip: '1.1.1.1', userAgent: 'vitest' };

  beforeEach(() => {
    repo = new FakeRepo();
    service = new TokenService(repo as never);
  });

  it('chỉ lưu hash của token, không lưu token gốc', async () => {
    const { token } = await service.issue(7, meta);
    expect(repo.rows[0].tokenHash).toBe(sha256(token));
    expect(repo.rows[0].tokenHash).not.toBe(token);
  });

  it('rotate trả token mới cùng family và thu hồi token cũ', async () => {
    const first = await service.issue(7, meta);
    const next = await service.rotate(first.token, meta);
    expect(next.userId).toBe(7);
    expect(next.token).not.toBe(first.token);
    expect(repo.rows[0].revokedAt).toBeInstanceOf(Date);
    expect(repo.rows[1].familyId).toBe(repo.rows[0].familyId);
  });

  it('dùng lại token vừa xoay (< 20 giây: nhiều tab cùng làm mới, hoặc response bị mất) → cấp token MỚI cùng family, không đăng xuất', async () => {
    const first = await service.issue(7, meta);
    const second = await service.rotate(first.token, meta);
    const again = await service.rotate(first.token, meta); // trình duyệt chưa kịp nhận cookie mới
    expect(again.userId).toBe(7);
    expect(again.token).not.toBe(second.token);
    expect(repo.rows.at(-1)!.familyId).toBe(repo.rows[0].familyId);
    // cả 2 token mới đều làm mới tiếp được
    await expect(service.rotate(second.token, meta)).resolves.toMatchObject({ userId: 7 });
    await expect(service.rotate(again.token, meta)).resolves.toMatchObject({ userId: 7 });
  });

  it('đã đăng xuất (family bị thu hồi) mà phát lại token cũ vừa xoay trong 20 giây → InvalidRefreshTokenError', async () => {
    const first = await service.issue(7, meta);
    const second = await service.rotate(first.token, meta);
    await service.revoke(second.token); // đăng xuất
    await expect(service.rotate(first.token, meta)).rejects.toBeInstanceOf(InvalidRefreshTokenError);
  });

  it('đăng xuất bằng 1 token thu hồi CẢ family (kể cả token anh em sinh trong 20 giây)', async () => {
    const first = await service.issue(7, meta);
    const second = await service.rotate(first.token, meta);
    const sibling = await service.rotate(first.token, meta);
    await service.revokeFamilyOf(second.token);
    await expect(service.rotate(sibling.token, meta)).rejects.toBeInstanceOf(InvalidRefreshTokenError);
  });

  it('dùng lại token đã xoay từ lâu → ReuseDetectedError và thu hồi MỌI token của user', async () => {
    const first = await service.issue(7, meta);
    const otherDevice = await service.issue(7, meta); // phiên đăng nhập khác
    const second = await service.rotate(first.token, meta);
    repo.rows[0].revokedAt = new Date(Date.now() - 5 * 60_000);
    await expect(service.rotate(first.token, meta)).rejects.toBeInstanceOf(ReuseDetectedError);
    // mọi token của user đều đã bị thu hồi → không token nào làm mới được nữa
    expect(repo.rows.every((r) => r.revokedAt)).toBe(true);
    await expect(service.rotate(second.token, meta)).rejects.toBeInstanceOf(Error);
    await expect(service.rotate(otherDevice.token, meta)).rejects.toBeInstanceOf(Error);
  });

  it('token hết hạn → InvalidRefreshTokenError', async () => {
    const first = await service.issue(7, meta);
    repo.rows[0].expiresAt = new Date(Date.now() - 1000);
    await expect(service.rotate(first.token, meta)).rejects.toBeInstanceOf(
      InvalidRefreshTokenError,
    );
  });

  it('token không tồn tại → InvalidRefreshTokenError', async () => {
    await expect(service.rotate('khong-co', meta)).rejects.toBeInstanceOf(InvalidRefreshTokenError);
  });
});
