(() => {
  'use strict';
  const panels = new Map([...document.querySelectorAll('[data-panel]')].map(el => [el.dataset.panel, el]));
  const links = [...document.querySelectorAll('[data-route]')];
  let prev = '';
  function render() {
    const hash = location.hash.slice(1).split('?',1)[0];
    const target = hash ? document.getElementById(hash) : null;
    const key = (panels.has(hash) && hash) || target?.closest('[data-panel]')?.dataset.panel || 'home';
    for (const [id, panel] of panels) panel.hidden = id !== key;
    for (const link of links) {
      if (link.dataset.route === key) {
        link.setAttribute('aria-current', 'location');
      } else link.removeAttribute('aria-current');
      link.classList.toggle('related-route', link.dataset.route==='utilities' && ['space','clocks'].includes(key));
    }
    if (prev && key !== prev && (!target || target === panels.get(key))) {
      const heading = panels.get(key).querySelector('h1, h2');
      heading?.setAttribute('tabindex', '-1');
      heading?.focus({preventScroll: true});
      window.scrollTo(0, 0);
    } else if (target && target !== panels.get(key)) {
      requestAnimationFrame(() => target.scrollIntoView());
    }
    window.dispatchEvent(new CustomEvent('garden:route', {detail: key}));
    prev = key;
  }
  window.addEventListener('hashchange', render);
  render();

  const launch = document.getElementById('load-dashboard');
  launch.hidden = false;
  launch.addEventListener('click', () => {
    const frame = document.createElement('iframe');
    frame.title = 'BGecko Orbit Lab';
    frame.src = document.getElementById('orbit-lab-link').href;
    frame.allowFullscreen = true;
    document.getElementById('space-frame-wrap').append(frame);
    launch.disabled = true;
    launch.textContent = 'Orbit Lab opened below';
  }, {once: true});
})();
