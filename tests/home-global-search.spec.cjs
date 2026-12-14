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

test('El buscador es el primer bloque de Inicio y sus ejemplos funcionan en móvil',async({page})=>{
 await page.setViewportSize({width:375,height:812});
 await page.route('**/rest/v1/**',route=>route.fulfill({status:200,json:[],headers:{'access-control-allow-origin':'*'}}));
 await page.goto('/index.html');
 await expect(page.locator('main > section').first()).toHaveAttribute('id','buscador');
 await expect(page.getByRole('heading',{level:1})).toHaveText('¿Qué quieres aprender hoy?');
 const input=page.getByRole('searchbox',{name:'Palabra o expresión'});
 await expect(input).toBeVisible();
 await page.getByRole('button',{name:'Essay',exact:true}).click();
 await expect(input).toHaveValue('essay');
 await expect(page.locator('#homeVocabResults')).toContainText('Writing B2');
 await input.fill('Speaking');
 await page.getByRole('button',{name:'Buscar',exact:true}).click();
 await expect(page.locator('#homeVocabResults')).toContainText('Speaking Lab');
 await expect(page).toHaveURL(/\/index\.html$/);
 for(const width of [320,375,768,1280]){
  await page.setViewportSize({width,height:812});
  const fits=await page.locator('#buscador').evaluate(el=>el.scrollWidth<=el.clientWidth+1);
  expect(fits).toBe(true);
 }
});
