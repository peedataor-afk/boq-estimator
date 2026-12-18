(function (CEP) {
  const KEY = "boq-estimator-v1";
  const PLATFORM_KEY = "ce-platform-v1";

  let uid = Date.now(), S;
  try { S = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { S = null; }
  if (!S || !Array.isArray(S.rows)) { S = { rows: [], vals: {} }; }
  uid = S.rows.reduce((next, row) => Number.isSafeInteger(row.id) ? Math.max(next, row.id + 1) : next, uid);

  function nextUid() {
    return uid++;
  }

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; }
  }

  function loadPlatformState() {
    try {
      const raw = JSON.parse(localStorage.getItem(PLATFORM_KEY) || "null");
      return raw && typeof raw === 'object' ? raw : {};
    } catch (e) {
      return {};
    }
  }

  function savePlatformState(obj) {
    try {
      localStorage.setItem(PLATFORM_KEY, JSON.stringify(obj || {}));
      return true;
    } catch (e) {
      return false;
    }
  }

  CEP.storage = {
    KEY,
    PLATFORM_KEY,
    S,
    nextUid,
    persist,
    loadPlatformState,
    savePlatformState
  };
})(window.CEP);
