import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { createCompany, removeCover, removeLogo, setAddresses, updateCompany, uploadCover, uploadLogo } from '@/api/endpoints/employer';
import { getErrorMessage } from '@/api/errors';
import { qk } from '@/api/query-keys';
import type { MyCompany } from '@/api/schemas/companies';
import { CompanyStatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, PageTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useMyCompany } from '@/hooks/use-my-company';
import { addressesSchema, type CompanyFormInput, type CompanyFormValues } from '@/lib/validation';
import { useAuthStore } from '@/stores/auth-store';
import { AddressesEditor } from './addresses-editor';
import { emptyAddress, toAddressBody, type AddressDraft } from './addresses';
import { CompanyForm } from './company-form';
import { ImageUploader } from './image-uploader';

/** Lỗi theo từng dòng địa chỉ (null = hợp lệ). */
function checkAddresses(list: AddressDraft[]): string[] | null {
  const r = addressesSchema.safeParse(list.map((a) => ({ ...a, addressDetail: a.addressDetail })));
  if (r.success) return null;
  const errs: string[] = [];
  for (const i of r.error.issues) if (typeof i.path[0] === 'number') errs[i.path[0]] ??= i.message;
  return errs;
}

/** /nha-tuyen-dung/cong-ty — backend gắn link này vào thông báo duyệt/từ chối công ty. */
export function CompanyPage() {
  const company = useMyCompany();
  if (company.isPending) return <LoadingState rows={4} />;
  if (company.isError) return <ErrorState error={company.error} onRetry={() => company.refetch()} />;
  return company.data ? <EditCompany company={company.data} /> : <CreateCompany />;
}

function CreateCompany() {
  const queryClient = useQueryClient();
  const verified = useAuthStore((s) => s.user?.emailVerified ?? false);
  const [addresses, setAddrs] = useState<AddressDraft[]>([emptyAddress()]);
  const [addrErrors, setAddrErrors] = useState<string[]>();
  const [error, setError] = useState<string>();

  const submit = async (v: CompanyFormValues) => {
    const errs = checkAddresses(addresses);
    setAddrErrors(errs ?? undefined);
    if (errs) return;
    try {
      const c = await createCompany({ ...v, addresses: addresses.map(toAddressBody) });
      queryClient.setQueryData(qk.employer.company, c);
      toast.success('Đã gửi hồ sơ công ty, vui lòng chờ quản trị viên xác minh');
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  return (
    <div>
      <PageTitle title="Tạo hồ sơ công ty" description="Sau khi tạo, quản trị viên sẽ xác minh. Chỉ công ty đã xác minh mới gửi tin đi duyệt được." />
      {!verified && <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Bạn cần xác minh email trước khi tạo công ty. Hãy mở email xác minh hoặc bấm "Gửi lại" ở thanh phía trên.</p>}
      <Card>
        {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <CompanyForm
          disabled={!verified}
          onSubmit={submit}
          extra={
            <div>
              <p className="mb-2 text-sm font-medium text-slate-700">Địa chỉ <span className="text-red-500">*</span></p>
              <AddressesEditor value={addresses} onChange={setAddrs} errors={addrErrors} disabled={!verified} />
            </div>
          }
          footer={(busy) => (
            <div className="flex justify-end">
              <Button type="submit" loading={busy} disabled={!verified}>Tạo hồ sơ công ty</Button>
            </div>
          )}
        />
      </Card>
    </div>
  );
}

const toInput = (c: MyCompany): CompanyFormInput => ({
  taxCode: c.taxCode,
  name: c.name,
  size: c.size ?? '',
  website: c.website ?? '',
  email: c.email ?? '',
  phone: c.phone ?? '',
  description: c.description ?? '',
});

function EditCompany({ company: c }: { company: MyCompany }) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: qk.employer.company });
  const [addresses, setAddrs] = useState<AddressDraft[]>(c.addresses.map((a) => ({ provinceId: a.provinceId, wardId: a.wardId ?? undefined, addressDetail: a.addressDetail })));
  const [addrErrors, setAddrErrors] = useState<string[]>();
  const [savingAddr, setSavingAddr] = useState(false);
  const [pending, setPending] = useState<Partial<CompanyFormValues> | null>(null);

  const save = async (body: Partial<CompanyFormValues>) => {
    try {
      await updateCompany(body);
      toast.success('Đã lưu thông tin công ty');
      refresh();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };
  const onSubmit = (v: CompanyFormValues, dirty: Partial<Record<keyof CompanyFormInput, boolean>>) => {
    const body = Object.fromEntries(Object.keys(dirty).filter((k) => dirty[k as keyof CompanyFormInput]).map((k) => [k, v[k as keyof CompanyFormValues] ?? ''])) as Partial<CompanyFormValues>;
    if (!Object.keys(body).length) {
      toast.info('Chưa có thay đổi nào');
      return;
    }
    // Đổi tên/MST của công ty đã xác minh → phải duyệt lại (luật backend)
    if (c.verifyStatus === 'VERIFIED' && (dirty.name || dirty.taxCode)) {
      setPending(body);
      return;
    }
    return save(body);
  };
  const saveAddresses = async () => {
    const errs = checkAddresses(addresses);
    setAddrErrors(errs ?? undefined);
    if (errs) return;
    setSavingAddr(true);
    try {
      await setAddresses(addresses.map(toAddressBody));
      toast.success('Đã lưu địa chỉ');
      refresh();
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setSavingAddr(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageTitle title="Hồ sơ công ty" />
      <Card className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-slate-600">Trạng thái xác minh:</span>
        <CompanyStatusBadge status={c.verifyStatus} />
        {c.verifyStatus === 'PENDING' && <p className="w-full text-sm text-slate-600">Đang chờ duyệt. Quản trị viên sẽ kiểm tra thông tin công ty của bạn.</p>}
        {c.verifyStatus === 'REJECTED' && (
          <div className="w-full rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            <p><strong>Lý do từ chối:</strong> <span>{c.rejectReason}</span></p>
            <p className="mt-1">Sửa thông tin rồi lưu, hồ sơ sẽ tự gửi duyệt lại.</p>
          </div>
        )}
        {c.verifyStatus === 'VERIFIED' && <p className="w-full text-sm text-slate-600">Công ty đã được xác minh. Đổi tên hoặc mã số thuế sẽ phải duyệt lại.</p>}
      </Card>

      <Card className="grid grid-cols-1 gap-6 sm:grid-cols-[auto_minmax(0,1fr)]">
        <ImageUploader label="Logo" url={c.logoUrl} upload={uploadLogo} remove={removeLogo} onDone={refresh} />
        <ImageUploader label="Ảnh bìa" url={c.coverUrl} upload={uploadCover} remove={removeCover} onDone={refresh} wide />
      </Card>

      <Card>
        <h2 className="mb-4 font-semibold text-slate-900">Thông tin công ty</h2>
        <CompanyForm key={c.createdAt + c.verifyStatus} initial={toInput(c)} onSubmit={onSubmit} footer={(busy) => <div className="flex justify-end"><Button type="submit" loading={busy}>Lưu thông tin</Button></div>} />
      </Card>

      <Card>
        <h2 className="mb-4 font-semibold text-slate-900">Địa chỉ ({addresses.length}/10)</h2>
        <AddressesEditor value={addresses} onChange={setAddrs} errors={addrErrors} />
        <div className="mt-3 flex justify-end">
          <Button loading={savingAddr} onClick={saveAddresses}>Lưu địa chỉ</Button>
        </div>
      </Card>

      <ConfirmDialog
        open={!!pending}
        onOpenChange={(o) => !o && setPending(null)}
        title="Công ty sẽ phải duyệt lại"
        description="Bạn đã đổi tên hoặc mã số thuế. Công ty sẽ chuyển về trạng thái chờ duyệt, tạm thời không gửi tin đi duyệt được. Tiếp tục?"
        confirmLabel="Lưu và chờ duyệt lại"
        onConfirm={async () => {
          if (pending) await save(pending);
        }}
      />
    </div>
  );
}
