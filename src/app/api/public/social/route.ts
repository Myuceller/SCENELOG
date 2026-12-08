import { z } from "zod";
import { readPublicSocial } from "@/server/social/public-repository";
import { ApiError, errorResponse } from "@/server/http/errors";
const schema = z.object({ profile: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/).optional(), q: z.string().trim().max(60).default(""), page: z.coerce.number().int().min(1).max(1000).default(1) }).strict();
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    if ([...params.keys()].some(key => params.getAll(key).length > 1)) throw new ApiError(400, "INVALID_QUERY", "검색 조건을 확인해 주세요.");
    const parsed = schema.safeParse(Object.fromEntries(params));
    if (!parsed.success) throw new ApiError(400, "INVALID_QUERY", "검색 조건을 확인해 주세요.");
    return Response.json(await readPublicSocial(parsed.data), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}
