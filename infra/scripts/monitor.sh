#!/usr/bin/env bash
# Giám sát JobNPH + VM. Cron chạy 5 phút/lần (deploy.sh cài /etc/cron.d/jobnph-monitor).
#   - Kiểm tra: container chạy & khỏe, tự khởi động lại (crash), web trả lời qua HTTPS, ổ đĩa, RAM,
#     tải CPU, RAM từng container so với giới hạn, bản sao lưu còn mới, chứng chỉ HTTPS sắp hết hạn.
#   - Có vấn đề MỚI → gửi email ngay; vấn đề kéo dài → nhắc lại mỗi REMIND_HOURS giờ;
#     hết vấn đề → email "đã ổn trở lại". Không spam mỗi 5 phút.
#   - Ghi số liệu (CPU, RAM, ổ đĩa) vào monitor/metrics.csv để xem xu hướng: ops.sh metrics
# Chạy tay: sudo /opt/jobnph/infra/scripts/monitor.sh   (ALERT_DRY_RUN=1: không gửi mail, ghi ra file)
set -uo pipefail   # không dùng -e: một kiểm tra lỗi không được làm dừng các kiểm tra còn lại
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=lib.sh
. "$HERE/lib.sh"

DISK_WARN=${DISK_WARN:-85}              # % ổ đĩa đã dùng
MEM_WARN=${MEM_WARN:-90}                # % RAM của máy đã dùng
LOAD_FACTOR=${LOAD_FACTOR:-2}           # tải trung bình 15 phút > số nhân CPU × hệ số
CONTAINER_MEM_WARN=${CONTAINER_MEM_WARN:-90}  # % RAM container so với mem_limit
BACKUP_MAX_AGE_H=${BACKUP_MAX_AGE_H:-26}
CERT_MIN_DAYS=${CERT_MIN_DAYS:-14}      # Caddy tự gia hạn khi còn 30 ngày; < 14 ngày nghĩa là gia hạn đang hỏng
REMIND_HOURS=${REMIND_HOURS:-6}
METRICS_KEEP=${METRICS_KEEP:-4032}      # 14 ngày × 288 lượt/ngày

STATE_DIR="$APP_DIR/monitor"
mkdir -p "$STATE_DIR"
LOG_FILE="$STATE_DIR/monitor.log"
STATE_FILE="$STATE_DIR/state"
METRICS_FILE="$STATE_DIR/metrics.csv"
DOMAIN=${DOMAIN:-$(get_env DOMAIN)}

mlog() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*" >> "$LOG_FILE"; }

# Không chạy chồng 2 lượt; đang deploy (container đang được thay) thì bỏ qua lượt này.
exec 8>"$STATE_DIR/.lock"
flock -n 8 || exit 0
if [ -e "$DEPLOY_LOCK" ] && ! flock -n "$DEPLOY_LOCK" true; then
  mlog "đang deploy — bỏ qua"
  exit 0
fi

problems=()
problem() { problems+=("$1|$2"); }

# ---------- 1. Container: đang chạy, khỏe, không tự khởi động lại ----------
check_containers() {
  local svc ids id status health restarts prev_file prev
  for svc in postgres api web; do
    ids=$(dc ps -q "$svc" 2>/dev/null)
    if [ -z "$ids" ]; then
      problem "down-$svc" "Dịch vụ $svc không chạy"
      continue
    fi
    for id in $ids; do
      read -r status health restarts < <(docker inspect -f '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}} {{.RestartCount}}' "$id" 2>/dev/null)
      [ "${status:-}" = running ] || problem "down-$svc" "Dịch vụ $svc đang ở trạng thái '${status:-?}'"
      [ "${health:-}" = unhealthy ] && problem "unhealthy-$svc" "Dịch vụ $svc báo không khỏe (healthcheck lỗi)"
      prev_file="$STATE_DIR/restarts-${id:0:12}"
      prev=$(cat "$prev_file" 2>/dev/null || echo 0)
      if [ "${restarts:-0}" -gt "$prev" ]; then
        problem "restart-$svc" "Dịch vụ $svc vừa tự khởi động lại (tổng ${restarts} lần) — có thể bị crash hoặc hết RAM"
      fi
      echo "${restarts:-0}" > "$prev_file"
    done
  done
  # Dọn bộ đếm của container không còn tồn tại.
  find "$STATE_DIR" -maxdepth 1 -name 'restarts-*' -mmin +1440 -delete 2>/dev/null
}

# ---------- 2. Web trả lời đúng đường người dùng đi: Caddy (HTTPS) → Nginx → API → Postgres ----------
check_http() {
  local _ args=(--resolve "$DOMAIN:443:127.0.0.1")
  [ "${TLS_INTERNAL:-0}" = "1" ] && args+=(-k)
  for _ in 1 2 3; do
    curl -fsS --max-time 10 "${args[@]}" "https://$DOMAIN/api/v1/health" 2>/dev/null | grep -q '"status":"ok"' && return 0
    sleep 5
  done
  problem "http" "https://$DOMAIN/api/v1/health không trả lời đúng (đã thử 3 lần)"
}

# ---------- 3. Tài nguyên máy ----------
disk_pct() { df -P "$1" 2>/dev/null | awk 'NR == 2 { gsub(/%/, "", $5); print $5 }'; }
mem_pct() { awk '/^MemTotal:/ { t = $2 } /^MemAvailable:/ { a = $2 } END { if (t) printf "%d", (t - a) * 100 / t }' /proc/meminfo; }

check_resources() {
  local disk docker_root docker_disk mem load15 cores max_load
  disk=$(disk_pct /)
  [ "${disk:-0}" -ge "$DISK_WARN" ] && problem "disk" "Ổ đĩa / đã dùng ${disk}% (ngưỡng ${DISK_WARN}%)"
  docker_root=$(docker info -f '{{.DockerRootDir}}' 2>/dev/null)
  if [ -n "$docker_root" ]; then
    docker_disk=$(disk_pct "$docker_root")
    [ "${docker_disk:-0}" -ge "$DISK_WARN" ] && problem "disk-docker" "Ổ chứa Docker ($docker_root) đã dùng ${docker_disk}%"
  fi
  mem=$(mem_pct)
  [ "${mem:-0}" -ge "$MEM_WARN" ] && problem "mem" "RAM của máy đã dùng ${mem}% (ngưỡng ${MEM_WARN}%)"
  load15=$(awk '{ print $3 }' /proc/loadavg)
  cores=$(nproc)
  max_load=$((cores * LOAD_FACTOR))
  if awk -v l="$load15" -v m="$max_load" 'BEGIN { exit !(l > m) }'; then
    problem "load" "Tải CPU trung bình 15 phút = $load15 (máy có $cores nhân)"
  fi
  # Số liệu cho ops.sh metrics: thời điểm, tải 1/15 phút, %RAM, %đĩa, RAM từng container.
  local stats
  stats=$(container_mem | awk '{ printf "%s%s=%s", (NR > 1 ? " " : ""), $1, $2 }')
  [ -f "$METRICS_FILE" ] || echo "time_utc,load1,load15,mem_pct,disk_pct,containers_mem_pct" > "$METRICS_FILE"
  printf '%s,%s,%s,%s,%s,%s\n' "$(date -u +%FT%TZ)" "$(awk '{ print $1 }' /proc/loadavg)" "$load15" "$mem" "$disk" "$stats" >> "$METRICS_FILE"
  if [ "$(wc -l < "$METRICS_FILE")" -gt $((METRICS_KEEP + 200)) ]; then
    { head -1 "$METRICS_FILE"; tail -n "$METRICS_KEEP" "$METRICS_FILE"; } > "$METRICS_FILE.tmp" && mv "$METRICS_FILE.tmp" "$METRICS_FILE"
  fi
}

# "<dịch vụ> <%RAM so với giới hạn>" cho từng container của JobNPH.
container_mem() {
  local ids
  ids=$(dc ps -q 2>/dev/null)
  [ -n "$ids" ] || return 0
  # shellcheck disable=SC2086  # tách từng id
  docker stats --no-stream --format '{{.Name}} {{.MemPerc}}' $ids 2>/dev/null |
    sed -E "s/^${APP_NAME}-([a-z]+)-[0-9]+ /\\1 /; s/%\$//"
}

check_container_mem() {
  local name pct
  while read -r name pct; do
    [ -n "$pct" ] || continue
    if awk -v p="$pct" -v w="$CONTAINER_MEM_WARN" 'BEGIN { exit !(p >= w) }'; then
      problem "cmem-$name" "Container $name dùng ${pct}% giới hạn RAM — sắp bị hệ thống tắt vì hết RAM"
    fi
  done < <(container_mem)
}

# ---------- 4. Sao lưu còn mới ----------
check_backup() {
  local newest age_h cron=/etc/cron.d/jobnph-backup
  newest=$(find "$APP_DIR/backups" -maxdepth 1 -name 'db-*.dump' -type f -printf '%T@\n' 2>/dev/null | sort -rn | head -1)
  if [ -z "$newest" ]; then
    # Chưa có bản nào: chỉ báo khi lịch sao lưu đã cài hơn BACKUP_MAX_AGE_H giờ.
    if [ -f "$cron" ] && [ $(($(date +%s) - $(stat -c %Y "$cron"))) -gt $((BACKUP_MAX_AGE_H * 3600)) ]; then
      problem "backup" "Chưa có bản sao lưu CSDL nào dù lịch sao lưu đã cài"
    fi
    return 0
  fi
  age_h=$(( ($(date +%s) - ${newest%.*}) / 3600 ))
  [ "$age_h" -ge "$BACKUP_MAX_AGE_H" ] && problem "backup" "Bản sao lưu CSDL mới nhất đã ${age_h} giờ tuổi (xem backups/backup.log)"

  # Bản ngoài máy (nếu đã cấu hình): lần đẩy thành công gần nhất.
  if [ -n "$(get_env BACKUP_S3_BUCKET)" ]; then
    local ok="$APP_DIR/backups/.offsite-ok"
    if [ ! -f "$ok" ] || [ $(( ($(date +%s) - $(stat -c %Y "$ok")) / 3600 )) -ge "$BACKUP_MAX_AGE_H" ]; then
      problem "backup-offsite" "Chưa đẩy được bản sao lưu ra kho ngoài trong ${BACKUP_MAX_AGE_H} giờ qua (xem backups/backup.log)"
    fi
  fi
  # Kiểm tra khôi phục hằng tuần (verify-backup.sh): quá 8 ngày chưa có lần đạt → báo.
  local verified="$APP_DIR/backups/.verify-ok" vcron=/etc/cron.d/jobnph-verify-backup
  if [ -f "$vcron" ] && [ $(($(date +%s) - $(stat -c %Y "$vcron"))) -gt $((8 * 86400)) ]; then
    if [ ! -f "$verified" ] || [ $(( ($(date +%s) - $(stat -c %Y "$verified")) / 86400 )) -ge 8 ]; then
      problem "backup-verify" "Hơn 8 ngày chưa có lần kiểm tra khôi phục bản sao lưu thành công (verify-backup.sh)"
    fi
  fi
}

# ---------- 5. Chứng chỉ HTTPS ----------
check_cert() {
  [ "${TLS_INTERNAL:-0}" = "1" ] && return 0
  local end end_s days
  end=$(echo | timeout 10 openssl s_client -connect 127.0.0.1:443 -servername "$DOMAIN" 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)
  if [ -z "$end" ]; then
    problem "cert" "Không đọc được chứng chỉ HTTPS của $DOMAIN"
    return 0
  fi
  end_s=$(date -d "$end" +%s 2>/dev/null) || return 0
  days=$(( (end_s - $(date +%s)) / 86400 ))
  [ "$days" -lt "$CERT_MIN_DAYS" ] && problem "cert" "Chứng chỉ HTTPS của $DOMAIN còn $days ngày (Caddy lẽ ra đã tự gia hạn)"
}

check_containers
check_http
check_resources
check_container_mem
check_backup
check_cert

# ---------- Thông báo: chỉ khi trạng thái đổi, hoặc nhắc lại khi lỗi kéo dài ----------
now=$(date +%s)
current=$(printf '%s\n' "${problems[@]+"${problems[@]}"}" | sed '/^$/d' | sort -u)
current_keys=$(printf '%s\n' "$current" | cut -d'|' -f1 | sed '/^$/d' | tr '\n' ' ')
prev_keys=$(sed -n 's/^keys=//p' "$STATE_FILE" 2>/dev/null)
last_alert=$(sed -n 's/^last_alert=//p' "$STATE_FILE" 2>/dev/null)
last_alert=${last_alert:-0}
vn_time=$(TZ=Asia/Ho_Chi_Minh date '+%H:%M %d/%m/%Y')
host=$(hostname)

if [ -n "$current_keys" ]; then
  list=$(printf '%s\n' "$current" | cut -d'|' -f2- | sed 's/^/  • /')
  mlog "VẤN ĐỀ: $current_keys"
  if [ "$current_keys" != "$prev_keys" ] || [ $((now - last_alert)) -ge $((REMIND_HOURS * 3600)) ]; then
    count=$(printf '%s\n' "$current" | sed '/^$/d' | wc -l)
    body=$(printf 'JobNPH (%s) trên máy %s — %s (giờ VN)\n\n%s vấn đề:\n%s\n\nXem nhanh:  sudo %s/infra/scripts/ops.sh status\nLog lỗi:    sudo %s/infra/scripts/ops.sh errors\nHướng dẫn xử lý: docs/van-hanh.md trong repo.\n' \
      "$DOMAIN" "$host" "$vn_time" "$count" "$list" "$APP_DIR" "$APP_DIR")
    if send_alert "[JobNPH] Cảnh báo: $count vấn đề trên $DOMAIN" "$body"; then
      last_alert=$now
      mlog "đã gửi cảnh báo"
    fi
  fi
elif [ -n "$prev_keys" ]; then
  mlog "đã ổn trở lại (trước đó: $prev_keys)"
  send_alert "[JobNPH] Đã ổn trở lại: $DOMAIN" \
    "$(printf 'JobNPH (%s) đã hết vấn đề lúc %s (giờ VN).\nTrước đó: %s\n' "$DOMAIN" "$vn_time" "$prev_keys")" || true
  last_alert=0
fi

printf 'keys=%s\nlast_alert=%s\nchecked=%s\n' "$current_keys" "$last_alert" "$now" > "$STATE_FILE.tmp" && mv "$STATE_FILE.tmp" "$STATE_FILE"
printf '%s\n' "$current" > "$STATE_DIR/problems"

# Log của monitor không bao giờ phình: giữ 2000 dòng cuối.
if [ "$(wc -l < "$LOG_FILE" 2>/dev/null || echo 0)" -gt 2500 ]; then
  tail -n 2000 "$LOG_FILE" > "$LOG_FILE.tmp" && mv "$LOG_FILE.tmp" "$LOG_FILE"
fi
[ -z "$current_keys" ]
