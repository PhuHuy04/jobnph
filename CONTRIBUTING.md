# Quy trình phát triển

Tài liệu này mô tả cách JobNPH được cập nhật: từ lúc sửa code đến lúc lên production.
Mọi thay đổi đều đi qua Pull Request, CI và người duyệt. Không ai đẩy thẳng lên `main`.

## Tổng quan

```
nhánh mới → commit → Pull Request → CI xanh → duyệt & merge → staging (tự động) → duyệt deploy → production
```

| Bước | Ai làm | Ghi chú |
|---|---|---|
| Tạo nhánh, commit, mở PR | Người sửa code | Nhánh tách từ `main` mới nhất |
| CI (lint, kiểm tra kiểu, test, E2E, chạy thử cả cụm) | GitHub Actions | Phải xanh mới merge được |
| Đọc và merge PR | Chủ dự án | `main` được bảo vệ: không push thẳng, không force-push |
| Duyệt deploy | Chủ dự án | Môi trường `production` cần người duyệt trước khi chạy |

## 1. Nhánh

Tách từ `main`, đặt tên theo loại việc:

| Tiền tố | Dùng khi | Ví dụ |
|---|---|---|
| `feat/` | Tính năng mới | `feat/job-alerts` |
| `fix/` | Sửa lỗi | `fix/refresh-token-race` |
| `docs/` | Chỉ sửa tài liệu | `docs/deploy-guide` |
| `ci/` | Sửa workflow GitHub Actions | `ci/cache-playwright` |
| `chore/` | Cấu hình, phụ thuộc, việc lặt vặt | `chore/bump-nestjs` |

## 2. Commit

Theo chuẩn [Conventional Commits](https://www.conventionalcommits.org/), viết bằng tiếng Anh:

```
<type>(<scope>): <mô tả ngắn, thể mệnh lệnh, không chấm cuối>

<phần thân: vì sao thay đổi, ảnh hưởng gì — tùy chọn>
```

- **type:** `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `ci`, `chore`
- **scope:** `api`, `web`, `infra`, `deploy`, `ci` — bỏ trống nếu ảnh hưởng nhiều phần
- Dòng đầu tối đa khoảng 72 ký tự. Mỗi commit làm một việc trọn vẹn.
- Thay đổi phá vỡ tương thích: thêm `!` sau type (`feat(api)!: …`) và ghi `BREAKING CHANGE:` trong phần thân.

Ví dụ:

```
fix(api): return 409 on concurrent refresh instead of clearing the cookie

Two tabs refreshing at the same time made the second request revoke the
whole token family and log the user out.
```

## 3. Kiểm tra trước khi mở PR

```bash
# API
npm run lint -w apps/api
npm test -w apps/api && npm run test:e2e -w apps/api

# Web
npm run lint -w apps/web
npm run typecheck -w apps/web
npm test -w apps/web
```

Sửa lỗi thì viết test tái hiện lỗi trước, thấy test đỏ rồi mới sửa.

## 4. Pull Request

- Tiêu đề rõ ràng, nội dung theo mẫu có sẵn (tóm tắt, cách kiểm tra, việc cần làm khi triển khai).
- PR nhỏ, một chủ đề. Thay đổi lớn thì tách thành nhiều PR.
- Không gộp code chưa qua CI. Không đưa bí mật (mật khẩu, khóa, token) vào code — dùng GitHub Secrets hoặc file `.env` trên máy chủ.

## 4b. Giao diện dùng chung

Cùng một loại phần tử thì dùng cùng một thành phần, không tự làm kiểu riêng. Test `src/ui-conventions.test.ts`
quét mã nguồn và báo lỗi nếu vi phạm các mục có đánh dấu ✓.

| Cần | Dùng | |
|---|---|---|
| Phân trang danh sách | `Pagination` (`components/ui/pagination`) | ✓ |
| Nút mũi tên trước/sau, nút chỉ có biểu tượng | `PrevButton`, `NextButton`, `IconButton` (`components/ui/icon-button`) | ✓ |
| Nhãn (trạng thái, địa điểm, HOT/GẤP…) | `Badge` (soft / solid) — nhãn tin: `JobBadgeTag` | ✓ |
| Tiêu đề mục nội dung (vạch cam) | `SectionTitle`; đầu khối trang chủ: `SectionHeader` | ✓ |
| Định dạng số | `formatNumber` (`lib/format`); tiền: `formatSalary`; tỉnh trên thẻ: `shortProvince` | ✓ |
| Khung nội dung | `Card` (có `as="section"`…) | |
| Chip lọc chọn một | `ChipGroup`; tab lọc trạng thái: `FilterTabs` | |
| Thẻ tin / thẻ công ty | `JobCard`, `JobTile` (cùng bộ phận), `CompanyCard` | |
| Trống / lỗi / đang tải | `EmptyState`, `ErrorState`, `Skeleton` | |

## 5. Triển khai

- Merge vào `main` → workflow **Deploy** chạy lại toàn bộ test, build image ARM64, chạy thử cả cụm,
  rồi **tự deploy lên staging** (`staging.jobnph.click`, cần mật khẩu xem trang) và kiểm tra web thật ở đó.
  Staging đạt mới tới bước **chờ duyệt** ở môi trường `production`. Staging lỗi → production không bị đụng tới.
  Trước khi bấm duyệt production, có thể mở staging để tự xem bản mới.
- Sau deploy, workflow tự kiểm tra web thật (curl + Playwright) và ghi kết quả lên commit.
- PR chỉ sửa tài liệu (`docs/**`, `*.md`) không kích hoạt deploy.
- Deploy **không gián đoạn**: container mới chạy song song, khỏe rồi mới tắt container cũ; bản mới không
  khỏe thì bản cũ vẫn phục vụ. Bản mới có lỗi → **Actions → Rollback** (chi tiết: [docs/van-hanh.md](docs/van-hanh.md)).
- **Migration phải tương thích ngược** (chỉ thêm cột/bảng; xóa hay đổi tên thì chia 2 PR: PR 1 ngừng dùng,
  PR 2 mới xóa). Lý do: lúc deploy, API cũ vẫn chạy vài giây trên CSDL đã migrate, và rollback không hoàn tác
  migration. PR nào phá vỡ điều này phải ghi rõ trong "Deployment notes".

## 6. Phiên bản và phát hành

Theo [Semantic Versioning](https://semver.org/): `vMAJOR.MINOR.PATCH`.

| Tăng | Khi |
|---|---|
| MAJOR | Thay đổi phá vỡ tương thích (API, dữ liệu) |
| MINOR | Thêm tính năng, tương thích ngược |
| PATCH | Sửa lỗi |

Mỗi bản phát hành:
1. Chuyển các mục trong `## [Unreleased]` của [CHANGELOG.md](CHANGELOG.md) sang mục phiên bản mới (qua PR).
2. Tạo GitHub Release với tag `vX.Y.Z` trỏ vào `main`, dán phần changelog tương ứng làm ghi chú phát hành.
