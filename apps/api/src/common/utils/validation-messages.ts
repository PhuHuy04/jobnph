import type { ValidationError } from 'class-validator';
import { hasNonAscii } from './text.js';

/**
 * Gom lỗi validation thành danh sách câu tiếng Việt. Ràng buộc nào chưa có message riêng
 * (câu mặc định tiếng Anh của class-validator) → "Trường "x" không hợp lệ".
 */
export function viValidationMessages(errors: ValidationError[], parent = ''): string[] {
  return errors.flatMap((e) => {
    const field = parent ? `${parent}.${e.property}` : e.property;
    const own = Object.entries(e.constraints ?? {}).map(([key, msg]) => {
      if (hasNonAscii(msg)) return msg;
      if (key === 'whitelistValidation') return `Trường "${field}" không được phép gửi lên`;
      if (key === 'isNotEmpty' || key === 'isDefined') return `Vui lòng nhập "${field}"`;
      return `Trường "${field}" không hợp lệ`;
    });
    return [...own, ...viValidationMessages(e.children ?? [], field)];
  });
}
