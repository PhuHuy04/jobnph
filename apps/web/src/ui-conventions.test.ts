/**
 * Giữ giao diện đồng bộ: những thứ giống nhau phải dùng chung một thành phần.
 * Test quét mã nguồn và báo lỗi nếu ai đó tự làm lại một kiểu riêng (như phân trang "1 / 213 trang"
 * ở trang chủ trước đây, khác với phân trang số ở các trang khác).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = __dirname;
const files: { path: string; code: string }[] = [];
(function walk(dir: string) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push({ path: relative(SRC, p).replace(/\\/g, '/'), code: readFileSync(p, 'utf8') });
  }
})(SRC);

/** Các file vi phạm `pattern`, trừ những file được phép (nơi định nghĩa thành phần dùng chung). */
const offenders = (pattern: RegExp, allowed: string[]) => files.filter((f) => !allowed.some((a) => f.path.startsWith(a)) && pattern.test(f.code)).map((f) => f.path);

describe('Quy ước giao diện dùng chung', () => {
  it('phân trang: chỉ dùng <Pagination> (components/ui/pagination)', () => {
    // Dùng totalPages để tự vẽ nút trang mà không qua <Pagination>
    const custom = files.filter((f) => /totalPages/.test(f.code) && !/<Pagination\b/.test(f.code) && !f.path.startsWith('components/ui/') && !f.path.startsWith('api/') && f.path !== 'lib/page-items.ts').map((f) => f.path);
    expect(custom).toEqual([]);
    expect(offenders(/\/\s*\{[^}]*\}\s*trang\b|\btrang<\/span>/, ['components/ui/'])).toEqual([]);
  });

  it('nút mũi tên trước/sau: chỉ dùng PrevButton / NextButton / Pagination', () => {
    // Mũi tên trái chỉ có nghĩa "trước" → không được tự dùng; mũi tên phải được làm hình trang trí cuối dòng,
    // nhưng không được đặt trong một <button> tự chế.
    expect(offenders(/import \{[^}]*\bChevronLeft\b[^}]*\} from 'lucide-react'/, ['components/ui/'])).toEqual([]);
    expect(offenders(/<button\b(?:(?!<\/button>)[\s\S])*<ChevronRight\b/, ['components/ui/'])).toEqual([]);
  });

  it('nhãn: chỉ dùng <Badge> (không tự viết nhãn in hoa)', () => {
    expect(offenders(/font-bold[^"']*uppercase|uppercase[^"']*font-bold/, ['components/ui/badge'])).toEqual([]);
  });

  it('tiêu đề mục có vạch cam: chỉ dùng <SectionTitle>', () => {
    expect(offenders(/border-l-4 border-accent/, ['components/ui/section'])).toEqual([]);
  });

  it('định dạng số: dùng formatNumber (lib/format), không gọi toLocaleString rải rác', () => {
    expect(offenders(/\.toLocaleString\(/, ['lib/'])).toEqual([]);
  });
});
