import { Column, Entity } from 'typeorm';
import { BaseAuditEntity } from '../../../common/entities/base-audit.entity.js';

@Entity('company_reviews')
export class CompanyReview extends BaseAuditEntity {
  @Column({ name: 'company_id', type: 'int' }) companyId: number;
  @Column({ name: 'candidate_id', type: 'int' }) candidateId: number;
  @Column({ type: 'smallint' }) rating: number;
  @Column({ type: 'text' }) title: string;
  @Column({ type: 'text' }) pros: string;
  @Column({ type: 'text' }) cons: string;
  @Column({ name: 'is_anonymous', type: 'boolean', default: false }) isAnonymous: boolean;
  /** Admin ẩn đánh giá vi phạm → không hiển thị công khai, không tính vào điểm. */
  @Column({ name: 'is_hidden', type: 'boolean', default: false }) isHidden: boolean;
  @Column({ name: 'hidden_reason', type: 'text', nullable: true }) hiddenReason: string | null;
}
