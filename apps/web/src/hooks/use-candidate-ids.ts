import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getAppliedJobIds } from '@/api/endpoints/applications';
import { getSavedJobIds, saveJob, unsaveJob } from '@/api/endpoints/saved-jobs';
import { qk } from '@/api/query-keys';
import { useAuthStore } from '@/stores/auth-store';

const useIsCandidate = () => useAuthStore((s) => s.user?.role === 'CANDIDATE');

/** Id các tin ứng viên đã lưu — chỉ gọi API khi là ứng viên. */
export function useSavedIds() {
  const enabled = useIsCandidate();
  return useQuery({ queryKey: qk.me.savedIds, queryFn: getSavedJobIds, enabled, select: (ids) => new Set(ids) });
}

/** Id các tin ứng viên đã nộp (kể cả đã rút) — để hiện nút "Đã ứng tuyển". */
export function useAppliedIds() {
  const enabled = useIsCandidate();
  return useQuery({ queryKey: qk.me.appliedIds, queryFn: getAppliedJobIds, enabled, select: (ids) => new Set(ids) });
}

/**
 * Lưu / bỏ lưu tin với "optimistic update": đổi giao diện NGAY khi bấm,
 * nếu server báo lỗi thì trả lại như cũ. Người dùng không phải chờ mạng.
 */
export function useToggleSave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ jobId, saved }: { jobId: number; saved: boolean }) => (saved ? unsaveJob(jobId) : saveJob(jobId)),
    onMutate: async ({ jobId, saved }) => {
      await queryClient.cancelQueries({ queryKey: qk.me.savedIds });
      const previous = queryClient.getQueryData<number[]>(qk.me.savedIds);
      queryClient.setQueryData<number[]>(qk.me.savedIds, (ids = []) => (saved ? ids.filter((x) => x !== jobId) : [...ids, jobId]));
      return { previous };
    },
    onError: (_e, _v, ctx) => queryClient.setQueryData(qk.me.savedIds, ctx?.previous),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: qk.me.savedIds });
      queryClient.invalidateQueries({ queryKey: ['me', 'saved'] });
    },
  });
}
