global.window=global;require('../js/data.js');require('../js/tank.js');require('../js/sim.js');const A=window.AQ;
const T=new A.Tank(process.argv[2]||process.argv[2]||"panoramic",0,0,0,{}),sim=new A.Sim(T),cap=A.capLen(1e9,T);
sim.obstacles.push({x:T.A*.3,y:8,z:0,r:9},{x:-T.A*.35,y:6,z:T.B*.2,r:7});
const SPEC=[['guppy',8,'school'],['tuna',6,'school'],['clownfish',3,'school'],['angelfish',2,'solo'],['reefShark',1,'solo'],['stingray',1,'solo'],['koi',3,'school'],['jellyfish',2,'solo'],['reefCrab',2,'solo'],['turboSnail',1,'solo'],['duck',1,'solo'],['giantClam',1,'solo'],['dolphin',1,'solo'],['morayEel',1,'solo']];
let gid=0;for(const [id,n,soc] of SPEC){const pf=A.fishProfile(id),len=Math.min(pf.len,cap),g=soc==='school'?id+'#'+(gid++):null;for(let i=0;i<n;i++)sim.add({key:id,prof:pf,len,group:g,social:soc});}
const f=v=>v.map(x=>x.toFixed(2)).join(',');
const w=new Map();sim.agents.forEach(a=>w.set(a,{yaw:0,x:a.x,y:a.y,z:a.z}));let shown=0;
for(let i=0;i<60*40;i++){const prev=sim.agents.map(a=>a.yaw);sim.step(1/60);
 sim.agents.forEach((a,k)=>{let d=a.yaw-prev[k];while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;const ww=w.get(a);ww.yaw+=Math.abs(d);
  if(i%(60*8)===479){ if(ww.yaw>4*Math.PI&&Math.hypot(a.x-ww.x,a.y-ww.y,a.z-ww.z)<3*a.len&&a.kind==='swimmer'&&shown<6){shown++;
   console.log(`t=${(i/60).toFixed(0)} ${a.key} L=${a.len} pos=${f([a.x,a.y,a.z])} goal=${f([a.goal.x,a.goal.y,a.goal.z])} yaw=${a.yaw.toFixed(2)} pitch=${a.pitch.toFixed(2)} spd=${a.speed.toFixed(1)} state=${a.state}`);
   console.log('   dbg g',f(a.dbg.g),'av',f(a.dbg.av),'sep',f(a.dbg.sep),'n',a.dbg.n,'D',f(a.dbg.D),'boost',a.dbg.boost.toFixed(2),'flee',a.dbg.flee.toFixed(2),'wall',T.wall(a.x,a.z,a.y).d.toFixed(1));}
   ww.yaw=0;ww.x=a.x;ww.y=a.y;ww.z=a.z;}});}
