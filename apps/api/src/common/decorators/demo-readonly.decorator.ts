import { SetMetadata } from '@nestjs/common';

export const DEMO_READONLY_KEY = 'demoReadonly';
/**
 * Tài khoản demo công khai (…@jobnph.local) không được làm thao tác này khi DEMO_LOCK=true.
 * Dùng cho nội dung hiện công khai mà không qua duyệt: hồ sơ/ảnh công ty, đánh giá, ảnh đại diện.
 */
export const DemoReadonly = () => SetMetadata(DEMO_READONLY_KEY, true);
