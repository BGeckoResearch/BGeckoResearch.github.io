'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const api=require('../js/research-interview-core.js');
const fit=require('../js/clarifier-core.js').analyze;
const hash={topic:'I want to engineer Yuka Hashimoto’s work in C* algebra nets'};
function paper(goal,method){
 const key=api.profile(hash.topic);
 return api.build({...hash,...api.suggest(key,goal),goal,method,curated:key},fit);
}
test('a vague topic must choose an aim and narrow scope before getting a plan',()=>{
 assert.equal(api.build(hash,fit),null);
 assert.equal(api.build({...hash,goal:'test'},fit),null);
 assert.equal(api.build({...hash,goal:'build',subject:'prototype',setting:'one example',method:'Interviews'},fit),null);
});
test('paper branch distinguishes a narrow test from reproducing the full network',()=>{
 const p=paper('test','Controlled experiment or simulation');
 assert.match(p.question,/held-out arc RMSE/);
 assert.match(p.pilot,/sharp change/);
 assert.equal(p.next.mode,'illustration');
 assert.match(p.next.reason,/not an end-to-end replication/);
 assert.equal(p.bibliography[0].href,'https://proceedings.mlr.press/v162/hashimoto22a.html');
 assert.match(p.gapStatus,/not verified/);
 const r=paper('reproduce','Published benchmark');
 assert.match(r.pilot,/Appendix C/);
 assert.equal(r.next,null);
 assert.notEqual(r.question,p.question);
});
test('proof and artifact routes do not pressure the researcher into an experiment',()=>{
 assert.match(paper('theory','Construct a proof').pilot,/exact closure from projection/);
 assert.match(paper('build','Verify against a reference').pilot,/independently computed/);
 assert.equal(api.profile('Hashimoto quantum circuit C*-algebra net'),'');
 assert.equal(api.profile('Hashimoto noncommutative C*-algebra net'),'');
});
test('qualitative design preserves interpretation, sampling, and ethics without a tool recommendation',()=>{
 const p=api.build(api.examples.qualitative,fit);
 assert.match(p.question,/How do first-semester graduate teaching assistants describe/);
 assert.match(p.pilot,/purposefully/);
 assert.match(p.quality,/challenge your reading/);
 assert.match(p.ethics,/consent/);
 assert.equal(p.next,null);
 assert.equal(p.bibliography[0].title,api.refs.qualitative.title);
 const q=api.build({...api.examples.qualitative,method:'Documents or existing accounts'},fit);
 assert.match(q.pilot,/documents will be selected/);
 assert.notEqual(p.question,q.question);
});
test('ordinary topics stay unverified and user-supplied links are not converted to citations',()=>{
 const p=api.build({topic:'Future study',goal:'explore',subject:'properties of municipal surveys',setting:'one city',source:'https://example.invalid/fake-paper',method:'Map prior work and choose a goal'},fit);
 assert.deepEqual(p.bibliography,[]);
 assert.equal(p.next,null);
 assert.match(p.gapStatus,/No gap stated yet/);
 assert.match(p.sourceStatus,/Verify/);
});
test('existing tool fit only runs for experimental or simulation pathways',()=>{
 const p=api.build({topic:'Finite matrix study',goal:'test',subject:'a finite-state Markov chain',setting:'a two-state model',method:'Controlled experiment or simulation',credible:'Check total variation after 50 steps'},fit);
 assert.equal(p.next.href,'#markov');
 assert.match(p.revise,/After the pilot/);
 const q=api.build({topic:'Agent comparison',goal:'test',subject:'two model forecasts with Brier score',setting:'existing archived observational data',method:'Analyze existing observations'},fit);
 assert.equal(q.next,null);
});
test('interview code does not transmit drafts or persist them in browser storage',()=>{
 const {readFileSync}=require('node:fs');
 const src=['research-interview-core.js','research-interview.js'].map(p=>readFileSync('js/'+p,'utf8')).join('\n');
 assert.doesNotMatch(src,/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|innerHTML|localStorage|sessionStorage|indexedDB)\b/);
});

test('both worked examples populate every Aim, Scope and Evidence field and lead to a Plan',()=>{
 const {readFileSync}=require('node:fs');
 const page=readFileSync('index.html','utf8');
 const shown=[...page.matchAll(/data-ri-example="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(shown,Object.keys(api.examples));
 assert.doesNotMatch(page,/placeholder="[^"]*Hashimoto|data-ri-example="hashimoto"/i);
 for(const [key,e] of Object.entries(api.examples)){
   for(const field of ['topic','goal','subject','setting','source','known','gap','method','available','credible','limits']){
     assert.ok(e[field]?.trim(),key+' missing '+field);
   }
   const p=api.build(e,fit);
   assert.ok(p.question.endsWith('?'));
   assert.ok(p.pilot&&p.ethics&&p.revise);
   assert.equal(p.next?.href??null,key==='calibration'?'#calibration':null);
 }
});
test('Research Design is the first Research Tools item and retains the stable hash',()=>{
 const page=require('node:fs').readFileSync('index.html','utf8');
 assert.match(page,/<span class="nav-group">Research tools<\/span>\s*<a href="#clarifier" data-route="clarifier">Research Design<\/a>/);
 assert.match(page,/<p class="clarifier-entry"><a href="#clarifier">Research Design<\/a>/);
 assert.match(page,/<h2 id="clarifier-title">Research Design<\/h2>/);
});

test('calibration handoff names the held-out inputs and keeps scale fitting separate',()=>{
 const p=api.build(api.examples.calibration,fit);
 assert.match(p.pilot,/freeze both predictors/);
 assert.match(p.handoff,/probability A, observed label/);
 assert.match(p.handoff,/separate data/);
 assert.match(p.question,/held-out/);
});
test('local file round-trip preserves a draft without assuming results',()=>{
 const {title,...answers}=api.examples.qualitative;
 const original=api.makeDraft(answers,3,'My revised question?');
 const reopened=api.readDraft(JSON.parse(JSON.stringify(original)));
 assert.deepEqual(reopened,original);
 assert.equal(reopened.question,'My revised question?');
 assert.equal('results' in reopened,false);
 assert.equal(api.makeDraft({...answers,topic:''},3).stage,0);
 assert.throws(()=>api.readDraft({...original,version:2}),/Choose a Research Design draft/);
 assert.throws(()=>api.readDraft({...original,answers:{...original.answers,method:'Construct a proof'}}),/unsupported aim or method/);
});
