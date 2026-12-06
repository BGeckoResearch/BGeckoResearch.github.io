(() => {
  'use strict';
  const sections = ['markov','task-family','calibration','spiking','circuit','experiments','files','utilities','space','clocks','sequences'];
  const config = document.querySelector('meta[name="garden-likes-api"]');
  if (!config?.content) return;
  const endpoint = new URL(config.content, location.href);
  const storageKey = 'bgecko.garden.likes.v1';
  let visitor = null, storage = true;
  try { visitor = localStorage.getItem(storageKey); if (!visitor || !/^[0-9a-f-]{36}$/.test(visitor)) { visitor = crypto.randomUUID(); localStorage.setItem(storageKey,visitor); } }
  catch { storage = false; visitor = null; }
  const views = new Map(), counts = Object.create(null), liked = new Set(), pending = new Set();
  let ready = false, busy = false, writes = 0, revision = 0;

  function render(key) {
    for (const v of views.get(key) || []) {
      if (!v.button.isConnected) continue;
      v.button.disabled = pending.has(key) || (busy && !ready);
      v.button.setAttribute('aria-pressed',String(liked.has(key)));
      v.count.textContent = ready ? Number(counts[key] || 0).toLocaleString() : '…';
      v.button.setAttribute('aria-label',`Like ${v.title}${ready ? ', ' + (counts[key] || 0) + ' total likes' : ''}`);
    }
  }
  function paint(){for(const key of views.keys())render(key);}
  async function request(body) {
    const headers = new Headers();
    if(visitor) headers.set('X-Garden-Visitor',visitor);
    if(body) headers.set('Content-Type','application/json');
    const response = await fetch(endpoint,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw Error('Reaction service unavailable');
    return response.json();
  }
  async function refresh(){
    if(busy||writes)return;
    busy=true;paint();const at=revision;
    try {
      const data=await request();
      if(at!==revision||writes)return;
      Object.assign(counts,data.counts);
      for(const key of views.keys())if(!Object.hasOwn(data.counts,key))delete counts[key];
      liked.clear();for(const key of data.liked)liked.add(key);
      ready=true;
      document.querySelectorAll('.garden-like-note').forEach(el=>el.textContent='');
    } catch { /* keep the last verified counts, if any */ }
    finally { busy=false;paint(); }
  }
  async function toggle(key,note) {
    if(pending.has(key))return;
    if(!storage){note.textContent='Allow browser storage to like this.';return;}
    if(!ready){await refresh();if(!ready){note.textContent='Likes are temporarily unavailable. Try again shortly.';return;}}
    if(pending.has(key))return;
    const next=!liked.has(key);pending.add(key);writes++;revision++;render(key);note.textContent='';
    try{
      const data=await request({key,liked:next});
      counts[key]=data.count;
      if(data.liked)liked.add(key);else liked.delete(key);
      note.textContent=data.liked?'Like added.':'Like removed.';
      note.classList.add('garden-like-announcement');
    }catch{note.classList.remove('garden-like-announcement');note.textContent='Could not save your like. Try again.';}
    finally{pending.delete(key);writes--;revision++;render(key);}
  }
  function add(host,key,title){
    if(!host||host.querySelector(':scope > .garden-like'))return;
    const button=document.createElement('button');button.type='button';button.className='garden-like';
    const svgNS='http://www.w3.org/2000/svg';
    const icon=document.createElementNS(svgNS,'svg');
    icon.setAttribute('class','garden-like-icon');
    icon.setAttribute('viewBox','0 0 24 24');
    icon.setAttribute('aria-hidden','true');
    icon.setAttribute('focusable','false');
    const thumb=document.createElementNS(svgNS,'path');
    thumb.setAttribute('d','M7.5 10.8 11.8 5.6V3.9c0-.75.6-1.35 1.35-1.35 1.65 0 2.7 1.21 2.7 2.9l-.83 3.43h4.1a2 2 0 0 1 1.95 2.44l-1.6 6.62A2.7 2.7 0 0 1 16.85 20h-5.13c-1.5 0-2.96-.43-4.22-1.24Z');
    const cuff=document.createElementNS(svgNS,'rect');
    for(const [name,value] of Object.entries({x:2.9,y:10.25,width:4.6,height:10.25,rx:1.15}))cuff.setAttribute(name,value);
    icon.append(thumb,cuff);
    const count=document.createElement('span');count.className='garden-count';count.setAttribute('aria-hidden','true');
    const note=document.createElement('span');note.className='garden-like-note';note.setAttribute('role','status');
    button.append(icon,document.createTextNode('Like'),count);host.append(button,note);
    const existing=(views.get(key)||[]).filter(v=>v.button.isConnected);existing.push({button,count,title});views.set(key,existing);
    button.addEventListener('click',()=>toggle(key,note));render(key);
  }
  for(const key of sections){
    const h=document.querySelector(`[data-panel="${key}"] h2`);if(!h)continue;
    const holder=document.createElement('div');
    if(key==='circuit') h.closest('.cs-head').after(holder);
    else h.after(holder);
    add(holder,key,h.textContent.trim());
  }
  for(const a of document.querySelectorAll('#utilities li > a[href^="#"]'))add(a.closest('li'),a.hash.slice(1),a.textContent.trim());
  const files=document.querySelector('#pdfTable tbody');
  async function installFiles(){
    for(const row of files.querySelectorAll('tr')){
      const link=row.querySelector('a[download], td:nth-child(2) a');
      const name=row.cells[0]?.textContent;
      if(!link||!name||row.cells[2])continue;
      const cell=row.insertCell();const data=new TextEncoder().encode(name.normalize('NFC'));
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('');
      if(cell.isConnected)add(cell,'file:'+hash,name);
    }
  }
  if(files){
    const heading=document.createElement('th');heading.scope='col';heading.textContent='Likes';
    document.querySelector('#pdfTable thead tr').append(heading);
    new MutationObserver(()=>void installFiles()).observe(files,{childList:true});
    void installFiles();
  }
  window.addEventListener('garden:route',()=>void refresh());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
  void refresh();
})();
