(()=>{
'use strict';
const core=window.GardenDigital,root=document.getElementById('digital-logic-bench');
if(!root||!core)return;
const $=id=>root.querySelector('#dg-'+id), text=(node,s)=>{node.textContent=s;return node;};
function el(tag,s){const n=document.createElement(tag);if(s!==undefined)n.textContent=s;return n;}
const hex=(v,w)=>w===1?plain(v):v===null?'X':'0x'+v.toString(16).toUpperCase().padStart(Math.ceil(w/4),'0');
const plain=v=>v===null?'X':String(v);
let result=null,last=null,edge=1;
function status(t,kind=''){text($('status'),t);$('status').dataset.kind=kind;}
function setState(on){$('results').hidden=!on;$('save').disabled=!on;$('csv').disabled=!on;}
function invalidate(){if(!result)return;result=null;last=null;setState(false);status('Inputs changed. Run logic to update the results.');}
function load(sample,execute=false){
 $('code').value=sample.code;$('inputs').value=sample.stimulus;
 result=null;last=null;setState(false);
 if(execute)simulate();else status('Counter loaded. Select Run logic to check reset, hold, and increment.');
}
function svgNode(tag,attrs,content){
 const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v] of Object.entries(attrs||{}))n.setAttribute(k,String(v));
 if(content!==undefined)n.textContent=content;
 return n;
}
function describeRow(r){
 return 'Edge '+r.cycle+'. '+Object.entries(r.inputs).map(([n,v])=>n+' '+plain(v)).join(', ')+
  (Object.keys(r.inputs).length?'. ':'')+result.module.outputs.map(p=>p.name+' '+plain(r.before[p.name])+' → '+plain(r.outputs[p.name])).join(', ')+
  (r.checks.length?'. '+r.checks.map(x=>x.signal+': '+(x.pass?'matched '+plain(x.expected):'expected '+plain(x.expected)+', got '+plain(x.actual))).join('; '):'. No assertions on this edge.');
}
function renderWave(){
 const {rows,module:m}=result, k=rows.length;
 let start=Math.max(0,Math.min(k-12,edge-3)), group=rows.slice(start,start+12);
 const lanes=[{name:m.clock,w:1,clock:true},...m.inputs,...m.outputs];
 const labelW=120,step=74,width=labelW+group.length*step+18,height=32+lanes.length*37;
 const svg=svgNode('svg',{width,height,viewBox:'0 0 '+width+' '+height,role:'img','aria-label':'Timing diagram, edges '+group[0].cycle+' to '+group.at(-1).cycle});
 const draw=(t,a,v)=>svg.append(svgNode(t,a,v));
 group.forEach((r,i)=>{
  const x=labelW+i*step;
  if(r.checks.some(c=>!c.pass))draw('rect',{x,y:0,width:step,height,fill:'#fff0ed'});
  if(r.cycle===edge)draw('rect',{x:x+1,y:1,width:step-2,height:height-2,fill:'none',stroke:'#176ca3','stroke-width':2});
  draw('line',{x1:x+step/2,y1:25,x2:x+step/2,y2:height,stroke:'#bdceda','stroke-dasharray':'3 3'});
  draw('text',{x:x+step/2,y:17,fill:'#1b4860','text-anchor':'middle'},r.checks.some(c=>!c.pass)?r.cycle+' !':r.cycle);
 });
 lanes.forEach((p,j)=>{
  const y=29+j*37, hi=y+8,lo=y+26;
  draw('text',{x:7,y:y+20,fill:'#13384f'},p.name.length>15?p.name.slice(0,13)+'…':p.name);
  draw('line',{x1:0,x2:width,y1:y+33,y2:y+33,stroke:'#e3eef4'});
  group.forEach((r,i)=>{
   const x=labelW+i*step,mid=x+step/2,end=x+step,o=p.dir==='output',c=p.clock;
   const pre=c?0:o?r.before[p.name]:r.inputs[p.name],post=c?1:o?r.outputs[p.name]:pre;
   const ink=c?'#48778e':o?'#176eaa':'#377459';
   if(p.w===1&&pre!==null&&post!==null){
    const a=pre?hi:lo,b=post?hi:lo;
    draw('path',{d:'M'+x+' '+a+' H'+mid+' V'+b+' H'+end,fill:'none',stroke:ink,'stroke-width':2});
    if(i&&!o&&!c){const old=group[i-1].inputs[p.name]?hi:lo;draw('line',{x1:x,y1:a,x2:x,y2:old,stroke:ink,'stroke-width':2});}
    if(i&&c)draw('line',{x1:x,y1:hi,x2:x,y2:lo,stroke:ink,'stroke-width':2});
   } else if(o&&pre!==post){
    for(const [l,v] of [[x,pre],[mid,post]]){
      draw('rect',{x:l+1,y:hi,width:step/2-2,height:18,rx:2,fill:v!==null?'#e6f2fa':'#f3edf7',stroke:ink});
      draw('text',{x:l+step/4,y:hi+13,fill:ink,'text-anchor':'middle','font-size':p.w>8?'9':'11'},hex(v,p.w));
    }
   } else{
    draw('rect',{x:x+1,y:hi,width:step-2,height:18,rx:2,fill:post!==null?'#e6f2fa':'#f3edf7',stroke:ink});
    draw('text',{x:mid,y:hi+13,fill:ink,'text-anchor':'middle'},hex(post,p.w));
   }
  });
 });
 $('wave').replaceChildren(svg);
}
function select(n){
 edge=Math.max(1,Math.min(result.rows.length,n));
 const n0=result.rows[edge-1];$('edge').value=edge;$('edge').setAttribute('aria-valuetext','Edge '+edge);
 $('prev').disabled=edge===1;$('next').disabled=edge===result.rows.length;
 text($('sample'),describeRow(n0));
 $('table').querySelectorAll('tr[data-edge]').forEach(row=>row.classList.toggle('dg-selected',Number(row.dataset.edge)===edge));
 renderWave();
}
function makeDiagram(m){
 const slot=$('diagram'),title=el('p',m.moduleName+' · rising edge of '+m.clock+' · '+m.outputs.map(p=>p.name+' ['+p.w+' bit'+(p.w>1?'s':'')+']').join(', '));
 function tree(ast){
  const list=el('ul');list.className='dg-tree';
  if(ast.kind==='block'){ast.children.forEach(x=>{const item=el('li');item.append(tree(x));list.append(item);});return list;}
  if(ast.kind==='assignment'){const item=el('li');item.append(el('code',ast.name+' ← '+core.formatExpr(ast.value)));list.append(item);return list;}
  const t=el('li');t.append(el('code','If '+core.formatExpr(ast.test)),tree(ast.yes));
  if(ast.no){t.append(el('code','Otherwise'),tree(ast.no));}else t.append(el('p','Otherwise: no assignment in this branch.'));
  list.append(t);return list;
 }
 const flow=el('div');flow.className='dg-flow';flow.setAttribute('role','group');flow.setAttribute('aria-label','Digital register update signal flow');
 const box=(a,b)=>{const x=el('div');x.className='dg-flow-box';x.append(el('strong',a),el('p',b));return x;};
 const arrow=()=>{const x=el('span','→');x.className='dg-flow-arrow';x.setAttribute('aria-hidden','true');return x;};
 flow.append(box('Inputs',m.inputs.map(p=>p.name).join(', ')||'No non-clock inputs'),arrow(),
  box('Next-value logic','Uses inputs and the prior register values'),arrow(),
  box('Registers',m.outputs.map(p=>p.name+' ['+p.w+']').join(', ')+' · latch on ↑ '+m.clock));
 const feedback=el('p','Feedback: the registers’ prior values feed the next-value logic. Unassigned registers hold their previous values.');
 feedback.className='dg-note';
 slot.replaceChildren(title,flow,feedback,tree(m.body));
}
function makeTable(m,rows){
 const table=el('table'), head=el('thead'), body=el('tbody'), hr=el('tr');
 for(const n of ['Edge',...m.inputs.map(p=>p.name),...m.outputs.map(p=>p.name+' after edge'),'Checks']){const th=el('th',n);th.scope='col';hr.append(th);}
 head.append(hr);
 for(const r of rows){
  const tr=el('tr');tr.dataset.edge=r.cycle;tr.classList.toggle('dg-bad',r.checks.some(x=>!x.pass));
  const click=el('button',String(r.cycle));click.type='button';click.className='cs-light';click.setAttribute('aria-label','Inspect edge '+r.cycle);click.onclick=()=>select(r.cycle);
  const cell=el('td');cell.append(click);tr.append(cell);
  for(const x of [...m.inputs.map(p=>r.inputs[p.name]),...m.outputs.map(p=>r.outputs[p.name])])tr.append(el('td',plain(x)));
  tr.append(el('td',r.checks.length?r.checks.map(c=>c.pass?c.signal+': pass':c.signal+': expected '+plain(c.expected)+', got '+plain(c.actual)).join('; '):'Not checked'));
  body.append(tr);
 }
 table.append(head,body);$('table').replaceChildren(table);
}
function simulate({label='',expected=null,selected=null}={}){
 try{
  const code=$('code').value,stimulus=$('inputs').value,r=core.run(code,stimulus);
  const record={cycles:r.rows.length,checks:r.checks,failures:r.failures,first:r.first,trace:r.rows};
  if(expected&&JSON.stringify(expected)!==JSON.stringify(record))throw Error('Saved evidence does not match the rerun. Check the file and engine version.');
  result=r;last={schema:'bgecko.digital-run',version:core.version,code,stimulus,record};
  makeDiagram(r.module);makeTable(r.module,r.rows);setState(true);
  $('edge').max=r.rows.length;$('jump').hidden=!r.first;select(selected??r.first?.cycle??1);
  const suffix=r.first?' First mismatch: edge '+r.first.cycle+', '+r.first.signal+' expected '+plain(r.first.expected)+', got '+plain(r.first.actual)+'.':'';
  const label2=r.checks?(r.checks-r.failures)+' of '+r.checks+' checks passed.':'No expected outputs were supplied.';
  status(label+r.rows.length+' edges. '+label2+suffix,r.first?'fail':r.checks?'pass':'');
 }catch(err){result=null;last=null;setState(false);status(err.message,'fail');}
}
function save(name,payload,mime){
 const a=el('a'),u=URL.createObjectURL(new Blob([payload],{type:mime}));a.href=u;a.download=name;root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),15000);
}
$('form').addEventListener('submit',e=>{e.preventDefault();simulate();});
$('code').addEventListener('input',invalidate);$('inputs').addEventListener('input',invalidate);
$('demo').onclick=()=>load(core.demo,true);
$('wrap-demo').onclick=()=>load(core.adjustableFixture(),true);
$('fail-demo').onclick=()=>load({...core.demo,stimulus:core.demo.stimulus.replace('0,1,4','0,1,5')},true);
$('prev').onclick=()=>select(edge-1);$('next').onclick=()=>select(edge+1);
$('jump').onclick=()=>select(result.first.cycle);$('edge').oninput=()=>select(Number($('edge').value));
const pack=()=>last?{...last,selectedEdge:edge}:null;
(window.CircuitEvidenceSources??={}).logic=pack;
$('save').onclick=()=>{const record=pack();if(record)save('bgecko-digital-logic-run.json',JSON.stringify(record,null,2),'application/json');};
$('csv').onclick=()=>{
 if(!result)return;const {module:m,rows}=result;
 const tbl=[['edge',...m.inputs.map(p=>p.name),...m.outputs.map(p=>p.name+'_after'),...m.outputs.map(p=>'expect_'+p.name),'checks_failed']];
 for(const r of rows)tbl.push([r.cycle,...m.inputs.map(p=>plain(r.inputs[p.name])),...m.outputs.map(p=>plain(r.outputs[p.name])),...m.outputs.map(p=>{const c=r.checks.find(x=>x.signal===p.name);return c?plain(c.expected):'';}),r.checks.filter(c=>!c.pass).length]);
 save('bgecko-digital-edges.csv',tbl.map(row=>row.join(',')).join('\n')+'\n','text/csv');
};
$('open').onclick=()=>$('file').click();
$('file').onchange=async()=>{
 const file=$('file').files?.[0];$('file').value='';if(!file)return;
 try{
  if(file.size>1000000)throw Error('Logic run file exceeds the 1 MB limit.');
  const raw=JSON.parse(await file.text());
  if(raw?.schema!=='bgecko.digital-run'||raw.version!==core.version||typeof raw.code!=='string'||typeof raw.stimulus!=='string'||!raw.record||!Number.isInteger(raw.selectedEdge))throw Error('This file is not a logic run for engine version '+core.version+'.');
  const expected=raw.record;
  $('code').value=raw.code;$('inputs').value=raw.stimulus;
  simulate({label:'Run reopened and verified. ',expected,selected:raw.selectedEdge});
 }catch(err){status(err.message,'fail');}
};
load(core.demo);
})();
