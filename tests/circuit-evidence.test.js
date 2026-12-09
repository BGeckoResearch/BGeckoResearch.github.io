'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const C=require('../garden-v1.3.0-circuit-studio.js');
const D=require('../circuit-digital-core.js');
const E=require('../circuit-evidence.js');
const G=require('../garden-v1.3.0-run.js');
const versions={editor:'1.3.0',measurement:1,verification:'1.0.0',logic:D.version};
const make=()=>{
 const project=C.blank();
 const editor=G.envelope('circuit',{project,activeSheet:project.sheets[0].id,zoom:1.5,analysis:{test:true}});
 return {editor,project};
};
function evidence(project){
 const {code,stimulus}=D.demo;
 const r=D.run(code,stimulus);
 return {
   measurement:{format:'bgecko-circuit-bench',version:1,project,settings:{mode:'sweep'}},
   verification:{type:'bgecko-circuit-verification',version:'1.0.0',project,settings:{},traces:{},recorded:{}},
   logic:{schema:'bgecko.digital-run',version:D.version,code,stimulus,record:{trace:r.rows},selectedEdge:1}
 };
}
test('schematic links strip only circuit analysis inputs and keep legacy file data untouched',()=>{
 const {editor,project}=make(),n=G.schematicOnly(editor);
 assert.deepEqual(n.inputs,{project,activeSheet:editor.inputs.activeSheet,zoom:1.5});
 assert.deepEqual(editor.inputs.analysis,{test:true});
 const existing=G.envelope('markov',{steps:5});
 assert.equal(G.schematicOnly(existing),existing);
});
test('evidence contains only selected portable bench payloads with explicit replay instructions',()=>{
 const {editor,project}=make(),all=evidence(project);
 const packet=E.pack(editor,{measurement:all.measurement,logic:all.logic},versions,C.valid);
 assert.deepEqual(packet.editor,editor);
 assert.deepEqual(packet.benches,{measurement:all.measurement,logic:all.logic});
 assert.equal(packet.replay.length,4);
 assert.match(packet.replay[2].instructions,/Open & rerun study/);
 assert.match(packet.replay[3].instructions,/Open logic run/);
 assert.equal(JSON.stringify(E.validate(JSON.parse(JSON.stringify(packet)),versions,C.valid)),JSON.stringify(packet));
 assert.ok(E.limit(packet));
});
test('unpack rejects unknown entry types, incompatible versions, and invalid project references',()=>{
 const {editor,project}=make(),all=evidence(project);
 const p=E.pack(editor,all,versions,C.valid);
 assert.throws(()=>E.validate({...p,version:2},versions,C.valid),/not a supported/);
 assert.throws(()=>E.validate(p,{...versions,editor:'9.9.9'},C.valid),/editor version/);
 assert.throws(()=>E.validate(p,{...versions,logic:'9.9.9'},C.valid),/unsupported version/);
 assert.throws(()=>E.validate({...p,benches:{unknown:{}}},versions,C.valid),/supported bench/);
 assert.throws(()=>E.validate({...p,editor:{...editor,inputs:{...editor.inputs,activeSheet:'invalid'}}},versions,C.valid),/saved active sheet/);
 assert.throws(()=>E.validate({...p,benches:{logic:{...all.logic,code:'x'.repeat(1000000)}}},versions,C.valid),/too large/);
});
test('archive copies do not reference the private preview evidence wiring',()=>{
 for(const path of ['garden-v1.1.1.html','circuit-studio-v1.2.2.html','garden-run.js']){
  const data=fs.readFileSync(path,'utf8');
  assert.doesNotMatch(data,/circuit-evidence\.js|data-preview-schematic-share|Copy schematic link/);
 }
});
