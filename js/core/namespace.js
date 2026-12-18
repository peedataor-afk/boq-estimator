(function (global) {
  const CEP = (global.CEP = global.CEP || {});
  CEP.config = CEP.config || {};
  CEP.core = CEP.core || {};
  CEP.storage = CEP.storage || {};
  CEP.theme = CEP.theme || {};
  CEP.devMode = CEP.devMode || {};
  CEP.drawings = CEP.drawings || {};
  CEP.boq = CEP.boq || {};
  CEP.modules = CEP.modules || {};
  CEP.ui = CEP.ui || {};

  const $ = id => document.getElementById(id);
  const f = n => (Math.round(n * 100) / 100).toLocaleString("th-TH", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const num = v => parseFloat(v) || 0;
  const r2 = x => Math.round((x + 1e-9) * 100) / 100;
  const r2s = x => Math.round(x * 100) / 100;
  const cleanLegacyName = s => String(s || '').replace(/\s*\(\u0e15\u0e22\.[\d.]+\)/g, '').replace(/^\u0e15\u0e22\.[\d.]+\s*/, '').replace(/^\(([^()]+)\)$/, '$1').trim();

  function uniqSoilName(arr, base) {
    const used = new Set(arr.map(x => String(x.name || '').trim()));
    if (!used.has(base)) return base;
    let i = 2;
    while (used.has(`${base} (${i})`)) i++;
    return `${base} (${i})`;
  }

  let msgTimer;
  function say(t) {
    const el = $("msg");
    if (!el) return;
    clearTimeout(msgTimer);
    el.textContent = t;
    msgTimer = setTimeout(() => {
      if ($("msg")) $("msg").textContent = "";
    }, 3200);
  }

  const LEG = '<div class="sfig-legend"><span><b style="background:var(--muted)"></b>ยังไม่กรอก</span><span><b style="background:#10b981"></b>กรอกแล้ว</span><span><b style="background:#f59e0b"></b>กำลังกรอก</span></div>';

  CEP.core = {
    $,
    f,
    esc,
    num,
    r2,
    r2s,
    cleanLegacyName,
    uniqSoilName,
    say,
    LEG
  };
})(window);
