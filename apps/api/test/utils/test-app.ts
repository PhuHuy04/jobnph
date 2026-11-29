import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';

/** Dựng app y hệt production (cùng pipe, filter, prefix) để test e2e. */
export async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = configureApp(moduleRef.createNestApplication({ logger: ['error'] }));
  await app.init();
  return app;
}

/** App thật lắng nghe 1 cổng ngẫu nhiên (cần cho test Socket.IO). Trả về URL gốc http://127.0.0.1:<port>. */
export async function createListeningApp(): Promise<{ app: INestApplication; url: string }> {
  const app = await createTestApp();
  await app.listen(0, '127.0.0.1');
  const addr = app.getHttpServer().address() as { port: number };
  return { app, url: `http://127.0.0.1:${addr.port}` };
}
