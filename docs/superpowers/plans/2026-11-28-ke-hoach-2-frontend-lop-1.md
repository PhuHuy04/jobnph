# Kế hoạch 2 — Frontend Lớp 1 (JobNPH) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng ứng dụng React `apps/web` cho đủ chức năng Lớp 1 của 3 vai trò (khách, ứng viên, nhà tuyển dụng, admin), nối thật vào API của Kế hoạch 1, có unit test, contract test với API thật và E2E Playwright cho các luồng chính.

**Architecture:** SPA Vite + React 19 + TypeScript. Dev chạy qua proxy của Vite (`/api`, `/uploads` → `localhost:3000`), nên trình duyệt coi FE và API là cùng origin; cookie refresh token (path `/api/v1/auth`, httpOnly) hoạt động y như production sau Nginx. Access token chỉ nằm trong bộ nhớ (Zustand). Một axios instance tự gắn token, tự làm mới khi gặp 401, và gộp nhiều lần làm mới thành một (single-flight). Kiểu dữ liệu API khai báo **một lần** bằng Zod schema (`z.infer` ra type). Chính các schema đó được kiểm tra với response thật của API trong contract test, nên FE lệch BE là test đỏ ngay.

**Tech Stack:** Vite 8, React 19, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), React Router 8, TanStack Query 5, Zustand 5, React Hook Form 7 + Zod 4 + `@hookform/resolvers`, axios, Radix UI primitives (component kiểu shadcn tự viết), lucide-react, sonner, TipTap 3, DOMPurify, date-fns 4. Test: Vitest + Testing Library + MSW 3 (unit), Vitest node + API thật (contract), Playwright 1.65 + `smtp-server` (E2E).

**Spec:** `docs/superpowers/specs/2026-11-28-topcv-clone-design.md` (§6 vai trò, §7 luật nghiệp vụ, §9 quy ước API, §10 frontend, §11 test). Nền: `docs/superpowers/plans/2026-11-28-ke-hoach-1-backend-lop-1.md` (API đã có).

## Global Constraints

- Tên sản phẩm **JobNPH**. Không dùng tên/logo/màu TopCV. Màu chủ đạo **xanh dương đậm + cam nhấn**, tránh xanh lá. Footer ghi đúng: "Dự án học tập, lấy cảm hứng từ TopCV".
- Toàn bộ chữ trên giao diện bằng **tiếng Việt**. Thông báo lỗi lấy từ `message` của API (đã là tiếng Việt) khi có.
- Route đúng spec §10: `/`, `/viec-lam`, `/viec-lam/:slug`, `/cong-ty`, `/cong-ty/:slug`, `/dang-nhap`, `/dang-ky`, `/quen-mat-khau`, `/xac-minh-email`; khu `/ung-vien/...`, `/nha-tuyen-dung/...`, `/admin/...`.
- **Route phải khớp các link backend đã sinh** (thông báo + email), không được đổi:
  - `/ung-vien/viec-da-ung-tuyen/:id`
  - `/nha-tuyen-dung/ho-so/:id`
  - `/nha-tuyen-dung/cong-ty`
  - `/nha-tuyen-dung/tin-tuyen-dung/:id`
  - `/xac-minh-email?token=`
  - `/dat-lai-mat-khau?token=`
- API: tiền tố `/api/v1`. Danh sách `{ items, meta: { page, limit, total, totalPages } }`, `limit ≤ 50`. Lỗi `{ statusCode, error, message, details? }`.
- Access token chỉ giữ trong bộ nhớ (không localStorage). Refresh token là cookie httpOnly do backend đặt → mọi request axios dùng `withCredentials: true`.
- Validation phía FE **trùng luật backend**:
  - Mật khẩu: `/^(?=.*[A-Za-z])(?=.*\d).{8,72}$/`
  - Họ tên: 2–100 ký tự
  - SĐT ứng viên: `/^0\d{9}$/`; SĐT công ty: `/^0\d{9,10}$/`
  - Mã số thuế: `/^\d{10}(\d{3})?$/`
  - Tiêu đề tin: 10–150 ký tự; mô tả ≥ 20 ký tự
  - Lương: `salaryMin ≤ salaryMax` hoặc tick Thỏa thuận
  - Hạn nộp: từ ngày mai đến 90 ngày, tính theo ngày **Asia/Ho_Chi_Minh**
  - Lý do từ chối (công ty/tin): 10–500 ký tự; lý do khóa tài khoản: 5–500 ký tự
  - Thư giới thiệu ≤ 2000 ký tự; ghi chú NTD ≤ 2000 ký tự
  - CV: PDF ≤ 5 MB; ảnh: JPG/PNG/WebP ≤ 2 MB; tối đa 10 CV
  - Nơi làm việc: 1–5; kỹ năng ≤ 10; địa chỉ công ty: 1–10
- Mọi danh sách có đủ 3 trạng thái: đang tải, rỗng, lỗi (spec §10). Responsive từ mobile.
- HTML từ API (mô tả tin, mô tả công ty) chỉ render qua component `RichText` (DOMPurify), dù backend đã lọc.
- Ngoài phạm vi kế hoạch này (để Kế hoạch 3): realtime Socket.IO, CV builder, dashboard/biểu đồ, kanban kéo thả, phỏng vấn, đánh giá, theo dõi công ty. Lớp 1 hiển thị thông báo bằng cách hỏi lại server định kỳ (poll `unread-count` mỗi 60 giây).

## Review Focus

1. **Hai yêu cầu refresh cùng lúc** (React StrictMode chạy effect 2 lần, mở nhiều tab): người dùng phải giữ được đăng nhập sau khi tải lại trang. Cần backend trả 409 mà không xóa cookie (Task 1), và FE single-flight cộng retry khi gặp 409 (Task 3). Test ở cả 2 phía và trong E2E "tải lại trang vẫn đăng nhập" (Task 11).
2. **Tham số `redirect` sau đăng nhập** (`/dang-nhap?redirect=...`): chỉ chấp nhận đường dẫn nội bộ bắt đầu bằng `/` và không phải `//`. Nếu không, kẻ xấu có thể dùng nó để chuyển hướng người dùng sang trang ngoài (open redirect). Test ở Task 6.
3. **Nút hành động sai trạng thái:** NTD bấm chuyển trạng thái không hợp lệ, hoặc ứng viên thấy nút "Rút hồ sơ" ở hồ sơ đã OFFERED. FE phải tính nút từ đúng máy trạng thái của backend. Test so khớp mọi cặp trạng thái với hàm thật của backend (Task 9), cộng test nút rút hồ sơ (Task 8).
4. **Hạn nộp quanh nửa đêm và lệch múi giờ:** máy người dùng để múi giờ khác, hoặc chọn ngày lúc 23:30. Validation phải dùng ngày theo giờ Việt Nam như backend. Test bằng đồng hồ giả (Task 9).
5. **Bộ lọc tìm việc trong URL bị sửa tay** (`?page=abc&salaryMin=-5&level=XYZ`): trang không được vỡ hoặc gửi request 400 liên tục. Giá trị sai bị bỏ qua về mặc định. Test ở Task 7.

---

## Cấu trúc file (khóa trước khi chia task)

```
apps/web/
├── index.html, vite.config.ts, vitest.config.ts, vitest.contract.config.ts, playwright.config.ts
├── tsconfig*.json, .oxlintrc.json, package.json
├── public/favicon.svg
├── src/
│   ├── main.tsx                 # gắn Providers + Router
│   ├── app/
│   │   ├── providers.tsx        # QueryClient, Toaster
│   │   ├── router.tsx           # cây route (createBrowserRouter)
│   │   ├── auth-bootstrap.tsx   # khôi phục phiên khi mở app
│   │   └── protected-route.tsx  # chặn theo đăng nhập + vai trò
│   ├── api/
│   │   ├── client.ts            # axios instance + interceptor refresh
│   │   ├── errors.ts            # getErrorMessage, isApiError
│   │   ├── query-keys.ts        # khóa cache TanStack Query
│   │   ├── schemas/             # Zod schema = nguồn sự thật của kiểu dữ liệu
│   │   │   ├── common.ts auth.ts catalog.ts jobs.ts companies.ts candidate.ts
│   │   │   └── applications.ts notifications.ts admin.ts
│   │   └── endpoints/           # mỗi module 1 file hàm gọi API
│   │       └── auth.ts catalog.ts jobs.ts companies.ts candidate.ts cvs.ts
│   │           applications.ts saved-jobs.ts notifications.ts employer.ts admin.ts
│   ├── stores/auth-store.ts     # Zustand: accessToken, user, status
│   ├── lib/                     # thuần logic, test dễ
│   │   ├── format.ts labels.ts vn-date.ts job-filters.ts safe-redirect.ts
│   │   ├── application-status.ts job-status.ts file-checks.ts open-blob.ts cn.ts
│   │   └── validation.ts        # Zod schema cho FORM (luật trùng backend)
│   ├── components/
│   │   ├── ui/                  # button input textarea select checkbox label field dialog badge
│   │   │                        # card skeleton pagination states rich-text rich-text-editor tabs
│   │   ├── layout/              # site-header site-footer dashboard-layout user-menu
│   │   │                        # notification-bell verify-email-banner logo
│   │   └── shared/              # job-card company-card location-select status-badge
│   └── features/
│       ├── auth/        # login register forgot-password reset-password verify-email pages
│       ├── public/      # home job-search job-detail companies company-detail not-found
│       ├── candidate/   # profile cvs apply-dialog applications application-detail saved-jobs
│       ├── employer/    # company jobs job-form applicants application-detail
│       ├── admin/       # companies jobs users categories skills
│       └── notifications/notifications-page.tsx
├── test/                        # setup.ts, msw/server.ts, msw/handlers.ts, render.tsx, fixtures.ts
├── contract/                    # contract.test.ts (gọi API thật)
└── e2e/                         # global-setup.ts, fake-smtp.ts, helpers.ts, *.spec.ts
```

---

### Task 1: Backend — vá 2 chỗ nối với frontend

Việc này phải làm trước, vì frontend dựa vào nó. Có 3 thay đổi:

- **(a) Refresh trùng:** backend đang trả 401 **và xóa cookie**. Khi hai request làm mới chạy song song, cookie mới của request thắng bị xóa theo, nên người dùng bị đăng xuất. Sửa: trả **409** `error: 'CONCURRENT_REFRESH'` và **không** xóa cookie.
- **(b) "Đã ứng tuyển":** trang chi tiết tin cần biết ứng viên đã nộp tin này chưa. Thêm `GET /applications/mine/job-ids`.
- **(c) Dọn git:** `tsconfig.build.tsbuildinfo` đang bị track. Bỏ track và thêm `*.tsbuildinfo` vào `.gitignore`.

**Files:**
- Modify: `apps/api/src/modules/auth/auth.service.ts` (nhánh `ConcurrentRefreshError`), `apps/api/src/modules/auth/auth.controller.ts` (`refresh`: chỉ xóa cookie khi lỗi khác 409)
- Modify: `apps/api/src/modules/applications/applications.controller.ts`, `applications.service.ts`
- Modify: `apps/api/test/hardening.e2e-spec.ts`, `apps/api/test/applications.e2e-spec.ts`
- Modify: `.gitignore`; `git rm --cached apps/api/tsconfig.build.tsbuildinfo`

**Interfaces:**
- Produces:
  - `POST /api/v1/auth/refresh` → khi gửi trùng trong 20 giây: `409 { statusCode: 409, error: 'CONCURRENT_REFRESH', message: 'Phiên đang được làm mới, vui lòng thử lại' }`, response **không có** `Set-Cookie` xóa `refresh_token`.
  - `GET /api/v1/applications/mine/job-ids` (CANDIDATE) → `number[]`: id các tin đã nộp, kể cả hồ sơ đã rút, vì đã rút thì không nộp lại được.

- [ ] **Step 1: Sửa test hardening (RED).** Trong `describe` refresh đồng thời, đổi kỳ vọng:
```ts
expect([a, b].map((r) => r.status).sort((x, y) => x - y)).toEqual([200, 409]);
const conflict = [a, b].find((r) => r.status === 409)!;
expect(conflict.body.error).toBe('CONCURRENT_REFRESH');
expect(String(conflict.headers['set-cookie'] ?? '')).not.toContain('refresh_token=;');
// cookie của request thắng vẫn dùng tiếp được
```
Thêm test vào `applications.e2e-spec.ts`:
```ts
it('GET /applications/mine/job-ids → id các tin đã nộp (kể cả đã rút)', async () => {
  // nộp job A, nộp job B rồi rút B
  const res = await request(server).get('/api/v1/applications/mine/job-ids').set(bearer(cand));
  expect(res.status).toBe(200);
  expect([...res.body].sort()).toEqual([jobA.id, jobB.id].sort());
});
it('NTD gọi mine/job-ids → 403', ...);
```
- [ ] **Step 2: Chạy, xác nhận đỏ.** Run: `npm run test:e2e -w apps/api -- hardening applications` → FAIL (nhận 401 thay vì 409; route chưa có → 400/404).
- [ ] **Step 3: Cài đặt.**
  - `auth.service.refresh`: bắt `ConcurrentRefreshError` → `throw new ConflictException({ statusCode: 409, error: 'CONCURRENT_REFRESH', message: 'Phiên đang được làm mới, vui lòng thử lại' })`. Cần kiểm tra `AllExceptionsFilter` giữ nguyên field `error` khi response là object; nếu không giữ thì sửa filter.
  - Controller `refresh`: trong `catch`, chỉ `clearCookie` khi `!(e instanceof ConflictException)`.
  - `ApplicationsService.myJobIds(userId): Promise<number[]>`. Route `@Get('mine/job-ids')` đặt **trước** `@Get('mine/:id')`.
- [ ] **Step 4: Chạy lại toàn bộ backend.** Run: `bash .superpowers/alltests.sh` → lint, tsc, unit, e2e đều xanh.
- [ ] **Step 5: Commit.** `fix(api): refresh trùng trả 409 không xóa cookie; thêm applications/mine/job-ids`

---

### Task 2: Khung `apps/web` + bộ công cụ test

**Files:**
- Create: `apps/web/*` bằng `npm create vite@latest web -- --template react-ts --no-interactive`. Sau đó:
  - `vite.config.ts`: plugin react và tailwind; alias `@` → `src`; `server.proxy` và `preview.proxy` đều chuyển `/api` và `/uploads` về `process.env.API_ORIGIN ?? 'http://localhost:3000'`; `server.port 5173`, `preview.port 4173`.
  - `vitest.config.ts`: jsdom, `setupFiles: ['test/setup.ts']`, `include: ['src/**/*.test.{ts,tsx}']`.
  - `src/index.css`: `@import "tailwindcss";` + `@theme` với `--color-brand-*` (navy, ví dụ `#0b2a5b` làm 700) và `--color-accent-*` (cam, `#f97316` làm 500), font Inter/system.
  - `test/setup.ts`: jest-dom, MSW `server.listen({ onUnhandledRequest: 'error' })`, reset handlers và auth store sau mỗi test.
  - `test/render.tsx`: `renderWithProviders(ui, { route?, path? })` bọc QueryClient (retry: false) + MemoryRouter.
- Modify: `package.json` gốc: thêm script `web:dev`, `web:test`; `.github` chưa đụng.
- Test: `src/app/app.smoke.test.tsx`

**Interfaces:**
- Produces: alias `@/`; `renderWithProviders`; `server` (MSW) export từ `test/msw/server.ts`; màu Tailwind `brand-50..900`, `accent-50..900`.

- [ ] **Step 1: Scaffold + cài gói.** Cài bằng `npm i -w apps/web <deps>` (deps theo Tech Stack). Chạy `npm run build -w apps/web` → build template mặc định thành công.
- [ ] **Step 2: Viết smoke test (RED).**
```tsx
it('hiển thị logo JobNPH và câu ghi nguồn ở footer', () => {
  renderWithProviders(<SiteFrameForTest />); // SiteHeader + SiteFooter
  expect(screen.getByRole('link', { name: /JobNPH/ })).toHaveAttribute('href', '/');
  expect(screen.getByText('Dự án học tập, lấy cảm hứng từ TopCV')).toBeInTheDocument();
});
```
- [ ] **Step 3: Chạy → FAIL** (chưa có component). Run: `npm test -w apps/web`.
- [ ] **Step 4: Tạo `components/layout/logo.tsx`, `site-header.tsx` (bản tối thiểu), `site-footer.tsx`.** Chạy → PASS. Thêm script `lint` (oxlint), `typecheck` (`tsc -b --noEmit` hoặc tương đương với TS của template), `test`, `test:contract`, `e2e`.
- [ ] **Step 5: Commit.** `feat(web): khung Vite + React + Tailwind + Vitest/MSW`

---

### Task 3: Lớp API — schema, axios client, refresh tự động, auth store

**Files:**
- Create: `src/api/schemas/*.ts`, `src/api/client.ts`, `src/api/errors.ts`, `src/api/query-keys.ts`, `src/api/endpoints/*.ts`, `src/stores/auth-store.ts`
- Test: `src/api/client.test.ts`, `src/api/errors.test.ts`

**Interfaces:**
- Produces (schema → type, tên viết đúng như sau, field lấy đúng JSON thật đã ghi ở phụ lục A):
  - `common.ts`: `paginated<T>(item: T)`, `PageMeta`, `ApiErrorBody`
  - `auth.ts`: `AuthUser {id,email,role,fullName,emailVerified}`, `LoginResponse {accessToken,user}`
  - `catalog.ts`: `Province`, `Ward`, `Category {id,name,slug,children: Category[]}`, `Skill`
  - `jobs.ts`: `JobCard`, `JobDetail`, `EmployerJobRow`, `EmployerJobDetail`, `AdminJobRow`
  - `companies.ts`: `CompanyCard`, `CompanyDetail`, `MyCompany`, `AdminCompanyRow`
  - `candidate.ts`: `CandidateProfile`, `Cv`
  - `applications.ts`: `MyApplication`, `MyApplicationDetail`, `ApplicantRow`, `ApplicantsPage` (có `meta.statusCounts`), `EmployerApplicationDetail`, `StatusHistory`
  - `notifications.ts`: `Notification`, `UnreadCount`
  - `admin.ts`: `AdminUser`
  - Enum Zod dùng lại khắp nơi: `UserRole`, `JobStatus`, `JobLevel`, `WorkType`, `ApplicationStatus`, `CompanyVerifyStatus`, `CompanySize`, `Gender`, `CvType`. Giá trị trùng `apps/api/src/common/enums.ts`.
- Produces (client):
  - `api: AxiosInstance` (`baseURL: '/api/v1'`, `withCredentials: true`)
  - `refreshSession(): Promise<LoginResponse>`: single-flight; gặp 409 `CONCURRENT_REFRESH` thì chờ 300 ms rồi thử lại tối đa 2 lần
  - Interceptor: request gắn `Authorization: Bearer`. Response 401 với request **không** thuộc `/auth/login|register|refresh|logout` và chưa retry: gọi `refreshSession()`, set token mới, phát lại request **một lần**. Nếu refresh thất bại: `useAuthStore.getState().clear()` và reject lỗi gốc.
- Produces (store): `useAuthStore` với `{ status: 'unknown'|'guest'|'authenticated', accessToken: string|null, user: AuthUser|null, setSession(r: LoginResponse), setUser(u), clear() }`.
- Produces (errors): `getErrorMessage(e: unknown, fallback = 'Có lỗi xảy ra, vui lòng thử lại'): string` (ưu tiên `response.data.message`; lỗi mạng → `'Không kết nối được máy chủ'`), `getFieldErrors(e): string[]` (lấy `details`), `isApiError(e, status?: number): boolean`.
- Produces (query-keys): `qk.jobs.search(params)`, `qk.jobs.detail(slug)`, `qk.me.profile`, `qk.me.cvs`, `qk.me.applications(params)`, `qk.me.appliedIds`, `qk.me.savedIds`, `qk.notifications.list(p)`, `qk.notifications.unread`, `qk.employer.company`, `qk.employer.jobs(p)`, `qk.employer.job(id)`, `qk.employer.applicants(jobId,p)`, `qk.employer.application(id)`, `qk.admin.*`, `qk.catalog.provinces|wards(id)|categories|skills(q)`.
- Produces (endpoints): mỗi hàm 1 dòng gọi `api` và trả `res.data`, tên theo dạng `getX/createX/updateX/deleteX`. Danh sách đầy đủ ở phụ lục B.

- [ ] **Step 1: Test interceptor (RED)** bằng MSW, trong `client.test.ts`:
```ts
it('401 → gọi refresh đúng 1 lần cho 3 request song song, rồi phát lại cả 3 với token mới', ...)
  // đếm số lần POST /auth/refresh === 1; cả 3 GET thành công; header lần 2 = 'Bearer new'
it('refresh trả 409 CONCURRENT_REFRESH → chờ rồi thử lại, lần 2 thành công', ...)
it('refresh thất bại (401) → store.clear(), status = guest, request gốc reject 401', ...)
it('401 từ /auth/login không kích hoạt refresh', ...)
it('request đã retry mà vẫn 401 → không lặp vô hạn (refresh tổng cộng 1 lần)', ...)
it('gắn Authorization khi store có token, không gắn khi null', ...)
```
`errors.test.ts`: lấy `message` API; lỗi mạng ra thông báo kết nối; `details` trả mảng.
- [ ] **Step 2: Chạy → FAIL.**
- [ ] **Step 3: Cài đặt** `client.ts`, `errors.ts`, `auth-store.ts`, schemas, endpoints, query-keys. Single-flight dùng một biến `let inflight: Promise<LoginResponse> | null` ở cấp module, xóa ở `finally`.
- [ ] **Step 4: Chạy → PASS**, cộng `typecheck`.
- [ ] **Step 5: Commit.** `feat(web): lớp API — Zod schema, axios refresh single-flight, auth store`

---

### Task 4: Bộ component giao diện + hàm định dạng

**Files:**
- Create: `src/components/ui/*` (button có variant `primary|accent|outline|ghost|danger` và size, `input`, `textarea`, `select` (thẻ `<select>` gốc có style), `checkbox`, `label`, `field` (label + control + lỗi `role="alert"`), `dialog` (Radix), `badge`, `card`, `skeleton`, `pagination`, `states` (`LoadingState`, `EmptyState`, `ErrorState` có nút "Thử lại"), `rich-text`, `tabs`), `src/lib/cn.ts`, `src/lib/format.ts`, `src/lib/labels.ts`, `src/lib/vn-date.ts`
- Test: `src/lib/format.test.ts`, `src/lib/vn-date.test.ts`, `src/components/ui/pagination.test.tsx`, `src/components/ui/rich-text.test.tsx`

**Interfaces:**
- Produces:
  - `formatSalary(j: {salaryMin: number|null; salaryMax: number|null; salaryNegotiable: boolean}): string`
  - `formatDate(iso: string): string` → `dd/MM/yyyy`
  - `formatRelative(iso: string, now?: Date): string`
  - `dueLabel(dueDate: string, now?: Date): string`
  - `vnToday(now?: Date): string` (`yyyy-MM-dd` theo Asia/Ho_Chi_Minh, dùng `Intl.DateTimeFormat`)
  - `addDays(ymd: string, n: number): string`
  - `labels`: `jobLevel`, `workType`, `jobStatus`, `applicationStatus`, `companyStatus`, `companySize`, `gender`, `role`. Mỗi cái là `Record<Enum, string>` tiếng Việt.
  - `<Pagination page totalPages onChange />`: ẩn khi `totalPages ≤ 1`, có nút trước/sau, hiện tối đa 7 số trang kèm dấu `…`.
  - `<RichText html className? />`

- [ ] **Step 1: Test (RED).**
```ts
expect(formatSalary({ salaryMin: 15_000_000, salaryMax: 19_000_000, salaryNegotiable: false })).toBe('15 - 19 triệu');
expect(formatSalary({ salaryMin: null, salaryMax: null, salaryNegotiable: true })).toBe('Thỏa thuận');
expect(formatSalary({ salaryMin: 15_000_000, salaryMax: null, salaryNegotiable: false })).toBe('Từ 15 triệu');
expect(formatSalary({ salaryMin: null, salaryMax: 20_000_000, salaryNegotiable: false })).toBe('Đến 20 triệu');
expect(formatSalary({ salaryMin: 7_500_000, salaryMax: 9_000_000, salaryNegotiable: false })).toBe('7,5 - 9 triệu');
// 2026-11-28T17:30:00Z = 00:30 ngày 29/11 giờ VN
expect(vnToday(new Date('2026-11-28T17:30:00Z'))).toBe('2026-11-29');
expect(dueLabel('2026-12-03', new Date('2026-11-28T03:00:00Z'))).toBe('Còn 5 ngày');
expect(dueLabel('2026-11-28', new Date('2026-11-28T03:00:00Z'))).toBe('Hạn cuối hôm nay');
expect(dueLabel('2026-11-27', new Date('2026-11-28T03:00:00Z'))).toBe('Đã hết hạn');
```
Pagination: 1 trang thì không render; 20 trang ở trang 10 hiện `1 … 9 10 11 … 20`; bấm "Trang sau" gọi `onChange(11)`.
RichText: `<p onclick="x">a</p><script>alert(1)</script><img src=x onerror=alert(1)>` → không còn `script` hay thuộc tính `on*`; giữ `<p>a</p>`.
- [ ] **Step 2: Chạy → FAIL.** **Step 3: Cài đặt.** **Step 4: Chạy → PASS.**
- [ ] **Step 5: Commit.** `feat(web): bộ component UI + định dạng lương/ngày theo giờ VN`

---

### Task 5: Khung ứng dụng — router, layout, khôi phục phiên, chặn theo vai trò

**Files:**
- Create: `src/app/providers.tsx`, `router.tsx`, `auth-bootstrap.tsx`, `protected-route.tsx`; `src/components/layout/site-header.tsx` (đầy đủ), `user-menu.tsx`, `notification-bell.tsx`, `verify-email-banner.tsx`, `dashboard-layout.tsx` (sidebar theo vai trò, thu gọn trên mobile); `src/features/public/not-found-page.tsx`, `forbidden-page.tsx`
- Modify: `src/main.tsx`
- Test: `src/app/protected-route.test.tsx`, `src/app/auth-bootstrap.test.tsx`, `src/components/layout/notification-bell.test.tsx`

**Interfaces:**
- Consumes: `useAuthStore`, `refreshSession`, `getUnreadCount` (Task 3).
- Produces:
  - `<AuthBootstrap>{children}</AuthBootstrap>`: khi `status === 'unknown'` gọi `refreshSession()` **một lần** (single-flight nên StrictMode không gây hại). Thành công → `setSession`, thất bại → `clear()`. Trong lúc chờ hiện màn hình chờ toàn trang.
  - `<ProtectedRoute roles?: UserRole[] />` (dùng `<Outlet/>`):
    - `guest` → `<Navigate to={'/dang-nhap?redirect=' + encodeURIComponent(pathname + search)} replace/>`
    - sai vai trò → `ForbiddenPage`
  - `homePathFor(role: UserRole): string` → CANDIDATE `/ung-vien/viec-da-ung-tuyen`, EMPLOYER `/nha-tuyen-dung/tin-tuyen-dung`, ADMIN `/admin/cong-ty`.
  - `<NotificationBell/>`: `useQuery(qk.notifications.unread, { refetchInterval: 60_000 })`. Badge hiện `9+` khi > 9. Bấm vào thì đi tới trang thông báo của vai trò.
  - Cây route:
    - Public layout: `/`, `/viec-lam`, `/viec-lam/:slug`, `/cong-ty`, `/cong-ty/:slug`, các trang auth.
    - `/ung-vien/*` (CANDIDATE): `ho-so`, `cv`, `viec-da-ung-tuyen`, `viec-da-ung-tuyen/:id`, `viec-da-luu`, `thong-bao`.
    - `/nha-tuyen-dung/*` (EMPLOYER): `cong-ty`, `tin-tuyen-dung`, `tin-tuyen-dung/moi`, `tin-tuyen-dung/:id`, `tin-tuyen-dung/:id/ung-vien`, `ho-so/:id`, `thong-bao`.
    - `/admin/*` (ADMIN): `cong-ty`, `tin-tuyen-dung`, `tin-tuyen-dung/:id`, `nguoi-dung`, `nganh-nghe`, `ky-nang`.
    - Index của mỗi khu redirect về trang đầu. `*` → NotFound.
  - Các trang của task sau được nạp bằng `lazy` để tách bundle.

- [ ] **Step 1: Test (RED).**
```tsx
it('khách vào /ung-vien/cv → chuyển tới /dang-nhap?redirect=%2Fung-vien%2Fcv', ...)
it('EMPLOYER vào /admin/cong-ty → thấy "Bạn không có quyền truy cập trang này"', ...)
it('ADMIN vào /admin/cong-ty → thấy nội dung con', ...)
it('bootstrap: refresh 200 → status authenticated, hiện tên người dùng ở header', ...)
it('bootstrap: refresh 401 → status guest, hiện nút "Đăng nhập"', ...)
it('bootstrap render 2 lần (StrictMode) → POST /auth/refresh chỉ 1 lần', ...)
it('chuông: unread-count 12 → hiện "9+"; 0 → không có badge', ...)
it('người dùng chưa xác minh email → banner có nút "Gửi lại email xác minh" gọi POST /auth/resend-verification', ...)
```
- [ ] **Step 2: FAIL. Step 3: Cài đặt. Step 4: PASS.**
- [ ] **Step 5: Commit.** `feat(web): router, layout 3 khu, khôi phục phiên, chặn theo vai trò`

---

### Task 6: Trang xác thực

**Files:**
- Create: `src/features/auth/login-page.tsx`, `register-page.tsx`, `forgot-password-page.tsx`, `reset-password-page.tsx`, `verify-email-page.tsx`; `src/lib/validation.ts` (phần auth); `src/lib/safe-redirect.ts`
- Test: `src/lib/safe-redirect.test.ts`, `src/lib/validation.test.ts` (phần auth), `src/features/auth/login-page.test.tsx`, `register-page.test.tsx`, `verify-email-page.test.tsx`

**Interfaces:**
- Produces:
  - `safeRedirect(raw: string | null, fallback: string): string`
  - Form schema: `loginSchema`, `registerSchema` (`{email, password, confirmPassword, fullName, role: 'CANDIDATE'|'EMPLOYER'}`), `forgotSchema`, `resetSchema`.
- Hành vi:
  - Đăng nhập thành công → `setSession` → điều hướng `safeRedirect(redirect, homePathFor(role))`.
  - Đăng ký thành công → tự đăng nhập bằng chính email và mật khẩu đó → về trang chủ của vai trò, banner xác minh hiện ra.
  - `/xac-minh-email?token=` gọi API **đúng 1 lần** khi vào trang (StrictMode an toàn nhờ `useRef`/mutation key), hiện thành công hoặc lỗi. Nếu đang đăng nhập thì `setUser({...user, emailVerified: true})`.
  - Quên mật khẩu luôn hiện "Nếu email tồn tại, chúng tôi đã gửi hướng dẫn" (không lộ email có tồn tại hay không).

- [ ] **Step 1: Test (RED).**
```ts
expect(safeRedirect('/ung-vien/cv?x=1', '/')).toBe('/ung-vien/cv?x=1');
expect(safeRedirect('//evil.com', '/')).toBe('/');
expect(safeRedirect('https://evil.com', '/')).toBe('/');
expect(safeRedirect('/\\evil.com', '/')).toBe('/');
expect(safeRedirect(null, '/a')).toBe('/a');
expect(registerSchema.safeParse({ ...ok, password: 'abcdefgh' }).success).toBe(false); // thiếu số
expect(registerSchema.safeParse({ ...ok, confirmPassword: 'khac123x' }).error?.issues[0].message).toBe('Mật khẩu nhập lại không khớp');
```
Component:
- Bỏ trống email rồi submit → thấy "Email không hợp lệ".
- API trả 401 `{message:'Email hoặc mật khẩu không đúng'}` → hiện đúng chuỗi đó.
- API trả 429 → hiện message của API.
- Đăng nhập thành công với `?redirect=%2Fviec-lam%2Fabc` → về đúng `/viec-lam/abc`.
- Đăng ký EMPLOYER → gọi register rồi login, điều hướng `/nha-tuyen-dung/tin-tuyen-dung`.
- Trang xác minh với token hỏng → thấy message lỗi của API và link về trang chủ.
- [ ] **Step 2: FAIL. Step 3: Cài đặt. Step 4: PASS.**
- [ ] **Step 5: Commit.** `feat(web): đăng nhập, đăng ký, quên/đặt lại mật khẩu, xác minh email`

---

### Task 7: Trang công khai — trang chủ, tìm việc, chi tiết tin, công ty

**Files:**
- Create: `src/lib/job-filters.ts`; `src/components/shared/job-card.tsx`, `company-card.tsx`, `location-select.tsx`, `save-job-button.tsx`; `src/features/public/home-page.tsx`, `job-search-page.tsx` (+ `job-filters-panel.tsx`), `job-detail-page.tsx`, `companies-page.tsx`, `company-detail-page.tsx`
- Test: `src/lib/job-filters.test.ts`, `src/features/public/job-search-page.test.tsx`, `job-detail-page.test.tsx`

**Interfaces:**
- Produces:
  - `type JobFilters = { q?: string; provinceId?: number; categoryId?: number; salaryMin?: number; experienceMax?: number; level?: JobLevel; workType?: WorkType; sort: 'newest'|'salary'; page: number }`
  - `parseJobFilters(sp: URLSearchParams): JobFilters`: giá trị sai thì bỏ, `page` mặc định 1, `sort` mặc định `'newest'`.
  - `toSearchParams(f: JobFilters): URLSearchParams`: bỏ giá trị mặc định và rỗng. Đổi bộ lọc khác `page` thì `page` về 1.
  - `<LocationSelect provinceId wardId onChange withWard? />`: tỉnh → phường dạng phân tầng, đổi tỉnh thì xóa phường.
  - `<SaveJobButton jobId />`: khách bấm → sang đăng nhập (kèm redirect). Ứng viên → toggle `PUT/DELETE /saved-jobs/:id` (optimistic update, rollback khi lỗi). Vai trò khác → ẩn.
- Hành vi:
  - Trang chủ:
    - Ô tìm kiếm (từ khóa + tỉnh) → `/viec-lam?q=..&provinceId=..`
    - "Việc làm mới nhất" lấy 12 tin
    - Ngành nghề cấp 1 → `/viec-lam?categoryId=`
    - "Công ty nổi bật" lấy 8 công ty
  - Tìm việc:
    - Bộ lọc bên trái, trên mobile thành nút mở. Mọi bộ lọc lưu trong URL.
    - Có tổng số kết quả, sắp xếp, phân trang. `placeholderData: keepPreviousData` để danh sách không nhấp nháy khi đổi trang.
  - Chi tiết tin:
    - Nội dung chính bên trái. Khung công ty bên phải (logo, quy mô, website, link trang công ty).
    - Tin liên quan.
    - Nút "Ứng tuyển ngay": khách → đăng nhập. Ứng viên đã nộp (`mine/job-ids`) → nút "Đã ứng tuyển" bị vô hiệu. Ứng viên chưa nộp → mở `ApplyDialog` (Task 8). NTD/Admin → ẩn.
    - Không tìm thấy (404) → trang "Tin tuyển dụng không tồn tại hoặc đã đóng".
  - Công ty: tìm theo tên và tỉnh, phân trang. Chi tiết công ty: ảnh bìa, logo, mô tả, các địa chỉ, danh sách tin đang tuyển (`/jobs?companyId=`).

- [ ] **Step 1: Test (RED).**
```ts
expect(parseJobFilters(new URLSearchParams('page=abc&salaryMin=-5&level=XYZ&sort=lol&provinceId=1'))).toEqual({ provinceId: 1, sort: 'newest', page: 1 });
expect(toSearchParams({ q: 'ke toan', sort: 'newest', page: 1 }).toString()).toBe('q=ke+toan');
expect(toSearchParams({ sort: 'salary', page: 3, level: 'SENIOR' }).toString()).toBe('level=SENIOR&sort=salary&page=3');
```
Component (MSW):
- `/viec-lam?q=ke%20toan` → request GET `/api/v1/jobs` có `q=ke toan`; hiện tiêu đề tin, lương "15 - 19 triệu", tên tỉnh.
- Chọn cấp bậc → URL có `level=...` và `page` bị xóa.
- API trả `items: []` → "Không tìm thấy việc làm phù hợp".
- API trả 500 → ErrorState, bấm "Thử lại" thì gọi lại.
- Chi tiết tin: ứng viên đã có id trong `mine/job-ids` → nút "Đã ứng tuyển" disabled. Khách bấm "Ứng tuyển ngay" → điều hướng `/dang-nhap?redirect=...`.
- RichText không render `<script>` có trong mô tả trả về.
- [ ] **Step 2: FAIL. Step 3: Cài đặt. Step 4: PASS.**
- [ ] **Step 5: Commit.** `feat(web): trang chủ, tìm việc (bộ lọc trong URL), chi tiết tin, công ty`

---

### Task 8: Khu ứng viên

**Files:**
- Create: `src/lib/file-checks.ts`, `src/lib/open-blob.ts`, `src/lib/application-status.ts` (phần ứng viên)
- Create: `src/features/candidate/profile-page.tsx`, `cvs-page.tsx`, `apply-dialog.tsx`, `applications-page.tsx`, `application-detail-page.tsx`, `saved-jobs-page.tsx`
- Create: `src/features/notifications/notifications-page.tsx`, `src/components/shared/status-badge.tsx`, `status-timeline.tsx`
- Test: `src/lib/file-checks.test.ts`, `src/lib/application-status.test.ts` (ứng viên), `src/features/candidate/apply-dialog.test.tsx`, `cvs-page.test.tsx`, `application-detail-page.test.tsx`, `src/features/notifications/notifications-page.test.tsx`

**Interfaces:**
- Produces:
  - `checkCvFile(f: File): string | null` → `null` nếu hợp lệ. Lỗi: "Chỉ nhận file PDF", "File tối đa 5 MB".
  - `checkImageFile(f: File): string | null` → nhận JPG/PNG/WebP ≤ 2 MB.
  - Kiểm tra ở FE chỉ để báo sớm; backend vẫn kiểm tra magic bytes.
  - `openBlob(path: string): Promise<void>`: `api.get(path, { responseType: 'blob' })` → `URL.createObjectURL` → mở tab mới (`window.open`), thu hồi URL sau 60 giây. Dùng cho `/cvs/:id/file` và `/employer/applications/:id/cv`.
  - `canWithdraw(status: ApplicationStatus): boolean` → đúng với APPLIED, VIEWED, SHORTLISTED, INTERVIEW.
  - `<ApplyDialog job={{id,title}} open onOpenChange />`:
    - Chọn CV (mặc định là CV `isDefault`), thư giới thiệu (≤ 2000 ký tự, có bộ đếm).
    - Chưa có CV → link "Tải CV lên" sang `/ung-vien/cv`.
    - Chưa xác minh email → thông báo và nút gửi lại, không cho nộp.
    - Thành công → toast, invalidate `qk.me.appliedIds` và `qk.me.applications`.
    - 409 → hiện message API và đánh dấu đã ứng tuyển.
- Hành vi:
  - Hồ sơ cá nhân:
    - Form `UpdateCandidateDto` (họ tên, SĐT, giới tính, ngày sinh, headline, tỉnh/phường, địa chỉ, số năm kinh nghiệm 0–50, lương mong muốn, công tắc "Đang tìm việc").
    - Avatar upload có xem trước.
    - Lưu thành công → toast và cập nhật `fullName` trong auth store.
  - CV của tôi:
    - Danh sách, upload (tên CV 2–100 ký tự + file), đổi tên (inline), đặt mặc định, xóa (dialog xác nhận), xem file.
    - Đủ 10 CV → khóa nút tải lên, kèm giải thích.
  - Việc đã ứng tuyển: tab lọc theo trạng thái, phân trang. Bấm vào → `/ung-vien/viec-da-ung-tuyen/:id`.
  - Chi tiết hồ sơ: trạng thái, timeline lịch sử, thư giới thiệu. Nút "Rút hồ sơ" chỉ hiện khi `canWithdraw`, có dialog xác nhận.
  - Việc đã lưu: danh sách. Tin đã đóng (`isOpen: false`) mờ đi, ghi "Đã ngừng nhận hồ sơ". Có nút bỏ lưu.
  - Thông báo (dùng chung 2 vai trò):
    - Danh sách phân trang, cái chưa đọc in đậm. Bấm vào → `POST /notifications/:id/read` rồi điều hướng tới `link`.
    - Nút "Đánh dấu tất cả đã đọc".
    - Sau mỗi hành động invalidate `qk.notifications.unread`.

- [ ] **Step 1: Test (RED).**
```ts
expect(checkCvFile(new File(['x'], 'a.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }))).toBe('Chỉ nhận file PDF');
expect(checkCvFile(fileOfSize(5 * 1024 * 1024 + 1, 'a.pdf', 'application/pdf'))).toBe('File tối đa 5 MB');
expect(checkCvFile(fileOfSize(1000, 'a.pdf', 'application/pdf'))).toBeNull();
for (const s of ['APPLIED','VIEWED','SHORTLISTED','INTERVIEW']) expect(canWithdraw(s)).toBe(true);
for (const s of ['OFFERED','HIRED','REJECTED','WITHDRAWN']) expect(canWithdraw(s)).toBe(false);
```
Component:
- ApplyDialog chọn sẵn CV mặc định. Submit gửi `{ jobId, cvId, coverLetter }`. Gõ 2001 ký tự → báo lỗi "Thư giới thiệu tối đa 2000 ký tự". API 409 → hiện "Bạn đã ứng tuyển tin này". Không có CV → thấy link "Tải CV lên".
- Trang CV: chọn file .docx → báo lỗi, không gọi API. Đặt mặc định → gọi `POST /cvs/:id/default` rồi refetch.
- Chi tiết hồ sơ OFFERED → không có nút "Rút hồ sơ". APPLIED → bấm, xác nhận, gọi `POST /applications/mine/:id/withdraw`.
- Thông báo: bấm 1 cái → gọi read và điều hướng tới `link` của nó.
- [ ] **Step 2: FAIL. Step 3: Cài đặt. Step 4: PASS.**
- [ ] **Step 5: Commit.** `feat(web): khu ứng viên — hồ sơ, CV, ứng tuyển, theo dõi hồ sơ, việc đã lưu, thông báo`

---

### Task 9: Khu nhà tuyển dụng

**Files:**
- Create: `src/lib/job-status.ts`, `src/lib/application-status.ts` (phần NTD), `src/lib/validation.ts` (phần tin + công ty)
- Create: `src/components/ui/rich-text-editor.tsx` (TipTap StarterKit: đậm, nghiêng, danh sách, tiêu đề, hoàn tác)
- Create: `src/features/employer/company-page.tsx` (+ `company-form.tsx`, `addresses-editor.tsx`, `image-uploader.tsx`), `jobs-page.tsx`, `job-form-page.tsx` (+ `job-form.tsx`), `applicants-page.tsx`, `application-detail-page.tsx`
- Test: `src/lib/application-status.contract.test.ts`, `src/lib/job-status.test.ts`, `src/lib/validation.test.ts` (phần tin/công ty), `src/features/employer/job-form.test.tsx`, `company-page.test.tsx`, `application-detail-page.test.tsx`

**Interfaces:**
- Produces:
  - `employerNextStatuses(s: ApplicationStatus): ApplicationStatus[]`: bước tiến kế tiếp (nếu có), cộng `REJECTED` nếu hồ sơ còn mở. **Không** bao giờ chứa VIEWED, vì backend tự đặt VIEWED khi NTD mở hồ sơ, `ChangeStatusDto` không nhận.
  - `jobActions(s: JobStatus): Array<'edit'|'submit'|'close'|'duplicate'|'delete'|'viewApplicants'>`:
    - DRAFT → edit, submit, duplicate, delete
    - REJECTED → edit, submit, duplicate
    - PENDING → duplicate
    - PUBLISHED → edit, close, duplicate, viewApplicants
    - CLOSED, EXPIRED → duplicate, viewApplicants
    - Đây là tập backend cho phép (update: DRAFT/REJECTED/PUBLISHED; xóa: chỉ DRAFT).
  - `jobFormSchema(today: string)`: trùng `CreateJobDto` cộng luật lương và hạn nộp `today < dueDate ≤ addDays(today, 90)`. Lỗi đặt đúng field (`salaryMax`, `dueDate`).
  - `companyFormSchema`, `rejectReasonSchema` (10–500), `lockReasonSchema` (5–500).
- Hành vi:
  - Công ty:
    - Chưa có công ty (`GET /companies/mine` → 404) → form tạo. Chưa xác minh email → khóa form, kèm banner.
    - Có công ty → banner trạng thái: PENDING "Đang chờ duyệt"; REJECTED kèm lý do và dòng "Sửa thông tin rồi lưu, hồ sơ sẽ tự gửi duyệt lại" (đúng luật backend `companies.service.update`); VERIFIED. Đang VERIFIED mà đổi tên hoặc mã số thuế → cảnh báo trước khi lưu: "Công ty sẽ phải duyệt lại".
    - Form sửa thông tin, editor địa chỉ (1–10 dòng, mỗi dòng dùng `LocationSelect` + địa chỉ chi tiết, lưu qua `PUT /companies/mine/addresses`), upload logo và ảnh bìa.
  - Tin tuyển dụng:
    - Tab theo trạng thái (Tất cả, Nháp, Chờ duyệt, Đang đăng, Bị từ chối, Đã đóng, Hết hạn). Bảng có số hồ sơ, lượt xem, hạn nộp.
    - Hành vi lấy từ `jobActions`. Đóng và xóa có dialog xác nhận.
    - Công ty chưa VERIFIED → nút "Gửi duyệt" disabled, có tooltip giải thích.
  - Form tin:
    - Mọi trường của `CreateJobDto`: ngành (select 2 cấp), mô tả/yêu cầu/quyền lợi (TipTap), cấp bậc, kinh nghiệm, số lượng, lương hoặc Thỏa thuận (tick thì khóa và xóa 2 ô lương), hình thức, bằng cấp, giờ làm, hạn nộp, nơi làm (1–5), kỹ năng (tìm và chọn ≤ 10).
    - Hai nút "Lưu nháp" và "Lưu và gửi duyệt".
    - Sửa tin PUBLISHED ở trường quan trọng → cảnh báo trước khi lưu: "Tin sẽ quay về trạng thái chờ duyệt".
    - Trang `/nha-tuyen-dung/tin-tuyen-dung/:id` = form sửa + trạng thái + lý do từ chối + link "Xem ứng viên (n)".
  - Ứng viên theo tin:
    - Tab trạng thái có số đếm từ `meta.statusCounts`. Bảng: họ tên, headline, số năm kinh nghiệm, CV, ngày nộp, trạng thái, ghi chú. Bấm vào → `/nha-tuyen-dung/ho-so/:id`.
  - Chi tiết hồ sơ:
    - Mở là backend tự chuyển VIEWED → invalidate danh sách.
    - Thông tin ứng viên, thư giới thiệu, nút "Xem CV" (`openBlob`), timeline.
    - Các nút từ `employerNextStatuses` (REJECTED màu đỏ, có ô ghi chú, cần xác nhận). Ô ghi chú nội bộ lưu qua `PATCH .../note`.

- [ ] **Step 1: Test (RED).** File `application-status.contract.test.ts` **import trực tiếp hàm của backend** để chứng minh FE và BE cùng một luật:
```ts
import { canTransitionApplication } from '../../../api/src/modules/applications/application-status.machine';
const ALL = ['APPLIED','VIEWED','SHORTLISTED','INTERVIEW','OFFERED','HIRED','REJECTED','WITHDRAWN'] as const;
it.each(ALL)('nút của NTD ở trạng thái %s = đúng các bước backend cho phép (trừ VIEWED tự động)', (from) => {
  const be = ALL.filter((to) => to !== 'VIEWED' && canTransitionApplication(from as any, to as any, 'EMPLOYER'));
  expect([...employerNextStatuses(from)].sort()).toEqual([...be].sort());
});
it.each(ALL)('canWithdraw(%s) khớp backend', (from) => {
  expect(canWithdraw(from)).toBe(canTransitionApplication(from as any, 'WITHDRAWN' as any, 'CANDIDATE'));
});
```
Nếu import file backend lỗi trong jsdom (vì `@nestjs/common`), dùng `// @vitest-environment node` cho file này. Nếu vẫn lỗi, ghi Ruling và chuyển sang bảng tay sao chép từ unit test backend.

Còn lại:
```ts
const today = '2026-11-28';
expect(jobFormSchema(today).safeParse({ ...valid, dueDate: '2026-11-28' }).error?.issues.find(i => i.path[0]==='dueDate')?.message).toBe('Hạn nộp phải từ ngày mai');
expect(jobFormSchema(today).safeParse({ ...valid, dueDate: '2027-02-27' }).success).toBe(false); // 91 ngày
expect(jobFormSchema(today).safeParse({ ...valid, dueDate: '2027-02-26' }).success).toBe(true);  // 90 ngày
expect(jobFormSchema(today).safeParse({ ...valid, salaryMin: 20e6, salaryMax: 10e6 }).error?.issues[0].path).toEqual(['salaryMax']);
expect(jobFormSchema(today).safeParse({ ...valid, salaryMin: undefined, salaryMax: undefined, salaryNegotiable: false }).success).toBe(false);
expect(jobActions('PENDING')).toEqual(['duplicate']);
```
Component:
- Form tin: tick "Thỏa thuận" → 2 ô lương bị disable. Submit gửi `salaryNegotiable: true` và không có lương.
- Form tin: dùng `vi.setSystemTime(new Date('2026-11-28T17:30:00Z'))` (= 29/11 giờ VN) và chọn 29/11 → báo "Hạn nộp phải từ ngày mai".
- Trang công ty: `/companies/mine` trả 404 → hiện form "Tạo hồ sơ công ty". Trả REJECTED → hiện lý do từ chối.
- Chi tiết hồ sơ SHORTLISTED → có đúng 2 nút "Mời phỏng vấn" và "Từ chối". Bấm "Mời phỏng vấn" → `PATCH /employer/applications/:id/status` với body `{ status: 'INTERVIEW' }`.
- [ ] **Step 2: FAIL. Step 3: Cài đặt. Step 4: PASS.**
- [ ] **Step 5: Commit.** `feat(web): khu nhà tuyển dụng — công ty, tin tuyển dụng, ứng viên theo tin`

---

### Task 10: Khu admin

**Files:**
- Create: `src/features/admin/companies-page.tsx`, `jobs-page.tsx`, `job-review-page.tsx`, `users-page.tsx`, `categories-page.tsx`, `skills-page.tsx`, `reason-dialog.tsx`
- Test: `src/features/admin/reason-dialog.test.tsx`, `users-page.test.tsx`, `categories-page.test.tsx`

**Interfaces:**
- Produces: `<ReasonDialog title min max confirmLabel onConfirm(reason) />` dùng chung cho từ chối công ty, từ chối tin và khóa tài khoản. Bộ đếm ký tự; nút xác nhận chỉ bật khi đủ độ dài sau khi trim.
- Hành vi:
  - Công ty: tab PENDING (mặc định), VERIFIED, REJECTED. Tìm theo tên. Mỗi dòng mở rộng để xem mã số thuế, địa chỉ, website, mô tả. Nút "Xác minh" và "Từ chối" (lý do 10–500).
  - Tin:
    - Danh sách theo trạng thái (mặc định PENDING), tìm theo từ khóa.
    - `/admin/tin-tuyen-dung/:id` xem đầy đủ như trang công khai, kèm nút "Duyệt" và "Từ chối".
    - API trả 409 "Tin đã quá hạn nộp, không thể duyệt" → hiện đúng message.
  - Người dùng: tìm theo email/tên, lọc vai trò và trạng thái. Khóa (lý do 5–500) và mở khóa. Dòng ADMIN không có nút khóa.
  - Ngành nghề: cây 2 cấp. Thêm ngành cấp 1, thêm ngành con, đổi tên, xóa. Lỗi 409 (còn ngành con, đang được dùng) hiện message API.
  - Kỹ năng: tìm, thêm, sửa, xóa. 409 "Kỹ năng đã tồn tại" hiện message.

- [ ] **Step 1: Test (RED).**
  - ReasonDialog `min=10`: gõ "  ngắn  " → nút disabled; gõ đủ 10 ký tự → bật, gọi `onConfirm` với chuỗi đã trim.
  - Trang người dùng: khóa user → `POST /admin/users/:id/lock` body `{reason}` → dòng đổi sang "Đã khóa". Dòng ADMIN không có nút "Khóa".
  - Trang ngành: xóa ngành có con → API 409 → toast "Ngành nghề còn ngành con, không thể xóa".
- [ ] **Step 2: FAIL. Step 3: Cài đặt. Step 4: PASS.**
- [ ] **Step 5: Commit.** `feat(web): khu admin — duyệt công ty, duyệt tin, người dùng, ngành nghề, kỹ năng`

---

### Task 11: Kiểm chứng nối thật — contract test + E2E Playwright

**Files:**
- Create: `apps/web/vitest.contract.config.ts`, `apps/web/contract/contract.test.ts`
- Create: `apps/web/playwright.config.ts`, `apps/web/e2e/global-setup.ts`, `e2e/fake-smtp.ts`, `e2e/helpers.ts`
- Create: `e2e/candidate-flow.spec.ts`, `e2e/employer-admin-flow.spec.ts`, `e2e/application-status-flow.spec.ts`, `e2e/admin-lock-flow.spec.ts`, `e2e/session.spec.ts`
- Create: `infra/scripts/e2e-db.sh`: tạo DB `jobnph_e2e` nếu chưa có, drop schema, migrate, `seed:demo`, với `DATABASE_URL` truyền vào.

**Interfaces:**
- Consumes: mọi schema của Task 3; API build (`apps/api/dist/main.js`); tài khoản demo `admin@jobnph.local`, `ntd1@jobnph.local`, `uv1@jobnph.local` (mật khẩu `Demo@123`).
- Produces:
  - Script `npm run test:contract -w apps/web` (cần API chạy ở `CONTRACT_API`, mặc định `http://localhost:3000/api/v1`).
  - Script `npm run e2e -w apps/web` (Playwright tự bật API cổng 3100 + `vite preview` cổng 4173 qua `webServer`).

- [ ] **Step 1: Contract test.** Đăng nhập 3 vai trò bằng `fetch`. Với **mỗi endpoint GET** mà FE dùng (phụ lục B), gọi API thật rồi `Schema.parse(body)`. Mỗi endpoint là 1 test tên `GET /jobs khớp schema paginated(JobCard)`. Các dữ liệu `null` (logoUrl, rejectReason…) phải chấp nhận được. Thêm 1 test parse lỗi: body lỗi 400 khớp `ApiErrorBody`.
  - Chạy với API dev và dữ liệu demo: `npm run test:contract -w apps/web` → tất cả PASS. Nếu đỏ, sửa **schema** cho đúng response thật. Sửa backend chỉ khi đó là lỗi backend, và phải ghi Ruling.
- [ ] **Step 2: Fake SMTP + cấu hình Playwright.**
  - `fake-smtp.ts`: `smtp-server` nghe cổng 2526 (`authOptional`, `disabledCommands: ['STARTTLS']`), ghi mỗi mail (to, subject, html) vào `e2e/.mail/<timestamp>.json`.
  - `helpers.ts`: `waitForMail(to, subjectIncludes, timeoutMs = 10_000): Promise<{html: string}>`, `linkFrom(html, path: '/xac-minh-email' | '/dat-lai-mat-khau'): string`, `login(page, email, pw = 'Demo@123')`, `samplePdf(): Buffer` (PDF tối giản hợp lệ, bắt đầu bằng `%PDF-`).
  - `global-setup.ts`: chạy `infra/scripts/e2e-db.sh` với `postgres://jobnph:jobnph@localhost:${PGPORT:-5433}/jobnph_e2e`, xóa thư mục mail, bật fake SMTP.
  - `playwright.config.ts`:
    - `workers: 1`, `fullyParallel: false` vì các luồng dùng chung DB.
    - `use.baseURL 'http://localhost:4173'`, trace và video khi fail.
    - Dùng Chrome hệ thống nếu `PW_CHANNEL=chrome`, ngược lại dùng chromium do Playwright cài.
    - `webServer` gồm 2 mục:
      - API: `node ../api/dist/main.js` với env `PORT=3100`, `DATABASE_URL=...jobnph_e2e`, `SMTP_PORT=2526`, `APP_URL=http://localhost:4173`, `NODE_ENV=development`, `UPLOAD_DIR=./e2e/.uploads`, secret giả; `url: http://localhost:3100/api/v1/health`.
      - Web: `vite build && vite preview` với `API_ORIGIN=http://localhost:3100`.
- [ ] **Step 3: Viết 5 file E2E** (mỗi file 1 luồng nghiệp vụ trong spec §11, phần thuộc Lớp 1):
  - `candidate-flow`:
    - Đăng ký ứng viên mới → mở link trong mail xác minh → thấy "Xác minh email thành công".
    - Tìm `ke toan` (không dấu) → có kết quả chứa "Kế toán".
    - Vào trang CV → upload `samplePdf()` → ra tin → "Ứng tuyển ngay" → nộp.
    - Nút đổi thành "Đã ứng tuyển". `/ung-vien/viec-da-ung-tuyen` có tin đó với trạng thái "Đã nộp".
  - `employer-admin-flow`:
    - Đăng ký NTD mới → xác minh → tạo công ty (mã số thuế ngẫu nhiên 10 số) → thấy "Đang chờ duyệt".
    - Context admin duyệt công ty.
    - NTD tải lại → "Đã xác minh" → tạo tin (hạn nộp = hôm nay giờ VN + 30 ngày) → "Lưu và gửi duyệt".
    - Admin duyệt tin → khách tìm theo tiêu đề tin → thấy tin trên `/viec-lam`.
  - `application-status-flow`:
    - `ntd1` mở 1 hồ sơ APPLIED của tin mình → trạng thái thành "NTD đã xem" → bấm "Đưa vào danh sách phù hợp".
    - Ứng viên chủ hồ sơ đăng nhập. Email lấy qua API admin `GET /admin/users?q=` trong test, hoặc chọn hồ sơ của `uv1` từ dữ liệu demo nếu có. Chuông có số chưa đọc ≥ 1. Trang thông báo có "Hồ sơ của bạn đã vào danh sách phù hợp". Bấm vào → tới đúng `/ung-vien/viec-da-ung-tuyen/:id`, trạng thái khớp.
  - `admin-lock-flow`: admin khóa `uv5@jobnph.local` (lý do) → đăng nhập `uv5` → thấy message khóa tài khoản của API → admin mở khóa → `uv5` đăng nhập được.
  - `session`:
    - Đăng nhập `uv1` → `page.reload()` 2 lần → vẫn ở khu ứng viên. Đây là đúng lỗi refresh trùng ở Review Focus 1.
    - Đăng xuất → vào `/ung-vien/cv` → bị đưa về `/dang-nhap?redirect=...`.
    - Quên mật khẩu `uv2` → link trong mail → đặt mật khẩu mới → đăng nhập bằng mật khẩu mới được.
  - Run: `PW_CHANNEL=chrome npm run e2e -w apps/web` → 5 file, mọi test PASS. Đọc báo cáo; test nào chập chờn thì tìm nguyên nhân (systematic-debugging). **Không** tăng timeout bừa.
- [ ] **Step 4: Commit.** `test(web): contract test với API thật + 5 luồng E2E Playwright`

---

### Task 12: CI, tài liệu học, tiến độ, kiểm tra trên bản clone sạch

**Files:**
- Create: `.github/workflows/web-ci.yml`
- Create: `docs/learn/09-frontend-cau-truc.md`, `10-tanstack-query-zustand.md`, `11-form-va-validation.md`
- Modify: `docs/learn/13-test.md` (thêm phần FE: unit/MSW, contract, Playwright), `docs/learn/03-xac-thuc-jwt-refresh.md` (phía FE + vụ 409), `docs/learn/00-tong-quan.md`, `README.md` (chạy web, chạy E2E), `docs/PROGRESS.md`

**Interfaces:**
- Produces: workflow `Web CI` chạy khi push/PR có thay đổi ở `apps/web/**`, `apps/api/**`, `package-lock.json` hoặc file workflow. Gồm 2 job:
  - `unit`: `npm ci` → lint → typecheck → `npm test -w apps/web` → `npm run build -w apps/web`.
  - `e2e` (needs unit): service `postgres:17-alpine` cổng 5432, `npm ci`, `npm run build -w apps/api`, `npx playwright install --with-deps chromium`, chạy contract test (bật API dev ở 3000 trên DB `jobnph` đã seed) rồi `PGPORT=5432 npm run e2e -w apps/web`, upload `playwright-report` khi fail.
- Tài liệu theo khuôn spec §13: mục đích → sơ đồ Mermaid → đi qua code (file:dòng) → câu hỏi thầy hỏi + gợi ý trả lời → bài tập nhỏ. `09`: cấu trúc thư mục, router, layout, lazy load, proxy Vite. `10`: luồng token trong bộ nhớ, interceptor single-flight, query keys, invalidate, optimistic update lưu việc. `11`: RHF + Zod, vì sao luật trùng backend, test hạn nộp theo giờ VN.

- [ ] **Step 1:** Viết workflow, kiểm bằng `actionlint`.
- [ ] **Step 2:** Viết tài liệu, cập nhật README và PROGRESS (KH2 ✅ kèm số test thật).
- [ ] **Step 3: Kiểm tra trên bản clone sạch** (bài học CI lần 1): `git clone` repo local sang `/tmp/cleanclone-web`, `npm ci`, chạy đúng các bước của 2 workflow (cả API test lẫn web unit, contract, E2E) → tất cả xanh.
- [ ] **Step 4: Commit + push nhánh** `feat/frontend-lop-1` → mở PR vào `main` → chờ cả `API CI` và `Web CI` xanh.

---

## Phụ lục A — Hình dạng JSON thật (đã ghi lại từ API chạy với dữ liệu demo, 28/11/2026)

- `JobCard` (`/jobs`, `/jobs/:slug/related`): `{id, slug, title, salaryMin|null, salaryMax|null, salaryNegotiable, dueDate|null, publishedAt|null, level, workType, experienceMin, provinces: string[], company: {id, name, slug, logoUrl|null}}`
- `JobDetail` = phần chung của JobCard (không có `provinces`) + `{viewCount, createdAt, modifiedAt, description, requirement|null, benefit|null, quantity, qualification|null, workingTime|null, category: {id,name,slug}, company: {id,name,slug,logoUrl,size|null,website|null}, locations: [{provinceId, provinceName, wardId|null, wardName|null, address}], skills: Skill[]}`
- `EmployerJobRow`: `{id, slug, title, status, rejectReason|null, salaryMin, salaryMax, salaryNegotiable, dueDate, publishedAt, viewCount, createdAt, modifiedAt, applicationCount}`; `EmployerJobDetail` = JobDetail + `status, rejectReason, applicationCount`
- `AdminJobRow` = EmployerJobRow không có `applicationCount`, thêm `company: {name, slug}`
- `CompanyCard`: `{id, name, slug, logoUrl, coverUrl, size, website, ratingAvg, ratingCount, provinces: string[], openJobCount}`
- `CompanyDetail`: CompanyCard không có `provinces`, thêm `description, addresses: [{id, provinceId, provinceName, wardId, wardName, addressDetail}]`
- `MyCompany`: các field công khai + `taxCode, email, phone, description, verifyStatus, rejectReason, verifiedAt, createdAt, addresses, myRole`
- `AdminCompanyRow` = MyCompany không có `myRole`, thêm `provinces, openJobCount`
- `CandidateProfile`: `{userId, email, fullName, phone, gender, dob, avatarUrl, headline, provinceId, wardId, address, yearsExp, desiredSalary, openToWork}` (đều nullable trừ userId/email/fullName/openToWork)
- `Cv`: `{id, title, type, fileName, fileSize, template, isDefault, createdAt, modifiedAt}`
- `MyApplication`: `{id, status, cvTitle, coverLetter, createdAt, modifiedAt, job: {id,title,slug,status}, company: {name,slug,logoUrl}}`; Detail thêm `history: [{fromStatus|null, toStatus, note|null, createdAt}]`
- `ApplicantRow`: `{id, status, cvTitle, createdAt, employerNote, candidateId, fullName, email, phone, headline, yearsExp, avatarUrl}`; `ApplicantsPage.meta` thêm `statusCounts: Partial<Record<ApplicationStatus, number>>`
- `EmployerApplicationDetail`: `{id, status, cvTitle, cvFileName, coverLetter, employerNote, viewedAt, createdAt, job: {id,title,slug}, candidate: {id, fullName, email, phone, gender, dob, headline, yearsExp, desiredSalary, provinceName, avatarUrl}, history}`
- `SavedJob`: `{id, slug, title, salaryMin, salaryMax, salaryNegotiable, dueDate, savedAt, isOpen, provinces, company: {name,slug,logoUrl}}`
- `Notification`: `{id, userId, type, title, body, link|null, data|null, readAt|null, createdAt}`
- `AdminUser`: `{id, email, fullName, role, status, lockedReason, emailVerified, lastLoginAt, createdAt}`

## Phụ lục B — Endpoint FE dùng (tên hàm ở `src/api/endpoints/`)

| File | Hàm → endpoint |
|---|---|
| auth | `login` POST /auth/login · `register` POST /auth/register · `logout` POST /auth/logout · `getMe` GET /auth/me · `verifyEmail` POST /auth/verify-email · `resendVerification` POST /auth/resend-verification · `forgotPassword` POST /auth/forgot-password · `resetPassword` POST /auth/reset-password |
| catalog | `getProvinces` · `getWards(provinceId)` · `getCategories` · `getSkills(q?)` |
| jobs | `searchJobs(params)` GET /jobs · `getJob(slug)` · `getRelatedJobs(slug)` |
| companies | `getCompanies(params)` · `getCompany(slug)` |
| candidate | `getMyProfile` · `updateMyProfile` · `uploadAvatar(file)` |
| cvs | `getMyCvs` · `uploadCv(title, file)` · `renameCv(id,title)` · `setDefaultCv(id)` · `deleteCv(id)` · file qua `openBlob('/cvs/:id/file')` |
| applications | `apply` POST /applications · `getMyApplications(params)` · `getMyApplication(id)` · `withdraw(id)` · `getAppliedJobIds` GET /applications/mine/job-ids |
| saved-jobs | `getSavedJobs(params)` · `getSavedJobIds` · `saveJob(id)` PUT · `unsaveJob(id)` DELETE |
| notifications | `getNotifications(params)` · `getUnreadCount` · `markRead(id)` · `markAllRead` |
| employer | `getMyCompany` · `createCompany` · `updateCompany` · `setAddresses` · `uploadLogo` · `uploadCover` · `getEmployerJobs(params)` · `getEmployerJob(id)` · `createJob` · `updateJob` · `submitJob` · `closeJob` · `duplicateJob` · `deleteJob` · `getApplicants(jobId, params)` · `getEmployerApplication(id)` · `changeStatus(id, status, note?)` · `saveNote(id, note)` · CV qua `openBlob('/employer/applications/:id/cv')` |
| admin | `getAdminCompanies(params)` · `verifyCompany(id)` · `rejectCompany(id, reason)` · `getAdminJobs(params)` · `getAdminJob(id)` · `approveJob(id)` · `rejectJob(id, reason)` · `getAdminUsers(params)` · `lockUser(id, reason)` · `unlockUser(id)` · `createCategory` · `updateCategory` · `deleteCategory` · `createSkill` · `updateSkill` · `deleteSkill` |
