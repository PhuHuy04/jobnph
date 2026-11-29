import { expect, test, type Locator, type Page } from '@playwright/test';
import { API, apiApply, apiCandidate, auth, login, ntd1Job } from './helpers';

/** Kéo thẻ bằng chuột thật (dnd-kit cần di chuyển > 6px mới bắt đầu kéo). */
async function drag(page: Page, handle: Locator, target: Locator) {
  const from = (await handle.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 20, from.y + 20, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + 60, { steps: 15 });
  await page.mouse.up();
}

test('Bảng cột: kéo thẻ "NTD đã xem" → "Phù hợp" (xác nhận); kéo ngược về "NTD đã xem" → báo lỗi, thẻ đứng yên', async ({ page, request }) => {
  const c = await apiCandidate(request, `Ứng Viên Kéo Thả ${Date.now() % 100000}`);
  const { token, job } = await ntd1Job(request);
  const appId = await apiApply(request, c, job.id);
  await request.get(`${API}/employer/applications/${appId}`, { headers: auth(token) }); // NTD mở → VIEWED
  const name = (await (await request.get(`${API}/employer/applications/${appId}`, { headers: auth(token) })).json()).candidate.fullName as string;

  await login(page, 'ntd1@jobnph.local');
  await page.goto(`/nha-tuyen-dung/tin-tuyen-dung/${job.id}/ung-vien`);
  await page.getByRole('button', { name: 'Cột' }).click();
  await expect(page).toHaveURL(/view=board/);
  const viewed = page.locator('section[data-status="VIEWED"]');
  const shortlisted = page.locator('section[data-status="SHORTLISTED"]');
  await expect(viewed.getByText(name)).toBeVisible();

  await drag(page, page.getByRole('button', { name: `Kéo ${name}` }), shortlisted);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Phù hợp');
  await dialog.getByRole('button', { name: 'Xác nhận' }).click();
  await expect(shortlisted.getByText(name)).toBeVisible();
  await expect(viewed.getByText(name)).toHaveCount(0);

  // Cột "Đã tuyển" nằm ngoài màn hình (8 cột cuộn ngang) → thử bước sai với cột nhìn thấy: kéo ngược về "NTD đã xem"
  await drag(page, page.getByRole('button', { name: `Kéo ${name}` }), viewed);
  await expect(page.getByText('Không thể chuyển từ Phù hợp sang NTD đã xem')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(shortlisted.getByText(name)).toBeVisible();
  await expect(viewed.getByText(name)).toHaveCount(0);
});
