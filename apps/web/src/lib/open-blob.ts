import { api } from '@/api/client';

/**
 * Mở file PDF cần đăng nhập (CV) ở tab mới.
 * Không dùng <a href> thường được vì request cần header Authorization →
 * tải file bằng axios (có token) thành Blob, tạo URL tạm `blob:` rồi mở.
 */
export async function openBlob(path: string): Promise<void> {
  // Mở tab trước (trong cùng cú click) để trình duyệt không chặn popup, rồi gán URL sau khi tải xong
  const win = window.open('', '_blank');
  try {
    const res = await api.get<Blob>(path, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    if (win) win.location.href = url;
    else window.location.assign(url);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    win?.close();
    throw e;
  }
}
