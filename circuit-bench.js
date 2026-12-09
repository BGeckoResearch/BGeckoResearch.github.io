(()=>{
'use strict';
const editor=window.CircuitBenchEditor,C=window.CircuitStudio,D=window.CircuitPreview,L=window.CircuitLabModel;
const anchor=document.querySelector('#cs-analysis-title')?.closest('section');
if(!editor||!anchor)return;
const workerURL=new URL('garden-v1.3.0-circuit-worker.js',document.baseURI);
const esc=C.esc;
const colors=['#1375ac','#b43c56','#19775c','#7455a4','#ad5a15','#314c72','#8e3f83','#5c6a10','#313a43'];
const box=document.createElement('section');
box.className='cb-panel';box.id='circuit-bench';box.setAttribute('aria-labelledby','cb-title');
box.innerHTML=`<h3 id="cb-title">Measurement Bench</h3>
<p>See what changes when a component varies, where a circuit misses its spec, and how to reproduce the result.</p>
<p class="cb-start"><b>Try it:</b> Load the RC benchmark to see how one capacitor tolerance pushes a filter out of spec.</p>
<div class="cs-bar"><button type="button" id="cb-demo">Load RC benchmark</button><button type="button" id="cb-sync" class="cs-light">Refresh from schematic</button><button type="button" id="cb-pick" class="cs-light" aria-pressed="false">Pick output on canvas</button></div>
<div class="cb-grid">
<label>Analysis<select id="cb-mode"><option value="sweep">AC tolerance sweep</option><option value="scope">Transient oscilloscope</option></select></label>
<label>Drive source<select id="cb-drive"></select></label>
<label>Output A (+)<select id="cb-a"></select></label>
<label>Reference (−)<select id="cb-ref"></select></label>
<label>Output B (optional)<select id="cb-b"></select></label>
</div>
<div class="cb-grid" id="cb-sweep">
<label>Swept component<select id="cb-part"></select></label>
<label>Values with units, comma-separated<input id="cb-values" value="95 nF, 100 nF, 105 nF" maxlength="300"></label>
<label>Start frequency (Hz)<input id="cb-low" type="number" value="20" step="any"></label>
<label>Stop frequency (Hz)<input id="cb-high" type="number" value="2000" step="any"></label>
<label>Check frequency (Hz)<input id="cb-check" type="number" value="159.15494309189535" step="any"></label>
<label>Minimum Output A gain (dB)<input id="cb-limit" type="number" value="-3.1" step="any"></label>
</div>
<div class="cb-grid" id="cb-scope" hidden>
<label>Waveform<select id="cb-shape"><option value="step">Step</option><option value="sine">Sine</option></select></label>
<label>Amplitude (V)<input id="cb-amp" value="1" type="number" step="any"></label>
<label>Sine frequency (Hz)<input id="cb-freq" value="159.155" type="number" step="any"></label>
<label>Duration (ms)<input id="cb-duration" value="8" type="number" step="any"></label>
<label>Solver steps<input id="cb-steps" value="3200" type="number" min="200" max="8000"></label>
</div>
<div class="cs-bar"><button type="button" id="cb-run">Run measurement</button><button type="button" id="cb-cancel" class="cs-light" disabled>Cancel run</button><button type="button" id="cb-csv" class="cs-light" disabled>Download traces CSV</button><button type="button" id="cb-report" class="cs-light" disabled>Download report</button></div>
<p id="cb-status" role="status" aria-live="polite">Load the benchmark or refresh the controls from your own schematic.</p>
<div class="cb-study" role="group" aria-labelledby="cb-study-title">
<h4 id="cb-study-title">Reproduce this study</h4>
<p>Save the schematic, settings, and results in one local JSON file. Open it here to recompute the results.</p>
<div class="cs-bar"><button type="button" id="cb-save" disabled>Save reproducible study</button><button type="button" id="cb-open" class="cs-light">Open &amp; rerun study</button><input id="cb-file" type="file" accept=".json,application/json" hidden></div>
<p id="cb-study-status" role="status" aria-live="polite"></p>
</div>
<div id="cb-result" class="cb-readout" hidden></div>
<details><summary>Methods and solver limits</summary><p>AC overlays use the existing small-signal solver (20 MHz op-amp gain bandwidth), and evaluate the check directly at the requested frequency. Sweeps replace one component value in a copy. They never change your schematic.</p><p>Transient uses backward Euler, zero initial capacitor voltages and inductor currents, and a fixed time step. It accepts arbitrary supported networks of resistors, capacitors, inductors and ideal voltage sources. Other sources remain at their numeric DC settings. It does not simulate semiconductors or op-amps in time domain. When possible, the bench compares against a run at twice the time step and flags visible sensitivity. This is a numerical warning, not a bound on error. The method can damp fast oscillations.</p><p>Use the study file for local replay. Download report is for reading or printing, not replay.</p></details>`;
anchor.before(box);
const $=id=>document.getElementById('cb-'+id), note=t=>$('status').textContent=t;
const studyNote=t=>$('study-status').textContent=t;
const BENCH_MAX=4*1024*1024,BUNDLE_MAX=12*1024*1024;
const settings=['mode','drive','a','ref','b','part','values','low','high','check','limit','shape','amp','freq','duration','steps'];
const controls=()=>Object.fromEntries(settings.map(k=>[k,$(k).value]));
const value=(q,k)=>{if(typeof q[k]!=='string'||!q[k].trim()||!Number.isFinite(Number(q[k])))throw Error('Enter a finite value for '+({'low':'start frequency','high':'stop frequency','check':'check frequency','limit':'minimum gain','amp':'amplitude','freq':'sine frequency'}[k]||k)+'.');return Number(q[k]);};
let worker=null,workerReject=null,generation=0,result=null,picking=false;
function options(key,rows,prefer=[]){
 const dropdown=$(key), prev=dropdown.value;
 dropdown.replaceChildren(...rows.map(([v,n])=>new Option(n,v)));
 const found=[prev,...prefer].find(v=>rows.some(r=>r[0]===v));
 if(found!==undefined)dropdown.value=found;
}
function sync(project=editor.project()){
 const {sources,nodes}=L.acOptions(C,project), n=nodes.map(o=>[o.key,o.label]);
 const part=project.sheets.flatMap(s=>s.parts.filter(p=>['resistor','inductor','capacitor'].includes(p.type)).map(p=>[s.id+'/'+p.id,s.name+' / '+p.ref+' ('+p.value+')']));
 options('drive',sources.map(o=>[o.key,o.label]));
 options('a',n,['n:VOUT','n:ADC_DP',n[1]?.[0]]);options('ref',n,['g']);
 options('b',[['','None'],...n]);options('part',part,[part.find(o=>o[1].includes(' / C1 '))?.[0]]);
 return project;
}
function mode(){const m=$('mode').value;$('sweep').hidden=m!=='sweep';$('scope').hidden=m!=='scope';$('freq').disabled=$('shape').value!=='sine';}
function cancel(msg){generation++;if(worker){worker.terminate();worker=null;}if(workerReject){const reject=workerReject;workerReject=null;reject(Error('Canceled.'));}$('run').disabled=false;$('cancel').disabled=true;if(msg)note(msg);}
function clear(){cancel();studyNote('');result=null;$('result').hidden=true;$('save').disabled=$('csv').disabled=$('report').disabled=true;}
function stopPick(){editor.pick(null);picking=false;$('pick').setAttribute('aria-pressed','false');document.querySelector('#cs-board')?.classList.remove('cb-active');}
$('pick').onclick=()=>{
 if(picking){stopPick();note('Probe selection canceled.');return;}
 sync();picking=true;$('pick').setAttribute('aria-pressed','true');document.querySelector('#cs-board')?.classList.add('cb-active');
 document.querySelector('#cs-select')?.click();
 note('Click a named net label on the schematic to set Output A.');
 editor.pick(key=>{sync();if([...$('a').options].some(o=>o.value===key)){clear();$('a').value=key;stopPick();note('Output A set to '+key.slice(2)+'.');$('a').focus({preventScroll:true});box.scrollIntoView({block:'nearest'});}});
 editor.showBoard();
};
document.addEventListener('keydown',e=>{if(picking&&e.key==='Escape'){stopPick();note('Probe selection canceled.');}});
$('sync').onclick=()=>{clear();sync();note('Controls refreshed from the current schematic.');};
$('cancel').onclick=()=>cancel('Run canceled. The schematic was not changed.');
for(const k of settings)$(k).addEventListener('change',()=>{clear();mode();note('Settings changed. Run a new measurement.');});
function fixture(){
 const d=D.block(C,'divider'),s=d.sheets[0];
 s.parts.push({id:'vin',type:'net',x:330,y:120,rot:0,ref:'VIN',value:''});
 s.wires.push({id:C.id(),a:{id:'vin',i:0},b:{id:'top',i:0},corners:[]});
 d.title='RC tolerance benchmark';return C.valid(d);
}
$('demo').onclick=async()=>{
 try{const project=fixture();if(!await editor.open(project))return;clear();sync(project);
 for(const [k,v] of Object.entries({mode:'sweep',a:'n:VOUT',ref:'g',b:'',part:project.sheets[0].id+'/r2',values:'95 nF, 100 nF, 105 nF',low:'20',high:'2000',check:'159.15494309189535',limit:'-3.1',shape:'step',amp:'1',duration:'8',steps:'3200'}))$(k).value=v;
 mode();await run();
 }catch(error){note(error.message);}
};
function topology(project,q){
 const marker=new Set(['gnd','net','junction','port','note']),active=new Set(['resistor','capacitor','inductor','source']);
 const m=new Map([['g','g']]),parts=[],wire=new Set(),pins=new Map();
 const find=k=>{if(!m.has(k))throw Error('No node with this name.');const path=[];while(m.get(k)!==k){path.push(k);k=m.get(k);}for(const p of path)m.set(p,k);return k;};
 const join=(a,b)=>{const x=find(a),y=find(b);if(x===y)return;if(y==='g')m.set(x,'g');else m.set(y,x);};
 for(const s of project.sheets){
  const key=(id,i)=>s.id+'/'+id+'/'+i;
  for(const p of s.parts){
   if(!marker.has(p.type)&&!active.has(p.type))throw Error(p.ref+' has no transient model. This mode supports R, L, C and ideal voltage sources.');
   const k=C.sym[p.type].pins.map((_,i)=>key(p.id,i));for(const a of k)m.set(a,a);
   if(p.type==='gnd')join(k[0],'g');
   if(p.type==='net'&&p.ref.trim()){
    const n='n:'+p.ref.trim();if(pins.has(n))join(k[0],pins.get(n));else pins.set(n,k[0]);
   }
   if(active.has(p.type))parts.push({p,k,id:s.id+'/'+p.id});
  }
  for(const w of s.wires){const a=key(w.a.id,w.a.i),b=key(w.b.id,w.b.i);join(a,b);wire.add(a);wire.add(b);}
 }
 if(![...wire].some(k=>find(k)==='g'))throw Error('Add a ground reference and connect it.');
 const net=k=>k==='g'?'g':find(pins.get(k));
 const components=parts.map(({p,k,id})=>{
  const missing=k.findIndex(a=>!wire.has(a));if(missing!==-1)throw Error(p.ref+' pin '+(missing+1)+' is unwired.');
  return {id,ref:p.ref,type:p.type,a:find(k[0]),b:find(k[1]),value:id===q.drive?0:D.readValue(p,0)};
 });
 const channels=[{a:find(components.find(p=>p.id===q.drive)?.a),b:find(components.find(p=>p.id===q.drive)?.b)},...([q.a,...(q.b?[q.b]:[])].map(n=>({a:net(n),b:net(q.ref)})))];
 return {components,channels};
}
const fmt=(x,n=4)=>Number.isFinite(x)?x.toFixed(n):'below range';
const db=g=>20*Math.log10(Math.max(g,1e-15));
function askSolver(message,token){
 return new Promise((resolve,reject)=>{
  if(token!==generation){reject(Error('Canceled.'));return;}
  worker||=new Worker(workerURL);workerReject=reject;
  worker.onmessage=e=>{
   if(token!==generation)return;
   workerReject=null;
   if(e.data.error)reject(Error(e.data.error));else resolve(e.data.result);
  };
  worker.onerror=()=>{workerReject=null;reject(Error('The background solver could not start.'));};
  worker.postMessage(message);
 });
}
function exposure(project,q){
 if(!q.drive)throw Error('Add a connected voltage source, then refresh from the schematic.');
 if(!q.a||q.a===q.ref||q.b&&(q.b===q.ref||q.b===q.a))throw Error('Choose distinct probes, each different from the reference.');
 return {project,q};
}
async function sweeps(project,q,token){
 const source=q.drive,f0=value(q,'low'),f1=value(q,'high'),fc=value(q,'check'),lim=value(q,'limit');
 if(f0<.001||f1<=f0||f1>1e10||fc<f0||fc>f1)throw Error('Use a valid frequency range from 0.001 Hz to 10 GHz and keep the check inside it.');
 const vals=q.values.split(',').map(x=>x.trim());if(!q.part||vals.length>9||vals.some(x=>!x||x.length>30)||new Set(vals).size!==vals.length)throw Error('Choose a component and 1 to 9 distinct nonempty values.');
 const traces=[],rows=[];
 for(let i=0;i<vals.length;i++){
  if(token!==generation)return null;
  note('Solving case '+(i+1)+' of '+vals.length+'…');
  const d=structuredClone(project);const p=d.sheets.flatMap(s=>s.parts.filter(p=>s.id+'/'+p.id===q.part))[0];if(!p)throw Error('The swept component is no longer on the schematic.');
  p.value=vals[i];
  const units={resistor:/(?:Ω|ohms?)$/i,capacitor:/F$/,inductor:/H$/};
  if(!units[p.type]?.test(p.value))throw Error(p.ref+': enter values with units, such as 10 kΩ, 100 nF, or 10 µH.');
  D.readValue(p,0);
  const solve=(net,a,b)=>askSolver({kind:'ac',project:d,options:{drive:source,plus:net,minus:q.ref,f0:a,f1:b,gbw:2e7,noise:false}},token);
  const map=a=>a.map(r=>[r.f,db(r.mag),r.phase]);
  const actual=fc===1e10?(await solve(q.a,fc/1.01,fc)).at(-1):(await solve(q.a,fc,Math.min(fc*1.01,1e10)))[0];
  const measured=db(actual.mag);
  rows.push([p.value,measured,actual.phase,measured>=lim]);
  traces.push({label:'A / '+p.value,rows:map(await solve(q.a,f0,f1)),color:colors[i],dash:false});
  if(q.b)traces.push({label:'B / '+p.value,rows:map(await solve(q.b,f0,f1)),color:colors[i],dash:true});
 }
 return {traces,rows,x:'Frequency (Hz)',y:'Gain (dB)',log:true,fc,lim};
}
async function time(project,q,token){
 const spec={...topology(project,q),duration:value(q,'duration')/1000,steps:value(q,'steps'),shape:q.shape,amplitude:value(q,'amp'),frequency:value(q,'freq'),drive:q.drive};
 const {rows,check}=await askSolver({kind:'transient',spec},token);
 return {traces:['Drive','Output A',...(q.b?['Output B']:[])].map((label,i)=>({label,color:colors[i],rows:rows.map(r=>[r[0]*1000,r[i+1]]),dash:i===0})),x:'Time (ms)',y:'Voltage (V)',log:false,check,dt:spec.duration/spec.steps};
}
function plot(w){
 const xs=w.traces[0].rows.map(r=>r[0]), ys=w.traces.flatMap(t=>t.rows.map(r=>r[1]));
 if(w.log)ys.push(w.lim);
 const y0=Math.min(...ys),y1=Math.max(...ys), pad=(y1-y0)*.08||.1;
 const xmin=xs[0],xmax=xs.at(-1),X=x=>68+550*(w.log?Math.log(x/xmin)/Math.log(xmax/xmin):(x-xmin)/(xmax-xmin));
 const Y=y=>206-185*(y-(y0-pad))/(y1-y0+2*pad);
 const grid=Array.from({length:5},(_,i)=>{
  const y=y0-pad+i*(y1-y0+2*pad)/4,x=w.log?xmin*(xmax/xmin)**(i/4):xmin+(xmax-xmin)*i/4;
  return `<path d="M68 ${Y(y)}H618 M${X(x)} 21V206" stroke="#d3e4ed" fill="none"/><text x="63" y="${Y(y)+4}" text-anchor="end">${fmt(y,1)}</text><text x="${X(x)}" y="225" text-anchor="middle">${Number(x.toPrecision(4))}</text>`;
 }).join('');
 const paths=w.traces.map(t=>`<polyline fill="none" stroke="${t.color}" stroke-width="2.5" ${t.dash?'stroke-dasharray="7 5"':''} points="${t.rows.filter((_,i,a)=>i%Math.max(1,Math.floor(a.length/1100))===0||i===a.length-1).map(r=>X(r[0]).toFixed(2)+','+Y(r[1]).toFixed(2)).join(' ')}"/>`).join('');
 const bands=w.log?`<path d="M${X(w.fc)} 21V206 M68 ${Y(w.lim)}H618" stroke="#a33a3a" stroke-dasharray="4 4" fill="none"/>`:'';
 const table=w.rows?`<p><b>${w.rows.filter(r=>r[3]).length}/${w.rows.length} pass</b> at ${fmt(w.fc,3)} Hz (Output A, gain ≥ ${w.lim} dB).</p><div class="cb-scroll" tabindex="0" aria-label="Tolerance results"><table><thead><tr><th>Component value</th><th>Gain</th><th>Phase</th><th>Margin</th><th>Check</th></tr></thead><tbody>${w.rows.map(r=>`<tr><td>${esc(r[0])}</td><td>${fmt(r[1])} dB</td><td>${fmt(r[2],2)}°</td><td>${fmt(r[1]-w.lim,4)} dB</td><td class="${r[3]?'cb-pass':'cb-fail'}">${r[3]?'Pass':'Fail'}</td></tr>`).join('')}</tbody></table></div>`:'';
 const convergence=!w.log?(w.check?(()=>{
  const ratio=Math.max(...w.check.ratios.slice(1)),diff=Math.max(...w.check.diff.slice(1));
  const caution=ratio>.005;
  return `<p class="${caution?'cb-fail':''}"><b>${caution?'Time-step sensitivity':'Time-step check'}</b>: max output change ${(ratio*100).toPrecision(3)}% of peak (${diff.toPrecision(3)} V) against a coarser run. Step: ${(w.dt*1e6).toPrecision(4)} µs.${caution?' Increase solver steps and compare again.':''}</p>`;
 })():'<p>Time-step comparison unavailable. Use an even step count of at least 400, with at least 64 steps per sine period.</p>'):'';
 $('result').innerHTML=`<p><b>${esc(w.y)} vs. ${esc(w.x)}</b></p><div class="cb-legend">${w.traces.map(t=>`<span style="--trace:${t.color}">${esc(t.label)}${t.dash?' (dashed)':''}</span>`).join('')}</div><svg viewBox="0 0 635 250" role="img" aria-label="${esc(w.y)} vs. ${esc(w.x)}" font-size="12" fill="#25495e">${grid}${bands}${paths}<line id="cb-cursor-line" y1="21" y2="206" stroke="#23304a"/><text x="343" y="245" text-anchor="middle">${esc(w.x)}</text></svg><label for="cb-cursor">Measurement cursor</label><input class="cb-cursor" id="cb-cursor" type="range" min="0" max="${xs.length-1}" value="${Math.floor(xs.length/2)}"><p id="cb-reading"></p>${table}${convergence}`;
 function read(){
  const i=+$('cursor').value,x=xs[i],px=X(x);
  $('cursor-line').setAttribute('x1',px);$('cursor-line').setAttribute('x2',px);
  $('reading').textContent=Number(x.toPrecision(6))+' '+(w.log?'Hz':'ms')+' · '+w.traces.map(t=>t.label+': '+fmt(t.rows[i][1],3)+(w.log?' dB, '+fmt(t.rows[i][2],2)+'°':' V')).join(' · ');
 }
 $('cursor').oninput=read;read();$('result').hidden=false;
}
async function run({replayed=false}={}){
 sync();const saved=controls();clear();const token=generation;
 try{
  const project=editor.project();exposure(project,saved);
  $('run').disabled=true;$('cancel').disabled=false;note('Solving the current schematic…');
  const out=saved.mode==='sweep'?await sweeps(project,saved,token):await time(project,saved,token);
  if(!out||token!==generation)return;
  if(JSON.stringify(project)!==JSON.stringify(editor.project())){note('Schematic changed during the run. Refresh from the schematic and run again.');return;}
  plot(out);result={project,saved,out};$('save').disabled=$('csv').disabled=$('report').disabled=false;
  note(saved.mode==='sweep'?'Tolerance sweep complete.':'Transient complete. Compare the drive and output with the cursor.');
  if(replayed)studyNote('Study opened and rerun from the saved schematic and settings.');
 }catch(error){if(token===generation)note(error.message);}
 finally{if(token===generation)cancel();}
}
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);}
$('run').onclick=run;
const pack=()=>result&&JSON.stringify(result.project)===JSON.stringify(editor.project())?{format:'bgecko-circuit-bench',version:1,project:result.project,settings:result.saved}:null;
const recordedStudy=()=>{
 const run=pack();
 if(!run)return null;
 const {rows,log,fc,lim,traces,dt}=result.out;
 return {...run,recorded:{kind:'simulation',columns:log?['frequency_hz','gain_db','phase_deg']:['time_ms','voltage_v'],
  ...(log?{checkFrequencyHz:fc,minimumGainDb:lim,checks:rows}:{timeStepSeconds:dt}),
  traces:traces.map(({label,rows})=>({label,rows}))}};
};
(window.CircuitEvidenceSources??={}).measurement=recordedStudy;
$('save').onclick=()=>{
 try{
  const record=recordedStudy();
  if(!record||settings.some(k=>record.settings[k]!==$(k).value))throw Error('The schematic or settings changed. Run a new measurement before saving.');
  const json=JSON.stringify(record);
  if(new TextEncoder().encode(json).length>BENCH_MAX)throw Error('This study exceeds 4 MiB. Shorten the run or reduce the sweep before saving.');
  download('circuit-bench.run.json',json,'application/json');
  studyNote('Study downloaded. Use Open & rerun study to reproduce it.');
 }catch(error){studyNote(error.message);}
};
$('csv').onclick=()=>{if(result)download('circuit-bench-traces.csv','trace,'+(result.out.log?'frequency_hz,gain_db,phase_deg':'time_ms,voltage_v')+'\n'+result.out.traces.flatMap(t=>t.rows.map(r=>['"'+t.label.replaceAll('"','""')+'"',...r].join(','))).join('\n'),'text/csv');};
$('report').onclick=()=>{
 if(!result)return;
 const {project,saved,out}=result;
 const labels={drive:'Drive source',a:'Output A',ref:'Reference',b:'Output B',part:'Swept component'};
 const match=key=>[...$(key).options].find(x=>x.value===saved[key])?.text||'None';
 const items=Object.entries(saved).filter(([k])=>k==='mode'||['drive','a','ref','b'].includes(k)||(out.log?['part','values','low','high','check','limit']:['shape','amp','freq','duration','steps']).includes(k));
 const names={low:'Start (Hz)',high:'Stop (Hz)',check:'Check (Hz)',limit:'Minimum gain (dB)',amp:'Amplitude (V)',freq:'Sine frequency (Hz)',duration:'Duration (ms)',steps:'Solver steps',values:'Sweep values',shape:'Drive waveform',mode:'Analysis',...labels};
 const values=items.map(([k,v])=>`<dt>${esc(names[k])}</dt><dd>${esc(labels[k]?match(k):v)}</dd>`).join('');
 const body=$('result').cloneNode(true);body.querySelector('label[for="cb-cursor"]')?.remove();body.querySelector('#cb-cursor')?.remove();
 let svg='';
 for(const [i,s] of project.sheets.entries()){
  svg+=`<section><h2>${esc(s.name)}</h2>${C.svgFile(project,i)}</section>`;
 }
 download('circuit-bench-report.html',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>Circuit Studio measurement report</title><style>body{font:16px/1.5 system-ui;color:#17364d;max-width:54rem;margin:2rem auto;padding:0 1rem}h1{border-bottom:4px solid #48a8e8}dl{display:grid;grid-template-columns:1fr 2fr;gap:.3rem}dd{margin:0}dt,th{font-weight:700}svg{width:100%;height:auto}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:.4rem;border-bottom:1px solid #c9ddec}.cb-legend span{display:inline-block;margin-right:1rem;border-left:.24rem solid var(--trace);padding-left:.35rem}.cb-fail{color:#972534;font-weight:bold}.cb-pass{color:#146136;font-weight:bold}section{break-before:page}</style><main><h1>${esc(project.title)}</h1><p>BGecko Circuit Studio · Measurement Bench report · Run format v1</p><dl>${values}</dl>${body.innerHTML}<p>${out.log?'Small-signal AC; proposed component values are tested independently.':'Fixed-step backward Euler, zero initial energy, ideal RLC and voltage sources.'}</p><p>Keep the separately saved bench run for exact replay.</p>${svg}</main></html>`,'text/html');
};
$('open').onclick=()=>$('file').click();
$('file').onchange=async()=>{const file=$('file').files[0];try{
 if(!file)return;
 studyNote('');
 if(file.size>BUNDLE_MAX)throw Error('This file exceeds 12 MiB.');
 let r=JSON.parse(await file.text());
 if(r?.format==='bgecko-circuit-evidence'&&r.version===1){
  r=r.benches?.measurement;
  if(!r)throw Error('This evidence bundle has no Measurement Bench run. Use Unpack evidence bundle to access its other runs.');
 }else if(file.size>BENCH_MAX)throw Error('This study exceeds 4 MiB.');
 if(r?.format!=='bgecko-circuit-bench'||r.version!==1||!r.settings||settings.some(k=>typeof r.settings[k]!=='string'||r.settings[k].length>300))
  throw Error('Choose a Measurement Bench study or an evidence bundle containing a Measurement Bench run.');
 if(new TextEncoder().encode(JSON.stringify(r)).length>BENCH_MAX)throw Error('This study exceeds 4 MiB.');
 const project=C.valid(r.project);
 const valid=L.acOptions(C,project), keys=new Set(valid.nodes.map(n=>n.key)), q=r.settings;
 const partOK=q.mode!=='sweep'||project.sheets.some(s=>s.parts.some(p=>s.id+'/'+p.id===q.part&&['resistor','inductor','capacitor'].includes(p.type)));
 if(!['sweep','scope'].includes(q.mode)||!['step','sine'].includes(q.shape)||!valid.sources.some(n=>n.key===q.drive)||!['a','b','ref'].every(k=>keys.has(q[k])||k==='b'&&q[k]==='')||
  q.a===q.ref||q.b&&(q.b===q.ref||q.b===q.a)||!partOK)throw Error('The study contains an invalid probe, source, component, or analysis mode.');
 if(!await editor.open(project)){studyNote('Open canceled. Your current study was not replaced.');return;}
 sync(project);for(const k of settings)$(k).value=q[k];mode();await run({replayed:true});
 }catch(error){studyNote(error instanceof SyntaxError?'Could not read this JSON file. Choose a saved Measurement Bench study.':error.message);}
 finally{$('file').value='';}};
const observer=new MutationObserver(()=>{
 if(result&&JSON.stringify(result.project)!==JSON.stringify(editor.project())){clear();note('Schematic changed. Run again to update the measurements.');}sync();
});
observer.observe(document.querySelector('#cs-sheet-tabs'),{childList:true});
sync();mode();
})();
