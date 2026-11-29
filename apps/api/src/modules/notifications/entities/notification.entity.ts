import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type NotificationType =
  | 'APPLICATION_NEW'
  | 'APPLICATION_STATUS'
  | 'COMPANY_VERIFIED'
  | 'COMPANY_REJECTED'
  | 'JOB_APPROVED'
  | 'JOB_REJECTED'
  | 'INTERVIEW_SCHEDULED'
  | 'INTERVIEW_UPDATED'
  | 'INTERVIEW_CANCELLED'
  | 'FOLLOWED_COMPANY_NEW_JOB';

@Entity('notifications')
export class Notification {
  @PrimaryGeneratedColumn('identity', { generatedIdentity: 'ALWAYS' }) id: number;
  @Column({ name: 'user_id', type: 'int' }) userId: number;
  @Column({ type: 'text' }) type: NotificationType;
  @Column({ type: 'text' }) title: string;
  @Column({ type: 'text' }) body: string;
  @Column({ type: 'text', nullable: true }) link: string | null;
  @Column({ type: 'jsonb', nullable: true }) data: Record<string, unknown> | null;
  @Column({ name: 'read_at', type: 'timestamptz', nullable: true }) readAt: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
