# 17 — Bộ câu hỏi bảo vệ (tổng hợp từ tài liệu 00–16)

Mỗi câu kèm gợi ý trả lời ngắn. Muốn hiểu sâu thì mở tài liệu ghi ở đầu mỗi nhóm.
Cách luyện: che phần sau dấu →, tự trả lời thành tiếng, rồi so lại.

## Câu hỏi tổng quát thường gặp khi bảo vệ

- *Dự án của em khác một bản sao giao diện TopCV ở chỗ nào?* → Có nghiệp vụ thật: máy trạng thái tin và hồ sơ, transaction có khóa dòng, phân quyền 3 vai trò, realtime chỉ đẩy sau khi commit, tìm kiếm không dấu trên dữ liệu lớn. Có test ở mọi tầng, và chạy thật trên internet với HTTPS + CI/CD.
- *Phần nào khó nhất?* → Gợi ý chọn 1: refresh token xoay vòng + phát hiện dùng lại (03), ứng tuyển đồng thời (06), realtime sau commit (08), hoặc deploy lần đầu trên VM trống (16). Kể theo thứ tự: vấn đề → cách tìm ra → cách sửa → test chứng minh.
- *Làm sao em chắc code chạy đúng?* → Test chạy với DB thật, E2E trên trình duyệt thật. Mỗi lần deploy, CI dựng lại cả cụm production để chạy thử rồi mới đưa lên VM, sau đó Playwright kiểm tra lại web thật (13, 15).
- *Nếu có 10 lần người dùng thì em sửa gì trước?* → Đo trước (`EXPLAIN ANALYZE`, log chậm), rồi mới tính: thêm index, cache danh mục, tách Postgres ra máy riêng, chạy nhiều API phía sau Nginx (lúc đó cần Redis adapter cho Socket.IO).

## 00 — Tổng quan JobNPH — `00-tong-quan`

- *Vì sao tách FE và BE thành 2 app?* → Mỗi bên deploy, scale, test độc lập; backend phục vụ được nhiều client (web, mobile sau này).
- *Vì sao để Postgres không mở cổng ra ngoài?* → Giảm bề mặt tấn công; chỉ API mới cần nói chuyện với DB.

## 01 — Database, migration và index — `01-database-va-index`

- *Khóa ngoại có làm chậm không?* → Có tốn chút khi ghi, nhưng đổi lại DB tự bảo vệ tính toàn vẹn. Cột khóa ngoại hay dùng để JOIN thì đánh index.
- *Xóa mềm thì UNIQUE xử lý sao?* → Dùng *partial unique index* `... WHERE deleted_at IS NULL` (gặp ở bảng CV).

## 02 — Cấu trúc NestJS trong JobNPH — `02-nestjs-cau-truc`

- *Guard, Pipe, Interceptor, Filter khác nhau thế nào?* → Guard quyết định **có được vào không**; Pipe **kiểm tra/biến đổi dữ liệu vào**; Interceptor bọc trước/sau handler (log, đổi response); Filter **xử lý lỗi**.
- *Vì sao không để logic trong controller?* → Service tái sử dụng được (controller khác, cron, test unit) và dễ test.

## 03 — Xác thực: JWT, refresh token xoay vòng, xác minh email — `03-xac-thuc-jwt-refresh`

- *Sao không lưu access token trong localStorage?* → localStorage đọc được bằng JS → XSS lấy được. Để trong bộ nhớ, mất khi F5 thì gọi `/auth/refresh` lấy lại.
- *Cookie có bị CSRF không?* → Cookie chỉ gửi tới `/api/v1/auth`, `SameSite=Lax` chặn gửi từ trang khác qua POST; và API nghiệp vụ dùng header Bearer (trình duyệt không tự gắn).
- *Hai tab cùng làm mới thì sao?* → Backend có "reuse interval" 20 giây: tab chậm hơn gửi token vừa xoay vẫn được cấp token mới cùng family; trong mỗi tab, FE gộp các lần làm mới thành 1 (single-flight). E2E kiểm 10/10 lần.
- *JWT bị lộ secret thì sao?* → Đổi `JWT_ACCESS_SECRET` → mọi access token cũ vô hiệu ngay.

## 04 — Phân quyền — `04-phan-quyen`

- *Vì sao để guard toàn cục thay vì gắn từng controller?* → "Mặc định đóng" (deny by default): an toàn hơn khi dự án lớn dần.
- *Kiểm tra quyền ở frontend là đủ chưa?* → Không. FE chỉ ẩn nút cho đẹp; ai cũng gọi thẳng API được, nên backend luôn phải kiểm tra.

## 05 — Tin tuyển dụng: vòng đời, duyệt tin, tìm kiếm — `05-tin-tuyen-dung-va-tim-kiem`

- *Sao không dùng Elasticsearch?* → Với quy mô này PostgreSQL full-text + trigram đủ nhanh (vài ms trên 200k tin), bớt một hệ thống phải vận hành.
- *Index có nhược điểm gì?* → Tốn dung lượng và làm chậm INSERT/UPDATE (DB phải cập nhật cả index). Chỉ đánh index cho cột thật sự hay lọc/sắp xếp.
- *Sao sửa tiêu đề lại phải duyệt lại?* → Tránh lách duyệt: đăng tin hợp lệ rồi sửa thành nội dung lừa đảo.

## 06 — Ứng tuyển: vòng đời hồ sơ, transaction, chống nộp trùng — `06-ung-tuyen-va-transaction`

- *Sao không xóa hồ sơ khi ứng viên rút?* → Giữ lịch sử; NTD vẫn biết ứng viên đã từng nộp.
- *Transaction có làm chậm không?* → Có giữ khóa trong thời gian ngắn; vì vậy trong transaction chỉ làm việc với DB, không gửi email (gửi email sau khi commit).
- *Isolation level là gì?* → PostgreSQL mặc định `READ COMMITTED`; JobNPH dùng thêm khóa dòng (`FOR UPDATE`) và ràng buộc UNIQUE thay vì nâng isolation lên `SERIALIZABLE`.

## 07 — Upload file (avatar, logo, CV) — `07-upload-file`

- *Sao không lưu file vào database?* → File lớn làm DB phình, backup chậm. DB chỉ lưu "key", file nằm trên ổ đĩa (sau này đổi sang S3/Object Storage chỉ cần sửa `StorageService`).
- *Server có nhiều máy thì sao?* → Ổ đĩa local không dùng chung được; khi đó chuyển sang Object Storage (Oracle có 20 GB miễn phí).

## 08 — Thông báo realtime (Socket.IO) — `08-realtime-thong-bao`

- *Vì sao không gửi socket ngay trong service, mà phải dùng subscriber?* → Vì service đang ở giữa transaction, chưa biết transaction có thành công không. Subscriber nghe được sự kiện commit và rollback.
- *Chạy 2 server API thì sao?* → Socket nối vào server A, còn thông báo có thể sinh ở server B. Lúc đó cần Redis adapter để các server chuyển tin cho nhau. Đồ án chạy 1 instance trên 1 VM nên chưa cần (đã ghi trong plan).
- *Access token hết hạn khi socket đang mở thì sao?* → Kết nối đã xác thực lúc bắt tay vẫn giữ. Bảo mật vẫn đảm bảo vì mọi trường hợp "cắt quyền" (khóa tài khoản, đổi mật khẩu) đều chủ động ngắt socket. Lần kết nối lại sau đó phải dùng token mới.
- *Mất mạng 5 phút thì có mất thông báo không?* → Không mất: thông báo nằm trong DB. Khi kết nối lại, server gửi `ready` và FE làm mới số chưa đọc cùng danh sách thông báo.

## 09 — Cấu trúc frontend (React + Vite) — `09-frontend-cau-truc`

- *Sao không dùng Next.js?* → Đề yêu cầu NestJS riêng; SPA + Nginx đơn giản, deploy file tĩnh.
- *Ẩn nút ở FE thì có an toàn không?* → Không, đó chỉ là UX. Gọi API trực tiếp vẫn bị backend chặn (403/409). Test e2e backend chứng minh điều đó.
- *Lazy load để làm gì?* → Tách bundle: khách xem trang chủ không phải tải code khu admin.

## 10 — Dữ liệu ở frontend: TanStack Query, Zustand, axios — `10-tanstack-query-zustand`

- *Sao không dùng Redux?* → Server state đã có TanStack Query; phần còn lại (đăng nhập) quá nhỏ cho Redux.
- *Dữ liệu cũ sau khi NTD đổi trạng thái hồ sơ thì sao?* → Mutation `onSuccess` invalidate khóa liên quan → tự tải lại.
- *Kiểu TS có tin được không khi backend đổi?* → Kiểu suy từ Zod schema, mà schema được contract test kiểm với API thật trên CI.

## 11 — Form và validation (React Hook Form + Zod) — `11-form-va-validation`

- *Đã validate ở FE thì bỏ ở BE được không?* → Không. FE chạy trên máy người dùng, sửa được bằng DevTools.
- *Hai nơi cùng luật, sửa 1 nơi quên nơi kia thì sao?* → Bảng luật trên ghi rõ nguồn; luật trạng thái (nút nào được bấm) có test **import thẳng hàm của backend** để so (`application-status.contract.test.ts`).

## 12 — Tạo CV online và xuất PDF — `12-cv-builder`

- *Người dùng sửa JavaScript để gửi PDF khác với JSON thì sao?* → Họ chỉ tự làm khó mình: PDF đó vẫn phải là PDF thật (kiểm magic bytes, tối đa 5 MB) và chỉ chủ CV dùng được. Đây là đánh đổi đã ghi trong plan.
- *Vì sao không dựng PDF bằng HTML + `window.print()`?* → Mỗi trình duyệt in ra một kiểu, và không lấy được file để tự động gửi lên server.
- *Xóa CV online thì hồ sơ đã nộp thế nào?* → Giống CV upload: hồ sơ giữ **bản chụp** trong `cv-snapshot/`.

## 13 — Test trong JobNPH — `13-test`

- *Sao test e2e dùng DB thật mà không mock?* → Nhiều luật nằm ngay trong DB (UNIQUE, CHECK, khóa ngoại, transaction). Mock DB thì không kiểm tra được chúng.
- *Test chạy chậm thì sao?* → Unit test chạy dưới 1 giây; e2e khoảng 30 giây — chấp nhận được vì đổi lại độ tin cậy cao.

## 14 — Docker: đóng gói JobNPH để chạy ở đâu cũng giống nhau — `14-docker`

- *Image và container khác nhau thế nào?* → Image là "khuôn" chỉ đọc; container là một lần chạy cái khuôn đó, có trạng thái riêng. Xóa container thì dữ liệu mất, trừ khi nằm trong volume.
- *Vì sao dữ liệu Postgres không mất khi deploy bản mới?* → Dữ liệu nằm trong volume `pgdata`. Deploy chỉ thay container `api` và `web`; volume giữ nguyên. Chỉ lệnh `docker compose down -v` mới xóa volume, và lệnh đó bị cấm trong `docs/VAN-HANH.md`.
- *Vì sao không cho Postgres mở cổng 5432 ra ngoài?* → Giảm bề mặt tấn công. Chỉ API cần nói chuyện với DB, và nó gọi qua mạng nội bộ Docker.

## 15 — CI/CD: merge là web tự cập nhật — `15-ci-cd`

- *Nếu deploy hỏng giữa chừng thì web có sập không?* → Migration chạy **trước** khi thay API. Migration lỗi thì `deploy.sh` dừng, bản cũ vẫn chạy. API mới không "healthy" thì `up --wait` báo lỗi, job đỏ, bình luận kèm log để sửa.
- *Quay về bản cũ thế nào?* → Mỗi bản có image riêng theo mã commit trên GHCR. Revert commit trên `main` thì workflow deploy lại bản trước.
- *Secrets để ở đâu?* → Khóa SSH và mật khẩu Gmail nằm trong GitHub Secrets. Mật khẩu DB, JWT secret, mật khẩu admin được sinh ngẫu nhiên **trên VM** và không bao giờ rời VM.

## 16 — Deploy lên Oracle Cloud + HTTPS — `16-deploy-oracle-https`

- *Một VM chạy nhiều web khác tên miền thế nào?* → Cổng vào chung (Caddy, repo `nph-server`) giữ 80/443, đọc tên miền rồi chuyển vào đúng dự án. Mỗi dự án có compose, database, mạng riêng.
- *Thêm proxy có làm mất IP thật không?* → Không: Nginx dùng `real_ip`, chỉ tin `X-Forwarded-For` từ mạng nội bộ Docker.
- *Nếu ai đó biết IP thì vào thẳng Postgres được không?* → Không. Postgres không mở cổng ra ngoài; Security List và iptables chỉ mở 22/80/443.
- *Chứng chỉ hết hạn thì sao?* → Caddy (cổng vào chung) tự gia hạn trước khi hết hạn. Nếu vẫn hỏng, job `verify` (curl không dùng `-k`) sẽ đỏ ở lần deploy kế tiếp.
- *Sao biết request tới từ HTTPS khi API chỉ nhận HTTP?* → Caddy gửi kèm `X-Forwarded-Proto: https`, Nginx chuyển tiếp. API bật `trust proxy` nên tin header này. Nhờ vậy cookie `secure` hoạt động đúng.

## Khi bị hỏi câu không biết
Nói thật: "Phần này em chưa làm/chưa tìm hiểu kỹ, nếu làm em sẽ bắt đầu từ …" rồi nêu hướng đi. Thầy đánh giá cao cách suy nghĩ hơn là đoán bừa.
