const {test}=require('node:test'),a=require('node:assert/strict'), C=require('../circuit-studio-45-preview'), DC=require('../circuit-preview-model');
const fixture=require('../wheatstone-diamond.circuit.json');
test('straight connects arbitrary-angle pins and preserves intentional bends',()=>{
 const p=[[10,10],[95,60],[120,110]];
 a.deepEqual(C.wirePath(p,'straight'),p);
 a.deepEqual(C.wirePath([p[0],p[0],p[1]],'straight'),p.slice(0,2));
 a.deepEqual(C.wirePath(p,'orthogonal'),[[10,10],[95,10],[95,60],[120,60],[120,110]]);
 a.deepEqual(C.wirePath([[0,0],[10,10]],undefined,true),[[0,0],[10,10]]);
});
test('straight geometry survives project JSON and preserves electrical behavior',()=>{
 const d=C.valid(JSON.parse(JSON.stringify(fixture))), s=d.sheets[0], w=s.wires[3];
 a.equal(C.route(s,w).length,2);a.equal(w.routing,'straight');
 const changed=structuredClone(d);changed.sheets[0].wires[3].routing='orthogonal';
 a.equal(C.route(changed.sheets[0],changed.sheets[0].wires[3]).length,3);
 a.deepEqual(DC.analyze(C,d,.35),DC.analyze(C,changed,.35));
 w.routing='invalid';a.throws(()=>C.valid(d));
});
