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

describe('StorageService.remove — ảnh demo dùng chung', () => {
  it('không xóa file trong thư mục demo (nhiều dòng dùng chung một ảnh)', async () => {
    const { mkdtemp, mkdir, writeFile, access } = await import('node:fs/promises');
    const { tmpdir } = await import('node:os');
    const dir = await mkdtemp(join(tmpdir(), 'up-'));
    const s = make(dir);
    await mkdir(join(dir, 'avatar/demo'), { recursive: true });
    await writeFile(join(dir, 'avatar/demo/male-1.png'), 'x');
    const own = await s.save(Buffer.from('y'), 'avatar', 'png');
    await s.remove('avatar/demo/male-1.png');
    await s.remove(own);
    await expect(access(join(dir, 'avatar/demo/male-1.png'))).resolves.toBeUndefined();
    await expect(access(join(dir, own))).rejects.toThrow();
  });
});
