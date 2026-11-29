/**
 * Tải 1 Blob về máy với tên file cho trước.
 * Thẻ <a> phải được GẮN vào trang lúc bấm — Chrome bỏ qua thuộc tính download của thẻ "lơ lửng" và đặt tên "download".
 */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
