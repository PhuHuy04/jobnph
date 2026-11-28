# Thiết kế dự án cuối khóa F8 — Nền tảng tuyển dụng kiểu TopCV

> Trạng thái: **ĐÃ DUYỆT** (Huy, 28/11/2026 14:30)
> Ngày: 28/11/2026 · Người viết: Claude · Người duyệt: Huy
> Tên sản phẩm: **JobNPH** (đã chốt — không dùng tên/logo/màu TopCV thật). Repo: `github.com/PhuHuy04/jobnph` (public)

Ký hiệu trong tài liệu:
- **[Huy chọn]** — điều Huy đã quyết trong cuộc trao đổi.
- **[Claude đề xuất]** — điều mình tự quyết, Huy có thể sửa.

---

## 1. Mục đích và lý do

- Đây là bài **bảo vệ cuối khóa Fullstack F8**. Đề của thầy: làm toàn bộ backend + frontend giống một app TopCV thực thụ, đủ chức năng, các phần khớp nghiệp vụ với nhau, test kỹ từng phần. **[Huy chọn]**
- Huy muốn **hiểu rõ từng phần** (kể cả phần đưa web lên internet) để trả lời thầy, và muốn dự án là **cuốn sổ ghi lại cả quá trình học** để sau này xem lại. **[Huy chọn]**
- Phạm vi: **hướng B — đầy đủ như TopCV thật** (tạo CV online, thông báo realtime, dashboard thống kê, đánh giá công ty…). **[Huy chọn]**
- Cách làm việc: Claude viết code, Huy duyệt, chạy thử và học lại. **[Huy chọn]**
- Bản mẫu của thầy (`topcv.sql`, `docker-compose.yml`) chỉ là ví dụ; bài của Huy phải chi tiết, chuyên nghiệp hơn. **[Huy chọn]**

## 2. Mục tiêu / Không làm / Dấu hiệu thất bại

**Mục tiêu**
1. Một nền tảng tuyển dụng chạy thật trên internet, có HTTPS, 3 vai trò: Ứng viên, Nhà tuyển dụng, Admin.
2. Nghiệp vụ chặt chẽ: có luật rõ ràng (ai được làm gì, khi nào), có trạng thái và lịch sử thay đổi.
3. Có test tự động cho backend (unit + e2e) và các luồng chính trên frontend (E2E bằng trình duyệt).
4. Có tài liệu học (`docs/learn/`) giải thích từng phần bằng tiếng Việt, kèm sơ đồ.
5. Dùng đúng những gì khóa đã dạy: PostgreSQL 17, Docker, NestJS (DTO, Swagger, entity, service, transaction), React + TS, Tailwind, TanStack Query, Zustand, React Hook Form + Zod, React Router, JWT/cookie, upload file.

**Không làm (non-goals)**
- Thanh toán thật (mua gói đăng tin VIP). Nếu còn thời gian chỉ làm **giả lập** (lớp 3).
- Chat realtime giữa ứng viên và nhà tuyển dụng.
- App mobile native. Web responsive là đủ.
- Đa ngôn ngữ: chỉ tiếng Việt.
- Gợi ý việc làm bằng AI/ML.

**Dấu hiệu thất bại (anti-goals) — dù chạy được vẫn coi là hỏng**
- Huy không giải thích được một phần nào đó khi thầy hỏi → mỗi module phải có tài liệu học.
- Ngày bảo vệ không có bản nào chạy ổn → luôn làm theo lớp, lớp nào xong cũng deploy được.
- Nhiều tính năng nhưng nghiệp vụ lỏng (ví dụ ứng tuyển 2 lần, ứng tuyển tin đã hết hạn, sửa hồ sơ người khác).
- Mạo danh TopCV (dùng tên, logo, màu thương hiệu thật) khi đưa lên internet.
- Tốn tiền Oracle Cloud (Huy không muốn bị trừ thẻ).

## 3. Ràng buộc

- **Thời gian:** khoảng 3 ngày.
- **Máy chủ:** VM Oracle "NPH-server" — **Ampere A1 (chip ARM64)**, 2 OCPU / 12 GB RAM, Ubuntu, Singapore, đăng nhập SSH bằng user `ubuntu`. Máy này còn chạy dự án khác → phải chạy gọn.
  - Hệ quả: mọi Docker image phải có bản `linux/arm64`. GitHub Actions sẽ build image arm64.
  - Ảnh Ubuntu của Oracle mặc định có rule `iptables` chặn cổng 80/443 → phải mở cả ở Security List lẫn trong `iptables`.
- **Chi phí:** chỉ dùng tài nguyên miễn phí (Always Free của Oracle, GitHub, Let's Encrypt).
- **Database:** PostgreSQL 17, giống môi trường của thầy.
- **Dữ liệu địa giới:** dùng lại danh sách 34 tỉnh/thành và phường/xã (sau sáp nhập 2025) trong file của thầy.

## 4. Các cách dựng đã cân nhắc

| Cách | Mô tả | Được | Mất |
|---|---|---|---|
| **1. NestJS API + React SPA + Docker Compose** ✅ | 2 ứng dụng riêng, Nginx đứng trước làm reverse proxy + HTTPS, deploy lên VM Oracle, CI/CD bằng GitHub Actions | Bám đúng khóa học; thể hiện rõ phần DevOps; tách bạch FE/BE dễ giải thích | Nhiều thành phần; deploy cần thao tác trên server |
| 2. Next.js fullstack | Một app làm cả FE lẫn API, deploy Vercel | Ít thành phần | Bỏ qua NestJS vừa học; backend mỏng khi bảo vệ |
| 3. Express thuần + React | Thay NestJS bằng Express | Đơn giản | Thiếu cấu trúc module/DTO/guard; dự án lớn dễ rối |

**Đã chọn: Cách 1.** **[Huy chọn]**

## 5. Kiến trúc tổng thể

```
Trình duyệt ──HTTPS──▶ Nginx (443)
                        ├── /            → file tĩnh React (đã build)
                        ├── /api/*       → NestJS API (cổng 3000, nội bộ)
                        ├── /socket.io/* → NestJS Socket.IO (WebSocket)
                        └── /docs        → Swagger UI
NestJS API ──▶ PostgreSQL 17 (chỉ mạng nội bộ Docker, không mở ra ngoài)
NestJS API ──▶ /data/uploads (volume trên ổ đĩa VM: CV, logo, avatar)
NestJS API ──▶ SMTP (dev: Mailpit để xem mail giả; prod: xem Q5)
```

**Cấu trúc thư mục (monorepo)** **[Claude đề xuất]**
```
jobnph/
├── apps/
│   ├── api/          # NestJS
│   └── web/          # React + Vite
├── infra/
│   ├── docker-compose.dev.yml
│   ├── docker-compose.prod.yml
│   ├── nginx/
│   └── scripts/      # backup, deploy
├── docs/
│   ├── superpowers/specs/   # tài liệu thiết kế (file này)
│   └── learn/               # tài liệu học cho Huy
└── .github/workflows/       # CI/CD
```

## 6. Vai trò và chức năng

Chức năng chia **3 lớp**. Lớp nào xong cũng phải chạy, test xong và deploy được rồi mới sang lớp sau.

### 6.1 Khách (chưa đăng nhập)
- Trang chủ: ô tìm kiếm, việc làm nổi bật, ngành nghề, công ty hàng đầu. *(Lớp 1)*
- Tìm việc: từ khóa (không phân biệt dấu), lọc theo tỉnh, ngành, mức lương, kinh nghiệm, hình thức làm việc, cấp bậc; sắp xếp mới nhất / lương cao; phân trang. *(Lớp 1)*
- Xem chi tiết tin tuyển dụng, trang công ty, đánh giá công ty. *(Lớp 1, đánh giá ở Lớp 2)*
- Đăng ký (chọn vai trò Ứng viên hoặc Nhà tuyển dụng), đăng nhập, quên mật khẩu. *(Lớp 1)*

### 6.2 Ứng viên
- Hồ sơ cá nhân: thông tin, avatar, địa chỉ, kinh nghiệm, mức lương mong muốn, bật/tắt "đang tìm việc". *(Lớp 1)*
- Quản lý CV: **upload PDF** (tối đa 5 MB), đặt CV mặc định. *(Lớp 1)*
- **Tạo CV online:** điền theo mục (thông tin, mục tiêu, kinh nghiệm, học vấn, kỹ năng, dự án), chọn 2–3 mẫu, xem trước, xuất PDF. *(Lớp 2)*
- Ứng tuyển: chọn CV + thư giới thiệu; theo dõi trạng thái; rút hồ sơ. *(Lớp 1)*
- Lưu việc làm, theo dõi công ty. *(Lớp 1: lưu việc; Lớp 2: theo dõi công ty)*
- Viết đánh giá công ty (1–5 sao, ưu/nhược điểm, ẩn danh tùy chọn). *(Lớp 2)*
- Nhận thông báo realtime khi hồ sơ đổi trạng thái hoặc có lịch phỏng vấn. *(Lớp 2)*
- Thông báo việc làm mới qua email theo tiêu chí đã lưu. *(Lớp 3)*

### 6.3 Nhà tuyển dụng
- Tạo và cập nhật hồ sơ công ty (mã số thuế, logo, ảnh bìa, quy mô, địa chỉ nhiều chi nhánh); chờ Admin xác minh. *(Lớp 1)*
- Mời thêm thành viên tuyển dụng vào công ty. *(Lớp 3)*
- Tin tuyển dụng: tạo nháp → gửi duyệt → đăng → đóng; sửa; nhân bản tin. *(Lớp 1)*
- Quản lý ứng viên theo từng tin: xem danh sách, lọc theo trạng thái, xem/tải CV, chuyển trạng thái, ghi chú. *(Lớp 1)*
- Hẹn phỏng vấn (thời gian, địa điểm/link) → ứng viên được báo. *(Lớp 2)*
- Dashboard: số tin đang mở, lượt xem, số hồ sơ theo trạng thái, biểu đồ hồ sơ theo ngày. *(Lớp 2)*
- Nhận thông báo realtime khi có hồ sơ mới. *(Lớp 2)*
- Mua gói đăng tin VIP (giả lập, không thanh toán thật). *(Lớp 3)*

### 6.4 Admin
- Duyệt / từ chối công ty (có lý do). *(Lớp 1)*
- Duyệt / từ chối tin tuyển dụng (có lý do). *(Lớp 1)*
- Quản lý người dùng: tìm, khóa, mở khóa. *(Lớp 1)*
- Quản lý ngành nghề, kỹ năng. *(Lớp 1)*
- Ẩn đánh giá vi phạm. *(Lớp 2)*
- Dashboard hệ thống: người dùng mới, tin mới, hồ sơ, top ngành. *(Lớp 2)*
- Nhật ký thao tác của admin (audit log). *(Lớp 3)*

## 7. Luật nghiệp vụ (phần thầy sẽ hỏi nhiều nhất)

### 7.1 Tài khoản
- Email là duy nhất (không phân biệt hoa thường). Mật khẩu ≥ 8 ký tự, có chữ và số, lưu bằng bcrypt.
- Phải xác minh email trước khi ứng tuyển hoặc đăng tin.
- Tài khoản bị khóa: không đăng nhập được; mọi refresh token bị thu hồi.
- Đăng nhập sai 5 lần trong 15 phút → tạm chặn 15 phút (rate limit theo IP + email).
- Một nhà tuyển dụng thuộc đúng 1 công ty (vai trò OWNER hoặc RECRUITER).

### 7.2 Công ty
- Trạng thái: `PENDING` → `VERIFIED` | `REJECTED` (kèm lý do). Bị từ chối thì sửa và gửi lại → `PENDING`.
- Chỉ công ty `VERIFIED` mới được gửi tin đi duyệt.
- Mã số thuế là duy nhất.

### 7.3 Tin tuyển dụng — vòng đời
```
DRAFT ──gửi duyệt──▶ PENDING ──admin duyệt──▶ PUBLISHED ──NTD đóng──▶ CLOSED
                       │                         │
                       └─admin từ chối─▶ REJECTED └─quá hạn nộp (cron mỗi giờ)─▶ EXPIRED
REJECTED ──sửa & gửi lại──▶ PENDING
```
- Mức lương: `salary_min ≤ salary_max`, hoặc tick "Thỏa thuận".
- Hạn nộp phải từ ngày mai trở đi và tối đa 90 ngày.
- Sửa tin đang `PUBLISHED` ở các trường quan trọng (tiêu đề, mô tả, lương) → quay lại `PENDING`. **[Claude đề xuất]**
- Đếm lượt xem: mỗi người xem chỉ tính 1 lần / 30 phút.

### 7.4 Ứng tuyển — vòng đời
```
APPLIED ──NTD mở hồ sơ──▶ VIEWED ──▶ SHORTLISTED ──▶ INTERVIEW ──▶ OFFERED ──▶ HIRED
   └──────────── bất kỳ trạng thái chưa kết thúc ────────────▶ REJECTED (NTD)
   └──── trước OFFERED ────▶ WITHDRAWN (ứng viên tự rút)
```
- Chỉ ứng tuyển được tin `PUBLISHED` và còn hạn.
- Mỗi ứng viên chỉ ứng tuyển 1 lần / tin (ràng buộc UNIQUE trong DB + kiểm tra ở service). Đã rút thì không ứng tuyển lại tin đó. **[Claude đề xuất]**
- Khi ứng tuyển, hệ thống **chụp lại bản CV** (copy file) để ứng viên sửa/xóa CV sau đó không làm đổi hồ sơ đã nộp.
- Chỉ nhà tuyển dụng thuộc công ty của tin mới xem được hồ sơ và tải CV.
- Mọi lần đổi trạng thái đều ghi vào `application_status_history` (ai đổi, từ gì sang gì, ghi chú, lúc nào) và gửi thông báo.
- Đổi trạng thái chạy trong **transaction** (cập nhật hồ sơ + ghi lịch sử + tạo thông báo cùng thành công hoặc cùng hủy) — đúng nội dung Buổi 57.

### 7.5 Đánh giá công ty
- Mỗi ứng viên đánh giá 1 lần / công ty, sửa được. Điểm trung bình được tính lại trong cùng transaction.
- Admin ẩn được đánh giá; đánh giá bị ẩn không tính vào điểm.

## 8. Cơ sở dữ liệu

Giữ quy ước của thầy: mọi bảng chính có `created_at, created_by, modified_at, modified_by, deleted_at, deleted_by` (xóa mềm). **Thêm** những thứ bản mẫu còn thiếu: khóa ngoại, UNIQUE, CHECK, enum, index. Quản lý bằng **TypeORM migrations** (không dùng `synchronize`). **[Claude đề xuất]**

| Bảng | Cột chính | Ghi chú |
|---|---|---|
| `users` | email (unique, citext), password_hash, role (`CANDIDATE`/`EMPLOYER`/`ADMIN`), status (`ACTIVE`/`LOCKED`), email_verified_at, last_login_at | Bảng tài khoản (bản mẫu chưa có) |
| `refresh_tokens` | user_id, token_hash, expires_at, revoked_at, user_agent, ip | Đăng xuất từng thiết bị |
| `email_tokens` | user_id, type (`VERIFY`/`RESET`), token_hash, expires_at, used_at | |
| `provinces`, `wards` | name, province_id | Dữ liệu từ file của thầy |
| `categories` | name, slug, parent_id | Ngành nghề dạng cây 2 cấp |
| `skills`, `job_skills` | | Nhiều–nhiều |
| `companies` | tax_code (unique), name, slug (unique), logo_url, cover_url, size, website, description, verify_status, reject_reason, rating_avg, rating_count | |
| `company_addresses` | company_id, province_id, ward_id, address_detail | |
| `company_members` | company_id, user_id (unique), role (`OWNER`/`RECRUITER`) | |
| `candidate_profiles` | user_id (PK), full_name, phone, gender, dob, avatar_url, headline, province_id, ward_id, address, years_exp, desired_salary, open_to_work | |
| `cvs` | candidate_id, title, type (`UPLOAD`/`BUILDER`), file_key, file_name, builder_data (jsonb), template, is_default | |
| `jobs` | company_id, category_id, title, slug, description, requirement, benefit, level, experience_min, quantity, salary_min, salary_max, salary_negotiable, work_type, qualification, working_time, due_date, status, reject_reason, published_at, view_count, search_vector (tsvector) | |
| `job_locations` | job_id, province_id, ward_id, address | Một tin nhiều nơi làm |
| `applications` | job_id, candidate_id, cv_id, cv_file_key_snapshot, cover_letter, status, employer_note | UNIQUE(job_id, candidate_id) |
| `application_status_history` | application_id, from_status, to_status, note, changed_by | |
| `interviews` | application_id, scheduled_at, mode (`ONSITE`/`ONLINE`), location_or_link, note | Lớp 2 |
| `saved_jobs` | candidate_id, job_id | UNIQUE |
| `company_follows` | candidate_id, company_id | UNIQUE, Lớp 2 |
| `company_reviews` | company_id, candidate_id, rating (CHECK 1–5), title, pros, cons, is_anonymous, is_hidden | UNIQUE(company_id, candidate_id), Lớp 2 |
| `notifications` | user_id, type, title, body, link, data (jsonb), read_at | Lớp 2 |
| `job_alerts` | candidate_id, keyword, province_id, category_id, salary_min | Lớp 3 |
| `admin_audit_logs` | admin_id, action, target_type, target_id, data | Lớp 3 |

**Tìm kiếm và index** (bản mẫu có 1 triệu ứng viên nhưng không có index nào)
- Bật extension `unaccent` + `pg_trgm`. Cột `search_vector` sinh từ tiêu đề + mô tả đã bỏ dấu, có GIN index → gõ "ke toan" vẫn ra "Kế toán".
- Index cho các cột hay lọc: `jobs(status, due_date)`, `jobs(category_id)`, `job_locations(province_id)`, `jobs(salary_min, salary_max)`, `applications(job_id, status)`, `applications(candidate_id)`, `notifications(user_id, read_at)`.
- Tài liệu học sẽ có phần **so sánh tốc độ trước/sau khi thêm index** bằng `EXPLAIN ANALYZE`. Đây là điểm mạnh để bảo vệ (Buổi 50).

**Dữ liệu mẫu (seed)** **[Claude đề xuất]**
- `seed:demo` (mặc định): khoảng 200 công ty, 3.000 tin, 5.000 ứng viên, có sẵn tài khoản demo cho 3 vai trò → chạy nhanh, đủ để trình diễn.
- `seed:big` (tùy chọn): quy mô như thầy (10.000 công ty, 1 triệu ứng viên) để demo hiệu năng. Chạy trên máy local hoặc VM, không bắt buộc.

## 9. Backend (NestJS)

**Thư viện** **[Claude đề xuất]:** NestJS 11, TypeORM, class-validator / class-transformer (DTO), @nestjs/swagger, @nestjs/config + Joi (kiểm tra biến môi trường), @nestjs/jwt + passport, @nestjs/throttler, @nestjs/schedule (cron), @nestjs/websockets + Socket.IO, multer, bcrypt, helmet, nodemailer, sanitize-html, pino (log).

**Module:** `auth`, `users`, `candidates`, `cvs`, `companies`, `jobs`, `applications`, `interviews`, `saved-jobs`, `reviews`, `notifications` (+ gateway realtime), `locations`, `categories`, `skills`, `uploads`, `stats`, `admin`, `mail`, `health`.

**Quy ước API**
- Tiền tố `/api/v1`. Swagger tại `/docs`.
- Danh sách trả về `{ items, meta: { page, limit, total, totalPages } }`, giới hạn `limit ≤ 50`.
- Lỗi trả về `{ statusCode, error, message, details? }` thống nhất qua một exception filter. Thông báo lỗi bằng tiếng Việt.
- Phân quyền: guard `JwtAuthGuard` + decorator `@Roles(...)`, cộng thêm kiểm tra **quyền sở hữu** trong service (ví dụ NTD chỉ sửa tin của công ty mình).

**Xác thực** **[Claude đề xuất]**
- Access token JWT sống 15 phút, gửi qua header `Authorization`.
- Refresh token sống 7 ngày, nằm trong **cookie httpOnly, Secure, SameSite=Lax**, lưu bản hash trong DB, **đổi mới mỗi lần dùng** (rotation, bằng 1 câu UPDATE nguyên tử). Phát hiện token cũ bị dùng lại → thu hồi tất cả token của người đó. Ngoại lệ ("reuse interval" 20 giây, giống Auth0): token vừa bị xoay < 20 giây mà bị gửi lại (nhiều tab cùng làm mới, hoặc response làm mới bị mất do F5 liên tục / mạng chập) → vẫn cấp token mới cùng family, không đăng xuất; trừ khi family đã bị thu hồi (đăng xuất, đổi mật khẩu, bị khóa) → 401. *(Cập nhật 28/11 khi làm Kế hoạch 2: cách cũ "chỉ từ chối request đó" làm người dùng bị đăng xuất khi response bị mất — E2E bắt được.)*
- Frontend tự gọi `/auth/refresh` khi gặp lỗi 401 (axios interceptor).

**File upload**
- CV: chỉ PDF, ≤ 5 MB, kiểm tra cả "magic bytes" chứ không chỉ đuôi file. Ảnh: JPG/PNG/WebP, ≤ 2 MB.
- Lưu ở `/data/uploads` (volume). **CV không public**: tải qua API có kiểm tra quyền. Logo/avatar thì public qua Nginx.

**Realtime:** Socket.IO, xác thực bằng access token lúc kết nối; mỗi người dùng vào phòng `user:{id}`. Thông báo vẫn được lưu DB để xem lại khi không online.

**Cron:** mỗi giờ chuyển tin quá hạn sang `EXPIRED`; mỗi đêm dọn token hết hạn; (Lớp 3) gửi mail job alert.

**Mô tả công việc dạng rich text:** dùng editor (TipTap) ở frontend; backend lọc HTML bằng `sanitize-html` để chống XSS. **[Claude đề xuất]**

## 10. Frontend (React)

**Thư viện** **[Claude đề xuất]:** Vite + React 19 + TypeScript, Tailwind CSS v4, shadcn/ui (bộ component dựng trên Tailwind, giúp làm nhanh mà vẫn sửa được code), React Router, TanStack Query, Zustand (trạng thái đăng nhập), React Hook Form + Zod, axios, socket.io-client, Recharts (biểu đồ), @react-pdf/renderer (xuất CV PDF ngay trên trình duyệt, không tốn tài nguyên server), TipTap, date-fns.

**Trang**
- Công khai: `/`, `/viec-lam` (tìm kiếm), `/viec-lam/:slug`, `/cong-ty`, `/cong-ty/:slug`, `/dang-nhap`, `/dang-ky`, `/quen-mat-khau`, `/xac-minh-email`.
- Ứng viên (`/ung-vien/...`): hồ sơ, CV của tôi, tạo/sửa CV online, việc đã ứng tuyển, việc đã lưu, công ty theo dõi, thông báo.
- Nhà tuyển dụng (`/nha-tuyen-dung/...`): dashboard, hồ sơ công ty, danh sách tin, tạo/sửa tin, ứng viên theo tin (dạng bảng + dạng cột kéo thả theo trạng thái), lịch phỏng vấn.
- Admin (`/admin/...`): dashboard, duyệt công ty, duyệt tin, người dùng, ngành nghề/kỹ năng, đánh giá.
- Route được bảo vệ theo vai trò (protected routes).

**Giao diện:** bố cục quen thuộc của trang tuyển dụng (ô tìm kiếm lớn đầu trang, bộ lọc bên trái, thẻ việc làm hiện lương, địa điểm, hạn nộp; trang chi tiết có khung công ty bên phải), nhưng **tên, logo và bảng màu là của riêng JobNPH**. Màu chủ đạo xanh dương đậm + cam nhấn, cố ý tránh màu xanh lá thương hiệu của TopCV. Footer và README ghi "Dự án học tập, lấy cảm hứng từ TopCV". Responsive từ mobile. Có trạng thái loading, rỗng, lỗi cho mọi danh sách. **[Claude đề xuất]**

## 11. Test

| Loại | Công cụ | Phạm vi |
|---|---|---|
| Unit backend | Jest | Luật nghiệp vụ: chuyển trạng thái hồ sơ/tin, kiểm tra ứng tuyển, tính điểm đánh giá, xác thực/rotation token |
| E2E API | Jest + Supertest + PostgreSQL thật (DB test riêng) | Mỗi module: đường đi đúng, sai quyền (401/403), dữ liệu sai (400), trùng lặp (409) |
| Unit frontend | Vitest + Testing Library | Form và validation, hook, component quan trọng |
| E2E trình duyệt | Playwright | 5 luồng chính: đăng ký → xác minh → ứng tuyển; NTD tạo công ty → admin duyệt → đăng tin; NTD chuyển trạng thái → ứng viên nhận thông báo; tạo CV online → xuất PDF; admin khóa tài khoản |

- Mục tiêu: các service nghiệp vụ backend có coverage ≥ 80%. Không đặt mục tiêu coverage cho UI.
- CI chạy toàn bộ test mỗi lần push. Test đỏ thì không deploy.

## 12. Đưa lên internet (DevOps)

1. **Docker:** Dockerfile nhiều giai đoạn (multi-stage) cho API và web → image nhỏ. `docker-compose.prod.yml` gồm `postgres`, `api`, `nginx` (phục vụ file React + reverse proxy). Postgres không mở cổng ra ngoài.
2. **CI (GitHub Actions):** lint → test (có service Postgres) → build image `linux/arm64` → đẩy lên GitHub Container Registry (GHCR).
3. **CD:** sau khi CI xanh ở nhánh `main`, Actions SSH vào VM → `docker compose pull && up -d` → chạy migration → kiểm tra `/api/v1/health`.
4. **Domain + HTTPS:** trỏ domain (xem Q2) về IP VM; Let's Encrypt cấp chứng chỉ qua certbot, tự gia hạn.
5. **Bảo mật server:** chỉ mở 22/80/443 (Security List + iptables), SSH chỉ dùng key, firewall `ufw`, `fail2ban`, biến bí mật để trong GitHub Secrets và file `.env` trên server (không commit).
6. **Sao lưu:** cron `pg_dump` mỗi đêm, giữ 7 bản; có script khôi phục.
7. **Theo dõi:** endpoint health, Docker `restart: unless-stopped`, giới hạn RAM cho từng container để không ảnh hưởng dự án khác của Huy.

Tài liệu học sẽ giải thích đầy đủ con đường của một request: **DNS → IP → Nginx → TLS → API → DB**, nối với kiến thức Module 1 (IP, Domain, DNS).

## 13. Tài liệu học (`docs/learn/`)

Mỗi file gồm: phần này để làm gì → sơ đồ (Mermaid) → đi qua code chính (chỉ rõ file, dòng) → câu hỏi thầy có thể hỏi kèm gợi ý trả lời → bài tập nhỏ tự sửa để kiểm tra mình hiểu.

`00-tong-quan` · `01-database-va-index` · `02-nestjs-cau-truc` · `03-xac-thuc-jwt-refresh` · `04-phan-quyen` · `05-tin-tuyen-dung-va-tim-kiem` · `06-ung-tuyen-va-transaction` · `07-upload-file` · `08-realtime-thong-bao` · `09-frontend-cau-truc` · `10-tanstack-query-zustand` · `11-form-va-validation` · `12-cv-builder` · `13-test` · `14-docker` · `15-ci-cd` · `16-deploy-oracle-https` · `17-cau-hoi-bao-ve`

## 14. Kế hoạch 3 ngày

| Ngày | Việc | Kết quả cuối ngày |
|---|---|---|
| **1** | Khung dự án, Docker dev, schema + migration + seed, auth đầy đủ, locations/categories/skills, companies, jobs (CRUD + duyệt + tìm kiếm), applications (vòng đời + transaction), test backend Lớp 1 | API Lớp 1 chạy, có Swagger, test xanh |
| **2** | Frontend Lớp 1 (công khai, ứng viên, NTD, admin), nối API; Lớp 2 backend: notifications realtime, interviews, reviews, follows, stats | Dùng thử toàn bộ Lớp 1 trên trình duyệt; Lớp 2 backend xong |
| **3** | Frontend Lớp 2 (CV builder, dashboard, thông báo, đánh giá, phỏng vấn), Playwright, Docker prod, CI/CD, deploy lên Oracle + HTTPS, hoàn thiện tài liệu học. Lớp 3 nếu còn giờ | Web chạy thật trên internet |

Tài liệu học viết **song song** với từng module, không để dồn cuối. Nếu trễ tiến độ thì cắt Lớp 3 trước, rồi đến các phần phụ của Lớp 2 (theo dõi công ty → kéo thả → mẫu CV thứ 3). **[Claude đề xuất]**

Việc **cần Huy thao tác:** chạy thử sau mỗi ngày; tạo repo GitHub; SSH vào VM để cài Docker và mở cổng (mình viết sẵn lệnh); trỏ domain; thêm GitHub Secrets.

## 15. Để người làm tự quyết
Tên biến/hàm, chia component chi tiết, màu sắc cụ thể trong tông đã chọn, nội dung dữ liệu mẫu, thứ tự viết test trong ngày, câu chữ thông báo lỗi.

---

## 16. Quyết định đã chốt với Huy (28/11/2026)

| # | Câu hỏi | Trả lời |
|---|---|---|
| Q1 | Tên sản phẩm | Tên riêng, không chứa "TopCV" → **JobNPH**. Giao diện theo bố cục chung của trang tuyển dụng, không sao chép nhận diện TopCV |
| Q2 | Domain | Huy cung cấp sau, đến bước deploy thì hỏi lại. Trước đó chạy local + test bằng IP |
| Q3 | Stack backend | **NestJS + TypeORM** — đã xác nhận |
| Q4 | GitHub | User `PhuHuy04`, repo **public** |
| Q5 | Email | Gửi mail thật, miễn phí → **Gmail SMTP + App Password**. Dev vẫn dùng Mailpit |
| Q6 | Nộp bài | Chỉ **code + link web** (không cần slide/báo cáo) |
