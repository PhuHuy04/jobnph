import type { Ref, SelectHTMLAttributes } from 'react';
import { Select } from '@/components/ui/input';
import { useCategories } from '@/hooks/use-catalog';

/** Chọn ngành nghề 2 cấp: ngành cha là nhóm (optgroup) và cũng chọn được. */
export function CategorySelect({ placeholder = 'Tất cả ngành nghề', ...props }: SelectHTMLAttributes<HTMLSelectElement> & { placeholder?: string; ref?: Ref<HTMLSelectElement> }) {
  const { data } = useCategories();
  return (
    <Select {...props}>
      <option value="">{placeholder}</option>
      {data?.map((c) =>
        c.children.length ? (
          <optgroup key={c.id} label={c.name}>
            <option value={c.id}>{c.name} (tất cả)</option>
            {c.children.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.name}
              </option>
            ))}
          </optgroup>
        ) : (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ),
      )}
    </Select>
  );
}
