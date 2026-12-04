// Quarter data for the wireframe. All properties, amounts, and documents are fictional.
const properties = [
  {
    id: 'FC-0001', name: '云栖商务楼 A 座', org: '云栖资产运营', region: '城关区', address: '云栖路 18 号',
    use: '混合使用', value: 12000000, floor: 3000, land: 1200, state: '正式', version: 'V3',
    taxes: [
      { name: '房产税', scope: '1–3 层 · 自用', method: '从价', gross: 18000, relief: 0 },
      { name: '房产税', scope: '4–6 层 · 出租', method: '从租', gross: 12000, relief: 0 },
      { name: '城镇土地使用税', scope: '宗地 A · 全部', method: '按计税面积', gross: 8400, relief: 2400 },
    ],
    evidence: ['asset', 'lease', 'relief', 'policy'],
    changes: [['2026-09-28', '确认房产空间用途', '1–3 层自用、4–6 层出租；与租赁合同核对一致。', 'lease']],
  },
  {
    id: 'FC-0002', name: '栖湖产业园 2 号楼', org: '云栖资产运营', region: '安宁区', address: '栖湖路 26 号',
    use: '出租', value: 9600000, floor: 2400, land: 1050, state: '正式', version: 'V2',
    taxes: [
      { name: '房产税', scope: '整栋 · 出租', method: '从租', gross: 24000, relief: 0 },
      { name: '城镇土地使用税', scope: '宗地 B · 全部', method: '按计税面积', gross: 7200, relief: 0 },
    ], evidence: ['asset', 'lease', 'policy'],
  },
  {
    id: 'FC-0003', name: '青屿公共服务中心', org: '青屿物业管理', region: '城关区', address: '青屿路 12 号',
    use: '自用', value: 6800000, floor: 1600, land: 600, state: '正式', version: 'V1',
    taxes: [
      { name: '房产税', scope: '整栋 · 自用', method: '从价', gross: 6000, relief: 6000 },
      { name: '城镇土地使用税', scope: '宗地 C · 全部', method: '按计税面积', gross: 2400, relief: 2400 },
    ], evidence: ['asset', 'exemption', 'policy'],
  },
  {
    id: 'FC-0004', name: '青屿仓储园 3 号库', org: '青屿物业管理', region: '西固区', address: '青屿仓储路 7 号',
    use: '自用', value: 7200000, floor: 2200, land: 1600, state: '已过期', version: 'V1',
    taxes: [
      { name: '房产税', scope: '整栋 · 自用', method: '从价', gross: 16800, relief: 0 },
      { name: '城镇土地使用税', scope: '宗地 D · 全部', method: '按计税面积', gross: 4800, relief: 0 },
    ],
    evidence: ['asset', 'change', 'policy'],
    changes: [['2026-10-12', '计税原值发生变更', '采用值由 6,400,000.00 元变为 7,200,000.00 元，旧结果 V1 标为过期。', 'change']],
    risk: {
      code: 'R-C06', title: '计税原值更新，旧测算结果已过期', level: '高风险', status: '待处理',
      reason: '2026-10-12 确认计税原值变更，V1 仍绑定原值 6,400,000.00 元。',
      impact: '本期旧税额仅供追溯。正式确认、发布和导出受阻。',
      action: '以变更后采用值重新测算，并按配置完成复核。', evidence: 'change',
    },
  },
  {
    id: 'FC-0005', name: '云栖研发楼 B 座', org: '云栖资产运营', region: '安宁区', address: '云程路 9 号',
    use: '自用', value: 8400000, floor: 1800, land: 820, state: '未计算', version: '-',
    taxes: [], evidence: ['asset', 'policy'],
    risk: {
      code: 'R-C02', title: '缺少适用计税参数', level: '高风险', status: '待处理',
      reason: '测算预检发现适用期间的土地使用税单位税额缺失。',
      impact: '两税结果尚未生成，禁止用默认值代替缺失参数，也无法正式确认或导出。',
      action: '核对适用地区与期间，确认有效规则参数后再发起测算。', evidence: 'policy',
    },
  },
  {
    id: 'FC-0006', name: '青屿邻里商业中心', org: '青屿物业管理', region: '西固区', address: '青和路 31 号',
    use: '出租', value: 5600000, floor: 1350, land: 720, state: '暂估', version: 'V1',
    taxes: [
      { name: '房产税', scope: '整栋 · 出租', method: '从租', gross: 12000, relief: 0 },
      { name: '城镇土地使用税', scope: '宗地 F · 全部', method: '按计税面积', gross: 3600, relief: 0 },
    ], evidence: ['asset', 'lease', 'policy'],
    risk: {
      code: 'R-P02', title: '优惠资格的留存资料不完整', level: '中风险', status: '待复核',
      reason: '资格问卷已填写，适用期间对应的用途证明仍待补齐。',
      impact: '保留不含该项优惠的暂估。未确认优惠不能进入正式结论。',
      action: '补齐用途证明并完成资格复核，确认后更新测算。', evidence: 'asset',
    },
  },
];

const evidenceDefinitions = {
  asset: ['资产卡片', '企业资产台账'],
  lease: ['租赁合同摘要', '企业合同台账'],
  relief: ['减征确认记录', '财务 / 税务确认'],
  exemption: ['免税资格确认记录', '财务 / 税务确认'],
  policy: ['测算规则快照', '平台规则服务'],
  change: ['计税原值变更确认记录', '企业资产台账'],
  intake: ['导入与准入记录', '房产数据接入'],
};
