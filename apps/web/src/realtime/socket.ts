import { io } from 'socket.io-client';

// Listener của Socket.IO nhận tham số tùy sự kiện → kiểu tham số không biết trước.
// oxlint-disable-next-line no-explicit-any
type Listener = (...args: any[]) => void;

/** Phần nhỏ của Socket mà app dùng — để test tiêm socket giả. */
export type RealtimeSocket = {
  connected: boolean;
  on(event: string, fn: Listener): unknown;
  off(event: string, fn: Listener): unknown;
  connect(): unknown;
  disconnect(): unknown;
};

export type SocketFactory = (getToken: () => string | null) => RealtimeSocket;

/**
 * Socket.IO tới cùng origin (Vite/Nginx chuyển tiếp /socket.io sang API).
 * `auth` là HÀM → mỗi lần kết nối/kết nối lại đều lấy access token MỚI NHẤT trong store.
 */
export const createSocket: SocketFactory = (getToken) =>
  io({ path: '/socket.io', autoConnect: false, auth: (cb) => cb({ token: getToken() }) });
