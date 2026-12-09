(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const make = (tag,text,cls) => {
    const el=document.createElement(tag); if(text)el.textContent=text;if(cls)el.className=cls;return el;
  };
  const move = target => {
    if(!target || !target.getClientRects().length)return;
    if(!target.matches('summary, button, select, input, a[href]'))target.tabIndex=-1;
    target.classList.add('garden-focus');
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'start'});
  };
  const resources = [['space','Orbit Lab'],['satellite-catalog','Satellite Catalog'],['clocks','World Clocks'],['sequences','OEIS Sequence Explorer']];
  const sidebar=document.querySelector('.sidebar');
  const nav=sidebar?.querySelector('.nav');
  if(nav){
    const label=make('label','GARDEN TOOL','garden-mobile-picker');
    const select=make('select');select.id='garden-tool-picker';label.htmlFor=select.id;
    const opt=(key,name)=>{const item=make('option',name);item.value=key;return item;};
    let group=select;
    for(const item of nav.querySelectorAll('.nav-inner > .nav-group, .nav-inner > a[data-route]')){
      if(item.classList.contains('nav-group')){
        group=make('optgroup');
        group.label=item.textContent.trim()==='Resources'?'Resources and utilities':item.textContent.trim();
        select.append(group);
      }else group.append(opt(item.dataset.route,item.textContent.trim()));
    }
    for(const row of resources)group.append(opt(...row));
    label.append(select);nav.after(label);
    sidebar.classList.add('garden-picker-ready');
    const sync=key=>{select.value=[...select.options].some(o=>o.value===key)?key:'home';};
    sync(document.querySelector('[data-panel]:not([hidden])')?.dataset.panel);
    window.addEventListener('garden:route',e=>sync(e.detail));
    select.addEventListener('change',()=>{location.hash=select.value;});
  }
  function next(anchor,text,actions){
    const el=make('div','','garden-result-next');
    const title=make('p','Next step','garden-next-label');
    const textEl=make('p',text,'garden-next-text');
    const controls=make('div','','garden-next-controls');el.append(title,textEl,controls);anchor.after(el);
    for(const [label,action] of actions){
      if(!action)continue;
      if(!label && action instanceof HTMLElement){controls.append(action);continue;}
      const b=make('button',label);b.type='button';
      if(typeof action==='function')b.addEventListener('click',action);
      else {
        const sync=()=>{b.disabled=action.disabled;};sync();
        new MutationObserver(sync).observe(action,{attributes:true,attributeFilter:['disabled']});
        b.addEventListener('click',()=>action.click());
      }
      controls.append(b);
    }
    return el;
  }
  function method(id){
    const details=get(id).querySelector('details.tool-method');
    return ()=>{details.open=true;move(details.querySelector('summary'));};
  }
  for(const [key,copy,exportKeys] of [
    ['markov','Use the same settings to reproduce the trajectory, or export it for a separate analysis.',['markov']],
    ['calibration','Check the bin counts before drawing conclusions from the reliability curves.',['calibration']],
    ['spiking','Compare these threshold crossings with a numerical simulator using the exported trace.',['spiking','sweep']]
  ]){
    const results=get(key+'-results');
    const bar=next(results,copy,[...exportKeys.map(id=>[null,document.querySelector('[data-export="'+id+'"]')]),['Read the method',method(key)]]);
    const sync=()=>{bar.hidden=!results.children.length;};sync();
    new MutationObserver(sync).observe(results,{childList:true});
  }
  next(get('ctf-run-meta'),'Save the seed and settings with the results, or read how the held-out comparison works.',[['Read the method',()=>move(get('ctf-method-title'))]]);
  if(!get('circuit').hasAttribute('data-no-next'))next(get('circuit').querySelector('.cs-workbench'),'Keep an editable project file or export a print-ready copy.',[['PDF: all sheets',get('cs-pdf')],['Save editable project',get('cs-save')],['Editor guide',method('circuit')]]);
  const doe=get('doe-results');
  const doeNext=next(doe,'Check the run count above the table. In a fractional design, check which effects are aliased before deciding what the experiment can estimate.',[['Back to experiment settings',()=>move(get('doe-config'))]]);
  const syncDOE=()=>{doeNext.hidden=!doe.querySelector('table');};syncDOE();new MutationObserver(syncDOE).observe(doe,{childList:true});
})();
