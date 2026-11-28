# 📋 Tiến độ dự án JobNPH

> File này được cập nhật **sau mỗi task**. Mở file này là biết dự án đang ở đâu.
> Ký hiệu: ✅ xong · 🔄 đang làm · ⏭️ tiếp theo · ⬜ chưa làm

## Tổng quan các kế hoạch

| Kế hoạch | Nội dung | Trạng thái |
|---|---|---|
| KH1 | Backend lõi (Lớp 1) | ✅ Xong (28/11) — 208 test, coverage 96% |
| KH2 | Frontend lõi (Lớp 1) | ⏭️ Tiếp theo |
| KH3 | Lớp 2: realtime, phỏng vấn, đánh giá, thống kê, CV builder | ⬜ |
| KH4 | Docker prod, CI/CD, deploy Oracle + HTTPS | ⬜ |

## KH1 — Backend lõi

| # | Task | Trạng thái | Test |
|---|---|---|---|
| 1 | Khung monorepo, API khởi động, hạ tầng test | ✅ | unit 3/3 · e2e 6/6 |
| 2 | Nền tảng DB, enum, tỉnh/phường | ✅ | e2e 9/9 |
| 3 | Đăng ký/đăng nhập, refresh token, phân quyền | ✅ | unit 5/5 · e2e 22/22 |
| 4 | Ngành nghề, kỹ năng | ✅ | unit 5/5 · e2e 8/8 |
| 5 | Hồ sơ ứng viên, lưu file | ✅ | unit 6/6 · e2e 10/10 |
| 6 | CV upload | ✅ | e2e 9/9 |
| 7 | Công ty, duyệt công ty | ✅ | e2e 13/13 |
| 8 | Tin tuyển dụng, tìm kiếm, cron hết hạn | ✅ | unit 13/13 · e2e 32/32 |
| 9 | Ứng tuyển, transaction, thông báo | ✅ | unit 21/21 · e2e 20/20 |
| 10 | Lưu việc làm, quản trị người dùng | ✅ | e2e 11/11 |
| 11 | Seed dữ liệu demo, README | ✅ | e2e 5/5 · seed demo 3,2 giây |
| 12 | CI, rà soát cuối KH1 | ✅ | unit 57/57 · e2e 139/139 · coverage 96% dòng |

---

## ✅ Đã xong
- **Task 1** — Monorepo `jobnph/` (npm workspaces), NestJS 12 trong `apps/api`, cấu hình toàn cục (prefix `/api/v1`, ValidationPipe, helmet, CORS, cookie), bộ lọc lỗi tiếng Việt, Swagger `/docs`, health check, phân trang dùng chung, hạ tầng test e2e với PostgreSQL thật, `infra/docker-compose.dev.yml` (Postgres 17 + Mailpit).
- **Task 2** — `BaseAuditEntity` (cột audit + xóa mềm), toàn bộ enum nghiệp vụ, migration đầu tiên (citext, unaccent, pg_trgm, hàm `immutable_unaccent`), 34 tỉnh + 3.321 phường/xã, API địa giới có cache 1 ngày, lệnh `migration:run/revert/show`.
- **Task 3** — Bảng `users`, `refresh_tokens`, `email_tokens`; đăng ký, đăng nhập, refresh xoay vòng + phát hiện dùng lại (thu hồi cả family), đăng xuất, xác minh email, gửi lại mail (1 lần/phút), quên/đặt lại mật khẩu, chặn sai mật khẩu 5 lần/15 phút, guard JWT toàn cục (kiểm tra khóa tài khoản mỗi request), `@Roles`, `@RequireVerifiedEmail`, gửi mail (Mailpit/Gmail), cron dọn token.
- **Task 4** — Ngành nghề dạng cây 2 cấp (`GET /categories` + CRUD admin, chặn cấp 3, chặn xóa khi còn ngành con/đang dùng), kỹ năng (`GET /skills?q=` tìm không dấu bằng trigram + CRUD admin, trùng tên → 409), hàm `toSlug`/`uniqueSlug`/`normalizeKeyword`.
- **Task 5** — Bảng `candidate_profiles` (tạo trong cùng transaction khi đăng ký ứng viên), `GET/PATCH /candidates/me` (kiểm tra SĐT, phường thuộc tỉnh, đồng bộ họ tên sang `users`), upload avatar; `StorageService` lưu file theo uuid, kiểm tra magic bytes, chặn path traversal; ảnh public tại `/uploads/avatar|logo|cover`, CV không public.
- **Task 6** — Bảng `cvs` (partial unique index: tối đa 1 CV mặc định), `POST/GET/PATCH/DELETE /cvs`, `POST /cvs/:id/default`, `GET /cvs/:id/file` (stream PDF inline, giữ tên tiếng Việt); tối đa 10 CV; CV đầu tiên tự là mặc định, xóa CV mặc định → CV mới nhất lên thay; khóa advisory lock theo ứng viên chống race; CV của người khác → 404.
- **Task 7** — Bảng `companies`, `company_addresses`, `company_members`; NTD (đã xác minh email) tạo công ty → OWNER, sửa hồ sơ (REJECTED/đổi tên-MST khi VERIFIED → về PENDING), logo/ảnh bìa, thay 1–10 địa chỉ; trang công khai chỉ hiện công ty VERIFIED (không lộ MST), tìm theo tên không dấu + lọc tỉnh; admin duyệt/từ chối (khóa dòng chống duyệt trùng, gửi mail cho chủ công ty); mô tả HTML được lọc chống XSS.
- **Task 8** — Bảng `jobs` (cột `search_vector` sinh tự động, CHECK lương, 8 index), `job_locations`, `job_skills`; máy trạng thái tin + unit test; NTD tạo/sửa/gửi duyệt/đóng/nhân bản/xóa nháp; admin duyệt/từ chối (khóa dòng, gửi mail); tìm kiếm không dấu (full-text + trigram) với 8 bộ lọc và 3 kiểu sắp xếp; chi tiết tin + đếm lượt xem chống F5; tin liên quan; cron hết hạn theo giờ VN; số đo `EXPLAIN ANALYZE` thật trên 200k tin trong tài liệu học.
- **Task 9** — Bảng `applications` (UNIQUE job+ứng viên), `application_status_history`, `notifications`; máy trạng thái hồ sơ + unit test; ứng viên nộp (chép CV snapshot, transaction, báo cho NTD), xem danh sách/chi tiết + dòng thời gian, rút hồ sơ; NTD xem hồ sơ theo tin (đếm theo trạng thái), mở hồ sơ tự chuyển VIEWED, đổi trạng thái trong transaction có khóa dòng, ghi chú nội bộ, tải CV đã nộp; API thông báo; thông báo khi duyệt công ty/tin. Test chứng minh: 2 request cùng lúc → [201, 409]; lỗi giữa chừng → rollback toàn bộ.
- **Task 10** — Bảng `saved_jobs` (lưu idempotent bằng `ON CONFLICT DO NOTHING`), `GET/PUT/DELETE /saved-jobs`, `/saved-jobs/ids`, cờ `isOpen` khi tin đã đóng/hết hạn; admin `GET /admin/users` (lọc vai trò/trạng thái, tìm tên không dấu hoặc email), khóa (có lý do, thu hồi mọi phiên, không khóa được admin), mở khóa.
- **Task 11** — `npm run seed:demo` (tự chạy migration còn thiếu, chạy lại không nhân đôi nhờ cờ `created_by = 0`): 20 ngành + 46 ngành con, 60 kỹ năng, tài khoản demo 3 vai trò (mật khẩu `Demo@123`), 200 công ty (190/7/3 theo trạng thái), 3.000 tin, 5.000 ứng viên có hồ sơ + CV PDF mẫu, 12.021 hồ sơ ứng tuyển có lịch sử hợp lệ theo máy trạng thái, việc đã lưu và thông báo cho tài khoản demo; `seed:big` (quy mô như file thầy, chạy theo lô); `seed:admin` cho production; README hướng dẫn chạy dự án.
- **Task 12** — Ngưỡng coverage 80% dòng cho service + máy trạng thái (hiện 96,3% dòng / 80,1% nhánh); GitHub Actions `api-ci.yml` (PostgreSQL 17, lint, kiểu, unit, e2e + coverage, build; đã kiểm bằng actionlint); chạy thử bản build production với dữ liệu demo: health, Swagger, tìm "ke toan", đăng nhập NTD đều OK; tài liệu học `13-test.md`.

- **Rà soát cuối KH1** — reviewer độc lập đọc toàn bộ code: 0 lỗi nghiêm trọng, 4 lỗi nên sửa → đã sửa hết, mỗi lỗi có test tái hiện (11 test mới trong `hardening.e2e-spec.ts`):
  1. Số quá lớn (vd `?salaryMin=99999999999`) gây lỗi 500 → giờ trả 400.
  2. 2 request làm mới token cùng lúc tạo ra 2 phiên song song → giờ "giành" token bằng 1 câu UPDATE nguyên tử; dùng lại token cũ → thu hồi mọi phiên của user (đúng thiết kế).
  3. Một số thông báo lỗi còn tiếng Anh → mọi thông báo đều tiếng Việt.
  4. Quên mật khẩu không giới hạn → tối đa 3 mail/15 phút/email, 10/15 phút/IP; gửi lại mail xác minh tối đa 5 lần/giờ.

## 🔄 Đang làm
- (chưa có)

## ⏭️ Tiếp theo
- **Kế hoạch 2 — Frontend lõi**: dựng React app, trang công khai (trang chủ, tìm việc, chi tiết tin, công ty), đăng nhập/đăng ký, khu vực ứng viên, nhà tuyển dụng, admin.

## 📝 Ghi chú quyết định
- NestJS 12 tạo dự án mặc định dùng **ESM + Vitest + oxlint** (thay cho Jest/ESLint trong kế hoạch). Cú pháp test gần như giống hệt Jest (`describe/it/expect`), nên giữ theo mặc định của framework.
- Máy làm việc của Claude không tải được image Docker → test chạy trên PostgreSQL 16 cài sẵn. CI và server dùng PostgreSQL 17.
- **Lỗi CI đầu tiên (28/11):** `.gitignore` có dòng `data/` chặn nhầm cả thư mục dữ liệu nguồn (`src/database/data/`, `src/database/seeds/data/`) → file không lên GitHub, CI báo thiếu module. Máy dev vẫn có file nên test xanh. Sửa: chỉ bỏ qua thư mục upload (`/data/`, `apps/api/data/`), và từ giờ luôn kiểm tra bằng **bản clone sạch** trước khi đẩy.
- File `.npmrc` bật `legacy-peer-deps=true` để tránh lỗi của npm 10 khi cài Vitest.
- Dữ liệu tỉnh/phường đặt ở `apps/api/src/database/data/` (thay vì `infra/sql/`) để được đóng gói cùng bản build. Migration viết tay, không dùng `migration:generate` — để đọc là hiểu schema.
- Không dùng Passport: guard JWT tự viết ~40 dòng, dễ đọc và giải thích hơn. Chặn sai mật khẩu bằng bộ đếm riêng (chỉ đếm lần sai) thay vì ThrottlerGuard. `/auth/refresh` trả thêm `user` để FE khỏi gọi `/me` sau khi F5.
- Giới hạn kích thước 2 tầng: Multer chặn cứng 10 MB, service kiểm tra 2 MB/5 MB để trả thông báo tiếng Việt (400 thay vì 413).
- node-pg mặc định đổi cột `date` thành Date theo giờ máy chủ → cấu hình giữ nguyên chuỗi 'YYYY-MM-DD' (`src/config/pg-types.ts`).
- Khi NTD mở hồ sơ (VIEWED) ứng viên cũng được báo "NTD đã xem hồ sơ" — giống TopCV.
- Thêm cột `users.locked_reason` để lưu lý do khóa tài khoản.
- Dữ liệu seed dùng chung 10 file CV mẫu (tạo bằng code, không cần thư viện PDF) thay vì 1 file cho mỗi CV — nhanh và gọn ổ đĩa.

## 🗂️ Việc nhỏ để sau (reviewer gợi ý, chưa ảnh hưởng người dùng)
- Kiểm tra lại tin còn nhận hồ sơ bên trong transaction ứng tuyển (khóa dòng tin) — tránh trường hợp tin vừa đóng đúng lúc có người nộp.
- Dọn bộ đếm đăng nhập sai trong bộ nhớ định kỳ.
- `trust proxy` bật theo biến môi trường (khi chạy không có Nginx phía trước).
- Mô tả công việc toàn thẻ bị lọc có thể thành rỗng → kiểm tra độ dài sau khi lọc.
- Thoát ký tự `%` `_` trong từ khóa tìm kiếm.
- Lưu việc / cờ `isOpen`: thêm điều kiện công ty chưa bị xóa.
- `getOrCreate` hồ sơ ứng viên dùng `INSERT … ON CONFLICT DO NOTHING`.
- Biến `JWT_REFRESH_SECRET` hiện không dùng (refresh token là chuỗi ngẫu nhiên) → bỏ hoặc ghi chú.
