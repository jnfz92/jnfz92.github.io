const {test,expect}=require('@playwright/test');
const {sourceSlug,externalEvidence,rank}=require('../assets/review-priority.js');
const slug='second-conditional-guia-ejemplos-ejercicios';
const note=(day,f,h)=>({contenido:'Sesión ChatGPT B2 · '+day+'\nEVIDENCIA POR TEMA · v1\nsecond-conditional|'+f+'|'+h+'|'+slug+'|Second Conditional\nFIN EVIDENCIA POR TEMA'});
test('combina errores reales y no marca un tema dominado por un acierto',()=>{
 const notes=[note('2026-12-14',2,0),note('2026-12-15',0,1)];
 expect(rank([{slug,veces_fallada:1,dominada:false}],notes,[{slug,titulo:'Second Conditional'}])[0]).toMatchObject({total:3,priority:'urgent'});
 expect(externalEvidence(notes)).toHaveLength(1);
 expect(externalEvidence(notes.concat(note('2026-12-16',0,1)))).toHaveLength(0);
});
test('reconoce las dos rutas y descarta otras webs y preguntas dominadas',()=>{
 expect(sourceSlug('/post/'+slug+'.html')).toBe(slug);
 expect(sourceSlug('/leer.html?slug='+slug)).toBe(slug);
 expect(sourceSlug('https://example.com/leer.html?slug='+slug)).toBeNull();
 expect(rank([{slug,veces_fallada:5,dominada:true}],[],[{slug,titulo:'Second Conditional'}])).toEqual([]);
});
