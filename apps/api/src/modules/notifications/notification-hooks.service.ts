import { Injectable, OnModuleInit } from '@nestjs/common';
import { CompaniesService } from '../companies/companies.service.js';
import { JobsService } from '../jobs/jobs.service.js';
import { NotificationsService } from './notifications.service.js';

/** Gắn thông báo vào sự kiện duyệt công ty / duyệt tin (chạy trong cùng transaction). */
@Injectable()
export class NotificationHooksService implements OnModuleInit {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly companies: CompaniesService,
    private readonly jobs: JobsService,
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
    this.jobs.onReviewed(async (m, job, approved) => {
      if (!job.createdBy) return;
      await this.notifications.create(m, {
        userId: job.createdBy,
        type: approved ? 'JOB_APPROVED' : 'JOB_REJECTED',
        title: approved ? 'Tin tuyển dụng đã được duyệt' : 'Tin tuyển dụng bị từ chối',
        body: approved ? `"${job.title}" đã hiển thị công khai.` : `"${job.title}" — lý do: ${job.rejectReason}`,
        link: `/nha-tuyen-dung/tin-tuyen-dung/${job.id}`,
        data: { jobId: job.id },
      });
    });
  }
}
