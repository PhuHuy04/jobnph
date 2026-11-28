import { expect, test } from '@playwright/test';
import { registerAndVerify, samplePdf } from './helpers';

test('Ứng viên: đăng ký → xác minh email → tải CV → tìm việc không dấu → ứng tuyển → theo dõi trạng thái', async ({ page }) => {
  await registerAndVerify(page, 'CANDIDATE', 'Ứng Viên Kiểm Thử');

  // Tải CV (PDF thật đi qua kiểm tra magic bytes của backend)
  await page.goto('/ung-vien/cv');
  await page.getByLabel('Tên CV').fill('CV Kiểm thử E2E');
  await page.getByLabel(/File PDF/).setInputFiles({ name: 'cv.pdf', mimeType: 'application/pdf', buffer: samplePdf() });
  await page.getByRole('button', { name: 'Tải lên' }).click();
  await expect(page.getByRole('heading', { name: 'CV Kiểm thử E2E' })).toBeVisible();
  await expect(page.getByText('Mặc định', { exact: true })).toBeVisible(); // CV đầu tiên tự thành mặc định

  // Tìm "ke toan" (không dấu) → ra tin "Kế toán…" (unaccent + tsvector ở backend)
  await page.goto('/viec-lam');
  await page.getByRole('searchbox', { name: 'Từ khóa' }).fill('ke toan');
  await page.getByRole('button', { name: 'Tìm kiếm' }).click();
  await expect(page).toHaveURL(/q=ke\+toan/);
  const card = page.getByRole('article').filter({ hasText: /Kế toán/ }).first();
  await expect(card).toBeVisible();
  const title = (await card.getByRole('heading').innerText()).trim();
  await card.getByRole('heading').getByRole('link').click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();

  // Ứng tuyển
  await page.getByRole('button', { name: 'Ứng tuyển ngay' }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Chọn CV')).toHaveValue(/\d+/);
  await dialog.getByLabel(/Thư giới thiệu/).fill('Em rất mong được làm việc tại Quý công ty.');
  await dialog.getByRole('button', { name: 'Nộp hồ sơ' }).click();
  await expect(page.getByRole('button', { name: 'Đã ứng tuyển' }).first()).toBeDisabled();

  // Theo dõi ở "Việc đã ứng tuyển"
  await page.goto('/ung-vien/viec-da-ung-tuyen');
  const row = page.getByRole('link').filter({ hasText: title });
  await expect(row).toContainText('Đã nộp');
  await row.click();
  await expect(page.getByText('Em rất mong được làm việc tại Quý công ty.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rút hồ sơ' })).toBeVisible();
});
