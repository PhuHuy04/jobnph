import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('NTD xóa logo công ty → về chữ viết tắt mặc định, trang công khai cũng đổi theo', async ({ page }) => {
  await login(page, 'ntd2@jobnph.local');
  await page.goto('/nha-tuyen-dung/cong-ty');
  await expect(page.getByRole('img', { name: 'Logo' })).toBeVisible(); // ảnh minh họa từ seed

  await page.getByRole('button', { name: 'Xóa logo' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Xóa logo?');
  await dialog.getByRole('button', { name: 'Xóa ảnh' }).click();
  await expect(page.getByText('Đã xóa logo')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Logo' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Chọn ảnh' }).first()).toBeVisible();

  const name = await page.getByLabel('Tên công ty').inputValue();
  await page.goto('/cong-ty');
  await page.getByRole('searchbox', { name: 'Tên công ty' }).fill(name);
  await page.getByRole('button', { name: 'Tìm' }).click();
  await page.getByRole('link', { name }).first().click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByRole('img', { name: `Logo ${name}` })).toHaveCount(0);
});
