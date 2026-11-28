import { pdf } from '@react-pdf/renderer';
import { registerCvFonts } from './fonts';
import type { CvBuilderData, CvTemplate } from './schema';
import { ClassicTemplate } from './templates/classic';
import { MinimalTemplate } from './templates/minimal';
import { ModernTemplate } from './templates/modern';

const TEMPLATES = { classic: ClassicTemplate, modern: ModernTemplate, minimal: MinimalTemplate } as const;

/**
 * Dựng PDF CV ngay trên trình duyệt (server nhỏ không phải dựng). Kết quả gửi lên cùng JSON nội dung.
 * Font nạp từ /fonts lần đầu gọi (test node đã đăng ký đường dẫn trên đĩa từ trước).
 */
export async function renderCvPdf(data: CvBuilderData, template: CvTemplate): Promise<Blob> {
  registerCvFonts('/fonts');
  const Template = TEMPLATES[template];
  const blob = await pdf(<Template data={data} />).toBlob();
  return blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
}
