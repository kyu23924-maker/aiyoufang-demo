const main = document.querySelector('#main');
const viewer = document.querySelector('#viewer');
const year = '2026 年第三季度';
const period = '2026-07 至 2026-09';
const amounts = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = value => amounts.format(value);
const icon = name => '<i data-lucide="' + name + '"></i>';
const number = value => '<span class="tabular">' + value + '</span>';
const displayMoney = value => number(money(value));
const total = (items, field) => items.reduce((sum, item) => sum + item[field], 0);
const due = taxes => total(taxes, 'gross') - total(taxes, 'relief');
const tag = (label, tone = 'neutral') => '<span class="state state-' + tone + '">' + label + '</span>';
const stateTones = { 正式: 'success', 已过期: 'warning', 未计算: 'neutral', 暂估: 'info', 待复核: 'warning' };
const riskTag = risk => risk ? tag(risk.level, risk.level === '高风险' ? 'danger' : 'warning') : '<span class="muted">-</span>';
const route = (p, tab = 'tax') => '#property/' + p.id + '/' + tab;
const table = (headers, rows, classes = '') => '<div class="table-wrap ' + classes + '"><table><thead><tr>' +
  headers.map(h => '<th scope="col"' + (h.startsWith('$') ? ' class="numeric">' + h.slice(1) : '>' + h) + '</th>').join('') +
  '</tr></thead><tbody>' + rows + '</tbody></table></div>';
const row = (cells, className = '') => '<tr' + (className ? ' class="' + className + '"' : '') + '>' +
  cells.map(c => c.startsWith('$') ? '<td class="numeric">' + c.slice(1) + '</td>' : '<td>' + c + '</td>').join('') + '</tr>';
const metric = (label, value, hint, glyph) => `
  <div class="metric"><div class="metric-label">${label}<span class="metric-icon">${icon(glyph)}</span></div>
    <strong class="tabular">${value}</strong><div class="metric-hint">${hint}</div></div>`;
const empty = (title, message, glyph = 'inbox') =>
  `<div class="empty">${icon(glyph)}<strong>${title}</strong><span>${message}</span></div>`;
const select = (key, label, all, options) => `<label class="query-field"><span class="query-label">${label}</span>
  <select class="control" name="${key}"><option value="">${all}</option>${options.map(option => '<option>' + option + '</option>').join('')}</select></label>`;

let filters = {};
let displayedProperty;
let currentLedgerScroll = 0;
let focusedProperty;

function ledger() {
  main.innerHTML = `
    <header class="page-heading">
      <div><h1>应税房产台账</h1><p>查看授权范围内已确认应税的房产、税额和风险。</p></div>
      <div class="heading-actions"><span class="period">${icon('calendar-days')}${number(year)}</span>
        <a class="btn btn-secondary" href="#intake/import">${icon('upload')}导入房产</a>
        <a class="btn btn-secondary" href="#export/ledger">${icon('download')}导出</a>
        <a class="btn btn-secondary" href="#assets">房产与土地总台账</a>
        <a class="btn btn-secondary" href="#tax-cases">税种计算示例</a></div>
    </header>
    <div id="summary"></div>
    <section class="surface ledger-card" aria-label="房产明细">
      <form id="filters" data-query-panel>
        <div class="query-fields">
          <label class="query-field"><span class="query-label">房产</span><input class="control" name="keyword" placeholder="输入名称或编号"></label>
          ${select('org', '组织', '全部授权主体', [...new Set(properties.map(p => p.org))])}
          ${select('region', '地区', '全部地区', [...new Set(properties.map(p => p.region))])}
          ${select('use', '使用状态', '全部状态', [...new Set(properties.map(p => p.use))])}
          <div class="query-actions"><button class="btn btn-primary" type="submit">查询</button><button class="btn btn-secondary" type="reset">重置</button></div>
        </div>
      </form>
      <div id="records" aria-live="polite"></div>
    </section>`;
  const form = document.querySelector('#filters');
  for (const [key, value] of Object.entries(filters)) form.elements[key].value = value;
  form.addEventListener('submit', event => {
    event.preventDefault();
    focusedProperty = undefined;
    filters = Object.fromEntries(new FormData(form));
    renderRecords();
  });
  form.addEventListener('reset', () => {
    focusedProperty = undefined;
    filters = {};
    renderRecords();
  });
  window.TobFilters.refresh(main);
  renderRecords();
}

function renderRecords() {
  const keyword = (filters.keyword || '').trim().toLowerCase();
  const matches = ledgerProperties().filter(p => (!keyword || (p.name + p.id).toLowerCase().includes(keyword)) &&
    ['org', 'region', 'use'].every(key => !filters[key] || filters[key] === p[key]));
  const formal = matches.filter(p => p.state === '正式').flatMap(p => p.taxes);
  const count = state => matches.filter(p => p.state === state).length;
  const excluded = count('暂估') + count('未计算') + count('已过期') + count('待复核');
  const value = sum => matches.length ? money(sum) : '-';
  const officialValue = sum => formal.length ? money(sum) : '-';
  document.querySelector('#summary').innerHTML = `
    <section class="metrics" aria-label="当前筛选范围汇总">
      ${metric('应税房产', matches.length, '含免税房产', 'building-2')}
      ${metric('计税原值（元）', value(total(matches, 'value')), '当前筛选范围', 'layers-2')}
      ${metric('优惠前税额（元）', officialValue(total(formal, 'gross')), '仅统计本期正式结果', 'receipt-text')}
      ${metric('最终应纳额（元）', officialValue(due(formal)), formal.length ? '正式结果减免合计 ' + money(total(formal, 'relief')) + ' 元' : '当前范围无正式结果', 'landmark')}
    </section>
    <div class="summary-note">${icon('info')}<span>正式税额汇总未纳入 ${number(excluded)} 项（暂估 ${number(count('暂估'))}、未计算 ${number(count('未计算'))}、已过期 ${number(count('已过期'))}${count('待复核') ? '、待复核 ' + number(count('待复核')) : ''}）。</span></div>`;
  const rows = matches.map(p => {
    let amount = p.taxes.length ? displayMoney(due(p.taxes)) : '<span class="muted">-</span>';
    if (p.state === '已过期') amount = '<span class="muted">' + amount + '</span><small class="cell-note">历史金额</small>';
    const marker = p.state === '正式' && due(p.taxes) === 0 ? tag('免税', 'success') : tag(p.state, stateTones[p.state]);
    const risk = p.risk ? `<a href="${route(p, 'risk')}" aria-label="查看${p.name}风险">${riskTag(p.risk)}</a>` : riskTag();
    return row([
      number(p.id), `<a class="record-link" href="${route(p)}">${p.name}</a><small class="cell-note">${p.address}</small>`,
      p.org, p.region, p.use, '$' + amount, marker, risk,
    ], focusedProperty === p.id ? 'source-row' : '');
  }).join('');
  document.querySelector('#records').innerHTML = `
    <div class="table-content">${matches.length ?
      table(['房产编号', '房产名称', '所属主体', '地区', '使用状态', '$应纳额（元）', '结果状态', '风险'], rows, 'property-table') :
      empty('没有符合条件的房产', '请调整筛选条件，或重置后查看全部授权房产。', 'search-x')}
      <div class="record-count"><span>共 ${number(matches.length)} 条</span></div>
    </div>`;
  window.lucide.createIcons();
}

const tabs = { tax: '税额明细', risk: '风险事项', evidence: '证据资料', history: '来源与变更' };

function detail(p, tab) {
  displayedProperty = p;
  const archived = p.state === '已过期';
  const evidenceCount = number(p.evidence.length);
  const status = tag(p.state, stateTones[p.state]);
  const figure = p.taxes.length ? money(due(p.taxes)) : '-';
  const facts = `<div class="fact-strip">
    <div><span>所属主体</span><strong>${p.org}</strong></div>
    <div><span>房产地址</span><strong>${p.region} · ${p.address}</strong></div>
    <div><span>使用状态</span><strong>${p.use}</strong></div>
    <div><span>计税原值（元）</span><strong>${displayMoney(p.value)}</strong></div>
  </div>`;
  main.innerHTML = `
    <nav class="breadcrumbs" aria-label="面包屑"><a href="#ledger">应税房产台账</a>${icon('chevron-right')}<span>房产详情</span></nav>
    <header class="page-heading detail-heading">
      <div class="title-group"><a class="back-link" href="#ledger" aria-label="返回应税房产台账">${icon('arrow-left')}</a>
        <div><h1>${p.name}</h1><p class="tabular">${p.id}</p></div>
      </div>
      <div class="heading-actions">
        <span class="period">${icon('calendar-days')}${number(year)}</span>
        <a class="btn btn-secondary" href="#events/${p.id}">${icon('history')}原值变更</a>
        <a class="btn btn-primary" href="#calculate/${p.id}">${icon('calculator')}两税测算</a>
        <a class="btn btn-secondary" href="#tax-cases/by/property">查看相关示例</a>
        <a class="btn btn-secondary" href="#assets/${p.id}">查看总台账登记</a>
      </div>
    </header>
    <section class="surface detail-summary" aria-label="房产概况">
      <div class="detail-amount">
        <div><div class="amount-label">${archived ? '历史应纳额' : '两税应纳额'}（元） ${status}</div>
          <strong class="tabular">${figure}</strong></div>
        <div class="version"><span>测算版本</span><b class="tabular">${p.version}</b></div>
      </div>
      ${facts}
    </section>
    ${archived ? `<div class="notice notice-warning">${icon('triangle-alert')}<div><strong>测算结果已过期</strong>
      <p>${p.resultReason ? demoEsc(p.resultReason) + '。' : '原值已更新。'}历史税额用于追溯，未纳入本期正式汇总。</p></div><a class="btn btn-secondary" href="#versions/${p.id}">查看重算信息</a></div>` : ''}
    <nav class="tabs" aria-label="房产详情视图">${Object.entries(tabs).map(([key, label]) =>
      `<a href="${route(p, key)}" ${key === tab ? 'aria-current="page"' : ''}>${label}${key === 'risk' ? '<span>' + number(p.risk ? 1 : 0) + '</span>' : key === 'evidence' ? '<span>' + evidenceCount + '</span>' : ''}</a>`).join('')}</nav>
    <div id="detail-content">${({ tax: taxPanel, risk: riskPanel, evidence: evidencePanel, history: historyPanel })[tab](p)}</div>`;
}

function taxPanel(p) {
  const headers = ['税种', '空间 / 用途', '计税方式', '$优惠前（元）', '$减免（元）', '$应纳（元）'];
  const rows = p.taxes.map(tax => row([tax.name, tax.scope, tax.method, '$' + displayMoney(tax.gross), '$' + displayMoney(tax.relief), '$' + displayMoney(tax.gross - tax.relief)])).join('');
  const sums = row(['合计', '-', '-', '$' + displayMoney(total(p.taxes, 'gross')), '$' + displayMoney(total(p.taxes, 'relief')), '$' + displayMoney(due(p.taxes))]);
  const exemption = p.evidence.includes('exemption');
  const reliefKey = exemption ? 'exemption' : 'relief';
  return `<section class="surface panel">
    <div class="panel-heading"><div><h2>两税测算明细</h2><p class="tabular">${period} · ${p.state === '已过期' ? '历史结果' : '按计税空间展示'}</p></div>
      ${p.taxes.length ? '<button type="button" class="btn btn-secondary" data-evidence="policy">' + icon('file-text') + '查看规则依据</button>' : ''}</div>
    ${p.taxes.length ? table(headers, rows + sums, 'tax-table') : empty('尚未生成税额', p.risk ? '适用计税参数缺失，请查看风险事项了解原因。' : '房产已纳入应税台账，尚无两税测算结果。')}
    ${!p.taxes.length && p.risk ? `<a class="panel-action" href="${route(p, 'risk')}">查看风险原因 ${icon('arrow-right')}</a>` : ''}
    ${p.intake ? `<div class="inline-note">${icon('file-text')}<button type="button" class="link-button" data-evidence="intake">查看导入与准入依据</button></div>` : ''}
    <div class="intake-actions property-related">
      <a href="#versions/${p.id}">结果版本</a><a href="#package/${p.id}">地方政策包</a>
      <a href="#relief/${p.id}">行业优惠</a><a href="#scenario/${p.id}">经营方案</a><a href="#export/${p.id}">导出设置</a>
    </div>
    ${exemption || p.evidence.includes('relief') ?
      `<div class="inline-note">${icon('info')}<span>${exemption ? '两税免税，资格有效期为 2026-07-01 至 2026-12-31。' : '城镇土地使用税本期减征 2,400.00 元。'}</span>
      <button type="button" class="link-button" data-evidence="${reliefKey}">查看${exemption ? '免税' : '减征'}依据</button></div>` : ''}
    ${p.state === '暂估' ? `<div class="inline-note">${icon('info')}<span>当前结果为暂估，优惠资料待复核。</span><a href="${route(p, 'risk')}">查看风险事项</a></div>` : ''}
  </section>`;
}

function riskPanel(p) {
  const r = p.risk;
  return `<section class="surface panel"><div class="panel-heading"><div><h2>风险事项</h2><p>查看风险原因、影响和解除条件。</p></div></div>
    ${r ? `<div class="risk-item"><div class="risk-heading"><h3>${r.title}</h3>${riskTag(r)}${tag(r.status)}</div>
      <dl class="data-list"><dt>规则编号</dt><dd>${number(r.code)}</dd><dt>触发原因</dt><dd>${r.reason}</dd>
      <dt>影响与限制</dt><dd>${r.impact}</dd><dt>解除条件</dt><dd>${r.action}</dd></dl>
      <div class="intake-actions">${p.evidence.includes(r.evidence) ? `<button type="button" class="btn btn-secondary" data-evidence="${r.evidence}">${icon('files')}查看关联依据</button>` : ''}
      <a class="btn btn-secondary" href="#risks/${p.id}">查看处理记录</a></div></div>`
      : empty('当前没有待处理的风险', '本条示例记录没有待处理或待复核事项。', 'shield-check')}
  </section>`;
}

function evidencePanel(p) {
  const rows = p.evidence.map((key, index) => {
    const [name, source] = evidenceDefinitions[key];
    return row([number(p.id + '-E' + (index + 1)), name, source, '<button type="button" class="link-button" data-evidence="' + key + '" aria-label="查看' + name + '">查看</button>']);
  }).join('');
  return `<section class="surface panel"><div class="panel-heading"><div><h2>证据资料</h2><p>查看本房产已关联的资料和规则依据。</p></div></div>
    ${table(['资料编号', '资料名称', '来源', '操作'], rows, 'evidence-table')}</section>`;
}

function historyPanel(p) {
  const changes = p.changes || [];
  return `<section class="surface panel"><div class="panel-heading"><div><h2>数据来源与变更</h2><p>追溯当前采用值及已确认的变更。</p></div></div>
    <div class="inline-note">${icon('database')}<span>${p.intake ? '原值采用自候选房产的确认记录。' : '原值来自企业资产台账。'}</span><button type="button" class="link-button" data-evidence="${p.intake ? 'intake">查看导入与准入记录' : 'asset">查看资产卡片'}</button></div>
    ${p.intake ? sourceLinks(p.intake) : ''}
    ${changes.length ? table(['确认日期', '事项', '变更说明', '操作'],
      changes.map(([date, title, description, evidence]) => row([number(date), title, description, '<button type="button" class="link-button" data-evidence="' + evidence + '">查看依据</button>'])).join(''), 'history-table') :
      '<p class="muted">当前没有已记录的变更。</p>'}</section>`;
}

function evidenceText(p, key) {
  switch (key) {
    case 'asset': return '采用原值 ' + money(p.value) + ' 元。建筑面积 ' + p.floor + ' 平方米，计税土地面积 ' + p.land + ' 平方米。';
    case 'lease': return p.use === '混合使用' ? '租赁范围为 4–6 层。1–3 层仍由企业自用。' : '示例租赁范围为整栋，涵盖本期测算期间。';
    case 'relief': return '本期城镇土地使用税减征 2,400.00 元，已计入结果 ' + p.version + '。';
    case 'exemption': return '两税免税资格已确认，有效期 2026-07-01 至 2026-12-31。本期两税应纳额为 0.00 元。';
    case 'change': return '2026-10-12 确认原值变更，由 6,400,000.00 元变为 7,200,000.00 元。旧结果 V1 保留，等待重新测算。';
    default: return p.taxes.length ? '规则快照绑定测算版本 ' + p.version + '，适用期间为 ' + period + '。计税方式在对应税额明细行展示。' : '当前没有可用的规则快照。适用期间的土地使用税单位税额仍缺失。';
  }
}

function openViewer(title, body) {
  viewer.innerHTML = `<div class="dialog-head"><h2 id="viewer-title">${title}</h2><form method="dialog"><button class="icon-btn" aria-label="关闭">${icon('x')}</button></form></div>
    <div class="dialog-body">${body}</div><form method="dialog" class="dialog-foot"><button class="btn btn-secondary">关闭</button></form>`;
  window.lucide.createIcons();
  viewer.showModal();
}

let previousRoute;

function renderRoute() {
  const [mode, id, key, stepNumber] = location.hash.slice(1).split('/');
  if (viewer.open) viewer.close();
  const tab = Object.hasOwn(tabs, key) ? key : 'tax';
  const previousId = displayedProperty?.id;
  displayedProperty = undefined;
  const intakeRoute = mode === 'intake' || mode === 'candidate';
  renderDemoNav(mode);
  if (id === 'case') {
    renderTaxTrail(mode, key, stepNumber);
    window.scrollTo(0, 0);
  } else if (Object.hasOwn(demoViews, mode)) {
    renderDemo(mode, id, key);
    window.scrollTo(0, 0);
  } else if (intakeRoute) {
    renderIntake(mode, id, key);
    window.scrollTo(0, 0);
    main.querySelector('.import-table .source-row')?.scrollIntoView({ block: 'nearest' });
  } else if (mode === 'property') {
    const p = ledgerProperties().find(item => item.id === id);
    if (p) {
      detail(p, tab);
      document.title = p.name + ' · 艾优房';
      if (previousId === p.id) main.querySelector('.tabs [aria-current="page"]').focus({ preventScroll: true });
      else window.scrollTo(0, 0);
    } else {
      main.innerHTML = `<section class="surface panel access-empty">${empty('无法查看该房产', '请返回台账查看当前授权范围内的房产。', 'lock-keyhole')}<a href="#ledger">返回应税房产台账</a></section>`;
      document.title = '房产详情 · 艾优房';
    }
  } else {
    focusedProperty = id === 'focus' && ledgerProperties().find(p => p.id === key)?.id;
    if (focusedProperty) filters = { keyword: focusedProperty };
    ledger();
    document.title = '应税房产台账 · 艾优房';
    if (focusedProperty) main.querySelector('.source-row .record-link')?.focus();
    else if (previousRoute === 'property') window.scrollTo(0, currentLedgerScroll);
  }
  previousRoute = mode;
  window.lucide.createIcons();
}

main.addEventListener('click', event => {
  if (event.target.closest('a[href^="#property/"]') && !displayedProperty) currentLedgerScroll = window.scrollY;
  const evidence = event.target.closest('[data-evidence]')?.dataset.evidence;
  if (evidence && displayedProperty?.evidence.includes(evidence)) {
    const [title, source] = evidenceDefinitions[evidence];
    const description = evidence === 'intake' ? intakeEvidence(displayedProperty) : `<p>${evidenceText(displayedProperty, evidence)}</p>`;
    openViewer(title, `<p class="muted">${displayedProperty.name} · ${source} · 示例资料</p>${description}`);
  }
});

viewer.addEventListener('click', event => {
  if (event.target === viewer) viewer.close();
});

const sidebarToggle = document.querySelector('.side-toggle');
sidebarToggle.addEventListener('click', () => {
  const collapsed = document.body.classList.toggle('sidebar-collapsed');
  const label = collapsed ? '展开侧边栏' : '收起侧边栏';
  sidebarToggle.setAttribute('aria-expanded', String(!collapsed));
  sidebarToggle.setAttribute('aria-label', label);
  sidebarToggle.innerHTML = icon(collapsed ? 'panel-left-open' : 'panel-left-close') + '<span>' + label + '</span>';
  window.lucide.createIcons();
});

window.addEventListener('hashchange', renderRoute);
renderRoute();
