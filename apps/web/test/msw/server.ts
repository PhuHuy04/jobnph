import { setupServer } from 'msw/node';

/** Máy chủ giả trong test: chặn request axios ở tầng mạng, trả dữ liệu ta định nghĩa. */
export const server = setupServer();
