import { expect, test, type Page } from '@playwright/test';

/** Kiểm tra nhanh web thật sau deploy. Không tạo dữ liệu: chỉ xem + đăng nhập tài khoản demo. */

// Mọi test: trình duyệt không được chặn bất cứ thứ gì vì Content-Security-Policy (script, ảnh, font,
// WebSocket, WebAssembly của PDF...). Chrome báo các vi phạm này ra console.
const cspViolations = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const list: string[] = [];
  cspViolations.set(page, list);
  page.on('console', (msg) => {
    if (/Content Security Policy|Content-Security-Policy/i.test(msg.text())) list.push(msg.text());
  });
});
test.afterEach(({ page }) => {
  expect(cspViolations.get(page) ?? [], 'Vi phạm Content-Security-Policy').toEqual([]);
});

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

test('CSP: header có mặt trên trang React, không có trên API', async ({ request }) => {
  const page = await request.get('/viec-lam');
  expect(page.headers()['content-security-policy']).toContain("default-src 'self'");
  expect(page.headers()['permissions-policy']).toContain('camera=()');
  const api = await request.get('/api/v1/health');
  expect(api.headers()['content-security-policy'] ?? '').not.toContain('wss://');
});

test('CV online: dựng PDF xem trước được (WebAssembly + khung blob: qua CSP), không lưu gì', async ({ page }) => {
  await fillLogin(page, 'uv1@jobnph.local', 'Demo@123');
  await expect(page).toHaveURL(/\/ung-vien\//);
  await page.goto('/ung-vien/cv/tao');
  await page.getByLabel(/^Chức danh/).fill('Kiểm tra tự động');
  await page.getByLabel(/^Tên CV/).fill('CV kiểm tra (không lưu)');
  await page.getByRole('button', { name: 'Xem trước' }).click();
  await expect(page.getByTitle('Bản xem trước CV')).toBeVisible({ timeout: 30_000 });
});

test('File quá lớn bị Nginx chặn với thông báo JSON tiếng Việt', async ({ request }) => {
  const res = await request.post('/api/v1/candidates/me/avatar', {
    multipart: { file: { name: 'big.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(7 * 1024 * 1024) } },
  });
  expect(res.status()).toBe(413);
  expect(await res.json()).toMatchObject({ statusCode: 413, message: expect.stringContaining('tối đa') });
});
