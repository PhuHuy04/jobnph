import bcrypt from 'bcrypt';
import type { DataSource } from 'typeorm';
import { UserRole, UserStatus } from '../../src/common/enums.js';

export const DEFAULT_PASSWORD = 'Matkhau123';
let seq = 0;

/** Tạo user trực tiếp trong DB (nhanh, không qua API). */
export async function createUser(
  ds: DataSource,
  opts: {
    role?: UserRole;
    email?: string;
    password?: string;
    verified?: boolean;
    status?: UserStatus;
    fullName?: string;
  } = {},
): Promise<{ id: number; email: string; password: string }> {
  seq += 1;
  const email = opts.email ?? `user${seq}_${Date.now()}@test.vn`;
  const password = opts.password ?? DEFAULT_PASSWORD;
  const [row] = await ds.query(
    `INSERT INTO users (email, password_hash, full_name, role, status, email_verified_at)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [
      email,
      await bcrypt.hash(password, 4),
      opts.fullName ?? `Người dùng ${seq}`,
      opts.role ?? UserRole.CANDIDATE,
      opts.status ?? UserStatus.ACTIVE,
      opts.verified === false ? null : new Date(),
    ],
  );
  return { id: row.id, email, password };
}
