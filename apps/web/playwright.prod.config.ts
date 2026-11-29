import { defineConfig, devices } from '@playwright/test';

/**
 * Kiểm tra WEB THẬT sau mỗi lần deploy (GitHub Actions, job "verify").
 * Không dựng server nào: chạy thẳng vào BASE_URL (mặc định https://jobnph.click).
 * Chỉ đọc + đăng nhập bằng tài khoản demo → không tạo dữ liệu rác trên production.
 */
export default defineConfig({
  testDir: './e2e-prod',
  fullyParallel: false,
  workers: 1,
  retries: 1, // mạng thật có thể chập chờn
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  use: {
    baseURL: process.env.BASE_URL ?? 'https://jobnph.click',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Máy không tải được Chromium của Playwright thì dùng Chrome có sẵn (vd /usr/bin/google-chrome)
        ...(process.env.PW_EXECUTABLE_PATH ? { launchOptions: { executablePath: process.env.PW_EXECUTABLE_PATH } } : {}),
      },
    },
  ],
});
