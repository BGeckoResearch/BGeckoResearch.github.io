(() => {
  'use strict';
  const panels = new Map([...document.querySelectorAll('[data-panel]')].map(el => [el.dataset.panel, el]));
  const links = [...document.querySelectorAll('[data-route]')];
  let prev = '';
  let navigationInput = '';
  const markPointer = () => { navigationInput = 'pointer'; };
  window.addEventListener('pointerdown', markPointer, {capture: true, passive: true});
  window.addEventListener('touchstart', markPointer, {capture: true, passive: true});
  window.addEventListener('keydown', event => {
    if (!event.altKey && !event.ctrlKey && !event.metaKey &&
        !['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) navigationInput = 'keyboard';
  }, true);
  function render() {
    const hash = location.hash.slice(1).split('?',1)[0];
    const target = hash ? document.getElementById(hash) : null;
    const key = (panels.has(hash) && hash) || target?.closest('[data-panel]')?.dataset.panel || 'home';
    for (const [id, panel] of panels) panel.hidden = id !== key;
    for (const link of links) {
      if (link.dataset.route === key) {
        link.setAttribute('aria-current', 'location');
      } else link.removeAttribute('aria-current');
      link.classList.toggle('related-route', link.dataset.route==='utilities' && ['space','clocks','sequences','satellite-catalog'].includes(key));
    }
    if (prev && key !== prev && (!target || target === panels.get(key))) {
      const heading = panels.get(key).querySelector('h1, h2');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        if (navigationInput) heading.dataset.gardenRouteFocus = navigationInput;
        else delete heading.dataset.gardenRouteFocus;
        heading.addEventListener('blur', () => { delete heading.dataset.gardenRouteFocus; }, {once: true});
        heading.focus({preventScroll: true});
      }
      window.scrollTo(0, 0);
    } else if (target && target !== panels.get(key)) {
      requestAnimationFrame(() => target.scrollIntoView());
    }
    window.dispatchEvent(new CustomEvent('garden:route', {detail: key}));
    prev = key;
  }
  window.addEventListener('hashchange', render);
  render();

})();
