const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const crypto=require('node:crypto');
const DOE=require('../doe-builder-audit');
const RC=require('../rc-factorial-study');
const base={
  type:'full',factors:['Resistance','Capacitance'],counts:[2,2],
  actual:[['9.5 kΩ','10.5 kΩ'],['95 nF','105 nF']],seed:2026,shuffle:true
};
const request=(plan=base,resistor=0,frequencyHz=1/(2*Math.PI*1e4*1e-7))=>
  ({design:{...plan,rows:DOE.matrixFor(plan)},resistor,frequencyHz,minimumGainDb:-3.1});

function simulate(raw) {
  let posted;
  const worker=vm.createContext({crypto:crypto.webcrypto,TextEncoder,setTimeout,
    postMessage:r=>{posted=r;}});
  worker.self=worker;
  worker.importScripts=(...scripts)=>scripts.forEach(file=>vm.runInContext(
    fs.readFileSync(path.join(__dirname,'..',file),'utf8'),worker,{filename:file}));
  worker.importScripts(RC.WORKER);
  const {request:inputs,jobs}=RC.prepare(raw);
  const out=jobs.map(job=>{
    worker.onmessage({data:RC.workerJob(job,inputs.frequencyHz,worker.CircuitStudio,worker.CircuitPreview)});
    assert.ifError(posted.error && new Error(posted.error));
    return RC.runResult(job,posted.result,inputs);
  });
  return RC.bundle(inputs,out);
}
test('the randomized DOE mapping is preserved across all four RC cases',()=>{
  const r=request(), {jobs}=RC.prepare(r);
  assert.notDeepEqual(r.design.rows,DOE.designRows(base.counts));
  assert.deepEqual(jobs.map(v=>v.coded),r.design.rows.map(row=>row.map(i=>i?1:-1)));
  assert.deepEqual(jobs.map(v=>v.actual),r.design.rows.map(row=>row.map((n,i)=>base.actual[i][n])));
  const reversed={...base,factors:[...base.factors].reverse(),actual:[...base.actual].reverse()};
  const opposite=RC.prepare(request(reversed,1));
  assert.deepEqual(opposite.jobs.map(v=>v.resistanceOhms),r.design.rows.map(row=>row[1]?10500:9500));
});
test('all four numerical cases from the frozen AC worker agree with independent analytics and reopen',t=>{
  const saved=simulate(request());
  assert.ok(saved.maximumErrorDb<1e-12,saved.maximumErrorDb);
  t.diagnostic('Maximum absolute error: '+saved.maximumErrorDb.toExponential(6)+' dB.');
  assert.equal(saved.results.filter(r=>r.verdict==='Pass').length,3);
  for(const row of saved.results) {
    const x=2*Math.PI*saved.request.frequencyHz*row.resistanceOhms*row.capacitanceFarads;
    assert.ok(Math.abs(row.gainDb-20*Math.log10(1/Math.hypot(1,x)))<1e-12);
  }
  const imported=RC.decode(JSON.parse(JSON.stringify(saved)));
  const recomputed=simulate(imported.request);
  assert.equal(RC.verifyReplay(recomputed,imported.prior),true);
  assert.deepEqual(recomputed,saved);
});
test('a mismatched saved result is detected by rerunning the frozen worker',()=>{
  const saved=simulate(request()), altered=structuredClone(saved);
  altered.results[0].gainDb+=0.01;
  const imported=RC.decode(altered);
  assert.throws(()=>RC.verifyReplay(simulate(imported.request),imported.prior),/do not match/);
  altered.results[0].run=99;
  assert.throws(()=>RC.decode(altered),/does not match its design row/);
  assert.throws(()=>RC.decode({...saved,version:2}),/Not a supported/);
});
test('factor mapping, physical units, settings and design variants are validated',()=>{
  assert.equal(RC.quantity('10 kΩ','r'),10000);
  assert.equal(RC.quantity('1 μF','c'),1e-6);
  assert.equal(RC.quantity('1µF','c'),1e-6);
  const r=request();
  for(const actual of [
    [['9.5','10.5'],base.actual[1]],
    [['0 kΩ','10.5 kΩ'],base.actual[1]],
    [['10.5 kΩ','9500 Ω'],base.actual[1]],
    [['9.5 kΩ','9500 Ω'],base.actual[1]]
  ]) assert.throws(()=>RC.prepare({...r,design:{...r.design,actual}}));
  for(const design of [{...r.design,type:'frac-1-2'},{...r.design,rows:[[0,0],[0,1],[1,0],[1,0]]},
    {...r.design,counts:[2,3]},{...r.design,actual:[null,r.design.actual[1]]}]) assert.throws(()=>RC.prepare({...r,design}));
  assert.throws(()=>RC.prepare({...r,resistor:1}),/Capacitance/);
  assert.throws(()=>RC.prepare({...r,frequencyHz:0}),/frequency/);
  assert.throws(()=>RC.prepare({...r,minimumGainDb:1}),/Minimum gain/);
});
test('bounded corner values still agree with the same frozen solver',()=>{
  const bounded={...base,actual:[['1 Ω','10 MΩ'],['1 pF','10 mF']]};
  for(const frequency of [0.001,1e8]) {
    const data=simulate(request(bounded,0,frequency));
    assert.ok(data.maximumErrorDb<RC.TOLERANCE,data.maximumErrorDb);
  }
});
