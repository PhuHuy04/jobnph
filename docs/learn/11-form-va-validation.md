# 11 — Form và validation (React Hook Form + Zod)

Code: `apps/web/src/lib/validation.ts`, các form trong `src/features/*`.

## 1. Vì sao validate ở cả FE lẫn BE?

```mermaid
flowchart LR
  U[Người dùng gõ] --> FE{Zod ở FE}
  FE -- sai --> E[Báo lỗi ngay dưới ô nhập]
  FE -- đúng --> BE{class-validator + service ở BE}
  BE -- sai --> E2[400/409: hiện message tiếng Việt của API]
  BE -- đúng --> DB[(Lưu)]
```

- **FE**: báo lỗi ngay khi gõ, đỡ một lượt gọi mạng.
- **BE**: nguồn sự thật. Ai cũng có thể gọi API bằng Postman, bỏ qua FE hoàn toàn.
- Hai bên phải dùng **cùng luật**. `validation.ts` ghi rõ mỗi luật lấy từ DTO nào của backend.

| Luật | FE (`validation.ts`) | BE |
|---|---|---|
| Mật khẩu ≥ 8, có chữ và số | `PASSWORD_RULE` | `auth.dto.ts` |
| SĐT ứng viên `0` + 9 số | `profileSchema` | `update-candidate.dto.ts` |
| Mã số thuế 10 hoặc 13 số | `companyFormSchema` | `company.dto.ts` |
| Lương min ≤ max hoặc "Thỏa thuận" | `jobFormSchema` | `jobs.service.validate` |
| Hạn nộp: từ ngày mai, tối đa 90 ngày, **giờ VN** | `jobFormSchema(today)` | `jobs.service.validate` + `vnToday()` |

## 2. React Hook Form + Zod
```ts
const form = useForm<JobFormInput, unknown, JobFormValues>({
  resolver: zodResolver(jobFormSchema(vnToday(), { originalDueDate })),
});
```
- `JobFormInput` là kiểu **trong ô nhập** (số là chuỗi `'15000000'`, ô trống là `''`); `JobFormValues` là kiểu **sau khi Zod biến đổi** (số thật, ô trống thành `undefined`). Zod `preprocess`/`coerce` làm việc này.
- Lỗi gắn đúng ô: `superRefine` + `path: ['salaryMax']`.
- `Field` (`components/ui/field.tsx`) gắn `aria-invalid`, `aria-describedby`, và dòng lỗi `role="alert"` để trình đọc màn hình đọc được.

## 3. Ngày theo giờ Việt Nam — `src/lib/vn-date.ts`
Máy người dùng có thể để múi giờ khác. Lúc 00:30 ngày 29/11 giờ VN, máy ở London vẫn là ngày 28. Nếu FE lấy "hôm nay" theo máy, FE cho qua mà BE từ chối. `vnToday()` dùng `Intl.DateTimeFormat` với `timeZone: 'Asia/Ho_Chi_Minh'`, giống backend. Test giả đồng hồ bằng `vi.setSystemTime('2026-11-28T17:30:00Z')` (chính là 00:30 ngày 29 giờ VN).

## 4. Sửa tin: chỉ gửi trường đã đổi — `src/lib/job-payload.ts`
Backend so từng trường "quan trọng" (tiêu đề, mô tả, lương) để quyết định đưa tin đang đăng về **chờ duyệt**. TipTap chuẩn hóa HTML, nên mô tả có thể khác chuỗi gốc dù người dùng không sửa gì. Nếu gửi lại cả form, tin sẽ bị đưa về chờ duyệt oan.

→ `toPatchBody(values, dirtyFields)` chỉ gửi trường có trong `dirtyFields` của React Hook Form. Riêng lương thì gửi cả bộ 3 trường cho nhất quán. Nếu sửa trường quan trọng của tin đang đăng, FE hỏi lại trước: "Tin sẽ quay về trạng thái chờ duyệt".

## 5. Câu chuyện debug: ô "Ngành nghề" trống khi sửa tin
Chạy thử trên Chrome thật thì thấy: mở tin để sửa, ô Ngành nghề hiện "— Chọn ngành nghề —" dù tin đã có ngành. Nguyên nhân: `<select>` nhận giá trị lúc danh sách ngành **chưa tải xong**, mà trình duyệt không chọn được option chưa tồn tại. Sửa bằng cách cho ô đó "có kiểm soát" (`Controller` truyền `value`), để React đặt lại lựa chọn khi option xuất hiện. Có test tái hiện: `job-form.test.tsx` › "ngành nghề đã có vẫn được chọn sẵn…".

## 6. Upload file — `src/lib/file-checks.ts`
CV: PDF ≤ 5 MB; ảnh: JPG/PNG/WebP ≤ 2 MB, kiểm tra **trước** khi gửi. Đây chỉ là tiện ích: backend vẫn đọc magic bytes (nội dung thật), vì đuôi file đổi được dễ dàng (xem `07-upload-file.md`).

## Câu hỏi thầy có thể hỏi
- *Đã validate ở FE thì bỏ ở BE được không?* → Không. FE chạy trên máy người dùng, sửa được bằng DevTools.
- *Hai nơi cùng luật, sửa 1 nơi quên nơi kia thì sao?* → Bảng luật trên ghi rõ nguồn; luật trạng thái (nút nào được bấm) có test **import thẳng hàm của backend** để so (`application-status.contract.test.ts`).

## Bài tập nhỏ
Thử đổi `MAX_DUE_DAYS` ở FE thành 120 (không đổi BE), rồi tạo tin hạn nộp 100 ngày: FE cho qua, BE trả 400 với message tiếng Việt hiện ở toast. Bài học: luật phải trùng nhau.
