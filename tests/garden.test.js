'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const doe=require('../doe-builder.js');
const runs=require('../garden-run.js');
const core=require('../js/research-core.js');

test('regular fractional designs retain the published resolutions and row counts',()=>{
  const catalog=[
    [1,3,'III IV V VI VII VIII IX X XI XII XIII'],
    [2,5,'III IV IV V VI VI VII VIII VIII IX'],
    [3,6,'III IV IV IV V VI VI VII VIII VIII']
  ];
  for(const [p,first,expected] of catalog)expected.split(' ').forEach((resolution,i)=>{
    const factors=first+i, design=doe.fractionalInfo(factors,p);
    assert.equal(design.resolution,resolution,factors+' factors, fraction 1/'+2**p);
    assert.equal(design.defining.length,2**p);
    const rows=doe.designRows(Array(factors).fill(2),design);
    assert.equal(rows.length,2**(factors-p));
    for(const row of rows)for(const mask of design.defining) {
      assert.equal(row.reduce((product,v,j)=>mask&(1<<j)?product*(2*v-1):product,1),1);
    }
  });
  assert.deepEqual([0,1,2].map(i=>doe.codedLevel(i,3)),[-1,0,1]);
  assert.deepEqual([0,1,2,3,4].map(i=>doe.codedLevel(i,5)),[-1,-.5,0,.5,1]);
});

test('a link and a local run file round-trip inputs without changing a Markov result',async()=>{
  const inputs={matrix:'0.80, 0.20\n0.10, 0.90',initial:'0, 1',steps:37};
  const run=runs.envelope('markov',inputs);
  const token=await runs.encode(run);
  assert.ok(token);
  const restored=await runs.decode(token);
  assert.deepEqual(restored,run);
  assert.deepEqual(runs.validate(JSON.parse(JSON.stringify(run)),'markov').inputs,inputs);
  const calculate=({matrix,initial,steps})=>core.analyzeMarkov(matrix,initial,steps);
  assert.deepEqual(calculate(restored.inputs),calculate(inputs));
  assert.equal(run.toolVersion,'1.1.1');
  assert.match(run.citation,/garden-v1\.1\.1\.html#markov$/);
  assert.equal(new URL(runs.archiveUrl('markov',run.toolVersion,token)).hash,'#markov?run='+token);
  assert.match(runs.archiveUrl('markov','1.1.0',token),/garden-v1\.1\.0\.html#markov\?run=/);
  for(const id of ['task-family','calibration','spiking','experiments','circuit','space','clocks','sequences']) {
    assert.equal(runs.meta(id).toolVersion,id==='circuit'?'1.2.2':'1.1.0');
    assert.equal(runs.archiveUrl(id,'1.1.1',token),null);
  }
  assert.match(run.citation,/^BGecko Research \(2026\)\./);
});
test('oversized run falls back to a file and report targets never exceed the mailto limit',async()=>{
  const run=runs.envelope('calibration',{csv:'0.1,0,0.2\n'.repeat(200000),bins:5,seed:2026});
  assert.equal(await runs.encode(run),null);
  assert.deepEqual(runs.validate(JSON.parse(JSON.stringify(run)),'calibration').inputs,run.inputs);
  const meta=runs.meta('markov'), link=runs.archiveUrl('markov','1.0.0','j1.x');
  assert.match(decodeURIComponent(runs.reportHref(meta,link)),/Run link: .*garden-v1\.0\.0/);
  assert.doesNotMatch(decodeURIComponent(runs.reportHref(meta,link+'x'.repeat(3000))),/Run link:/);
  assert.equal(runs.doiLink('10.1234/example(foo)').url,'https://doi.org/10.1234/example%28foo%29');
});
