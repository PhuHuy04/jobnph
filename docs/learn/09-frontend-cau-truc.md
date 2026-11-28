# 09 — Cấu trúc frontend (React + Vite)

Code: `apps/web/`. Chạy: `npm run dev -w apps/web` → http://localhost:5173 (API phải chạy ở cổng 3000).

## 1. Phần này để làm gì?
Biến API của backend thành giao diện cho 3 vai trò: khách, ứng viên, nhà tuyển dụng, admin. Frontend **không chứa luật nghiệp vụ "thật"**: mọi kiểm tra quyền, trạng thái, dữ liệu đều do backend quyết định. FE chỉ lặp lại luật để **báo lỗi sớm** và **ẩn nút không hợp lệ** cho dễ dùng.

## 2. Sơ đồ

```mermaid
flowchart TB
  main[main.tsx] --> P[Providers<br/>QueryClient + Toaster]
  P --> B[AuthBootstrap<br/>khôi phục phiên]
  B --> R[RouterProvider]
  R --> PL[PublicLayout<br/>header + footer]
  R --> G1[ProtectedRoute CANDIDATE] --> DL1[DashboardLayout]
  R --> G2[ProtectedRoute EMPLOYER] --> DL2[DashboardLayout]
  R --> G3[ProtectedRoute ADMIN] --> DL3[DashboardLayout]
  PL & DL1 & DL2 & DL3 --> pages[features/*/…-page.tsx<br/>nạp lazy]
  pages --> hooks[TanStack Query hooks] --> ep[api/endpoints/*] --> ax[api/client.ts axios] --> API[(NestJS /api/v1)]
```

## 3. Thư mục — mỗi thứ một chỗ

| Thư mục | Chứa gì | Ví dụ |
|---|---|---|
| `src/app/` | Khung app: router, bảo vệ route, khôi phục phiên | `router.tsx`, `protected-route.tsx` |
| `src/api/` | Mọi thứ nói chuyện với backend | `client.ts`, `schemas/*`, `endpoints/*`, `query-keys.ts` |
| `src/stores/` | Trạng thái toàn cục (chỉ đăng nhập) | `auth-store.ts` |
| `src/lib/` | Hàm thuần, test dễ, không phụ thuộc React | `format.ts`, `vn-date.ts`, `job-filters.ts`, `application-status.ts` |
| `src/components/ui/` | Component giao diện chung, kiểu shadcn | `button.tsx`, `dialog.tsx`, `pagination.tsx` |
| `src/components/shared/` | Component nghiệp vụ dùng nhiều nơi | `job-card.tsx`, `location-select.tsx` |
| `src/features/<khu>/` | Trang theo vai trò | `candidate/cvs-page.tsx`, `employer/job-form.tsx` |
| `test/`, `contract/`, `e2e/` | 3 tầng test | xem `13-test.md` |

**Quy ước:** trang chỉ ghép component và gọi hook; logic tính toán để ở `lib/` để test không cần trình duyệt.

## 4. Đi qua code chính

### Router và lazy load — `src/app/router.tsx`
- `createBrowserRouter` (React Router 8). Mỗi trang nạp bằng `lazy` → Vite tách thành file JS riêng, lần đầu mở web tải ít hơn.
- Các đường dẫn **backend gắn vào thông báo / email** được giữ nguyên và có test riêng (`router.test.tsx`) chứng minh chúng khớp route thật:
  `/ung-vien/viec-da-ung-tuyen/:id`, `/nha-tuyen-dung/ho-so/:id`, `/nha-tuyen-dung/cong-ty`, `/nha-tuyen-dung/tin-tuyen-dung/:id`, `/xac-minh-email`, `/dat-lai-mat-khau`.

### Bảo vệ route — `src/app/protected-route.tsx`
- Chưa đăng nhập → chuyển tới `/dang-nhap?redirect=<trang đang mở>`.
- Sai vai trò → trang "Bạn không có quyền truy cập trang này".
- Đây chỉ là lớp **trải nghiệm**; bảo mật thật là `JwtAuthGuard` + `RolesGuard` + kiểm tra sở hữu ở backend.

### Chống open redirect — `src/lib/safe-redirect.ts`
`?redirect=//trang-gia-mao.com` → trình duyệt hiểu là `https://trang-gia-mao.com`. `safeRedirect` chỉ nhận đường dẫn nội bộ (bắt đầu bằng 1 dấu `/`, không có `\`).

### Proxy của Vite — `vite.config.ts`
`/api` và `/uploads` được Vite chuyển tiếp sang NestJS. Trình duyệt thấy FE và API **cùng origin**, nên cookie `refresh_token` (path `/api/v1/auth`) chạy y như production sau Nginx, không cần cấu hình CORS phức tạp.

### Giao diện riêng của JobNPH — `src/index.css`
Tailwind v4 `@theme` khai báo 2 dải màu `brand` (xanh dương đậm) và `accent` (cam). Logo tự vẽ bằng SVG (`components/layout/logo.tsx`). Footer ghi "Dự án học tập, lấy cảm hứng từ TopCV". Không dùng tên/logo/màu TopCV.

### Component kiểu shadcn tự viết
Registry shadcn bị chặn ở môi trường làm bài, nên các component trong `components/ui/` được viết tay theo đúng cách shadcn làm: Radix (Dialog, DropdownMenu) + Tailwind + `class-variance-authority` cho các biến thể nút. Ưu điểm: code nằm trong repo, đọc và sửa được hết.

## 5. Ba trạng thái của mọi danh sách
`components/ui/states.tsx`: `LoadingState` (khung xương), `EmptyState`, `ErrorState` (có nút "Thử lại"). Mọi trang danh sách đều có cả 3 (spec §10).

## Câu hỏi thầy có thể hỏi
- *Sao không dùng Next.js?* → Đề yêu cầu NestJS riêng; SPA + Nginx đơn giản, deploy file tĩnh.
- *Ẩn nút ở FE thì có an toàn không?* → Không, đó chỉ là UX. Gọi API trực tiếp vẫn bị backend chặn (403/409). Test e2e backend chứng minh điều đó.
- *Lazy load để làm gì?* → Tách bundle: khách xem trang chủ không phải tải code khu admin.

## Bài tập nhỏ
1. Thêm route `/gioi-thieu` (trang tĩnh) vào `PublicLayout` trong `router.tsx`, có link ở footer.
2. Đổi màu `--color-accent-500` trong `index.css` rồi xem toàn bộ nút cam đổi theo.
