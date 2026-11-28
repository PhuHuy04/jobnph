/**
 * Máy chủ email GIẢ cho E2E: API gửi mail thật qua SMTP tới đây; mỗi mail được giải mã (mailparser)
 * và lưu thành 1 file JSON {to, subject, html} để test đọc link xác minh / đặt lại mật khẩu
 * — kiểm thử đúng luồng email như người dùng thật, không cần Gmail hay Mailpit.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { simpleParser } from 'mailparser';
import { SMTPServer } from 'smtp-server';
import { E2E } from './env.mjs';

mkdirSync(E2E.mailDir, { recursive: true });
let seq = 0;
const server = new SMTPServer({
  authOptional: true,
  disabledCommands: ['STARTTLS'],
  logger: false,
  async onData(stream, session, cb) {
    try {
      const mail = await simpleParser(stream);
      const to = session.envelope.rcptTo.map((r) => r.address.toLowerCase());
      writeFileSync(`${E2E.mailDir}/${Date.now()}-${seq++}.json`, JSON.stringify({ to, subject: mail.subject ?? '', html: mail.html || mail.textAsHtml || '' }));
      cb();
    } catch (e) {
      cb(e);
    }
  },
});
server.listen(E2E.smtpPort, '127.0.0.1', () => console.log(`[fake-smtp] nghe cổng ${E2E.smtpPort}`));
