import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { createSkill, deleteSkill, updateSkill } from '@/api/endpoints/admin';
import { getSkills } from '@/api/endpoints/catalog';
import { getErrorMessage } from '@/api/errors';
import { qk } from '@/api/query-keys';
import type { Skill } from '@/api/schemas/catalog';
import { Button } from '@/components/ui/button';
import { PageTitle } from '@/components/ui/card';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';

export function AdminSkillsPage() {
  const queryClient = useQueryClient();
  const [q, setQ] = useState('');
  const skills = useQuery({ queryKey: qk.catalog.skills(q.trim()), queryFn: () => getSkills(q.trim()) });
  const [editing, setEditing] = useState<Skill | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Skill | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['catalog', 'skills'] });

  return (
    <div>
      <PageTitle title="Kỹ năng" actions={<Button onClick={() => setEditing('new')}><Plus className="size-4" /> Thêm kỹ năng</Button>} />
      <Input type="search" aria-label="Tìm kỹ năng" placeholder="Tìm kỹ năng (hiển thị tối đa 20 kết quả)…" value={q} onChange={(e) => setQ(e.target.value)} className="mb-4" />
      {skills.isPending ? (
        <LoadingState rows={3} />
      ) : skills.isError ? (
        <ErrorState error={skills.error} onRetry={() => skills.refetch()} />
      ) : skills.data.length === 0 ? (
        <EmptyState title="Không có kỹ năng phù hợp" />
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {skills.data.map((s) => (
            <li key={s.id} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-2">
              <span className="text-sm font-medium text-slate-800">{s.name}</span>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" aria-label={`Sửa ${s.name}`} onClick={() => setEditing(s)}><Pencil className="size-4" /></Button>
                <Button size="icon" variant="ghost" className="text-red-600" aria-label={`Xóa ${s.name}`} onClick={() => setDeleting(s)}><Trash2 className="size-4" /></Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && <SkillDialog skill={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onDone={refresh} />}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Xóa kỹ năng "${deleting?.name ?? ''}"?`}
        confirmLabel="Xóa"
        danger
        onConfirm={async () => {
          await deleteSkill(deleting!.id);
          toast.success('Đã xóa kỹ năng');
          refresh();
        }}
      />
    </div>
  );
}

function SkillDialog({ skill, onClose, onDone }: { skill: Skill | null; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(skill?.name ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const n = name.trim();
    if (n.length < 1 || n.length > 50) return setError('Tên kỹ năng từ 1 đến 50 ký tự');
    setBusy(true);
    try {
      if (skill) await updateSkill(skill.id, n);
      else await createSkill(n);
      toast.success('Đã lưu');
      onDone();
      onClose();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={skill ? 'Sửa kỹ năng' : 'Thêm kỹ năng'} footer={<><Button variant="outline" onClick={onClose}>Hủy</Button><Button loading={busy} onClick={save}>Lưu</Button></>}>
      <Field label="Tên kỹ năng" error={error ?? undefined}>
        <Input value={name} maxLength={50} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
      </Field>
    </Dialog>
  );
}
