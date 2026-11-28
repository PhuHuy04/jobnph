# 📋 Tiến độ dự án JobNPH

> File này được cập nhật **sau mỗi task**. Mở file này là biết dự án đang ở đâu.
> Ký hiệu: ✅ xong · 🔄 đang làm · ⏭️ tiếp theo · ⬜ chưa làm

## Tổng quan các kế hoạch

| Kế hoạch | Nội dung | Trạng thái |
|---|---|---|
| KH1 | Backend lõi (Lớp 1) | 🔄 Đang làm |
| KH2 | Frontend lõi (Lớp 1) | ⬜ |
| KH3 | Lớp 2: realtime, phỏng vấn, đánh giá, thống kê, CV builder | ⬜ |
| KH4 | Docker prod, CI/CD, deploy Oracle + HTTPS | ⬜ |

## KH1 — Backend lõi

| # | Task | Trạng thái | Test |
|---|---|---|---|
| 1 | Khung monorepo, API khởi động, hạ tầng test | ✅ | unit 3/3 · e2e 6/6 |
| 2 | Nền tảng DB, enum, tỉnh/phường | ✅ | e2e 9/9 |
| 3 | Đăng ký/đăng nhập, refresh token, phân quyền | ⏭️ | |
| 4 | Ngành nghề, kỹ năng | ⬜ | |
| 5 | Hồ sơ ứng viên, lưu file | ⬜ | |
| 6 | CV upload | ⬜ | |
| 7 | Công ty, duyệt công ty | ⬜ | |
| 8 | Tin tuyển dụng, tìm kiếm, cron hết hạn | ⬜ | |
| 9 | Ứng tuyển, transaction, thông báo | ⬜ | |
| 10 | Lưu việc làm, quản trị người dùng | ⬜ | |
| 11 | Seed dữ liệu demo, README | ⬜ | |
| 12 | CI, rà soát cuối KH1 | ⬜ | |

---

## ✅ Đã xong
- **Task 1** — Monorepo `jobnph/` (npm workspaces), NestJS 12 trong `apps/api`, cấu hình toàn cục (prefix `/api/v1`, ValidationPipe, helmet, CORS, cookie), bộ lọc lỗi tiếng Việt, Swagger `/docs`, health check, phân trang dùng chung, hạ tầng test e2e với PostgreSQL thật, `infra/docker-compose.dev.yml` (Postgres 17 + Mailpit).
- **Task 2** — `BaseAuditEntity` (cột audit + xóa mềm), toàn bộ enum nghiệp vụ, migration đầu tiên (citext, unaccent, pg_trgm, hàm `immutable_unaccent`), 34 tỉnh + 3.321 phường/xã, API địa giới có cache 1 ngày, lệnh `migration:run/revert/show`.

## 🔄 Đang làm
- (chưa có)

## ⏭️ Tiếp theo
- **Task 3** — Bảng `users`, `refresh_tokens`, `email_tokens`; đăng ký/đăng nhập, refresh token xoay vòng + phát hiện dùng lại, xác minh email, quên mật khẩu, chặn đăng nhập sai, guard JWT + phân quyền theo vai trò.

## 📝 Ghi chú quyết định
- NestJS 12 tạo dự án mặc định dùng **ESM + Vitest + oxlint** (thay cho Jest/ESLint trong kế hoạch). Cú pháp test gần như giống hệt Jest (`describe/it/expect`), nên giữ theo mặc định của framework.
- Máy làm việc của Claude không tải được image Docker → test chạy trên PostgreSQL 16 cài sẵn. CI và server dùng PostgreSQL 17.
- File `.npmrc` bật `legacy-peer-deps=true` để tránh lỗi của npm 10 khi cài Vitest.
- Dữ liệu tỉnh/phường đặt ở `apps/api/src/database/data/` (thay vì `infra/sql/`) để được đóng gói cùng bản build. Migration viết tay, không dùng `migration:generate` — để đọc là hiểu schema.
