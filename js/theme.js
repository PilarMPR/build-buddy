// Parchment, or dark by candlelight. A plain script in the head, so the right colours are there before the first paint.
(() => {
  const KEY = 'build-buddy-theme';
  let choice = 'light';
  try {
    if (localStorage.getItem(KEY) === 'dark') choice = 'dark';
  } catch {}
  const apply = () => {
    document.documentElement.dataset.theme = choice;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', choice === 'dark' ? '#0f0706' : '#e4d3ae');
    window.dispatchEvent(new Event('themechange'));
  };
  window.theme = {
    get: () => choice,
    set(t) {
      choice = t === 'dark' ? 'dark' : 'light';
      try {
        localStorage.setItem(KEY, choice);
      } catch {}
      apply();
    },
  };
  apply();
})();
