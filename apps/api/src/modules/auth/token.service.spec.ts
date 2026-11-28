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
  async update(where: Partial<RefreshToken>, patch: Partial<RefreshToken>) {
    for (const r of this.rows) {
      const match = Object.entries(where).every(([k, v]) => (r as never)[k] === v);
      if (match) Object.assign(r, patch);
    }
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

  it('dùng lại token đã xoay → ReuseDetectedError và thu hồi cả family', async () => {
    const first = await service.issue(7, meta);
    const second = await service.rotate(first.token, meta);
    await expect(service.rotate(first.token, meta)).rejects.toBeInstanceOf(ReuseDetectedError);
    await expect(service.rotate(second.token, meta)).rejects.toBeInstanceOf(ReuseDetectedError);
    expect(repo.rows.every((r) => r.revokedAt)).toBe(true);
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
