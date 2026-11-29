# Vận hành JobNPH trên VM (dành cho Huy)

Web: **https://jobnph.click** · VM: `ubuntu@140.245.54.244` · Thư mục trên VM: `/opt/jobnph`

> Bình thường **không cần SSH vào VM**: merge vào `main` là GitHub Actions tự deploy và ghi báo cáo lên commit.
> File này dành cho lúc cần xem, kiểm tra hoặc sửa tay.

Đăng nhập VM từ laptop (PowerShell):
```powershell
ssh -i $HOME\.ssh\nph-home ubuntu@140.245.54.244
```

## Mật khẩu admin
Tài khoản `admin@jobnph.local` dùng mật khẩu ngẫu nhiên, sinh ra ở lần deploy đầu tiên. Xem:
```bash
sudo cat /opt/jobnph/ADMIN_PASSWORD.txt
```
- Mật khẩu này **chỉ nằm trên VM**: không có trong git, không có trong log của GitHub.
- Mỗi lần deploy, mật khẩu admin được đặt lại theo `/opt/jobnph/.env`. Đổi mật khẩu admin trên giao diện web thì lần deploy sau sẽ bị trả về mật khẩu cũ. Muốn đổi hẳn:
  ```bash
  sudo nano /opt/jobnph/.env          # sửa dòng ADMIN_PASSWORD=... (≥ 12 ký tự)
  sudo nano /opt/jobnph/ADMIN_PASSWORD.txt   # ghi lại cho nhớ
  ```
  rồi chạy lại workflow (merge một commit bất kỳ vào `main`).
- Các tài khoản demo `uv1…uv5`, `ntd1…ntd5` vẫn dùng `Demo@123` để thầy thử.

## Xem tình trạng và log
Đặt sẵn một lệnh tắt cho phiên SSH hiện tại:
```bash
dc() { sudo docker compose -p jobnph -f /opt/jobnph/infra/docker-compose.prod.yml --env-file /opt/jobnph/.env "$@"; }
dc ps                      # 3 container: postgres, api, web — cột STATUS phải "healthy"/"Up"
dc logs --tail 100 api     # 100 dòng log cuối của API
dc logs -f web             # theo dõi log Nginx trực tiếp (Ctrl+C để thoát)
curl -s https://jobnph.click/api/v1/health   # {"status":"ok","db":"up"}
free -h; df -h /           # RAM và ổ đĩa còn trống
```

## Cổng vào chung (Caddy) — dùng chung với các dự án khác trên VM
JobNPH không tự giữ cổng 80/443 và không tự lo HTTPS. Việc đó do cổng vào chung làm: repo
`PhuHuy04/nph-server`, cài ở `/opt/nph-server`, container `edge-caddy`. Xem README của repo đó.
```bash
sudo /opt/nph-server/scripts/site.sh list      # site đang chạy (jobnph → jobnph.click www.jobnph.click)
sudo docker logs --tail 100 edge-caddy         # log Caddy: xin/gia hạn chứng chỉ, lỗi kết nối tới jobnph-web
cat /opt/jobnph/edge-site.caddy                # file site mà deploy.sh đã cài
```
- Caddy dừng = mọi web trên VM không vào được (JobNPH vẫn chạy bên trong). Bật lại: `sudo /opt/nph-server/scripts/install.sh`.
- Chứng chỉ nằm trong volume `edge_caddy_data`. **Không** `docker compose down -v` ở cổng vào.

### Chuyển từ bản cũ (Nginx tự giữ 80/443) sang cổng vào chung — làm 1 lần
1. Trên VM: `sudo git clone https://github.com/PhuHuy04/nph-server /opt/nph-server && sudo /opt/nph-server/scripts/install.sh`
   (cổng đang bị JobNPH cũ giữ → script chỉ chuẩn bị, chưa bật Caddy).
2. Merge PR chuyển đổi vào `main`. Workflow deploy: web mới (không giữ cổng) thay web cũ → `site.sh` tự bật Caddy →
   Caddy xin chứng chỉ mới → `deploy.sh` kiểm tra `https://jobnph.click/api/v1/health`. Trang gián đoạn khoảng 30–60 giây.
3. (Tùy chọn, sau vài ngày ổn định) xóa volume chứng chỉ cũ không còn dùng: `sudo docker volume rm jobnph_certs jobnph_acme`.

### Quay lại bản cũ nếu chuyển đổi lỗi
Volume chứng chỉ cũ (`jobnph_certs`) vẫn còn nên quay lại được ngay:
1. `sudo docker stop edge-caddy` (nhả cổng 80/443).
2. GitHub → Actions → workflow **Deploy** của commit trước khi merge → **Re-run all jobs**. Bản cũ lấy lại cổng 80/443 với chứng chỉ cũ.

## Image trên GHCR nên để công khai (làm 1 lần sau lần deploy đầu)
Image `jobnph-api` và `jobnph-web` mặc định ở chế độ riêng tư. VM chỉ kéo được trong lúc workflow deploy đang chạy (dùng token tạm của GitHub). Muốn sửa tay trên VM (vd `dc pull`, hoặc `dc up` sau khi dọn image) thì image phải công khai:
GitHub → trang cá nhân → **Packages** → `jobnph-api` → **Package settings** → **Change visibility** → **Public**. Làm tương tự với `jobnph-web`.
(Repo đã công khai nên image công khai không lộ thêm gì; bí mật nằm trong `.env` trên VM, không nằm trong image.)

## Khởi động lại
```bash
dc restart api             # chỉ API
dc restart web             # chỉ Nginx
dc up -d                   # bật lại tất cả nếu có container bị dừng
```
VM khởi động lại thì Docker tự bật lại mọi container (`restart: unless-stopped`), không cần làm gì.

## Sao lưu và khôi phục
- Tự động mỗi đêm lúc 02:30 giờ VN vào `/opt/jobnph/backups/`, gồm `db-*.dump` (CSDL) và `uploads-*.tar.gz` (CV, logo, ảnh). Giữ 7 bản mới nhất.
- Sao lưu tay ngay: `sudo /opt/jobnph/infra/scripts/backup.sh`
- Tải bản sao lưu về laptop (PowerShell):
  ```powershell
  scp -i $HOME\.ssh\nph-home "ubuntu@140.245.54.244:/opt/jobnph/backups/db-*.dump" .
  ```
  (Thư mục backups chỉ root đọc được. Nếu báo lỗi quyền, trên VM chạy trước: `sudo cp /opt/jobnph/backups/db-<ngày>.dump /tmp/ && sudo chown ubuntu /tmp/db-<ngày>.dump`, rồi tải từ `/tmp`.)
- Khôi phục (**ghi đè dữ liệu hiện tại**, script sẽ hỏi xác nhận):
  ```bash
  ls -lt /opt/jobnph/backups/
  sudo /opt/jobnph/infra/scripts/restore.sh /opt/jobnph/backups/db-<ngày>.dump /opt/jobnph/backups/uploads-<ngày>.tar.gz
  ```

## Đổi mật khẩu Gmail (App Password)
1. Tạo App Password mới ở tài khoản Google.
2. GitHub → repo → Settings → Secrets and variables → Actions → sửa `SMTP_PASS` (đổi Gmail thì sửa cả `SMTP_USER`).
3. Merge một commit vào `main` (hoặc chạy lại workflow Deploy). `deploy.sh` cập nhật `.env` rồi khởi động lại API.

## Đổi khóa SSH của GitHub Actions
1. Trên VM: `sed -i '/github-actions/d' ~/.ssh/authorized_keys`
2. Tạo khóa mới: `ssh-keygen -t ed25519 -C github-actions -f ~/.ssh/github_deploy -N ""` rồi `cat ~/.ssh/github_deploy.pub >> ~/.ssh/authorized_keys`
3. Dán nội dung `~/.ssh/github_deploy` (khóa riêng) vào secret `SSH_PRIVATE_KEY`, rồi xóa file khóa riêng trên VM.

## ⛔ Không bao giờ chạy
| Lệnh | Vì sao |
|---|---|
| `docker compose down -v` | `-v` **xóa volume**: mất toàn bộ CSDL, CV (ở cổng vào: mất chứng chỉ của mọi tên miền) |
| `docker volume prune` / `docker system prune --volumes` | như trên |
| `rm /opt/jobnph/.env` | lần deploy sau sinh mật khẩu DB mới, trong khi Postgres vẫn dùng mật khẩu cũ → API không kết nối được |
| `sudo ufw enable` | tường lửa đã do iptables quản lý; bật `ufw` dễ tự khóa luôn SSH |
| `sudo do-release-upgrade` | nâng Ubuntu giữa chừng dễ hỏng Docker; giữ 22.04 tới hết đồ án |
| `python3 -m http.server` trong thư mục home | công khai cả thư mục `.ssh` (đã từng xảy ra, phải đổi khóa) |

## Khi web không vào được
1. `curl -s https://jobnph.click/api/v1/health` từ laptop. Có trả lời thì lỗi nằm ở giao diện; không trả lời thì xem tiếp.
2. Trên VM: `dc ps`. Container nào không "healthy" thì xem `dc logs --tail 100 <tên>`.
   Cả 3 đều healthy mà vẫn không vào được → xem cổng vào: `sudo docker ps --filter name=edge-caddy` và `sudo docker logs --tail 100 edge-caddy`.
3. Đọc bình luận báo cáo trên commit merge gần nhất: bước nào đỏ. Log chi tiết của container **không** đăng lên GitHub (có thể chứa email người dùng), mà nằm trên VM: `sudo tail -100 /opt/jobnph/deploy-debug.log`.
4. Ổ đĩa đầy (`df -h /`): `sudo docker image prune -a -f` (chỉ xóa image cũ, **không** đụng volume).
