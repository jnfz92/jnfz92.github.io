(()=>{'use strict';
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
window.eeArticleDictionary={mount(main,db,slug){
 if(main.querySelector('.ee-reader-dictionary'))return;
 const panel=make('section',null,'ee-reader-dictionary');panel.setAttribute('aria-label','Diccionario de la lección');
 const heading=make('h2','Diccionario inteligente'),hint=make('p','Selecciona una palabra o expresión en la lección y pulsa Consultar selección. También puedes hacer doble clic sobre una palabra.');
 const form=make('form'),label=make('label','Palabra o expresión'),term=make('input');term.type='search';term.id='ee-dict-term';term.maxLength=160;term.required=true;label.htmlFor=term.id;
 const query=make('button','Consultar');query.type='submit';
 const pick=make('button','Consultar selección');pick.type='button';
 const row=make('div',null,'ee-dict-row');row.append(term,query,pick);form.append(label,row);
 const status=make('p');status.setAttribute('role','status');
 const details=make('div',null,'ee-dict-details');details.hidden=true;
 const transLabel=make('label','Traducción al español'),trans=make('input');trans.id='ee-dict-translation';trans.maxLength=400;transLabel.htmlFor=trans.id;
 const exampleLabel=make('label','Ejemplo en inglés (opcional)'),example=make('textarea');example.id='ee-dict-example';example.maxLength=700;example.rows=2;exampleLabel.htmlFor=example.id;
 const meta=make('p'),save=make('button','Guardar en mi vocabulario');save.type='button';const more=make('a','Buscar en toda la academia →');more.href='/#buscador';
 details.append(meta,transLabel,trans,exampleLabel,example);
 if(window.eePronunciation)details.append(window.eePronunciation.controls(()=>term.value,()=>example.value));
 details.append(save,more);
 panel.append(heading,hint,form,status,details);main.prepend(panel);
 let selected='',revision=0,cache=null;
 const remember=()=>{const s=window.getSelection();if(!s||!s.rangeCount||!main.contains(s.anchorNode)||!main.contains(s.focusNode)||panel.contains(s.anchorNode)||panel.contains(s.focusNode))return;const v=s.toString().trim();if(v&&v.length<=160)selected=v};
 document.addEventListener('selectionchange',remember);
 main.addEventListener('dblclick',e=>{if(panel.contains(e.target)||e.target.closest('a,button,input,textarea,select,summary'))return;remember();if(selected){term.value=selected;void lookup();panel.scrollIntoView({block:'nearest'})}});
 pick.addEventListener('click',()=>{if(!selected){status.textContent='Selecciona primero texto dentro de la lección.';return}term.value=selected;void lookup()});
 async function rows(){
  if(cache)return cache;
  const items=[];for(let offset=0;;offset+=100){const r=await db.from('vocabulario').select('id,termino_en,traduccion_es,ejemplo_en,nivel,categoria').eq('publicado',true).order('id').range(offset,offset+99);if(r.error)throw r.error;items.push(...(r.data||[]));if((r.data||[]).length<100)break}
  cache=items;return items;
 }
 async function lookup(){
  const value=term.value.trim();if(!value)return;
  const ticket=++revision;status.textContent='Consultando el diccionario…';details.hidden=true;trans.value='';example.value='';meta.textContent='';
  try{
   const items=await rows();if(ticket!==revision)return;
   const match=items.find(x=>norm(x.termino_en)===norm(value));
   if(match){trans.value=match.traduccion_es||'';example.value=match.ejemplo_en||'';meta.textContent=[match.nivel,match.categoria].filter(Boolean).join(' · ');status.textContent='Entrada encontrada en Easy English.'}
   else{status.textContent='Esta expresión todavía no tiene traducción en el catálogo. Puedes introducir la tuya y guardarla.'}
   details.hidden=false;
  }catch(e){if(ticket===revision){status.textContent='No se pudo consultar el catálogo. Puedes añadir tu propia traducción.';details.hidden=false}}
 }
 form.addEventListener('submit',e=>{e.preventDefault();void lookup()});
 term.addEventListener('input',()=>{revision++;details.hidden=true;status.textContent='Pulsa Consultar para buscar la nueva expresión.'});
 save.addEventListener('click',async()=>{
  const en=term.value.trim(),es=trans.value.trim();if(!en||!es){status.textContent='Introduce la expresión y su traducción.';return}
  save.disabled=true;
  try{const {data,error}=await db.auth.getUser();if(error||!data?.user){status.textContent='Inicia sesión para guardar tus tarjetas.';return}
   const result=await db.from('vocabulario_personal').upsert({user_id:data.user.id,term_key:norm(en),en,es,example:example.value.trim(),article_slug:slug},{onConflict:'user_id,term_key',ignoreDuplicates:true});
   if(result.error)throw result.error;
   status.textContent='Tarjeta guardada o ya existente en tu vocabulario personal.';
  }catch(e){status.textContent='No se pudo guardar la tarjeta. Inténtalo de nuevo.'}finally{save.disabled=false}
 });
}};
})();
