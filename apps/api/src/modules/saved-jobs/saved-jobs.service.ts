import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { pageOffset, paginate } from '../../common/utils/paginate.js';
import { vnToday } from '../../common/utils/vn-date.js';
import { StorageService } from '../storage/storage.service.js';

@Injectable()
export class SavedJobsService {
  constructor(
    private readonly ds: DataSource,
    private readonly storage: StorageService,
  ) {}

  /** Lưu tin (idempotent: lưu lại lần nữa không lỗi). Chỉ lưu được tin đang công khai. */
  async save(candidateId: number, jobId: number) {
    const [open] = await this.ds.query(
      `SELECT 1 FROM jobs j JOIN companies c ON c.id = j.company_id
       WHERE j.id = $1 AND j.status = 'PUBLISHED' AND j.due_date >= $2 AND j.deleted_at IS NULL
         AND c.verify_status = 'VERIFIED'`,
      [jobId, vnToday()],
    );
    if (!open) throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    await this.ds.query(
      `INSERT INTO saved_jobs (candidate_id, job_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [candidateId, jobId],
    );
  }

  async unsave(candidateId: number, jobId: number) {
    await this.ds.query(`DELETE FROM saved_jobs WHERE candidate_id = $1 AND job_id = $2`, [candidateId, jobId]);
  }

  async ids(candidateId: number): Promise<number[]> {
    const rows: { job_id: number }[] = await this.ds.query(
      `SELECT job_id FROM saved_jobs WHERE candidate_id = $1 ORDER BY created_at DESC`,
      [candidateId],
    );
    return rows.map((r) => r.job_id);
  }

  /** Danh sách đã lưu, kèm cờ isOpen = tin còn nhận hồ sơ không. */
  async list(candidateId: number, q: PaginationQueryDto) {
    const [{ total }] = await this.ds.query(`SELECT count(*)::int AS total FROM saved_jobs WHERE candidate_id = $1`, [
      candidateId,
    ]);
    const rows = await this.ds.query(
      `SELECT j.id, j.slug, j.title, j.salary_min AS "salaryMin", j.salary_max AS "salaryMax",
              j.salary_negotiable AS "salaryNegotiable", j.due_date AS "dueDate", s.created_at AS "savedAt",
              (j.status = 'PUBLISHED' AND j.due_date >= $2 AND j.deleted_at IS NULL AND c.verify_status = 'VERIFIED') AS "isOpen",
              c.name AS company_name, c.slug AS company_slug, c.logo_key,
              (SELECT array_agg(DISTINCT p.name) FROM job_locations l JOIN provinces p ON p.id = l.province_id
                WHERE l.job_id = j.id) AS provinces
       FROM saved_jobs s JOIN jobs j ON j.id = s.job_id JOIN companies c ON c.id = j.company_id
       WHERE s.candidate_id = $1
       ORDER BY s.created_at DESC
       LIMIT $3 OFFSET $4`,
      [candidateId, vnToday(), q.limit, pageOffset(q)],
    );
    const items = rows.map(
      ({ company_name, company_slug, logo_key, provinces, ...r }: Record<string, unknown> & { logo_key: string | null }) => ({
        ...r,
        provinces: provinces ?? [],
        company: { name: company_name, slug: company_slug, logoUrl: this.storage.publicUrl(logo_key) },
      }),
    );
    return paginate(items, total, q);
  }
}
