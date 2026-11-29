import { Plus, Trash2 } from 'lucide-react';
import { LocationSelect } from '@/components/shared/location-select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { emptyAddress, type AddressDraft } from './addresses';


/** Danh sách chi nhánh (1–10). Kiểm tra hợp lệ bằng addressesSchema ở nơi gọi. */
export function AddressesEditor({ value, onChange, errors, disabled }: { value: AddressDraft[]; onChange: (v: AddressDraft[]) => void; errors?: string[]; disabled?: boolean }) {
  const set = (i: number, patch: Partial<AddressDraft>) => onChange(value.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  return (
    <div className="space-y-2">
      {value.map((a, i) => (
        <div key={i} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <LocationSelect idPrefix={`addr-${i}`} provinceId={a.provinceId} wardId={a.wardId} onChange={(v) => set(i, v)} />
          <Input aria-label={`Địa chỉ chi tiết ${i + 1}`} placeholder="Số nhà, tên đường, tòa nhà" value={a.addressDetail} disabled={disabled} onChange={(e) => set(i, { addressDetail: e.target.value })} />
          <Button size="icon" variant="ghost" className="text-red-600" disabled={disabled || value.length <= 1} aria-label={`Xóa địa chỉ ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>
            <Trash2 className="size-4" />
          </Button>
          {errors?.[i] && <p role="alert" className="text-sm text-red-600 md:col-span-3">{errors[i]}</p>}
        </div>
      ))}
      <Button size="sm" variant="outline" disabled={disabled || value.length >= 10} onClick={() => onChange([...value, emptyAddress()])}>
        <Plus className="size-4" /> Thêm địa chỉ
      </Button>
    </div>
  );
}
