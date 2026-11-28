import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadBlob } from './download-blob';

describe('downloadBlob', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('bấm thẻ <a download> ĐANG GẮN trong trang (Chrome bỏ qua tên file nếu thẻ chưa gắn) rồi gỡ ra', () => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const seen: { connected: boolean; download: string; href: string }[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      seen.push({ connected: this.isConnected, download: this.download, href: this.href });
    });
    downloadBlob(new Blob(['%PDF-']), 'CV Kế toán.pdf');
    expect(seen).toEqual([{ connected: true, download: 'CV Kế toán.pdf', href: 'blob:x' }]);
    expect(document.querySelectorAll('a[download]')).toHaveLength(0);
  });
});
