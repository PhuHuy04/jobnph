import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CV_MAX_BYTES, IMAGE_MAX_BYTES, MB, UPLOAD_MAX_BYTES } from './file-type.js';

const repo = (p: string) => readFileSync(fileURLToPath(new URL(`../../../../../${p}`, import.meta.url)), 'utf8');

/** Giới hạn dung lượng phải khớp nhau ở cả 3 tầng: Nginx → API → trình duyệt. */
describe('Giới hạn upload đồng bộ', () => {
  it('Nginx client_max_body_size = UPLOAD_MAX_BYTES', () => {
    const m = /client_max_body_size\s+(\d+)m;/.exec(repo('infra/nginx/snippets/common.conf'));
    expect(m).not.toBeNull();
    expect(Number(m![1]) * MB).toBe(UPLOAD_MAX_BYTES);
  });

  it('UPLOAD_MAX_BYTES lớn hơn mọi giới hạn từng loại (để trả thông báo chính xác)', () => {
    expect(UPLOAD_MAX_BYTES).toBeGreaterThan(CV_MAX_BYTES);
    expect(UPLOAD_MAX_BYTES).toBeGreaterThan(IMAGE_MAX_BYTES);
  });

  it('kiểm tra phía trình duyệt dùng cùng giới hạn', () => {
    const web = repo('apps/web/src/lib/file-checks.ts');
    expect(web).toContain(`CV_MAX_BYTES = ${CV_MAX_BYTES / MB} * MB`);
    expect(web).toContain(`IMAGE_MAX_BYTES = ${IMAGE_MAX_BYTES / MB} * MB`);
  });
});
