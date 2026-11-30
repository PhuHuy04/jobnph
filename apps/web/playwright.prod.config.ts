import { defineConfig, devices } from '@playwright/test';

/**
 * Kiểm tra WEB THẬT sau mỗi lần deploy (GitHub Actions, job "verify") — và chạy trước trên cụm production
 * dựng thử trong CI (job "smoke", BASE_URL=https://localhost) để bắt lỗi (vd vi phạm CSP) TRƯỚC khi lên thật.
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
    // Chạy thử trên CI (deploy-local.sh, chứng chỉ tự ký của Caddy): IGNORE_HTTPS_ERRORS=1
    ignoreHTTPSErrors: process.env.IGNORE_HTTPS_ERRORS === '1',
    // Staging cần tên + mật khẩu để xem trang (basic auth). Chỉ gửi khi server yêu cầu (401 kèm thử thách),
    // nên request API (đã có JWT riêng, không bị basic auth) không bị ảnh hưởng.
    ...(process.env.BASIC_AUTH_USER
      ? { httpCredentials: { username: process.env.BASIC_AUTH_USER, password: process.env.BASIC_AUTH_PASSWORD ?? '' } }
      : {}),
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
