'use strict';
const {test,expect}=require('@playwright/test');
const {buildSession}=require('../assets/aula-sesion.js');
const unit={slug:'test',orden:3,titulo:'Present perfect'};
test('Sesión exprés prioriza errores reales sin exceder el presupuesto',()=>{
 const p=buildSession({next:unit,budget:10,due:4,errors:7,vocab:2});
 expect(p.tasks.map(t=>t.key)).toEqual(['repaso']);
 expect(p.minutes).toBe(10);
});
test('Sin fallos, prioriza vocabulario y destreza del plan',()=>{
 const p=buildSession({next:unit,budget:30,priority:'writing',due:0,errors:0,vocab:3});
 expect(p.tasks.map(t=>t.key)).toEqual(['vocabulario','writing','unidad']);
 expect(p.tasks[2].url).toBe('/curso.html#unidad-03');
 expect(p.minutes).toBe(30);
});
test('Conserva las tareas completadas y no inventa errores',()=>{
 const p=buildSession({next:unit,budget:10,done:['unidad','writing'],due:0,errors:0,vocab:0});
 expect(p.tasks.every(t=>t.done)).toBe(true);
 expect(p.tasks.map(t=>t.key)).toEqual(['unidad','writing']);
 expect(p.minutes).toBe(30);
});
test('La portada mantiene el acceso directo a la sesión de hoy',async({page})=>{
 await page.goto('/index.html');
 await expect(page.locator('#continueUnitLink')).toHaveAttribute('href','/aula-b2.html#today');
});
