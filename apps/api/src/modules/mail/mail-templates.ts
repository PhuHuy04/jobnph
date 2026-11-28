/** Khung HTML chung cho mọi email của JobNPH. */
export function layout(title: string, body: string): string {
  return `<!doctype html><html lang="vi"><body style="margin:0;background:#f4f6fb;font-family:Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:8px;overflow:hidden">
<tr><td style="background:#1e3a8a;color:#fff;padding:16px 24px;font-size:20px;font-weight:bold">JobNPH</td></tr>
<tr><td style="padding:24px;color:#1f2937;font-size:15px;line-height:1.6">
<h2 style="margin-top:0;color:#1e3a8a">${title}</h2>${body}</td></tr>
<tr><td style="padding:16px 24px;color:#6b7280;font-size:12px;border-top:1px solid #e5e7eb">
JobNPH — dự án học tập, lấy cảm hứng từ TopCV. Nếu bạn không thực hiện thao tác này, hãy bỏ qua email.
</td></tr></table></td></tr></table></body></html>`;
}

const button = (href: string, text: string) =>
  `<p><a href="${href}" style="display:inline-block;background:#f97316;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:bold">${text}</a></p>
<p style="font-size:13px;color:#6b7280">Hoặc mở liên kết: <a href="${href}">${href}</a></p>`;

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const verifyEmailMail = (name: string, link: string) => ({
  subject: 'Xác minh email tài khoản JobNPH',
  html: layout(
    'Xác minh email của bạn',
    `<p>Chào ${esc(name)},</p><p>Cảm ơn bạn đã đăng ký JobNPH. Bấm nút dưới đây để xác minh email (hiệu lực 24 giờ).</p>${button(link, 'Xác minh email')}`,
  ),
});

export const resetPasswordMail = (name: string, link: string) => ({
  subject: 'Đặt lại mật khẩu JobNPH',
  html: layout(
    'Đặt lại mật khẩu',
    `<p>Chào ${esc(name)},</p><p>Bạn vừa yêu cầu đặt lại mật khẩu. Liên kết có hiệu lực 30 phút.</p>${button(link, 'Đặt lại mật khẩu')}`,
  ),
});

export const simpleMail = (subject: string, title: string, paragraphs: string[], link?: { href: string; text: string }) => ({
  subject,
  html: layout(title, paragraphs.map((p) => `<p>${esc(p)}</p>`).join('') + (link ? button(link.href, link.text) : '')),
});
