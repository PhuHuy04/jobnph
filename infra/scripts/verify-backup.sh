#!/usr/bin/env bash
# Kiểm tra bản sao lưu KHÔI PHỤC ĐƯỢC THẬT — không chỉ là "có file". Cron chạy mỗi tuần (CN 03:30 giờ VN).
#   1. Lấy bản mới nhất: từ kho ngoài (tải về + giải mã — thử cả chuỗi khôi phục khi mất VM) nếu đã cấu hình,
#      không thì bản trên VM. Ép dùng bản trên VM: verify-backup.sh --local
#   2. Khôi phục vào một Postgres TẠM (container riêng, không mạng, xóa ngay sau đó) — không đụng CSDL thật.
#   3. Kiểm tra: khôi phục không lỗi, có bảng migrations/users/jobs, có dữ liệu; file upload giải nén được.
# Lỗi → email cảnh báo. Thành công → ghi backups/.verify-ok (monitor.sh báo nếu quá 8 ngày chưa kiểm tra).
set -Eeuo pipefail
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=lib.sh
. "$HERE/lib.sh"

umask 077
work="$BACKUP_DIR/.verify"
pg="jobnph-verify-$$"
source_kind=local
[ "${1:-}" != "--local" ] && offsite_enabled && source_kind=remote

cleanup() { docker rm -f "$pg" >/dev/null 2>&1 || true; rm -rf "$work"; }
fail_verify() {
  log "KIỂM TRA SAO LƯU THẤT BẠI: $*"
  send_alert "[JobNPH] Kiểm tra bản sao lưu THẤT BẠI" \
    "verify-backup.sh ($source_kind) lúc $(TZ=Asia/Ho_Chi_Minh date '+%H:%M %d/%m/%Y') (giờ VN): $*
Bản sao lưu có thể KHÔNG khôi phục được. Xem docs/van-hanh.md mục Sao lưu." || true
  rm -f "$BACKUP_DIR/.verify-ok"
  exit 1
}
trap cleanup EXIT
trap 'fail_verify "lỗi ở dòng $LINENO"' ERR
rm -rf "$work"
mkdir -p "$work"

# ---------- 1. Lấy bản sao lưu ----------
if [ "$source_kind" = remote ]; then
  stamp=$(rclone_run lsf "$(offsite_path)" --include 'db-*.dump.enc' | sed -n 's/^db-\(.*\)\.dump\.enc$/\1/p' | sort | tail -1)
  [ -n "$stamp" ] || fail_verify "kho ngoài chưa có bản sao lưu nào"
  log "Tải bản $stamp từ kho ngoài…"
  rclone_run copy "$(offsite_path)" /data/.verify --include "db-$stamp.dump.enc" --include "uploads-$stamp.tar.gz.enc"
  decrypt_file "$work/db-$stamp.dump.enc" "$work/db.dump" || fail_verify "không giải mã được db-$stamp.dump.enc (sai BACKUP_PASSPHRASE?)"
  if [ -f "$work/uploads-$stamp.tar.gz.enc" ]; then
    decrypt_file "$work/uploads-$stamp.tar.gz.enc" "$work/uploads.tar.gz" || fail_verify "không giải mã được file upload"
  fi
else
  db=$(find "$BACKUP_DIR" -maxdepth 1 -name 'db-*.dump' -type f -printf '%T@ %p\n' | sort -rn | head -1 | cut -d' ' -f2-)
  [ -n "$db" ] || fail_verify "chưa có bản sao lưu nào trên VM"
  stamp=$(basename "$db" .dump); stamp=${stamp#db-}
  cp "$db" "$work/db.dump"
  [ -f "$BACKUP_DIR/uploads-$stamp.tar.gz" ] && cp "$BACKUP_DIR/uploads-$stamp.tar.gz" "$work/uploads.tar.gz"
fi
[ "$(head -c 5 "$work/db.dump")" = PGDMP ] || fail_verify "file CSDL không phải bản pg_dump hợp lệ"

# ---------- 2. Khôi phục vào Postgres tạm (cùng image với production) ----------
image=$(docker inspect -f '{{.Config.Image}}' "$(dc ps -q postgres | head -1)" 2>/dev/null || echo postgres:17-alpine)
log "Khôi phục bản $stamp vào Postgres tạm ($image)…"
docker run -d --name "$pg" --network none -e POSTGRES_PASSWORD=verify -e POSTGRES_DB=verify --memory 512m "$image" >/dev/null
# Hỏi qua TCP: lúc khởi tạo, image Postgres chạy một server tạm chỉ nghe socket nội bộ rồi khởi động lại;
# chỉ server thật mới nghe 127.0.0.1 → tránh khôi phục nhầm vào server tạm.
ready=0
for _ in $(seq 1 90); do
  if docker exec "$pg" pg_isready -h 127.0.0.1 -U postgres -d verify -q 2>/dev/null; then ready=1; break; fi
  sleep 1
done
[ "$ready" = 1 ] || fail_verify "Postgres tạm không khởi động được"
docker exec -i "$pg" pg_restore -U postgres -d verify --no-owner --no-privileges --exit-on-error < "$work/db.dump" \
  || fail_verify "pg_restore báo lỗi"

# ---------- 3. Kiểm tra nội dung ----------
q() { docker exec "$pg" psql -U postgres -d verify -tAc "$1"; }
migrations=$(q "SELECT count(*) FROM migrations")
users=$(q "SELECT count(*) FROM users")
jobs=$(q "SELECT count(*) FROM jobs")
companies=$(q "SELECT count(*) FROM companies")
[ "${migrations:-0}" -gt 0 ] || fail_verify "bảng migrations rỗng"
[ "${users:-0}" -gt 0 ] || fail_verify "không có user nào"
summary="bản $stamp ($source_kind): $migrations migration, $users user, $companies công ty, $jobs tin"

if [ -f "$work/uploads.tar.gz" ]; then
  tar tzf "$work/uploads.tar.gz" > "$work/uploads.list" || fail_verify "file upload hỏng, không giải nén được"
  files=$(grep -vc '/$' "$work/uploads.list" || true)
  summary="$summary, $files file upload"
fi

printf '%s %s\n' "$(date -u +%FT%TZ)" "$summary" > "$BACKUP_DIR/.verify-ok"
log "Bản sao lưu khôi phục được: $summary"
