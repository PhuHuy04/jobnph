#!/bin/sh
# Chạy trước khi Nginx khởi động (image nginx tự chạy mọi file trong /docker-entrypoint.d/).
# Điền địa chỉ API vào cấu hình. HTTPS không làm ở đây: cổng vào chung (Caddy, repo nph-server) lo.
set -eu

: "${API_UPSTREAM:=jobnph-api:3000}"
export API_UPSTREAM

# Chỉ thay biến của ta; các biến của Nginx ($host, $uri...) giữ nguyên.
# shellcheck disable=SC2016
envsubst '${API_UPSTREAM}' < /etc/nginx/jobnph-templates/app.conf.template > /etc/nginx/conf.d/default.conf
echo "jobnph: cấu hình Nginx (API: $API_UPSTREAM)"

# Cấu hình lúc chạy cho React (window.__JOBNPH_CONFIG__): DSN theo dõi lỗi, môi trường, phiên bản.
# Chỉ giữ ký tự an toàn của URL → giá trị không thể phá vỡ chuỗi JS (không có dấu nháy, \, <, >).
safe() { printf '%s' "$1" | tr -cd 'A-Za-z0-9:/@._+-'; }
cat > /usr/share/nginx/html/runtime-config.js <<JS
window.__JOBNPH_CONFIG__ = {"sentryDsn":"$(safe "${SENTRY_DSN_WEB:-}")","environment":"$(safe "${SENTRY_ENVIRONMENT:-production}")","version":"$(safe "${APP_VERSION:-}")"};
JS
echo "jobnph: runtime-config.js (theo dõi lỗi: $([ -n "${SENTRY_DSN_WEB:-}" ] && echo bật || echo tắt), phiên bản: ${APP_VERSION:-?})"

# Môi trường staging: bắt buộc đăng nhập (basic auth) để xem trang + chặn công cụ tìm kiếm.
# Production để trống 2 file này (đã có sẵn bản trống trong image).
if [ "${JOBNPH_ENV:-production}" = staging ]; then
  [ -s /etc/nginx/staging.htpasswd ] || { echo "jobnph: staging thiếu /etc/nginx/staging.htpasswd" >&2; exit 1; }
  printf '%s\n' 'auth_basic "JobNPH staging";' 'auth_basic_user_file /etc/nginx/staging.htpasswd;' > /etc/nginx/snippets/env-auth.conf
  printf '%s\n' 'add_header X-Robots-Tag "noindex, nofollow" always;' > /etc/nginx/snippets/env-headers.conf
  echo "jobnph: môi trường STAGING (cần mật khẩu, chặn công cụ tìm kiếm)"
fi

# Giữ file JS/CSS của các bản trước trong volume dùng chung (/usr/share/nginx/html/_archive):
#   - tab mở từ trước khi deploy vẫn tải được trang con (file mang mã băm cũ) thay vì lỗi trắng trang;
#   - trong vài giây thay container, container cũ vẫn phục vụ được file của bản mới và ngược lại.
# File có mã băm trong tên nên không bao giờ trùng nội dung; bản quá 30 ngày được dọn.
ARCHIVE=/usr/share/nginx/html/_archive/assets
if mkdir -p "$ARCHIVE" 2>/dev/null; then
  cp -n /usr/share/nginx/html/assets/* "$ARCHIVE"/ 2>/dev/null || true
  find "$ARCHIVE" -type f -mtime +30 -delete 2>/dev/null || true
  echo "jobnph: lưu trữ asset: $(find "$ARCHIVE" -type f | wc -l) file"
fi
