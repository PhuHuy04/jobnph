# 16 — Deploy lên Oracle Cloud + HTTPS

## Con đường của 1 request tới https://jobnph.click

```mermaid
flowchart LR
  B[Trình duyệt] -- 1. DNS: jobnph.click là IP nào? --> D[DNS iNET]
  B -- 2. TCP 443 tới 140.245.54.244 --> SL[Security List<br/>tường lửa của Oracle]
  SL -- 3 --> IP[iptables<br/>tường lửa trong VM]
  IP -- 4 --> C[Caddy: giải mã TLS<br/>cổng vào chung]
  C -- 5. tên miền jobnph.click --> N[Nginx của JobNPH]
  N -- 6. /api/... --> A[NestJS]
  A -- 7 --> P[(Postgres)]
```

1. **DNS:** bản ghi A `@` và `www` ở iNET trỏ về IP cố định (reserved) `140.245.54.244`.
   - Phải dùng IP **reserved**. IP tạm (ephemeral) sẽ đổi khi VM bị dừng/tạo lại, làm tên miền trỏ vào chỗ không có gì.
2. **Security List** (tường lửa ở tầng mạng của Oracle) có rule cho phép TCP 80, 443 từ `0.0.0.0/0`. Cổng 22 (SSH) mở sẵn.
3. **iptables** (tường lửa ngay trong VM): ảnh Ubuntu của Oracle có sẵn rule `REJECT` ở cuối chuỗi INPUT.
4. **Caddy** (container `edge-caddy`, repo riêng `PhuHuy04/nph-server`) là cổng vào chung của cả VM. Nó giữ chứng chỉ, giải mã HTTPS, nhìn tên miền (`jobnph.click`) rồi chuyển request qua mạng Docker `edge` tới `jobnph-web:80` bằng HTTP thường.
5. **Nginx** (container `web` của JobNPH) nhận request từ Caddy.
6. Gặp `/api/`, `/uploads/`, `/docs`, `/socket.io/` thì Nginx chuyển sang `jobnph-api:3000`. Các đường dẫn khác trả file React (`index.html` cho mọi đường dẫn của SPA).
7. API nói chuyện với Postgres qua mạng riêng của JobNPH.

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

## Một VM, nhiều dự án: cổng vào chung (Caddy)
Lúc đầu Nginx của JobNPH giữ luôn cổng 80/443 và tự lo HTTPS (certbot). Chạy một dự án thì ổn, nhưng
một máy chỉ có **một** cổng 443: dự án thứ hai, với tên miền khác, sẽ không còn cổng nào để mở.

Cách giải: tách phần "đứng cửa" ra thành một thứ dùng chung cho cả máy, ở repo riêng `nph-server`:

| | Trước | Sau |
|---|---|---|
| Ai giữ 80/443 | Nginx của JobNPH | Caddy `edge-caddy` (chung cả máy) |
| HTTPS | certbot + Nginx, 2 template, script đổi chế độ | Caddy tự xin + tự gia hạn, không cần cấu hình |
| http→https, www→gốc | Nginx | Caddy (`infra/edge/site.caddy.template`) |
| Nginx của JobNPH | HTTPS + proxy + file React | chỉ HTTP: proxy + file React |
| Thêm dự án mới | không được | thêm 1 file site, không đụng JobNPH |

**Mỗi request tìm đúng dự án thế nào?** Mọi tên miền đều trỏ về cùng một IP. Trình duyệt luôn gửi kèm tên
miền đang vào: trong bước bắt tay TLS (gọi là **SNI**, để Caddy chọn đúng chứng chỉ) và trong header
`Host`. Caddy đọc tên đó rồi chọn khối cấu hình tương ứng.

**Cô lập giữa các dự án** (`infra/docker-compose.prod.yml`):
- Không service nào của JobNPH có `ports`. Chỉ `web` nối vào mạng chung `edge`. `api` và `postgres` chỉ ở mạng riêng.
- Dùng tên có tiền tố: Caddy gọi `jobnph-web`, Nginx gọi `jobnph-api`. Vì `web` ở cả 2 mạng, nếu Nginx gọi `api` trần thì có thể trúng một container tên `api` của dự án khác trên mạng `edge`. Docker tra tên trên **mọi** mạng mà container tham gia.
- Mỗi dự án chỉ cài 1 file `sites/<tên>.caddy`. `site.sh` kiểm tra **toàn bộ** cấu hình trước khi nạp: file sai bị từ chối, bản cũ được giữ, site khác không ảnh hưởng.
- `deploy.sh` kiểm tra đã cài cổng vào chưa **trước khi** đụng container nào. Chưa cài thì dừng, bản đang chạy giữ nguyên.

**IP thật của người dùng.** Thêm một trạm (Caddy) thì Nginx thấy `$remote_addr` là IP của Caddy. Nếu để
vậy, mọi người dùng chung một IP: luật "đăng nhập sai 5 lần thì chặn 15 phút" sẽ chặn cả trang. Cách sửa
nằm trong `infra/nginx/snippets/common.conf`:
```nginx
set_real_ip_from 172.16.0.0/12;   # (+ 10.0.0.0/8, 192.168.0.0/16): chỉ tin header khi đến từ mạng Docker
real_ip_header X-Forwarded-For;   # Caddy ghi IP thật vào đây
```
Người ngoài Internet không có IP trong các dải riêng này nên không giả được. Caddy cũng bỏ header
`X-Forwarded-For` do khách tự gửi. Smoke test kiểm tra cả hai: Nginx ghi IP người gọi chứ không phải IP
Caddy, và header giả `6.6.6.6` bị bỏ qua.

**HTTPS bây giờ:** Caddy dùng Let's Encrypt (cách HTTP-01 hoặc TLS-ALPN-01) để chứng minh mình điều khiển tên
miền, rồi tự gia hạn trước khi hết hạn. Chứng chỉ nằm trong volume `edge_caddy_data` của cổng vào.
Không còn bài toán con gà – quả trứng như với certbot, vì Caddy vừa là web server vừa là ACME client.

## WebSocket qua Nginx
Socket.IO bắt đầu bằng HTTP rồi xin **nâng cấp** lên WebSocket (`Upgrade: websocket`, trả mã 101). Caddy tự chuyển tiếp WebSocket, còn Nginx mặc định **không** chuyển tiếp 2 header này, nên `location /socket.io/` phải có:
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
| cài site `jobnph` vào cổng vào chung (Caddy tự xin chứng chỉ lần đầu) | file site không đổi thì bỏ qua |

## Bảo mật VM
- Chỉ mở 22, 80, 443. SSH chỉ dùng khóa (không dùng mật khẩu).
- `fail2ban` chặn IP dò mật khẩu SSH; `unattended-upgrades` tự vá bảo mật.
- **Không bật `ufw`**: ảnh Oracle đã quản lý tường lửa bằng iptables. Bật thêm `ufw` chồng lên rất dễ tự khóa luôn SSH.
- Bí mật trên VM nằm trong `/opt/jobnph/.env` (quyền 600, chỉ root đọc được).
- Sao lưu DB + file upload mỗi đêm lúc 02:30 giờ VN, giữ 7 bản (`infra/scripts/backup.sh`).

## Câu hỏi thầy có thể hỏi
- *Một VM chạy nhiều web khác tên miền thế nào?* → Caddy giữ 80/443, đọc tên miền (SNI/`Host`) rồi chuyển vào đúng dự án qua mạng Docker. Mỗi dự án có compose, database, mạng riêng; chỉ Caddy là dùng chung.
- *Thêm một trạm proxy thì có mất IP thật của người dùng không?* → Không. Nginx dùng `real_ip` chỉ tin `X-Forwarded-For` từ mạng nội bộ Docker. Thiếu bước này thì khóa đăng nhập sai sẽ khóa cả trang.
- *Nếu ai đó biết IP thì vào thẳng Postgres được không?* → Không. Postgres không mở cổng ra ngoài; Security List và iptables chỉ mở 22/80/443.
- *Chứng chỉ hết hạn thì sao?* → Caddy tự gia hạn trước khi hết hạn, không cần cron. Nếu vẫn hỏng, job `verify` (curl không dùng `-k`) sẽ đỏ ở lần deploy kế tiếp.
- *Sao biết request tới từ HTTPS khi API chỉ nhận HTTP?* → Caddy gửi kèm `X-Forwarded-Proto: https`, Nginx chuyển tiếp nguyên header đó. API bật `trust proxy` nên tin header này. Nhờ vậy cookie `secure` hoạt động đúng.

## Bài tập nhỏ
Mở https://jobnph.click, bấm biểu tượng ổ khóa, xem ai cấp chứng chỉ và ngày hết hạn. Đối chiếu với dòng `expire date` trong bình luận báo cáo deploy.
