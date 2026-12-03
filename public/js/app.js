// Scripts globais do PetHouse (Bootstrap e HTMX são carregados no layout)

// Fecha sozinhas as mensagens de sucesso (elementos com data-autodismiss="ms")
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-autodismiss]').forEach((el) => {
    const tempo = Number(el.dataset.autodismiss) || 5000;
    setTimeout(() => bootstrap.Alert.getOrCreateInstance(el).close(), tempo);
  });
});

// Relógio da topbar sempre no horário e no formato de São Paulo (dia/mês/ano), independente do fuso de quem acessa
function atualizarRelogios() {
  const agora = new Date();
  document.querySelectorAll('[data-relogio-data]').forEach((el) => {
    el.textContent = new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: el.dataset.relogioData,
    }).format(agora);
  });
  document.querySelectorAll('[data-relogio]').forEach((el) => {
    el.textContent = new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZone: el.dataset.relogio,
    }).format(agora);
  });
}
document.addEventListener('DOMContentLoaded', () => {
  atualizarRelogios();
  setInterval(atualizarRelogios, 1000);
});

// Saudação do banner aparece letra por letra (sem animação para quem reduz movimento)
document.addEventListener('DOMContentLoaded', () => {
  const titulo = document.querySelector('.pet-hero h1');
  if (!titulo || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const texto = titulo.textContent.trim();
  titulo.setAttribute('aria-label', texto);
  titulo.textContent = '';

  [...texto].forEach((letra, i) => {
    const span = document.createElement('span');
    span.className = 'pet-letra';
    span.setAttribute('aria-hidden', 'true');
    span.style.animationDelay = `${i * 45}ms`;
    span.textContent = letra === ' ' ? ' ' : letra;
    titulo.appendChild(span);
  });
});

// Números do resumo sobem de 0 até o valor final (sem animação para quem reduz movimento)
document.addEventListener('DOMContentLoaded', () => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  document.querySelectorAll('.pet-stat-value').forEach((el) => {
    const alvo = parseInt(el.textContent, 10);
    if (!Number.isFinite(alvo)) return;

    const duracao = 900;
    const inicio = performance.now();
    el.textContent = '0';

    const passo = (agora) => {
      const progresso = Math.min((agora - inicio) / duracao, 1);
      const suave = 1 - Math.pow(1 - progresso, 3); // desaceleração no fim
      el.textContent = String(Math.round(alvo * suave));
      if (progresso < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  });
});

// Formulário de saúde: mostra só os campos do tipo escolhido (vacina, consulta ou peso)
document.addEventListener('change', (e) => {
  if (e.target.id !== 'saudeTipo') return;
  const tipo = e.target.value;
  document.querySelectorAll('[data-campo]').forEach((el) => {
    el.classList.toggle('d-none', el.dataset.campo !== tipo);
  });
});

// Pede confirmação antes de excluir um registro de saúde
document.addEventListener('submit', (e) => {
  const mensagem = e.target.dataset.confirmar;
  if (mensagem && !window.confirm(mensagem)) e.preventDefault();
});
