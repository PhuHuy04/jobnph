import { api } from '../client';
import type { Cv } from '../schemas/candidate';

export const getMyCvs = () => api.get<Cv[]>('/cvs').then((r) => r.data);
export const uploadCv = (title: string, file: File) => {
  const fd = new FormData();
  fd.append('title', title);
  fd.append('file', file);
  return api.post<Cv>('/cvs', fd).then((r) => r.data);
};
export const renameCv = (id: number, title: string) => api.patch<Cv>(`/cvs/${id}`, { title }).then((r) => r.data);
export const setDefaultCv = (id: number) => api.post(`/cvs/${id}/default`).then((r) => r.data);
export const deleteCv = (id: number) => api.delete(`/cvs/${id}`).then(() => undefined);
export const cvFilePath = (id: number) => `/cvs/${id}/file`;
