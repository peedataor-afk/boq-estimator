(function (CEP) {
  function bootstrap() {
    CEP.theme.init();
    CEP.ui.topbar.init();
    CEP.ui.sidebar.init();
    CEP.boq.core.initCore();
    CEP.devMode.init();
    CEP.boq.core.initNav();
    CEP.boq.beam.init();
    CEP.boq.soil.init();
    CEP.boq.footing.init();
    CEP.boq.column.init();
    CEP.router.init();
    CEP.ui.topbar.updateBadges();
    CEP.ui.sidebar.updateBadges();
    CEP.boq.core.fmtAll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window.CEP);
