// Idioma e tema do usuário: ficam em cookies (lidos pelo servidor) e a página é recarregada
(function () {
  function salvar(nome, valor) {
    document.cookie = nome + '=' + encodeURIComponent(valor) + '; path=/; max-age=31536000; samesite=lax';
    window.location.reload();
  }

  // Pequena animação antes de recarregar, para o clique parecer resposta imediata
  function comAnimacao(elemento, acao) {
    elemento.classList.add('pet-girar');
    setTimeout(acao, 320);
  }

  document.addEventListener('click', function (evento) {
    var idioma = evento.target.closest('[data-pref-idioma]');
    if (idioma) {
      comAnimacao(idioma, function () { salvar('pethouse_idioma', idioma.dataset.prefIdioma); });
      return;
    }

    var tema = evento.target.closest('[data-pref-tema]');
    if (tema) {
      var escuro = document.documentElement.getAttribute('data-bs-theme') !== 'dark';
      comAnimacao(tema, function () { salvar('pethouse_tema', escuro ? 'escuro' : 'claro'); });
    }
  });
})();
