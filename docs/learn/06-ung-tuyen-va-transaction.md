# 06 — Ứng tuyển: vòng đời hồ sơ, transaction, chống nộp trùng

Code chính: `apps/api/src/modules/applications/` (`application-status.machine.ts`, `applications.service.ts`) và `src/modules/notifications/`.

## 1. Vòng đời hồ sơ

```mermaid
stateDiagram-v2
  [*] --> APPLIED: Ứng viên nộp
  APPLIED --> VIEWED: NTD mở hồ sơ (tự động)
  VIEWED --> SHORTLISTED
  SHORTLISTED --> INTERVIEW
  INTERVIEW --> OFFERED
  OFFERED --> HIRED
  APPLIED --> REJECTED: NTD
  VIEWED --> REJECTED: NTD
  SHORTLISTED --> REJECTED: NTD
  INTERVIEW --> REJECTED: NTD
  OFFERED --> REJECTED: NTD
  APPLIED --> WITHDRAWN: Ứng viên rút
  VIEWED --> WITHDRAWN: Ứng viên rút
  SHORTLISTED --> WITHDRAWN: Ứng viên rút
  INTERVIEW --> WITHDRAWN: Ứng viên rút
  HIRED --> [*]
  REJECTED --> [*]
  WITHDRAWN --> [*]
```

- NTD chỉ đi **từng bước về phía trước** (không nhảy cóc `APPLIED → HIRED`) hoặc từ chối.
- Ứng viên chỉ được **rút** trước khi có lời mời (`OFFERED`).
- `HIRED`, `REJECTED`, `WITHDRAWN` là **trạng thái kết thúc** — không đi đâu nữa.
- Đã rút thì **không nộp lại** tin đó (tránh nộp/rút liên tục làm phiền NTD).

## 2. Nộp hồ sơ làm những gì?
1. `JobsService.getAppliable()` — tin phải `PUBLISHED`, còn hạn (giờ VN), công ty đã xác minh.
2. `CvsService.getOwned()` — CV phải là của mình (không phải → 404).
3. **Chép file CV** sang `cv-snapshot/`. Vì sao? Ứng viên có thể sửa hay xóa CV sau khi nộp; NTD vẫn phải thấy đúng bản đã nhận. Test "ứng viên xóa CV sau khi nộp → NTD vẫn tải được" chứng minh điều này.
4. Trong **một transaction**: tạo hồ sơ + ghi lịch sử (`null → APPLIED`) + tạo thông báo cho mọi thành viên công ty.

## 3. Transaction — "hoặc tất cả, hoặc không gì cả"
Đổi trạng thái hồ sơ gồm 3 việc ghi vào 3 bảng:

```ts
await this.ds.transaction(async (m) => {
  const app = await m.findOne(Application, { where: { id }, lock: { mode: 'pessimistic_write' } });
  assertApplicationTransition(app.status, to, 'EMPLOYER');  // 1. kiểm tra luật
  await m.save(app);                                         // 2. cập nhật hồ sơ
  await m.insert(ApplicationStatusHistory, {...});           // 3. ghi lịch sử
  await this.notifications.create(m, {...});                 // 4. tạo thông báo
});
```

Nếu bước 4 lỗi mà không có transaction → hồ sơ đã đổi trạng thái nhưng ứng viên không được báo, lịch sử thì có… dữ liệu "nửa vời". Với transaction, PostgreSQL **hoàn tác (ROLLBACK)** mọi thứ. Test `transaction: tạo thông báo lỗi → trạng thái và lịch sử KHÔNG đổi` giả lập lỗi ở bước 4 và kiểm tra đúng như vậy.

Lưu ý: mọi hàm ghi bên trong phải dùng **cùng `EntityManager m`** của transaction. Vì thế `NotificationsService.create(m, …)` nhận `m` làm tham số.

`lock: pessimistic_write` = `SELECT … FOR UPDATE`: khóa dòng đó cho đến hết transaction → 2 người cùng đổi trạng thái 1 hồ sơ sẽ phải lần lượt, không ghi đè nhau.

## 4. Hai request nộp cùng lúc (race condition)
Người dùng bấm "Ứng tuyển" 2 lần thật nhanh:

```
Request A: kiểm tra "đã nộp chưa?" → chưa
Request B: kiểm tra "đã nộp chưa?" → chưa      ← cả hai cùng thấy "chưa"
Request A: INSERT → OK
Request B: INSERT → ???
```
Chỉ kiểm tra bằng code là **không đủ**. JobNPH có ràng buộc `UNIQUE (job_id, candidate_id)` trong DB → INSERT của B bị PostgreSQL từ chối (mã lỗi `23505`) → service bắt lỗi, xóa file CV vừa chép và trả **409 "Bạn đã ứng tuyển tin này"**. Test `[Review Focus 1]` gửi 2 request bằng `Promise.all` và kiểm tra kết quả luôn là `[201, 409]`, DB chỉ có 1 dòng.

## 5. Lịch sử và thông báo
- `application_status_history`: mỗi lần đổi trạng thái là một dòng (ai đổi, từ gì sang gì, ghi chú, lúc nào) → ứng viên xem được dòng thời gian hồ sơ.
- Thông báo lưu trong bảng `notifications` và được đẩy realtime qua Socket.IO **sau khi transaction commit** (xem `08-realtime-thong-bao.md`). API: `GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/:id/read`, `POST /notifications/read-all`.
- `employer_note` là ghi chú **nội bộ** của NTD — API của ứng viên không trả trường này.

## 5b. Hẹn phỏng vấn (Lớp 2) — `src/modules/interviews/`
- Chỉ hẹn được hồ sơ **Phù hợp** hoặc đang **Phỏng vấn** (vòng 2, vòng 3…). Luật nằm trong `interview-rules.ts` có unit test:
  - giờ hẹn phải sau hiện tại ít nhất 30 phút và trong vòng 60 ngày;
  - hình thức online thì cần link http(s); tại chỗ thì cần địa chỉ 5–255 ký tự.
- Hồ sơ đang **Phù hợp** mà hẹn phỏng vấn: trong **cùng một transaction** (khóa dòng hồ sơ), hệ thống:
  1. chuyển hồ sơ sang `INTERVIEW`;
  2. ghi lịch sử "Hẹn phỏng vấn";
  3. tạo lịch;
  4. gửi **đúng 1** thông báo `INTERVIEW_SCHEDULED`. Thông báo này kèm giờ VN, ví dụ "09:30, 02/12/2026 (Online)". Không gửi thêm thông báo "đổi trạng thái" để tránh báo trùng.
- Hồ sơ bị **từ chối** hoặc ứng viên **rút**: `setStatus` tự hủy mọi lịch **sắp tới** của hồ sơ, ngay trong transaction đổi trạng thái. Lý do hủy ghi rõ "Hồ sơ đã bị từ chối" / "Ứng viên đã rút hồ sơ".
- Chỉ dời hoặc hủy được lịch còn hiệu lực và chưa diễn ra. Mỗi lần dời hoặc hủy đều báo ứng viên (hủy thì kèm lý do).

## 6. Ai được xem gì?
| Hành động | Điều kiện | Sai thì |
|---|---|---|
| Ứng viên xem hồ sơ của mình | `candidate_id` = mình | 404 |
| NTD xem danh sách hồ sơ của 1 tin | tin thuộc công ty mình | 404 |
| NTD mở / đổi trạng thái / tải CV một hồ sơ | là thành viên công ty của tin | 403 |

## Câu hỏi thầy có thể hỏi
- *Sao không xóa hồ sơ khi ứng viên rút?* → Giữ lịch sử; NTD vẫn biết ứng viên đã từng nộp.
- *Transaction có làm chậm không?* → Có giữ khóa trong thời gian ngắn; vì vậy trong transaction chỉ làm việc với DB, không gửi email (gửi email sau khi commit).
- *Isolation level là gì?* → PostgreSQL mặc định `READ COMMITTED`; JobNPH dùng thêm khóa dòng (`FOR UPDATE`) và ràng buộc UNIQUE thay vì nâng isolation lên `SERIALIZABLE`.

## Bài tập nhỏ
Thêm luật: NTD chỉ được chuyển sang `INTERVIEW` nếu ghi chú (`note`) không rỗng. Sửa `changeStatus` và thêm 1 test.
