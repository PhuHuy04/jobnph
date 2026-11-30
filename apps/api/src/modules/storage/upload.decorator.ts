import { applyDecorators, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import { THROTTLE_TTL_MS } from '../../common/throttle/throttle.module.js';
import { UPLOAD_MAX_BYTES } from './file-type.js';

/** Số lần upload mỗi IP mỗi phút (THROTTLE_UPLOAD_LIMIT, mặc định 30) — đọc lúc chạy để test chỉnh được. */
const uploadLimit = () => Number(process.env.THROTTLE_UPLOAD_LIMIT) || 30;

/**
 * Nhận 1 file ở field "file" (multipart/form-data), giữ trong bộ nhớ.
 * Giới hạn cứng UPLOAD_MAX_BYTES (bằng client_max_body_size của Nginx); giới hạn chi tiết (2 MB ảnh,
 * 5 MB CV) kiểm tra trong StorageService để trả thông báo tiếng Việt rõ ràng.
 * Upload tốn RAM/ổ đĩa hơn request thường → giới hạn tần suất chặt hơn phần còn lại của API.
 */
export function SingleFileUpload(extraFields: Record<string, { type: 'string' }> = {}) {
  return applyDecorators(
    Throttle({ default: { limit: uploadLimit, ttl: THROTTLE_TTL_MS } }),
    UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: UPLOAD_MAX_BYTES, files: 1 } })),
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
