const demoBatch = {
  id: 'DR-20261203-01',
  file: '房产导入示例.xlsx',
  rows: [
    {
      line: 2, id: 'CF-0007', propertyId: 'FC-0007', name: '云栖运营中心',
      org: '云栖资产运营', region: '城关区', address: '云程路 25 号',
      use: '自用', floor: 1420, land: 680, value: 4600000, kind: 'ready',
      scope: 'inside', taxpayerVerified: true, useVerified: true,
      scopeEvidence: '示例所在地核验记录确认属于适用征税范围。',
      taxpayer: '云栖资产运营持有产权。', useEvidence: '2026 年第三季度整栋自用。',
      method: '从价',
    },
    {
      line: 3, id: 'CF-0008', propertyId: 'FC-0008', name: '青屿配套用房',
      org: '青屿物业管理', region: '安宁区', address: '青屿路 22 号',
      use: '自用', floor: 520, land: 340, value: 1150000, kind: 'ready',
      scope: 'outside',
      scopeEvidence: '示例范围核验记录确认该地址不在适用的征税范围内。',
      taxpayer: '本例仅作范围排除，未进入纳税义务人确认。',
      useEvidence: '资产台账登记为自用。', method: '-',
    },
    {
      line: 4, id: 'CF-0009', propertyId: 'FC-0009', name: '栖湖供应中心',
      org: '云栖资产运营', region: '西固区', address: '栖湖路 38 号',
      use: '出租', floor: 1700, land: 900, value: 3800000, kind: 'conflict',
      erpValue: 4100000, erpId: 'ERP-FA-091',
      scope: 'inside', taxpayerVerified: false, useVerified: true,
      scopeEvidence: '示例所在地核验记录确认属于适用征税范围。',
      taxpayer: '产权方与实际使用方不同，代缴委托记录缺失。',
      useEvidence: '2026 年第三季度整栋出租。', method: '待专业复核',
    },
    {
      line: 5, name: '青屿后勤用房', org: '青屿物业管理', region: '-',
      value: 1700000, kind: 'error', issue: '房产所在地为空，请补齐地区后重新提交。',
    },
    {
      line: 6, name: '云栖商务楼 A 座', org: '云栖资产运营', region: '城关区',
      value: 12000000, kind: 'duplicate', duplicateId: 'FC-0001',
      issue: '地址与台账记录 FC-0001 一致，需先核对。',
    },
  ],
};

const intakeStorageKey = 'aiyoufang-intake-demo-v2';
const intakeRuleVersion = '准入演示 V1';
let intakeState = { phase: 'idle', records: {} };
try {
  const previous = JSON.parse(sessionStorage.getItem(intakeStorageKey));
  if (previous?.records && ['idle', 'preview', 'committed'].includes(previous.phase)) intakeState = previous;
} catch {
  // The wireframe can still run from local files when session storage is unavailable.
}

const intakeRows = demoBatch.rows.filter(r => r.id);
const intakeRecord = id => intakeState.records[id] || {};
const safeText = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const recordValue = item => intakeRecord(item.id).value ?? item.value;
const outcomes = {
  admit: ['已纳入台账', 'success'],
  exclude: ['已排除', 'neutral'],
  review: ['需专业复核', 'warning'],
};

function persistIntake() {
  try {
    sessionStorage.setItem(intakeStorageKey, JSON.stringify(intakeState));
  } catch {
    // Route changes still share the same in-memory demo data.
  }
}

function ledgerProperties() {
  const admitted = Object.values(intakeState.records).map(record => record.decision)
    .filter(decision => decision?.outcome === 'admit' && decision.propertyId);
  return [...properties, ...admitted.map(decision => ({
    ...decision.property, id: decision.propertyId, value: decision.adoptedValue,
    state: '未计算', version: '-', taxes: [], evidence: ['intake'], intake: decision,
    changes: [[decision.submittedAt.slice(0, 10), '纳入应税房产台账', '采用值及应税判断依据见准入记录。', 'intake']],
  }))].map(applyDemoRecord);
}

function admissionChecks(item) {
  const checks = [
    { label: '征税范围', status: item.scope === 'inside' ? 'pass' : item.scope === 'outside' ? 'excluded' : 'review', evidence: item.scopeEvidence },
    { label: '纳税义务人及代缴关系', status: item.taxpayerVerified ? 'pass' : 'review', evidence: item.taxpayer },
    { label: '期间及用途', status: item.useVerified ? 'pass' : 'review', evidence: item.useEvidence },
    { label: '计税方式', status: ['从价', '从租', '混合计税'].includes(item.method) ? 'pass' : 'review', evidence: item.method },
  ];
  const stopped = checks.findIndex(check => check.status !== 'pass');
  if (stopped !== -1) checks.slice(stopped + 1).forEach(check => { check.status = 'skipped'; });
  return checks;
}

function sourceLinks(decision) {
  return `<div class="intake-actions">
    <a href="#candidate/${decision.candidateId}">查看源候选记录</a>
    <a href="#intake/import/${decision.candidateId}">查看导入批次第 ${number(decision.line)} 行</a>
  </div>`;
}

function intakeEvidence(p) {
  const decision = p.intake;
  return `<dl class="data-list">
    <dt>导入文件</dt><dd>${safeText(decision.file)}</dd>
    <dt>导入批次</dt><dd>${number(safeText(decision.batchId))}</dd>
    <dt>源记录</dt><dd>${number(safeText(decision.candidateId))} · Excel 第 ${number(decision.line)} 行</dd>
    <dt>原始值</dt><dd>Excel ${displayMoney(decision.originalValue)} 元</dd>
    <dt>采用值</dt><dd>${displayMoney(decision.adoptedValue)} 元 · ${safeText(decision.adoptedSource)}</dd>
    <dt>确认人</dt><dd>${safeText(decision.confirmedBy)}</dd>
    <dt>系统结论</dt><dd>应税 · ${safeText(decision.ruleVersion)}</dd>
    <dt>判断时间</dt><dd>${number(safeText(decision.submittedAt))}</dd>
  </dl>
  <h3>判断依据</h3>
  <ul class="evidence-checks">${decision.checks.map(check => `<li>${safeText(check.label)}：${safeText(check.evidence)}</li>`).join('')}</ul>
  ${sourceLinks(decision)}`;
}

function intakeNavigation(view) {
  return `<nav class="tabs intake-tabs" aria-label="房产数据接入视图">
    <a href="#intake/import" ${view === 'import' ? 'aria-current="page"' : ''}>导入预览</a>
    <a href="#intake/candidates" ${view === 'candidates' ? 'aria-current="page"' : ''}>候选房产
      ${intakeState.phase === 'committed' ? '<span>' + number(intakeRows.length) + '</span>' : ''}</a>
  </nav>`;
}

function renderIntake(mode, key, sourceId) {
  if (mode === 'candidate') {
    document.title = '候选房产 · 艾优房';
    const item = intakeRows.find(record => record.id === key);
    main.innerHTML = item && intakeState.phase === 'committed' ? candidateDetail(item) :
      `<section class="surface panel access-empty">${empty('无法查看该候选房产', '请从候选房产列表进入。')}<a href="#intake/candidates">返回候选房产</a></section>`;
    return;
  }
  const view = key === 'candidates' ? 'candidates' : 'import';
  document.title = '房产数据接入 · 艾优房';
  main.innerHTML = `
    <header class="page-heading"><div><h1>房产数据接入</h1><p>校验导入数据、确认采用值，再判断房产是否进入应税台账。</p></div></header>
    ${intakeNavigation(view)}
    ${view === 'import' ? importPreview(sourceId) : candidateList()}`;
}

const importLabels = {
  ready: ['通过', 'success'],
  conflict: ['关键字段冲突', 'warning'],
  error: ['校验失败', 'danger'],
  duplicate: ['疑似重复', 'warning'],
};

function importPreview(sourceId) {
  if (intakeState.phase === 'idle') return `
    <section class="surface panel import-start">
      <div class="import-icon">${icon('file-spreadsheet')}</div>
      <h2>载入 Excel 示例批次</h2>
      <p>示例含校验通过、字段冲突、缺失信息和疑似重复记录。</p>
      <button class="btn btn-primary" type="button" data-import-action="load">${icon('file-input')}载入示例批次</button>
    </section>`;
  const committed = intakeState.phase === 'committed';
  const sourceRow = demoBatch.rows.find(item => sourceId && item.id === sourceId);
  const rows = demoBatch.rows.map(item => {
    let action = item.issue || (item.kind === 'conflict' ? '计税原值与资产系统不一致，进入候选区后确认。' : '校验通过，可进入候选区。');
    if (item.duplicateId) action += ` <a href="#property/${item.duplicateId}/tax">查看已有房产</a>`;
    return row([number(item.line), item.name, item.org, item.region, '$' + displayMoney(item.value),
      tag(...importLabels[item.kind]), action], sourceRow === item ? 'source-row' : '');
  }).join('');
  const counts = [
    ['导入行数', demoBatch.rows.length], ['可进入候选区', intakeRows.length],
    ['关键字段冲突', demoBatch.rows.filter(item => item.kind === 'conflict').length],
    ['本批未纳入', demoBatch.rows.length - intakeRows.length],
  ];
  return `<section class="surface panel intake-panel">
    <div class="panel-heading"><div><h2 class="import-file-title">${icon('file-spreadsheet')} ${demoBatch.file}</h2><p>批次 ${number(demoBatch.id)}</p></div>
      ${tag(committed ? '已确认批次' : '待确认批次', committed ? 'success' : 'info')}</div>
    ${sourceRow ? `<div class="inline-note intake-note">${icon('locate-fixed')}<span>已定位 Excel 第 ${number(sourceRow.line)} 行。${sourceRow.name}</span>
      <a href="#candidate/${sourceRow.id}">查看候选记录</a></div>` : ''}
    <dl class="intake-counts">${counts.map(([label, count]) => `<div><dt>${label}</dt><dd>${number(count)}</dd></div>`).join('')}</dl>
    <div class="inline-note intake-note">${icon('info')}<span>含字段冲突的记录进入候选区待确认。校验失败和疑似重复行保留在本批次供核对。</span></div>
    ${table(['Excel 行号', '房产名称', '所属主体', '地区', '$原值（元）', '校验结果', '说明'], rows, 'import-table')}
    <div class="intake-actions">${committed ?
      '<a class="btn btn-primary" href="#intake/candidates">查看候选房产</a>' :
      '<button class="btn btn-primary" type="button" data-import-action="commit">确认导入（3 条）</button>'}
    </div>
  </section>`;
}

function candidateStatus(item) {
  const record = intakeRecord(item.id);
  if (record.decision) return tag(...outcomes[record.decision.outcome]);
  if (item.kind === 'conflict' && !record.source) return tag('待确认采用值', 'warning');
  return tag('待应税判断', 'info');
}

function candidateList() {
  if (intakeState.phase !== 'committed') return `
    <section class="surface panel access-empty">${empty('当前没有候选房产', '确认导入批次后，可在这里处理候选记录。')}
      <a class="btn btn-secondary" href="#intake/import">前往导入预览</a></section>`;
  const rows = intakeRows.map(item => {
    const record = intakeRecord(item.id);
    const pending = item.kind === 'conflict' && !record.source;
    return row([
      number(item.id), `<a class="record-link" href="#candidate/${item.id}">${item.name}</a><small class="cell-note">${item.address}</small>`,
      item.org, item.region, '$' + (pending ? '<span class="muted">-</span>' : displayMoney(recordValue(item))),
      candidateStatus(item),
      record.decision?.propertyId ? `<a href="#property/${record.decision.propertyId}/tax">查看台账详情</a>` : '',
    ].map(cell => cell || '<span class="muted">-</span>'));
  }).join('');
  return `<section class="surface panel">
    <div class="panel-heading"><div><h2>候选房产</h2><p>来自批次 ${number(demoBatch.id)}，保留各条记录的最终去向。</p></div></div>
    ${table(['候选编号', '房产名称', '所属主体', '地区', '$采用原值（元）', '处理状态', '台账详情'], rows, 'candidate-table')}
    <div class="record-count"><span>共 ${number(intakeRows.length)} 条</span></div>
  </section>`;
}

function candidateDetail(item) {
  const record = intakeRecord(item.id);
  const unresolved = item.kind === 'conflict' && !record.source;
  return `
    <nav class="breadcrumbs" aria-label="面包屑"><a href="#intake/candidates">候选房产</a>${icon('chevron-right')}<span>候选详情</span></nav>
    <header class="page-heading detail-heading">
      <div class="title-group"><a class="back-link" href="#intake/candidates" aria-label="返回候选房产">${icon('arrow-left')}</a>
      <div><h1>${item.name}</h1><p>${number(item.id)} · Excel 第 ${number(item.line)} 行</p></div></div>
      <div class="heading-actions">${candidateStatus(item)}${demoLink('assets/' + (record.decision?.propertyId || item.id), '查看总台账登记')}</div>
    </header>
    <section class="surface detail-summary intake-summary" aria-label="候选房产信息">
      <div class="fact-strip"><div><span>所属主体</span><strong>${item.org}</strong></div>
      <div><span>房产地址</span><strong>${item.region} · ${item.address}</strong></div>
      <div><span>使用状态</span><strong>${item.use}</strong></div>
      <div><span>采用原值（元）</span><strong>${unresolved ? '待确认' : displayMoney(recordValue(item))}</strong></div></div>
    </section>
    ${item.kind === 'conflict' ? conflictPanel(item, record) : ''}
    ${record.decision ? outcomePanel(record.decision) : assessmentPanel(item, unresolved)}`;
}

function conflictPanel(item, record) {
  const values = table(['来源', '来源记录', '$计税原值（元）'],
    row(['Excel', number('第 ' + item.line + ' 行'), '$' + displayMoney(item.value)]) +
    row(['资产系统', number(item.erpId), '$' + displayMoney(item.erpValue)]), 'conflict-table');
  return `<section class="surface panel intake-panel">
    <div class="panel-heading"><div><h2>确认冲突字段</h2><p>计税原值存在差异，会影响纳入台账后的税基。</p></div>
      ${tag(record.source ? '采用值已确认' : '待确认', record.source ? 'success' : 'warning')}</div>
    ${values}
    ${record.source ? `<dl class="data-list"><dt>采用来源</dt><dd>${record.source === 'erp' ? '资产系统' : 'Excel'}</dd>
      <dt>确认理由</dt><dd class="typed-text">${safeText(record.reason)}</dd><dt>确认人</dt><dd>财务 / 税务（示例）</dd>
      <dt>确认时间</dt><dd>${number(record.confirmedAt)}</dd></dl>` :
      `<form class="intake-form" data-candidate-form="confirm" data-id="${item.id}">
        <fieldset><legend>选择采用来源</legend><div class="intake-choices">
          <label><input type="radio" name="source" value="excel" required> 采用 Excel</label>
          <label><input type="radio" name="source" value="erp"> 采用资产系统</label></div></fieldset>
        <label class="form-field"><span>确认理由</span><textarea class="control" name="reason" rows="2" required maxlength="180" placeholder="例如：已与经确认的资产卡片核对"></textarea></label>
        <div class="intake-actions"><button class="btn btn-primary" type="submit">确认采用值</button></div>
      </form>`}
  </section>`;
}

function assessmentPanel(item, unresolved) {
  return `<section class="surface panel intake-panel">
    <div class="panel-heading"><div><h2>应税判断</h2><p>确认当前资料后，由系统依次核对征税范围、纳税义务人、期间用途和计税方式。</p></div></div>
    ${unresolved ? '<div class="inline-note">' + icon('info') + '请先确认上方的冲突字段。</div>' : `
      <dl class="data-list assessment-facts"><dt>征税范围资料</dt><dd>${item.scopeEvidence}</dd>
        <dt>纳税义务人</dt><dd>${item.taxpayer}</dd><dt>期间及用途</dt><dd>${item.useEvidence}</dd>
        <dt>计税方式</dt><dd>${item.method}</dd></dl>
      <form class="intake-form" data-candidate-form="assess" data-id="${item.id}">
        <label class="intake-check"><input type="checkbox" name="confirmFacts" required> 我已核对当前资料及缺失项</label>
        <div class="intake-actions"><button class="btn btn-primary" type="submit">确认资料并判断</button></div>
      </form>`}
  </section>`;
}

const checkLabels = {
  pass: ['通过', 'success'], excluded: ['不在范围内', 'neutral'],
  review: ['需专业复核', 'warning'], skipped: ['未执行', 'neutral'],
};

function outcomePanel(decision) {
  const help = {
    admit: '该房产已进入应税台账，税额状态为未计算。',
    exclude: '该房产保留在候选记录中，供查看筛选结论和依据。',
    review: '该房产留在候选区，待专业复核后再确定能否纳入台账。',
  };
  const rows = decision.checks.map(check => row([check.label, tag(...checkLabels[check.status]), check.status === 'skipped' ? '-' : check.evidence])).join('');
  return `<section class="surface panel intake-panel" id="intake-result" tabindex="-1">
    <div class="panel-heading"><div><h2>系统判断结果</h2><p>${help[decision.outcome]}</p></div>${tag(...outcomes[decision.outcome])}</div>
    ${table(['核对项', '结果', '依据'], rows, 'admission-table')}
    <dl class="data-list"><dt>资料确认人</dt><dd>${decision.confirmedBy}</dd>
      <dt>判断时间</dt><dd>${number(decision.submittedAt)}</dd><dt>规则版本</dt><dd>${decision.ruleVersion}</dd>
      ${decision.propertyId ? '<dt>台账房产编号</dt><dd>' + number(decision.propertyId) + '</dd>' : ''}</dl>
    <div class="intake-actions">${decision.propertyId ?
      `<a class="btn btn-primary" href="#ledger/focus/${decision.propertyId}">在台账中定位</a>
       <a class="btn btn-secondary" href="#property/${decision.propertyId}/tax">查看房产详情</a>` : ''}
      <a class="btn btn-secondary" href="#intake/candidates">返回候选房产</a></div>
  </section>`;
}

document.addEventListener('click', event => {
  const action = event.target.closest('[data-import-action]')?.dataset.importAction;
  if (action === 'load' && intakeState.phase === 'idle') {
    intakeState.phase = 'preview';
    persistIntake();
    renderRoute();
    main.querySelector('[data-import-action="commit"]')?.focus({ preventScroll: true });
  }
  if (action === 'commit' && intakeState.phase === 'preview') {
    intakeState.phase = 'committed';
    persistIntake();
    location.hash = '#intake/candidates';
  }
});

function currentIntakeTime() {
  return new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Shanghai' }).format(new Date());
}

document.addEventListener('submit', event => {
  const form = event.target;
  const action = form.dataset.candidateForm;
  if (!action) return;
  event.preventDefault();
  const item = intakeRows.find(record => record.id === form.dataset.id);
  if (!item || intakeState.phase !== 'committed') return;
  const record = intakeRecord(item.id);
  if (record.decision) return;
  const fields = new FormData(form);
  const time = currentIntakeTime();
  if (action === 'confirm') {
    const input = form.elements.reason;
    const reason = input.value.trim();
    if (!reason) {
      input.setCustomValidity('请填写具体说明。');
      input.reportValidity();
      input.addEventListener('input', () => input.setCustomValidity(''), { once: true });
      return;
    }
    const source = fields.get('source');
    if (item.kind !== 'conflict' || record.source || !['erp', 'excel'].includes(source)) return;
    intakeState.records[item.id] = { source, reason, value: source === 'erp' ? item.erpValue : item.value, confirmedAt: time };
  } else if (action === 'assess') {
    if (!fields.has('confirmFacts') || (item.kind === 'conflict' && !record.source)) return;
    const checks = admissionChecks(item);
    const outcome = checks[0].status === 'excluded' ? 'exclude' :
      checks.every(check => check.status === 'pass') ? 'admit' : 'review';
    const { name, org, region, address, use, floor, land } = item;
    const decision = {
      outcome, checks, ruleVersion: intakeRuleVersion, submittedAt: time, confirmedBy: '财务 / 税务（示例）',
      candidateId: item.id, batchId: demoBatch.id, file: demoBatch.file, line: item.line,
      originalValue: item.value, adoptedValue: recordValue(item), adoptedSource: record.source === 'erp' ? '资产系统' : 'Excel',
      propertyId: outcome === 'admit' ? item.propertyId : null,
      property: { name, org, region, address, use, floor, land },
    };
    intakeState.records[item.id] = { ...record, decision };
  } else {
    return;
  }
  persistIntake();
  renderRoute();
  const target = main.querySelector(action === 'confirm' ? '[data-candidate-form="assess"] input:enabled' : '#intake-result');
  target?.focus();
});
