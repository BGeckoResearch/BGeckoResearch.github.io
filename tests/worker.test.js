'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),{test}=require('node:test'),A=require('node:assert/strict');
const dir=path.join(__dirname,'..');const replies=[];
const ctx=vm.createContext({crypto:require('crypto').webcrypto,TextEncoder,setTimeout,postMessage:r=>replies.push(r)});
ctx.self=ctx;
ctx.importScripts=(...scripts)=>scripts.forEach(name=>vm.runInContext(fs.readFileSync(path.join(dir,name),'utf8'),ctx,{filename:name}));
ctx.importScripts('garden-v1.3.0-circuit-worker.js');
const C=ctx.CircuitStudio,D=ctx.CircuitPreview,L=ctx.CircuitLabModel;
const go=data=>{ctx.onmessage({data});return replies.at(-1);};
const near=(a,b,t)=>A.ok(Math.abs(a-b)<t,a+' != '+b);
test('AC worker: twelve decade-spaced RC cases match magnitude and phase analytically',()=>{
 const p=D.block(C,'divider'),drive=L.acOptions(C,p).sources[0].key;
 for(let i=0;i<12;i++){
  const r=1e2*1.55**i,c=1e-8*1.44**i,f0=12+i*11;
  p.sheets[0].parts.find(x=>x.ref==='R1').value=r+' Ω'; p.sheets[0].parts.find(x=>x.ref==='C1').value=c+' F';
  const reply=go({kind:'ac',project:p,options:{drive,plus:'n:VOUT',minus:'g',f0,f1:f0*1000,gbw:2e7}});
  A.ok(!reply.error,reply.error);A.equal(reply.result.length,81);
  for(const {f,mag,phase} of reply.result){const w=2*Math.PI*f*r*c;near(mag,1/Math.sqrt(1+w*w),1e-10);near(phase,-Math.atan(w)*180/Math.PI,1e-8);}
 }
});
test('Tolerance fixture: two passes, one failure, check on the exact frequency',()=>{
 const p=D.block(C,'divider'),drive=L.acOptions(C,p).sources[0].key;
 const answers=[95,100,105].map(n=>{
  p.sheets[0].parts.find(x=>x.ref==='C1').value=n+' nF';
  const f0=159.15494309189535;
  return go({kind:'ac',project:p,options:{drive,plus:'n:VOUT',minus:'g',f0,f1:f0*1.01,gbw:2e7}}).result[0].db;
 });
 A.deepEqual(answers.map(x=>x>=-3.1),[true,true,false]);near(answers[2],-3.2273600446994988,1e-10);
});
test('Worker returns model errors cleanly rather than numerical answers',()=>{
 const p=D.block(C,'divider'),drive=L.acOptions(C,p).sources[0].key;
 p.sheets[0].wires.pop();
 const r=go({kind:'ac',project:p,options:{drive,plus:'n:VOUT',minus:'g',f0:1,f1:100,gbw:2e7}});
 A.ok(r.error);A.ok(!r.result);
});
test('Transient worker detects coarse time-step sensitivity and convergence',()=>{
 const components=[['s','source','i','g',0],['r','resistor','i','o',1e4],['c','capacitor','o','g',1e-7]].map(([id,type,a,b,value])=>({id,type,a,b,value,ref:id}));
 const spec={components,channels:[{a:'i',b:'g'},{a:'o',b:'g'}],duration:.008,steps:400,drive:'s',shape:'step',amplitude:1,frequency:10};
 const coarse=go({kind:'transient',spec}).result, fine=go({kind:'transient',spec:{...spec,steps:3200}}).result;
 A.ok(coarse.check.ratios[1]>=.003);A.ok(fine.check.ratios[1]<.0006);A.equal(fine.rows.length,3200);
 near(fine.rows[399][2],1-Math.exp(-1),.0005);
});
