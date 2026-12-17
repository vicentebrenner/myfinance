// Aplica o tema antes da primeira pintura, para não piscar a tela clara no tema escuro.
(function () {
  try {
    var pref = localStorage.getItem('myfinance.theme');
    var dark =
      pref === 'dark' ||
      (pref !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) document.documentElement.classList.add('dark');
  } catch {
    // localStorage bloqueado: fica no tema claro.
  }
})();
