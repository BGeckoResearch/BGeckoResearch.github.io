(() => {
  'use strict';
  const host=document.getElementById('task-family');
  const $=id=>document.getElementById('ctf-'+id), fmt=x=>Number(x).toFixed(3);
  const rgb={base:'#a0481f',reg:'#09649c',truth:'#273847'};
  const fields=['family','tasks','samples','gap','modes','lambda','noise','seed'];
  const common={tasks:30,samples:4,gap:100,modes:5,noise:.16,seed:2026};
  const presets={smooth:{...common,family:'smooth',lambda:.001},rapid:{...common,family:'rapid',lambda:.075},zero:{...common,family:'smooth',lambda:0}};
  const el=(n,t,c)=>{const e=document.createElement(n);if(t!=null)e.textContent=t;if(c)e.className=c;return e;};
  const report=$('results-title').closest('section'), diagnostics=$('detail-title').closest('section');
  let state, nextFrame;
  function clearRun(){
    if(nextFrame!==undefined)cancelAnimationFrame(nextFrame);
    state=null;
    $('export').disabled=true;
    report.hidden=true;
    diagnostics.hidden=true;
  }
  const adapters=window.GardenRunAdapters??(window.GardenRunAdapters={});
  adapters['task-family']={
    capture:()=>state&&!$('export').disabled?{...state.o,angle:Number($('angle').value)}:null,
    restore:raw=>{
      if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid shared inputs.');
      const angle=raw.angle;
      if(!Number.isInteger(angle)||angle<0||angle>359)throw Error('Invalid shared task angle.');
      if(fields.some(k=>!Object.hasOwn(raw,k)))throw Error('Missing shared Task Family settings.');
      const settings=Object.fromEntries(fields.map(k=>[k,raw[k]]));
      const result=window.TaskBench.run(settings);
      for(const k of fields)$(k).value=settings[k];
      $('angle').value=angle;
      showRun(result);
    }
  };
  function chart(parent,opts){
    const fig=el('figure',null,'plot');fig.append(el('figcaption',opts.title));
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 720 286');svg.setAttribute('role','img');svg.setAttribute('aria-label',opts.title);
    const u=(n,a,t)=>{const e=document.createElementNS(svg.namespaceURI,n);for(const [k,v] of Object.entries(a))e.setAttribute(k,v);if(t!==undefined)e.textContent=t;svg.append(e);return e;};
    const [x0,x1,y0,y1]=opts.range,L=60,R=696,T=26,B=245;
    const X=x=>L+(x-x0)/(x1-x0)*(R-L),Y=y=>B-(y-y0)/(y1-y0)*(B-T);
    if(opts.band){
      u('rect',{x:X(opts.band[0]),y:T,width:X(opts.band[1])-X(opts.band[0]),height:B-T,fill:'#e2f1fb'});
      u('text',{x:X((opts.band[0]+opts.band[1])/2),y:42,fill:'#285f7e','font-size':13,'text-anchor':'middle'},'Holdout');
    }
    for(let i=0;i<=4;i++){
      const y=y0+(y1-y0)*i/4;
      u('line',{x1:L,y1:Y(y),x2:R,y2:Y(y),stroke:'#dae8f1'});
      u('text',{x:L-7,y:Y(y)+4,'text-anchor':'end',fill:'#3e5265','font-size':13},fmt(y));
    }
    for(let i=0;i<=6;i++){
      const x=x0+(x1-x0)*i/6, label=opts.xUnit==='°'?Math.round(x)+'°':Number(x.toFixed(2));
      u('text',{x:X(x),y:B+20,'text-anchor':'middle',fill:'#3e5265','font-size':13},label);
    }
    u('path',{d:'M'+L+' '+T+'V'+B+'H'+R,fill:'none',stroke:'#71879a'});
    u('text',{x:L,y:17,fill:'#315471','font-size':13},opts.yLabel);
    if(opts.mark!=null)u('line',{x1:X(opts.mark),x2:X(opts.mark),y1:T,y2:B,stroke:'#143e5c','stroke-dasharray':'4 5','stroke-width':1.3});
    if(opts.ticks)opts.ticks.forEach(x=>u('line',{x1:X(x),x2:X(x),y1:B-6,y2:B,stroke:'#6e93ab'}));
    const legend=el('div',null,'legend');
    for(const line of opts.lines){
      const a={points:line.values.map(([x,y])=>X(x).toFixed(2)+','+Y(y).toFixed(2)).join(' '),fill:'none',stroke:line.color,'stroke-width':2.6,'stroke-linejoin':'round'};
      if(line.dash)a['stroke-dasharray']='6 5';
      u('polyline',a);
      const key=el('span',line.name);key.style.setProperty('--series',line.color);legend.append(key);
    }
    fig.append(svg,legend);parent.replaceChildren(fig);
  }
  function details(){
    if(!state)return;
    const degree=Number($('angle').value), r=state, rows=r.trace(degree), e=r.errorsAt(degree);
    $('angle-out').value=degree+'°';
    $('task-badge').textContent=e.holdout?'Held-out task angle':'Outside the held-out arc';
    const ys=rows.flatMap(x=>[x.truth,x.baseline,x.regular]), min=Math.min(...ys),max=Math.max(...ys),pad=Math.max(.05,(max-min)*.1);
    chart($('trace-chart'),{title:'Regression at '+degree+'°',range:[-1,1,min-pad,max+pad],yLabel:'Response y, indexed by input x',lines:[
      {name:'Noiseless target',color:rgb.truth,dash:true,values:rows.map(r=>[r.x,r.truth])},
      {name:'Pooled control',color:rgb.base,dash:true,values:rows.map(r=>[r.x,r.baseline])},
      {name:'Smooth readout',color:rgb.reg,values:rows.map(r=>[r.x,r.regular])}
    ]});
    $('task-meta').textContent='RMSE at this angle: pooled '+fmt(e.baseline)+' · smooth '+fmt(e.regular)+'.';
    const t=el('table'), head=el('thead'), hr=el('tr');
    ['Feature φⱼ(x)','Pooled coefficient','Smooth coefficient'].forEach(v=>{const x=el('th',v);x.scope='col';hr.append(x);});head.append(hr);t.append(head);
    const body=el('tbody');
    r.coefficients(degree).forEach((v,i)=>{const row=el('tr');[ ['1','x','tanh(2x)','tanh(3x − 1.3)','tanh(3x + 1.3)'][i],...v.map(fmt)].forEach(v=>row.append(el('td',v)));body.append(row);});
    t.append(body);$('coefficients').replaceChildren(t);
    const y=Math.max(.1,...r.plotted.flatMap(p=>[p.baseline,p.regular]))*1.12;
    chart($('error-chart'),{title:'Test error by task angle',range:[0,360,0,y],yLabel:'RMSE by task',xUnit:'°',band:[r.left,r.right],mark:degree,ticks:r.seenAngles,lines:[
      {name:'Pooled control',color:rgb.base,dash:true,values:r.plotted.map(p=>[p.degree,p.baseline])},
      {name:'Smooth readout',color:rgb.reg,values:r.plotted.map(p=>[p.degree,p.regular])}
    ]});
  }
  function run(){
    clearRun();
    try{
      const o=Object.fromEntries(fields.map(k=>[k,k==='family'?$(k).value:Number($(k).value)]));
      showRun(window.TaskBench.run(o));
    }catch(e){clearRun();$('form-status').textContent=e.message;}
  }
  function showRun(r){
      state=r;
      const delta=r.holdout.regular-r.holdout.baseline;
      $('metrics').replaceChildren();
      for(const [caption,v] of [['Pooled control · RMSE',fmt(r.holdout.baseline)],['Smooth readout · RMSE',fmt(r.holdout.regular)],['Smooth minus pooled',(delta>0?'+':'')+fmt(delta)]]){
        const box=el('div',null,'metric');box.append(el('b',v),el('span',caption));$('metrics').append(box);
      }
      const difference=delta/r.holdout.baseline*100;
      $('interpretation').textContent=Math.abs(delta)<1e-12?'The two fits agree on this run. With λ = 0, the mathematical models are identical.': 'On the held-out arc, smoothness '+(delta<0?'lowered':'raised')+' RMSE by '+Math.abs(difference).toFixed(1)+'% for these settings. Outside the arc: '+fmt(r.outside.baseline)+' pooled vs '+fmt(r.outside.regular)+' smooth.';
      $('run-meta').textContent=r.seenAngles.length+' training tasks · '+r.training.length+' noisy samples · '+r.d+' coefficients per fit · holdout '+r.left+'° to '+r.right+'°. Small ticks show training angles. This is a synthetic diagnostic, not evidence on real tasks.';
      $('form-status').textContent='Run complete.';
      $('export').disabled=false;
      details();
      report.hidden=false;
      diagnostics.hidden=false;
  }
  clearRun();
  $('params').addEventListener('invalid',()=>{clearRun();$('form-status').textContent='Correct the invalid settings before running.';},true);
  $('params').addEventListener('submit',e=>{e.preventDefault();run();});
  $('params').addEventListener('input',()=>{clearRun();$('form-status').textContent='Settings changed. Run again to see results.';});
  for(const b of host.querySelectorAll('[data-preset]'))b.addEventListener('click',()=>{for(const [k,v] of Object.entries(presets[b.dataset.preset]))$(k).value=v;run();});
  $('angle').addEventListener('input',()=>{cancelAnimationFrame(nextFrame);nextFrame=requestAnimationFrame(details);});
  $('export').addEventListener('click',()=>{
    const r=state, angle=Number($('angle').value);
    if(!r)return;
    const meta=window.GardenProvenance?.meta('task-family')??{
      toolVersion:'1.1.0',citationUrl:'https://bgeckoresearch.github.io/garden-v1.1.0.html#task-family',
      citation:'BGecko Research (2026). Continuous Task-Family Bench (Version 1.1.0). BGecko Garden. https://bgeckoresearch.github.io/garden-v1.1.0.html#task-family'
    };
    const data={version:'1.0',toolVersion:meta.toolVersion,citation:meta.citation,citationUrl:meta.citationUrl,settings:r.o,baseRidge:r.baseRidge,arcDegrees:[r.left,r.right],parametersPerFit:r.d,
      weights:r.weights, basis:'phi=[1,x,tanh(2*x),tanh(3*x-1.3),tanh(3*x+1.3)]; per phi: [1,sqrt(2)cos(k*z),sqrt(2)sin(k*z)] in ascending k; z in radians',
      training:r.training,evaluation:r.evalRows,holdout:r.holdout,outside:r.outside,inspectedTask:{angle,trace:r.trace(angle)}};
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=el('a');a.href=url;a.download='bgecko-task-family-run.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  });
  if (!host.hidden) run();
  else {
    const initialize = (event) => {
      if (event.detail !== 'task-family') return;
      window.removeEventListener('garden:route', initialize);
      run();
    };
    window.addEventListener('garden:route', initialize);
  }
})();

