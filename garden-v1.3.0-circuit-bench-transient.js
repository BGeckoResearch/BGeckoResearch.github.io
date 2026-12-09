/* Fixed-step, zero initial energy transient for a bounded RLC and ideal-source model. */
((root)=>{
'use strict';
function simulate({components,channels,duration,steps,drive,shape,amplitude,frequency}){
 if(!Array.isArray(components)||!Array.isArray(channels)||!Number.isFinite(duration)||duration<=0||!Number.isInteger(steps)||steps<200||steps>8000)throw Error('Choose a positive duration and 200 to 8,000 steps.');
 if(!['step','sine'].includes(shape)||!Number.isFinite(amplitude)||Math.abs(amplitude)>1e4||shape==='sine'&&(!Number.isFinite(frequency)||frequency<=0||frequency*duration/steps>1/32))throw Error('Check drive settings. A sine wave needs at least 32 solver steps per period.');
 if(!components.some(x=>x.type==='source'&&x.id===drive))throw Error('Choose a connected voltage source.');
 const nodes=[...new Set(components.flatMap(v=>[v.a,v.b]))].filter(x=>x!=='g');
 const index=new Map(nodes.map((v,i)=>[v,i]));
 const branches=components.filter(v=>v.type==='source'||v.type==='inductor');const count=nodes.length+branches.length;
 if(!count||count>48||components.length>100)throw Error('Transient supports up to 48 node and branch unknowns and 100 devices.');
 const graph=new Map();for(const x of components){if(!['resistor','capacitor','inductor','source'].includes(x.type)||!Number.isFinite(x.value)||x.type!=='source'&&x.value<=0||x.a===x.b)throw Error(x.ref+': invalid modeled component or both terminals are on the same net.');for(const [a,b] of [[x.a,x.b],[x.b,x.a]]){if(!graph.has(a))graph.set(a,[]);graph.get(a).push(b);}}
 const seen=new Set(['g']),queue=['g'];for(let k=0;k<queue.length;k++)for(const x of graph.get(queue[k])||[])if(!seen.has(x)){seen.add(x);queue.push(x);}
 if(nodes.some(x=>!seen.has(x)))throw Error('A connected group of components has no path to ground.');
 if(channels.some(q=>!seen.has(q.a)||!seen.has(q.b)))throw Error('A probe is not connected to a modeled node.');
 const dt=duration/steps,A=Array.from({length:count},()=>new Float64Array(count)),b=new Float64Array(count);
 const add=(i,j,y)=>{if(i!==undefined&&j!==undefined)A[i][j]+=y;};
 const rhs=(i,y)=>{if(i!==undefined)b[i]+=y;};
 const stamp=(i,j,g)=>{add(i,i,g);add(j,j,g);add(i,j,-g);add(j,i,-g);};
 const dyn=[],src=[];let next=nodes.length;
 for(const v of components){
  const i=index.get(v.a),j=index.get(v.b);
  if(v.type==='resistor')stamp(i,j,1/v.value);
  if(v.type==='capacitor'){const g=v.value/dt;stamp(i,j,g);dyn.push({i,j,g,branch:null});}
  if(v.type==='inductor'||v.type==='source'){
   const branch=next++;add(i,branch,1);add(j,branch,-1);add(branch,i,1);add(branch,j,-1);
   if(v.type==='inductor'){const z=v.value/dt;add(branch,branch,-z);dyn.push({branch,z});}
   else src.push({branch,live:v.id===drive,dc:v.value});
  }
 }
 const piv=Array.from({length:count},(_,i)=>i),scale=A.map(row=>Math.max(...row.map(Math.abs)));
 for(let k=0;k<count;k++){
  let best=0,q=k;for(let i=k;i<count;i++){const r=scale[i]?Math.abs(A[i][k])/scale[i]:0;if(r>best){best=r;q=i;}}
  if(best<1e-14)throw Error('No unique transient solution. Check for floating nets or conflicting ideal sources.');
  [A[k],A[q]]=[A[q],A[k]];[piv[k],piv[q]]=[piv[q],piv[k]];[scale[k],scale[q]]=[scale[q],scale[k]];
  for(let i=k+1;i<count;i++){A[i][k]/=A[k][k];for(let j=k+1;j<count;j++)A[i][j]-=A[i][k]*A[k][j];}
 }
 let old=new Float64Array(count),x=new Float64Array(count);
 const at=(v,i)=>i===undefined?0:v[i];
 const output=[];
 for(let n=1;n<=steps;n++){
  b.fill(0);const t=n*dt;
  for(const d of dyn){if(d.branch===null){const y=d.g*(at(old,d.i)-at(old,d.j));rhs(d.i,y);rhs(d.j,-y);}else b[d.branch]=-d.z*old[d.branch];}
  for(const q of src)b[q.branch]=q.live?(shape==='step'?amplitude:amplitude*Math.sin(2*Math.PI*frequency*t)):q.dc;
  for(let i=0;i<count;i++){let r=b[piv[i]];for(let j=0;j<i;j++)r-=A[i][j]*x[j];x[i]=r;}
  for(let i=count-1;i>=0;i--){let r=x[i];for(let j=i+1;j<count;j++)r-=A[i][j]*x[j];x[i]=r/A[i][i];if(!Number.isFinite(x[i]))throw Error('Transient overflow. Check values and the time step.');}
  output.push([t,...channels.map(q=>at(x,index.get(q.a))-at(x,index.get(q.b)))]);
  [x,old]=[old,x];
 }
 return output;
}
if(typeof module==='object'&&module.exports)module.exports=simulate;
else {root.CircuitBenchTransient=simulate;root.onmessage=e=>{try{root.postMessage({rows:simulate(e.data)});}catch(error){root.postMessage({error:error.message});}};}
})(globalThis);
