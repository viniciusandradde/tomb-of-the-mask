/* app.js — inicialização, PWA (service worker, instalação). */
(function () {
  'use strict';
  const canvas = document.getElementById('game');
  const game = new window.Game(canvas);
  game.initNarration();
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.stopNarration(); });
  if (game.wbLoad) game.wbLoad();
  window.game = game; // útil para depuração e testes

  // A edição só muda quando há novidades para apresentar ao jogador.
  const news = document.getElementById('news');
  if (news && game.state === 'title') {
    const edition = Number(news.dataset.release);
    let seen = 0;
    try { seen = Number(localStorage.getItem('tumba-novidades')); } catch (e) { /* sessão sem armazenamento */ }
    if (!(seen >= edition)) {
      news.addEventListener('keydown', event => event.stopPropagation());
      const markSeen = () => {
        try { localStorage.setItem('tumba-novidades', String(edition)); } catch (e) { /* sessão sem armazenamento */ }
      };
      news.addEventListener('submit', markSeen);
      news.addEventListener('cancel', markSeen);
      news.showModal();
    }
  }

  // Service worker para funcionar offline
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW falhou', e));
    });
  }

  // Botão "instalar" (Android/desktop). No iOS usa-se "Adicionar à Tela de Início".
  let deferred = null;
  const box = document.getElementById('install');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); deferred = e;
    if (!localStorage.getItem('tumba-install-dismissed')) box.hidden = false;
  });
  document.getElementById('install-btn').addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice; deferred = null; box.hidden = true;
  });
  document.getElementById('install-close').addEventListener('click', () => { box.hidden = true; localStorage.setItem('tumba-install-dismissed', '1'); });
  window.addEventListener('appinstalled', () => { box.hidden = true; });
})();
