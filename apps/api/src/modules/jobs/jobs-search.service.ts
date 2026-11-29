import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { paginate, pageOffset } from '../../common/utils/paginate.js';
import { normalizeKeyword } from '../../common/utils/slug.js';
import { vnToday } from '../../common/utils/vn-date.js';
import { StorageService } from '../storage/storage.service.js';
import { JobSearchDto } from './dto/job.dto.js';
import { Job } from './entities/job.entity.js';
import { JobsService } from './jobs.service.js';

const VIEW_WINDOW_MS = 30 * 60 * 1000;

type Row = {
  id: number;
  slug: string;
  title: string;
  salary_min: number | null;
  salary_max: number | null;
  salary_negotiable: boolean;
  due_date: string;
  published_at: Date;
  level: string;
  work_type: string;
  experience_min: number;
  view_count: number;
  provinces: string[] | null;
  company_id: number;
  company_name: string;
  company_slug: string;
  logo_key: string | null;
};

/**
 * Tìm việc công khai. Chỉ hiện tin: PUBLISHED + còn hạn (giờ VN) + công ty đã xác minh + chưa xóa.
 * Viết SQL trực tiếp để thấy rõ từng điều kiện và tận dụng index (GIN tsvector, trigram, b-tree).
 */
@Injectable()
export class JobsSearchService {
  /** Lần xem gần nhất theo (tin, người xem) — chống F5 tăng lượt xem. */
  private readonly lastViews = new Map<string, number>();

  constructor(
    private readonly ds: DataSource,
    @InjectRepository(Job) private readonly repo: Repository<Job>,
    private readonly jobs: JobsService,
    private readonly storage: StorageService,
  ) {}

  async search(q: JobSearchDto) {
    const params: unknown[] = [vnToday()];
    const p = (v: unknown) => {
      params.push(v);
      return `$${params.length}`;
    };
    const where = [
      `j.deleted_at IS NULL`,
      `j.status = 'PUBLISHED'`,
      `j.due_date >= $1`,
      `c.verify_status = 'VERIFIED'`,
      `c.deleted_at IS NULL`,
    ];

    const kw = normalizeKeyword(q.q);
    let kwParam = '';
    if (kw) {
      kwParam = p(kw);
      // (1) full-text trên tiêu đề + mô tả đã bỏ dấu, (2) hoặc tiêu đề chứa chuỗi (khớp 1 phần từ như "node")
      where.push(`(j.search_vector @@ plainto_tsquery('simple', immutable_unaccent(${kwParam}))
        OR immutable_unaccent(lower(j.title)) LIKE '%' || immutable_unaccent(lower(${kwParam})) || '%')`);
    }
    if (q.categoryId) {
      const c = p(q.categoryId);
      where.push(`j.category_id IN (SELECT id FROM categories WHERE (id = ${c} OR parent_id = ${c}) AND deleted_at IS NULL)`);
    }
    if (q.provinceId) where.push(`EXISTS (SELECT 1 FROM job_locations l WHERE l.job_id = j.id AND l.province_id = ${p(q.provinceId)})`);
    if (q.salaryMin != null) where.push(`NOT j.salary_negotiable AND j.salary_max >= ${p(q.salaryMin)}`);
    if (q.experienceMax != null) where.push(`j.experience_min <= ${p(q.experienceMax)}`);
    if (q.level) where.push(`j.level = ${p(q.level)}`);
    if (q.workType) where.push(`j.work_type = ${p(q.workType)}`);
    if (q.companyId) where.push(`j.company_id = ${p(q.companyId)}`);

    const from = `FROM jobs j JOIN companies c ON c.id = j.company_id WHERE ${where.join(' AND ')}`;
    const order =
      q.sort === 'salary'
        ? `j.salary_max DESC NULLS LAST, j.published_at DESC, j.id DESC`
        : kw
          ? `ts_rank(j.search_vector, plainto_tsquery('simple', immutable_unaccent(${kwParam}))) DESC, j.published_at DESC, j.id DESC`
          : `j.published_at DESC, j.id DESC`;

    const [{ total }] = await this.ds.query(`SELECT count(*)::int AS total ${from}`, params);
    const rows: Row[] = await this.ds.query(
      `SELECT j.id, j.slug, j.title, j.salary_min, j.salary_max, j.salary_negotiable, j.due_date,
              j.published_at, j.level, j.work_type, j.experience_min, j.view_count,
              c.id AS company_id, c.name AS company_name, c.slug AS company_slug, c.logo_key,
              (SELECT array_agg(DISTINCT pr.name) FROM job_locations l JOIN provinces pr ON pr.id = l.province_id
                WHERE l.job_id = j.id) AS provinces
       ${from} ORDER BY ${order} LIMIT ${p(q.limit)} OFFSET ${p(pageOffset(q))}`,
      params,
    );
    return paginate(rows.map((r) => this.item(r)), total, q);
  }

  /** Chi tiết tin công khai + tăng lượt xem (tối đa 1 lần / 30 phút / người xem). */
  async detailBySlug(slug: string, viewerKey: string) {
    const job = await this.getPublic(slug);
    if (this.shouldCountView(job.id, viewerKey)) {
      await this.repo.increment({ id: job.id }, 'viewCount', 1);
      job.viewCount += 1;
    }
    const d = await this.jobs.detail(job);
    const { status: _s, rejectReason: _r, ...rest } = d;
    return rest;
  }

  async related(slug: string) {
    const job = await this.getPublic(slug);
    const page = await this.search(Object.assign(new JobSearchDto(), { categoryId: job.categoryId, page: 1, limit: 7 }));
    return page.items.filter((i) => i.id !== job.id).slice(0, 6);
  }

  private async getPublic(slug: string): Promise<Job> {
    const [row] = await this.ds.query(
      `SELECT j.id FROM jobs j JOIN companies c ON c.id = j.company_id
       WHERE j.slug = $1 AND j.deleted_at IS NULL AND j.status = 'PUBLISHED' AND j.due_date >= $2
         AND c.verify_status = 'VERIFIED' AND c.deleted_at IS NULL`,
      [slug, vnToday()],
    );
    if (!row) throw new NotFoundException('Tin tuyển dụng không tồn tại hoặc đã hết hạn');
    return this.repo.findOneByOrFail({ id: row.id });
  }

  private shouldCountView(jobId: number, viewerKey: string, now = Date.now()): boolean {
    const key = `${jobId}:${viewerKey}`;
    const last = this.lastViews.get(key);
    if (last && now - last < VIEW_WINDOW_MS) return false;
    this.lastViews.set(key, now);
    if (this.lastViews.size > 100_000) {
      for (const [k, t] of this.lastViews) if (now - t >= VIEW_WINDOW_MS) this.lastViews.delete(k);
    }
    return true;
  }

  private item(r: Row) {
    return {
      id: r.id,
      slug: r.slug,
      title: r.title,
      salaryMin: r.salary_min,
      salaryMax: r.salary_max,
      salaryNegotiable: r.salary_negotiable,
      dueDate: r.due_date,
      publishedAt: r.published_at,
      level: r.level,
      workType: r.work_type,
      experienceMin: r.experience_min,
      viewCount: r.view_count,
      provinces: (r.provinces ?? []).sort((a, b) => a.localeCompare(b, 'vi')),
      company: { id: r.company_id, name: r.company_name, slug: r.company_slug, logoUrl: this.storage.publicUrl(r.logo_key) },
    };
  }
}
