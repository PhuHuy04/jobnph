import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, type FieldNamesMarkedBoolean } from 'react-hook-form';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { labels, options } from '@/lib/labels';
import { companyFormSchema, type CompanyFormInput, type CompanyFormValues } from '@/lib/validation';
import type { ReactNode } from 'react';

type Props = {
  initial?: CompanyFormInput;
  disabled?: boolean;
  /** Phần thêm vào giữa form (vd editor địa chỉ khi tạo mới) */
  extra?: ReactNode;
  footer: (submitting: boolean) => ReactNode;
  onSubmit: (v: CompanyFormValues, dirty: Partial<FieldNamesMarkedBoolean<CompanyFormInput>>) => Promise<unknown> | void;
};

const EMPTY: CompanyFormInput = { taxCode: '', name: '', size: '', website: '', email: '', phone: '', description: '' };

export function CompanyForm({ initial, disabled, extra, footer, onSubmit }: Props) {
  const form = useForm<CompanyFormInput, unknown, CompanyFormValues>({ resolver: zodResolver(companyFormSchema), defaultValues: initial ?? EMPTY });
  const { errors, isSubmitting, dirtyFields } = form.formState;
  return (
    <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => onSubmit(v, dirtyFields))}>
      <fieldset disabled={disabled} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Tên công ty" required error={errors.name?.message}>
            <Input {...form.register('name')} />
          </Field>
          <Field label="Mã số thuế" required error={errors.taxCode?.message}>
            <Input inputMode="numeric" placeholder="10 hoặc 13 chữ số" {...form.register('taxCode')} />
          </Field>
          <Field label="Quy mô" error={errors.size?.message}>
            <Select {...form.register('size')}>
              <option value="">— Chọn quy mô —</option>
              {options(labels.companySize).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </Field>
          <Field label="Website" error={errors.website?.message}>
            <Input placeholder="https://congty.vn" {...form.register('website')} />
          </Field>
          <Field label="Email tuyển dụng" error={errors.email?.message}>
            <Input type="email" {...form.register('email')} />
          </Field>
          <Field label="Số điện thoại" error={errors.phone?.message}>
            <Input inputMode="tel" {...form.register('phone')} />
          </Field>
        </div>
        <Field label="Giới thiệu công ty">
          <Controller control={form.control} name="description" render={({ field }) => <RichTextEditor label="Giới thiệu công ty" value={(field.value as string) ?? ''} onChange={field.onChange} />} />
        </Field>
      </fieldset>
      {extra}
      {footer(isSubmitting)}
    </form>
  );
}
