import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { Controller, useFieldArray, useForm, useWatch, type FieldNamesMarkedBoolean } from 'react-hook-form';
import type { Skill } from '@/api/schemas/catalog';
import { CategorySelect } from '@/components/shared/category-select';
import { LocationSelect } from '@/components/shared/location-select';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Checkbox, Input, Select } from '@/components/ui/input';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { labels, options } from '@/lib/labels';
import { jobFormSchema, MAX_DUE_DAYS, type JobFormInput, type JobFormValues } from '@/lib/validation';
import { addDays, vnToday } from '@/lib/vn-date';
import { SkillsPicker } from './skills-picker';

export type JobIntent = 'draft' | 'submit';
type Props = {
  mode: 'create' | 'edit';
  initial?: Partial<JobFormInput>;
  initialSkills?: Skill[];
  originalDueDate?: string | null;
  /** Công ty đã VERIFIED và tin đang ở trạng thái cho phép gửi duyệt */
  canSubmitForReview: boolean;
  /** Ở chế độ sửa: có hiện nút "Lưu và gửi duyệt" không (chỉ DRAFT/REJECTED) */
  showSubmitButton?: boolean;
  submitting?: boolean;
  onSubmit: (values: JobFormValues, intent: JobIntent, dirty: Partial<FieldNamesMarkedBoolean<JobFormInput>>) => void;
};

const EMPTY: JobFormInput = {
  categoryId: '',
  title: '',
  description: '',
  requirement: '',
  benefit: '',
  level: 'JUNIOR',
  experienceMin: 0,
  quantity: 1,
  salaryMin: '',
  salaryMax: '',
  salaryNegotiable: false,
  workType: 'FULL_TIME',
  qualification: '',
  workingTime: '',
  dueDate: '',
  locations: [{ provinceId: undefined as unknown as number, address: '' }],
  skillIds: [],
};

export function JobForm({ mode, initial, initialSkills, originalDueDate, canSubmitForReview, showSubmitButton = true, submitting, onSubmit }: Props) {
  const today = vnToday();
  const form = useForm<JobFormInput, unknown, JobFormValues>({
    resolver: zodResolver(jobFormSchema(today, { originalDueDate })),
    defaultValues: { ...EMPTY, ...initial },
  });
  const locations = useFieldArray({ control: form.control, name: 'locations' });
  const negotiable = useWatch({ control: form.control, name: 'salaryNegotiable' });
  const { errors, dirtyFields } = form.formState;
  const submitWith = (intent: JobIntent) => form.handleSubmit((v) => onSubmit(v, intent, dirtyFields));

  return (
    <form noValidate onSubmit={submitWith('draft')} className="space-y-6">
      <Card className="space-y-4">
        <h2 className="font-semibold text-slate-900">Thông tin chung</h2>
        <Field label="Tiêu đề tin" required error={errors.title?.message}>
          <Input placeholder="Ví dụ: Lập trình viên Backend NodeJS" maxLength={150} {...form.register('title')} />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Ngành nghề" required error={errors.categoryId?.message} htmlFor="job-category">
            {/* Controlled (có value): danh sách ngành tải bất đồng bộ → React đặt lại lựa chọn khi option xuất hiện */}
            <Controller
              control={form.control}
              name="categoryId"
              render={({ field }) => (
                <CategorySelect id="job-category" aria-invalid={errors.categoryId ? true : undefined} placeholder="— Chọn ngành nghề —" name={field.name} ref={field.ref} value={String(field.value ?? '')} onChange={(e) => field.onChange(e.target.value)} onBlur={field.onBlur} />
              )}
            />
          </Field>
          <Field label="Cấp bậc" required error={errors.level?.message}>
            <Select {...form.register('level')}>
              {options(labels.jobLevel).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </Field>
          <Field label="Hình thức làm việc" required error={errors.workType?.message}>
            <Select {...form.register('workType')}>
              {options(labels.workType).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </Field>
          <Field label="Kinh nghiệm tối thiểu (năm)" required error={errors.experienceMin?.message}>
            <Input type="number" min={0} max={20} {...form.register('experienceMin')} />
          </Field>
          <Field label="Số lượng tuyển" required error={errors.quantity?.message}>
            <Input type="number" min={1} max={999} {...form.register('quantity')} />
          </Field>
          <Field label="Hạn nộp hồ sơ" required error={errors.dueDate?.message} hint={`Từ ngày mai đến tối đa ${MAX_DUE_DAYS} ngày (giờ Việt Nam)`}>
            <Input type="date" min={addDays(today, 1)} max={addDays(today, MAX_DUE_DAYS)} {...form.register('dueDate')} />
          </Field>
          <Field label="Học vấn" error={errors.qualification?.message}>
            <Input placeholder="Ví dụ: Đại học" {...form.register('qualification')} />
          </Field>
          <Field label="Thời gian làm việc" error={errors.workingTime?.message}>
            <Input placeholder="Ví dụ: Thứ 2 - Thứ 6, 8:00 - 17:00" {...form.register('workingTime')} />
          </Field>
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold text-slate-900">Mức lương</h2>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <Checkbox
            {...form.register('salaryNegotiable', {
              onChange: (e) => {
                if (e.target.checked) {
                  form.setValue('salaryMin', '', { shouldDirty: true });
                  form.setValue('salaryMax', '', { shouldDirty: true });
                }
              },
            })}
          />
          Thỏa thuận
        </label>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Lương tối thiểu (VNĐ)" error={errors.salaryMin?.message}>
            <Input type="number" min={0} step={500000} disabled={negotiable} {...form.register('salaryMin')} />
          </Field>
          <Field label="Lương tối đa (VNĐ)" error={errors.salaryMax?.message}>
            <Input type="number" min={0} step={500000} disabled={negotiable} {...form.register('salaryMax')} />
          </Field>
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="font-semibold text-slate-900">Nội dung</h2>
        <Field label="Mô tả công việc" required error={errors.description?.message}>
          <Controller control={form.control} name="description" render={({ field }) => <RichTextEditor label="Mô tả công việc" value={field.value} onChange={field.onChange} invalid={!!errors.description} />} />
        </Field>
        <Field label="Yêu cầu ứng viên">
          <Controller control={form.control} name="requirement" render={({ field }) => <RichTextEditor label="Yêu cầu ứng viên" value={(field.value as string) ?? ''} onChange={field.onChange} />} />
        </Field>
        <Field label="Quyền lợi">
          <Controller control={form.control} name="benefit" render={({ field }) => <RichTextEditor label="Quyền lợi" value={(field.value as string) ?? ''} onChange={field.onChange} />} />
        </Field>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Nơi làm việc</h2>
          <Button size="sm" variant="outline" disabled={locations.fields.length >= 5} onClick={() => locations.append({ provinceId: undefined as unknown as number, address: '' })}>
            <Plus className="size-4" /> Thêm nơi làm việc
          </Button>
        </div>
        {errors.locations?.root?.message && <p role="alert" className="text-sm text-red-600">{errors.locations.root.message}</p>}
        {errors.locations?.message && <p role="alert" className="text-sm text-red-600">{errors.locations.message}</p>}
        {locations.fields.map((f, i) => (
          <div key={f.id} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <Controller
              control={form.control}
              name={`locations.${i}.provinceId`}
              render={({ field }) => (
                <div>
                  <LocationSelect
                    idPrefix={`loc-${i}`}
                    provinceId={field.value}
                    wardId={form.getValues(`locations.${i}.wardId`)}
                    invalid={!!errors.locations?.[i]?.provinceId}
                    onChange={(v) => {
                      field.onChange(v.provinceId);
                      form.setValue(`locations.${i}.wardId`, v.wardId, { shouldDirty: true });
                    }}
                  />
                  {errors.locations?.[i]?.provinceId && <p role="alert" className="mt-1 text-sm text-red-600">{errors.locations[i].provinceId.message}</p>}
                </div>
              )}
            />
            <Field error={errors.locations?.[i]?.address?.message}>
              <Input aria-label={`Địa chỉ nơi làm việc ${i + 1}`} placeholder="Số nhà, tên đường, tòa nhà" {...form.register(`locations.${i}.address`)} />
            </Field>
            <Button size="icon" variant="ghost" className="text-red-600" disabled={locations.fields.length <= 1} onClick={() => locations.remove(i)} aria-label={`Xóa nơi làm việc ${i + 1}`}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold text-slate-900">Kỹ năng (tối đa 10)</h2>
        <Controller control={form.control} name="skillIds" render={({ field }) => <SkillsPicker value={field.value} onChange={field.onChange} initialSkills={initialSkills} />} />
        {errors.skillIds?.message && <p role="alert" className="text-sm text-red-600">{errors.skillIds.message}</p>}
      </Card>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        {!canSubmitForReview && showSubmitButton && <p className="mr-auto text-sm text-amber-700">Công ty cần được xác minh trước khi gửi tin đi duyệt. Bạn vẫn có thể lưu nháp.</p>}
        <Button type="submit" variant="outline" loading={submitting}>{mode === 'create' ? 'Lưu nháp' : 'Lưu thay đổi'}</Button>
        {showSubmitButton && (
          <Button variant="accent" disabled={!canSubmitForReview} loading={submitting} onClick={submitWith('submit')}>
            Lưu và gửi duyệt
          </Button>
        )}
      </div>
    </form>
  );
}
