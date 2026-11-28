import { expect, test, type Page } from '@playwright/test';

/** Kiểm tra nhanh web thật sau deploy. Không tạo dữ liệu: chỉ xem + đăng nhập tài khoản demo. */

async function fillLogin(page: Page, email: string, password: string) {
  await page.goto('/dang-nhap');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
}

test('Trang chủ có logo và danh sách việc làm (qua HTTPS)', async ({ page, baseURL }) => {
  const res = await page.goto('/');
  expect(res?.status()).toBe(200);
  expect(page.url().startsWith('https://') || !baseURL?.startsWith('https://')).toBe(true);
  await expect(page.getByRole('link', { name: /JobNPH — Trang chủ/ }).first()).toBeVisible();
  await expect(page.getByRole('article').first()).toBeVisible();
});

test('Tìm "ke toan" (không dấu) → mở chi tiết một tin', async ({ page }) => {
  await page.goto('/viec-lam');
  await page.getByRole('searchbox', { name: 'Từ khóa' }).fill('ke toan');
  await page.getByRole('button', { name: 'Tìm kiếm' }).click();
  const card = page.getByRole('article').filter({ hasText: /Kế toán/ }).first();
  await expect(card).toBeVisible();
  const title = (await card.getByRole('heading').innerText()).trim();
  await card.getByRole('heading').getByRole('link').click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
});

test('Ứng viên demo đăng nhập được, realtime nâng cấp lên WebSocket', async ({ page }) => {
  // Bắt kết nối WebSocket của Socket.IO (client mở polling trước rồi nâng cấp lên ws/wss)
  const wsReady = new Promise<string>((resolve) => {
    page.on('websocket', (ws) => {
      if (!ws.url().includes('/socket.io/')) return;
      ws.on('framereceived', () => resolve(ws.url()));
    });
  });

  await fillLogin(page, 'uv1@jobnph.local', 'Demo@123');
  await expect(page).toHaveURL(/\/ung-vien\//);
  await page.goto('/ung-vien/viec-da-ung-tuyen');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  const url = await Promise.race([
    wsReady,
    new Promise<string>((_, reject) => setTimeout(() => reject(new Error('Không có WebSocket nào nhận dữ liệu sau 20s')), 20_000)),
  ]);
  expect(url).toMatch(/^wss?:\/\/.+\/socket\.io\/\?.*transport=websocket/);
});

test('Swagger /docs mở được', async ({ page }) => {
  const res = await page.goto('/docs');
  expect(res?.status()).toBe(200);
  await expect(page.locator('.swagger-ui .info .title')).toBeVisible();
});

test('Admin KHÔNG đăng nhập được bằng mật khẩu demo', async ({ page }) => {
  await fillLogin(page, 'admin@jobnph.local', 'Demo@123');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/\/dang-nhap/);
});
