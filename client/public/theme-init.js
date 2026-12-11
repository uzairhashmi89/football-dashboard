(function () {
  try {
    var saved = localStorage.getItem('fd.theme');
    var mode = saved === 'light' || saved === 'dark' ? saved : 'system';
    var dark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
})();
