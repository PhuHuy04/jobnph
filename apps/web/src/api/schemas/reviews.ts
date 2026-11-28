import { z } from 'zod';
import { IsoDateTime, PageMeta } from './common';

/** Đánh giá hiển thị công khai — không bao giờ có id/email người viết. */
export const PublicReview = z.object({
  id: z.number().int(),
  rating: z.number().int().min(1).max(5),
  title: z.string(),
  pros: z.string(),
  cons: z.string(),
  authorName: z.string(),
  createdAt: IsoDateTime,
  modifiedAt: IsoDateTime.nullable(),
});
export type PublicReview = z.infer<typeof PublicReview>;

export const ReviewSummary = z.object({
  avg: z.number(),
  count: z.number().int(),
  distribution: z.object({ 1: z.number().int(), 2: z.number().int(), 3: z.number().int(), 4: z.number().int(), 5: z.number().int() }),
});
export type ReviewSummary = z.infer<typeof ReviewSummary>;

export const PublicReviewsPage = z.object({ items: z.array(PublicReview), meta: PageMeta, summary: ReviewSummary });
export type PublicReviewsPage = z.infer<typeof PublicReviewsPage>;

/** Đánh giá của chính mình (có cờ ẩn + lý do). */
export const MyReview = z.object({
  id: z.number().int(),
  companyId: z.number().int(),
  rating: z.number().int(),
  title: z.string(),
  pros: z.string(),
  cons: z.string(),
  isAnonymous: z.boolean(),
  isHidden: z.boolean(),
  hiddenReason: z.string().nullable(),
  createdAt: IsoDateTime,
  modifiedAt: IsoDateTime.nullable(),
});
export type MyReview = z.infer<typeof MyReview>;
export const MyReviewResponse = z.object({ review: MyReview.nullable() });
export type MyReviewResponse = z.infer<typeof MyReviewResponse>;

export const AdminReviewRow = z.object({
  id: z.number().int(),
  rating: z.number().int(),
  title: z.string(),
  pros: z.string(),
  cons: z.string(),
  isAnonymous: z.boolean(),
  isHidden: z.boolean(),
  hiddenReason: z.string().nullable(),
  createdAt: IsoDateTime,
  company: z.object({ id: z.number().int(), name: z.string(), slug: z.string() }),
  author: z.object({ id: z.number().int(), fullName: z.string(), email: z.string() }),
});
export type AdminReviewRow = z.infer<typeof AdminReviewRow>;
