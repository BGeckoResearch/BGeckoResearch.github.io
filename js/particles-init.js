// Retain the original particles.js library and configuration. Animate only on the Overview.
(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const layer = document.getElementById('particles-js');
  const home = document.getElementById('home');
  let started = false;
  let loading = false;
  let config;
  function stop() {
    if (!started) return;
    const instance = window.pJSDom?.find(item => item.pJS.canvas.el.parentNode === layer);
    if (instance) {
      const p = instance.pJS;
      window.cancelAnimationFrame(p.fn.drawAnimFrame);
      p.canvas.el.remove();
      window.pJSDom.splice(window.pJSDom.indexOf(instance), 1);
    }
    started = false;
  }
  async function update() {
    if (home.hidden || document.hidden) { stop(); return; }
    if (started || loading) return;
    loading = true;
    try {
      if (!config) {
        const response = await fetch('js/particles.json');
        if (!response.ok) throw new Error('Particle configuration unavailable');
        config = await response.json();
      }
      if (home.hidden || document.hidden) return;
      const options = JSON.parse(JSON.stringify(config));
      options.particles.number.value = 70;
      options.particles.move.speed = 1.65;
      options.particles.move.enable = true;
      // The legacy library adds a new window listener on every initialization if resize is enabled.
      options.interactivity.events.resize = false;
      options.interactivity.events.onhover.enable = false;
      options.interactivity.events.onclick.enable = false;
      window.particlesJS('particles-js', options);
      started = true;
      if (reduced.matches) {
        // The legacy library draws its first frame synchronously. Freeze that frame
        // instead of entering its non-animated initialization path.
        const p = window.pJSDom.at(-1)?.pJS;
        if (p) {
          window.cancelAnimationFrame(p.fn.drawAnimFrame);
          p.particles.move.enable = false;
        }
      }
    } catch (error) {
      console.warn('Using the static Garden backdrop:', error);
    } finally {
      loading = false;
    }
  }
  if (typeof window.particlesJS !== 'function') return;
  reduced.addEventListener('change', () => { stop(); update(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop(); else update();
  });
  window.addEventListener('garden:route', update);
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { stop(); update(); }, 180);
  });
  update();
})();
