export type FileKind = 'pdf' | 'jpg' | 'png' | 'webp';

/**
 * Nhận diện loại file bằng "magic bytes" (vài byte đầu file), KHÔNG tin đuôi file hay
 * Content-Type do trình duyệt gửi — vì hai thứ đó người dùng đổi được dễ dàng.
 */
export function detectFileKind(buf: Buffer): FileKind | null {
  if (buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-') return 'pdf';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return 'png';
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  )
    return 'webp';
  return null;
}

export const IMAGE_KINDS: FileKind[] = ['jpg', 'png', 'webp'];
export const MB = 1024 * 1024;

/**
 * Giới hạn dung lượng — MỘT nguồn sự thật, được test đối chiếu với:
 *   - Nginx client_max_body_size (infra/nginx/snippets/common.conf) = UPLOAD_MAX_BYTES
 *   - kiểm tra phía trình duyệt (apps/web/src/lib/file-checks.ts) = IMAGE_MAX_BYTES, CV_MAX_BYTES
 * UPLOAD_MAX_BYTES lớn hơn giới hạn từng loại 1 MB: file 5–6 MB vẫn tới được API để nhận thông báo
 * tiếng Việt chính xác ("CV tối đa 5 MB") thay vì lỗi chung chung.
 */
export const IMAGE_MAX_BYTES = 2 * MB;
export const CV_MAX_BYTES = 5 * MB;
export const UPLOAD_MAX_BYTES = 6 * MB;
