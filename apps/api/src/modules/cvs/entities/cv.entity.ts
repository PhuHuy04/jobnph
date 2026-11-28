import { Column, Entity } from 'typeorm';
import { BaseAuditEntity } from '../../../common/entities/base-audit.entity.js';
import { CvType } from '../../../common/enums.js';

@Entity('cvs')
export class Cv extends BaseAuditEntity {
  @Column({ name: 'candidate_id', type: 'int' })
  candidateId: number;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text', default: CvType.UPLOAD })
  type: CvType;

  @Column({ name: 'file_key', type: 'text', nullable: true })
  fileKey: string | null;

  @Column({ name: 'file_name', type: 'text', nullable: true })
  fileName: string | null;

  @Column({ name: 'file_size', type: 'int', nullable: true })
  fileSize: number | null;

  @Column({ name: 'builder_data', type: 'jsonb', nullable: true })
  builderData: Record<string, unknown> | null;

  @Column({ type: 'text', nullable: true })
  template: string | null;

  @Column({ name: 'is_default', type: 'boolean', default: false })
  isDefault: boolean;
}
