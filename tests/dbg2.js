global.window=global;require('../js/data.js');require('../js/tank.js');require('../js/sim.js');const A=window.AQ;
const T=new A.Tank('nano',0,0,0,{}),sim=new A.Sim(T);
const f=v=>v.map(x=>x.toFixed(2)).join(',');
const SPEC=[['guppy',8,'school'],['tuna',6,'school'],['clownfish',3,'school'],['angelfish',2,'solo'],['reefShark',1,'solo'],['stingray',1,'solo'],['koi',3,'school'],['dolphin',1,'solo']];
let gid=0;const fr=.15;for(const [id,n,soc] of SPEC){const pf=A.fishProfile(id),len=A.capLen(pf.len,T),g=soc==='school'?id+'#'+(gid++):null;for(let i=0;i<Math.max(1,Math.round(n*fr));i++)sim.add({key:id,prof:pf,len,group:g,social:soc});}
for(let i=0;i<60*24;i++){sim.step(1/60);}
for(let k=0;k<12;k++){for(let i=0;i<30;i++)sim.step(1/60);const a=sim.agents.find(x=>(x.pin||0)>5&&x.kind==='swimmer');if(!a)continue;
 console.log(`${a.key} pos=${f([a.x,a.y,a.z])} yaw=${a.yaw.toFixed(2)} pend=${a.pendDyaw.toFixed(2)} spd=${a.speed.toFixed(1)} pin=${a.pin.toFixed(1)} D=${f(a.dbg.D)} g=${f(a.dbg.g)} av=${f(a.dbg.av)} sep=${f(a.dbg.sep)}`);}
