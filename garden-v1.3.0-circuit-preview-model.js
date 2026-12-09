((root,factory)=>{const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CircuitPreview=api;})(globalThis,()=>{
'use strict';
const passive=new Set(['resistor','capacitor','inductor','source','opamp']);
const markers=new Set(['note','net','port','junction','gnd']);
const prefix={'':1,p:1e-12,n:1e-9,u:1e-6,µ:1e-6,μ:1e-6,m:1e-3,k:1e3,K:1e3,M:1e6,G:1e9};
function readValue(p,delta){
 const unit={source:'(?:V(?:\\s*DC)?)?',resistor:'(?:Ω|ohms?|Ohms?)?',capacitor:'F?',inductor:'H?'}[p.type];
 let input=p.value.trim().replace(/^DC\s+/i,'').replace(/−/g,'-');
 const variable=p.type==='resistor'&&/\+\s*ΔR$/.test(input);
 if(variable)input=input.replace(/\+\s*ΔR$/,'').trim();
 const m=input.match(new RegExp('^([+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?)\\s*([pnuµμmkKMG]?)\\s*'+unit+'$'));
 const value=m?Number(m[1])*prefix[m[2]]+(variable?delta:0):NaN;
 if(!Number.isFinite(value)||(p.type!=='source'&&value<=0))throw Error(p.ref+' needs '+(p.type==='source'?'a numeric DC voltage (for example 5 V).':'a positive numeric component value.'));
 return value;
}
function solve(A,b){
 const n=A.length;
 for(let i=0;i<n;i++){
  let k=i,best=0;
  for(let r=i;r<n;r++){
   const scale=Math.max(...A[r].slice(i).map(Math.abs)),q=scale?Math.abs(A[r][i])/scale:0;
   if(q>best){k=r;best=q;}
  }
  if(!best||A[k][i]===0)throw Error('No unique DC solution. Check for a floating node, conflicting ideal sources, or an op-amp without a defined feedback path.');
  [A[i],A[k]]=[A[k],A[i]];[b[i],b[k]]=[b[k],b[i]];
  for(let r=i+1;r<n;r++){
   const f=A[r][i]/A[i][i];if(!f)continue;
   for(let j=i+1;j<n;j++)A[r][j]-=f*A[i][j];
   b[r]-=f*b[i];A[r][i]=0;
  }
 }
 const x=Array(n).fill(0);
 for(let i=n-1;i>=0;i--){
  let q=b[i];for(let j=i+1;j<n;j++)q-=A[i][j]*x[j];
  x[i]=q/A[i][i];
 }
 if(x.some(y=>!Number.isFinite(y)))throw Error('The DC system could not be solved.');
 return x;
}
function analyze(c,project,delta=0){
 c.valid(project);
 if(!Number.isFinite(delta))throw Error('Enter a numeric resistance change.');
 const parent=new Map(), attached=new Set(), labels=new Map(), all=[];
 const key=(s,id,i)=>s.id+'/'+id+'/'+i;
 const gnd='@ground';parent.set(gnd,gnd);
 function find(x){let y=x;while(parent.get(y)!==y)y=parent.get(y);while(x!==y){const q=parent.get(x);parent.set(x,y);x=q;}return y;}
 function union(a,b){const x=find(a),y=find(b);if(x!==y)parent.set(y,x);}
 const fail=[];
 for(const s of project.sheets){
  for(const p of s.parts){
   if(!passive.has(p.type)&&!markers.has(p.type))fail.push(p.ref+' ('+c.sym[p.type].name+')');
   const pins=c.sym[p.type].pins.map((_,i)=>key(s,p.id,i));
   for(const x of pins)parent.set(x,x);
   all.push({p,s,pins});
   if(p.type==='gnd')union(gnd,pins[0]);
   if(p.type==='net'&&p.ref.trim()){
    const l=p.ref.trim();
    if(labels.has(l))union(labels.get(l),pins[0]);else labels.set(l,pins[0]);
   }
  }
  for(const w of s.wires){
   const a=key(s,w.a.id,w.a.i),b=key(s,w.b.id,w.b.i);union(a,b);attached.add(a);attached.add(b);
  }
 }
 if(fail.length)throw Error('No DC model for '+fail.slice(0,8).join(', ')+(fail.length>8?' and '+(fail.length-8)+' more.':'.')+' The drawing is unchanged.');
 if(!all.some(({p})=>p.type==='gnd'))throw Error('Add a ground symbol and connect it to the reference net.');
 const components=all.filter(({p})=>passive.has(p.type));
 if(!components.length)throw Error('Place a supported component and wire the circuit first.');
 const loose=components.flatMap(({p,pins})=>pins.flatMap((x,i)=>attached.has(x)?[]:[p.ref+' pin '+(i+1)]));
 if(loose.length)throw Error('Unwired terminal: '+loose.slice(0,8).join(', ')+(loose.length>8?' and '+(loose.length-8)+' more.':'.'));
 const ground=find(gnd), nodes=[...new Set(components.flatMap(({pins})=>pins.map(find)))].filter(x=>x!==ground);
 const indexes=new Map(nodes.map((x,i)=>[x,i])),branches=components.filter(({p})=>['opamp','source','inductor'].includes(p.type));
 const n=nodes.length+branches.length;
 if(n>220)throw Error('DC analysis is limited to 220 node and branch unknowns in this preview.');
 const A=Array.from({length:n},()=>Array(n).fill(0)),b=Array(n).fill(0);
 const stamp=(i,j,x)=>{if(i!==undefined&&j!==undefined)A[i][j]+=x;};
 const warnings=[], currents=[];
 for(const obj of components){
  const {p,pins}=obj;
  const [a,z,o]=pins.map(x=>indexes.get(find(x)));
  obj.value=p.type==='opamp'?null:readValue(p,delta);
  if(p.type==='resistor'){
   const g=1/obj.value;stamp(a,a,g);stamp(z,z,g);stamp(a,z,-g);stamp(z,a,-g);
  }else if(p.type!=='capacitor'){
   const k=nodes.length+branches.indexOf(obj);obj.branch=k;
   if(p.type==='opamp'){
    stamp(o,k,1);stamp(k,a,1);stamp(k,z,-1);
   }else{
    if(find(pins[0])===find(pins[1]))throw Error(p.ref+' has both terminals on the same net.');
    stamp(a,k,1);stamp(z,k,-1);stamp(k,a,1);stamp(k,z,-1);
    b[k]=p.type==='source'?obj.value:0;
   }
  }
 }
 const Acopy=A.map(r=>r.slice()),bcopy=b.slice(),x=solve(A,b);
 for(let i=0;i<n;i++){
  const terms=Acopy[i].map((a,j)=>a*x[j]),error=terms.reduce((p,q)=>p+q,-bcopy[i]);
  const tol=1e-9*(1+Math.abs(bcopy[i])+terms.reduce((p,q)=>p+Math.abs(q),0));
  if(Math.abs(error)>tol)throw Error('The DC system is poorly conditioned; no measurements were returned.');
 }
 const voltage=key=>{const f=find(key);return f===ground?0:indexes.has(f)?x[indexes.get(f)]:undefined;};
 const nameByRoot=new Map([[ground,'GND']]);
 for(const [label,k] of labels)if(!nameByRoot.has(find(k)))nameByRoot.set(find(k),label);
 const nodeId=key=>find(key)===ground?0:(indexes.has(find(key))?1+indexes.get(find(key)):null);
 const rows=[{name:'GND',v:0,nodeId:0},...[...labels].map(([name,key])=>({name,v:voltage(key),nodeId:nodeId(key)}))];
 for(const {p,pins} of all)if(p.type==='port'&&p.ref.trim()&&attached.has(pins[0]))rows.push({name:'Port '+p.ref,v:voltage(pins[0]),nodeId:nodeId(pins[0])});
 nodes.forEach((k,i)=>{if(!nameByRoot.has(k))rows.push({name:'Node '+(i+1),v:x[i],nodeId:i+1});});
 for(const {p,s,pins,branch,value} of components){
  const [a,z,out,hi,lo]=pins.map(voltage);
  if(p.type==='opamp'){
   if(hi<=lo||out>hi+1e-9||out<lo-1e-9)warnings.push(p.ref+' on '+s.name+' is outside its ideal supply range. The linear solution is not physically valid.');
   continue;
  }
  const v=a-z,i=p.type==='resistor'?v/value:p.type==='capacitor'?0:x[branch];
  currents.push({name:p.ref,sheet:s.name,v,i,power:v*i});
 }
 return {nodes:rows,currents,warnings,components:components.length};
}
function block(c,kind){
 const d=c.blank(),s=d.sheets[0],part=(id,type,x,y,ref,value='',rot=0)=>({id,type,x,y,ref,value,rot});
 const wire=(a,i,b,j,...corners)=>({id:c.id(),a:{id:a,i},b:{id:b,i:j},corners});
 const common=[part('v','source',175,235,'V1','5 V'),part('g','gnd',175,390,'GND'),part('top','junction',440,120,'J1'),part('g2','gnd',440,390,'GND')];
 d.title=kind==='divider'?'RC divider':'Strain-gauge bridge';
 s.name=d.title;
 s.parts=[...common,part('r1','resistor',440,190,'R1',kind==='divider'?'10 kΩ':'350 Ω',90),part('j2','junction',440,245,'J2'),
  part('r2',kind==='divider'?'capacitor':'resistor',440,300,kind==='divider'?'C1':'R2',kind==='divider'?'100 nF':'350 Ω',90),
  part('out','net',590,245,kind==='divider'?'VOUT':'BRIDGE_P')];
 s.wires=[wire('v',0,'top',0,[175,120]),wire('v',1,'g',0),wire('top',0,'r1',0),wire('r1',1,'j2',0),wire('j2',0,'r2',0),wire('r2',1,'g2',0),wire('j2',0,'out',0)];
 if(kind==='bridge'){
  s.parts.push(part('r3','resistor',670,190,'R3','350 Ω',90),part('j3','junction',670,245,'J3'),part('r4','resistor',670,300,'R4','350 Ω + ΔR',90),part('g3','gnd',670,390,'GND'),part('out2','net',850,245,'BRIDGE_N'));
  s.wires.push(wire('top',0,'r3',0,[670,120]),wire('r3',1,'j3',0),wire('j3',0,'r4',0),wire('r4',1,'g3',0),wire('j3',0,'out2',0));
 }
 return c.valid(d);
}
return {analyze,block,readValue};
});
