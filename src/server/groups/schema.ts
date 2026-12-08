import 'server-only';
import { z } from 'zod';
import { movie } from '@/server/archive/schema';
const groupId=z.uuid();
const userId=z.string().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/);
export const groupAction=z.discriminatedUnion('action',[
 z.object({action:z.literal('create'),name:z.string().trim().min(1).max(60),invitees:z.array(userId).max(100).refine(ids=>new Set(ids).size===ids.length)}).strict(),
 z.object({action:z.literal('invite'),groupId,invitees:z.array(userId).min(1).max(100).refine(ids=>new Set(ids).size===ids.length)}).strict(),
 z.object({action:z.enum(['accept','decline']),groupId}).strict(),
 z.object({action:z.literal('movie'),groupId,movie,note:z.string().trim().max(200)}).strict(),
 z.object({action:z.literal('list'),groupId,listId:z.uuid(),note:z.string().trim().max(200)}).strict(),
 z.object({action:z.literal('removeShare'),groupId,shareId:z.uuid()}).strict(),
]);
export type GroupAction=z.infer<typeof groupAction>;
