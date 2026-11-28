import { useQuery } from '@tanstack/react-query';
import { getCategories, getProvinces, getWards } from '@/api/endpoints/catalog';
import { qk } from '@/api/query-keys';
import type { Category } from '@/api/schemas/catalog';

/** Danh mục gần như không đổi → cache vĩnh viễn trong phiên (staleTime: Infinity). */
export const useProvinces = () => useQuery({ queryKey: qk.catalog.provinces, queryFn: getProvinces, staleTime: Infinity });

export const useWards = (provinceId: number | undefined) =>
  useQuery({
    queryKey: qk.catalog.wards(provinceId ?? 0),
    queryFn: () => getWards(provinceId!),
    enabled: !!provinceId,
    staleTime: Infinity,
  });

export const useCategories = () => useQuery({ queryKey: qk.catalog.categories, queryFn: getCategories, staleTime: Infinity });

/** Tìm tên ngành theo id trong cây 2 cấp. */
export function findCategory(tree: Category[] | undefined, id: number | undefined): Category | undefined {
  if (!tree || !id) return undefined;
  for (const c of tree) {
    if (c.id === id) return c;
    const child = c.children.find((x) => x.id === id);
    if (child) return child;
  }
  return undefined;
}
