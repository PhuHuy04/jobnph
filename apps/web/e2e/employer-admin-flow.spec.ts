import { expect, test } from '@playwright/test';
import { newUserPage, randomTaxCode, registerAndVerify, vnDatePlus } from './helpers';

test('NTD tạo công ty → admin xác minh → NTD đăng tin → admin duyệt → khách tìm thấy tin', async ({ page, browser }) => {
  const stamp = Date.now();
  const companyName = `Công ty Kiểm Thử ${stamp}`;
  const jobTitle = `Kế toán viên kiểm thử ${stamp}`;
  await registerAndVerify(page, 'EMPLOYER', 'Nhà Tuyển Dụng Kiểm Thử');

  // 1. Tạo hồ sơ công ty
  await page.goto('/nha-tuyen-dung/cong-ty');
  await page.getByLabel('Tên công ty').fill(companyName);
  await page.getByLabel('Mã số thuế').fill(randomTaxCode());
  await page.getByLabel('Tỉnh/Thành phố').selectOption({ index: 1 });
  await page.getByLabel('Địa chỉ chi tiết 1').fill('Tầng 5, số 1 Láng Hạ');
  await page.getByRole('button', { name: 'Tạo hồ sơ công ty' }).click();
  await expect(page.getByText('Đang chờ duyệt').first()).toBeVisible();

  // 2. Admin xác minh (phiên trình duyệt khác)
  const admin = await newUserPage(browser, 'admin@jobnph.local');
  await admin.goto('/admin/cong-ty');
  await admin.getByRole('searchbox', { name: 'Tên công ty' }).fill(companyName);
  await admin.getByRole('button', { name: 'Tìm' }).click();
  const item = admin.getByRole('listitem').filter({ hasText: companyName });
  await item.getByRole('button', { name: 'Xác minh' }).click();
  await expect(item).toHaveCount(0);

  // 3. NTD thấy đã xác minh và đăng tin
  await page.reload();
  await expect(page.getByText('Đã xác minh').first()).toBeVisible();
  await page.goto('/nha-tuyen-dung/tin-tuyen-dung/moi');
  await page.getByLabel('Tiêu đề tin').fill(jobTitle);
  await page.getByLabel('Ngành nghề').selectOption({ index: 2 });
  await page.getByLabel('Hạn nộp hồ sơ').fill(vnDatePlus(30));
  await page.getByLabel('Lương tối thiểu (VNĐ)').fill('12000000');
  await page.getByLabel('Lương tối đa (VNĐ)').fill('18000000');
  await page.getByRole('textbox', { name: 'Mô tả công việc' }).click();
  await page.keyboard.type('Lập báo cáo thuế, theo dõi công nợ, phối hợp kiểm toán cuối năm.');
  await page.getByLabel('Tỉnh/Thành phố').selectOption({ index: 1 });
  await page.getByLabel('Địa chỉ nơi làm việc 1').fill('Tầng 5, số 1 Láng Hạ');
  await page.getByRole('button', { name: 'Lưu và gửi duyệt' }).click();
  await expect(page).toHaveURL(/\/nha-tuyen-dung\/tin-tuyen-dung\/\d+$/);
  await expect(page.getByText('Chờ duyệt').first()).toBeVisible();

  // 4. Admin duyệt tin
  await admin.goto('/admin/tin-tuyen-dung');
  await admin.getByRole('searchbox', { name: 'Từ khóa' }).fill(jobTitle);
  await admin.getByRole('button', { name: 'Tìm' }).click();
  await admin.getByRole('link', { name: jobTitle }).click();
  await admin.getByRole('button', { name: 'Duyệt tin' }).click();
  await expect(admin.getByText('Đang đăng').first()).toBeVisible();

  // 5. Khách (không đăng nhập) tìm thấy tin
  const guest = await newUserPage(browser);
  await guest.goto(`/viec-lam?q=${encodeURIComponent(`kiem thu ${stamp}`)}`);
  await expect(guest.getByRole('article', { name: jobTitle })).toBeVisible();
});
