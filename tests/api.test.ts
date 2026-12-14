import test from 'node:test';
import assert from 'node:assert/strict';
import { GET, POST, PUT } from '../app/api/[...path]/route';
const uid='00000000-0000-4000-8000-000000000001',owner='00000000-0000-4000-8000-000000000002',cid='00000000-0000-4000-8000-000000000003',docid='00000000-0000-4000-8000-000000000004';
test('API rejects anonymous calls before opening database resources',async()=>{
 const response=await GET(new Request('https://lexmarket.test/api/cases'),{params:Promise.resolve({path:['cases']})});
 assert.equal(response.status,401);
});
test('API denies guessed private document IDs and does not contact Storage',async t=>{
 const oldUrl=process.env.NEXT_PUBLIC_SUPABASE_URL,oldKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
 process.env.NEXT_PUBLIC_SUPABASE_URL='https://project.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY='test-key-not-a-secret';
 t.after(()=>{if(oldUrl===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_URL;else process.env.NEXT_PUBLIC_SUPABASE_URL=oldUrl;if(oldKey===undefined)delete process.env.SUPABASE_SERVICE_ROLE_KEY;else process.env.SUPABASE_SERVICE_ROLE_KEY=oldKey;});
 const calls:string[]=[];
 t.mock.method(globalThis,'fetch',async (input:RequestInfo|URL)=>{
  const url=new URL(input instanceof Request?input.url:input.toString());calls.push(url.pathname);
  let data:unknown;
  if(url.pathname==='/auth/v1/user')data={id:uid,email:'lawyer@example.test',email_confirmed_at:'2026-01-01T00:00:00Z'};
  else if(url.pathname==='/rest/v1/profiles')data=[{id:uid,name:'Lawyer',role:'lawyer',verification:'verified'}];
  else if(url.pathname==='/rest/v1/rpc/take_rate')data=true;
  else if(url.pathname==='/rest/v1/documents')data=[{id:docid,case_id:cid,path:'private-file',state:'clean'}];
  else if(url.pathname==='/rest/v1/cases')data=[{id:cid,owner_id:owner,description:'PRIVATE LEGAL FACTS'}];
  else if(url.pathname==='/rest/v1/access_requests')data=[];
  else throw new Error('Unexpected backend request '+url.pathname);
  return new Response(JSON.stringify(data),{status:200,headers:{'Content-Type':'application/json'}});
 });
 const response=await GET(new Request('https://lexmarket.test/api/documents/'+docid,{headers:{Authorization:'Bearer fake-user-token'}}),{params:Promise.resolve({path:['documents',docid]})});
 assert.equal(response.status,403);assert.equal(calls.some(p=>p.startsWith('/storage')),false);assert.doesNotMatch(await response.text(),/PRIVATE LEGAL FACTS|private-file/);
});
test('retrying a case creation returns the same case and cannot claim another owner',async t=>{
 const oldUrl=process.env.NEXT_PUBLIC_SUPABASE_URL,oldKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
 process.env.NEXT_PUBLIC_SUPABASE_URL='https://project.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY='test-key-not-a-secret';
 t.after(()=>{if(oldUrl===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_URL;else process.env.NEXT_PUBLIC_SUPABASE_URL=oldUrl;if(oldKey===undefined)delete process.env.SUPABASE_SERVICE_ROLE_KEY;else process.env.SUPABASE_SERVICE_ROLE_KEY=oldKey;});
 let otherOwner=false;
 t.mock.method(globalThis,'fetch',async(input:RequestInfo|URL,options?:RequestInit)=>{
  const url=new URL(input instanceof Request?input.url:input.toString());
  if(url.pathname!=='/rest/v1/rpc/take_rate')assert.notEqual(options?.method,'POST','a retry must not insert');
  let data:unknown;
  if(url.pathname==='/auth/v1/user')data={id:uid,email:'client@example.test',email_confirmed_at:'2026-01-01T00:00:00Z'};
  else if(url.pathname==='/rest/v1/profiles')data=[{id:uid,name:'Client',role:'client'}];
  else if(url.pathname==='/rest/v1/rpc/take_rate'){assert.ok(String(options?.body).includes(':api'));data=true;}
  else if(url.pathname==='/rest/v1/cases')data=[{id:cid,owner_id:otherOwner?owner:uid}];
  else throw new Error('Unexpected request '+url.pathname);
  return new Response(JSON.stringify(data),{status:200,headers:{'Content-Type':'application/json'}});
 });
 const request=()=>new Request('https://lexmarket.test/api/cases',{method:'POST',headers:{Authorization:'Bearer test-token','Content-Type':'application/json'},body:JSON.stringify({id:cid,title:'Mi reclamación laboral',category:'Laboral',city:'Bogotá',service:'Revisar y orientar',description:'Este relato es de prueba y contiene los hechos de un caso ficticio.'})});
 const response=await POST(request(),{params:Promise.resolve({path:['cases']})});assert.equal(response.status,200);assert.deepEqual(await response.json(),{id:cid});
 otherOwner=true;const rejected=await POST(request(),{params:Promise.resolve({path:['cases']})});assert.equal(rejected.status,409);
});
test('chat attachment cannot be downloaded by another lawyer even with access to the same case',async t=>{
 const oldUrl=process.env.NEXT_PUBLIC_SUPABASE_URL,oldKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
 process.env.NEXT_PUBLIC_SUPABASE_URL='https://project.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY='test-key-not-a-secret';
 t.after(()=>{if(oldUrl===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_URL;else process.env.NEXT_PUBLIC_SUPABASE_URL=oldUrl;if(oldKey===undefined)delete process.env.SUPABASE_SERVICE_ROLE_KEY;else process.env.SUPABASE_SERVICE_ROLE_KEY=oldKey;});
 let storageRead=false;
 t.mock.method(globalThis,'fetch',async(input:RequestInfo|URL)=>{const p=new URL(input instanceof Request?input.url:input.toString()).pathname;let data:unknown;
 if(p==='/auth/v1/user')data={id:uid,email:'test@example.test',email_confirmed_at:'2026-01-01T00:00:00Z'};
 else if(p==='/rest/v1/profiles')data=[{id:uid,role:'lawyer',verification:'verified'}];
 else if(p==='/rest/v1/rpc/take_rate')data=true;
 else if(p==='/rest/v1/chat_attachments')data=[{id:docid,case_id:cid,lawyer_id:'00000000-0000-4000-8000-000000000099',path:'private-chat-file'}];
 else if(p==='/rest/v1/cases')data=[{id:cid,owner_id:owner}];
 else if(p==='/rest/v1/access_requests')data=[{state:'granted'}];
 else if(p.startsWith('/storage')){storageRead=true;data={};}
 else throw new Error('Unexpected path');return new Response(JSON.stringify(data),{status:200,headers:{'Content-Type':'application/json'}});});
 const r=await GET(new Request('https://lexmarket.test/api/chat-files/'+docid,{headers:{Authorization:'Bearer fake'}}),{params:Promise.resolve({path:['chat-files',docid]})});
 assert.equal(r.status,403);assert.equal(storageRead,false);
});

test('GET /api/cases/:id falls back cleanly when optional discovery columns do not exist on profiles',async t=>{
 process.env.NEXT_PUBLIC_SUPABASE_URL='https://fake.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY='fake-service-role';
 const cid='00000000-0000-4000-8000-000000000081',lid='00000000-0000-4000-8000-000000000082';
 let fellBack=false;
 t.mock.method(globalThis,'fetch',async (url:string|URL)=>{
  const u=new URL(String(url)),p=u.pathname,sel=u.searchParams.get('select')||'';
  if(p==='/auth/v1/user') return new Response(JSON.stringify({id:'00000000-0000-4000-8000-000000000001',email_confirmed_at:'2026-01-01T00:00:00Z'}),{status:200,headers:{'Content-Type':'application/json'}});
  if(p==='/rest/v1/profiles' && sel.includes('years_of_experience')) {
   return new Response(JSON.stringify({code:'42703',message:'column profiles.years_of_experience does not exist'}),{status:400,headers:{'Content-Type':'application/json'}});
  }
  if(p==='/rest/v1/profiles') {
   if(sel.includes('verified_at')) { fellBack=true; return new Response(JSON.stringify([{id:lid,name:'Dra. Elena Ríos',city:'Bogotá',bio:'Especialista',specialties:['Laboral'],verification:'verified',verified_at:'2026-01-01T00:00:00Z',avatar_url:null}]),{status:200,headers:{'Content-Type':'application/json'}}); }
   return new Response(JSON.stringify({id:'00000000-0000-4000-8000-000000000001',role:'client',verification:'verified'}),{status:200,headers:{'Content-Type':'application/json'}});
  }
  if(p==='/rest/v1/cases') return new Response(JSON.stringify({id:cid,owner_id:'00000000-0000-4000-8000-000000000001',title:'Caso laboral',category:'Laboral',city:'Bogotá',service:'Asesoría',description:'Detalle del caso laboral',public_summary:'Resumen público del caso laboral',urgency:'normal',status:'published'}),{status:200,headers:{'Content-Type':'application/json'}});
  if(p==='/rest/v1/access_requests') return new Response(JSON.stringify([{id:'req-1',case_id:cid,lawyer_id:lid,state:'requested',note:'Puedo ayudarte'}]),{status:200,headers:{'Content-Type':'application/json'}});
  return new Response(JSON.stringify([]),{status:200,headers:{'Content-Type':'application/json'}});
 });
 const r=await GET(new Request('https://lexmarket.test/api/cases/'+cid,{headers:{Authorization:'Bearer fake'}}),{params:Promise.resolve({path:['cases',cid]})});
 assert.equal(r.status,200);
 const payload=await r.json();
 assert.equal(fellBack,true);
 assert.equal(payload.professionals.length,1);
 assert.equal(payload.professionals[0].name,'Dra. Elena Ríos');
});

test('server result() masks internal PostgreSQL schema errors from end users',async()=>{
 const {result}=await import('../lib/server');
 assert.throws(
  ()=>result({data:null,error:{message:'column profiles.years_of_experience does not exist'}}),
  (err:any)=>err?.status===500 && !String(err?.message||'').includes('years_of_experience')
 );
});

test('PUT /api/me schema fallback preserves verified status of an approved lawyer',async t=>{
 const oldUrl=process.env.NEXT_PUBLIC_SUPABASE_URL,oldKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
 process.env.NEXT_PUBLIC_SUPABASE_URL='https://fake.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY='fake-service-role';
 t.after(()=>{if(oldUrl===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_URL;else process.env.NEXT_PUBLIC_SUPABASE_URL=oldUrl;if(oldKey===undefined)delete process.env.SUPABASE_SERVICE_ROLE_KEY;else process.env.SUPABASE_SERVICE_ROLE_KEY=oldKey;});
 let savedBasePayload:any=null;
 t.mock.method(globalThis,'fetch',async(input:RequestInfo|URL,options?:RequestInit)=>{
  const url=new URL(input instanceof Request?input.url:input.toString());
  if(url.pathname==='/auth/v1/user') return new Response(JSON.stringify({id:uid,email:'lawyer@example.test',email_confirmed_at:'2026-01-01T00:00:00Z'}),{status:200,headers:{'Content-Type':'application/json'}});
  if(url.pathname==='/rest/v1/rpc/take_rate') return new Response(JSON.stringify(true),{status:200,headers:{'Content-Type':'application/json'}});
  if(url.pathname==='/rest/v1/profiles' && (!options?.method || options.method==='GET')) {
   return new Response(JSON.stringify({id:uid,name:'Dra. Ana',role:'lawyer',city:'Bogotá',license:'123456',verification:'verified',verified_at:'2026-01-02T00:00:00Z',verification_note:'Aprobada SIRNA'}),{status:200,headers:{'Content-Type':'application/json'}});
  }
  if(url.pathname==='/rest/v1/profiles' && options?.method==='POST') {
   const parsed=JSON.parse(String(options.body||'{}'));
   if('years_of_experience' in parsed) {
    return new Response(JSON.stringify({code:'42703',message:'column profiles.years_of_experience does not exist'}),{status:400,headers:{'Content-Type':'application/json'}});
   }
   savedBasePayload=parsed;
   return new Response(JSON.stringify([parsed]),{status:201,headers:{'Content-Type':'application/json'}});
  }
  return new Response(JSON.stringify([]),{status:200,headers:{'Content-Type':'application/json'}});
 });
 const r=await PUT(new Request('https://lexmarket.test/api/me',{method:'PUT',headers:{Authorization:'Bearer fake','Content-Type':'application/json'},body:JSON.stringify({name:'Dra. Ana',role:'lawyer',city:'Medellín',bio:'Laboral y comercial',license:'123456',specialties:['Laboral']})}),{params:Promise.resolve({path:['me']})});
 assert.equal(r.status,200);
 assert.ok(savedBasePayload);
 assert.equal(savedBasePayload.verification,'verified');
 assert.equal(savedBasePayload.verified_at,'2026-01-02T00:00:00Z');
});

test('POST /api/professionals/:id/invite immediately creates access_requests connection for instant chat',async t=>{
 const oldUrl=process.env.NEXT_PUBLIC_SUPABASE_URL,oldKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
 process.env.NEXT_PUBLIC_SUPABASE_URL='https://fake.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY='fake-service-role';
 t.after(()=>{if(oldUrl===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_URL;else process.env.NEXT_PUBLIC_SUPABASE_URL=oldUrl;if(oldKey===undefined)delete process.env.SUPABASE_SERVICE_ROLE_KEY;else process.env.SUPABASE_SERVICE_ROLE_KEY=oldKey;});
 const lawyerId='00000000-0000-4000-8000-000000000077';
 let upsertedAccess:any=null;
 t.mock.method(globalThis,'fetch',async(input:RequestInfo|URL,options?:RequestInit)=>{
  const url=new URL(input instanceof Request?input.url:input.toString());
  if(url.pathname==='/auth/v1/user') return new Response(JSON.stringify({id:owner,email:'client@example.test',email_confirmed_at:'2026-01-01T00:00:00Z'}),{status:200,headers:{'Content-Type':'application/json'}});
  if(url.pathname==='/rest/v1/rpc/take_rate') return new Response(JSON.stringify(true),{status:200,headers:{'Content-Type':'application/json'}});
  if(url.pathname==='/rest/v1/profiles') {
   if(url.search.includes(lawyerId)) return new Response(JSON.stringify({id:lawyerId,role:'lawyer',verification:'verified'}),{status:200,headers:{'Content-Type':'application/json'}});
   return new Response(JSON.stringify({id:owner,name:'Cliente',role:'client',verification:'verified'}),{status:200,headers:{'Content-Type':'application/json'}});
  }
  if(url.pathname==='/rest/v1/cases') return new Response(JSON.stringify({id:cid,owner_id:owner,title:'Caso laboral',status:'published'}),{status:200,headers:{'Content-Type':'application/json'}});
  if(url.pathname==='/rest/v1/access_requests') {
   if(options?.method==='POST') { upsertedAccess=JSON.parse(String(options.body||'{}')); return new Response(JSON.stringify([upsertedAccess]),{status:201,headers:{'Content-Type':'application/json'}}); }
   return new Response(JSON.stringify(null),{status:200,headers:{'Content-Type':'application/json'}});
  }
  return new Response(JSON.stringify([]),{status:200,headers:{'Content-Type':'application/json'}});
 });
 const r=await POST(new Request('https://lexmarket.test/api/professionals/'+lawyerId+'/invite',{method:'POST',headers:{Authorization:'Bearer fake','Content-Type':'application/json'},body:JSON.stringify({case_id:cid})}),{params:Promise.resolve({path:['professionals',lawyerId,'invite']})});
 assert.equal(r.status,200);
 assert.ok(upsertedAccess);
 assert.equal(upsertedAccess.case_id,cid);
 assert.equal(upsertedAccess.lawyer_id,lawyerId);
 assert.equal(upsertedAccess.state,'requested');
});
