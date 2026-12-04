// 추가 내부 이벤트
//  - phases: 이 경기 국면에서만 등장 (없으면 언제나)
//  - minFloor: 이 층 이상에서만 등장
//  - chainOnly: 무작위로는 나오지 않고, 앞선 선택의 chainEventId로만 이어지는 후속 이벤트
//  - 결과의 chainEventId: 다음 달에 이어지는 후속 이벤트

export const INTERNAL_EVENTS_EXTRA = [
  {
    id: 'I09',
    title: '호황기 사재기 수요',
    category: 'MARKET',
    phases: ['boom', 'growth'],
    description: '경기가 좋아지자 소비자들이 물건을 쌓아두기 시작했다. 공급이 수요를 못 따라간다.',
    choices: [
      {
        id: 'A',
        label: '가격 유지, 생산 확대',
        type: 'SAFE',
        outcome: { capitalChange: '-SM', orderCapChange: 300, brandChange: 1 },
      },
      {
        id: 'B',
        label: '가격 인상으로 초과 수요 흡수',
        type: 'NORMAL',
        outcome: [
          { prob: 0.65, result: { capitalChange: '+MD', brandChange: -1 } },
          { prob: 0.35, result: { capitalChange: '+SM', brandChange: -3, awarenessChange: -5 } },
        ],
      },
      {
        id: 'C',
        label: '한정판 프리미엄 출시',
        type: 'GAMBLE',
        outcome: [
          { prob: 0.40, result: { capitalChange: '+LG', brandChange: 2, awarenessChange: 10 } },
          { prob: 0.60, result: { capitalChange: '-MD', brandChange: -1 } },
        ],
      },
    ],
  },
  {
    id: 'I10',
    title: '불황기 감원 압박',
    category: 'HR',
    phases: ['contraction', 'recession'],
    description: '매출이 줄자 이사회가 인력 감축을 요구한다. 숙련 인력을 잃으면 품질이 흔들린다.',
    choices: [
      {
        id: 'A',
        label: '고용 유지, 임원 급여 삭감',
        type: 'SAFE',
        outcome: { capitalChange: '-SM', brandChange: 2, healthChange: -1 },
      },
      {
        id: 'B',
        label: '희망퇴직 실시',
        type: 'NORMAL',
        outcome: [
          { prob: 0.70, result: { capitalChange: '+SM', qualityChange: -1 } },
          { prob: 0.30, result: { capitalChange: '+SM', qualityChange: -2, brandChange: -2 } },
        ],
      },
      {
        id: 'C',
        label: '대규모 구조조정',
        type: 'GAMBLE',
        outcome: [
          { prob: 0.35, result: { capitalChange: '+MD', qualityChange: -1 } },
          { prob: 0.65, result: { capitalChange: '+SM', qualityChange: -3, brandChange: -4, healthChange: -1 } },
        ],
      },
    ],
  },
  {
    id: 'I11',
    title: '정부 고용 지원금 공고',
    category: 'FINANCE',
    phases: ['contraction', 'recession'],
    description: '정부가 경기 안정을 위해 고용을 유지하는 기업에 지원금을 준다. 서류가 복잡하다.',
    choices: [
      {
        id: 'A',
        label: '전문가에게 맡겨 신청',
        type: 'SAFE',
        outcome: [
          { prob: 0.80, result: { capitalChange: '+SM', creditChange: 2 } },
          { prob: 0.20, result: { capitalChange: 0 } },
        ],
      },
      {
        id: 'B',
        label: '직접 신청',
        type: 'NORMAL',
        outcome: [
          { prob: 0.55, result: { capitalChange: '+MD' } },
          { prob: 0.45, result: { capitalChange: 0, healthChange: -1 } },
        ],
      },
      {
        id: 'C',
        label: '신청 안 함',
        type: 'SAFE',
        outcome: { capitalChange: 0 },
      },
    ],
  },
  {
    id: 'I12',
    title: '대체재 등장',
    category: 'MARKET',
    minFloor: 15,
    description: '비슷한 기능을 하는 값싼 대체재가 시장에 나왔다. 소비자 일부가 이동하고 있다.',
    choices: [
      {
        id: 'A',
        label: '품질 차별화 투자',
        type: 'NORMAL',
        outcome: [
          { prob: 0.70, result: { capitalChange: '-MD', qualityChange: 2 } },
          { prob: 0.30, result: { capitalChange: '-MD', qualityChange: 1 } },
        ],
      },
      {
        id: 'B',
        label: '광고로 브랜드 각인',
        type: 'NORMAL',
        outcome: [
          { prob: 0.60, result: { capitalChange: '-SM', awarenessChange: 12 } },
          { prob: 0.40, result: { capitalChange: '-SM', awarenessChange: 4 } },
        ],
      },
      {
        id: 'C',
        label: '무시한다',
        type: 'GAMBLE',
        outcome: [
          { prob: 0.40, result: { capitalChange: 0 } },
          { prob: 0.60, result: { awarenessChange: -10, brandChange: -1 } },
        ],
      },
    ],
  },
  {
    id: 'I13',
    title: '보완재 기업의 제휴 제안',
    category: 'MARKETING',
    description: '우리 제품과 함께 쓰이는 제품을 만드는 회사가 묶음 판매를 제안했다.',
    choices: [
      {
        id: 'A',
        label: '묶음 판매 진행',
        type: 'NORMAL',
        outcome: [
          { prob: 0.70, result: { capitalChange: '+SM', awarenessChange: 8 } },
          { prob: 0.30, result: { capitalChange: '-SM', brandChange: -1 } },
        ],
      },
      {
        id: 'B',
        label: '거절',
        type: 'SAFE',
        outcome: { capitalChange: 0 },
      },
    ],
  },
  {
    id: 'I14',
    title: '규모의 경제 기회',
    category: 'PRODUCTION',
    minFloor: 10,
    description: '대형 원자재 공급사가 대량 구매 계약을 제안했다. 많이 살수록 단가가 내려간다.',
    choices: [
      {
        id: 'A',
        label: '장기 대량 계약',
        type: 'NORMAL',
        outcome: [
          { prob: 0.65, result: { capitalChange: '-LG', costReduction: 0.06 } },
          { prob: 0.35, result: { capitalChange: '-LG', costReduction: 0.02 } },
        ],
      },
      {
        id: 'B',
        label: '단기 계약만',
        type: 'SAFE',
        outcome: { capitalChange: '-SM', costReduction: 0.02 },
      },
      {
        id: 'C',
        label: '거절',
        type: 'SAFE',
        outcome: { capitalChange: 0 },
      },
    ],
  },
  {
    id: 'I15',
    title: '외부 효과 논란',
    category: 'PR',
    description: '공장 주변 주민들이 소음과 매연 피해를 호소하고 있다. 언론이 관심을 보인다.',
    choices: [
      {
        id: 'A',
        label: '저감 설비 설치와 보상',
        type: 'SAFE',
        outcome: { capitalChange: '-MD', brandChange: 3, creditChange: 2 },
      },
      {
        id: 'B',
        label: '법적 기준만 맞춘다',
        type: 'NORMAL',
        outcome: [
          { prob: 0.60, result: { capitalChange: '-SM' } },
          { prob: 0.40, result: { capitalChange: '-SM', brandChange: -2 } },
        ],
      },
      {
        id: 'C',
        label: '모르쇠',
        type: 'GAMBLE',
        outcome: [
          { prob: 0.30, result: { capitalChange: 0 } },
          { prob: 0.70, result: { capitalChange: '-SM', brandChange: -3, chainEventId: 'I15_2' } },
        ],
      },
    ],
  },
  {
    id: 'I15_2',
    title: '환경 규제 당국 조사',
    category: 'PR',
    chainOnly: true,
    description: '지난달 무시했던 주민 민원이 결국 규제 당국 조사로 이어졌다. 피구세(오염세) 부과가 검토된다.',
    choices: [
      {
        id: 'A',
        label: '조사에 협조하고 개선 약속',
        type: 'SAFE',
        outcome: { capitalChange: '-MD', brandChange: 1 },
      },
      {
        id: 'B',
        label: '법무팀으로 맞대응',
        type: 'GAMBLE',
        outcome: [
          { prob: 0.35, result: { capitalChange: '-SM' } },
          { prob: 0.65, result: { capitalChange: '-LG', brandChange: -4, creditChange: -5, healthChange: -1 } },
        ],
      },
    ],
  },
  {
    id: 'I16',
    title: '스타트업 인수 제안',
    category: 'FINANCE',
    minFloor: 20,
    description: '유망한 기술 스타트업이 매각을 원한다. 기술은 좋지만 실적은 없다.',
    choices: [
      {
        id: 'A',
        label: '인수한다',
        type: 'GAMBLE',
        outcome: [
          { prob: 0.50, result: { capitalChange: '-LG', qualityChange: 2, chainEventId: 'I16_2' } },
          { prob: 0.50, result: { capitalChange: '-LG', qualityChange: 1 } },
        ],
      },
      {
        id: 'B',
        label: '지분 일부만 투자',
        type: 'NORMAL',
        outcome: [
          { prob: 0.60, result: { capitalChange: '-SM', qualityChange: 1 } },
          { prob: 0.40, result: { capitalChange: '-SM' } },
        ],
      },
      {
        id: 'C',
        label: '패스',
        type: 'SAFE',
        outcome: { capitalChange: 0 },
      },
    ],
  },
  {
    id: 'I16_2',
    title: '인수한 스타트업의 신기술',
    category: 'PRODUCTION',
    chainOnly: true,
    description: '지난달 인수한 스타트업이 공정 혁신 기술을 완성했다. 어떻게 활용할까?',
    choices: [
      {
        id: 'A',
        label: '우리 공장에 적용',
        type: 'SAFE',
        outcome: { costReduction: 0.08, qualityChange: 1 },
      },
      {
        id: 'B',
        label: '특허를 다른 회사에 판매',
        type: 'NORMAL',
        outcome: [
          { prob: 0.70, result: { capitalChange: '+LG' } },
          { prob: 0.30, result: { capitalChange: '+MD' } },
        ],
      },
    ],
  },
  {
    id: 'I17',
    title: '탈세 유혹',
    category: 'FINANCE',
    description: '회계 담당자가 매출 일부를 누락하면 세금을 줄일 수 있다고 귀띔한다.',
    choices: [
      {
        id: 'A',
        label: '정직하게 신고',
        type: 'SAFE',
        outcome: { capitalChange: 0, creditChange: 3 },
      },
      {
        id: 'B',
        label: '절세 컨설팅만 받는다',
        type: 'NORMAL',
        outcome: { capitalChange: '+SM' },
      },
      {
        id: 'C',
        label: '매출 누락',
        type: 'ABSURD',
        outcome: [
          { prob: 0.25, result: { capitalChange: '+MD' } },
          { prob: 0.75, result: { capitalChange: '-LG', creditChange: -10, brandChange: -5, healthChange: -2 } },
        ],
      },
    ],
  },
  {
    id: 'I18',
    title: '해외 진출 제안',
    category: 'MARKET',
    phases: ['growth', 'stable', 'boom'],
    minFloor: 30,
    description: '해외 바이어가 수출 계약을 제안했다. 환율 변동이 변수다.',
    choices: [
      {
        id: 'A',
        label: '소량 시범 수출',
        type: 'NORMAL',
        outcome: [
          { prob: 0.70, result: { capitalChange: '+SM', awarenessChange: 5 } },
          { prob: 0.30, result: { capitalChange: '-SM' } },
        ],
      },
      {
        id: 'B',
        label: '본격 수출 계약',
        type: 'GAMBLE',
        outcome: [
          { prob: 0.45, result: { capitalChange: '+LG', brandChange: 2, orderCapChange: 300 } },
          { prob: 0.55, result: { capitalChange: '-MD', creditChange: -2 } },
        ],
      },
      {
        id: 'C',
        label: '내수 집중',
        type: 'SAFE',
        outcome: { capitalChange: 0 },
      },
    ],
  },
  {
    id: 'I19',
    title: '노조 임금 협상',
    category: 'HR',
    minFloor: 25,
    description: '노동조합이 물가 상승을 이유로 임금 인상을 요구한다.',
    choices: [
      {
        id: 'A',
        label: '물가 상승률만큼 인상',
        type: 'SAFE',
        outcome: { capitalChange: '-SM', qualityChange: 1 },
      },
      {
        id: 'B',
        label: '성과급으로 대체 제안',
        type: 'NORMAL',
        outcome: [
          { prob: 0.60, result: { capitalChange: '-SM', qualityChange: 1, brandChange: 1 } },
          { prob: 0.40, result: { capitalChange: 0, chainEventId: 'I19_2' } },
        ],
      },
      {
        id: 'C',
        label: '동결',
        type: 'GAMBLE',
        outcome: [
          { prob: 0.30, result: { capitalChange: '+SM' } },
          { prob: 0.70, result: { capitalChange: 0, chainEventId: 'I19_2' } },
        ],
      },
    ],
  },
  {
    id: 'I19_2',
    title: '파업 돌입',
    category: 'HR',
    chainOnly: true,
    description: '협상이 결렬되어 노조가 파업에 들어갔다. 생산 라인이 멈췄다.',
    choices: [
      {
        id: 'A',
        label: '요구 수용하고 조기 타결',
        type: 'SAFE',
        outcome: { capitalChange: '-MD', orderCapChange: -100 },
      },
      {
        id: 'B',
        label: '버티기',
        type: 'GAMBLE',
        outcome: [
          { prob: 0.40, result: { capitalChange: '-SM', orderCapChange: -200 } },
          { prob: 0.60, result: { capitalChange: '-LG', orderCapChange: -300, brandChange: -3, healthChange: -1 } },
        ],
      },
    ],
  },
  {
    id: 'I20',
    title: '온라인 리뷰 폭발',
    category: 'MARKETING',
    phases: ['boom', 'growth', 'stable'],
    description: '유명 리뷰어가 우리 제품을 극찬했다. 갑자기 주문이 몰린다.',
    choices: [
      {
        id: 'A',
        label: '감사 이벤트로 화제 키우기',
        type: 'NORMAL',
        outcome: [
          { prob: 0.75, result: { capitalChange: '-SM', awarenessChange: 15, brandChange: 1 } },
          { prob: 0.25, result: { capitalChange: '-SM', awarenessChange: 5 } },
        ],
      },
      {
        id: 'B',
        label: '그대로 둔다',
        type: 'SAFE',
        outcome: { awarenessChange: 6 },
      },
    ],
  },
]
