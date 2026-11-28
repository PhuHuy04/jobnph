// @vitest-environment node
import { resolve } from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { registerCvFonts } from './fonts';
import { renderCvPdf } from './render';
import { sampleCv } from './sample';
import { CV_TEMPLATES } from './schema';

async function extractPdfText(blob: Blob): Promise<string> {
  const doc = await getDocument({ data: new Uint8Array(await blob.arrayBuffer()), useSystemFonts: false }).promise;
  let text = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    text += content.items.map((it) => ('str' in it ? it.str : '')).join(' ') + '\n';
  }
  return text.normalize('NFC');
}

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
});
