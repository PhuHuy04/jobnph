import { Font } from '@react-pdf/renderer';

export const CV_FONT = 'BeVietnamPro';
let registeredBase: string | null = null;

/**
 * Nhúng font Be Vietnam Pro (TTF đầy đủ, giấy phép OFL) vào PDF.
 * Font mặc định của PDF (Helvetica) KHÔNG có chữ tiếng Việt → "Nguyễn" sẽ thành ô vuông.
 * Trình duyệt: baseUrl = '/fonts' (apps/web/public/fonts). Test node: đường dẫn thư mục trên đĩa.
 */
export function registerCvFonts(baseUrl: string): void {
  if (registeredBase) return;
  registeredBase = baseUrl;
  Font.register({
    family: CV_FONT,
    fonts: [
      { src: `${baseUrl}/BeVietnamPro-Regular.ttf`, fontWeight: 400 },
      { src: `${baseUrl}/BeVietnamPro-Italic.ttf`, fontWeight: 400, fontStyle: 'italic' },
      { src: `${baseUrl}/BeVietnamPro-SemiBold.ttf`, fontWeight: 600 },
      { src: `${baseUrl}/BeVietnamPro-Bold.ttf`, fontWeight: 700 },
    ],
  });
  // Không ngắt từ giữa chừng (thuật toán ngắt từ của react-pdf là cho tiếng Anh).
  Font.registerHyphenationCallback((word) => [word]);
}
