import { chatApi } from '@/lib/chat-server';
import { safeAvatar } from '@/lib/avatar';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth, db, ensureCaseFilesBucket, event, getCase, HttpError, isAdmin, lawyer, rate, result, type Context } from '@/lib/server';
import { caseSchema, profileSchema, proposalSchema, safeName, validateFile } from '@/lib/shared';
import { SEED_FEATURED_LAWYERS, EXTRA_GENERIC_LAWYERS, ALL_GENERIC_LAWYERS } from '@/lib/lawyers';
import { fetchLinkedInPublicProfile, getLinkedInAuthUrl, exchangeLinkedInCode, fetchLinkedInUserInfo, normalizeLinkedInData, persistLinkedInAvatar } from '@/lib/linkedin';
import { analyzeNarrativeHeuristically, INTAKE_CATEGORIES } from '@/lib/intake-engine';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const uuid=z.string().uuid();
const professionalFields='id,name,city,bio,specialties,verification,verified_at,avatar_url,years_of_experience,education,languages,virtual_available,in_person_available,featured';
const baseProfessionalFields='id,name,city,bio,specialties,verification,verified_at,avatar_url';
const minimalProfessionalFields='id,name,city,bio,specialties,verification,verified_at';

function isMissingSchemaError(err: any): boolean {
  const msg = String(err?.message || err?.details || '');
  return (
    /column\s+[\w."]+\s+does not exist/i.test(msg) ||
    /relation\s+[\w."]+\s+does not exist/i.test(msg) ||
    /schema cache/i.test(msg) ||
    /could not find the/i.test(msg)
  );
}

async function queryProfilesResilient(
  runQuery: (fields: string, supportsFeatured: boolean) => Promise<{ data: any; error: any }>
): Promise<any> {
  const res1 = await runQuery(professionalFields, true);
  if (!res1.error) return res1.data;
  if (!isMissingSchemaError(res1.error)) return result(res1);
  const res2 = await runQuery(baseProfessionalFields, false);
  if (!res2.error) return res2.data;
  if (!isMissingSchemaError(res2.error)) return result(res2);
  return result(await runQuery(minimalProfessionalFields, false));
}

async function readLimited(req:Request,limit:number) {
 if(Number(req.headers.get('content-length')||0)>limit)throw new HttpError(413,'La solicitud supera el tamaño permitido.');
 const reader=req.body?.getReader();if(!reader)return new Uint8Array(0);
 const chunks:Uint8Array[]=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();throw new HttpError(413,'La solicitud supera el tamaño permitido.');}chunks.push(value);}
 const output=new Uint8Array(size);let offset=0;for(const chunk of chunks){output.set(chunk,offset);offset+=chunk.length;}return output;
}
async function body(req:Request) {const bytes=await readLimited(req,250000);try{return JSON.parse(new TextDecoder().decode(bytes));}catch{throw new HttpError(400,'No pudimos leer la solicitud.');}}
async function thread(ctx:Context,c:Record<string,any>,lawyerId:string) {
 uuid.parse(lawyerId);
 if(c.owner_id!==ctx.user.id&&lawyerId!==ctx.user.id) throw new HttpError(403,'Esta conversación es privada.');
 const access=result(await ctx.client.from('access_requests').select('state').eq('case_id',c.id).eq('lawyer_id',lawyerId).maybeSingle());
 const p=result(await ctx.client.from('profiles').select('verification,role').eq('id',lawyerId).maybeSingle());
 if(access?.state!=='granted'||p?.role!=='lawyer'||p?.verification!=='verified') throw new HttpError(403,'El acceso a esta conversación no está activo.');
}

function renderLinkedInCallbackHtml({ ok, profile, error, requestOrigin }: { ok: boolean; profile?: any; error?: string; requestOrigin: string }) {
  const safeProfile = ok && profile ? JSON.stringify(profile).replace(/</g, '\\u003c') : 'null';
  const safeError = error ? JSON.stringify(error).replace(/</g, '\\u003c') : 'null';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>${ok ? 'MatchJurídico - LinkedIn Conectado' : 'MatchJurídico - Conexión LinkedIn'}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      background: #faf8f5;
      color: #2c2526;
      padding: 20px;
      box-sizing: border-box;
    }
    .card {
      background: #ffffff;
      border: 1px solid #ebdcd5;
      border-radius: 20px;
      padding: 32px 24px;
      text-align: center;
      max-width: 380px;
      width: 100%;
      box-shadow: 0 16px 36px rgba(107, 45, 62, 0.08);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
    }
    .avatar-preview {
      width: 68px;
      height: 68px;
      border-radius: 50%;
      object-fit: cover;
      border: 2px solid #6b2d3e;
      box-shadow: 0 4px 14px rgba(107, 45, 62, 0.15);
    }
    .icon-badge {
      width: 52px;
      height: 52px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
      font-weight: 700;
    }
    .icon-badge.success {
      background: #ecfdf5;
      color: #059669;
      border: 1px solid #a7f3d0;
    }
    .icon-badge.error {
      background: #fef2f2;
      color: #dc2626;
      border: 1px solid #fecaca;
    }
    h3 {
      font-size: 17px;
      margin: 0;
      font-weight: 700;
      color: #1a1516;
    }
    p {
      font-size: 13.5px;
      margin: 0;
      color: #6d6263;
      line-height: 1.5;
    }
    .btn {
      margin-top: 6px;
      background: #6b2d3e;
      color: white;
      border: none;
      padding: 9px 20px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <div class="card">
    ${ok ? `
      ${profile?.avatar_url ? `<img src="${profile.avatar_url}" class="avatar-preview" alt="Foto perfil" />` : '<div class="icon-badge success">✓</div>'}
      <h3>¡Perfil de LinkedIn vinculado!</h3>
      <p>Importamos tu fotografía y nombre verificados. Cerrando esta ventana...</p>
    ` : `
      <div class="icon-badge error">✕</div>
      <h3>No pudimos conectar con LinkedIn</h3>
      <p>${error || 'Hubo un inconveniente al autorizar tu perfil.'}</p>
      <button class="btn" onclick="window.close()">Cerrar</button>
    `}
  </div>
  <script>
    const ok = ${ok};
    const profile = ${safeProfile};
    const errorMsg = ${safeError};
    try {
      if (window.opener) {
        if (ok) {
          window.opener.postMessage({ type: 'linkedin_sync_success', profile: profile }, '*');
          setTimeout(() => { try { window.close(); } catch(e){} }, 850);
        } else {
          window.opener.postMessage({ type: 'linkedin_sync_error', error: errorMsg }, '*');
        }
      } else {
        if (ok) {
          localStorage.setItem('lexmarket.imported_linkedin_profile', JSON.stringify(profile));
          window.location.href = '/?linkedin_connected=true';
        } else {
          window.location.href = '/?linkedin_notice=error';
        }
      }
    } catch(e) {
      console.error(e);
    }
  </script>
</body>
</html>`;
}

async function handler(req:Request,{params}:{params:Promise<{path:string[]}>}) {
  try {
   const path=(await params).path, method=req.method;


   // Public or semi-public professionals list query
   if(path[0]==='professionals'&&method==='GET'&&!path[1]) {
    const url=new URL(req.url);
    const featuredOnly=url.searchParams.get('featured')==='true';
    const realOnly=url.searchParams.get('real_only')==='true';
    const category=url.searchParams.get('category');
    const city=url.searchParams.get('city');
    const search=url.searchParams.get('search')?.toLowerCase()||'';
    const clientDb=db();
    let dbProfiles:any[]=(await queryProfilesResilient(async (fields, supportsFeatured) => {
      let q=clientDb.from('profiles').select(fields).eq('role','lawyer').eq('verification','verified');
      if(featuredOnly && supportsFeatured) q=q.eq('featured',true);
      if(city) q=q.ilike('city',`%${city}%`);
      return await q;
    }))||[];

    // If featuredOnly had no featured DB lawyers, fall back to any verified DB lawyers before demos
    if(featuredOnly && dbProfiles.length===0) {
      dbProfiles=(await queryProfilesResilient(async (fields) => {
        let qAny=clientDb.from('profiles').select(fields).eq('role','lawyer').eq('verification','verified').limit(12);
        if(city) qAny=qAny.ilike('city',`%${city}%`);
        return await qAny;
      }))||[];
    }

    // Attach real review stats to DB lawyers
    const dbIds=dbProfiles.map((p:any)=>p.id).filter(Boolean);
    if(dbIds.length>0) {
      const revRows=result(await clientDb.from('reviews').select('lawyer_id,rating').in('lawyer_id',dbIds))||[];
      const statsMap:Record<string,{sum:number;count:number}>={};
      for(const r of revRows) {
        if(!statsMap[r.lawyer_id]) statsMap[r.lawyer_id]={sum:0,count:0};
        statsMap[r.lawyer_id].sum+=Number(r.rating)||0;
        statsMap[r.lawyer_id].count+=1;
      }
      dbProfiles=dbProfiles.map((p:any)=>{
        const st=statsMap[p.id];
        return {...p,rating:st&&st.count>0?Number((st.sum/st.count).toFixed(1)):undefined,review_count:st?.count||0,is_demo:false};
      });
    }

    // Serve real verified DB lawyers first, complemented with generic placeholder profiles while onboarding grows
    let all:any[]=[
      ...dbProfiles,
      ...EXTRA_GENERIC_LAWYERS.map(s=>({...s,is_demo:true})),
    ];

    const seen=new Set();
    all=all.filter(p=>{
      const key=String(p.name||'').toLowerCase();
      if(!key||seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    if(featuredOnly && dbProfiles.length===0) {
      all=all.filter(p=>p.featured);
    }
    if(category) {
      const catTerm=category.toLowerCase().replace(/^derecho\s+/,'');
      all=all.filter(p=>p.specialties?.some((s:string)=>s.toLowerCase().includes(catTerm)));
    }
    if(search) {
      all=all.filter(p=>[p.name,p.city,p.bio,...(p.specialties||[])].join(' ').toLowerCase().includes(search));
    }
    return json({items:all,real_count:dbProfiles.length});
   }

   // Public single professional query
   if(path[0]==='professionals'&&path[1]&&method==='GET'&&!path[2]) {
    const seed=ALL_GENERIC_LAWYERS.find(s=>s.id===path[1]);
    const clientDb=db();
    let p=null;
    try {
      if(z.string().uuid().safeParse(path[1]).success) {
        p=await queryProfilesResilient(async (fields) =>
          await clientDb.from('profiles').select(fields).eq('id',path[1]).eq('role','lawyer').maybeSingle()
        );
      }
    } catch {}
    const profile=p||seed;
    if(!profile) throw new HttpError(404,'Perfil no disponible.');
    
    let reviews: any[] = [];
    if(p) {
      reviews=result(await clientDb.from('reviews').select('rating,comment,created_at').eq('lawyer_id',path[1]).order('created_at',{ascending:false}).limit(50))||[];
      const count=reviews.length;
      const avg=count>0?Number((reviews.reduce((s,r)=>s+(Number(r.rating)||0),0)/count).toFixed(1)):null;
      return json({profile:{...p,rating:avg,review_count:count,is_demo:false},reviews});
    } else if(seed) {
      reviews=[{rating:seed.rating||5,comment:seed.featured_review||seed.bio||'',created_at:new Date().toISOString()}];
      return json({profile:{...seed,is_demo:true},reviews});
    }
    return json({profile,reviews});

   }

    if(path[0]==='linkedin') {
      if(path[1]==='fetch-url'&&method==='POST') {
        const b=await body(req);
        const profileData=await fetchLinkedInPublicProfile(b.url||'');
        return json({ok:true,profile:profileData,data:profileData});
      }
      const proto = req.headers.get('x-forwarded-proto') || 'https';
      const rawHost = req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
      const isInternal = !rawHost || rawHost.includes('0.0.0.0') || rawHost.includes('127.0.0.1');
      const publicHost = isInternal
        ? (process.env.RAILWAY_PUBLIC_DOMAIN || process.env.RAILWAY_STATIC_URL || 'matchjuridico.com')
        : rawHost;
      const requestOrigin = `${proto}://${publicHost}`;
      const requestRedirectUri = `${requestOrigin}/api/linkedin/callback`;

      if(path[1]==='auth'&&method==='GET') {
        const clientId=process.env.LINKEDIN_CLIENT_ID||process.env.NEXT_PUBLIC_LINKEDIN_CLIENT_ID;
        const acceptsHtml=req.headers.get('accept')?.includes('text/html');
        if(!clientId) {
          if(acceptsHtml) {
            return NextResponse.redirect(new URL('/abogados?linkedin_status=unconfigured', requestOrigin));
          }
          return json({configured:false,message:'LinkedIn OAuth no está configurado aún en las variables de entorno.'});
        }
        const authUrl=getLinkedInAuthUrl(crypto.randomUUID(), requestRedirectUri);
        if(acceptsHtml) {
          return NextResponse.redirect(authUrl);
        }
        return json({configured:true,url:authUrl});
      }
      if(path[1]==='callback'&&method==='GET') {
        const urlObj = new URL(req.url, requestOrigin);
        const code = urlObj.searchParams.get('code');
        const error = urlObj.searchParams.get('error');
        const errorDesc = urlObj.searchParams.get('error_description') || error;
        if(error || !code) {
          const msg = errorDesc || 'Conexión cancelada en LinkedIn.';
          return new Response(renderLinkedInCallbackHtml({ ok: false, error: msg, requestOrigin }), {
            headers: { 'Content-Type': 'text/html; charset=utf-8' }
          });
        }
        try {
          if (!process.env.LINKEDIN_CLIENT_SECRET) {
            throw new Error('Falta configurar la variable LINKEDIN_CLIENT_SECRET en Railway.');
          }
          const tokenData = await exchangeLinkedInCode(code, requestRedirectUri);
          const userInfo = await fetchLinkedInUserInfo(tokenData.access_token);
          const enriched = normalizeLinkedInData(userInfo);
          if (enriched.avatar_url) {
            enriched.avatar_url = await persistLinkedInAvatar(enriched.avatar_url);
          }
          return new Response(renderLinkedInCallbackHtml({ ok: true, profile: enriched, requestOrigin }), {
            headers: { 'Content-Type': 'text/html; charset=utf-8' }
          });
        } catch (err: any) {
          const msg = err?.message || 'Error al obtener datos de perfil de LinkedIn.';
          return new Response(renderLinkedInCallbackHtml({ ok: false, error: msg, requestOrigin }), {
            headers: { 'Content-Type': 'text/html; charset=utf-8' }
          });
        }
      }
    }

    if(path[0]==='cases'&&path[1]==='analyze-intake'&&method==='POST') {
      const b=await body(req);
      const narrative=String(b.narrative||'').trim();
      if(!narrative) throw new HttpError(400,'Por favor incluye una descripción de tu caso.');
      
      const heuristic=analyzeNarrativeHeuristically(narrative);
      const key=process.env.OPENAI_API_KEY,model=process.env.OPENAI_MODEL;
      if(key&&model) {
        try {
          const aiResponse=await fetch('https://api.openai.com/v1/chat/completions',{
            method:'POST',
            signal:AbortSignal.timeout(15000),
            headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
            body:JSON.stringify({
              model,
              messages:[
                {
                  role:'system',
                  content:'Eres el asistente de admisión jurídica de MatchJurídico en Colombia. Analiza el relato del usuario en lenguaje común y extrae información estructurada en JSON SIN inventar datos y SIN incluir nombres ni datos identificables de personas. Devuelve un JSON válido con: suggestedCategory (una de: laboral, familia, civil_contractual, comercial, inmobiliario, consumidor, administrativo, penal, transito_responsabilidad, propiedad_intelectual, otro, no_seguro), confidence (high, medium, low), summary (resumen objetivo y no identificatorio de max 250 caracteres), desiredOutcome (qué busca resolver), importantDates (array de strings con fechas clave mencionadas), detectedCity (ciudad si se menciona o cadena vacía), urgency (normal, soon, urgent), extractedFacts (array de max 5 hechos relevantes clave).'
                },
                {role:'user',content:narrative}
              ],
              response_format:{type:'json_object'},
              temperature:0.2
            })
          });
          if(aiResponse.ok) {
            const aiData=await aiResponse.json();
            const parsed=JSON.parse(aiData.choices?.[0]?.message?.content||'{}');
            if(parsed.suggestedCategory && parsed.summary) {
              return json({
                ...heuristic,
                ...parsed,
                categoryLabel: INTAKE_CATEGORIES[parsed.suggestedCategory as keyof typeof INTAKE_CATEGORIES]?.label || heuristic.categoryLabel
              });
            }
          }
        } catch {}
      }
      return json(heuristic);
    }

    if(path[0]==='assistant'&&method==='POST') {
      const b=await body(req);
      const query=String(b.query||b.prompt||'').trim();
      if(!query) throw new HttpError(400,'Por favor incluye una consulta para MatchAsistente.');
      
      const history=Array.isArray(b.history)?b.history.slice(-8):[];
      const context=b.context||{};
      const isClientRole = context.role === 'client';

      const ASSISTANT_SYSTEM_PROMPT = isClientRole
        ? `Eres MatchAsistente, el copiloto de inteligencia y orientación jurídica de MatchJurídico en Colombia.
Tu función es orientar a ciudadanos y clientes sobre cómo resolver su problema legal en Colombia de manera ágil, clara y sin tecnicismos confusos.

Reglas estrictas de respuesta:
1. Directo al grano: NUNCA empieces con saludos vacíos o frases como "¡Te cuento con mucho gusto!", "Es un placer orientarte", etc. Ve directo al fondo de la consulta desde la primera frase.
2. Marco legal colombiano práctico: Explica qué vía aplica en Colombia (conciliación previa Ley 2220 de 2022, tutela para derechos fundamentales, derecho de petición Ley 1755, juzgados civiles/laborales/familia, plazos en días hábiles).
3. Estructura visual clara:
   - Responde en 2 o 3 párrafos concisos.
   - Usa viñetas con guion ("- ") para enumerar requisitos o pasos.
   - Usa negrita ("**palabra**") para conceptos clave.
   - NO uses líneas de separación como "---" ni títulos con "###" o "##".
4. Sin ambigüedad: Da consejos prácticos sobre qué documentos reunir y qué preguntar al abogado antes de contratar.
5. Respuestas completas: Termina siempre tus oraciones con punto final. Nunca cortes una frase a la mitad.
6. Transparencia: Recuerda con naturalidad que eres una orientación de IA y que la representación formal se acuerda con un abogado verificado en MatchJurídico.`
        : `Eres MatchAsistente, el copiloto de inteligencia jurídica de MatchJurídico para abogados en Colombia.
Tu función es asistir a profesionales del derecho de forma ejecutiva, técnica, ética y rigurosamente fundamentada en el marco legal colombiano (Código General del Proceso - CGP, Código Sustantivo del Trabajo - CST, CPACA, Código Civil, Código de Comercio y Constitución Política).

Principios clave:
1. Precisión jurídica colombiana: Cita normas, términos procesales y recursos vigentes en Colombia (fijación en lista, recurso de reposición/apelación, radicación en Tyba o Samai, medidas cautelares, conciliación prejudicial según Ley 2220 de 2022, excepciones previas y de mérito, caducidad, prescripción).
2. Tono profesional y ejecutivo: Claro, conciso, directo, fundamentado, sin rodeos innecesarios ni saludos vacíos. Si el usuario solicita un borrador, propuesta comercial o mensaje al cliente, entrégalo redactado y listo para usar o enviar.
3. Enfoque estratégico: Cuando analices casos o propuestas de honorarios, estructura la recomendación (fase preventiva o extrajudicial, fijación de honorario base + cuota litis razonable conforme a tarifas orientativas del Colegio de Abogados / CONALBOS, plazos estimados y próximos pasos procesales).
4. Veracidad: No inventes hechos no aportados. Si falta información procesal o fáctica relevante, indícale qué documento o dato clave debe requerir al cliente.`;

      let contextSummary = '';
      if(context.caseTitle || context.caseSummary) {
        contextSummary += `\n[Caso en consulta]: Título: "${context.caseTitle || ''}". Resumen/Hechos: "${context.caseSummary || ''}". Categoría: "${context.caseCategory || ''}".`;
      }
      if(Array.isArray(context.lawyerSpecialties) && context.lawyerSpecialties.length > 0) {
        contextSummary += `\n[Especialidades del abogado]: ${context.lawyerSpecialties.join(', ')}.`;
      }
      if(context.lawyerName) {
        contextSummary += `\n[Nombre del usuario]: ${context.lawyerName}.`;
      }
      if(typeof context.pendingMessages === 'number') {
        contextSummary += `\n[Mensajes pendientes por responder]: ${context.pendingMessages}.`;
      }

      const openAiMessages: Array<{role: 'system'|'user'|'assistant', content: string}> = [
        { role: 'system', content: ASSISTANT_SYSTEM_PROMPT }
      ];

      if(contextSummary) {
        openAiMessages.push({
          role: 'system',
          content: `Información de contexto de la sesión actual:\n${contextSummary}\nUsa este contexto para personalizar tu respuesta.`
        });
      }

      for(const item of history) {
        if((item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string') {
          openAiMessages.push({
            role: item.role,
            content: item.content.slice(0, 1500)
          });
        }
      }

      openAiMessages.push({
        role: 'user',
        content: query.slice(0, 2500)
      });

      const key=process.env.OPENAI_API_KEY;
      const model=process.env.OPENAI_MODEL||'gpt-4o-mini';

      if(key) {
        try {
          const aiResponse=await fetch('https://api.openai.com/v1/chat/completions',{
            method:'POST',
            signal:AbortSignal.timeout(12000),
            headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
            body:JSON.stringify({
              model,
              messages: openAiMessages,
              temperature: 0.3,
              max_tokens: 1500
            })
          });

          if(aiResponse.ok) {
            const aiData=await aiResponse.json();
            const reply=aiData.choices?.[0]?.message?.content?.trim();
            if(reply) {
              return json({ ok:true, reply, model, provider: 'openai' });
            }
          }
        } catch(e) {
          console.error('OpenAI assistant error:', e);
        }
      }

      const geminiKey=process.env.GEMINI_API_KEY;
      if(geminiKey) {
        try {
          const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
          
          for(const item of history) {
            if(typeof item.content === 'string') {
              contents.push({
                role: item.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: item.content.slice(0, 1500) }]
              });
            }
          }

          contents.push({
            role: 'user',
            parts: [{ text: query.slice(0, 2500) }]
          });

          const geminiModelsToTry = Array.from(new Set([
            process.env.GEMINI_MODEL,
            'gemini-2.5-flash',
            'gemini-2.0-flash',
            'gemini-1.5-flash'
          ].filter(Boolean) as string[]));

          for (const currentModel of geminiModelsToTry) {
            try {
              const geminiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${currentModel}:generateContent?key=${geminiKey}`, {
                method: 'POST',
                signal: AbortSignal.timeout(12000),
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  system_instruction: {
                    parts: [{ text: ASSISTANT_SYSTEM_PROMPT + (contextSummary ? `\nInformación de contexto:\n${contextSummary}` : '') }]
                  },
                  contents,
                  generationConfig: {
                    temperature: 0.3,
                    maxOutputTokens: 1500
                  }
                })
              });

              if(geminiRes.ok) {
                const geminiData = await geminiRes.json();
                const reply = geminiData.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
                if(reply) {
                  return json({ ok: true, reply, model: currentModel, provider: 'gemini' });
                }
              }
            } catch {}
          }
        } catch(e) {
          console.error('Gemini assistant error:', e);
        }
      }

      // Robust fallback when OPENAI_API_KEY is not set or in test environments
      let fallbackReply = '';
      const q = query.toLowerCase();
      if(isClientRole) {
        if(q.includes('documento') || q.includes('adjunt')) {
          fallbackReply = 'Te recomendamos adjuntar contratos, recibos de pago, capturas de chats o correos relacionados con tu caso. Esto permite al abogado evaluar tu situación con mucha más precisión.';
        } else if(q.includes('precio') || q.includes('costar') || q.includes('honorario')) {
          fallbackReply = 'Los honorarios se pactan directamente con el abogado según la complejidad del asunto. Muchos abogados ofrecen una consulta inicial o trabajan bajo un esquema de anticipo y cuota según resultados.';
        } else if(q.includes('tiempo') || q.includes('demor') || q.includes('plazo')) {
          fallbackReply = 'Los tiempos varían según el trámite: una tutela se resuelve en 10 días hábiles, un derecho de petición en 15 días, mientras que un proceso judicial ordinario suele tomar entre 8 y 24 meses.';
        } else {
          fallbackReply = `Para tu consulta sobre "${query}": Puedes comparar los perfiles de los abogados en MatchJurídico, revisar sus credenciales verificadas y enviarles un mensaje o solicitar una propuesta detallada.`;
        }
      } else {
        if(q.includes('propuesta')) {
          fallbackReply = `Estructura recomendada para tu propuesta en MatchJurídico:\n\n1. Diagnóstico preliminar: Resumen del asunto en 2 líneas demostrando entendimiento del problema del cliente.\n2. Alcance procesal: Delimitar claramente la fase extrajudicial (conciliación prejudicial) o judicial (demanda/contestación).\n3. Esquema de honorarios: Fijar un valor fijo por etapas procesales o honorario base + cuota litis según tarifas orientativas de CONALBOS.\n4. Tiempos y compromisos: Estimación de radicación inicial y primer reporte formal en 48-72 horas.`;
        } else if(q.includes('caso') || q.includes('resum')) {
          const caseTitle = context.caseTitle || 'este asunto';
          fallbackReply = `Análisis preliminar para ${caseTitle}:\n\n• Enfoque procesal: Verificar términos de prescripción/caducidad de la acción y agotar requisito de procedibilidad (conciliación extrajudicial en derecho según Ley 2220 de 2022).\n• Documentación clave: Recaudar contratos, soportes de pago, comunicaciones cruzadas y poderes especiales.\n• Recomendación para propuesta: Presentar al cliente un plan de trabajo claro con hitos medibles.`;
        } else if(q.includes('mensaje') || q.includes('pendiente') || q.includes('hoy')) {
          const unread = typeof context.pendingMessages === 'number' ? context.pendingMessages : 0;
          fallbackReply = unread > 0
            ? `Tienes ${unread} mensaje(s) de clientes pendientes de respuesta. Te sugerimos contestar de inmediato para mantener alta tu tasa de conversión y agendar una llamada de valoración.`
            : `No registras mensajes atrasados. Tu prioridad recomendada hoy es revisar las oportunidades recientes en tu área de práctica y postular propuestas en los casos afines.`;
        } else {
          fallbackReply = `Para tu consulta sobre "${query}":\n\nEn la legislación colombiana es fundamental revisar los presupuestos fácticos y la vía procesal idónea (CGP, CST o CPACA). Te sugerimos corroborar la legitimación en la causa y aportar medios probatorios conducentes y pertinentes.`;
        }
      }

      return json({ ok: true, reply: fallbackReply, model: 'local-fallback', provider: 'local' });
    }

   const ctx=await auth(req),{client,user,profile}=ctx;
   await rate(ctx,'api',180);

   if(path[0]==='professionals'&&path[1]&&path[2]==='invite'&&method==='POST') {
    if(!profile||profile.role!=='client') throw new HttpError(403,'Usa una cuenta de cliente para enviar invitaciones.');
    const p=z.object({case_id:uuid}).parse(await body(req));
    const userCase=result(await client.from('cases').select('id,owner_id,title,status').eq('id',p.case_id).eq('owner_id',user.id).maybeSingle());
    if(!userCase) throw new HttpError(404,'Caso no encontrado en tu espacio.');
    if(userCase.status!=='published') {
      throw new HttpError(409,userCase.status==='review'?'Tu caso está en revisión. Podrás invitar abogados en cuanto quede publicado.':'Publica tu caso primero para que el abogado pueda revisarlo.');
    }

    if(!z.string().uuid().safeParse(path[1]).success) {
      throw new HttpError(400,'Este perfil es ilustrativo. Invita a un abogado verificado activo en el directorio.');
    }
    const targetLawyer=result(await client.from('profiles').select('id,role,verification').eq('id',path[1]).maybeSingle());
    if(!targetLawyer||targetLawyer.role!=='lawyer'||targetLawyer.verification!=='verified') {
      throw new HttpError(404,'Este profesional no está disponible para recibir invitaciones.');
    }
    const lawyerId=targetLawyer.id;

    try {
      result(await client.from('lawyer_invites').upsert({
        case_id: p.case_id,
        lawyer_id: lawyerId,
        client_id: user.id,
        status: 'pending'
      }));
    } catch {}

    // Ensure an active connection row exists immediately so client & lawyer can chat right away
    let accessState: 'requested' | 'granted' = 'requested';
    const existingReqRes = await client
      .from('access_requests')
      .select('state')
      .eq('case_id', p.case_id)
      .eq('lawyer_id', lawyerId)
      .maybeSingle();
    const existingReq = !existingReqRes.error ? existingReqRes.data : null;
    if (existingReq?.state === 'granted') {
      accessState = 'granted';
    } else {
      result(await client.from('access_requests').upsert({
        case_id: p.case_id,
        lawyer_id: lawyerId,
        state: 'requested',
        note: 'Invitación directa del cliente para revisar el caso.'
      }));
    }

    // Send notification
    result(await client.from('notifications').insert({
      recipient_id: lawyerId,
      case_id: p.case_id,
      lawyer_id: lawyerId,
      kind: 'invite',
      title: `Te invitaron a revisar un caso: ${userCase.title}`
    }));

    try {
      await event(ctx, p.case_id, 'Invitación enviada', 'Invitaste a un abogado verificado a conversar sobre tu caso.');
    } catch {}

    return json({ok:true, access_state: accessState});
   }

    if(path[0]==='me') {
     async function saveProfileSafely(data: Record<string, any>) {
       const res = await client.from('profiles').upsert(data);
       if (!res.error) return res.data;
       const msg = res.error.message || '';
       if (msg.includes('column') || msg.includes('schema cache')) {
         const baseData: Record<string, any> = {
           id: data.id,
           name: data.name,
           role: data.role,
           city: data.city ?? '',
           bio: data.bio ?? '',
           license: data.license ?? '',
           specialties: data.specialties ?? [],
           verification: data.verification ?? profile?.verification ?? (data.role === 'lawyer' ? 'pending' : 'verified'),
           verified_at: data.verified_at !== undefined ? data.verified_at : (profile?.verified_at ?? null),
           verification_note: data.verification_note !== undefined ? data.verification_note : (profile?.verification_note ?? null),
         };
         if (data.avatar_url !== undefined) baseData.avatar_url = data.avatar_url;
         const res2 = await client.from('profiles').upsert(baseData);
         if (!res2.error) return res2.data;
         if (res2.error.message?.includes('avatar_url')) {
           delete baseData.avatar_url;
           return result(await client.from('profiles').upsert(baseData));
         }
         return result(res2);
       }
       return result(res);
     }

     if(path[1]==='switch-role'&&method==='POST') {
      const p=z.object({role:z.enum(['client','lawyer'])}).parse(await body(req));
      if(!profile) throw new HttpError(403,'Completa tu perfil antes de cambiar de modo.');
      if(profile.role===p.role) return json({ok:true,role:p.role});
      const updates: Record<string, any> = { role: p.role };
      if(p.role==='lawyer' && !(profile.license||'').trim()) {
        updates.verification='pending';
        updates.verified_at=null;
      }
      result(await client.from('profiles').update(updates).eq('id',user.id));
      return json({ok:true,role:p.role,needsVerification:p.role==='lawyer'&&(updates.verification==='pending'||profile.verification!=='verified')});
     }
     if(path[1]==='linkedin-sync'&&method==='POST') {
      const data=await body(req);
      const rawAvatar=safeAvatar(data.avatar_url)||data.avatar_url||profile?.avatar_url||'';
      const avatar=rawAvatar ? await persistLinkedInAvatar(rawAvatar) : '';
      const profileUpdates: Record<string, any> = {
        id: user.id,
        name: data.name || profile?.name || 'Abogado',
        role: 'lawyer',
        city: data.city || profile?.city || 'Bogotá, D.C.',
        bio: data.bio || profile?.bio || '',
        education: data.education || profile?.education || '',
        specialties: data.specialties || profile?.specialties || [],
        years_of_experience: Number(data.years_of_experience ?? profile?.years_of_experience ?? 0),
        license: data.license || profile?.license || '',
        avatar_url: avatar,
        verification: profile?.verification || 'pending',
        virtual_available: true,
        in_person_available: true,
      };
      await saveProfileSafely(profileUpdates);
      return json({ok:true,profile:profileUpdates});
     }
     if(method==='GET') {
       const avatar=safeAvatar(user.user_metadata?.avatar_url||user.user_metadata?.picture);
       if(profile&&avatar&&(profile.avatar_url===null||profile.avatar_url===undefined)&&!profile.name){
         result(await client.from('profiles').update({avatar_url:avatar}).eq('id',user.id));
         profile.avatar_url=avatar;
       }
       return json({profile,admin:isAdmin(user),ai:!!process.env.OPENAI_API_KEY&&!!process.env.OPENAI_MODEL});
     }
     if(method==='PUT') {
      const p=profileSchema.parse(await body(req));
      if(profile&&p.role!==profile.role) throw new HttpError(400,'El tipo de cuenta no se puede cambiar aquí.');
      const reset=profile&&p.role==='lawyer'&&((p.license||'').trim()!==(profile.license||'').trim()||(p.name||'').trim()!==(profile.name||'').trim());
      let userAvatar: string | null = profile?.avatar_url ?? null;
      if (p.avatar_url !== undefined) {
        if (p.avatar_url === '' || p.avatar_url === null) {
          userAvatar = '';
        } else {
          userAvatar = safeAvatar(p.avatar_url) || null;
        }
      } else if (profile?.avatar_url === undefined || profile?.avatar_url === null) {
        userAvatar = safeAvatar(user.user_metadata?.avatar_url || user.user_metadata?.picture) || null;
      }
      const profileData: Record<string, any> = {
        id: user.id,
        name: p.name,
        role: p.role,
        city: p.city || '',
        bio: p.bio || '',
        license: p.license || '',
        specialties: p.specialties || [],
        years_of_experience: p.years_of_experience ?? 0,
        education: p.education || '',
        languages: p.languages || ['Español'],
        virtual_available: p.virtual_available ?? true,
        in_person_available: p.in_person_available ?? true,
        featured: p.featured ?? false,
        avatar_url: userAvatar,
        linkedin_url: p.linkedin_url || '',
        ...(p.rate_hourly !== undefined ? { rate_hourly: p.rate_hourly } : {}),
        ...(p.consultation_fee !== undefined ? { consultation_fee: p.consultation_fee } : {}),
        ...(p.modality !== undefined ? { modality: p.modality } : {}),
      };

      if (!profile || reset) {
        profileData.verification = p.role === 'lawyer' ? 'pending' : 'verified';
        profileData.verified_at = p.role === 'lawyer' ? null : new Date().toISOString();
        profileData.verification_note = null;
      }

      await saveProfileSafely(profileData);
      return json({ok:true});
     }
    }
   if(!profile) throw new HttpError(403,'Completa tu perfil para continuar.');
   if(path[0]==='notifications') {
    if(method==='GET') return json({items:result(await client.from('notifications').select('*').eq('recipient_id',user.id).order('created_at',{ascending:false}).limit(100))});
    if(method==='PATCH'){const p=z.object({ids:z.array(uuid).min(1).max(100)}).parse(await body(req));result(await client.from('notifications').update({read_at:new Date().toISOString()}).eq('recipient_id',user.id).in('id',p.ids).is('read_at',null));return json({ok:true});}
   }
   if(path[0]==='chats'||path[0]==='chat-files'){const response=await chatApi(req,path,ctx,body,readLimited);if(response)return response;}
   if(path[0]==='proposals'&&method==='GET') {
    if(profile.role!=='lawyer') throw new HttpError(403,'Solo abogados pueden consultar sus propuestas.');
    const proposals=result(await client.from('proposals').select('*').eq('lawyer_id',user.id).order('created_at',{ascending:false}))||[];
    const caseIds=Array.from(new Set(proposals.map((p:any)=>p.case_id)));
    const cases=caseIds.length?(result(await client.from('cases').select('id,title,category,city,status,created_at').in('id',caseIds))||[]):[];
    const casesMap=Object.fromEntries(cases.map((c:any)=>[c.id,c]));
    return json({items:proposals.map((p:any)=>({...p,case:casesMap[p.case_id]||null}))});
   }
   if(path[0]==='invites'&&method==='GET') {
    if(profile.role!=='lawyer') throw new HttpError(403,'Acceso exclusivo para abogados.');
    let invites: any[] = [];
    const invRes = await client.from('lawyer_invites').select('id,case_id,status,created_at').eq('lawyer_id',user.id).order('created_at',{ascending:false}).limit(30);
    if (!invRes.error) {
      invites = invRes.data || [];
    } else if (isMissingSchemaError(invRes.error)) {
      const notifInvites = await client.from('notifications').select('id,case_id,created_at').eq('recipient_id',user.id).eq('kind','invite').order('created_at',{ascending:false}).limit(30);
      invites = (!notifInvites.error && Array.isArray(notifInvites.data))
        ? notifInvites.data.filter((n:any)=>n.case_id).map((n:any)=>({id:n.id,case_id:n.case_id,status:'pending',created_at:n.created_at}))
        : [];
    } else {
      result(invRes);
    }
    const caseIds=Array.from(new Set(invites.map((i:any)=>i.case_id).filter(Boolean)));
    const listings=caseIds.length?(result(await client.from('listings').select('case_id,title,category,city,service,summary,urgency,created_at').in('case_id',caseIds))||[]):[];
    const listingMap=Object.fromEntries(listings.map((l:any)=>[l.case_id,l]));
    const items=invites
      .filter((i:any)=>listingMap[i.case_id])
      .map((i:any)=>({...i,case:listingMap[i.case_id]}));
    return json({items});
   }
   if(path[0]==='marketplace'&&method==='GET') {
    if(profile.role!=='lawyer') throw new HttpError(403,'Acceso exclusivo para abogados.');
    const url=new URL(req.url),category=url.searchParams.get('category');
    let q=client.from('listings').select('*').order('created_at',{ascending:false}).limit(100);
    if(category) q=q.eq('category',category);
    const listings=result(await q)||[];
    const ownCasesRes=await client.from('cases').select('id').eq('client_id',user.id);
    const ownCaseIds=new Set(((ownCasesRes.data||[]) as any[]).map((c:any)=>c.id));
    const filteredListings=listings.filter((l:any)=>!ownCaseIds.has(l.case_id||l.id));
    const caseIds=filteredListings.map((l:any)=>l.case_id).filter(Boolean);
    const propCounts:Record<string,number>={};
    const docCounts:Record<string,number>={};
    if(caseIds.length) {
      const [propsRes,docsRes]=await Promise.all([
        client.from('proposals').select('case_id').in('case_id',caseIds).in('status',['pending','accepted']),
        client.from('documents').select('case_id').in('case_id',caseIds).eq('state','clean'),
      ]);
      const props=(result(propsRes as any)||[]) as any[];
      const docs=(result(docsRes as any)||[]) as any[];
      for(const pr of props) propCounts[pr.case_id]=(propCounts[pr.case_id]||0)+1;
      for(const dc of docs) docCounts[dc.case_id]=(docCounts[dc.case_id]||0)+1;
    }
    return json({items:filteredListings.map((l:any)=>({...l,id:l.case_id||l.id,proposals_count:propCounts[l.case_id]||0,documents_count:docCounts[l.case_id]||0}))});
   }
   if(path[0]==='admin') {
     if(!isAdmin(user)) throw new HttpError(403,'Acceso restringido.');

     if(path[1]==='storage') {
      if(method==='POST'&&path[2]==='init') {
       await ensureCaseFilesBucket(client);
       return json({ok:true,bucket:'case-files',ready:true});
      }
      let bucketsList:any[]=[];
      try{const b=await client.storage.listBuckets();bucketsList=b.data||[];}catch{}
      const exists=bucketsList.some((b:any)=>b.name==='case-files'||b.id==='case-files');
      const docCount=await client.from('documents').select('id',{count:'exact',head:true});
      return json({ok:true,bucket:'case-files',exists,totalFiles:docCount.count||0});
     }

     if(path[1]==='documents') {
      if(method==='GET'&&path[2]) {
       const docId=uuid.parse(path[2]);
       const d=result(await client.from('documents').select('*').eq('id',docId).maybeSingle());
       if(!d) throw new HttpError(404,'Archivo no disponible.');
       const file=result(await client.storage.from('case-files').download(d.path));
       await client.from('audit_log').insert({actor_id:user.id,action:'admin.document.download',target_id:d.id,note:JSON.stringify({name:d.name,path:d.path})});
       return new Response(file,{headers:{'Content-Type':d.mime||'application/octet-stream','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(d.name),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
      }
      if(method==='POST'&&path[2]&&path[3]==='state') {
       const docId=uuid.parse(path[2]);
       const p=z.object({state:z.enum(['clean','quarantine','failed','blocked'])}).parse(await body(req));
       result(await client.from('documents').update({state:p.state}).eq('id',docId));
       await client.from('audit_log').insert({actor_id:user.id,action:'admin.document.state.'+p.state,target_id:docId});
       return json({ok:true});
      }
      if(method==='GET') {
       const docs=result(await client.from('documents').select('id,case_id,name,path,mime,size,state,created_at,extraction_note').order('created_at',{ascending:false}).limit(200))||[];
       const caseIds=[...new Set(docs.map((d:any)=>d.case_id))];
       let casesMap:Record<string,any>={};
       if(caseIds.length){
        const cs=result(await client.from('cases').select('id,title,status,category,city').in('id',caseIds))||[];
        for(const c of cs) casesMap[c.id]=c;
       }
       return json({documents:docs.map((d:any)=>({...d,case:casesMap[d.case_id]||null}))});
      }
     }

     if(path[1]==='cases') {
      if(method==='GET'&&path[2]) {
       const caseId=uuid.parse(path[2]);
       const c=result(await client.from('cases').select('*').eq('id',caseId).maybeSingle());
       if(!c) throw new HttpError(404,'No encontramos ese caso.');
       const owner=result(await client.from('profiles').select('*').eq('id',c.owner_id).maybeSingle());
       const docs=result(await client.from('documents').select('*').eq('case_id',caseId).order('created_at'))||[];
       const audit=result(await client.from('audit_log').select('*').eq('target_id',caseId).order('created_at',{ascending:false}).limit(20))||[];
       const events=result(await client.from('events').select('*').eq('case_id',caseId).order('created_at',{ascending:false}).limit(20))||[];
       return json({case:c,owner,documents:docs,audit,events});
      }

      if(method==='GET') {
       const url=new URL(req.url);const statusFilter=url.searchParams.get('status');
       let q=client.from('cases').select('id,owner_id,title,category,city,service,urgency,status,description,public_summary,moderation_note,created_at,updated_at').order('updated_at',{ascending:false}).limit(200);
       if(statusFilter&&statusFilter!=='all') q=q.eq('status',statusFilter);
       const casesList=result(await q)||[];
       const caseIds=casesList.map((c:any)=>c.id);
       const ownerIds=[...new Set(casesList.map((c:any)=>c.owner_id))];
       const ownersMap:Record<string,any>={};
       if(ownerIds.length){
        const ows=result(await client.from('profiles').select('id,name,city,avatar_url,role').in('id',ownerIds))||[];
        for(const o of ows) ownersMap[o.id]=o;
       }
       const docCounts:Record<string,number>={};
       if(caseIds.length){
        const docs=result(await client.from('documents').select('id,case_id').in('case_id',caseIds))||[];
        for(const d of docs) docCounts[d.case_id]=(docCounts[d.case_id]||0)+1;
       }
       return json({cases:casesList.map((c:any)=>({...c,owner:ownersMap[c.owner_id]||null,document_count:docCounts[c.id]||0}))});
      }

      if(method==='PATCH'&&path[2]) {
       const id=uuid.parse(path[2]);
       const payload=await body(req);
       if(payload.decision&&payload.version){
        const p=z.object({decision:z.enum(['approved','changes_requested','rejected','removed']),note:z.string().trim().min(20).max(2000),version:z.string().datetime({offset:true})}).parse(payload);
        result(await client.rpc('review_case',{p_case:id,p_actor:user.id,p_result:p.decision,p_note:p.note,p_version:p.version}));
        return json({ok:true});
       }
       const p=z.object({action:z.enum(['approve','request_changes','reject','pause','close']),note:z.string().trim().max(2000).optional()}).parse(payload);
       const c=result(await client.from('cases').select('*').eq('id',id).maybeSingle());
       if(!c) throw new HttpError(404,'Caso no encontrado.');
       if(p.action==='approve'){
        result(await client.from('cases').update({status:'published',moderation_note:p.note||'Publicación aprobada por administración',updated_at:new Date().toISOString()}).eq('id',id));
        result(await client.from('listings').delete().eq('case_id',id));
        result(await client.from('listings').insert({case_id:id,title:c.title,category:c.category,city:c.city,service:c.service,summary:c.public_summary||c.title,urgency:c.urgency}));
        result(await client.from('audit_log').insert({actor_id:user.id,action:'case.approved',target_id:id,note:JSON.stringify({method:'manual',reason:p.note||'Aprobado por administración'})}));
        await event(ctx,id,'Publicación aprobada',p.note||'Tu caso ha sido publicado en el marketplace de MatchJurídico.');
       }else if(p.action==='request_changes'||p.action==='reject'){
        result(await client.from('listings').delete().eq('case_id',id));
        result(await client.from('cases').update({status:'draft',moderation_note:p.note||(p.action==='reject'?'Publicación rechazada':'Se solicitan ajustes'),updated_at:new Date().toISOString()}).eq('id',id));
        result(await client.from('audit_log').insert({actor_id:user.id,action:p.action==='reject'?'case.rejected':'case.changes_requested',target_id:id,note:JSON.stringify({method:'manual',reason:p.note})}));
        await event(ctx,id,p.action==='reject'?'Publicación rechazada':'Necesitamos algunos ajustes',p.note||'Revisa las observaciones del administrador.');
       }else if(p.action==='pause'){
        result(await client.from('listings').delete().eq('case_id',id));
        result(await client.from('cases').update({status:'draft',moderation_note:p.note||'Publicación retirada temporalmente',updated_at:new Date().toISOString()}).eq('id',id));
        result(await client.from('audit_log').insert({actor_id:user.id,action:'case.removed',target_id:id,note:JSON.stringify({method:'manual',reason:p.note})}));
        await event(ctx,id,'Publicación retirada',p.note||'Publicación retirada temporalmente.');
       }else if(p.action==='close'){
        result(await client.from('listings').delete().eq('case_id',id));
        result(await client.from('cases').update({status:'closed',updated_at:new Date().toISOString()}).eq('id',id));
        result(await client.from('audit_log').insert({actor_id:user.id,action:'case.closed',target_id:id}));
        await event(ctx,id,'Caso cerrado por administración',p.note||'');
       }
       return json({ok:true});
      }
     }

     if(method==='PATCH'&&path[1]&&path[1]!=='cases'&&path[1]!=='documents'&&path[1]!=='storage') {
      uuid.parse(path[1]);
      const p=z.object({verification:z.enum(['verified','rejected']).optional(),featured:z.boolean().optional(),note:z.string().trim().min(20).max(2000).optional()}).parse(await body(req));
      if(p.verification && p.note) {
       result(await client.rpc('review_professional',{p_target:path[1],p_actor:user.id,p_result:p.verification,p_note:p.note}));
       try {
        await client.from('notifications').insert({
         recipient_id: path[1],
         lawyer_id: path[1],
         kind: 'verification',
         title: p.verification==='verified'
          ? '¡Tu perfil profesional fue verificado! Ya puedes explorar casos y enviar propuestas.'
          : 'Tu verificación profesional requiere ajustes. Revisa las observaciones en tu perfil.'
        });
       } catch {}
      }
      if(p.featured !== undefined) {
       const featRes = await client.from('profiles').update({featured:p.featured}).eq('id',path[1]);
       if (featRes.error && !isMissingSchemaError(featRes.error)) result(featRes);
      }
      return json({ok:true});
     }

     if(method==='GET') {
      const allCases=result(await client.from('cases').select('id,owner_id,title,category,city,service,urgency,status,description,public_summary,moderation_note,created_at,updated_at').order('updated_at',{ascending:false}).limit(200))||[];
      const caseIds=allCases.map((c:any)=>c.id);
      const ownerIds=[...new Set(allCases.map((c:any)=>c.owner_id))];
      const ownersMap:Record<string,any>={};
      if(ownerIds.length){
       const ows=result(await client.from('profiles').select('id,name,city,avatar_url,role').in('id',ownerIds))||[];
       for(const o of ows) ownersMap[o.id]=o;
      }
      const docCounts:Record<string,number>={};
      if(caseIds.length){
       const docs=result(await client.from('documents').select('id,case_id').in('case_id',caseIds))||[];
       for(const d of docs) docCounts[d.case_id]=(docCounts[d.case_id]||0)+1;
      }
      const allDocs=result(await client.from('documents').select('id,case_id,name,path,mime,size,state,created_at').order('created_at',{ascending:false}).limit(50))||[];
      const profiles=result(await client.from('profiles').select('*').eq('role','lawyer').order('created_at',{ascending:false}).limit(200))||[];
      const audit=result(await client.from('audit_log').select('*').order('created_at',{ascending:false}).limit(50))||[];
      return json({
       profiles,
       cases:allCases.map((c:any)=>({...c,owner:ownersMap[c.owner_id]||null,document_count:docCounts[c.id]||0})),
       documents:allDocs,
       audit,
       stats:{
        totalCases:allCases.length,
        pendingReview:allCases.filter((c:any)=>c.status==='review').length,
        published:allCases.filter((c:any)=>c.status==='published').length,
        draft:allCases.filter((c:any)=>c.status==='draft').length,
        totalDocuments:allDocs.length,
        pendingLawyers:profiles.filter((p:any)=>p.verification==='pending').length,
        storageBucket:'case-files'
       }
      });
     }
    }

  if(path[0]==='documents'&&path[1]) {
   uuid.parse(path[1]);const d=result(await client.from('documents').select('*').eq('id',path[1]).maybeSingle());
   if(!d) throw new HttpError(404,'Archivo no disponible.');
   if(method==='GET'&&d.preview_shared&&profile.role==='lawyer'&&profile.verification==='verified') {
    const listed=result(await client.from('listings').select('case_id').eq('case_id',d.case_id).maybeSingle());if(!listed)await getCase(ctx,d.case_id);
   }else await getCase(ctx,d.case_id,method==='DELETE'||method==='PATCH');
   if(method==='PATCH') {const p=z.object({preview_shared:z.boolean(),reviewed:z.literal(true)}).parse(await body(req));if(d.state!=='clean')throw new HttpError(409,'Espera a que el archivo esté disponible.');result(await client.from('documents').update({preview_shared:p.preview_shared}).eq('id',d.id));result(await client.from('audit_log').insert({actor_id:user.id,action:'document.preview.'+p.preview_shared,target_id:d.id}));return json({ok:true});}
   if(method==='GET') {
    if(d.state!=='clean') throw new HttpError(409,'El archivo todavía no está disponible para descargar.');
    const file=result(await client.storage.from('case-files').download(d.path));
    result(await client.from('audit_log').insert({actor_id:user.id,action:'document.download',target_id:d.id}));
    return new Response(file,{headers:{'Content-Type':'application/octet-stream','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(d.name),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
   }
   if(method==='DELETE') {
    result(await client.storage.from('case-files').remove([d.path]));
    result(await client.from('documents').delete().eq('id',d.id));
    return json({ok:true});
   }
   if(method==='POST'&&path[2]==='retry') {
    await getCase(ctx,d.case_id,true);await rate(ctx,'scan-retry',10,86400);
    if(d.state!=='failed')throw new HttpError(409,'Solo se pueden reintentar revisiones fallidas.');
    result(await client.from('documents').update({state:'quarantine',extraction_note:null}).eq('id',d.id));
    result(await client.from('jobs').insert({case_id:d.case_id,document_id:d.id,kind:'scan'}));return json({ok:true});
   }
  }
  if(path[0]==='cases'&&!path[1]) {
   if(method==='GET') {
    if(profile.role==='client') {
     const rawCases=result(await client.from('cases').select('id,title,category,city,service,urgency,status,public_summary,selected_lawyer,created_at,updated_at').eq('owner_id',user.id).order('updated_at',{ascending:false}).limit(100))||[];
     const caseIds=rawCases.map((c:any)=>c.id);
     const selectedIds=Array.from(new Set(rawCases.map((c:any)=>c.selected_lawyer).filter(Boolean)));
     const [reqsRes,propsRes,docsRes,eventsRes,lProfs]=caseIds.length?await Promise.all([
      client.from('access_requests').select('case_id,lawyer_id,state,created_at').in('case_id',caseIds),
      client.from('proposals').select('id,case_id,lawyer_id,amount,days,payment_terms,status,created_at').in('case_id',caseIds).order('created_at',{ascending:false}),
      client.from('documents').select('id,case_id,name,state,created_at').in('case_id',caseIds).order('created_at',{ascending:false}),
      client.from('events').select('id,case_id,title,detail,created_at').in('case_id',caseIds).order('created_at',{ascending:false}).limit(60),
      selectedIds.length
        ? queryProfilesResilient(async (fields) => await client.from('profiles').select(fields).in('id',selectedIds))
        : Promise.resolve([])
     ]):[{data:[]},{data:[]},{data:[]},{data:[]},[]];
     const reqs=(result(reqsRes as any)||[]) as any[],props=(result(propsRes as any)||[]) as any[],docs=(result(docsRes as any)||[]) as any[],evts=(result(eventsRes as any)||[]) as any[];
     const lawyerMap=Object.fromEntries(((lProfs||[]) as any[]).map((l:any)=>[l.id,l]));
     return json({items:rawCases.map((c:any)=>{
      const cReqs=reqs.filter((r:any)=>r.case_id===c.id);
      const cProps=props.filter((p:any)=>p.case_id===c.id);
      const cDocs=docs.filter((d:any)=>d.case_id===c.id);
      const cEvts=evts.filter((e:any)=>e.case_id===c.id);
      const acceptedProp=cProps.find((p:any)=>p.status==='accepted')||null;
      return {
       ...c,
       summary:c.public_summary||'',
       requests_count:cReqs.filter((r:any)=>r.state!=='revoked').length,
       granted_count:cReqs.filter((r:any)=>r.state==='granted').length,
       proposals_count:cProps.filter((p:any)=>p.status==='pending'||p.status==='accepted').length,
       pending_proposals_count:cProps.filter((p:any)=>p.status==='pending').length,
       accepted_proposal:acceptedProp,
       documents_count:cDocs.length,
       documents:cDocs.slice(0,5),
       recent_events:cEvts.slice(0,5),
       selected_lawyer_profile:c.selected_lawyer?(lawyerMap[c.selected_lawyer]||null):null
      };
     })});
    }
    const accesses=result(await client.from('access_requests').select('case_id,state').eq('lawyer_id',user.id))||[];
    const ids=accesses.map(a=>a.case_id);
    const items=ids.length?(result(await client.from('cases').select('id,owner_id,title,category,city,service,urgency,status,public_summary,selected_lawyer,created_at,updated_at').in('id',ids).order('updated_at',{ascending:false}))||[]):[];
    const grantedCaseIds=items.filter((c:any)=>accesses.find(a=>a.case_id===c.id)?.state==='granted').map((c:any)=>c.id);
    const grantedOwnerIds=Array.from(new Set(items.filter((c:any)=>grantedCaseIds.includes(c.id)).map((c:any)=>c.owner_id).filter(Boolean)));
    const [ownersRes,docsRes,evtsRes]=grantedCaseIds.length?await Promise.all([
     grantedOwnerIds.length?client.from('profiles').select('id,name').in('id',grantedOwnerIds):Promise.resolve({data:[],error:null}),
     client.from('documents').select('id,case_id').in('case_id',grantedCaseIds),
     client.from('events').select('id,case_id,title,detail,created_at').in('case_id',grantedCaseIds).order('created_at',{ascending:false}).limit(40)
    ]):[{data:[]},{data:[]},{data:[]}];
    const ownersMap=Object.fromEntries(((result(ownersRes as any)||[]) as any[]).map((o:any)=>[o.id,o.name]));
    const docsList=(result(docsRes as any)||[]) as any[],evtsList=(result(evtsRes as any)||[]) as any[];
    return json({items:items.map((c:any)=>{
     const accessState=accesses.find(a=>a.case_id===c.id)?.state;
     const canSeePrivate=accessState==='granted';
     const cDocsCount=canSeePrivate?docsList.filter((d:any)=>d.case_id===c.id).length:0;
     const latestEvt=canSeePrivate?evtsList.find((e:any)=>e.case_id===c.id):null;
     const {owner_id:_omitOwner,...safeCase}=c;
     return {
      ...safeCase,
      summary:c.public_summary||'',
      access_state:accessState,
      client_name:canSeePrivate?(ownersMap[c.owner_id]||'Cliente'):'Cliente',
      documents_count:cDocsCount,
      next_action:latestEvt?.title||(c.status==='engaged'?'Coordinar siguientes pasos con el cliente':'Revisar caso')
     };
    })});
   }
   if(method==='POST') {
    if(profile.role!=='client') throw new HttpError(403,'Usa una cuenta de cliente para publicar.');
    const raw=await body(req),p=caseSchema.parse(raw);const requestId=raw.id?uuid.parse(raw.id):undefined;if(requestId){const existing=result(await client.from('cases').select('id,owner_id').eq('id',requestId).maybeSingle());if(existing){if(existing.owner_id!==user.id)throw new HttpError(409,'No se pudo recuperar el borrador.');return json({id:existing.id});}}await rate(ctx,'create-case',10,86400);
    const c=result(await client.from('cases').insert({...requestId?{id:requestId}:{},owner_id:user.id,...p}).select('id').single());
    if(!c)throw new HttpError(503,'No se pudo crear el espacio.');await event(ctx,c.id,'Espacio creado');return json(c,201);
   }
  }
  if(path[0]==='cases'&&path[1]) {
   const id=uuid.parse(path[1]),action=path[2];
   if(method==='GET'&&!action) {
    const c=result(await client.from('cases').select('*').eq('id',id).maybeSingle());
    if(!c) throw new HttpError(404,'No encontramos ese caso.');
    const owner=c.owner_id===user.id;
    const requests=result(await client.from('access_requests').select('*').eq('case_id',id).match(owner?{}:{lawyer_id:user.id}))||[];
    const privateAccess=owner||(profile.role==='lawyer'&&profile.verification==='verified'&&requests[0]?.state==='granted');
    if(!privateAccess) {
     if(profile.role!=='lawyer') throw new HttpError(403,'Acceso exclusivo para abogados.');
     const listing=result(await client.from('listings').select('*').eq('case_id',id).maybeSingle());
     if(!listing) throw new HttpError(403,'El caso no está disponible para tu cuenta.');
     return json({case:{...listing,id,public_summary:listing.summary,status:'published'},private:false,owner:false,requests,documents:result(await client.from('documents').select('id,name,mime,size,state,preview_shared').eq('case_id',id).eq('preview_shared',true).eq('state','clean')),proposals:[],messages:[],events:[],jobs:[],professionals:[]});
    }
    const ids=requests.map(r=>r.lawyer_id);
    const [documents,proposals,messages,events,jobs,professionalsList,reviews]=await Promise.all([
     client.from('documents').select('id,name,mime,size,state,extraction_note,created_at,preview_shared').eq('case_id',id).order('created_at'),
     client.from('proposals').select('*').eq('case_id',id).match(owner?{}:{lawyer_id:user.id}).order('created_at'),
     client.from('messages').select('*').eq('case_id',id).match(owner?{}:{lawyer_id:user.id}).order('created_at').limit(500),
     client.from('events').select('*').eq('case_id',id).order('created_at'),
     owner?client.from('jobs').select('id,kind,state,error,created_at').eq('case_id',id).order('created_at',{ascending:false}).limit(10):Promise.resolve({data:[],error:null}),
     ids.length
       ? queryProfilesResilient(async (fields) => await client.from('profiles').select(fields).in('id',ids))
       : Promise.resolve([]),
     client.from('reviews').select('rating,comment').eq('case_id',id),
    ]);
    return json({case:owner?c:{...c,ai_result:null,ai_consent_at:null},private:true,owner,requests,documents:result(documents),proposals:result(proposals),messages:result(messages),events:result(events),jobs:result(jobs),professionals:professionalsList||[],reviews:result(reviews)});
   }
   if(method==='PATCH'&&!action) {
    const c=await getCase(ctx,id,true);if(c.status!=='draft') throw new HttpError(409,'Pausa la publicación antes de editar.');
    const rawPatch=await body(req);
    const partialSchema=caseSchema.partial().extend({counterparty:z.string().trim().max(500).optional()});
    const p=partialSchema.parse(rawPatch);
    if(Object.keys(p).length===0) return json({ok:true});
    const updatePayload:Record<string,any>={...p,updated_at:new Date().toISOString()};
    const res=await client.from('cases').update(updatePayload).eq('id',id).eq('status','draft');
    if(res.error && res.error.message?.includes('counterparty')) {
      delete updatePayload.counterparty;
      result(await client.from('cases').update(updatePayload).eq('id',id).eq('status','draft'));
    } else {
      result(res);
    }
    return json({ok:true});
   }
   if(method==='DELETE'&&!action) {
    const c=await getCase(ctx,id,true);if(c.status!=='draft') throw new HttpError(409,'Solo puedes eliminar borradores.');
    const docs=result(await client.from('documents').select('path').eq('case_id',id))||[];
    if(docs.length) result(await client.storage.from('case-files').remove(docs.map(d=>d.path)));
    result(await client.from('cases').delete().eq('id',id).eq('status','draft'));return json({ok:true});
   }
   if(method==='POST'&&['publish','pause'].includes(action)) {
    await getCase(ctx,id,true);if(action==='publish') z.object({reviewed:z.literal(true)}).parse(await body(req));
    result(await client.rpc('publish_case',{p_case:id,p_owner:user.id,p_publish:action==='publish'}));return json({ok:true});
   }
   if(action==='access'&&method==='POST') {
    lawyer(ctx);await rate(ctx,'request-access',30,86400);
    const p=z.object({note:z.string().trim().min(20).max(1000),conflict_checked:z.literal(true)}).parse(await body(req));
    const own=result(await client.from('cases').select('client_id').eq('id',id).maybeSingle());
    if(own?.client_id===user.id) throw new HttpError(403,'No puedes solicitar acceso a tu propio caso.');
    const listing=result(await client.from('listings').select('case_id').eq('case_id',id).maybeSingle());
    if(!listing) throw new HttpError(404,'Este caso ya no recibe solicitudes.');
    result(await client.from('access_requests').insert({case_id:id,lawyer_id:user.id,note:p.note}));return json({ok:true});
   }
   if(action==='access'&&method==='PATCH') {
    const c=await getCase(ctx,id,true);const p=z.object({lawyer_id:uuid,state:z.enum(['granted','revoked'])}).parse(await body(req));
    if(p.state==='granted'&&['engaged','closed'].includes(c.status)&&p.lawyer_id!==c.selected_lawyer) throw new HttpError(409,'El caso ya tiene un profesional seleccionado.');
    if(p.state==='granted') {const l=result(await client.from('profiles').select('verification').eq('id',p.lawyer_id).maybeSingle());if(l?.verification!=='verified') throw new HttpError(403,'El profesional no está verificado.');}
    result(await client.from('access_requests').update({state:p.state}).eq('case_id',id).eq('lawyer_id',p.lawyer_id));
    result(await client.from('audit_log').insert({actor_id:user.id,action:'access.'+p.state,target_id:id,note:p.lawyer_id}));return json({ok:true});
   }
   if(action==='messages'&&method==='POST') {
    await rate(ctx,'message',30);const c=await getCase(ctx,id);const p=z.object({lawyer_id:uuid,body:z.string().trim().min(1).max(4000)}).parse(await body(req));await thread(ctx,c,p.lawyer_id);
    result(await client.from('messages').insert({case_id:id,lawyer_id:p.lawyer_id,sender_id:user.id,body:p.body}));return json({ok:true});
   }
   if(action==='proposals'&&method==='POST') {
    lawyer(ctx);const c=await getCase(ctx,id);
    if(c.client_id===user.id) throw new HttpError(403,'No puedes enviar una propuesta a tu propio caso.');
    const p=proposalSchema.parse(await body(req));
    result(await client.rpc('submit_proposal',{p_case:id,p_lawyer:user.id,p_payload:p}));return json({ok:true});
   }
   if(action==='accept'&&method==='POST') {
    await getCase(ctx,id,true);const p=z.object({proposal_id:uuid,understood:z.literal(true)}).parse(await body(req));
    const proposal=result(await client.from('proposals').select('case_id').eq('id',p.proposal_id).single());if(proposal?.case_id!==id) throw new HttpError(400,'Propuesta incorrecta.');
    result(await client.rpc('accept_proposal',{p_id:p.proposal_id,p_owner:user.id}));return json({ok:true});
   }
   if(action==='events'&&method==='POST') {
    lawyer(ctx);const c=await getCase(ctx,id);if(c.selected_lawyer!==user.id||c.status!=='engaged') throw new HttpError(403,'Esta actualización corresponde al abogado seleccionado.');
    const p=z.object({title:z.enum(['Encargo confirmado','Revisión en curso','Documentos ajustados','Actuación presentada','Novedad del proceso']),detail:z.string().trim().min(10).max(2000)}).parse(await body(req));
    await event(ctx,id,p.title,p.detail);return json({ok:true});
   }
   if(action==='close'&&method==='POST') {
    const c=await getCase(ctx,id,true);if(c.status!=='engaged') throw new HttpError(409,'El caso no está en acompañamiento.');
    result(await client.from('cases').update({status:'closed',updated_at:new Date().toISOString()}).eq('id',id).eq('status','engaged'));await event(ctx,id,'Acompañamiento cerrado');return json({ok:true});
   }
   if(action==='reviews'&&method==='POST') {
    const c=await getCase(ctx,id,true);if(c.status!=='closed'||!c.selected_lawyer) throw new HttpError(409,'Puedes valorar al cerrar el acompañamiento.');
    const p=z.object({rating:z.number().int().min(1).max(5),comment:z.string().trim().min(10).max(1000)}).parse(await body(req));
    result(await client.from('reviews').insert({case_id:id,lawyer_id:c.selected_lawyer,author_id:user.id,...p}));return json({ok:true});
   }
   if(action==='documents'&&method==='POST') {
    const c=await getCase(ctx,id);if(c.status==='closed'||(c.owner_id!==user.id&&c.selected_lawyer!==user.id)) throw new HttpError(403,'No puedes adjuntar aquí.');
    await rate(ctx,'upload',40,86400);
    if(Number(req.headers.get('content-length')||0)>11*1024*1024) throw new HttpError(413,'El límite es 10 MB por archivo.');
    const form=await new Response(await readLimited(req,11*1024*1024),{headers:{'Content-Type':req.headers.get('content-type')||''}}).formData(),file=form.get('file');if(!(file instanceof File)) throw new HttpError(400,'Selecciona un archivo.');
    const bytes=Buffer.from(await file.arrayBuffer());let mime:string;
    try{mime=validateFile(file.name,bytes);}catch(e){throw new HttpError(400,(e as Error).message);}
    const docId=form.get('document_id')?uuid.parse(form.get('document_id')):crypto.randomUUID(),storagePath=id+'/'+docId;const existing=result(await client.from('documents').select('id,case_id').eq('id',docId).maybeSingle());if(existing){if(existing.case_id!==id)throw new HttpError(409,'No se pudo recuperar el archivo.');return json({ok:true});}
    const count=await client.from('documents').select('id',{count:'exact',head:true}).eq('case_id',id);if(count.error) throw new HttpError(503,'No se pudo comprobar el espacio.');if((count.count||0)>=30) throw new HttpError(409,'Este caso alcanzó el límite máximo de 30 archivos.');
    let uploadRes=await client.storage.from('case-files').upload(storagePath,bytes,{contentType:mime,upsert:false});
    if(uploadRes.error && (uploadRes.error.message?.toLowerCase().includes('bucket') || (uploadRes.error as any).statusCode===404 || (uploadRes.error as any).status===404)){
     await ensureCaseFilesBucket(client);
     uploadRes=await client.storage.from('case-files').upload(storagePath,bytes,{contentType:mime,upsert:false});
    }
    result(uploadRes);
    const workerEnabled=process.env.DOCUMENT_WORKER_ENABLED==='true';
    const initialState=workerEnabled?'quarantine':'clean';
    const inlineText=!workerEnabled&&mime==='text/plain'?bytes.toString('utf8').slice(0,100000):null;
    const saved=await client.from('documents').insert({id:docId,case_id:id,name:safeName(file.name),path:storagePath,mime,size:bytes.length,state:initialState,...(inlineText?{extracted_text:inlineText}:{})});
    if(saved.error){await client.storage.from('case-files').remove([storagePath]);result(saved);}
    if(workerEnabled) {
     const queued=await client.from('jobs').insert({case_id:id,document_id:docId,kind:'scan'});
     if(queued.error){await client.from('documents').update({state:'failed'}).eq('id',docId);result(queued);}
    }
    return json({ok:true},201);
   }
   if(action==='organize'&&method==='POST') {
    const c=await getCase(ctx,id,true);if(c.status!=='draft') throw new HttpError(409,'Organiza el caso mientras está en borrador.');
    if(!process.env.OPENAI_API_KEY||!process.env.OPENAI_MODEL) throw new HttpError(503,'La organización asistida todavía no está habilitada. Puedes continuar manualmente.');
    z.object({consent:z.literal(true)}).parse(await body(req));await rate(ctx,'ai',5,86400);
    result(await client.from('cases').update({ai_consent_at:new Date().toISOString()}).eq('id',id));
    result(await client.from('jobs').insert({case_id:id,kind:'organize'}));return json({ok:true});
   }
  }
  throw new HttpError(404,'Acción no disponible.');
 } catch(error) {
  if(error instanceof z.ZodError) return json({error:'Revisa los campos: '+error.issues.map(i=>i.path.join('.')+' '+i.message).join('; ')},400);
  if(error instanceof HttpError) return json({error:error.message},error.status);
  // Never log legal content, tokens or provider response bodies.
  console.error('request_failed',error instanceof Error?error.name:'UnknownError');
  return json({error:'No pudimos completar la acción. Intenta de nuevo.'},500);
 }
}
function json(data:unknown,status=200) {return NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});}
export {handler as GET,handler as POST,handler as PUT,handler as PATCH,handler as DELETE};
