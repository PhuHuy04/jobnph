import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test/render';
import { SiteFooter } from '@/components/layout/site-footer';
import { Logo } from '@/components/layout/logo';

describe('Khung giao diện', () => {
  it('hiển thị logo JobNPH dẫn về trang chủ và câu ghi nguồn ở footer', () => {
    renderWithProviders(
      <>
        <Logo />
        <SiteFooter />
      </>,
    );
    expect(screen.getAllByRole('link', { name: /JobNPH/ })[0]).toHaveAttribute('href', '/');
    expect(screen.getByText('Dự án học tập, lấy cảm hứng từ TopCV')).toBeInTheDocument();
  });
});
