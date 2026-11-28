import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcrypt';
import { DataSource, IsNull, MoreThan, Repository } from 'typeorm';
import { EmailTokenType, UserRole, UserStatus } from '../../common/enums.js';
import { bcryptRounds, randomToken, sha256 } from '../../common/utils/hash.js';
import { resetPasswordMail, verifyEmailMail } from '../mail/mail-templates.js';
import { MailService } from '../mail/mail.service.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { RegisterDto } from './dto/auth.dto.js';
import { EmailToken } from './entities/email-token.entity.js';
import { LoginAttemptsService } from './login-attempts.service.js';
import { ConcurrentRefreshError, InvalidRefreshTokenError, ReuseDetectedError, TokenService } from './token.service.js';
import { RateLimiter } from '../../common/utils/rate-limiter.js';

/** Mã lỗi khi 2 request refresh cùng lúc (frontend dựa vào mã này để thử lại). */
export const REFRESH_CONFLICT_CODE = 'CONCURRENT_REFRESH';

const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 30 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

type Meta = { ip: string; userAgent?: string };

/** Hook để module khác (vd hồ sơ ứng viên) tạo dữ liệu đi kèm trong CÙNG transaction đăng ký. */
export type AfterRegisterHook = (
  manager: import('typeorm').EntityManager,
  user: User,
  dto: RegisterDto,
) => Promise<void>;

@Injectable()
export class AuthService {
  private readonly lastResend = new Map<number, number>();
  /** Chống "dội bom" email: tối đa 3 mail đặt lại mật khẩu / 15 phút / email, 10 / 15 phút / IP. */
  private readonly forgotByEmail = new RateLimiter(3, 15 * 60_000, 'Bạn đã yêu cầu quá nhiều lần, vui lòng thử lại sau 15 phút');
  private readonly forgotByIp = new RateLimiter(10, 15 * 60_000, 'Bạn đã yêu cầu quá nhiều lần, vui lòng thử lại sau 15 phút');
  /** Gửi lại mail xác minh: ngoài giới hạn 1 lần/phút, tối đa 5 lần/giờ. */
  private readonly resendHourly = new RateLimiter(5, 60 * 60_000, 'Bạn đã gửi lại quá nhiều lần, vui lòng thử lại sau 1 giờ');
  private readonly afterRegisterHooks: AfterRegisterHook[] = [];

  constructor(
    private readonly ds: DataSource,
    private readonly users: UsersService,
    private readonly tokens: TokenService,
    private readonly jwt: JwtService,
    private readonly mail: MailService,
    private readonly attempts: LoginAttemptsService,
    private readonly config: ConfigService,
    @InjectRepository(EmailToken) private readonly emailTokens: Repository<EmailToken>,
  ) {}

  onAfterRegister(hook: AfterRegisterHook) {
    this.afterRegisterHooks.push(hook);
  }

  /** Thông tin user trả về cho client (không bao giờ có hash mật khẩu). */
  toPublic(u: User) {
    return {
      id: u.id,
      email: u.email,
      role: u.role,
      fullName: u.fullName,
      emailVerified: u.emailVerifiedAt != null,
    };
  }

  async register(dto: RegisterDto) {
    if (await this.users.findByEmail(dto.email)) {
      throw new HttpException('Email đã được sử dụng', HttpStatus.CONFLICT);
    }
    const passwordHash = await bcrypt.hash(dto.password, bcryptRounds());
    const user = await this.ds.transaction(async (m) => {
      const u = await m.save(
        m.create(User, {
          email: dto.email,
          passwordHash,
          fullName: dto.fullName,
          role: dto.role,
          status: UserStatus.ACTIVE,
        }),
      );
      for (const hook of this.afterRegisterHooks) await hook(m, u, dto);
      return u;
    });
    await this.sendVerification(user);
    return { id: user.id, email: user.email, role: user.role };
  }

  async login(email: string, password: string, meta: Meta) {
    this.attempts.assertAllowed(meta.ip, email);
    const user = await this.users.findByEmailWithPassword(email);
    const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!user || !ok) {
      this.attempts.recordFailure(meta.ip, email);
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
    }
    if (user.status === UserStatus.LOCKED) throw new ForbiddenException('Tài khoản đã bị khóa');

    this.attempts.reset(meta.ip, email);
    user.lastLoginAt = new Date();
    await this.ds.getRepository(User).update(user.id, { lastLoginAt: user.lastLoginAt });
    const refresh = await this.tokens.issue(user.id, meta);
    return {
      accessToken: await this.signAccess(user),
      refreshToken: refresh.token,
      user: this.toPublic(user),
    };
  }

  async refresh(token: string | undefined, meta: Meta) {
    if (!token) throw new UnauthorizedException('Phiên đăng nhập đã hết hạn');
    try {
      const next = await this.tokens.rotate(token, meta);
      const user = await this.users.findById(next.userId);
      if (!user || user.status !== UserStatus.ACTIVE) {
        await this.tokens.revokeAllForUser(next.userId);
        throw new UnauthorizedException('Tài khoản không khả dụng');
      }
      return {
        accessToken: await this.signAccess(user),
        refreshToken: next.token,
        user: this.toPublic(user),
      };
    } catch (e) {
      if (e instanceof ConcurrentRefreshError) {
        // Gửi trùng do nhiều tab/StrictMode cùng làm mới: request kia đã nhận cookie mới.
        // Trả 409 để frontend thử lại sau giây lát, KHÔNG phải đăng xuất.
        throw new ConflictException({ message: 'Phiên đang được làm mới, vui lòng thử lại', code: REFRESH_CONFLICT_CODE });
      }
      if (e instanceof InvalidRefreshTokenError || e instanceof ReuseDetectedError) {
        throw new UnauthorizedException('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
      }
      throw e;
    }
  }

  async logout(token: string | undefined) {
    if (token) await this.tokens.revoke(token);
  }

  async me(userId: number) {
    const u = await this.users.findById(userId);
    if (!u) throw new UnauthorizedException('Tài khoản không khả dụng');
    return this.toPublic(u);
  }

  async verifyEmail(token: string) {
    const row = await this.consumeEmailToken(token, EmailTokenType.VERIFY);
    await this.ds.getRepository(User).update(row.userId, { emailVerifiedAt: new Date() });
    return { message: 'Xác minh email thành công' };
  }

  async resendVerification(userId: number) {
    const last = this.lastResend.get(userId) ?? 0;
    if (Date.now() - last < RESEND_COOLDOWN_MS) {
      throw new HttpException('Vui lòng đợi 1 phút trước khi gửi lại', HttpStatus.TOO_MANY_REQUESTS);
    }
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedException('Tài khoản không khả dụng');
    if (user.emailVerifiedAt) throw new BadRequestException('Email đã được xác minh');
    this.resendHourly.consume(String(userId));
    this.lastResend.set(userId, Date.now());
    await this.sendVerification(user);
  }

  /** Luôn "thành công" kể cả email không tồn tại → không lộ email nào đã đăng ký. */
  async forgotPassword(email: string, ip = 'unknown') {
    // Giới hạn áp dụng cả với email không tồn tại → kết quả giống hệt nhau, không lộ email nào đã đăng ký
    this.forgotByIp.consume(ip);
    this.forgotByEmail.consume(email.toLowerCase());
    const user = await this.users.findByEmail(email);
    if (!user || user.status !== UserStatus.ACTIVE) return;
    const token = await this.createEmailToken(user.id, EmailTokenType.RESET, RESET_TTL_MS);
    const link = `${this.config.get('APP_URL')}/dat-lai-mat-khau?token=${token}`;
    await this.mail.send({ to: user.email, ...resetPasswordMail(user.fullName, link) });
  }

  async resetPassword(token: string, newPassword: string) {
    const row = await this.consumeEmailToken(token, EmailTokenType.RESET);
    const passwordHash = await bcrypt.hash(newPassword, bcryptRounds());
    await this.ds.getRepository(User).update(row.userId, { passwordHash });
    await this.tokens.revokeAllForUser(row.userId); // đăng xuất mọi thiết bị
  }

  private signAccess(user: User) {
    return this.jwt.signAsync({ sub: user.id, role: user.role });
  }

  private async sendVerification(user: User) {
    const token = await this.createEmailToken(user.id, EmailTokenType.VERIFY, VERIFY_TTL_MS);
    const link = `${this.config.get('APP_URL')}/xac-minh-email?token=${token}`;
    await this.mail.send({ to: user.email, ...verifyEmailMail(user.fullName, link) });
  }

  private async createEmailToken(userId: number, type: EmailTokenType, ttl: number) {
    const token = randomToken(32);
    await this.emailTokens.save(
      this.emailTokens.create({
        userId,
        type,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + ttl),
      }),
    );
    return token;
  }

  /** Đánh dấu token đã dùng một cách nguyên tử (UPDATE ... RETURNING) → không dùng 2 lần được. */
  private async consumeEmailToken(token: string, type: EmailTokenType): Promise<EmailToken> {
    const res = await this.emailTokens
      .createQueryBuilder()
      .update()
      .set({ usedAt: () => 'now()' })
      .where({ tokenHash: sha256(token), type, usedAt: IsNull(), expiresAt: MoreThan(new Date()) })
      .returning(['id', 'userId'])
      .execute();
    const row = res.raw[0] as { id: number; user_id: number } | undefined;
    if (!row) throw new BadRequestException('Liên kết không hợp lệ hoặc đã hết hạn');
    return Object.assign(new EmailToken(), { id: row.id, userId: row.user_id });
  }

  /** Dùng ở seed/test: role hợp lệ để đăng ký công khai. */
  static readonly PUBLIC_ROLES = [UserRole.CANDIDATE, UserRole.EMPLOYER];
}
