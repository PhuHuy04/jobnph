import { expect, test } from '@playwright/test';
import { login, newUserPage } from './helpers';

test('Admin khóa tài khoản → phiên đang mở bị thu hồi, không đăng nhập được → mở khóa → đăng nhập lại được', async ({ page, browser }) => {
  // uv5 đang đăng nhập sẵn ở 1 máy khác
  const victim = await newUserPage(browser, 'uv5@jobnph.local');
  await expect(victim).toHaveURL(/\/ung-vien\//);

  // Admin khóa uv5
  await login(page, 'admin@jobnph.local');
  await page.goto('/admin/nguoi-dung');
  await page.getByRole('searchbox', { name: 'Tìm theo email hoặc tên' }).fill('uv5@jobnph.local');
  await page.getByRole('button', { name: 'Tìm' }).click();
  const row = page.getByRole('row').filter({ hasText: 'uv5@jobnph.local' });
  await row.getByRole('button', { name: 'Khóa' }).click();
  await page.getByRole('dialog').getByLabel(/Lý do/).fill('Vi phạm quy định đăng tin');
  await page.getByRole('dialog').getByRole('button', { name: 'Khóa tài khoản' }).click();
  await expect(row.getByText('Đã khóa')).toBeVisible();

  // Phiên cũ của uv5: tải lại trang → refresh token đã bị thu hồi → về trang đăng nhập
  await victim.reload();
  await expect(victim).toHaveURL(/\/dang-nhap\?redirect=/);

  // Đăng nhập lại → bị từ chối với thông báo khóa
  await victim.getByLabel('Email').fill('uv5@jobnph.local');
  await victim.getByLabel('Mật khẩu').fill('Demo@123');
  await victim.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(victim.getByRole('alert')).toContainText('Tài khoản đã bị khóa');

  // Mở khóa → đăng nhập được
  await row.getByRole('button', { name: 'Mở khóa' }).click();
  await expect(row.getByText('Đang hoạt động')).toBeVisible();
  await victim.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(victim).toHaveURL(/\/ung-vien\//);
});
