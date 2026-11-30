#!/usr/bin/env bash
# Triển khai JobNPH lên VM. GitHub Actions gọi script này qua SSH sau mỗi lần merge vào main.
# Chạy lại bao nhiêu lần cũng an toàn (idempotent):
#   - chưa có Docker → cài; chưa có .env → sinh bí mật; đã có → GIỮ NGUYÊN
#   - seed dữ liệu demo CHỈ lần đầu; ảnh minh họa demo + mật khẩu admin thì chạy mỗi lần (idempotent)
#   - cài/cập nhật site jobnph vào cổng vào chung (Caddy của repo nph-server lo HTTPS)
#
# Cần có cổng vào chung trên VM TRƯỚC (một lần):
#   sudo git clone https://github.com/PhuHuy04/nph-server /opt/nph-server && sudo /opt/nph-server/scripts/install.sh
# Chưa có → script dừng ngay từ đầu, không đụng vào bản đang chạy.
#
# Biến đầu vào (môi trường, hoặc dòng KEY=VALUE qua stdin khi gọi với --env-stdin):
#   API_IMAGE, WEB_IMAGE, DOMAIN   (bắt buộc)
#   SMTP_USER, SMTP_PASS           (Gmail gửi mail; thiếu thì web vẫn chạy nhưng không gửi được mail)
#   SENTRY_DSN, SENTRY_DSN_WEB     (tùy chọn: theo dõi lỗi API / trình duyệt — xem docs/van-hanh.md)
#   ALERT_EMAIL                    (tùy chọn: nơi nhận email cảnh báo của monitor.sh; mặc định SMTP_USER)
#   BACKUP_S3_ENDPOINT, BACKUP_S3_REGION, BACKUP_S3_BUCKET, BACKUP_S3_ACCESS_KEY, BACKUP_S3_SECRET_KEY,
#   BACKUP_PASSPHRASE              (tùy chọn: sao lưu mã hóa ra Object Storage — xem docs/van-hanh.md)
#   GHCR_USER, GHCR_TOKEN          (đăng nhập GHCR để kéo image)
#   APP_ENV                        production (mặc định) | staging — xem "Môi trường staging" bên dưới
#   STAGING_BASIC_AUTH_USER, STAGING_BASIC_AUTH_PASSWORD  (bắt buộc với staging: tên + mật khẩu xem trang)
#   APP_DIR (mặc định /opt/jobnph, staging /opt/jobnph-staging), EDGE_HOME (mặc định /opt/nph-server)
#   TLS_INTERNAL=1, SKIP_SYSTEM=1, PULL_POLICY=missing (dùng khi chạy thử trên CI: chứng chỉ tự ký của Caddy)
#
# Môi trường staging (APP_ENV=staging): cùng VM nhưng là một cụm RIÊNG (project jobnph-staging, CSDL,
# file upload, .env, bí mật riêng) để thử bản mới trước khi lên production. Khác production ở chỗ:
#   - trang web cần tên + mật khẩu (basic auth); API, Socket.IO và health không cần (đã có JWT riêng);
#   - header X-Robots-Tag: noindex → Google không đưa vào kết quả tìm kiếm; không có www.;
#   - KHÔNG gửi email (MAIL_DISABLED), chỉ dữ liệu demo, không sao lưu, không cron giám sát;
#   - giới hạn RAM nhỏ hơn (infra/docker-compose.staging.yml).
set -euo pipefail

HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
ALLOWED_KEYS=' APP_ENV STAGING_BASIC_AUTH_USER STAGING_BASIC_AUTH_PASSWORD API_IMAGE WEB_IMAGE DOMAIN SMTP_USER SMTP_PASS GHCR_USER GHCR_TOKEN SENTRY_DSN SENTRY_DSN_WEB ALERT_EMAIL BACKUP_S3_ENDPOINT BACKUP_S3_REGION BACKUP_S3_BUCKET BACKUP_S3_ACCESS_KEY BACKUP_S3_SECRET_KEY BACKUP_PASSPHRASE '

if [ "${1:-}" = "--env-stdin" ]; then
  # Đọc biến từ stdin để bí mật không nằm trên dòng lệnh (ps) hay trong file trên đĩa.
  while IFS= read -r line || [ -n "$line" ]; do
    key=${line%%=*}
    case "$ALLOWED_KEYS" in *" $key "*) export "$key=${line#*=}" ;; esac
  done
fi

# shellcheck source=lib.sh
. "$HERE/lib.sh"

: "${API_IMAGE:?Thiếu API_IMAGE}" "${WEB_IMAGE:?Thiếu WEB_IMAGE}" "${DOMAIN:?Thiếu DOMAIN}"
SMTP_USER=${SMTP_USER:-}
SMTP_PASS=${SMTP_PASS:-}
SMTP_PASS=${SMTP_PASS// /}   # App Password Gmail hay được copy kèm dấu cách: "abcd efgh ..."
if [ "$APP_ENV" = staging ]; then
  # Staging không bao giờ gửi email thật và không giữ mật khẩu Gmail.
  SMTP_USER=''
  SMTP_PASS=''
  : "${STAGING_BASIC_AUTH_USER:?Staging cần STAGING_BASIC_AUTH_USER}" "${STAGING_BASIC_AUTH_PASSWORD:?Staging cần STAGING_BASIC_AUTH_PASSWORD}"
  [[ $STAGING_BASIC_AUTH_USER =~ ^[A-Za-z0-9._-]{1,64}$ ]] || die "STAGING_BASIC_AUTH_USER chỉ gồm chữ, số, . _ -"
fi
[ -f "$COMPOSE_FILE" ] || die "Không thấy $COMPOSE_FILE"
[[ $DOMAIN =~ ^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$ ]] || die "DOMAIN không hợp lệ: $DOMAIN"
SITE_TEMPLATE="$APP_DIR/infra/edge/site.caddy.template"

# ---------- 1. Hệ thống: Docker, fail2ban, tự cập nhật bảo mật ----------
install_system() {
  # Không hỏi gì (SSH không có bàn phím); chờ tối đa 10 phút nếu apt tự cập nhật đang giữ khóa dpkg.
  export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a
  local apt=(apt-get -o DPkg::Lock::Timeout=600 -y -qq)
  if ! command -v docker >/dev/null 2>&1; then
    log "Cài Docker (kho apt chính thức của Docker)…"
    "${apt[@]}" update
    "${apt[@]}" install ca-certificates curl gnupg >/dev/null
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc
    # shellcheck disable=SC1091
    . /etc/os-release
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
      > /etc/apt/sources.list.d/docker.list
    "${apt[@]}" update
    "${apt[@]}" install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin >/dev/null
    systemctl enable --now docker
    id ubuntu >/dev/null 2>&1 && usermod -aG docker ubuntu
  fi
  local pkgs=()
  dpkg -s fail2ban >/dev/null 2>&1 || pkgs+=(fail2ban)
  dpkg -s unattended-upgrades >/dev/null 2>&1 || pkgs+=(unattended-upgrades)
  if [ ${#pkgs[@]} -gt 0 ]; then
    log "Cài ${pkgs[*]}…"
    "${apt[@]}" update
    "${apt[@]}" install "${pkgs[@]}" >/dev/null
    systemctl enable --now fail2ban >/dev/null 2>&1 || true
  fi
  harden_ssh
}

# SSH chỉ cho đăng nhập bằng khóa, không cho root. Kiểm tra cấu hình bằng `sshd -t` trước khi
# nạp; sai thì xóa file vừa ghi để không bao giờ tự khóa mình ngoài VM. Phiên SSH đang mở không bị ngắt.
harden_ssh() {
  local conf=/etc/ssh/sshd_config.d/10-jobnph-hardening.conf want
  want=$'# Ghi bởi jobnph/infra/scripts/deploy.sh\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin no\n'
  [ -d /etc/ssh/sshd_config.d ] || return 0
  [ -f "$conf" ] && [ "$(cat "$conf")"$'\n' = "$want" ] && return 0
  printf '%s' "$want" > "$conf"
  chmod 644 "$conf"
  if sshd -t 2>/dev/null; then
    systemctl reload ssh 2>/dev/null || systemctl reload sshd 2>/dev/null || true
    log "SSH: chỉ đăng nhập bằng khóa, tắt mật khẩu và root"
  else
    rm -f "$conf"
    log "CẢNH BÁO: cấu hình SSH mới không hợp lệ — giữ nguyên cấu hình cũ"
  fi
}

# ---------- 2. File .env: sinh bí mật lần đầu, các lần sau giữ nguyên ----------
ensure_env() {
  mkdir -p "$APP_DIR/backups"
  if [ ! -f "$ENV_FILE" ]; then
    log "Lần đầu: sinh bí mật ngẫu nhiên vào $ENV_FILE"
    local pg admin
    pg=$(gen_secret 24)
    admin=$(gen_password)
    (
      umask 077
      cat > "$ENV_FILE" <<ENV
# Sinh tự động bởi deploy.sh — KHÔNG commit, KHÔNG chia sẻ.
NODE_ENV=production
PORT=3000
POSTGRES_USER=jobnph
POSTGRES_DB=jobnph
POSTGRES_PASSWORD=$pg
DATABASE_URL=postgres://jobnph:$pg@postgres:5432/jobnph
JWT_ACCESS_SECRET=$(gen_secret 48)
JWT_REFRESH_SECRET=$(gen_secret 48)
UPLOAD_DIR=/data/uploads
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
ADMIN_EMAIL=admin@jobnph.local
ADMIN_PASSWORD=$admin
ENV
      printf '%s\n' "$admin" > "$APP_DIR/ADMIN_PASSWORD.txt"
    )
    chmod 600 "$ENV_FILE" "$APP_DIR/ADMIN_PASSWORD.txt"
  else
    log "Đã có .env — giữ nguyên mật khẩu DB, JWT secret, mật khẩu admin"
  fi
  # Các giá trị không phải bí mật sinh ra (hoặc đến từ GitHub Secrets) thì cập nhật mỗi lần.
  set_env APP_URL "https://$DOMAIN"
  set_env DOMAIN "$DOMAIN"
  set_env API_IMAGE "$API_IMAGE"
  set_env WEB_IMAGE "$WEB_IMAGE"
  # Phiên bản = tag của image (mã commit) → /api/v1/health, Sentry và trang web đều biết bản đang chạy.
  set_env APP_VERSION "${API_IMAGE##*:}"
  set_env APP_ENV "$APP_ENV"
  set_env APP_NAME "$APP_NAME"
  set_env SENTRY_ENVIRONMENT "$APP_ENV"
  if [ "$APP_ENV" = staging ]; then
    set_env MAIL_DISABLED true
    set_env HTPASSWD_FILE "$APP_DIR/staging.htpasswd"
    # Mật khẩu đi qua stdin của openssl, không nằm trên dòng lệnh. Băm APR1 (Nginx đọc được).
    (
      umask 077
      printf '%s:%s\n' "$STAGING_BASIC_AUTH_USER" "$(printf '%s' "$STAGING_BASIC_AUTH_PASSWORD" | openssl passwd -apr1 -stdin)" \
        > "$APP_DIR/staging.htpasswd.tmp"
    )
    # Nginx (user nginx trong container) cần đọc được file; nội dung chỉ là mã băm.
    chmod 644 "$APP_DIR/staging.htpasswd.tmp"
    mv "$APP_DIR/staging.htpasswd.tmp" "$APP_DIR/staging.htpasswd"
  fi
  # Tài khoản demo công khai (…@jobnph.local) không sửa được trang công ty, đánh giá, ảnh đại diện.
  set_env DEMO_LOCK true
  if [ -n "$SMTP_USER" ]; then
    set_env SMTP_USER "$SMTP_USER"
    set_env MAIL_FROM "\"JobNPH <$SMTP_USER>\""
  fi
  if [ -n "$SMTP_PASS" ]; then
    set_env SMTP_PASS "$SMTP_PASS"
  fi
  # Tùy chọn: chỉ ghi khi được truyền vào (muốn tắt thì xóa dòng tương ứng trong .env trên VM).
  local key
  for key in SENTRY_DSN SENTRY_DSN_WEB ALERT_EMAIL BACKUP_S3_ENDPOINT BACKUP_S3_REGION BACKUP_S3_BUCKET \
    BACKUP_S3_ACCESS_KEY BACKUP_S3_SECRET_KEY BACKUP_PASSPHRASE; do
    if [ -n "${!key:-}" ]; then set_env "$key" "${!key}"; fi
  done
  if [ -z "$(get_env SMTP_PASS)" ]; then
    log "CẢNH BÁO: chưa có SMTP_PASS — web chạy nhưng không gửi được email"
  fi
}

# ---------- 3. Chờ API trả lời health ----------
wait_health() {
  local url=$1 i
  shift
  for i in $(seq 1 60); do
    if curl -fsS --max-time 5 "$@" "$url" 2>/dev/null | grep -q '"status":"ok"'; then
      log "Health OK ($url) sau ${i} lần thử"
      return 0
    fi
    sleep 2
  done
  return 1
}

# ---------- 4. Cổng vào chung (repo nph-server) ----------
# JobNPH không giữ cổng 80/443. Thiếu cổng vào thì dừng TRƯỚC khi đụng vào container đang chạy,
# nếu không web cũ bị thay bằng web không có cổng → trang sập.
require_edge() {
  if [ ! -x "$EDGE_SITE" ]; then
    die "Chưa cài cổng vào chung ($EDGE_SITE). Chạy một lần trên VM:
    sudo git clone https://github.com/PhuHuy04/nph-server $EDGE_HOME && sudo $EDGE_HOME/scripts/install.sh
  Bản JobNPH đang chạy chưa bị thay đổi."
  fi
}

# Điền tên miền vào site.caddy.template rồi cài vào Caddy. site.sh kiểm tra cấu hình trước khi
# nạp (sai thì giữ bản cũ) và tự bật Caddy nếu nó chưa chạy (lần đầu chuyển sang cổng vào chung).
install_site() {
  local file="$APP_DIR/edge-site.caddy" tls="" drop_www=()
  [ "${TLS_INTERNAL:-0}" = "1" ] && tls="tls internal"
  # Staging không có www. (không có bản ghi DNS → Caddy sẽ xin chứng chỉ thất bại mãi).
  [ "$APP_ENV" = staging ] && drop_www=(-e '/__WWW_BEGIN__/,/__WWW_END__/d')
  sed "${drop_www[@]}" -e "s/__DOMAIN__/$DOMAIN/g" -e "s/__TLS__/$tls/" -e "s/__UPSTREAM__/$APP_NAME-web:80/" \
    "$SITE_TEMPLATE" > "$file.tmp"
  mv "$file.tmp" "$file"
  "$EDGE_SITE" install "$APP_NAME" "$file"
}

# ---------- 5. Thay container không gián đoạn (blue/green trên cùng một máy) ----------
# Container mới chạy SONG SONG với container cũ (cùng tên mạng $APP_NAME-api / -web, Docker DNS trả cả 2 IP).
# Chỉ khi container mới báo khỏe mới dừng container cũ (tắt êm: xử lý nốt request đang chạy).
#   - Nginx hỏi lại DNS mỗi 5 giây và tự thử IP còn lại nếu IP cũ không kết nối được (proxy_next_upstream).
#   - Caddy thử lại tới 10 giây khi không kết nối được web (lb_try_duration trong site.caddy.template).
# Container mới không khỏe → xóa nó, giữ nguyên container cũ đang phục vụ → người dùng không thấy gì.

# Chờ một container báo healthy (healthcheck). Báo lỗi sớm nếu nó unhealthy hoặc đã thoát.
wait_container_healthy() {
  local id=$1 timeout=${2:-180} waited=0 state
  while [ "$waited" -lt "$timeout" ]; do
    state=$(docker inspect -f '{{.State.Status}}/{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$id" 2>/dev/null || echo gone/none)
    case "$state" in
      running/healthy | running/none) return 0 ;;
      running/unhealthy | exited/* | dead/* | gone/*) log "Container ${id:0:12} hỏng: $state"; return 1 ;;
    esac
    sleep 2
    waited=$((waited + 2))
  done
  log "Container ${id:0:12} chưa khỏe sau ${timeout} giây ($state)"
  return 1
}

# Thời gian chờ để Nginx (resolver valid=5s) biết IP của container mới trước khi container cũ dừng.
DNS_SETTLE=${DNS_SETTLE:-7}

rollout() {
  local svc=$1 old new id count
  # Container cùng dịch vụ đã dừng (sót lại từ lần lỗi trước) phải xóa: nếu không, "--scale" có thể
  # bật lại chính nó (image cũ) thay vì tạo container mới.
  docker ps -aq --filter "label=com.docker.compose.project=$APP_NAME" --filter "label=com.docker.compose.service=$svc" \
    --filter status=exited --filter status=created --filter status=dead | xargs -r docker rm -f >/dev/null
  old=$(dc ps -q "$svc")
  if [ -z "$old" ]; then
    log "$svc chưa chạy → khởi động lần đầu"
    dc up -d --no-deps --wait --wait-timeout 180 "$svc"
    return
  fi
  count=$(printf '%s\n' "$old" | wc -l)
  log "Thay $svc không gián đoạn: bật container mới song song với ${count} container cũ…"
  dc up -d --no-deps --no-recreate --scale "$svc=$((count + 1))" "$svc"
  new=$(dc ps -q "$svc" | grep -vxF "$old" || true)
  if [ -z "$new" ] || ! wait_container_healthy "$new" 180; then
    log "Container $svc mới không khỏe → hủy, giữ nguyên bản cũ đang chạy"
    dump_debug
    [ -n "$new" ] && docker rm -f "$new" >/dev/null 2>&1
    dc up -d --no-deps --no-recreate --scale "$svc=$count" "$svc" >/dev/null 2>&1 || true
    return 1
  fi
  sleep "$DNS_SETTLE"
  for id in $old; do
    log "Tắt êm container $svc cũ ${id:0:12}…"
    docker stop -t 30 "$id" >/dev/null
    docker rm "$id" >/dev/null
  done
  # Đưa số lượng về 1 trong sổ sách của compose (không tạo/xóa gì thêm).
  dc up -d --no-deps --no-recreate --scale "$svc=1" "$svc" >/dev/null
  log "$svc: đã chuyển sang container ${new:0:12}"
}

# Rollout lỗi: trả .env về image cũ để lần chạy dc tiếp theo (cron sao lưu, ops.sh, khởi động lại máy)
# không dùng image hỏng; bản cũ vẫn đang phục vụ.
restore_previous_images() {
  [ -n "${PREV_API_IMAGE:-}" ] && set_env API_IMAGE "$PREV_API_IMAGE"
  [ -n "${PREV_WEB_IMAGE:-}" ] && set_env WEB_IMAGE "$PREV_WEB_IMAGE"
  [ -n "${PREV_API_IMAGE:-}" ] && set_env APP_VERSION "${PREV_API_IMAGE##*:}"
  log "Đã trả .env về phiên bản trước (${PREV_API_IMAGE##*:})"
}

main() {
  [ "${SKIP_SYSTEM:-0}" = "1" ] || install_system
  require_edge
  PREV_API_IMAGE=$(get_env API_IMAGE)
  PREV_WEB_IMAGE=$(get_env WEB_IMAGE)
  ensure_env
  # Giữ khóa suốt lúc deploy: monitor.sh không báo động nhầm khi container đang được thay.
  exec 9>"$DEPLOY_LOCK"
  flock -n 9 || die "Đang có một lần deploy khác chạy trên máy này"

  if [ -n "${GHCR_TOKEN:-}" ]; then
    printf '%s' "$GHCR_TOKEN" | docker login ghcr.io -u "${GHCR_USER:-github}" --password-stdin >/dev/null
    trap 'docker logout ghcr.io >/dev/null 2>&1 || true' EXIT
  fi

  log "Kéo image: $API_IMAGE, $WEB_IMAGE"
  dc pull --quiet --policy "${PULL_POLICY:-always}"
  "$EDGE_SITE" ensure-network

  log "Khởi động Postgres…"
  dc up -d --wait postgres

  log "Chạy migration (trước khi đổi sang API mới)…"
  dc run --rm --no-deps api node dist/database/cli.js run

  if [ ! -f "$APP_DIR/.seeded-demo" ]; then
    log "Lần đầu: seed dữ liệu demo (khoảng 1–2 phút)…"
    dc run --rm --no-deps api node dist/database/seeds/run-seed.js demo
    touch "$APP_DIR/.seeded-demo"
  else
    log "Đã seed demo trước đó — bỏ qua (giữ dữ liệu người dùng thật)"
  fi
  log "Ảnh minh họa cho dữ liệu demo (chỉ vẽ ảnh còn thiếu)…"
  dc run --rm --no-deps api node dist/database/seeds/run-seed.js images

  log "Đặt mật khẩu admin theo .env…"
  dc run --rm --no-deps api node dist/database/seeds/run-seed.js admin

  # API trước (web mới có thể cần API mới; web cũ vẫn chạy được với API mới vì API chỉ thêm, không bớt).
  local svc
  for svc in api web; do
    if ! rollout "$svc"; then
      restore_previous_images
      die "Bản mới của $svc không khỏe — đã giữ nguyên bản cũ, web không bị gián đoạn"
    fi
  done

  log "Đồng bộ các dịch vụ còn lại…"
  if ! dc up -d --remove-orphans --wait --wait-timeout 180; then
    dump_debug
    die "Dịch vụ không khỏe sau 180 giây"
  fi

  log "Cài site $DOMAIN vào cổng vào chung…"
  if ! install_site; then
    dump_debug
    die "Không cài được site vào cổng vào chung"
  fi

  # Đi đúng đường của người dùng: Caddy (HTTPS, cổng 443) → web → api. Gọi qua 127.0.0.1 nhưng vẫn
  # kiểm chứng chỉ đúng tên miền. Lần đầu Caddy cần vài giây để xin chứng chỉ Let's Encrypt.
  local health_url="https://$DOMAIN/api/v1/health" curl_args=(--resolve "$DOMAIN:443:127.0.0.1")
  [ "${TLS_INTERNAL:-0}" = "1" ] && curl_args+=(-k)

  if ! wait_health "$health_url" "${curl_args[@]}"; then
    dump_debug
    die "API không trả lời health sau 120 giây"
  fi

  docker image prune -f >/dev/null
  # Sao lưu + giám sát chỉ cho production (staging chỉ có dữ liệu demo, dựng lại được bất cứ lúc nào).
  [ "${SKIP_SYSTEM:-0}" = "1" ] || [ "$APP_ENV" != production ] || install_cron
  log "Triển khai xong: https://$DOMAIN (phiên bản $(get_env APP_VERSION))"
}

# Lịch chạy định kỳ trên VM (giờ trong cron là UTC).
install_cron() {
  write_cron jobnph-backup \
    "30 19 * * * root APP_DIR=$APP_DIR $APP_DIR/infra/scripts/backup.sh >> $APP_DIR/backups/backup.log 2>&1"   # 02:30 VN
  write_cron jobnph-verify-backup \
    "30 20 * * 6 root APP_DIR=$APP_DIR $APP_DIR/infra/scripts/verify-backup.sh >> $APP_DIR/backups/backup.log 2>&1"   # CN 03:30 VN
  mkdir -p "$APP_DIR/monitor"
  write_cron jobnph-monitor \
    "*/5 * * * * root APP_DIR=$APP_DIR $APP_DIR/infra/scripts/monitor.sh >> $APP_DIR/monitor/cron.log 2>&1"
}

write_cron() {
  local cron="/etc/cron.d/$1"
  printf '%s\n' 'SHELL=/bin/bash' "$2" > "$cron.tmp"
  chmod 644 "$cron.tmp"
  mv "$cron.tmp" "$cron"
}

main "$@"
