/* Busca en el catálogo público y, con sesión válida, en las tarjetas de repaso.
   No modifica datos ni políticas de acceso. */
(()=>{
'use strict';
const input=document.getElementById('homeVocabSearch');
if(!input)return;
const status=document.getElementById('homeVocabStatus');
const results=document.getElementById('homeVocabResults');
const account=document.getElementById('homeVocabAccount');
const db=window.eeDb;
let publicRows=[],studentRows=[],publicState='loading',studentState='loading',revision=0;
const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').trim();
const collator=new Intl.Collator('en',{sensitivity:'base'});
function element(tag,value,className){
 const el=document.createElement(tag);
 if(className)el.className=className;
 el.textContent=value;
 return el;
}
async function allRows(query){
 const pageSize=100;
 const rows=[];
 for(let offset=0;;offset+=pageSize){
  const {data,error}=await query().order('id',{ascending:true}).range(offset,offset+pageSize-1);
  if(error)throw error;
  if(!Array.isArray(data))throw new Error('Respuesta inválida');
  rows.push(...data);
  if(data.length<pageSize)return rows;
 }
}
function render(){
 const term=normalize(input.value);
 const known=new Set();
 const rows=[...publicRows,...studentRows].filter(row=>{
  const key=normalize(row.en)+'|'+normalize(row.es);
  if(known.has(key))return false;
  known.add(key);return true;
 });
 const score=row=>normalize(row.en)===term||normalize(row.es)===term?0:
  normalize(row.en).startsWith(term)||normalize(row.es).startsWith(term)?1:2;
 const found=term?rows.filter(row=>[row.en,row.es,row.example,row.category,row.level].some(v=>normalize(v).includes(term))).sort((a,b)=>score(a)-score(b)||collator.compare(a.en,b.en)):[];
 const fragment=document.createDocumentFragment();
 for(const row of found){
  const li=document.createElement('li');
  li.append(element('h3',row.en),element('p',row.es,'vocab-translation'));
  const meta=[row.category,row.level].filter(Boolean).join(' · ');
  if(meta)li.append(element('p',meta,'vocab-meta'));
  if(row.example)li.append(element('p',row.example,'vocab-example'));
  if(row.slug){
   const link=element('a','Consultar lección →');
   link.href='/leer.html?slug='+encodeURIComponent(row.slug);li.append(link);
  }
  fragment.append(li);
 }
 results.replaceChildren(fragment);
 account.hidden=studentState!=='guest';
 let message=term?(found.length?found.length+' resultado'+(found.length===1?'':'s')+' encontrado'+(found.length===1?'':'s')+'.':'No se encontraron coincidencias.'):rows.length+' palabras y expresiones disponibles. Escribe para buscar.';
 if(publicState==='loading'||studentState==='loading')message=rows.length?message+' Cargando más vocabulario…':'Cargando vocabulario…';
 if(publicState==='error')message=rows.length?message+' No se pudo cargar el catálogo público.':'No se pudo cargar el catálogo público. Actualiza la página para reintentar.';
 if(studentState==='error')message+=' No se pudo comprobar o cargar el vocabulario de repaso.';
 status.textContent=message;
}
async function loadPublic(){
 try{
  const rows=await allRows(()=>db.from('vocabulario').select('id,termino_en,traduccion_es,categoria,ejemplo_en,nivel,articulo_slug').eq('publicado',true));
  publicRows=rows.map(v=>({en:v.termino_en,es:v.traduccion_es,category:v.categoria,example:v.ejemplo_en,level:v.nivel,slug:v.articulo_slug}));
  publicState='ready';
 }catch(e){publicState='error'}
 render();
}
async function loadStudent(){
 const ticket=++revision;
 studentRows=[];studentState='loading';render();
 try{
  const {data,error}=await db.auth.getUser();
  if(ticket!==revision)return;
  if(error&&error.name!=='AuthSessionMissingError')throw error;
  if(!data?.user){studentState='guest';render();return}
  const rows=await allRows(()=>db.from('vocabulario_items').select('id,en,es,example,level'));
  if(ticket!==revision)return;
  studentRows=rows.map(v=>({...v,category:'Tarjeta de repaso'}));
  studentState='ready';
 }catch(e){if(ticket!==revision)return;studentState='error'}
 render();
}
input.addEventListener('input',render);
if(!db){publicState='error';studentState='error';render();return}
void loadPublic();
void loadStudent();
db.auth.onAuthStateChange(event=>{
 if(event==='SIGNED_OUT'){revision++;studentRows=[];studentState='guest';render()}
 else if(event==='SIGNED_IN'||event==='USER_UPDATED')setTimeout(loadStudent,0);
});
window.addEventListener('pageshow',event=>{if(event.persisted)void loadStudent()});
})();
