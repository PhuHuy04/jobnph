# 03 — Xác thực: JWT, refresh token xoay vòng, xác minh email

Code chính: `apps/api/src/modules/auth/` (`auth.service.ts`, `token.service.ts`, `auth.controller.ts`, `login-attempts.service.ts`) và `src/common/guards/jwt-auth.guard.ts`.

## 1. Hai loại token — vì sao cần cả hai?

| | Access token | Refresh token |
|---|---|---|
| Là gì | JWT có chữ ký, chứa `{ sub: userId, role }` | Chuỗi ngẫu nhiên 48 byte |
| Sống | **15 phút** | **7 ngày** |
| Nằm ở đâu (FE) | Biến trong bộ nhớ (Zustand) | **Cookie httpOnly** `refresh_token` |
| Gửi kèm | Header `Authorization: Bearer ...` mọi request | Chỉ tới `/api/v1/auth/*` (thuộc tính `Path`) |
| DB lưu gì | Không lưu (tự kiểm chữ ký) | Chỉ lưu **SHA-256** của token |

- Access token ngắn hạn → lỡ bị lộ thì kẻ gian chỉ dùng được tối đa 15 phút.
- Refresh token trong cookie **httpOnly** → JavaScript (kể cả mã độc chèn vào trang — XSS) **không đọc được**.
- DB chỉ lưu hash → lộ database cũng không dùng được token.

## 2. Luồng đăng nhập và làm mới

```mermaid
sequenceDiagram
  participant FE as Trình duyệt
  participant API as NestJS
  participant DB as PostgreSQL
  FE->>API: POST /auth/login {email, password}
  API->>DB: tìm user, bcrypt.compare
  API->>DB: lưu refresh_tokens (hash, family_id mới)
  API-->>FE: 200 {accessToken, user} + Set-Cookie refresh_token
  Note over FE: 15 phút sau access token hết hạn
  FE->>API: GET /something (Bearer cũ) → 401
  FE->>API: POST /auth/refresh (cookie tự gửi kèm)
  API->>DB: token cũ → revoked_at=now, sinh token mới CÙNG family
  API-->>FE: 200 {accessToken mới} + Set-Cookie token mới
  FE->>API: gọi lại request ban đầu
```

## 3. Xoay vòng + phát hiện dùng lại (rotation & reuse detection)
Mỗi lần refresh, token cũ bị **thu hồi** và token mới được phát. Mọi token sinh ra từ cùng một lần đăng nhập có chung `family_id`.

Nếu một token **đã bị thu hồi từ lâu** lại được gửi lên → nghĩa là có **2 người** đang giữ cùng một token (chủ thật và kẻ trộm). Hệ thống không biết ai là ai nên **thu hồi mọi token của user** → phải đăng nhập lại ở mọi thiết bị; kẻ trộm mất quyền truy cập.

### Hai request làm mới cùng lúc (race condition)
Bản đầu tiên đọc token → kiểm tra → phát token mới → rồi mới đánh dấu token cũ. Reviewer phát hiện: 2 request gửi **cùng lúc** đều qua bước kiểm tra → ra 2 token sống song song, không ai phát hiện. Cách sửa: "giành" token bằng **một câu UPDATE có điều kiện**:

```sql
UPDATE refresh_tokens SET revoked_at = now()
WHERE token_hash = $1 AND revoked_at IS NULL     -- chỉ 1 request cập nhật được
```
PostgreSQL khóa dòng khi UPDATE nên chỉ một request thấy `affected = 1`. Request kia (token đã bị thu hồi) được xử lý theo **lý do thu hồi** (cột `revoke_reason`, migration `1732770900000`):

| Token cũ bị thu hồi vì… | Thời điểm | Kết quả |
|---|---|---|
| `REVOKED` (đăng xuất, đổi mật khẩu, bị khóa) | bất kỳ | **401** — token hết hiệu lực |
| `ROTATED` (vừa được làm mới) | **dưới 20 giây** | **vẫn cấp token mới cùng family** ("reuse interval", giống Auth0) — trừ khi family đã có token `REVOKED` (đã đăng xuất) → 401 |
| `ROTATED` | lâu hơn 20 giây | **dùng lại thật sự** → thu hồi MỌI token của user |

### Câu chuyện debug: vì sao "reuse interval" thay cho "trả lỗi 409"
Bản Kế hoạch 1 trả **401** cho request trùng, Kế hoạch 2 đổi sang **409 + không xóa cookie** (để FE thử lại). E2E Playwright vẫn bắt được người dùng bị đăng xuất:

1. Tải lại trang → app gọi refresh, server **đã xoay token** và gửi cookie mới.
2. Người dùng bấm F5 lần nữa **trước khi response về** → trình duyệt hủy request, **không bao giờ nhận cookie mới**.
3. Lần tải tiếp theo gửi cookie cũ → 409 → thử lại vẫn cookie cũ → đăng xuất.

Cách "từ chối" chỉ đúng khi request kia chắc chắn về tới nơi — điều không thể đảm bảo trên mạng thật. Nên trong 20 giây, cookie cũ vẫn đổi được phiên mới. Đánh đổi bảo mật: ai cầm được token cũ có 20 giây để dùng (Auth0 cũng chấp nhận mức này). Nhưng **không vượt được đăng xuất**: reviewer độc lập chỉ ra rằng cửa sổ 20 giây có thể sinh token "anh em" cùng family, nên **đăng xuất thu hồi cả family** (`revokeFamilyOf`). Mọi lần cấp token đều kiểm tra family còn sống, cả trước và sau khi cấp, để một lần đăng xuất chen vào đúng giữa cũng không lọt.

Xem `TokenService.rotate()`, `token.service.spec.ts` và `hardening.e2e-spec.ts` › "Refresh token đồng thời" (2 tab, response bị mất, phát lại sau đăng xuất), cộng E2E `apps/web/e2e/session.spec.ts`.

## 4. Guard kiểm tra user **mỗi request**
JWT tự chứng minh được nên có thể không cần hỏi DB. Nhưng JobNPH vẫn tải user từ DB ở mỗi request (`JwtAuthGuard.resolve`) vì: admin **khóa** tài khoản thì người đó phải bị chặn **ngay**, không đợi 15 phút. Đổi lại tốn 1 query theo khóa chính (rất nhanh).

## 5. Chặn dò mật khẩu
`LoginAttemptsService`: sai **5 lần trong 15 phút** theo cặp (IP, email) → khóa 15 phút (HTTP 429). Đăng nhập đúng thì xóa bộ đếm. `app.set('trust proxy', 1)` để lấy IP thật khi chạy sau Nginx.

## 6. Email xác minh & quên mật khẩu
- Token email là chuỗi ngẫu nhiên, DB lưu hash, có hạn (xác minh 24h, đặt lại mật khẩu 30 phút).
- Dùng token bằng **một câu UPDATE nguyên tử** (`... WHERE used_at IS NULL AND expires_at > now() RETURNING`) → bấm link 2 lần cùng lúc cũng chỉ một lần thành công.
- `forgot-password` **luôn trả 204** kể cả email không tồn tại → không ai dò được email nào đã đăng ký.
- Đặt lại mật khẩu xong → thu hồi mọi refresh token (đăng xuất mọi thiết bị).

## 7. Mật khẩu
- Quy tắc: ≥ 8 ký tự, có chữ và số (tối đa 72 vì bcrypt chỉ dùng 72 byte đầu).
- Lưu bằng **bcrypt** (có salt, cố ý chậm) — cost 10; khi test dùng cost 4 cho nhanh.
- Cột `password_hash` khai báo `select: false` → query thường không bao giờ lấy ra.

## 8. Phía frontend (Kế hoạch 2)
Code: `apps/web/src/api/client.ts`, `src/stores/auth-store.ts`, `src/app/auth-bootstrap.tsx`.

```mermaid
sequenceDiagram
  participant UI as Component
  participant AX as axios interceptor
  participant API as NestJS
  UI->>AX: GET /applications/mine
  AX->>API: Bearer (token trong bộ nhớ)
  API-->>AX: 401 (hết 15 phút)
  AX->>AX: refreshSession() — single-flight
  AX->>API: POST /auth/refresh (cookie tự gửi)
  API-->>AX: 200 {accessToken mới}
  AX->>API: phát lại GET (1 lần duy nhất)
  API-->>UI: 200 dữ liệu
```

- **Single-flight**: 3 request cùng 401 → chỉ **1** lần gọi `/auth/refresh`, cả 3 chờ chung một Promise (`let inflight`). Không có nó, 3 lần refresh song song sẽ xoay token 3 lần.
- **Không lặp vô hạn**: request đã phát lại mà vẫn 401 thì dừng (`_retried`); 401 từ `/auth/login` không gọi refresh (sai mật khẩu ≠ hết phiên).
- **Mở / F5 trang**: `AuthBootstrap` gọi `refreshSession()` một lần để lấy lại phiên từ cookie; trong lúc chờ hiện màn hình chờ, nên route được bảo vệ không "nháy" sang trang đăng nhập.
- **Đăng xuất**: gọi API (thu hồi token + xóa cookie), xóa store, `queryClient.clear()` để dữ liệu người cũ không còn trong cache.

## Câu hỏi thầy có thể hỏi
- *Sao không lưu access token trong localStorage?* → localStorage đọc được bằng JS → XSS lấy được. Để trong bộ nhớ, mất khi F5 thì gọi `/auth/refresh` lấy lại.
- *Cookie có bị CSRF không?* → Cookie chỉ gửi tới `/api/v1/auth`, `SameSite=Lax` chặn gửi từ trang khác qua POST; và API nghiệp vụ dùng header Bearer (trình duyệt không tự gắn).
- *Hai tab cùng làm mới thì sao?* → Backend có "reuse interval" 20 giây: tab chậm hơn gửi token vừa xoay vẫn được cấp token mới cùng family; trong mỗi tab, FE gộp các lần làm mới thành 1 (single-flight). E2E kiểm 10/10 lần.
- *JWT bị lộ secret thì sao?* → Đổi `JWT_ACCESS_SECRET` → mọi access token cũ vô hiệu ngay.

## Bài tập nhỏ
Đổi thời gian sống access token thành 1 phút (`auth.module.ts`), đăng nhập trong Swagger, đợi 1 phút rồi gọi `/auth/me` để thấy 401.
