import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { CompanyVerifyStatus, JobStatus } from '../../common/enums.js';
import { pageOffset, paginate } from '../../common/utils/paginate.js';
import { sanitizeRichText } from '../../common/utils/sanitize.js';
import { normalizeKeyword, toSlug } from '../../common/utils/slug.js';
import { addDays, vnToday } from '../../common/utils/vn-date.js';
import { Category } from '../categories/entities/category.entity.js';
import { CompanyAccessService } from '../companies/company-access.service.js';
import { Company } from '../companies/entities/company.entity.js';
import { LocationsService } from '../locations/locations.service.js';
import { simpleMail } from '../mail/mail-templates.js';
import { MailService } from '../mail/mail.service.js';
import { SkillsService } from '../skills/skills.service.js';
import { StorageService } from '../storage/storage.service.js';
import { AdminJobQueryDto, CreateJobDto, EmployerJobQueryDto, UpdateJobDto } from './dto/job.dto.js';
import { JobLocation } from './entities/job-location.entity.js';
import { Job } from './entities/job.entity.js';
import { assertJobTransition } from './job-status.machine.js';

/** Sửa các trường này khi tin đang đăng → phải duyệt lại (tránh "đăng tin A rồi sửa thành tin B"). */
const IMPORTANT_FIELDS = ['title', 'description', 'salaryMin', 'salaryMax', 'salaryNegotiable'] as const;
const RICH_FIELDS = ['description', 'requirement', 'benefit'] as const;
export const MAX_DUE_DAYS = 90;

/** firstPublish = lần đầu tin được đăng (duyệt lại sau khi sửa thì false). */
export type JobReviewedHook = (m: EntityManager, job: Job, approved: boolean, info: { firstPublish: boolean }) => Promise<void>;

@Injectable()
export class JobsService {
  private readonly reviewedHooks: JobReviewedHook[] = [];

  constructor(
    private readonly ds: DataSource,
    @InjectRepository(Job) private readonly repo: Repository<Job>,
    private readonly access: CompanyAccessService,
    private readonly locations: LocationsService,
    private readonly skills: SkillsService,
    private readonly storage: StorageService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  onReviewed(hook: JobReviewedHook) {
    this.reviewedHooks.push(hook);
  }

  // ===================== Nhà tuyển dụng =====================

  async create(userId: number, dto: CreateJobDto) {
    const company = await this.access.getMyCompany(userId);
    await this.validate(dto);
    const job = await this.ds.transaction(async (m) => {
      const { locations, skillIds, ...fields } = dto;
      const row = m.create(Job, {
        ...this.clean(fields),
        companyId: company.id,
        status: JobStatus.DRAFT,
        slug: `tmp-${Date.now()}-${Math.random()}`,
        createdBy: userId,
      });
      this.normalizeSalary(row);
      await m.save(row);
      row.slug = `${toSlug(row.title)}-${row.id}`;
      await m.save(row);
      await this.replaceLocations(m, row.id, locations);
      await this.replaceSkills(m, row.id, skillIds ?? []);
      return row;
    });
    return this.employerView(job);
  }

  async employerList(userId: number, q: EmployerJobQueryDto) {
    const company = await this.access.getMyCompany(userId);
    const where = { companyId: company.id, ...(q.status ? { status: q.status } : {}) };
    const [rows, total] = await this.repo.findAndCount({
      where,
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: pageOffset(q),
      take: q.limit,
    });
    const counts = await this.applicationCounts(rows.map((r) => r.id));
    return paginate(
      rows.map((j) => ({ ...this.summary(j), applicationCount: counts.get(j.id) ?? 0 })),
      total,
      q,
    );
  }

  async employerGet(userId: number, jobId: number) {
    return this.employerView(await this.getOwnedJob(userId, jobId));
  }

  /** Tin phải thuộc công ty của NTD; không phải → 404 (không lộ tin của công ty khác). */
  async getOwnedJob(userId: number, jobId: number): Promise<Job> {
    const membership = await this.access.getMembership(userId);
    const job = membership && (await this.repo.findOneBy({ id: jobId, companyId: membership.companyId }));
    if (!job) throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    return job;
  }

  async update(userId: number, jobId: number, dto: UpdateJobDto) {
    const job = await this.getOwnedJob(userId, jobId);
    if (![JobStatus.DRAFT, JobStatus.REJECTED, JobStatus.PUBLISHED].includes(job.status)) {
      throw new ConflictException('Không thể sửa tin ở trạng thái này');
    }
    const { locations, skillIds, ...fields } = dto;
    const cleaned = this.clean(fields);
    const importantChanged = IMPORTANT_FIELDS.some(
      (f) => cleaned[f] !== undefined && cleaned[f] !== job[f],
    );
    const merged = Object.assign(new Job(), job, cleaned);
    this.normalizeSalary(merged);
    await this.validate({
      categoryId: merged.categoryId,
      salaryMin: merged.salaryMin,
      salaryMax: merged.salaryMax,
      salaryNegotiable: merged.salaryNegotiable,
      // Tin đang đăng: chỉ kiểm tra hạn nộp khi NTD đổi hạn (hạn cũ có thể đã gần hết)
      dueDate: dto.dueDate ?? (job.status === JobStatus.PUBLISHED ? undefined : (merged.dueDate ?? undefined)),
      locations,
      skillIds,
    });

    await this.ds.transaction(async (m) => {
      if (cleaned.title && cleaned.title !== job.title) merged.slug = `${toSlug(cleaned.title)}-${job.id}`;
      if (job.status === JobStatus.PUBLISHED && importantChanged) {
        assertJobTransition(job.status, JobStatus.PENDING, 'EMPLOYER');
        merged.status = JobStatus.PENDING;
      }
      merged.modifiedBy = userId;
      await m.save(merged);
      if (locations) await this.replaceLocations(m, job.id, locations);
      if (skillIds) await this.replaceSkills(m, job.id, skillIds);
    });
    return this.employerGet(userId, jobId);
  }

  async submit(userId: number, jobId: number) {
    const job = await this.getOwnedJob(userId, jobId);
    const company = await this.ds.getRepository(Company).findOneByOrFail({ id: job.companyId });
    if (company.verifyStatus !== CompanyVerifyStatus.VERIFIED) {
      throw new ConflictException('Công ty chưa được xác minh');
    }
    if (!job.dueDate) throw new BadRequestException('Vui lòng chọn hạn nộp hồ sơ');
    this.assertDueDate(job.dueDate);
    assertJobTransition(job.status, JobStatus.PENDING, 'EMPLOYER');
    await this.repo.update(job.id, { status: JobStatus.PENDING, rejectReason: null, modifiedBy: userId });
    return this.employerGet(userId, jobId);
  }

  async close(userId: number, jobId: number) {
    const job = await this.getOwnedJob(userId, jobId);
    assertJobTransition(job.status, JobStatus.CLOSED, 'EMPLOYER');
    await this.repo.update(job.id, { status: JobStatus.CLOSED, modifiedBy: userId });
    return this.employerGet(userId, jobId);
  }

  async duplicate(userId: number, jobId: number) {
    const src = await this.getOwnedJob(userId, jobId);
    const suffix = ' (bản sao)';
    const copy = await this.ds.transaction(async (m) => {
      const { id: _id, createdAt: _c, modifiedAt: _m, deletedAt: _d, ...fields } = src;
      const row = m.create(Job, {
        ...fields,
        title: src.title.slice(0, 150 - suffix.length) + suffix,
        status: JobStatus.DRAFT,
        dueDate: null,
        rejectReason: null,
        publishedAt: null,
        viewCount: 0,
        slug: `tmp-${Date.now()}-${Math.random()}`,
        createdBy: userId,
        modifiedBy: null,
      });
      await m.save(row);
      row.slug = `${toSlug(row.title)}-${row.id}`;
      await m.save(row);
      await m.query(
        `INSERT INTO job_locations (job_id, province_id, ward_id, address)
         SELECT $1, province_id, ward_id, address FROM job_locations WHERE job_id = $2`,
        [row.id, src.id],
      );
      await m.query(`INSERT INTO job_skills (job_id, skill_id) SELECT $1, skill_id FROM job_skills WHERE job_id = $2`, [
        row.id,
        src.id,
      ]);
      return row;
    });
    return this.employerView(copy);
  }

  async remove(userId: number, jobId: number) {
    const job = await this.getOwnedJob(userId, jobId);
    if (job.status !== JobStatus.DRAFT) throw new ConflictException('Chỉ xóa được tin nháp');
    await this.repo.update(job.id, { deletedBy: userId });
    await this.repo.softDelete(job.id);
  }

  // ===================== Admin =====================

  async adminList(q: AdminJobQueryDto) {
    const qb = this.repo
      .createQueryBuilder('j')
      .innerJoin(Company, 'c', 'c.id = j.company_id')
      .addSelect(['c.name', 'c.slug'])
      .orderBy('j.modified_at', 'DESC')
      .addOrderBy('j.id', 'DESC');
    if (q.status) qb.andWhere('j.status = :st', { st: q.status });
    const kw = normalizeKeyword(q.q);
    if (kw) qb.andWhere(`immutable_unaccent(lower(j.title)) LIKE '%' || immutable_unaccent(lower(:kw)) || '%'`, { kw });
    const total = await qb.getCount();
    const raw = await qb.offset(pageOffset(q)).limit(q.limit).getRawAndEntities();
    const items = raw.entities.map((j, i) => ({
      ...this.summary(j),
      company: { name: raw.raw[i].c_name, slug: raw.raw[i].c_slug },
    }));
    return paginate(items, total, q);
  }

  async adminGet(jobId: number) {
    const job = await this.repo.findOneBy({ id: jobId });
    if (!job) throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    return this.employerView(job);
  }

  approve(jobId: number, adminId: number) {
    return this.review(jobId, adminId, true);
  }

  reject(jobId: number, adminId: number, reason: string) {
    return this.review(jobId, adminId, false, reason);
  }

  private async review(jobId: number, adminId: number, approve: boolean, reason?: string) {
    const job = await this.ds.transaction(async (m) => {
      const row = await m.findOne(Job, { where: { id: jobId }, lock: { mode: 'pessimistic_write' } });
      if (!row) throw new NotFoundException('Không tìm thấy tin tuyển dụng');
      const to = approve ? JobStatus.PUBLISHED : JobStatus.REJECTED;
      assertJobTransition(row.status, to, 'ADMIN');
      const firstPublish = approve && row.publishedAt == null;
      if (approve) {
        if (row.dueDate && row.dueDate < vnToday()) throw new ConflictException('Tin đã quá hạn nộp, không thể duyệt');
        row.publishedAt = new Date();
        row.rejectReason = null;
      } else {
        row.rejectReason = reason!;
      }
      row.status = to;
      row.modifiedBy = adminId;
      await m.save(row);
      for (const hook of this.reviewedHooks) await hook(m, row, approve, { firstPublish });
      return row;
    });

    if (job.createdBy) {
      const [u] = await this.ds.query(`SELECT email, full_name FROM users WHERE id = $1`, [job.createdBy]);
      if (u) {
        const link = { href: `${this.config.get('APP_URL')}/nha-tuyen-dung/tin-tuyen-dung/${job.id}`, text: 'Xem tin' };
        const mail = approve
          ? simpleMail('Tin tuyển dụng đã được duyệt', 'Tin của bạn đã được đăng', [
              `Chào ${u.full_name},`,
              `Tin "${job.title}" đã được duyệt và hiển thị công khai.`,
            ], link)
          : simpleMail('Tin tuyển dụng chưa được duyệt', 'Tin của bạn bị từ chối', [
              `Chào ${u.full_name},`,
              `Tin "${job.title}" chưa được duyệt với lý do: ${reason}`,
            ], link);
        await this.mail.send({ to: u.email, ...mail });
      }
    }
    return this.employerView(job);
  }

  // ===================== Dùng cho module khác =====================

  /** Tin còn nhận hồ sơ: PUBLISHED, còn hạn (giờ VN), công ty đã xác minh. */
  async getAppliable(jobId: number): Promise<Job> {
    const job = await this.repo.findOneBy({ id: jobId });
    if (!job) throw new NotFoundException('Không tìm thấy tin tuyển dụng');
    const company = await this.ds.getRepository(Company).findOneBy({ id: job.companyId });
    if (
      job.status !== JobStatus.PUBLISHED ||
      !job.dueDate ||
      job.dueDate < vnToday() ||
      company?.verifyStatus !== CompanyVerifyStatus.VERIFIED
    ) {
      throw new BadRequestException('Tin tuyển dụng không còn nhận hồ sơ');
    }
    return job;
  }

  // ===================== Hiển thị =====================

  summary(j: Job) {
    return {
      id: j.id,
      slug: j.slug,
      title: j.title,
      status: j.status,
      rejectReason: j.rejectReason,
      salaryMin: j.salaryMin,
      salaryMax: j.salaryMax,
      salaryNegotiable: j.salaryNegotiable,
      dueDate: j.dueDate,
      publishedAt: j.publishedAt,
      viewCount: j.viewCount,
      createdAt: j.createdAt,
      modifiedAt: j.modifiedAt,
    };
  }

  /** Chi tiết đầy đủ (NTD / admin / trang công khai dùng chung phần lõi). */
  async detail(j: Job) {
    const [locations, skills, category, company] = await Promise.all([
      this.ds.query(
        `SELECT l.province_id AS "provinceId", p.name AS "provinceName", l.ward_id AS "wardId",
                w.name AS "wardName", l.address
         FROM job_locations l JOIN provinces p ON p.id = l.province_id LEFT JOIN wards w ON w.id = l.ward_id
         WHERE l.job_id = $1 ORDER BY l.id`,
        [j.id],
      ),
      this.ds.query(
        `SELECT s.id, s.name, s.slug FROM job_skills js JOIN skills s ON s.id = js.skill_id WHERE js.job_id = $1 ORDER BY s.name`,
        [j.id],
      ),
      this.ds.getRepository(Category).findOne({ where: { id: j.categoryId }, withDeleted: true }),
      this.ds.getRepository(Company).findOne({ where: { id: j.companyId }, withDeleted: true }),
    ]);
    return {
      ...this.summary(j),
      description: j.description,
      requirement: j.requirement,
      benefit: j.benefit,
      level: j.level,
      experienceMin: j.experienceMin,
      quantity: j.quantity,
      workType: j.workType,
      qualification: j.qualification,
      workingTime: j.workingTime,
      category: category && { id: category.id, name: category.name, slug: category.slug },
      company: company && {
        id: company.id,
        name: company.name,
        slug: company.slug,
        logoUrl: this.storage.publicUrl(company.logoKey),
        size: company.size,
        website: company.website,
      },
      locations,
      skills,
    };
  }

  private async employerView(j: Job) {
    const counts = await this.applicationCounts([j.id]);
    return { ...(await this.detail(j)), applicationCount: counts.get(j.id) ?? 0 };
  }

  /** Số hồ sơ theo tin (bảng applications tạo ở Task 9). */
  async applicationCounts(ids: number[]): Promise<Map<number, number>> {
    const map = new Map<number, number>();
    if (!ids.length) return map;
    const [{ ok }] = await this.ds.query(`SELECT to_regclass('public.applications') IS NOT NULL AS ok`);
    if (!ok) return map;
    const rows: { job_id: number; n: number }[] = await this.ds.query(
      `SELECT job_id, count(*)::int AS n FROM applications WHERE job_id = ANY($1) GROUP BY job_id`,
      [ids],
    );
    for (const r of rows) map.set(r.job_id, r.n);
    return map;
  }

  // ===================== Kiểm tra dữ liệu =====================

  private clean<T extends Partial<Record<(typeof RICH_FIELDS)[number], string>>>(fields: T): T {
    const out = { ...fields };
    for (const f of RICH_FIELDS) if (out[f] !== undefined) out[f] = sanitizeRichText(out[f]) as T[typeof f];
    return out;
  }

  /** Thỏa thuận → bỏ số lương cho nhất quán. */
  private normalizeSalary(j: Job) {
    if (j.salaryNegotiable) {
      j.salaryMin = null;
      j.salaryMax = null;
    }
  }

  private async validate(dto: Partial<CreateJobDto> & { salaryMin?: number | null; salaryMax?: number | null }) {
    if (!dto.salaryNegotiable) {
      if (dto.salaryMin == null || dto.salaryMax == null) {
        throw new BadRequestException('Vui lòng nhập mức lương hoặc chọn Thỏa thuận');
      }
      if (dto.salaryMin > dto.salaryMax) {
        throw new BadRequestException('Lương tối thiểu phải nhỏ hơn hoặc bằng lương tối đa');
      }
    }
    if (dto.dueDate) this.assertDueDate(dto.dueDate);
    if (dto.categoryId !== undefined && !(await this.ds.getRepository(Category).existsBy({ id: dto.categoryId }))) {
      throw new BadRequestException('Ngành nghề không tồn tại');
    }
    for (const l of dto.locations ?? []) await this.locations.assertValidAddress(l.provinceId, l.wardId);
    if (dto.skillIds?.length) {
      const found = await this.skills.findByIds([...new Set(dto.skillIds)]);
      if (found.length !== new Set(dto.skillIds).size) throw new BadRequestException('Có kỹ năng không tồn tại');
    }
  }

  private assertDueDate(dueDate: string) {
    const today = vnToday();
    if (dueDate <= today) throw new BadRequestException('Hạn nộp phải từ ngày mai');
    if (dueDate > addDays(today, MAX_DUE_DAYS)) {
      throw new BadRequestException(`Hạn nộp tối đa ${MAX_DUE_DAYS} ngày kể từ hôm nay`);
    }
  }

  private async replaceLocations(m: EntityManager, jobId: number, list: CreateJobDto['locations']) {
    await m.delete(JobLocation, { jobId });
    await m.insert(
      JobLocation,
      list.map((l) => ({ jobId, provinceId: l.provinceId, wardId: l.wardId ?? null, address: l.address })),
    );
  }

  private async replaceSkills(m: EntityManager, jobId: number, skillIds: number[]) {
    await m.query(`DELETE FROM job_skills WHERE job_id = $1`, [jobId]);
    for (const sid of new Set(skillIds)) {
      await m.query(`INSERT INTO job_skills (job_id, skill_id) VALUES ($1, $2)`, [jobId, sid]);
    }
  }
}
