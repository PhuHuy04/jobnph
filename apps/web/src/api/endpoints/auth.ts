import { api } from '../client';
import type { AuthUser, LoginResponse } from '../schemas/auth';
import type { RegisterBody } from './types';

export const login = (email: string, password: string) =>
  api.post<LoginResponse>('/auth/login', { email, password }).then((r) => r.data);
export const register = (body: RegisterBody) =>
  api.post<{ id: number; email: string; role: string }>('/auth/register', body).then((r) => r.data);
export const logout = () => api.post('/auth/logout').then(() => undefined);
export const getMe = () => api.get<AuthUser>('/auth/me').then((r) => r.data);
export const verifyEmail = (token: string) =>
  api.post<{ message: string }>('/auth/verify-email', { token }).then((r) => r.data);
export const resendVerification = () => api.post('/auth/resend-verification').then(() => undefined);
export const forgotPassword = (email: string) => api.post('/auth/forgot-password', { email }).then(() => undefined);
export const resetPassword = (token: string, newPassword: string) =>
  api.post('/auth/reset-password', { token, newPassword }).then(() => undefined);
