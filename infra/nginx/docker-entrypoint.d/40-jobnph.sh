#!/bin/sh
# Chạy trước khi Nginx khởi động (image nginx tự chạy mọi file trong /docker-entrypoint.d/).
# - Đã có chứng chỉ cho $DOMAIN  → cấu hình HTTPS đầy đủ.
# - Chưa có (lần deploy đầu)     → cấu hình chỉ HTTP để Let's Encrypt kiểm tra tên miền.
# Sau đó chạy nền: cứ 6 giờ tạo lại cấu hình theo trạng thái chứng chỉ rồi reload,
# để nhận chứng chỉ vừa gia hạn (certbot renew) hoặc tự chuyển từ HTTP sang HTTPS.
set -eu

: "${DOMAIN:?Thiếu biến DOMAIN}"
: "${API_UPSTREAM:=api:3000}"
export DOMAIN API_UPSTREAM

TEMPLATES=/etc/nginx/jobnph-templates
OUT=/etc/nginx/conf.d/default.conf

render() {
  if [ -s "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ] && [ -s "/etc/letsencrypt/live/$DOMAIN/privkey.pem" ]; then
    mode=https
  else
    mode=http
  fi
  # Chỉ thay 2 biến của ta; các biến của Nginx ($host, $uri...) giữ nguyên.
  # shellcheck disable=SC2016
  envsubst '${DOMAIN} ${API_UPSTREAM}' < "$TEMPLATES/$mode.conf.template" > "$OUT.tmp"
  mv "$OUT.tmp" "$OUT"
  echo "jobnph: cấu hình Nginx chế độ $mode cho $DOMAIN"
}

render

if [ "${JOBNPH_RELOAD_LOOP:-1}" = "1" ]; then
  (
    while sleep "${JOBNPH_RELOAD_INTERVAL:-6h}"; do
      render && nginx -t -q && nginx -s reload
    done
  ) &
fi
