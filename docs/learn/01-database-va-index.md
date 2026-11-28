# 01 — Database, migration và index

## 1. Vì sao không dùng `synchronize: true`?
TypeORM có thể tự sửa bảng theo entity (`synchronize`). Tiện, nhưng **nguy hiểm**: đổi tên một cột trong code là TypeORM có thể *xóa cột cũ, tạo cột mới* → mất dữ liệu thật.

JobNPH dùng **migration**: mỗi thay đổi schema là một file trong `apps/api/src/database/migrations/`, có `up()` (áp dụng) và `down()` (hoàn tác), chạy theo thứ tự thời gian. Bảng `migrations` trong DB ghi lại file nào đã chạy.

```bash
npm run migration:run -w apps/api      # chạy migration mới
npm run migration:revert -w apps/api   # lùi 1 bước
```

Migration được **viết tay bằng SQL** để bạn đọc là hiểu chính xác bảng trông thế nào — không phải đoán từ code sinh tự động.

## 2. Cột chung (audit) — giữ quy ước của thầy
Mọi bảng nghiệp vụ kế thừa `BaseAuditEntity` (`src/common/entities/base-audit.entity.ts`):

| Cột | Ý nghĩa |
|---|---|
| `id` | `int GENERATED ALWAYS AS IDENTITY` — khóa chính tự tăng, không ai chèn tay được |
| `created_at`, `created_by` | Tạo lúc nào, ai tạo |
| `modified_at`, `modified_by` | Sửa lần cuối lúc nào, ai sửa |
| `deleted_at`, `deleted_by` | **Xóa mềm**: không xóa dòng, chỉ đánh dấu. `find()` của TypeORM tự bỏ qua dòng có `deleted_at` |

Vì sao xóa mềm? Hồ sơ ứng tuyển đang trỏ tới một tin; nếu xóa hẳn tin thì mất lịch sử. Xóa mềm giữ được dữ liệu để đối chiếu.

## 3. So với bản mẫu của thầy, JobNPH thêm gì?
| Bản mẫu | JobNPH |
|---|---|
| Không có khóa ngoại | Có `REFERENCES` → không thể có `ward` trỏ tới tỉnh không tồn tại |
| Không UNIQUE | Email, mã số thuế, (job, ứng viên)… đều UNIQUE |
| `status text` tự do | Giá trị cố định theo enum (`src/common/enums.ts`) + CHECK |
| Không index | Index cho mọi cột hay lọc/sắp xếp (xem phần 5) |
| Không có bảng tài khoản | Có `users`, `refresh_tokens`, `email_tokens` |

## 4. Extension PostgreSQL dùng trong dự án
- `citext` — kiểu chữ **không phân biệt hoa thường**: `A@x.com` và `a@x.com` là một email.
- `unaccent` — bỏ dấu: `unaccent('Kế toán') = 'Ke toan'`.
- `pg_trgm` — so khớp gần đúng theo cụm 3 ký tự, giúp `ILIKE '%toan%'` dùng được index.

`unaccent()` gốc là hàm *STABLE*, PostgreSQL không cho dùng trong index. Migration đầu tiên tạo `immutable_unaccent()` bọc lại thành *IMMUTABLE* để dùng được trong index và cột sinh tự động.

## 5. Index (bổ sung ở Task 8 — tìm kiếm)
*(Phần so sánh `EXPLAIN ANALYZE` trước/sau index sẽ viết khi làm bảng `jobs`.)*

## 6. Dữ liệu địa giới
`apps/api/src/database/data/provinces_wards.sql` trích nguyên từ file `topcv.sql` của thầy: 34 tỉnh/thành và 3.321 phường/xã sau sáp nhập 2025. API:
- `GET /api/v1/locations/provinces`
- `GET /api/v1/locations/provinces/:id/wards`

Hai API này trả header `Cache-Control: public, max-age=86400` → trình duyệt giữ 1 ngày, không gọi lại liên tục (dữ liệu gần như không đổi).

## Câu hỏi thầy có thể hỏi
- *Khóa ngoại có làm chậm không?* → Có tốn chút khi ghi, nhưng đổi lại DB tự bảo vệ tính toàn vẹn. Cột khóa ngoại hay dùng để JOIN thì đánh index.
- *Xóa mềm thì UNIQUE xử lý sao?* → Dùng *partial unique index* `... WHERE deleted_at IS NULL` (gặp ở bảng CV).
