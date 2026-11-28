import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Pagination } from './pagination';
import { pageItems } from '@/lib/page-items';

describe('Pagination', () => {
  it('chỉ 1 trang → không hiển thị gì', () => {
    const { container } = render(<Pagination page={1} totalPages={1} onChange={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
  it('20 trang, đang ở trang 10 → 1 … 9 10 11 … 20', () => {
    expect(pageItems(10, 20)).toEqual([1, '…', 9, 10, 11, '…', 20]);
    expect(pageItems(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageItems(2, 20)).toEqual([1, 2, 3, '…', 20]);
  });
  it('bấm "Trang sau" gọi onChange(page + 1); trang hiện tại được đánh dấu', async () => {
    const onChange = vi.fn();
    render(<Pagination page={10} totalPages={20} onChange={onChange} />);
    expect(screen.getByRole('button', { name: '10' })).toHaveAttribute('aria-current', 'page');
    await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
    expect(onChange).toHaveBeenCalledWith(11);
  });
  it('ở trang cuối thì "Trang sau" bị vô hiệu', () => {
    render(<Pagination page={20} totalPages={20} onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
  });
});
