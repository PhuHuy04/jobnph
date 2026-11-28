import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { apiToken, auth, API, newUserPage, ntd1Job, registerAndVerify } from './helpers';

test('Tạo CV online (tiếng Việt, mẫu Modern) → xem trước → tải PDF → ứng tuyển → NTD tải đúng PDF', async ({ page, browser, request }) => {
  const email = await registerAndVerify(page, 'CANDIDATE', 'Nguyễn Thị Ánh Dương');
  const { job } = await ntd1Job(request);

  await page.goto('/ung-vien/cv');
  await page.getByRole('link', { name: 'Tạo CV online' }).click();
  await expect(page).toHaveURL(/\/ung-vien\/cv\/tao$/);
  await expect(page.getByLabel(/^Họ và tên/)).toHaveValue('Nguyễn Thị Ánh Dương'); // điền sẵn từ hồ sơ
  await page.getByLabel(/^Chức danh/).fill('Chuyên viên kế toán');
  await page.getByLabel(/^Tên CV/).fill('CV Kế toán tạo online');
  await page.getByRole('button', { name: 'Thêm kinh nghiệm' }).click();
  await page.getByLabel(/^Công ty/).fill('Công ty TNHH Ánh Sáng Việt');
  await page.getByLabel(/^Vị trí/).fill('Kế toán viên');
  await page.getByLabel(/^Từ tháng/).fill('2023-06');
  await page.getByLabel('Mô tả công việc').fill('Lập báo cáo thuế hằng quý, đối chiếu công nợ.');
  await page.getByText('Modern').click();

  // Xem trước: PDF hiện trong khung
  await page.getByRole('button', { name: 'Xem trước' }).click();
  await expect(page.getByTitle('Bản xem trước CV')).toBeVisible({ timeout: 30_000 });
  await page.getByRole('dialog').getByRole('button', { name: 'Đóng' }).click(); // Escape bị khung PDF giữ focus nuốt mất

  // Tải PDF về máy
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải PDF' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('CV Kế toán tạo online.pdf');
  expect(readFileSync((await download.path())!).subarray(0, 5).toString()).toBe('%PDF-');

  // Lưu → về danh sách CV với huy hiệu "Tạo online"
  await page.getByRole('button', { name: 'Lưu CV' }).click();
  await expect(page).toHaveURL(/\/ung-vien\/cv$/);
  const item = page.getByRole('listitem').filter({ hasText: 'CV Kế toán tạo online' });
  await expect(item.getByText('Tạo online', { exact: true })).toBeVisible();
  await expect(item.getByText('Mặc định', { exact: true })).toBeVisible();

  // Ứng tuyển bằng CV này
  await page.goto(`/viec-lam/${job.slug}`);
  await page.getByRole('button', { name: 'Ứng tuyển ngay' }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Chọn CV')).toHaveValue(/\d+/);
  await expect(dialog.getByRole('option', { name: /CV Kế toán tạo online/ })).toBeAttached();
  await dialog.getByRole('button', { name: 'Nộp hồ sơ' }).click();
  await expect(page.getByText(/Nộp hồ sơ thành công/)).toBeVisible();

  // NTD mở hồ sơ, tải CV → đúng file PDF
  const uvToken = await apiToken(request, email, 'Matkhau123');
  const mine = await (await request.get(`${API}/applications/mine?limit=1`, { headers: auth(uvToken) })).json();
  const appId = mine.items[0].id as number;
  const emp = await newUserPage(browser, 'ntd1@jobnph.local');
  await emp.goto(`/nha-tuyen-dung/ho-so/${appId}`);
  await expect(emp.getByRole('button', { name: /Xem CV \(CV Kế toán tạo online\)/ })).toBeVisible();
  const empToken = await apiToken(request, 'ntd1@jobnph.local');
  const file = await request.get(`${API}/employer/applications/${appId}/cv`, { headers: auth(empToken) });
  expect(file.status()).toBe(200);
  expect(file.headers()['content-type']).toContain('application/pdf');
  expect((await file.body()).subarray(0, 5).toString()).toBe('%PDF-');
});
