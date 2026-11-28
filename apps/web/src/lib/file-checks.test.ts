import { describe, expect, it } from 'vitest';
import { fileOfSize } from '../../test/fixtures';
import { checkCvFile, checkImageFile } from './file-checks';

describe('Kiểm tra file trước khi upload (báo sớm; backend vẫn kiểm tra magic bytes)', () => {
  it('CV: chỉ PDF, tối đa 5 MB', () => {
    expect(checkCvFile(fileOfSize(1000, 'a.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'))).toBe('Chỉ nhận file PDF');
    expect(checkCvFile(fileOfSize(5 * 1024 * 1024 + 1, 'a.pdf', 'application/pdf'))).toBe('File tối đa 5 MB');
    expect(checkCvFile(fileOfSize(5 * 1024 * 1024, 'a.pdf', 'application/pdf'))).toBeNull();
    expect(checkCvFile(fileOfSize(1000, 'A.PDF', ''))).toBeNull(); // một số máy không gửi MIME → dựa vào đuôi
  });
  it('Ảnh: JPG/PNG/WebP, tối đa 2 MB', () => {
    expect(checkImageFile(fileOfSize(1000, 'a.gif', 'image/gif'))).toBe('Chỉ nhận ảnh JPG, PNG hoặc WebP');
    expect(checkImageFile(fileOfSize(2 * 1024 * 1024 + 1, 'a.png', 'image/png'))).toBe('Ảnh tối đa 2 MB');
    expect(checkImageFile(fileOfSize(1000, 'a.webp', 'image/webp'))).toBeNull();
  });
});
