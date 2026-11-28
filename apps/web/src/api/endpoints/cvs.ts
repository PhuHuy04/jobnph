import { api } from '../client';
import type { Cv, CvDetail } from '../schemas/candidate';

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

/** CV tạo online: JSON nội dung + file PDF dựng ở trình duyệt, gửi chung 1 form multipart. */
export type BuilderCvBody = { title: string; template: string; data: unknown; file: Blob };
const builderForm = (b: BuilderCvBody) => {
  const fd = new FormData();
  fd.append('title', b.title);
  fd.append('template', b.template);
  fd.append('data', JSON.stringify(b.data));
  fd.append('file', b.file, `${b.title}.pdf`);
  return fd;
};
export const createBuilderCv = (b: BuilderCvBody) => api.post<Cv>('/cvs/builder', builderForm(b)).then((r) => r.data);
export const updateBuilderCv = (id: number, b: BuilderCvBody) => api.put<Cv>(`/cvs/${id}/builder`, builderForm(b)).then((r) => r.data);
export const getCv = (id: number) => api.get<CvDetail>(`/cvs/${id}`).then((r) => r.data);
