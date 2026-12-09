/* Browser UI, plots and exports for the three research workbenches. */
(() => {
  'use strict';
  const core=window.GardenResearch, $=id=>document.getElementById(id), data=new Map();
  const format=x=>x==null?'N/A':x===Infinity?'∞':Number.isFinite(x)?Number(x.toPrecision(5)).toString():'N/A';
  const node=(tag, text, cls)=>{
    const el=document.createElement(tag);
    if(text!==undefined)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  };
  const table=(header,rows,caption)=>{
    const box=node('div',undefined,'research-table'), t=node('table'), head=node('thead'), tr=node('tr');
    t.append(node('caption',caption));
    header.forEach(h=>{const th=node('th',h);th.scope='col';tr.append(th);});
    head.append(tr);t.append(head);
    const body=node('tbody');
    for(const row of rows){
      const r=node('tr');row.forEach(v=>r.append(node('td',typeof v==='number'?format(v):v??'N/A')));
      body.append(r);
    }
    t.append(body);box.append(t);return box;
  };
  const colors=['#095c96','#a04416','#566677'];
  function plot(title,xLabel,yLabel,domains,series){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const use=(name,attrs={},txt)=>{
      const el=document.createElementNS(svg.namespaceURI,name);
      for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
      if(txt!==undefined) el.textContent=txt;
      svg.append(el);return el;
    };
    svg.setAttribute('viewBox','0 0 520 258');svg.setAttribute('role','img');svg.setAttribute('aria-label',title+'. '+xLabel+' versus '+yLabel+'.');
    const [xmin,xmax,ymin,ymax]=domains;
    const X=x=>65+(x-xmin)/(xmax-xmin)*433;
    const Y=y=>210-(y-ymin)/(ymax-ymin)*183;
    for(let i=0;i<=4;i++){
      const x=xmin+(xmax-xmin)*i/4,y=ymin+(ymax-ymin)*i/4;
      use('line',{x1:65,x2:498,y1:Y(y),y2:Y(y),stroke:'#d8e6f4'});
      use('text',{x:58,y:Y(y)+4,'text-anchor':'end','font-size':11,fill:'#334e66'},format(y));
      use('text',{x:X(x),y:228,'text-anchor':'middle','font-size':11,fill:'#334e66'},format(x));
    }
    use('path',{d:'M65 27V210H498',fill:'none',stroke:'#576f86'});
    use('text',{x:65,y:16,'font-size':13,fill:'#173957'},yLabel);
    use('text',{x:498,y:249,'text-anchor':'end','font-size':13,fill:'#173957'},xLabel);
    series.forEach((s,i)=>{
      const stroke=s.color??colors[i%3];
      if(s.points.length>1){
        const poly=use('polyline',{points:s.points.map(([x,y])=>X(x).toFixed(2)+','+Y(y).toFixed(2)).join(' '),fill:'none',stroke,'stroke-width':s.width??2});
        if(s.dash)poly.setAttribute('stroke-dasharray',typeof s.dash==='string'?s.dash:'5 4');
      }
      if(s.dots||s.points.length===1)for(const [x,y] of s.points) use('circle',{cx:X(x),cy:Y(y),r:3.4,fill:stroke,stroke:'#fff','stroke-width':1});
    });
    const fig=node('figure',undefined,'research-chart');
    fig.append(node('figcaption',title),svg);
    const key=node('ul',undefined,'plot-legend');
    series.forEach((s,i)=>{
      const li=node('li',s.label,s.dash?'plot-dashed':undefined);li.style.setProperty('--series',s.color??colors[i%3]);key.append(li);
    });
    fig.append(key);return fig;
  }
  const adapters=window.GardenRunAdapters??(window.GardenRunAdapters={});
  const lifNames=['rest','reset','thr','tau','res','current','ref','duration'];
  const numeric=Number.isFinite, string=s=>typeof s==='string';
  function background(name,args,signal){
    if(typeof Worker!=='function')return core.cooperative(name,args,signal);
    return new Promise((resolve,reject)=>{
      let url,worker;
      try{
        url=URL.createObjectURL(new Blob([core.workerSource()],{type:'text/javascript'}));
        worker=new Worker(url);
      }catch{
        if(url)URL.revokeObjectURL(url);
        core.cooperative(name,args,signal).then(resolve,reject);
        return;
      }
      function cleanup(){
        worker.terminate();URL.revokeObjectURL(url);
        signal.removeEventListener('abort',abort);
      }
      function abort(){cleanup();reject(new DOMException('Run cancelled.','AbortError'));}
      signal.addEventListener('abort',abort,{once:true});
      worker.onmessage=({data:{result,error}})=>{
        cleanup();if(error)reject(Error(error));else resolve(result);
      };
      worker.onerror=e=>{
        // Some environments disallow Blob Workers; yield between small chunks instead.
        e.preventDefault();cleanup();core.cooperative(name,args,signal).then(resolve,reject);
      };
      worker.postMessage({name,args});
    });
  }
  function bind(key, fields, calculate, draw, exports){
    const form=$(key+'-form'), output=$(key+'-results'), status=$(key+'-status');
    let last=null, pending=null, revision=0, heldCsv=null;
    const csvInput=key==='calibration'?$('calibration-input'):null;
    const csvNote=csvInput?node('p',undefined,'span-all research-note'):null;
    if(csvInput){
      // Loaded CSVs can satisfy this field without laying out 200,000 editor rows.
      csvInput.required=false;
      csvNote.id='calibration-source-note';csvNote.hidden=true;
      csvInput.setAttribute('aria-describedby',csvNote.id);
      csvInput.parentElement.insertAdjacentElement('afterend',csvNote);
    }
    function showCsv(csv,source){
      const large=csv.length>512*1024;
      heldCsv=large?csv:null;
      csvInput.value=large?'':csv;
      csvNote.hidden=!large;
      csvNote.textContent=large?source+' is loaded in this browser. Enter replacement CSV here to switch to the text box.':'';
    }
    function normalize(raw){
      if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid shared inputs.');
      return Object.fromEntries(fields.map(([name,,valid])=>{
        if(!Object.hasOwn(raw,name)||!valid(raw[name]))throw Error('Invalid shared input: '+name+'.');
        return [name,raw[name]];
      }));
    }
    function invalidate(){
      const rev=++revision;
      pending?.abort();
      pending=null;
      last=null;
      output.replaceChildren();
      for(const id of exports){data.delete(id);document.querySelector('[data-export="'+id+'"]').disabled=true;}
      return rev;
    }
    function execute(raw, restore=false){
      const rev=invalidate();
      status.textContent='';
      const inputs=normalize(raw);
      const controller=new AbortController();
      pending=controller;
      function done(result){
        if(rev!==revision)throw new DOMException('Run cancelled.','AbortError');
        const fragment=document.createDocumentFragment();
        draw(fragment,result,inputs);
        if(restore)for(const [name,id] of fields){
          if(csvInput&&name==='input')showCsv(inputs[name],'The saved run data');
          else $(id).value=inputs[name];
        }
        output.replaceChildren(fragment);
        last=key==='calibration'?{...inputs,input:result.runInput}:inputs;
        for(const id of exports)document.querySelector('[data-export="'+id+'"]').disabled=!data.has(id);
        status.textContent='Results updated.';
        pending=null;
      }
      function failed(e){
        if(rev===revision){invalidate();status.textContent=e.message;}
        throw e;
      }
      try{
        const result=calculate(inputs,controller.signal);
        if(result?.then){
          status.textContent=key==='markov'?'Analyzing the chain. Large matrices can take a moment.':'Evaluating predictions. Large CSV files and paired bootstrap runs can take a moment.';
          return result.then(done).catch(failed);
        }
        done(result);
      }catch(e){failed(e);}
    }
    adapters[key]={capture:()=>last?{...last}:null,restore:raw=>execute(raw,true)};
    function changed(){
      invalidate();
      status.textContent='Inputs changed. Run again to see results.';
    }
    form.addEventListener('input',event=>{
      if(event.target.type==='file')return;
      if(event.target===csvInput){heldCsv=null;csvNote.hidden=true;csvNote.textContent='';}
      changed();
    });
    form.addEventListener('invalid',()=>{
      invalidate();
      status.textContent='Correct the invalid inputs before running.';
    },true);
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      try{
        await execute(Object.fromEntries(fields.map(([name,id,valid])=>[name,valid===numeric?Number($(id).value):key==='calibration'&&name==='input'?(heldCsv??$(id).value):$(id).value])));
      }catch(e){if(e.name!=='AbortError')status.textContent=e.message;}
    });
    if(key==='calibration'){
      const chooser=$('calibration-file');
      chooser?.addEventListener('change',async ()=>{
        const file=chooser.files?.[0];chooser.value='';if(!file)return;
        const rev=invalidate();
        try{
          if(file.size>core.limits.calibrationChars)throw Error('Use a CSV file no larger than 12 MiB.');
          status.textContent='Reading CSV locally…';
          const csv=await file.text();
          if(rev!==revision)return;
          if(!csv.trim())throw Error('This CSV file is empty.');
          showCsv(csv,'The selected CSV');
          changed();
          status.textContent='CSV loaded. Select Evaluate predictions to run it.';
        }catch(e){if(rev===revision)status.textContent=e.message;}
      });
    }
  }
  for(const button of document.querySelectorAll('[data-export]')) button.addEventListener('click',()=>{
    const item=data.get(button.dataset.export);
    if(!item)return;
    const tool=button.dataset.export==='sweep'?'spiking':button.dataset.export;
    const meta=window.GardenProvenance?.meta(tool)??{toolVersion:'1.1.0',citationUrl:'https://bgeckoresearch.github.io/garden-v1.1.0.html#'+tool};
    const csvCell=x=>{const s=x==null?'':String(x);return /[,"\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
    const line=values=>values.map(csvCell).join(',');
    const provenance=[meta.toolVersion,meta.citationUrl];
    const blob=new Blob([line([...item.header,'tool_version','tool_citation_url'])+'\n',...item.rows.map(row=>line([...row,...provenance])+'\n')],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob), a=node('a');
    a.href=url; a.download=item.file; document.body.append(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  });
  bind('markov',[['matrix','markov-matrix',string],['initial','markov-initial',string],['steps','markov-steps',numeric]],
    ({matrix,initial,steps},signal)=>background('markov',[matrix,initial,steps],signal),(out,r,{steps})=>{
    let summary=r.pi?'Unique stationary distribution.':'Stationary distributions are convex combinations of the closed-class distributions below.';
    if(r.pi) summary+=' Worst-start TV ≤ 0.25: '+(r.mixing===null?'not reached by step '+steps+'.':'first reached at step '+r.mixing+'.');
    if(r.pi){
      const start=r.rows.at(-1);
      summary+=' At step '+steps+', the worst starting state is '+start.worstState+' (in an exact tie, the lowest state number is shown).';
    }
    if(r.pi&&r.classes.some(c=>c.closed&&c.period>1))summary+=' The closed class is periodic. A unique stationary distribution does not imply convergence from every starting distribution.';
    if(r.detailed!==null)summary+=' Maximum detailed-balance residual: '+format(r.detailed)+'.';
    out.append(node('p',summary,'research-note'));
    out.append(table(['States','Class type','Period','Stationary vector','TV residual'],r.classes.map(c=>[
      c.members.map(i=>i+1).join(', '),c.closed?'Closed':'Transient',c.period||'N/A',c.pi?c.pi.map(format).join(', '):'N/A',c.residual]),'Communicating classes'));
    if(r.pi)out.append(plot('Distance to stationarity','Step','Total variation',[0,steps,0,1],[
      {label:'Your starting distribution',points:r.rows.map(x=>[x.t,x.tv]),color:colors[1],width:3},
      {label:'Worst starting state',points:r.rows.map(x=>[x.t,x.worst]),color:colors[0],width:4,dash:'8 6'}]));
    out.append(window.GardenMarkovDiagram(r.transitionMatrix));
    const final=r.rows.at(-1).dist;
    out.append(table(['State',...final.map((_,i)=>i+1)], [['Final probability',...final]], 'Distribution at step '+steps));
    data.set('markov',{file:'bgecko-markov-trajectory.csv',header:['step',...final.map((_,i)=>'state_'+(i+1)),'tv_to_stationary','worst_start_tv','worst_start_state'],rows:r.rows.map(x=>[x.t,...x.dist,x.tv,x.worst,x.worstState])});
  },['markov']);
  bind('calibration',[['input','calibration-input',string],['bins','calibration-bins',numeric],['seed','calibration-seed',numeric]],
    ({input,bins,seed},signal)=>background('calibration',[input,bins,seed],signal),(out,r,{bins,seed})=>{
    const models=[['A',r.A],...(r.B?[['B',r.B]]:[])];
    out.append(table(['Model','Rows','Brier','Log loss','Binned error'],models.map(([name,m])=>[name,r.n,m.brier,m.losses,m.ece]),'Scores (lower is better)'));
    if(r.B)out.append(node('p','Paired Brier difference (B minus A): '+format(r.delta)+'. 95% percentile bootstrap interval: ['+r.ci.map(format).join(', ')+'].','research-note'));
    const cautions=[];
    if(r.n<30)cautions.push('Small sample (fewer than 30 rows): treat these scores as descriptive and do not overinterpret the '+(r.B?'interval or plot.':'plot.'));
    if(r.B&&r.ci[0]===r.ci[1])cautions.push('The bootstrap interval has zero observed width. This does not establish certainty about the population.');
    if(models.some(([,m])=>m.valid.some(b=>b.n<5)))cautions.push('Some nonempty bins contain fewer than five rows. Check counts before interpreting the curve.');
    if(cautions.length)out.append(node('p',cautions.join(' '),'research-note'));
    out.append(node('p',bins+' equal-width bins. Log loss does not clip probabilities. '+(r.B?'Paired interval: 500 resamples, seed '+seed+'. Assumes independent rows; not suitable for clustered or time-series uncertainty.':'No paired interval was calculated.'),'research-note'));
    out.append(plot('Reliability diagram','Mean predicted probability','Observed positive fraction',[0,1,0,1],[
      {label:'Perfect calibration',points:[[0,0],[1,1]],color:colors[2],dash:true},...models.map(([name,m],i)=>({label:'Model '+name,points:m.valid.map(b=>[b.p,b.y]),color:colors[i],dots:true}))]));
    const rows=models.flatMap(([name,m])=>m.valid.map(b=>[name,b.lo,b.hi,b.n,b.p,b.y]));
    out.append(table(['Model','Bin start','Bin end','Count','Mean forecast','Positive fraction'],rows,'Nonempty reliability bins'));
    data.set('calibration',{file:'bgecko-calibration-bins.csv',header:['model','bin_start','bin_end','count','mean_forecast','positive_fraction'],rows});
  },['calibration']);
  bind('spiking',lifNames.map(k=>[k,'lif-'+k,numeric]),opts=>core.lif(opts),(out,r,opts)=>{
    const names=lifNames;
    out.append(table(['Rheobase (nA)','Steady rate (Hz)','First spike in window (ms)','Spikes in window','Equilibrium voltage (mV)'],[[r.rheobase,r.rate,r.spikes[0]??'None',r.spikes.length,r.vInf]],'Analytic reference values'));
    const values=[...r.trace.map(x=>x.v),opts.thr], lo=Math.min(...values)-3, hi=Math.max(...values)+3;
    out.append(plot('Membrane voltage and spike times','Time (ms)','Voltage (mV)',[0,opts.duration,lo,hi],[
      {label:'Membrane potential',points:r.trace.map(x=>[x.t,x.v])},
      {label:'Threshold',points:[[0,opts.thr],[opts.duration,opts.thr]],dash:true}]));
    out.append(plot('Current-to-rate sweep','Current (nA)','Steady firing rate (Hz)',[0,r.rheobase*2,0,Math.max(1,r.sweep.at(-1).rate)*1.07],[{label:'Analytic steady firing rate',points:r.sweep.map(x=>[x.input,x.rate]),dots:true}]));
    data.set('spiking',{file:'bgecko-lif-voltage.csv',header:['time_ms','voltage_mv','event',...names.map(n=>'input_'+n)],rows:r.trace.map(x=>[x.t,x.v,x.event,...names.map(n=>opts[n])])});
    data.set('sweep',{file:'bgecko-lif-rate-sweep.csv',header:['current_na','steady_rate_hz'],rows:r.sweep.map(x=>[x.input,x.rate])});
  },['spiking','sweep']);
})();
