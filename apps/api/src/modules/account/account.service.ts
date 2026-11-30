import { ForbiddenException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import { UserRole } from '../../common/enums.js';
import { RealtimeGateway } from '../realtime/realtime.gateway.js';
import { ReviewsService } from '../reviews/reviews.service.js';
import { StorageService } from '../storage/storage.service.js';

export const DELETED_NAME = 'Người dùng đã xóa';
/** Khóa giả cho bản chụp CV đã xóa: không tồn tại trên đĩa → tải về trả 404 "File không còn tồn tại". */
export const DELETED_CV_KEY = 'cv-snapshot/da-xoa.pdf';
const DELETED_BY_USER = 'Ứng viên đã xóa tài khoản';
/** Trạng thái hồ sơ đã kết thúc — không đổi nữa khi ứng viên xóa tài khoản. */
const FINAL_STATUSES = ['HIRED', 'REJECTED', 'WITHDRAWN'];

/** TypeORM trả UPDATE/DELETE … RETURNING dạng [rows, số dòng]; SELECT dạng rows. Lấy đúng mảng dòng. */
function returned<T>(result: unknown): T[] {
  const r = result as unknown[];
  return (Array.isArray(r[0]) ? r[0] : r) as T[];
}

/**
 * Quyền của chủ thể dữ liệu (Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15, hiệu lực 01/01/2026):
 *   - exportData: tải về toàn bộ dữ liệu cá nhân của mình (JSON).
 *   - deleteAccount: xóa tài khoản + dữ liệu cá nhân, ngay lập tức, không khôi phục được.
 * Xóa = ẩn danh hóa trong MỘT transaction: dòng dữ liệu nghiệp vụ mà người khác cũng cần (hồ sơ ứng tuyển
 * nhà tuyển dụng đã nhận, tin tuyển dụng) được giữ nhưng không còn dữ liệu cá nhân; file (CV, ảnh) xóa
 * khỏi đĩa SAU khi transaction thành công.
 */
@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);

  constructor(
    private readonly ds: DataSource,
    private readonly realtime: RealtimeGateway,
    private readonly reviews: ReviewsService,
    private readonly storage: StorageService,
  ) {}

  async deleteAccount(userId: number, password: string): Promise<void> {
    const [user] = await this.ds.query(
      `SELECT id, role, password_hash FROM users WHERE id = $1 AND deleted_at IS NULL`,
      [userId],
    );
    if (!user) throw new UnauthorizedException('Tài khoản không khả dụng');
    if (user.role === UserRole.ADMIN) {
      throw new ForbiddenException('Tài khoản quản trị không tự xóa được');
    }
    if (!(await bcrypt.compare(password, user.password_hash))) {
      throw new UnauthorizedException('Mật khẩu không đúng');
    }

    const files = await this.ds.transaction(async (m) => {
      const keys: (string | null)[] = [];
      if (user.role === UserRole.CANDIDATE) keys.push(...(await this.eraseCandidate(m, userId)));
      if (user.role === UserRole.EMPLOYER) await this.detachEmployer(m, userId);

      await m.query(`DELETE FROM notifications WHERE user_id = $1`, [userId]);
      await m.query(`DELETE FROM email_tokens WHERE user_id = $1`, [userId]);
      // Thu hồi mọi phiên ngay trong transaction (access token cũng bị chặn: guard tải user mỗi request).
      await m.query(
        `UPDATE refresh_tokens SET revoked_at = now(), revoke_reason = 'REVOKED' WHERE user_id = $1 AND revoked_at IS NULL`,
        [userId],
      );
      // Email đổi thành địa chỉ không gửi được (.invalid) → email cũ được giải phóng, đăng ký lại được.
      // Mật khẩu đổi thành chuỗi ngẫu nhiên không ai biết.
      const unusable = await bcrypt.hash(randomBytes(32).toString('hex'), 4);
      await m.query(
        `UPDATE users SET email = $2, full_name = $3, password_hash = $4, locked_reason = NULL,
                deleted_at = now(), deleted_by = $1, modified_at = now(), modified_by = $1
         WHERE id = $1`,
        [userId, `deleted-${userId}@deleted.invalid`, DELETED_NAME, unusable],
      );
      return keys;
    });

    // Sau commit: xóa file. File lỗi xóa thì chỉ ghi log (dữ liệu đã ẩn danh).
    for (const key of files) {
      await this.storage.remove(key).catch((e: unknown) => this.logger.warn(`Không xóa được ${key}: ${String(e)}`));
    }
    this.logger.log(`Người dùng #${userId} đã tự xóa tài khoản`);
  }

  /**
   * Ngắt kết nối realtime của mọi thiết bị — gọi vài giây SAU khi trả response. Nếu ngắt ngay, trình duyệt
   * đang bấm xóa có thể nhận tin ngắt socket trước kết quả HTTP, thử làm mới phiên (thất bại) và nhảy sang
   * trang đăng nhập thay vì báo "đã xóa". Trong lúc chờ, socket không nhận được gì: người dùng đã xóa không
   * còn là đích của thông báo nào, và mọi request HTTP của phiên cũ đã bị chặn ngay khi xóa.
   */
  disconnectRealtime(userId: number): void {
    this.realtime.disconnectUser(userId);
  }

  /** Ứng viên: ẩn danh hồ sơ, CV, hồ sơ ứng tuyển; xóa việc đã lưu, công ty theo dõi, đánh giá. Trả về file cần xóa. */
  private async eraseCandidate(m: EntityManager, userId: number): Promise<(string | null)[]> {
    const keys: (string | null)[] = [];
    const [profile] = await m.query(`SELECT avatar_key FROM candidate_profiles WHERE user_id = $1`, [userId]);
    keys.push(profile?.avatar_key ?? null);
    await m.query(
      `UPDATE candidate_profiles SET full_name = $2, phone = NULL, gender = NULL, dob = NULL, avatar_key = NULL,
              headline = NULL, province_id = NULL, ward_id = NULL, address = NULL, years_exp = NULL,
              desired_salary = NULL, open_to_work = false, deleted_at = now(), deleted_by = $1, modified_at = now()
       WHERE user_id = $1`,
      [userId, DELETED_NAME],
    );

    const cvs: { file_key: string | null }[] = await m.query(`SELECT file_key FROM cvs WHERE candidate_id = $1`, [userId]);
    keys.push(...cvs.map((c) => c.file_key));
    // CV online lưu cả nội dung (builder_data) → xóa nội dung, không chỉ đánh dấu xóa.
    await m.query(
      `UPDATE cvs SET title = $2, file_key = NULL, file_name = NULL, builder_data = NULL, is_default = false,
              deleted_at = COALESCE(deleted_at, now()), deleted_by = COALESCE(deleted_by, $1), modified_at = now()
       WHERE candidate_id = $1`,
      [userId, 'CV đã xóa'],
    );

    // Hồ sơ ứng tuyển: nhà tuyển dụng vẫn thấy "đã có người ứng tuyển" (thống kê, lịch sử) nhưng
    // không còn CV, thư giới thiệu. Hồ sơ đang xử lý → Đã rút; lịch phỏng vấn sắp tới → hủy.
    const apps: { id: number; status: string; cv_file_key_snapshot: string }[] = await m.query(
      `SELECT id, status, cv_file_key_snapshot FROM applications WHERE candidate_id = $1 FOR UPDATE`,
      [userId],
    );
    keys.push(...apps.map((a) => a.cv_file_key_snapshot));
    for (const a of apps.filter((x) => !FINAL_STATUSES.includes(x.status))) {
      await m.query(
        `INSERT INTO application_status_history (application_id, from_status, to_status, note, changed_by)
         VALUES ($1, $2, 'WITHDRAWN', $3, $4)`,
        [a.id, a.status, DELETED_BY_USER, userId],
      );
    }
    await m.query(
      `UPDATE applications SET
         status = CASE WHEN status = ANY($2) THEN status ELSE 'WITHDRAWN' END,
         cv_file_key_snapshot = $3, cv_file_name = 'CV đã xóa.pdf', cv_title = 'CV đã xóa', cv_id = NULL,
         cover_letter = NULL, modified_at = now(), modified_by = $1
       WHERE candidate_id = $1`,
      [userId, FINAL_STATUSES, DELETED_CV_KEY],
    );
    await m.query(
      `UPDATE interviews i SET status = 'CANCELLED', cancel_reason = $2, modified_at = now(), modified_by = $1
       FROM applications a
       WHERE i.application_id = a.id AND a.candidate_id = $1 AND i.status = 'SCHEDULED' AND i.scheduled_at > now()`,
      [userId, DELETED_BY_USER],
    );

    await m.query(`DELETE FROM saved_jobs WHERE candidate_id = $1`, [userId]);
    await m.query(`DELETE FROM company_follows WHERE candidate_id = $1`, [userId]);
    // Đánh giá công ty: xóa (kể cả đánh giá ẩn danh — người viết muốn rút lại nội dung) rồi tính lại điểm.
    const reviewed = returned<{ company_id: number }>(
      await m.query(
        `UPDATE company_reviews SET deleted_at = now(), deleted_by = $1
         WHERE candidate_id = $1 AND deleted_at IS NULL RETURNING company_id`,
        [userId],
      ),
    );
    for (const companyId of [...new Set(reviewed.map((r) => r.company_id))].sort((a, b) => a - b)) {
      await m.query(`SELECT id FROM companies WHERE id = $1 FOR UPDATE`, [companyId]);
      await this.reviews.recalc(m, companyId);
    }
    return keys;
  }

  /**
   * Nhà tuyển dụng: rời công ty. Thông tin công ty là thông tin doanh nghiệp công khai (không phải dữ liệu
   * cá nhân) nên được giữ; tin đang tuyển / chờ duyệt bị đóng để không ai ứng tuyển vào một tin không người xử lý.
   */
  private async detachEmployer(m: EntityManager, userId: number): Promise<void> {
    const [member] = returned<{ company_id: number }>(
      await m.query(`DELETE FROM company_members WHERE user_id = $1 RETURNING company_id`, [userId]),
    );
    if (!member) return;
    const [{ count }] = await m.query(`SELECT count(*)::int AS count FROM company_members WHERE company_id = $1`, [
      member.company_id,
    ]);
    if (count === 0) {
      await m.query(
        `UPDATE jobs SET status = 'CLOSED', modified_at = now(), modified_by = $2
         WHERE company_id = $1 AND status IN ('PUBLISHED','PENDING') AND deleted_at IS NULL`,
        [member.company_id, userId],
      );
    }
  }

  /** Toàn bộ dữ liệu cá nhân của người dùng, dạng JSON đọc được (không kèm mật khẩu, token, file nhị phân). */
  async exportData(userId: number) {
    const q = (sql: string) => this.ds.query(sql, [userId]);
    const [account] = await q(
      `SELECT email, full_name AS "fullName", role, status, email_verified_at AS "emailVerifiedAt",
              last_login_at AS "lastLoginAt", created_at AS "createdAt"
       FROM users WHERE id = $1`,
    );
    const [profile] = await q(
      `SELECT p.full_name AS "fullName", p.phone, p.gender, p.dob, p.headline, pr.name AS province, w.name AS ward,
              p.address, p.years_exp AS "yearsExp", p.desired_salary AS "desiredSalary", p.open_to_work AS "openToWork",
              p.avatar_key IS NOT NULL AS "hasAvatar"
       FROM candidate_profiles p
       LEFT JOIN provinces pr ON pr.id = p.province_id LEFT JOIN wards w ON w.id = p.ward_id
       WHERE p.user_id = $1`,
    );
    const cvs = await q(
      `SELECT title, type, file_name AS "fileName", file_size AS "fileSize", builder_data AS "builderData",
              template, is_default AS "isDefault", created_at AS "createdAt"
       FROM cvs WHERE candidate_id = $1 AND deleted_at IS NULL ORDER BY id`,
    );
    const applications = await q(
      `SELECT j.title AS job, c.name AS company, a.status, a.cv_title AS "cvTitle", a.cover_letter AS "coverLetter",
              a.created_at AS "appliedAt",
              (SELECT json_agg(json_build_object('from', h.from_status, 'to', h.to_status, 'at', h.created_at) ORDER BY h.id)
                 FROM application_status_history h WHERE h.application_id = a.id) AS history
       FROM applications a JOIN jobs j ON j.id = a.job_id JOIN companies c ON c.id = j.company_id
       WHERE a.candidate_id = $1 ORDER BY a.id`,
    );
    const savedJobs = await q(
      `SELECT j.title AS job, s.created_at AS "savedAt" FROM saved_jobs s JOIN jobs j ON j.id = s.job_id
       WHERE s.candidate_id = $1 ORDER BY s.created_at`,
    );
    const followedCompanies = await q(
      `SELECT c.name AS company, f.created_at AS "followedAt" FROM company_follows f JOIN companies c ON c.id = f.company_id
       WHERE f.candidate_id = $1 ORDER BY f.created_at`,
    );
    const reviews = await q(
      `SELECT c.name AS company, r.rating, r.title, r.pros, r.cons, r.is_anonymous AS "isAnonymous", r.created_at AS "createdAt"
       FROM company_reviews r JOIN companies c ON c.id = r.company_id
       WHERE r.candidate_id = $1 AND r.deleted_at IS NULL ORDER BY r.id`,
    );
    const [company] = await q(
      `SELECT c.name, c.tax_code AS "taxCode", m.role, m.created_at AS "joinedAt"
       FROM company_members m JOIN companies c ON c.id = m.company_id WHERE m.user_id = $1`,
    );
    const notifications = await q(
      `SELECT title, body, read_at AS "readAt", created_at AS "createdAt" FROM notifications
       WHERE user_id = $1 ORDER BY id`,
    );
    return {
      exportedAt: new Date().toISOString(),
      note: 'Dữ liệu cá nhân của bạn trên JobNPH. File CV/ảnh tải trực tiếp trong trang CV và Hồ sơ.',
      account,
      ...(profile ? { profile } : {}),
      ...(company ? { company } : {}),
      cvs,
      applications,
      savedJobs,
      followedCompanies,
      reviews,
      notifications,
    };
  }
}
