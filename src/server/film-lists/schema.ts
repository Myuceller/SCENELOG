import 'server-only';
import { z } from 'zod';
import { movie } from '@/server/archive/schema';
export const listId = z.uuid();
export const listContent = z.object({
  title: z.string().trim().min(1).max(60), description: z.string().trim().max(500),
  visibility: z.enum(['private', 'friends', 'public']),
  items: z.array(z.object({ movie, note: z.string().trim().max(200) }).strict()),
}).strict().refine(value => new Set(value.items.map(i => i.movie.id)).size === value.items.length, { message: '같은 영화는 한 번만 추가할 수 있어요.' });
export const listWrite = z.object({ content: listContent, revision: z.number().int().min(0).max(2147483646) }).strict();
export const listDelete = z.object({ revision: z.number().int().min(0).max(2147483646) }).strict();
