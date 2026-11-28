import { io, type Socket } from 'socket.io-client';

/** Kết nối Socket.IO như trình duyệt: gửi access token trong `auth`. */
type TestSocket = Socket & { ready: Promise<void> };

/** Kết nối như trình duyệt. Gắn sẵn promise `ready` NGAY khi tạo để không lỡ sự kiện 'ready' đến sớm. */
export function connectSocket(url: string, token?: string): TestSocket {
  const s = io(url, { path: '/socket.io', auth: token ? { token } : {}, transports: ['websocket'], reconnection: false, forceNew: true }) as TestSocket;
  s.ready = new Promise<void>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('socket chưa sẵn sàng')), 3000);
    s.once('ready', () => (clearTimeout(t), resolve()));
    s.once('error', (e: unknown) => (clearTimeout(t), reject(new Error(JSON.stringify(e)))));
  });
  s.ready.catch(() => undefined); // tránh unhandled rejection với socket cố ý không hợp lệ
  return s;
}

/** Chờ server đã xác thực và cho vào phòng (server gửi 'ready'). */
export const waitReady = (s: TestSocket) => s.ready;

/** Thu các sự kiện `event` nhận được. */
export function collect<T = unknown>(s: Socket, event: string): T[] {
  const got: T[] = [];
  s.on(event, (p: T) => got.push(p));
  return got;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Chờ tới khi điều kiện đúng (thay cho sleep cố định). */
export async function until(cond: () => boolean, timeoutMs = 3000): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (!cond()) {
    if (Date.now() > end) throw new Error('hết thời gian chờ');
    await sleep(20);
  }
}
