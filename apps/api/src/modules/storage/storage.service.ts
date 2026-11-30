import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { CV_MAX_BYTES, detectFileKind, IMAGE_KINDS, IMAGE_MAX_BYTES, MB } from './file-type.js';

/** Ảnh minh họa demo do seed tạo — xem database/seeds/demo-images. */
export const isDemoAssetKey = (key: string) => /^(logo|cover|avatar)\/demo\//.test(key);

export type StorageFolder = 'cv' | 'cv-snapshot' | 'avatar' | 'logo' | 'cover';
/** Chỉ các thư mục này được phục vụ công khai qua /uploads/... (CV thì không). */
export const PUBLIC_FOLDERS: StorageFolder[] = ['avatar', 'logo', 'cover'];

@Injectable()
export class StorageService {
  readonly root: string;

  constructor(config: ConfigService) {
    const dir = config.get<string>('UPLOAD_DIR', './data/uploads');
    // resolve() luôn chuẩn hóa: bỏ dấu / ở cuối, gộp // và ../ → phép kiểm tra `root + sep` bên dưới mới đúng
    // (trước đây UPLOAD_DIR=/data/uploads/ làm MỌI thao tác file bị từ chối)
    this.root = resolve(process.cwd(), dir);
  }

  /** Lưu buffer, trả về "key" dạng `folder/yyyy/mm/uuid.ext` (đường dẫn tương đối). */
  async save(buf: Buffer, folder: StorageFolder, ext: string): Promise<string> {
    const now = new Date();
    const key = [
      folder,
      String(now.getFullYear()),
      String(now.getMonth() + 1).padStart(2, '0'),
      `${randomUUID()}.${ext.replace(/^\./, '')}`,
    ].join('/');
    const abs = this.resolve(key);
    await mkdir(dirname(abs), { recursive: true });
    await writeFile(abs, buf);
    return key;
  }

  /** Sao chép một file sang thư mục khác (vd chụp lại CV khi ứng tuyển). */
  async copy(key: string, folder: StorageFolder): Promise<string> {
    const ext = extname(key).slice(1) || 'bin';
    const target = await this.save(Buffer.alloc(0), folder, ext);
    await copyFile(this.resolve(key), this.resolve(target));
    return target;
  }

  /** Đường dẫn tuyệt đối của key — chặn mọi kiểu "../" để không đọc được file ngoài thư mục. */
  resolve(key: string): string {
    const abs = resolve(this.root, key);
    if (!abs.startsWith(this.root + sep)) throw new BadRequestException('Đường dẫn file không hợp lệ');
    return abs;
  }

  /** Xóa file. Ảnh minh họa của dữ liệu demo (".../demo/...") dùng chung nhiều dòng nên không bao giờ bị xóa. */
  async remove(key: string | null | undefined): Promise<void> {
    if (key && !isDemoAssetKey(key)) await rm(this.resolve(key), { force: true });
  }

  publicUrl(key: string | null | undefined): string | null {
    return key ? `/uploads/${key}` : null;
  }

  /** Kiểm tra và lưu ảnh (JPG/PNG/WebP, ≤ 2 MB). */
  async saveImage(file: Express.Multer.File | undefined, folder: StorageFolder): Promise<string> {
    if (!file) throw new BadRequestException('Vui lòng chọn file ảnh');
    const kind = detectFileKind(file.buffer);
    if (!kind || !IMAGE_KINDS.includes(kind)) {
      throw new BadRequestException('Ảnh chỉ chấp nhận JPG, PNG, WebP');
    }
    if (file.size > IMAGE_MAX_BYTES) throw new BadRequestException(`Ảnh tối đa ${IMAGE_MAX_BYTES / MB} MB`);
    return this.save(file.buffer, folder, kind);
  }

  /** Kiểm tra và lưu CV (PDF, ≤ 5 MB). */
  async savePdf(file: Express.Multer.File | undefined, folder: StorageFolder): Promise<string> {
    if (!file) throw new BadRequestException('Vui lòng chọn file CV');
    if (detectFileKind(file.buffer) !== 'pdf') throw new BadRequestException('CV chỉ chấp nhận file PDF');
    if (file.size > CV_MAX_BYTES) throw new BadRequestException(`CV tối đa ${CV_MAX_BYTES / MB} MB`);
    return this.save(file.buffer, folder, 'pdf');
  }

  publicDir(folder: StorageFolder) {
    return join(this.root, folder);
  }
}
