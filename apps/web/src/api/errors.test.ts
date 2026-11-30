import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import { apiErrorCode, getErrorMessage, getFieldErrors, isApiError, NETWORK_MESSAGES } from './errors';

const axiosErr = (status: number, data: unknown) =>
  new AxiosError('x', 'ERR', undefined, undefined, { status, data, statusText: '', headers: {}, config: { headers: new AxiosHeaders() } });

describe('xử lý lỗi API', () => {
  it('lấy message tiếng Việt từ body lỗi chuẩn của API', () => {
    expect(getErrorMessage(axiosErr(409, { statusCode: 409, error: 'CONFLICT', message: 'Bạn đã ứng tuyển tin này' }))).toBe('Bạn đã ứng tuyển tin này');
  });
  it('lỗi mạng (không có response) → "Không kết nối được máy chủ"', () => {
    expect(getErrorMessage(new AxiosError('Network Error', 'ERR_NETWORK'))).toBe(NETWORK_MESSAGES.unreachable);
  });
  it('trình duyệt báo mất mạng → nhắc kiểm tra Wi-Fi/4G', () => {
    const spy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    expect(getErrorMessage(new AxiosError('Network Error', 'ERR_NETWORK'))).toBe(NETWORK_MESSAGES.offline);
    spy.mockRestore();
  });
  it('quá thời gian chờ → "Máy chủ phản hồi quá lâu"', () => {
    expect(getErrorMessage(new AxiosError('timeout of 20000ms exceeded', 'ECONNABORTED'))).toBe(NETWORK_MESSAGES.timeout);
  });
  it('cổng vào trả trang lỗi HTML 502/503/504 → "Máy chủ đang bận hoặc bảo trì"', () => {
    expect(getErrorMessage(axiosErr(502, '<html>Bad Gateway</html>'))).toBe(NETWORK_MESSAGES.serverDown);
    expect(getErrorMessage(axiosErr(503, ''))).toBe(NETWORK_MESSAGES.serverDown);
  });
  it('429 từ API → giữ nguyên thông báo tiếng Việt của API', () => {
    expect(getErrorMessage(axiosErr(429, { statusCode: 429, message: 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút' }))).toBe('Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút');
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
