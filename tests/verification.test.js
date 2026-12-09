'use strict';
const {test}=require('node:test'),A=require('node:assert/strict');
const v=require('../circuit-verification-model');
test('CSV parser accepts BOM, order variants and rejects invalid evidence',()=>{
 A.deepEqual(v.parseCSV('\uFEFFgain_db,frequency_hz\r\n-1.2,20\r\n-3,100\r\n'),[[20,-1.2],[100,-3]]);
 for(const csv of ['hz,db\n10,2\n20,3','frequency_hz,gain_db\n10,1\n10,2','frequency_hz,gain_db\n12,1\n5,2','frequency_hz,gain_db\n10,NaN\n20,3','frequency_hz,gain_db\n10, =10\n20,3'])A.throws(()=>v.parseCSV(csv));
});
test('Log interpolation is exact at bins and refuses extrapolation',()=>{
 const r=[[10,0],[100,-20]];
 A.equal(v.logValue(r,10),0);A.ok(Math.abs(v.logValue(r,Math.sqrt(1000))+10)<1e-12);
 A.equal(v.logValue(r,100),-20);A.equal(v.logValue(r,5),null);
});
test('Uncertainty separates pass, fail, inconclusive and not covered',()=>{
 A.equal(v.verdict(-2.98,-3.1,.05).status,'Pass');
 A.equal(v.verdict(-3.3,-3.1,.05).status,'Fail');
 A.equal(v.verdict(-3.13,-3.1,.05).status,'Inconclusive');
 A.equal(v.verdict(-3.13,-3.1,null).status,'Uncertainty not supplied');
 A.equal(v.verdict(null,-3.1,.05).status,'Not covered');
});
test('Known offset and excluded trace points give the expected residual',()=>{
 const x=v.compare([[10,0],[100,-10]],[[5,-1],[10,-1],[100,-11],[105,-20]],100,-10.5,.2);
 A.equal(x.model.status,'Pass');A.equal(x.measurement.status,'Fail');A.equal(x.rmse,1);A.equal(x.residuals.length,2);
});
test('Factorial reports high-minus-low main and interaction effects',()=>{
 const p=v.cases(5,10).map(k=>({...k,db:8+2*k.a+4*k.b+.5*k.a*k.b}));
 A.deepEqual(v.effects(p),{r:4,c:8,interaction:1});A.equal(p[0].applyR(100),95);A.equal(p[3].applyC(100),110.00000000000001);
});
