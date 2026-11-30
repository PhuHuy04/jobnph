import { defineConfig, devices } from '@playwright/test';
import { E2E } from './e2e/env.mjs';

/**
 * E2E chạy trên trình duyệt thật với 3 tiến trình thật:
 *   1. fake SMTP (bắt email)  2. API NestJS build sẵn (DB jobnph_e2e)  3. web build + vite preview (proxy /api → API)
 * Trước đó `npm run e2e` đã chạy e2e/prepare.mjs để làm mới DB + dữ liệu demo.
 */
const executablePath = process.env.PW_EXECUTABLE_PATH; // vd /usr/bin/google-chrome khi không tải được chromium

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1, // các luồng dùng chung 1 DB
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${E2E.webPort}`,
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    trace: 'retain-on-failure',
    video: process.env.CI ? 'retain-on-failure' : 'off', // quay video cần ffmpeg (có trên CI)
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: /mobile-.*\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        // LANG UTF-8: máy chạy locale "C" khiến Chrome đổi tên file tải về có dấu (CV Kế toán.pdf) thành "download"
        launchOptions: { ...(executablePath ? { executablePath } : {}), env: { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' } },
      },
    },
    {
      // Giao diện điện thoại: Chrome giả lập màn hình cảm ứng 360px (Android nhỏ phổ biến)
      name: 'mobile',
      testMatch: /mobile-.*\.spec\.ts/,
      use: {
        ...devices['Pixel 7'],
        viewport: { width: 360, height: 780 },
        launchOptions: { ...(executablePath ? { executablePath } : {}), env: { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' } },
      },
    },
  ],
  webServer: [
    {
      command: 'node e2e/fake-smtp.mjs',
      port: E2E.smtpPort,
      reuseExistingServer: false,
    },
    {
      command: 'node ../api/dist/main.js',
      url: `http://localhost:${E2E.apiPort}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        NODE_ENV: 'development',
        PORT: String(E2E.apiPort),
        DATABASE_URL: E2E.databaseUrl,
        JWT_ACCESS_SECRET: 'e2e-access-secret-0123456789abcdef',
        JWT_REFRESH_SECRET: 'e2e-refresh-secret-0123456789abcdef',
        APP_URL: `http://localhost:${E2E.webPort}`,
        UPLOAD_DIR: E2E.uploadDir,
        SMTP_HOST: '127.0.0.1',
        SMTP_PORT: String(E2E.smtpPort),
        SMTP_USER: '',
        SMTP_PASS: '',
        // Cả bộ test chạy từ 1 IP, nhanh hơn người thật nhiều lần → nới giới hạn request mỗi IP.
        THROTTLE_LIMIT: '100000',
        THROTTLE_UPLOAD_LIMIT: '100000',
        THROTTLE_SENSITIVE_LIMIT: '100000',
      },
    },
    {
      command: `npx vite build && npx vite preview --port ${E2E.webPort} --strictPort`,
      url: `http://localhost:${E2E.webPort}`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { API_ORIGIN: `http://localhost:${E2E.apiPort}` },
    },
  ],
});
