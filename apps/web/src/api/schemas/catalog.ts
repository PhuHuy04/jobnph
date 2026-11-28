import { z } from 'zod';

export const Province = z.object({ id: z.number().int(), name: z.string() });
export type Province = z.infer<typeof Province>;

export const Ward = z.object({ id: z.number().int(), name: z.string() });
export type Ward = z.infer<typeof Ward>;

export type Category = { id: number; name: string; slug: string; children: Category[] };
export const Category: z.ZodType<Category> = z.lazy(() =>
  z.object({ id: z.number().int(), name: z.string(), slug: z.string(), children: z.array(Category) }),
);

export const Skill = z.object({ id: z.number().int(), name: z.string(), slug: z.string() });
export type Skill = z.infer<typeof Skill>;
