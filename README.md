# JobNPH — Nền tảng tuyển dụng

[![API CI](https://github.com/PhuHuy04/jobnph/actions/workflows/api-ci.yml/badge.svg)](https://github.com/PhuHuy04/jobnph/actions/workflows/api-ci.yml)
[![Web CI](https://github.com/PhuHuy04/jobnph/actions/workflows/web-ci.yml/badge.svg)](https://github.com/PhuHuy04/jobnph/actions/workflows/web-ci.yml)
[![Deploy](https://github.com/PhuHuy04/jobnph/actions/workflows/deploy.yml/badge.svg)](https://github.com/PhuHuy04/jobnph/actions/workflows/deploy.yml)

Nền tảng kết nối **ứng viên** và **nhà tuyển dụng**: tìm việc, tạo CV online, ứng tuyển, xử lý hồ sơ, hẹn phỏng vấn, thông báo realtime và dashboard thống kê.

🌐 **Web:** https://jobnph.click · 📘 **API (Swagger):** https://jobnph.click/docs

| Vai trò | Tài khoản dùng thử | Mật khẩu |
|---|---|---|
| Ứng viên | `uv1@jobnph.local` … `uv5@jobnph.local` | `Demo@123` |
| Nhà tuyển dụng | `ntd1@jobnph.local` … `ntd5@jobnph.local` | `Demo@123` |

Tài khoản dùng thử không sửa được trang công ty, ảnh đại diện và không viết được đánh giá, để nội dung công khai không bị người lạ thay đổi. Muốn dùng đầy đủ, bạn tự đăng ký tài khoản mới; email xác minh được gửi thật.

> Dự án cuối khóa Fullstack F8 của **Nguyễn Phú Huy**, lấy cảm hứng từ TopCV. Không liên quan và không đại diện cho TopCV.

---

## Ảnh chụp màn hình

| Trang chủ | Tìm việc (gõ không dấu) |
|---|---|
| ![Trang chủ](docs/images/trang-chu.png) | ![Tìm việc](docs/images/tim-viec.png) |
| **Chi tiết tin** | **Tạo CV online, xuất PDF** |
| ![Chi tiết tin](docs/images/chi-tiet-tin.png) | ![Tạo CV](docs/images/tao-cv.png) |
| **Nhà tuyển dụng: kéo thả hồ sơ theo trạng thái** | **Nhà tuyển dụng: dashboard** |
| ![Kéo thả hồ sơ](docs/images/keo-tha-ho-so.png) | ![Dashboard NTD](docs/images/dashboard-ntd.png) |
| **Admin: tổng quan hệ thống** | |
| ![Dashboard admin](docs/images/dashboard-admin.png) | |

## Chức năng

- **Ứng viên:**
  - tìm việc theo từ khóa (không phân biệt dấu) và nhiều bộ lọc;
  - CV tải lên (PDF) hoặc tạo online theo 3 mẫu, xuất PDF ngay trên trình duyệt;
  - ứng tuyển, theo dõi trạng thái, rút hồ sơ;
  - lưu việc, theo dõi và đánh giá công ty;
  - lịch phỏng vấn, thông báo realtime.
- **Nhà tuyển dụng:**
  - hồ sơ công ty (chờ xác minh);
  - vòng đời tin: nháp → duyệt → đăng → đóng / hết hạn;
  - xử lý hồ sơ dạng bảng hoặc kéo thả theo cột;
  - hẹn phỏng vấn, dashboard thống kê theo ngày.
- **Admin:**
  - duyệt công ty và tin, kèm lý do từ chối;
  - khóa / mở khóa người dùng (ngắt phiên ngay lập tức);
  - quản lý ngành nghề, kỹ năng;
  - kiểm duyệt đánh giá, dashboard hệ thống.

## Điểm kỹ thuật nổi bật

- **Luật nghiệp vụ chặt:**
  - vòng đời tin và hồ sơ ứng tuyển nằm trong các máy trạng thái;
  - mọi lần đổi trạng thái chạy trong transaction, có lịch sử;
  - ứng tuyển trùng bị chặn ở cả DB (`UNIQUE`) lẫn khi gửi đồng thời;
  - nộp hồ sơ thì CV được chụp lại thành bản riêng.
- **Realtime đáng tin:** Socket.IO chỉ đẩy thông báo **sau khi transaction commit**. Đăng xuất hay bị khóa thì ngắt đúng phiên đó.
- **Xác thực an toàn:**
  - access token ngắn hạn;
  - refresh token xoay vòng trong cookie `httpOnly`, phát hiện token bị dùng lại;
  - chặn dò mật khẩu theo (IP, email);
  - giới hạn tần suất toàn API, Content-Security-Policy, pool kết nối DB có giới hạn và `statement_timeout`.
- **Tìm kiếm nhanh trên dữ liệu lớn:** PostgreSQL `unaccent` + `pg_trgm` + index GIN, thử với 1 triệu ứng viên (`seed:big`).
- **Kiểm thử nhiều tầng (hơn 450 test tự động):**
  - unit và E2E API với PostgreSQL thật;
  - unit frontend (Testing Library + MSW);
  - contract test giữa frontend và API;
  - Playwright trên trình duyệt thật, và kiểm tra lại web production sau mỗi lần deploy.
- **CI/CD hoàn chỉnh:**
  - build image ARM64;
  - chạy thử cả cụm production trên CI trước khi triển khai (deploy 2 lần liên tiếp phải giữ nguyên dữ liệu);
  - merge xong tự deploy lên **staging** để kiểm tra trước, đạt mới deploy production (cần duyệt);
  - tự deploy lên Oracle Cloud sau khi merge, **không gián đoạn** (blue/green, CI kiểm chứng 0 request lỗi lúc deploy);
  - rollback một nút về bất kỳ bản nào đã build;
  - HTTPS tự gia hạn, sao lưu hằng đêm (mã hóa, đẩy ra Object Storage, mỗi tuần tự kiểm tra khôi phục được).
- **Bảo vệ dữ liệu cá nhân** (Luật 91/2025/QH15): trang Chính sách bảo mật và Điều khoản; người dùng tự **tải dữ liệu** (JSON)
  và **xóa tài khoản** — dữ liệu cá nhân bị xóa/ẩn danh trong một transaction, file CV/ảnh bị xóa, mọi phiên bị thu hồi.
- **Giám sát production:** cảnh báo qua email khi dịch vụ chết, hết RAM, đầy ổ đĩa hoặc quá hạn sao lưu; kiểm tra uptime
  từ bên ngoài; theo dõi lỗi bằng Sentry. Xem [`docs/van-hanh.md`](docs/van-hanh.md).

Chi tiết kiến trúc, luật nghiệp vụ và cơ sở dữ liệu: [`docs/kien-truc.md`](docs/kien-truc.md).

## Công nghệ

| Thành phần | Công nghệ |
|---|---|
| Backend | NestJS, TypeORM, PostgreSQL 17, Socket.IO, Swagger, Joi |
| Frontend | React 19, Vite, TypeScript, Tailwind CSS 4, TanStack Query, Zustand, React Hook Form + Zod, Recharts, @dnd-kit, @react-pdf/renderer |
| Kiểm thử | Vitest, Supertest, Testing Library, MSW, Playwright |
| Hạ tầng | Docker (ARM64), Nginx, Caddy + Let's Encrypt ([nph-server](https://github.com/PhuHuy04/nph-server)), GitHub Actions, GHCR, Oracle Cloud |

---

## Chạy trên máy

**Cần có:** Node.js 22+, Docker Desktop, Git.

```bash
git clone https://github.com/PhuHuy04/jobnph.git
cd jobnph

# PostgreSQL 17 (cổng 5433) + Mailpit (xem mail tại http://localhost:8025)
docker compose -f infra/docker-compose.dev.yml up -d

npm install
cp apps/api/.env.example apps/api/.env

npm run seed:demo -w apps/api     # tạo bảng + dữ liệu demo kèm logo, ảnh bìa, ảnh đại diện minh họa (~10 giây)
npm run start:dev -w apps/api     # API: http://localhost:3000 (Swagger: /docs)
npm run dev -w apps/web           # Web: http://localhost:5173
```

Máy local có thêm tài khoản admin: `admin@jobnph.local` / `Demo@123`.

Dữ liệu demo: 20 ngành (kèm ngành con), 60 kỹ năng, 200 công ty, 3.000 tin, 5.000 ứng viên, khoảng 12.000 hồ sơ ứng tuyển có lịch sử trạng thái.
Muốn thử hiệu năng: `npm run seed:big -w apps/api` (10.000 công ty, 1.000.000 ứng viên).

## Kiểm thử

| Lệnh | Phạm vi |
|---|---|
| `npm test -w apps/api` | Unit backend |
| `npm run test:e2e -w apps/api` | E2E API với PostgreSQL thật (DB `jobnph_test`) |
| `npm test -w apps/web` | Unit frontend |
| `npm run test:contract -w apps/web` | Kiểu dữ liệu frontend khớp API thật (cần API đang chạy) |
| `npm run e2e -w apps/web` | Playwright: các luồng chính trên trình duyệt thật, và giao diện điện thoại (khổ 360px) không bị tràn ngang |
| `npm run lint -w apps/api`, `npm run lint -w apps/web`, `npm run typecheck -w apps/web` | Kiểm tra code |

## Cấu trúc thư mục

```
jobnph/
├── apps/api/        Backend NestJS (src/modules: mỗi nghiệp vụ một module; src/database: migration + seed; test: E2E)
├── apps/web/        Frontend React (src/features: trang theo vai trò; e2e: Playwright)
├── infra/           Docker Compose dev/prod, cấu hình Nginx, script deploy / sao lưu / khôi phục
├── docs/            Kiến trúc, ảnh chụp màn hình
└── .github/         CI và workflow deploy
```

## Quy trình phát triển

Mọi thay đổi đi qua Pull Request, CI và người duyệt trước khi lên production. Chi tiết: [CONTRIBUTING.md](CONTRIBUTING.md). Lịch sử phiên bản: [CHANGELOG.md](CHANGELOG.md).

## Giấy phép

Dự án học tập cá nhân. Mã nguồn được công khai để **xem và đánh giá** (giảng viên, nhà tuyển dụng); mọi quyền khác
được bảo lưu — không sao chép, sửa đổi, triển khai lại hay dùng như sản phẩm của mình khi chưa được cho phép. Xem [LICENSE](LICENSE).
"TopCV" là thương hiệu của chủ sở hữu tương ứng.
Font **Be Vietnam Pro** (dùng trong CV xuất PDF) theo giấy phép SIL Open Font License 1.1 (`apps/web/public/fonts/OFL.txt`).
Ảnh minh họa trong dữ liệu demo do server tự vẽ khi seed: logo và ảnh bìa là thiết kế riêng của dự án (không dùng logo của công ty thật); ảnh đại diện dùng bộ [Avataaars](https://avataaars.com) của Pablo Stanley qua thư viện DiceBear (miễn phí cả mục đích thương mại).
