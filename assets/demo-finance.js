const samplePeriod = '2026-07 至 2026-09';
const amountField = (key, label, value, required = true) =>
  demoInput(key, label, value, { type: 'number', min: 0, step: '0.01', required });
const monthField = (key, label, value, required = true) => demoInput(key, label, value, { type: 'month', required });
const sampleAssetHeader = (title, p, view, actions = '', subtitle = '') =>
  demoHeader(title, subtitle || p.name + ' · ' + p.id, demoAssetPicker(view, p.id) + actions, ['property/' + p.id + '/tax', p.name]);
const demoTabs = (view, id, current, options) => `<nav class="tabs" aria-label="页面视图">${options.map(([key, label]) =>
  `<a href="#${view}/${id}/${key}" ${key === current ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav>`;
const shownMoney = value => value === null || value === undefined ? '<span class="muted">未计算</span>' : displayMoney(value);

demoViews.events = { title: '计税原值与变更事件', render(id) {
  const p = demoProperty(id);
  if (!p) return demoMissing();
  const events = demo.events.filter(event => event.asset === p.id);
  const eventTypes = ['请选择', '装修', '附属设备', '设备替换', '土地及开发成本', '改扩建', '地下建筑', '拆除', '会计差错更正'];
  const form = demoForm('event', p.id,
    demoSelect('type', '事件类型', [['', eventTypes[0]], ...eventTypes.slice(1)], '', true) +
    amountField('amount', '事件价款（元）', '') +
    monthField('effective', '确认的应税起始月', '') +
    demoTextarea('basis', '确认依据', '', true), '保存草稿');
  return sampleAssetHeader(this.title, p, 'events', demoLink('versions/' + p.id, '查看结果版本')) +
    demoPanel('原值与记录', demoFacts([['采用原值（元）', displayMoney(p.value)], ['结果版本', demoNum(p.version)], ['结果状态', tag(p.state, stateTones[p.state])]]) +
      (events.length ? demoTable(['事件', '应税起始月', '$价款（元）', '依据', '结论及状态', '操作'], events.map(event =>
        [demoEsc(event.type), demoNum(event.effective), '$' + displayMoney(event.amount), demoEsc(event.basis),
          tag(event.confirmed ? '已确认计入' : '草稿', event.confirmed ? 'success' : 'neutral'),
          event.confirmed ? `<a href="#versions/${p.id}">查看版本</a>` :
            event.type === '附属设备' ? demoAction('confirmEvent', event.id, '确认计入') : '<span class="muted">需核对计税口径</span>']))
        : empty('暂无本次演示记录的变更事件', '可录入一条事件并保存草稿。', 'history'))) +
    demoPanel('录入变更事件', demoNote('本原型可用自用房产的附属设备示例演示确认计入与重算，其他事件可先保存草稿。') + form);
}};

demoForms.event = (id, data, form) => {
  const property = demoProperty(id);
  if (!property || !data.type || !data.effective || !data.basis.trim() || !(Number(data.amount) > 0)) {
    demoError(form, '请填写事件类型、正数价款、应税起始月和确认依据。'); return;
  }
  demo.events.push({ id: 'SJ-' + (demo.events.length + 1), asset: id, type: data.type,
    amount: Number(data.amount), effective: data.effective, basis: data.basis.trim(), confirmed: false });
  commitDemo();
  demoMessage('草稿已保存，尚未计入税基。');
};
demoActions.confirmEvent = id => {
  const event = demo.events.find(item => item.id === id);
  const p = event && demoProperty(event.asset);
  if (!event || event.confirmed || event.type !== '附属设备' || !p) return;
  if (p.use !== '自用') {
    openViewer('先核对空间分摊', '<p>此房产的使用状态不是整栋自用。需要确认设备归属空间及采用份额后，才能在原型中演示计入。</p>');
    return;
  }
  if (event.effective <= '2026-09') markDemoStale(p, '已确认附属设备计入原值');
  event.delta = event.amount;
  event.confirmed = true;
  commitDemo();
  demoMessage('事件已确认。涉及本期的旧结果已标为过期。');
};

demoViews.calculate = { title: '房产税与城镇土地使用税测算', render(id) {
  const p = demoProperty(id);
  if (!p) return demoMissing();
  const rule = demo.packages[p.id]?.selected || 'GS-2026.1';
  const result = demo.results[p.id];
  const prerequisites = calcRestrictions(p);
  const facts = demoFacts([['测算期间', demoNum(samplePeriod)], ['规则包', demoNum(rule)], ['采用原值（元）', displayMoney(p.value)],
    ['计算状态', tag(p.state, stateTones[p.state])]]);
  const body = p.taxes.length ? demoTable(
    ['税种', '空间 / 用途', '方式', '$优惠前（元）', '$减免（元）', '$应纳（元）'],
    p.taxes.map(tax => [tax.name, tax.scope, tax.method, '$' + displayMoney(tax.gross), '$' + displayMoney(tax.relief), '$' + displayMoney(tax.gross - tax.relief)])) :
    empty('暂无两税测算结果', '预检会列出缺少的输入或规则。', 'calculator');
  return sampleAssetHeader(this.title, p, 'calculate', demoLink('versions/' + p.id, '查看结果版本') + demoLink('export/' + p.id, '导出设置')) +
    demoPanel('预检与测算', facts + (prerequisites.length ? demoNote(prerequisites.join('。') + '。', 'warning') : demoNote('本次按示例期间与有效规则快照进行预检。')) +
      `<div class="intake-actions">${demoAction('runCalc', p.id, p.state === '已过期' ? '按当前资料重算' : '运行预检与测算', true)}
      ${result?.state === '待复核' ? demoAction('confirmCalc', p.id, '确认测算结果') : ''}
      ${demoLink('package/' + p.id, '查看地方政策包')}</div>`) +
    demoPanel(p.state === '已过期' ? '历史税额明细' : '税额明细', body + (p.taxes.length ?
      '<div class="inline-note">应纳税额合计 ' + displayMoney(due(p.taxes)) + ' 元。</div>' : ''),
      '按税种、空间和计税方式查看。');
}};

function calcRestrictions(p) {
  const raw = properties.find(item => item.id === p.id);
  const restrictions = [];
  if (!raw?.taxes.length) restrictions.push('缺少可以绑定到本期的完整示例参数和测算快照');
  if (p.risk && p.risk.level === '高风险' && p.risk.code !== 'R-C06') restrictions.push('尚有高风险事项需要处理');
  if (p.risk?.level === '中风险') restrictions.push('相关资料待复核，结果只能作为暂估');
  return restrictions;
}

demoActions.runCalc = id => {
  const property = demoProperty(id);
  if (!property) return;
  const restrictions = calcRestrictions(property);
  if (restrictions.length) {
    openViewer('测算预检结果', `<p>${restrictions.join('。')}。</p><div class="intake-actions">${demoLink('risks/' + id, '查看风险')}${demoLink('package/' + id, '查看规则依据')}</div>`);
    return;
  }
  const raw = properties.find(item => item.id === id);
  const recorded = demo.results[id];
  const eventRows = demo.events.filter(event => event.asset === id && event.confirmed && event.effective <= '2026-09');
  const signature = JSON.stringify([demo.packages[id]?.selected, eventRows.map(event => event.id)]);
  if (recorded?.signature === signature) { demoMessage('相同输入与规则已有结果，可直接查看。'); return; }
  const archives = demo.archived[id] ||= [];
  if (!archives.some(item => item.version === property.version)) {
    archives.push({ version: property.version, due: due(property.taxes), period: samplePeriod,
      reason: recorded?.reason || '原测算结果', value: recorded?.beforeValue ?? (id === 'FC-0004' ? 6400000 : property.value) });
  }
  const rd = id === 'FC-0004' ? (property.value - 6400000) * 0.7 * 0.012 * 3 / 12 : 0;
  const increment = eventRows.reduce((sum, event) => {
    const start = Math.max(7, event.effective.startsWith('2026-') ? Number(event.effective.slice(-2)) : 7);
    return sum + event.delta * 0.7 * 0.012 * (10 - start) / 12;
  }, rd);
  const taxes = raw.taxes.map(tax => ({ ...tax,
    gross: tax.method === '从价' ? Math.round((tax.gross + increment) * 100) / 100 : tax.gross }));
  demo.results[id] = {
    state: '待复核', version: 'V' + (Math.max(...archives.map(item => Number(item.version.slice(1)) || 0)) + 1),
    taxes, signature, value: property.value, when: demoClock(), reason: recorded?.reason || '按当前示例资料重算',
  };
  commitDemo();
  demoMessage('已生成待复核版本，历史版本已保留。');
};

demoActions.confirmCalc = id => {
  if (demo.results[id]?.state !== '待复核') return;
  demo.results[id].state = '正式';
  if (demoProperty(id)?.risk?.code === 'R-C06') demo.riskWork[id] = {
    status: '已关闭', history: [[demoClock(), '已以新测算版本复核。']], materials: [],
  };
  commitDemo();
  demoMessage('已确认本次示例结果。');
};

demoViews.versions = { title: '计算版本与重算', render(id) {
  const p = demoProperty(id, 'FC-0004');
  if (!p) return demoMissing();
  const stored = demo.results[p.id];
  const history = demo.archived[p.id] || [];
  return sampleAssetHeader(this.title, p, 'versions', demoLink('calculate/' + p.id, '前往两税测算', true)) +
    demoPanel('当前记录', demoFacts([['版本', demoNum(p.version)], ['状态', tag(p.state, stateTones[p.state])],
      ['期间', demoNum(samplePeriod)], ['应纳额（元）', p.taxes.length ? displayMoney(due(p.taxes)) : '未计算']]) +
      (p.state === '已过期' ? demoNote(stored?.reason || '原值已变更。旧结果仅供追溯，等待重算。', 'warning') : '') +
      (history.length && p.taxes.length ? demoNote('与上一版本的应纳额差异 ' + displayMoney(due(p.taxes) - history.at(-1).due) + ' 元。') : '')) +
    demoPanel('历史版本与差异依据', history.length ? demoTable(['版本', '期间', '$原值（元）', '$应纳额（元）', '变动依据'],
      history.map(item => [demoNum(item.version), demoNum(item.period), '$' + displayMoney(item.value), '$' + displayMoney(item.due), demoEsc(item.reason)])) :
      empty('暂无已归档的历史版本', '生成新结果后可在这里查阅保留的原版本。', 'history'));
}};

function yearMonths(base) {
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(base + '-01T00:00:00Z');
    d.setUTCMonth(d.getUTCMonth() + i);
    return d.toISOString().slice(0, 7);
  });
}

function makeForecast(subject, base) {
  const assets = ledgerProperties().filter(p => p.org === subject.name && p.state === '正式');
  const accrued = assets.reduce((sum, p) => sum + due(p.taxes), 0);
  const months = yearMonths(base);
  const cycle = { 月度: 1, 季度: 3, 年度: 12 }[subject.cycle];
  const effective = cycle && subject.effective && subject.effective <= base;
  const monthly = Math.round(accrued / 3 * 100) / 100;
  const lines = months.map((month, i) => ({
    month, accrual: monthly, cash: effective ? ((i + 1) % cycle === 0 ? monthly * cycle : 0) : null,
  }));
  return { base, subject: subject.id, assets: assets.map(p => ({ id: p.id, name: p.name, due: due(p.taxes) })), lines, cycle: subject.cycle };
}
function budgetSubtotals(lines, basis) {
  const quarters = new Map();
  const years = new Map();
  for (const item of lines) {
    const [year, month] = item.month.split('-');
    const quarter = year + ' 年第 ' + Math.ceil(Number(month) / 3) + ' 季度';
    const amount = item[basis];
    quarters.set(quarter, (quarters.get(quarter) || 0) + amount);
    years.set(year + ' 年', (years.get(year + ' 年') || 0) + amount);
  }
  return demoTable(['期间', '归集', '$小计（元）'],
    [...quarters].map(([period, amount]) => [demoNum(period), '季度小计', '$' + displayMoney(amount)])
      .concat([...years].map(([period, amount]) => [demoNum(period), '年度小计', '$' + displayMoney(amount)])));
}
demoViews.budget = { title: '滚动十二个月预算', render(id, tab) {
  const subject = demo.subjects.find(item => item.id === (id || 'ZT-01'));
  if (!subject) return demoMissing();
  const cash = tab === 'cash';
  const history = demo.budgets.filter(item => item.subject === subject.id);
  const chosen = history.find(item => item.version === tab) || history.at(-1);
  const fact = chosen ? demoFacts([['基准月', demoNum(chosen.base)], ['预算版本', demoNum(chosen.version)],
    ['适用日历', demoEsc(chosen.cycle || '缺失')], ['来源房产数', demoNum(chosen.assets.length)]]) : '';
  const comparable = chosen && (!cash || chosen.lines[0].cash !== null);
  const labels = chosen ? ['口径', ...chosen.lines.map(item => demoNum(item.month)), '$合计（元）'] : [];
  const values = comparable ? [cash ? '现金缴款' : '权责发生', ...chosen.lines.map(item => '$' + displayMoney(cash ? item.cash : item.accrual)),
    '$' + displayMoney(chosen.lines.reduce((sum, item) => sum + (cash ? item.cash : item.accrual), 0))] : [];
  return demoHeader(this.title, '按主体确认基准月，在同一页查看税额所属月份和资金缴款月份。', demoLink('export/budget', '导出设置')) +
    demoPanel('预算条件', demoForm('budget', subject.id,
      demoSelect('subject', '主体', demo.subjects.map(item => [item.id, item.name]), subject.id, true) +
      monthField('base', '基准月', chosen?.base || ''), '生成预算') +
      demoNote('演示以已确认的季度税额推演月度预算，现金按示例缴款周期汇总。实际缴款来源待确认。')) +
    demoTabs('budget', subject.id, cash ? 'cash' : 'accrual', [['accrual', '权责发生'], ['cash', '现金缴款']]) +
    demoPanel(cash ? '现金缴款预算' : '权责发生预算', fact +
      (!chosen ? empty('尚未生成预算', '确认主体和基准月后生成。') :
        comparable ? demoTable(labels, [values]) : demoNote('缺少适用于该基准月的缴款日历。现金口径不可用，仍可查看权责。', 'warning')) +
      (cash && comparable ? `<p class="inline-note">现金峰值 ${displayMoney(Math.max(...chosen.lines.map(item => item.cash)))} 元</p>` : '')) +
    (comparable ? demoPanel('按季度和年度查看', budgetSubtotals(chosen.lines, cash ? 'cash' : 'accrual'),
      '本演示按日历季度与年度归集滚动月份，跨年口径待确认。') : '') +
    (chosen ? demoPanel('来源计算与版本', (chosen.assets.length ? demoTable(['房产', '$参考税额（元）'], chosen.assets.map(p =>
      [`<a href="#property/${p.id}/tax">${demoEsc(p.name)}</a>`, '$' + displayMoney(p.due)])) :
      empty('无可用的正式税额', '如有未计算或过期结果，请先查看测算。')) +
      (history.length ? '<div class="intake-actions">' + history.map(item => demoLink('budget/' + subject.id + '/' + item.version, item.version)).join('') + '</div>' : ''),
      '预算保留生成时的日历和来源结果。') : '');
}};
demoForms.budget = (id, data, form) => {
  const subject = demo.subjects.find(item => item.id === data.subject);
  if (!subject || !/^\d{4}-\d{2}$/.test(data.base) || !Number.isFinite(new Date(data.base + '-01').getTime())) {
    demoError(form, '请选择有效的主体和基准月。'); return;
  }
  demo.budgets.push({ ...makeForecast(subject, data.base), version: 'YS-V' + (demo.budgets.length + 1) });
  persistDemo();
  const next = '#budget/' + subject.id + '/accrual';
  if (location.hash === next) renderRoute();
  else location.hash = next;
  demoMessage('预算版本已保存。');
};

let leaseResult;
demoViews.leases = { title: '租赁价格与转租风险', render(id) {
  const p = demoProperty(id, 'FC-0002');
  if (!p) return demoMissing();
  const prior = leaseResult?.id === p.id ? leaseResult : undefined;
  return sampleAssetHeader(this.title, p, 'leases', demoLink('scenario/' + p.id, '查看经营方案')) +
    demoPanel('价格及可比条件', demoForm('lease', p.id,
      amountField('in', '原租入价（元／月）', prior?.raw.in ?? 17000, false) +
      amountField('out', '对外不含税租金（元／月）', prior?.raw.out ?? 12300) +
      amountField('fair', '市场公允租金（元／月）', prior?.raw.fair ?? 18500, false) +
      demoSelect('related', '关联关系', ['非关联方', '关联方'], prior?.raw.related || '非关联方', true) +
      demoSelect('compare', '单位、面积、税口径及期间是否可比', ['已核对可比', '不可比或资料不足'], prior?.raw.compare || '已核对可比', true) +
      demoTextarea('reason', '价差说明与依据', prior?.raw.reason || ''), '检查价差') +
      demoNote('初始价格为同一期间的示例；预警阈值为 30% 的内部风控参数。')) +
    (prior ? demoPanel('价差与风险', demoFacts([['经营价差率', prior.spread], ['市场偏离率', prior.deviation]]) +
      demoNote(prior.note, prior.review ? 'warning' : 'info') + (prior.review ? '<div class="intake-actions">' + demoLink('risks/' + p.id, '查看复核事项') + '</div>' : ''),
      '经营价差按原租入价计算，市场偏离按同期市场公允租金计算。') : '');
}};
demoForms.lease = (id, data) => {
  const comparable = data.compare === '已核对可比';
  const ratios = [data.in, data.fair].map(base => comparable && Number(base) > 0 ? (Number(data.out) - Number(base)) / Number(base) : null);
  const fmt = value => value === null ? '未计算' : demoNum((value * 100).toFixed(2) + '%');
  const [spread, deviation] = ratios;
  let note = '已显示可计算的价格差异。';
  let review = false;
  if (data.related === '关联方' && (deviation === null || Math.abs(deviation) > 0.3)) {
    note = '关联方市场价缺失、不可比或超出阈值，需专业复核。'; review = true;
  } else if (deviation === null || spread === null) note = '存在零值、缺失或不可比价格，不计算对应比率。请核对并补资料。';
  else if (deviation < -0.3) { note = data.reason.trim()
    ? '低价超过阈值。请在复核中核对已提供的理由及证据。'
    : '低价超过阈值且未填写理由，请补资料并复核。'; review = true; }
  else if (Math.abs(spread) > 0.3 || deviation > 0.3) note = '经营价差或高价偏离超过内部阈值，作经营提示。';
  leaseResult = { id, raw: data, spread: fmt(spread), deviation: fmt(deviation), note, review };
  if (review) {
    demo.riskWork[id] ||= { status: '待处理', materials: [], history: [] };
    demo.riskWork[id].lease = note;
    persistDemo();
  }
  renderRoute();
};

demoViews.scenario = { title: '经营方案与状态变化', render(id) {
  const p = demoProperty(id, 'FC-0005');
  if (!p) return demoMissing();
  const result = demo.scenarios[p.id];
  return sampleAssetHeader(this.title, p, 'scenario', demoLink('cross/' + p.id, '查看跨税种结果')) +
    demoPanel('基准与目标方案', demoFacts([['基准房产', demoEsc(p.name)], ['基准状态', p.use], ['业务期间', demoNum(samplePeriod)]]) +
      demoForm('scenario', p.id, demoSelect('use', '目标经营状态', [['', '请选择'], '自用', '出租', '空置', '免租', '混合使用'], result?.use || '', true) +
      demoInput('effective', '状态生效日期', result?.effective, { type: 'date', required: true }) +
      amountField('revenue', '经营收入（元）', result?.revenue ?? '', false) + amountField('cost', '经营成本（元）', result?.cost ?? '', false) +
      amountField('conversion', '转换成本（元）', result?.conversion ?? '', false) +
      demoSelect('financing', '融资影响', ['未知', '已确认无影响', '已确认有影响'], result?.financing || '未知') +
      amountField('financeCost', '已确认融资增量成本（元）', result?.financeCost ?? '', false), result ? '更新目标方案' : '复制基准并保存目标方案')) +
    (result ? demoPanel('方案对比', demoTable(['比较内容', '基准', '目标'], [
      ['经营状态', p.use, demoEsc(result.use)], ['生效日期', '-', demoNum(result.effective)],
      ['经营收入（元）', '-', shownMoney(result.revenue)], ['经营成本（元）', '-', shownMoney(result.cost)],
      ['转换成本（元）', '-', shownMoney(result.conversion)], ['融资影响', '-', result.financing === '未知' ? '融资影响未计入' :
        result.financing === '已确认无影响' ? '已确认无影响' : shownMoney(result.financeCost)],
      ['税负及经营净收益', p.taxes.length ? displayMoney(due(p.taxes)) + ' 元（本期两税）' : '未计算', '查看分项，综合净收益未计算'],
    ]) + demoNote('目标方案单独保留，用于重新核对计税、优惠、证据、税源和风险。详细净收益口径待确认。') +
      `<div class="intake-actions">${demoLink('leases/' + p.id, '租赁价格检查')}${demoLink('cross/' + p.id, '跨税种明细', true)}</div>`) : '');
}};
demoForms.scenario = (id, data, form) => {
  if (data.financing === '已确认有影响' && data.financeCost === '') {
    demoError(form, '已确认存在融资影响时，请填写已确认的增量成本。'); return;
  }
  const amount = key => data[key] === '' ? null : Number(data[key]);
  demo.scenarios[id] = { use: data.use, effective: data.effective, revenue: amount('revenue'),
    cost: amount('cost'), conversion: amount('conversion'), financing: data.financing,
    financeCost: data.financing === '已确认有影响' ? amount('financeCost') : null };
  commitDemo();
  demoMessage('目标方案已保存，可继续查看分项结果。');
};

demoViews.cross = { title: '跨税种测算明细', render(id, tab) {
  const p = demoProperty(id, 'FC-0005');
  if (!p) return demoMissing();
  const scenario = demo.scenarios[p.id];
  const supported = scenario?.use === '出租' && ['FC-0001', 'FC-0005'].includes(p.id);
  const columns = { vat: '增值税', income: '企业所得税', other: '印花税及附加' };
  const view = Object.hasOwn(columns, tab) ? tab : 'vat';
  const data = view === 'vat' ? [['销售额', supported ? 60000 : null], ['销项', supported ? 5400 : null],
    ['可抵扣进项', supported ? 1200 : null], ['预缴抵减', supported ? 0 : null], ['应纳增值税', supported ? 4200 : null], ['现金缴款', supported ? 4200 : null]] :
    view === 'income' ? [['增量应纳税所得额代理值', null], ['预计当期税额增量', null]] :
      [['印花税（出租方）', null], ['印花税（承租方）', null], ['城市维护建设税', null], ['教育费附加', null], ['地方教育附加', null]];
  return sampleAssetHeader(this.title, p, 'cross', demoLink('scenario/' + p.id, '返回经营方案')) +
    demoPanel('结果可用性', demoFacts([['目标经营状态', scenario?.use || '尚未建立方案'], ['分项期间', demoNum(samplePeriod)],
      ['综合结果', tag('未计算完整', 'warning')]]) + demoNote('必要税种未计算，完整综合税负暂不可确认。', 'warning')) +
    demoTabs('cross', p.id, view, Object.entries(columns)) +
    demoPanel(columns[view], demoTable(['分项', '$金额（元）', '结果说明'], data.map(([label, value]) =>
      [label, '$' + shownMoney(value), value === null ? '参数或资格待确认' : '出租情景预设示例参数'])) +
      (view === 'income' ? demoNote('两层结果均为决策估算。企业整体参数未确认时保留未计算。') : ''));
}};
