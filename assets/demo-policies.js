const policyCatalog = [
  { id: 'GS-2026.0', name: '房产持有两税基础规则（旧版示例）', region: '甘肃省', source: '示例政策库',
    publishedAt: '2025-12-20', from: '2026-01-01', to: '2026-06-30', stage: '已发布', replacedBy: 'GS-2026.1',
    notes: '历史期间保留本版绑定。' },
  { id: 'GS-2026.1', name: '房产持有两税基础规则（示例）', region: '甘肃省', source: '示例政策库',
    publishedAt: '2026-06-18', from: '2026-07-01', to: '', stage: '已发布',
    notes: '用于本期示例房产；从价调整演示参数为扣除比例 30%、税率 1.2%。' },
  { id: 'GS-2026.2', name: '房产持有两税基础规则（对照示例）', region: '甘肃省', source: '示例政策库',
    publishedAt: '2026-06-25', from: '2026-07-01', to: '', stage: '已发布',
    notes: '用于对比规则来源及版本；本演示中与 GS-2026.1 的税额参数相同。' },
  { id: 'HY-2026.1', name: '住房租赁行业优惠（示例）', region: '甘肃省', source: '示例行业规则库',
    publishedAt: '2026-06-20', from: '2026-07-01', to: '2026-12-31', stage: '已发布',
    notes: '行业和实际用途在资料确认后匹配，资格可转复核。' },
];
const demoPolicyDate = '2026-12-03';
const allPolicies = () => [...policyCatalog, ...Object.values(demo.policies)];
const policyState = entry => {
  if (entry.stage !== '已发布') return entry.stage;
  if (entry.from > demoPolicyDate) return '未生效';
  if (entry.to && entry.to < demoPolicyDate) return entry.replacedBy ? '已替代' : '已到期';
  if (entry.to && entry.to <= '2026-12-31') return '即将到期';
  return '生效中';
};
const policyTag = entry => {
  const state = policyState(entry);
  return tag(state, state === '生效中' ? 'success' : state === '即将到期' || state === '待更新' ? 'warning' : 'neutral');
};
const policyDates = item => demoNum(item.from) + ' 至 ' + (item.to ? demoNum(item.to) : '未设失效日');
const matchesPolicyPeriod = (item, region, date) =>
  item.region === region && item.from <= date && (!item.to || date <= item.to);

demoViews.package = { title: '单项资产地方政策包', render(id) {
  const p = demoProperty(id);
  if (!p) return demoMissing();
  const record = demo.packages[p.id];
  const recommended = 'GS-2026.1';
  const choices = policyCatalog.filter(entry => ['GS-2026.1', 'GS-2026.2'].includes(entry.id));
  return sampleAssetHeader(this.title, p, 'package', demoLink('policy/' + recommended, '查看政策时效')) +
    demoPanel('匹配依据', demoFacts([['单项资产', demoEsc(p.name)], ['所在地', p.region], ['业务期间', demoNum(samplePeriod)],
      ['推荐包', demoNum(recommended)], ['正式用途采用', demoNum(record?.selected || recommended)],
      ['模拟用途采用', demoNum(record?.simulation || '-')]]) +
      demoNote('按本示例的地区、期间和资产属性匹配。法定参数由平台维护。')) +
    demoPanel('选择已发布政策包', demoTable(['规则包', '地区', '有效期', '差异说明'], choices.map(entry =>
      [`<a href="#policy/${entry.id}">${demoNum(entry.id)}</a>`, entry.region, policyDates(entry), entry.notes])) +
      demoForm('package', p.id, demoSelect('selected', '选用包', [['', '请选择'], ...choices.map(entry => [entry.id, entry.name])], '', true) +
        demoSelect('purpose', '用途', [['', '请选择'], '正式', '模拟'], '', true) + demoTextarea('reason', '切换原因', '', true), '确认选用',
        demoLink('versions/' + p.id, '查看重算与版本'))) +
    (record?.log?.length ? demoPanel('切换留痕', demoTable(['时间', '推荐包', '采用前', '采用后', '用途', '原因'], record.log.map(log =>
      [demoNum(log.at), demoNum(recommended), demoNum(log.previous), demoNum(log.selected), log.purpose, demoEsc(log.reason)]))) : '');
}};
demoForms.package = (id, data, form) => {
  const p = demoProperty(id);
  if (!p || !['GS-2026.1', 'GS-2026.2'].includes(data.selected) || !data.reason.trim() || !['正式', '模拟'].includes(data.purpose)) {
    demoError(form, '请选择可用的已发布包并说明用途及原因。'); return;
  }
  const config = demo.packages[id] ||= { log: [] };
  const key = data.purpose === '正式' ? 'selected' : 'simulation';
  const previous = config[key] || (key === 'selected' ? 'GS-2026.1' : '-');
  if (data.selected === previous) { demoMessage('采用包与当前选择一致。'); return; }
  config[key] = data.selected;
  config.log.push({ at: demoClock(), selected: data.selected, previous, purpose: data.purpose, reason: data.reason.trim() });
  if (key === 'selected') markDemoStale(p, '已授权切换正式用途的地方政策包');
  commitDemo();
  demoMessage(key === 'selected' ? '已记录规则包变更，可前往结果版本重算。' : '模拟用途规则已记录。');
};

demoViews.relief = { title: '特殊行业优惠引导', render(id) {
  const p = demoProperty(id, 'FC-0002');
  if (!p) return demoMissing();
  const saved = demo.reliefs[p.id];
  return sampleAssetHeader(this.title, p, 'relief', demoLink('policy/HY-2026.1', '查看政策依据')) +
    demoPanel('房产事实与潜在政策', demoFacts([['经营状态', p.use], ['所在地', p.region],
      ['业务期间', demoNum(samplePeriod)], ['候选规则', '住房租赁行业优惠（示例）']]) +
      demoNote('行业标签只用于推荐。资格根据实际用途和确认资料判断。')) +
    demoPanel('资格问卷与资料', demoForm('relief', p.id,
      demoSelect('industry', '行业或机构标签', ['未确认', '住房租赁', '其他'], saved?.industry || '未确认') +
      demoSelect('actual', '实际用途', ['未确认', '住房租赁', '非住房租赁'], saved?.actual || '未确认') +
      demoInput('material', '用途或租赁证明名称（演示）', saved?.material, { placeholder: '例：已核对的住房租赁合同' }) +
      demoSelect('owner', '任务责任角色', ['财务/税务人员', '资产人员', '合同人员'], saved?.owner || '财务/税务人员') +
      '<label class="intake-check"><input name="verified" type="checkbox"> 已核对该规则所需资料</label>', '保存问卷并检查资格') +
      (saved ? demoFacts([['当前资格', tag(saved.status, saved.status === '已确认适用' ? 'success' : 'warning')],
        ['责任角色', demoEsc(saved.owner)], ['确认时间', demoNum(saved.time)], ['所需资料', demoEsc(saved.note)]]) : ''),
      '原型通过资料名称记录证据，不上传附件。');
}};
demoForms.relief = (id, data) => {
  const material = data.material.trim();
  let status, note;
  if (data.actual === '非住房租赁') {
    status = '不适用'; note = data.industry === '住房租赁' ? '行业标签与实际用途不符，需核对中风险事项。' : '实际用途不符合此示例规则。';
  } else if (data.actual === '未确认') {
    status = data.industry === '住房租赁' ? '可能适用' : '待确认'; note = '先确认实际用途。';
  } else if (!material) {
    status = '待补资料'; note = '待补用途或租赁证明，可继续建档或暂估。';
  } else if (!data.verified) {
    status = '待确认'; note = '资料已登记，待核对资格。';
  } else {
    status = '已确认适用'; note = '已核对示例用途资料；正式计税仍按有效规则和审批结果。';
  }
  demo.reliefs[id] = { ...data, material, status, note, time: demoClock() };
  commitDemo();
  demoMessage('资格状态已更新。');
};

demoViews.policy = { title: '企业政策时效与影响', render(id) {
  const entries = allPolicies().filter(entry => entry.stage === '已发布');
  const selected = entries.find(entry => entry.id === id);
  if (id && !selected) return demoMissing();
  const list = demoTable(['规则版本', '政策', '地区', '有效期', '状态'], entries.map(entry =>
    [demoNum(entry.id), `<a href="#policy/${entry.id}">${demoEsc(entry.name)}</a>`, demoEsc(entry.region), policyDates(entry), policyTag(entry)]));
  if (!selected) return demoHeader(this.title, '只读查看政策状态、适用期间和影响。状态以 2026-12-03 示例时点展示。') + demoPanel('已发布政策', list);
  const affected = ledgerProperties().filter(p => selected.id.startsWith('GS') && !p.intake &&
    (demo.packages[p.id]?.selected || 'GS-2026.1') === selected.id);
  const replacement = entries.find(e => e.id === selected.replacedBy);
  return demoHeader('政策详情', demoEsc(selected.name), demoLink('policy', '返回政策列表'), ['policy', this.title]) +
    demoPanel('政策依据与时效', demoFacts([['版本', demoNum(selected.id)], ['地区', demoEsc(selected.region)],
      ['来源', demoEsc(selected.source)], ['发布日期', demoNum(selected.publishedAt)], ['有效期', policyDates(selected)],
      ['状态', policyTag(selected)]]) + demoNote(demoEsc(selected.notes || '按已发布的地区和期间匹配。')) +
      (replacement ? '<div class="intake-actions">' + demoLink('policy/' + replacement.id, '查看替代版本') + '</div>' : '')) +
    demoPanel('当前已知影响', affected.length ? demoTable(['房产', '结果版本', '当前状态', '下一步'],
      affected.map(p => [demoEsc(p.name), demoNum(p.version), tag(p.state, stateTones[p.state]), `<a href="#versions/${p.id}">查看影响与版本</a>`])) :
      empty('暂无已绑定到该版本的当前示例房产', '历史期间仍保留原规则绑定。', 'files'));
}};

demoViews.maintenance = { title: '平台政策规则与版本维护', render(id) {
  const entries = allPolicies();
  const selected = entries.find(entry => entry.id === id);
  if (id && id !== 'new' && !selected) return demoMissing();
  const work = selected && demo.policies[selected.id];
  const adding = id === 'new';
  return demoHeader(this.title, '平台维护演示 · 登记来源和有效期，保留测试、发布与版本记录。', demoLink('maintenance/new', '登记新版本', true, 'plus')) +
    demoPanel('规则版本', demoTable(['版本', '政策名称', '地区', '有效期', '状态'], entries.map(entry =>
      [demoNum(entry.id), `<a href="#maintenance/${entry.id}">${demoEsc(entry.name)}</a>`, demoEsc(entry.region), policyDates(entry), policyTag(entry)]))) +
    (adding ? demoPanel('登记已审核规则', demoForm('policy', 'new',
      demoInput('name', '政策名称', '', { required: true }) + demoInput('source', '来源或文件名称', '', { required: true }) +
      demoInput('region', '适用地区', '', { required: true }) + demoInput('publishedAt', '发布日期', '', { type: 'date', required: true }) +
      demoInput('from', '生效日', '', { type: 'date', required: true }) + demoInput('to', '失效日', '', { type: 'date' }) +
      demoTextarea('notes', '已审核规则说明', '', true) + '<label class="intake-check"><input name="reviewed" type="checkbox" required> 已核对审核依据</label>',
      '保存待测试版本', demoLink('maintenance', '取消'))) : '') +
    (selected ? demoPanel('规则与发布记录', demoFacts([['政策来源', demoEsc(selected.source)], ['发布日期', demoNum(selected.publishedAt)],
      ['当前版本', demoNum(selected.id)], ['状态', policyTag(selected)]]) + '<p>' + demoEsc(selected.notes) + '</p>' +
      (work?.tests ? demoTable(['用例', '结果'], work.tests.map(test => [test, tag('通过', 'success')])) : '') +
      '<div class="intake-actions">' + (work?.stage === '待测试' ? demoAction('policyTest', work.id, '运行原型校验', true) :
        work?.stage === '待发布' ? demoAction('policyPublish', work.id, '发布示例版本', true) :
          selected.stage === '已发布' ? demoLink('policy/' + selected.id, '查看企业端') : '') + '</div>',
      '此处记录原型中的发布状态和测试结果。') : '');
}};
demoForms.policy = (id, data, form) => {
  if (!data.reviewed || !data.name.trim() || !data.source.trim() || !data.notes.trim() || !data.region.trim() ||
    !data.publishedAt || !data.from || (data.to && data.to < data.from)) {
    demoError(form, '请确认来源、审核依据、地区和生效日。失效日不能早于生效日。'); return;
  }
  const version = 'DEMO-P' + (Object.keys(demo.policies).length + 1);
  demo.policies[version] = { ...data, id: version, stage: '待测试', updatedAt: demoClock() };
  persistDemo();
  location.hash = '#maintenance/' + version;
  demoMessage('规则已登记，等待原型校验。');
};
demoActions.policyTest = id => {
  const item = demo.policies[id];
  if (!item || item.stage !== '待测试') return;
  const boundary = item.to || '2099-12-31';
  const conditions = [
    [matchesPolicyPeriod(item, item.region, item.from), '正常：生效日可匹配'],
    [!matchesPolicyPeriod(item, item.region + '（其他地区）', item.from), '异常：地区不符时排除'],
    [matchesPolicyPeriod(item, item.region, boundary), item.to ? '边界：失效日仍在适用期间' : '边界：失效日为空时可持续匹配'],
  ];
  if (conditions.some(([passed]) => !passed)) {
    demoMessage('适用期间或地区校验失败，请核对规则登记。');
    return;
  }
  item.tests = conditions.map(([, label]) => label);
  item.stage = '待发布';
  commitDemo();
  demoMessage('示例校验已完成。');
};
demoActions.policyPublish = id => {
  const item = demo.policies[id];
  if (!item || item.stage !== '待发布' || !item.tests?.length) return;
  item.stage = '已发布';
  item.updatedAt = demoClock();
  commitDemo();
  demoMessage('该示例版本现可在企业端查看。');
};
