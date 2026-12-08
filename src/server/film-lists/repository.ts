import 'server-only';
import { randomUUID } from 'node:crypto';
import { getDatabasePool, type DatabasePool, type DatabaseClient } from '@/server/db/pool';
import { inTransaction } from '@/server/db/transaction';
import { ApiError } from '@/server/http/errors';
import { initialProfileName } from '@/lib/profile-name';
import type { FilmList, FilmListContent } from '@/types/film-list';
const fields = `l.id, l.owner_id AS "ownerId", p.display_name AS "ownerName", l.title, l.description, l.visibility, l.items, l.revision, l.updated_at::text AS "updatedAt"`;
const access = `(l.owner_id = $2 OR l.visibility = 'public' OR (l.visibility = 'friends' AND EXISTS (
  SELECT 1 FROM scenelog.friendships f WHERE f.status = 'accepted' AND
  ((f.requester_id = $2 AND f.recipient_id = l.owner_id) OR (f.recipient_id = $2 AND f.requester_id = l.owner_id)))))`;
export function createListRepository(pool: () => DatabasePool = getDatabasePool) {
  async function run<T>(fn: (client: DatabaseClient) => Promise<T>): Promise<T> {
    try { return await inTransaction(pool(), fn); }
    catch (error) { if (error instanceof ApiError) throw error; throw new ApiError(503, 'LIST_UNAVAILABLE', '리스트를 저장하거나 불러오지 못했어요. 다시 시도해 주세요.'); }
  }
  async function read(client: DatabaseClient, id: string, viewer: string | null) {
    const { rows: [list] } = await client.query<FilmList>(`SELECT ${fields} FROM scenelog.film_lists l JOIN scenelog.profiles p ON p.user_id = l.owner_id WHERE l.id = $1 AND ${access}`, [id, viewer]);
    if (!list) throw new ApiError(404, 'LIST_NOT_FOUND', '리스트가 없거나 볼 수 있는 권한이 없어요. 친구 공개 리스트는 로그인 후 확인해 주세요.');
    return list;
  }
  return {
    mine: (uid: string) => run(async c => (await c.query<FilmList>(`SELECT ${fields} FROM scenelog.film_lists l JOIN scenelog.profiles p ON p.user_id = l.owner_id WHERE l.owner_id = $1 ORDER BY l.updated_at DESC, l.id`, [uid])).rows),
    read: (id: string, viewer: string | null) => run(c => read(c, id, viewer)),
    create: (uid: string, content: FilmListContent) => run(async c => {
      await c.query('INSERT INTO scenelog.profiles(user_id, display_name) VALUES ($1,$2) ON CONFLICT DO NOTHING', [uid, initialProfileName(uid, undefined)]);
      const id = randomUUID();
      await c.query('INSERT INTO scenelog.film_lists(id, owner_id, title, description, visibility, items) VALUES ($1,$2,$3,$4,$5,$6::jsonb)', [id,uid,content.title,content.description,content.visibility,JSON.stringify(content.items)]);
      return read(c,id,uid);
    }),
    update: (uid: string,id: string,content: FilmListContent,revision: number) => run(async c => {
      const { rows } = await c.query('UPDATE scenelog.film_lists SET title=$3, description=$4, visibility=$5, items=$6::jsonb, revision=revision+1, updated_at=now() WHERE id=$1 AND owner_id=$2 AND revision=$7 RETURNING id', [id,uid,content.title,content.description,content.visibility,JSON.stringify(content.items),revision]);
      if (!rows.length) throw new ApiError(409,'LIST_CONFLICT','리스트가 변경되었거나 수정 권한이 없어요. 내 리스트에서 다시 열어 주세요.');
      return read(c,id,uid);
    }),
    remove: (uid: string,id: string,revision: number) => run(async c => {
      const { rows } = await c.query('DELETE FROM scenelog.film_lists WHERE id=$1 AND owner_id=$2 AND revision=$3 RETURNING id',[id,uid,revision]);
      if (!rows.length) throw new ApiError(409,'LIST_CONFLICT','리스트가 변경되었거나 삭제 권한이 없어요. 내 리스트에서 다시 열어 주세요.');
    }),
  };
}
