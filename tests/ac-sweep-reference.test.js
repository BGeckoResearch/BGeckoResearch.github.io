'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Circuit=require('../garden-v1.3.0-circuit-studio.js');
const Preview=require('../circuit-preview-model.js');
const Lab=require('../circuit-lab-model.js');

test('RC sweep-start crossing agrees with exact formula at two different starts',()=>{
 const project=Preview.block(Circuit,'divider');
 const drive=Lab.acOptions(Circuit,project).sources[0].key;
 const dcPole=1/(2*Math.PI*1e4*1e-7), results=[];
 for(const f0 of [10,100]){
  const rows=Lab.ac(Circuit,Preview,project,{drive,plus:'n:VOUT',minus:'g',f0,f1:2000,gbw:2e7});
  const r=Circuit.acSweepReference(rows);
  const exact=Math.sqrt(dcPole**2+2*f0**2);
  assert.equal(r.frequency,f0);
  assert.equal(r.gain,rows[0].db);
  assert.ok(Math.abs(r.threshold-(r.gain-10*Math.log10(2)))<1e-12);
  assert.ok(Math.abs(r.crossing-exact)<0.1,JSON.stringify({r,exact}));
  results.push(r.crossing);
 }
 assert.ok(Math.abs(results[0]-dcPole)<1);
 assert.ok(results[1]-dcPole>50);
});

function fromDb(rows){return rows.map(([f,db])=>({f,db,mag:10**(db/20)}));}
test('band-shaped or weak responses do not imply a passband or DC cutoff',()=>{
 const band=Circuit.acSweepReference(fromDb([[10,-30],[100,0],[1000,-20],[10000,-40]]));
 assert.equal(band.frequency,10);
 assert.equal(band.gain,-30);
 assert.ok(band.crossing>1000);
 assert.equal(Circuit.acSweepReference(fromDb([[10,-30],[100,0],[1000,-20]])).crossing,null);
 assert.equal(Circuit.acSweepReference([{f:10,db:-300,mag:0}]),null);
});

test('AC result identifies the reported reference explicitly',()=>{
 const source=require('node:fs').readFileSync(require.resolve('../garden-v1.3.0-circuit-studio.js'),'utf8');
 assert.match(source,/Sweep-start gain:/);
 assert.match(source,/relative to sweep start \(threshold/);
 assert.match(source,/This does not determine a DC or passband-referenced cutoff/);
});
