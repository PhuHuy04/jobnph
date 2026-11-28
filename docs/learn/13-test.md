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

## Câu hỏi thầy có thể hỏi
- *Sao test e2e dùng DB thật mà không mock?* → Nhiều luật nằm ngay trong DB (UNIQUE, CHECK, khóa ngoại, transaction). Mock DB thì không kiểm tra được chúng.
- *Test chạy chậm thì sao?* → Unit test chạy dưới 1 giây; e2e khoảng 30 giây — chấp nhận được vì đổi lại độ tin cậy cao.

## Bài tập nhỏ
Viết test e2e: NTD đổi trạng thái hồ sơ sang `INTERVIEW` kèm ghi chú "Phỏng vấn 9h sáng thứ 2" → thông báo của ứng viên chứa đúng ghi chú đó.
