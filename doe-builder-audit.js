// Regular two-level designs and exact aliasing over GF(2).
(() => {
  const fractionP = {'frac-1-2': 1, 'frac-1-4': 2, 'frac-1-8': 3};
  const letters = 'ABCDEFGHJKLMNOPQRSTUVWXY';
  const minFactors = {1: 3, 2: 5, 3: 6};
  const roman = n => 'X'.repeat(Math.floor(n/10)) + ['', 'I','II','III','IV','V','VI','VII','VIII','IX'][n%10];
  const popcount = n => { let w = 0; for (; n; n &= n-1) w++; return w; };
  const word = mask => mask ? [...letters].filter((_,i) => mask & (1<<i)).join('') : 'I';
  const namesToMask = names => [...names].reduce((mask, c) => mask | (1<<letters.indexOf(c)), 0);

  // Unblocked principal fractions. Small designs follow the published Minitab table;
  // larger entries, where needed, use generators from the FrF2 design catalogue.
  const published = {
    2: {5:'AB AC', 6:'ABC BCD', 7:'ABCD ABDE', 8:'ABCD ABEF', 9:'ACDFG BCEFG'},
    3: {6:'AB AC BC', 7:'ABC BCD ACD', 8:'ABC ABD BCDE', 9:'ABCD ACEF CDEF', 10:'ABCG BCDE ACDF'}
  };
  const catalogue = {
    // Yates interaction numbers from FrF2 v2.3-5, ordered by word-length pattern.
    2: {10:[63,199], 11:[127,399], 12:[127,911], 13:[255,1807], 14:[511,3615]},
    3: {11:[127,143,179], 12:[127,399,179], 13:[127,911,435], 14:[127,911,1459], 15:[255,1807,2867]}
  };
  function fractionalInfo(k, p) {
    if (!Number.isInteger(k) || !minFactors[p] || k < minFactors[p] || k-p>12) {
      throw new Error('Choose a supported number of factors for this fraction (up to 4,096 runs).');
    }
    const base = k-p;
    const standard = published[p]?.[k];
    const masks = p===1 ? [(1<<base)-1] : standard ? standard.split(' ').map(namesToMask) : catalogue[p]?.[k];
    if (!masks) throw new Error('No published design is available for this factor count.');
    const generators = masks.map((parents, i) => ({parents, factor: base+i}));
    let defining = [0];
    for (const g of generators) {
      const w = g.parents | (1<<g.factor);
      defining = defining.concat(defining.map(x => x^w));
    }
    const compare = (a,b) => popcount(a)-popcount(b) || word(a).localeCompare(word(b));
    defining.sort(compare);
    return {p, base, generators, defining, resolution: roman(popcount(defining[1])),
      source: p===1 ? 'standard' : standard ? 'minitab' : 'frf2'};
  }
  function aliases(effect, info) {
    return info.defining.map(w => w^effect).sort((a,b) => popcount(a)-popcount(b) || word(a).localeCompare(word(b)));
  }
  function levelsFor(counts, row) {
    const out = Array(counts.length);
    for (let i=counts.length-1; i>=0; i--) {
      out[i] = row % counts[i];
      row = Math.floor(row/counts[i]);
    }
    return out;
  }
  function designRows(counts, info) {
    const baseCounts = info ? counts.slice(0, info.base) : counts;
    const size = baseCounts.reduce((a,b) => a*b, 1);
    return Array.from({length:size}, (_, row) => {
      const idx = levelsFor(baseCounts, row);
      if (!info) return idx;
      for (const g of info.generators) {
        const val = idx.reduce((product, level, j) => (g.parents&(1<<j)) ? product*(2*level-1) : product, 1);
        idx.push((val+1)/2);
      }
      return idx;
    });
  }
  // Mulberry32 with an explicit unsigned 32-bit seed; keep this algorithm stable for replay.
  function shuffleRows(rows, seed) {
    let state = seed >>> 0;
    for (let i=rows.length-1; i>0; i--) {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), state | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      const j = Math.floor(((t ^ (t >>> 14)) >>> 0) / 4294967296 * (i+1));
      [rows[i],rows[j]] = [rows[j],rows[i]];
    }
    return rows;
  }

  function validatePlan(plan) {
    if (!plan || typeof plan!=='object' || Array.isArray(plan)) throw new Error('Invalid experiment data.');
    const {factors, counts, type, seed, shuffle, actual} = plan;
    if (!Array.isArray(factors) || factors.length<1 || factors.length>24 ||
        factors.some(name=>typeof name!=='string' || !name || name!==name.trim() || /[,\r\n]/.test(name) || name.length>60) ||
        new Set(factors).size!==factors.length) {
      throw new Error('Enter 1 to 24 distinct factor names, with no blanks and at most 60 characters per name.');
    }
    if (!Array.isArray(counts) || counts.length!==factors.length || counts.some(v=>!Number.isSafeInteger(v) || v<2)) {
      throw new Error('Enter one integer level count of at least 2 per factor, or leave the field blank for two levels each.');
    }
    if (type!=='full' && !Object.hasOwn(fractionP,type)) throw new Error('Select a supported design type.');
    if (!Number.isInteger(seed) || seed<0 || seed>4294967295 || typeof shuffle!=='boolean') {
      throw new Error('Enter a whole-number shuffle seed from 0 to 4,294,967,295.');
    }
    const p=fractionP[type];
    if (p && factors.length<minFactors[p]) throw new Error('This fraction requires at least '+minFactors[p]+' factors.');
    if (p && counts.some(v=>v!==2)) throw new Error('Fractional designs require exactly two levels per factor.');
    const size=p ? 2**(factors.length-p) : counts.reduce((a,b)=>a*b,1);
    if (size>4096) throw new Error('This browser tool supports at most 4,096 runs.');
    if (!Array.isArray(actual) || actual.length!==factors.length) throw new Error('Invalid actual settings.');
    actual.forEach((values,i)=>{
      if (values===null) return;
      if (!Array.isArray(values) || values.length!==counts[i] ||
          values.some(v=>typeof v!=='string' || !v || v!==v.trim() || v.length>120 || /[,\r\n]/.test(v)) ||
          values.join(', ').length>8192 || new Set(values).size!==values.length) {
        throw new Error(factors[i]+': enter '+counts[i]+' distinct settings in level order (max 120 characters each).');
      }
    });
    return p ? fractionalInfo(factors.length,p) : null;
  }

  function matrixFor(plan, info=validatePlan(plan)) {
    const rows=designRows(plan.counts,info);
    return plan.shuffle ? shuffleRows(rows,plan.seed) : rows;
  }
  // Map level indices symmetrically to [-1, 1]; trim floating-point display noise.
  function codedLevel(level, count) {
    return Number(((2*level-(count-1))/(count-1)).toPrecision(12));
  }

  // Quoted text cells use spreadsheet-safe escaping for possible formulas.
  function csvCell(v,text=false) {
    const s=String(v);
    const safe=text && /^[\s\uFEFF]*[=+@-]/.test(s) ? "'"+s : s;
    return '"'+safe.replaceAll('"','""')+'"';
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {fractionalInfo, aliases, word, popcount, designRows, levelsFor,
      shuffleRows, validatePlan, matrixFor, codedLevel, csvCell};
  }
  if (typeof document === 'undefined') return;
  const el = id => document.getElementById(id);
  const factorsInput = el('doe-factors');
  const levelsInput = el('doe-levels');
  const form = el('doe-config');
  const fields = el('doe-setting-fields');
  const results = el('doe-results');
  const meta = el('doe-meta');
  const names = () => factorsInput.value.split(',').map(x => x.trim());
  const saved = new Map();
  const settingOrigin = new Map();
  const html = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const n = (tag, value) => { const node=document.createElement(tag); if(value!==undefined) node.textContent=value; return node; };
  if (!form) return;
  const shuffle = el('doe-rand');
  const seedInput = n('input');
  seedInput.id='doe-seed';
  seedInput.type='number';
  seedInput.inputMode='numeric';
  seedInput.min='0';
  seedInput.max='4294967295';
  seedInput.step='1';
  seedInput.value='2026';
  seedInput.required=true;
  const seedLabel=n('label','Shuffle seed');
  seedLabel.title='The same seed and settings reproduce the same randomized run order.';
  seedLabel.append(seedInput);
  shuffle.closest('label').after(seedLabel);
  const updateSeed=()=>{ seedInput.disabled=!shuffle.checked; };
  const designKey=()=>JSON.stringify([
    names(), levelsInput.value.trim() ? levelsInput.value.split(',').map(v=>v.trim()) : names().map(()=> '2'),
    el('doe-type').value, shuffle.checked, shuffle.checked ? seedInput.value : null
  ]);
  const notice=n('div');
  notice.className='doe-carryover';
  notice.hidden=true;
  const noticeText=n('span');
  noticeText.setAttribute('role','status');
  const clear=n('button','Clear all settings');
  clear.type='button';
  notice.append(noticeText,clear);
  el('doe-settings').before(notice);
  function updateNotice() {
    const key=designKey();
    const carried=[...new Set(names())].filter(name=>saved.get(name)?.trim() && settingOrigin.get(name)!==key);
    notice.hidden=!carried.length;
    noticeText.textContent=carried.length ? 'Actual settings carried over for: '+carried.join(', ')+'. Review them before generating.' : '';
  }
  clear.addEventListener('click',()=>{
    saved.clear();
    settingOrigin.clear();
    el('doe-settings').open=true;
    showFields();
    updateNotice();
    el('doe-settings').querySelector('summary').focus();
  });
  shuffle.addEventListener('change',()=>{ updateSeed(); updateNotice(); });
  [factorsInput, levelsInput, seedInput].forEach(input=>input.addEventListener('input',updateNotice));
  el('doe-type').addEventListener('change',updateNotice);
  updateSeed();
  let lastRun=null;
  let stopScrollWatch=()=>{};

  function showFields() {
    const fs = names().filter(Boolean);
    if (fs.length>24 || fs.some(name => name.length>60)) { fields.replaceChildren(); return; }
    fields.replaceChildren(...[...new Set(fs)].map((name,i) => {
      const label = n('label', name);
      const input = n('input');
      input.type='text';
      input.id='doe-actual-'+i;
      input.dataset.factor=name;
      input.placeholder='Example: 20 °C, 40 °C';
      input.setAttribute('aria-describedby','doe-settings-help');
      input.maxLength=8192;
      input.value=saved.get(name) || '';
      label.append(input);
      return label;
    }));
  }
  fields.addEventListener('input', e => {
    const factor=e.target.dataset.factor;
    if (!factor) return;
    saved.set(factor,e.target.value);
    settingOrigin.set(factor,designKey());
    updateNotice();
  });
  factorsInput.addEventListener('change',showFields);
  el('doe-settings').addEventListener('toggle', () => { if (el('doe-settings').open) showFields(); });
  showFields();

  window.loadDOEExample = () => {
    markStale();
    factorsInput.value='Temperature, Pressure, Speed, Feed, Dwell';
    levelsInput.value='2,2,2,2,2';
    el('doe-type').value='frac-1-2';
    seedInput.value='2026';
    saved.clear();
    settingOrigin.clear();
    for (const [name, value] of Object.entries({
      Temperature:'20 °C, 40 °C', Pressure:'1 bar, 2 bar', Speed:'100 rpm, 200 rpm',
      Feed:'2 mm/s, 4 mm/s', Dwell:'5 s, 10 s'
    })) {
      saved.set(name,value);
      settingOrigin.set(name,designKey());
    }
    showFields();
    updateNotice();
    el('doe-settings').open=true;
  };

  function aliasBox(info, factors) {
    const box = n('div');
    box.className='alias-box';
    const key = factors.map((f,i) => f===letters[i] ? '' : letters[i]+' = '+f).filter(Boolean);
    box.append(n('p','Generators: '+info.generators.map(g => letters[g.factor]+' = '+word(g.parents)).join('; ')));
    box.append(n('p','Defining relation: '+info.defining.map(word).join(' = ')));
    if (key.length) box.append(n('p','Factor key: '+key.join('; ')));
    const note = n('p','Effects in each chain share the same design column. These chains include higher-order aliases of the listed main effects and two-factor interactions.');
    box.append(note);
    const seen = new Set();
    const addSection = (title, effects, open) => {
      const details = n('details'); details.open=open;
      const chains = [];
      for (const effect of effects) {
        const chain=aliases(effect,info);
        if (seen.has(chain[0])) continue;
        seen.add(chain[0]); chains.push(chain.map(word).join(' = '));
      }
      details.append(n('summary',title+' ('+chains.length+' chains)'));
      const wrap=n('div'); wrap.className='alias-order';
      const ul=n('ul'); ul.append(...chains.map(chain => n('li',chain)));
      wrap.append(ul); details.append(wrap); box.append(details);
    };
    const main=factors.map((_,i)=>1<<i);
    const two=main.flatMap((a,i)=>main.slice(i+1).map(b=>a|b));
    addSection('Main effect aliases',main,true);
    addSection('Remaining two-factor interaction aliases',two,false);
    const source = n('p','Design reference: ');
    const link = n('a',info.source==='frf2' ? 'FrF2 published design catalogue' : 'Published two-level design table');
    link.href = info.source==='frf2' ? 'https://search.r-project.org/CRAN/refmans/FrF2/html/CatalogueAccessors.html' :
      info.source==='standard' ? 'https://www.itl.nist.gov/div898/handbook/pri/section3/pri3347.htm' :
      'https://support.minitab.com/en-us/minitab/help-and-how-to/statistical-modeling/doe/supporting-topics/factorial-and-screening-designs/design-generators-for-2-level-designs/';
    source.append(link); box.append(source);
    return box;
  }
  function readPlan() {
    const factors=names();
    const text=levelsInput.value.trim();
    const counts=text ? text.split(',').map(s=>/^\d+$/.test(s.trim()) ? Number(s) : NaN) : factors.map(()=>2);
    const number=seedInput.value.trim();
    const seed=/^\d+$/.test(number) ? Number(number) : (shuffle.checked ? NaN : 2026);
    const actual=factors.map(f=>{
      const raw=saved.get(f)?.trim();
      return raw ? raw.split(',').map(x=>x.trim()) : null;
    });
    return {factors,counts,type:el('doe-type').value,seed,shuffle:shuffle.checked,actual};
  }

  function saveMatrix(headers,body,plan) {
    const prov=window.GardenProvenance?.meta('experiments');
    const version=prov?.toolVersion || '1.1.0';
    const cite=prov?.citationUrl || 'https://bgeckoresearch.github.io/garden-v1.1.0.html#experiments';
    const extra=['tool_version','tool_url','shuffle_seed'];
    const lines=[
      [...headers,...extra].map(v=>csvCell(v,true)).join(','),
      ...body.map((row)=>[
        ...row.map(v=>csvCell(v,typeof v==='string')),
        csvCell(version,true),
        csvCell(cite,true),
        csvCell(plan.shuffle?plan.seed:'')
      ].join(','))
    ];
    const url=URL.createObjectURL(new Blob([lines.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}));
    const link=n('a');
    link.href=url;
    link.download='bgecko-experiment-design-v'+version+'.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }

  function watchScroll(frame, wrap, hint) {
    const sync=()=>{
      const remaining=wrap.scrollWidth-wrap.clientWidth;
      hint.hidden=remaining<=1;
      frame.classList.toggle('has-more-columns', remaining-wrap.scrollLeft>1);
    };
    wrap.addEventListener('scroll',sync,{passive:true});
    window.addEventListener('resize',sync);
    const observer=typeof ResizeObserver==='function' ? new ResizeObserver(sync) : null;
    observer?.observe(wrap);
    observer?.observe(wrap.querySelector('table'));
    sync();
    return ()=>{
      observer?.disconnect();
      window.removeEventListener('resize',sync);
      wrap.removeEventListener('scroll',sync);
    };
  }

  function renderPlan(plan,info) {
    stopScrollWatch();
    const {factors,counts,seed,shuffle,actual}=plan;
    const rows=matrixFor(plan,info);
    const actualColumns=factors.map((_,i)=>i).filter(i=>actual[i]!==null);
    const headers=['Run',...factors.map(f=>f+' (coded)'),...actualColumns.map(i=>factors[i]+' (actual)')];
    const body=rows.map((row,i)=>[i+1,...row.map((level,j)=>codedLevel(level,counts[j])),
      ...actualColumns.map(j=>actual[j][row[j]])]);
    meta.textContent=(info
      ? rows.length+' runs of '+(2**factors.length)+' (Fraction 1/'+(2**info.p)+', Resolution '+info.resolution+').'
      : rows.length+' runs (Full Factorial).') + (shuffle ? ' Randomized with seed '+seed+'.' : ' Standard run order.');
    const wrap=n('div'); wrap.className='doe-matrix'; wrap.tabIndex=0;
    wrap.setAttribute('role','region'); wrap.setAttribute('aria-label','Run matrix');
    wrap.innerHTML='<table><thead><tr>'+headers.map(h=>'<th scope="col">'+html(h)+'</th>').join('')+'</tr></thead><tbody>'+
      body.map(row=>'<tr>'+row.map(v=>'<td>'+html(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
    const download=n('button','Export run matrix CSV');
    download.type='button';
    download.addEventListener('click',()=>saveMatrix(headers,body,plan));
    results.replaceChildren(download);
    if (info) results.append(aliasBox(info,factors));
    const method=n('p','Coding method: Levels are evenly spaced from −1 to 1. Two levels use −1 and 1; three levels use −1, 0, and 1.');
    method.className='doe-coding-method';
    const hint=n('p','Scroll for more columns →');
    hint.id='doe-scroll-hint';
    hint.hidden=true;
    const frame=n('div');
    frame.className='doe-scroll-frame';
    frame.append(wrap);
    results.append(method,hint,frame);
    stopScrollWatch=watchScroll(frame,wrap,hint);
    lastRun=structuredClone(plan);
  }

  function markStale(){
    if(!lastRun)return;
    lastRun=null;
    stopScrollWatch();
    results.replaceChildren();
    meta.textContent='Settings changed. Generate again to see the run matrix.';
  }
  el('doe-config').addEventListener('input',markStale);
  el('doe-config').addEventListener('change',markStale);
  clear.addEventListener('click',markStale);

  // Called by the existing form submit handler.
  window.buildDOE = () => {
    stopScrollWatch();
    results.replaceChildren();
    meta.textContent='';
    lastRun=null;
    try {
      const plan=readPlan();
      renderPlan(plan,validatePlan(plan));
    } catch (err) { meta.textContent=err.message; }
  };

  window.GardenRunAdapters ||= {};
  window.GardenRunAdapters.experiments = {
    capture:()=>lastRun ? structuredClone(lastRun) : null,
    captureMatrix:()=>lastRun ? {...structuredClone(lastRun),rows:matrixFor(lastRun)} : null,
    restore(plan){
      const info=validatePlan(plan);
      factorsInput.value=plan.factors.join(', ');
      levelsInput.value=plan.counts.join(',');
      el('doe-type').value=plan.type;
      shuffle.checked=plan.shuffle;
      seedInput.value=String(plan.seed);
      updateSeed();
      saved.clear();
      settingOrigin.clear();
      plan.actual.forEach((values,i)=>{
        if(values===null) return;
        saved.set(plan.factors[i],values.join(', '));
        settingOrigin.set(plan.factors[i],designKey());
      });
      updateNotice();
      el('doe-settings').open=plan.actual.some(v=>v!==null);
      showFields();
      renderPlan(plan,info);
      return true;
    }
  };
})();
