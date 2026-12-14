(()=>{'use strict';
const A=window.EEAula,db=A.db,$=A.$;
let serial=0;
const result=(rows,a,b)=>{let correct=0,total=0;for(const r of rows){const x=Number(r[a]),y=Number(r[b]);if(Number.isFinite(x)&&y>0&&x>=0&&x<=y){correct+=x;total+=y}}return total?{pct:Math.round(correct*100/total),detail:correct+' de '+total+' preguntas correctas'}:null};
const metric=(name,value,detail,url)=>({name,value,detail,url});
async function load(){
 const id=A.user?.id;if(!id)return;const ticket=++serial;
 const root=$('cambridgeSkills');root.replaceChildren();A.note('cambridgeNext','Consultando tus resultados…');
 $('cambridgeReload').disabled=true;
 const jobs=await Promise.allSettled([
 db.from('diagnosticos_b2').select('desglose').eq('usuario_id',id).order('creado_en',{ascending:false}).limit(1),
 db.from('simulacros_b2').select('modalidad,aciertos,total').eq('usuario_id',id).order('creado_en',{ascending:false}).limit(10),
 db.from('listening_attempts').select('score,total_questions').eq('user_id',id).order('completed_at',{ascending:false}).limit(10),
 db.from('writing_borradores').select('id',{count:'exact',head:true}).eq('usuario_id',id),
 db.from('speaking_attempts').select('id',{count:'exact',head:true}).eq('user_id',id),
 db.from('progreso_curso').select('unidad_slug,estado').eq('usuario_id',id)
 ]);
 if(ticket!==serial||A.user?.id!==id)return;
 const ok=i=>jobs[i].status==='fulfilled'&&!jobs[i].value.error;
 const data=i=>ok(i)?jobs[i].value.data||[]:[];
 const count=i=>ok(i)?jobs[i].value.count:null;
 const diag=data(0)[0]?.desglose||{};
 const mock=data(1).filter(r=>r.modalidad==='use_of_english');
 const read=result(diag.reading?[diag.reading]:[],'aciertos','total');
 const use=result(mock,'aciertos','total')||result(diag.grammar?[diag.grammar]:[],'aciertos','total');
 const listen=result(data(2),'score','total_questions')||result(data(1).filter(r=>r.modalidad==='listening'),'aciertos','total');
 const skills=[
 metric('Reading',read?.pct,read?'Último diagnóstico: '+read.detail:'Sin resultado de lectura guardado.','/articulos.html'),
 metric('Use of English',use?.pct,use?(mock.length?'Hasta 10 minisimulacros: ':'Gramática del diagnóstico: ')+use.detail:'Sin resultado guardado.','/practicar.html'),
 metric('Writing',null,count(3)===null?'Datos no disponibles.':count(3)+' borradores guardados; sin evaluación comparable.','/writings.html#editor'),
 metric('Listening',listen?.pct,listen?'Hasta 10 prácticas: '+listen.detail:'Sin resultado de listening guardado.','/listening-lab.html'),
 metric('Speaking',null,count(4)===null?'Datos no disponibles.':count(4)+' prácticas guardadas; sin evaluación comparable.','/speaking-lab.html')
 ];
 const units=A.units.length,done=new Set(data(5).filter(x=>x.estado==='completada').map(x=>x.unidad_slug));
 A.note('cambridgeCourse',units&&ok(5)?'Curso B2: '+A.units.filter(u=>done.has(u.slug)).length+' de '+units+' unidades completadas.':'Progreso del curso no disponible.');
 for(const s of skills){
  const row=A.elt('div',undefined,'aula-task'),head=A.elt('div',undefined,'cambridge-skill-head');
  head.append(A.elt('strong',s.name),A.elt('span',s.value==null?'Sin puntuación':s.value+' %','aula-pill'));row.append(head);
  if(s.value!=null){const bar=A.elt('div',undefined,'aula-meter'),fill=A.elt('span');bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',s.name);bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');bar.setAttribute('aria-valuenow',String(s.value));fill.style.width=s.value+'%';bar.append(fill);row.append(bar)}
  const link=A.elt('a','Practicar →');link.href=s.url;row.append(A.elt('p',s.detail),link);root.append(row);
 }
 const scored=skills.filter(x=>x.value!=null).sort((a,b)=>a.value-b.value);
 A.note('cambridgeNext',(scored.length?'Prioridad según los resultados disponibles: '+scored[0].name+'. ':'Completa el diagnóstico y realiza prácticas para obtener recomendaciones. ')+(jobs.some((_,i)=>!ok(i))?'Algunos datos no pudieron consultarse.':'Writing y Speaking requieren evaluación propia; no se calcula una nota global ficticia.'));
 $('cambridgeReload').disabled=false;
}
window.addEventListener('ee-aula-ready',()=>void load());$('cambridgeReload').addEventListener('click',()=>void load());
if(db)db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){serial++;$('cambridgeSkills').replaceChildren();A.note('cambridgeCourse','');A.note('cambridgeNext','Inicia sesión para consultar tu progreso.')}});
})();
