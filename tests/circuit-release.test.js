'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const cURL='https://bgeckoresearch.github.io/circuit-studio-v1.2.2.html';
const rt={module:{exports:{}},TextEncoder};
vm.runInNewContext(fs.readFileSync('circuit-studio.js','utf8').split('// Keep the Other Utilities')[0],rt);
const c=rt.module.exports,dc=require('../circuit-preview-model'),lab=require('../circuit-lab-model'),run=require('../garden-run');
const optical=JSON.parse(fs.readFileSync('bench-optical.circuit.json')),lif=JSON.parse(fs.readFileSync('bench-lif.circuit.json'));
const clone=structuredClone,flat=x=>JSON.parse(JSON.stringify(x));
const analyze=d=>new Map(dc.analyze(c,d).nodes.map(n=>[n.name,n.v]));
const ac={drive:'fixture/v2',plus:'n:ADC_DP',minus:'n:ADC_DN',f0:100,f1:1e7,gbw:2e7,noise:true},t={holdMs:.8,ron:1000,durationMs:35};
const close=(x,y,eps=1e-8)=>A.ok(Math.abs(x-y)<eps,x+' vs '+y);
test('R01: project schema accepts three legacy/research examples and rejects corrupted wires',()=>{
 for(const d of [optical,lif,JSON.parse(fs.readFileSync('precision-strain-gauge.circuit.json'))])A.equal(c.valid(d),d);
 const bad=clone(optical);bad.sheets[0].wires[0].a.id='missing';A.throws(()=>c.valid(bad),/not a valid Circuit Studio project/);
 const numeric=clone(optical);numeric.sheets[0].parts[0].x=Infinity;A.throws(()=>c.valid(numeric),/not a valid Circuit Studio project/);
});
test('R02: DC grounded reference, differential sign, common mode, and residual benchmark',()=>{
 const n=analyze(optical);close(n.get('GND'),0);close(n.get('ADC_DP'),1.575);close(n.get('ADC_DN'),1.6);
 close(n.get('ADC_DP')-n.get('ADC_DN'),-.025);close((n.get('ADC_DP')+n.get('ADC_DN'))/2,1.5875);
});
test('R03: DC gives actionable errors for no reference, loose pins, and no NMOS model',()=>{
 A.throws(()=>dc.analyze(c,c.blank()),/ground/);
 const bad=clone(optical);bad.sheets[0].wires.pop();A.throws(()=>dc.analyze(c,bad),/Unwired terminal/);
 A.throws(()=>dc.analyze(c,lif),/No DC model for QRESET/);
});
test('R04: AC validates controls; optical response and RC phase/noise match references',()=>{
 const x=lab.ac(c,dc,optical,ac);A.equal(x.length,81);close(x[0].mag,.25,1e-5);A.ok(x[0].noise>0);
 const d=dc.block(c,'divider'), drive=lab.acOptions(c,d).sources[0].key;
 const a=lab.ac(c,dc,d,{drive,plus:'n:VOUT',minus:'g',f0:159.15494309189535,f1:1591.55,gbw:2e7,noise:true})[0];
 close(a.mag,Math.SQRT1_2);close(a.phase,-45,1e-6);close(a.noise,Math.sqrt(4*1.380649e-23*300*1e4/2),1e-12);
 A.throws(()=>lab.ac(c,dc,optical,{...ac,f0:1e7}),/upper limit/);
 A.throws(()=>lab.ac(c,dc,optical,{...ac,minus:ac.plus}),/same electrical node/);
});
test('R05: LIF firing, subthreshold, bad topology, and invalid duration',()=>{
 const x=lab.lif(c,dc,lif,lif,t);close(x.hz,191.647831,1e-5);A.equal(x.spikes.length,6);A.ok(x.wave.every(p=>Number.isFinite(p.v)));
 const d=clone(lif);d.sheets[0].parts.find(x=>x.id==='ve').value='1.4 V';A.equal(lab.lif(c,dc,d,lif,t).spikes.length,0);
 d.sheets[1].wires.pop();A.throws(()=>lab.lif(c,dc,d,lif,t),/topology/);
 A.throws(()=>lab.lif(c,dc,lif,lif,{...t,durationMs:0}),/duration/);
});
test('R06: manual label is bounded, moves in the same vector model and survives editable JSON',()=>{
 const d=clone(optical),s=d.sheets[1],p=s.parts.find(x=>x.id==='cf');
 const before=flat(c.pin(p,0));p.labelOffsets={ref:[27,51]};c.valid(JSON.parse(JSON.stringify(d)));
 const q=c.partPrimitives(p).find(x=>x.value===p.ref),m=c.arrangedLabels(s).get(p.id).find(x=>x.value===p.ref);
 close(m.x-q.x,27);close(m.y-q.y,51);A.deepEqual(flat(c.pin(p,0)),before);
 const pdf=Buffer.from(c.pdfFile(d)).toString();A.ok(pdf.startsWith('%PDF-1.4'));A.match(pdf,/\/Count 4 /);A.match(pdf,/v1\.2\.2/);
 p.labelOffsets.ref[0]=410;A.throws(()=>c.valid(d),/not a valid Circuit Studio project/);
});
test('R07: versioned runs retain numerical controls and reject bad or oversize links',async()=>{
 const state={project:optical,activeSheet:'signal',zoom:1.5,analysis:{fields:{delta:'.35','ac-start':'300'},ran:{dc:true,ac:true,lif:false}}};
 const envelope=run.envelope('circuit',state),token=await run.encode(envelope);
 A.ok(token);A.deepEqual(await run.decode(token),envelope);A.equal(envelope.toolVersion,'1.2.2');
 A.equal(run.archiveUrl('circuit','1.2.2',token),cURL+'#circuit?run='+token);
 A.equal(run.archiveUrl('circuit','1.1.0'),'https://bgeckoresearch.github.io/garden-v1.1.0.html#circuit');
 await A.rejects(run.decode('z1.invalid'));
 A.equal(await run.encode(run.envelope('circuit',{seed:crypto.randomBytes(20000).toString('base64')})),null);
 A.equal(run.archiveUrl('circuit','1.2.0'),null);
 A.equal(run.meta('markov').toolVersion,'1.1.1');A.equal(run.meta('calibration').toolVersion,'1.1.0');
});
test('R08: archive pins all circuit assets and includes both research examples',()=>{
 const folder='circuit-v1.2.2/',html=fs.readFileSync('circuit-studio-v1.2.2.html','utf8');
 for(const row of fs.readFileSync(folder+'manifest.sha256','utf8').trim().split('\n')){
  const [expect,name]=row.split('  '),payload=fs.readFileSync(folder+name);
  A.equal(crypto.createHash('sha256').update(payload).digest('hex'),expect);
  A.deepEqual(payload,fs.readFileSync(''+name));
  if(!name.endsWith('.json'))A.ok(html.includes('circuit-v1.2.2/'+name));
 }
 A.ok(!/PRIVATE PREVIEW|Build, inspect, and test/.test(html));
});

test('R09: DC probe chooses a useful non-ground node and rejects ground aliases',()=>{
 const n=[{name:'GND',v:0,nodeId:0},{name:'EARTH',v:0,nodeId:0},{name:'Vout',v:2.5,nodeId:1},{name:'Node 2',v:.1,nodeId:2}];
 A.deepEqual(flat(c.suggestProbe(n)),['Vout','GND']);
 A.deepEqual(flat(c.suggestProbe(n,['EARTH','GND'])),['EARTH','Vout']);
 A.deepEqual(flat(c.suggestProbe(n.slice(0,2))),[]);
 const opt=dc.analyze(c,optical).nodes;
 A.deepEqual(flat(c.suggestProbe(opt)),['ADC_DP','ADC_DN']);
});
test('R10: firing onset is stable below, exactly at, and just above threshold',()=>{
 const args={holdMs:.8,ron:1000,durationMs:250};
 const go=value=>{const d=clone(lif);d.sheets[0].parts.find(p=>p.id==='ve').value=value+' V';return lab.lif(c,dc,d,lif,args);};
 for(const v of [1.463999999,1.464]){const r=go(v);A.equal(r.hz,0);A.equal(r.spikes.length,0);}
 const x=go(1.464000001);A.ok(x.hz>0);A.ok(x.spikes.length>0);
 close(go(1.8).hz,191.647831,1e-5);
});
test('R11: a stale tab cannot replace the head; both changes are recoverable',()=>{
 const m=new Map(),store={get length(){return m.size;},key(i){return [...m.keys()][i];},getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
 const storeApi=require('../circuit-draft-store').create(()=>store,'draft',c.valid);
 const entry=(writer,revision,title)=>({writer,revision,time:1,doc:{...c.blank(),title}});
 const base=entry('a','r1','base');storeApi.stage(base);A.equal(storeApi.commit(base,null).state,'saved');
 const a=entry('a','r2','newer tab');storeApi.stage(a);A.equal(storeApi.commit(a,'r1').state,'saved');
 const b=entry('b','r3','stale tab work');storeApi.stage(b);A.equal(storeApi.commit(b,'r1').state,'conflict');
 A.equal(storeApi.read().doc.title,'newer tab');A.ok(storeApi.recoveries().some(d=>d.doc.title==='stale tab work'));
 // Without locks a racing write can replace the head; each tab's staged copy still exists.
 store.setItem(storeApi.headKey,JSON.stringify(b));A.ok(storeApi.recoveries().some(d=>d.doc.title==='newer tab'));
 const denied=require('../circuit-draft-store').create(()=>{throw Error('denied');},'draft',c.valid);
 A.throws(()=>denied.read(),/denied/);A.throws(()=>denied.stage(b),/denied/);
 const quota=require('../circuit-draft-store').create(()=>({...store,setItem(){throw Error('quota');}}),'draft',c.valid);
 A.throws(()=>quota.stage(b),/quota/);A.equal(storeApi.read().doc.title,'stale tab work');
});
test('R12: the production runtime pins Circuit 1.2.2 without exposing preview history',()=>{
 const load=(origin,history)=>{
  const env={module:{exports:{}},URL,location:{origin},document:{querySelector:()=>history?{content:'enabled'}:null,readyState:'loading',addEventListener(){}}};
  vm.runInNewContext(fs.readFileSync('garden-run.js','utf8'),env);return env.module.exports;
 };
 const publicOrigin='https://bgeckoresearch.github.io',privateOrigin='https://preview.example.test';
 const pub=load(publicOrigin,true),priv=load(privateOrigin,true);
 A.equal(pub.meta('circuit').citationUrl,publicOrigin+'/circuit-studio-v1.2.2.html#circuit');
 A.equal(pub.archiveUrl('circuit','1.2.2','j1.x'),publicOrigin+'/circuit-studio-v1.2.2.html#circuit?run=j1.x');
 A.equal(pub.archiveUrl('circuit','1.2.1','j1.x'),null);
 A.equal(priv.meta('circuit').citationUrl,privateOrigin+'/circuit-studio-v1.2.2.html#circuit');
 A.equal(priv.archiveUrl('circuit','1.2.1','j1.x'),null);
 A.equal(pub.archiveUrl('circuit','1.1.0'),publicOrigin+'/garden-v1.1.0.html#circuit');
});
