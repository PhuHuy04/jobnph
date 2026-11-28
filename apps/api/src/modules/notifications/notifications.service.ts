import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, Repository } from 'typeorm';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { pageOffset, paginate } from '../../common/utils/paginate.js';
import { Notification, type NotificationType } from './entities/notification.entity.js';

export type CreateNotificationInput = {
  userId: number;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
  data?: Record<string, unknown>;
};

@Injectable()
export class NotificationsService {
  constructor(@InjectRepository(Notification) private readonly repo: Repository<Notification>) {}

  /**
   * Tạo thông báo BẰNG EntityManager của transaction đang chạy → nếu nghiệp vụ chính lỗi,
   * thông báo cũng bị hủy theo (không có chuyện "báo trúng tuyển" mà trạng thái chưa đổi).
   * Realtime: NotificationSubscriber gom bản ghi này và chỉ đẩy qua Socket.IO SAU KHI commit.
   */
  async create(m: EntityManager, input: CreateNotificationInput): Promise<Notification> {
    return m.save(
      m.create(Notification, { ...input, link: input.link ?? null, data: input.data ?? null }),
    );
  }

  /** Tạo nhiều thông báo (vd. báo mọi người theo dõi công ty). Dùng m.save theo lô để subscriber vẫn thấy từng bản ghi. */
  async createMany(m: EntityManager, inputs: CreateNotificationInput[]): Promise<Notification[]> {
    const rows = inputs.map((i) => m.create(Notification, { ...i, link: i.link ?? null, data: i.data ?? null }));
    const out: Notification[] = [];
    for (let i = 0; i < rows.length; i += 500) out.push(...(await m.save(rows.slice(i, i + 500))));
    return out;
  }

  async list(userId: number, q: PaginationQueryDto & { unreadOnly?: boolean }) {
    const where = { userId, ...(q.unreadOnly ? { readAt: IsNull() } : {}) };
    const [items, total] = await this.repo.findAndCount({
      where,
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: pageOffset(q),
      take: q.limit,
    });
    return paginate(items, total, q);
  }

  async unreadCount(userId: number) {
    return { count: await this.repo.countBy({ userId, readAt: IsNull() }) };
  }

  async markRead(userId: number, id: number) {
    const r = await this.repo.update({ id, userId }, { readAt: new Date() });
    if (!r.affected) throw new NotFoundException('Không tìm thấy thông báo');
  }

  async markAllRead(userId: number) {
    await this.repo.update({ userId, readAt: IsNull() }, { readAt: new Date() });
  }
}
