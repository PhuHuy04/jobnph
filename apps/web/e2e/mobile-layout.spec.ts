import { expect, test, type Page } from '@playwright/test';
import { login } from './helpers';

/**
 * Giao diện điện thoại (project "mobile", khổ 360px — điện thoại Android nhỏ phổ biến):
 * không trang nào được tràn ngang, menu ☰ dẫn được tới khu quản lý, bảng hiện thành thẻ.
 */

/** Trả về các phần tử thò ra ngoài màn hình (bỏ qua phần nằm trong vùng cuộn ngang có chủ đích). */
async function overflowing(page: Page): Promise<string[]> {
  await page.waitForLoadState('networkidle').catch(() => undefined);
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth <= vw + 1) return [];
    const scrollable = (el: Element) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (['auto', 'scroll', 'hidden', 'clip'].includes(getComputedStyle(p).overflowX)) return true;
      }
      return false;
    };
    const bad = [...document.body.querySelectorAll('*')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && (r.right > vw + 1 || r.left < -1) && !scrollable(el);
    });
    const deepest = bad.filter((el) => !bad.some((o) => o !== el && el.contains(o)));
    const list = deepest.slice(0, 5).map((el) => `<${el.tagName.toLowerCase()} class="${el.getAttribute('class') ?? ''}"> ${(el.textContent ?? '').trim().slice(0, 40)}`);
    return list.length ? list : [`scrollWidth ${document.documentElement.scrollWidth} > ${vw}`];
  });
}

async function expectNoOverflow(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator('main')).toBeVisible();
  expect(await overflowing(page), `Trang ${path} bị tràn ngang`).toEqual([]);
}

/** Lấy href đầu tiên khớp selector trên trang `from`. */
async function firstLink(page: Page, from: string, selector: string) {
  await page.goto(from);
  const link = page.locator(selector).first();
  await expect(link).toBeVisible();
  return (await link.getAttribute('href'))!;
}

test('trang công khai không tràn ngang', async ({ page }) => {
  for (const path of ['/', '/viec-lam', '/cong-ty', '/dang-nhap', '/dang-ky', '/quen-mat-khau']) {
    await expectNoOverflow(page, path);
  }
  await expectNoOverflow(page, await firstLink(page, '/viec-lam', 'main a[href^="/viec-lam/"]'));
  await expectNoOverflow(page, await firstLink(page, '/cong-ty', 'main a[href^="/cong-ty/"]'));
});

test('ứng viên: các trang không tràn ngang, menu ☰ có khu ứng viên', async ({ page }) => {
  await login(page, 'uv1@jobnph.local');
  for (const p of ['viec-da-ung-tuyen', 'viec-da-luu', 'cong-ty-theo-doi', 'cv', 'cv/tao', 'ho-so', 'thong-bao', 'tai-khoan']) {
    await expectNoOverflow(page, `/ung-vien/${p}`);
  }
  await expectNoOverflow(page, await firstLink(page, '/ung-vien/viec-da-ung-tuyen', 'a[href^="/ung-vien/viec-da-ung-tuyen/"]'));

  await page.goto('/');
  await page.getByRole('button', { name: 'Mở menu' }).click();
  const menu = page.getByRole('navigation', { name: 'Menu di động' });
  await menu.getByRole('link', { name: 'CV của tôi' }).click();
  await expect(page).toHaveURL(/\/ung-vien\/cv$/);
  await expect(menu).toBeHidden();
});

test('nhà tuyển dụng: không tràn ngang, bảng tin hiện thành thẻ với nút thao tác trong màn hình', async ({ page }) => {
  await login(page, 'ntd1@jobnph.local');
  for (const p of ['', '/tin-tuyen-dung', '/tin-tuyen-dung/moi', '/lich-phong-van', '/cong-ty', '/thong-bao']) {
    await expectNoOverflow(page, `/nha-tuyen-dung${p}`);
  }

  // Bảng tin tuyển dụng: không cần cuộn ngang mới thấy nút "Sửa" và trạng thái
  await page.goto('/nha-tuyen-dung/tin-tuyen-dung');
  const edit = page.getByRole('link', { name: /^Sửa / }).first();
  await expect(edit).toBeVisible();
  const box = (await edit.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expect(page.locator('thead').first()).toBeHidden();

  // Tin đầu tiên có ứng viên (các luồng E2E khác có thể vừa tạo tin mới chưa có hồ sơ)
  await page.goto('/nha-tuyen-dung/tin-tuyen-dung?status=PUBLISHED');
  await expect(page.locator('a[href$="/ung-vien"]').first()).toBeVisible();
  const jobLinks = await page.locator('a[href$="/ung-vien"]').evaluateAll((els) => els.map((e) => e.getAttribute('href')!));
  let applicant: string | null = null;
  for (const href of jobLinks) {
    await expectNoOverflow(page, href);
    const link = page.locator('a[href^="/nha-tuyen-dung/ho-so/"]').first();
    if (await link.isVisible()) {
      applicant = await link.getAttribute('href');
      await expectNoOverflow(page, `${href}?view=board`);
      break;
    }
  }
  expect(applicant, 'Không tìm thấy tin nào có ứng viên').not.toBeNull();
  await expectNoOverflow(page, applicant!);

  // Menu quản lý cuộn ngang: mục đang mở luôn nằm trong màn hình
  await page.goto('/nha-tuyen-dung/thong-bao');
  const active = page.getByRole('navigation', { name: 'Menu quản lý' }).getByRole('link', { name: 'Thông báo' });
  await expect(active).toBeInViewport();
});

test('admin: các trang không tràn ngang', async ({ page }) => {
  await login(page, 'admin@jobnph.local');
  for (const p of ['', '/cong-ty', '/tin-tuyen-dung', '/danh-gia', '/nguoi-dung', '/nganh-nghe', '/ky-nang']) {
    await expectNoOverflow(page, `/admin${p}`);
  }
  await expectNoOverflow(page, await firstLink(page, '/admin/tin-tuyen-dung', 'a[href^="/admin/tin-tuyen-dung/"]'));
});
