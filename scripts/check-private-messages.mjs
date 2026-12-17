import assert from "node:assert/strict";
import fs from "node:fs/promises";

if(!process.env.PGLITE_MODULE)throw Error("Set PGLITE_MODULE to the isolated PGlite ESM module.");
const { PGlite }=await import(process.env.PGLITE_MODULE);
const db=new PGlite();
const uid=n=>"750ca17c-0000-4000-8000-"+String(n).padStart(12,"0");
await db.exec(`
  create role anon;
  create role authenticated;
  create schema auth;
  create function auth.uid() returns uuid language sql stable as
    'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
  grant usage on schema auth to anon,authenticated;
  create table auth.users(id uuid primary key);
  create table public.guest_profiles(user_id uuid primary key references auth.users(id),handle text);
  insert into auth.users values ('${uid(1)}'),('${uid(2)}'),('${uid(3)}'),('${uid(4)}');
  insert into public.guest_profiles values ('${uid(1)}','alpha'),('${uid(2)}','bravo'),('${uid(3)}','charlie'),('${uid(4)}','delta');
`);
await db.exec(await fs.readFile("supabase/migrations/20261223_private_messages.sql","utf8"));
async function auth(n){
 await db.exec("reset role; set role authenticated");
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid(n)]);
}
function denied(p, code = "42501"){return assert.rejects(p,e=>e.code===code)}
async function request(handle){
 return (await db.query("select public.dm_request($1) as id",[handle])).rows[0].id;
}
async function decision(id, op){return db.query("select public.dm_decide($1,$2)",[id, op])}
async function send(id, text="Test note"){return db.query("select public.dm_send($1,$2)",[id,text])}
const prefs=enabled=>db.query("select public.dm_set_preferences($1)",[enabled]);
const threads=()=>db.query("select id,state from public.dm_threads");
const messages=()=>db.query("select thread_id,body from public.dm_messages");
await db.exec("set role anon");
await denied(threads());
await denied(request("bravo"));
await auth(1);
await denied(request("bravo"),"P0001");
await denied(db.query("insert into public.dm_settings values($1,true)",[uid(2)]));
await auth(2);
await prefs(true);
await auth(1);
assert.equal((await db.query("select * from public.dm_settings")).rows.length,0);
const t=await request("bravo");
await denied(request("bravo"),"P0001");
await denied(decision(t,"accept"),"22023");
await denied(send(t));
await auth(3);
assert.equal((await threads()).rows.length,0);
await denied(decision(t,"block"));
await auth(2);
assert.equal((await threads()).rows[0].state,"pending");
assert.equal((await messages()).rows.length,0);
await decision(t,"accept");
await send(t,"双方参与的独立测试");
await auth(1);
assert.equal((await messages()).rows[0].body,"双方参与的独立测试");
await denied(send(t," \n\t "),"22023");
await denied(db.query("insert into public.dm_messages(thread_id,sender_id,body) values($1,$2,'spoof')",[t,uid(2)]));
for(let j=0;j<12;j++)await send(t,"limit "+j);
await denied(send(t),"P0001");
await auth(3);
assert.equal((await messages()).rows.length,0);
await denied(send(t));
await auth(2);
await decision(t,"block");
assert.equal((await threads()).rows[0].state,"blocked");
await auth(1);
await denied(send(t));
await denied(request("bravo"),"P0001");
await auth(4);
await prefs(true);
await auth(1);
const t2=await request("delta");
await auth(4);
await decision(t2,"decline");
await denied(send(t2));
await auth(1);
assert.equal((await threads()).rows.find(x=>x.id===t2).state,"closed");
await denied(request("delta"),"P0001");
await db.exec("reset role; update public.guest_profiles set handle='bravo' where user_id='"+uid(4)+"'");
await auth(3);
await denied(request("bravo"),"P0001");
await db.close();
console.log("PASS private messages: default closed, exact/unique handle, no invitation message, receiver acceptance, private RLS, blocked and closed pairs, per-minute rate limit.");
