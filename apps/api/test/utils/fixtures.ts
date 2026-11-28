/** Tạo nội dung file giả nhưng có "chữ ký" (magic bytes) đúng định dạng. */

export function pdfBuffer(text = 'JobNPH CV'): Buffer {
  return Buffer.from(
    `%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n% ${text}\ntrailer<</Root 1 0 R>>\n%%EOF\n`,
  );
}

export function pngBuffer(size = 200): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([sig, Buffer.alloc(Math.max(0, size - sig.length))]);
}

export function jpgBuffer(size = 200): Buffer {
  const sig = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
  return Buffer.concat([sig, Buffer.alloc(Math.max(0, size - sig.length))]);
}

export function webpBuffer(size = 200): Buffer {
  const b = Buffer.alloc(Math.max(16, size));
  b.write('RIFF', 0, 'ascii');
  b.write('WEBP', 8, 'ascii');
  return b;
}

/** File text bình thường nhưng đặt đuôi .pdf — phải bị từ chối. */
export const fakePdf = () => Buffer.from('Đây không phải PDF, chỉ là file text đổi đuôi');

export const MB = 1024 * 1024;
