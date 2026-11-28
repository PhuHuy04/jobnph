import { Column, Entity } from 'typeorm';
import { BaseAuditEntity } from '../../../common/entities/base-audit.entity.js';
import { CompanySize, CompanyVerifyStatus } from '../../../common/enums.js';

@Entity('companies')
export class Company extends BaseAuditEntity {
  @Column({ name: 'tax_code', type: 'text' }) taxCode: string;
  @Column({ type: 'text' }) name: string;
  @Column({ type: 'text' }) slug: string;
  @Column({ name: 'logo_key', type: 'text', nullable: true }) logoKey: string | null;
  @Column({ name: 'cover_key', type: 'text', nullable: true }) coverKey: string | null;
  @Column({ type: 'text', nullable: true }) size: CompanySize | null;
  @Column({ type: 'text', nullable: true }) website: string | null;
  @Column({ type: 'text', nullable: true }) email: string | null;
  @Column({ type: 'text', nullable: true }) phone: string | null;
  @Column({ type: 'text', default: '' }) description: string;
  @Column({ name: 'verify_status', type: 'text', default: CompanyVerifyStatus.PENDING })
  verifyStatus: CompanyVerifyStatus;
  @Column({ name: 'reject_reason', type: 'text', nullable: true }) rejectReason: string | null;
  @Column({ name: 'verified_at', type: 'timestamptz', nullable: true }) verifiedAt: Date | null;
  /** numeric trả về chuỗi trong node-pg → đổi sang số */
  @Column({ name: 'rating_avg', type: 'numeric', precision: 2, scale: 1, default: 0, transformer: { to: (v: number) => v, from: (v: string) => Number(v) } })
  ratingAvg: number;
  @Column({ name: 'rating_count', type: 'int', default: 0 }) ratingCount: number;
}
