import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('job_locations')
export class JobLocation {
  @PrimaryGeneratedColumn('identity', { generatedIdentity: 'ALWAYS' }) id: number;
  @Column({ name: 'job_id', type: 'int' }) jobId: number;
  @Column({ name: 'province_id', type: 'int' }) provinceId: number;
  @Column({ name: 'ward_id', type: 'int', nullable: true }) wardId: number | null;
  @Column({ type: 'text' }) address: string;
}
