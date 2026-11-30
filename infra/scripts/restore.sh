#!/usr/bin/env bash
# Khôi phục CSDL (và tùy chọn file upload) từ bản sao lưu. GHI ĐÈ dữ liệu hiện tại!
# Dùng: sudo /opt/jobnph/infra/scripts/restore.sh /opt/jobnph/backups/db-YYYYMMDD-HHMM.dump [uploads-....tar.gz]
# Bản trên kho ngoài: sudo /opt/jobnph/infra/scripts/restore.sh $(sudo /opt/jobnph/infra/scripts/fetch-backup.sh)
set -euo pipefail
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=lib.sh
. "$HERE/lib.sh"

db=${1:?Dùng: restore.sh <file .dump> [file uploads .tar.gz]}
uploads=${2:-}
[ -f "$db" ] || die "Không thấy $db"
[ -z "$uploads" ] || [ -f "$uploads" ] || die "Không thấy $uploads"
[ "$(head -c 5 "$db")" = PGDMP ] || die "$db không phải bản pg_dump hợp lệ (file .enc? dùng fetch-backup.sh để giải mã)"
[ -z "$uploads" ] || gzip -t "$uploads" || die "$uploads bị hỏng"

if [ "${FORCE:-0}" != "1" ]; then
  read -r -p "Dữ liệu hiện tại sẽ bị GHI ĐÈ. Gõ 'khoi phuc' để tiếp tục: " answer
  [ "$answer" = "khoi phuc" ] || die "Đã hủy"
fi

log "Dừng API trong lúc khôi phục…"
dc stop api
log "Khôi phục CSDL từ $db…"
# shellcheck disable=SC2016  # biến được mở rộng bên trong container
dc exec -T postgres sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner' < "$db"
if [ -n "$uploads" ]; then
  log "Khôi phục file upload từ $uploads…"
  dc run --rm --no-deps -T --entrypoint sh api -c 'rm -rf /data/uploads/* && tar xzf - -C /data' < "$uploads"
fi
dc start api
log "Xong. Kiểm tra: curl -s https://\$DOMAIN/api/v1/health"
