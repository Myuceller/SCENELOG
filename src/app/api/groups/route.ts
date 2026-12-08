import { z } from 'zod';
import { authenticate } from '@/server/auth/authenticate';
import { readJsonBody } from '@/server/archive/schema';
import { errorResponse, ApiError } from '@/server/http/errors';
import { groupAction } from '@/server/groups/schema';
import { createGroupRepository } from '@/server/groups/repository';
export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store',Vary:'Authorization'};
export async function GET(request:Request){try{const u=await authenticate(request);const params=new URL(request.url).searchParams;const id=params.get('id'),listId=params.get('list');if((id&&!z.uuid().safeParse(id).success)||(listId&&(!id||!z.uuid().safeParse(listId).success)))throw new ApiError(400,'INVALID_GROUP','그룹 정보를 확인해 주세요.');const repo=createGroupRepository();return Response.json(id?(listId?await repo.sharedList(u.id,id,listId):await repo.detail(u.id,id)):await repo.overview(u.id),{headers});}catch(e){return errorResponse(e);}}
export async function POST(request:Request){try{const u=await authenticate(request);const action=await readJsonBody(request,groupAction,64_000);return Response.json(await createGroupRepository().act(u.id,action),{headers});}catch(e){return errorResponse(e);}}
