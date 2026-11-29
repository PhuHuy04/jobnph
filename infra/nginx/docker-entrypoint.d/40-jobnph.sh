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
