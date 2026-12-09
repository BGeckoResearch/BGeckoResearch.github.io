'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const core=require('../js/research-core.js');
const file=new URL('file://'+__filename);
const scripts='../js/research-ui-audit.js';
function setup(research=core){
  class Node {
    constructor(tag){this.tagName=tag;this.childNodes=[];this.children=this.childNodes;this.listeners=new Map();this.style={setProperty(){}};this.dataset={};this.value='';this.textContent='';this.disabled=true;}
    addEventListener(name,fn){this.listeners.set(name,fn);}
    dispatch(name,target=this){return this.listeners.get(name)?.({preventDefault(){},target});}
    append(...nodes){this.childNodes.push(...nodes);}
    replaceChildren(...nodes){this.childNodes.splice(0,this.childNodes.length,...nodes.flatMap(n=>n.tagName==='#fragment'?n.children:[n]));}
    setAttribute(){}
    insertAdjacentElement(){}
    allText(){return [this.textContent,...this.childNodes.map(n=>n.allText())].join(' ');}
  }
  const nodes=new Map();
  const get=id=>{if(!nodes.has(id))nodes.set(id,new Node('#element'));return nodes.get(id);};
  const ex=['markov','calibration','spiking','sweep'].map(k=>{const n=get(k+'-export');n.dataset.export=k;return n;});
  for(const [id,value] of Object.entries({
    'markov-matrix':'0 1\n1 0','markov-initial':'1 0','markov-steps':'8',
    'calibration-input':'0.25,0,0.5\n0.75,1,0.5','calibration-bins':'5','calibration-seed':'2026',
    'lif-rest':'-65','lif-reset':'-65','lif-thr':'-50','lif-tau':'20','lif-res':'100','lif-current':'0.25','lif-ref':'2','lif-duration':'200'
  }))get(id).value=value;
  get('calibration-input').parentElement=new Node('label');
  const document={getElementById:get,createElement:n=>new Node(n),createDocumentFragment:()=>new Node('#fragment'),createElementNS:(_,n)=>new Node(n),querySelectorAll:()=>ex,querySelector:sel=>get(sel.split('"')[1]+'-export')};
  const window={GardenResearch:research,GardenMarkovDiagram:()=>new Node('diagram')};
  runInNewContext(readFileSync(new URL(scripts,file),'utf8'),{window,document,AbortController,DOMException});
  return {get,adapters:window.GardenRunAdapters};
}
test('editing an invalid Markov matrix hides old tables, disables export, and blocks snapshot',async()=>{
 const {get,adapters}=setup(), form=get('markov-form'), output=get('markov-results'), input=get('markov-matrix');
 await form.dispatch('submit');
 assert.ok(output.children.length>0);
 assert.match(output.allText(),/does not imply convergence/);
 assert.equal(get('markov-export').disabled,false);
 assert.ok(adapters.markov.capture());
 input.value='0.8 0.3\n0 1';
 form.dispatch('input',input);
 assert.equal(output.children.length,0);
 assert.equal(get('markov-export').disabled,true);
 assert.equal(adapters.markov.capture(),null);
 await form.dispatch('submit');
 assert.match(get('markov-status').textContent,/rows? must sum to 1/i);
 assert.equal(output.children.length,0);
 input.value='0.5 0.5\n0.5 0.5';
 await form.dispatch('submit');
 assert.ok(output.children.length>0);
 assert.equal(get('markov-export').disabled,false);
});
test('calibration displays independent-row and degenerate-interval caveats, then clears them with stale data',async()=>{
 const {get,adapters}=setup(), form=get('calibration-form'), output=get('calibration-results'), input=get('calibration-input');
 await form.dispatch('submit');
 assert.match(output.allText(),/zero observed width/);
 assert.match(output.allText(),/500 resamples, seed 2026/);
 assert.match(output.allText(),/independent rows/);
 input.value='bad';
 form.dispatch('input',input);
 await form.dispatch('submit');
 assert.equal(output.children.length,0);
 assert.equal(get('calibration-export').disabled,true);
 assert.equal(adapters.calibration.capture(),null);
});
test('a rejected neuron run cannot leave a prior result or exports visible',async()=>{
 const {get}=setup(), form=get('spiking-form'), output=get('spiking-results'), input=get('lif-tau');
 await form.dispatch('submit');
 assert.ok(output.children.length>0);
 input.value='0';
 await form.dispatch('submit');
 assert.equal(output.children.length,0);
 assert.equal(get('sweep-export').disabled,true);
});

test('a late calculation cannot repopulate results after its inputs changed',async()=>{
 let release;
 let called;
 const started=new Promise(resolve=>{called=resolve;});
 const deferred={...core,cooperative(name,args){
   return new Promise(resolve=>{
     release=()=>resolve(core.workerCalculate(name,args));
     called();
   });
 }};
 const {get,adapters}=setup(deferred), form=get('markov-form'), input=get('markov-matrix');
 const pending=form.dispatch('submit');
 await started;
 input.value='0.5 0.5\n0.5 0.5';
 form.dispatch('input',input);
 release();
 await pending;
 assert.equal(get('markov-results').children.length,0);
 assert.equal(get('markov-export').disabled,true);
 assert.equal(adapters.markov.capture(),null);
 assert.match(get('markov-status').textContent,/Inputs changed/);
});
