/* Búsqueda global: catálogos vivos de Supabase con RLS, sin indexar datos de alumnos. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const input=$('homeVocabSearch'), type=$('homeSearchType'),status=$('homeVocabStatus'),results=$('homeVocabResults'),more=$('homeSearchMore'),account=$('homeVocabAccount');
if(!input||!type||!status||!results||!more)return;
const db=window.eeDb;
const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
const clean=value=>String(value||'').replace(/\s+/g,' ').trim();
const collator=new Intl.Collator('es',{sensitivity:'base'});
const PAGE=20;
let docs=[],movies=[],movieTotal=0,movieLoaded=0,shown=PAGE,searchRevision=0,indexRevision=0,loading=false,indexReady=false,indexPromise=null,movieLoading=false,movieError=false,errors=[],guest=false,timer;
const resource=(title,description,url)=>({kind:'resource',title,description,url,label:'Herramienta'});
const tools=[
 resource('Curso B2 First','Ruta de gramática, vocabulario y 44 unidades','/curso.html'),
 resource('Writing B2 · Essay, article, review, report, email','Guías y práctica de expresión escrita','/writings.html'),
 resource('Speaking Lab','Expresión oral, conversación y pronunciación','/speaking-lab.html'),
 resource('Listening Lab','Comprensión auditiva y práctica de listening','/listening-lab.html'),
 resource('Reading and Use of English · First Certificate','Formato del examen, partes y ejercicios','/first-certificate.html'),
 resource('Exámenes de inglés','Biblioteca de exámenes y práctica','/examenes.html'),
 resource('Actividades de inglés','Ejercicios de gramática y vocabulario','/actividades.html'),
 resource('Biblioteca de frases de películas','Inglés en contexto, subtítulos y tiempos verbales','/frases-peliculas.html'),
 resource('Diccionario de vocabulario','Palabras, expresiones y traducciones','/vocabulario.html'),
 resource('Biblioteca de artículos','Lecciones de inglés y explicaciones','/articulos.html')
];
function el(tag,value,cls){const node=document.createElement(tag);if(cls)node.className=cls;node.textContent=value||'';return node}
function appendHighlighted(node,value,term){
 const s=String(value||''),n=normalize(s),q=normalize(term);
 const i=n.indexOf(q);
 if(!q||i<0){node.textContent=s;return}
 node.append(document.createTextNode(s.slice(0,i)),el('mark',s.slice(i,i+q.length)),document.createTextNode(s.slice(i+q.length)));
}
function excerpt(text,term,words){
 const s=clean(text),n=normalize(s);
 let pos=n.indexOf(term);
 if(pos<0)pos=Math.max(0,...words.map(w=>n.indexOf(w)).filter(i=>i>=0).slice(0,1));
 let start=Math.max(0,pos-65),end=Math.min(s.length,pos+term.length+135);
 if(pos===0)end=Math.min(s.length,210);
 return (start?'…':'')+s.slice(start,end)+(end<s.length?'…':'');
}
function articleText(html,fallback){
 if(!html)return clean(fallback);
 // Plantilla inerte: nunca se monta HTML de artículos en el documento.
 const template=document.createElement('template');template.innerHTML=html;
 const root=template.content.querySelector('main,article')||template.content;
 root.querySelectorAll('script,style,nav,header,footer,iframe,noscript,svg,template').forEach(n=>n.remove());
 root.querySelectorAll('p,div,li,td,th,h1,h2,h3,h4,h5,h6,section,br,blockquote,tr').forEach(n=>n.append(document.createTextNode(' ')));
 return clean(root.textContent)||clean(fallback);
}
async function allRows(make,key='id'){
 const rows=[],pageSize=100;
 for(let offset=0;;offset+=pageSize){
  const {data,error}=await make().order(key,{ascending:true}).range(offset,offset+pageSize-1);
  if(error)throw error;
  if(!Array.isArray(data))throw Error('Respuesta inválida');
  rows.push(...data);
  if(data.length<pageSize)return rows;
 }
}
const articleUrl=slug=>'/leer.html?slug='+encodeURIComponent(slug);
function addWord(v){return {kind:'word',title:v.termino_en,description:v.traduccion_es,body:v.ejemplo_en,label:[v.categoria,v.nivel].filter(Boolean).join(' · '),url:v.articulo_slug?articleUrl(v.articulo_slug):'/vocabulario.html'}}
function score(row,q,words){
 const title=normalize(row.title),desc=normalize(row.description),label=normalize(row.label),body=normalize(row.body);
 const text=[title,desc,label,body].join(' ');
 if(!words.every(w=>text.includes(w)))return -1;
 if(title===q||desc===q)return 100;
 if(title.startsWith(q))return 90;
 if(title.includes(q)||desc.includes(q))return 75;
 if(body.includes(q))return 55;
 if(label.includes(q))return 50;
 return 30;
}
function render(){
 const raw=clean(input.value),q=normalize(raw),words=q.split(/\s+/).filter(Boolean),kind=type.value;
 account.hidden=!guest;
 const ranked=raw.length>=2?docs.filter(r=>kind==='all'||kind===r.kind).map(row=>({row,score:score(row,q,words)})).filter(x=>x.score>=0).sort((a,b)=>b.score-a.score||collator.compare(a.row.title,b.row.title)).map(x=>x.row):[];
 const includeMovies=kind==='all'||kind==='movie';
 const movieRows=includeMovies&&raw.length>=2?movies:[];
 // Los primeros resultados combinan fuentes; al ampliar se muestran más de cada tipo.
 const visible=ranked.slice(0,shown);
 const movieVisible=movieRows.slice(0,shown);
 const merged=visible.concat(movieVisible).map(row=>({row,rank:row.kind==='movie'?40:score(row,q,words)})).sort((a,b)=>b.rank-a.rank).map(x=>x.row);
 const f=document.createDocumentFragment();
 for(const row of merged){
  const li=document.createElement('li'),title=el('h3',''),label=el('p',row.label||'','vocab-meta');
  li.append(label);
  const link=el('a','');link.href=row.url;appendHighlighted(link,row.title,q);title.append(link);li.append(title);
  if(row.description){const desc=el('p','');appendHighlighted(desc,row.description,q);li.append(desc)}
  if(row.body){const snippet=el('p','','vocab-example');appendHighlighted(snippet,excerpt(row.body,q,words),q);li.append(snippet)}
  f.append(li);
 }
 results.replaceChildren(f);
 more.hidden=!(raw.length>=2&&(ranked.length>shown||movieRows.length>shown||(includeMovies&&movieLoaded<movieTotal)));
 more.disabled=movieLoading;
 if(raw.length<2){status.textContent='Escribe al menos dos caracteres para buscar en toda la academia.';return}
 const total=ranked.length+(includeMovies?movieTotal:0);
 let message=total?total.toLocaleString('es-ES')+' coincidencias · '+merged.length+' visibles.':'No se encontraron coincidencias.';
 if(loading||movieLoading)message=(total?message+' ':'')+'Buscando más contenido…';
 if(errors.length)message+=' No se pudo consultar: '+errors.join(', ')+'.';
 if(movieError&&includeMovies)message+=' No se pudieron consultar las frases de películas.';
 status.textContent=message;
}
async function loadIndex(){
 if(indexReady)return;
 if(indexPromise)return indexPromise;
 const ticket=++indexRevision;loading=true;errors=[];docs=[...tools];render();
 indexPromise=(async()=>{
  if(!db){if(ticket===indexRevision){errors=['Supabase'];loading=false;indexPromise=null;render()}return}
  async function source(name,fn){
   try{const rows=await fn();if(ticket===indexRevision){docs.push(...rows);render()}}
   catch(e){if(ticket===indexRevision){errors.push(name);render()}}
  }
  const tasks=[
   source('vocabulario',async()=> (await allRows(()=>db.from('vocabulario').select('id,termino_en,traduccion_es,categoria,ejemplo_en,nivel,articulo_slug').eq('publicado',true))).map(addWord)),
   source('artículos',async()=>{
    const catalog=await allRows(()=>db.from('articulos_catalogo').select('slug,titulo,descripcion,categoria_slug,nivel,es_premium'),'slug');
    let articles=[];
    try{articles=await allRows(()=>db.from('articulos').select('id,slug,titulo,descripcion,categoria_slug,nivel,html,contenido_texto'))}
    catch(e){if(ticket===indexRevision)errors.push('texto completo de artículos')}
    const bySlug=new Map(articles.map(a=>[a.slug,a]));
    const metadata=new Map(catalog.map(a=>[a.slug,a]));
    for(const a of articles)if(!metadata.has(a.slug))metadata.set(a.slug,a);
    return [...metadata.values()].map(a=>{
     const full=bySlug.get(a.slug);
     return {kind:'article',title:a.titulo||a.slug,description:a.descripcion||'',body:full?articleText(full.html,full.contenido_texto):'',label:['Artículo',a.categoria_slug,a.nivel,!full?'Solo ficha del catálogo':null].filter(Boolean).join(' · '),url:articleUrl(a.slug)};
    });
   }),
   source('unidades',async()=> (await allRows(()=>db.from('unidades_curso').select('id,titulo,descripcion,nivel,orden').eq('publicado',true))).map(a=>({kind:'resource',title:a.titulo,description:a.descripcion,label:'Unidad B2 · '+(a.nivel||''),url:'/curso.html#unidad-'+String(a.orden).padStart(2,'0')}))),
   source('actividades',async()=> (await allRows(()=>db.from('actividades').select('id,slug,titulo,descripcion,destreza').eq('publicado',true))).map(a=>({kind:'resource',title:a.titulo,description:a.descripcion,label:'Actividad · '+(a.destreza||''),url:'/actividades.html?actividad='+encodeURIComponent(a.slug)}))),
   source('exámenes',async()=> (await allRows(()=>db.from('examenes').select('id,titulo,descripcion,nivel,articulo_slug').eq('publicado',true))).map(a=>({kind:'resource',title:a.titulo,description:a.descripcion,label:'Examen · '+(a.nivel||''),url:a.articulo_slug?articleUrl(a.articulo_slug):'/examenes.html'}))),
   source('listening',async()=> (await allRows(()=>db.from('listening_exercises').select('id,slug,title,description,level,transcript').eq('is_published',true).eq('is_premium',false))).map(a=>({kind:'resource',title:a.title,description:a.description,body:a.transcript,label:'Listening · '+(a.level||''),url:'/listening-lab.html'}))),
   source('tarjetas de repaso',async()=>{
    const {data,error}=await db.auth.getUser();
    if(error&&error.name!=='AuthSessionMissingError')throw error;
    if(ticket!==indexRevision)return [];
    guest=!data?.user;
    if(guest)return [];
    return (await allRows(()=>db.from('vocabulario_items').select('id,en,es,example,level'))).map(a=>({kind:'word',title:a.en,description:a.es,body:a.example,label:'Tarjeta de repaso · '+a.level,url:'/mi-vocabulario.html'}));
   })
  ];
  await Promise.all(tasks);
  if(ticket!==indexRevision)return;
  const seen=new Set();docs=docs.filter(row=>{const key=row.kind+'|'+normalize(row.title)+'|'+normalize(row.description);if(seen.has(key))return false;seen.add(key);return true});
  loading=false;indexReady=true;indexPromise=null;render();
 })();
 return indexPromise;
}
async function loadMovies(ticket,offset=0){
 const raw=clean(input.value);
 if(!db||raw.length<2||type.value==='word'||type.value==='article'||type.value==='resource')return;
 // PostgREST: se aceptan caracteres de texto, no operadores de filtros.
 if(!/^[\p{L}\p{M}\p{N}\s'’.-]+$/u.test(raw)){movieError=true;render();return}
 movieLoading=true;render();
 try{
  const fields=['phrase','phrase_optimized','translation_es','movie_title','tense_labels'];
  const filter=fields.map(field=>field+'.ilike."%'+raw+'%"').join(',');
  const {data,error,count}=await db.from('movie_subtitle_phrases').select('id,movie_slug,movie_title,subtitle_number,timecode,phrase,translation_es,tense_labels',{count:'exact'}).or(filter).order('id').range(offset,offset+PAGE-1);
  if(ticket!==searchRevision)return;
  if(error)throw error;
  const rows=(data||[]).map(a=>({kind:'movie',title:a.phrase||a.movie_title,description:a.translation_es||'',body:a.tense_labels||'',label:'Película · '+(a.movie_title||a.movie_slug)+' · '+(a.timecode||'') ,url:'/frases-peliculas.html?movie='+encodeURIComponent(a.movie_slug)+'&q='+encodeURIComponent(a.phrase||raw)}));
  movies=offset?movies.concat(rows):rows;movieLoaded=offset+rows.length;movieTotal=count??movieLoaded;
 }catch(e){if(ticket===searchRevision)movieError=true}
 finally{if(ticket===searchRevision){movieLoading=false;render()}}
}
function search(){
 clearTimeout(timer);const ticket=++searchRevision;shown=PAGE;movies=[];movieTotal=0;movieLoaded=0;movieError=false;movieLoading=false;render();
 if(clean(input.value).length<2)return;
 void loadIndex();
 timer=setTimeout(()=>{void loadMovies(ticket)},300);
}
input.addEventListener('input',search);type.addEventListener('change',search);
const form=$('homeSearchForm');
if(form){
 form.addEventListener('submit',event=>{event.preventDefault();search()});
 form.querySelectorAll('[data-search-example]').forEach(button=>button.addEventListener('click',()=>{
  input.value=button.dataset.searchExample;type.value='all';search();input.focus();
 }));
}
more.addEventListener('click',()=>{shown+=PAGE;if(movieLoaded<movieTotal&&(type.value==='all'||type.value==='movie'))void loadMovies(searchRevision,movieLoaded);render()});
function resetAccess(){
 indexRevision++;indexReady=false;indexPromise=null;docs=[...tools];loading=false;errors=[];guest=false;search();
}
if(db)db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'||event==='SIGNED_IN'||event==='USER_UPDATED')setTimeout(resetAccess,0)});
window.addEventListener('pageshow',event=>{if(event.persisted)resetAccess()});
docs=[...tools];render();
})();
