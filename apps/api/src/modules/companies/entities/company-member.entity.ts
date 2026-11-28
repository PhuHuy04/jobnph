import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { CompanyMemberRole } from '../../../common/enums.js';

@Entity('company_members')
export class CompanyMember {
  @PrimaryGeneratedColumn('identity', { generatedIdentity: 'ALWAYS' }) id: number;
  @Column({ name: 'company_id', type: 'int' }) companyId: number;
  @Column({ name: 'user_id', type: 'int' }) userId: number;
  @Column({ type: 'text' }) role: CompanyMemberRole;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
