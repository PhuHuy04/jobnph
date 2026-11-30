import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, Loader2, Trash2 } from 'lucide-react';
import { useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { getMyProfile, removeAvatar, updateMyProfile, uploadAvatar } from '@/api/endpoints/candidate';
import { getErrorMessage } from '@/api/errors';
import { qk } from '@/api/query-keys';
import type { CandidateProfile } from '@/api/schemas/candidate';
import { Gender } from '@/api/schemas/enums';
import { LocationSelect } from '@/components/shared/location-select';
import { Button } from '@/components/ui/button';
import { Card, PageTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Checkbox, Input, Select } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { FormError } from '@/features/auth/auth-card';
import { checkImageFile } from '@/lib/file-checks';
import { labels, options } from '@/lib/labels';
import { fullNameField } from '@/lib/validation';
import { vnToday } from '@/lib/vn-date';
import { useAuthStore } from '@/stores/auth-store';

/** Ô trống → undefined (không gửi); ô số → number. Luật trùng UpdateCandidateDto. */
const blank = (v: unknown) => (v === '' || v === null ? undefined : v);
const optInt = (max: number, msg: string) =>
  z.preprocess(blank, z.coerce.number().int(msg).min(0, msg).max(max, msg).optional());

const profileSchema = z.object({
  fullName: fullNameField,
  phone: z.preprocess(blank, z.string().trim().regex(/^0\d{9}$/, 'Số điện thoại gồm 10 số, bắt đầu bằng 0').optional()),
  gender: z.preprocess(blank, Gender.optional()),
  dob: z.preprocess(blank, z.string().refine((d) => d < vnToday(), 'Ngày sinh không hợp lệ').optional()),
  headline: z.preprocess(blank, z.string().trim().max(150, 'Tối đa 150 ký tự').optional()),
  provinceId: z.number().int().optional(),
  wardId: z.number().int().optional(),
  address: z.preprocess(blank, z.string().trim().max(255, 'Tối đa 255 ký tự').optional()),
  yearsExp: optInt(50, 'Số năm kinh nghiệm từ 0 đến 50'),
  desiredSalary: optInt(1_000_000_000, 'Mức lương không hợp lệ'),
  openToWork: z.boolean(),
});
type ProfileInput = z.input<typeof profileSchema>;

const toForm = (p: CandidateProfile): ProfileInput => ({
  fullName: p.fullName,
  phone: p.phone ?? '',
  gender: p.gender ?? '',
  dob: p.dob ?? '',
  headline: p.headline ?? '',
  provinceId: p.provinceId ?? undefined,
  wardId: p.wardId ?? undefined,
  address: p.address ?? '',
  yearsExp: p.yearsExp ?? '',
  desiredSalary: p.desiredSalary ?? '',
  openToWork: p.openToWork,
});

export function ProfilePage() {
  const profile = useQuery({ queryKey: qk.me.profile, queryFn: getMyProfile });
  return (
    <div>
      <PageTitle title="Hồ sơ cá nhân" description="Nhà tuyển dụng sẽ thấy các thông tin này khi bạn ứng tuyển." />
      {profile.isPending ? <LoadingState rows={4} /> : profile.isError ? <ErrorState error={profile.error} onRetry={() => profile.refetch()} /> : <ProfileForm profile={profile.data} />}
    </div>
  );
}

function ProfileForm({ profile }: { profile: CandidateProfile }) {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const form = useForm<ProfileInput>({ resolver: zodResolver(profileSchema), defaultValues: toForm(profile) });

  const save = useMutation({
    mutationFn: (raw: ProfileInput) => updateMyProfile(profileSchema.parse(raw)),
    onSuccess: (p) => {
      queryClient.setQueryData(qk.me.profile, p);
      const u = useAuthStore.getState().user;
      if (u) useAuthStore.getState().setUser({ ...u, fullName: p.fullName });
      toast.success('Đã lưu hồ sơ');
    },
  });
  const avatar = useMutation({
    mutationFn: uploadAvatar,
    onSuccess: () => (queryClient.invalidateQueries({ queryKey: qk.me.profile }), toast.success('Đã cập nhật ảnh đại diện')),
    onError: (e) => toast.error(getErrorMessage(e)),
  });
  const dropAvatar = useMutation({
    mutationFn: removeAvatar,
    onSuccess: () => (queryClient.invalidateQueries({ queryKey: qk.me.profile }), toast.success('Đã xóa ảnh đại diện')),
    onError: (e) => toast.error(getErrorMessage(e)),
  });
  const onPickAvatar = (f: File | undefined) => {
    if (!f) return;
    const err = checkImageFile(f);
    if (err) toast.error(err);
    else avatar.mutate(f);
    if (fileRef.current) fileRef.current.value = '';
  };

  const { errors } = form.formState;
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
      <Card className="flex flex-col items-center text-center">
        <div className="relative">
          <div className="flex size-28 items-center justify-center overflow-hidden rounded-full bg-brand-100 text-3xl font-bold text-brand-700">
            {profile.avatarUrl ? <img src={profile.avatarUrl} alt="Ảnh đại diện" className="size-full object-cover" /> : profile.fullName.trim().split(/\s+/).pop()?.[0]}
          </div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={avatar.isPending || dropAvatar.isPending}
            aria-busy={avatar.isPending || undefined}
            className="absolute right-0 bottom-0 rounded-full border-2 border-white bg-brand-700 p-2 text-white disabled:opacity-70"
            aria-label={avatar.isPending ? 'Đang tải ảnh lên' : 'Đổi ảnh đại diện'}
          >
            {avatar.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Camera className="size-4" />}
          </button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => onPickAvatar(e.target.files?.[0])} />
        </div>
        <p className="mt-3 font-semibold text-slate-900">{profile.fullName}</p>
        <p className="text-sm text-slate-500">{profile.email}</p>
        <p className="mt-2 text-xs text-slate-400">JPG, PNG, WebP · tối đa 2 MB</p>
        {profile.avatarUrl && (
          <Button size="sm" variant="ghost" className="mt-2 text-red-600" loading={dropAvatar.isPending} disabled={avatar.isPending} onClick={() => dropAvatar.mutate()}>
            <Trash2 className="size-4" aria-hidden="true" /> Xóa ảnh đại diện
          </Button>
        )}
      </Card>

      <Card>
        <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => save.mutate(v))}>
          <FormError message={save.isError ? getErrorMessage(save.error) : null} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Họ và tên" required error={errors.fullName?.message}>
              <Input {...form.register('fullName')} />
            </Field>
            <Field label="Số điện thoại" error={errors.phone?.message}>
              <Input inputMode="tel" placeholder="0912345678" {...form.register('phone')} />
            </Field>
            <Field label="Giới tính" error={errors.gender?.message}>
              <Select {...form.register('gender')}>
                <option value="">— Chọn —</option>
                {options(labels.gender).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
            </Field>
            <Field label="Ngày sinh" error={errors.dob?.message}>
              <Input type="date" max={vnToday()} {...form.register('dob')} />
            </Field>
          </div>
          <Field label="Vị trí / chức danh mong muốn" error={errors.headline?.message}>
            <Input placeholder="Ví dụ: Kế toán tổng hợp" {...form.register('headline')} />
          </Field>
          <Field label="Nơi ở">
            <div>
              <Controller
                control={form.control}
                name="provinceId"
                render={({ field }) => (
                  <LocationSelect
                    provinceId={field.value}
                    wardId={form.getValues('wardId')}
                    onChange={(v) => {
                      field.onChange(v.provinceId);
                      form.setValue('wardId', v.wardId, { shouldDirty: true });
                    }}
                  />
                )}
              />
            </div>
          </Field>
          <Field label="Địa chỉ chi tiết" error={errors.address?.message}>
            <Input placeholder="Số nhà, tên đường" {...form.register('address')} />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Số năm kinh nghiệm" error={errors.yearsExp?.message}>
              <Input type="number" min={0} max={50} {...form.register('yearsExp')} />
            </Field>
            <Field label="Mức lương mong muốn (VNĐ/tháng)" error={errors.desiredSalary?.message}>
              <Input type="number" min={0} step={500000} {...form.register('desiredSalary')} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <Checkbox {...form.register('openToWork')} /> Tôi đang tìm việc (cho phép nhà tuyển dụng thấy hồ sơ)
          </label>
          <div className="flex justify-end">
            <Button type="submit" loading={save.isPending}>Lưu thay đổi</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
