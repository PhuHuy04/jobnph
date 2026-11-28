import { Column, Entity } from 'typeorm';
import { BaseAuditEntity } from '../../../common/entities/base-audit.entity.js';

@Entity('skills')
export class Skill extends BaseAuditEntity {
  @Column({ type: 'citext' })
  name: string;

  @Column({ type: 'text' })
  slug: string;
}
