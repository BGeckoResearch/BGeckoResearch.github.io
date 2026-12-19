'use strict';
const earth='https://celestrak.org/Norad/elements/table.php?FORMAT=json&GROUP=resource';
const satcat='https://celestrak.org/SATCAT/search.php';
const profiles={
  '25544':{name:'International Space Station (ISS)',aliases:['iss','zarya'],owner:'International partnership',launch:'20 Nov 1998 (first module)',summary:'A crewed research laboratory in low Earth orbit. Explore how the truss supports power generation and heat rejection around the pressurized labs.',sources:[['NASA · ISS assembly elements','https://www.nasa.gov/international-space-station/international-space-station-assembly-elements/'],['NASA · ISS media and 3D resources','https://www.nasa.gov/3d-resources/#h-international-space-station-model']]},
  '25867':{name:'Chandra X-ray Observatory',aliases:['chandra','cxo','1999-040b'],owner:'NASA / Chandra X-ray Center',launch:'23 Jul 1999',summary:'A space telescope that looks at the universe in X-rays. Compare its elongated optical bench with Hubble’s optical layout, then open each in Orbit Lab to examine their different orbits.',sources:[['Chandra X-ray Center · spacecraft diagram','https://chandra.harvard.edu/graphics/resources/ppt/illustrations/illustration_4.pdf#page=1'],['Chandra X-ray Center · specifications','https://chandra.harvard.edu/about/specs.html'],['NASA · printable Chandra model','https://science.nasa.gov/3d-resources/chandra-x-ray-observatory-2/']]},
  '49260':{name:'Landsat 9',aliases:['landsat','landsat9','2021-088a'],category:'EARTH OBSERVATION',owner:'NASA / USGS',launch:'27 Sep 2021',type:'Satellite',image:'landsat.jpg',alt:'Rendering of Landsat 9 flying above Earth',credit:'NASA via USGS · public-domain rendering',media:'https://www.usgs.gov/media/images/landsat-9-artist-rendition-orbit',summary:'Landsat 9 measures reflected light and thermal infrared radiation to help researchers track how Earth’s land and water change over time.',sources:[['NASA · Landsat 9 mission details','https://science.nasa.gov/mission/landsat-9/mission-details/'],['NASA · spacecraft bus and instrument integration','https://science.nasa.gov/missions/landsat/landsat-9-the-pieces-come-together/'],['CelesTrak · Earth Resources catalog',earth]],systems:[['Optical payload · OLI-2','Images reflected light in visible, near-infrared, and shortwave-infrared bands.'],['Thermal payload · TIRS-2','Measures thermal infrared radiation, used to estimate surface temperature.'],['Spacecraft bus','Provides shared services such as electrical power, pointing, communications, and data storage.'],['Battery and power readings','No live voltage or battery measurements are included in this catalog.']]},
  '20580':{name:'Hubble Space Telescope',aliases:['hubble','hst','1990-037b'],category:'ASTROPHYSICS',owner:'NASA / ESA',launch:'24 Apr 1990',type:'Satellite',image:'hubble.jpg',alt:'NASA image of the Hubble Space Telescope',credit:'STScI and NASA · spacecraft image',media:'https://science.nasa.gov/asset/hubble/nasas-hubble-space-telescope/',summary:'An orbiting observatory that images astronomical objects and collects spectra across ultraviolet, visible, and near-infrared wavelengths.',sources:[['NASA · Hubble fact sheets','https://science.nasa.gov/mission/hubble/multimedia/hubble-fact-sheets/'],['NASA · spacecraft systems','https://science.nasa.gov/asset/hubble/nasas-hubble-space-telescope/'],['CelesTrak · Satellite Catalog',satcat]],systems:[['Pointing control','Gyroscopes sense rotation, reaction wheels steer the telescope, and fine guidance sensors help it hold a target.'],['Electrical power','Solar arrays generate electricity. Rechargeable batteries supply it when the observatory passes through Earth’s shadow.'],['Science instruments','Cameras and spectrographs collect images and measure light across different wavelengths.'],['Engineering telemetry','No live pointing, power, or other engineering readings are included in this catalog.']]},
  '60133':{name:'GOES-19',aliases:['goes 19','goes19','goes-u','goes east'],category:'WEATHER OBSERVATION',owner:'NOAA / NASA',image:'goes.jpg',alt:'NOAA rendering of GOES-19 with Earth in the background',credit:'GOES-U spacecraft rendering · NOAA NESDIS',media:'https://www.nesdis.noaa.gov/imagery/media-stills-animation/geostationary-satellites-media-gallery/goes-r-series-spacecraft-renderings',launch:'25 Jun 2024',type:'Satellite',summary:'NOAA’s GOES-19 observes weather, lightning, and space weather from geostationary orbit. The Advanced Baseline Imager (ABI) scans Earth in multiple spectral bands, while the Geostationary Lightning Mapper (GLM) detects optical flashes.',sources:[['NOAA · GOES-R spacecraft and instrument diagram','https://ospo.noaa.gov/resources/documents/PDFs/Beginners_Guide_to_GOES-R_Series_Data.pdf#page=6'],['NOAA · Advanced Baseline Imager','https://www.nesdis.noaa.gov/our-satellites/currently-flying/goes-east-west/advanced-baseline-imager-abi'],['CelesTrak · Satellite Catalog',satcat]],systems:[]}
};
const $=s=>document.querySelector(s);
const modelKey={'49260':'landsat9','20580':'hubble','60133':'goes19','25544':'iss','25867':'chandra'};
const fallback=[['25544','ISS','NASA JSC','LEO','Space station'],['25867','Chandra X-ray Observatory','NASA MSFC','Highly elliptical','Astronomy'],['49260','LANDSAT 9','United States','LEO','Earth observation'],['20580','HST','United States','LEO','Astronomy'],['60133','GOES 19','United States','GEO','Weather']];

const $id=x=>document.getElementById(x);
const panel=$id('satellite-catalog'), profile=$id('profile');
const readHash=()=>{const [route,query]=location.hash.slice(1).split('?');return [route,new URLSearchParams(query)];};
const validId=q=>/^\d{1,9}$/.test(q)&&/[1-9]/.test(q);
const href=id=>'#satellite-catalog?id='+encodeURIComponent(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const NAME=1,OWNER=2,ORBIT=3,MISSION=4, PAGE=10;
const intl=new Intl.Collator(undefined,{sensitivity:'base',numeric:true});
const displayName=r=>profiles[r[0]]?.name||r[NAME];
const modelOf=id=>{const m=window.SpacecraftViewer?.models;return m?.[modelKey[id]]||m?.[id]||null;};
const sourceHref='https://planet4589.org/space/gcat/root.html';
const dataLicense='https://creativecommons.org/licenses/by/4.0/';
let catalogSnapshot='';
const orbitLabels={LEO:'LEO · Low Earth orbit',MEO:'MEO · Medium Earth orbit',GEO:'GEO · Near geosynchronous','Highly elliptical':'Highly elliptical','High Earth orbit':'High Earth orbit',Unknown:'Unknown'};
let data=[], matches=[], selected='49260', page=0, ready=false, controller=null, focusOnRoute=false, lastProfile='';
const filterIds=['owner-filter','mission-filter','orbit-filter'];
const form=$id('query'),input=$id('lookup-value'), results=$id('catalog-results');
let orbitSizer;
function syncOrbit(id){
 const host=$('#space-frame-wrap'), label=$('#orbit-catalog-status');
 const picked=validId(id)?String(Number(id)):'';
 const src=(location.pathname.endsWith('/garden-v1.3.0.html')?'orbit-lab-v1.3.0.html':'orbit-lab.html')+'?embedded=1'+(picked?'&norad='+encodeURIComponent(picked):'');
 let frame=host.querySelector('iframe');
 if(!frame){
  frame=document.createElement('iframe');
  frame.title='BGecko Orbit Lab';
  frame.setAttribute('allowfullscreen','');
  frame.src=src;
  frame.addEventListener('load',()=>{
   orbitSizer?.disconnect();
   const doc=frame.contentDocument, root=doc?.querySelector('main');
   if(!root)return;
   const measure=()=>{
    if(!host.getClientRects().length)return;
    const height=Math.ceil(root.getBoundingClientRect().height)+2;
    if(height>24&&frame.style.height!==height+'px')frame.style.height=height+'px';
   };
   orbitSizer=new ResizeObserver(measure);orbitSizer.observe(root);measure();
  });
  host.append(frame);
 }else if(picked){
  // Keep the current replay; only change the input field when moving over from a profile.
  let field=frame.contentDocument?.getElementById('catalog-id');
  if(!field){
   const next=new URL(src,location.href).href;
   if(frame.src!==next)frame.src=next;
  }else if(field.value!==picked){field.value=picked;field.dispatchEvent(new Event('input',{bubbles:true}));}
 }
 label.hidden=!picked;
 if(picked)label.textContent='Catalog selection: NORAD '+picked+'. If the displayed replay is for another spacecraft, choose Load public elements to switch.';
}
function optionList(id,values,missingLabel,transform=s=>s){
 const sel=$id(id), prev=sel.value;
 sel.replaceChildren(new Option(missingLabel,''));
 [...new Set(values)].sort(intl.compare).forEach(v=>sel.add(new Option(transform(v),v)));
 if([...sel.options].some(o=>o.value===prev))sel.value=prev;
}
function renderFilters(){
 optionList('owner-filter',data.map(r=>r[OWNER]),'All owners');
 optionList('mission-filter',data.map(r=>r[MISSION]),'All missions');
 optionList('orbit-filter',data.map(r=>r[ORBIT]),'All orbits',v=>orbitLabels[v]||v);
}
function currentMatch(row){
 const q=input.value.trim().toLowerCase(), id=row[0];
 const passQuery=!q||(/^\d+$/.test(q)?(validId(q)&&String(Number(q))===id):[row[NAME],displayName(row),...(profiles[id]?.aliases||[])].some(n=>n.toLowerCase().includes(q)));
 return passQuery&&filterIds.every((k,i)=>!$id(k).value||row[[OWNER,MISSION,ORBIT][i]]===$id(k).value)&&(!$id('model-only').checked||!!modelOf(id));
}
function sortRows(a,b){
 const mode=$id('catalog-sort').value;
 const byName=()=>intl.compare(displayName(a),displayName(b))||Number(a[0])-Number(b[0]);
 if(mode==='profile')return Number(!!modelOf(b[0]))-Number(!!modelOf(a[0]))||Number(!!profiles[b[0]])-Number(!!profiles[a[0]])||byName();
 const col={owner:OWNER,mission:MISSION,orbit:ORBIT}[mode];
 return (col?intl.compare(a[col],b[col]):0)||byName();
}
function renderResults(){
 const n=matches.length, pages=Math.max(1,Math.ceil(n/PAGE));page=Math.max(0,Math.min(page,pages-1));
 $id('catalog-result-count').textContent=n.toLocaleString()+' '+(n===1?'match':'matches');
 results.innerHTML=matches.slice(page*PAGE,(page+1)*PAGE).map(r=>'<li><a class="catalog-row" href="'+href(r[0])+'" data-id="'+esc(r[0])+'"'+(r[0]===selected?' aria-current="true"':'')+'><strong>'+esc(displayName(r))+'</strong><span class="cat-id">'+esc(r[0])+'</span><small>'+esc(r[OWNER])+' · '+esc(r[ORBIT])+' · '+esc(r[MISSION])+(modelOf(r[0])?' · 3D model':'')+'</small></a></li>').join('');
 $id('catalog-page-count').textContent=n?'Page '+(page+1)+' of '+pages:'No results';
 $id('catalog-prev').disabled=page===0;
 $id('catalog-next').disabled=page===pages-1;
 $id('catalog-csv').disabled=n===0;
}
function measureFilters({choose=false}={}){
 matches=data.filter(currentMatch).sort(sortRows);
 page=0;
 const known=matches.some(r=>r[0]===selected);
 if(!known||choose&&matches.length===1){
  const next=matches[0]?.[0]||'';
  if(next!==selected){selected=next;lastProfile='';}
 }
 if(selected){const i=matches.findIndex(r=>r[0]===selected);if(i>=0)page=Math.floor(i/PAGE);}
 renderResults();renderSelected();
}
function profileEmpty(){
 const q=input.value.trim(), norad=validId(q)?String(Number(q)):'';
 return '<div class="introduction"><h3>No spacecraft matches</h3><p>Clear filters or check the catalog ID. This snapshot is limited to public civilian records.</p><div class="actions">'+(norad?'<a href="#space?norad='+encodeURIComponent(norad)+'">Use NORAD '+esc(norad)+' in Orbit Lab</a>':'')+' <a href="'+satcat+'" target="_blank" rel="noopener">Search CelesTrak</a></div></div>';
}
function renderSelected(focus=false){
 const r=matches.find(v=>v[0]===selected);
 if(lastProfile===selected&&r){if(focus)focusProfile();return;}
 controller?.destroy?.();controller=null;lastProfile=selected;
 if(!r){profile.innerHTML=profileEmpty();return;}
 const id=r[0], p=profiles[id], m=modelOf(id), name=displayName(r);
 const sources=[[ 'Jonathan McDowell · General Catalog of Artificial Space Objects (GCAT)',sourceHref ],...(p?.sources||[]),...(p?.media?[[p.credit,p.media]]:[])];
 const media=p?.image?'<figure class="media"><img src="catalog/'+esc(p.image)+'" alt="'+esc(p.alt)+'"><figcaption><a href="'+esc(p.media)+'" target="_blank" rel="noopener">'+esc(p.credit)+'</a></figcaption></figure>':'';
 const chips='<div class="catalog-profile-tags"><span>NORAD '+esc(id)+'</span><span>'+esc(r[OWNER])+'</span><span>'+esc(r[ORBIT])+'</span><span>'+esc(r[MISSION])+'</span></div>';
 const links='<div class="actions"><a href="#space?norad='+encodeURIComponent(id)+'">Open in Orbit Lab</a></div>';
 profile.innerHTML='<div class="catalog-profile-top"><div class="introduction"><h3 id="catalog-profile-name">'+esc(name)+'</h3>'+chips+'<p>'+esc(p?.summary||'This is a basic catalog record. A mission description, credited image, and verified subsystem profile are not included for this spacecraft.')+'</p>'+((p?.launch)?'<p class="cat-profile-meta">Launched '+esc(p.launch)+' · '+esc(p.owner)+'</p>':'')+links+'</div>'+media+'</div>'+
 (m?'<div class="details system-inspector"><h3>Spacecraft systems</h3><p class="system-caveat">Schematic 3D model, not engineering CAD. Part placement is approximate. Lines show functional relationships, not wire routes or telemetry.</p><div class="viewer-layout"><div class="viewer-col"><div id="catalog-viewer"></div><div class="model-controls" aria-label="3D viewer controls"><button type="button" data-camera="zoomOut" aria-label="Zoom out">−</button><button type="button" data-camera="zoomIn" aria-label="Zoom in">+</button><button type="button" data-camera="reset">Reset view</button></div><label class="connections-toggle"><input id="catalog-connections" type="checkbox" checked> Show subsystem connections</label></div><div class="system-col"><p class="system-picker-title">Select a subsystem</p><div id="catalog-parts" class="part-pills"></div><div id="catalog-part-details" class="part-details" aria-live="polite"></div></div></div></div>':'<div class="details"><h3>Subsystem model not available</h3><p>No verified geometry or subsystem map is included in this preview for this record.</p></div>')+
 '<details class="catalog-profile-sources"><summary>Sources &amp; credits</summary><ul>'+sources.map(([l,u])=>'<li><a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(l)+'</a></li>').join('')+'</ul></details>';
 const img=profile.querySelector('img');
 if(img)img.addEventListener('error',()=>{img.remove();profile.querySelector('.media').classList.add('placeholder');profile.querySelector('.media').prepend(document.createTextNode('Spacecraft image unavailable.'));},{once:true});
 if(m)mountModel(id,m);
 if(focus)focusProfile();
}
function focusProfile(){
 const h=$id('catalog-profile-name');if(!h)return;h.tabIndex=-1;h.focus({preventScroll:true});h.scrollIntoView({block:'nearest'});
}
function mountModel(id,m){
 const parts=m.parts||[], rows=m.connections||[];
 const but=$id('catalog-parts'), txt=$id('catalog-part-details');
 const label=k=>parts.find(p=>p.id===k)?.label||k;
 const choose=(key,notify=true)=>{
  const part=parts.find(x=>x.id===(typeof key==='string'?key:key?.id));if(!part)return;
  const rel=rows.filter(x=>x.from===part.id||x.to===part.id);
  for(const b of but.querySelectorAll('[data-part]'))b.setAttribute('aria-pressed',String(b.dataset.part===part.id));
  txt.innerHTML='<h4>'+esc(part.label)+'</h4><p class="part-location"><strong>Location:</strong> '+esc(part.location||'Approximate feature in the schematic')+'</p><p>'+esc(part.description||'')+'</p>'+(rel.length?'<h5>Functional connections</h5><ul>'+rel.map(x=>'<li><b>'+esc(label(x.from))+' → '+esc(label(x.to))+'</b> <span>'+esc(x.label)+'</span></li>').join('')+'</ul>':'')+(part.source||m.source?'<p><a href="'+esc(part.source||m.source)+'" target="_blank" rel="noopener">'+esc(m.sourceLabel||'Subsystem reference')+'</a></p>':'');
  if(notify)controller?.select?.(part.id);
 };
 but.innerHTML=parts.map(p=>'<button type="button" data-part="'+esc(p.id)+'" aria-pressed="false">'+esc(p.label)+'</button>').join('');
 but.addEventListener('click',e=>{const b=e.target.closest('[data-part]');if(b)choose(b.dataset.part);});
 try{
  controller=window.SpacecraftViewer.mount($id('catalog-viewer'),window.SpacecraftViewer.models[id]?id:modelKey[id],{onSelect:key=>choose(key,false)});
 }catch(e){$id('catalog-viewer').textContent='The 3D canvas could not start. The subsystem references are still available.';}
 profile.querySelectorAll('[data-camera]').forEach(b=>b.addEventListener('click',()=>controller?.[b.dataset.camera]?.()));
 const conn=$id('catalog-connections');conn.addEventListener('change',()=>controller?.setConnections?.(conn.checked));
 controller?.setConnections?.(true);
 if(parts.length)choose(parts[0].id);
}
function activateId(id,focus=false){
 const row=data.find(x=>x[0]===id);
 if(!row){
  input.value=id;selected='';lastProfile='';measureFilters();return;
 }
 if(!currentMatch(row)){input.value=id;filterIds.forEach(k=>$id(k).value='');$id('model-only').checked=false;}
 selected=id;measureFilters();
 if(focus)focusProfile();
}
function onRoute(){
 const [path,p]=readHash();
 if(path==='space'){syncOrbit(p.get('norad')||'');return;}
 if(path!=='satellite-catalog'||!ready)return;
 const raw=p.get('id')||'';
 if(validId(raw)){activateId(String(Number(raw)),focusOnRoute);}
 else {renderResults();renderSelected();}
 focusOnRoute=false;
}
form.addEventListener('submit',e=>{
 e.preventDefault();
 const raw=input.value.trim();const id=validId(raw)?String(Number(raw)):'';
 if(id&&data.some(x=>x[0]===id)){filterIds.forEach(k=>$id(k).value='');$id('model-only').checked=false;focusOnRoute=true;if(location.hash===href(id)){activateId(id,true);focusOnRoute=false;}else location.hash=href(id);return;}
 measureFilters({choose:true});
 if(matches.length===1){const key=matches[0][0];focusOnRoute=true;if(location.hash===href(key)){focusProfile();focusOnRoute=false;}else location.hash=href(key);}
});
results.addEventListener('click',e=>{const hit=e.target.closest('a[data-id]');if(hit&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){focusOnRoute=true;if(location.hash===href(hit.dataset.id)){activateId(hit.dataset.id,true);focusOnRoute=false;}}});
for(const k of [...filterIds,'catalog-sort','model-only'])$id(k).addEventListener('change',()=>measureFilters());
input.addEventListener('input',()=>{if(!input.value.trim())measureFilters();});
$id('catalog-prev').addEventListener('click',()=>{page--;renderResults();});
$id('catalog-next').addEventListener('click',()=>{page++;renderResults();});
$id('catalog-reset').addEventListener('click',()=>{form.reset();selected='49260';measureFilters();history.replaceState(null,'','#satellite-catalog');input.focus();});
$id('catalog-csv').addEventListener('click',()=>{
 const cell=x=>{const s=String(x);return '"'+(/^[=+\-@\t\r]/.test(s)?"'":"")+s.replaceAll('"','""')+'"';};
 const csv=[['NORAD ID','Satellite name','Catalog owner','Derived orbit regime','Mission type','Interactive model','Catalog snapshot','Catalog attribution','Catalog license'],...matches.map(r=>[r[0],r[NAME],r[OWNER],r[ORBIT],r[MISSION],modelOf(r[0])?'Yes':'No',catalogSnapshot,catalogSnapshot?'Adapted from Jonathan McDowell, General Catalog of Artificial Space Objects (GCAT), '+sourceHref:'',catalogSnapshot?dataLicense:''])].map(r=>r.map(cell).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='bgecko-satellite-catalog-results.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
});
window.addEventListener('hashchange',onRoute);
function init(result){
 data=result?.records?.length?result.records:fallback;
 const keep=new Set(data.map(x=>x[0]));for(const x of fallback)if(!keep.has(x[0]))data.push(x);
 const src=typeof result?.source==='string'&&result.source.startsWith('https://planet4589.org/space/gcat/')?result.source:sourceHref;
 catalogSnapshot=result?.asOf||'';
 const date=result?.asOf?' · Snapshot '+esc(result.asOf.replace('T',' ').replace('Z',' UTC')):'';
 $id('catalog-provenance').innerHTML=data.length.toLocaleString()+' public civilian spacecraft'+date+' · <a href="'+esc(src)+'" target="_blank" rel="noopener">Jonathan McDowell / GCAT</a> · <a href="'+dataLicense+'" target="_blank" rel="noopener">CC BY 4.0</a>'+(result?'':' · Full snapshot unavailable; showing featured records.');
 const notes=result?.notes;
 const method=typeof notes==='string'?[notes]:Array.isArray(notes)?notes:[];

 $id('catalog-notes').innerHTML='<p>Country / catalog owner is the catalog’s ownership field. It need not be the launch country. Mission type is shown only when supported; unknowns are not inferred from orbit. Orbit regimes are derived from catalog data, not current telemetry.</p>'+method.map(x=>'<p>'+esc(x)+'</p>').join('')+'<p><a href="'+sourceHref+'" target="_blank" rel="noopener">GCAT source, documentation, and citation</a></p><p>Mission classifications: <a href="https://science.nasa.gov/mission/hubble/" target="_blank" rel="noopener">NASA</a>, <a href="https://www.nesdis.noaa.gov/our-satellites/currently-flying/geostationary-satellites" target="_blank" rel="noopener">NOAA</a>, <a href="https://www.esa.int/about-us/directorates/earth-observation-programmes/copernicus/" target="_blank" rel="noopener">ESA</a>, <a href="https://www.eumetsat.int/our-satellites/metop-series" target="_blank" rel="noopener">EUMETSAT</a>, <a href="https://www.jma.go.jp/jma/jma-eng/satellite/himawari89.html" target="_blank" rel="noopener">JMA</a>, <a href="https://www.eutelsat.com/satellite-network/oneweb-leo-constellation" target="_blank" rel="noopener">Eutelsat</a>, and <a href="https://www.ses.com/network-and-technology/meo" target="_blank" rel="noopener">SES</a>.</p>';
 ready=true;renderFilters();measureFilters();onRoute();
}
fetch('catalog/catalog-index.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(init).catch(()=>init(null));
onRoute();
