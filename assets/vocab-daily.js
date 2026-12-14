/* Selección diaria estable por fecha local, sin modificar el historial de repaso. */
(function(root){
'use strict';
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
function dayNumber(day){return Math.floor(Date.parse(day+'T00:00:00Z')/86400000)}
function rotate(items,day,step=5){
 const sorted=[...items].sort((a,b)=>String(a.id).localeCompare(String(b.id),'en',{numeric:true}));
 if(!sorted.length)return sorted;
 const n=dayNumber(day);
 const offset=((n*Math.max(1,step))%sorted.length+sorted.length)%sorted.length;
 return sorted.slice(offset).concat(sorted.slice(0,offset));
}
function freshCards(items,seen,priority,day,limit,step){
 const ordered=rotate(items.filter(x=>x.level===priority),day,step).concat(rotate(items.filter(x=>x.level!==priority),day,step));
 return ordered.filter(x=>!seen.has(x.id)).slice(0,Math.max(0,limit));
}
function dailyCards(items,excluded,day,limit=5){
 const seen=new Set(excluded.map(normalize)),unique=[];
 for(const row of items){
  const key=normalize(row.en);
  if(!key||!normalize(row.es)||seen.has(key))continue;
  seen.add(key);unique.push(row);
 }
 return rotate(unique,day,limit).slice(0,limit);
}
const api={rotate,freshCards,dailyCards};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.eeVocabDaily=api;
})(typeof window!=='undefined'?window:null);
