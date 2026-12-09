/* A versioned, fixed-topology RC study; does not change either workbench's run format. */
((root, factory) => {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else if (typeof document !== 'undefined') api.mount(root, document);
})(globalThis, () => {
  'use strict';
  const FORMAT = 'bgecko-rc-factorial-study', VERSION = 1;
  const WORKER = 'garden-v1.3.0-circuit-worker.js';
  const SOLVER = 'BGecko Garden 1.3.0 small-signal AC';
  const LIMITS = 'Ideal unloaded RC low-pass: zero source impedance, 1 V small-signal excitation, output across the capacitor. No parasitics, DC bias, transient, or physical tolerance distribution. Four deterministic cases; no statistical test or uncertainty interval.';
  const TOLERANCE = 1e-8;
  const UNITS = {r:{'Ω':1,ohm:1,ohms:1,'kΩ':1e3,kohm:1e3,kohms:1e3,'MΩ':1e6,Mohm:1e6,Mohms:1e6},
    c:{F:1,mF:1e-3,uF:1e-6,nF:1e-9,pF:1e-12}};
  const numberText = '[+]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?';
  const quantityRE = new RegExp('^('+numberText+')\\s*([A-Za-zΩ]+)$');
  const range = (value,min,max) => typeof value === 'number' && Number.isFinite(value) && value>=min && value<=max;
  const object = value => Boolean(value && typeof value==='object' && !Array.isArray(value));
  function quantity(text, kind) {
    const m = typeof text === 'string' && text.length<=120 && quantityRE.exec(text.trim().replace(/[μµ]/g,'u').replace(/Ω/g,'Ω'));
    const scale = m && Object.hasOwn(UNITS[kind],m[2]) ? UNITS[kind][m[2]] : 0;
    const value = m ? Number(m[1])*scale : NaN;
    const resistor = kind==='r';
    if (!range(value,resistor?1:1e-12,resistor?1e7:1e-2)){
      throw Error(resistor?'Resistance must be 1 Ω to 10 MΩ, with units such as 10 kΩ.':'Capacitance must be 1 pF to 10 mF, with units such as 100 nF.');
    }
    return value;
  }
  function design(raw) {
    if(!object(raw) || raw.type!=='full' || !Array.isArray(raw.counts) || raw.counts.length!==2 || raw.counts.some(n=>n!==2) ||
      !Array.isArray(raw.factors) || raw.factors.length!==2 || new Set(raw.factors).size!==2 ||
      raw.factors.some(n=>typeof n!=='string'||!n.trim()||n!==n.trim()||n.length>60||/[,\r\n]/.test(n)) ||
      !Array.isArray(raw.actual) || raw.actual.length!==2 || raw.actual.some(levels=>!Array.isArray(levels)||levels.length!==2||
      levels.some(x=>typeof x!=='string'||!x.trim()||x!==x.trim()||x.length>120||/[,\r\n]/.test(x))) ||
      !Number.isInteger(raw.seed) || !range(raw.seed,0,4294967295) || typeof raw.shuffle!=='boolean' ||
      !Array.isArray(raw.rows) || raw.rows.length!==4 ||
      raw.rows.some(row=>!Array.isArray(row)||row.length!==2||row.some(n=>n!==0&&n!==1)) ||
      new Set(raw.rows.map(row=>row.join(''))).size!==4){
      throw Error('Generate a two-factor Full Factorial with exactly two actual settings per factor.');
    }
    return {type:'full',counts:[2,2],factors:[...raw.factors],actual:raw.actual.map(levels=>[...levels]),
      seed:raw.seed,shuffle:raw.shuffle,rows:raw.rows.map(row=>[...row])};
  }
  function prepare(raw) {
    if(!object(raw) || (raw.resistor!==0&&raw.resistor!==1)) throw Error('Select which factor supplies resistance.');
    if(!range(raw.frequencyHz,0.001,1e8)) throw Error('Evaluation frequency must be 0.001 Hz to 100 MHz.');
    if(!range(raw.minimumGainDb,-300,0)) throw Error('Minimum gain must be between −300 and 0 dB.');
    const plan=design(raw.design), r=raw.resistor, c=1-r;
    const values=plan.actual.map((levels,i)=>levels.map(x=>quantity(x,i===r?'r':'c')));
    if(values.some(([lo,hi])=>lo>=hi))throw Error('For each factor, enter two distinct positive settings in ascending order (low, then high).');
    const jobs=plan.rows.map((row,i)=>({
      run:i+1, coded:row.map(n=>2*n-1), actual:row.map((n,j)=>plan.actual[j][n]),
      resistanceOhms:values[r][row[r]],capacitanceFarads:values[c][row[c]]
    }));
    return {request:{design:plan,resistor:r,frequencyHz:raw.frequencyHz,minimumGainDb:raw.minimumGainDb},jobs};
  }
  function workerJob(job, frequencyHz, studio, models) {
    const project=models.block(studio,'divider');
    const parts=project.sheets[0].parts;
    parts.find(p=>p.ref==='R1').value=job.resistanceOhms+' Ω';
    parts.find(p=>p.ref==='C1').value=job.capacitanceFarads+' F';
    return {kind:'ac',project,options:{drive:project.sheets[0].id+'/v',plus:'n:VOUT',minus:'g',
      f0:frequencyHz,f1:frequencyHz*1.01,gbw:2e7,noise:false}};
  }
  function expected(job,frequencyHz) {
    const x=2*Math.PI*frequencyHz*job.resistanceOhms*job.capacitanceFarads;
    return -10*Math.log1p(x*x)/Math.LN10;
  }
  function runResult(job, result, request) {
    const row=result?.[0];
    if(!row || row.f!==request.frequencyHz || !Number.isFinite(row.db)) throw Error('The solver did not return the requested frequency.');
    const referenceDb=expected(job,request.frequencyHz);
    const errorDb=Math.abs(row.db-referenceDb);
    if(errorDb>TOLERANCE) throw Error('Run '+job.run+' did not agree with the analytical RC response.');
    const marginDb=row.db-request.minimumGainDb;
    return {...job,gainDb:row.db,referenceDb,errorDb,marginDb,
      verdict:Math.abs(marginDb)<=TOLERANCE?'At limit':marginDb>0?'Pass':'Fail'};
  }
  function bundle(request, results) {
    return {format:FORMAT,version:VERSION,solver:SOLVER,worker:WORKER,
      benchmarkToleranceDb:TOLERANCE,limits:LIMITS,request,results,
      maximumErrorDb:Math.max(...results.map(x=>x.errorDb))};
  }
  function decode(payload) {
    if(!object(payload)||payload.format!==FORMAT||payload.version!==VERSION||payload.solver!==SOLVER||payload.worker!==WORKER||
      payload.benchmarkToleranceDb!==TOLERANCE||payload.limits!==LIMITS||
      !Array.isArray(payload.results)||payload.results.length!==4) throw Error('Not a supported RC factorial study file.');
    const prepared=prepare(payload.request);
    payload.results.forEach((row,i)=>{
      const j=prepared.jobs[i];
      if(!object(row)||row.run!==j.run||row.resistanceOhms!==j.resistanceOhms||row.capacitanceFarads!==j.capacitanceFarads||
        JSON.stringify(row.coded)!==JSON.stringify(j.coded)||JSON.stringify(row.actual)!==JSON.stringify(j.actual)||
        !['gainDb','referenceDb','errorDb','marginDb'].every(k=>Number.isFinite(row[k]))||
        !['Pass','Fail','At limit'].includes(row.verdict)) throw Error('Saved run '+j.run+' does not match its design row.');
    });
    if(!Number.isFinite(payload.maximumErrorDb)) throw Error('Missing maximum error in saved study.');
    return {...prepared, prior:payload};
  }
  function verifyReplay(current,previous) {
    const keys=['gainDb','referenceDb','errorDb','marginDb'];
    if(current.results.some((row,i)=>row.verdict!==previous.results[i].verdict ||
      keys.some(k=>Math.abs(row[k]-previous.results[i][k])>TOLERANCE))||
      Math.abs(current.maximumErrorDb-previous.maximumErrorDb)>TOLERANCE){
      throw Error('The recomputed results do not match the saved study. Results were not restored.');
    }
    return true;
  }

  function mount(root, doc) {
    const el=id=>doc.getElementById(id);
    const panel=el('rc-factorial-study');
    const from=el('doe-send-rc');
    if(!panel||!from)return;
    const sample={type:'full',counts:[2,2],factors:['Resistance','Capacitance'],actual:[['9.5 kΩ','10.5 kΩ'],['95 nF','105 nF']],shuffle:true,seed:2026};
    let input=null, completed=null, busy=false, worker=null;
    const status=el('rc-factorial-status'), form=el('rc-factorial-form'), map=el('rc-factorial-resistor');
    const frequency=el('rc-factorial-frequency'), limit=el('rc-factorial-minimum');
    const result=el('rc-factorial-results'), save=el('rc-factorial-save'), load=el('rc-factorial-open');
    const submit=form.querySelector('button[type=submit]');
    function state() {
      for(const node of [from,el('doe-rc-example'),load,map,frequency,limit]) node.disabled=busy;
      submit.disabled=busy||!input;
      save.disabled=busy||!completed;
    }
    function blank() { completed=null; result.replaceChildren(); result.hidden=true; state(); }
    function loadDesign(next,r=0) {
      input=next;
      map.replaceChildren(...input.factors.map((label,i)=>new Option(label,String(i))));
      map.value=String(r);
      el('rc-factorial-design').textContent='Four rows: '+input.factors.join(' × ')+'. '+
        (input.shuffle?'DOE order randomized with seed '+input.seed+'.':'Standard DOE run order.');
      blank();
    }
    el('doe-rc-example').addEventListener('click',()=>{
      root.GardenRunAdapters.experiments.restore(sample);
      el('doe-rc-status').textContent='RC example generated. Select Run in Circuit Studio to pass the four cases.';
    });
    from.addEventListener('click',()=>{
      try {
        const next=design(root.GardenRunAdapters.experiments.captureMatrix());
        const named=next.factors.findIndex(name=>/^r(?:\d+|esist(?:or|ance))?$/i.test(name));
        loadDesign(next,named<0?0:named);
        el('doe-rc-status').textContent='';
        status.textContent='DOE rows received. Confirm the factor mapping, frequency and gain requirement.';
        root.location.hash='rc-factorial-study';
        if(!panel.closest('[hidden]'))el('rc-factorial-title').focus({preventScroll:true});
        else root.addEventListener('hashchange',()=>el('rc-factorial-title').focus({preventScroll:true}),{once:true});
      } catch(error) {
        el('doe-rc-status').textContent=error.message;
      }
    });
    const settingsChanged=()=>{
      if(completed)status.textContent='Settings changed. Simulate again to update the results.';
      blank();
    };
    form.addEventListener('input',settingsChanged);
    form.addEventListener('change',settingsChanged);
    function display(data) {
      const piece=(tag,text)=>{const t=doc.createElement(tag);t.textContent=text;return t;};
      const scroller=piece('div','');
      scroller.className='cb-scroll';scroller.tabIndex=0;scroller.setAttribute('role','region');scroller.setAttribute('aria-label','RC factorial results');
      const table=piece('table',''), head=table.createTHead().insertRow(), body=table.createTBody();
      for(const title of ['DOE run',...data.request.design.factors,'Simulated gain (dB)','Analytical (dB)','Absolute error (dB)','Margin (dB)','Requirement']) {
        const cell=piece('th',title);cell.scope='col';head.append(cell);
      }
      const dB=x=>x.toFixed(5);
      for(const row of data.results){
        const tr=body.insertRow();
        for(const value of [row.run,...row.actual.map((v,i)=>v+' ('+(row.coded[i]>0?'+1':'−1')+')'),
          dB(row.gainDb),dB(row.referenceDb),row.errorDb.toExponential(2),dB(row.marginDb),row.verdict]) tr.append(piece('td',String(value)));
        tr.lastChild.className=row.verdict==='Pass'?'cb-pass':row.verdict==='Fail'?'cb-fail':'';
      }
      scroller.append(table);
      const summary=piece('p',data.results.filter(x=>x.verdict==='Pass').length+'/4 above the minimum. Maximum absolute error: '+data.maximumErrorDb.toExponential(3)+' dB.');
      result.replaceChildren(summary,scroller);result.hidden=false;
    }
    function solve(message) {
      return new Promise((resolve,reject)=>{
        const stop=(error,result)=>{root.clearTimeout(timer); if(error)reject(error);else resolve(result);};
        const timer=root.setTimeout(()=>stop(Error('The RC solver did not finish. Try again.')),10000);
        worker.onmessage=e=>stop(e.data.error?Error(e.data.error):null,e.data.result);
        worker.onerror=()=>stop(Error('The background solver could not start.'));
        try{worker.postMessage(message);}catch(error){stop(error);}
      });
    }
    async function run(prepared) {
      blank();busy=true;state();
      try {
        worker=new root.Worker(new URL(WORKER,doc.baseURI));
        const {request,jobs,prior}=prepared;
        const rows=[];
        for(const job of jobs){
          status.textContent='Simulating case '+job.run+' of 4.';
          const args=workerJob(job,request.frequencyHz,root.CircuitStudio,root.CircuitPreview);
          rows.push(runResult(job,await solve(args),request));
        }
        const data=bundle(request,rows);
        if(prior)verifyReplay(data,prior);
        display(data);
        completed=data;
        status.textContent=prior?'Reopened and reran all four cases. The recomputed values match the saved study.':'Four cases verified against the analytical RC response.';
      } catch(error){status.textContent=error.message;}
      finally {worker?.terminate();worker=null;busy=false;state();}
    }
    form.addEventListener('submit',event=>{
      event.preventDefault();
      if(busy)return;
      try{void run(prepare({design:input,resistor:map.valueAsNumber??Number(map.value),frequencyHz:frequency.valueAsNumber,minimumGainDb:limit.valueAsNumber}));}
      catch(error){blank();status.textContent=error.message;}
    });
    save.addEventListener('click',()=>{
      if(!completed)return;
      const url=root.URL.createObjectURL(new Blob([JSON.stringify(completed,null,2)+'\n'],{type:'application/json'}));
      const link=doc.createElement('a');link.href=url;link.download='bgecko-rc-factorial-study-v1.json';
      doc.body.append(link);link.click();link.remove();
      root.setTimeout(()=>root.URL.revokeObjectURL(url),30000);
    });
    const file=el('rc-factorial-file');
    load.addEventListener('click',()=>file.click());
    file.addEventListener('change',async()=>{
      const selected=file.files?.[0];
      if(!selected||busy)return;
      file.value='';
      busy=true;state();
      try{
        if(selected.size>65536)throw Error('RC study files must be at most 64 KB.');
        const plan=decode(JSON.parse(await selected.text()));
        loadDesign(plan.request.design,plan.request.resistor);
        frequency.value=String(plan.request.frequencyHz);
        limit.value=String(plan.request.minimumGainDb);
        void run(plan);
      }catch(error){
        status.textContent=error instanceof SyntaxError?'Not a valid RC factorial JSON file.':error.message;
        busy=false;state();
      }
    });
    state();
  }
  return {mount,design,prepare,quantity,expected,workerJob,runResult,bundle,decode,verifyReplay,WORKER,TOLERANCE};
});
