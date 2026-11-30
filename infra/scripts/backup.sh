#!/usr/bin/env bash
# Sao lưu CSDL + file upload (CV, logo...). Cron chạy mỗi đêm 02:30 giờ VN.
#   1. Trên VM: giữ KEEP bản mới nhất (mặc định 7) trong /opt/jobnph/backups (quyền 600).
#   2. Ra ngoài máy (nếu cấu hình BACKUP_S3_*): MÃ HÓA bằng BACKUP_PASSPHRASE rồi đẩy lên Object Storage,
#      giữ BACKUP_REMOTE_KEEP_DAYS ngày (mặc định 30). VM hỏng/mất vẫn khôi phục được — xem docs/van-hanh.md.
# Lỗi ở bất kỳ bước nào → email cảnh báo (send_alert) + exit ≠ 0.
# Chạy tay: sudo /opt/jobnph/infra/scripts/backup.sh
set -Eeuo pipefail   # -E: lỗi trong hàm cũng kích hoạt trap ERR
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=lib.sh
. "$HERE/lib.sh"

DIR="$BACKUP_DIR"
KEEP=${KEEP:-7}
stamp=$(date -u +%Y%m%d-%H%M)
mkdir -p "$DIR"
umask 077

on_error() {
  local line=$1
  log "LỖI ở dòng $line — bản sao lưu $stamp KHÔNG hoàn tất"
  send_alert "[JobNPH] Sao lưu THẤT BẠI ($stamp)" \
    "backup.sh lỗi ở dòng $line lúc $(TZ=Asia/Ho_Chi_Minh date '+%H:%M %d/%m/%Y') (giờ VN). Xem: sudo tail -50 $DIR/backup.log" || true
  rm -rf "$DIR/.offsite"
}
trap 'on_error $LINENO' ERR

# Log của cron không phình mãi: giữ 2000 dòng cuối.
if [ -f "$DIR/backup.log" ] && [ "$(wc -l < "$DIR/backup.log")" -gt 2500 ]; then
  tail -n 2000 "$DIR/backup.log" > "$DIR/backup.log.tmp" && mv "$DIR/backup.log.tmp" "$DIR/backup.log"
fi

log "Sao lưu CSDL…"
# shellcheck disable=SC2016  # biến được mở rộng bên trong container
dc exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$DIR/db-$stamp.dump.tmp"
# File dump hợp lệ luôn bắt đầu bằng "PGDMP"; dump rỗng/hỏng thì dừng ngay, không ghi đè bản tốt.
[ "$(head -c 5 "$DIR/db-$stamp.dump.tmp")" = PGDMP ] || { rm -f "$DIR/db-$stamp.dump.tmp"; false; }
mv "$DIR/db-$stamp.dump.tmp" "$DIR/db-$stamp.dump"

log "Sao lưu file upload…"
dc run --rm --no-deps -T --entrypoint tar api czf - -C /data uploads > "$DIR/uploads-$stamp.tar.gz.tmp"
gzip -t "$DIR/uploads-$stamp.tar.gz.tmp"
mv "$DIR/uploads-$stamp.tar.gz.tmp" "$DIR/uploads-$stamp.tar.gz"

# Xóa bản cũ, chỉ giữ $KEEP bản mới nhất của mỗi loại.
for kind in db uploads; do
  find "$DIR" -maxdepth 1 -name "$kind-*" -type f -printf '%T@ %p\n' | sort -rn | tail -n +$((KEEP + 1)) | cut -d' ' -f2- | xargs -r rm -f
done
log "Trên VM: $DIR/db-$stamp.dump ($(du -h "$DIR/db-$stamp.dump" | cut -f1)), uploads-$stamp.tar.gz ($(du -h "$DIR/uploads-$stamp.tar.gz" | cut -f1))"

if ! offsite_enabled; then
  log "Chưa cấu hình sao lưu ra ngoài máy (BACKUP_S3_*) — chỉ có bản trên VM"
  exit 0
fi

# Không bao giờ đẩy dữ liệu cá nhân ra ngoài ở dạng chưa mã hóa.
[ -n "$(get_env BACKUP_PASSPHRASE)" ] || { log "Có BACKUP_S3_BUCKET nhưng thiếu BACKUP_PASSPHRASE — từ chối đẩy bản chưa mã hóa"; false; }

log "Mã hóa + đẩy lên $(offsite_path)…"
rm -rf "$DIR/.offsite"
mkdir -p "$DIR/.offsite"
for f in "db-$stamp.dump" "uploads-$stamp.tar.gz"; do
  encrypt_file "$DIR/$f" "$DIR/.offsite/$f.enc"
done
# rclone so khớp kích thước + MD5 của từng file sau khi tải lên.
rclone_run copy /data/.offsite "$(offsite_path)" --retries 5 --low-level-retries 10 --stats-log-level NOTICE
# Xác nhận lại bằng cách liệt kê trên kho.
listing=$(rclone_run lsf "$(offsite_path)" --include "*-$stamp.*.enc")
for f in "db-$stamp.dump.enc" "uploads-$stamp.tar.gz.enc"; do
  printf '%s\n' "$listing" | grep -qxF "$f" || { log "Không thấy $f trên kho sau khi tải lên"; false; }
done
rm -rf "$DIR/.offsite"

keep_days=$(get_env BACKUP_REMOTE_KEEP_DAYS)
keep_days=${keep_days:-30}
log "Xóa bản trên kho cũ hơn $keep_days ngày…"
rclone_run delete "$(offsite_path)" --min-age "${keep_days}d" --include "*.enc"
touch "$DIR/.offsite-ok"
log "Xong: đã có bản $stamp trên VM và trên kho ngoài (đã mã hóa)"
