import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useFieldArray, type FieldPath, type UseFormReturn } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import type { CvBuilderForm } from './schema';

/** Form của trang = tên CV + mẫu + nội dung CV (cv.*). */
export type PageForm = { title: string; template: 'classic' | 'modern' | 'minimal'; cv: CvBuilderForm };
type F = UseFormReturn<PageForm, unknown, unknown>;

/** Lỗi của 1 ô theo đường dẫn "cv.experiences.0.company". */
function errorAt(form: F, path: string): string | undefined {
  let cur: unknown = form.formState.errors;
  for (const k of path.split('.')) cur = (cur as Record<string, unknown> | undefined)?.[k];
  return (cur as { message?: string } | undefined)?.message;
}

function Text({ form, name, label, required, type = 'text', placeholder, hint }: { form: F; name: FieldPath<PageForm>; label: string; required?: boolean; type?: string; placeholder?: string; hint?: string }) {
  return (
    <Field label={label} required={required} error={errorAt(form, name)} hint={hint}>
      <Input type={type} placeholder={placeholder} {...form.register(name)} />
    </Field>
  );
}

function Area({ form, name, label, rows = 3 }: { form: F; name: FieldPath<PageForm>; label: string; rows?: number }) {
  return (
    <Field label={label} error={errorAt(form, name)}>
      <Textarea rows={rows} {...form.register(name)} />
    </Field>
  );
}

export function PersonalSection({ form }: { form: F }) {
  return (
    <Card>
      <h2 className="mb-4 font-semibold text-slate-900">Thông tin cá nhân</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Text form={form} name="cv.personal.fullName" label="Họ và tên" required />
        <Text form={form} name="cv.personal.title" label="Chức danh" placeholder="Ví dụ: Kế toán tổng hợp" />
        <Text form={form} name="cv.personal.email" label="Email" required type="email" />
        <Text form={form} name="cv.personal.phone" label="Số điện thoại" />
        <Text form={form} name="cv.personal.dob" label="Ngày sinh" type="date" />
        <Text form={form} name="cv.personal.website" label="Website / LinkedIn" placeholder="https://" />
        <div className="sm:col-span-2"><Text form={form} name="cv.personal.address" label="Địa chỉ" /></div>
        <div className="sm:col-span-2"><Area form={form} name="cv.objective" label="Mục tiêu nghề nghiệp" rows={3} /></div>
      </div>
    </Card>
  );
}

type ListName = 'cv.experiences' | 'cv.educations' | 'cv.skills' | 'cv.projects';
const EMPTY: Record<ListName, object> = {
  'cv.experiences': { company: '', position: '', startDate: '', endDate: '', description: '' },
  'cv.educations': { school: '', major: '', startDate: '', endDate: '', description: '' },
  'cv.skills': { name: '', level: 3 },
  'cv.projects': { name: '', role: '', startDate: '', endDate: '', description: '', link: '' },
};

/** Danh sách lặp (kinh nghiệm, học vấn, kỹ năng, dự án): thêm, xóa, đổi thứ tự lên/xuống. */
export function ListSection({ form, name, title, addLabel, max, item }: {
  form: F; name: ListName; title: string; addLabel: string; max: number;
  item: (base: `${ListName}.${number}`) => React.ReactNode;
}) {
  const { fields, append, remove, move } = useFieldArray({ control: form.control, name: name as never });
  const listError = errorAt(form, name);
  return (
    <Card>
      <h2 className="mb-4 font-semibold text-slate-900">{title}</h2>
      <div className="space-y-4">
        {fields.map((f, i) => (
          <fieldset key={f.id} className="rounded-lg border border-slate-200 p-3">
            <legend className="sr-only">{`${title} ${i + 1}`}</legend>
            {item(`${name}.${i}`)}
            <div className="mt-2 flex justify-end gap-1">
              <Button size="sm" variant="ghost" aria-label="Lên trên" disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp className="size-4" /></Button>
              <Button size="sm" variant="ghost" aria-label="Xuống dưới" disabled={i === fields.length - 1} onClick={() => move(i, i + 1)}><ArrowDown className="size-4" /></Button>
              <Button size="sm" variant="ghost" className="text-red-600" aria-label="Xóa mục này" onClick={() => remove(i)}><Trash2 className="size-4" /></Button>
            </div>
          </fieldset>
        ))}
      </div>
      {listError && <p role="alert" className="mt-2 text-sm text-red-600">{listError}</p>}
      <Button variant="outline" size="sm" className="mt-3" disabled={fields.length >= max} onClick={() => append(EMPTY[name] as never)}>
        <Plus className="size-4" /> {addLabel}
      </Button>
    </Card>
  );
}

export function ExperienceFields({ form, base }: { form: F; base: string }) {
  const n = (k: string) => `${base}.${k}` as FieldPath<PageForm>;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Text form={form} name={n('company')} label="Công ty" required />
      <Text form={form} name={n('position')} label="Vị trí" required />
      <Text form={form} name={n('startDate')} label="Từ tháng" type="month" required />
      <Text form={form} name={n('endDate')} label="Đến tháng" type="month" hint="Để trống nếu vẫn đang làm" />
      <div className="sm:col-span-2"><Area form={form} name={n('description')} label="Mô tả công việc" /></div>
    </div>
  );
}

export function EducationFields({ form, base }: { form: F; base: string }) {
  const n = (k: string) => `${base}.${k}` as FieldPath<PageForm>;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Text form={form} name={n('school')} label="Trường" required />
      <Text form={form} name={n('major')} label="Chuyên ngành" required />
      <Text form={form} name={n('startDate')} label="Từ tháng" type="month" required />
      <Text form={form} name={n('endDate')} label="Đến tháng" type="month" hint="Để trống nếu vẫn đang học" />
      <div className="sm:col-span-2"><Area form={form} name={n('description')} label="Ghi chú (thành tích, GPA…)" rows={2} /></div>
    </div>
  );
}

export function SkillFields({ form, base }: { form: F; base: string }) {
  const n = (k: string) => `${base}.${k}` as FieldPath<PageForm>;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
      <Text form={form} name={n('name')} label="Kỹ năng" required />
      <Field label="Mức độ" error={errorAt(form, n('level'))}>
        <Select {...form.register(n('level'))}>
          {[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>{l} / 5</option>)}
        </Select>
      </Field>
    </div>
  );
}

export function ProjectFields({ form, base }: { form: F; base: string }) {
  const n = (k: string) => `${base}.${k}` as FieldPath<PageForm>;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Text form={form} name={n('name')} label="Tên dự án" required />
      <Text form={form} name={n('role')} label="Vai trò" />
      <Text form={form} name={n('startDate')} label="Từ tháng" type="month" />
      <Text form={form} name={n('endDate')} label="Đến tháng" type="month" />
      <div className="sm:col-span-2"><Text form={form} name={n('link')} label="Link dự án" placeholder="https://" /></div>
      <div className="sm:col-span-2"><Area form={form} name={n('description')} label="Mô tả dự án" /></div>
    </div>
  );
}
