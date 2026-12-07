// Circuit Studio: schematic model, export, and editor UI.
((r,f)=>{const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else r.CircuitStudio=a;})(globalThis,()=>{
'use strict';
const W=960,H=540,GRID=10, TOOL_TITLE='Circuit Studio', TOOL_VERSION='1.1.0', TOOL_URL='https://bgeckoresearch.github.io/garden-v1.1.0.html#circuit';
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
function transform(x,y,r){
  return r===90?[-y,x]:r===180?[-x,-y]:r===270?[y,-x]:[x,y];
}
function pin(part,index){
  const [dx,dy]=transform(...sym[part.type].pins[index],part.rot);
  return [part.x+dx,part.y+dy];
}
function route(sheet,wire){
  const a=sheet.parts.find(p=>p.id===wire.a.id),b=sheet.parts.find(p=>p.id===wire.b.id);
  return elbows([pin(a,wire.a.i),...wire.corners,pin(b,wire.b.i)]);
}
function elbows(points){
  const out=[points[0]];
  for(const p of points.slice(1)){
    const q=out.at(-1);
    if(p[0]!==q[0]&&p[1]!==q[1])out.push([p[0],q[1]]);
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
  if(p.type==='note'){if(p.ref)out.push(text(p.x,p.y,p.ref,17,'middle',true));if(p.value)out.push(text(p.x,p.y+20,p.value,14));return out;}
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
   if(!p||!key(p.id)||parts.has(p.id)||!Object.hasOwn(sym,p.type)||!xy(p.x,0,W)||!xy(p.y,0,H)||!str(p.ref,32)||!str(p.value,84)||![0,90,180,270].includes(p.rot))fail();
   parts.set(p.id,p);
  }
  const end=p=>p&&parts.has(p.id)&&Number.isInteger(p.i)&&p.i>=0&&p.i<sym[parts.get(p.id).type].pins.length;
  for(const w of s.wires){
   if(!w||!key(w.id)||wires.has(w.id)||!end(w.a)||!end(w.b)||!Array.isArray(w.corners)||w.corners.length>50||w.corners.some(q=>!Array.isArray(q)||q.length!==2||!xy(q[0],0,W)||!xy(q[1],0,H)))fail();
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
function primitives(sheet){
 return [...sheet.wires.map(w=>path(route(sheet,w))),...sheet.parts.flatMap(partPrimitives)];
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
 const plain=s=>s.replace(/Ω/g,' ohm').replace(/µ/g,'u').replace(/[−–\u2014]/g,'-').replace(/·/g,'-').replace(/[^\x20-\x7e]/g,'?');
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
return {W,H,GRID,sym,safePos,snap,pin,route,elbows,blankSheet,blank,sample,freshPart,valid,netIndex,primitives,partPrimitives,svgItem,svgFile,pdfFile,provenance,id,esc};
});

// Keep the Other Utilities sidebar entry highlighted on the OEIS route.
window.addEventListener('garden:route', ({detail}) => {
  if (detail === 'sequences') {
    document.querySelector('[data-route="utilities"]')?.classList.add('related-route');
  }
});

(()=>{
'use strict';
const c=window.CircuitStudio,$=s=>document.getElementById('cs-'+s),board=$('board'),storeKey='bgecko-circuit-studio-v1';
const clone=x=>JSON.parse(JSON.stringify(x)), e=c.esc;
let fromShared=false,doc=c.sample(),active=null,mode='select',adding=null,selection=null,start=null,corners=[],cursor=null,drag=null,scale=1,undo=[],redo=[];
try{const raw=JSON.parse(localStorage.getItem(storeKey));if(raw)doc=c.valid(raw);}catch{}
active=doc.sheets[0].id;
const sheet=()=>doc.sheets.find(s=>s.id===active)||doc.sheets[0], status=t=>{$('status').textContent=t;};
const snapshot=()=>({doc:clone(doc),active});
function saveLocal(){if(fromShared)return;try{localStorage.setItem(storeKey,JSON.stringify(doc));}catch{}}
function push(before=snapshot()){undo.push(before);if(undo.length>60)undo.shift();redo=[];saveLocal();}
function clearMode(){start=null;corners=[];cursor=null;adding=null;mode='select';}
function resetTransient(){clearMode();selection=null;drag=null;}
function change(mutator){const pre=snapshot();mutator();push(pre);render();}
function history(back){
 const from=back?undo:redo,to=back?redo:undo;
 if(!from.length)return;
 to.push(snapshot());const x=from.pop();doc=x.doc;active=x.active;
 resetTransient();saveLocal();render();status(back?'Undid last change.':'Redid change.');
}
function current(){return selection?.type==='part'?sheet().parts.find(x=>x.id===selection.id):selection?.type==='wire'?sheet().wires.find(x=>x.id===selection.id):null;}
function zoom(n){scale=n;board.style.width=(100*scale)+'%';$('fit').disabled=scale===1;$('zoom').disabled=scale>=3;}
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
function renderBoard(){
 const s=sheet();
 board.classList.toggle('cs-wiring',mode==='wire'||mode==='place');
 let html='<defs><pattern id="cs-dots" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="0" cy="0" r="1.25" fill="#c9dfec"/></pattern></defs><rect width="960" height="540" fill="#f9fcff"/><rect width="960" height="540" fill="url(#cs-dots)"/><rect x="20" y="20" width="920" height="500" fill="none" stroke="#c8dfed"/><text x="35" y="501" font-size="13" font-family="monospace" fill="#3d708e">'+e(s.name)+'</text>';
 if(!s.parts.length)html+='<text x="480" y="265" text-anchor="middle" font-size="19" fill="#5f7b8c">Pick a symbol to start drawing.</text>';
 for(const w of s.wires){
  const pts=poly(c.route(s,w)),chosen=selection?.type==='wire'&&selection.id===w.id;
  html+='<g data-wire="'+e(w.id)+'" role="button" tabindex="0" aria-label="Wire from '+e(s.parts.find(p=>p.id===w.a.id).ref)+' to '+e(s.parts.find(p=>p.id===w.b.id).ref)+'"><polyline points="'+pts+'" stroke="'+(chosen?'#1799db':'#314f60')+'" stroke-width="'+(chosen?4:2.25)+'" fill="none" stroke-linejoin="round"/><polyline points="'+pts+'" stroke="transparent" stroke-width="16" fill="none"/></g>';
 }
 for(const p of s.parts){
  const sym=c.sym[p.type],marked=selection?.type==='part'&&selection.id===p.id;
  const w=p.type==='note'?Math.max(110,Math.min(270,p.ref.length*7.5)):p.type==='opamp'?58:43;
  const h=p.type==='opamp'||p.type==='source'||p.rot%180===90?46:p.type==='junction'?10:23;
  html+='<g data-part="'+e(p.id)+'" tabindex="0" role="button" aria-label="'+e([p.ref,sym.name,p.value].filter(Boolean).join(' '))+'" color="'+(marked?'#08699f':'#132d3e')+'"><rect x="'+(p.x-w)+'" y="'+(p.y-h)+'" width="'+(2*w)+'" height="'+(2*h)+'" rx="6" fill="'+(marked?'#dbf3ff':'transparent')+'" fill-opacity=".83" stroke="'+(marked?'#69b9e8':'none')+'"/>'+c.partPrimitives(p).map(c.svgItem).join('')+'</g>';
  if(mode==='wire')for(let i=0;i<sym.pins.length;i++){
   const [x,y]=c.pin(p,i),chosen=start?.id===p.id&&start.i===i;
   html+='<g data-pin="'+e(p.id)+'" data-pin-i="'+i+'" tabindex="0" role="button" aria-label="'+e(p.ref+' '+pinName(p,i))+'"><circle cx="'+x+'" cy="'+y+'" r="17" fill="transparent"/><circle cx="'+x+'" cy="'+y+'" r="'+(chosen?7:5)+'" fill="'+(chosen?'#126da5':'#e4f5ff')+'" stroke="#1676ac" stroke-width="2"/></g>';
  }
 }
 if(start&&cursor){
  const p=s.parts.find(x=>x.id===start.id);
  if(p)html+='<polyline points="'+poly(c.elbows([c.pin(p,start.i),...corners,cursor]))+'" fill="none" stroke="#157fb4" stroke-width="2.5" stroke-dasharray="6 4" pointer-events="none"/>';
 }
 board.innerHTML=html;
}
function render(){
 const s=sheet(), selected=current();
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
 $('rotate').hidden=$('copy').hidden=!selected||selection.type!=='part';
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
}
$('palette').addEventListener('click',ev=>{
 const b=ev.target.closest('[data-symbol]');if(!b)return;
 clearMode();mode='place';adding=b.dataset.symbol;
 status('Tap the canvas to place '+c.sym[adding].name+'.');render();
 if(matchMedia('(max-width:940px)').matches)$('scroll').scrollIntoView({block:'center',behavior:'instant'});
});
$('sheet-tabs').addEventListener('click',e=>{const b=e.target.closest('[data-sheet]');if(b)setSheet(b.dataset.sheet);});
$('select').onclick=()=>{clearMode();render();status('Drag a symbol to move it.');};
$('wire').onclick=()=>{clearMode();mode='wire';selection=null;render();status('Tap the first blue pin.');};
$('fit').onclick=()=>zoom(1);
$('zoom').onclick=()=>zoom(Math.min(3,scale+.5));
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
function choose(type,id){selection={type,id};render();const p=current();if(p)status(type==='part'?p.ref+' selected.':'Wire selected.');}
function finishWire(endpoint){
 if(!start){start=endpoint;corners=[];const obj=sheet().parts.find(p=>p.id===endpoint.id);status('Start: '+obj.ref+'. Tap another pin to finish, or tap the grid for bends.');render();return;}
 if(start.id===endpoint.id&&start.i===endpoint.i){status('Choose a different pin.');return;}
 const duplicate=sheet().wires.some(w=>(w.a.id===start.id&&w.a.i===start.i&&w.b.id===endpoint.id&&w.b.i===endpoint.i)||(w.b.id===start.id&&w.b.i===start.i&&w.a.id===endpoint.id&&w.a.i===endpoint.i));
 if(duplicate){start=null;corners=[];cursor=null;render();status('Those pins are already connected.');return;}
 if(sheet().wires.length>=500){status('This sheet has reached 500 wires.');return;}
 change(()=>{sheet().wires.push({id:c.id(),a:start,b:endpoint,corners});start=null;corners=[];cursor=null;});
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
board.addEventListener('pointerdown',ev=>{
 if(ev.button!==0)return;
 const mark=mode==='select'?ev.target.closest('[data-part]'):null;
 if(mark){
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
 }else if(start){cursor=xy(ev);renderBoard();}
});
board.addEventListener('pointerup',ev=>{
 if(ev.button!==0)return;
 if(drag){const pre=drag.orig,changed=drag.changed;drag=null;if(changed)push(pre);render();status(changed?'Moved symbol; connected wires follow its pins.':'Symbol selected.');return;}
 hit(ev.target,xy(ev));
});
board.addEventListener('pointercancel',()=>{if(drag){doc=drag.orig.doc;drag=null;render();}});
board.addEventListener('keydown',ev=>{
 if(ev.key==='Enter'||ev.key===' '){
  const p=ev.target.closest('[data-part]'),w=ev.target.closest('[data-wire]'),pin=ev.target.closest('[data-pin]');
  if(pin||p||w){ev.preventDefault();hit(ev.target,[480,270]);}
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
$('rotate').onclick=()=>{const o=current();if(selection?.type==='part'&&o)change(()=>{o.rot=(o.rot+90)%360;});};
$('copy').onclick=()=>{
 const o=current(),s=sheet();if(!o||selection.type!=='part'||s.parts.length>=300)return;
 change(()=>{const p=c.freshPart(s,o.type,o.x+50,o.y+60);p.rot=o.rot;p.value=o.value;if(o.type==='net')p.ref=o.ref;s.parts.push(p);selection={type:'part',id:p.id};});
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
function replace(d){const pre=snapshot();doc=c.valid(d);active=doc.sheets[0].id;push(pre);setSheet(active);}
$('example').onclick=()=>{replace(c.sample());status('Loaded the two-sheet memristive readout example. Undo restores your previous project.');};
$('new').onclick=()=>{replace(c.blank());status('Created a blank project. Undo restores your previous project.');};
$('open').onclick=()=>$('file').click();
$('file').onchange=async ev=>{
 const f=ev.target.files?.[0];if(!f)return;
 try{if(f.size>4*1024*1024)throw Error('Project file is too large.');replace(JSON.parse(await f.text()));status('Opened '+doc.title+'.');}
 catch(err){status('Could not open project. '+(err instanceof SyntaxError?'Select a Circuit Studio JSON export.':err.message));}
 finally{ev.target.value='';}
};
function fileName(s){return s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,75)||'circuit';}
function download(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
$('save').onclick=()=>{download(new Blob([JSON.stringify({...doc,toolVersion:c.provenance().toolVersion,provenance:c.provenance()},null,2)],{type:'application/json'}),fileName(doc.title)+'.json');status('Saved an editable project file.');};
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
  parts:s.parts.map(({id,type,x,y,ref,value,rot})=>({id,type,x,y,ref,value,rot})),
  wires:s.wires.map(({id,a,b,corners})=>({id,a:{id:a.id,i:a.i},b:{id:b.id,i:b.i},corners:corners.map(([x,y])=>[x,y])}))
 }))};
};
(window.GardenRunAdapters??={}).circuit={
 capture(){return {project:sharedProject(doc),activeSheet:active,zoom:scale};},
 restore(state){
  const d=sharedProject(state?.project);
  if(!d.sheets.some(s=>s.id===state.activeSheet)||typeof state.zoom!=='number'||!Number.isFinite(state.zoom)||state.zoom<1||state.zoom>3)throw Error('Invalid Circuit Studio run.');
  fromShared=true;doc=d;active=state.activeSheet;undo=[];redo=[];resetTransient();zoom(state.zoom);render();
  status('Opened a shared project. Save an editable project file to keep your changes.');
 }
};
zoom(1);render();
})();
