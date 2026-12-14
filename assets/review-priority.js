/* Prioridad de repaso: fallos pendientes de la academia + evidencia explícita de sesiones externas. */
(function(root){
'use strict';
const slugPattern=/^[a-z0-9][a-z0-9-]{0,199}$/;
function sourceSlug(url){
 if(!url)return null;
 try{
  const u=new URL(url,'https://jnfz92.github.io/');
  if(u.origin!=='https://jnfz92.github.io')return null;
  const s=u.pathname==='/leer.html'?u.searchParams.get('slug'):u.pathname.match(/^\/post\/([a-z0-9-]+)\.html$/)?.[1];
  return s&&slugPattern.test(s)?s:null;
 }catch{return null}
}
function externalEvidence(notes){
 const byDay=new Map();
 for(const n of notes){
  const text=String(n.contenido||''),day=text.match(/^Sesión ChatGPT B2 · (\d{4}-\d{2}-\d{2})\r?\n/)?.[1];
  const block=text.match(/(?:^|\n)EVIDENCIA POR TEMA · v1\r?\n([\s\S]*?)\r?\nFIN EVIDENCIA POR TEMA(?:\r?\n|$)/)?.[1];
  if(!day||!block||byDay.has(day))continue;
  const topics=new Map();
  for(const line of block.split(/\r?\n/)){
   const [key,wrong,right,slug,label,...rest]=line.split('|');
   if(rest.length||!slugPattern.test(key||'')||!(/^\d{1,3}$/).test(wrong||'')||!(/^\d{1,3}$/).test(right||'')||!(slug==='-'||slugPattern.test(slug||''))||!label||label.length>160||topics.has(key))continue;
   const fails=Number(wrong),hits=Number(right);if(fails+hits===0)continue;
   topics.set(key,{key,fails,hits,slug:slug==='-'?null:slug,label,day});
  }
  byDay.set(day,[...topics.values()]);
 }
 const states=new Map();
 for(const day of [...byDay.keys()].sort()){
  for(const item of byDay.get(day)){
   const s=states.get(item.key)||{key:item.key,fails:0,days:0,cleanDays:0,last:null,slug:item.slug,label:item.label};
   s.slug=item.slug;s.label=item.label;
   if(item.fails){s.fails+=item.fails;s.days++;s.cleanDays=0;s.last=day}
   else if(item.hits&&s.fails&&day>s.last){s.cleanDays++;if(s.cleanDays>=2){s.fails=0;s.days=0;s.cleanDays=0}}
   states.set(item.key,s);
  }
 }
 return [...states.values()].filter(s=>s.fails>0);
}
function rank(native,notes,catalog){
 const titles=new Map(catalog.map(a=>[a.slug,a.titulo])),groups=new Map();
 function add(slug,key,label,amount,source,last,days=0){
  if(slug&&!titles.has(slug))slug=null;
  const groupKey=slug||key;
  if(!groupKey)return;
  const g=groups.get(groupKey)||{key:groupKey,slug,label:slug?titles.get(slug):label,native:0,external:0,days:0,last:''};
  g[source]+=amount;g.days=Math.max(g.days,days);
  if(last&&last>g.last)g.last=last;
  groups.set(groupKey,g);
 }
 for(const row of native){
  if(!row.slug||!titles.has(row.slug)||row.dominada)continue;
  const amount=Number(row.veces_fallada);if(!Number.isInteger(amount)||amount<1)continue;
  add(row.slug,row.slug,titles.get(row.slug),amount,'native',row.ultimo_fallo);
 }
 for(const row of externalEvidence(notes))add(row.slug,row.key,row.label,row.fails,'external',row.last,row.days);
 return [...groups.values()].map(g=>({...g,total:g.native+g.external,priority:g.native+g.external>=3||g.days>=2?'urgent':g.native+g.external===2?'high':'review'})).sort((a,b)=>b.total-a.total||b.last.localeCompare(a.last)||a.label.localeCompare(b.label));
}
const api={sourceSlug,externalEvidence,rank};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
root.eeReviewPriority=api;
const db=root.eeDb;if(!db)return;
async function pages(make,key){
 const all=[];
 for(let start=0;;start+=200){
  const r=await make().order(key).range(start,start+199);
  if(r.error)throw r.error;
  all.push(...(r.data||[]));if((r.data||[]).length<200)return all;
 }
}
async function batches(ids,fetch){
 const all=[];for(let i=0;i<ids.length;i+=80){const r=await fetch(ids.slice(i,i+80));if(r.error)throw r.error;all.push(...(r.data||[]))}return all;
}
async function examRows(id){
 const f=await pages(()=>db.from('preguntas_falladas').select('pregunta_id,veces_fallada,dominada,ultimo_fallo').eq('usuario_id',id).eq('dominada',false),'pregunta_id');
 const questions=await batches([...new Set(f.map(x=>x.pregunta_id))],ids=>db.from('preguntas').select('id,fuente_url').in('id',ids));
 const map=new Map(questions.map(q=>[q.id,sourceSlug(q.fuente_url)]));
 return f.map(x=>({...x,slug:map.get(x.pregunta_id)}));
}
async function activityRows(id){
 const f=await pages(()=>db.from('actividad_fallos').select('pregunta_id,veces_fallada,dominada,ultimo_fallo').eq('usuario_id',id).eq('dominada',false),'pregunta_id');
 const q=await batches([...new Set(f.map(x=>x.pregunta_id))],ids=>db.from('actividad_preguntas').select('id,actividad_id').in('id',ids));
 const a=await batches([...new Set(q.map(x=>x.actividad_id))],ids=>db.from('actividades').select('id,articulo_slug').in('id',ids));
 const byActivity=new Map(a.map(x=>[x.id,x.articulo_slug])),byQuestion=new Map(q.map(x=>[x.id,byActivity.get(x.actividad_id)]));
 return f.map(x=>({...x,slug:byQuestion.get(x.pregunta_id)}));
}
async function notes(id){
 const c=await db.from('bitacora_categorias').select('id').eq('usuario_id',id).ilike('nombre','Sesiones de inglés con ChatGPT').maybeSingle();
 if(c.error)throw c.error;if(!c.data)return [];
 return pages(()=>db.from('bitacora_anotaciones').select('id,contenido').eq('usuario_id',id).eq('categoria_id',c.data.id).like('contenido','Sesión ChatGPT B2 · %'),'id');
}
const pending=new Map();
api.load=function(id){
 if(!id)return Promise.resolve({rows:[],partial:false});
 if(pending.has(id))return pending.get(id);
 const task=(async()=>{
  const data=await Promise.allSettled([examRows(id),activityRows(id),notes(id),pages(()=>db.from('articulos_catalogo').select('slug,titulo'),'slug')]);
  const val=i=>data[i].status==='fulfilled'?data[i].value:[];
  return {rows:rank(val(0).concat(val(1)),val(2),val(3)),partial:data.some(x=>x.status==='rejected')};
 })();
 pending.set(id,task);task.finally(()=>{if(pending.get(id)===task)pending.delete(id)});
 return task;
};
const panel=document.querySelector('[data-review-priority]');
if(!panel)return;
const list=panel.querySelector('[data-priority-list]'),status=panel.querySelector('[data-priority-status]');
let revision=0;
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
function clear(){revision++;panel.hidden=true;list.replaceChildren();status.textContent=''}
function draw(data){
 list.replaceChildren();
 const urgent=data.rows.filter(r=>r.priority==='urgent').length;
 status.textContent=(urgent?urgent+' temas para repasar urgentemente. ':data.rows.length?'Tienes temas pendientes de consolidar. ':'No hay errores pendientes vinculados a un tema. ')+(data.partial?'Algunas fuentes no se pudieron consultar.':'');
 const limit=Number(panel.dataset.priorityPreview)||data.rows.length;
 const ordered=[...data.rows].sort((a,b)=>({urgent:0,high:1,review:2}[a.priority]-({urgent:0,high:1,review:2}[b.priority]))||b.total-a.total);
 const more=el('details',null,'ee-priority-more');
 if(ordered.length>limit)more.append(el('summary','Ver los '+(ordered.length-limit)+' temas restantes'));
 for(const [index,r] of ordered.entries()){
  const row=el('article',null,'ee-priority-row'),heading=el('div',null,'ee-priority-heading');
  const label=r.priority==='urgent'?'Repasar urgentemente':r.priority==='high'?'Prioridad alta':'Repasar';
  heading.append(el('strong',r.label),el('span',label,'ee-priority-tag '+r.priority));
  row.append(heading,el('p',r.total+' fallos acumulados pendientes · '+r.native+' academia · '+r.external+' ChatGPT','muted'));
  if(r.slug){const link=el('a','Repasar artículo →');link.href='/leer.html?slug='+encodeURIComponent(r.slug);row.append(link)}
  else{const link=el('a','Buscar el tema en Easy English →');link.href='/index.html#buscador';row.append(link)}
  (index<limit?list:more).append(row);
 }
 if(ordered.length>limit)list.append(more);
 panel.hidden=false;
}
async function load(){
 clear();const ticket=revision;
 try{const {data,error}=await db.auth.getUser();if(error||!data?.user||ticket!==revision)return;const result=await api.load(data.user.id);if(ticket===revision)draw(result)}catch(e){if(ticket===revision){panel.hidden=false;status.textContent='No se pudo consultar el repaso prioritario.'}}
}
db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')clear();else if(event==='SIGNED_IN'||event==='USER_UPDATED')setTimeout(load,0)});
window.addEventListener('easyenglish:bitacora-refresh',load);
window.addEventListener('ee-aula-ready',load);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void load()});
panel.querySelector('[data-priority-refresh]').addEventListener('click',load);
void load();
})(typeof window!=='undefined'?window:null);
