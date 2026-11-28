import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download, Eye, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { getMyProfile } from '@/api/endpoints/candidate';
import { createBuilderCv, getCv, updateBuilderCv } from '@/api/endpoints/cvs';
import { apiStatus, getErrorMessage } from '@/api/errors';
import { qk } from '@/api/query-keys';
import type { CandidateProfile } from '@/api/schemas/candidate';
import { FormError } from '@/features/auth/auth-card';
import { Button } from '@/components/ui/button';
import { Card, PageTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { cn } from '@/lib/cn';
import { CV_TEMPLATES, cvBuilderSchema, toFormValues, type CvBuilderData, type CvTemplate } from './cv-builder/schema';
import { EducationFields, ExperienceFields, ListSection, PersonalSection, ProjectFields, SkillFields, type PageForm } from './cv-builder/sections';

const pageSchema = z.object({
  title: z.string().trim().min(2, 'Tên CV từ 2 đến 100 ký tự').max(100, 'Tên CV từ 2 đến 100 ký tự'),
  template: z.enum(CV_TEMPLATES),
  cv: cvBuilderSchema,
});
type PageValues = z.output<typeof pageSchema>;

const TEMPLATE_INFO: Record<CvTemplate, { name: string; desc: string; preview: string }> = {
  classic: { name: 'Classic', desc: 'Cổ điển, 1 cột', preview: 'bg-white [background-image:linear-gradient(#1e293b_2px,transparent_2px)] [background-size:100%_18px]' },
  modern: { name: 'Modern', desc: 'Hiện đại, cột màu', preview: 'bg-[linear-gradient(90deg,#1c3a9e_34%,#fff_34%)]' },
  minimal: { name: 'Minimal', desc: 'Tối giản, thoáng', preview: 'bg-white [background-image:linear-gradient(90deg,#e2e8f0_1px,transparent_1px)] [background-size:30%_100%]' },
};

/** Nạp riêng thư viện dựng PDF (nặng) chỉ khi cần → trang mở nhanh. */
const renderPdf = async (data: CvBuilderData, template: CvTemplate) => (await import('./cv-builder/render')).renderCvPdf(data, template);

const fromProfile = (p: CandidateProfile | undefined): PageForm => ({
  title: '',
  template: 'modern',
  cv: {
    personal: { fullName: p?.fullName ?? '', title: p?.headline ?? '', email: p?.email ?? '', phone: p?.phone ?? '', address: p?.address ?? '', dob: p?.dob ?? '', website: '' },
    objective: '',
    experiences: [],
    educations: [],
    skills: [],
    projects: [],
  },
});

/** /ung-vien/cv/tao và /ung-vien/cv/:id/sua — tạo CV online, xem trước, xuất PDF. */
export function CvBuilderPage() {
  const params = useParams();
  const id = params.id ? Number(params.id) : null;
  const profile = useQuery({ queryKey: qk.me.profile, queryFn: getMyProfile, enabled: id == null });
  const cv = useQuery({ queryKey: qk.me.cv(id ?? 0), queryFn: () => getCv(id!), enabled: id != null && Number.isInteger(id) });

  const back = (
    <Link to="/ung-vien/cv" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-brand-700">
      <ArrowLeft className="size-4" /> CV của tôi
    </Link>
  );
  let initial: PageForm | null = null;
  if (id == null) {
    if (profile.isPending) return <div>{back}<LoadingState rows={4} /></div>;
    initial = fromProfile(profile.data); // hồ sơ lỗi → vẫn cho tạo với form trống
  } else {
    if (cv.isPending) return <div>{back}<LoadingState rows={4} /></div>;
    if (apiStatus(cv.error) === 404) return <div>{back}<EmptyState title="Không tìm thấy CV" /></div>;
    if (cv.isError) return <div>{back}<ErrorState error={cv.error} onRetry={() => cv.refetch()} /></div>;
    const parsed = cv.data.type === 'BUILDER' ? cvBuilderSchema.safeParse(cv.data.builderData) : null;
    if (!parsed?.success) return <div>{back}<EmptyState title="CV này không sửa được bằng trình tạo CV" description="Chỉ CV tạo online mới mở lại để sửa. CV tải lên (PDF) chỉ đổi tên được." /></div>;
    initial = { title: cv.data.title, template: (CV_TEMPLATES as readonly string[]).includes(cv.data.template ?? '') ? (cv.data.template as CvTemplate) : 'modern', cv: toFormValues(parsed.data) };
  }
  return (
    <div>
      {back}
      <BuilderForm id={id} initial={initial} />
    </div>
  );
}

function BuilderForm({ id, initial }: { id: number | null; initial: PageForm }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const form = useForm<PageForm, unknown, PageValues>({ resolver: zodResolver(pageSchema) as never, defaultValues: initial });
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState<'preview' | 'download' | null>(null);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const save = useMutation({
    mutationFn: async (v: PageValues) => {
      const file = await renderPdf(v.cv, v.template);
      const body = { title: v.title, template: v.template, data: v.cv, file };
      return id == null ? createBuilderCv(body) : updateBuilderCv(id, body);
    },
    onSuccess: () => {
      toast.success(id == null ? 'Đã tạo CV online' : 'Đã cập nhật CV');
      void queryClient.invalidateQueries({ queryKey: qk.me.all });
      navigate('/ung-vien/cv');
    },
  });

  /** Kiểm tra form rồi dựng PDF (dùng cho Xem trước / Tải PDF). */
  const withPdf = (kind: 'preview' | 'download') =>
    form.handleSubmit(async (v) => {
      setBusy(kind);
      try {
        const blob = await renderPdf(v.cv, v.template);
        const url = URL.createObjectURL(blob);
        if (kind === 'preview') setPreview(url);
        else {
          const a = Object.assign(document.createElement('a'), { href: url, download: `${v.title}.pdf` });
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 60_000);
        }
      } catch (e) {
        toast.error(getErrorMessage(e));
      } finally {
        setBusy(null);
      }
    });

  const errors = form.formState.errors;
  const template = useWatch({ control: form.control, name: 'template' });
  return (
    <form noValidate onSubmit={form.handleSubmit((v) => save.mutate(v))}>
      <PageTitle
        title={id == null ? 'Tạo CV online' : 'Sửa CV online'}
        description="Điền thông tin, chọn mẫu, xem trước rồi lưu. CV được xuất PDF để ứng tuyển như CV tải lên."
        actions={
          <>
            <Button variant="outline" loading={busy === 'preview'} onClick={withPdf('preview')}><Eye className="size-4" /> Xem trước</Button>
            <Button variant="outline" loading={busy === 'download'} onClick={withPdf('download')}><Download className="size-4" /> Tải PDF</Button>
            <Button type="submit" loading={save.isPending}><Save className="size-4" /> Lưu CV</Button>
          </>
        }
      />
      <FormError message={save.isError ? getErrorMessage(save.error) : null} />
      {Object.keys(errors).length > 0 && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">Vui lòng kiểm tra lại các ô báo lỗi bên dưới.</p>}
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <PersonalSection form={form as never} />
          <ListSection form={form as never} name="cv.experiences" title="Kinh nghiệm làm việc" addLabel="Thêm kinh nghiệm" max={15} item={(b) => <ExperienceFields form={form as never} base={b} />} />
          <ListSection form={form as never} name="cv.educations" title="Học vấn" addLabel="Thêm học vấn" max={10} item={(b) => <EducationFields form={form as never} base={b} />} />
          <ListSection form={form as never} name="cv.skills" title="Kỹ năng" addLabel="Thêm kỹ năng" max={30} item={(b) => <SkillFields form={form as never} base={b} />} />
          <ListSection form={form as never} name="cv.projects" title="Dự án" addLabel="Thêm dự án" max={15} item={(b) => <ProjectFields form={form as never} base={b} />} />
        </div>
        <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          <Card>
            <Field label="Tên CV" required error={errors.title?.message} hint="Chỉ bạn thấy, để phân biệt các CV">
              <Input maxLength={100} placeholder="Ví dụ: CV Kế toán 2026" {...form.register('title')} />
            </Field>
          </Card>
          <TemplatePicker form={form} value={template} />
        </aside>
      </div>
      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)} title="Xem trước CV" className="max-w-4xl">
        {preview && <iframe src={preview} title="Bản xem trước CV" className="h-[75vh] w-full rounded border border-slate-200" />}
      </Dialog>
    </form>
  );
}

function TemplatePicker({ form, value }: { form: UseFormReturn<PageForm, unknown, PageValues>; value: CvTemplate }) {
  return (
    <Card>
      <fieldset>
        <legend className="mb-3 text-sm font-semibold text-slate-900">Mẫu CV</legend>
        <div className="grid grid-cols-3 gap-2">
          {CV_TEMPLATES.map((t) => (
            <label key={t} className={cn('cursor-pointer rounded-lg border-2 p-1.5 text-center text-xs', value === t ? 'border-brand-600' : 'border-slate-200 hover:border-slate-300')}>
              <input type="radio" value={t} className="sr-only" {...form.register('template')} />
              <span aria-hidden="true" className={cn('mb-1 block aspect-[3/4] rounded border border-slate-200', TEMPLATE_INFO[t].preview)} />
              <span className="font-semibold text-slate-800">{TEMPLATE_INFO[t].name}</span>
              <span className="block text-[10px] text-slate-500">{TEMPLATE_INFO[t].desc}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </Card>
  );
}
