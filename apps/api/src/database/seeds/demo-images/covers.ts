import { PALETTES } from './logos.js';

/**
 * Ảnh bìa minh họa 1200×360: nền chuyển màu theo bảng màu của logo + họa tiết trừu tượng.
 * Dùng chung một bộ (bảng màu × họa tiết) cho nhiều công ty → file nhỏ, ít.
 */
export const COVER_PATTERNS = 3;

export function coverSvg(paletteIndex: number, pattern: number): string {
  const p = PALETTES[paletteIndex % PALETTES.length]!;
  const bg =
    `<defs><linearGradient id="bg${paletteIndex}" x1="0" y1="0" x2="1" y2="0.6"><stop offset="0" stop-color="${p.dark}"/><stop offset="1" stop-color="${p.main}"/></linearGradient></defs>` +
    `<rect width="1200" height="360" fill="url(#bg${paletteIndex})"/>`;
  let art = '';
  if (pattern % COVER_PATTERNS === 0) {
    // Vòng tròn lớn chồng nhau
    art =
      `<circle cx="1010" cy="40" r="260" fill="${p.accent}" opacity="0.22"/>` +
      `<circle cx="1120" cy="300" r="170" fill="#ffffff" opacity="0.10"/>` +
      `<circle cx="760" cy="380" r="140" fill="${p.accent}" opacity="0.16"/>` +
      `<circle cx="120" cy="-40" r="160" fill="#ffffff" opacity="0.06"/>`;
  } else if (pattern % COVER_PATTERNS === 1) {
    // Dải chéo
    art = [0, 1, 2, 3, 4]
      .map((i) => `<polygon points="${620 + i * 120},360 ${820 + i * 120},0 ${880 + i * 120},0 ${680 + i * 120},360" fill="${i % 2 ? '#ffffff' : p.accent}" opacity="${0.08 + i * 0.03}"/>`)
      .join('');
  } else {
    // Lưới chấm + sóng
    const dots: string[] = [];
    for (let x = 0; x < 14; x++) for (let y = 0; y < 6; y++) dots.push(`<circle cx="${700 + x * 36}" cy="${40 + y * 36}" r="3.5" fill="#ffffff" opacity="0.18"/>`);
    art =
      dots.join('') +
      `<path d="M0 290 Q 300 220 600 280 T 1200 250 V360 H0Z" fill="${p.accent}" opacity="0.25"/>` +
      `<path d="M0 320 Q 300 270 600 315 T 1200 300 V360 H0Z" fill="#ffffff" opacity="0.10"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="360" viewBox="0 0 1200 360">${bg}${art}</svg>`;
}
