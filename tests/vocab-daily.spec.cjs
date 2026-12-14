'use strict';
const {test,expect}=require('@playwright/test');
const {dailyCards,freshCards}=require('../assets/vocab-daily.js');
const rows=Array.from({length:57},(_,i)=>({id:i+1,en:'word '+i,es:'palabra '+i,level:i<20?'B2':'B1'}));
test('cinco tarjetas distintas por día y selección estable durante el día',()=>{
 const a=dailyCards(rows,[],'2026-12-14'),b=dailyCards(rows,[],'2026-12-15');
 expect(a).toEqual(dailyCards(rows,[],'2026-12-14'));
 expect(a).toHaveLength(5);expect(b).toHaveLength(5);
 expect(a.some(x=>b.some(y=>x.id===y.id))).toBe(false);
});
test('excluye palabras personales y respeta el nivel prioritario y las vistas',()=>{
 const first=dailyCards(rows,['word 0'],'2026-12-14',57);
 expect(first).toHaveLength(56);expect(first.some(x=>x.en==='word 0')).toBe(false);
 const fresh=freshCards(rows,new Set([1,2]),'B2','2026-12-14',10,10);
 expect(fresh).toHaveLength(10);expect(fresh.every(x=>x.level==='B2'&&x.id!==1&&x.id!==2)).toBe(true);
});
