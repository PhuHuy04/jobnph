import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useState } from 'react';
import { getSkills } from '@/api/endpoints/catalog';
import { qk } from '@/api/query-keys';
import type { Skill } from '@/api/schemas/catalog';
import { Input } from '@/components/ui/input';

const MAX = 10;

/** Chọn kỹ năng: gõ để tìm, bấm để thêm (tối đa 10). Nhớ tên các kỹ năng đã chọn để hiện chip. */
export function SkillsPicker({ value, onChange, initialSkills = [] }: { value: number[]; onChange: (ids: number[]) => void; initialSkills?: Skill[] }) {
  const [q, setQ] = useState('');
  const [known, setKnown] = useState<Record<number, string>>(() => Object.fromEntries(initialSkills.map((s) => [s.id, s.name])));
  const results = useQuery({ queryKey: qk.catalog.skills(q.trim()), queryFn: () => getSkills(q.trim()), staleTime: 60_000 });
  const add = (s: Skill) => {
    if (value.includes(s.id) || value.length >= MAX) return;
    setKnown((k) => ({ ...k, [s.id]: s.name }));
    onChange([...value, s.id]);
    setQ('');
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {value.map((id) => (
          <span key={id} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">
            {known[id] ?? `#${id}`}
            <button type="button" aria-label={`Bỏ kỹ năng ${known[id] ?? id}`} onClick={() => onChange(value.filter((x) => x !== id))}>
              <X className="size-3" />
            </button>
          </span>
        ))}
        {value.length === 0 && <span className="text-sm text-slate-400">Chưa chọn kỹ năng nào</span>}
      </div>
      <Input aria-label="Tìm kỹ năng" placeholder={value.length >= MAX ? 'Đã đủ 10 kỹ năng' : 'Gõ để tìm kỹ năng…'} value={q} disabled={value.length >= MAX} onChange={(e) => setQ(e.target.value)} />
      {q.trim() && (
        <div className="flex flex-wrap gap-1.5">
          {results.data?.filter((s) => !value.includes(s.id)).slice(0, 12).map((s) => (
            <button key={s.id} type="button" onClick={() => add(s)} className="rounded-full border border-slate-300 px-2.5 py-1 text-xs hover:border-brand-500 hover:text-brand-700">
              + {s.name}
            </button>
          ))}
          {results.data?.length === 0 && <span className="text-xs text-slate-500">Không tìm thấy kỹ năng</span>}
        </div>
      )}
    </div>
  );
}
