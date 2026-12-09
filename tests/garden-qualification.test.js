'use strict';
const {test}=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs');
const R=require('../js/research-core'), T=require('../js/task-family-core'), D=require('../doe-builder'), G=require('../garden-run');
const near=(x,y,eps=1e-10)=>a.ok(Math.abs(x-y)<=eps,`${x} not within ${eps} of ${y}`);
const M=(p,start='',n=250)=>R.analyzeMarkov(p,start,n);
test('Markov: hand-derived stationary distribution and exact first threshold',()=>{
 const r=M('.8,.2\n.1,.9','1,0',20);
 near(r.pi[0],1/3);
 for(const o of r.rows){near(o.dist[0],1/3+2/3*.7**o.t);near(o.worst,2/3*.7**o.t);}
 a.equal(r.mixing,3);a.equal(r.closed[0].period,1);
});
test('Markov: periodic, reducible and invalid row fixtures',()=>{
 const flip=M('0,1\n1,0','1,0',12);
 a.equal(flip.closed[0].period,2);a.equal(flip.mixing,null);near(flip.rows.at(-1).worst,.5);
 const split=M('0,.4,.6\n0,1,0\n0,0,1','1,0,0',10);
 a.equal(split.pi,null);a.equal(split.closed.length,2);a.deepEqual(split.rows[1].dist,[0,.4,.6]);
 a.throws(()=>M('.8,.3\n0,1'),/sum to 1/);
});
test('Markov: dense cap of 100 states and 250 steps',t=>{
 const n=100, s=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?'.505':'.005').join(',')).join('\n');
 const begin=performance.now(),r=M(s);
 t.diagnostic('Dense 100 × 100 / 250 steps: '+(performance.now()-begin).toFixed(1)+' ms in Node on this machine');
 a.equal(r.rows.length,251);near(r.pi[0],.01);near(r.rows[10].worst,.99/1024);a.ok(r.rows.every(x=>Math.abs(x.dist.reduce((p,c)=>p+c,0)-1)<1e-11));
});
test('Calibration: hand-computed Brier, log loss and ECE; bad inputs',()=>{
 const r=R.calibration('.2,0,.1\n.8,1,.9',5,2026);
 near(r.A.brier,.04);near(r.A.losses,-Math.log(.8));near(r.A.ece,.2);near(r.delta,-.03);
 r.ci.forEach(v=>near(v,-.03));
 a.equal(R.calibration('0,1\n1,0',5,0).A.losses,Infinity);
 a.throws(()=>R.calibration('.2,0,.1\n.8,1',5,2),/same number/);
});
test('Calibration: full 200,000-row paired bootstrap and exact repeatability',t=>{
 const raw='0.2,0,0.1\n0.7,1,0.9\n'.repeat(100000);
 const begin=performance.now(), x=R.calibration(raw,10,113);
 t.diagnostic('200,000 rows, 500 paired resamples: '+(performance.now()-begin).toFixed(1)+' ms in Node on this machine');
 a.equal(x.n,200000);near(x.delta,-.055);a.ok(x.ci[0]<x.delta&&x.delta<x.ci[1]);
 a.deepEqual(R.calibration(x.runInput,10,113),x);
 a.throws(()=>R.calibration(raw+'0,0,0\n',10,113),/200,000/);
});
test('Spiking Neuron: exact firing time, period, reset and rheobase',()=>{
 const x={rest:-65,reset:-65,thr:-50,tau:20,res:100,current:.25,ref:2,duration:200};
 const r=R.lif(x), first=20*Math.log(2.5), period=first+2;
 near(r.first,first);near(r.rate,1000/period);near(r.rheobase,.15);a.equal(r.spikes.length,9);
 r.spikes.forEach((s,i)=>near(s,first+i*period));
 near(r.trace.find(o=>o.event==='reset').v,-65);
 a.deepEqual(R.lif({...x,current:.15}).spikes,[]);
 a.throws(()=>R.lif({...x,thr:-65}),/threshold above/);
});
test('Task Family: strict split, exact zero-penalty control, repeatable coefficients and 360° seam',()=>{
 const o={tasks:30,samples:4,modes:5,seed:2026,gap:100,lambda:0,noise:.16,family:'smooth'};
 const x=T.run(o);
 a.ok(x.training.every(p=>p.degree<x.left||p.degree>x.right));
 a.deepEqual(x.weights.baseline,x.weights.regular);
 a.equal(x.holdout.count+x.outside.count,180);
 a.deepEqual(T.run(o).weights,x.weights);
 for(const k of ['truth','baseline','regular'])near(x.predict(.2,0)[k],x.predict(.2,360)[k]);
 for(const family of ['smooth','rapid','local']) a.ok(Number.isFinite(T.run({...o,family,lambda:.5,gap:170,tasks:60,samples:30,modes:6}).holdout.regular));
 a.throws(()=>T.run({...o,gap:0}),/gap/);
});
test('All shareable tool envelopes preserve inputs and reject the wrong tool',async()=>{
 const fixtures={markov:{matrix:'0,1\n1,0',initial:'1,0',steps:12},'task-family':{tasks:30,samples:4,seed:20,angle:167},calibration:{input:'.2,0\n.8,1',bins:5,seed:9},spiking:{rest:-65,current:.2},experiments:{factors:['Temp','Bias'],counts:[2,3]},circuit:{project:JSON.parse(fs.readFileSync('bench-lif.circuit.json'))},space:{id:'25544',minutes:90},sequences:{query:'A000045'}};
 for(const [id,data] of Object.entries(fixtures)){
  const r=G.envelope(id,data), token=await G.encode(r);
  a.ok(token);a.deepEqual(await G.decode(token),r);
  a.deepEqual(G.validate(JSON.parse(JSON.stringify(r)),id),r);
  a.throws(()=>G.validate(r,id==='markov'?'spiking':'markov'),/belongs/);
 }
});
test('Satellite catalog: unique IDs, ordered profile lookup data and explicit attribution',()=>{
 const p=JSON.parse(fs.readFileSync('catalog/catalog-index.json'));
 a.equal(p.records.length,15344);
 a.equal(new Set(p.records.map(r=>r[0])).size,p.records.length);
 for(const id of ['49260','20580','60133'])a.ok(p.records.some(r=>r[0]===id));
 a.match(p.source,/^https:\/\/planet4589\.org\/space\/gcat\//);
});
