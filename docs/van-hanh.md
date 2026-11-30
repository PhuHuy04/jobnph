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

## 3. Xử lý khi có cảnh báo

| Cảnh báo | Làm gì |
|---|---|
| Dịch vụ X không chạy / không khỏe | Chạy `ops.sh status` rồi `ops.sh logs X 30m`. Container tự khởi động lại (`restart: unless-stopped`). Nếu vẫn lỗi, deploy lại bản trước (rollback). |
| X vừa tự khởi động lại | Thường do crash hoặc hết RAM. Xem `ops.sh errors 1h` và `ops.sh metrics`: RAM container có chạm giới hạn trước lúc đó không? |
| Container dùng ≥ 90% RAM | Tìm nguyên nhân trong log. Có thể tăng `mem_limit` trong `infra/docker-compose.prod.yml` qua một PR. |
| Ổ đĩa ≥ 85% | Chạy `sudo docker system df` để xem phần nào chiếm chỗ, `sudo docker image prune -a` để xóa image cũ, `sudo du -sh /opt/jobnph/backups` để xem dung lượng sao lưu. |
| Tải CPU cao | Chạy `ops.sh status` để biết container nào ăn CPU, rồi xem `ops.sh logs api` để tìm request bất thường (bị spam?). |
| Sao lưu quá hạn | Xem `sudo tail -50 /opt/jobnph/backups/backup.log`, rồi chạy tay `sudo /opt/jobnph/infra/scripts/backup.sh`. |
| Chứng chỉ sắp hết hạn | Chạy `sudo docker logs --tail 100 edge-caddy` để xem Caddy có lỗi gia hạn không (DNS sai, cổng 80 bị chặn?). |
| Issue "Sự cố: …" trên GitHub | Thử SSH vào VM. Không SSH được thì vào Oracle Cloud Console xem VM có đang chạy không (khởi động lại nếu cần). |
