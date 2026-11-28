import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('company_addresses')
export class CompanyAddress {
  @PrimaryGeneratedColumn('identity', { generatedIdentity: 'ALWAYS' }) id: number;
  @Column({ name: 'company_id', type: 'int' }) companyId: number;
  @Column({ name: 'province_id', type: 'int' }) provinceId: number;
  @Column({ name: 'ward_id', type: 'int', nullable: true }) wardId: number | null;
  @Column({ name: 'address_detail', type: 'text' }) addressDetail: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
