# 📋 Tiến độ dự án JobNPH

> File này được cập nhật **sau mỗi task**. Mở file này là biết dự án đang ở đâu.
> Ký hiệu: ✅ xong · 🔄 đang làm · ⏭️ tiếp theo · ⬜ chưa làm

## Tổng quan các kế hoạch

| Kế hoạch | Nội dung | Trạng thái |
|---|---|---|
| KH1 | Backend lõi (Lớp 1) | ✅ Xong (28/11) — 208 test, coverage 96% |
| KH2 | Frontend lõi (Lớp 1) | ✅ Xong (28/11) — 205 unit · 25 contract · 7 E2E |
| KH3 | Lớp 2: realtime, phỏng vấn, đánh giá, thống kê, CV builder | ✅ Xong (29/11) — backend 73 unit · 197 e2e; web 285 unit · 33 contract · 11 E2E |
| KH4 | Docker prod, CI/CD, deploy Oracle + HTTPS | 🔄 Code + chạy thử trên CI xong (29/11); deploy thật chạy khi merge PR #4 |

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

## KH2 — Frontend lõi

| # | Task | Trạng thái | Test |
|---|---|---|---|
| 1 | Backend: refresh trùng, lý do thu hồi token, `mine/job-ids` | ✅ | e2e backend 152/152 |
| 2 | Khung `apps/web` (Vite, React 19, Tailwind 4, Vitest/MSW) | ✅ | 1/1 |
| 3 | Lớp API: Zod schema, axios tự làm mới phiên, auth store | ✅ | 12/12 |
| 4 | Bộ component UI, định dạng lương/ngày giờ VN | ✅ | 36/36 |
| 5 | Router, layout 3 khu, khôi phục phiên, chặn theo vai trò | ✅ | 58/58 |
| 6 | Đăng nhập, đăng ký, quên/đặt lại mật khẩu, xác minh email | ✅ | 90/90 |
| 7 | Trang chủ, tìm việc, chi tiết tin, công ty | ✅ | 108/108 |
| 8 | Khu ứng viên | ✅ | 134/134 |
| 9 | Khu nhà tuyển dụng | ✅ | 198/198 |
| 10 | Khu admin | ✅ | 205/205 |
| 11 | Contract test + 5 luồng E2E Playwright | ✅ | contract 25/25 · E2E 7/7 (×3 lần liên tiếp) |
| 12 | CI web, tài liệu học 09–11, rà soát cuối | ✅ | bản clone sạch: tất cả xanh |

## KH3 — Lớp 2

| # | Task | Trạng thái | Test |
|---|---|---|---|
| 1 | Backend: thông báo realtime Socket.IO (chỉ đẩy sau commit, ngắt socket khi khóa) | ✅ | e2e realtime 6/6 |
| 2 | Backend: hẹn phỏng vấn (tự chuyển trạng thái, tự hủy khi rút/từ chối) | ✅ | unit 3 · e2e 9/9 |
| 3 | Backend: đánh giá công ty (khóa dòng khi tính điểm) + theo dõi công ty | ✅ | e2e 10/10 (có test ghi đồng thời) |
| 4 | Backend: thống kê dashboard theo ngày giờ VN | ✅ | e2e 4/4 |
| 5 | Backend: lưu CV tạo online (JSON + PDF) | ✅ | e2e 5/5 |
| 6 | Seed demo Lớp 2 (1.327 đánh giá, 3.000 theo dõi, 1.008 lịch phỏng vấn, CV online) | ✅ | e2e seed 8/8 |
| 7 | Web: kết nối realtime thay polling | ✅ | 8 |
| 8 | Web: hẹn/dời/hủy phỏng vấn, lịch phỏng vấn NTD | ✅ | 16 |
| 9 | Web: đánh giá, theo dõi, admin ẩn đánh giá | ✅ | 11 |
| 10 | Web: dashboard NTD + admin (Recharts) | ✅ | 7 |
| 11 | Web: bảng ứng viên kéo thả | ✅ | 6 |
| 12 | Web: tạo CV online 3 mẫu, xuất PDF đúng dấu tiếng Việt | ✅ | 11 (có dựng PDF thật) |
| 13 | Contract + 4 luồng E2E Lớp 2 | ✅ | contract 33/33 · E2E 11/11 (×3 lần liên tiếp) |
| 14 | Tài liệu học 08, 12, CI, rà soát cuối | ✅ | |

## KH4 — Đưa lên internet

| # | Task | Trạng thái | Test |
|---|---|---|---|
| 1 | API sẵn sàng production (kiểm cấu hình chặt, không gửi mail tới địa chỉ demo `.local`) | ✅ | unit 17 · tổng backend 197 e2e xanh |
| 2 | Dockerfile API + web (multi-stage, ARM64) | ✅ | build trên CI: API 284 MB, web 65 MB |
| 3 | Nginx: HTTP→HTTPS, www→gốc, proxy API, WebSocket, cache | ✅ | `nginx -t` 2 chế độ + chạy thật qua Nginx |
| 4 | Compose production + `deploy.sh` idempotent + sao lưu/khôi phục | ✅ | ShellCheck sạch |
| 5 | Workflow `deploy.yml` (test → build → chạy thử → deploy → kiểm tra → báo cáo) | ✅ | smoke 8 nhóm kiểm tra đạt ngay lần đầu |
| 6 | Playwright kiểm tra web thật sau deploy | ✅ | 5 ca |
| 7 | Deploy thật lên https://jobnph.click | ⏭️ | chạy khi merge PR #4 |
| 8 | Tài liệu 14–17, `VAN-HANH.md`, rà soát cuối | ✅ | CI xanh toàn bộ (smoke 10 nhóm kiểm tra) |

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

### KH2 — Frontend lõi (28/11)
- **Trang công khai:** trang chủ (tìm kiếm, việc mới, ngành nghề, công ty nổi bật), tìm việc (7 bộ lọc + sắp xếp nằm trong URL, gõ không dấu), chi tiết tin (khung công ty, tin liên quan, nút ứng tuyển theo vai trò), danh sách và trang công ty.
- **Tài khoản:** đăng nhập (chống open redirect), đăng ký 2 vai trò (tự đăng nhập), quên/đặt lại mật khẩu, xác minh email từ link trong mail, banner nhắc xác minh.
- **Ứng viên:** hồ sơ + avatar + tỉnh/phường, quản lý CV (upload PDF, đổi tên, mặc định, xóa, xem), ứng tuyển, việc đã ứng tuyển + dòng thời gian + rút hồ sơ, việc đã lưu, thông báo.
- **Nhà tuyển dụng:** tạo/sửa công ty (địa chỉ, logo, ảnh bìa, trạng thái duyệt), tin tuyển dụng (soạn bằng TipTap, gửi duyệt, đóng, nhân bản, xóa nháp, cảnh báo "tin sẽ về chờ duyệt"), ứng viên theo tin (đếm theo trạng thái), chi tiết hồ sơ (xem CV, chuyển trạng thái đúng máy trạng thái, ghi chú).
- **Admin:** duyệt/từ chối công ty, duyệt/từ chối tin, khóa/mở khóa người dùng, ngành nghề (cây 2 cấp), kỹ năng.
- **Nối với backend được chứng minh bằng test:**
  - Contract test parse response thật bằng schema FE.
  - Test import thẳng máy trạng thái của backend để so với nút của FE.
  - Test mọi link backend sinh ra đều khớp route.
  - 5 luồng E2E trên Chrome thật, có email thật qua SMTP giả.
- **CI:** `web-ci.yml` (unit → contract → E2E).
- **Rà soát cuối KH2:** reviewer độc lập: 0 lỗi nghiêm trọng, kết luận "sẵn sàng sau khi sửa". Đã sửa 6 lỗi, mỗi lỗi có test đỏ trước, xanh sau:
  1. Đăng xuất chưa chấm dứt token "anh em" sinh trong cửa sổ 20 giây → đăng xuất thu hồi cả family.
  2. Phiên kết thúc không qua nút đăng xuất (bị khóa, đổi mật khẩu) → cache của người trước còn lại → cache tự xóa khi đổi người.
  3. `?redirect=` chứa ký tự tab lọt kiểm tra → chặn ký tự điều khiển.
  4. Tin nháp có hạn nộp cũ: FE cho qua, BE từ chối → FE kiểm tra như BE.
  5. Mở hồ sơ ứng viên xong, danh sách vẫn ghi "Đã nộp" → tự làm mới; đổi trạng thái gặp 409 thì tải lại hồ sơ.
  6. Máy chủ tạm lỗi lúc làm mới phiên → bị đăng xuất, mất nội dung đang soạn → chỉ đăng xuất khi server trả 401/403.

### KH3 — Lớp 2 (29/11)
- **Thông báo realtime:**
  - Socket.IO xác thực bằng access token; mỗi người dùng có phòng `user:{id}`.
  - Thông báo chỉ được đẩy **sau khi transaction commit**; rollback thì không gửi.
  - Khóa tài khoản, đổi mật khẩu hoặc phát hiện token bị đánh cắp sẽ ngắt socket ngay.
  - Frontend bỏ polling: nhận sự kiện là làm mới đúng dữ liệu liên quan và hiện toast có nút "Xem".
- **Phỏng vấn:**
  - NTD hẹn phỏng vấn online hoặc tại công ty, theo giờ VN.
  - Hồ sơ "Phù hợp" tự chuyển sang "Phỏng vấn".
  - Dời hoặc hủy lịch thì ứng viên được báo, hủy phải kèm lý do.
  - Hồ sơ bị rút hoặc từ chối thì lịch sắp tới tự hủy.
  - NTD có trang "Lịch phỏng vấn"; ứng viên thấy lịch trong chi tiết hồ sơ.
- **Đánh giá công ty:**
  - 1–5 sao, có ẩn danh (API công khai không bao giờ lộ người viết).
  - Mỗi ứng viên 1 đánh giá cho mỗi công ty và sửa được.
  - Điểm được tính lại trong cùng transaction, có khóa dòng công ty.
  - Admin ẩn được đánh giá; tác giả thấy lý do bị ẩn.
- **Theo dõi công ty:** nút theo dõi ở trang công ty và tin; trang "Công ty theo dõi"; được báo realtime khi công ty có tin mới được duyệt.
- **Dashboard:**
  - NTD: tin đang mở, lượt xem, hồ sơ theo trạng thái, biểu đồ theo ngày, tin nhiều hồ sơ nhất.
  - Admin: tổng số, việc chờ duyệt, 3 biểu đồ theo ngày, top ngành.
  - Chọn khoảng 7/30/90 ngày; có bảng số liệu cho trình đọc màn hình.
- **Bảng ứng viên dạng cột:** kéo thả bằng chuột hoặc bàn phím, chỉ thả được vào bước hợp lệ (cùng luật với backend), có xác nhận và ghi chú, kèm menu "Chuyển sang…".
- **Tạo CV online:**
  - Có các mục: thông tin, mục tiêu, kinh nghiệm, học vấn, kỹ năng, dự án; mỗi mục thêm, xóa, đổi thứ tự được.
  - 3 mẫu (Classic, Modern, Minimal); xem trước, tải PDF.
  - PDF nhúng font Be Vietnam Pro nên giữ đúng dấu tiếng Việt.
  - Lưu cả JSON (để sửa lại) lẫn PDF; ứng tuyển bằng CV online y như CV tải lên.
- **Tài liệu học:** `08-realtime-thong-bao`, `12-cv-builder`; cập nhật 00, 05 (thống kê theo giờ VN), 06 (phỏng vấn), 13 (test Lớp 2).
- **Rà soát cuối KH3:** reviewer độc lập kết luận 0 lỗi nghiêm trọng, 4 lỗi nên sửa. Đã sửa hết, mỗi lỗi có test đỏ trước, xanh sau:
  1. Tab đã đăng xuất vẫn nhận thông báo realtime:
     - Access token mang id phiên (`sid`); đăng xuất thì ngắt socket của đúng phiên đó.
     - Socket tự ngắt khi access token hết hạn.
     - Thêm test cho trường hợp đặt lại mật khẩu.
  2. Mất mạng lúc làm mới phiên làm realtime dừng hẳn:
     - Lỗi mạng thì cho thử lại; chỉ dừng khi server trả 401/403.
     - Server chủ động ngắt thì tự kết nối lại.
     - Chuông tải lại khi quay về tab và mỗi 5 phút làm dự phòng.
  3. Người theo dõi bị báo "tin mới" lặp lại mỗi lần tin sửa xong được duyệt lại → chỉ báo lần đăng đầu tiên.
  4. Sát giờ phỏng vấn (dưới 30 phút) không sửa được link → luật 30 phút chỉ áp dụng khi đổi giờ.
  - Thêm 2 lỗi reviewer nêu được thử tái hiện bằng test nhưng không xảy ra thật: đóng hộp thoại kéo thả khi đang lưu; mô tả rất dài trong PDF. Giữ test làm bảo vệ.

## 🔄 Đang làm
- **Cổng vào chung (29/11, tối):** tách việc giữ cổng 80/443 + HTTPS khỏi JobNPH sang repo riêng `PhuHuy04/nph-server` (Caddy), để cùng VM chạy thêm dự án khác (tên miền, database, mạng riêng) mà không đụng JobNPH. Chờ Huy cài `/opt/nph-server` trên VM rồi merge PR (hướng dẫn trong `docs/VAN-HANH.md`).
- **KH4:** chờ Huy merge PR #4 → GitHub Actions deploy thật lên https://jobnph.click.
- **Rà soát cuối KH4:** reviewer độc lập tìm ra 1 lỗi nghiêm trọng: lệnh xin chứng chỉ bị entrypoint của certbot nuốt mất tham số, nên lần deploy đầu sẽ treo và web không có HTTPS. CI không thấy vì bỏ qua bước chứng chỉ. Đã sửa, kèm test đỏ trước/xanh sau. Sửa thêm: log lỗi của container không còn đăng lên bình luận công khai; apt chờ khóa dpkg. Tự phát hiện thêm 1 lỗi: Task 1 làm hỏng E2E "quên mật khẩu" của tài khoản demo, giờ chỉ production mới chặn mail `.local`.

## ⏭️ Tiếp theo
- Sau khi web chạy thật: Huy luyện `docs/learn/17-cau-hoi-bao-ve.md`, thử toàn bộ luồng trên web thật.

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

- **KH2 — lỗi thật bắt được khi nối FE ↔ BE** (đều có test tái hiện):
  1. `UPLOAD_DIR` có dấu `/` ở cuối làm **mọi** upload bị từ chối → chuẩn hóa bằng `resolve()`.
  2. F5 liên tục / 2 tab cùng làm mới phiên → bị đăng xuất → đổi sang "reuse interval" 20 giây (cấp token mới cùng family; đã đăng xuất thì vẫn 401). Thêm cột `refresh_tokens.revoke_reason`. Cập nhật spec §9.
  3. Ô "Ngành nghề" trống khi sửa tin (option tải sau) → ô có kiểm soát.
  4. Sửa tin gửi lại mô tả TipTap đã chuẩn hóa → tin đang đăng bị về chờ duyệt oan → chỉ gửi trường đã đổi.
- KH2: component kiểu shadcn được viết tay (registry shadcn bị chặn ở môi trường làm bài); code nằm trong `apps/web/src/components/ui/`.
- KH2: thông báo ở Lớp 1 hỏi lại server mỗi 60 giây; Lớp 2 thay bằng Socket.IO.
- KH3: realtime đẩy qua TypeORM subscriber (gom theo transaction, gửi khi commit). Không thêm Redis adapter vì chỉ chạy 1 instance API.
- KH3: CV online dựng PDF ngay trên trình duyệt (server ARM nhỏ không phải chạy Chrome). Server vẫn kiểm tra magic bytes và dung lượng.
- KH3: NTD công ty khác truy cập hồ sơ hoặc lịch phỏng vấn nhận 403, giữ giống KH1. Giới hạn 10 CV (kể cả CV online) trả 400.
- KH3: Seed demo ~14 giây (tính cả khởi động); riêng phần Lớp 2 ~0,4 giây.

- KH4: build image trên runner ARM thật của GitHub (không giả lập QEMU). Web image = Nginx chứa luôn file React, không tách thêm container.
- KH4: bí mật (mật khẩu DB, JWT, admin) sinh ngẫu nhiên **trên VM**, không rời VM. Gmail + khóa SSH nằm trong GitHub Secrets (`SMTP_USER`, `SMTP_PASS`, `SSH_PRIVATE_KEY`). Địa chỉ Gmail không ghi vào repo công khai.
- KH4: deploy chạy lại bao nhiêu lần cũng an toàn: seed demo chỉ lần đầu, `.env` giữ nguyên, mật khẩu admin luôn đặt lại theo `.env`.
- KH4: không bật `ufw` (ảnh Oracle đã dùng iptables). Không mở IPv6 trong Nginx (container Docker không có IPv6).
- KH4: proxy của máy Claude chặn đẩy tag, nên không chạy thử deploy thật trước khi merge được. Mọi thứ khác đã chạy thử y hệt trên runner CI (deploy 2 lần, HTTPS tự ký).

- Cổng vào chung: Caddy (không phải Traefik/Nginx) vì tự lo HTTPS cho mọi tên miền với vài dòng cấu hình, không cần certbot. Mỗi dự án tự cài 1 file `sites/<tên>.caddy`; `site.sh` kiểm tra toàn bộ cấu hình trước khi nạp. Chỉ `web` của JobNPH vào mạng chung `edge`; `api`/`postgres` ở mạng riêng. Nginx thêm `real_ip` để rate limit vẫn theo IP thật. Volume chứng chỉ cũ (`jobnph_certs`) giữ lại để quay về được.

## 🗂️ Việc nhỏ để sau (reviewer gợi ý, chưa ảnh hưởng người dùng)
**Từ rà soát KH3:**
- Subscriber realtime: nếu sau này dùng transaction lồng nhau (savepoint) thì chỉ đẩy khi transaction ngoài cùng commit (hiện chưa có chỗ nào lồng).
- Sửa CV online: nếu xóa file cũ lỗi quyền ghi, có thể xóa nhầm file mới → đưa việc dọn file cũ ra ngoài `try`.
- Luật URL/email ở form CV (FE) lỏng hơn backend (vd `http://localhost` qua FE nhưng BE báo lỗi; thông báo vẫn hiện).
- Hộp thoại hủy lịch giữ lại lý do đã gõ khi mở cho lịch khác.
- Lịch phỏng vấn của NTD chưa tự làm mới khi ứng viên rút hồ sơ; `getMyInterviews` chưa dùng ở giao diện.
- KH4: Nginx cho `/socket.io` cần header `Upgrade`/`Connection` và `proxy_read_timeout` dài.

**Từ KH3:**
- Bảng cột chỉ tải 50 thẻ mỗi cột (cột nhiều hơn có dòng "Còn N hồ sơ — xem ở dạng bảng").
- Trang "nhà" sau khi đăng nhập vẫn là tin tuyển dụng (NTD) và duyệt công ty (admin); dashboard nằm ở mục "Tổng quan".

**Từ rà soát KH2:**
- Giới hạn số token cấp lại trong cửa sổ 20 giây cho 1 token cha (đăng xuất đã thu hồi cả family nên rủi ro thấp).
- URL tìm việc có id lớn hơn 2.147.483.647 → API trả 500 (trang hiện "Thử lại", không spam request) → chặn ở FE và thêm `@Max` ở BE.
- Ô từ khóa không đổi theo khi bấm Back/Forward.
- E2E: `retries: 1` trên CI không khôi phục được dữ liệu dùng chung → nên đặt 0.
- RichText: ép `rel="noopener noreferrer"` cho link có `target`.

**Từ rà soát KH1:**
- Kiểm tra lại tin còn nhận hồ sơ bên trong transaction ứng tuyển (khóa dòng tin) — tránh trường hợp tin vừa đóng đúng lúc có người nộp.
- Dọn bộ đếm đăng nhập sai trong bộ nhớ định kỳ.
- `trust proxy` bật theo biến môi trường (khi chạy không có Nginx phía trước).
- Mô tả công việc toàn thẻ bị lọc có thể thành rỗng → kiểm tra độ dài sau khi lọc.
- Thoát ký tự `%` `_` trong từ khóa tìm kiếm.
- Lưu việc / cờ `isOpen`: thêm điều kiện công ty chưa bị xóa.
- `getOrCreate` hồ sơ ứng viên dùng `INSERT … ON CONFLICT DO NOTHING`.
- Biến `JWT_REFRESH_SECRET` hiện không dùng (refresh token là chuỗi ngẫu nhiên) → bỏ hoặc ghi chú.
