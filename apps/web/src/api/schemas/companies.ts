import { z } from 'zod';
import { IsoDateTime } from './common';
import { CompanyMemberRole, CompanySize, CompanyVerifyStatus } from './enums';

const PublicCompany = {
  id: z.number().int(),
  name: z.string(),
  slug: z.string(),
  logoUrl: z.string().nullable(),
  coverUrl: z.string().nullable(),
  size: CompanySize.nullable(),
  website: z.string().nullable(),
  ratingAvg: z.number(),
  ratingCount: z.number().int(),
};

export const CompanyAddress = z.object({
  id: z.number().int(),
  provinceId: z.number().int(),
  provinceName: z.string(),
  wardId: z.number().int().nullable(),
  wardName: z.string().nullable(),
  addressDetail: z.string(),
});
export type CompanyAddress = z.infer<typeof CompanyAddress>;

export const CompanyCard = z.object({ ...PublicCompany, provinces: z.array(z.string()), openJobCount: z.number().int() });
export type CompanyCard = z.infer<typeof CompanyCard>;

/** GET /follows/mine — thẻ công ty + thời điểm theo dõi. */
export const FollowedCompany = CompanyCard.extend({ followedAt: IsoDateTime });
export type FollowedCompany = z.infer<typeof FollowedCompany>;

export const CompanyDetail = z.object({
  ...PublicCompany,
  description: z.string().nullable(),
  addresses: z.array(CompanyAddress),
  openJobCount: z.number().int(),
  followerCount: z.number().int(),
});
export type CompanyDetail = z.infer<typeof CompanyDetail>;

const PrivateCompany = {
  ...PublicCompany,
  taxCode: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  description: z.string().nullable(),
  verifyStatus: CompanyVerifyStatus,
  rejectReason: z.string().nullable(),
  verifiedAt: IsoDateTime.nullable(),
  createdAt: IsoDateTime,
  addresses: z.array(CompanyAddress),
};

/** Công ty của NTD đang đăng nhập (GET /companies/mine). */
export const MyCompany = z.object({ ...PrivateCompany, myRole: CompanyMemberRole.nullable() });
export type MyCompany = z.infer<typeof MyCompany>;

export const AdminCompanyRow = z.object({ ...PrivateCompany, provinces: z.array(z.string()), openJobCount: z.number().int() });
export type AdminCompanyRow = z.infer<typeof AdminCompanyRow>;

export const ImageUrlResponse = z.object({ logoUrl: z.string().optional(), coverUrl: z.string().optional() });
