# 08 — Thông báo realtime (Socket.IO)

Code chính:
- Backend: `apps/api/src/modules/realtime/` (`realtime.gateway.ts`, `notification.subscriber.ts`)
- Frontend: `apps/web/src/realtime/` (`socket.ts`, `realtime-provider.tsx`, `notification-effects.ts`)
- Test: `apps/api/test/realtime.e2e-spec.ts`, `apps/web/src/realtime/*.test.ts(x)`, `apps/web/e2e/realtime-interview-flow.spec.ts`

## 1. Phần này để làm gì?

Ở Lớp 1, cái chuông hỏi server **mỗi 60 giây** (polling). Cách đó có 2 nhược điểm:
- **Chậm.** NTD đổi trạng thái thì ứng viên phải chờ tới 1 phút mới thấy.
- **Tốn.** Người dùng có thông báo hay không thì trình duyệt vẫn gọi API liên tục.

Lớp 2 chuyển sang **đẩy (push)**. Trình duyệt giữ 1 kết nối WebSocket với server. Có thông báo mới là server gửi xuống ngay, trong khoảng vài trăm mili giây.

Thông báo **vẫn được lưu trong DB** như cũ. Người dùng offline thì lần sau mở web vẫn thấy đủ. Socket chỉ là đường "báo nhanh".

## 2. Sơ đồ: thông báo đi từ đâu tới đâu

```mermaid
sequenceDiagram
  participant NTD as Trình duyệt NTD
  participant API as NestJS
  participant DB as PostgreSQL
  participant UV as Trình duyệt ứng viên
  UV->>API: Kết nối /socket.io (auth.token = access token)
  API->>API: Kiểm tra token + user còn ACTIVE
  API-->>UV: vào phòng "user:15", gửi 'ready'
  NTD->>API: PATCH /employer/applications/9/status
  API->>DB: BEGIN
  API->>DB: UPDATE applications, INSERT lịch sử
  API->>DB: INSERT notifications (subscriber GOM lại, CHƯA gửi)
  API->>DB: COMMIT
  API-->>UV: emit 'notification' vào phòng "user:15"
  UV->>UV: làm mới cache + hiện toast "Xem"
```

## 3. Vấn đề khó nhất: chỉ đẩy SAU KHI commit

Thông báo được tạo **trong transaction** (Kế hoạch 1, tài liệu 06).

Nếu gửi qua socket ngay lúc INSERT, sẽ có kịch bản sau:
1. NTD bấm "Từ chối". Server INSERT thông báo và gửi ngay cho ứng viên.
2. Ngay sau đó, một bước khác trong transaction lỗi (ví dụ mất kết nối DB), và ROLLBACK.
3. Ứng viên đã nhận "Hồ sơ của bạn chưa phù hợp", nhưng trong DB hồ sơ **vẫn chưa bị từ chối**. Đây là "thông báo ma".

Cách giải: TypeORM có **subscriber**, tức các hàm được gọi khi có sự kiện trên entity. Mình dùng 3 sự kiện:

| Sự kiện | Làm gì |
|---|---|
| `afterInsert` (đang trong transaction) | Cất thông báo vào túi `queryRunner.data.pendingNotifications`, **chưa gửi** |
| `afterInsert` (không có transaction) | Đã lưu chắc chắn rồi, gửi ngay |
| `afterTransactionCommit` | Gửi tất cả trong túi, rồi làm rỗng túi |
| `afterTransactionRollback` | Vứt túi đi, không gửi gì |

`queryRunner` là "một kết nối DB đang chạy 1 transaction". Mỗi request có `queryRunner` riêng. Vì vậy túi của request này không lẫn với túi của request khác.

Test chứng minh (`realtime.e2e-spec.ts`): tạo thông báo trong transaction rồi `throw`, chờ 500 ms, ứng viên **không nhận** sự kiện nào và DB không có dòng nào.

## 4. Xác thực socket

- Socket không có header `Authorization` như REST. Token đi trong `auth`: `io({ auth: (cb) => cb({ token }) })`.
- `auth` là **hàm**, nên mỗi lần kết nối lại đều lấy token **mới nhất** trong store. Access token chỉ sống 15 phút.
- Server kiểm tra chữ ký JWT, rồi đọc user trong DB:
  - Sai token, hết hạn hoặc bị khóa: gửi `error` `{ message: 'Phiên đăng nhập không hợp lệ' }` rồi ngắt kết nối.
  - Hợp lệ: `socket.join('user:' + id)` rồi gửi `ready`.
- **Phòng** (room) là "nhóm socket". Một người mở 3 tab là 3 socket cùng phòng `user:15`. Server chỉ cần `to('user:15').emit(...)`, cả 3 tab đều nhận.

### Ngắt socket khi bị khóa hoặc đổi mật khẩu

`TokenService.revokeAllForUser()` là hàm được gọi khi:
- admin khóa tài khoản;
- người dùng đặt lại mật khẩu;
- phát hiện refresh token bị đánh cắp.

Hàm này thu hồi mọi phiên, rồi gọi `realtime.disconnectUser(id)` để ngắt **mọi** socket trong phòng của người đó. Có test kiểm tra: admin khóa xong, socket đang mở bị ngắt.

## 5. Phía frontend

`RealtimeProvider` bọc quanh app (trong `main.tsx`):
- Trạng thái `authenticated`: tạo socket và kết nối. Đăng xuất hoặc đổi tài khoản: ngắt kết nối.
- Nhận `notification`:
  1. Hàm thuần `invalidationsFor(n)` cho biết cache nào đã cũ. Ví dụ `INTERVIEW_SCHEDULED` làm cũ cache thông báo, danh sách hồ sơ của tôi, và chi tiết hồ sơ số 55.
  2. `invalidateQueries` cho từng khóa. TanStack Query tự tải lại trang đang mở, **không cần F5**.
  3. Hiện toast có nút "Xem", bấm vào thì đi tới `n.link`.
- Nhận `ready` (cả lúc kết nối lại sau khi mất mạng): làm mới số thông báo chưa đọc, vì có thể đã lỡ thông báo khi offline.
- Token hết hạn (server gửi `error`): làm mới phiên **đúng 1 lần** rồi kết nối lại. Lỗi tiếp thì dừng, không lặp vô hạn.

Proxy: Vite (dev/preview) và Nginx (production) chuyển `/socket.io` sang API với `ws: true`. Nhờ vậy FE và API cùng một domain, không cần mở CORS cho socket.

## 6. Thông báo mới ở Lớp 2

| Loại | Khi nào | Link |
|---|---|---|
| `INTERVIEW_SCHEDULED` / `_UPDATED` / `_CANCELLED` | NTD hẹn, dời hoặc hủy phỏng vấn | `/ung-vien/viec-da-ung-tuyen/:id` |
| `FOLLOWED_COMPANY_NEW_JOB` | Admin duyệt tin của công ty bạn theo dõi | `/viec-lam/:slug` |

Báo người theo dõi dùng `createMany()`: lưu theo lô 500 dòng bằng `m.save`, để subscriber vẫn thấy từng dòng. Việc này nằm trong transaction duyệt tin, nên realtime cũng chỉ đi sau khi commit.

## Câu hỏi thầy có thể hỏi

1. **Vì sao không gửi socket ngay trong service, mà phải dùng subscriber?**
   Vì service đang ở giữa transaction, chưa biết transaction có thành công không. Subscriber nghe được sự kiện commit và rollback.
2. **Chạy 2 server API thì sao?**
   Socket nối vào server A, còn thông báo có thể sinh ở server B. Lúc đó cần Redis adapter để các server chuyển tin cho nhau. Đồ án chạy 1 instance trên 1 VM nên chưa cần (đã ghi trong plan).
3. **Access token hết hạn khi socket đang mở thì sao?**
   Kết nối đã xác thực lúc bắt tay vẫn giữ. Bảo mật vẫn đảm bảo vì mọi trường hợp "cắt quyền" (khóa tài khoản, đổi mật khẩu) đều chủ động ngắt socket. Lần kết nối lại sau đó phải dùng token mới.
4. **Mất mạng 5 phút thì có mất thông báo không?**
   Không mất: thông báo nằm trong DB. Khi kết nối lại, server gửi `ready` và FE làm mới số chưa đọc cùng danh sách thông báo.

## Bài tập nhỏ

1. Thêm loại thông báo `APPLICATION_WITHDRAWN` báo cho NTD khi ứng viên rút hồ sơ. Viết test e2e: NTD đang kết nối nhận được sự kiện.
2. Trong `notification-effects.ts`, cho `FOLLOWED_COMPANY_NEW_JOB` làm mới thêm cache danh sách việc làm (`['jobs']`). Thêm 1 dòng test.
