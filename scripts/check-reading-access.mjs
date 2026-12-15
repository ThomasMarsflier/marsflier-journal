import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import ts from 'typescript';
const compile=p=>ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const helper={exports:{}};vm.runInNewContext(compile('./src/lib/entry-access.ts'),{exports:helper.exports});
const access=helper.exports;
assert.equal(access.readingAccess(null),'reader');assert.equal(access.readingAccess({reading_access:'public'}),'public');assert.equal(access.isListedEntry({status:'published',meta:{reading_access:'private'}}),false);
let row,user,unlocked=false;
const chain={select(){return this},eq(){return this},maybeSingle:async()=>({data:row,error:null})};
const next={json:(body,options={})=>({body,status:options.status||200,headers:options.headers})};
const route={exports:{}};
vm.runInNewContext(compile('./src/app/api/entries/[slug]/route.ts'),{exports:route.exports,require:name=>({'@/lib/entry-access':access,'next/headers':{cookies:async()=>({get:()=>unlocked?{value:'1'}:undefined})},'next/server':{NextResponse:next},'@/lib/auth/roles':{isAdminUser:u=>u?.admin===true},'@/lib/supabase/server':{createClient:async()=>({auth:{getUser:async()=>({data:{user}})},from:()=>chain})}}[name])});
(async()=>{
 const cases=[['public anonymous',{reading_access:'public'},null,200],['old entry anonymous',{},null,401],['reader signed in',{reading_access:'reader'},{id:'reader'},200],['private reader',{reading_access:'private'},{id:'reader'},404],['private anonymous',{reading_access:'private'},null,404],['public discourse locked',{reading_access:'public',collection:'politics'},null,403],['discourse owner',{collection:'politics'},{id:'owner',admin:true},200]];
 for(const [name,meta,identity,status] of cases){row={content_md:'TEST ARTICLE BODY',meta};user=identity;const r=await route.exports.GET({}, {params:Promise.resolve({slug:'test'})});assert.equal(r.status,status,name);if(status!==200)assert.ok(!r.body.content,name+' leaked body');console.log('PASS '+name)}
 row=null;const missing=await route.exports.GET({}, {params:Promise.resolve({slug:'missing'})});assert.equal(missing.status,404);console.log('PASS missing article');console.log('PASS default permission and private listing checks');
})().catch(e=>{console.error(e);process.exit(1)});
