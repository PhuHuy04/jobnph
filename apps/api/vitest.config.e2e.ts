import { defineConfig } from 'vitest/config';

// Biến môi trường cho e2e. Gán vào process.env để cả globalSetup (chạy migration) cũng thấy.
const testEnv: Record<string, string> = {
  NODE_ENV: 'test',
  DATABASE_URL:
    process.env.DATABASE_URL_TEST ?? 'postgres://jobnph:jobnph@localhost:5433/jobnph_test',
  JWT_ACCESS_SECRET: 'test-access-secret-0123456789',
  JWT_REFRESH_SECRET: 'test-refresh-secret-0123456789',
  UPLOAD_DIR: './data/test-uploads',
  APP_URL: 'http://localhost:5173',
};
Object.assign(process.env, testEnv);

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    globalSetup: ['./test/global-setup.ts'],
    fileParallelism: false, // các file e2e dùng chung 1 DB test → chạy tuần tự
    testTimeout: 30000,
    hookTimeout: 60000,
    env: testEnv,
    // Coverage tính trên logic nghiệp vụ (service + máy trạng thái), đo khi chạy e2e
    coverage: {
      provider: 'v8',
      include: ['src/modules/**/*.service.ts', 'src/modules/**/*.machine.ts'],
      reporter: ['text-summary', 'html', 'json-summary'],
      reportsDirectory: './coverage',
      thresholds: { lines: 80 },
    },
  },
});
