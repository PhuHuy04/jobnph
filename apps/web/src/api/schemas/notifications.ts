import { z } from 'zod';
import { IsoDateTime } from './common';

export const Notification = z.object({
  id: z.number().int(),
  userId: z.number().int(),
  type: z.string(),
  title: z.string(),
  body: z.string().nullable(),
  link: z.string().nullable(),
  data: z.record(z.string(), z.unknown()).nullable(),
  readAt: IsoDateTime.nullable(),
  createdAt: IsoDateTime,
});
export type Notification = z.infer<typeof Notification>;

export const UnreadCount = z.object({ count: z.number().int() });
