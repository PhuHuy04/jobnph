# 04 — Phân quyền

## Hai lớp kiểm tra
1. **Theo vai trò** (ai được gọi API này?) — decorator trên controller/route.
2. **Theo quyền sở hữu** (dữ liệu này có phải của bạn không?) — kiểm tra trong service.

Chỉ lớp 1 là chưa đủ: một NTD có vai trò EMPLOYER nhưng không được sửa tin của **công ty khác**.

## Lớp 1 — Guard toàn cục
Đăng ký trong `auth.module.ts` bằng `APP_GUARD` theo thứ tự:

| Guard | Câu hỏi | Lỗi |
|---|---|---|
| `JwtAuthGuard` | Bạn là ai? Token hợp lệ? Tài khoản còn hoạt động? | 401 |
| `RolesGuard` | Vai trò của bạn có được phép? Đã xác minh email chưa? | 403 |

Decorator dùng trong code:

```ts
@Public()                       // ai cũng gọi được (trang chủ, tìm việc)
@Roles(UserRole.ADMIN)          // chỉ admin
@Roles(UserRole.EMPLOYER)       // chỉ nhà tuyển dụng
@RequireVerifiedEmail()         // phải xác minh email (ứng tuyển, tạo công ty)
@CurrentUser() user: AuthUser   // lấy người đang đăng nhập trong handler
```

Mặc định **mọi route đều cần đăng nhập** — quên gắn decorator thì an toàn (bị chặn), chứ không vô tình mở ra.

Route `@Public()` vẫn đọc token nếu có → biết ai đang xem (vd đếm lượt xem theo user).

## Lớp 2 — Quyền sở hữu (trong service)
Ví dụ sẽ gặp ở các task sau:
- `CompanyAccessService.assertMember(userId, companyId)` — NTD chỉ thao tác trên công ty mình.
- `CvsService.getOwned(cvId, candidateId)` — ứng viên chỉ dùng CV của mình. Không phải của mình → **404** (không phải 403), để người khác không biết CV đó có tồn tại.

## 401 khác 403 thế nào?
- **401 Unauthorized**: chưa xác định được bạn là ai (thiếu/sai token, tài khoản bị khóa).
- **403 Forbidden**: biết bạn là ai, nhưng bạn không được làm việc này.

## Câu hỏi thầy có thể hỏi
- *Vì sao để guard toàn cục thay vì gắn từng controller?* → "Mặc định đóng" (deny by default): an toàn hơn khi dự án lớn dần.
- *Kiểm tra quyền ở frontend là đủ chưa?* → Không. FE chỉ ẩn nút cho đẹp; ai cũng gọi thẳng API được, nên backend luôn phải kiểm tra.
