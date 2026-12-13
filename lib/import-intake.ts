import {api} from './browser';
import {draftStore} from './intake';
export async function importIntake(userId:string,onProgress:(message:string)=>void,pendingCase?:Record<string,string>|null,autoPublish=false,services={api,draftStore}){
 const {api:request,draftStore:store}=services;
 let draft=await store('read');
 if(!draft&&pendingCase)draft={data:pendingCase,files:[],updated:Date.now()};
 if(!draft)throw new Error('No hay un borrador guardado.');
 if(draft.ownerId&&draft.ownerId!==userId)throw new Error('Este borrador ya se está guardando en otra cuenta. Entra con esa cuenta para continuar.');
 const summary=(draft.data.public_summary||'').trim();
 if(autoPublish && summary.length<30) throw new Error('Revisa el resumen público. Escribe al menos 30 caracteres sin datos de contacto.');
 draft.ownerId=userId;
 await store('write',draft);
 const resuming=Boolean(draft.caseId);
 if(!draft.caseId){draft.caseId=crypto.randomUUID();await store('write',draft);}
 if(!draft.created){
  const catalog=draft.files.map(f=>f.kind+': '+f.file.name).join('\n');
  if(catalog&&draft.data.description.length+catalog.length+80>40000)throw new Error('Las notas y el índice de archivos superan el límite. Guarda las notas largas como TXT y reduce el relato.');

  const data={...draft.data,public_summary:summary,id:draft.caseId,description:catalog?draft.data.description+'\n\nMaterial reunido (clasificación elegida por el usuario):\n'+catalog:draft.data.description};
  const created=await request('cases','POST',data);
  draft.caseId=created.id;draft.created=true;await store('write',draft);
 }
 if(resuming && autoPublish){
  // A retry may follow a lost response or edits to the public preview.
  const path='cases/'+draft.caseId;
  const current=await request(path);
  if(current.case?.status!=='draft') throw new Error('El caso ya cambió de estado. Revisa Mis casos antes de continuar.');
  const {title,category,city,service,urgency}=draft.data;
  await request(path,'PATCH',{title,category,city,service,urgency,public_summary:summary});
 }
 for(const item of draft.files){
  if(item.uploaded)continue;
  onProgress('Guardando '+item.file.name+'…');
  const form=new FormData();form.append('file',item.file);form.append('document_id',item.id);
  await request('cases/'+draft.caseId+'/documents','POST',form);
  item.uploaded=true;await store('write',draft);
 }
 if(autoPublish&&draft.caseId){
  try{
   onProgress('Enviando tu caso para publicación…');
   await request('cases/'+draft.caseId+'/publish','POST',{reviewed:true});
  }catch{throw new Error('El caso se guardó, pero no pudimos confirmar el envío a revisión. Comprueba su estado en Mis casos antes de reintentar.');}
 }
 await store('clear');
 try{localStorage.removeItem('lexmarket.pendingCase');}catch{}
 return draft.caseId!;
}
