global.window=global;require('../js/data.js');require('../js/tank.js');require('../js/proc.js');const A=window.AQ;
let bad=0,tot=0;const t0=Date.now();
for(const k of A.procKeys){for(const seed of [1,2,3]){let g;try{g=A.buildProc(k,seed);}catch(e){console.log('THROW',k,e.message);bad++;continue;}
 const n=g.p.length/3;let err='';if(!n||!g.i.length)err='empty';
 for(const v of g.p)if(!isFinite(v)){err='NaN';break;}
 for(const v of g.c)if(!isFinite(v)){err='colNaN';break;}
 for(const v of g.i)if(!(v>=0&&v<n)){err='badIdx '+v+'/'+n;break;}
 let hi=-1e9,lo=1e9;for(let i=1;i<g.p.length;i+=3){hi=Math.max(hi,g.p[i]);lo=Math.min(lo,g.p[i]);}
 if(seed===1)console.log(k.padEnd(11),(n+'v').padEnd(7),'tris',g.i.length/3|0,'y',lo.toFixed(1),hi.toFixed(1),'declared',A.PROC[k].h);
 if(err){console.log('FAIL',k,seed,err);bad++;}tot++;}}
const miss=[];for(const h of Object.values(A.HABITATS))for(const [d] of h.decor){const k=d.slice(2);if(!A.PROC[k])miss.push(k);}
console.log(tot,'builds',bad,'bad; missing habitat keys:',[...new Set(miss)],(Date.now()-t0)+'ms');
