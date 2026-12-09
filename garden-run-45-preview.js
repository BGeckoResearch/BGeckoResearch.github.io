/* Garden provenance and opt-in, client-side reproducibility links. */
(() => {
  'use strict';
  const root = typeof window === 'object' ? window : globalThis;
  const CATALOG = Object.freeze({
    markov: ['Markov Chain Workbench', '1.3.0','#markov'],
    'task-family': ['Continuous Task-Family Bench', '1.3.0','#task-family'],
    calibration: ['Probability Calibration Lab', '1.3.0','#calibration'],
    spiking: ['Spiking Neuron Workbench', '1.3.0','#spiking'],
    experiments: ['Design of Experiments Builder', '1.3.0','#experiments'],
    circuit: ['Circuit Studio', '1.3.0','#circuit'],
    space: ['Orbit Lab', '1.3.0','orbit-lab.html'],
    clocks: ['World Clocks', '1.3.0','#clocks'],
    sequences: ['OEIS Sequence Explorer', '1.3.0','#sequences']
  });
  const GARDEN = 'https://bgeckoresearch.github.io/';
  // Circuit runs stay on the deployment that created them.
  const circuitOrigin = /^https?:\/\//.test(root.location?.origin||'') ? root.location.origin : new URL(GARDEN).origin;
  const currentCircuitRelease='1.2.2';
  // Each release stores its publication year and optional DOI, independent of the browser's date.
  const RELEASES = Object.freeze({
    '1.0.0': Object.freeze({year:2026,doi:''}),
    '1.1.0': Object.freeze({year:2026,doi:''}),
    '1.1.1': Object.freeze({year:2026,doi:''}),
    '1.2.2': Object.freeze({year:2026,doi:''}),
    '1.3.0': Object.freeze({year:2026,doi:''})
  });
  // Append snapshots only. Register and ship the active pages and new snapshot together.
  const ARCHIVES = Object.freeze({
    '1.0.0': Object.freeze(['markov','task-family','calibration','spiking','experiments','circuit','space','clocks','sequences']),
    '1.1.0': Object.freeze(['markov','task-family','calibration','spiking','experiments','circuit','space','sequences']),
    '1.1.1': Object.freeze(['markov']),
    '1.3.0': Object.freeze(['markov','task-family','calibration','spiking','experiments','circuit','space','clocks','sequences'])
  });
  function doiLink(doi) {
    if (!doi) return null;
    const label='doi.org/'+doi;
    const url='https://doi.org/'+doi.split('/').map(part=>encodeURIComponent(part).replace(/[()]/g,c=>'%'+c.charCodeAt(0).toString(16))).join('/');
    return {label,url};
  }
  function archiveUrl(id, version, token, base=GARDEN) {
    if(id==='circuit'&&version===currentCircuitRelease){
      const release=new URL('/circuit-studio-v'+version+'.html',circuitOrigin);release.hash='circuit'+(token?'?run='+token:'');return release.href;
    }
    if (!Object.hasOwn(ARCHIVES, version) || !ARCHIVES[version].includes(id)) return null;
    const orbit=id==='space';
    const url=new URL((orbit?'orbit-lab-v':'garden-v')+version+'.html',base);
    url.hash=orbit ? (token?'run='+token:'') : id+(token?'?run='+token:'');
    return url.href;
  }
  const URL_LIMIT = 7500, LINK_DECODE_LIMIT = 1024*1024, FILE_LIMIT = 12*1024*1024;
  const meta = id => {
    if (!Object.hasOwn(CATALOG,id)) return undefined;
    const [title,toolVersion,route] = CATALOG[id], citationUrl = archiveUrl(id,toolVersion) || new URL(route,GARDEN).href;
    const release=RELEASES[toolVersion];
    const doi=doiLink(release.doi);
    const citation='BGecko Research ('+release.year+'). '+title+' (Version '+toolVersion+'). BGecko Garden. '+citationUrl
      +(doi?' ['+doi.label+']('+doi.url+')':'');
    return {id,title,toolVersion,citationUrl,citation,year:release.year,doi};
  };
  root.GardenProvenance = Object.freeze({meta});
  root.GardenRunAdapters ||= Object.create(null);
  const envelope=(tool,inputs) => ({schema:1,tool,toolVersion:meta(tool).toolVersion,citation:meta(tool).citation,inputs});
  const schematicOnly=r=>{
    if(r.tool!=='circuit')return r;
    const {project,activeSheet,zoom}=r.inputs;
    return {...r,inputs:{project,activeSheet,zoom}};
  };
  function validate(run,expected) {
    if (!run || run.schema!==1 || !Object.hasOwn(CATALOG,run.tool) ||
        !Object.hasOwn(run,'inputs') || !run.inputs || typeof run.inputs!=='object' || Array.isArray(run.inputs)) {
      throw new Error('This is not a supported Garden run.');
    }
    if(expected && run.tool!==expected) throw new Error('This run belongs to '+meta(run.tool).title+'. Open it from that tool.');
    if (typeof run.toolVersion!=='string' || run.toolVersion.length>24 ||
        !/^(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)$/.test(run.toolVersion)) {
      throw new Error('This run has no valid tool version.');
    }
    return run;
  }
  function to64(bytes) {
    let binary='';
    for(let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function from64(s) {
    if(!s || s.length>URL_LIMIT || !/^[A-Za-z0-9_-]+$/.test(s)) throw new Error('This run link is invalid or too long.');
    return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  }
  async function collect(stream,max) {
    const chunks=[]; let size=0; const reader=stream.getReader();
    try {
      for(;;) {
        const {done,value}=await reader.read();
        if(done) break;
        size+=value.length;
        if(size>max) { await reader.cancel(); throw new Error('This run exceeds the safe link size. Use a run file instead.'); }
        chunks.push(value);
      }
    } finally {reader.releaseLock();}
    const out=new Uint8Array(size);
    let offset=0;for(const c of chunks){out.set(c,offset);offset+=c.length;}
    return out;
  }
  async function encode(run) {
    const bytes=new TextEncoder().encode(JSON.stringify(run));
    if(bytes.length>LINK_DECODE_LIMIT)return null;
    let token=bytes.length<URL_LIMIT ? 'j1.'+to64(bytes):null;
    if(typeof CompressionStream==='function') {
      try {
        const zipped=await collect(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip')),URL_LIMIT);
        const z='z1.'+to64(zipped);
        if(!token||z.length<token.length)token=z;
      } catch { /* Uncompressed link or file fallback. */ }
    }
    return token&&token.length<=URL_LIMIT ? token:null;
  }
  async function decode(token) {
    if(typeof token!=='string' || token.length>URL_LIMIT || !/^(?:j1|z1)\./.test(token))throw new Error('This run link is invalid or too long.');
    let bytes=from64(token.slice(3));
    if(token.startsWith('z1.')) {
      if(typeof DecompressionStream!=='function')throw new Error('This browser cannot open compressed run links. Ask for the run file.');
      bytes=await collect(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),LINK_DECODE_LIMIT);
    }
    return validate(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
  }
  function reportHref(m, runUrl) {
    const subject=m.title+' v'+m.toolVersion;
    const body='What did you expect?\r\n\r\nWhat happened?\r\n\r\nIf possible, paste a run link or attach a run file. Review the inputs before sharing.';
    const base='mailto:research@bgecko.org?subject='+encodeURIComponent(subject)+'&body=';
    const full=base+encodeURIComponent(body+(runUrl?'\r\n\r\nRun link: '+runUrl:''));
    return full.length<=1800?full:base+encodeURIComponent(body);
  }
  if(typeof module==='object'&&module.exports)module.exports={meta,envelope,encode,decode,validate,collect,archiveUrl,reportHref,doiLink,schematicOnly};
  if(typeof document==='undefined')return;
  const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
  const btn=(label,fn)=>{const b=el('button',label);b.type='button';b.addEventListener('click',fn);return b;};
  const panelState=new Map();
  const standalone=()=>document.body.dataset.gardenTool||'';
  let linkGeneration=0;
  function currentFragment() {
    const h=location.hash.slice(1);
    if(standalone())return {id:standalone(),token:new URLSearchParams(h).get('run')};
    const q=h.indexOf('?');
    return {id:q<0?h:h.slice(0,q),token:q<0?null:new URLSearchParams(h.slice(q+1)).get('run')};
  }
  function navigateRun(id,token) {
    return archiveUrl(id,meta(id).toolVersion,token) ||
      new URL((standalone()?'orbit-lab.html#':'#'+id+'?')+'run='+token,GARDEN).href;
  }
  function archivedCircuitLinkCompatible(run) {
    return run.tool!=='circuit'||!run.inputs.project?.sheets.some(s=>s.parts.some(p=>p.rot%90!==0)||s.wires.some(w=>w.routing==='straight'));
  }
  function requireLinkCompatible(run) {
    if(!archivedCircuitLinkCompatible(run))throw Error('Archived links do not support angled symbols or straight wiring. Use Save project or Save editor run file.');
    return run;
  }
  function selected(parent,id) {
    const a=root.GardenRunAdapters[id], inputs=a?.capture();
    if(!inputs)throw new Error(parent.dataset.noRun||'Run the tool first, then share the result.');
    return envelope(id,inputs);
  }
  function download(run) {
    const json=JSON.stringify(run);
    const blob=new Blob([json],{type:'application/json;charset=utf-8'});
    if(blob.size>FILE_LIMIT)throw new Error('This run is too large for a single run file. Reduce the inputs or use the tool’s own export.');
    const href=URL.createObjectURL(blob),a=el('a');
    a.href=href;a.download='bgecko-'+run.tool+'-v'+run.toolVersion+'.garden-run.json';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),30000);
  }
  async function restore(run,id) {
    const r=validate(run,id), adapter=root.GardenRunAdapters[id];
    if(!adapter)throw new Error('This tool does not reopen saved inputs here.');
    const result=await adapter.restore(r.inputs);
    if(result===false)throw new Error('The tool could not restore these inputs.');
  }
  function clearRecovery(ui) {
    ui.recovery.replaceChildren();
    ++ui.revision;
  }
  async function reopen(run,id,ui,token) {
    const r=validate(run,id), current=meta(id).toolVersion;
    if(r.toolVersion===current) {
      await restore(r,id);
      return true;
    }
    const archived=archiveUrl(id,r.toolVersion,token,new URL('./',location.href));
    if(archived && token) {
      location.replace(archived);
      ui.status.textContent='Opening the original tool version '+r.toolVersion+'…';
      return false;
    }
    ui.status.textContent=archived
      ? 'This run was saved with version '+r.toolVersion+'. Open the archived tool, then select this file there.'
      : 'Version '+r.toolVersion+' is not archived. You can try version '+current+', but results may differ.';
    if(archived) {
      const link=el('a','Open version '+r.toolVersion);link.href=archived;
      ui.recovery.append(link);
    }
    const revision=ui.revision;
    ui.recovery.append(btn('Try current version '+current+' (results may differ)',async e=>{
      if(ui.revision!==revision)return;
      e.currentTarget.disabled=true;
      try{
        await restore(r,id);
        if(ui.revision===revision) {
          ui.status.textContent='Re-run with version '+current+' (original '+r.toolVersion+'). Results may differ.';
          clearRecovery(ui);
        }
      }catch(err){if(ui.revision===revision)ui.status.textContent='These inputs could not be reopened with version '+current+': '+err.message;}
    }));
    return false;
  }
  async function copyText(text,fallback,status,label) {
    fallback.hidden=true;
    try {
      if(!navigator.clipboard?.writeText)throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
      status.textContent=label;
    } catch {
      fallback.value=text;fallback.hidden=false;fallback.focus();fallback.select();
      status.textContent='Copy the selected text.';
    }
  }
  function mount(id,panel) {
    const m=meta(id),adapter=root.GardenRunAdapters[id];
    const schematicShare=id==='circuit'&&panel.hasAttribute('data-preview-schematic-share');
    const details=el('details',undefined,'garden-run-info');
    const summary=el('summary','Version '+m.toolVersion+' · Cite this tool'+(schematicShare?' and save inputs':adapter?' and share':''));
    details.append(summary);
    const link=el('a',m.title);link.href=m.citationUrl;
    const line=el('p');line.append('Cite this tool: BGecko Research ('+m.year+'). ',link,' (Version '+m.toolVersion+'). BGecko Garden.');
    if(m.doi) {
      const doi=el('a',m.doi.label);doi.href=m.doi.url;line.append(' ',doi);
    }
    const controls=el('div',undefined,'garden-run-actions');
    const status=el('p',undefined,'garden-run-status');status.setAttribute('role','status');
    const fallback=el('textarea');fallback.hidden=true;fallback.readOnly=true;fallback.rows=3;fallback.setAttribute('aria-label','Text to copy');
    controls.append(btn('Copy citation',()=>copyText(m.citation,fallback,status,'Citation copied.')));
    const recovery=el('div',undefined,'garden-run-actions');
    details.append(line,controls,status,recovery,fallback);
    const ui={details,status,recovery,revision:0};
    const history=el('a',id==='circuit'?'Circuit Studio release notes':'Changelog and version archive');history.href=id==='circuit'?'circuit-studio-releases.html':'changelog.html';
    details.append(el('p'));
    const report=el('a','Report a problem');
    report.href=reportHref(m);
    details.lastChild.append(history,' · ',report);
    // Prepare a short draft when possible. The mail client opens a draft only; nothing is sent here.
    let reportRevision=0;
    async function prepareReport() {
      const revision=++reportRevision;
      report.href=reportHref(m);
      let r;
      try {r=selected(details,id);if(schematicShare)r=schematicOnly(r);} catch {return;}
      if(!archivedCircuitLinkCompatible(r))return;
      if(Object.values(r.inputs).some(v=>typeof v==='string'&&v.length>LINK_DECODE_LIMIT))return;
      const bytes=new TextEncoder().encode(JSON.stringify(r));
      if(bytes.length<1250)report.href=reportHref(m,navigateRun(id,'j1.'+to64(bytes)));
      if(bytes.length<=LINK_DECODE_LIMIT) {
        const token=await encode(r);
        if(token&&revision===reportRevision)report.href=reportHref(m,navigateRun(id,token));
      }
    }
    if(adapter) {
      details.addEventListener('toggle',()=>{if(details.open)void prepareReport();});
      report.addEventListener('pointerenter',()=>void prepareReport());
      report.addEventListener('focus',()=>void prepareReport());
      report.addEventListener('click',e=>{
        // Touch, keyboard and context links should work even when compression is still pending.
        if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
        e.preventDefault();
        void prepareReport().then(()=>{location.href=report.href;},()=>{location.href=reportHref(m);});
      });
      const hint=el('p',schematicShare
        ? 'A schematic link contains your drawing and opens the versioned editor. It does not carry analysis settings, measurements, verification traces, or logic runs. Only share inputs others are allowed to see.'
        : 'A run link contains the inputs. Only share data others are allowed to see. For large runs, use a run file instead.','garden-run-note');
      details.insertBefore(hint,controls);
      const quick=id==='circuit'&&panel.querySelector('#cs-copy-run-slot');
      const liveStatus=quick?panel.querySelector('#cs-share-status'):status;
      const copyFallback=quick?el('textarea'):fallback;
      if(quick){copyFallback.hidden=true;copyFallback.readOnly=true;copyFallback.rows=2;copyFallback.setAttribute('aria-label',schematicShare?'Schematic link to copy':'Run link to copy');liveStatus.after(copyFallback);}
      const copy=btn(schematicShare?'Copy schematic link':'Copy run link',async()=>{
        copyFallback.hidden=true;liveStatus.textContent='';
        try{
          const r0=requireLinkCompatible(selected(details,id)),r=schematicShare?schematicOnly(r0):r0,token=await encode(r),url=token&&navigateRun(id,token);
          if(!url||url.length>URL_LIMIT){
            liveStatus.textContent=schematicShare?'This schematic is too large for a link. Use Save project instead.':'This run is too large for a link. Use Save run file instead.';
            if(quick&&!schematicShare){
              const save=btn('Save run file',()=>{try{download(r);liveStatus.textContent='Run file downloaded.';}catch(e){liveStatus.textContent=e.message;}});
              liveStatus.append(' ',save);
            }
            return;
          }
          await copyText(url,copyFallback,liveStatus,schematicShare?'Schematic link copied. It contains no bench evidence.':'Run link copied.');
        }catch(e){liveStatus.textContent=e.message;}
      });
      if(quick){copy.classList.add('cs-light');quick.append(copy);}else controls.append(copy);
      if(schematicShare){
        controls.append(btn('Copy editor run link',async()=>{
          fallback.hidden=true;
          try{
            const r=requireLinkCompatible(selected(details,id)),token=await encode(r),url=token&&navigateRun(id,token);
            if(!url||url.length>URL_LIMIT)throw Error('This run is too large for a link. Use Save editor run file instead.');
            await copyText(url,fallback,status,'Editor run link copied. Separate bench evidence is not included.');
          }catch(e){status.textContent=e.message;}
        }));
      }
      controls.append(btn(schematicShare?'Save editor run file':'Save run file',()=>{
        try{download(selected(details,id));status.textContent=schematicShare?'Editor run file includes the schematic and built-in DC, AC and LIF settings. Separate bench evidence is not included.':'The run file includes the inputs, tool version and citation.';}catch(e){status.textContent=e.message;}
      }));
      const chooser=el('input');chooser.type='file';chooser.accept='.json,application/json';chooser.hidden=true;
      controls.append(btn(schematicShare?'Open editor run file':'Open run file',()=>chooser.click()),chooser);
      chooser.addEventListener('change',async()=>{
        const file=chooser.files?.[0];chooser.value='';if(!file)return;
        ++linkGeneration; clearRecovery(ui);
        const revision=ui.revision;
        try{
          if(file.size>FILE_LIMIT)throw new Error('This run file is too large.');
          const run=JSON.parse(await file.text());
          if(ui.revision!==revision)return;
          if(await reopen(run,id,ui,null) && ui.revision===revision)status.textContent='Saved run reopened.';
        }catch(e){if(ui.revision===revision)status.textContent=e instanceof SyntaxError?'This run file is not valid JSON.':e.message;}
      });
    }
    const slot=panel.querySelector('[data-garden-run-slot]');
    // Keep provenance and sharing outside the main white tool card.
    if(slot)slot.append(details);
    else panel.append(details);
    panelState.set(id,ui);
  }
  async function openUrl() {
    const version=++linkGeneration;
    const {id,token}=currentFragment();
    for(const panel of panelState.values())clearRecovery(panel);
    if(!token)return;
    const ui=panelState.get(id);
    if(id==='clocks') {
      try {
        const run=validate(await decode(token),'clocks');
        const archived=archiveUrl(id,run.toolVersion,token,new URL('./',location.href));
        if(archived&&version===linkGeneration)location.replace(archived);
      } catch { /* Clocks no longer supports making new snapshots. */ }
      return;
    }
    if(!ui)return;
    ui.details.open=true;ui.status.textContent='Opening shared run…';
    try{
      const run=await decode(token);
      if(version!==linkGeneration)return;
      if(await reopen(run,id,ui,token) && version===linkGeneration)ui.status.textContent='Shared run reopened.';
    }catch(e){if(version===linkGeneration)ui.status.textContent=e instanceof SyntaxError?'This run link is not valid.':e.message;}
  }
  function start(){
    for(const id of Object.keys(CATALOG)) {
      const solo=standalone(),panel=solo?(id===solo?document.body:null):document.getElementById(id);
      if(panel&&id!=='clocks')mount(id,panel);
    }
    window.addEventListener('hashchange',openUrl);
    openUrl();
  }
  if(document.readyState==='loading'||document.readyState==='interactive') document.addEventListener('DOMContentLoaded',start,{once:true});
  else queueMicrotask(start);
})();
