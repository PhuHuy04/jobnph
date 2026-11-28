import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';

/**
 * Dev/preview: mọi request /api, /uploads và /socket.io (WebSocket, ws: true) được Vite chuyển tiếp sang NestJS.
 * Nhờ vậy trình duyệt thấy FE và API "cùng một nhà" (cùng origin) → cookie refresh token
 * (httpOnly, path /api/v1/auth) hoạt động giống hệt production đứng sau Nginx.
 */
const apiOrigin = process.env.API_ORIGIN ?? 'http://localhost:3000';
const proxy = {
  '/api': { target: apiOrigin, changeOrigin: false },
  '/uploads': { target: apiOrigin, changeOrigin: false },
  '/socket.io': { target: apiOrigin, changeOrigin: false, ws: true },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5173, proxy },
  preview: { port: 4173, proxy },
});
