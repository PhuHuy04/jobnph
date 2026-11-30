import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

export type MailInput = { to: string; subject: string; html: string };

/** Đuôi tên miền không có thật (dữ liệu demo / test) — gửi tới đó chỉ làm Gmail bị trả thư hàng loạt. */
const FAKE_DOMAIN = /\.(local|test)$/i;
export const isFakeRecipient = (to: string) => FAKE_DOMAIN.test(to.trim());

/**
 * Gửi email qua SMTP (dev: Mailpit, prod: Gmail + App Password).
 * Khi NODE_ENV=test: không gửi thật, chỉ ghi vào `outbox` để test kiểm tra.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  readonly outbox: MailInput[] = [];
  private readonly transporter: Transporter | null;
  private readonly from: string;
  /** Chỉ production mới chặn địa chỉ demo; dev/E2E dùng SMTP giả nên vẫn cần nhận mail của uv1@jobnph.local... */
  private readonly skipFake: boolean;
  /** MAIL_DISABLED=true (môi trường staging): không gửi email thật nào, chỉ ghi log người nhận + tiêu đề. */
  private readonly disabled: boolean;

  constructor(config: ConfigService) {
    this.from = config.get('MAIL_FROM', 'JobNPH <no-reply@jobnph.local>');
    this.skipFake = config.get('NODE_ENV') === 'production';
    this.disabled = String(config.get('MAIL_DISABLED') ?? 'false') === 'true';
    if (config.get('NODE_ENV') === 'test' || this.disabled) {
      this.transporter = null;
    } else {
      const port = Number(config.get('SMTP_PORT', 1025));
      const user = config.get<string>('SMTP_USER');
      this.transporter = nodemailer.createTransport({
        host: config.get('SMTP_HOST', 'localhost'),
        port,
        secure: port === 465,
        auth: user ? { user, pass: config.get<string>('SMTP_PASS') } : undefined,
      });
    }
  }

  /** Không bao giờ ném lỗi ra ngoài: lỗi gửi mail không được làm hỏng nghiệp vụ chính. */
  async send(input: MailInput): Promise<void> {
    if (this.disabled) {
      this.logger.log(`Gửi mail đang tắt (MAIL_DISABLED) — bỏ qua mail "${input.subject}"`);
      return;
    }
    if (!this.transporter) {
      this.outbox.push(input);
      return;
    }
    if (this.skipFake && isFakeRecipient(input.to)) {
      this.outbox.push(input);
      this.logger.log(`Bỏ qua mail tới địa chỉ demo ${input.to}`);
      return;
    }
    try {
      await this.transporter.sendMail({ from: this.from, ...input });
    } catch (e) {
      this.logger.error(`Gửi mail tới ${input.to} thất bại: ${(e as Error).message}`);
    }
  }
}
