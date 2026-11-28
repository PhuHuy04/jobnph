import { z } from 'zod';
import { IsoDateTime } from './common';
import { UserRole, UserStatus } from './enums';

export const AdminUser = z.object({
  id: z.number().int(),
  email: z.string(),
  fullName: z.string(),
  role: UserRole,
  status: UserStatus,
  lockedReason: z.string().nullable(),
  emailVerified: z.boolean(),
  lastLoginAt: IsoDateTime.nullable(),
  createdAt: IsoDateTime,
});
export type AdminUser = z.infer<typeof AdminUser>;
