#!/usr/bin/env bash
# Hàm dùng chung cho deploy.sh / backup.sh / restore.sh. Được "source", không chạy trực tiếp.
# Nguyên tắc: KHÔNG BAO GIỜ in giá trị bí mật ra màn hình/log.

# Môi trường: production (mặc định, /opt/jobnph) hoặc staging (/opt/jobnph-staging). Mỗi môi trường là một
# compose project riêng: CSDL, file upload, mạng nội bộ, .env, bí mật đều tách biệt hoàn toàn.
if [ -z "${APP_DIR:-}" ]; then
  if [ "${APP_ENV:-}" = staging ]; then APP_DIR=/opt/jobnph-staging; else APP_DIR=/opt/jobnph; fi
fi
ENV_FILE="$APP_DIR/.env"
COMPOSE_FILE="$APP_DIR/infra/docker-compose.prod.yml"
# shellcheck disable=SC2034  # dùng trong dc()
STAGING_COMPOSE_FILE="$APP_DIR/infra/docker-compose.staging.yml"
# Cổng vào chung của máy (repo PhuHuy04/nph-server): giữ 80/443 + HTTPS cho mọi dự án.
EDGE_HOME=${EDGE_HOME:-/opt/nph-server}
# shellcheck disable=SC2034  # dùng trong deploy.sh
EDGE_SITE="$EDGE_HOME/scripts/site.sh"
# Khóa deploy: deploy.sh giữ trong lúc chạy; monitor.sh thấy đang deploy thì bỏ qua lượt kiểm tra.
# shellcheck disable=SC2034  # dùng trong deploy.sh, monitor.sh
DEPLOY_LOCK="$APP_DIR/.deploy.lock"
# Các khóa trong .env có giá trị bí mật — luôn bị che khi in log ra ngoài.
SECRET_KEYS='POSTGRES_PASSWORD JWT_ACCESS_SECRET JWT_REFRESH_SECRET ADMIN_PASSWORD SMTP_PASS SENTRY_DSN SENTRY_DSN_WEB BACKUP_S3_ACCESS_KEY BACKUP_S3_SECRET_KEY BACKUP_PASSPHRASE STAGING_BASIC_AUTH_PASSWORD'

log() { printf '[%s %s] %s\n' "${APP_NAME:-jobnph}" "$(date -u +%H:%M:%S)" "$*"; }
die() { log "LỖI: $*" >&2; exit 1; }

# Gọi docker compose với đúng project/file/biến môi trường (staging thêm file ghi đè của nó).
dc() {
  local compose_files=(-f "$COMPOSE_FILE")
  [ "$APP_ENV" = staging ] && compose_files+=(-f "$STAGING_COMPOSE_FILE")
  docker compose -p "$APP_NAME" "${compose_files[@]}" --env-file "$ENV_FILE" "$@"
}

# Khi deploy lỗi: log đầy đủ của container (có thể chứa email người dùng, IP) chỉ lưu trên VM
# (quyền 600). Ra màn hình — tức là log GitHub Actions và bình luận commit công khai — chỉ in trạng thái.
dump_debug() {
  local file="$APP_DIR/deploy-debug.log"
  (
    umask 077
    {
      echo "==== $(date -u) ===="
      dc ps
      dc logs --no-color --tail 200 api web
      echo "==== cổng vào (edge-caddy) ===="
      docker logs --tail 80 edge-caddy
    } 2>&1 | redact > "$file"
  )
  log "---- docker compose ps ----"
  dc ps --format 'table {{.Service}}\t{{.Status}}' 2>&1 | redact || true
  log "Log chi tiết của container đã lưu trên VM: $file (xem bằng: sudo tail -100 $file)"
}

# Chuỗi ngẫu nhiên dạng hex, dài 2*N ký tự.
gen_secret() { openssl rand -hex "$1"; }

# Mật khẩu ngẫu nhiên 20 ký tự chữ+số, thêm hậu tố để luôn có chữ hoa, chữ thường, số và ký tự đặc biệt.
gen_password() {
  local p
  p=$(openssl rand -base64 48 | tr -dc 'A-Za-z0-9' | cut -c1-20)
  printf '%s@9Zz' "$p"
}

# Đọc giá trị KEY trong file env (không in ra nếu không được yêu cầu).
get_env() {
  local key=$1 file=${2:-$ENV_FILE}
  [ -f "$file" ] || return 0
  K="$key" awk 'index($0, ENVIRON["K"] "=") == 1 { sub(/^[^=]*=/, ""); print; exit }' "$file"
}

# APP_ENV: lấy từ biến truyền vào, không có thì từ .env của APP_DIR (cron, ops.sh chỉ biết APP_DIR).
APP_ENV=${APP_ENV:-$(get_env APP_ENV)}
APP_ENV=${APP_ENV:-production}
case "$APP_ENV" in production | staging) ;; *) die "APP_ENV phải là production hoặc staging (đang là '$APP_ENV')" ;; esac
# Tên compose project + tên site trên cổng vào + tiền tố tên mạng (jobnph-web / jobnph-staging-web).
if [ "$APP_ENV" = staging ]; then APP_NAME=jobnph-staging; else APP_NAME=jobnph; fi

# Ghi/ cập nhật KEY=VALUE trong file env. Giá trị đi qua biến môi trường của awk,
# không qua tham số dòng lệnh hay sed (không lỗi với ký tự đặc biệt, không lộ trong ps).
set_env() {
  local key=$1 val=$2 file=${3:-$ENV_FILE} tmp
  tmp=$(mktemp "$file.XXXXXX")
  K="$key" V="$val" awk '
    BEGIN { k = ENVIRON["K"]; v = ENVIRON["V"]; done = 0 }
    index($0, k "=") == 1 { if (!done) print k "=" v; done = 1; next }
    { print }
    END { if (!done) print k "=" v }
  ' "$file" > "$tmp"
  chmod 600 "$tmp"
  mv "$tmp" "$file"
}

# Che mọi giá trị bí mật trong .env khi in log ra ngoài (phòng hờ log của app có chứa chúng).
redact() {
  local key val expr=()
  for key in $SECRET_KEYS; do
    val=$(get_env "$key")
    if [ -n "$val" ]; then
      expr+=(-e "s|$(printf '%s' "$val" | sed 's/[][\.*^$|/]/\\&/g')|***|g")
    fi
  done
  if [ ${#expr[@]} -gt 0 ]; then sed "${expr[@]}"; else cat; fi
}

# Gửi email cảnh báo qua SMTP trong .env (Gmail App Password đã dùng cho mail của web).
# Người nhận: ALERT_EMAIL, không có thì SMTP_USER. ALERT_DRY_RUN=1 → chỉ ghi ra file (dùng khi test).
# Mật khẩu SMTP đi qua file netrc tạm (quyền 600), không nằm trên dòng lệnh (không lộ qua ps).
send_alert() {
  local subject=$1 body=$2 host port user pass to url netrc mail rc=0
  host=$(get_env SMTP_HOST); port=$(get_env SMTP_PORT); user=$(get_env SMTP_USER); pass=$(get_env SMTP_PASS)
  to=$(get_env ALERT_EMAIL); to=${to:-$user}
  mail=$(printf 'From: JobNPH Monitor <%s>\r\nTo: %s\r\nSubject: =?UTF-8?B?%s?=\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n%s\r\n' \
    "${user:-monitor@localhost}" "${to:-?}" "$(printf '%s' "$subject" | base64 -w0)" "$body")
  if [ "${ALERT_DRY_RUN:-0}" = "1" ]; then
    printf '%s\n' "$mail" > "${ALERT_DRY_RUN_FILE:-$APP_DIR/last-alert.txt}"
    return 0
  fi
  if [ -z "$to" ] || [ -z "$host" ] || [ -z "$pass" ]; then
    log "Chưa cấu hình SMTP/ALERT_EMAIL — không gửi được cảnh báo: $subject"
    return 1
  fi
  if [ "${port:-465}" = "465" ]; then url="smtps://$host:465"; else url="smtp://$host:${port:-587}"; fi
  netrc=$(mktemp); chmod 600 "$netrc"
  printf 'machine %s login %s password %s\n' "$host" "$user" "$pass" > "$netrc"
  printf '%s' "$mail" | curl -sS --max-time 30 --ssl-reqd --url "$url" --netrc-file "$netrc" \
    --mail-from "$user" --mail-rcpt "$to" -T - || rc=$?
  rm -f "$netrc"
  [ "$rc" = 0 ] || log "Gửi email cảnh báo thất bại (curl $rc): $subject"
  return "$rc"
}

# ---------- Sao lưu ra ngoài máy (Object Storage chuẩn S3, vd Oracle) ----------
# rclone chạy trong container (không cài gì lên VM). Cấu hình remote "offsite" đi qua --env-file tạm
# (quyền 600) → khóa truy cập không nằm trên dòng lệnh, không ghi vào file cấu hình nào.
RCLONE_IMAGE=${RCLONE_IMAGE:-rclone/rclone:1.75.0}
BACKUP_DIR="$APP_DIR/backups"

offsite_enabled() { [ -n "$(get_env BACKUP_S3_BUCKET)" ]; }

# Đường dẫn trên kho: offsite:<bucket>/<tiền tố, mặc định jobnph>
offsite_path() {
  local prefix
  prefix=$(get_env BACKUP_S3_PREFIX)
  printf 'offsite:%s/%s' "$(get_env BACKUP_S3_BUCKET)" "${prefix:-jobnph}"
}

# rclone_run <lệnh rclone...> — thư mục backups của VM gắn vào /data trong container.
rclone_run() {
  local envf rc=0
  envf=$(mktemp)
  chmod 600 "$envf"
  {
    echo "RCLONE_CONFIG_OFFSITE_TYPE=s3"
    echo "RCLONE_CONFIG_OFFSITE_PROVIDER=Other"
    echo "RCLONE_CONFIG_OFFSITE_ENDPOINT=$(get_env BACKUP_S3_ENDPOINT)"
    echo "RCLONE_CONFIG_OFFSITE_REGION=$(get_env BACKUP_S3_REGION)"
    echo "RCLONE_CONFIG_OFFSITE_ACCESS_KEY_ID=$(get_env BACKUP_S3_ACCESS_KEY)"
    echo "RCLONE_CONFIG_OFFSITE_SECRET_ACCESS_KEY=$(get_env BACKUP_S3_SECRET_KEY)"
    echo "RCLONE_CONFIG_OFFSITE_FORCE_PATH_STYLE=true"
    echo "RCLONE_CONFIG_OFFSITE_NO_CHECK_BUCKET=true"
  } > "$envf"
  docker run --rm --env-file "$envf" ${RCLONE_DOCKER_NETWORK:+--network "$RCLONE_DOCKER_NETWORK"} \
    -v "$BACKUP_DIR:/data" "$RCLONE_IMAGE" "$@" || rc=$?
  rm -f "$envf"
  return "$rc"
}

# Mã hóa / giải mã bằng BACKUP_PASSPHRASE (AES-256, khóa dẫn xuất PBKDF2 200 000 vòng).
# Mật khẩu đi qua file tạm, không qua tham số dòng lệnh.
_with_passfile() {
  local pass passfile rc=0
  pass=$(get_env BACKUP_PASSPHRASE)
  [ -n "$pass" ] || { log "Thiếu BACKUP_PASSPHRASE"; return 1; }
  passfile=$(mktemp)
  chmod 600 "$passfile"
  printf '%s' "$pass" > "$passfile"
  "$@" "$passfile" || rc=$?
  rm -f "$passfile"
  return "$rc"
}
_enc() { openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -in "$1" -out "$2" -pass "file:$3"; }
_dec() { openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in "$1" -out "$2" -pass "file:$3"; }
encrypt_file() { _with_passfile _enc "$1" "$2"; }
decrypt_file() { _with_passfile _dec "$1" "$2"; }
