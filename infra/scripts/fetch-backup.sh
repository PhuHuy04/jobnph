#!/usr/bin/env bash
# Tải bản sao lưu từ kho ngoài (Object Storage) về VM và giải mã — dùng khi VM cũ hỏng/mất, hoặc
# muốn lấy bản cũ hơn 7 bản đang giữ trên VM.
#   sudo /opt/jobnph/infra/scripts/fetch-backup.sh            → bản mới nhất
#   sudo /opt/jobnph/infra/scripts/fetch-backup.sh list       → liệt kê các bản trên kho
#   sudo /opt/jobnph/infra/scripts/fetch-backup.sh 20261130-1930
# In ra 2 đường dẫn (CSDL, upload) để đưa thẳng vào restore.sh.
set -euo pipefail
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=lib.sh
. "$HERE/lib.sh"
# stdout chỉ dành cho đường dẫn kết quả; mọi thông báo ra stderr.
log() { printf '[jobnph %s] %s\n' "$(date -u +%H:%M:%S)" "$*" >&2; }

offsite_enabled || die "Chưa cấu hình BACKUP_S3_* trong $ENV_FILE"
mkdir -p "$BACKUP_DIR"
umask 077

stamps() { rclone_run lsf "$(offsite_path)" --include 'db-*.dump.enc' | sed -n 's/^db-\(.*\)\.dump\.enc$/\1/p' | sort; }

want=${1:-latest}
if [ "$want" = list ]; then
  stamps
  exit 0
fi
if [ "$want" = latest ]; then
  want=$(stamps | tail -1)
  [ -n "$want" ] || die "Kho chưa có bản sao lưu nào"
fi
[[ "$want" =~ ^[0-9]{8}-[0-9]{4}$ ]] || die "Mốc thời gian không hợp lệ: $want (dạng YYYYMMDD-HHMM)"

out="restore-$want"
rm -rf "${BACKUP_DIR:?}/$out"
mkdir -p "$BACKUP_DIR/$out"
log "Tải bản $want từ $(offsite_path)…"
rclone_run copy "$(offsite_path)" "/data/$out" --include "db-$want.dump.enc" --include "uploads-$want.tar.gz.enc" >&2
[ -f "$BACKUP_DIR/$out/db-$want.dump.enc" ] || die "Không tải được db-$want.dump.enc"

for f in "db-$want.dump" "uploads-$want.tar.gz"; do
  [ -f "$BACKUP_DIR/$out/$f.enc" ] || continue
  decrypt_file "$BACKUP_DIR/$out/$f.enc" "$BACKUP_DIR/$out/$f" || die "Giải mã $f thất bại — sai BACKUP_PASSPHRASE?"
  rm -f "$BACKUP_DIR/$out/$f.enc"
done
[ "$(head -c 5 "$BACKUP_DIR/$out/db-$want.dump")" = PGDMP ] || die "File CSDL sau giải mã không hợp lệ"
log "Đã tải + giải mã vào $BACKUP_DIR/$out"
printf '%s\n' "$BACKUP_DIR/$out/db-$want.dump"
[ -f "$BACKUP_DIR/$out/uploads-$want.tar.gz" ] && printf '%s\n' "$BACKUP_DIR/$out/uploads-$want.tar.gz"
exit 0
