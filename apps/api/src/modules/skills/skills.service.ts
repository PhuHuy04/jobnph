import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { normalizeKeyword, toSlug } from '../../common/utils/slug.js';
import { Skill } from './entities/skill.entity.js';

@Injectable()
export class SkillsService {
  constructor(@InjectRepository(Skill) private readonly repo: Repository<Skill>) {}

  /** Tìm tối đa 20 kỹ năng, không phân biệt dấu/hoa thường. */
  search(q?: string): Promise<Pick<Skill, 'id' | 'name' | 'slug'>[]> {
    const kw = normalizeKeyword(q);
    const qb = this.repo
      .createQueryBuilder('s')
      .select(['s.id', 's.name', 's.slug'])
      .orderBy('s.name', 'ASC')
      .limit(20);
    if (kw) {
      qb.where(`immutable_unaccent(lower(s.name::text)) LIKE '%' || immutable_unaccent(lower(:kw)) || '%'`, {
        kw,
      });
    }
    return qb.getMany();
  }

  async findByIds(ids: number[]): Promise<Skill[]> {
    return ids.length ? this.repo.findBy({ id: In(ids) }) : [];
  }

  async create(name: string, actorId: number): Promise<Skill> {
    await this.assertUnique(name);
    return this.repo.save(this.repo.create({ name, slug: toSlug(name), createdBy: actorId }));
  }

  async update(id: number, name: string, actorId: number): Promise<Skill> {
    const s = await this.repo.findOneBy({ id });
    if (!s) throw new NotFoundException('Không tìm thấy kỹ năng');
    if (name.toLowerCase() !== s.name.toLowerCase()) await this.assertUnique(name);
    Object.assign(s, { name, slug: toSlug(name), modifiedBy: actorId });
    return this.repo.save(s);
  }

  async remove(id: number, actorId: number): Promise<void> {
    const s = await this.repo.findOneBy({ id });
    if (!s) throw new NotFoundException('Không tìm thấy kỹ năng');
    s.deletedBy = actorId;
    await this.repo.save(s);
    await this.repo.softDelete(id);
  }

  private async assertUnique(name: string) {
    const exists = await this.repo
      .createQueryBuilder('s')
      .where('s.name = :name OR s.slug = :slug', { name, slug: toSlug(name) })
      .getExists();
    if (exists) throw new ConflictException('Kỹ năng đã tồn tại');
  }
}
