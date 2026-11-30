import { expect, test } from '@playwright/test';
import { API, registerAndVerify } from './helpers';

test('Ứng viên tải dữ liệu rồi tự xóa tài khoản → đăng xuất, không đăng nhập lại được, email đăng ký lại được', async ({ page, request }) => {
  const email = await registerAndVerify(page, 'CANDIDATE', 'Người Sẽ Rời Đi');

  await page.goto('/ung-vien/tai-khoan');
  await expect(page.getByRole('heading', { level: 1, name: 'Tài khoản & dữ liệu' })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Tải dữ liệu/ }).click();
  expect((await download).suggestedFilename()).toBe('jobnph-du-lieu-cua-toi.json');

  await page.getByRole('button', { name: 'Xóa tài khoản' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/Mật khẩu hiện tại/).fill('Matkhau123');
  await dialog.getByLabel(/để xác nhận/).fill('XOA TAI KHOAN');
  await dialog.getByRole('button', { name: 'Xóa vĩnh viễn' }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('Tài khoản của bạn đã được xóa')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Đăng nhập' }).first()).toBeVisible();

  // Tải lại trang: cookie phiên đã bị xóa/thu hồi → vẫn là khách
  await page.reload();
  await expect(page.getByRole('link', { name: 'Đăng nhập' }).first()).toBeVisible();

  const login = await request.post(`${API}/auth/login`, { data: { email, password: 'Matkhau123' } });
  expect(login.status()).toBe(401);
  const again = await request.post(`${API}/auth/register`, {
    data: { email, password: 'Matkhau123', role: 'CANDIDATE', fullName: 'Quay Lại' },
  });
  expect(again.status()).toBe(201);
});

test('Trang chính sách và điều khoản mở được từ chân trang', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Chính sách bảo mật' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Chính sách bảo mật' })).toBeVisible();
  await page.getByRole('link', { name: 'Điều khoản sử dụng' }).last().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Điều khoản sử dụng' })).toBeVisible();
});
