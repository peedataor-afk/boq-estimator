(function (CEP) {
  const { $ } = CEP.core;
  const { S, persist, loadPlatformState, savePlatformState } = CEP.storage;

  const listeners = [];
  function onChange(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  function getTheme() {
    const sel = $("theme");
    return (sel && sel.value) || S.vals?.theme || "dark";
  }

  function applyTheme() {
    const t = getTheme();
    const r = document.documentElement;
    if (t === "auto") r.setAttribute("data-theme", "auto");
    else r.setAttribute("data-theme", t);
    for (const fn of listeners) fn(t);
  }

  function setTheme(mode) {
    const valid = mode === "light" || mode === "dark" || mode === "auto" ? mode : "dark";
    S.vals = S.vals || {};
    S.vals.theme = valid;
    const sel = $("theme");
    if (sel) sel.value = valid;
    persist();
    applyTheme();
  }

  function cycleTheme() {
    const cur = getTheme();
    const next = cur === "dark" ? "light" : cur === "light" ? "auto" : "dark";
    setTheme(next);
    return next;
  }

  function init() {
    const plat = loadPlatformState();
    S.vals = S.vals || {};
    if (!plat.themeDefaultMigrated) {
      if (!S.vals.theme || S.vals.theme === "auto") {
        S.vals.theme = "dark";
        persist();
      }
      plat.themeDefaultMigrated = true;
      savePlatformState(plat);
    }
    applyTheme();
  }

  CEP.theme = {
    applyTheme,
    setTheme,
    cycleTheme,
    getTheme,
    onChange,
    init
  };
})(window.CEP);
