import { expect, test } from '@playwright/test';

test('Khách mở web: Console không có lỗi 401 nào (khôi phục phiên trả "chưa đăng nhập" bình thường)', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.status() === 401 && errors.push(`401 ${r.url()}`));
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Đăng nhập' }).first()).toBeVisible();
  await page.goto('/viec-lam');
  await expect(page.getByRole('searchbox', { name: 'Từ khóa' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Mất mạng → thanh báo + thông báo lỗi rõ ràng khi gửi form; có mạng lại → báo đã ổn', async ({ page, context }) => {
  await page.goto('/dang-nhap');
  await expect(page.getByRole('heading', { level: 1, name: 'Đăng nhập' })).toBeVisible();

  await context.setOffline(true);
  const banner = page.getByRole('status').filter({ hasText: 'Mất kết nối mạng' });
  await expect(banner).toBeVisible();

  await page.getByLabel('Email').fill('uv1@jobnph.local');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Demo@123');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.getByText('Bạn đang mất kết nối mạng')).toBeVisible();
  // Nút không bị treo ở trạng thái đang gửi
  await expect(page.getByRole('button', { name: 'Đăng nhập' })).toBeEnabled();

  await context.setOffline(false);
  await expect(page.getByRole('status').filter({ hasText: 'Đã có mạng trở lại' })).toBeVisible();
  await expect(banner).toBeHidden();
});
