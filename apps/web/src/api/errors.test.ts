import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { apiErrorCode, getErrorMessage, getFieldErrors, isApiError } from './errors';

const axiosErr = (status: number, data: unknown) =>
  new AxiosError('x', 'ERR', undefined, undefined, { status, data, statusText: '', headers: {}, config: { headers: new AxiosHeaders() } });

describe('xử lý lỗi API', () => {
  it('lấy message tiếng Việt từ body lỗi chuẩn của API', () => {
    expect(getErrorMessage(axiosErr(409, { statusCode: 409, error: 'CONFLICT', message: 'Bạn đã ứng tuyển tin này' }))).toBe('Bạn đã ứng tuyển tin này');
  });
  it('lỗi mạng (không có response) → "Không kết nối được máy chủ"', () => {
    expect(getErrorMessage(new AxiosError('Network Error', 'ERR_NETWORK'))).toBe('Không kết nối được máy chủ');
  });
  it('lỗi lạ → thông báo mặc định', () => {
    expect(getErrorMessage(new Error('boom'))).toBe('Có lỗi xảy ra, vui lòng thử lại');
    expect(getErrorMessage(axiosErr(500, '<html>'), 'Lỗi riêng')).toBe('Lỗi riêng');
  });
  it('details của lỗi validation → mảng chuỗi', () => {
    expect(getFieldErrors(axiosErr(400, { statusCode: 400, error: 'BAD_REQUEST', message: 'A', details: ['A', 'B'] }))).toEqual(['A', 'B']);
    expect(getFieldErrors(new Error('x'))).toEqual([]);
  });
  it('isApiError và apiErrorCode', () => {
    const e = axiosErr(409, { statusCode: 409, error: 'CONCURRENT_REFRESH', message: 'x' });
    expect(isApiError(e)).toBe(true);
    expect(isApiError(e, 409)).toBe(true);
    expect(isApiError(e, 404)).toBe(false);
    expect(apiErrorCode(e)).toBe('CONCURRENT_REFRESH');
    expect(isApiError(new Error('x'))).toBe(false);
  });
});
