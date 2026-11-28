import { Column, Entity } from 'typeorm';
import { BaseAuditEntity } from '../../../common/entities/base-audit.entity.js';

@Entity('categories')
export class Category extends BaseAuditEntity {
  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text' })
  slug: string;

  @Column({ name: 'parent_id', type: 'int', nullable: true })
  parentId: number | null;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder: number;
}
