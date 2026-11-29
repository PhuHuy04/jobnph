# 00 — Tổng quan JobNPH

## JobNPH là gì?
Nền tảng tuyển dụng (dự án học tập, lấy cảm hứng từ TopCV) với 3 vai trò:
- **Ứng viên** — tìm việc, tạo/tải CV, ứng tuyển, theo dõi trạng thái hồ sơ.
- **Nhà tuyển dụng (NTD)** — tạo hồ sơ công ty, đăng tin, xử lý hồ sơ ứng viên.
- **Admin** — duyệt công ty, duyệt tin, quản lý người dùng và danh mục.

## Bức tranh kiến trúc

```mermaid
flowchart LR
  B[Trình duyệt<br/>React SPA] -- HTTPS --> N[Nginx]
  N -- "/" --> S[File tĩnh React]
  N -- "/api/*" --> A[NestJS API]
  N -- "/socket.io" --> A
  A --> P[(PostgreSQL 17)]
  A --> U[/Ổ đĩa: /data/uploads/]
  A --> M[SMTP Gmail]
```

- **Frontend** và **backend** là 2 ứng dụng riêng, nói chuyện với nhau qua **REST API** (JSON).
- **Nginx** là "cửa ngõ" duy nhất mở ra internet: nhận HTTPS rồi chuyển tiếp vào trong.
- **PostgreSQL** chỉ nằm trong mạng nội bộ Docker, người ngoài không chạm tới được.

## Cấu trúc thư mục

```
jobnph/
├── apps/api/        NestJS (backend)
├── apps/web/        React (frontend)
├── infra/           Docker Compose, Nginx, script
├── docs/learn/      Tài liệu học (bạn đang đọc)
├── docs/superpowers Thiết kế (specs) và kế hoạch (plans)
└── docs/PROGRESS.md Tiến độ
```

## Chạy thử ở máy bạn
```bash
docker compose -f infra/docker-compose.dev.yml up -d   # Postgres 17 + Mailpit
npm install                                            # ở thư mục gốc
cp apps/api/.env.example apps/api/.env
npm run seed:demo -w apps/api                          # dữ liệu demo
npm run start:dev -w apps/api                          # API: http://localhost:3000/docs
npm run dev -w apps/web                                # Web: http://localhost:5173
```

## Đọc theo thứ tự nào?
| Phần | Tài liệu |
|---|---|
| Database, index | `01-database-va-index` |
| Backend | `02-nestjs-cau-truc` → `03-xac-thuc-jwt-refresh` → `04-phan-quyen` → `05-tin-tuyen-dung-va-tim-kiem` → `06-ung-tuyen-va-transaction` → `07-upload-file` |
| Lớp 2 (cả 2 phía) | `08-realtime-thong-bao` (Socket.IO, chỉ đẩy sau commit) · `12-cv-builder` (dựng PDF có dấu tiếng Việt) |
| Frontend | `09-frontend-cau-truc` → `10-tanstack-query-zustand` → `11-form-va-validation` |
| Test (cả 2 phía) | `13-test` |
| Đưa lên internet | `14-docker` → `15-ci-cd` → `16-deploy-oracle-https` |
| Ôn bảo vệ | `17-cau-hoi-bao-ve` (tổng hợp câu hỏi của mọi tài liệu) |

## Một request đi qua những đâu? (ví dụ `GET /api/v1/health`)
1. Trình duyệt gửi HTTP request tới cổng 3000.
2. Express (bên dưới NestJS) nhận request → middleware `helmet`, `cookie-parser`, CORS.
3. NestJS tìm controller có route khớp (`HealthController.check`).
4. Controller chạy `SELECT 1` vào DB để chắc DB còn sống.
5. Trả JSON `{ status: 'ok', db: 'up' }`. Nếu có lỗi ở bất kỳ bước nào → `AllExceptionsFilter` đổi thành JSON lỗi chuẩn.

## Câu hỏi thầy có thể hỏi
- *Vì sao tách FE và BE thành 2 app?* → Mỗi bên deploy, scale, test độc lập; backend phục vụ được nhiều client (web, mobile sau này).
- *Vì sao để Postgres không mở cổng ra ngoài?* → Giảm bề mặt tấn công; chỉ API mới cần nói chuyện với DB.
