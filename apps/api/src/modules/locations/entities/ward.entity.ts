import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('wards')
export class Ward {
  @PrimaryGeneratedColumn('identity', { generatedIdentity: 'ALWAYS' })
  id: number;

  @Column({ name: 'province_id', type: 'int' })
  provinceId: number;

  @Column({ type: 'text' })
  name: string;
}
