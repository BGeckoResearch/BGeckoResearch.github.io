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
  function bind(key, fields, calculate, draw, exports){
    const form=$(key+'-form'), output=$(key+'-results'), status=$(key+'-status');
    let last=null;
    function normalize(raw){
      if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid shared inputs.');
      return Object.fromEntries(fields.map(([name,,valid])=>{
        if(!Object.hasOwn(raw,name)||!valid(raw[name]))throw Error('Invalid shared input: '+name+'.');
        return [name,raw[name]];
      }));
    }
    function execute(raw, restore=false){
      const inputs=normalize(raw);
      const result=calculate(inputs);
      const fragment=document.createDocumentFragment();
      draw(fragment,result,inputs);
      if(restore)for(const [name,id] of fields)$(id).value=inputs[name];
      output.replaceChildren(fragment);
      last=inputs;
      for(const id of exports)document.querySelector('[data-export="'+id+'"]').disabled=!data.has(id);
      status.textContent='Results updated.';
    }
    adapters[key]={capture:()=>last?{...last}:null,restore:raw=>execute(raw,true)};
    form.addEventListener('input',()=>{
      // A result must not be mistaken for the newly edited parameters.
      if(output.hasChildNodes())status.textContent='Inputs changed. Run again to update the results.';
      for(const id of exports){data.delete(id);document.querySelector('[data-export="'+id+'"]').disabled=true;}
    });
    form.addEventListener('submit',event=>{
      event.preventDefault();
      try{
        execute(Object.fromEntries(fields.map(([name,id,valid])=>[name,valid===numeric?Number($(id).value):$(id).value])));
      }catch(e){status.textContent=e.message;}
    });
  }
  for(const button of document.querySelectorAll('[data-export]')) button.addEventListener('click',()=>{
    const item=data.get(button.dataset.export);
    if(!item)return;
    const tool=button.dataset.export==='sweep'?'spiking':button.dataset.export;
    const meta=window.GardenProvenance?.meta(tool)??{toolVersion:'1.0.0',citationUrl:'https://bgeckoresearch.github.io/#'+tool};
    const csvCell=x=>{const s=x==null?'':String(x);return /[,"\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
    const line=values=>values.map(csvCell).join(',');
    const provenance=[meta.toolVersion,meta.citationUrl];
    const blob=new Blob([line([...item.header,'tool_version','tool_citation_url'])+'\n',...item.rows.map(row=>line([...row,...provenance])+'\n')],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob), a=node('a');
    a.href=url; a.download=item.file; document.body.append(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  });
  bind('markov',[['matrix','markov-matrix',string],['initial','markov-initial',string],['steps','markov-steps',numeric]],
    ({matrix,initial,steps})=>core.analyzeMarkov(matrix,initial,steps),(out,r,{steps})=>{
    let summary=r.pi?'Unique stationary distribution.':'Stationary distributions are convex combinations of the closed-class distributions below.';
    if(r.pi) summary+=' Worst-start TV ≤ 0.25: '+(r.mixing===null?'not reached by step '+steps+'.':'first reached at step '+r.mixing+'.');
    if(r.detailed!==null)summary+=' Maximum detailed-balance residual: '+format(r.detailed)+'.';
    out.append(node('p',summary,'research-note'));
    out.append(table(['States','Class type','Period','Stationary vector','TV residual'],r.classes.map(c=>[
      c.members.map(i=>i+1).join(', '),c.closed?'Closed':'Transient',c.period||'—',c.pi?c.pi.map(format).join(', '):'—',c.residual]),'Communicating classes'));
    if(r.pi)out.append(plot('Distance to stationarity','Step','Total variation',[0,steps,0,1],[
      {label:'Your starting distribution',points:r.rows.map(x=>[x.t,x.tv]),color:colors[1],width:3},
      {label:'Worst starting state',points:r.rows.map(x=>[x.t,x.worst]),color:colors[0],width:4,dash:'8 6'}]));
    const final=r.rows.at(-1).dist;
    out.append(table(['State',...final.map((_,i)=>i+1)], [['Final probability',...final]], 'Distribution at step '+steps));
    data.set('markov',{file:'bgecko-markov-trajectory.csv',header:['step',...final.map((_,i)=>'state_'+(i+1)),'tv_to_stationary','worst_start_tv'],rows:r.rows.map(x=>[x.t,...x.dist,x.tv,x.worst])});
  },['markov']);
  bind('calibration',[['input','calibration-input',string],['bins','calibration-bins',numeric],['seed','calibration-seed',numeric]],
    ({input,bins,seed})=>core.calibration(input,bins,seed),(out,r)=>{
    const models=[['A',r.A],...(r.B?[['B',r.B]]:[])];
    out.append(table(['Model','Rows','Brier','Log loss','Binned error'],models.map(([name,m])=>[name,r.n,m.brier,m.losses,m.ece]),'Scores (lower is better)'));
    if(r.B)out.append(node('p','Paired Brier difference (B minus A): '+format(r.delta)+'. 95% percentile bootstrap interval: ['+r.ci.map(format).join(', ')+'].','research-note'));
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
