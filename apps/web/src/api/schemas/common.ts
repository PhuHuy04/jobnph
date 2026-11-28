import { z } from 'zod';

export const PageMeta = z.object({
  page: z.number().int(),
  limit: z.number().int(),
  total: z.number().int(),
  totalPages: z.number().int(),
});
export type PageMeta = z.infer<typeof PageMeta>;

/** Danh sách có phân trang: `{ items, meta }` (quy ước chung của API). */
export const paginated = <T extends z.ZodType>(item: T) => z.object({ items: z.array(item), meta: PageMeta });
export type Paginated<T> = { items: T[]; meta: PageMeta };

/** Body lỗi thống nhất của API. */
export const ApiErrorBody = z.object({
  statusCode: z.number().int(),
  error: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
});
export type ApiErrorBody = z.infer<typeof ApiErrorBody>;

export const IsoDateTime = z.string(); // '2026-11-28T10:55:13.440Z'
export const YmdDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/); // '2026-12-31'
export const MessageResponse = z.object({ message: z.string() });
