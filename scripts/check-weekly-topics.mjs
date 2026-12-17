import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const id = n => "a11e0936-0a64-4c56-8dfe-" + n.toString().padStart(12,"0");
const pie = process.env.PGLITE_MODULE;
const modules = new Map();
for (const [file,keys] of [
  ["clippings/model", ["../clippings/model","./model"]],
  ["topics/model",["topics","@/lib/topics/model"]],
  ["clippings/resolve",["clippings"]],
]) {
  const exports = {};
  const {outputText}=ts.transpileModule(fs.readFileSync("src/lib/"+file+".ts","utf8"),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
  });
  vm.runInNewContext(outputText,{exports,URL,require:name=>modules.get(name)});
  for (const key of keys) modules.set(key,exports);
}
const {currentPressWeek,isWeekStart,publicSourceUrl,orderedTopicIds}=modules.get("topics");
assert.equal(currentPressWeek(new Date("2026-12-20T16:00:00Z")),"2026-12-21");
assert.equal(currentPressWeek(new Date("2026-12-20T15:59:59Z")),"2026-12-14");
assert.ok(isWeekStart("2026-12-21"));
assert.ok(!isWeekStart("2026-12-22"));
for (const url of ["javascript:3","//source.com","https://user:password@test.example","http://","https://x.test/Z one"])
  assert.equal(publicSourceUrl(url),null);
assert.equal(publicSourceUrl("https://example.org/reference?a=b"),"https://example.org/reference?a=b");
assert.equal(orderedTopicIds([id(1),id(1).toUpperCase()],12),null);

const {resolveClippings}=modules.get("clippings");
const row={id:id(10),author:"测试读者",perspective:"我的经验",question_id:id(9),topic_questions:{title:"一个问题",state:"public"}};
const dbStub={from(table){
  assert.equal(table,"topic_answers");
  const lookup={
    select(fields){assert.ok(!fields.includes("body"));return lookup},
    eq(){return lookup},
    in(){return lookup},
    then(done){return done({data:[row],error:null})},
  };
  return lookup;
}};
const refs=[{kind:"answer",id:id(10),note:"选读"}];
const clips=await resolveClippings(dbStub,refs);
assert.equal(clips[0].href,"/topics?id="+id(9)+"#answer-"+id(10));
assert.equal(clips[0].excerpt,"我的经验");
row.topic_questions.state="withdrawn";
assert.equal((await resolveClippings(dbStub,refs)).length,0);
console.log("PASS weekly date boundaries, optional reference URLs, answer citation and live parent visibility");

if (pie) {
  const {PGlite}=await import(pie);
  const db=new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    grant usage on schema auth to anon,authenticated;
    create function auth.uid() returns uuid language sql stable as
      'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
    create function auth.jwt() returns jsonb language sql stable as
      'select coalesce(nullif(current_setting(''request.jwt.claims'',true),''''),''{}'')::jsonb';
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${id(1)}'), ('${id(2)}'), ('${id(3)}');
  `);
  for (const f of [
    "20261217_public_sites.sql","20261218_clippings.sql","20261219_weekly_topics.sql","20261220_reader_issue_history.sql",
  ]) await db.exec(fs.readFileSync("supabase/migrations/"+f,"utf8"));
  await db.query("insert into public.topic_curators(user_id) values($1)",[id(3)]);
  const auth=async(n,claims={})=>{
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[id(n),JSON.stringify(claims)]);
  };
  const anon=()=>db.exec('set role anon; reset "request.jwt.claim.sub"; reset "request.jwt.claims"');
  const denied=(fn)=>assert.rejects(fn,e=>e.code==="42501");
  const addQ=async(owner,kind,state)=>(await db.query(
    "insert into public.topic_questions(author_id,author,title,body,kind,state) values($1,'Reader','An example','How do I start?',$2,$3) returning id",
    [id(owner),kind,state],
  )).rows[0].id;
  const addA=async(owner,q,state)=>(await db.query(
    "insert into public.topic_answers(author_id,author,question_id,body,state) values($1,'Reader',$2,'I suggest this method',$3) returning id",
    [id(owner),q,state],
  )).rows[0].id;
  const state=(table,item,value)=>db.query("update public."+table+" set state=$2 where id=$1 returning id",[item,value]);
  const mark=a=>db.query("insert into public.topic_helpful(answer_id) values($1) on conflict do nothing",[a]);
  const follow=(owner,q)=>db.query("insert into public.topic_follows(user_id,question_id) values($1,$2) on conflict do nothing",[id(owner),q]);
  const publish=(q,a)=>db.query("insert into public.topic_issues(slug,title,summary,week_start,question_ids,answer_ids) values('edition-one','This week','Consider this','2026-12-21',$1,$2) returning id",[q,a]);

  await auth(1);
  const q=await addQ(1,"practical","draft");
  const discussion=await addQ(1,"discussion","public");
  const otherQ=await addQ(1,"practical","public");
  assert.equal((await db.query("select id from public.topic_questions where id=$1",[q])).rows.length,1);
  await anon();
  assert.equal((await db.query("select id from public.topic_questions where id=$1",[q])).rows.length,0);
  await denied(()=>addQ(1,"practical","public"));
  await auth(2);
  await denied(()=>addA(2,q,"draft"));
  await denied(()=>follow(2,q));
  assert.equal((await state("topic_questions",q,"public")).rows.length,0);
  await auth(1);
  assert.equal((await state("topic_questions",q,"public")).rows.length,1);
  await auth(2);
  await denied(()=>follow(1,q));
  await follow(2,q); await follow(2,q);
  const a=await addA(2,q,"public"), draft=await addA(2,q,"draft"),
    unrelated=await addA(2,otherQ,"public"), discussed=await addA(2,discussion,"public");
  await denied(()=>mark(a));
  assert.equal((await db.query("select * from public.topic_follows")).rows.length,1);

  await auth(1,{user_metadata:{role:"admin"},email:"reader@example.test"});
  await denied(()=>publish([q],[a]));
  assert.equal((await db.query("select id from public.topic_answers where id=$1",[draft])).rows.length,0);
  assert.equal((await state("topic_answers",a,"withdrawn")).rows.length,0);
  assert.equal((await db.query("select * from public.topic_follows")).rows.length,0);
  await denied(()=>mark(discussed));
  await denied(()=>mark(draft));
  await mark(a); await mark(a);
  const self=await addA(1,q,"public");
  await denied(()=>mark(self));
  await denied(()=>db.query("insert into public.topic_curators(user_id) values($1)",[id(1)]));
  assert.equal((await db.query("select public.topic_can_curate() as allowed")).rows[0].allowed,false);
  await auth(3);
  assert.equal((await db.query("select public.topic_can_curate() as allowed")).rows[0].allowed,true);
  await denied(()=>publish([q],[unrelated]));
  await denied(()=>publish([q],[draft]));
  const issue=(await publish([q],[a])).rows[0].id;
  await assert.rejects(publish([q],[a]),e=>e.code==="23505");
  await denied(()=>db.query("update public.topic_issues set title='overwrite' where id=$1",[issue]));

  await auth(2);
  const clip={kind:"answer", id:a, note:"Why I selected this answer"};
  assert.equal((await db.query("select public.append_clipping($1::jsonb) as items",[JSON.stringify(clip)])).rows[0].items.length,1);
  const personal=(await db.query(`insert into public.reader_issues(author_id,name,title,preface,clippings)
    values($1,'Reader','My issue','Listen to this',$2::jsonb) returning id,number`,[id(2),JSON.stringify([clip])])).rows[0];
  assert.ok(Number(personal.number)>=1);
  await denied(()=>db.query("update public.reader_issues set title='overwrite' where id=$1",[personal.id]));
  await denied(()=>db.query("insert into public.reader_issues(author_id,name,title,clippings) values($1,'mine','My issue',$2::jsonb)",[id(1),JSON.stringify([clip])]));
  await anon();
  assert.equal((await db.query("select * from public.topic_helpful")).rows.length,1);
  assert.equal((await db.query("select * from public.reader_issues where id=$1",[personal.id])).rows.length,1);
  await denied(()=>db.query("select * from public.topic_follows"));
  await auth(1);
  await state("topic_questions",q,"withdrawn");
  await anon();
  assert.equal((await db.query("select * from public.topic_answers where id=$1",[a])).rows.length,0);
  assert.equal((await db.query("select * from public.topic_helpful")).rows.length,0);
  assert.deepEqual((await db.query("select answer_ids from public.topic_issues where id=$1",[issue])).rows[0].answer_ids,[a]);
  await db.close();
  console.log("PASS database: owner-only drafts and mutations, private follows, practical asker acknowledgement, curator-only immutable issues, clipping validation and withdrawal");
}
