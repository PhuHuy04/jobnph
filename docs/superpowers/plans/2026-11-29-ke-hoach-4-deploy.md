# Kế hoạch 4 — Đưa JobNPH lên internet (Docker, CI/CD, Oracle, HTTPS)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web chạy thật tại **https://jobnph.click**:
- Mỗi lần merge vào `main`, GitHub Actions tự kiểm thử, build image ARM64, triển khai lên VM Oracle và tự kiểm tra lại web.
- Không cần ai SSH vào VM gõ lệnh.

**Architecture:**
- Có 2 image tự build: `api` (NestJS) và `web` (Nginx chứa file React đã build, đồng thời làm reverse proxy và HTTPS).
- Ngoài ra dùng 2 image có sẵn: `postgres:17-alpine` và `certbot`.
- `docker-compose.prod.yml` chạy cả 4 dịch vụ trên VM.
- Triển khai (deploy) là 1 job GitHub Actions SSH vào VM để chạy `infra/scripts/deploy.sh`. Script này chạy lại nhiều lần vẫn an toàn (idempotent):
  1. Cài Docker nếu chưa có.
  2. Sinh bí mật nếu chưa có.
  3. Kéo image mới.
  4. Chạy migration.
  5. Seed dữ liệu demo **chỉ lần đầu**.
  6. Đặt mật khẩu admin.
  7. Xin chứng chỉ Let's Encrypt nếu chưa có.
  8. Khởi động, rồi chờ `/api/v1/health` qua HTTPS.

**Tech Stack:**
- Docker (multi-stage), Docker Compose v2, Nginx 1.29 alpine, Certbot.
- GitHub Actions: runner `ubuntu-24.04-arm` (ARM thật, miễn phí với repo công khai); image lưu trên GHCR.
- Bash + ShellCheck cho các script.

**Spec:** `docs/superpowers/specs/2026-11-28-topcv-clone-design.md` §3 (VM ARM, iptables), §5 (kiến trúc Nginx), §12 (DevOps), §13 (tài liệu 14–17), §16 Q2/Q5.

## Thông tin đã chốt với Huy (29/11/2026)

| Mục | Giá trị |
|---|---|
| Tên miền | `jobnph.click` (+ `www.jobnph.click` → chuyển hướng 301 về tên miền gốc) |
| IP VM (reserved) | `140.245.54.244`, Ubuntu 22.04.5 `aarch64`, user `ubuntu` |
| Cổng | 22/80/443 đã mở ở Security List và iptables (đã kiểm từ 4G) |
| Gmail gửi mail | Địa chỉ Gmail của Huy, **không ghi vào repo** (repo công khai). Huy lưu trong GitHub Secret `SMTP_USER`. SMTP `smtp.gmail.com:465` |
| GitHub Secrets | `SSH_PRIVATE_KEY`, `SMTP_PASS`, `SMTP_USER` (Huy tự nhập; Claude không đọc được) |
| Dữ liệu web thật | Dữ liệu demo + tài khoản demo (`uv1…`, `ntd1…`, mật khẩu `Demo@123`) để thầy thử ngay. **Admin `admin@jobnph.local` dùng mật khẩu ngẫu nhiên** sinh trên VM. Mọi chức năng như web thật: ai cũng đăng ký được, nhận email xác minh thật |

## Global Constraints

- Giữ nguyên mọi ràng buộc của Kế hoạch 1–3. Không đổi hành vi nghiệp vụ, chỉ thêm phần triển khai và các điểm "sẵn sàng production".
- **Không commit bí mật hay địa chỉ email cá nhân.**
  - Mật khẩu DB, JWT secret, mật khẩu admin: sinh ngẫu nhiên **trên VM**, lưu trong `/opt/jobnph/.env` (quyền 600).
  - `SMTP_USER`, `SMTP_PASS`, khóa SSH: chỉ nằm trong GitHub Secrets.
  - Email đăng ký Let's Encrypt cũng lấy từ `SMTP_USER`.
- **Chỉ dùng tài nguyên miễn phí.** Image phải chạy được trên `linux/arm64`. Mỗi container có giới hạn RAM để chừa chỗ cho dự án khác của Huy (tổng ≤ 2,5 GB).
- **Postgres không mở cổng ra ngoài.** Chỉ Nginx nghe 80/443.
- **Không chạy lệnh tay trên VM.** Mọi thay đổi trên VM đi qua `deploy.sh` (idempotent: chạy lần 2 không làm hỏng gì, không seed lại, không sinh lại bí mật).
- **Không đụng vào iptables trên VM.** Huy đã mở cổng đúng. Không bật `ufw` (dễ xung đột với rule iptables của ảnh Oracle).
- **Ghi nhận rõ giới hạn của môi trường Claude.** Máy làm việc không SSH được tới VM, không kéo được image từ Docker Hub, và không gọi được Actions API. Vì vậy:
  - mọi bước build / chạy thử / kiểm tra Nginx chạy trên GitHub Actions;
  - kết quả triển khai được job **ghi thành bình luận trên commit** (Claude đọc được qua REST API);
  - Claude kiểm tra web thật bằng WebFetch.

## Review Focus

1. **Lần triển khai đầu tiên trên VM trống.** Chưa có Docker, chưa có `.env`, chưa có chứng chỉ. Nginx phải chạy được chế độ chỉ HTTP để Let's Encrypt kiểm tra, rồi mới chuyển sang HTTPS. *Test ở Task 5: job chạy thử dựng cả cụm ở chế độ "chưa có chứng chỉ" từ đầu.*
2. **Triển khai lần 2 không phá dữ liệu.** Không seed demo lại (người dùng thật đã tạo dữ liệu), không sinh lại mật khẩu DB (Postgres giữ mật khẩu cũ, sinh lại là API không kết nối được). *Test ở Task 5: chạy `deploy.sh` 2 lần liên tiếp, lần 2 phải giữ nguyên bí mật và số dòng dữ liệu.*
3. **Realtime qua Nginx.** `/socket.io` cần các header `Upgrade`/`Connection` và `proxy_read_timeout` dài. Thiếu thì client âm thầm rơi về long-polling hoặc bị ngắt mỗi 60 giây. *Test ở Task 5 (bắt tay Socket.IO qua Nginx) và Task 6 (Playwright trên web thật: WebSocket nâng cấp 101).*
4. **Email thật không bị lạm dụng.** Dữ liệu demo dùng địa chỉ `@jobnph.local`. Nếu gửi mail thật tới đó, Gmail sẽ bị trả về hàng loạt và có thể bị khóa vì spam. *Test ở Task 1: MailService bỏ qua người nhận có đuôi `.local` / `.test`.*
5. **Lộ bí mật vào log hoặc commit.** Script không được `set -x`, không được in `.env`. Mật khẩu admin chỉ lưu **trên VM** (`/opt/jobnph/ADMIN_PASSWORD.txt`, quyền 600), không in lên Actions. *Test ở Task 4: ShellCheck + "log của deploy.sh không chứa giá trị bí mật".*

---

## Cấu trúc file

```
apps/api/Dockerfile                    # multi-stage → node:22-alpine, user node, chạy dist/main.js
apps/web/Dockerfile                    # build Vite → nginx:1.29-alpine (static + reverse proxy)
.dockerignore
infra/
├── docker-compose.prod.yml            # postgres, api, web, certbot
├── nginx/
│   ├── templates/http.conf.template   # chế độ chưa có chứng chỉ (ACME + phục vụ HTTP)
│   ├── templates/https.conf.template  # chế độ đầy đủ (HTTPS, chuyển hướng, proxy)
│   ├── snippets/                      # proxy.conf, app-locations.conf dùng chung 2 chế độ
│   └── docker-entrypoint.d/40-jobnph.sh  # chọn template theo việc có chứng chỉ hay chưa; tự reload 6h/lần
├── scripts/
│   ├── deploy.sh                      # gọi từ GitHub Actions qua SSH (idempotent)
│   ├── lib.sh                         # hàm dùng chung (log, gen_secret, set_env…)
│   ├── backup.sh / restore.sh         # pg_dump hằng đêm, giữ 7 bản
│   └── test/deploy-local.sh           # chạy deploy.sh trên runner CI (không SSH, không chứng chỉ thật)
.github/workflows/
├── api-ci.yml, web-ci.yml             # (sửa) thêm on: workflow_call để deploy.yml tái sử dụng
└── deploy.yml                         # test → build arm64 → chạy thử cụm → deploy → kiểm tra web thật → bình luận commit
```

---

### Task 1: API sẵn sàng cho production

**Files:**
- Modify: `apps/api/src/config/env.validation.ts`, `apps/api/src/modules/mail/mail.service.ts`, `apps/api/package.json` (thêm `seed:demo:prod`)
- Test: `apps/api/src/config/env.validation.spec.ts`, `apps/api/src/modules/mail/mail.service.spec.ts`

**Interfaces:**
- Khi `NODE_ENV=production`, schema bắt buộc:
  - `APP_URL` bắt đầu bằng `https://`;
  - `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` dài ≥ 32 ký tự và khác nhau;
  - `ADMIN_PASSWORD` dài ≥ 12 ký tự và **khác** `Admin@123`;
  - `SMTP_HOST` khác `localhost`.
  - Sai thì app không khởi động, báo lỗi tiếng Việt.
- `MailService.send()`: người nhận có đuôi `.local` hoặc `.test` thì **không gửi**. Ghi log, vẫn đẩy vào `outbox` để test thấy.
- `npm run seed:demo:prod` = `node dist/database/seeds/run-seed.js demo`.

- [ ] **Step 1: Test (RED).**
```ts
// env.validation.spec.ts — cấu hình production hợp lệ (giá trị giả)
it('cấu hình production hợp lệ → không lỗi')
it.each([['APP_URL','http://jobnph.click'],['JWT_ACCESS_SECRET','ngan'],['ADMIN_PASSWORD','Admin@123'],['SMTP_HOST','localhost']])('production với %s=%s → lỗi')
it('2 JWT secret giống nhau ở production → lỗi')
it('development vẫn chấp nhận giá trị mặc định (không phá máy dev)')
// mail.service.spec.ts
it('người nhận @jobnph.local / .test → không gọi transporter.sendMail')
it('người nhận thật → gọi sendMail với from = MAIL_FROM')
```
- [ ] **Step 2: FAIL → Step 3: cài đặt → Step 4:** chạy `bash .superpowers/alltests.sh`. Kỳ vọng: xanh hết.
- [ ] **Step 5: Commit.** `feat(api): kiểm tra cấu hình production chặt + không gửi mail tới địa chỉ demo .local`

---

### Task 2: Dockerfile cho API và web

**Files:** Create `apps/api/Dockerfile`, `apps/web/Dockerfile`, `.dockerignore`

**Interfaces:**
- **Ngữ cảnh build là gốc repo** (vì là npm workspaces, lockfile nằm ở gốc).
- **API:**
  - Stage `build` (`node:22-alpine`): `npm ci`, rồi `npm run build -w apps/api`, rồi `npm prune --omit=dev`.
  - Stage chạy: chỉ copy `node_modules` + `apps/api/dist` + `apps/api/package.json`; chạy bằng user `node`.
  - `ENV NODE_ENV=production UPLOAD_DIR=/data/uploads`, `EXPOSE 3000`.
  - `HEALTHCHECK` gọi `wget -qO- http://127.0.0.1:3000/api/v1/health`.
  - `CMD ["node","dist/main.js"]`, `WORKDIR /app/apps/api`.
- **Web:**
  - Stage `build`: `npm ci`, rồi `npm run build -w @jobnph/web`.
  - Stage chạy (`nginx:1.29-alpine`): copy `dist` vào `/usr/share/nginx/html` + `infra/nginx/*`, rồi `EXPOSE 80 443`.
  - Biến `DOMAIN` (bắt buộc) và `API_UPSTREAM` (mặc định `api:3000`).
- `.dockerignore` loại: `node_modules`, `**/dist`, `.git`, `**/data`, `**/test-results`, `**/playwright-report`, `.superpowers`, `**/.env*` (trừ `.env.example`).

- [ ] **Step 1:** Viết 3 file.
- [ ] **Step 2:** Kiểm tra trên CI ở Task 5: build thành công trên `ubuntu-24.04-arm`. Ghi kích thước image thật vào ledger (mục tiêu: API ≤ 300 MB, web ≤ 80 MB).
- [ ] **Step 3: Commit** (gộp với Task 3).

---

### Task 3: Nginx — HTTP/HTTPS, proxy API, WebSocket, file tĩnh

**Files:** Create `infra/nginx/templates/{http,https}.conf.template`, `infra/nginx/snippets/{proxy,app-locations}.conf`, `infra/nginx/docker-entrypoint.d/40-jobnph.sh`

**Interfaces:**
- **Entrypoint `40-jobnph.sh`** (chạy trước khi Nginx khởi động):
  - Có `/etc/letsencrypt/live/$DOMAIN/fullchain.pem` → dùng `https.conf.template`; không có → dùng `http.conf.template`.
  - Tạo `/etc/nginx/conf.d/default.conf` bằng `envsubst '$DOMAIN $API_UPSTREAM'`.
  - Chạy nền vòng lặp mỗi 6 giờ: tạo lại cấu hình theo trạng thái chứng chỉ rồi `nginx -s reload`, để nhận chứng chỉ mới gia hạn và tự chuyển từ HTTP sang HTTPS.
- **Khối dùng chung `app-locations.conf`:**
  - `/api/`, `/uploads/`, `/docs` → `proxy_pass http://api_upstream` + `proxy.conf` (`Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`).
  - `/socket.io/` → thêm `proxy_http_version 1.1`, `Upgrade` / `Connection "upgrade"`, `proxy_read_timeout 3600s`, `proxy_send_timeout 3600s`.
  - `/assets/` → cache 1 năm, `immutable`.
  - `/` → `try_files $uri /index.html` (SPA); `index.html` gửi `Cache-Control: no-cache`.
  - `client_max_body_size 6m`, `gzip`, `server_tokens off`.
- **Mọi `server` đều có** `location /.well-known/acme-challenge/ { root /var/www/certbot; }`.
- **Chế độ HTTPS:**
  - Cổng 80 chỉ phục vụ ACME, còn lại `301 https://$DOMAIN$request_uri`.
  - `www.$DOMAIN` qua 443 → `301 https://$DOMAIN$request_uri`.
  - `$DOMAIN` qua 443: chứng chỉ Let's Encrypt, `TLSv1.2 TLSv1.3`, `http2 on`.
  - Header: `Strict-Transport-Security`, `X-Content-Type-Options nosniff`, `Referrer-Policy strict-origin-when-cross-origin`, `X-Frame-Options SAMEORIGIN` (khung xem trước CV là blob cùng origin nên vẫn chạy).

- [ ] **Step 1:** Viết các file.
- [ ] **Step 2:** Kiểm tra ở Task 5: `nginx -t` pass ở **cả 2 chế độ**. Chế độ HTTPS kiểm bằng chứng chỉ tự ký sinh trên runner.
- [ ] **Step 3: Commit.** `feat(infra): Dockerfile API/web + cấu hình Nginx (HTTP→HTTPS, proxy API, WebSocket, cache)`

---

### Task 4: Docker Compose production và các script trên VM

**Files:** Create `infra/docker-compose.prod.yml`, `infra/scripts/{lib.sh,deploy.sh,backup.sh,restore.sh}`, `infra/scripts/test/deploy-local.sh`

**Interfaces:**
- **Compose** (project name `jobnph`):

  | Dịch vụ | Cấu hình |
  |---|---|
  | `postgres` | `postgres:17-alpine`, volume `pgdata`, `healthcheck: pg_isready`, `mem_limit: 1g`, không có `ports` |
  | `api` | `image: ${API_IMAGE}`, `env_file: .env`, volume `uploads:/data/uploads`, `depends_on: postgres (service_healthy)`, `mem_limit: 768m` |
  | `web` | `image: ${WEB_IMAGE}`, `ports: 80, 443`, volume `certs` + `acme`, `environment: DOMAIN`, `mem_limit: 256m` |
  | `certbot` | `certbot/certbot`, cùng 2 volume trên, vòng lặp `certbot renew --webroot … ; sleep 12h`, `mem_limit: 128m` |

  - Tất cả: `restart: unless-stopped`; log `json-file` với `max-size: 10m`, `max-file: 3`.
- **`deploy.sh`.** Biến đầu vào: `API_IMAGE`, `WEB_IMAGE`, `DOMAIN`, `SMTP_USER`, `SMTP_PASS`; tùy chọn `GHCR_USER` / `GHCR_TOKEN`, `APP_DIR` (mặc định `/opt/jobnph`), `SKIP_CERT=1` / `SKIP_SYSTEM=1` (khi chạy thử trên CI). Các bước:
  1. `set -euo pipefail`, không `set -x`.
  2. Chưa có Docker thì cài từ kho apt chính thức của Docker; cài thêm `fail2ban`, `unattended-upgrades` (bỏ qua khi `SKIP_SYSTEM`).
  3. Chưa có `.env`:
     - sinh `POSTGRES_PASSWORD`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `ADMIN_PASSWORD` bằng `openssl rand`;
     - ghi `DATABASE_URL`, `APP_URL=https://$DOMAIN`, `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `ADMIN_EMAIL=admin@jobnph.local`;
     - đặt `chmod 600`, ghi `ADMIN_PASSWORD.txt` (quyền 600).
     - Đã có `.env` thì **giữ nguyên mọi giá trị đã sinh**, chỉ cập nhật `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `APP_URL` bằng `set_env`.
  4. Nếu có token thì `docker login ghcr.io`. Rồi `docker compose pull`, sau đó `up -d postgres` và chờ healthy.
  5. Chạy migration: `docker compose run --rm api node dist/database/cli.js run`.
  6. Chưa có file đánh dấu `.seeded-demo`:
     - seed demo, rồi tạo file đánh dấu;
     - **luôn luôn** chạy `seed admin` (ghi đè mật khẩu `Demo@123` của admin bằng mật khẩu ngẫu nhiên).
  7. `docker compose up -d --remove-orphans`.
  8. Chưa có chứng chỉ và `SKIP_CERT` chưa bật:
     - chạy `certbot certonly --webroot -d $DOMAIN -d www.$DOMAIN --email $SMTP_USER --agree-tos --non-interactive`;
     - rồi `docker compose restart web`.
  9. Chờ tối đa 120 giây cho `health` trả về `"status":"ok"`. Quá hạn thì in `docker compose ps` + 80 dòng log cuối (đã lọc bí mật), rồi `exit 1`.
  10. `docker image prune -f`. Cài cron `backup.sh` lúc 02:30 nếu chưa có.
- **`backup.sh`:** `pg_dump -Fc` vào `backups/`, giữ 7 bản mới nhất. **`restore.sh <file>`:** `pg_restore --clean --if-exists`.

- [ ] **Step 1: Test (RED)**, chạy trên runner CI trong Task 5 bằng `infra/scripts/test/deploy-local.sh`:
```bash
# 1) APP_DIR=$(mktemp -d) SKIP_CERT=1 SKIP_SYSTEM=1 API_IMAGE=… WEB_IMAGE=… DOMAIN=localhost ./deploy.sh → exit 0
# 2) curl http://localhost/api/v1/health → "status":"ok"; curl http://localhost/ → có <div id="root">
# 3) bắt tay Socket.IO qua Nginx: GET /socket.io/?EIO=4&transport=polling → bắt đầu bằng 0{"sid"
# 4) GET /api/v1/jobs → meta.total > 1000 (đã seed demo)
# 5) md5 .env + số users trước → chạy deploy.sh LẦN 2 → .env y hệt, số users y hệt
# 6) đăng nhập admin@jobnph.local bằng Demo@123 → 401; bằng mật khẩu trong ADMIN_PASSWORD.txt → 200
# 7) log của deploy.sh không chứa POSTGRES_PASSWORD / SMTP_PASS / ADMIN_PASSWORD
```
Kèm ShellCheck cho mọi file `.sh` (cài qua `pip install shellcheck-py`), phải pass.
- [ ] **Step 2: Commit.** `feat(infra): compose production + deploy.sh idempotent (cài Docker, sinh bí mật, migration, seed lần đầu, HTTPS) + sao lưu`

---

### Task 5: Workflow `deploy.yml` — kiểm thử, build ARM64, chạy thử cả cụm, deploy

**Files:** Modify `.github/workflows/api-ci.yml`, `web-ci.yml` (thêm `workflow_call`). Create `.github/workflows/deploy.yml`.

**Interfaces:**
- **Trigger:** `push` vào `main`, `push` tag `v*` (chạy thử triển khai thật từ nhánh trước khi merge), `pull_request` vào `main` (chỉ tới bước chạy thử, không deploy).
- **`concurrency: deploy-production`** với `cancel-in-progress: false`.
- **Các job:**
  1. `api-tests` và `web-tests`: tái sử dụng 2 workflow CI.
  2. `build` (`ubuntu-24.04-arm`, `packages: write`):
     - build 2 image `linux/arm64`, cache `type=gha`;
     - đẩy GHCR `ghcr.io/phuhuy04/jobnph-{api,web}:<sha>` + `:latest`;
     - với `pull_request` thì không đẩy, mà lưu image thành artifact.
  3. `smoke` (`ubuntu-24.04-arm`):
     - `nginx -t` cho 2 chế độ;
     - chạy `deploy-local.sh` (7 kiểm tra);
     - chạy ShellCheck.
  4. `deploy` (chỉ khi `push`; `environment: production`):
     - cài khóa SSH, `ssh-keyscan`;
     - `rsync`/`scp` thư mục `infra/` sang VM;
     - chạy `sudo -E bash /opt/jobnph/infra/scripts/deploy.sh`, biến truyền qua `env:` (`SMTP_USER` / `SMTP_PASS` từ secrets, `GHCR_TOKEN = GITHUB_TOKEN`).
  5. `verify`:
     - health qua HTTPS (chứng chỉ hợp lệ, không dùng `-k`);
     - `www` → 301; `http` → 301;
     - Playwright `e2e-prod` (Task 6).
  6. `report` (`if: always()`, `contents: write`): bình luận lên commit gồm trạng thái từng job, health, kích thước image, và phần cuối log nếu lỗi.
- **Bí mật chỉ đi qua `env:`**, không ghép vào chuỗi lệnh.

- [ ] **Step 1:** Viết workflow, đẩy nhánh, mở PR. `build` + `smoke` phải xanh (đọc qua check-runs API).
- [ ] **Step 2:** Sửa cho tới khi xanh. Mỗi lỗi tìm nguyên nhân rồi ghi vào ledger.
- [ ] **Step 3: Commit.** `ci: deploy.yml — test, build ARM64 lên GHCR, chạy thử cả cụm, deploy qua SSH, kiểm tra web thật, báo cáo lên commit`

---

### Task 6: Playwright kiểm tra web thật

**Files:** Create `apps/web/e2e-prod/smoke.spec.ts`, `apps/web/playwright.prod.config.ts`

**Interfaces:**
- Không có `webServer`. `baseURL` lấy từ `BASE_URL`. Retry 1 lần. **Chỉ đọc hoặc đăng nhập, không tạo dữ liệu rác.**
- Ca kiểm:
  1. Trang chủ có logo JobNPH và danh sách tin.
  2. Tìm "kế toán" → mở một tin xem chi tiết.
  3. `uv1@jobnph.local` / `Demo@123` đăng nhập được, vào "Việc đã ứng tuyển".
  4. Socket nâng cấp lên **wss** (thấy WebSocket `wss://jobnph.click/socket.io/…`).
  5. `/docs` mở được.
  6. `admin@jobnph.local` + `Demo@123` → đăng nhập **thất bại**.

- [ ] **Step 1:** Viết test; chạy ở job `verify` sau lần deploy đầu.
- [ ] **Step 2: Commit.** `test(web): Playwright kiểm tra web thật sau mỗi lần deploy`

---

### Task 7: Triển khai lần đầu và kiểm chứng

- [ ] **Step 1:** Huy tạo thêm secret `SMTP_USER` (địa chỉ Gmail). Claude push tag `v0.4.0-rc.1` từ nhánh `feat/deploy` (VM trống: cài Docker, xin chứng chỉ, seed).
- [ ] **Step 2:** Đọc bình luận báo cáo trên commit và check-runs. Gặp lỗi thì sửa theo systematic-debugging, push `rc.N+1`.
- [ ] **Step 3:** Tự kiểm bằng WebFetch: trang chủ, `/api/v1/health`, `/api/v1/jobs?limit=1`, `/docs`.
- [ ] **Step 4:** Deploy lần 2 (push tag tiếp theo): không seed lại, `.env` giữ nguyên, web vẫn chạy.
- [ ] **Step 5:** Ghi kết quả vào ledger.

---

### Task 8: Tài liệu học 14–17, README, tiến độ, rà soát, PR

**Files:**
- Create: `docs/learn/14-docker.md`, `15-ci-cd.md`, `16-deploy-oracle-https.md`, `17-cau-hoi-bao-ve.md`, `docs/VAN-HANH.md`
- Modify: `README.md` (link web thật + tài khoản demo), `docs/PROGRESS.md`, `docs/learn/00-tong-quan.md`

**Nội dung:**
- **`14`:** multi-stage, user không phải root, volume, mạng nội bộ, giới hạn RAM.
- **`15`:** sơ đồ workflow, runner ARM thật thay vì QEMU, GHCR, `concurrency`, bình luận báo cáo.
- **`16`:**
  - con đường của 1 request: **DNS → IP → Security List → iptables → Nginx (TLS) → API → Postgres**;
  - Let's Encrypt HTTP-01, tự gia hạn;
  - lỗi thứ tự rule iptables đã gặp thật (REJECT đứng trước ACCEPT) và cách tìm ra;
  - bài học server thử làm lộ thư mục `.ssh` và cách xử lý (đổi khóa).
- **`17`:** tổng hợp câu hỏi bảo vệ từ tài liệu 00–16, kèm gợi ý trả lời.
- **`VAN-HANH.md`:**
  - xem mật khẩu admin, xem log, khởi động lại, khôi phục bản sao lưu;
  - đổi mật khẩu Gmail;
  - lệnh **không bao giờ** chạy (`docker compose down -v`).

- [ ] **Step 1:** Viết tài liệu, cập nhật README + PROGRESS.
- [ ] **Step 2:** Rà soát độc lập toàn nhánh (reviewer opus) → sửa Critical/Important theo TDD → CI xanh.
- [ ] **Step 3:** Mở PR. Huy merge → workflow chạy trên `main` → đọc báo cáo → web thật cập nhật.

---

## Ghi chú quyết định

- **Build trên runner ARM thật** (`ubuntu-24.04-arm`, miễn phí với repo công khai), không dùng QEMU. Nhanh hơn nhiều và chạy thử được đúng image sẽ lên VM.
- **Web image là Nginx luôn** (file React + reverse proxy), không thêm container `nginx` riêng, giống §5 của spec.
- **Migration chạy trong `deploy.sh`**, trước khi đổi sang API mới (spec §12.3). Lỗi migration sẽ dừng deploy trước khi đụng tới bản đang chạy.
- **Không bật `ufw`** (spec §12.5 có nêu): ảnh Oracle đã dùng iptables có rule REJECT cuối chuỗi, bật `ufw` chồng lên dễ khóa luôn SSH. Lớp bảo vệ = Security List + iptables + `fail2ban` + SSH chỉ dùng khóa.
- **`ssh-keyscan` khi deploy** (tin máy ở lần kết nối đầu): IP cố định, rủi ro thấp; có thể nâng cấp bằng secret `SSH_KNOWN_HOSTS` sau.
- **Chạy thử triển khai thật bằng tag `v*`** từ nhánh trước khi merge, vì Claude không gọi được `workflow_dispatch`.
- **Địa chỉ Gmail để trong secret `SMTP_USER`**, không ghi vào repo công khai.
