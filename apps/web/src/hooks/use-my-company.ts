import { useQuery } from '@tanstack/react-query';
import { getMyCompany } from '@/api/endpoints/employer';
import { apiStatus } from '@/api/errors';
import { qk } from '@/api/query-keys';

/** Công ty của NTD. 404 = chưa tạo công ty (không phải lỗi) → data: null. */
export function useMyCompany() {
  return useQuery({
    queryKey: qk.employer.company,
    queryFn: async () => {
      try {
        return await getMyCompany();
      } catch (e) {
        if (apiStatus(e) === 404) return null;
        throw e;
      }
    },
  });
}
