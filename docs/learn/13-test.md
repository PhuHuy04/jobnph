# 13 — Test trong JobNPH

## 1. Ba loại test
| Loại | Ở đâu | Chạy | Kiểm tra gì |
|---|---|---|---|
| **Unit** | `apps/api/src/**/*.spec.ts` (cạnh code) | `npm test` | Một hàm/lớp riêng lẻ, không cần DB: máy trạng thái, xử lý ngày giờ, tạo slug, nhận diện file, xoay vòng token |
| **E2E API** | `apps/api/test/*.e2e-spec.ts` | `npm run test:e2e` | Gọi HTTP thật vào app thật + PostgreSQL thật: đúng quyền, đúng luật nghiệp vụ, đúng định dạng lỗi |
| **E2E trình duyệt** | *(Kế hoạch 2, Playwright)* | | Bấm thử trên giao diện như người dùng thật |

Số lượng hiện tại: **57 unit test + 139 e2e test**, chạy hết khoảng 30 giây.

## 2. Viết test trước (TDD)
Mọi tính năng trong dự án đều làm theo vòng:
1. **Đỏ** — viết test mô tả điều *phải* xảy ra, chạy để thấy nó **thất bại**.
2. **Xanh** — viết code tối thiểu cho test chạy được.
3. **Dọn** — sửa code cho gọn, test vẫn xanh.

Vì sao phải thấy test thất bại trước? Một test chưa bao giờ đỏ thì không chứng minh được nó bắt được lỗi.

## 3. Test e2e hoạt động thế nào?
- `vitest.config.e2e.ts` đặt biến môi trường riêng cho test (DB `jobnph_test`, secret test, thư mục upload test).
- `test/global-setup.ts` chạy **một lần** trước tất cả: xóa schema DB test, chạy lại mọi migration → luôn bắt đầu từ DB sạch, đúng schema mới nhất.
- Mỗi file test gọi `resetDb()` (TRUNCATE mọi bảng trừ tỉnh/phường) rồi tự tạo dữ liệu nó cần.
- Các file chạy **tuần tự** (`fileParallelism: false`) vì dùng chung một DB.
- `createTestApp()` dựng app bằng **đúng cấu hình như production** (`configureApp`).
- Email không gửi thật: `MailService` khi `NODE_ENV=test` ghi vào mảng `outbox` để test đọc link xác minh.

Công cụ dựng dữ liệu nhanh trong `test/utils/`:
| Hàm | Làm gì |
|---|---|
| `registerAndLogin(app, role)` | Đăng ký + xác minh + đăng nhập, trả token |
| `verifiedEmployer(app, admin)` | NTD có công ty đã duyệt |
| `publishedJob(app, emp, admin, body)` | Tạo tin → gửi duyệt → admin duyệt |
| `pdfBuffer()`, `pngBuffer()`, `fakePdf()` | File giả có "magic bytes" đúng / sai |

## 4. Những tình huống "khó" đã có test
| Tình huống | Test |
|---|---|
| 2 request ứng tuyển cùng lúc → chỉ 1 thành công | `applications.e2e-spec.ts` › Review Focus 1 |
| Tìm "  KE   toan " không dấu, thừa khoảng trắng | `jobs-search.e2e-spec.ts` › Review Focus 2 |
| `page=0`, `limit=1000`, `page=abc` → 400 | `health.e2e-spec.ts` |
| Tài khoản vừa bị khóa còn token → 401 ngay | `auth.e2e-spec.ts` › Review Focus 4 |
| Hạn nộp "hôm nay" theo giờ VN khi server chạy UTC | `vn-date.spec.ts`, `jobs.e2e-spec.ts`, `applications.e2e-spec.ts` |
| Lỗi giữa transaction → hoàn tác toàn bộ | `applications.e2e-spec.ts` › transaction |
| Dùng lại refresh token cũ → thu hồi cả họ token | `token.service.spec.ts`, `auth.e2e-spec.ts` |
| File text đổi đuôi `.pdf` | `file-type.spec.ts`, `cvs.e2e-spec.ts` |
| HTML có `<script>` | `companies.e2e-spec.ts`, `jobs.e2e-spec.ts` |

## 5. Coverage (độ phủ)
```bash
npm run test:cov    # trong apps/api
```
Đo trên **logic nghiệp vụ** (`*.service.ts` và `*.machine.ts`) khi chạy e2e. Hiện tại: **96% dòng, 80% nhánh**. CI sẽ **đỏ** nếu số dòng dưới 80%. Báo cáo HTML ở `apps/api/coverage/index.html`.

Coverage cao không có nghĩa là không có lỗi — nó chỉ cho biết dòng code nào **chưa từng chạy** trong test. Giá trị thật nằm ở các test kiểm tra đúng luật nghiệp vụ (mục 4).

## 6. CI — GitHub Actions
`.github/workflows/api-ci.yml` chạy mỗi lần push/PR có sửa `apps/api`:
1. Bật PostgreSQL 17 (service container).
2. `npm ci` → lint + kiểm tra kiểu → unit test → e2e + coverage → build.
3. Lưu báo cáo coverage làm artifact 7 ngày.

Bất kỳ bước nào lỗi → commit bị đánh dấu ❌, và (Kế hoạch 4) sẽ **không deploy**.

## 7. Test frontend (Kế hoạch 2) — 3 tầng

```mermaid
flowchart LR
  U["Unit (Vitest + Testing Library + MSW)<br/>~200 test · 5 giây"] --> C["Contract (Vitest node + API thật)<br/>25 test · Zod schema ↔ JSON thật"]
  C --> E["E2E (Playwright + Chrome thật)<br/>5 luồng · email thật qua SMTP giả"]
```

### Unit — `apps/web/src/**/*.test.ts(x)`
- **MSW** chặn request ở tầng mạng và trả dữ liệu giả, nên component chạy y như thật: axios gửi request thật, chỉ có server là giả. Request nào chưa khai báo → test đỏ (`onUnhandledFrame: 'error'`), không âm thầm gọi mạng.
- Ví dụ đáng xem:
  - `api/client.test.ts`: 3 request cùng 401 → chỉ 1 lần refresh.
  - `lib/job-filters.test.ts`: URL bị sửa tay `?page=abc&level=XYZ` không làm vỡ trang.
  - `lib/validation.employer.test.ts`: hạn nộp 90 ngày được, 91 ngày không, theo giờ VN.
  - `features/employer/job-form.test.tsx`: giả đồng hồ 00:30 giờ VN.

### Test hợp đồng với code backend — `*.contract.test.ts`
`lib/application-status.contract.test.ts` **import thẳng** `canTransitionApplication` của backend rồi so mọi cặp trạng thái với hàm hiển thị nút của FE. FE không thể hiện nút mà backend sẽ từ chối. Thử sửa luật FE sai một chỗ: test đỏ ngay, chỉ đúng trạng thái lệch.

### Contract với API thật — `apps/web/contract/contract.test.ts`
Gọi **mọi endpoint GET** FE dùng trên API đang chạy (dữ liệu demo), rồi `parse` bằng chính Zod schema của FE.
```bash
npm run test:contract -w apps/web        # cần API chạy ở cổng 3000 với dữ liệu demo
```

### E2E — `apps/web/e2e/*.spec.ts`
```bash
npm run e2e -w apps/web                  # tự: build API → DB jobnph_e2e mới → seed → bật SMTP giả + API + web → chạy
PW_EXECUTABLE_PATH=/usr/bin/google-chrome npm run e2e -w apps/web   # dùng Chrome có sẵn trên máy
```
| Luồng | File |
|---|---|
| Đăng ký → bấm link xác minh trong email → tải CV → tìm "ke toan" → ứng tuyển → theo dõi | `candidate-flow.spec.ts` |
| NTD tạo công ty → admin xác minh → đăng tin → admin duyệt → khách tìm thấy | `employer-admin-flow.spec.ts` |
| NTD mở hồ sơ (tự thành "đã xem") → "Phù hợp" → ứng viên thấy thông báo, bấm tới đúng hồ sơ | `application-status-flow.spec.ts` |
| Admin khóa → phiên đang mở bị thu hồi, không đăng nhập được → mở khóa | `admin-lock-flow.spec.ts` |
| F5 liên tục, 2 tab cùng làm mới vẫn giữ phiên; đăng xuất; open redirect; quên mật khẩu qua email | `session.spec.ts` |

**Email thật trong test:** `e2e/fake-smtp.mjs` là một máy chủ SMTP nhỏ. API gửi mail thật tới nó, nó giải mã và lưu JSON, rồi test đọc link `/xac-minh-email?token=…` để bấm.

### Lỗi thật mà E2E bắt được (test đơn vị không bắt được)
1. **`UPLOAD_DIR` có dấu `/` ở cuối** làm mọi upload bị từ chối: backend so `root + '/'` với `…/uploads//`. Sửa bằng `resolve()` và thêm `storage.service.spec.ts`.
2. **F5 liên tục bị đăng xuất**: response làm mới bị hủy giữa chừng, trình duyệt không nhận cookie mới. Sửa bằng "reuse interval" 20 giây (xem `03-xac-thuc-jwt-refresh.md`).
3. **Ô Ngành nghề trống khi sửa tin** (select nhận giá trị trước khi option tải xong). Bắt được khi chạy thử trên Chrome, có test tái hiện (xem `11-form-va-validation.md`).

### CI — `.github/workflows/web-ci.yml`
- Job `unit`: lint → kiểu → unit → build.
- Job `e2e`: Postgres 17 → seed → bật API → contract test → Playwright. Khi đỏ, lưu báo cáo, trace và video làm artifact.

## 8. Test Lớp 2 (Kế hoạch 3)

| Tình huống khó | Test |
|---|---|
| Transaction tạo thông báo rồi rollback → **không** có sự kiện socket | `realtime.e2e-spec.ts` |
| Admin khóa tài khoản → socket đang mở bị ngắt; token rác → bị từ chối | `realtime.e2e-spec.ts` |
| 10 ứng viên gửi đánh giá **đồng thời** + admin ẩn giữa chừng → điểm khớp `AVG` tính lại bằng SQL | `reviews.e2e-spec.ts` |
| Hồ sơ 23:30 giờ VN tính đúng ngày VN; ngày trống = 0 | `stats.e2e-spec.ts` |
| PDF chứa đúng "Nguyễn Văn Ánh" (đọc ngược bằng pdfjs) | `cv-builder/render.test.ts` |
| NTD hẹn phỏng vấn → ứng viên thấy toast + lịch **không cần F5** | `e2e/realtime-interview-flow.spec.ts` |
| Tạo CV online → tải PDF → ứng tuyển → NTD tải đúng PDF | `e2e/cv-builder-flow.spec.ts` |
| Đánh giá + admin ẩn → điểm về như cũ; theo dõi → thông báo tin mới | `e2e/review-follow-flow.spec.ts` |
| Kéo thả thẻ đúng/sai luật trên bảng cột | `e2e/applicants-board.spec.ts` |

**Test có bắt được lỗi thật không?** Với các test quan trọng, mình cố ý làm hỏng code để xem test có đỏ không ("kiểm tra đột biến"):
- bỏ khóa dòng công ty: test đánh giá đồng thời đỏ 3/3 lần;
- đổi font sang Helvetica: test dấu tiếng Việt đỏ;
- cho nút "Dời lịch" hiện cả với lịch đã hủy: test đỏ.

**Lỗi thật E2E bắt được ở Lớp 2:** file CV tải về có tên tiếng Việt bị đổi thành "download". Thử riêng thì thấy:
- tên ASCII: đúng;
- tên có dấu: sai;
- chạy Chrome với `LANG=C.UTF-8`: đúng.

Nguyên nhân là máy chạy test dùng locale "C", không phải lỗi sản phẩm. Đã đặt `LANG` trong `playwright.config.ts`, đồng thời vẫn sửa `downloadBlob` gắn thẻ `<a>` vào trang trước khi bấm cho chắc chắn.

## Câu hỏi thầy có thể hỏi
- *Sao test e2e dùng DB thật mà không mock?* → Nhiều luật nằm ngay trong DB (UNIQUE, CHECK, khóa ngoại, transaction). Mock DB thì không kiểm tra được chúng.
- *Test chạy chậm thì sao?* → Unit test chạy dưới 1 giây; e2e khoảng 30 giây — chấp nhận được vì đổi lại độ tin cậy cao.

## Bài tập nhỏ
Viết test e2e: NTD đổi trạng thái hồ sơ sang `INTERVIEW` kèm ghi chú "Phỏng vấn 9h sáng thứ 2" → thông báo của ứng viên chứa đúng ghi chú đó.


Bài tập frontend: thêm vào `e2e/candidate-flow.spec.ts` bước "Rút hồ sơ" ở cuối và kiểm tra trạng thái "Đã rút"; sau đó thử nộp lại tin đó và kiểm tra nút "Đã ứng tuyển".
