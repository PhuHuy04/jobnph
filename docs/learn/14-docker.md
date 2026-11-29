# 14 — Docker: đóng gói JobNPH để chạy ở đâu cũng giống nhau

## Vì sao cần Docker?
Trên máy dev, API chạy được vì máy có sẵn Node 22, thư viện đã cài, Postgres đang chạy. Lên VM Oracle thì không có gì cả.

Docker gói **ứng dụng + mọi thứ nó cần** thành một **image**. Chạy image đó thành **container** thì kết quả như nhau trên laptop, trên runner GitHub và trên VM.

| Khái niệm | Ví dụ trong dự án |
|---|---|
| **Image** — bản đóng gói, chỉ đọc | `ghcr.io/phuhuy04/jobnph-api:<sha>` |
| **Container** — một lần chạy image | `jobnph-api-1` trên VM |
| **Volume** — ổ đĩa sống lâu hơn container | `pgdata` (dữ liệu Postgres), `uploads` (CV, logo) |
| **Network** — mạng nội bộ giữa các container | `api` gọi `postgres:5432` bằng tên, người ngoài không thấy |

## 3 container của JobNPH (`infra/docker-compose.prod.yml`) sau cổng vào chung

```mermaid
flowchart LR
  I((Internet)) -- 80/443 --> E[edge-caddy<br/>cổng vào chung, HTTPS<br/>repo nph-server]
  E -- mạng edge: jobnph-web:80 --> W[web<br/>Nginx + file React]
  W -- mạng riêng: /api, /socket.io, /uploads, /docs --> A[api<br/>NestJS]
  A --> P[(postgres)]
```

- **Không container nào của JobNPH mở cổng ra máy.** Chỉ Caddy (cổng vào chung của cả VM, repo `nph-server`) giữ 80/443 và chuyển request theo tên miền. Nhờ vậy cùng một VM chạy được nhiều dự án, mỗi dự án một tên miền.
- Chỉ `web` nối vào mạng chung `edge` (tên `jobnph-web`). `api` và `postgres` chỉ ở mạng riêng của JobNPH: dự án khác trên cùng máy không thấy, không gọi được.
- Mỗi container có `mem_limit` (Postgres 1 GB, API 768 MB, web 256 MB). Một dịch vụ bị rò bộ nhớ cũng không kéo sập cả VM, và còn chỗ cho dự án khác.
- `restart: unless-stopped`: VM khởi động lại hay container bị lỗi thì Docker tự bật lại.
- Log giới hạn 10 MB × 3 file mỗi container, nên ổ đĩa không bao giờ đầy vì log.

## Multi-stage build: image nhỏ, không chứa đồ nghề build
`apps/api/Dockerfile` có 3 giai đoạn:

1. **build** — cài đủ thư viện (cả `typescript`, `vitest`…) rồi `nest build` ra `dist/`.
2. **deps** — cài lại **chỉ** thư viện chạy thật (`npm ci --omit=dev`).
3. **runtime** — image cuối: `node:22-alpine` + `node_modules` của bước 2 + `dist` của bước 1.

Đồ nghề build ở bước 1 bị bỏ lại. Kết quả đo thật trên CI: **API 284 MB, web 65 MB**.

`apps/web/Dockerfile` cũng vậy: bước 1 `vite build` ra file tĩnh, bước 2 là `nginx:alpine` chỉ chứa file tĩnh + cấu hình Nginx. Image web không có Node.

## Vài chi tiết nhỏ mà quan trọng
- **Build từ gốc repo** (`docker build -f apps/api/Dockerfile .`): dự án dùng npm workspaces, file `package-lock.json` nằm ở gốc.
- **`.dockerignore`** loại `node_modules`, `.git`, `.env`… Build nhanh hơn và **không lộ bí mật vào image**.
  - Lỗi suýt gặp: mình định ghi `**/data` để bỏ thư mục upload. Nhưng như vậy sẽ bỏ luôn `src/database/data/provinces_wards.sql` mà migration cần, nên phải ghi rõ `apps/api/data`.
- **User không phải root**: API chạy bằng user `node`. Lỡ có lỗ hổng thì kẻ tấn công cũng không có quyền root trong container.
- **HEALTHCHECK**: Docker tự gọi `/api/v1/health` mỗi 15 giây. `deploy.sh` dùng `docker compose up --wait` để chờ tới khi mọi container "healthy" mới coi là xong.
- **bcrypt trên Alpine**: Alpine dùng thư viện C `musl` chứ không phải `glibc`. Gói `bcrypt` 6 có sẵn bản dựng cho `linux-arm64/musl`; Dockerfile vẫn cài `python3 make g++` ở bước build phòng khi phải tự biên dịch.

## Câu hỏi thầy có thể hỏi
- *Image và container khác nhau thế nào?* → Image là "khuôn" chỉ đọc; container là một lần chạy cái khuôn đó, có trạng thái riêng. Xóa container thì dữ liệu mất, trừ khi nằm trong volume.
- *Vì sao dữ liệu Postgres không mất khi deploy bản mới?* → Dữ liệu nằm trong volume `pgdata`. Deploy chỉ thay container `api` và `web`; volume giữ nguyên. Chỉ lệnh `docker compose down -v` mới xóa volume, và lệnh đó bị cấm trong `docs/VAN-HANH.md`.
- *Vì sao không cho Postgres mở cổng 5432 ra ngoài?* → Giảm bề mặt tấn công. Chỉ API cần nói chuyện với DB, và nó gọi qua mạng nội bộ Docker.

## Bài tập nhỏ
Chạy `docker image history ghcr.io/phuhuy04/jobnph-api:latest` và tìm lớp (layer) nặng nhất. Thử đoán vì sao nó nặng.
