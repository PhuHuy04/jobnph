import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, type EntityManager, QueryFailedError, Repository } from 'typeorm';
import { pageOffset, paginate } from '../../common/utils/paginate.js';
import { normalizeKeyword } from '../../common/utils/slug.js';
import { AdminReviewQueryDto, CreateReviewDto, PublicReviewQueryDto, UpdateReviewDto } from './dto/review.dto.js';
import { CompanyReview } from './entities/company-review.entity.js';
import { roundRating } from './rating.js';

const isUniqueViolation = (e: unknown) =>
  e instanceof QueryFailedError && (e as QueryFailedError & { driverError?: { code?: string } }).driverError?.code === '23505';

const ORDER = {
  newest: 'r.created_at DESC, r.id DESC',
  highest: 'r.rating DESC, r.created_at DESC, r.id DESC',
  lowest: 'r.rating ASC, r.created_at DESC, r.id DESC',
} as const;

const ownView = (r: CompanyReview) => ({
  id: r.id,
  companyId: r.companyId,
  rating: r.rating,
  title: r.title,
  pros: r.pros,
  cons: r.cons,
  isAnonymous: r.isAnonymous,
  isHidden: r.isHidden,
  hiddenReason: r.hiddenReason,
  createdAt: r.createdAt,
  modifiedAt: r.modifiedAt,
});

/**
 * Đánh giá công ty. Mọi thao tác làm đổi điểm (tạo/sửa/xóa/ẩn/bỏ ẩn) chạy trong 1 transaction:
 *   1) khóa dòng công ty (FOR NO KEY UPDATE) — các thao tác khác trên CÙNG công ty phải xếp hàng;
 *   2) ghi đánh giá;
 *   3) tính lại AVG/COUNT từ đầu (chỉ bài chưa ẩn, chưa xóa) và lưu vào companies.
 * Khóa trước khi ghi nên lần tính lại luôn thấy mọi bài đã commit trước đó → không lệch số khi ghi đồng thời.
 * (Dùng NO KEY UPDATE thay vì UPDATE: không xung đột với khóa KEY SHARE mà khóa ngoại của INSERT giữ → tránh deadlock.)
 */
@Injectable()
export class ReviewsService {
  constructor(
    private readonly ds: DataSource,
    @InjectRepository(CompanyReview) private readonly repo: Repository<CompanyReview>,
  ) {}

  // ---------- Công khai ----------

  async listPublic(slug: string, q: PublicReviewQueryDto) {
    const [company] = await this.ds.query(
      `SELECT id, rating_avg::float AS avg, rating_count AS count FROM companies
       WHERE slug = $1 AND verify_status = 'VERIFIED' AND deleted_at IS NULL`,
      [slug],
    );
    if (!company) throw new NotFoundException('Không tìm thấy công ty');
    const visible = `r.company_id = $1 AND NOT r.is_hidden AND r.deleted_at IS NULL`;
    const rows = await this.ds.query(
      `SELECT r.id, r.rating, r.title, r.pros, r.cons, r.created_at AS "createdAt", r.modified_at AS "modifiedAt",
              CASE WHEN r.is_anonymous THEN 'Ẩn danh' ELSE coalesce(cp.full_name, u.full_name) END AS "authorName"
       FROM company_reviews r JOIN users u ON u.id = r.candidate_id LEFT JOIN candidate_profiles cp ON cp.user_id = r.candidate_id
       WHERE ${visible}
       ORDER BY ${ORDER[q.sort ?? 'newest']}
       LIMIT $2 OFFSET $3`,
      [company.id, q.limit, pageOffset(q)],
    );
    const dist: { rating: number; n: number }[] = await this.ds.query(
      `SELECT rating, count(*)::int AS n FROM company_reviews r WHERE ${visible} GROUP BY rating`,
      [company.id],
    );
    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Record<number, number>;
    for (const d of dist) distribution[d.rating] = d.n;
    const page = paginate(rows, company.count, q);
    return { ...page, summary: { avg: company.avg, count: company.count, distribution } };
  }

  // ---------- Ứng viên ----------

  async mine(candidateId: number, companyId: number) {
    const r = await this.repo.findOneBy({ candidateId, companyId });
    // Bọc trong object: Nest trả body rỗng (không phải JSON null) khi handler trả null.
    return { review: r ? ownView(r) : null };
  }

  async create(candidateId: number, companyId: number, dto: CreateReviewDto) {
    try {
      const saved = await this.ds.transaction(async (m) => {
        const [c] = await m.query(`SELECT verify_status FROM companies WHERE id = $1 AND deleted_at IS NULL FOR NO KEY UPDATE`, [companyId]);
        if (!c) throw new NotFoundException('Không tìm thấy công ty');
        if (c.verify_status !== 'VERIFIED') throw new ConflictException('Chỉ đánh giá được công ty đã xác minh');
        if (await m.existsBy(CompanyReview, { companyId, candidateId })) throw this.duplicate();
        const r = await m.save(
          m.create(CompanyReview, {
            rating: dto.rating,
            title: dto.title,
            pros: dto.pros,
            cons: dto.cons,
            isAnonymous: dto.isAnonymous ?? false,
            companyId,
            candidateId,
            createdBy: candidateId,
          }),
        );
        await this.recalc(m, companyId);
        return r;
      });
      return ownView(saved);
    } catch (e) {
      if (isUniqueViolation(e)) throw this.duplicate();
      throw e;
    }
  }

  async update(candidateId: number, id: number, dto: UpdateReviewDto) {
    return ownView(
      await this.mutate(id, { candidateId }, (r) => {
        Object.assign(r, dto);
        r.modifiedBy = candidateId;
      }),
    );
  }

  async remove(candidateId: number, id: number) {
    await this.mutate(id, { candidateId }, (r) => {
      r.deletedAt = new Date();
      r.deletedBy = candidateId;
    });
  }

  // ---------- Admin ----------

  async adminList(q: AdminReviewQueryDto) {
    const params: unknown[] = [];
    const where = ['r.deleted_at IS NULL'];
    if (q.hidden) where.push(`r.is_hidden = ${q.hidden === 'true'}`);
    const kw = normalizeKeyword(q.q);
    if (kw) {
      params.push(kw);
      where.push(
        `(immutable_unaccent(lower(c.name)) LIKE '%' || immutable_unaccent(lower($1)) || '%'
          OR immutable_unaccent(lower(r.title)) LIKE '%' || immutable_unaccent(lower($1)) || '%')`,
      );
    }
    const from = `FROM company_reviews r JOIN companies c ON c.id = r.company_id JOIN users u ON u.id = r.candidate_id
                  WHERE ${where.join(' AND ')}`;
    const [{ total }] = await this.ds.query(`SELECT count(*)::int AS total ${from}`, params);
    const rows = await this.ds.query(
      `SELECT r.id, r.rating, r.title, r.pros, r.cons, r.is_anonymous AS "isAnonymous", r.is_hidden AS "isHidden",
              r.hidden_reason AS "hiddenReason", r.created_at AS "createdAt",
              c.id AS "companyId", c.name AS "companyName", c.slug AS "companySlug",
              u.id AS "authorId", u.full_name AS "authorName", u.email AS "authorEmail"
       ${from} ORDER BY r.created_at DESC, r.id DESC LIMIT ${q.limit} OFFSET ${pageOffset(q)}`,
      params,
    );
    const items = rows.map(({ companyId, companyName, companySlug, authorId, authorName, authorEmail, ...r }: Record<string, unknown>) => ({
      ...r,
      company: { id: companyId, name: companyName, slug: companySlug },
      author: { id: authorId, fullName: authorName, email: authorEmail },
    }));
    return paginate(items, total, q);
  }

  async setHidden(adminId: number, id: number, hidden: boolean, reason?: string) {
    return ownView(
      await this.mutate(id, {}, (r) => {
        r.isHidden = hidden;
        r.hiddenReason = hidden ? (reason ?? null) : null;
        r.modifiedBy = adminId;
      }),
    );
  }

  // ---------- nội bộ ----------

  /** Tìm bài (lọc theo chủ nếu có) → khóa công ty → sửa → tính lại điểm. */
  private async mutate(id: number, owner: { candidateId?: number }, change: (r: CompanyReview) => void) {
    const found = await this.repo.findOneBy({ id, ...owner });
    if (!found) throw new NotFoundException('Không tìm thấy đánh giá');
    return this.ds.transaction(async (m) => {
      await m.query(`SELECT 1 FROM companies WHERE id = $1 FOR NO KEY UPDATE`, [found.companyId]);
      const r = await m.findOneBy(CompanyReview, { id, ...owner });
      if (!r) throw new NotFoundException('Không tìm thấy đánh giá');
      change(r);
      const out = await m.save(r);
      await this.recalc(m, r.companyId);
      return out;
    });
  }

  /** Tính lại điểm công ty từ đầu (gọi khi đã khóa dòng công ty). */
  async recalc(m: EntityManager, companyId: number): Promise<void> {
    const [{ avg, count }] = await m.query(
      `SELECT avg(rating) AS avg, count(*)::int AS count FROM company_reviews
       WHERE company_id = $1 AND NOT is_hidden AND deleted_at IS NULL`,
      [companyId],
    );
    await m.query(`UPDATE companies SET rating_avg = $2, rating_count = $3 WHERE id = $1`, [companyId, roundRating(avg), count]);
  }

  private duplicate() {
    return new ConflictException('Bạn đã đánh giá công ty này, hãy sửa đánh giá cũ');
  }
}
