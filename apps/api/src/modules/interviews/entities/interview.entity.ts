import { Column, Entity } from 'typeorm';
import { BaseAuditEntity } from '../../../common/entities/base-audit.entity.js';

export type InterviewMode = 'ONSITE' | 'ONLINE';
export type InterviewStatus = 'SCHEDULED' | 'CANCELLED';

@Entity('interviews')
export class Interview extends BaseAuditEntity {
  @Column({ name: 'application_id', type: 'int' }) applicationId: number;
  @Column({ name: 'scheduled_at', type: 'timestamptz' }) scheduledAt: Date;
  @Column({ name: 'duration_minutes', type: 'int', default: 60 }) durationMinutes: number;
  @Column({ type: 'text' }) mode: InterviewMode;
  /** ONLINE: link họp; ONSITE: địa chỉ. */
  @Column({ name: 'location_or_link', type: 'text' }) locationOrLink: string;
  @Column({ type: 'text', nullable: true }) note: string | null;
  @Column({ type: 'text', default: 'SCHEDULED' }) status: InterviewStatus;
  @Column({ name: 'cancel_reason', type: 'text', nullable: true }) cancelReason: string | null;
}
