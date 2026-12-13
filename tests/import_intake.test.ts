import test from 'node:test';
import assert from 'node:assert/strict';
import {importIntake} from '../lib/import-intake';
import type {IntakeDraft} from '../lib/intake';

function fixture(summary:string, status='draft'){
 const calls:string[]=[];
 const data={title:'Asunto laboral',description:'Relato privado con teléfono y otros datos de contacto.',public_summary:summary};
 const draft:IntakeDraft={data,files:[],updated:1,created:true,caseId:'abc'};
 const services={
  async draftStore(action:string){calls.push(action);return draft;},
  async api(path:string,method='GET',body?:unknown){
   calls.push(method+' '+path);
   if(method==='PATCH'){
    assert.equal((body as any).public_summary,summary);
    assert.equal('description' in (body as object),false);
   }
   if(path.endsWith('/publish')) throw Error('offline');
   return {case:{status}};
  }
 };
 return {calls,send:()=>importIntake('ana',()=>{},null,true,services)};
}

test('Un resumen corto no se completa con el relato privado',async()=>{
 const f=fixture('Breve');
 await assert.rejects(f.send,/30 caracteres/);
 assert.deepEqual(f.calls,['read']);
});
test('Al reintentar guarda la corrección y conserva el borrador si falla el envío',async()=>{
 const f=fixture('Resumen corregido de una reclamación laboral.');
 await assert.rejects(f.send,/confirmar el envío/);
 assert.deepEqual(f.calls,['read','write','GET cases/abc','PATCH cases/abc','POST cases/abc/publish']);
});
test('No vuelve a enviar un caso que ya está en revisión',async()=>{
 const f=fixture('Resumen corregido de una reclamación laboral.','review');
 await assert.rejects(f.send,/cambió de estado/);
 assert.deepEqual(f.calls,['read','write','GET cases/abc']);
});
