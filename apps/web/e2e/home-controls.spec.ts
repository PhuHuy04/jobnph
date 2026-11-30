import { expect, test, type Locator } from '@playwright/test';

/**
 * Nút mũi tên phải đứng yên khi bấm liên tục: banner cao bằng nhau, cột ngành nghề không co lại ở trang cuối.
 * (Trước đây khung đổi chiều cao theo nội dung → nút nhảy chỗ → lần bấm sau trượt ra ngoài nút.)
 */
const box = async (l: Locator) => {
  const b = await l.boundingBox();
  if (!b) throw new Error('không thấy phần tử');
  return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
};

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); // banner không tự chuyển trong lúc đo
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('/');
});

test('banner: mọi slide cùng kích thước, nút trước/sau không đổi vị trí khi bấm liên tục', async ({ page }) => {
  const banner = page.getByRole('region', { name: 'Giới thiệu JobNPH' });
  const next = banner.getByRole('button', { name: 'Banner sau' });
  const prev = banner.getByRole('button', { name: 'Banner trước' });
  const first = { banner: await box(banner), next: await box(next), prev: await box(prev) };
  for (let k = 0; k < 4; k++) {
    await next.click();
    expect(await box(banner)).toEqual(first.banner);
    expect(await box(next)).toEqual(first.next);
  }
  await prev.click();
  expect(await box(prev)).toEqual(first.prev);
});

test('cột ngành nghề: cao cố định kể cả trang cuối ít mục, nút chuyển trang đứng yên', async ({ page }) => {
  const menu = page.getByRole('navigation', { name: 'Ngành nghề' });
  const next = menu.getByRole('button', { name: 'Ngành nghề trang sau' });
  await expect(menu.getByRole('link').first()).toBeVisible();
  const first = { menu: await box(menu), next: await box(next) };
  // Cột ngành nghề cao bằng banner bên cạnh
  expect(first.menu.h).toBe((await box(page.getByRole('region', { name: 'Giới thiệu JobNPH' }))).h);
  while (await next.isEnabled()) {
    await next.click();
    expect(await box(menu)).toEqual(first.menu);
    expect(await box(next)).toEqual(first.next);
  }
});

test('thanh thông báo: nằm dưới thanh menu (không sát mép trên), nút đủ lớn và không nhảy chỗ', async ({ page }) => {
  const bar = page.getByRole('region', { name: 'Thông báo' });
  const next = bar.getByRole('button', { name: 'Thông báo sau' });
  const header = await box(page.getByRole('banner'));
  const b0 = await box(next);
  expect(b0.y).toBeGreaterThanOrEqual(header.y + header.h);
  expect(b0.w).toBeGreaterThanOrEqual(28);
  expect(b0.h).toBeGreaterThanOrEqual(28);
  for (let k = 0; k < 6; k++) {
    await next.click();
    expect(await box(next)).toEqual(b0);
  }
});
