(() => {
  let deferredPrompt = null;

  const html = document.documentElement;
  const btnTheme = document.getElementById('btnThemeToggle');
  const btnHeroInstall = document.getElementById('btnHeroInstall');
  const btnHeaderInstall = document.getElementById('btnHeaderInstall');
  const heroInstallLabel = document.getElementById('heroInstallLabel');
  const installStatusHint = document.getElementById('installStatusHint');
  const installDialog = document.getElementById('installDialog');
  const btnCloseDialog = document.getElementById('btnCloseDialog');
  const btnDismissDialog = document.getElementById('btnDismissDialog');

  // Tema claro/oscuro persistente
  const savedTheme = localStorage.getItem('cranny_landing_theme');
  if (savedTheme === 'dark' || savedTheme === 'light') {
    html.setAttribute('data-theme', savedTheme);
  }

  btnTheme?.addEventListener('click', () => {
    const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', next);
    localStorage.setItem('cranny_landing_theme', next);
  });

  // Detectar si ya está corriendo en modo PWA instalada
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;

  if (isStandalone) {
    if (heroInstallLabel) heroInstallLabel.textContent = 'Abrir CrannyNotes (Instalada)';
    if (installStatusHint) {
      installStatusHint.textContent = 'CrannyNotes ya está instalada en este dispositivo.';
    }
  }

  // Capturar el evento nativo de instalación PWA
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (heroInstallLabel) heroInstallLabel.textContent = 'Instalar CrannyNotes ahora';
    if (installStatusHint) {
      installStatusHint.textContent =
        '¡Listo! Tu navegador permite instalar CrannyNotes con un solo clic.';
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    if (heroInstallLabel) heroInstallLabel.textContent = 'CrannyNotes instalada ✓';
    if (installStatusHint) {
      installStatusHint.textContent =
        'Instalación completada. Ya puedes abrir CrannyNotes desde tu menú de aplicaciones.';
    }
  });

  async function triggerInstall() {
    if (isStandalone) {
      window.location.href = '/app.html';
      return;
    }

    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      deferredPrompt = null;
      if (outcome === 'accepted' && installStatusHint) {
        installStatusHint.textContent = 'Instalando CrannyNotes en tu dispositivo...';
      }
      return;
    }

    // Fallback: mostrar guía paso a paso
    installDialog?.showModal();
  }

  btnHeroInstall?.addEventListener('click', triggerInstall);
  btnHeaderInstall?.addEventListener('click', triggerInstall);
  document.querySelectorAll('.js-install-trigger').forEach((btn) => {
    btn.addEventListener('click', triggerInstall);
  });

  document.querySelectorAll('.js-show-mobile-steps').forEach((btn) => {
    btn.addEventListener('click', () => installDialog?.showModal());
  });

  btnCloseDialog?.addEventListener('click', () => installDialog?.close());
  btnDismissDialog?.addEventListener('click', () => installDialog?.close());
})();
