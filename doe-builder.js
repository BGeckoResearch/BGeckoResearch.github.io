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
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {fractionalInfo, aliases, word, popcount, designRows, levelsFor};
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
  const html = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const n = (tag, value) => { const node=document.createElement(tag); if(value!==undefined) node.textContent=value; return node; };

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
    if (e.target.dataset.factor) saved.set(e.target.dataset.factor,e.target.value);
  });
  factorsInput.addEventListener('change',showFields);
  el('doe-settings').addEventListener('toggle', () => { if (el('doe-settings').open) showFields(); });
  showFields();

  window.loadDOEExample = () => {
    factorsInput.value='Temperature, Pressure, Speed, Feed, Dwell';
    levelsInput.value='2,2,2,2,2';
    el('doe-type').value='frac-1-2';
    saved.clear();
    for (const [name, value] of Object.entries({
      Temperature:'20 °C, 40 °C', Pressure:'1 bar, 2 bar', Speed:'100 rpm, 200 rpm',
      Feed:'2 mm/s, 4 mm/s', Dwell:'5 s, 10 s'
    })) saved.set(name,value);
    showFields();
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
  // Called by the existing form submit handler.
  window.buildDOE = () => {
    results.replaceChildren();
    meta.textContent='';
    try {
      const factors=names();
      if (factors.length>24 || factors.some(name=>!name || name.length>60) || new Set(factors).size!==factors.length) {
        throw new Error('Enter 1 to 24 distinct factor names, with no blanks and at most 60 characters per name.');
      }
      const text=levelsInput.value.trim();
      const counts=text ? text.split(',').map(s=>/^\d+$/.test(s.trim()) ? Number(s) : NaN) : factors.map(()=>2);
      if (counts.length!==factors.length || counts.some(v=>!Number.isSafeInteger(v) || v<2)) {
        throw new Error('Enter one integer level count of at least 2 per factor, or leave the field blank for two levels each.');
      }
      const p=fractionP[el('doe-type').value];
      if (p && factors.length<minFactors[p]) throw new Error('This fraction requires at least '+minFactors[p]+' factors.');
      if (p && counts.some(v=>v!==2)) throw new Error('Fractional designs require exactly two levels per factor.');
      const size = p ? 2**(factors.length-p) : counts.reduce((a,b)=>a*b,1);
      if (size>4096) throw new Error('This browser tool supports at most 4,096 runs.');
      const info = p ? fractionalInfo(factors.length,p) : null;
      const actual = factors.flatMap((name,i) => {
        const raw = saved.get(name)?.trim();
        if (!raw) return [];
        const values=raw.split(',').map(x=>x.trim());
        if (values.length!==counts[i] || values.some(v=>!v || v.length>120) || new Set(values).size!==values.length) {
          el('doe-settings').open=true;
          throw new Error(name+': enter '+counts[i]+' distinct settings in level order (max 120 characters each).');
        }
        return [{i, values}];
      });
      const rows = designRows(counts,info);
      if (el('doe-rand').checked) for (let i=rows.length-1; i>0; i--) {
        const j=Math.floor(Math.random()*(i+1)); [rows[i],rows[j]]=[rows[j],rows[i]];
      }
      meta.textContent=info ? rows.length+' runs of '+(2**factors.length)+' (Fraction 1/'+(2**p)+', Resolution '+info.resolution+').' : rows.length+' runs (Full Factorial).';
      const wrap=n('div'); wrap.className='doe-matrix'; wrap.tabIndex=0;
      wrap.setAttribute('role','region'); wrap.setAttribute('aria-label','Run matrix');
      const headers=['Run',...factors.map(f=>f+' (coded)'),...actual.map(a=>factors[a.i]+' (actual)')];
      wrap.innerHTML='<table><thead><tr>'+headers.map(h=>'<th scope="col">'+html(h)+'</th>').join('')+'</tr></thead><tbody>'+
        rows.map((row,i)=>'<tr><td>'+(i+1)+'</td>'+row.map((level,j)=>'<td>'+(counts[j]===2 ? 2*level-1 : level)+'</td>').join('')+
          actual.map(a=>'<td>'+html(a.values[row[a.i]])+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
      if (info) results.append(aliasBox(info,factors));
      results.append(wrap);
    } catch (err) { meta.textContent=err.message; }
  };
})();
