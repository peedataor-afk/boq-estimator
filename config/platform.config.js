(function (global) {
  const CEP = (global.CEP = global.CEP || {});
  CEP.config = CEP.config || {};

  CEP.config.platform = {
    defaultName: 'ช่างหัวใจฟู',
    subtitle: 'Construction Engineering Platform',
    version: '2.0.0',
    boqStorageKey: 'boq-estimator-v1',
    platformStorageKey: 'ce-platform-v1',
    devSessionKey: 'boq-dev-mode',
    announcements: []
  };
})(window);
