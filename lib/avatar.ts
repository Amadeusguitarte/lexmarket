export function safeAvatar(value:unknown):string|null {
 if(typeof value!=='string')return null;
 const trimmed = value.trim();
 if(!trimmed) return null;
 if(trimmed.startsWith('data:image/')){
   if(trimmed.length<=2000000 && /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmed)){
     return trimmed;
   }
   return null;
 }
 try{
   const u=new URL(trimmed);
   const h=u.hostname;
   const allowed=h==='lh3.googleusercontent.com'||
     h.endsWith('.googleusercontent.com')||
     h.endsWith('.supabase.co')||
     h==='media.licdn.com'||
     h.endsWith('.licdn.com')||
     h.endsWith('.linkedin.com');
   if(u.protocol!=='https:'||!allowed) return null;
   // Upgrade Google OAuth tiny 96x96 thumbnails (=s96-c) to crisp 400x400 HD
   if(h==='lh3.googleusercontent.com'||h.endsWith('.googleusercontent.com')){
     return u.href.replace(/=s\d+(-c)?$/i,'=s400-c');
   }
   return u.href;
 }catch{return null;}
}
