'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../catalog/app.js'),'utf8');
function setup(hash){
  const nodes=new Map(),urls=[],w={};let finish,fail;
  const request=new Promise((resolve,reject)=>{finish=resolve;fail=reject;});
  const location={hash,pathname:'/',href:'https://example.test/'};
  const make=()=>({options:[],value:'',children:[],addEventListener(){},replaceChildren(...x){this.options=x;},
    add(x){this.options.push(x);},append(x){this.children.push(x);},querySelector(s){return s==='iframe'?this.children[0]:null;},setAttribute(){}});
  const node=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id);};
  const document={getElementById:node,querySelector:s=>node(s.slice(1)),createElement:make};
  const window={addEventListener(type,fn){w[type]=fn;}};
  class Option{constructor(label,value){Object.assign(this,{label,value});}}
  vm.runInNewContext(source,{URL,URLSearchParams,document,window,location,Option,fetch(url){urls.push(url);return request;}});
  return {urls,node,route(hash){location.hash=hash;w.hashchange();},async success(){
    finish({ok:true,json:async()=>({records:[['777','REFERENCE','United States','LEO','Astronomy']]})});
    await new Promise(setImmediate);
  },async failure(){fail(Error('Network unavailable'));await new Promise(setImmediate);}};
}
test('non-catalog startup and Orbit Lab handoff do not request the catalog',()=>{
  const s=setup('#markov');s.route('#circuit');s.route('#space?norad=60133');
  assert.deepEqual(s.urls,[]);
  const frame=s.node('space-frame-wrap').children[0];
  assert.equal(frame.src,'orbit-lab.html?embedded=1&norad=60133');
  assert.match(s.node('orbit-catalog-status').textContent,/60133/);
});
test('direct links, repeated visits, and route changes during load share one request',async()=>{
  const s=setup('#satellite-catalog?id=49260');
  s.route('#markov');s.route('#satellite-catalog?id=60133');
  assert.deepEqual(s.urls,['catalog/catalog-index.json']);
  await s.success();
  assert.match(s.node('profile').innerHTML,/GOES-19/);
  assert.match(s.node('profile').innerHTML,/#space\?norad=60133/);
  s.route('#satellite-catalog?id=777');
  assert.match(s.node('profile').innerHTML,/REFERENCE/);
  assert.equal(s.urls.length,1);
});
test('offline catalog entry shows featured records rather than a blank pane',async()=>{
  const s=setup('#circuit');s.route('#satellite-catalog?id=20580');
  await s.failure();
  assert.match(s.node('catalog-provenance').innerHTML,/Full snapshot unavailable/);
  assert.match(s.node('profile').innerHTML,/Hubble Space Telescope/);
});
