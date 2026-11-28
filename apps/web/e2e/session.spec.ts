import { expect, test } from '@playwright/test';
import { login, logout, waitForMailLink } from './helpers';

test.describe('Phiên đăng nhập', () => {
  test('tải lại trang (cả khi 2 tab cùng tải lại một lúc) vẫn giữ đăng nhập', async ({ page, context }) => {
    await login(page, 'uv1@jobnph.local');
    await page.reload();
    await page.reload();
    await expect(page).toHaveURL(/\/ung-vien\//);
    await expect(page.getByRole('button', { name: 'Tài khoản' })).toBeVisible();

    // 2 tab cùng làm mới phiên bằng 1 cookie → tab chậm hơn gửi token vừa xoay, backend vẫn cấp token mới (reuse interval 20 giây)
    const tab2 = await context.newPage();
    await tab2.goto('/ung-vien/cv');
    await Promise.all([page.reload(), tab2.reload()]);
    await expect(page.getByRole('button', { name: 'Tài khoản' })).toBeVisible();
    await expect(tab2.getByRole('button', { name: 'Tài khoản' })).toBeVisible();
    await expect(tab2).toHaveURL(/\/ung-vien\/cv/);
  });

  test('đăng xuất → vào trang ứng viên bị đưa về đăng nhập; redirect trỏ ra ngoài bị bỏ qua', async ({ page }) => {
    await login(page, 'uv1@jobnph.local');
    await logout(page);
    await page.goto('/ung-vien/cv');
    await expect(page).toHaveURL(/\/dang-nhap\?redirect=%2Fung-vien%2Fcv/);

    await page.goto('/dang-nhap?redirect=%2F%2Fevil.example.com');
    await page.getByLabel('Email').fill('uv1@jobnph.local');
    await page.getByLabel('Mật khẩu').fill('Demo@123');
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page).toHaveURL(/localhost:4173\/ung-vien\//);
  });

  test('quên mật khẩu → link trong email → đặt mật khẩu mới → đăng nhập bằng mật khẩu mới', async ({ page }) => {
    await page.goto('/quen-mat-khau');
    await page.getByLabel('Email').fill('uv2@jobnph.local');
    await page.getByRole('button', { name: 'Gửi liên kết' }).click();
    await expect(page.getByText(/Nếu email tồn tại/)).toBeVisible();
    await page.goto(await waitForMailLink('uv2@jobnph.local', '/dat-lai-mat-khau'));
    await page.getByLabel('Mật khẩu mới', { exact: true }).fill('MatKhauMoi123');
    await page.getByLabel('Nhập lại mật khẩu mới').fill('MatKhauMoi123');
    await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
    await expect(page.getByText('Đổi mật khẩu thành công.')).toBeVisible();
    await login(page, 'uv2@jobnph.local', 'MatKhauMoi123');
    await expect(page).toHaveURL(/\/ung-vien\//);
  });
});
