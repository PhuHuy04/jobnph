# 07 — Upload file (avatar, logo, CV)

Code chính: `apps/api/src/modules/storage/` (`storage.service.ts`, `file-type.ts`, `upload.decorator.ts`).

## 1. Luồng upload
```mermaid
sequenceDiagram
  participant FE
  participant Multer as Multer (FileInterceptor)
  participant S as StorageService
  participant Disk as /data/uploads
  FE->>Multer: POST multipart/form-data (field "file")
  Note over Multer: giữ file trong RAM, chặn > 10 MB
  Multer->>S: file.buffer, file.size
  S->>S: detectFileKind(buffer) — đọc magic bytes
  S->>S: kiểm tra giới hạn (ảnh 2 MB, CV 5 MB)
  S->>Disk: ghi folder/yyyy/mm/uuid.ext
  S-->>FE: key / URL
```

## 2. Vì sao kiểm tra "magic bytes"?
Đuôi file (`.pdf`) và `Content-Type` đều do **người dùng gửi lên**, đổi được dễ dàng. Mỗi định dạng có vài byte đầu cố định:

| Định dạng | Byte đầu |
|---|---|
| PDF | `%PDF-` |
| PNG | `89 50 4E 47 0D 0A 1A 0A` |
| JPG | `FF D8 FF` |
| WebP | `RIFF....WEBP` |

`detectFileKind()` đọc các byte này. File text đổi đuôi thành `.pdf` → bị từ chối ("CV chỉ chấp nhận file PDF").

## 3. Đặt tên file
- Không dùng tên gốc của người dùng (có thể chứa `../`, ký tự lạ, trùng tên).
- Dùng `uuid` ngẫu nhiên, chia thư mục theo năm/tháng: `avatar/2026/11/2f1c…png`.
- `StorageService.resolve()` chặn mọi đường dẫn thoát ra ngoài thư mục gốc (path traversal).

## 4. Công khai hay riêng tư?
| Thư mục | Ai xem được | Cách phục vụ |
|---|---|---|
| `avatar`, `logo`, `cover` | Mọi người | Tĩnh tại `/uploads/...` (Express static; production để Nginx phục vụ) |
| `cv`, `cv-snapshot` | Chủ CV, NTD của tin đã nộp | **Chỉ** qua API có kiểm tra quyền |

CV chứa số điện thoại, địa chỉ… nên không bao giờ để link tĩnh công khai.

## 5. Giới hạn kích thước — 2 tầng
1. Multer chặn cứng 10 MB (bảo vệ RAM server).
2. Service kiểm tra chi tiết và trả câu tiếng Việt rõ ràng: "Ảnh tối đa 2 MB", "CV tối đa 5 MB".

## Câu hỏi thầy có thể hỏi
- *Sao không lưu file vào database?* → File lớn làm DB phình, backup chậm. DB chỉ lưu "key", file nằm trên ổ đĩa (sau này đổi sang S3/Object Storage chỉ cần sửa `StorageService`).
- *Server có nhiều máy thì sao?* → Ổ đĩa local không dùng chung được; khi đó chuyển sang Object Storage (Oracle có 20 GB miễn phí).
