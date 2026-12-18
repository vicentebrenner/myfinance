// Aplica o tema antes da primeira pintura, para não piscar a tela clara no tema escuro.
(function () {
  try {
    if (localStorage.getItem('myfinance.theme') === 'dark')
      document.documentElement.classList.add('dark');
  } catch {
    // localStorage bloqueado: fica no tema claro.
  }
})();
