import { applyDecorators, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { MB } from './file-type.js';

/**
 * Nhận 1 file ở field "file" (multipart/form-data), giữ trong bộ nhớ.
 * Giới hạn cứng 10 MB để chặn file quá lớn; giới hạn chi tiết (2 MB ảnh, 5 MB CV)
 * kiểm tra trong StorageService để trả thông báo tiếng Việt rõ ràng.
 */
export function SingleFileUpload(extraFields: Record<string, { type: 'string' }> = {}) {
  return applyDecorators(
    UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 10 * MB, files: 1 } })),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: {
        type: 'object',
        properties: { file: { type: 'string', format: 'binary' }, ...extraFields },
        required: ['file'],
      },
    }),
  );
}
