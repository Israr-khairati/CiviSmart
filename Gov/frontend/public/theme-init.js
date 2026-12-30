// Runs before first paint so a saved dark theme never flashes light.
(function () {
  var theme = null;
  try {
    theme = window.localStorage.getItem('civismart-theme');
  } catch (e) {
    // Storage can be blocked; fall through to the system preference
  }
  if (theme !== 'dark' && theme !== 'light') {
    theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.setAttribute('data-theme', theme);
})();
