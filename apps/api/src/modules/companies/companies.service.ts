import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { CompanyMemberRole, CompanyVerifyStatus } from '../../common/enums.js';
import { tableExists } from '../../common/utils/db.js';
import { pageOffset, paginate } from '../../common/utils/paginate.js';
import { sanitizeRichText } from '../../common/utils/sanitize.js';
import { normalizeKeyword, toSlug, uniqueSlug } from '../../common/utils/slug.js';
import { LocationsService } from '../locations/locations.service.js';
import { simpleMail } from '../mail/mail-templates.js';
import { MailService } from '../mail/mail.service.js';
import { StorageService } from '../storage/storage.service.js';
import { CompanyAccessService } from './company-access.service.js';
import {
  AddressDto,
  AdminCompanyQueryDto,
  CompanyQueryDto,
  CreateCompanyDto,
  UpdateCompanyDto,
} from './dto/company.dto.js';
import { CompanyAddress } from './entities/company-address.entity.js';
import { CompanyMember } from './entities/company-member.entity.js';
import { Company } from './entities/company.entity.js';

/** Sự kiện để module khác (thông báo) lắng nghe khi admin duyệt/từ chối công ty. */
export type CompanyReviewedHook = (
  m: EntityManager,
  company: Company,
  ownerIds: number[],
  approved: boolean,
) => Promise<void>;

@Injectable()
export class CompaniesService {
  private readonly reviewedHooks: CompanyReviewedHook[] = [];

  constructor(
    private readonly ds: DataSource,
    @InjectRepository(Company) private readonly repo: Repository<Company>,
    @InjectRepository(CompanyAddress) private readonly addresses: Repository<CompanyAddress>,
    private readonly access: CompanyAccessService,
    private readonly locations: LocationsService,
    private readonly storage: StorageService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  onReviewed(hook: CompanyReviewedHook) {
    this.reviewedHooks.push(hook);
  }

  async create(userId: number, dto: CreateCompanyDto) {
    if (await this.access.getMembership(userId)) throw new ConflictException('Bạn đã có hồ sơ công ty');
    await this.assertTaxFree(dto.taxCode);
    await this.assertAddresses(dto.addresses);
    const slug = await uniqueSlug(toSlug(dto.name), (s) => this.repo.existsBy({ slug: s }));

    const company = await this.ds.transaction(async (m) => {
      const { addresses, description, ...rest } = dto;
      const c = await m.save(
        m.create(Company, { ...rest, slug, description: sanitizeRichText(description), createdBy: userId }),
      );
      await m.insert(CompanyMember, { companyId: c.id, userId, role: CompanyMemberRole.OWNER });
      await this.replaceAddresses(m, c.id, addresses);
      return c;
    });
    return this.mine(userId, company);
  }

  async mine(userId: number, preloaded?: Company) {
    const c = preloaded ?? (await this.access.getMyCompany(userId));
    const member = await this.access.getMembership(userId);
    return { ...(await this.privateView(c)), myRole: member?.role ?? null };
  }

  /**
   * Sửa hồ sơ:
   * - Đang REJECTED → sửa xong tự gửi duyệt lại (PENDING), xóa lý do.
   * - Đang VERIFIED mà đổi tên/MST (thông tin pháp lý) → phải duyệt lại.
   */
  async update(userId: number, dto: UpdateCompanyDto) {
    const c = await this.access.getMyCompany(userId);
    if (dto.taxCode && dto.taxCode !== c.taxCode) await this.assertTaxFree(dto.taxCode, c.id);
    const legalChanged =
      (dto.taxCode !== undefined && dto.taxCode !== c.taxCode) || (dto.name !== undefined && dto.name !== c.name);

    if (dto.name && dto.name !== c.name) {
      c.slug = await uniqueSlug(toSlug(dto.name), async (s) => s !== c.slug && (await this.repo.existsBy({ slug: s })));
    }
    const { description, ...rest } = dto;
    Object.assign(c, rest);
    if (description !== undefined) c.description = sanitizeRichText(description);
    if (c.verifyStatus === CompanyVerifyStatus.REJECTED || (c.verifyStatus === CompanyVerifyStatus.VERIFIED && legalChanged)) {
      c.verifyStatus = CompanyVerifyStatus.PENDING;
      c.rejectReason = null;
      c.verifiedAt = null;
    }
    c.modifiedBy = userId;
    await this.repo.save(c);
    return this.mine(userId);
  }

  async setAddresses(userId: number, list: AddressDto[]) {
    const c = await this.access.getMyCompany(userId);
    await this.assertAddresses(list);
    await this.ds.transaction((m) => this.replaceAddresses(m, c.id, list));
    return this.mine(userId);
  }

  async setImage(userId: number, kind: 'logo' | 'cover', file: Express.Multer.File | undefined) {
    const c = await this.access.getMyCompany(userId);
    const key = await this.storage.saveImage(file, kind);
    const field = kind === 'logo' ? 'logoKey' : 'coverKey';
    const old = c[field];
    await this.repo.update(c.id, { [field]: key, modifiedBy: userId });
    await this.storage.remove(old);
    return { [`${kind}Url`]: this.storage.publicUrl(key) };
  }

  /** Bỏ logo / ảnh bìa → trang công ty quay về ảnh mặc định. Gọi lại khi đã trống vẫn thành công. */
  async removeImage(userId: number, kind: 'logo' | 'cover') {
    const c = await this.access.getMyCompany(userId);
    const field = kind === 'logo' ? 'logoKey' : 'coverKey';
    const old = c[field];
    if (old) {
      await this.repo.update(c.id, { [field]: null, modifiedBy: userId });
      await this.storage.remove(old);
    }
    return { [`${kind}Url`]: null };
  }

  // ---------- Công khai ----------

  async publicList(q: CompanyQueryDto) {
    return this.list(q, CompanyVerifyStatus.VERIFIED, false);
  }

  async publicDetail(slug: string) {
    const c = await this.repo.findOneBy({ slug, verifyStatus: CompanyVerifyStatus.VERIFIED });
    if (!c) throw new NotFoundException('Không tìm thấy công ty');
    const [counts, addresses, followerCount] = await Promise.all([
      this.openJobCounts([c.id]),
      this.addressViews(c.id),
      this.followerCount(c.id),
    ]);
    return { ...this.publicView(c), description: c.description, addresses, openJobCount: counts.get(c.id) ?? 0, followerCount };
  }

  /** Thẻ công ty (giống item danh sách công khai) cho các id — dùng ở "Công ty theo dõi". */
  async cardsByIds(ids: number[]) {
    const map = new Map<number, ReturnType<CompaniesService['publicView']> & { provinces: string[]; openJobCount: number }>();
    if (!ids.length) return map;
    const rows = await this.repo.findBy({ id: In(ids) });
    const counts = await this.openJobCounts(ids);
    for (const c of rows) {
      map.set(c.id, { ...this.publicView(c), provinces: await this.provinceNames(c.id), openJobCount: counts.get(c.id) ?? 0 });
    }
    return map;
  }

  private async followerCount(companyId: number): Promise<number> {
    if (!(await tableExists(this.ds, 'company_follows'))) return 0;
    const [{ n }] = await this.ds.query(`SELECT count(*)::int AS n FROM company_follows WHERE company_id = $1`, [companyId]);
    return n;
  }

  // ---------- Admin ----------

  adminList(q: AdminCompanyQueryDto) {
    return this.list(q, q.status, true);
  }

  async verify(companyId: number, adminId: number) {
    return this.review(companyId, adminId, true);
  }

  async reject(companyId: number, adminId: number, reason: string) {
    return this.review(companyId, adminId, false, reason);
  }

  private async review(companyId: number, adminId: number, approve: boolean, reason?: string) {
    const ownerIds = await this.access.memberIds(companyId);
    const c = await this.ds.transaction(async (m) => {
      // Khóa dòng để 2 admin bấm cùng lúc không duyệt 2 lần
      const row = await m.findOne(Company, { where: { id: companyId }, lock: { mode: 'pessimistic_write' } });
      if (!row) throw new NotFoundException('Không tìm thấy công ty');
      if (row.verifyStatus !== CompanyVerifyStatus.PENDING) {
        throw new ConflictException('Công ty không ở trạng thái chờ duyệt');
      }
      row.verifyStatus = approve ? CompanyVerifyStatus.VERIFIED : CompanyVerifyStatus.REJECTED;
      row.verifiedAt = approve ? new Date() : null;
      row.rejectReason = approve ? null : reason!;
      row.modifiedBy = adminId;
      await m.save(row);
      for (const hook of this.reviewedHooks) await hook(m, row, ownerIds, approve);
      return row;
    });

    const owners = await this.ds.query(`SELECT email, full_name FROM users WHERE id = ANY($1)`, [ownerIds]);
    const link = { href: `${this.config.get('APP_URL')}/nha-tuyen-dung/cong-ty`, text: 'Xem hồ sơ công ty' };
    for (const o of owners) {
      const mail = approve
        ? simpleMail('Công ty của bạn đã được xác minh', 'Hồ sơ công ty đã được duyệt', [
            `Chào ${o.full_name},`,
            `Công ty "${c.name}" đã được xác minh. Bạn có thể bắt đầu đăng tin tuyển dụng.`,
          ], link)
        : simpleMail('Hồ sơ công ty chưa được duyệt', 'Hồ sơ công ty bị từ chối', [
            `Chào ${o.full_name},`,
            `Công ty "${c.name}" chưa được duyệt với lý do: ${reason}`,
            'Vui lòng cập nhật thông tin để gửi duyệt lại.',
          ], link);
      await this.mail.send({ to: o.email, ...mail });
    }
    return this.privateView(c);
  }

  // ---------- Dùng chung ----------

  private async list(q: CompanyQueryDto, status: CompanyVerifyStatus | undefined, admin: boolean) {
    const qb = this.repo.createQueryBuilder('c');
    if (status) qb.andWhere('c.verifyStatus = :status', { status });
    const kw = normalizeKeyword(q.q);
    if (kw) {
      qb.andWhere(
        `(immutable_unaccent(lower(c.name)) LIKE '%' || immutable_unaccent(lower(:kw)) || '%'${admin ? ' OR c.tax_code = :kw' : ''})`,
        { kw },
      );
    }
    if (q.provinceId) {
      qb.andWhere('EXISTS (SELECT 1 FROM company_addresses a WHERE a.company_id = c.id AND a.province_id = :pid)', {
        pid: q.provinceId,
      });
    }
    qb.orderBy(admin ? 'c.createdAt' : 'c.ratingAvg', 'DESC').addOrderBy('c.id', 'DESC');
    const [rows, total] = await qb.skip(pageOffset(q)).take(q.limit).getManyAndCount();
    const counts = await this.openJobCounts(rows.map((r) => r.id));
    const items = await Promise.all(
      rows.map(async (c) => ({
        ...(admin ? await this.privateView(c) : this.publicView(c)),
        provinces: await this.provinceNames(c.id),
        openJobCount: counts.get(c.id) ?? 0,
      })),
    );
    return paginate(items, total, q);
  }

  /** Số tin đang mở của từng công ty (bảng jobs tạo ở migration sau). */
  async openJobCounts(ids: number[]): Promise<Map<number, number>> {
    const map = new Map<number, number>();
    if (!ids.length || !(await tableExists(this.ds, 'jobs'))) return map;
    const rows: { company_id: number; n: number }[] = await this.ds.query(
      `SELECT company_id, count(*)::int AS n FROM jobs
       WHERE company_id = ANY($1) AND status = 'PUBLISHED' AND deleted_at IS NULL
         AND due_date >= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
       GROUP BY company_id`,
      [ids],
    );
    for (const r of rows) map.set(r.company_id, r.n);
    return map;
  }

  private async provinceNames(companyId: number): Promise<string[]> {
    const rows: { name: string }[] = await this.ds.query(
      `SELECT DISTINCT p.name FROM company_addresses a JOIN provinces p ON p.id = a.province_id WHERE a.company_id = $1`,
      [companyId],
    );
    return rows.map((r) => r.name);
  }

  private async addressViews(companyId: number) {
    return this.ds.query(
      `SELECT a.id, a.province_id AS "provinceId", p.name AS "provinceName", a.ward_id AS "wardId",
              w.name AS "wardName", a.address_detail AS "addressDetail"
       FROM company_addresses a JOIN provinces p ON p.id = a.province_id LEFT JOIN wards w ON w.id = a.ward_id
       WHERE a.company_id = $1 ORDER BY a.id`,
      [companyId],
    );
  }

  private publicView(c: Company) {
    return {
      id: c.id,
      name: c.name,
      slug: c.slug,
      logoUrl: this.storage.publicUrl(c.logoKey),
      coverUrl: this.storage.publicUrl(c.coverKey),
      size: c.size,
      website: c.website,
      ratingAvg: c.ratingAvg,
      ratingCount: c.ratingCount,
    };
  }

  private async privateView(c: Company) {
    return {
      ...this.publicView(c),
      taxCode: c.taxCode,
      email: c.email,
      phone: c.phone,
      description: c.description,
      verifyStatus: c.verifyStatus,
      rejectReason: c.rejectReason,
      verifiedAt: c.verifiedAt,
      createdAt: c.createdAt,
      addresses: await this.addressViews(c.id),
    };
  }

  private async replaceAddresses(m: EntityManager, companyId: number, list: AddressDto[]) {
    await m.delete(CompanyAddress, { companyId });
    await m.insert(
      CompanyAddress,
      list.map((a) => ({ companyId, provinceId: a.provinceId, wardId: a.wardId ?? null, addressDetail: a.addressDetail })),
    );
  }

  private async assertAddresses(list: AddressDto[]) {
    for (const a of list) await this.locations.assertValidAddress(a.provinceId, a.wardId);
  }

  private async assertTaxFree(taxCode: string, exceptId?: number) {
    const other = await this.repo.findOneBy({ taxCode });
    if (other && other.id !== exceptId) throw new ConflictException('Mã số thuế đã được đăng ký');
  }
}
