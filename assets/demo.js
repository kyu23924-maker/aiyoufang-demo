const demoViews = {};
const demoStorageKey = 'aiyoufang-demo-v1';
const demo = {
  subjects: [
    { id: 'ZT-01', name: '云栖资产运营', code: '91620000TEST000016', cycle: '季度', effective: '2026-01', qualification: '小规模纳税人' },
    { id: 'ZT-02', name: '青屿物业管理', code: '91620000TEST000024', cycle: '', effective: '', qualification: '一般纳税人' },
  ],
  subjectHistory: [], roles: {}, events: [], results: {}, archived: {}, packages: {}, reliefs: {},
  riskWork: {}, budgets: [], scenarios: {}, exports: [], channels: {}, messages: [], policies: {},
};
try {
  const saved = JSON.parse(sessionStorage.getItem(demoStorageKey));
  if (saved && typeof saved === 'object') Object.assign(demo, saved);
} catch {
  // The demo remains usable in memory when local browsing blocks session storage.
}

const navigation = {
  enterprise: [
    ['房产管理', [['assets', '房产与土地总台账', 'list-tree'], ['ledger', '应税房产台账', 'building-2'], ['intake/import', '房产数据接入', 'file-input']]],
    ['税额与经营', [['tax-cases', '税种计算示例', 'route'], ['calculate', '两税测算', 'calculator'], ['budget', '滚动预算', 'calendar-days'], ['leases', '租赁价格与风险', 'scale'], ['scenario', '经营方案', 'git-compare-arrows']]],
    ['风险与结果', [['risks', '风险与复核', 'shield-check'], ['versions', '计算版本与重算', 'history'], ['export', '导出', 'download']]],
    ['政策与优惠', [['policy', '政策时效与影响', 'library-big'], ['package', '地方政策包', 'files'], ['relief', '行业优惠', 'badge-check']]],
    ['组织与协作', [['organizations', '主体与缴款周期', 'building-2'], ['access', '角色与流程', 'users-round'], ['integration', '飞书与钉钉', 'messages-square']]],
  ],
  platform: [['平台政策', [['maintenance', '政策规则与版本维护', 'library-big']]]],
};
const relatedNav = { property: 'ledger', candidate: 'intake', events: 'ledger', cross: 'scenario' };

function persistDemo() {
  try {
    sessionStorage.setItem(demoStorageKey, JSON.stringify(demo));
  } catch {
    // Route changes and edits still use the same in-memory state.
  }
}

function renderDemoNav(mode) {
  const active = relatedNav[mode] || mode || 'ledger';
  const context = mode === 'maintenance' ? 'platform' : 'enterprise';
  document.querySelector('#demo-context').value = context;
  const nav = document.querySelector('.side-nav');
  const scroll = nav.scrollTop;
  nav.innerHTML = navigation[context].map(([group, links]) => `<div class="side-group">
    <div class="side-caption">${group}</div>${links.map(([view, title, glyph]) =>
    `<a class="side-link" href="#${view}" aria-label="${title}" title="${title}" ${active === view.split('/')[0] ? 'aria-current="page"' : ''}>${icon(glyph)}<span>${title}</span></a>`).join('')}</div>`).join('');
  nav.scrollTop = scroll;
  document.querySelector('#demo-route-picker').innerHTML = navigation[context].map(([group, links]) =>
    `<optgroup label="${group}">${links.map(([view, title]) => `<option value="#${view}" ${active === view.split('/')[0] ? 'selected' : ''}>${title}</option>`).join('')}</optgroup>`).join('');
}

document.querySelector('#demo-context').addEventListener('change', event => {
  location.hash = event.target.value === 'platform' ? '#maintenance' : '#ledger';
});
document.querySelector('#demo-route-picker').addEventListener('change', event => { location.hash = event.target.value; });

function renderDemo(mode, id, tab) {
  const view = demoViews[mode];
  document.title = view.title + ' · 艾优房';
  main.innerHTML = view.render(id, tab);
  if (Object.hasOwn(taxCasePageNames, mode) && taxCases.some(item => item.steps.some(step => step.view === mode))) {
    const header = main.querySelector('.page-heading');
    if (header) {
      let links = header.querySelector('.heading-actions');
      if (!links) {
        links = document.createElement('div');
        links.className = 'heading-actions';
        header.append(links);
      }
      links.insertAdjacentHTML('beforeend', demoLink('tax-cases/by/' + mode, '查看相关示例'));
    }
  }
  window.TobFilters.refresh(main);
  view.afterRender?.();
}

function commitDemo() {
  persistDemo();
  renderRoute();
}

let demoMessageTimer;
function demoMessage(message) {
  const status = document.querySelector('#demo-message');
  status.textContent = message;
  status.hidden = false;
  clearTimeout(demoMessageTimer);
  demoMessageTimer = setTimeout(() => { status.hidden = true; }, 3200);
}

const demoClock = () => new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Shanghai' }).format(new Date());
const demoEsc = value => safeText(value ?? '-');
const demoNum = value => number(demoEsc(value));
const demoLink = (hash, label, primary = false, glyph) =>
  `<a class="btn btn-${primary ? 'primary' : 'secondary'}" href="#${hash}">${glyph ? icon(glyph) : ''}${label}</a>`;
const demoAction = (action, id, label, primary = false, disabled = false) =>
  `<button type="button" class="btn btn-${primary ? 'primary' : 'secondary'}" data-demo-action="${action}" data-record="${demoEsc(id)}" ${disabled ? 'disabled' : ''}>${label}</button>`;
const demoHeader = (title, subtitle, actions = '', parent) =>
  (parent ? `<nav class="breadcrumbs" aria-label="面包屑"><a href="#${parent[0]}">${parent[1]}</a>${icon('chevron-right')}<span>${title}</span></nav>` : '') +
  `<header class="page-heading"><div><h1>${title}</h1><p>${subtitle}</p></div>${actions ? '<div class="heading-actions">' + actions + '</div>' : ''}</header>`;
const demoPanel = (title, content, subtitle = '', actions = '') =>
  `<section class="surface panel demo-panel"><div class="panel-heading"><div><h2>${title}</h2>${subtitle ? '<p>' + subtitle + '</p>' : ''}</div>
    ${actions ? '<div class="heading-actions">' + actions + '</div>' : ''}</div>${content}</section>`;
const demoNote = (message, tone = 'info') =>
  `<div class="demo-note demo-note-${tone}">${icon(tone === 'warning' ? 'triangle-alert' : 'info')}<span>${message}</span></div>`;
const demoFacts = pairs => `<dl class="demo-facts">${pairs.map(([label, value]) =>
  `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
const demoSelect = (name, label, options, value, required = false) =>
  `<label class="demo-field"><span>${label}${required ? ' <span class="required">*</span>' : ''}</span>
    <select class="control" name="${name}" ${required ? 'required' : ''}>${options.map(option => {
      const [key, text] = Array.isArray(option) ? option : [option, option];
      return `<option value="${demoEsc(key)}" ${String(value) === String(key) ? 'selected' : ''}>${demoEsc(text)}</option>`;
    }).join('')}</select></label>`;
const demoInput = (name, label, value, options = {}) =>
  `<label class="demo-field"><span>${label}${options.required ? ' <span class="required">*</span>' : ''}</span>
    <input class="control ${['number', 'month', 'date'].includes(options.type) ? 'tabular' : ''}" name="${name}" type="${options.type || 'text'}" value="${demoEsc(value ?? '')}"
      ${options.required ? 'required' : ''} ${options.min !== undefined ? 'min="' + options.min + '"' : ''} ${options.step ? 'step="' + options.step + '"' : ''}
      ${options.placeholder ? 'placeholder="' + demoEsc(options.placeholder) + '"' : ''} maxlength="${options.maxlength || 60}"></label>`;
const demoTextarea = (name, label, value = '', required = false) =>
  `<label class="demo-field"><span>${label}${required ? ' <span class="required">*</span>' : ''}</span>
    <textarea class="control" name="${name}" rows="3" maxlength="240" ${required ? 'required' : ''}>${demoEsc(value)}</textarea></label>`;
const demoForm = (action, id, fields, label, extra = '') =>
  `<form class="demo-form" data-demo-form="${action}" data-record="${demoEsc(id ?? '')}">
    <div class="demo-fields">${fields}</div><p class="form-error" role="alert" hidden></p>
    <div class="heading-actions demo-submit"><button class="btn btn-primary" type="submit">${label}</button>${extra}</div></form>`;
const demoTable = (headers, values) => table(headers, values.map(cells => row(cells)).join(''), 'demo-table');
const demoProperty = (id, fallback = 'FC-0001') => ledgerProperties().find(p => p.id === (id || fallback));
const demoMissing = () => demoPanel('无法查看该记录', empty('当前没有可查看的记录', '请从授权范围内的业务记录进入。', 'lock-keyhole'), '', demoLink('ledger', '返回台账'));
const demoAssetPicker = (view, id) =>
  `<label class="demo-asset-picker"><span>房产</span><select class="control" data-demo-picker>${ledgerProperties().map(p =>
    `<option value="#${view}/${p.id}" ${p.id === id ? 'selected' : ''}>${demoEsc(p.name)}</option>`).join('')}</select></label>`;
const demoAssetLink = (p, tab) => demoLink('property/' + p.id + '/' + (tab || 'tax'), '查看房产详情');
const demoError = (form, text) => {
  const error = form.querySelector('.form-error');
  error.textContent = text;
  error.hidden = false;
};

const demoForms = {};
const demoActions = {};
document.addEventListener('submit', event => {
  const handler = demoForms[event.target.dataset.demoForm];
  if (!handler) return;
  event.preventDefault();
  const form = event.target;
  const data = Object.fromEntries(new FormData(form));
  handler(form.dataset.record, data, form);
});
document.addEventListener('click', event => {
  const control = event.target.closest('[data-demo-action]');
  if (control && !control.disabled) demoActions[control.dataset.demoAction]?.(control.dataset.record, control);
});
document.addEventListener('change', event => {
  if (event.target.matches('[data-demo-picker]')) location.hash = event.target.value;
});

function applyDemoRecord(property) {
  const current = demo.results[property.id];
  const confirmedEvents = demo.events.filter(event => event.asset === property.id && event.confirmed);
  const value = property.value + confirmedEvents.reduce((sum, event) => sum + event.delta, 0);
  const work = demo.riskWork[property.id];
  const relatedRisk = riskFor(property);
  const risk = relatedRisk && work?.status !== '已关闭' ? { ...relatedRisk, status: work?.status || relatedRisk.status } : undefined;
  return {
    ...property,
    ...(current ? { state: current.state, version: current.version, taxes: current.taxes, resultReason: current.reason } : {}),
    value, risk,
  };
}

function markDemoStale(property, reason) {
  if (!property.taxes.length) return;
  const current = demo.results[property.id];
  demo.results[property.id] = {
    state: '已过期', version: property.version, taxes: property.taxes,
    reason, beforeValue: current?.state === '已过期' ? current.beforeValue : property.value,
  };
}
