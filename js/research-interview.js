(() => {
  'use strict';
  const api=window.GardenResearchInterview;
  const get=name=>document.getElementById('ri-'+name);
  if(!api||!get('interview'))return;
  const values=['topic','goal','subject','setting','source','known','gap','method','available','credible','limits'];
  const headings=['aim','scope','evidence','plan-title'];
  const labels=[...get('interview').querySelectorAll('.ri-progress li')];
  const panels=[...get('form').querySelectorAll('[data-ri-stage]')];
  const exampleButtons=[...get('interview').querySelectorAll('[data-ri-example]')];
  let stage=0, activeCurated='', activeExample='', plan=null, handoff=null;
  const option=(name,value=name)=>{
    const el=document.createElement('option');
    el.value=value;
    el.textContent=name;
    return el;
  };
  for(const [key,name] of Object.entries(api.goals))get('goal').append(option(name,key));
  function data(){return Object.fromEntries(values.map(k=>[k,get(k).value.trim()]));}
  function refreshDraft(){
    get('save-draft').disabled=!values.some(name=>get(name).value.trim());
  }
  function note(name,value){
    const el=get(name);
    el.textContent=value;
    el.hidden=!value;
  }
  function methodChoices(goal,value=get('method').value){
    get('method').replaceChildren(option('Choose an avenue',''),...(api.routes[goal]||[]).map(s=>option(s)));
    get('method').value=(api.routes[goal]||[]).includes(value)?value:'';
    const qual=goal==='understand';
    const label=qual?'What would make an interpretation credible?':'What result or check would answer the question?';
    get('credible-label').textContent=label;
    get('method-help').textContent=qual?'Choose interviews for accounts, observation for practice, or documents for existing records. Don’t enter participant names or identifiable records.':'Choose a method that could distinguish between plausible answers, not just produce a chart.';
  }
  function scope(){
    const d=data(), key=api.profile(d.topic), choice=api.suggest(key,d.goal);
    const prompts=api.prompts[d.goal]||api.prompts.explore;
    note('subject-label',prompts[0]);
    note('setting-label',prompts[1]);
    get('paper').hidden=key!=='hashimoto22';
    get('suggestion').hidden=!choice;
    return choice;
  }
  function go(next,focus=true){
    stage=next;
    labels.forEach((el,i)=>i===next?el.setAttribute('aria-current','step'):el.removeAttribute('aria-current'));
    for(const [i,el] of panels.entries())el.hidden=i!==next;
    get('form').hidden=next===3;
    get('plan').hidden=next!==3;
    get('back').hidden=next===0;
    get('next').textContent=next===2?'Build research plan':'Continue';
    if(next===1)scope();
    if(next===3)get('plan-details').open=Boolean(activeExample);
    if(next===2)methodChoices(get('goal').value);
    note('error','');
    refreshDraft();
    if(focus)get(headings[next]).focus();
  }
  function error(key,message){note('error',message);get(key).focus();}
  function renderItems(id,items) {
    const fragment=document.createDocumentFragment();
    for(const [title,value] of items.filter(([,v])=>v)){
      const term=document.createElement('dt'),desc=document.createElement('dd');
      term.textContent=title;desc.textContent=value;fragment.append(term,desc);
    }
    get(id).replaceChildren(fragment);
  }
  function generate(){
    plan=api.build({...data(),curated:activeCurated},window.GardenClarifier?.analyze);
    if(!plan)return false;
    get('question').value=plan.question;
    plan.start=[
      ['Avenue',plan.method],['First small study',plan.pilot],['If that avenue is blocked',plan.alternative],
      ['Garden fit',plan.next?.reason||(get('goal').value==='understand'?'No Garden tool analyzes qualitative accounts. The research plan does not require a Garden tool.':'No Garden tool is needed unless it can answer a specific part of the question.')],
      ['Bring to the tool',plan.handoff&&plan.handoff!==plan.next?.reason?plan.handoff:'']
    ];
    plan.checks=[
      ['Research aim',plan.goal],['Original topic',plan.topic],['Prior work, not verified',[plan.source,plan.sourceStatus].filter(Boolean).join(' ')],
      ['Current knowledge, as reported',plan.known],['Possible contribution', [plan.gap,plan.gapStatus].filter(Boolean).join(' ')],
      ['Evidence you can access',plan.available||'Access is not yet confirmed. Identify a usable source before committing to the method.'],
      ['What would make the answer credible',[plan.credible,plan.quality].filter(Boolean).join(' ')],
      ['Access and ethics',plan.ethics],['Limitations',plan.limits],['When to revise',plan.revise],
      ['Results','Not collected or analyzed yet.']
    ];
    renderItems('start',plan.start);
    renderItems('checks',plan.checks);
    const tool=get('tool');
    tool.hidden=!plan.next;
    tool.removeAttribute('href');
    if(plan.next){
      tool.href=plan.next.href;
      tool.textContent='Open '+plan.next.name;
    } else tool.textContent='';
    const sources=get('sources');
    sources.replaceChildren(...plan.bibliography.map(ref=>{
      const li=document.createElement('li'),a=document.createElement('a');
      a.href=ref.href;a.textContent=ref.title;a.target='_blank';a.rel='noopener noreferrer';li.append(a);
      return li;
    }));
    sources.hidden=!plan.bibliography.length;
    get('copy-fallback').hidden=true;
    note('copied','');
    return true;
  }
  get('form').addEventListener('submit',event=>{
    event.preventDefault();
    const d=data();
    if(stage===0){
      if(!d.topic)return error('topic','Enter the topic, paper, or rough idea you want to work on.');
      if(!d.goal)return error('goal','Choose what you want to learn or build, or choose I’m not sure yet.');
      return go(1);
    }
    if(stage===1){
      if(!d.subject)return error('subject','Give the study a specific focus before continuing.');
      if(!d.setting)return error('setting','Bound the question to one setting, set of conditions, or reference case.');
      return go(2);
    }
    if(stage===2){
      if(!d.method)return error('method','Choose one avenue to plan first.');
      if(generate())go(3);
    }
  });
  get('form').addEventListener('input',refreshDraft);
  get('form').addEventListener('change',refreshDraft);
  get('goal').addEventListener('change',()=>{activeCurated='';methodChoices(get('goal').value,'');});
  get('topic').addEventListener('input',()=>{activeCurated='';});
  get('back').addEventListener('click',()=>go(Math.max(0,stage-1)));
  get('revise').addEventListener('click',()=>go(1));
  get('suggestion').addEventListener('click',()=>{
    const d=data(),key=api.profile(d.topic),choice=api.suggest(key,d.goal);
    if(!choice)return;
    if((d.subject||d.setting)&&!window.confirm('Replace the current scope with this suggested starting point?'))return;
    for(const prop of ['subject','setting','source','gap']){
      if(['subject','setting'].includes(prop)||!get(prop).value.trim())get(prop).value=choice[prop]||'';
    }
    activeCurated=key;
    get('literature').open=true;
    get('subject').focus();
  });
  function canReplaceInterview(){
    const draft=data(), ex=api.examples[activeExample];
    const editedQuestion=plan&&get('question').value.trim()!==plan.question;
    const hasDraft=ex?values.some(name=>draft[name]!==ex[name]):values.some(name=>draft[name]);
    return (!hasDraft&&!editedQuestion)||window.confirm('Replace your current interview answers?');
  }
  function loadInterview(key=''){
    const ex=api.examples[key];
    for(const name of values.filter(k=>k!=='method'))get(name).value=ex?.[name]||'';
    methodChoices(ex?.goal||'',ex?.method||'');
    activeCurated='';
    activeExample=key;
    plan=null;
    get('question').value='';
    get('literature').open=Boolean(ex);
    get('example-banner').hidden=!ex;
    note('example-status',ex?ex.title+' · Example only, no results. Follow Aim, Scope, Evidence, and Plan.':'');
    for(const button of exampleButtons)button.setAttribute('aria-pressed',String(button.dataset.riExample===key));
    go(0);
  }
  for(const button of exampleButtons)button.addEventListener('click',()=>{
    if(canReplaceInterview())loadInterview(button.dataset.riExample);
  });
  get('start-own').addEventListener('click',()=>{
    if(canReplaceInterview())loadInterview();
  });
  function withDraftAnswers(answers){
    for(const key of values.filter(name=>name!=='method'))get(key).value=answers[key];
    methodChoices(answers.goal,answers.method);
  }
  get('save-draft').addEventListener('click',()=>{
    try{
      const draft=api.makeDraft(data(),stage,stage===3?get('question').value:'',activeCurated);
      const url=URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)],{type:'application/json'}));
      const link=document.createElement('a');
      link.href=url;link.download='bgecko-research-design-draft.json';document.body.append(link);link.click();link.remove();
      window.setTimeout(()=>URL.revokeObjectURL(url),1000);
      note('draft-status','Draft downloaded. The file contains the answers you entered. Review it before sharing.');
    }catch(e){note('draft-status',e.message);}
  });
  get('open-draft').addEventListener('click',()=>get('draft-file').click());
  get('draft-file').addEventListener('change',async()=>{
    const input=get('draft-file'),file=input.files?.[0];
    input.value='';
    if(!file)return;
    try{
      if(file.size>128*1024)throw Error('This file is too large to be a Research Design draft.');
      let raw;
      try{raw=JSON.parse(await file.text());}catch{throw Error('This file is not valid JSON. Your current draft was kept.');}
      const draft=api.readDraft(raw);
      if(!canReplaceInterview())return;
      withDraftAnswers(draft.answers);
      activeCurated=draft.curated;
      activeExample='';
      plan=null;
      get('question').value='';
      get('literature').open=Boolean(draft.answers.source||draft.answers.known||draft.answers.gap);
      get('example-banner').hidden=true;
      note('example-status','');
      for(const button of exampleButtons)button.setAttribute('aria-pressed','false');
      if(draft.stage===3&&generate()){
        if(draft.question)get('question').value=draft.question;
        go(3);
      }else go(Math.min(2,draft.stage));
      note('draft-status','Draft opened. The file was read locally.');
    }catch(e){note('draft-status',e.message);}
  });
  get('tool').addEventListener('click',ev=>{
    if(ev.button!==0||ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey||!plan?.next)return;
    const target=document.getElementById(plan.next.href.slice(1));
    if(!target?.matches('[data-panel]'))return;
    handoff?.remove();
    const noteBox=document.createElement('aside'), title=document.createElement('strong'), text=document.createElement('p'), close=document.createElement('button');
    noteBox.className='ri-note ri-handoff';noteBox.setAttribute('aria-label','Checklist from Research Design');
    title.textContent='Bring to this run';
    text.textContent=plan.handoff||plan.next.reason;
    close.type='button';close.className='cq-secondary';close.textContent='Dismiss checklist';
    close.addEventListener('click',()=>{noteBox.remove();handoff=null;const h=target.querySelector('h2');if(h){h.tabIndex=-1;h.focus();}});
    noteBox.append(title,text,close);
    target.querySelector('.tool-summary')?.after(noteBox);
    handoff=noteBox;
    noteBox.dataset.routeKey=target.id;
  });
  window.addEventListener('garden:route',event=>{
    if(handoff&&event.detail!==handoff.dataset.routeKey){handoff.remove();handoff=null;}
  });
  get('copy').addEventListener('click',async()=>{
    const question=get('question').value.trim();
    if(!plan||!question){note('copied','Write the working question before copying.');get('question').focus();return;}
    const text=['Working research question: '+question,...[...plan.start,...plan.checks].filter(([,v])=>v).map(([k,v])=>k+': '+v),...plan.bibliography.map(r=>r.title+': '+r.href)].join('\n\n');
    try{
      await navigator.clipboard.writeText(text);
      get('copy-fallback').hidden=true;
      note('copied','Research plan copied.');
    }catch{
      get('copy-fallback').hidden=false;
      const field=get('manual');field.value=text;field.focus();field.select();
      note('copied','Clipboard access was unavailable. Copy the selected text.');
    }
  });
  get('interview').hidden=false;
  go(0,false);
})();
