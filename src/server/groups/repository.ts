import 'server-only';
import { randomUUID } from 'node:crypto';
import { getDatabasePool, type DatabasePool, type DatabaseClient } from '@/server/db/pool';
import { inTransaction } from '@/server/db/transaction';
import { ApiError } from '@/server/http/errors';
import type { GroupAction } from './schema';
const unavailable=()=>new ApiError(404,'GROUP_NOT_FOUND','그룹을 찾을 수 없거나 접근 권한이 없어요.');
export function createGroupRepository(pool:()=>DatabasePool=getDatabasePool){
 const run=<T>(fn:(c:DatabaseClient)=>Promise<T>)=>inTransaction(pool(),fn);
 const member=async(c:DatabaseClient,g:string,u:string)=>{const r=await c.query('SELECT 1 FROM scenelog.group_members WHERE group_id=$1 AND user_id=$2 AND status=\'member\'',[g,u]);if(!r.rows.length)throw unavailable();};
 const owner=async(c:DatabaseClient,g:string,u:string)=>{const r=await c.query('SELECT 1 FROM scenelog.friend_groups WHERE id=$1 AND owner_id=$2',[g,u]);if(!r.rows.length)throw unavailable();};
 async function invite(c:DatabaseClient,g:string,u:string,ids:string[]){for(const id of ids){const f=await c.query("SELECT 1 FROM scenelog.friendships WHERE status='accepted' AND ((requester_id=$1 AND recipient_id=$2) OR (requester_id=$2 AND recipient_id=$1))",[u,id]);if(!f.rows.length)throw new ApiError(400,'NOT_FRIEND','친구에게만 초대장을 보낼 수 있어요.');await c.query("INSERT INTO scenelog.group_members(group_id,user_id,status,invited_by) VALUES($1,$2,'invited',$3) ON CONFLICT DO NOTHING",[g,id,u]);}}
 return {
  overview:(u:string)=>run(async c=>({groups:(await c.query(`SELECT g.id,g.name,g.owner_id AS "ownerId",(SELECT count(*)::int FROM scenelog.group_members m WHERE m.group_id=g.id AND m.status='member') AS "memberCount" FROM scenelog.friend_groups g JOIN scenelog.group_members m ON m.group_id=g.id WHERE m.user_id=$1 AND m.status='member' ORDER BY g.created_at DESC`,[u])).rows,invitations:(await c.query(`SELECT g.id,g.name,p.display_name AS "inviterName" FROM scenelog.group_members m JOIN scenelog.friend_groups g ON g.id=m.group_id JOIN scenelog.profiles p ON p.user_id=m.invited_by WHERE m.user_id=$1 AND m.status='invited' ORDER BY m.created_at DESC`,[u])).rows})),
  detail:(u:string,g:string)=>run(async c=>{await member(c,g,u);const groups=await c.query('SELECT id,name,owner_id AS "ownerId" FROM scenelog.friend_groups WHERE id=$1',[g]);const members=await c.query(`SELECT p.user_id AS id,p.display_name AS name FROM scenelog.group_members m JOIN scenelog.profiles p ON p.user_id=m.user_id WHERE m.group_id=$1 AND m.status='member' ORDER BY m.created_at`,[g]);const shares=await c.query(`SELECT s.id,s.author_id AS "authorId",p.display_name AS "authorName",s.movie,s.list_id AS "listId",l.title AS "listTitle",s.note,s.created_at::text AS "createdAt" FROM scenelog.group_shares s JOIN scenelog.profiles p ON p.user_id=s.author_id LEFT JOIN scenelog.film_lists l ON l.id=s.list_id WHERE s.group_id=$1 ORDER BY s.created_at DESC,s.id DESC`,[g]);return {group:groups.rows[0],members:members.rows,shares:shares.rows};}),
  sharedList:(u:string,g:string,id:string)=>run(async c=>{await member(c,g,u);const r=await c.query(`SELECT l.id,l.owner_id AS "ownerId",p.display_name AS "ownerName",l.title,l.description,l.visibility,l.items,l.revision,l.updated_at::text AS "updatedAt" FROM scenelog.film_lists l JOIN scenelog.profiles p ON p.user_id=l.owner_id WHERE l.id=$2 AND EXISTS (SELECT 1 FROM scenelog.group_shares s WHERE s.group_id=$1 AND s.list_id=l.id)`,[g,id]);if(!r.rows.length)throw unavailable();return r.rows[0];}),
  act:(u:string,a:GroupAction)=>run(async c=>{
   if(a.action==='create'){const id=randomUUID();await c.query('INSERT INTO scenelog.friend_groups(id,name,owner_id) VALUES($1,$2,$3)',[id,a.name,u]);await c.query("INSERT INTO scenelog.group_members(group_id,user_id,status,invited_by) VALUES($1,$2,'member',$2)",[id,u]);await invite(c,id,u,a.invitees);return{id};}
   if(a.action==='invite'){await owner(c,a.groupId,u);await invite(c,a.groupId,u,a.invitees);return{ok:true};}
   if(a.action==='accept'||a.action==='decline'){const r=a.action==='accept'?await c.query("UPDATE scenelog.group_members SET status='member' WHERE group_id=$1 AND user_id=$2 AND status='invited' RETURNING group_id",[a.groupId,u]):await c.query("DELETE FROM scenelog.group_members WHERE group_id=$1 AND user_id=$2 AND status='invited' RETURNING group_id",[a.groupId,u]);if(!r.rows.length)throw unavailable();return{ok:true};}
   await member(c,a.groupId,u);
   if(a.action==='movie'){await c.query('INSERT INTO scenelog.group_shares(id,group_id,author_id,movie,note) VALUES($1,$2,$3,$4::jsonb,$5)',[randomUUID(),a.groupId,u,JSON.stringify(a.movie),a.note]);}
   if(a.action==='list'){const l=await c.query('SELECT 1 FROM scenelog.film_lists WHERE id=$1 AND owner_id=$2',[a.listId,u]);if(!l.rows.length)throw new ApiError(404,'LIST_NOT_FOUND','내 리스트를 찾을 수 없어요.');const inserted=await c.query('INSERT INTO scenelog.group_shares(id,group_id,author_id,list_id,note) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id',[randomUUID(),a.groupId,u,a.listId,a.note]);if(!inserted.rows.length)throw new ApiError(409,'ALREADY_SHARED','이미 이 그룹에 공유한 리스트예요.');}
   if(a.action==='removeShare'){const r=await c.query('DELETE FROM scenelog.group_shares WHERE id=$1 AND group_id=$2 AND author_id=$3 RETURNING id',[a.shareId,a.groupId,u]);if(!r.rows.length)throw unavailable();}
   return{ok:true};
  }),
 };
}
