import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { CvType } from '../../common/enums.js';
import { StorageService } from '../storage/storage.service.js';
import { Cv } from './entities/cv.entity.js';

export const MAX_CVS = 10;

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
