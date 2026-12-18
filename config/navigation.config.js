(function (global) {
  const CEP = (global.CEP = global.CEP || {});
  CEP.config = CEP.config || {};

  CEP.config.navigation = [
    {
      id: 'dashboard',
      label: 'หน้าหลัก',
      icon: 'home',
      color: 'blue',
      status: 'ready',
      route: 'dashboard',
      searchable: true
    },
    {
      id: 'projects',
      label: 'โครงการของฉัน',
      icon: 'folder',
      color: 'cyan',
      status: 'wip',
      route: 'projects',
      searchable: true
    },
    {
      id: 'boq',
      label: 'ประมาณราคาก่อสร้าง',
      icon: 'calculator',
      color: 'emerald',
      status: 'ready',
      route: 'boq',
      searchable: true,
      children: [
        {
          id: 'boq-overview',
          label: 'ภาพรวมประมาณราคา',
          icon: 'grid',
          color: 'emerald',
          status: 'ready',
          route: 'boq',
          searchable: true
        },
        {
          id: 'boq-project',
          label: 'ข้อมูลโครงการ',
          icon: 'file',
          color: 'blue',
          status: 'ready',
          route: 'boq/project',
          searchable: true
        },
        {
          id: 'boq-structural',
          label: 'งานโครงสร้าง',
          icon: 'layers',
          color: 'amber',
          status: 'ready',
          route: '',
          searchable: false,
          children: [
            { id: 'boq-soil', label: 'งานดิน', icon: 'soil', color: 'amber', status: 'ready', route: 'boq/soil', searchable: true },
            { id: 'boq-footing', label: 'งานฐานราก', icon: 'footing', color: 'amber', status: 'ready', route: 'boq/footing', searchable: true },
            { id: 'boq-column', label: 'งานเสา', icon: 'column', color: 'amber', status: 'ready', route: 'boq/column', searchable: true },
            { id: 'boq-beam', label: 'งานคาน', icon: 'beam', color: 'amber', status: 'ready', route: 'boq/beam', searchable: true },
            { id: 'boq-slab', label: 'งานพื้น', icon: 'slab', color: 'slate', status: 'wip', route: 'boq/slab', searchable: true },
            { id: 'boq-stair', label: 'งานบันได', icon: 'stair', color: 'slate', status: 'wip', route: 'boq/stair', searchable: true },
            { id: 'boq-rebar', label: 'งานเหล็กเสริม', icon: 'rebar', color: 'slate', status: 'wip', route: 'boq/rebar', searchable: true },
            { id: 'boq-roof', label: 'งานหลังคา', icon: 'roof', color: 'slate', status: 'wip', route: 'boq/roof', searchable: true }
          ]
        },
        {
          id: 'boq-arch',
          label: 'งานสถาปัตยกรรม',
          icon: 'arch',
          color: 'slate',
          status: 'wip',
          route: 'boq/arch',
          searchable: true
        },
        {
          id: 'boq-mep',
          label: 'งานระบบ',
          icon: 'bolt',
          color: 'slate',
          status: 'wip',
          route: 'boq/mep',
          searchable: true
        },
        {
          id: 'boq-table',
          label: 'ตารางประมาณราคา (BOQ)',
          icon: 'table',
          color: 'cyan',
          status: 'ready',
          route: 'boq/table',
          searchable: true
        },
        {
          id: 'boq-summary',
          label: 'สรุปราคา',
          icon: 'summary',
          color: 'emerald',
          status: 'ready',
          route: 'boq/summary',
          searchable: true
        }
      ]
    },
    {
      id: 'planning',
      label: 'วางแผนงานก่อสร้าง',
      icon: 'calendar',
      color: 'violet',
      status: 'wip',
      route: 'planning',
      searchable: true,
      children: [
        { id: 'plan-wbs', label: 'WBS', icon: 'tree', color: 'violet', status: 'wip', route: 'planning/wbs', searchable: true },
        { id: 'plan-gantt', label: 'Gantt Chart', icon: 'chart', color: 'violet', status: 'wip', route: 'planning/gantt', searchable: true },
        { id: 'plan-cpm', label: 'CPM', icon: 'network', color: 'violet', status: 'wip', route: 'planning/cpm', searchable: true },
        { id: 'plan-scurve', label: 'S-Curve', icon: 'trend', color: 'violet', status: 'wip', route: 'planning/scurve', searchable: true },
        { id: 'plan-cashflow', label: 'Cash Flow', icon: 'wallet', color: 'violet', status: 'wip', route: 'planning/cashflow', searchable: true }
      ]
    },
    {
      id: 'analysis',
      label: 'วิเคราะห์โครงสร้าง',
      icon: 'activity',
      color: 'rose',
      status: 'wip',
      route: 'analysis',
      searchable: true,
      children: [
        { id: 'ana-beam', label: 'Beam Analysis', icon: 'beam', color: 'rose', status: 'wip', route: 'analysis/beam', searchable: true },
        { id: 'ana-truss', label: 'Truss Analysis', icon: 'truss', color: 'rose', status: 'wip', route: 'analysis/truss', searchable: true },
        { id: 'ana-frame', label: 'Frame Analysis', icon: 'frame', color: 'rose', status: 'wip', route: 'analysis/frame', searchable: true },
        { id: 'ana-design', label: 'Structural Design', icon: 'shield', color: 'rose', status: 'wip', route: 'analysis/design', searchable: true }
      ]
    },
    {
      id: 'calculators',
      label: 'เครื่องมือคำนวณ',
      icon: 'tools',
      color: 'teal',
      status: 'wip',
      route: 'calculators',
      searchable: true,
      children: [
        { id: 'calc-concrete', label: 'คอนกรีต', icon: 'cube', color: 'teal', status: 'wip', route: 'calculators/concrete', searchable: true },
        { id: 'calc-survey', label: 'งานสำรวจ', icon: 'compass', color: 'teal', status: 'wip', route: 'calculators/survey', searchable: true },
        { id: 'calc-general', label: 'งานคำนวณทั่วไป', icon: 'calculator', color: 'teal', status: 'wip', route: 'calculators/general', searchable: true }
      ]
    },
    {
      id: 'plugins',
      label: 'ปลั๊กอินและส่วนเสริม',
      icon: 'puzzle',
      color: 'cyan',
      status: 'wip',
      route: 'plugins',
      searchable: true,
      children: [
        { id: 'plug-sketchup', label: 'SketchUp', icon: 'box', color: 'cyan', status: 'wip', route: 'plugins/sketchup', searchable: true },
        { id: 'plug-revit', label: 'Revit', icon: 'layers', color: 'cyan', status: 'wip', route: 'plugins/revit', searchable: true },
        { id: 'plug-autocad', label: 'AutoCAD', icon: 'draft', color: 'cyan', status: 'wip', route: 'plugins/autocad', searchable: true }
      ]
    },
    {
      id: 'videos',
      label: 'วิดีโอการเรียนรู้',
      icon: 'video',
      color: 'rose',
      status: 'wip',
      route: 'videos',
      searchable: true
    },
    {
      id: 'library',
      label: 'ห้องสมุดออนไลน์',
      icon: 'book',
      color: 'blue',
      status: 'wip',
      route: 'library',
      searchable: true
    },
    {
      id: 'downloads',
      label: 'ศูนย์ดาวน์โหลด',
      icon: 'download',
      color: 'emerald',
      status: 'wip',
      route: 'downloads',
      searchable: true
    },
    {
      id: 'favorites',
      label: 'รายการโปรด',
      icon: 'star',
      color: 'amber',
      status: 'ready',
      route: 'favorites',
      searchable: true
    },
    {
      id: 'settings',
      label: 'ตั้งค่าระบบ',
      icon: 'settings',
      color: 'slate',
      status: 'ready',
      route: 'settings',
      searchable: true
    },
    {
      id: 'dev-mode',
      label: 'สำหรับผู้พัฒนา',
      icon: 'lock',
      color: 'amber',
      status: 'ready',
      route: 'dev-mode',
      action: 'toggle-dev',
      searchable: true
    }
  ];
})(window);
