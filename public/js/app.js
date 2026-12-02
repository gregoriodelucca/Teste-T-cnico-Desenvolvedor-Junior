// Scripts globais do PetHouse (Bootstrap e HTMX são carregados no layout)

// Fecha sozinhas as mensagens de sucesso (elementos com data-autodismiss="ms")
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-autodismiss]').forEach((el) => {
    const tempo = Number(el.dataset.autodismiss) || 5000;
    setTimeout(() => bootstrap.Alert.getOrCreateInstance(el).close(), tempo);
  });
});
