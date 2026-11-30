import { describe, expect, it, vi } from 'vitest';
import nodemailer from 'nodemailer';
import { ConfigService } from '@nestjs/config';
import { MailService } from './mail.service.js';

function make(nodeEnv = 'production', extra: Record<string, unknown> = {}) {
  const sendMail = vi.fn().mockResolvedValue({});
  vi.spyOn(nodemailer, 'createTransport').mockReturnValue({ sendMail } as never);
  const config = new ConfigService({
    NODE_ENV: nodeEnv,
    SMTP_HOST: 'smtp.example.com',
    SMTP_PORT: 465,
    MAIL_FROM: 'JobNPH <sender@example.com>',
    ...extra,
  });
  return { svc: new MailService(config), sendMail };
}

describe('MailService (không phải môi trường test)', () => {
  it('MAIL_DISABLED=true (staging) → không tạo kết nối SMTP, không gửi, không giữ mail trong bộ nhớ', async () => {
    const { svc, sendMail } = make('production', { MAIL_DISABLED: true });
    await svc.send({ to: 'someone@example.com', subject: 'Xác minh email', html: 'h' });
    expect(sendMail).not.toHaveBeenCalled();
    expect(svc.outbox).toHaveLength(0);
  });

  it('development (Mailpit / SMTP giả của E2E) → địa chỉ .local VẪN gửi để bắt được mail', async () => {
    const { svc, sendMail } = make('development');
    await svc.send({ to: 'uv2@jobnph.local', subject: 's', html: 'h' });
    expect(sendMail).toHaveBeenCalled();
  });

  it.each(['uv1@jobnph.local', 'ntd2@JOBNPH.LOCAL', 'a@b.test'])(
    'production: người nhận %s (địa chỉ demo) → không gọi sendMail, vẫn ghi outbox',
    async (to) => {
      const { svc, sendMail } = make();
      await svc.send({ to, subject: 's', html: 'h' });
      expect(sendMail).not.toHaveBeenCalled();
      expect(svc.outbox).toHaveLength(1);
    },
  );

  it('người nhận thật → gọi sendMail với from = MAIL_FROM', async () => {
    const { svc, sendMail } = make();
    await svc.send({ to: 'someone@example.com', subject: 's', html: 'h' });
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ from: 'JobNPH <sender@example.com>', to: 'someone@example.com' }),
    );
  });

  it('địa chỉ chỉ chứa ".local" ở giữa (không phải đuôi) → vẫn gửi', async () => {
    const { svc, sendMail } = make();
    await svc.send({ to: 'x@local.example.com', subject: 's', html: 'h' });
    expect(sendMail).toHaveBeenCalled();
  });
});
