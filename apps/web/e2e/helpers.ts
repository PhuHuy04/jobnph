import { expect, type Browser, type Page } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { E2E } from './env.mjs';

export const DEMO_PASSWORD = 'Demo@123';
export const API = `http://localhost:${E2E.apiPort}/api/v1`;

let counter = 0;
/** Email không trùng giữa các lần chạy. */
export const uniqueEmail = (prefix: string) => `${prefix}-${Date.now()}-${counter++}@e2e.jobnph.vn`;
/** Mã số thuế 10 số ngẫu nhiên (unique trong DB). */
export const randomTaxCode = () => String(Date.now()).slice(-9).padStart(9, '0') + String(Math.floor(Math.random() * 10));

/** 'yyyy-MM-dd' hôm nay theo giờ VN + n ngày (giống cách backend tính hạn nộp). */
export function vnDatePlus(n: number): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
  const [y, m, d] = today.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** PDF tối giản hợp lệ (bắt đầu bằng %PDF- để qua kiểm tra magic bytes của backend). */
export function samplePdf(): Buffer {
  return Buffer.from(
    '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
      '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n',
  );
}

type Mail = { to: string[]; subject: string; html: string };
/** Chờ email gửi tới `to` có chứa link `path`, trả về link đầy đủ (vd http://localhost:4173/xac-minh-email?token=...). */
export async function waitForMailLink(to: string, path: '/xac-minh-email' | '/dat-lai-mat-khau', timeoutMs = 15_000): Promise<string> {
  const re = new RegExp(`https?://[^\\s"'<>]+${path}\\?token=[A-Za-z0-9_\\-.%]+`);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const files = readdirSync(E2E.mailDir).filter((f) => f.endsWith('.json')).sort().reverse();
    for (const f of files) {
      const mail = JSON.parse(readFileSync(`${E2E.mailDir}/${f}`, 'utf8')) as Mail;
      const m = mail.to.includes(to.toLowerCase()) && mail.html.replace(/&amp;/g, '&').match(re);
      if (m) return m[0];
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Không thấy email chứa ${path} gửi tới ${to} sau ${timeoutMs}ms`);
}

/** Đăng nhập qua giao diện, chờ rời trang đăng nhập. */
export async function login(page: Page, email: string, password = DEMO_PASSWORD) {
  await page.goto('/dang-nhap');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).not.toHaveURL(/\/dang-nhap/);
}

export async function logout(page: Page) {
  await page.getByRole('button', { name: 'Tài khoản' }).click();
  await page.getByRole('menuitem', { name: /Đăng xuất/ }).click();
  await expect(page.getByRole('link', { name: 'Đăng nhập' }).first()).toBeVisible();
}

/** Mở 1 phiên trình duyệt riêng (cookie riêng) — mô phỏng người dùng khác trên máy khác. */
export async function newUserPage(browser: Browser, email?: string, password?: string) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  if (email) await login(page, email, password);
  return page;
}

/** Đăng ký qua giao diện rồi xác minh email bằng link trong mail. */
export async function registerAndVerify(page: Page, role: 'CANDIDATE' | 'EMPLOYER', fullName: string, password = 'Matkhau123') {
  const email = uniqueEmail(role === 'CANDIDATE' ? 'uv' : 'ntd');
  await page.goto(role === 'EMPLOYER' ? '/dang-ky?vai-tro=nha-tuyen-dung' : '/dang-ky');
  await page.getByLabel('Họ và tên').fill(fullName);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByLabel('Nhập lại mật khẩu').fill(password);
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(page).toHaveURL(role === 'EMPLOYER' ? /\/nha-tuyen-dung\// : /\/ung-vien\//);
  await expect(page.getByText(/chưa được xác minh/)).toBeVisible();
  await page.goto(await waitForMailLink(email, '/xac-minh-email'));
  await expect(page.getByText('Xác minh email thành công')).toBeVisible();
  return email;
}
