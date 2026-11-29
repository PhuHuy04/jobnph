import { api } from '../client';
import type { CandidateProfile } from '../schemas/candidate';
import type { UpdateProfileBody } from './types';

export const getMyProfile = () => api.get<CandidateProfile>('/candidates/me').then((r) => r.data);
export const updateMyProfile = (body: UpdateProfileBody) =>
  api.patch<CandidateProfile>('/candidates/me', body).then((r) => r.data);
export const uploadAvatar = (file: File) => {
  const fd = new FormData();
  fd.append('file', file);
  return api.post<{ avatarUrl: string | null }>('/candidates/me/avatar', fd).then((r) => r.data);
};
export const removeAvatar = () => api.delete<{ avatarUrl: null }>('/candidates/me/avatar').then((r) => r.data);
