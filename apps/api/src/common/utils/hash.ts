import { createHash, randomBytes } from 'node:crypto';

/** Chuỗi ngẫu nhiên an toàn (base64url) — dùng cho refresh token, token email. */
export const randomToken = (bytes = 48) => randomBytes(bytes).toString('base64url');

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** bcrypt cost: 10 ở môi trường thật, 4 khi test cho nhanh. */
export const bcryptRounds = () => (process.env.NODE_ENV === 'test' ? 4 : 10);
