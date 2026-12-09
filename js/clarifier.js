(() => {
  'use strict';
  const core = window.GardenClarifier;
  if (!core) return;
  const get = id => document.getElementById('cq-' + id);
  const form = get('form');
  if (!form) return;
  const output = get('output');
  const inputs = Object.fromEntries(core.fields.map(k => [k, get(k)]));
  const setText = (id, value) => { get(id).textContent = value; };
  const modes = {supported:'Supported analysis', illustration:'Illustration only', 'no-fit':'No fit', clarify:'Choose the primary analysis'};
  let result = null;
  let stale = false;
  function markStale(state) {
    stale = state;
    output.classList.toggle('cq-old-output', state);
    for (const key of ['copy-question','copy-abstract']) get(key).disabled = state;
    get('question').readOnly = state;
    status('stale', state ? 'Inputs changed. The previous frame is shown below for reference. Frame again to update it.' : '');
    if (state) {
      get('next-link').hidden = true;
      get('options').hidden = true;
    }
  }
  function status(id, message) {
    setText(id, message);
    get(id).hidden = !message;
  }
  function list(id, rows) {
    get(id).replaceChildren(...rows.map(([label, value]) => {
      const item = document.createElement('div');
      const heading = document.createElement('dt');
      const detail = document.createElement('dd');
      heading.textContent = label;
      detail.textContent = value;
      item.append(heading, detail);
      return item;
    }));
  }
  function clearOutput() {
    result = null;
    markStale(false);
    output.hidden = true;
    get('manual-wrap').hidden = true;
    get('manual').value = '';
    setText('copy-status', '');
  }
  function frame() {
    clearOutput();
    result = core.analyze(Object.fromEntries(Object.entries(inputs).map(([k, el]) => [k, el.value])));
    if (!result) {
      status('form-status', 'Enter a rough research question, claim, or idea first.');
      inputs.idea.focus();
      return;
    }
    status('form-status', '');
    get('question').value = result.question;
    status('question-details', result.questionDetails);
    setText('fit', result.next.partial ? 'Partial fit' : modes[result.next.mode]);
    get('fit').dataset.fit = result.next.mode;
    setText('reason', result.next.reason);
    status('prep', result.next.prep);
    if (result.next.prep) {
      const label=document.createElement('strong');
      label.textContent='Next action: ';
      get('prep').prepend(label);
    }
    const alternatives = result.next.options || [];
    get('options').replaceChildren(...alternatives.map(option => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = option.href;
      link.textContent = option.name;
      item.append(link, document.createTextNode(': ' + option.reason));
      return item;
    }));
    get('options').hidden = !alternatives.length;
    const link = get('next-link');
    link.hidden = !result.next.href;
    if (result.next.href) {
      link.setAttribute('href', result.next.href);
      link.textContent = (result.next.mode === 'illustration' && !result.next.partial ? 'See illustration in ' : 'Open ') + result.next.name;
    } else {
      link.removeAttribute('href');
      link.textContent = '';
    }
    list('breakdown', result.breakdown);
    list('abstract', result.abstract);
    output.hidden = false;
    get('result-title').focus();
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    frame();
  });
  form.addEventListener('input', () => {
    if (result) {
      markStale(true);
      get('manual-wrap').hidden = true;
      setText('copy-status', '');
    } else status('form-status', '');
  });
  form.addEventListener('reset', () => {
    clearOutput();
    get('context').open = false;
    status('form-status', 'Draft cleared.');
  });
  async function copy(value, label) {
    if (!value) return;
    get('manual-wrap').hidden = true;
    try {
      await navigator.clipboard.writeText(value);
      setText('copy-status', label + ' copied.');
    } catch {
      get('manual-wrap').hidden = false;
      const field = get('manual');
      field.value = value;
      field.focus();
      field.select();
      setText('copy-status', 'Clipboard access was unavailable. Select and copy the text above.');
    }
  }
  get('question').addEventListener('input', () => {
    if (!result || stale) return;
    result.question = get('question').value.trim();
    result.abstract.find(row => row[0] === 'Research question')[1] = result.question || 'Add the research question.';
    get('copy-question').disabled = !result.question;
    list('abstract', result.abstract);
  });
  get('copy-question').addEventListener('click', () => copy(!stale && result?.question, 'Question'));
  get('copy-abstract').addEventListener('click', () => copy(!stale && result?.abstract.map(([k,v])=>k+': '+v).join('\n\n'), 'Abstract outline'));
  form.hidden = false;
})();
