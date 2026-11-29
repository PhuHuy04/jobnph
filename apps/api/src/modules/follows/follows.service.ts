import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { pageOffset, paginate } from '../../common/utils/paginate.js';
import { CompaniesService } from '../companies/companies.service.js';

@Injectable()
export class FollowsService {
  constructor(
    private readonly ds: DataSource,
    private readonly companies: CompaniesService,
  ) {}

  /** Theo dõi (idempotent). Chỉ công ty đã xác minh. */
  async follow(candidateId: number, companyId: number) {
    const [c] = await this.ds.query(
      `SELECT 1 FROM companies WHERE id = $1 AND verify_status = 'VERIFIED' AND deleted_at IS NULL`,
      [companyId],
    );
    if (!c) throw new NotFoundException('Không tìm thấy công ty');
    await this.ds.query(
      `INSERT INTO company_follows (candidate_id, company_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [candidateId, companyId],
    );
  }

  async unfollow(candidateId: number, companyId: number) {
    await this.ds.query(`DELETE FROM company_follows WHERE candidate_id = $1 AND company_id = $2`, [candidateId, companyId]);
  }

  async ids(candidateId: number): Promise<number[]> {
    const rows: { company_id: number }[] = await this.ds.query(
      `SELECT company_id FROM company_follows WHERE candidate_id = $1 ORDER BY created_at DESC`,
      [candidateId],
    );
    return rows.map((r) => r.company_id);
  }

  async list(candidateId: number, q: PaginationQueryDto) {
    const [{ total }] = await this.ds.query(
      `SELECT count(*)::int AS total FROM company_follows f JOIN companies c ON c.id = f.company_id
       WHERE f.candidate_id = $1 AND c.deleted_at IS NULL`,
      [candidateId],
    );
    const rows: { company_id: number; created_at: Date }[] = await this.ds.query(
      `SELECT f.company_id, f.created_at FROM company_follows f JOIN companies c ON c.id = f.company_id
       WHERE f.candidate_id = $1 AND c.deleted_at IS NULL
       ORDER BY f.created_at DESC LIMIT $2 OFFSET $3`,
      [candidateId, q.limit, pageOffset(q)],
    );
    const cards = await this.companies.cardsByIds(rows.map((r) => r.company_id));
    const items = rows.flatMap((r) => {
      const card = cards.get(r.company_id);
      return card ? [{ ...card, followedAt: r.created_at }] : [];
    });
    return paginate(items, total, q);
  }

  /** User id của những người theo dõi công ty (gửi thông báo khi có tin mới). */
  async followerIds(m: EntityManager, companyId: number): Promise<number[]> {
    const rows: { candidate_id: number }[] = await m.query(
      `SELECT f.candidate_id FROM company_follows f JOIN users u ON u.id = f.candidate_id
       WHERE f.company_id = $1 AND u.status = 'ACTIVE'`,
      [companyId],
    );
    return rows.map((r) => r.candidate_id);
  }
}
