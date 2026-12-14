(()=>{'use strict';
function speak(text,locale,status){
 const value=String(text||'').trim().slice(0,700);
 if(!value)return;
 if(!('speechSynthesis'in window)||!('SpeechSynthesisUtterance'in window)){status.textContent='La síntesis de voz no está disponible en este navegador.';return}
 const synth=window.speechSynthesis,voice=synth.getVoices().find(v=>v.lang.replace('_','-').toLowerCase()===locale.toLowerCase());
 if(!voice){status.textContent='No hay una voz '+(locale==='en-GB'?'británica':'americana')+' disponible. Comprueba las voces de tu dispositivo o vuelve a intentarlo.';return}
 synth.cancel();const u=new SpeechSynthesisUtterance(value);u.lang=locale;u.voice=voice;u.rate=0.9;
 u.onstart=()=>{status.textContent='Reproduciendo '+(locale==='en-GB'?'inglés británico':'inglés americano')+'…'};
 u.onend=()=>{status.textContent='Audio terminado.'};u.onerror=()=>{status.textContent='No se pudo reproducir la voz.'};synth.speak(u);
}
function controls(word,example){
 const wrap=document.createElement('div');wrap.className='ee-pronunciation';
 const status=document.createElement('p');status.setAttribute('role','status');status.className='ee-pronunciation-status';
 const add=(label,fn,lang)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',()=>speak(fn(),lang,status));wrap.append(b)};
 add('🔊 Británico',word,'en-GB');add('🔊 Americano',word,'en-US');
 if(example){add('Ejemplo UK',example,'en-GB');add('Ejemplo US',example,'en-US')}
 wrap.append(status);return wrap;
}
window.eePronunciation={controls};
if('speechSynthesis'in window){window.speechSynthesis.getVoices();window.addEventListener('pagehide',()=>window.speechSynthesis.cancel())}
})();
