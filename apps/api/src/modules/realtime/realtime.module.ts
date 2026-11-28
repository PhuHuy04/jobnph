import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { UsersModule } from '../users/users.module.js';
import { NotificationSubscriber } from './notification.subscriber.js';
import { RealtimeGateway } from './realtime.gateway.js';

/** Global để TokenService (auth) gọi được disconnectUser mà không phải import vòng. */
@Global()
@Module({
  imports: [
    UsersModule,
    // Cùng secret với access token; module riêng để không phụ thuộc vòng vào AuthModule.
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({ secret: config.getOrThrow('JWT_ACCESS_SECRET') }),
    }),
  ],
  providers: [RealtimeGateway, NotificationSubscriber],
  exports: [RealtimeGateway],
})
export class RealtimeModule {}
