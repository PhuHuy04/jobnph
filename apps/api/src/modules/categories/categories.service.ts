import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { toSlug, uniqueSlug } from '../../common/utils/slug.js';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto.js';
import { Category } from './entities/category.entity.js';

export type CategoryNode = { id: number; name: string; slug: string; children: CategoryNode[] };

@Injectable()
export class CategoriesService {
  constructor(@InjectRepository(Category) private readonly repo: Repository<Category>) {}

  /** Trả cây 2 cấp, sắp theo sort_order rồi tên. */
  async tree(): Promise<CategoryNode[]> {
    const rows = await this.repo.find({ order: { sortOrder: 'ASC', name: 'ASC' } });
    const node = (c: Category): CategoryNode => ({ id: c.id, name: c.name, slug: c.slug, children: [] });
    const roots = rows.filter((c) => c.parentId == null).map(node);
    const byId = new Map(roots.map((r) => [r.id, r]));
    for (const c of rows) {
      if (c.parentId != null) byId.get(c.parentId)?.children.push(node(c));
    }
    return roots;
  }

  async get(id: number): Promise<Category> {
    const c = await this.repo.findOneBy({ id });
    if (!c) throw new NotFoundException('Không tìm thấy ngành nghề');
    return c;
  }

  async create(dto: CreateCategoryDto, actorId: number): Promise<Category> {
    await this.assertParent(dto.parentId);
    const slug = await uniqueSlug(toSlug(dto.name), (s) => this.repo.existsBy({ slug: s }));
    return this.repo.save(
      this.repo.create({
        name: dto.name,
        slug,
        parentId: dto.parentId ?? null,
        sortOrder: dto.sortOrder ?? 0,
        createdBy: actorId,
      }),
    );
  }

  async update(id: number, dto: UpdateCategoryDto, actorId: number): Promise<Category> {
    const c = await this.get(id);
    if (dto.parentId !== undefined) {
      if (dto.parentId === id) throw new BadRequestException('Ngành không thể là cha của chính nó');
      if (dto.parentId != null && (await this.repo.existsBy({ parentId: id }))) {
        throw new BadRequestException('Chỉ hỗ trợ 2 cấp ngành nghề');
      }
      await this.assertParent(dto.parentId);
      c.parentId = dto.parentId ?? null;
    }
    if (dto.name && dto.name !== c.name) {
      c.name = dto.name;
      c.slug = await uniqueSlug(
        toSlug(dto.name),
        async (s) => s !== c.slug && (await this.repo.existsBy({ slug: s })),
      );
    }
    if (dto.sortOrder !== undefined) c.sortOrder = dto.sortOrder;
    c.modifiedBy = actorId;
    return this.repo.save(c);
  }

  async remove(id: number, actorId: number): Promise<void> {
    const c = await this.get(id);
    if (await this.repo.existsBy({ parentId: id })) {
      throw new ConflictException('Ngành nghề còn ngành con, không thể xóa');
    }
    // Bảng jobs được tạo ở migration sau → kiểm tra bảng tồn tại trước rồi mới đếm
    const [{ hasJobs }] = await this.repo.query(
      `SELECT to_regclass('public.jobs') IS NOT NULL AS "hasJobs"`,
    );
    const used =
      hasJobs &&
      (
        await this.repo.query(
          `SELECT 1 FROM jobs WHERE category_id = $1 AND deleted_at IS NULL LIMIT 1`,
          [id],
        )
      ).length > 0;
    if (used) throw new ConflictException('Ngành nghề đang được sử dụng');
    c.deletedBy = actorId;
    await this.repo.save(c);
    await this.repo.softDelete(id);
  }

  private async assertParent(parentId?: number | null) {
    if (parentId == null) return;
    const parent = await this.repo.findOneBy({ id: parentId });
    if (!parent) throw new BadRequestException('Ngành cha không tồn tại');
    if (parent.parentId != null) throw new BadRequestException('Chỉ hỗ trợ 2 cấp ngành nghề');
  }
}
