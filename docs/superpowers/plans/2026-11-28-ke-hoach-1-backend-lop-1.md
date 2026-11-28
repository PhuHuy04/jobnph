# Kế hoạch 1 — Backend lõi (Lớp 1) của JobNPH

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng xong API NestJS cho toàn bộ nghiệp vụ Lớp 1 (tài khoản, phân quyền, công ty, tin tuyển dụng, tìm kiếm, CV, ứng tuyển, lưu việc, admin), có migration, seed demo, Swagger, test unit + e2e xanh và CI.

**Architecture:** Monorepo `jobnph/` với `apps/api` (NestJS 12 + TypeORM 1 + PostgreSQL). Mỗi nghiệp vụ là 1 module NestJS (controller → service → entity). Luật chuyển trạng thái tách thành hàm thuần (`*.machine.ts`) để unit test riêng. Thao tác nhiều bảng chạy trong `DataSource.transaction`.

**Tech Stack:** Node 22, NestJS 12.x, TypeORM 1.x, PostgreSQL 17 (CI/prod; workspace dùng 16 để chạy test), class-validator, @nestjs/swagger, @nestjs/jwt + passport-jwt, @nestjs/throttler, @nestjs/schedule, bcrypt, cookie-parser, helmet, multer, nodemailer, sanitize-html, slugify, Jest + Supertest.

**Spec:** `docs/superpowers/specs/2026-11-28-topcv-clone-design.md` (mục 6–9, 11, 13 phần backend Lớp 1)

**Các kế hoạch sau (viết khi kế hoạch trước xong):** KH2 Frontend Lớp 1 · KH3 Lớp 2 (realtime, phỏng vấn, đánh giá, theo dõi, thống kê, CV builder) · KH4 Docker prod + CI/CD + deploy Oracle.

## Global Constraints

- Tên sản phẩm `JobNPH`; repo `PhuHuy04/jobnph` (public). Không dùng tên/logo/màu TopCV.
- Mọi route có tiền tố `/api/v1`; Swagger tại `/docs`; health tại `GET /api/v1/health`.
- Lỗi luôn có dạng `{ statusCode, error, message, details? }`; `message` bằng tiếng Việt.
- Danh sách luôn trả `{ items, meta: { page, limit, total, totalPages } }`; `page ≥ 1`, `1 ≤ limit ≤ 50`, mặc định `limit = 20`.
- Mọi bảng nghiệp vụ có `created_at, created_by, modified_at, modified_by, deleted_at, deleted_by` (xóa mềm). Thay đổi schema **chỉ** qua migration (`synchronize: false`).
- Khóa chính `integer GENERATED ALWAYS AS IDENTITY` (TS: `number`).
- Mật khẩu ≥ 8 ký tự, có cả chữ và số; bcrypt cost 10 (cost 4 khi `NODE_ENV=test`).
- Access token JWT 15 phút. Refresh token 7 ngày, cookie `refresh_token` (httpOnly, `Secure` khi production, `SameSite=Lax`, `path=/api/v1/auth`), lưu SHA-256 hash, xoay vòng mỗi lần dùng; dùng lại token đã xoay → thu hồi tất cả token của user đó.
- Đăng nhập sai 5 lần / 15 phút theo cặp (IP, email) → 429 trong 15 phút.
- CV: chỉ PDF (kiểm tra magic bytes `%PDF-`), ≤ 5 MB. Ảnh: JPG/PNG/WebP (magic bytes), ≤ 2 MB. Lưu dưới `UPLOAD_DIR` (mặc định `./data/uploads`).
- Múi giờ nghiệp vụ `Asia/Ho_Chi_Minh` cho mọi phép so sánh "hôm nay / hạn nộp".
- Hạn nộp: từ ngày mai (giờ VN) đến tối đa hôm nay + 90 ngày.
- Mô tả/yêu cầu/quyền lợi của tin là HTML, lọc bằng `sanitize-html` (chỉ cho `p, br, strong, em, u, ul, ol, li, h3, h4, a[href]`).
- Sau **mỗi task**: cập nhật `docs/PROGRESS.md` (3 mục **✅ Đã xong / 🔄 Đang làm / ⏭️ Tiếp theo** + kết quả test) và viết/bổ sung file `docs/learn/` của module đó (cấu trúc theo spec mục 13). Commit kèm 2 dòng attribution:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` và `Claude-Session: https://claude.ai/code/session_01RrkbW1Z9FwcwyXaiUoMTgz`.
- Một task chỉ xong khi `npm run lint && npm test && npm run test:e2e` trong `apps/api` đều xanh.

## Review Focus

1. **Hai request ứng tuyển cùng lúc** của cùng ứng viên vào cùng tin → đúng 1 cái `201`, cái còn lại `409` (lỗi UNIQUE `23505` phải ra 409, không phải 500). → test ở Task 9.
2. **Tìm không dấu, hoa/thường, thừa khoảng trắng**: `"  KE   toan "` phải ra tin "Kế toán tổng hợp"; từ khóa rỗng = không lọc. → test ở Task 8.
3. **Tham số phân trang rác** (`page=0`, `page=abc`, `limit=1000`) → `400` với thông báo tiếng Việt, không 500. → test ở Task 1.
4. **Tài khoản vừa bị khóa** nhưng còn access token chưa hết hạn → request tiếp theo bị `401` ngay (guard kiểm tra trạng thái user mỗi request). → test ở Task 3.
5. **Hạn nộp là hôm nay theo giờ VN** (server chạy UTC) → vẫn ứng tuyển được đến hết 23:59 giờ VN; cron chỉ chuyển `EXPIRED` khi `due_date < hôm nay VN`. → test ở Task 8 và Task 9.

---

## Cấu trúc file

```
jobnph/
├── package.json                      # workspaces: ["apps/*"]
├── .gitignore  .editorconfig  README.md
├── docs/PROGRESS.md                  # checklist Đã xong / Đang làm / Tiếp theo
├── docs/learn/*.md                   # tài liệu học
├── infra/docker-compose.dev.yml      # postgres:17-alpine (5433), mailpit (1025/8025)
├── infra/sql/provinces_wards.sql     # trích từ topcv.sql của thầy
├── .github/workflows/api-ci.yml
└── apps/api/
    ├── .env.example  nest-cli.json  tsconfig*.json  jest.config.ts  eslint.config.mjs
    ├── src/
    │   ├── main.ts  app.module.ts
    │   ├── config/env.validation.ts  config/typeorm.config.ts  config/data-source.ts
    │   ├── common/
    │   │   ├── entities/base-audit.entity.ts
    │   │   ├── enums.ts
    │   │   ├── dto/pagination-query.dto.ts  utils/paginate.ts
    │   │   ├── filters/all-exceptions.filter.ts
    │   │   ├── decorators/{public,roles,current-user}.decorator.ts
    │   │   ├── guards/{jwt-auth,roles}.guard.ts
    │   │   └── utils/{vn-date,slug,sanitize,hash}.ts
    │   ├── database/migrations/*.ts   database/seeds/{run-seed,demo.seed}.ts
    │   └── modules/
    │       ├── health/  mail/  storage/  locations/  categories/  skills/
    │       ├── users/  auth/  candidates/  cvs/  companies/
    │       ├── jobs/ (job-status.machine.ts, jobs-search.service.ts, jobs.cron.ts)
    │       ├── applications/ (application-status.machine.ts)
    │       ├── saved-jobs/  notifications/  admin/
    └── test/
        ├── jest-e2e.json  global-setup.ts
        ├── utils/{test-app,db,auth,factories,fixtures}.ts
        └── *.e2e-spec.ts
```

---

### Task 1: Khung monorepo, API khởi động, hạ tầng test

**Files:**
- Create: `package.json`, `.gitignore`, `.editorconfig`, `README.md`, `docs/PROGRESS.md`, `infra/docker-compose.dev.yml`
- Create: `apps/api/**` (nest new, bỏ app.controller mẫu), `src/main.ts`, `src/app.module.ts`, `src/config/env.validation.ts`, `src/common/filters/all-exceptions.filter.ts`, `src/common/dto/pagination-query.dto.ts`, `src/common/utils/paginate.ts`, `src/modules/health/*`
- Create: `apps/api/test/utils/test-app.ts`, `test/utils/db.ts`, `test/global-setup.ts`, `test/jest-e2e.json`
- Test: `test/health.e2e-spec.ts`, `src/common/utils/paginate.spec.ts`

**Interfaces:**
- Produces: `createTestApp(): Promise<INestApplication>` (áp dụng y hệt cấu hình của `main.ts` qua `configureApp(app)` export từ `src/main.ts`→ đặt trong `src/app.setup.ts`); `resetDb(ds: DataSource): Promise<void>` (TRUNCATE mọi bảng trừ `migrations, provinces, wards` RESTART IDENTITY CASCADE); `PaginationQueryDto { page: number = 1; limit: number = 20 }`; `paginate<T>(items: T[], total: number, q: PaginationQueryDto): Paginated<T>`; `type Paginated<T> = { items: T[]; meta: { page; limit; total; totalPages } }`.
- Biến môi trường (Joi, bắt buộc trừ khi có mặc định): `NODE_ENV`, `PORT=3000`, `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `APP_URL=http://localhost:5173`, `UPLOAD_DIR=./data/uploads`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER?`, `SMTP_PASS?`, `MAIL_FROM="JobNPH <no-reply@jobnph.local>"`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

- [ ] **Step 1:** Tạo workspace gốc + `nest new apps/api --package-manager npm --skip-git --strict`; cài các package trong Tech Stack. Viết `infra/docker-compose.dev.yml` (postgres:17-alpine cổng `5433:5432`, user/pass `jobnph`, DB `jobnph` và `jobnph_test` qua init script; mailpit `1025`, `8025`).
- [ ] **Step 2: Viết test thất bại**
  - `paginate.spec.ts`: `paginate([1,2], 45, {page:2, limit:20}).meta` bằng `{page:2, limit:20, total:45, totalPages:3}`; `total=0` → `totalPages:0`.
  - `health.e2e-spec.ts`: `GET /api/v1/health` → `200 { status: 'ok', db: 'up' }`; `GET /api/v1/khong-ton-tai` → `404` và body có đủ khóa `statusCode, error, message`; `GET /api/v1/health/echo-page?page=0` → `400`, `message` chứa `"page"`; `?limit=1000` → `400`; `?page=abc` → `400`.
  (`/health/echo-page` là route chỉ bật khi `NODE_ENV=test`, nhận `PaginationQueryDto` và trả lại — dùng để test pipe toàn cục.)
- [ ] **Step 3:** Chạy `npm test -w apps/api && npm run test:e2e -w apps/api` → FAIL.
- [ ] **Step 4:** Cài đặt: `configureApp` (prefix `api/v1`, `ValidationPipe({ whitelist, forbidNonWhitelisted, transform })`, `helmet`, `cookie-parser`, CORS `APP_URL` + credentials, `AllExceptionsFilter`, Swagger `/docs` với bearer auth). `AllExceptionsFilter`: HttpException giữ status; `QueryFailedError` code `23505` → 409 `"Dữ liệu đã tồn tại"`, `23503` → 400 `"Dữ liệu liên kết không hợp lệ"`; còn lại → 500 `"Lỗi hệ thống"` (log stack, không lộ ra ngoài). Lỗi validation → `details` là mảng message. Health kiểm tra `SELECT 1`.
- [ ] **Step 5:** Chạy lại → PASS. `npm run lint` sạch.
- [ ] **Step 6:** Tạo `docs/PROGRESS.md` (toàn bộ task của KH1 dưới dạng checklist), `docs/learn/00-tong-quan.md`, `docs/learn/02-nestjs-cau-truc.md`. Commit `chore: khung monorepo, API khởi động, hạ tầng test`.

---

### Task 2: Nền tảng database — entity gốc, enum, địa giới hành chính

**Files:**
- Create: `src/common/entities/base-audit.entity.ts`, `src/common/enums.ts`, `src/config/typeorm.config.ts`, `src/config/data-source.ts`
- Create: `src/database/migrations/1732770000000-InitExtensionsAndLocations.ts`, `infra/sql/provinces_wards.sql`
- Create: `src/modules/locations/{locations.module,locations.controller,locations.service}.ts`, `entities/{province,ward}.entity.ts`
- Test: `test/locations.e2e-spec.ts`

**Interfaces:**
- Produces: `abstract class BaseAuditEntity { id: number; createdAt; createdBy: number|null; modifiedAt; modifiedBy; deletedAt (@DeleteDateColumn); deletedBy }`.
- `enums.ts` (giá trị chuỗi = tên): `UserRole {CANDIDATE, EMPLOYER, ADMIN}`, `UserStatus {ACTIVE, LOCKED}`, `EmailTokenType {VERIFY, RESET}`, `CompanyVerifyStatus {PENDING, VERIFIED, REJECTED}`, `CompanyMemberRole {OWNER, RECRUITER}`, `CompanySize {S1_9='1-9', S10_49='10-49', S50_199='50-199', S200_499='200-499', S500_999='500-999', S1000_PLUS='1000+'}`, `JobStatus {DRAFT, PENDING, PUBLISHED, REJECTED, CLOSED, EXPIRED}`, `JobLevel {INTERN, FRESHER, JUNIOR, MIDDLE, SENIOR, LEADER, MANAGER}`, `WorkType {FULL_TIME, PART_TIME, REMOTE, HYBRID, FREELANCE}`, `ApplicationStatus {APPLIED, VIEWED, SHORTLISTED, INTERVIEW, OFFERED, HIRED, REJECTED, WITHDRAWN}`, `CvType {UPLOAD, BUILDER}`, `Gender {MALE, FEMALE, OTHER}`.
- `GET /api/v1/locations/provinces` → `[{id, name}]` sắp theo tên; `GET /api/v1/locations/provinces/:id/wards` → `[{id, name}]`. Cả hai `@Public()`, có header `Cache-Control: public, max-age=86400`.

- [ ] **Step 1: Viết test thất bại** `locations.e2e-spec.ts`: có đúng **34** tỉnh; Hà Nội (`id=1`) có phường "Phường Cầu Giấy"; tỉnh `9999` → `404` `"Không tìm thấy tỉnh/thành"`; header cache đúng.
- [ ] **Step 2:** Chạy → FAIL.
- [ ] **Step 3:** Migration: `CREATE EXTENSION IF NOT EXISTS citext, unaccent, pg_trgm`; hàm `immutable_unaccent(text)` (IMMUTABLE wrapper của `unaccent('unaccent', $1)`) để dùng trong cột generated/index; bảng `provinces(id int PK, name text not null)`, `wards(id identity, province_id FK→provinces, name)` + index `wards(province_id)`; nạp `infra/sql/provinces_wards.sql` (trích nguyên INSERT tỉnh + phường từ file thầy — dòng 148–3504). `data-source.ts` cho CLI migration; script `migration:run`, `migration:revert`, `migration:generate`. `global-setup.ts` chạy migration trên DB test.
- [ ] **Step 4:** Chạy → PASS.
- [ ] **Step 5:** `docs/learn/01-database-va-index.md` (phần 1: entity gốc, migration, vì sao bỏ `synchronize`). Cập nhật PROGRESS. Commit `feat(db): entity gốc, enum, tỉnh/phường`.

---

### Task 3: Tài khoản, đăng nhập, refresh token, phân quyền

**Files:**
- Create: `src/modules/users/{users.module,users.service}.ts`, `entities/user.entity.ts`; `src/modules/auth/{auth.module,auth.controller,auth.service,token.service,jwt.strategy}.ts`, `entities/{refresh-token,email-token}.entity.ts`, `dto/*.ts`; `src/modules/mail/{mail.module,mail.service,mail-templates}.ts`; `src/common/decorators/*`, `src/common/guards/*`, `src/common/utils/hash.ts`
- Create: migration `...-Auth.ts`
- Create: `test/utils/auth.ts`
- Test: `src/modules/auth/token.service.spec.ts`, `test/auth.e2e-spec.ts`

**Interfaces:**
- Produces: `type AuthUser = { id: number; email: string; role: UserRole }`; `@CurrentUser()` → `AuthUser`; `@Public()`; `@Roles(...UserRole[])`. `JwtAuthGuard` + `RolesGuard` đăng ký **toàn cục** (`APP_GUARD`); `JwtAuthGuard` tải user từ DB mỗi request và trả 401 `"Tài khoản không khả dụng"` nếu không tồn tại / `LOCKED`.
- `MailService.send(input: { to: string; subject: string; html: string }): Promise<void>`; khi `NODE_ENV=test` ghi vào `MailService.outbox: Array<{to; subject; html}>` thay vì gửi SMTP.
- `UsersService.findByEmail(email)`, `findById(id)`, `setStatus(id, status, actorId)`.
- Test helper: `registerAndLogin(app, role: UserRole, opts?: {verified?: boolean = true}) → Promise<{ user: {id; email}; accessToken: string; refreshCookie: string }>`.
- Endpoints (`/api/v1/auth`):
  - `POST /register` `{email, password, role: CANDIDATE|EMPLOYER, fullName}` → `201 {id, email, role}`; gửi mail xác minh (link `${APP_URL}/xac-minh-email?token=...`, hạn 24h). `role=ADMIN` → 400. Ứng viên: tạo luôn `candidate_profiles` rỗng với `full_name` (bảng tạo ở Task 5 — ở task này lưu `fullName` vào `users.full_name`).
  - `POST /login` `{email, password}` → `200 {accessToken, user:{id,email,role,fullName,emailVerified}}` + set cookie; sai → 401 `"Email hoặc mật khẩu không đúng"`; khóa → 403 `"Tài khoản đã bị khóa"`.
  - `POST /refresh` (cookie) → `200 {accessToken}` + cookie mới; cookie cũ đã xoay dùng lại → 401 và thu hồi mọi token của user.
  - `POST /logout` → thu hồi token hiện tại, xóa cookie, `204`.
  - `POST /verify-email` `{token}` → `200`; token sai/hết hạn/đã dùng → 400 `"Liên kết không hợp lệ hoặc đã hết hạn"`.
  - `POST /resend-verification` (đăng nhập) → `204`, tối đa 1 lần/phút.
  - `POST /forgot-password` `{email}` → luôn `204` (không lộ email tồn tại); có user thì gửi mail, token hạn 30 phút.
  - `POST /reset-password` `{token, newPassword}` → `204`, thu hồi mọi refresh token.
  - `GET /me` → user hiện tại.
- Bảng: `users(email citext unique, password_hash, full_name, role, status default ACTIVE, email_verified_at, last_login_at, + audit)`; `refresh_tokens(user_id FK, token_hash unique, family_id uuid, expires_at, revoked_at, replaced_by_id, user_agent, ip, created_at)`; `email_tokens(user_id FK, type, token_hash unique, expires_at, used_at, created_at)`. Seed admin từ `ADMIN_EMAIL/ADMIN_PASSWORD` trong migration seed script (Task 11) — test tạo admin qua factory.
- Cron `@Cron('0 3 * * *', { timeZone: 'Asia/Ho_Chi_Minh' })` `TokenService.purgeExpired(): Promise<number>` xóa `refresh_tokens`/`email_tokens` đã hết hạn quá 1 ngày (test gọi trực tiếp).

- [ ] **Step 1: Viết test thất bại**
  - `token.service.spec.ts`: `rotate()` trên token đã `revoked` → ném `ReuseDetectedError` và gọi `revokeFamily(familyId)`; token hết hạn → `InvalidRefreshTokenError`.
  - `auth.e2e-spec.ts` (mỗi ý 1 `it`): đăng ký thành công + `MailService.outbox` có 1 mail chứa `xac-minh-email?token=`; email trùng khác hoa thường `A@x.com` vs `a@x.com` → 409; mật khẩu `"abcdefgh"` → 400; role `ADMIN` → 400; đăng nhập đúng trả accessToken + cookie `refresh_token` có `HttpOnly` và `Path=/api/v1/auth`; sai mật khẩu → 401; refresh → token mới khác cũ; dùng lại cookie cũ → 401 rồi cookie mới cũng 401 (cả family bị thu hồi); logout → refresh 401; verify-email đúng → `GET /me` có `emailVerified:true`, dùng lại token → 400; forgot-password email không tồn tại → 204 và outbox rỗng; reset-password → đăng nhập bằng mật khẩu mới được, mật khẩu cũ 401; **đăng nhập sai 5 lần → lần 6 trả 429**; route không `@Public` thiếu token → 401; `@Roles(ADMIN)` với token ứng viên → 403; **[Review Focus 4]** admin khóa user (trực tiếp qua `UsersService.setStatus` trong test) → access token cũ của user đó gọi `/auth/me` → 401.
- [ ] **Step 2:** Chạy → FAIL.
- [ ] **Step 3:** Cài đặt. Token: access JWT payload `{sub, role}`; refresh là chuỗi ngẫu nhiên 48 byte base64url, DB lưu `sha256`. Throttle đăng nhập: `ThrottlerGuard` tùy biến với key `${ip}:${email.toLowerCase()}`, limit 5 / ttl 900 s, chỉ đếm lần **thất bại** (reset khi đăng nhập đúng). Mail template HTML tiếng Việt, tên JobNPH.
- [ ] **Step 4:** Chạy → PASS (unit + e2e).
- [ ] **Step 5:** `docs/learn/03-xac-thuc-jwt-refresh.md` (sơ đồ sequence đăng nhập/refresh/reuse) + `04-phan-quyen.md`. PROGRESS. Commit `feat(auth): đăng ký, đăng nhập, refresh xoay vòng, xác minh email, phân quyền`.

---

### Task 4: Ngành nghề & kỹ năng

**Files:**
- Create: `src/modules/categories/*`, `src/modules/skills/*`, migration `...-CategoriesSkills.ts`, `src/common/utils/slug.ts`
- Test: `test/categories-skills.e2e-spec.ts`, `src/common/utils/slug.spec.ts`

**Interfaces:**
- Produces: `toSlug(text: string): string` (bỏ dấu tiếng Việt, `đ→d`, chữ thường, nối `-`); `uniqueSlug(base: string, exists: (s: string) => Promise<boolean>): Promise<string>` (thêm `-2`, `-3`…).
- `categories(name, slug unique, parent_id FK self null, sort_order int default 0, + audit)`; tối đa 2 cấp. `skills(name citext unique, slug unique, + audit)`.
- `GET /categories` (Public) → cây `[{id, name, slug, children:[...]}]`. `GET /skills?q=` (Public) → tối đa 20, tìm `ILIKE` không dấu.
- Admin: `POST/PATCH/DELETE /admin/categories[/:id]`, `POST/PATCH/DELETE /admin/skills[/:id]`.

- [ ] **Step 1: Viết test thất bại** — `toSlug("Kế toán - Kiểm toán")` = `"ke-toan-kiem-toan"`, `toSlug("Đồ họa")`=`"do-hoa"`; e2e: admin tạo ngành cha + con → cây đúng; tạo cháu (cấp 3) → 400 `"Chỉ hỗ trợ 2 cấp ngành nghề"`; xóa ngành đang có tin → 409 `"Ngành nghề đang được sử dụng"` (kiểm tra lại ở Task 8, ở đây test xóa thành công khi chưa dùng); ứng viên gọi API admin → 403; `GET /skills?q=react` trả "ReactJS".
- [ ] **Step 2:** FAIL → **Step 3:** cài đặt → **Step 4:** PASS.
- [ ] **Step 5:** PROGRESS. Commit `feat: ngành nghề, kỹ năng`.

---

### Task 5: Hồ sơ ứng viên + dịch vụ lưu file

**Files:**
- Create: `src/modules/storage/{storage.module,storage.service,file-type}.ts`, `src/modules/candidates/*`, migration `...-CandidateProfiles.ts`
- Test: `src/modules/storage/file-type.spec.ts`, `test/candidates.e2e-spec.ts`, `test/utils/fixtures.ts` (tạo buffer PDF/PNG giả hợp lệ & file giả mạo)

**Interfaces:**
- Produces: `detectFileKind(buf: Buffer): 'pdf'|'jpg'|'png'|'webp'|null`; `StorageService.save(buf: Buffer, folder: 'cv'|'cv-snapshot'|'avatar'|'logo'|'cover', ext: string): Promise<string>` (trả key `folder/yyyy/mm/uuid.ext`); `copy(key: string, folder): Promise<string>`; `resolve(key): string` (đường dẫn tuyệt đối, chặn `..`); `remove(key): Promise<void>`. Public URL cho ảnh: `/uploads/{key}` (Nest serve static `UPLOAD_DIR` **chỉ** các thư mục `avatar|logo|cover`).
- `candidate_profiles(user_id PK FK→users, full_name, phone, gender, dob date, avatar_key, headline, province_id FK, ward_id FK, address, years_exp smallint check 0–50, desired_salary int, open_to_work bool default true, + audit trừ id)`. Đăng ký ứng viên (Task 3) giờ tạo dòng này trong **cùng transaction**.
- `GET/PATCH /candidates/me` (CANDIDATE), `POST /candidates/me/avatar` (multipart `file`). `ward_id` phải thuộc `province_id` → nếu không 400 `"Phường/xã không thuộc tỉnh/thành đã chọn"`. `phone` regex `^0\d{9}$`.

- [ ] **Step 1: Viết test thất bại** — `detectFileKind` nhận đúng PDF/PNG/JPG/WebP, file text đổi đuôi `.pdf` → `null`; e2e: đăng ký ứng viên → `GET /candidates/me` có `fullName`; PATCH hợp lệ; phường sai tỉnh → 400; avatar PNG → 200 và `GET {avatarUrl}` → 200; avatar là PDF → 400 `"Ảnh chỉ chấp nhận JPG, PNG, WebP"`; ảnh 3 MB → 413/400 `"Ảnh tối đa 2 MB"`; nhà tuyển dụng gọi → 403.
- [ ] **Step 2–4:** FAIL → cài đặt → PASS.
- [ ] **Step 5:** `docs/learn/07-upload-file.md`. PROGRESS. Commit `feat: hồ sơ ứng viên, lưu file`.

---

### Task 6: CV (upload PDF)

**Files:**
- Create: `src/modules/cvs/*`, migration `...-Cvs.ts`
- Test: `test/cvs.e2e-spec.ts`

**Interfaces:**
- Produces: `CvsService.getOwned(cvId: number, candidateId: number): Promise<Cv>` (404 nếu không phải của mình — **không** 403, để không lộ tồn tại); `Cv` entity.
- `cvs(candidate_id FK→users, title, type default UPLOAD, file_key, file_name, file_size int, builder_data jsonb null, template text null, is_default bool, + audit)`; partial unique index `(candidate_id) WHERE is_default AND deleted_at IS NULL`.
- `POST /cvs` (multipart `file`, `title`) · `GET /cvs` · `PATCH /cvs/:id` `{title}` · `POST /cvs/:id/default` · `DELETE /cvs/:id` (xóa mềm) · `GET /cvs/:id/file` (stream PDF, `Content-Disposition: inline`). Tối đa **10 CV**/ứng viên → 400. CV đầu tiên tự là mặc định; xóa CV mặc định → CV mới nhất còn lại thành mặc định.

- [ ] **Step 1: Viết test thất bại** — upload PDF → 201, là mặc định; upload file giả PDF → 400 `"CV chỉ chấp nhận file PDF"`; 6 MB → 400 `"CV tối đa 5 MB"`; CV thứ 11 → 400; đặt CV B làm mặc định → A hết mặc định; xóa B → A thành mặc định; ứng viên khác `GET /cvs/:id/file` → 404; chủ CV tải → 200 `application/pdf`.
- [ ] **Step 2–4:** FAIL → cài đặt → PASS.
- [ ] **Step 5:** PROGRESS. Commit `feat: quản lý CV upload`.

---

### Task 7: Công ty (NTD tạo/sửa, admin duyệt, trang công khai)

**Files:**
- Create: `src/modules/companies/{companies.module,companies.controller,companies.service,company-access.service}.ts`, `entities/{company,company-address,company-member}.entity.ts`, `dto/*`; `src/modules/admin/admin-companies.controller.ts`; migration `...-Companies.ts`
- Test: `test/companies.e2e-spec.ts`

**Interfaces:**
- Produces: `CompanyAccessService.getMyCompany(userId: number): Promise<Company>` (404 `"Bạn chưa có hồ sơ công ty"`), `assertMember(userId, companyId): Promise<void>` (403 `"Bạn không thuộc công ty này"`).
- `companies(tax_code unique ^\d{10}(\d{3})?$, name, slug unique, logo_key, cover_key, size, website, email, phone, description(sanitized), verify_status default PENDING, reject_reason, verified_at, rating_avg numeric(2,1) default 0, rating_count int default 0, + audit)`; `company_addresses(company_id FK, province_id, ward_id, address_detail)`; `company_members(company_id FK, user_id FK unique, role)`.
- NTD (`EMPLOYER`, đã xác minh email → nếu chưa 403 `"Vui lòng xác minh email"`): `POST /companies` (tạo + member OWNER, trong transaction; đã có công ty → 409) · `GET /companies/mine` · `PATCH /companies/mine` (nếu đang `REJECTED` → chuyển `PENDING`, xóa `reject_reason`; nếu `VERIFIED` và đổi `tax_code`/`name` → về `PENDING`) · `POST /companies/mine/logo`, `/cover` · `PUT /companies/mine/addresses` (thay toàn bộ, 1–10 địa chỉ).
- Công khai: `GET /companies?q=&provinceId=&page=&limit=` (chỉ `VERIFIED`, kèm `openJobCount`) · `GET /companies/:slug` (404 nếu chưa VERIFIED).
- Admin: `GET /admin/companies?status=&q=` · `POST /admin/companies/:id/verify` · `POST /admin/companies/:id/reject` `{reason (≥10 ký tự)}`. Duyệt/từ chối công ty không ở `PENDING` → 409 `"Công ty không ở trạng thái chờ duyệt"`. Gửi mail cho OWNER khi duyệt/từ chối.

- [ ] **Step 1: Viết test thất bại** — NTD chưa xác minh email tạo công ty → 403; tạo thành công → `PENDING`, slug từ tên; tạo lần 2 → 409; MST trùng (NTD khác) → 409; MST sai định dạng → 400; trang công khai chưa duyệt → 404; admin verify → công khai 200 + outbox có mail; verify lại → 409; reject thiếu lý do → 400; reject → NTD PATCH → về `PENDING`, `rejectReason=null`; ứng viên gọi `/companies/mine` → 403.
- [ ] **Step 2–4:** FAIL → cài đặt → PASS.
- [ ] **Step 5:** PROGRESS. Commit `feat: công ty và duyệt công ty`.

---

### Task 8: Tin tuyển dụng — vòng đời, duyệt, tìm kiếm, cron hết hạn

**Files:**
- Create: `src/modules/jobs/{jobs.module,jobs.controller,employer-jobs.controller,jobs.service,jobs-search.service,job-status.machine,jobs.cron}.ts`, `entities/{job,job-location,job-skill}.entity.ts`, `dto/*`; `src/modules/admin/admin-jobs.controller.ts`; `src/common/utils/{vn-date,sanitize}.ts`; migration `...-Jobs.ts`
- Test: `src/modules/jobs/job-status.machine.spec.ts`, `src/common/utils/vn-date.spec.ts`, `test/jobs.e2e-spec.ts`, `test/jobs-search.e2e-spec.ts`

**Interfaces:**
- Produces: `vnToday(now?: Date): string` (`'YYYY-MM-DD'` theo Asia/Ho_Chi_Minh); `addDays(date: string, n: number): string`; `sanitizeRichText(html: string): string`.
- `type JobActor = 'EMPLOYER' | 'ADMIN' | 'SYSTEM'`; `assertJobTransition(from: JobStatus, to: JobStatus, actor: JobActor): void` ném `ConflictException("Không thể chuyển tin từ X sang Y")`. Bảng hợp lệ:
  `DRAFT→PENDING (EMPLOYER)`, `REJECTED→PENDING (EMPLOYER)`, `PENDING→PUBLISHED (ADMIN)`, `PENDING→REJECTED (ADMIN)`, `PUBLISHED→CLOSED (EMPLOYER)`, `PUBLISHED→EXPIRED (SYSTEM)`, `PUBLISHED→PENDING (EMPLOYER, khi sửa trường quan trọng)`.
- `JobsService.getAppliable(jobId: number): Promise<Job>` — 404 nếu không tồn tại/xóa; 400 `"Tin tuyển dụng không còn nhận hồ sơ"` nếu `status≠PUBLISHED` hoặc `due_date < vnToday()`. (Dùng ở Task 9.)
- `jobs(company_id FK, created_by_user, category_id FK, title (10–150), slug unique, description, requirement, benefit, level, experience_min smallint 0–20, quantity smallint 1–999, salary_min int null, salary_max int null, salary_negotiable bool, work_type, qualification, working_time, due_date date, status default DRAFT, reject_reason, published_at, view_count int default 0, search_vector tsvector GENERATED ALWAYS AS (setweight(to_tsvector('simple', immutable_unaccent(coalesce(title,''))),'A') || setweight(to_tsvector('simple', immutable_unaccent(coalesce(regexp_replace(description,'<[^>]+>',' ','g'),''))),'B')) STORED, + audit)`; CHECK `(salary_negotiable) OR (salary_min IS NOT NULL AND salary_max IS NOT NULL AND salary_min <= salary_max)`.
  `job_locations(job_id FK cascade, province_id, ward_id null, address)` 1–5 nơi; `job_skills(job_id, skill_id)` PK kép, tối đa 10.
  Index: GIN `search_vector`; GIN trigram `immutable_unaccent(lower(title))`; `(status, due_date)`; `(category_id)`; `(company_id, status)`; `job_locations(province_id)`; `(salary_max)`; `(published_at DESC)`.
- NTD (`/employer/jobs`, chỉ công ty của mình): `POST` (tạo DRAFT) · `GET ?status=` · `GET /:id` · `PATCH /:id` (DRAFT/REJECTED sửa tự do; PUBLISHED sửa `title|description|salary_*` → về PENDING; PENDING/CLOSED/EXPIRED → 409 `"Không thể sửa tin ở trạng thái này"`) · `POST /:id/submit` (công ty phải VERIFIED → nếu không 409 `"Công ty chưa được xác minh"`; kiểm tra hạn nộp hợp lệ lại) · `POST /:id/close` · `POST /:id/duplicate` (tạo DRAFT mới, tiêu đề thêm " (bản sao)", hạn nộp = null buộc nhập lại) · `DELETE /:id` (chỉ DRAFT).
- Admin: `GET /admin/jobs?status=PENDING` · `POST /admin/jobs/:id/approve` (set `published_at`) · `POST /admin/jobs/:id/reject {reason ≥10}`; mail cho người tạo tin.
- Công khai: `GET /jobs` query `{q?, categoryId?, provinceId?, salaryMin?, experienceMax?, level?, workType?, companyId?, sort: 'newest'|'salary' = 'newest', page, limit}` — chỉ `PUBLISHED`, `due_date ≥ vnToday()`, công ty `VERIFIED`, chưa xóa. `q` được chuẩn hóa (trim, gộp khoảng trắng, rỗng → bỏ lọc) rồi khớp `search_vector @@ plainto_tsquery('simple', immutable_unaccent(q))` **hoặc** trigram `title ILIKE %q%` không dấu; khi có `q` sắp theo `ts_rank` rồi `published_at`. Item: `{id, slug, title, salaryMin, salaryMax, salaryNegotiable, provinces: string[], dueDate, company:{name, slug, logoUrl}, publishedAt}`.
  `GET /jobs/:slug` → chi tiết đầy đủ + `company` + `skills` + `locations`; tăng `view_count` tối đa 1 lần / 30 phút cho mỗi (user id hoặc IP) — giữ bằng `Map` trong bộ nhớ có TTL (đủ cho 1 instance). `GET /jobs/:slug/related` → 6 tin cùng ngành.
- Cron `@Cron('0 * * * *', { timeZone: 'Asia/Ho_Chi_Minh' })` `expireJobs(): Promise<number>` → `UPDATE ... SET status='EXPIRED' WHERE status='PUBLISHED' AND due_date < vnToday()`.

- [ ] **Step 1: Viết test thất bại**
  - `job-status.machine.spec.ts`: mỗi cạnh hợp lệ không ném; `DRAFT→PUBLISHED (EMPLOYER)` ném; `PENDING→PUBLISHED (EMPLOYER)` ném; `CLOSED→PUBLISHED` ném với mọi actor.
  - `vn-date.spec.ts`: `vnToday(new Date('2026-11-28T17:30:00Z'))` = `'2026-11-29'`; `vnToday(new Date('2026-11-28T16:59:59Z'))` = `'2026-11-28'`.
  - `jobs.e2e-spec.ts`: tạo DRAFT; `salaryMin > salaryMax` → 400; hạn nộp hôm nay → 400 `"Hạn nộp phải từ ngày mai"`, quá 90 ngày → 400; submit khi công ty PENDING → 409; submit khi VERIFIED → PENDING; NTD công ty khác xem/sửa → 404; admin approve → công khai thấy; sửa tiêu đề tin PUBLISHED → về PENDING và biến khỏi danh sách công khai; close → biến khỏi công khai; `description` chứa `<script>alert(1)</script><p>OK</p>` → lưu thành `<p>OK</p>`; xóa tin PUBLISHED → 409; duplicate → DRAFT mới; xem chi tiết 2 lần liên tiếp → `view_count` chỉ +1; xóa ngành đang có tin → 409 (bổ sung cho Task 4); **[Review Focus 5]** tin `due_date = vnToday()` vẫn hiện ở `/jobs`; gọi `expireJobs()` khi `due_date` = hôm qua (VN) → `EXPIRED`, tin hạn hôm nay giữ nguyên.
  - `jobs-search.e2e-spec.ts` (fixture: "Kế toán tổng hợp" ở Hà Nội, lương 10–15tr; "Backend Developer NodeJS" ở HCM, 20–35tr; "Nhân viên Kinh doanh" thỏa thuận): **[Review Focus 2]** `q="  KE   toan "` → chỉ tin kế toán; `q="kế toán"` → như trên; `q="node"` → tin backend; `q=""` → cả 3; `provinceId=79` → chỉ backend; `salaryMin=18000000` → chỉ backend (tin thỏa thuận bị loại); `sort=salary` → backend đứng đầu; tin của công ty chưa VERIFIED không bao giờ xuất hiện; phân trang `limit=2` → `meta.totalPages=2`.
- [ ] **Step 2–4:** FAIL → cài đặt → PASS.
- [ ] **Step 5:** `docs/learn/05-tin-tuyen-dung-va-tim-kiem.md` (vòng đời, tsvector + unaccent, `EXPLAIN ANALYZE` có/không index). PROGRESS. Commit `feat: tin tuyển dụng, duyệt tin, tìm kiếm, cron hết hạn`.

---

### Task 9: Ứng tuyển — vòng đời, transaction, lịch sử, thông báo (lưu DB)

**Files:**
- Create: `src/modules/applications/{applications.module,candidate-applications.controller,employer-applications.controller,applications.service,application-status.machine}.ts`, `entities/{application,application-status-history}.entity.ts`, `dto/*`
- Create: `src/modules/notifications/{notifications.module,notifications.controller,notifications.service}.ts`, `entities/notification.entity.ts`
- Create: migration `...-ApplicationsNotifications.ts`
- Test: `application-status.machine.spec.ts`, `test/applications.e2e-spec.ts`, `test/notifications.e2e-spec.ts`

**Interfaces:**
- Consumes: `JobsService.getAppliable`, `CvsService.getOwned`, `StorageService.copy`, `CompanyAccessService.assertMember`.
- Produces: `type ApplicationActor = 'EMPLOYER' | 'CANDIDATE'`; `assertApplicationTransition(from, to, actor): void`. Cạnh hợp lệ: EMPLOYER `APPLIED→VIEWED`, `VIEWED→SHORTLISTED`, `SHORTLISTED→INTERVIEW`, `INTERVIEW→OFFERED`, `OFFERED→HIRED`, và `{APPLIED,VIEWED,SHORTLISTED,INTERVIEW,OFFERED}→REJECTED`; CANDIDATE `{APPLIED,VIEWED,SHORTLISTED,INTERVIEW}→WITHDRAWN`. `HIRED, REJECTED, WITHDRAWN` là trạng thái kết thúc.
- `NotificationsService.create(manager: EntityManager, input: { userId: number; type: NotificationType; title: string; body: string; link?: string; data?: Record<string, unknown> }): Promise<Notification>` — `NotificationType = 'APPLICATION_NEW' | 'APPLICATION_STATUS' | 'COMPANY_VERIFIED' | 'COMPANY_REJECTED' | 'JOB_APPROVED' | 'JOB_REJECTED'`. (KH3 sẽ bắn realtime sau khi transaction commit; KH1 chỉ lưu DB.) Task 7/8 bổ sung gọi `create` khi duyệt/từ chối công ty, tin.
- `applications(job_id FK, candidate_id FK→users, cv_id FK, cv_file_key_snapshot, cv_file_name, cover_letter (≤2000), status default APPLIED, employer_note (≤2000), viewed_at, + audit)` UNIQUE `(job_id, candidate_id)`; index `(job_id, status)`, `(candidate_id, created_at DESC)`. `application_status_history(application_id FK, from_status null, to_status, note, changed_by, created_at)`. `notifications(user_id FK, type, title, body, link, data jsonb, read_at, created_at)` index `(user_id, read_at, created_at DESC)`.
- Ứng viên (đã xác minh email): `POST /applications {jobId, cvId, coverLetter?}` → transaction: `getAppliable` → `getOwned` → copy file sang `cv-snapshot` → insert application + history (`null→APPLIED`) + notification `APPLICATION_NEW` cho mọi member công ty. Đã ứng tuyển (kể cả đã rút) → 409 `"Bạn đã ứng tuyển tin này"`. · `GET /applications/mine?status=` (kèm job + company + trạng thái) · `GET /applications/mine/:id` (kèm history) · `POST /applications/mine/:id/withdraw`.
- NTD: `GET /employer/jobs/:jobId/applications?status=&page=` (kèm tên ứng viên, tiêu đề CV, ngày nộp; đếm theo trạng thái ở `meta.statusCounts`) · `GET /employer/applications/:id` (nếu `APPLIED` → tự chuyển `VIEWED` trong transaction, ghi history, set `viewed_at`) · `GET /employer/applications/:id/cv` (stream bản snapshot) · `PATCH /employer/applications/:id/status {status, note?}` (transaction: kiểm tra machine → update → history → notification `APPLICATION_STATUS` cho ứng viên với tiêu đề tiếng Việt theo trạng thái) · `PATCH /employer/applications/:id/note {note}`.
- Thông báo: `GET /notifications?unreadOnly=` · `GET /notifications/unread-count` → `{count}` · `POST /notifications/:id/read` · `POST /notifications/read-all`.

- [ ] **Step 1: Viết test thất bại**
  - machine spec: toàn bộ cạnh hợp lệ; `APPLIED→HIRED` ném; `OFFERED→WITHDRAWN (CANDIDATE)` ném; ứng viên không được `→REJECTED`; từ trạng thái kết thúc không đi đâu được.
  - `applications.e2e-spec.ts`: ứng tuyển thành công → 201, NTD có 1 thông báo; ứng tuyển lần 2 → 409; **[Review Focus 1]** `Promise.all` 2 request giống nhau → mã trạng thái là `[201, 409]` (thứ tự bất kỳ) và DB chỉ có 1 dòng; tin DRAFT/CLOSED → 400; **[Review Focus 5]** tin hạn hôm nay (VN) → 201; dùng CV của người khác → 404; chưa xác minh email → 403; ứng viên xóa CV sau khi nộp → NTD vẫn tải được bản snapshot (200, đúng nội dung); NTD mở hồ sơ → status `VIEWED` + history 2 dòng; NTD đổi `VIEWED→HIRED` → 409; luồng đầy đủ `SHORTLISTED→INTERVIEW→OFFERED→HIRED` → ứng viên có 4 thông báo; NTD công ty khác xem → 403; ứng viên rút khi `OFFERED` → 409, khi `SHORTLISTED` → 200; sau khi rút ứng tuyển lại → 409; **transaction**: giả lập `NotificationsService.create` ném lỗi (spy trong test) khi đổi trạng thái → trạng thái và history **không** đổi.
  - `notifications.e2e-spec.ts`: unread-count tăng/giảm đúng; người khác đánh dấu đọc thông báo của mình → 404; read-all → count 0.
- [ ] **Step 2–4:** FAIL → cài đặt → PASS.
- [ ] **Step 5:** `docs/learn/06-ung-tuyen-va-transaction.md` (state machine, vì sao chụp CV, transaction + rollback, xử lý tranh chấp bằng UNIQUE). PROGRESS. Commit `feat: ứng tuyển, vòng đời hồ sơ, thông báo`.

---

### Task 10: Lưu việc làm + quản trị người dùng

**Files:**
- Create: `src/modules/saved-jobs/*`, `src/modules/admin/admin-users.controller.ts`, migration `...-SavedJobs.ts`
- Test: `test/saved-jobs.e2e-spec.ts`, `test/admin-users.e2e-spec.ts`

**Interfaces:**
- `saved_jobs(candidate_id FK, job_id FK, created_at)` PK kép.
- `PUT /saved-jobs/:jobId` (idempotent, 204) · `DELETE /saved-jobs/:jobId` (204) · `GET /saved-jobs` (phân trang, kèm cờ `isOpen` = tin còn nhận hồ sơ) · `GET /saved-jobs/ids` → `number[]` (để FE tô trái tim). Chỉ lưu được tin đang công khai → nếu không 404.
- Admin: `GET /admin/users?role=&status=&q=` · `POST /admin/users/:id/lock {reason}` (thu hồi mọi refresh token; không khóa được ADMIN → 400 `"Không thể khóa tài khoản quản trị"`) · `POST /admin/users/:id/unlock`.

- [ ] **Step 1: Viết test thất bại** — lưu 2 lần vẫn 1 dòng; bỏ lưu tin chưa lưu → 204; lưu tin DRAFT → 404; tin đã lưu bị đóng → `isOpen:false`; admin khóa ứng viên → ứng viên refresh → 401, login → 403; khóa admin → 400; NTD gọi `/admin/users` → 403; `q` tìm theo email/tên không dấu.
- [ ] **Step 2–4:** FAIL → cài đặt → PASS.
- [ ] **Step 5:** PROGRESS. Commit `feat: lưu việc làm, quản trị người dùng`.

---

### Task 11: Seed dữ liệu demo + README chạy dự án

**Files:**
- Create: `src/database/seeds/{run-seed,demo.seed,big.seed,data/*.ts}.ts`, `README.md` (gốc), `apps/api/.env.example`
- Test: `test/seed.e2e-spec.ts`

**Interfaces:**
- Scripts: `npm run seed:demo -w apps/api` (idempotent: chạy lại không nhân đôi — xóa dữ liệu demo cũ theo cờ `created_by = 0`, không đụng bảng địa giới), `npm run seed:big -w apps/api` (10.000 công ty, 1.000.000 ứng viên — viết bằng SQL `generate_series` theo kiểu file thầy, chạy theo batch 100.000).
- Tài khoản demo (mật khẩu chung `Demo@123`, đã xác minh): `admin@jobnph.local` (ADMIN), `ntd1@jobnph.local`…`ntd5@jobnph.local` (EMPLOYER, công ty VERIFIED), `uv1@jobnph.local`…`uv5@jobnph.local` (CANDIDATE, có CV PDF mẫu).
- Quy mô demo: 20 ngành cha (danh sách trong file thầy) + 2–4 ngành con mỗi ngành, ~60 kỹ năng, 200 công ty (190 VERIFIED, 7 PENDING, 3 REJECTED), 3.000 tin (85% PUBLISHED, còn lại trải đều các trạng thái), 5.000 ứng viên, ~12.000 hồ sơ ứng tuyển trải đều trạng thái và có history hợp lệ theo machine.

- [ ] **Step 1: Viết test thất bại** `seed.e2e-spec.ts`: sau `runDemoSeed(ds)` → đăng nhập được 3 loại tài khoản demo; `GET /jobs` total ≥ 2.000; mọi application có history mà mỗi cặp liên tiếp thỏa `assertApplicationTransition`; chạy seed lần 2 → số công ty không đổi.
- [ ] **Step 2–4:** FAIL → cài đặt → PASS (seed demo phải chạy < 60 s).
- [ ] **Step 5:** README gốc: giới thiệu JobNPH ("Dự án học tập, lấy cảm hứng từ TopCV"), yêu cầu cài đặt, `docker compose -f infra/docker-compose.dev.yml up -d` → `npm i` → `migration:run` → `seed:demo` → `start:dev` → mở `/docs`; bảng tài khoản demo. PROGRESS. Commit `feat: seed dữ liệu demo`.

---

### Task 12: CI cho API + rà soát cuối Kế hoạch 1

**Files:**
- Create: `.github/workflows/api-ci.yml`, `docs/learn/13-test.md`
- Modify: `docs/PROGRESS.md`

**Interfaces:**
- Workflow chạy khi push/PR vào `main` có thay đổi `apps/api/**`: Node 22, service `postgres:17-alpine`, `npm ci` → `lint` → `test` → `test:e2e` → `test:cov` (fail nếu coverage `src/modules/**/*.service.ts` + `*.machine.ts` < 80% dòng) → upload báo cáo coverage làm artifact.

- [ ] **Step 1:** Cấu hình `coverageThreshold` trong `jest.config.ts` theo mức trên; chạy `npm run test:cov -w apps/api` → nếu < 80% thì bổ sung test cho nhánh thiếu (ghi rõ nhánh nào vào PROGRESS).
- [ ] **Step 2:** Viết workflow; kiểm tra cú pháp bằng `npx --yes @action-validator/cli .github/workflows/api-ci.yml` (hoặc `actionlint` nếu có).
- [ ] **Step 3:** Chạy toàn bộ: `npm run lint && npm test && npm run test:e2e && npm run test:cov` (trong `apps/api`) → tất cả xanh; khởi động `start:prod` với DB đã seed, gọi thử `/api/v1/health`, `/docs`, `/api/v1/jobs?q=ke toan` → 200.
- [ ] **Step 4:** `docs/learn/13-test.md` (unit vs e2e, cách chạy, đọc coverage). PROGRESS: đánh dấu KH1 hoàn tất, ghi số test và coverage, mục "Tiếp theo" = KH2. Commit `ci: workflow test API, chốt Kế hoạch 1`.
