import { z } from 'zod';
import { UserRole } from './enums';

export const AuthUser = z.object({
  id: z.number().int(),
  email: z.string(),
  role: UserRole,
  fullName: z.string(),
  emailVerified: z.boolean(),
});
export type AuthUser = z.infer<typeof AuthUser>;

export const LoginResponse = z.object({ accessToken: z.string(), user: AuthUser });
export type LoginResponse = z.infer<typeof LoginResponse>;

export const RegisterResponse = z.object({ id: z.number().int(), email: z.string(), role: UserRole });
