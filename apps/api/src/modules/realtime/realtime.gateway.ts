import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { type OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { UserStatus } from '../../common/enums.js';
import { UsersService } from '../users/users.service.js';
import type { Notification } from '../notifications/entities/notification.entity.js';

export const userRoom = (userId: number) => `user:${userId}`;
export const sessionRoom = (sid: string) => `session:${sid}`;
const INVALID = { message: 'Phiên đăng nhập không hợp lệ' };

/**
 * Cổng Socket.IO (path mặc định /socket.io).
 * - Lúc kết nối: client gửi access token trong `auth.token` → kiểm tra chữ ký/hạn + user còn ACTIVE.
 * - Hợp lệ: vào phòng `user:{id}` rồi nhận 'ready'. Không hợp lệ: nhận 'error' và bị ngắt.
 * - Server chỉ ĐẨY (emit) — client không gửi lệnh gì lên, nên không có @SubscribeMessage.
 * CORS: frontend chạy cùng domain qua proxy (Vite dev/preview, Nginx ở production) nên không cần mở CORS.
 */
@WebSocketGateway()
export class RealtimeGateway implements OnGatewayConnection {
  @WebSocketServer() server!: Server;
  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly users: UsersService,
  ) {}

  async handleConnection(socket: Socket): Promise<void> {
    const auth = await this.authenticate(socket.handshake.auth?.token);
    if (!auth) {
      socket.emit('error', INVALID);
      socket.disconnect(true);
      return;
    }
    socket.data.userId = auth.userId;
    await socket.join(auth.sid ? [userRoom(auth.userId), sessionRoom(auth.sid)] : userRoom(auth.userId));
    // Kết nối chỉ sống tới khi access token hết hạn → client phải kết nối lại bằng token mới
    // (cần refresh token còn sống). Phiên đã đăng xuất/bị thu hồi vì vậy không nghe lén được mãi.
    const ttl = auth.exp * 1000 - Date.now();
    const timer = setTimeout(() => socket.disconnect(true), Math.max(0, ttl));
    socket.once('disconnect', () => clearTimeout(timer));
    // Khóa tài khoản đúng lúc đang bắt tay: kiểm tra lại sau khi vào phòng.
    const user = await this.users.findById(auth.userId);
    if (!user || user.status !== UserStatus.ACTIVE) {
      socket.disconnect(true);
      return;
    }
    socket.emit('ready');
  }

  private async authenticate(token: unknown): Promise<{ userId: number; sid?: string; exp: number } | null> {
    if (typeof token !== 'string' || !token) return null;
    try {
      const { sub, sid, exp } = await this.jwt.verifyAsync<{ sub: number; sid?: string; exp: number }>(token);
      const user = await this.users.findById(sub);
      return user && user.status === UserStatus.ACTIVE ? { userId: user.id, sid, exp } : null;
    } catch {
      return null;
    }
  }

  emitToUser(userId: number, event: 'notification', payload: Notification): void {
    // server chưa sẵn sàng (vd. lệnh CLI/seed không mở HTTP) → bỏ qua, thông báo vẫn nằm trong DB.
    this.server?.to(userRoom(userId)).emit(event, payload);
  }

  /** Ngắt kết nối của 1 phiên (đăng xuất ở thiết bị đó). */
  disconnectSession(sid: string): void {
    this.server?.in(sessionRoom(sid)).disconnectSockets(true);
  }

  /** Ngắt mọi kết nối của user (bị khóa, đổi mật khẩu, phát hiện token bị đánh cắp). */
  disconnectUser(userId: number): void {
    if (!this.server) return;
    this.server.in(userRoom(userId)).disconnectSockets(true);
    this.logger.debug(`Đã ngắt socket của user ${userId}`);
  }
}
