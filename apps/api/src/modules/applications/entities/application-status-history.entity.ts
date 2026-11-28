import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { ApplicationStatus } from '../../../common/enums.js';

@Entity('application_status_history')
export class ApplicationStatusHistory {
  @PrimaryGeneratedColumn('identity', { generatedIdentity: 'ALWAYS' }) id: number;
  @Column({ name: 'application_id', type: 'int' }) applicationId: number;
  @Column({ name: 'from_status', type: 'text', nullable: true }) fromStatus: ApplicationStatus | null;
  @Column({ name: 'to_status', type: 'text' }) toStatus: ApplicationStatus;
  @Column({ type: 'text', nullable: true }) note: string | null;
  @Column({ name: 'changed_by', type: 'int', nullable: true }) changedBy: number | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
