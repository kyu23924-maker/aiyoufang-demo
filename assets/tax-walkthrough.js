const taxCasePageNames = {
  intake: '房产数据接入与冲突', candidate: '候选房产与应税判断', ledger: '应税房产台账',
  property: '单项房产详情', events: '计税原值与变更', calculate: '房产税与城镇土地使用税测算',
  budget: '滚动预算', leases: '租赁价格与风险', scenario: '经营方案', cross: '跨税种测算明细',
  risks: '风险事项与复核', versions: '计算版本与重算', 'export': '预算、测算与证据导出',
  package: '单项资产地方政策包', relief: '特殊行业优惠', policy: '政策时效与影响',
  maintenance: '平台政策与版本维护', organizations: '主体与缴款周期',
};
const taxCaseRoute = (item, index = 0) =>
  item.steps[index].view + '/case/' + item.id + '/' + (index + 1);
const taxCaseGroups = [...new Set(taxCases.map(item => item.group))];

demoViews['tax-cases'] = { title: '税种计算示例', render(id, view) {
  const related = id === 'by' && Object.hasOwn(taxCasePageNames, view) ? view : null;
  const visible = related ? taxCases.filter(item => item.steps.some(step => step.view === related)) : taxCases;
  const subtitle = related ? '查看经过' + taxCasePageNames[related] + '的示例。' : '选择一个场景，用预设资料按实际业务页面顺序查看计算、跳转和异常分支。';
  return demoHeader(this.title, subtitle, related ? demoLink('tax-cases', '查看全部示例') : '') +
    `<section class="surface panel case-directory">
      <form id="case-filters" data-query-panel>
        <div class="query-fields">
          <label class="query-field"><span class="query-label">场景</span><input class="control" name="keyword" placeholder="搜索场景、税种或编号"></label>
          ${select('group', '范围', '全部场景', taxCaseGroups)}
          <div class="query-actions"><button class="btn btn-primary" type="submit">查询</button><button class="btn btn-secondary" type="reset">重置</button></div>
        </div>
      </form>
      <div class="case-search-summary muted" role="status">共 ${number(visible.length)} 个场景</div>
      ${taxCaseGroups.filter(group => visible.some(item => item.group === group)).map(group => `<section class="case-group" data-tax-group="${demoEsc(group)}">
        <h2>${demoEsc(group)}</h2>
        <div class="table-wrap tax-case-list"><table><thead><tr><th scope="col">编号</th><th scope="col">使用场景</th>
          <th scope="col">涉及税种</th><th scope="col">PRD 位置</th><th scope="col">操作</th></tr></thead>
          <tbody>${visible.filter(item => item.group === group).map(item => `<tr data-tax-case="${item.id}" data-search="${demoEsc([item.id,item.name,item.taxes,item.ref].join(' '))}">
            <td>${demoNum(item.id)}</td><td><a class="record-link" href="#${taxCaseRoute(item)}">${demoEsc(item.name)}</a>
              ${item.boundary ? '<small class="cell-note">含限制或阻断分支</small>' : ''}</td>
            <td>${demoEsc(item.taxes)}</td><td class="tabular">${demoEsc(item.ref)}</td>
            <td><a href="#${taxCaseRoute(item)}" aria-label="开始演示：${demoEsc(item.name)}">开始</a></td></tr>`).join('')}</tbody></table></div>
      </section>`).join('')}
      <div id="case-no-results" hidden>${empty('没有找到相符的场景', '试试税种名称，或重置筛选查看全部。', 'search-x')}</div>
    </section>`;
}};
function filterTaxCases(query, group) {
  const key = query.trim().toLowerCase();
  let shown = 0;
  for (const section of document.querySelectorAll('[data-tax-group]')) {
    let groupShown = 0;
    for (const row of section.querySelectorAll('[data-tax-case]')) {
      row.hidden = Boolean((group && section.dataset.taxGroup !== group) || !row.dataset.search.toLowerCase().includes(key));
      if (!row.hidden) groupShown++;
    }
    section.hidden = groupShown === 0;
    shown += groupShown;
  }
  document.querySelector('.case-search-summary').textContent = '共 ' + shown + ' 个场景';
  document.querySelector('#case-no-results').hidden = shown !== 0;
}
document.addEventListener('submit', event => {
  if (event.target.id !== 'case-filters') return;
  event.preventDefault();
  const filters = new FormData(event.target);
  filterTaxCases(filters.get('keyword'), filters.get('group'));
});
document.addEventListener('reset', event => {
  if (event.target.id === 'case-filters') filterTaxCases('', '');
});

function taxTraceTable({ title, headers, rows }) {
  return demoPanel(demoEsc(title), demoTable(headers.map(header => header.endsWith('（元）') ? '$' + demoEsc(header) : demoEsc(header)),
    rows.map(cells => cells.map(cell => {
      if (typeof cell === 'object' && cell !== null && Number.isFinite(cell.amount)) return '$' + demoNum(cell.text);
      return demoEsc(cell);
    }))), '', '');
}

function scenarioCSV(item) {
  const report = [['艾优房示例', item.name], ['范围', item.taxes], ['PRD 定位', item.ref],
    ['生成时间', demoClock()], ['用途', '仅供演示，不可作为申报结论']];
  for (const step of item.steps) for (const result of step.tables) {
    report.push([], [result.title], result.headers,
      ...result.rows.map(row => row.map(value => typeof value === 'object' ? value.amount : value)));
  }
  const csv = report.map(row => row.map(value => {
    const text = String(value ?? '');
    return '"' + text.replaceAll('"','""') + '"';
  }).join(',')).join('\r\n');
  return `<a class="btn btn-secondary" href="data:text/csv;charset=utf-8,${encodeURIComponent('\ufeff' + csv)}" download="税种计算示例-${item.id}.csv">${icon('download')}下载示例 CSV</a>`;
}

function renderTaxTrail(mode, caseId, stepNumber) {
  const item = taxCases.find(entry => entry.id === caseId);
  const index = Number(stepNumber) - 1;
  const step = item?.steps[index];
  if (!step || step.view !== mode || String(index + 1) !== stepNumber) {
    main.innerHTML = demoHeader('找不到该演示步骤', '请从示例列表重新进入。', demoLink('tax-cases', '返回示例列表', true));
    document.title = '找不到该演示步骤 · 艾优房';
    return;
  }
  const page = taxCasePageNames[step.view];
  document.title = page + ' · ' + item.name + ' · 艾优房';
  const points = item.steps.map((segment, position) =>
    `<li ${position === index ? 'class="current"' : ''}><a href="#${taxCaseRoute(item, position)}"
      ${position === index ? 'aria-current="step"' : ''}>${demoNum(position + 1)} <span>${taxCasePageNames[segment.view]}</span></a></li>`).join('');
  const previous = index ? demoLink(taxCaseRoute(item, index - 1), '上一步') : '';
  const next = index < item.steps.length - 1 ?
    demoLink(taxCaseRoute(item, index + 1), step.action, true, 'arrow-right') :
    demoLink('tax-cases', '返回示例列表', true, 'list');
  main.innerHTML = demoHeader(page, demoEsc(item.name), demoLink('tax-cases', '全部税种计算示例'), ['tax-cases', '税种计算示例']) +
    `<section class="surface panel case-trail" aria-label="演示路径"><div class="panel-heading"><div><h2>${demoEsc(item.name)}</h2>
      <p class="tabular">步骤 ${index + 1} / ${item.steps.length} · ${demoEsc(item.ref)}</p></div>
      ${tag(item.boundary ? '含限制分支' : '示例资料', item.boundary ? 'warning' : 'info')}</div>
      <ol class="case-steps">${points}</ol>
      ${demoFacts([['示例事实', demoEsc(item.sample)], ['涉及税种', demoEsc(item.taxes)]])}</section>` +
    demoPanel(demoEsc(step.action), `<p class="case-step-note">${demoEsc(step.note)}</p>`) +
    caseAssetPanel(item, index) +
    step.tables.map(taxTraceTable).join('') +
    `<div class="case-actions heading-actions">${previous}${next}${mode === 'export' ? scenarioCSV(item) : ''}</div>`;
}
