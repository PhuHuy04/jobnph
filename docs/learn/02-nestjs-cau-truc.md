# 02 — Cấu trúc NestJS trong JobNPH

## Ba khối chính: Module → Controller → Service
- **Module** gom các thành phần của một nghiệp vụ (vd `JobsModule`).
- **Controller** nhận HTTP request, đọc tham số (DTO), gọi service, trả kết quả. **Không chứa logic nghiệp vụ.**
- **Service** chứa logic nghiệp vụ và làm việc với database.

```mermaid
flowchart LR
  R[HTTP request] --> G[Guard<br/>đăng nhập? đúng quyền?] --> P[Pipe<br/>kiểm tra DTO] --> C[Controller] --> S[Service] --> D[(DB)]
  S -. lỗi .-> F[Exception Filter] --> J[JSON lỗi chuẩn]
```

## Những thứ cấu hình 1 lần cho cả app — `src/app.setup.ts`
| Thành phần | Tác dụng |
|---|---|
| `setGlobalPrefix('api/v1')` | Mọi route bắt đầu bằng `/api/v1` → sau này có `v2` không phá `v1` |
| `ValidationPipe({ whitelist, forbidNonWhitelisted, transform })` | Kiểm tra dữ liệu gửi lên theo DTO; trường lạ → 400; tự đổi `"2"` thành số `2` |
| `helmet()` | Thêm các header bảo mật (chống clickjacking, sniffing…) |
| `cookieParser()` | Đọc cookie — cần cho refresh token |
| `enableCors({ origin: APP_URL, credentials: true })` | Chỉ cho web của mình gọi API kèm cookie |
| `AllExceptionsFilter` | Mọi lỗi → `{ statusCode, error, message, details? }` tiếng Việt |
| Swagger `/docs` | Tài liệu API tự sinh từ code, thử gọi API ngay trên trình duyệt |

`main.ts` và test e2e **cùng gọi** `configureApp()` → test chạy y như production.

## Bộ lọc lỗi — `src/common/filters/all-exceptions.filter.ts`
- Lỗi do mình chủ động ném (`NotFoundException('Không tìm thấy tin')`) → giữ nguyên mã và câu.
- Lỗi validation → `message` là lỗi đầu tiên, `details` là danh sách đầy đủ.
- Lỗi từ PostgreSQL:
  - `23505` (vi phạm UNIQUE) → **409** "Dữ liệu đã tồn tại" — quan trọng khi 2 request ứng tuyển cùng lúc.
  - `23503` (vi phạm khóa ngoại) → 400.
- Lỗi không lường trước → 500 "Lỗi hệ thống", **không lộ chi tiết** ra ngoài (chỉ ghi log).

## Phân trang dùng chung
- `PaginationQueryDto`: `page ≥ 1`, `1 ≤ limit ≤ 50`, mặc định `page=1, limit=20`.
- `paginate(items, total, q)` → `{ items, meta: { page, limit, total, totalPages } }`.
- Giới hạn `limit ≤ 50` để không ai kéo 1 triệu dòng trong 1 request.

## Biến môi trường được kiểm tra khi khởi động — `src/config/env.validation.ts`
Thiếu `DATABASE_URL` hay `JWT_ACCESS_SECRET` quá ngắn → app **dừng ngay** thay vì chạy rồi lỗi bất ngờ.

## Test
- Unit test đặt cạnh code: `*.spec.ts` (`npm test`).
- E2E trong `apps/api/test/*.e2e-spec.ts` (`npm run test:e2e`): dựng app thật + DB thật `jobnph_test`; `global-setup.ts` xóa schema và chạy lại mọi migration trước mỗi lần chạy.

## Câu hỏi thầy có thể hỏi
- *Guard, Pipe, Interceptor, Filter khác nhau thế nào?* → Guard quyết định **có được vào không**; Pipe **kiểm tra/biến đổi dữ liệu vào**; Interceptor bọc trước/sau handler (log, đổi response); Filter **xử lý lỗi**.
- *Vì sao không để logic trong controller?* → Service tái sử dụng được (controller khác, cron, test unit) và dễ test.

## Bài tập nhỏ
Thêm route `GET /api/v1/health/time` trả giờ server. Gọi thử trong Swagger.
