import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRole, UserStatus } from '../../common/enums.js';
import { pageOffset, paginate } from '../../common/utils/paginate.js';
import { normalizeKeyword } from '../../common/utils/slug.js';
import { TokenService } from '../auth/token.service.js';
import { User } from '../users/entities/user.entity.js';
import { AdminUserQueryDto } from './dto/admin-user.dto.js';

@Injectable()
export class AdminUsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly tokens: TokenService,
  ) {}

  async list(q: AdminUserQueryDto) {
    const qb = this.users.createQueryBuilder('u').orderBy('u.created_at', 'DESC').addOrderBy('u.id', 'DESC');
    if (q.role) qb.andWhere('u.role = :role', { role: q.role });
    if (q.status) qb.andWhere('u.status = :status', { status: q.status });
    const kw = normalizeKeyword(q.q);
    if (kw) {
      qb.andWhere(
        `(immutable_unaccent(lower(u.full_name)) LIKE '%' || immutable_unaccent(lower(:kw)) || '%' OR u.email::text ILIKE '%' || :kw || '%')`,
        { kw },
      );
    }
    const [rows, total] = await qb.skip(pageOffset(q)).take(q.limit).getManyAndCount();
    return paginate(rows.map((u) => this.view(u)), total, q);
  }

  /** Khóa: chặn đăng nhập + thu hồi mọi refresh token (guard JWT chặn access token ngay). */
  async lock(adminId: number, userId: number, reason: string) {
    const u = await this.get(userId);
    if (u.role === UserRole.ADMIN) throw new BadRequestException('Không thể khóa tài khoản quản trị');
    await this.users.update(userId, { status: UserStatus.LOCKED, lockedReason: reason, modifiedBy: adminId });
    await this.tokens.revokeAllForUser(userId);
    return this.view(await this.get(userId));
  }

  async unlock(adminId: number, userId: number) {
    await this.get(userId);
    await this.users.update(userId, { status: UserStatus.ACTIVE, lockedReason: null, modifiedBy: adminId });
    return this.view(await this.get(userId));
  }

  private async get(id: number) {
    const u = await this.users.findOneBy({ id });
    if (!u) throw new NotFoundException('Không tìm thấy người dùng');
    return u;
  }

  private view(u: User) {
    return {
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      status: u.status,
      lockedReason: u.lockedReason,
      emailVerified: u.emailVerifiedAt != null,
      lastLoginAt: u.lastLoginAt,
      createdAt: u.createdAt,
    };
  }
}
