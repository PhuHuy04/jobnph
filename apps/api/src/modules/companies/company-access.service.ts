import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Company } from './entities/company.entity.js';
import { CompanyMember } from './entities/company-member.entity.js';

/** Kiểm tra quyền sở hữu: NTD chỉ thao tác trên công ty mình là thành viên. */
@Injectable()
export class CompanyAccessService {
  constructor(
    @InjectRepository(CompanyMember) private readonly members: Repository<CompanyMember>,
    @InjectRepository(Company) private readonly companies: Repository<Company>,
  ) {}

  async getMembership(userId: number): Promise<CompanyMember | null> {
    return this.members.findOneBy({ userId });
  }

  async getMyCompany(userId: number): Promise<Company> {
    const m = await this.getMembership(userId);
    const c = m && (await this.companies.findOneBy({ id: m.companyId }));
    if (!c) throw new NotFoundException('Bạn chưa có hồ sơ công ty');
    return c;
  }

  async assertMember(userId: number, companyId: number): Promise<void> {
    if (!(await this.members.existsBy({ userId, companyId }))) {
      throw new ForbiddenException('Bạn không thuộc công ty này');
    }
  }

  /** Danh sách user id của công ty (để gửi thông báo cho mọi thành viên). */
  async memberIds(companyId: number): Promise<number[]> {
    return (await this.members.findBy({ companyId })).map((m) => m.userId);
  }
}
