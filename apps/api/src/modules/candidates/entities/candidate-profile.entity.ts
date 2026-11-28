import { Column, Entity, PrimaryColumn } from 'typeorm';
import { AuditColumns } from '../../../common/entities/base-audit.entity.js';
import { Gender } from '../../../common/enums.js';

@Entity('candidate_profiles')
export class CandidateProfile extends AuditColumns {
  @PrimaryColumn({ name: 'user_id', type: 'int' })
  userId: number;

  @Column({ name: 'full_name', type: 'text' })
  fullName: string;

  @Column({ type: 'text', nullable: true })
  phone: string | null;

  @Column({ type: 'text', nullable: true })
  gender: Gender | null;

  @Column({ type: 'date', nullable: true })
  dob: string | null;

  @Column({ name: 'avatar_key', type: 'text', nullable: true })
  avatarKey: string | null;

  @Column({ type: 'text', nullable: true })
  headline: string | null;

  @Column({ name: 'province_id', type: 'int', nullable: true })
  provinceId: number | null;

  @Column({ name: 'ward_id', type: 'int', nullable: true })
  wardId: number | null;

  @Column({ type: 'text', nullable: true })
  address: string | null;

  @Column({ name: 'years_exp', type: 'smallint', nullable: true })
  yearsExp: number | null;

  @Column({ name: 'desired_salary', type: 'int', nullable: true })
  desiredSalary: number | null;

  @Column({ name: 'open_to_work', type: 'boolean', default: true })
  openToWork: boolean;
}
