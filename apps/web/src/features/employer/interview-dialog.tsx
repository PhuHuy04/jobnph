import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { cancelInterview, scheduleInterview, updateInterview } from '@/api/endpoints/employer';
import { getErrorMessage } from '@/api/errors';
import { qk } from '@/api/query-keys';
import type { Interview } from '@/api/schemas/applications';
import { FormError } from '@/features/auth/auth-card';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { interviewSchema, type InterviewFormInput, type InterviewFormValues } from '@/lib/validation';
import { isoToVnLocal } from '@/lib/vn-date';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applicationId: number;
  /** Có = dời lịch (PATCH); không = hẹn mới (POST). */
  interview?: Interview | null;
};

const empty: InterviewFormInput = { scheduledAt: '', durationMinutes: '60', mode: 'ONLINE', locationOrLink: '', note: '' };
const fromInterview = (iv: Interview): InterviewFormInput => ({
  scheduledAt: isoToVnLocal(iv.scheduledAt),
  durationMinutes: String(iv.durationMinutes),
  mode: iv.mode,
  locationOrLink: iv.locationOrLink,
  note: iv.note ?? '',
});

/** Hẹn / dời lịch phỏng vấn. Giờ nhập theo giờ Việt Nam, gửi lên dạng ISO UTC. */
export function InterviewDialog({ open, onOpenChange, applicationId, interview }: Props) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={interview ? 'Dời lịch phỏng vấn' : 'Hẹn phỏng vấn'}
      description="Ứng viên sẽ nhận thông báo ngay khi bạn lưu."
    >
      {open && <InterviewForm applicationId={applicationId} interview={interview ?? null} onDone={() => onOpenChange(false)} />}
    </Dialog>
  );
}

function InterviewForm({ applicationId, interview, onDone }: { applicationId: number; interview: Interview | null; onDone: () => void }) {
  const queryClient = useQueryClient();
  const form = useForm<InterviewFormInput, unknown, InterviewFormValues>({
    // Tính "bây giờ" mỗi lần kiểm tra → form để mở lâu vẫn đúng luật 30 phút
    resolver: (values, ctx, opts) => zodResolver(interviewSchema(new Date(), { keepAt: interview?.scheduledAt }))(values, ctx, opts),
    defaultValues: interview ? fromInterview(interview) : empty,
  });
  const mode = useWatch({ control: form.control, name: 'mode' });
  const mutation = useMutation({
    // Dời lịch: gửi note '' để xóa được ghi chú cũ; giờ không đổi thì không gửi scheduledAt. Hẹn mới bỏ note trống.
    mutationFn: (v: InterviewFormValues) => {
      if (!interview) return scheduleInterview(applicationId, v);
      const { scheduledAt, ...rest } = v;
      const sameTime = new Date(scheduledAt).getTime() === new Date(interview.scheduledAt).getTime();
      return updateInterview(interview.id, { ...rest, note: v.note ?? '', ...(sameTime ? {} : { scheduledAt }) });
    },
    onSuccess: () => {
      toast.success(interview ? 'Đã dời lịch và báo cho ứng viên' : 'Đã hẹn phỏng vấn và báo cho ứng viên');
      void queryClient.invalidateQueries({ queryKey: qk.employer.all });
      onDone();
    },
  });
  const { errors } = form.formState;
  return (
    <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => mutation.mutate(v))}>
      <FormError message={mutation.isError ? getErrorMessage(mutation.error) : null} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Thời gian (giờ Việt Nam)" required error={errors.scheduledAt?.message}>
          <Input type="datetime-local" step={60} {...form.register('scheduledAt')} />
        </Field>
        <Field label="Thời lượng" error={errors.durationMinutes?.message}>
          <Select {...form.register('durationMinutes')}>
            {[15, 30, 45, 60, 90, 120, 180, 240].map((m) => (
              <option key={m} value={m}>{m} phút</option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Hình thức">
        <Select {...form.register('mode')}>
          <option value="ONLINE">Online</option>
          <option value="ONSITE">Tại công ty</option>
        </Select>
      </Field>
      <Field label={mode === 'ONLINE' ? 'Link phòng họp' : 'Địa điểm'} required error={errors.locationOrLink?.message}>
        <Input placeholder={mode === 'ONLINE' ? 'https://meet.google.com/…' : 'Tầng 5, 12 Duy Tân, Cầu Giấy, Hà Nội'} {...form.register('locationOrLink')} />
      </Field>
      <Field label="Ghi chú cho ứng viên (không bắt buộc)" error={errors.note?.message} hint="Tối đa 1000 ký tự">
        <Textarea rows={3} {...form.register('note')} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onDone}>Hủy</Button>
        <Button type="submit" loading={mutation.isPending}>{interview ? 'Lưu lịch mới' : 'Hẹn phỏng vấn'}</Button>
      </div>
    </form>
  );
}

/** Hủy lịch (bắt buộc lý do 5–500 ký tự, ứng viên nhận được lý do). */
export function CancelInterviewDialog({ interview, onOpenChange }: { interview: Interview | null; onOpenChange: (open: boolean) => void }) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const trimmed = reason.trim();
  const invalid = trimmed.length < 5 || trimmed.length > 500;
  const mutation = useMutation({
    mutationFn: () => cancelInterview(interview!.id, trimmed),
    onSuccess: () => {
      toast.success('Đã hủy lịch và báo cho ứng viên');
      void queryClient.invalidateQueries({ queryKey: qk.employer.all });
      setReason('');
      setTouched(false);
      onOpenChange(false);
    },
  });
  return (
    <Dialog
      open={!!interview}
      onOpenChange={onOpenChange}
      title="Hủy lịch phỏng vấn?"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Đóng</Button>
          <Button variant="danger" loading={mutation.isPending} onClick={() => (setTouched(true), !invalid && mutation.mutate())}>Hủy lịch</Button>
        </>
      }
    >
      <FormError message={mutation.isError ? getErrorMessage(mutation.error) : null} />
      <Field label="Lý do (gửi cho ứng viên)" required error={touched && invalid ? 'Lý do hủy từ 5 đến 500 ký tự' : undefined}>
        <Textarea rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
    </Dialog>
  );
}
