# 10 — Dữ liệu ở frontend: TanStack Query, Zustand, axios

Code: `apps/web/src/api/`, `src/stores/auth-store.ts`, `src/hooks/`.

## 1. Hai loại trạng thái — hai công cụ

| Loại | Ví dụ | Công cụ | Vì sao |
|---|---|---|---|
| **Server state**: dữ liệu thuộc về server, FE chỉ giữ bản sao | danh sách tin, hồ sơ, thông báo | **TanStack Query** | tự cache, tự tải lại, trạng thái loading/error có sẵn |
| **Client state**: chỉ FE biết | ai đang đăng nhập, access token | **Zustand** | nhỏ, không cần Provider, đọc được cả ngoài React (trong interceptor) |

Không nhét danh sách tin vào Zustand: tự lo cache và đồng bộ sẽ rất dễ sai.

## 2. Kiểu dữ liệu: Zod schema là nguồn sự thật
`src/api/schemas/*.ts` khai báo **một lần** hình dạng JSON của API bằng Zod, rồi `z.infer` ra type TypeScript:

```ts
export const JobCard = z.object({ id: z.number().int(), title: z.string(), salaryMin: z.number().int().nullable(), /* … */ });
export type JobCard = z.infer<typeof JobCard>;
```

Chính các schema đó được **contract test** (`apps/web/contract/contract.test.ts`) dùng để `parse` response **thật** của API. Backend đổi tên một field thì test đỏ ngay, kèm đường dẫn field bị lệch (ví dụ `items[0].provinces`).

## 3. axios: tự gắn token, tự làm mới phiên — `src/api/client.ts`
- Interceptor **request**: gắn `Authorization: Bearer <token trong Zustand>`.
- Interceptor **response**: gặp 401 → `refreshSession()` → phát lại request **một lần**.
- `refreshSession()` là **single-flight**: nhiều nơi gọi cùng lúc chỉ tạo 1 request. Chi tiết và sơ đồ xem `03-xac-thuc-jwt-refresh.md` mục 8.

## 4. TanStack Query

### Khóa cache — `src/api/query-keys.ts`
```ts
qk.jobs.search({ q: 'ke toan', page: 2 })   // ['jobs','search',{q,page}]
qk.me.appliedIds                             // ['me','applied-ids']
```
Khóa là mảng từ chung tới riêng. `invalidateQueries({ queryKey: ['me'] })` làm mới **mọi** dữ liệu của ứng viên.

### Cấu hình chung — `src/app/query-client.ts`
- `staleTime: 30s`: dữ liệu vừa tải coi là còn mới, chuyển trang qua lại không gọi lại API liên tục.
- `retry`: chỉ thử lại lỗi mạng/5xx, **1 lần**. Lỗi 4xx (không có quyền, không tồn tại) thử lại cũng vô ích.

### `placeholderData: keepPreviousData` — trang tìm việc
Đổi trang hoặc bộ lọc vẫn giữ danh sách cũ (mờ đi) trong lúc tải → không nhấp nháy về khung xương.

### Bộ lọc nằm trong URL — `src/lib/job-filters.ts`
`/viec-lam?q=ke+toan&level=SENIOR&page=2`: copy link, bấm Back, F5 vẫn giữ nguyên. `parseJobFilters` **bỏ qua giá trị sửa tay sai** (`page=abc`, `level=XYZ`) thay vì làm vỡ trang hay gửi request 400 liên tục.

### Invalidate sau khi sửa dữ liệu
Ví dụ nộp hồ sơ (`features/candidate/apply-dialog.tsx`): thành công **hoặc** 409 "đã ứng tuyển" → invalidate `qk.me.appliedIds` để nút đổi thành "Đã ứng tuyển".

### Optimistic update — nút lưu tin (`src/hooks/use-candidate-ids.ts`)
```mermaid
sequenceDiagram
  participant U as Người dùng
  participant C as Cache
  participant S as Server
  U->>C: bấm ♥ → onMutate: thêm id vào cache NGAY (giao diện đổi liền)
  C->>S: PUT /saved-jobs/:id
  alt lỗi
    S-->>C: onError: trả cache về bản cũ
  end
  C->>S: onSettled: tải lại danh sách cho chắc
```

### Polling thông báo (Lớp 1)
Chuông (`components/layout/notification-bell.tsx`) dùng `refetchInterval: 60_000`: hỏi lại số chưa đọc mỗi phút. Kế hoạch 3 thay bằng Socket.IO realtime.

## 5. Zustand — `src/stores/auth-store.ts`
`status: 'unknown' | 'guest' | 'authenticated'`. `'unknown'` là lúc vừa mở app, chưa hỏi server; nhờ trạng thái này, `ProtectedRoute` hiện màn hình chờ thay vì đá người dùng sang trang đăng nhập rồi lại quay về.

Token **chỉ** nằm trong bộ nhớ: không localStorage → mã độc XSS không lấy được token lâu dài.

## Câu hỏi thầy có thể hỏi
- *Sao không dùng Redux?* → Server state đã có TanStack Query; phần còn lại (đăng nhập) quá nhỏ cho Redux.
- *Dữ liệu cũ sau khi NTD đổi trạng thái hồ sơ thì sao?* → Mutation `onSuccess` invalidate khóa liên quan → tự tải lại.
- *Kiểu TS có tin được không khi backend đổi?* → Kiểu suy từ Zod schema, mà schema được contract test kiểm với API thật trên CI.

## Bài tập nhỏ
1. Trong DevTools → Network, mở trang tìm việc, bấm sang trang 2 rồi Back: request trang 1 có gọi lại không (staleTime)?
2. Đổi `staleTime` thành `0` trong `query-client.ts` rồi so sánh.
