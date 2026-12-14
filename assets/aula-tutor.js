(()=>{'use strict';
const A=window.EEAula,$=A.$,form=$('tutorForm'),button=$('tutorSend');let revision=0;
form.addEventListener('submit',async e=>{
 e.preventDefault();if(!A.check()||!$('tutorConsent').checked)return;
 const question=$('tutorQuestion').value.trim();if(question.length<4){A.note('tutorStatus','Escribe una pregunta.');return}
 const id=A.user.id,ticket=++revision;button.disabled=true;$('tutorAnswer').replaceChildren();A.note('tutorStatus','Consultando los materiales y preparando una explicación…');
 try{
  const answer=await window.eeAI.run(A.db,'tutor',{question,consent:true});
  if(ticket!==revision||A.user?.id!==id)return;
  if(!answer?.respuesta)throw Error('No se recibió una explicación.');
  const box=$('tutorAnswer'),p=A.elt('p',answer.respuesta);p.style.whiteSpace='pre-wrap';box.append(p);
  const sources=Array.isArray(answer.sources)?answer.sources:[];
  if(sources.length){box.append(A.elt('h3','Lecciones consultadas'));const list=A.elt('ul');for(const s of sources){if(!s.slug||!s.title)continue;const li=A.elt('li'),link=A.elt('a',s.title);link.href='/leer.html?slug='+encodeURIComponent(s.slug);li.append(link);list.append(li)}box.append(list)}
  else box.append(A.elt('p','Explicación general de IA; no se ha citado ninguna lección concreta.','aula-tiny'));
  A.note('tutorStatus','Respuesta orientativa. Comprueba las explicaciones con tus materiales.');
 }catch(err){if(ticket===revision)A.note('tutorStatus',err.message||'No se pudo consultar el profesor.')}
 finally{if(ticket===revision)button.disabled=false}
});
if(A.db)A.db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){revision++;$('tutorAnswer').replaceChildren();$('tutorQuestion').value='';$('tutorConsent').checked=false;A.note('tutorStatus','Inicia sesión para usar el profesor.');button.disabled=true}});
})();
