#!/usr/bin/env bash
# Bảng điều khiển vận hành JobNPH — chạy trên VM qua SSH.
#   sudo /opt/jobnph/infra/scripts/ops.sh status               tổng quan: phiên bản, dịch vụ, CPU/RAM, ổ đĩa, sao lưu, cảnh báo
#   sudo /opt/jobnph/infra/scripts/ops.sh logs [dịch vụ] [1h]   log của api|web|postgres (mặc định api, 1 giờ gần nhất)
#   sudo /opt/jobnph/infra/scripts/ops.sh errors [24h]          chỉ dòng lỗi/cảnh báo của api + web
#   sudo /opt/jobnph/infra/scripts/ops.sh metrics [số dòng]     lịch sử CPU/RAM/ổ đĩa do monitor.sh ghi (5 phút/dòng)
#   sudo /opt/jobnph/infra/scripts/ops.sh test-alert            gửi thử email cảnh báo
# Mọi log in ra đều đi qua redact (che giá trị bí mật trong .env).
set -euo pipefail
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=lib.sh
. "$HERE/lib.sh"

[ -f "$ENV_FILE" ] || die "Chưa có $ENV_FILE — JobNPH chưa được deploy trên máy này"

title() { printf '\n\033[1m== %s ==\033[0m\n' "$*"; }

cmd_status() {
  local domain newest
  domain=$(get_env DOMAIN)
  title "JobNPH ($domain) — phiên bản $(get_env APP_VERSION)"
  printf 'Giờ VN: %s · máy: %s · chạy được: %s\n' "$(TZ=Asia/Ho_Chi_Minh date '+%H:%M %d/%m/%Y')" "$(hostname)" "$(uptime -p)"

  title "Dịch vụ"
  dc ps --format 'table {{.Service}}\t{{.Status}}\t{{.Image}}' 2>&1 | redact

  title "CPU / RAM từng container"
  local ids
  ids=$(dc ps -q)
  # shellcheck disable=SC2086  # tách từng id
  [ -n "$ids" ] && docker stats --no-stream --format 'table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}' $ids

  title "Máy"
  printf 'Tải (1/5/15 phút): %s · số nhân: %s\n' "$(cut -d' ' -f1-3 /proc/loadavg)" "$(nproc)"
  free -h | sed -n '1,2p'
  df -h / | sed -n '1,2p'

  title "Sao lưu"
  newest=$(find "$APP_DIR/backups" -maxdepth 1 -name 'db-*.dump' -type f -printf '%T@ %p\n' 2>/dev/null | sort -rn | head -1 | cut -d' ' -f2-)
  if [ -n "$newest" ]; then
    printf 'Mới nhất: %s (%s, %s)\n' "$(basename "$newest")" "$(du -h "$newest" | cut -f1)" "$(TZ=Asia/Ho_Chi_Minh date -r "$newest" '+%H:%M %d/%m')"
  else
    echo "Chưa có bản sao lưu nào"
  fi

  title "Giám sát (monitor.sh, 5 phút/lần)"
  if [ -s "$APP_DIR/monitor/problems" ]; then
    echo "Đang có vấn đề:"; sed 's/^[^|]*|/  • /' "$APP_DIR/monitor/problems"
  elif [ -f "$APP_DIR/monitor/state" ]; then
    echo "Không có vấn đề. Lần kiểm tra cuối: $(TZ=Asia/Ho_Chi_Minh date -d "@$(sed -n 's/^checked=//p' "$APP_DIR/monitor/state")" '+%H:%M %d/%m')"
  else
    echo "monitor.sh chưa chạy lần nào"
  fi
  [ -f "$APP_DIR/monitor/monitor.log" ] && tail -n 3 "$APP_DIR/monitor/monitor.log"
}

cmd_logs() {
  local svc=${1:-api} since=${2:-1h}
  case "$svc" in api|web|postgres) ;; *) die "Dịch vụ phải là api, web hoặc postgres" ;; esac
  dc logs --no-color --timestamps --since "$since" "$svc" 2>&1 | redact
}

cmd_errors() {
  local since=${1:-24h}
  dc logs --no-color --timestamps --since "$since" api web 2>&1 | grep -E 'ERROR|WARN|\[error\]|\[crit\]|\[emerg\]| 5[0-9]{2} ' | tail -n 200 | redact || echo "Không có lỗi trong $since gần nhất"
}

cmd_metrics() {
  local n=${1:-24} file="$APP_DIR/monitor/metrics.csv"
  [ -f "$file" ] || die "Chưa có số liệu (monitor.sh chưa chạy)"
  { head -1 "$file"; tail -n "$n" "$file" | grep -v '^time_utc'; } |
    if command -v column >/dev/null; then column -t -s,; else cat; fi
}

cmd_test_alert() {
  local to
  to=$(get_env ALERT_EMAIL)
  to=${to:-$(get_env SMTP_USER)}
  send_alert "[JobNPH] Email thử nghiệm từ $(hostname)" \
    "Nếu bạn đọc được email này, cảnh báo của monitor.sh đã hoạt động. $(TZ=Asia/Ho_Chi_Minh date '+%H:%M %d/%m/%Y')"
  log "Đã gửi email thử tới $to"
}

case "${1:-status}" in
  status) cmd_status ;;
  logs) shift; cmd_logs "$@" ;;
  errors) shift; cmd_errors "$@" ;;
  metrics) shift; cmd_metrics "$@" ;;
  test-alert) cmd_test_alert ;;
  *) sed -n '2,8p' "$0"; exit 1 ;;
esac
