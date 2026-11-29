import { BadRequestException, Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { UserRole } from '../../common/enums.js';
import { AuthService } from '../auth/auth.service.js';
import { LocationsService } from '../locations/locations.service.js';
import { StorageService } from '../storage/storage.service.js';
import { User } from '../users/entities/user.entity.js';
import { UpdateCandidateDto } from './dto/update-candidate.dto.js';
import { CandidateProfile } from './entities/candidate-profile.entity.js';

@Injectable()
export class CandidatesService implements OnModuleInit {
  constructor(
    private readonly ds: DataSource,
    @InjectRepository(CandidateProfile) private readonly repo: Repository<CandidateProfile>,
    private readonly auth: AuthService,
    private readonly locations: LocationsService,
    private readonly storage: StorageService,
  ) {}

  /** Đăng ký ứng viên → tạo luôn hồ sơ trong CÙNG transaction với bảng users. */
  onModuleInit() {
    this.auth.onAfterRegister(async (m, user) => {
      if (user.role !== UserRole.CANDIDATE) return;
      await m.insert(CandidateProfile, { userId: user.id, fullName: user.fullName, createdBy: user.id });
    });
  }

  /** Lấy hồ sơ; user cũ chưa có hồ sơ (vd tạo trực tiếp DB) thì tự tạo. */
  async getOrCreate(userId: number): Promise<CandidateProfile> {
    const p = await this.repo.findOneBy({ userId });
    if (p) return p;
    const user = await this.ds.getRepository(User).findOneByOrFail({ id: userId });
    await this.repo.insert({ userId, fullName: user.fullName, createdBy: userId });
    return this.repo.findOneByOrFail({ userId });
  }

  async getMe(userId: number) {
    const [p, user] = await Promise.all([
      this.getOrCreate(userId),
      this.ds.getRepository(User).findOneByOrFail({ id: userId }),
    ]);
    return this.view(p, user.email);
  }

  async update(userId: number, dto: UpdateCandidateDto) {
    const p = await this.getOrCreate(userId);
    const provinceId = dto.provinceId ?? p.provinceId;
    const wardId = dto.wardId !== undefined ? dto.wardId : dto.provinceId !== undefined ? null : p.wardId;
    if (dto.wardId != null && provinceId == null) {
      throw new BadRequestException('Vui lòng chọn tỉnh/thành trước');
    }
    if (provinceId != null) await this.locations.assertValidAddress(provinceId, wardId);

    await this.ds.transaction(async (m) => {
      Object.assign(p, dto, { provinceId, wardId, modifiedBy: userId });
      await m.save(p);
      if (dto.fullName) await m.update(User, userId, { fullName: dto.fullName, modifiedBy: userId });
    });
    return this.getMe(userId);
  }

  async setAvatar(userId: number, file: Express.Multer.File | undefined) {
    const p = await this.getOrCreate(userId);
    const key = await this.storage.saveImage(file, 'avatar');
    const old = p.avatarKey;
    await this.repo.update({ userId }, { avatarKey: key, modifiedBy: userId });
    await this.storage.remove(old);
    return { avatarUrl: this.storage.publicUrl(key) };
  }

  /** Bỏ ảnh đại diện → hiện chữ cái đầu như mặc định. */
  async removeAvatar(userId: number) {
    const p = await this.getOrCreate(userId);
    if (p.avatarKey) {
      await this.repo.update({ userId }, { avatarKey: null, modifiedBy: userId });
      await this.storage.remove(p.avatarKey);
    }
    return { avatarUrl: null };
  }

  view(p: CandidateProfile, email: string) {
    return {
      userId: p.userId,
      email,
      fullName: p.fullName,
      phone: p.phone,
      gender: p.gender,
      dob: p.dob,
      avatarUrl: this.storage.publicUrl(p.avatarKey),
      headline: p.headline,
      provinceId: p.provinceId,
      wardId: p.wardId,
      address: p.address,
      yearsExp: p.yearsExp,
      desiredSalary: p.desiredSalary,
      openToWork: p.openToWork,
    };
  }
}
