/* Circuit Studio preview: locally package and unpack existing bench formats. */
((root,factory)=>{
  const api=factory();
  if(typeof module==='object'&&module.exports){module.exports=api;return;}
  const slot=document.getElementById('cs-evidence-slot');
  if(!slot)return;
  const make=(tag,text,cls)=>{
    const el=document.createElement(tag);
    if(text)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  };
  const button=(text,fn)=>{
    const b=make('button',text);b.type='button';b.addEventListener('click',fn);return b;
  };
  const versions=()=>({
    editor:root.GardenProvenance?.meta('circuit').toolVersion,
    measurement:1,verification:root.CircuitVerificationModel?.VERSION,logic:root.GardenDigital?.version
  });
  function download(name,payload){
    const href=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
    const a=make('a');a.href=href;a.download=name;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(href),30000);
  }
  function jump(spec){
    const e=document.getElementById(spec.open);
    if(!e)return;
    for(let el=e.parentElement;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;
    e.focus();
    e.scrollIntoView({block:'center'});
  }
  const display=make('details',null,'garden-run-info');
  const summary=make('summary','Share or save evidence');
  const privacy=make('p','Copy schematic link opens the versioned editor with the drawing only. No analysis settings, Measurement Bench, Verification Bench, or Digital Logic evidence is included.');
  const intro=make('p','Save an evidence bundle to keep the current editor inputs and selected completed runs in one local file. A bench can use a different schematic snapshot than the one currently in the editor.');
  const privateNote=make('p','Only include data you are allowed to share. Selected files can include raw measurement traces, project data, and Verilog and test inputs. This feature never uploads them.');
  const field=make('fieldset'),checks={};
  field.append(make('legend','Include completed bench runs'));
  const openLinks=make('div',null,'garden-run-actions');
  const refreshers=[];
  for(const key of ['measurement','verification','logic']){
    const spec=api.types[key], label=make('label'),check=make('input');
    const availability=make('span');
    check.type='checkbox';label.append(check,' '+spec.title+' ',availability);
    const control=document.getElementById(spec.save);
    const sync=()=>{
      const available=Boolean(control&&!control.disabled);
      check.disabled=!available;
      if(!available)check.checked=false;
      availability.textContent=available?'(ready to include)':'(complete a run first)';
    };
    refreshers.push(sync);
    if(control)new MutationObserver(sync).observe(control,{attributes:true,attributeFilter:['disabled']});
    const row=make('div');row.append(label);field.append(row);
    checks[key]=check;
    openLinks.append(button('Go to '+spec.title,()=>jump(spec)));
    sync();
  }
  const status=make('p',null,'garden-run-status');status.setAttribute('role','status');
  const files=make('input');files.type='file';files.accept='.json,application/json';files.hidden=true;
  const out=make('div'),actions=make('div',null,'garden-run-actions');
  actions.append(button('Save evidence bundle',()=>{
    try{
      const version=versions(),inputs=root.GardenRunAdapters?.circuit?.capture();
      const provenance=root.GardenProvenance?.meta('circuit');
      if(!inputs||!provenance)throw Error('The schematic is not ready.');
      const wanted=Object.keys(checks).filter(k=>checks[k].checked);
      const evidence={};
      for(const k of wanted){
        const part=root.CircuitEvidenceSources?.[k]?.();
        if(!part)throw Error(api.types[k].title+' is no longer current. Run it again or leave it unchecked.');
        evidence[k]=part;
      }
      if(!wanted.length){
        status.textContent='Select at least one completed bench run, or use Save project for the drawing only.';
        return;
      }
      const editor={schema:1,tool:'circuit',toolVersion:version.editor,citation:provenance.citation,inputs};
      const packet=api.pack(editor,evidence,version,root.CircuitStudio.valid);
      api.limit(packet);
      download('bgecko-circuit-evidence.json',packet);
      status.textContent='Local evidence bundle saved: schematic, editor inputs, and '+wanted.map(k=>api.types[k].title).join(', ')+'.';
    }catch(e){status.textContent=e.message;}
  }),button('Unpack evidence bundle',()=>files.click()));
  files.addEventListener('change',async()=>{
    const file=files.files[0];files.value='';if(!file)return;
    out.replaceChildren();
    try{
      if(file.size>api.MAX)throw Error('This evidence bundle exceeds 12 MiB.');
      const packet=api.validate(JSON.parse(await file.text()),versions(),root.CircuitStudio.valid);
      out.append(make('p','The file is unpacked, not replayed. Download the parts you want, then use the named Open control to rerun each part. No current workspace inputs were changed.'));
      const items=make('ul');
      for(const key of ['project','editor',...Object.keys(packet.benches)]){
        const spec=api.types[key],record=key==='project'
          ? {...packet.editor.inputs.project,toolVersion:packet.editor.toolVersion}
          : key==='editor'?packet.editor:packet.benches[key];
        const li=make('li'),row=make('div',null,'garden-run-actions');
        li.append(make('strong',spec.title),make('p',spec.replay),row);
        row.append(button('Download '+spec.title,()=>download(spec.file,record)));
        items.append(li);
      }
      out.append(items);
      status.textContent='Bundle validated against supported format versions. Bench-specific input and result checks run when each part is reopened.';
    }catch(e){status.textContent=e instanceof SyntaxError?'This bundle is not valid JSON.':e.message;}
  });
  display.addEventListener('toggle',()=>{if(display.open)for(const refresh of refreshers)refresh();});
  display.append(summary,privacy,intro,privateNote,field,actions,openLinks,files,status,out);
  slot.append(display);
})(globalThis,()=>{
  'use strict';
  const MiB=1024*1024,MAX=12*MiB;
  const types={
    project:{title:'Schematic project',file:'bgecko-schematic.json',replay:'In Circuit Studio, select Open project. This file opens the drawing without analysis.'},
    editor:{title:'Editor run',file:'bgecko-circuit-editor.garden-run.json',replay:'In Cite this tool and save inputs, select Open editor run file. This can rerun built-in DC, AC and LIF analyses.'},
    measurement:{title:'Measurement Bench',file:'circuit-bench.run.json',save:'cb-save',open:'cb-open',limit:4*MiB,replay:'In Measurement Bench, choose Open & rerun study. You can select this evidence bundle directly or the extracted Measurement Bench file. The bench recomputes from the saved schematic and settings.'},
    verification:{title:'Verification Bench',file:'circuit-verification.review.json',save:'cv-bundle',open:'cv-reopen',limit:4*MiB,replay:'In Verification Bench, select Open review bundle. It reruns the saved schematic and compares its checks with the recorded evidence.'},
    logic:{title:'Digital Logic Bench',file:'bgecko-digital-logic-run.json',save:'dg-save',open:'dg-open',limit:1000000,replay:'In Digital Logic Bench, select Open logic run. It reruns the Verilog with its saved stimulus and checks the saved trace.'}
  };
  const record=(o)=>o&&typeof o==='object'&&!Array.isArray(o);
  const size=(o)=>new TextEncoder().encode(JSON.stringify(o,null,2)).length;
  function limit(packet){
    if(size(packet)>MAX)throw Error('The combined bundle exceeds 12 MiB. Save the bench runs separately.');
    return packet;
  }
  function validate(p,v,project){
    if(!record(p)||p.format!=='bgecko-circuit-evidence'||p.version!==1||!record(p.editor)||!record(p.benches)||
      typeof p.createdAt!=='string'||!Number.isFinite(Date.parse(p.createdAt)))throw Error('This is not a supported Circuit Studio evidence bundle.');
    const e=p.editor;
    if(!v.editor||e.schema!==1||e.tool!=='circuit'||e.toolVersion!==v.editor||!record(e.inputs)||!record(e.inputs.project)||
      typeof e.inputs.activeSheet!=='string'||!Number.isFinite(e.inputs.zoom)||e.inputs.zoom<1||e.inputs.zoom>3)
      throw Error('This bundle is not for the current Circuit Studio editor version.');
    const schematic=project(e.inputs.project);
    if(!schematic.sheets.some(s=>s.id===e.inputs.activeSheet))throw Error('The editor run does not have the saved active sheet.');
    const keys=Object.keys(p.benches);
    if(!keys.length||keys.some(k=>!['measurement','verification','logic'].includes(k)))throw Error('The bundle does not contain supported bench runs.');
    for(const k of keys){
      const r=p.benches[k],name=types[k].title;
      if(!record(r)||v[k]===undefined||r.version!==v[k])throw Error('This '+name+' entry has an unsupported version.');
      if(size(r)>types[k].limit)throw Error(name+' entry is too large. Save this run separately with smaller inputs.');
      if(k==='measurement'){
        if(r.format!=='bgecko-circuit-bench'||!record(r.settings))throw Error('Not a supported measurement run.');
        project(r.project);
      }else if(k==='verification'){
        if(r.type!=='bgecko-circuit-verification'||!record(r.settings)||!record(r.traces)||!record(r.recorded))throw Error('Not a supported review bundle.');
        project(r.project);
      }else if(r.schema!=='bgecko.digital-run'||typeof r.code!=='string'||typeof r.stimulus!=='string'||!record(r.record)||!Number.isInteger(r.selectedEdge))throw Error('Not a supported logic run.');
    }
    return p;
  }
  function pack(editor,benches,versions,project){
    return validate({format:'bgecko-circuit-evidence',version:1,createdAt:new Date().toISOString(),editor,benches,
      replay:['project','editor',...Object.keys(benches)].map(k=>({file:types[k]?.file,instructions:types[k]?.replay}))
    },versions,project);
  }
  return {types,pack,validate,limit,MAX};
});
