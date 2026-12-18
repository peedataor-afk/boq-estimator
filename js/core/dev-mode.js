(function (CEP) {
  const { $, say } = CEP.core;

  const DEV_KEY = 'boq-dev-mode', DEV_HASH = 'f745f667';
  const devHash = s => {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  };

  let DEV = false;
  try { DEV = sessionStorage.getItem(DEV_KEY) === '1'; } catch (e) { DEV = false; }

  const listeners = [];
  function onChange(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  function isDev() {
    return DEV;
  }

  function updateDevBtn() {
    const b = $("devBtn");
    if (!b) return;
    const svg = CEP.icons?.svg ? CEP.icons.svg(DEV ? 'unlock' : 'lock', 15) : '';
    b.classList.toggle('on', DEV);
    b.innerHTML = `${svg}<span>${DEV ? 'โหมดผู้พัฒนา' : 'สำหรับผู้พัฒนา'}</span>`;
    b.title = DEV ? 'กำลังเปิดใช้งานโหมดผู้พัฒนา — คลิกเพื่อล็อกกลับเป็นมุมมองผู้ใช้ทั่วไป' : 'สำหรับผู้พัฒนา (คีย์ลัด Ctrl+Shift+D)';
  }

  function setDev(on) {
    DEV = Boolean(on);
    try {
      if (DEV) sessionStorage.setItem(DEV_KEY, '1');
      else sessionStorage.removeItem(DEV_KEY);
    } catch (e) { }
    updateDevBtn();
    for (const fn of listeners) fn(DEV);
  }

  function toggleDevModal() {
    if (DEV) {
      setDev(false);
      say('กลับสู่มุมมองผู้ใช้ทั่วไป (ล็อกส่วนที่กำลังพัฒนาแล้ว)');
      return;
    }
    const dlg = $("dev-dialog");
    if (!dlg) return;
    $("devPin").value = '';
    $("devErr").textContent = '';
    if (!dlg.open) dlg.showModal();
    $("devPin").focus();
  }

  function init() {
    const devBtn = $("devBtn");
    const devCancel = $("devCancel");
    const devForm = $("devForm");
    if (devBtn) devBtn.onclick = toggleDevModal;
    if (devCancel) devCancel.onclick = () => $("dev-dialog").close();
    if (devForm) {
      devForm.addEventListener('submit', e => {
        e.preventDefault();
        if (devHash($("devPin").value.trim()) === DEV_HASH) {
          $("dev-dialog").close();
          setDev(true);
          say('เข้าสู่โหมดผู้พัฒนาแล้ว — ปลดล็อกทุกหมวดที่กำลังพัฒนา');
        } else {
          const ic = CEP.icons?.svg ? CEP.icons.svg('alert', 15) : '';
          $("devErr").innerHTML = `<p class="warn-line">${ic}<span>รหัสผ่านไม่ถูกต้อง</span></p>`;
          $("devPin").select();
        }
      });
    }
    document.addEventListener('keydown', e => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        toggleDevModal();
      }
    });
    updateDevBtn();
  }

  CEP.devMode = {
    DEV_KEY,
    DEV_HASH,
    devHash,
    isDev,
    setDev,
    updateDevBtn,
    toggleDevModal,
    onChange,
    init
  };
})(window.CEP);
