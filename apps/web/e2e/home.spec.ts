import { expect, test } from '@playwright/test';

test('Trang chủ: thông báo chạy, lọc việc nổi bật, di chuột xem nhanh → mở chi tiết', async ({ page }) => {
  await page.goto('/');

  // Thanh thông báo có số liệu thật và chuyển được tin
  const bar = page.getByRole('region', { name: 'Thông báo' });
  await expect(bar).toContainText('1/6');
  await bar.getByRole('button', { name: 'Thông báo sau' }).click();
  await expect(bar).toContainText(/\d[\d.]* việc làm đang tuyển từ \d+ công ty/);

  // Lọc nhanh theo tỉnh
  const list = page.getByRole('list', { name: 'Danh sách việc làm nổi bật' });
  await expect(list.getByRole('article')).toHaveCount(12);
  await page.getByRole('button', { name: 'Đà Nẵng', exact: true }).click();
  await expect(list.getByText('Đà Nẵng').first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Xem tất cả' }).first()).toHaveAttribute('href', '/viec-lam?provinceId=48');

  // Di chuột lên tiêu đề → thẻ xem nhanh
  const first = list.getByRole('article').first();
  const title = (await first.getByRole('heading').getByRole('link').innerText()).trim();
  await first.getByRole('heading').getByRole('link').hover();
  const preview = page.getByLabel(`Xem nhanh: ${title}`);
  await expect(preview).toBeVisible();
  await expect(preview.getByText('Mô tả công việc')).toBeVisible();
  await preview.getByRole('link', { name: 'Xem chi tiết' }).click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
});
