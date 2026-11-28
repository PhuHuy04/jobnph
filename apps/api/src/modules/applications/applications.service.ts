import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, QueryFailedError, Repository } from 'typeorm';
import { ApplicationStatus as A } from '../../common/enums.js';
import { pageOffset, paginate } from '../../common/utils/paginate.js';
import { CompanyAccessService } from '../companies/company-access.service.js';
import { CvsService } from '../cvs/cvs.service.js';
import { Job } from '../jobs/entities/job.entity.js';
import { JobsService } from '../jobs/jobs.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { StorageService } from '../storage/storage.service.js';
import { assertApplicationTransition, STATUS_NOTICE } from './application-status.machine.js';
import { ApplicationQueryDto, ApplyDto } from './dto/application.dto.js';
import { ApplicationStatusHistory } from './entities/application-status-history.entity.js';
import { Application } from './entities/application.entity.js';
import { Interview } from '../interviews/entities/interview.entity.js';
import { interviewView } from '../interviews/interview-view.js';

const isUniqueViolation = (e: unknown) =>
  e instanceof QueryFailedError && (e as QueryFailedError & { driverError?: { code?: string } }).driverError?.code === '23505';

/** Hồ sơ kết thúc → lịch phỏng vấn sắp tới tự hủy với lý do này. */
const AUTO_CANCEL_REASON: Partial<Record<A, string>> = {
  [A.WITHDRAWN]: 'Ứng viên đã rút hồ sơ',
  [A.REJECTED]: 'Hồ sơ đã bị từ chối',
};

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly ds: DataSource,
    @InjectRepository(Application) private readonly repo: Repository<Application>,
    private readonly jobs: JobsService,
    private readonly cvs: CvsService,
    private readonly storage: StorageService,
    private readonly access: CompanyAccessService,
    private readonly notifications: NotificationsService,
  ) {}

  // ===================== Ứng viên =====================

  /**
   * Nộp hồ sơ. Các bước trong 1 transaction:
   * kiểm tra tin còn nhận → CV là của mình → chép CV sang "cv-snapshot" →
   * tạo hồ sơ + lịch sử (null → APPLIED) + thông báo cho mọi thành viên công ty.
   * Nộp trùng: kiểm tra trước, và UNIQUE(job_id, candidate_id) trong DB chặn nốt
   * trường hợp 2 request đến cùng lúc.
   */
  async apply(candidateId: number, dto: ApplyDto) {
    const job = await this.jobs.getAppliable(dto.jobId);
    const cv = await this.cvs.getOwned(dto.cvId, candidateId);
    if (await this.repo.existsBy({ jobId: job.id, candidateId })) {
      throw new ConflictException('Bạn đã ứng tuyển tin này');
    }
    if (!cv.fileKey) throw new NotFoundException('CV này không có file');
    const snapshot = await this.storage.copy(cv.fileKey, 'cv-snapshot');
    try {
      const app = await this.ds.transaction(async (m) => {
        const row = await m.save(
          m.create(Application, {
            jobId: job.id,
            candidateId,
            cvId: cv.id,
            cvFileKeySnapshot: snapshot,
            cvFileName: cv.fileName ?? 'cv.pdf',
            cvTitle: cv.title,
            coverLetter: dto.coverLetter || null,
            status: A.APPLIED,
            createdBy: candidateId,
          }),
        );
        await this.addHistory(m, row.id, null, A.APPLIED, candidateId);
        const [{ full_name }] = await m.query(`SELECT full_name FROM users WHERE id = $1`, [candidateId]);
        for (const userId of await this.access.memberIds(job.companyId)) {
          await this.notifications.create(m, {
            userId,
            type: 'APPLICATION_NEW',
            title: 'Có hồ sơ ứng tuyển mới',
            body: `${full_name} vừa ứng tuyển vị trí "${job.title}"`,
            link: `/nha-tuyen-dung/ho-so/${row.id}`,
            data: { applicationId: row.id, jobId: job.id },
          });
        }
        return row;
      });
      return this.candidateView(app);
    } catch (e) {
      await this.storage.remove(snapshot); // không tạo được hồ sơ → bỏ file đã chép
      if (isUniqueViolation(e)) throw new ConflictException('Bạn đã ứng tuyển tin này');
      throw e;
    }
  }

  async myJobIds(candidateId: number): Promise<number[]> {
    const rows = await this.repo.find({ select: { jobId: true }, where: { candidateId } });
    return rows.map((r) => r.jobId);
  }

  async listMine(candidateId: number, q: ApplicationQueryDto) {
    const [rows, total] = await this.repo.findAndCount({
      where: { candidateId, ...(q.status ? { status: q.status } : {}) },
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: pageOffset(q),
      take: q.limit,
    });
    return paginate(await Promise.all(rows.map((r) => this.candidateView(r))), total, q);
  }

  async getMine(candidateId: number, id: number) {
    const app = await this.repo.findOneBy({ id, candidateId });
    if (!app) throw new NotFoundException('Không tìm thấy hồ sơ');
    return { ...(await this.candidateView(app)), history: await this.history(app.id), interviews: await this.interviews(app.id) };
  }

  async withdraw(candidateId: number, id: number) {
    await this.ds.transaction(async (m) => {
      const app = await m.findOne(Application, { where: { id, candidateId }, lock: { mode: 'pessimistic_write' } });
      if (!app) throw new NotFoundException('Không tìm thấy hồ sơ');
      assertApplicationTransition(app.status, A.WITHDRAWN, 'CANDIDATE');
      await this.setStatus(m, app, A.WITHDRAWN, candidateId, 'Ứng viên rút hồ sơ');
    });
    return this.getMine(candidateId, id);
  }

  // ===================== Nhà tuyển dụng =====================

  async listForJob(userId: number, jobId: number, q: ApplicationQueryDto) {
    await this.jobs.getOwnedJob(userId, jobId); // 404 nếu tin không thuộc công ty mình
    const params: unknown[] = [jobId];
    let statusSql = '';
    if (q.status) {
      params.push(q.status);
      statusSql = `AND a.status = $2`;
    }
    const [{ total }] = await this.ds.query(
      `SELECT count(*)::int AS total FROM applications a WHERE a.job_id = $1 ${statusSql}`,
      params,
    );
    const rows = await this.ds.query(
      `SELECT a.id, a.status, a.cv_title AS "cvTitle", a.created_at AS "createdAt", a.employer_note AS "employerNote",
              u.id AS "candidateId", coalesce(cp.full_name, u.full_name) AS "fullName", u.email,
              cp.phone, cp.avatar_key AS "avatarKey", cp.headline, cp.years_exp AS "yearsExp"
       FROM applications a
       JOIN users u ON u.id = a.candidate_id
       LEFT JOIN candidate_profiles cp ON cp.user_id = a.candidate_id
       WHERE a.job_id = $1 ${statusSql}
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT ${q.limit} OFFSET ${pageOffset(q)}`,
      params,
    );
    const counts: { status: A; n: number }[] = await this.ds.query(
      `SELECT status, count(*)::int AS n FROM applications WHERE job_id = $1 GROUP BY status`,
      [jobId],
    );
    const page = paginate(
      rows.map(({ avatarKey, ...r }: { avatarKey: string | null }) => ({
        ...r,
        avatarUrl: this.storage.publicUrl(avatarKey),
      })),
      total,
      q,
    );
    return {
      ...page,
      meta: { ...page.meta, statusCounts: Object.fromEntries(counts.map((c) => [c.status, c.n])) },
    };
  }

  /** Mở hồ sơ: nếu đang APPLIED → tự chuyển VIEWED (ghi lịch sử, báo ứng viên). */
  async getForEmployer(userId: number, id: number) {
    const { app } = await this.employerAccess(userId, id);
    if (app.status === A.APPLIED) {
      await this.ds.transaction(async (m) => {
        const locked = await m.findOneOrFail(Application, { where: { id }, lock: { mode: 'pessimistic_write' } });
        if (locked.status !== A.APPLIED) return; // người khác vừa mở
        locked.viewedAt = new Date();
        await this.setStatus(m, locked, A.VIEWED, userId);
      });
    }
    return this.employerView(await this.repo.findOneByOrFail({ id }));
  }

  /** Đổi trạng thái: kiểm tra máy trạng thái → cập nhật → lịch sử → thông báo, tất cả trong 1 transaction. */
  async changeStatus(userId: number, id: number, to: A, note?: string) {
    await this.employerAccess(userId, id);
    await this.ds.transaction(async (m) => {
      const app = await m.findOneOrFail(Application, { where: { id }, lock: { mode: 'pessimistic_write' } });
      assertApplicationTransition(app.status, to, 'EMPLOYER');
      await this.setStatus(m, app, to, userId, note);
    });
    return this.employerView(await this.repo.findOneByOrFail({ id }));
  }

  async setNote(userId: number, id: number, note: string) {
    await this.employerAccess(userId, id);
    await this.repo.update(id, { employerNote: note || null, modifiedBy: userId });
    return this.employerView(await this.repo.findOneByOrFail({ id }));
  }

  async cvFileForEmployer(userId: number, id: number) {
    const { app } = await this.employerAccess(userId, id);
    return { path: this.storage.resolve(app.cvFileKeySnapshot), fileName: app.cvFileName };
  }

  // ===================== Nội bộ =====================

  /** Kiểm tra NTD thuộc công ty của tin ứng tuyển (403 nếu khác công ty, 404 nếu không có hồ sơ). */
  async employerAccess(userId: number, id: number) {
    const app = await this.repo.findOneBy({ id });
    if (!app) throw new NotFoundException('Không tìm thấy hồ sơ');
    const job = await this.ds.getRepository(Job).findOneOrFail({ where: { id: app.jobId }, withDeleted: true });
    await this.access.assertMember(userId, job.companyId); // 403 nếu khác công ty
    return { app, job };
  }

  /**
   * Đổi trạng thái trong transaction đang chạy: cập nhật → lịch sử → (thông báo) → tự hủy lịch phỏng vấn tương lai
   * nếu hồ sơ bị từ chối/rút. `notify: false` khi nơi gọi tự gửi thông báo riêng (vd. hẹn phỏng vấn).
   */
  async setStatus(m: EntityManager, app: Application, to: A, actorId: number, note?: string, opts: { notify?: boolean } = {}) {
    const from = app.status;
    app.status = to;
    app.modifiedBy = actorId;
    await m.save(app);
    await this.addHistory(m, app.id, from, to, actorId, note);
    const cancelReason = AUTO_CANCEL_REASON[to];
    if (cancelReason) {
      await m.query(
        `UPDATE interviews SET status = 'CANCELLED', cancel_reason = $2, modified_at = now(), modified_by = $3
         WHERE application_id = $1 AND status = 'SCHEDULED' AND scheduled_at > now()`,
        [app.id, cancelReason, actorId],
      );
    }
    const title = STATUS_NOTICE[to];
    if (title && opts.notify !== false) {
      const [job] = await m.query(`SELECT title FROM jobs WHERE id = $1`, [app.jobId]);
      await this.notifications.create(m, {
        userId: app.candidateId,
        type: 'APPLICATION_STATUS',
        title,
        body: `Vị trí "${job.title}"${note ? ` — ${note}` : ''}`,
        link: `/ung-vien/viec-da-ung-tuyen/${app.id}`,
        data: { applicationId: app.id, status: to },
      });
    }
  }

  private addHistory(m: EntityManager, applicationId: number, from: A | null, to: A, by: number, note?: string) {
    return m.insert(ApplicationStatusHistory, {
      applicationId,
      fromStatus: from,
      toStatus: to,
      note: note ?? null,
      changedBy: by,
    });
  }

  private history(applicationId: number) {
    return this.ds.getRepository(ApplicationStatusHistory).find({
      where: { applicationId },
      order: { id: 'ASC' },
      select: { fromStatus: true, toStatus: true, note: true, createdAt: true },
    });
  }

  private async candidateView(a: Application) {
    const [row] = await this.ds.query(
      `SELECT j.id, j.title, j.slug, j.status, c.name AS company_name, c.slug AS company_slug, c.logo_key
       FROM jobs j JOIN companies c ON c.id = j.company_id WHERE j.id = $1`,
      [a.jobId],
    );
    return {
      id: a.id,
      status: a.status,
      cvTitle: a.cvTitle,
      coverLetter: a.coverLetter,
      createdAt: a.createdAt,
      modifiedAt: a.modifiedAt,
      job: { id: row.id, title: row.title, slug: row.slug, status: row.status },
      company: { name: row.company_name, slug: row.company_slug, logoUrl: this.storage.publicUrl(row.logo_key) },
    };
  }

  private async employerView(a: Application) {
    const [c] = await this.ds.query(
      `SELECT u.id, coalesce(cp.full_name, u.full_name) AS "fullName", u.email, cp.phone, cp.gender, cp.dob,
              cp.headline, cp.years_exp AS "yearsExp", cp.desired_salary AS "desiredSalary", cp.avatar_key AS "avatarKey",
              p.name AS "provinceName"
       FROM users u LEFT JOIN candidate_profiles cp ON cp.user_id = u.id LEFT JOIN provinces p ON p.id = cp.province_id
       WHERE u.id = $1`,
      [a.candidateId],
    );
    const [job] = await this.ds.query(`SELECT id, title, slug FROM jobs WHERE id = $1`, [a.jobId]);
    const { avatarKey, ...candidate } = c;
    return {
      id: a.id,
      status: a.status,
      cvTitle: a.cvTitle,
      cvFileName: a.cvFileName,
      coverLetter: a.coverLetter,
      employerNote: a.employerNote,
      viewedAt: a.viewedAt,
      createdAt: a.createdAt,
      job,
      candidate: { ...candidate, avatarUrl: this.storage.publicUrl(avatarKey) },
      history: await this.history(a.id),
      interviews: await this.interviews(a.id),
    };
  }

  /** Lịch phỏng vấn của hồ sơ, sớm nhất trước. */
  private interviews(applicationId: number) {
    return this.ds.getRepository(Interview).find({ where: { applicationId }, order: { scheduledAt: 'ASC', id: 'ASC' } }).then((rows) => rows.map(interviewView));
  }
}
