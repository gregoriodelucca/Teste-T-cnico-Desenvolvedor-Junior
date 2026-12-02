// Assistente flutuante: escolhe a resposta pelas palavras-chave de cada tema (sem IA externa)
(function () {
  const base = document.getElementById('assistenteBase');
  const botao = document.getElementById('assistenteAbrir');
  const painel = document.getElementById('assistentePainel');
  if (!base || !botao || !painel) return;

  const mensagens = document.getElementById('assistenteMensagens');
  const chips = document.getElementById('assistenteChips');
  const form = document.getElementById('assistenteForm');
  const entrada = document.getElementById('assistenteEntrada');
  const fechar = document.getElementById('assistenteFechar');
  const reduzirMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Remove acentos e deixa tudo em minúsculas, para comparar "saúde" com "saude"
  const normalizar = (texto) => String(texto).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const escapar = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const intencoes = [...base.querySelectorAll('[data-intencao]')].map((el) => ({
    id: el.dataset.id,
    palavras: el.dataset.palavras.split(',').map(normalizar).filter(Boolean),
    resposta: el.textContent.trim(),
  }));
  const respostaPadrao = base.querySelector('[data-padrao]').textContent.trim();
  const saudacao = intencoes.find((i) => i.id === 'oi').resposta;

  function responderTexto(pergunta) {
    const texto = normalizar(pergunta);
    const achada = intencoes.find((i) =>
      i.palavras.some((p) => new RegExp('\\b' + escapar(p)).test(texto)));
    return achada ? achada.resposta : respostaPadrao;
  }

  function adicionarMensagem(texto, quem) {
    const bolha = document.createElement('div');
    bolha.className = 'pet-msg pet-msg-' + quem;
    bolha.textContent = texto;
    mensagens.appendChild(bolha);
    mensagens.scrollTop = mensagens.scrollHeight;
  }

  // Mostra "digitando" por um instante antes da resposta, como numa conversa
  function responder(texto, idIntencao) {
    const indicador = document.createElement('div');
    indicador.className = 'pet-msg pet-msg-bot pet-digitando';
    indicador.innerHTML = '<span></span><span></span><span></span>';
    mensagens.appendChild(indicador);
    mensagens.scrollTop = mensagens.scrollHeight;

    const resposta = idIntencao
      ? intencoes.find((i) => i.id === idIntencao).resposta
      : responderTexto(texto);
    setTimeout(() => {
      indicador.remove();
      adicionarMensagem(resposta, 'bot');
    }, reduzirMovimento ? 0 : 600);
  }

  function abrir() {
    painel.hidden = false;
    botao.setAttribute('aria-expanded', 'true');
    if (!mensagens.childElementCount) adicionarMensagem(saudacao, 'bot');
    entrada.focus();
  }

  function fecharPainel() {
    painel.hidden = true;
    botao.setAttribute('aria-expanded', 'false');
    botao.focus();
  }

  botao.addEventListener('click', () => (painel.hidden ? abrir() : fecharPainel()));
  fechar.addEventListener('click', fecharPainel);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !painel.hidden) fecharPainel();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const texto = entrada.value.trim();
    if (!texto) return;
    adicionarMensagem(texto, 'usuario');
    entrada.value = '';
    responder(texto);
  });

  chips.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-chip-id]');
    if (!chip) return;
    adicionarMensagem(chip.textContent.trim(), 'usuario');
    responder(null, chip.dataset.chipId);
  });
})();
