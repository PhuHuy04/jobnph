import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { instanceToPlain, plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { CvType } from '../../common/enums.js';
import { viValidationMessages } from '../../common/utils/validation-messages.js';
import { StorageService } from '../storage/storage.service.js';
import { CvBuilderDataDto, CvBuilderFormDto } from './dto/cv-builder.dto.js';
import { Cv } from './entities/cv.entity.js';

export const MAX_CVS = 10;

/** Tên file tải về của CV online: "CV Backend Developer.pdf" (bỏ ký tự không hợp lệ trong tên file). */
const builderFileName = (title: string) => `${title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'CV'}.pdf`;

/** Parse + validate chuỗi JSON builderData bằng class-validator (cùng luật/câu lỗi như body JSON thường). */
async function parseBuilderData(raw: string): Promise<Record<string, unknown>> {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new BadRequestException('Dữ liệu CV không hợp lệ');
  }
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw new BadRequestException('Dữ liệu CV không hợp lệ');
  const dto = plainToInstance(CvBuilderDataDto, json);
  const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
  if (errors.length) throw new BadRequestException(viValidationMessages(errors));
  return instanceToPlain(dto) as Record<string, unknown>;
}

/** Tên file từ Multer đến dưới dạng latin1 → đổi về UTF-8 để giữ tiếng Việt. */
const fixFileName = (name: string) => Buffer.from(name, 'latin1').toString('utf8');

@Injectable()
export class CvsService {
  constructor(
    private readonly ds: DataSource,
    @InjectRepository(Cv) private readonly repo: Repository<Cv>,
    private readonly storage: StorageService,
  ) {}

  list(candidateId: number) {
    return this.repo
      .find({ where: { candidateId }, order: { isDefault: 'DESC', createdAt: 'DESC' } })
      .then((rows) => rows.map((c) => this.view(c)));
  }

  /** CV phải thuộc ứng viên này; không phải → 404 (không tiết lộ CV có tồn tại). */
  async getOwned(cvId: number, candidateId: number): Promise<Cv> {
    const cv = await this.repo.findOneBy({ id: cvId, candidateId });
    if (!cv) throw new NotFoundException('Không tìm thấy CV');
    return cv;
  }

  async upload(candidateId: number, title: string, file: Express.Multer.File | undefined) {
    const key = await this.storage.savePdf(file, 'cv');
    try {
      const cv = await this.ds.transaction(async (m) => {
        await this.lock(m, candidateId);
        const count = await m.countBy(Cv, { candidateId });
        if (count >= MAX_CVS) throw new BadRequestException(`Mỗi ứng viên tối đa ${MAX_CVS} CV`);
        return m.save(
          m.create(Cv, {
            candidateId,
            title,
            type: CvType.UPLOAD,
            fileKey: key,
            fileName: fixFileName(file!.originalname),
            fileSize: file!.size,
            isDefault: count === 0,
            createdBy: candidateId,
          }),
        );
      });
      return this.view(cv);
    } catch (e) {
      await this.storage.remove(key); // không lưu được bản ghi → xóa file vừa ghi
      throw e;
    }
  }

  /** CV tạo online: kiểm tra JSON → lưu PDF (frontend đã dựng) → lưu bản ghi như CV upload (chung giới hạn 10 CV). */
  async createBuilder(candidateId: number, form: CvBuilderFormDto, file: Express.Multer.File | undefined) {
    const data = await parseBuilderData(form.data);
    const key = await this.storage.savePdf(file, 'cv');
    try {
      const cv = await this.ds.transaction(async (m) => {
        await this.lock(m, candidateId);
        const count = await m.countBy(Cv, { candidateId });
        if (count >= MAX_CVS) throw new BadRequestException(`Mỗi ứng viên tối đa ${MAX_CVS} CV`);
        return m.save(
          m.create(Cv, {
            candidateId,
            title: form.title,
            type: CvType.BUILDER,
            template: form.template,
            builderData: data,
            fileKey: key,
            fileName: builderFileName(form.title),
            fileSize: file!.size,
            isDefault: count === 0,
            createdBy: candidateId,
          }),
        );
      });
      return this.view(cv);
    } catch (e) {
      await this.storage.remove(key);
      throw e;
    }
  }

  /** Sửa CV online: thay JSON + PDF. File cũ chỉ xóa SAU KHI lưu xong (hồ sơ đã nộp dùng bản chụp riêng nên không ảnh hưởng). */
  async updateBuilder(cvId: number, candidateId: number, form: CvBuilderFormDto, file: Express.Multer.File | undefined) {
    const existing = await this.getOwned(cvId, candidateId);
    if (existing.type !== CvType.BUILDER) throw new ConflictException('Chỉ sửa được CV tạo online');
    const data = await parseBuilderData(form.data);
    const key = await this.storage.savePdf(file, 'cv');
    let oldKey: string | null = null;
    try {
      const cv = await this.ds.transaction(async (m) => {
        const row = await m.findOneOrFail(Cv, { where: { id: cvId, candidateId }, lock: { mode: 'pessimistic_write' } });
        oldKey = row.fileKey;
        Object.assign(row, {
          title: form.title,
          template: form.template,
          builderData: data,
          fileKey: key,
          fileName: builderFileName(form.title),
          fileSize: file!.size,
          modifiedBy: candidateId,
        });
        return m.save(row);
      });
      await this.storage.remove(oldKey);
      return this.view(cv);
    } catch (e) {
      await this.storage.remove(key);
      throw e;
    }
  }

  /** Chi tiết CV của chính mình (kèm builderData để mở lại trình tạo CV). */
  async getMine(cvId: number, candidateId: number) {
    const cv = await this.getOwned(cvId, candidateId);
    return { ...this.view(cv), builderData: cv.builderData };
  }

  async rename(cvId: number, candidateId: number, title: string) {
    const cv = await this.getOwned(cvId, candidateId);
    cv.title = title;
    cv.modifiedBy = candidateId;
    return this.view(await this.repo.save(cv));
  }

  async setDefault(cvId: number, candidateId: number) {
    await this.ds.transaction(async (m) => {
      await this.lock(m, candidateId);
      const cv = await m.findOneBy(Cv, { id: cvId, candidateId });
      if (!cv) throw new NotFoundException('Không tìm thấy CV');
      await m.update(Cv, { candidateId, isDefault: true }, { isDefault: false });
      await m.update(Cv, { id: cvId }, { isDefault: true, modifiedBy: candidateId });
    });
    return this.view(await this.getOwned(cvId, candidateId));
  }

  /** Xóa mềm. Nếu xóa CV mặc định → CV mới nhất còn lại thành mặc định. */
  async remove(cvId: number, candidateId: number) {
    await this.ds.transaction(async (m) => {
      await this.lock(m, candidateId);
      const cv = await m.findOneBy(Cv, { id: cvId, candidateId });
      if (!cv) throw new NotFoundException('Không tìm thấy CV');
      await m.update(Cv, { id: cvId }, { isDefault: false, deletedBy: candidateId, deletedAt: new Date() });
      if (cv.isDefault) {
        const next = await m.findOne(Cv, { where: { candidateId }, order: { createdAt: 'DESC', id: 'DESC' } });
        if (next) await m.update(Cv, { id: next.id }, { isDefault: true });
      }
    });
  }

  /** File của CV để tải (chỉ chủ CV). */
  async fileOf(cvId: number, candidateId: number) {
    const cv = await this.getOwned(cvId, candidateId);
    if (!cv.fileKey) throw new NotFoundException('CV này không có file');
    return { path: this.storage.resolve(cv.fileKey), fileName: cv.fileName ?? 'cv.pdf' };
  }

  /** Khóa theo ứng viên trong transaction → 2 request song song không vượt 10 CV / 2 CV mặc định. */
  private lock(m: EntityManager, candidateId: number) {
    return m.query(`SELECT pg_advisory_xact_lock(hashtext('cvs'), $1)`, [candidateId]);
  }

  view(c: Cv) {
    return {
      id: c.id,
      title: c.title,
      type: c.type,
      fileName: c.fileName,
      fileSize: c.fileSize,
      template: c.template,
      isDefault: c.isDefault,
      createdAt: c.createdAt,
      modifiedAt: c.modifiedAt,
    };
  }
}
