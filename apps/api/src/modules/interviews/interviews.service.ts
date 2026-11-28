import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, type EntityManager, Repository } from 'typeorm';
import { ApplicationStatus as A } from '../../common/enums.js';
import { addDays, formatVnDateTime, vnToday } from '../../common/utils/vn-date.js';
import { ApplicationsService } from '../applications/applications.service.js';
import { Application } from '../applications/entities/application.entity.js';
import type { NotificationType } from '../notifications/entities/notification.entity.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { CancelInterviewDto, CreateInterviewDto, InterviewRangeDto, UpdateInterviewDto } from './dto/interview.dto.js';
import { Interview } from './entities/interview.entity.js';
import { assertCanSchedule, assertLocation, assertScheduleTime } from './interview-rules.js';
import { interviewView } from './interview-view.js';

const MODE_LABEL = { ONLINE: 'Online', ONSITE: 'Tại công ty' } as const;

@Injectable()
export class InterviewsService {
  constructor(
    private readonly ds: DataSource,
    @InjectRepository(Interview) private readonly repo: Repository<Interview>,
    private readonly applications: ApplicationsService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Hẹn phỏng vấn — 1 transaction (khóa dòng hồ sơ):
   * kiểm tra trạng thái → nếu đang "Phù hợp" thì chuyển "Phỏng vấn" (ghi lịch sử, KHÔNG gửi thông báo trạng thái)
   * → tạo lịch → gửi đúng 1 thông báo INTERVIEW_SCHEDULED.
   */
  async schedule(userId: number, applicationId: number, dto: CreateInterviewDto) {
    await this.applications.employerAccess(userId, applicationId);
    const scheduledAt = new Date(dto.scheduledAt);
    assertScheduleTime(scheduledAt);
    assertLocation(dto.mode, dto.locationOrLink);
    const saved = await this.ds.transaction(async (m) => {
      const app = await m.findOneOrFail(Application, { where: { id: applicationId }, lock: { mode: 'pessimistic_write' } });
      assertCanSchedule(app.status);
      if (app.status === A.SHORTLISTED) {
        await this.applications.setStatus(m, app, A.INTERVIEW, userId, 'Hẹn phỏng vấn', { notify: false });
      }
      const iv = await m.save(
        m.create(Interview, {
          applicationId,
          scheduledAt,
          durationMinutes: dto.durationMinutes ?? 60,
          mode: dto.mode,
          locationOrLink: dto.locationOrLink,
          note: dto.note || null,
          status: 'SCHEDULED',
          createdBy: userId,
        }),
      );
      await this.notify(m, app, iv, 'INTERVIEW_SCHEDULED', 'Bạn có lịch phỏng vấn mới');
      return iv;
    });
    return interviewView(saved);
  }

  /** Dời lịch / đổi hình thức / địa điểm / ghi chú. Chỉ lịch còn hiệu lực và chưa diễn ra. */
  async update(userId: number, id: number, dto: UpdateInterviewDto) {
    const saved = await this.ds.transaction(async (m) => {
      const { iv, app } = await this.lockActive(m, userId, id);
      // Luật "≥ 30 phút nữa" chỉ áp khi DỜI giờ — sát giờ vẫn phải sửa được link/địa điểm/ghi chú.
      if (dto.scheduledAt !== undefined && new Date(dto.scheduledAt).getTime() !== iv.scheduledAt.getTime()) {
        iv.scheduledAt = new Date(dto.scheduledAt);
        assertScheduleTime(iv.scheduledAt);
      }
      if (dto.durationMinutes !== undefined) iv.durationMinutes = dto.durationMinutes;
      if (dto.mode !== undefined) iv.mode = dto.mode;
      if (dto.locationOrLink !== undefined) iv.locationOrLink = dto.locationOrLink;
      if (dto.note !== undefined) iv.note = dto.note || null;
      assertLocation(iv.mode, iv.locationOrLink); // kiểm tra tổ hợp sau khi gộp (vd. đổi sang ONLINE mà giữ địa chỉ cũ)
      iv.modifiedBy = userId;
      const out = await m.save(iv);
      await this.notify(m, app, out, 'INTERVIEW_UPDATED', 'Lịch phỏng vấn đã thay đổi');
      return out;
    });
    return interviewView(saved);
  }

  async cancel(userId: number, id: number, dto: CancelInterviewDto) {
    const saved = await this.ds.transaction(async (m) => {
      const { iv, app } = await this.lockActive(m, userId, id);
      iv.status = 'CANCELLED';
      iv.cancelReason = dto.reason;
      iv.modifiedBy = userId;
      const out = await m.save(iv);
      await this.notify(m, app, out, 'INTERVIEW_CANCELLED', 'Lịch phỏng vấn đã bị hủy', dto.reason);
      return out;
    });
    return interviewView(saved);
  }

  /** Lịch của công ty (mặc định hôm nay → +30 ngày theo giờ VN), sắp theo giờ hẹn. */
  async listForEmployer(userId: number, q: InterviewRangeDto) {
    const from = q.from ?? vnToday();
    const to = q.to ?? addDays(from, 30);
    const rows = await this.ds.query(
      `SELECT i.id, i.application_id AS "applicationId", i.scheduled_at AS "scheduledAt", i.duration_minutes AS "durationMinutes",
              i.mode, i.location_or_link AS "locationOrLink", i.note, i.status, i.cancel_reason AS "cancelReason",
              a.status AS "applicationStatus", j.id AS "jobId", j.title AS "jobTitle",
              coalesce(cp.full_name, u.full_name) AS "fullName"
       FROM interviews i
       JOIN applications a ON a.id = i.application_id
       JOIN jobs j ON j.id = a.job_id
       JOIN company_members cm ON cm.company_id = j.company_id AND cm.user_id = $1
       JOIN users u ON u.id = a.candidate_id
       LEFT JOIN candidate_profiles cp ON cp.user_id = a.candidate_id
       WHERE i.deleted_at IS NULL
         AND (i.scheduled_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $2::date AND $3::date
       ORDER BY i.scheduled_at, i.id
       LIMIT 500`,
      [userId, from, to],
    );
    return {
      items: rows.map(({ applicationStatus, jobId, jobTitle, fullName, ...i }: Record<string, unknown>) => ({
        ...i,
        application: { id: i.applicationId, status: applicationStatus },
        job: { id: jobId, title: jobTitle },
        candidate: { fullName },
      })),
      meta: { from, to },
    };
  }

  /** Lịch sắp tới của ứng viên (từ hôm nay, kể cả lịch đã hủy để biết). */
  async listMine(candidateId: number) {
    const rows = await this.ds.query(
      `SELECT i.id, i.application_id AS "applicationId", i.scheduled_at AS "scheduledAt", i.duration_minutes AS "durationMinutes",
              i.mode, i.location_or_link AS "locationOrLink", i.note, i.status, i.cancel_reason AS "cancelReason",
              j.id AS "jobId", j.title AS "jobTitle", j.slug AS "jobSlug", c.name AS "companyName", c.slug AS "companySlug"
       FROM interviews i
       JOIN applications a ON a.id = i.application_id AND a.candidate_id = $1
       JOIN jobs j ON j.id = a.job_id
       JOIN companies c ON c.id = j.company_id
       WHERE i.deleted_at IS NULL AND (i.scheduled_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= $2::date
       ORDER BY i.scheduled_at, i.id
       LIMIT 200`,
      [candidateId, vnToday()],
    );
    return {
      items: rows.map(({ jobId, jobTitle, jobSlug, companyName, companySlug, ...i }: Record<string, unknown>) => ({
        ...i,
        job: { id: jobId, title: jobTitle, slug: jobSlug },
        company: { name: companyName, slug: companySlug },
      })),
    };
  }

  // ---------- nội bộ ----------

  private async lockActive(m: EntityManager, userId: number, id: number) {
    const found = await this.repo.findOneBy({ id });
    if (!found) throw new NotFoundException('Không tìm thấy lịch phỏng vấn');
    await this.applications.employerAccess(userId, found.applicationId);
    const iv = await m.findOneOrFail(Interview, { where: { id }, lock: { mode: 'pessimistic_write' } });
    if (iv.status !== 'SCHEDULED') throw new ConflictException('Lịch phỏng vấn đã bị hủy');
    if (iv.scheduledAt.getTime() <= Date.now()) throw new ConflictException('Lịch phỏng vấn đã diễn ra, không thể thay đổi');
    const app = await m.findOneByOrFail(Application, { id: iv.applicationId });
    return { iv, app };
  }

  private async notify(m: EntityManager, app: Application, iv: Interview, type: NotificationType, title: string, reason?: string) {
    const [job] = await m.query(`SELECT title FROM jobs WHERE id = $1`, [app.jobId]);
    const when = `${formatVnDateTime(iv.scheduledAt)} (${MODE_LABEL[iv.mode]})`;
    await this.notifications.create(m, {
      userId: app.candidateId,
      type,
      title,
      body: `Vị trí "${job.title}" — ${when}${reason ? ` — Lý do: ${reason}` : ''}`,
      link: `/ung-vien/viec-da-ung-tuyen/${app.id}`,
      data: { applicationId: app.id, interviewId: iv.id },
    });
  }
}
