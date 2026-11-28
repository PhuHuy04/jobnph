import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Refresh token: chỉ lưu SHA-256 của token (lộ DB cũng không dùng được token).
 * family_id: mọi token sinh ra từ cùng 1 lần đăng nhập → phát hiện dùng lại thì thu hồi cả họ.
 */
@Entity('refresh_tokens')
export class RefreshToken {
  @PrimaryGeneratedColumn('identity', { generatedIdentity: 'ALWAYS' })
  id: number;

  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  @Column({ name: 'token_hash', type: 'text' })
  tokenHash: string;

  @Column({ name: 'family_id', type: 'uuid' })
  familyId: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt: Date | null;

  /** ROTATED = bị thay khi làm mới phiên; REVOKED = đăng xuất / thu hồi. */
  @Column({ name: 'revoke_reason', type: 'text', nullable: true })
  revokeReason: 'ROTATED' | 'REVOKED' | null;

  @Column({ name: 'replaced_by_id', type: 'int', nullable: true })
  replacedById: number | null;

  @Column({ name: 'user_agent', type: 'text', nullable: true })
  userAgent: string | null;

  @Column({ type: 'text', nullable: true })
  ip: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
