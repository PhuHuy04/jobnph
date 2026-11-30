#!/usr/bin/env bash
# Kiểm thử deploy.sh trên runner CI (không SSH, không chứng chỉ thật).
# Dựng cổng vào chung THẬT (clone repo nph-server) + cả cụm production từ image vừa build vào thư mục
# tạm, rồi kiểm tra (mọi request đi qua Caddy bằng HTTPS, chứng chỉ tự ký của Caddy):
#   0) chưa có cổng vào → deploy dừng, không dựng gì   5) deploy lần 2: .env và dữ liệu giữ nguyên
#   1) deploy.sh lần 1 chạy xong                       6) admin không đăng nhập được bằng Demo@123
#   2) health + trang React qua Caddy → Nginx          7) log không chứa bí mật
#   3) Socket.IO qua Caddy (polling + WS)              8) http→https, www→gốc, HSTS, HTTP/2
#   4) dữ liệu demo đã seed                            9) cô lập: không mở cổng, chỉ web ở mạng edge, IP thật
#  10) log lỗi chỉ lưu trên VM                         11) phiên bản + cấu hình theo dõi lỗi tới được trình duyệt
#  12) monitor.sh: phát hiện dịch vụ chết → cảnh báo; hồi phục → báo đã ổn; ops.sh chạy được
#   5b) deploy lần 2 KHÔNG gián đoạn: gọi web liên tục trong lúc thay container → không request nào lỗi
#  13) image mới hỏng → deploy dừng, bản cũ vẫn phục vụ không gián đoạn, .env trả về bản cũ
#  15) (SMOKE_E2E=1) Playwright e2e-prod trên cụm vừa dựng: CSP không chặn gì, PDF, WebSocket, 413 JSON
#  16) staging chạy song song production trên cùng máy: tách biệt hoàn toàn, cần mật khẩu xem trang
#      (API thì không), noindex, không www, không gửi mail; production không bị ảnh hưởng
#  14) sao lưu: bản trên VM + kho S3 (mã hóa), kiểm tra khôi phục, sai mật khẩu bị phát hiện,
#      từ chối đẩy bản chưa mã hóa, tải từ kho về + khôi phục thật trả lại đúng dữ liệu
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
# DSN giả (dự án 0): chỉ để kiểm tra giá trị đi được tới trình duyệt; API không bật Sentry trong test.
export SENTRY_DSN_WEB=https://ci-public-key@o0.ingest.sentry.io/0
cp -r "$REPO/infra" "$APP_DIR/"
# shellcheck source=/dev/null
. "$APP_DIR/infra/scripts/lib.sh"

fails=0
pass() { printf '  ✓ %s\n' "$*"; }
failed_names=()
fail() { printf '  ✗ %s\n' "$*"; fails=$((fails + 1)); failed_names+=("$*"); }
check() { local name=$1; shift; if "$@"; then pass "$name"; else fail "$name"; fi; }
# Chờ health (giống deploy.sh): wait_health <url> [tham số curl]
wait_health() { local url=$1; shift; for _ in $(seq 1 60); do curl -fsS --max-time 5 "$@" "$url" 2>/dev/null | grep -q '"status":"ok"' && return 0; sleep 2; done; return 1; }
ec() { docker compose -p edge -f "$EDGE_HOME/edge/docker-compose.yml" "$@"; }
STG_DIR=$(mktemp -d)
sdc() { docker compose -p jobnph-staging -f "$STG_DIR/infra/docker-compose.prod.yml" -f "$STG_DIR/infra/docker-compose.staging.yml" --env-file "$STG_DIR/.env" "$@"; }
cleanup() {
  sdc down -v --remove-orphans >/dev/null 2>&1 || true
  docker rm -f jobnph-s3test >/dev/null 2>&1 || true
  docker network rm jobnph-s3test >/dev/null 2>&1 || true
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

# Gọi web liên tục (5 lần/giây, cả trang React lẫn API) cho tới khi file dừng xuất hiện; ghi mã HTTP.
probe_start() {
  rm -f "$APP_DIR/probe.stop" "$APP_DIR/probe.log"
  (
    while [ ! -f "$APP_DIR/probe.stop" ]; do
      printf '%s %s\n' \
        "$(curl -sk -o /dev/null -w '%{http_code}' --max-time 5 https://localhost/api/v1/health)" \
        "$(curl -sk -o /dev/null -w '%{http_code}' --max-time 5 https://localhost/viec-lam)" >> "$APP_DIR/probe.log"
      sleep 0.2
    done
  ) &
  PROBE_PID=$!
}
probe_stop() { touch "$APP_DIR/probe.stop"; wait "$PROBE_PID" 2>/dev/null || true; }
probe_failures() { grep -cvE '^200 200$' "$APP_DIR/probe.log" || true; }
service_ids() { dc ps -q api web | sort | tr '\n' ' '; }

echo "== 5. Deploy lần 2 giữ nguyên dữ liệu, không gián đoạn =="
env_before=$(grep -vE '^(API_IMAGE|WEB_IMAGE)=' "$ENV_FILE" | md5sum)
users_before=$(users_count)
ids_before=$(service_ids)
# Giả lập file JS của một bản build cũ (mã băm khác) — tab mở từ trước khi deploy sẽ xin file này.
dc exec -T web sh -c 'echo "console.log(1)" > /usr/share/nginx/html/_archive/assets/old-build-abc123.js'
probe_start
if "$APP_DIR/infra/scripts/deploy.sh" > "$APP_DIR/deploy2.log" 2>&1; then pass "deploy.sh lần 2 exit 0"; else cat "$APP_DIR/deploy2.log"; fail "deploy.sh lần 2 lỗi"; fi
probe_stop
total_probes=$(wc -l < "$APP_DIR/probe.log")
failed_probes=$(probe_failures)
check "không gián đoạn: $failed_probes/$total_probes lần gọi lỗi trong lúc deploy" test "$failed_probes" = 0
check "đủ số lần gọi để có ý nghĩa ($total_probes ≥ 50)" test "$total_probes" -ge 50
[ "$failed_probes" = 0 ] || sort "$APP_DIR/probe.log" | uniq -c
# shellcheck disable=SC2086,SC2046  # cố ý tách từng id
common_ids=$(comm -12 <(printf '%s\n' $ids_before | sort) <(printf '%s\n' $(service_ids) | sort))
check "api + web đã sang container mới" test -n "$ids_before" -a -z "$common_ids"
check "sau deploy chỉ còn 1 api + 1 web" test "$(dc ps -q api | wc -l)$(dc ps -q web | wc -l)" = 11
check "deploy lần 2 dùng đường thay song song" grep -q "Thay api không gián đoạn" "$APP_DIR/deploy2.log"
check "file JS của bản cũ vẫn tải được sau deploy (tab cũ không lỗi)" sh -c 'h=$(curl -skI https://localhost/assets/old-build-abc123.js); printf "%s" "$h" | grep -q "^HTTP/[0-9.]* 200" && printf "%s" "$h" | grep -qi "content-type: .*javascript" && printf "%s" "$h" | grep -qi "immutable"'
check "file JS/CSS của bản đang chạy cũng nằm trong kho" sh -c 'f=$(curl -sk https://localhost/ | grep -o "/assets/index-[^\"]*\.js" | head -1); dc_web_has() { docker exec "$(docker ps -q --filter label=com.docker.compose.project=jobnph --filter label=com.docker.compose.service=web | head -1)" test -f "/usr/share/nginx/html/_archive$1"; }; dc_web_has "$f"'
check "asset không tồn tại → 404 (không trả trang HTML)" sh -c '[ "$(curl -sk -o /dev/null -w "%{http_code}" https://localhost/assets/khong-co-file.js)" = 404 ]'
check "không truy cập thẳng kho asset" sh -c '[ "$(curl -sk -o /dev/null -w "%{http_code}" https://localhost/_archive/assets/old-build-abc123.js)" = 404 ]'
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
for key in POSTGRES_PASSWORD JWT_ACCESS_SECRET JWT_REFRESH_SECRET ADMIN_PASSWORD SMTP_PASS SENTRY_DSN_WEB; do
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
check "mạng edge chỉ có cổng vào + web (có: $on_edge)" sh -c 'for c in $1; do case $c in edge-caddy|jobnph-web-[0-9]*|jobnph-staging-web-[0-9]*) ;; *) exit 1;; esac; done' _ "$on_edge"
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

echo "== 11. Phiên bản + cấu hình lúc chạy cho trình duyệt =="
tag=${API_IMAGE##*:}
check "health báo đúng phiên bản ($tag)" sh -c 'curl -fsSk https://localhost/api/v1/health | grep -q "\"version\":\"$1\""' _ "$tag"
runtime_cfg=$(curl -fsSk https://localhost/runtime-config.js)
check "runtime-config.js có DSN theo dõi lỗi" sh -c 'printf "%s" "$1" | grep -q "ci-public-key@o0.ingest.sentry.io/0"' _ "$runtime_cfg"
check "runtime-config.js có phiên bản + môi trường" sh -c 'printf "%s" "$1" | grep -q "\"environment\":\"production\",\"version\":\"$2\""' _ "$runtime_cfg" "$tag"
check "runtime-config.js không bị cache" sh -c 'curl -skI https://localhost/runtime-config.js | grep -qi "cache-control: no-cache"'
check "index.html nạp runtime-config.js" sh -c 'curl -fsSk https://localhost/ | grep -q "src=\"/runtime-config.js\""'

echo "== 12. Giám sát: monitor.sh + ops.sh =="
# Ngưỡng tài nguyên nới rộng: runner CI dùng chung, không phải VM thật.
mon() { ALERT_DRY_RUN=1 ALERT_DRY_RUN_FILE="$APP_DIR/alert.txt" DISK_WARN=101 MEM_WARN=101 LOAD_FACTOR=1000 CONTAINER_MEM_WARN=101 \
  "$APP_DIR/infra/scripts/monitor.sh"; }
rm -f "$APP_DIR/alert.txt"
if mon; then pass "monitor: cụm khỏe → exit 0"; else fail "monitor báo vấn đề khi cụm khỏe: $(cat "$APP_DIR/monitor/problems")"; fi
check "monitor: cụm khỏe → không gửi cảnh báo" test ! -f "$APP_DIR/alert.txt"
check "monitor ghi số liệu CPU/RAM" test "$(wc -l < "$APP_DIR/monitor/metrics.csv")" -ge 2
dc stop web >/dev/null 2>&1
if mon; then fail "monitor không phát hiện web đã dừng"; else pass "monitor phát hiện web dừng (exit ≠ 0)"; fi
check "cảnh báo nêu dịch vụ web + health" sh -c 'grep -q "Dịch vụ web" "$1" && grep -q "api/v1/health" "$1"' _ "$APP_DIR/alert.txt"
rm -f "$APP_DIR/alert.txt"
mon >/dev/null 2>&1 || true
check "lỗi kéo dài → không gửi lặp lại mỗi 5 phút" test ! -f "$APP_DIR/alert.txt"
dc start web >/dev/null 2>&1
dc up -d --wait --no-deps web >/dev/null 2>&1 || true
if mon; then pass "monitor exit 0 sau khi hồi phục"; else fail "monitor vẫn báo vấn đề: $(cat "$APP_DIR/monitor/problems")"; fi
check "gửi email 'đã ổn trở lại'" grep -q "đã hết vấn đề" "$APP_DIR/alert.txt"
check "đang deploy → monitor bỏ qua lượt kiểm tra" sh -c 'flock "$1/.deploy.lock" sh -c "ALERT_DRY_RUN=1 \"$1/infra/scripts/monitor.sh\"" && tail -1 "$1/monitor/monitor.log" | grep -q "đang deploy"' _ "$APP_DIR"
check "ops.sh status chạy được" sh -c '"$1/infra/scripts/ops.sh" status > "$1/ops-status.txt" 2>&1 && grep -q "phiên bản" "$1/ops-status.txt"' _ "$APP_DIR"
check "ops.sh errors chạy được" sh -c '"$1/infra/scripts/ops.sh" errors 1h >/dev/null 2>&1' _ "$APP_DIR"
check "ops.sh không in bí mật" sh -c '! grep -qF "$(grep ^POSTGRES_PASSWORD= "$1/.env" | cut -d= -f2-)" "$1/ops-status.txt"' _ "$APP_DIR"

echo "== 14. Sao lưu: VM + kho ngoài (mã hóa), kiểm tra khôi phục, khôi phục thật =="
# Kho S3 giả: chính rclone đóng vai máy chủ S3 (thư mục con = bucket), trong một mạng Docker riêng.
docker network create jobnph-s3test >/dev/null
docker run -d --name jobnph-s3test --network jobnph-s3test "$RCLONE_IMAGE" \
  serve s3 /data --addr :9000 --auth-key ciaccess,cisecretkey123 >/dev/null
docker exec jobnph-s3test mkdir -p /data/ci-backups
export RCLONE_DOCKER_NETWORK=jobnph-s3test ALERT_DRY_RUN=1 ALERT_DRY_RUN_FILE="$APP_DIR/alert.txt"
set_env BACKUP_S3_ENDPOINT http://jobnph-s3test:9000
set_env BACKUP_S3_REGION us-east-1
set_env BACKUP_S3_BUCKET ci-backups
set_env BACKUP_S3_ACCESS_KEY ciaccess
set_env BACKUP_S3_SECRET_KEY cisecretkey123
set_env BACKUP_PASSPHRASE 'ci backup passphrase'
for _ in $(seq 1 30); do rclone_run lsf offsite:ci-backups >/dev/null 2>&1 && break; sleep 1; done
remote_ls() { docker exec jobnph-s3test sh -c 'ls /data/ci-backups/jobnph 2>/dev/null'; }
psql_q() { dc exec -T postgres sh -c "psql -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\" -tAc \"$1\""; }
admin_name=$(psql_q "select full_name from users where email='admin@jobnph.local'")

if "$APP_DIR/infra/scripts/backup.sh" > "$APP_DIR/backup1.log" 2>&1; then pass "backup.sh exit 0"; else cat "$APP_DIR/backup1.log"; fail "backup.sh lỗi"; fi
check "có bản CSDL + upload trên VM" sh -c 'ls "$1"/backups/db-*.dump "$1"/backups/uploads-*.tar.gz >/dev/null' _ "$APP_DIR"
check "kho ngoài có bản CSDL + upload (.enc)" sh -c 'printf "%s" "$1" | grep -q "^db-.*\.dump\.enc$" && printf "%s" "$1" | grep -q "^uploads-.*\.tar\.gz\.enc$"' _ "$(remote_ls)"
remote_db=$(remote_ls | grep '^db-' | tail -1)
check "bản trên kho đã mã hóa (không phải PGDMP)" test "$(docker exec jobnph-s3test head -c 8 "/data/ci-backups/jobnph/$remote_db")" = "Salted__"
check "ghi dấu đẩy kho thành công (.offsite-ok)" test -f "$APP_DIR/backups/.offsite-ok"
check "log sao lưu không lộ mật khẩu/khóa" sh -c '! grep -qE "ci backup passphrase|cisecretkey123" "$1"/backup1.log' _ "$APP_DIR"

if "$APP_DIR/infra/scripts/verify-backup.sh" > "$APP_DIR/verify1.log" 2>&1; then pass "verify-backup.sh (từ kho ngoài) exit 0"; else cat "$APP_DIR/verify1.log"; fail "verify-backup.sh lỗi"; fi
check "kết quả kiểm tra: khôi phục từ kho, có user" grep -qE "\(remote\): [0-9]+ migration, [1-9][0-9]* user" "$APP_DIR/backups/.verify-ok"
check "verify-backup.sh --local exit 0" "$APP_DIR/infra/scripts/verify-backup.sh" --local
check "không còn container Postgres tạm" test -z "$(docker ps -aq --filter name=jobnph-verify-)"

rm -f "$APP_DIR/alert.txt"
set_env BACKUP_PASSPHRASE 'sai mat khau'
if "$APP_DIR/infra/scripts/verify-backup.sh" > "$APP_DIR/verify2.log" 2>&1; then fail "sai mật khẩu mà verify vẫn đạt"; else pass "sai mật khẩu → verify thất bại"; fi
check "sai mật khẩu → có email cảnh báo" grep -q "KHÔNG khôi phục được" "$APP_DIR/alert.txt"
set_env BACKUP_PASSPHRASE ''
rm -f "$APP_DIR/alert.txt"
if "$APP_DIR/infra/scripts/backup.sh" > "$APP_DIR/backup2.log" 2>&1; then fail "thiếu mật khẩu mà vẫn đẩy kho"; else pass "thiếu BACKUP_PASSPHRASE → từ chối đẩy bản chưa mã hóa"; fi
check "từ chối → có email cảnh báo" test -s "$APP_DIR/alert.txt"
check "không có file chưa mã hóa nào trên kho" sh -c '! printf "%s" "$1" | grep -qvE "\.enc$"' _ "$(remote_ls)"
set_env BACKUP_PASSPHRASE 'ci backup passphrase'

psql_q "update users set full_name='DA BI SUA' where email='admin@jobnph.local'" >/dev/null
mapfile -t fetched < <("$APP_DIR/infra/scripts/fetch-backup.sh" latest 2>"$APP_DIR/fetch.log")
check "fetch-backup.sh tải + giải mã được (${#fetched[@]} file)" test "${#fetched[@]}" = 2
if FORCE=1 "$APP_DIR/infra/scripts/restore.sh" "${fetched[@]}" > "$APP_DIR/restore.log" 2>&1; then pass "restore.sh exit 0"; else cat "$APP_DIR/restore.log"; fail "restore.sh lỗi"; fi
check "khôi phục trả lại đúng dữ liệu (tên admin)" test "$(psql_q "select full_name from users where email='admin@jobnph.local'")" = "$admin_name"
dc up -d --wait --no-deps api web >/dev/null 2>&1 || true
check "health ok sau khôi phục" wait_health https://localhost/api/v1/health -k
rm -f "$APP_DIR/alert.txt"
if mon; then pass "monitor: không có vấn đề sao lưu"; else fail "monitor báo: $(cat "$APP_DIR/monitor/problems")"; fi

echo "== 13. Image mới hỏng → giữ nguyên bản cũ, không gián đoạn =="
# Image web "hỏng": Nginx chạy nhưng healthcheck không bao giờ đạt.
good_web=$(get_env WEB_IMAGE)
docker build -q -t jobnph-web:broken - >/dev/null <<DOCKERFILE
FROM $good_web
RUN sed -i 's/return 200 "ok"/return 503 "broken"/' /etc/nginx/jobnph-templates/app.conf.template
DOCKERFILE
web_before=$(dc ps -q web)
probe_start
if WEB_IMAGE=jobnph-web:broken "$APP_DIR/infra/scripts/deploy.sh" > "$APP_DIR/deploy3.log" 2>&1; then
  fail "deploy với image hỏng phải lỗi"
else
  pass "deploy với image hỏng exit ≠ 0"
fi
probe_stop
failed_probes=$(probe_failures)
check "web vẫn phục vụ suốt lúc đó ($failed_probes/$(wc -l < "$APP_DIR/probe.log") lỗi)" test "$failed_probes" = 0
check "container web cũ vẫn chạy, không có container thừa" test "$(dc ps -q web)" = "$web_before"
check ".env trả về image web cũ" test "$(get_env WEB_IMAGE)" = "$good_web"
check "log nói rõ đã giữ bản cũ" grep -q "giữ nguyên bản cũ" "$APP_DIR/deploy3.log"
check "health vẫn ok sau lần deploy hỏng" sh -c 'curl -fsSk https://localhost/api/v1/health | grep -q ok'

echo "== 15. Header bảo mật + Playwright trên cụm production dựng thử =="
check "CSP trên trang React" sh -c 'curl -skI https://localhost/viec-lam | grep -qi "^content-security-policy: default-src .self."'
check "CSP trên file JS" sh -c 'curl -skI "https://localhost$(curl -sk https://localhost/ | grep -o "/assets/index-[^\"]*\.js" | head -1)" | grep -qi "^content-security-policy:"'
check "Swagger /docs không bị CSP của web chặn (chỉ có CSP của helmet)" sh -c '[ "$(curl -skI -L https://localhost/docs/ | grep -ci "^content-security-policy:")" -le 1 ]'
check "Permissions-Policy + HSTS includeSubDomains" sh -c 'h=$(curl -skI https://localhost/); printf "%s" "$h" | grep -qi "^permissions-policy: camera=()" && printf "%s" "$h" | grep -qi "includeSubDomains"'
check "file > 6 MB → 413 JSON tiếng Việt từ Nginx" sh -c 'head -c 7340032 /dev/zero > "$1/big.bin"; r=$(curl -sk -F "file=@$1/big.bin" https://localhost/api/v1/candidates/me/avatar); printf "%s" "$r" | grep -q "\"statusCode\":413" && printf "%s" "$r" | grep -q "tối đa"' _ "$APP_DIR"
if [ "${SMOKE_E2E:-0}" = "1" ]; then
  if (cd "$REPO/apps/web" && BASE_URL=https://localhost IGNORE_HTTPS_ERRORS=1 npx playwright test -c playwright.prod.config.ts --reporter=list); then
    pass "Playwright e2e-prod (CSP, PDF, WebSocket, đăng nhập) trên cụm dựng thử"
  else
    fail "Playwright e2e-prod trên cụm dựng thử"
  fi
fi

echo "== 16. Staging chạy song song, tách biệt =="
cp -r "$REPO/infra" "$STG_DIR/"
STG_PASS='ci staging pass 123'
SURL=https://staging.localhost
scurl() { curl -sk --resolve staging.localhost:443:127.0.0.1 "$@"; }
prod_users_before=$(users_count)
if APP_ENV=staging APP_DIR="$STG_DIR" DOMAIN=staging.localhost STAGING_BASIC_AUTH_USER=ci STAGING_BASIC_AUTH_PASSWORD="$STG_PASS" \
  "$STG_DIR/infra/scripts/deploy.sh" > "$STG_DIR/deploy.log" 2>&1; then
  pass "deploy.sh staging exit 0"
else
  tail -40 "$STG_DIR/deploy.log" | redact
  fail "deploy.sh staging lỗi"
fi
check "staging là project riêng (jobnph-staging), CSDL + upload riêng" sh -c 'docker volume ls -q | grep -qx jobnph-staging_pgdata && docker volume ls -q | grep -qx jobnph-staging_uploads'
check "mật khẩu CSDL staging khác production" sh -c '[ "$(grep ^POSTGRES_PASSWORD= "$1/.env")" != "$(grep ^POSTGRES_PASSWORD= "$2/.env")" ]' _ "$STG_DIR" "$APP_DIR"
check "staging: health qua HTTPS (API không cần mật khẩu)" sh -c 'curl -sk --resolve staging.localhost:443:127.0.0.1 https://staging.localhost/api/v1/health | grep -q "\"status\":\"ok\""'
check "staging: trang web không có mật khẩu → 401" test "$(scurl -o /dev/null -w '%{http_code}' "$SURL/")" = 401
check "staging: sai mật khẩu → 401" test "$(scurl -o /dev/null -w '%{http_code}' -u ci:sai "$SURL/")" = 401
check "staging: đúng mật khẩu → trang React" sh -c 'curl -sk --resolve staging.localhost:443:127.0.0.1 -u "ci:$1" https://staging.localhost/viec-lam | grep -q "<div id=\"root\">"' _ "$STG_PASS"
check "staging: Socket.IO không cần mật khẩu (đã có JWT)" sh -c 'curl -sk --resolve staging.localhost:443:127.0.0.1 "https://staging.localhost/socket.io/?EIO=4&transport=polling" | grep -q "^0{\"sid\""'
check "staging: X-Robots-Tag noindex (kể cả trang 401)" sh -c 'curl -skI --resolve staging.localhost:443:127.0.0.1 https://staging.localhost/ | grep -qi "^x-robots-tag: noindex"'
check "production KHÔNG có noindex" sh -c '! curl -skI https://localhost/ | grep -qi "^x-robots-tag"'
check "staging: runtime-config báo môi trường staging" sh -c 'curl -sk --resolve staging.localhost:443:127.0.0.1 -u "ci:$1" https://staging.localhost/runtime-config.js | grep -q "\"environment\":\"staging\""' _ "$STG_PASS"
check "staging: không có www (không xin chứng chỉ vô ích)" sh -c '! grep -q "www\.staging" "$1/edge-site.caddy"' _ "$STG_DIR"
check "staging: tắt gửi mail, không giữ mật khẩu Gmail" sh -c 'grep -qx "MAIL_DISABLED=true" "$1/.env" && ! grep -q "ci smtp secret value" "$1/.env"' _ "$STG_DIR"
check "staging: file mật khẩu chỉ chứa mã băm" sh -c '! grep -qF "$2" "$1/staging.htpasswd" && grep -q "^ci:[$]apr1[$]" "$1/staging.htpasswd"' _ "$STG_DIR" "$STG_PASS"
check "staging: log deploy không lộ mật khẩu xem trang" sh -c '! grep -qF "$2" "$1/deploy.log"' _ "$STG_DIR" "$STG_PASS"
reg=$(scurl -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' \
  -d '{"email":"chi-tren-staging@example.com","password":"Matkhau123","role":"CANDIDATE","fullName":"Thử Staging"}' "$SURL/api/v1/auth/register")
check "đăng ký trên staging được ($reg)" test "$reg" = 201
check "dữ liệu staging không lọt sang production" test "$(users_count)" = "$prod_users_before"
check "production vẫn khỏe" sh -c 'curl -fsSk https://localhost/api/v1/health | grep -q ok'
check "cổng vào có cả 2 site" sh -c 'ls "$1"/edge/config/sites/jobnph.caddy "$1"/edge/config/sites/jobnph-staging.caddy >/dev/null' _ "$EDGE_HOME"
if [ "${SMOKE_E2E:-0}" = "1" ]; then
  if (cd "$REPO/apps/web" && BASE_URL=$SURL IGNORE_HTTPS_ERRORS=1 BASIC_AUTH_USER=ci BASIC_AUTH_PASSWORD="$STG_PASS" \
    npx playwright test -c playwright.prod.config.ts --reporter=list); then
    pass "Playwright e2e-prod trên staging (qua basic auth)"
  else
    fail "Playwright e2e-prod trên staging"
  fi
fi

echo
docker images --format '{{.Repository}}:{{.Tag}} {{.Size}}' | grep -E 'jobnph-(api|web)' | sort -u || true
if [ "$fails" -gt 0 ]; then
  dc logs --no-color --tail 40 api web | redact
  echo "THẤT BẠI: $fails kiểm tra"
  printf '  ✗ %s\n' "${failed_names[@]}"
  exit 1
fi
echo "TẤT CẢ KIỂM TRA ĐỀU ĐẠT"
