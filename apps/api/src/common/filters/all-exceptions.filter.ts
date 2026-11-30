import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

import { reportError } from '../observability/error-reporter.js';
import { hasNonAscii } from '../utils/text.js';

export const isAscii = (s: string) => !hasNonAscii(s);

type ErrorBody = { statusCode: number; error: string; message: string; details?: unknown };

const DEFAULT_MESSAGES: Record<number, string> = {
  400: 'Dữ liệu không hợp lệ',
  401: 'Bạn cần đăng nhập',
  403: 'Bạn không có quyền thực hiện thao tác này',
  404: 'Không tìm thấy',
  409: 'Xung đột dữ liệu',
  413: 'Dữ liệu gửi lên quá lớn (ảnh tối đa 2 MB, CV tối đa 5 MB)',
  500: 'Lỗi hệ thống',
  429: 'Bạn thao tác quá nhanh, vui lòng thử lại sau',
};

/**
 * Bắt MỌI lỗi và trả về một định dạng thống nhất:
 * { statusCode, error, message, details? } — message luôn bằng tiếng Việt.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exception');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const body = this.toBody(exception);
    if (body.statusCode >= 500) {
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
      // Chỉ lỗi hệ thống (5xx) mới đáng báo động; lỗi 4xx là người dùng gửi sai, không phải bug.
      const req = host.switchToHttp().getRequest<Request | undefined>();
      reportError(exception, { method: req?.method, route: req?.route?.path ?? req?.path });
    }
    res.status(body.statusCode).json(body);
  }

  private toBody(exception: unknown): ErrorBody {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const raw = exception.getResponse();
      const error = HttpStatus[status] ?? 'Error';
      if (typeof raw === 'string') {
        return { statusCode: status, error, message: this.vi(status, raw) };
      }
      const r = raw as { message?: string | string[]; details?: unknown };
      if (Array.isArray(r.message)) {
        // Lỗi validation từ ValidationPipe: gom vào details
        const list = r.message.map((m) => this.vi(status, m));
        return { statusCode: status, error, message: list[0], details: list };
      }
      return {
        statusCode: status,
        error,
        message: this.vi(status, r.message),
        ...(r.details !== undefined ? { details: r.details } : {}),
      };
    }
    if (exception instanceof QueryFailedError) {
      const code = (exception as QueryFailedError & { driverError?: { code?: string } }).driverError
        ?.code;
      if (code === '23505') return { statusCode: 409, error: 'CONFLICT', message: 'Dữ liệu đã tồn tại' };
      if (code === '23503')
        return { statusCode: 400, error: 'BAD_REQUEST', message: 'Dữ liệu liên kết không hợp lệ' };
      if (code === '23514')
        return { statusCode: 400, error: 'BAD_REQUEST', message: 'Dữ liệu vi phạm ràng buộc' };
      // 22003: số vượt giới hạn kiểu int · 22P02: sai định dạng · 22007/22008: ngày giờ không hợp lệ
      if (code && ['22003', '22P02', '22007', '22008'].includes(code))
        return { statusCode: 400, error: 'BAD_REQUEST', message: 'Dữ liệu không hợp lệ' };
    }
    return { statusCode: 500, error: 'INTERNAL_SERVER_ERROR', message: 'Lỗi hệ thống' };
  }

  /**
   * Thông báo của JobNPH luôn có dấu tiếng Việt. Thông báo chỉ gồm ký tự ASCII là câu tiếng Anh
   * mặc định của Nest/Express (vd "Not Found", "Validation failed…") → thay bằng câu tiếng Việt.
   */
  private vi(status: number, msg?: string): string {
    if (!msg || isAscii(msg)) return DEFAULT_MESSAGES[status] ?? 'Đã có lỗi xảy ra';
    return msg;
  }
}
