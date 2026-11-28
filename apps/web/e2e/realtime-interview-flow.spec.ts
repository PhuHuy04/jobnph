import { expect, test } from '@playwright/test';
import { apiApply, apiCandidate, login, newUserPage, ntd1Job, vnDatePlus } from './helpers';

test('Realtime: NTD xem hồ sơ, đưa vào "Phù hợp", hẹn phỏng vấn online → ứng viên thấy ngay (không tải lại trang)', async ({ page, browser, request }) => {
  const c = await apiCandidate(request, 'Ứng Viên Realtime');
  const { job } = await ntd1Job(request);
  const appId = await apiApply(request, c, job.id);

  // Ứng viên mở chi tiết hồ sơ và ĐỂ YÊN (không reload)
  await login(page, c.email, c.password);
  await page.goto(`/ung-vien/viec-da-ung-tuyen/${appId}`);
  await expect(page.getByText('Đã nộp').first()).toBeVisible();
  const bell = page.getByRole('banner').getByRole('link', { name: /^Thông báo/ }); // chuông trên thanh đầu trang (menu trái cũng có mục "Thông báo")
  await expect(bell).toHaveAccessibleName('Thông báo');

  // NTD (phiên khác) mở hồ sơ → tự chuyển "NTD đã xem" → ứng viên nhận toast realtime
  const emp = await newUserPage(browser, 'ntd1@jobnph.local');
  await emp.goto(`/nha-tuyen-dung/ho-so/${appId}`);
  await expect(page.getByText('Nhà tuyển dụng đã xem hồ sơ của bạn')).toBeVisible();
  await expect(bell).toHaveAccessibleName('Thông báo (1 chưa đọc)');

  // NTD đưa vào "Phù hợp" rồi hẹn phỏng vấn online
  await emp.getByRole('button', { name: 'Đưa vào danh sách phù hợp' }).click();
  await emp.getByRole('dialog').getByRole('button', { name: 'Xác nhận' }).click();
  await emp.getByRole('button', { name: 'Hẹn phỏng vấn' }).click();
  const dialog = emp.getByRole('dialog');
  await dialog.getByLabel(/Thời gian/).fill(`${vnDatePlus(3)}T09:30`);
  await dialog.getByLabel(/Link phòng họp/).fill('https://meet.google.com/jobnph-e2e');
  await dialog.getByRole('button', { name: 'Hẹn phỏng vấn' }).click();
  await expect(emp.getByRole('list', { name: 'Lịch phỏng vấn' })).toContainText('09:30');
  await expect(emp.getByText('Phỏng vấn').first()).toBeVisible();

  // Ứng viên: toast mới + trang chi tiết tự làm mới, hiện lịch với link bấm được — vẫn không reload
  await expect(page.getByText('Bạn có lịch phỏng vấn mới')).toBeVisible();
  const link = page.getByRole('link', { name: 'https://meet.google.com/jobnph-e2e' });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(page.getByRole('heading', { name: 'Lịch phỏng vấn' })).toBeVisible();
  await expect(bell).toHaveAccessibleName(/Thông báo \([3-9] chưa đọc\)/);

  // Lịch xuất hiện ở trang "Lịch phỏng vấn" của NTD
  await emp.goto('/nha-tuyen-dung/lich-phong-van');
  await expect(emp.getByRole('link', { name: 'Ứng Viên Realtime' }).first()).toBeVisible();
});
