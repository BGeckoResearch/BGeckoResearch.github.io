(()=>{
'use strict';
const E=window.CircuitBenchEditor,C=window.CircuitStudio,D=window.CircuitPreview,L=window.CircuitLabModel,M=window.CircuitVerificationModel;
if(!E||!C||!D||!L||!M)return;
const anchor=document.getElementById('circuit-bench'), workspace=document.querySelector('#circuit .cs-workbench');
if(!anchor||!workspace)return;
const WURL=new URL('garden-v1.3.0-circuit-worker.js',document.baseURI);
const ink=['#12699d','#a45a17','#6b3fa1','#327059','#b2474d'];
const esc=C.esc, q=k=>document.getElementById('cv-'+k);
const create=(el,text,cl)=>{const a=document.createElement(el);if(text)a.textContent=text;if(cl)a.className=cl;return a;};
const wrap=create('section','','cv');wrap.id='verification-bench';wrap.setAttribute('aria-labelledby','cv-title');
wrap.innerHTML=`<div class="cv-head"><p class="cv-kicker">Circuit Studio · Verification</p><h3 id="cv-title">Circuit Verification Bench</h3><p class="cv-note">Check a specification against both a model and a trace. Show the margin, the uncertainty, and what to measure next.</p><div class="cv-bar"><button id="cv-demo" class="cv-main" type="button">Run the sensor-filter example</button><button id="cv-current" class="cv-alt" type="button">Use current schematic</button></div></div>
<div class="cv-body">
<p class="cv-micro" id="cv-context">Use the example for a first run. It uses generated comparison data and does not replace the schematic you’re editing.</p>
<div id="cv-result" class="cv-reading" hidden></div>
<details id="cv-config"><summary>Requirement, probe, and dataset</summary>
<div class="cv-grid">
<label>What should the circuit do?<input id="cv-claim" maxlength="100" value="Pass the sensor signal at the check frequency"></label>
<label>Check frequency (Hz)<input id="cv-hz" type="number" step="any" value="159.15494309189535"></label>
<label>Minimum gain (dB)<input id="cv-limit" type="number" step="any" value="-3.1"></label>
<label>Measurement uncertainty (± dB)<input id="cv-u" type="number" step="any" min="0" value="0.08"></label>
<label>Drive source<select id="cv-drive"></select></label><label>Output (+)<select id="cv-plus"></select></label><label>Reference (−)<select id="cv-minus"></select></label>
<label>Start (Hz)<input id="cv-f0" type="number" step="any" value="20"></label>
<label>Stop (Hz)<input id="cv-f1" type="number" step="any" value="2000"></label>
<label>Op-amp GBW (MHz)<input id="cv-gbw" type="number" step="any" value="20"></label>
<label>Instrument, probe, or setup notes<input id="cv-notes" maxlength="300" placeholder="Scope, probe ratio, source level, calibration"></label>
</div>
<div class="cv-bar"><button type="button" id="cv-load" class="cv-alt">Import trace CSV</button><button type="button" id="cv-hold" class="cv-alt">Import validation CSV</button><button type="button" id="cv-template" class="cv-alt">CSV template</button><button type="button" id="cv-remove" class="cv-alt">Clear traces</button><input id="cv-trace" type="file" accept=".csv,text/csv,text/plain" hidden><input id="cv-validation" type="file" accept=".csv,text/csv,text/plain" hidden></div>
<p class="cv-micro" id="cv-sources">No traces loaded.</p>
<p class="cv-micro">CSV columns: <code>frequency_hz,gain_db</code>, increasing frequency. Gain is output over the same input drive. The bench does not shift or rescale imported traces. Leave uncertainty blank if you don’t know it.</p>
</details>
<details id="cv-hyp"><summary>Test a possible source of disagreement</summary>
<p class="cv-micro">Evaluate added capacitance from a named output to ground. This changes a copy of the model, not your schematic. Better agreement supports a hypothesis; it does not identify the cause.</p>
<div class="cv-grid"><label>Added output-to-ground capacitance (nF)<input id="cv-cap" type="number" min="0" step="any" value="0"></label></div>
</details>
<details id="cv-doe"><summary>Plan a 2 × 2 tolerance experiment</summary>
<p class="cv-micro">Estimate local effects at the selected frequency on the baseline model. Four runs show the two main effects and the interaction; there’s no replication or error estimate. This is not a guaranteed worst-case bound.</p>
<div class="cv-grid"><label>Factor A<select id="cv-a"></select></label><label>Factor B<select id="cv-b"></select></label><label>Variation A (± %)<input id="cv-pa" type="number" min="0.01" max="75" value="5"></label><label>Variation B (± %)<input id="cv-pb" type="number" min="0.01" max="75" value="5"></label><label>Run-order seed<input id="cv-seed" type="number" min="0" max="4294967295" value="47"></label></div>
<div class="cv-bar"><button type="button" id="cv-plan" class="cv-alt">Simulate four cases</button><button type="button" id="cv-plan-save" class="cv-alt" disabled>Download lab plan CSV</button></div><div id="cv-plan-result"></div>
</details>
<div class="cv-bar"><button type="button" id="cv-run" class="cv-main" disabled>Run verification</button><button type="button" id="cv-cancel" class="cv-alt" disabled>Cancel</button><button type="button" id="cv-bundle" class="cv-alt" disabled>Save review bundle</button><button type="button" id="cv-reopen" class="cv-alt">Open review bundle</button><button type="button" id="cv-report" class="cv-alt" disabled>Print-ready report</button><input id="cv-bundle-file" type="file" accept=".json,application/json" hidden></div>
<p id="cv-status" class="cv-micro" role="status" aria-live="polite"></p>
<details><summary>Model and evidence limits</summary><p class="cv-micro">This uses Circuit Studio’s linear small-signal AC solver. It does not verify DC operating point, nonlinear behavior, stability, noise, or physical hardware safety. Simulated gain uses 1 V AC excitation. For pass/fail, the simulation evaluates the exact requested frequency, and measurement uses log-frequency interpolation with no extrapolation. The user-supplied uncertainty is treated as a symmetric bound in dB; it is not estimated here. Residual RMSE only covers overlapping frequencies. Use independent test data to assess a hypothesis.</p></details>
</div>`;
anchor.before(wrap);
const top=workspace.querySelector('.cs-bar');
if(top){const jump=create('button','Verification Bench','cs-light cv-anchor');jump.type='button';jump.onclick=()=>{q('title').tabIndex=-1;q('title').focus({preventScroll:true});wrap.scrollIntoView({block:'start'});};top.append(jump);}
const keys=['claim','hz','limit','u','drive','plus','minus','f0','f1','gbw','notes','cap','a','b','pa','pb','seed'];
const numeric=['hz','limit','u','f0','f1','gbw','cap','pa','pb','seed'];
let base=null,source='None',traces={trace:null,validation:null},last=null,plan=null,job=null,epoch=0,busy=false;
const info=t=>q('status').textContent=t, f=(x,n=3)=>x===null?'Not available':x.toFixed(n);
const collect=()=>Object.fromEntries(keys.map(k=>[k,q(k).value]));
function set(k,list,prefer){
 const el=q(k),before=el.value;
 el.replaceChildren(...list.map(r=>new Option(r[1],r[0])));
 for(const v of [before,prefer])if(list.some(x=>x[0]===v)){el.value=v;break;}
}
function projectOptions(project){
 const opts=L.acOptions(C,project),components=project.sheets.flatMap(s=>s.parts.filter(p=>['resistor','capacitor','inductor'].includes(p.type)).map(p=>[s.id+'/'+p.id,s.name+' / '+p.ref+' ('+p.value+')',p.type]));
 return {nodes:opts.nodes.map(r=>[r.key,r.label]),sources:opts.sources.map(r=>[r.key,r.label]),components};
}
function updateProject(project,label){
 C.valid(project);base=structuredClone(project);source=label;
 const {nodes,sources,components}=projectOptions(base);
 set('drive',sources);set('plus',nodes,nodes.find(r=>r[0]==='n:VOUT')?.[0]??nodes[1]?.[0]);set('minus',nodes,'g');
 set('a',components,components.find(x=>x[2]==='resistor')?.[0]);set('b',components,components.find(x=>x[2]==='capacitor')?.[0]);
 q('context').textContent='Model: '+base.title+' · '+label+'. The verification uses a snapshot; select Use current schematic again after editing.';
 buttons();
}
function buttons(){
 q('run').disabled=busy||!base;q('plan').disabled=busy||!base;q('cancel').disabled=!busy;
 q('bundle').disabled=!last||busy;q('report').disabled=!last||busy;
 q('plan-save').disabled=!plan||busy;
}
function stop(reason){
 epoch++;
 if(job){job.worker.terminate();job.reject?.(Error('Canceled'));job=null;}
 busy=false;buttons();if(reason)info(reason);
}
function reset(){
 stop();last=null;plan=null;q('result').hidden=true;q('plan-result').replaceChildren();buttons();
}
function start(){stop();busy=true;buttons();return epoch;}
function solver(project,opt,token){
 return new Promise((resolve,reject)=>{
  if(epoch!==token){reject(Error('Canceled'));return;}
  if(!job)job={worker:new Worker(WURL)};
  job.reject=reject;
  job.worker.onmessage=e=>{if(epoch!==token)return;job.reject=null;if(e.data.error)reject(Error(e.data.error));else resolve(e.data.result);};
  job.worker.onerror=()=>{if(job)job.reject=null;reject(Error('The background solver could not start.'));};
  job.worker.postMessage({kind:'ac',project,options:opt});
 });
}
async function traceOf(d,p,f0,f1){
 return (await solver(d,{drive:p.drive,plus:p.plus,minus:p.minus,gbw:p.gbw*1e6,f0,f1,noise:false},p.token)).map(r=>[r.f,r.db]);
}
async function exact(d,p){
 if(p.hz===1e10)return (await traceOf(d,p,p.hz/1.01,p.hz)).at(-1)[1];
 return (await traceOf(d,p,p.hz,Math.min(p.hz*1.01,1e10)))[0][1];
}
async function model(d,p){
 const out=await traceOf(d,p,p.f0,p.f1),y=await exact(d,p);
 const rows=out.filter(r=>Math.abs(r[0]/p.hz-1)>1e-12);
 rows.push([p.hz,y]);return rows.sort((a,b)=>a[0]-b[0]);
}
function parameters(token){
 const raw=collect(),p={...raw,token};
 for(const k of numeric){
  if(k==='u'&&!raw.u.trim()){p.u=null;continue;}
  p[k]=M.number(raw[k],{hz:'Check frequency',limit:'Gain limit',u:'Uncertainty',cap:'Added capacitance',f0:'Start frequency',f1:'Stop frequency',gbw:'Op-amp bandwidth',pa:'Variation A',pb:'Variation B',seed:'Seed'}[k]);
 }
 if(!p.claim.trim())throw Error('Write a requirement first.');
 if(!p.drive)throw Error('Add a voltage source to the schematic and refresh the snapshot.');
 if(!p.plus||p.plus===p.minus)throw Error('Choose different output and reference nets.');
 if(p.f0<.001||p.f1>1e10||p.f0>=p.f1||p.hz<p.f0||p.hz>p.f1)throw Error('Keep the check inside a valid increasing range from 0.001 Hz to 10 GHz.');
 if(p.u!==null&&(p.u<0||p.u>50)||p.cap<0||p.cap>10000||p.gbw<.000001||p.gbw>10000||Math.abs(p.limit)>300)throw Error('Check uncertainty, gain limit, capacitance, and bandwidth bounds.');
 return p;
}
function addCap(project,p){
 if(p.cap===0)return project;
 if(p.minus!=='g'||!p.plus.startsWith('n:'))throw Error('The capacitance hypothesis requires a named output and ground reference.');
 if(project.sheets.length>=20)throw Error('No room for the temporary hypothesis sheet (20-sheet limit).');
 const d=structuredClone(project),used=new Set(d.sheets.map(s=>s.id));
 let i=0;while(used.has('cv-load'+i))i++;
 const s={id:'cv-load'+i,name:'Verification load hypothesis',parts:[
  {id:'vnet',type:'net',x:245,y:150,rot:0,ref:p.plus.slice(2),value:''},
  {id:'cload',type:'capacitor',x:450,y:245,rot:90,ref:'Cload',value:p.cap+' nF'},
  {id:'vgnd',type:'gnd',x:450,y:390,rot:0,ref:'GND',value:''}
 ],wires:[
  {id:'w1',a:{id:'vnet',i:0},b:{id:'cload',i:0},corners:[[450,150]]},
  {id:'w2',a:{id:'cload',i:1},b:{id:'vgnd',i:0},corners:[]}
 ]};
 d.sheets.push(s);return C.valid(d);
}
const capitalize=s=>s.charAt(0).toUpperCase()+s.slice(1);
const safeName=s=>String(s??'').replace(/[\u0000-\u001F\u007F]/g,'').slice(0,120);
function noteSources(){
 q('sources').textContent=Object.values(traces).filter(Boolean).map(t=>t.kind+' · '+t.name+' · '+t.rows.length+' points'+(t.hash?' · SHA-256 '+t.hash.slice(0,12)+'…':'')).join(' | ')||'No traces loaded.';
}
async function digest(txt){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(txt));
 return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
}
async function loadTrace(file,slot){
 if(!file)return;
 if(file.size>M.FILE_LIMIT)throw Error('Trace CSV is larger than 4 MiB.');
 const raw=await file.text(),rows=M.parseCSV(raw),hash=await digest(raw);
 reset();traces[slot]={name:safeName(file.name),kind:slot==='trace'?'User-supplied comparison trace':'User-supplied validation trace',rows,raw,hash};
 noteSources();info('Trace loaded locally. Run verification to compare it.');
}
function buildExample(){
 const d=D.block(C,'divider');d.title='Low-voltage sensor filter';
 const s=d.sheets[0];s.id='cv-sensor-1';s.name='Sensor filter';
 s.wires.forEach((w,i)=>{w.id='w'+i;});
 return C.valid(d);
}
function demoTrace(which){
 const at=159.15494309189535;
 const hz=[20,30,47,68,100,132,at,188,240,330,470,680,1000,1500,2000];
 const Cn=which==='trace'?112:111;
 const rows=hz.map((x,i)=>[x,-10*Math.log10(1+(2*Math.PI*10000*Cn*1e-9*x)**2)+.014*Math.sin(i*2.1)]);
 const raw='frequency_hz,gain_db\n'+rows.map(r=>r.join(',')).join('\n')+'\n';
 return {name:which==='trace'?'Generated 112 nF response':'Generated 111 nF response',kind:which==='trace'?'Synthetic comparison trace':'Synthetic validation example',raw,rows:M.parseCSV(raw),hash:null};
}
async function demo(){
 reset();const d=buildExample();updateProject(d,'Original demonstration fixture');
 for(const [k,v] of Object.entries({claim:'Maintain gain ≥ −3.10 dB at the sensor check frequency',hz:'159.15494309189535',limit:'-3.1',u:'.08',f0:'20',f1:'2000',gbw:'20',cap:'12',a:d.sheets[0].id+'/r1',b:d.sheets[0].id+'/r2',pa:'5',pb:'5',seed:'47',notes:'Synthetic reference data, not a measurement. The added capacitance represents a deliberately exaggerated test-fixture load.'}))q(k).value=v;
 q('plus').value='n:VOUT';q('minus').value='g';
 traces={trace:demoTrace('trace'),validation:demoTrace('validation')};
 await Promise.all(Object.values(traces).map(async t=>{t.hash=await digest(t.raw);}));noteSources();
 await run(true);
}
function chart(traces,p,residual=false){
 const bounds=traces.map(t=>t.data.filter(([x])=>x>=p.f0&&x<=p.f1));
 const ys=bounds.flatMap(a=>a.map(r=>r[1]));if(!ys.length)return '';
 ys.push(residual?0:p.limit);
 const min=Math.min(...ys),max=Math.max(...ys),a=min-(max-min)*.08-.02,b=max+(max-min)*.08+.02;
 const X=x=>56+564*Math.log(x/p.f0)/Math.log(p.f1/p.f0),Y=y=>170-145*(y-a)/(b-a);
 const ticks=Array.from({length:5},(_,i)=>{const x=p.f0*(p.f1/p.f0)**(i/4),y=a+(b-a)*i/4;return `<path d="M56 ${Y(y)}H620 M${X(x)} 25V170" stroke="#d2e3ee"/><text x="49" y="${Y(y)+4}" text-anchor="end">${f(y,1)}</text><text x="${X(x)}" y="188" text-anchor="middle">${Number(x.toPrecision(3))}</text>`;}).join('');
 const path=bounds.map((r,i)=>{
  const cb=traces[i];const skip=Math.max(1,Math.ceil(r.length/900));
  const pts=r.filter((_,j)=>j%skip===0||j===r.length-1);
  if(r.length===1)return `<circle cx="${X(r[0][0])}" cy="${Y(r[0][1])}" r="3" fill="${cb.color}"/>`;
  return `<polyline stroke="${cb.color}" stroke-width="2.5" ${cb.dash?'stroke-dasharray="7 4"':''} fill="none" points="${pts.map(([x,y])=>X(x).toFixed(2)+','+Y(y).toFixed(2)).join(' ')}"/>`;
 }).join('');
 const title=residual?'Residual: trace minus model (dB)':'Gain (dB)';
 return `<p><b>${title}</b></p><div class="cv-legend">${traces.map(t=>`<span style="--trace:${t.color}">${esc(t.label)}${t.dash?' (dashed)':''}</span>`).join('')}</div><svg role="img" aria-label="${title} against frequency" viewBox="0 0 645 212" font-size="12" fill="#244457">${ticks}<path d="M${X(p.hz)} 25V170 M56 ${Y(residual?0:p.limit)}H620" stroke="#a03a42" stroke-dasharray="4 4"/>${path}<text x="332" y="205" text-anchor="middle">Frequency (Hz, log scale)</text></svg>`;
}
function card(name,db,r){
 const cls=r.status==='Pass'?'cv-pass':r.status==='Fail'?'cv-fail':'cv-inconclusive';
 return `<div class="cv-card">${esc(name)}<strong class="${cls}">${r.status}</strong><span>${db===null?'No value at this frequency':f(db,4)+' dB · margin '+f(r.margin,4)+' dB'}</span></div>`;
}
function render(l){
 const {p,baseRows,hypRows,checks,valid,hyp,hypValid,datasets}=l;
 const tr=datasets.trace,vl=datasets.validation;
 const isDemo=tr?.kind.startsWith('Synthetic');
 const series=[{label:'Baseline simulation',data:baseRows,color:ink[0]}];
 if(tr)series.push({label:tr.kind,data:tr.rows,color:ink[1]});
 if(hypRows)series.push({label:'Added-capacitance model',data:hypRows,color:ink[2],dash:true});
 if(vl)series.push({label:vl.kind,data:vl.rows,color:ink[3],dash:true});
 const residuals=[...(tr?[{label:'Baseline comparison',data:checks.residuals,color:ink[1]}]:[]),...(tr&&hyp?[{label:'Hypothesis comparison',data:hyp.residuals,color:ink[2],dash:true}]:[]),...(vl&&valid?[{label:'Baseline validation',data:valid.residuals,color:ink[3],dash:true}]:[])];
 const tbl=(c,what,h)=>`<tr><th scope="row">${esc(what)}</th><td>${f(c.rmse)}</td><td>${h?f(h.rmse):'Not run'}</td><td>${c.residuals.length}</td></tr>`;
 q('result').innerHTML=`<p><b>${esc(p.claim)}</b></p><p class="cv-micro">${f(p.hz,3)} Hz · minimum ${f(p.limit,2)} dB · ${p.u===null?'uncertainty not supplied':'± '+p.u+' dB trace uncertainty'}${isDemo?' · <b>Synthetic data, not hardware measurements</b>':''}</p>
 <div class="cv-cards">${card('Baseline simulation',checks.simulated,checks.model)}${card(tr?tr.kind:'Comparison trace',checks.observed,checks.measurement)}${valid?card(vl.kind,valid.observed,valid.measurement):''}${hyp?card('Added-capacitance simulation',hyp.simulated,hyp.model):''}</div>
 <p class="cv-micro">The gain requirement applies only at the vertical check marker, not across the sweep.</p>${chart(series,p)}
 ${tr||vl?`<div class="cv-scroll" tabindex="0" aria-label="Trace residual summary"><table><thead><tr><th>Evidence</th><th>Baseline RMSE (dB)</th><th>Hypothesis RMSE (dB)</th><th>Overlapping points</th></tr></thead><tbody>${tr?tbl(checks,'Comparison trace',hyp):''}${vl?tbl(valid,'Validation trace',hypValid):''}</tbody></table></div>`:''}
 ${checks.worst?`<p class="cv-micro"><b>Largest comparison discrepancy:</b> ${f(checks.worst[1],4)} dB at ${f(checks.worst[0],3)} Hz (trace minus baseline).</p>`:''}
 ${residuals.length?`<details open><summary>Inspect residuals</summary>${chart(residuals,p,true)}</details>`:''}
 ${hypRows?`<p class="cv-micro"><b>Next physical check:</b> repeat the sweep with a second known load or a calibrated lower-capacitance fixture. The ${p.cap} nF hypothesis is a circuit-model change, not an identified fault.</p>`:''}`;
 q('result').hidden=false;
}
async function run(scroll){
 if(!base){info('Choose a schematic first.');return;}
 const token=start();last=null;q('result').hidden=true;buttons();
 try{
  const p=parameters(token),snapshot=structuredClone(base),datasets=structuredClone(traces);
  info('Solving the baseline model…');const baseRows=await model(snapshot,p);
  let hypRows=null;if(p.cap>0){info('Solving the added-capacitance hypothesis…');hypRows=await model(addCap(snapshot,p),p);}
  if(token!==epoch)return;
  const compare=(rows,t)=>M.compare(rows,t?.rows||null,p.hz,p.limit,p.u);
  last={p,baseRows,hypRows,checks:compare(baseRows,datasets.trace),valid:datasets.validation?compare(baseRows,datasets.validation):null,
   hyp:hypRows?compare(hypRows,datasets.trace):null,hypValid:hypRows&&datasets.validation?compare(hypRows,datasets.validation):null,datasets,project:snapshot,source};
  render(last);info('Verification complete. Save a review bundle to rerun it.');
  if(scroll)q('result').scrollIntoView({block:'nearest'});
 }catch(e){if(token===epoch)info('Could not run verification: '+e.message);}
 finally{if(token===epoch)stop();}
}
function lookup(d,key){return d.sheets.flatMap(s=>s.parts.filter(p=>s.id+'/'+p.id===key))[0];}
function randomize(rows,seed){
 let n=seed>>>0;
 for(let i=rows.length-1;i>0;i--){n=(Math.imul(n,1664525)+1013904223)>>>0;const j=Math.floor((n/4294967296)*(i+1));[rows[i],rows[j]]=[rows[j],rows[i]];}
 return rows;
}
function planTable(y){
 q('plan-result').innerHTML=`<div class="cv-scroll" tabindex="0" aria-label="Factorial experiment results"><table><thead><tr><th>Lab order</th><th>${esc(y.nameA)}</th><th>${esc(y.nameB)}</th><th>Simulated gain</th><th>Spec margin</th></tr></thead><tbody>${y.results.map((r,i)=>`<tr><td>${i+1}</td><td>${esc(r.vA)}</td><td>${esc(r.vB)}</td><td>${f(r.db,4)} dB</td><td>${f(r.db-y.p.limit,4)} dB</td></tr>`).join('')}</tbody></table></div><p class="cv-micro"><b>High-minus-low effects:</b> A ${f(y.e.r,4)} dB · B ${f(y.e.c,4)} dB · A × B ${f(y.e.interaction,4)} dB. Export the run order and record actual settings and measurements at the bench.</p>`;
}
async function runPlan(){
 const token=start();plan=null;q('plan-result').replaceChildren();buttons();
 try{
  const p=parameters(token),snapshot=structuredClone(base),a=lookup(snapshot,p.a),b=lookup(snapshot,p.b);
  if(!a||!b||p.a===p.b)throw Error('Choose two different modeled components.');
  if(![p.pa,p.pb].every(x=>x>=.01&&x<=75)||!Number.isInteger(p.seed)||p.seed<0||p.seed>4294967295)throw Error('Use variations from 0.01% through 75% and a whole-number seed from 0 to 4,294,967,295.');
  if([a,b].some(x=>/ΔR/i.test(x.value)))throw Error('Choose fixed component values for the factorial plan, not a ΔR expression.');
  const va=D.readValue(a,0),vb=D.readValue(b,0),u={resistor:'Ω',capacitor:'F',inductor:'H'},s=(x,t)=>x.toPrecision(9)+' '+u[t];
  const results=[],order=randomize(M.cases(p.pa,p.pb),p.seed);
  for(let i=0;i<order.length;i++){
   const k=order[i],d=structuredClone(snapshot);
   const vA=s(k.applyR(va),a.type),vB=s(k.applyC(vb),b.type);
   lookup(d,p.a).value=vA;lookup(d,p.b).value=vB;
   info('Simulating factorial case '+(i+1)+' of '+order.length+'…');results.push({a:k.a,b:k.b,vA,vB,db:await exact(d,p)});
  }
  if(token!==epoch)return;
  plan={p,nameA:a.ref,nameB:b.ref,results,e:M.effects(results)};planTable(plan);info('Four cases complete. Download the same order for the bench.');
 }catch(e){if(token===epoch)info('Could not run factorial plan: '+e.message);}
 finally{if(token===epoch)stop();}
}
function save(name,txt,type){
 const blob=new Blob([txt],{type}),url=URL.createObjectURL(blob),a=create('a');
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function csvCell(x){const s=String(x);return '"'+(typeof x==='string'&&(/^\s*[=+@-]/.test(s)||/^[\t\r]/.test(s))?"'":"")+s.replaceAll('"','""')+'"';}
function pack(){return {
 type:'bgecko-circuit-verification',version:M.VERSION,solver:'Circuit Studio 1.2.2 small-signal AC',project:last.project,source:last.source,settings:collect(),
 traces:Object.fromEntries(Object.entries(last.datasets).map(([k,v])=>[k,v?{name:v.name,kind:v.kind,raw:v.raw,sha256:v.hash}:null])),
 recorded:{simulationDb:last.checks.simulated,comparisonDb:last.checks.observed,validationDb:last.valid?.observed??null,hypothesisDb:last.hyp?.simulated??null,
 comparisonResult:last.checks.measurement.status,validationResult:last.valid?.measurement.status??null,
 comparisonResidualRmse:last.checks.rmse,hypothesisResidualRmse:last.hyp?.rmse??null,plan:plan?{names:[plan.nameA,plan.nameB],cases:plan.results,effects:plan.e}:null}
};}
(window.CircuitEvidenceSources??={}).verification=()=>!q('bundle').disabled&&last?pack():null;
async function reopen(file){
 if(!file)return;
 if(file.size>M.FILE_LIMIT)throw Error('Review bundle is larger than 4 MiB.');
 const d=JSON.parse(await file.text());if(!d||d.type!=='bgecko-circuit-verification'||d.version!==M.VERSION||!d.settings||!d.traces||!d.recorded)throw Error('This is not a supported v'+M.VERSION+' review bundle.');
 C.valid(d.project);const o=projectOptions(d.project);
 for(const k of keys)if(typeof d.settings[k]!=='string'||d.settings[k].length>300)throw Error('Review bundle settings are not valid.');
 if(!o.sources.some(x=>x[0]===d.settings.drive)||['plus','minus'].some(k=>!o.nodes.some(x=>x[0]===d.settings[k]))||
 ['a','b'].some(k=>d.settings[k]&&!o.components.some(x=>x[0]===d.settings[k])))throw Error('The saved source, probe, or factor does not exist in its schematic.');
 const opened={};
 for(const k of ['trace','validation']){
  const t=d.traces[k];if(!t){opened[k]=null;continue;}
  const raw=t.raw,rows=M.parseCSV(raw),hash=await digest(raw);
  if(t.sha256&&t.sha256!==hash)throw Error('The saved '+k+' checksum does not match.');
  const synthetic=typeof t.kind==='string'&&t.kind.startsWith('Synthetic');
  opened[k]={name:safeName(t.name),kind:synthetic?(k==='trace'?'Synthetic comparison trace':'Synthetic validation example'):(k==='trace'?'Imported comparison trace':'Imported validation trace'),rows,raw,hash};
 }
 reset();traces=opened;updateProject(d.project,'Reviewed bundle snapshot');
 for(const k of keys)q(k).value=d.settings[k];noteSources();
 await run(false);
 if(last){
  const old=d.recorded,now=pack().recorded,nums=['simulationDb','comparisonDb','validationDb','hypothesisDb'];
  const same=nums.every(k=>old[k]===null&&now[k]===null||Number.isFinite(old[k])&&Number.isFinite(now[k])&&Math.abs(old[k]-now[k])<=1e-8)&&['comparisonResult','validationResult'].every(k=>old[k]===now[k]);
  if(old.plan)await runPlan();
  const casesOk=!old.plan||plan&&Array.isArray(old.plan.cases)&&old.plan.cases.length===plan.results.length&&plan.results.every((x,i)=>{const y=old.plan.cases[i];return y&&x.a===y.a&&x.b===y.b&&x.vA===y.vA&&x.vB===y.vB&&Math.abs(x.db-y.db)<=1e-8;});
  info(same&&casesOk?'Reopened bundle. Recomputed checks match the recorded results.':'Reopened bundle. Recomputed results differ from the recorded values.');
 }
}
for(const k of keys)q(k).addEventListener('change',()=>{reset();info('Inputs changed. Run again to refresh the evidence.');});
q('demo').onclick=()=>demo().catch(e=>info(e.message));
q('current').onclick=()=>{try{
 reset();traces={trace:null,validation:null};updateProject(E.project(),'Current schematic snapshot');q('cap').value='0';q('u').value='';q('notes').value='';noteSources();q('config').open=true;info('Snapshot ready. Confirm the drive and output, then run.');
 }catch(e){info(e.message);}};
q('run').onclick=()=>run(false);q('plan').onclick=runPlan;q('cancel').onclick=()=>stop('Run canceled. The schematic was not changed.');
q('load').onclick=()=>q('trace').click();q('hold').onclick=()=>q('validation').click();q('reopen').onclick=()=>q('bundle-file').click();
q('remove').onclick=()=>{reset();traces={trace:null,validation:null};q('u').value='';q('notes').value='';noteSources();info('Traces cleared. The schematic snapshot is unchanged.');};
q('template').onclick=()=>save('verification-trace-template.csv','frequency_hz,gain_db\n20,-0.07\n100,-1.45\n200,-4.11\n','text/csv');
for(const k of ['trace','validation'])q(k).onchange=async e=>{const file=e.target.files[0];e.target.value='';try{await loadTrace(file,k);}catch(x){info('Could not import trace: '+x.message);}};
q('bundle-file').onchange=async e=>{const file=e.target.files[0];e.target.value='';try{await reopen(file);}catch(x){info('Could not open review bundle: '+x.message);}};
q('bundle').onclick=()=>{if(!last)return;const json=JSON.stringify(pack(),null,2);if(new Blob([json]).size>M.FILE_LIMIT){info('Bundle exceeds 4 MiB. Use smaller traces to keep it portable.');return;}save('circuit-verification.review.json',json,'application/json');};
q('plan-save').onclick=()=>{
 if(!plan)return;
 save('circuit-verification-lab-plan.csv','run_order,factor_a,factor_a_setting,factor_b,factor_b_setting,frequency_hz,simulated_gain_db,measured_gain_db,notes\n'+plan.results.map((r,i)=>[i+1,plan.nameA,r.vA,plan.nameB,r.vB,plan.p.hz,r.db,'',''].map(csvCell).join(',')).join('\n'),'text/csv');
};
q('report').onclick=()=>{
 if(!last)return;
 const p=last.p, modelName=last.project.title;
 const sheets=last.project.sheets.map((s,i)=>`<section><h2>${esc(s.name)}</h2>${C.svgFile(last.project,i)}</section>`).join('');
 const con=q('result').cloneNode(true);con.querySelectorAll('details').forEach(d=>d.open=true);
 save('circuit-verification-report.html',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>Circuit Verification Report</title><style>body{max-width:56rem;margin:1rem auto;padding:0 1rem;font:16px/1.4 system-ui;color:#143548}h1{border-bottom:4px solid #48a8e8}.cv-cards{display:flex;gap:.65rem;flex-wrap:wrap}.cv-card{border:1px solid #b4cddd;padding:.45rem}.cv-card strong{display:block}svg{display:block;width:100%;height:auto}th,td{padding:.3rem;border-bottom:1px solid #cadde8;text-align:left}.cv-legend span{display:inline-block;margin-right:1em;border-left:4px solid var(--trace);padding-left:.35em}section{break-before:page}</style><main><h1>${esc(modelName)}</h1><p>BGecko Circuit Studio · Verification Bench ${M.VERSION} · Small-signal AC</p><p><b>Model snapshot:</b> ${esc(last.source)}. <b>Stimulus:</b> ${esc(p.drive)} · <b>Probe:</b> ${esc(p.plus)} vs ${esc(p.minus)}. <b>Op-amp GBW:</b> ${p.gbw} MHz.</p><p>${esc(p.notes)}</p><p>${Object.values(last.datasets).filter(Boolean).map(t=>esc(t.kind+': '+t.name+(t.hash?' (SHA-256 '+t.hash+')':''))).join(' · ')}</p>${con.innerHTML}${plan?q('plan-result').innerHTML:''}<p>Trace comparison is a model check, not hardware certification. Save the JSON review bundle to reproduce the run.</p>${sheets}</main></html>`,'text/html');
};
buttons();
})();
