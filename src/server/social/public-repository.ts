import "server-only";
import { getDatabasePool, type DatabasePool } from "@/server/db/pool";
import { ApiError } from "@/server/http/errors";
import { avatarUrl } from "@/server/supabase/storage";
import { findAchievement } from "@/lib/achievements";
import type { PublicProfile, PublicSocial } from "@/types/public-social";
import type { SocialRecord } from "@/types/social";

export interface PublicQuery { profile?: string; q: string; page: number }
type RecordRow = Omit<SocialRecord, "avatarUrl" | "rating"> & { avatarPath: string | null; rating: string | number | null };
const PAGE_SIZE = 10;

/** Public reads never create an identity or reuse the private archive API. */
export function createPublicReader(getPool: () => DatabasePool = getDatabasePool) {
  return async function read({ profile, q, page }: PublicQuery): Promise<PublicSocial> {
    try {
      const client = await getPool().connect();
      try {
        const { rows: profiles } = await client.query<PublicProfile>(`SELECT p.user_id AS id, p.display_name AS "displayName",
          (SELECT count(*)::int FROM (SELECT DISTINCT ON (movie_id) rating_tenths FROM scenelog.viewing_logs WHERE user_id = p.user_id ORDER BY movie_id, created_at DESC, position DESC) latest WHERE rating_tenths IS NOT NULL) AS "ratedCount",
          (SELECT count(*)::int FROM scenelog.viewing_logs WHERE user_id = p.user_id AND btrim(review) <> '') AS "reviewCount"
          FROM scenelog.profiles p WHERE p.collection_visibility = 'public'
          AND ($1::text IS NULL OR p.user_id = $1) AND strpos(lower(p.display_name), lower($2)) > 0
          ORDER BY p.display_name, p.user_id LIMIT 10`, [profile ?? null, q]);
        if (profile && !profiles.length) throw new ApiError(404, "PUBLIC_PROFILE_NOT_FOUND", "공개된 기록을 찾을 수 없습니다.");
        // Recheck visibility in the records query to cover privacy changes
        // between these reads. Never include friends-only or private records.
        const { rows } = await client.query<RecordRow>(`SELECT l.id, l.user_id AS "userId", p.display_name AS "displayName",
          p.avatar_path AS "avatarPath", p.equipped_title AS "equippedTitle", m.metadata AS movie,
          l.rating_tenths / 10.0 AS rating, l.review, l.spoiler,
          to_char(l.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "createdAt"
          FROM scenelog.viewing_logs l JOIN scenelog.profiles p ON p.user_id = l.user_id
          JOIN scenelog.archive_movies m ON m.user_id = l.user_id AND m.movie_id = l.movie_id
          WHERE p.collection_visibility = 'public' AND ($1::text IS NULL OR p.user_id = $1)
          AND strpos(lower(p.display_name), lower($2)) > 0
          ORDER BY l.created_at DESC, l.user_id, l.id DESC LIMIT $3 OFFSET $4`,
        [profile ?? null, q, PAGE_SIZE + 1, (page - 1) * PAGE_SIZE]);
        return { profiles, records: rows.slice(0, PAGE_SIZE).map(({ avatarPath, rating, ...record }) => ({ ...record, equippedTitle: findAchievement(record.equippedTitle).id, avatarUrl: avatarUrl(avatarPath), rating: rating === null ? null : Number(rating) })), page, hasNext: rows.length > PAGE_SIZE };
      } finally { client.release(); }
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(503, "PUBLIC_RECORDS_UNAVAILABLE", "공개 기록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
    }
  };
}
export const readPublicSocial = createPublicReader();
