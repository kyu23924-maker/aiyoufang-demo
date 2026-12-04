const assetRegisterTitle = '房产与土地总台账';
const assetRegisterViews = {
  all: { label: '全部资产', matches: () => true },
  tax: { label: '已确认应税房产', matches: asset => assetScopes[asset.status].tax },
  proxy: { label: '代缴', matches: asset => asset.status === 'proxy' },
  other: { label: '其他房产', matches: asset => asset.type === '房产' && !assetScopes[asset.status].tax && asset.status !== 'proxy' },
  land: { label: '土地', matches: asset => asset.type === '土地' },
};

const assetLink = (asset, label = asset.name, fromCase) =>
  `<a class="record-link" href="#assets/${asset.id}${fromCase ? '/' + fromCase : ''}">${demoEsc(label)}</a>`;
const assetScopeTag = asset => tag(assetScopes[asset.status].label, assetScopes[asset.status].tone);
const assetLabelTags = (asset, showScope = false) => (asset.labels || [])
  .filter(label => showScope || label !== assetScopes[asset.status].label)
  .map(label => tag(demoEsc(label), 'info')).join('');
const assetResult = asset => demoEsc(asset.result || '见场景明细');

function businessRegisterAssets() {
  const actual = ledgerProperties().map(property => {
    const propertyTaxes = property.taxes.filter(tax => tax.name === '房产税');
    const exempt = propertyTaxes.length && propertyTaxes.every(tax => tax.gross > 0 && tax.relief === tax.gross);
    return {
      id: property.id, name: property.name, type: '房产', use: property.use, owner: property.org,
      relation: '本企业持有', status: exempt ? 'exempt' : 'confirmed', result: property.state,
      source: '原型业务台账', businessHref: 'property/' + property.id + '/tax',
      evidenceHref: 'property/' + property.id + '/evidence',
      measures: [['计税原值（元）', property.value], ['土地面积（平方米）', property.land]],
    };
  });
  const candidates = (intakeState.phase === 'committed' ? intakeRows : []).flatMap(item => {
    const outcome = intakeRecord(item.id).decision?.outcome;
    if (outcome === 'admit') return [];
    return [{
      id: item.id, name: item.name, type: '房产', use: item.use,
      status: { exclude: 'excluded', review: 'review' }[outcome] || 'pending',
      owner: outcome === 'review' || !item.taxpayerVerified ? undefined : item.org,
      relation: '候选来源', result: '未计算',
      source: '已导入候选房产', businessHref: 'candidate/' + item.id,
      note: item.scopeEvidence,
    }];
  });
  return [...actual, ...candidates];
}

function registerAssets() {
  const business = businessRegisterAssets();
  return [...business, ...caseAssetRecords.filter(asset => !findBusinessAsset(asset, business))];
}

function findBusinessAsset(example, assets) {
  return example && assets.find(record => record.id === example.ledgerId || record.id === example.candidateId);
}

function registerCaseLinks(asset) {
  const example = caseAssetsById[asset.id] || caseAssetRecords.find(record => record.ledgerId === asset.id || record.candidateId === asset.id);
  return example ? casesForAsset(example) : [];
}

function registerResultRoute(item) {
  const result = item.steps.findLastIndex(step => step.tables.some(data => data.rows.some(cells =>
    cells.some(cell => cell && typeof cell === 'object' && Number.isFinite(cell.amount)))));
  return taxCaseRoute(item, result >= 0 ? result : item.steps.length - 1);
}

function assetRegisterTabs(view, assets) {
  return `<nav class="tabs asset-register-tabs" aria-label="总台账范围">${Object.entries(assetRegisterViews).map(([id, entry]) =>
    `<a href="#assets${id === 'all' ? '' : '/' + id}" ${id === view ? 'aria-current="page"' : ''}>${entry.label}<span>${number(assets.filter(entry.matches).length)}</span></a>`).join('')}</nav>`;
}

function assetRegisterRow(asset) {
  const cases = registerCaseLinks(asset);
  const search = [asset.name, asset.id, asset.use, asset.owner, asset.actor, ...cases.map(item => item.id + ' ' + item.name)].join(' ');
  return `<tr data-register-row data-register-id="${asset.id}" data-search="${demoEsc(search)}"
    data-source="${demoEsc(asset.source)}" data-scope="${demoEsc(assetScopes[asset.status].label)}">
    <td>${assetLink(asset)}<small class="cell-note tabular">${asset.id} · ${asset.type}</small></td>
    <td>${demoEsc(asset.use)}<small class="cell-note">${demoEsc(asset.relation)}</small></td>
    <td><div class="asset-tags">${assetScopeTag(asset)}${assetLabelTags(asset)}</div></td>
    <td>${assetResult(asset)}</td>
    <td>${demoEsc(asset.source)}${cases.length ? `<small class="cell-note">场景 ${cases.map(item => item.id).join('、')}</small>` : ''}</td>
    <td>${assetLink(asset, '查看详情')}</td></tr>`;
}

function renderAssetRegister(view, key) {
  const all = registerAssets();
  const linkedCase = view === 'for' ? taxCases.find(item => item.id === key) : undefined;
  const focused = view === 'focus' ? all.find(asset => asset.id === key) || findBusinessAsset(caseAssetsById[key], all) : undefined;
  const tab = Object.hasOwn(assetRegisterViews, view) ? view : 'all';
  const records = all.filter(asset => assetRegisterViews[tab].matches(asset) &&
    (!linkedCase || registerCaseLinks(asset).includes(linkedCase)));
  return demoHeader(assetRegisterTitle, '查找已确认应税、代缴、待核、排除的房产以及单独登记的土地。',
    demoLink('ledger', '应税房产台账') + demoLink('tax-cases', '税种计算示例')) +
    assetRegisterTabs(tab, all) +
    `<section class="surface panel asset-register-panel" aria-label="资产记录">
      ${linkedCase ? `<div class="panel-heading"><div><h2>${demoEsc(linkedCase.name)}</h2><p>场景 ${linkedCase.id} 的关联资产</p></div><div class="heading-actions">${demoLink(taxCaseRoute(linkedCase), '返回该场景')}${demoLink('assets', '查看全部资产')}</div></div>` : ''}
      <form class="query-panel" id="asset-register-filter" data-focus="${focused?.id || ''}" data-query-panel>
        <div class="query-fields">
          <label class="query-field"><span class="query-label">资产</span><input class="control" name="keyword" placeholder="搜索名称、编号或场景"></label>
          ${select('scope', '登记状态', '全部状态', [...new Set(records.map(asset => assetScopes[asset.status].label))])}
          ${select('source', '记录来源', '全部来源', [...new Set(records.map(asset => asset.source))])}
          <div class="query-actions"><button class="btn btn-primary" type="submit">查询</button><button class="btn btn-secondary" type="reset">重置</button></div>
        </div>
      </form>
      <div class="asset-register-count muted" role="status">共 ${focused ? 1 : records.length} 条资产记录</div>
      ${table(['资产名称', '用途与关系', '登记状态', '税额或计算状态', '记录来源', '操作'], records.map(assetRegisterRow).join(''), 'asset-register-table')}
      <div id="asset-register-empty" ${records.length ? 'hidden' : ''}>${empty('没有符合条件的资产', '可调整查询条件或查看全部资产。', 'search-x')}</div>
    </section>`;
}

function filterAssetRegister(filters) {
  const key = (filters.keyword || '').trim().toLowerCase();
  const records = [...main.querySelectorAll('[data-register-row]')];
  for (const record of records) {
    record.hidden = !record.dataset.search.toLowerCase().includes(key) ||
      Boolean(filters.scope && filters.scope !== record.dataset.scope) ||
      Boolean(filters.source && filters.source !== record.dataset.source);
  }
  const count = records.filter(record => !record.hidden).length;
  main.querySelector('.asset-register-count').textContent = '共 ' + count + ' 条资产记录';
  main.querySelector('#asset-register-empty').hidden = count > 0;
  main.querySelector('.asset-register-table').hidden = count === 0;
}

function renderRegisterDetail(id, fromCase) {
  const example = caseAssetsById[id];
  const registers = registerAssets();
  const asset = registers.find(record => record.id === id) || findBusinessAsset(example, registers);
  if (!asset) return demoHeader('找不到该资产', '请从总台账重新进入。', demoLink('assets', '返回总台账', true));
  const links = registerCaseLinks(asset);
  const returnCase = links.find(item => fromCase?.startsWith(item.id + '-'));
  const returnIndex = returnCase ? Math.max(0, Number(fromCase.split('-')[1]) - 1) : 0;
  const returnHref = returnCase?.steps[returnIndex] ? taxCaseRoute(returnCase, returnIndex) : '';
  const calculations = asset.status === 'proxy' && links[0] ? demoLink(taxCaseRoute(links[0], 1), '查看代缴计算', true) : '';
  const actions = calculations + (asset.businessHref ? demoLink(asset.businessHref, '打开业务记录', true) : '') +
    (returnHref ? demoLink(returnHref, '返回场景步骤') : '') + demoLink('assets/focus/' + asset.id, '在总台账定位');
  const facts = [
    ['资产编号', demoNum(asset.id)], ['资产类型', demoEsc(asset.type)], ['使用情况', demoEsc(asset.use)],
    ['资产关系', demoEsc(asset.relation)], ['登记状态', assetScopeTag(asset)], ['记录来源', demoEsc(asset.source)],
  ];
  if (asset.owner) facts.push([asset.type === '土地' ? '权利主体' : '产权人', demoEsc(asset.owner)]);
  if (asset.actor) facts.push([asset.status === 'proxy' ? '实际使用人与代缴人' : '实际使用人', demoEsc(asset.actor)]);
  if (asset.period) facts.push(['适用期间', demoEsc(asset.period)]);
  if (asset.related?.length) facts.push(['关联资产', asset.related.map(link => assetLink(caseAssetsById[link])).join('、')]);
  if (asset.id === 'EX-14') facts.push(['关联宗地', assetLink(caseAssetsById['EX-14-L'])]);
  const inputs = [['税额或计算状态', assetResult(asset)], ...(asset.measures || []).map(([label, value]) =>
    [demoEsc(label), typeof value === 'number' ? demoNum(value.toLocaleString('zh-CN')) : demoEsc(value)])];
  const evidence = asset.evidence ? `<ul class="evidence-checks">${asset.evidence.map(item => `<li>${demoEsc(item)}</li>`).join('')}</ul>` : '';
  return demoHeader(demoEsc(asset.name), asset.status === 'proxy' ? '第三方房产的代缴记录' : '查看资产登记、税额状态和来源。', actions, ['assets', assetRegisterTitle]) +
    (asset.labels?.length ? `<div class="asset-detail-tags asset-tags">${assetLabelTags(asset, true)}</div>` : '') +
    demoPanel('资产登记', demoFacts(facts) + (asset.note ? demoNote(demoEsc(asset.note)) : '')) +
    demoPanel('计税信息', demoFacts(inputs)) +
    (evidence ? demoPanel('登记与代缴依据（示例）', evidence) : '') +
    (asset.evidenceHref ? demoPanel('依据材料', demoLink(asset.evidenceHref, '打开业务依据')) : '') +
    (links.length ? demoPanel('关联业务场景', demoTable(['场景', '示例入口', '结果'], links.map(item =>
      [`${demoNum(item.id)} · ${demoEsc(item.name)}`, `<a href="#${taxCaseRoute(item)}">查看操作流程</a>`,
        `<a href="#${registerResultRoute(item)}">查看计算或处理结果</a>`]))) : '');
}

function caseAssetPanel(item, index) {
  const records = assetsForCase(item.id);
  const business = businessRegisterAssets();
  const fromCase = item.id + '-' + (index + 1);
  return demoPanel('本场景关联资产', `<div class="asset-case-list">${records.map(example => {
    const asset = findBusinessAsset(example, business) || example;
    return `<div class="asset-case-entry"><div>${assetLink(asset, asset.name, fromCase)}
      <small class="cell-note tabular">${asset.id} · ${demoEsc(asset.use)}</small></div>
      <div class="asset-tags">${assetScopeTag(asset)}${assetLabelTags(asset)}</div></div>`;
  }).join('')}</div>`, '', demoLink('assets/for/' + item.id, '在总台账查看'));
}

demoViews.assets = {
  title: assetRegisterTitle,
  render(id, key) {
    if (id && !Object.hasOwn(assetRegisterViews, id) && id !== 'for' && id !== 'focus') return renderRegisterDetail(id, key);
    return renderAssetRegister(id, key);
  },
  afterRender() {
    const form = main.querySelector('#asset-register-filter');
    if (!form) return;
    form.elements.keyword.value = form.dataset.focus;
    filterAssetRegister({ keyword: form.dataset.focus });
  },
};

document.addEventListener('submit', event => {
  if (event.target.id !== 'asset-register-filter') return;
  event.preventDefault();
  filterAssetRegister(Object.fromEntries(new FormData(event.target)));
});
document.addEventListener('reset', event => {
  if (event.target.id === 'asset-register-filter') filterAssetRegister({});
});
