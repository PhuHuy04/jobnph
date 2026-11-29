import { Select } from '@/components/ui/input';
import { useProvinces, useWards } from '@/hooks/use-catalog';
import { cn } from '@/lib/cn';

type Props = {
  provinceId?: number;
  wardId?: number;
  onChange: (v: { provinceId?: number; wardId?: number }) => void;
  withWard?: boolean;
  provinceLabel?: string;
  idPrefix?: string;
  invalid?: boolean;
  /** Class cho ô chọn tỉnh và khung bao (vd ô tìm kiếm không viền ở trang chủ). */
  selectClassName?: string;
  className?: string;
};

/** Chọn tỉnh → phường (phân tầng). Đổi tỉnh thì xóa phường đã chọn (phường thuộc tỉnh cũ). */
export function LocationSelect({ provinceId, wardId, onChange, withWard = true, provinceLabel = 'Tỉnh/Thành phố', idPrefix = 'loc', invalid, selectClassName, className }: Props) {
  const provinces = useProvinces();
  const wards = useWards(withWard ? provinceId : undefined);
  const num = (v: string) => (v ? Number(v) : undefined);
  return (
    <div className={withWard ? cn('grid gap-2 sm:grid-cols-2', className) : className}>
      <Select
        id={`${idPrefix}-province`}
        className={selectClassName}
        aria-label={provinceLabel}
        aria-invalid={invalid || undefined}
        value={provinceId ?? ''}
        onChange={(e) => onChange({ provinceId: num(e.target.value), wardId: undefined })}
      >
        <option value="">{withWard ? '— Chọn tỉnh/thành —' : 'Tất cả tỉnh/thành'}</option>
        {provinces.data?.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </Select>
      {withWard && (
        <Select
          id={`${idPrefix}-ward`}
          aria-label="Phường/Xã"
          value={wardId ?? ''}
          disabled={!provinceId}
          onChange={(e) => onChange({ provinceId, wardId: num(e.target.value) })}
        >
          <option value="">— Phường/Xã (không bắt buộc) —</option>
          {wards.data?.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </Select>
      )}
    </div>
  );
}
