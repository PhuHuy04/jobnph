#!/usr/bin/env bash
# Sao lưu CSDL + file upload (CV, logo...). Cron chạy mỗi đêm; giữ 7 bản mới nhất.
# Chạy tay: sudo /opt/jobnph/infra/scripts/backup.sh
set -euo pipefail
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
# shellcheck source=lib.sh
. "$HERE/lib.sh"

DIR="$APP_DIR/backups"
KEEP=${KEEP:-7}
stamp=$(date -u +%Y%m%d-%H%M)
mkdir -p "$DIR"
umask 077

log "Sao lưu CSDL…"
# shellcheck disable=SC2016  # biến được mở rộng bên trong container
dc exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$DIR/db-$stamp.dump.tmp"
mv "$DIR/db-$stamp.dump.tmp" "$DIR/db-$stamp.dump"

log "Sao lưu file upload…"
dc run --rm --no-deps -T --entrypoint tar api czf - -C /data uploads > "$DIR/uploads-$stamp.tar.gz.tmp"
mv "$DIR/uploads-$stamp.tar.gz.tmp" "$DIR/uploads-$stamp.tar.gz"

# Xóa bản cũ, chỉ giữ $KEEP bản mới nhất của mỗi loại.
for kind in db uploads; do
  find "$DIR" -maxdepth 1 -name "$kind-*" -type f -printf '%T@ %p\n' | sort -rn | tail -n +$((KEEP + 1)) | cut -d' ' -f2- | xargs -r rm -f
done
log "Xong: $DIR/db-$stamp.dump, $DIR/uploads-$stamp.tar.gz"
