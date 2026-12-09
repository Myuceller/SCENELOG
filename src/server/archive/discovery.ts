import "server-only";
import { z } from "zod";
import { movies as sampleCatalog } from "@/data/movies";
import { mergeMovieCatalog, normalizeMovie } from "@/lib/archive-movies";
import { buildDiscoveryFeatures, buildMonthlyPreview } from "@/lib/discovery-preview";
import { buildFigureCards } from "@/lib/figure-cards";
import { getLatestLogsByMovie, getTodayInSeoul } from "@/lib/scene-model";
import { buildTasteInsights } from "@/lib/taste-insights";
import { getDatabasePool, type DatabasePool } from "@/server/db/pool";
import { ApiError, errorResponse } from "@/server/http/errors";
import { ServerTiming } from "@/server/http/server-timing";
import { emptyArchive, type ArchiveResponse } from "@/types/archive";
import { WATCHED_MOVIES_PER_PAGE, type DiscoveryOverview } from "@/types/discovery";
import { archiveSchema, writeSchema } from "./schema";

const sampleMovies = sampleCatalog.map(normalizeMovie);

export function buildDiscoveryOverview(
  userId: string,
  snapshot: ArchiveResponse & { reviewCount?: number },
  today = getTodayInSeoul(),
): DiscoveryOverview {
  const { archive, revision } = snapshot;
  const movies = mergeMovieCatalog(sampleMovies, archive.catalog);
  const logs = archive.logs.map(log => ({ ...log, userId }));
  const latestLogs = getLatestLogsByMovie(logs, userId);
  const watchedIds = new Set(latestLogs.map(log => log.movieId));
  const { insights, ratedCount } = buildTasteInsights(movies, logs, userId);
  const firstWatchedMovies = movies
    .filter(movie => watchedIds.has(movie.id))
    .slice(0, WATCHED_MOVIES_PER_PAGE)
    .map(movie => ({ ...movie, description: "", detailLoaded: false }));

  return {
    revision,
    watchedRatings: latestLogs.map(log => [log.movieId, log.rating]),
    watchlistIds: archive.watchlist,
    reviewCount: snapshot.reviewCount ?? logs.filter(log => log.review.trim().length > 0).length,
    hero: {
      cards: buildFigureCards(insights),
      ratedCount,
      ...buildMonthlyPreview(movies, logs, userId, today),
    },
    features: buildDiscoveryFeatures(movies, logs, userId, today),
    firstWatchedMovies,
  };
}

// JS String.trim()과 동일한 공백 집합으로 기존 프로필의 감상문 수를 보존한다.
const reviewWhitespace = "\u0009\u000a\u000b\u000c\u000d\u0020\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff";

// 한 쿼리에서 같은 revision의 요약을 읽고, 영화 줄거리와 개인 감상문은 DB 밖으로 전달하지 않는다.
const READ_DISCOVERY = `
  SELECT owner.revision::float8 AS revision, history.review_count AS "reviewCount",
    COALESCE((
        SELECT jsonb_agg((movie.metadata || '{"description":""}'::jsonb) ORDER BY movie.position)
        FROM scenelog.archive_movies movie WHERE movie.user_id = owner.user_id
        AND EXISTS (SELECT 1 FROM scenelog.viewing_logs log
                    WHERE log.user_id = owner.user_id AND log.movie_id = movie.movie_id)
      ), '[]'::jsonb) AS catalog,
    COALESCE((
        SELECT jsonb_agg(saved.movie_id ORDER BY saved.position)
        FROM scenelog.watchlist saved WHERE saved.user_id = owner.user_id
      ), '[]'::jsonb) AS watchlist,
    COALESCE(history.logs, '[]'::jsonb) AS logs
  FROM scenelog.archive_owners owner
  CROSS JOIN LATERAL (
    SELECT jsonb_agg(jsonb_build_object(
      'id', log.id, 'movieId', log.movie_id, 'rating', log.rating_tenths / 10.0,
      'watchedOn', COALESCE(to_char(log.watched_on, 'YYYY-MM-DD'), ''),
      'createdAt', to_char(log.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'themes', log.themes, 'review', '', 'spoiler', false
    ) ORDER BY log.position) AS logs,
    count(*) FILTER (WHERE btrim(log.review, $2) <> '')::int AS review_count
    FROM scenelog.viewing_logs log WHERE log.user_id = owner.user_id
  ) history
  WHERE owner.user_id = $1`;

const discoveryProjectionSchema = z.object({
  revision: writeSchema.shape.revision,
  catalog: archiveSchema.shape.catalog,
  watchlist: archiveSchema.shape.watchlist,
  logs: archiveSchema.shape.logs,
  reviewCount: z.number().int().nonnegative(),
});

export async function readDiscoveryOverview(
  userId: string,
  timing: ServerTiming,
  pool: DatabasePool = getDatabasePool(),
): Promise<DiscoveryOverview> {
  const client = await timing.measure("db_connect", () => pool.connect());
  try {
    const { rows } = await timing.measure("db_query", () => client.query(READ_DISCOVERY, [userId, reviewWhitespace]));
    if (!rows.length) {
      return buildDiscoveryOverview(userId, { revision: 0, archive: emptyArchive() });
    }
    const parsed = timing.measureSync("validate", () => discoveryProjectionSchema.safeParse(rows[0]));
    if (!parsed.success) {
      throw new ApiError(500, "ARCHIVE_INVALID", "저장된 기록을 읽지 못했습니다.");
    }
    const { revision, catalog, watchlist, logs, reviewCount } = parsed.data;
    return buildDiscoveryOverview(userId, { revision, archive: { catalog, watchlist, logs }, reviewCount });
  } finally {
    client.release();
  }
}

type Dependencies = {
  authenticate: (request: Request) => Promise<{ id: string }>;
  read: (userId: string, timing: ServerTiming) => Promise<DiscoveryOverview>;
};

export function createDiscoveryHandler({ authenticate, read }: Dependencies) {
  return async (request: Request) => {
    const timing = new ServerTiming();
    try {
      const user = await timing.measure("auth", () => authenticate(request));
      const overview = await timing.measure("archive", () => read(user.id, timing));
      const headers = { "Cache-Control": "private, no-store", Vary: "Authorization" };
      return timing.finish(timing.measureSync("serialize", () => Response.json(overview, { headers })));
    } catch (error) {
      return timing.finish(errorResponse(error));
    }
  };
}
