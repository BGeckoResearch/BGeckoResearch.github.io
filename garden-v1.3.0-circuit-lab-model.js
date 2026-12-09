((root,f)=>{const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else root.CircuitLabModel=api;})(globalThis,()=>{
'use strict';
const baseTypes=new Set(['resistor','capacitor','inductor','source','opamp']);
const drawingTypes=new Set(['gnd','net','junction','port','note']);
function graph(c,d){
 c.valid(d);
 const ground='@ground',parent=new Map([[ground,ground]]),names=new Map(),parts=[],wired=new Set();
 const find=k=>{let x=k;while(parent.get(x)!==x)x=parent.get(x);while(k!==x){const t=parent.get(k);parent.set(k,x);k=t;}return x;};
 const join=(a,b)=>{const x=find(a),y=find(b);if(x!==y)parent.set(y,x);};
 const key=(s,id,i)=>s.id+'/'+id+'/'+i;
 for(const s of d.sheets){
  for(const p of s.parts){
   const pins=c.sym[p.type].pins.map((_,i)=>key(s,p.id,i));
   for(const k of pins)parent.set(k,k);
   parts.push({p,s,pins,key:s.id+'/'+p.id});
   if(p.type==='gnd')join(ground,pins[0]);
   if(p.type==='net'&&p.ref.trim()){
    const label=p.ref.trim();
    if(names.has(label))join(names.get(label),pins[0]);else names.set(label,pins[0]);
   }
  }
  for(const w of s.wires){const a=key(s,w.a.id,w.a.i),b=key(s,w.b.id,w.b.i);join(a,b);wired.add(a);wired.add(b);}
 }
 return {parts,ground:find(ground),find,names,wired};
}
function acOptions(c,d){
 const g=graph(c,d);
 const sources=g.parts.filter(o=>o.p.type==='source').map(o=>({key:o.key,label:o.s.name+' / '+o.p.ref}));
 const nodes=[{key:'g',label:'GND'},...[...g.names.keys()].map(n=>({key:'n:'+n,label:n}))];
 return {sources,nodes};
}
function lu(A){
 const n=A.length,perm=A.map((_,i)=>i),scales=A.map(r=>Math.max(...r.map(Math.abs)));
 for(let i=0;i<n;i++){
  let pivot=i,score=0;
  for(let j=i;j<n;j++){
   const q=scales[j]?Math.abs(A[j][i])/scales[j]:0;
   if(q>score){score=q;pivot=j;}
  }
  if(score<1e-14)throw Error('The small-signal circuit has a floating node or no unique solution.');
  [perm[pivot],perm[i]]=[perm[i],perm[pivot]];
  [A[pivot],A[i]]=[A[i],A[pivot]];
  [scales[pivot],scales[i]]=[scales[i],scales[pivot]];
  for(let j=i+1;j<n;j++){
   A[j][i]/=A[i][i];const q=A[j][i];
   if(q)for(let k=i+1;k<n;k++)A[j][k]-=q*A[i][k];
  }
 }
 return rhs=>{
  const x=perm.map(i=>rhs[i]);
  for(let i=0;i<n;i++)for(let j=0;j<i;j++)x[i]-=A[i][j]*x[j];
  for(let i=n-1;i>=0;i--){for(let j=i+1;j<n;j++)x[i]-=A[i][j]*x[j];x[i]/=A[i][i];}
  return x;
 };
}
function ac(c,model,d,o){
 const {drive,plus,minus,f0,f1,gbw,noise=false,delta=0}=o;
 if(!Number.isFinite(f0)||!Number.isFinite(f1)||!Number.isFinite(gbw)||f0<1e-3||f1<=f0||f1>1e10||gbw<1||gbw>1e10)throw Error('Use positive frequencies from 0.001 Hz to 10 GHz, with the upper limit above the lower limit.');
 const g=graph(c,d),bad=g.parts.filter(({p})=>!baseTypes.has(p.type)&&!drawingTypes.has(p.type));
 if(bad.length)throw Error('No small-signal model for '+bad.slice(0,6).map(x=>x.p.ref+' ('+c.sym[x.p.type].name+')').join(', ')+'.');
 if(!g.parts.some(o=>o.p.type==='gnd'))throw Error('Add a ground reference before sweeping.');
 const parts=g.parts.filter(x=>baseTypes.has(x.p.type));
 const unwired=parts.flatMap(({p,pins})=>pins.flatMap((k,i)=>g.wired.has(k)?[]:[p.ref+' pin '+(i+1)]));
 if(unwired.length)throw Error('Unwired terminal: '+unwired.slice(0,6).join(', ')+'.');
 const internal=[...new Set(parts.flatMap(o=>o.pins.map(g.find)))].filter(k=>k!==g.ground);
 const ids=new Map(internal.map((k,i)=>[k,i]));
 const branches=parts.filter(x=>x.p.type==='source'||x.p.type==='opamp');
 const n=internal.length+branches.length;
 if(!n||n>78||parts.length>100)throw Error('AC preview supports up to 78 node and source unknowns and 100 modeled parts.');
 const exc=branches.findIndex(x=>x.key===drive&&x.p.type==='source');
 if(exc<0)throw Error('Choose a voltage source to excite.');
 function getProbe(k){
  if(k==='g')return undefined;
  if(typeof k!=='string'||!k.startsWith('n:')||!g.names.has(k.slice(2)))throw Error('Choose named nets for the output probe.');
  const net=g.find(g.names.get(k.slice(2)));
  if(net===g.ground)return undefined;
  if(!ids.has(net))throw Error(k.slice(2)+' is not connected to a modeled component.');
  return ids.get(net);
 }
 const pp=getProbe(plus),pm=getProbe(minus);
 if(pp===pm)throw Error('The two probe labels resolve to the same electrical node.');
 const components=parts.map(x=>({...x,nn:x.pins.map(k=>ids.get(g.find(k))),value:x.p.type==='opamp'?0:model.readValue(x.p,delta),branch:internal.length+branches.indexOf(x)}));
 const response=[];
 for(let p=0;p<=80;p++){
  const f=f0*Math.pow(f1/f0,p/80),w=2*Math.PI*f,A=Array.from({length:2*n},()=>new Float64Array(2*n));
  const stamp=(r,k,re,im=0)=>{if(r===undefined||k===undefined)return;A[r][k]+=re;A[r+n][k+n]+=re;A[r][k+n]-=im;A[r+n][k]+=im;};
  const conductance=(a,b,re,im=0)=>{stamp(a,a,re,im);stamp(b,b,re,im);stamp(a,b,-re,-im);stamp(b,a,-re,-im);};
  const resistors=[];
  for(const x of components){
   const [a,b,out]=x.nn,k=x.branch;
   if(x.p.type==='resistor'){conductance(a,b,1/x.value);resistors.push(x);}
   else if(x.p.type==='capacitor')conductance(a,b,0,w*x.value);
   else if(x.p.type==='inductor')conductance(a,b,0,-1/(w*x.value));
   else if(x.p.type==='source'){stamp(a,k,1);stamp(b,k,-1);stamp(k,a,1);stamp(k,b,-1);}
   else if(x.p.type==='opamp'){
    // One-pole VCVS: A(s)=A0/(1+s*A0/(2*pi*GBW)), with A0=100000.
    stamp(out,k,1);stamp(k,out,1e-5,f/gbw);stamp(k,a,-1);stamp(k,b,1);
   }
  }
  const solve=lu(A), excite=new Float64Array(2*n);excite[internal.length+exc]=1;
  const read=(x,shift)=> (pp===undefined?0:x[pp+shift])-(pm===undefined?0:x[pm+shift]);
  const x=solve(excite),re=read(x,0),im=read(x,n),mag=Math.hypot(re,im);
  if(!Number.isFinite(mag))throw Error('Non-finite AC response: check the modeled network.');
  let density=null;
  if(noise){
   let psd=0;
   for(const {nn:[a,b],value} of resistors){
    const input=new Float64Array(2*n);if(a!==undefined)input[a]+=1;if(b!==undefined)input[b]-=1;
    const y=solve(input),ti=read(y,0),tq=read(y,n);
    psd+=(ti*ti+tq*tq)*4*1.380649e-23*300/value;
   }
   density=Math.sqrt(psd);
  }
  response.push({f,mag,db:20*Math.log10(Math.max(1e-15,mag)),phase:Math.atan2(im,re)*180/Math.PI,noise:density});
 }
 return response;
}
function fingerprint(d){
 return JSON.stringify(d.sheets.map(s=>({
  id:s.id,parts:s.parts.map(p=>[p.id,p.type,p.type==='net'?p.ref:'']).sort((a,b)=>a[0].localeCompare(b[0])),
  edges:[...new Set(s.wires.map(w=>[w.a.id+':'+w.a.i,w.b.id+':'+w.b.i].sort().join('/')))].sort()
 })).sort((a,b)=>a.id.localeCompare(b.id)));
}
function lif(c,model,d,reference,{holdMs,ron,durationMs}){
 c.valid(d);
 if(fingerprint(d)!==fingerprint(reference))throw Error('Load the LIF research example first. The transient model supports that topology; component values can be edited.');
 if(!Number.isFinite(holdMs)||!Number.isFinite(ron)||!Number.isFinite(durationMs)||holdMs<0.001||holdMs>1e4||ron<=0||ron>1e9||durationMs<0.1||durationMs>1e4)throw Error('Use 0.001 to 10000 ms hold, positive reset resistance up to 1 GΩ, and 0.1 to 10000 ms duration.');
 const p=(sheet,id)=>d.sheets.find(s=>s.id===sheet).parts.find(x=>x.id===id);
 const v=id=>model.readValue(p('bias',id),0), read=id=>model.readValue(p('membrane',id),0);
 const ge=1/read('rex'),gi=1/read('ri'),gl=1/read('rl'),cap=read('cm');
 const gy=ge+gi+gl,num=ge*v('ve')+gi*v('vi')+gl*v('vl'),vt=v('vt');
 const tau=cap/gy,vInf=num/gy,hold=holdMs/1000,T=durationMs/1000, gr=1/ron;
 const excess=num-vt*gy;
 const residualScale=Math.abs(ge*v('ve'))+Math.abs(gi*v('vi'))+Math.abs(gl*v('vl'))+Math.abs(vt*gy);
 const canFire=excess>16*Number.EPSILON*residualScale;
 if(vt<=0||vt>=model.readValue(p('event','vc'),0))throw Error('Threshold must be above 0 V and below the comparator supply.');
 const tauReset=cap/(gy+gr),vClamp=num/(gy+gr);
 const regress=(x,y,t,k)=>x+(y-x)*(-Math.expm1(-t/k));
 const toThreshold=x=>x>=vt?0:canFire?tau*Math.log1p((vt-x)/(excess/gy)):Infinity;
 const afterReset=regress(vt,vClamp,hold,tauReset);
 if(canFire&&afterReset>=vt-1e-12)throw Error('Reset does not pull the membrane below threshold. Reduce reset resistance or extend the hold.');
 let t=0,initial=0;
 const segments=[],spikes=[];
 while(t<T){
  const reach=t+toThreshold(initial),stop=Math.min(T,reach);
  segments.push({from:t,to:stop,x:initial,target:vInf,tau});
  if(reach>T||!Number.isFinite(reach))break;
  spikes.push(reach);
  if(spikes.length>2500)throw Error('Too many events for the preview. Shorten the duration.');
  segments.push({from:reach,to:Math.min(T,reach+hold),x:vt,target:vClamp,tau:tauReset});
  t=reach+hold;initial=afterReset;
 }
 const wave=[];
 for(const s of segments){
  const span=s.to-s.from, count=Math.min(90,Math.max(4,Math.ceil(1300*span/T)));
  for(let i=0;i<=count;i++){const delta=span*i/count;wave.push({t:(s.from+delta)*1000,v:regress(s.x,s.target,delta,s.tau)});}
 }
 return {tau,vInf,vt,spikes:spikes.map(t=>t*1000),wave,hz:canFire?1/(hold+toThreshold(afterReset)):0,afterReset};
}
return {ac,acOptions,lif,fingerprint};
});
