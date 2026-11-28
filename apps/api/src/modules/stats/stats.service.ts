import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ApplicationStatus } from '../../common/enums.js';
import { vnToday } from '../../common/utils/vn-date.js';

export type DayPoint = { date: string; count: number };

const VN_DATE = (col: string) => `(${col} AT TIME ZONE 'Asia/Ho_Chi_Minh')::date`;

@Injectable()
export class StatsService {
  constructor(private readonly ds: DataSource) {}

  /**
   * Số bản ghi theo từng ngày (giờ VN) trong `days` ngày gần nhất, ngày cũ trước, ngày trống = 0.
   * generate_series sinh đủ dãy ngày → LEFT JOIN để ngày không có dữ liệu vẫn có điểm 0 trên biểu đồ.
   * `from`/`where` là đoạn SQL cố định trong code (không phải dữ liệu người dùng); tham số dùng $3, $4…
   */
  private async perDay(days: number, from: string, createdCol: string, where: string, params: unknown[] = []): Promise<DayPoint[]> {
    const today = vnToday();
    const rows: { date: string; count: number }[] = await this.ds.query(
      `WITH d AS (SELECT generate_series($1::date - ($2::int - 1), $1::date, interval '1 day')::date AS day),
            x AS (SELECT ${VN_DATE(createdCol)} AS day, count(*)::int AS n ${from}
                  WHERE ${VN_DATE(createdCol)} >= $1::date - ($2::int - 1) AND ${where} GROUP BY 1)
       SELECT to_char(d.day, 'YYYY-MM-DD') AS date, coalesce(x.n, 0)::int AS count
       FROM d LEFT JOIN x ON x.day = d.day ORDER BY d.day`,
      [today, days, ...params],
    );
    return rows;
  }

  async employer(userId: number, days: number) {
    const [member] = await this.ds.query(`SELECT company_id FROM company_members WHERE user_id = $1`, [userId]);
    const companyId: number = member?.company_id ?? -1; // chưa có công ty → mọi số 0
    const today = vnToday();
    const [[jobs], byStatus, perDay, topJobs] = await Promise.all([
      this.ds.query(
        `SELECT count(*) FILTER (WHERE status = 'PUBLISHED' AND due_date >= $2)::int AS "openJobs",
                coalesce(sum(view_count), 0)::int AS "totalViews"
         FROM jobs WHERE company_id = $1 AND deleted_at IS NULL`,
        [companyId, today],
      ),
      this.ds.query(
        `SELECT a.status, count(*)::int AS n FROM applications a JOIN jobs j ON j.id = a.job_id
         WHERE j.company_id = $1 GROUP BY a.status`,
        [companyId],
      ) as Promise<{ status: ApplicationStatus; n: number }[]>,
      this.perDay(days, 'FROM applications a JOIN jobs j ON j.id = a.job_id', 'a.created_at', 'j.company_id = $3', [companyId]),
      this.ds.query(
        `SELECT j.id, j.title, count(a.id)::int AS "applicationCount", j.view_count AS "viewCount"
         FROM jobs j LEFT JOIN applications a ON a.job_id = j.id
         WHERE j.company_id = $1 AND j.deleted_at IS NULL
         GROUP BY j.id ORDER BY count(a.id) DESC, j.view_count DESC, j.id DESC LIMIT 5`,
        [companyId],
      ),
    ]);
    const applicationsByStatus = Object.fromEntries(Object.values(ApplicationStatus).map((s) => [s, 0])) as Record<ApplicationStatus, number>;
    for (const r of byStatus) applicationsByStatus[r.status] = r.n;
    return { days, openJobs: jobs.openJobs, totalViews: jobs.totalViews, applicationsByStatus, applicationsPerDay: perDay, topJobs };
  }

  async admin(days: number) {
    const today = vnToday();
    const [[totals], newUsersPerDay, newJobsPerDay, applicationsPerDay, topCategories] = await Promise.all([
      this.ds.query(
        `SELECT
           (SELECT count(*)::int FROM users WHERE deleted_at IS NULL) AS users,
           (SELECT count(*)::int FROM users WHERE deleted_at IS NULL AND role = 'CANDIDATE') AS candidates,
           (SELECT count(*)::int FROM users WHERE deleted_at IS NULL AND role = 'EMPLOYER') AS employers,
           (SELECT count(*)::int FROM companies WHERE deleted_at IS NULL) AS companies,
           (SELECT count(*)::int FROM companies WHERE deleted_at IS NULL AND verify_status = 'VERIFIED') AS "verifiedCompanies",
           (SELECT count(*)::int FROM jobs WHERE deleted_at IS NULL AND status = 'PUBLISHED' AND due_date >= $1) AS "publishedJobs",
           (SELECT count(*)::int FROM applications) AS applications,
           (SELECT count(*)::int FROM companies WHERE deleted_at IS NULL AND verify_status = 'PENDING') AS "pendingCompanies",
           (SELECT count(*)::int FROM jobs WHERE deleted_at IS NULL AND status = 'PENDING') AS "pendingJobs"`,
        [today],
      ),
      this.perDay(days, 'FROM users', 'created_at', 'deleted_at IS NULL'),
      this.perDay(days, 'FROM jobs', 'created_at', 'deleted_at IS NULL'),
      this.perDay(days, 'FROM applications', 'created_at', 'true'),
      // Gộp ngành con vào ngành cha (cây 2 cấp): coalesce(parent_id, id) = ngành cấp 1
      this.ds.query(
        `SELECT p.id, p.name, count(j.id)::int AS "jobCount"
         FROM jobs j JOIN categories c ON c.id = j.category_id JOIN categories p ON p.id = coalesce(c.parent_id, c.id)
         WHERE j.deleted_at IS NULL AND j.status = 'PUBLISHED' AND j.due_date >= $1
         GROUP BY p.id, p.name ORDER BY count(j.id) DESC, p.name LIMIT 8`,
        [today],
      ),
    ]);
    const { pendingCompanies, pendingJobs, ...rest } = totals;
    return {
      days,
      totals: rest,
      pending: { companies: pendingCompanies, jobs: pendingJobs },
      newUsersPerDay,
      newJobsPerDay,
      applicationsPerDay,
      topCategories,
    };
  }
}
