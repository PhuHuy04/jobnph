# 05 — Tin tuyển dụng: vòng đời, duyệt tin, tìm kiếm

Code chính: `apps/api/src/modules/jobs/` — `job-status.machine.ts`, `jobs.service.ts`, `jobs-search.service.ts`, `jobs.cron.ts`; migration `1732770600000-Jobs.ts`.

## 1. Vòng đời một tin — "máy trạng thái"

```mermaid
stateDiagram-v2
  [*] --> DRAFT: NTD tạo
  DRAFT --> PENDING: NTD gửi duyệt
  REJECTED --> PENDING: NTD sửa & gửi lại
  PENDING --> PUBLISHED: Admin duyệt
  PENDING --> REJECTED: Admin từ chối (có lý do)
  PUBLISHED --> CLOSED: NTD đóng
  PUBLISHED --> EXPIRED: Cron — quá hạn nộp
  PUBLISHED --> PENDING: NTD sửa tiêu đề/mô tả/lương
  CLOSED --> [*]
  EXPIRED --> [*]
```

Toàn bộ bước chuyển hợp lệ nằm trong **một bảng** `TRANSITIONS` (`job-status.machine.ts`), kèm *ai* được làm. Mọi chỗ đổi trạng thái đều gọi `assertJobTransition(from, to, actor)` → không thể có bước chuyển "lạ" (vd NTD tự đăng tin không qua duyệt). Bảng này được unit test riêng (`job-status.machine.spec.ts`).

### Luật nghiệp vụ đi kèm
| Luật | Ở đâu |
|---|---|
| Chỉ công ty **VERIFIED** mới gửi duyệt được | `JobsService.submit` |
| Hạn nộp: từ **ngày mai** đến tối đa **90 ngày** (giờ VN) | `assertDueDate` |
| Có lương thì `min ≤ max`, không thì phải tick "Thỏa thuận" | DTO + `validate` + **CHECK trong DB** |
| Tin đang đăng mà sửa tiêu đề/mô tả/lương → **duyệt lại** | `IMPORTANT_FIELDS` trong `update` |
| Chỉ xóa được tin **nháp** | `remove` |
| Nhân bản → nháp mới, hạn nộp để trống (bắt nhập lại) | `duplicate` |
| Lượt xem: mỗi người chỉ tính 1 lần / 30 phút | `shouldCountView` |
| NTD công ty khác xem tin → **404** (không lộ tin tồn tại) | `getOwnedJob` |
| Admin duyệt: **khóa dòng** (`SELECT … FOR UPDATE`) để 2 admin bấm cùng lúc không duyệt 2 lần | `review` |

Vì sao kiểm tra lương **cả ở DTO lẫn DB**? DTO báo lỗi đẹp cho người dùng; CHECK trong DB là lưới an toàn cuối cùng — kể cả có ai sửa thẳng DB hay code có bug cũng không lưu được dữ liệu sai.

## 2. Múi giờ — lỗi rất dễ gặp
Server chạy giờ **UTC**. 00:30 sáng ngày 29 ở Việt Nam = 17:30 ngày 28 theo UTC. Nếu so sánh bằng `new Date()` thì tin "hạn hôm nay" sẽ bị coi là… hôm qua.

JobNPH dùng `vnToday()` (`src/common/utils/vn-date.ts`) cho **mọi** so sánh ngày. Ngoài ra node-pg mặc định đổi cột `date` thành `Date` lúc 00:00 giờ máy chủ → dễ lệch một ngày; `src/config/pg-types.ts` giữ nguyên chuỗi `'YYYY-MM-DD'`.

Cron `expireJobs` chạy đầu mỗi giờ theo giờ VN: `UPDATE jobs SET status='EXPIRED' WHERE status='PUBLISHED' AND due_date < hôm_nay_VN`.

## 3. Tìm kiếm không dấu

### Cột sinh tự động `search_vector`
```sql
search_vector tsvector GENERATED ALWAYS AS (
  setweight(to_tsvector('simple', immutable_unaccent(title)), 'A') ||
  setweight(to_tsvector('simple', immutable_unaccent(bỏ_thẻ_HTML(description))), 'B')
) STORED
```
- `immutable_unaccent` bỏ dấu → "Kế toán" thành các từ `ke`, `toan`.
- Trọng số **A** cho tiêu đề, **B** cho mô tả → khớp tiêu đề xếp trên khớp mô tả (`ts_rank`).
- DB tự cập nhật cột này mỗi khi sửa tiêu đề/mô tả.

### Hai cách khớp kết hợp
1. **Full-text**: `search_vector @@ plainto_tsquery('simple', unaccent('ke toan'))` — khớp từ trọn vẹn, ở tiêu đề hoặc mô tả.
2. **Trigram**: `unaccent(lower(title)) LIKE '%node%'` — khớp **một phần** từ ("node" trong "NodeJS").

Từ khóa được chuẩn hóa trước (`normalizeKeyword`): bỏ khoảng trắng thừa; rỗng thì không lọc.

### Các điều kiện luôn có
`status = 'PUBLISHED'` · `due_date >= hôm nay (VN)` · công ty `VERIFIED` · chưa xóa. Lọc thêm: ngành (gồm cả ngành con), tỉnh, lương tối thiểu (loại tin "thỏa thuận"), kinh nghiệm, cấp bậc, hình thức, công ty. Sắp xếp: mới nhất / lương cao / độ liên quan (khi có từ khóa).

## 4. Index có tác dụng thế nào? — số đo thật
Đo trên **200.000 tin** ở máy dev bằng `EXPLAIN ANALYZE`:

| Truy vấn | Không index | Có index | Nhanh hơn |
|---|---|---|---|
| Full-text hiếm gặp: `search_vector @@ 'bao cao 123456'` | 60,4 ms (Parallel Seq Scan — đọc cả bảng) | **2,3 ms** (Bitmap Index Scan `idx_jobs_search`) | ~26 lần |
| Full-text + `ORDER BY published_at DESC LIMIT 20` | 40,8 ms | **0,09 ms** (Index Scan `idx_jobs_published_at`, dừng ngay khi đủ 20 dòng) | ~450 lần |
| Trigram `LIKE '%node%'` | 11,3 ms | 7,6 ms | ~1,5 lần (từ khóa phổ biến — 1/6 số tin khớp) |

Rút ra:
- Index giúp nhiều nhất khi điều kiện **chọn lọc** (ít dòng khớp) hoặc khi có `ORDER BY … LIMIT` khớp với index.
- Với từ khóa rất phổ biến, PostgreSQL có thể tự chọn quét tuần tự vì rẻ hơn — đó là **query planner** tự quyết dựa trên thống kê (`ANALYZE`).

Tự đo lại:
```sql
EXPLAIN ANALYZE
SELECT id, title FROM jobs
WHERE search_vector @@ plainto_tsquery('simple', immutable_unaccent('ke toan'))
ORDER BY published_at DESC LIMIT 20;
```

### Danh sách index của bảng `jobs`
| Index | Phục vụ |
|---|---|
| `idx_jobs_search` (GIN) | Full-text |
| `idx_jobs_title_trgm` (GIN trigram) | `LIKE '%…%'` không dấu |
| `idx_jobs_status_due` (partial, `deleted_at IS NULL`) | Lọc tin đang mở |
| `idx_jobs_published_at` | Sắp xếp mới nhất |
| `idx_jobs_category`, `idx_jobs_company_status`, `idx_jobs_salary_max` | Lọc ngành / công ty / lương |
| `idx_job_locations_province` | Lọc theo tỉnh |

## Thống kê dashboard theo ngày giờ VN (Lớp 2) — `src/modules/stats/`
Biểu đồ "hồ sơ theo ngày" có 2 cái bẫy:
1. **Lệch múi giờ.** Server chạy giờ UTC. Hồ sơ nộp lúc 23:30 ngày 27/11 ở Việt Nam là 16:30 ngày 27/11 UTC, còn nộp lúc 00:30 ngày 28/11 ở VN lại là 17:30 ngày **27/11** UTC. Vì vậy phải đổi sang ngày VN: `(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date`.
2. **Ngày trống.** `GROUP BY` chỉ trả về ngày CÓ dữ liệu, nên biểu đồ bị "nhảy cóc". Cách sửa: dùng `generate_series(hôm_nay - 29, hôm_nay, '1 day')` sinh đủ 30 ngày, rồi `LEFT JOIN` với số đếm; ngày không có thì `coalesce(n, 0)`.

Test `stats.e2e-spec.ts` đặt `created_at` bằng SQL, rồi kiểm tra 23:30 giờ VN được tính đúng ngày VN, ngày trống bằng 0, và mảng luôn đủ 7/30/90 phần tử.
"Top ngành" gộp ngành con vào ngành cha bằng `coalesce(c.parent_id, c.id)` (cây 2 cấp).

## Câu hỏi thầy có thể hỏi
- *Sao không dùng Elasticsearch?* → Với quy mô này PostgreSQL full-text + trigram đủ nhanh (vài ms trên 200k tin), bớt một hệ thống phải vận hành.
- *Index có nhược điểm gì?* → Tốn dung lượng và làm chậm INSERT/UPDATE (DB phải cập nhật cả index). Chỉ đánh index cho cột thật sự hay lọc/sắp xếp.
- *Sao sửa tiêu đề lại phải duyệt lại?* → Tránh lách duyệt: đăng tin hợp lệ rồi sửa thành nội dung lừa đảo.

## Bài tập nhỏ
Thêm bộ lọc `qualification` (trình độ) vào `JobSearchDto` và `JobsSearchService.search`, viết thêm 1 test trong `jobs-search.e2e-spec.ts`.
