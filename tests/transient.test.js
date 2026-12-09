const {test}=require('node:test'),{ok,throws,equal}=require('node:assert/strict');
const transient=require('../garden-v1.3.0-circuit-bench-transient');
const cmp=(got,want,tol)=>ok(Math.abs(got-want)<tol,got+' vs '+want);
const add=(id,type,a,b,value)=>({id,ref:id,type,a,b,value});
const v=add('V1','source','vin','g',0),r=add('R1','resistor','vin','out',1e4),c=add('C1','capacitor','out','g',1e-7);
const fixture={components:[v,r,c],channels:[{a:'vin',b:'g'},{a:'out',b:'g'}],duration:.008,steps:3200,shape:'step',frequency:100,amplitude:1,drive:'V1'};
test('RC transient, 1 ms point and refinement',()=>{
 const a=transient(fixture),b=transient({...fixture,steps:6400});
 const want=1-Math.exp(-1);cmp(a[399][2],want,.0005);cmp(b[799][2],want,.00024);equal(a[399][1],1);
 ok(Math.abs(b[799][2]-want)<Math.abs(a[399][2]-want));
});
test('RLC network follows damped step response',()=>{
 const R=80,L=.01,C=1e-6, d=.004;
 const a=transient({...fixture,duration:d,steps:8000,components:[v,add('R1','resistor','vin','x',R),add('L1','inductor','x','out',L),add('C1','capacitor','out','g',C)]});
 const alpha=R/(2*L),omega=Math.sqrt(1/(L*C)-alpha*alpha),t=.0003;
 cmp(a[599][2],1-Math.exp(-alpha*t)*(Math.cos(omega*t)+alpha/omega*Math.sin(omega*t)),.003);
});
test('Sine drive and circuit errors',()=>{
 const a=transient({...fixture,shape:'sine',duration:.01,steps:4000});
 cmp(a[999][1],1,1e-12);
 throws(()=>transient({...fixture,shape:'sine',frequency:1e7}),/32/);
 throws(()=>transient({...fixture,components:[v,r,c,add('V2','source','vin','g',0)]}),/unique/);
 throws(()=>transient({...fixture,components:[v,r,c,add('R2','resistor','f','x',100)]}),/ground/);
});
