import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type {
  DataSource,
  EntitySubscriberInterface,
  InsertEvent,
  QueryRunner,
  TransactionCommitEvent,
  TransactionRollbackEvent,
} from 'typeorm';
import { Notification } from '../notifications/entities/notification.entity.js';
import { RealtimeGateway } from './realtime.gateway.js';

const KEY = 'pendingNotifications';
type Bag = { [KEY]?: Notification[] };

/**
 * Đẩy thông báo realtime ĐÚNG LÚC:
 * - INSERT trong transaction → chỉ gom lại (queryRunner.data), CHƯA gửi.
 * - Transaction commit → gửi tất cả. Rollback → vứt bỏ (không có "thông báo ma").
 * - INSERT ngoài transaction → gửi ngay (đã được lưu chắc chắn).
 * Đăng ký thủ công vào dataSource.subscribers để dùng được DI (cần RealtimeGateway).
 */
@Injectable()
export class NotificationSubscriber implements EntitySubscriberInterface<Notification> {
  constructor(
    @InjectDataSource() dataSource: DataSource,
    private readonly gateway: RealtimeGateway,
  ) {
    dataSource.subscribers.push(this);
  }

  listenTo() {
    return Notification;
  }

  afterInsert(e: InsertEvent<Notification>): void {
    if (e.queryRunner.isTransactionActive) {
      const bag = e.queryRunner.data as Bag;
      (bag[KEY] ??= []).push(e.entity);
    } else {
      this.emit([e.entity]);
    }
  }

  afterTransactionCommit(e: TransactionCommitEvent): void {
    this.emit(this.take(e.queryRunner));
  }

  afterTransactionRollback(e: TransactionRollbackEvent): void {
    this.take(e.queryRunner);
  }

  private take(qr: QueryRunner): Notification[] {
    const bag = qr.data as Bag;
    const items = bag[KEY] ?? [];
    delete bag[KEY];
    return items;
  }

  private emit(items: Notification[]): void {
    for (const n of items) this.gateway.emitToUser(n.userId, 'notification', n);
  }
}
