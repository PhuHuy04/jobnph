import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { StorageService } from './storage.service.js';

const make = (dir: string) => new StorageService({ get: () => dir } as unknown as ConfigService);

describe('StorageService.resolve — chống đi lệch thư mục', () => {
  it.each(['/data/uploads', '/data/uploads/', '/data/uploads//', '/data/x/../uploads/'])(
    'UPLOAD_DIR="%s" vẫn lưu được file (dấu / ở cuối không làm hỏng kiểm tra)',
    (dir) => {
      const s = make(dir);
      expect(s.root).toBe('/data/uploads');
      expect(s.resolve('cv/2026/11/a.pdf')).toBe(join('/data/uploads', 'cv/2026/11/a.pdf'));
    },
  );
  it('đường dẫn tương đối được tính từ thư mục chạy', () => {
    expect(make('./data/uploads').root).toBe(resolve(process.cwd(), 'data/uploads'));
  });
  it.each(['../etc/passwd', 'cv/../../x', '/etc/passwd'])('key "%s" thoát ra ngoài thư mục upload → 400', (key) => {
    expect(() => make('/data/uploads/').resolve(key)).toThrow(BadRequestException);
  });
});
