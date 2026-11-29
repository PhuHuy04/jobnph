import {
  CreateDateColumn,
  DeleteDateColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  Column,
} from 'typeorm';

/**
 * Cột chung cho mọi bảng nghiệp vụ — theo quy ước của dữ liệu mẫu khóa học:
 * created_at/by, modified_at/by, deleted_at/by (xóa mềm).
 * `deletedAt` dùng @DeleteDateColumn → find() tự bỏ qua bản ghi đã xóa mềm.
 */
export abstract class AuditColumns {
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'created_by', type: 'int', nullable: true })
  createdBy: number | null;

  @UpdateDateColumn({ name: 'modified_at', type: 'timestamptz', nullable: true })
  modifiedAt: Date | null;

  @Column({ name: 'modified_by', type: 'int', nullable: true })
  modifiedBy: number | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @Column({ name: 'deleted_by', type: 'int', nullable: true })
  deletedBy: number | null;
}

/** Bảng có khóa chính tự tăng `id` + cột audit. */
export abstract class BaseAuditEntity extends AuditColumns {
  @PrimaryGeneratedColumn('identity', { generatedIdentity: 'ALWAYS' })
  id: number;
}

/** SQL dựng sẵn các cột audit để dùng trong migration viết tay. */
export const AUDIT_COLUMNS_SQL = `
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  int,
  modified_at timestamptz DEFAULT now(),
  modified_by int,
  deleted_at  timestamptz,
  deleted_by  int`;
