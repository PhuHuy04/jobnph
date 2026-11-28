import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Lý do thu hồi refresh token:
 * - ROTATED: bị thay bằng token mới khi làm mới phiên (được hưởng "cửa sổ gửi trùng" 20 giây).
 * - REVOKED: đăng xuất, đổi mật khẩu, bị khóa, phát hiện dùng lại → dùng lại là 401 ngay.
 */
export class RefreshRevokeReason1732770900000 implements MigrationInterface {
  name = 'RefreshRevokeReason1732770900000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE refresh_tokens ADD COLUMN revoke_reason text`);
    await q.query(
      `UPDATE refresh_tokens SET revoke_reason = CASE WHEN replaced_by_id IS NULL THEN 'REVOKED' ELSE 'ROTATED' END
       WHERE revoked_at IS NOT NULL`,
    );
    await q.query(
      `ALTER TABLE refresh_tokens ADD CONSTRAINT chk_refresh_revoke_reason
       CHECK ((revoked_at IS NULL AND revoke_reason IS NULL)
           OR (revoked_at IS NOT NULL AND revoke_reason IN ('ROTATED','REVOKED')))`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE refresh_tokens DROP CONSTRAINT chk_refresh_revoke_reason`);
    await q.query(`ALTER TABLE refresh_tokens DROP COLUMN revoke_reason`);
  }
}
