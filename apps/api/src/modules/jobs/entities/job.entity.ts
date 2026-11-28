import { Column, Entity } from 'typeorm';
import { BaseAuditEntity } from '../../../common/entities/base-audit.entity.js';
import { JobLevel, JobStatus, WorkType } from '../../../common/enums.js';

@Entity('jobs')
export class Job extends BaseAuditEntity {
  @Column({ name: 'company_id', type: 'int' }) companyId: number;
  @Column({ name: 'category_id', type: 'int' }) categoryId: number;
  @Column({ type: 'text' }) title: string;
  @Column({ type: 'text' }) slug: string;
  @Column({ type: 'text' }) description: string;
  @Column({ type: 'text', default: '' }) requirement: string;
  @Column({ type: 'text', default: '' }) benefit: string;
  @Column({ type: 'text' }) level: JobLevel;
  @Column({ name: 'experience_min', type: 'smallint', default: 0 }) experienceMin: number;
  @Column({ type: 'smallint', default: 1 }) quantity: number;
  @Column({ name: 'salary_min', type: 'int', nullable: true }) salaryMin: number | null;
  @Column({ name: 'salary_max', type: 'int', nullable: true }) salaryMax: number | null;
  @Column({ name: 'salary_negotiable', type: 'boolean', default: false }) salaryNegotiable: boolean;
  @Column({ name: 'work_type', type: 'text' }) workType: WorkType;
  @Column({ type: 'text', nullable: true }) qualification: string | null;
  @Column({ name: 'working_time', type: 'text', nullable: true }) workingTime: string | null;
  @Column({ name: 'due_date', type: 'date', nullable: true }) dueDate: string | null;
  @Column({ type: 'text', default: JobStatus.DRAFT }) status: JobStatus;
  @Column({ name: 'reject_reason', type: 'text', nullable: true }) rejectReason: string | null;
  @Column({ name: 'published_at', type: 'timestamptz', nullable: true }) publishedAt: Date | null;
  @Column({ name: 'view_count', type: 'int', default: 0 }) viewCount: number;
}
