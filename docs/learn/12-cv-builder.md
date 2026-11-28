# 12 — Tạo CV online và xuất PDF

Code chính:
- Frontend: `apps/web/src/features/candidate/cv-builder-page.tsx` và thư mục `cv-builder/`:
  - `schema.ts`: luật dữ liệu;
  - `sections.tsx`: các ô nhập;
  - `templates/`: 3 mẫu;
  - `fonts.ts`, `render.tsx`: dựng PDF.
- Backend: `apps/api/src/modules/cvs/` (`dto/cv-builder.dto.ts`, `createBuilder` / `updateBuilder` trong `cvs.service.ts`)
- Font: `apps/web/public/fonts/BeVietnamPro-*.ttf` (giấy phép OFL, xem `OFL.txt`)

## 1. Phần này để làm gì?

Ứng viên chưa có file CV vẫn tạo được CV đẹp ngay trên web. Quy trình:
1. Điền thông tin, mục tiêu, kinh nghiệm, học vấn, kỹ năng, dự án.
2. Chọn 1 trong 3 mẫu (Classic, Modern, Minimal).
3. Xem trước, tải PDF, rồi dùng CV đó **ứng tuyển như CV tải lên**.

## 2. Sơ đồ

```mermaid
flowchart LR
  F[Form React Hook Form<br/>+ Zod cvBuilderSchema] --> R[react-pdf dựng PDF<br/>ngay trên trình duyệt]
  R --> P[Blob PDF]
  F --> J[JSON nội dung]
  P --> M[multipart: title, template, data, file]
  J --> M
  M --> API[POST /cvs/builder]
  API --> V[class-validator kiểm tra JSON<br/>+ magic bytes PDF]
  V --> DB[(cvs: builder_data jsonb,<br/>template, file_key)]
  DB --> A[Ứng tuyển: chép file<br/>như CV upload]
```

## 3. Vì sao dựng PDF ở trình duyệt?

| Cách | Ưu | Nhược |
|---|---|---|
| **Trình duyệt (đã chọn)** | Server ARM nhỏ không tốn CPU/RAM. Xem trước tức thì, không gọi mạng | Phải tin file trình duyệt gửi lên, nên server vẫn kiểm tra magic bytes và dung lượng |
| Server (Puppeteer/Chrome) | PDF "chuẩn" do server kiểm soát | Phải chạy Chrome trên server: nặng ~300 MB RAM, khó cài trên VM ARM miễn phí |

Một ích lợi lớn nữa: sau khi lưu, CV online **giống hệt CV upload** (có `file_key`). Ứng tuyển, chụp bản CV khi nộp và NTD tải CV đều **không sửa một dòng nào**. Test e2e chứng minh: sửa CV sau khi nộp thì NTD vẫn nhận bản cũ.

## 4. Vì sao phải nhúng font TTF?

PDF có sẵn 14 font chuẩn (Helvetica, Times…). Các font này **không có chữ tiếng Việt**: "Nguyễn" sẽ ra ô vuông hoặc mất dấu.

Vì vậy phải **nhúng** một font có đủ ký tự tiếng Việt vào trong file PDF.

- Chọn **Be Vietnam Pro**: font do người Việt thiết kế, giấy phép OFL (dùng tự do, kèm file giấy phép).
- Phải dùng file **TTF đầy đủ**. Bản woff của Fontsource bị cắt nhỏ theo bảng chữ, react-pdf đọc không đủ ký tự.

Test `render.test.ts` chạy trong môi trường Node:
1. Dựng PDF thật.
2. Dùng **pdfjs-dist** đọc ngược chữ trong file.
3. Kiểm tra có đúng "Nguyễn Văn Ánh", "Kỹ sư phần mềm".

Đã thử đổi sang Helvetica thì test đỏ, nghĩa là test thật sự bắt được lỗi mất dấu.

`Font.registerHyphenationCallback((w) => [w])` tắt chức năng ngắt từ của react-pdf. Thuật toán đó viết cho tiếng Anh, sẽ chặt "Nguyễn" thành "Ngu-yễn".

## 5. Vì sao lưu cả JSON lẫn PDF?

- **PDF** để ứng tuyển và để NTD xem.
- **JSON** (`builder_data`) để **mở lại sửa**. PDF không thể đọc ngược thành form.

Luật dữ liệu viết **2 lần**, và cả 2 cùng câu lỗi tiếng Việt:
- `CvBuilderDataDto` (backend, class-validator lồng nhau `@ValidateNested`);
- `cvBuilderSchema` (frontend, Zod).

Contract test lấy CV online của tài khoản demo và parse bằng chính schema FE, để chắc 2 bên khớp nhau.

Một vài chi tiết:
- JSON nằm trong form multipart, nên `ValidationPipe` không tự kiểm. Service tự `JSON.parse`, rồi `plainToInstance` + `validate`. Lỗi cũng đi qua `viValidationMessages` như body thường.
- Ô tuỳ chọn để trống thì **bỏ hẳn khóa** (`compact`). Ô "Đến tháng" trống nghĩa là "Hiện tại" và lưu thành `null`.
- So sánh tháng `'2024-01' <= '2025-05'` bằng chuỗi vẫn đúng thứ tự thời gian, nhờ định dạng YYYY-MM.
- Thư viện PDF nặng khoảng 1,2 MB, nên trang **nạp động** (`import('./cv-builder/render')`) chỉ khi bấm Xem trước, Tải hoặc Lưu. Trang khác không phải tải.

## Câu hỏi thầy có thể hỏi

1. **Người dùng sửa JavaScript để gửi PDF khác với JSON thì sao?**
   Họ chỉ tự làm khó mình: PDF đó vẫn phải là PDF thật (kiểm magic bytes, tối đa 5 MB) và chỉ chủ CV dùng được. Đây là đánh đổi đã ghi trong plan.
2. **Vì sao không dựng PDF bằng HTML + `window.print()`?**
   Mỗi trình duyệt in ra một kiểu, và không lấy được file để tự động gửi lên server.
3. **Xóa CV online thì hồ sơ đã nộp thế nào?**
   Giống CV upload: hồ sơ giữ **bản chụp** trong `cv-snapshot/`.

## Bài tập nhỏ

1. Thêm mục "Chứng chỉ" (tên, nơi cấp, năm). Phải sửa cả DTO backend, `cvBuilderSchema`, form và 3 mẫu. Viết test round-trip trong `schema.test.ts`.
2. Thêm mẫu thứ 4 `compact` (chữ nhỏ, 2 cột, vừa 1 trang). Thêm vào `CV_TEMPLATES` ở cả 2 phía; test `it.each` sẽ tự chạy cho mẫu mới.
