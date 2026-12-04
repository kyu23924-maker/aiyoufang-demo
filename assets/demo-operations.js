demoViews.organizations = { title: '组织主体与缴款周期', render(id) {
  const subject = demo.subjects.find(item => item.id === (id || 'ZT-01'));
  const adding = id === 'new';
  if (!subject && !adding) return demoMissing();
  const history = subject ? demo.subjectHistory.filter(item => item.id === subject.id) : [];
  return demoHeader(this.title, '查看主体资格及日历，日历变更保留原记录。', demoLink('organizations/new', '新增主体', true, 'plus') + demoLink('access', '角色与流程')) +
    demoPanel('组织主体', demoTable(['主体编号', '主体', '统一社会信用代码', '税种资格', '缴款周期'], demo.subjects.map(item =>
      [demoNum(item.id), `<a href="#organizations/${item.id}">${demoEsc(item.name)}</a>`, demoNum(item.code), demoEsc(item.qualification), demoEsc(item.cycle || '待配置')]))) +
    demoPanel(adding ? '新增主体' : '缴款日历', demoForm('subject', adding ? 'new' : subject.id,
      (adding ? demoInput('name', '主体名称', '', { required: true }) + demoInput('code', '统一社会信用代码', '', { required: true, maxlength: 18 }) :
        demoFacts([['主体', demoEsc(subject.name)], ['主体编号', demoNum(subject.id)]])) +
      demoSelect('qualification', '税种资格', [['', '未确认'], '小规模纳税人', '一般纳税人'], subject?.qualification || '') +
      demoSelect('cycle', '缴款周期', [['', '待配置'], '月度', '季度', '年度'], subject?.cycle || '') +
      monthField('effective', '适用开始月', subject?.effective, false), adding ? '提交主体' : '确认缴款日历',
      subject ? demoLink('budget/' + subject.id, '查看预算') : demoLink('organizations', '取消'))) +
    (history.length ? demoPanel('缴款周期变更', demoTable(['确认时间', '原周期', '新周期', '生效月份'],
      history.map(item => [demoNum(item.time), demoEsc(item.previous || '-'), demoEsc(item.cycle || '-'), demoNum(item.effective || '-')])) ) : '');
}};
demoForms.subject = (id, data, form) => {
  if (data.cycle && !data.effective) { demoError(form, '请确认新缴款周期的适用开始月。'); return; }
  let subject = demo.subjects.find(item => item.id === id);
  if (id === 'new') {
    const code = data.code.trim().toUpperCase();
    const existing = demo.subjects.find(item => item.code === code);
    if (existing) {
      demoError(form, '统一社会信用代码重复。');
      const message = form.querySelector('.form-error');
      const link = document.createElement('a');
      link.href = '#organizations/' + existing.id;
      link.textContent = ' 查看已有主体';
      message.append(link);
      return;
    }
    if (!data.name.trim() || !/^[A-Z0-9]{18}$/.test(code)) {
      demoError(form, '请填写主体名称，并核对 18 位统一社会信用代码。'); return;
    }
    subject = { name: data.name.trim(), code, id: 'ZT-' + String(demo.subjects.length + 1).padStart(2, '0') };
    demo.subjects.push(subject);
  }
  if (!subject) return;
  if (subject.cycle !== data.cycle || subject.effective !== data.effective) {
    demo.subjectHistory.push({ id: subject.id, previous: subject.cycle, cycle: data.cycle, effective: data.effective, time: demoClock() });
  }
  Object.assign(subject, { cycle: data.cycle, effective: data.effective, qualification: data.qualification });
  persistDemo();
  if (id === 'new') location.hash = '#organizations/' + subject.id;
  else renderRoute();
  demoMessage('主体和缴款日历已保存。');
};

const operationPrivileges = ['查看', '新增', '修改', '复核', '导出'];
demoViews.access = { title: '角色、权限与流程配置', render(id) {
  const subject = demo.subjects.find(item => item.id === (id || 'ZT-01'));
  if (!subject) return demoMissing();
  const config = demo.roles[subject.id];
  return demoHeader(this.title, '角色、操作权限、组织范围及流程节点分别配置。', demoLink('organizations/' + subject.id, '返回主体')) +
    demoPanel('主体范围', `<label class="demo-asset-picker"><span>主体</span><select class="control" data-demo-picker>${demo.subjects.map(item =>
      `<option value="#access/${item.id}" ${subject.id === item.id ? 'selected' : ''}>${demoEsc(item.name)}</option>`).join('')}</select></label>`) +
    demoPanel('配置草稿', demoForm('access', subject.id, demoSelect('role', '角色模板',
      ['企业管理员', '资产人员', '合同人员', '财务/税务人员', '复核人员', '查看/审计人员'], config?.role || '财务/税务人员', true) +
      demoSelect('scope', '组织数据范围', demo.subjects.map(item => [item.id, item.name]), config?.scope || subject.id, true) +
      demoSelect('template', '流程模板', ['简易', '标准', '集团'], config?.template || '简易', true) +
      demoSelect('review', '复核节点', ['按模板', '启用复核'], config?.review || '按模板', true) +
      `<fieldset class="demo-check-group"><legend>操作权限</legend>${operationPrivileges.map(permission =>
        `<label><input type="checkbox" name="privileges" value="${permission}" ${(config?.privileges || ['查看']).includes(permission) ? 'checked' : ''}> ${permission}</label>`).join('')}</fieldset>`,
      '保存配置草稿', config?.status === '草稿' ? demoAction('enableAccess', subject.id, '校验并启用') : '') +
      demoNote('留痕、历史保护和租户隔离由系统保留。此页面用于演示配置，实际身份及访问范围由正式系统校验。'),
      config ? '当前保存状态：' + config.status : '请选择模板并保存。');
}};
demoForms.access = (id, data, form) => {
  if (!demo.subjects.some(subject => subject.id === id)) return;
  demo.roles[id] = { ...data, privileges: new FormData(form).getAll('privileges'), status: '草稿' };
  commitDemo();
  demoMessage('配置草稿已保存。');
};
demoActions.enableAccess = id => {
  const config = demo.roles[id];
  if (!config || config.status !== '草稿') return;
  if (!config.privileges.includes('查看') || (config.review === '启用复核' && !config.privileges.includes('复核'))) {
    openViewer('权限配置有冲突', '<p>请核对查看权限，以及复核节点和复核权限的配置。草稿已保留。</p>');
    return;
  }
  config.status = '已启用';
  commitDemo();
  demoMessage('示例配置已启用。');
};

function riskFor(p) {
  const work = demo.riskWork[p.id];
  const original = properties.find(item => item.id === p.id)?.risk;
  return original || (work?.lease ? {
    code: 'R-L08', title: '租赁价格需复核', level: '中风险', status: '待处理',
    reason: work.lease, impact: '示例价格判断需核对，保留已记录的业务事实。', action: '补充可比条件与合同、价格依据后复核。',
  } : null);
}
const riskHistory = work => work?.history || [];
demoViews.risks = { title: '风险事项与复核', render(id) {
  const hits = ledgerProperties().map(p => ({ p, r: riskFor(p) })).filter(entry => entry.r);
  const chosen = hits.find(entry => entry.p.id === id);
  if (id && !chosen) {
    const p = demoProperty(id);
    if (!p) return demoMissing();
    return demoHeader(this.title, p.name, demoAssetLink(p, 'risk') + demoLink('risks', '查看全部事项')) +
      demoPanel('暂无风险事项', empty('该房产暂无可处理的风险', '可从房产详情返回查看来源或税额。', 'shield-check'));
  }
  const list = demoTable(['编号', '房产', '事项', '等级', '状态'], hits.map(({ p, r }) =>
    [demoNum(r.code), demoEsc(p.name), `<a href="#risks/${p.id}">${r.title}</a>`, riskTag(r), tag(demo.riskWork[p.id]?.status || r.status)]));
  if (!chosen) return demoHeader(this.title, '查看风险等级、实际阻断节点和解除要求。') + demoPanel('风险事项', list);
  const { p, r } = chosen;
  const work = demo.riskWork[p.id];
  const status = work?.status || r.status;
  const materials = work?.materials || [];
  const inputs = status === '已关闭' ? '' : demoForm('risk', p.id, demoTextarea('note', status === '待复核' ? '复核意见' : '处理说明', '', true) +
    (status !== '待复核' ? demoInput('attachment', '证据资料名称（演示）', '') : '') +
    demoSelect('decision', '操作', status === '待复核' ?
      (r.code === 'R-C06' ? ['退回补资料'] : ['退回补资料', '关闭事项']) : ['保存处理记录', '提交复核'], '', true), '保存本次处理');
  return demoHeader(r.title, p.name + ' · ' + r.code, demoAssetLink(p, 'risk'), ['risks', '风险事项与复核']) +
    demoPanel('风险与限制', demoFacts([['风险等级', riskTag(r)], ['状态', tag(status)], ['受影响房产', demoEsc(p.name)]]) +
      demoTable(['项目', '说明'], [['触发原因', r.reason], ['影响与限制', r.impact], ['解除条件', r.action]])) +
    demoPanel('资料与处理', (materials.length ? demoTable(['证据资料名称'], materials.map(value => [demoEsc(value)])) : '') + inputs +
      (r.code === 'R-C06' ? `<div class="intake-actions">${demoLink('calculate/' + p.id, '查看重算与确认', true)}</div>` : '') +
      (riskHistory(work).length ? demoTable(['时间', '历次处理记录'], riskHistory(work).map(([time, note]) => [demoNum(time), demoEsc(note)])) :
        (inputs ? '' : empty('暂无处理记录', '可查看本事项的触发原因和解除条件。'))));
}};
demoForms.risk = (id, data, form) => {
  const p = demoProperty(id);
  if (!p || !data.note.trim()) { demoError(form, '请先填写处理说明或复核意见。'); return; }
  const risk = riskFor(p);
  if (!risk) return;
  const work = demo.riskWork[id] ||= { status: risk.status, history: [], materials: [] };
  if (work.status === '已关闭') return;
  const attachment = data.attachment?.trim();
  if (data.decision === '关闭事项' && (!work.materials.length || risk.code === 'R-C06')) {
    demoError(form, '需补齐证据及规则指定的解除条件后关闭。'); return;
  }
  if (attachment) work.materials.push(attachment);
  if (data.decision === '提交复核') work.status = '待复核';
  if (data.decision === '退回补资料') work.status = '待处理';
  if (data.decision === '关闭事项') work.status = '已关闭';
  work.history.push([demoClock(), data.decision + '：' + data.note.trim()]);
  commitDemo();
  demoMessage('风险处理记录已保存。');
};

demoViews.integration = { title: '飞书与钉钉集成', render(id) {
  const channel = id === 'dingtalk' ? 'dingtalk' : 'feishu';
  const name = channel === 'feishu' ? '飞书' : '钉钉';
  const config = demo.channels[channel];
  const messages = demo.messages.filter(item => item.channel === channel);
  return demoHeader(this.title, '用示例授权和消息日志检查通知、跳转及回调。') +
    `<nav class="tabs" aria-label="渠道">${[['feishu', '飞书'], ['dingtalk', '钉钉']].map(([key, title]) =>
      `<a href="#integration/${key}" ${key === channel ? 'aria-current="page"' : ''}>${title}</a>`).join('')}</nav>` +
    demoPanel(name + '渠道配置', demoForm('channel', channel,
      demoSelect('authorized', '示例授权状态', [['valid', '有效'], ['expired', '已失效']], config?.authorized || 'valid') +
      demoInput('receiver', '示例接收人或群', config?.receiver, { placeholder: '输入示例接收方' }), '保存渠道配置',
      config ? demoAction('testMessage', channel, '模拟发送待办') : '') + demoNote('发送与回调仅记录在本地，不连接第三方账号。')) +
    demoPanel('发送与回调日志', messages.length ? demoTable(['消息编号', '接收方', '任务摘要', '送达', '回调', '操作'], messages.map(item => [
      demoNum(item.id), demoEsc(item.receiver || '-'), '核对房产原值变更 · 截止 2026-12-08', tag(item.delivery, item.delivery === '已送达' ? 'success' : 'danger'),
      item.callback ? tag('已回传', 'success') : '-',
      item.delivery === '已送达' ? `<a href="#risks/FC-0004">打开站内任务</a> ${item.callback ? '' : demoAction('callback', item.id, '模拟回调')}` : demoEsc(item.reason),
    ])) : empty('暂无消息日志', '保存示例配置后可演示发送与回调。', 'messages-square'));
}};
demoForms.channel = (id, data) => {
  if (!['feishu', 'dingtalk'].includes(id)) return;
  demo.channels[id] = { authorized: data.authorized, receiver: data.receiver.trim() };
  commitDemo();
  demoMessage('本地渠道配置已保存。');
};
demoActions.testMessage = id => {
  const config = demo.channels[id];
  if (!config) return;
  const delivery = config.authorized === 'valid' && config.receiver ? '已送达' : '发送失败';
  demo.messages.push({ id: 'MSG-' + (demo.messages.length + 1), channel: id, receiver: config.receiver, delivery,
    reason: config.authorized !== 'valid' ? '授权失效，保留站内待办。' : '未配置用户映射。' });
  commitDemo();
};
demoActions.callback = id => {
  const message = demo.messages.find(item => item.id === id);
  if (!message || message.callback || message.delivery !== '已送达') return;
  message.callback = true;
  commitDemo();
  demoMessage('示例回调已记录。');
};

const exportStatuses = { 正式: 'success', 草稿: 'neutral' };
demoViews.export = { title: '预算、测算与证据导出', render(id) {
  const property = id?.startsWith('FC-') ? demoProperty(id) : undefined;
  const scope = id === 'budget' ? 'budget' : property?.id || 'ledger';
  const scopes = [['ledger', '已确认应税房产台账'], ['budget', '最近生成的预算'], ...ledgerProperties().map(item => [item.id, item.name])];
  return demoHeader(this.title, '选择范围和口径，生成可下载的示例 CSV。') +
    demoPanel('导出设置', demoForm('export', scope,
      demoSelect('scope', '范围', scopes, scope, true) +
      demoSelect('basis', '口径', ['测算结果', '权责发生', '现金缴款'], scope === 'budget' ? '权责发生' : '测算结果', true) +
      demoSelect('type', '导出类型', ['草稿', '正式'], '草稿', true) +
      demoSelect('evidence', '证据目录', ['不附带', '附带'], '不附带') +
      demoSelect('mask', '脱敏选项', ['按授权范围'], '按授权范围'), '生成文件') +
      demoNote('草稿保留使用限制。示例导出在当前浏览器会话内生成。')) +
    demoPanel('导出任务', demo.exports.length ? demoTable(['任务编号', '范围', '类型', '口径', '生成时间', '状态', '操作'],
      demo.exports.map(item => [demoNum(item.id), demoEsc(item.label), tag(item.type, exportStatuses[item.type]), demoEsc(item.basis),
        demoNum(item.created), tag(item.ready ? '可下载' : '生成中', item.ready ? 'success' : 'info'),
        item.ready ? csvDownload(item) : '-'])) :
      empty('暂无导出任务', '选择范围、口径和类型后生成。', 'download'));
}};

demoForms.export = (id, data, form) => {
  let entries;
  let label;
  if (data.scope === 'budget') {
    const budget = demo.budgets.at(-1);
    if (!budget || data.basis === '测算结果' || (data.basis === '现金缴款' && budget.lines[0].cash === null)) {
      demoError(form, '请先生成相应预算，并选择一个可用的预算口径。'); return;
    }
    label = '滚动预算 ' + budget.version;
    entries = [['月份', data.basis + '金额（元）'], ...budget.lines.map(item => [item.month, data.basis === '现金缴款' ? item.cash : item.accrual])];
  } else {
    const items = data.scope === 'ledger' ? ledgerProperties() : ledgerProperties().filter(p => p.id === data.scope);
    if (data.basis !== '测算结果' || !items.length) { demoError(form, '请选择存在的房产记录及测算口径。'); return; }
    if (data.type === '正式' && items.some(item => item.state !== '正式')) {
      demoError(form, '所选范围含未计算、暂估、待复核或过期结果。可调整范围或生成草稿。'); return;
    }
    label = data.scope === 'ledger' ? '应税房产台账' : items[0].name;
    const include = data.evidence === '附带';
    entries = [['房产编号', '房产名称', '版本', '状态', '应纳额（元）', ...(include ? ['证据目录'] : [])],
      ...items.map(p => [p.id, p.name, p.version, p.state, p.taxes.length ? due(p.taxes) : '未计算',
        ...(include ? [p.evidence.map(key => evidenceDefinitions[key][0]).join('、')] : [])])];
  }
  const task = { id: 'DC-' + (demo.exports.length + 1), label, basis: data.basis, type: data.type, scope: data.scope,
    created: demoClock(), ready: false, entries };
  demo.exports.unshift(task);
  renderRoute();
  setTimeout(() => {
    task.ready = true;
    persistDemo();
    if (location.hash.startsWith('#export')) renderRoute();
    demoMessage('示例文件已生成。');
  }, 420);
};

function csvDownload(task) {
  if (task.scope.startsWith('FC-') && !demoProperty(task.scope)) return '-';
  const report = [['艾优房示例文件', task.type, task.basis, task.created]];
  if (task.type === '草稿') report.push(['不可作为申报结论']);
  report.push(...task.entries);
  const escapeCell = value => {
    let safe = String(value ?? '');
    if (typeof value !== 'number' && /^\s*[=+@-]/.test(safe) && safe !== '-') safe = "'" + safe;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const csv = report.map(line => line.map(escapeCell).join(',')).join('\r\n');
  const href = 'data:text/csv;charset=utf-8,' + encodeURIComponent('\ufeff' + csv);
  return `<a class="btn btn-secondary" href="${href}" download="${demoEsc(task.id)}-艾优房.csv">下载 CSV</a>`;
}
