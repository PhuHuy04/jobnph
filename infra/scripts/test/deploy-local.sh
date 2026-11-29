#!/usr/bin/env bash
# Kiểm thử deploy.sh trên runner CI (không SSH, không chứng chỉ thật).
# Dựng cả cụm production từ image vừa build vào một thư mục tạm, rồi kiểm tra:
#   1) deploy.sh lần 1 chạy xong          5) deploy lần 2: .env và dữ liệu giữ nguyên
#   2) health + trang React qua Nginx      6) admin không đăng nhập được bằng Demo@123
#   3) Socket.IO qua Nginx (polling + WS)  7) log không chứa bí mật
#   4) dữ liệu demo đã seed               8) chế độ HTTPS (chứng chỉ tự ký): health, 301, www→gốc
# Dùng: API_IMAGE=... WEB_IMAGE=... infra/scripts/test/deploy-local.sh
# shellcheck disable=SC2016  # các lệnh sh -c '...' cố ý để biến mở rộng bên trong
set -euo pipefail

REPO=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)
: "${API_IMAGE:?}" "${WEB_IMAGE:?}"
APP_DIR=$(mktemp -d)
export APP_DIR API_IMAGE WEB_IMAGE
# PULL_POLICY=missing: image vừa build chỉ có trên runner (PR không đẩy lên GHCR).
export DOMAIN=localhost SKIP_CERT=1 SKIP_SYSTEM=1 PULL_POLICY=missing
export SMTP_USER=ci@example.com SMTP_PASS='ci smtp secret value'
cp -r "$REPO/infra" "$APP_DIR/"
# shellcheck source=/dev/null
. "$APP_DIR/infra/scripts/lib.sh"

fails=0
pass() { printf '  ✓ %s\n' "$*"; }
failed_names=()
fail() { printf '  ✗ %s\n' "$*"; fails=$((fails + 1)); failed_names+=("$*"); }
check() { local name=$1; shift; if "$@"; then pass "$name"; else fail "$name"; fi; }
cleanup() { dc down -v --remove-orphans >/dev/null 2>&1 || true; }
trap cleanup EXIT

users_count() { dc exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "select count(*) from users"'; }
login_status() {
  curl -s -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' \
    -d "{\"email\":\"admin@jobnph.local\",\"password\":\"$1\"}" http://localhost/api/v1/auth/login
}

echo "== 1. deploy.sh lần 1 (VM trống) =="
if "$APP_DIR/infra/scripts/deploy.sh" > "$APP_DIR/deploy1.log" 2>&1; then
  pass "deploy.sh lần 1 exit 0"
else
  cat "$APP_DIR/deploy1.log"; fail "deploy.sh lần 1 lỗi"; exit 1
fi
tail -5 "$APP_DIR/deploy1.log"

echo "== 2. Health + SPA qua Nginx =="
check "health ok" sh -c 'curl -fsS http://localhost/api/v1/health | grep -q "\"status\":\"ok\""'
check "SPA trả index.html cho đường dẫn bất kỳ" sh -c 'curl -fsS http://localhost/viec-lam/abc | grep -q "<div id=\"root\">"'
check "Swagger /docs" sh -c '[ "$(curl -s -o /dev/null -w "%{http_code}" -L http://localhost/docs)" = 200 ]'

echo "== 3. Socket.IO qua Nginx =="
check "polling bắt tay" sh -c 'curl -fsS "http://localhost/socket.io/?EIO=4&transport=polling" | grep -q "^0{\"sid\""'
check "nâng cấp WebSocket (101)" sh -c 'timeout 3 curl -s -i -N -H "Connection: Upgrade" -H "Upgrade: websocket" -H "Sec-WebSocket-Version: 13" -H "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==" "http://localhost/socket.io/?EIO=4&transport=websocket" | head -1 | grep -q " 101 "'

echo "== 4. Dữ liệu demo =="
total=$(curl -fsS 'http://localhost/api/v1/jobs?limit=1' | sed -n 's/.*"total":\([0-9]*\).*/\1/p')
check "có tin tuyển dụng demo (total=$total > 100)" test "${total:-0}" -gt 100

echo "== 5. Deploy lần 2 giữ nguyên dữ liệu =="
env_before=$(grep -vE '^(API_IMAGE|WEB_IMAGE)=' "$ENV_FILE" | md5sum)
users_before=$(users_count)
if "$APP_DIR/infra/scripts/deploy.sh" > "$APP_DIR/deploy2.log" 2>&1; then pass "deploy.sh lần 2 exit 0"; else cat "$APP_DIR/deploy2.log"; fail "deploy.sh lần 2 lỗi"; fi
check ".env giữ nguyên" test "$env_before" = "$(grep -vE '^(API_IMAGE|WEB_IMAGE)=' "$ENV_FILE" | md5sum)"
check "số user giữ nguyên ($users_before)" test "$users_before" = "$(users_count)"
check "lần 2 không seed lại" grep -q "bỏ qua" "$APP_DIR/deploy2.log"
check "health vẫn ok" sh -c 'curl -fsS http://localhost/api/v1/health | grep -q ok'

echo "== 6. Mật khẩu admin =="
check "admin + Demo@123 → 401" test "$(login_status 'Demo@123')" = 401
check "admin + mật khẩu trong ADMIN_PASSWORD.txt → 200/201" sh -c "case $(login_status "$(cat "$APP_DIR/ADMIN_PASSWORD.txt")") in 200|201) exit 0;; *) exit 1;; esac"
check "ADMIN_PASSWORD.txt và .env quyền 600" test "$(stat -c %a "$APP_DIR/ADMIN_PASSWORD.txt")$(stat -c %a "$ENV_FILE")" = 600600

echo "== 7. Log không lộ bí mật =="
leak=0
for key in POSTGRES_PASSWORD JWT_ACCESS_SECRET JWT_REFRESH_SECRET ADMIN_PASSWORD SMTP_PASS; do
  val=$(get_env "$key")
  if [ -n "$val" ] && grep -qF "$val" "$APP_DIR/deploy1.log" "$APP_DIR/deploy2.log"; then echo "    lộ $key"; leak=1; fi
done
check "không có giá trị bí mật trong log" test "$leak" = 0
check "SMTP_PASS đã bỏ dấu cách" test "$(get_env SMTP_PASS)" = "cismtpsecretvalue"

echo "== 8. Chế độ HTTPS (chứng chỉ tự ký) =="
cert=$(mktemp -d)
openssl req -x509 -nodes -newkey rsa:2048 -days 1 -subj "/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,DNS:www.localhost" \
  -keyout "$cert/privkey.pem" -out "$cert/fullchain.pem" 2>/dev/null
dc exec -T web mkdir -p /etc/letsencrypt/live/localhost
dc cp "$cert/fullchain.pem" web:/etc/letsencrypt/live/localhost/fullchain.pem
dc cp "$cert/privkey.pem" web:/etc/letsencrypt/live/localhost/privkey.pem
dc restart web >/dev/null
dc exec -T web nginx -t -q
for _ in $(seq 1 30); do curl -sk https://localhost/nginx-health >/dev/null 2>&1 && break; sleep 1; done
check "HTTPS health" sh -c 'curl -fsSk https://localhost/api/v1/health | grep -q "\"status\":\"ok\""'
check "HTTP → 301 https" sh -c 'curl -sI http://localhost/viec-lam | grep -qi "^location: https://localhost/viec-lam"'
check "www → 301 tên miền gốc" sh -c 'curl -skI --resolve www.localhost:443:127.0.0.1 https://www.localhost/ | grep -qi "^location: https://localhost/"'
check "HSTS có mặt" sh -c 'curl -skI https://localhost/ | grep -qi strict-transport-security'
check "HTTP/2" sh -c '[ "$(curl -sk -o /dev/null -w "%{http_version}" https://localhost/)" = 2 ]'
check "WebSocket qua HTTPS (101)" sh -c 'timeout 3 curl -sk --http1.1 -i -N -H "Connection: Upgrade" -H "Upgrade: websocket" -H "Sec-WebSocket-Version: 13" -H "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==" "https://localhost/socket.io/?EIO=4&transport=websocket" | head -1 | grep -q " 101 "'
check "healthcheck web vẫn ok qua HTTP" sh -c 'curl -fsS http://localhost/nginx-health | grep -q ok'

echo "== 9. certbot gọi được trực tiếp (đúng cách deploy.sh xin chứng chỉ) =="
# lib.sh dùng cú pháp bash (mảng) → nạp bằng bash; timeout không gọi được hàm shell nên bọc trong bash -c.
certbot_ok() { timeout 60 bash -c '. "$1"; certbot_run --version' _ "$APP_DIR/infra/scripts/lib.sh" 2>&1 | grep -qi certbot; }
check "certbot_run --version trả lời trong 60 giây" certbot_ok

echo "== 10. Log khi lỗi chỉ lưu trên VM, không in ra (bình luận commit là công khai) =="
dc exec -T api sh -c 'echo "MARKER-user@example.com tu log container" > /proc/1/fd/1'
debug_out=$(dump_debug 2>&1 || true)
check "stdout không chứa log container" sh -c "! printf '%s' \"\$1\" | grep -q MARKER-user" _ "$debug_out"
check "log đầy đủ nằm trong deploy-debug.log (quyền 600)" sh -c "grep -q MARKER-user '$APP_DIR/deploy-debug.log' && [ \"\$(stat -c %a '$APP_DIR/deploy-debug.log')\" = 600 ]"

echo
docker images --format '{{.Repository}}:{{.Tag}} {{.Size}}' | grep -E 'jobnph-(api|web)' | sort -u || true
if [ "$fails" -gt 0 ]; then
  dc logs --no-color --tail 40 api web | redact
  echo "THẤT BẠI: $fails kiểm tra"
  printf '  ✗ %s\n' "${failed_names[@]}"
  exit 1
fi
echo "TẤT CẢ KIỂM TRA ĐỀU ĐẠT"
