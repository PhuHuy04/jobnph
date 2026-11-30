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
