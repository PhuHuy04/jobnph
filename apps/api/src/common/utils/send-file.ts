import { NotFoundException, StreamableFile } from '@nestjs/common';
import { createReadStream, existsSync } from 'node:fs';

/** Trả file PDF để trình duyệt mở trực tiếp (inline), giữ tên file tiếng Việt. */
export function pdfResponse(path: string, fileName: string): StreamableFile {
  if (!existsSync(path)) throw new NotFoundException('File không còn tồn tại');
  return new StreamableFile(createReadStream(path), {
    type: 'application/pdf',
    disposition: `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
  });
}
