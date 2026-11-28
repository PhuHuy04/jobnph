import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { createReview, updateReview } from '@/api/endpoints/reviews';
import { getErrorMessage } from '@/api/errors';
import type { MyReview } from '@/api/schemas/reviews';
import { FormError } from '@/features/auth/auth-card';
import { StarInput } from '@/components/shared/stars';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Checkbox, Input, Textarea } from '@/components/ui/input';
import { reviewSchema, type ReviewFormInput, type ReviewFormValues } from '@/lib/validation';

type Props = { open: boolean; onOpenChange: (o: boolean) => void; companyId: number; review?: MyReview | null };

/** Viết / sửa đánh giá. Điểm trung bình công ty được server tính lại ngay khi lưu. */
export function ReviewDialog({ open, onOpenChange, companyId, review }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={review ? 'Sửa đánh giá của bạn' : 'Viết đánh giá'} description="Chia sẻ trải nghiệm thật để giúp ứng viên khác.">
      {open && <ReviewForm companyId={companyId} review={review ?? null} onDone={() => onOpenChange(false)} />}
    </Dialog>
  );
}

function ReviewForm({ companyId, review, onDone }: { companyId: number; review: MyReview | null; onDone: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<ReviewFormInput, unknown, ReviewFormValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: review
      ? { rating: review.rating, title: review.title, pros: review.pros, cons: review.cons, isAnonymous: review.isAnonymous }
      : { rating: undefined as unknown as number, title: '', pros: '', cons: '', isAnonymous: false },
  });
  const mutation = useMutation({
    mutationFn: (v: ReviewFormValues) => (review ? updateReview(review.id, v) : createReview(companyId, v)),
    onSuccess: () => {
      toast.success(review ? 'Đã cập nhật đánh giá' : 'Cảm ơn bạn đã đánh giá!');
      void queryClient.invalidateQueries({ queryKey: ['companies'] }); // điểm + danh sách đánh giá
      void queryClient.invalidateQueries({ queryKey: ['me', 'review'] });
      onDone();
    },
  });
  const { errors } = form.formState;
  return (
    <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => mutation.mutate(v))}>
      <FormError message={mutation.isError ? getErrorMessage(mutation.error) : null} />
      <div>
        <p className="mb-1.5 text-sm font-medium text-slate-700">Đánh giá chung <span className="text-red-500">*</span></p>
        <Controller control={form.control} name="rating" render={({ field }) => <StarInput value={field.value} onChange={field.onChange} />} />
        {errors.rating && <p role="alert" className="mt-1 text-sm text-red-600">{errors.rating.message}</p>}
      </div>
      <Field label="Tiêu đề" error={errors.title?.message}>
        <Input maxLength={120} {...form.register('title')} />
      </Field>
      <Field label="Ưu điểm" error={errors.pros?.message}>
        <Textarea rows={3} maxLength={2000} {...form.register('pros')} />
      </Field>
      <Field label="Nhược điểm" error={errors.cons?.message}>
        <Textarea rows={3} maxLength={2000} {...form.register('cons')} />
      </Field>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <Checkbox {...form.register('isAnonymous')} /> Ẩn danh (không hiện tên bạn)
      </label>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onDone}>Hủy</Button>
        <Button type="submit" loading={mutation.isPending}>{review ? 'Lưu đánh giá' : 'Gửi đánh giá'}</Button>
      </div>
    </form>
  );
}
