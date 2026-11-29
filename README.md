# JobNPH — Nền tảng tuyển dụng

> Dự án cuối khóa Fullstack F8 của **Nguyễn Phú Huy**. Dự án học tập, lấy cảm hứng từ TopCV.
> Không liên quan và không đại diện cho TopCV.

JobNPH kết nối **ứng viên** và **nhà tuyển dụng**:
- **Ứng viên:** tìm việc, tạo CV online (xuất PDF) hoặc tải CV lên, ứng tuyển, nhận thông báo realtime, xem lịch phỏng vấn, theo dõi và đánh giá công ty.
- **Nhà tuyển dụng:** tạo hồ sơ công ty, đăng tin, xử lý hồ sơ ứng viên (dạng bảng hoặc kéo thả theo cột), hẹn phỏng vấn, xem dashboard thống kê.
- **Admin:** duyệt công ty và tin, kiểm duyệt đánh giá, quản lý người dùng, xem dashboard hệ thống.

| Thành phần | Công nghệ |
|---|---|
| Backend | NestJS 12, TypeORM, PostgreSQL 17, Socket.IO, Swagger |
| Frontend | React 19 + Vite + TypeScript, Tailwind 4, TanStack Query, Zustand, Recharts, @dnd-kit, @react-pdf/renderer |
| Hạ tầng | Docker (image ARM64), Nginx, cổng vào chung Caddy + Let's Encrypt ([nph-server](https://github.com/PhuHuy04/nph-server)), GitHub Actions (CI/CD), Oracle Cloud |

🌐 **Web chạy thật: https://jobnph.click** · API docs: https://jobnph.click/docs

**Thử ngay:** ứng viên `uv1@jobnph.local`, nhà tuyển dụng `ntd1@jobnph.local`, mật khẩu `Demo@123` (hoặc tự đăng ký tài khoản mới, email xác minh gửi thật). Trên web thật, tài khoản admin dùng mật khẩu riêng không công khai.

Tiến độ: xem [`docs/PROGRESS.md`](docs/PROGRESS.md) · Vận hành server: [`docs/VAN-HANH.md`](docs/VAN-HANH.md) · Tài liệu học: [`docs/learn/`](docs/learn/) · Thiết kế: [`docs/superpowers/specs/`](docs/superpowers/specs/)

---

## Chạy dự án trên máy

### Cần cài sẵn
- **Node.js 22** trở lên (`node -v`)
- **Docker Desktop** (để chạy PostgreSQL và Mailpit)
- Git

### Các bước
```bash
# 1. Lấy code
git clone https://github.com/PhuHuy04/jobnph.git
cd jobnph

# 2. Bật PostgreSQL 17 (cổng 5433) + Mailpit (xem mail giả tại http://localhost:8025)
docker compose -f infra/docker-compose.dev.yml up -d

# 3. Cài thư viện (ở thư mục gốc)
npm install

# 4. Tạo file cấu hình cho API
cp apps/api/.env.example apps/api/.env

# 5. Tạo bảng + nạp dữ liệu demo (~5 giây)
npm run seed:demo -w apps/api

# 6. Chạy API (cửa sổ terminal 1)
npm run start:dev -w apps/api

# 7. Chạy giao diện web (cửa sổ terminal 2)
npm run dev -w apps/web
```

Mở **http://localhost:5173** để dùng web (Vite tự chuyển `/api` sang API cổng 3000).

Mở **http://localhost:3000/docs** để xem và gọi thử toàn bộ API (Swagger). Bấm **Authorize**, dán `accessToken` lấy từ `POST /api/v1/auth/login`.

### Tài khoản demo (mật khẩu chung: `Demo@123`; trên web thật admin dùng mật khẩu riêng)
| Vai trò | Email | Ghi chú |
|---|---|---|
| Admin | `admin@jobnph.local` | Duyệt công ty, duyệt tin, quản lý người dùng |
| Nhà tuyển dụng | `ntd1@jobnph.local` … `ntd5@jobnph.local` | Mỗi người có 1 công ty đã xác minh, nhiều tin, hồ sơ, đánh giá và lịch phỏng vấn sắp tới |
| Ứng viên | `uv1@jobnph.local` … `uv5@jobnph.local` | Có CV, đã ứng tuyển, đã lưu việc; `uv1` có thêm 1 CV tạo online và theo dõi 5 công ty demo |

Dữ liệu demo: 20 ngành (kèm ngành con), 60 kỹ năng, 200 công ty, 3.000 tin, 5.000 ứng viên, ~12.000 hồ sơ ứng tuyển có lịch sử trạng thái hợp lệ.

### Dữ liệu lớn để thử hiệu năng (tùy chọn)
```bash
npm run seed:big -w apps/api   # 10.000 công ty, 1.000.000 ứng viên — mất vài phút
```

---

## Lệnh hay dùng (trong `apps/api`)

| Lệnh | Ý nghĩa |
|---|---|
| `npm run start:dev` | Chạy API, tự khởi động lại khi sửa code |
| `npm test` | Unit test |
| `npm run test:e2e` | Test e2e với PostgreSQL thật (DB `jobnph_test`) |
| `npm run lint` | Kiểm tra code |
| `npm run migration:run` / `migration:revert` | Chạy / lùi migration |
| `npm run seed:demo` | Nạp lại dữ liệu demo (chạy lại bao nhiêu lần cũng được) |
| `npm run seed:admin` | Tạo admin từ `ADMIN_EMAIL` / `ADMIN_PASSWORD` (dùng trên server thật) |

## Lệnh hay dùng (trong `apps/web`)

| Lệnh | Việc |
|---|---|
| `npm run dev` | Chạy web ở http://localhost:5173 |
| `npm test` | Unit test (Vitest + Testing Library + MSW) |
| `npm run test:contract` | Kiểm tra kiểu dữ liệu FE khớp API thật (cần API đang chạy + dữ liệu demo) |
| `npm run e2e` | 9 luồng E2E (11 test) trên trình duyệt thật (tự build API, tạo DB `jobnph_e2e`, email giả). Máy đã có Chrome: thêm `PW_EXECUTABLE_PATH=/usr/bin/google-chrome` |
| `npm run lint` / `npm run typecheck` | Kiểm tra code |

## Cấu trúc thư mục
```
jobnph/
├── apps/api/            Backend NestJS
│   ├── src/modules/     Mỗi nghiệp vụ một module (auth, jobs, applications…)
│   ├── src/database/    Migration + seed
│   └── test/            Test e2e
├── apps/web/            Frontend React
├── infra/               Docker Compose, Nginx, script
└── docs/                Tiến độ, tài liệu học, thiết kế, kế hoạch
```

## Giấy phép
Dự án học tập cá nhân. Tên "TopCV" là thương hiệu của chủ sở hữu tương ứng.
Font **Be Vietnam Pro** (dùng trong CV xuất PDF) theo giấy phép SIL Open Font License 1.1 — xem `apps/web/public/fonts/OFL.txt`.
