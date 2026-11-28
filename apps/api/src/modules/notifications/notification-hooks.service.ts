import { Injectable, OnModuleInit } from '@nestjs/common';
import { CompaniesService } from '../companies/companies.service.js';
import { FollowsService } from '../follows/follows.service.js';
import { JobsService } from '../jobs/jobs.service.js';
import { NotificationsService } from './notifications.service.js';

/** Gắn thông báo vào sự kiện duyệt công ty / duyệt tin (chạy trong cùng transaction): chủ tin + người theo dõi công ty. */
@Injectable()
export class NotificationHooksService implements OnModuleInit {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly companies: CompaniesService,
    private readonly jobs: JobsService,
    private readonly follows: FollowsService,
  ) {}

  onModuleInit() {
    this.companies.onReviewed(async (m, company, ownerIds, approved) => {
      for (const userId of ownerIds) {
        await this.notifications.create(m, {
          userId,
          type: approved ? 'COMPANY_VERIFIED' : 'COMPANY_REJECTED',
          title: approved ? 'Công ty đã được xác minh' : 'Hồ sơ công ty bị từ chối',
          body: approved
            ? `"${company.name}" đã được xác minh, bạn có thể đăng tin tuyển dụng.`
            : `Lý do: ${company.rejectReason}`,
          link: '/nha-tuyen-dung/cong-ty',
          data: { companyId: company.id },
        });
      }
    });
    this.jobs.onReviewed(async (m, job, approved, { firstPublish }) => {
      if (!job.createdBy) return;
      await this.notifications.create(m, {
        userId: job.createdBy,
        type: approved ? 'JOB_APPROVED' : 'JOB_REJECTED',
        title: approved ? 'Tin tuyển dụng đã được duyệt' : 'Tin tuyển dụng bị từ chối',
        body: approved ? `"${job.title}" đã hiển thị công khai.` : `"${job.title}" — lý do: ${job.rejectReason}`,
        link: `/nha-tuyen-dung/tin-tuyen-dung/${job.id}`,
        data: { jobId: job.id },
      });
      // Chỉ báo người theo dõi khi tin đăng LẦN ĐẦU — duyệt lại sau khi NTD sửa lương/tiêu đề không phải "tin mới".
      if (!approved || !firstPublish) return;
      // Báo những người theo dõi công ty (vẫn trong transaction duyệt → realtime chỉ đẩy sau khi commit).
      const followerIds = await this.follows.followerIds(m, job.companyId);
      if (!followerIds.length) return;
      const [company] = await m.query(`SELECT name FROM companies WHERE id = $1`, [job.companyId]);
      await this.notifications.createMany(
        m,
        followerIds.map((userId) => ({
          userId,
          type: 'FOLLOWED_COMPANY_NEW_JOB' as const,
          title: 'Công ty bạn theo dõi có tin mới',
          body: `${company.name} vừa đăng tin "${job.title}"`,
          link: `/viec-lam/${job.slug}`,
          data: { jobId: job.id, companyId: job.companyId },
        })),
      );
    });
  }
}
