import { Column, Entity } from 'typeorm';
import { BaseAuditEntity } from '../../../common/entities/base-audit.entity.js';
import { UserRole, UserStatus } from '../../../common/enums.js';

@Entity('users')
export class User extends BaseAuditEntity {
  @Column({ type: 'citext' })
  email: string;

  /** select: false → mặc định KHÔNG lấy hash mật khẩu ra khi query. */
  @Column({ name: 'password_hash', type: 'text', select: false })
  passwordHash: string;

  @Column({ name: 'full_name', type: 'text' })
  fullName: string;

  @Column({ type: 'text' })
  role: UserRole;

  @Column({ type: 'text', default: UserStatus.ACTIVE })
  status: UserStatus;

  @Column({ name: 'email_verified_at', type: 'timestamptz', nullable: true })
  emailVerifiedAt: Date | null;

  @Column({ name: 'locked_reason', type: 'text', nullable: true })
  lockedReason: string | null;

  @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
  lastLoginAt: Date | null;
}
