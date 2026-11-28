import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Gộp class Tailwind: bỏ giá trị rỗng/false và để class sau thắng class trước (vd 'p-2' + 'p-4' → 'p-4'). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
