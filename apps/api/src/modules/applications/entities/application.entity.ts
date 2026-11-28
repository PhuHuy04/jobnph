import { Column, Entity } from 'typeorm';
import { BaseAuditEntity } from '../../../common/entities/base-audit.entity.js';
import { ApplicationStatus } from '../../../common/enums.js';

@Entity('applications')
export class Application extends BaseAuditEntity {
  @Column({ name: 'job_id', type: 'int' }) jobId: number;
  @Column({ name: 'candidate_id', type: 'int' }) candidateId: number;
  @Column({ name: 'cv_id', type: 'int', nullable: true }) cvId: number | null;
  /** Bản sao file CV tại thời điểm nộp — ứng viên sửa/xóa CV sau đó không ảnh hưởng. */
  @Column({ name: 'cv_file_key_snapshot', type: 'text' }) cvFileKeySnapshot: string;
  @Column({ name: 'cv_file_name', type: 'text' }) cvFileName: string;
  @Column({ name: 'cv_title', type: 'text' }) cvTitle: string;
  @Column({ name: 'cover_letter', type: 'text', nullable: true }) coverLetter: string | null;
  @Column({ type: 'text', default: ApplicationStatus.APPLIED }) status: ApplicationStatus;
  @Column({ name: 'employer_note', type: 'text', nullable: true }) employerNote: string | null;
  @Column({ name: 'viewed_at', type: 'timestamptz', nullable: true }) viewedAt: Date | null;
}
