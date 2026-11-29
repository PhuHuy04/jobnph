# 16 — Deploy lên Oracle Cloud + HTTPS

## Con đường của 1 request tới https://jobnph.click

```mermaid
flowchart LR
  B[Trình duyệt] -- 1. DNS: jobnph.click là IP nào? --> D[DNS iNET]
  B -- 2. TCP 443 tới 140.245.54.244 --> SL[Security List<br/>tường lửa của Oracle]
  SL -- 3 --> IP[iptables<br/>tường lửa trong VM]
  IP -- 4 --> N[Nginx: giải mã TLS]
  N -- 5. /api/... --> A[NestJS]
  A -- 6 --> P[(Postgres)]
```

1. **DNS:** bản ghi A `@` và `www` ở iNET trỏ về IP cố định (reserved) `140.245.54.244`.
   - Phải dùng IP **reserved**. IP tạm (ephemeral) sẽ đổi khi VM bị dừng/tạo lại, làm tên miền trỏ vào chỗ không có gì.
2. **Security List** (tường lửa ở tầng mạng của Oracle) có rule cho phép TCP 80, 443 từ `0.0.0.0/0`. Cổng 22 (SSH) mở sẵn.
3. **iptables** (tường lửa ngay trong VM): ảnh Ubuntu của Oracle có sẵn rule `REJECT` ở cuối chuỗi INPUT.
4. **Nginx** (container `web`) giữ chứng chỉ, giải mã HTTPS rồi chuyển request vào trong qua HTTP thường.
5. Gặp `/api/`, `/uploads/`, `/docs`, `/socket.io/` thì Nginx chuyển sang `api:3000`. Các đường dẫn khác trả file React (`index.html` cho mọi đường dẫn của SPA).
6. API nói chuyện với Postgres qua mạng nội bộ Docker.

## Lỗi thật đã gặp: thứ tự rule iptables
Mở cổng ở Security List xong, từ 4G vẫn không vào được cổng 80 (`TcpTestSucceeded: False`). Cách tìm ra nguyên nhân:

1. Chạy một server thử trên VM. `curl localhost` trong VM thì được, nên server không có lỗi.
2. Từ ngoài thì không được. Vậy bị chặn ở một trong 2 tường lửa.
3. Xem `sudo iptables -L INPUT --line-numbers`: rule `REJECT` ở **dòng 5**, còn 2 rule `ACCEPT` cổng 80/443 mình thêm lại nằm ở **dòng 6, 7**.

iptables đọc rule **từ trên xuống, gặp rule khớp đầu tiên là dừng**. Gói tin tới cổng 80 gặp `REJECT` trước nên bị từ chối, không bao giờ tới `ACCEPT`.

Sửa: xóa 2 rule cũ, chèn lại **trước** `REJECT` (`iptables -I INPUT 5 ...`), rồi `netfilter-persistent save` để giữ sau khi khởi động lại.

**Bài học bảo mật cũng từ lần thử này:** server thử `python3 -m http.server` được chạy ngay trong thư mục home, nên nó công khai cả thư mục `.ssh`. Dù chỉ mở vài phút, coi như khóa trong đó đã lộ:
- tắt server ngay;
- xóa khóa `github-actions` khỏi `authorized_keys`;
- tạo khóa mới và cập nhật GitHub Secret.

Không bao giờ chạy server thử trong thư mục có dữ liệu nhạy cảm.

## HTTPS với Let's Encrypt (miễn phí, tự gia hạn)
Let's Encrypt chỉ cấp chứng chỉ khi chứng minh được bạn làm chủ tên miền. JobNPH dùng cách **HTTP-01**:
1. certbot tạo một file bí mật trong `/var/www/certbot/.well-known/acme-challenge/`.
2. Máy chủ Let's Encrypt gọi `http://jobnph.click/.well-known/acme-challenge/<file>`. Đọc đúng nội dung tức là bạn điều khiển tên miền đó, và họ cấp chứng chỉ 90 ngày.

**Bài toán con gà – quả trứng:** Nginx cấu hình HTTPS cần chứng chỉ, nhưng muốn có chứng chỉ thì Nginx phải chạy trước. Cách giải trong `infra/nginx/docker-entrypoint.d/40-jobnph.sh`:
- **chưa có chứng chỉ** → dùng `http.conf.template`: chỉ HTTP, phục vụ cả web lẫn thư mục ACME;
- `deploy.sh` chạy `certbot certonly --webroot` rồi `docker compose restart web`;
- **đã có chứng chỉ** → dùng `https.conf.template`: cổng 80 chuyển 301 sang HTTPS (trừ thư mục ACME), `www` chuyển về tên miền gốc, bật HTTP/2 và HSTS.

**Tự gia hạn:** container `certbot` chạy `certbot renew` 12 giờ/lần (chỉ thật sự gia hạn khi còn dưới 30 ngày). Nginx tự reload 6 giờ/lần để nạp chứng chỉ mới. Không ai phải nhớ việc này.

## WebSocket qua Nginx
Socket.IO bắt đầu bằng HTTP rồi xin **nâng cấp** lên WebSocket (`Upgrade: websocket`, trả mã 101). Nginx mặc định **không** chuyển tiếp 2 header này, nên `location /socket.io/` phải có:
```nginx
proxy_http_version 1.1;
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection $connection_upgrade;
proxy_read_timeout 3600s;   # mặc định 60s: kết nối im lặng quá 60s sẽ bị Nginx cắt
```
Thiếu mấy dòng này thì web vẫn "chạy": Socket.IO lặng lẽ quay về long-polling, chậm và tốn tài nguyên hơn. Vì vậy smoke test kiểm tra đúng mã **101**, và Playwright trên web thật kiểm tra có WebSocket nhận dữ liệu.

## Vì sao Nginx dùng `resolver 127.0.0.11` + biến?
Mỗi lần deploy, container `api` được tạo lại và **có thể đổi IP**. Nếu viết `proxy_pass http://api:3000;`, Nginx chỉ tra IP **một lần lúc khởi động** và cứ thế gửi vào IP cũ, gây lỗi 502.

Dùng biến (`proxy_pass http://$api_upstream;`) kèm `resolver 127.0.0.11` (DNS nội bộ của Docker) thì Nginx hỏi lại IP mỗi 10 giây.

## `deploy.sh` chạy lại bao nhiêu lần cũng an toàn
| Lần đầu (VM trống) | Các lần sau |
|---|---|
| cài Docker, fail2ban | bỏ qua |
| sinh `.env` (mật khẩu DB, JWT secret, mật khẩu admin ngẫu nhiên) | **giữ nguyên**: sinh lại thì Postgres vẫn giữ mật khẩu cũ, API sẽ không kết nối được |
| migration | migration (chỉ chạy cái còn thiếu) |
| seed dữ liệu demo, đánh dấu `.seeded-demo` | **bỏ qua**: không đè lên dữ liệu người dùng thật |
| đặt mật khẩu admin theo `.env` | đặt lại theo `.env` |
| xin chứng chỉ | bỏ qua (certbot tự gia hạn) |

## Bảo mật VM
- Chỉ mở 22, 80, 443. SSH chỉ dùng khóa (không dùng mật khẩu).
- `fail2ban` chặn IP dò mật khẩu SSH; `unattended-upgrades` tự vá bảo mật.
- **Không bật `ufw`**: ảnh Oracle đã quản lý tường lửa bằng iptables. Bật thêm `ufw` chồng lên rất dễ tự khóa luôn SSH.
- Bí mật trên VM nằm trong `/opt/jobnph/.env` (quyền 600, chỉ root đọc được).
- Sao lưu DB + file upload mỗi đêm lúc 02:30 giờ VN, giữ 7 bản (`infra/scripts/backup.sh`).

## Câu hỏi thầy có thể hỏi
- *Nếu ai đó biết IP thì vào thẳng Postgres được không?* → Không. Postgres không mở cổng ra ngoài; Security List và iptables chỉ mở 22/80/443.
- *Chứng chỉ hết hạn thì sao?* → certbot tự gia hạn trước 30 ngày, Nginx tự nạp lại. Nếu vẫn hỏng, job `verify` (curl không dùng `-k`) sẽ đỏ ở lần deploy kế tiếp.
- *Sao biết request tới từ HTTPS khi API chỉ nhận HTTP?* → Nginx gửi kèm `X-Forwarded-Proto: https`. API bật `trust proxy` nên tin header này. Nhờ vậy cookie `secure` hoạt động đúng.

## Bài tập nhỏ
Mở https://jobnph.click, bấm biểu tượng ổ khóa, xem ai cấp chứng chỉ và ngày hết hạn. Đối chiếu với dòng `expire date` trong bình luận báo cáo deploy.
