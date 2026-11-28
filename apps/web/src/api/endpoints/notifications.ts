import { api } from '../client';
import type { Paginated } from '../schemas/common';
import type { Notification } from '../schemas/notifications';
import type { PageParams } from './types';

export const getNotifications = (params: PageParams) =>
  api.get<Paginated<Notification>>('/notifications', { params }).then((r) => r.data);
export const getUnreadCount = () => api.get<{ count: number }>('/notifications/unread-count').then((r) => r.data);
export const markRead = (id: number) => api.post(`/notifications/${id}/read`).then(() => undefined);
export const markAllRead = () => api.post('/notifications/read-all').then(() => undefined);
