(() => {
  const guide = document.querySelector('#cs-guide');
  if (!guide) return;
  const button = guide.querySelector('summary');
  guide.addEventListener('keydown', event => {
    if (event.key === 'Escape' && guide.open) {
      event.preventDefault();
      event.stopPropagation();
      guide.open = false;
      button.focus();
    }
  });
  document.addEventListener('click', event => {
    if (guide.open && !guide.contains(event.target)) guide.open = false;
  });
  window.addEventListener('hashchange', () => { guide.open = false; });
})();
