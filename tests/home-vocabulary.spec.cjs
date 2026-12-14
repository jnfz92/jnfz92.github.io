'use strict';
const {test,expect}=require('@playwright/test');
test('Inicio busca vocabulario público en inglés y español sin distinguir tildes',async({page})=>{
 await page.route('**/rest/v1/vocabulario?**',route=>route.fulfill({status:200,json:[
 {id:1,termino_en:'get up',traduccion_es:'levantarse',categoria:'Phrasal verb',ejemplo_en:'I get up early.',nivel:'B1',articulo_slug:'get-phrasal-verbs'},
 {id:2,termino_en:'airport',traduccion_es:'aeródromo',categoria:'Travel',ejemplo_en:'At the airport.',nivel:'B2'}
 ],headers:{'access-control-allow-origin':'*'}}));
 await page.goto('/index.html');
 await page.locator('#homeSearchType').selectOption('word');
 const input=page.getByRole('searchbox',{name:'Palabra o expresión'});
 await input.fill('GET UP');
 const list=page.locator('#homeVocabResults');
 await expect(list).toContainText('levantarse');
 await expect(list).toContainText('I get up early.');
 await expect(list.getByRole('link',{name:'get up',exact:true})).toHaveAttribute('href','/leer.html?slug=get-phrasal-verbs');
 await input.fill('aerodromo');
 await expect(list).toContainText('airport');
 await expect(list).not.toContainText('get up');
 await input.fill('zzzzzzz');
 await expect(list.locator('li')).toHaveCount(0);
 await input.clear();
 await expect(list.locator('li')).toHaveCount(0);
});
