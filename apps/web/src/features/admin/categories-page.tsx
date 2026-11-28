import { useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { createCategory, deleteCategory, updateCategory } from '@/api/endpoints/admin';
import { getErrorMessage } from '@/api/errors';
import { qk } from '@/api/query-keys';
import type { Category } from '@/api/schemas/catalog';
import { Button } from '@/components/ui/button';
import { PageTitle } from '@/components/ui/card';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useCategories } from '@/hooks/use-catalog';

type Editing = { mode: 'create'; parentId?: number; parentName?: string } | { mode: 'rename'; category: Category } | null;

/** Ngành nghề dạng cây 2 cấp. Đổi xong làm mới cache danh mục dùng chung (bộ lọc, form tin). */
export function AdminCategoriesPage() {
  const queryClient = useQueryClient();
  const categories = useCategories();
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: qk.catalog.categories });

  const Actions = ({ c, isRoot }: { c: Category; isRoot: boolean }) => (
    <div className="flex gap-1">
      {isRoot && (
        <Button size="sm" variant="ghost" aria-label={`Thêm ngành con cho ${c.name}`} onClick={() => setEditing({ mode: 'create', parentId: c.id, parentName: c.name })}>
          <Plus className="size-4" /> <span className="hidden sm:inline">Thêm ngành con</span>
        </Button>
      )}
      <Button size="icon" variant="ghost" aria-label={`Đổi tên ${c.name}`} onClick={() => setEditing({ mode: 'rename', category: c })}><Pencil className="size-4" /></Button>
      <Button size="icon" variant="ghost" className="text-red-600" aria-label={`Xóa ${c.name}`} onClick={() => setDeleting(c)}><Trash2 className="size-4" /></Button>
    </div>
  );

  return (
    <div>
      <PageTitle title="Ngành nghề" description="Cây 2 cấp. Không xóa được ngành còn ngành con hoặc đang được tin tuyển dụng sử dụng." actions={<Button onClick={() => setEditing({ mode: 'create' })}><Plus className="size-4" /> Thêm ngành cấp 1</Button>} />
      {categories.isPending ? (
        <LoadingState rows={5} />
      ) : categories.isError ? (
        <ErrorState error={categories.error} onRetry={() => categories.refetch()} />
      ) : (
        <ul className="space-y-2">
          {categories.data.map((c) => (
            <li key={c.id} className="rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between gap-2 px-4 py-2.5">
                <span className="font-medium text-slate-900">{c.name}</span>
                <Actions c={c} isRoot />
              </div>
              {c.children.length > 0 && (
                <ul className="border-t border-slate-100 py-1 pl-8">
                  {c.children.map((ch) => (
                    <li key={ch.id} className="flex items-center justify-between gap-2 py-1.5 pr-4 text-sm">
                      <span className="text-slate-700">{ch.name}</span>
                      <Actions c={ch} isRoot={false} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      {editing && <CategoryDialog editing={editing} onClose={() => setEditing(null)} onDone={refresh} />}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Xóa ngành "${deleting?.name ?? ''}"?`}
        confirmLabel="Xóa ngành"
        danger
        onConfirm={async () => {
          await deleteCategory(deleting!.id);
          toast.success('Đã xóa ngành nghề');
          refresh();
        }}
      />
    </div>
  );
}

function CategoryDialog({ editing, onClose, onDone }: { editing: NonNullable<Editing>; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(editing.mode === 'rename' ? editing.category.name : '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const title = editing.mode === 'rename' ? 'Đổi tên ngành' : editing.parentName ? `Thêm ngành con cho "${editing.parentName}"` : 'Thêm ngành cấp 1';
  const save = async () => {
    const n = name.trim();
    if (n.length < 2 || n.length > 100) return setError('Tên ngành từ 2 đến 100 ký tự');
    setBusy(true);
    try {
      if (editing.mode === 'rename') await updateCategory(editing.category.id, { name: n });
      else await createCategory(editing.parentId ? { name: n, parentId: editing.parentId } : { name: n });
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
    <Dialog open onOpenChange={(o) => !o && onClose()} title={title} footer={<><Button variant="outline" onClick={onClose}>Hủy</Button><Button loading={busy} onClick={save}>Lưu</Button></>}>
      <Field label="Tên ngành" error={error ?? undefined}>
        <Input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
      </Field>
    </Dialog>
  );
}
