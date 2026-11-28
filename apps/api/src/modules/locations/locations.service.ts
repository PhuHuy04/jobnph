import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Province } from './entities/province.entity.js';
import { Ward } from './entities/ward.entity.js';

const viCollator = new Intl.Collator('vi');

@Injectable()
export class LocationsService {
  constructor(
    @InjectRepository(Province) private readonly provinces: Repository<Province>,
    @InjectRepository(Ward) private readonly wards: Repository<Ward>,
  ) {}

  async listProvinces(): Promise<Province[]> {
    const rows = await this.provinces.find();
    return rows.sort((a, b) => viCollator.compare(a.name, b.name));
  }

  async listWards(provinceId: number): Promise<Pick<Ward, 'id' | 'name'>[]> {
    if (!(await this.provinces.existsBy({ id: provinceId }))) {
      throw new NotFoundException('Không tìm thấy tỉnh/thành');
    }
    const rows = await this.wards.find({ where: { provinceId }, select: { id: true, name: true } });
    return rows.sort((a, b) => viCollator.compare(a.name, b.name));
  }

  /**
   * Kiểm tra địa chỉ hợp lệ: tỉnh tồn tại và phường (nếu có) thuộc đúng tỉnh.
   * Dùng chung cho hồ sơ ứng viên, địa chỉ công ty, nơi làm việc của tin.
   */
  async assertValidAddress(provinceId: number, wardId?: number | null): Promise<void> {
    if (!(await this.provinces.existsBy({ id: provinceId }))) {
      throw new BadRequestException('Tỉnh/thành không hợp lệ');
    }
    if (wardId != null && !(await this.wards.existsBy({ id: wardId, provinceId }))) {
      throw new BadRequestException('Phường/xã không thuộc tỉnh/thành đã chọn');
    }
  }
}
