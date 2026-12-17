import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const modules = new Map();
for (const id of ["model", "resolve"]) {
  const exports = {};
  const {outputText} = ts.transpileModule(fs.readFileSync("src/lib/clippings/" + id + ".ts", "utf8"), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
  });
  vm.runInNewContext(outputText, {exports, require: name => modules.get(name)});
  modules.set("./" + id, exports);
}
const {normalizeClippingRefs, normalizeClippingRef} = modules.get("./model");
const {resolveClippings} = modules.get("./resolve");
const id = n => "acbfc337-f3a2-4970-b17e-" + n.toString().padStart(12,"0");
const refs = [
  {kind:"guest",id:id(1),note:" 留言 ",content:"never retained"},
  {kind:"entry",id:id(2),note:"笔记"},
  {kind:"entry",id:id(3),note:"读者"},
  {kind:"entry",id:id(4),note:"政见"},
  {kind:"entry",id:id(5),note:"草稿"},
  {kind:"entry",id:id(6),note:"私密"},
  {kind:"guest",id:id(7),note:"撤回"},
];
assert.equal(JSON.stringify(normalizeClippingRef(refs[0])), JSON.stringify({
  kind:"guest",id:id(1),note:"留言",
}));
assert.equal(normalizeClippingRefs([refs[0], {...refs[0], id:id(1).toUpperCase()}]), null);
assert.equal(normalizeClippingRefs(Array.from({length:13}, (_,i) => ({...refs[0],id:id(i)}))), null);
assert.equal(normalizeClippingRef({...refs[0],id:"../../bad"}), null);
assert.equal(normalizeClippingRef({...refs[0],note:"📎".repeat(241)}), null);
assert.ok(normalizeClippingRef({...refs[0],note:"📎".repeat(240)}));

const entry = {id:id(2),slug:"good-article",title:"可读",excerpt:"作者导语",status:"published",collection:"essay",reading_access:"public"};
const rows = {
  entries:[
    entry,
    {...entry,id:id(3),title:"读者专属",reading_access:"reader"},
    {...entry,id:id(4),title:"政治专栏",collection:"politics"},
    {...entry,id:id(5),title:"草稿",status:"draft"},
    {...entry,id:id(6),title:"私密",reading_access:"private"},
  ],
  guest_posts:[{id:id(1),title:"访客笔记",author_name:"小明",author_handle:"ming",content:"discard this"}],
};
const db = {
  from(table) {
    let results = rows[table];
    const chain = {
      select(fields) {
        assert.ok(!fields.includes("content"));
        const aliases = fields.split(",").map(field => field.split(":")[0]);
        results = results.map(row => Object.fromEntries(aliases.map(key => [key,row[key]]))
          ).map((selected,i) => ({...selected,status:rows[table][i].status,reading_access:rows[table][i].reading_access}));
        return chain;
      },
      in(_key,ids) { results = results.filter(row => ids.includes(row.id)); return chain; },
      eq(key,value) { results = results.filter(row => row[key.split("->>").at(-1)] === value); return chain; },
      then(accept) { return accept({data:results,error:null}); },
    };
    return chain;
  },
};
const live = await resolveClippings(db, refs);
assert.deepEqual(Array.from(live, ({kind,id}) => kind + ":" + id), ["guest:" + id(1), "entry:" + id(2)]);
assert.equal(live[0].excerpt,"");
assert.equal(live[0].author,"小明 @ming");
assert.equal(live[0].href,"/community/post/" + id(1));
assert.equal(live[1].href,"/entry/good-article");
assert.equal(live[1].excerpt,"作者导语");
rows.entries[0].reading_access = "reader";
rows.guest_posts.pop();
assert.equal((await resolveClippings(db, refs)).length, 0);
console.log("PASS clippings: bounds, refs-only, ordered, authors and access/revocation");

if (process.env.PGLITE_MODULE) {
  const {PGlite} = await import(process.env.PGLITE_MODULE);
  const sql = new PGlite();
  await sql.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    grant usage on schema auth to anon, authenticated;
    create function auth.uid() returns uuid language sql stable as
      'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
    create table auth.users (id uuid primary key);
    insert into auth.users values ('${id(1)}'), ('${id(2)}');
  `);
  for (const file of ["20261217_public_sites.sql","20261218_clippings.sql"]) {
    await sql.exec(fs.readFileSync("supabase/migrations/" + file, "utf8"));
  }
  await sql.exec(`set role authenticated; set "request.jwt.claim.sub" = '${id(1)}';`);
  const append = item => sql.query("select public.append_clipping($1::jsonb) as items", [JSON.stringify(item)]);
  const item = n => ({kind:"entry",id:id(n),note:n.toString()});
  assert.equal((await append(item(1))).rows[0].items.length,1);
  assert.equal((await append({...item(1),note:"don't overwrite"})).rows[0].items[0].note,"1");
  await assert.rejects(append({...item(1), content:"no copied fields"}), e=>e.code==="22023");
  for (let n=2;n<=12;n++) await append(item(n));
  await assert.rejects(append(item(13)), e=>e.code==="23514");
  // Full drafts still permit idempotent re-collecting of existing clips.
  assert.equal((await append(item(12))).rows[0].items.length,12);
  await sql.query("insert into public.member_sites (user_id,slug,name,theme,published,clippings) values ($1,'press_test','Edition','press',true,$2::jsonb)",
    [id(1),JSON.stringify([item(1)])]);
  await sql.exec(`set "request.jwt.claim.sub" = '${id(2)}';`);
  assert.equal((await sql.query("select * from public.clipping_drafts")).rows.length,0);
  await assert.rejects(sql.query("insert into public.clipping_drafts(user_id) values($1)",[id(1)]),e=>e.code==="42501");
  assert.equal((await append(item(4))).rows[0].items.length,1);
  await sql.exec("set role anon; reset \"request.jwt.claim.sub\";");
  await assert.rejects(sql.query("select * from public.clipping_drafts"),e=>e.code==="42501");
  await assert.rejects(append(item(5)),e=>e.code==="42501");
  assert.deepEqual((await sql.query("select clippings from public.member_sites where slug='press_test'")).rows[0].clippings,[item(1)]);
  await sql.close();
  console.log("PASS clippings migration: refs-only integrity, idempotent append, bounds, draft RLS, publication snapshot");
}
