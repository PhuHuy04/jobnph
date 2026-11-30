# Kiến trúc và luật nghiệp vụ

## 1. Tổng quan

```
Trình duyệt ──HTTPS──▶ Caddy (cổng vào chung của máy chủ, giữ 80/443, chứng chỉ Let's Encrypt)
                         └──▶ Nginx (container web)
                                ├── /             → file tĩnh React (SPA)
                                ├── /api/*        → NestJS API (cổng 3000, mạng nội bộ)
                                ├── /socket.io/*  → NestJS Socket.IO (WebSocket)
                                ├── /uploads/*    → file công khai (logo, ảnh) qua API
                                └── /docs         → Swagger UI
NestJS API ──▶ PostgreSQL 17 (chỉ trong mạng nội bộ Docker)
NestJS API ──▶ volume /data/uploads (CV, logo, avatar)
NestJS API ──▶ SMTP (dev: Mailpit; prod: Gmail)
```

Monorepo dùng npm workspaces:

| Thư mục | Nội dung |
|---|---|
| `apps/api` | NestJS: mỗi nghiệp vụ một module trong `src/modules`, migration và seed trong `src/database` |
| `apps/web` | React 19 + Vite: trang theo vai trò trong `src/features`, gọi API trong `src/api` |
| `infra` | Docker Compose (dev/prod), cấu hình Nginx, script deploy / sao lưu / khôi phục |
| `.github/workflows` | CI cho API, web và workflow deploy |

## 2. Vai trò và chức năng

| Vai trò | Chức năng chính |
|---|---|
| Khách | Tìm việc (từ khóa không dấu, lọc tỉnh / ngành / lương / kinh nghiệm / hình thức / cấp bậc), xem tin, trang công ty, đánh giá; đăng ký, đăng nhập, quên mật khẩu |
| Ứng viên | Hồ sơ cá nhân; CV tải lên (PDF ≤ 5 MB) hoặc tạo online theo 3 mẫu và xuất PDF; ứng tuyển, theo dõi trạng thái, rút hồ sơ; lưu việc; theo dõi và đánh giá công ty; thông báo realtime; lịch phỏng vấn |
| Nhà tuyển dụng | Hồ sơ công ty (chờ admin xác minh); đăng tin (nháp → duyệt → đăng → đóng); xử lý hồ sơ dạng bảng hoặc kéo thả theo cột trạng thái; hẹn phỏng vấn; dashboard thống kê |
| Admin | Duyệt công ty và tin (kèm lý do từ chối); quản lý người dùng (khóa / mở khóa); ngành nghề, kỹ năng; ẩn đánh giá vi phạm; dashboard hệ thống |

## 3. Luật nghiệp vụ

### Tài khoản
- Email duy nhất (không phân biệt hoa thường). Mật khẩu ≥ 8 ký tự, có chữ và số, lưu bằng bcrypt.
- Phải xác minh email trước khi ứng tuyển hoặc đăng tin.
- Đăng nhập sai 5 lần trong 15 phút theo cặp (IP, email) → tạm khóa 15 phút.
- Khóa tài khoản → mọi phiên đăng nhập bị thu hồi và kết nối realtime bị ngắt ngay.
- Một nhà tuyển dụng thuộc đúng một công ty.
- **Tự xóa tài khoản** (cần mật khẩu, admin và tài khoản demo không xóa được), chạy trong một transaction:
  - ứng viên: hồ sơ, CV (cả nội dung CV online), ảnh, việc đã lưu, công ty theo dõi, đánh giá bị xóa; điểm công ty được tính lại;
    hồ sơ ứng tuyển được giữ cho nhà tuyển dụng nhưng không còn CV/thư, đang xử lý → `WITHDRAWN` (có lịch sử), phỏng vấn sắp tới bị hủy;
  - nhà tuyển dụng: rời công ty; công ty không còn ai quản lý thì tin đang tuyển/chờ duyệt bị đóng; thông tin công ty giữ lại;
  - email đổi thành địa chỉ `.invalid` (email cũ đăng ký lại được), thu hồi mọi refresh token, file xóa sau khi commit.
- **Tải dữ liệu của tôi:** `GET /account/export` trả JSON toàn bộ dữ liệu cá nhân (không có mật khẩu/token).

### Công ty
- `PENDING` → `VERIFIED` | `REJECTED` (kèm lý do). Bị từ chối thì sửa và gửi lại.
- Chỉ công ty đã xác minh mới gửi tin đi duyệt. Mã số thuế là duy nhất.

### Tin tuyển dụng
```
DRAFT ──gửi duyệt──▶ PENDING ──admin duyệt──▶ PUBLISHED ──NTD đóng──▶ CLOSED
                       │                         │
                       └─admin từ chối─▶ REJECTED └─quá hạn nộp (cron mỗi giờ)─▶ EXPIRED
REJECTED ──sửa & gửi lại──▶ PENDING
```
- Mọi bước chuyển hợp lệ nằm trong một "máy trạng thái" duy nhất (`job-status.machine.ts`), kèm vai trò được phép thực hiện.
- `salary_min ≤ salary_max` hoặc chọn "Thỏa thuận". Hạn nộp từ ngày mai đến tối đa 90 ngày.
- Sửa tiêu đề, mô tả hoặc lương của tin đang đăng → tin quay lại chờ duyệt.
- Lượt xem: mỗi người chỉ tính 1 lần trong 30 phút.

### Ứng tuyển
```
APPLIED ──NTD mở hồ sơ──▶ VIEWED ──▶ SHORTLISTED ──▶ INTERVIEW ──▶ OFFERED ──▶ HIRED
   └──────────── trạng thái chưa kết thúc ────────────▶ REJECTED (NTD)
   └──── trước OFFERED ────▶ WITHDRAWN (ứng viên tự rút)
```
- Chỉ ứng tuyển tin đang đăng và còn hạn. Mỗi ứng viên chỉ ứng tuyển một lần mỗi tin: ràng buộc `UNIQUE` trong DB, và hai request đồng thời vẫn chỉ tạo một hồ sơ.
- Khi nộp, hệ thống **chụp lại bản CV**. Ứng viên sửa hay xóa CV sau đó không làm đổi hồ sơ đã nộp.
- Chỉ nhà tuyển dụng của công ty sở hữu tin mới xem được hồ sơ và tải CV. CV không có đường dẫn công khai.
- Đổi trạng thái chạy trong **một transaction**: cập nhật hồ sơ, ghi `application_status_history`, tạo thông báo. Thông báo realtime chỉ được đẩy **sau khi transaction commit**, rollback thì không gửi.

### Phỏng vấn, đánh giá, theo dõi
- Hẹn phỏng vấn tự chuyển hồ sơ `SHORTLISTED` → `INTERVIEW`. Hồ sơ bị từ chối hoặc rút → lịch phỏng vấn tự hủy. Giờ hẹn phải sau hiện tại ít nhất 30 phút.
- Mỗi ứng viên đánh giá một công ty một lần (sửa được). Điểm trung bình được tính lại trong cùng transaction, có khóa dòng công ty để hai đánh giá đồng thời không làm lệch số. Đánh giá bị ẩn không tính điểm.
- Người theo dõi được báo khi công ty đăng tin mới, chỉ ở lần đăng đầu tiên của tin.

## 4. Cơ sở dữ liệu
- PostgreSQL 17, quản lý bằng **migration viết tay** (không dùng `synchronize`).
- Bảng nghiệp vụ có cột audit và xóa mềm: `created_at/by`, `modified_at/by`, `deleted_at/by`.
- Toàn vẹn dữ liệu đặt ở DB: khóa ngoại, `UNIQUE`, `CHECK`, enum.
- **Tìm kiếm không dấu:** extension `unaccent` + `pg_trgm`. Cột `search_vector` sinh từ tiêu đề và mô tả đã bỏ dấu, có index GIN, nên gõ "ke toan" vẫn ra "Kế toán".
- **Index** cho các cột hay lọc: `jobs(status, due_date)`, `jobs(category_id)`, `job_locations(province_id)`, `applications(job_id, status)`, `notifications(user_id, read_at)`…
- **Dữ liệu mẫu:** `seed:demo` (200 công ty, 3.000 tin, 5.000 ứng viên, khoảng 12.000 hồ sơ có lịch sử trạng thái hợp lệ); `seed:big` (10.000 công ty, 1.000.000 ứng viên) để thử hiệu năng.

Bảng chính: `users`, `refresh_tokens`, `email_tokens`, `provinces`, `wards`, `categories` (cây 2 cấp), `skills`, `companies`, `company_addresses`, `company_members`, `candidate_profiles`, `cvs`, `jobs`, `job_locations`, `job_skills`, `applications`, `application_status_history`, `interviews`, `saved_jobs`, `company_follows`, `company_reviews`, `notifications`.

## 5. Backend (NestJS)
- **Quy ước API:**
  - tiền tố `/api/v1`, Swagger tại `/docs`;
  - danh sách trả về `{ items, meta: { page, limit, total, totalPages } }`, `limit ≤ 50`;
  - lỗi thống nhất `{ statusCode, error, message, details? }`, thông báo bằng tiếng Việt.
- **Phân quyền:** `JwtAuthGuard` + `@Roles(...)`, cộng với kiểm tra quyền sở hữu trong service (nhà tuyển dụng chỉ thao tác trên dữ liệu công ty mình).
- **Xác thực:**
  - Access token JWT 15 phút. Refresh token 7 ngày trong cookie `httpOnly, Secure, SameSite=Lax`; DB chỉ lưu bản hash.
  - Refresh token **xoay vòng** mỗi lần dùng, bằng một câu `UPDATE` nguyên tử.
  - Phát hiện token cũ bị dùng lại → thu hồi cả "họ" token. Có khoảng ân hạn 20 giây cho trường hợp nhiều tab làm mới cùng lúc.
- **Upload:** kiểm tra cả magic bytes, không chỉ đuôi file. CV chỉ tải qua API có kiểm tra quyền.
- **Realtime (Socket.IO):**
  - xác thực bằng access token lúc kết nối; phòng `user:{id}` và `session:{sid}`;
  - đăng xuất hoặc bị khóa → ngắt đúng phiên đó;
  - thông báo vẫn được lưu DB để xem lại khi không online.
- **Cron:** mỗi giờ chuyển tin quá hạn sang `EXPIRED`; mỗi đêm dọn token hết hạn.
- **Bảo mật khác:**
  - `helmet`, CORS theo `APP_URL`, lọc HTML mô tả tin bằng `sanitize-html`;
  - giới hạn tần suất 3 tầng: toàn API 600 request/phút/IP, upload 30/phút, đăng nhập/quên mật khẩu/gửi lại email chặt hơn nữa (429 kèm thông báo tiếng Việt);
  - trang web có Content-Security-Policy (chỉ chạy script của chính trang), Permissions-Policy, HSTS gồm tên miền con;
  - giới hạn dung lượng file đồng bộ 3 tầng (Nginx = API = trình duyệt, có test đối chiếu);
  - pool kết nối Postgres có giới hạn, mọi truy vấn có hạn thời gian (`statement_timeout`), transaction bỏ dở bị hủy sau 60 giây;
  - cấu hình môi trường được kiểm tra bằng Joi: production không khởi động nếu dùng giá trị mặc định của máy dev.

## 6. Frontend (React)
- Vite + React 19 + TypeScript, Tailwind CSS 4, React Router, **TanStack Query** (dữ liệu server), **Zustand** (phiên đăng nhập), React Hook Form + Zod, axios (tự làm mới token khi gặp 401), socket.io-client, Recharts, @dnd-kit (kéo thả hồ sơ), @react-pdf/renderer (xuất CV PDF ngay trên trình duyệt, font Be Vietnam Pro).
- Route bảo vệ theo vai trò: `/ung-vien/*`, `/nha-tuyen-dung/*`, `/admin/*`.
- Mọi danh sách đều có 3 trạng thái: đang tải, rỗng, lỗi. Responsive từ mobile.
- **Mạng chập chờn / máy chủ lỗi:**
  - thanh báo khi mất mạng và khi có mạng lại (React Query tự tải lại dữ liệu đang xem);
  - thao tác lưu/gửi khi mất mạng báo lỗi ngay, không treo nút hay tự gửi lại về sau;
  - mỗi request chờ tối đa 20 giây (upload 120 giây), quá hạn thì báo "Máy chủ phản hồi quá lâu";
  - thông báo phân biệt rõ: mất mạng / quá thời gian chờ / không tới được máy chủ / máy chủ bận (502–504) / lỗi do API trả về;
  - truy vấn chỉ tự thử lại 1 lần với lỗi mạng hoặc 5xx, không thử lại lỗi 4xx hay quá thời gian chờ.
- **Chống bấm 2 lần:** nút gửi bị khóa và hiện vòng quay khi đang xử lý (`Button loading`); nút bật/tắt (lưu tin, theo dõi) bỏ qua cú bấm khi lệnh trước chưa xong; nút thao tác trên danh sách tin bị khóa trong lúc một thao tác đang chạy.
- **Khôi phục phiên khi tải trang** bằng `POST /auth/session`: khách nhận "chưa đăng nhập" (200) thay vì lỗi 401, nên Console sạch. `/auth/refresh` giữ ý nghĩa 401 = phiên hết hạn cho request đang chạy.

## 7. Kiểm thử

| Loại | Công cụ | Phạm vi |
|---|---|---|
| Unit backend | Vitest | Máy trạng thái, luật ứng tuyển / phỏng vấn, tính điểm đánh giá, cấu hình môi trường, mail |
| E2E API | Vitest + Supertest + PostgreSQL thật | Mỗi module: đường đúng, sai quyền (401/403), dữ liệu sai (400), trùng lặp (409), đồng thời |
| Unit frontend | Vitest + Testing Library + MSW | Form, validation, hook, component |
| Contract | Vitest | Schema Zod của frontend khớp với API thật |
| E2E trình duyệt | Playwright | Đăng ký → xác minh → ứng tuyển; duyệt công ty và tin; chuyển trạng thái → thông báo realtime; tạo CV online → PDF; khóa tài khoản… |
| Kiểm tra production | Playwright | Chạy trên web thật sau mỗi lần deploy |

## 8. Triển khai
1. **Docker:** Dockerfile multi-stage cho API (Node 22 Alpine, chạy bằng user không phải root) và web (Nginx Alpine chứa file React). Image `linux/arm64` được build trên runner ARM của GitHub.
2. **CI:** lint, typecheck, unit, E2E cho mỗi PR.
3. **CD (`deploy.yml`):**
   - test → build và đẩy image lên GHCR;
   - **chạy thử cả cụm production trên runner** (deploy 2 lần liên tiếp phải giữ nguyên dữ liệu, kiểm tra WebSocket, HTTPS, không lộ bí mật trong log);
   - deploy lên **staging** (`staging.jobnph.click`: cụm riêng trên cùng máy, cần mật khẩu xem trang, noindex, không gửi email) rồi kiểm tra web thật ở đó; staging đạt mới tới production;
   - SSH vào máy chủ chạy `infra/scripts/deploy.sh` (thay container **không gián đoạn**: container mới song song, khỏe rồi mới tắt container cũ);
   - kiểm tra web thật bằng curl và Playwright (đúng phiên bản vừa deploy);
   - **rollback** về bất kỳ commit nào đã build bằng workflow `Rollback` (dùng lại image trên GHCR, không build lại).
4. **`deploy.sh` idempotent:**
   - sinh bí mật ngẫu nhiên ở lần đầu, các lần sau giữ nguyên;
   - chạy migration trước khi thay API (migration chỉ thêm, nên API cũ vẫn chạy được trong lúc thay);
   - seed dữ liệu demo chỉ một lần;
   - chờ health check.
5. **Máy chủ:** Oracle Cloud (ARM). Cổng vào chung Caddy ([nph-server](https://github.com/PhuHuy04/nph-server)) lo HTTPS cho nhiều dự án. Mỗi dự án chạy trong mạng Docker riêng. Postgres không mở cổng ra ngoài.
6. **Vận hành:**
   - sao lưu DB + file upload mỗi đêm (giữ 7 bản trên VM), mã hóa AES-256 rồi đẩy ra Object Storage (giữ 30 ngày);
   - mỗi tuần tự khôi phục bản trên kho vào Postgres tạm để chứng minh bản sao lưu dùng được;
   - có script tải về + khôi phục và quy trình dựng lại khi mất VM;
   - giới hạn RAM từng container; log xoay vòng.
7. **Giám sát** (chi tiết: [`van-hanh.md`](van-hanh.md)):
   - `monitor.sh` (cron 5 phút) kiểm tra container, crash, RAM/CPU/ổ đĩa, sao lưu, chứng chỉ và gửi email khi trạng thái đổi;
   - workflow Uptime kiểm tra web từ bên ngoài 15 phút/lần, mở issue `incident` khi sập;
   - Sentry (tùy chọn) bắt lỗi 500 của API và lỗi JavaScript trên trình duyệt, đã gỡ dữ liệu cá nhân;
   - `ops.sh` xem tình trạng, log, số liệu ngay trên VM.
