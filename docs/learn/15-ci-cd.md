# 15 — CI/CD: merge là web tự cập nhật

## CI và CD là gì?
- **CI (Continuous Integration)** — mỗi lần đẩy code, máy tự chạy lint, kiểm tra kiểu và toàn bộ test. Code đỏ thì không được merge.
- **CD (Continuous Delivery/Deployment)** — code đã xanh thì máy tự đóng gói và đưa lên server, không ai phải SSH vào gõ lệnh.

JobNPH có 3 workflow trong `.github/workflows/`:

| Workflow | Khi nào chạy | Làm gì |
|---|---|---|
| `api-ci.yml` | PR / push có đổi `apps/api` | lint, tsc, unit, e2e + coverage |
| `web-ci.yml` | PR / push có đổi `apps/web` hoặc `apps/api` | lint, tsc, unit, build, contract test, Playwright E2E |
| `deploy.yml` | PR vào `main` (chạy thử) · push `main` (deploy thật) | xem sơ đồ dưới |

## Đường đi của `deploy.yml`

```mermaid
flowchart LR
  T[api-tests + web-tests<br/>gọi lại 2 workflow CI] --> B[build ARM64<br/>đẩy GHCR]
  B --> S[smoke<br/>dựng cả cụm trên runner]
  S --> D[deploy<br/>SSH vào VM]
  D --> V[verify<br/>curl + Playwright web thật]
  T & B & S & D & V --> R[report<br/>bình luận lên commit]
```

1. **Cổng kiểm tra.** `deploy.yml` gọi lại `api-ci.yml` và `web-ci.yml` (`on: workflow_call`), nên không phải chép lại test. Có test đỏ thì không build.
2. **Build ARM64 trên runner ARM thật** (`ubuntu-24.04-arm`, miễn phí với repo công khai).
   - VM Oracle là ARM (aarch64). Build trên máy x86 phải giả lập bằng QEMU, chậm gấp nhiều lần và đôi khi lỗi khi biên dịch thư viện native như bcrypt.
   - Image được đẩy lên **GHCR** (GitHub Container Registry) với tag là mã commit, nên biết chính xác bản nào đang chạy.
3. **Smoke: chạy thử y như trên VM.** `infra/scripts/test/deploy-local.sh` chạy chính `deploy.sh` vào một thư mục tạm, rồi kiểm tra 8 nhóm:
   - health, trang React, Swagger;
   - Socket.IO polling và nâng cấp WebSocket (mã 101);
   - dữ liệu demo đã seed;
   - **deploy lần 2 không phá dữ liệu** (`.env` y hệt, số user y hệt, không seed lại);
   - admin **không** đăng nhập được bằng `Demo@123`;
   - log không chứa bí mật;
   - chế độ HTTPS bằng chứng chỉ tự ký: chuyển hướng 301, www → tên miền gốc, HSTS, HTTP/2, WebSocket qua HTTPS.
4. **Deploy.** SSH vào VM, chép thư mục `infra/`, chạy `deploy.sh`. Bí mật (`SMTP_PASS`, token GHCR) được **đưa qua stdin**: không nằm trên dòng lệnh (lệnh `ps` sẽ thấy) và không ghi ra đĩa.
5. **Verify.** Từ bên ngoài: health qua HTTPS (chứng chỉ thật, không dùng `-k`), HTTP → HTTPS, www → gốc, rồi chạy Playwright `e2e-prod/smoke.spec.ts` trên https://jobnph.click.
6. **Report.** Ghi bảng kết quả + phần cuối log thành **bình luận trên commit**. Xem được ngay trên GitHub, không cần mở trang Actions.

## Những chỗ dễ sai mà workflow đã xử lý
- **Không bao giờ 2 lần deploy chồng nhau:** `concurrency: deploy-production` với `cancel-in-progress: false`. Lần sau xếp hàng chờ, không hủy lần đang chạy giữa chừng (hủy giữa lúc migration là rất nguy hiểm).
- **CI gọi lại tự hủy lẫn nhau:** `api-ci.yml` có `concurrency` theo nhánh và `cancel-in-progress: true`. Khi `deploy.yml` gọi lại nó trên `main`, group trùng với lần `api-ci` chạy riêng, hai bên hủy nhau. Sửa bằng cách thêm `${{ github.workflow }}` vào tên group.
- **PR không đẩy image:** với PR, image chỉ được lưu thành artifact cho job smoke. `deploy.sh` có `PULL_POLICY=missing` để dùng image có sẵn trên runner thay vì kéo từ GHCR.
- **Bí mật trong báo cáo:** log được tạo bằng `tee` không được GitHub tự che. Job report che `SMTP_PASS` lần nữa trước khi đăng bình luận công khai.

## Câu hỏi thầy có thể hỏi
- *Nếu deploy hỏng giữa chừng thì web có sập không?* → Migration chạy **trước** khi thay API. Migration lỗi thì `deploy.sh` dừng, bản cũ vẫn chạy. API mới không "healthy" thì `up --wait` báo lỗi, job đỏ, bình luận kèm log để sửa.
- *Quay về bản cũ thế nào?* → Mỗi bản có image riêng theo mã commit trên GHCR. Revert commit trên `main` thì workflow deploy lại bản trước.
- *Secrets để ở đâu?* → Khóa SSH và mật khẩu Gmail nằm trong GitHub Secrets. Mật khẩu DB, JWT secret, mật khẩu admin được sinh ngẫu nhiên **trên VM** và không bao giờ rời VM.

## Bài tập nhỏ
Đọc bình luận báo cáo trên commit merge gần nhất. Tìm xem lần đó job `smoke` mất bao lâu và image API nặng bao nhiêu.
