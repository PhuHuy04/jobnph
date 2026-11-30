import { api } from '../client';

/** Tải toàn bộ dữ liệu cá nhân (JSON) — quyền truy cập dữ liệu của chủ thể dữ liệu. */
export const exportMyData = () => api.get<Blob>('/account/export', { responseType: 'blob' }).then((r) => r.data);
/** Xóa tài khoản vĩnh viễn (cần mật khẩu hiện tại). */
export const deleteMyAccount = (password: string) => api.delete('/account', { data: { password } }).then(() => undefined);
