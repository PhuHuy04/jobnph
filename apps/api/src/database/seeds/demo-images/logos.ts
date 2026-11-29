/**
 * Logo minh họa cho công ty demo: 14 kiểu thiết kế × 16 bảng màu.
 * Mỗi công ty nhận một tổ hợp riêng theo thứ tự (index) → không có hai logo giống nhau,
 * kể cả khi tên công ty trùng phần thương hiệu (vd nhiều "Đại Việt").
 */

import { INDUSTRY_WORDS } from '../data/companies.js';

export type Palette = { main: string; accent: string; dark: string };

/** Bảng màu doanh nghiệp (chính, nhấn, đậm). */
export const PALETTES: Palette[] = [
  { main: '#1d4ed8', accent: '#38bdf8', dark: '#1e3a8a' },
  { main: '#0f766e', accent: '#5eead4', dark: '#134e4a' },
  { main: '#b91c1c', accent: '#fb923c', dark: '#7f1d1d' },
  { main: '#7c3aed', accent: '#f472b6', dark: '#4c1d95' },
  { main: '#047857', accent: '#a3e635', dark: '#064e3b' },
  { main: '#c2410c', accent: '#facc15', dark: '#7c2d12' },
  { main: '#0e7490', accent: '#22d3ee', dark: '#164e63' },
  { main: '#1e293b', accent: '#f59e0b', dark: '#0f172a' },
  { main: '#be123c', accent: '#fda4af', dark: '#881337' },
  { main: '#4338ca', accent: '#a5b4fc', dark: '#312e81' },
  { main: '#15803d', accent: '#fbbf24', dark: '#14532d' },
  { main: '#0369a1', accent: '#f97316', dark: '#0c4a6e' },
  { main: '#9333ea', accent: '#2dd4bf', dark: '#581c87' },
  { main: '#a16207', accent: '#1e3a8a', dark: '#713f12' },
  { main: '#db2777', accent: '#7c3aed', dark: '#831843' },
  { main: '#334155', accent: '#10b981', dark: '#1e293b' },
];

export const FONTS = { sans: 'Be Vietnam Pro', geo: 'Poppins', serif: 'Crimson Text' } as const;

/**
 * Tách thương hiệu khỏi tên đầy đủ để lấy chữ viết tắt:
 *   "Công ty Cổ phần Công nghệ Thiên Long" → "Thiên Long" (TL)
 *   "Công ty TNHH Pixel Forge Việt Nam"    → "Pixel Forge" (PF)
 *   "Công ty TNHH Thương mại Phương Nam 12" (tên kiểu cũ) → "Phương Nam" (PN)
 */
export function brandOf(companyName: string) {
  let brand = companyName
    .replace(/^(Công ty|Tập đoàn)\s+/i, '')
    .replace(/^(Cổ phần|CP|TNHH)(\s+MTV)?\s+/i, '')
    .replace(/\s+Việt Nam$/i, '')
    .replace(/\s+\d+$/, '')
    .trim();
  const words = [...INDUSTRY_WORDS, 'Thương mại', 'Công nghệ'].sort((a, b) => b.length - a.length);
  for (const w of words) {
    if (brand.toLocaleLowerCase('vi').startsWith(`${w.toLocaleLowerCase('vi')} `)) {
      brand = brand.slice(w.length + 1);
      break;
    }
  }
  const parts = brand.split(/\s+/).filter(Boolean);
  const initials = parts.slice(0, 2).map((w) => w[0]!.toLocaleUpperCase('vi')).join('') || '?';
  return { brand, initials };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Chữ căn giữa theo cả hai chiều (resvg chưa hỗ trợ dominant-baseline → chỉnh dy thủ công). */
function text(t: string, opts: { x?: number; y?: number; size: number; fill: string; font: string; weight?: number; spacing?: number }) {
  const { x = 128, y = 128, size, fill, font, weight = 700, spacing = 0 } = opts;
  return `<text x="${x}" y="${y + size * 0.36}" text-anchor="middle" font-family="${font}" font-weight="${weight}" font-size="${size}" letter-spacing="${spacing}" fill="${fill}">${esc(t)}</text>`;
}

function polygon(n: number, r: number, rot = -90, cx = 128, cy = 128) {
  return Array.from({ length: n }, (_, i) => {
    const a = ((rot + (360 / n) * i) * Math.PI) / 180;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}

function star(r1: number, r2: number, cx = 128, cy = 128) {
  return Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? r2 : r1;
    const a = ((-90 + 36 * i) * Math.PI) / 180;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}

type Design = (p: Palette, initials: string) => string;

const DESIGNS: Design[] = [
  // 0. Ô vuông bo góc + chữ trắng
  (p, t) => `<rect x="36" y="36" width="184" height="184" rx="44" fill="${p.main}"/>${text(t, { size: 84, fill: '#fff', font: FONTS.sans })}`,
  // 1. Hình tròn + chữ trắng (Poppins)
  (p, t) => `<circle cx="128" cy="128" r="94" fill="${p.main}"/><circle cx="188" cy="68" r="22" fill="${p.accent}"/>${text(t, { size: 80, fill: '#fff', font: FONTS.geo })}`,
  // 2. Vòng tròn viền + chữ có chân
  (p, t) => `<circle cx="128" cy="128" r="88" fill="none" stroke="${p.main}" stroke-width="14"/><circle cx="128" cy="128" r="68" fill="none" stroke="${p.accent}" stroke-width="4"/>${text(t, { size: 82, fill: p.dark, font: FONTS.serif })}`,
  // 3. Lục giác chuyển màu
  (p, t) =>
    `<defs><linearGradient id="hexg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.main}"/><stop offset="1" stop-color="${p.dark}"/></linearGradient></defs>` +
    `<polygon points="${polygon(6, 100)}" fill="url(#hexg)"/>${text(t, { size: 74, fill: '#fff', font: FONTS.sans })}`,
  // 4. Tròn chia đôi chéo + 1 chữ
  (p, t) =>
    `<defs><clipPath id="c"><circle cx="128" cy="128" r="96"/></clipPath></defs>` +
    `<g clip-path="url(#c)"><rect width="256" height="256" fill="${p.main}"/><polygon points="256,0 256,256 0,256" fill="${p.dark}"/></g>` +
    text(t[0]!, { size: 110, fill: '#fff', font: FONTS.geo }),
  // 5. Hai ngọn núi
  (p) =>
    `<polygon points="28,206 108,72 188,206" fill="${p.main}"/><polygon points="100,206 168,96 236,206" fill="${p.accent}" opacity="0.9"/>` +
    `<rect x="28" y="214" width="208" height="12" rx="6" fill="${p.dark}"/>`,
  // 6. Quỹ đạo
  (p, t) =>
    `<circle cx="128" cy="128" r="70" fill="${p.main}"/>` +
    `<ellipse cx="128" cy="128" rx="108" ry="40" fill="none" stroke="${p.accent}" stroke-width="10" transform="rotate(-28 128 128)"/>` +
    `<circle cx="214" cy="84" r="12" fill="${p.accent}"/>${text(t, { size: 58, fill: '#fff', font: FONTS.sans })}`,
  // 7. Cột tăng trưởng
  (p) =>
    `<rect x="44" y="140" width="44" height="80" rx="10" fill="${p.accent}"/><rect x="106" y="98" width="44" height="122" rx="10" fill="${p.main}"/>` +
    `<rect x="168" y="44" width="44" height="176" rx="10" fill="${p.dark}"/>`,
  // 8. Lá đôi
  (p) =>
    `<ellipse cx="128" cy="100" rx="40" ry="76" fill="${p.main}" transform="rotate(-32 128 176)"/>` +
    `<ellipse cx="128" cy="100" rx="40" ry="76" fill="${p.accent}" opacity="0.92" transform="rotate(32 128 176)"/>` +
    `<rect x="122" y="150" width="12" height="74" rx="6" fill="${p.dark}"/>`,
  // 9. Mũi tên kép đi lên
  (p) =>
    `<polyline points="48,150 128,70 208,150" fill="none" stroke="${p.main}" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<polyline points="48,206 128,126 208,206" fill="none" stroke="${p.accent}" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>`,
  // 10. Lưới 2×2
  (p, t) =>
    `<rect x="40" y="40" width="82" height="82" rx="18" fill="${p.main}"/><rect x="134" y="40" width="82" height="82" rx="41" fill="${p.accent}"/>` +
    `<rect x="40" y="134" width="82" height="82" rx="41" fill="${p.dark}"/><rect x="134" y="134" width="82" height="82" rx="18" fill="${p.main}" opacity="0.75"/>` +
    text(t[0]!, { x: 81, y: 81, size: 50, fill: '#fff', font: FONTS.geo }),
  // 11. Chữ lồng có gạch nhấn
  (p, t) => `${text(t, { y: 112, size: 112, fill: p.dark, font: FONTS.serif, spacing: -4 })}<rect x="58" y="178" width="140" height="14" rx="7" fill="${p.accent}"/>`,
  // 12. Ngôi sao trong vòng
  (p) => `<circle cx="128" cy="128" r="98" fill="${p.dark}"/><polygon points="${star(70, 30)}" fill="${p.accent}"/><circle cx="128" cy="128" r="98" fill="none" stroke="${p.main}" stroke-width="8"/>`,
  // 13. Sóng
  (p, t) =>
    `<defs><clipPath id="w"><rect x="34" y="34" width="188" height="188" rx="94"/></clipPath></defs>` +
    `<g clip-path="url(#w)"><rect width="256" height="256" fill="${p.main}"/>` +
    `<path d="M0 170 Q 64 140 128 170 T 256 170 V256 H0Z" fill="${p.accent}"/><path d="M0 200 Q 64 175 128 200 T 256 200 V256 H0Z" fill="${p.dark}"/></g>` +
    text(t, { y: 108, size: 62, fill: '#fff', font: FONTS.sans }),
];

export const DESIGN_COUNT = DESIGNS.length;

/** Tổ hợp (kiểu, bảng màu) cho công ty thứ `index` — 14 × 16 = 224 tổ hợp không trùng. */
export function logoVariant(index: number) {
  const design = index % DESIGNS.length;
  const palette = (Math.floor(index / DESIGNS.length) * 5 + index * 3) % PALETTES.length;
  return { design, palette };
}

export function logoSvg(companyName: string, index: number): string {
  const { design, palette } = logoVariant(index);
  const { initials } = brandOf(companyName);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="256" fill="#ffffff"/>${DESIGNS[design]!(PALETTES[palette]!, initials)}</svg>`;
}
