import { z } from 'zod';
import { IsoDateTime, YmdDate } from './common';
import { CvType, Gender } from './enums';

export const CandidateProfile = z.object({
  userId: z.number().int(),
  email: z.string(),
  fullName: z.string(),
  phone: z.string().nullable(),
  gender: Gender.nullable(),
  dob: YmdDate.nullable(),
  avatarUrl: z.string().nullable(),
  headline: z.string().nullable(),
  provinceId: z.number().int().nullable(),
  wardId: z.number().int().nullable(),
  address: z.string().nullable(),
  yearsExp: z.number().int().nullable(),
  desiredSalary: z.number().int().nullable(),
  openToWork: z.boolean(),
});
export type CandidateProfile = z.infer<typeof CandidateProfile>;

export const Cv = z.object({
  id: z.number().int(),
  title: z.string(),
  type: CvType,
  fileName: z.string().nullable(),
  fileSize: z.number().int().nullable(),
  template: z.string().nullable(),
  isDefault: z.boolean(),
  createdAt: IsoDateTime,
  modifiedAt: IsoDateTime,
});
export type Cv = z.infer<typeof Cv>;

/** GET /cvs/:id — kèm nội dung CV tạo online (null với CV upload). Nội dung chi tiết kiểm bằng cvBuilderSchema ở trang tạo CV. */
export const CvDetail = Cv.extend({ builderData: z.record(z.string(), z.unknown()).nullable() });
export type CvDetail = z.infer<typeof CvDetail>;

export const AvatarResponse = z.object({ avatarUrl: z.string().nullable() });
