/* Plan diario adaptativo. Las marcas siguen usando las claves existentes de Supabase. */
(function(){
'use strict';
function buildSession({next,priority='grammar',budget=40,due=null,errors=null,vocab=null,urgent=null,done=[],weekday=0}){
 const finished=new Set(done);
 const tasks=[
 {key:'unidad',label:next?'Unidad '+next.orden+' · '+next.titulo:'Repasar unidades del curso',url:next?'/curso.html#unidad-'+String(next.orden).padStart(2,'0'):'/curso.html',minutes:15,reason:next?'Continúa desde tu progreso real del curso.':'Consolida los contenidos del temario.'},
 {key:'repaso',label:urgent?'Repaso urgente · '+urgent.label:'Repasar errores',url:urgent?'#repaso-prioritario':due>0?'/practicar.html?repaso=fallos#cuaderno-fallos':'#review',minutes:10,reason:urgent?urgent.total+' fallos pendientes. Prioriza este tema.':due>0?due+' errores de examen listos para revisar.':errors>0?'Consulta tus errores pendientes.':'Consulta tu cuaderno de errores.'},
 {key:'vocabulario',label:'Repasar vocabulario',url:'/mi-vocabulario.html',minutes:5,reason:vocab>0?vocab+' tarjetas con repaso vencido.':'Aprende o consolida palabras en tus tarjetas.'},
 {key:'reading',label:'Practicar Reading',url:'/articulos.html',minutes:15,reason:'Lee una lección e identifica las ideas principales.'},
 {key:'writing',label:'Practicar Writing',url:'/writings.html#editor',minutes:15,reason:'Redacta o revisa un texto en inglés.'},
 {key:'listening',label:'Practicar Listening',url:'/listening-lab.html',minutes:10,reason:'Escucha un ejercicio y comprueba tu comprensión.'},
 {key:'speaking',label:'Practicar Speaking',url:'/speaking-lab.html',minutes:10,reason:'Graba y escucha una respuesta en voz alta.'}
 ];
 const map=new Map(tasks.map(t=>[t.key,t]));
 const focus=priority==='grammar'?'unidad':priority==='vocabulary'?'vocabulario':priority;
 const rotation=['reading','writing','listening','speaking'];
 const rotated=rotation.slice(weekday%4).concat(rotation.slice(0,weekday%4));
 const order=[...(urgent||due>0||errors>0?['repaso']:[]),...(vocab>0?['vocabulario']:[]),focus,'unidad','vocabulario',...rotated,...(errors===null?['repaso']:[])];
 const selected=[],seen=new Set();
 let used=0;
 // No ocultar tareas ya marcadas aunque el alumno cambie la duración de hoy.
 for(const key of finished){
  if(!map.has(key)||seen.has(key))continue;
  const task={...map.get(key),done:true};selected.push(task);seen.add(key);used+=task.minutes;
 }
 for(const key of order){
  if(!map.has(key)||seen.has(key)||budget-used<5)continue;
  const task={...map.get(key),done:false};
  task.minutes=Math.min(task.minutes,budget-used);
  if(key===focus)task.reason+=' Prioridad de tu plan o diagnóstico.';
  selected.push(task);seen.add(key);used+=task.minutes;
 }
 return {tasks:selected,minutes:used,budget,remaining:Math.max(0,budget-used)};
}
if(typeof module!=='undefined'&&module.exports){module.exports={buildSession};return}
const A=window.EEAula,db=A.db,$=A.$;
const selector=$('todayMinutes'),refreshButton=$('todayRefresh'),start=$('todayStart');
let busy=false,loaded=false,loading=false,day='',revision=0,counts={due:null,errors:null,vocab:null,urgent:null};
let knownUser=null;
const owner=()=>A.user?.id;
const current=(ticket,id)=>ticket===revision&&owner()===id;
function render(){
 const today=new Date();
 $('todayDate').textContent=today.toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'});
 if(!loaded||!owner()){
  selector.disabled=true;refreshButton.disabled=loading||!owner();start.hidden=true;
  $('todayTasks').replaceChildren();A.note('todayProgress',loading?'Cargando tus tareas…':'No se ha cargado la sesión.');
  $('todayBar').style.width='0%';$('todayMeter').setAttribute('aria-valuenow','0');
  return;
 }
 const rest=Array.isArray(A.plan?.dias_semana)&&!A.plan.dias_semana.includes(today.getDay());
 const budget=selector.value==='plan'?(rest?10:Number(A.plan?.minutos_dia)||40):Number(selector.value);
 const focus=A.focus();
 const plan=buildSession({next:A.nextUnit(),priority:focus,budget,due:counts.due,errors:counts.errors,vocab:counts.vocab,urgent:counts.urgent,done:[...A.doneToday],weekday:today.getDay()});
 const completed=plan.tasks.filter(t=>t.done).length,pct=plan.tasks.length?Math.round(100*completed/plan.tasks.length):0;
 $('todayTime').textContent=plan.minutes+' min';
 $('todayErrors').textContent=counts.errors===null?'—':String(counts.errors);
 $('todayVocab').textContent=counts.vocab===null?'—':String(counts.vocab);
 const source=A.plan?.prioridad&&A.plan.prioridad!=='auto'?'Tu plan':A.diagnostic?'Tu diagnóstico':'Ruta recomendada';
 let note=rest?'Hoy es descanso según tu plan. Si quieres, puedes hacer una sesión voluntaria. ':'';
 note+=source+': '+(A.topic[focus]||'Grammar')+'.';
 if(counts.urgent)note+=' Repaso urgente: '+counts.urgent.label+'.';
 if(counts.due>0)note+=' Prioridad: '+counts.due+' errores de examen con repaso vencido.';
 if(counts.vocab>0)note+=' Hay '+counts.vocab+' tarjetas listas para repasar.';
 if(plan.minutes>budget)note+=' Se conservan las tareas que ya has completado.';
 if(plan.remaining>=5)note+=' Puedes usar los '+plan.remaining+' minutos restantes para profundizar.';
 A.note('todayFocus',note);
 const root=$('todayTasks');root.replaceChildren();
 plan.tasks.forEach(task=>{
  const row=A.elt('div',undefined,'aula-task'+(task.done?' is-done':'')),check=A.elt('input');
  check.type='checkbox';check.checked=task.done;check.disabled=busy||loading;check.setAttribute('aria-label','Marcar como completada: '+task.label);
  check.onchange=()=>save(task.key);
  const info=A.elt('div',undefined,'aula-task-main');
  info.append(A.elt('strong',task.label),A.elt('small',task.minutes+' min orientativos · '+task.reason));
  const link=A.elt('a',task.done?'Volver →':'Abrir →');link.href=task.url;
  link.setAttribute('aria-label','Abrir '+task.label);
  row.append(check,info,link);root.append(row);
 });
 $('todayBar').style.width=pct+'%';$('todayMeter').setAttribute('aria-valuenow',String(pct));
 A.note('todayProgress',completed+' de '+plan.tasks.length+' tareas completadas · '+pct+' %'+(pct===100?' · ¡Sesión completada!':''));
 const next=plan.tasks.find(t=>!t.done);
 start.hidden=!next;start.href=next?next.url:'#today';start.textContent=completed?'Continuar mi sesión →':'Empezar mi sesión →';
 selector.disabled=busy||loading;refreshButton.disabled=busy||loading;
}
A.reloadToday=render;
async function count(query){
 const {count,error}=await query;
 if(error||typeof count!=='number')return null;
 return count;
}
async function load(refreshCourse=false){
 if(loading||busy||!owner())return;
 const id=owner(),ticket=++revision,target=A.dateLocal(),now=new Date().toISOString();
 if(knownUser!==id||day!==target){A.doneToday=new Set();selector.value='plan';loaded=false;counts={due:null,errors:null,vocab:null,urgent:null}}
 knownUser=id;day=target;loading=true;render();
 try{
  const jobs=[
   db.from('sesiones_estudio_b2').select('tarea').eq('usuario_id',id).eq('dia',target),
   count(db.from('preguntas_falladas').select('pregunta_id',{count:'exact',head:true}).eq('usuario_id',id).eq('dominada',false).lte('proximo_repaso',now)),
   count(db.from('preguntas_falladas').select('pregunta_id',{count:'exact',head:true}).eq('usuario_id',id).eq('dominada',false)),
   count(db.from('actividad_fallos').select('pregunta_id',{count:'exact',head:true}).eq('usuario_id',id).eq('dominada',false)),
   Promise.all([count(db.from('vocabulario_progreso').select('item_id',{count:'exact',head:true}).eq('user_id',id).lte('next_review_at',now)),count(db.from('vocabulario_personal').select('term_key',{count:'exact',head:true}).eq('user_id',id).lte('next_review_at',now))]).then(([a,b])=>a===null||b===null?null:a+b),
   refreshCourse?db.from('progreso_curso').select('unidad_slug,estado').eq('usuario_id',id):Promise.resolve(null),
   window.eeReviewPriority?.load(id).catch(()=>null)||Promise.resolve(null)
  ];
  const [session,due,classic,activities,vocab,progress,priority]=await Promise.all(jobs);
  if(!current(ticket,id))return;
  if(session.error)throw session.error;
  A.doneToday=new Set((session.data||[]).map(r=>r.tarea));
  counts={due,errors:classic===null||activities===null?null:classic+activities,vocab,urgent:priority?.rows.find(r=>r.priority==='urgent')||null};
  if(progress&&!progress.error)A.progress=progress.data||[];
  loaded=true;
  A.note('todayMessage',[due,classic,activities,vocab].includes(null)||progress?.error?'Algunos datos no están disponibles. Las recomendaciones son parciales.':'Sesión actualizada. Tus marcas se guardan en tu cuenta.');
 }catch(e){if(current(ticket,id)){loaded=false;A.note('todayMessage','No se pudo cargar la sesión. Pulsa Actualizar sesión para reintentar.')}}
 finally{if(current(ticket,id)){loading=false;render()}}
}
async function save(key){
 if(busy||loading||!loaded||!A.check())return;
 if(day!==A.dateLocal()){void load(true);return}
 const id=owner(),ticket=revision,target=day,was=A.doneToday.has(key);
 busy=true;render();
 try{
  const q=db.from('sesiones_estudio_b2');
  const result=was?await q.delete().eq('usuario_id',id).eq('dia',target).eq('tarea',key):await q.upsert({usuario_id:id,dia:target,tarea:key},{onConflict:'usuario_id,dia,tarea',ignoreDuplicates:true});
  if(!current(ticket,id))return;
  if(result.error)throw result.error;
  if(was)A.doneToday.delete(key);else A.doneToday.add(key);
  A.note('todayMessage','Tu progreso de hoy se ha guardado.');
 }catch(e){if(current(ticket,id))A.note('todayMessage','No se pudo guardar la tarea. Inténtalo de nuevo.')}
 finally{if(current(ticket,id)){busy=false;render()}}
}
selector.addEventListener('change',render);
refreshButton.addEventListener('click',()=>load(true));
window.addEventListener('ee-aula-ready',()=>load());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&A.ready&&owner())void load(true)});
if(db)db.auth.onAuthStateChange(event=>{
 if(event==='SIGNED_OUT'){
  revision++;loaded=false;loading=false;busy=false;knownUser=null;A.doneToday=new Set();counts={due:null,errors:null,vocab:null,urgent:null};A.user=null;
  ['todayTime','todayErrors','todayVocab'].forEach(id=>A.note(id,'—'));A.note('todayFocus','Inicia sesión para consultar tu plan.');A.note('todayMessage','');render();
 }
});
})();
