import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RichText } from './rich-text';

describe('RichText — chống XSS dù backend đã lọc (phòng thủ nhiều lớp)', () => {
  it('bỏ <script>, thuộc tính on* và javascript: — giữ định dạng hợp lệ', () => {
    const { container } = render(
      <RichText html={'<p onclick="x()">a <strong>b</strong></p><script>alert(1)</script><img src=x onerror="alert(1)"><a href="javascript:alert(1)">c</a>'} />,
    );
    expect(container.querySelector('script')).toBeNull();
    expect(container.innerHTML).not.toMatch(/onclick|onerror|javascript:/);
    expect(container.querySelector('p strong')?.textContent).toBe('b');
  });
  it('html rỗng/null → không render gì', () => {
    const { container } = render(<RichText html={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
