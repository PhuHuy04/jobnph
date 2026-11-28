/**
 * Kiểm tra file ở trình duyệt để báo lỗi SỚM (khỏi chờ upload xong mới biết).
 * Đây chỉ là tiện ích: backend vẫn kiểm tra "magic bytes" (nội dung thật của file),
 * vì đuôi file và MIME type đổi được dễ dàng.
 */
const MB = 1024 * 1024;
export const CV_MAX_BYTES = 5 * MB;
export const IMAGE_MAX_BYTES = 2 * MB;

const ext = (name: string) => name.split('.').pop()?.toLowerCase() ?? '';

export function checkCvFile(f: File): string | null {
  const isPdf = f.type === 'application/pdf' || (!f.type && ext(f.name) === 'pdf');
  if (!isPdf) return 'Chỉ nhận file PDF';
  if (f.size > CV_MAX_BYTES) return 'File tối đa 5 MB';
  return null;
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp'];

export function checkImageFile(f: File): string | null {
  const ok = IMAGE_TYPES.includes(f.type) || (!f.type && IMAGE_EXTS.includes(ext(f.name)));
  if (!ok) return 'Chỉ nhận ảnh JPG, PNG hoặc WebP';
  if (f.size > IMAGE_MAX_BYTES) return 'Ảnh tối đa 2 MB';
  return null;
}
