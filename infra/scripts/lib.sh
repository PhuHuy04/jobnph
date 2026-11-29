#!/usr/bin/env bash
# Hàm dùng chung cho deploy.sh / backup.sh / restore.sh. Được "source", không chạy trực tiếp.
# Nguyên tắc: KHÔNG BAO GIỜ in giá trị bí mật ra màn hình/log.

APP_DIR=${APP_DIR:-/opt/jobnph}
ENV_FILE="$APP_DIR/.env"
COMPOSE_FILE="$APP_DIR/infra/docker-compose.prod.yml"

log() { printf '[jobnph %s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }
die() { log "LỖI: $*" >&2; exit 1; }

# Gọi docker compose với đúng project/file/biến môi trường.
dc() { docker compose -p jobnph -f "$COMPOSE_FILE" --env-file "$ENV_FILE" "$@"; }

# Chạy lệnh certbot một lần. Service "certbot" trong compose có entrypoint là vòng lặp gia hạn,
# và `docker compose run` chỉ thay COMMAND chứ không thay entrypoint → phải ghi đè --entrypoint,
# nếu không các tham số (certonly ...) bị bỏ qua và lệnh treo 12 giờ.
certbot_run() { dc run --rm --no-deps --entrypoint certbot certbot "$@"; }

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
  for key in POSTGRES_PASSWORD JWT_ACCESS_SECRET JWT_REFRESH_SECRET ADMIN_PASSWORD SMTP_PASS; do
    val=$(get_env "$key")
    if [ -n "$val" ]; then
      expr+=(-e "s|$(printf '%s' "$val" | sed 's/[][\.*^$|/]/\\&/g')|***|g")
    fi
  done
  if [ ${#expr[@]} -gt 0 ]; then sed "${expr[@]}"; else cat; fi
}
