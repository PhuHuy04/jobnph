/** Có ký tự ngoài bảng ASCII (vd chữ có dấu tiếng Việt) hay không. */
export function hasNonAscii(s: string): boolean {
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 127) return true;
  return false;
}
