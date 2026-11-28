import { useState } from 'react';
import { getErrorMessage } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  min: number;
  max: number;
  confirmLabel: string;
  onConfirm: (reason: string) => Promise<unknown>;
};

/** Nhập lý do (từ chối công ty/tin: 10–500; khóa tài khoản: 5–500). Đếm ký tự sau khi bỏ khoảng trắng 2 đầu, giống backend. */
export function ReasonDialog({ open, onOpenChange, title, description, min, max, confirmLabel, onConfirm }: Props) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const len = reason.trim().length;
  const ok = len >= min && len <= max;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm(reason.trim());
      setReason('');
      onOpenChange(false);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Hủy</Button>
          <Button variant="danger" disabled={!ok} loading={busy} onClick={submit}>{confirmLabel}</Button>
        </>
      }
    >
      {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <Field label="Lý do" required hint={<><span>{`${len}/${max}`}</span>{len < min && ` · tối thiểu ${min} ký tự`}</>}>
        <Textarea rows={4} maxLength={max + 50} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
    </Dialog>
  );
}
