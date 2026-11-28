import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';

/** Contract test: gọi API THẬT (đang chạy, có dữ liệu demo) và kiểm response bằng chính Zod schema của FE. */
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'node', include: ['contract/**/*.test.ts'], testTimeout: 20_000, fileParallelism: false },
});
