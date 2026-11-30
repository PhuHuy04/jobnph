import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, ShieldAlert, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { deleteMyAccount, exportMyData } from '@/api/endpoints/account';
import { getErrorMessage } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { Card, PageTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SectionTitle } from '@/components/ui/section';
import { downloadBlob } from '@/lib/download-blob';
import { labels } from '@/lib/labels';
import { useAuthStore } from '@/stores/auth-store';

const CONFIRM_TEXT = 'XOA TAI KHOAN';

/** /ung-vien/tai-khoan, /nha-tuyen-dung/tai-khoan — dữ liệu cá nhân: tải về, xóa tài khoản. */
export function AccountPage() {
  const user = useAuthStore((s) => s.user);
  const [open, setOpen] = useState(false);
  const exportData = useMutation({
    mutationFn: exportMyData,
    onSuccess: (blob) => {
      downloadBlob(blob, 'jobnph-du-lieu-cua-toi.json');
      toast.success('Đã tải dữ liệu của bạn');
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });
  if (!user) return null;
  return (
    <div className="space-y-6">
      <PageTitle title="Tài khoản & dữ liệu" description="Quản lý dữ liệu cá nhân của bạn trên JobNPH." />
      <Card as="section" className="space-y-2 p-5">
        <SectionTitle as="h2" size="sm">Thông tin đăng nhập</SectionTitle>
        <p className="text-sm text-slate-700">Email: <strong className="break-all">{user.email}</strong></p>
        <p className="text-sm text-slate-700">Vai trò: {labels.role[user.role]}</p>
      </Card>
      <Card as="section" className="space-y-3 p-5">
        <SectionTitle as="h2" size="sm">Tải dữ liệu của tôi</SectionTitle>
        <p className="text-sm text-slate-600">
          Một file JSON gồm thông tin tài khoản, hồ sơ, CV, việc đã ứng tuyển, việc đã lưu, công ty theo dõi, đánh giá và
          thông báo. File CV/ảnh tải trực tiếp ở trang tương ứng.
        </p>
        <Button variant="outline" loading={exportData.isPending} onClick={() => exportData.mutate()}>
          <Download className="size-4" /> Tải dữ liệu (JSON)
        </Button>
      </Card>
      <Card as="section" className="space-y-3 border-red-200 p-5">
        <SectionTitle as="h2" size="sm" className="text-red-700">Xóa tài khoản</SectionTitle>
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
          <li>Xóa ngay và <strong>không khôi phục được</strong>. Bạn sẽ bị đăng xuất khỏi mọi thiết bị.</li>
          {user.role === 'CANDIDATE' ? (
            <li>
              Hồ sơ, CV, ảnh, việc đã lưu, công ty theo dõi và đánh giá bị xóa. Hồ sơ ứng tuyển đang xử lý chuyển thành
              &quot;Đã rút&quot;; nhà tuyển dụng không còn xem được CV và thư giới thiệu của bạn.
            </li>
          ) : (
            <li>Bạn rời khỏi công ty; các tin đang tuyển hoặc chờ duyệt của công ty bị đóng. Thông tin công ty được giữ lại.</li>
          )}
          <li>Email này có thể dùng để đăng ký tài khoản mới về sau.</li>
        </ul>
        <p className="text-sm text-slate-600">
          Xem thêm: <Link to="/chinh-sach-bao-mat" className="text-brand-700 underline">Chính sách bảo mật</Link>.
        </p>
        <Button variant="danger" onClick={() => setOpen(true)}>
          <Trash2 className="size-4" /> Xóa tài khoản
        </Button>
      </Card>
      <DeleteAccountDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}

function DeleteAccountDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const queryClient = useQueryClient();
  const del = useMutation({
    mutationFn: () => deleteMyAccount(password),
    onSuccess: () => {
      // clear('/'): route bảo vệ đưa về trang chủ (không phải trang đăng nhập) — kể cả khi phiên bị
      // xóa ở nơi khác trước (vd socket bị ngắt) hay trang chủ còn đang tải.
      useAuthStore.getState().clear('/');
      queryClient.clear();
      toast.success('Tài khoản của bạn đã được xóa');
    },
  });
  const ready = password.length > 0 && confirm.trim().toUpperCase() === CONFIRM_TEXT;
  const close = (o: boolean) => {
    if (del.isPending) return;
    onOpenChange(o);
    if (!o) {
      setPassword('');
      setConfirm('');
      del.reset();
    }
  };
  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title="Xóa tài khoản vĩnh viễn?"
      description="Thao tác này không hoàn tác được."
      footer={
        <>
          <Button variant="outline" onClick={() => close(false)} disabled={del.isPending}>Hủy</Button>
          <Button variant="danger" disabled={!ready} loading={del.isPending} onClick={() => del.mutate()}>
            Xóa vĩnh viễn
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (ready && !del.isPending) del.mutate();
        }}
      >
        <div className="flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          <ShieldAlert className="size-5 shrink-0" aria-hidden="true" />
          <span>Toàn bộ dữ liệu cá nhân của bạn sẽ bị xóa ngay lập tức.</span>
        </div>
        <Field label="Mật khẩu hiện tại" required error={del.isError ? getErrorMessage(del.error) : undefined}>
          <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Field label={<>Gõ <strong>{CONFIRM_TEXT}</strong> để xác nhận</>} required>
          <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
        </Field>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Dialog>
  );
}
