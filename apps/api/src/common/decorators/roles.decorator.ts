import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '../enums.js';

export const ROLES_KEY = 'roles';
/** Chỉ cho các vai trò được liệt kê. Vd: @Roles(UserRole.ADMIN) */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export const VERIFIED_KEY = 'requireVerified';
/** Bắt buộc đã xác minh email (ứng tuyển, tạo công ty, đăng tin). */
export const RequireVerifiedEmail = () => SetMetadata(VERIFIED_KEY, true);
