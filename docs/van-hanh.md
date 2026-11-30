# Vận hành JobNPH

Tài liệu cho người vận hành `https://jobnph.click`. Mọi lệnh `ops.sh` chạy trên VM qua SSH.

## 1. Giám sát

JobNPH được giám sát từ 3 phía. Mỗi phía bắt được một loại sự cố mà các phía còn lại không bắt được.

| Lớp | Chạy ở đâu | Bắt được | Báo bằng |
|---|---|---|---|
| **Uptime** (`.github/workflows/uptime.yml`) | GitHub Actions, 15 phút/lần | Cả VM chết, mất mạng, DNS hoặc chứng chỉ hỏng | Issue nhãn `incident`, kèm email của GitHub |
| **monitor.sh** (cron trên VM) | VM, 5 phút/lần | Container chết, crash, hết RAM, đầy ổ đĩa, CPU quá tải, quá hạn sao lưu, chứng chỉ sắp hết hạn | Email qua Gmail (SMTP của web) |
| **Sentry** (tùy chọn) | Trong API và trình duyệt | Lỗi code: lỗi 500 ở API, lỗi JavaScript trên trình duyệt người dùng | Email của Sentry, kèm stack trace |

### Bật theo dõi lỗi Sentry (miễn phí, khoảng 5 phút)

1. Đăng ký tại <https://sentry.io> (gói Developer miễn phí).
2. Tạo 2 project:
   - **Node.js** đặt tên `jobnph-api`;
   - **React** đặt tên `jobnph-web`.
3. Ở mỗi project, vào Settings → Client Keys (DSN) và copy DSN.
4. Vào GitHub → Settings → Secrets and variables → Actions và thêm 2 secret:
   - `SENTRY_DSN`: DSN của `jobnph-api`;
   - `SENTRY_DSN_WEB`: DSN của `jobnph-web`.
5. Lần deploy tiếp theo sẽ tự bật Sentry. Kiểm tra bằng cách mở web, F12 → Console và gõ `window.__JOBNPH_CONFIG__`: phải thấy DSN.

Dữ liệu cá nhân bị gỡ trước khi gửi đi: body của request (có thể chứa mật khẩu), cookie, header đăng nhập, query string (token đặt lại mật khẩu), email và IP. Sentry chỉ ghi lỗi, không đo hiệu năng, không quay lại phiên người dùng.

Muốn tắt Sentry thì xóa 2 secret trên GitHub, rồi xóa dòng `SENTRY_DSN` và `SENTRY_DSN_WEB` trong `/opt/jobnph/.env` trên VM.

### Email cảnh báo của monitor.sh

- Mặc định gửi về `SMTP_USER` (chính Gmail gửi mail của web). Muốn gửi về địa chỉ khác thì thêm secret `ALERT_EMAIL`.
- Gửi thử: `sudo /opt/jobnph/infra/scripts/ops.sh test-alert`.
- Quy tắc gửi, để không bị spam:
  - phát hiện vấn đề **mới** thì gửi ngay;
  - vấn đề còn kéo dài thì nhắc lại 6 giờ/lần;
  - hết vấn đề thì gửi một email "đã ổn trở lại".
- Trong lúc deploy, monitor bỏ qua lượt kiểm tra để không báo nhầm khi container đang được thay.
- Ngưỡng có thể chỉnh bằng biến môi trường trong `/etc/cron.d/jobnph-monitor`:
  - `DISK_WARN` (mặc định 85%);
  - `MEM_WARN` (90%);
  - `LOAD_FACTOR` (2 × số nhân CPU);
  - `CONTAINER_MEM_WARN` (90% giới hạn RAM của container);
  - `BACKUP_MAX_AGE_H` (26 giờ);
  - `CERT_MIN_DAYS` (14 ngày).

### Uptime: thêm UptimeRobot (tùy chọn, báo nhanh hơn)

Workflow Uptime của GitHub chạy 15 phút/lần, đôi khi bị GitHub xếp hàng chậm. Muốn biết trong vòng 5 phút thì làm thêm:

1. Đăng ký <https://uptimerobot.com> (miễn phí 50 monitor).
2. Tạo monitor loại **Keyword**:
   - URL: `https://jobnph.click/api/v1/health`;
   - Keyword: `"status":"ok"`;
   - Interval: 5 phút.
3. Bật thông báo qua email hoặc app điện thoại.

## 2. Xem tình trạng và log

```bash
sudo /opt/jobnph/infra/scripts/ops.sh status          # phiên bản, dịch vụ, CPU/RAM từng container, ổ đĩa, sao lưu, cảnh báo
sudo /opt/jobnph/infra/scripts/ops.sh logs api 30m    # log API 30 phút gần nhất (api | web | postgres)
sudo /opt/jobnph/infra/scripts/ops.sh errors 24h      # chỉ dòng lỗi/cảnh báo của API + Nginx
sudo /opt/jobnph/infra/scripts/ops.sh metrics 288     # CPU/RAM/ổ đĩa 24 giờ qua (5 phút/dòng)
```

- Log của container xoay vòng: mỗi dịch vụ giữ tối đa 3 file × 10 MB, nên không bao giờ làm đầy ổ đĩa.
- Mọi log in ra qua `ops.sh` đều đã che giá trị bí mật của `.env`.
- Phiên bản đang chạy (mã commit) hiện ở 3 nơi:
  - `GET /api/v1/health` (trường `version`);
  - `window.__JOBNPH_CONFIG__.version` trên trình duyệt;
  - dòng đầu của `ops.sh status`.

## 3. Deploy không gián đoạn và rollback

### Deploy thay container thế nào

`deploy.sh` thay **API trước, web sau**, mỗi dịch vụ theo kiểu blue/green trên cùng một máy:

1. Bật container mới **song song** với container cũ. Cả hai cùng tên mạng (`jobnph-api` hoặc `jobnph-web`).
2. Chờ container mới báo **healthy**. Healthcheck của web đi qua chính Nginx tới API, nên "healthy" nghĩa là đã phục vụ được request thật.
3. Chờ 7 giây để Nginx (hỏi lại DNS 5 giây/lần) biết IP mới, rồi **tắt êm** container cũ (`docker stop -t 30`: xử lý nốt request đang chạy).
4. Request lỡ tới container cũ đúng lúc nó tắt sẽ được tự động thử lại:
   - Nginx thử IP còn lại khi không kết nối được (`proxy_next_upstream`). Chỉ thử khi request chưa được gửi đi, nên POST không bao giờ bị gửi 2 lần.
   - Caddy thử lại tới 10 giây (`lb_try_duration`).
5. Container mới **không khỏe** thì nó bị xóa, container cũ vẫn chạy, `.env` được trả về image cũ và deploy báo lỗi. Người dùng không thấy gì.

File JS/CSS của các bản trước được giữ 30 ngày trong volume `web-assets`. Vì vậy tab mở từ trước khi deploy vẫn chuyển trang được, và trong lúc thay container, container cũ vẫn phục vụ được file của bản mới (và ngược lại). Nếu một tab vẫn thiếu file, trang tự tải lại một lần để lấy bản mới.

Trong vài giây chạy song song cần biết thêm 3 điều:

- Kết nối realtime (Socket.IO) tới container cũ bị ngắt khi nó tắt, và trình duyệt tự kết nối lại sau 1–2 giây. Thông báo phát ra đúng trong khoảng đó vẫn nằm trong danh sách thông báo (lưu ở CSDL), chỉ không bật lên tức thì.
- 2 tác vụ định kỳ của API (chuyển tin quá hạn sang EXPIRED mỗi giờ, dọn token cũ lúc 3h sáng) có thể chạy ở cả 2 container. Cả hai đều idempotent: chạy 2 lần cho cùng kết quả.
- Bộ đếm chặn dò mật khẩu nằm trong RAM của từng container, nên được đếm lại từ đầu sau mỗi lần deploy.

Bài chạy thử trên CI (`deploy-local.sh`) gọi web 5 lần/giây trong suốt lần deploy thứ 2 và yêu cầu **0 request lỗi**. Bài này cũng thử deploy một image hỏng và yêu cầu bản cũ vẫn phục vụ.

Ngoại lệ: thay **Postgres** (đổi phiên bản image hoặc cấu hình của nó) thì vẫn gián đoạn vài giây. Việc này hiếm, nên báo trước trong PR.

### Quay lại bản cũ (rollback)

1. GitHub → **Actions → Rollback → Run workflow**.
2. Nhập **mã commit** muốn quay lại và **lý do**. Mã commit lấy ở trang Commits của `main`, hoặc ở bình luận "Deploy" trên commit đã chạy tốt.
3. Duyệt ở environment `production` như deploy thường.

Rollback **không build lại**: dùng đúng image đã build và đã chạy thử của commit đó trên GHCR, nên chỉ mất vài phút. Sau khi deploy xong, workflow kiểm tra `/api/v1/health` trả đúng `version` của commit đó và chạy lại Playwright trên web thật.

Rollback **không hoàn tác migration** (xem quy tắc migration trong CONTRIBUTING.md). Sau khi rollback, sửa lỗi bằng một PR mới như bình thường.

### Staging: thử bản mới trước khi lên production

`https://staging.jobnph.click` là một bản JobNPH **riêng** chạy trên cùng máy chủ. Nó có CSDL, file upload, `.env` và bí mật riêng (thư mục `/opt/jobnph-staging`, compose project `jobnph-staging`), chỉ chứa dữ liệu demo.

| | Production | Staging |
|---|---|---|
| Khi nào deploy | Sau khi staging đạt + bạn duyệt | Tự động ngay sau khi merge |
| Xem trang | Ai cũng xem được | Cần tên + mật khẩu (basic auth). API và Socket.IO không cần, vì đã có đăng nhập JWT riêng |
| Công cụ tìm kiếm | Được index | `X-Robots-Tag: noindex`, không có `www.` |
| Email | Gửi thật | **Không gửi** (`MAIL_DISABLED`), chỉ ghi log |
| Sao lưu, giám sát | Có | Không (dựng lại được bất cứ lúc nào) |
| RAM tối đa | Postgres 1 GB, API 768 MB, web 256 MB | 512 MB, 512 MB, 128 MB |

**Bật staging (một lần):**
1. DNS: bản ghi `A` tên `staging` trỏ về IP máy chủ, rồi kiểm tra bằng `nslookup staging.jobnph.click`.
2. GitHub → Settings → Secrets and variables → Actions:
   - tab **Secrets**: thêm `STAGING_BASIC_AUTH_PASSWORD`, là mật khẩu xem trang staging (tự đặt, lưu vào trình quản lý mật khẩu);
   - tab **Variables**: thêm `STAGING_ENABLED` = `true`. Tùy chọn: thêm `STAGING_BASIC_AUTH_USER`; không thêm thì tên đăng nhập là `jobnph`.
3. Lần merge tiếp theo, workflow Deploy sẽ deploy staging trước. Hoặc chạy ngay: Actions → Deploy → lần chạy gần nhất của `main` → Re-run all jobs.

**Tắt staging:** đặt biến `STAGING_ENABLED` = `false`. Production vẫn deploy bình thường, không cần qua staging. Muốn gỡ hẳn cụm staging trên máy chủ:

```bash
sudo docker compose -p jobnph-staging -f /opt/jobnph-staging/infra/docker-compose.prod.yml \
  -f /opt/jobnph-staging/infra/docker-compose.staging.yml --env-file /opt/jobnph-staging/.env down -v
sudo /opt/nph-server/scripts/site.sh remove jobnph-staging
```

**Xem staging trên máy chủ:** `sudo APP_DIR=/opt/jobnph-staging /opt/jobnph/infra/scripts/ops.sh status` (các lệnh `logs`, `errors` dùng tương tự). Rollback staging: Actions → Rollback, chọn `environment = staging`.

## 4. Sao lưu và khôi phục

### Có gì, ở đâu

| | Trên VM | Kho ngoài (Object Storage, tùy chọn) |
|---|---|---|
| Lúc nào | 02:30 mỗi đêm (giờ VN) | Ngay sau bản trên VM |
| Giữ | 7 bản mới nhất | 30 ngày (`BACKUP_REMOTE_KEEP_DAYS`) |
| Dạng | `db-*.dump` (pg_dump) + `uploads-*.tar.gz`, quyền 600 | Như bên trái nhưng **mã hóa** AES-256 (`*.enc`) |
| Kiểm tra khôi phục | `verify-backup.sh` CN 03:30: khôi phục bản mới nhất **từ kho ngoài** vào Postgres tạm và kiểm tra dữ liệu | |

Việc nào lỗi thì đều có email cảnh báo: sao lưu, đẩy kho, kiểm tra khôi phục. Ngoài ra monitor.sh báo khi:

- bản trên VM hoặc bản trên kho quá 26 giờ chưa có bản mới;
- quá 8 ngày chưa có lần kiểm tra khôi phục nào đạt.

### Bật sao lưu ra kho ngoài (Oracle Object Storage, miễn phí trong Always Free)

1. Oracle Cloud Console → **Storage → Buckets** → Create bucket (ví dụ `jobnph-backups`, Standard, **không public**). Nên chọn region khác region của VM, nếu tài khoản có.
2. Lấy **namespace**: ở trang chi tiết bucket, hoặc Profile → Tenancy.
3. Profile → **User settings → Customer secret keys** → Generate secret key, rồi copy:
   - **Secret key**: chỉ hiện một lần, copy ngay;
   - **Access key**: nằm trong danh sách key.
4. Tạo mật khẩu mã hóa dài, ví dụ chạy `openssl rand -base64 32`. **Lưu mật khẩu này vào trình quản lý mật khẩu của bạn.** GitHub Secrets không cho xem lại, và mất mật khẩu thì không giải mã được bản sao lưu nào.
5. GitHub → Settings → Secrets and variables → Actions và thêm:

   | Secret | Giá trị |
   |---|---|
   | `BACKUP_S3_ENDPOINT` | `https://<namespace>.compat.objectstorage.<region>.oraclecloud.com` |
   | `BACKUP_S3_REGION` | ví dụ `ap-singapore-1` |
   | `BACKUP_S3_BUCKET` | `jobnph-backups` |
   | `BACKUP_S3_ACCESS_KEY` | Access key |
   | `BACKUP_S3_SECRET_KEY` | Secret key |
   | `BACKUP_PASSPHRASE` | Mật khẩu ở bước 4 |

6. Deploy lại (hoặc chờ lần deploy sau), rồi chạy thử trên VM:
   ```bash
   sudo /opt/jobnph/infra/scripts/backup.sh          # phải kết thúc bằng "đã có bản … trên VM và trên kho ngoài"
   sudo /opt/jobnph/infra/scripts/verify-backup.sh   # phải in "Bản sao lưu khôi phục được: …"
   ```

Có bucket mà thiếu `BACKUP_PASSPHRASE` thì `backup.sh` **từ chối** đẩy lên kho, vì dữ liệu cá nhân không bao giờ được rời VM ở dạng chưa mã hóa.

### Khôi phục

```bash
# Từ bản trên VM:
sudo /opt/jobnph/infra/scripts/restore.sh /opt/jobnph/backups/db-YYYYMMDD-HHMM.dump /opt/jobnph/backups/uploads-YYYYMMDD-HHMM.tar.gz
# Từ kho ngoài (mới nhất, hoặc chọn mốc: fetch-backup.sh list):
sudo /opt/jobnph/infra/scripts/restore.sh $(sudo /opt/jobnph/infra/scripts/fetch-backup.sh)
```

`restore.sh` **ghi đè** dữ liệu hiện tại và hỏi xác nhận trước khi chạy. API dừng trong lúc khôi phục (khoảng 1 phút).

### Mất cả VM: dựng lại từ đầu

1. Tạo VM mới, rồi trỏ DNS `jobnph.click` (và `www`) về IP mới.
2. Cập nhật secret `SSH_HOST` trên GitHub. Nếu dùng khóa SSH mới thì cập nhật cả `SSH_PRIVATE_KEY`.
3. Trên VM mới, cài cổng vào chung một lần: `sudo git clone https://github.com/PhuHuy04/nph-server /opt/nph-server && sudo /opt/nph-server/scripts/install.sh`.
4. Chạy lại workflow Deploy (Actions → Deploy → chọn lần chạy gần nhất của `main` → Re-run). Lần này `deploy.sh` dựng một web mới tinh có dữ liệu demo.
5. Khôi phục dữ liệu thật: `sudo /opt/jobnph/infra/scripts/restore.sh $(sudo /opt/jobnph/infra/scripts/fetch-backup.sh)`.
6. VM mới sinh JWT secret mới, nên mọi người dùng phải đăng nhập lại. Mật khẩu admin nằm trong `/opt/jobnph/ADMIN_PASSWORD.txt` mới.

## 5. Giới hạn và tinh chỉnh

Các giá trị này đặt trong `/opt/jobnph/.env` trên VM. Sau khi sửa, chạy lại workflow Deploy hoặc `sudo docker compose -p jobnph … up -d`.

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `THROTTLE_LIMIT` | 600 | Số request mỗi phút mỗi IP cho toàn API. Quá giới hạn thì trả 429 "Bạn thao tác quá nhanh…". |
| `THROTTLE_UPLOAD_LIMIT` | 30 | Số lần upload file mỗi phút mỗi IP. |
| `DB_POOL_MAX` | 10 | Số kết nối Postgres tối đa của một container API. Lúc deploy có 2 container nên tối đa 20, còn Postgres cho 100. |
| `DB_STATEMENT_TIMEOUT_MS` | 20000 | Truy vấn chạy quá thời gian này thì bị hủy, để không giữ kết nối mãi. |

Muốn thêm nguồn ngoài cho trang web (CDN, font, analytics…) thì phải sửa Content-Security-Policy ở `infra/nginx/snippets/csp.conf`. Nếu không, trình duyệt sẽ chặn nguồn đó. Test `e2e-prod` báo lỗi khi có vi phạm CSP, và CI chạy test này trên cụm dựng thử trước khi deploy.

## 6. Xử lý khi có cảnh báo

| Cảnh báo | Làm gì |
|---|---|
| Dịch vụ X không chạy / không khỏe | Chạy `ops.sh status` rồi `ops.sh logs X 30m`. Container tự khởi động lại (`restart: unless-stopped`). Nếu vẫn lỗi, chạy rollback (mục 3). |
| X vừa tự khởi động lại | Thường do crash hoặc hết RAM. Xem `ops.sh errors 1h` và `ops.sh metrics`: RAM container có chạm giới hạn trước lúc đó không? |
| Container dùng ≥ 90% RAM | Tìm nguyên nhân trong log. Có thể tăng `mem_limit` trong `infra/docker-compose.prod.yml` qua một PR. |
| Ổ đĩa ≥ 85% | Chạy `sudo docker system df` để xem phần nào chiếm chỗ, `sudo docker image prune -a` để xóa image cũ, `sudo du -sh /opt/jobnph/backups` để xem dung lượng sao lưu. |
| Tải CPU cao | Chạy `ops.sh status` để biết container nào ăn CPU, rồi xem `ops.sh logs api` để tìm request bất thường (bị spam?). Một IP spam sẽ bị trả 429. Nếu bị tấn công từ nhiều IP, hạ tạm `THROTTLE_LIMIT`. |
| Sao lưu quá hạn / thất bại | Xem `sudo tail -50 /opt/jobnph/backups/backup.log`, rồi chạy tay `sudo /opt/jobnph/infra/scripts/backup.sh`. |
| Chưa đẩy được ra kho ngoài | Khóa truy cập hết hạn hoặc bị xóa? Bucket đầy (Always Free 20 GB)? Chạy tay `backup.sh` để xem lỗi của rclone. |
| Kiểm tra khôi phục thất bại | **Ưu tiên cao**: bản sao lưu có thể không dùng được. Chạy `sudo /opt/jobnph/infra/scripts/verify-backup.sh` để xem lỗi. Nếu báo sai mật khẩu, kiểm tra `BACKUP_PASSPHRASE` trên GitHub và trong `.env` có khớp với mật khẩu đã lưu không. |
| Chứng chỉ sắp hết hạn | Chạy `sudo docker logs --tail 100 edge-caddy` để xem Caddy có lỗi gia hạn không (DNS sai, cổng 80 bị chặn?). |
| Issue "Sự cố: …" trên GitHub | Thử SSH vào VM. Không SSH được thì vào Oracle Cloud Console xem VM có đang chạy không (khởi động lại nếu cần). |
