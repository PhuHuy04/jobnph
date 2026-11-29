// @vitest-environment node
import { resolve } from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { registerCvFonts } from './fonts';
import { renderCvPdf } from './render';
import { sampleCv } from './sample';
import { CV_TEMPLATES } from './schema';

/** Chữ của từng trang — chỉ lấy chữ NẰM TRONG khổ trang (chữ tràn ra ngoài = người đọc không thấy). */
async function extractPages(blob: Blob): Promise<string[]> {
  const doc = await getDocument({ data: new Uint8Array(await blob.arrayBuffer()), useSystemFonts: false }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const [, , , height] = page.view;
    const content = await page.getTextContent();
    pages.push(
      content.items
        .map((it) => ('str' in it && it.transform[5] >= 0 && it.transform[5] <= height ? it.str : ''))
        .join(' ')
        .normalize('NFC'),
    );
  }
  return pages;
}
const extractPdfText = async (blob: Blob) => (await extractPages(blob)).join('\n');

describe('Dựng PDF CV (react-pdf + font Be Vietnam Pro)', () => {
  beforeAll(() => registerCvFonts(resolve(import.meta.dirname, '../../../../public/fonts')));

  it('PDF chứa ĐÚNG chữ có dấu tiếng Việt (không ra ô vuông)', async () => {
    const blob = await renderCvPdf(sampleCv, 'modern');
    const text = await extractPdfText(blob);
    expect(text).toContain('Nguyễn Văn Ánh');
    expect(text).toContain('Kỹ sư phần mềm');
    expect(text).toContain('Đại học Thăng Long');
  }, 30_000);

  it.each(CV_TEMPLATES)('mẫu %s dựng được PDF hợp lệ (bắt đầu bằng %%PDF-)', async (template) => {
    const blob = await renderCvPdf(sampleCv, template);
    expect(blob.type).toBe('application/pdf');
    const head = new TextDecoder().decode(new Uint8Array(await blob.slice(0, 5).arrayBuffer()));
    expect(head).toBe('%PDF-');
    expect(await extractPdfText(blob)).toContain('NestJS');
  }, 30_000);

  it.each(CV_TEMPLATES)('[review #10] mẫu %s: mô tả rất dài (2 × 3000 ký tự) vẫn in đủ tới chữ cuối, sang trang mới', async (template) => {
    const long = (tag: string) => `${'Phụ trách đối chiếu công nợ, lập báo cáo thuế và kiểm soát chi phí hằng tháng. '.repeat(36)}KẾT-THÚC-${tag}`;
    const data = {
      ...sampleCv,
      experiences: [
        { company: 'Công ty A', position: 'Kế toán', startDate: '2022-01', endDate: '2023-01', description: long('A') },
        { company: 'Công ty B', position: 'Kế toán trưởng', startDate: '2023-02', endDate: null, description: long('B') },
      ],
    };
    const pages = await extractPages(await renderCvPdf(data, template));
    expect(pages.length).toBeGreaterThanOrEqual(2);
    const text = pages.join('').replace(/\s+/g, '');
    expect(text).toContain('KẾT-THÚC-A');
    expect(text).toContain('KẾT-THÚC-B');
  }, 60_000);
});
