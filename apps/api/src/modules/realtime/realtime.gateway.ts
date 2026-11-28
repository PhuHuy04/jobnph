import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { type OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { UserStatus } from '../../common/enums.js';
import { UsersService } from '../users/users.service.js';
import type { Notification } from '../notifications/entities/notification.entity.js';

export const userRoom = (userId: number) => `user:${userId}`;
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
    const userId = await this.authenticate(socket.handshake.auth?.token);
    if (userId == null) {
      socket.emit('error', INVALID);
      socket.disconnect(true);
      return;
    }
    socket.data.userId = userId;
    await socket.join(userRoom(userId));
    socket.emit('ready');
  }

  private async authenticate(token: unknown): Promise<number | null> {
    if (typeof token !== 'string' || !token) return null;
    try {
      const { sub } = await this.jwt.verifyAsync<{ sub: number }>(token);
      const user = await this.users.findById(sub);
      return user && user.status === UserStatus.ACTIVE ? user.id : null;
    } catch {
      return null;
    }
  }

  emitToUser(userId: number, event: 'notification', payload: Notification): void {
    // server chưa sẵn sàng (vd. lệnh CLI/seed không mở HTTP) → bỏ qua, thông báo vẫn nằm trong DB.
    this.server?.to(userRoom(userId)).emit(event, payload);
  }

  /** Ngắt mọi kết nối của user (bị khóa, đổi mật khẩu, phát hiện token bị đánh cắp). */
  disconnectUser(userId: number): void {
    if (!this.server) return;
    this.server.in(userRoom(userId)).disconnectSockets(true);
    this.logger.debug(`Đã ngắt socket của user ${userId}`);
  }
}
