#!/usr/bin/env bash
# Kiểm thử deploy.sh trên runner CI (không SSH, không chứng chỉ thật).
# Dựng cổng vào chung THẬT (clone repo nph-server) + cả cụm production từ image vừa build vào thư mục
# tạm, rồi kiểm tra (mọi request đi qua Caddy bằng HTTPS, chứng chỉ tự ký của Caddy):
#   0) chưa có cổng vào → deploy dừng, không dựng gì   5) deploy lần 2: .env và dữ liệu giữ nguyên
#   1) deploy.sh lần 1 chạy xong                       6) admin không đăng nhập được bằng Demo@123
#   2) health + trang React qua Caddy → Nginx          7) log không chứa bí mật
#   3) Socket.IO qua Caddy (polling + WS)              8) http→https, www→gốc, HSTS, HTTP/2
#   4) dữ liệu demo đã seed                            9) cô lập: không mở cổng, chỉ web ở mạng edge, IP thật
# Dùng: API_IMAGE=... WEB_IMAGE=... infra/scripts/test/deploy-local.sh
#       (EDGE_REPO / EDGE_REF: lấy cổng vào từ repo/nhánh khác)
# shellcheck disable=SC2016  # các lệnh sh -c '...' cố ý để biến mở rộng bên trong
set -euo pipefail

REPO=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)
: "${API_IMAGE:?}" "${WEB_IMAGE:?}"
APP_DIR=$(mktemp -d)
EDGE_HOME=$(mktemp -d)/nph-server
export APP_DIR API_IMAGE WEB_IMAGE EDGE_HOME
# PULL_POLICY=missing: image vừa build chỉ có trên runner (PR không đẩy lên GHCR).
export DOMAIN=localhost TLS_INTERNAL=1 SKIP_SYSTEM=1 PULL_POLICY=missing
export SMTP_USER=ci@example.com SMTP_PASS='ci smtp secret value'
cp -r "$REPO/infra" "$APP_DIR/"
# shellcheck source=/dev/null
. "$APP_DIR/infra/scripts/lib.sh"

fails=0
pass() { printf '  ✓ %s\n' "$*"; }
failed_names=()
fail() { printf '  ✗ %s\n' "$*"; fails=$((fails + 1)); failed_names+=("$*"); }
check() { local name=$1; shift; if "$@"; then pass "$name"; else fail "$name"; fi; }
ec() { docker compose -p edge -f "$EDGE_HOME/edge/docker-compose.yml" "$@"; }
cleanup() {
  dc down -v --remove-orphans >/dev/null 2>&1 || true
  ec down -v >/dev/null 2>&1 || true
  docker network rm edge >/dev/null 2>&1 || true
}
trap cleanup EXIT

users_count() { dc exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "select count(*) from users"'; }
login_status() {
  curl -s -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' \
    -d "{\"email\":\"admin@jobnph.local\",\"password\":\"$1\"}" -k https://localhost/api/v1/auth/login
}

echo "== 0. Chưa cài cổng vào chung → deploy.sh dừng ngay, không dựng gì =="
if "$APP_DIR/infra/scripts/deploy.sh" > "$APP_DIR/deploy0.log" 2>&1; then
  fail "deploy.sh phải lỗi khi chưa có cổng vào"
else
  pass "deploy.sh exit ≠ 0"
fi
check "báo lỗi kèm lệnh cài cổng vào" grep -q "nph-server" "$APP_DIR/deploy0.log"
check "không container nào của jobnph được tạo" test -z "$(docker ps -aq --filter label=com.docker.compose.project=jobnph)"

echo "== Cài cổng vào chung (repo nph-server) =="
git clone -q --depth 1 ${EDGE_REF:+--branch "$EDGE_REF"} "${EDGE_REPO:-https://github.com/PhuHuy04/nph-server}" "$EDGE_HOME"
git -C "$EDGE_HOME" log -1 --format='  nph-server @ %h %s'
check "install.sh của nph-server chạy được" "$EDGE_HOME/scripts/install.sh"

echo "== 1. deploy.sh lần 1 (VM trống) =="
if "$APP_DIR/infra/scripts/deploy.sh" > "$APP_DIR/deploy1.log" 2>&1; then
  pass "deploy.sh lần 1 exit 0"
else
  cat "$APP_DIR/deploy1.log"; fail "deploy.sh lần 1 lỗi"; exit 1
fi
tail -5 "$APP_DIR/deploy1.log"

echo "== 2. Health + SPA qua Caddy (HTTPS) → Nginx =="
check "health ok" sh -c 'curl -fsSk https://localhost/api/v1/health | grep -q "\"status\":\"ok\""'
check "SPA trả index.html cho đường dẫn bất kỳ" sh -c 'curl -fsSk https://localhost/viec-lam/abc | grep -q "<div id=\"root\">"'
check "Swagger /docs" sh -c '[ "$(curl -s -o /dev/null -w "%{http_code}" -k -L https://localhost/docs)" = 200 ]'

echo "== 3. Socket.IO qua Caddy =="
check "polling bắt tay" sh -c 'curl -fsSk "https://localhost/socket.io/?EIO=4&transport=polling" | grep -q "^0{\"sid\""'
check "nâng cấp WebSocket (101)" sh -c 'timeout 3 curl -sk --http1.1 -i -N -H "Connection: Upgrade" -H "Upgrade: websocket" -H "Sec-WebSocket-Version: 13" -H "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==" "https://localhost/socket.io/?EIO=4&transport=websocket" | head -1 | grep -q " 101 "'

echo "== 4. Dữ liệu demo =="
total=$(curl -fsSk 'https://localhost/api/v1/jobs?limit=1' | sed -n 's/.*"total":\([0-9]*\).*/\1/p')
check "có tin tuyển dụng demo (total=$total > 100)" test "${total:-0}" -gt 100

echo "== 5. Deploy lần 2 giữ nguyên dữ liệu =="
env_before=$(grep -vE '^(API_IMAGE|WEB_IMAGE)=' "$ENV_FILE" | md5sum)
users_before=$(users_count)
if "$APP_DIR/infra/scripts/deploy.sh" > "$APP_DIR/deploy2.log" 2>&1; then pass "deploy.sh lần 2 exit 0"; else cat "$APP_DIR/deploy2.log"; fail "deploy.sh lần 2 lỗi"; fi
check ".env giữ nguyên" test "$env_before" = "$(grep -vE '^(API_IMAGE|WEB_IMAGE)=' "$ENV_FILE" | md5sum)"
check "số user giữ nguyên ($users_before)" test "$users_before" = "$(users_count)"
check "lần 2 không seed lại" grep -q "bỏ qua" "$APP_DIR/deploy2.log"
check "health vẫn ok" sh -c 'curl -fsSk https://localhost/api/v1/health | grep -q ok'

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

echo "== 8. Cổng vào: chuyển hướng, HSTS, HTTP/2 =="
check "site jobnph đã cài vào cổng vào" sh -c '"$1/scripts/site.sh" list | grep -q "^jobnph .*localhost"' _ "$EDGE_HOME"
check "HTTP → https" sh -c 'curl -sI http://localhost/viec-lam | grep -qi "^location: https://localhost/viec-lam"'
check "www → 301 tên miền gốc" sh -c 'curl -skI --resolve www.localhost:443:127.0.0.1 https://www.localhost/ | grep -qi "^location: https://localhost/"'
check "HSTS có mặt" sh -c 'curl -skI https://localhost/ | grep -qi strict-transport-security'
check "HTTP/2" sh -c '[ "$(curl -sk -o /dev/null -w "%{http_version}" https://localhost/)" = 2 ]'
web_health() { dc exec -T web wget -qO- http://127.0.0.1/nginx-health | grep -q ok; }
check "healthcheck web vẫn ok" web_health

echo "== 9. Cô lập: JobNPH không dính tới dự án khác =="
check "không container jobnph nào mở cổng ra máy" test -z "$(docker ps --filter label=com.docker.compose.project=jobnph --format '{{.Ports}}' | grep -E '0\.0\.0\.0:|\[::\]:' || true)"
on_edge=$(docker network inspect edge --format '{{range .Containers}}{{.Name}} {{end}}')
check "mạng edge chỉ có cổng vào + web (có: $on_edge)" sh -c 'for c in $1; do case $c in edge-caddy|jobnph-web-1) ;; *) exit 1;; esac; done' _ "$on_edge"
check "api, postgres không ở mạng edge" sh -c '! printf "%s" "$1" | grep -qE "jobnph-(api|postgres)"' _ "$on_edge"
# IP thật: Nginx phải ghi IP người gọi (qua real_ip), không phải IP của Caddy; header giả bị Caddy bỏ.
caddy_ip=$(docker inspect -f '{{(index .NetworkSettings.Networks "edge").IPAddress}}' edge-caddy)
curl -sk -o /dev/null -H 'X-Forwarded-For: 6.6.6.6' https://localhost/api/v1/health
sleep 1
last_ip=$(dc logs --no-color --no-log-prefix web 2>/dev/null | grep 'GET /api/v1/health' | tail -1 | awk '{print $1}')
check "Nginx thấy IP người gọi ($last_ip), không phải IP Caddy ($caddy_ip)" sh -c '[ -n "$1" ] && [ "$1" != "$2" ]' _ "$last_ip" "$caddy_ip"
check "X-Forwarded-For giả mạo bị bỏ qua" test "$last_ip" != "6.6.6.6"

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
