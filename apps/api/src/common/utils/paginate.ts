export type PageParams = { page: number; limit: number };

export type Paginated<T> = {
  items: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

/** Gói danh sách + tổng số bản ghi thành định dạng phân trang chuẩn của API. */
export function paginate<T>(items: T[], total: number, q: PageParams): Paginated<T> {
  return {
    items,
    meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  };
}

/** OFFSET tương ứng với trang hiện tại. */
export const pageOffset = (q: PageParams) => (q.page - 1) * q.limit;
