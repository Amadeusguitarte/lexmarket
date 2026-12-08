import {api} from './browser';
import {draftStore} from './intake';
export async function importIntake(userId:string,onProgress:(message:string)=>void,pendingCase?:Record<string,string>|null,autoPublish=false){
 let draft=await draftStore('read');
 if(!draft&&pendingCase)draft={data:pendingCase,files:[],updated:Date.now()};
 if(!draft)throw new Error('No hay un borrador guardado.');
 if(draft.ownerId&&draft.ownerId!==userId)throw new Error('Este borrador ya se está guardando en otra cuenta. Entra con esa cuenta para continuar.');
 draft.ownerId=userId;
 await draftStore('write',draft);
 if(!draft.caseId){draft.caseId=crypto.randomUUID();await draftStore('write',draft);}
 if(!draft.created){
  const catalog=draft.files.map(f=>f.kind+': '+f.file.name).join('\n');
  if(catalog&&draft.data.description.length+catalog.length+80>40000)throw new Error('Las notas y el índice de archivos superan el límite. Guarda las notas largas como TXT y reduce el relato.');
  const rawSummary=(draft.data.public_summary||'').trim();
  const safeSummary=rawSummary.length>=30?rawSummary:(draft.data.description||'').trim().slice(0,240);
  const data={...draft.data,public_summary:safeSummary,id:draft.caseId,description:catalog?draft.data.description+'\n\nMaterial reunido (clasificación elegida por el usuario):\n'+catalog:draft.data.description};
  const created=await api('cases','POST',data);
  draft.caseId=created.id;draft.created=true;await draftStore('write',draft);
 }
 for(const item of draft.files){
  if(item.uploaded)continue;
  onProgress('Guardando '+item.file.name+'…');
  const form=new FormData();form.append('file',item.file);form.append('document_id',item.id);
  await api('cases/'+draft.caseId+'/documents','POST',form);
  item.uploaded=true;await draftStore('write',draft);
 }
 if(autoPublish&&draft.caseId){
  try{
   onProgress('Enviando tu caso para publicación…');
   await api('cases/'+draft.caseId+'/publish','POST',{reviewed:true});
  }catch{}
 }
 await draftStore('clear');
 localStorage.removeItem('lexmarket.pendingCase');
 return draft.caseId!;
}
