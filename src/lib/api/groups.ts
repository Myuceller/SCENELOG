import { getSupabaseClient } from '@/lib/supabase/client';
import type { GroupAction } from '@/server/groups/schema';
export async function requestGroups<T>(userId:string,id?:string,action?:GroupAction,signal?:AbortSignal,listId?:string):Promise<T>{
 const {data,error}=await getSupabaseClient().auth.getSession();if(error||data.session?.user.id!==userId)throw new Error('다시 로그인해 주세요.');
 const response=await fetch(`/api/groups${id?`?id=${encodeURIComponent(id)}${listId?`&list=${encodeURIComponent(listId)}`:''}`:''}`,{method:action?'POST':'GET',cache:'no-store',signal,headers:{Authorization:`Bearer ${data.session.access_token}`,...(action?{'Content-Type':'application/json'}:{})},...(action?{body:JSON.stringify(action)}:{})});
 const payload=await response.json();if(!response.ok)throw new Error(payload?.error?.message??'그룹을 불러오지 못했어요.');return payload;
}
