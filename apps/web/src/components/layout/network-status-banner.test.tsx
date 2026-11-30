import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BACK_ONLINE_MS, NetworkStatusBanner } from './network-status-banner';

let online = true;
const goOffline = () => act(() => ((online = false), window.dispatchEvent(new Event('offline'))));
const goOnline = () => act(() => ((online = true), window.dispatchEvent(new Event('online'))));

describe('Thanh báo mất mạng', () => {
  beforeEach(() => {
    online = true;
    vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('có mạng lúc mở trang → không hiện gì', () => {
    render(<NetworkStatusBanner />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('mất mạng → báo ngay, nói rõ chuyện gì xảy ra với thao tác', () => {
    render(<NetworkStatusBanner />);
    goOffline();
    expect(screen.getByRole('status')).toHaveTextContent('Mất kết nối mạng');
    expect(screen.getByRole('status')).toHaveTextContent('thao tác lưu/gửi sẽ báo lỗi');
  });

  it('có mạng lại → báo "Đã có mạng trở lại" rồi tự ẩn sau 3 giây', () => {
    vi.useFakeTimers();
    render(<NetworkStatusBanner />);
    goOffline();
    goOnline();
    expect(screen.getByRole('status')).toHaveTextContent('Đã có mạng trở lại');
    act(() => vi.advanceTimersByTime(BACK_ONLINE_MS + 10));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
