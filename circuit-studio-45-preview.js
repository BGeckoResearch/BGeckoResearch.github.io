// Circuit Studio: schematic model, export, and editor UI.
((r,f)=>{const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else r.CircuitStudio=a;})(globalThis,()=>{
'use strict';
const W=960,H=540,GRID=10, TOOL_TITLE='Circuit Studio', TOOL_VERSION='1.3.0';
const TOOL_URL=(/^https?:\/\//.test(globalThis.location?.origin||'')?globalThis.location.origin:'https://bgeckoresearch.github.io')+'/garden-v1.3.0.html#circuit';
function suggestProbe(nodes,previous=[]){
 const valid=nodes.filter(n=>Number.isFinite(n.v)&&Number.isInteger(n.nodeId));
 const find=name=>typeof name==='string'?valid.find(n=>n.name===name)||valid.find(n=>n.name.toLowerCase()===name.toLowerCase()):undefined;
 const ground=valid.find(n=>n.name==='GND'&&n.nodeId===0)||valid.find(n=>n.nodeId===0);
 const preferred=['ADC_DP','B+','BRIDGE_P','V_MEM','VOUT'].map(find).find(x=>x&&x.nodeId!==0);
 const plus=find(previous[0])||preferred||valid.find(n=>n.nodeId!==0)||ground;
 const negatives=[find(previous[1]),...['ADC_DN','B−','BRIDGE_N'].map(find),ground,...valid];
 const minus=plus&&negatives.find(n=>n&&n.nodeId!==plus.nodeId);
 return plus&&minus?[plus.name,minus.name]:[];
}
function acSweepReference(rows){
 const reference=rows[0];
 if(!reference||!Number.isFinite(reference.f)||reference.f<=0||!Number.isFinite(reference.db)||!Number.isFinite(reference.mag)||reference.mag<=1e-15)return null;
 const threshold=reference.db-10*Math.log10(2);
 let crossing=null;
 for(let i=1;i<rows.length;i++){
  const lo=rows[i-1],hi=rows[i];
  if(lo.db>threshold&&hi.db<=threshold){
   const position=(threshold-lo.db)/(hi.db-lo.db);
   crossing=lo.f*(hi.f/lo.f)**position;
   break;
  }
 }
 return {frequency:reference.f,gain:reference.db,threshold,crossing};
}
function provenance(){
 const m=globalThis.GardenProvenance?.meta('circuit')||{};
 const version=m.toolVersion||m.version||TOOL_VERSION, url=m.citationUrl||TOOL_URL, title=m.title||TOOL_TITLE;
 return {id:'circuit',title,toolVersion:version,citationUrl:url,citation:m.citation||'BGecko Research (2026). '+title+' (Version '+version+'). BGecko Garden. '+url};
}
const path=(p,closed=false,fill=false)=>({kind:'path',p,closed,fill});
const line=(...p)=>path(p);
const circ=(x,y,r,fill=false)=>({kind:'circle',x,y,r,fill});
const rect=(x,y,w,h)=>path([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],true);
const text=(x,y,value,size=15,align='middle',bold=false)=>({kind:'text',x,y,value,size,align,bold});
const through=[[-40,0],[40,0]];
const sym={
  resistor:{name:'Resistor',description:'Opposes current flow. Use it to limit current or divide a voltage.',prefix:'R',value:'10 kΩ',pins:through,draw:[line([-40,0],[-20,0],[-15,-8],[-9,8],[-3,-8],[3,8],[9,-8],[15,8],[20,0],[40,0])]},
  capacitor:{name:'Capacitor',description:'Stores energy in an electric field and opposes sudden changes in voltage.',prefix:'C',value:'100 nF',pins:through,draw:[line([-40,0],[-6,0]),line([-6,-15],[-6,15]),line([6,-15],[6,15]),line([6,0],[40,0])]},
  inductor:{name:'Inductor',description:'Stores energy in a magnetic field and opposes sudden changes in current.',prefix:'L',value:'10 µH',pins:through,draw:[line([-40,0],[-20,0],...Array.from({length:21},(_,i)=>[-20+2*i,-8*Math.abs(Math.sin(Math.PI*i/5))]),[40,0])]},
  diode:{name:'Diode',description:'Conducts mainly in one direction. The bar marks the cathode.',prefix:'D',value:'1N4148',pins:through,draw:[line([-40,0],[-12,0]),path([[-12,-13],[-12,13],[12,0]],true),line([12,-13],[12,13]),line([12,0],[40,0])]},
  led:{name:'LED',description:'A light-emitting diode. The outward arrows show light leaving the device.',prefix:'D',value:'LED',pins:through,draw:[line([-40,0],[-12,0]),path([[-12,-13],[-12,13],[12,0]],true),line([12,-13],[12,13]),line([12,0],[40,0]),line([0,-14],[12,-26],[6,-26]),line([12,-26],[12,-20]),line([10,-12],[22,-24],[16,-24]),line([22,-24],[22,-18])]},
  memristor:{name:'Memristor',description:'A two-terminal device whose resistance depends on its electrical history. This drawing uses an illustrative symbol.',prefix:'M',value:'Device under test',pins:through,draw:[line([-40,0],[-21,0]),rect(-21,-11,42,22),line([21,0],[40,0]),line([-17,5],[-12,5],[-12,-5],[-7,-5],[-7,5],[-2,5],[-2,-5],[3,-5],[3,5],[8,5],[8,-5],[13,-5],[13,5],[17,5])]},
  source:{name:'Voltage source',description:'Sets the voltage difference between its two terminals. The plus and minus signs show its polarity.',prefix:'V',value:'Excitation',pins:[[0,-40],[0,40]],draw:[circ(0,0,20),line([0,-40],[0,-20]),line([0,20],[0,40]),line([-5,-7],[5,-7]),line([0,-12],[0,-2]),line([-5,8],[5,8])]},
  gnd:{name:'Ground',description:'Marks the circuit’s zero-volt reference. It does not necessarily connect to earth.',prefix:'GND',value:'',pins:[[0,-20]],draw:[line([0,-20],[0,0]),line([-13,0],[13,0]),line([-8,5],[8,5]),line([-3,10],[3,10])]},
  net:{name:'Net label',description:'Names an electrical connection. Matching labels identify the same signal, even on different sheets.',prefix:'NET',value:'',pins:[[-30,0]],draw:[line([-30,0],[-12,0]),path([[-12,0],[-4,-7],[12,-7],[12,7],[-4,7]],true)]},
  junction:{name:'Junction',description:'Marks where wires electrically join. Use it to branch a connection.',prefix:'J',value:'',pins:[[0,0]],draw:[circ(0,0,4,true)]},
  opamp:{name:'Op-amp',description:'An amplifier that responds to the voltage difference between its two inputs, marked + and −.',prefix:'U',value:'Ideal op-amp',pins:[[-50,-20],[-50,20],[50,0],[0,-40],[0,40]],draw:[path([[-25,-35],[-25,35],[35,0]],true),line([-50,-20],[-25,-20]),line([-50,20],[-25,20]),line([35,0],[50,0]),line([0,-40],[0,-21]),line([0,21],[0,40]),line([-20,-20],[-10,-20]),line([-15,-25],[-15,-15]),line([-20,20],[-10,20])]},
  npn:{name:'NPN transistor',description:'A bipolar transistor. Base current controls the larger collector-to-emitter current.',prefix:'Q',value:'2N3904',pins:[[-40,0],[20,-40],[20,40]],draw:[circ(0,0,22),line([-40,0],[-9,0]),line([-9,-14],[-9,14]),line([-9,-8],[20,-27],[20,-40]),line([-9,8],[20,27],[20,40]),path([[13,22],[8,14],[4,21]],true,true)]},
  nmos:{name:'NMOS',description:'A field-effect transistor. Gate-to-source voltage controls conduction between drain and source.',prefix:'Q',value:'NMOS',pins:[[-40,0],[20,-40],[20,40]],draw:[line([-40,0],[-12,0]),line([-12,-17],[-12,17]),line([-5,-16],[-5,-9]),line([-5,-4],[-5,4]),line([-5,9],[-5,16]),line([-5,-13],[20,-13],[20,-40]),line([-5,13],[20,13],[20,40]),line([-5,0],[11,0],[11,13]),path([[0,0],[7,-4],[7,4]],true,true)]},
  port:{name:'Connector',description:'Marks a terminal where a signal can enter or leave the circuit.',prefix:'P',value:'',pins:[[-40,0]],draw:[line([-40,0],[-8,0]),circ(0,0,8)]},
  note:{name:'Text note',description:'Adds an annotation to the drawing without making an electrical connection.',prefix:'Note',value:'',pins:[],draw:[]}
};
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x)), snap=x=>Math.round(x/GRID)*GRID;
const safePos=(x,y)=>[clamp(snap(x),60,W-60),clamp(snap(y),60,H-60)];
const id=()=>globalThis.crypto?.randomUUID?.()||'c'+Math.random().toString(36).slice(2)+Date.now().toString(36);
const diagonal=r=>r%90!==0;
function transform(x,y,r){
  if(!diagonal(r))return r===90?[-y,x]:r===180?[-x,-y]:r===270?[y,-x]:[x,y];
  const t=r*Math.PI/180, a=Math.cos(t), b=Math.sin(t);
  return [x*a-y*b,x*b+y*a];
}
function pin(part,index){
  const [dx,dy]=transform(...sym[part.type].pins[index],part.rot);
  return [part.x+dx,part.y+dy];
}
function route(sheet,wire){
  const a=sheet.parts.find(p=>p.id===wire.a.id),b=sheet.parts.find(p=>p.id===wire.b.id);
  return wirePath([pin(a,wire.a.i),...wire.corners,pin(b,wire.b.i)],wire.routing,diagonal(a.rot)||diagonal(b.rot));
}
function wirePath(points,routing,legacyDiagonal=false){
 if(routing==='straight')return points.filter((p,i)=>!i||p[0]!==points[i-1][0]||p[1]!==points[i-1][1]);
 return elbows(points,routing===undefined&&legacyDiagonal);
}
function elbows(points,allowDiagonal=false){
  const out=[points[0]];
  for(const p of points.slice(1)){
    const q=out.at(-1);
    if(p[0]!==q[0]&&p[1]!==q[1]&&!(allowDiagonal&&Math.abs(Math.abs(p[0]-q[0])-Math.abs(p[1]-q[1]))<1e-7))out.push([p[0],q[1]]);
    if(p[0]!==q[0]||p[1]!==q[1])out.push(p);
  }
  return out;
}
function partPrimitives(p){
  const s=sym[p.type],pos=(x,y)=>{const [dx,dy]=transform(x,y,p.rot);return [p.x+dx,p.y+dy];};
  const out=s.draw.map(el=>{
    if(el.kind==='path')return {...el,p:el.p.map(q=>pos(...q))};
    const [x,y]=pos(el.x,el.y);return {...el,x,y};
  });
  if(p.type==='junction'||p.type==='gnd')return out;
  if(p.type==='opamp'&&p.rot===0){if(p.ref)out.push(text(p.x+48,p.y-32,p.ref,15,'start',true));if(p.value)out.push(text(p.x+48,p.y-13,p.value,13,'start'));return out;}
  if(p.type==='note'){
   const wrap=(value,size)=>{
    const lines=[];let row='';
    for(const word of value.split(/\s+/).flatMap(word=>word.match(/.{1,54}/gu)||[])){
      if(row&&(row.length+word.length+1)*size*.56>570){lines.push(row);row='';}
      row+=(row?' ':'')+word;
    }
    if(row)lines.push(row);return lines;
   };
   const heading=wrap(p.ref,17);
   heading.forEach((line,i)=>out.push(text(p.x,p.y+i*19,line,17,'middle',true)));
   wrap(p.value,14).forEach((line,i)=>out.push(text(p.x,p.y+Math.max(1,heading.length)*20+i*17,line,14)));
   return out;
  }
  if(p.type==='source'){
    // Keep the upright text outside the source body in every orientation.
    const vertical=p.rot%180===0;
    if(p.ref)out.push(vertical?text(p.x+30,p.y-4,p.ref,15,'start',true):text(p.x,p.y-30,p.ref,15,'middle',true));
    if(p.value)out.push(vertical?text(p.x+30,p.y+15,p.value,13,'start'):text(p.x,p.y+38,p.value,13));
    return out;
  }
  const right=p.rot%180!==0;
  const refY=p.type==='net'?-15:p.type==='opamp'?-47:p.type==='npn'||p.type==='nmos'?-48:-23;
  if(p.ref)out.push(right?text(p.x+15,p.y-4,p.ref,15,'start',true):text(p.x,p.y+refY,p.ref,15,'middle',true));
  if(p.value)out.push(right?text(p.x+15,p.y+15,p.value,13,'start'):text(p.x,p.y+(p.type==='opamp'?61:28),p.value,13));
  return out;
}
const item=(id,type,x,y,ref,value='',rot=0)=>({id,type,x,y,ref,value,rot});
const link=(a,ai,b,bi,...corners)=>({id:id(),a:{id:a,i:ai},b:{id:b,i:bi},corners});
const blankSheet=(name='Sheet 1')=>({id:id(),name,parts:[],wires:[]});
const blank=()=>({version:1,title:'Untitled circuit',sheets:[blankSheet()]});
function sample(){
 const d=blank();d.title='Memristive readout';
 const a=d.sheets[0];a.name='01 · Sensor';
 a.parts=[
  item('tx','note',480,105,'Sensor excitation','Voltage divider with an illustrative memristive element'),
  item('v1','source',190,280,'V1','Vstim'),
  item('r1','resistor',380,220,'R1','10 kΩ'),
  item('j1','junction',500,220,'J1'),
  item('m1','memristor',500,310,'M1','Device under test',90),
  item('g1','gnd',190,380,'GND'),item('g2','gnd',500,410,'GND'),
  item('n1','net',700,220,'SENSE')
 ];
 a.wires=[link('v1',0,'r1',0,[190,220]),link('r1',1,'j1',0),link('j1',0,'m1',0),link('j1',0,'n1',0),link('v1',1,'g1',0),link('m1',1,'g2',0)];
 const b=blankSheet('02 · Readout');d.sheets.push(b);
 b.parts=[
  item('tx','note',480,105,'Unity-gain readout','SENSE is carried across sheets by its matching net label'),
  item('n2','net',200,240,'SENSE','',180),
  item('u1','opamp',480,260,'U1','Voltage follower'),
  item('j2','junction',650,260,'J2'),
  item('p1','port',790,260,'OUT'),
  item('p2','net',480,175,'+V','',270),
  item('p3','net',480,337,'−V','',90)
 ];
 b.wires=[link('n2',0,'u1',0),link('u1',2,'j2',0),link('j2',0,'p1',0),link('j2',0,'u1',1,[650,365],[380,365],[380,280]),link('u1',3,'p2',0),link('u1',4,'p3',0)];
 return d;
}
function freshPart(sheet,type,x,y){
 const s=sym[type],base=s.prefix;
 const prefix=['net','gnd','note'].includes(type)?base:null;
 let i=1;while(sheet.parts.some(p=>p.ref===base+i))i++;
 return item(id(),type,...safePos(x,y),prefix||base+i,s.value);
}
function valid(d){
 const fail=()=>{throw Error('This is not a valid Circuit Studio project.');};
 const key=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
 const str=(x,n)=>typeof x==='string'&&x.length<=n;
 const xy=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
 if(!d||d.version!==1||!str(d.title,64)||!Array.isArray(d.sheets)||!d.sheets.length||d.sheets.length>20)fail();
 const sheets=new Set();
 for(const s of d.sheets){
  if(!s||!key(s.id)||sheets.has(s.id)||!str(s.name,42)||!Array.isArray(s.parts)||!Array.isArray(s.wires)||s.parts.length>300||s.wires.length>500)fail();
  sheets.add(s.id);
  const parts=new Map(),wires=new Set();
  for(const p of s.parts){
   if(!p||!key(p.id)||parts.has(p.id)||!Object.hasOwn(sym,p.type)||!xy(p.x,0,W)||!xy(p.y,0,H)||!str(p.ref,p.type==='note'?96:32)||!str(p.value,p.type==='note'?240:84)||!([0,45,90,135,180,225,270,315].includes(p.rot)))fail();
   if(p.labelOffsets!==undefined){
    const o=p.labelOffsets;
    if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!['ref','value'].includes(k)||!Array.isArray(o[k])||o[k].length!==2||!o[k].every(v=>xy(v,-400,400))))fail();
   }
   parts.set(p.id,p);
  }
  const end=p=>p&&parts.has(p.id)&&Number.isInteger(p.i)&&p.i>=0&&p.i<sym[parts.get(p.id).type].pins.length;
  for(const w of s.wires){
   if(!w||!key(w.id)||wires.has(w.id)||!end(w.a)||!end(w.b)||(w.routing!==undefined&&!['straight','orthogonal'].includes(w.routing))||!Array.isArray(w.corners)||w.corners.length>50||w.corners.some(q=>!Array.isArray(q)||q.length!==2||!xy(q[0],0,W)||!xy(q[1],0,H)))fail();
   wires.add(w.id);
  }
 }
 return d;
}
function netIndex(d){
 const nets=new Map();
 for(const s of d.sheets)for(const p of s.parts)if(p.type==='net'&&p.ref.trim()){
  const name=p.ref.trim();
  if(!nets.has(name))nets.set(name,new Map());
  const loc=nets.get(name);loc.set(s.id,(loc.get(s.id)||0)+1);
 }
 return nets;
}
function arrangedLabels(sheet,enabled=true){
 const originals=new Map(sheet.parts.map(p=>[p.id,partPrimitives(p)]));
 if(!enabled)return originals;
 const occupied=[],segments=[];
 const overlap=(a,b)=>Math.max(0,Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0))*Math.max(0,Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0));
 const width=q=>Array.from(q.value).reduce((n,ch)=>n+(' ilI.,:!'.includes(ch)?.30:'WM@%'.includes(ch)?.88:.60),0)*q.size;
 const box=q=>{const w=width(q),shift=q.align==='end'?w:q.align==='middle'?w/2:0;return {x0:q.x-shift-3,x1:q.x-shift+w+3,y0:q.y-q.size-2,y1:q.y+5};};
 for(const p of sheet.parts){
  if(p.type==='note'){occupied.push(...originals.get(p.id).map(box));continue;}
  const d=p.type==='opamp'?30:p.type==='source'?24:p.type==='npn'||p.type==='nmos'?29:p.type==='junction'?6:12;
  const r=p.type==='opamp'?42:d;
  occupied.push({x0:p.x-r,y0:p.y-d,x1:p.x+r,y1:p.y+d});
 }
 for(const w of sheet.wires){const points=route(sheet,w);for(let i=1;i<points.length;i++){
  const [[x,y],[u,v]]=[points[i-1],points[i]];
  segments.push({x0:Math.min(x,u)-2,x1:Math.max(x,u)+2,y0:Math.min(y,v)-2,y1:Math.max(y,v)+2});
 }}
 const which=(p,i)=>i===0&&p.ref?'ref':'value';
 const moved=(q,[dx,dy])=>{
  const next={...q,x:q.x+dx,y:q.y+dy},b=box(next);
  next.x+=Math.max(0,22-b.x0)-Math.max(0,b.x1-(W-22));
  next.y+=Math.max(0,22-b.y0)-Math.max(0,b.y1-(H-28));
  return next;
 };
 for(const p of sheet.parts)if(p.labelOffsets&&p.type!=='note'){
  originals.get(p.id).filter(q=>q.kind==='text').forEach((q,i)=>{
   const offset=p.labelOffsets[which(p,i)];if(offset)occupied.push(box(moved(q,offset)));
  });
 }
 for(const p of sheet.parts){
  if(p.type==='note')continue;
  const all=originals.get(p.id),geometry=all.filter(q=>q.kind!=='text'),labels=all.filter(q=>q.kind==='text');
  for(const [i,q] of labels.entries()){
   const offset=p.labelOffsets?.[which(p,i)];
   if(offset){geometry.push(moved(q,offset));continue;}
   const {x,y}=p;
   const candidates=[[q.x,q.y,q.align],[x+35,y-16,'start'],[x+35,y+9,'start'],[x-35,y-16,'end'],[x-35,y+9,'end'],[x,y-37,'middle'],[x,y+48,'middle'],[x+52,y+30,'start'],[x-52,y+30,'end'],[x,y-56,'middle'],[x,y+67,'middle']];
   let best=Infinity,pick=q;
   for(const [cx,cy,align] of candidates){
    const cand={...q,x:cx,y:cy,align},b=box(cand);
    const clip=Math.max(0,22-b.x0,b.x1-(W-22),22-b.y0,b.y1-(H-28));
    let cost=clip*420+Math.hypot(cx-q.x,cy-q.y)*.35;
    if(cost>=best)continue;
    for(const o of occupied){cost+=overlap(b,o)*6;if(cost>=best)break;}
    if(cost>=best)continue;
    for(const o of segments){cost+=overlap(b,o)*1.5;if(cost>=best)break;}
    if(cost<best){best=cost;pick=cand;}
    if(best===0)break;
   }
   geometry.push(pick);occupied.push(box(pick));
  }
  originals.set(p.id,geometry);
 }
 return originals;
}
function primitives(sheet){
 return [...sheet.wires.map(w=>path(route(sheet,w))),...[...arrangedLabels(sheet).values()].flat()];
}
function printable(d,s,index){
 const p=provenance();
 return [rect(20,20,W-40,H-40),line([20,H-63],[W-20,H-63]),
  text(34,H-37,d.title,17,'start',true),text(W-35,H-37,s.name+'   |   Sheet '+(index+1)+' of '+d.sheets.length,13,'end'),
  text(34,H-24,'BGecko Research | '+p.title+' v'+p.toolVersion+' | '+p.citationUrl,10,'start'),
  ...primitives(s).map(p=>{
   // Uniformly scale all geometry so drawing proportions survive printing.
   const point=([x,y])=>[92+x*.81,24+y*.81];
   if(p.kind==='path')return {...p,p:p.p.map(point)};
   const [x,y]=point([p.x,p.y]);return p.kind==='circle'?{...p,x,y,r:p.r*.81}:{...p,x,y,size:p.size*.81};
  })];
}
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function svgItem(o){
 const base='stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" fill="'+(o.fill?'currentColor':'none')+'"';
 if(o.kind==='text')return '<text x="'+o.x+'" y="'+o.y+'" text-anchor="'+o.align+'" font-family="Arial,sans-serif" font-size="'+o.size+'" font-weight="'+(o.bold?'700':'400')+'" fill="currentColor">'+esc(o.value)+'</text>';
 if(o.kind==='circle')return '<circle cx="'+o.x+'" cy="'+o.y+'" r="'+o.r+'" '+base+'/>';
 return '<path d="'+o.p.map((v,i)=>(i?'L':'M')+v.join(' ')).join(' ')+(o.closed?' Z':'')+'" '+base+'/>';
}
function svgFile(d,index){
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'"><rect width="'+W+'" height="'+H+'" fill="white"/><g color="#152a3c">'+printable(d,d.sheets[index],index).map(svgItem).join('')+'</g></svg>';
}
function pdfFile(d){
 const plain=s=>s.replace(/Ω/g,'ohm').replace(/[µμ]/g,'u').replace(/Δ/g,'Delta ').replace(/τ/g,'tau').replace(/±/g,'+/-').replace(/×/g,'x').replace(/→/g,'->').replace(/[−–\u2014]/g,'-').replace(/·/g,'-').replace(/[^\x20-\x7e]/g,'?');
 const literal=s=>s.replace(/[\\()]/g,'\\$&');
 const spec=[];
 // Helvetica average widths where exact precision is not required; left aligned labels use no estimate.
 const width=s=>Array.from(s).reduce((n,c)=>n+(' ilI.,:!'.includes(c)?.26:'WM@%'.includes(c)?.85:0.55),0);
 const f=x=>Number(x.toFixed(3));
 const pt=(x,y)=>f(x)+' '+f(H-y);
 function draw(p){
  if(p.kind==='text'){
   const s=plain(p.value),l=width(s)*p.size,x=p.align==='end'?p.x-l:p.align==='middle'?p.x-l/2:p.x;
   return 'BT /'+(p.bold?'F2':'F1')+' '+p.size+' Tf 1 0 0 1 '+pt(x,p.y)+' Tm ('+literal(s)+') Tj ET\n';
  }
  if(p.kind==='path')return p.p.map((v,i)=>pt(...v)+(i?' l':' m')).join(' ')+(p.closed?' h':'')+(p.fill?' f\n':' S\n');
  const {x,y,r}=p,k=r*.5522847498;
  return pt(x+r,y)+' m '+[[x+r,y+k,x+k,y+r,x,y+r],[x-k,y+r,x-r,y+k,x-r,y],[x-r,y-k,x-k,y-r,x,y-r],[x+k,y-r,x+r,y-k,x+r,y]].map(v=>pt(v[0],v[1])+' '+pt(v[2],v[3])+' '+pt(v[4],v[5])+' c').join(' ')+' h '+(p.fill?'f':'S')+'\n';
 }
 spec[1]='<< /Type /Catalog /Pages 2 0 R >>';
 spec[2]='<< /Type /Pages /Count '+d.sheets.length+' /Kids ['+d.sheets.map((_,i)=>(5+i*2)+' 0 R').join(' ')+'] >>';
 spec[3]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
 spec[4]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
 d.sheets.forEach((s,i)=>{
  const n=5+i*2,content='q 0.825 0 0 0.825 0 83 cm 0.08 0.15 0.22 RG 0.08 0.15 0.22 rg 1 J 1 j 2 w\n'+printable(d,s,i).map(draw).join('')+'Q\n';
  spec[n]='<< /Type /Page /Parent 2 0 R /MediaBox [0 0 792 612] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(n+1)+' 0 R >>';
  spec[n+1]='<< /Length '+content.length+' >>\nstream\n'+content+'endstream';
 });
 let s='%PDF-1.4\n',off=[0];
 for(let i=1;i<spec.length;i++){off[i]=s.length;s+=i+' 0 obj\n'+spec[i]+'\nendobj\n';}
 const xref=s.length;
 s+='xref\n0 '+spec.length+'\n0000000000 65535 f \n'+off.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+spec.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 return new TextEncoder().encode(s);
}
return {W,H,GRID,sym,safePos,snap,pin,route,elbows,wirePath,arrangedLabels,blankSheet,blank,sample,freshPart,valid,netIndex,primitives,partPrimitives,svgItem,svgFile,pdfFile,provenance,suggestProbe,acSweepReference,id,esc};
});

if(typeof window!=='undefined'){
// Keep the Other Utilities sidebar entry highlighted on the OEIS route.
window.addEventListener('garden:route', ({detail}) => {
  if (detail === 'sequences') {
    document.querySelector('[data-route="utilities"]')?.classList.add('related-route');
  }
});

(()=>{
'use strict';
const c=window.CircuitStudio,$=s=>document.getElementById('cs-'+s),board=$('board'),storeKey='bgecko-circuit-studio-v1';
const assetRoot=document.baseURI, backupKey=storeKey+'-recent', backupMax=3;
const draftStore=window.CircuitDraftStore.create(()=>window.localStorage,storeKey,c.valid), writer=c.id();
let baseRevision=null,recentWrite=null,storageFault=false;
const clone=x=>JSON.parse(JSON.stringify(x)), e=c.esc, preview=window.CircuitPreview;
let nearest=null, labelCache=null, solutionAt=null, dcNodes=null, researchSignature=null, lastSweep=null, lastTransient=null;
let fromShared=false,doc=c.sample(),active=null,mode='select',adding=null,selection=null,start=null,corners=[],cursor=null,drag=null,scale=1,undo=[],redo=[];
try{
 const entry=draftStore.read();
 if(entry){doc=entry.doc;baseRevision=entry.revision;active=doc.sheets.some(s=>s.id===entry.active)?entry.active:null;}
}catch{storageFault=true;}
active ||= doc.sheets[0].id;
const sheet=()=>doc.sheets.find(s=>s.id===active)||doc.sheets[0], status=t=>{$('status').textContent=t;};
const snapshot=()=>({doc:clone(doc),active});
function storageNotice(text,canOpen=false){
 const box=$('storage-notice');
 $('storage-status').textContent=text;
 $('open-stored').hidden=!canOpen;
 box.hidden=!text;
}
const diskError='This browser could not save your latest edits. Download the current project before refreshing or closing this tab.';
function saveLocal(){
 if(fromShared)return;
 const entry={doc:clone(doc),active,zoom:scale,revision:c.id(),writer,time:Date.now()};
 recentWrite=entry.revision;
 try{draftStore.stage(entry);}catch{storageFault=true;storageNotice(diskError);return;}
 storageFault=false;
 const commit=()=>{
  let result;
  try{result=draftStore.commit(entry,baseRevision);}catch{
   if(recentWrite===entry.revision&&!fromShared)storageNotice('Your latest edits are in a recovery copy. The main draft could not be updated. Download your project or reopen it from Recent drafts.');
   refreshDrafts();return;
  }
  if(result.state==='saved')baseRevision=result.revision;
  if(recentWrite===entry.revision&&!fromShared){
   if(result.state==='conflict')storageNotice('Another tab saved a newer draft. Your edits are in a separate recovery copy in Recent drafts.',true);
   else storageNotice('');
  }
  refreshDrafts();
 };
 if(navigator.locks?.request){
  try{void navigator.locks.request(draftStore.headKey,commit).catch(commit);}catch{commit();}
 }else commit();
}
window.addEventListener('storage',ev=>{
 if(ev.key!==draftStore.headKey&&!ev.key?.startsWith(draftStore.prefix))return;
 refreshDrafts();
 if(ev.key!==draftStore.headKey||fromShared||storageFault)return;
 try{
  const head=draftStore.read();
  if(head&&head.revision!==baseRevision&&head.writer!==writer)storageNotice(
   'A newer draft was saved in another tab. Open it here, or keep editing your copy. Your copy will not replace the newer draft.',true);
 }catch{storageNotice(diskError);}
});
function push(before=snapshot(),persist=true){undo.push(before);if(undo.length>60)undo.shift();redo=[];if(persist)saveLocal();}
function clearMode(){start=null;corners=[];cursor=null;nearest=null;adding=null;mode='select';}
function resetTransient(){clearMode();selection=null;drag=null;}
function change(mutator){const pre=snapshot();mutator();push(pre);render();}
function history(back){
 const from=back?undo:redo,to=back?redo:undo;
 if(!from.length)return;
 to.push(snapshot());const x=from.pop();doc=x.doc;active=x.active;
 resetTransient();saveLocal();render();status(back?'Undid last change.':'Redid change.');
}
function current(){return selection?.type==='part'?sheet().parts.find(x=>x.id===selection.id):selection?.type==='wire'?sheet().wires.find(x=>x.id===selection.id):null;}
function zoom(n,anchor=null){
 scale=Math.min(3,Math.max(1,n));board.style.width=(100*scale)+'%';
 $('fit').disabled=scale===1;$('zoom').disabled=scale>=3;$('zoom-out').disabled=scale<=1;
 if(anchor){
  const view=$('scroll'),br=board.getBoundingClientRect(),vr=view.getBoundingClientRect();
  view.scrollLeft+=br.left+anchor[0]*br.width/c.W-vr.left-view.clientWidth/2;
  view.scrollTop+=br.top+anchor[1]*br.height/c.H-vr.top-view.clientHeight/2;
 }else if(scale===1){$('scroll').scrollLeft=0;$('scroll').scrollTop=0;}
}
function canvasCenter(){
 const view=$('scroll'), br=board.getBoundingClientRect(),vr=view.getBoundingClientRect();
 return br.width&&br.height?[(vr.left+view.clientWidth/2-br.left)*c.W/br.width,(vr.top+view.clientHeight/2-br.top)*c.H/br.height]:null;
}
function setSheet(id){active=id;resetTransient();zoom(1);render();status('Opened '+sheet().name+'.');}
const pinName=(p,i)=>{
 const k=p.type;
 return ({opamp:['non-inverting input','inverting input','output','positive supply','negative supply'],npn:['base','collector','emitter'],nmos:['gate','drain','source'],source:['positive','negative']}[k]?.[i])||('pin '+(i+1));
};
function xy(event){
 const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(board.getScreenCTM().inverse());
 return [Math.max(0,Math.min(c.W,c.snap(p.x))),Math.max(0,Math.min(c.H,c.snap(p.y)))];
}
function poly(p){return p.map(v=>v.join(',')).join(' ');}
function nearestPin(ev){
 const m=board.getScreenCTM(), s=sheet();
 if(!m)return null;
 let best=Infinity,winner=null;
 const margin=ev.pointerType==='touch'?22:15;
 for(const p of s.parts)for(let i=0;i<c.sym[p.type].pins.length;i++){
  if(start?.id===p.id&&start.i===i)continue;
  const pt=new DOMPoint(...c.pin(p,i)).matrixTransform(m);
  const dist=Math.hypot(ev.clientX-pt.x,ev.clientY-pt.y);
  if(dist<=margin&&dist<best){winner={id:p.id,i};best=dist;}
 }
 return winner;
}
function bumpPreview(){labelCache=null;}
function renderBoard(){
 const s=sheet();
 board.classList.toggle('cs-wiring',mode==='wire'||mode==='place');
 if(!labelCache&&!drag)labelCache=c.arrangedLabels(s);
 let html='<defs><pattern id="cs-dots" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="0" cy="0" r="1.25" fill="#c9dfec"/></pattern></defs><rect width="960" height="540" fill="#f9fcff"/><rect width="960" height="540" fill="url(#cs-dots)"/><rect x="20" y="20" width="920" height="500" fill="none" stroke="#c8dfed"/><text x="35" y="501" font-size="13" font-family="monospace" fill="#3d708e">'+e(s.name)+'</text>';
 if(!s.parts.length)html+='<text x="480" y="265" text-anchor="middle" font-size="19" fill="#5f7b8c">Pick a symbol to start drawing.</text>';
 for(const w of s.wires){
  const pts=poly(c.route(s,w)),chosen=selection?.type==='wire'&&selection.id===w.id;
  html+='<g data-wire="'+e(w.id)+'" role="button" tabindex="0" aria-label="Wire from '+e(s.parts.find(p=>p.id===w.a.id).ref)+' to '+e(s.parts.find(p=>p.id===w.b.id).ref)+'"><polyline points="'+pts+'" stroke="'+(chosen?'#1799db':'#314f60')+'" stroke-width="'+(chosen?4:2.25)+'" fill="none" stroke-linejoin="round"/><polyline points="'+pts+'" stroke="transparent" stroke-width="16" fill="none"/></g>';
 }
 for(const p of s.parts){
  const sym=c.sym[p.type],marked=selection?.type==='part'&&selection.id===p.id;
  const w=p.type==='note'?Math.max(110,Math.min(270,p.ref.length*7.5)):p.type==='opamp'?58:43;
  const h=p.type==='opamp'||p.type==='source'||p.rot%180!==0?46:p.type==='junction'?10:23;
  html+='<g data-part="'+e(p.id)+'" tabindex="0" role="button" aria-label="'+e([p.ref,sym.name,p.value].filter(Boolean).join(' '))+'" color="'+(marked?'#08699f':'#132d3e')+'"><rect x="'+(p.x-w)+'" y="'+(p.y-h)+'" width="'+(2*w)+'" height="'+(2*h)+'" rx="6" fill="'+(marked?'#dbf3ff':'transparent')+'" fill-opacity=".83" stroke="'+(marked?'#69b9e8':'none')+'"/>'+(drag?c.partPrimitives(p):(labelCache?.get(p.id)||c.partPrimitives(p))).map(c.svgItem).join('')+'</g>';
  if(mode==='wire')for(let i=0;i<sym.pins.length;i++){
   const [x,y]=c.pin(p,i),chosen=start?.id===p.id&&start.i===i,snapped=nearest?.id===p.id&&nearest.i===i;
   html+='<g data-pin="'+e(p.id)+'" data-pin-i="'+i+'" tabindex="0" role="button" aria-label="'+e(p.ref+' '+pinName(p,i))+'"><circle cx="'+x+'" cy="'+y+'" r="17" fill="transparent"/><circle cx="'+x+'" cy="'+y+'" r="'+(chosen||snapped?8:5)+'" fill="'+(chosen?'#126da5':snapped?'#48A8E8':'#e4f5ff')+'" stroke="#1676ac" stroke-width="2"/></g>';
  }
 }
 if(start&&cursor){
  const p=s.parts.find(x=>x.id===start.id);
  if(p)html+='<polyline points="'+poly(c.wirePath([c.pin(p,start.i),...corners,cursor],'straight'))+'" fill="none" stroke="#157fb4" stroke-width="2.5" stroke-dasharray="6 4" pointer-events="none"/>';
 }
 board.innerHTML=html;
}
function render(){
 bumpPreview();
 const s=sheet(), selected=current();
 if(solutionAt!==null&&solutionAt!==simulationSignature()){
  clearDC();$('simulation-status').textContent='Project or ΔR changed. Run DC analysis again.';
 }
 refreshPins();refreshResearchOptions();refreshLabelControls();refreshDrafts();
 $('zoom-selection').disabled=!(selected&&selection?.type==='part');
 $('ref').maxLength=selected?.type==='note'?96:32;
 $('value').maxLength=selected?.type==='note'?240:84;
 $('title').value=doc.title;
 $('sheet-tabs').replaceChildren(...doc.sheets.map(x=>{
  const b=document.createElement('button');b.type='button';b.dataset.sheet=x.id;b.textContent=x.name;b.setAttribute('aria-pressed',String(x.id===s.id));return b;
 }));
 $('count').textContent=s.parts.length+' symbols · '+s.wires.length+' wires';
 $('select').setAttribute('aria-pressed',String(mode==='select'));
 $('wire').setAttribute('aria-pressed',String(mode==='wire'));
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
 $('addsheet').disabled=$('dupesheet').disabled=doc.sheets.length>=20;
 for(const b of $('palette').children)b.setAttribute('aria-pressed',String(b.dataset.symbol===adding));
 $('properties').hidden=!selected;
 $('inspect').textContent=selected?(selection.type==='part'?c.sym[selected.type].name:'Wire · attached to both pins'):'Select a symbol or a wire.';
 $('ref-label').hidden=$('value-label').hidden=!selected||selection.type!=='part';
 $('copy').hidden=!selected||selection.type!=='part';
 $('rotate').hidden=$('rotate-45').hidden=$('rotation-angle').hidden=$('copy').hidden||selected.type==='note';
 $('rotation-angle').textContent=$('rotation-angle').hidden?'':selected.rot+'°';
 if(selected&&selection.type==='part'){$('ref').value=selected.ref;$('value').value=selected.value;$('value').maxLength=selected.type==='note'?84:40;}
 const nets=c.netIndex(doc);
 $('nets').replaceChildren(...(nets.size?[...nets].map(([name,at])=>{
  const p=document.createElement('span');p.className='cs-nrow';
  p.textContent=name+' · '+(at.size===1?doc.sheets.find(x=>x.id===at.keys().next().value).name:at.size+' sheets');return p;
 }):[document.createTextNode('Add a net label to name a connection.')]));
 renderBoard();
}
const symbolHelp=$('symbol-help'), symbolDescriptions=$('symbol-descriptions'), symbolGuide=$('symbol-guide');
let hoveredSymbol=null, focusedSymbol=null, describedSymbol=null, helpTimer;
function positionSymbolHelp(){
 if(!describedSymbol||symbolHelp.hidden)return;
 const rect=describedSymbol.getBoundingClientRect(), margin=8;
 if(rect.bottom<0||rect.top>innerHeight||!rect.width){symbolHelp.hidden=true;return;}
 const width=symbolHelp.offsetWidth, height=symbolHelp.offsetHeight;
 const left=Math.max(margin,Math.min(rect.left,innerWidth-width-margin));
 const top=rect.top-height-margin>=margin?rect.top-height-margin:Math.min(rect.bottom+margin,innerHeight-height-margin);
 symbolHelp.style.left=left+'px';symbolHelp.style.top=Math.max(margin,top)+'px';
}
function showSymbolHelp(button){
 clearTimeout(helpTimer);
 describedSymbol=button;
 symbolHelp.hidden=!button;
 if(!button)return;
 const symbol=c.sym[button.dataset.symbol];
 symbolHelp.firstElementChild.textContent=symbol.name;
 symbolHelp.lastElementChild.textContent=symbol.description;
 positionSymbolHelp();
}
function leaveSymbolHelp(){
 clearTimeout(helpTimer);
 helpTimer=setTimeout(()=>showSymbolHelp(hoveredSymbol||focusedSymbol),180);
}
symbolHelp.addEventListener('pointerenter',()=>clearTimeout(helpTimer));
symbolHelp.addEventListener('pointerleave',leaveSymbolHelp);
document.addEventListener('keydown',ev=>{
 if(ev.key==='Escape'&&!symbolHelp.hidden){
  hoveredSymbol=focusedSymbol=null;
  showSymbolHelp(null);
 }
});
window.addEventListener('scroll',positionSymbolHelp,true);
window.addEventListener('resize',positionSymbolHelp);
for(const [type,s] of Object.entries(c.sym)){
 const b=document.createElement('button');b.type='button';b.dataset.symbol=type;
 const descriptionId='cs-description-'+type;
 b.innerHTML='<span>'+e(s.prefix)+'</span>'+e(s.name);b.setAttribute('aria-label','Place '+s.name);
 b.setAttribute('aria-describedby',descriptionId);
 const description=document.createElement('span');
 description.id=descriptionId;description.textContent=s.description;
 symbolDescriptions.append(description);
 const term=document.createElement('dt'), detail=document.createElement('dd');
 term.textContent=s.name;detail.textContent=s.description;symbolGuide.append(term,detail);
 b.addEventListener('pointerenter',ev=>{
  if(ev.pointerType==='touch')return;
  hoveredSymbol=b;showSymbolHelp(b);
 });
 b.addEventListener('pointerleave',()=>{
  if(hoveredSymbol===b){hoveredSymbol=null;leaveSymbolHelp();}
 });
 b.addEventListener('focus',()=>{
  if(!b.matches(':focus-visible'))return;
  focusedSymbol=b;showSymbolHelp(b);
 });
 b.addEventListener('blur',()=>{
  if(focusedSymbol===b){focusedSymbol=null;leaveSymbolHelp();}
 });
 $('palette').append(b);
 $('mobile-symbol').append(new Option(s.name,type));
}
function beginPlacement(type){
 if(!Object.hasOwn(c.sym,type))return;
 clearMode();mode='place';adding=type;
 status('Tap the canvas to place '+c.sym[adding].name+'.');render();
 if(matchMedia('(max-width:940px)').matches)$('scroll').scrollIntoView({block:'center',behavior:'instant'});
}
$('palette').addEventListener('click',ev=>{const b=ev.target.closest('[data-symbol]');if(b)beginPlacement(b.dataset.symbol);});
$('mobile-symbol').onchange=ev=>{const type=ev.target.value;ev.target.value='';if(type)beginPlacement(type);};
$('sheet-tabs').addEventListener('click',e=>{const b=e.target.closest('[data-sheet]');if(b)setSheet(b.dataset.sheet);});
$('select').onclick=()=>{clearMode();render();status('Drag a symbol to move it.');};
$('wire').onclick=()=>{clearMode();mode='wire';selection=null;render();status('Choose the first blue pin.');};
$('fit').onclick=()=>zoom(1);
$('zoom').onclick=()=>zoom(scale+.5,canvasCenter());
$('zoom-out').onclick=()=>zoom(scale-.5,canvasCenter());
$('zoom-selection').onclick=()=>{
 const p=selection?.type==='part'?current():null;if(!p)return;
 zoom(Math.max(scale,2.5),[p.x,p.y]);status('Centered on '+p.ref+'.');
};
$('undo').onclick=()=>history(true);
$('redo').onclick=()=>history(false);
$('title').onchange=ev=>{const v=ev.target.value.trim();if(v&&v!==doc.title)change(()=>{doc.title=v;});else ev.target.value=doc.title;};
$('addsheet').onclick=()=>{
 const pre=snapshot(),s=c.blankSheet('Sheet '+(doc.sheets.length+1));doc.sheets.push(s);push(pre);setSheet(s.id);
};
$('dupesheet').onclick=()=>{
 const pre=snapshot(),s=clone(sheet());
 s.id=c.id();s.name=s.name.slice(0,37)+' copy';doc.sheets.push(s);push(pre);setSheet(s.id);status('Duplicated sheet as an editable copy.');
};
$('renamesheet').onclick=()=>{
 const name=window.prompt('Sheet name',sheet().name)?.trim().slice(0,42);
 if(name&&name!==sheet().name)change(()=>{sheet().name=name;});
};
function choose(type,id){if(type==='part'&&benchPick(id))return;selection={type,id};render();const p=current();if(p)status(type==='part'?p.ref+' selected.':'Wire selected.');}
function finishWire(endpoint){
 if(!start){start=endpoint;corners=[];const obj=sheet().parts.find(p=>p.id===endpoint.id);status('Start: '+obj.ref+'. Tap another pin to finish, or tap the grid for bends.');render();return;}
 if(start.id===endpoint.id&&start.i===endpoint.i){status('Choose a different pin.');return;}
 const duplicate=sheet().wires.some(w=>(w.a.id===start.id&&w.a.i===start.i&&w.b.id===endpoint.id&&w.b.i===endpoint.i)||(w.b.id===start.id&&w.b.i===start.i&&w.a.id===endpoint.id&&w.a.i===endpoint.i));
 if(duplicate){start=null;corners=[];cursor=null;render();status('Those pins are already connected.');return;}
 if(sheet().wires.length>=500){status('This sheet has reached 500 wires.');return;}
 change(()=>{sheet().wires.push({id:c.id(),a:start,b:endpoint,corners,routing:'straight'});start=null;corners=[];cursor=null;});
 status('Wire connected. Choose another pin to keep wiring.');
}
function hit(target,p){
 if(mode==='place'){
  const s=sheet();if(s.parts.length>=300){status('This sheet has reached 300 symbols.');return;}
  const o=c.freshPart(s,adding,...p);
  change(()=>{s.parts.push(o);clearMode();selection={type:'part',id:o.id};});
  status(o.ref+' placed. Edit its label and value in Selection.');
 }else if(mode==='wire'){
  const mark=target.closest('[data-pin]');
  if(mark)finishWire({id:mark.dataset.pin,i:Number(mark.dataset.pinI)});
  else if(start){if(corners.length>=50){status('Choose the end pin before adding more bends.');return;}corners.push(p);cursor=p;renderBoard();status(corners.length+' bends. Tap another blue pin to finish.');}
  else status('Tap a blue pin to start a wire.');
 }else{
  const w=target.closest('[data-wire]'),mark=target.closest('[data-part]');
  if(mark)choose('part',mark.dataset.part);else if(w)choose('wire',w.dataset.wire);else{selection=null;render();}
 }
}
function benchPick(id){
 const p=sheet().parts.find(x=>x.id===id);
 if(!window.circuitBenchProbePick||p?.type!=='net')return false;
 window.circuitBenchProbePick('n:'+p.ref.trim());return true;
}
board.addEventListener('pointerdown',ev=>{
 if(ev.button!==0)return;
 const mark=mode==='select'?ev.target.closest('[data-part]'):null;
 if(mark){
  if(benchPick(mark.dataset.part))return;
  const o=sheet().parts.find(p=>p.id===mark.dataset.part), p=xy(ev);
  selection={type:'part',id:o.id};drag={id:o.id,x:o.x,y:o.y,p,orig:snapshot(),changed:false};
  board.setPointerCapture(ev.pointerId);render();return;
 }
});
board.addEventListener('pointermove',ev=>{
 if(drag){
  const o=current(),p=xy(ev);if(!o)return;
  const [x,y]=c.safePos(drag.x+p[0]-drag.p[0],drag.y+p[1]-drag.p[1]);
  if(o.x!==x||o.y!==y){drag.changed=true;o.x=x;o.y=y;renderBoard();}
 }else if(mode==='wire'){
  const next=nearestPin(ev),before=nearest;
  nearest=next;
  if(start){
   const p=next&&sheet().parts.find(p=>p.id===next.id);cursor=p?c.pin(p,next.i):xy(ev);
  }
  if(start||before?.id!==next?.id||before?.i!==next?.i)renderBoard();
 }
});
board.addEventListener('pointerleave',()=>{if(nearest){nearest=null;renderBoard();}});
board.addEventListener('pointerup',ev=>{
 if(ev.button!==0)return;
 if(drag){const pre=drag.orig,changed=drag.changed;drag=null;if(changed)push(pre);render();status(changed?'Moved symbol; connected wires follow its pins.':'Symbol selected.');return;}
 if(mode==='wire'){
  const end=nearestPin(ev);
  nearest=null;
  if(end){finishWire(end);return;}
 }
 hit(ev.target,xy(ev));
});
board.addEventListener('pointercancel',()=>{if(drag){doc=drag.orig.doc;drag=null;render();}});
board.addEventListener('keydown',ev=>{
 if(ev.key==='Enter'||ev.key===' '){
  const p=ev.target.closest('[data-part]'),w=ev.target.closest('[data-wire]'),pin=ev.target.closest('[data-pin]');
  if(pin||p||w){
   ev.preventDefault();
   const target=pin?{id:pin.dataset.pin,i:pin.dataset.pinI}:null;
   hit(ev.target,[480,270]);
   if(target)[...board.querySelectorAll('[data-pin]')].find(n=>n.dataset.pin===target.id&&n.dataset.pinI===target.i)?.focus({preventScroll:true});
  }
 }
 if(ev.key.startsWith('Arrow')&&mode==='select'&&selection?.type==='part'){
  ev.preventDefault();const o=current();if(!o)return;
  const [dx,dy]=({ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]})[ev.key]||[0,0];
  change(()=>{[o.x,o.y]=c.safePos(o.x+dx,o.y+dy);});[...board.querySelectorAll('[data-part]')].find(el=>el.dataset.part===o.id)?.focus();
 }
});
function field(key,v){const o=current();if(o&&selection.type==='part'&&o[key]!==v)change(()=>{o[key]=v;});}
$('ref').onchange=ev=>field('ref',ev.target.value.trim());
$('value').onchange=ev=>field('value',ev.target.value.trim());
function rotateBy(angle){
 const o=current();if(selection?.type!=='part'||!o||o.type==='note')return;
 change(()=>{o.rot=(o.rot+angle)%360;});status(o.ref+' rotated to '+o.rot+'°.');
}
$('rotate').onclick=()=>rotateBy(90);
$('rotate-45').onclick=()=>rotateBy(45);
$('copy').onclick=()=>{
 const o=current(),s=sheet();if(!o||selection.type!=='part'||s.parts.length>=300)return;
 change(()=>{const p=c.freshPart(s,o.type,o.x+50,o.y+60);p.rot=o.rot;p.value=o.value;if(o.labelOffsets)p.labelOffsets=clone(o.labelOffsets);if(o.type==='net')p.ref=o.ref;s.parts.push(p);selection={type:'part',id:p.id};});
};
$('delete').onclick=()=>{
 const o=current(),s=sheet();if(!o)return;
 change(()=>{if(selection.type==='part'){s.parts=s.parts.filter(p=>p.id!==o.id);s.wires=s.wires.filter(w=>w.a.id!==o.id&&w.b.id!==o.id);}else s.wires=s.wires.filter(w=>w.id!==o.id);selection=null;});
 status('Deleted. Use Undo to restore it.');
};
document.addEventListener('keydown',ev=>{
 if(document.getElementById('circuit').hidden||ev.target.closest?.('input, textarea, select'))return;
 const k=ev.key.toLowerCase();
 if(k==='escape'){clearMode();selection=null;render();status('Selection cleared.');}
 else if(k==='delete'&&selection){ev.preventDefault();$('delete').click();}
 else if(k==='z'&&(ev.ctrlKey||ev.metaKey)){ev.preventDefault();history(!ev.shiftKey);}
});
function rawReplace(d,{activeSheet,restoreZoom,adoptRevision}={}){
 const pre=snapshot();doc=c.valid(d);active=doc.sheets.some(s=>s.id===activeSheet)?activeSheet:doc.sheets[0].id;
 fromShared=false;
 if(adoptRevision){baseRevision=adoptRevision;storageNotice('');}
 push(pre,!adoptRevision);setSheet(active);if(Number.isFinite(restoreZoom))zoom(restoreZoom);
}
function hasDraft(d){
 return d.title!=='Untitled circuit'||d.sheets.length>1||d.sheets.some(s=>s.parts.length||s.wires.length);
}
function readBackups(){
 try{
  const entries=JSON.parse(localStorage.getItem(backupKey));
  return Array.isArray(entries)?entries.slice(0,backupMax).filter(entry=>{
   try{return entry&&typeof entry.id==='string'&&Number.isFinite(entry.time)&&c.valid(entry.doc);}
   catch{return false;}
  }):[];
 }catch{return [];}
}
function refreshDrafts(){
 const list=$('recent-list'), entries=readBackups();
 try{
  const seen=new Set(entries.map(x=>JSON.stringify(x.doc)));
  const other=draftStore.recoveries().filter(x=>{
   const key=JSON.stringify(x.doc);if(seen.has(key))return false;seen.add(key);return true;
  });
  entries.unshift(...other.map(x=>({...x,id:x.revision,separate:true})));
 }catch{}
 list.replaceChildren(...entries.map(entry=>{
  const li=document.createElement('li'),b=document.createElement('button'),sub=document.createElement('small');
  b.type='button';b.className='cs-light';b.textContent=entry.doc.title+(entry.separate?' (recovery copy)':'');b.onclick=async()=>{
   if(!await switchProject(entry.doc,{activeSheet:entry.active,restoreZoom:entry.zoom}))return;
   $('recent').open=false;$('preview-status').textContent='Restored '+entry.doc.title+'.';
  };
  sub.textContent=new Date(entry.time).toLocaleString();li.append(b,sub);return li;
 }));
 $('recent-empty').hidden=entries.length>0;
}
function protectDraft(){
 const next=[],now=Date.now();
 if(hasDraft(doc))next.push({id:c.id(),doc:clone(doc),active,zoom:scale,time:now});
 if(fromShared)try{
  const entry=draftStore.read(),stored=entry?.doc;
  if(stored&&hasDraft(stored)&&JSON.stringify(stored)!==JSON.stringify(doc))next.push({id:c.id(),doc:stored,active:entry.active,zoom:entry.zoom,time:now});
 }catch{}
 const seen=new Set(),kept=[];
 for(const a of [...next,...readBackups()]){
  const key=JSON.stringify(a.doc);if(!seen.has(key)){seen.add(key);kept.push(a);}
 }
 localStorage.setItem(backupKey,JSON.stringify(kept.slice(0,backupMax)));
}
let switchPending=false;
function decideSwitch(next){
 const dialog=$('replace-dialog'),form=dialog.querySelector('form'),warning=$('backup-status');
 $('replace-desc').textContent='Switch from “'+doc.title+'” to “'+next.title+'”? Your current project will be kept in Recent drafts if browser storage is available.';
 warning.textContent='';$('switch-no-backup').hidden=true;
 return new Promise(resolve=>{
  let pick='cancel';
  const finish=()=>{form.removeEventListener('submit',submit);resolve(pick);};
  const submit=ev=>{
   ev.preventDefault();const action=ev.submitter?.value||'cancel';
   if(action==='cancel'||action==='discard'){pick=action;dialog.close();return;}
   if(action==='save'){
    try{saveProject();}catch(err){warning.textContent='Could not save the project file. '+err.message;return;}
   }
   try{protectDraft();}
   catch{
    warning.textContent='Browser storage could not keep a recovery copy. Save a project file before choosing to switch without a backup.';
    $('switch-no-backup').hidden=false;return;
   }
   pick=action;dialog.close();
  };
  form.addEventListener('submit',submit);
  dialog.addEventListener('close',finish,{once:true});
  dialog.showModal();
 });
}
async function switchProject(next,settings={}){
 c.valid(next);
 if(switchPending)return false;
 switchPending=true;
 try{
  let guard=hasDraft(doc);
  if(fromShared){try{const stored=draftStore.read()?.doc;guard=guard||!!(stored&&hasDraft(stored));}catch{}}
  const action=guard?await decideSwitch(next):'blank';
  if(action==='cancel')return false;
  if(settings.adoptRevision){
   let latest;try{latest=draftStore.read();}catch{storageNotice(diskError);return false;}
   if(latest?.revision!==settings.adoptRevision){storageNotice('The saved draft changed again. Choose Open saved draft to load the newest version.',true);return false;}
  }
  rawReplace(next,settings);
  if(action==='backup'||action==='save')$('preview-status').textContent='Previous project is in Recent drafts.';
  return true;
 }finally{switchPending=false;}
}
$('example').onclick=async()=>{if(await switchProject(c.sample()))status('Loaded the two-sheet memristive readout.');};
$('new').onclick=async()=>{if(await switchProject(c.blank()))status('Created a blank project.');};
$('open').onclick=()=>$('file').click();
const importLimit=4*1024*1024;
async function openJSON(json){
 if(new Blob([json]).size>importLimit)throw Error('Project exceeds 4 MiB.');
 let data;try{data=JSON.parse(json);}catch{throw Error('The project JSON is incomplete or invalid.');}
 const p=c.valid(data?.schema===1&&data.tool==='circuit'?data.inputs?.project:data);
 if(!await switchProject(p))return null;return 'Opened '+doc.title+' ('+doc.sheets.length+' sheets).';
}
$('file').onchange=async ev=>{
 const f=ev.target.files?.[0];if(!f)return;
 try{if(f.size>importLimit)throw Error('Project exceeds 4 MiB.');const message=await openJSON(await f.text());if(message)status(message);}
 catch(err){status('Could not open project. '+err.message);$('preview-status').textContent=err.message;}
 finally{ev.target.value='';}
};
$('open-paste').onclick=async()=>{
 try{const message=await openJSON($('paste-json').value);if(message){$('project-import').open=false;status(message);}}
 catch(err){$('preview-status').textContent=err.message;}
};
$('strain-example').onclick=async()=>{
 const b=$('strain-example');b.disabled=true;
 try{
  const result=await fetch(new URL('garden-v1.3.0-strain-gauge.circuit.json',assetRoot));
  if(!result.ok)throw Error('Could not load the example.');
  const message=await openJSON(await result.text());if(message)status(message);
 }catch(err){$('preview-status').textContent=err.message;}finally{b.disabled=false;}
};
$('diamond-example').onclick=async()=>{
 try{
  const response=await fetch(new URL('wheatstone-diamond.circuit.json',assetRoot));
  if(!response.ok)throw Error('Could not load the diamond bridge.');
  const message=await openJSON(await response.text());if(message)status(message);
 }catch(err){$('preview-status').textContent=err.message;}
};
$('insert-block').onclick=()=>{
 if(doc.sheets.length>=20){$('preview-status').textContent='This project already has 20 sheets.';return;}
 const kind=$('block-type').value,newProject=preview.block(c,kind),s=newProject.sheets[0],n=doc.sheets.length+1;
 s.name=n+' · '+s.name;
 for(const p of s.parts)if(p.type==='net')p.ref='S'+n+'_'+p.ref;
 const before=snapshot();doc.sheets.push(s);push(before);setSheet(s.id);
 $('preview-status').textContent='Inserted '+s.name+' with '+s.parts.length+' symbols and '+s.wires.length+' connected wires.';
};
$('bridge-example').onclick=async()=>{
 if(await switchProject(preview.block(c,'bridge')))status('Loaded a quarter bridge with four resistors and editable ΔR.');
};
let pinListFor=null,pinChoices=[];
function refreshPins(){
 const s=sheet(),signature=JSON.stringify([s.id,...s.parts.map(p=>[p.id,p.ref,p.type])]);
 if(pinListFor===signature)return;
 pinListFor=signature;pinChoices=s.parts.flatMap(p=>c.sym[p.type].pins.map((_,i)=>({id:p.id,i,label:p.ref+' · '+pinName(p,i)})));
 for(const [id,label] of [['pin-start','Choose start pin'],['pin-end','Choose end pin']]){
  const el=$(id),old=el.value;el.replaceChildren(new Option(label,''),...pinChoices.map((p,i)=>new Option(p.label,String(i))));
  if([...el.options].some(o=>o.value===old))el.value=old;
 }
}
$('pin-connect').onclick=()=>{
 const a=$('pin-start').value,b=$('pin-end').value;
 if(a===''||b===''||a===b){status('Choose two different pins first.');return;}
 clearMode();mode='wire';finishWire({id:pinChoices[Number(a)].id,i:pinChoices[Number(a)].i});
 finishWire({id:pinChoices[Number(b)].id,i:pinChoices[Number(b)].i});
 if(start===null){clearMode();render();}
};
function simulationSignature(){return JSON.stringify(doc)+'|'+$('delta').value;}
$('delta').oninput=()=>{
 if(solutionAt!==null){clearDC();$('simulation-status').textContent='ΔR changed. Run DC analysis again.';}
 invalidateResearch();
};
const magnitude=(x,suffix)=>x===undefined?'Not connected to a modeled node':(Math.abs(x)<1e-12?0:Number(x.toPrecision(7)))+' '+suffix;
function appendTable(parent,heading,headers,rows){
 const h=document.createElement('h4');h.textContent=heading;parent.append(h);
 const wrapper=document.createElement('div');wrapper.className='cs-preview-scroll';wrapper.tabIndex=0;wrapper.setAttribute('role','region');wrapper.setAttribute('aria-label',heading);
 const table=document.createElement('table'),thead=table.createTHead(),line=thead.insertRow();
 for(const label of headers){const th=document.createElement('th');th.scope='col';th.textContent=label;line.append(th);}
 const body=table.createTBody();
 for(const row of rows){const tr=body.insertRow();for(const value of row)tr.insertCell().textContent=value;}
 wrapper.append(table);parent.append(wrapper);
}
$('simulate').onclick=()=>{
 const target=$('simulation-results'),message=$('simulation-status');clearDC();
 try{
  if(!$('delta').validity.valid)throw Error('Enter a valid resistance change in ohms.');
  const delta=Number($('delta').value),r=preview.analyze(c,doc,delta);
  solutionAt=simulationSignature();
  message.textContent=r.warnings.length?r.warnings.join(' '):'DC operating point solved across '+doc.sheets.length+' sheet(s).';
  const map=new Map(r.nodes.map(n=>[n.name,n.v]));
  populateProbe(r.nodes);
  const p=map.get('BRIDGE_P')??map.get('B+'),n=map.get('BRIDGE_N')??map.get('B−');
  if(Number.isFinite(p)&&Number.isFinite(n)){
   const summary=document.createElement('p');summary.className='cs-preview-result';
   summary.textContent='Bridge differential (P − N): '+magnitude((p-n)*1000,'mV');
   const out=map.get('VDIFF');
   if(Number.isFinite(out))summary.textContent+=' · Amplifier output: '+magnitude(out,'V');
   if(Number.isFinite(out)&&Math.abs(p-n)>1e-9&&!r.warnings.length)summary.textContent+=' · Model gain: '+magnitude(out/(p-n),'V/V');
   target.append(summary);
  }
  appendTable(target,'Node voltages',['Node','Voltage'],r.nodes.map(n=>[n.name,magnitude(n.v,'V')]));
  const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Branch currents and power';details.append(summary);
  appendTable(details,'Branch measurements',['Sheet','Part','Pin 1 to pin 2','Current','Power absorbed'],
   r.currents.map(n=>[n.sheet,n.name,magnitude(n.v,'V'),magnitude(n.i,'A'),magnitude(n.power,'W')]));
  target.append(details);
 }catch(err){
  const isLif=doc.sheets.some(x=>x.id==='membrane'&&x.parts.some(p=>p.id==='qreset'&&p.type==='nmos'))&&doc.sheets.some(x=>x.id==='event');
  if(isLif&&err.message.includes('No DC model')){
   message.textContent='The LIF reset switch uses the transient model, not the DC solver.';
   $('go-lif').hidden=false;
  }else message.textContent=err.message;
 }
};
$('go-lif').onclick=()=>{
 const panel=$('lif-panel');panel.open=true;
 $('lif-run').focus({preventScroll:true});panel.scrollIntoView({block:'start'});
};
function fileName(s){return s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,75)||'circuit';}
function download(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function saveProject(){download(new Blob([JSON.stringify({...doc,toolVersion:c.provenance().toolVersion,provenance:c.provenance()},null,2)],{type:'application/json'}),fileName(doc.title)+'.json');}
$('save').onclick=()=>{saveProject();status('Saved an editable project file.');};
$('download-memory').onclick=$('save').onclick;
$('open-stored').onclick=async()=>{
 try{
  const x=draftStore.read();if(!x)throw Error('No stored draft was found.');
  if(await switchProject(x.doc,{activeSheet:x.active,restoreZoom:x.zoom,adoptRevision:x.revision}))status('Opened the saved draft.');
 }catch(err){storageNotice(err.message);}
};
$('pdf').onclick=()=>{download(new Blob([c.pdfFile(doc)],{type:'application/pdf'}),fileName(doc.title)+'.pdf');status('Exported '+doc.sheets.length+' sheet'+(doc.sheets.length===1?'':'s')+' as a vector PDF.');};
$('jpg').onclick=async()=>{
 const idx=doc.sheets.indexOf(sheet()),name=fileName(doc.title+'-'+sheet().name),url=URL.createObjectURL(new Blob([c.svgFile(doc,idx)],{type:'image/svg+xml;charset=utf-8'}));
 const image=new Image();$('jpg').disabled=true;
 try{
  image.src=url;await image.decode();
  const canvas=document.createElement('canvas');canvas.width=2880;canvas.height=1620;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const blob=await new Promise(res=>canvas.toBlob(res,'image/jpeg',.97));if(!blob)throw Error();
  download(blob,name+'.jpg');status('Exported current sheet as a 2880 × 1620 JPEG.');
 }catch{status('JPEG export failed in this browser. Try PDF.');}
 finally{URL.revokeObjectURL(url);$('jpg').disabled=false;}
};
const sharedProject=d=>{
 const x=c.valid(d);
 return {version:x.version,title:x.title,sheets:x.sheets.map(s=>({id:s.id,name:s.name,
  parts:s.parts.map(({id,type,x,y,ref,value,rot,labelOffsets})=>({id,type,x,y,ref,value,rot,...(labelOffsets?{labelOffsets}:{})})),
  wires:s.wires.map(({id,a,b,corners,routing})=>({id,a:{id:a.id,i:a.i},b:{id:b.id,i:b.i},corners:corners.map(([x,y])=>[x,y]),...(routing?{routing}:{})}))
 }))};
};
(window.GardenRunAdapters??={}).circuit={
 capture(){return {project:sharedProject(doc),activeSheet:active,zoom:scale,analysis:captureAnalysis()};},
 async restore(state){
  const d=sharedProject(state?.project);
  if(!d.sheets.some(s=>s.id===state.activeSheet)||typeof state.zoom!=='number'||!Number.isFinite(state.zoom)||state.zoom<1||state.zoom>3)throw Error('Invalid Circuit Studio run.');
   const analysis=validatedAnalysis(state.analysis);
   clearDC();invalidateResearch();
  fromShared=true;doc=d;active=state.activeSheet;undo=[];redo=[];resetTransient();zoom(state.zoom);render();
   if(!storageFault)storageNotice('');
   if(analysis)await restoreAnalysis(analysis);
  status('Opened a shared project. Save an editable project file to keep your changes.');
 }
};
function refreshLabelControls(){
 const part=selection?.type==='part'?current():null, el=$('label-controls');
 const applicable=part&&!['note','gnd','junction'].includes(part.type)&&(part.ref||part.value);
 el.hidden=!applicable;
 if(!applicable)return;
 const kind=$('label-kind');
 kind.options[0].disabled=!part.ref;
 kind.options[1].disabled=!part.value;
 if(kind.selectedOptions[0]?.disabled)kind.value=part.ref?'ref':'value';
 const [x,y]=part.labelOffsets?.[kind.value]||[0,0];
 $('label-x').value=x;$('label-y').value=y;
}
$('label-kind').onchange=refreshLabelControls;
$('label-apply').onclick=()=>{
 const p=selection?.type==='part'?current():null;if(!p)return;
 const inputs=[$('label-x'),$('label-y')];
 if(inputs.some(f=>!f.checkValidity()||f.value==='')){status('Enter both label offsets between −400 and 400.');return;}
 const offsets=inputs.map(f=>Number(f.value));
 change(()=>{p.labelOffsets={...p.labelOffsets,[$('label-kind').value]:offsets};});
 status('Moved the label only. The canvas, PDF and JPEG use this position.');
};
$('label-reset').onclick=()=>{
 const p=selection?.type==='part'?current():null,k=$('label-kind').value;
 if(!p?.labelOffsets?.[k])return;
 change(()=>{delete p.labelOffsets[k];if(!Object.keys(p.labelOffsets).length)delete p.labelOffsets;});
 status('Restored automatic placement for that label.');
};
function options(el,choices,preferred){
 const old=el.value;
 el.replaceChildren(...choices.map(({key,label})=>new Option(label,key)));
 const use=choices.some(x=>x.key===old)?old:preferred;
 if(choices.some(x=>x.key===use))el.value=use;
}
function clearDC(){
 solutionAt=null;dcNodes=null;$('simulation-results').replaceChildren();$('dc-probe').hidden=true;$('go-lif').hidden=true;
}
function populateProbe(nodes){
 dcNodes=nodes.filter(n=>Number.isFinite(n.v)&&Number.isInteger(n.nodeId));
 const [p,m]=c.suggestProbe(dcNodes,[$('probe-plus'),$('probe-minus')].map(el=>el.selectedOptions[0]?.textContent));
 const names=dcNodes.map((n,i)=>({key:String(i),label:n.name}));
 for(const [id,preferred] of [['probe-plus',p],['probe-minus',m]]){
  const el=$(id);el.replaceChildren();options(el,names,names.find(x=>x.label===preferred)?.key);
  el.disabled=p===undefined||m===undefined;
 }
 $('dc-probe').hidden=false;showProbe();
}
function showProbe(){
 if(!dcNodes)return;
 const p=dcNodes[Number($('probe-plus').value)],m=dcNodes[Number($('probe-minus').value)];
 if(!p||!m||p.nodeId===m.nodeId){
  $('probe-result').textContent='Choose two electrically distinct nodes to measure voltage.';return;
 }
 $('probe-result').textContent=p.name+' − '+m.name+': '+magnitude(p.v-m.v,'V')+
  ' · Common mode: '+magnitude((p.v+m.v)/2,'V');
}
$('probe-plus').onchange=$('probe-minus').onchange=showProbe;
const lab=window.CircuitLabModel;
let circuitAssetReference=null,optionsKey=null;
function refreshResearchOptions(){
 const key=JSON.stringify(doc);
 if(key===optionsKey)return;
 optionsKey=key;
 if(researchSignature!==null)invalidateResearch();
 const {nodes,sources}=lab.acOptions(c,doc);
 const want=(list,preferred,fallback)=>list.find(x=>x.label===preferred)?.key??fallback;
 options($('ac-drive'),sources,sources.find(s=>s.label.endsWith(' / V3'))?.key);
 options($('ac-plus'),nodes,want(nodes,'ADC_DP',nodes[1]?.key??'g'));
 options($('ac-minus'),nodes,want(nodes,'ADC_DN','g'));
}
function invalidateResearch(){
 if(researchSignature===null)return;
 $('ac-result').replaceChildren();$('lif-result').replaceChildren();
 $('ac-status').textContent='Inputs changed. Run a new sweep.';
 $('lif-status').textContent='Inputs changed. Run the transient again.';
 $('ac-csv').disabled=true;lastSweep=null;lastTransient=null;researchSignature=null;
}
async function loadResearchFile(kind){
 const response=await fetch(new URL(kind==='optical'?'garden-v1.3.0-optical.circuit.json':'garden-v1.3.0-lif.circuit.json',assetRoot));
 if(!response.ok)throw Error('The research file could not be loaded.');
 return response.text();
}
for(const [id,kind] of [['optical-bench','optical'],['lif-bench','lif']])$(id).onclick=async()=>{
 const b=$(id);b.disabled=true;
 try{
  const raw=await loadResearchFile(kind);
  const message=await openJSON(raw);
  if(!message)return;
  if(kind==='lif')circuitAssetReference=JSON.parse(raw);
  if(kind==='optical'){
   const opts=lab.acOptions(c,doc);
   $('ac-drive').value=opts.sources.find(x=>x.label.endsWith(' / V3'))?.key||'';
   $('ac-plus').value='n:ADC_DP';$('ac-minus').value='n:ADC_DN';
  }
  status(message);
 }catch(err){$('preview-status').textContent=err.message;}
 finally{b.disabled=false;}
};
function plot(parent,data,options){
 const {xlabel,ylabel,y2label,threshold,log=false,points=[]}=options;
 const W=680,H=230,L=66,R=28,T=18,B=44;
 const mapX=log?Math.log10:x=>x;
 const ax=data.map(q=>mapX(q[0])),ay=data.map(q=>q[1]);
 if(Number.isFinite(threshold))ay.push(threshold);
 const [xmin,xmax]=[Math.min(...ax),Math.max(...ax)];
 let [ymin,ymax]=[Math.min(...ay),Math.max(...ay)];
 const span=Math.max(1e-10,ymax-ymin);ymin-=span*.08;ymax+=span*.08;
 const X=x=>L+(mapX(x)-xmin)/(xmax-xmin||1)*(W-L-R),Y=y=>T+(ymax-y)/(ymax-ymin||1)*(H-T-B);
 const node=(name,a={})=>{const n=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(a))n.setAttribute(k,v);return n;};
 const svg=node('svg',{viewBox:'0 0 '+W+' '+H,role:'img','aria-label':ylabel+' versus '+xlabel});
 const tx=(x,y,text,align='middle')=>{const n=node('text',{x,y,'text-anchor':align,fill:'#234c65','font-size':13});n.textContent=text;svg.append(n);};
 for(let i=0;i<=4;i++){
  const y=ymin+(ymax-ymin)*i/4,sy=Y(y),v=xmin+(xmax-xmin)*i/4;
  const x=log?10**v:v,sx=X(x);
  svg.append(node('line',{x1:L,y1:sy,x2:W-R,y2:sy,stroke:'#dcebf5'}),node('line',{x1:sx,y1:T,x2:sx,y2:H-B,stroke:'#dcebf5'}));
  tx(L-6,sy+4,Number(y.toPrecision(3)),'end');tx(sx,H-B+17,Number(x.toPrecision(3)));
 }
 if(Number.isFinite(threshold))svg.append(node('line',{x1:L,x2:W-R,y1:Y(threshold),y2:Y(threshold),stroke:'#aa5a28','stroke-dasharray':'5 4'}));
 if(threshold!==undefined)for(const x of points)svg.append(node('circle',{cx:X(x),cy:Y(threshold),r:4,fill:'#ab4d23'}));
 const d=data.map(([x,y],i)=>(i?'L':'M')+X(x).toFixed(2)+' '+Y(y).toFixed(2)).join(' ');
 svg.append(node('path',{d,fill:'none',stroke:'#146da7','stroke-width':2.1}));
 tx((L+W-R)/2,H-5,xlabel);tx(L,T-4,ylabel,'start');
 parent.append(svg);
 if(y2label){const p=document.createElement('p');p.textContent=y2label;parent.append(p);}
}
for(const id of ['ac-drive','ac-plus','ac-minus','ac-start','ac-stop','ac-gbw','ac-noise','lif-hold','lif-ron','lif-duration'])$(id).onchange=invalidateResearch;
$('ac-run').onclick=()=>{
 const target=$('ac-result'),msg=$('ac-status');target.replaceChildren();$('ac-csv').disabled=true;lastSweep=null;
 try{
  const r=lab.ac(c,preview,doc,{drive:$('ac-drive').value,plus:$('ac-plus').value,minus:$('ac-minus').value,
   f0:Number($('ac-start').value),f1:Number($('ac-stop').value),gbw:Number($('ac-gbw').value)*1e6,noise:$('ac-noise').checked,delta:Number($('delta').value)});
  lastSweep=r;researchSignature=simulationSignature();$('ac-csv').disabled=false;
  const reference=c.acSweepReference(r),peak=Math.max(...r.map(p=>p.mag));
  const start='Sweep-start gain: '+magnitude(r[0].db,'dB')+' at '+magnitude(r[0].f,'Hz')+'.';
  const crossing=reference
   ? ' −3 dB relative to sweep start (threshold '+magnitude(reference.threshold,'dB')+'): '+
     (reference.crossing?'first downward crossing at approximately '+magnitude(reference.crossing,'Hz')+'.':'no downward crossing in the sweep.')
   : ' The sweep-start gain is at the numerical floor; no relative crossing is reported.';
  msg.textContent=r.length+' frequencies. '+start+crossing+' This does not determine a DC or passband-referenced cutoff.'+
   ' Peak magnitude: '+magnitude(peak,'V/V')+'.'+(r[0].noise===null?'':' Sweep-start resistor noise: '+magnitude(r[0].noise*1e9,'nV/√Hz')+'.');
  plot(target,r.map(o=>[o.f,o.db]),{xlabel:'Frequency (Hz, log scale)',ylabel:'Differential response (dB)',log:true,
   ...(reference?.crossing?{threshold:reference.threshold,points:[reference.crossing]}:{})});
 }catch(err){msg.textContent=err.message;}
};
$('ac-csv').onclick=()=>{
 if(!lastSweep)return;
 const csv=['frequency_hz,magnitude_v_per_v,gain_db,phase_deg,resistor_noise_v_per_sqrt_hz',...lastSweep.map(o=>[o.f,o.mag,o.db,o.phase,o.noise??''].join(','))].join('\n');
 download(new Blob([csv],{type:'text/csv;charset=utf-8'}),fileName(doc.title)+'-ac.csv');
};
$('lif-run').onclick=async()=>{
 const target=$('lif-result'),msg=$('lif-status'),btn=$('lif-run');target.replaceChildren();lastTransient=null;btn.disabled=true;
 const snapshot=simulationSignature();
 try{
  circuitAssetReference||=JSON.parse(await loadResearchFile('lif'));
  if(snapshot!==simulationSignature())return;
  const r=lab.lif(c,preview,doc,circuitAssetReference,{holdMs:Number($('lif-hold').value),ron:Number($('lif-ron').value),durationMs:Number($('lif-duration').value)});
  researchSignature=snapshot;lastTransient=r;
  msg.textContent='Membrane τ: '+magnitude(r.tau*1000,'ms')+' · Reset-open fixed point: '+magnitude(r.vInf,'V')+' · '+r.spikes.length+' spike(s) in view.'+
   (r.hz?' Predicted sustained rate: '+magnitude(r.hz,'Hz')+'.':' No sustained firing at this drive.');
  plot(target,r.wave.map(o=>[o.t,o.v]),{xlabel:'Time (ms)',ylabel:'Membrane voltage (V)',threshold:r.vt,points:r.spikes});
 }catch(err){msg.textContent=err.message;}finally{btn.disabled=false;}
};
const analysisFields=['delta','ac-drive','ac-plus','ac-minus','ac-start','ac-stop','ac-gbw','lif-hold','lif-ron','lif-duration'];
function captureAnalysis(){
 return {fields:Object.fromEntries(analysisFields.map(id=>[id,$(id).value])),resistorNoise:$('ac-noise').checked,
  ran:{dc:solutionAt!==null,ac:lastSweep!==null,lif:lastTransient!==null},
  probe:[$('probe-plus'),$('probe-minus')].map(x=>x.selectedOptions[0]?.textContent||'')};
}
function validatedAnalysis(a){
 if(a===undefined)return null;
 if(!a||!a.fields||!a.ran||typeof a.resistorNoise!=='boolean'||!Array.isArray(a.probe)||a.probe.length!==2||
  a.probe.some(x=>typeof x!=='string'||x.length>200)||
  analysisFields.some(id=>typeof a.fields[id]!=='string'||a.fields[id].length>250)||
  ['dc','ac','lif'].some(id=>typeof a.ran[id]!=='boolean'))throw Error('Invalid Circuit Studio analysis settings.');
 return a;
}
async function restoreAnalysis(a){
 for(const id of analysisFields){
  const el=$(id),value=a.fields[id];
  if(el.tagName!=='SELECT'||[...el.options].some(x=>x.value===value))el.value=value;
 }
 $('ac-noise').checked=a.resistorNoise;
 if(a.ran.dc){
  $('simulate').onclick();
  for(const [i,id] of ['probe-plus','probe-minus'].entries()){
   const el=$(id);const found=[...el.options].find(o=>o.textContent===a.probe[i]);
   if(found)el.value=found.value;
  }
  showProbe();
 }
 if(a.ran.ac){$('ac-panel').open=true;$('ac-run').onclick();}
 if(a.ran.lif){$('lif-panel').open=true;await $('lif-run').onclick();}
}
window.CircuitBenchEditor={
 project:()=>clone(doc),
 open:async project=>Boolean(await openJSON(JSON.stringify(project))),
 pick(fn){window.circuitBenchProbePick=fn;},
 showBoard:()=>board.scrollIntoView({block:'center',behavior:'instant'})
};
zoom(1);render();
if(storageFault)storageNotice('Browser storage is unavailable or the saved draft could not be read. Download your project to keep your work.');
})();

}
