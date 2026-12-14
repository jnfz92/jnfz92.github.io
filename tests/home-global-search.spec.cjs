'use strict';
const {test,expect}=require('@playwright/test');
test('Buscador global encuentra texto de una lección y filtra por tipo',async({page})=>{
 await page.route('**/rest/v1/**',async route=>{
 const path=new URL(route.request().url()).pathname.split('/').pop();
 const data={
 vocabulario:[{id:1,termino_en:'pick up',traduccion_es:'recoger',categoria:'Phrasal verb'}],
 articulos_catalogo:[{slug:'lesson',titulo:'Travel lesson',descripcion:'Vocabulary'}],
 articulos:[{id:1,slug:'lesson',titulo:'Travel lesson',html:'<main><p>We pick up our luggage at the airport.</p><script>doNotIndexThis()</script></main>'}],
 movie_subtitle_phrases:[{id:1,movie_slug:'test-movie',movie_title:'Test movie',phrase:'Pick up the bag',timecode:'00:01:00'}]
 };
 return route.fulfill({status:200,json:data[path]||[],headers:{'access-control-allow-origin':'*','content-range':path==='movie_subtitle_phrases'?'0-0/1':'0-0/*'}});
 });
 await page.goto('/index.html');
 const input=page.getByRole('searchbox',{name:'Palabra o expresión'});
 await input.fill('pick up');
 const list=page.locator('#homeVocabResults');
 await expect(list).toContainText('recoger');
 await expect(list).toContainText('We pick up our luggage');
 await expect(list.getByRole('link',{name:'Travel lesson'})).toHaveAttribute('href','/leer.html?slug=lesson');
 await page.locator('#homeSearchType').selectOption('article');
 await expect(list).toContainText('Travel lesson');
 await expect(list).not.toContainText('recoger');
 await input.fill('doNotIndexThis');
 await expect(list.locator('li')).toHaveCount(0);
});
