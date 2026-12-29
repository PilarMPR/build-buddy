// Light or dark. A plain script in the head, so the right colours are there before the first paint.
(() => {
  const KEY = 'build-buddy-theme';
  const light = matchMedia('(prefers-color-scheme: light)');
  const saved = () => {
    try {
      return localStorage.getItem(KEY) || 'auto';
    } catch {
      return 'auto';
    }
  };
  let choice = saved();
  const apply = () => {
    const theme = choice === 'light' || choice === 'dark' ? choice : light.matches ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#ffffff' : '#0b1722');
    dispatchEvent(new Event('themechange'));
  };
  light.addEventListener('change', apply);
  window.theme = {
    get: () => choice,
    set(t) {
      choice = t;
      try {
        t === 'auto' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, t);
      } catch {}
      apply();
    },
  };
  apply();
})();
