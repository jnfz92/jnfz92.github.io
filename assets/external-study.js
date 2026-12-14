/* Informe de aprendizaje externo: fuente de verdad = bitácora privada de Supabase. */
(()=>{'use strict';
const root=document.querySelector('[data-chatgpt-study]'),db=window.eeDb;
if(!root||!db)return;
const el=key=>root.querySelector('[data-study-'+key+']');
let revision=0,report='';
function clear(){
 revision++;report='';root.hidden=true;
 for(const key of ['date','summary','plan','report','status'])el(key).textContent='';
 root.querySelectorAll('details').forEach(d=>d.open=false);
}
function parse(text){
 const first=text.split('\n')[0];
 const date=first.match(/^Sesión ChatGPT B2 · (\d{4}-\d{2}-\d{2})$/)?.[1];
 const section=(heading,next)=>{
  const start=text.indexOf('\n'+heading);
  if(start<0)return '';
  const line=text.indexOf('\n',start+1);
  if(line<0)return '';
  const end=next?text.indexOf('\n'+next,line+1):-1;
  return text.slice(line+1,end<0?undefined:end).trim();
 };
 return {date,summary:section('RESULTADOS','ERRORES'),plan:section('PRÓXIMA SESIÓN','Para continuar')};
}
async function load(){
 clear();const ticket=revision;
 try{
  const {data,error}=await db.auth.getUser();
  if(error||!data?.user||ticket!==revision)return;
  const id=data.user.id;
  const c=await db.from('bitacora_categorias').select('id').eq('usuario_id',id).ilike('nombre','Sesiones de inglés con ChatGPT').maybeSingle();
  if(c.error||!c.data||ticket!==revision)return;
  const r=await db.from('bitacora_anotaciones').select('contenido').eq('usuario_id',id).eq('categoria_id',c.data.id).like('contenido','Sesión ChatGPT B2 · %').order('creado_en',{ascending:false}).limit(1).maybeSingle();
  if(r.error||!r.data||ticket!==revision)return;
  const text=String(r.data.contenido||''),parts=parse(text);
  if(!parts.date)return;
  report=text;
  el('date').textContent=new Date(parts.date+'T12:00:00').toLocaleDateString('es-ES',{day:'numeric',month:'long',year:'numeric'});
  const lines=parts.summary.split('\n');
  el('summary').textContent=lines.find(l=>l.startsWith('Total tipo test:'))||lines.slice(0,4).join(' · ');
  el('plan').textContent=parts.plan||'Consulta el informe para retomar tu aprendizaje.';
  el('report').textContent=report;
  root.hidden=false;
 }catch(e){if(ticket===revision)clear()}
}
el('copy').addEventListener('click',async()=>{
 if(!report)return;
 const text='Continuamos mi preparación B2 desde esta sesión guardada en Easy English. Prioriza los errores y hazme una pregunta cada vez.\n\n'+report;
 try{await navigator.clipboard.writeText(text);el('status').textContent='Contexto copiado. Pégalo en ChatGPT para retomar la sesión.'}
 catch(e){el('report').closest('details').open=true;el('status').textContent='No se pudo copiar automáticamente. Selecciona y copia el informe abierto.'}
});
db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')clear();else if(event==='SIGNED_IN'||event==='USER_UPDATED')setTimeout(load,0)});
window.addEventListener('easyenglish:bitacora-refresh',load);
window.addEventListener('pageshow',e=>{if(e.persisted)void load()});
void load();
})();
