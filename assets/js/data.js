/* ============================================================
   마비노기 듀얼: 에린 아레나 — 데이터 (카드 · 덱 · 스토리 · 상점)
   ============================================================ */
window.MD = window.MD || {};
(function (MD) {
  'use strict';

  MD.ATTRS = {
    G: { key: 'G', name: '골드', color: '#f5c542', c1: '#ffe07a', c2: '#b9821d', c3: '#5c3d09', glow: 'rgba(245,197,66,.75)', ink: '#2b1c04' },
    M: { key: 'M', name: '마나', color: '#7b8cff', c1: '#b9c4ff', c2: '#4a5bd6', c3: '#1d2670', glow: 'rgba(110,130,255,.8)', ink: '#0c1240' },
    L: { key: 'L', name: '빛', color: '#ffe9a3', c1: '#fffbe0', c2: '#d9b24c', c3: '#6d5320', glow: 'rgba(255,232,150,.85)', ink: '#33260a' },
    D: { key: 'D', name: '어둠', color: '#b56bff', c1: '#e2b6ff', c2: '#7a2fd1', c3: '#2c0f55', glow: 'rgba(170,90,255,.8)', ink: '#180635' },
    N: { key: 'N', name: '자연', color: '#5fe08a', c1: '#b6f5c8', c2: '#2c9d5c', c3: '#0f3d24', glow: 'rgba(90,225,140,.8)', ink: '#06230f' }
  };
  MD.ATTR_ORDER = ['G', 'M', 'L', 'D', 'N'];

  MD.RARITY = {
    common: { key: 'common', name: '일반', color: '#b8bcc8', stars: 1, dupGems: 3 },
    rare: { key: 'rare', name: '희귀', color: '#57b8ff', stars: 2, dupGems: 8 },
    epic: { key: 'epic', name: '영웅급', color: '#c27bff', stars: 3, dupGems: 20 },
    legend: { key: 'legend', name: '전설', color: '#ffc63d', stars: 4, dupGems: 60 },
    hero: { key: 'hero', name: '신화', color: '#ff7ad9', stars: 5, dupGems: 120 },
    primordial: { key: 'primordial', name: '태초', color: '#9fefff', stars: 6, dupGems: 500 },
    /* v13: 👑 보스 — 스토리 최고 난이도 보스 격파로만 얻는 전용 등급 (진홍 + 로열 골드) */
    boss: { key: 'boss', name: '보스', icon: '👑', color: '#ff4d6d', color2: '#f6c453', stars: 6, dupGems: 300 },
    /* v26: ✦ 초월 — 31일 출석 최종 보상 전용 등급 (보라 + 황금) · 팩·조합소·아레나 등장 0% */
    mythic: { key: 'mythic', name: '초월', icon: '📅', color: '#e2b6ff', color2: '#ffd76a', stars: 6, dupGems: 500 }
  };
  /* 등급순 정렬: 초월 → 태초 → 보스 → 신화 → 전설 → 영웅급 → 희귀 → 일반 */
  MD.RARITY_ORDER = ['mythic', 'primordial', 'boss', 'hero', 'legend', 'epic', 'rare', 'common'];
  /* 필터 칩 순서: 초월 → 보스 → 태초 → 신화 → 전설 → 영웅급 → 희귀 → 일반 */
  MD.RARITY_FILTER_ORDER = ['mythic', 'boss', 'primordial', 'hero', 'legend', 'epic', 'rare', 'common'];

  MD.KW_INFO = {
    guard: { name: '수호', desc: '인접한 레인의 아군(영웅 포함)이 공격받을 때 대신 맞아냅니다.' },
    rush: { name: '속공', desc: '소환한 턴에도 즉시 공격합니다.' },
    vamp: { name: '흡혈', desc: '가한 피해만큼 내 영웅을 회복합니다.' },
    pierce: { name: '관통', desc: '대상의 남은 HP를 초과한 피해가 상대 영웅에게 전달됩니다.' },
    regen: { name: '재생', desc: '내 턴 종료 시 HP를 회복합니다.' },
    mres: { name: '마법 내성', desc: '주문 피해를 수치만큼 줄입니다.' },
    reborn: { name: '부활', desc: '처음 죽을 때 HP를 회복하고 한 번 되살아납니다.' },
    poison: { name: '독', desc: '내 턴 종료 시 피해를 입습니다. (방어 무시)' },
    ignoreGuard: { name: '수호 무시', desc: '공격할 때 인접한 수호 크리처를 무시하고 정면의 대상(또는 광란의 무작위 대상)을 그대로 타격합니다.' },
    /* v82: ⚡ 매복 — 소환한 턴에 맞은편 레인이 비어 있으면 그 턴 즉시 1회 기습 공격 */
    ambush: { name: '매복', desc: '소환한 턴에 맞은편 레인이 비어 있으면 그 턴 즉시 1회 기습 공격합니다. (기습이 끝나면 그 턴에는 다시 공격하지 않습니다 · 인접한 수호 크리처가 대신 맞을 수 있습니다)' }
  };

  /* ============ ⚡ v82 필드 결계(Field Aura) — 원작 G3·G4 확장팩 시즌 룰 (3턴 지속 · 매 턴 시작 시 1회 발동) ============
     · 전투 중 state.fieldAura = { id, turns, owner } 로 저장되고, 전장 상단 요일 배지 옆에 배지로 표시된다.
     · storm_sea(폭풍의 해역): 매 턴 시작 시 모든 크리처 1 피해 / holy_ward(성광의 결계): 시전자 아군 크리처 1 회복
     · abyss_mist(심연의 안개): 3턴간 시전자의 어둠·마법 주문 피해 +1 */
  MD.FIELD_AURA_TURNS = 3;
  MD.FIELD_AURAS = [
    { id: 'storm_sea', name: '폭풍의 해역', icon: '⚡', attr: 'M', color: '#9fe6ff', turns: 3, effect: 'storm', short: '전체 1 피해',
      desc: '매 턴 시작 시 모든 크리처에게 1 피해.' },
    { id: 'holy_ward', name: '성광의 결계', icon: '✨', attr: 'L', color: '#ffe9a3', turns: 3, effect: 'heal', short: '아군 1 회복',
      desc: '매 턴 시작 시 시전자 아군 크리처 모두 1 회복.' },
    { id: 'abyss_mist', name: '심연의 안개', icon: '🌑', attr: 'D', color: '#b56bff', turns: 3, effect: 'amp', short: '어둠·마법 주문 +1',
      desc: '3턴간 시전자의 어둠·마법 주문 피해 +1.' }
  ];
  MD.FIELD_AURA_BY_ID = {};
  MD.FIELD_AURAS.forEach(function (a) { MD.FIELD_AURA_BY_ID[a.id] = a; });
  MD.fieldAuraInfo = function (id) { return MD.FIELD_AURA_BY_ID[id] || null; };

  /* ---------------- 카드 정의 ----------------
     lv[0..2] = Lv.1 / Lv.2 / Lv.3
     creature: cost, atk, hp, kw[], entry[], death[], text
     spell:    cost, target('none'|'enemyCreature'|'allyCreature'), eff[], text
  ------------------------------------------------- */
  const C = [];

  // ============ 골드 (G) ============
  C.push({
    id: 'g_knight', name: '성실한 기사', attr: 'G', type: 'creature', rarity: 'common',
    lore: '에린의 변경을 지키는 젊은 기사. 새벽마다 검을 닦는 것이 유일한 습관이다.',
    evolveOnHeroLevel: 3, evolveTo: 'g_captain',
    lv: [
      { cost: 1, atk: 2, hp: 3, kw: [], text: '—' },
      { cost: 2, atk: 4, hp: 5, kw: ['guard'], text: '수호' },
      { cost: 3, atk: 6, hp: 8, kw: ['guard'], entry: [{ op: 'healHero', v: 3 }], text: '수호. 등장: 내 영웅 3 회복.' }
    ]
  });
  C.push({
    id: 'g_bomber', name: '폭탄 고블린', attr: 'G', type: 'creature', rarity: 'common',
    lore: '안전핀을 뽑고도 웃는 걸 보면, 녀석은 처음부터 돌아올 생각이 없다.',
    evolveOnHeroLevel: 2, evolveTo: 'g_goblin_bomber',
    lv: [
      { cost: 1, atk: 2, hp: 1, death: [{ op: 'dmgEnemyHero', v: 2 }], text: '유언: 상대 영웅에게 2 피해.' },
      { cost: 2, atk: 4, hp: 2, death: [{ op: 'dmgEnemyHero', v: 3 }], text: '유언: 상대 영웅에게 3 피해.' },
      { cost: 3, atk: 4, hp: 3, death: [{ op: 'dmgEnemyHero', v: 4 }, { op: 'dmgAllEnemy', v: 1 }], text: '유언: 상대 영웅에게 4 피해, 모든 적 크리처에게 1 피해.' }
    ]
  });
  C.push({
    id: 'g_goldarmor', name: '황금 갑옷', attr: 'G', type: 'creature', rarity: 'common',
    lore: '드워프 대장장이의 마지막 작품. 갑옷 속에 빈 몸이 없는데도 스스로 걸어간다.',
    lv: [
      { cost: 2, atk: 1, hp: 4, kw: ['guard', 'mres:1'], text: '수호, 마법 내성 1' },
      { cost: 3, atk: 2, hp: 7, kw: ['guard', 'mres:2'], text: '수호, 마법 내성 2' },
      { cost: 5, atk: 4, hp: 10, kw: ['guard', 'mres:3', 'regen:2'], text: '수호, 마법 내성 3, 재생 2' }
    ]
  });
  C.push({
    id: 'g_captain', name: '용병 대장', attr: 'G', type: 'creature', rarity: 'rare',
    lore: '"돈만 준다면, 용맹까지 덤으로 팔지." — 어깨에 낡은 흉터가 말을 대신한다.',
    evolveOnHeroLevel: 3, evolveTo: 'g_warlord',
    lv: [
      { cost: 3, atk: 3, hp: 4, entry: [{ op: 'buffRandomAlly', atk: 1, hp: 1, n: 1 }], text: '등장: 무작위 아군 크리처 1명 +1/+1.' },
      { cost: 4, atk: 5, hp: 6, entry: [{ op: 'buffAllAlly', atk: 1, hp: 1 }], text: '등장: 내 크리처 모두 +1/+1.' },
      { cost: 6, atk: 7, hp: 9, entry: [{ op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 4 }], text: '등장: 내 크리처 모두 +2/+2, 내 영웅 4 회복.' }
    ]
  });
  C.push({
    id: 'g_golem', name: '기계 골렘', attr: 'G', type: 'creature', rarity: 'epic',
    lore: '수백 개의 톱니와 증기관이 맞물려 움직인다. 가슴 속 화로는 결코 꺼지지 않는다.',
    lv: [
      { cost: 4, atk: 4, hp: 5, kw: ['guard'], death: [{ op: 'summonToken', token: 'tok_gear', count: 1 }], text: '수호. 유언: 2/2 기계 병사 소환.' },
      { cost: 6, atk: 6, hp: 8, kw: ['guard'], death: [{ op: 'summonToken', token: 'tok_gear2', count: 1 }], text: '수호. 유언: 3/3 기계 병사 소환.' },
      { cost: 8, atk: 9, hp: 12, kw: ['guard', 'pierce'], death: [{ op: 'summonToken', token: 'tok_gear3', count: 1 }], text: '수호, 관통. 유언: 4/4 강철 골렘 소환.' }
    ]
  });
  C.push({
    id: 'g_warlord', name: '황금의 지휘관 발칸', attr: 'G', type: 'creature', rarity: 'legend',
    lore: '천 명의 황금 기사를 한 몸으로 이끄는 전장의 왕. 그의 함성에 깃발이 휘어진다.',
    lv: [
      { cost: 5, atk: 5, hp: 5, kw: ['guard'], entry: [{ op: 'healHero', v: 5 }], text: '수호. 등장: 내 영웅 5 회복.' },
      { cost: 7, atk: 8, hp: 8, kw: ['guard', 'pierce'], entry: [{ op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 5 }], text: '수호, 관통. 등장: 내 크리처 모두 +1/+1, 내 영웅 5 회복.' },
      { cost: 9, atk: 12, hp: 12, kw: ['guard', 'pierce', 'vamp'], entry: [{ op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 8 }, { op: 'dmgRandomEnemy', v: 2, n: 1 }], text: '수호, 관통, 흡혈. 등장: 내 크리처 모두 +2/+2, 내 영웅 8 회복, 무작위 적 크리처 1명에게 2 피해.' }
    ]
  });
  C.push({
    id: 'g_hero_kadan', name: '황금 용병왕 카단', attr: 'G', type: 'creature', rarity: 'hero', evolveTo: 'g_emperor_kadan', evolveOnHeroLevel: 3,
    lore: '빈민가의 용병에서 왕좌에 오른 사나이. 황금 사자 문장이 그의 길을 밝힌다.',
    lv: [
      { cost: 4, atk: 4, hp: 4, entry: [{ op: 'addRes', attr: 'G', v: 1 }], text: '등장: 골드 +1.' },
      { cost: 6, atk: 6, hp: 6, kw: ['pierce'], entry: [{ op: 'addRes', attr: 'G', v: 1 }, { op: 'buffAllAlly', atk: 1, hp: 1 }], text: '관통. 등장: 골드 +1, 내 크리처 모두 +1/+1.' },
      { cost: 8, atk: 9, hp: 10, kw: ['guard', 'pierce'], entry: [{ op: 'addRes', attr: 'G', v: 2 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'summonToken', token: 'tok_gear2', count: 1 }], text: '수호, 관통. 등장: 골드 +2, 내 크리처 모두 +2/+2, 3/3 기계 병사 소환.' }
    ]
  });
  C.push({
    id: 'g_trade', name: '상인의 거래', attr: 'G', type: 'spell', rarity: 'rare',
    lore: '"죽은 자의 물건도 다시 팔 수 있다면, 그게 바로 상인의 길이지."',
    lv: [
      { cost: 1, target: 'none', eff: [{ op: 'recallRandom', n: 1 }, { op: 'addRes', attr: 'G', v: 1 }], text: '내 묘지에서 무작위 카드 1장을 손패로 되돌리고 골드 +1.' },
      { cost: 2, target: 'none', eff: [{ op: 'recallRandom', n: 2 }, { op: 'addRes', attr: 'G', v: 1 }], text: '내 묘지에서 무작위 카드 2장을 손패로 되돌리고 골드 +1.' },
      { cost: 3, target: 'none', eff: [{ op: 'recallRandom', n: 3 }, { op: 'addRes', attr: 'G', v: 2 }, { op: 'healHero', v: 3 }], text: '내 묘지에서 무작위 카드 3장을 손패로 되돌리고 골드 +2, 내 영웅 3 회복.' }
    ]
  });
  C.push({
    id: 'g_firebomb', name: '화염 폭격', attr: 'G', type: 'spell', rarity: 'common',
    lore: '대포와 연금술의 화약이 하늘을 붉게 물들인다. 남는 것은 재뿐이다.',
    lv: [
      { cost: 2, target: 'enemyCreature', eff: [{ op: 'dmgChosen', v: 2 }], text: '적 크리처 1명에게 2 피해.' },
      { cost: 3, target: 'enemyCreature', eff: [{ op: 'dmgChosen', v: 4 }], text: '적 크리처 1명에게 4 피해.' },
      { cost: 5, target: 'enemyCreature', eff: [{ op: 'chain', v: 6, v2: 2 }], text: '적 크리처 1명에게 6 피해, 인접한 적 크리처에게 2 피해.' }
    ]
  });
  C.push({
    id: 'g_oath', name: '황금의 맹세', attr: 'G', type: 'spell', rarity: 'epic',
    lore: '황금의 서약을 새긴 자에게는, 강철이 부러져도 무너지지 않는 방패가 주어진다.',
    lv: [
      { cost: 1, target: 'allyCreature', eff: [{ op: 'buffChosenAlly', atk: 1, hp: 1 }, { op: 'grantKeywordChosenAlly', kw: 'guard' }], text: '아군 크리처 1명 +1/+1 및 수호 부여.' },
      { cost: 2, target: 'allyCreature', eff: [{ op: 'buffChosenAlly', atk: 2, hp: 2 }, { op: 'grantKeywordChosenAlly', kw: 'guard' }], text: '아군 크리처 1명 +2/+2 및 수호 부여.' },
      { cost: 4, target: 'none', eff: [{ op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'grantKeywordAllAlly', kw: 'guard' }], text: '내 크리처 모두 +2/+2 및 수호 부여.' }
    ]
  });

  // ============ 마나 (M) ============
  C.push({
    id: 'm_ice_mage', name: '얼음 마법사', attr: 'M', type: 'creature', rarity: 'common',
    lore: '스치는 숨결마다 서리가 내린다. 그녀가 지나간 자리엔 얼음꽃이 핀다.',
    evolveOnHeroLevel: 3, evolveTo: 'm_icegiant',
    lv: [
      { cost: 1, atk: 1, hp: 2, kw: ['mres:1'], entry: [{ op: 'dmgRandomEnemy', v: 1, n: 1 }], text: '마법 내성 1. 등장: 무작위 적 크리처 1명에게 1 피해.' },
      { cost: 2, atk: 2, hp: 3, kw: ['mres:2'], entry: [{ op: 'dmgRandomEnemy', v: 2, n: 1 }], text: '마법 내성 2. 등장: 무작위 적 크리처 1명에게 2 피해.' },
      { cost: 4, atk: 4, hp: 5, kw: ['mres:2'], entry: [{ op: 'dmgRandomEnemy', v: 3, n: 1 }], text: '마법 내성 2. 등장: 무작위 적 크리처 1명에게 3 피해.' }
    ]
  });
  C.push({
    id: 'm_storm', name: '번개 정령', attr: 'M', type: 'creature', rarity: 'common',
    lore: '천둥 구름 속에서 태어난 정령. 가만히 있지 못하고 늘 번쩍이며 달려든다.',
    lv: [
      { cost: 1, atk: 2, hp: 1, kw: ['rush'], text: '속공' },
      { cost: 2, atk: 3, hp: 2, kw: ['rush'], text: '속공' },
      { cost: 4, atk: 6, hp: 3, kw: ['rush', 'pierce'], text: '속공, 관통' }
    ]
  });
  C.push({
    id: 'm_scholar', name: '비전 학자', attr: 'M', type: 'creature', rarity: 'rare',
    lore: '금지된 서고의 책장을 손수 정리한 사람. 마력의 흐름을 손끝에서 읽어낸다.',
    evolveOnHeroLevel: 3, evolveTo: 'm_archmage',
    lv: [
      { cost: 2, atk: 1, hp: 3, entry: [{ op: 'addRes', attr: 'M', v: 1 }], text: '등장: 마나 +1.' },
      { cost: 3, atk: 2, hp: 4, entry: [{ op: 'addRes', attr: 'M', v: 2 }, { op: 'recallRandom', n: 1 }], text: '등장: 마나 +2, 내 묘지에서 무작위 카드 1장을 손패로.' },
      { cost: 5, atk: 3, hp: 6, kw: ['mres:2'], entry: [{ op: 'addRes', attr: 'M', v: 2 }, { op: 'recallRandom', n: 2 }], text: '마법 내성 2. 등장: 마나 +2, 내 묘지에서 무작위 카드 2장을 손패로.' }
    ]
  });
  C.push({
    id: 'm_icegiant', name: '얼음 거인', attr: 'M', type: 'creature', rarity: 'epic',
    lore: '빙하의 심장에서 깨어난 거인. 한 걸음마다 대지가 얼어붙는다.',
    lv: [
      { cost: 3, atk: 1, hp: 5, kw: ['guard', 'regen:1'], text: '수호, 재생 1' },
      { cost: 5, atk: 3, hp: 8, kw: ['guard', 'regen:2', 'mres:2'], text: '수호, 재생 2, 마법 내성 2' },
      { cost: 7, atk: 5, hp: 11, kw: ['guard', 'regen:3', 'mres:3'], entry: [{ op: 'dmgAllEnemy', v: 2 }], text: '수호, 재생 3, 마법 내성 3. 등장: 모든 적 크리처에게 2 피해.' }
    ]
  });
  C.push({
    id: 'm_witchlady', name: '폭풍의 탑주 아르카', attr: 'M', type: 'creature', rarity: 'legend',
    lore: '하늘에 떠 있는 마법탑의 주인. 그녀가 손을 들면 폭풍이 고개를 숙인다.',
    lv: [
      { cost: 4, atk: 3, hp: 5, entry: [{ op: 'dmgRandomEnemy', v: 3, n: 1 }], text: '등장: 무작위 적 크리처 1명에게 3 피해.' },
      { cost: 6, atk: 5, hp: 7, entry: [{ op: 'dmgRandomEnemy', v: 3, n: 2 }], text: '등장: 무작위 적 크리처 2명에게 각각 3 피해.' },
      { cost: 8, atk: 8, hp: 9, kw: ['pierce'], entry: [{ op: 'dmgAllEnemy', v: 4 }], text: '관통. 등장: 모든 적 크리처에게 4 피해.' }
    ]
  });
  C.push({
    id: 'm_archmage', name: '차원의 대마도사', attr: 'M', type: 'creature', rarity: 'hero', evolveTo: 'm_prime_archmage', evolveOnHeroLevel: 3,
    lore: '무수한 차원의 문을 열고 닫는 존재. 별들의 이름을 외우면 현실이 굽어 보인다.',
    lv: [
      { cost: 4, atk: 3, hp: 4, entry: [{ op: 'addRes', attr: 'M', v: 1 }, { op: 'dmgRandomEnemy', v: 2, n: 1 }], text: '등장: 마나 +1, 무작위 적 크리처 1명에게 2 피해.' },
      { cost: 6, atk: 5, hp: 6, entry: [{ op: 'addRes', attr: 'M', v: 2 }, { op: 'dmgRandomEnemy', v: 3, n: 1 }, { op: 'recallRandom', n: 1 }], text: '등장: 마나 +2, 무작위 적 크리처 1명에게 3 피해, 내 묘지에서 카드 1장을 손패로.' },
      { cost: 8, atk: 8, hp: 8, kw: ['mres:3'], entry: [{ op: 'addRes', attr: 'M', v: 2 }, { op: 'dmgAllEnemy', v: 3 }, { op: 'recallRandom', n: 2 }], text: '마법 내성 3. 등장: 마나 +2, 모든 적 크리처에게 3 피해, 내 묘지에서 카드 2장을 손패로.' }
    ]
  });
  C.push({
    id: 'm_fireball', name: '파이어볼', attr: 'M', type: 'spell', rarity: 'common',
    lore: '가장 오래되고, 가장 확실한 해답. 뜨겁게 타오르는 마법의 정석.',
    lv: [
      { cost: 2, target: 'enemyCreature', eff: [{ op: 'dmgChosen', v: 3 }], text: '적 크리처 1명에게 3 피해.' },
      { cost: 3, target: 'enemyCreature', eff: [{ op: 'dmgChosen', v: 5 }], text: '적 크리처 1명에게 5 피해.' },
      { cost: 5, target: 'enemyCreature', eff: [{ op: 'dmgChosen', v: 8 }], text: '적 크리처 1명에게 8 피해.' }
    ]
  });
  C.push({
    id: 'm_frostshield', name: '프로즌 실드', attr: 'M', type: 'spell', rarity: 'rare',
    lore: '육각형 얼음 결정이 겹겹이 둘러싸며, 불길조차 그 앞에서 얼어붙는다.',
    lv: [
      { cost: 1, target: 'allyCreature', eff: [{ op: 'buffChosenAlly', atk: 0, hp: 3 }, { op: 'mresChosen', v: 2 }], text: '아군 크리처 1명 +0/+3 및 마법 내성 2 부여.' },
      { cost: 2, target: 'allyCreature', eff: [{ op: 'buffChosenAlly', atk: 0, hp: 5 }, { op: 'mresChosen', v: 3 }], text: '아군 크리처 1명 +0/+5 및 마법 내성 3 부여.' },
      { cost: 3, target: 'allyCreature', eff: [{ op: 'buffChosenAlly', atk: 2, hp: 7 }, { op: 'mresChosen', v: 3 }, { op: 'grantKeywordChosenAlly', kw: 'guard' }], text: '아군 크리처 1명 +2/+7, 마법 내성 3 및 수호 부여.' }
    ]
  });
  C.push({
    id: 'm_drain', name: '마나 흡수', attr: 'M', type: 'spell', rarity: 'epic',
    lore: '상대의 마력이 실처럼 뽑혀 나와 내 손끝에 모인다. 전장의 균형이 기운다.',
    lv: [
      { cost: 1, target: 'none', eff: [{ op: 'drainEnemyRes', v: 1 }, { op: 'addRes', attr: 'M', v: 1 }], text: '상대의 가장 많은 자원 1 감소. 내 마나 +1.' },
      { cost: 2, target: 'none', eff: [{ op: 'drainEnemyRes', v: 2 }, { op: 'addRes', attr: 'M', v: 2 }, { op: 'dmgRandomEnemy', v: 1, n: 1 }], text: '상대의 가장 많은 자원 2 감소. 내 마나 +2, 무작위 적 크리처 1명에게 1 피해.' },
      { cost: 4, target: 'none', eff: [{ op: 'drainEnemyRes', v: 3 }, { op: 'addRes', attr: 'M', v: 3 }, { op: 'dmgAllEnemy', v: 1 }], text: '상대의 가장 많은 자원 3 감소. 내 마나 +3, 모든 적 크리처에게 1 피해.' }
    ]
  });
  C.push({
    id: 'm_warp', name: '시공간 이동', attr: 'M', type: 'spell', rarity: 'rare',
    lore: '한 걸음이 차원을 가른다. 돌아온 아군은 다른 자리에서 적을 노린다.',
    lv: [
      { cost: 1, target: 'allyCreature', eff: [{ op: 'bounceChosenAlly' }, { op: 'dmgRandomEnemyFromChosenAtk', bonus: 0, n: 1 }], text: '아군 크리처 1명을 손패로 되돌리고, 그 공격력만큼 무작위 적 크리처 1명에게 피해.' },
      { cost: 2, target: 'allyCreature', eff: [{ op: 'bounceChosenAlly' }, { op: 'dmgRandomEnemyFromChosenAtk', bonus: 1, n: 1 }, { op: 'addRes', attr: 'M', v: 1 }], text: '아군 크리처 1명을 손패로 되돌리고, 그 공격력+1만큼 무작위 적 크리처 1명에게 피해. 마나 +1.' },
      { cost: 3, target: 'allyCreature', eff: [{ op: 'bounceChosenAlly' }, { op: 'dmgRandomEnemyFromChosenAtk', bonus: 2, n: 1 }, { op: 'addRes', attr: 'M', v: 2 }], text: '아군 크리처 1명을 손패로 되돌리고, 그 공격력+2만큼 무작위 적 크리처 1명에게 피해. 마나 +2.' }
    ]
  });

  // ============ 빛 (L) ============
  C.push({
    id: 'l_priest', name: '빛의 사제', attr: 'L', type: 'creature', rarity: 'common',
    lore: '기도 한 마디에 상처가 아물곤 한다. 그녀가 웃으면 병사들도 일어선다.',
    evolveOnHeroLevel: 2, evolveTo: 'l_cleric',
    lv: [
      { cost: 1, atk: 1, hp: 2, entry: [{ op: 'healHero', v: 2 }], text: '등장: 내 영웅 2 회복.' },
      { cost: 2, atk: 2, hp: 3, entry: [{ op: 'healHero', v: 4 }, { op: 'buffRandomAlly', atk: 1, hp: 1, n: 1 }], text: '등장: 내 영웅 4 회복, 무작위 아군 1명 +1/+1.' },
      { cost: 4, atk: 4, hp: 5, entry: [{ op: 'healHero', v: 6 }, { op: 'buffAllAlly', atk: 1, hp: 1 }], text: '등장: 내 영웅 6 회복, 내 크리처 모두 +1/+1.' }
    ]
  });
  C.push({
    id: 'l_acolyte', name: '빛의 수련생', attr: 'L', type: 'creature', rarity: 'common',
    lore: '아직 축복의 주문은 서툴지만, 손끝의 온기는 진심이다.',
    evolveOnHeroLevel: 2, evolveTo: 'l_priest',
    lv: [
      { cost: 1, atk: 1, hp: 2, entry: [{ op: 'buffRandomAlly', atk: 1, hp: 1, n: 1 }], text: '등장: 무작위 아군 크리처 1명 +1/+1.' },
      { cost: 2, atk: 2, hp: 3, entry: [{ op: 'buffRandomAlly', atk: 1, hp: 1, n: 2 }], text: '등장: 무작위 아군 크리처 2명 +1/+1.' },
      { cost: 3, atk: 4, hp: 5, entry: [{ op: 'buffAllAlly', atk: 1, hp: 1 }], text: '등장: 내 크리처 모두 +1/+1.' }
    ]
  });
  C.push({
    id: 'l_paladin', name: '성기사', attr: 'L', type: 'creature', rarity: 'rare',
    lore: '성역의 서약을 지키는 은빛 방패. 그가 선 자리에 악은 발을 들이지 못한다.',
    lv: [
      { cost: 2, atk: 2, hp: 3, kw: ['guard'], text: '수호' },
      { cost: 3, atk: 4, hp: 5, kw: ['guard'], entry: [{ op: 'buffRandomAlly', atk: 1, hp: 1, n: 1 }], text: '수호. 등장: 무작위 아군 1명 +1/+1.' },
      { cost: 5, atk: 6, hp: 8, kw: ['guard'], entry: [{ op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 3 }], text: '수호. 등장: 내 크리처 모두 +1/+1, 내 영웅 3 회복.' }
    ]
  });
  C.push({
    id: 'l_angel', name: '수호 천사', attr: 'L', type: 'creature', rarity: 'epic',
    lore: '하늘에서 내려온 빛의 날개. 그 그림자가 드리우는 곳에 치유가 깃든다.',
    lv: [
      { cost: 3, atk: 2, hp: 4, kw: ['guard', 'regen:2'], entry: [{ op: 'healHero', v: 3 }], text: '수호, 재생 2. 등장: 내 영웅 3 회복.' },
      { cost: 5, atk: 4, hp: 6, kw: ['guard', 'regen:2', 'mres:2'], entry: [{ op: 'healHero', v: 5 }], text: '수호, 재생 2, 마법 내성 2. 등장: 내 영웅 5 회복.' },
      { cost: 7, atk: 6, hp: 10, kw: ['guard', 'regen:3', 'mres:3'], entry: [{ op: 'healHero', v: 8 }, { op: 'buffAllAlly', atk: 1, hp: 1 }], text: '수호, 재생 3, 마법 내성 3. 등장: 내 영웅 8 회복, 내 크리처 모두 +1/+1.' }
    ]
  });
  C.push({
    id: 'l_archangel', name: '심판의 대천사', attr: 'L', type: 'creature', rarity: 'legend',
    lore: '하늘의 문이 열리고, 불꽃 검을 든 대천사가 심판의 나팔을 부는다.',
    lv: [
      { cost: 4, atk: 4, hp: 4, entry: [{ op: 'dmgRandomEnemy', v: 2, n: 1 }], text: '등장: 무작위 적 크리처 1명에게 2 피해.' },
      { cost: 6, atk: 6, hp: 6, entry: [{ op: 'dmgAllEnemy', v: 2 }], text: '등장: 모든 적 크리처에게 2 피해.' },
      { cost: 8, atk: 9, hp: 9, entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'healHero', v: 5 }], text: '등장: 모든 적 크리처에게 3 피해, 내 영웅 5 회복.' }
    ]
  });
  C.push({
    id: 'l_sanctuary', name: '성역의 수호자', attr: 'L', type: 'creature', rarity: 'hero',
    lore: '성역의 문을 지키는 황금의 기사. 무너져도 마지막 축복을 남긴다.',
    lv: [
      { cost: 4, atk: 3, hp: 6, kw: ['guard', 'mres:2'], text: '수호, 마법 내성 2' },
      { cost: 6, atk: 5, hp: 9, kw: ['guard', 'mres:3'], death: [{ op: 'buffAllAlly', atk: 1, hp: 1 }], text: '수호, 마법 내성 3. 유언: 내 크리처 모두 +1/+1.' },
      { cost: 8, atk: 8, hp: 13, kw: ['guard', 'mres:3', 'regen:3'], death: [{ op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 5 }], text: '수호, 마법 내성 3, 재생 3. 유언: 내 크리처 모두 +2/+2, 내 영웅 5 회복.' }
    ]
  });
  C.push({
    id: 'l_heal', name: '신성한 치유', attr: 'L', type: 'spell', rarity: 'common',
    lore: '하늘에서 내려온 따스한 빛기둥이 상처를 감싼다.',
    lv: [
      { cost: 1, target: 'allyCreature', eff: [{ op: 'healChosenAlly', v: 3 }, { op: 'buffChosenAlly', atk: 0, hp: 2 }, { op: 'healHero', v: 4 }], text: '아군 크리처 1명 3 회복 및 +0/+2. 내 영웅 4 회복.' },
      { cost: 2, target: 'allyCreature', eff: [{ op: 'healChosenAlly', v: 4 }, { op: 'buffChosenAlly', atk: 1, hp: 3 }, { op: 'healHero', v: 7 }], text: '아군 크리처 1명 4 회복 및 +1/+3. 내 영웅 7 회복.' },
      { cost: 3, target: 'allyCreature', eff: [{ op: 'healChosenAlly', v: 6 }, { op: 'buffChosenAlly', atk: 2, hp: 5 }, { op: 'healHero', v: 12 }], text: '아군 크리처 1명 6 회복 및 +2/+5. 내 영웅 12 회복.' }
    ]
  });
  C.push({
    id: 'l_judgment', name: '심판의 빛', attr: 'L', type: 'spell', rarity: 'rare',
    lore: '구름을 가른 빛의 기둥. 죄를 지은 자리는 재가 되어 사라진다.',
    lv: [
      { cost: 2, target: 'enemyCreature', eff: [{ op: 'dmgChosen', v: 3 }, { op: 'dmgEnemyHero', v: 1 }], text: '적 크리처 1명에게 3 피해, 상대 영웅에게 1 피해.' },
      { cost: 4, target: 'enemyCreature', eff: [{ op: 'dmgChosen', v: 5 }, { op: 'dmgEnemyHero', v: 2 }], text: '적 크리처 1명에게 5 피해, 상대 영웅에게 2 피해.' },
      { cost: 6, target: 'enemyCreature', eff: [{ op: 'dmgChosen', v: 9 }, { op: 'dmgEnemyHero', v: 3 }], text: '적 크리처 1명에게 9 피해, 상대 영웅에게 3 피해.' }
    ]
  });
  C.push({
    id: 'l_blessing', name: '성역의 축복', attr: 'L', type: 'spell', rarity: 'epic',
    lore: '성역의 종소리가 울리면, 모든 아군의 무기에 황금빛이 깃든다.',
    lv: [
      { cost: 2, target: 'none', eff: [{ op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 3 }], text: '내 크리처 모두 +1/+1. 내 영웅 3 회복.' },
      { cost: 4, target: 'none', eff: [{ op: 'buffAllAlly', atk: 1, hp: 2 }, { op: 'healHero', v: 5 }], text: '내 크리처 모두 +1/+2. 내 영웅 5 회복.' },
      { cost: 6, target: 'none', eff: [{ op: 'buffAllAlly', atk: 2, hp: 3 }, { op: 'healHero', v: 10 }], text: '내 크리처 모두 +2/+3. 내 영웅 10 회복.' }
    ]
  });
  C.push({
    id: 'l_purify', name: '정화', attr: 'L', type: 'spell', rarity: 'common',
    lore: '맑은 빛이 스며들자 어둠의 독기가 연기처럼 흩어졌다.',
    lv: [
      { cost: 1, target: 'allyCreature', eff: [{ op: 'purifyChosen', atk: 1, hp: 2, regen: 1, mres: 0 }], text: '아군 크리처 1명의 독을 정화하고 +1/+2, 재생 1 부여.' },
      { cost: 2, target: 'allyCreature', eff: [{ op: 'purifyChosen', atk: 2, hp: 4, regen: 2, mres: 0 }], text: '아군 크리처 1명의 독을 정화하고 +2/+4, 재생 2 부여.' },
      { cost: 3, target: 'allyCreature', eff: [{ op: 'purifyChosen', atk: 2, hp: 6, regen: 3, mres: 2 }], text: '아군 크리처 1명의 독을 정화하고 +2/+6, 재생 3, 마법 내성 2 부여.' }
    ]
  });

  // ============ 어둠 (D) ============
  C.push({
    id: 'd_skeleton', name: '해골 전사', attr: 'D', type: 'creature', rarity: 'common',
    lore: '한 번 쓰러져도 뼈가 다시 맞춰지면 일어나 검을 쥔다.',
    evolveOnHeroLevel: 2, evolveTo: 'd_skeleton_knight',
    lv: [
      { cost: 1, atk: 2, hp: 1, kw: ['reborn:1'], text: '부활 1' },
      { cost: 2, atk: 3, hp: 2, kw: ['reborn:2'], text: '부활 2' },
      { cost: 3, atk: 5, hp: 4, kw: ['reborn:4'], text: '부활 4' }
    ]
  });
  C.push({
    id: 'd_ghoul', name: '묘지의 구울', attr: 'D', type: 'creature', rarity: 'common',
    lore: '무덤의 흙을 파헤치며 자라난 시체. 죽어서도 어둠의 힘을 남긴다.',
    evolveOnHeroLevel: 3, evolveTo: 'd_soul_harvester',
    lv: [
      { cost: 1, atk: 1, hp: 3, death: [{ op: 'addRes', attr: 'D', v: 1 }], text: '유언: 어둠 +1.' },
      { cost: 2, atk: 2, hp: 4, death: [{ op: 'addRes', attr: 'D', v: 2 }], text: '유언: 어둠 +2.' },
      { cost: 3, atk: 4, hp: 6, death: [{ op: 'addRes', attr: 'D', v: 2 }, { op: 'healHero', v: 2 }], text: '유언: 어둠 +2, 내 영웅 2 회복.' }
    ]
  });
  C.push({
    id: 'd_assassin', name: '그림자 암살자', attr: 'D', type: 'creature', rarity: 'common',
    lore: '소리도, 그림자도 없이 다가와 단검을 꽂는다. 속공으로 즉시 덤빈다.',
    evolveOnHeroLevel: 2, evolveTo: 'd_silent_assassin',
    lv: [
      { cost: 1, atk: 2, hp: 1, kw: ['rush'], text: '속공' },
      { cost: 2, atk: 3, hp: 2, kw: ['rush'], text: '속공' },
      { cost: 4, atk: 5, hp: 4, kw: ['rush'], entry: [{ op: 'dmgRandomEnemy', v: 2, n: 1 }], text: '속공. 등장: 무작위 적 크리처 1명에게 2 피해.' }
    ]
  });
  C.push({
    id: 'd_vampire', name: '밤의 뱀파이어', attr: 'D', type: 'creature', rarity: 'rare',
    lore: '붉은 달이 뜨면 성의 문이 열린다. 그가 마신 피는 상처를 아물게 한다.',
    lv: [
      { cost: 2, atk: 2, hp: 3, kw: ['vamp'], text: '흡혈' },
      { cost: 4, atk: 4, hp: 5, kw: ['vamp'], entry: [{ op: 'dmgRandomEnemy', v: 2, n: 1 }], text: '흡혈. 등장: 무작위 적 크리처 1명에게 2 피해.' },
      { cost: 6, atk: 6, hp: 8, kw: ['vamp', 'pierce'], text: '흡혈, 관통' }
    ]
  });
  C.push({
    id: 'd_reaper', name: '사신', attr: 'D', type: 'creature', rarity: 'legend',
    lore: '낫이 스치는 순간, 이름이 불리지 않은 영혼이 조용히 이끌려 간다.',
    lv: [
      { cost: 5, atk: 4, hp: 4, entry: [{ op: 'destroyWeakRandomEnemy', maxAtk: 3 }], text: '등장: 공격력 3 이하의 적 크리처 1명 파괴.' },
      { cost: 7, atk: 6, hp: 6, entry: [{ op: 'destroyWeakRandomEnemy', maxAtk: 5 }], text: '등장: 공격력 5 이하의 적 크리처 1명 파괴.' },
      { cost: 9, atk: 9, hp: 9, entry: [{ op: 'destroyStrongestEnemy' }], text: '등장: 가장 강한 적 크리처 1명 파괴.' }
    ]
  });
  C.push({
    id: 'd_lord', name: '심연의 군주', attr: 'D', type: 'creature', rarity: 'hero', evolveTo: 'd_abyss_overlord', evolveOnHeroLevel: 3,
    lore: '심연의 문을 여는 자. 쓰러져도 그의 군단은 다시 묘지에서 일어난다.',
    lv: [
      { cost: 4, atk: 4, hp: 3, death: [{ op: 'recallAttr', attr: 'D', n: 1 }], text: '유언: 내 묘지에서 어둠 카드 1장을 손패로.' },
      { cost: 6, atk: 6, hp: 5, kw: ['vamp'], death: [{ op: 'recallAttr', attr: 'D', n: 2 }], text: '흡혈. 유언: 내 묘지에서 어둠 카드 2장을 손패로.' },
      { cost: 8, atk: 9, hp: 8, kw: ['vamp'], death: [{ op: 'recallAttr', attr: 'D', n: 3 }, { op: 'dmgEnemyHero', v: 3 }], text: '흡혈. 유언: 내 묘지에서 어둠 카드 3장을 손패로, 상대 영웅에게 3 피해.' }
    ]
  });
  C.push({
    id: 'd_soulthief', name: '영혼 착취', attr: 'D', type: 'spell', rarity: 'rare',
    lore: '보랏빛 사슬이 영혼을 끌어당긴다. 찢겨 나간 온기는 시전자의 것이 된다.',
    lv: [
      { cost: 2, target: 'enemyCreature', eff: [{ op: 'dmgChosen', v: 2 }, { op: 'healHero', v: 2 }], text: '적 크리처 1명에게 2 피해. 내 영웅 2 회복.' },
      { cost: 3, target: 'enemyCreature', eff: [{ op: 'dmgChosen', v: 3 }, { op: 'healHero', v: 3 }], text: '적 크리처 1명에게 3 피해. 내 영웅 3 회복.' },
      { cost: 5, target: 'enemyCreature', eff: [{ op: 'dmgChosen', v: 5 }, { op: 'healHero', v: 5 }, { op: 'dmgRandomEnemy', v: 1, n: 1 }], text: '적 크리처 1명에게 5 피해. 내 영웅 5 회복, 무작위 적 크리처 1명에게 1 피해.' }
    ]
  });
  C.push({
    id: 'd_curse', name: '암흑의 저주', attr: 'D', type: 'spell', rarity: 'epic',
    lore: '봉인된 주문서가 타오르며, 저주받은 자의 힘과 기억을 앗아 간다.',
    lv: [
      { cost: 2, target: 'enemyCreature', eff: [{ op: 'transformChosenEnemy', token: 'tok_frog' }], text: '적 크리처 1명을 1/1 개구리로 변신시킵니다(키워드·효과 제거).' },
      { cost: 3, target: 'enemyCreature', eff: [{ op: 'silenceChosenEnemy' }, { op: 'discardRandomEnemy', n: 1 }], text: '적 크리처 1명 침묵. 상대는 무작위로 손패 1장을 버립니다.' },
      { cost: 5, target: 'enemyCreature', eff: [{ op: 'silenceChosenEnemy' }, { op: 'discardRandomEnemy', n: 1 }, { op: 'drainEnemyRes', v: 1 }], text: '적 크리처 1명 침묵. 상대는 무작위로 손패 1장을 버리고, 상대의 가장 많은 자원 -1.' }
    ]
  });
  C.push({
    id: 'd_contract', name: '죽음의 계약', attr: 'D', type: 'spell', rarity: 'rare',
    lore: '영혼을 담보로 한 계약. 대가는 즉시 치르고, 힘은 곧장 찾아온다.',
    lv: [
      { cost: 2, target: 'allyCreature', eff: [{ op: 'destroyChosenAlly' }, { op: 'dmgRandomEnemy', v: 3, n: 1 }, { op: 'addRes', attr: 'D', v: 1 }], text: '아군 크리처 1명을 희생하여 무작위 적 크리처 1명에게 3 피해. 어둠 +1.' },
      { cost: 3, target: 'allyCreature', eff: [{ op: 'destroyChosenAlly' }, { op: 'dmgRandomEnemy', v: 5, n: 1 }, { op: 'addRes', attr: 'D', v: 1 }], text: '아군 크리처 1명을 희생하여 무작위 적 크리처 1명에게 5 피해. 어둠 +1.' },
      { cost: 5, target: 'allyCreature', eff: [{ op: 'destroyChosenAlly' }, { op: 'destroyRandomEnemy' }, { op: 'dmgEnemyHero', v: 3 }, { op: 'addRes', attr: 'D', v: 2 }], text: '아군 크리처 1명을 희생하여 무작위 적 크리처 1명 파괴. 상대 영웅에게 3 피해, 어둠 +2.' }
    ]
  });

  // ============ 자연 (N) ============
  C.push({
    id: 'n_archer', name: '엘프 궁수', attr: 'N', type: 'creature', rarity: 'common',
    lore: '나뭇잎 사이로 숨을 죽인 채 시위를 당긴다. 바람이 화살의 방향을 알려 준다.',
    evolveOnHeroLevel: 2, evolveTo: 'n_stag_knight',
    lv: [
      { cost: 1, atk: 2, hp: 2, entry: [{ op: 'dmgRandomEnemy', v: 1, n: 1 }], text: '등장: 무작위 적 크리처 1명에게 1 피해.' },
      { cost: 2, atk: 3, hp: 3, entry: [{ op: 'dmgRandomEnemy', v: 2, n: 1 }], text: '등장: 무작위 적 크리처 1명에게 2 피해.' },
      { cost: 4, atk: 5, hp: 5, kw: ['pierce'], entry: [{ op: 'dmgRandomEnemy', v: 1, n: 2 }], text: '관통. 등장: 무작위 적 크리처 2명에게 각각 1 피해.' }
    ]
  });
  C.push({
    id: 'n_wolf', name: '늑대 전사', attr: 'N', type: 'creature', rarity: 'common',
    lore: '달빛 아래에서 가장 먼저 뛰어드는 사냥꾼. 이빨에 강철을 덧대었다.',
    evolveOnHeroLevel: 2, evolveTo: 'n_spirit_wolf',
    lv: [
      { cost: 2, atk: 3, hp: 2, kw: ['rush'], text: '속공' },
      { cost: 3, atk: 4, hp: 4, kw: ['rush'], text: '속공' },
      { cost: 5, atk: 7, hp: 5, kw: ['rush', 'vamp'], text: '속공, 흡혈' }
    ]
  });
  C.push({
    id: 'n_druid', name: '숲의 드루이드', attr: 'N', type: 'creature', rarity: 'rare',
    lore: '사슴뿔 관을 쓴 숲의 현자. 그가 손짓하면 나뭇잎이 춤추며 생명을 나눠 준다.',
    lv: [
      { cost: 2, atk: 2, hp: 3, entry: [{ op: 'healHero', v: 2 }, { op: 'addRes', attr: 'N', v: 1 }], text: '등장: 내 영웅 2 회복, 자연 +1.' },
      { cost: 3, atk: 3, hp: 5, entry: [{ op: 'healHero', v: 4 }, { op: 'addRes', attr: 'N', v: 1 }, { op: 'buffRandomAlly', atk: 0, hp: 1, n: 1 }], text: '등장: 내 영웅 4 회복, 자연 +1, 무작위 아군 1명 +0/+1.' },
      { cost: 5, atk: 5, hp: 7, entry: [{ op: 'healHero', v: 6 }, { op: 'addRes', attr: 'N', v: 2 }, { op: 'buffAllAlly', atk: 1, hp: 1 }], text: '등장: 내 영웅 6 회복, 자연 +2, 내 크리처 모두 +1/+1.' }
    ]
  });
  C.push({
    id: 'n_trent', name: '고대 트렌트', attr: 'N', type: 'creature', rarity: 'epic',
    lore: '천 년을 서서 자란 나무 거인. 쓰러질 때에도 어린 묘목을 남긴다.',
    lv: [
      { cost: 3, atk: 2, hp: 6, kw: ['guard', 'regen:1'], text: '수호, 재생 1' },
      { cost: 5, atk: 4, hp: 8, kw: ['guard', 'regen:2'], text: '수호, 재생 2' },
      { cost: 7, atk: 6, hp: 12, kw: ['guard', 'regen:3'], death: [{ op: 'summonToken', token: 'tok_youngtrent', count: 1 }], text: '수호, 재생 3. 유언: 3/3 젊은 트렌트 소환.' }
    ]
  });
  C.push({
    id: 'n_worldtree', name: '에린의 세계수', attr: 'N', type: 'creature', rarity: 'legend',
    lore: '에린의 모든 생명이 뿌리로 이어져 있다. 그 잎이 빛나면 전장에 생기가 차오른다.',
    lv: [
      { cost: 4, atk: 3, hp: 6, entry: [{ op: 'healAllAllyCreatures', v: 2 }], text: '등장: 내 모든 크리처 2 회복.' },
      { cost: 6, atk: 5, hp: 9, entry: [{ op: 'healAllAllyCreatures', v: 4 }, { op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 4 }], text: '등장: 내 모든 크리처 4 회복, 내 크리처 모두 +1/+1, 내 영웅 4 회복.' },
      { cost: 8, atk: 8, hp: 13, kw: ['regen:2'], entry: [{ op: 'healAllAllyCreatures', v: 5 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 8 }], text: '재생 2. 등장: 내 모든 크리처 5 회복, 내 크리처 모두 +2/+2, 내 영웅 8 회복.' }
    ]
  });
  C.push({
    id: 'n_avatar', name: '자연의 화신', attr: 'N', type: 'creature', rarity: 'hero', evolveTo: 'n_prime_avatar', evolveOnHeroLevel: 3,
    lore: '숲의 의지가 형상을 얻었을 때, 늑대들이 그림자처럼 뒤따른다.',
    lv: [
      { cost: 4, atk: 4, hp: 4, entry: [{ op: 'summonToken', token: 'tok_wolf2', count: 1 }], text: '등장: 2/2 늑대 소환.' },
      { cost: 6, atk: 6, hp: 6, entry: [{ op: 'summonToken', token: 'tok_wolf3', count: 1 }, { op: 'poisonAllEnemy', v: 1 }], text: '등장: 3/3 늑대 소환, 모든 적 크리처에게 독 1.' },
      { cost: 8, atk: 9, hp: 9, kw: ['regen:2'], entry: [{ op: 'summonToken', token: 'tok_wolf4', count: 1 }, { op: 'poisonAllEnemy', v: 2 }, { op: 'dmgRandomEnemy', v: 2, n: 1 }], text: '재생 2. 등장: 4/4 야성 늑대 소환, 모든 적 크리처에게 독 2, 무작위 적 크리처 1명에게 2 피해.' }
    ]
  });
  C.push({
    id: 'n_poison', name: '독버섯 함정', attr: 'N', type: 'spell', rarity: 'common',
    lore: '발밑에서 터져 나온 포자. 숨을 들이쉬는 순간 독이 핏줄을 타고 번진다.',
    lv: [
      { cost: 1, target: 'enemyCreature', eff: [{ op: 'poisonChosenEnemy', v: 2 }], text: '적 크리처 1명에게 독 2.' },
      { cost: 2, target: 'enemyCreature', eff: [{ op: 'poisonChosenEnemy', v: 3 }, { op: 'dmgChosen', v: 1 }], text: '적 크리처 1명에게 독 3 및 1 피해.' },
      { cost: 3, target: 'enemyCreature', eff: [{ op: 'poisonChosenEnemy', v: 5 }, { op: 'poisonAdjacentEnemies', v: 2 }], text: '적 크리처 1명에게 독 5, 인접한 적 크리처에게 독 2.' }
    ]
  });
  C.push({
    id: 'n_call', name: '야생의 부름', attr: 'N', type: 'spell', rarity: 'rare',
    lore: '숲의 뿔피리가 울리자, 푸른 소환진에서 늑대들이 쏟아져 나온다.',
    lv: [
      { cost: 2, target: 'none', eff: [{ op: 'summonToken', token: 'tok_wolf2', count: 1 }], text: '빈 아군 레인에 2/2 늑대 1마리 소환.' },
      { cost: 3, target: 'none', eff: [{ op: 'summonToken', token: 'tok_wolf3', count: 1 }, { op: 'addRes', attr: 'N', v: 1 }], text: '빈 아군 레인에 3/3 늑대 1마리 소환. 자연 +1.' },
      { cost: 5, target: 'none', eff: [{ op: 'summonToken', token: 'tok_wolf4', count: 2, kw: ['rush'] }], text: '빈 아군 레인에 4/4 야성 늑대 2마리 소환(속공).' }
    ]
  });
  C.push({
    id: 'n_grace', name: '자연의 은총', attr: 'N', type: 'spell', rarity: 'common',
    lore: '에메랄드빛 이끼가 감싸며 상처를 메운다. 숲의 축복은 조용하지만 확실하다.',
    lv: [
      { cost: 1, target: 'allyCreature', eff: [{ op: 'buffChosenAlly', atk: 1, hp: 2 }, { op: 'regenChosen', v: 1 }], text: '아군 크리처 1명 +1/+2 및 재생 1 부여.' },
      { cost: 2, target: 'allyCreature', eff: [{ op: 'buffChosenAlly', atk: 2, hp: 3 }, { op: 'regenChosen', v: 2 }], text: '아군 크리처 1명 +2/+3 및 재생 2 부여.' },
      { cost: 4, target: 'allyCreature', eff: [{ op: 'buffChosenAlly', atk: 3, hp: 5 }, { op: 'regenChosen', v: 3 }, { op: 'grantKeywordChosenAlly', kw: 'guard' }], text: '아군 크리처 1명 +3/+5, 재생 3 및 수호 부여.' }
    ]
  });
  C.push({
    id: 'n_thorns', name: '가시 덩굴', attr: 'N', type: 'spell', rarity: 'epic',
    lore: '대지가 갈라지며 거대한 가시덩굴이 적을 꿰뚫는다.',
    lv: [
      { cost: 2, target: 'enemyCreature', eff: [{ op: 'dmgChosen', v: 2 }, { op: 'healHero', v: 2 }], text: '적 크리처 1명에게 2 피해. 내 영웅 2 회복.' },
      { cost: 3, target: 'enemyCreature', eff: [{ op: 'chain', v: 4, v2: 1 }], text: '적 크리처 1명에게 4 피해, 인접한 적 크리처에게 1 피해.' },
      { cost: 5, target: 'enemyCreature', eff: [{ op: 'chain', v: 6, v2: 2 }], text: '적 크리처 1명에게 6 피해, 인접한 적 크리처에게 2 피해.' }
    ]
  });

  // ============ 빛 (L) : 부활 주문 추가 ============
  C.push({
    id: 'l_revive', name: '부활의 빛', attr: 'L', type: 'spell', rarity: 'epic',
    lore: '꺼져 가는 불씨에 다시 숨을 불어넣는 성스러운 빛. 쓰러진 자가 다시 검을 든다.',
    lv: [
      { cost: 3, target: 'none', eff: [{ op: 'reviveFromCemetery', n: 1, hpPct: 50 }], text: '내 묘지에서 무작위 아군 크리처 1장을 빈 레인에 부활(최대 HP의 50%).' },
      { cost: 5, target: 'none', eff: [{ op: 'reviveFromCemetery', n: 1, hpPct: 100 }], text: '내 묘지에서 무작위 아군 크리처 1장을 빈 레인에 완전히 부활.' },
      { cost: 7, target: 'none', eff: [{ op: 'reviveFromCemetery', n: 2, hpPct: 100, kw: ['rush'] }], text: '내 묘지에서 무작위 아군 크리처 2장을 빈 레인에 완전히 부활(속공 부여).' }
    ]
  });

  // ============ v9 신규 25장 (총 80장 · 5속성 각 16장 정확 균형) ============
  // ---- 골드 (G) +5 ----
  C.push({
    id: 'g_squire', name: '신출내기 기사', attr: 'G', type: 'creature', rarity: 'common',
    lore: '갑옷이 아직 몸에 푹 처지지만, 창끝만큼은 누구보다 곧게 뻗는다. 영웅이 강해지면 진짜 기사로 각성한다.',
    evolveOnHeroLevel: 2, evolveTo: 'l_paladin',
    lv: [
      { cost: 2, atk: 2, hp: 2, kw: ['rush'], text: '속공' },
      { cost: 4, atk: 4, hp: 4, kw: ['rush'], text: '속공' },
      { cost: 6, atk: 6, hp: 7, kw: ['rush', 'pierce'], entry: [{ op: 'buffAllAlly', atk: 1, hp: 0 }], text: '속공, 관통. 등장: 내 크리처 모두 +1/+0.' }
    ]
  });
  C.push({
    id: 'g_shieldmaiden', name: '방패의 여기사 브리나', attr: 'G', type: 'creature', rarity: 'rare',
    lore: '한 손에는 큰 방패, 한 손에는 동료의 손을. 그녀가 선 곳이 언제나 방어선이 된다.',
    evolveOnHeroLevel: 3, evolveTo: 'g_gilded_lion',
    lv: [
      { cost: 3, atk: 2, hp: 4, kw: ['guard'], text: '수호' },
      { cost: 5, atk: 4, hp: 7, kw: ['guard'], entry: [{ op: 'healHero', v: 3 }], text: '수호. 등장: 내 영웅 3 회복.' },
      { cost: 7, atk: 6, hp: 10, kw: ['guard', 'reborn:3'], entry: [{ op: 'healHero', v: 5 }, { op: 'buffAllAlly', atk: 1, hp: 1 }], text: '수호, 부활 3. 등장: 내 영웅 5 회복, 내 크리처 모두 +1/+1.' }
    ]
  });
  C.push({
    id: 'g_boomcart', name: '폭약 수레', attr: 'G', type: 'spell', rarity: 'epic',
    lore: '“점화!” — 외침이 끝나기도 전에 전장 한가운데가 환하게 터져 나간다.',
    lv: [
      { cost: 4, target: 'none', eff: [{ op: 'dmgAllEnemy', v: 2 }], text: '모든 적 크리처에게 2 피해.' },
      { cost: 6, target: 'none', eff: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'dmgEnemyHero', v: 2 }], text: '모든 적 크리처에게 3 피해, 상대 영웅에게 2 피해.' },
      { cost: 8, target: 'none', eff: [{ op: 'dmgAllEnemy', v: 4 }, { op: 'dmgEnemyHero', v: 4 }], text: '모든 적 크리처에게 4 피해, 상대 영웅에게 4 피해.' }
    ]
  });
  C.push({
    id: 'g_gilded_lion', name: '황금 사자 갈레온', attr: 'G', type: 'creature', rarity: 'legend',
    lore: '황금빛 갈기가 태양처럼 타오르는 성수. 그 포효 한 번에 성벽이 숨을 죽인다.',
    lv: [
      { cost: 5, atk: 5, hp: 6, kw: ['guard', 'pierce'], text: '수호, 관통' },
      { cost: 7, atk: 8, hp: 9, kw: ['guard', 'pierce'], entry: [{ op: 'buffAllAlly', atk: 1, hp: 1 }], text: '수호, 관통. 등장: 내 크리처 모두 +1/+1.' },
      { cost: 9, atk: 11, hp: 13, kw: ['guard', 'pierce', 'reborn:5'], entry: [{ op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 5 }], text: '수호, 관통, 부활 5. 등장: 내 크리처 모두 +2/+2, 내 영웅 5 회복.' }
    ]
  });
  C.push({
    id: 'g_bounty', name: '황금 현상금', attr: 'G', type: 'spell', rarity: 'rare',
    lore: '현수막이 걸리는 순간, 에린의 이름난 사냥꾼들이 모두 같은 곳을 바라본다.',
    lv: [
      { cost: 2, target: 'none', eff: [{ op: 'addRes', attr: 'G', v: 1 }, { op: 'dmgRandomEnemy', v: 2, n: 1 }], text: '골드 +1, 무작위 적 크리처 1명에게 2 피해.' },
      { cost: 4, target: 'none', eff: [{ op: 'addRes', attr: 'G', v: 1 }, { op: 'dmgRandomEnemy', v: 3, n: 1 }, { op: 'recallRandom', n: 1 }], text: '골드 +1, 무작위 적 크리처 1명에게 3 피해, 내 묘지에서 무작위 카드 1장을 손패로.' },
      { cost: 6, target: 'none', eff: [{ op: 'addRes', attr: 'G', v: 2 }, { op: 'dmgRandomEnemy', v: 3, n: 2 }, { op: 'recallRandom', n: 2 }], text: '골드 +2, 무작위 적 크리처 2명에게 각각 3 피해, 내 묘지에서 무작위 카드 2장을 손패로.' }
    ]
  });

  // ---- 마나 (M) +5 (태초 1장은 아래 태초 섹션에 별도 정의) ----
  C.push({
    id: 'm_mirror_mage', name: '거울 마법사 미라', attr: 'M', type: 'creature', rarity: 'common',
    lore: '거울 속의 그녀가 눈을 깜빡이면, 적의 주문이 거꾸로 되돌아간다.',
    evolveOnHeroLevel: 2, evolveTo: 'm_mage_miri',
    magicHitTransformTo: 'm_mage_miri', magicHitReason: '마법 반사',
    lv: [
      { cost: 2, atk: 1, hp: 3, kw: ['mres:2'], text: '마법 내성 2' },
      { cost: 4, atk: 2, hp: 5, kw: ['mres:2'], entry: [{ op: 'addRes', attr: 'M', v: 1 }], text: '마법 내성 2. 등장: 마나 +1.' },
      { cost: 6, atk: 4, hp: 7, kw: ['mres:3'], entry: [{ op: 'addRes', attr: 'M', v: 2 }, { op: 'dmgRandomEnemy', v: 2, n: 1 }], text: '마법 내성 3. 등장: 마나 +2, 무작위 적 크리처 1명에게 2 피해.' }
    ]
  });
  C.push({
    id: 'm_arcane_tome', name: '마도서의 지혜', attr: 'M', type: 'spell', rarity: 'rare',
    lore: '스스로 페이지를 넘기는 고서. 그 글자를 읽은 자는 잊혀진 주문을 되찾는다.',
    lv: [
      { cost: 2, target: 'allyCreature', eff: [{ op: 'buffChosenAlly', atk: 1, hp: 1 }, { op: 'recallRandom', n: 1 }, { op: 'addRes', attr: 'M', v: 1 }], text: '아군 크리처 1명 +1/+1, 내 묘지에서 무작위 카드 1장을 손패로, 마나 +1.' },
      { cost: 4, target: 'allyCreature', eff: [{ op: 'buffChosenAlly', atk: 1, hp: 2 }, { op: 'mresChosen', v: 2 }, { op: 'recallRandom', n: 2 }, { op: 'addRes', attr: 'M', v: 1 }], text: '아군 크리처 1명 +1/+2 및 마법 내성 2, 내 묘지에서 무작위 카드 2장을 손패로, 마나 +1.' },
      { cost: 6, target: 'allyCreature', eff: [{ op: 'buffChosenAlly', atk: 2, hp: 3 }, { op: 'mresChosen', v: 3 }, { op: 'regenChosen', v: 1 }, { op: 'recallRandom', n: 3 }, { op: 'addRes', attr: 'M', v: 2 }], text: '아군 크리처 1명 +2/+3, 마법 내성 3, 재생 1, 내 묘지에서 무작위 카드 3장을 손패로, 마나 +2.' }
    ]
  });
  C.push({
    id: 'm_runic_golem', name: '룬 골렘', attr: 'M', type: 'creature', rarity: 'epic',
    lore: '고대 마법사들이 룬으로 깨운 돌 거인. 마법을 그대로 삼켜 버린다.',
    lv: [
      { cost: 4, atk: 2, hp: 5, kw: ['guard', 'mres:2'], text: '수호, 마법 내성 2' },
      { cost: 6, atk: 4, hp: 8, kw: ['guard', 'mres:3'], text: '수호, 마법 내성 3' },
      { cost: 8, atk: 6, hp: 12, kw: ['guard', 'mres:4', 'reborn:4'], entry: [{ op: 'addRes', attr: 'M', v: 1 }], text: '수호, 마법 내성 4, 부활 4. 등장: 마나 +1.' }
    ]
  });
  C.push({
    id: 'm_meteor', name: '유성 낙하', attr: 'M', type: 'spell', rarity: 'legend',
    lore: '밤하늘의 별 하나가 길을 잃었다. 그 별이 떨어진 자리에 적의 진형은 남지 않는다.',
    lv: [
      { cost: 5, target: 'none', eff: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'dmgEnemyHero', v: 1 }], text: '모든 적 크리처에게 3 피해, 상대 영웅에게 1 피해.' },
      { cost: 7, target: 'none', eff: [{ op: 'dmgAllEnemy', v: 4 }, { op: 'dmgEnemyHero', v: 2 }], text: '모든 적 크리처에게 4 피해, 상대 영웅에게 2 피해.' },
      { cost: 9, target: 'none', eff: [{ op: 'dmgAllEnemy', v: 6 }, { op: 'dmgEnemyHero', v: 4 }], text: '모든 적 크리처에게 6 피해, 상대 영웅에게 4 피해.' }
    ]
  });
  C.push({
    id: 'm_seal', name: '마력 봉인', attr: 'M', type: 'spell', rarity: 'epic',
    lore: '“네 마법은, 여기까지다.” — 빛나는 룬 사슬이 적의 주문과 기력을 함께 묶어 버린다.',
    lv: [
      { cost: 3, target: 'enemyCreature', eff: [{ op: 'silenceChosenEnemy' }, { op: 'drainEnemyRes', v: 1 }], text: '적 크리처 1명 침묵. 상대의 가장 많은 자원 -1.' },
      { cost: 5, target: 'enemyCreature', eff: [{ op: 'silenceChosenEnemy' }, { op: 'drainEnemyRes', v: 2 }, { op: 'dmgChosen', v: 2 }], text: '적 크리처 1명 침묵 및 2 피해. 상대의 가장 많은 자원 -2.' },
      { cost: 7, target: 'enemyCreature', eff: [{ op: 'silenceChosenEnemy' }, { op: 'drainEnemyRes', v: 3 }, { op: 'dmgChosen', v: 4 }, { op: 'discardRandomEnemy', n: 1 }], text: '적 크리처 1명 침묵 및 4 피해. 상대의 가장 많은 자원 -3, 상대는 무작위로 손패 1장을 버립니다.' }
    ]
  });

  // ---- 빛 (L) +4 ----
  C.push({
    id: 'l_cleric', name: '빛의 치유사 리나', attr: 'L', type: 'creature', rarity: 'rare',
    lore: '다친 병사가 가장 먼저 찾는 이름. 그녀가 손을 얹으면 통증이 눈 녹듯 사라진다.',
    lv: [
      { cost: 2, atk: 1, hp: 3, entry: [{ op: 'healHero', v: 2 }], text: '등장: 내 영웅 2 회복.' },
      { cost: 4, atk: 2, hp: 5, entry: [{ op: 'healHero', v: 4 }, { op: 'buffRandomAlly', atk: 1, hp: 1, n: 1 }], text: '등장: 내 영웅 4 회복, 무작위 아군 크리처 1명 +1/+1.' },
      { cost: 6, atk: 4, hp: 8, kw: ['regen:2'], entry: [{ op: 'healHero', v: 7 }, { op: 'buffAllAlly', atk: 1, hp: 1 }], text: '재생 2. 등장: 내 영웅 7 회복, 내 크리처 모두 +1/+1.' }
    ]
  });
  C.push({
    id: 'l_valkyrie', name: '발키리 지망생', attr: 'L', type: 'creature', rarity: 'epic',
    lore: '아직 날개는 한 쌍뿐이지만, 창을 든 자세만큼은 이미 전설의 발키리다.',
    lv: [
      { cost: 3, atk: 3, hp: 3, kw: ['rush'], text: '속공' },
      { cost: 5, atk: 5, hp: 5, kw: ['rush', 'reborn:2'], text: '속공, 부활 2' },
      { cost: 7, atk: 8, hp: 8, kw: ['rush', 'reborn:3'], entry: [{ op: 'dmgRandomEnemy', v: 2, n: 1 }], text: '속공, 부활 3. 등장: 무작위 적 크리처 1명에게 2 피해.' }
    ]
  });
  C.push({
    id: 'l_sunburst', name: '여명의 심판', attr: 'L', type: 'spell', rarity: 'legend',
    lore: '동이 트는 순간, 황금빛 심판이 하늘을 가른다. 쓰러진 자에게는 다시 일어설 아침이 온다.',
    lv: [
      { cost: 5, target: 'none', eff: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'healHero', v: 4 }], text: '모든 적 크리처에게 3 피해, 내 영웅 4 회복.' },
      { cost: 7, target: 'none', eff: [{ op: 'dmgAllEnemy', v: 4 }, { op: 'healHero', v: 7 }], text: '모든 적 크리처에게 4 피해, 내 영웅 7 회복.' },
      { cost: 9, target: 'none', eff: [{ op: 'dmgAllEnemy', v: 6 }, { op: 'healHero', v: 12 }, { op: 'reviveFromCemetery', n: 1, hpPct: 50 }], text: '모든 적 크리처에게 6 피해, 내 영웅 12 회복, 내 묘지에서 무작위 아군 크리처 1장을 빈 레인에 부활(최대 HP의 50%).' }
    ]
  });
  C.push({
    id: 'l_crusader', name: '성전 기사단장', attr: 'L', type: 'creature', rarity: 'hero', evolveTo: 'l_holyking', evolveOnHeroLevel: 3,
    lore: '성전의 깃발을 든 지 20년. 그의 방패 뒤에는 언제나 수백 개의 작은 빛이 함께 선다.',
    lv: [
      { cost: 4, atk: 3, hp: 5, kw: ['guard'], text: '수호' },
      { cost: 6, atk: 5, hp: 8, kw: ['guard', 'mres:2'], entry: [{ op: 'buffAllAlly', atk: 1, hp: 1 }], text: '수호, 마법 내성 2. 등장: 내 크리처 모두 +1/+1.' },
      { cost: 9, atk: 8, hp: 12, kw: ['guard', 'mres:3', 'reborn:4'], entry: [{ op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 8 }], text: '수호, 마법 내성 3, 부활 4. 등장: 내 크리처 모두 +2/+2, 내 영웅 8 회복.' }
    ]
  });

  // ---- 어둠 (D) +6 ----
  C.push({
    id: 'd_wraith', name: '비명의 망령', attr: 'D', type: 'creature', rarity: 'common',
    lore: '달빛이 비치지 않는 폐허에서, 이름을 잃은 망령들이 조용히 노래를 부른다.',
    evolveOnHeroLevel: 2, evolveTo: 'd_wraith_summoner',
    lv: [
      { cost: 3, atk: 2, hp: 3, kw: ['mres:1'], text: '마법 내성 1' },
      { cost: 5, atk: 3, hp: 5, kw: ['mres:2'], text: '마법 내성 2' },
      { cost: 7, atk: 5, hp: 8, kw: ['mres:2'], death: [{ op: 'poisonAllEnemy', v: 2 }], text: '마법 내성 2. 유언: 모든 적 크리처에게 독 2.' }
    ]
  });
  C.push({
    id: 'd_blood_priestess', name: '피의 사제 카밀라', attr: 'D', type: 'creature', rarity: 'rare',
    lore: '붉은 성배에 담긴 것은 포도주가 아니다. 하지만 그녀의 미소는 누구보다 달콤하다.',
    lv: [
      { cost: 3, atk: 2, hp: 3, kw: ['vamp'], text: '흡혈' },
      { cost: 5, atk: 4, hp: 5, kw: ['vamp'], entry: [{ op: 'dmgRandomEnemy', v: 1, n: 2 }], text: '흡혈. 등장: 무작위 적 크리처 2명에게 각각 1 피해.' },
      { cost: 7, atk: 6, hp: 8, kw: ['vamp', 'pierce'], entry: [{ op: 'dmgRandomEnemy', v: 2, n: 2 }, { op: 'healHero', v: 3 }], text: '흡혈, 관통. 등장: 무작위 적 크리처 2명에게 각각 2 피해, 내 영웅 3 회복.' }
    ]
  });
  C.push({
    id: 'd_soul_armor', name: '원혼 갑옷', attr: 'D', type: 'creature', rarity: 'epic',
    lore: '갑옷 속에 몸은 없다. 그러나 원한을 품은 영혼의 무게만큼, 그 발걸음은 무겁다.',
    lv: [
      { cost: 4, atk: 2, hp: 5, kw: ['guard', 'reborn:2'], text: '수호, 부활 2' },
      { cost: 6, atk: 4, hp: 8, kw: ['guard', 'reborn:3'], text: '수호, 부활 3' },
      { cost: 8, atk: 6, hp: 12, kw: ['guard', 'reborn:5'], entry: [{ op: 'poisonAllEnemy', v: 1 }], text: '수호, 부활 5. 등장: 모든 적 크리처에게 독 1.' }
    ]
  });
  C.push({
    id: 'd_abyss_gate', name: '심연의 문', attr: 'D', type: 'spell', rarity: 'epic',
    lore: '보랏빛 문이 열릴 때마다, 그 너머에서 무언가가 이름을 부른다.',
    lv: [
      { cost: 4, target: 'none', eff: [{ op: 'destroyWeakRandomEnemy', maxAtk: 2 }, { op: 'addRes', attr: 'D', v: 1 }], text: '공격력 2 이하의 적 크리처 1명 파괴, 어둠 +1.' },
      { cost: 6, target: 'none', eff: [{ op: 'destroyWeakRandomEnemy', maxAtk: 4 }, { op: 'addRes', attr: 'D', v: 1 }, { op: 'recallAttr', attr: 'D', n: 1 }], text: '공격력 4 이하의 적 크리처 1명 파괴, 어둠 +1, 내 묘지에서 어둠 카드 1장을 손패로.' },
      { cost: 8, target: 'none', eff: [{ op: 'destroyStrongestEnemy' }, { op: 'addRes', attr: 'D', v: 2 }, { op: 'recallAttr', attr: 'D', n: 2 }], text: '가장 강한 적 크리처 1명 파괴, 어둠 +2, 내 묘지에서 어둠 카드 2장을 손패로.' }
    ]
  });
  C.push({
    id: 'd_hex_doll', name: '저주 인형', attr: 'D', type: 'spell', rarity: 'rare',
    lore: '바늘 하나를 꽂을 때마다, 멀리 있는 누군가가 비명을 지른다.',
    lv: [
      { cost: 2, target: 'enemyCreature', eff: [{ op: 'silenceChosenEnemy' }, { op: 'poisonChosenEnemy', v: 2 }], text: '적 크리처 1명 침묵, 독 2.' },
      { cost: 4, target: 'enemyCreature', eff: [{ op: 'silenceChosenEnemy' }, { op: 'poisonChosenEnemy', v: 3 }, { op: 'dmgChosen', v: 1 }], text: '적 크리처 1명 침묵, 독 3 및 1 피해.' },
      { cost: 6, target: 'enemyCreature', eff: [{ op: 'silenceChosenEnemy' }, { op: 'poisonChosenEnemy', v: 5 }, { op: 'dmgChosen', v: 3 }, { op: 'poisonAdjacentEnemies', v: 2 }], text: '적 크리처 1명 침묵, 독 5 및 3 피해. 인접한 적 크리처에게 독 2.' }
    ]
  });
  C.push({
    id: 'd_king_of_ghouls', name: '식시귀의 왕', attr: 'D', type: 'creature', rarity: 'legend',
    lore: '달이 가장 둥근 밤, 무덤의 주인이 왕관을 쓴다. 그가 손짓하면 흙이 스스로 갈라진다.',
    lv: [
      { cost: 5, atk: 5, hp: 5, kw: ['vamp'], text: '흡혈' },
      { cost: 7, atk: 7, hp: 8, kw: ['vamp', 'pierce'], entry: [{ op: 'dmgAllEnemy', v: 1 }, { op: 'healHero', v: 3 }], text: '흡혈, 관통. 등장: 모든 적 크리처에게 1 피해, 내 영웅 3 회복.' },
      { cost: 9, atk: 10, hp: 12, kw: ['vamp', 'pierce', 'reborn:5'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'poisonAllEnemy', v: 2 }, { op: 'healHero', v: 6 }], text: '흡혈, 관통, 부활 5. 등장: 모든 적 크리처에게 3 피해와 독 2, 내 영웅 6 회복.' }
    ]
  });

  // ---- 자연 (N) +5 (태초 1장은 아래 태초 섹션에 별도 정의) ----
  C.push({
    id: 'n_venom_spider', name: '독거미 여왕', attr: 'N', type: 'creature', rarity: 'common',
    lore: '잘 자란 정원의 비밀. 그 그물에 걸린 것은 한 방울의 독으로 조용히 잠든다.',
    evolveOnHeroLevel: 3, evolveTo: 'n_arachne',
    lv: [
      { cost: 2, atk: 1, hp: 3, entry: [{ op: 'poisonAllEnemy', v: 1 }], text: '등장: 모든 적 크리처에게 독 1.' },
      { cost: 4, atk: 3, hp: 4, entry: [{ op: 'poisonAllEnemy', v: 1 }, { op: 'dmgRandomEnemy', v: 1, n: 1 }], text: '등장: 모든 적 크리처에게 독 1, 무작위 적 크리처 1명에게 1 피해.' },
      { cost: 6, atk: 4, hp: 6, entry: [{ op: 'poisonAllEnemy', v: 2 }, { op: 'dmgRandomEnemy', v: 2, n: 1 }], text: '등장: 모든 적 크리처에게 독 2, 무작위 적 크리처 1명에게 2 피해.' }
    ]
  });
  C.push({
    id: 'n_spirit_wolf', name: '정령 늑대', attr: 'N', type: 'creature', rarity: 'common',
    lore: '숲의 잎사귀가 모여 네 발이 되었다. 바람보다 빠르게, 소리 없이 달린다.',
    lv: [
      { cost: 3, atk: 3, hp: 3, kw: ['rush'], text: '속공' },
      { cost: 5, atk: 5, hp: 4, kw: ['rush', 'regen:1'], text: '속공, 재생 1' },
      { cost: 7, atk: 7, hp: 6, kw: ['rush', 'regen:2'], text: '속공, 재생 2' }
    ]
  });
  C.push({
    id: 'n_stag_knight', name: '사슴뿔 기사', attr: 'N', type: 'creature', rarity: 'rare',
    lore: '숲의 왕이 인정한 유일한 기사. 그의 화살은 나뭇잎 사이의 바람을 타고 날아간다.',
    lv: [
      { cost: 3, atk: 2, hp: 3, kw: ['pierce'], text: '관통' },
      { cost: 5, atk: 4, hp: 5, kw: ['pierce'], entry: [{ op: 'dmgRandomEnemy', v: 1, n: 1 }], text: '관통. 등장: 무작위 적 크리처 1명에게 1 피해.' },
      { cost: 7, atk: 6, hp: 7, kw: ['pierce'], entry: [{ op: 'dmgRandomEnemy', v: 2, n: 1 }, { op: 'buffRandomAlly', atk: 1, hp: 1, n: 1 }], text: '관통. 등장: 무작위 적 크리처 1명에게 2 피해, 무작위 아군 크리처 1명 +1/+1.' }
    ]
  });
  C.push({
    id: 'n_bloom', name: '개화의 축복', attr: 'N', type: 'spell', rarity: 'epic',
    lore: '발밑에서 꽃이 피어오른다. 숨이 끊어졌던 자리에서도 새순이 다시 고개를 든다.',
    lv: [
      { cost: 3, target: 'none', eff: [{ op: 'healAllAllyCreatures', v: 2 }, { op: 'addRes', attr: 'N', v: 1 }], text: '내 모든 크리처 2 회복, 자연 +1.' },
      { cost: 5, target: 'none', eff: [{ op: 'healAllAllyCreatures', v: 4 }, { op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'addRes', attr: 'N', v: 1 }], text: '내 모든 크리처 4 회복, 내 크리처 모두 +1/+1, 자연 +1.' },
      { cost: 7, target: 'none', eff: [{ op: 'healAllAllyCreatures', v: 6 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'cleanseAllAlly' }, { op: 'healHero', v: 5 }, { op: 'reviveFromCemetery', n: 1, hpPct: 50 }], text: '내 모든 크리처 6 회복 및 독 정화(독 면역), 내 크리처 모두 +2/+2, 내 영웅 5 회복, 내 묘지에서 무작위 아군 크리처 1장을 빈 레인에 부활(최대 HP의 50%).' }
    ]
  });
  C.push({
    id: 'n_forest_guardian', name: '대지의 수호신', attr: 'N', type: 'creature', rarity: 'hero',
    lore: '에린의 뿌리가 하나로 모여 거대한 형상을 이룬다. 숲이 살아 있는 한, 그는 결코 쓰러지지 않는다.',
    lv: [
      { cost: 4, atk: 3, hp: 6, kw: ['guard', 'regen:2'], text: '수호, 재생 2' },
      { cost: 6, atk: 5, hp: 9, kw: ['guard', 'regen:3'], entry: [{ op: 'healAllAllyCreatures', v: 3 }], text: '수호, 재생 3. 등장: 내 모든 크리처 3 회복.' },
      { cost: 8, atk: 8, hp: 14, kw: ['guard', 'regen:4'], entry: [{ op: 'healAllAllyCreatures', v: 5 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'summonToken', token: 'tok_youngtrent', count: 1 }], text: '수호, 재생 4. 등장: 내 모든 크리처 5 회복, 내 크리처 모두 +2/+2, 3/3 젊은 트렌트 소환.' }
    ]
  });

  // ============ 방어력(DEF) — 피해 감소 ============
  const DEF_MAP = {
    g_knight: [0, 0, 1], g_goldarmor: [1, 2, 3], g_captain: [0, 0, 1], g_golem: [1, 1, 2], g_warlord: [0, 1, 2], g_hero_kadan: [0, 1, 2],
    m_scholar: [0, 0, 1], m_icegiant: [1, 2, 2], m_witchlady: [0, 0, 1], m_archmage: [0, 0, 1],
    l_paladin: [0, 1, 1], l_angel: [0, 1, 1], l_archangel: [0, 0, 1], l_sanctuary: [1, 2, 3],
    d_ghoul: [0, 0, 1], d_vampire: [0, 0, 1], d_reaper: [0, 0, 1], d_lord: [0, 1, 1],
    n_druid: [0, 0, 1], n_trent: [1, 2, 2], n_worldtree: [0, 1, 1], n_avatar: [0, 0, 1],
    /* v9 신규 크리처 */
    g_squire: [0, 0, 1], g_shieldmaiden: [1, 1, 2], g_gilded_lion: [1, 2, 3],
    m_mirror_mage: [0, 0, 1], m_runic_golem: [2, 2, 3],
    l_cleric: [0, 0, 0], l_valkyrie: [0, 1, 1], l_crusader: [1, 2, 3],
    d_wraith: [0, 0, 1], d_blood_priestess: [0, 0, 1], d_soul_armor: [2, 2, 3], d_king_of_ghouls: [1, 2, 2],
    n_venom_spider: [0, 0, 0], n_spirit_wolf: [0, 0, 1], n_stag_knight: [0, 0, 1], n_forest_guardian: [1, 2, 3]
  };
  C.forEach(c => {
    const dm = DEF_MAP[c.id] || [0, 0, 0];
    if (c.type === 'creature') c.lv.forEach((L, i) => { if (L.def == null) L.def = dm[i] || 0; });
  });

  // ============ 비용 밸런스: 1액션/턴 페이스에 맞춰 압축 (1~5) ============
  const COST_MAP = { 1: 1, 2: 1, 3: 2, 4: 2, 5: 3, 6: 4, 7: 4, 8: 5, 9: 5 };
  C.forEach(c => c.lv.forEach(L => { L.cost = COST_MAP[L.cost] || L.cost; }));

  // ============ ✦ 태초 (초희귀 · PRIMORDIAL) — 최고 등급 체이스 카드 3종 ============
  // 일반 등급 확률표에는 포함되지 않으며, 부스터 팩의 별도 초희귀 추첨(독립 확률)으로만 등장한다.
  // 압도적인 능력치 대신 Lv.1~3 비용 5·6·7의 초고비용으로 밸런스를 지킨다.
  // (일반 카드 비용 압축(COST_MAP)을 거치지 않도록 그 아래에 정의)
  C.push({
    id: 'l_morrighan', name: '여신 모리안의 강림', attr: 'L', type: 'creature', rarity: 'primordial',
    lore: '검은 날개에 별빛을 두르고 빛의 여신이 에린에 내려온다. 그 눈동자가 향하는 곳에 심판의 빛이 쏟아진다.',
    lv: [
      { cost: 5, atk: 7, def: 2, hp: 8, kw: ['guard', 'pierce'], entry: [{ op: 'dmgAllEnemy', v: 2 }, { op: 'healHero', v: 4 }], text: '수호, 관통. 등장: 모든 적 크리처에게 2 피해, 내 영웅 4 회복.' },
      { cost: 6, atk: 10, def: 3, hp: 11, kw: ['guard', 'pierce', 'reborn:5'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 6 }], text: '수호, 관통, 부활 5. 등장: 모든 적 크리처에게 3 피해, 내 크리처 모두 +1/+1, 내 영웅 6 회복.' },
      { cost: 7, atk: 14, def: 4, hp: 15, kw: ['guard', 'pierce', 'reborn:9', 'mres:3'], entry: [{ op: 'dmgAllEnemy', v: 4 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 9 }], text: '수호, 관통, 부활 9, 마법 내성 3. 등장: 모든 적 크리처에게 4 피해, 내 크리처 모두 +2/+2, 내 영웅 9 회복.' }
    ]
  });
  C.push({
    id: 'd_crom', name: '흑룡왕 크롬 바스', attr: 'D', type: 'creature', rarity: 'primordial',
    lore: '달빛이 가장 짙은 밤, 잠들었던 고대 흑룡왕이 날개를 펼친다. 그 포효에 어둠의 모든 이가 무릎을 꿇는다.',
    lv: [
      { cost: 5, atk: 8, def: 3, hp: 8, kw: ['vamp'], entry: [{ op: 'dmgAllEnemy', v: 2 }, { op: 'poisonAllEnemy', v: 1 }, { op: 'drainEnemyRes', v: 1 }], text: '흡혈. 등장: 모든 적 크리처에게 2 피해와 독 1, 상대의 가장 많은 자원 -1.' },
      { cost: 6, atk: 11, def: 4, hp: 11, kw: ['vamp', 'pierce'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'poisonAllEnemy', v: 2 }, { op: 'drainEnemyRes', v: 1 }, { op: 'discardRandomEnemy', n: 1 }], text: '흡혈, 관통. 등장: 모든 적 크리처에게 3 피해와 독 2, 상대의 가장 많은 자원 -1, 상대는 무작위로 손패 1장을 버립니다.' },
      { cost: 7, atk: 15, def: 5, hp: 14, kw: ['vamp', 'pierce', 'mres:2'], entry: [{ op: 'dmgAllEnemy', v: 4 }, { op: 'poisonAllEnemy', v: 3 }, { op: 'drainEnemyRes', v: 2 }, { op: 'discardRandomEnemy', n: 1 }], text: '흡혈, 관통, 마법 내성 2. 등장: 모든 적 크리처에게 4 피해와 독 3, 상대의 가장 많은 자원 -2, 상대는 무작위로 손패 1장을 버립니다.' }
    ]
  });
  C.push({
    id: 'g_nuada', name: '황금의 영웅왕 누아자', attr: 'G', type: 'creature', rarity: 'primordial',
    lore: '찬란한 빛의 검을 든 고대 에린의 왕. 그가 검을 높이 들면 황금빛 백성 모두가 다시 일어난다.',
    lv: [
      { cost: 5, atk: 7, def: 2, hp: 8, kw: ['rush', 'pierce'], entry: [{ op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 5 }, { op: 'addRes', attr: 'G', v: 1 }], text: '속공, 관통. 등장: 내 크리처 모두 +1/+1, 내 영웅 5 회복, 골드 +1.' },
      { cost: 6, atk: 10, def: 3, hp: 11, kw: ['rush', 'pierce'], entry: [{ op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 7 }, { op: 'addRes', attr: 'G', v: 1 }], text: '속공, 관통. 등장: 내 크리처 모두 +2/+2, 내 영웅 7 회복, 골드 +1.' },
      { cost: 7, atk: 14, def: 4, hp: 14, kw: ['rush', 'pierce', 'reborn:9'], entry: [{ op: 'buffAllAlly', atk: 3, hp: 3 }, { op: 'grantKeywordAllAlly', kw: 'pierce' }, { op: 'healHero', v: 10 }, { op: 'addRes', attr: 'G', v: 2 }], text: '속공, 관통, 부활 9. 등장: 내 크리처 모두 +3/+3 및 관통 부여, 내 영웅 10 회복, 골드 +2.' }
    ]
  });

  //  태초 5종 완성 (v9): 마나 · 자연 태초 추가
  C.push({
    id: 'm_elatha', name: '별의 현자 엘라하', attr: 'M', type: 'creature', rarity: 'primordial',
    lore: '별들의 이름을 모두 외우는 현자. 그가 지팡이를 들면 밤하늘이 통째로 그의 주문서가 된다.',
    lv: [
      { cost: 5, atk: 7, def: 2, hp: 8, kw: ['mres:3'], entry: [{ op: 'dmgAllEnemy', v: 2 }, { op: 'addRes', attr: 'M', v: 1 }], text: '마법 내성 3. 등장: 모든 적 크리처에게 2 피해, 마나 +1.' },
      { cost: 6, atk: 10, def: 3, hp: 11, kw: ['mres:4', 'pierce'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'addRes', attr: 'M', v: 2 }, { op: 'recallRandom', n: 1 }], text: '마법 내성 4, 관통. 등장: 모든 적 크리처에게 3 피해, 마나 +2, 내 묘지에서 무작위 카드 1장을 손패로.' },
      { cost: 7, atk: 14, def: 4, hp: 15, kw: ['mres:5', 'pierce', 'reborn:9'], entry: [{ op: 'dmgAllEnemy', v: 4 }, { op: 'addRes', attr: 'M', v: 2 }, { op: 'recallRandom', n: 2 }, { op: 'dmgEnemyHero', v: 3 }], text: '마법 내성 5, 관통, 부활 9. 등장: 모든 적 크리처에게 4 피해, 마나 +2, 내 묘지에서 무작위 카드 2장을 손패로, 상대 영웅에게 3 피해.' }
    ]
  });
  C.push({
    id: 'n_ceridwen', name: '세계수의 여신 케리드웬', attr: 'N', type: 'creature', rarity: 'primordial',
    lore: '세계수의 뿌리에서 깨어난 생명의 여신. 그녀가 숨을 쉴 때마다 에린의 모든 새싹이 함께 숨을 쉰다.',
    lv: [
      { cost: 5, atk: 6, def: 2, hp: 9, kw: ['regen:3'], entry: [{ op: 'healAllAllyCreatures', v: 2 }, { op: 'healHero', v: 5 }, { op: 'cleanseAllAlly' }], text: '재생 3. 등장: 내 모든 크리처 2 회복 및 독 정화(독 면역), 내 영웅 5 회복.' },
      { cost: 6, atk: 9, def: 3, hp: 12, kw: ['regen:4'], entry: [{ op: 'healAllAllyCreatures', v: 3 }, { op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 8 }, { op: 'cleanseAllAlly' }], text: '재생 4. 등장: 내 모든 크리처 3 회복 및 독 정화(독 면역), 내 크리처 모두 +1/+1, 내 영웅 8 회복.' },
      { cost: 7, atk: 13, def: 4, hp: 16, kw: ['regen:5', 'guard'], entry: [{ op: 'healAllAllyCreatures', v: 5 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 12 }, { op: 'cleanseAllAlly' }, { op: 'summonToken', token: 'tok_youngtrent', count: 1 }], text: '재생 5, 수호. 등장: 내 모든 크리처 5 회복 및 독 정화(독 면역), 내 크리처 모두 +2/+2, 내 영웅 12 회복, 3/3 젊은 트렌트 소환.' }
    ]
  });

  // ============ 👑 보스 한정 (v13·v19 · STORY ONLY) — 스토리 최고 난이도 보스 격파 보상 12종 ============
  // 같은 코스트의 일반/희귀/전설/신화 뽑기 카드보다 확실히 한 수 위인 '덱의 에이스' 성능.
  // storyOnly: true → 부스터 팩 · 카드 조합소 · 아레나 드래프트 · 거래소 어디에서도 등장하지 않는다.
  // (일반 카드 COST_MAP 압축을 거치지 않도록 그 아래에 정의 — 비용 범위 3~6)
  C.push({
    id: 'b_selina', name: '빙결의 탑주 세리나', attr: 'M', type: 'creature', rarity: 'boss', storyOnly: true, bossStage: 2,
    lore: '하늘에 떠 있는 얼음 탑의 주인. 차가운 눈보라 속에서도 그녀의 눈동자만은 푸른 불꽃처럼 빛난다.',
    lv: [
      { cost: 3, atk: 5, def: 2, hp: 6, kw: ['mres:2'], entry: [{ op: 'dmgAllEnemy', v: 1 }, { op: 'addRes', attr: 'M', v: 1 }], text: '마법 내성 2. 등장: 모든 적 크리처에게 1 피해, 마나 +1.' },
      { cost: 4, atk: 7, def: 3, hp: 8, kw: ['mres:3', 'guard'], entry: [{ op: 'dmgAllEnemy', v: 2 }, { op: 'addRes', attr: 'M', v: 1 }, { op: 'healHero', v: 4 }], text: '마법 내성 3, 수호. 등장: 모든 적 크리처에게 2 피해, 마나 +1, 내 영웅 4 회복.' },
      { cost: 5, atk: 10, def: 4, hp: 11, kw: ['mres:4', 'guard', 'reborn:5'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'addRes', attr: 'M', v: 2 }, { op: 'healHero', v: 6 }, { op: 'discardRandomEnemy', n: 1 }], text: '마법 내성 4, 수호, 부활 5. 등장: 모든 적 크리처에게 3 피해, 마나 +2, 내 영웅 6 회복, 상대 손패 1장 버리기.' }
    ]
  });
  C.push({
    id: 'b_knox', name: '그림자 길드장 녹스', attr: 'D', type: 'creature', rarity: 'boss', storyOnly: true, bossStage: 4,
    lore: '달빛이 닿지 않는 골목의 주인. 그림자로 걸어 들어가 적의 심장을 꿰뚫는 단 한 번의 일격을 노린다.',
    lv: [
      { cost: 3, atk: 4, def: 1, hp: 5, kw: ['rush', 'vamp'], entry: [{ op: 'dmgRandomEnemy', v: 2, n: 1 }, { op: 'addRes', attr: 'D', v: 1 }], text: '속공, 흡혈. 등장: 무작위 적 크리처 1명에게 2 피해, 어둠 +1.' },
      { cost: 4, atk: 6, def: 2, hp: 7, kw: ['rush', 'vamp', 'reborn:4'], entry: [{ op: 'dmgRandomEnemy', v: 3, n: 1 }, { op: 'addRes', attr: 'D', v: 1 }, { op: 'recallRandom', n: 1 }], text: '속공, 흡혈, 부활 4. 등장: 무작위 적 크리처 1명에게 3 피해, 어둠 +1, 내 묘지에서 무작위 카드 1장을 손패로.' },
      { cost: 5, atk: 9, def: 3, hp: 10, kw: ['rush', 'vamp', 'pierce', 'reborn:6'], entry: [{ op: 'dmgRandomEnemy', v: 3, n: 2 }, { op: 'destroyWeakRandomEnemy', maxAtk: 5 }, { op: 'addRes', attr: 'D', v: 2 }, { op: 'healHero', v: 5 }], text: '속공, 흡혈, 관통, 부활 6. 등장: 무작위 적 크리처 2명에게 3 피해, 공격력 5 이하 적 1명 제거, 어둠 +2, 내 영웅 5 회복.' }
    ]
  });
  C.push({
    id: 'b_morgana', name: '흑룡 여왕 모르가나', attr: 'D', type: 'creature', rarity: 'boss', storyOnly: true, bossStage: 6,
    lore: '고대 에린을 불태웠던 흑룡의 여왕. 봉인이 풀린 그녀의 날개는 밤하늘을 새빨간 불꽃으로 물들인다.',
    lv: [
      { cost: 4, atk: 7, def: 3, hp: 8, kw: ['guard', 'pierce', 'vamp'], entry: [{ op: 'dmgAllEnemy', v: 2 }, { op: 'poisonAllEnemy', v: 1 }, { op: 'healHero', v: 4 }], text: '수호, 관통, 흡혈. 등장: 모든 적 크리처에게 2 피해와 독 1, 내 영웅 4 회복.' },
      { cost: 5, atk: 10, def: 4, hp: 11, kw: ['guard', 'pierce', 'vamp', 'reborn:5'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'poisonAllEnemy', v: 2 }, { op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 7 }, { op: 'drainEnemyRes', v: 1 }], text: '수호, 관통, 흡혈, 부활 5. 등장: 모든 적 크리처에게 3 피해와 독 2, 내 크리처 모두 +1/+1, 내 영웅 7 회복, 상대 자원 -1.' },
      { cost: 6, atk: 14, def: 5, hp: 15, kw: ['guard', 'pierce', 'vamp', 'reborn:9', 'mres:3'], entry: [{ op: 'dmgAllEnemy', v: 4 }, { op: 'poisonAllEnemy', v: 2 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 10 }, { op: 'drainEnemyRes', v: 1 }], text: '수호, 관통, 흡혈, 부활 9, 마법 내성 3. 등장: 모든 적 크리처에게 4 피해와 독 2, 내 크리처 +2/+2, 내 영웅 10 회복, 상대 자원 -1.' }
    ]
  });
  C.push({
    id: 'b_astra', name: '별의 탑주 아스트라', attr: 'M', type: 'creature', rarity: 'boss', storyOnly: true, bossStage: 8,
    lore: '별들의 운명을 읽는 별의 탑주. 그녀의 지팡이가 가리키는 곳에 유성처럼 빛나는 심판이 떨어진다.',
    lv: [
      { cost: 4, atk: 5, def: 2, hp: 7, kw: ['mres:3'], entry: [{ op: 'dmgAllEnemy', v: 2 }, { op: 'addRes', attr: 'M', v: 2 }, { op: 'dmgEnemyHero', v: 1 }], text: '마법 내성 3. 등장: 모든 적 크리처에게 2 피해, 마나 +2, 상대 영웅에게 1 피해.' },
      { cost: 5, atk: 8, def: 3, hp: 10, kw: ['mres:4', 'pierce'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'addRes', attr: 'M', v: 2 }, { op: 'healHero', v: 5 }, { op: 'recallRandom', n: 1 }], text: '마법 내성 4, 관통. 등장: 모든 적 크리처에게 3 피해, 마나 +2, 내 영웅 5 회복, 내 묘지에서 무작위 카드 1장을 손패로.' },
      { cost: 6, atk: 12, def: 4, hp: 14, kw: ['mres:5', 'pierce', 'reborn:8'], entry: [{ op: 'dmgAllEnemy', v: 4 }, { op: 'dmgEnemyHero', v: 3 }, { op: 'addRes', attr: 'M', v: 3 }, { op: 'healHero', v: 8 }, { op: 'destroyWeakRandomEnemy', maxAtk: 4 }], text: '마법 내성 5, 관통, 부활 8. 등장: 모든 적 크리처에게 4 피해, 상대 영웅 3 피해, 마나 +3, 내 영웅 8 회복, 공격력 4 이하 적 1명 제거.' }
    ]
  });
  C.push({
    id: 'b_avis', name: '심연의 지배자 아비스', attr: 'D', type: 'creature', rarity: 'boss', storyOnly: true, bossStage: 10,
    lore: '심연의 가장 깊은 곳에서 깨어난 지배자. 그녀가 손짓하면 어둠이 적의 생명과 자원을 함께 삼킨다.',
    lv: [
      { cost: 4, atk: 6, def: 3, hp: 8, kw: ['vamp', 'regen:2'], entry: [{ op: 'dmgAllEnemy', v: 2 }, { op: 'drainEnemyRes', v: 1 }, { op: 'healHero', v: 3 }], text: '흡혈, 재생 2. 등장: 모든 적 크리처에게 2 피해, 상대의 가장 많은 자원 -1, 내 영웅 3 회복.' },
      { cost: 5, atk: 9, def: 4, hp: 11, kw: ['vamp', 'pierce', 'regen:3'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'poisonAllEnemy', v: 1 }, { op: 'drainEnemyRes', v: 1 }, { op: 'healHero', v: 5 }], text: '흡혈, 관통, 재생 3. 등장: 모든 적 크리처에게 3 피해와 독 1, 상대의 가장 많은 자원 -1, 내 영웅 5 회복.' },
      { cost: 6, atk: 13, def: 5, hp: 15, kw: ['vamp', 'pierce', 'regen:4', 'reborn:7'], entry: [{ op: 'dmgAllEnemy', v: 4 }, { op: 'poisonAllEnemy', v: 2 }, { op: 'destroyStrongestEnemy' }, { op: 'drainEnemyRes', v: 2 }, { op: 'healHero', v: 8 }], text: '흡혈, 관통, 재생 4, 부활 7. 등장: 모든 적 크리처에게 4 피해와 독 2, 가장 강한 적 크리처 1명 제거, 상대 자원 -2, 내 영웅 8 회복.' }
    ]
  });
  C.push({
    id: 'b_arcana', name: '태초의 균열 아르카나', attr: 'L', type: 'creature', rarity: 'boss', storyOnly: true, bossStage: 12,
    lore: '모든 신화가 시작되고 끝나는 자리. 에린을 만든 태초의 힘이 스스로 형상을 얻어, 빛나는 날개로 세상을 다시 쓰려 한다.',
    lv: [
      { cost: 4, atk: 7, def: 3, hp: 9, kw: ['guard', 'pierce', 'mres:2'], entry: [{ op: 'dmgAllEnemy', v: 2 }, { op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 6 }, { op: 'addRes', attr: 'L', v: 2 }], text: '수호, 관통, 마법 내성 2. 등장: 모든 적 크리처에게 2 피해, 내 크리처 모두 +1/+1, 내 영웅 6 회복, 빛 +2.' },
      { cost: 5, atk: 11, def: 4, hp: 12, kw: ['guard', 'pierce', 'mres:4', 'reborn:6'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 9 }, { op: 'addRes', attr: 'L', v: 2 }], text: '수호, 관통, 마법 내성 4, 부활 6. 등장: 모든 적 크리처에게 3 피해, 내 크리처 모두 +2/+2, 내 영웅 9 회복, 빛 +2.' },
      { cost: 6, atk: 16, def: 5, hp: 17, kw: ['guard', 'pierce', 'mres:5', 'reborn:10'], entry: [{ op: 'dmgAllEnemy', v: 5 }, { op: 'buffAllAlly', atk: 3, hp: 3 }, { op: 'grantKeywordAllAlly', kw: 'pierce' }, { op: 'healHero', v: 12 }, { op: 'addRes', attr: 'L', v: 3 }, { op: 'destroyStrongestEnemy' }], text: '수호, 관통, 마법 내성 5, 부활 10. 등장: 모든 적 크리처에게 5 피해, 내 크리처 +3/+3·관통 부여, 가장 강한 적 제거, 내 영웅 12 회복, 빛 +3.' }
    ]
  });

  // ============ 👑 보스 한정 · 시즌 3·4 (v19 · STORY ONLY) — 스토리 14·16·18·20·22·24장 최고 난이도 보스 격파 보상 6종 ============
  // 시즌 3·4 최고 난이도 보스 전용 에이스 카드. storyOnly: true → 팩·조합소·아레나·거래소 등장 0%, 오직 해당 장 🔥 최고 난이도 첫 격파로만 획득.
  // 비용 범위 4~7 (시즌 3·4 후반부 보스에 맞춰 기존 2~12장 보스 한정보다 한 단계 높은 스케일)
  C.push({
    id: 'b_ria', name: '별노래 사제 리아', attr: 'L', type: 'creature', rarity: 'boss', storyOnly: true, bossStage: 14,
    lore: '별의 노래로 성전을 밝히는 사제. 그녀의 성가가 울려 퍼지면 성전의 스테인드글라스가 별빛으로 물들고, 쓰러진 이들도 다시 노래를 따라 일어난다.',
    lv: [
      { cost: 4, atk: 6, def: 2, hp: 8, kw: ['regen:2'], entry: [{ op: 'healAllAllyCreatures', v: 2 }, { op: 'healHero', v: 5 }, { op: 'addRes', attr: 'L', v: 1 }], text: '재생 2. 등장: 내 모든 크리처 2 회복, 내 영웅 5 회복, 빛 +1.' },
      { cost: 5, atk: 9, def: 3, hp: 11, kw: ['regen:3', 'mres:2'], entry: [{ op: 'healAllAllyCreatures', v: 3 }, { op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 8 }, { op: 'addRes', attr: 'L', v: 2 }], text: '재생 3, 마법 내성 2. 등장: 내 모든 크리처 3 회복, 내 크리처 모두 +1/+1, 내 영웅 8 회복, 빛 +2.' },
      { cost: 6, atk: 13, def: 4, hp: 15, kw: ['regen:4', 'mres:3', 'guard'], entry: [{ op: 'healAllAllyCreatures', v: 4 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 11 }, { op: 'addRes', attr: 'L', v: 2 }, { op: 'cleanseAllAlly' }], text: '재생 4, 마법 내성 3, 수호. 등장: 내 모든 크리처 4 회복 및 독 정화(독 면역), 내 크리처 모두 +2/+2, 내 영웅 11 회복, 빛 +2.' }
    ]
  });
  C.push({
    id: 'b_vega', name: '별그림자 사냥꾼 베가', attr: 'D', type: 'creature', rarity: 'boss', storyOnly: true, bossStage: 16,
    lore: '별빛이 닿지 않는 별자리를 쫓는 사냥꾼. 어둠 속에서 벼려낸 검은 별의 그림자가 적의 그림자보다 먼저 그 목을 베어 낸다.',
    lv: [
      { cost: 4, atk: 7, def: 2, hp: 6, kw: ['rush', 'vamp'], entry: [{ op: 'dmgRandomEnemy', v: 2, n: 2 }, { op: 'addRes', attr: 'D', v: 1 }], text: '속공, 흡혈. 등장: 무작위 적 크리처 2명에게 2 피해, 어둠 +1.' },
      { cost: 5, atk: 10, def: 3, hp: 9, kw: ['rush', 'vamp', 'pierce'], entry: [{ op: 'dmgRandomEnemy', v: 3, n: 2 }, { op: 'destroyWeakRandomEnemy', maxAtk: 4 }, { op: 'addRes', attr: 'D', v: 1 }, { op: 'recallRandom', n: 1 }], text: '속공, 흡혈, 관통. 등장: 무작위 적 크리처 2명에게 3 피해, 공격력 4 이하 적 1명 제거, 어둠 +1, 내 묘지에서 무작위 카드 1장을 손패로.' },
      { cost: 6, atk: 15, def: 4, hp: 13, kw: ['rush', 'vamp', 'pierce', 'reborn:6'], entry: [{ op: 'dmgRandomEnemy', v: 4, n: 2 }, { op: 'destroyWeakRandomEnemy', maxAtk: 6 }, { op: 'addRes', attr: 'D', v: 2 }, { op: 'drainEnemyRes', v: 1 }, { op: 'healHero', v: 6 }], text: '속공, 흡혈, 관통, 부활 6. 등장: 무작위 적 크리처 2명에게 4 피해, 공격력 6 이하 적 1명 제거, 어둠 +2, 상대 자원 -1, 내 영웅 6 회복.' }
    ]
  });
  C.push({
    id: 'b_lucien', name: '별빛의 대주교 루시엔', attr: 'L', type: 'creature', rarity: 'boss', storyOnly: true, bossStage: 18,
    lore: '별빛 성전을 세운 대주교. 한 몸에 새긴 무수한 별의 노래로, 그녀의 지팡이가 가리키는 곳에 별빛의 심판이 쏟아지고 성전의 모든 이가 수호의 막 뒤에 선다.',
    lv: [
      { cost: 5, atk: 8, def: 3, hp: 10, kw: ['guard', 'mres:3'], entry: [{ op: 'dmgAllEnemy', v: 2 }, { op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 7 }, { op: 'addRes', attr: 'L', v: 2 }], text: '수호, 마법 내성 3. 등장: 모든 적 크리처에게 2 피해, 내 크리처 모두 +1/+1, 내 영웅 7 회복, 빛 +2.' },
      { cost: 6, atk: 11, def: 4, hp: 14, kw: ['guard', 'mres:4', 'reborn:5'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'destroyWeakRandomEnemy', maxAtk: 4 }, { op: 'healHero', v: 10 }, { op: 'addRes', attr: 'L', v: 2 }], text: '수호, 마법 내성 4, 부활 5. 등장: 모든 적 크리처에게 3 피해, 내 크리처 모두 +2/+2, 공격력 4 이하 적 1명 제거, 내 영웅 10 회복, 빛 +2.' },
      { cost: 7, atk: 16, def: 5, hp: 19, kw: ['guard', 'mres:5', 'reborn:9', 'pierce'], entry: [{ op: 'dmgAllEnemy', v: 5 }, { op: 'buffAllAlly', atk: 3, hp: 3 }, { op: 'grantKeywordAllAlly', kw: 'guard' }, { op: 'destroyStrongestEnemy' }, { op: 'healHero', v: 14 }, { op: 'addRes', attr: 'L', v: 3 }], text: '수호, 마법 내성 5, 부활 9, 관통. 등장: 모든 적 크리처에게 5 피해, 내 크리처 모두 +3/+3 및 수호 부여, 가장 강한 적 1명 제거, 내 영웅 14 회복, 빛 +3.' }
    ]
  });
  C.push({
    id: 'b_adelheid', name: '몰락한 왕국의 여왕 아델하이트', attr: 'L', type: 'creature', rarity: 'boss', storyOnly: true, bossStage: 20,
    lore: '시간의 모래에 묻힌 왕국의 마지막 여왕. 무너진 대궁에서도 잊혀진 신하들의 맹세가 그녀의 왕관을 지키고, 묻힌 자들이 다시 그녀 곁으로 걸어 나온다.',
    lv: [
      { cost: 5, atk: 8, def: 3, hp: 11, kw: ['vamp', 'mres:2'], entry: [{ op: 'dmgAllEnemy', v: 2 }, { op: 'poisonAllEnemy', v: 1 }, { op: 'drainEnemyRes', v: 1 }, { op: 'healHero', v: 5 }], text: '흡혈, 마법 내성 2. 등장: 모든 적 크리처에게 2 피해와 독 1, 상대 자원 -1, 내 영웅 5 회복.' },
      { cost: 6, atk: 11, def: 4, hp: 14, kw: ['vamp', 'mres:3', 'reborn:5'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'poisonAllEnemy', v: 2 }, { op: 'drainEnemyRes', v: 1 }, { op: 'reviveFromCemetery', n: 1, hpPct: 50 }, { op: 'healHero', v: 8 }], text: '흡혈, 마법 내성 3, 부활 5. 등장: 모든 적 크리처에게 3 피해와 독 2, 상대 자원 -1, 내 묘지에서 무작위 아군 크리처 1장을 빈 레인에 부활(최대 HP의 50%), 내 영웅 8 회복.' },
      { cost: 7, atk: 15, def: 5, hp: 18, kw: ['vamp', 'mres:4', 'reborn:9'], entry: [{ op: 'dmgAllEnemy', v: 4 }, { op: 'poisonAllEnemy', v: 3 }, { op: 'drainEnemyRes', v: 2 }, { op: 'reviveFromCemetery', n: 2, hpPct: 100 }, { op: 'healHero', v: 12 }], text: '흡혈, 마법 내성 4, 부활 9. 등장: 모든 적 크리처에게 4 피해와 독 3, 상대 자원 -2, 내 묘지에서 무작위 아군 크리처 2장을 빈 레인에 부활, 내 영웅 12 회복.' }
    ]
  });
  C.push({
    id: 'b_ignis', name: '영원불꽃의 화신 이그니스', attr: 'G', type: 'creature', rarity: 'boss', storyOnly: true, bossStage: 22,
    lore: '영원의 왕좌를 지키는 불의 화신. 천 년이 지나도 꺼지지 않는 불꽃이 그녀의 날개에서 피어올라, 적의 진영을 한 점의 재로 돌린다.',
    lv: [
      { cost: 5, atk: 9, def: 2, hp: 9, kw: ['rush', 'pierce'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'dmgEnemyHero', v: 2 }, { op: 'addRes', attr: 'G', v: 1 }], text: '속공, 관통. 등장: 모든 적 크리처에게 3 피해, 상대 영웅에게 2 피해, 골드 +1.' },
      { cost: 6, atk: 12, def: 3, hp: 12, kw: ['rush', 'pierce', 'reborn:5'], entry: [{ op: 'dmgAllEnemy', v: 4 }, { op: 'dmgEnemyHero', v: 3 }, { op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'addRes', attr: 'G', v: 2 }], text: '속공, 관통, 부활 5. 등장: 모든 적 크리처에게 4 피해, 상대 영웅에게 3 피해, 내 크리처 모두 +1/+1, 골드 +2.' },
      { cost: 7, atk: 18, def: 4, hp: 16, kw: ['rush', 'pierce', 'reborn:10'], entry: [{ op: 'dmgAllEnemy', v: 6 }, { op: 'dmgEnemyHero', v: 5 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'grantKeywordAllAlly', kw: 'rush' }, { op: 'addRes', attr: 'G', v: 3 }], text: '속공, 관통, 부활 10. 등장: 모든 적 크리처에게 6 피해, 상대 영웅에게 5 피해, 내 크리처 모두 +2/+2 및 속공 부여, 골드 +3.' }
    ]
  });
  C.push({
    id: 'b_arlen', name: '영원의 왕 아를렌', attr: 'L', type: 'creature', rarity: 'boss', storyOnly: true, bossStage: 24,
    lore: '시간이 시작되기 전부터 영원의 왕좌를 지켜 온 왕. 별이 태어나고 사라지는 것을 모두 지켜본 그는, 진정한 후계자에게 왕좌를 건네기 위해 다시 별들의 심판을 부른다.',
    lv: [
      { cost: 5, atk: 9, def: 3, hp: 11, kw: ['guard', 'pierce', 'reborn:4'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'destroyWeakRandomEnemy', maxAtk: 3 }, { op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 7 }, { op: 'addRes', attr: 'L', v: 2 }], text: '수호, 관통, 부활 4. 등장: 모든 적 크리처에게 3 피해, 공격력 3 이하 적 1명 제거, 내 크리처 모두 +1/+1, 내 영웅 7 회복, 빛 +2.' },
      { cost: 6, atk: 13, def: 4, hp: 15, kw: ['guard', 'pierce', 'reborn:8', 'mres:3'], entry: [{ op: 'dmgAllEnemy', v: 4 }, { op: 'destroyWeakRandomEnemy', maxAtk: 5 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 10 }, { op: 'addRes', attr: 'L', v: 3 }], text: '수호, 관통, 부활 8, 마법 내성 3. 등장: 모든 적 크리처에게 4 피해, 공격력 5 이하 적 1명 제거, 내 크리처 모두 +2/+2, 내 영웅 10 회복, 빛 +3.' },
      { cost: 7, atk: 20, def: 5, hp: 21, kw: ['guard', 'pierce', 'reborn:12', 'mres:5'], entry: [{ op: 'dmgAllEnemy', v: 6 }, { op: 'buffAllAlly', atk: 3, hp: 3 }, { op: 'grantKeywordAllAlly', kw: 'pierce' }, { op: 'destroyStrongestEnemy' }, { op: 'healHero', v: 15 }, { op: 'addRes', attr: 'L', v: 3 }, { op: 'recallRandom', n: 1 }], text: '수호, 관통, 부활 12, 마법 내성 5. 등장: 모든 적 크리처에게 6 피해, 내 크리처 모두 +3/+3 및 관통 부여, 가장 강한 적 1명 제거, 내 영웅 15 회복, 빛 +3, 내 묘지에서 무작위 카드 1장을 손패로.' }
    ]
  });

  // ============ 👑 숨은 보상 한정 · 시즌 5 (v23 · STORY ONLY · hiddenUntilOwned) — 26·28·30장 🔥 최고 난이도 격파 보상 3종 ============
  // 시즌 5 「침묵의 경계」 최고 난이도 보스 격파 시에만 획득. storyOnly: true → 팩·조합소·아레나·거래소 등장 0%.
  // hiddenUntilOwned: true → 미보유 일반 유저의 도감·덱 빌더·아바타 목록에서는 ??? 어두운 실루엣으로 가려진다(획득하거나 관리자일 때 공개).
  C.push({
    id: 'b_mirage', name: '거울의 마녀 미라주', attr: 'M', type: 'creature', rarity: 'boss', storyOnly: true, hiddenUntilOwned: true, bossStage: 26,
    lore: '깨진 거울마다 다른 얼굴이 비친다. 그녀는 그중 어느 것이 진짜 자신인지 오래전에 잊었고, 지금은 모든 얼굴로 동시에 웃는다.',
    lv: [
      { cost: 5, atk: 8, def: 2, hp: 8, kw: ['mres:3'], entry: [{ op: 'dmgRandomEnemy', v: 2, n: 3 }, { op: 'drainEnemyRes', v: 1 }, { op: 'addRes', attr: 'M', v: 1 }], text: '마법 내성 3. 등장: 무작위 적 크리처 3명에게 2 피해, 상대 자원 -1, 마나 +1.' },
      { cost: 6, atk: 11, def: 3, hp: 12, kw: ['mres:4', 'pierce'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'destroyWeakRandomEnemy', maxAtk: 4 }, { op: 'drainEnemyRes', v: 1 }, { op: 'addRes', attr: 'M', v: 2 }, { op: 'discardRandomEnemy', n: 1 }], text: '마법 내성 4, 관통. 등장: 모든 적 크리처에게 3 피해, 공격력 4 이하 적 1명 제거, 상대 자원 -1, 마나 +2, 상대는 무작위로 손패 1장을 버립니다.' },
      { cost: 7, atk: 16, def: 4, hp: 17, kw: ['mres:5', 'pierce', 'reborn:8'], entry: [{ op: 'dmgAllEnemy', v: 5 }, { op: 'destroyWeakRandomEnemy', maxAtk: 6 }, { op: 'drainEnemyRes', v: 2 }, { op: 'addRes', attr: 'M', v: 3 }, { op: 'discardRandomEnemy', n: 1 }, { op: 'recallRandom', n: 1 }], text: '마법 내성 5, 관통, 부활 8. 등장: 모든 적 크리처에게 5 피해, 공격력 6 이하 적 1명 제거, 상대 자원 -2, 마나 +3, 상대는 무작위로 손패 1장을 버리고, 내 묘지에서 무작위 카드 1장을 손패로.' }
    ]
  });
  C.push({
    id: 'b_sola', name: '공허의 수호자 솔라', attr: 'N', type: 'creature', rarity: 'boss', storyOnly: true, hiddenUntilOwned: true, bossStage: 28,
    lore: '별이 하나둘 꺼진 정원을 홀로 지키는 수호자. 가슴의 공허는 그가 잃어버린 밤하늘을 대신 품고 있으며, 그 공허가 그를 방패 삼아 모든 것을 막아선다.',
    lv: [
      { cost: 5, atk: 7, def: 3, hp: 10, kw: ['guard', 'regen:3'], entry: [{ op: 'healAllAllyCreatures', v: 3 }, { op: 'healHero', v: 6 }, { op: 'addRes', attr: 'N', v: 1 }], text: '수호, 재생 3. 등장: 내 모든 크리처 3 회복, 내 영웅 6 회복, 자연 +1.' },
      { cost: 6, atk: 10, def: 4, hp: 14, kw: ['guard', 'regen:4', 'mres:3'], entry: [{ op: 'healAllAllyCreatures', v: 4 }, { op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 9 }, { op: 'addRes', attr: 'N', v: 2 }, { op: 'cleanseAllAlly' }], text: '수호, 재생 4, 마법 내성 3. 등장: 내 모든 크리처 4 회복 및 독 정화(독 면역), 내 크리처 모두 +1/+1, 내 영웅 9 회복, 자연 +2.' },
      { cost: 7, atk: 15, def: 5, hp: 19, kw: ['guard', 'regen:5', 'mres:4', 'reborn:8'], entry: [{ op: 'healAllAllyCreatures', v: 5 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'grantKeywordAllAlly', kw: 'guard' }, { op: 'destroyWeakRandomEnemy', maxAtk: 5 }, { op: 'healHero', v: 13 }, { op: 'addRes', attr: 'N', v: 3 }, { op: 'cleanseAllAlly' }], text: '수호, 재생 5, 마법 내성 4, 부활 8. 등장: 내 모든 크리처 5 회복 및 독 정화(독 면역), 내 크리처 모두 +2/+2 및 수호 부여, 공격력 5 이하 적 1명 제거, 내 영웅 13 회복, 자연 +3.' }
    ]
  });
  C.push({
    id: 'b_zero', name: '경계의 신 제로', attr: 'D', type: 'creature', rarity: 'boss', storyOnly: true, hiddenUntilOwned: true, bossStage: 30,
    lore: '빛과 공허의 경계, 그 선 위에 홀로 서 있는 신. 그는 어느 쪽에도 속하지 않기에 어느 쪽의 힘도 모두 쓸 수 있고, 그가 손을 뻗으면 경계 자체가 무너진다.',
    lv: [
      { cost: 5, atk: 9, def: 3, hp: 10, kw: ['pierce', 'reborn:5'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'dmgEnemyHero', v: 2 }, { op: 'drainEnemyRes', v: 1 }, { op: 'addRes', attr: 'D', v: 1 }], text: '관통, 부활 5. 등장: 모든 적 크리처에게 3 피해, 상대 영웅에게 2 피해, 상대 자원 -1, 어둠 +1.' },
      { cost: 6, atk: 13, def: 4, hp: 15, kw: ['pierce', 'reborn:9', 'mres:3'], entry: [{ op: 'dmgAllEnemy', v: 4 }, { op: 'destroyWeakRandomEnemy', maxAtk: 5 }, { op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'dmgEnemyHero', v: 3 }, { op: 'addRes', attr: 'D', v: 2 }, { op: 'recallRandom', n: 1 }], text: '관통, 부활 9, 마법 내성 3. 등장: 모든 적 크리처에게 4 피해, 공격력 5 이하 적 1명 제거, 내 크리처 모두 +1/+1, 상대 영웅에게 3 피해, 어둠 +2, 내 묘지에서 무작위 카드 1장을 손패로.' },
      { cost: 7, atk: 21, def: 5, hp: 22, kw: ['guard', 'pierce', 'reborn:12', 'mres:5'], entry: [{ op: 'dmgAllEnemy', v: 6 }, { op: 'destroyStrongestEnemy' }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'grantKeywordAllAlly', kw: 'pierce' }, { op: 'dmgEnemyHero', v: 5 }, { op: 'healHero', v: 10 }, { op: 'addRes', attr: 'D', v: 3 }, { op: 'recallRandom', n: 1 }], text: '수호, 관통, 부활 12, 마법 내성 5. 등장: 모든 적 크리처에게 6 피해, 가장 강한 적 1명 제거, 내 크리처 모두 +2/+2 및 관통 부여, 상대 영웅에게 5 피해, 내 영웅 10 회복, 어둠 +3, 내 묘지에서 무작위 카드 1장을 손패로.' }
    ]
  });

  // ============ 👑 숨은 보상 한정 · 시즌 6 (v73 · STORY ONLY · hiddenUntilOwned) — 32·34·36장 🔥 최고 난이도 격파 보상 3종 ============
  // 시즌 6 「균열 너머」 최고 난이도 보스 격파 시에만 획득. storyOnly: true → 팩·조합소·아레나·거래소 등장 0%.
  // hiddenUntilOwned: true → 미보유 일반 유저의 도감·덱 빌더·아바타 목록에서는 ??? 어두운 실루엣으로 가려진다(획득하거나 관리자일 때 공개).
  // 시즌 5 보상보다 한 단계 높은 최종 엔드게임 스케일(코스트 5/6/7 · 6/7/8).
  C.push({
    id: 'b_rizet', name: '시계태엽 마도사 리제트', attr: 'M', type: 'creature', rarity: 'boss', storyOnly: true, hiddenUntilOwned: true, bossStage: 32,
    lore: '무너진 시계탑에서 홀로 태엽을 감는 마도사. 멈춰 버린 시간을 되감기 위해, 지나가는 모든 이의 시간을 톱니에 걸어 두었다.',
    lv: [
      { cost: 5, atk: 9, def: 2, hp: 9, kw: ['mres:3'], entry: [{ op: 'dmgRandomEnemy', v: 2, n: 3 }, { op: 'drainEnemyRes', v: 1 }, { op: 'addRes', attr: 'M', v: 1 }], text: '마법 내성 3. 등장: 무작위 적 크리처 3명에게 2 피해, 상대 자원 -1, 마나 +1.' },
      { cost: 6, atk: 12, def: 3, hp: 13, kw: ['mres:4', 'pierce'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'destroyWeakRandomEnemy', maxAtk: 4 }, { op: 'drainEnemyRes', v: 1 }, { op: 'addRes', attr: 'M', v: 2 }, { op: 'discardRandomEnemy', n: 1 }], text: '마법 내성 4, 관통. 등장: 모든 적 크리처에게 3 피해, 공격력 4 이하 적 1명 제거, 상대 자원 -1, 마나 +2, 상대는 무작위로 손패 1장을 버립니다.' },
      { cost: 7, atk: 18, def: 4, hp: 18, kw: ['mres:5', 'pierce', 'reborn:8'], entry: [{ op: 'dmgAllEnemy', v: 5 }, { op: 'destroyWeakRandomEnemy', maxAtk: 6 }, { op: 'drainEnemyRes', v: 2 }, { op: 'addRes', attr: 'M', v: 3 }, { op: 'discardRandomEnemy', n: 1 }, { op: 'recallRandom', n: 1 }], text: '마법 내성 5, 관통, 부활 8. 등장: 모든 적 크리처에게 5 피해, 공격력 6 이하 적 1명 제거, 상대 자원 -2, 마나 +3, 상대는 무작위로 손패 1장을 버리고, 내 묘지에서 무작위 카드 1장을 손패로.' }
    ]
  });
  C.push({
    id: 'b_lumina', name: '성역 너머의 대사제 루미나', attr: 'L', type: 'creature', rarity: 'boss', storyOnly: true, hiddenUntilOwned: true, bossStage: 34,
    lore: '균열 너머에 남아 있던 마지막 성역의 대사제. 그녀의 기도는 부서진 성당을 빛으로 다시 세우고, 쓰러진 이들을 다시 일으켜 세운다.',
    lv: [
      { cost: 5, atk: 8, def: 3, hp: 11, kw: ['guard', 'mres:3', 'regen:2'], entry: [{ op: 'healAllAllyCreatures', v: 3 }, { op: 'healHero', v: 7 }, { op: 'addRes', attr: 'L', v: 1 }], text: '수호, 마법 내성 3, 재생 2. 등장: 내 모든 크리처 3 회복, 내 영웅 7 회복, 빛 +1.' },
      { cost: 6, atk: 11, def: 4, hp: 15, kw: ['guard', 'mres:4', 'regen:3'], entry: [{ op: 'healAllAllyCreatures', v: 4 }, { op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 10 }, { op: 'addRes', attr: 'L', v: 2 }, { op: 'cleanseAllAlly' }], text: '수호, 마법 내성 4, 재생 3. 등장: 내 모든 크리처 4 회복 및 독 정화(독 면역), 내 크리처 모두 +1/+1, 내 영웅 10 회복, 빛 +2.' },
      { cost: 7, atk: 16, def: 5, hp: 21, kw: ['guard', 'mres:5', 'regen:4', 'reborn:8'], entry: [{ op: 'healAllAllyCreatures', v: 5 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'grantKeywordAllAlly', kw: 'guard' }, { op: 'destroyWeakRandomEnemy', maxAtk: 5 }, { op: 'healHero', v: 14 }, { op: 'addRes', attr: 'L', v: 3 }, { op: 'cleanseAllAlly' }], text: '수호, 마법 내성 5, 재생 4, 부활 8. 등장: 내 모든 크리처 5 회복 및 독 정화(독 면역), 내 크리처 모두 +2/+2 및 수호 부여, 공격력 5 이하 적 1명 제거, 내 영웅 14 회복, 빛 +3.' }
    ]
  });
  C.push({
    id: 'b_akasha', name: '균열 너머의 지배자 아카샤', attr: 'D', type: 'creature', rarity: 'boss', storyOnly: true, hiddenUntilOwned: true, bossStage: 36,
    lore: '균열 너머의 모든 별이 꺼지고, 시간이 멈춘 자리에 홀로 앉아 있는 지배자. 그녀가 눈을 뜨면 세계의 순서가 뒤집히고, 그녀가 숨을 쉴 때마다 새로운 균열이 태어난다.',
    lv: [
      { cost: 6, atk: 10, def: 3, hp: 12, kw: ['pierce', 'reborn:6'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'dmgEnemyHero', v: 2 }, { op: 'drainEnemyRes', v: 1 }, { op: 'addRes', attr: 'D', v: 1 }, { op: 'buffAllAlly', atk: 1, hp: 1 }], text: '관통, 부활 6. 등장: 모든 적 크리처에게 3 피해, 상대 영웅에게 2 피해, 내 크리처 모두 +1/+1, 상대 자원 -1, 어둠 +1.' },
      { cost: 7, atk: 15, def: 4, hp: 17, kw: ['pierce', 'reborn:10', 'mres:3'], entry: [{ op: 'dmgAllEnemy', v: 4 }, { op: 'destroyWeakRandomEnemy', maxAtk: 5 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'dmgEnemyHero', v: 3 }, { op: 'addRes', attr: 'D', v: 2 }, { op: 'recallRandom', n: 1 }], text: '관통, 부활 10, 마법 내성 3. 등장: 모든 적 크리처에게 4 피해, 공격력 5 이하 적 1명 제거, 내 크리처 모두 +2/+2, 상대 영웅에게 3 피해, 어둠 +2, 내 묘지에서 무작위 카드 1장을 손패로.' },
      { cost: 8, atk: 24, def: 5, hp: 25, kw: ['guard', 'pierce', 'reborn:14', 'mres:5'], entry: [{ op: 'dmgAllEnemy', v: 6 }, { op: 'destroyStrongestEnemy' }, { op: 'buffAllAlly', atk: 3, hp: 3 }, { op: 'grantKeywordAllAlly', kw: 'pierce' }, { op: 'dmgEnemyHero', v: 5 }, { op: 'healHero', v: 12 }, { op: 'addRes', attr: 'D', v: 3 }, { op: 'recallRandom', n: 1 }], text: '수호, 관통, 부활 14, 마법 내성 5. 등장: 모든 적 크리처에게 6 피해, 가장 강한 적 1명 제거, 내 크리처 모두 +3/+3 및 관통 부여, 상대 영웅에게 5 피해, 내 영웅 12 회복, 어둠 +3, 내 묘지에서 무작위 카드 1장을 손패로.' }
    ]
  });

  // ============ ⚡ v24 신규 스펠 4종 + 특수 크리처 4종 (95 → 103장) ============
  // COST_MAP 압축을 거치지 않도록 그 아래에 정의한다. (비용 3~7)
  // --- v24 신규 스펠: spellCat(마법·저주·약화·강화·하이브리드·필드마법·저주) · castMode(즉시·지정) ---
  C.push({
    id: 's_armageddon', name: '아마겟돈', attr: 'M', type: 'spell', rarity: 'legend', spellCat: '마법', castMode: '즉시',
    lore: '하늘이 찢어지며 마력의 운석이 전장 한가운데로 떨어진다. 가장 가까이 선 자는 재가 되고, 멀리 선 자는 쓰러진다.',
    lv: [
      { cost: 5, target: 'none', eff: [{ op: 'armageddon', vAdj: 5, vEnd: 3 }], text: '적 필드 정중앙(2번 칸) 크리처 즉사. 인접 1·3번 칸에 5 피해, 양끝 0·4번 칸에 3 피해. 중앙에서 멀어질수록 약해집니다.' },
      { cost: 6, target: 'none', eff: [{ op: 'armageddon', vAdj: 7, vEnd: 4 }], text: '적 필드 정중앙(2번 칸) 크리처 즉사. 인접 1·3번 칸에 7 피해, 양끝 0·4번 칸에 4 피해. 중앙에서 멀어질수록 약해집니다.' },
      { cost: 7, target: 'none', eff: [{ op: 'armageddon', vAdj: 9, vEnd: 5 }], text: '적 필드 정중앙(2번 칸) 크리처 즉사. 인접 1·3번 칸에 9 피해, 양끝 0·4번 칸에 5 피해. 중앙에서 멀어질수록 약해집니다.' }
    ]
  });
  C.push({
    id: 's_frenzy', name: '광란', attr: 'D', type: 'spell', rarity: 'epic', spellCat: '필드마법·저주', castMode: '즉시',
    lore: '검은 안개가 아군과 적군을 가리지 않고 스며든다. 안개에 잠긴 자는 누가 적인지조차 잊고 무작위로 칼을 휘두른다.',
    lv: [
      { cost: 3, target: 'none', eff: [{ op: 'frenzyAll', turns: 1 }], text: '필드 전체(아군·적군)가 😵 광란에 빠집니다. 광란 상태의 크리처는 다음 1회 공격 시 수호를 무시하고 적 크리처·영웅 중 무작위 대상을 타격합니다.' },
      { cost: 4, target: 'none', eff: [{ op: 'frenzyAll', turns: 2 }], text: '필드 전체(아군·적군)가 😵 광란에 빠집니다. 광란 상태의 크리처는 다음 2회 공격 시 수호를 무시하고 적 크리처·영웅 중 무작위 대상을 타격합니다.' },
      { cost: 5, target: 'none', eff: [{ op: 'frenzyAll', turns: 3 }], text: '필드 전체(아군·적군)가 😵 광란에 빠집니다. 광란 상태의 크리처는 다음 3회 공격 시 수호를 무시하고 적 크리처·영웅 중 무작위 대상을 타격합니다.' }
    ]
  });
  C.push({
    id: 's_chain_lightning', name: '체인라이트닝', attr: 'M', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '지정',
    lore: '한 줄기 번개가 줄지어 선 적들을 차례로 꿰뚫는다. 뻗을수록 빛은 옅어지지만, 한 점에 모으면 벼락이 된다.',
    lv: [
      { cost: 3, target: 'chain', eff: [{ op: 'chainLightning', base: 4 }], text: '지정 3모드. 좌→우/우→좌: 지정 칸부터 시작 4, 칸마다 -1. 범위(1~5칸): 좁을수록 강함(×1.6~×0.65). 범위 안 적 크리처에게 마법 피해.' },
      { cost: 4, target: 'chain', eff: [{ op: 'chainLightning', base: 6 }], text: '지정 3모드. 좌→우/우→좌: 지정 칸부터 시작 6, 칸마다 -1. 범위(1~5칸): 좁을수록 강함(×1.6~×0.65). 범위 안 적 크리처에게 마법 피해.' },
      { cost: 5, target: 'chain', eff: [{ op: 'chainLightning', base: 8 }], text: '지정 3모드. 좌→우/우→좌: 지정 칸부터 시작 8, 칸마다 -1. 범위(1~5칸): 좁을수록 강함(×1.6~×0.65). 범위 안 적 크리처에게 마법 피해.' }
    ]
  });
  C.push({
    id: 's_demon_blade', name: '마검', attr: 'D', type: 'spell', rarity: 'epic', spellCat: '하이브리드', castMode: '지정',
    lore: '어둠을 품은 검은 주인을 강하게 만들고, 어둠을 거부하는 자를 미치게 만든다.',
    lv: [
      { cost: 3, target: 'anyCreature', eff: [{ op: 'demonBlade', atk: 2, def: 1, hp: 2, pierce: true }], text: '적·아군 크리처 1명 지정. 어둠(D): 공격 +2·방어 +1·체력 +2, 관통 부여. 타 속성: 공격 +2 + 😵 광란 — 매 턴 1씩 커지는 지속 피해와 무작위 타격(영웅·아군·적군, 수호 무시).' },
      { cost: 4, target: 'anyCreature', eff: [{ op: 'demonBlade', atk: 3, def: 2, hp: 4, pierce: true }], text: '적·아군 크리처 1명 지정. 어둠(D): 공격 +3·방어 +2·체력 +4, 관통 부여. 타 속성: 공격 +3 + 😵 광란 — 매 턴 1씩 커지는 지속 피해와 무작위 타격(영웅·아군·적군, 수호 무시).' },
      { cost: 5, target: 'anyCreature', eff: [{ op: 'demonBlade', atk: 4, def: 3, hp: 6, pierce: true, ignoreGuard: true }], text: '적·아군 크리처 1명 지정. 어둠(D): 공격 +4·방어 +3·체력 +6, 관통·수호 무시 부여. 타 속성: 공격 +4 + 😵 광란 — 매 턴 1씩 커지는 지속 피해와 무작위 타격(영웅·아군·적군, 수호 무시).' }
    ]
  });

  /* ============ 📅 v26 신규 스펠 2종: 도르마무(출석 한정) · 3용사 (103 → 105장) ============ */
  /* s_dormammu: 양측(내 필드 + 상대 필드) 전멸. attendanceOnly: true → 팩·조합소·아레나 드래프트·거래소 등장 0%.
     오직 31일 출석 보상 최종일(31일차)에 확정 획득. rarity 'mythic'(초월) 은 이 카드 전용 등급.
     v28 레벨별 스킬 차별화(👑 초월 폭주형): Lv.1 양측 전멸 / Lv.2 내 묘지 크리처 1장 무작위 부활 / Lv.3 내 묘지 크리처 2장 무작위 부활 + 상대 영웅 5 피해.
     wipeAll op 의 reviveOwn · heroDmg 필드는 엔진(engine.js)이 양측 전멸 직후 처리한다. */
  C.push({
    id: 's_dormammu', name: '도르마무', attr: 'D', type: 'spell', rarity: 'mythic', spellCat: '필드마법·저주', castMode: '즉시', attendanceOnly: true,
    lore: '차원의 균열이 활짝 열리며 보라빛과 황금빛 파동이 전장을 삼킨다. 아군도 적군도 가릴 것 없이 모든 크리처가 차원 너머로 사라지고, 오직 두 영웅만이 남는다. — 그러나 그 균열이 다시 열리면, 차원 너머로 삼켜졌던 내 크리처가 광채와 함께 이쪽 세계로 걸어 돌아오고, 찢어진 차원의 여파가 상대 영웅을 강타한다.',
    lv: [
      { cost: 1, target: 'none', eff: [{ op: 'wipeAll' }], text: '내 필드와 상대 필드의 모든 크리처를 일괄 즉사시킵니다. (양측 전멸 · 부활·유언 무시 · 영웅 피해 없음)' },
      { cost: 1, target: 'none', eff: [{ op: 'wipeAll', reviveOwn: 1 }], text: '양측 모든 크리처를 즉사시킵니다(부활·유언 무시). 이후 내 묘지의 크리처 1장을 무작위로 필드에 부활시킵니다.' },
      { cost: 1, target: 'none', eff: [{ op: 'wipeAll', reviveOwn: 2, heroDmg: 5 }], text: '양측 모든 크리처를 즉사시킵니다(부활·유언 무시). 이후 내 묘지의 크리처 2장을 무작위로 필드에 부활시키고 상대 영웅에게 5 피해를 줍니다.' }
    ]
  });
  /* s_three_heroes: 아군 빈 칸(0~4번)에 용사: 궁수 → 전사 → 마법사 3명을 현재 영웅 레벨로 한꺼번에 소환 */
  C.push({
    id: 's_three_heroes', name: '3용사', attr: 'G', type: 'spell', rarity: 'legend', spellCat: '강화', castMode: '즉시',
    lore: '숲의 명궁, 황금의 방패, 별을 읽는 마도사 — 세 영웅이 나란히 서서 전투를 준비한다. 세기의 대열이 한 번에 전장에 울려 퍼진다.',
    lv: [
      { cost: 2, target: 'none', eff: [{ op: 'summonThreeHeroes' }], text: '아군 빈 칸에 용사: 궁수 → 용사: 전사 → 용사: 마법사 3명을 한꺼번에 소환합니다. (현재 영웅 레벨로 소환 · 빈 칸이 부족하면 궁수부터 가능한 만큼)' },
      { cost: 3, target: 'none', eff: [{ op: 'summonThreeHeroes' }], text: '아군 빈 칸에 용사: 궁수 → 용사: 전사 → 용사: 마법사 3명을 한꺼번에 소환합니다. (현재 영웅 레벨로 소환 · 빈 칸이 부족하면 궁수부터 가능한 만큼)' },
      { cost: 4, target: 'none', eff: [{ op: 'summonThreeHeroes' }], text: '아군 빈 칸에 용사: 궁수 → 용사: 전사 → 용사: 마법사 3명을 한꺼번에 소환합니다. (현재 영웅 레벨로 소환 · 빈 칸이 부족하면 궁수부터 가능한 만큼)' }
    ]
  });

  // --- v24 특수 크리처: 3용사(궁수·전사·마법사) + 용사냥꾼 ---
  C.push({
    id: 'c_hero_archer', name: '용사: 궁수', attr: 'N', type: 'creature', rarity: 'rare',
    lore: '바람을 읽는 숲의 명궁. 한 번의 숨에 두 개의 화살이 날아가고, 전투가 길어질수록 손끝이 더 빨라진다.',
    lv: [
      { cost: 1, atk: 1, def: 0, hp: 1, kw: [], doubleStrike: true, turnAtkGrow: 1, text: '2회 공격. 매 턴 시작 시 공격력 +1.' },
      { cost: 2, atk: 2, def: 0, hp: 3, kw: [], doubleStrike: true, turnAtkGrow: 1, text: '2회 공격. 매 턴 시작 시 공격력 +1.' },
      { cost: 3, atk: 4, def: 0, hp: 5, kw: [], doubleStrike: true, turnAtkGrow: 1, text: '2회 공격. 매 턴 시작 시 공격력 +1.' }
    ]
  });
  C.push({
    id: 'c_hero_warrior', name: '용사: 전사', attr: 'G', type: 'creature', rarity: 'rare',
    lore: '성벽처럼 서는 황금의 방패. 시간이 흐를수록 갑옷에 새겨진 룬이 단단해져, 그가 선 자리는 요새가 된다.',
    lv: [
      { cost: 1, atk: 2, def: 1, hp: 2, kw: [], turnDefGrow: 1, text: '매 턴 시작 시 방어력 +1.' },
      { cost: 2, atk: 3, def: 2, hp: 5, kw: [], turnDefGrow: 1, text: '매 턴 시작 시 방어력 +1.' },
      { cost: 3, atk: 5, def: 3, hp: 8, kw: [], turnDefGrow: 1, text: '매 턴 시작 시 방어력 +1.' }
    ]
  });
  C.push({
    id: 'c_hero_mage', name: '용사: 마법사', attr: 'M', type: 'creature', rarity: 'epic',
    lore: '별의 궤적을 읽는 젊은 마도사. 지팡이를 짚을 때마다 하늘에서 작은 유성이 적진에 쏟아진다.',
    lv: [
      { cost: 1, atk: 1, def: 0, hp: 1, kw: [], turnAoeEnemy: 1, text: '매 턴 종료 시 모든 적 크리처에게 1 피해.' },
      { cost: 2, atk: 2, def: 0, hp: 3, kw: [], turnAoeEnemy: 1, text: '매 턴 종료 시 모든 적 크리처에게 1 피해.' },
      { cost: 3, atk: 4, def: 0, hp: 5, kw: [], turnAoeEnemy: 1, text: '매 턴 종료 시 모든 적 크리처에게 1 피해.' }
    ]
  });
  C.push({
    id: 'c_dragon_hunter', name: '용사냥꾼', attr: 'D', type: 'creature', rarity: 'legend',
    lore: '비늘 갑옷에 폭죽처럼 박힌 쇠뇌 탄창. 용의 심장을 노리는 자는 방어 따위 신경 쓰지 않는다.',
    lv: [
      { cost: 3, atk: 2, def: 1, hp: 3, kw: [], ignoreDef: true, multiHit: [3, 4, 5], text: '방어 무시. 3회 연사 공격.' },
      { cost: 4, atk: 3, def: 1, hp: 4, kw: [], ignoreDef: true, multiHit: [3, 4, 5], text: '방어 무시. 4회 연사 공격.' },
      { cost: 5, atk: 4, def: 2, hp: 5, kw: [], ignoreDef: true, multiHit: [3, 4, 5], text: '방어 무시. 5회 연사 공격.' }
    ]
  });

  // ============ 🃏 v37 시너지 확장팩 신규 30종 (105 → 135장) ============
  // 5속성 × 6장(크리처 4 + 주문 2) · COST_MAP 압축을 거치지 않도록 그 아래에 정의
  // 희귀도: common 10 · rare 10 · epic 5 · legend 5 (attendanceOnly/bossOnly 없음 · 일반 팩·조합소·아레나·AI 덱 등장)
  // --- 골드(G): 병력 전개 & 자원 폭발 ---
  C.push({
    id: 'g_recruiter', name: '황금 징집관', attr: 'G', type: 'creature', rarity: 'common',
    lore: '황금빛 깃털 모자만큼이나 말솜씨가 좋다. 그가 붓을 놀리면 촌부도 기사가 되어 대열에 선다.',
    evolveOnHeroLevel: 2, evolveTo: 'g_captain',
    lv: [
      { cost: 1, atk: 1, def: 0, hp: 2, kw: [], turnRes: { attr: 'G', v: 1 }, text: '매 내 턴 시작 시 골드 +1.' },
      { cost: 2, atk: 2, def: 0, hp: 3, kw: [], entry: [{ op: 'addRes', attr: 'G', v: 1 }], turnRes: { attr: 'G', v: 1 }, text: '등장: 골드 +1. 매 내 턴 시작 시 골드 +1.' },
      { cost: 3, atk: 3, def: 0, hp: 5, kw: [], entry: [{ op: 'addRes', attr: 'G', v: 1 }], turnRes: { attr: 'G', v: 2 }, text: '등장: 골드 +1. 매 내 턴 시작 시 골드 +2.' }
    ]
  });
  C.push({
    id: 'g_supply_wagon', name: '보급 마차', attr: 'G', type: 'creature', rarity: 'common',
    lore: '전선까지 마른 빵과 금화, 그리고 한 줌의 희망을 실어 나른다. 수레가 멈추는 곳이 곧 보급선의 끝이다.',
    lv: [
      { cost: 1, atk: 0, def: 0, hp: 3, kw: ['guard'], death: [{ op: 'addRes', attr: 'G', v: 2 }, { op: 'healHero', v: 2 }], text: '수호. 유언: 골드 +2, 내 영웅 2 회복.' },
      { cost: 2, atk: 1, def: 0, hp: 4, kw: ['guard'], death: [{ op: 'addRes', attr: 'G', v: 2 }, { op: 'healHero', v: 3 }], text: '수호. 유언: 골드 +2, 내 영웅 3 회복.' },
      { cost: 3, atk: 1, def: 1, hp: 6, kw: ['guard'], death: [{ op: 'addRes', attr: 'G', v: 3 }, { op: 'healHero', v: 4 }], text: '수호. 유언: 골드 +3, 내 영웅 4 회복.' }
    ]
  });
  C.push({
    id: 'g_merc_captain', name: '황금 용병 대장', attr: 'G', type: 'creature', rarity: 'rare',
    lore: '“돈이 아니라 명예를 산다면 얼마를 내겠나?” — 황금 깃발을 든 노병의 외침에 용병들이 일제히 검을 든다.',
    lv: [
      { cost: 3, atk: 2, def: 0, hp: 4, kw: [], entry: [{ op: 'addRes', attr: 'G', v: 1 }, { op: 'buffAllAlly', atk: 1, hp: 0 }], attackBuff: { atk: 1 }, text: '등장: 골드 +1, 내 크리처 모두 공격력 +1. 공격할 때마다 다른 아군 크리처 공격력 +1.' },
      { cost: 4, atk: 3, def: 1, hp: 5, kw: [], entry: [{ op: 'addRes', attr: 'G', v: 1 }, { op: 'buffAllAlly', atk: 1, hp: 1 }], attackBuff: { atk: 1 }, text: '등장: 골드 +1, 내 크리처 모두 +1/+1. 공격할 때마다 다른 아군 크리처 공격력 +1.' },
      { cost: 6, atk: 5, def: 1, hp: 8, kw: [], entry: [{ op: 'addRes', attr: 'G', v: 2 }, { op: 'buffAllAlly', atk: 2, hp: 1 }], attackBuff: { atk: 2 }, text: '등장: 골드 +2, 내 크리처 모두 +2/+1. 공격할 때마다 다른 아군 크리처 공격력 +2.' }
    ]
  });
  C.push({
    id: 'g_relic_guardian', name: '유물 수호자', attr: 'G', type: 'creature', rarity: 'epic',
    lore: '수백 년 동안 금고를 지켜온 무명의 기사. 유물의 룬이 그의 방패와 함께 빛난다.',
    lv: [
      { cost: 3, atk: 1, def: 1, hp: 6, kw: ['guard', 'mres:1'], entry: [{ op: 'buffAllAlly', atk: 0, hp: 0, def: 1 }], text: '수호, 마법 내성 1. 등장: 내 크리처 모두 방어력 +1.' },
      { cost: 5, atk: 2, def: 2, hp: 9, kw: ['guard', 'mres:2'], entry: [{ op: 'buffAllAlly', atk: 0, hp: 1, def: 1 }], text: '수호, 마법 내성 2. 등장: 내 크리처 모두 방어력 +1, 체력 +1.' },
      { cost: 7, atk: 4, def: 3, hp: 12, kw: ['guard', 'mres:2', 'reborn:4'], entry: [{ op: 'buffAllAlly', atk: 0, hp: 1, def: 2 }], text: '수호, 마법 내성 2, 부활 4. 등장: 내 크리처 모두 방어력 +2, 체력 +1.' }
    ]
  });
  C.push({
    id: 'g_muster', name: '총동원령', attr: 'G', type: 'spell', rarity: 'legend',
    lore: '종탑의 종이 세 번 울리면, 마을의 모든 창과 방패가 광장으로 모여든다.',
    lv: [
      { cost: 3, target: 'none', eff: [{ op: 'summonToken', token: 'tok_guard', count: 2 }, { op: 'buffAllAlly', atk: 1, hp: 0 }], text: '빈 칸에 1/2 경비병 2명을 소환하고 내 크리처 모두 공격력 +1.' },
      { cost: 4, target: 'none', eff: [{ op: 'summonToken', token: 'tok_guard2', count: 2 }, { op: 'buffAllAlly', atk: 1, hp: 1 }], text: '빈 칸에 2/2 경비병 2명을 소환하고 내 크리처 모두 +1/+1.' },
      { cost: 6, target: 'none', eff: [{ op: 'summonToken', token: 'tok_guard3', count: 3 }, { op: 'buffAllAlly', atk: 2, hp: 0 }], text: '빈 칸에 3/3 경비병 3명을 소환하고 내 크리처 모두 공격력 +2.' }
    ]
  });
  C.push({
    id: 'g_gold_invest', name: '황금 투자', attr: 'G', type: 'spell', rarity: 'rare',
    lore: '오늘의 금화 한 닢이 내일의 황금 부대를 만든다. 장부 위에 빛나는 마법 서명이 찍힌다.',
    lv: [
      { cost: 1, target: 'none', eff: [{ op: 'addRes', attr: 'G', v: 1 }, { op: 'nextTurnRes', attr: 'G', v: 2 }, { op: 'healHero', v: 2 }], text: '골드 +1. 내 다음 턴 시작 시 골드 +2. 내 영웅 2 회복.' },
      { cost: 2, target: 'none', eff: [{ op: 'addRes', attr: 'G', v: 2 }, { op: 'nextTurnRes', attr: 'G', v: 3 }, { op: 'healHero', v: 3 }], text: '골드 +2. 내 다음 턴 시작 시 골드 +3. 내 영웅 3 회복.' },
      { cost: 3, target: 'none', eff: [{ op: 'addRes', attr: 'G', v: 3 }, { op: 'nextTurnRes', attr: 'G', v: 4 }, { op: 'healHero', v: 4 }], text: '골드 +3. 내 다음 턴 시작 시 골드 +4. 내 영웅 4 회복.' }
    ]
  });

  // --- 마나(M): 주문 연쇄 & 마나 폭주 ---
  C.push({
    id: 'm_mana_amp', name: '마력 증폭기', attr: 'M', type: 'creature', rarity: 'common',
    lore: '보이지 않는 마력의 흐름을 증폭시켜 결정에 모아 둔다. 한 방울이면 불꽃 하나, 세 방울이면 폭풍 하나.',
    evolveOnHeroLevel: 2, evolveTo: 'm_spellscribe',
    lv: [
      { cost: 1, atk: 0, def: 0, hp: 2, kw: [], turnRes: { attr: 'M', v: 1 }, text: '매 내 턴 시작 시 마나 +1.' },
      { cost: 2, atk: 0, def: 0, hp: 4, kw: [], entry: [{ op: 'addRes', attr: 'M', v: 1 }], turnRes: { attr: 'M', v: 1 }, text: '등장: 마나 +1. 매 내 턴 시작 시 마나 +1.' },
      { cost: 3, atk: 1, def: 0, hp: 6, kw: [], entry: [{ op: 'addRes', attr: 'M', v: 1 }], turnRes: { attr: 'M', v: 2 }, text: '등장: 마나 +1. 매 내 턴 시작 시 마나 +2.' }
    ]
  });
  C.push({
    id: 'm_arcane_warden', name: '비전 수호령', attr: 'M', type: 'creature', rarity: 'common',
    lore: '고대 서고의 주인이 남긴 수호 마법이 형체를 얻었다. 주문을 되받아치는 푸른 방패.',
    evolveOnHeroLevel: 2, evolveTo: 'm_storm_tuner',
    lv: [
      { cost: 2, atk: 1, def: 1, hp: 3, kw: ['guard', 'mres:2'], spellReflect: 1, text: '수호, 마법 내성 2. 주문 피해를 받으면 상대 영웅에게 1 피해.' },
      { cost: 3, atk: 2, def: 1, hp: 4, kw: ['guard', 'mres:2'], spellReflect: 1, text: '수호, 마법 내성 2. 주문 피해를 받으면 상대 영웅에게 1 피해.' },
      { cost: 4, atk: 2, def: 2, hp: 6, kw: ['guard', 'mres:3'], spellReflect: 2, text: '수호, 마법 내성 3. 주문 피해를 받으면 상대 영웅에게 2 피해.' }
    ]
  });
  C.push({
    id: 'm_spellscribe', name: '주문학자', attr: 'M', type: 'creature', rarity: 'rare',
    lore: '주문을 외우는 자는 마법을 쓰고, 주문을 기록하는 자는 마법을 낳는다. 그녀의 펜 끝에서 룬이 피어난다.',
    lv: [
      { cost: 2, atk: 1, def: 0, hp: 3, kw: [], spellTrigger: { res: 1 }, text: '내가 주문을 시전할 때마다 마나 +1.' },
      { cost: 3, atk: 2, def: 0, hp: 4, kw: [], spellTrigger: { res: 1, dmgRandom: 1 }, text: '내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 1 피해.' },
      { cost: 4, atk: 3, def: 0, hp: 5, kw: [], spellTrigger: { res: 1, dmgRandom: 2 }, text: '내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 2 피해.' }
    ]
  });
  C.push({
    id: 'm_storm_tuner', name: '번개 조율사', attr: 'M', type: 'creature', rarity: 'epic',
    lore: '번개의 음을 조율하면 벼락이 악보를 따라 흐른다. 그가 지휘봉을 들면 하늘이 답한다.',
    lv: [
      { cost: 2, atk: 1, def: 0, hp: 2, kw: [], entry: [{ op: 'dmgRandomEnemy', v: 2, n: 1 }], text: '등장: 무작위 적 크리처 1명에게 2 피해.' },
      { cost: 3, atk: 2, def: 0, hp: 4, kw: [], entry: [{ op: 'dmgRandomEnemy', v: 2, n: 1 }], turnRandomEnemy: 1, text: '등장: 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 무작위 적 크리처 1명에게 1 피해.' },
      { cost: 5, atk: 3, def: 1, hp: 6, kw: [], entry: [{ op: 'dmgRandomEnemy', v: 3, n: 2 }], turnRandomEnemy: 1, text: '등장: 무작위 적 크리처 2명에게 각각 3 피해. 매 내 턴 시작 시 무작위 적 크리처 1명에게 1 피해.' }
    ]
  });
  C.push({
    id: 'm_mana_surge', name: '마력 폭주', attr: 'M', type: 'spell', rarity: 'legend',
    lore: '봉인된 마나의 댐이 터진다. 파란 불꽃이 아레나를 휩쓸고, 마법사의 눈동자가 환하게 타오른다.',
    lv: [
      { cost: 1, target: 'none', eff: [{ op: 'addRes', attr: 'M', v: 2 }, { op: 'dmgAllEnemy', v: 1 }], text: '마나 +2. 모든 적 크리처에게 1 피해.' },
      { cost: 2, target: 'none', eff: [{ op: 'addRes', attr: 'M', v: 3 }, { op: 'dmgAllEnemy', v: 1 }], text: '마나 +3. 모든 적 크리처에게 1 피해.' },
      { cost: 3, target: 'none', eff: [{ op: 'addRes', attr: 'M', v: 5 }, { op: 'dmgAllEnemy', v: 2 }], text: '마나 +5. 모든 적 크리처에게 2 피해.' }
    ]
  });
  C.push({
    id: 'm_spell_echo', name: '주문 메아리', attr: 'M', type: 'spell', rarity: 'rare',
    lore: '한 번 날아간 주문은 공허에 부딪혀 메아리가 된다. 가장 가까운 적부터 차례로 울린다.',
    lv: [
      { cost: 2, target: 'enemyCreature', eff: [{ op: 'chain', v: 3, v2: 1 }], text: '지정 적 크리처에게 3 피해, 양옆 인접한 적 크리처에게 1 피해. (마법)' },
      { cost: 3, target: 'enemyCreature', eff: [{ op: 'chain', v: 5, v2: 2 }], text: '지정 적 크리처에게 5 피해, 양옆 인접한 적 크리처에게 2 피해. (마법)' },
      { cost: 5, target: 'enemyCreature', eff: [{ op: 'chain', v: 7, v2: 3 }], text: '지정 적 크리처에게 7 피해, 양옆 인접한 적 크리처에게 3 피해. (마법)' }
    ]
  });

  // --- 빛(L): 치유·방어 & 부활 연대 ---
  C.push({
    id: 'l_healing_nun', name: '치유의 수녀', attr: 'L', type: 'creature', rarity: 'common',
    lore: '상처 입은 자를 보면 기도가 먼저 흘러나온다. 그녀의 손끝에서 따뜻한 빛이 쏟아진다.',
    evolveOnHeroLevel: 2, evolveTo: 'l_priest_light',
    lv: [
      { cost: 2, atk: 1, def: 0, hp: 2, kw: [], entry: [{ op: 'healAllAllyCreatures', v: 2 }], text: '등장: 내 크리처 모두 2 회복.' },
      { cost: 3, atk: 1, def: 0, hp: 4, kw: [], entry: [{ op: 'healAllAllyCreatures', v: 3 }, { op: 'healHero', v: 1 }], text: '등장: 내 크리처 모두 3 회복, 내 영웅 1 회복.' },
      { cost: 4, atk: 2, def: 0, hp: 5, kw: [], entry: [{ op: 'healAllAllyCreatures', v: 4 }, { op: 'healHero', v: 2 }], text: '등장: 내 크리처 모두 4 회복, 내 영웅 2 회복.' }
    ]
  });
  C.push({
    id: 'l_celestial_shield', name: '천상의 방패병', attr: 'L', type: 'creature', rarity: 'common',
    lore: '“이 방패 뒤에 서라.” 하늘의 문장이 새겨진 방패가 모든 공격을 받아낸다.',
    lv: [
      { cost: 2, atk: 0, def: 2, hp: 4, kw: ['guard'], text: '수호. 높은 방어력으로 인접 레인을 지킵니다.' },
      { cost: 3, atk: 1, def: 3, hp: 6, kw: ['guard', 'mres:1'], text: '수호, 마법 내성 1.' },
      { cost: 4, atk: 2, def: 4, hp: 8, kw: ['guard', 'mres:1'], text: '수호, 마법 내성 1.' }
    ]
  });
  C.push({
    id: 'l_sanctum_sentinel', name: '성역의 파수꾼', attr: 'L', type: 'creature', rarity: 'rare',
    lore: '성역의 등불은 꺼지지 않는다. 그가 서 있는 한 상처는 아물고, 어둠은 문 앞에서 멈춘다.',
    lv: [
      { cost: 2, atk: 1, def: 1, hp: 3, kw: ['guard'], turnHealHero: 1, text: '수호. 매 내 턴 시작 시 내 영웅 1 회복.' },
      { cost: 3, atk: 2, def: 1, hp: 5, kw: ['guard'], turnHealHero: 2, text: '수호. 매 내 턴 시작 시 내 영웅 2 회복.' },
      { cost: 5, atk: 3, def: 2, hp: 7, kw: ['guard', 'mres:1'], turnHealHero: 2, text: '수호, 마법 내성 1. 매 내 턴 시작 시 내 영웅 2 회복.' }
    ]
  });
  C.push({
    id: 'l_light_rider', name: '빛의 기수', attr: 'L', type: 'creature', rarity: 'epic',
    lore: '빛의 군마가 대지를 박차면 황금빛 궤적이 남는다. 뒤따르는 이들에게는 그것이 길이 된다.',
    lv: [
      { cost: 3, atk: 2, def: 0, hp: 4, kw: [], entry: [{ op: 'healAllAllyCreatures', v: 1 }], healBuff: { atk: 1, hp: 1 }, text: '등장: 내 크리처 모두 1 회복. 치유(회복)될 때마다 공격력 +1, 체력 +1.' },
      { cost: 4, atk: 3, def: 0, hp: 5, kw: [], entry: [{ op: 'healAllAllyCreatures', v: 2 }], healBuff: { atk: 1, hp: 1 }, text: '등장: 내 크리처 모두 2 회복. 치유(회복)될 때마다 공격력 +1, 체력 +1.' },
      { cost: 6, atk: 4, def: 1, hp: 7, kw: [], entry: [{ op: 'healAllAllyCreatures', v: 2 }], healBuff: { atk: 2, hp: 2 }, text: '등장: 내 크리처 모두 2 회복. 치유(회복)될 때마다 공격력 +2, 체력 +2.' }
    ]
  });
  C.push({
    id: 'l_light_reflect', name: '빛의 반사', attr: 'L', type: 'spell', rarity: 'rare',
    lore: '빛은 나아가기만 하지 않는다. 되받아치는 빛 앞에서 어둠의 창은 산산이 부서진다.',
    lv: [
      { cost: 2, target: 'enemyCreature', eff: [{ op: 'dmgChosen', v: 2 }, { op: 'buffAllAlly', atk: 1, hp: 0, def: 1 }], text: '지정 적 크리처에게 2 피해. 내 크리처 모두 공격력 +1, 방어력 +1.' },
      { cost: 3, target: 'enemyCreature', eff: [{ op: 'dmgChosen', v: 4 }, { op: 'buffAllAlly', atk: 1, hp: 1, def: 1 }], text: '지정 적 크리처에게 4 피해. 내 크리처 모두 +1/+1, 방어력 +1.' },
      { cost: 5, target: 'enemyCreature', eff: [{ op: 'dmgChosen', v: 6 }, { op: 'buffAllAlly', atk: 2, hp: 1, def: 2 }], text: '지정 적 크리처에게 6 피해. 내 크리처 모두 +2/+1, 방어력 +2.' }
    ]
  });
  C.push({
    id: 'l_blessed_hymn', name: '축복의 성가', attr: 'L', type: 'spell', rarity: 'legend',
    lore: '성가가 울려 퍼질 때마다 성전의 금빛 장미가 하나씩 피어난다. 지친 병사들이 다시 일어선다.',
    lv: [
      { cost: 3, target: 'none', eff: [{ op: 'buffAllAlly', atk: 1, hp: 2 }, { op: 'healAllAllyCreatures', v: 2 }, { op: 'healHero', v: 3 }], text: '내 크리처 모두 +1/+2 및 2 회복. 내 영웅 3 회복.' },
      { cost: 4, target: 'none', eff: [{ op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healAllAllyCreatures', v: 2 }, { op: 'healHero', v: 4 }], text: '내 크리처 모두 +2/+2 및 2 회복. 내 영웅 4 회복.' },
      { cost: 6, target: 'none', eff: [{ op: 'buffAllAlly', atk: 2, hp: 3 }, { op: 'healAllAllyCreatures', v: 3 }, { op: 'healHero', v: 6 }], text: '내 크리처 모두 +2/+3 및 3 회복. 내 영웅 6 회복.' }
    ]
  });

  // --- 어둠(D): 묘지 활용 & 희생 콤보 ---
  C.push({
    id: 'd_wraith_summoner', name: '망령 소환사', attr: 'D', type: 'creature', rarity: 'common',
    lore: '무덤의 이름을 하나씩 부르면, 흙먼지 속에서 푸른 불꽃을 단 망령들이 대답한다.',
    lv: [
      { cost: 1, atk: 0, def: 0, hp: 2, kw: [], death: [{ op: 'summonToken', token: 'tok_skeleton', count: 1 }], text: '유언: 1/1 해골 소환.' },
      { cost: 2, atk: 1, def: 0, hp: 3, kw: [], death: [{ op: 'summonToken', token: 'tok_skeleton2', count: 1 }], text: '유언: 2/2 해골 소환.' },
      { cost: 3, atk: 2, def: 0, hp: 4, kw: [], death: [{ op: 'summonToken', token: 'tok_wraith', count: 1 }], text: '유언: 3/2 망령 소환.' }
    ]
  });
  C.push({
    id: 'd_grave_warden', name: '묘지 파수꾼', attr: 'D', type: 'creature', rarity: 'common',
    lore: '묘지의 촛불을 지키는 자. 그가 지나간 자리에는 안식을 잃은 망자들의 힘이 깔려 있다.',
    lv: [
      { cost: 2, atk: 1, def: 0, hp: 3, kw: [], atkPerGrave: { per: 1, cap: 4 }, death: [{ op: 'addRes', attr: 'D', v: 1 }], text: '매 내 턴 시작 시 묘지의 크리처 1장당 공격력 +1 (최대 +4). 유언: 어둠 +1.' },
      { cost: 3, atk: 2, def: 0, hp: 4, kw: [], atkPerGrave: { per: 1, cap: 5 }, death: [{ op: 'addRes', attr: 'D', v: 1 }], text: '매 내 턴 시작 시 묘지의 크리처 1장당 공격력 +1 (최대 +5). 유언: 어둠 +1.' },
      { cost: 4, atk: 2, def: 1, hp: 5, kw: [], atkPerGrave: { per: 2, cap: 6 }, death: [{ op: 'addRes', attr: 'D', v: 2 }], text: '매 내 턴 시작 시 묘지의 크리처 1장당 공격력 +2 (최대 +12). 유언: 어둠 +2.' }
    ]
  });
  C.push({
    id: 'd_cursed_knight', name: '저주받은 기사', attr: 'D', type: 'creature', rarity: 'rare',
    lore: '그의 검은 산 자의 피를 빨아들이고, 검은 다시 그를 저주로 묶어 둔다. 끝나지 않는 계약이다.',
    lv: [
      { cost: 3, atk: 3, def: 0, hp: 4, kw: ['pierce', 'vamp'], text: '관통, 흡혈.' },
      { cost: 4, atk: 4, def: 1, hp: 5, kw: ['pierce', 'vamp'], text: '관통, 흡혈.' },
      { cost: 6, atk: 5, def: 2, hp: 7, kw: ['pierce', 'vamp', 'ignoreGuard'], text: '관통, 흡혈, 수호 무시.' }
    ]
  });
  C.push({
    id: 'd_soul_harvester', name: '영혼 수확자', attr: 'D', type: 'creature', rarity: 'epic',
    lore: '쓰러진 자의 영혼은 사라지지 않는다. 낫끝에 매달려 수확자의 옷자락으로 빨려 들어갈 뿐.',
    lv: [
      { cost: 3, atk: 2, def: 1, hp: 4, kw: [], onEnemyDeath: { res: 1, heroDmg: 1 }, text: '적 크리처가 죽을 때마다 어둠 +1, 상대 영웅에게 1 피해.' },
      { cost: 4, atk: 3, def: 1, hp: 5, kw: [], onEnemyDeath: { res: 1, heroDmg: 1 }, text: '적 크리처가 죽을 때마다 어둠 +1, 상대 영웅에게 1 피해.' },
      { cost: 5, atk: 4, def: 2, hp: 6, kw: [], onEnemyDeath: { res: 1, heroDmg: 2 }, text: '적 크리처가 죽을 때마다 어둠 +1, 상대 영웅에게 2 피해.' }
    ]
  });
  C.push({
    id: 'd_soul_offering', name: '영혼 제물', attr: 'D', type: 'spell', rarity: 'rare',
    lore: '한 줌의 영혼을 제단에 바치면, 어둠은 그 대가로 가장 큰 위협을 삼켜 버린다.',
    lv: [
      { cost: 2, target: 'allyCreature', eff: [{ op: 'destroyChosenAlly' }, { op: 'destroyStrongestEnemy' }, { op: 'addRes', attr: 'D', v: 2 }], text: '아군 크리처 1명을 희생시켜 적 크리처 중 가장 강한 1명을 즉사시키고 어둠 +2.' },
      { cost: 3, target: 'allyCreature', eff: [{ op: 'destroyChosenAlly' }, { op: 'destroyStrongestEnemy' }, { op: 'destroyWeakRandomEnemy', maxAtk: 3 }, { op: 'addRes', attr: 'D', v: 2 }], text: '아군 크리처 1명을 희생시켜 적 크리처 중 가장 강한 1명과 공격력 3 이하 적 1명을 즉사시키고 어둠 +2.' },
      { cost: 4, target: 'allyCreature', eff: [{ op: 'destroyChosenAlly' }, { op: 'destroyStrongestEnemy' }, { op: 'destroyWeakRandomEnemy', maxAtk: 4 }, { op: 'addRes', attr: 'D', v: 3 }], text: '아군 크리처 1명을 희생시켜 적 크리처 중 가장 강한 1명과 공격력 4 이하 적 1명을 즉사시키고 어둠 +3.' }
    ]
  });
  C.push({
    id: 'd_shadow_burst', name: '그림자 폭발', attr: 'D', type: 'spell', rarity: 'legend',
    lore: '죽은 자들의 그림자가 땅속에서 부풀어 오르다, 한순간에 핏빛 보랏빛 파동이 되어 터져 나온다.',
    lv: [
      { cost: 2, target: 'none', eff: [{ op: 'shadowBurst', v: 1, per: 1, max: 2 }], text: '모든 적 크리처에게 1 피해. 내 묘지의 크리처 1장당 피해 +1 (최대 +2).' },
      { cost: 3, target: 'none', eff: [{ op: 'shadowBurst', v: 2, per: 1, max: 3 }], text: '모든 적 크리처에게 2 피해. 내 묘지의 크리처 1장당 피해 +1 (최대 +3).' },
      { cost: 5, target: 'none', eff: [{ op: 'shadowBurst', v: 2, per: 1, max: 5 }], text: '모든 적 크리처에게 2 피해. 내 묘지의 크리처 1장당 피해 +1 (최대 +5).' }
    ]
  });

  // --- 자연(N): 성장·소환 & 가시 반격 ---
  C.push({
    id: 'n_thorn_hunter', name: '독가시 사냥꾼', attr: 'N', type: 'creature', rarity: 'common',
    lore: '숲의 가시는 그녀가 당겨 주는 대로 독을 품는다. 한 번 맞으면 그 독은 끝까지 따라붙는다.',
    lv: [
      { cost: 2, atk: 2, def: 0, hp: 2, kw: [], poisonStrike: 2, text: '공격한 적 크리처에게 독 2 부여.' },
      { cost: 3, atk: 2, def: 0, hp: 4, kw: [], poisonStrike: 2, poisonThorns: 1, text: '공격한 적 크리처에게 독 2 부여. 피격 시 공격자에게 독 1 부여.' },
      { cost: 4, atk: 3, def: 0, hp: 5, kw: [], poisonStrike: 3, poisonThorns: 2, text: '공격한 적 크리처에게 독 3 부여. 피격 시 공격자에게 독 2 부여.' }
    ]
  });
  C.push({
    id: 'n_forest_tuner', name: '숲의 조율사', attr: 'N', type: 'creature', rarity: 'common',
    lore: '나무와 바람의 소리를 듣고 이끄는 자. 그녀의 노랫소리에 숲 전체가 숨을 고른다.',
    evolveOnHeroLevel: 2, evolveTo: 'n_elder_spirit',
    lv: [
      { cost: 2, atk: 1, def: 0, hp: 2, kw: [], entry: [{ op: 'addRes', attr: 'N', v: 1 }, { op: 'healAllAllyCreatures', v: 1 }], text: '등장: 자연 +1, 내 크리처 모두 1 회복.' },
      { cost: 3, atk: 1, def: 0, hp: 4, kw: [], entry: [{ op: 'addRes', attr: 'N', v: 1 }, { op: 'healAllAllyCreatures', v: 2 }, { op: 'healHero', v: 1 }], text: '등장: 자연 +1, 내 크리처 모두 2 회복, 내 영웅 1 회복.' },
      { cost: 4, atk: 2, def: 1, hp: 5, kw: [], entry: [{ op: 'addRes', attr: 'N', v: 2 }, { op: 'healAllAllyCreatures', v: 3 }, { op: 'healHero', v: 2 }], text: '등장: 자연 +2, 내 크리처 모두 3 회복, 내 영웅 2 회복.' }
    ]
  });
  C.push({
    id: 'n_lifespring_warden', name: '생명수 파수꾼', attr: 'N', type: 'creature', rarity: 'rare',
    lore: '샘물의 원기가 깃든 갑옷. 그녀가 버틴 자리에서 생명이 다시 솟아난다.',
    lv: [
      { cost: 2, atk: 1, def: 1, hp: 3, kw: ['guard'], thorns: 1, death: [{ op: 'healHero', v: 2 }], text: '수호. 피격 시 공격자에게 1 피해. 유언: 내 영웅 2 회복.' },
      { cost: 3, atk: 2, def: 1, hp: 5, kw: ['guard'], thorns: 2, death: [{ op: 'healHero', v: 3 }], text: '수호. 피격 시 공격자에게 2 피해. 유언: 내 영웅 3 회복.' },
      { cost: 4, atk: 2, def: 2, hp: 7, kw: ['guard'], thorns: 2, death: [{ op: 'healHero', v: 3 }, { op: 'healAllAllyCreatures', v: 2 }], text: '수호. 피격 시 공격자에게 2 피해. 유언: 내 영웅 3 회복, 내 크리처 모두 2 회복.' }
    ]
  });
  C.push({
    id: 'n_elder_spirit', name: '고목 정령', attr: 'N', type: 'creature', rarity: 'epic',
    lore: '천 년을 산 고목의 혼. 뿌리는 깊어지고 가지는 하늘을 덮으며, 매 계절마다 더욱 거대해진다.',
    lv: [
      { cost: 3, atk: 1, def: 0, hp: 7, kw: [], turnAtkGrow: 1, turnHpGrow: 1, text: '매 내 턴 시작 시 공격력 +1, 최대 체력·현재 체력 +1.' },
      { cost: 4, atk: 2, def: 0, hp: 9, kw: [], turnAtkGrow: 1, turnHpGrow: 1, text: '매 내 턴 시작 시 공격력 +1, 최대 체력·현재 체력 +1.' },
      { cost: 6, atk: 3, def: 1, hp: 12, kw: [], turnAtkGrow: 2, turnHpGrow: 1, text: '매 내 턴 시작 시 공격력 +2, 최대 체력·현재 체력 +1.' }
    ]
  });
  C.push({
    id: 'n_vine_bind', name: '덩굴 속박', attr: 'N', type: 'spell', rarity: 'rare',
    lore: '숲이 내민 덩굴은 사슬보다 단단하고 독보다 끈질기다. 다시는 팔을 휘두르지 못하리라.',
    lv: [
      { cost: 1, target: 'enemyCreature', eff: [{ op: 'debuffChosenEnemy', atk: -2 }, { op: 'poisonChosenEnemy', v: 1 }], text: '지정 적 크리처의 공격력 -2, 독 1 부여.' },
      { cost: 2, target: 'enemyCreature', eff: [{ op: 'debuffChosenEnemy', atk: -3 }, { op: 'poisonChosenEnemy', v: 2 }], text: '지정 적 크리처의 공격력 -3, 독 2 부여.' },
      { cost: 3, target: 'enemyCreature', eff: [{ op: 'debuffChosenEnemy', atk: -4 }, { op: 'poisonChosenEnemy', v: 3 }], text: '지정 적 크리처의 공격력 -4, 독 3 부여.' }
    ]
  });
  C.push({
    id: 'n_wild_roar', name: '야생의 포효', attr: 'N', type: 'spell', rarity: 'legend',
    lore: '숲의 왕의 포효가 메아리치면 모두의 피가 끓어오른다. 짐승도 사람도, 함께 미친 듯 달려 나간다.',
    lv: [
      { cost: 2, target: 'none', eff: [{ op: 'buffAllAlly', atk: 1, hp: 2 }], text: '내 크리처 모두 +1/+2.' },
      { cost: 3, target: 'none', eff: [{ op: 'buffAllAlly', atk: 2, hp: 2 }], text: '내 크리처 모두 +2/+2.' },
      { cost: 5, target: 'none', eff: [{ op: 'buffAllAlly', atk: 2, hp: 3 }, { op: 'grantKeywordAllAlly', kw: 'rush' }], text: '내 크리처 모두 +2/+3 및 속공 부여.' }
    ]
  });

  // ============ 🃏 v38 원작 마비노기 듀얼 1차 25종 (135 → 160장) ============
  // 원작 「마비노기 듀얼」 실제 카드 100장 설계(v38_original_100.json) 중 1차 배치 — 속성당 5장 (G5·M5·L5·D5·N5)
  // 희귀도: common 1 · rare 6 · epic 7 · legend 11 · 배치 id 목록은 work/v38_batch1_ids.json (나머지 75장은 v39~v41)
  // 신규 엔진 훅: destroyChosenEnemy · destroyAllEnemy · sacrificeOtherAllies · dmgChosen.ignoreDef
  // --- 골드(G) — 폭탄 고블린 · 불사조 · 레드드래곤 · 이프리트 ---
  C.push({
    id: 'g_goblin_bomber', name: '고블린 폭탄병', attr: 'G', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: '안전핀을 뽑아 들고 웃는 얼굴로 달려든다. 저 녀석이 오면 우선 엎드려야 한다.',
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "kw": [], "death": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "유언: 무작위 적 크리처 1명에게 2 피해.", "def": 0},
      {"cost": 3, "atk": 4, "hp": 4, "kw": [], "death": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "유언: 무작위 적 크리처 1명에게 3 피해.", "def": 0},
      {"cost": 4, "atk": 5, "hp": 5, "kw": [], "death": [{"op": "dmgRandomEnemy", "v": 4, "n": 1}], "text": "유언: 무작위 적 크리처 1명에게 4 피해.", "def": 0}
    ]
  });
  C.push({
    id: 'g_goblin_ten', name: '고블린 십인장', attr: 'G', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: '열 손가락에 십인장을 끼운 고블린 우두머리. 휘파람 한 번에 졸개들이 쏟아진다.',
    lv: [
      {"cost": 3, "atk": 3, "hp": 3, "kw": [], "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 1}], "text": "등장: 빈 칸에 1/1 고블린 1명 소환.", "def": 0},
      {"cost": 4, "atk": 4, "hp": 4, "kw": [], "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 2}], "text": "등장: 빈 칸에 1/1 고블린 2명 소환.", "def": 0},
      {"cost": 5, "atk": 5, "hp": 5, "kw": [], "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 3}], "text": "등장: 빈 칸에 1/1 고블린 3명 소환.", "def": 0}
    ]
  });
  C.push({
    id: 'g_phoenix', name: '불사조', attr: 'G', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: '불길 속에서 울음소리가 번져 나오면, 잿더미가 다시 날갯짓을 시작한다.',
    lv: [
      {"cost": 4, "atk": 3, "hp": 3, "kw": ["reborn:2"], "death": [{"op": "dmgAllEnemy", "v": 1}], "text": "부활 2. 유언: 모든 적 크리처에게 1 피해.", "def": 0},
      {"cost": 5, "atk": 4, "hp": 4, "kw": ["reborn:3"], "death": [{"op": "dmgAllEnemy", "v": 2}], "text": "부활 3. 유언: 모든 적 크리처에게 2 피해.", "def": 0},
      {"cost": 6, "atk": 5, "hp": 5, "kw": ["reborn:4"], "death": [{"op": "dmgAllEnemy", "v": 3}], "text": "부활 4. 유언: 모든 적 크리처에게 3 피해.", "def": 0}
    ]
  });
  C.push({
    id: 'g_red_dragon', name: '레드드래곤', attr: 'G', type: 'creature', rarity: 'epic', pack: 'G1',
    lore: '하늘을 붉게 물들이는 날개. 숨을 들이쉴 때마다 대지가 타들어 간다.',
    lv: [
      {"cost": 5, "atk": 5, "hp": 6, "kw": [], "turnAoeEnemy": 1, "text": "매 내 턴 종료 시 모든 적 크리처에게 1 피해.", "def": 0},
      {"cost": 6, "atk": 7, "hp": 8, "kw": [], "turnAoeEnemy": 2, "text": "매 내 턴 종료 시 모든 적 크리처에게 2 피해.", "def": 0},
      {"cost": 8, "atk": 9, "hp": 11, "kw": [], "turnAoeEnemy": 3, "text": "매 내 턴 종료 시 모든 적 크리처에게 3 피해.", "def": 0}
    ]
  });
  C.push({
    id: 'g_ifrit_paiora', name: '이프리트:파이오라', attr: 'G', type: 'creature', rarity: 'legend', pack: 'G2',
    lore: '불의 왕좌에 앉은 이프리트. 그녀가 눈을 뜨면 아레나 전체가 용광로가 된다.',
    lv: [
      {"cost": 5, "atk": 5, "hp": 5, "kw": [], "turnAoeEnemy": 2, "death": [{"op": "dmgAllEnemy", "v": 3}], "text": "매 내 턴 종료 시 모든 적 크리처에게 2 피해. 유언: 모든 적 크리처에게 3 피해.", "def": 0},
      {"cost": 6, "atk": 7, "hp": 7, "kw": [], "turnAoeEnemy": 2, "death": [{"op": "dmgAllEnemy", "v": 4}], "text": "매 내 턴 종료 시 모든 적 크리처에게 2 피해. 유언: 모든 적 크리처에게 4 피해.", "def": 0},
      {"cost": 7, "atk": 9, "hp": 9, "kw": [], "turnAoeEnemy": 3, "death": [{"op": "dmgAllEnemy", "v": 5}], "text": "매 내 턴 종료 시 모든 적 크리처에게 3 피해. 유언: 모든 적 크리처에게 5 피해.", "def": 0}
    ]
  });
  // --- 마나(M) — 페어리 · 매직미사일 · 개구리로 바꾸기 · 마법사:젝스 · 운디네 ---
  C.push({
    id: 'm_fairy', name: '페어리', attr: 'M', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: '장난기 많은 숲의 요정. 공격이 닿기 직전에는 어느새 다른 빈칸으로 폴짝 뛰어간다.',
    lv: [
      {"cost": 1, "atk": 2, "hp": 1, "kw": ["rush"], "turnRes": {"attr": "N", "v": 1}, "text": "속공. 매 내 턴 시작 시 자연 +1.", "def": 0},
      {"cost": 2, "atk": 3, "hp": 1, "kw": ["rush"], "turnRes": {"attr": "N", "v": 1}, "text": "속공. 매 내 턴 시작 시 자연 +1.", "def": 0},
      {"cost": 3, "atk": 5, "hp": 1, "kw": ["rush", "pierce"], "turnRes": {"attr": "N", "v": 2}, "text": "속공, 관통. 매 내 턴 시작 시 자연 +2.", "def": 0}
    ]
  });
  C.push({
    id: 'm_magic_missile', name: '매직미사일', attr: 'M', type: 'spell', rarity: 'common', pack: 'G1',
    lore: '가장 기본이면서 가장 무서운 마법. 빛나는 탄환이 정확히 꽂힌다.',
    lv: [
      {"cost": 1, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2}], "text": "적 크리처 1명에게 2 피해."},
      {"cost": 1, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}], "text": "적 크리처 1명에게 3 피해."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}], "text": "적 크리처 1명에게 4 피해."}
    ]
  });
  C.push({
    id: 'm_frogify', name: '개구리로 바꾸기', attr: 'M', type: 'spell', rarity: 'epic', pack: 'G1',
    lore: '초록빛 연기가 걷히면, 방금까지 위풍당당하던 녀석이 개굴거리고 있다.',
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}], "text": "적 크리처 1명을 개구리(1/1)로 변신시킨다."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}], "text": "적 크리처 1명을 개구리(1/1)로 변신시킨다."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}], "text": "적 크리처 1명을 개구리(1/1)로 변신시킨다."}
    ]
  });
  C.push({
    id: 'm_mage_zeks', name: '마법사:젝스', attr: 'M', type: 'creature', rarity: 'legend', pack: 'G1',
    lore: '적의 생기를 빨아들여 마력으로 바꾼다. 그가 웃으면 전장이 메마른다.',
    lv: [
      {"cost": 5, "atk": 3, "hp": 6, "kw": [], "turnAoeEnemy": 1, "turnHealHero": 1, "text": "매 내 턴 종료 시 모든 적 크리처에게 1 피해. 매 내 턴 시작 시 내 영웅 1 회복.", "def": 0},
      {"cost": 6, "atk": 5, "hp": 8, "kw": [], "turnAoeEnemy": 2, "turnHealHero": 1, "text": "매 내 턴 종료 시 모든 적 크리처에게 2 피해. 매 내 턴 시작 시 내 영웅 1 회복.", "def": 0},
      {"cost": 8, "atk": 7, "hp": 11, "kw": ["mres:2"], "turnAoeEnemy": 2, "turnHealHero": 2, "text": "마법 내성 2. 매 내 턴 종료 시 모든 적 크리처에게 2 피해. 매 내 턴 시작 시 내 영웅 2 회복.", "def": 0}
    ]
  });
  C.push({
    id: 'm_undine_aquora', name: '운디네:아쿠오라', attr: 'M', type: 'creature', rarity: 'legend', pack: 'G2',
    lore: '호수 깊은 곳의 물의 정령 여왕. 그녀가 나타나면 전장의 공기가 얼어붙는다.',
    lv: [
      {"cost": 4, "atk": 2, "hp": 5, "kw": ["guard", "mres:2"], "text": "수호, 마법 내성 2.", "def": 1},
      {"cost": 5, "atk": 3, "hp": 7, "kw": ["guard", "mres:2"], "text": "수호, 마법 내성 2.", "def": 1},
      {"cost": 6, "atk": 4, "hp": 9, "kw": ["guard", "mres:3"], "turnHealHero": 1, "text": "수호, 마법 내성 3. 매 내 턴 시작 시 내 영웅 1 회복.", "def": 2}
    ]
  });
  // --- 빛(L) — 천사:오르페리아 · 궁수 마리 · 홀리스피어 · 팔라딘 · 신검 자르카 ---
  C.push({
    id: 'l_angel_orpheia', name: '천사:오르페리아', attr: 'L', type: 'creature', rarity: 'legend', pack: 'G2',
    lore: '하프 대신 깃털을 켜며 내려온다. 그 노래는 무덤 속에서도 멈추지 않는다.',
    lv: [
      {"cost": 4, "atk": 2, "hp": 4, "kw": [], "entry": [{"op": "reviveFromCemetery", "n": 1, "hpPct": 50}], "text": "등장: 내 묘지에서 무작위 아군 크리처 1명을 체력 50%로 부활.", "def": 0},
      {"cost": 5, "atk": 3, "hp": 5, "kw": [], "entry": [{"op": "reviveFromCemetery", "n": 1, "hpPct": 100}], "text": "등장: 내 묘지에서 무작위 아군 크리처 1명을 체력 100%로 부활.", "def": 0},
      {"cost": 6, "atk": 4, "hp": 7, "kw": [], "entry": [{"op": "reviveFromCemetery", "n": 1, "hpPct": 100, "kw": ["rush"]}], "text": "등장: 내 묘지에서 무작위 아군 크리처 1명을 체력 100%, 속공 부여로 부활.", "def": 0}
    ]
  });
  C.push({
    id: 'l_archer_mari', name: '궁수 마리', attr: 'L', type: 'creature', rarity: 'legend', pack: 'G1',
    lore: '바람을 읽고 화살을 쏜다. 그녀의 화살 앞에서는 어떤 갑옷도 종이처럼 뚫린다.',
    lv: [
      {"cost": 4, "atk": 3, "hp": 3, "kw": [], "ignoreDef": true, "doubleStrike": true, "text": "방어 무시. 2회 공격.", "def": 0},
      {"cost": 5, "atk": 4, "hp": 4, "kw": [], "ignoreDef": true, "doubleStrike": true, "text": "방어 무시. 2회 공격.", "def": 0},
      {"cost": 6, "atk": 5, "hp": 5, "kw": ["pierce"], "ignoreDef": true, "doubleStrike": true, "text": "방어 무시, 관통. 2회 공격.", "def": 0}
    ]
  });
  C.push({
    id: 'l_holy_spear', name: '홀리스피어', attr: 'L', type: 'spell', rarity: 'legend', pack: 'G1',
    lore: '하늘에서 거대한 빛의 창이 내리꽂힌다. 빛이 걷히고 나면 전장은 잿빛만 남는다.',
    lv: [
      {"cost": 5, "target": "none", "eff": [{"op": "destroyAllEnemy"}], "text": "모든 적 크리처를 파괴한다."},
      {"cost": 6, "target": "none", "eff": [{"op": "destroyAllEnemy"}], "text": "모든 적 크리처를 파괴한다."},
      {"cost": 8, "target": "none", "eff": [{"op": "destroyAllEnemy"}, {"op": "dmgEnemyHero", "v": 2}], "text": "모든 적 크리처를 파괴하고 상대 영웅에게 2 피해."}
    ]
  });
  C.push({
    id: 'l_paladin_light', name: '팔라딘', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: '성스러운 맹세를 한 기사. 그가 방패를 들면 영웅의 상처도 빛으로 메워진다.',
    evolveOnHeroLevel: 3, evolveTo: 'l_crusader',
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "kw": ["guard"], "turnHealHero": 1, "text": "수호. 매 내 턴 시작 시 내 영웅 1 회복.", "def": 1},
      {"cost": 4, "atk": 3, "hp": 5, "kw": ["guard"], "turnHealHero": 2, "text": "수호. 매 내 턴 시작 시 내 영웅 2 회복.", "def": 1},
      {"cost": 5, "atk": 4, "hp": 7, "kw": ["guard", "mres:1"], "turnHealHero": 2, "text": "수호, 마법 내성 1. 매 내 턴 시작 시 내 영웅 2 회복.", "def": 2}
    ]
  });
  C.push({
    id: 'l_sword_zarka', name: '신검 자르카', attr: 'L', type: 'spell', rarity: 'epic', pack: 'G1',
    lore: '전설의 여신이 봉인한 검. 뽑아 든 자의 손에는 축복이, 적에게는 파멸이 깃든다.',
    lv: [
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 2, "hp": 1}], "text": "아군 크리처 1명 +2/+1."},
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 3, "hp": 2}], "text": "아군 크리처 1명 +3/+2."},
      {"cost": 4, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 4, "hp": 3}, {"op": "grantKeywordChosenAlly", "kw": "pierce"}], "text": "아군 크리처 1명 +4/+3 및 관통 부여."}
    ]
  });
  // --- 어둠(D) — 스켈레톤 기사 · 데몬:파르카의 제왕 · 마녀:제이나 · 암흑의 의식 · 사망선고 ---
  C.push({
    id: 'd_skeleton_knight', name: '스켈레톤 기사', attr: 'D', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: '녹슨 갑옷이 걸음을 옮긴다. 쓰러지는 순간, 흩어진 뼈가 다시 병사로 일어선다.',
    lv: [
      {"cost": 3, "atk": 2, "hp": 3, "kw": [], "death": [{"op": "summonToken", "token": "tok_skeleton", "count": 1}], "text": "유언: 빈 칸에 1/1 해골 1명 소환.", "def": 1},
      {"cost": 4, "atk": 3, "hp": 4, "kw": [], "death": [{"op": "summonToken", "token": "tok_skeleton", "count": 1}], "text": "유언: 빈 칸에 1/1 해골 1명 소환.", "def": 1},
      {"cost": 5, "atk": 4, "hp": 6, "kw": [], "death": [{"op": "summonToken", "token": "tok_skeleton2", "count": 1}], "text": "유언: 빈 칸에 2/2 해골 1명 소환.", "def": 2}
    ]
  });
  C.push({
    id: 'd_demon_parka', name: '데몬:파르카의 제왕', attr: 'D', type: 'creature', rarity: 'legend', pack: 'G1',
    lore: '파르카의 제왕이 강림한다. 대가로 모든 것을 바쳐야 하지만, 그 힘 앞에서는 모두가 무릎을 꿇는다.',
    lv: [
      {"cost": 6, "atk": 8, "hp": 7, "kw": [], "entry": [{"op": "sacrificeOtherAllies"}], "text": "등장: 나를 제외한 내 크리처를 모두 파괴한다.", "def": 1},
      {"cost": 6, "atk": 10, "hp": 8, "kw": [], "entry": [{"op": "sacrificeOtherAllies"}], "text": "등장: 나를 제외한 내 크리처를 모두 파괴한다.", "def": 1},
      {"cost": 7, "atk": 12, "hp": 9, "kw": [], "entry": [{"op": "sacrificeOtherAllies"}], "text": "등장: 나를 제외한 내 크리처를 모두 파괴한다.", "def": 2}
    ]
  });
  C.push({
    id: 'd_witch_jaina', name: '마녀:제이나', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G1',
    lore: '저주받은 인형들을 거느린 마녀. 그녀가 노래를 부르면 전장의 생기가 뭉텅뭉텅 깎인다.',
    cycleTurns: 2, cycleTransformTo: 'd_witch_jegenoa', cycleReason: '밤의 변신',
    lv: [
      {"cost": 4, "atk": 1, "hp": 4, "kw": [], "turnAoeEnemy": 1, "turnRes": {"attr": "D", "v": 1}, "text": "매 내 턴 종료 시 모든 적 크리처에게 1 피해. 매 내 턴 시작 시 어둠 +1.", "def": 0},
      {"cost": 5, "atk": 2, "hp": 6, "kw": [], "turnAoeEnemy": 2, "turnRes": {"attr": "D", "v": 1}, "text": "매 내 턴 종료 시 모든 적 크리처에게 2 피해. 매 내 턴 시작 시 어둠 +1.", "def": 0},
      {"cost": 6, "atk": 3, "hp": 8, "kw": [], "turnAoeEnemy": 2, "turnRes": {"attr": "D", "v": 2}, "text": "매 내 턴 종료 시 모든 적 크리처에게 2 피해. 매 내 턴 시작 시 어둠 +2.", "def": 0}
    ]
  });
  C.push({
    id: 'd_dark_ritual', name: '암흑의 의식', attr: 'D', type: 'spell', rarity: 'epic', pack: 'G1',
    lore: '제물의 피가 어둠의 제단에 스며든다. 어둠은 그 대가를 정확히 계산해 돌려준다.',
    lv: [
      {"cost": 1, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "addRes", "attr": "D", "v": 2}], "text": "아군 크리처 1명을 파괴하고 어둠 +2."},
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "addRes", "attr": "D", "v": 3}], "text": "아군 크리처 1명을 파괴하고 어둠 +3."},
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "addRes", "attr": "D", "v": 4}, {"op": "buffRandomAlly", "atk": 1, "hp": 1, "n": 1}], "text": "아군 크리처 1명을 파괴하고 어둠 +4, 무작위 아군 1명 +1/+1."}
    ]
  });
  C.push({
    id: 'd_death_sentence', name: '사망선고', attr: 'D', type: 'spell', rarity: 'epic', pack: 'G1',
    lore: '“그대의 이름은 이미 적혀 있다.” 검은 두루마리에 불길한 낙서가 번진다.',
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}], "text": "적 크리처 1명을 파괴한다."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}], "text": "적 크리처 1명을 파괴한다."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}, {"op": "dmgEnemyHero", "v": 1}], "text": "적 크리처 1명을 파괴하고 상대 영웅에게 1 피해."}
    ]
  });
  // --- 자연(N) — 엘프 영웅 트리스 · 늑대왕 보로 · 자이언트 영웅 토브 · 드루이드 타르라크 · 아라우네 ---
  C.push({
    id: 'n_elf_tris', name: '엘프 영웅 트리스', attr: 'N', type: 'creature', rarity: 'legend', pack: 'G1',
    lore: '숲의 명궁이 활시위를 당긴다. 그녀의 뒤를 이어 엘프 전사들이 하나둘 대열을 갖춘다.',
    lv: [
      {"cost": 5, "atk": 3, "hp": 4, "kw": [], "entry": [{"op": "summonToken", "token": "tok_elf_archer", "count": 1}, {"op": "summonToken", "token": "tok_elf", "count": 1}], "text": "등장: 빈 칸에 엘프 궁수(1/2)와 엘프(1/3)를 1명씩 소환.", "def": 0},
      {"cost": 6, "atk": 4, "hp": 5, "kw": [], "entry": [{"op": "summonToken", "token": "tok_elf_archer", "count": 1}, {"op": "summonToken", "token": "tok_elf", "count": 1}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "등장: 엘프 궁수와 엘프 소환, 내 크리처 모두 공격력 +1.", "def": 0},
      {"cost": 7, "atk": 5, "hp": 7, "kw": [], "entry": [{"op": "summonToken", "token": "tok_elf_archer", "count": 2}, {"op": "summonToken", "token": "tok_elf", "count": 2}], "text": "등장: 빈 칸에 엘프 궁수 2명, 엘프 2명 소환.", "def": 0}
    ]
  });
  C.push({
    id: 'n_wolfking_boro', name: '늑대왕 보로', attr: 'N', type: 'creature', rarity: 'legend', pack: 'G1',
    lore: '거대한 늑대가 달을 향해 울부짖는다. 숲의 늑대들이 그 울음에 응답한다.',
    lv: [
      {"cost": 5, "atk": 3, "hp": 4, "kw": [], "entry": [{"op": "summonToken", "token": "tok_wolf2", "count": 1}], "text": "등장: 빈 칸에 2/2 늑대 1마리 소환.", "def": 0},
      {"cost": 6, "atk": 5, "hp": 5, "kw": [], "entry": [{"op": "summonToken", "token": "tok_wolf3", "count": 1}], "text": "등장: 빈 칸에 3/3 늑대 1마리 소환.", "def": 0},
      {"cost": 8, "atk": 7, "hp": 7, "kw": [], "entry": [{"op": "summonToken", "token": "tok_wolf3", "count": 1}, {"op": "summonToken", "token": "tok_wolf4", "count": 1}], "text": "등장: 빈 칸에 3/3 늑대, 4/4 야성 늑대를 1마리씩 소환.", "def": 0}
    ]
  });
  C.push({
    id: 'n_giant_tob', name: '자이언트 영웅 토브', attr: 'N', type: 'creature', rarity: 'legend', pack: 'G1',
    lore: '산을 옮기는 거인 전사. 첫 발을 내디딜 때마다 대지가 울리고 적이 쓰러진다.',
    lv: [
      {"cost": 5, "atk": 4, "hp": 7, "kw": [], "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "등장: 모든 적 크리처에게 2 피해.", "def": 0},
      {"cost": 6, "atk": 6, "hp": 9, "kw": [], "entry": [{"op": "dmgAllEnemy", "v": 3}], "text": "등장: 모든 적 크리처에게 3 피해.", "def": 0},
      {"cost": 8, "atk": 8, "hp": 11, "kw": [], "entry": [{"op": "dmgAllEnemy", "v": 4}], "text": "등장: 모든 적 크리처에게 4 피해.", "def": 0}
    ]
  });
  C.push({
    id: 'n_druid_tarlach', name: '드루이드: 타르라크', attr: 'N', type: 'creature', rarity: 'legend', pack: 'V56',
    lore: "숲의 대드루이드. 그의 주문이 완성되는 순간, 곁의 나무들이 일어나 곰의 형상으로 변한다.",
    lv: [
      {"cost": 4, "atk": 2, "hp": 10, "def": 0, "kw": [], "transformAfterTurns": {"turns": 2, "when": "ownTurnEnd", "to": "tok_tarlach_bear", "healOnTransform": 4}, "text": "2턴 뒤 내 턴 끝에 「곰: 타르라크」(5/14, 방어 1)로 변신하며 체력 4 회복."},
      {"cost": 5, "atk": 3, "hp": 13, "def": 0, "kw": [], "transformAfterTurns": {"turns": 2, "when": "ownTurnEnd", "to": "tok_tarlach_bear", "healOnTransform": 6}, "text": "2턴 뒤 내 턴 끝에 「곰: 타르라크」(7/18, 방어 1)로 변신하며 체력 6 회복."},
      {"cost": 6, "atk": 4, "hp": 16, "def": 0, "kw": [], "transformAfterTurns": {"turns": 2, "when": "ownTurnEnd", "to": "tok_tarlach_bear", "healOnTransform": 8}, "text": "2턴 뒤 내 턴 끝에 「곰: 타르라크」(9/22, 방어 1)로 변신하며 체력 8 회복."}
    ]
  });
  C.push({
    id: 'n_arachne', name: '아라우네', attr: 'N', type: 'creature', rarity: 'epic', pack: 'G1',
    lore: '거미줄 사이에서 기다린다. 그녀가 손을 흔들 때마다 덩굴이 자라나 적을 옭아맨다.',
    lv: [
      {"cost": 3, "atk": 1, "hp": 2, "kw": [], "entry": [{"op": "summonToken", "token": "tok_vine", "count": 1}], "text": "등장: 빈 칸에 1/1 덩굴 1개 소환.", "def": 0},
      {"cost": 4, "atk": 2, "hp": 3, "kw": [], "entry": [{"op": "summonToken", "token": "tok_vine", "count": 2}], "text": "등장: 빈 칸에 1/1 덩굴 2개 소환.", "def": 0},
      {"cost": 5, "atk": 2, "hp": 4, "kw": [], "entry": [{"op": "summonToken", "token": "tok_vine", "count": 2}], "death": [{"op": "summonToken", "token": "tok_vine", "count": 2}], "text": "등장: 빈 칸에 1/1 덩굴 2개 소환. 유언: 1/1 덩굴 2개 소환.", "def": 0}
    ]
  });
  // ============ 🃏 v39 원작 마비노기 듀얼 2차 25종 (160 → 185장) ============
  // 원작 「마비노기 듀얼」 실제 카드 100장 설계(v38_original_100.json) 중 2차 배치 — 속성당 5장 (G5·M5·L5·D5·N5)
  // 희귀도: common 6 · rare 9 · epic 6 · legend 4 · 배치 id 목록은 work/v39_batch2_ids.json (남은 50장은 v40~v41)
  // v38 엔진 훅(destroyChosenEnemy·destroyAllEnemy·sacrificeOtherAllies·ignoreDef)과 기존 토큰을 그대로 사용 — 환영탄(ignoreDef) 실카드 활성화
  // --- 골드(G) — 고블린 궁수 · 마그마 괴물 · 바바리안:샤샤 · 화산룡:바루스 · 불사조의 깃털 ---
  C.push({
    id: 'g_goblin_archer', name: '고블린 궁수', attr: 'G', type: 'creature', rarity: 'common', pack: 'G1',
    lore: '겨누는 솜씨는 형편없지만, 유독 약해 빠진 상대만 골라 맞히는 눈썰미가 있다.',
    evolveOnHeroLevel: 2, evolveTo: 'g_goblin_bomber',
    lv: [
      {"cost": 1, "atk": 2, "hp": 1, "kw": [], "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 1 피해.", "def": 0},
      {"cost": 2, "atk": 3, "hp": 2, "kw": [], "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 1 피해.", "def": 0},
      {"cost": 3, "atk": 4, "hp": 3, "kw": [], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 2 피해.", "def": 0}
    ]
  });
  C.push({
    id: 'g_magma_monster', name: '마그마 괴물', attr: 'G', type: 'creature', rarity: 'common', pack: 'G2',
    lore: '발밑에서 끓어오르는 것이 곧 지옥이다. 가까이 가는 적부터 차례로 익어 간다.',
    lv: [
      {"cost": 3, "atk": 1, "hp": 3, "kw": [], "turnAoeEnemy": 1, "text": "매 내 턴 종료 시 모든 적 크리처에게 1 피해.", "def": 0},
      {"cost": 4, "atk": 2, "hp": 5, "kw": [], "turnAoeEnemy": 1, "text": "매 내 턴 종료 시 모든 적 크리처에게 1 피해.", "def": 0},
      {"cost": 5, "atk": 2, "hp": 7, "kw": [], "turnAoeEnemy": 2, "text": "매 내 턴 종료 시 모든 적 크리처에게 2 피해.", "def": 0}
    ]
  });
  C.push({
    id: 'g_barbarian_shasha', name: '바바리안:샤샤', attr: 'G', type: 'creature', rarity: 'epic', pack: 'G1',
    lore: '전장을 가르는 함성 한 번이면, 뒤따르는 바바리안들의 피가 끓는다.',
    lv: [
      {"cost": 4, "atk": 4, "hp": 4, "kw": ["vamp"], "attackBuff": {"atk": 1, "hp": 1}, "text": "흡혈. 공격할 때마다 다른 내 크리처 모두 +1/+1.", "def": 0},
      {"cost": 5, "atk": 6, "hp": 5, "kw": ["vamp"], "attackBuff": {"atk": 1, "hp": 2}, "text": "흡혈. 공격할 때마다 다른 내 크리처 모두 공격력 +1, 체력 +2.", "def": 0},
      {"cost": 6, "atk": 8, "hp": 6, "kw": ["vamp", "ignoreGuard"], "attackBuff": {"atk": 2, "hp": 2}, "text": "흡혈, 수호 무시. 공격할 때마다 다른 내 크리처 모두 +2/+2.", "def": 0}
    ]
  });
  C.push({
    id: 'g_volcano_barus', name: '화산룡:바루스', attr: 'G', type: 'creature', rarity: 'legend', pack: 'G2',
    lore: '화산의 분노를 등에 얹고 날아오른다. 떨어진 돌 하나하나가 재가 된다.',
    lv: [
      {"cost": 6, "atk": 6, "hp": 8, "kw": [], "turnRandomEnemy": 2, "text": "매 내 턴 시작 시 무작위 적 크리처 1명에게 2 피해.", "def": 0},
      {"cost": 7, "atk": 8, "hp": 10, "kw": [], "turnRandomEnemy": 3, "text": "매 내 턴 시작 시 무작위 적 크리처 1명에게 3 피해.", "def": 0},
      {"cost": 8, "atk": 10, "hp": 12, "kw": [], "turnRandomEnemy": 4, "text": "매 내 턴 시작 시 무작위 적 크리처 1명에게 4 피해.", "def": 0}
    ]
  });
  C.push({
    id: 'g_phoenix_feather', name: '불사조의 깃털', attr: 'G', type: 'spell', rarity: 'rare', pack: 'G1',
    lore: '타오르던 날개에서 떨어진 깃털 하나. 죽음의 강가에서도 아직 온기가 남아 있다.',
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "reviveFromCemetery", "n": 1, "hpPct": 50}], "text": "내 묘지에서 무작위 아군 크리처 1명을 체력 50%로 부활."},
      {"cost": 3, "target": "none", "eff": [{"op": "reviveFromCemetery", "n": 1, "hpPct": 100}], "text": "내 묘지에서 무작위 아군 크리처 1명을 체력 100%로 부활."},
      {"cost": 4, "target": "none", "eff": [{"op": "reviveFromCemetery", "n": 1, "hpPct": 100, "kw": ["rush"]}], "text": "내 묘지에서 무작위 아군 크리처 1명을 체력 100%, 속공 부여로 부활."}
    ]
  });
  // --- 마나(M) — 불의 하수인 · 환영탄 · 아이스 스피어 · 스톤골렘 · 메탈골렘 ---
  C.push({
    id: 'm_fire_servant', name: '불의 하수인', attr: 'M', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: '타오르는 작은 불꽃이 걸어 다닌다. 곁에 서 있기만 해도 옷자락이 그을린다.',
    lv: [
      {"cost": 2, "atk": 0, "hp": 2, "kw": [], "turnAoeEnemy": 1, "text": "매 내 턴 종료 시 모든 적 크리처에게 1 피해.", "def": 0},
      {"cost": 3, "atk": 0, "hp": 4, "kw": [], "turnAoeEnemy": 1, "text": "매 내 턴 종료 시 모든 적 크리처에게 1 피해.", "def": 0},
      {"cost": 4, "atk": 1, "hp": 5, "kw": [], "turnAoeEnemy": 2, "text": "매 내 턴 종료 시 모든 적 크리처에게 2 피해.", "def": 0}
    ]
  });
  C.push({
    id: 'm_illusion_shot', name: '환영탄', attr: 'M', type: 'spell', rarity: 'common', pack: 'G1',
    lore: '어느 쪽이 진짜 탄환인지 알 수 없다. 방패로는 막을 수 없는 이유다.',
    lv: [
      {"cost": 1, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2, "ignoreDef": true}], "text": "적 크리처 1명에게 방어 무시 2 피해."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3, "ignoreDef": true}], "text": "적 크리처 1명에게 방어 무시 3 피해."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4, "ignoreDef": true}], "text": "적 크리처 1명에게 방어 무시 4 피해."}
    ]
  });
  C.push({
    id: 'm_ice_spear', name: '아이스 스피어', attr: 'M', type: 'spell', rarity: 'rare', pack: 'G4',
    lore: '거대한 얼음 창이 전장을 꿰뚫는다. 꽂힌 자는 손끝부터 얼어붙는다.',
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2}, {"op": "debuffChosenEnemy", "atk": -1}], "text": "적 크리처 1명에게 2 피해, 공격력 -1."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}, {"op": "debuffChosenEnemy", "atk": -1}], "text": "적 크리처 1명에게 3 피해, 공격력 -1."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "debuffChosenEnemy", "atk": -2}], "text": "적 크리처 1명에게 4 피해, 공격력 -2."}
    ]
  });
  C.push({
    id: 'm_stone_golem', name: '스톤골렘', attr: 'M', type: 'creature', rarity: 'epic', pack: 'G1',
    lore: '산의 뿌리를 깎아 만든 골렘. 맞으며 버티는 사이 상처가 돌처럼 아문다.',
    lv: [
      {"cost": 4, "atk": 3, "hp": 6, "kw": ["guard", "regen:1"], "text": "수호, 재생 1.", "def": 1},
      {"cost": 5, "atk": 4, "hp": 8, "kw": ["guard", "regen:2"], "text": "수호, 재생 2.", "def": 2},
      {"cost": 6, "atk": 5, "hp": 10, "kw": ["guard", "regen:3", "mres:1"], "text": "수호, 재생 3, 마법 내성 1.", "def": 2}
    ]
  });
  C.push({
    id: 'm_metal_golem', name: '메탈골렘', attr: 'M', type: 'creature', rarity: 'legend', pack: 'G1',
    lore: '강철을 녹여 부어 만든 거인. 시간이 흐를수록 표면이 더 단단해진다.',
    lv: [
      {"cost": 5, "atk": 4, "hp": 6, "kw": ["guard"], "turnDefGrow": 1, "text": "수호. 매 내 턴 시작 시 방어력 +1.", "def": 2},
      {"cost": 6, "atk": 5, "hp": 8, "kw": ["guard", "mres:1"], "turnDefGrow": 1, "text": "수호, 마법 내성 1. 매 내 턴 시작 시 방어력 +1.", "def": 2},
      {"cost": 8, "atk": 6, "hp": 10, "kw": ["guard", "mres:2"], "turnDefGrow": 2, "text": "수호, 마법 내성 2. 매 내 턴 시작 시 방어력 +2.", "def": 3}
    ]
  });
  // --- 빛(L) — 궁수 · 힐러 · 천사:네비아 · 천사:파르텔 · 이지스의 방패 ---
  C.push({
    id: 'l_archer', name: '궁수', attr: 'L', type: 'creature', rarity: 'common', pack: 'G1',
    lore: '성벽 위에서 가장 위험한 적부터 노린다. 갑옷 따위에 화살을 낭비하지 않는다.',
    evolveOnHeroLevel: 3, evolveTo: 'l_archer_mari',
    lv: [
      {"cost": 1, "atk": 2, "hp": 1, "kw": [], "ignoreDef": true, "text": "공격 시 방어 무시.", "def": 0},
      {"cost": 2, "atk": 2, "hp": 2, "kw": [], "ignoreDef": true, "text": "공격 시 방어 무시.", "def": 0},
      {"cost": 3, "atk": 3, "hp": 3, "kw": [], "ignoreDef": true, "text": "공격 시 방어 무시.", "def": 0}
    ]
  });
  C.push({
    id: 'l_healer', name: '힐러', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: '상처 난 이의 곁을 놓지 않는다. 그녀가 손을 얹으면 대열 전체가 다시 숨을 쉰다.',
    lv: [
      {"cost": 2, "atk": 0, "hp": 3, "kw": [], "entry": [{"op": "healAllAllyCreatures", "v": 1}], "healBuff": {"atk": 1, "hp": 1}, "text": "등장: 내 크리처 모두 1 회복. 회복될 때마다 공격력 +1, 체력 +1.", "def": 0},
      {"cost": 3, "atk": 1, "hp": 4, "kw": [], "entry": [{"op": "healAllAllyCreatures", "v": 2}], "healBuff": {"atk": 1, "hp": 1}, "text": "등장: 내 크리처 모두 2 회복. 회복될 때마다 공격력 +1, 체력 +1.", "def": 0},
      {"cost": 4, "atk": 1, "hp": 5, "kw": [], "entry": [{"op": "healAllAllyCreatures", "v": 2}], "healBuff": {"atk": 1, "hp": 2}, "text": "등장: 내 크리처 모두 2 회복. 회복될 때마다 공격력 +1, 체력 +2.", "def": 0}
    ]
  });
  C.push({
    id: 'l_angel_nevia', name: '천사:네비아', attr: 'L', type: 'creature', rarity: 'epic', pack: 'G1',
    lore: '환하게 웃다가 빛의 깃털이 되어 흩어진다. 그 자리에는 쓰러졌던 동료가 다시 서 있다.',
    lv: [
      {"cost": 4, "atk": 3, "hp": 5, "kw": [], "death": [{"op": "reviveFromCemetery", "n": 1, "hpPct": 50}], "text": "유언: 내 묘지에서 무작위 아군 크리처 1명을 체력 50%로 부활.", "def": 0},
      {"cost": 5, "atk": 4, "hp": 6, "kw": [], "death": [{"op": "reviveFromCemetery", "n": 1, "hpPct": 100}], "text": "유언: 내 묘지에서 무작위 아군 크리처 1명을 체력 100%로 부활.", "def": 0},
      {"cost": 6, "atk": 5, "hp": 8, "kw": [], "death": [{"op": "reviveFromCemetery", "n": 1, "hpPct": 100, "kw": ["guard"]}], "text": "유언: 내 묘지에서 무작위 아군 크리처 1명을 체력 100%, 수호 부여로 부활.", "def": 0}
    ]
  });
  C.push({
    id: 'l_angel_parter', name: '천사:파르텔', attr: 'L', type: 'creature', rarity: 'legend', pack: 'G1',
    lore: '대천사의 기도가 전장을 감싼다. 그 빛 아래에서는 모두가 조금 더 강해진다.',
    lv: [
      {"cost": 5, "atk": 2, "hp": 5, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 1, "def": 1}], "text": "등장: 내 크리처 모두 +1/+1, 방어력 +1.", "def": 0},
      {"cost": 6, "atk": 3, "hp": 6, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 2, "hp": 1, "def": 1}], "text": "등장: 내 크리처 모두 +2/+1, 방어력 +1.", "def": 0},
      {"cost": 8, "atk": 4, "hp": 8, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 2, "hp": 2, "def": 2}], "text": "등장: 내 크리처 모두 +2/+2, 방어력 +2.", "def": 0}
    ]
  });
  C.push({
    id: 'l_aegis', name: '이지스의 방패', attr: 'L', type: 'spell', rarity: 'rare', pack: 'G1',
    lore: '메두사의 얼굴이 새겨진 방패. 그 앞에 선 적은 누구도 길을 열지 못한다.',
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 1}, {"op": "grantKeywordAllAlly", "kw": "guard"}], "text": "내 크리처 모두 방어력 +1 및 수호 부여."},
      {"cost": 3, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 2}, {"op": "grantKeywordAllAlly", "kw": "guard"}], "text": "내 크리처 모두 방어력 +2 및 수호 부여."},
      {"cost": 4, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 0, "hp": 1, "def": 2}, {"op": "grantKeywordAllAlly", "kw": "guard"}], "text": "내 크리처 모두 방어력 +2, 체력 +1 및 수호 부여."}
    ]
  });
  // --- 어둠(D) — 무덤쥐 · 헬하운드 · 저주인형 · 만티코어 · 궁극:지옥의 문 ---
  C.push({
    id: 'd_grave_rat', name: '무덤쥐', attr: 'D', type: 'creature', rarity: 'common', pack: 'G2',
    lore: '무덤을 파헤쳐 뼈를 물어 오는 못된 쥐. 가끔 상대의 귀금속도 함께 물어 온다.',
    evolveOnHeroLevel: 2, evolveTo: 'd_hellhound',
    lv: [
      {"cost": 1, "atk": 1, "hp": 1, "kw": [], "entry": [{"op": "drainEnemyRes", "v": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "등장: 상대 자원 1 감소, 어둠 +1.", "def": 0},
      {"cost": 2, "atk": 2, "hp": 2, "kw": [], "entry": [{"op": "drainEnemyRes", "v": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "등장: 상대 자원 1 감소, 어둠 +1.", "def": 0},
      {"cost": 3, "atk": 3, "hp": 3, "kw": [], "entry": [{"op": "drainEnemyRes", "v": 1}, {"op": "addRes", "attr": "D", "v": 2}], "text": "등장: 상대 자원 1 감소, 어둠 +2.", "def": 0}
    ]
  });
  C.push({
    id: 'd_hellhound', name: '헬하운드', attr: 'D', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: '지옥문 너머에서 달려 나온 사냥개. 짖는 소리만으로도 주변의 적이 움츠러든다.',
    lv: [
      {"cost": 3, "atk": 3, "hp": 3, "kw": [], "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "등장: 모든 적 크리처에게 1 피해.", "def": 0},
      {"cost": 4, "atk": 4, "hp": 4, "kw": [], "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "등장: 모든 적 크리처에게 1 피해.", "def": 0},
      {"cost": 5, "atk": 5, "hp": 5, "kw": [], "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "등장: 모든 적 크리처에게 2 피해.", "def": 0}
    ]
  });
  C.push({
    id: 'd_curse_doll', name: '저주인형', attr: 'D', type: 'creature', rarity: 'rare', pack: 'G2',
    lore: '바늘을 꽂을 때마다 누군가 비명을 지른다. 인형을 부수면 저주는 되돌아간다.',
    evolveOnHeroLevel: 2, evolveTo: 'd_ghost_tracker',
    ageTurns: 2, ageTransformTo: 'd_ghost_tracker', ageReason: '저주 각성',
    lv: [
      {"cost": 2, "atk": 0, "hp": 3, "kw": [], "thorns": 2, "text": "가시: 공격받을 때 공격자에게 2 피해.", "def": 0},
      {"cost": 3, "atk": 0, "hp": 5, "kw": [], "thorns": 2, "text": "가시: 공격받을 때 공격자에게 2 피해.", "def": 0},
      {"cost": 4, "atk": 1, "hp": 6, "kw": [], "thorns": 3, "text": "가시: 공격받을 때 공격자에게 3 피해.", "def": 0}
    ]
  });
  C.push({
    id: 'd_manticore', name: '만티코어', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: '사자와 전갈이 뒤섞인 괴수. 무덤에 쌓인 죽음만큼 그 이빨이 날카로워진다.',
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "kw": [], "atkPerGrave": {"per": 1, "cap": 3}, "text": "매 내 턴 시작 시 내 묘지의 크리처 수만큼 공격력 +1 (최대 +3).", "def": 0},
      {"cost": 4, "atk": 4, "hp": 5, "kw": [], "atkPerGrave": {"per": 1, "cap": 4}, "text": "매 내 턴 시작 시 내 묘지의 크리처 수만큼 공격력 +1 (최대 +4).", "def": 0},
      {"cost": 5, "atk": 5, "hp": 6, "kw": [], "atkPerGrave": {"per": 1, "cap": 5}, "text": "매 내 턴 시작 시 내 묘지의 크리처 수만큼 공격력 +1 (최대 +5).", "def": 0}
    ]
  });
  C.push({
    id: 'd_hell_gate', name: '궁극:지옥의 문', attr: 'D', type: 'spell', rarity: 'legend', pack: 'G1',
    lore: '지옥의 문이 활짝 열린다. 한 번 무덤에 들어간 자들은 전부 이 문을 통해 돌아온다.',
    lv: [
      {"cost": 7, "target": "none", "eff": [{"op": "reviveFromCemetery", "n": 2, "hpPct": 100}], "text": "내 묘지에서 무작위 아군 크리처 2명을 부활시킨다."},
      {"cost": 8, "target": "none", "eff": [{"op": "reviveFromCemetery", "n": 3, "hpPct": 100}], "text": "내 묘지에서 무작위 아군 크리처 3명을 부활시킨다."},
      {"cost": 9, "target": "none", "eff": [{"op": "reviveFromCemetery", "n": 4, "hpPct": 100, "kw": ["rush"]}], "text": "내 묘지에서 무작위 아군 크리처 4명을 속공 부여로 부활시킨다."}
    ]
  });
  // --- 자연(N) — 슬라임 · 늑대:페리 · 사자:크로아 · 생명의비 · 거대화 ---
  C.push({
    id: 'n_slime', name: '슬라임', attr: 'N', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: '칼로 베면 두 동강이 나서, 두 마리가 된다. 그게 더 귀찮아진다.',
    evolveOnHeroLevel: 2, evolveTo: 'n_king_mandrake',
    magicHitTransformTo: 'n_king_mandrake', magicHitReason: '마력 반응',
    lv: [
      {"cost": 3, "atk": 1, "hp": 3, "kw": [], "death": [{"op": "summonToken", "token": "tok_slime", "count": 1}], "text": "유언: 빈 칸에 1/1 슬라임 1마리 소환.", "def": 0},
      {"cost": 4, "atk": 1, "hp": 5, "kw": [], "death": [{"op": "summonToken", "token": "tok_slime", "count": 1}], "text": "유언: 빈 칸에 1/1 슬라임 1마리 소환.", "def": 0},
      {"cost": 5, "atk": 2, "hp": 6, "kw": [], "death": [{"op": "summonToken", "token": "tok_slime", "count": 2}], "text": "유언: 빈 칸에 1/1 슬라임 2마리 소환.", "def": 0}
    ]
  });
  C.push({
    id: 'n_wolf_perry', name: '늑대:페리', attr: 'N', type: 'creature', rarity: 'epic', pack: 'G1',
    lore: '은빛 털의 늑대. 그가 포효하며 앞장서면 무리 전체의 이빨이 길어진다.',
    lv: [
      {"cost": 3, "atk": 2, "hp": 3, "kw": [], "attackBuff": {"atk": 1, "hp": 1}, "text": "공격할 때마다 다른 내 크리처 모두 +1/+1.", "def": 0},
      {"cost": 4, "atk": 3, "hp": 3, "kw": [], "attackBuff": {"atk": 1, "hp": 2}, "text": "공격할 때마다 다른 내 크리처 모두 공격력 +1, 체력 +2.", "def": 0},
      {"cost": 5, "atk": 4, "hp": 4, "kw": [], "attackBuff": {"atk": 2, "hp": 2, "def": 1}, "text": "공격할 때마다 다른 내 크리처 모두 +2/+2, 방어력 +1.", "def": 0}
    ]
  });
  C.push({
    id: 'n_lion_croa', name: '사자:크로아', attr: 'N', type: 'creature', rarity: 'epic', pack: 'G1',
    lore: '갈기가 햇빛처럼 빛난다. 그 포효가 울리면 곁의 동료들이 함께 달려 나간다.',
    lv: [
      {"cost": 4, "atk": 4, "hp": 4, "kw": [], "entry": [{"op": "buffRandomAlly", "atk": 1, "hp": 1, "n": 2}], "text": "등장: 무작위 아군 크리처 2명 +1/+1.", "def": 0},
      {"cost": 5, "atk": 5, "hp": 5, "kw": [], "entry": [{"op": "buffRandomAlly", "atk": 2, "hp": 1, "n": 2}], "text": "등장: 무작위 아군 크리처 2명 +2/+1.", "def": 0},
      {"cost": 6, "atk": 6, "hp": 6, "kw": [], "entry": [{"op": "buffRandomAlly", "atk": 2, "hp": 2, "n": 2}], "text": "등장: 무작위 아군 크리처 2명 +2/+2.", "def": 0}
    ]
  });
  C.push({
    id: 'n_rain_of_life', name: '생명의비', attr: 'N', type: 'spell', rarity: 'common', pack: 'G1',
    lore: '하늘에서 초록빛 빗방울이 쏟아진다. 닿는 순간 상처가 아문다.',
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 1}, {"op": "healHero", "v": 1}], "text": "내 크리처 모두 1 회복, 내 영웅 1 회복."},
      {"cost": 3, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 2}, {"op": "healHero", "v": 1}], "text": "내 크리처 모두 2 회복, 내 영웅 1 회복."},
      {"cost": 4, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 3}, {"op": "healHero", "v": 2}], "text": "내 크리처 모두 3 회복, 내 영웅 2 회복."}
    ]
  });
  C.push({
    id: 'n_giantize', name: '거대화', attr: 'N', type: 'spell', rarity: 'rare', pack: 'G4',
    lore: '숲의 주문이 몸집을 불린다. 갑자기 커진 그림자가 적을 내려다본다.',
    lv: [
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 2, "hp": 2}], "text": "아군 크리처 1명 +2/+2."},
      {"cost": 4, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 3, "hp": 3}], "text": "아군 크리처 1명 +3/+3."},
      {"cost": 5, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 4, "hp": 4}], "text": "아군 크리처 1명 +4/+4."}
    ]
  });
  // ============ 🃏 v40 원작 마비노기 듀얼 3차 25종 (185 → 210장) ============
  // 원작 「마비노기 듀얼」 실제 카드 100장 설계(v38_original_100.json) 중 3차 배치 — 속성당 5장 (G5·M5·L5·D5·N5)
  // 희귀도: common 7 · rare 7 · epic 9 · legend 2 · 배치 id 목록은 work/v40_batch3_ids.json (남은 25장은 v41)
  // 신규 엔진 훅·토큰 없음 — 기존 op(chain·dmgEnemyHero·dmgAllEnemy·recallRandom·summonToken 등) + v24/v37 패시브 훅(turnRes·turnHealHero·onEnemyDeath·doubleStrike·turnDefGrow·turnAtkGrow) + 기존 토큰(tok_gear/tok_guard/tok_wraith) 사용
  // --- 골드(G) — 바바리안 왕:타낙 · 고블린 영웅 트란다르 · 피빛 오로라 · 해적:도밍고 · 고블린 보물지기 ---
  C.push({
    id: 'g_barbarian_king_tanak', name: '바바리안 왕:타낙', attr: 'G', type: 'creature', rarity: 'legend', pack: 'G4',
    lore: "부족의 왕은 쓰러질 때마다 더 강해진다. 그의 왕관은 정복한 적의 뼈로 빚어졌다.",
    lv: [
      {"cost": 5, "atk": 6, "hp": 6, "kw": ["ignoreGuard"], "attackBuff": {"atk": 1, "hp": 1}, "text": "수호 무시. 공격할 때마다 다른 내 크리처 모두 +1/+1.", "def": 0},
      {"cost": 6, "atk": 8, "hp": 8, "kw": ["ignoreGuard"], "attackBuff": {"atk": 1, "hp": 2}, "text": "수호 무시. 공격할 때마다 다른 내 크리처 모두 공격력 +1, 체력 +2.", "def": 0},
      {"cost": 8, "atk": 11, "hp": 10, "kw": ["ignoreGuard", "pierce"], "attackBuff": {"atk": 2, "hp": 2}, "text": "수호 무시, 관통. 공격할 때마다 다른 내 크리처 모두 +2/+2.", "def": 0}
    ]
  });
  C.push({
    id: 'g_goblin_trandar', name: '고블린 영웅 트란다르', attr: 'G', type: 'creature', rarity: 'epic', pack: 'G1',
    lore: "정면에 적이 서면 슬그머니 옆 빈칸으로 비켜선다. 그의 칼끝은 언제나 영웅을 향한다.",
    lv: [
      {"cost": 3, "atk": 4, "hp": 2, "kw": ["ignoreGuard"], "text": "수호 무시.", "def": 0},
      {"cost": 4, "atk": 6, "hp": 3, "kw": ["ignoreGuard"], "text": "수호 무시.", "def": 0},
      {"cost": 5, "atk": 8, "hp": 4, "kw": ["ignoreGuard", "rush"], "text": "수호 무시, 속공.", "def": 0}
    ]
  });
  C.push({
    id: 'g_blood_aurora', name: '피빛 오로라', attr: 'G', type: 'spell', rarity: 'epic', pack: 'G2',
    lore: "핏빛 장막이 밤하늘을 뒤덮으면, 모두의 눈이 붉게 번뜩인다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "내 크리처 모두 +1/+1."},
      {"cost": 4, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 2, "hp": 1}], "text": "내 크리처 모두 +2/+1."},
      {"cost": 5, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 2, "hp": 2}], "text": "내 크리처 모두 +2/+2."}
    ]
  });
  C.push({
    id: 'g_pirate_domingo', name: '해적:도밍고', attr: 'G', type: 'creature', rarity: 'common', pack: 'G4',
    lore: "부러진 칼날을 물고 웃는 해적. 빼앗은 배의 선장 자리를 오늘도 노린다.",
    evolveOnHeroLevel: 2, evolveTo: 'g_pirate_coin',
    lv: [
      {"cost": 2, "atk": 2, "hp": 2, "kw": [], "onEnemyDeath": {"res": 1, "heroDmg": 0}, "text": "적 크리처가 죽을 때마다 골드 +1.", "def": 0},
      {"cost": 3, "atk": 3, "hp": 3, "kw": [], "onEnemyDeath": {"res": 1, "heroDmg": 0}, "text": "적 크리처가 죽을 때마다 골드 +1.", "def": 0},
      {"cost": 4, "atk": 4, "hp": 4, "kw": [], "onEnemyDeath": {"res": 2, "heroDmg": 0}, "text": "적 크리처가 죽을 때마다 골드 +2.", "def": 0}
    ]
  });
  C.push({
    id: 'g_goblin_treasurer', name: '고블린 보물지기', attr: 'G', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "무엇이든 주워 모으는 버릇이 있다. 정작 그 상자에 뭐가 들었는지는 본인도 모른다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 3, "kw": [], "turnRes": {"attr": "G", "v": 1}, "text": "매 내 턴 시작 시 골드 +1.", "def": 0},
      {"cost": 3, "atk": 0, "hp": 4, "kw": [], "turnRes": {"attr": "G", "v": 1}, "text": "매 내 턴 시작 시 골드 +1.", "def": 0},
      {"cost": 4, "atk": 1, "hp": 5, "kw": [], "turnRes": {"attr": "G", "v": 2}, "text": "매 내 턴 시작 시 골드 +2.", "def": 0}
    ]
  });
  // --- 마나(M) — 오토마타:투르크 · 번개의 하수인 · 썬더 · 마나 도둑 · 물의 하수인 ---
  C.push({
    id: 'm_auto_turuk', name: '오토마타:투르크', attr: 'M', type: 'creature', rarity: 'legend', pack: 'G4',
    lore: "고대 유적의 태엽이 다시 돌아간다. 스스로 움직이는 인형들이 일제히 고개를 든다.",
    lv: [
      {"cost": 4, "atk": 1, "hp": 4, "kw": [], "entry": [{"op": "summonToken", "token": "tok_gear", "count": 1}], "turnAtkGrow": 1, "text": "등장: 빈 칸에 2/2 기계 병사 1명 소환. 매 내 턴 시작 시 공격력 +1.", "def": 1},
      {"cost": 5, "atk": 2, "hp": 5, "kw": [], "entry": [{"op": "summonToken", "token": "tok_gear2", "count": 1}], "turnAtkGrow": 1, "text": "등장: 빈 칸에 3/3 기계 병사 1명 소환. 매 내 턴 시작 시 공격력 +1.", "def": 1},
      {"cost": 6, "atk": 3, "hp": 6, "kw": [], "entry": [{"op": "summonToken", "token": "tok_gear3", "count": 1}], "turnAtkGrow": 2, "text": "등장: 빈 칸에 4/4 강철 골렘 1명 소환. 매 내 턴 시작 시 공격력 +2.", "def": 2}
    ]
  });
  C.push({
    id: 'm_lightning_servant', name: '번개의 하수인', attr: 'M', type: 'creature', rarity: 'epic', pack: 'G1',
    lore: "작은 번개가 스스로 걸어 다닌다. 지나가는 길마다 머리카락이 곤두선다.",
    lv: [
      {"cost": 4, "atk": 0, "hp": 3, "kw": [], "turnRandomEnemy": 2, "text": "매 내 턴 시작 시 무작위 적 크리처 1명에게 2 피해.", "def": 0},
      {"cost": 5, "atk": 1, "hp": 4, "kw": [], "turnRandomEnemy": 3, "text": "매 내 턴 시작 시 무작위 적 크리처 1명에게 3 피해.", "def": 0},
      {"cost": 6, "atk": 1, "hp": 6, "kw": ["mres:1"], "turnRandomEnemy": 4, "text": "마법 내성 1. 매 내 턴 시작 시 무작위 적 크리처 1명에게 4 피해.", "def": 0}
    ]
  });
  C.push({
    id: 'm_thunder', name: '썬더', attr: 'M', type: 'spell', rarity: 'epic', pack: 'G1',
    lore: "하늘에서 내리꽂는 번개 한 줄기. 번쩍임은 언제나 여분을 남긴다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "지정 적 크리처에게 4 피해, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "지정 적 크리처에게 5 피해, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 7}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "지정 적 크리처에게 7 피해, 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_mana_thief', name: '마나 도둑', attr: 'M', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "마력의 냄새를 맡으면 사라진 마나가 어디로 갔는지 단번에 안다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 1, "kw": [], "entry": [{"op": "drainEnemyRes", "v": 1}, {"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 상대 자원 1 감소, 마나 +1.", "def": 0},
      {"cost": 3, "atk": 3, "hp": 1, "kw": [], "entry": [{"op": "drainEnemyRes", "v": 1}, {"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 상대 자원 1 감소, 마나 +1.", "def": 0},
      {"cost": 4, "atk": 4, "hp": 2, "kw": [], "entry": [{"op": "drainEnemyRes", "v": 2}, {"op": "addRes", "attr": "M", "v": 2}], "text": "등장: 상대 자원 2 감소, 마나 +2.", "def": 0}
    ]
  });
  C.push({
    id: 'm_water_servant', name: '물의 하수인', attr: 'M', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "물방울이 뭉쳐 사람 모양이 되었다. 맞을수록 단단해지는 것이 신기하다.",
    evolveOnHeroLevel: 3, evolveTo: 'm_merfolk_seris',
    lv: [
      {"cost": 1, "atk": 1, "hp": 1, "kw": [], "turnDefGrow": 1, "text": "매 내 턴 시작 시 방어력 +1.", "def": 1},
      {"cost": 2, "atk": 2, "hp": 3, "kw": [], "turnDefGrow": 1, "text": "매 내 턴 시작 시 방어력 +1.", "def": 1},
      {"cost": 3, "atk": 2, "hp": 5, "kw": [], "turnDefGrow": 1, "text": "매 내 턴 시작 시 방어력 +1.", "def": 2}
    ]
  });
  // --- 빛(L) — 기계룡:티라녹 · 쌍검의 자르크 · 천사:미카 · 성직자 · 방패병 ---
  C.push({
    id: 'l_machine_dragon_tiranok', name: '기계룡:티라녹', attr: 'L', type: 'creature', rarity: 'epic', pack: 'G4',
    lore: "강철 비늘을 단 기계룡. 적의 기세를 읽고, 읽을수록 더 단단해진다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 4, "kw": [], "turnAtkGrow": 1, "turnDefGrow": 1, "text": "매 내 턴 시작 시 공격력 +1, 방어력 +1.", "def": 1},
      {"cost": 5, "atk": 4, "hp": 6, "kw": [], "turnAtkGrow": 1, "turnDefGrow": 1, "text": "매 내 턴 시작 시 공격력 +1, 방어력 +1.", "def": 1},
      {"cost": 7, "atk": 5, "hp": 8, "kw": [], "turnAtkGrow": 2, "turnDefGrow": 1, "text": "매 내 턴 시작 시 공격력 +2, 방어력 +1.", "def": 2}
    ]
  });
  C.push({
    id: 'l_twinblade_zark', name: '쌍검의 자르크', attr: 'L', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "두 자루의 검을 역수로 쥐고 두 번 벤다. 첫 번째는 빗나가도 두 번째는 반드시 꽂힌다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 3, "kw": [], "doubleStrike": true, "text": "2회 공격.", "def": 0},
      {"cost": 4, "atk": 3, "hp": 4, "kw": [], "doubleStrike": true, "text": "2회 공격.", "def": 0},
      {"cost": 5, "atk": 4, "hp": 5, "kw": [], "doubleStrike": true, "text": "2회 공격.", "def": 0}
    ]
  });
  C.push({
    id: 'l_angel_mika', name: '천사:미카', attr: 'L', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "짧은 날개를 가진 천사. 쓰러지면서도 무덤 속의 동료를 손짓해 불러낸다.",
    evolveOnHeroLevel: 3, evolveTo: 'l_angel',
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "kw": [], "death": [{"op": "recallRandom", "n": 1}], "text": "유언: 내 묘지에서 무작위 카드 1장을 손패로.", "def": 0},
      {"cost": 4, "atk": 3, "hp": 5, "kw": [], "death": [{"op": "recallRandom", "n": 1}], "text": "유언: 내 묘지에서 무작위 카드 1장을 손패로.", "def": 0},
      {"cost": 5, "atk": 4, "hp": 7, "kw": [], "death": [{"op": "recallRandom", "n": 2}, {"op": "healHero", "v": 2}], "text": "유언: 내 묘지에서 무작위 카드 2장을 손패로, 내 영웅 2 회복.", "def": 0}
    ]
  });
  C.push({
    id: 'l_priest_light', name: '성직자', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "매일 새벽 촛불을 밝힌다. 그 불빛 곁에서 상처는 조금씩 낫는다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 2, "kw": [], "turnRes": {"attr": "L", "v": 1}, "text": "매 내 턴 시작 시 빛 +1.", "def": 0},
      {"cost": 3, "atk": 1, "hp": 4, "kw": [], "turnRes": {"attr": "L", "v": 1}, "text": "매 내 턴 시작 시 빛 +1.", "def": 0},
      {"cost": 4, "atk": 2, "hp": 5, "kw": [], "turnRes": {"attr": "L", "v": 1}, "turnHealHero": 1, "text": "매 내 턴 시작 시 빛 +1, 내 영웅 1 회복.", "def": 0}
    ]
  });
  C.push({
    id: 'l_shield_soldier', name: '방패병', attr: 'L', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "“뒤로 물러서지 않는다.” 방패를 맞댄 채 그가 외치면 옆의 동료도 대열을 굳힌다.",
    evolveOnHeroLevel: 2, evolveTo: 'l_paladin_light',
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "kw": ["guard"], "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 1}], "text": "수호. 등장: 내 크리처 모두 방어력 +1.", "def": 1},
      {"cost": 3, "atk": 2, "hp": 4, "kw": ["guard"], "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 1}], "text": "수호. 등장: 내 크리처 모두 방어력 +1.", "def": 2},
      {"cost": 4, "atk": 3, "hp": 6, "kw": ["guard"], "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 2}], "text": "수호. 등장: 내 크리처 모두 방어력 +2.", "def": 2}
    ]
  });
  // --- 어둠(D) — 좀비 드래곤 · 뱀파이어 고블린 · 유령 소환 · 좀비 · 복수의 화살 ---
  C.push({
    id: 'd_zombie_dragon', name: '좀비 드래곤', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G1',
    lore: "썩어 가는 날개로도 하늘을 난다. 죽음조차 그를 멈추지 못한다.",
    lv: [
      {"cost": 5, "atk": 5, "hp": 5, "kw": ["reborn:3"], "text": "부활 3.", "def": 0},
      {"cost": 6, "atk": 7, "hp": 7, "kw": ["reborn:4"], "text": "부활 4.", "def": 0},
      {"cost": 8, "atk": 9, "hp": 9, "kw": ["reborn:5", "pierce"], "text": "부활 5, 관통.", "def": 0}
    ]
  });
  C.push({
    id: 'd_vampire_goblin', name: '뱀파이어 고블린', attr: 'D', type: 'creature', rarity: 'rare', pack: 'G4',
    lore: "고블린이면서 뱀파이어가 된 기묘한 존재. 피를 갈구하는 이빨은 아주 날카롭다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 2, "kw": ["vamp", "regen:1"], "text": "흡혈, 재생 1.", "def": 0},
      {"cost": 3, "atk": 3, "hp": 3, "kw": ["vamp", "regen:1"], "text": "흡혈, 재생 1.", "def": 0},
      {"cost": 4, "atk": 4, "hp": 4, "kw": ["vamp", "regen:2"], "text": "흡혈, 재생 2.", "def": 0}
    ]
  });
  C.push({
    id: 'd_ghost_summon', name: '유령 소환', attr: 'D', type: 'spell', rarity: 'rare', pack: 'G1',
    lore: "묘지에서 울리는 만가. 부른 자의 손짓에 망령들이 일제히 고개를 든다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "summonToken", "token": "tok_wraith", "count": 1}], "text": "빈 칸에 3/2 망령 1명 소환."},
      {"cost": 4, "target": "none", "eff": [{"op": "summonToken", "token": "tok_wraith", "count": 2}], "text": "빈 칸에 3/2 망령 2명 소환."},
      {"cost": 5, "target": "none", "eff": [{"op": "summonToken", "token": "tok_wraith", "count": 3}], "text": "빈 칸에 3/2 망령 3명 소환."}
    ]
  });
  C.push({
    id: 'd_zombie', name: '좀비', attr: 'D', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "쓰러뜨려도, 불태워도, 조금 있으면 다시 일어난다. 고약한 것은 그것뿐이 아니다.",
    evolveOnHeroLevel: 3, evolveTo: 'd_zombie_dragon',
    lv: [
      {"cost": 2, "atk": 2, "hp": 2, "kw": ["reborn:1"], "text": "부활 1.", "def": 0},
      {"cost": 3, "atk": 3, "hp": 3, "kw": ["reborn:2"], "text": "부활 2.", "def": 0},
      {"cost": 4, "atk": 4, "hp": 4, "kw": ["reborn:2"], "text": "부활 2.", "def": 0}
    ]
  });
  C.push({
    id: 'd_arrow_revenge', name: '복수의 화살', attr: 'D', type: 'spell', rarity: 'common', pack: 'G1',
    lore: "무덤 속에서 날아온 검은 화살. 원한이 깊을수록 더 아프게 꽂힌다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "dmgEnemyHero", "v": 2}], "text": "상대 영웅에게 2 피해."},
      {"cost": 2, "target": "none", "eff": [{"op": "dmgEnemyHero", "v": 3}], "text": "상대 영웅에게 3 피해."},
      {"cost": 3, "target": "none", "eff": [{"op": "dmgEnemyHero", "v": 4}], "text": "상대 영웅에게 4 피해."}
    ]
  });
  // --- 자연(N) — 그랜드엘프:이쉴라 · 뿔멧돼지 · 생명의 정원 · 지진 · 자연의 분노 ---
  C.push({
    id: 'n_grandelf_ishla', name: '그랜드엘프:이쉴라', attr: 'N', type: 'creature', rarity: 'rare', pack: 'G3',
    lore: "숲의 대엘프. 동료들이 함께 서 있는 한, 상처는 다시 아문다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "kw": ["regen:1"], "text": "재생 1.", "def": 0},
      {"cost": 4, "atk": 3, "hp": 6, "kw": ["regen:2"], "text": "재생 2.", "def": 0},
      {"cost": 5, "atk": 4, "hp": 8, "kw": ["regen:2", "mres:1"], "text": "재생 2, 마법 내성 1.", "def": 0}
    ]
  });
  C.push({
    id: 'n_horn_boar', name: '뿔멧돼지', attr: 'N', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "들이받고 남은 기세로 앞의 적까지 밀어낸다. 뿔은 구부러지지 않는다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 2, "kw": ["pierce"], "text": "관통.", "def": 0},
      {"cost": 3, "atk": 3, "hp": 3, "kw": ["pierce"], "text": "관통.", "def": 0},
      {"cost": 4, "atk": 4, "hp": 5, "kw": ["pierce"], "text": "관통.", "def": 0}
    ]
  });
  C.push({
    id: 'n_lifegarden', name: '생명의 정원', attr: 'N', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "풀 한 포기 없는 땅에서도 새싹이 돋아난다. 이 정원에 서 있으면 자연이 함께 호흡한다.",
    lv: [
      {"cost": 1, "atk": 0, "hp": 2, "kw": [], "turnRes": {"attr": "N", "v": 1}, "text": "매 내 턴 시작 시 자연 +1.", "def": 0},
      {"cost": 2, "atk": 0, "hp": 3, "kw": [], "turnRes": {"attr": "N", "v": 1}, "text": "매 내 턴 시작 시 자연 +1.", "def": 0},
      {"cost": 3, "atk": 1, "hp": 4, "kw": [], "turnRes": {"attr": "N", "v": 2}, "text": "매 내 턴 시작 시 자연 +2.", "def": 0}
    ]
  });
  C.push({
    id: 'n_earthquake', name: '지진', attr: 'N', type: 'spell', rarity: 'rare', pack: 'G1',
    lore: "대지가 뒤틀리며 갈라진다. 발을 붙였던 모든 것이 함께 흔들린다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}], "text": "모든 적 크리처에게 2 피해."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}], "text": "모든 적 크리처에게 3 피해."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}], "text": "모든 적 크리처에게 4 피해."}
    ]
  });
  C.push({
    id: 'n_nature_fury', name: '자연의 분노', attr: 'N', type: 'spell', rarity: 'epic', pack: 'G2',
    lore: "숲이 분노를 삼킨다. 모든 나무와 짐승이 한목소리로 포효한다.",
    lv: [
      {"cost": 5, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 2, "hp": 2}], "text": "내 크리처 모두 +2/+2."},
      {"cost": 6, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 2, "hp": 2}], "text": "내 크리처 모두 +2/+2."},
      {"cost": 7, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 3, "hp": 3}], "text": "내 크리처 모두 +3/+3."}
    ]
  });
  // ============ 🃏 v41 원작 마비노기 듀얼 4차(마지막) 25종 (210 → 235장 · 원작 100장 완주!) ============
  // 원작 「마비노기 듀얼」 실제 카드 100장 설계(v38_original_100.json) 중 마지막 4차 배치 — 속성당 5장 (G5·M5·L5·D5·N5)
  // 희귀도: common 20 · rare 4 · epic 1 · legend 0 · 배치 id 목록은 work/v41_batch4_ids.json (v38 25 + v39 25 + v40 25 + v41 25 = 100장 완주)
  // 신규 엔진 훅·토큰 없음 — 기존 op(dmgChosen·chain·dmgAllEnemy·addRes·drainEnemyRes·summonToken·healAllAllyCreatures·healHero) + v24/v37 패시브 훅(turnRes·death) + 기존 토큰(tok_guard/tok_guard2/tok_guard3) 사용
  // --- 골드(G) — 고블린 · 새총 · 마나 물약 · 드래곤 폭격-동쪽 · 드래곤 라이더 폭격 ---
  C.push({
    id: 'g_goblin', name: '고블린', attr: 'G', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "에린의 길가 어디서나 굴러다니는 못된 장난꾼. 떼로 몰리면 꽤 성가시다.",
    evolveOnHeroLevel: 2, evolveTo: 'g_goblin_ten',
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "kw": [], "text": "—", "def": 0},
      {"cost": 2, "atk": 3, "hp": 4, "kw": [], "text": "—", "def": 0},
      {"cost": 3, "atk": 5, "hp": 6, "kw": [], "text": "—", "def": 0}
    ]
  });
  C.push({
    id: 'g_slingshot', name: '새총', attr: 'G', type: 'spell', rarity: 'common', pack: 'G1',
    lore: "동전 한 닢짜리 무기지만, 눈에 맞으면 이야기가 달라진다.",
    lv: [
      {"cost": 1, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2}], "text": "적 크리처 1명에게 2 피해."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}], "text": "적 크리처 1명에게 3 피해."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5}], "text": "적 크리처 1명에게 5 피해."}
    ]
  });
  C.push({
    id: 'g_mana_potion', name: '마나 물약', attr: 'G', type: 'spell', rarity: 'common', pack: 'G1',
    lore: "골드를 마나로 바꿔 주는 싸구려 약병. 목 넘김이 좀 거칠다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 1}], "text": "마나 +1."},
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 2}], "text": "마나 +2."},
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 3}], "text": "마나 +3."}
    ]
  });
  C.push({
    id: 'g_dragon_bombing', name: '드래곤 폭격-동쪽', attr: 'G', type: 'spell', rarity: 'rare', pack: 'G1',
    lore: "하늘에서 그림자가 드리우면, 오른쪽부터 차례로 불길이 번진다.",
    lv: [
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "chain", "v": 4, "v2": 2}], "text": "지정 적 크리처에게 4 피해, 양옆 적 크리처에게 2 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "chain", "v": 6, "v2": 3}], "text": "지정 적 크리처에게 6 피해, 양옆 적 크리처에게 3 피해."},
      {"cost": 6, "target": "enemyCreature", "eff": [{"op": "chain", "v": 8, "v2": 4}], "text": "지정 적 크리처에게 8 피해, 양옆 적 크리처에게 4 피해."}
    ]
  });
  C.push({
    id: 'g_dragon_rider_bombing', name: '드래곤 라이더 폭격', attr: 'G', type: 'spell', rarity: 'epic', pack: 'G2',
    lore: "드래곤 기수들이 하늘을 가로지르며 불화살을 쏟아 붓는다. 쏟아내는 것은 금화만이 아니다.",
    lv: [
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}], "text": "모든 적 크리처에게 3 피해."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}], "text": "모든 적 크리처에게 4 피해."},
      {"cost": 7, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 5}], "text": "모든 적 크리처에게 5 피해."}
    ]
  });
  // --- 마나(M) — 블랙 스피리트 · 푸른 달빛 우물 · 골렘 · 파이어볼트 · 파이어월 ---
  C.push({
    id: 'm_black_spirit', name: '블랙 스피리트', attr: 'M', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "그림자에 깃든 작은 악령. 얕보면 한 방에 무언가를 잃는다.",
    evolveOnHeroLevel: 3, evolveTo: 'm_soul_reaper_fraus',
    lv: [
      {"cost": 1, "atk": 2, "hp": 1, "kw": [], "text": "—", "def": 0},
      {"cost": 2, "atk": 3, "hp": 2, "kw": [], "text": "—", "def": 0},
      {"cost": 3, "atk": 4, "hp": 4, "kw": [], "text": "—", "def": 0}
    ]
  });
  C.push({
    id: 'm_blue_moon_well', name: '푸른 달빛 우물', attr: 'M', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "밤마다 푸른 달빛이 고여 오른다. 한 모금 마시면 마력이 샘솟는다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 3, "kw": [], "turnRes": {"attr": "M", "v": 1}, "text": "매 내 턴 시작 시 마나 +1.", "def": 0},
      {"cost": 3, "atk": 0, "hp": 4, "kw": [], "turnRes": {"attr": "M", "v": 1}, "text": "매 내 턴 시작 시 마나 +1.", "def": 0},
      {"cost": 4, "atk": 0, "hp": 5, "kw": [], "turnRes": {"attr": "M", "v": 2}, "text": "매 내 턴 시작 시 마나 +2.", "def": 0}
    ]
  });
  C.push({
    id: 'm_golem', name: '골렘', attr: 'M', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "돌과 흙이 스스로 일어선 것이다. 느리지만 묵직하게 길을 막아선다.",
    evolveOnHeroLevel: 2, evolveTo: 'm_stone_golem',
    lv: [
      {"cost": 4, "atk": 2, "hp": 6, "kw": [], "text": "—", "def": 1},
      {"cost": 5, "atk": 3, "hp": 8, "kw": [], "text": "—", "def": 1},
      {"cost": 6, "atk": 4, "hp": 10, "kw": [], "text": "—", "def": 2}
    ]
  });
  C.push({
    id: 'm_firebolt', name: '파이어볼트', attr: 'M', type: 'spell', rarity: 'common', pack: 'G1',
    lore: "손끝에서 튀어나온 작은 불덩이. 크기는 작아도 화상은 깊다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}], "text": "적 크리처 1명에게 3 피해."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}], "text": "적 크리처 1명에게 4 피해."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5}], "text": "적 크리처 1명에게 5 피해."}
    ]
  });
  C.push({
    id: 'm_firewall', name: '파이어월', attr: 'M', type: 'spell', rarity: 'rare', pack: 'G1',
    lore: "불길이 전장을 가로질러 벽이 된다. 넘으려는 자는 먼저 타야 한다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}], "text": "모든 적 크리처에게 2 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}], "text": "모든 적 크리처에게 3 피해."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}], "text": "모든 적 크리처에게 4 피해."}
    ]
  });
  // --- 빛(L) — 시민 · 천사 · 홀리 미사일 · 세금 · 방벽 건설 ---
  C.push({
    id: 'l_citizen', name: '시민', attr: 'L', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "평범한 마을 사람. 마지막 숨이 떨어지는 순간에도 손에 든 횃불을 놓지 않는다.",
    evolveOnHeroLevel: 2, evolveTo: 'l_knight',
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "kw": [], "death": [{"op": "addRes", "attr": "L", "v": 1}], "text": "유언: 빛 +1.", "def": 0},
      {"cost": 2, "atk": 2, "hp": 3, "kw": [], "death": [{"op": "addRes", "attr": "L", "v": 1}], "text": "유언: 빛 +1.", "def": 0},
      {"cost": 3, "atk": 3, "hp": 4, "kw": [], "death": [{"op": "addRes", "attr": "L", "v": 2}], "text": "유언: 빛 +2.", "def": 0}
    ]
  });
  C.push({
    id: 'l_angel_basic', name: '천사', attr: 'L', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "하늘에서 내려온 작은 사자. 그가 지나간 자리에는 따뜻한 바람이 남는다.",
    evolveOnHeroLevel: 2, evolveTo: 'l_angel_mika',
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "kw": [], "entry": [{"op": "healAllAllyCreatures", "v": 1}], "text": "등장: 내 크리처 모두 1 회복.", "def": 0},
      {"cost": 3, "atk": 2, "hp": 4, "kw": [], "entry": [{"op": "healAllAllyCreatures", "v": 2}], "text": "등장: 내 크리처 모두 2 회복.", "def": 0},
      {"cost": 4, "atk": 2, "hp": 5, "kw": [], "entry": [{"op": "healAllAllyCreatures", "v": 2}, {"op": "healHero", "v": 1}], "text": "등장: 내 크리처 모두 2 회복, 내 영웅 1 회복.", "def": 0}
    ]
  });
  C.push({
    id: 'l_holy_missile', name: '홀리 미사일', attr: 'L', type: 'spell', rarity: 'common', pack: 'G1',
    lore: "축복이 담긴 빛줄기가 날아간다. 어둠에 깃든 자에게는 더 아프게 스민다.",
    lv: [
      {"cost": 1, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2}], "text": "적 크리처 1명에게 2 피해."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}], "text": "적 크리처 1명에게 3 피해."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}], "text": "적 크리처 1명에게 4 피해."}
    ]
  });
  C.push({
    id: 'l_tax', name: '세금', attr: 'L', type: 'spell', rarity: 'common', pack: 'G1',
    lore: "왕국이 세금을 걷는다. 조금은 영주에게, 조금은 수도원으로.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 1}, {"op": "addRes", "attr": "G", "v": 1}, {"op": "addRes", "attr": "L", "v": 1}], "text": "상대 자원 1 감소, 골드 +1, 빛 +1."},
      {"cost": 2, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 1}, {"op": "addRes", "attr": "G", "v": 1}, {"op": "addRes", "attr": "L", "v": 2}], "text": "상대 자원 1 감소, 골드 +1, 빛 +2."},
      {"cost": 3, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 2}, {"op": "addRes", "attr": "G", "v": 1}, {"op": "addRes", "attr": "L", "v": 2}], "text": "상대 자원 2 감소, 골드 +1, 빛 +2."}
    ]
  });
  C.push({
    id: 'l_barricade', name: '방벽 건설', attr: 'L', type: 'spell', rarity: 'rare', pack: 'G1',
    lore: "망치 소리가 잦아들면 단단한 방벽이 전장을 가른다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "summonToken", "token": "tok_guard", "count": 1}], "text": "빈 칸에 1/2 경비병 1명 소환."},
      {"cost": 2, "target": "none", "eff": [{"op": "summonToken", "token": "tok_guard2", "count": 1}], "text": "빈 칸에 2/2 경비병 1명 소환."},
      {"cost": 3, "target": "none", "eff": [{"op": "summonToken", "token": "tok_guard3", "count": 1}], "text": "빈 칸에 3/3 황금 경비병 1명 소환."}
    ]
  });
  // --- 어둠(D) — 스켈레톤 · 검은 고양이 · 공동묘지 · 리자드맨 · 죽음의 구름 ---
  C.push({
    id: 'd_skeleton_unit', name: '스켈레톤', attr: 'D', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "저장고에서 굴러나온 뼈가 스스로 일어섰다. 묻지도 따지지도 않고 검을 든다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "kw": [], "text": "—", "def": 0},
      {"cost": 2, "atk": 3, "hp": 3, "kw": [], "text": "—", "def": 0},
      {"cost": 3, "atk": 4, "hp": 4, "kw": [], "text": "—", "def": 0}
    ]
  });
  C.push({
    id: 'd_black_cat', name: '검은 고양이', attr: 'D', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "공동묘지를 어슬렁거린다. 높은 곳에서 내려다보는 노란 눈빛이 묘하게 어둠을 부른다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "kw": [], "turnRes": {"attr": "D", "v": 1}, "text": "매 내 턴 시작 시 어둠 +1.", "def": 0},
      {"cost": 2, "atk": 2, "hp": 3, "kw": [], "turnRes": {"attr": "D", "v": 1}, "text": "매 내 턴 시작 시 어둠 +1.", "def": 0},
      {"cost": 3, "atk": 3, "hp": 4, "kw": [], "turnRes": {"attr": "D", "v": 2}, "text": "매 내 턴 시작 시 어둠 +2.", "def": 0}
    ]
  });
  C.push({
    id: 'd_graveyard', name: '공동묘지', attr: 'D', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "십자가가 빼곡한 언덕. 밤이 깊을수록 흙 밑에서 속삭임이 잦아든다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 4, "kw": [], "turnRes": {"attr": "D", "v": 1}, "text": "매 내 턴 시작 시 어둠 +1.", "def": 0},
      {"cost": 3, "atk": 0, "hp": 6, "kw": [], "turnRes": {"attr": "D", "v": 1}, "text": "매 내 턴 시작 시 어둠 +1.", "def": 0},
      {"cost": 4, "atk": 0, "hp": 8, "kw": [], "turnRes": {"attr": "D", "v": 2}, "text": "매 내 턴 시작 시 어둠 +2.", "def": 0}
    ]
  });
  C.push({
    id: 'd_lizardman', name: '리자드맨', attr: 'D', type: 'creature', rarity: 'common', pack: 'G3',
    lore: "늪지대의 비늘 인간. 무리 지어 몰려오면 대열이 순식간에 무너진다.",
    evolveOnHeroLevel: 2, evolveTo: 'd_lizard_jindairo',
    lv: [
      {"cost": 2, "atk": 2, "hp": 2, "kw": [], "text": "—", "def": 0},
      {"cost": 3, "atk": 3, "hp": 3, "kw": [], "text": "—", "def": 0},
      {"cost": 4, "atk": 4, "hp": 5, "kw": [], "text": "—", "def": 0}
    ]
  });
  C.push({
    id: 'd_death_cloud', name: '죽음의 구름', attr: 'D', type: 'spell', rarity: 'common', pack: 'G1',
    lore: "검은 안개가 전장을 뒤덮는다. 숨을 쉴 때마다 생기가 빠져나간다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}], "text": "모든 적 크리처에게 2 피해."},
      {"cost": 3, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}], "text": "모든 적 크리처에게 3 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}], "text": "모든 적 크리처에게 4 피해."}
    ]
  });
  // --- 자연(N) — 여우 · 엘프 · 사냥개 · 통나무 함정 · 사냥 ---
  C.push({
    id: 'n_fox', name: '여우', attr: 'N', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "눈보다 빠르게 숲을 가른다. 가만히 있어도 꼬리 끝이 아른거린다.",
    evolveOnHeroLevel: 2, evolveTo: 'n_druid',
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "kw": [], "text": "—", "def": 0},
      {"cost": 2, "atk": 3, "hp": 3, "kw": [], "text": "—", "def": 0},
      {"cost": 3, "atk": 4, "hp": 5, "kw": [], "text": "—", "def": 0}
    ]
  });
  C.push({
    id: 'n_elf', name: '엘프', attr: 'N', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "숲의 가호를 받은 종족. 겉보기보다 훨씬 질기다.",
    evolveOnHeroLevel: 3, evolveTo: 'n_elf_knight',
    lv: [
      {"cost": 1, "atk": 1, "hp": 3, "kw": [], "text": "—", "def": 0},
      {"cost": 2, "atk": 2, "hp": 5, "kw": [], "text": "—", "def": 0},
      {"cost": 3, "atk": 3, "hp": 7, "kw": [], "text": "—", "def": 0}
    ]
  });
  C.push({
    id: 'n_hound', name: '사냥개', attr: 'N', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "주인의 한마디에 곧바로 달려 나간다. 사냥감의 앞자리를 노리는 영리한 사냥개.",
    evolveOnHeroLevel: 2, evolveTo: 'n_wolf_perry',
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "kw": [], "text": "—", "def": 0},
      {"cost": 2, "atk": 3, "hp": 4, "kw": [], "text": "—", "def": 0},
      {"cost": 3, "atk": 4, "hp": 5, "kw": [], "text": "—", "def": 0}
    ]
  });
  C.push({
    id: 'n_logtrap', name: '통나무 함정', attr: 'N', type: 'spell', rarity: 'common', pack: 'G1',
    lore: "숲길에 쌓아 둔 통나무 한 줌. 한 번 굴러가면 멈추지 않는다.",
    lv: [
      {"cost": 1, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2}], "text": "적 크리처 1명에게 2 피해."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}], "text": "적 크리처 1명에게 3 피해."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5}], "text": "적 크리처 1명에게 5 피해."}
    ]
  });
  C.push({
    id: 'n_hunt', name: '사냥', attr: 'N', type: 'spell', rarity: 'rare', pack: 'G1',
    lore: "날카로운 화살 한 발로 끝낸다. 고립된 먹잇감에게는 더 치명적이다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}], "text": "적 크리처 1명에게 3 피해."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}], "text": "적 크리처 1명에게 4 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 6}], "text": "적 크리처 1명에게 6 피해."}
    ]
  });
  // ============ 🌟 v42 태초~일반 25종 (235 → 260장 · 경량 애니풍 · v42~v45 설계 100장 중 배치1) ============
  // 원작풍 100장 설계(v42_next_100.json) 중 배치1 — 속성당 5장 (G5·M5·L5·D5·N5), 크리처 17 + 주문 8
  // 희귀도: 태초 1 · 신화 2 · 전설 4 · 영웅급 6 · 희귀 6 · 일반 6 · 배치 id 목록은 work/v42_batch1_ids.json
  // 신규 엔진 훅·토큰 없음 — 기존 op + 기존 패시브 훅(turnAtkGrow·turnDefGrow·attackBuff·onEnemyDeath·death·turnRandomEnemy·spellTrigger·ignoreDef·turnAoeEnemy·turnHealHero·turnRes) + 기존 토큰(tok_wraith) 사용
  // --- 골드(G) — 타르카 · 바바리안 여왕:샤샤 · 전사 루에리 · 드릴 미사일 · 매복 ---
  C.push({
    id: 'g_tarka', name: '타르카', attr: 'G', type: 'creature', rarity: 'primordial', pack: 'G4',
    lore: "찬란한 황금 갑주의 투신. 옆자리에 대지의 투신 슈르카가 서면 두 사람의 영혼이 하나로 타오른다.",
    lv: [
      {"cost": 5, "atk": 7, "hp": 9, "def": 2, "kw": ["pierce"], "turnAtkGrow": 1, "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 1}, {"op": "addRes", "attr": "G", "v": 1}], "text": "관통. 매 내 턴 시작 시 공격력 +1. 등장: 내 크리처 모두 +1/+1, 골드 +1."},
      {"cost": 6, "atk": 10, "hp": 12, "def": 3, "kw": ["pierce", "guard"], "turnAtkGrow": 1, "turnDefGrow": 1, "entry": [{"op": "buffAllAlly", "atk": 2, "hp": 2}, {"op": "addRes", "attr": "G", "v": 1}, {"op": "healHero", "v": 5}], "text": "관통, 수호. 매 내 턴 시작 시 공격력 +1, 방어 +1. 등장: 내 크리처 모두 +2/+2, 골드 +1, 내 영웅 5 회복."},
      {"cost": 7, "atk": 14, "hp": 16, "def": 4, "kw": ["pierce", "guard", "reborn:8"], "turnAtkGrow": 2, "turnDefGrow": 1, "entry": [{"op": "buffAllAlly", "atk": 3, "hp": 3}, {"op": "grantKeywordAllAlly", "kw": "pierce"}, {"op": "addRes", "attr": "G", "v": 2}, {"op": "healHero", "v": 8}], "text": "관통, 수호, 부활 8. 매 내 턴 시작 시 공격력 +2, 방어 +1. 등장: 내 크리처 모두 +3/+3 및 관통 부여, 골드 +2, 내 영웅 8 회복."}
    ]
  });
  C.push({
    id: 'g_queen_shasha', name: '바바리안 여왕:샤샤', attr: 'G', type: 'creature', rarity: 'hero', pack: 'G4',
    lore: "북부 바바리안 부족을 이끄는 붉은 갈기의 여왕. 적의 피가 식을 틈도 없이 그녀의 함성은 동료들의 방패를 단단하게 만든다.",
    lv: [
      {"cost": 2, "atk": 4, "hp": 4, "def": 0, "kw": ["ignoreGuard"], "attackBuff": {"atk": 0, "hp": 1, "def": 1}, "onEnemyDeath": {"res": 1, "heroDmg": 0}, "text": "수호 무시. 공격 시 다른 아군 크리처 +0/+1, 방어 +1. 적 크리처가 죽을 때마다 골드 +1."},
      {"cost": 4, "atk": 6, "hp": 6, "def": 1, "kw": ["ignoreGuard", "pierce"], "attackBuff": {"atk": 1, "hp": 2, "def": 2}, "onEnemyDeath": {"res": 1, "heroDmg": 1}, "text": "수호 무시, 관통. 공격 시 다른 아군 크리처 +1/+2, 방어 +2. 적 크리처가 죽을 때마다 골드 +1, 상대 영웅 1 피해."},
      {"cost": 5, "atk": 9, "hp": 10, "def": 2, "kw": ["ignoreGuard", "pierce", "rush"], "attackBuff": {"atk": 2, "hp": 3, "def": 2}, "onEnemyDeath": {"res": 2, "heroDmg": 2}, "death": [{"op": "addRes", "attr": "G", "v": 1}], "text": "수호 무시, 관통, 속공. 공격 시 다른 아군 크리처 +2/+3, 방어 +2. 적 크리처가 죽을 때마다 골드 +2, 상대 영웅 2 피해. 유언: 골드 +1."}
    ]
  });
  C.push({
    id: 'g_warrior_rueri', name: '전사 루에리', attr: 'G', type: 'creature', rarity: 'legend', pack: 'G1',
    lore: "자신을 단련하는 것을 멈추지 않는 황금 기사. 상처는 그가 서 있는 동안 스스로 아물고, 그가 쌓은 방어는 산처럼 두터워진다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 5, "def": 1, "kw": ["guard", "regen:2"], "turnDefGrow": 1, "text": "수호, 재생 2. 매 내 턴 시작 시 방어 +1."},
      {"cost": 5, "atk": 6, "hp": 8, "def": 2, "kw": ["guard", "regen:3"], "turnDefGrow": 1, "text": "수호, 재생 3. 매 내 턴 시작 시 방어 +1."},
      {"cost": 6, "atk": 8, "hp": 11, "def": 3, "kw": ["guard", "regen:4", "pierce"], "turnDefGrow": 2, "entry": [{"op": "healAllAllyCreatures", "v": 2}, {"op": "addRes", "attr": "G", "v": 1}], "text": "수호, 재생 4, 관통. 매 내 턴 시작 시 방어 +2. 등장: 내 크리처 모두 2 회복, 골드 +1."}
    ]
  });
  C.push({
    id: 'g_drill_missile', name: '드릴 미사일', attr: 'G', type: 'spell', rarity: 'epic', pack: 'G4',
    lore: "회전하며 날아가는 황금빛 드릴탄. 두꺼운 방패도 갑옷도 뚫고 들어간다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4, "ignoreDef": true}], "text": "방어를 무시하고 적 크리처 1명에게 4 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 6, "ignoreDef": true}], "text": "방어를 무시하고 적 크리처 1명에게 6 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 8, "ignoreDef": true}], "text": "방어를 무시하고 적 크리처 1명에게 8 피해."}
    ]
  });
  C.push({
    id: 'g_ambush', name: '매복', attr: 'G', type: 'spell', rarity: 'common', pack: 'G1',
    lore: "풀숲에 숨어 있던 용병들이 일제히 튀어나온다. 빈틈을 노린 기습이다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 1}], "text": "모든 적 크리처에게 1 피해."},
      {"cost": 3, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}], "text": "모든 적 크리처에게 2 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "dmgEnemyHero", "v": 1}], "text": "모든 적 크리처에게 2 피해, 상대 영웅에게 1 피해."}
    ]
  });
  // --- 마나(M) — 영혼강탈자:프라우스 · 눈의 거인 · 닌자:히카루 · 궁극:오로라 프리즘 · 펭귄 ---
  C.push({
    id: 'm_soul_reaper_fraus', name: '영혼강탈자:프라우스', attr: 'M', type: 'creature', rarity: 'hero', pack: 'WNB',
    lore: "망령선의 선장이자 영혼 사냥꾼. 푸른 불꽃이 감긴 낫으로 적의 영혼을 베어 가둔다.",
    lv: [
      {"cost": 2, "atk": 4, "hp": 3, "def": 0, "kw": ["vamp"], "death": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "흡혈. 유언: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 4, "atk": 6, "hp": 5, "def": 1, "kw": ["vamp"], "death": [{"op": "destroyWeakRandomEnemy", "maxAtk": 2}], "text": "흡혈. 유언: 공격력 2 이하의 무작위 적 크리처 1명을 파괴."},
      {"cost": 5, "atk": 9, "hp": 8, "def": 1, "kw": ["vamp", "pierce"], "death": [{"op": "destroyWeakRandomEnemy", "maxAtk": 4}], "text": "흡혈, 관통. 유언: 공격력 4 이하의 무작위 적 크리처 1명을 파괴."}
    ]
  });
  C.push({
    id: 'm_frost_giant', name: '눈의 거인', attr: 'M', type: 'creature', rarity: 'legend', pack: 'G1',
    lore: "빙하 속에서 깨어난 거인. 숨을 내쉴 때마다 눈보라가 일고, 거인이 노려보는 적은 얼음처럼 굳어 버린다.",
    lv: [
      {"cost": 5, "atk": 5, "hp": 7, "def": 2, "kw": ["mres:2"], "turnRandomEnemy": 2, "text": "마법 내성 2. 매 내 턴 시작 시 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 6, "atk": 7, "hp": 9, "def": 2, "kw": ["mres:3"], "turnRandomEnemy": 3, "text": "마법 내성 3. 매 내 턴 시작 시 무작위 적 크리처 1명에게 3 피해."},
      {"cost": 7, "atk": 9, "hp": 11, "def": 3, "kw": ["mres:3", "guard"], "turnRandomEnemy": 4, "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "마법 내성 3, 수호. 매 내 턴 시작 시 무작위 적 크리처 1명에게 4 피해. 등장: 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_ninja_hikaru', name: '닌자:히카루', attr: 'M', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "표창을 다루는 천재 닌자 소년. 마력이 흐르는 순간 그림자에서 튀어나와 적을 찌른다.",
    lv: [
      {"cost": 3, "atk": 4, "hp": 2, "def": 0, "kw": ["rush"], "spellTrigger": {"res": 0, "dmgRandom": 2}, "text": "속공. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 4, "atk": 5, "hp": 3, "def": 0, "kw": ["rush"], "spellTrigger": {"res": 0, "dmgRandom": 3}, "text": "속공. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 3 피해."},
      {"cost": 5, "atk": 7, "hp": 4, "def": 1, "kw": ["rush", "pierce"], "spellTrigger": {"res": 0, "dmgRandom": 4}, "text": "속공, 관통. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 4 피해."}
    ]
  });
  C.push({
    id: 'm_aurora_prism', name: '궁극:오로라 프리즘', attr: 'M', type: 'spell', rarity: 'epic', pack: 'G3',
    lore: "하늘에 오로라 프리즘이 떠오르며 일곱 빛깔 파동이 전장을 휩쓴다. 적에게는 재앙, 아군에게는 축복이 된다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "healAllAllyCreatures", "v": 1}, {"op": "addRes", "attr": "M", "v": 1}], "text": "모든 적 크리처에게 2 피해, 내 모든 크리처 1 회복, 마나 +1."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "healAllAllyCreatures", "v": 2}, {"op": "addRes", "attr": "M", "v": 1}], "text": "모든 적 크리처에게 3 피해, 내 모든 크리처 2 회복, 마나 +1."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}, {"op": "healAllAllyCreatures", "v": 3}, {"op": "addRes", "attr": "M", "v": 2}, {"op": "nextTurnRes", "attr": "M", "v": 1}], "text": "모든 적 크리처에게 4 피해, 내 모든 크리처 3 회복, 마나 +2, 다음 내 턴 시작 시 마나 +1."}
    ]
  });
  C.push({
    id: 'm_penguin', name: '펭귄', attr: 'M', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "뒤뚱뒤뚱 걸어 다니지만, 아군을 지키는 일에는 진심이다.",
    evolveOnHeroLevel: 3, evolveTo: 'm_frost_giant',
    lv: [
      {"cost": 1, "atk": 1, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 1, "hp": 4, "def": 0, "kw": ["guard"], "text": "수호."},
      {"cost": 3, "atk": 2, "hp": 6, "def": 1, "kw": ["guard"], "text": "수호."}
    ]
  });
  // --- 빛(L) — 천사:엘리아 · 필승의 신념 · 사격 명령 · 음유시인 · 음유시인의 노래 ---
  C.push({
    id: 'l_angel_elia', name: '천사:엘리아', attr: 'L', type: 'creature', rarity: 'legend', pack: 'G2',
    lore: "하늘의 기록관을 지키는 천사. 그가 날개를 접을 때마다 잃어버렸던 기억들이 다시 손안에 돌아온다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 5, "def": 1, "kw": ["guard", "mres:1"], "entry": [{"op": "recallRandom", "n": 1}], "death": [{"op": "recallRandom", "n": 1}], "text": "수호, 마법 내성 1. 등장: 내 묘지에서 무작위 카드 1장을 손패로. 유언: 내 묘지에서 무작위 카드 1장을 손패로."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 1, "kw": ["guard", "mres:1"], "entry": [{"op": "recallRandom", "n": 2}], "death": [{"op": "recallRandom", "n": 2}], "text": "수호, 마법 내성 1. 등장: 내 묘지에서 무작위 카드 2장을 손패로. 유언: 내 묘지에서 무작위 카드 2장을 손패로."},
      {"cost": 5, "atk": 4, "hp": 9, "def": 2, "kw": ["guard", "mres:2"], "entry": [{"op": "recallRandom", "n": 2}, {"op": "healHero", "v": 3}], "death": [{"op": "recallRandom", "n": 2}], "text": "수호, 마법 내성 2. 등장: 내 묘지에서 무작위 카드 2장을 손패로, 내 영웅 3 회복. 유언: 내 묘지에서 무작위 카드 2장을 손패로."}
    ]
  });
  C.push({
    id: 'l_conviction', name: '필승의 신념', attr: 'L', type: 'spell', rarity: 'epic', pack: 'G2',
    lore: "빛나는 신념이 검끝에 깃든다. 아군의 무기가 더욱 날카롭고 단단해진다.",
    lv: [
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 3, "hp": 1}], "text": "아군 크리처 1명 +3/+1."},
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 4, "hp": 2}, {"op": "grantKeywordChosenAlly", "kw": "pierce"}], "text": "아군 크리처 1명 +4/+2 및 관통 부여."},
      {"cost": 4, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 6, "hp": 3}, {"op": "grantKeywordChosenAlly", "kw": "pierce"}], "text": "아군 크리처 1명 +6/+3 및 관통 부여."}
    ]
  });
  C.push({
    id: 'l_snipe_order', name: '사격 명령', attr: 'L', type: 'spell', rarity: 'rare', pack: 'G1',
    lore: "일제 사격 명령이 떨어진다. 궁수들의 화살이 적의 요망한 두 곳을 노린다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "적 크리처 1명에게 3 피해, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "적 크리처 1명에게 4 피해, 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "적 크리처 1명에게 5 피해, 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'l_bard', name: '음유시인', attr: 'L', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "가벼운 류트 소리로 전장의 긴장을 풀어 주는 음유시인.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'l_ballad', name: '음유시인의 노래', attr: 'L', type: 'spell', rarity: 'common', pack: 'G4',
    lore: "따스한 노랫가락이 전장에 울려 퍼지면, 아군 모두의 마음에 용기가 샘솟는다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "내 모든 크리처의 공격력 +1."},
      {"cost": 3, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 2, "hp": 0}], "text": "내 모든 크리처의 공격력 +2."},
      {"cost": 5, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 3, "hp": 0}], "text": "내 모든 크리처의 공격력 +3."}
    ]
  });
  // --- 어둠(D) — 암살자 · 리자드맨:진다이로 · 유체이탈 · 스켈레톤 병사 · 정신폭풍 ---
  C.push({
    id: 'd_silent_assassin', name: '암살자', attr: 'D', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "소리 없이 그림자 속을 미끄러지는 암살자. 그의 단검은 어떤 갑옷도 꿰뚫는다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": ["rush"], "ignoreDef": true, "text": "속공, 방어 무시."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": ["rush"], "ignoreDef": true, "text": "속공, 방어 무시."},
      {"cost": 4, "atk": 5, "hp": 5, "def": 1, "kw": ["rush", "ignoreGuard"], "ignoreDef": true, "text": "속공, 수호 무시, 방어 무시."}
    ]
  });
  C.push({
    id: 'd_lizard_jindairo', name: '리자드맨:진다이로', attr: 'D', type: 'creature', rarity: 'rare', pack: 'G3',
    lore: "늪지대의 리자드맨 부족장. 독 안개를 내뿜으며 매 턴 적진을 갉아먹는다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "turnAoeEnemy": 1, "text": "내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 4, "atk": 4, "hp": 5, "def": 0, "kw": [], "turnAoeEnemy": 1, "text": "내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 5, "atk": 5, "hp": 6, "def": 1, "kw": [], "turnAoeEnemy": 2, "text": "내 턴 종료 시 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'd_soul_escape', name: '유체이탈', attr: 'D', type: 'spell', rarity: 'rare', pack: 'G2',
    lore: "적의 혼을 몸에서 끌어내린다. 텅 빈 육체 곁에 푸른 유령이 대신 서게 된다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -4}, {"op": "summonToken", "token": "tok_wraith", "count": 1}], "text": "지정한 적 크리처의 공격력 -4, 빈 칸에 망령(3/2) 1명 소환."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -5}, {"op": "summonToken", "token": "tok_wraith", "count": 1}], "text": "지정한 적 크리처의 공격력 -5, 빈 칸에 망령(3/2) 1명 소환."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -6}, {"op": "dmgChosen", "v": 2}, {"op": "summonToken", "token": "tok_wraith", "count": 1}], "text": "지정한 적 크리처의 공격력 -6과 2 피해, 빈 칸에 망령(3/2) 1명 소환."}
    ]
  });
  C.push({
    id: 'd_skeleton_soldier', name: '스켈레톤 병사', attr: 'D', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "무덤에서 기어 나온 평범한 해골 병사. 녹슨 검을 들었지만 충성심만은 진짜다.",
    evolveOnHeroLevel: 2, evolveTo: 'd_cursed_knight',
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'd_mind_storm', name: '정신폭풍', attr: 'D', type: 'spell', rarity: 'common', pack: 'G1',
    lore: "어둠의 파동이 모두의 정신을 강타한다. 갑옷 따위로는 막을 수 없는 충격이다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 1}], "text": "모든 적 크리처에게 1 피해."},
      {"cost": 3, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}], "text": "모든 적 크리처에게 2 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "dmgEnemyHero", "v": 1}], "text": "모든 적 크리처에게 2 피해, 상대 영웅에게 1 피해."}
    ]
  });
  // --- 자연(N) — 지룡:잔바르 · 엘프 기사 · 그린드래곤 · 독수리 · 그랜드엘프:노르카 ---
  C.push({
    id: 'n_great_dragon_jinbar', name: '지룡:잔바르', attr: 'N', type: 'creature', rarity: 'legend', pack: 'G2',
    lore: "대지의 뿌리에서 태어난 거대한 지룡. 그가 숨을 쉴 때마다 주변에 생명의 기운이 넘쳐난다.",
    lv: [
      {"cost": 6, "atk": 4, "hp": 11, "def": 2, "kw": ["regen:3"], "turnHealHero": 2, "entry": [{"op": "healAllAllyCreatures", "v": 2}], "text": "재생 3. 매 내 턴 시작 시 내 영웅 2 회복. 등장: 내 크리처 모두 2 회복."},
      {"cost": 7, "atk": 6, "hp": 14, "def": 3, "kw": ["regen:4"], "turnHealHero": 2, "entry": [{"op": "healAllAllyCreatures", "v": 3}], "text": "재생 4. 매 내 턴 시작 시 내 영웅 2 회복. 등장: 내 크리처 모두 3 회복."},
      {"cost": 8, "atk": 8, "hp": 17, "def": 4, "kw": ["regen:5", "guard"], "turnHealHero": 3, "entry": [{"op": "healAllAllyCreatures", "v": 4}], "text": "재생 5, 수호. 매 내 턴 시작 시 내 영웅 3 회복. 등장: 내 크리처 모두 4 회복."}
    ]
  });
  C.push({
    id: 'n_elf_knight', name: '엘프 기사', attr: 'N', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "숲의 수호를 맹세한 엘프 기사. 그가 검을 들면 숲의 모두가 함께 싸운다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 1, "kw": ["guard"], "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "수호. 등장: 내 크리처 모두 +1/+1."},
      {"cost": 4, "atk": 4, "hp": 5, "def": 1, "kw": ["guard"], "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 2}, {"op": "addRes", "attr": "N", "v": 1}], "text": "수호. 등장: 내 크리처 모두 +1/+2, 자연 +1."},
      {"cost": 5, "atk": 5, "hp": 7, "def": 2, "kw": ["guard", "pierce"], "entry": [{"op": "buffAllAlly", "atk": 2, "hp": 2}, {"op": "addRes", "attr": "N", "v": 1}], "text": "수호, 관통. 등장: 내 크리처 모두 +2/+2, 자연 +1."}
    ]
  });
  C.push({
    id: 'n_green_dragon', name: '그린드래곤', attr: 'N', type: 'creature', rarity: 'epic', pack: 'G1',
    lore: "온몸이 이끼와 덩굴로 덮인 초록빛 드래곤. 그가 포효하면 숲 전체가 기운을 얻는다.",
    lv: [
      {"cost": 5, "atk": 5, "hp": 6, "def": 2, "kw": ["regen:2"], "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 1}], "text": "재생 2. 등장: 내 크리처 모두 +0/+1."},
      {"cost": 6, "atk": 6, "hp": 8, "def": 2, "kw": ["regen:2"], "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 2}], "text": "재생 2. 등장: 내 크리처 모두 +0/+2."},
      {"cost": 7, "atk": 8, "hp": 10, "def": 3, "kw": ["regen:3", "pierce"], "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 2}], "text": "재생 3, 관통. 등장: 내 크리처 모두 +1/+2."}
    ]
  });
  C.push({
    id: 'n_eagle', name: '독수리', attr: 'N', type: 'creature', rarity: 'rare', pack: 'G2',
    lore: "푸른 하늘을 가르는 독수리. 날카로운 발톱으로 적의 급소를 노린다.",
    evolveOnHeroLevel: 2, evolveTo: 'n_hawk',
    lv: [
      {"cost": 3, "atk": 3, "hp": 2, "def": 0, "kw": ["rush"], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "속공. 등장: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 4, "atk": 4, "hp": 3, "def": 0, "kw": ["rush"], "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "속공. 등장: 무작위 적 크리처 1명에게 3 피해."},
      {"cost": 5, "atk": 6, "hp": 4, "def": 0, "kw": ["rush", "pierce"], "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "속공, 관통. 등장: 무작위 적 크리처 1명에게 3 피해."}
    ]
  });
  C.push({
    id: 'n_grandelf_norka', name: '그랜드엘프:노르카', attr: 'N', type: 'creature', rarity: 'rare', pack: 'G3',
    lore: "숲의 자원을 모으는 그랜드엘프. 그가 노래하면 대지의 기운이 샘처럼 솟는다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "turnRes": {"attr": "N", "v": 1}, "text": "매 내 턴 시작 시 자연 +1."},
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": [], "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "매 내 턴 시작 시 자연 +1. 등장: 자연 +1."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 1, "kw": [], "turnRes": {"attr": "N", "v": 2}, "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "매 내 턴 시작 시 자연 +2. 등장: 자연 +1."}
    ]
  });
  // ============ 🌟 v43 태초~일반 25종 (260 → 285장 · 경량 애니풍 · v42~v45 설계 100장 중 배치2) ============
  // 원작풍 100장 설계(v42_next_100.json) 중 배치2 — 속성당 5장 (G5·M5·L5·D5·N5), 크리처 17 + 주문 8
  // 희귀도: 태초 1 · 신화 2 · 전설 4 · 영웅급 6 · 희귀 6 · 일반 6 · 배치 id 목록은 work/v43_batch2_ids.json
  // 신규 엔진 훅·토큰 없음 — 기존 op + 기존 패시브 훅(doubleStrike·turnRes·turnDefGrow·turnHpGrow·turnAtkGrow·turnHealHero·turnAoeEnemy·turnRandomEnemy·spellTrigger·spellReflect·healBuff·death) + 기존 토큰(tok_wolf2·tok_wolf3·tok_wolf4) 사용
  // --- 골드(G) — 용사냥꾼:스캇 · 머드 영웅 드라스 · 황금 골렘 · 마나 번 · 체력 물약 ---
  C.push({
    id: 'g_hunter_scott', name: '용사냥꾼:스캇', attr: 'G', type: 'creature', rarity: 'legend', pack: 'G2',
    lore: "거대한 짐승만을 쫓는 황금빛 사냥꾼. 그는 도망치는 먹잇감의 목덜미를 단번에 물어뜯는다.",
    lv: [
      {"cost": 3, "atk": 4, "hp": 4, "def": 1, "kw": ["ignoreGuard", "rush"], "text": "수호 무시, 속공."},
      {"cost": 4, "atk": 6, "hp": 6, "def": 1, "kw": ["ignoreGuard", "rush", "pierce"], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "수호 무시, 속공, 관통. 등장: 골드 +1."},
      {"cost": 5, "atk": 8, "hp": 8, "def": 2, "kw": ["ignoreGuard", "rush", "pierce"], "doubleStrike": true, "entry": [{"op": "addRes", "attr": "G", "v": 1}, {"op": "buffRandomAlly", "atk": 1, "hp": 1, "n": 1}], "text": "수호 무시, 속공, 관통, 2회 공격. 등장: 골드 +1, 무작위 아군 크리처 1명 +1/+1."}
    ]
  });
  C.push({
    id: 'g_mud_dras', name: '머드 영웅 드라스', attr: 'G', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "진흙투성이 갑옷을 걸친 머드 부족의 영웅. 거친 숨결만으로도 적이 움찔거린다.",
    lv: [
      {"cost": 3, "atk": 4, "hp": 5, "def": 1, "kw": [], "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "atk": 6, "hp": 7, "def": 1, "kw": [], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 5, "atk": 8, "hp": 9, "def": 2, "kw": ["pierce"], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "관통. 등장: 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'g_gold_golem', name: '황금 골렘', attr: 'G', type: 'creature', rarity: 'rare', pack: 'G3',
    lore: "황금 광맥에서 태어난 금빛 거인. 두드릴 때마다 몸에서 동전이 떨어져 내린다.",
    lv: [
      {"cost": 3, "atk": 0, "hp": 7, "def": 1, "kw": ["guard"], "turnRes": {"attr": "G", "v": 1}, "text": "수호. 매 내 턴 시작 시 골드 +1."},
      {"cost": 4, "atk": 1, "hp": 9, "def": 1, "kw": ["guard"], "turnRes": {"attr": "G", "v": 1}, "text": "수호. 매 내 턴 시작 시 골드 +1."},
      {"cost": 5, "atk": 2, "hp": 11, "def": 2, "kw": ["guard", "reborn:3"], "turnRes": {"attr": "G", "v": 2}, "text": "수호, 부활 3. 매 내 턴 시작 시 골드 +2."}
    ]
  });
  C.push({
    id: 'g_mana_burn', name: '마나 번', attr: 'G', type: 'spell', rarity: 'rare', pack: 'G4',
    lore: "화려한 동전 마술 한 번이 상대의 주문 책을 통째로 불태운다. 마력은 그야말로 재가 된다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 1}, {"op": "addRes", "attr": "G", "v": 1}], "text": "상대의 가장 많은 자원 -1, 골드 +1."},
      {"cost": 3, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 2}, {"op": "addRes", "attr": "G", "v": 1}], "text": "상대의 가장 많은 자원 -2, 골드 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 2}, {"op": "addRes", "attr": "G", "v": 2}], "text": "상대의 가장 많은 자원 -2, 골드 +2."}
    ]
  });
  C.push({
    id: 'g_health_potion', name: '체력 물약', attr: 'G', type: 'spell', rarity: 'common', pack: 'G1',
    lore: "달콤한 붉은 물약 한 병. 한 모금 들이키면 상처가 씻은 듯 낫는다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "healHero", "v": 4}], "text": "내 영웅 4 회복."},
      {"cost": 2, "target": "none", "eff": [{"op": "healHero", "v": 6}], "text": "내 영웅 6 회복."},
      {"cost": 2, "target": "none", "eff": [{"op": "healHero", "v": 9}], "text": "내 영웅 9 회복."}
    ]
  });
  // --- 마나(M) — 아크메이지:제라스 · 인어 영웅:세리스 · 고래상어 · 돌고래 · 라이트닝 ---
  C.push({
    id: 'm_archmage_zeras', name: '아크메이지:제라스', attr: 'M', type: 'creature', rarity: 'primordial', pack: 'G3',
    lore: "별의 탑 꼭대기에서 시간과 공간을 다루는 대마법사. 그가 지팡이를 내리면 밤하늘의 별들이 마력으로 쏟아진다.",
    lv: [
      {"cost": 5, "atk": 5, "hp": 8, "def": 1, "kw": ["mres:3"], "spellReflect": 2, "spellTrigger": {"res": 1, "dmgRandom": 1}, "entry": [{"op": "dmgAllEnemy", "v": 2}, {"op": "addRes", "attr": "M", "v": 1}], "text": "마법 내성 3. 주문 피해를 받으면 상대 영웅에게 2 피해. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 1 피해. 등장: 모든 적 크리처에게 2 피해, 마나 +1."},
      {"cost": 6, "atk": 7, "hp": 11, "def": 2, "kw": ["mres:4"], "spellReflect": 3, "spellTrigger": {"res": 1, "dmgRandom": 2}, "entry": [{"op": "dmgAllEnemy", "v": 3}, {"op": "addRes", "attr": "M", "v": 1}, {"op": "recallRandom", "n": 1}], "text": "마법 내성 4. 주문 피해를 받으면 상대 영웅에게 3 피해. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 2 피해. 등장: 모든 적 크리처에게 3 피해, 마나 +1, 내 묘지에서 무작위 카드 1장을 손패로."},
      {"cost": 7, "atk": 10, "hp": 15, "def": 3, "kw": ["mres:5"], "spellReflect": 4, "spellTrigger": {"res": 2, "dmgRandom": 3}, "entry": [{"op": "dmgAllEnemy", "v": 4}, {"op": "addRes", "attr": "M", "v": 2}, {"op": "recallRandom", "n": 2}, {"op": "dmgEnemyHero", "v": 3}], "text": "마법 내성 5. 주문 피해를 받으면 상대 영웅에게 4 피해. 내가 주문을 시전할 때마다 마나 +2, 무작위 적 크리처 1명에게 3 피해. 등장: 모든 적 크리처에게 4 피해, 마나 +2, 내 묘지에서 무작위 카드 2장을 손패로, 상대 영웅에게 3 피해."}
    ]
  });
  C.push({
    id: 'm_merfolk_seris', name: '인어 영웅:세리스', attr: 'M', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "푸른 물결 아래의 인어 왕국을 지키는 공주. 그녀의 노랫소리는 적의 마음을 흔들어 마력을 얽매는다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 4, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "매 내 턴 시작 시 마나 +1. 등장: 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "atk": 2, "hp": 6, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}, {"op": "addRes", "attr": "M", "v": 1}], "text": "매 내 턴 시작 시 마나 +1. 등장: 무작위 적 크리처 1명에게 2 피해, 마나 +1."},
      {"cost": 5, "atk": 3, "hp": 8, "def": 1, "kw": [], "turnRes": {"attr": "M", "v": 2}, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}, {"op": "addRes", "attr": "M", "v": 1}], "text": "매 내 턴 시작 시 마나 +2. 등장: 무작위 적 크리처 1명에게 2 피해, 마나 +1."}
    ]
  });
  C.push({
    id: 'm_great_whale_shark', name: '고래상어', attr: 'M', type: 'creature', rarity: 'rare', pack: 'WNB',
    lore: "온순한 거인 고래상어. 묵직한 몸집으로 아군을 감싸고 점점 단단해진다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 1, "kw": [], "turnDefGrow": 1, "text": "매 내 턴 시작 시 방어 +1."},
      {"cost": 3, "atk": 3, "hp": 6, "def": 1, "kw": [], "turnDefGrow": 1, "text": "매 내 턴 시작 시 방어 +1."},
      {"cost": 4, "atk": 4, "hp": 8, "def": 2, "kw": [], "turnDefGrow": 2, "text": "매 내 턴 시작 시 방어 +2."}
    ]
  });
  C.push({
    id: 'm_dolphin', name: '돌고래', attr: 'M', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "밝은 바다의 친구. 물보라를 가르며 즐겁게 뛰어오른다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "text": "—"},
      {"cost": 4, "atk": 4, "hp": 5, "def": 0, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'm_lightning', name: '라이트닝', attr: 'M', type: 'spell', rarity: 'common', pack: 'G1',
    lore: "손끝에서 뻗어 나간 번개가 한 명을 때리고, 튀어 오른 전류가 옆의 적을 스친다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "적 크리처 1명에게 2 피해, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "적 크리처 1명에게 3 피해, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "적 크리처 1명에게 4 피해, 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  // --- 빛(L) — 궁극:심판의 날 · 기계룡:라파크 · 마법사:세이모라 · 해머 전사 · 알파카 ---
  C.push({
    id: 'l_judgment_day', name: '궁극:심판의 날', attr: 'L', type: 'spell', rarity: 'legend', pack: 'G1',
    lore: "하늘의 문이 열리고 빛의 심판이 내려온다. 죄 있는 자는 불타고, 의로운 자는 다시 일어난다.",
    lv: [
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "dmgEnemyHero", "v": 2}, {"op": "healHero", "v": 4}], "text": "모든 적 크리처에게 3 피해, 상대 영웅에게 2 피해, 내 영웅 4 회복."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}, {"op": "dmgEnemyHero", "v": 3}, {"op": "healHero", "v": 6}], "text": "모든 적 크리처에게 4 피해, 상대 영웅에게 3 피해, 내 영웅 6 회복."},
      {"cost": 8, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 6}, {"op": "dmgEnemyHero", "v": 4}, {"op": "healHero", "v": 9}], "text": "모든 적 크리처에게 6 피해, 상대 영웅에게 4 피해, 내 영웅 9 회복."}
    ]
  });
  C.push({
    id: 'l_raphak', name: '기계룡:라파크', attr: 'L', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "하늘을 나는 빛의 기계룡. 날개 끝에서는 성스러운 빛줄기가 쏟아져 적진을 휩쓴다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 6, "def": 2, "kw": ["guard", "mres:2"], "turnAoeEnemy": 1, "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "수호, 마법 내성 2. 등장: 모든 적 크리처에게 1 피해. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 5, "atk": 6, "hp": 8, "def": 2, "kw": ["guard", "mres:2"], "turnAoeEnemy": 2, "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "수호, 마법 내성 2. 등장: 모든 적 크리처에게 2 피해. 내 턴 종료 시 모든 적 크리처에게 2 피해."},
      {"cost": 6, "atk": 8, "hp": 10, "def": 3, "kw": ["guard", "mres:3", "pierce"], "turnAoeEnemy": 2, "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "수호, 마법 내성 3, 관통. 등장: 모든 적 크리처에게 2 피해. 내 턴 종료 시 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'l_mage_seimora', name: '마법사:세이모라', attr: 'L', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "하얀 탑에 사는 치유 마법사. 그녀가 지팡이를 두드리면 상처 입은 동료들에게 다시 봄이 찾아온다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 5, "def": 0, "kw": ["regen:2"], "turnHealHero": 1, "entry": [{"op": "healAllAllyCreatures", "v": 1}], "text": "재생 2. 매 내 턴 시작 시 내 영웅 1 회복. 등장: 내 크리처 모두 1 회복."},
      {"cost": 4, "atk": 2, "hp": 7, "def": 0, "kw": ["regen:3"], "turnHealHero": 1, "entry": [{"op": "healAllAllyCreatures", "v": 2}], "text": "재생 3. 매 내 턴 시작 시 내 영웅 1 회복. 등장: 내 크리처 모두 2 회복."},
      {"cost": 5, "atk": 3, "hp": 9, "def": 1, "kw": ["regen:4"], "turnHealHero": 2, "entry": [{"op": "healAllAllyCreatures", "v": 3}, {"op": "reviveFromCemetery", "n": 1, "hpPct": 30}], "death": [{"op": "reviveFromCemetery", "n": 1, "hpPct": 50}], "text": "재생 4. 매 내 턴 시작 시 내 영웅 2 회복. 등장: 내 크리처 모두 3 회복, 내 묘지의 크리처 1장을 30% 체력으로 부활. 유언: 내 묘지의 크리처 1장을 50% 체력으로 부활."}
    ]
  });
  C.push({
    id: 'l_hammer_warrior', name: '해머 전사', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "묵직한 전쟁 망치를 든 노련한 전사. 방패 따위는 망치 한 방에 부서진다.",
    evolveOnHeroLevel: 2, evolveTo: 'l_twinblade_zark',
    lv: [
      {"cost": 2, "atk": 3, "hp": 3, "def": 1, "kw": ["pierce"], "text": "관통."},
      {"cost": 3, "atk": 4, "hp": 4, "def": 1, "kw": ["pierce"], "text": "관통."},
      {"cost": 4, "atk": 6, "hp": 5, "def": 2, "kw": ["pierce", "guard"], "text": "관통, 수호."}
    ]
  });
  C.push({
    id: 'l_alpaca', name: '알파카', attr: 'L', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "복슬복슬한 털을 가진 온순한 알파카. 보기보다 단단하다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 4, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 1, "hp": 5, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 2, "hp": 7, "def": 0, "kw": [], "text": "—"}
    ]
  });
  // --- 어둠(D) — 뱀파이어 영웅:베쉬 · 골렘:타바르타스 · 석화 · 저주의 탄환 · 희망을 버려라 ---
  C.push({
    id: 'd_vampire_besh', name: '뱀파이어 영웅:베쉬', attr: 'D', type: 'creature', rarity: 'hero', pack: 'G1',
    lore: "붉은 눈의 뱀파이어 기사. 적의 피를 빨아들일수록 그의 힘은 끝없이 커져 간다.",
    lv: [
      {"cost": 2, "atk": 4, "hp": 3, "def": 0, "kw": ["vamp"], "turnHpGrow": 1, "text": "흡혈. 매 내 턴 시작 시 최대·현재 체력 +1."},
      {"cost": 4, "atk": 6, "hp": 5, "def": 1, "kw": ["vamp", "pierce"], "turnHpGrow": 1, "turnAtkGrow": 1, "text": "흡혈, 관통. 매 내 턴 시작 시 공격력 +1, 최대·현재 체력 +1."},
      {"cost": 5, "atk": 9, "hp": 8, "def": 1, "kw": ["vamp", "pierce", "reborn:4"], "turnHpGrow": 2, "turnAtkGrow": 1, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "흡혈, 관통, 부활 4. 매 내 턴 시작 시 공격력 +1, 최대·현재 체력 +2. 등장: 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'd_golem_tavartas', name: '골렘:타바르타스', attr: 'D', type: 'creature', rarity: 'legend', pack: 'G3',
    lore: "검은 마석으로 빚어진 거대한 골렘. 몸이 부서질수록 어둠의 힘이 넘쳐나 주변을 짓밟는다.",
    lv: [
      {"cost": 5, "atk": 4, "hp": 9, "def": 2, "kw": ["guard", "regen:3"], "turnAoeEnemy": 1, "text": "수호, 재생 3. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 6, "atk": 6, "hp": 11, "def": 3, "kw": ["guard", "regen:3"], "turnAoeEnemy": 2, "text": "수호, 재생 3. 내 턴 종료 시 모든 적 크리처에게 2 피해."},
      {"cost": 7, "atk": 8, "hp": 14, "def": 4, "kw": ["guard", "regen:4", "mres:1"], "turnAoeEnemy": 3, "text": "수호, 재생 4, 마법 내성 1. 내 턴 종료 시 모든 적 크리처에게 3 피해."}
    ]
  });
  C.push({
    id: 'd_petrify', name: '석화', attr: 'D', type: 'spell', rarity: 'epic', pack: 'G1',
    lore: "어둠의 마력이 적의 몸을 굳혀 돌로 바꾼다. 살아 있지만 아무것도 할 수 없다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -2}], "text": "적 크리처 1명을 석화시킵니다(능력 봉인, 공격력 -2)."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -3}], "text": "적 크리처 1명을 석화시킵니다(능력 봉인, 공격력 -3)."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -4}, {"op": "dmgChosen", "v": 2}], "text": "적 크리처 1명을 석화시킵니다(능력 봉인, 공격력 -4, 2 피해)."}
    ]
  });
  C.push({
    id: 'd_curse_bullet', name: '저주의 탄환', attr: 'D', type: 'spell', rarity: 'epic', pack: 'G4',
    lore: "어둠의 저주가 서린 탄환이 꽂히면 상처에서 검은 안개가 피어오른다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}, {"op": "poisonChosenEnemy", "v": 2}], "text": "적 크리처 1명에게 3 피해와 독 2."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "poisonChosenEnemy", "v": 3}], "text": "적 크리처 1명에게 4 피해와 독 3."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 6}, {"op": "poisonChosenEnemy", "v": 4}], "text": "적 크리처 1명에게 6 피해와 독 4."}
    ]
  });
  C.push({
    id: 'd_despair', name: '희망을 버려라', attr: 'D', type: 'spell', rarity: 'rare', pack: 'G2',
    lore: "어둠의 속삭임이 상대의 손을 흔든다. 가장 아끼던 카드부터 미끄러져 떨어진다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}], "text": "상대는 무작위로 손패 1장을 버립니다."},
      {"cost": 2, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "상대는 무작위로 손패 1장을 버립니다. 어둠 +1."},
      {"cost": 3, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 2}], "text": "상대는 무작위로 손패 2장을 버립니다."}
    ]
  });
  // --- 자연(N) — 아크서머너:라이모 · 연결주술사:엘벤키어 · 궁극:진화의 파도 · 멧돼지 · 거대개미 ---
  C.push({
    id: 'n_summoner_raimo', name: '아크서머너:라이모', attr: 'N', type: 'creature', rarity: 'hero', pack: 'G3',
    lore: "숲의 영령들과 대화하는 소환사. 그가 손을 들면 풀숲에서 늑대 무리가 달려 나온다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "summonToken", "token": "tok_wolf2", "count": 1}], "text": "등장: 빈 칸에 늑대(2/2) 1마리 소환."},
      {"cost": 4, "atk": 5, "hp": 6, "def": 1, "kw": [], "entry": [{"op": "summonToken", "token": "tok_wolf3", "count": 1}, {"op": "addRes", "attr": "N", "v": 1}], "text": "등장: 빈 칸에 늑대(3/3) 1마리 소환, 자연 +1."},
      {"cost": 5, "atk": 8, "hp": 8, "def": 1, "kw": ["mres:2"], "entry": [{"op": "summonToken", "token": "tok_wolf4", "count": 1}, {"op": "summonToken", "token": "tok_wolf2", "count": 1}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "마법 내성 2. 등장: 빈 칸에 야성 늑대(4/4) 1마리와 늑대(2/2) 1마리 소환, 내 크리처 모두 공격력 +1."}
    ]
  });
  C.push({
    id: 'n_spellweaver_elbenkier', name: '연결주술사:엘벤키어', attr: 'N', type: 'creature', rarity: 'legend', pack: 'WNB',
    lore: "숲과 숲을 잇는 주술사. 그가 읊는 노래에 상처는 아물고, 생명의 기운이 아군을 감싼다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 7, "def": 1, "kw": ["regen:2"], "turnHealHero": 1, "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "재생 2. 매 내 턴 시작 시 내 영웅 1 회복. 등장: 모든 적 크리처에게 1 피해."},
      {"cost": 5, "atk": 4, "hp": 9, "def": 2, "kw": ["regen:3"], "turnHealHero": 2, "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "재생 3. 매 내 턴 시작 시 내 영웅 2 회복. 등장: 모든 적 크리처에게 2 피해."},
      {"cost": 6, "atk": 6, "hp": 11, "def": 2, "kw": ["regen:4", "mres:1"], "turnHealHero": 2, "healBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "dmgAllEnemy", "v": 2}, {"op": "addRes", "attr": "N", "v": 1}], "text": "재생 4, 마법 내성 1. 매 내 턴 시작 시 내 영웅 2 회복. 회복을 받으면 +1/+1. 등장: 모든 적 크리처에게 2 피해, 자연 +1."}
    ]
  });
  C.push({
    id: 'n_evolution_wave', name: '궁극:진화의 파도', attr: 'N', type: 'spell', rarity: 'epic', pack: 'G3',
    lore: "대지의 생명력이 파도처럼 밀려온다. 모든 아군이 한 단계 더 진화한다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "내 모든 크리처 +1/+1."},
      {"cost": 5, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 2, "hp": 2}], "text": "내 모든 크리처 +2/+2."},
      {"cost": 6, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 2, "hp": 3}, {"op": "grantKeywordAllAlly", "kw": "pierce"}], "text": "내 모든 크리처 +2/+3 및 관통 부여."}
    ]
  });
  C.push({
    id: 'n_boar', name: '멧돼지', attr: 'N', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "엄니를 세운 야생 멧돼지. 숲길을 지키는 든든한 앞잡이다.",
    evolveOnHeroLevel: 2, evolveTo: 'n_horn_boar',
    ageTurns: 2, ageTransformTo: 'n_horn_boar', ageReason: '성장',
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": [], "text": "—"},
      {"cost": 4, "atk": 4, "hp": 6, "def": 0, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'n_giant_ant', name: '거대개미', attr: 'N', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "줄지어 행진하는 거대개미. 하나는 약하지만, 숲의 질서를 지키는 일꾼이다.",
    evolveOnHeroLevel: 2, evolveTo: 'n_thorn_hunter',
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": [], "text": "—"}
    ]
  });
  // ============ 🚀 v44 100장 대규모 추가 (285 → 385장 · 2D 마비노기 애니풍) ============
  // v42_next_100.json 배치3·4(50장) + v44_remaining_165.json 배치1(50장) = 100장 — 속성별 20장 (G20·M20·L20·D20·N20), 크리처 67 + 주문 33
  // 희귀도: 태초 8 · 신화 8 · 전설 18 · 영웅급 22 · 희귀 22 · 일반 22 · 배치 id 목록은 work/v44_batch100_ids.json
  // 신규 엔진 훅·토큰 없음 — 기존 op 26종 + 기존 패시브 훅 + 기존 토큰(tok_goblin·tok_skeleton·tok_skeleton2·tok_vine·tok_wolf2·tok_wolf3·tok_wolf4·tok_wraith·tok_youngtrent)만 사용
  // --- 골드(G) — 바바리안 영웅 타낙 · 배신 · 드워프 · 고블린 드래곤 조련사 · 머드 궁수 · 머드 화염술사 · 해적:코인 · 소환수 트레이드 · 화산탄 · 방랑자:나파르 · 고양이 상인 · 마법사:테나타로스 · 투신의 킥 · 방랑자:파오 · 방랑자:세라 · 바바리안 · 파멸기계:용 · 궁극:이터널 파이어 · 머드 · 방랑자:챠키 ---
  C.push({
    id: 'g_barbarian_hero_tanak', name: '바바리안 영웅 타낙', attr: 'G', type: 'creature', rarity: 'primordial', pack: 'G1',
    lore: "황금빛 도끼를 휘두르는 바바리안의 영웅. 적의 피가 마르지 않는 한 그의 팔은 결코 멈추지 않는다.",
    lv: [
      {"cost": 5, "atk": 6, "hp": 7, "def": 1, "kw": ["pierce", "rush"], "turnAtkGrow": 1, "onEnemyDeath": {"res": 1}, "text": "관통, 속공. 매 내 턴 시작 시 공격력 +1. 적 크리처가 죽을 때마다 골드 +1."},
      {"cost": 6, "atk": 9, "hp": 10, "def": 2, "kw": ["pierce", "rush", "guard"], "turnAtkGrow": 1, "onEnemyDeath": {"res": 1, "heroDmg": 2}, "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 1}, {"op": "addRes", "attr": "G", "v": 1}], "text": "관통, 속공, 수호. 매 내 턴 시작 시 공격력 +1. 등장: 내 크리처 모두 +1/+1, 골드 +1. 적 크리처가 죽을 때마다 골드 +1, 상대 영웅 2 피해."},
      {"cost": 7, "atk": 12, "hp": 14, "def": 3, "kw": ["pierce", "rush", "guard", "reborn:5"], "turnAtkGrow": 2, "onEnemyDeath": {"res": 2, "heroDmg": 2}, "entry": [{"op": "buffAllAlly", "atk": 2, "hp": 2}, {"op": "addRes", "attr": "G", "v": 2}, {"op": "grantKeywordAllAlly", "kw": "pierce"}], "text": "관통, 속공, 수호, 부활 5. 매 내 턴 시작 시 공격력 +2. 등장: 내 크리처 모두 +2/+2 및 관통 부여, 골드 +2. 적 크리처가 죽을 때마다 골드 +2, 상대 영웅 2 피해."}
    ]
  });
  C.push({
    id: 'g_betrayal', name: '배신', attr: 'G', type: 'spell', rarity: 'hero', pack: 'G1',
    lore: "황금이 오가는 자리에는 언제나 배신이 함께 온다. 적의 창이 순간, 주인을 향해 돌아선다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -3}, {"op": "dmgEnemyHero", "v": 3}], "text": "적 크리처 1명을 침묵시키고(능력·키워드 봉인) 공격력 -3, 상대 영웅에게 3 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -5}, {"op": "dmgEnemyHero", "v": 5}], "text": "적 크리처 1명을 침묵시키고 공격력 -5, 상대 영웅에게 5 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -7}, {"op": "dmgEnemyHero", "v": 7}, {"op": "summonToken", "token": "tok_goblin", "count": 1}], "text": "적 크리처 1명을 침묵시키고 공격력 -7, 상대 영웅에게 7 피해. 빈 칸에 고블린(1/1) 1명 소환."}
    ]
  });
  C.push({
    id: 'g_dwarf', name: '드워프', attr: 'G', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "단단한 갑옷과 수염만큼 믿음직한 드워프 장인. 손에 쥔 망치가 그의 명함이다.",
    evolveOnHeroLevel: 2, evolveTo: 'g_goldarmor',
    lv: [
      {"cost": 1, "atk": 1, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 2, "hp": 6, "def": 1, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'g_goblin_dragon_trainer', name: '고블린 드래곤 조련사', attr: 'G', type: 'creature', rarity: 'legend', pack: 'G1',
    lore: "고블린이 드래곤을 조련한다는 것은 미친 짓이라 불린다. 하지만 이 조련사 앞에서는 거대한 비늘 달린 짐승도 얌전히 고개를 숙인다.",
    lv: [
      {"cost": 4, "atk": 5, "hp": 6, "def": 1, "kw": ["pierce"], "turnAtkGrow": 1, "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "관통. 매 내 턴 시작 시 공격력 +1. 등장: 골드 +1."},
      {"cost": 5, "atk": 7, "hp": 8, "def": 2, "kw": ["pierce", "rush"], "turnAtkGrow": 1, "entry": [{"op": "addRes", "attr": "G", "v": 2}], "text": "관통, 속공. 매 내 턴 시작 시 공격력 +1. 등장: 골드 +2."},
      {"cost": 6, "atk": 9, "hp": 10, "def": 2, "kw": ["pierce", "rush", "guard"], "turnAtkGrow": 2, "entry": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "summonToken", "token": "tok_goblin", "count": 1}], "text": "관통, 속공, 수호. 매 내 턴 시작 시 공격력 +2. 등장: 골드 +2, 빈 칸에 고블린(1/1) 1명 소환."}
    ]
  });
  C.push({
    id: 'g_mud_archer', name: '머드 궁수', attr: 'G', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "진흙으로 감싼 화살을 메기는 머드 부족의 궁수. 묵직한 화살은 언제나 큰 적을 노린다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'g_mud_pyromancer', name: '머드 화염술사', attr: 'G', type: 'creature', rarity: 'rare', pack: 'FOD',
    lore: "진흙 부족의 화염술사. 손끝에서 튀는 불똥이 전장의 모든 크리처를 지져 버린다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "등장: 모든 적 크리처에게 1 피해."},
      {"cost": 4, "atk": 4, "hp": 5, "def": 0, "kw": [], "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "등장: 모든 적 크리처에게 2 피해."},
      {"cost": 5, "atk": 5, "hp": 7, "def": 1, "kw": [], "turnAoeEnemy": 1, "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "등장: 모든 적 크리처에게 2 피해. 내 턴 종료 시 모든 적 크리처에게 1 피해."}
    ]
  });
  C.push({
    id: 'g_pirate_coin', name: '해적:코인', attr: 'G', type: 'creature', rarity: 'rare', pack: 'G4',
    lore: "동전을 튕겨 맞히는 해적. 그의 동전은 언제나 적의 급소로 날아간다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": [], "turnRandomEnemy": 1, "text": "매 내 턴 시작 시 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": [], "turnRandomEnemy": 1, "text": "매 내 턴 시작 시 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "atk": 5, "hp": 6, "def": 0, "kw": ["rush"], "turnRandomEnemy": 2, "text": "속공. 매 내 턴 시작 시 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'g_summoner_trade', name: '소환수 트레이드', attr: 'G', type: 'spell', rarity: 'legend', pack: 'G2',
    lore: "\"네 놈과 내 놈을 맞바꾸자.\" 황금 시장의 거래는 언제나 한쪽이 웃고 한쪽이 울게 마련이다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "destroyWeakRandomEnemy", "maxAtk": 3}, {"op": "summonToken", "token": "tok_goblin", "count": 2}, {"op": "addRes", "attr": "G", "v": 1}], "text": "공격력 3 이하의 무작위 적 크리처 1명을 파괴하고, 빈 칸에 고블린(1/1) 2명을 소환, 골드 +1."},
      {"cost": 5, "target": "none", "eff": [{"op": "destroyWeakRandomEnemy", "maxAtk": 4}, {"op": "summonToken", "token": "tok_goblin", "count": 2}, {"op": "addRes", "attr": "G", "v": 2}], "text": "공격력 4 이하의 무작위 적 크리처 1명을 파괴하고, 빈 칸에 고블린(1/1) 2명을 소환, 골드 +2."},
      {"cost": 6, "target": "none", "eff": [{"op": "destroyWeakRandomEnemy", "maxAtk": 5}, {"op": "summonToken", "token": "tok_goblin", "count": 3}, {"op": "buffAllAlly", "atk": 1, "hp": 1}, {"op": "addRes", "attr": "G", "v": 2}], "text": "공격력 5 이하의 무작위 적 크리처 1명을 파괴하고, 빈 칸에 고블린(1/1) 3명을 소환, 내 크리처 모두 +1/+1, 골드 +2."}
    ]
  });
  C.push({
    id: 'g_volcano_shot', name: '화산탄', attr: 'G', type: 'spell', rarity: 'epic', pack: 'G4',
    lore: "용암 덩어리가 포물선을 그리며 날아간다. 착탄점에는 불타는 바위 조각만 남는다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5}], "text": "적 크리처 1명에게 5 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 7}], "text": "적 크리처 1명에게 7 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 9}], "text": "적 크리처 1명에게 9 피해."}
    ]
  });
  C.push({
    id: 'g_wanderer_napar', name: '방랑자:나파르', attr: 'G', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "돈 냄새를 맡으면 어디든 나타나는 방랑 상인. 그의 주머니는 매일 아침 조금씩 더 무거워진다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "text": "매 내 턴 시작 시 골드 +1."},
      {"cost": 4, "atk": 5, "hp": 5, "def": 1, "kw": [], "turnRes": {"attr": "G", "v": 1}, "text": "매 내 턴 시작 시 골드 +1."},
      {"cost": 5, "atk": 7, "hp": 7, "def": 1, "kw": ["rush"], "turnRes": {"attr": "G", "v": 2}, "text": "속공. 매 내 턴 시작 시 골드 +2."}
    ]
  });
  C.push({
    id: 'g_cat_merchant', name: '고양이 상인', attr: 'G', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "금화가 반짝이는 곳이라면 어디든 나타나는 고양이 수인 상인. 야옹 하는 소리와 함께 동전이 굴러 들어온다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 4, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "text": "매 내 턴 시작 시 골드 +1."},
      {"cost": 3, "atk": 2, "hp": 5, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "매 내 턴 시작 시 골드 +1. 등장: 골드 +1."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 2}, "entry": [{"op": "addRes", "attr": "G", "v": 1}, {"op": "recallRandom", "n": 1}], "text": "매 내 턴 시작 시 골드 +2. 등장: 골드 +1, 내 묘지에서 무작위 카드 1장을 손패로."}
    ]
  });
  C.push({
    id: 'g_mage_tenataros', name: '마법사:테나타로스', attr: 'G', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "불꽃이 흔들리는 탑에 틀어박혀 화염 마법을 연구하는 마법사. 그가 지팡이를 흔들면 황금빛 불덩이가 적진에 떨어진다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 3, "def": 0, "kw": [], "turnRandomEnemy": 2, "text": "매 내 턴 시작 시 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 4, "atk": 2, "hp": 5, "def": 0, "kw": [], "turnRandomEnemy": 3, "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "매 내 턴 시작 시 무작위 적 크리처 1명에게 3 피해. 등장: 골드 +1."},
      {"cost": 5, "atk": 3, "hp": 6, "def": 1, "kw": ["mres:1"], "turnRandomEnemy": 4, "text": "마법 내성 1. 매 내 턴 시작 시 무작위 적 크리처 1명에게 4 피해."}
    ]
  });
  C.push({
    id: 'g_titan_kick', name: '투신의 킥', attr: 'G', type: 'spell', rarity: 'rare', pack: 'G4',
    lore: "하늘로 치솟았다가 내리꽂히는 거인의 발차기. 충격이 연달아 세 칸을 휩쓴다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "chain", "v": 4, "v2": 2}], "text": "지정한 적 크리처에게 4 피해, 양옆 적 크리처에게 2 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "chain", "v": 6, "v2": 3}], "text": "지정한 적 크리처에게 6 피해, 양옆 적 크리처에게 3 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "chain", "v": 8, "v2": 4}], "text": "지정한 적 크리처에게 8 피해, 양옆 적 크리처에게 4 피해."}
    ]
  });
  C.push({
    id: 'g_wanderer_pao', name: '방랑자:파오', attr: 'G', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "싸움을 좋아하는 떠돌이 창병. 적을 넘어뜨릴 때마다 기운이 넘쳐나고, 자신의 주머니도 슬그머니 무거워진다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": ["rush"], "onEnemyDeath": {"res": 1, "heroDmg": 0}, "text": "속공. 적 크리처가 죽을 때마다 골드 +1."},
      {"cost": 4, "atk": 5, "hp": 5, "def": 0, "kw": ["rush", "vamp"], "onEnemyDeath": {"res": 1, "heroDmg": 0}, "text": "속공, 흡혈. 적 크리처가 죽을 때마다 골드 +1."},
      {"cost": 5, "atk": 7, "hp": 6, "def": 1, "kw": ["rush", "vamp", "pierce"], "onEnemyDeath": {"res": 1, "heroDmg": 1}, "text": "속공, 흡혈, 관통. 적 크리처가 죽을 때마다 골드 +1, 상대 영웅 1 피해."}
    ]
  });
  C.push({
    id: 'g_wanderer_sara', name: '방랑자:세라', attr: 'G', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "어느 진영에도 오래 머물지 않는 떠돌이 검객. 그녀가 지나간 자리에는 늘 누군가의 주머니가 가벼워져 있다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": ["rush"], "entry": [{"op": "drainEnemyRes", "v": 1}], "text": "속공. 등장: 상대의 가장 많은 자원 -1."},
      {"cost": 3, "atk": 5, "hp": 5, "def": 0, "kw": ["rush"], "entry": [{"op": "drainEnemyRes", "v": 1}, {"op": "addRes", "attr": "G", "v": 1}], "text": "속공. 등장: 상대의 가장 많은 자원 -1, 골드 +1."},
      {"cost": 4, "atk": 7, "hp": 6, "def": 1, "kw": ["rush", "pierce"], "entry": [{"op": "drainEnemyRes", "v": 2}, {"op": "addRes", "attr": "G", "v": 1}], "text": "속공, 관통. 등장: 상대의 가장 많은 자원 -2, 골드 +1."}
    ]
  });
  C.push({
    id: 'g_barbarian', name: '바바리안', attr: 'G', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "북부 설원의 거친 전사. 몸에 상처가 늘수록 오히려 더 사나워진다.",
    evolveOnHeroLevel: 2, evolveTo: 'g_barbarian_shasha',
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "turnAtkGrow": 1, "text": "매 내 턴 시작 시 공격력 +1."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "turnAtkGrow": 1, "text": "매 내 턴 시작 시 공격력 +1."},
      {"cost": 4, "atk": 5, "hp": 5, "def": 0, "kw": [], "turnAtkGrow": 1, "text": "매 내 턴 시작 시 공격력 +1."}
    ]
  });
  C.push({
    id: 'g_doom_yong', name: '파멸기계:용', attr: 'G', type: 'creature', rarity: 'hero', pack: 'G4',
    lore: "고대 파멸기계 시리즈의 한 대. 용의 형상을 한 거대 기계가 하늘을 가르며 깃털 같은 화염을 쏟아 낸다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 4, "def": 1, "kw": ["mres:1"], "turnAoeEnemy": 1, "text": "마법 내성 1. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 4, "atk": 5, "hp": 6, "def": 2, "kw": ["pierce", "guard", "mres:2"], "turnAoeEnemy": 1, "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "관통, 수호, 마법 내성 2. 등장: 모든 적 크리처에게 1 피해. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 5, "atk": 8, "hp": 9, "def": 3, "kw": ["pierce", "guard", "mres:3", "reborn:4"], "turnAoeEnemy": 2, "entry": [{"op": "dmgAllEnemy", "v": 2}], "death": [{"op": "dmgAllEnemy", "v": 1}], "text": "관통, 수호, 마법 내성 3, 부활 4. 등장: 모든 적 크리처에게 2 피해. 내 턴 종료 시 모든 적 크리처에게 2 피해. 유언: 모든 적 크리처에게 1 피해."}
    ]
  });
  C.push({
    id: 'g_eternal_fire', name: '궁극:이터널 파이어', attr: 'G', type: 'spell', rarity: 'legend', pack: 'G3',
    lore: "꺼지지 않는 영원의 불꽃이 전장을 덮는다. 불길은 적이 모두 재가 될 때까지 타오른다.",
    lv: [
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "dmgEnemyHero", "v": 2}], "text": "모든 적 크리처에게 3 피해, 상대 영웅에게 2 피해."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}, {"op": "dmgEnemyHero", "v": 3}, {"op": "addRes", "attr": "G", "v": 1}], "text": "모든 적 크리처에게 4 피해, 상대 영웅에게 3 피해, 골드 +1."},
      {"cost": 8, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 6}, {"op": "dmgEnemyHero", "v": 4}, {"op": "addRes", "attr": "G", "v": 2}], "text": "모든 적 크리처에게 6 피해, 상대 영웅에게 4 피해, 골드 +2."}
    ]
  });
  C.push({
    id: 'g_mud', name: '머드', attr: 'G', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "머드 부족의 평범한 전사. 진흙을 뒤집어쓰고도 씩씩하게 창을 든다.",
    evolveOnHeroLevel: 2, evolveTo: 'g_mud_pyromancer',
    magicHitTransformTo: 'g_magma_monster', magicHitReason: '마력 폭주',
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 3, "hp": 4, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 5, "hp": 6, "def": 0, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'g_wanderer_chaki', name: '방랑자:챠키', attr: 'G', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "길거리 구석에서 동전을 줍는 것을 천직으로 삼은 장난꾸러기. 정신 차려 보면 어느새 골드가 늘어나 있다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "text": "매 내 턴 시작 시 골드 +1."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "매 내 턴 시작 시 골드 +1. 등장: 골드 +1."},
      {"cost": 4, "atk": 4, "hp": 5, "def": 1, "kw": [], "turnRes": {"attr": "G", "v": 2}, "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "매 내 턴 시작 시 골드 +2. 등장: 골드 +1."}
    ]
  });
  // --- 마나(M) — 신체합성 · 파멸기계:진 · 페어리:요르미 · 냉동광선 · 해파리 · 마법사:미로 · 닌자:쿠마 · 소환수 복제 · 윌오위습 · 늑대의 환영 · 오토마타:엘리자 · 마법사:미리 · 마나쉴드 · 닌자:한조 · 비룡:스피라 · 아이스볼트 · 임프 · 소울드레인 · 궁극:시간역행 · 백상어 ---
  C.push({
    id: 'm_body_synthesis', name: '신체합성', attr: 'M', type: 'spell', rarity: 'primordial', pack: 'G2',
    lore: "두 개의 몸을 하나로 녹여 더 강한 키메라를 빚는다. 푸른 마력진이 타오를수록 살점이 다시 쓰인다.",
    lv: [
      {"cost": 5, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 3, "hp": 3, "def": 1}, {"op": "grantKeywordChosenAlly", "kw": "pierce"}], "text": "아군 크리처 1명 +3/+3, 방어 +1 및 관통 부여."},
      {"cost": 6, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 4, "hp": 4, "def": 2}, {"op": "grantKeywordChosenAlly", "kw": "pierce"}, {"op": "healChosenAlly", "v": 4}], "text": "아군 크리처 1명 +4/+4, 방어 +2, 4 회복 및 관통 부여."},
      {"cost": 7, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 6, "hp": 6, "def": 3}, {"op": "grantKeywordChosenAlly", "kw": "pierce"}, {"op": "grantKeywordChosenAlly", "kw": "guard"}, {"op": "healChosenAlly", "v": 99}], "text": "아군 크리처 1명 +6/+6, 방어 +3, 완전 회복 및 관통·수호 부여."}
    ]
  });
  C.push({
    id: 'm_doom_machine_jin', name: '파멸기계:진', attr: 'M', type: 'creature', rarity: 'hero', pack: 'G4',
    lore: "고대 파멸기계 시리즈의 한 대. 진(眞)의 문양이 새겨진 푸른 기체가 주문의 파동에 맞춰 날카롭게 반응한다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 4, "def": 1, "kw": ["mres:1"], "spellTrigger": {"res": 1, "dmgRandom": 1}, "text": "마법 내성 1. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "atk": 5, "hp": 6, "def": 2, "kw": ["guard", "mres:2"], "spellTrigger": {"res": 1, "dmgRandom": 2}, "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "수호, 마법 내성 2. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 2 피해. 등장: 모든 적 크리처에게 1 피해."},
      {"cost": 5, "atk": 8, "hp": 9, "def": 3, "kw": ["guard", "pierce", "mres:3"], "spellTrigger": {"res": 2, "dmgRandom": 2}, "entry": [{"op": "dmgAllEnemy", "v": 2}], "death": [{"op": "dmgAllEnemy", "v": 1}], "text": "수호, 관통, 마법 내성 3. 내가 주문을 시전할 때마다 마나 +2, 무작위 적 크리처 1명에게 2 피해. 등장: 모든 적 크리처에게 2 피해. 유언: 모든 적 크리처에게 1 피해."}
    ]
  });
  C.push({
    id: 'm_fairy_yormi', name: '페어리:요르미', attr: 'M', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "장난기 많은 푸른 페어리. 적이 다가오면 장난스럽게 깜빡 사라지며 자연의 기운을 남긴다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 1, "def": 0, "kw": ["rush"], "turnRes": {"attr": "N", "v": 1}, "text": "속공. 매 내 턴 시작 시 자연 +1."},
      {"cost": 3, "atk": 5, "hp": 1, "def": 0, "kw": ["rush"], "turnRes": {"attr": "N", "v": 1}, "text": "속공. 매 내 턴 시작 시 자연 +1."},
      {"cost": 4, "atk": 8, "hp": 2, "def": 0, "kw": ["rush", "pierce"], "turnRes": {"attr": "N", "v": 2}, "text": "속공, 관통. 매 내 턴 시작 시 자연 +2."}
    ]
  });
  C.push({
    id: 'm_freeze_ray', name: '냉동광선', attr: 'M', type: 'spell', rarity: 'epic', pack: 'G3',
    lore: "차가운 푸른 광선 한 줄기가 적을 얼려 냉기로 부서뜨린다. 광선이 스친 옆자리까지 얼어붙는다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -1}, {"op": "chain", "v": 2, "v2": 1}], "text": "적 크리처 1명을 냉동(침묵) 및 공격력 -1, 2 피해. 양옆 적 크리처에게 1 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -2}, {"op": "chain", "v": 3, "v2": 1}], "text": "적 크리처 1명을 냉동(침묵) 및 공격력 -2, 3 피해. 양옆 적 크리처에게 1 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -2}, {"op": "chain", "v": 4, "v2": 2}], "text": "적 크리처 1명을 냉동(침묵) 및 공격력 -2, 4 피해. 양옆 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_jellyfish', name: '해파리', attr: 'M', type: 'creature', rarity: 'common', pack: 'G3',
    lore: "투명한 푸른 해파리. 쏘이면 순간 몸이 저릿하게 마비되어 움직임이 둔해진다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "poisonStrike": 1, "text": "공격한 적에게 독 1을 부여한다."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "poisonStrike": 1, "text": "공격한 적에게 독 1을 부여한다."},
      {"cost": 4, "atk": 4, "hp": 5, "def": 0, "kw": [], "poisonStrike": 2, "text": "공격한 적에게 독 2를 부여한다."}
    ]
  });
  C.push({
    id: 'm_mage_miro', name: '마법사:미로', attr: 'M', type: 'creature', rarity: 'legend', pack: 'G3',
    lore: "시선이 마주친 적은 그 자리에서 얼어붙는다. 미로의 냉기 마법진은 매 턴 전장을 서서히 얼려 간다.",
    lv: [
      {"cost": 4, "atk": 2, "hp": 6, "def": 1, "kw": ["mres:2"], "turnAoeEnemy": 1, "text": "마법 내성 2. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 5, "atk": 3, "hp": 8, "def": 2, "kw": ["mres:3"], "turnAoeEnemy": 1, "text": "마법 내성 3. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 6, "atk": 5, "hp": 10, "def": 2, "kw": ["mres:3"], "turnAoeEnemy": 2, "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "마법 내성 3. 등장: 모든 적 크리처에게 1 피해. 내 턴 종료 시 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_ninja_kuma', name: '닌자:쿠마', attr: 'M', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "거대한 곰의 가면을 쓴 닌자. 주문이 그를 겨누는 순간, 몸에서 뿜어 나온 폭풍이 전장을 뒤흔든다.",
    lv: [
      {"cost": 3, "atk": 4, "hp": 2, "def": 0, "kw": ["rush"], "spellReflect": 2, "text": "속공. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 2 피해."},
      {"cost": 4, "atk": 5, "hp": 3, "def": 0, "kw": ["rush"], "spellReflect": 3, "text": "속공. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 3 피해."},
      {"cost": 5, "atk": 7, "hp": 5, "def": 1, "kw": ["rush", "pierce"], "spellReflect": 4, "text": "속공, 관통. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 4 피해."}
    ]
  });
  C.push({
    id: 'm_summon_copy', name: '소환수 복제', attr: 'M', type: 'spell', rarity: 'legend', pack: 'G1',
    lore: "거울 같은 수면에 비친 환영을 그대로 빚어낸다. 복제된 늑대는 진짜와 똑같이 달려든다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "summonToken", "token": "tok_wolf2", "count": 1}, {"op": "buffRandomAlly", "n": 1, "atk": 1, "hp": 1}], "text": "빈 칸에 늑대(2/2) 1마리를 소환하고, 무작위 아군 크리처 1명 +1/+1."},
      {"cost": 5, "target": "none", "eff": [{"op": "summonToken", "token": "tok_wolf3", "count": 1}, {"op": "buffRandomAlly", "n": 1, "atk": 2, "hp": 2}], "text": "빈 칸에 늑대(3/3) 1마리를 소환하고, 무작위 아군 크리처 1명 +2/+2."},
      {"cost": 6, "target": "none", "eff": [{"op": "summonToken", "token": "tok_wolf4", "count": 2}, {"op": "buffRandomAlly", "n": 2, "atk": 2, "hp": 2}], "text": "빈 칸에 야성 늑대(4/4) 2마리를 소환하고, 무작위 아군 크리처 2명 +2/+2."}
    ]
  });
  C.push({
    id: 'm_wisp', name: '윌오위습', attr: 'M', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "길 잃은 자의 등불로 따라오는 작은 푸른 불꽃. 소환되면 맑은 마력을 한 모금 남긴다.",
    evolveOnHeroLevel: 2, evolveTo: 'm_lightning_servant',
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "등장: 마나 +2."}
    ]
  });
  C.push({
    id: 'm_wolf_phantom', name: '늑대의 환영', attr: 'M', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "푸른 안개 속에서 달려 나오는 늑대의 환영. 그 울음소리에 아군의 창끝이 번뜩인다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "def": 0, "kw": ["rush"], "entry": [{"op": "buffAllAlly", "atk": 1}], "text": "속공. 등장: 내 크리처 모두 공격력 +1."},
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": ["rush"], "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "속공. 등장: 내 크리처 모두 +1/+1."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 0, "kw": ["rush"], "entry": [{"op": "buffAllAlly", "atk": 2}], "text": "속공. 등장: 내 크리처 모두 공격력 +2."}
    ]
  });
  C.push({
    id: 'm_automata_eliza', name: '오토마타:엘리자', attr: 'M', type: 'creature', rarity: 'epic', pack: 'G4',
    lore: "스스로 걸어 다니는 인형 병기. 매 턴 태엽이 감기며 날카로워지고, 마침내 전장을 가로지른다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": [], "turnAtkGrow": 1, "text": "매 내 턴 시작 시 공격력 +1."},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": [], "turnAtkGrow": 2, "text": "매 내 턴 시작 시 공격력 +2."},
      {"cost": 4, "atk": 6, "hp": 6, "def": 1, "kw": ["rush"], "turnAtkGrow": 2, "text": "속공. 매 내 턴 시작 시 공격력 +2."}
    ]
  });
  C.push({
    id: 'm_mage_miri', name: '마법사:미리', attr: 'M', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "장난기가 많은 마법 소녀. 손끝에서 태어난 작은 마력구들이 통통 튀며 적진을 휩쓸고 다닌다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 3, "def": 0, "kw": [], "turnAoeEnemy": 1, "text": "내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 4, "atk": 2, "hp": 5, "def": 0, "kw": [], "turnAoeEnemy": 1, "text": "내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 5, "atk": 3, "hp": 6, "def": 1, "kw": [], "turnAoeEnemy": 2, "text": "내 턴 종료 시 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_mana_shield', name: '마나쉴드', attr: 'M', type: 'spell', rarity: 'rare', pack: 'G1',
    lore: "푸른 마력의 막이 아군 전원을 감싼다. 겉으로는 보이지 않지만, 칼날은 미끄러질 뿐이다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 1}], "text": "내 모든 크리처의 방어 +1."},
      {"cost": 3, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 0, "hp": 1, "def": 2}], "text": "내 모든 크리처 +0/+1, 방어 +2."},
      {"cost": 4, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 0, "hp": 2, "def": 3}], "text": "내 모든 크리처 +0/+2, 방어 +3."}
    ]
  });
  C.push({
    id: 'm_ninja_hanzo', name: '닌자: 한조', attr: 'M', type: 'creature', rarity: 'hero', pack: 'V56',
    lore: "달빛 아래 그림자처럼 움직이는 닌자. 그가 진짜인지 분신인지 알아챈 자는 아직 없다.",
    lv: [
      {"cost": 5, "atk": 7, "hp": 5, "def": 2, "kw": [], "onSpellTargetSwapLog": {"log": "tok_hanzo_log", "clone": "tok_hanzo_clone"}, "text": "주문의 타겟이 될 때 빈 아군 칸에 분신(7/5, 방어 2)을 소환하고, 자신은 통나무로 변신한다."},
      {"cost": 6, "atk": 9, "hp": 6, "def": 2, "kw": [], "onSpellTargetSwapLog": {"log": "tok_hanzo_log", "clone": "tok_hanzo_clone"}, "text": "주문의 타겟이 될 때 빈 아군 칸에 분신(9/6, 방어 2)을 소환하고, 자신은 통나무로 변신한다."},
      {"cost": 7, "atk": 11, "hp": 7, "def": 2, "kw": [], "onSpellTargetSwapLog": {"log": "tok_hanzo_log", "clone": "tok_hanzo_clone"}, "text": "주문의 타겟이 될 때 빈 아군 칸에 분신(11/7, 방어 2)을 소환하고, 자신은 통나무로 변신한다."}
    ]
  });
  C.push({
    id: 'm_sky_dragon_spira', name: '비룡:스피라', attr: 'M', type: 'creature', rarity: 'legend', pack: 'G2',
    lore: "하늘을 지배하는 푸른 비룡. 구름 사이를 가르는 그림자만으로도 적의 기세가 꺾인다.",
    lv: [
      {"cost": 6, "atk": 7, "hp": 8, "def": 2, "kw": ["pierce"], "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "관통. 등장: 모든 적 크리처에게 1 피해."},
      {"cost": 7, "atk": 9, "hp": 10, "def": 2, "kw": ["pierce", "rush"], "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "관통, 속공. 등장: 모든 적 크리처에게 2 피해."},
      {"cost": 8, "atk": 12, "hp": 13, "def": 3, "kw": ["pierce", "rush", "reborn:5"], "entry": [{"op": "dmgAllEnemy", "v": 3}], "text": "관통, 속공, 부활 5. 등장: 모든 적 크리처에게 3 피해."}
    ]
  });
  C.push({
    id: 'm_icebolt', name: '아이스볼트', attr: 'M', type: 'spell', rarity: 'common', pack: 'G1',
    lore: "손끝에서 튀어나간 얼음 화살이 적을 꿰뚫고 몸을 얼어붙게 한다.",
    lv: [
      {"cost": 1, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2}, {"op": "debuffChosenEnemy", "atk": -1}], "text": "적 크리처 1명에게 2 피해, 공격력 -1."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}, {"op": "debuffChosenEnemy", "atk": -1}], "text": "적 크리처 1명에게 3 피해, 공격력 -1."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "debuffChosenEnemy", "atk": -2}], "text": "적 크리처 1명에게 4 피해, 공격력 -2."}
    ]
  });
  C.push({
    id: 'm_imp', name: '임프', attr: 'M', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "작은 뿔이 달린 장난꾸러기 마물. 얕보면 발목을 물린다.",
    evolveOnHeroLevel: 2, evolveTo: 'm_fire_servant',
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'm_soul_drain', name: '소울드레인', attr: 'M', type: 'spell', rarity: 'rare', pack: 'G1',
    lore: "푸른 빛줄기가 상대의 어둠을 빨아들여 내 어둠으로 바꾼다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "상대의 가장 많은 자원 -1, 어둠 +1."},
      {"cost": 2, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 2}, {"op": "addRes", "attr": "D", "v": 2}], "text": "상대의 가장 많은 자원 -2, 어둠 +2."},
      {"cost": 3, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 3}, {"op": "addRes", "attr": "D", "v": 3}], "text": "상대의 가장 많은 자원 -3, 어둠 +3."}
    ]
  });
  C.push({
    id: 'm_time_reversal', name: '궁극:시간역행', attr: 'M', type: 'spell', rarity: 'legend', pack: 'G1',
    lore: "시간의 강물이 거꾸로 흐른다. 지나간 마법이 손안에 되돌아오고, 마력이 끝없이 솟아오른다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 3}, {"op": "nextTurnRes", "attr": "M", "v": 2}, {"op": "recallRandom", "n": 1}], "text": "마나 +3, 다음 내 턴 시작 시 마나 +2, 내 묘지에서 무작위 카드 1장을 손패로."},
      {"cost": 5, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 4}, {"op": "nextTurnRes", "attr": "M", "v": 2}, {"op": "recallRandom", "n": 1}, {"op": "healHero", "v": 3}], "text": "마나 +4, 다음 내 턴 시작 시 마나 +2, 내 묘지에서 무작위 카드 1장을 손패로, 내 영웅 3 회복."},
      {"cost": 6, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 6}, {"op": "nextTurnRes", "attr": "M", "v": 3}, {"op": "recallRandom", "n": 2}, {"op": "healHero", "v": 5}], "text": "마나 +6, 다음 내 턴 시작 시 마나 +3, 내 묘지에서 무작위 카드 2장을 손패로, 내 영웅 5 회복."}
    ]
  });
  C.push({
    id: 'm_white_shark', name: '백상어', attr: 'M', type: 'creature', rarity: 'rare', pack: 'WNB',
    lore: "푸른 바다를 떠도는 백상어. 등에 난 상처 자국만큼이나 사나운 녀석이다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "turnAoeEnemy": 1, "text": "내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": [], "turnAoeEnemy": 1, "text": "내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 1, "kw": [], "turnAoeEnemy": 2, "text": "내 턴 종료 시 모든 적 크리처에게 2 피해."}
    ]
  });
  // --- 빛(L) — 천사:미카에라 · 파멸기계:성 · 기사 · 레이디 셰르 · 요부:메르나 · 구원의 기도 · 저격지시 · 도둑:세비아 · 투신의 펀치 · 바람의 검 · 뒷거래 · 카메라걸 · 투석기 · 무희 · 대천사:니케로아 · 기계골렘:단트루거 · 힐링 · 백의의 나오 · 페르소나:나오 · 질풍검 테온 ---
  C.push({
    id: 'l_angel_mikaela', name: '천사:미카에라', attr: 'L', type: 'creature', rarity: 'legend', pack: 'G2',
    lore: "작은 빛의 천사들을 거느린 대천사. 싸우는 내내 하늘에서 내려온 작은 날갯짓이 상처를 감싼다.",
    lv: [
      {"cost": 4, "atk": 1, "hp": 8, "def": 1, "kw": ["guard", "mres:1"], "turnHealHero": 1, "entry": [{"op": "healAllAllyCreatures", "v": 1}], "text": "수호, 마법 내성 1. 매 내 턴 시작 시 내 영웅 1 회복. 등장: 내 크리처 모두 1 회복."},
      {"cost": 5, "atk": 3, "hp": 10, "def": 2, "kw": ["guard", "mres:2"], "turnHealHero": 2, "entry": [{"op": "healAllAllyCreatures", "v": 2}], "text": "수호, 마법 내성 2. 매 내 턴 시작 시 내 영웅 2 회복. 등장: 내 크리처 모두 2 회복."},
      {"cost": 6, "atk": 4, "hp": 13, "def": 2, "kw": ["guard", "mres:2", "reborn:5"], "turnHealHero": 2, "entry": [{"op": "healAllAllyCreatures", "v": 3}, {"op": "healHero", "v": 3}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "수호, 마법 내성 2, 부활 5. 매 내 턴 시작 시 내 영웅 2 회복. 등장: 내 크리처 모두 3 회복 및 +1/+1, 내 영웅 3 회복."}
    ]
  });
  C.push({
    id: 'l_doom_machine_seong', name: '파멸기계:성', attr: 'L', type: 'creature', rarity: 'primordial', pack: 'G4',
    lore: "고대 파멸기계 시리즈의 한 대. 성(聖)의 문양이 새겨진 백금빛 기체는 마법을 삼키고 되돌려 보낸다.",
    lv: [
      {"cost": 5, "atk": 6, "hp": 7, "def": 2, "kw": ["guard", "mres:2"], "spellReflect": 2, "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 1}], "text": "수호, 마법 내성 2. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 2 피해. 등장: 내 크리처 모두 +0/+1."},
      {"cost": 6, "atk": 9, "hp": 10, "def": 2, "kw": ["guard", "mres:3"], "spellReflect": 3, "turnHealHero": 1, "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 1}, {"op": "healHero", "v": 3}], "text": "수호, 마법 내성 3. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 3 피해. 매 내 턴 시작 시 내 영웅 1 회복. 등장: 내 크리처 모두 +1/+1, 내 영웅 3 회복."},
      {"cost": 7, "atk": 12, "hp": 13, "def": 3, "kw": ["guard", "pierce", "mres:4"], "spellReflect": 4, "turnHealHero": 2, "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 2}, {"op": "healHero", "v": 4}, {"op": "grantKeywordAllAlly", "kw": "guard"}], "text": "수호, 관통, 마법 내성 4. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 4 피해. 매 내 턴 시작 시 내 영웅 2 회복. 등장: 내 크리처 모두 +1/+2, 내 영웅 4 회복 및 수호 부여."}
    ]
  });
  C.push({
    id: 'l_knight', name: '기사', attr: 'L', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "성기사단의 견습 기사. 빛나는 갑옷만큼이나 묵직한 검을 들고 묵묵히 진형을 지킨다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 3, "hp": 5, "def": 1, "kw": [], "text": "—"},
      {"cost": 4, "atk": 4, "hp": 7, "def": 1, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'l_lady_serre', name: '레이디 셰르', attr: 'L', type: 'creature', rarity: 'hero', pack: 'G1',
    lore: "우아한 미소 뒤에 괴도의 민첩함을 감춘 아가씨. 적이 눈을 깜빡이는 사이 그녀는 이미 품 안에 들어와 있다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": ["rush", "ignoreGuard"], "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "속공, 수호 무시. 등장: 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "atk": 5, "hp": 5, "def": 0, "kw": ["rush", "ignoreGuard", "pierce"], "text": "속공, 수호 무시, 관통."},
      {"cost": 5, "atk": 8, "hp": 7, "def": 1, "kw": ["rush", "ignoreGuard", "pierce", "vamp"], "text": "속공, 수호 무시, 관통, 흡혈."}
    ]
  });
  C.push({
    id: 'l_merna', name: '요부:메르나', attr: 'L', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "빛나는 미소로 적의 시선을 사로잡은 뒤, 상대의 생기를 빨아들여 스스로를 치유하는 요부.",
    cycleTurns: 3, cycleTransformTo: 'l_dancer', cycleReason: '가면의 춤',
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": ["vamp"], "turnHealHero": 1, "text": "흡혈. 매 내 턴 시작 시 내 영웅 1 회복."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 1, "kw": ["vamp"], "turnHealHero": 1, "text": "흡혈. 매 내 턴 시작 시 내 영웅 1 회복."},
      {"cost": 5, "atk": 6, "hp": 8, "def": 1, "kw": ["vamp", "rush"], "turnHealHero": 2, "text": "흡혈, 속공. 매 내 턴 시작 시 내 영웅 2 회복."}
    ]
  });
  C.push({
    id: 'l_prayer_salvation', name: '구원의 기도', attr: 'L', type: 'spell', rarity: 'legend', pack: 'G4',
    lore: "무릎 꿇고 손을 모으는 순간, 하늘에서 따스한 빛이 쏟아져 쓰러진 동료들까지 다시 일어서게 한다.",
    lv: [
      {"cost": 5, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 99}, {"op": "healHero", "v": 5}, {"op": "reviveFromCemetery", "n": 1, "hpPct": 50}], "text": "내 모든 크리처를 완전 회복하고 내 영웅 5 회복, 내 묘지에서 무작위 아군 크리처 1장을 빈 레인에 부활(최대 HP의 50%)."},
      {"cost": 6, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 99}, {"op": "healHero", "v": 8}, {"op": "reviveFromCemetery", "n": 1, "hpPct": 100}], "text": "내 모든 크리처를 완전 회복하고 내 영웅 8 회복, 내 묘지에서 무작위 아군 크리처 1장을 빈 레인에 완전히 부활."},
      {"cost": 8, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 99}, {"op": "healHero", "v": 12}, {"op": "reviveFromCemetery", "n": 2, "hpPct": 100}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "내 모든 크리처를 완전 회복하고 내 영웅 12 회복, 내 묘지에서 무작위 아군 크리처 2장을 빈 레인에 완전히 부활, 내 크리처 모두 +1/+1."}
    ]
  });
  C.push({
    id: 'l_snipe_command', name: '저격지시', attr: 'L', type: 'spell', rarity: 'common', pack: 'G1',
    lore: "짧은 휘파람 소리와 함께 화살이 날아든다. 두꺼운 갑옷도 화살 앞에서는 무용지물이다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2, "ignoreDef": true}], "text": "방어를 무시하고 적 크리처 1명에게 2 피해."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3, "ignoreDef": true}], "text": "방어를 무시하고 적 크리처 1명에게 3 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4, "ignoreDef": true}], "text": "방어를 무시하고 적 크리처 1명에게 4 피해."}
    ]
  });
  C.push({
    id: 'l_thief_sevia', name: '도둑:세비아', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "발소리 없는 흰 망토의 도둑. 적의 허점만 골라 재빠르게 단검을 꽂아 넣는다.",
    lv: [
      {"cost": 2, "atk": 4, "hp": 2, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 3, "atk": 5, "hp": 2, "def": 0, "kw": ["rush"], "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "속공. 등장: 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "atk": 7, "hp": 3, "def": 0, "kw": ["rush", "ignoreGuard"], "text": "속공, 수호 무시."}
    ]
  });
  C.push({
    id: 'l_titan_punch', name: '투신의 펀치', attr: 'L', type: 'spell', rarity: 'epic', pack: 'G4',
    lore: "하늘을 찢는 주먹이 적의 한가운데로 꽂힌다. 충격파가 옆자리까지 그대로 밀려간다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "chain", "v": 5, "v2": 2}], "text": "지정한 적 크리처에게 5 피해, 양옆 적 크리처에게 2 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "chain", "v": 7, "v2": 3}], "text": "지정한 적 크리처에게 7 피해, 양옆 적 크리처에게 3 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "chain", "v": 9, "v2": 4}], "text": "지정한 적 크리처에게 9 피해, 양옆 적 크리처에게 4 피해."}
    ]
  });
  C.push({
    id: 'l_wind_sword', name: '바람의 검', attr: 'L', type: 'spell', rarity: 'rare', pack: 'G3',
    lore: "보이지 않는 칼날이 바람을 가른다. 칼날이 스쳐 지나간 뒤에야 상처가 드러난다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5}], "text": "적 크리처 1명에게 5 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 6}], "text": "적 크리처 1명에게 6 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 8}], "text": "적 크리처 1명에게 8 피해."}
    ]
  });
  C.push({
    id: 'l_backdoor', name: '뒷거래', attr: 'L', type: 'spell', rarity: 'rare', pack: 'G2',
    lore: "어두운 골목에서 수상한 거래가 오간다. 잃는 쪽은 빈손, 얻는 쪽은 한 자루의 빛.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 1}, {"op": "addRes", "attr": "L", "v": 1}], "text": "상대의 가장 많은 자원 -1, 빛 +1."},
      {"cost": 2, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 2}, {"op": "addRes", "attr": "L", "v": 2}], "text": "상대의 가장 많은 자원 -2, 빛 +2."},
      {"cost": 3, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 2}, {"op": "addRes", "attr": "L", "v": 3}], "text": "상대의 가장 많은 자원 -2, 빛 +3."}
    ]
  });
  C.push({
    id: 'l_camera_girl', name: '카메라걸', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G3',
    lore: "전장의 순간을 사진에 담는 소녀. 셔터 소리가 울릴 때마다 아군의 기세가 오른다.",
    lv: [
      {"cost": 1, "atk": 0, "hp": 4, "def": 0, "kw": [], "turnHealHero": 1, "text": "매 내 턴 시작 시 내 영웅 1 회복."},
      {"cost": 2, "atk": 0, "hp": 5, "def": 0, "kw": [], "turnHealHero": 1, "text": "매 내 턴 시작 시 내 영웅 1 회복."},
      {"cost": 3, "atk": 1, "hp": 6, "def": 0, "kw": [], "turnHealHero": 2, "text": "매 내 턴 시작 시 내 영웅 2 회복."}
    ]
  });
  C.push({
    id: 'l_catapult', name: '투석기', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "성벽 위에 놓인 목제 투석기. 두둥탁, 돌덩이가 날아가 적 영웅의 진지를 흔든다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "dmgEnemyHero", "v": 1}], "text": "등장: 상대 영웅에게 1 피해."},
      {"cost": 3, "atk": 0, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "dmgEnemyHero", "v": 2}], "text": "등장: 상대 영웅에게 2 피해."},
      {"cost": 4, "atk": 0, "hp": 6, "def": 1, "kw": [], "entry": [{"op": "dmgEnemyHero", "v": 3}], "text": "등장: 상대 영웅에게 3 피해."}
    ]
  });
  C.push({
    id: 'l_dancer', name: '무희', attr: 'L', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "축제의 광장에서 춤추는 무희. 화려한 치맛자락이 바람에 휘날린다.",
    evolveOnHeroLevel: 2, evolveTo: 'l_merna',
    cycleTurns: 3, cycleTransformTo: 'l_merna', cycleReason: '매혹의 춤',
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'l_nikeroa', name: '대천사:니케로아', attr: 'L', type: 'creature', rarity: 'primordial', pack: 'G3',
    lore: "빛의 여신의 명을 받아 내려온 최고위 천사. 그녀의 날개가 펼쳐지는 동안에는 결코 쓰러지지 않는다.",
    lv: [
      {"cost": 5, "atk": 6, "hp": 9, "def": 2, "kw": ["guard", "reborn:5", "mres:2"], "turnHealHero": 1, "entry": [{"op": "healAllAllyCreatures", "v": 2}, {"op": "healHero", "v": 4}], "text": "수호, 부활 5, 마법 내성 2. 매 내 턴 시작 시 내 영웅 1 회복. 등장: 내 크리처 모두 2 회복, 내 영웅 4 회복."},
      {"cost": 6, "atk": 9, "hp": 12, "def": 3, "kw": ["guard", "reborn:7", "mres:3"], "turnHealHero": 2, "entry": [{"op": "healAllAllyCreatures", "v": 3}, {"op": "buffAllAlly", "atk": 1, "hp": 1}, {"op": "healHero", "v": 6}], "text": "수호, 부활 7, 마법 내성 3. 매 내 턴 시작 시 내 영웅 2 회복. 등장: 내 크리처 모두 3 회복 및 +1/+1, 내 영웅 6 회복."},
      {"cost": 7, "atk": 13, "hp": 16, "def": 4, "kw": ["guard", "reborn:10", "mres:4", "pierce"], "turnHealHero": 3, "entry": [{"op": "healAllAllyCreatures", "v": 4}, {"op": "buffAllAlly", "atk": 2, "hp": 2}, {"op": "healHero", "v": 10}, {"op": "reviveFromCemetery", "n": 1, "hpPct": 50}], "text": "수호, 부활 10, 마법 내성 4, 관통. 매 내 턴 시작 시 내 영웅 3 회복. 등장: 내 크리처 모두 4 회복 및 +2/+2, 내 영웅 10 회복, 내 묘지의 크리처 1장을 50% 체력으로 부활."}
    ]
  });
  C.push({
    id: 'l_dantruger', name: '기계골렘:단트루거', attr: 'L', type: 'creature', rarity: 'epic', pack: 'G4',
    lore: "거대한 백금빛 기계 골렘. 쓰러지는 순간에도 몸속의 빛이 폭발해 주변을 휩쓴다.",
    lv: [
      {"cost": 4, "atk": 5, "hp": 4, "def": 1, "kw": [], "death": [{"op": "dmgAllEnemy", "v": 2}], "text": "유언: 모든 적 크리처에게 2 피해."},
      {"cost": 5, "atk": 7, "hp": 5, "def": 1, "kw": [], "death": [{"op": "dmgAllEnemy", "v": 3}], "text": "유언: 모든 적 크리처에게 3 피해."},
      {"cost": 6, "atk": 9, "hp": 6, "def": 2, "kw": ["pierce"], "death": [{"op": "dmgAllEnemy", "v": 4}], "text": "관통. 유언: 모든 적 크리처에게 4 피해."}
    ]
  });
  C.push({
    id: 'l_healing', name: '힐링', attr: 'L', type: 'spell', rarity: 'common', pack: 'G2',
    lore: "따뜻한 빛이 감싸며 상처가 아물어 간다. 하늘의 은총이다.",
    lv: [
      {"cost": 1, "target": "allyCreature", "eff": [{"op": "healChosenAlly", "v": 4}], "text": "아군 크리처 1명의 체력을 4 회복."},
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "healChosenAlly", "v": 7}], "text": "아군 크리처 1명의 체력을 7 회복."},
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "healChosenAlly", "v": 10}, {"op": "buffChosenAlly", "atk": 0, "hp": 1}], "text": "아군 크리처 1명의 체력을 10 회복하고 +0/+1."}
    ]
  });
  C.push({
    id: 'l_nao_white', name: '백의의 나오', attr: 'L', type: 'creature', rarity: 'legend', pack: 'G4',
    lore: "하얀 옷을 입은 자가 다시 검은 옷을 입는다. 그는 몇 번이고 일어나 동료들의 앞을 막아선다.",
    lv: [
      {"cost": 5, "atk": 3, "hp": 9, "def": 2, "kw": ["guard", "reborn:4"], "death": [{"op": "reviveFromCemetery", "n": 1, "hpPct": 50}], "text": "수호, 부활 4. 유언: 내 묘지의 크리처 1장을 50% 체력으로 부활."},
      {"cost": 6, "atk": 5, "hp": 12, "def": 3, "kw": ["guard", "reborn:6"], "death": [{"op": "reviveFromCemetery", "n": 1, "hpPct": 70}], "text": "수호, 부활 6. 유언: 내 묘지의 크리처 1장을 70% 체력으로 부활."},
      {"cost": 7, "atk": 7, "hp": 15, "def": 4, "kw": ["guard", "reborn:8", "pierce"], "death": [{"op": "reviveFromCemetery", "n": 1, "hpPct": 100}], "text": "수호, 부활 8, 관통. 유언: 내 묘지의 크리처 1장을 완전한 체력으로 부활."}
    ]
  });
  C.push({
    id: 'l_persona_nao', name: '페르소나:나오', attr: 'L', type: 'creature', rarity: 'hero', pack: 'G1',
    lore: "흰 옷을 입은 신비로운 치유사. 죽어 가는 동료의 곁에 서면, 그는 다시 숨을 쉬기 시작한다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 5, "def": 1, "kw": ["guard"], "entry": [{"op": "healAllAllyCreatures", "v": 1}], "text": "수호. 등장: 내 크리처 모두 1 회복."},
      {"cost": 4, "atk": 5, "hp": 8, "def": 2, "kw": ["guard", "mres:2"], "entry": [{"op": "healAllAllyCreatures", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "수호, 마법 내성 2. 등장: 내 크리처 모두 2 회복 및 +1/+1."},
      {"cost": 5, "atk": 8, "hp": 12, "def": 3, "kw": ["guard", "mres:3", "reborn:4"], "entry": [{"op": "healAllAllyCreatures", "v": 3}, {"op": "buffAllAlly", "atk": 2, "hp": 2}], "death": [{"op": "reviveFromCemetery", "n": 1, "hpPct": 50}], "text": "수호, 마법 내성 3, 부활 4. 등장: 내 크리처 모두 3 회복 및 +2/+2. 유언: 내 묘지의 크리처 1장을 50% 체력으로 부활."}
    ]
  });
  C.push({
    id: 'l_wind_sword_teon', name: '질풍검 테온', attr: 'L', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "바람처럼 빠른 검사. 그의 칼날은 바람을 타고 점점 더 날카로워진다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": ["rush"], "turnAtkGrow": 1, "text": "속공. 매 내 턴 시작 시 공격력 +1."},
      {"cost": 4, "atk": 4, "hp": 5, "def": 0, "kw": ["rush"], "turnAtkGrow": 1, "text": "속공. 매 내 턴 시작 시 공격력 +1."},
      {"cost": 5, "atk": 6, "hp": 6, "def": 1, "kw": ["rush", "pierce"], "turnAtkGrow": 2, "text": "속공, 관통. 매 내 턴 시작 시 공격력 +2."}
    ]
  });
  // --- 어둠(D) — 야수인:유르겐 · 피의 갑주 · 파멸기계:막 · 리자드맨 궁수 · 메두사 · 석화소환 · 뱀파이어 영웅:세이라 · 뱀파이어 · 마녀:제제노아 · 망령 소환 · 흡혈박쥐 · 다크엘프 · 데몬:파르녹 · 틴타르카의 단검 · 마녀:요르제라 · 유령 추적자 · 무덤 골렘 · 데몬:피요젠요르 · 궁극:사신 소환 · 스켈레톤 킹 ---
  C.push({
    id: 'd_beastman_jurgen', name: '야수인: 유르겐', attr: 'D', type: 'creature', rarity: 'hero', pack: 'V56',
    lore: "달빛 아래 거대한 늑대인간으로 변하는 사나이. 죽음의 문턱에서 그는 더 사나운 야수로 일어난다.",
    lv: [
      {"cost": 7, "atk": 5, "hp": 10, "def": 2, "kw": [], "turnRes": {"attr": "D", "v": 1}, "onFatalTransform": {"to": "tok_beast_jurgen", "gainRes": {"attr": "D", "v": 1}}, "text": "매 내 턴 시작 시 어둠 +1. 죽기 직전에 어둠 +1을 얻고 「야수: 유르겐」(6/12, 방어 2)으로 변신한다."},
      {"cost": 8, "atk": 6, "hp": 12, "def": 2, "kw": [], "turnRes": {"attr": "D", "v": 1}, "onFatalTransform": {"to": "tok_beast_jurgen", "gainRes": {"attr": "D", "v": 1}}, "text": "매 내 턴 시작 시 어둠 +1. 죽기 직전에 어둠 +1을 얻고 「야수: 유르겐」(8/14, 방어 2)으로 변신한다."},
      {"cost": 9, "atk": 7, "hp": 14, "def": 2, "kw": [], "turnRes": {"attr": "D", "v": 1}, "onFatalTransform": {"to": "tok_beast_jurgen", "gainRes": {"attr": "D", "v": 1}}, "text": "매 내 턴 시작 시 어둠 +1. 죽기 직전에 어둠 +1을 얻고 「야수: 유르겐」(10/16, 방어 2)으로 변신한다."}
    ]
  });
  C.push({
    id: 'd_blood_armor', name: '피의 갑주', attr: 'D', type: 'spell', rarity: 'legend', pack: 'G4',
    lore: "흘린 피가 굳어 검붉은 갑옷이 된다. 단단할수록 더 많은 희생이 깃들어 있다.",
    lv: [
      {"cost": 4, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 1, "hp": 1, "def": 3}], "text": "아군 크리처 1명 +1/+1, 방어 +3."},
      {"cost": 5, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 1, "hp": 2, "def": 4}], "text": "아군 크리처 1명 +1/+2, 방어 +4."},
      {"cost": 6, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 2, "hp": 2, "def": 6}, {"op": "grantKeywordChosenAlly", "kw": "guard"}], "text": "아군 크리처 1명 +2/+2, 방어 +6 및 수호 부여."}
    ]
  });
  C.push({
    id: 'd_doom_machine_mak', name: '파멸기계:막', attr: 'D', type: 'creature', rarity: 'primordial', pack: 'G4',
    lore: "고대 파멸기계 시리즈의 한 대. 막(幕)의 문양이 새겨진 흑자색 기체는 피를 빨아들이며 부서져도 재로 다시 일어난다.",
    lv: [
      {"cost": 5, "atk": 6, "hp": 7, "def": 1, "kw": ["vamp", "pierce"], "entry": [{"op": "drainEnemyRes", "v": 1}], "death": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "흡혈, 관통. 등장: 상대의 가장 많은 자원 -1. 유언: 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 6, "atk": 9, "hp": 10, "def": 2, "kw": ["vamp", "pierce", "guard"], "entry": [{"op": "drainEnemyRes", "v": 2}], "death": [{"op": "dmgAllEnemy", "v": 1}], "text": "흡혈, 관통, 수호. 등장: 상대의 가장 많은 자원 -2. 유언: 모든 적 크리처에게 1 피해."},
      {"cost": 7, "atk": 12, "hp": 13, "def": 3, "kw": ["vamp", "pierce", "guard", "reborn:5"], "turnAtkGrow": 1, "entry": [{"op": "drainEnemyRes", "v": 2}, {"op": "discardRandomEnemy", "n": 1}], "death": [{"op": "dmgAllEnemy", "v": 2}], "text": "흡혈, 관통, 수호, 부활 5. 매 내 턴 시작 시 공격력 +1. 등장: 상대의 가장 많은 자원 -2, 상대는 무작위로 손패 1장을 버립니다. 유언: 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'd_lizardman_archer', name: '리자드맨 궁수', attr: 'D', type: 'creature', rarity: 'common', pack: 'G3',
    lore: "늪지대의 리자드맨 부족 궁수. 젖은 비늘 사이로 날카로운 눈이 번뜩인다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'd_medusa', name: '메두사', attr: 'D', type: 'creature', rarity: 'rare', pack: 'G2',
    lore: "머리카락이 뱀처럼 꿈틀거리는 메두사. 그 시선에 닿은 적은 서서히 돌이 되어 간다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 3, "def": 0, "kw": [], "poisonStrike": 2, "text": "공격한 적에게 독 2를 부여한다."},
      {"cost": 4, "atk": 4, "hp": 4, "def": 0, "kw": [], "poisonStrike": 3, "text": "공격한 적에게 독 3을 부여한다."},
      {"cost": 5, "atk": 5, "hp": 5, "def": 0, "kw": ["mres:1"], "poisonStrike": 4, "text": "마법 내성 1. 공격한 적에게 독 4를 부여한다."}
    ]
  });
  C.push({
    id: 'd_petrify_summon', name: '석화소환', attr: 'D', type: 'spell', rarity: 'epic', pack: 'G2',
    lore: "석화의 저주를 담은 주문서. 펼치는 순간 적의 살갗이 회색빛으로 굳어 버린다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -3}], "text": "적 크리처 1명을 석화시킨다(능력·키워드 봉인, 공격력 -3)."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -4}, {"op": "dmgChosen", "v": 2}], "text": "적 크리처 1명을 석화시키고(능력 봉인, 공격력 -4) 2 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -5}, {"op": "dmgChosen", "v": 3}], "text": "적 크리처 1명을 석화시키고 공격력 -5, 3 피해."}
    ]
  });
  C.push({
    id: 'd_vampire_hero_seira', name: '뱀파이어 영웅:세이라', attr: 'D', type: 'creature', rarity: 'legend', pack: 'G2',
    lore: "적의 생기를 빨아들이며 끝없이 강해지는 뱀파이어. 그녀의 창끝에는 붉은 달빛이 맺혀 있다.",
    lv: [
      {"cost": 4, "atk": 5, "hp": 6, "def": 1, "kw": ["vamp", "pierce"], "turnHpGrow": 1, "text": "흡혈, 관통. 매 내 턴 시작 시 최대·현재 체력 +1."},
      {"cost": 5, "atk": 7, "hp": 8, "def": 1, "kw": ["vamp", "pierce"], "turnHpGrow": 1, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "흡혈, 관통. 매 내 턴 시작 시 최대·현재 체력 +1. 등장: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 6, "atk": 9, "hp": 11, "def": 2, "kw": ["vamp", "pierce", "rush"], "turnHpGrow": 2, "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "흡혈, 관통, 속공. 매 내 턴 시작 시 최대·현재 체력 +2. 등장: 무작위 적 크리처 1명에게 3 피해."}
    ]
  });
  C.push({
    id: 'd_vampire_thirst', name: '뱀파이어', attr: 'D', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "밤마다 마을을 습격하는 흡혈귀. 물린 상대의 피를 나눠 마시며 상처를 아물린다.",
    evolveOnHeroLevel: 2, evolveTo: 'd_vampire_goblin',
    lv: [
      {"cost": 2, "atk": 2, "hp": 2, "def": 0, "kw": ["vamp"], "text": "흡혈."},
      {"cost": 3, "atk": 3, "hp": 3, "def": 0, "kw": ["vamp"], "text": "흡혈."},
      {"cost": 4, "atk": 4, "hp": 5, "def": 0, "kw": ["vamp"], "text": "흡혈."}
    ]
  });
  C.push({
    id: 'd_witch_jegenoa', name: '마녀:제제노아', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "무덤에서 카드를 건져 올리는 마녀. 그녀가 주문을 읊을 때마다 묘지의 영혼이 속삭인다.",
    cycleTurns: 2, cycleTransformTo: 'd_witch_jaina', cycleReason: '달의 변신',
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 1, "kw": ["mres:1"], "turnRandomEnemy": 1, "death": [{"op": "recallRandom", "n": 1}], "text": "마법 내성 1. 매 내 턴 시작 시 무작위 적 크리처 1명에게 1 피해. 유언: 내 묘지에서 무작위 카드 1장을 손패로 되돌린다."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": ["mres:1"], "turnRandomEnemy": 1, "death": [{"op": "recallRandom", "n": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "마법 내성 1. 매 내 턴 시작 시 무작위 적 크리처 1명에게 1 피해. 유언: 내 묘지에서 무작위 카드 1장을 손패로 되돌리고 어둠 +1."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 2, "kw": ["mres:2"], "turnRandomEnemy": 2, "death": [{"op": "recallRandom", "n": 2}, {"op": "addRes", "attr": "D", "v": 1}], "text": "마법 내성 2. 매 내 턴 시작 시 무작위 적 크리처 1명에게 2 피해. 유언: 내 묘지에서 무작위 카드 2장을 손패로 되돌리고 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_wraith_summon', name: '망령 소환', attr: 'D', type: 'spell', rarity: 'rare', pack: 'G2',
    lore: "작은 제물 하나를 바치면 어둠 속에서 창백한 망령이 떠올라 주인을 따른다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "summonToken", "token": "tok_wraith", "count": 1}], "text": "빈 칸에 망령(3/2) 1명 소환."},
      {"cost": 3, "target": "none", "eff": [{"op": "summonToken", "token": "tok_wraith", "count": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "빈 칸에 망령(3/2) 1명 소환, 어둠 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "summonToken", "token": "tok_wraith", "count": 2}, {"op": "addRes", "attr": "D", "v": 1}], "text": "빈 칸에 망령(3/2) 2명 소환, 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_blood_bat', name: '흡혈박쥐', attr: 'D', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "어둠 속을 팔락이는 작은 흡혈박쥐. 한 번 물리면 피가 쏙 빠진다.",
    evolveOnHeroLevel: 2, evolveTo: 'd_vampire',
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": ["vamp"], "text": "흡혈."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": ["vamp"], "text": "흡혈."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": ["vamp"], "text": "흡혈."}
    ]
  });
  C.push({
    id: 'd_dark_elf', name: '다크엘프', attr: 'D', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "지하 도시의 다크엘프 궁수. 보랏빛 눈동자가 어둠 속에서 빛난다.",
    evolveOnHeroLevel: 2, evolveTo: 'd_witch_jaina',
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "text": "—"},
      {"cost": 4, "atk": 4, "hp": 5, "def": 0, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'd_demon_parnok', name: '데몬:파르녹', attr: 'D', type: 'creature', rarity: 'legend', pack: 'G1',
    lore: "계약을 기록하는 데몬 서기관. 그가 깃펜을 움직일 때마다 누군가의 목숨이 장부에서 지워진다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 7, "def": 2, "kw": ["guard"], "onEnemyDeath": {"res": 1, "heroDmg": 1}, "text": "수호. 적 크리처가 죽을 때마다 어둠 +1, 상대 영웅 1 피해."},
      {"cost": 5, "atk": 5, "hp": 9, "def": 2, "kw": ["guard"], "onEnemyDeath": {"res": 1, "heroDmg": 2}, "text": "수호. 적 크리처가 죽을 때마다 어둠 +1, 상대 영웅 2 피해."},
      {"cost": 6, "atk": 7, "hp": 12, "def": 3, "kw": ["guard", "mres:1"], "onEnemyDeath": {"res": 2, "heroDmg": 3}, "text": "수호, 마법 내성 1. 적 크리처가 죽을 때마다 어둠 +2, 상대 영웅 3 피해."}
    ]
  });
  C.push({
    id: 'd_tintarka_dagger', name: '틴타르카의 단검', attr: 'D', type: 'spell', rarity: 'common', pack: 'G4',
    lore: "어둠 속에서 세 자루의 단검이 번뜩인다. 어느 것이 먼저 닿을지는 아무도 모른다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 1, "n": 2}], "text": "무작위 적 크리처 2명에게 각각 1 피해."},
      {"cost": 3, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 2, "n": 2}], "text": "무작위 적 크리처 2명에게 각각 2 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 2, "n": 3}], "text": "무작위 적 크리처 3명에게 각각 2 피해."}
    ]
  });
  C.push({
    id: 'd_witch_jorgela', name: '마녀:요르제라', attr: 'D', type: 'creature', rarity: 'legend', pack: 'G2',
    lore: "죽은 자를 인형처럼 부리는 수상한 마녀. 그녀의 손짓 하나에 무덤에서 해골이 기어 나온다.",
    lv: [
      {"cost": 4, "atk": 2, "hp": 4, "def": 1, "kw": [], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 2}], "death": [{"op": "summonToken", "token": "tok_skeleton2", "count": 1}], "text": "등장: 공격력 2 이하의 무작위 적 크리처 1명을 파괴. 유언: 빈 칸에 해골(2/2) 1명 소환."},
      {"cost": 5, "atk": 3, "hp": 5, "def": 1, "kw": [], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 3}], "death": [{"op": "summonToken", "token": "tok_skeleton2", "count": 2}], "text": "등장: 공격력 3 이하의 무작위 적 크리처 1명을 파괴. 유언: 빈 칸에 해골(2/2) 2명 소환."},
      {"cost": 6, "atk": 4, "hp": 6, "def": 2, "kw": [], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 4}], "death": [{"op": "summonToken", "token": "tok_wraith", "count": 2}], "text": "등장: 공격력 4 이하의 무작위 적 크리처 1명을 파괴. 유언: 빈 칸에 망령(3/2) 2명 소환."}
    ]
  });
  C.push({
    id: 'd_ghost_tracker', name: '유령 추적자', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G1',
    lore: "안개 속을 떠도는 유령 사냥꾼. 그가 호루라기를 불면 망령들이 사방에서 모여든다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "summonToken", "token": "tok_wraith", "count": 1}], "death": [{"op": "summonToken", "token": "tok_wraith", "count": 1}], "text": "등장: 빈 칸에 망령(3/2) 1명 소환. 유언: 빈 칸에 망령(3/2) 1명 소환."},
      {"cost": 4, "atk": 3, "hp": 5, "def": 0, "kw": [], "entry": [{"op": "summonToken", "token": "tok_wraith", "count": 1}], "death": [{"op": "summonToken", "token": "tok_wraith", "count": 1}], "text": "등장: 빈 칸에 망령(3/2) 1명 소환. 유언: 빈 칸에 망령(3/2) 1명 소환."},
      {"cost": 5, "atk": 5, "hp": 6, "def": 1, "kw": ["pierce"], "entry": [{"op": "summonToken", "token": "tok_wraith", "count": 1}], "death": [{"op": "summonToken", "token": "tok_wraith", "count": 2}], "text": "관통. 등장: 빈 칸에 망령(3/2) 1명 소환. 유언: 빈 칸에 망령(3/2) 2명 소환."}
    ]
  });
  C.push({
    id: 'd_grave_golem', name: '무덤 골렘', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "묘지의 돌들이 스스로 뭉쳐 만든 골렘. 동료가 쓰러질 때마다 원한이 힘이 되어 몸을 키운다.",
    lv: [
      {"cost": 3, "atk": 0, "hp": 5, "def": 1, "kw": ["guard"], "atkPerGrave": {"per": 1, "cap": 3}, "text": "수호. 매 내 턴 시작 시 내 묘지의 크리처 수만큼 공격력이 증가합니다(최대 +3)."},
      {"cost": 4, "atk": 0, "hp": 6, "def": 1, "kw": ["guard"], "atkPerGrave": {"per": 1, "cap": 4}, "text": "수호. 매 내 턴 시작 시 내 묘지의 크리처 수만큼 공격력이 증가합니다(최대 +4)."},
      {"cost": 5, "atk": 1, "hp": 8, "def": 2, "kw": ["guard"], "atkPerGrave": {"per": 1, "cap": 5}, "text": "수호. 매 내 턴 시작 시 내 묘지의 크리처 수만큼 공격력이 증가합니다(최대 +5)."}
    ]
  });
  C.push({
    id: 'd_piyojenjor', name: '데몬:피요젠요르', attr: 'D', type: 'creature', rarity: 'primordial', pack: 'G3',
    lore: "차원의 틈에서 걸어 나온 거대한 데몬. 그가 지나가는 곳마다 어둠이 끓어오르고, 모든 것이 재가 된다.",
    lv: [
      {"cost": 5, "atk": 8, "hp": 9, "def": 2, "kw": ["vamp", "pierce"], "turnAoeEnemy": 1, "entry": [{"op": "dmgAllEnemy", "v": 2}, {"op": "drainEnemyRes", "v": 1}], "text": "흡혈, 관통. 등장: 모든 적 크리처에게 2 피해, 상대의 가장 많은 자원 -1. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 6, "atk": 11, "hp": 12, "def": 3, "kw": ["vamp", "pierce", "mres:2"], "turnAoeEnemy": 1, "entry": [{"op": "dmgAllEnemy", "v": 3}, {"op": "drainEnemyRes", "v": 1}, {"op": "discardRandomEnemy", "n": 1}], "text": "흡혈, 관통, 마법 내성 2. 등장: 모든 적 크리처에게 3 피해, 상대의 가장 많은 자원 -1, 상대는 무작위로 손패 1장을 버립니다. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 7, "atk": 15, "hp": 15, "def": 4, "kw": ["vamp", "pierce", "mres:3", "reborn:5"], "turnAoeEnemy": 2, "entry": [{"op": "dmgAllEnemy", "v": 4}, {"op": "drainEnemyRes", "v": 2}, {"op": "discardRandomEnemy", "n": 1}], "death": [{"op": "dmgEnemyHero", "v": 3}], "text": "흡혈, 관통, 마법 내성 3, 부활 5. 등장: 모든 적 크리처에게 4 피해, 상대의 가장 많은 자원 -2, 상대는 무작위로 손패 1장을 버립니다. 내 턴 종료 시 모든 적 크리처에게 2 피해. 유언: 상대 영웅에게 3 피해."}
    ]
  });
  C.push({
    id: 'd_reaper_summon', name: '궁극:사신 소환', attr: 'D', type: 'spell', rarity: 'legend', pack: 'G3',
    lore: "어둠의 문이 열리고 사신이 걸어 나온다. 가장 강한 자부터 차례대로 영혼의 명부에 오른다.",
    lv: [
      {"cost": 6, "target": "none", "eff": [{"op": "destroyStrongestEnemy"}, {"op": "dmgEnemyHero", "v": 2}], "text": "가장 공격력이 높은 적 크리처 1명을 파괴하고 상대 영웅에게 2 피해."},
      {"cost": 7, "target": "none", "eff": [{"op": "destroyStrongestEnemy"}, {"op": "destroyWeakRandomEnemy", "maxAtk": 4}, {"op": "dmgEnemyHero", "v": 3}], "text": "가장 공격력이 높은 적 크리처 1명과 공격력 4 이하의 무작위 적 크리처 1명을 파괴하고 상대 영웅에게 3 피해."},
      {"cost": 8, "target": "none", "eff": [{"op": "destroyStrongestEnemy"}, {"op": "destroyWeakRandomEnemy", "maxAtk": 5}, {"op": "dmgEnemyHero", "v": 4}, {"op": "summonToken", "token": "tok_skeleton2", "count": 1}], "text": "가장 공격력이 높은 적 크리처 1명과 공격력 5 이하의 무작위 적 크리처 1명을 파괴하고 상대 영웅에게 4 피해, 빈 칸에 해골(2/2) 1명 소환."}
    ]
  });
  C.push({
    id: 'd_skeleton_king', name: '스켈레톤 킹', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "해골 왕관을 쓴 스켈레톤 군주의 왕. 쓰러진 자리마다 해골 병사가 일어나 그의 군대는 끝없이 불어난다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 6, "def": 1, "kw": ["guard"], "entry": [{"op": "summonToken", "token": "tok_skeleton", "count": 1}], "onEnemyDeath": {"res": 1, "heroDmg": 0}, "text": "수호. 등장: 빈 칸에 해골(1/1) 1명 소환. 적 크리처가 죽을 때마다 어둠 +1."},
      {"cost": 5, "atk": 5, "hp": 8, "def": 1, "kw": ["guard"], "entry": [{"op": "summonToken", "token": "tok_skeleton2", "count": 1}], "onEnemyDeath": {"res": 1, "heroDmg": 0}, "text": "수호. 등장: 빈 칸에 해골(2/2) 1명 소환. 적 크리처가 죽을 때마다 어둠 +1."},
      {"cost": 6, "atk": 7, "hp": 10, "def": 2, "kw": ["guard"], "entry": [{"op": "summonToken", "token": "tok_skeleton2", "count": 2}], "onEnemyDeath": {"res": 1, "heroDmg": 0}, "text": "수호. 등장: 빈 칸에 해골(2/2) 2명 소환. 적 크리처가 죽을 때마다 어둠 +1."}
    ]
  });
  // --- 자연(N) — 오로라 드래곤 · 작은 하마 · 포획 · 지휘 사냥 · 파멸기계:초 · 땅을 가르기 · 매 · 유인 · 호랑이:헥타 · 늑대 · 발톱 부러뜨리기 · 발톱연마 · 궁극:생명의 파도 · 나눠먹기 · 슈르카 · 그랜드엘프:엘레노아 · 퀸 만드라고라 · 맹독의 창 · 코뿔소 · 겨울잠 ---
  C.push({
    id: 'n_aurora_dragon', name: '오로라 드래곤', attr: 'N', type: 'creature', rarity: 'legend', pack: 'G4',
    lore: "하늘을 하늘색 커튼처럼 덮는 거대한 드래곤. 그가 날갯짓할 때마다 오로라의 생명빛이 땅에 내려앉는다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 5, "def": 1, "kw": ["mres:2"], "turnHealHero": 1, "entry": [{"op": "healAllAllyCreatures", "v": 2}], "text": "마법 내성 2. 매 내 턴 시작 시 내 영웅 1 회복. 등장: 내 크리처 모두 2 회복."},
      {"cost": 5, "atk": 6, "hp": 7, "def": 2, "kw": ["guard", "mres:2"], "turnHealHero": 1, "entry": [{"op": "healAllAllyCreatures", "v": 3}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "수호, 마법 내성 2. 매 내 턴 시작 시 내 영웅 1 회복. 등장: 내 크리처 모두 3 회복 및 +1/+1."},
      {"cost": 6, "atk": 8, "hp": 10, "def": 2, "kw": ["guard", "pierce", "mres:3"], "turnHealHero": 2, "entry": [{"op": "healAllAllyCreatures", "v": 4}, {"op": "buffAllAlly", "atk": 1, "hp": 2}, {"op": "addRes", "attr": "N", "v": 1}], "text": "수호, 관통, 마법 내성 3. 매 내 턴 시작 시 내 영웅 2 회복. 등장: 내 크리처 모두 4 회복 및 +1/+2, 자연 +1."}
    ]
  });
  C.push({
    id: 'n_big_hippo', name: '작은 하마', attr: 'N', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "보기보다 훨씬 단단한 작은 하마. 맞을수록 화가 나서 매 턴 조금씩 더 세게 반격한다.",
    lv: [
      {"cost": 3, "atk": 0, "hp": 6, "def": 1, "kw": ["guard"], "turnAtkGrow": 1, "text": "수호. 매 내 턴 시작 시 공격력 +1."},
      {"cost": 4, "atk": 0, "hp": 8, "def": 1, "kw": ["guard"], "turnAtkGrow": 1, "thorns": 1, "text": "수호. 매 내 턴 시작 시 공격력 +1. 맞을 때마다 공격자에게 1 피해."},
      {"cost": 5, "atk": 0, "hp": 11, "def": 2, "kw": ["guard"], "turnAtkGrow": 2, "thorns": 2, "text": "수호. 매 내 턴 시작 시 공격력 +2. 맞을 때마다 공격자에게 2 피해."}
    ]
  });
  C.push({
    id: 'n_capture', name: '포획', attr: 'N', type: 'spell', rarity: 'legend', pack: 'G1',
    lore: "굵은 덩굴이 적의 무장을 감아 버린다. 힘을 빼앗긴 적은 그대로 덩굴 속에 묶여 버린다.",
    lv: [
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -5}, {"op": "summonToken", "token": "tok_vine", "count": 1}], "text": "적 크리처 1명을 침묵시키고 공격력 -5. 빈 칸에 덩굴(1/1) 1명 소환."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -6}, {"op": "summonToken", "token": "tok_vine", "count": 1}], "text": "적 크리처 1명을 침묵시키고 공격력 -6. 빈 칸에 덩굴(1/1) 1명 소환."},
      {"cost": 6, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -8}, {"op": "summonToken", "token": "tok_vine", "count": 2}], "text": "적 크리처 1명을 침묵시키고 공격력 -8. 빈 칸에 덩굴(1/1) 2명 소환."}
    ]
  });
  C.push({
    id: 'n_command_hunt', name: '지휘 사냥', attr: 'N', type: 'spell', rarity: 'rare', pack: 'G4',
    lore: "우렁찬 뿔나팔 소리와 함께 숲의 무리가 사냥을 시작한다. 앞장선 짐승들 눈에 초록빛이 번쩍인다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 1}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "내 크리처 모두 공격력 +1, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 3, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 1, "hp": 1}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "내 크리처 모두 +1/+1, 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 2, "hp": 1}, {"op": "dmgRandomEnemy", "v": 2, "n": 2}], "text": "내 크리처 모두 공격력 +2, 체력 +1, 무작위 적 크리처 2명에게 각각 2 피해."}
    ]
  });
  C.push({
    id: 'n_doom_machine_cho', name: '파멸기계:초', attr: 'N', type: 'creature', rarity: 'primordial', pack: 'G4',
    lore: "고대 파멸기계 시리즈의 한 대. 초(超)의 문양이 새겨진 초록빛 기체는 숲의 생명을 먹고 끝없이 자라난다.",
    lv: [
      {"cost": 5, "atk": 5, "hp": 8, "def": 1, "kw": ["regen:2", "pierce"], "turnAoeEnemy": 1, "entry": [{"op": "summonToken", "token": "tok_youngtrent", "count": 1}], "text": "재생 2, 관통. 등장: 빈 칸에 젊은 트렌트(3/3) 1마리 소환. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 6, "atk": 7, "hp": 11, "def": 2, "kw": ["regen:3", "pierce", "guard"], "turnAoeEnemy": 1, "entry": [{"op": "summonToken", "token": "tok_youngtrent", "count": 1}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "수호, 재생 3, 관통. 등장: 빈 칸에 젊은 트렌트(3/3) 1마리 소환, 내 크리처 모두 +1/+1. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 7, "atk": 10, "hp": 15, "def": 3, "kw": ["regen:4", "pierce", "guard", "reborn:5"], "turnAoeEnemy": 2, "entry": [{"op": "summonToken", "token": "tok_youngtrent", "count": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 2}, {"op": "addRes", "attr": "N", "v": 1}], "text": "수호, 재생 4, 관통, 부활 5. 등장: 빈 칸에 젊은 트렌트(3/3) 2마리 소환, 내 크리처 모두 +1/+2, 자연 +1. 내 턴 종료 시 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'n_earth_split', name: '땅을 가르기', attr: 'N', type: 'spell', rarity: 'epic', pack: 'G3',
    lore: "대지가 쩍 갈라지며 그 틈에 약한 적부터 빨려 들어간다. 흙먼지가 걷히고 나면 전장이 바뀌어 있다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 1}, {"op": "destroyWeakRandomEnemy", "maxAtk": 2}], "text": "모든 적 크리처에게 1 피해, 공격력 2 이하의 무작위 적 크리처 1명을 파괴."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "destroyWeakRandomEnemy", "maxAtk": 3}], "text": "모든 적 크리처에게 2 피해, 공격력 3 이하의 무작위 적 크리처 1명을 파괴."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "destroyWeakRandomEnemy", "maxAtk": 4}, {"op": "addRes", "attr": "N", "v": 1}], "text": "모든 적 크리처에게 2 피해, 공격력 4 이하의 무작위 적 크리처 1명을 파괴, 자연 +1."}
    ]
  });
  C.push({
    id: 'n_hawk', name: '매', attr: 'N', type: 'creature', rarity: 'rare', pack: 'G2',
    lore: "맑은 하늘을 날카롭게 가르는 매. 한 번 목표를 정하면 단숨에 내리꽂는다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 1, "def": 0, "kw": ["rush", "pierce"], "text": "속공, 관통."},
      {"cost": 3, "atk": 4, "hp": 2, "def": 0, "kw": ["rush", "pierce"], "text": "속공, 관통."},
      {"cost": 4, "atk": 6, "hp": 2, "def": 0, "kw": ["rush", "pierce", "ignoreGuard"], "text": "속공, 관통, 수호 무시."}
    ]
  });
  C.push({
    id: 'n_lure', name: '유인', attr: 'N', type: 'spell', rarity: 'common', pack: 'G2',
    lore: "풀숲 저편에서 들려오는 달콤한 소리. 적은 넋을 잃고 엉뚱한 곳으로 발걸음을 옮긴다.",
    lv: [
      {"cost": 1, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -2}], "text": "적 크리처 1명의 공격력 -2."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -3}], "text": "적 크리처 1명의 공격력 -3."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -4}], "text": "적 크리처 1명의 공격력 -4."}
    ]
  });
  C.push({
    id: 'n_tiger_hecta', name: '호랑이:헥타', attr: 'N', type: 'creature', rarity: 'hero', pack: 'G1',
    lore: "산군이라 불리는 거대한 호랑이. 그 포효가 울리면 적들의 기세가 한순간 꺾인다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": ["rush"], "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "속공. 등장: 모든 적 크리처에게 1 피해."},
      {"cost": 4, "atk": 5, "hp": 5, "def": 1, "kw": ["rush", "pierce"], "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "속공, 관통. 등장: 모든 적 크리처에게 1 피해."},
      {"cost": 5, "atk": 8, "hp": 8, "def": 1, "kw": ["rush", "pierce", "guard"], "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "속공, 관통, 수호. 등장: 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'n_wolf_beast', name: '늑대', attr: 'N', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "숲의 무리에서 길러진 회색 늑대. 무리의 발소리를 따라 묵묵히 달려간다.",
    evolveOnHeroLevel: 2, evolveTo: 'n_lion_croa',
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'n_claw_break', name: '발톱 부러뜨리기', attr: 'N', type: 'spell', rarity: 'rare', pack: 'G4',
    lore: "덩굴이 적의 발톱을 휘감아 부러뜨린다. 아무리 사나운 짐승도 힘을 쓰지 못한다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -3}], "text": "적 크리처 1명의 공격력 -3."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -4}], "text": "적 크리처 1명의 공격력 -4."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -5}, {"op": "dmgChosen", "v": 2}], "text": "적 크리처 1명의 공격력 -5, 2 피해."}
    ]
  });
  C.push({
    id: 'n_claw_sharpen', name: '발톱연마', attr: 'N', type: 'spell', rarity: 'common', pack: 'WNB',
    lore: "날카로운 돌에 발톱을 문지른다. 무뎌졌던 이빨과 발톱이 다시 번뜩인다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "buffRandomAlly", "atk": 1, "hp": 0, "n": 2}], "text": "무작위 아군 크리처 2명의 공격력 +1."},
      {"cost": 2, "target": "none", "eff": [{"op": "buffRandomAlly", "atk": 2, "hp": 0, "n": 2}], "text": "무작위 아군 크리처 2명의 공격력 +2."},
      {"cost": 3, "target": "none", "eff": [{"op": "buffRandomAlly", "atk": 2, "hp": 1, "n": 2}], "text": "무작위 아군 크리처 2명 +2/+1."}
    ]
  });
  C.push({
    id: 'n_life_wave', name: '궁극:생명의 파도', attr: 'N', type: 'spell', rarity: 'legend', pack: 'G1',
    lore: "온 세상의 생명이 고개를 든다. 녹색 파도가 전장을 쓸고 지나가며 쓰러진 아군까지 다시 일으킨다.",
    lv: [
      {"cost": 5, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 4}, {"op": "healHero", "v": 6}], "text": "내 모든 크리처 4 회복, 내 영웅 6 회복."},
      {"cost": 6, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 5}, {"op": "buffAllAlly", "atk": 0, "hp": 2}, {"op": "healHero", "v": 9}], "text": "내 모든 크리처 5 회복 및 +0/+2, 내 영웅 9 회복."},
      {"cost": 7, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 6}, {"op": "buffAllAlly", "atk": 1, "hp": 3}, {"op": "healHero", "v": 12}, {"op": "reviveFromCemetery", "n": 1, "hpPct": 50}], "text": "내 모든 크리처 6 회복 및 +1/+3, 내 영웅 12 회복, 내 묘지의 크리처 1장을 50% 체력으로 부활."}
    ]
  });
  C.push({
    id: 'n_share_meal', name: '나눠먹기', attr: 'N', type: 'spell', rarity: 'common', pack: 'G3',
    lore: "한 마리의 희생이 모두의 생명으로 돌아온다. 숲의 오래된 규칙이다.",
    lv: [
      {"cost": 1, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "healAllAllyCreatures", "v": 2}, {"op": "healHero", "v": 2}], "text": "내 크리처 1명을 파괴하고, 내 모든 크리처 2 회복 및 내 영웅 2 회복."},
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "healAllAllyCreatures", "v": 3}, {"op": "healHero", "v": 3}], "text": "내 크리처 1명을 파괴하고, 내 모든 크리처 3 회복 및 내 영웅 3 회복."},
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "healAllAllyCreatures", "v": 4}, {"op": "healHero", "v": 4}], "text": "내 크리처 1명을 파괴하고, 내 모든 크리처 4 회복 및 내 영웅 4 회복."}
    ]
  });
  C.push({
    id: 'n_shurka', name: '슈르카', attr: 'N', type: 'creature', rarity: 'primordial', pack: 'G4',
    lore: "대지의 맥박을 품은 여전사. 그녀가 발을 구르면 산맥이 울리고, 옆자리에 황금의 투신이 설 때 진정한 힘이 깨어난다.",
    lv: [
      {"cost": 5, "atk": 4, "hp": 11, "def": 3, "kw": ["guard", "regen:2"], "turnHpGrow": 1, "entry": [{"op": "healAllAllyCreatures", "v": 1}, {"op": "addRes", "attr": "N", "v": 1}], "text": "수호, 재생 2. 매 내 턴 시작 시 최대·현재 체력 +1. 등장: 내 크리처 모두 1 회복, 자연 +1."},
      {"cost": 6, "atk": 6, "hp": 14, "def": 4, "kw": ["guard", "regen:3", "pierce"], "turnHpGrow": 1, "turnAtkGrow": 1, "entry": [{"op": "healAllAllyCreatures", "v": 2}, {"op": "buffAllAlly", "atk": 0, "hp": 1}, {"op": "addRes", "attr": "N", "v": 1}], "text": "수호, 재생 3, 관통. 매 내 턴 시작 시 공격력 +1, 최대·현재 체력 +1. 등장: 내 크리처 모두 2 회복 및 +0/+1, 자연 +1."},
      {"cost": 7, "atk": 9, "hp": 18, "def": 5, "kw": ["guard", "regen:4", "pierce", "reborn:8"], "turnHpGrow": 2, "turnAtkGrow": 1, "entry": [{"op": "healAllAllyCreatures", "v": 3}, {"op": "buffAllAlly", "atk": 1, "hp": 2}, {"op": "addRes", "attr": "N", "v": 2}, {"op": "summonToken", "token": "tok_youngtrent", "count": 1}], "text": "수호, 재생 4, 관통, 부활 8. 매 내 턴 시작 시 공격력 +1, 최대·현재 체력 +2. 등장: 내 크리처 모두 3 회복 및 +1/+2, 자연 +2, 빈 칸에 젊은 트렌트(3/3) 1마리 소환."}
    ]
  });
  C.push({
    id: 'n_grandelf_elenoa', name: '그랜드엘프:엘레노아', attr: 'N', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "그랜드엘프의 장로. 숲의 생명이 그녀의 노래에 맞춰 회복된다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 5, "def": 1, "kw": ["regen:2"], "entry": [{"op": "healAllAllyCreatures", "v": 1}], "text": "재생 2. 등장: 내 크리처 모두 1 회복."},
      {"cost": 4, "atk": 2, "hp": 7, "def": 1, "kw": ["regen:2"], "entry": [{"op": "healAllAllyCreatures", "v": 2}], "text": "재생 2. 등장: 내 크리처 모두 2 회복."},
      {"cost": 5, "atk": 3, "hp": 9, "def": 1, "kw": ["regen:3"], "entry": [{"op": "healAllAllyCreatures", "v": 3}, {"op": "healHero", "v": 3}], "text": "재생 3. 등장: 내 크리처 모두 3 회복, 내 영웅 3 회복."}
    ]
  });
  C.push({
    id: 'n_king_mandrake', name: '퀸 만드라고라', attr: 'N', type: 'creature', rarity: 'rare', pack: 'G3',
    lore: "숲속에서 가장 오래된 만드라고라 여왕. 비명 소리 한 번에 적진이 움찔한다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "dmgAllEnemy", "v": 1}, {"op": "addRes", "attr": "N", "v": 1}], "turnRes": {"attr": "N", "v": 1}, "text": "등장: 모든 적 크리처에게 1 피해, 자연 +1. 매 내 턴 시작 시 자연 +1."},
      {"cost": 4, "atk": 1, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "dmgAllEnemy", "v": 2}, {"op": "addRes", "attr": "N", "v": 1}], "turnRes": {"attr": "N", "v": 1}, "text": "등장: 모든 적 크리처에게 2 피해, 자연 +1. 매 내 턴 시작 시 자연 +1."},
      {"cost": 5, "atk": 2, "hp": 5, "def": 0, "kw": [], "entry": [{"op": "dmgAllEnemy", "v": 2}, {"op": "addRes", "attr": "N", "v": 1}], "turnRes": {"attr": "N", "v": 2}, "text": "등장: 모든 적 크리처에게 2 피해, 자연 +1. 매 내 턴 시작 시 자연 +2."}
    ]
  });
  C.push({
    id: 'n_poison_spear', name: '맹독의 창', attr: 'N', type: 'spell', rarity: 'rare', pack: 'G4',
    lore: "독초의 즙을 묻힌 창이 적을 꿰뚫는다. 상처는 작아도 독은 깊게 번진다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}, {"op": "poisonChosenEnemy", "v": 1}], "text": "적 크리처 1명에게 3 피해와 독 1."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "poisonChosenEnemy", "v": 2}], "text": "적 크리처 1명에게 4 피해와 독 2."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5}, {"op": "poisonChosenEnemy", "v": 3}], "text": "적 크리처 1명에게 5 피해와 독 3."}
    ]
  });
  C.push({
    id: 'n_rhino', name: '코뿔소', attr: 'N', type: 'creature', rarity: 'rare', pack: 'G4',
    lore: "묵직한 뿔을 가진 초원의 코뿔소. 앞을 막아서면 웬만한 공격은 비껴 나간다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 5, "def": 1, "kw": ["guard"], "text": "수호."},
      {"cost": 3, "atk": 2, "hp": 6, "def": 1, "kw": ["guard"], "text": "수호."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 2, "kw": ["guard"], "text": "수호."}
    ]
  });
  C.push({
    id: 'n_winter_sleep', name: '겨울잠', attr: 'N', type: 'spell', rarity: 'common', pack: 'WNB',
    lore: "포근한 겨울잠에 빠진 아군들이 몸을 불리고 체력을 되찾는다. 추위는 오히려 약이 된다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 0, "hp": 1}, {"op": "healAllAllyCreatures", "v": 3}], "text": "내 모든 크리처 +0/+1 및 3 회복."},
      {"cost": 3, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 0, "hp": 1}, {"op": "healAllAllyCreatures", "v": 4}], "text": "내 모든 크리처 +0/+1 및 4 회복."},
      {"cost": 4, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 0, "hp": 2}, {"op": "healAllAllyCreatures", "v": 6}], "text": "내 모든 크리처 +0/+2 및 6 회복."}
    ]
  });
  /* ============ ⚔️ v55 5속성 장착형 장비 5종 (385 → 390장 · 하이브리드 장착 주문) ============
     s_demon_blade(마검)와 같은 '적·아군 크리처 1명 지정 장착' 컨셉 — 같은 속성 대상: 강력한 버프+키워드, 타 속성 대상: 공격력 보정+저주/리스크.
     op: holySword · arcGrimoire · dragonArmor · worldtreeShield · obsidianScythe (engine.js applyOps) */
  C.push({
    id: 's_holy_sword', name: '성검', attr: 'L', type: 'spell', rarity: 'legend', spellCat: '하이브리드', castMode: '지정',
    equip: {"slot": "weapon", "label": "장착 · 성검"},
    lore: '빛의 서약이 깃든 성검. 빛을 따르는 손에서는 심판의 빛이 되고, 어둠을 품은 손에서는 주인을 태우는 불꽃이 된다.',
    lv: [
      {"cost": 3, "target": "anyCreature", "eff": [{"op": "holySword", "atk": 2, "def": 2, "hp": 3, "guard": true, "regen": 1, "holyStrike": 0, "judge": 1, "judgeDark": 1}], "text": "적·아군 크리처 1명 지정. 빛(L): 공격 +2·방어 +2·체력 +3, 수호·재생 1 부여. 타 속성: 공격 +2 + 빛의 심판 — 소유자 턴 종료 시 1 피해(방어 무시 · 어둠(D)이면 2)."},
      {"cost": 4, "target": "anyCreature", "eff": [{"op": "holySword", "atk": 3, "def": 3, "hp": 5, "guard": true, "regen": 1, "holyStrike": 1, "judge": 2, "judgeDark": 1}], "text": "적·아군 크리처 1명 지정. 빛(L): 공격 +3·방어 +3·체력 +5, 수호·재생 1, 어둠(D) 공격 시 피해 +1. 타 속성: 공격 +3 + 빛의 심판 — 소유자 턴 종료 시 2 피해(방어 무시 · 어둠(D)이면 3)."},
      {"cost": 5, "target": "anyCreature", "eff": [{"op": "holySword", "atk": 4, "def": 4, "hp": 7, "guard": true, "regen": 2, "mres": 1, "holyStrike": 2, "judge": 2, "judgeDark": 2}], "text": "적·아군 크리처 1명 지정. 빛(L): 공격 +4·방어 +4·체력 +7, 수호·재생 2·마법 내성 1, 어둠(D) 공격 시 피해 +2. 타 속성: 공격 +4 + 빛의 심판 — 소유자 턴 종료 시 2 피해(방어 무시 · 어둠(D)이면 4)."}
    ]
  });
  C.push({
    id: 's_arc_grimoire', name: '아크 마도서', attr: 'M', type: 'spell', rarity: 'epic', spellCat: '하이브리드', castMode: '지정',
    equip: {"slot": "tome", "label": "장착 · 마도서"},
    lore: '별의 이치가 잉크가 되어 흐르는 마도서. 마나를 다루는 자 곁에서는 끝없는 샘이 되고, 그렇지 못한 자의 손에서는 스스로를 집어삼킨다.',
    lv: [
      {"cost": 3, "target": "anyCreature", "eff": [{"op": "arcGrimoire", "hp": 3, "def": 0, "spellRes": 1, "spellDmg": 0, "turnRes": 1, "hpBad": 3, "overload": 1}], "text": "적·아군 크리처 1명 지정. 마나(M): 체력 +3 · 내 주문을 시전할 때마다 마나 +1 · 내 턴 시작 시 마나 +1. 타 속성: 체력 +3 · 마력 역류 — 내 주문을 시전할 때마다 장착 크리처에 1 피해(방어 무시)."},
      {"cost": 4, "target": "anyCreature", "eff": [{"op": "arcGrimoire", "hp": 5, "def": 0, "spellRes": 1, "spellDmg": 1, "turnRes": 1, "hpBad": 3, "overload": 1}], "text": "적·아군 크리처 1명 지정. 마나(M): 체력 +5 · 주문 반응 — 내 주문을 시전할 때마다 마나 +1 및 무작위 적 크리처 1명에게 1 피해 · 내 턴 시작 시 마나 +1. 타 속성: 체력 +3 · 마력 역류 — 내 주문을 시전할 때마다 장착 크리처에 1 피해(방어 무시)."},
      {"cost": 5, "target": "anyCreature", "eff": [{"op": "arcGrimoire", "hp": 7, "def": 1, "spellRes": 2, "spellDmg": 2, "turnRes": 1, "hpBad": 5, "overload": 2}], "text": "적·아군 크리처 1명 지정. 마나(M): 체력 +7·방어 +1 · 주문 반응 — 내 주문을 시전할 때마다 마나 +2 및 무작위 적 크리처 1명에게 2 피해 · 내 턴 시작 시 마나 +1. 타 속성: 체력 +5 · 마력 역류 — 내 주문을 시전할 때마다 장착 크리처에 2 피해(방어 무시)."}
    ]
  });
  C.push({
    id: 's_dragon_armor', name: '용의 갑옷', attr: 'G', type: 'spell', rarity: 'epic', spellCat: '하이브리드', castMode: '지정',
    equip: {"slot": "armor", "label": "장착 · 갑옷"},
    lore: '비룡의 비늘을 겹겹이 벼려낸 갑옷. 황금의 피가 흐르는 몸에서는 요새가 되고, 그렇지 않은 몸은 짓눌려 날개를 펴지 못한다.',
    lv: [
      {"cost": 3, "target": "anyCreature", "eff": [{"op": "dragonArmor", "def": 3, "hp": 5, "thorns": 1, "defBad": 2, "hpBad": 3, "atkBad": -1, "skipAttack": 0}], "text": "적·아군 크리처 1명 지정. 골드(G): 방어 +3·체력 +5, 가시 1(공격받을 때 공격자에게 1 피해). 타 속성: 방어 +2·체력 +3·공격력 -1."},
      {"cost": 4, "target": "anyCreature", "eff": [{"op": "dragonArmor", "def": 4, "hp": 7, "thorns": 2, "defBad": 2, "hpBad": 4, "atkBad": -2, "skipAttack": 0}], "text": "적·아군 크리처 1명 지정. 골드(G): 방어 +4·체력 +7, 가시 2. 타 속성: 방어 +2·체력 +4·공격력 -2."},
      {"cost": 5, "target": "anyCreature", "eff": [{"op": "dragonArmor", "def": 5, "hp": 9, "thorns": 3, "defBad": 3, "hpBad": 5, "atkBad": -2, "skipAttack": 1}], "text": "적·아군 크리처 1명 지정. 골드(G): 방어 +5·체력 +9, 가시 3. 타 속성: 방어 +3·체력 +5·공격력 -2, 무거운 비늘 — 장착 후 맞이하는 다음 1턴 동안 공격하지 못합니다."}
    ]
  });
  C.push({
    id: 's_worldtree_shield', name: '세계수의 방패', attr: 'N', type: 'spell', rarity: 'epic', spellCat: '하이브리드', castMode: '지정',
    equip: {"slot": "shield", "label": "장착 · 방패"},
    lore: '세계수의 심재를 깎아 만든 방패. 자연의 맥이 닿는 자 곁에서는 뿌리를 내려 상처를 덮고, 그렇지 않은 자의 생명은 서서히 빨아들인다.',
    lv: [
      {"cost": 3, "target": "anyCreature", "eff": [{"op": "worldtreeShield", "def": 2, "hp": 6, "guard": true, "turnHealHero": 1, "regen": 0, "defBad": 1, "hpBad": 3, "rot": 1}], "text": "적·아군 크리처 1명 지정. 자연(N): 방어 +2·체력 +6, 수호 부여 · 내 턴 시작 시 내 영웅 1 회복. 타 속성: 방어 +1·체력 +3 · 뿌리 침식 — 소유자 턴 종료 시 1 피해(방어 무시)."},
      {"cost": 4, "target": "anyCreature", "eff": [{"op": "worldtreeShield", "def": 3, "hp": 8, "guard": true, "turnHealHero": 1, "regen": 1, "defBad": 1, "hpBad": 4, "rot": 2}], "text": "적·아군 크리처 1명 지정. 자연(N): 방어 +3·체력 +8, 수호·재생 1 · 내 턴 시작 시 내 영웅 1 회복. 타 속성: 방어 +1·체력 +4 · 뿌리 침식 — 소유자 턴 종료 시 2 피해(방어 무시)."},
      {"cost": 5, "target": "anyCreature", "eff": [{"op": "worldtreeShield", "def": 4, "hp": 10, "guard": true, "turnHealHero": 2, "regen": 1, "defBad": 2, "hpBad": 5, "rot": 3}], "text": "적·아군 크리처 1명 지정. 자연(N): 방어 +4·체력 +10, 수호·재생 1 · 내 턴 시작 시 내 영웅 2 회복. 타 속성: 방어 +2·체력 +5 · 뿌리 침식 — 소유자 턴 종료 시 3 피해(방어 무시)."}
    ]
  });
  C.push({
    id: 's_obsidian_scythe', name: '흑요석 낫', attr: 'D', type: 'spell', rarity: 'epic', spellCat: '하이브리드', castMode: '지정',
    equip: {"slot": "weapon", "label": "장착 · 낫"},
    lore: '화산의 유리로 벼려낸 낫. 어둠을 걷는 자의 손에서는 수확의 날이 되고, 어둠을 모르는 자의 손에서는 정신을 갉아먹는다.',
    lv: [
      {"cost": 3, "target": "anyCreature", "eff": [{"op": "obsidianScythe", "atk": 4, "def": 0, "hp": 0, "pierce": true, "ignoreGuard": false, "killHeal": 1, "killRes": 1, "atkBad": 3, "bleed": 1, "rage": true}], "text": "적·아군 크리처 1명 지정. 어둠(D): 공격 +4, 관통 부여 · 적 크리처를 처치할 때마다 체력 +1 회복 및 어둠 자원 +1. 타 속성: 공격 +3 + 흑요석 광기 — 소유자 턴 종료 시 1 피해(방어 무시), 공격 대상은 적 크리처·적 영웅 중 무작위(수호 무시)."},
      {"cost": 4, "target": "anyCreature", "eff": [{"op": "obsidianScythe", "atk": 5, "def": 1, "hp": 2, "pierce": true, "ignoreGuard": false, "killHeal": 2, "killRes": 1, "atkBad": 4, "bleed": 1, "rage": true}], "text": "적·아군 크리처 1명 지정. 어둠(D): 공격 +5·방어 +1·체력 +2, 관통 부여 · 적 크리처를 처치할 때마다 체력 +2 회복 및 어둠 자원 +1. 타 속성: 공격 +4 + 흑요석 광기 — 소유자 턴 종료 시 1 피해(방어 무시), 공격 대상은 적 크리처·적 영웅 중 무작위(수호 무시)."},
      {"cost": 5, "target": "anyCreature", "eff": [{"op": "obsidianScythe", "atk": 6, "def": 2, "hp": 3, "pierce": true, "ignoreGuard": true, "killHeal": 3, "killRes": 2, "atkBad": 4, "bleed": 2, "rage": true}], "text": "적·아군 크리처 1명 지정. 어둠(D): 공격 +6·방어 +2·체력 +3, 관통·수호 무시 부여 · 적 크리처를 처치할 때마다 체력 +3 회복 및 어둠 자원 +2. 타 속성: 공격 +4 + 흑요석 광기 — 소유자 턴 종료 시 2 피해(방어 무시), 공격 대상은 적 크리처·적 영웅 중 무작위(수호 무시)."}
    ]
  });
  /* ============ 🌙 v56 원작 순환·조건부 변신 카드팩 2종 추가 (390 → 392장)
     기존 n_druid_tarlach · d_beastman_jurgen · m_ninja_hanzo 3장은 v56 변신 리워크(ID 유지).
     변신 폼 4종(tok_scathach_witch · tok_tarlach_bear · tok_beast_david · tok_beast_jurgen)과
     토큰 5종(tok_undead1~3 · tok_hanzo_log · tok_hanzo_clone)은 MD.TOKENS에 정의. */
  C.push({
    id: 'd_scathach_persona', name: '페르소나: 스카하', attr: 'D', type: 'creature', rarity: 'hero', pack: 'V56',
    lore: "달빛 아래에서 진짜 얼굴을 감추는 여인. 가면이 벗겨질 때마다, 그녀는 영원히 죽지 않는 마녀의 모습으로 돌아간다.",
    lv: [
      {"cost": 5, "atk": 3, "hp": 12, "def": 0, "kw": [], "transformAfterTurns": {"turns": 1, "when": "ownTurnEnd", "to": "tok_scathach_witch"}, "text": "내 턴 끝에 「마녀: 스카하」(4/8)로 변신한다."},
      {"cost": 6, "atk": 4, "hp": 14, "def": 0, "kw": [], "transformAfterTurns": {"turns": 1, "when": "ownTurnEnd", "to": "tok_scathach_witch"}, "text": "내 턴 끝에 「마녀: 스카하」(6/12)로 변신한다."},
      {"cost": 7, "atk": 4, "hp": 16, "def": 0, "kw": [], "transformAfterTurns": {"turns": 1, "when": "ownTurnEnd", "to": "tok_scathach_witch"}, "text": "내 턴 끝에 「마녀: 스카하」(8/16)로 변신한다."}
    ]
  });
  C.push({
    id: 'l_beast_david', name: '야수인: 데이빗', attr: 'L', type: 'creature', rarity: 'rare', pack: 'V56',
    lore: "달빛 아래에서 짐승의 피가 깨어나는 청년. 싸울수록 몸집이 커지고, 마침내 빛나는 야수로 변한다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 10, "def": 0, "kw": [], "onAttackMaxHpGrow": 2, "turnHeal": 2, "transformAfterTurns": {"turns": 2, "when": "ownTurnEnd", "to": "tok_beast_david"}, "text": "공격할 때마다 최대 체력 +2. 매 내 턴 시작 시 체력 2 회복. 2턴 뒤 내 턴 끝에 「야수: 데이빗」(5/14)으로 변신한다."},
      {"cost": 4, "atk": 5, "hp": 12, "def": 0, "kw": [], "onAttackMaxHpGrow": 2, "turnHeal": 2, "transformAfterTurns": {"turns": 2, "when": "ownTurnEnd", "to": "tok_beast_david"}, "text": "공격할 때마다 최대 체력 +2. 매 내 턴 시작 시 체력 2 회복. 2턴 뒤 내 턴 끝에 「야수: 데이빗」(7/16)으로 변신한다."},
      {"cost": 5, "atk": 6, "hp": 14, "def": 0, "kw": [], "onAttackMaxHpGrow": 2, "turnHeal": 2, "transformAfterTurns": {"turns": 2, "when": "ownTurnEnd", "to": "tok_beast_david"}, "text": "공격할 때마다 최대 체력 +2. 매 내 턴 시작 시 체력 2 회복. 2턴 뒤 내 턴 끝에 「야수: 데이빗」(9/18)으로 변신한다."}
    ]
  });
  // ============ 🃏 v62 일일 50장 추가 (402 → 452장 · 2D 마비노기 애니풍) ============
  // v44_remaining_165.json batch 2(115장) 중 선별 50장 — 속성별 10장 (G10·M10·L10·D10·N10), 크리처 38 + 주문 12
  // 희귀도: 태초 3 · 신화 5 · 전설 8 · 영웅급 12 · 희귀 12 · 일반 10 · 선별 id 목록은 work/v62_batch50_ids.json
  // 신규 엔진 훅·토큰 없음 — 기존 op 22종 + 기존 패시브 훅 + 기존 토큰(tok_gear2·tok_gear3·tok_goblin·tok_skeleton2·tok_wraith)만 사용
  // --- 골드(G) — 궁극: 드래곤의 시대 · 대리 소환 · 고블린 오거 조련사 · 거부할 수 없는 투자 권유 · 방랑자:에이미 · 화염방사 · 음유시인:레드후드 · 해적:카카 · 표범 · 붉은 석궁 골렘 ---
  C.push({
    id: 'g_dragon_era', name: '궁극: 드래곤의 시대', attr: 'G', type: 'spell', rarity: 'primordial', pack: 'G1',
    lore: "하늘을 가르는 수백 마리 용의 그림자. 시대가 바뀔 때마다 이 황금빛 주문이 다시 태어난다.",
    lv: [
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "dmgEnemyHero", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "모든 적 크리처에게 3 피해, 상대 영웅에게 2 피해, 내 크리처 모두 +1/+1."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}, {"op": "dmgEnemyHero", "v": 3}, {"op": "buffAllAlly", "atk": 2, "hp": 2}, {"op": "addRes", "attr": "G", "v": 1}], "text": "모든 적 크리처에게 4 피해, 상대 영웅에게 3 피해, 내 크리처 모두 +2/+2, 골드 +1."},
      {"cost": 7, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 5}, {"op": "dmgEnemyHero", "v": 4}, {"op": "buffAllAlly", "atk": 2, "hp": 2}, {"op": "grantKeywordAllAlly", "kw": "pierce"}, {"op": "addRes", "attr": "G", "v": 2}, {"op": "nextTurnRes", "attr": "G", "v": 2}], "text": "모든 적 크리처에게 5 피해, 상대 영웅에게 4 피해, 내 크리처 모두 +2/+2 및 관통 부여, 골드 +2, 다음 내 턴 시작 시 골드 +2."}
    ]
  });
  C.push({
    id: 'g_proxy_summon', name: '대리 소환', attr: 'G', type: 'spell', rarity: 'hero', pack: 'G2',
    lore: "계약서에 도장만 찍으면 대리인들이 대신 싸워 준다. 값은 황금으로 치른다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}, {"op": "summonToken", "token": "tok_goblin", "count": 1}, {"op": "addRes", "attr": "G", "v": 2}], "text": "상대는 무작위로 손패 1장을 버립니다. 빈 칸에 고블린(1/1) 1명 소환, 골드 +2."},
      {"cost": 4, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}, {"op": "summonToken", "token": "tok_goblin", "count": 2}, {"op": "addRes", "attr": "G", "v": 3}], "text": "상대는 무작위로 손패 1장을 버립니다. 빈 칸에 고블린(1/1) 2명 소환, 골드 +3."},
      {"cost": 5, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 2}, {"op": "summonToken", "token": "tok_goblin", "count": 2}, {"op": "addRes", "attr": "G", "v": 3}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "상대는 무작위로 손패 2장을 버립니다. 빈 칸에 고블린(1/1) 2명 소환, 내 크리처 모두 +1/+1, 골드 +3."}
    ]
  });
  C.push({
    id: 'g_goblin_ogre_trainer', name: '고블린 오거 조련사', attr: 'G', type: 'creature', rarity: 'legend', pack: 'G1',
    lore: "거대한 오거를 부리는 작은 고블린. 쓰러져도 골드만 남아 있으면 어디선가 오거가 다시 일어난다.",
    lv: [
      {"cost": 4, "atk": 2, "hp": 6, "def": 1, "kw": ["guard"], "death": [{"op": "summonToken", "token": "tok_gear2", "count": 1}, {"op": "addRes", "attr": "G", "v": 1}], "text": "수호. 유언: 빈 칸에 기계 병사(3/3) 1기 소환, 골드 +1."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": ["guard"], "death": [{"op": "summonToken", "token": "tok_gear3", "count": 1}, {"op": "addRes", "attr": "G", "v": 2}], "text": "수호. 유언: 빈 칸에 강철 골렘(4/4) 1기 소환, 골드 +2."},
      {"cost": 6, "atk": 6, "hp": 11, "def": 2, "kw": ["guard", "reborn:4"], "death": [{"op": "summonToken", "token": "tok_gear3", "count": 1}, {"op": "addRes", "attr": "G", "v": 2}], "text": "수호, 부활 4. 유언: 빈 칸에 강철 골렘(4/4) 1기 소환, 골드 +2."}
    ]
  });
  C.push({
    id: 'g_irresistible_invest', name: '거부할 수 없는 투자 권유', attr: 'G', type: 'spell', rarity: 'legend', pack: 'G3',
    lore: "\"지금 넣지 않으면 평생 후회합니다.\" 반짝이는 황금빛 제안서를 거절한 자는 아직 아무도 없다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 3}, {"op": "nextTurnRes", "attr": "G", "v": 2}, {"op": "drainEnemyRes", "v": 1}], "text": "골드 +3, 다음 내 턴 시작 시 골드 +2, 상대의 가장 많은 자원 -1."},
      {"cost": 5, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 4}, {"op": "nextTurnRes", "attr": "G", "v": 3}, {"op": "drainEnemyRes", "v": 1}], "text": "골드 +4, 다음 내 턴 시작 시 골드 +3, 상대의 가장 많은 자원 -1."},
      {"cost": 6, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 5}, {"op": "nextTurnRes", "attr": "G", "v": 3}, {"op": "drainEnemyRes", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "골드 +5, 다음 내 턴 시작 시 골드 +3, 상대의 가장 많은 자원 -2, 내 크리처 모두 +1/+1."}
    ]
  });
  C.push({
    id: 'g_wanderer_amy', name: '방랑자:에이미', attr: 'G', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "가벼운 발놀림으로 적의 허를 찌르는 방랑 소녀. 눈 깜짝할 사이에 옆자리로 옮겨 앉는다.",
    lv: [
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": ["rush"], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "속공. 등장: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 4, "atk": 5, "hp": 5, "def": 1, "kw": ["rush"], "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "속공. 등장: 무작위 적 크리처 1명에게 3 피해."},
      {"cost": 5, "atk": 7, "hp": 7, "def": 1, "kw": ["rush", "ignoreGuard"], "entry": [{"op": "dmgRandomEnemy", "v": 4, "n": 1}], "text": "속공, 수호 무시. 등장: 무작위 적 크리처 1명에게 4 피해."}
    ]
  });
  C.push({
    id: 'g_flame_throw', name: '화염방사', attr: 'G', type: 'spell', rarity: 'epic', pack: 'G3',
    lore: "불길이 한 줄기로 뿜어져 나와 적의 대형을 휩쓴다. 옆으로 번질수록 열기는 잦아든다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "chain", "v": 5, "v2": 3}], "text": "지정한 적 크리처에게 5 피해, 양옆 적 크리처에게 3 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "chain", "v": 6, "v2": 4}], "text": "지정한 적 크리처에게 6 피해, 양옆 적 크리처에게 4 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "chain", "v": 8, "v2": 5}], "text": "지정한 적 크리처에게 8 피해, 양옆 적 크리처에게 5 피해."}
    ]
  });
  C.push({
    id: 'g_bard_redhood', name: '음유시인:레드후드', attr: 'G', type: 'creature', rarity: 'rare', pack: 'G4',
    lore: "붉은 두건의 음유시인이 황금빛 거리에서 노래를 부르면, 행인들의 주머니와 기사들의 검이 함께 힘을 얻는다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 1}], "text": "등장: 내 크리처 모두 공격력 +1."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "등장: 내 크리처 모두 +1/+1."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 0, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 2, "hp": 1}], "text": "등장: 내 크리처 모두 +2/+1."}
    ]
  });
  C.push({
    id: 'g_pirate_kaka', name: '해적:카카', attr: 'G', type: 'creature', rarity: 'rare', pack: 'G4',
    lore: "노련한 해적 선원. 동료가 적을 쓰러뜨리면 그녀는 살뜰히 전리품을 챙기며 상처를 감싼다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 5, "def": 1, "kw": ["guard"], "turnHealHero": 1, "onEnemyDeath": {"res": 1}, "text": "수호. 매 내 턴 시작 시 내 영웅 1 회복. 적 크리처가 죽을 때마다 골드 +1."},
      {"cost": 4, "atk": 5, "hp": 7, "def": 1, "kw": ["guard"], "turnHealHero": 1, "onEnemyDeath": {"res": 1, "heroDmg": 1}, "text": "수호. 매 내 턴 시작 시 내 영웅 1 회복. 적 크리처가 죽을 때마다 골드 +1, 상대 영웅 1 피해."},
      {"cost": 5, "atk": 7, "hp": 9, "def": 2, "kw": ["guard"], "turnHealHero": 2, "onEnemyDeath": {"res": 2, "heroDmg": 1}, "text": "수호. 매 내 턴 시작 시 내 영웅 2 회복. 적 크리처가 죽을 때마다 골드 +2, 상대 영웅 1 피해."}
    ]
  });
  C.push({
    id: 'g_leopard', name: '표범', attr: 'G', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "황금빛 털무늬의 표범. 풀숲을 한 번에 가로지르는 날쌘 발이 인상적이다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": ["rush"], "text": "속공."}
    ]
  });
  C.push({
    id: 'g_red_crossbow_golem', name: '붉은 석궁 골렘', attr: 'G', type: 'creature', rarity: 'common', pack: 'G3',
    lore: "황금빛 석재로 조각된 석궁 골렘. 가장 앞에 선 적을 노려 낮은 굉음과 함께 석궁을 쏜다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "text": "—"},
      {"cost": 4, "atk": 4, "hp": 5, "def": 0, "kw": [], "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 1 피해."}
    ]
  });
  // --- 마나(M) — 마법사:제노아 · 폴리모프 · 청기사 · 드래곤의 환영 · 하루카의 표창 · 인어:시세 · 오토마타:에밀리 · 방패의 정령 · 도서관지기 임프 · 대왕오징어 ---
  C.push({
    id: 'm_mage_genoa', name: '마법사:제노아', attr: 'M', type: 'creature', rarity: 'hero', pack: 'G3',
    lore: "동료들의 체력(마력)을 빌려 자신을 치유하고, 그 여분을 적 영웅에게 그대로 돌려주는 마법사.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 4, "def": 1, "kw": ["mres:1"], "turnHealHero": 1, "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "마법 내성 1. 매 내 턴 시작 시 내 영웅 1 회복. 등장: 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "atk": 5, "hp": 6, "def": 2, "kw": ["mres:2"], "turnHealHero": 2, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}, {"op": "healAllAllyCreatures", "v": 1}], "text": "마법 내성 2. 매 내 턴 시작 시 내 영웅 2 회복. 등장: 무작위 적 크리처 1명에게 2 피해, 내 크리처 모두 1 회복."},
      {"cost": 5, "atk": 7, "hp": 9, "def": 2, "kw": ["guard", "mres:3"], "turnHealHero": 3, "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}, {"op": "healAllAllyCreatures", "v": 2}, {"op": "dmgEnemyHero", "v": 1}], "text": "수호, 마법 내성 3. 매 내 턴 시작 시 내 영웅 3 회복. 등장: 무작위 적 크리처 1명에게 3 피해, 내 크리처 모두 2 회복, 상대 영웅에게 1 피해."}
    ]
  });
  C.push({
    id: 'm_polymorph', name: '폴리모프', attr: 'M', type: 'spell', rarity: 'legend', pack: 'G2',
    lore: "형체를 뒤섞는 푸른 마법진. 위대한 적도 마법진 앞에서는 작고 볼품없는 개구리로 전락한다.",
    lv: [
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}, {"op": "drainEnemyRes", "v": 1}, {"op": "addRes", "attr": "M", "v": 1}], "text": "적 크리처 1명을 개구리(1/1)로 변신시키고, 상대의 가장 많은 자원 -1, 마나 +1."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}, {"op": "drainEnemyRes", "v": 2}, {"op": "addRes", "attr": "M", "v": 2}], "text": "적 크리처 1명을 개구리(1/1)로 변신시키고, 상대의 가장 많은 자원 -2, 마나 +2."},
      {"cost": 6, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}, {"op": "drainEnemyRes", "v": 2}, {"op": "addRes", "attr": "M", "v": 2}, {"op": "discardRandomEnemy", "n": 1}], "text": "적 크리처 1명을 개구리(1/1)로 변신시키고, 상대의 가장 많은 자원 -2, 상대는 무작위로 손패 1장을 버립니다, 마나 +2."}
    ]
  });
  C.push({
    id: 'm_blue_knight', name: '청기사', attr: 'M', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "푸른 갑옷을 입은 기사. 주문이 동료를 노리면 그 앞을 가로막아 대신 마법을 맞아낸다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 5, "def": 1, "kw": ["guard", "mres:1"], "turnDefGrow": 1, "text": "수호, 마법 내성 1. 매 내 턴 시작 시 방어 +1."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 2, "kw": ["guard", "mres:2"], "turnDefGrow": 1, "text": "수호, 마법 내성 2. 매 내 턴 시작 시 방어 +1."},
      {"cost": 5, "atk": 6, "hp": 9, "def": 2, "kw": ["guard", "pierce", "mres:2"], "turnDefGrow": 2, "spellReflect": 2, "text": "수호, 관통, 마법 내성 2. 매 내 턴 시작 시 방어 +2. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_dragon_phantom', name: '드래곤의 환영', attr: 'M', type: 'creature', rarity: 'epic', pack: 'G1',
    lore: "푸른 안개 속에서 나타난 드래곤의 환영. 실체는 없지만 그 불꽃은 전장을 충분히 태운다.",
    lv: [
      {"cost": 3, "atk": 4, "hp": 3, "def": 0, "kw": ["mres:1"], "turnAoeEnemy": 1, "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "마법 내성 1. 등장: 모든 적 크리처에게 1 피해. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 4, "atk": 5, "hp": 4, "def": 0, "kw": ["rush", "mres:1"], "turnAoeEnemy": 1, "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "속공, 마법 내성 1. 등장: 모든 적 크리처에게 2 피해. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 5, "atk": 7, "hp": 5, "def": 1, "kw": ["rush", "mres:2"], "turnAoeEnemy": 2, "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "속공, 마법 내성 2. 등장: 모든 적 크리처에게 2 피해. 내 턴 종료 시 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_haruka_shuriken', name: '하루카의 표창', attr: 'M', type: 'spell', rarity: 'epic', pack: 'WNB',
    lore: "한 번 맞으면 끝이 아니다. 반짝이는 표창이 적들 사이를 튕기며 꼬리를 물고 이어진다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "chain", "v": 4, "v2": 2}], "text": "지정한 적 크리처에게 4 피해, 양옆 적 크리처에게 2 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "chain", "v": 6, "v2": 3}], "text": "지정한 적 크리처에게 6 피해, 양옆 적 크리처에게 3 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "chain", "v": 8, "v2": 4}], "text": "지정한 적 크리처에게 8 피해, 양옆 적 크리처에게 4 피해."}
    ]
  });
  C.push({
    id: 'm_merfolk_sise', name: '인어:시세', attr: 'M', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "물속에서 들려오는 인어의 노랫소리. 약한 적은 노래에 홀려 스스로 발걸음을 멈춘다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 5, "def": 1, "kw": ["mres:1"], "turnHealHero": 1, "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "마법 내성 1. 매 내 턴 시작 시 내 영웅 1 회복. 등장: 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "atk": 2, "hp": 7, "def": 1, "kw": ["mres:1"], "turnHealHero": 1, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "마법 내성 1. 매 내 턴 시작 시 내 영웅 1 회복. 등장: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 5, "atk": 3, "hp": 9, "def": 1, "kw": ["mres:2"], "turnHealHero": 2, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "마법 내성 2. 매 내 턴 시작 시 내 영웅 2 회복. 등장: 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_automata_emily', name: '오토마타:에밀리', attr: 'M', type: 'creature', rarity: 'rare', pack: 'G4',
    lore: "스스로 수리를 반복하는 인형 병사. 조금씩 움직이며 상처를 메워 나간다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 5, "def": 1, "kw": ["guard", "regen:1"], "text": "수호, 재생 1."},
      {"cost": 3, "atk": 1, "hp": 7, "def": 1, "kw": ["guard", "regen:2"], "text": "수호, 재생 2."},
      {"cost": 4, "atk": 2, "hp": 9, "def": 2, "kw": ["guard", "regen:2"], "turnHpGrow": 1, "text": "수호, 재생 2. 매 내 턴 시작 시 최대·현재 체력 +1."}
    ]
  });
  C.push({
    id: 'm_shield_spirit', name: '방패의 정령', attr: 'M', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "푸른 빛의 작은 방패 정령. 소환되는 순간 아군 모두의 앞에 반짝이는 방어막을 세운다.",
    lv: [
      {"cost": 1, "atk": 0, "hp": 2, "def": 0, "kw": ["guard"], "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 1}], "text": "수호. 등장: 내 크리처 모두 방어 +1."},
      {"cost": 2, "atk": 0, "hp": 3, "def": 0, "kw": ["guard"], "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 1}], "text": "수호. 등장: 내 크리처 모두 방어 +1."},
      {"cost": 3, "atk": 0, "hp": 5, "def": 1, "kw": ["guard"], "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 2}], "text": "수호. 등장: 내 크리처 모두 방어 +2."}
    ]
  });
  C.push({
    id: 'm_library_imp', name: '도서관지기 임프', attr: 'M', type: 'creature', rarity: 'common', pack: 'G3',
    lore: "마도서 사이를 어슬렁거리는 작은 임프. 책장을 넘길 때마다 마력이 조금씩 감겨든다.",
    lv: [
      {"cost": 1, "atk": 0, "hp": 2, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "text": "매 내 턴 시작 시 마나 +1."},
      {"cost": 2, "atk": 0, "hp": 3, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "text": "매 내 턴 시작 시 마나 +1."},
      {"cost": 3, "atk": 0, "hp": 5, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 2}, "text": "매 내 턴 시작 시 마나 +2."}
    ]
  });
  C.push({
    id: 'm_giant_squid', name: '대왕오징어', attr: 'M', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "깊은 바다에서 올라온 거대 오징어. 촉수를 한 번 휘두르면 작은 배 정도는 가뿐히 휩쓴다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 5, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 3, "hp": 6, "def": 0, "kw": [], "text": "—"},
      {"cost": 4, "atk": 4, "hp": 8, "def": 0, "kw": [], "text": "—"}
    ]
  });
  // --- 빛(L) — 마녀의 하수인:에메트 · 홀리 드래곤 · 성령기:2호 · 속죄 · 용사냥꾼:프리 · 무력화 · 대장장이:퍼거스 · 해적선장:프론다 · 로나 · 격투가 ---
  C.push({
    id: 'l_minion_emet', name: '마녀의 하수인:에메트', attr: 'L', type: 'creature', rarity: 'primordial', pack: 'WNB',
    lore: "빛의 마녀를 섬기는 온화한 하수인. 그가 손을 얹은 상처는 금세 아물고, 동료들의 몸이 한 겹 더 단단해진다.",
    lv: [
      {"cost": 5, "atk": 5, "hp": 8, "def": 2, "kw": ["guard", "regen:2"], "healBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "healAllAllyCreatures", "v": 2}], "text": "수호, 재생 2. 내 치유로 크리처가 회복될 때마다 +1/+1. 등장: 내 크리처 모두 2 회복."},
      {"cost": 6, "atk": 7, "hp": 11, "def": 3, "kw": ["guard", "regen:3", "mres:2"], "healBuff": {"atk": 1, "hp": 1}, "turnHealHero": 1, "entry": [{"op": "healAllAllyCreatures", "v": 3}, {"op": "buffAllAlly", "atk": 0, "hp": 1}], "text": "수호, 재생 3, 마법 내성 2. 내 치유로 크리처가 회복될 때마다 +1/+1. 매 내 턴 시작 시 내 영웅 1 회복. 등장: 내 크리처 모두 3 회복 및 +0/+1."},
      {"cost": 7, "atk": 10, "hp": 14, "def": 4, "kw": ["guard", "regen:4", "mres:3", "reborn:5"], "healBuff": {"atk": 2, "hp": 2}, "turnHealHero": 2, "entry": [{"op": "healAllAllyCreatures", "v": 4}, {"op": "buffAllAlly", "atk": 1, "hp": 1}, {"op": "healHero", "v": 5}], "text": "수호, 재생 4, 마법 내성 3, 부활 5. 내 치유로 크리처가 회복될 때마다 +2/+2. 매 내 턴 시작 시 내 영웅 2 회복. 등장: 내 크리처 모두 4 회복 및 +1/+1, 내 영웅 5 회복."}
    ]
  });
  C.push({
    id: 'l_holy_dragon', name: '홀리 드래곤', attr: 'L', type: 'creature', rarity: 'hero', pack: 'G4',
    lore: "하늘의 성역을 지키는 백금빛 드래곤. 그가 날개를 펼치면 신성한 불꽃이 적진을 정화한다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 4, "def": 1, "kw": ["mres:1"], "turnAoeEnemy": 1, "text": "마법 내성 1. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 4, "atk": 5, "hp": 6, "def": 2, "kw": ["pierce", "mres:2"], "turnAoeEnemy": 1, "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "관통, 마법 내성 2. 등장: 모든 적 크리처에게 1 피해. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 5, "atk": 8, "hp": 9, "def": 3, "kw": ["guard", "pierce", "mres:3"], "turnAoeEnemy": 2, "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "수호, 관통, 마법 내성 3. 등장: 모든 적 크리처에게 2 피해. 내 턴 종료 시 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'l_holy_spirit_2', name: '성령기:2호', attr: 'L', type: 'creature', rarity: 'legend', pack: 'G4',
    lore: "성스러운 빛으로 구동되는 거대 기병. 묵직한 방패와 성창은 그 어떤 공격도 허락하지 않는다.",
    lv: [
      {"cost": 4, "atk": 5, "hp": 6, "def": 1, "kw": ["guard", "mres:1"], "text": "수호, 마법 내성 1."},
      {"cost": 5, "atk": 7, "hp": 8, "def": 2, "kw": ["guard", "pierce", "mres:2"], "text": "수호, 관통, 마법 내성 2."},
      {"cost": 6, "atk": 10, "hp": 11, "def": 2, "kw": ["guard", "pierce", "mres:2", "reborn:5"], "text": "수호, 관통, 마법 내성 2, 부활 5."}
    ]
  });
  C.push({
    id: 'l_regret', name: '속죄', attr: 'L', type: 'spell', rarity: 'legend', pack: 'G2',
    lore: "지나간 잘못은 되돌릴 수 없어도, 묻혀 있던 카드를 다시 손에 쥐고 상처를 씻어 낼 수는 있다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "recallRandom", "n": 1}, {"op": "cleanseAllAlly"}, {"op": "healHero", "v": 3}], "text": "내 묘지에서 무작위 카드 1장을 손패로 되돌리고, 내 모든 크리처의 독을 정화(독 면역)하고 내 영웅 3 회복."},
      {"cost": 5, "target": "none", "eff": [{"op": "recallRandom", "n": 2}, {"op": "cleanseAllAlly"}, {"op": "healHero", "v": 4}, {"op": "healAllAllyCreatures", "v": 2}], "text": "내 묘지에서 무작위 카드 2장을 손패로 되돌리고, 내 모든 크리처의 독을 정화(독 면역)하고 2 회복, 내 영웅 4 회복."},
      {"cost": 6, "target": "none", "eff": [{"op": "recallRandom", "n": 2}, {"op": "cleanseAllAlly"}, {"op": "healHero", "v": 6}, {"op": "healAllAllyCreatures", "v": 4}, {"op": "addRes", "attr": "L", "v": 2}], "text": "내 묘지에서 무작위 카드 2장을 손패로 되돌리고, 내 모든 크리처의 독을 정화(독 면역)하고 4 회복, 내 영웅 6 회복, 빛 +2."}
    ]
  });
  C.push({
    id: 'l_fri', name: '용사냥꾼:프리', attr: 'L', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "강한 적을 알아보는 눈을 가진 용사냥꾼. 강한 놈 앞에서는 두 번 연속으로 창을 내지른다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 3, "def": 0, "kw": ["rush", "ignoreGuard"], "text": "속공, 수호 무시."},
      {"cost": 4, "atk": 4, "hp": 4, "def": 0, "kw": ["rush", "ignoreGuard", "pierce"], "text": "속공, 수호 무시, 관통."},
      {"cost": 5, "atk": 5, "hp": 6, "def": 1, "kw": ["rush", "ignoreGuard", "pierce"], "doubleStrike": true, "text": "속공, 수호 무시, 관통. 이 크리처는 한 턴에 두 번 공격한다."}
    ]
  });
  C.push({
    id: 'l_disable', name: '무력화', attr: 'L', type: 'spell', rarity: 'epic', pack: 'G4',
    lore: "빛나는 사슬이 적의 무기를 휘감는다. 힘은 빠지고, 날카로움은 무뎌진다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -5}], "text": "적 크리처 1명의 공격력 -5."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -7}], "text": "적 크리처 1명의 공격력 -7."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -9}, {"op": "silenceChosenEnemy"}], "text": "적 크리처 1명의 공격력 -9 및 침묵(능력·키워드 봉인)."}
    ]
  });
  C.push({
    id: 'l_blacksmith_fergus', name: '대장장이:퍼거스', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "에린 최고의 대장장이. 그의 망치질 소리가 들리면 아군의 무기와 갑옷이 한 벌 더 단단해진다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 1, "kw": ["guard"], "entry": [{"op": "buffRandomAlly", "n": 1, "atk": 1, "hp": 1}], "text": "수호. 등장: 무작위 아군 크리처 1명 +1/+1."},
      {"cost": 3, "atk": 3, "hp": 5, "def": 1, "kw": ["guard"], "entry": [{"op": "buffRandomAlly", "n": 1, "atk": 2, "hp": 1}], "text": "수호. 등장: 무작위 아군 크리처 1명 +2/+1."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 2, "kw": ["guard"], "entry": [{"op": "buffRandomAlly", "n": 2, "atk": 2, "hp": 1}], "text": "수호. 등장: 무작위 아군 크리처 2명 +2/+1."}
    ]
  });
  C.push({
    id: 'l_pirate_captain_fronda', name: '해적선장:프론다', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G3',
    lore: "하얀 돛을 올린 해적선의 선장. 그녀의 검 앞에서는 적의 방어도 힘도 조금씩 빠져나간다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 5, "def": 1, "kw": [], "turnAtkGrow": 1, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "매 내 턴 시작 시 공격력 +1. 등장: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 5, "atk": 4, "hp": 7, "def": 1, "kw": [], "turnAtkGrow": 1, "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "매 내 턴 시작 시 공격력 +1. 등장: 무작위 적 크리처 1명에게 3 피해."},
      {"cost": 6, "atk": 6, "hp": 9, "def": 2, "kw": ["pierce"], "turnAtkGrow": 2, "entry": [{"op": "dmgRandomEnemy", "v": 4, "n": 1}], "text": "관통. 매 내 턴 시작 시 공격력 +2. 등장: 무작위 적 크리처 1명에게 4 피해."}
    ]
  });
  C.push({
    id: 'l_rona', name: '로나', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G3',
    lore: "묘지에 다녀와도 흔적이 남지 않는 소녀. 쓰러져도 다시 카드가 되어 손에 돌아온다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": [], "death": [{"op": "recallRandom", "n": 1}], "text": "유언: 내 묘지에서 무작위 카드 1장을 손패로 되돌린다."},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": [], "death": [{"op": "recallRandom", "n": 1}], "text": "유언: 내 묘지에서 무작위 카드 1장을 손패로 되돌린다."},
      {"cost": 4, "atk": 6, "hp": 6, "def": 1, "kw": [], "death": [{"op": "recallRandom", "n": 1}, {"op": "addRes", "attr": "L", "v": 1}], "text": "유언: 내 묘지에서 무작위 카드 1장을 손패로 되돌리고 빛 +1."}
    ]
  });
  C.push({
    id: 'l_brawler', name: '격투가', attr: 'L', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "맨손으로 싸우는 것을 즐기는 격투가. 경쾌한 몸놀림으로 적의 빈틈을 노린다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": [], "text": "—"}
    ]
  });
  // --- 어둠(D) — 마녀의 하수인:코코 · 뱀파이어 영웅:유라 · 암흑룡:제라스카 · 나이트메어 · 죽음의 광선 · 스켈레톤 검성 · 흑기사 · 사신의 의식 · 다크엘프 영웅 · 공허의 화살 ---
  C.push({
    id: 'd_minion_coco', name: '마녀의 하수인:코코', attr: 'D', type: 'creature', rarity: 'primordial', pack: 'WNB',
    lore: "어둠의 마녀를 따르는 장난기 많은 하수인. 그가 웃으면 망령들이 어둠에서 기어 나온다.",
    lv: [
      {"cost": 5, "atk": 4, "hp": 8, "def": 2, "kw": ["guard", "mres:1"], "entry": [{"op": "summonToken", "token": "tok_wraith", "count": 1}], "text": "수호, 마법 내성 1. 등장: 빈 칸에 망령(3/2) 1명 소환."},
      {"cost": 6, "atk": 6, "hp": 11, "def": 2, "kw": ["guard", "mres:2"], "entry": [{"op": "summonToken", "token": "tok_wraith", "count": 2}], "death": [{"op": "summonToken", "token": "tok_skeleton2", "count": 2}], "text": "수호, 마법 내성 2. 등장: 빈 칸에 망령(3/2) 2명 소환. 유언: 빈 칸에 해골(2/2) 2명 소환."},
      {"cost": 7, "atk": 9, "hp": 14, "def": 3, "kw": ["guard", "mres:3", "reborn:5"], "entry": [{"op": "summonToken", "token": "tok_wraith", "count": 2}, {"op": "poisonAllEnemy", "v": 2}], "death": [{"op": "summonToken", "token": "tok_wraith", "count": 1}], "text": "수호, 마법 내성 3, 부활 5. 등장: 빈 칸에 망령(3/2) 2명 소환, 모든 적 크리처에게 독 2. 유언: 빈 칸에 망령(3/2) 1명 소환."}
    ]
  });
  C.push({
    id: 'd_vampire_hero_yura', name: '뱀파이어 영웅:유라', attr: 'D', type: 'creature', rarity: 'hero', pack: 'G1',
    lore: "백발의 뱀파이어 귀족. 쓰러뜨린 적의 생기를 마시며 매 턴 그 몸이 더 단단해진다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 3, "def": 1, "kw": ["vamp"], "turnHpGrow": 1, "text": "흡혈. 매 내 턴 시작 시 최대·현재 체력 +1."},
      {"cost": 4, "atk": 5, "hp": 6, "def": 1, "kw": ["vamp", "guard"], "turnHpGrow": 1, "text": "흡혈, 수호. 매 내 턴 시작 시 최대·현재 체력 +1."},
      {"cost": 5, "atk": 8, "hp": 10, "def": 2, "kw": ["vamp", "guard", "pierce"], "turnHpGrow": 2, "text": "흡혈, 수호, 관통. 매 내 턴 시작 시 최대·현재 체력 +2."}
    ]
  });
  C.push({
    id: 'd_black_dragon_zeraska', name: '암흑룡:제라스카', attr: 'D', type: 'creature', rarity: 'legend', pack: 'G2',
    lore: "검은 비늘의 거대한 암흑룡. 그가 날개를 한 번 칠 때마다 어둠의 파동이 전장을 훑고 지나간다.",
    lv: [
      {"cost": 4, "atk": 5, "hp": 6, "def": 1, "kw": ["mres:1", "pierce"], "turnAoeEnemy": 1, "text": "마법 내성 1, 관통. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 5, "atk": 7, "hp": 8, "def": 2, "kw": ["pierce", "mres:2"], "turnAoeEnemy": 1, "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 3}], "text": "관통, 마법 내성 2. 등장: 공격력 3 이하의 무작위 적 크리처 1명을 파괴. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 6, "atk": 9, "hp": 11, "def": 2, "kw": ["guard", "pierce", "mres:2"], "turnAoeEnemy": 2, "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 4}], "text": "수호, 관통, 마법 내성 2. 등장: 공격력 4 이하의 무작위 적 크리처 1명을 파괴. 내 턴 종료 시 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'd_nightmare', name: '나이트메어', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "잠든 자의 꿈속에서 기어 나오는 공포. 깨어나기도 전에 적의 정신을 갉아먹는다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": ["rush"], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 2}], "text": "속공. 등장: 무작위 적 크리처 2명에게 각각 2 피해."},
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": ["rush"], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 2}], "text": "속공. 등장: 무작위 적 크리처 2명에게 각각 2 피해."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 1, "kw": ["rush", "vamp"], "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 2}], "text": "속공, 흡혈. 등장: 무작위 적 크리처 2명에게 각각 3 피해."}
    ]
  });
  C.push({
    id: 'd_death_ray', name: '죽음의 광선', attr: 'D', type: 'spell', rarity: 'epic', pack: 'G3',
    lore: "보랏빛 광선이 전장을 훑고 지나간다. 빛이 닿은 약한 것부터 차례로 재가 되어 사라진다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "destroyWeakRandomEnemy", "maxAtk": 4}], "text": "공격력 4 이하의 무작위 적 크리처 1명을 파괴한다."},
      {"cost": 5, "target": "none", "eff": [{"op": "destroyWeakRandomEnemy", "maxAtk": 4}, {"op": "destroyWeakRandomEnemy", "maxAtk": 4}], "text": "공격력 4 이하의 무작위 적 크리처 2명을 파괴한다(가능한 만큼)."},
      {"cost": 6, "target": "none", "eff": [{"op": "destroyWeakRandomEnemy", "maxAtk": 5}, {"op": "destroyWeakRandomEnemy", "maxAtk": 5}, {"op": "destroyWeakRandomEnemy", "maxAtk": 5}], "text": "공격력 5 이하의 무작위 적 크리처 3명을 파괴한다(가능한 만큼)."}
    ]
  });
  C.push({
    id: 'd_skeleton_swordmaster', name: '스켈레톤 검성', attr: 'D', type: 'creature', rarity: 'rare', pack: 'G3',
    lore: "한 번 쓰러져도 뼈가 다시 맞춰져 일어선다. 검성의 손놀림은 죽어서도 흐트러지지 않는다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 3, "def": 0, "kw": ["reborn:2"], "text": "부활 2."},
      {"cost": 4, "atk": 4, "hp": 5, "def": 0, "kw": ["reborn:3"], "text": "부활 3."},
      {"cost": 5, "atk": 5, "hp": 6, "def": 1, "kw": ["reborn:4", "pierce"], "text": "부활 4, 관통."}
    ]
  });
  C.push({
    id: 'd_black_knight', name: '흑기사', attr: 'D', type: 'creature', rarity: 'rare', pack: 'G2',
    lore: "검은 갑옷의 기사. 주문이 아군을 노리면 앞장서 대신 마법을 맞아내고, 그 빚을 반드시 돌려준다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 1, "kw": ["guard"], "spellReflect": 1, "text": "수호. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 1 피해."},
      {"cost": 4, "atk": 4, "hp": 5, "def": 1, "kw": ["guard", "mres:1"], "spellReflect": 2, "text": "수호, 마법 내성 1. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 2 피해."},
      {"cost": 5, "atk": 6, "hp": 7, "def": 2, "kw": ["guard", "mres:1"], "spellReflect": 3, "text": "수호, 마법 내성 1. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 3 피해."}
    ]
  });
  C.push({
    id: 'd_reaper_ritual', name: '사신의 의식', attr: 'D', type: 'spell', rarity: 'rare', pack: 'G4',
    lore: "작은 제물 하나로 사신의 눈길을 돌린다. 바친 몫만큼 적의 자원이 어둠 속으로 사라진다.",
    lv: [
      {"cost": 1, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "drainEnemyRes", "v": 2}], "text": "아군 크리처 1명을 희생시키고, 상대의 가장 많은 자원 -2."},
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "drainEnemyRes", "v": 3}], "text": "아군 크리처 1명을 희생시키고, 상대의 가장 많은 자원 -3."},
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "drainEnemyRes", "v": 3}, {"op": "addRes", "attr": "D", "v": 1}], "text": "아군 크리처 1명을 희생시키고, 상대의 가장 많은 자원 -3, 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_dark_elf_hero', name: '다크엘프 영웅', attr: 'D', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "지하 도시의 다크엘프 검사. 그림자처럼 빠르게 움직이며 적의 허를 노린다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": [], "text": "—"},
      {"cost": 4, "atk": 5, "hp": 7, "def": 0, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'd_void_arrow', name: '공허의 화살', attr: 'D', type: 'spell', rarity: 'common', pack: 'G4',
    lore: "어둠의 활시위에서 날아든 검은 화살. 피할 틈도 없이 적 영웅을 꿰뚫는다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "dmgEnemyHero", "v": 2}], "text": "상대 영웅에게 2 피해."},
      {"cost": 3, "target": "none", "eff": [{"op": "dmgEnemyHero", "v": 3}], "text": "상대 영웅에게 3 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgEnemyHero", "v": 5}], "text": "상대 영웅에게 5 피해."}
    ]
  });
  // --- 자연(N) — 용사냥꾼:잭 · 무지개 드래곤 · 알비던전 골렘 · 그랜드엘프:티지로이 · 티타노보아 · 거신의 물약 · 엘파:미르오카 · 전서 부엉이 · 그레즐리 베어 · 거대한 뱀 ---
  C.push({
    id: 'n_dragon_hunter_jack', name: '용사냥꾼:잭', attr: 'N', type: 'creature', rarity: 'hero', pack: 'G2',
    lore: "짐승의 습성을 꿰뚫는 사냥꾼. 강한 적이 다가오면 그 앞에 덫을 놓아 발목을 잡는다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 1, "kw": ["guard"], "poisonThorns": 2, "text": "수호. 이 크리처를 공격한 적에게 독 2를 부여한다."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": ["guard", "mres:1"], "poisonThorns": 3, "thorns": 1, "text": "수호, 마법 내성 1. 이 크리처를 공격한 적에게 독 3과 1 피해를 준다."},
      {"cost": 5, "atk": 5, "hp": 9, "def": 2, "kw": ["guard", "mres:2"], "poisonThorns": 4, "thorns": 2, "text": "수호, 마법 내성 2. 이 크리처를 공격한 적에게 독 4와 2 피해를 준다."}
    ]
  });
  C.push({
    id: 'n_rainbow_dragon', name: '무지개 드래곤', attr: 'N', type: 'creature', rarity: 'legend', pack: 'G1',
    lore: "무지개 빛 비늘을 가진 신비한 드래곤. 주문이 울릴 때마다 그 몸이 일곱 빛깔로 반짝이며 마법을 되돌려 준다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": ["mres:2"], "spellReflect": 2, "spellTrigger": {"res": 1, "dmgRandom": 1}, "text": "마법 내성 2. 내가 주문을 시전할 때마다 자연 +1, 무작위 적 크리처 1명에게 1 피해. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 2 피해."},
      {"cost": 5, "atk": 5, "hp": 8, "def": 2, "kw": ["mres:3"], "spellReflect": 2, "spellTrigger": {"res": 1, "dmgRandom": 2}, "text": "마법 내성 3. 내가 주문을 시전할 때마다 자연 +1, 무작위 적 크리처 1명에게 2 피해. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 2 피해."},
      {"cost": 6, "atk": 7, "hp": 11, "def": 2, "kw": ["guard", "pierce", "mres:3"], "spellReflect": 3, "spellTrigger": {"res": 2, "dmgRandom": 2}, "text": "수호, 관통, 마법 내성 3. 내가 주문을 시전할 때마다 자연 +2, 무작위 적 크리처 1명에게 2 피해. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 3 피해."}
    ]
  });
  C.push({
    id: 'n_alby_golem', name: '알비던전 골렘', attr: 'N', type: 'creature', rarity: 'legend', pack: 'G3',
    lore: "오래된 던전의 수호 골렘. 묵직한 주먹을 땅에 내리치면 바닥이 울리며 적진이 흔들린다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 6, "def": 2, "kw": ["guard"], "turnAoeEnemy": 1, "text": "수호. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 5, "atk": 6, "hp": 8, "def": 2, "kw": ["guard"], "turnAoeEnemy": 1, "turnDefGrow": 1, "text": "수호. 매 내 턴 시작 시 방어 +1. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 6, "atk": 9, "hp": 11, "def": 3, "kw": ["guard", "mres:1"], "turnAoeEnemy": 2, "turnDefGrow": 1, "text": "수호, 마법 내성 1. 매 내 턴 시작 시 방어 +1. 내 턴 종료 시 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'n_grandelf_tijiroi', name: '그랜드엘프:티지로이', attr: 'N', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "숲의 오랜 지혜를 지닌 그랜드엘프. 동료들이 모일수록 그 활의 위력과 몸의 방어가 매 턴 자라난다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 1, "kw": ["mres:1"], "turnAtkGrow": 1, "turnDefGrow": 1, "text": "마법 내성 1. 매 내 턴 시작 시 공격력 +1, 방어 +1."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 1, "kw": ["mres:1"], "turnAtkGrow": 1, "turnDefGrow": 1, "text": "마법 내성 1. 매 내 턴 시작 시 공격력 +1, 방어 +1."},
      {"cost": 5, "atk": 6, "hp": 8, "def": 2, "kw": ["mres:2"], "turnAtkGrow": 2, "turnDefGrow": 1, "text": "마법 내성 2. 매 내 턴 시작 시 공격력 +2, 방어 +1."}
    ]
  });
  C.push({
    id: 'n_titanoboa', name: '티타노보아', attr: 'N', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "거대한 뱀이 몸을 감아 적의 숨을 짓누른다. 독니에 물린 상처는 좀처럼 아물지 않는다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 5, "def": 0, "kw": [], "poisonStrike": 2, "text": "공격한 적에게 독 2를 부여한다."},
      {"cost": 5, "atk": 4, "hp": 6, "def": 0, "kw": ["regen:1"], "poisonStrike": 3, "text": "재생 1. 공격한 적에게 독 3을 부여한다."},
      {"cost": 6, "atk": 6, "hp": 8, "def": 1, "kw": ["pierce", "regen:2"], "poisonStrike": 4, "text": "관통, 재생 2. 공격한 적에게 독 4를 부여한다."}
    ]
  });
  C.push({
    id: 'n_giant_potion', name: '거신의 물약', attr: 'N', type: 'spell', rarity: 'epic', pack: 'G4',
    lore: "거인의 피가 담긴 초록빛 물약. 마시는 순간 몸이 뜨거워지고 동료들의 힘까지 북돋는다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "healHero", "v": 4}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "내 영웅 4 회복, 내 크리처 모두 +1/+1."},
      {"cost": 3, "target": "none", "eff": [{"op": "healHero", "v": 6}, {"op": "buffAllAlly", "atk": 1, "hp": 2}], "text": "내 영웅 6 회복, 내 크리처 모두 +1/+2."},
      {"cost": 4, "target": "none", "eff": [{"op": "healHero", "v": 9}, {"op": "buffAllAlly", "atk": 2, "hp": 2}], "text": "내 영웅 9 회복, 내 크리처 모두 +2/+2."}
    ]
  });
  C.push({
    id: 'n_elfa_miroka', name: '엘파:미르오카', attr: 'N', type: 'creature', rarity: 'rare', pack: 'G3',
    lore: "숲의 상단 왕국을 다스리는 엘파. 그녀가 지나간 자리에는 황금빛 은화가 우수수 쌓인다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 5, "def": 1, "kw": [], "turnRes": {"attr": "G", "v": 1}, "text": "매 내 턴 시작 시 골드 +1."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 1, "kw": [], "turnRes": {"attr": "G", "v": 1}, "text": "매 내 턴 시작 시 골드 +1."},
      {"cost": 5, "atk": 6, "hp": 9, "def": 2, "kw": ["guard"], "turnRes": {"attr": "G", "v": 2}, "text": "수호. 매 내 턴 시작 시 골드 +2."}
    ]
  });
  C.push({
    id: 'n_herald_owl', name: '전서 부엉이', attr: 'N', type: 'creature', rarity: 'rare', pack: 'G3',
    lore: "밤마다 숲의 전서를 읽는 지혜로운 부엉이. 날개짓할 때마다 숲의 황금빛 지식이 모인다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "text": "매 내 턴 시작 시 골드 +1."},
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "text": "매 내 턴 시작 시 골드 +1."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 0, "kw": ["rush"], "turnRes": {"attr": "G", "v": 2}, "text": "속공. 매 내 턴 시작 시 골드 +2."}
    ]
  });
  C.push({
    id: 'n_grizzly_bear', name: '그레즐리 베어', attr: 'N', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "커다란 앞발을 가진 회색곰. 풀숲에서 마주치면 곧장 달아나는 것이 상책이다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 3, "hp": 6, "def": 0, "kw": [], "text": "—"},
      {"cost": 4, "atk": 5, "hp": 8, "def": 0, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'n_giant_snake', name: '거대한 뱀', attr: 'N', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "숲 바닥을 미끄러지듯 지나가는 거대한 뱀. 묵직한 몸통이 풀숲을 가른다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": [], "text": "—"},
      {"cost": 4, "atk": 4, "hp": 7, "def": 0, "kw": [], "text": "—"}
    ]
  });
  // ============ 주문 8종 분류 ============
  MD.SPELL_CATS = ['공격', '광역', '회복', '강화', '약화', '제거', '부활', '자원'];
  const SPELL_CAT_MAP = {
    g_trade: ['자원'], g_firebomb: ['공격', '광역'], g_oath: ['강화'],
    m_fireball: ['공격'], m_frostshield: ['강화'], m_drain: ['자원', '약화'], m_warp: ['약화', '자원'],
    l_heal: ['회복', '강화'], l_judgment: ['공격'], l_blessing: ['강화', '회복'], l_purify: ['회복', '강화'], l_revive: ['부활', '강화'],
    d_soulthief: ['공격', '회복'], d_curse: ['약화', '제거'], d_contract: ['제거', '자원'],
    n_poison: ['공격', '약화'], n_call: ['강화', '자원'], n_grace: ['강화', '회복'], n_thorns: ['공격', '회복'],
    /* v9 신규 주문 (8종 분류: 공격·광역·회복·강화·약화·제거·부활·자원) */
    g_bounty: ['자원', '공격'], g_boomcart: ['광역', '공격'],
    m_arcane_tome: ['자원', '강화'], m_meteor: ['광역', '공격'], m_seal: ['약화', '제거'],
    l_sunburst: ['광역', '회복', '부활'],
    d_abyss_gate: ['제거', '자원'], d_hex_doll: ['약화', '공격'],
    n_bloom: ['회복', '강화', '부활'],
    /* v24 신규 주문 8종 분류 */
    s_armageddon: ['공격', '광역'], s_frenzy: ['약화', '광역'], s_chain_lightning: ['공격', '광역'], s_demon_blade: ['강화', '약화'],
    /* v26 신규 주문 2종 분류 */
    s_dormammu: ['제거', '광역', '부활'], s_three_heroes: ['강화'],
    /* v55 5속성 장착형 장비 5종 분류 */
    s_holy_sword: ['강화', '약화'], s_arc_grimoire: ['강화', '약화'], s_dragon_armor: ['강화', '약화'], s_worldtree_shield: ['강화', '약화'], s_obsidian_scythe: ['강화', '약화'],
    /* v37 시너지 확장팩 신규 주문 10종 분류 */
    g_muster: ['강화', '자원'], g_gold_invest: ['자원', '회복'],
    m_mana_surge: ['자원', '공격', '광역'], m_spell_echo: ['공격', '광역'],
    l_light_reflect: ['공격', '강화'], l_blessed_hymn: ['강화', '회복'],
    d_soul_offering: ['제거', '자원'], d_shadow_burst: ['광역', '공격'],
    n_wild_roar: ['강화'], n_vine_bind: ['약화', '공격'],
    /* v38 원작 마비노기 듀얼 1차 25장 신규 주문 6종 분류 */
    m_magic_missile: ['공격'], m_frogify: ['약화', '제거'],
    l_holy_spear: ['광역', '제거', '공격'], l_sword_zarka: ['강화'],
    d_dark_ritual: ['제거', '자원'], d_death_sentence: ['제거'],
    /* v39 원작 마비노기 듀얼 2차 25장 신규 주문 7종 분류 */
    g_phoenix_feather: ['부활'], m_illusion_shot: ['공격'], m_ice_spear: ['공격', '약화'],
    l_aegis: ['강화'], d_hell_gate: ['부활'], n_rain_of_life: ['회복'], n_giantize: ['강화'],
    /* v40 원작 마비노기 듀얼 3차 25장 신규 주문 6종 분류 */
    g_blood_aurora: ['강화'], m_thunder: ['공격', '광역'], d_ghost_summon: ['강화'],
    d_arrow_revenge: ['공격'], n_earthquake: ['광역', '공격'], n_nature_fury: ['강화'],
    /* v41 원작 마비노기 듀얼 4차(마지막) 25장 신규 주문 12종 분류 */
    g_slingshot: ['공격'], g_mana_potion: ['자원'], g_dragon_bombing: ['공격', '광역'], g_dragon_rider_bombing: ['공격', '광역'],
    m_firebolt: ['공격'], m_firewall: ['광역', '공격'],
    l_holy_missile: ['공격'], l_tax: ['자원', '약화'], l_barricade: ['강화'],
    d_death_cloud: ['광역', '약화'], n_logtrap: ['공격', '약화'], n_hunt: ['공격'],
    /* v42 태초~일반 25장 신규 주문 8종 분류 */
    g_drill_missile: ['공격'], g_ambush: ['광역', '공격'], m_aurora_prism: ['광역', '회복', '공격'],
    l_conviction: ['강화'], l_snipe_order: ['공격', '광역'], l_ballad: ['강화'],
    d_soul_escape: ['약화', '공격'], d_mind_storm: ['광역', '공격'],
    /* v43 태초~일반 25장 신규 주문 8종 분류 */
    g_mana_burn: ['자원', '약화'], g_health_potion: ['회복'], m_lightning: ['공격', '광역'],
    l_judgment_day: ['광역', '공격', '회복'], d_petrify: ['약화', '제거'], d_curse_bullet: ['공격', '약화'],
    d_despair: ['제거', '약화'], n_evolution_wave: ['강화'],
    /* v44 100장 신규 주문 33종 분류 */
    g_titan_kick: ["공격", "광역"], g_eternal_fire: ["광역", "공격"], g_betrayal: ["약화", "공격"], g_summoner_trade: ["제거", "강화", "자원"], g_volcano_shot: ["공격"], m_mana_shield: ["강화"], m_time_reversal: ["자원", "부활"], m_soul_drain: ["자원", "약화"], m_icebolt: ["공격", "약화"], m_body_synthesis: ["강화", "회복"], m_summon_copy: ["강화"], m_freeze_ray: ["공격", "약화", "광역"], l_backdoor: ["자원"], l_healing: ["회복"], l_prayer_salvation: ["회복", "부활"], l_titan_punch: ["공격", "광역"], l_wind_sword: ["공격"], l_snipe_command: ["공격"], d_tintarka_dagger: ["공격", "광역"], d_reaper_summon: ["제거", "공격"], d_blood_armor: ["강화"], d_petrify_summon: ["약화", "제거"], d_wraith_summon: ["강화"], n_life_wave: ["회복", "강화", "부활"], n_claw_break: ["약화"], n_share_meal: ["회복"], n_claw_sharpen: ["강화"], n_poison_spear: ["공격", "약화"], n_winter_sleep: ["회복", "강화"], n_capture: ["약화", "제거"], n_earth_split: ["광역", "제거"], n_command_hunt: ["강화", "공격"], n_lure: ["약화"],
    /* v62 일일 50장 신규 주문 12종 분류 */
    g_dragon_era: ["광역", "공격", "강화"], g_flame_throw: ["공격", "광역"], g_irresistible_invest: ["자원", "약화"], g_proxy_summon: ["제거", "강화", "자원"], m_haruka_shuriken: ["공격", "광역"], m_polymorph: ["약화", "제거"], l_disable: ["약화"], l_regret: ["회복", "부활", "자원"], d_death_ray: ["제거", "공격"], d_reaper_ritual: ["제거", "자원"], d_void_arrow: ["공격"], n_giant_potion: ["강화", "회복"],
    /* v65 시간·장수 종족 & 원소 상성 주문 4종 분류 */
    m_time_warp: ["광역", "제거", "강화"], m_tidal_wave: ["광역", "공격"], n_great_earthquake: ["광역", "공격"], g_fire_storm: ["광역", "공격"],
    /* v72 일일 50장 신규 주문 18종 분류 */
    g_goblin_intercept: ["제거", "강화", "자원"], g_lie_detector: ["공격"], g_provoke: ["약화", "강화"], m_body_split: ["강화"], m_resummon: ["강화", "회복"], m_spell_copy: ["자원", "부활"], m_summon_counter: ["약화", "자원"], m_zeks_note: ["공격", "자원"], l_avatar_summon: ["강화"], l_plate_mail: ["강화"], l_sharpa_shieldsword: ["강화"], d_memory_loss: ["제거", "약화"], d_mirror_naier: ["강화"], d_revenge_ghosts: ["광역", "공격"], d_succubus_kiss: ["약화", "공격"], n_big_feast: ["회복", "강화"], n_evolution_cocoon: ["강화"], n_fog: ["약화", "광역"],
    /* v80 일일 50장 신규 주문 16종 분류 */
    g_cliff_push: ["제거", "공격"], l_night_raid: ["광역", "공격"], l_elia_feather: ["부활", "회복"], l_raid: ["공격"], d_strip: ["약화", "제거"], n_herbivore_hunt: ["공격"], g_dragon_bombing_west: ["공격", "광역"], g_full_heal_potion: ["회복", "강화"], m_flame_barrage: ["공격", "광역"], m_mana_bubble: ["자원", "강화"], l_ultimate_holy_spear: ["공격", "광역", "제거"], l_sabotage: ["광역", "공격", "약화"], l_bounty: ["공격", "제거"], d_hell_hole: ["제거", "공격", "광역"], d_dark_armor: ["강화", "회복"], n_degeneration: ["약화", "광역"],
    /* v82 G3·G4 확장팩 신규 주문 3종 분류 */
    g_storm_sea_edict: ["광역", "공격"], l_holy_ward_prayer: ["회복", "강화"], d_abyss_mist_spell: ["약화", "공격"],
    /* v83 일일 50장 신규 주문 14종 분류 */
    g_survival_of_fittest: ["광역", "공격", "강화"], g_open_golden_chest: ["자원", "강화"], g_infighting: ["제거", "광역", "공격"], g_sell_off: ["자원", "제거"], g_coin_toss: ["공격", "자원"], m_tsunami: ["광역", "공격", "회복"], m_summon_cancel: ["약화", "제거"], m_doppelganger_trauma: ["약화", "제거"], l_book_of_knowledge: ["자원"], d_plague: ["광역", "공격"], d_mana_leak: ["자원", "약화", "제거"], d_dark_blade: ["강화"], n_notira_needle: ["공격", "제거"], n_mandrake_harvest: ["자원", "회복"],
    /* v84 일일 50장 신규 주문 14종 분류 */
    g_barter: ["자원", "제거"], g_elgor_whisky: ["강화", "회복"], g_magic_bomb_flask: ["광역", "공격"], m_spell_counter: ["약화", "제거"], m_disappear: ["약화", "제거"], l_hidden_trap: ["공격", "제거"], l_true_mirror: ["강화", "회복"], d_corpse_puppet: ["부활", "제거"], d_curse_arrow: ["공격", "약화"], n_summon_circle_erase: ["광역", "제거"], n_beastify_fruit: ["강화", "회복"], n_cocoon_trap: ["제거", "약화"], n_swarm_hunting: ["공격"], n_pack_threat: ["약화", "제거"],
    /* v85 일일 50장 신규 주문 14종 분류 */
    g_pirate_gamble: ["공격", "자원"], g_gold_rush: ["자원"], g_colorless_soulstone: ["자원"], m_storm_summon_circle: ["광역", "공격"], m_ice_lance: ["공격", "약화"], m_frozen_summon: ["약화", "제거"], l_peace_symbol: ["약화", "회복"], l_spell_weaken: ["약화", "제거"], d_inferno: ["제거"], d_hypnosis: ["약화", "제거"], n_seed_of_life: ["회복", "강화"], n_thorn_vine_lasso: ["공격", "약화"], n_herb_brew: ["회복", "강화"], n_wild_bloom: ["광역", "자원"],
    /* v86 일일 50장 신규 주문 16종 분류 */
    g_dragon_bombardment: ["공격"], g_fire_execution: ["공격", "약화"], g_poison_gas_trap: ["약화", "광역"], g_summon_jammer_bomb: ["광역", "공격"], g_guided_missile: ["공격"], l_summon_weaken: ["약화"], l_endurance_trap: ["회복", "강화"], l_effort_talent: ["강화", "회복"], d_mirror_battle: ["광역", "공격"], d_demon_hands: ["제거", "공격"], m_starlight_volley: ["공격", "광역"], m_arcane_surge: ["광역", "공격", "자원"], m_mana_overflow: ["자원"], n_sunbeam_blessing: ["회복", "강화"], n_quaking_roots: ["광역", "공격", "약화"], n_wolf_howl: ["강화"],
    /* v87 일일 50장 신규 주문 17종 분류 */
    g_summon_commission: ["강화", "자원"], g_mushroom_frenzy: ["강화"], g_mushroom_cultivation: ["강화", "자원"], g_lucky_vessel: ["자원", "강화"], g_bomb_throw: ["공격"], g_wildfire: ["광역", "공격"], g_summon_throw: ["공격", "강화"], g_boomerang: ["공격"], g_domingo_support: ["공격", "자원"], g_paralyze_bullet: ["약화", "제거"], l_beast_calm: ["강화"], l_great_harvest: ["자원"], l_mass_move: ["강화"], l_bandwagon: ["강화"], d_summon_swap: ["제거", "부활"], d_nymph_temptation: ["약화", "제거"], d_to_grave: ["제거", "약화"],
    /* v88 일일 50장 신규 주문 16종 분류 */
    g_cheek_slap: ["공격"], g_anesthesia_bomb: ["약화", "제거"], g_mushroom_burst: ["광역", "공격"], g_goblin_megaphone: ["강화", "자원"], g_mercenary_contract: ["자원", "강화"], d_grave_press: ["약화", "제거"], d_memory_erase_ray: ["약화", "제거"], d_undying_totem: ["부활", "자원"], d_ancient_curse: ["광역", "약화"], d_death_revenge: ["제거", "약화"], d_unlucky_number: ["제거"], d_death_wave: ["공격", "광역"], d_aging: ["약화", "광역"], l_blessing_ritual: ["회복", "강화"], m_mana_convergence: ["자원", "강화"], n_grove_revival: ["회복", "강화"],
    /* v103 일일 50장 신규 주문 19종 분류 */
    g_golden_baptism: ["자원", "강화"], g_caravan_support: ["자원"], g_gold_contract_renewal: ["회복", "자원"], m_mana_eruption: ["광역", "공격"], m_crystal_resonance: ["공격", "광역"], m_rune_engraving: ["강화"], l_holy_war_prayer: ["강화", "회복"], l_pillar_of_light: ["광역", "회복"], l_blessing_shield: ["강화"], l_purifying_light: ["회복", "강화"], d_grave_seal: ["약화", "제거"], d_condensed_bomb: ["공격", "광역"], d_heavy_sacrifice: ["제거", "부활"], d_wraith_rotation: ["공격", "광역"], d_sell_soul: ["자원", "제거"], d_number_of_death: ["제거", "약화"], d_sleepwalking: ["약화", "제거"], n_forest_tempest: ["광역", "공격"], n_grove_ward: ["회복", "강화"],
    /* v112 일일 50장 신규 주문 20종 분류 */
    g_golden_storm: ["광역", "공격"], g_gold_spear: ["공격"], g_bounty_trade: ["자원", "약화"], m_meteor_shower: ["광역", "공격"], m_mana_backflow: ["공격", "약화"], m_mana_conversion: ["자원"], m_time_acceleration: ["강화"], l_dawn_mass: ["광역", "회복"], l_judgment_ray: ["공격"], l_blessing_bell: ["강화"], l_pilgrim_prayer: ["회복"], d_undead_tide: ["광역", "공격"], d_rot_touch: ["약화"], d_whisper_fear: ["약화"], d_soul_reap: ["공격", "자원"], d_bone_call: ["부활", "강화"], n_spring_rain: ["회복", "강화"], n_thorn_lasso: ["약화", "공격"], n_wild_berry: ["회복"], n_bee_swarm: ["공격"],
    /* v113 최종 22장 신규 주문 8종 분류 */
    g_midas_treasury: ["자원", "강화"], g_coin_flip_fortune: ["자원", "강화"], m_celestial_grand_circle: ["광역", "공격"], m_mana_star_shard: ["공격", "자원"], l_candle_vow: ["회복", "강화"], d_eternal_night_requiem: ["광역", "약화", "공격"], n_spring_awakening: ["회복", "강화"], n_firefly_grove_prayer: ["회복"]
  };
  C.forEach(c => { if (c.type === 'spell') c.spellCats = SPELL_CAT_MAP[c.id] || ['공격']; });

  /* ============ v24: 스펠 분류(spellCat) · 발동 방식(castMode) ============
     분류: 마법 · 저주 · 약화 · 강화 · 하이브리드 · 필드마법·저주 / 발동: 즉시 · 지정 */
  MD.SPELL_TYPES = ['마법', '저주', '약화', '강화', '하이브리드', '필드마법·저주'];
  MD.CAST_MODES = ['즉시', '지정'];
  const SPELL_TYPE_MAP = {
    g_trade: '강화', g_firebomb: '마법', g_oath: '강화',
    m_fireball: '마법', m_frostshield: '강화', m_drain: '약화', m_warp: '약화',
    l_heal: '강화', l_judgment: '마법', l_blessing: '강화', l_purify: '강화', l_revive: '강화',
    d_soulthief: '마법', d_curse: '저주', d_contract: '저주',
    n_poison: '약화', n_call: '강화', n_grace: '강화', n_thorns: '마법',
    g_boomcart: '마법', g_bounty: '강화', m_arcane_tome: '강화', m_meteor: '마법', m_seal: '약화',
    l_sunburst: '마법', d_abyss_gate: '저주', d_hex_doll: '저주', n_bloom: '강화',
    s_armageddon: '마법', s_frenzy: '필드마법·저주', s_chain_lightning: '마법', s_demon_blade: '하이브리드',
    s_dormammu: '필드마법·저주', s_three_heroes: '강화',
    /* v55 5속성 장착형 장비 5종 발동 방식 */
    s_holy_sword: '하이브리드', s_arc_grimoire: '하이브리드', s_dragon_armor: '하이브리드', s_worldtree_shield: '하이브리드', s_obsidian_scythe: '하이브리드',
    /* v37 시너지 확장팩 신규 주문 10종 발동 방식 */
    g_muster: '강화', g_gold_invest: '강화',
    m_mana_surge: '마법', m_spell_echo: '마법',
    l_light_reflect: '하이브리드', l_blessed_hymn: '강화',
    d_soul_offering: '저주', d_shadow_burst: '저주',
    n_wild_roar: '강화', n_vine_bind: '약화',
    /* v38 원작 마비노기 듀얼 1차 25장 신규 주문 6종 발동 방식 */
    m_magic_missile: '마법', m_frogify: '약화',
    l_holy_spear: '마법', l_sword_zarka: '강화',
    d_dark_ritual: '저주', d_death_sentence: '저주',
    /* v39 원작 마비노기 듀얼 2차 25장 신규 주문 7종 발동 방식 */
    g_phoenix_feather: '강화', m_illusion_shot: '마법', m_ice_spear: '마법',
    l_aegis: '강화', d_hell_gate: '저주', n_rain_of_life: '강화', n_giantize: '강화',
    /* v40 원작 마비노기 듀얼 3차 25장 신규 주문 6종 발동 방식 */
    g_blood_aurora: '강화', m_thunder: '마법', d_ghost_summon: '저주',
    d_arrow_revenge: '저주', n_earthquake: '마법', n_nature_fury: '강화',
    /* v41 원작 마비노기 듀얼 4차(마지막) 25장 신규 주문 12종 발동 방식 */
    g_slingshot: '마법', g_mana_potion: '강화', g_dragon_bombing: '마법', g_dragon_rider_bombing: '마법',
    m_firebolt: '마법', m_firewall: '마법',
    l_holy_missile: '마법', l_tax: '강화', l_barricade: '강화',
    d_death_cloud: '저주', n_logtrap: '약화', n_hunt: '마법',
    /* v42 태초~일반 25장 신규 주문 8종 발동 방식 */
    g_drill_missile: '마법', g_ambush: '마법', m_aurora_prism: '마법',
    l_conviction: '강화', l_snipe_order: '강화', l_ballad: '강화',
    d_soul_escape: '저주', d_mind_storm: '저주',
    /* v43 태초~일반 25장 신규 주문 8종 발동 방식 */
    g_mana_burn: '저주', g_health_potion: '강화', m_lightning: '마법',
    l_judgment_day: '마법', d_petrify: '저주', d_curse_bullet: '저주',
    d_despair: '저주', n_evolution_wave: '강화',
    /* v44 100장 신규 주문 33종 발동 방식 */
    g_titan_kick: '마법', g_eternal_fire: '마법', g_betrayal: '약화', g_summoner_trade: '마법', g_volcano_shot: '마법', m_mana_shield: '강화', m_time_reversal: '마법', m_soul_drain: '저주', m_icebolt: '마법', m_body_synthesis: '강화', m_summon_copy: '마법', m_freeze_ray: '마법', l_backdoor: '강화', l_healing: '강화', l_prayer_salvation: '강화', l_titan_punch: '마법', l_wind_sword: '마법', l_snipe_command: '강화', d_tintarka_dagger: '저주', d_reaper_summon: '저주', d_blood_armor: '강화', d_petrify_summon: '저주', d_wraith_summon: '저주', n_life_wave: '마법', n_claw_break: '약화', n_share_meal: '강화', n_claw_sharpen: '강화', n_poison_spear: '마법', n_winter_sleep: '강화', n_capture: '약화', n_earth_split: '마법', n_command_hunt: '강화', n_lure: '약화',
    /* v62 일일 50장 신규 주문 12종 발동 방식 */
    g_dragon_era: '마법', g_flame_throw: '마법', g_irresistible_invest: '강화', g_proxy_summon: '마법', m_haruka_shuriken: '마법', m_polymorph: '약화', l_disable: '마법', l_regret: '강화', d_death_ray: '저주', d_reaper_ritual: '저주', d_void_arrow: '저주', n_giant_potion: '강화',
    /* v65 시간·장수 종족 & 원소 상성 주문 4종 발동 방식 */
    m_time_warp: '마법', m_tidal_wave: '마법', n_great_earthquake: '마법', g_fire_storm: '마법',
    /* v72 일일 50장 신규 주문 18종 발동 방식 */
    g_goblin_intercept: '마법', g_lie_detector: '마법', g_provoke: '약화', m_body_split: '강화', m_resummon: '강화', m_spell_copy: '마법', m_summon_counter: '약화', m_zeks_note: '마법', l_avatar_summon: '강화', l_plate_mail: '강화', l_sharpa_shieldsword: '강화', d_memory_loss: '저주', d_mirror_naier: '저주', d_revenge_ghosts: '저주', d_succubus_kiss: '저주', n_big_feast: '강화', n_evolution_cocoon: '강화', n_fog: '약화',
    /* v80 일일 50장 신규 주문 16종 발동 방식 */
    g_cliff_push: '마법', l_night_raid: '마법', l_elia_feather: '강화', l_raid: '마법', d_strip: '저주', n_herbivore_hunt: '마법', g_dragon_bombing_west: '마법', g_full_heal_potion: '강화', m_flame_barrage: '마법', m_mana_bubble: '강화', l_ultimate_holy_spear: '마법', l_sabotage: '마법', l_bounty: '마법', d_hell_hole: '저주', d_dark_armor: '강화', n_degeneration: '약화',
    /* v82 G3·G4 확장팩 신규 주문 3종 발동 방식 */
    g_storm_sea_edict: '마법', l_holy_ward_prayer: '강화', d_abyss_mist_spell: '저주',
    /* v83 일일 50장 신규 주문 14종 발동 방식 */
    g_survival_of_fittest: '마법', g_open_golden_chest: '마법', g_infighting: '마법', g_sell_off: '마법', g_coin_toss: '마법', m_tsunami: '마법', m_summon_cancel: '마법', m_doppelganger_trauma: '마법', l_book_of_knowledge: '강화', d_plague: '저주', d_mana_leak: '저주', d_dark_blade: '강화', n_notira_needle: '마법', n_mandrake_harvest: '마법',
    /* v84 일일 50장 신규 주문 14종 발동 방식 */
    g_barter: '마법', g_elgor_whisky: '강화', g_magic_bomb_flask: '마법', m_spell_counter: '마법', m_disappear: '마법', l_hidden_trap: '마법', l_true_mirror: '강화', d_corpse_puppet: '저주', d_curse_arrow: '저주', n_summon_circle_erase: '마법', n_beastify_fruit: '강화', n_cocoon_trap: '마법', n_swarm_hunting: '마법', n_pack_threat: '마법',
    /* v85 일일 50장 신규 주문 14종 발동 방식 */
    g_pirate_gamble: '마법', g_gold_rush: '마법', g_colorless_soulstone: '마법', m_storm_summon_circle: '마법', m_ice_lance: '마법', m_frozen_summon: '마법', l_peace_symbol: '마법', l_spell_weaken: '마법', d_inferno: '저주', d_hypnosis: '저주', n_seed_of_life: '마법', n_thorn_vine_lasso: '마법', n_herb_brew: '강화', n_wild_bloom: '마법',
    /* v86 일일 50장 신규 주문 16종 발동 방식 */
    g_dragon_bombardment: '마법', g_fire_execution: '마법', g_poison_gas_trap: '저주', g_summon_jammer_bomb: '마법', g_guided_missile: '마법', l_summon_weaken: '약화', l_endurance_trap: '강화', l_effort_talent: '강화', d_mirror_battle: '저주', d_demon_hands: '저주', m_starlight_volley: '마법', m_arcane_surge: '마법', m_mana_overflow: '마법', n_sunbeam_blessing: '강화', n_quaking_roots: '마법', n_wolf_howl: '마법',
    /* v87 일일 50장 신규 주문 17종 발동 방식 */
    g_summon_commission: '강화', g_mushroom_frenzy: '강화', g_mushroom_cultivation: '강화', g_lucky_vessel: '강화', g_bomb_throw: '마법', g_wildfire: '마법', g_summon_throw: '마법', g_boomerang: '마법', g_domingo_support: '마법', g_paralyze_bullet: '약화', l_beast_calm: '강화', l_great_harvest: '강화', l_mass_move: '강화', l_bandwagon: '마법', d_summon_swap: '저주', d_nymph_temptation: '약화', d_to_grave: '저주',
    /* v88 일일 50장 신규 주문 16종 발동 방식 */
    g_cheek_slap: '마법', g_anesthesia_bomb: '약화', g_mushroom_burst: '마법', g_goblin_megaphone: '강화', g_mercenary_contract: '강화', d_grave_press: '저주', d_memory_erase_ray: '약화', d_undying_totem: '저주', d_ancient_curse: '저주', d_death_revenge: '저주', d_unlucky_number: '저주', d_death_wave: '마법', d_aging: '저주', l_blessing_ritual: '강화', m_mana_convergence: '마법', n_grove_revival: '강화',
    /* v103 일일 50장 신규 주문 19종 발동 방식 */
    g_golden_baptism: '강화', g_caravan_support: '강화', g_gold_contract_renewal: '강화', m_mana_eruption: '마법', m_crystal_resonance: '마법', m_rune_engraving: '강화', l_holy_war_prayer: '강화', l_pillar_of_light: '마법', l_blessing_shield: '강화', l_purifying_light: '마법', d_grave_seal: '저주', d_condensed_bomb: '마법', d_heavy_sacrifice: '저주', d_wraith_rotation: '저주', d_sell_soul: '강화', d_number_of_death: '저주', d_sleepwalking: '약화', n_forest_tempest: '마법', n_grove_ward: '강화',
    /* v112 일일 50장 신규 주문 20종 발동 방식 */
    g_golden_storm: '마법', g_gold_spear: '마법', g_bounty_trade: '약화', m_meteor_shower: '마법', m_mana_backflow: '마법', m_mana_conversion: '강화', m_time_acceleration: '강화', l_dawn_mass: '마법', l_judgment_ray: '마법', l_blessing_bell: '강화', l_pilgrim_prayer: '강화', d_undead_tide: '마법', d_rot_touch: '저주', d_whisper_fear: '약화', d_soul_reap: '마법', d_bone_call: '저주', n_spring_rain: '강화', n_thorn_lasso: '마법', n_wild_berry: '강화', n_bee_swarm: '마법',
    /* v113 최종 22장 신규 주문 8종 발동 방식 */
    g_midas_treasury: '강화', g_coin_flip_fortune: '강화', m_celestial_grand_circle: '마법', m_mana_star_shard: '마법', l_candle_vow: '강화', d_eternal_night_requiem: '저주', n_spring_awakening: '강화', n_firefly_grove_prayer: '강화'
  };
  C.forEach(c => {
    if (c.type !== 'spell') return;
    c.spellCat = c.spellCat || SPELL_TYPE_MAP[c.id] || '마법';
    if (!c.castMode) c.castMode = (c.lv[0].target && c.lv[0].target !== 'none') ? '지정' : '즉시';
    if (MD.CAST_MODES.indexOf(c.castMode) < 0) c.castMode = '지정';
    if (MD.SPELL_TYPES.indexOf(c.spellCat) < 0) c.spellCat = '마법';
  });

  // ============ 카드 가치 (거래 기준가) ============
  MD.CARD_VALUE = { common: 60, rare: 150, epic: 400, legend: 1200, hero: 3000, primordial: 30000, boss: 30000, mythic: 5000 };
  MD.cardValue = function (id) { const c = MD.CARD[id]; return c ? (MD.CARD_VALUE[c.rarity] || 60) : 0; };

  // ============ 일일 미션 템플릿 ============
  MD.MISSION_POOL = [
    { id: 'win_attr', tpl: 'attrWin', title: a => MD.ATTRS[a].name + ' 속성 덱으로 1승', goal: 1, reward: { gold: 120, gems: 8 }, icon: '🏆' },
    { id: 'spell_cast', title: '주문 카드 5회 사용', goal: 5, reward: { gold: 80, gems: 5 }, icon: '✨', ev: 'spell' },
    { id: 'levelup', title: '영웅 레벨업 4회 달성', goal: 4, reward: { gold: 90, gems: 6 }, icon: '⬆️', ev: 'levelup' },
    { id: 'summon', title: '크리처 10마리 소환', goal: 10, reward: { gold: 80, gems: 5 }, icon: '🐺', ev: 'summon' },
    { id: 'win_any', title: '아무 대전이나 1승', goal: 1, reward: { gold: 100, gems: 6 }, icon: '⚔️', ev: 'win' },
    { id: 'win_quick', title: '빠른 대전에서 1승', goal: 1, reward: { gold: 120, gems: 8 }, icon: '⚡', ev: 'win_quick' },
    { id: 'win_story', title: '스토리 스테이지 1회 클리어', goal: 1, reward: { gold: 140, gems: 10 }, icon: '📖', ev: 'win_story' },
    { id: 'pack_open', title: '부스터 팩 1회 개봉', goal: 1, reward: { gold: 60, gems: 5 }, icon: '📦', ev: 'pack' },
    { id: 'recall', title: '묘지 재생 2회 사용', goal: 2, reward: { gold: 80, gems: 5 }, icon: '🪦', ev: 'recall' },
    { id: 'discard', title: '카드 버리기 3회', goal: 3, reward: { gold: 70, gems: 4 }, icon: '🃏', ev: 'discard' }
  ];
  MD.missionsForDate = function (dateStr) {
    // deterministic pick of 4 missions from the pool by date
    let h = 0;
    for (let i = 0; i < dateStr.length; i++) h = (h * 31 + dateStr.charCodeAt(i)) | 0;
    const rnd = () => { h = (h * 1103515245 + 12345) & 0x7fffffff; return h / 0x7fffffff; };
    const pool = MD.MISSION_POOL.map(m => Object.assign({}, m));
    const out = [];
    { const wi = pool.findIndex(m => m.id === 'win_any'); out.push(pool.splice(wi >= 0 ? wi : 0, 1)[0]); } // always include win_any
    const fixAttr = (m) => {
      if (m.tpl === 'attrWin') {
        const a = MD.ATTR_ORDER[Math.floor(rnd() * 5)];
        m.attr = a; m.id = 'win_attr_' + a; m.title = MD.ATTRS[a].name + ' 속성 덱으로 1승';
      }
      return m;
    };
    out.push(fixAttr(pool.splice(Math.floor(rnd() * pool.length), 1)[0]));
    for (let i = 0; i < 2; i++) out.push(fixAttr(pool.splice(Math.floor(rnd() * pool.length), 1)[0]));
    return out.slice(0, 4).map(m => ({ id: m.id, title: m.title, goal: m.goal, reward: m.reward, icon: m.icon, ev: m.ev || (m.tpl === 'attrWin' ? 'win_attr' : m.id), attr: m.attr || null }));
  };

  // ============ 거래 기준가 ============
  MD.TRADE_RULES = { minPrice: 10, maxPrice: 99999, taxPct: 5 };

  /* ============ v58 ⚗️ 공방 전용(forgeOnly) 신규 카드 10장 — 합성 전용 5 + 진화 전용 5 ============
     · 보석 뽑기·부스터·상점·조합소·아레나 드래프트·거래소·AI 덱·전투 중 융합/각성 등장 0%
     · 오직 공방 영구 합성(Core.fusePermanent · 200G · 성공 35%) / 영구 진화(Core.evolvePermanent · 600G · 성공 35%)로만 획득
     · forgeOnly: true · forgeKind: 'fuse' | 'evolve' — 신규 엔진 op 0개(기존 엔진 훅·키워드·토큰만 사용) */
  C.push({
    id: 'g_sunking_arthur', name: '황금 성왕 아르투르', attr: 'G', type: 'creature', rarity: 'hero',
    forgeOnly: true, forgeKind: 'fuse',
    lore: '천 명의 황금 기사와 황금 사자의 문장을 한 몸에 모은 성왕. 그가 검을 높이 들면 황금빛 군단이 다시 일어선다.',
    lv: [
      { cost: 4, atk: 5, def: 2, hp: 6, kw: ['guard', 'pierce'], entry: [{ op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 4 }, { op: 'addRes', attr: 'G', v: 1 }], text: '수호, 관통. 등장: 내 크리처 모두 +1/+1, 내 영웅 4 회복, 골드 +1.' },
      { cost: 5, atk: 8, def: 3, hp: 9, kw: ['guard', 'pierce'], entry: [{ op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 6 }, { op: 'addRes', attr: 'G', v: 1 }, { op: 'summonToken', token: 'tok_guard2', count: 1 }], text: '수호, 관통. 등장: 내 크리처 모두 +2/+2, 내 영웅 6 회복, 골드 +1, 2/2 경비병 소환.' },
      { cost: 6, atk: 10, def: 4, hp: 12, kw: ['guard', 'pierce', 'vamp', 'reborn:5'], entry: [{ op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 8 }, { op: 'addRes', attr: 'G', v: 2 }, { op: 'summonToken', token: 'tok_guard3', count: 2 }], turnRes: { attr: 'G', v: 1 }, text: '수호, 관통, 흡혈, 부활 5. 매 내 턴 시작 시 골드 +1. 등장: 내 크리처 모두 +2/+2, 내 영웅 8 회복, 골드 +2, 3/3 황금 경비병 2명 소환.' }
    ]
  });
  C.push({
    id: 'm_froststorm_titan', name: '빙폭풍의 거신왕', attr: 'M', type: 'creature', rarity: 'hero',
    forgeOnly: true, forgeKind: 'fuse',
    lore: '폭풍의 탑주가 부린 번개가 빙하의 거인을 깨웠다. 숨을 내쉴 때마다 눈보라가 일고, 손짓 한 번에 얼음 별이 쏟아진다.',
    lv: [
      { cost: 5, atk: 5, def: 2, hp: 7, kw: ['mres:3'], entry: [{ op: 'dmgAllEnemy', v: 2 }, { op: 'addRes', attr: 'M', v: 1 }], turnRandomEnemy: 2, text: '마법 내성 3. 등장: 모든 적 크리처에게 2 피해, 마나 +1. 매 내 턴 시작 시 무작위 적 크리처 1명에게 2 피해.' },
      { cost: 6, atk: 8, def: 3, hp: 10, kw: ['mres:4'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'addRes', attr: 'M', v: 2 }, { op: 'recallRandom', n: 1 }], turnRandomEnemy: 3, spellTrigger: { res: 1, dmgRandom: 1 }, text: '마법 내성 4. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 1 피해. 등장: 모든 적 크리처에게 3 피해, 마나 +2, 내 묘지에서 무작위 카드 1장을 손패로. 매 내 턴 시작 시 무작위 적 크리처 1명에게 3 피해.' },
      { cost: 7, atk: 11, def: 4, hp: 13, kw: ['mres:5', 'pierce'], entry: [{ op: 'dmgAllEnemy', v: 4 }, { op: 'addRes', attr: 'M', v: 2 }, { op: 'recallRandom', n: 1 }, { op: 'dmgEnemyHero', v: 2 }], turnRandomEnemy: 4, spellTrigger: { res: 1, dmgRandom: 2 }, text: '마법 내성 5, 관통. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 2 피해. 등장: 모든 적 크리처에게 4 피해, 마나 +2, 내 묘지에서 무작위 카드 1장을 손패로, 상대 영웅에게 2 피해. 매 내 턴 시작 시 무작위 적 크리처 1명에게 4 피해.' }
    ]
  });
  C.push({
    id: 'l_judgment_savior', name: '심판과 구원의 대천사', attr: 'L', type: 'creature', rarity: 'hero',
    forgeOnly: true, forgeKind: 'fuse',
    lore: '심판의 불꽃과 구원의 하얀 날개가 하나로 겹쳐졌다. 죄를 벼린 검으로 베고, 쓰러진 이는 다시 일으킨다.',
    lv: [
      { cost: 3, atk: 4, def: 2, hp: 6, kw: ['guard', 'mres:2'], entry: [{ op: 'dmgRandomEnemy', v: 2, n: 1 }, { op: 'healAllAllyCreatures', v: 2 }, { op: 'healHero', v: 4 }], text: '수호, 마법 내성 2. 등장: 무작위 적 크리처 1명에게 2 피해, 내 크리처 모두 2 회복, 내 영웅 4 회복.' },
      { cost: 5, atk: 6, def: 3, hp: 9, kw: ['guard', 'mres:3', 'reborn:4'], entry: [{ op: 'dmgAllEnemy', v: 2 }, { op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 6 }], death: [{ op: 'reviveFromCemetery', n: 1, hpPct: 50 }], text: '수호, 마법 내성 3, 부활 4. 등장: 모든 적 크리처에게 2 피해, 내 크리처 모두 +1/+1, 내 영웅 6 회복. 유언: 내 묘지의 크리처 1장을 50% 체력으로 부활.' },
      { cost: 6, atk: 9, def: 4, hp: 12, kw: ['guard', 'mres:4', 'reborn:6', 'pierce'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'healAllAllyCreatures', v: 3 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 8 }], death: [{ op: 'reviveFromCemetery', n: 1, hpPct: 80 }], text: '수호, 마법 내성 4, 부활 6, 관통. 등장: 모든 적 크리처에게 3 피해, 내 크리처 모두 3 회복 및 +2/+2, 내 영웅 8 회복. 유언: 내 묘지의 크리처 1장을 80% 체력으로 부활.' }
    ]
  });
  C.push({
    id: 'd_abyss_soulking', name: '심연의 사신왕', attr: 'D', type: 'creature', rarity: 'hero',
    forgeOnly: true, forgeKind: 'fuse',
    lore: '파르카의 제왕이 사신의 낫을 손에 쥐었다. 그가 이름을 부르면 가장 강한 영혼부터 조용히 명부에 오른다.',
    lv: [
      { cost: 4, atk: 6, def: 1, hp: 6, kw: ['vamp'], entry: [{ op: 'destroyWeakRandomEnemy', maxAtk: 3 }, { op: 'dmgEnemyHero', v: 2 }], text: '흡혈. 등장: 공격력 3 이하의 무작위 적 크리처 1명 파괴, 상대 영웅에게 2 피해.' },
      { cost: 5, atk: 8, def: 2, hp: 8, kw: ['vamp', 'pierce'], entry: [{ op: 'destroyWeakRandomEnemy', maxAtk: 5 }, { op: 'dmgEnemyHero', v: 3 }, { op: 'drainEnemyRes', v: 1 }], text: '흡혈, 관통. 등장: 공격력 5 이하의 무작위 적 크리처 1명 파괴, 상대 영웅에게 3 피해, 상대의 가장 많은 자원 -1.' },
      { cost: 6, atk: 11, def: 2, hp: 11, kw: ['vamp', 'pierce', 'reborn:5'], entry: [{ op: 'destroyStrongestEnemy' }, { op: 'dmgEnemyHero', v: 4 }, { op: 'drainEnemyRes', v: 2 }], death: [{ op: 'dmgAllEnemy', v: 2 }], text: '흡혈, 관통, 부활 5. 등장: 가장 강한 적 크리처 1명 파괴, 상대 영웅에게 4 피해, 상대의 가장 많은 자원 -2. 유언: 모든 적 크리처에게 2 피해.' }
    ]
  });
  C.push({
    id: 'n_life_aurora', name: '생명의 오로라룡', attr: 'N', type: 'creature', rarity: 'hero',
    forgeOnly: true, forgeKind: 'fuse',
    lore: '세계수의 뿌리와 오로라의 비늘이 하나로 이어졌다. 하늘을 가로지르는 생명빛이 쓰러진 숲을 다시 피워 낸다.',
    lv: [
      { cost: 4, atk: 5, def: 1, hp: 7, kw: ['guard', 'regen:2'], entry: [{ op: 'healAllAllyCreatures', v: 3 }, { op: 'healHero', v: 3 }], text: '수호, 재생 2. 등장: 내 크리처 모두 3 회복, 내 영웅 3 회복.' },
      { cost: 5, atk: 7, def: 2, hp: 10, kw: ['guard', 'mres:2', 'regen:3'], entry: [{ op: 'healAllAllyCreatures', v: 4 }, { op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 5 }, { op: 'summonToken', token: 'tok_youngtrent', count: 1 }], text: '수호, 마법 내성 2, 재생 3. 등장: 내 크리처 모두 4 회복 및 +1/+1, 내 영웅 5 회복, 3/3 젊은 트렌트 소환.' },
      { cost: 6, atk: 9, def: 2, hp: 13, kw: ['guard', 'mres:3', 'regen:4', 'pierce'], entry: [{ op: 'healAllAllyCreatures', v: 5 }, { op: 'cleanseAllAlly' }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 8 }, { op: 'summonToken', token: 'tok_youngtrent', count: 2 }], text: '수호, 마법 내성 3, 재생 4, 관통. 등장: 내 모든 크리처 5 회복 및 독 정화(독 면역), 내 크리처 모두 +2/+2, 내 영웅 8 회복, 3/3 젊은 트렌트 2마리 소환.' }
    ]
  });
  C.push({
    id: 'g_emperor_kadan', name: '황금 제왕 카단', attr: 'G', type: 'creature', rarity: 'primordial',
    forgeOnly: true, forgeKind: 'evolve',
    lore: '용병의 깃발을 제국의 왕기로 바꾼 사나이. 황금 사자 문장이 새겨진 왕좌에서, 그는 천 명이 아니라 만 명의 기사를 부른다.',
    lv: [
      { cost: 5, atk: 7, def: 2, hp: 8, kw: ['guard', 'pierce'], entry: [{ op: 'addRes', attr: 'G', v: 2 }, { op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'summonToken', token: 'tok_gear2', count: 1 }], turnRes: { attr: 'G', v: 1 }, text: '수호, 관통. 매 내 턴 시작 시 골드 +1. 등장: 골드 +2, 내 크리처 모두 +1/+1, 3/3 기계 병사 소환.' },
      { cost: 6, atk: 10, def: 3, hp: 11, kw: ['guard', 'pierce'], entry: [{ op: 'addRes', attr: 'G', v: 2 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 5 }, { op: 'summonToken', token: 'tok_gear2', count: 2 }], turnRes: { attr: 'G', v: 1 }, text: '수호, 관통. 매 내 턴 시작 시 골드 +1. 등장: 골드 +2, 내 크리처 모두 +2/+2, 내 영웅 5 회복, 3/3 기계 병사 2명 소환.' },
      { cost: 7, atk: 13, def: 4, hp: 14, kw: ['guard', 'pierce', 'reborn:6'], entry: [{ op: 'addRes', attr: 'G', v: 2 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 8 }, { op: 'summonToken', token: 'tok_gear3', count: 2 }], death: [{ op: 'addRes', attr: 'G', v: 1 }], turnRes: { attr: 'G', v: 1 }, text: '수호, 관통, 부활 6. 매 내 턴 시작 시 골드 +1. 등장: 골드 +2, 내 크리처 모두 +2/+2, 내 영웅 8 회복, 4/4 강철 골렘 2명 소환. 유언: 골드 +1.' }
    ]
  });
  C.push({
    id: 'm_prime_archmage', name: '차원의 태초마도사', attr: 'M', type: 'creature', rarity: 'primordial',
    forgeOnly: true, forgeKind: 'evolve',
    lore: '수천 개의 차원문이 하나의 별자리로 수렴한다. 그는 이제 문을 여는 자가 아니라, 별들의 이름을 붙여 주는 자다.',
    lv: [
      { cost: 5, atk: 6, def: 2, hp: 8, kw: ['mres:3'], entry: [{ op: 'addRes', attr: 'M', v: 2 }, { op: 'dmgAllEnemy', v: 2 }, { op: 'recallRandom', n: 1 }], spellTrigger: { res: 1, dmgRandom: 1 }, text: '마법 내성 3. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 1 피해. 등장: 마나 +2, 모든 적 크리처에게 2 피해, 내 묘지에서 카드 1장을 손패로.' },
      { cost: 6, atk: 9, def: 3, hp: 11, kw: ['mres:4'], entry: [{ op: 'addRes', attr: 'M', v: 2 }, { op: 'dmgAllEnemy', v: 3 }, { op: 'recallRandom', n: 2 }, { op: 'dmgEnemyHero', v: 2 }], spellTrigger: { res: 1, dmgRandom: 2 }, text: '마법 내성 4. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 2 피해. 등장: 마나 +2, 모든 적 크리처에게 3 피해, 내 묘지에서 카드 2장을 손패로, 상대 영웅에게 2 피해.' },
      { cost: 7, atk: 12, def: 4, hp: 14, kw: ['mres:5', 'pierce'], entry: [{ op: 'addRes', attr: 'M', v: 2 }, { op: 'dmgAllEnemy', v: 4 }, { op: 'recallRandom', n: 2 }, { op: 'dmgEnemyHero', v: 3 }], spellTrigger: { res: 1, dmgRandom: 2 }, spellReflect: 2, text: '마법 내성 5, 관통. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 2 피해. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 2 피해. 등장: 마나 +2, 모든 적 크리처에게 4 피해, 내 묘지에서 카드 2장을 손패로, 상대 영웅에게 3 피해.' }
    ]
  });
  C.push({
    id: 'l_holyking', name: '성전의 성왕', attr: 'L', type: 'creature', rarity: 'primordial',
    forgeOnly: true, forgeKind: 'evolve',
    lore: '성전의 깃발을 든 지 20년, 그는 마침내 왕관을 받았다. 왕관의 빛은 방패가 되고, 그 뒤에 선 모든 이에게 수호의 맹세를 나눠 준다.',
    lv: [
      { cost: 5, atk: 6, def: 3, hp: 9, kw: ['guard', 'mres:3', 'reborn:5'], entry: [{ op: 'healAllAllyCreatures', v: 2 }, { op: 'buffAllAlly', atk: 1, hp: 1 }, { op: 'healHero', v: 5 }], text: '수호, 마법 내성 3, 부활 5. 등장: 내 크리처 모두 2 회복 및 +1/+1, 내 영웅 5 회복.' },
      { cost: 6, atk: 9, def: 4, hp: 12, kw: ['guard', 'mres:4', 'reborn:6'], entry: [{ op: 'dmgAllEnemy', v: 2 }, { op: 'healAllAllyCreatures', v: 3 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 8 }], turnHealHero: 2, text: '수호, 마법 내성 4, 부활 6. 매 내 턴 시작 시 내 영웅 2 회복. 등장: 모든 적 크리처에게 2 피해, 내 크리처 모두 3 회복 및 +2/+2, 내 영웅 8 회복.' },
      { cost: 7, atk: 12, def: 4, hp: 15, kw: ['guard', 'mres:4', 'reborn:8', 'pierce'], entry: [{ op: 'dmgAllEnemy', v: 3 }, { op: 'healAllAllyCreatures', v: 4 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'healHero', v: 10 }, { op: 'grantKeywordAllAlly', kw: 'guard' }], turnHealHero: 3, text: '수호, 마법 내성 4, 부활 8, 관통. 매 내 턴 시작 시 내 영웅 3 회복. 등장: 모든 적 크리처에게 3 피해, 내 크리처 모두 4 회복 및 +2/+2, 내 영웅 10 회복 및 수호 부여.' }
    ]
  });
  C.push({
    id: 'd_abyss_overlord', name: '심연의 대군주', attr: 'D', type: 'creature', rarity: 'primordial',
    forgeOnly: true, forgeKind: 'evolve',
    lore: '심연의 문이 그를 왕이 아니라 군주로 불러냈다. 그가 쓰러질 때마다 어둠의 군단이 명부에서 다시 걸어 나온다.',
    lv: [
      { cost: 5, atk: 7, def: 2, hp: 8, kw: ['vamp'], entry: [{ op: 'recallAttr', attr: 'D', n: 2 }, { op: 'dmgRandomEnemy', v: 2, n: 1 }], death: [{ op: 'recallAttr', attr: 'D', n: 2 }, { op: 'dmgEnemyHero', v: 2 }], text: '흡혈. 등장: 내 묘지에서 어둠 카드 2장을 손패로, 무작위 적 크리처 1명에게 2 피해. 유언: 내 묘지에서 어둠 카드 2장을 손패로, 상대 영웅에게 2 피해.' },
      { cost: 6, atk: 10, def: 3, hp: 11, kw: ['vamp', 'pierce'], entry: [{ op: 'recallAttr', attr: 'D', n: 3 }, { op: 'dmgAllEnemy', v: 2 }, { op: 'dmgEnemyHero', v: 2 }], death: [{ op: 'recallAttr', attr: 'D', n: 3 }, { op: 'dmgEnemyHero', v: 4 }], text: '흡혈, 관통. 등장: 내 묘지에서 어둠 카드 3장을 손패로, 모든 적 크리처에게 2 피해, 상대 영웅에게 2 피해. 유언: 내 묘지에서 어둠 카드 3장을 손패로, 상대 영웅에게 4 피해.' },
      { cost: 7, atk: 13, def: 4, hp: 14, kw: ['vamp', 'pierce', 'reborn:5'], entry: [{ op: 'recallAttr', attr: 'D', n: 3 }, { op: 'dmgAllEnemy', v: 3 }, { op: 'dmgEnemyHero', v: 3 }, { op: 'summonToken', token: 'tok_skeleton2', count: 1 }], death: [{ op: 'recallAttr', attr: 'D', n: 3 }, { op: 'dmgEnemyHero', v: 5 }], text: '흡혈, 관통, 부활 5. 등장: 내 묘지에서 어둠 카드 3장을 손패로, 모든 적 크리처에게 3 피해, 상대 영웅에게 3 피해, 2/2 해골 소환. 유언: 내 묘지에서 어둠 카드 3장을 손패로, 상대 영웅에게 5 피해.' }
    ]
  });
  C.push({
    id: 'n_prime_avatar', name: '에린의 태초화신', attr: 'N', type: 'creature', rarity: 'primordial',
    forgeOnly: true, forgeKind: 'evolve',
    lore: '숲의 의지가 에린 그 자체의 형상을 얻었다. 그가 포효하면 늑대 무리가 그림자에서 달려 나오고, 숲은 스스로를 다시 심는다.',
    lv: [
      { cost: 5, atk: 6, def: 2, hp: 9, kw: ['regen:3'], entry: [{ op: 'summonToken', token: 'tok_wolf4', count: 1 }, { op: 'poisonAllEnemy', v: 2 }, { op: 'dmgRandomEnemy', v: 2, n: 1 }], text: '재생 3. 등장: 4/4 야성 늑대 소환, 모든 적 크리처에게 독 2, 무작위 적 크리처 1명에게 2 피해.' },
      { cost: 6, atk: 9, def: 3, hp: 12, kw: ['guard', 'regen:4'], entry: [{ op: 'summonToken', token: 'tok_wolf4', count: 1 }, { op: 'summonToken', token: 'tok_wolf3', count: 1 }, { op: 'poisonAllEnemy', v: 2 }, { op: 'dmgRandomEnemy', v: 3, n: 1 }, { op: 'buffAllAlly', atk: 1, hp: 1 }], text: '수호, 재생 4. 등장: 4/4 야성 늑대와 3/3 늑대 소환, 모든 적 크리처에게 독 2, 무작위 적 크리처 1명에게 3 피해, 내 크리처 모두 +1/+1.' },
      { cost: 7, atk: 12, def: 4, hp: 15, kw: ['guard', 'regen:5', 'pierce'], entry: [{ op: 'summonToken', token: 'tok_wolf4', count: 2 }, { op: 'poisonAllEnemy', v: 3 }, { op: 'dmgAllEnemy', v: 2 }, { op: 'buffAllAlly', atk: 2, hp: 2 }, { op: 'addRes', attr: 'N', v: 1 }], death: [{ op: 'summonToken', token: 'tok_wolf4', count: 1 }], text: '수호, 재생 5, 관통. 등장: 4/4 야성 늑대 2마리 소환, 모든 적 크리처에게 독 3과 2 피해, 내 크리처 모두 +2/+2, 자연 +1. 유언: 4/4 야성 늑대 소환.' }
    ]
  });

  /* ============ v65: 시간·장수 종족 & 원소 상성 팩 — 신규 6장 ============ */
  C.push({"id": "n_baby_dragon", "name": "어린용", "attr": "N", "type": "creature", "rarity": "epic", "pack": "V65", "timeWarpTo": "tok_millennium_dragon", "lore": "천 년의 모래시계를 품에 안고 태어난 아기 용. 아직 날개도 앙증맞지만, 세월의 파동을 맞으면 천 년을 산 용으로 눈을 뜬다.", "lv": [{"cost": 2, "atk": 2, "def": 0, "hp": 4, "kw": ["regen:1"], "text": "재생 1. 시간의 가호 — 「시간 돌리기」를 받으면 「천년용」(8/9)으로 변신한다."}, {"cost": 3, "atk": 3, "def": 0, "hp": 6, "kw": ["regen:1", "mres:1"], "text": "재생 1, 마법 내성 1. 시간의 가호 — 「시간 돌리기」를 받으면 「천년용」(10/12)으로 변신한다."}, {"cost": 4, "atk": 4, "def": 0, "hp": 8, "kw": ["regen:2", "mres:1"], "text": "재생 2, 마법 내성 1. 시간의 가호 — 「시간 돌리기」를 받으면 「천년용」(12/15)으로 변신한다."}]});
  C.push({"id": "m_time_warp", "name": "시간 돌리기", "attr": "M", "type": "spell", "rarity": "legend", "pack": "V65", "spellCats": ["광역", "제거", "강화"], "spellCat": "마법", "castMode": "즉시", "lore": "천 년의 모래가 한순간에 쏟아진다. 어린 비늘은 커지고, 오래된 피는 더 강해지며, 필멸의 몸은 재가 되어 흩어진다.", "lv": [{"cost": 4, "target": "none", "eff": [{"op": "timeWarp", "atk": 2, "hp": 2}], "text": "전장의 모든 크리처에 세월이 흐른다. 「어린용」은 「천년용」(8/9)으로 변신, 장수 종족(언데드·뱀파이어·엘프·드래곤)은 +2/+2, 그 외 크리처는 노화로 파괴. 내 진영에 「시간의 수호자」가 있으면 내 크리처는 노화 면역."}, {"cost": 5, "target": "none", "eff": [{"op": "timeWarp", "atk": 3, "hp": 3}], "text": "전장의 모든 크리처에 세월이 흐른다. 「어린용」은 「천년용」(10/12)으로 변신, 장수 종족(언데드·뱀파이어·엘프·드래곤)은 +3/+3, 그 외 크리처는 노화로 파괴. 내 진영에 「시간의 수호자」가 있으면 내 크리처는 노화 면역."}, {"cost": 6, "target": "none", "eff": [{"op": "timeWarp", "atk": 4, "hp": 4}], "text": "전장의 모든 크리처에 세월이 흐른다. 「어린용」은 「천년용」(12/15)으로 변신, 장수 종족(언데드·뱀파이어·엘프·드래곤)은 +4/+4, 그 외 크리처는 노화로 파괴. 내 진영에 「시간의 수호자」가 있으면 내 크리처는 노화 면역."}]});
  C.push({"id": "m_time_guardian", "name": "시간의 수호자", "attr": "M", "type": "creature", "rarity": "epic", "pack": "V65", "timeAegis": true, "lore": "천 년을 한숨에 접고 다시 펼치는 고룡. 그녀가 날개를 감싸면, 시간의 파동은 아군을 비껴간다.", "lv": [{"cost": 4, "atk": 3, "def": 1, "hp": 8, "kw": ["guard", "mres:1"], "text": "수호, 마법 내성 1. 시간의 가호 — 내 크리처는 「시간 돌리기」의 노화로 파괴되지 않는다. 시간을 초월한 용족 — 「시간 돌리기」를 받으면 +2/+2를 받는다."}, {"cost": 5, "atk": 5, "def": 1, "hp": 11, "kw": ["guard", "mres:2", "regen:1"], "text": "수호, 마법 내성 2, 재생 1. 시간의 가호 — 내 크리처는 「시간 돌리기」의 노화로 파괴되지 않는다. 시간을 초월한 용족 — 「시간 돌리기」를 받으면 +3/+3을 받는다."}, {"cost": 6, "atk": 7, "def": 2, "hp": 14, "kw": ["guard", "mres:2", "regen:2", "pierce"], "text": "수호, 마법 내성 2, 재생 2, 관통. 시간의 가호 — 내 크리처는 「시간 돌리기」의 노화로 파괴되지 않는다. 시간을 초월한 용족 — 「시간 돌리기」를 받으면 +4/+4를 받는다."}]});
  C.push({"id": "m_tidal_wave", "name": "해일", "attr": "M", "type": "spell", "rarity": "epic", "pack": "V65", "elem": "water", "spellCats": ["광역", "공격"], "spellCat": "마법", "castMode": "즉시", "lore": "바다가 성을 넘어 밀려온다. 물결은 물속에 사는 이들을 비껴가고, 땅을 딛고 선 모든 것을 삼킨다.", "lv": [{"cost": 3, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}], "text": "모든 적 크리처에게 3 피해. 수생·물고기류(물속성) 크리처는 이 주문의 피해를 받지 않는다(면역)."}, {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}], "text": "모든 적 크리처에게 4 피해. 수생·물고기류(물속성) 크리처는 이 주문의 피해를 받지 않는다(면역)."}, {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 6}], "text": "모든 적 크리처에게 6 피해. 수생·물고기류(물속성) 크리처는 이 주문의 피해를 받지 않는다(면역)."}]});
  C.push({"id": "n_great_earthquake", "name": "대지진", "attr": "N", "type": "spell", "rarity": "epic", "pack": "V65", "elem": "earth", "spellCats": ["광역", "공격"], "spellCat": "마법", "castMode": "즉시", "lore": "대륙의 뿌리가 흔들린다. 숲과 흙에 뿌리내린 이들은 버텨 내지만, 하늘을 딛지 못한 자들은 무너진다.", "lv": [{"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}], "text": "모든 적 크리처에게 4 피해. 숲·대지 계열(자연·정령·골렘·드워프 등) 크리처는 피해가 50% 경감된다."}, {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 5}], "text": "모든 적 크리처에게 5 피해. 숲·대지 계열(자연·정령·골렘·드워프 등) 크리처는 피해가 50% 경감된다."}, {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 6}], "text": "모든 적 크리처에게 6 피해. 숲·대지 계열(자연·정령·골렘·드워프 등) 크리처는 피해가 50% 경감된다."}]});
  C.push({"id": "g_fire_storm", "name": "화염 폭풍", "attr": "G", "type": "spell", "rarity": "epic", "pack": "V65", "elem": "fire", "spellCats": ["광역", "공격"], "spellCat": "마법", "castMode": "즉시", "lore": "불길이 회오리쳐 전장을 삼킨다. 불 속에서 태어난 자들에게는 따뜻한 바람일 뿐, 나머지에게는 재가 될 뿐이다.", "lv": [{"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}], "text": "모든 적 크리처에게 4 피해. 화염·용 계열 크리처는 피해가 50% 경감된다."}, {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 5}], "text": "모든 적 크리처에게 5 피해. 화염·용 계열 크리처는 피해가 50% 경감된다."}, {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 6}], "text": "모든 적 크리처에게 6 피해. 화염·용 계열 크리처는 피해가 50% 경감된다."}]});
  /* ============ v66: 🎄 2026 크리스마스 이벤트 — 특별 신화 「성탄의 약속」 (458→459장) ============ */
  /* l_christmas_promise: 빛(L) · 크리처 · 신화(hero) · eventOnly 플래그 — 2026 크리스마스 이벤트 로비 배너에서 1장 확정 지급.
     eventOnly → 팩 뽑기 · 카드 조합소 · 아레나 드래프트 · 거래소 · 일일 미션 보상 풀 등 모든 확률 획득 경로에서 등장 0%.
     도감 · 덱 편성 · 전투 · 변종(+1/-1/속성) 조회는 정상 동작.
     v73 밸런스 조정(⚖️ 적당한 이벤트 신화급): 코스트 2/3/4 · 공격 6/8/10 · HP 14/18/22 · 매 턴 아군 전체 체력 +1/+2/+3 (turnHealAllAlly, 내 턴 시작 · 자신 포함) / 사망 시 부활 1 (reborn:1).
     +1 변종 Lv.4는 외삽: 코스트 5 · ATK 12 · HP 26 · 매 턴 아군 전체 체력 +4 · 부활 1. */
  C.push({
    id: 'l_christmas_promise', name: '성탄의 약속', attr: 'L', type: 'creature', rarity: 'hero', eventOnly: true, pack: 'V66',
    lore: '눈 내리는 성탄의 밤, 금빛 트리 아래에서 두 사람이 반지를 나란히 빛낸다. 오늘 하루만큼은 누구도 지지 않는다 — 매 턴 아군 곁에 온기가 번지고, 쓰러져도 약속은 다시 눈뜬다. 행복한 성탄절 되세요!',
    lv: [
      { cost: 2, atk: 6, hp: 14, kw: ['reborn:1'], turnHealAllAlly: 1, text: '매 턴 아군 전체 체력 +1 / 사망 시 부활 1 / 행복한 성탄절 되세요!' },
      { cost: 3, atk: 8, hp: 18, kw: ['reborn:1'], turnHealAllAlly: 2, text: '매 턴 아군 전체 체력 +2 / 사망 시 부활 1 / 행복한 성탄절 되세요!' },
      { cost: 4, atk: 10, hp: 22, kw: ['reborn:1'], turnHealAllAlly: 3, text: '매 턴 아군 전체 체력 +3 / 사망 시 부활 1 / 행복한 성탄절 되세요!' }
    ]
  });
  /* ============ v71: 🏆 아레나 주간 서버 전체 랭킹 — 1~3위 한정 신화 (459→460장) · v76: 이름·일러스트·능력치 교체 「아레나 제왕」 · v104: 레벨별 차등(제왕급 강함) · v105: 1~3위 한정 확대 + 보상 상향 ============ */
  /* l_arena_champion (v76 → v104 → v105): 빛(L) · 크리처 · 신화(hero) · arenaOnly 플래그 — 아레나 주간 서버 전체 랭킹 1~3위 보상으로만 지급(v105).
     arenaOnly → 팩 뽑기 · 카드 조합소 · 렌탈 랜덤덱 · 아레나 드래프트 · 거래소 등 모든 확률 획득 경로에서 등장 0%.
     이미 보유 중이면 보석 +30 대체 지급(orig-arena.js · web-api.js · app.py 공통).
     v76 최초: 코스트 3 · 공격 8/10/12 · 방어 0 · 체력 18/23/28 · 관통 + 부활 1 + 매 내 턴 시작 시 빛 +1 (kw pierce · reborn:1 · turnRes L+1) — 세 레벨 효과가 모두 같았음.
     v104 제왕급 강함 상향(레벨별 차등): 코스트 3 · 공격 8/10/12 · 방어 0/2/3 · 체력 18/23/28.
       Lv.1 관통 · 부활 1 · 매 내 턴 시작 시 빛 +1 (kw pierce · reborn:1 · turnRes L+1)
       Lv.2 관통 · 부활 2 · 매 내 턴 시작 시 빛 +1 · 방어 2 (reborn:2 — 처음 죽을 때 HP 2로 1회 부활, 키워드 설명 기준)
       Lv.3 관통 · 부활 2 · 매 내 턴 시작 시 빛 +2 · 방어 3 (reborn:2 · turnRes L+2)
     +1 변종 Lv.4는 Lv.2→Lv.3 증가폭 외삽(코스트 4 · ATK 14 · DEF 4 · HP 33 · 관통 · 부활 2 · 매 내 턴 시작 시 빛 +3). */
  C.push({
    id: 'l_arena_champion', name: '아레나 제왕', attr: 'L', type: 'creature', rarity: 'hero', arenaOnly: true, pack: 'V71',
    lore: '황금 홀인원 트로피를 들어 올린 아레나의 제왕. 손을 뻗는 것만으로 경기장에 빛이 쏟아지고, 쓰러져도 다시 일어나 마지막까지 왕좌를 지킨다.',
    lv: [
      { cost: 3, atk: 8, def: 0, hp: 18, kw: ['pierce', 'reborn:1'], turnRes: { attr: 'L', v: 1 }, text: '관통, 부활 1. 매 내 턴 시작 시 빛 +1.' },
      { cost: 3, atk: 10, def: 2, hp: 23, kw: ['pierce', 'reborn:2'], turnRes: { attr: 'L', v: 1 }, text: '관통, 부활 2. 매 내 턴 시작 시 빛 +1.' },
      { cost: 3, atk: 12, def: 3, hp: 28, kw: ['pierce', 'reborn:2'], turnRes: { attr: 'L', v: 2 }, text: '관통, 부활 2. 매 내 턴 시작 시 빛 +2.' }
    ]
  });
  /* ============ v77: 🌅 2027 신년 이벤트 — 특별 신화 「새해의 여명」 (513→514장) ============ */
  /* l_newyear_dawn (v77): 빛(L) · 크리처 · 신화(hero) · eventOnly 플래그 — 2027 신년 이벤트 로비 배너에서 1장 확정 지급.
     eventOnly → 팩 뽑기 · 카드 조합소 · 렌탈 랜덤덱 · 아레나 드래프트 · 거래소 · 일일 미션 보상 풀 등 모든 확률 획득 경로에서 등장 0%.
     도감 · 덱 편성 · 전투 · 변종(+1/-1/속성) 조회는 정상 동작.
     능력치(이벤트 신화급): 코스트 3/3/4 · 공격 5/7/9 · 체력 16/21/26 · 수호(guard) · 소환(등장) 시 내 크리처 모두 체력 +3/+4/+5 (entry healAllAllyCreatures) · 매 내 턴 시작 시 빛 +1 (turnRes L+1).
     +1 변종 Lv.4는 외삽: 코스트 5 · ATK 11 · HP 31 · 등장 시 내 크리처 모두 6 회복 · 수호 · 매 내 턴 시작 시 빛 +1. */
  C.push({
    id: 'l_newyear_dawn', name: '새해의 여명', attr: 'L', type: 'creature', rarity: 'hero', eventOnly: true, pack: 'V77',
    lore: '2027년 새해 첫 해가 에린의 하늘 위로 번진다. 새벽빛이 아군 모두를 감싸 안고, 해가 뜰 때마다 빛이 차오른다 — 한 해의 첫 약속처럼 굳건한 수호자가 되어. 새해 복 많이 받으세요!',
    lv: [
      { cost: 3, atk: 5, hp: 16, kw: ['guard'], entry: [{ op: 'healAllAllyCreatures', v: 3 }], turnRes: { attr: 'L', v: 1 }, text: '수호. 등장: 내 크리처 모두 3 회복. 매 내 턴 시작 시 빛 +1.' },
      { cost: 3, atk: 7, hp: 21, kw: ['guard'], entry: [{ op: 'healAllAllyCreatures', v: 4 }], turnRes: { attr: 'L', v: 1 }, text: '수호. 등장: 내 크리처 모두 4 회복. 매 내 턴 시작 시 빛 +1.' },
      { cost: 4, atk: 9, hp: 26, kw: ['guard'], entry: [{ op: 'healAllAllyCreatures', v: 5 }], turnRes: { attr: 'L', v: 1 }, text: '수호. 등장: 내 크리처 모두 5 회복. 매 내 턴 시작 시 빛 +1.' }
    ]
  });
  // ============ 🃏 v72 일일 50장 추가 (460 → 510장 · 2D 마비노기 애니풍) ============
  // v44_remaining_165.json batch 2(115장) 잔여 65장 중 선별 50장 — 속성별 10장 (G10·M10·L10·D10·N10), 크리처 32 + 주문 18
  // 희귀도: 신화 5 · 전설 7 · 영웅급 13 · 희귀 13 · 일반 12 · 선별 id 목록은 work/v72_batch50_ids.json
  // 신규 엔진 훅·토큰 없음 — 기존 op 24종 + 기존 패시브 훅(atkPerGrave·healBuff·ignoreDef·poisonStrike·poisonThorns·spellReflect·turnAoeEnemy·turnAtkGrow·turnDefGrow·turnHpGrow·turnRes) + 기존 토큰(tok_goblin·tok_guard2·tok_wolf2·tok_wolf3·tok_wraith·tok_youngtrent)만 사용
  // --- 골드(G) — 머드 영웅 푸거 · 고블린 인터셉트 · 바바리안 전망대 · 연금술사:골드핸드 · 도발 · 머드 주술사 · 해적:레드아이 · 거짓말 탐지기 · 머드 방패병 · 오크 ---
  C.push({
    id: 'g_mud_hero_puga', name: '머드 영웅 푸거', attr: 'G', type: 'creature', rarity: 'hero', pack: 'G1',
    lore: "머드 부족 최고의 방패. 두꺼운 진흙 갑옷은 맞을수록 더 단단해진다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 1, "kw": ["guard"], "turnHpGrow": 1, "text": "수호. 매 내 턴 시작 시 최대·현재 체력 +1."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 1, "kw": ["guard"], "turnHpGrow": 2, "text": "수호. 매 내 턴 시작 시 최대·현재 체력 +2."},
      {"cost": 5, "atk": 5, "hp": 10, "def": 2, "kw": ["guard", "pierce"], "turnHpGrow": 2, "entry": [{"op": "healHero", "v": 2}], "text": "수호, 관통. 매 내 턴 시작 시 최대·현재 체력 +2. 등장: 내 영웅 2 회복."}
    ]
  });
  C.push({
    id: 'g_goblin_intercept', name: '고블린 인터셉트', attr: 'G', type: 'spell', rarity: 'legend', spellCat: '마법', castMode: '즉시', pack: 'G2',
    spellCats: ["제거", "강화", "자원"],
    lore: "고블린은 언제나 가장 짧은 길을 안다. 적이 무언가를 꺼내는 순간, 그 앞을 가로막고 먼저 달려든다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}, {"op": "summonToken", "token": "tok_goblin", "count": 2}, {"op": "drainEnemyRes", "v": 1}], "text": "상대는 무작위로 손패 1장을 버립니다. 빈 칸에 고블린(1/1) 2명 소환, 상대의 가장 많은 자원 -1."},
      {"cost": 5, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}, {"op": "summonToken", "token": "tok_goblin", "count": 2}, {"op": "drainEnemyRes", "v": 2}, {"op": "addRes", "attr": "G", "v": 1}], "text": "상대는 무작위로 손패 1장을 버립니다. 빈 칸에 고블린(1/1) 2명 소환, 상대의 가장 많은 자원 -2, 골드 +1."},
      {"cost": 6, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 2}, {"op": "summonToken", "token": "tok_guard2", "count": 2}, {"op": "drainEnemyRes", "v": 2}, {"op": "addRes", "attr": "G", "v": 2}], "text": "상대는 무작위로 손패 2장을 버립니다. 빈 칸에 경비병(2/2, 수호) 2명 소환, 상대의 가장 많은 자원 -2, 골드 +2."}
    ]
  });
  C.push({
    id: 'g_barbarian_watchtower', name: '바바리안 전망대', attr: 'G', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "모래바람이 부는 언덕 위의 망루. 망대의 뿔나팔이 울리면 바바리안 전사들의 눈이 번뜩인다.",
    lv: [
      {"cost": 3, "atk": 0, "hp": 7, "def": 1, "kw": ["guard"], "entry": [{"op": "buffAllAlly", "atk": 1}], "text": "수호. 등장: 내 크리처 모두 공격력 +1."},
      {"cost": 4, "atk": 1, "hp": 9, "def": 1, "kw": ["guard"], "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "수호. 등장: 내 크리처 모두 +1/+1."},
      {"cost": 5, "atk": 2, "hp": 12, "def": 2, "kw": ["guard"], "turnRes": {"attr": "G", "v": 1}, "entry": [{"op": "buffAllAlly", "atk": 2, "hp": 1}], "text": "수호. 등장: 내 크리처 모두 +2/+1. 매 내 턴 시작 시 골드 +1."}
    ]
  });
  C.push({
    id: 'g_alchemist_goldhand', name: '연금술사:골드핸드', attr: 'G', type: 'creature', rarity: 'epic', pack: 'WNB',
    lore: "만지는 것이 모두 황금으로 변하는 손. 그는 그 손으로 매일 조금씩 동료를 더 강하게 단련시킨다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 6, "def": 1, "kw": ["guard"], "turnRes": {"attr": "G", "v": 1}, "text": "수호. 매 내 턴 시작 시 골드 +1."},
      {"cost": 4, "atk": 4, "hp": 8, "def": 1, "kw": ["guard"], "turnRes": {"attr": "G", "v": 1}, "entry": [{"op": "buffRandomAlly", "n": 1, "atk": 2, "hp": 1}], "text": "수호. 매 내 턴 시작 시 골드 +1. 등장: 무작위 아군 크리처 1명 +2/+1."},
      {"cost": 5, "atk": 6, "hp": 10, "def": 2, "kw": ["guard"], "turnRes": {"attr": "G", "v": 2}, "entry": [{"op": "buffRandomAlly", "n": 1, "atk": 3, "hp": 2}], "text": "수호. 매 내 턴 시작 시 골드 +2. 등장: 무작위 아군 크리처 1명 +3/+2."}
    ]
  });
  C.push({
    id: 'g_provoke', name: '도발', attr: 'G', type: 'spell', rarity: 'epic', spellCat: '약화', castMode: '지정', pack: 'G4',
    spellCats: ["약화", "강화"],
    lore: "\"이쪽을 봐라!\" 적을 도발해 전선을 붙잡아 두면, 아군은 한숨 돌리고 진형을 다진다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -4}, {"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 1}], "text": "적 크리처 1명의 공격력 -4, 내 모든 크리처 방어 +1."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -6}, {"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 2}], "text": "적 크리처 1명의 공격력 -6, 내 모든 크리처 방어 +2."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -8}, {"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 2}, {"op": "grantKeywordAllAlly", "kw": "guard"}], "text": "적 크리처 1명의 공격력 -8, 내 모든 크리처 방어 +2 및 수호 부여."}
    ]
  });
  C.push({
    id: 'g_mud_shaman', name: '머드 주술사', attr: 'G', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "진흙 속에 숨은 마력의 샘을 길어 올리는 주술사. 작은 몸집만큼이나 꾸준하게 마력을 불어넣는다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "text": "매 내 턴 시작 시 마나 +1."},
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "text": "매 내 턴 시작 시 마나 +1."},
      {"cost": 4, "atk": 3, "hp": 5, "def": 0, "kw": ["mres:1"], "turnRes": {"attr": "M", "v": 2}, "text": "마법 내성 1. 매 내 턴 시작 시 마나 +2."}
    ]
  });
  C.push({
    id: 'g_pirate_redeye', name: '해적:레드아이', attr: 'G', type: 'creature', rarity: 'rare', pack: 'G4',
    lore: "붉은 눈의 해적. 그는 상대의 기술과 힘을 훔쳐 자신의 것으로 만든다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 4, "def": 0, "kw": ["rush"], "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "속공. 등장: 무작위 적 크리처 1명에게 3 피해."},
      {"cost": 4, "atk": 2, "hp": 5, "def": 0, "kw": ["rush"], "turnAtkGrow": 1, "entry": [{"op": "dmgRandomEnemy", "v": 4, "n": 1}], "text": "속공. 등장: 무작위 적 크리처 1명에게 4 피해. 매 내 턴 시작 시 공격력 +1."},
      {"cost": 5, "atk": 3, "hp": 7, "def": 1, "kw": ["rush", "pierce"], "turnAtkGrow": 1, "entry": [{"op": "dmgRandomEnemy", "v": 5, "n": 1}], "text": "속공, 관통. 등장: 무작위 적 크리처 1명에게 5 피해. 매 내 턴 시작 시 공격력 +1."}
    ]
  });
  C.push({
    id: 'g_lie_detector', name: '거짓말 탐지기', attr: 'G', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '즉시', pack: 'G2',
    spellCats: ["공격"],
    lore: "거짓말은 탐지기의 종소리를 울린다. 달콤한 속삭임일수록 소리는 더 크게 퍼진다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "dmgEnemyHero", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "상대 영웅에게 2 피해, 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 3, "target": "none", "eff": [{"op": "dmgEnemyHero", "v": 3}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "상대 영웅에게 3 피해, 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgEnemyHero", "v": 4}, {"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "상대 영웅에게 4 피해, 무작위 적 크리처 1명에게 3 피해."}
    ]
  });
  C.push({
    id: 'g_mud_shieldman', name: '머드 방패병', attr: 'G', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "진흙으로 굳힌 거대한 방패를 세우고 앞장서는 머드 부족의 방패병.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "def": 0, "kw": ["guard"], "text": "수호."},
      {"cost": 3, "atk": 1, "hp": 5, "def": 0, "kw": ["guard"], "text": "수호."},
      {"cost": 4, "atk": 2, "hp": 7, "def": 1, "kw": ["guard"], "text": "수호."}
    ]
  });
  C.push({
    id: 'g_orc', name: '오크', attr: 'G', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "거친 숨을 몰아쉬며 도끼를 번쩍 드는 오크. 묵직한 몸집만큼 타격도 묵직하다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 4, "hp": 5, "def": 0, "kw": [], "text": "—"},
      {"cost": 4, "atk": 6, "hp": 6, "def": 0, "kw": [], "text": "—"}
    ]
  });
  // --- 마나(M) — 주문복제 · 마나구슬 · 신체분리 · 소환카운터 · 젝스의 노트 · 재소환 · 매의 환영 · 기술자:조수 리프 · 영웅의 환영 · 푸른 석궁 골렘 ---
  C.push({
    id: 'm_spell_copy', name: '주문복제', attr: 'M', type: 'spell', rarity: 'hero', spellCat: '마법', castMode: '즉시', pack: 'G4',
    spellCats: ["자원", "부활"],
    lore: "방금 울린 주문의 여운을 그대로 담아 손끝에서 다시 떠올린다. 마법사에게 기억은 곧 무기다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "recallRandom", "n": 1}, {"op": "addRes", "attr": "M", "v": 1}], "text": "내 묘지에서 무작위 카드 1장을 손패로 되돌리고, 마나 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "recallRandom", "n": 1}, {"op": "addRes", "attr": "M", "v": 2}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "내 묘지에서 무작위 카드 1장을 손패로 되돌리고, 마나 +2, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 5, "target": "none", "eff": [{"op": "recallRandom", "n": 2}, {"op": "addRes", "attr": "M", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "내 묘지에서 무작위 카드 2장을 손패로 되돌리고, 마나 +2, 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_mana_orb', name: '마나구슬', attr: 'M', type: 'creature', rarity: 'legend', pack: 'G3',
    lore: "맑은 푸른 빛을 품은 마력의 구슬. 깨지는 순간 안에 담긴 마나가 마법사에게 쏟아진다.",
    lv: [
      {"cost": 3, "atk": 0, "hp": 6, "def": 1, "kw": ["mres:2"], "turnRes": {"attr": "M", "v": 1}, "death": [{"op": "addRes", "attr": "M", "v": 2}], "text": "마법 내성 2. 매 내 턴 시작 시 마나 +1. 유언: 마나 +2."},
      {"cost": 4, "atk": 0, "hp": 8, "def": 1, "kw": ["mres:2"], "turnRes": {"attr": "M", "v": 1}, "death": [{"op": "addRes", "attr": "M", "v": 3}], "text": "마법 내성 2. 매 내 턴 시작 시 마나 +1. 유언: 마나 +3."},
      {"cost": 5, "atk": 1, "hp": 11, "def": 2, "kw": ["guard", "mres:3"], "turnRes": {"attr": "M", "v": 2}, "death": [{"op": "addRes", "attr": "M", "v": 4}], "text": "수호, 마법 내성 3. 매 내 턴 시작 시 마나 +2. 유언: 마나 +4."}
    ]
  });
  C.push({
    id: 'm_body_split', name: '신체분리', attr: 'M', type: 'spell', rarity: 'legend', spellCat: '강화', castMode: '지정', pack: 'G2',
    spellCats: ["강화"],
    lore: "하나의 몸을 둘로 나눈다. 분리된 조각들은 조금 작아졌지만, 숫자로 그 손해를 메운다.",
    lv: [
      {"cost": 4, "target": "allyCreature", "eff": [{"op": "bounceChosenAlly"}, {"op": "summonToken", "token": "tok_wolf2", "count": 1}], "text": "아군 크리처 1명을 손패로 되돌려 분리하고, 빈 칸에 늑대(2/2) 1마리를 소환한다."},
      {"cost": 5, "target": "allyCreature", "eff": [{"op": "bounceChosenAlly"}, {"op": "summonToken", "token": "tok_wolf2", "count": 2}, {"op": "addRes", "attr": "M", "v": 1}], "text": "아군 크리처 1명을 손패로 되돌려 분리하고, 빈 칸에 늑대(2/2) 2마리를 소환, 마나 +1."},
      {"cost": 6, "target": "allyCreature", "eff": [{"op": "bounceChosenAlly"}, {"op": "summonToken", "token": "tok_wolf3", "count": 2}, {"op": "addRes", "attr": "M", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "아군 크리처 1명을 손패로 되돌려 분리하고, 빈 칸에 늑대(3/3) 2마리를 소환, 내 크리처 모두 +1/+1, 마나 +2."}
    ]
  });
  C.push({
    id: 'm_summon_counter', name: '소환카운터', attr: 'M', type: 'spell', rarity: 'epic', spellCat: '약화', castMode: '즉시', pack: 'G2',
    spellCats: ["약화", "자원"],
    lore: "적이 주문을 읽는 순간 마법진이 뒤집혀, 준비하던 소환수가 어둠 속으로 사라진다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}, {"op": "drainEnemyRes", "v": 1}], "text": "상대는 무작위로 손패 1장을 버립니다. 상대의 가장 많은 자원 -1."},
      {"cost": 4, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}, {"op": "drainEnemyRes", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "상대는 무작위로 손패 1장을 버립니다. 상대의 가장 많은 자원 -2, 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 5, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 2}, {"op": "drainEnemyRes", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}, {"op": "addRes", "attr": "M", "v": 1}], "text": "상대는 무작위로 손패 2장을 버립니다. 상대의 가장 많은 자원 -2, 무작위 적 크리처 1명에게 2 피해, 마나 +1."}
    ]
  });
  C.push({
    id: 'm_zeks_note', name: '젝스의 노트', attr: 'M', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'G2',
    spellCats: ["공격", "자원"],
    lore: "마법사 젝스가 남긴 푸른 잉크의 노트. 한 줄 한 줄 읽을수록 마력이 차오르고, 적의 숨은 얇아진다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 1}, {"op": "dmgEnemyHero", "v": 1}, {"op": "nextTurnRes", "attr": "M", "v": 1}], "text": "마나 +1, 상대 영웅에게 1 피해, 다음 내 턴 시작 시 마나 +1."},
      {"cost": 3, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "dmgEnemyHero", "v": 2}, {"op": "nextTurnRes", "attr": "M", "v": 1}], "text": "마나 +2, 상대 영웅에게 2 피해, 다음 내 턴 시작 시 마나 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "dmgEnemyHero", "v": 3}, {"op": "nextTurnRes", "attr": "M", "v": 2}, {"op": "recallRandom", "n": 1}], "text": "마나 +2, 상대 영웅에게 3 피해, 다음 내 턴 시작 시 마나 +2, 내 묘지에서 무작위 카드 1장을 손패로."}
    ]
  });
  C.push({
    id: 'm_resummon', name: '재소환', attr: 'M', type: 'spell', rarity: 'epic', spellCat: '강화', castMode: '지정', pack: 'G3',
    spellCats: ["강화", "회복"],
    lore: "흐릿해진 소환진을 다시 그려 넣는다. 쓰러져 가던 크리처가 맑은 푸른 빛과 함께 온전한 몸으로 돌아온다.",
    lv: [
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "healChosenAlly", "v": 99}, {"op": "buffChosenAlly", "atk": 1, "hp": 1}], "text": "아군 크리처 1명을 완전 회복하고 +1/+1."},
      {"cost": 4, "target": "allyCreature", "eff": [{"op": "healChosenAlly", "v": 99}, {"op": "buffChosenAlly", "atk": 2, "hp": 2}, {"op": "mresChosen", "v": 1}], "text": "아군 크리처 1명을 완전 회복하고 +2/+2, 마법 내성 1 부여."},
      {"cost": 5, "target": "allyCreature", "eff": [{"op": "healChosenAlly", "v": 99}, {"op": "buffChosenAlly", "atk": 3, "hp": 3}, {"op": "mresChosen", "v": 2}, {"op": "regenChosen", "v": 2}], "text": "아군 크리처 1명을 완전 회복하고 +3/+3, 마법 내성 2, 재생 2 부여."}
    ]
  });
  C.push({
    id: 'm_hawk_phantom', name: '매의 환영', attr: 'M', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "하늘을 찢는 푸른 그림자. 앞을 가로막는 적이 없으면 곧장 영웅을 노린다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 1, "def": 0, "kw": ["rush", "pierce"], "text": "속공, 관통."},
      {"cost": 3, "atk": 4, "hp": 2, "def": 0, "kw": ["rush", "pierce"], "text": "속공, 관통."},
      {"cost": 4, "atk": 6, "hp": 2, "def": 0, "kw": ["rush", "pierce", "ignoreGuard"], "text": "속공, 관통, 수호 무시."}
    ]
  });
  C.push({
    id: 'm_tech_reed', name: '기술자:조수 리프', attr: 'M', type: 'creature', rarity: 'rare', pack: 'G4',
    lore: "겁 없는 기술자의 조수. 매 턴 뚝딱거리며 아군의 갑옷에 푸른 보강판을 덧대어 준다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 1}], "text": "등장: 내 크리처 모두 방어 +1."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 1, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 2}], "text": "등장: 내 크리처 모두 방어 +2."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 1, "kw": ["guard"], "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 2}, {"op": "grantKeywordAllAlly", "kw": "guard"}], "text": "수호. 등장: 내 크리처 모두 방어 +2 및 수호 부여."}
    ]
  });
  C.push({
    id: 'm_hero_phantom', name: '영웅의 환영', attr: 'M', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "누군가의 기억 속 영웅이 푸른 빛으로 비쳐진 모습. 희미하지만 마법에는 조금 강하다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "text": "—"},
      {"cost": 4, "atk": 4, "hp": 6, "def": 0, "kw": ["mres:1"], "text": "마법 내성 1."}
    ]
  });
  C.push({
    id: 'm_blue_crossbow_golem', name: '푸른 석궁 골렘', attr: 'M', type: 'creature', rarity: 'common', pack: 'G3',
    lore: "푸른 마석으로 움직이는 석궁 골렘. 가장 뒤에 숨은 적을 정확히 노려 쏜다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 1 피해."}
    ]
  });
  // --- 빛(L) — 고대신의 아바타 소환 · 영웅 타이론 · 기계룡:노릭코어 · 기계룡:라뮤즈 · 샤르파의 방패검 · 페르소나:나크 · 마법사:39세 · 마을회관 · 진영 깃발 · 플레이트메일 ---
  C.push({
    id: 'l_avatar_summon', name: '고대신의 아바타 소환', attr: 'L', type: 'spell', rarity: 'hero', spellCat: '강화', castMode: '즉시', pack: 'G3',
    spellCats: ["강화"],
    lore: "고대신의 이름이 울려 퍼지면 빛의 기둥이 솟아오르고, 세 명의 용사가 한꺼번에 모습을 드러낸다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "summonThreeHeroes"}], "text": "빈 칸에 용사: 궁수·전사·마법사를 현재 영웅 레벨로 소환한다."},
      {"cost": 5, "target": "none", "eff": [{"op": "summonThreeHeroes"}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "빈 칸에 용사: 궁수·전사·마법사를 현재 영웅 레벨로 소환하고, 내 크리처 모두 +1/+1."},
      {"cost": 6, "target": "none", "eff": [{"op": "summonThreeHeroes"}, {"op": "buffAllAlly", "atk": 2, "hp": 2}, {"op": "grantKeywordAllAlly", "kw": "guard"}], "text": "빈 칸에 용사: 궁수·전사·마법사를 현재 영웅 레벨로 소환하고, 내 크리처 모두 +2/+2 및 수호 부여."}
    ]
  });
  C.push({
    id: 'l_hero_tyron', name: '영웅 타이론', attr: 'L', type: 'creature', rarity: 'legend', pack: 'G1',
    lore: "성기사단이 존경하는 영웅. 그의 깃발이 꽂힌 곳에서 병사들의 방패는 더 단단해지고 검은 더 빛난다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 6, "def": 1, "kw": ["guard"], "turnDefGrow": 1, "entry": [{"op": "buffAllAlly", "atk": 1}], "text": "수호. 매 내 턴 시작 시 방어 +1. 등장: 내 크리처 모두 공격력 +1."},
      {"cost": 5, "atk": 5, "hp": 8, "def": 2, "kw": ["guard", "pierce"], "turnDefGrow": 1, "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "수호, 관통. 매 내 턴 시작 시 방어 +1. 등장: 내 크리처 모두 +1/+1."},
      {"cost": 6, "atk": 7, "hp": 11, "def": 2, "kw": ["guard", "pierce", "reborn:4"], "turnDefGrow": 2, "entry": [{"op": "buffAllAlly", "atk": 2, "hp": 1}], "text": "수호, 관통, 부활 4. 매 내 턴 시작 시 방어 +2. 등장: 내 크리처 모두 +2/+1."}
    ]
  });
  C.push({
    id: 'l_machine_dragon_norik', name: '기계룡:노릭코어', attr: 'L', type: 'creature', rarity: 'epic', pack: 'G4',
    lore: "원거리 공격을 받으면 장갑 표면이 빛을 반사해 적의 진영에 그대로 되돌려 준다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 6, "def": 1, "kw": ["guard", "mres:1"], "spellReflect": 2, "text": "수호, 마법 내성 1. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 2 피해."},
      {"cost": 5, "atk": 6, "hp": 8, "def": 2, "kw": ["guard", "mres:2"], "spellReflect": 3, "text": "수호, 마법 내성 2. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 3 피해."},
      {"cost": 6, "atk": 8, "hp": 10, "def": 2, "kw": ["guard", "pierce", "mres:2"], "spellReflect": 4, "text": "수호, 관통, 마법 내성 2. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 4 피해."}
    ]
  });
  C.push({
    id: 'l_machine_dragon_lamuz', name: '기계룡:라뮤즈', attr: 'L', type: 'creature', rarity: 'epic', pack: 'G4',
    lore: "장갑판을 깎아 에너지로 바꾸는 기계룡. 매 턴 조금씩 가벼워지며 그만큼 공격이 날카로워진다.",
    lv: [
      {"cost": 4, "atk": 5, "hp": 4, "def": 1, "kw": [], "turnAtkGrow": 1, "text": "매 내 턴 시작 시 공격력 +1."},
      {"cost": 5, "atk": 7, "hp": 5, "def": 1, "kw": ["pierce"], "turnAtkGrow": 1, "text": "관통. 매 내 턴 시작 시 공격력 +1."},
      {"cost": 6, "atk": 9, "hp": 6, "def": 2, "kw": ["pierce", "rush"], "turnAtkGrow": 2, "text": "속공, 관통. 매 내 턴 시작 시 공격력 +2."}
    ]
  });
  C.push({
    id: 'l_sharpa_shieldsword', name: '샤르파의 방패검', attr: 'L', type: 'spell', rarity: 'epic', spellCat: '강화', castMode: '지정', pack: 'G2',
    spellCats: ["강화"],
    lore: "방패를 검으로 바꾸는 비기. 단단함을 모두 날카로움에 쏟아붓는다.",
    lv: [
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 3, "hp": 0, "def": -2}], "text": "아군 크리처 1명의 방어 -2, 공격력 +3 (방어를 공격력으로 전환)."},
      {"cost": 4, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 5, "hp": 0, "def": -3}], "text": "아군 크리처 1명의 방어 -3, 공격력 +5 (방어를 공격력으로 전환)."},
      {"cost": 5, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 7, "hp": 0, "def": -4}, {"op": "grantKeywordChosenAlly", "kw": "pierce"}], "text": "아군 크리처 1명의 방어 -4, 공격력 +7 (방어를 공격력으로 전환) 및 관통 부여."}
    ]
  });
  C.push({
    id: 'l_persona_nark', name: '페르소나:나크', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "온화한 미소로 앞을 막아 세우는 사제. 그 시선 앞에서는 아무도 함부로 검을 뽑지 못한다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 5, "def": 1, "kw": ["guard"], "poisonThorns": 2, "text": "수호. 이 크리처를 공격한 적에게 독 2를 부여한다."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 1, "kw": ["guard"], "poisonThorns": 3, "text": "수호. 이 크리처를 공격한 적에게 독 3을 부여한다."},
      {"cost": 5, "atk": 4, "hp": 9, "def": 2, "kw": ["guard", "mres:1"], "poisonThorns": 4, "text": "수호, 마법 내성 1. 이 크리처를 공격한 적에게 독 4를 부여한다."}
    ]
  });
  C.push({
    id: 'l_mage_39', name: '마법사:39세', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G3',
    lore: "오랜 세월 마법을 연구한 노련한 마법사. 나이는 숫자일 뿐, 마법의 위력은 나이를 먹을수록 깊어진다.",
    lv: [
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": ["mres:1"], "text": "마법 내성 1."},
      {"cost": 4, "atk": 5, "hp": 6, "def": 1, "kw": ["mres:1"], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "마법 내성 1. 등장: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 5, "atk": 7, "hp": 8, "def": 1, "kw": ["mres:2"], "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "마법 내성 2. 등장: 무작위 적 크리처 1명에게 3 피해."}
    ]
  });
  C.push({
    id: 'l_village_hall', name: '마을회관', attr: 'L', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "마을 한가운데 자리한 아늑한 회관. 지붕 아래 모인 이들은 서로의 상처를 보듬어 준다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 5, "def": 0, "kw": ["guard"], "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 1}], "text": "수호. 등장: 내 크리처 모두 방어 +1."},
      {"cost": 3, "atk": 0, "hp": 7, "def": 0, "kw": ["guard"], "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 1}, {"op": "healAllAllyCreatures", "v": 1}], "text": "수호. 등장: 내 크리처 모두 방어 +1, 1 회복."},
      {"cost": 4, "atk": 0, "hp": 9, "def": 1, "kw": ["guard"], "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 2}, {"op": "healAllAllyCreatures", "v": 2}], "text": "수호. 등장: 내 크리처 모두 방어 +2, 2 회복."}
    ]
  });
  C.push({
    id: 'l_banner', name: '진영 깃발', attr: 'L', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "바람에 펄럭이는 빛의 깃발. 깃발이 꽂힌 자리에서 병사들의 허리가 곧게 펴진다.",
    lv: [
      {"cost": 1, "atk": 0, "hp": 1, "def": 0, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 1}], "text": "등장: 내 크리처 모두 공격력 +1."},
      {"cost": 2, "atk": 0, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 1, "def": 1}], "text": "등장: 내 크리처 모두 공격력 +1, 방어 +1."},
      {"cost": 3, "atk": 0, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 2, "hp": 1, "def": 1}], "text": "등장: 내 크리처 모두 공격력 +2, 체력 +1, 방어 +1."}
    ]
  });
  C.push({
    id: 'l_plate_mail', name: '플레이트메일', attr: 'L', type: 'spell', rarity: 'common', spellCat: '강화', castMode: '지정', pack: 'G3',
    spellCats: ["강화"],
    lore: "두꺼운 판금 갑옷을 걸쳐 입힌다. 무겁지만 그만큼 단단하고 믿음직하다.",
    lv: [
      {"cost": 1, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 0, "hp": 0, "def": 2}], "text": "아군 크리처 1명 방어 +2."},
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 0, "hp": 1, "def": 2}], "text": "아군 크리처 1명 +0/+1, 방어 +2."},
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 0, "hp": 1, "def": 3}], "text": "아군 크리처 1명 +0/+1, 방어 +3."}
    ]
  });
  // --- 어둠(D) — 페르소나:메르세데스 · 만티코어:헬로드 · 망자의 복수 · 듀얼 마스터:나오 · 나이어의 거울 · 데빌:테오 · 유령해적:실버 · 기억상실 · 리자드맨 디펜더 · 서큐버스의 키스 ---
  C.push({
    id: 'd_persona_mercedes', name: '페르소나:메르세데스', attr: 'D', type: 'creature', rarity: 'hero', pack: 'G1',
    lore: "죽음의 기운을 먹고 강해지는 검은 드레스의 소녀. 무덤이 깊어질수록 그녀의 창은 더 무거워진다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 4, "def": 1, "kw": [], "atkPerGrave": {"per": 1, "cap": 3}, "text": "매 내 턴 시작 시 내 묘지의 크리처 1장당 공격력 +1 (최대 +3)."},
      {"cost": 4, "atk": 5, "hp": 6, "def": 1, "kw": ["rush"], "atkPerGrave": {"per": 1, "cap": 4}, "text": "속공. 매 내 턴 시작 시 내 묘지의 크리처 1장당 공격력 +1 (최대 +4)."},
      {"cost": 5, "atk": 7, "hp": 9, "def": 2, "kw": ["rush", "pierce"], "atkPerGrave": {"per": 1, "cap": 6}, "healBuff": {"atk": 1, "hp": 1}, "text": "속공, 관통. 매 내 턴 시작 시 내 묘지의 크리처 1장당 공격력 +1 (최대 +6). 내 치유로 크리처가 회복될 때마다 +1/+1."}
    ]
  });
  C.push({
    id: 'd_manticore_helord', name: '만티코어:헬로드', attr: 'D', type: 'creature', rarity: 'legend', pack: 'G3',
    lore: "무덤의 기운을 먹고 자라는 만티코어. 묘지가 깊어질수록 그 독침은 더 흉포해진다.",
    lv: [
      {"cost": 4, "atk": 5, "hp": 5, "def": 1, "kw": ["pierce"], "entry": [{"op": "dmgAllEnemy", "v": 1}], "atkPerGrave": {"per": 1, "cap": 2}, "text": "관통. 등장: 모든 적 크리처에게 1 피해. 매 내 턴 시작 시 내 묘지의 크리처 1장당 공격력 +1 (최대 +2)."},
      {"cost": 5, "atk": 7, "hp": 6, "def": 1, "kw": ["pierce"], "entry": [{"op": "dmgAllEnemy", "v": 2}], "atkPerGrave": {"per": 1, "cap": 3}, "text": "관통. 등장: 모든 적 크리처에게 2 피해. 매 내 턴 시작 시 내 묘지의 크리처 1장당 공격력 +1 (최대 +3)."},
      {"cost": 6, "atk": 9, "hp": 8, "def": 2, "kw": ["pierce", "rush"], "entry": [{"op": "dmgAllEnemy", "v": 2}], "atkPerGrave": {"per": 1, "cap": 4}, "text": "관통, 속공. 등장: 모든 적 크리처에게 2 피해. 매 내 턴 시작 시 내 묘지의 크리처 1장당 공격력 +1 (최대 +4)."}
    ]
  });
  C.push({
    id: 'd_revenge_ghosts', name: '망자의 복수', attr: 'D', type: 'spell', rarity: 'legend', spellCat: '저주', castMode: '즉시', pack: 'G4',
    spellCats: ["광역", "공격"],
    lore: "묻힌 망자들이 하나둘 깨어난다. 무덤이 깊을수록 원한의 파도도 거세진다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "shadowBurst", "v": 1, "per": 1, "max": 3}, {"op": "dmgEnemyHero", "v": 1}], "text": "모든 적 크리처에게 1 피해(내 묘지의 크리처 1장당 +1, 최대 +3), 상대 영웅에게 1 피해."},
      {"cost": 5, "target": "none", "eff": [{"op": "shadowBurst", "v": 2, "per": 1, "max": 4}, {"op": "dmgEnemyHero", "v": 2}], "text": "모든 적 크리처에게 2 피해(내 묘지의 크리처 1장당 +1, 최대 +4), 상대 영웅에게 2 피해."},
      {"cost": 6, "target": "none", "eff": [{"op": "shadowBurst", "v": 2, "per": 1, "max": 5}, {"op": "dmgEnemyHero", "v": 3}, {"op": "recallRandom", "n": 1}], "text": "모든 적 크리처에게 2 피해(내 묘지의 크리처 1장당 +1, 최대 +5), 상대 영웅에게 3 피해, 내 묘지에서 무작위 카드 1장을 손패로."}
    ]
  });
  C.push({
    id: 'd_duel_master_nao', name: '듀얼 마스터:나오', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "결투장의 지배자. 그가 쓰러지는 순간, 남겨진 마력이 폭발해 전장을 뒤흔든다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 6, "def": 1, "kw": ["guard"], "death": [{"op": "dmgAllEnemy", "v": 1}], "text": "수호. 유언: 모든 적 크리처에게 1 피해."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 1, "kw": ["guard"], "death": [{"op": "dmgAllEnemy", "v": 2}], "text": "수호. 유언: 모든 적 크리처에게 2 피해."},
      {"cost": 5, "atk": 4, "hp": 11, "def": 2, "kw": ["guard", "reborn:4"], "death": [{"op": "dmgAllEnemy", "v": 2}, {"op": "dmgEnemyHero", "v": 1}], "text": "수호, 부활 4. 유언: 모든 적 크리처에게 2 피해, 상대 영웅에게 1 피해."}
    ]
  });
  C.push({
    id: 'd_mirror_naier', name: '나이어의 거울', attr: 'D', type: 'spell', rarity: 'epic', spellCat: '저주', castMode: '즉시', pack: 'G3',
    spellCats: ["강화"],
    lore: "거울에 비친 것은 적의 그림자. 거울이 빛나면 그 그림자들이 망령이 되어 내 편에 선다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "summonToken", "token": "tok_wraith", "count": 1}, {"op": "buffAllAlly", "atk": 1}], "text": "빈 칸에 망령(3/2) 1명 소환, 내 크리처 모두 공격력 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "summonToken", "token": "tok_wraith", "count": 2}, {"op": "buffAllAlly", "atk": 1}], "text": "빈 칸에 망령(3/2) 2명 소환, 내 크리처 모두 공격력 +1."},
      {"cost": 5, "target": "none", "eff": [{"op": "summonToken", "token": "tok_wraith", "count": 2}, {"op": "buffAllAlly", "atk": 2, "hp": 1}], "text": "빈 칸에 망령(3/2) 2명 소환, 내 크리처 모두 공격력 +2, 체력 +1."}
    ]
  });
  C.push({
    id: 'd_devil_teo', name: '데빌:테오', attr: 'D', type: 'creature', rarity: 'rare', pack: 'G2',
    lore: "스스로 상처를 아물리는 작은 데빌. 쓰러지는 순간에도 저주를 남기고 사라진다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 1, "kw": ["regen:2"], "death": [{"op": "dmgEnemyHero", "v": 1}], "text": "재생 2. 유언: 상대 영웅에게 1 피해."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 1, "kw": ["regen:3"], "death": [{"op": "dmgEnemyHero", "v": 2}], "text": "재생 3. 유언: 상대 영웅에게 2 피해."},
      {"cost": 5, "atk": 6, "hp": 8, "def": 2, "kw": ["regen:3", "vamp"], "death": [{"op": "dmgEnemyHero", "v": 2}], "text": "재생 3, 흡혈. 유언: 상대 영웅에게 2 피해."}
    ]
  });
  C.push({
    id: 'd_ghost_pirate_silver', name: '유령해적:실버', attr: 'D', type: 'creature', rarity: 'rare', pack: 'G2',
    lore: "오래전 바다에서 사라진 해적의 유령. 차가운 어둠의 파장이 조금씩 적의 생기를 깎아 먹는다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 3, "def": 0, "kw": [], "turnAoeEnemy": 1, "turnDefGrow": 1, "text": "매 내 턴 시작 시 방어 +1. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 5, "atk": 5, "hp": 4, "def": 1, "kw": [], "turnAoeEnemy": 1, "turnDefGrow": 1, "text": "매 내 턴 시작 시 방어 +1. 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 6, "atk": 7, "hp": 5, "def": 1, "kw": ["pierce"], "turnAoeEnemy": 2, "turnDefGrow": 2, "text": "관통. 매 내 턴 시작 시 방어 +2. 내 턴 종료 시 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'd_memory_loss', name: '기억상실', attr: 'D', type: 'spell', rarity: 'rare', spellCat: '저주', castMode: '즉시', pack: 'G4',
    spellCats: ["제거", "약화"],
    lore: "보랏빛 안개가 스쳐 가면 손에 쥔 카드의 이름조차 잊어버린다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}], "text": "상대는 무작위로 손패 1장을 버립니다."},
      {"cost": 3, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}, {"op": "drainEnemyRes", "v": 1}], "text": "상대는 무작위로 손패 1장을 버리고, 상대의 가장 많은 자원 -1."},
      {"cost": 4, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 2}, {"op": "drainEnemyRes", "v": 1}], "text": "상대는 무작위로 손패 2장을 버리고, 상대의 가장 많은 자원 -1."}
    ]
  });
  C.push({
    id: 'd_lizardman_defender', name: '리자드맨 디펜더', attr: 'D', type: 'creature', rarity: 'common', pack: 'G3',
    lore: "두꺼운 비늘 방패를 앞세운 리자드맨 수비병. 묵직한 몸으로 적의 진격을 막아선다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "def": 0, "kw": ["guard"], "text": "수호."},
      {"cost": 3, "atk": 2, "hp": 5, "def": 0, "kw": ["guard"], "text": "수호."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 1, "kw": ["guard"], "text": "수호."}
    ]
  });
  C.push({
    id: 'd_succubus_kiss', name: '서큐버스의 키스', attr: 'D', type: 'spell', rarity: 'common', spellCat: '저주', castMode: '지정', pack: 'G4',
    spellCats: ["약화", "공격"],
    lore: "달콤한 속삭임과 함께 건넨 입맞춤. 그 순간 적의 생기가 조용히 빠져나간다.",
    lv: [
      {"cost": 1, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2}], "text": "적 크리처 1명에게 2 피해."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}], "text": "적 크리처 1명에게 3 피해."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "healHero", "v": 2}], "text": "적 크리처 1명에게 4 피해, 내 영웅 2 회복."}
    ]
  });
  // --- 자연(N) — 안개 · 진화의 고치 · 드래곤 수호자 · 자이언트 영웅 차오 · 엘파:크로피카 · 산성괴물 · 대만찬 · 자이언트 · 하이에나 · 말벌 ---
  C.push({
    id: 'n_fog', name: '안개', attr: 'N', type: 'spell', rarity: 'hero', spellCat: '약화', castMode: '즉시', pack: 'G3',
    spellCats: ["약화", "광역"],
    lore: "짙은 안개가 숲을 덮친다. 앞이 보이지 않는 적들은 서로를 향해 무기를 휘두르고, 겨우 빠져나온다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}, {"op": "dmgRandomEnemy", "v": 1, "n": 2}], "text": "상대는 무작위로 손패 1장을 버립니다. 무작위 적 크리처 2명에게 각각 1 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}, {"op": "dmgRandomEnemy", "v": 2, "n": 2}], "text": "상대는 무작위로 손패 1장을 버립니다. 무작위 적 크리처 2명에게 각각 2 피해."},
      {"cost": 5, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 3}], "text": "상대는 무작위로 손패 2장을 버립니다. 무작위 적 크리처 3명에게 각각 2 피해."}
    ]
  });
  C.push({
    id: 'n_evolution_cocoon', name: '진화의 고치', attr: 'N', type: 'spell', rarity: 'legend', spellCat: '강화', castMode: '지정', pack: 'G2',
    spellCats: ["강화"],
    lore: "빛나는 고치 속에 몸을 감춘 크리처는 잠시 뒤 더 강한 모습으로 다시 태어난다.",
    lv: [
      {"cost": 4, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 2, "hp": 3}, {"op": "grantKeywordChosenAlly", "kw": "guard"}], "text": "아군 크리처 1명 +2/+3 및 수호 부여."},
      {"cost": 5, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 3, "hp": 4}, {"op": "grantKeywordChosenAlly", "kw": "pierce"}], "text": "아군 크리처 1명 +3/+4 및 관통 부여."},
      {"cost": 6, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 4, "hp": 6}, {"op": "grantKeywordChosenAlly", "kw": "pierce"}, {"op": "grantKeywordChosenAlly", "kw": "guard"}], "text": "아군 크리처 1명 +4/+6 및 관통·수호 부여."}
    ]
  });
  C.push({
    id: 'n_dragon_guardian', name: '드래곤 수호자', attr: 'N', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "드래곤의 알을 지키는 작은 수호자. 쓰러지는 순간에도 숲의 생명을 남기고 떠난다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": ["guard"], "death": [{"op": "addRes", "attr": "N", "v": 1}], "text": "수호. 유언: 자연 +1."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": ["guard"], "death": [{"op": "addRes", "attr": "N", "v": 2}], "text": "수호. 유언: 자연 +2."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 1, "kw": ["guard"], "death": [{"op": "addRes", "attr": "N", "v": 2}, {"op": "summonToken", "token": "tok_youngtrent", "count": 1}], "text": "수호. 유언: 자연 +2, 빈 칸에 젊은 트렌트(3/3) 1마리 소환."}
    ]
  });
  C.push({
    id: 'n_giant_hero_chao', name: '자이언트 영웅 차오', attr: 'N', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "거인 부족의 영웅. 산처럼 거대한 몸집은 시간이 지날수록 더욱 거대해진다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 7, "def": 1, "kw": ["guard"], "turnHpGrow": 1, "text": "수호. 매 내 턴 시작 시 최대·현재 체력 +1."},
      {"cost": 5, "atk": 4, "hp": 9, "def": 1, "kw": ["guard"], "turnHpGrow": 1, "turnAtkGrow": 1, "text": "수호. 매 내 턴 시작 시 공격력 +1, 최대·현재 체력 +1."},
      {"cost": 6, "atk": 6, "hp": 12, "def": 2, "kw": ["guard", "pierce"], "turnHpGrow": 2, "turnAtkGrow": 1, "text": "수호, 관통. 매 내 턴 시작 시 공격력 +1, 최대·현재 체력 +2."}
    ]
  });
  C.push({
    id: 'n_elfa_kropika', name: '엘파:크로피카', attr: 'N', type: 'creature', rarity: 'rare', pack: 'G3',
    lore: "무리를 이끄는 엘파의 수호자. 그녀가 팔을 벌리면 대열이 가지런히 정돈되고 방진이 굳어진다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 5, "def": 1, "kw": ["guard"], "text": "수호."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 2, "kw": ["guard", "mres:1"], "text": "수호, 마법 내성 1."},
      {"cost": 5, "atk": 5, "hp": 9, "def": 2, "kw": ["guard", "pierce", "mres:1"], "text": "수호, 관통, 마법 내성 1."}
    ]
  });
  C.push({
    id: 'n_acid_monster', name: '산성괴물', attr: 'N', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "몸에서 끓어오르는 초록빛 산성을 흘리는 괴물. 스치기만 해도 갑옷이 녹아내린다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "poisonStrike": 2, "text": "등장: 무작위 적 크리처 1명에게 2 피해. 공격한 적에게 독 2를 부여한다."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "poisonStrike": 3, "text": "등장: 무작위 적 크리처 1명에게 2 피해. 공격한 적에게 독 3을 부여한다."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 0, "kw": [], "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "poisonStrike": 4, "text": "등장: 무작위 적 크리처 1명에게 3 피해. 공격한 적에게 독 4를 부여한다."}
    ]
  });
  C.push({
    id: 'n_big_feast', name: '대만찬', attr: 'N', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '즉시', pack: 'G1',
    spellCats: ["회복", "강화"],
    lore: "숲의 긴 식탁에 산해진미가 가득 차려진다. 배를 채운 짐승들의 몸집이 한 뼘 더 커진다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 0, "hp": 4}], "text": "내 크리처 모두 체력 +4."},
      {"cost": 3, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 0, "hp": 6}], "text": "내 크리처 모두 체력 +6."},
      {"cost": 4, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 0, "hp": 8}, {"op": "healHero", "v": 3}], "text": "내 크리처 모두 체력 +8, 내 영웅 3 회복."}
    ]
  });
  C.push({
    id: 'n_giant', name: '자이언트', attr: 'N', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "거인 부족의 평범한 전사. 산처럼 큰 몸집은 웬만한 공격에는 끄떡없다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 5, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 2, "hp": 7, "def": 0, "kw": [], "text": "—"},
      {"cost": 4, "atk": 3, "hp": 9, "def": 0, "kw": ["guard"], "text": "수호."}
    ]
  });
  C.push({
    id: 'n_hyena', name: '하이에나', attr: 'N', type: 'creature', rarity: 'common', pack: 'G4',
    lore: "무리의 뒤를 따라가며 기회를 노리는 하이에나. 작은 몸집에도 이빨은 날카롭다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'n_wasp', name: '말벌', attr: 'N', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "숲의 커다란 말벌. 두꺼운 껍질을 뚫고 침을 꽂아 넣는다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "ignoreDef": true, "text": "방어 무시."}
    ]
  });
  // ============ 🃏 v80 일일 50장 추가 (514 → 564장 · 2D 마비노기 애니풍 · v79 격리 사전 준비) ============
  // 구성: v44_remaining_165.json batch 2 잔여 15장 + 미사용 원작 위키 카드에서 새로 설계한 35장 — 속성별 10장 (G10·M10·L10·D10·N10)
  // 희귀도: 신화 5 · 전설 7 · 영웅급 13 · 희귀 13 · 일반 12 · 크리처 34 + 주문 16 · 전체 데이터는 work/v79_art/v79_cards_50.json
  // 신규 엔진 훅·토큰 없음 — 기존 op 24종 + 기존 패시브 훅(atkPerGrave·attackBuff·ignoreDef·poisonStrike·poisonThorns·turnAoeEnemy·turnAtkGrow·turnDefGrow·turnEndFrontDmg·turnHeal·turnHealAllAlly·turnHealHero·turnHpGrow·turnRandomEnemy·turnRes) + 기존 토큰(tok_elf·tok_gear2·tok_goblin·tok_undead1)만 사용
  // --- 골드(G) — 벼랑으로 밀기 · 고블린 박격포 · 하프 고블린 · 산적 두목 · 드래곤 폭격-서쪽 · 완전 회복 물약 · 카디르의 교역마차 · 고블린 보물상자 · 월격탄병 · 오거 ---
  C.push({
    id: 'g_cliff_push', name: '벼랑으로 밀기', attr: 'G', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'G3',
    spellCats: ["제거", "공격"],
    lore: "등 뒤는 깊은 절벽. 강한 바람이 불면 작은 적부터 차례차례 아래로 떨어진다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "destroyWeakRandomEnemy", "maxAtk": 3}], "text": "공격력 3 이하의 무작위 적 크리처 1명을 파괴한다."},
      {"cost": 4, "target": "none", "eff": [{"op": "destroyWeakRandomEnemy", "maxAtk": 4}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "공격력 4 이하의 무작위 적 크리처 1명을 파괴하고, 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 5, "target": "none", "eff": [{"op": "destroyWeakRandomEnemy", "maxAtk": 5}, {"op": "dmgAllEnemy", "v": 2}], "text": "공격력 5 이하의 무작위 적 크리처 1명을 파괴하고, 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'g_goblin_mortar', name: '고블린 박격포', attr: 'G', type: 'creature', rarity: 'rare', pack: 'G3',
    lore: "쉿— 쿵. 고블린 박격포가 한 발 쏠 때마다 전장이 흔들린다.",
    lv: [
      {"cost": 3, "atk": 4, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "등장: 모든 적 크리처에게 1 피해."},
      {"cost": 4, "atk": 6, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "등장: 모든 적 크리처에게 1 피해."},
      {"cost": 5, "atk": 7, "hp": 6, "def": 0, "kw": [], "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "등장: 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'g_half_goblin', name: '하프 고블린', attr: 'G', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "체구는 작아도 이빨은 날카로운 고블린. 먼저 달려들어 한 방 먹이는 것이 특기다.",
    lv: [
      {"cost": 1, "atk": 3, "hp": 1, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 4, "hp": 2, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 6, "hp": 3, "def": 0, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'g_bandit_boss', name: '산적 두목', attr: 'G', type: 'creature', rarity: 'hero', pack: 'FOD',
    lore: "산적 패의 우두머리. 그가 호통을 치면 골목마다 고블린 졸개들이 우르르 몰려나와 길을 막는다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": [], "attackBuff": {"atk": 1}, "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 1}, {"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 빈 칸에 고블린(1/1) 1명 소환, 골드 +1. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 4, "atk": 5, "hp": 7, "def": 1, "kw": [], "attackBuff": {"atk": 1}, "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 2}, {"op": "addRes", "attr": "G", "v": 1}, {"op": "drainEnemyRes", "v": 1}], "text": "등장: 빈 칸에 고블린(1/1) 2명 소환, 골드 +1, 상대의 가장 많은 자원 -1. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 5, "atk": 7, "hp": 9, "def": 1, "kw": ["pierce"], "attackBuff": {"atk": 1}, "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1, "def": 0}, {"op": "addRes", "attr": "G", "v": 2}, {"op": "drainEnemyRes", "v": 1}], "text": "관통. 등장: 빈 칸에 고블린(1/1) 2명 소환, 내 크리처 모두 +1/+1, 골드 +2, 상대의 가장 많은 자원 -1. 공격할 때마다 다른 아군 크리처 공격력 +1."}
    ]
  });
  C.push({
    id: 'g_dragon_bombing_west', name: '드래곤 폭격-서쪽', attr: 'G', type: 'spell', rarity: 'legend', spellCat: '마법', castMode: '지정', pack: 'WNB',
    spellCats: ["공격", "광역"],
    elem: 'fire',
    lore: "서쪽 하늘에서 날아든 드래곤들이 전장을 불길로 쓸어 버린다. 폭격은 전열의 끝에서 시작해 차례로 번져 나간다.",
    lv: [
      {"cost": 4, "target": "chain", "eff": [{"op": "chainLightning", "base": 5}], "text": "지정 3모드. 좌→우/우→좌: 지정 칸부터 시작 5, 칸마다 -1. 범위(1~5칸): 좁을수록 강함(×1.6~×0.65). 범위 안 적 크리처에게 마법 피해."},
      {"cost": 5, "target": "chain", "eff": [{"op": "chainLightning", "base": 7}], "text": "지정 3모드. 좌→우/우→좌: 지정 칸부터 시작 7, 칸마다 -1. 범위(1~5칸): 좁을수록 강함(×1.6~×0.65). 범위 안 적 크리처에게 마법 피해."},
      {"cost": 6, "target": "chain", "eff": [{"op": "chainLightning", "base": 9}, {"op": "dmgEnemyHero", "v": 2}], "text": "지정 3모드. 좌→우/우→좌: 지정 칸부터 시작 9, 칸마다 -1. 범위(1~5칸): 좁을수록 강함(×1.6~×0.65). 범위 안 적 크리처에게 마법 피해 및 상대 영웅에게 2 피해."}
    ]
  });
  C.push({
    id: 'g_full_heal_potion', name: '완전 회복 물약', attr: 'G', type: 'spell', rarity: 'legend', spellCat: '강화', castMode: '즉시', pack: 'G4',
    spellCats: ["회복", "강화"],
    lore: "골드핸드가 직접 빚어낸 황금빛 물약. 한 모금이면 꺼져 가던 불꽃도 다시 활활 타오른다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "healHero", "v": 7}], "text": "내 영웅 7 회복."},
      {"cost": 5, "target": "none", "eff": [{"op": "healHero", "v": 11}, {"op": "healAllAllyCreatures", "v": 2}], "text": "내 영웅 11 회복, 내 크리처 모두 2 회복."},
      {"cost": 6, "target": "none", "eff": [{"op": "healHero", "v": 15}, {"op": "healAllAllyCreatures", "v": 3}, {"op": "cleanseAllAlly"}], "text": "내 영웅 15 회복, 내 크리처 모두 3 회복 및 독 정화(독 면역)."}
    ]
  });
  C.push({
    id: 'g_caravan', name: '카디르의 교역마차', attr: 'G', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "수레에 가득 실린 황금 상자. 마차가 지나가는 자리마다 동전 굴리는 소리가 그치지 않는다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 4, "def": 1, "kw": ["guard"], "turnRes": {"attr": "G", "v": 2}, "text": "수호. 매 내 턴 시작 시 골드 +2."},
      {"cost": 3, "atk": 0, "hp": 6, "def": 1, "kw": ["guard"], "turnRes": {"attr": "G", "v": 2}, "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "수호. 등장: 골드 +1. 매 내 턴 시작 시 골드 +2."},
      {"cost": 4, "atk": 0, "hp": 8, "def": 2, "kw": ["guard"], "turnRes": {"attr": "G", "v": 3}, "entry": [{"op": "addRes", "attr": "G", "v": 2}], "text": "수호. 등장: 골드 +2. 매 내 턴 시작 시 골드 +3."}
    ]
  });
  C.push({
    id: 'g_goblin_treasure_chest', name: '고블린 보물상자', attr: 'G', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "고블린들이 아끼는 낡은 보물상자. 열어 보면 반짝이는 대신 앙큼한 고블린이 튀어나온다.",
    lv: [
      {"cost": 1, "atk": 0, "hp": 2, "def": 0, "kw": ["guard"], "death": [{"op": "summonToken", "token": "tok_goblin", "count": 1}], "text": "수호. 유언: 빈 칸에 고블린(1/1) 1명 소환."},
      {"cost": 2, "atk": 0, "hp": 4, "def": 0, "kw": ["guard"], "death": [{"op": "summonToken", "token": "tok_goblin", "count": 2}], "text": "수호. 유언: 빈 칸에 고블린(1/1) 2명 소환."},
      {"cost": 3, "atk": 0, "hp": 6, "def": 1, "kw": ["guard"], "death": [{"op": "summonToken", "token": "tok_gear2", "count": 2}], "text": "수호. 유언: 빈 칸에 기계 병사(3/3) 2명 소환."}
    ]
  });
  C.push({
    id: 'g_volley_gunner', name: '월격탄병', attr: 'G', type: 'creature', rarity: 'rare', pack: 'G4',
    lore: "가로로 멀찍이 떨어진 적을 노려 쏘는 명사수. 총구가 번쩍일 때마다 적진 어딘가에서 비명이 터진다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "turnRandomEnemy": 1, "text": "매 내 턴 시작 시 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 3, "atk": 2, "hp": 6, "def": 0, "kw": [], "turnRandomEnemy": 2, "text": "매 내 턴 시작 시 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 1, "kw": [], "turnRandomEnemy": 2, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'g_ogre', name: '오거', attr: 'G', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "몸집만큼 힘도 좋은 머드 부족의 오거. 생각보다 느리지만 한 방은 묵직하다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 3, "hp": 4, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 4, "hp": 6, "def": 1, "kw": [], "text": "—"}
    ]
  });
  // --- 마나(M) — 기술자:닥터 피크 · 신체강탈자 · 곰의 환영 · 공성 골렘 · 과학생물 · 불의 정령 · 화염탄막 · 미녀의 환영 · 마나버블 · 푸른고리문어 ---
  C.push({
    id: 'm_tech_peak', name: '기술자:닥터 피크', attr: 'M', type: 'creature', rarity: 'rare', pack: 'G4',
    lore: "방어구를 떼어 내 무기에 붙이는 발명가. 그의 손끝에서 병사들의 공격력이 매 턴 자라난다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "def": 0, "kw": [], "turnAtkGrow": 1, "text": "매 내 턴 시작 시 공격력 +1."},
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": [], "turnAtkGrow": 1, "entry": [{"op": "buffAllAlly", "atk": 1}], "text": "매 내 턴 시작 시 공격력 +1. 등장: 내 크리처 모두 공격력 +1."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 0, "kw": [], "turnAtkGrow": 2, "entry": [{"op": "buffAllAlly", "atk": 1}], "text": "매 내 턴 시작 시 공격력 +2. 등장: 내 크리처 모두 공격력 +1."}
    ]
  });
  C.push({
    id: 'm_body_snatcher', name: '신체강탈자', attr: 'M', type: 'creature', rarity: 'rare', pack: 'G2',
    lore: "적의 몸을 빼앗아 그대로 뒤집어쓰는 푸른 그림자. 빼앗은 힘만큼 교활하게 살아남는다.",
    lv: [
      {"cost": 2, "atk": 4, "hp": 1, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 3, "atk": 6, "hp": 1, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 4, "atk": 8, "hp": 2, "def": 0, "kw": ["rush", "vamp"], "text": "속공, 흡혈."}
    ]
  });
  C.push({
    id: 'm_bear_phantom', name: '곰의 환영', attr: 'M', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "푸른 안개에서 굳건히 걸어 나오는 곰의 환영. 묵직한 발걸음만큼 몸집도 듬직하다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": [], "text": "—"},
      {"cost": 4, "atk": 4, "hp": 7, "def": 0, "kw": [], "text": "—"}
    ]
  });
  C.push({
    id: 'm_siege_golem', name: '공성 골렘', attr: 'M', type: 'creature', rarity: 'hero', pack: 'G2',
    lore: "성을 부수기 위해 만들어진 거대한 돌 골렘. 한 발짝 내디딜 때마다 돌가죽이 더 단단해진다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 5, "def": 2, "kw": ["guard"], "turnDefGrow": 1, "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 1}], "text": "수호. 등장: 내 크리처 모두 방어력 +1. 매 내 턴 시작 시 방어력 +1."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 2, "kw": ["guard"], "turnDefGrow": 1, "turnAtkGrow": 1, "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 1}], "text": "수호. 등장: 내 크리처 모두 방어력 +1. 매 내 턴 시작 시 공격력 +1, 방어력 +1."},
      {"cost": 5, "atk": 4, "hp": 9, "def": 3, "kw": ["guard", "mres:2"], "turnDefGrow": 2, "turnAtkGrow": 1, "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 2}, {"op": "addRes", "attr": "M", "v": 1}], "text": "수호, 마법 내성 2. 등장: 내 크리처 모두 방어력 +2, 마나 +1. 매 내 턴 시작 시 공격력 +1, 방어력 +2."}
    ]
  });
  C.push({
    id: 'm_lab_creature', name: '과학생물', attr: 'M', type: 'creature', rarity: 'legend', pack: 'G3',
    lore: "수정 플라스크 속에서 자라나는 수상한 생명체. 하루가 다르게 커지고, 어느 순간 보고 있던 이가 더 놀란다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 1, "kw": [], "turnAtkGrow": 1, "turnHpGrow": 1, "text": "매 내 턴 시작 시 공격력 +1, 최대·현재 체력 +1."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": [], "turnAtkGrow": 1, "turnHpGrow": 1, "turnDefGrow": 1, "text": "매 내 턴 시작 시 공격력 +1, 방어력 +1, 최대·현재 체력 +1."},
      {"cost": 5, "atk": 4, "hp": 7, "def": 2, "kw": ["regen:2"], "turnAtkGrow": 2, "turnHpGrow": 1, "turnDefGrow": 1, "text": "재생 2. 매 내 턴 시작 시 공격력 +2, 방어력 +1, 최대·현재 체력 +1."}
    ]
  });
  C.push({
    id: 'm_fire_spirit', name: '불의 정령', attr: 'M', type: 'creature', rarity: 'epic', pack: 'G4',
    lore: "작은 불씨에서 태어난 장난꾸러기 정령. 매일 밤 불꽃을 흩뿌리며 전장을 데워 놓는다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "def": 0, "kw": ["mres:1"], "turnAoeEnemy": 1, "text": "마법 내성 1. 매 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 3, "atk": 2, "hp": 5, "def": 0, "kw": ["mres:2"], "turnAoeEnemy": 1, "text": "마법 내성 2. 매 내 턴 종료 시 모든 적 크리처에게 1 피해."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": ["mres:2"], "turnAoeEnemy": 2, "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "마법 내성 2. 등장: 모든 적 크리처에게 1 피해. 매 내 턴 종료 시 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_flame_barrage', name: '화염탄막', attr: 'M', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '지정', pack: 'G3',
    spellCats: ["공격", "광역"],
    elem: 'fire',
    lore: "손끝에서 쏟아진 불꽃이 탄막이 되어 적진을 뒤덮는다. 겨냥한 하나도, 옆의 이들도 함께 탄다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "dmgRandomEnemy", "v": 1, "n": 2}], "text": "적 크리처 1명에게 4 피해. 무작위 적 크리처 2명에게 각각 1 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5}, {"op": "dmgRandomEnemy", "v": 2, "n": 2}], "text": "적 크리처 1명에게 5 피해. 무작위 적 크리처 2명에게 각각 2 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 6}, {"op": "dmgRandomEnemy", "v": 2, "n": 3}], "text": "적 크리처 1명에게 6 피해. 무작위 적 크리처 3명에게 각각 2 피해."}
    ]
  });
  C.push({
    id: 'm_beauty_phantom', name: '미녀의 환영', attr: 'M', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "물가에 비친 듯 희미하게 떠오르는 미녀의 환영. 그 곁에 서면 상처가 아물고 마음이 가라앉는다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 4, "def": 1, "kw": [], "turnHealHero": 1, "text": "매 내 턴 시작 시 내 영웅 1 회복."},
      {"cost": 3, "atk": 2, "hp": 6, "def": 1, "kw": [], "turnHealHero": 2, "text": "매 내 턴 시작 시 내 영웅 2 회복."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 2, "kw": [], "turnHealHero": 2, "entry": [{"op": "healAllAllyCreatures", "v": 2}], "text": "등장: 내 크리처 모두 2 회복. 매 내 턴 시작 시 내 영웅 2 회복."}
    ]
  });
  C.push({
    id: 'm_mana_bubble', name: '마나버블', attr: 'M', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '즉시', pack: 'WNB',
    spellCats: ["자원", "강화"],
    lore: "손끝에서 부풀어 오르는 투명한 마력 방울. 톡 하고 터질 때마다 맑은 마력이 스며든다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 1}, {"op": "nextTurnRes", "attr": "M", "v": 1}], "text": "마나 +1. 내 다음 턴 시작 시 마나 +1."},
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "nextTurnRes", "attr": "M", "v": 1}], "text": "마나 +2. 내 다음 턴 시작 시 마나 +1."},
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "nextTurnRes", "attr": "M", "v": 2}, {"op": "healHero", "v": 1}], "text": "마나 +2. 내 다음 턴 시작 시 마나 +2, 내 영웅 1 회복."}
    ]
  });
  C.push({
    id: 'm_blue_ring_octopus', name: '푸른고리문어', attr: 'M', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "푸른 고리 무늬가 반짝이는 작은 문어. 귀여운 겉모습과 달리 촉수 끝에 맹독을 품고 있다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 1, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 3, "hp": 2, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": [], "poisonStrike": 1, "text": "공격한 적 크리처에게 독 1 부여."}
    ]
  });
  // --- 빛(L) — 야습 · 엘리아의 깃털 · 습격 · 음유시인:진배팍 · 궁극:진 홀리스피어 · 수호 골렘 · 파괴공작 · 경비병:트레보 · 현상금 · 타운 크라이어 ---
  C.push({
    id: 'l_night_raid', name: '야습', attr: 'L', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'G4',
    spellCats: ["광역", "공격"],
    lore: "달빛이 구름에 가려진 순간, 어둠 속에서 날아든 검격이 적진 곳곳을 동시에 파고든다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 3, "n": 2}], "text": "무작위 적 크리처 2명에게 각각 3 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 4, "n": 2}], "text": "무작위 적 크리처 2명에게 각각 4 피해."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 4, "n": 3}], "text": "무작위 적 크리처 3명에게 각각 4 피해."}
    ]
  });
  C.push({
    id: 'l_elia_feather', name: '엘리아의 깃털', attr: 'L', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '즉시', pack: 'WNB',
    spellCats: ["부활", "회복"],
    lore: "하늘에서 떨어진 새하얀 깃털 한 장. 그것이 닿은 곳에서 잃어버린 것들이 되돌아온다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "recallRandom", "n": 1}, {"op": "healHero", "v": 2}], "text": "내 묘지에서 무작위 카드 1장을 손패로 되돌리고 내 영웅 2 회복."},
      {"cost": 3, "target": "none", "eff": [{"op": "recallRandom", "n": 1}, {"op": "healHero", "v": 3}, {"op": "healAllAllyCreatures", "v": 1}], "text": "내 묘지에서 무작위 카드 1장을 손패로 되돌리고 내 영웅 3 회복, 내 크리처 모두 1 회복."},
      {"cost": 4, "target": "none", "eff": [{"op": "recallRandom", "n": 2}, {"op": "healHero", "v": 4}, {"op": "healAllAllyCreatures", "v": 2}], "text": "내 묘지에서 무작위 카드 2장을 손패로 되돌리고 내 영웅 4 회복, 내 크리처 모두 2 회복."}
    ]
  });
  C.push({
    id: 'l_raid', name: '습격', attr: 'L', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '지정', pack: 'G1',
    spellCats: ["공격"],
    lore: "빈틈을 노린 짧고 매서운 일격. 숨 돌릴 틈도 주지 않는다.",
    lv: [
      {"cost": 1, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2}], "text": "적 크리처 1명에게 2 피해."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}], "text": "적 크리처 1명에게 3 피해."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "적 크리처 1명에게 4 피해, 무작위 적 크리처 1명에게 1 피해."}
    ]
  });
  C.push({
    id: 'l_bard_jinbaepak', name: '음유시인:진배팍', attr: 'L', type: 'creature', rarity: 'hero', pack: 'G1',
    lore: "마을 광장에 서면 모두가 노래를 멈추고 귀를 기울인다. 그의 노랫가락은 지친 이를 일으켜 세운다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 4, "def": 1, "kw": [], "turnHealHero": 1, "turnHealAllAlly": 1, "entry": [{"op": "healAllAllyCreatures", "v": 2}, {"op": "addRes", "attr": "L", "v": 1}], "text": "등장: 내 크리처 모두 2 회복, 빛 +1. 매 내 턴 시작 시 아군 전체(자신 포함) 체력 +1, 내 영웅 1 회복."},
      {"cost": 4, "atk": 2, "hp": 6, "def": 1, "kw": ["mres:1"], "turnHealHero": 2, "turnHealAllAlly": 1, "entry": [{"op": "healAllAllyCreatures", "v": 3}, {"op": "buffAllAlly", "atk": 1, "hp": 1, "def": 0}, {"op": "addRes", "attr": "L", "v": 1}], "text": "마법 내성 1. 등장: 내 크리처 모두 3 회복 및 +1/+1, 빛 +1. 매 내 턴 시작 시 아군 전체(자신 포함) 체력 +1, 내 영웅 2 회복."},
      {"cost": 5, "atk": 3, "hp": 8, "def": 2, "kw": ["mres:2", "reborn:4"], "turnHealHero": 2, "turnHealAllAlly": 2, "entry": [{"op": "healAllAllyCreatures", "v": 4}, {"op": "buffAllAlly", "atk": 1, "hp": 1, "def": 0}, {"op": "grantKeywordAllAlly", "kw": "guard"}, {"op": "addRes", "attr": "L", "v": 2}], "text": "마법 내성 2, 부활 4. 등장: 내 크리처 모두 4 회복 및 +1/+1·수호 부여, 빛 +2. 매 내 턴 시작 시 아군 전체(자신 포함) 체력 +2, 내 영웅 2 회복."}
    ]
  });
  C.push({
    id: 'l_ultimate_holy_spear', name: '궁극:진 홀리스피어', attr: 'L', type: 'spell', rarity: 'legend', spellCat: '마법', castMode: '지정', pack: 'G3',
    spellCats: ["공격", "광역", "제거"],
    lore: "빛의 창이 하나로 모여 진정한 심판의 형태를 이룬다. 꿰뚫린 적은 물론, 그 뒤의 어둠까지 함께 정화된다.",
    lv: [
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}, {"op": "dmgAllEnemy", "v": 1}], "text": "적 크리처 1명을 파괴하고, 모든 적 크리처에게 1 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}, {"op": "dmgAllEnemy", "v": 2}, {"op": "dmgEnemyHero", "v": 1}], "text": "적 크리처 1명을 파괴하고, 모든 적 크리처에게 2 피해, 상대 영웅에게 1 피해."},
      {"cost": 6, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}, {"op": "dmgAllEnemy", "v": 3}, {"op": "dmgEnemyHero", "v": 2}, {"op": "healHero", "v": 3}], "text": "적 크리처 1명을 파괴하고, 모든 적 크리처에게 3 피해, 상대 영웅에게 2 피해, 내 영웅 3 회복."}
    ]
  });
  C.push({
    id: 'l_guardian_golem', name: '수호 골렘', attr: 'L', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "성문을 지키도록 빚어진 빛나는 돌 골렘. 곁에 아군이 있을 때 가장 단단해진다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 5, "def": 1, "kw": ["guard"], "turnHeal": 1, "text": "수호. 매 내 턴 시작 시 체력 1 회복."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 1, "kw": ["guard"], "turnHeal": 2, "text": "수호. 매 내 턴 시작 시 체력 2 회복."},
      {"cost": 5, "atk": 5, "hp": 9, "def": 2, "kw": ["guard"], "turnHeal": 3, "turnHealAllAlly": 1, "text": "수호. 매 내 턴 시작 시 체력 3 회복, 아군 전체(자신 포함) 체력 +1."}
    ]
  });
  C.push({
    id: 'l_sabotage', name: '파괴공작', attr: 'L', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'G3',
    spellCats: ["광역", "공격", "약화"],
    lore: "성 밑에 묻어 둔 폭약에 불이 붙는다. 우르릉— 하고 터진 틈으로 약한 적부터 무너져 내린다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "destroyWeakRandomEnemy", "maxAtk": 2}], "text": "모든 적 크리처에게 2 피해, 공격력 2 이하의 무작위 적 크리처 1명 파괴."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "destroyWeakRandomEnemy", "maxAtk": 3}], "text": "모든 적 크리처에게 3 피해, 공격력 3 이하의 무작위 적 크리처 1명 파괴."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "destroyWeakRandomEnemy", "maxAtk": 4}, {"op": "discardRandomEnemy", "n": 1}], "text": "모든 적 크리처에게 3 피해, 공격력 4 이하의 무작위 적 크리처 1명 파괴, 상대는 무작위로 손패 1장을 버립니다."}
    ]
  });
  C.push({
    id: 'l_garrison_trebo', name: '경비병:트레보', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G3',
    lore: "성문 경비병 중에서도 가장 꼼꼼한 사내. 그의 시선이 머문 적은 방어가 소용없다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 4, "def": 1, "kw": ["guard"], "ignoreDef": true, "turnEndFrontDmg": 2, "text": "수호, 방어 무시. 매 내 턴 종료 시 정면 적 크리처(없으면 적 영웅)에게 2 피해."},
      {"cost": 3, "atk": 2, "hp": 6, "def": 1, "kw": ["guard"], "ignoreDef": true, "turnEndFrontDmg": 3, "text": "수호, 방어 무시. 매 내 턴 종료 시 정면 적 크리처(없으면 적 영웅)에게 3 피해."},
      {"cost": 4, "atk": 2, "hp": 8, "def": 2, "kw": ["guard"], "ignoreDef": true, "turnEndFrontDmg": 4, "text": "수호, 방어 무시. 매 내 턴 종료 시 정면 적 크리처(없으면 적 영웅)에게 4 피해."}
    ]
  });
  C.push({
    id: 'l_bounty', name: '현상금', attr: 'L', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '지정', pack: 'G3',
    spellCats: ["공격", "제거"],
    lore: "게시판에 붙은 현상금 포스터 한 장. 누군가는 그 숫자를 보고 반드시 칼을 뽑는다.",
    lv: [
      {"cost": 1, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}], "text": "적 크리처 1명에게 4 피해."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 6}], "text": "적 크리처 1명에게 6 피해."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 8}, {"op": "dmgEnemyHero", "v": 1}], "text": "적 크리처 1명에게 8 피해, 상대 영웅에게 1 피해."}
    ]
  });
  C.push({
    id: 'l_town_crier', name: '타운 크라이어', attr: 'L', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "마을 곳곳을 돌아다니며 새 소식을 외치는 전령. 그의 외침을 들은 이들은 저마다 기지가 솟는다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "buffRandomAlly", "atk": 1, "n": 1}], "text": "등장: 무작위 아군 크리처 1명 공격력 +1."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "buffRandomAlly", "atk": 1, "hp": 1, "n": 1}], "text": "등장: 무작위 아군 크리처 1명 +1/+1."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "buffRandomAlly", "atk": 1, "hp": 1, "n": 2}], "text": "등장: 무작위 아군 크리처 2명 +1/+1."}
    ]
  });
  // --- 어둠(D) — 데빌:타카로스 · 벌거벗기기 · 군대개미 · 뱀파이어:마리카 · 마법사:스피로사 · 지옥으로의 구멍 · 제르나의 도굴꾼 · 암흑갑주 · 뱀파이어 고양이 · 불길한 표식 ---
  C.push({
    id: 'd_devil_takaros', name: '데빌:타카로스', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "등장할 때도, 쓰러질 때도 어둠을 남기는 데빌. 그가 지나간 자리에는 저주받은 카드만 쌓인다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 1, "kw": [], "entry": [{"op": "discardRandomEnemy", "n": 1}], "text": "등장: 상대는 무작위로 손패 1장을 버립니다."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 1, "kw": [], "entry": [{"op": "discardRandomEnemy", "n": 1}, {"op": "drainEnemyRes", "v": 1}], "death": [{"op": "discardRandomEnemy", "n": 1}], "text": "등장: 상대는 무작위로 손패 1장을 버립니다, 상대의 가장 많은 자원 -1. 유언: 상대는 무작위로 손패 1장을 버립니다."},
      {"cost": 5, "atk": 6, "hp": 8, "def": 2, "kw": ["pierce"], "entry": [{"op": "discardRandomEnemy", "n": 2}, {"op": "drainEnemyRes", "v": 1}], "death": [{"op": "discardRandomEnemy", "n": 2}], "text": "관통. 등장: 상대는 무작위로 손패 2장을 버립니다, 상대의 가장 많은 자원 -1. 유언: 상대는 무작위로 손패 2장을 버립니다."}
    ]
  });
  C.push({
    id: 'd_strip', name: '벌거벗기기', attr: 'D', type: 'spell', rarity: 'epic', spellCat: '저주', castMode: '지정', pack: 'G4',
    spellCats: ["약화", "제거"],
    lore: "갑옷도, 위엄도, 힘도 모두 벗겨 낸다. 알몸이 된 적은 볼품없는 작은 개구리일 뿐이다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}, {"op": "addRes", "attr": "D", "v": 1}], "text": "적 크리처 1명을 개구리(1/1)로 변신시키고(능력·키워드 제거), 어둠 +1."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}, {"op": "addRes", "attr": "D", "v": 2}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "적 크리처 1명을 개구리(1/1)로 변신시키고, 어둠 +2, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}, {"op": "addRes", "attr": "D", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}, {"op": "discardRandomEnemy", "n": 1}], "text": "적 크리처 1명을 개구리(1/1)로 변신시키고, 어둠 +2, 무작위 적 크리처 1명에게 2 피해, 상대는 무작위로 손패 1장을 버립니다."}
    ]
  });
  C.push({
    id: 'd_army_ant', name: '군대개미', attr: 'D', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "거대한 군대개미 병정. 동료가 모일수록 무리가 더 사나워진다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": [], "text": "—"},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 1}], "text": "등장: 내 크리처 모두 공격력 +1."}
    ]
  });
  C.push({
    id: 'd_vampire_marika', name: '뱀파이어:마리카', attr: 'D', type: 'creature', rarity: 'hero', pack: 'G1',
    lore: "장밋빛 미소로 적을 불러들여, 눈 깜짝할 사이에 피를 빗어낸다. 그녀에게 홀린 이는 다시 돌아오지 못한다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 1, "kw": ["vamp"], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 1}], "text": "흡혈. 등장: 공격력 1 이하의 무작위 적 크리처 1명 파괴."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 1, "kw": ["vamp", "rush"], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 2}, {"op": "addRes", "attr": "D", "v": 1}], "text": "흡혈, 속공. 등장: 공격력 2 이하의 무작위 적 크리처 1명 파괴, 어둠 +1."},
      {"cost": 5, "atk": 6, "hp": 8, "def": 2, "kw": ["vamp", "rush", "pierce"], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 3}, {"op": "addRes", "attr": "D", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1, "def": 0}], "text": "흡혈, 속공, 관통. 등장: 공격력 3 이하의 무작위 적 크리처 1명 파괴, 어둠 +2, 내 크리처 모두 +1/+1."}
    ]
  });
  C.push({
    id: 'd_mage_spirosa', name: '마법사:스피로사', attr: 'D', type: 'creature', rarity: 'legend', pack: 'G3',
    lore: "무덤가에 서서 지팡이를 흔들면 흙 속에서 망자들이 기어 나온다. 그녀에게 죽음은 끝이 아니라 시작이다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 1, "kw": [], "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "summonToken", "token": "tok_undead1", "count": 1}], "text": "등장: 빈 칸에 망자(3/3) 1명 소환. 매 내 턴 시작 시 어둠 +1."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": [], "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "summonToken", "token": "tok_undead1", "count": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "등장: 빈 칸에 망자(3/3) 1명 소환, 어둠 +1. 매 내 턴 시작 시 어둠 +1."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 2, "kw": ["mres:1"], "turnRes": {"attr": "D", "v": 2}, "entry": [{"op": "summonToken", "token": "tok_undead1", "count": 2}, {"op": "addRes", "attr": "D", "v": 1}], "text": "마법 내성 1. 등장: 빈 칸에 망자(3/3) 2명 소환, 어둠 +1. 매 내 턴 시작 시 어둠 +2."}
    ]
  });
  C.push({
    id: 'd_hell_hole', name: '지옥으로의 구멍', attr: 'D', type: 'spell', rarity: 'legend', spellCat: '저주', castMode: '지정', pack: 'G3',
    spellCats: ["제거", "공격", "광역"],
    lore: "발밑에 검은 구멍이 쩌억 벌어지더니, 지정된 적을 통째로 삼켜 버린다. 그 여파가 주변까지 번진다.",
    lv: [
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}, {"op": "dmgRandomEnemy", "v": 2, "n": 2}], "text": "적 크리처 1명을 파괴하고, 무작위 적 크리처 2명에게 각각 2 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}, {"op": "dmgRandomEnemy", "v": 3, "n": 2}, {"op": "addRes", "attr": "D", "v": 1}], "text": "적 크리처 1명을 파괴하고, 무작위 적 크리처 2명에게 각각 3 피해, 어둠 +1."},
      {"cost": 6, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}, {"op": "dmgRandomEnemy", "v": 3, "n": 3}, {"op": "dmgEnemyHero", "v": 2}, {"op": "addRes", "attr": "D", "v": 1}], "text": "적 크리처 1명을 파괴하고, 무작위 적 크리처 3명에게 각각 3 피해, 상대 영웅에게 2 피해, 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_grave_robber', name: '제르나의 도굴꾼', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "무덤을 뒤지는 데는 이보다 노련한 자가 없다. 묘지가 깊어질수록 손에 쥔 단검도 더 매서워진다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 2, "def": 0, "kw": [], "atkPerGrave": {"per": 1, "cap": 2}, "text": "매 내 턴 시작 시 내 묘지의 크리처 1장당 공격력 +1 (최대 +2)."},
      {"cost": 3, "atk": 4, "hp": 3, "def": 0, "kw": ["rush"], "atkPerGrave": {"per": 1, "cap": 3}, "text": "속공. 매 내 턴 시작 시 내 묘지의 크리처 1장당 공격력 +1 (최대 +3)."},
      {"cost": 4, "atk": 5, "hp": 4, "def": 1, "kw": ["rush"], "atkPerGrave": {"per": 1, "cap": 5}, "entry": [{"op": "recallRandom", "n": 1}], "text": "속공. 등장: 내 묘지에서 무작위 카드 1장을 손패로 되돌립니다. 매 내 턴 시작 시 내 묘지의 크리처 1장당 공격력 +1 (최대 +5)."}
    ]
  });
  C.push({
    id: 'd_dark_armor', name: '암흑갑주', attr: 'D', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '지정', pack: 'G1',
    spellCats: ["강화", "회복"],
    lore: "그늘이 갑옷처럼 아군을 감싼다. 어둠은 적의 칼날을 삼키고, 그 안의 이는 오히려 더 단단해진다.",
    lv: [
      {"cost": 1, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 0, "hp": 0, "def": 2}, {"op": "addRes", "attr": "D", "v": 1}], "text": "아군 크리처 1명 방어력 +2, 어둠 +1."},
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 0, "hp": 1, "def": 3}, {"op": "regenChosen", "v": 1}], "text": "아군 크리처 1명 방어력 +3, 체력 +1, 재생 1 부여."},
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 0, "hp": 2, "def": 4}, {"op": "mresChosen", "v": 2}, {"op": "addRes", "attr": "D", "v": 1}], "text": "아군 크리처 1명 방어력 +4, 체력 +2, 마법 내성 2 부여, 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_vampire_cat', name: '뱀파이어 고양이', attr: 'D', type: 'creature', rarity: 'common', pack: 'G3',
    lore: "달빛 아래에서 눈이 붉게 빛나는 작은 고양이. 귀여운 척 다가와 앙— 하고 피를 빨아먹는다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 1, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 2, "atk": 3, "hp": 2, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 3, "atk": 4, "hp": 3, "def": 0, "kw": ["rush", "vamp"], "text": "속공, 흡혈."}
    ]
  });
  C.push({
    id: 'd_ominous_mark', name: '불길한 표식', attr: 'D', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "밤마다 문 앞에 그려지는 검은 표식. 그것이 보이면 어둠이 한 걸음 더 가까이 다가온다.",
    lv: [
      {"cost": 1, "atk": 0, "hp": 2, "def": 0, "kw": ["guard"], "death": [{"op": "addRes", "attr": "D", "v": 1}], "text": "수호. 유언: 어둠 +1."},
      {"cost": 1, "atk": 0, "hp": 3, "def": 0, "kw": ["guard"], "death": [{"op": "addRes", "attr": "D", "v": 1}, {"op": "dmgEnemyHero", "v": 1}], "text": "수호. 유언: 어둠 +1, 상대 영웅에게 1 피해."},
      {"cost": 2, "atk": 0, "hp": 4, "def": 1, "kw": ["guard"], "death": [{"op": "addRes", "attr": "D", "v": 2}, {"op": "dmgEnemyHero", "v": 1}], "text": "수호. 유언: 어둠 +2, 상대 영웅에게 1 피해."}
    ]
  });
  // --- 자연(N) — 초식동물 사냥 · 투망거미 · 살쾡이 · 악토테리움 · 그랜드엘프 · 호랑이 · 퇴화 · 하이에나 왕 · 코끼리 · 반시 뱀 ---
  C.push({
    id: 'n_herbivore_hunt', name: '초식동물 사냥', attr: 'N', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '지정', pack: 'WNB',
    spellCats: ["공격"],
    lore: "온순한 초식동물일수록 잡기 쉽다. 사냥꾼의 창은 약한 목덜미를 정확히 노린다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}], "text": "적 크리처 1명에게 4 피해."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5}], "text": "적 크리처 1명에게 5 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 7}], "text": "적 크리처 1명에게 7 피해."}
    ]
  });
  C.push({
    id: 'n_net_spider', name: '투망거미', attr: 'N', type: 'creature', rarity: 'rare', pack: 'WNB',
    lore: "끈적한 거미줄을 쳐 적을 꼼짝 못 하게 묶는 거대 거미. 몸집만큼이나 끈질기다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 5, "def": 1, "kw": ["guard"], "poisonThorns": 1, "text": "수호. 이 크리처를 공격한 적에게 독 1을 부여한다."},
      {"cost": 4, "atk": 2, "hp": 7, "def": 1, "kw": ["guard"], "poisonThorns": 2, "text": "수호. 이 크리처를 공격한 적에게 독 2를 부여한다."},
      {"cost": 5, "atk": 3, "hp": 9, "def": 2, "kw": ["guard"], "poisonThorns": 3, "text": "수호. 이 크리처를 공격한 적에게 독 3을 부여한다."}
    ]
  });
  C.push({
    id: 'n_wildcat', name: '살쾡이', attr: 'N', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "풀숲 사이를 나는 듯이 달리는 작은 야생 고양이. 민첩한 발이 무기다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 3, "atk": 5, "hp": 4, "def": 0, "kw": ["rush"], "text": "속공."}
    ]
  });
  C.push({
    id: 'n_acroterium', name: '악토테리움', attr: 'N', type: 'creature', rarity: 'hero', pack: 'G3',
    lore: "초원을 울리며 걸어 다니던 거대한 짐승. 그 발자국 앞에서는 누구도 길을 막지 못한다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 8, "def": 1, "kw": ["guard"], "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "수호. 등장: 모든 적 크리처에게 1 피해."},
      {"cost": 5, "atk": 6, "hp": 11, "def": 2, "kw": ["guard", "pierce"], "entry": [{"op": "dmgAllEnemy", "v": 1}, {"op": "addRes", "attr": "N", "v": 1}], "text": "수호, 관통. 등장: 모든 적 크리처에게 1 피해, 자연 +1."},
      {"cost": 6, "atk": 8, "hp": 14, "def": 2, "kw": ["guard", "pierce", "mres:2"], "entry": [{"op": "dmgAllEnemy", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1, "def": 0}, {"op": "addRes", "attr": "N", "v": 1}], "text": "수호, 관통, 마법 내성 2. 등장: 모든 적 크리처에게 2 피해, 내 크리처 모두 +1/+1, 자연 +1."}
    ]
  });
  C.push({
    id: 'n_grandelf', name: '그랜드엘프', attr: 'N', type: 'creature', rarity: 'legend', pack: 'G3',
    lore: "숲의 오랜 주인인 그랜드엘프. 활시위를 당기기 전에 꺾인 나뭇가지 하나를 주워 아군에게 건네는 다정함도 지녔다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 1, "kw": [], "turnHeal": 2, "text": "매 내 턴 시작 시 체력 2 회복."},
      {"cost": 3, "atk": 3, "hp": 6, "def": 1, "kw": ["mres:1"], "turnHeal": 2, "turnRes": {"attr": "N", "v": 1}, "text": "마법 내성 1. 매 내 턴 시작 시 체력 2 회복, 자연 +1."},
      {"cost": 4, "atk": 4, "hp": 8, "def": 2, "kw": ["mres:2"], "turnHeal": 3, "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "summonToken", "token": "tok_elf", "count": 1}], "text": "마법 내성 2. 등장: 빈 칸에 엘프(1/3) 1명 소환. 매 내 턴 시작 시 체력 3 회복, 자연 +1."}
    ]
  });
  C.push({
    id: 'n_tiger', name: '호랑이', attr: 'N', type: 'creature', rarity: 'epic', pack: 'WNB',
    lore: "풀숲이 갈라지며 호랑이가 뛰어나온다. 한 번 눈이 마주치면 도망칠 틈도 없다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": ["rush", "pierce"], "text": "속공, 관통."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 1, "kw": ["rush", "pierce"], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 2}], "text": "속공, 관통. 등장: 무작위 적 크리처 2명에게 각각 2 피해."},
      {"cost": 5, "atk": 6, "hp": 9, "def": 1, "kw": ["rush", "pierce"], "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 0, "def": 0}], "text": "속공, 관통. 등장: 무작위 적 크리처 2명에게 각각 3 피해, 내 크리처 모두 공격력 +1."}
    ]
  });
  C.push({
    id: 'n_degeneration', name: '퇴화', attr: 'N', type: 'spell', rarity: 'epic', spellCat: '약화', castMode: '즉시', pack: 'G4',
    spellCats: ["약화", "광역"],
    lore: "자연의 축복이 빠져나가며 적들이 하나둘 본래의 볼품없는 모습으로 되돌아간다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 1}, {"op": "poisonAllEnemy", "v": 1}], "text": "모든 적 크리처에게 1 피해와 독 1."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "poisonAllEnemy", "v": 1}, {"op": "destroyWeakRandomEnemy", "maxAtk": 2}], "text": "모든 적 크리처에게 2 피해와 독 1, 공격력 2 이하의 무작위 적 크리처 1명 파괴."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "poisonAllEnemy", "v": 2}, {"op": "destroyWeakRandomEnemy", "maxAtk": 3}], "text": "모든 적 크리처에게 2 피해와 독 2, 공격력 3 이하의 무작위 적 크리처 1명 파괴."}
    ]
  });
  C.push({
    id: 'n_hyena_king', name: '하이에나 왕', attr: 'N', type: 'creature', rarity: 'rare', pack: 'WNB',
    lore: "무리의 맨 앞에 선 하이에나 왕. 녀석이 웃음을 터뜨리면 주변 하이에나들도 우르르 달려든다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "turnAtkGrow": 1, "attackBuff": {"atk": 1}, "text": "매 내 턴 시작 시 공격력 +1. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "turnAtkGrow": 1, "attackBuff": {"atk": 1}, "text": "매 내 턴 시작 시 공격력 +1. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 1, "kw": ["rush"], "turnAtkGrow": 1, "attackBuff": {"atk": 1, "hp": 1}, "text": "속공. 매 내 턴 시작 시 공격력 +1. 공격할 때마다 다른 아군 크리처 +1/+1."}
    ]
  });
  C.push({
    id: 'n_elephant', name: '코끼리', attr: 'N', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "온순하지만 성난 코끼리는 나무도 뽑아 버린다. 아군 앞에 서면 그 자체가 성벽이 된다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 4, "def": 0, "kw": ["guard"], "text": "수호."},
      {"cost": 3, "atk": 2, "hp": 6, "def": 1, "kw": ["guard"], "text": "수호."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 1, "kw": ["guard"], "text": "수호."}
    ]
  });
  C.push({
    id: 'n_basilisk', name: '반시 뱀', attr: 'N', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "마주친 이를 돌로 굳게 만드는 전설의 뱀. 아직 새끼지만 그 눈빛만큼은 이미 위험하다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 3, "def": 0, "kw": [], "turnEndFrontDmg": 1, "text": "매 내 턴 종료 시 정면 적 크리처(없으면 적 영웅)에게 1 피해."},
      {"cost": 2, "atk": 1, "hp": 5, "def": 0, "kw": [], "turnEndFrontDmg": 1, "text": "매 내 턴 종료 시 정면 적 크리처(없으면 적 영웅)에게 1 피해."},
      {"cost": 3, "atk": 2, "hp": 7, "def": 0, "kw": [], "turnEndFrontDmg": 2, "text": "매 내 턴 종료 시 정면 적 크리처(없으면 적 영웅)에게 2 피해."}
    ]
  });
  // ============ ⚡ v82 원작 G3·G4 확장팩 대표 카드 10장 (564 → 574장 · 2D 마비노기 애니풍) ============
  // 구성: 속성별 2장(G2·M2·L2·D2·N2) · 크리처 7 + 주문 3 · 신화 2 · 전설 3 · 영웅급 5 — 모두 v82 신규 메커니즘(ambush 매복 / fieldAura 필드 결계) 사용
  // ① 매복(ambush): 소환한 턴에 맞은편 레인이 비어 있으면 그 턴 즉시 1회 기습 공격 (인접 수호가 대신 맞을 수 있음 · 기습 후 그 턴 재공격 없음)
  // ② 필드 결계(fieldAura): 시전/소환 시 3턴간 전장 상단 배지 표시 · 매 턴 시작 시 1회 발동 — storm_sea(전체 1 피해) · holy_ward(시전자 아군 1 회복) · abyss_mist(시전자 어둠·마법 주문 피해 +1)
  // 신규 op·토큰 없음 — 기존 op(healHero·healAllAllyCreatures·cleanseAllAlly·dmgRandomEnemy·dmgAllEnemy·addRes) + 기존 패시브(turnRes·spellTrigger·poisonStrike)만 사용
  C.push({
    id: 'g_warhound_scout', name: '전장의 척후견', attr: 'G', type: 'creature', rarity: 'epic', pack: 'G34',
    lore: "천년전쟁의 황무지를 누비는 척후견. 적진의 빈틈을 코로 맡아 단숨에 달려든다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 1, "def": 0, "kw": ["ambush"], "text": "매복 — 맞은편 레인이 비어 있으면 소환한 턴 즉시 기습 공격."},
      {"cost": 3, "atk": 4, "hp": 2, "def": 0, "kw": ["ambush"], "text": "매복 — 맞은편 레인이 비어 있으면 소환한 턴 즉시 기습 공격."},
      {"cost": 4, "atk": 6, "hp": 3, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "매복. 등장: 골드 +1."}
    ]
  });
  C.push({
    id: 'g_storm_sea_edict', name: '폭풍의 해역', attr: 'G', type: 'spell', rarity: 'legend', spellCat: '마법', castMode: '즉시', spellCats: ["광역", "공격"], pack: 'G34',
    fieldAura: 'storm_sea',
    lore: "천년전쟁의 바다에 폭풍이 불어온다. 소용돌이에 휩쓸린 배도, 그 위의 병사도 남지 않는다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [], "text": "3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 1}], "text": "모든 적 크리처에게 1 피해. 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}], "text": "모든 적 크리처에게 2 피해. 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."}
    ]
  });
  C.push({
    id: 'm_elder_sage_of_ages', name: '천년의 대현자', attr: 'M', type: 'creature', rarity: 'hero', pack: 'G34',
    lore: "천년전쟁의 시작과 끝을 지켜본 마도사. 그의 지팡이가 빛나면 전장의 빈틈이 저절로 드러난다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 3, "def": 0, "kw": ["ambush"], "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "매복. 등장: 마나 +1. 매 내 턴 시작 시 마나 +1."},
      {"cost": 4, "atk": 4, "hp": 4, "def": 0, "kw": ["ambush"], "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "매복. 등장: 마나 +1. 매 내 턴 시작 시 마나 +1."},
      {"cost": 5, "atk": 6, "hp": 5, "def": 1, "kw": ["ambush"], "turnRes": {"attr": "M", "v": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "매복. 등장: 마나 +2. 매 내 턴 시작 시 마나 +2."}
    ]
  });
  C.push({
    id: 'm_arcane_scout_drone', name: '마력 정찰기', attr: 'M', type: 'creature', rarity: 'epic', pack: 'G34',
    lore: "마법진으로 띄운 작은 정찰 정령. 적진의 빈 레인을 찾아내는 즉시 주인에게 길을 알려 준다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 2, "def": 0, "kw": ["ambush"], "text": "매복 — 맞은편 레인이 비어 있으면 소환한 턴 즉시 기습 공격."},
      {"cost": 3, "atk": 3, "hp": 3, "def": 0, "kw": ["ambush"], "spellTrigger": {"res": 1}, "text": "매복. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 4, "atk": 5, "hp": 4, "def": 0, "kw": ["ambush"], "spellTrigger": {"res": 1}, "text": "매복. 내가 주문을 시전할 때마다 마나 +1."}
    ]
  });
  C.push({
    id: 'l_radiant_ward_knight', name: '성광의 결계기사', attr: 'L', type: 'creature', rarity: 'hero', pack: 'G34',
    fieldAura: 'holy_ward',
    lore: "빛과 어둠의 경계를 지키는 성기사. 방패를 땅에 꽂으면 성광의 돔이 전장을 감싼다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 5, "def": 0, "kw": ["guard"], "text": "수호. 등장: 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 1, "kw": ["guard"], "text": "수호. 등장: 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 5, "atk": 4, "hp": 9, "def": 1, "kw": ["guard", "mres:1"], "text": "수호, 마법 내성 1. 등장: 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'l_holy_ward_prayer', name: '성광의 기도', attr: 'L', type: 'spell', rarity: 'epic', spellCat: '강화', castMode: '즉시', spellCats: ["회복", "강화"], pack: 'G34',
    fieldAura: 'holy_ward',
    lore: "두 손을 모아 성광에 기도하면, 빛의 돔이 아군을 감싸 상처를 씻어 낸다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "healHero", "v": 2}], "text": "내 영웅 2 회복. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 3, "target": "none", "eff": [{"op": "healHero", "v": 3}, {"op": "healAllAllyCreatures", "v": 1}], "text": "내 영웅 3 회복, 내 크리처 모두 1 회복. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 4, "target": "none", "eff": [{"op": "healHero", "v": 4}, {"op": "healAllAllyCreatures", "v": 2}, {"op": "cleanseAllAlly"}], "text": "내 영웅 4 회복, 내 크리처 모두 2 회복 및 독 정화. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'd_abyss_mist_witch', name: '심연의 안개술사', attr: 'D', type: 'creature', rarity: 'legend', pack: 'G34',
    fieldAura: 'abyss_mist',
    lore: "보랏빛 안개 속에서 나타나는 마녀. 안개가 깔리면 어둠과 마법의 주문이 한층 날카로워진다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 2, "def": 0, "kw": ["ambush"], "text": "매복. 등장: 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."},
      {"cost": 4, "atk": 4, "hp": 3, "def": 0, "kw": ["ambush"], "text": "매복. 등장: 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."},
      {"cost": 5, "atk": 5, "hp": 4, "def": 0, "kw": ["ambush"], "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "매복. 등장: 무작위 적 크리처 1명에게 1 피해, 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."}
    ]
  });
  C.push({
    id: 'd_abyss_mist_spell', name: '심연의 안개', attr: 'D', type: 'spell', rarity: 'epic', spellCat: '저주', castMode: '즉시', spellCats: ["약화", "공격"], pack: 'G34',
    fieldAura: 'abyss_mist',
    lore: "짙은 보랏빛 안개가 전장을 삼킨다. 안개 속에서 부르는 주문은 어둠과 마법의 힘을 더한다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "무작위 적 크리처 1명에게 1 피해. 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."},
      {"cost": 3, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "무작위 적 크리처 1명에게 2 피해. 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 2, "n": 2}], "text": "무작위 적 크리처 2명에게 2 피해. 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."}
    ]
  });
  C.push({
    id: 'n_sanctuary_grove_keeper', name: '성역의 숲지기', attr: 'N', type: 'creature', rarity: 'legend', pack: 'G34',
    fieldAura: 'holy_ward',
    lore: "성역의 숲을 지키는 수호 정령. 발자국마다 성광이 번져 아군의 상처를 감싼다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": ["ambush"], "entry": [{"op": "healHero", "v": 2}], "text": "매복. 등장: 내 영웅 2 회복, 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 0, "kw": ["ambush"], "entry": [{"op": "healHero", "v": 3}], "text": "매복. 등장: 내 영웅 3 회복, 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": ["ambush"], "entry": [{"op": "healHero", "v": 4}, {"op": "healAllAllyCreatures", "v": 2}], "text": "매복. 등장: 내 영웅 4 회복, 내 크리처 모두 2 회복, 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'n_forest_ambusher', name: '숲의 매복자', attr: 'N', type: 'creature', rarity: 'epic', pack: 'G34',
    lore: "나뭇잎과 덩굴 사이에 숨어 기회를 노리는 정찰 궁수. 빈 레인에 내려서는 순간 화살이 먼저 날아든다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 1, "def": 0, "kw": ["ambush"], "text": "매복 — 맞은편 레인이 비어 있으면 소환한 턴 즉시 기습 공격."},
      {"cost": 2, "atk": 3, "hp": 2, "def": 0, "kw": ["ambush"], "text": "매복 — 맞은편 레인이 비어 있으면 소환한 턴 즉시 기습 공격."},
      {"cost": 3, "atk": 4, "hp": 3, "def": 0, "kw": ["ambush"], "poisonStrike": 1, "text": "매복. 공격한 대상에게 독 1 부여."}
    ]
  });
  // ============ 🃏 v83 일일 50장 추가 (574 → 624장 · 2D 마비노기 애니풍) ============
  // 구성: 미사용 원작 위키 카드에서 새로 설계한 50장 — 속성별 10장 (G10·M10·L10·D10·N10)
  // 희귀도: 신화 5 · 전설 7 · 영웅급 13 · 희귀 13 · 일반 12 · 크리처 36 + 주문 14 · 전체 데이터는 work/v83_art/v83_cards_50.json
  // 신규 엔진 훅·토큰 없음 — 기존 op 19종 + 기존 패시브 훅(atkPerGrave·attackBuff·ignoreDef·onEnemyDeath·poisonStrike·spellReflect·spellTrigger·thorns·turnEndFrontDmg·turnHealHero·turnHpGrow·turnRandomEnemy·turnRes) + 기존 토큰(tok_frog·tok_goblin·tok_guard·tok_guard2·tok_guard3·tok_skeleton2·tok_slime·tok_wraith)만 사용
  // v82 메커니즘 반영: 매복(ambush) 5장 · 필드 결계(fieldAura) 5장 (m_tsunami=storm_sea, l_inn=holy_ward, d_grudge_grave=abyss_mist, d_plague=abyss_mist, n_altar_of_abundance=holy_ward)
  // --- 골드(G) — 드워프 영웅 · 적자생존 · 황금상자 열기 · 내분 · 팔아넘기기 · 동전 던지기 · 고블린 마을 · 고블린 스프린터 · 머드 상인 · 혼돈의 제단 ---
  C.push({
    id: 'g_dwarf_hero', name: '드워프 영웅', attr: 'G', type: 'creature', rarity: 'hero', pack: 'WNB',
    lore: "드워프의 전설적인 영웅. 그의 망치가 울리면 황금 경비병들이 곧바로 달려 나온다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 8, "def": 0, "kw": ["guard"], "entry": [{"op": "summonToken", "token": "tok_guard2", "count": 1}, {"op": "addRes", "attr": "G", "v": 2}], "text": "수호. 등장: 빈 칸에 경비병(2/2, 수호) 1명 소환, 골드 +2."},
      {"cost": 5, "atk": 6, "hp": 11, "def": 1, "kw": ["guard"], "attackBuff": {"atk": 1}, "entry": [{"op": "summonToken", "token": "tok_guard3", "count": 1}, {"op": "addRes", "attr": "G", "v": 2}], "text": "수호. 등장: 빈 칸에 황금 경비병(3/3, 수호) 1명 소환, 골드 +2. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 6, "atk": 8, "hp": 14, "def": 1, "kw": ["guard"], "attackBuff": {"atk": 1}, "entry": [{"op": "summonToken", "token": "tok_guard3", "count": 1}, {"op": "addRes", "attr": "G", "v": 3}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "수호. 등장: 빈 칸에 황금 경비병(3/3, 수호) 1명 소환, 골드 +3, 내 크리처 모두 +1/+1. 공격할 때마다 다른 아군 크리처 공격력 +1."}
    ]
  });
  C.push({
    id: 'g_survival_of_fittest', name: '적자생존', attr: 'G', type: 'spell', rarity: 'legend', spellCat: '마법', castMode: '즉시', pack: 'G4',
    spellCats: ["광역", "공격", "강화"],
    lore: "살아남는 자만이 강해진다. 황금빛 폭풍이 깔끔하게 약한 쪽을 정리해 준다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "모든 적 크리처에게 2 피해. 내 크리처 모두 +1/+1."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "buffAllAlly", "atk": 1, "hp": 2}], "text": "모든 적 크리처에게 3 피해. 내 크리처 모두 +1/+2."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}, {"op": "buffAllAlly", "atk": 2, "hp": 2}], "text": "모든 적 크리처에게 4 피해. 내 크리처 모두 +2/+2."}
    ]
  });
  C.push({
    id: 'g_open_golden_chest', name: '황금상자 열기', attr: 'G', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'WNB',
    spellCats: ["자원", "강화"],
    lore: "상자를 열면 안에서 황금 경비병이 튀어나온다. 귀여운 깜짝 선물이다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "summonToken", "token": "tok_guard", "count": 1}, {"op": "addRes", "attr": "G", "v": 1}], "text": "빈 칸에 경비병(1/2, 수호) 1명 소환, 골드 +1."},
      {"cost": 3, "target": "none", "eff": [{"op": "summonToken", "token": "tok_guard2", "count": 1}, {"op": "addRes", "attr": "G", "v": 1}], "text": "빈 칸에 경비병(2/2, 수호) 1명 소환, 골드 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "summonToken", "token": "tok_guard3", "count": 1}, {"op": "addRes", "attr": "G", "v": 2}], "text": "빈 칸에 황금 경비병(3/3, 수호) 1명 소환, 골드 +2."}
    ]
  });
  C.push({
    id: 'g_infighting', name: '내분', attr: 'G', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'G2',
    spellCats: ["제거", "광역", "공격"],
    lore: "적의 가장 강한 자가 먼저 아군을 물어뜯는다. 내분은 언제나 깔끔하게 끝난다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "destroyStrongestEnemy"}, {"op": "dmgAllEnemy", "v": 1}], "text": "가장 공격력이 높은 적 크리처 1명을 파괴하고, 모든 적 크리처에게 1 피해."},
      {"cost": 5, "target": "none", "eff": [{"op": "destroyStrongestEnemy"}, {"op": "dmgAllEnemy", "v": 2}], "text": "가장 공격력이 높은 적 크리처 1명을 파괴하고, 모든 적 크리처에게 2 피해."},
      {"cost": 6, "target": "none", "eff": [{"op": "destroyStrongestEnemy"}, {"op": "dmgAllEnemy", "v": 3}], "text": "가장 공격력이 높은 적 크리처 1명을 파괴하고, 모든 적 크리처에게 3 피해."}
    ]
  });
  C.push({
    id: 'g_sell_off', name: '팔아넘기기', attr: 'G', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '지정', pack: 'G4',
    spellCats: ["자원", "제거"],
    lore: "전우를 금화로 바꾸는 냉정한 거래. 웃는 얼굴이 제일 무섭다.",
    lv: [
      {"cost": 1, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "addRes", "attr": "G", "v": 3}], "text": "지정한 아군 크리처 1명을 적에게 팔아넘기고 골드 +3."},
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "addRes", "attr": "G", "v": 4}], "text": "지정한 아군 크리처 1명을 적에게 팔아넘기고 골드 +4."},
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "addRes", "attr": "G", "v": 5}], "text": "지정한 아군 크리처 1명을 적에게 팔아넘기고 골드 +5."}
    ]
  });
  C.push({
    id: 'g_coin_toss', name: '동전 던지기', attr: 'G', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '즉시', pack: 'G2',
    spellCats: ["공격", "자원"],
    lore: "앞면이든 뒷면이든 누군가는 아프다. 도박은 항상 그렇다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "dmgEnemyHero", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "상대 영웅에게 2 피해, 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 3, "target": "none", "eff": [{"op": "dmgEnemyHero", "v": 3}, {"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "상대 영웅에게 3 피해, 무작위 적 크리처 1명에게 3 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgEnemyHero", "v": 4}, {"op": "dmgRandomEnemy", "v": 4, "n": 1}], "text": "상대 영웅에게 4 피해, 무작위 적 크리처 1명에게 4 피해."}
    ]
  });
  C.push({
    id: 'g_goblin_village', name: '고블린 마을', attr: 'G', type: 'creature', rarity: 'rare', pack: 'G2',
    lore: "고블린들이 모여 동네를 이뤘다. 매일 아침마다 골드가 하나씩 굴러 들어온다.",
    lv: [
      {"cost": 3, "atk": 0, "hp": 5, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 1}], "text": "등장: 빈 칸에 고블린(1/1) 1명 소환. 매 내 턴 시작 시 골드 +1."},
      {"cost": 4, "atk": 0, "hp": 8, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 2}], "text": "등장: 빈 칸에 고블린(1/1) 2명 소환. 매 내 턴 시작 시 골드 +1."},
      {"cost": 5, "atk": 0, "hp": 11, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 2}, "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 2}], "text": "등장: 빈 칸에 고블린(1/1) 2명 소환. 매 내 턴 시작 시 골드 +2."}
    ]
  });
  C.push({
    id: 'g_goblin_sprinter', name: '고블린 스프린터', attr: 'G', type: 'creature', rarity: 'common', pack: 'G4',
    lore: "빠르기 하나는 일품인 고블린. 3턴만 지나면 녀석도 지칠 텐데, 그 전에 끝내면 된다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 2, "atk": 3, "hp": 4, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 3, "atk": 5, "hp": 6, "def": 0, "kw": ["rush"], "text": "속공."}
    ]
  });
  C.push({
    id: 'g_mud_merchant', name: '머드 상인', attr: 'G', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "머드족 상인은 어디서든 장사가 된다. 웃으며 동전을 받고 웃으며 떠난다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 골드 +1."},
      {"cost": 3, "atk": 3, "hp": 6, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 골드 +1."},
      {"cost": 4, "atk": 4, "hp": 8, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 2}], "text": "등장: 골드 +2."}
    ]
  });
  C.push({
    id: 'g_chaos_altar', name: '혼돈의 제단', attr: 'G', type: 'creature', rarity: 'common', pack: 'G4',
    lore: "제단 위의 불똥은 매번 엉뚱한 곳에 떨어진다. 누가 맞을지는 아무도 모른다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 6, "def": 0, "kw": [], "turnRandomEnemy": 1, "text": "매 내 턴 시작 시 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 3, "atk": 0, "hp": 9, "def": 0, "kw": [], "turnRandomEnemy": 2, "text": "매 내 턴 시작 시 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 4, "atk": 0, "hp": 12, "def": 0, "kw": [], "turnRandomEnemy": 2, "text": "매 내 턴 시작 시 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  // --- 마나(M) — 지혜의 골렘 · 쓰나미 · 마술사:쥬르 · 갑옷의 정령 · 기사의 환영 · 마녀의 환영 · 돌고래:리아 · 제비 · 소환취소 · 도플갱어 트라우마 ---
  C.push({
    id: 'm_wisdom_golem', name: '지혜의 골렘', attr: 'M', type: 'creature', rarity: 'hero', pack: 'G3',
    lore: "지혜의 골렘이 손가락을 움직일 때마다 마력이 샘처럼 솟아오른다. 주문을 외울수록 마나는 더 불어난다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 6, "def": 1, "kw": [], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"res": 1}, "text": "매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 5, "atk": 5, "hp": 8, "def": 1, "kw": [], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 6, "atk": 7, "hp": 11, "def": 2, "kw": [], "turnRes": {"attr": "M", "v": 2}, "spellTrigger": {"res": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "등장: 마나 +2. 매 내 턴 시작 시 마나 +2. 내가 주문을 시전할 때마다 마나 +2."}
    ]
  });
  C.push({
    id: 'm_tsunami', name: '쓰나미', attr: 'M', type: 'spell', rarity: 'legend', spellCat: '마법', castMode: '즉시', pack: 'G1',
    spellCats: ["광역", "공격", "회복"],
    fieldAura: 'storm_sea',
    lore: "하늘 높이 솟은 파도가 전장을 삼킨다. 파도가 빠져나간 자리에는 폭풍의 해역이 남는다.",
    lv: [
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "healAllAllyCreatures", "v": 2}], "text": "모든 적 크리처에게 3 피해, 내 크리처 모두 2 회복. 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}, {"op": "healAllAllyCreatures", "v": 3}], "text": "모든 적 크리처에게 4 피해, 내 크리처 모두 3 회복. 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."},
      {"cost": 7, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 5}, {"op": "healAllAllyCreatures", "v": 4}], "text": "모든 적 크리처에게 5 피해, 내 크리처 모두 4 회복. 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."}
    ]
  });
  C.push({
    id: 'm_mage_jure', name: '마술사:쥬르', attr: 'M', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "상자 뚜껑을 열면 슬라임이 튀어나온다. 정말로 마술인지는 묻지 말자.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": [], "spellTrigger": {"res": 1}, "entry": [{"op": "summonToken", "token": "tok_slime", "count": 1}], "text": "등장: 마술 상자에서 슬라임(1/1) 1마리 소환. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 0, "kw": [], "spellTrigger": {"res": 1}, "entry": [{"op": "summonToken", "token": "tok_slime", "count": 2}], "text": "등장: 마술 상자에서 슬라임(1/1) 2마리 소환. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 5, "atk": 5, "hp": 8, "def": 0, "kw": [], "spellTrigger": {"res": 2}, "entry": [{"op": "summonToken", "token": "tok_slime", "count": 2}, {"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마술 상자에서 슬라임(1/1) 2마리 소환, 마나 +1. 내가 주문을 시전할 때마다 마나 +2."}
    ]
  });
  C.push({
    id: 'm_armor_spirit', name: '갑옷의 정령', attr: 'M', type: 'creature', rarity: 'rare', pack: 'G4',
    lore: "주인을 고른 갑옷은 스스로 움직인다. 입는 이의 몸은 약해져도 방어는 단단해진다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 5, "def": 0, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 2}], "text": "등장: 내 크리처 모두 방어 +2."},
      {"cost": 3, "atk": 0, "hp": 7, "def": 0, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 3}], "text": "등장: 내 크리처 모두 방어 +3."},
      {"cost": 4, "atk": 0, "hp": 9, "def": 0, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 4}], "text": "등장: 내 크리처 모두 방어 +4."}
    ]
  });
  C.push({
    id: 'm_knight_phantom', name: '기사의 환영', attr: 'M', type: 'creature', rarity: 'epic', pack: 'G1',
    lore: "마력으로 빚은 기사의 환영. 주문이 닿을 때마다 오히려 상대 영웅이 아프다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 5, "def": 0, "kw": ["mres:2"], "spellReflect": 1, "text": "마법 내성 2. 주문 피해를 받으면 상대 영웅에게 1 피해."},
      {"cost": 5, "atk": 5, "hp": 7, "def": 0, "kw": ["mres:2"], "spellReflect": 1, "text": "마법 내성 2. 주문 피해를 받으면 상대 영웅에게 1 피해."},
      {"cost": 6, "atk": 6, "hp": 9, "def": 1, "kw": ["mres:3"], "spellReflect": 2, "text": "마법 내성 3. 주문 피해를 받으면 상대 영웅에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_witch_phantom', name: '마녀의 환영', attr: 'M', type: 'creature', rarity: 'rare', pack: 'WNB',
    lore: "진짜 마녀는 없어도 환영은 주문을 외울 수 있다. 주문이 하나 늘 때마다 마나가 차오른다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 5, "def": 0, "kw": [], "spellTrigger": {"res": 1}, "text": "내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 0, "kw": [], "spellTrigger": {"res": 2}, "text": "내가 주문을 시전할 때마다 마나 +2."},
      {"cost": 5, "atk": 4, "hp": 9, "def": 0, "kw": [], "spellTrigger": {"res": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 내가 주문을 시전할 때마다 마나 +2."}
    ]
  });
  C.push({
    id: 'm_dolphin_ria', name: '돌고래:리아', attr: 'M', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "마나가 부족한 영웅 곁에 슬쩍 다가와 마력 구슬을 하나 놓고 간다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 4, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "text": "매 내 턴 시작 시 마나 +1."},
      {"cost": 3, "atk": 2, "hp": 6, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "text": "매 내 턴 시작 시 마나 +1."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 2}, "text": "매 내 턴 시작 시 마나 +2."}
    ]
  });
  C.push({
    id: 'm_swallow', name: '제비', attr: 'M', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "빠르게 스쳐 지나가는 파란 제비. 눈 깜짝할 사이에 날아든다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 1, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": ["rush"], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "속공. 등장: 마나 +1."}
    ]
  });
  C.push({
    id: 'm_summon_cancel', name: '소환취소', attr: 'M', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '지정', pack: 'G1',
    spellCats: ["약화", "제거"],
    lore: "소환진을 거꾸로 돌리면 불려 나온 존재는 힘을 잃고, 마법사는 주문서를 놓친다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "discardRandomEnemy", "n": 1}], "text": "지정한 적 크리처 1명을 침묵시키고 상대 손패 1장을 무덤으로 보낸다."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "discardRandomEnemy", "n": 1}, {"op": "drainEnemyRes", "v": 1}], "text": "지정한 적 크리처 1명을 침묵시키고 상대 손패 1장을 무덤으로 보낸다. 상대의 가장 많은 자원 -1."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "discardRandomEnemy", "n": 2}, {"op": "drainEnemyRes", "v": 2}], "text": "지정한 적 크리처 1명을 침묵시키고 상대 손패 2장을 무덤으로 보낸다. 상대의 가장 많은 자원 -2."}
    ]
  });
  C.push({
    id: 'm_doppelganger_trauma', name: '도플갱어 트라우마', attr: 'M', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '지정', pack: 'G2',
    spellCats: ["약화", "제거"],
    lore: "자기 자신과 똑같이 생긴 환영을 보면 대부분의 괴물은 그대로 작아져 버린다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}], "text": "지정한 적 크리처 1명을 개구리(1/1)로 변신시킨다."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "지정한 적 크리처 1명을 개구리(1/1)로 변신시키고, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}, {"op": "dmgAllEnemy", "v": 1}], "text": "지정한 적 크리처 1명을 개구리(1/1)로 변신시키고, 모든 적 크리처에게 1 피해."}
    ]
  });
  // --- 빛(L) — 은둔자:셰르 · 여관 · 공성추 · 승려:풍 카디엔 · 심판대 · 폭파 기술자 · 경호원 · 제르나의 천문 시계 · 상인마차 · 지식의 책 ---
  C.push({
    id: 'l_hermit_serre', name: '은둔자:셰르', attr: 'L', type: 'creature', rarity: 'hero', pack: 'G4',
    lore: "아무도 모르는 곳에 숨어 살던 은둔자. 모습을 드러내는 순간, 이미 적의 빈틈에 칼끝이 닿아 있다.",
    lv: [
      {"cost": 4, "atk": 5, "hp": 9, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "L", "v": 1}], "text": "매복. 등장: 빛 +1."},
      {"cost": 5, "atk": 7, "hp": 12, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "L", "v": 1}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "매복. 등장: 빛 +1, 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 6, "atk": 9, "hp": 15, "def": 1, "kw": ["ambush", "pierce"], "entry": [{"op": "addRes", "attr": "L", "v": 2}, {"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "매복, 관통. 등장: 빛 +2, 무작위 적 크리처 1명에게 3 피해."}
    ]
  });
  C.push({
    id: 'l_inn', name: '여관', attr: 'L', type: 'creature', rarity: 'legend', pack: 'G1',
    fieldAura: 'holy_ward',
    lore: "문을 열면 따뜻한 불빛과 스프 냄새가 반긴다. 여관에서 하룻밤 묵으면 상처가 아물고 성광이 감싼다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 6, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 1}], "text": "등장: 내 영웅 1 회복, 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 3, "atk": 0, "hp": 9, "def": 0, "kw": ["guard"], "entry": [{"op": "healHero", "v": 2}, {"op": "healAllAllyCreatures", "v": 1}], "text": "수호. 등장: 내 영웅 2 회복, 내 크리처 모두 1 회복, 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 4, "atk": 0, "hp": 12, "def": 0, "kw": ["guard"], "entry": [{"op": "healHero", "v": 3}, {"op": "healAllAllyCreatures", "v": 1}], "text": "수호. 등장: 내 영웅 3 회복, 내 크리처 모두 1 회복, 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'l_siege_ram', name: '공성추', attr: 'L', type: 'creature', rarity: 'legend', pack: 'WNB',
    lore: "성벽이 아무리 두꺼워도 소용없다. 성광으로 벼려낸 공성추는 방패째로 부순다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 5, "def": 0, "kw": ["pierce"], "ignoreDef": true, "text": "관통, 방어 무시."},
      {"cost": 5, "atk": 6, "hp": 7, "def": 0, "kw": ["pierce"], "ignoreDef": true, "text": "관통, 방어 무시."},
      {"cost": 6, "atk": 8, "hp": 9, "def": 1, "kw": ["pierce"], "ignoreDef": true, "text": "관통, 방어 무시."}
    ]
  });
  C.push({
    id: 'l_monk_kadien', name: '승려:풍 카디엔', attr: 'L', type: 'creature', rarity: 'epic', pack: 'WNB',
    lore: "바람처럼 가벼운 승려. 그가 두 손을 모으면 아군의 상처가 아물고 마음이 평온해진다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 6, "def": 0, "kw": ["guard"], "turnHealHero": 1, "text": "수호. 매 내 턴 시작 시 내 영웅 1 회복."},
      {"cost": 4, "atk": 4, "hp": 8, "def": 0, "kw": ["guard"], "turnHealHero": 1, "text": "수호. 매 내 턴 시작 시 내 영웅 1 회복."},
      {"cost": 5, "atk": 5, "hp": 10, "def": 0, "kw": ["guard"], "turnHealHero": 2, "entry": [{"op": "healHero", "v": 2}], "text": "수호. 등장: 내 영웅 2 회복. 매 내 턴 시작 시 내 영웅 2 회복."}
    ]
  });
  C.push({
    id: 'l_judgment_altar', name: '심판대', attr: 'L', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "심판대가 빛을 받을수록 거대해진다. 어느새 성벽처럼 두터워진다.",
    lv: [
      {"cost": 3, "atk": 0, "hp": 4, "def": 0, "kw": ["guard"], "turnHpGrow": 2, "text": "수호. 매 내 턴 시작 시 최대 체력·현재 체력 +2."},
      {"cost": 4, "atk": 0, "hp": 5, "def": 1, "kw": ["guard"], "turnHpGrow": 2, "text": "수호. 매 내 턴 시작 시 최대 체력·현재 체력 +2."},
      {"cost": 5, "atk": 0, "hp": 6, "def": 1, "kw": ["guard"], "turnHpGrow": 3, "text": "수호. 매 내 턴 시작 시 최대 체력·현재 체력 +3."}
    ]
  });
  C.push({
    id: 'l_demolition_expert', name: '폭파 기술자', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G4',
    lore: "적이 쓰러질 때마다 어디선가 폭발음이 들린다. 웃는 얼굴로 다음 폭탄을 준비하는 기술자의 손은 빠르다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": [], "onEnemyDeath": {"heroDmg": 1}, "text": "적 크리처가 죽을 때마다 상대 영웅에게 1 피해."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 0, "kw": [], "onEnemyDeath": {"heroDmg": 1}, "text": "적 크리처가 죽을 때마다 상대 영웅에게 1 피해."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 0, "kw": [], "onEnemyDeath": {"heroDmg": 2}, "text": "적 크리처가 죽을 때마다 상대 영웅에게 2 피해."}
    ]
  });
  C.push({
    id: 'l_bodyguard', name: '경호원', attr: 'L', type: 'creature', rarity: 'rare', pack: 'WNB',
    lore: "누구를 지키든 소임을 다한다. 방패는 단단하고, 검은 갑옷을 그대로 꿰뚫는다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": ["guard"], "ignoreDef": true, "text": "수호, 방어 무시."},
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": ["guard"], "ignoreDef": true, "text": "수호, 방어 무시."},
      {"cost": 4, "atk": 5, "hp": 7, "def": 0, "kw": ["guard"], "ignoreDef": true, "text": "수호, 방어 무시."}
    ]
  });
  C.push({
    id: 'l_astro_clock', name: '제르나의 천문 시계', attr: 'L', type: 'creature', rarity: 'common', pack: 'G3',
    lore: "별의 궤도를 따라 돈다. 별이 한 번 돌 때마다 빛이 한 줌 내려온다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 4, "def": 0, "kw": [], "turnRes": {"attr": "L", "v": 1}, "text": "매 내 턴 시작 시 빛 +1."},
      {"cost": 3, "atk": 2, "hp": 6, "def": 0, "kw": [], "turnRes": {"attr": "L", "v": 1}, "text": "매 내 턴 시작 시 빛 +1."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 0, "kw": [], "turnRes": {"attr": "L", "v": 2}, "text": "매 내 턴 시작 시 빛 +2."}
    ]
  });
  C.push({
    id: 'l_trade_wagon', name: '상인마차', attr: 'L', type: 'creature', rarity: 'common', pack: 'G1',
    lore: "수레가 삐걱일 때마다 동전이 하나씩 떨어진다. 굴러가는 건 잡아먹어도 된다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "text": "매 내 턴 시작 시 골드 +1."},
      {"cost": 3, "atk": 2, "hp": 5, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "text": "매 내 턴 시작 시 골드 +1."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 2}, "text": "매 내 턴 시작 시 골드 +2."}
    ]
  });
  C.push({
    id: 'l_book_of_knowledge', name: '지식의 책', attr: 'L', type: 'spell', rarity: 'common', spellCat: '강화', castMode: '즉시', pack: 'G1',
    spellCats: ["자원"],
    lore: "페이지를 넘길 때마다 머릿속이 맑아지고 마력이 스며든다. 어느 시대의 책인지는 아무도 모른다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "healHero", "v": 1}], "text": "마나 +2, 내 영웅 1 회복."},
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 3}, {"op": "healHero", "v": 1}], "text": "마나 +3, 내 영웅 1 회복."},
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 3}, {"op": "nextTurnRes", "attr": "M", "v": 2}, {"op": "healHero", "v": 2}], "text": "마나 +3, 내 다음 턴 시작 시 마나 +2, 내 영웅 2 회복."}
    ]
  });
  // --- 어둠(D) — 제르나의 죽은 왕 · 원한의 무덤 · 대역병 · 만티코어:헬라이드 · 암살자:샤스라 · 마나 누출 · 카드 도둑 · 사형집행인 · 고문도구 · 암흑마검 ---
  C.push({
    id: 'd_zena_dead_king', name: '제르나의 죽은 왕', attr: 'D', type: 'creature', rarity: 'hero', pack: 'G2',
    lore: "제르나의 무덤에 잠들었던 왕. 무덤에 잠든 자들이 늘어날수록 그의 검도 무거워진다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 6, "def": 0, "kw": [], "atkPerGrave": {"per": 1, "cap": 6}, "death": [{"op": "recallRandom", "n": 1}], "text": "매 내 턴 시작 시 내 묘지의 크리처 1장당 공격력 +1 (최대 +6). 유언: 내 묘지에서 무작위 카드 1장을 손패로."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 0, "kw": [], "atkPerGrave": {"per": 1, "cap": 8}, "death": [{"op": "recallRandom", "n": 2}], "text": "매 내 턴 시작 시 내 묘지의 크리처 1장당 공격력 +1 (최대 +8). 유언: 내 묘지에서 무작위 카드 2장을 손패로."},
      {"cost": 6, "atk": 5, "hp": 10, "def": 1, "kw": [], "atkPerGrave": {"per": 1, "cap": 10}, "death": [{"op": "recallRandom", "n": 3}], "text": "매 내 턴 시작 시 내 묘지의 크리처 1장당 공격력 +1 (최대 +10). 유언: 내 묘지에서 무작위 카드 3장을 손패로."}
    ]
  });
  C.push({
    id: 'd_grudge_grave', name: '원한의 무덤', attr: 'D', type: 'creature', rarity: 'legend', pack: 'G3',
    fieldAura: 'abyss_mist',
    lore: "원한이 쌓일수록 무덤은 더 짙은 안개를 뿜는다. 무덤이 무너지면 남은 원한이 어둠이 된다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 8, "def": 0, "kw": [], "death": [{"op": "addRes", "attr": "D", "v": 1}], "text": "등장: 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1. 유언: 어둠 +1."},
      {"cost": 3, "atk": 0, "hp": 11, "def": 0, "kw": [], "death": [{"op": "addRes", "attr": "D", "v": 1}], "text": "등장: 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1. 유언: 어둠 +1."},
      {"cost": 4, "atk": 0, "hp": 14, "def": 0, "kw": [], "death": [{"op": "addRes", "attr": "D", "v": 2}], "text": "등장: 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1. 유언: 어둠 +2."}
    ]
  });
  C.push({
    id: 'd_plague', name: '대역병', attr: 'D', type: 'spell', rarity: 'legend', spellCat: '저주', castMode: '즉시', pack: 'G2',
    spellCats: ["광역", "공격"],
    fieldAura: 'abyss_mist',
    lore: "검은 역병이 전장을 휩쓴다. 역병이 지나간 자리에는 망자들이 일어서고, 짙은 안개가 깔린다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "summonToken", "token": "tok_skeleton2", "count": 1}], "text": "모든 적 크리처에게 2 피해. 빈 칸에 해골(2/2) 1명 소환. 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "summonToken", "token": "tok_skeleton2", "count": 2}], "text": "모든 적 크리처에게 3 피해. 빈 칸에 해골(2/2) 2명 소환. 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}, {"op": "summonToken", "token": "tok_wraith", "count": 1}], "text": "모든 적 크리처에게 4 피해. 빈 칸에 망령(3/2) 1명 소환. 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."}
    ]
  });
  C.push({
    id: 'd_manticore_hellride', name: '만티코어:헬라이드', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "하늘에 숨어 있다가 먹잇감의 그림자가 비면 곧바로 내려꽂힌다. 독침은 언제나 먼저 도착한다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 6, "def": 0, "kw": ["ambush"], "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "매복. 등장: 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 5, "atk": 6, "hp": 8, "def": 0, "kw": ["ambush"], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "매복. 등장: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 6, "atk": 8, "hp": 10, "def": 1, "kw": ["ambush"], "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "매복. 등장: 무작위 적 크리처 1명에게 3 피해."}
    ]
  });
  C.push({
    id: 'd_assassin_shasra', name: '암살자:샤스라', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G4',
    lore: "소리도 없이 나타난다. 칼끝이 번뜩이는 순간, 가장 약한 적은 이미 쓰러져 있다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 5, "def": 0, "kw": ["ambush"], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 2}], "text": "매복. 등장: 공격력 2 이하의 무작위 적 크리처 1명을 파괴한다."},
      {"cost": 5, "atk": 5, "hp": 7, "def": 0, "kw": ["ambush"], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 3}], "text": "매복. 등장: 공격력 3 이하의 무작위 적 크리처 1명을 파괴한다."},
      {"cost": 6, "atk": 6, "hp": 9, "def": 0, "kw": ["ambush"], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 4}], "text": "매복. 등장: 공격력 4 이하의 무작위 적 크리처 1명을 파괴한다."}
    ]
  });
  C.push({
    id: 'd_mana_leak', name: '마나 누출', attr: 'D', type: 'spell', rarity: 'epic', spellCat: '저주', castMode: '즉시', pack: 'G4',
    spellCats: ["자원", "약화", "제거"],
    lore: "적의 마력이 틈새로 빠져나간다. 마법사는 주문서를 붙잡으려다 손패를 놓친다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 3}, {"op": "discardRandomEnemy", "n": 1}], "text": "상대의 가장 많은 자원 -3, 상대 손패 1장을 무덤으로 보낸다."},
      {"cost": 3, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 4}, {"op": "discardRandomEnemy", "n": 1}], "text": "상대의 가장 많은 자원 -4, 상대 손패 1장을 무덤으로 보낸다."},
      {"cost": 4, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 5}, {"op": "discardRandomEnemy", "n": 2}], "text": "상대의 가장 많은 자원 -5, 상대 손패 2장을 무덤으로 보낸다."}
    ]
  });
  C.push({
    id: 'd_card_thief', name: '카드 도둑', attr: 'D', type: 'creature', rarity: 'rare', pack: 'G2',
    lore: "죽는 순간에도 손에 쥔 전리품을 적의 손패에서 쏙 빼 간다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 2, "def": 0, "kw": [], "death": [{"op": "discardRandomEnemy", "n": 1}], "text": "유언: 상대 손패 1장을 무덤으로 보낸다."},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": [], "death": [{"op": "discardRandomEnemy", "n": 1}], "text": "유언: 상대 손패 1장을 무덤으로 보낸다."},
      {"cost": 4, "atk": 5, "hp": 6, "def": 0, "kw": [], "death": [{"op": "discardRandomEnemy", "n": 2}], "text": "유언: 상대 손패 2장을 무덤으로 보낸다."}
    ]
  });
  C.push({
    id: 'd_executioner', name: '사형집행인', attr: 'D', type: 'creature', rarity: 'rare', pack: 'G2',
    lore: "그가 도끼를 들면 약한 자는 버틸 수 없다. 처형은 한 번에 끝난다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": [], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 1}], "text": "등장: 공격력 1 이하의 무작위 적 크리처 1명을 파괴한다."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 0, "kw": [], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 2}], "text": "등장: 공격력 2 이하의 무작위 적 크리처 1명을 파괴한다."},
      {"cost": 5, "atk": 6, "hp": 9, "def": 0, "kw": [], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 2}], "text": "등장: 공격력 2 이하의 무작위 적 크리처 1명을 파괴한다."}
    ]
  });
  C.push({
    id: 'd_torture_device', name: '고문도구', attr: 'D', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "정면에 선 자는 매 턴 조금씩 기운을 빼앗긴다. 끝은 천천히, 그러나 확실하게 온다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 5, "def": 0, "kw": [], "turnEndFrontDmg": 1, "text": "매 내 턴 종료 시 정면 적 크리처(없으면 적 영웅)에게 1 피해."},
      {"cost": 3, "atk": 0, "hp": 6, "def": 0, "kw": [], "turnEndFrontDmg": 2, "text": "매 내 턴 종료 시 정면 적 크리처(없으면 적 영웅)에게 2 피해."},
      {"cost": 4, "atk": 0, "hp": 8, "def": 0, "kw": [], "turnEndFrontDmg": 2, "text": "매 내 턴 종료 시 정면 적 크리처(없으면 적 영웅)에게 2 피해."}
    ]
  });
  C.push({
    id: 'd_dark_blade', name: '암흑마검', attr: 'D', type: 'spell', rarity: 'common', spellCat: '강화', castMode: '지정', pack: 'WNB',
    spellCats: ["강화"],
    lore: "그 검을 쥐면 힘은 솟지만 마음이 살짝 어두워진다. 대가는 나중에 치르면 된다.",
    lv: [
      {"cost": 1, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 3, "hp": 0}], "text": "지정한 아군 크리처 공격력 +3."},
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 4, "hp": 0}], "text": "지정한 아군 크리처 공격력 +4."},
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 5, "hp": 1}], "text": "지정한 아군 크리처 공격력 +5, 체력 +1."}
    ]
  });
  // --- 자연(N) — 자이언트 웜 · 풍요의 제단 · 코뿔소 왕 · 노티라의 바늘 · 잠입거미 · 독수리 두목 · 붉은 달빛 반사기 · 만드라고라 수확 · 무덤벌레 · 거대거미 ---
  C.push({
    id: 'n_giant_worm', name: '자이언트 웜', attr: 'N', type: 'creature', rarity: 'hero', pack: 'G1',
    lore: "땅속 깊이 숨어 있다가 지면이 갈라지며 솟구친다. 그 몸집이 지나간 자리는 초토가 된다.",
    lv: [
      {"cost": 5, "atk": 5, "hp": 12, "def": 0, "kw": ["ambush", "pierce"], "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "매복, 관통. 등장: 땅이 갈라지며 모든 적 크리처에게 1 피해."},
      {"cost": 6, "atk": 7, "hp": 16, "def": 0, "kw": ["ambush", "pierce"], "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "매복, 관통. 등장: 땅이 갈라지며 모든 적 크리처에게 2 피해."},
      {"cost": 7, "atk": 9, "hp": 20, "def": 1, "kw": ["ambush", "pierce"], "entry": [{"op": "dmgAllEnemy", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "매복, 관통. 등장: 땅이 갈라지며 모든 적 크리처에게 2 피해, 내 크리처 모두 +1/+1."}
    ]
  });
  C.push({
    id: 'n_altar_of_abundance', name: '풍요의 제단', attr: 'N', type: 'creature', rarity: 'legend', pack: 'G4',
    fieldAura: 'holy_ward',
    lore: "자연이 넘쳐나는 제단. 햇살이 내려앉을 때마다 아군의 상처가 아물고 성광의 결계가 펼쳐진다.",
    lv: [
      {"cost": 3, "atk": 0, "hp": 8, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 2}], "text": "등장: 내 영웅 2 회복, 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 4, "atk": 0, "hp": 11, "def": 0, "kw": [], "turnHealHero": 1, "entry": [{"op": "healHero", "v": 2}, {"op": "healAllAllyCreatures", "v": 1}], "text": "등장: 내 영웅 2 회복, 내 크리처 모두 1 회복, 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복. 매 내 턴 시작 시 내 영웅 1 회복."},
      {"cost": 5, "atk": 0, "hp": 14, "def": 0, "kw": [], "turnHealHero": 2, "entry": [{"op": "healHero", "v": 3}, {"op": "healAllAllyCreatures", "v": 1}], "text": "등장: 내 영웅 3 회복, 내 크리처 모두 1 회복, 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복. 매 내 턴 시작 시 내 영웅 2 회복."}
    ]
  });
  C.push({
    id: 'n_rhino_king', name: '코뿔소 왕', attr: 'N', type: 'creature', rarity: 'epic', pack: 'WNB',
    lore: "초원의 왕. 두꺼운 가죽은 칼을 튕겨 내고, 부딪힌 상대는 그대로 날아간다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 8, "def": 0, "kw": ["guard"], "thorns": 1, "text": "수호, 가시 1. 피격 시 공격자에게 1 피해."},
      {"cost": 5, "atk": 6, "hp": 11, "def": 1, "kw": ["guard"], "thorns": 1, "text": "수호, 가시 1. 피격 시 공격자에게 1 피해."},
      {"cost": 6, "atk": 7, "hp": 14, "def": 1, "kw": ["guard", "pierce"], "thorns": 2, "text": "수호, 관통, 가시 2. 피격 시 공격자에게 2 피해."}
    ]
  });
  C.push({
    id: 'n_notira_needle', name: '노티라의 바늘', attr: 'N', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '지정', pack: 'G3',
    spellCats: ["공격", "제거"],
    lore: "노티라의 가시 바늘은 갑옷 사이를 파고든다. 한 번 찔리면 방어는 소용없다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3, "ignoreDef": true}], "text": "지정한 적 크리처 1명에게 방어 무시 3 피해."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4, "ignoreDef": true}], "text": "지정한 적 크리처 1명에게 방어 무시 4 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5, "ignoreDef": true}], "text": "지정한 적 크리처 1명에게 방어 무시 5 피해."}
    ]
  });
  C.push({
    id: 'n_stalker_spider', name: '잠입거미', attr: 'N', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "풀숲에 숨어 있다가 빈틈이 보이면 단숨에 덮친다. 한 번 물리면 독이 천천히 번진다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 3, "def": 0, "kw": ["ambush"], "poisonStrike": 2, "text": "매복. 공격한 적 크리처에게 독 2 부여."},
      {"cost": 4, "atk": 4, "hp": 5, "def": 0, "kw": ["ambush"], "poisonStrike": 2, "text": "매복. 공격한 적 크리처에게 독 2 부여."},
      {"cost": 5, "atk": 5, "hp": 7, "def": 0, "kw": ["ambush"], "poisonStrike": 3, "text": "매복. 공격한 적 크리처에게 독 3 부여."}
    ]
  });
  C.push({
    id: 'n_eagle_chief', name: '독수리 두목', attr: 'N', type: 'creature', rarity: 'rare', pack: 'WNB',
    lore: "하늘의 무리 중 가장 빠른 독수리. 하늘을 가르는 소리가 들릴 때면 이미 늦었다.",
    lv: [
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 4, "atk": 5, "hp": 6, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 5, "atk": 7, "hp": 8, "def": 0, "kw": ["rush", "pierce"], "text": "속공, 관통."}
    ]
  });
  C.push({
    id: 'n_red_moon_reflector', name: '붉은 달빛 반사기', attr: 'N', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "붉은 달빛을 모아 아군의 무기에 되비춘다. 그 빛이 닿는 검은 한층 날카로워진다.",
    lv: [
      {"cost": 3, "atk": 0, "hp": 8, "def": 0, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "등장: 내 크리처 모두 공격력 +1."},
      {"cost": 4, "atk": 0, "hp": 10, "def": 0, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "등장: 내 크리처 모두 +1/+1."},
      {"cost": 5, "atk": 0, "hp": 12, "def": 0, "kw": [], "entry": [{"op": "buffAllAlly", "atk": 2, "hp": 1}], "text": "등장: 내 크리처 모두 +2/+1."}
    ]
  });
  C.push({
    id: 'n_mandrake_harvest', name: '만드라고라 수확', attr: 'N', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '즉시', pack: 'G1',
    spellCats: ["자원", "회복"],
    lore: "뿌리를 뽑으면 비명이 들리지만, 그 대가로 맑은 마력이 손에 가득하다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "healHero", "v": 1}], "text": "마나 +2, 내 영웅 1 회복."},
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "healHero", "v": 2}], "text": "마나 +2, 내 영웅 2 회복."},
      {"cost": 3, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 3}, {"op": "healHero", "v": 2}], "text": "마나 +3, 내 영웅 2 회복."}
    ]
  });
  C.push({
    id: 'n_grave_worm', name: '무덤벌레', attr: 'N', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "죽은 자의 물건을 먹고 사는 벌레. 배가 부르면 남의 행운을 한 장쯤 삼켜 버린다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": [], "death": [{"op": "discardRandomEnemy", "n": 1}], "text": "유언: 상대 손패 1장을 무덤으로 보낸다."},
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "death": [{"op": "discardRandomEnemy", "n": 1}], "text": "유언: 상대 손패 1장을 무덤으로 보낸다."},
      {"cost": 3, "atk": 2, "hp": 6, "def": 0, "kw": [], "death": [{"op": "discardRandomEnemy", "n": 1}], "text": "유언: 상대 손패 1장을 무덤으로 보낸다."}
    ]
  });
  C.push({
    id: 'n_giant_spider', name: '거대거미', attr: 'N', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "숲속의 커다란 거미. 특별한 재주는 없지만 덩치는 정직하게 무섭다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "text": "—"},
      {"cost": 4, "atk": 5, "hp": 6, "def": 0, "kw": [], "text": "—"},
      {"cost": 5, "atk": 6, "hp": 8, "def": 0, "kw": [], "text": "—"}
    ]
  });
  // ============ 🃏 v84 일일 50장 추가 (624 → 674장 · 2D 마비노기 애니풍) ============
  // 구성: 미사용 원작 위키 카드에서 새로 설계한 50장 — 속성별 10장 (G10·M10·L10·D10·N10)
  // 희귀도: 신화 5 · 전설 7 · 영웅급 13 · 희귀 13 · 일반 12 · 크리처 36 + 주문 14 · 전체 데이터는 work/v84_art/v84_cards_50.json
  // 신규 엔진 훅·토큰 없음 — 기존 op 21종 + 기존 패시브 훅(attackBuff·doubleStrike·ignoreDef·poisonStrike·spellTrigger·turnAtkGrow·turnDefGrow·turnHealHero·turnHpGrow·turnRandomEnemy·turnRes) + 기존 토큰(tok_frog·tok_goblin·tok_skeleton)만 사용
  // v82 메커니즘 반영: 매복(ambush) 7장 · 필드 결계(fieldAura) 5장 (g_dragonkin_knight=storm_sea, m_corrupt_judgment_altar=abyss_mist, l_altar_of_light=holy_ward, l_tavern=holy_ward, d_mage_xenon_yornda=abyss_mist)
  // --- 골드(G) — 용인족 기사 · 상인:골드스푼 · 광대:도나르 · 카디르의 카드상인 · 밤의 도박장 · 겁 없는 고블린 · 보물상자 · 물물교환 · 엘고르의 위스키 12년 · 마법폭탄 호리병 ---
  C.push({
    id: 'g_dragonkin_knight', name: '용인족 기사', attr: 'G', type: 'creature', rarity: 'hero', pack: 'WNB',
    fieldAura: 'storm_sea',
    lore: "용의 피를 이은 기사. 창을 내리칠 때마다 폭풍의 해역이 열리고, 벼락이 적진을 쓸어 버린다.",
    lv: [
      {"cost": 5, "atk": 6, "hp": 11, "def": 1, "kw": ["pierce"], "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "관통. 등장: 모든 적 크리처에게 2 피해, 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."},
      {"cost": 6, "atk": 8, "hp": 14, "def": 1, "kw": ["pierce"], "entry": [{"op": "dmgAllEnemy", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "관통. 등장: 모든 적 크리처에게 2 피해, 내 크리처 모두 +1/+1, 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."},
      {"cost": 7, "atk": 10, "hp": 17, "def": 2, "kw": ["pierce"], "entry": [{"op": "dmgAllEnemy", "v": 3}, {"op": "buffAllAlly", "atk": 1, "hp": 1}, {"op": "addRes", "attr": "G", "v": 2}], "text": "관통. 등장: 모든 적 크리처에게 3 피해, 내 크리처 모두 +1/+1, 골드 +2, 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."}
    ]
  });
  C.push({
    id: 'g_goldspoon_merchant', name: '상인:골드스푼', attr: 'G', type: 'creature', rarity: 'epic', pack: 'WNB',
    lore: "동전이 구르는 소리를 들으면 상인 골드스푼이 온다. 그가 지나간 자리에는 금화와 용기가 함께 남는다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 5, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 골드 +1. 매 내 턴 시작 시 골드 +1."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "attackBuff": {"atk": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 골드 +1. 매 내 턴 시작 시 골드 +1. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 5, "atk": 5, "hp": 9, "def": 1, "kw": [], "turnRes": {"attr": "G", "v": 2}, "attackBuff": {"atk": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 2}], "text": "등장: 골드 +2. 매 내 턴 시작 시 골드 +2. 공격할 때마다 다른 아군 크리처 공격력 +1."}
    ]
  });
  C.push({
    id: 'g_donar_clown', name: '광대:도나르', attr: 'G', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "어느 칸에서 튀어나올지 아무도 모른다. 광대가 손짓 한 번 하면 고블린들이 꼬마처럼 따라 나온다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": ["ambush"], "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 1}], "text": "매복. 등장: 빈 칸에 고블린(1/1) 1명 소환."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 0, "kw": ["ambush"], "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 1}], "text": "매복. 등장: 빈 칸에 고블린(1/1) 1명 소환."},
      {"cost": 5, "atk": 6, "hp": 8, "def": 0, "kw": ["ambush"], "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 2}, {"op": "addRes", "attr": "G", "v": 1}], "text": "매복. 등장: 빈 칸에 고블린(1/1) 2명 소환, 골드 +1."}
    ]
  });
  C.push({
    id: 'g_card_merchant', name: '카디르의 카드상인', attr: 'G', type: 'creature', rarity: 'rare', pack: 'WNB',
    lore: "카드를 판다지만 실은 슬쩍 챙기는 쪽이 본업이다. 가게 문이 닫히면 손님 손패도 한 장 줄어든다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "discardRandomEnemy", "n": 1}], "text": "등장: 상대 손패 1장을 무덤으로 보낸다."},
      {"cost": 3, "atk": 3, "hp": 6, "def": 0, "kw": [], "entry": [{"op": "discardRandomEnemy", "n": 1}, {"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 상대 손패 1장을 무덤으로 보낸다. 골드 +1."},
      {"cost": 4, "atk": 4, "hp": 8, "def": 0, "kw": [], "entry": [{"op": "discardRandomEnemy", "n": 1}, {"op": "addRes", "attr": "G", "v": 1}], "death": [{"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 상대 손패 1장을 무덤으로 보낸다. 골드 +1. 유언: 골드 +1."}
    ]
  });
  C.push({
    id: 'g_gambling_den', name: '밤의 도박장', attr: 'G', type: 'creature', rarity: 'rare', pack: 'G2',
    lore: "밤이 되면 어디선가 주사위 소리가 들린다. 돈이 굴러 들어오는 만큼, 누군가는 불똥을 맞는다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 6, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "turnRandomEnemy": 1, "text": "매 내 턴 시작 시 골드 +1, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 3, "atk": 0, "hp": 8, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "turnRandomEnemy": 2, "text": "매 내 턴 시작 시 골드 +1, 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 4, "atk": 0, "hp": 10, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 2}, "turnRandomEnemy": 2, "text": "매 내 턴 시작 시 골드 +2, 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'g_fearless_goblin', name: '겁 없는 고블린', attr: 'G', type: 'creature', rarity: 'common', pack: 'FOD',
    lore: "적이 아무리 많아도 겁내지 않는다. 오히려 많을수록 더 신나 하는 녀석이다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 2, "atk": 4, "hp": 4, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 3, "atk": 5, "hp": 6, "def": 0, "kw": ["rush"], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "속공. 등장: 골드 +1."}
    ]
  });
  C.push({
    id: 'g_treasure_chest', name: '보물상자', attr: 'G', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "상자를 열면 보물이 쏟아진다. 물론 상자를 열려면 먼저 부숴야 하지만, 여는 순간 본전은 뽑는다.",
    lv: [
      {"cost": 1, "atk": 0, "hp": 3, "def": 0, "kw": [], "death": [{"op": "addRes", "attr": "G", "v": 1}, {"op": "buffRandomAlly", "atk": 1, "hp": 0, "n": 1}], "text": "유언: 골드 +1, 무작위 아군 크리처 1명 공격력 +1."},
      {"cost": 2, "atk": 0, "hp": 5, "def": 0, "kw": [], "death": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "buffRandomAlly", "atk": 1, "hp": 1, "n": 1}], "text": "유언: 골드 +2, 무작위 아군 크리처 1명 +1/+1."},
      {"cost": 3, "atk": 0, "hp": 8, "def": 0, "kw": [], "death": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "buffRandomAlly", "atk": 1, "hp": 1, "n": 1}], "text": "유언: 골드 +2, 무작위 아군 크리처 1명 +1/+1."}
    ]
  });
  C.push({
    id: 'g_barter', name: '물물교환', attr: 'G', type: 'spell', rarity: 'legend', spellCat: '마법', castMode: '즉시', pack: 'G2',
    spellCats: ["자원", "제거"],
    lore: "서로의 것을 바꿔 쥐는 것이 거래의 기본. 상대가 가장 아끼는 자원을 빼앗아 금화로 바꾼다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 2}, {"op": "addRes", "attr": "G", "v": 2}], "text": "상대의 가장 많은 자원 -2, 내 골드 +2."},
      {"cost": 3, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 3}, {"op": "addRes", "attr": "G", "v": 3}], "text": "상대의 가장 많은 자원 -3, 내 골드 +3."},
      {"cost": 4, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 4}, {"op": "addRes", "attr": "G", "v": 4}], "text": "상대의 가장 많은 자원 -4, 내 골드 +4."}
    ]
  });
  C.push({
    id: 'g_elgor_whisky', name: '엘고르의 위스키 12년', attr: 'G', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '즉시', pack: 'G1',
    spellCats: ["강화", "회복"],
    lore: "12년을 숙성한 엘고르의 위스키. 한 모금이면 지친 병사들의 칼날이 다시 날카로워진다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 1, "hp": 2}, {"op": "healHero", "v": 1}], "text": "내 크리처 모두 +1/+2, 내 영웅 1 회복."},
      {"cost": 4, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 2, "hp": 2}, {"op": "healHero", "v": 2}], "text": "내 크리처 모두 +2/+2, 내 영웅 2 회복."},
      {"cost": 5, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 2, "hp": 3}, {"op": "healHero", "v": 2}], "text": "내 크리처 모두 +2/+3, 내 영웅 2 회복."}
    ]
  });
  C.push({
    id: 'g_magic_bomb_flask', name: '마법폭탄 호리병', attr: 'G', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '즉시', pack: 'G1',
    spellCats: ["광역", "공격"],
    lore: "작은 호리병 하나지만, 터지는 순간 전장이 반짝인다. 반짝임은 적에게는 아프다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 1}], "text": "모든 적 크리처에게 1 피해."},
      {"cost": 3, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}], "text": "모든 적 크리처에게 2 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "모든 적 크리처에게 2 피해, 무작위 적 크리처 1명에게 1 피해."}
    ]
  });
  // --- 마나(M) — 검의 정령 · 타락한 자들의 심판대 · 셰이프시프터 · 그림자인간 · 주문카운터 · 실종 · 다크 페어리:요미 · 물귀신 · 지식의 제단 · 페어리:루나 ---
  C.push({
    id: 'm_sword_spirit', name: '검의 정령', attr: 'M', type: 'creature', rarity: 'hero', pack: 'G1',
    lore: "검에 깃든 마력이 스스로 형체를 이뤘다. 한 번의 숨에 두 번의 검이 번쩍인다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "doubleStrike": true, "text": "2회 공격."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 0, "kw": ["mres:1"], "doubleStrike": true, "text": "2회 공격, 마법 내성 1."},
      {"cost": 5, "atk": 5, "hp": 8, "def": 0, "kw": ["mres:2"], "doubleStrike": true, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "2회 공격, 마법 내성 2. 등장: 마나 +1."}
    ]
  });
  C.push({
    id: 'm_corrupt_judgment_altar', name: '타락한 자들의 심판대', attr: 'M', type: 'creature', rarity: 'legend', pack: 'WNB',
    fieldAura: 'abyss_mist',
    lore: "타락한 자들을 심판하는 제단. 안개가 깔릴 때마다 심판의 번개가 한 줄기씩 내려꽂힌다.",
    lv: [
      {"cost": 3, "atk": 0, "hp": 7, "def": 0, "kw": [], "turnRandomEnemy": 2, "text": "등장: 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1. 매 내 턴 시작 시 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 4, "atk": 0, "hp": 10, "def": 0, "kw": [], "turnRandomEnemy": 3, "text": "등장: 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1. 매 내 턴 시작 시 무작위 적 크리처 1명에게 3 피해."},
      {"cost": 5, "atk": 0, "hp": 13, "def": 1, "kw": [], "turnRandomEnemy": 3, "spellTrigger": {"dmgRandom": 2}, "text": "등장: 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1. 매 내 턴 시작 시 무작위 적 크리처 1명에게 3 피해. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_shapeshifter', name: '셰이프시프터', attr: 'M', type: 'creature', rarity: 'epic', pack: 'G1',
    lore: "처음엔 작고 약해 보인다. 하지만 턴이 지날수록 점점 거대한 괴물로 변해 간다.",
    lv: [
      {"cost": 5, "atk": 1, "hp": 6, "def": 0, "kw": [], "turnAtkGrow": 1, "turnHpGrow": 1, "text": "매 내 턴 시작 시 공격력 +1, 최대 체력·현재 체력 +1."},
      {"cost": 6, "atk": 2, "hp": 9, "def": 0, "kw": [], "turnAtkGrow": 1, "turnHpGrow": 1, "text": "매 내 턴 시작 시 공격력 +1, 최대 체력·현재 체력 +1."},
      {"cost": 7, "atk": 2, "hp": 12, "def": 1, "kw": [], "turnAtkGrow": 2, "turnHpGrow": 1, "text": "매 내 턴 시작 시 공격력 +2, 최대 체력·현재 체력 +1."}
    ]
  });
  C.push({
    id: 'm_shadow_human', name: '그림자인간', attr: 'M', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "그림자 속에 숨어 있다가 빈틈이 보이면 그대로 튀어나온다. 그림자는 언제나 먼저 도착한다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": ["ambush"], "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "매복. 등장: 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 0, "kw": ["ambush"], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "매복. 등장: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 5, "atk": 5, "hp": 8, "def": 0, "kw": ["ambush"], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "매복. 등장: 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_spell_counter', name: '주문카운터', attr: 'M', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '지정', pack: 'G2',
    spellCats: ["약화", "제거"],
    lore: "주문을 외우는 순간 거울이 그 주문을 되받아친다. 주문도, 마력도 그대로 흩어진다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "drainEnemyRes", "v": 1}], "text": "지정한 적 크리처 1명을 침묵시키고 상대의 가장 많은 자원 -1."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "drainEnemyRes", "v": 2}], "text": "지정한 적 크리처 1명을 침묵시키고 상대의 가장 많은 자원 -2."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "drainEnemyRes", "v": 2}, {"op": "discardRandomEnemy", "n": 1}], "text": "지정한 적 크리처 1명을 침묵시키고 상대의 가장 많은 자원 -2, 상대 손패 1장을 무덤으로 보낸다."}
    ]
  });
  C.push({
    id: 'm_disappear', name: '실종', attr: 'M', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '지정', pack: 'G3',
    spellCats: ["약화", "제거"],
    lore: "감쪽같이 사라진다. 남은 것은 파랗게 멍든 개구리 한 마리뿐.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}], "text": "지정한 적 크리처 1명을 개구리(1/1)로 변신시킨다."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}, {"op": "drainEnemyRes", "v": 1}], "text": "지정한 적 크리처 1명을 개구리(1/1)로 변신시키고 상대의 가장 많은 자원 -1."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}, {"op": "drainEnemyRes", "v": 2}], "text": "지정한 적 크리처 1명을 개구리(1/1)로 변신시키고 상대의 가장 많은 자원 -2."}
    ]
  });
  C.push({
    id: 'm_dark_fairy_yomi', name: '다크 페어리:요미', attr: 'M', type: 'creature', rarity: 'rare', pack: 'G4',
    lore: "어둠 속을 훨훨 날아다니며 어둠의 마력을 뿌리고 간다. 한 번 보면 눈에 남는 작은 불꽃.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 1, "def": 0, "kw": ["rush"], "turnRes": {"attr": "D", "v": 1}, "text": "속공. 매 내 턴 시작 시 어둠 +1."},
      {"cost": 3, "atk": 3, "hp": 2, "def": 0, "kw": ["rush"], "turnRes": {"attr": "D", "v": 1}, "text": "속공. 매 내 턴 시작 시 어둠 +1."},
      {"cost": 4, "atk": 4, "hp": 3, "def": 0, "kw": ["rush"], "turnRes": {"attr": "D", "v": 2}, "text": "속공. 매 내 턴 시작 시 어둠 +2."}
    ]
  });
  C.push({
    id: 'm_water_ghost', name: '물귀신', attr: 'M', type: 'creature', rarity: 'rare', pack: 'WNB',
    lore: "물가를 떠돌던 넋이 물귀신이 되었다. 물리면 손끝부터 차갑게 얼어붙는다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "drainEnemyRes", "v": 1}], "death": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "등장: 상대의 가장 많은 자원 -1. 유언: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "drainEnemyRes", "v": 1}], "death": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "등장: 상대의 가장 많은 자원 -1. 유언: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 0, "kw": [], "entry": [{"op": "drainEnemyRes", "v": 2}], "death": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "등장: 상대의 가장 많은 자원 -2. 유언: 무작위 적 크리처 1명에게 3 피해."}
    ]
  });
  C.push({
    id: 'm_altar_of_knowledge', name: '지식의 제단', attr: 'M', type: 'creature', rarity: 'common', pack: 'G4',
    lore: "제단에 손을 얹으면 머릿속이 맑아진다. 지식이 쌓일수록 마력도 함께 차오른다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 4, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "text": "매 내 턴 시작 시 마나 +1."},
      {"cost": 3, "atk": 0, "hp": 6, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "text": "매 내 턴 시작 시 마나 +1."},
      {"cost": 4, "atk": 0, "hp": 8, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 2}, "text": "매 내 턴 시작 시 마나 +2."}
    ]
  });
  C.push({
    id: 'm_fairy_luna', name: '페어리:루나', attr: 'M', type: 'creature', rarity: 'common', pack: 'G4',
    lore: "달빛을 머금은 작은 페어리. 날아간 자리마다 자연의 기운이 초록빛으로 번진다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 1, "def": 0, "kw": ["rush"], "turnRes": {"attr": "N", "v": 1}, "text": "속공. 매 내 턴 시작 시 자연 +1."},
      {"cost": 3, "atk": 3, "hp": 2, "def": 0, "kw": ["rush"], "turnRes": {"attr": "N", "v": 1}, "text": "속공. 매 내 턴 시작 시 자연 +1."},
      {"cost": 4, "atk": 4, "hp": 3, "def": 0, "kw": ["rush"], "turnRes": {"attr": "N", "v": 2}, "text": "속공. 매 내 턴 시작 시 자연 +2."}
    ]
  });
  // --- 빛(L) — 미녀 죄수:셰르 · 도망자:셰르 · 대장장이:아이데른 · 시한 폭탄 골렘 · 숨겨진 함정 · 견습기사:이로마 · 비관적인 아군 · 광명의 제단 · 술집 · 진실의 거울 ---
  C.push({
    id: 'l_prisoner_serre', name: '미녀 죄수:셰르', attr: 'L', type: 'creature', rarity: 'hero', pack: 'G2',
    lore: "감옥의 사슬도 성광 앞에서는 그저 실오라기. 그녀가 모습을 드러내는 순간, 이미 적의 빈틈에 칼끝이 닿아 있다.",
    lv: [
      {"cost": 4, "atk": 5, "hp": 8, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "L", "v": 1}], "text": "매복. 등장: 빛 +1."},
      {"cost": 5, "atk": 7, "hp": 11, "def": 0, "kw": ["ambush", "pierce"], "entry": [{"op": "addRes", "attr": "L", "v": 1}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "매복, 관통. 등장: 빛 +1, 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 6, "atk": 9, "hp": 14, "def": 1, "kw": ["ambush", "pierce"], "entry": [{"op": "addRes", "attr": "L", "v": 2}, {"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "매복, 관통. 등장: 빛 +2, 무작위 적 크리처 1명에게 3 피해."}
    ]
  });
  C.push({
    id: 'l_fugitive_serre', name: '도망자:셰르', attr: 'L', type: 'creature', rarity: 'legend', pack: 'G3',
    lore: "쫓는 자들의 빈틈을 노려 순식간에 스며든다. 그녀가 지나가면 아군의 검이 한층 날카로워진다.",
    lv: [
      {"cost": 3, "atk": 4, "hp": 5, "def": 0, "kw": ["ambush"], "attackBuff": {"atk": 1}, "text": "매복. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 4, "atk": 6, "hp": 6, "def": 0, "kw": ["ambush"], "attackBuff": {"atk": 1}, "text": "매복. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 5, "atk": 8, "hp": 7, "def": 0, "kw": ["ambush"], "attackBuff": {"atk": 1, "hp": 1}, "text": "매복. 공격할 때마다 다른 아군 크리처 +1/+1."}
    ]
  });
  C.push({
    id: 'l_blacksmith_aidern', name: '대장장이:아이데른', attr: 'L', type: 'creature', rarity: 'legend', pack: 'G3',
    lore: "두드릴수록 단단해진다. 성광으로 벼려낸 방패는 턴이 지날수록 성벽처럼 두터워진다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 6, "def": 0, "kw": ["guard"], "turnDefGrow": 1, "text": "수호. 매 내 턴 시작 시 방어 +1."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 0, "kw": ["guard", "mres:1"], "turnDefGrow": 1, "text": "수호, 마법 내성 1. 매 내 턴 시작 시 방어 +1."},
      {"cost": 5, "atk": 4, "hp": 10, "def": 0, "kw": ["guard", "mres:2"], "turnDefGrow": 2, "text": "수호, 마법 내성 2. 매 내 턴 시작 시 방어 +2."}
    ]
  });
  C.push({
    id: 'l_timebomb_golem', name: '시한 폭탄 골렘', attr: 'L', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "째깍째깍. 골렘이 부서지는 순간 성광이 터지며 적진이 통째로 날아간다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 5, "def": 0, "kw": [], "death": [{"op": "dmgAllEnemy", "v": 2}], "text": "유언: 모든 적 크리처에게 2 피해."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 0, "kw": [], "death": [{"op": "dmgAllEnemy", "v": 2}, {"op": "dmgEnemyHero", "v": 1}], "text": "유언: 모든 적 크리처에게 2 피해, 상대 영웅에게 1 피해."},
      {"cost": 5, "atk": 4, "hp": 9, "def": 0, "kw": [], "death": [{"op": "dmgAllEnemy", "v": 3}, {"op": "dmgEnemyHero", "v": 2}], "text": "유언: 모든 적 크리처에게 3 피해, 상대 영웅에게 2 피해."}
    ]
  });
  C.push({
    id: 'l_hidden_trap', name: '숨겨진 함정', attr: 'L', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '지정', pack: 'G2',
    spellCats: ["공격", "제거"],
    lore: "돌바닥 아래에 성광의 창이 숨어 있다. 밟는 순간, 약한 녀석부터 차례로 쓰러진다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4, "ignoreDef": true}, {"op": "destroyWeakRandomEnemy", "maxAtk": 2}], "text": "지정한 적 크리처 1명에게 방어 무시 4 피해. 공격력 2 이하의 무작위 적 크리처 1명을 파괴한다."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5, "ignoreDef": true}, {"op": "destroyWeakRandomEnemy", "maxAtk": 2}], "text": "지정한 적 크리처 1명에게 방어 무시 5 피해. 공격력 2 이하의 무작위 적 크리처 1명을 파괴한다."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 6, "ignoreDef": true}, {"op": "destroyWeakRandomEnemy", "maxAtk": 3}], "text": "지정한 적 크리처 1명에게 방어 무시 6 피해. 공격력 3 이하의 무작위 적 크리처 1명을 파괴한다."}
    ]
  });
  C.push({
    id: 'l_apprentice_iro_ma', name: '견습기사:이로마', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "아직 견습이지만 방패만큼은 정식 기사 못지않다. 곁에 서는 것만으로 아군의 상처가 아문다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": ["guard"], "text": "수호."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 0, "kw": ["guard"], "entry": [{"op": "healHero", "v": 1}], "text": "수호. 등장: 내 영웅 1 회복."},
      {"cost": 5, "atk": 5, "hp": 9, "def": 0, "kw": ["guard"], "turnHealHero": 1, "entry": [{"op": "healHero", "v": 2}], "text": "수호. 등장: 내 영웅 2 회복. 매 내 턴 시작 시 내 영웅 1 회복."}
    ]
  });
  C.push({
    id: 'l_pessimist_ally', name: '비관적인 아군', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G2',
    lore: "\"어차피 질 거야…\"라며 투덜대지만, 쓰러지는 순간마저 성광이 적의 발등을 찍는다.",
    lv: [
      {"cost": 1, "atk": 3, "hp": 4, "def": 0, "kw": [], "death": [{"op": "dmgEnemyHero", "v": 1}], "text": "유언: 상대 영웅에게 1 피해."},
      {"cost": 2, "atk": 5, "hp": 6, "def": 0, "kw": [], "death": [{"op": "dmgEnemyHero", "v": 1}], "text": "유언: 상대 영웅에게 1 피해."},
      {"cost": 3, "atk": 7, "hp": 8, "def": 0, "kw": [], "death": [{"op": "dmgEnemyHero", "v": 2}], "text": "유언: 상대 영웅에게 2 피해."}
    ]
  });
  C.push({
    id: 'l_altar_of_light', name: '광명의 제단', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G4',
    fieldAura: 'holy_ward',
    lore: "광명이 내려앉은 제단이 서면 전장이 빛의 돔으로 감싸진다. 그 안의 아군은 턴마다 상처가 아문다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 5, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 1}], "text": "등장: 내 영웅 1 회복, 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 3, "atk": 0, "hp": 7, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 2}], "text": "등장: 내 영웅 2 회복, 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 4, "atk": 0, "hp": 10, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 2}, {"op": "healAllAllyCreatures", "v": 1}], "text": "등장: 내 영웅 2 회복, 내 크리처 모두 1 회복, 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'l_tavern', name: '술집', attr: 'L', type: 'creature', rarity: 'common', pack: 'G1',
    fieldAura: 'holy_ward',
    lore: "문을 열면 따뜻한 불빛이 반긴다. 한 잔 걸치고 나면 상처가 아물고 다시 싸울 기운이 난다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 5, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 1}], "text": "등장: 내 영웅 1 회복, 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 3, "atk": 0, "hp": 7, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 1}], "text": "등장: 내 영웅 1 회복, 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 4, "atk": 0, "hp": 9, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 2}], "text": "등장: 내 영웅 2 회복, 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'l_true_mirror', name: '진실의 거울', attr: 'L', type: 'spell', rarity: 'common', spellCat: '강화', castMode: '즉시', pack: 'G2',
    spellCats: ["강화", "회복"],
    lore: "거울 앞에 서면 속은 것이 없어진다. 어둠에 물든 기운도 성광 아래에서는 맑게 씻긴다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "cleanseAllAlly"}, {"op": "buffAllAlly", "atk": 0, "hp": 1}], "text": "내 크리처 모두의 독을 정화하고 체력 +1."},
      {"cost": 2, "target": "none", "eff": [{"op": "cleanseAllAlly"}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "내 크리처 모두의 독을 정화하고 +1/+1."},
      {"cost": 3, "target": "none", "eff": [{"op": "cleanseAllAlly"}, {"op": "buffAllAlly", "atk": 1, "hp": 1}, {"op": "healHero", "v": 1}], "text": "내 크리처 모두의 독을 정화하고 +1/+1, 내 영웅 1 회복."}
    ]
  });
  // --- 어둠(D) — 마녀:제논 요른다 · 암살자:노스란 · 다크나이트 · 데빌:틴타르카 · 데몬:자카라 · 다크엘프 궁수 · 시체조종 · 현자의 스켈레톤 · 제르나의 독화살 · 거울유령 ---
  C.push({
    id: 'd_mage_xenon_yornda', name: '마녀:제논 요른다', attr: 'D', type: 'creature', rarity: 'hero', pack: 'WNB',
    fieldAura: 'abyss_mist',
    lore: "안개가 깔리면 마녀의 주문이 한층 깊어진다. 지팡이끝이 흔들릴 때마다 어둠의 불꽃이 적진에 떨어진다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 6, "def": 0, "kw": [], "spellTrigger": {"dmgRandom": 1}, "text": "등장: 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 5, "atk": 6, "hp": 8, "def": 0, "kw": [], "spellTrigger": {"dmgRandom": 2}, "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 1 피해, 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 6, "atk": 8, "hp": 11, "def": 1, "kw": [], "spellTrigger": {"dmgRandom": 2}, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 2 피해, 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'd_assassin_nosran', name: '암살자:노스란', attr: 'D', type: 'creature', rarity: 'hero', pack: 'G4',
    lore: "어둠 속에서 소리도 없이 나타난다. 그가 검을 뽑으면 약한 적부터 차례로 어둠으로 사라진다.",
    lv: [
      {"cost": 5, "atk": 5, "hp": 6, "def": 0, "kw": ["ambush"], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 2}], "text": "매복. 등장: 공격력 2 이하의 무작위 적 크리처 1명을 파괴한다."},
      {"cost": 6, "atk": 7, "hp": 8, "def": 0, "kw": ["ambush"], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 3}], "text": "매복. 등장: 공격력 3 이하의 무작위 적 크리처 1명을 파괴한다."},
      {"cost": 7, "atk": 9, "hp": 10, "def": 1, "kw": ["ambush"], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 4}], "text": "매복. 등장: 공격력 4 이하의 무작위 적 크리처 1명을 파괴한다."}
    ]
  });
  C.push({
    id: 'd_dark_knight', name: '다크나이트', attr: 'D', type: 'creature', rarity: 'legend', pack: 'G1',
    lore: "어둠을 벼려 만든 흑검은 갑옷째로 꿰뚫는다. 이름 없는 기사지만, 그 검 앞에 두꺼운 방패는 없다.",
    lv: [
      {"cost": 4, "atk": 5, "hp": 6, "def": 0, "kw": ["pierce"], "ignoreDef": true, "text": "관통, 방어 무시."},
      {"cost": 5, "atk": 7, "hp": 8, "def": 0, "kw": ["pierce"], "ignoreDef": true, "entry": [{"op": "addRes", "attr": "D", "v": 1}], "text": "관통, 방어 무시. 등장: 어둠 +1."},
      {"cost": 6, "atk": 9, "hp": 10, "def": 1, "kw": ["pierce"], "ignoreDef": true, "entry": [{"op": "addRes", "attr": "D", "v": 1}], "death": [{"op": "dmgEnemyHero", "v": 2}], "text": "관통, 방어 무시. 등장: 어둠 +1. 유언: 상대 영웅에게 2 피해."}
    ]
  });
  C.push({
    id: 'd_devil_tintarka', name: '데빌:틴타르카', attr: 'D', type: 'creature', rarity: 'legend', pack: 'G1',
    lore: "악마의 손톱에 긁히면 피뿐 아니라 기운까지 빨린다. 빨아들인 기운만큼 악마는 더 강해진다.",
    lv: [
      {"cost": 3, "atk": 5, "hp": 5, "def": 0, "kw": ["vamp"], "text": "흡혈."},
      {"cost": 4, "atk": 7, "hp": 6, "def": 0, "kw": ["vamp"], "text": "흡혈."},
      {"cost": 5, "atk": 9, "hp": 7, "def": 0, "kw": ["vamp"], "entry": [{"op": "addRes", "attr": "D", "v": 1}], "text": "흡혈. 등장: 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_demon_zakara', name: '데몬:자카라', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "쓰러질 때에도 밑져야 본전인 악마. 녀석이 쓰러지면 적의 손패 한 장이 함께 무덤으로 끌려간다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 7, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "D", "v": 1}], "death": [{"op": "discardRandomEnemy", "n": 1}], "text": "등장: 어둠 +1. 유언: 상대 손패 1장을 무덤으로 보낸다."},
      {"cost": 5, "atk": 6, "hp": 9, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "D", "v": 1}], "death": [{"op": "discardRandomEnemy", "n": 1}], "text": "등장: 어둠 +1. 유언: 상대 손패 1장을 무덤으로 보낸다."},
      {"cost": 6, "atk": 8, "hp": 11, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "D", "v": 2}], "death": [{"op": "discardRandomEnemy", "n": 2}], "text": "등장: 어둠 +2. 유언: 상대 손패 2장을 무덤으로 보낸다."}
    ]
  });
  C.push({
    id: 'd_dark_elf_archer', name: '다크엘프 궁수', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G1',
    lore: "어둠 속에 숨어 있다가 시위를 놓는다. 보랏빛 독화살은 맞은 적을 천천히 어둠으로 물들인다.",
    lv: [
      {"cost": 3, "atk": 4, "hp": 2, "def": 0, "kw": ["ambush"], "poisonStrike": 2, "text": "매복. 공격한 적 크리처에게 독 2 부여."},
      {"cost": 4, "atk": 6, "hp": 4, "def": 0, "kw": ["ambush"], "poisonStrike": 2, "text": "매복. 공격한 적 크리처에게 독 2 부여."},
      {"cost": 5, "atk": 8, "hp": 5, "def": 0, "kw": ["ambush"], "poisonStrike": 3, "text": "매복. 공격한 적 크리처에게 독 3 부여."}
    ]
  });
  C.push({
    id: 'd_corpse_puppet', name: '시체조종', attr: 'D', type: 'spell', rarity: 'epic', spellCat: '저주', castMode: '즉시', pack: 'G1',
    spellCats: ["부활", "제거"],
    lore: "무덤 위로 보랏빛 실이 흐르면 쓰러진 자가 다시 일어선다. 이번에는 내 편으로.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "reviveFromCemetery", "n": 1, "hpPct": 50}], "text": "내 묘지에서 무작위 아군 크리처 1장을 빈 레인에 부활(최대 HP의 50%)."},
      {"cost": 4, "target": "none", "eff": [{"op": "reviveFromCemetery", "n": 1, "hpPct": 75}], "text": "내 묘지에서 무작위 아군 크리처 1장을 빈 레인에 부활(최대 HP의 75%)."},
      {"cost": 5, "target": "none", "eff": [{"op": "reviveFromCemetery", "n": 1, "hpPct": 100}, {"op": "addRes", "attr": "D", "v": 1}], "text": "내 묘지에서 무작위 아군 크리처 1장을 빈 레인에 완전히 부활. 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_skeleton_sage', name: '현자의 스켈레톤', attr: 'D', type: 'creature', rarity: 'rare', pack: 'G4',
    lore: "죽어서도 지식을 놓지 못한 현자. 해골 손끝에서 푸른 마력이 차오른다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 5, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "text": "매 내 턴 시작 시 마나 +1."},
      {"cost": 3, "atk": 0, "hp": 7, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "death": [{"op": "addRes", "attr": "D", "v": 1}], "text": "매 내 턴 시작 시 마나 +1. 유언: 어둠 +1."},
      {"cost": 4, "atk": 1, "hp": 9, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 2}, "death": [{"op": "addRes", "attr": "D", "v": 1}], "text": "매 내 턴 시작 시 마나 +2. 유언: 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_curse_arrow', name: '제르나의 독화살', attr: 'D', type: 'spell', rarity: 'rare', spellCat: '저주', castMode: '지정', pack: 'G2',
    spellCats: ["공격", "약화"],
    lore: "제르나의 독화살은 한 번에 둘을 노린다. 꿰뚫린 적과, 그 뒤의 영웅까지.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2}, {"op": "poisonChosenEnemy", "v": 2}, {"op": "dmgEnemyHero", "v": 1}], "text": "지정한 적 크리처 1명에게 2 피해, 독 2 부여. 상대 영웅에게 1 피해."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}, {"op": "poisonChosenEnemy", "v": 2}, {"op": "dmgEnemyHero", "v": 1}], "text": "지정한 적 크리처 1명에게 3 피해, 독 2 부여. 상대 영웅에게 1 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "poisonChosenEnemy", "v": 3}, {"op": "dmgEnemyHero", "v": 2}], "text": "지정한 적 크리처 1명에게 4 피해, 독 3 부여. 상대 영웅에게 2 피해."}
    ]
  });
  C.push({
    id: 'd_mirror_ghost', name: '거울유령', attr: 'D', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "거울 속 유령은 하나가 아니다. 거울이 깨질 때마다 작은 해골들이 따라 나온다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "summonToken", "token": "tok_skeleton", "count": 1}], "text": "등장: 빈 칸에 해골(1/1) 1명 소환."},
      {"cost": 3, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "summonToken", "token": "tok_skeleton", "count": 1}], "text": "등장: 빈 칸에 해골(1/1) 1명 소환."},
      {"cost": 4, "atk": 2, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "summonToken", "token": "tok_skeleton", "count": 2}], "text": "등장: 빈 칸에 해골(1/1) 2명 소환."}
    ]
  });
  // --- 자연(N) — 붉은 달빛 충전기 · 잠복덩굴 · 소환진 지우기 · 야수화 열매 · 고치함정 · 거대개미 여왕 · 나그네 쥐 · 움직이는 버섯 · 무리 사냥의 기본 · 무리위협 ---
  C.push({
    id: 'n_red_moon_charger', name: '붉은 달빛 충전기', attr: 'N', type: 'creature', rarity: 'legend', pack: 'WNB',
    lore: "붉은 달빛을 모아 아군에게 나눠 준다. 충전될수록 아군의 힘이 차오르고 자연의 기운이 돌아온다.",
    lv: [
      {"cost": 3, "atk": 0, "hp": 8, "def": 0, "kw": [], "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "등장: 내 크리처 모두 공격력 +1. 매 내 턴 시작 시 자연 +1."},
      {"cost": 4, "atk": 0, "hp": 10, "def": 0, "kw": [], "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "등장: 내 크리처 모두 +1/+1. 매 내 턴 시작 시 자연 +1."},
      {"cost": 5, "atk": 0, "hp": 12, "def": 1, "kw": [], "turnRes": {"attr": "N", "v": 2}, "entry": [{"op": "buffAllAlly", "atk": 2, "hp": 1}], "text": "등장: 내 크리처 모두 +2/+1. 매 내 턴 시작 시 자연 +2."}
    ]
  });
  C.push({
    id: 'n_lurking_vine', name: '잠복덩굴', attr: 'N', type: 'creature', rarity: 'epic', pack: 'WNB',
    lore: "풀숲에 엎드려 있다가 발소리가 가까워지면 한순간에 덮친다. 가시에는 독이 묻어 있다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 2, "def": 0, "kw": ["ambush"], "poisonStrike": 1, "text": "매복. 공격한 적 크리처에게 독 1 부여."},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": ["ambush"], "poisonStrike": 2, "text": "매복. 공격한 적 크리처에게 독 2 부여."},
      {"cost": 4, "atk": 5, "hp": 6, "def": 0, "kw": ["ambush"], "poisonStrike": 2, "text": "매복. 공격한 적 크리처에게 독 2 부여."}
    ]
  });
  C.push({
    id: 'n_summon_circle_erase', name: '소환진 지우기', attr: 'N', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'G3',
    spellCats: ["광역", "제거"],
    lore: "소환진을 거꾸로 그으면 불려 나온 존재들은 힘을 잃고, 마법사는 주문서를 놓친다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "discardRandomEnemy", "n": 1}], "text": "모든 적 크리처에게 2 피해, 상대 손패 1장을 무덤으로 보낸다."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "discardRandomEnemy", "n": 2}], "text": "모든 적 크리처에게 2 피해, 상대 손패 2장을 무덤으로 보낸다."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "discardRandomEnemy", "n": 2}], "text": "모든 적 크리처에게 3 피해, 상대 손패 2장을 무덤으로 보낸다."}
    ]
  });
  C.push({
    id: 'n_beastify_fruit', name: '야수화 열매', attr: 'N', type: 'spell', rarity: 'epic', spellCat: '강화', castMode: '지정', pack: 'WNB',
    spellCats: ["강화", "회복"],
    lore: "한 입 베어 물면 지친 몸에 야성의 힘이 솟는다. 상처는 아물고 송곳니는 더 날카로워진다.",
    lv: [
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 2, "hp": 2}, {"op": "healChosenAlly", "v": 2}], "text": "지정한 아군 크리처 1명 +2/+2, 2 회복."},
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 3, "hp": 3}, {"op": "healChosenAlly", "v": 2}], "text": "지정한 아군 크리처 1명 +3/+3, 2 회복."},
      {"cost": 4, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 4, "hp": 4}, {"op": "healChosenAlly", "v": 3}, {"op": "grantKeywordChosenAlly", "kw": "pierce"}], "text": "지정한 아군 크리처 1명 +4/+4, 3 회복 및 관통 부여."}
    ]
  });
  C.push({
    id: 'n_cocoon_trap', name: '고치함정', attr: 'N', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '지정', pack: 'G3',
    spellCats: ["제거", "약화"],
    lore: "덫에 걸린 적은 하얀 고치에 싸여 힘을 잃는다. 고치가 풀리면 그 안에는 작은 개구리만 남아 있다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}], "text": "지정한 적 크리처 1명을 개구리(1/1)로 변신시킨다."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}, {"op": "addRes", "attr": "N", "v": 1}], "text": "지정한 적 크리처 1명을 개구리(1/1)로 변신시키고 자연 +1."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "transformChosenEnemy", "token": "tok_frog"}, {"op": "addRes", "attr": "N", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "지정한 적 크리처 1명을 개구리(1/1)로 변신시키고 자연 +2, 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'n_queen_ant', name: '거대개미 여왕', attr: 'N', type: 'creature', rarity: 'rare', pack: 'WNB',
    lore: "개미굴의 여왕. 여왕이 날개를 떨면 개미들이 우르르 따르며, 따르는 개미들마다 힘이 솟는다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "buffRandomAlly", "atk": 1, "hp": 1, "n": 1}], "text": "등장: 무작위 아군 크리처 1명 +1/+1."},
      {"cost": 3, "atk": 3, "hp": 6, "def": 0, "kw": [], "entry": [{"op": "buffRandomAlly", "atk": 1, "hp": 1, "n": 1}], "text": "등장: 무작위 아군 크리처 1명 +1/+1."},
      {"cost": 4, "atk": 4, "hp": 8, "def": 0, "kw": [], "entry": [{"op": "buffRandomAlly", "atk": 1, "hp": 1, "n": 2}], "text": "등장: 무작위 아군 크리처 2명 +1/+1."}
    ]
  });
  C.push({
    id: 'n_traveling_rat', name: '나그네 쥐', attr: 'N', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "어디든 부지런히 달려가는 작은 쥐. 수가 적지만 몸놀림 하나는 빠르다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 2, "atk": 3, "hp": 4, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 3, "atk": 4, "hp": 6, "def": 0, "kw": ["rush"], "text": "속공."}
    ]
  });
  C.push({
    id: 'n_swarm_mushroom', name: '움직이는 버섯', attr: 'N', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "버섯이 제 발로 걸어간다. 터지면 포자가 흩날리며 적의 얼굴에 날아든다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": [], "death": [{"op": "dmgEnemyHero", "v": 1}], "text": "유언: 상대 영웅에게 1 피해."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "death": [{"op": "dmgEnemyHero", "v": 1}], "text": "유언: 상대 영웅에게 1 피해."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "death": [{"op": "dmgEnemyHero", "v": 2}], "text": "유언: 상대 영웅에게 2 피해."}
    ]
  });
  C.push({
    id: 'n_swarm_hunting', name: '무리 사냥의 기본', attr: 'N', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '즉시', pack: 'G4',
    spellCats: ["공격"],
    lore: "무리 사냥의 기본은 하나다. 한 마리를 몰아서 함께 덮친다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "무작위 적 크리처 1명에게 2 피해."},
      {"cost": 3, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "무작위 적 크리처 1명에게 3 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 3, "n": 2}], "text": "무작위 적 크리처 2명에게 3 피해."}
    ]
  });
  C.push({
    id: 'n_pack_threat', name: '무리위협', attr: 'N', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '즉시', pack: 'WNB',
    spellCats: ["약화", "제거"],
    lore: "무리 전체가 울부짖으면 적은 겁을 먹고 주문서를 떨어뜨린다. 무리의 위협은 말보다 빠르다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}], "text": "상대 손패 1장을 무덤으로 보낸다."},
      {"cost": 2, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}, {"op": "drainEnemyRes", "v": 1}], "text": "상대 손패 1장을 무덤으로 보낸다. 상대의 가장 많은 자원 -1."},
      {"cost": 3, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 2}, {"op": "drainEnemyRes", "v": 1}], "text": "상대 손패 2장을 무덤으로 보낸다. 상대의 가장 많은 자원 -1."}
    ]
  });
  // ============ 🃏 v85 일일 50장 추가 (674 → 724장 · 2D 마비노기 애니풍) ============
  // 구성: 미사용 원작 위키 카드 33장 + 오리지널 17장 — 속성별 10장 (G10·M10·L10·D10·N10)
  // 희귀도: 신화 5 · 전설 7 · 영웅급 13 · 희귀 13 · 일반 12 · 크리처 36 + 주문 14 · 전체 데이터는 work/v85_art/v85_cards_50.json
  // 신규 엔진 훅·토큰 없음 — 기존 op 21종 + 기존 패시브 훅(attackBuff·poisonStrike·spellTrigger·thorns·turnAtkGrow·turnDefGrow·turnHealAllAlly·turnHealHero·turnRandomEnemy·turnRes) + 기존 토큰(tok_goblin·tok_youngtrent)만 사용
  // v82 메커니즘 반영: 매복(ambush) 6장 · 필드 결계(fieldAura) 4장 (m_storm_summon_circle=storm_sea, l_restaurant=holy_ward, d_demon_calamos=abyss_mist, n_forest_archdruid=holy_ward)
  // --- 골드(G) — 딜러:자브 · 고블린 방공호 · 해적의 도박 · 골드러시 · 무색 영혼석 · 고블린 무덤지기 · 랫맨 · 황금 광대 · 산적 · 분노의 저주 ---
  C.push({
    id: 'g_dealer_zab', name: '딜러:자브', attr: 'G', type: 'creature', rarity: 'hero', pack: 'G2',
    lore: "판돈이 오가면 언제나 이 딜러의 웃음소리가 먼저 들린다. 공은 그가 은근슬쩍 챙기고, 패는 상대가 잃는다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 7, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "attackBuff": {"atk": 1}, "entry": [{"op": "drainEnemyRes", "v": 1}, {"op": "addRes", "attr": "G", "v": 2}], "text": "등장: 상대의 가장 많은 자원 -1, 골드 +2. 매 내 턴 시작 시 골드 +1. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 5, "atk": 6, "hp": 10, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "attackBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "drainEnemyRes", "v": 2}, {"op": "addRes", "attr": "G", "v": 2}], "text": "등장: 상대의 가장 많은 자원 -2, 골드 +2. 매 내 턴 시작 시 골드 +1. 공격할 때마다 다른 아군 크리처 +1/+1."},
      {"cost": 6, "atk": 8, "hp": 13, "def": 1, "kw": [], "turnRes": {"attr": "G", "v": 2}, "attackBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "drainEnemyRes", "v": 2}, {"op": "addRes", "attr": "G", "v": 3}], "text": "등장: 상대의 가장 많은 자원 -2, 골드 +3. 매 내 턴 시작 시 골드 +2. 공격할 때마다 다른 아군 크리처 +1/+1."}
    ]
  });
  C.push({
    id: 'g_goblin_bunker', name: '고블린 방공호', attr: 'G', type: 'creature', rarity: 'legend', pack: 'G4',
    lore: "고블린들이 판 구덩이처럼 생겼지만 방어력만큼은 전설이다. 문을 두드리는 적은 모두 고블린에게 둘러싸인다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 6, "def": 0, "kw": ["guard"], "turnDefGrow": 1, "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 1}], "text": "수호. 등장: 빈 칸에 고블린(1/1) 1명 소환. 매 내 턴 시작 시 방어 +1."},
      {"cost": 4, "atk": 2, "hp": 8, "def": 0, "kw": ["guard", "mres:1"], "turnDefGrow": 1, "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 1}], "text": "수호, 마법 내성 1. 등장: 빈 칸에 고블린(1/1) 1명 소환. 매 내 턴 시작 시 방어 +1."},
      {"cost": 5, "atk": 3, "hp": 10, "def": 1, "kw": ["guard", "mres:2"], "turnDefGrow": 2, "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 2}], "text": "수호, 마법 내성 2. 등장: 빈 칸에 고블린(1/1) 2명 소환. 매 내 턴 시작 시 방어 +2."}
    ]
  });
  C.push({
    id: 'g_pirate_gamble', name: '해적의 도박', attr: 'G', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'G4',
    spellCats: ["공격", "자원"],
    lore: "해적의 도박은 판돈이 곧 칼날이다. 주사위가 굴러간 자리에는 언제나 금화와 피가 함께 남는다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}, {"op": "addRes", "attr": "G", "v": 1}], "text": "무작위 적 크리처 1명에게 3 피해. 골드 +1."},
      {"cost": 3, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 4, "n": 1}, {"op": "addRes", "attr": "G", "v": 2}], "text": "무작위 적 크리처 1명에게 4 피해. 골드 +2."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 4, "n": 2}, {"op": "addRes", "attr": "G", "v": 3}], "text": "무작위 적 크리처 2명에게 4 피해. 골드 +3."}
    ]
  });
  C.push({
    id: 'g_gold_rush', name: '골드러시', attr: 'G', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'G2',
    spellCats: ["자원"],
    lore: "한 번 골드러시가 시작되면 광산의 사금이 눈보다 먼저 쏟아진다. 다음 턴에도 금빛 행운이 이어진다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "nextTurnRes", "attr": "G", "v": 1}], "text": "골드 +2. 다음 턴 시작 시 골드 +1."},
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 4}, {"op": "nextTurnRes", "attr": "G", "v": 1}], "text": "골드 +4. 다음 턴 시작 시 골드 +1."},
      {"cost": 3, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 6}, {"op": "nextTurnRes", "attr": "G", "v": 2}], "text": "골드 +6. 다음 턴 시작 시 골드 +2."}
    ]
  });
  C.push({
    id: 'g_colorless_soulstone', name: '무색 영혼석', attr: 'G', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '즉시', pack: 'G1',
    spellCats: ["자원"],
    lore: "빛도 어둠도 담기지 않은 영혼석은 닿는 순간 색을 바꾼다. 골드로 샀다가 어둠으로 바꿔 쓰는 것이 상인의 비기다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "addRes", "attr": "D", "v": 2}, {"op": "addRes", "attr": "G", "v": 1}], "text": "어둠 +2, 골드 +1."},
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "D", "v": 3}, {"op": "addRes", "attr": "G", "v": 2}], "text": "어둠 +3, 골드 +2."},
      {"cost": 3, "target": "none", "eff": [{"op": "addRes", "attr": "D", "v": 4}, {"op": "addRes", "attr": "G", "v": 2}], "text": "어둠 +4, 골드 +2."}
    ]
  });
  C.push({
    id: 'g_goblin_gravekeeper', name: '고블린 무덤지기', attr: 'G', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "무덤을 지킨다는 말은 곁눈질이다. 고블린 무덤지기는 흙 속의 어둠과 함께 동전 몇 닢을 챙겨 나온다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 3, "def": 0, "kw": [], "death": [{"op": "addRes", "attr": "D", "v": 1}], "text": "유언: 어둠 +1."},
      {"cost": 2, "atk": 4, "hp": 4, "def": 0, "kw": [], "death": [{"op": "addRes", "attr": "D", "v": 1}, {"op": "addRes", "attr": "G", "v": 1}], "text": "유언: 어둠 +1, 골드 +1."},
      {"cost": 3, "atk": 5, "hp": 6, "def": 0, "kw": [], "death": [{"op": "addRes", "attr": "D", "v": 2}, {"op": "addRes", "attr": "G", "v": 1}], "text": "유언: 어둠 +2, 골드 +1."}
    ]
  });
  C.push({
    id: 'g_ratman', name: '랫맨', attr: 'G', type: 'creature', rarity: 'rare', pack: 'WNB',
    lore: "랫맨의 단검에는 쥐독이 발라져 있다. 한 번 긁히면 상처는 작아도 오래 아프다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 4, "def": 0, "kw": ["ambush"], "poisonStrike": 1, "text": "매복. 공격한 적 크리처에게 독 1 부여."},
      {"cost": 3, "atk": 4, "hp": 6, "def": 0, "kw": ["ambush"], "poisonStrike": 1, "text": "매복. 공격한 적 크리처에게 독 1 부여."},
      {"cost": 4, "atk": 6, "hp": 8, "def": 0, "kw": ["ambush"], "poisonStrike": 2, "text": "매복. 공격한 적 크리처에게 독 2 부여."}
    ]
  });
  C.push({
    id: 'g_golden_clown', name: '황금 광대', attr: 'G', type: 'creature', rarity: 'common', pack: 'WNB',
    lore: "황금 광대가 동전을 튕길 때마다 저마다의 주머니가 한 닢씩 무거워진다. 웃음값은 늘 골드로 치른다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 4, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "text": "매 내 턴 시작 시 골드 +1."},
      {"cost": 3, "atk": 4, "hp": 6, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "text": "매 내 턴 시작 시 골드 +1."},
      {"cost": 4, "atk": 5, "hp": 8, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 2}, "text": "매 내 턴 시작 시 골드 +2."}
    ]
  });
  C.push({
    id: 'g_bandit', name: '산적', attr: 'G', type: 'creature', rarity: 'common', pack: 'G4',
    lore: "특별한 재주는 없지만 주먹이 강하다. 골드 냄새를 맡으면 어디든 나타난다.",
    lv: [
      {"cost": 1, "atk": 3, "hp": 4, "def": 0, "kw": [], "text": "특수 능력 없음."},
      {"cost": 2, "atk": 5, "hp": 6, "def": 0, "kw": [], "text": "특수 능력 없음."},
      {"cost": 3, "atk": 7, "hp": 8, "def": 0, "kw": [], "text": "특수 능력 없음."}
    ]
  });
  C.push({
    id: 'g_anger_curse', name: '분노의 저주', attr: 'G', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "저주는 참을수록 커진다. 분노의 저주가 터지는 순간 모든 이의 칼날이 무거워진다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 5, "def": 0, "kw": [], "turnAtkGrow": 1, "text": "매 내 턴 시작 시 공격력 +1."},
      {"cost": 3, "atk": 2, "hp": 6, "def": 0, "kw": [], "turnAtkGrow": 1, "text": "매 내 턴 시작 시 공격력 +1."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 0, "kw": [], "turnAtkGrow": 2, "text": "매 내 턴 시작 시 공격력 +2."}
    ]
  });
  // --- 마나(M) — 마법사 길드장:리안 · 별의 서고 · 폭풍의 소환진 · 마나 샘 · 빙결 창 · 마법사 길드 견습생 · 비전의 사역마 · 냉동소환 · 페어리:요르나 · 비겁한 임프 ---
  C.push({
    id: 'm_guild_archmage', name: '마법사 길드장:리안', attr: 'M', type: 'creature', rarity: 'hero', pack: 'V85',
    lore: "마법사 길드의 탑을 지키는 자. 그의 지팡이가 별을 가리킬 때마다 적진에는 푸른 유성이 떨어진다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 6, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"dmgRandom": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 5, "atk": 5, "hp": 8, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"dmgRandom": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 6, "atk": 7, "hp": 11, "def": 1, "kw": [], "turnRes": {"attr": "M", "v": 2}, "spellTrigger": {"dmgRandom": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "등장: 마나 +2. 매 내 턴 시작 시 마나 +2. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_star_library', name: '별의 서고', attr: 'M', type: 'creature', rarity: 'legend', pack: 'V85',
    lore: "밤이 깊어지면 별의 서고의 책들이 스스로 페이지를 넘긴다. 한 장이 넘어갈 때마다 푸른 지혜가 잔잔히 흘러나온다.",
    lv: [
      {"cost": 3, "atk": 0, "hp": 7, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 4, "atk": 1, "hp": 9, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 5, "atk": 2, "hp": 12, "def": 1, "kw": [], "turnRes": {"attr": "M", "v": 2}, "spellTrigger": {"res": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "등장: 마나 +2. 매 내 턴 시작 시 마나 +2. 내가 주문을 시전할 때마다 마나 +2."}
    ]
  });
  C.push({
    id: 'm_storm_summon_circle', name: '폭풍의 소환진', attr: 'M', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'V85',
    spellCats: ["광역", "공격"],
    fieldAura: 'storm_sea',
    lore: "고대 마법사 길드가 봉인해 둔 폭풍의 문. 마법진이 열리면 잠시 동안 하늘도 땅도 모두 벼락에 눌린다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 1}], "text": "모든 적 크리처에게 1 피해. 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}], "text": "모든 적 크리처에게 2 피해. 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}], "text": "모든 적 크리처에게 3 피해. 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."}
    ]
  });
  C.push({
    id: 'm_mana_spring', name: '마나 샘', attr: 'M', type: 'creature', rarity: 'epic', pack: 'V85',
    lore: "마나가 솟는 샘 곁에 서 있으면 누구든 마력이 차오른다. 병사들은 이 샘을 두고 작은 성지라 부른다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 6, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "attackBuff": {"atk": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}, {"op": "healHero", "v": 1}], "text": "등장: 마나 +1, 내 영웅 1 회복. 매 내 턴 시작 시 마나 +1. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 4, "atk": 2, "hp": 8, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "attackBuff": {"atk": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "healHero", "v": 1}], "text": "등장: 마나 +2, 내 영웅 1 회복. 매 내 턴 시작 시 마나 +1. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 5, "atk": 3, "hp": 10, "def": 1, "kw": [], "turnRes": {"attr": "M", "v": 2}, "attackBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "healHero", "v": 2}], "text": "등장: 마나 +2, 내 영웅 2 회복. 매 내 턴 시작 시 마나 +2. 공격할 때마다 다른 아군 크리처 +1/+1."}
    ]
  });
  C.push({
    id: 'm_ice_lance', name: '빙결 창', attr: 'M', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '지정', pack: 'V85',
    spellCats: ["공격", "약화"],
    lore: "마법사 길드 견습생들이 가장 먼저 배우는 공격 마법. 창이 꿰뚫고 지나간 자리는 얼음에 묶여 힘을 잃는다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}, {"op": "debuffChosenEnemy", "atk": -1}], "text": "지정한 적 크리처 1명에게 3 피해, 공격력 -1."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "debuffChosenEnemy", "atk": -2}], "text": "지정한 적 크리처 1명에게 4 피해, 공격력 -2."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5, "ignoreDef": true}, {"op": "debuffChosenEnemy", "atk": -2}], "text": "지정한 적 크리처 1명에게 방어 무시 5 피해, 공격력 -2."}
    ]
  });
  C.push({
    id: 'm_guild_apprentice', name: '마법사 길드 견습생', attr: 'M', type: 'creature', rarity: 'common', pack: 'V85',
    lore: "아직 주문도 서툴지만 손끝의 마나 불꽃만큼은 누구보다 반짝인다. 길드의 내일이 여기서 자란다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1."},
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1."},
      {"cost": 3, "atk": 3, "hp": 6, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "등장: 마나 +2."}
    ]
  });
  C.push({
    id: 'm_arcane_familiar', name: '비전의 사역마', attr: 'M', type: 'creature', rarity: 'epic', pack: 'V85',
    lore: "주문이 울릴 때마다 사역마가 먼저 달려 나간다. 작은 몸집이지만 마나를 실어 나르는 속도만큼은 일품이다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 2, "def": 0, "kw": ["rush"], "spellTrigger": {"res": 1}, "text": "속공. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 3, "atk": 3, "hp": 3, "def": 0, "kw": ["rush"], "spellTrigger": {"res": 1}, "text": "속공. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 4, "atk": 4, "hp": 4, "def": 0, "kw": ["rush"], "spellTrigger": {"res": 2}, "text": "속공. 내가 주문을 시전할 때마다 마나 +2."}
    ]
  });
  C.push({
    id: 'm_frozen_summon', name: '냉동소환', attr: 'M', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '지정', pack: 'G3',
    spellCats: ["약화", "제거"],
    lore: "원작에서는 묘지에서 기다리던 함정이었다. 이번에는 직접 얼음을 부려 적의 입을 봉한다.",
    lv: [
      {"cost": 1, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -1}], "text": "지정한 적 크리처 1명을 침묵시키고 공격력 -1."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -2}], "text": "지정한 적 크리처 1명을 침묵시키고 공격력 -2."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -3}], "text": "지정한 적 크리처 1명을 침묵시키고 공격력 -3."}
    ]
  });
  C.push({
    id: 'm_fairy_yorna', name: '페어리:요르나', attr: 'M', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "요르나는 붙잡히지 않는다. 어느 칸에 있을지 아무도 모르지만, 그녀가 지나간 자리엔 마력이 남는다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 1, "def": 0, "kw": ["rush"], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "속공. 등장: 마나 +1."},
      {"cost": 3, "atk": 4, "hp": 2, "def": 0, "kw": ["rush"], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "속공. 등장: 마나 +1."},
      {"cost": 4, "atk": 6, "hp": 3, "def": 0, "kw": ["rush"], "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "속공. 등장: 마나 +2."}
    ]
  });
  C.push({
    id: 'm_coward_imp', name: '비겁한 임프', attr: 'M', type: 'creature', rarity: 'common', pack: 'G3',
    lore: "정면 승부는 사양한다. 하지만 등 뒤에서 툭 튀어나와 마력 한 움큼을 챙겨 달아나는 솜씨만은 일품이다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": ["ambush"], "entry": [{"op": "drainEnemyRes", "v": 1}], "text": "매복. 등장: 상대의 가장 많은 자원 -1."},
      {"cost": 2, "atk": 4, "hp": 3, "def": 0, "kw": ["ambush"], "entry": [{"op": "drainEnemyRes", "v": 1}], "text": "매복. 등장: 상대의 가장 많은 자원 -1."},
      {"cost": 3, "atk": 5, "hp": 5, "def": 0, "kw": ["ambush"], "entry": [{"op": "drainEnemyRes", "v": 2}], "text": "매복. 등장: 상대의 가장 많은 자원 -2."}
    ]
  });
  // --- 빛(L) — 타이론의 동상 · 교수 · 동등한 평화 · 투망 전사 · 레스토랑 · 공성탱크 · 기계병사 · 주문약화 · 초보 도둑 · 용병 ---
  C.push({
    id: 'l_tiron_statue', name: '타이론의 동상', attr: 'L', type: 'creature', rarity: 'hero', pack: 'G2',
    lore: "영웅 타이론의 동상은 광장이 위험에 빠질 때마다 스스로 눈을 뜬다. 그 방패 앞에서는 어떤 어둠도 길을 잃는다.",
    lv: [
      {"cost": 4, "atk": 2, "hp": 9, "def": 0, "kw": ["guard", "mres:1"], "turnDefGrow": 1, "entry": [{"op": "healHero", "v": 1}], "text": "수호, 마법 내성 1. 등장: 내 영웅 1 회복. 매 내 턴 시작 시 방어 +1."},
      {"cost": 5, "atk": 3, "hp": 12, "def": 0, "kw": ["guard", "mres:2"], "turnDefGrow": 1, "entry": [{"op": "healHero", "v": 2}, {"op": "healAllAllyCreatures", "v": 1}], "text": "수호, 마법 내성 2. 등장: 내 영웅 2 회복, 내 크리처 모두 1 회복. 매 내 턴 시작 시 방어 +1."},
      {"cost": 6, "atk": 4, "hp": 15, "def": 1, "kw": ["guard", "mres:2"], "turnDefGrow": 2, "entry": [{"op": "healHero", "v": 2}, {"op": "healAllAllyCreatures", "v": 1}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "수호, 마법 내성 2. 등장: 내 영웅 2 회복, 내 크리처 모두 1 회복 및 +1/+1. 매 내 턴 시작 시 방어 +2."}
    ]
  });
  C.push({
    id: 'l_professor', name: '교수', attr: 'L', type: 'creature', rarity: 'legend', pack: 'WNB',
    lore: "교수의 강의가 시작되면 창밖의 햇살까지 책상 위로 모여든다. 제자들이 지친 날이면 꼭 한 잔의 따뜻한 빛을 내어 준다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 5, "def": 0, "kw": [], "turnRes": {"attr": "L", "v": 1}, "turnHealHero": 1, "entry": [{"op": "addRes", "attr": "L", "v": 1}], "text": "등장: 빛 +1. 매 내 턴 시작 시 빛 +1, 내 영웅 1 회복."},
      {"cost": 4, "atk": 2, "hp": 8, "def": 0, "kw": [], "turnRes": {"attr": "L", "v": 1}, "turnHealHero": 1, "entry": [{"op": "addRes", "attr": "L", "v": 1}], "text": "등장: 빛 +1. 매 내 턴 시작 시 빛 +1, 내 영웅 1 회복."},
      {"cost": 5, "atk": 3, "hp": 11, "def": 1, "kw": [], "turnRes": {"attr": "L", "v": 2}, "turnHealHero": 2, "entry": [{"op": "addRes", "attr": "L", "v": 2}], "text": "등장: 빛 +2. 매 내 턴 시작 시 빛 +2, 내 영웅 2 회복."}
    ]
  });
  C.push({
    id: 'l_peace_symbol', name: '동등한 평화', attr: 'L', type: 'spell', rarity: 'legend', spellCat: '마법', castMode: '즉시', pack: 'WNB',
    spellCats: ["약화", "회복"],
    lore: "동등한 평화는 이기는 평화가 아니다. 서로의 손에서 무기를 내려놓게 하고, 상처만 조용히 감싸 준다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}, {"op": "healHero", "v": 1}], "text": "상대 손패 1장을 무덤으로 보낸다. 내 영웅 1 회복."},
      {"cost": 3, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}, {"op": "healHero", "v": 2}, {"op": "buffAllAlly", "atk": 0, "hp": 1}], "text": "상대 손패 1장을 무덤으로 보낸다. 내 영웅 2 회복, 내 크리처 모두 체력 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 2}, {"op": "healHero", "v": 2}, {"op": "buffAllAlly", "atk": 0, "hp": 1}], "text": "상대 손패 2장을 무덤으로 보낸다. 내 영웅 2 회복, 내 크리처 모두 체력 +1."}
    ]
  });
  C.push({
    id: 'l_net_warrior', name: '투망 전사', attr: 'L', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "그물이 날아오는 소리는 들리지 않는다. 잡히고 나서야 적은 자신의 손패가 한 장 줄어든 것을 깨닫는다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": ["ambush"], "entry": [{"op": "discardRandomEnemy", "n": 1}], "text": "매복. 등장: 상대 손패 1장을 무덤으로 보낸다."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 0, "kw": ["ambush"], "entry": [{"op": "discardRandomEnemy", "n": 1}], "text": "매복. 등장: 상대 손패 1장을 무덤으로 보낸다."},
      {"cost": 5, "atk": 6, "hp": 8, "def": 0, "kw": ["ambush"], "entry": [{"op": "discardRandomEnemy", "n": 1}, {"op": "drainEnemyRes", "v": 1}], "text": "매복. 등장: 상대 손패 1장을 무덤으로 보낸다. 상대의 가장 많은 자원 -1."}
    ]
  });
  C.push({
    id: 'l_restaurant', name: '레스토랑', attr: 'L', type: 'creature', rarity: 'epic', pack: 'WNB',
    fieldAura: 'holy_ward',
    lore: "한 끼의 따뜻한 요리는 지친 병사에게도 다시 싸울 힘을 준다. 문이 열릴 때마다 성광 같은 온기가 번진다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 5, "def": 0, "kw": [], "turnHealAllAlly": 1, "entry": [{"op": "healHero", "v": 1}], "text": "등장: 내 영웅 1 회복. 매 내 턴 시작 시 내 크리처 모두 1 회복. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 3, "atk": 0, "hp": 7, "def": 0, "kw": [], "turnHealAllAlly": 1, "entry": [{"op": "healHero", "v": 2}], "text": "등장: 내 영웅 2 회복. 매 내 턴 시작 시 내 크리처 모두 1 회복. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 4, "atk": 1, "hp": 9, "def": 0, "kw": [], "turnHealAllAlly": 1, "entry": [{"op": "healHero", "v": 2}, {"op": "healAllAllyCreatures", "v": 2}], "text": "등장: 내 영웅 2 회복, 내 크리처 모두 2 회복. 매 내 턴 시작 시 내 크리처 모두 1 회복. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'l_siege_tank', name: '공성탱크', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G4',
    lore: "한 번 자리를 잡으면 좀처럼 물러나지 않는다. 부딪히는 쪽이 오히려 다친다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 6, "def": 0, "kw": ["guard"], "thorns": 1, "text": "수호. 공격받을 때마다 공격한 적에게 1 피해."},
      {"cost": 4, "atk": 2, "hp": 8, "def": 0, "kw": ["guard"], "thorns": 2, "text": "수호. 공격받을 때마다 공격한 적에게 2 피해."},
      {"cost": 5, "atk": 3, "hp": 11, "def": 1, "kw": ["guard"], "thorns": 3, "text": "수호. 공격받을 때마다 공격한 적에게 3 피해."}
    ]
  });
  C.push({
    id: 'l_machine_soldier', name: '기계병사', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G4',
    lore: "성광으로 깨어난 기계병사는 명령을 기다리지 않는다. 빛이 닿는 곳이면 어디든 서서 전열을 지킨다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 4, "def": 0, "kw": [], "text": "특수 능력 없음."},
      {"cost": 3, "atk": 5, "hp": 6, "def": 0, "kw": [], "text": "특수 능력 없음."},
      {"cost": 4, "atk": 7, "hp": 8, "def": 0, "kw": [], "text": "특수 능력 없음."}
    ]
  });
  C.push({
    id: 'l_spell_weaken', name: '주문약화', attr: 'L', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '지정', pack: 'G2',
    spellCats: ["약화", "제거"],
    lore: "원작에서는 묘지에서 주문을 약화시키는 함정이었다. 이번에는 성광의 고리로 직접 적의 입을 봉한다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "drainEnemyRes", "v": 1}], "text": "지정한 적 크리처 1명을 침묵시키고 상대의 가장 많은 자원 -1."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "drainEnemyRes", "v": 1}, {"op": "debuffChosenEnemy", "atk": -2}], "text": "지정한 적 크리처 1명을 침묵시키고 상대의 가장 많은 자원 -1, 공격력 -2."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "drainEnemyRes", "v": 2}, {"op": "debuffChosenEnemy", "atk": -3}], "text": "지정한 적 크리처 1명을 침묵시키고 상대의 가장 많은 자원 -2, 공격력 -3."}
    ]
  });
  C.push({
    id: 'l_young_thief', name: '초보 도둑', attr: 'L', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "아직 서툴러서 발소리가 들킨다. 그래도 발만큼은 누구보다 빠르다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 3, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 2, "atk": 3, "hp": 4, "def": 0, "kw": ["rush"], "text": "속공."},
      {"cost": 3, "atk": 4, "hp": 6, "def": 0, "kw": ["rush"], "text": "속공."}
    ]
  });
  C.push({
    id: 'l_mercenary', name: '용병', attr: 'L', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "의뢰비만 제때 나온다면 어느 편에서든 싸운다. 그래도 받은 검만큼은 늘 성실히 휘두른다.",
    lv: [
      {"cost": 2, "atk": 4, "hp": 4, "def": 0, "kw": [], "text": "특수 능력 없음."},
      {"cost": 3, "atk": 6, "hp": 6, "def": 0, "kw": [], "text": "특수 능력 없음."},
      {"cost": 4, "atk": 8, "hp": 8, "def": 0, "kw": [], "text": "특수 능력 없음."}
    ]
  });
  // --- 어둠(D) — 데몬:칼라모스 · 서큐버스 · 타노르의 간수장 · 어둠의 고양이 상인 · 지옥의 바퀴 · 유령선 · 지옥으로 · 최면술 · 도시쥐 · 타락승려 ---
  C.push({
    id: 'd_demon_calamos', name: '데몬:칼라모스', attr: 'D', type: 'creature', rarity: 'hero', pack: 'G4',
    fieldAura: 'abyss_mist',
    lore: "심연에서 올라온 데몬의 왕. 그가 발을 딛을 때마다 보랏빛 안개가 피어올라 어둠의 주문을 한층 더 깊게 만든다.",
    lv: [
      {"cost": 5, "atk": 6, "hp": 12, "def": 0, "kw": ["vamp"], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "흡혈. 등장: 무작위 적 크리처 1명에게 2 피해, 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."},
      {"cost": 6, "atk": 8, "hp": 15, "def": 1, "kw": ["vamp"], "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "흡혈. 등장: 무작위 적 크리처 1명에게 3 피해, 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."},
      {"cost": 7, "atk": 10, "hp": 18, "def": 1, "kw": ["vamp"], "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "흡혈. 등장: 무작위 적 크리처 1명에게 3 피해, 어둠 +1, 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."}
    ]
  });
  C.push({
    id: 'd_succubus', name: '서큐버스', attr: 'D', type: 'creature', rarity: 'hero', pack: 'G1',
    lore: "서큐버스의 미소를 본 자는 손에 쥔 카드도 잊어버린다. 그가 지나간 자리에는 어둠과 공허만 남는다.",
    lv: [
      {"cost": 4, "atk": 5, "hp": 5, "def": 0, "kw": ["vamp"], "attackBuff": {"atk": 1}, "entry": [{"op": "drainEnemyRes", "v": 1}, {"op": "discardRandomEnemy", "n": 1}], "text": "흡혈. 등장: 상대의 가장 많은 자원 -1, 상대 손패 1장을 무덤으로 보낸다. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 5, "atk": 7, "hp": 6, "def": 0, "kw": ["vamp"], "attackBuff": {"atk": 1}, "entry": [{"op": "drainEnemyRes", "v": 1}, {"op": "discardRandomEnemy", "n": 1}], "text": "흡혈. 등장: 상대의 가장 많은 자원 -1, 상대 손패 1장을 무덤으로 보낸다. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 6, "atk": 9, "hp": 8, "def": 1, "kw": ["vamp"], "attackBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "drainEnemyRes", "v": 2}, {"op": "discardRandomEnemy", "n": 2}], "text": "흡혈. 등장: 상대의 가장 많은 자원 -2, 상대 손패 2장을 무덤으로 보낸다. 공격할 때마다 다른 아군 크리처 +1/+1."}
    ]
  });
  C.push({
    id: 'd_tanor_jailer', name: '타노르의 간수장', attr: 'D', type: 'creature', rarity: 'legend', pack: 'G3',
    lore: "타노르의 감옥에서는 아무도 도망치지 못한다. 간수장의 사슬이 팽팽해지면 약한 자부터 감옥 속으로 끌려간다.",
    lv: [
      {"cost": 4, "atk": 2, "hp": 9, "def": 0, "kw": ["guard", "mres:1"], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 2}], "text": "수호, 마법 내성 1. 등장: 공격력 2 이하의 무작위 적 크리처 1명을 파괴한다."},
      {"cost": 5, "atk": 3, "hp": 12, "def": 0, "kw": ["guard", "mres:1"], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 3}], "text": "수호, 마법 내성 1. 등장: 공격력 3 이하의 무작위 적 크리처 1명을 파괴한다."},
      {"cost": 6, "atk": 4, "hp": 15, "def": 1, "kw": ["guard", "mres:2"], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 4}], "text": "수호, 마법 내성 2. 등장: 공격력 4 이하의 무작위 적 크리처 1명을 파괴한다."}
    ]
  });
  C.push({
    id: 'd_dark_cat_merchant', name: '어둠의 고양이 상인', attr: 'D', type: 'creature', rarity: 'legend', pack: 'G3',
    lore: "밤 시장의 고양이 상인은 웃으면서 물건을 팔고, 발밑으로는 남의 카드 한 장을 슬쩍 챙긴다. 죽어서도 물어 온 카드는 놓지 않는다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 6, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "entry": [{"op": "discardRandomEnemy", "n": 1}], "death": [{"op": "recallRandom", "n": 1}], "text": "등장: 상대 손패 1장을 무덤으로 보낸다. 매 내 턴 시작 시 골드 +1. 유언: 내 묘지에서 무작위 카드 1장을 핸드로 되돌린다."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "entry": [{"op": "discardRandomEnemy", "n": 1}], "death": [{"op": "recallRandom", "n": 1}], "text": "등장: 상대 손패 1장을 무덤으로 보낸다. 매 내 턴 시작 시 골드 +1. 유언: 내 묘지에서 무작위 카드 1장을 핸드로 되돌린다."},
      {"cost": 5, "atk": 4, "hp": 10, "def": 1, "kw": [], "turnRes": {"attr": "G", "v": 2}, "entry": [{"op": "discardRandomEnemy", "n": 2}], "death": [{"op": "recallRandom", "n": 1}], "text": "등장: 상대 손패 2장을 무덤으로 보낸다. 매 내 턴 시작 시 골드 +2. 유언: 내 묘지에서 무작위 카드 1장을 핸드로 되돌린다."}
    ]
  });
  C.push({
    id: 'd_hell_wheel', name: '지옥의 바퀴', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "지옥의 바퀴는 멈추지 않는다. 한 번 굴러가기 시작하면 매 턴 누군가를 짓밟고 불길을 뿌린다.",
    lv: [
      {"cost": 4, "atk": 0, "hp": 8, "def": 0, "kw": [], "turnRandomEnemy": 2, "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "등장: 모든 적 크리처에게 1 피해. 매 내 턴 시작 시 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 5, "atk": 0, "hp": 11, "def": 0, "kw": [], "turnRandomEnemy": 2, "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "등장: 모든 적 크리처에게 1 피해. 매 내 턴 시작 시 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 6, "atk": 1, "hp": 14, "def": 1, "kw": [], "turnRandomEnemy": 3, "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "등장: 모든 적 크리처에게 2 피해. 매 내 턴 시작 시 무작위 적 크리처 1명에게 3 피해."}
    ]
  });
  C.push({
    id: 'd_ghost_ship', name: '유령선', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G2',
    lore: "바다 안개 속에서 유령선이 나타나면 뱃사람들은 배를 돌린다. 도깨비불 대포가 언제든 등을 노린다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 6, "def": 0, "kw": [], "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "death": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 어둠 +1. 유언: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 5, "atk": 4, "hp": 9, "def": 0, "kw": [], "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "death": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 어둠 +1. 유언: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 6, "atk": 5, "hp": 12, "def": 1, "kw": [], "turnRes": {"attr": "D", "v": 2}, "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "death": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 3 피해. 매 내 턴 시작 시 어둠 +2. 유언: 무작위 적 크리처 1명에게 3 피해."}
    ]
  });
  C.push({
    id: 'd_inferno', name: '지옥으로', attr: 'D', type: 'spell', rarity: 'epic', spellCat: '저주', castMode: '즉시', pack: 'G1',
    spellCats: ["제거"],
    lore: "원작에서는 양쪽이 각자 하나씩 제물을 바쳐야 했다. 이번에는 어둠의 손이 적진에서만 제물을 고른다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "destroyRandomEnemy"}], "text": "무작위 적 크리처 1명을 파괴한다."},
      {"cost": 4, "target": "none", "eff": [{"op": "destroyRandomEnemy"}, {"op": "addRes", "attr": "D", "v": 1}], "text": "무작위 적 크리처 1명을 파괴한다. 어둠 +1."},
      {"cost": 5, "target": "none", "eff": [{"op": "destroyRandomEnemy"}, {"op": "destroyWeakRandomEnemy", "maxAtk": 3}], "text": "무작위 적 크리처 1명을 파괴한다. 공격력 3 이하의 무작위 적 크리처 1명을 추가로 파괴한다."}
    ]
  });
  C.push({
    id: 'd_hypnosis', name: '최면술', attr: 'D', type: 'spell', rarity: 'rare', spellCat: '저주', castMode: '지정', pack: 'G4',
    spellCats: ["약화", "제거"],
    lore: "회중시계가 좌우로 흔들리면 적은 자신이 무엇을 하려 했는지 잊는다. 그 사이 숨겨 둔 패도 함께 사라진다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "discardRandomEnemy", "n": 1}], "text": "지정한 적 크리처 1명을 침묵시키고 상대 손패 1장을 무덤으로 보낸다."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "discardRandomEnemy", "n": 1}, {"op": "drainEnemyRes", "v": 1}], "text": "지정한 적 크리처 1명을 침묵시키고 상대 손패 1장을 무덤으로 보낸다. 상대의 가장 많은 자원 -1."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "discardRandomEnemy", "n": 2}, {"op": "drainEnemyRes", "v": 1}], "text": "지정한 적 크리처 1명을 침묵시키고 상대 손패 2장을 무덤으로 보낸다. 상대의 가장 많은 자원 -1."}
    ]
  });
  C.push({
    id: 'd_city_rat', name: '도시쥐', attr: 'D', type: 'creature', rarity: 'rare', pack: 'WNB',
    lore: "도시쥐가 크게 울면 누군가의 주머니가 가벼워진다. 어둠 속에서 나타나 어둠 속으로 사라진다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 2, "def": 0, "kw": ["ambush"], "entry": [{"op": "drainEnemyRes", "v": 1}], "text": "매복. 등장: 상대의 가장 많은 자원 -1."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": ["ambush"], "entry": [{"op": "drainEnemyRes", "v": 1}], "text": "매복. 등장: 상대의 가장 많은 자원 -1."},
      {"cost": 4, "atk": 5, "hp": 6, "def": 0, "kw": ["ambush"], "entry": [{"op": "drainEnemyRes", "v": 2}], "text": "매복. 등장: 상대의 가장 많은 자원 -2."}
    ]
  });
  C.push({
    id: 'd_fallen_monk', name: '타락승려', attr: 'D', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "한때는 빛을 따르던 승려였다. 지금은 어둠을 읊조릴 때마다 곁의 기운이 조금씩 그에게로 빨려 들어간다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "D", "v": 1}, {"op": "drainEnemyRes", "v": 1}], "text": "등장: 어둠 +1, 상대의 가장 많은 자원 -1."},
      {"cost": 3, "atk": 4, "hp": 6, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "D", "v": 1}, {"op": "drainEnemyRes", "v": 1}], "text": "등장: 어둠 +1, 상대의 가장 많은 자원 -1."},
      {"cost": 4, "atk": 6, "hp": 8, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "D", "v": 2}, {"op": "drainEnemyRes", "v": 2}], "text": "등장: 어둠 +2, 상대의 가장 많은 자원 -2."}
    ]
  });
  // --- 자연(N) — 숲의 대드루이드 · 던바튼 수호수 · 엘프 숲 순찰자 · 생명의 나무 씨앗 · 떠돌이 약초꾼 · 가시덩굴 올가미 · 티르코네일 농부 · 약초 달임 · 숲의 꼬마 정령 · 야생의 개화 ---
  C.push({
    id: 'n_forest_archdruid', name: '숲의 대드루이드', attr: 'N', type: 'creature', rarity: 'legend', pack: 'V85',
    fieldAura: 'holy_ward',
    lore: "티르코네일 너머 오래된 숲의 수호자. 그가 지팡이를 들면 숲의 나뭇잎 하나하나가 성광처럼 빛난다.",
    lv: [
      {"cost": 4, "atk": 2, "hp": 8, "def": 0, "kw": [], "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "healHero", "v": 1}], "text": "등장: 내 영웅 1 회복. 매 내 턴 시작 시 자연 +1. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 5, "atk": 3, "hp": 11, "def": 0, "kw": [], "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "healHero", "v": 2}, {"op": "healAllAllyCreatures", "v": 1}], "text": "등장: 내 영웅 2 회복, 내 크리처 모두 1 회복. 매 내 턴 시작 시 자연 +1. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 6, "atk": 4, "hp": 14, "def": 1, "kw": [], "turnRes": {"attr": "N", "v": 2}, "entry": [{"op": "healHero", "v": 2}, {"op": "healAllAllyCreatures", "v": 1}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "등장: 내 영웅 2 회복, 내 크리처 모두 1 회복 및 +1/+1. 매 내 턴 시작 시 자연 +2. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'n_dunbarton_guardian', name: '던바튼 수호수', attr: 'N', type: 'creature', rarity: 'epic', pack: 'V85',
    lore: "던바튼의 오래된 성문을 지키는 돌 수호수. 이끼가 덮인 몸에 걸음을 멈추는 초록빛 결계가 흐른다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 7, "def": 0, "kw": ["guard"], "turnDefGrow": 1, "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 1}], "text": "수호. 등장: 내 크리처 모두 체력 +1. 매 내 턴 시작 시 방어 +1."},
      {"cost": 4, "atk": 2, "hp": 10, "def": 0, "kw": ["guard", "mres:1"], "turnDefGrow": 1, "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 1}], "text": "수호, 마법 내성 1. 등장: 내 크리처 모두 체력 +1. 매 내 턴 시작 시 방어 +1."},
      {"cost": 5, "atk": 3, "hp": 13, "def": 1, "kw": ["guard", "mres:2"], "turnDefGrow": 2, "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "수호, 마법 내성 2. 등장: 내 크리처 모두 +1/+1. 매 내 턴 시작 시 방어 +2."}
    ]
  });
  C.push({
    id: 'n_elf_ranger', name: '엘프 숲 순찰자', attr: 'N', type: 'creature', rarity: 'epic', pack: 'V85',
    lore: "숲의 나뭇가지가 흔들리는 순간 이미 화살은 날아간 뒤다. 엘프 순찰자의 활시위에는 푸른 독이 배어 있다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 3, "def": 0, "kw": ["ambush"], "poisonStrike": 2, "text": "매복. 공격한 적 크리처에게 독 2 부여."},
      {"cost": 4, "atk": 4, "hp": 5, "def": 0, "kw": ["ambush"], "poisonStrike": 2, "text": "매복. 공격한 적 크리처에게 독 2 부여."},
      {"cost": 5, "atk": 6, "hp": 7, "def": 0, "kw": ["ambush", "rush"], "poisonStrike": 2, "text": "매복, 속공. 공격한 적 크리처에게 독 2 부여."}
    ]
  });
  C.push({
    id: 'n_seed_of_life', name: '생명의 나무 씨앗', attr: 'N', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'V85',
    spellCats: ["회복", "강화"],
    lore: "생명의 나무에서 떨어진 씨앗은 닿는 땅에서 곧바로 싹을 틔운다. 어린 트렌트가 일어서면 숲의 생명력이 아군에게 번진다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "summonToken", "token": "tok_youngtrent", "count": 1}], "text": "빈 칸에 젊은 트렌트(3/3) 1명 소환."},
      {"cost": 4, "target": "none", "eff": [{"op": "summonToken", "token": "tok_youngtrent", "count": 1}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "빈 칸에 젊은 트렌트(3/3) 1명 소환, 내 크리처 모두 +1/+1."},
      {"cost": 5, "target": "none", "eff": [{"op": "summonToken", "token": "tok_youngtrent", "count": 2}, {"op": "healHero", "v": 2}], "text": "빈 칸에 젊은 트렌트(3/3) 2명 소환, 내 영웅 2 회복."}
    ]
  });
  C.push({
    id: 'n_wandering_herbalist', name: '떠돌이 약초꾼', attr: 'N', type: 'creature', rarity: 'rare', pack: 'V85',
    lore: "티르코네일 들판을 떠도는 약초꾼. 그가 건네는 약초 한 줌이면 지친 동료가 다시 힘을 낸다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 5, "def": 0, "kw": [], "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "buffRandomAlly", "atk": 1, "hp": 1, "n": 1}], "text": "등장: 무작위 아군 크리처 1명 +1/+1. 매 내 턴 시작 시 자연 +1."},
      {"cost": 3, "atk": 3, "hp": 7, "def": 0, "kw": [], "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "buffRandomAlly", "atk": 1, "hp": 1, "n": 1}], "text": "등장: 무작위 아군 크리처 1명 +1/+1. 매 내 턴 시작 시 자연 +1."},
      {"cost": 4, "atk": 4, "hp": 9, "def": 0, "kw": [], "turnRes": {"attr": "N", "v": 2}, "entry": [{"op": "buffRandomAlly", "atk": 1, "hp": 1, "n": 2}], "text": "등장: 무작위 아군 크리처 2명 +1/+1. 매 내 턴 시작 시 자연 +2."}
    ]
  });
  C.push({
    id: 'n_thorn_vine_lasso', name: '가시덩굴 올가미', attr: 'N', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '지정', pack: 'V85',
    spellCats: ["공격", "약화"],
    lore: "숲의 가시덩굴은 밟히는 순간 살아난다. 한 번 휘감기면 옆의 동료까지 독가시에 찔린다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2}, {"op": "poisonChosenEnemy", "v": 2}], "text": "지정한 적 크리처 1명에게 2 피해, 독 2 부여."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}, {"op": "poisonChosenEnemy", "v": 3}], "text": "지정한 적 크리처 1명에게 3 피해, 독 3 부여."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "poisonChosenEnemy", "v": 4}, {"op": "poisonAdjacentEnemies", "v": 2}], "text": "지정한 적 크리처 1명에게 4 피해, 독 4 부여. 양옆 적 크리처에게 독 2 부여."}
    ]
  });
  C.push({
    id: 'n_tir_farmer', name: '티르코네일 농부', attr: 'N', type: 'creature', rarity: 'common', pack: 'V85',
    lore: "티르코네일의 아침은 농부의 노랫소리로 시작된다. 노래가 한 소절 끝날 때마다 자연의 기운이 조금씩 차오른다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 3, "def": 0, "kw": [], "turnRes": {"attr": "N", "v": 1}, "text": "매 내 턴 시작 시 자연 +1."},
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "turnRes": {"attr": "N", "v": 1}, "text": "매 내 턴 시작 시 자연 +1."},
      {"cost": 3, "atk": 3, "hp": 6, "def": 0, "kw": [], "turnRes": {"attr": "N", "v": 2}, "text": "매 내 턴 시작 시 자연 +2."}
    ]
  });
  C.push({
    id: 'n_herb_brew', name: '약초 달임', attr: 'N', type: 'spell', rarity: 'common', spellCat: '강화', castMode: '지정', pack: 'V85',
    spellCats: ["회복", "강화"],
    lore: "숲에서 캔 약초를 뭉근히 달인 한 잔. 쓴맛이 나지만 마시고 나면 상처가 아물고 팔에 힘이 돌아온다.",
    lv: [
      {"cost": 1, "target": "allyCreature", "eff": [{"op": "healChosenAlly", "v": 3}, {"op": "buffChosenAlly", "atk": 1, "hp": 0}], "text": "지정한 아군 크리처 1명 3 회복, 공격력 +1."},
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "healChosenAlly", "v": 4}, {"op": "buffChosenAlly", "atk": 1, "hp": 1}], "text": "지정한 아군 크리처 1명 +1/+1, 4 회복."},
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "healChosenAlly", "v": 5}, {"op": "buffChosenAlly", "atk": 2, "hp": 2}], "text": "지정한 아군 크리처 1명 +2/+2, 5 회복."}
    ]
  });
  C.push({
    id: 'n_forest_sprite', name: '숲의 꼬마 정령', attr: 'N', type: 'creature', rarity: 'common', pack: 'V85',
    lore: "숲의 꼬마 정령은 숨바꼭질을 좋아한다. 풀숲에서 깜짝 나타나 반짝 가루를 뿌리고는 금세 사라진다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "매복. 등장: 자연 +1."},
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "매복. 등장: 자연 +1."},
      {"cost": 3, "atk": 4, "hp": 5, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "N", "v": 2}], "text": "매복. 등장: 자연 +2."}
    ]
  });
  C.push({
    id: 'n_wild_bloom', name: '야생의 개화', attr: 'N', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '즉시', pack: 'V85',
    spellCats: ["광역", "자원"],
    lore: "자연은 때로 가만히 두지 않는다. 꽃이 만개하는 순간 초록빛 물결이 전장을 쓸어내린다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 1}, {"op": "addRes", "attr": "N", "v": 1}], "text": "모든 적 크리처에게 1 피해. 자연 +1."},
      {"cost": 3, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "addRes", "attr": "N", "v": 1}], "text": "모든 적 크리처에게 2 피해. 자연 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "addRes", "attr": "N", "v": 2}], "text": "모든 적 크리처에게 2 피해. 자연 +2."}
    ]
  });
  // ============ 🃏 v86 일일 50장 추가 (724 → 774장 · 2D 마비노기 애니풍) ============
  // 구성: 미사용 원작 위키 카드 30장(G10·L10·D10) + 오리지널 20장(M10·N10) — 속성별 10장 (G10·M10·L10·D10·N10)
  // 희귀도: 신화 5 · 전설 7 · 영웅급 13 · 희귀 13 · 일반 12 · 크리처 34 + 주문 16 · 전체 데이터는 work/v86_art/v86_cards_50.json
  // 신규 엔진 훅·토큰 없음 — 기존 op 19종 + 기존 패시브 훅(attackBuff·spellTrigger·thorns·turnDefGrow·turnHealAllAlly·turnRes) + 기존 토큰(tok_skeleton·tok_skeleton2·tok_wolf2·tok_wolf3·tok_wolf4)만 사용
  // v82 메커니즘 반영: 매복(ambush) 5장 · 필드 결계(fieldAura) 5장 (l_peace_sign=holy_ward, l_endurance_trap=holy_ward, d_lonely_grave=abyss_mist, m_arcane_surge=storm_sea, n_giant_stag_spirit=holy_ward)
  // --- 골드(G) — 비겁한 고블린 · 마법 감지 폭탄 · 소환 감지 폭탄 · 비겁한 오거 · 방량기사 · 드래곤 폭격-동쪽 / 드래곤 폭격-서쪽 · 화형식 · 독가스함정 설치 · 소환방해폭탄 · 공격력 유도 미사일 ---
  C.push({
    id: 'g_cowardly_goblin', name: '비겁한 고블린', attr: 'G', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "겁이 많아 정면 승부는 사양한다. 하지만 풀숲에서 툭 튀어나와 한 대 때리고 사라지는 솜씨만큼은 빠르다.",
    lv: [
      {"cost": 1, "atk": 4, "hp": 2, "def": 0, "kw": ["ambush"], "text": "매복."},
      {"cost": 2, "atk": 6, "hp": 3, "def": 0, "kw": ["ambush"], "text": "매복."},
      {"cost": 3, "atk": 8, "hp": 5, "def": 0, "kw": ["ambush"], "text": "매복."}
    ]
  });
  C.push({
    id: 'g_magic_sensor_bomb', name: '마법 감지 폭탄', attr: 'G', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "마력이 조금이라도 스치면 금빛 심지가 타오른다. 터지고 나면 주변 적들이 모두 깜짝 놀란다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 4, "def": 0, "kw": ["guard"], "death": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "수호. 유언: 무작위 적 크리처 1명에게 3 피해."},
      {"cost": 3, "atk": 0, "hp": 6, "def": 0, "kw": ["guard"], "death": [{"op": "dmgRandomEnemy", "v": 4, "n": 1}], "text": "수호. 유언: 무작위 적 크리처 1명에게 4 피해."},
      {"cost": 4, "atk": 0, "hp": 8, "def": 0, "kw": ["guard"], "death": [{"op": "dmgRandomEnemy", "v": 5, "n": 1}], "text": "수호. 유언: 무작위 적 크리처 1명에게 5 피해."}
    ]
  });
  C.push({
    id: 'g_summon_sensor_bomb', name: '소환 감지 폭탄', attr: 'G', type: 'creature', rarity: 'common', pack: 'G4',
    lore: "적의 발소리가 들리면 폭탄의 붉은 눈이 번쩍인다. 터지는 순간 전장 전체가 금빛 섬광에 휩싸인다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 5, "def": 0, "kw": ["guard"], "death": [{"op": "dmgAllEnemy", "v": 1}], "text": "수호. 유언: 모든 적 크리처에게 1 피해."},
      {"cost": 3, "atk": 0, "hp": 7, "def": 0, "kw": ["guard"], "death": [{"op": "dmgAllEnemy", "v": 1}], "text": "수호. 유언: 모든 적 크리처에게 1 피해."},
      {"cost": 4, "atk": 0, "hp": 9, "def": 0, "kw": ["guard"], "death": [{"op": "dmgAllEnemy", "v": 2}], "text": "수호. 유언: 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'g_cowardly_ogre', name: '비겁한 오거', attr: 'G', type: 'creature', rarity: 'rare', pack: 'WNB',
    lore: "덩치는 산만 하지만 싸움 앞에서는 늘 한 걸음 뒤로 물러선다. 그래도 곤봉 한 방은 단단하다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 12, "def": 0, "kw": [], "text": "특수 능력 없음."},
      {"cost": 5, "atk": 6, "hp": 16, "def": 0, "kw": [], "text": "특수 능력 없음."},
      {"cost": 6, "atk": 8, "hp": 20, "def": 0, "kw": [], "text": "특수 능력 없음."}
    ]
  });
  C.push({
    id: 'g_wandering_knight', name: '방량기사', attr: 'G', type: 'creature', rarity: 'rare', pack: 'WNB',
    lore: "정처 없이 떠도는 기사는 늘 가난한 쪽의 주머니를 노린다. 발이 빠르니 붙잡는 것도 쉽지 않다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 10, "def": 0, "kw": ["rush"], "entry": [{"op": "drainEnemyRes", "v": 1}], "text": "속공. 등장: 상대의 가장 많은 자원 -1."},
      {"cost": 5, "atk": 4, "hp": 12, "def": 0, "kw": ["rush"], "entry": [{"op": "drainEnemyRes", "v": 1}], "text": "속공. 등장: 상대의 가장 많은 자원 -1."},
      {"cost": 6, "atk": 5, "hp": 14, "def": 0, "kw": ["rush"], "entry": [{"op": "drainEnemyRes", "v": 2}], "text": "속공. 등장: 상대의 가장 많은 자원 -2."}
    ]
  });
  C.push({
    id: 'g_dragon_bombardment', name: '드래곤 폭격-동쪽 / 드래곤 폭격-서쪽', attr: 'G', type: 'spell', rarity: 'hero', spellCat: '마법', castMode: '지정', pack: 'G1',
    spellCats: ["공격"],
    lore: "하늘을 가로지르는 황금빛 그림자가 보였다면 이미 늦었다. 드래곤의 폭격은 한 점을 정확히 꿰뚫는다.",
    lv: [
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 7}], "text": "지정한 적 크리처 1명에게 7 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 9}], "text": "지정한 적 크리처 1명에게 9 피해."},
      {"cost": 6, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 11, "ignoreDef": true}], "text": "지정한 적 크리처 1명에게 방어 무시 11 피해."}
    ]
  });
  C.push({
    id: 'g_fire_execution', name: '화형식', attr: 'G', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '지정', pack: 'FOD',
    spellCats: ["공격", "약화"],
    lore: "화염은 죄를 씻는다고 했지만, 이 화형식은 적의 기세를 태워 재처럼 날려 버린다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "debuffChosenEnemy", "atk": -1}], "text": "지정한 적 크리처 1명에게 4 피해, 공격력 -1."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5}, {"op": "debuffChosenEnemy", "atk": -2}], "text": "지정한 적 크리처 1명에게 5 피해, 공격력 -2."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 6}, {"op": "debuffChosenEnemy", "atk": -2}, {"op": "poisonChosenEnemy", "v": 2}], "text": "지정한 적 크리처 1명에게 6 피해, 공격력 -2, 독 2 부여."}
    ]
  });
  C.push({
    id: 'g_poison_gas_trap', name: '독가스함정 설치', attr: 'G', type: 'spell', rarity: 'epic', spellCat: '저주', castMode: '지정', pack: 'G1',
    spellCats: ["약화", "광역"],
    lore: "한 번 밟으면 발밑에서 초록 가스가 피어오른다. 독은 바람을 타고 옆의 동료까지 옮는다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 1}, {"op": "poisonChosenEnemy", "v": 2}, {"op": "poisonAdjacentEnemies", "v": 1}], "text": "지정한 적 크리처 1명에게 1 피해, 독 2 부여. 양옆 적 크리처에게 독 1 부여."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 1}, {"op": "poisonChosenEnemy", "v": 3}, {"op": "poisonAdjacentEnemies", "v": 1}], "text": "지정한 적 크리처 1명에게 1 피해, 독 3 부여. 양옆 적 크리처에게 독 1 부여."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2}, {"op": "poisonChosenEnemy", "v": 3}, {"op": "poisonAdjacentEnemies", "v": 2}], "text": "지정한 적 크리처 1명에게 2 피해, 독 3 부여. 양옆 적 크리처에게 독 2 부여."}
    ]
  });
  C.push({
    id: 'g_summon_jammer_bomb', name: '소환방해폭탄', attr: 'G', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'G3',
    spellCats: ["광역", "공격"],
    lore: "소환의 문이 열리려는 찰나, 금빛 폭음이 전장을 뒤흔든다. 마법진은 모두 꺼지고 적들은 휘청인다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}], "text": "모든 적 크리처에게 2 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}], "text": "모든 적 크리처에게 3 피해."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}], "text": "모든 적 크리처에게 4 피해."}
    ]
  });
  C.push({
    id: 'g_guided_missile', name: '공격력 유도 미사일', attr: 'G', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '지정', pack: 'G3',
    spellCats: ["공격"],
    lore: "어떤 방패도 궤적을 바꾸지 못한다. 유도된 금빛 미사일은 방어를 비껴 정확히 꽂힌다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5, "ignoreDef": true}], "text": "지정한 적 크리처 1명에게 방어 무시 5 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 7, "ignoreDef": true}], "text": "지정한 적 크리처 1명에게 방어 무시 7 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 9, "ignoreDef": true}], "text": "지정한 적 크리처 1명에게 방어 무시 9 피해."}
    ]
  });
  // --- 마나(M) — 이멘마하 궁정 마법사 · 타라의 별기록관 · 수정 동굴의 정령 · 룬빛 골렘 · 마나 샘지기 · 주문 도둑 · 마법부엉이 · 별빛 연사 · 마력 폭풍 · 마나 넘침 ---
  C.push({
    id: 'm_imen_court_mage', name: '이멘마하 궁정 마법사', attr: 'M', type: 'creature', rarity: 'hero', pack: 'V86',
    lore: "이멘마하의 밤을 지키는 궁정 마법사. 지팡이 끝에 별빛이 맺힐 때마다 어둠 속에서 푸른 탄환이 쏟아진다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 7, "def": 0, "kw": [], "spellTrigger": {"dmgRandom": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 5, "atk": 5, "hp": 9, "def": 0, "kw": [], "spellTrigger": {"dmgRandom": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 6, "atk": 7, "hp": 12, "def": 1, "kw": [], "spellTrigger": {"dmgRandom": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "등장: 마나 +2. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_tara_star_archivist', name: '타라의 별기록관', attr: 'M', type: 'creature', rarity: 'legend', pack: 'V86',
    lore: "타라의 기록탑에는 밤하늘의 별자리를 옮겨 적은 두루마리들이 잠들어 있다. 기록관이 한 장을 넘길 때마다 푸른 마력이 차오른다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 6, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 4, "atk": 2, "hp": 8, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 5, "atk": 3, "hp": 11, "def": 1, "kw": [], "turnRes": {"attr": "M", "v": 2}, "spellTrigger": {"res": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "등장: 마나 +2. 매 내 턴 시작 시 마나 +2. 내가 주문을 시전할 때마다 마나 +2."}
    ]
  });
  C.push({
    id: 'm_crystal_cave_spirit', name: '수정 동굴의 정령', attr: 'M', type: 'creature', rarity: 'epic', pack: 'V86',
    lore: "수정 동굴의 정령은 수정 틈새에 숨어 있다가 불청객의 그림자가 지나가면 깜짝 튀어나온다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "매복. 등장: 마나 +1."},
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "매복. 등장: 마나 +1."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "매복. 등장: 마나 +2."}
    ]
  });
  C.push({
    id: 'm_runelight_golem', name: '룬빛 골렘', attr: 'M', type: 'creature', rarity: 'epic', pack: 'V86',
    lore: "고대 마법사가 수정 동굴 깊은 곳에 남긴 룬빛 골렘. 룬이 밝아질수록 갑옷은 더 단단해진다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 7, "def": 0, "kw": ["guard"], "turnDefGrow": 1, "text": "수호. 매 내 턴 시작 시 방어 +1."},
      {"cost": 4, "atk": 2, "hp": 9, "def": 0, "kw": ["guard"], "turnDefGrow": 1, "text": "수호. 매 내 턴 시작 시 방어 +1."},
      {"cost": 5, "atk": 3, "hp": 11, "def": 1, "kw": ["guard", "mres:1"], "turnDefGrow": 2, "text": "수호, 마법 내성 1. 매 내 턴 시작 시 방어 +2."}
    ]
  });
  C.push({
    id: 'm_mana_well_keeper', name: '마나 샘지기', attr: 'M', type: 'creature', rarity: 'rare', pack: 'V86',
    lore: "샘지기는 말 없이 물병을 채워 동료에게 건넨다. 한 모금 마시면 마력이 손끝까지 차오른다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 5, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 매 내 턴 시작 시 마나 +1."},
      {"cost": 3, "atk": 2, "hp": 7, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 매 내 턴 시작 시 마나 +1."},
      {"cost": 4, "atk": 3, "hp": 9, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "등장: 마나 +2. 매 내 턴 시작 시 마나 +1."}
    ]
  });
  C.push({
    id: 'm_spell_thief', name: '주문 도둑', attr: 'M', type: 'creature', rarity: 'legend', pack: 'V86',
    lore: "주문 도둑의 손버릇은 빠르다. 남의 주문서 한 장을 챙겨 달아나고, 그 여파로 마력이 시종일관 넘쳐난다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 2, "def": 0, "kw": ["rush"], "entry": [{"op": "drainEnemyRes", "v": 1}], "text": "속공. 등장: 상대의 가장 많은 자원 -1."},
      {"cost": 3, "atk": 5, "hp": 3, "def": 0, "kw": ["rush"], "spellTrigger": {"res": 1}, "entry": [{"op": "drainEnemyRes", "v": 1}], "text": "속공. 등장: 상대의 가장 많은 자원 -1. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 4, "atk": 7, "hp": 5, "def": 0, "kw": ["rush"], "spellTrigger": {"res": 1}, "entry": [{"op": "drainEnemyRes", "v": 2}], "text": "속공. 등장: 상대의 가장 많은 자원 -2. 내가 주문을 시전할 때마다 마나 +1."}
    ]
  });
  C.push({
    id: 'm_owl_familiar', name: '마법부엉이', attr: 'M', type: 'creature', rarity: 'common', pack: 'V86',
    lore: "마법부엉이는 밤마다 마법서를 펼쳐 놓고 혼자 끄덕인다. 부엉이가 날갯짓할 때마다 마력이 반짝인다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1."},
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1."},
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "등장: 마나 +2."}
    ]
  });
  C.push({
    id: 'm_starlight_volley', name: '별빛 연사', attr: 'M', type: 'spell', rarity: 'legend', spellCat: '마법', castMode: '즉시', pack: 'V86',
    spellCats: ["공격", "광역"],
    lore: "별자리가 하나씩 밝아질 때마다 별빛 화살이 쏟아진다. 하늘을 수놓은 별들이 마지막 한 점까지 쏟아지고 나면 전장은 고요해진다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 2, "n": 2}], "text": "무작위 적 크리처 2명에게 2 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 3, "n": 2}], "text": "무작위 적 크리처 2명에게 3 피해."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 3, "n": 3}], "text": "무작위 적 크리처 3명에게 3 피해."}
    ]
  });
  C.push({
    id: 'm_arcane_surge', name: '마력 폭풍', attr: 'M', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '즉시', pack: 'V86',
    spellCats: ["광역", "공격", "자원"],
    fieldAura: 'storm_sea',
    lore: "마력이 한계를 넘어 폭주하면 하늘에 폭풍이 열린다. 폭풍이 머무는 동안 전장의 마력이 거세게 출렁인다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "dmgAllEnemy", "v": 1}], "text": "모든 적 크리처에게 1 피해, 마나 +2. 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 3}, {"op": "dmgAllEnemy", "v": 1}], "text": "모든 적 크리처에게 1 피해, 마나 +3. 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."},
      {"cost": 5, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 3}, {"op": "dmgAllEnemy", "v": 2}], "text": "모든 적 크리처에게 2 피해, 마나 +3. 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."}
    ]
  });
  C.push({
    id: 'm_mana_overflow', name: '마나 넘침', attr: 'M', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '즉시', pack: 'V86',
    spellCats: ["자원"],
    lore: "가득 채운 마력은 잔을 넘쳐흐른다. 넘쳐흐른 푸른 물결이 다음 차례까지 손끝에 남는다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 2}], "text": "마나 +2."},
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 3}, {"op": "nextTurnRes", "attr": "M", "v": 1}], "text": "마나 +3. 다음 턴 시작 시 마나 +1."},
      {"cost": 3, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 4}, {"op": "nextTurnRes", "attr": "M", "v": 2}], "text": "마나 +4. 다음 턴 시작 시 마나 +2."}
    ]
  });
  // --- 빛(L) — 도둑 · 건달 · 학자 · 나무꾼 · 화전민 · 낚시꾼 · 평화의 상징 · 소환약화 · 내성의 함정 · 노력과 재능 ---
  C.push({
    id: 'l_thief', name: '도둑', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G1',
    lore: "빛이 드는 곳에서도 도둑은 그림자를 찾는다. 지갑이 가벼워진 줄도 모르게 사라진다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 4, "def": 0, "kw": ["ambush"], "entry": [{"op": "drainEnemyRes", "v": 1}], "text": "매복. 등장: 상대의 가장 많은 자원 -1."},
      {"cost": 3, "atk": 5, "hp": 4, "def": 0, "kw": ["ambush"], "entry": [{"op": "drainEnemyRes", "v": 1}], "text": "매복. 등장: 상대의 가장 많은 자원 -1."},
      {"cost": 4, "atk": 6, "hp": 4, "def": 0, "kw": ["ambush"], "entry": [{"op": "drainEnemyRes", "v": 1}, {"op": "addRes", "attr": "G", "v": 1}], "text": "매복. 등장: 상대의 가장 많은 자원 -1, 골드 +1."}
    ]
  });
  C.push({
    id: 'l_hoodlum', name: '건달', attr: 'L', type: 'creature', rarity: 'rare', pack: 'WNB',
    lore: "골목대장 건달이 나서면 동네 사람들의 어깨가 절로 들썩인다. 한 방 먹이고는 뒤에서 호탕하게 웃는다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": ["ambush"], "attackBuff": {"atk": 1}, "text": "매복. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 3, "atk": 4, "hp": 6, "def": 0, "kw": ["ambush"], "attackBuff": {"atk": 1}, "text": "매복. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 4, "atk": 5, "hp": 8, "def": 0, "kw": ["ambush"], "attackBuff": {"atk": 1, "hp": 1}, "text": "매복. 공격할 때마다 다른 아군 크리처 +1/+1."}
    ]
  });
  C.push({
    id: 'l_scholar', name: '학자', attr: 'L', type: 'creature', rarity: 'rare', pack: 'G2',
    lore: "학자는 책장을 넘길 때마다 한 줄기의 지혜를 얻는다. 쌓인 지혜는 빛이 되어 손끝에서 반짝인다.",
    lv: [
      {"cost": 1, "atk": 0, "hp": 2, "def": 0, "kw": [], "turnRes": {"attr": "L", "v": 1}, "text": "매 내 턴 시작 시 빛 +1."},
      {"cost": 2, "atk": 0, "hp": 5, "def": 0, "kw": [], "turnRes": {"attr": "L", "v": 1}, "text": "매 내 턴 시작 시 빛 +1."},
      {"cost": 3, "atk": 0, "hp": 8, "def": 0, "kw": [], "turnRes": {"attr": "L", "v": 2}, "text": "매 내 턴 시작 시 빛 +2."}
    ]
  });
  C.push({
    id: 'l_lumberjack', name: '나무꾼', attr: 'L', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "나무꾼이 도끼를 내려놓을 때마다 숲에 새싹이 돋는다. 성광이 든 나무일수록 자연의 기운이 짙다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 2, "def": 0, "kw": [], "turnRes": {"attr": "N", "v": 1}, "text": "매 내 턴 시작 시 자연 +1."},
      {"cost": 3, "atk": 3, "hp": 2, "def": 0, "kw": [], "turnRes": {"attr": "N", "v": 1}, "text": "매 내 턴 시작 시 자연 +1."},
      {"cost": 4, "atk": 4, "hp": 2, "def": 0, "kw": [], "turnRes": {"attr": "N", "v": 2}, "text": "매 내 턴 시작 시 자연 +2."}
    ]
  });
  C.push({
    id: 'l_slash_burner', name: '화전민', attr: 'L', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "밭을 일구려 검은 흙을 태운 자리에는 어둠이 스민다. 묵묵히 일군 땅에서 기운이 차오른다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 2, "def": 0, "kw": [], "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "addRes", "attr": "D", "v": 1}], "text": "등장: 어둠 +1. 매 내 턴 시작 시 어둠 +1."},
      {"cost": 3, "atk": 0, "hp": 3, "def": 0, "kw": [], "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "addRes", "attr": "D", "v": 1}], "text": "등장: 어둠 +1. 매 내 턴 시작 시 어둠 +1."},
      {"cost": 4, "atk": 0, "hp": 4, "def": 0, "kw": [], "turnRes": {"attr": "D", "v": 2}, "entry": [{"op": "addRes", "attr": "D", "v": 2}], "text": "등장: 어둠 +2. 매 내 턴 시작 시 어둠 +2."}
    ]
  });
  C.push({
    id: 'l_angler', name: '낚시꾼', attr: 'L', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "물결에 푸른 비늘이 번쩍이면 낚싯대가 무거워진다. 잡아 올린 물고기만큼 마력이 넘실댄다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 2, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 매 내 턴 시작 시 마나 +1."},
      {"cost": 4, "atk": 2, "hp": 5, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 매 내 턴 시작 시 마나 +1."},
      {"cost": 5, "atk": 2, "hp": 8, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "등장: 마나 +2. 매 내 턴 시작 시 마나 +1."}
    ]
  });
  C.push({
    id: 'l_peace_sign', name: '평화의 상징', attr: 'L', type: 'creature', rarity: 'legend', pack: 'G3',
    fieldAura: 'holy_ward',
    lore: "평화의 상징이 서면 전장에 따스한 결계가 내려앉는다. 쓰러져 가던 병사들도 다시 일어선다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 3, "def": 0, "kw": ["guard"], "entry": [{"op": "healHero", "v": 1}], "death": [{"op": "dmgAllEnemy", "v": 1}], "text": "수호. 등장: 내 영웅 1 회복. 유언: 모든 적 크리처에게 1 피해. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 3, "atk": 0, "hp": 4, "def": 0, "kw": ["guard"], "entry": [{"op": "healHero", "v": 1}], "death": [{"op": "dmgAllEnemy", "v": 2}], "text": "수호. 등장: 내 영웅 1 회복. 유언: 모든 적 크리처에게 2 피해. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 4, "atk": 0, "hp": 6, "def": 0, "kw": ["guard"], "entry": [{"op": "healHero", "v": 2}], "death": [{"op": "dmgAllEnemy", "v": 2}], "text": "수호. 등장: 내 영웅 2 회복. 유언: 모든 적 크리처에게 2 피해. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'l_summon_weaken', name: '소환약화', attr: 'L', type: 'spell', rarity: 'rare', spellCat: '약화', castMode: '지정', pack: 'G2',
    spellCats: ["약화"],
    lore: "소환의 힘을 약화시키는 성광의 봉인. 한 번 감기면 적의 팔에 힘이 들어가지 않는다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -2}, {"op": "drainEnemyRes", "v": 1}], "text": "지정한 적 크리처 1명의 공격력 -2, 상대의 가장 많은 자원 -1."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -3}, {"op": "drainEnemyRes", "v": 1}], "text": "지정한 적 크리처 1명의 공격력 -3, 상대의 가장 많은 자원 -1."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -4}, {"op": "drainEnemyRes", "v": 2}], "text": "지정한 적 크리처 1명의 공격력 -4, 상대의 가장 많은 자원 -2."}
    ]
  });
  C.push({
    id: 'l_endurance_trap', name: '내성의 함정', attr: 'L', type: 'spell', rarity: 'epic', spellCat: '강화', castMode: '즉시', pack: 'G2',
    spellCats: ["회복", "강화"],
    fieldAura: 'holy_ward',
    lore: "함정이라기엔 다정하다. 적의 마법이 부딪힐 때마다 성광의 방패가 아군을 감싸 상처를 아물게 한다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 2}, {"op": "buffAllAlly", "atk": 0, "hp": 1}], "text": "내 크리처 모두 2 회복, 체력 +1. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 3, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 3}, {"op": "buffAllAlly", "atk": 0, "hp": 1}], "text": "내 크리처 모두 3 회복, 체력 +1. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 4, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 3}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "내 크리처 모두 3 회복, +1/+1. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'l_effort_talent', name: '노력과 재능', attr: 'L', type: 'spell', rarity: 'epic', spellCat: '강화', castMode: '즉시', pack: 'G3',
    spellCats: ["강화", "회복"],
    lore: "노력은 배신하지 않는다. 성광 아래에서 흘린 땀방울만큼 아군의 검이 단단해진다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 1, "hp": 1}, {"op": "healHero", "v": 1}], "text": "내 크리처 모두 +1/+1, 내 영웅 1 회복."},
      {"cost": 4, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 1, "hp": 2}, {"op": "healHero", "v": 1}], "text": "내 크리처 모두 +1/+2, 내 영웅 1 회복."},
      {"cost": 5, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 2, "hp": 2}, {"op": "healHero", "v": 2}], "text": "내 크리처 모두 +2/+2, 내 영웅 2 회복."}
    ]
  });
  // --- 어둠(D) — 서큐버스:세미 · 데몬:차프라크 · 마술사:마스크드 필드 · 검은 양 판 · 고독한자의 무덤 · 어둠의 상인 · 유령등대 · 리자드맨 기사 · 거울 전투 · 악마의 양손 ---
  C.push({
    id: 'd_succubus_semi', name: '서큐버스:세미', attr: 'D', type: 'creature', rarity: 'hero', pack: 'G2',
    lore: "세미의 미소를 본 자는 손에 쥔 카드조차 잊는다. 밤이 깊어질수록 그녀의 어둠은 짙어진다.",
    lv: [
      {"cost": 3, "atk": 5, "hp": 5, "def": 0, "kw": ["vamp"], "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "discardRandomEnemy", "n": 1}], "text": "흡혈. 등장: 상대 손패 1장을 무덤으로 보낸다. 매 내 턴 시작 시 어둠 +1."},
      {"cost": 4, "atk": 6, "hp": 6, "def": 0, "kw": ["vamp"], "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "discardRandomEnemy", "n": 1}], "text": "흡혈. 등장: 상대 손패 1장을 무덤으로 보낸다. 매 내 턴 시작 시 어둠 +1."},
      {"cost": 5, "atk": 8, "hp": 8, "def": 0, "kw": ["vamp"], "turnRes": {"attr": "D", "v": 2}, "entry": [{"op": "discardRandomEnemy", "n": 1}, {"op": "drainEnemyRes", "v": 1}], "text": "흡혈. 등장: 상대 손패 1장을 무덤으로 보낸다. 상대의 가장 많은 자원 -1. 매 내 턴 시작 시 어둠 +2."}
    ]
  });
  C.push({
    id: 'd_demon_chafrak', name: '데몬:차프라크', attr: 'D', type: 'creature', rarity: 'hero', pack: 'G2',
    lore: "차프라크가 걸음을 옮길 때마다 땅이 갈라지고 심연의 불길이 솟는다. 닿는 것 모두가 서서히 시든다.",
    lv: [
      {"cost": 5, "atk": 8, "hp": 13, "def": 0, "kw": ["vamp"], "text": "흡혈."},
      {"cost": 6, "atk": 11, "hp": 16, "def": 0, "kw": ["vamp"], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "흡혈. 등장: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 7, "atk": 14, "hp": 19, "def": 1, "kw": ["vamp"], "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "흡혈. 등장: 무작위 적 크리처 1명에게 3 피해."}
    ]
  });
  C.push({
    id: 'd_masked_field', name: '마술사:마스크드 필드', attr: 'D', type: 'creature', rarity: 'legend', pack: 'G3',
    lore: "가면 뒤의 얼굴은 아무도 본 적 없다. 상자가 열릴 때마다 그의 해골 조수들이 전장을 메운다.",
    lv: [
      {"cost": 3, "atk": 0, "hp": 10, "def": 0, "kw": ["guard"], "entry": [{"op": "summonToken", "token": "tok_skeleton", "count": 1}], "text": "수호. 등장: 빈 칸에 해골(1/1) 1명 소환."},
      {"cost": 4, "atk": 1, "hp": 12, "def": 0, "kw": ["guard"], "entry": [{"op": "summonToken", "token": "tok_skeleton", "count": 2}], "text": "수호. 등장: 빈 칸에 해골(1/1) 2명 소환."},
      {"cost": 5, "atk": 2, "hp": 14, "def": 1, "kw": ["guard"], "entry": [{"op": "summonToken", "token": "tok_skeleton2", "count": 2}], "text": "수호. 등장: 빈 칸에 해골(2/2) 2명 소환."}
    ]
  });
  C.push({
    id: 'd_black_sheep_pen', name: '검은 양 판', attr: 'D', type: 'creature', rarity: 'epic', pack: 'G3',
    lore: "검은 양 판의 울타리는 단단하다. 양들이 사라질 때마다 판 안에 어둠이 한 겹씩 쌓인다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 8, "def": 0, "kw": ["guard"], "thorns": 1, "death": [{"op": "addRes", "attr": "D", "v": 1}], "text": "수호. 공격받을 때마다 공격한 적에게 1 피해. 유언: 어둠 +1."},
      {"cost": 2, "atk": 2, "hp": 11, "def": 0, "kw": ["guard"], "thorns": 2, "death": [{"op": "addRes", "attr": "D", "v": 1}], "text": "수호. 공격받을 때마다 공격한 적에게 2 피해. 유언: 어둠 +1."},
      {"cost": 3, "atk": 3, "hp": 14, "def": 0, "kw": ["guard"], "thorns": 3, "death": [{"op": "addRes", "attr": "D", "v": 2}], "text": "수호. 공격받을 때마다 공격한 적에게 3 피해. 유언: 어둠 +2."}
    ]
  });
  C.push({
    id: 'd_lonely_grave', name: '고독한자의 무덤', attr: 'D', type: 'creature', rarity: 'legend', pack: 'G1',
    fieldAura: 'abyss_mist',
    lore: "홀로 남은 무덤 곁에는 어둠만이 머문다. 묘비가 빛날 때마다 주변의 어둠이 한층 짙어진다.",
    lv: [
      {"cost": 3, "atk": 0, "hp": 15, "def": 0, "kw": ["guard"], "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "addRes", "attr": "D", "v": 1}], "text": "수호. 등장: 어둠 +1. 매 내 턴 시작 시 어둠 +1. 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."},
      {"cost": 4, "atk": 0, "hp": 20, "def": 0, "kw": ["guard"], "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "addRes", "attr": "D", "v": 1}], "text": "수호. 등장: 어둠 +1. 매 내 턴 시작 시 어둠 +1. 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."},
      {"cost": 5, "atk": 0, "hp": 25, "def": 1, "kw": ["guard"], "turnRes": {"attr": "D", "v": 2}, "entry": [{"op": "addRes", "attr": "D", "v": 2}], "text": "수호. 등장: 어둠 +2. 매 내 턴 시작 시 어둠 +2. 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."}
    ]
  });
  C.push({
    id: 'd_shadow_merchant', name: '어둠의 상인', attr: 'D', type: 'creature', rarity: 'rare', pack: 'G2',
    lore: "어둠 속에서만 열리는 장터의 상인. 웃으면서 물건을 팔고, 발밑으로는 금화가 굴러든다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "entry": [{"op": "addRes", "attr": "D", "v": 1}], "text": "등장: 어둠 +1. 매 내 턴 시작 시 골드 +1."},
      {"cost": 3, "atk": 4, "hp": 5, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "entry": [{"op": "addRes", "attr": "D", "v": 1}], "text": "등장: 어둠 +1. 매 내 턴 시작 시 골드 +1."},
      {"cost": 4, "atk": 5, "hp": 8, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 2}, "entry": [{"op": "addRes", "attr": "D", "v": 1}], "text": "등장: 어둠 +1. 매 내 턴 시작 시 골드 +2."}
    ]
  });
  C.push({
    id: 'd_ghost_lighthouse', name: '유령등대', attr: 'D', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "꺼지지 않는 등대의 불빛은 유령들의 힘이다. 등대가 쓰러져도 불꽃은 아군 곁으로 옮겨 붙는다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 5, "def": 0, "kw": ["guard"], "death": [{"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "수호. 유언: 내 크리처 모두 공격력 +1."},
      {"cost": 3, "atk": 0, "hp": 7, "def": 0, "kw": ["guard"], "death": [{"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "수호. 유언: 내 크리처 모두 공격력 +1."},
      {"cost": 4, "atk": 0, "hp": 10, "def": 0, "kw": ["guard"], "death": [{"op": "buffAllAlly", "atk": 2, "hp": 0}], "text": "수호. 유언: 내 크리처 모두 공격력 +2."}
    ]
  });
  C.push({
    id: 'd_lizardman_knight', name: '리자드맨 기사', attr: 'D', type: 'creature', rarity: 'rare', pack: 'G3',
    lore: "늪지대의 리자드맨 기사는 말이 없다. 검을 든 채 묵묵히 앞을 막아설 뿐이다.",
    lv: [
      {"cost": 3, "atk": 5, "hp": 6, "def": 0, "kw": [], "text": "특수 능력 없음."},
      {"cost": 4, "atk": 6, "hp": 8, "def": 0, "kw": [], "text": "특수 능력 없음."},
      {"cost": 5, "atk": 8, "hp": 12, "def": 0, "kw": [], "text": "특수 능력 없음."}
    ]
  });
  C.push({
    id: 'd_mirror_battle', name: '거울 전투', attr: 'D', type: 'spell', rarity: 'epic', spellCat: '저주', castMode: '즉시', pack: 'G1',
    spellCats: ["광역", "공격"],
    lore: "거울은 적의 흉내를 낸다. 거울 속 자신의 검이 자신을 향해 똑같이 내리꽂힌다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}], "text": "모든 적 크리처에게 3 피해."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}], "text": "모든 적 크리처에게 4 피해."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 5}], "text": "모든 적 크리처에게 5 피해."}
    ]
  });
  C.push({
    id: 'd_demon_hands', name: '악마의 양손', attr: 'D', type: 'spell', rarity: 'epic', spellCat: '저주', castMode: '지정', pack: 'G2',
    spellCats: ["제거", "공격"],
    lore: "땅이 갈라지며 검은 양손이 뻗어 나온다. 붙잡힌 적은 비명조차 내지 못하고 심연으로 끌려간다.",
    lv: [
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}, {"op": "dmgEnemyHero", "v": 2}], "text": "지정한 적 크리처 1명을 파괴한다. 상대 영웅에게 2 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}, {"op": "dmgEnemyHero", "v": 3}], "text": "지정한 적 크리처 1명을 파괴한다. 상대 영웅에게 3 피해."},
      {"cost": 6, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}, {"op": "dmgEnemyHero", "v": 4}], "text": "지정한 적 크리처 1명을 파괴한다. 상대 영웅에게 4 피해."}
    ]
  });
  // --- 자연(N) — 드루이드 원로 · 숲의 거대 사슴 정령 · 이끼 트렌트 · 달빛 늑대 · 숲멧돼지 · 나비 요정 · 버섯 요정 · 햇살의 축복 · 뿌리 뒤집기 · 늑대의 울음 ---
  C.push({
    id: 'n_druid_elder', name: '드루이드 원로', attr: 'N', type: 'creature', rarity: 'hero', pack: 'V86',
    lore: "숲의 가장 오래된 목소리. 원로가 지팡이를 두드릴 때마다 숲의 생명력이 아군에게 흘러든다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 8, "def": 0, "kw": [], "turnRes": {"attr": "N", "v": 1}, "turnHealAllAlly": 1, "entry": [{"op": "addRes", "attr": "N", "v": 1}, {"op": "healHero", "v": 1}], "text": "등장: 자연 +1, 내 영웅 1 회복. 매 내 턴 시작 시 자연 +1, 내 크리처 모두 1 회복."},
      {"cost": 5, "atk": 6, "hp": 10, "def": 0, "kw": [], "turnRes": {"attr": "N", "v": 1}, "turnHealAllAlly": 1, "entry": [{"op": "addRes", "attr": "N", "v": 1}, {"op": "healHero", "v": 2}], "text": "등장: 자연 +1, 내 영웅 2 회복. 매 내 턴 시작 시 자연 +1, 내 크리처 모두 1 회복."},
      {"cost": 6, "atk": 8, "hp": 13, "def": 1, "kw": [], "turnRes": {"attr": "N", "v": 2}, "turnHealAllAlly": 1, "entry": [{"op": "addRes", "attr": "N", "v": 2}, {"op": "healHero", "v": 2}, {"op": "healAllAllyCreatures", "v": 2}], "text": "등장: 자연 +2, 내 영웅 2 회복, 내 크리처 모두 2 회복. 매 내 턴 시작 시 자연 +2, 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'n_giant_stag_spirit', name: '숲의 거대 사슴 정령', attr: 'N', type: 'creature', rarity: 'legend', pack: 'V86',
    fieldAura: 'holy_ward',
    lore: "사슴 정령의 뿔이 빛나면 숲에 성스러운 결계가 내려앉는다. 지친 아군들이 다시 달릴 힘을 얻는다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 6, "def": 0, "kw": ["rush"], "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "속공. 등장: 자연 +1. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 0, "kw": ["rush"], "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "속공. 등장: 자연 +1. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 5, "atk": 5, "hp": 11, "def": 1, "kw": ["rush"], "entry": [{"op": "addRes", "attr": "N", "v": 2}], "text": "속공. 등장: 자연 +2. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'n_moss_treant', name: '이끼 트렌트', attr: 'N', type: 'creature', rarity: 'epic', pack: 'V86',
    lore: "오래된 숲을 지켜온 이끼 트렌트. 뿌리를 내릴 때마다 껍질이 두터워지고 더 단단해진다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 7, "def": 0, "kw": ["guard"], "turnDefGrow": 1, "text": "수호. 매 내 턴 시작 시 방어 +1."},
      {"cost": 4, "atk": 2, "hp": 10, "def": 0, "kw": ["guard"], "turnDefGrow": 1, "text": "수호. 매 내 턴 시작 시 방어 +1."},
      {"cost": 5, "atk": 3, "hp": 13, "def": 1, "kw": ["guard", "mres:1"], "turnDefGrow": 2, "text": "수호, 마법 내성 1. 매 내 턴 시작 시 방어 +2."}
    ]
  });
  C.push({
    id: 'n_moonlit_wolf', name: '달빛 늑대', attr: 'N', type: 'creature', rarity: 'epic', pack: 'V86',
    lore: "달이 뜨면 늑대 무리가 전장을 가로지른다. 우두머리의 포효에 무리 전체의 이빨이 날카로워진다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 2, "def": 0, "kw": ["rush"], "attackBuff": {"atk": 1}, "text": "속공. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": ["rush"], "attackBuff": {"atk": 1}, "text": "속공. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 4, "atk": 6, "hp": 6, "def": 0, "kw": ["rush"], "attackBuff": {"atk": 1, "hp": 1}, "text": "속공. 공격할 때마다 다른 아군 크리처 +1/+1."}
    ]
  });
  C.push({
    id: 'n_wild_boar', name: '숲멧돼지', attr: 'N', type: 'creature', rarity: 'rare', pack: 'V86',
    lore: "숲길에서 멧돼지를 만나면 비켜서는 수밖에 없다. 덩치에 걸맞게 성질도 거칠다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": [], "text": "특수 능력 없음."},
      {"cost": 3, "atk": 5, "hp": 5, "def": 0, "kw": [], "text": "특수 능력 없음."},
      {"cost": 4, "atk": 7, "hp": 7, "def": 0, "kw": [], "text": "특수 능력 없음."}
    ]
  });
  C.push({
    id: 'n_butterfly_fairy', name: '나비 요정', attr: 'N', type: 'creature', rarity: 'common', pack: 'V86',
    lore: "나비 요정은 꽃잎 사이에 숨어 있다가 불청객이 지나가면 깜짝 나타난다. 날갯짓마다 자연의 가루가 흩날린다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "매복. 등장: 자연 +1."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "매복. 등장: 자연 +1."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "N", "v": 2}], "text": "매복. 등장: 자연 +2."}
    ]
  });
  C.push({
    id: 'n_mushroom_sprite', name: '버섯 요정', attr: 'N', type: 'creature', rarity: 'common', pack: 'V86',
    lore: "숲 바닥에 핀 버섯 중에는 가끔 걸어 다니는 것들이 있다. 갓을 벗고 쓰러지면 그 자리에 자연의 기운이 피어난다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 2, "def": 0, "kw": ["guard"], "death": [{"op": "addRes", "attr": "N", "v": 1}], "text": "수호. 유언: 자연 +1."},
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": ["guard"], "death": [{"op": "addRes", "attr": "N", "v": 1}], "text": "수호. 유언: 자연 +1."},
      {"cost": 3, "atk": 4, "hp": 5, "def": 0, "kw": ["guard"], "death": [{"op": "addRes", "attr": "N", "v": 2}], "text": "수호. 유언: 자연 +2."}
    ]
  });
  C.push({
    id: 'n_sunbeam_blessing', name: '햇살의 축복', attr: 'N', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '지정', pack: 'V86',
    spellCats: ["회복", "강화"],
    lore: "숲의 아침 햇살은 상처를 아물게 한다. 빛을 받은 아군은 한층 더 힘차게 일어선다.",
    lv: [
      {"cost": 1, "target": "allyCreature", "eff": [{"op": "healChosenAlly", "v": 3}, {"op": "buffChosenAlly", "atk": 1, "hp": 1}], "text": "지정한 아군 크리처 1명 +1/+1, 3 회복."},
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "healChosenAlly", "v": 4}, {"op": "buffChosenAlly", "atk": 1, "hp": 1}], "text": "지정한 아군 크리처 1명 +1/+1, 4 회복."},
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "healChosenAlly", "v": 6}, {"op": "buffChosenAlly", "atk": 2, "hp": 2}], "text": "지정한 아군 크리처 1명 +2/+2, 6 회복."}
    ]
  });
  C.push({
    id: 'n_quaking_roots', name: '뿌리 뒤집기', attr: 'N', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'V86',
    spellCats: ["광역", "공격", "약화"],
    lore: "숲의 뿌리는 땅속에서 잠들어 있지 않는다. 땅이 흔들리는 순간 모든 뿌리가 솟구쳐 적진을 휘감는다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 1}, {"op": "poisonAllEnemy", "v": 1}], "text": "모든 적 크리처에게 1 피해, 독 1 부여."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "poisonAllEnemy", "v": 1}], "text": "모든 적 크리처에게 2 피해, 독 1 부여."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "poisonAllEnemy", "v": 2}], "text": "모든 적 크리처에게 2 피해, 독 2 부여."}
    ]
  });
  C.push({
    id: 'n_wolf_howl', name: '늑대의 울음', attr: 'N', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '즉시', pack: 'V86',
    spellCats: ["강화"],
    lore: "긴 울음 한 번이면 숲 너머까지 부름이 닿는다. 대답하듯 달려온 늑대 무리가 전장에 합류한다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "summonToken", "token": "tok_wolf2", "count": 1}], "text": "빈 칸에 늑대(2/2) 1명 소환."},
      {"cost": 3, "target": "none", "eff": [{"op": "summonToken", "token": "tok_wolf3", "count": 1}], "text": "빈 칸에 늑대(3/3) 1명 소환."},
      {"cost": 4, "target": "none", "eff": [{"op": "summonToken", "token": "tok_wolf4", "count": 1}], "text": "빈 칸에 야성 늑대(4/4) 1명 소환."}
    ]
  });
  // ============ 🃏 v87 일일 50장 추가 (774 → 824장 · 2D 마비노기 애니풍) ============
  // 구성: 미사용 원작 위키 카드 28장(G10·L8·D10) + 오리지널 22장(M10·N10·L2) — 속성별 10장 (G10·M10·L10·D10·N10)
  // 희귀도: 신화 5 · 전설 7 · 영웅급 13 · 희귀 13 · 일반 12 · 크리처 33 + 주문 17 · 전체 데이터는 work/v87_art/v87_cards_50.json
  // 신규 엔진 훅·토큰 없음 — 기존 op 22종 + 기존 패시브 훅(attackBuff·spellTrigger·thorns·turnDefGrow·turnHealAllAlly·turnRandomEnemy·turnRes) + 기존 토큰(tok_gear·tok_gear3·tok_goblin·tok_guard·tok_guard2·tok_skeleton·tok_skeleton2·tok_slime·tok_wolf2·tok_wolf3·tok_youngtrent)만 사용
  // v82 메커니즘 반영: 매복(ambush) 6장 · 필드 결계(fieldAura) 5장 (l_dawn_archangel=holy_ward, l_valkyrie_captain=holy_ward, d_witch_inferia=abyss_mist, m_imen_archmage=storm_sea, n_worldtree_guardian=holy_ward)
  // --- 골드(G) — 소환커미션 · 버섯광폭화 · 버섯재배 · 행운의 그릇 · 폭탄 투척 · 산불 · 소환수 던지기 · 부메랑 · 도밍고의 지원 사격 · 마비탄 ---
  C.push({
    id: 'g_summon_commission', name: '소환커미션', attr: 'G', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '즉시', pack: 'G2',
    spellCats: ["강화", "자원"],
    lore: "의뢰서에 금화를 얹으면 어디선가 경비병이 달려온다. 소환커미션은 늘 제때 도착한다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 1}, {"op": "summonToken", "token": "tok_guard", "count": 1}], "text": "골드 +1. 빈 칸에 경비병(1/2, 수호) 1명 소환."},
      {"cost": 1, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "summonToken", "token": "tok_guard", "count": 1}], "text": "골드 +2. 빈 칸에 경비병(1/2, 수호) 1명 소환."},
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "summonToken", "token": "tok_guard2", "count": 1}], "text": "골드 +2. 빈 칸에 경비병(2/2, 수호) 1명 소환."}
    ]
  });
  C.push({
    id: 'g_mushroom_frenzy', name: '버섯광폭화', attr: 'G', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '지정', pack: 'FOD',
    spellCats: ["강화"],
    lore: "버섯의 포자에 닿은 자는 거칠어진다. 발밑에서 솟는 포자 생물들이 함께 광폭해진다.",
    lv: [
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 2, "hp": 0}, {"op": "summonToken", "token": "tok_slime", "count": 1}], "text": "지정한 아군 크리처 1명 공격력 +2. 빈 칸에 슬라임(1/1) 1명 소환."},
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 2, "hp": 1}, {"op": "summonToken", "token": "tok_slime", "count": 1}], "text": "지정한 아군 크리처 1명 +2/+1. 빈 칸에 슬라임(1/1) 1명 소환."},
      {"cost": 4, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 3, "hp": 1}, {"op": "summonToken", "token": "tok_slime", "count": 2}], "text": "지정한 아군 크리처 1명 +3/+1. 빈 칸에 슬라임(1/1) 2명 소환."}
    ]
  });
  C.push({
    id: 'g_mushroom_cultivation', name: '버섯재배', attr: 'G', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '즉시', pack: 'G2',
    spellCats: ["강화", "자원"],
    lore: "버섯은 뿌리지 않아도 자란다. 물 한 번 주면 밭 가득 포자가 돋아난다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "summonToken", "token": "tok_slime", "count": 2}], "text": "빈 칸에 슬라임(1/1) 2명 소환."},
      {"cost": 4, "target": "none", "eff": [{"op": "summonToken", "token": "tok_slime", "count": 2}, {"op": "addRes", "attr": "G", "v": 1}], "text": "빈 칸에 슬라임(1/1) 2명 소환. 골드 +1."},
      {"cost": 5, "target": "none", "eff": [{"op": "summonToken", "token": "tok_slime", "count": 3}], "text": "빈 칸에 슬라임(1/1) 3명 소환."}
    ]
  });
  C.push({
    id: 'g_lucky_vessel', name: '행운의 그릇', attr: 'G', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '즉시', pack: 'WNB',
    spellCats: ["자원", "강화"],
    lore: "가득 찬 그릇은 더 가득 찬다. 행운이 넘칠 때 손을 대면 다음 날에도 돌아온다.",
    lv: [
      {"cost": 5, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 3}, {"op": "nextTurnRes", "attr": "G", "v": 2}], "text": "골드 +3. 다음 턴 시작 시 골드 +2."},
      {"cost": 5, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 4}, {"op": "nextTurnRes", "attr": "G", "v": 3}], "text": "골드 +4. 다음 턴 시작 시 골드 +3."},
      {"cost": 5, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 5}, {"op": "nextTurnRes", "attr": "G", "v": 4}], "text": "골드 +5. 다음 턴 시작 시 골드 +4."}
    ]
  });
  C.push({
    id: 'g_bomb_throw', name: '폭탄 투척', attr: 'G', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '지정', pack: 'G1',
    spellCats: ["공격"],
    lore: "던지면 무조건 명중한다. 금빛 톱니가 째깍거리다 멈추는 순간이 터뜨릴 때다.",
    lv: [
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5}], "text": "지정한 적 크리처 1명에게 5 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 7}], "text": "지정한 적 크리처 1명에게 7 피해."},
      {"cost": 6, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 9}], "text": "지정한 적 크리처 1명에게 9 피해."}
    ]
  });
  C.push({
    id: 'g_wildfire', name: '산불', attr: 'G', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '즉시', pack: 'G3',
    spellCats: ["광역", "공격"],
    lore: "마른 풀은 바람을 타면 한순간이다. 불길은 적의 진영 전체를 한 번에 휩쓴다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}], "text": "모든 적 크리처에게 2 피해."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}], "text": "모든 적 크리처에게 3 피해."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}], "text": "모든 적 크리처에게 4 피해."}
    ]
  });
  C.push({
    id: 'g_summon_throw', name: '소환수 던지기', attr: 'G', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '지정', pack: 'G3',
    spellCats: ["공격", "강화"],
    lore: "아군을 던지는 건 야만적이지만 효과는 확실하다. 던져진 자는 다시 전열로 돌아와 다음을 준비한다.",
    lv: [
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "bounceChosenAlly"}, {"op": "dmgRandomEnemyFromChosenAtk", "bonus": 0}], "text": "지정한 아군 크리처 1명을 손패로 되돌리고, 그 공격력만큼 무작위 적 크리처 1명에게 피해를 준다."},
      {"cost": 4, "target": "allyCreature", "eff": [{"op": "bounceChosenAlly"}, {"op": "dmgRandomEnemyFromChosenAtk", "bonus": 1}], "text": "지정한 아군 크리처 1명을 손패로 되돌리고, 그 공격력 +1만큼 무작위 적 크리처 1명에게 피해를 준다."},
      {"cost": 5, "target": "allyCreature", "eff": [{"op": "bounceChosenAlly"}, {"op": "dmgRandomEnemyFromChosenAtk", "bonus": 2}], "text": "지정한 아군 크리처 1명을 손패로 되돌리고, 그 공격력 +2만큼 무작위 적 크리처 1명에게 피해를 준다."}
    ]
  });
  C.push({
    id: 'g_boomerang', name: '부메랑', attr: 'G', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '지정', pack: 'G4',
    spellCats: ["공격"],
    lore: "맞히고 돌아온다. 손으로 돌아오는 부메랑은 다음 기회를 기다린다.",
    lv: [
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5}], "text": "지정한 적 크리처 1명에게 5 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 6}], "text": "지정한 적 크리처 1명에게 6 피해."},
      {"cost": 6, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 8}], "text": "지정한 적 크리처 1명에게 8 피해."}
    ]
  });
  C.push({
    id: 'g_domingo_support', name: '도밍고의 지원 사격', attr: 'G', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '지정', pack: 'WNB',
    spellCats: ["공격", "자원"],
    lore: "도밍고는 늘 적의 허를 노린다. 화살 한 발에 금화 한 닢이 함께 떨어진다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2}, {"op": "addRes", "attr": "G", "v": 1}], "text": "지정한 적 크리처 1명에게 2 피해, 골드 +1."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}, {"op": "addRes", "attr": "G", "v": 1}], "text": "지정한 적 크리처 1명에게 3 피해, 골드 +1."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "addRes", "attr": "G", "v": 2}], "text": "지정한 적 크리처 1명에게 4 피해, 골드 +2."}
    ]
  });
  C.push({
    id: 'g_paralyze_bullet', name: '마비탄', attr: 'G', type: 'spell', rarity: 'common', spellCat: '약화', castMode: '지정', pack: 'G3',
    spellCats: ["약화", "제거"],
    lore: "한 발 맞으면 몸이 굳는다. 움직이지 못하는 사이 전장의 흐름이 뒤바뀐다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -1}], "text": "지정한 적 크리처 1명을 마비(침묵)시키고 공격력 -1."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -2}], "text": "지정한 적 크리처 1명을 마비(침묵)시키고 공격력 -2."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -2}, {"op": "dmgChosen", "v": 2, "ignoreDef": true}], "text": "지정한 적 크리처 1명을 마비(침묵)시키고 공격력 -2, 방어 무시 2 피해."}
    ]
  });
  // --- 마나(M) — 타라 대마법사 · 이멘마하 궁정 대마도사 · 별빛 현자 · 수정 동굴의 대모 · 주문검 무희 · 비전 견습생 · 마력 기사 · 마나 샘 정령 · 수정 갑충 · 룬 사냥꾼 ---
  C.push({
    id: 'm_tara_grand_magister', name: '타라 대마법사', attr: 'M', type: 'creature', rarity: 'hero', pack: 'V87',
    lore: "타라의 별빛을 다스리는 대마법사. 그가 주문을 읊을 때마다 하늘의 별이 하나씩 전장으로 내려온다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 7, "def": 0, "kw": ["mres:1"], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"dmgRandom": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "마법 내성 1. 등장: 마나 +2, 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 5, "atk": 6, "hp": 9, "def": 0, "kw": ["mres:1"], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"dmgRandom": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "마법 내성 1. 등장: 마나 +2, 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 6, "atk": 8, "hp": 12, "def": 1, "kw": ["mres:2"], "turnRes": {"attr": "M", "v": 2}, "spellTrigger": {"dmgRandom": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 3}, {"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "마법 내성 2. 등장: 마나 +3, 무작위 적 크리처 1명에게 3 피해. 매 내 턴 시작 시 마나 +2. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_imen_archmage', name: '이멘마하 궁정 대마도사', attr: 'M', type: 'creature', rarity: 'hero', pack: 'V87',
    fieldAura: 'storm_sea',
    lore: "이멘마하의 궁정 마법사들이 우러러보는 대마도사. 그가 팔을 펼치면 궁정 위 하늘이 폭풍으로 응답한다.",
    lv: [
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": ["guard", "mres:2"], "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "dmgAllEnemy", "v": 1}, {"op": "addRes", "attr": "M", "v": 1}], "text": "수호, 마법 내성 2. 등장: 모든 적 크리처에게 1 피해, 마나 +1. 매 내 턴 시작 시 마나 +1. 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."},
      {"cost": 6, "atk": 6, "hp": 10, "def": 1, "kw": ["guard", "mres:2"], "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "dmgAllEnemy", "v": 2}, {"op": "addRes", "attr": "M", "v": 1}], "text": "수호, 마법 내성 2. 등장: 모든 적 크리처에게 2 피해, 마나 +1. 매 내 턴 시작 시 마나 +1. 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."},
      {"cost": 7, "atk": 8, "hp": 13, "def": 2, "kw": ["guard", "mres:3"], "turnRes": {"attr": "M", "v": 2}, "entry": [{"op": "dmgAllEnemy", "v": 2}, {"op": "addRes", "attr": "M", "v": 2}], "text": "수호, 마법 내성 3. 등장: 모든 적 크리처에게 2 피해, 마나 +2. 매 내 턴 시작 시 마나 +2. 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."}
    ]
  });
  C.push({
    id: 'm_starfall_sage', name: '별빛 현자', attr: 'M', type: 'creature', rarity: 'legend', pack: 'V87',
    lore: "현자가 짚는 별자리마다 길이 열린다. 그가 앞장서면 뒤따르는 아군의 무기가 별빛으로 물든다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 5, "def": 0, "kw": [], "attackBuff": {"atk": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}, {"op": "buffRandomAlly", "atk": 1, "hp": 1, "n": 1}], "text": "등장: 마나 +1, 무작위 아군 크리처 1명 +1/+1. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 0, "kw": [], "attackBuff": {"atk": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}, {"op": "buffRandomAlly", "atk": 1, "hp": 1, "n": 1}], "text": "등장: 마나 +1, 무작위 아군 크리처 1명 +1/+1. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 5, "atk": 4, "hp": 9, "def": 1, "kw": ["mres:1"], "attackBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "buffRandomAlly", "atk": 1, "hp": 1, "n": 1}], "text": "마법 내성 1. 등장: 마나 +2, 무작위 아군 크리처 1명 +1/+1. 공격할 때마다 다른 아군 크리처 +1/+1."}
    ]
  });
  C.push({
    id: 'm_crystal_matron', name: '수정 동굴의 대모', attr: 'M', type: 'creature', rarity: 'legend', pack: 'V87',
    lore: "수정 동굴의 가장 오래된 정령. 그녀가 노랫소리를 낼 때마다 동굴 곳곳의 수정이 함께 울리며 마력을 뿜는다.",
    lv: [
      {"cost": 4, "atk": 2, "hp": 6, "def": 1, "kw": ["guard"], "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}, {"op": "healAllAllyCreatures", "v": 1}], "text": "수호. 등장: 마나 +1, 내 크리처 모두 1 회복. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 5, "atk": 3, "hp": 8, "def": 1, "kw": ["guard"], "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}, {"op": "healAllAllyCreatures", "v": 1}], "text": "수호. 등장: 마나 +1, 내 크리처 모두 1 회복. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 6, "atk": 4, "hp": 11, "def": 2, "kw": ["guard", "mres:1"], "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "healAllAllyCreatures", "v": 2}], "text": "수호, 마법 내성 1. 등장: 마나 +2, 내 크리처 모두 2 회복. 내가 주문을 시전할 때마다 마나 +1."}
    ]
  });
  C.push({
    id: 'm_spellblade_dancer', name: '주문검 무희', attr: 'M', type: 'creature', rarity: 'epic', pack: 'V87',
    lore: "춤추듯 베고, 베며 마력을 모은다. 그녀가 지나간 자리에는 푸른 잔상만 남는다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 3, "def": 0, "kw": ["ambush", "rush"], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "매복, 속공. 등장: 마나 +1."},
      {"cost": 3, "atk": 4, "hp": 5, "def": 0, "kw": ["ambush", "rush"], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "매복, 속공. 등장: 마나 +1."},
      {"cost": 4, "atk": 6, "hp": 6, "def": 0, "kw": ["ambush", "rush"], "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "매복, 속공. 등장: 마나 +2."}
    ]
  });
  C.push({
    id: 'm_arcanist_apprentice', name: '비전 견습생', attr: 'M', type: 'creature', rarity: 'epic', pack: 'V87',
    lore: "견습생의 책장을 넘길 때마다 푸른 불꽃이 한 줌씩 불어난다. 아직 서툴러도 마력을 모으는 솜씨는 반짝인다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 4, "def": 0, "kw": [], "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 3, "atk": 2, "hp": 5, "def": 0, "kw": [], "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 0, "kw": [], "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "등장: 마나 +2. 내가 주문을 시전할 때마다 마나 +1."}
    ]
  });
  C.push({
    id: 'm_mana_knight', name: '마력 기사', attr: 'M', type: 'creature', rarity: 'epic', pack: 'V87',
    lore: "마력 기사의 검은 부딪힐 때마다 동료들의 검을 깨운다. 그가 앞장서면 전열 전체가 푸르게 타오른다.",
    lv: [
      {"cost": 3, "atk": 4, "hp": 5, "def": 1, "kw": ["rush"], "attackBuff": {"atk": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "속공. 등장: 마나 +1. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 4, "atk": 5, "hp": 7, "def": 1, "kw": ["rush"], "attackBuff": {"atk": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "속공. 등장: 마나 +1. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 5, "atk": 7, "hp": 9, "def": 1, "kw": ["rush", "pierce"], "attackBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "속공, 관통. 등장: 마나 +1. 공격할 때마다 다른 아군 크리처 +1/+1."}
    ]
  });
  C.push({
    id: 'm_mana_spring_wisp', name: '마나 샘 정령', attr: 'M', type: 'creature', rarity: 'rare', pack: 'V87',
    lore: "마나 샘에서 태어난 정령은 스러질 때도 마력 한 방울을 남긴다. 그 방울이 다시 샘을 채운다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "death": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 유언: 마나 +1."},
      {"cost": 2, "atk": 1, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "death": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 유언: 마나 +1."},
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "death": [{"op": "addRes", "attr": "M", "v": 2}], "text": "등장: 마나 +1. 유언: 마나 +2."}
    ]
  });
  C.push({
    id: 'm_crystal_beetle', name: '수정 갑충', attr: 'M', type: 'creature', rarity: 'rare', pack: 'V87',
    lore: "수정 갑충의 등껍질은 좀처럼 뚫리지 않는다. 껍질 안에서 마력이 천천히 익어 간다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 5, "def": 1, "kw": ["guard"], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "수호. 등장: 마나 +1."},
      {"cost": 3, "atk": 2, "hp": 6, "def": 1, "kw": ["guard"], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "수호. 등장: 마나 +1."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 2, "kw": ["guard", "mres:1"], "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "수호, 마법 내성 1. 등장: 마나 +2."}
    ]
  });
  C.push({
    id: 'm_rune_hunter', name: '룬 사냥꾼', attr: 'M', type: 'creature', rarity: 'rare', pack: 'V87',
    lore: "룬 사냥꾼은 흔적을 좇아 그림자처럼 달려든다. 칼끝이 스치는 곳마다 룬이 터진다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 2, "def": 0, "kw": ["rush"], "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "속공. 등장: 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": ["rush"], "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "속공. 등장: 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "atk": 5, "hp": 5, "def": 0, "kw": ["rush"], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "속공. 등장: 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  // --- 빛(L) — 야수인:조쉬 · 야수인:존스 · 야수인:오비 · 광대 · 야수 안정향 · 대풍작 · 대형 이동:동쪽/서쪽 · 밴드웨건 효과 · 새벽의 대천사 · 발키리 대장 ---
  C.push({
    id: 'l_beast_josh', name: '야수인:조쉬', attr: 'L', type: 'creature', rarity: 'legend', pack: 'WNB',
    lore: "조쉬의 포효가 울리면 무리 전체의 창끝이 번뜩인다. 달려 나가는 속도만큼이나 그의 빛은 눈부시다.",
    lv: [
      {"cost": 4, "atk": 5, "hp": 7, "def": 1, "kw": ["rush"], "turnRes": {"attr": "L", "v": 1}, "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "속공. 등장: 내 크리처 모두 공격력 +1. 매 내 턴 시작 시 빛 +1."},
      {"cost": 5, "atk": 7, "hp": 9, "def": 1, "kw": ["rush"], "turnRes": {"attr": "L", "v": 1}, "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "속공. 등장: 내 크리처 모두 +1/+1. 매 내 턴 시작 시 빛 +1."},
      {"cost": 6, "atk": 8, "hp": 11, "def": 2, "kw": ["rush"], "turnRes": {"attr": "L", "v": 2}, "entry": [{"op": "buffAllAlly", "atk": 2, "hp": 1}], "text": "속공. 등장: 내 크리처 모두 +2/+1. 매 내 턴 시작 시 빛 +2."}
    ]
  });
  C.push({
    id: 'l_beast_jones', name: '야수인:존스', attr: 'L', type: 'creature', rarity: 'epic', pack: 'WNB',
    lore: "존스는 소리 없이 다가온다. 기척을 느낀 순간 이미 빛의 발톱이 목전에 있다.",
    lv: [
      {"cost": 3, "atk": 4, "hp": 5, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "L", "v": 1}], "text": "매복. 등장: 빛 +1."},
      {"cost": 4, "atk": 5, "hp": 7, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "L", "v": 1}], "text": "매복. 등장: 빛 +1."},
      {"cost": 5, "atk": 7, "hp": 9, "def": 1, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "L", "v": 2}], "text": "매복. 등장: 빛 +2."}
    ]
  });
  C.push({
    id: 'l_beast_obi', name: '야수인:오비', attr: 'L', type: 'creature', rarity: 'epic', pack: 'WNB',
    lore: "오비는 무리의 방패다. 그의 앞을 지나가려는 자는 가시 돋친 털가죽을 먼저 지나가야 한다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 6, "def": 0, "kw": ["guard"], "thorns": 1, "text": "수호. 공격받을 때마다 공격한 적에게 1 피해."},
      {"cost": 4, "atk": 4, "hp": 8, "def": 0, "kw": ["guard"], "thorns": 1, "text": "수호. 공격받을 때마다 공격한 적에게 1 피해."},
      {"cost": 5, "atk": 5, "hp": 10, "def": 1, "kw": ["guard"], "thorns": 2, "text": "수호. 공격받을 때마다 공격한 적에게 2 피해."}
    ]
  });
  C.push({
    id: 'l_clown', name: '광대', attr: 'L', type: 'creature', rarity: 'common', pack: 'G2',
    lore: "광대의 상자에서는 늘 예상치 못한 것이 튀어나온다. 웃음이 터지는 순간 전장이 들썩인다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 1, "def": 0, "kw": [], "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 1}], "text": "등장: 빈 칸에 고블린(1/1) 1명 소환."},
      {"cost": 2, "atk": 2, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 1}], "death": [{"op": "addRes", "attr": "L", "v": 1}], "text": "등장: 빈 칸에 고블린(1/1) 1명 소환. 유언: 빛 +1."},
      {"cost": 3, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 2}], "death": [{"op": "addRes", "attr": "L", "v": 1}], "text": "등장: 빈 칸에 고블린(1/1) 2명 소환. 유언: 빛 +1."}
    ]
  });
  C.push({
    id: 'l_beast_calm', name: '야수 안정향', attr: 'L', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '지정', pack: 'WNB',
    spellCats: ["강화"],
    lore: "향을 맡은 야수는 본능을 다스리고 각성한다. 흩어지던 기운이 한 점으로 모인다.",
    lv: [
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 1, "hp": 1}, {"op": "grantKeywordChosenAlly", "kw": "rush"}], "text": "지정한 아군 크리처 1명 +1/+1, 속공 부여."},
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 2, "hp": 2}, {"op": "grantKeywordChosenAlly", "kw": "rush"}], "text": "지정한 아군 크리처 1명 +2/+2, 속공 부여."},
      {"cost": 4, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 3, "hp": 3}, {"op": "grantKeywordChosenAlly", "kw": "rush"}], "text": "지정한 아군 크리처 1명 +3/+3, 속공 부여."}
    ]
  });
  C.push({
    id: 'l_great_harvest', name: '대풍작', attr: 'L', type: 'spell', rarity: 'common', spellCat: '강화', castMode: '즉시', pack: 'G2',
    spellCats: ["자원"],
    lore: "햇살이 고이면 곡식이 익는다. 그해의 수확은 창고를 가득 채우고도 남는다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "addRes", "attr": "L", "v": 2}], "text": "빛 +2."},
      {"cost": 1, "target": "none", "eff": [{"op": "addRes", "attr": "L", "v": 3}], "text": "빛 +3."},
      {"cost": 1, "target": "none", "eff": [{"op": "addRes", "attr": "L", "v": 4}, {"op": "nextTurnRes", "attr": "L", "v": 1}], "text": "빛 +4. 다음 턴 시작 시 빛 +1."}
    ]
  });
  C.push({
    id: 'l_mass_move', name: '대형 이동:동쪽/서쪽', attr: 'L', type: 'spell', rarity: 'common', spellCat: '강화', castMode: '즉시', pack: 'G3',
    spellCats: ["강화"],
    lore: "깃발이 휘날리면 대열이 통째로 움직인다. 한 칸의 이동이 전세를 바꾼다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "grantKeywordAllAlly", "kw": "rush"}], "text": "내 크리처 모두에게 속공 부여."},
      {"cost": 2, "target": "none", "eff": [{"op": "grantKeywordAllAlly", "kw": "rush"}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "내 크리처 모두에게 속공 부여, 공격력 +1."},
      {"cost": 3, "target": "none", "eff": [{"op": "grantKeywordAllAlly", "kw": "rush"}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "내 크리처 모두에게 속공 부여, +1/+1."}
    ]
  });
  C.push({
    id: 'l_bandwagon', name: '밴드웨건 효과', attr: 'L', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '즉시', pack: 'G3',
    spellCats: ["강화"],
    lore: "음악이 울리면 축제 마차가 줄지어 달려온다. 황금빛 깃발이 휘날릴수록 대열은 길어진다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "summonToken", "token": "tok_gear", "count": 1}], "text": "빈 칸에 기계 병사(2/2) 1명 소환."},
      {"cost": 3, "target": "none", "eff": [{"op": "summonToken", "token": "tok_gear", "count": 2}], "text": "빈 칸에 기계 병사(2/2) 2명 소환."},
      {"cost": 4, "target": "none", "eff": [{"op": "summonToken", "token": "tok_gear3", "count": 1}, {"op": "summonToken", "token": "tok_gear", "count": 1}], "text": "빈 칸에 강철 골렘(4/4) 1명, 기계 병사(2/2) 1명 소환."}
    ]
  });
  C.push({
    id: 'l_dawn_archangel', name: '새벽의 대천사', attr: 'L', type: 'creature', rarity: 'hero', pack: 'V87',
    fieldAura: 'holy_ward',
    lore: "새벽이 오면 가장 먼저 빛이 닿는 곳에 대천사가 선다. 그가 머무는 동안 전장에는 성광의 결계가 내려앉는다.",
    lv: [
      {"cost": 5, "atk": 5, "hp": 8, "def": 1, "kw": ["guard", "mres:1"], "turnHealAllAlly": 1, "entry": [{"op": "healHero", "v": 2}, {"op": "healAllAllyCreatures", "v": 1}], "death": [{"op": "dmgAllEnemy", "v": 1}], "text": "수호, 마법 내성 1. 등장: 내 영웅 2 회복, 내 크리처 모두 1 회복. 매 내 턴 시작 시 내 크리처 모두 1 회복. 유언: 모든 적 크리처에게 1 피해. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 6, "atk": 7, "hp": 11, "def": 1, "kw": ["guard", "mres:1"], "turnHealAllAlly": 1, "entry": [{"op": "healHero", "v": 3}, {"op": "healAllAllyCreatures", "v": 1}], "death": [{"op": "dmgAllEnemy", "v": 1}], "text": "수호, 마법 내성 1. 등장: 내 영웅 3 회복, 내 크리처 모두 1 회복. 매 내 턴 시작 시 내 크리처 모두 1 회복. 유언: 모든 적 크리처에게 1 피해. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 7, "atk": 9, "hp": 14, "def": 2, "kw": ["guard", "mres:2"], "turnHealAllAlly": 1, "entry": [{"op": "healHero", "v": 4}, {"op": "healAllAllyCreatures", "v": 2}], "death": [{"op": "dmgAllEnemy", "v": 2}], "text": "수호, 마법 내성 2. 등장: 내 영웅 4 회복, 내 크리처 모두 2 회복. 매 내 턴 시작 시 내 크리처 모두 1 회복. 유언: 모든 적 크리처에게 2 피해. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'l_valkyrie_captain', name: '발키리 대장', attr: 'L', type: 'creature', rarity: 'legend', pack: 'V87',
    fieldAura: 'holy_ward',
    lore: "발키리 대장의 창끝이 가리키는 곳으로 아군의 돌격이 향한다. 그녀가 이끄는 전열은 결코 무너지지 않는다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": ["rush"], "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 0}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "속공. 등장: 내 크리처 모두 공격력 +1, 무작위 적 크리처 1명에게 2 피해. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 4, "atk": 5, "hp": 7, "def": 1, "kw": ["rush"], "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 1}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "속공. 등장: 내 크리처 모두 +1/+1, 무작위 적 크리처 1명에게 2 피해. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 5, "atk": 7, "hp": 9, "def": 1, "kw": ["rush", "pierce"], "entry": [{"op": "buffAllAlly", "atk": 2, "hp": 1}, {"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "속공, 관통. 등장: 내 크리처 모두 +2/+1, 무작위 적 크리처 1명에게 3 피해. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  // --- 어둠(D) — 마녀:리리신 메리아 · 마녀:인페리아 · 마녀:제나 · 마녀:스테파니 · 마녀:바바 · 견습마녀:치치 · 어둠의 제단 · 소환수 교체 · 님프의 유혹 · 무덤으로 ---
  C.push({
    id: 'd_witch_lilisin_meria', name: '마녀:리리신 메리아', attr: 'D', type: 'creature', rarity: 'legend', pack: 'WNB',
    lore: "메리아가 지팡이를 두드릴 때마다 밤하늘이 그녀의 주문에 답한다. 별이 떨어지는 곳마다 어둠이 짙어진다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 5, "def": 1, "kw": [], "turnRandomEnemy": 1, "spellTrigger": {"dmgRandom": 1}, "entry": [{"op": "drainEnemyRes", "v": 1}], "text": "등장: 상대의 가장 많은 자원 -1. 매 내 턴 시작 시 무작위 적 크리처 1명에게 1 피해. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 5, "atk": 4, "hp": 7, "def": 1, "kw": [], "turnRandomEnemy": 1, "spellTrigger": {"dmgRandom": 2}, "entry": [{"op": "drainEnemyRes", "v": 1}], "text": "등장: 상대의 가장 많은 자원 -1. 매 내 턴 시작 시 무작위 적 크리처 1명에게 1 피해. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 6, "atk": 6, "hp": 9, "def": 2, "kw": ["mres:1"], "turnRandomEnemy": 2, "spellTrigger": {"dmgRandom": 2}, "entry": [{"op": "drainEnemyRes", "v": 2}], "text": "마법 내성 1. 등장: 상대의 가장 많은 자원 -2. 매 내 턴 시작 시 무작위 적 크리처 1명에게 2 피해. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'd_witch_inferia', name: '마녀:인페리아', attr: 'D', type: 'creature', rarity: 'legend', pack: 'WNB',
    fieldAura: 'abyss_mist',
    lore: "인페리아의 성배가 기울면 심연의 안개가 전장을 덮는다. 그녀에게 닿는 모든 생명은 서서히 빛을 잃는다.",
    lv: [
      {"cost": 5, "atk": 4, "hp": 7, "def": 1, "kw": ["vamp"], "attackBuff": {"atk": 1}, "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "흡혈. 등장: 모든 적 크리처에게 1 피해. 공격할 때마다 다른 아군 크리처 공격력 +1. 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."},
      {"cost": 6, "atk": 5, "hp": 9, "def": 1, "kw": ["vamp"], "attackBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "dmgAllEnemy", "v": 1}], "text": "흡혈. 등장: 모든 적 크리처에게 1 피해. 공격할 때마다 다른 아군 크리처 +1/+1. 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."},
      {"cost": 7, "atk": 7, "hp": 11, "def": 2, "kw": ["vamp"], "attackBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "흡혈. 등장: 모든 적 크리처에게 2 피해. 공격할 때마다 다른 아군 크리처 +1/+1. 3턴간 🌑 심연의 안개 — 내 어둠·마법 주문 피해 +1."}
    ]
  });
  C.push({
    id: 'd_witch_zena', name: '마녀:제나', attr: 'D', type: 'creature', rarity: 'epic', pack: 'WNB',
    lore: "제나의 마법서는 책장을 넘길 때마다 새로운 뼈를 불러낸다. 해골들이 일어서면 방 안의 어둠이 한 겹 두꺼워진다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": [], "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "summonToken", "token": "tok_skeleton", "count": 1}], "text": "등장: 빈 칸에 해골(1/1) 1명 소환. 매 내 턴 시작 시 어둠 +1."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": [], "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "summonToken", "token": "tok_skeleton", "count": 1}], "text": "등장: 빈 칸에 해골(1/1) 1명 소환. 매 내 턴 시작 시 어둠 +1."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": [], "turnRes": {"attr": "D", "v": 2}, "entry": [{"op": "summonToken", "token": "tok_skeleton2", "count": 2}], "text": "등장: 빈 칸에 해골(2/2) 2명 소환. 매 내 턴 시작 시 어둠 +2."}
    ]
  });
  C.push({
    id: 'd_witch_stephanie', name: '마녀:스테파니', attr: 'D', type: 'creature', rarity: 'epic', pack: 'WNB',
    lore: "스테파니가 주문을 읊을 때마다 유령 촛불이 하나씩 늘어난다. 촛불이 꺼지는 곳마다 어둠이 돈을 내준다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": [], "spellTrigger": {"res": 1}, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 2 피해. 내가 주문을 시전할 때마다 어둠 +1."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": [], "spellTrigger": {"res": 1}, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 2 피해. 내가 주문을 시전할 때마다 어둠 +1."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": [], "spellTrigger": {"res": 2}, "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 3 피해. 내가 주문을 시전할 때마다 어둠 +2."}
    ]
  });
  C.push({
    id: 'd_witch_barba', name: '마녀:바바', attr: 'D', type: 'creature', rarity: 'epic', pack: 'WNB',
    lore: "바바는 약탈자들의 뒤를 쫓는다. 그녀가 사라질 때마다 묘지에서 해골이 한 마리씩 늘어난다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "drainEnemyRes", "v": 1}], "death": [{"op": "summonToken", "token": "tok_skeleton", "count": 1}], "text": "등장: 상대의 가장 많은 자원 -1. 유언: 빈 칸에 해골(1/1) 1명 소환."},
      {"cost": 4, "atk": 4, "hp": 5, "def": 1, "kw": [], "entry": [{"op": "drainEnemyRes", "v": 1}], "death": [{"op": "summonToken", "token": "tok_skeleton", "count": 1}], "text": "등장: 상대의 가장 많은 자원 -1. 유언: 빈 칸에 해골(1/1) 1명 소환."},
      {"cost": 5, "atk": 5, "hp": 6, "def": 1, "kw": [], "entry": [{"op": "drainEnemyRes", "v": 2}], "death": [{"op": "summonToken", "token": "tok_skeleton2", "count": 1}], "text": "등장: 상대의 가장 많은 자원 -2. 유언: 빈 칸에 해골(2/2) 1명 소환."}
    ]
  });
  C.push({
    id: 'd_apprentice_chichi', name: '견습마녀:치치', attr: 'D', type: 'creature', rarity: 'epic', pack: 'WNB',
    lore: "치치는 아직 서툴지만 가마솥을 젓는 손은 빠르다. 솥에서 피어오른 어둠이 차곡차곡 쌓인다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "def": 0, "kw": [], "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "addRes", "attr": "D", "v": 1}], "text": "등장: 어둠 +1. 매 내 턴 시작 시 어둠 +1."},
      {"cost": 3, "atk": 2, "hp": 5, "def": 0, "kw": [], "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "addRes", "attr": "D", "v": 1}], "text": "등장: 어둠 +1. 매 내 턴 시작 시 어둠 +1."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 1, "kw": [], "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "addRes", "attr": "D", "v": 2}], "text": "등장: 어둠 +2. 매 내 턴 시작 시 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_dark_altar', name: '어둠의 제단', attr: 'D', type: 'creature', rarity: 'common', pack: 'G4',
    lore: "제단에 무언가가 바쳐질 때마다 어둠이 한 숟갈씩 깊어진다. 제단은 그 대가를 잊지 않는다.",
    lv: [
      {"cost": 2, "atk": 0, "hp": 4, "def": 0, "kw": ["guard"], "death": [{"op": "addRes", "attr": "D", "v": 1}], "text": "수호. 유언: 어둠 +1."},
      {"cost": 3, "atk": 0, "hp": 10, "def": 0, "kw": ["guard"], "death": [{"op": "addRes", "attr": "D", "v": 1}], "text": "수호. 유언: 어둠 +1."},
      {"cost": 4, "atk": 0, "hp": 16, "def": 0, "kw": ["guard"], "death": [{"op": "addRes", "attr": "D", "v": 2}], "text": "수호. 유언: 어둠 +2."}
    ]
  });
  C.push({
    id: 'd_summon_swap', name: '소환수 교체', attr: 'D', type: 'spell', rarity: 'rare', spellCat: '저주', castMode: '지정', pack: 'G3',
    spellCats: ["제거", "부활"],
    lore: "하나가 사라진 자리에 하나가 돌아온다. 어둠은 교환을 거스르지 않는다.",
    lv: [
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}, {"op": "reviveFromCemetery", "n": 1}], "text": "지정한 적 크리처 1명을 파괴하고, 내 묘지에서 무작위 크리처 1명을 부활시킨다."},
      {"cost": 6, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}, {"op": "reviveFromCemetery", "n": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "지정한 적 크리처 1명을 파괴하고, 내 묘지에서 무작위 크리처 1명을 부활시킨다. 어둠 +1."},
      {"cost": 7, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}, {"op": "reviveFromCemetery", "n": 1}, {"op": "addRes", "attr": "D", "v": 2}], "text": "지정한 적 크리처 1명을 파괴하고, 내 묘지에서 무작위 크리처 1명을 부활시킨다. 어둠 +2."}
    ]
  });
  C.push({
    id: 'd_nymph_temptation', name: '님프의 유혹', attr: 'D', type: 'spell', rarity: 'rare', spellCat: '약화', castMode: '지정', pack: 'G1',
    spellCats: ["약화", "제거"],
    lore: "님프의 노랫소리를 들은 자는 방어를 잊는다. 달콤한 유혹 끝에 남는 것은 흩어진 기운뿐이다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -2}, {"op": "dmgChosen", "v": 2, "ignoreDef": true}], "text": "지정한 적 크리처 1명을 침묵시키고 공격력 -2, 방어 무시 2 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -3}, {"op": "dmgChosen", "v": 3, "ignoreDef": true}], "text": "지정한 적 크리처 1명을 침묵시키고 공격력 -3, 방어 무시 3 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -4}, {"op": "dmgChosen", "v": 4, "ignoreDef": true}], "text": "지정한 적 크리처 1명을 침묵시키고 공격력 -4, 방어 무시 4 피해."}
    ]
  });
  C.push({
    id: 'd_to_grave', name: '무덤으로', attr: 'D', type: 'spell', rarity: 'rare', spellCat: '저주', castMode: '즉시', pack: 'WNB',
    spellCats: ["제거", "약화"],
    lore: "손에 쥔 것도 안전하지 않다. 어둠이 손을 스치면 카드는 무덤으로 사라진다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}], "text": "상대 손패 1장을 무덤으로 보낸다."},
      {"cost": 1, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "상대 손패 1장을 무덤으로 보낸다. 어둠 +1."},
      {"cost": 2, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 2}], "text": "상대 손패 2장을 무덤으로 보낸다."}
    ]
  });
  // --- 자연(N) — 세계수의 수호자 · 숲의 정령 여왕 · 고대 나무 정령 장로 · 흰 늑대 우두머리 · 매 정찰병 · 포자 주술사 · 가시등 멧돼지 · 숲의 도깨비불 · 늑대 소환사 · 새싹 곰돌이 ---
  C.push({
    id: 'n_worldtree_guardian', name: '세계수의 수호자', attr: 'N', type: 'creature', rarity: 'hero', pack: 'V87',
    fieldAura: 'holy_ward',
    lore: "세계수를 지키는 가장 오래된 파수꾼. 그가 쓰러질 때에도 새로운 나무가 자라나 숲을 이어 간다.",
    lv: [
      {"cost": 5, "atk": 4, "hp": 9, "def": 1, "kw": ["guard", "regen:2"], "thorns": 2, "turnRes": {"attr": "N", "v": 1}, "death": [{"op": "summonToken", "token": "tok_youngtrent", "count": 1}], "text": "수호, 재생 2. 공격받을 때마다 공격한 적에게 2 피해. 매 내 턴 시작 시 자연 +1. 유언: 빈 칸에 젊은 트렌트(3/3) 1명 소환. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 6, "atk": 6, "hp": 12, "def": 1, "kw": ["guard", "regen:2"], "thorns": 2, "turnRes": {"attr": "N", "v": 1}, "death": [{"op": "summonToken", "token": "tok_youngtrent", "count": 1}], "text": "수호, 재생 2. 공격받을 때마다 공격한 적에게 2 피해. 매 내 턴 시작 시 자연 +1. 유언: 빈 칸에 젊은 트렌트(3/3) 1명 소환. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 7, "atk": 8, "hp": 15, "def": 2, "kw": ["guard", "regen:3"], "thorns": 3, "turnRes": {"attr": "N", "v": 2}, "death": [{"op": "summonToken", "token": "tok_youngtrent", "count": 2}], "text": "수호, 재생 3. 공격받을 때마다 공격한 적에게 3 피해. 매 내 턴 시작 시 자연 +2. 유언: 빈 칸에 젊은 트렌트(3/3) 2명 소환. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'n_forest_queen', name: '숲의 정령 여왕', attr: 'N', type: 'creature', rarity: 'hero', pack: 'V87',
    lore: "숲이 위험에 빠지면 여왕이 깨어난다. 그녀의 발자국마다 초록빛이 번져 나가 숲의 모든 생명을 북돋운다.",
    lv: [
      {"cost": 5, "atk": 5, "hp": 7, "def": 0, "kw": ["ambush", "rush"], "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "addRes", "attr": "N", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "매복, 속공. 등장: 자연 +2, 내 크리처 모두 +1/+1. 매 내 턴 시작 시 자연 +1."},
      {"cost": 6, "atk": 7, "hp": 9, "def": 1, "kw": ["ambush", "rush"], "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "addRes", "attr": "N", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "매복, 속공. 등장: 자연 +2, 내 크리처 모두 +1/+1. 매 내 턴 시작 시 자연 +1."},
      {"cost": 7, "atk": 9, "hp": 12, "def": 1, "kw": ["ambush", "rush", "pierce"], "turnRes": {"attr": "N", "v": 2}, "entry": [{"op": "addRes", "attr": "N", "v": 2}, {"op": "buffAllAlly", "atk": 2, "hp": 1}], "text": "매복, 속공, 관통. 등장: 자연 +2, 내 크리처 모두 +2/+1. 매 내 턴 시작 시 자연 +2."}
    ]
  });
  C.push({
    id: 'n_ancient_ent_elder', name: '고대 나무 정령 장로', attr: 'N', type: 'creature', rarity: 'legend', pack: 'V87',
    lore: "숲에서 가장 오래된 나무 정령. 오래 견딘 만큼 단단해지고, 그가 내뿜는 생명력은 숲을 되살린다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 8, "def": 1, "kw": ["guard"], "turnDefGrow": 1, "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "addRes", "attr": "N", "v": 1}, {"op": "healAllAllyCreatures", "v": 1}], "text": "수호. 매 내 턴 시작 시 방어 +1, 자연 +1. 등장: 자연 +1, 내 크리처 모두 1 회복."},
      {"cost": 5, "atk": 5, "hp": 11, "def": 1, "kw": ["guard"], "turnDefGrow": 1, "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "addRes", "attr": "N", "v": 1}, {"op": "healAllAllyCreatures", "v": 1}], "text": "수호. 매 내 턴 시작 시 방어 +1, 자연 +1. 등장: 자연 +1, 내 크리처 모두 1 회복."},
      {"cost": 6, "atk": 7, "hp": 14, "def": 2, "kw": ["guard", "mres:1"], "turnDefGrow": 1, "turnRes": {"attr": "N", "v": 2}, "entry": [{"op": "addRes", "attr": "N", "v": 1}, {"op": "healAllAllyCreatures", "v": 2}], "text": "수호, 마법 내성 1. 매 내 턴 시작 시 방어 +1, 자연 +2. 등장: 자연 +1, 내 크리처 모두 2 회복."}
    ]
  });
  C.push({
    id: 'n_white_wolf_alpha', name: '흰 늑대 우두머리', attr: 'N', type: 'creature', rarity: 'epic', pack: 'V87',
    lore: "흰 늑대가 울면 무리가 함께 달려든다. 우두머리의 기세가 무리 전체의 이빨을 날카롭게 한다.",
    lv: [
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": ["ambush"], "attackBuff": {"atk": 1}, "text": "매복. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 4, "atk": 5, "hp": 6, "def": 0, "kw": ["ambush"], "attackBuff": {"atk": 1}, "text": "매복. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 5, "atk": 7, "hp": 8, "def": 0, "kw": ["ambush"], "attackBuff": {"atk": 1, "hp": 1}, "text": "매복. 공격할 때마다 다른 아군 크리처 +1/+1."}
    ]
  });
  C.push({
    id: 'n_hawk_scout', name: '매 정찰병', attr: 'N', type: 'creature', rarity: 'epic', pack: 'V87',
    lore: "하늘 높이 뜬 매는 모두를 내려다본다. 날개를 접는 순간 적의 약점만 남는다.",
    lv: [
      {"cost": 2, "atk": 3, "hp": 2, "def": 0, "kw": ["ambush", "pierce"], "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "매복, 관통. 등장: 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 3, "atk": 4, "hp": 3, "def": 0, "kw": ["ambush", "pierce"], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "매복, 관통. 등장: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 4, "atk": 5, "hp": 4, "def": 0, "kw": ["ambush", "pierce"], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "매복, 관통. 등장: 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'n_spore_shaman', name: '포자 주술사', attr: 'N', type: 'creature', rarity: 'epic', pack: 'V87',
    lore: "포자 주술사의 항아리는 열 때마다 숲의 독을 퍼뜨린다. 그는 스러져도 새로운 포자 생명을 남긴다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 5, "def": 0, "kw": [], "entry": [{"op": "poisonAllEnemy", "v": 1}], "death": [{"op": "summonToken", "token": "tok_slime", "count": 1}], "text": "등장: 모든 적 크리처에게 독 1 부여. 유언: 빈 칸에 슬라임(1/1) 1명 소환."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 0, "kw": [], "entry": [{"op": "poisonAllEnemy", "v": 2}], "death": [{"op": "summonToken", "token": "tok_slime", "count": 1}], "text": "등장: 모든 적 크리처에게 독 2 부여. 유언: 빈 칸에 슬라임(1/1) 1명 소환."},
      {"cost": 5, "atk": 4, "hp": 9, "def": 0, "kw": [], "entry": [{"op": "poisonAllEnemy", "v": 2}], "death": [{"op": "summonToken", "token": "tok_slime", "count": 2}], "text": "등장: 모든 적 크리처에게 독 2 부여. 유언: 빈 칸에 슬라임(1/1) 2명 소환."}
    ]
  });
  C.push({
    id: 'n_thornback_boar', name: '가시등 멧돼지', attr: 'N', type: 'creature', rarity: 'epic', pack: 'V87',
    lore: "가시등 멧돼지는 부딪히는 쪽이 오히려 다친다. 등줄기의 가시는 그 어떤 갑옷도 뚫는다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": ["pierce"], "thorns": 1, "text": "관통. 공격받을 때마다 공격한 적에게 1 피해."},
      {"cost": 4, "atk": 5, "hp": 6, "def": 1, "kw": ["pierce"], "thorns": 2, "text": "관통. 공격받을 때마다 공격한 적에게 2 피해."},
      {"cost": 5, "atk": 7, "hp": 8, "def": 1, "kw": ["pierce"], "thorns": 2, "text": "관통. 공격받을 때마다 공격한 적에게 2 피해."}
    ]
  });
  C.push({
    id: 'n_forest_wisp', name: '숲의 도깨비불', attr: 'N', type: 'creature', rarity: 'rare', pack: 'V87',
    lore: "도깨비불은 길 잃은 자를 이끈다. 어느 순간 그림자 속에서 나타나 숲의 기운을 남긴다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 1, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "N", "v": 1}], "death": [{"op": "addRes", "attr": "N", "v": 1}], "text": "매복. 등장: 자연 +1. 유언: 자연 +1."},
      {"cost": 2, "atk": 2, "hp": 2, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "N", "v": 1}], "death": [{"op": "addRes", "attr": "N", "v": 1}], "text": "매복. 등장: 자연 +1. 유언: 자연 +1."},
      {"cost": 3, "atk": 2, "hp": 3, "def": 0, "kw": ["ambush"], "entry": [{"op": "addRes", "attr": "N", "v": 1}], "death": [{"op": "addRes", "attr": "N", "v": 2}], "text": "매복. 등장: 자연 +1. 유언: 자연 +2."}
    ]
  });
  C.push({
    id: 'n_wolf_caller', name: '늑대 소환사', attr: 'N', type: 'creature', rarity: 'rare', pack: 'V87',
    lore: "뿔피리 소리가 숲을 가르면 늑대들이 대답한다. 초록빛 기운이 늑대 무리의 발걸음에 힘을 싣는다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "summonToken", "token": "tok_wolf2", "count": 1}], "text": "등장: 빈 칸에 늑대(2/2) 1명 소환."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "summonToken", "token": "tok_wolf2", "count": 1}, {"op": "addRes", "attr": "N", "v": 1}], "text": "등장: 빈 칸에 늑대(2/2) 1명 소환. 자연 +1."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 0, "kw": [], "entry": [{"op": "summonToken", "token": "tok_wolf3", "count": 1}, {"op": "addRes", "attr": "N", "v": 1}], "text": "등장: 빈 칸에 늑대(3/3) 1명 소환. 자연 +1."}
    ]
  });
  C.push({
    id: 'n_sprout_cub', name: '새싹 곰돌이', attr: 'N', type: 'creature', rarity: 'common', pack: 'V87',
    lore: "아직 작고 어리지만 숲을 지키겠다고 나선 아기 곰. 머리의 새싹이 자라는 만큼 씩씩해진다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": ["guard"], "text": "수호."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": ["guard"], "text": "수호."},
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": ["guard"], "text": "수호."}
    ]
  });
  // ============ 🃏 v88 일일 50장 추가 (824 → 874장 · 2D 마비노기 애니풍) ============
  // 구성: 미사용 원작 위키 카드 14장(G4·D10) + 오리지널 36장(G6·L10·M10·N10) — 속성별 10장 (G10·M10·L10·D10·N10)
  // 희귀도: 신화 5 · 전설 7 · 영웅급 13 · 희귀 13 · 일반 12 · 크리처 34 + 주문 16 · 전체 데이터는 work/v88_art/v88_cards_50.json
  // 신규 엔진 훅·토큰 없음 — 기존 op 22종 + 기존 패시브 훅(attackBuff·doubleStrike·healBuff·poisonStrike·poisonThorns·spellTrigger·thorns·turnDefGrow·turnHeal·turnHealAllAlly·turnRes) + 기존 토큰(tok_goblin·tok_guard2·tok_guard3·tok_skeleton·tok_skeleton2·tok_slime)만 사용
  // v82 메커니즘 반영: 매복(ambush) 5장 · 필드 결계(fieldAura) 3장 (l_radiant_seraph=holy_ward, m_astral_archmage=storm_sea, n_filia_great_spirit=holy_ward)
  // --- 골드(G) — 뺨 때리기 · 마취탄 투척 · 버섯폭발 · 고블린 확성기 · 황금 용병단장 · 카루 대상단장 · 보물 고블린 두목 · 대상단 경비병 · 용병 계약서 · 고블린 심부름꾼 ---
  C.push({
    id: 'g_cheek_slap', name: '뺨 때리기', attr: 'G', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '즉시', pack: 'FOD',
    spellCats: ["공격"],
    lore: "뺨 한 대에 얼굴도 마음도 뜨끈해진다. 손끝이 얼얼할 만큼 세게 때릴수록 상대는 더 아프다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "dmgEnemyHero", "v": 2}], "text": "상대 영웅에게 2 피해."},
      {"cost": 2, "target": "none", "eff": [{"op": "dmgEnemyHero", "v": 3}, {"op": "addRes", "attr": "G", "v": 1}], "text": "상대 영웅에게 3 피해. 골드 +1."},
      {"cost": 3, "target": "none", "eff": [{"op": "dmgEnemyHero", "v": 4}, {"op": "addRes", "attr": "G", "v": 1}], "text": "상대 영웅에게 4 피해. 골드 +1."}
    ]
  });
  C.push({
    id: 'g_anesthesia_bomb', name: '마취탄 투척', attr: 'G', type: 'spell', rarity: 'common', spellCat: '약화', castMode: '지정', pack: 'G1',
    spellCats: ["약화", "제거"],
    lore: "한 발 명중하면 온몸이 마비된다. 숨을 들이쉰 적은 손끝 하나 까딱하지 못한다.",
    lv: [
      {"cost": 1, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "poisonChosenEnemy", "v": 1}], "text": "지정한 적 크리처 1명을 마비(침묵)시키고 독 1 부여."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "poisonChosenEnemy", "v": 2}], "text": "지정한 적 크리처 1명을 마비(침묵)시키고 독 2 부여."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "poisonChosenEnemy", "v": 2}, {"op": "debuffChosenEnemy", "atk": -1}], "text": "지정한 적 크리처 1명을 마비(침묵)시키고 독 2 부여, 공격력 -1."}
    ]
  });
  C.push({
    id: 'g_mushroom_burst', name: '버섯폭발', attr: 'G', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '지정', pack: 'G2',
    spellCats: ["광역", "공격"],
    lore: "버섯은 터질 때 가장 요란하다. 포자 연기가 걷히면 적의 진영에는 작은 슬라임만 남는다.",
    lv: [
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "transformChosenEnemy", "token": "tok_slime"}], "text": "모든 적 크리처에게 2 피해. 살아남은 지정한 적 크리처 1명은 슬라임(1/1)으로 변신."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "transformChosenEnemy", "token": "tok_slime"}], "text": "모든 적 크리처에게 3 피해. 살아남은 지정한 적 크리처 1명은 슬라임(1/1)으로 변신."},
      {"cost": 6, "target": "enemyCreature", "eff": [{"op": "dmgAllEnemy", "v": 4}, {"op": "transformChosenEnemy", "token": "tok_slime"}], "text": "모든 적 크리처에게 4 피해. 살아남은 지정한 적 크리처 1명은 슬라임(1/1)으로 변신."}
    ]
  });
  C.push({
    id: 'g_goblin_megaphone', name: '고블린 확성기', attr: 'G', type: 'spell', rarity: 'common', spellCat: '강화', castMode: '즉시', pack: 'G4',
    spellCats: ["강화", "자원"],
    lore: "요란한 나팔 소리만으로도 고블린은 몰려온다. 소리가 클수록 아군의 기세도 함께 올라간다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "summonToken", "token": "tok_goblin", "count": 1}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "빈 칸에 고블린(1/1) 1명 소환. 내 크리처 모두 공격력 +1."},
      {"cost": 3, "target": "none", "eff": [{"op": "summonToken", "token": "tok_goblin", "count": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "빈 칸에 고블린(1/1) 2명 소환. 내 크리처 모두 공격력 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "summonToken", "token": "tok_goblin", "count": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "빈 칸에 고블린(1/1) 2명 소환. 내 크리처 모두 +1/+1."}
    ]
  });
  C.push({
    id: 'g_mercenary_warlord', name: '황금 용병단장', attr: 'G', type: 'creature', rarity: 'hero', pack: 'V88',
    lore: "황금 용병단장이 검을 들면 단원 모두가 앞장선다. 그가 벌어 오는 금화는 늘 단원들의 몫까지 함께 늘어난다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 6, "def": 0, "kw": ["rush"], "attackBuff": {"atk": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 1}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "속공. 등장: 골드 +1, 내 크리처 모두 공격력 +1. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 5, "atk": 6, "hp": 8, "def": 1, "kw": ["rush"], "attackBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "속공. 등장: 골드 +2, 내 크리처 모두 +1/+1. 공격할 때마다 다른 아군 크리처 +1/+1."},
      {"cost": 6, "atk": 8, "hp": 11, "def": 1, "kw": ["rush", "pierce"], "attackBuff": {"atk": 1, "hp": 1}, "turnRes": {"attr": "G", "v": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "buffAllAlly", "atk": 2, "hp": 1}], "text": "속공, 관통. 등장: 골드 +2, 내 크리처 모두 +2/+1. 매 내 턴 시작 시 골드 +1. 공격할 때마다 다른 아군 크리처 +1/+1."}
    ]
  });
  C.push({
    id: 'g_karu_caravan_master', name: '카루 대상단장', attr: 'G', type: 'creature', rarity: 'legend', pack: 'V88',
    lore: "카루 숲의 길을 아는 건 그뿐이다. 대상단이 지나간 자리마다 금화가 떨어진다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": [], "turnRes": {"attr": "G", "v": 1}, "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 2}], "text": "등장: 골드 +2. 매 내 턴 시작 시 골드 +1. 내가 주문을 시전할 때마다 골드 +1."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 1, "kw": [], "turnRes": {"attr": "G", "v": 1}, "spellTrigger": {"res": 1}, "attackBuff": {"atk": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 2}], "text": "등장: 골드 +2. 매 내 턴 시작 시 골드 +1. 내가 주문을 시전할 때마다 골드 +1. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 5, "atk": 6, "hp": 9, "def": 1, "kw": [], "turnRes": {"attr": "G", "v": 1}, "spellTrigger": {"res": 1}, "attackBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 3}], "text": "등장: 골드 +3. 매 내 턴 시작 시 골드 +1. 내가 주문을 시전할 때마다 골드 +1. 공격할 때마다 다른 아군 크리처 +1/+1."}
    ]
  });
  C.push({
    id: 'g_treasure_goblin_chief', name: '보물 고블린 두목', attr: 'G', type: 'creature', rarity: 'epic', pack: 'V88',
    lore: "보물 두목은 소리 없이 기습한다. 그는 도망칠 때도, 쓰러질 때도 금화를 남긴다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 2, "def": 0, "kw": ["ambush"], "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 1}], "death": [{"op": "addRes", "attr": "G", "v": 2}], "text": "매복. 등장: 빈 칸에 고블린(1/1) 1명 소환. 유언: 골드 +2."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": ["ambush"], "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 1}, {"op": "addRes", "attr": "G", "v": 1}], "death": [{"op": "addRes", "attr": "G", "v": 2}], "text": "매복. 등장: 빈 칸에 고블린(1/1) 1명 소환, 골드 +1. 유언: 골드 +2."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 1, "kw": ["ambush"], "entry": [{"op": "summonToken", "token": "tok_goblin", "count": 2}, {"op": "addRes", "attr": "G", "v": 2}], "death": [{"op": "addRes", "attr": "G", "v": 3}], "text": "매복. 등장: 빈 칸에 고블린(1/1) 2명 소환, 골드 +2. 유언: 골드 +3."}
    ]
  });
  C.push({
    id: 'g_caravan_guard', name: '대상단 경비병', attr: 'G', type: 'creature', rarity: 'rare', pack: 'V88',
    lore: "대상단의 마차가 무사히 목적지에 닿는 건 이 경비병들이 앞에 서 있기 때문이다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": ["guard"], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "수호. 등장: 골드 +1."},
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": ["guard"], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "death": [{"op": "addRes", "attr": "G", "v": 1}], "text": "수호. 등장: 골드 +1. 유언: 골드 +1."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 1, "kw": ["guard"], "entry": [{"op": "addRes", "attr": "G", "v": 2}], "death": [{"op": "addRes", "attr": "G", "v": 1}], "text": "수호. 등장: 골드 +2. 유언: 골드 +1."}
    ]
  });
  C.push({
    id: 'g_mercenary_contract', name: '용병 계약서', attr: 'G', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '즉시', pack: 'V88',
    spellCats: ["자원", "강화"],
    lore: "서명 한 번이면 든든한 방패가 내 편이 된다. 계약서에는 늘 활기찬 경비병이 대기해 둔다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 1}, {"op": "summonToken", "token": "tok_guard2", "count": 1}], "text": "골드 +1. 빈 칸에 경비병(2/2, 수호) 1명 소환."},
      {"cost": 3, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "summonToken", "token": "tok_guard2", "count": 1}], "text": "골드 +2. 빈 칸에 경비병(2/2, 수호) 1명 소환."},
      {"cost": 4, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "summonToken", "token": "tok_guard3", "count": 1}], "text": "골드 +2. 빈 칸에 황금 경비병(3/3, 수호) 1명 소환."}
    ]
  });
  C.push({
    id: 'g_goblin_errand', name: '고블린 심부름꾼', attr: 'G', type: 'creature', rarity: 'common', pack: 'V88',
    lore: "고블린은 심부름보다 금화를 더 좋아한다. 그래도 부탁하면 늘 금화 한 닢을 들고 온다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "death": [{"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 골드 +1. 유언: 골드 +1."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "death": [{"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 골드 +1. 유언: 골드 +1."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "death": [{"op": "addRes", "attr": "G", "v": 2}], "text": "등장: 골드 +1. 유언: 골드 +2."}
    ]
  });
  // --- 마나(M) — 성좌의 대마도사 · 이멘마하 검무관 · 수정 거신 · 별빛 예언자 · 룬 방패기사 · 마나 샘의 치유사 · 마력 수렴 · 별빛 나방 · 마나 방울 · 마법 고양이 ---
  C.push({
    id: 'm_astral_archmage', name: '성좌의 대마도사', attr: 'M', type: 'creature', rarity: 'hero', pack: 'V88',
    fieldAura: 'storm_sea',
    lore: "그는 하늘의 별자리를 읽고, 성좌가 그리는 길을 따라 별을 떨어뜨린다. 그가 지팡이를 든 동안 하늘에는 폭풍이 머문다.",
    lv: [
      {"cost": 5, "atk": 4, "hp": 7, "def": 0, "kw": ["mres:1"], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"dmgRandom": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "recallRandom", "n": 1}], "text": "마법 내성 1. 등장: 마나 +2, 내 묘지에서 무작위 카드 1장을 손패로. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해. 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."},
      {"cost": 6, "atk": 6, "hp": 9, "def": 0, "kw": ["mres:2"], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"dmgRandom": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "recallRandom", "n": 1}], "text": "마법 내성 2. 등장: 마나 +2, 내 묘지에서 무작위 카드 1장을 손패로. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해. 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."},
      {"cost": 7, "atk": 8, "hp": 12, "def": 1, "kw": ["mres:2"], "turnRes": {"attr": "M", "v": 2}, "spellTrigger": {"dmgRandom": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 3}, {"op": "recallRandom", "n": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "마법 내성 2. 등장: 마나 +3, 내 묘지에서 무작위 카드 2장을 손패로, 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 마나 +2. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해. 3턴간 ⚡ 폭풍의 해역 — 매 턴 시작 시 모든 크리처에게 1 피해."}
    ]
  });
  C.push({
    id: 'm_imen_swordmaster', name: '이멘마하 검무관', attr: 'M', type: 'creature', rarity: 'legend', pack: 'V88',
    lore: "검무관은 궁정의 그림자처럼 조용히 다가온다. 칼춤이 시작되면 아군의 검도 함께 춤춘다.",
    lv: [
      {"cost": 3, "atk": 4, "hp": 4, "def": 0, "kw": ["ambush", "rush"], "attackBuff": {"atk": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "매복, 속공. 등장: 마나 +1. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 4, "atk": 5, "hp": 6, "def": 0, "kw": ["ambush", "rush"], "attackBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "매복, 속공. 등장: 마나 +1, 무작위 적 크리처 1명에게 2 피해. 공격할 때마다 다른 아군 크리처 +1/+1."},
      {"cost": 5, "atk": 7, "hp": 8, "def": 1, "kw": ["ambush", "rush", "pierce"], "attackBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 2}], "text": "매복, 속공, 관통. 등장: 마나 +2, 무작위 적 크리처 2명에게 2 피해. 공격할 때마다 다른 아군 크리처 +1/+1."}
    ]
  });
  C.push({
    id: 'm_crystal_colossus', name: '수정 거신', attr: 'M', type: 'creature', rarity: 'legend', pack: 'V88',
    lore: "수정 거신은 세월을 견디며 더 단단해진다. 그 껍질에 부딪힌 자는 푸른 파편에 베인다.",
    lv: [
      {"cost": 4, "atk": 2, "hp": 8, "def": 1, "kw": ["guard", "mres:1"], "turnDefGrow": 1, "thorns": 1, "text": "수호, 마법 내성 1. 매 내 턴 시작 시 방어 +1. 공격받을 때마다 공격한 적에게 1 피해."},
      {"cost": 5, "atk": 3, "hp": 11, "def": 2, "kw": ["guard", "mres:1"], "turnDefGrow": 1, "thorns": 2, "text": "수호, 마법 내성 1. 매 내 턴 시작 시 방어 +1. 공격받을 때마다 공격한 적에게 2 피해."},
      {"cost": 6, "atk": 4, "hp": 14, "def": 2, "kw": ["guard", "mres:2"], "turnDefGrow": 1, "thorns": 2, "turnRes": {"attr": "M", "v": 1}, "text": "수호, 마법 내성 2. 매 내 턴 시작 시 방어 +1, 마나 +1. 공격받을 때마다 공격한 적에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_star_oracle', name: '별빛 예언자', attr: 'M', type: 'creature', rarity: 'epic', pack: 'V88',
    lore: "예언자가 구슬을 만질 때마다 별이 한 알씩 적진에 떨어진다. 그녀가 주문을 읊을 때면 별이 더 자주 떨어진다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 5, "def": 0, "kw": [], "spellTrigger": {"res": 1, "dmgRandom": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 1, "kw": [], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"res": 1, "dmgRandom": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 5, "atk": 4, "hp": 9, "def": 1, "kw": ["mres:1"], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"res": 1, "dmgRandom": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "마법 내성 1. 등장: 마나 +2. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_rune_aegis_knight', name: '룬 방패기사', attr: 'M', type: 'creature', rarity: 'epic', pack: 'V88',
    lore: "룬 방패가 빛나는 동안 그 뒤의 아군은 안전하다. 방패의 룬이 마력을 빨아들여 기사를 지킨다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 6, "def": 1, "kw": ["guard"], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "수호. 등장: 마나 +1."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 1, "kw": ["guard", "mres:1"], "entry": [{"op": "addRes", "attr": "M", "v": 1}, {"op": "healHero", "v": 2}], "text": "수호, 마법 내성 1. 등장: 마나 +1, 내 영웅 2 회복."},
      {"cost": 5, "atk": 4, "hp": 10, "def": 2, "kw": ["guard", "mres:1"], "turnDefGrow": 1, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "healHero", "v": 3}], "text": "수호, 마법 내성 1. 등장: 마나 +2, 내 영웅 3 회복. 매 내 턴 시작 시 방어 +1."}
    ]
  });
  C.push({
    id: 'm_manawell_healer', name: '마나 샘의 치유사', attr: 'M', type: 'creature', rarity: 'epic', pack: 'V88',
    lore: "마나 샘의 물 한 모금이면 상처가 아문다. 치유된 자의 몸에는 샘의 마력이 한 겹 둘러진다.",
    lv: [
      {"cost": 3, "atk": 1, "hp": 5, "def": 0, "kw": [], "healBuff": {"atk": 1}, "entry": [{"op": "healAllAllyCreatures", "v": 1}, {"op": "healHero", "v": 2}], "text": "등장: 내 크리처 모두 1 회복, 내 영웅 2 회복. 내 크리처가 회복될 때마다 공격력 +1."},
      {"cost": 4, "atk": 2, "hp": 7, "def": 1, "kw": [], "healBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "healAllAllyCreatures", "v": 1}, {"op": "healHero", "v": 3}], "text": "등장: 내 크리처 모두 1 회복, 내 영웅 3 회복. 내 크리처가 회복될 때마다 +1/+1."},
      {"cost": 5, "atk": 3, "hp": 9, "def": 1, "kw": ["mres:1"], "turnHealAllAlly": 1, "healBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "healAllAllyCreatures", "v": 2}, {"op": "healHero", "v": 4}], "text": "마법 내성 1. 등장: 내 크리처 모두 2 회복, 내 영웅 4 회복. 매 내 턴 시작 시 내 크리처 모두 1 회복. 내 크리처가 회복될 때마다 +1/+1."}
    ]
  });
  C.push({
    id: 'm_mana_convergence', name: '마력 수렴', attr: 'M', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '즉시', pack: 'V88',
    spellCats: ["자원", "강화"],
    lore: "흩어진 마력을 한곳에 모으면 더 큰 힘이 된다. 수렴한 마나는 다음 턴에도 사라지지 않는다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "nextTurnRes", "attr": "M", "v": 1}], "text": "마나 +2. 다음 턴 시작 시 마나 +1."},
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 3}, {"op": "nextTurnRes", "attr": "M", "v": 1}], "text": "마나 +3. 다음 턴 시작 시 마나 +1."},
      {"cost": 3, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 4}, {"op": "nextTurnRes", "attr": "M", "v": 2}], "text": "마나 +4. 다음 턴 시작 시 마나 +2."}
    ]
  });
  C.push({
    id: 'm_starlight_moth', name: '별빛 나방', attr: 'M', type: 'creature', rarity: 'rare', pack: 'V88',
    lore: "별빛 나방은 빛을 따라다니며 마력을 모은다. 날아간 자리에는 늘 푸른 가루가 남는다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": ["mres:1"], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "마법 내성 1. 등장: 마나 +1."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": ["mres:1"], "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "마법 내성 1. 등장: 마나 +1. 매 내 턴 시작 시 마나 +1."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": ["mres:1"], "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 2}], "death": [{"op": "addRes", "attr": "M", "v": 1}], "text": "마법 내성 1. 등장: 마나 +2. 매 내 턴 시작 시 마나 +1. 유언: 마나 +1."}
    ]
  });
  C.push({
    id: 'm_mana_drop_sprite', name: '마나 방울', attr: 'M', type: 'creature', rarity: 'common', pack: 'V88',
    lore: "마나 방울은 작아도 제 몫을 한다. 톡 하고 터지는 순간 마력 한 방울이 샘으로 돌아간다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 1, "def": 0, "kw": [], "death": [{"op": "addRes", "attr": "M", "v": 1}], "text": "유언: 마나 +1."},
      {"cost": 2, "atk": 1, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1."},
      {"cost": 3, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "death": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 유언: 마나 +1."}
    ]
  });
  C.push({
    id: 'm_arcane_cat', name: '마법 고양이', attr: 'M', type: 'creature', rarity: 'common', pack: 'V88',
    lore: "마법 고양이는 주문 냄새를 맡는다. 누군가 주문을 읊으면 슬그머니 다가와 마력을 받아 간다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": [], "spellTrigger": {"res": 1}, "text": "내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "spellTrigger": {"res": 1}, "text": "내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "spellTrigger": {"res": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 내가 주문을 시전할 때마다 마나 +2."}
    ]
  });
  // --- 빛(L) — 성광의 세라핌 · 서약의 성기사 · 빛의 심판관 · 신전 수호기사 · 태양의 여사제 · 성광의 종지기 · 축복의 의식 · 신전 시종 · 마을 민병대 · 촛불 정령 ---
  C.push({
    id: 'l_radiant_seraph', name: '성광의 세라핌', attr: 'L', type: 'creature', rarity: 'hero', pack: 'V88',
    fieldAura: 'holy_ward',
    lore: "성광의 세라핌이 날개를 펼치면 전장에 새벽이 내려앉는다. 그 빛 아래에서 아군의 무기는 꺾이지 않는다.",
    lv: [
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": ["guard", "mres:1"], "turnRes": {"attr": "L", "v": 1}, "entry": [{"op": "healHero", "v": 3}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "수호, 마법 내성 1. 등장: 내 영웅 3 회복, 내 크리처 모두 공격력 +1. 매 내 턴 시작 시 빛 +1. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 6, "atk": 6, "hp": 11, "def": 1, "kw": ["guard", "mres:2"], "turnRes": {"attr": "L", "v": 1}, "entry": [{"op": "healHero", "v": 4}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "수호, 마법 내성 2. 등장: 내 영웅 4 회복, 내 크리처 모두 +1/+1. 매 내 턴 시작 시 빛 +1. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 7, "atk": 8, "hp": 14, "def": 2, "kw": ["guard", "mres:2"], "turnRes": {"attr": "L", "v": 2}, "entry": [{"op": "healHero", "v": 5}, {"op": "buffAllAlly", "atk": 2, "hp": 1}], "text": "수호, 마법 내성 2. 등장: 내 영웅 5 회복, 내 크리처 모두 +2/+1. 매 내 턴 시작 시 빛 +2. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'l_oath_paladin', name: '서약의 성기사', attr: 'L', type: 'creature', rarity: 'legend', pack: 'V88',
    lore: "서약을 새긴 방패는 결코 부서지지 않는다. 그가 앞에 선 동안 아군의 갑옷은 점점 단단해진다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 6, "def": 1, "kw": ["guard"], "turnDefGrow": 1, "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 1}, {"op": "healHero", "v": 2}], "text": "수호. 등장: 내 크리처 모두 +1/+1, 내 영웅 2 회복. 매 내 턴 시작 시 방어 +1."},
      {"cost": 5, "atk": 6, "hp": 9, "def": 1, "kw": ["guard", "mres:1"], "turnDefGrow": 1, "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 1}, {"op": "healHero", "v": 3}], "text": "수호, 마법 내성 1. 등장: 내 크리처 모두 +1/+1, 내 영웅 3 회복. 매 내 턴 시작 시 방어 +1."},
      {"cost": 6, "atk": 8, "hp": 12, "def": 2, "kw": ["guard", "mres:1"], "turnDefGrow": 1, "thorns": 2, "entry": [{"op": "buffAllAlly", "atk": 2, "hp": 2}, {"op": "healHero", "v": 4}], "text": "수호, 마법 내성 1. 등장: 내 크리처 모두 +2/+2, 내 영웅 4 회복. 매 내 턴 시작 시 방어 +1. 공격받을 때마다 공격한 적에게 2 피해."}
    ]
  });
  C.push({
    id: 'l_light_arbiter', name: '빛의 심판관', attr: 'L', type: 'creature', rarity: 'legend', pack: 'V88',
    lore: "심판관은 소리 없이 다가온다. 저울이 기울면 빛이 곧 형벌이 된다.",
    lv: [
      {"cost": 4, "atk": 5, "hp": 5, "def": 0, "kw": ["ambush", "pierce"], "turnRes": {"attr": "L", "v": 1}, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "매복, 관통. 등장: 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 빛 +1."},
      {"cost": 5, "atk": 7, "hp": 7, "def": 1, "kw": ["ambush", "pierce"], "turnRes": {"attr": "L", "v": 1}, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 2}], "text": "매복, 관통. 등장: 무작위 적 크리처 2명에게 2 피해. 매 내 턴 시작 시 빛 +1."},
      {"cost": 6, "atk": 9, "hp": 9, "def": 1, "kw": ["ambush", "pierce", "mres:1"], "turnRes": {"attr": "L", "v": 2}, "entry": [{"op": "dmgAllEnemy", "v": 2}], "text": "매복, 관통, 마법 내성 1. 등장: 모든 적 크리처에게 2 피해. 매 내 턴 시작 시 빛 +2."}
    ]
  });
  C.push({
    id: 'l_temple_warden', name: '신전 수호기사', attr: 'L', type: 'creature', rarity: 'epic', pack: 'V88',
    lore: "신전의 문턱을 넘으려면 수호기사의 방패를 먼저 넘어야 한다. 방패에 닿은 자는 빛의 가시에 찔린다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": ["guard"], "thorns": 1, "text": "수호. 공격받을 때마다 공격한 적에게 1 피해."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 1, "kw": ["guard"], "thorns": 1, "entry": [{"op": "healHero", "v": 2}], "text": "수호. 등장: 내 영웅 2 회복. 공격받을 때마다 공격한 적에게 1 피해."},
      {"cost": 5, "atk": 5, "hp": 10, "def": 1, "kw": ["guard", "mres:1"], "thorns": 2, "entry": [{"op": "healHero", "v": 2}], "text": "수호, 마법 내성 1. 등장: 내 영웅 2 회복. 공격받을 때마다 공격한 적에게 2 피해."}
    ]
  });
  C.push({
    id: 'l_sun_priestess', name: '태양의 여사제', attr: 'L', type: 'creature', rarity: 'epic', pack: 'V88',
    lore: "태양의 여사제가 기도하면 구름 한 점 없는 햇빛이 내려온다. 그 빛은 아군의 상처를 어루만진다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": [], "turnRes": {"attr": "L", "v": 1}, "entry": [{"op": "healHero", "v": 3}, {"op": "healAllAllyCreatures", "v": 1}], "text": "등장: 내 영웅 3 회복, 내 크리처 모두 1 회복. 매 내 턴 시작 시 빛 +1."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": [], "turnRes": {"attr": "L", "v": 1}, "entry": [{"op": "healHero", "v": 4}, {"op": "healAllAllyCreatures", "v": 1}], "text": "등장: 내 영웅 4 회복, 내 크리처 모두 1 회복. 매 내 턴 시작 시 빛 +1."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": ["mres:1"], "turnRes": {"attr": "L", "v": 1}, "turnHealAllAlly": 1, "entry": [{"op": "healHero", "v": 5}, {"op": "healAllAllyCreatures", "v": 2}], "text": "마법 내성 1. 등장: 내 영웅 5 회복, 내 크리처 모두 2 회복. 매 내 턴 시작 시 빛 +1. 매 내 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'l_bell_keeper', name: '성광의 종지기', attr: 'L', type: 'creature', rarity: 'epic', pack: 'V88',
    lore: "종이 한 번 울릴 때마다 성광이 한 겹씩 번진다. 종소리를 들은 아군은 상처가 아물고 기운을 얻는다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 4, "def": 0, "kw": ["guard"], "spellTrigger": {"res": 1}, "text": "수호. 내가 주문을 시전할 때마다 빛 +1."},
      {"cost": 3, "atk": 2, "hp": 6, "def": 0, "kw": ["guard"], "spellTrigger": {"res": 1}, "turnHealAllAlly": 1, "text": "수호. 내가 주문을 시전할 때마다 빛 +1. 매 내 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 1, "kw": ["guard"], "spellTrigger": {"res": 2}, "turnHealAllAlly": 1, "text": "수호. 내가 주문을 시전할 때마다 빛 +2. 매 내 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'l_blessing_ritual', name: '축복의 의식', attr: 'L', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '즉시', pack: 'V88',
    spellCats: ["회복", "강화"],
    lore: "촛불이 모이면 축복이 내려온다. 의식이 끝난 자리에는 상처뿐 아니라 용기까지 남는다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "healHero", "v": 3}, {"op": "healAllAllyCreatures", "v": 1}], "text": "내 영웅 3 회복. 내 크리처 모두 1 회복."},
      {"cost": 3, "target": "none", "eff": [{"op": "healHero", "v": 4}, {"op": "healAllAllyCreatures", "v": 1}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "내 영웅 4 회복. 내 크리처 모두 1 회복, 공격력 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "healHero", "v": 5}, {"op": "healAllAllyCreatures", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "내 영웅 5 회복. 내 크리처 모두 2 회복, +1/+1."}
    ]
  });
  C.push({
    id: 'l_shrine_acolyte', name: '신전 시종', attr: 'L', type: 'creature', rarity: 'rare', pack: 'V88',
    lore: "시종의 촛불은 작지만 꺼지지 않는다. 그가 지나간 자리에는 늘 빛이 한 줌 남는다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 2}], "death": [{"op": "addRes", "attr": "L", "v": 1}], "text": "등장: 내 영웅 2 회복. 유언: 빛 +1."},
      {"cost": 3, "atk": 2, "hp": 5, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 2}], "death": [{"op": "addRes", "attr": "L", "v": 1}], "text": "등장: 내 영웅 2 회복. 유언: 빛 +1."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 1, "kw": [], "entry": [{"op": "healHero", "v": 3}], "death": [{"op": "addRes", "attr": "L", "v": 2}], "text": "등장: 내 영웅 3 회복. 유언: 빛 +2."}
    ]
  });
  C.push({
    id: 'l_town_militia', name: '마을 민병대', attr: 'L', type: 'creature', rarity: 'common', pack: 'V88',
    lore: "마을을 지키는 건 영웅만이 아니다. 낫과 쇠스랑을 든 이들이 해 질 녘 마을 입구에 선다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": [], "text": "—"},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 1}], "text": "등장: 내 영웅 1 회복."},
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 2}], "text": "등장: 내 영웅 2 회복."}
    ]
  });
  C.push({
    id: 'l_candle_wisp', name: '촛불 정령', attr: 'L', type: 'creature', rarity: 'common', pack: 'V88',
    lore: "작은 촛불 정령은 스러질 때도 빛을 남긴다. 그 빛이 다음 촛불을 밝힌다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 1, "def": 0, "kw": [], "death": [{"op": "addRes", "attr": "L", "v": 1}], "text": "유언: 빛 +1."},
      {"cost": 2, "atk": 2, "hp": 1, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 1}], "death": [{"op": "addRes", "attr": "L", "v": 1}], "text": "등장: 내 영웅 1 회복. 유언: 빛 +1."},
      {"cost": 3, "atk": 2, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 1}], "death": [{"op": "addRes", "attr": "L", "v": 2}], "text": "등장: 내 영웅 1 회복. 유언: 빛 +2."}
    ]
  });
  // --- 어둠(D) — 마녀:젠 · 견습마녀:슈슈 · 무덤 누르기 · 기억제거 광선 · 불사의 토템 건설 · 고대의 저주 · 죽음의 복수 · 불운의 숫자 · 죽음의 파도 · 노화 ---
  C.push({
    id: 'd_witch_jen', name: '마녀:젠', attr: 'D', type: 'creature', rarity: 'epic', pack: 'WNB',
    lore: "젠의 온실에서 자란 독버섯은 적을 시들게 하고, 같은 온실의 약초는 아군을 되살린다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": [], "turnHealAllAlly": 1, "entry": [{"op": "poisonAllEnemy", "v": 1}], "text": "등장: 모든 적 크리처에게 독 1 부여. 매 내 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": [], "turnHealAllAlly": 1, "entry": [{"op": "poisonAllEnemy", "v": 2}], "text": "등장: 모든 적 크리처에게 독 2 부여. 매 내 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": ["mres:1"], "turnHealAllAlly": 1, "entry": [{"op": "poisonAllEnemy", "v": 2}, {"op": "addRes", "attr": "D", "v": 1}], "text": "마법 내성 1. 등장: 모든 적 크리처에게 독 2 부여, 어둠 +1. 매 내 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'd_apprentice_susu', name: '견습마녀:슈슈', attr: 'D', type: 'creature', rarity: 'epic', pack: 'WNB',
    lore: "슈슈의 주문은 아직 서툴지만, 그녀가 마법을 한 번 읊을 때마다 별이 하나씩 적진으로 날아간다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": [], "spellTrigger": {"dmgRandom": 1}, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 2 피해. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": [], "spellTrigger": {"dmgRandom": 2}, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 2 피해. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": [], "spellTrigger": {"dmgRandom": 2}, "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 3 피해. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'd_grave_press', name: '무덤 누르기', attr: 'D', type: 'spell', rarity: 'epic', spellCat: '저주', castMode: '즉시', pack: 'G3',
    spellCats: ["약화", "제거"],
    lore: "무덤을 누르면 그 아래 묻힌 것들이 다시는 일어나지 못한다. 상대의 패도 그 무게를 견디지 못한다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 1}, {"op": "discardRandomEnemy", "n": 1}], "text": "상대의 가장 많은 자원 -1. 상대 손패 1장을 무덤으로 보낸다."},
      {"cost": 5, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 1}, {"op": "discardRandomEnemy", "n": 1}, {"op": "dmgAllEnemy", "v": 1}], "text": "상대의 가장 많은 자원 -1. 상대 손패 1장을 무덤으로. 모든 적 크리처에게 1 피해."},
      {"cost": 7, "target": "none", "eff": [{"op": "drainEnemyRes", "v": 2}, {"op": "discardRandomEnemy", "n": 2}, {"op": "dmgAllEnemy", "v": 2}], "text": "상대의 가장 많은 자원 -2. 상대 손패 2장을 무덤으로. 모든 적 크리처에게 2 피해."}
    ]
  });
  C.push({
    id: 'd_memory_erase_ray', name: '기억제거 광선', attr: 'D', type: 'spell', rarity: 'rare', spellCat: '약화', castMode: '지정', pack: 'G4',
    spellCats: ["약화", "제거"],
    lore: "기억을 지우면 기술도 사라진다. 광선에 꿰뚫린 적은 무엇을 하려 했는지조차 잊는다.",
    lv: [
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "dmgChosen", "v": 3}, {"op": "drainEnemyRes", "v": 1}], "text": "지정한 적 크리처 1명을 침묵시키고 3 피해. 상대의 가장 많은 자원 -1."},
      {"cost": 6, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "dmgChosen", "v": 4}, {"op": "drainEnemyRes", "v": 1}], "text": "지정한 적 크리처 1명을 침묵시키고 4 피해. 상대의 가장 많은 자원 -1."},
      {"cost": 7, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "dmgChosen", "v": 5}, {"op": "drainEnemyRes", "v": 2}, {"op": "addRes", "attr": "D", "v": 1}], "text": "지정한 적 크리처 1명을 침묵시키고 5 피해. 상대의 가장 많은 자원 -2. 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_undying_totem', name: '불사의 토템 건설', attr: 'D', type: 'spell', rarity: 'rare', spellCat: '저주', castMode: '즉시', pack: 'G1',
    spellCats: ["부활", "자원"],
    lore: "토템이 서면 무덤은 더 이상 끝이 아니다. 한 번 묻힌 자도 다시 일어난다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "summonToken", "token": "tok_skeleton", "count": 1}, {"op": "reviveFromCemetery", "n": 1}], "text": "빈 칸에 해골(1/1) 1명 소환. 내 묘지에서 무작위 크리처 1명을 부활시킨다."},
      {"cost": 4, "target": "none", "eff": [{"op": "summonToken", "token": "tok_skeleton", "count": 1}, {"op": "reviveFromCemetery", "n": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "빈 칸에 해골(1/1) 1명 소환. 내 묘지에서 무작위 크리처 1명 부활. 어둠 +1."},
      {"cost": 5, "target": "none", "eff": [{"op": "summonToken", "token": "tok_skeleton2", "count": 1}, {"op": "reviveFromCemetery", "n": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "빈 칸에 해골(2/2) 1명 소환. 내 묘지에서 무작위 크리처 1명 부활. 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_ancient_curse', name: '고대의 저주', attr: 'D', type: 'spell', rarity: 'rare', spellCat: '저주', castMode: '즉시', pack: 'G1',
    spellCats: ["광역", "약화"],
    lore: "잊힌 언어로 적힌 저주는 사라지지 않는다. 돌판이 빛나는 순간 적의 진영이 검게 물든다.",
    lv: [
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}, {"op": "poisonAllEnemy", "v": 2}], "text": "모든 적 크리처에게 4 피해. 모든 적 크리처에게 독 2 부여."},
      {"cost": 7, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 5}, {"op": "poisonAllEnemy", "v": 3}], "text": "모든 적 크리처에게 5 피해. 모든 적 크리처에게 독 3 부여."},
      {"cost": 8, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 6}, {"op": "poisonAllEnemy", "v": 4}], "text": "모든 적 크리처에게 6 피해. 모든 적 크리처에게 독 4 부여."}
    ]
  });
  C.push({
    id: 'd_death_revenge', name: '죽음의 복수', attr: 'D', type: 'spell', rarity: 'rare', spellCat: '저주', castMode: '지정', pack: 'G3',
    spellCats: ["제거", "약화"],
    lore: "쓰러지는 자의 마지막 한숨이 적의 가장 강한 자를 함께 끌고 간다.",
    lv: [
      {"cost": 6, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "destroyStrongestEnemy"}], "text": "지정한 아군 크리처 1명을 희생하여 가장 강한 적 크리처 1명을 파괴한다."},
      {"cost": 8, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "destroyStrongestEnemy"}, {"op": "dmgAllEnemy", "v": 2}], "text": "지정한 아군 크리처 1명을 희생하여 가장 강한 적 크리처 1명을 파괴하고, 모든 적 크리처에게 2 피해."},
      {"cost": 9, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "destroyStrongestEnemy"}, {"op": "dmgAllEnemy", "v": 3}, {"op": "addRes", "attr": "D", "v": 1}], "text": "지정한 아군 크리처 1명을 희생하여 가장 강한 적 크리처 1명을 파괴하고, 모든 적 크리처에게 3 피해. 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_unlucky_number', name: '불운의 숫자', attr: 'D', type: 'spell', rarity: 'rare', spellCat: '저주', castMode: '즉시', pack: 'G3',
    spellCats: ["제거"],
    lore: "4는 이 세계에서 불운의 숫자다. 그 숫자가 겹치는 순간 재수 없는 일이 벌어진다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "destroyWeakRandomEnemy", "maxAtk": 4}], "text": "공격력 4 이하인 무작위 적 크리처 1명을 파괴한다."},
      {"cost": 3, "target": "none", "eff": [{"op": "destroyWeakRandomEnemy", "maxAtk": 4}, {"op": "addRes", "attr": "D", "v": 1}], "text": "공격력 4 이하인 무작위 적 크리처 1명을 파괴한다. 어둠 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "destroyWeakRandomEnemy", "maxAtk": 5}, {"op": "addRes", "attr": "D", "v": 1}], "text": "공격력 5 이하인 무작위 적 크리처 1명을 파괴한다. 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_death_wave', name: '죽음의 파도', attr: 'D', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '지정', pack: 'G4',
    spellCats: ["공격", "광역"],
    lore: "죽음의 파도는 한 번 밀려오면 멈추지 않는다. 파도에 휩쓸린 자리에는 어둠만 남는다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "dmgAllEnemy", "v": 1}], "text": "지정한 적 크리처 1명에게 4 피해. 모든 적 크리처에게 1 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5}, {"op": "dmgAllEnemy", "v": 2}], "text": "지정한 적 크리처 1명에게 5 피해. 모든 적 크리처에게 2 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 6}, {"op": "dmgAllEnemy", "v": 2}, {"op": "addRes", "attr": "D", "v": 1}], "text": "지정한 적 크리처 1명에게 6 피해. 모든 적 크리처에게 2 피해. 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_aging', name: '노화', attr: 'D', type: 'spell', rarity: 'common', spellCat: '저주', castMode: '즉시', pack: 'G2',
    spellCats: ["약화", "광역"],
    lore: "시간은 누구에게나 공평하게 흐른다. 하지만 노화의 모래는 적에게만 유독 빠르게 쏟아진다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 1}, {"op": "poisonAllEnemy", "v": 1}], "text": "모든 적 크리처에게 1 피해, 독 1 부여."},
      {"cost": 3, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 1}, {"op": "poisonAllEnemy", "v": 2}], "text": "모든 적 크리처에게 1 피해, 독 2 부여."},
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "poisonAllEnemy", "v": 2}], "text": "모든 적 크리처에게 2 피해, 독 2 부여."}
    ]
  });
  // --- 자연(N) — 필리아의 대정령 · 천둥갈기 그리핀 · 고목 사제 · 필리아 야수왕 · 그림자 표범 · 엘프 명사수 · 가시덩굴 괴물 · 숲의 재생 의식 · 약초 사슴 · 도토리 다람쥐 ---
  C.push({
    id: 'n_filia_great_spirit', name: '필리아의 대정령', attr: 'N', type: 'creature', rarity: 'hero', pack: 'V88',
    fieldAura: 'holy_ward',
    lore: "필리아의 숲이 부르면 대정령이 깨어난다. 그의 발자국마다 초록빛이 번지고 숲 전체가 아군의 편이 된다.",
    lv: [
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": ["mres:1"], "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "addRes", "attr": "N", "v": 2}, {"op": "healAllAllyCreatures", "v": 1}], "text": "마법 내성 1. 등장: 자연 +2, 내 크리처 모두 1 회복. 매 내 턴 시작 시 자연 +1. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 6, "atk": 6, "hp": 11, "def": 1, "kw": ["mres:1"], "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "addRes", "attr": "N", "v": 2}, {"op": "healAllAllyCreatures", "v": 1}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "마법 내성 1. 등장: 자연 +2, 내 크리처 모두 1 회복, 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 자연 +1. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 7, "atk": 8, "hp": 14, "def": 2, "kw": ["mres:2"], "turnRes": {"attr": "N", "v": 2}, "entry": [{"op": "addRes", "attr": "N", "v": 3}, {"op": "healAllAllyCreatures", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 2}], "text": "마법 내성 2. 등장: 자연 +3, 내 크리처 모두 2 회복, 무작위 적 크리처 2명에게 2 피해. 매 내 턴 시작 시 자연 +2. 3턴간 ✨ 성광의 결계 — 매 턴 시작 시 내 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'n_thunder_griffin', name: '천둥갈기 그리핀', attr: 'N', type: 'creature', rarity: 'hero', pack: 'V88',
    lore: "천둥갈기 그리핀은 날개를 두 번 펄럭인다. 한 번에 번개가 떨어지고, 다시 한 번에 번개가 한 번 더 떨어진다.",
    lv: [
      {"cost": 5, "atk": 3, "hp": 7, "def": 0, "kw": ["ambush"], "doubleStrike": true, "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "addRes", "attr": "N", "v": 1}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "매복, 2회 공격. 등장: 자연 +1, 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 자연 +1."},
      {"cost": 6, "atk": 4, "hp": 9, "def": 1, "kw": ["ambush"], "doubleStrike": true, "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "addRes", "attr": "N", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "매복, 2회 공격. 등장: 자연 +2, 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 자연 +1."},
      {"cost": 7, "atk": 5, "hp": 12, "def": 1, "kw": ["ambush", "pierce"], "doubleStrike": true, "turnRes": {"attr": "N", "v": 2}, "entry": [{"op": "addRes", "attr": "N", "v": 2}, {"op": "dmgRandomEnemy", "v": 3, "n": 2}], "text": "매복, 관통, 2회 공격. 등장: 자연 +2, 무작위 적 크리처 2명에게 3 피해. 매 내 턴 시작 시 자연 +2."}
    ]
  });
  C.push({
    id: 'n_elder_treant_priest', name: '고목 사제', attr: 'N', type: 'creature', rarity: 'legend', pack: 'V88',
    lore: "고목 사제의 기도는 바람을 타고 숲 전체에 닿는다. 그가 가지를 들어 올리면 숲의 상처가 아문다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 7, "def": 1, "kw": ["guard"], "turnHealAllAlly": 1, "entry": [{"op": "addRes", "attr": "N", "v": 1}, {"op": "healAllAllyCreatures", "v": 1}], "text": "수호. 등장: 자연 +1, 내 크리처 모두 1 회복. 매 내 턴 시작 시 내 크리처 모두 1 회복."},
      {"cost": 5, "atk": 4, "hp": 10, "def": 1, "kw": ["guard"], "turnHealAllAlly": 1, "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "addRes", "attr": "N", "v": 1}, {"op": "healAllAllyCreatures", "v": 1}], "text": "수호. 등장: 자연 +1, 내 크리처 모두 1 회복. 매 내 턴 시작 시 내 크리처 모두 1 회복, 자연 +1."},
      {"cost": 6, "atk": 6, "hp": 13, "def": 1, "kw": ["guard", "mres:1"], "turnHealAllAlly": 1, "turnRes": {"attr": "N", "v": 1}, "thorns": 1, "entry": [{"op": "addRes", "attr": "N", "v": 2}, {"op": "healAllAllyCreatures", "v": 2}], "text": "수호, 마법 내성 1. 등장: 자연 +2, 내 크리처 모두 2 회복. 매 내 턴 시작 시 내 크리처 모두 1 회복, 자연 +1. 공격받을 때마다 공격한 적에게 1 피해."}
    ]
  });
  C.push({
    id: 'n_filia_beast_lord', name: '필리아 야수왕', attr: 'N', type: 'creature', rarity: 'legend', pack: 'V88',
    lore: "필리아의 야수들이 야수왕의 포효에 화답한다. 그가 달리는 길에는 언제나 야수 무리가 뒤따른다.",
    lv: [
      {"cost": 4, "atk": 5, "hp": 5, "def": 0, "kw": ["rush"], "attackBuff": {"atk": 1}, "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 0}, {"op": "addRes", "attr": "N", "v": 1}], "text": "속공. 등장: 내 크리처 모두 공격력 +1, 자연 +1. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 5, "atk": 6, "hp": 7, "def": 1, "kw": ["rush"], "attackBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "buffAllAlly", "atk": 1, "hp": 1}, {"op": "addRes", "attr": "N", "v": 1}], "text": "속공. 등장: 내 크리처 모두 +1/+1, 자연 +1. 공격할 때마다 다른 아군 크리처 +1/+1."},
      {"cost": 6, "atk": 8, "hp": 9, "def": 1, "kw": ["rush", "pierce"], "attackBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "buffAllAlly", "atk": 2, "hp": 1}, {"op": "addRes", "attr": "N", "v": 2}], "text": "속공, 관통. 등장: 내 크리처 모두 +2/+1, 자연 +2. 공격할 때마다 다른 아군 크리처 +1/+1."}
    ]
  });
  C.push({
    id: 'n_stalker_panther', name: '그림자 표범', attr: 'N', type: 'creature', rarity: 'epic', pack: 'V88',
    lore: "그림자 표범은 소리 없이 다가온다. 발톱에 긁힌 상처에서는 초록빛 독기가 번진다.",
    lv: [
      {"cost": 3, "atk": 4, "hp": 3, "def": 0, "kw": ["ambush"], "poisonStrike": 1, "text": "매복. 공격할 때마다 적에게 독 1 부여."},
      {"cost": 4, "atk": 5, "hp": 5, "def": 1, "kw": ["ambush"], "poisonStrike": 1, "text": "매복. 공격할 때마다 적에게 독 1 부여."},
      {"cost": 5, "atk": 7, "hp": 6, "def": 1, "kw": ["ambush"], "poisonStrike": 2, "text": "매복. 공격할 때마다 적에게 독 2 부여."}
    ]
  });
  C.push({
    id: 'n_elf_marksman', name: '엘프 명사수', attr: 'N', type: 'creature', rarity: 'epic', pack: 'V88',
    lore: "엘프 명사수의 화살은 바람을 타고 빗나가지 않는다. 그가 활시위를 놓을 때마다 숲이 잠시 조용해진다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "등장: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 0, "kw": [], "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 2}], "text": "등장: 무작위 적 크리처 2명에게 2 피해."},
      {"cost": 5, "atk": 5, "hp": 8, "def": 1, "kw": ["pierce"], "entry": [{"op": "dmgRandomEnemy", "v": 3, "n": 2}], "text": "관통. 등장: 무작위 적 크리처 2명에게 3 피해."}
    ]
  });
  C.push({
    id: 'n_briar_horror', name: '가시덩굴 괴물', attr: 'N', type: 'creature', rarity: 'epic', pack: 'V88',
    lore: "가시덩굴 괴물을 공격한 자는 스스로 가시에 찔린다. 그 가시에는 초록빛 독이 배어 있다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 6, "def": 0, "kw": ["guard"], "thorns": 1, "poisonThorns": 1, "text": "수호. 공격받을 때마다 공격한 적에게 1 피해, 공격한 적에게 독 1 부여."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 1, "kw": ["guard"], "thorns": 1, "poisonThorns": 2, "text": "수호. 공격받을 때마다 공격한 적에게 1 피해, 공격한 적에게 독 2 부여."},
      {"cost": 5, "atk": 4, "hp": 10, "def": 1, "kw": ["guard"], "thorns": 2, "poisonThorns": 2, "text": "수호. 공격받을 때마다 공격한 적에게 2 피해, 공격한 적에게 독 2 부여."}
    ]
  });
  C.push({
    id: 'n_grove_revival', name: '숲의 재생 의식', attr: 'N', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '즉시', pack: 'V88',
    spellCats: ["회복", "강화"],
    lore: "숲의 의식은 상처를 아물게 할 뿐만 아니라 잃어버린 기운까지 되돌려 준다. 의식이 끝나면 숲은 다시 푸르러진다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 2}, {"op": "addRes", "attr": "N", "v": 1}], "text": "내 크리처 모두 2 회복. 자연 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 3}, {"op": "addRes", "attr": "N", "v": 1}, {"op": "nextTurnRes", "attr": "N", "v": 1}], "text": "내 크리처 모두 3 회복. 자연 +1. 다음 턴 시작 시 자연 +1."},
      {"cost": 5, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 3}, {"op": "buffAllAlly", "atk": 1, "hp": 1}, {"op": "addRes", "attr": "N", "v": 2}], "text": "내 크리처 모두 3 회복, +1/+1. 자연 +2."}
    ]
  });
  C.push({
    id: 'n_herb_deer', name: '약초 사슴', attr: 'N', type: 'creature', rarity: 'rare', pack: 'V88',
    lore: "약초 사슴의 뿔에는 늘 싱싱한 약초가 자란다. 그 곁에 서 있으면 상처가 천천히 아문다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 4, "def": 0, "kw": [], "turnHeal": 1, "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "등장: 자연 +1. 매 내 턴 시작 시 1 회복."},
      {"cost": 3, "atk": 2, "hp": 6, "def": 0, "kw": [], "turnHeal": 1, "entry": [{"op": "addRes", "attr": "N", "v": 1}], "death": [{"op": "addRes", "attr": "N", "v": 1}], "text": "등장: 자연 +1. 매 내 턴 시작 시 1 회복. 유언: 자연 +1."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 1, "kw": [], "turnHeal": 2, "entry": [{"op": "addRes", "attr": "N", "v": 2}], "death": [{"op": "addRes", "attr": "N", "v": 1}], "text": "등장: 자연 +2. 매 내 턴 시작 시 2 회복. 유언: 자연 +1."}
    ]
  });
  C.push({
    id: 'n_acorn_squirrel', name: '도토리 다람쥐', attr: 'N', type: 'creature', rarity: 'common', pack: 'V88',
    lore: "도토리 하나 주우러 간 다람쥐가 숲의 기운을 한 줌 물어 온다. 넘어져도 도토리는 꼭 챙긴다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 1, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "등장: 자연 +1."},
      {"cost": 2, "atk": 2, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "등장: 자연 +1."},
      {"cost": 3, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "N", "v": 1}], "death": [{"op": "addRes", "attr": "N", "v": 1}], "text": "등장: 자연 +1. 유언: 자연 +1."}
    ]
  });
  /* ============ 🏆 v93 내 덱 도전 4종 모드 전용 신화 카드 4장 (874 → 878장 · 2D 마비노기 애니풍) ============
     endgameOnly: 'tower' | 'expedition' | 'raid' | 'challenge' + hiddenUntilOwned: true
     → 팩 뽑기 · 카드 조합소 · 렌탈 랜덤덱 · 아레나·드래프트 · 거래소 · 일일 미션 · AI 덱 풀 등 모든 확률 경로 등장 0%
     → 오직 해당 「내 덱 도전」 모드 보상으로만 획득 (미보유 일반 유저 도감에는 ??? 실루엣 마스킹 · 보유/관리자 시 공개)
     → 이미 보유 중이면 💎 +100 대체 지급 (orig-endgame.js egGrantRewardCard 공통)
     → 기존 engine.js op/keyword만 사용 (guard · reborn:1 · ambush · pierce · buffAllAlly · addRes · dmgEnemyHero · dmgAllEnemy · destroyRandomEnemy · poisonAllEnemy · drainEnemyRes · turnRes) */
  /* 1) 🗼 무한의 탑 전용 — 천공의 탑주: 아스테리온 (빛 · 크리처 · 신화 · 15층 클리어 마일스톤) */
  C.push({
    id: 'eg_tower_sovereign', name: '천공의 탑주: 아스테리온', attr: 'L', type: 'creature', rarity: 'hero',
    endgameOnly: 'tower', hiddenUntilOwned: true, pack: 'V93',
    lore: '무한의 탑 15층 위, 구름과 성좌를 지나 하늘 끝에 홀로 선 빛의 탑주. 창을 들면 별이 길을 열고, 방패를 들면 아군 모두의 생명이 차오른다 — 끝없이 오르는 자에게만 허락된 천공의 수호자.',
    lv: [
      { cost: 3, atk: 8, hp: 20, kw: ['guard', 'reborn:1'], entry: [{ op: 'buffAllAlly', atk: 0, hp: 3, def: 0 }], turnRes: { attr: 'L', v: 1 }, text: '수호, 부활 1. 등장: 내 크리처 전체 최대·현재 체력 +3. 매 내 턴 시작 시 빛 +1.' },
      { cost: 3, atk: 10, hp: 26, kw: ['guard', 'reborn:1'], entry: [{ op: 'buffAllAlly', atk: 0, hp: 4, def: 0 }], turnRes: { attr: 'L', v: 1 }, text: '수호, 부활 1. 등장: 내 크리처 전체 최대·현재 체력 +4. 매 내 턴 시작 시 빛 +1.' },
      { cost: 4, atk: 13, hp: 32, kw: ['guard', 'reborn:1'], entry: [{ op: 'buffAllAlly', atk: 0, hp: 5, def: 0 }], turnRes: { attr: 'L', v: 1 }, text: '수호, 부활 1. 등장: 내 크리처 전체 최대·현재 체력 +5. 매 내 턴 시작 시 빛 +1.' }
    ]
  });
  /* 2) ⚔️ 에린 로그라이크 원정 전용 — 에린의 개척자: 셀레스트 (자연 · 크리처 · 신화 · 10연전 완주 보상) */
  C.push({
    id: 'eg_expedition_pioneer', name: '에린의 개척자: 셀레스트', attr: 'N', type: 'creature', rarity: 'hero',
    endgameOnly: 'expedition', hiddenUntilOwned: true, pack: 'V93',
    lore: '누구도 가보지 못한 숲의 끝을 먼저 밟는 개척자. 바람을 읽는 발걸음은 적의 빈틈을 먼저 가르고, 등에 멘 초록 등불은 지나간 길마다 자연의 기운을 불러모은다.',
    lv: [
      { cost: 3, atk: 9, hp: 18, kw: ['ambush', 'pierce'], entry: [{ op: 'addRes', attr: 'N', v: 2 }], text: '매복, 관통. 등장: 자연 +2.' },
      { cost: 3, atk: 12, hp: 23, kw: ['ambush', 'pierce'], entry: [{ op: 'addRes', attr: 'N', v: 2 }], text: '매복, 관통. 등장: 자연 +2.' },
      { cost: 4, atk: 15, hp: 28, kw: ['ambush', 'pierce'], entry: [{ op: 'addRes', attr: 'N', v: 2 }], text: '매복, 관통. 등장: 자연 +2.' }
    ]
  });
  /* 3) 👹 주간 거대 보스 전용 — 고룡 토벌자: 이그니스 (골드 · 크리처 · 신화 · 400딜 격파 보상) */
  C.push({
    id: 'eg_raid_slayer', name: '고룡 토벌자: 이그니스', attr: 'G', type: 'creature', rarity: 'hero',
    endgameOnly: 'raid', hiddenUntilOwned: true, pack: 'V93',
    lore: '거대 보스의 비늘로 벼린 황금 대검을 든 용 사냥꾼. 소환되는 순간 불길이 적 진영을 쓸어버리고, 쓰러져도 다시 일어나 거대한 상대의 숨통을 끝까지 노린다.',
    lv: [
      { cost: 3, atk: 11, hp: 19, kw: ['pierce', 'reborn:1'], entry: [{ op: 'dmgEnemyHero', v: 3 }, { op: 'dmgAllEnemy', v: 2 }], text: '관통, 부활 1. 등장: 상대 영웅에게 3 피해, 모든 적 크리처에게 2 피해.' },
      { cost: 4, atk: 14, hp: 25, kw: ['pierce', 'reborn:1'], entry: [{ op: 'dmgEnemyHero', v: 5 }, { op: 'dmgAllEnemy', v: 3 }], text: '관통, 부활 1. 등장: 상대 영웅에게 5 피해, 모든 적 크리처에게 3 피해.' },
      { cost: 4, atk: 17, hp: 31, kw: ['pierce', 'reborn:1'], entry: [{ op: 'dmgEnemyHero', v: 7 }, { op: 'dmgAllEnemy', v: 4 }], text: '관통, 부활 1. 등장: 상대 영웅에게 7 피해, 모든 적 크리처에게 4 피해.' }
    ]
  });
  /* 4) 🏆 주간 제약 챌린지 전용 — 제약의 파훼자: 발타르 (어둠 · 크리처 · 신화 · 3/3 상급 완주 보상) */
  C.push({
    id: 'eg_challenge_breaker', name: '제약의 파훼자: 발타르', attr: 'D', type: 'creature', rarity: 'hero',
    endgameOnly: 'challenge', hiddenUntilOwned: true, pack: 'V93',
    lore: '어떤 제약도 그를 가둘 수 없다. 보랏빛 칼날이 금의 사슬과 봉인의 룬을 베어내면, 규칙의 빈틈에서 그림자가 솟아 적의 진형을 무너뜨린다.',
    lv: [
      { cost: 3, atk: 10, hp: 18, kw: ['pierce', 'reborn:1'], entry: [{ op: 'destroyRandomEnemy' }, { op: 'poisonAllEnemy', v: 1 }], text: '관통, 부활 1. 등장: 무작위 적 크리처 1명 파괴, 모든 적 크리처에게 독 1.' },
      { cost: 3, atk: 13, hp: 23, kw: ['pierce', 'reborn:1'], entry: [{ op: 'destroyRandomEnemy' }, { op: 'poisonAllEnemy', v: 2 }, { op: 'drainEnemyRes', v: 1 }], text: '관통, 부활 1. 등장: 무작위 적 크리처 1명 파괴, 모든 적 크리처에게 독 2, 상대 자원 -1.' },
      { cost: 4, atk: 16, hp: 29, kw: ['pierce', 'reborn:1'], entry: [{ op: 'destroyRandomEnemy' }, { op: 'poisonAllEnemy', v: 2 }, { op: 'drainEnemyRes', v: 1 }, { op: 'dmgAllEnemy', v: 2 }], text: '관통, 부활 1. 등장: 무작위 적 크리처 1명 파괴, 모든 적 크리처에게 독 2와 2 피해, 상대 자원 -1.' }
    ]
  });
  // ============ 🃏 v103 일일 50장 추가 (878 → 928장 · 2D 마비노기 애니풍) ============
  // 구성: 미사용 원작 위키 카드 7장(전부 어둠 D) + 오리지널 43장(G10·M10·L10·D3·N10) — 속성별 10장 (G10·M10·L10·D10·N10)
  // 희귀도: 신화 5 · 전설 7 · 영웅급 13 · 희귀 13 · 일반 12 · 크리처 31 + 주문 19 · 전체 데이터는 work/v103_art/v103_cards_50.json
  // 신규 엔진 훅·토큰 없음 — 기존 op 26종 + 기존 패시브 훅(attackBuff·mres·onEnemyDeath·regen·spellReflect·spellTrigger·thorns·turnAtkGrow·turnDefGrow·turnHeal·turnHealAllAlly·turnHealHero·turnHpGrow·turnRandomEnemy·turnRes) + 기존 토큰(tok_bear·tok_elf·tok_elf_archer·tok_gear·tok_gear2·tok_gear3·tok_goblin·tok_guard2·tok_skeleton·tok_skeleton2·tok_undead1·tok_undead2·tok_undead3·tok_wolf2·tok_wolf3·tok_wolf4·tok_youngtrent)만 사용
  // v103 원작 잔여 7장(전부 어둠 주문) 소진 — 다음 v104은 전부 오리지널
  // --- 골드(G) — 황금 재무관 · 황금 상회장: 로웬 · 용병 궁수 대장 · 보물 감정사 · 황금 세례 · 고블린 세금 징수관 · 상단 지원 요청 · 황금 계약 갱신 · 고블린 동전 던지기꾼 · 초보 상인 ---
  C.push({
    id: 'g_golden_treasurer', name: '황금 재무관', attr: 'G', type: 'creature', rarity: 'hero', pack: 'V103',
    lore: "황금 재무관의 장부에는 늘 다음 전투의 몫까지 적혀 있다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": [], "turnRes": {"attr": "G", "v": 1}, "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "등장: 골드 +2, 내 크리처 모두 공격력 +1. 매 내 턴 시작 시 골드 +1. 내가 주문을 시전할 때마다 골드 +1."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": [], "turnRes": {"attr": "G", "v": 1}, "spellTrigger": {"res": 2}, "attackBuff": {"atk": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "등장: 골드 +2, 내 크리처 모두 +1/+1. 매 내 턴 시작 시 골드 +1. 내가 주문을 시전할 때마다 골드 +2. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 6, "atk": 6, "hp": 10, "def": 2, "kw": ["guard"], "turnRes": {"attr": "G", "v": 2}, "spellTrigger": {"res": 2}, "attackBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 3}, {"op": "buffAllAlly", "atk": 2, "hp": 1}], "death": [{"op": "addRes", "attr": "G", "v": 2}], "text": "수호. 등장: 골드 +3, 내 크리처 모두 +2/+1. 매 내 턴 시작 시 골드 +2. 내가 주문을 시전할 때마다 골드 +2. 공격할 때마다 다른 아군 크리처 +1/+1. 유언: 골드 +2."}
    ]
  });
  C.push({
    id: 'g_golden_guildmaster', name: '황금 상회장: 로웬', attr: 'G', type: 'creature', rarity: 'legend', pack: 'V103',
    lore: "로웬의 상회가 들어서는 곳이면 어느 마을이든 황금빛으로 물든다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 5, "def": 0, "kw": ["guard"], "entry": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "summonToken", "token": "tok_goblin", "count": 1}], "text": "수호. 등장: 골드 +2, 빈 칸에 고블린(1/1) 1명 소환."},
      {"cost": 5, "atk": 5, "hp": 7, "def": 1, "kw": ["guard"], "turnRes": {"attr": "G", "v": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "summonToken", "token": "tok_goblin", "count": 2}], "text": "수호. 등장: 골드 +2, 빈 칸에 고블린(1/1) 2명 소환. 매 내 턴 시작 시 골드 +1."},
      {"cost": 6, "atk": 7, "hp": 9, "def": 1, "kw": ["guard"], "turnRes": {"attr": "G", "v": 1}, "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 3}, {"op": "summonToken", "token": "tok_guard2", "count": 1}], "text": "수호. 등장: 골드 +3, 빈 칸에 경비병(2/2, 수호) 1명 소환. 매 내 턴 시작 시 골드 +1. 내가 주문을 시전할 때마다 골드 +1."}
    ]
  });
  C.push({
    id: 'g_mercenary_archer_captain', name: '용병 궁수 대장', attr: 'G', type: 'creature', rarity: 'epic', pack: 'V103',
    lore: "첫 화살이 날아간 뒤에야 용병들은 대장이 앞장섰다는 걸 안다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": ["rush"], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "속공. 등장: 골드 +1."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 0, "kw": ["rush"], "entry": [{"op": "addRes", "attr": "G", "v": 1}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "속공. 등장: 골드 +1, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 5, "atk": 6, "hp": 8, "def": 1, "kw": ["rush", "pierce"], "entry": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "속공, 관통. 등장: 골드 +2, 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'g_treasure_appraiser', name: '보물 감정사', attr: 'G', type: 'creature', rarity: 'epic', pack: 'V103',
    lore: "진품이든 모조품이든 이 감정사의 손을 거치면 금화가 된다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "death": [{"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 골드 +1. 유언: 골드 +1."},
      {"cost": 3, "atk": 3, "hp": 5, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 2}], "death": [{"op": "addRes", "attr": "G", "v": 2}], "text": "등장: 골드 +2. 유언: 골드 +2."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 1, "kw": [], "turnRes": {"attr": "G", "v": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 2}], "death": [{"op": "addRes", "attr": "G", "v": 2}], "text": "등장: 골드 +2. 매 내 턴 시작 시 골드 +1. 유언: 골드 +2."}
    ]
  });
  C.push({
    id: 'g_golden_baptism', name: '황금 세례', attr: 'G', type: 'spell', rarity: 'epic', spellCat: '강화', castMode: '즉시', pack: 'V103',
    spellCats: ["자원", "강화"],
    lore: "황금비를 맞은 자는 기세가 오르고, 그 기세는 곧 금화가 된다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "골드 +2. 내 크리처 모두 공격력 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "골드 +2. 내 크리처 모두 +1/+1."},
      {"cost": 5, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 3}, {"op": "buffAllAlly", "atk": 2, "hp": 1}], "text": "골드 +3. 내 크리처 모두 +2/+1."}
    ]
  });
  C.push({
    id: 'g_goblin_tax_collector', name: '고블린 세금 징수관', attr: 'G', type: 'creature', rarity: 'rare', pack: 'V103',
    lore: "고블린이 세금을 걷으면 상대의 지갑도 덩달아 가벼워진다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 골드 +1."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "death": [{"op": "drainEnemyRes", "v": 1}], "text": "등장: 골드 +1. 유언: 상대 자원 -1."},
      {"cost": 3, "atk": 3, "hp": 5, "def": 1, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 2}], "death": [{"op": "drainEnemyRes", "v": 1}], "text": "등장: 골드 +2. 유언: 상대 자원 -1."}
    ]
  });
  C.push({
    id: 'g_caravan_support', name: '상단 지원 요청', attr: 'G', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '즉시', pack: 'V103',
    spellCats: ["자원"],
    lore: "깃발 하나만 올리면 상단의 지원이 곧바로 도착한다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 1}, {"op": "recallRandom", "n": 1}], "text": "골드 +1. 내 묘지에서 무작위 카드 1장을 손패로."},
      {"cost": 3, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "recallRandom", "n": 1}], "text": "골드 +2. 내 묘지에서 무작위 카드 1장을 손패로."},
      {"cost": 4, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "recallRandom", "n": 2}], "text": "골드 +2. 내 묘지에서 무작위 카드 2장을 손패로."}
    ]
  });
  C.push({
    id: 'g_gold_contract_renewal', name: '황금 계약 갱신', attr: 'G', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '즉시', pack: 'V103',
    spellCats: ["회복", "자원"],
    lore: "서명을 새로 하면 계약금도, 용병들의 기세도 되살아난다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 1}, {"op": "healAllAllyCreatures", "v": 2}], "text": "골드 +1. 내 크리처 모두 체력 2 회복."},
      {"cost": 3, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "healAllAllyCreatures", "v": 3}], "text": "골드 +2. 내 크리처 모두 체력 3 회복."},
      {"cost": 4, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "healAllAllyCreatures", "v": 4}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "골드 +2. 내 크리처 모두 체력 4 회복, 공격력 +1."}
    ]
  });
  C.push({
    id: 'g_goblin_coin_tosser', name: '고블린 동전 던지기꾼', attr: 'G', type: 'creature', rarity: 'common', pack: 'V103',
    lore: "동전을 던지고 맞으면 운이 좋은 날이다. 그렇게 믿는다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 1, "def": 0, "kw": [], "death": [{"op": "addRes", "attr": "G", "v": 1}], "text": "유언: 골드 +1."},
      {"cost": 2, "atk": 2, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "death": [{"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 골드 +1. 유언: 골드 +1."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "death": [{"op": "addRes", "attr": "G", "v": 2}], "text": "등장: 골드 +1. 유언: 골드 +2."}
    ]
  });
  C.push({
    id: 'g_novice_merchant', name: '초보 상인', attr: 'G', type: 'creature', rarity: 'common', pack: 'V103',
    lore: "장사가 처음이라 방패보다 상자를 먼저 든다. 그래도 돈은 번다.",
    lv: [
      {"cost": 1, "atk": 0, "hp": 3, "def": 1, "kw": ["guard"], "text": "수호."},
      {"cost": 2, "atk": 1, "hp": 4, "def": 1, "kw": ["guard"], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "수호. 등장: 골드 +1."},
      {"cost": 2, "atk": 2, "hp": 5, "def": 1, "kw": ["guard"], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "수호. 등장: 골드 +1."}
    ]
  });
  // --- 마나(M) — 별을 누비는 마도왕 · 수정 성채의 수호자 · 별빛 도서관 사서 · 룬 골렘 조종사 · 마력 폭발 · 수정 공명 · 룬 각인 · 견습 마법사 · 마력 잔불 · 마력 구슬 ---
  C.push({
    id: 'm_starway_archmage', name: '별을 누비는 마도왕', attr: 'M', type: 'creature', rarity: 'hero', pack: 'V103',
    lore: "그가 지팡이를 들면 밤하늘의 별이 전장으로 내려온다.",
    lv: [
      {"cost": 5, "atk": 4, "hp": 6, "def": 1, "kw": [], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"res": 1, "dmgRandom": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "등장: 마나 +1, 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 6, "atk": 5, "hp": 8, "def": 1, "kw": [], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"res": 1, "dmgRandom": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "dmgRandomEnemy", "v": 3, "n": 1}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "등장: 마나 +2, 무작위 적 크리처 1명에게 3 피해, 내 크리처 모두 공격력 +1. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 7, "atk": 7, "hp": 10, "def": 2, "kw": ["guard"], "turnRes": {"attr": "M", "v": 2}, "spellTrigger": {"res": 2, "dmgRandom": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "dmgRandomEnemy", "v": 4, "n": 2}], "text": "수호. 등장: 마나 +2, 무작위 적 크리처 2명에게 4 피해. 매 내 턴 시작 시 마나 +2. 내가 주문을 시전할 때마다 마나 +2, 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_crystal_citadel_guardian', name: '수정 성채의 수호자', attr: 'M', type: 'creature', rarity: 'legend', pack: 'V103',
    lore: "수정 성채의 벽은 곧 그 자신이다. 부딪히는 자가 먼저 부서진다.",
    lv: [
      {"cost": 4, "atk": 2, "hp": 8, "def": 2, "kw": ["guard"], "thorns": 1, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "수호. 등장: 마나 +1. 가시: 공격받을 때 공격자에게 1 피해."},
      {"cost": 5, "atk": 3, "hp": 11, "def": 2, "kw": ["guard", "mres:1"], "thorns": 2, "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "수호, 마법 내성 1. 등장: 마나 +1. 매 내 턴 시작 시 마나 +1. 가시: 공격받을 때 공격자에게 2 피해."},
      {"cost": 6, "atk": 5, "hp": 14, "def": 3, "kw": ["guard", "mres:2"], "thorns": 2, "turnRes": {"attr": "M", "v": 1}, "turnDefGrow": 1, "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "수호, 마법 내성 2. 등장: 마나 +2. 매 내 턴 시작 시 마나 +1, 방어력 +1. 가시: 공격받을 때 공격자에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_starlight_librarian', name: '별빛 도서관 사서', attr: 'M', type: 'creature', rarity: 'epic', pack: 'V103',
    lore: "이 서고의 책을 넘길 때마다 어딘가에서 별 하나가 깨어난다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": [], "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": [], "spellTrigger": {"res": 1, "dmgRandom": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": ["mres:1"], "spellTrigger": {"res": 2, "dmgRandom": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "마법 내성 1. 등장: 마나 +2. 내가 주문을 시전할 때마다 마나 +2, 무작위 적 크리처 1명에게 1 피해."}
    ]
  });
  C.push({
    id: 'm_rune_golem_pilot', name: '룬 골렘 조종사', attr: 'M', type: 'creature', rarity: 'epic', pack: 'V103',
    lore: "룬을 한 번 누르면 돌이 일어나고, 두 번 누르면 돌이 걷는다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 5, "def": 1, "kw": [], "entry": [{"op": "summonToken", "token": "tok_gear", "count": 1}], "text": "등장: 빈 칸에 기계 병사(2/2) 1명 소환."},
      {"cost": 4, "atk": 4, "hp": 7, "def": 1, "kw": [], "entry": [{"op": "summonToken", "token": "tok_gear2", "count": 1}, {"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 빈 칸에 기계 병사(3/3) 1명 소환, 마나 +1."},
      {"cost": 5, "atk": 6, "hp": 9, "def": 2, "kw": ["guard"], "entry": [{"op": "summonToken", "token": "tok_gear3", "count": 1}, {"op": "addRes", "attr": "M", "v": 1}], "text": "수호. 등장: 빈 칸에 강철 골렘(4/4) 1명 소환, 마나 +1."}
    ]
  });
  C.push({
    id: 'm_mana_eruption', name: '마력 폭발', attr: 'M', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'V103',
    spellCats: ["광역", "공격"],
    lore: "모인 마력은 결국 터진다. 문제는 그 자리에 누가 서 있느냐뿐이다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "addRes", "attr": "M", "v": 1}], "text": "모든 적 크리처에게 2 피해. 마나 +1."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "addRes", "attr": "M", "v": 1}], "text": "모든 적 크리처에게 3 피해. 마나 +1."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}, {"op": "dmgEnemyHero", "v": 1}], "text": "모든 적 크리처에게 4 피해. 상대 영웅에게 1 피해."}
    ]
  });
  C.push({
    id: 'm_crystal_resonance', name: '수정 공명', attr: 'M', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '지정', pack: 'V103',
    spellCats: ["공격", "광역"],
    lore: "수정 하나가 울리면 옆에 있는 수정도 함께 울린다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "chain", "v": 3, "v2": 1}], "text": "지정한 적 크리처 1명에게 3 피해, 양옆 적 크리처에게 1 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "chain", "v": 5, "v2": 2}], "text": "지정한 적 크리처 1명에게 5 피해, 양옆 적 크리처에게 2 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "chain", "v": 7, "v2": 3}], "text": "지정한 적 크리처 1명에게 7 피해, 양옆 적 크리처에게 3 피해."}
    ]
  });
  C.push({
    id: 'm_rune_engraving', name: '룬 각인', attr: 'M', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '지정', pack: 'V103',
    spellCats: ["강화"],
    lore: "룬 한 줄이 갑옷을 단단하게, 한 줄이 칼끝을 날카롭게 만든다.",
    lv: [
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 1, "hp": 2}, {"op": "grantKeywordChosenAlly", "kw": "guard"}], "text": "지정한 아군 크리처 +1/+2 및 수호 부여."},
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 2, "hp": 3}, {"op": "mresChosen", "v": 2}], "text": "지정한 아군 크리처 +2/+3 및 마법 내성 2 부여."},
      {"cost": 4, "target": "allyCreature", "eff": [{"op": "buffChosenAlly", "atk": 3, "hp": 4}, {"op": "mresChosen", "v": 3}, {"op": "grantKeywordChosenAlly", "kw": "pierce"}], "text": "지정한 아군 크리처 +3/+4, 마법 내성 3 및 관통 부여."}
    ]
  });
  C.push({
    id: 'm_apprentice_mage', name: '견습 마법사', attr: 'M', type: 'creature', rarity: 'common', pack: 'V103',
    lore: "주문 한 줄을 외우려고 세 번 넘어졌다. 그래도 마나는 오른다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "spellTrigger": {"res": 1}, "text": "내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 내가 주문을 시전할 때마다 마나 +1."}
    ]
  });
  C.push({
    id: 'm_mana_ember', name: '마력 잔불', attr: 'M', type: 'creature', rarity: 'common', pack: 'V103',
    lore: "꺼져 가는 불꽃일수록 마지막 한 점을 더 멀리 튀긴다.",
    lv: [
      {"cost": 1, "atk": 2, "hp": 1, "def": 0, "kw": [], "death": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "유언: 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 2, "atk": 3, "hp": 2, "def": 0, "kw": [], "death": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "유언: 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 2, "atk": 4, "hp": 2, "def": 0, "kw": [], "death": [{"op": "dmgRandomEnemy", "v": 2, "n": 2}], "text": "유언: 무작위 적 크리처 2명에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_mana_bead', name: '마력 구슬', attr: 'M', type: 'creature', rarity: 'common', pack: 'V103',
    lore: "손에 닿을 듯 말 듯 떠 있는 구슬이 앞을 막아 준다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 4, "def": 0, "kw": ["guard"], "text": "수호."},
      {"cost": 2, "atk": 1, "hp": 5, "def": 1, "kw": ["guard"], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "수호. 등장: 마나 +1."},
      {"cost": 3, "atk": 2, "hp": 7, "def": 1, "kw": ["guard", "mres:1"], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "수호, 마법 내성 1. 등장: 마나 +1."}
    ]
  });
  // --- 빛(L) — 성광의 대성기사 · 천상의 수호천사 · 성스러운 결전의 기도 · 빛의 기둥 · 축복의 방패 · 신전의 기도사 · 순례길 성기사 · 정화의 빛 · 신전 문지기 · 마을 성가대 ---
  C.push({
    id: 'l_grand_holy_knight', name: '성광의 대성기사', attr: 'L', type: 'creature', rarity: 'hero', pack: 'V103',
    lore: "그 검에 빛이 닿는 한 아군은 넘어지지 않는다.",
    lv: [
      {"cost": 5, "atk": 4, "hp": 7, "def": 1, "kw": ["guard", "rush"], "entry": [{"op": "healHero", "v": 4}, {"op": "addRes", "attr": "L", "v": 1}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "수호, 속공. 등장: 내 영웅 4 회복, 빛 +1, 내 크리처 모두 공격력 +1."},
      {"cost": 6, "atk": 6, "hp": 9, "def": 2, "kw": ["guard", "rush"], "turnHealHero": 2, "entry": [{"op": "healHero", "v": 5}, {"op": "addRes", "attr": "L", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "수호, 속공. 등장: 내 영웅 5 회복, 빛 +2, 내 크리처 모두 +1/+1. 매 내 턴 시작 시 내 영웅 2 회복."},
      {"cost": 7, "atk": 8, "hp": 12, "def": 2, "kw": ["guard", "rush", "pierce"], "turnHealHero": 2, "turnHealAllAlly": 1, "entry": [{"op": "healHero", "v": 6}, {"op": "addRes", "attr": "L", "v": 2}, {"op": "buffAllAlly", "atk": 2, "hp": 1}], "text": "수호, 속공, 관통. 등장: 내 영웅 6 회복, 빛 +2, 내 크리처 모두 +2/+1. 매 내 턴 시작 시 내 영웅 2 회복, 아군 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'l_heavenly_guardian', name: '천상의 수호천사', attr: 'L', type: 'creature', rarity: 'legend', pack: 'V103',
    lore: "천사의 방패에 부딪힌 마법은 반드시 되돌아간다.",
    lv: [
      {"cost": 4, "atk": 2, "hp": 7, "def": 2, "kw": ["guard"], "spellReflect": 2, "entry": [{"op": "healHero", "v": 3}, {"op": "addRes", "attr": "L", "v": 1}], "text": "수호. 등장: 내 영웅 3 회복, 빛 +1. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 2 피해."},
      {"cost": 5, "atk": 3, "hp": 9, "def": 2, "kw": ["guard", "mres:1"], "spellReflect": 3, "entry": [{"op": "healHero", "v": 4}, {"op": "addRes", "attr": "L", "v": 1}], "text": "수호, 마법 내성 1. 등장: 내 영웅 4 회복, 빛 +1. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 3 피해."},
      {"cost": 6, "atk": 5, "hp": 12, "def": 3, "kw": ["guard", "mres:2"], "spellReflect": 4, "turnHealAllAlly": 1, "entry": [{"op": "healHero", "v": 5}, {"op": "addRes", "attr": "L", "v": 2}], "text": "수호, 마법 내성 2. 등장: 내 영웅 5 회복, 빛 +2. 매 내 턴 시작 시 아군 크리처 모두 1 회복. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 4 피해."}
    ]
  });
  C.push({
    id: 'l_holy_war_prayer', name: '성스러운 결전의 기도', attr: 'L', type: 'spell', rarity: 'legend', spellCat: '강화', castMode: '즉시', pack: 'V103',
    spellCats: ["강화", "회복"],
    lore: "기도가 끝나는 순간, 모두의 검이 한 점 더 밝아진다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 2, "hp": 0, "def": 1}, {"op": "grantKeywordAllAlly", "kw": "guard"}], "text": "내 크리처 모두 공격력 +2, 방어 +1 및 수호 부여."},
      {"cost": 5, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 2, "hp": 1, "def": 1}, {"op": "grantKeywordAllAlly", "kw": "guard"}, {"op": "healHero", "v": 4}], "text": "내 크리처 모두 공격력 +2, 체력 +1, 방어 +1 및 수호 부여. 내 영웅 4 회복."},
      {"cost": 6, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 3, "hp": 2, "def": 1}, {"op": "grantKeywordAllAlly", "kw": "guard"}, {"op": "healHero", "v": 6}], "text": "내 크리처 모두 공격력 +3, 체력 +2, 방어 +1 및 수호 부여. 내 영웅 6 회복."}
    ]
  });
  C.push({
    id: 'l_pillar_of_light', name: '빛의 기둥', attr: 'L', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'V103',
    spellCats: ["광역", "회복"],
    lore: "한 줄기 빛이 적에게는 벌이 되고, 아군에게는 약이 된다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "healAllAllyCreatures", "v": 2}], "text": "모든 적 크리처에게 2 피해. 내 크리처 모두 체력 2 회복."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "healAllAllyCreatures", "v": 3}], "text": "모든 적 크리처에게 3 피해. 내 크리처 모두 체력 3 회복."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}, {"op": "healAllAllyCreatures", "v": 4}, {"op": "healHero", "v": 3}], "text": "모든 적 크리처에게 4 피해. 내 크리처 모두 체력 4 회복, 내 영웅 3 회복."}
    ]
  });
  C.push({
    id: 'l_blessing_shield', name: '축복의 방패', attr: 'L', type: 'spell', rarity: 'epic', spellCat: '강화', castMode: '즉시', pack: 'V103',
    spellCats: ["강화"],
    lore: "방패 하나가 빛나면 옆의 방패도 따라 빛난다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 0, "hp": 2, "def": 1}, {"op": "grantKeywordAllAlly", "kw": "guard"}], "text": "내 크리처 모두 체력 +2, 방어 +1 및 수호 부여."},
      {"cost": 4, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 1, "hp": 2, "def": 1}, {"op": "grantKeywordAllAlly", "kw": "guard"}], "text": "내 크리처 모두 공격력 +1, 체력 +2, 방어 +1 및 수호 부여."},
      {"cost": 5, "target": "none", "eff": [{"op": "buffAllAlly", "atk": 1, "hp": 3, "def": 2}, {"op": "grantKeywordAllAlly", "kw": "guard"}, {"op": "healAllAllyCreatures", "v": 2}], "text": "내 크리처 모두 공격력 +1, 체력 +3, 방어 +2 및 수호 부여. 내 크리처 모두 체력 2 회복."}
    ]
  });
  C.push({
    id: 'l_temple_chanter', name: '신전의 기도사', attr: 'L', type: 'creature', rarity: 'rare', pack: 'V103',
    lore: "기도 소리가 닿는 곳마다 상처가 천천히 닫힌다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 3}], "text": "등장: 내 영웅 3 회복."},
      {"cost": 3, "atk": 2, "hp": 5, "def": 1, "kw": [], "turnHealHero": 1, "entry": [{"op": "healHero", "v": 4}], "text": "등장: 내 영웅 4 회복. 매 내 턴 시작 시 내 영웅 1 회복."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 1, "kw": [], "turnHealHero": 2, "entry": [{"op": "healHero", "v": 5}, {"op": "addRes", "attr": "L", "v": 1}], "text": "등장: 내 영웅 5 회복, 빛 +1. 매 내 턴 시작 시 내 영웅 2 회복."}
    ]
  });
  C.push({
    id: 'l_pilgrim_knight', name: '순례길 성기사', attr: 'L', type: 'creature', rarity: 'rare', pack: 'V103',
    lore: "먼 길을 걸어도 발걸음마다 빛이 남는다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 2}], "text": "등장: 내 영웅 2 회복."},
      {"cost": 3, "atk": 3, "hp": 5, "def": 1, "kw": ["guard"], "entry": [{"op": "healHero", "v": 3}], "text": "수호. 등장: 내 영웅 3 회복."},
      {"cost": 4, "atk": 5, "hp": 7, "def": 1, "kw": ["guard", "rush"], "entry": [{"op": "healHero", "v": 4}, {"op": "addRes", "attr": "L", "v": 1}], "text": "수호, 속공. 등장: 내 영웅 4 회복, 빛 +1."}
    ]
  });
  C.push({
    id: 'l_purifying_light', name: '정화의 빛', attr: 'L', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '즉시', pack: 'V103',
    spellCats: ["회복", "강화"],
    lore: "빛에 씻긴 몸에는 다시 독이 들지 않는다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "cleanseAllAlly"}, {"op": "healAllAllyCreatures", "v": 2}], "text": "내 크리처 모두의 독을 정화하고 독 면역 부여. 내 크리처 모두 체력 2 회복."},
      {"cost": 3, "target": "none", "eff": [{"op": "cleanseAllAlly"}, {"op": "healAllAllyCreatures", "v": 3}, {"op": "healHero", "v": 2}], "text": "내 크리처 모두의 독을 정화하고 독 면역 부여, 체력 3 회복. 내 영웅 2 회복."},
      {"cost": 4, "target": "none", "eff": [{"op": "cleanseAllAlly"}, {"op": "healAllAllyCreatures", "v": 4}, {"op": "healHero", "v": 3}], "text": "내 크리처 모두의 독을 정화하고 독 면역 부여, 체력 4 회복. 내 영웅 3 회복."}
    ]
  });
  C.push({
    id: 'l_temple_gatekeeper', name: '신전 문지기', attr: 'L', type: 'creature', rarity: 'common', pack: 'V103',
    lore: "대문은 열리지 않는다. 지키는 사람이 있으니까.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 3, "def": 1, "kw": ["guard"], "text": "수호."},
      {"cost": 2, "atk": 2, "hp": 4, "def": 1, "kw": ["guard"], "entry": [{"op": "addRes", "attr": "L", "v": 1}], "text": "수호. 등장: 빛 +1."},
      {"cost": 3, "atk": 3, "hp": 6, "def": 1, "kw": ["guard"], "entry": [{"op": "addRes", "attr": "L", "v": 1}, {"op": "healHero", "v": 2}], "text": "수호. 등장: 빛 +1, 내 영웅 2 회복."}
    ]
  });
  C.push({
    id: 'l_village_choir', name: '마을 성가대', attr: 'L', type: 'creature', rarity: 'common', pack: 'V103',
    lore: "노래가 울리면 마을 한복판에 작은 기적이 생긴다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 2}], "text": "등장: 내 영웅 2 회복."},
      {"cost": 2, "atk": 1, "hp": 4, "def": 0, "kw": [], "turnHealHero": 1, "text": "매 내 턴 시작 시 내 영웅 1 회복."},
      {"cost": 3, "atk": 2, "hp": 5, "def": 1, "kw": [], "turnHealHero": 1, "entry": [{"op": "healHero", "v": 3}, {"op": "addRes", "attr": "L", "v": 1}], "text": "등장: 내 영웅 3 회복, 빛 +1. 매 내 턴 시작 시 내 영웅 1 회복."}
    ]
  });
  // --- 어둠(D) — 어둠의 군주: 녹티스 · 타락한 성기사: 발렌 · 묘지의 대주술사 · 무덤봉인 · 응축 폭파 · 무거운 제물 · 암령의 회전 · 영혼을 팔다 · 죽음의 숫자 · 몽유병 ---
  C.push({
    id: 'd_dark_lord_noctis', name: '어둠의 군주: 녹티스', attr: 'D', type: 'creature', rarity: 'hero', pack: 'V103',
    lore: "녹티스의 왕좌는 쓰러진 자들의 그림자로 쌓여 있다.",
    lv: [
      {"cost": 5, "atk": 4, "hp": 7, "def": 1, "kw": [], "turnRes": {"attr": "D", "v": 1}, "onEnemyDeath": {"res": 1, "heroDmg": 1}, "entry": [{"op": "addRes", "attr": "D", "v": 1}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "등장: 어둠 +1, 무작위 적 크리처 1명에게 1 피해. 매 내 턴 시작 시 어둠 +1. 적 크리처가 파괴될 때마다 어둠 +1, 상대 영웅에게 1 피해."},
      {"cost": 6, "atk": 6, "hp": 9, "def": 1, "kw": ["guard"], "turnRes": {"attr": "D", "v": 1}, "onEnemyDeath": {"res": 1, "heroDmg": 2}, "entry": [{"op": "addRes", "attr": "D", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}, {"op": "summonToken", "token": "tok_skeleton", "count": 1}], "text": "수호. 등장: 어둠 +2, 무작위 적 크리처 1명에게 2 피해, 빈 칸에 해골(1/1) 1명 소환. 매 내 턴 시작 시 어둠 +1. 적 크리처가 파괴될 때마다 어둠 +1, 상대 영웅에게 2 피해."},
      {"cost": 7, "atk": 8, "hp": 12, "def": 2, "kw": ["guard"], "turnRes": {"attr": "D", "v": 2}, "onEnemyDeath": {"res": 2, "heroDmg": 2}, "entry": [{"op": "addRes", "attr": "D", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 2}, {"op": "summonToken", "token": "tok_skeleton2", "count": 1}], "text": "수호. 등장: 어둠 +2, 무작위 적 크리처 2명에게 2 피해, 빈 칸에 해골(2/2) 1명 소환. 매 내 턴 시작 시 어둠 +2. 적 크리처가 파괴될 때마다 어둠 +2, 상대 영웅에게 2 피해."}
    ]
  });
  C.push({
    id: 'd_fallen_paladin_valen', name: '타락한 성기사: 발렌', attr: 'D', type: 'creature', rarity: 'legend', pack: 'V103',
    lore: "한때 빛을 따르던 검은 어둠 속에서 더 빠르게 날카로워졌다.",
    lv: [
      {"cost": 4, "atk": 4, "hp": 5, "def": 0, "kw": ["rush", "vamp"], "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 1}], "text": "속공, 흡혈. 등장: 공격력 1 이하의 무작위 적 크리처 1명 파괴."},
      {"cost": 5, "atk": 6, "hp": 7, "def": 1, "kw": ["rush", "vamp"], "turnAtkGrow": 1, "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 2}], "text": "속공, 흡혈. 등장: 공격력 2 이하의 무작위 적 크리처 1명 파괴. 매 내 턴 시작 시 공격력 +1."},
      {"cost": 6, "atk": 8, "hp": 9, "def": 1, "kw": ["rush", "vamp", "pierce"], "turnAtkGrow": 1, "turnHeal": 1, "entry": [{"op": "destroyWeakRandomEnemy", "maxAtk": 3}, {"op": "addRes", "attr": "D", "v": 1}], "text": "속공, 흡혈, 관통. 등장: 공격력 3 이하의 무작위 적 크리처 1명 파괴, 어둠 +1. 매 내 턴 시작 시 공격력 +1, 체력 1 회복."}
    ]
  });
  C.push({
    id: 'd_graveyard_necromancer', name: '묘지의 대주술사', attr: 'D', type: 'creature', rarity: 'epic', pack: 'V103',
    lore: "그가 쓰러져도 무덤은 그를 다시 불러낸다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "summonToken", "token": "tok_skeleton", "count": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "등장: 빈 칸에 해골(1/1) 1명 소환, 어둠 +1."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": [], "entry": [{"op": "summonToken", "token": "tok_skeleton", "count": 2}, {"op": "addRes", "attr": "D", "v": 1}], "death": [{"op": "summonToken", "token": "tok_skeleton", "count": 1}], "text": "등장: 빈 칸에 해골(1/1) 2명 소환, 어둠 +1. 유언: 해골(1/1) 1명 소환."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": [], "entry": [{"op": "summonToken", "token": "tok_skeleton2", "count": 1}, {"op": "addRes", "attr": "D", "v": 2}], "death": [{"op": "summonToken", "token": "tok_skeleton", "count": 2}], "text": "등장: 빈 칸에 해골(2/2) 1명 소환, 어둠 +2. 유언: 해골(1/1) 2명 소환."}
    ]
  });
  C.push({
    id: 'd_grave_seal', name: '무덤봉인', attr: 'D', type: 'spell', rarity: 'rare', spellCat: '저주', castMode: '즉시', pack: 'G2',
    spellCats: ["약화", "제거"],
    lore: "봉인이 찍힌 무덤에서는 아무것도 쉽게 돌아오지 못한다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}], "text": "상대 핸드에서 무작위 카드 1장을 무덤으로 보낸다(무덤 비용 +1)."},
      {"cost": 1, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "상대 핸드에서 무작위 카드 1장을 무덤으로 보낸다(무덤 비용 +1). 어둠 +1."},
      {"cost": 2, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 2}, {"op": "addRes", "attr": "D", "v": 1}], "text": "상대 핸드에서 무작위 카드 2장을 무덤으로 보낸다(각 무덤 비용 +1). 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_condensed_bomb', name: '응축 폭파', attr: 'D', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '지정', pack: 'G2',
    spellCats: ["공격", "광역"],
    lore: "한 점으로 응축된 어둠은 터지는 순간 옆까지 집어삼킨다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "chain", "v": 7, "v2": 2}], "text": "지정한 적 크리처 1명에게 7 피해, 양옆 적 크리처에게 2 피해."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "chain", "v": 8, "v2": 3}], "text": "지정한 적 크리처 1명에게 8 피해, 양옆 적 크리처에게 3 피해."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "chain", "v": 9, "v2": 4}], "text": "지정한 적 크리처 1명에게 9 피해, 양옆 적 크리처에게 4 피해."}
    ]
  });
  C.push({
    id: 'd_heavy_sacrifice', name: '무거운 제물', attr: 'D', type: 'spell', rarity: 'rare', spellCat: '저주', castMode: '즉시', pack: 'WNB',
    spellCats: ["제거", "부활"],
    lore: "제물이 무거울수록 불러내는 그림자도 짙어진다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "destroyWeakRandomEnemy", "maxAtk": 1}, {"op": "summonToken", "token": "tok_undead1", "count": 1}], "text": "공격력 1 이하의 무작위 적 크리처 1명을 제물로 파괴하고, 빈 칸에 망자(3/3) 1명 소환."},
      {"cost": 2, "target": "none", "eff": [{"op": "destroyWeakRandomEnemy", "maxAtk": 2}, {"op": "summonToken", "token": "tok_undead2", "count": 1}], "text": "공격력 2 이하의 무작위 적 크리처 1명을 제물로 파괴하고, 빈 칸에 망자(4/4) 1명 소환."},
      {"cost": 3, "target": "none", "eff": [{"op": "destroyWeakRandomEnemy", "maxAtk": 3}, {"op": "summonToken", "token": "tok_undead3", "count": 1}], "text": "공격력 3 이하의 무작위 적 크리처 1명을 제물로 파괴하고, 빈 칸에 망자(5/5) 1명 소환."}
    ]
  });
  C.push({
    id: 'd_wraith_rotation', name: '암령의 회전', attr: 'D', type: 'spell', rarity: 'common', spellCat: '저주', castMode: '즉시', pack: 'G2',
    spellCats: ["공격", "광역"],
    lore: "무덤 속 영혼들이 하나로 돌면서 어둠의 파도가 된다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "shadowBurst", "v": 1, "per": 1, "max": 2}], "text": "모든 적 크리처에게 1 피해. 내 묘지의 크리처 1장당 피해 +1 (최대 +2)."},
      {"cost": 2, "target": "none", "eff": [{"op": "shadowBurst", "v": 1, "per": 1, "max": 3}], "text": "모든 적 크리처에게 1 피해. 내 묘지의 크리처 1장당 피해 +1 (최대 +3)."},
      {"cost": 3, "target": "none", "eff": [{"op": "shadowBurst", "v": 2, "per": 1, "max": 3}], "text": "모든 적 크리처에게 2 피해. 내 묘지의 크리처 1장당 피해 +1 (최대 +3)."}
    ]
  });
  C.push({
    id: 'd_sell_soul', name: '영혼을 팔다', attr: 'D', type: 'spell', rarity: 'common', spellCat: '강화', castMode: '지정', pack: 'G2',
    spellCats: ["자원", "제거"],
    lore: "영혼 한 조각의 값은 어둠 세 줌이다.",
    lv: [
      {"cost": 1, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "addRes", "attr": "D", "v": 3}], "text": "지정한 아군 크리처 1명을 제물로 바치고 어둠 +3."},
      {"cost": 1, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "addRes", "attr": "D", "v": 3}, {"op": "recallRandom", "n": 1}], "text": "지정한 아군 크리처 1명을 제물로 바치고 어둠 +3. 내 묘지에서 무작위 카드 1장을 손패로."},
      {"cost": 1, "target": "allyCreature", "eff": [{"op": "destroyChosenAlly"}, {"op": "addRes", "attr": "D", "v": 4}, {"op": "recallRandom", "n": 1}], "text": "지정한 아군 크리처 1명을 제물로 바치고 어둠 +4. 내 묘지에서 무작위 카드 1장을 손패로."}
    ]
  });
  C.push({
    id: 'd_number_of_death', name: '죽음의 숫자', attr: 'D', type: 'spell', rarity: 'common', spellCat: '저주', castMode: '지정', pack: 'G2',
    spellCats: ["제거", "약화"],
    lore: "숫자가 맞으면 숨이 멈춘다. 틀려도 곧 맞는다.",
    lv: [
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}], "text": "지정한 적 크리처 1명을 파괴."},
      {"cost": 6, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}, {"op": "destroyWeakRandomEnemy", "maxAtk": 2}], "text": "지정한 적 크리처 1명을 파괴. 공격력 2 이하의 무작위 적 크리처 1명도 파괴."},
      {"cost": 8, "target": "enemyCreature", "eff": [{"op": "destroyChosenEnemy"}, {"op": "destroyWeakRandomEnemy", "maxAtk": 3}, {"op": "dmgEnemyHero", "v": 3}], "text": "지정한 적 크리처 1명을 파괴. 공격력 3 이하의 무작위 적 크리처 1명도 파괴. 상대 영웅에게 3 피해."}
    ]
  });
  C.push({
    id: 'd_sleepwalking', name: '몽유병', attr: 'D', type: 'spell', rarity: 'common', spellCat: '약화', castMode: '지정', pack: 'WNB',
    spellCats: ["약화", "제거"],
    lore: "잠든 발은 앞으로 가지 못하고 제자리만 맴돈다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -1}], "text": "지정한 적 크리처 1명을 잠재워 마비(침묵)시키고 공격력 -1."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -2}, {"op": "poisonChosenEnemy", "v": 1}], "text": "지정한 적 크리처 1명을 잠재워 마비(침묵)시키고 공격력 -2, 독 1 부여."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "silenceChosenEnemy"}, {"op": "debuffChosenEnemy", "atk": -2}, {"op": "poisonChosenEnemy", "v": 2}], "text": "지정한 적 크리처 1명을 잠재워 마비(침묵)시키고 공격력 -2, 독 2 부여."}
    ]
  });
  // --- 자연(N) — 자연의 수호신: 실바누스 · 월광의 엘프 여왕 · 천년 고목의 수호자 · 수정 뿔 사슴 · 폭풍 매의 정령사 · 숲의 늑대기사 · 숲의 대폭풍 · 이끼 늪지기 · 숲의 가호 · 새싹 정령 ---
  C.push({
    id: 'n_silvanus_guardian', name: '자연의 수호신: 실바누스', attr: 'N', type: 'creature', rarity: 'hero', pack: 'V103',
    lore: "실바누스가 깨어나면 숲 전체가 그의 방패가 된다.",
    lv: [
      {"cost": 5, "atk": 4, "hp": 7, "def": 1, "kw": ["guard"], "turnRes": {"attr": "N", "v": 1}, "turnHealAllAlly": 1, "entry": [{"op": "addRes", "attr": "N", "v": 1}, {"op": "summonToken", "token": "tok_youngtrent", "count": 1}], "text": "수호. 등장: 자연 +1, 빈 칸에 젊은 트렌트(3/3) 1명 소환. 매 내 턴 시작 시 자연 +1, 아군 크리처 모두 1 회복."},
      {"cost": 6, "atk": 6, "hp": 9, "def": 1, "kw": ["guard"], "turnRes": {"attr": "N", "v": 1}, "turnHealAllAlly": 1, "turnHeal": 1, "entry": [{"op": "addRes", "attr": "N", "v": 2}, {"op": "summonToken", "token": "tok_youngtrent", "count": 1}, {"op": "buffAllAlly", "atk": 0, "hp": 1}], "text": "수호. 등장: 자연 +2, 빈 칸에 젊은 트렌트(3/3) 1명 소환, 내 크리처 모두 체력 +1. 매 내 턴 시작 시 자연 +1, 아군 크리처 모두 1 회복."},
      {"cost": 7, "atk": 8, "hp": 12, "def": 2, "kw": ["guard", "mres:1"], "turnRes": {"attr": "N", "v": 2}, "turnHealAllAlly": 2, "turnHeal": 1, "entry": [{"op": "addRes", "attr": "N", "v": 2}, {"op": "summonToken", "token": "tok_bear", "count": 1}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "수호, 마법 내성 1. 등장: 자연 +2, 빈 칸에 곰(4/4) 1명 소환, 내 크리처 모두 +1/+1. 매 내 턴 시작 시 자연 +2, 아군 크리처 모두 2 회복."}
    ]
  });
  C.push({
    id: 'n_moonlight_elf_queen', name: '월광의 엘프 여왕', attr: 'N', type: 'creature', rarity: 'legend', pack: 'V103',
    lore: "여왕의 지팡이가 달을 가리키면 숲의 모든 화살이 그 빛을 따른다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 5, "def": 0, "kw": ["pierce"], "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "N", "v": 1}, {"op": "summonToken", "token": "tok_elf_archer", "count": 1}], "text": "관통. 등장: 자연 +1, 빈 칸에 엘프 궁수(1/2) 1명 소환. 내가 주문을 시전할 때마다 자연 +1."},
      {"cost": 5, "atk": 5, "hp": 7, "def": 1, "kw": ["pierce"], "spellTrigger": {"res": 1, "dmgRandom": 1}, "entry": [{"op": "addRes", "attr": "N", "v": 1}, {"op": "summonToken", "token": "tok_elf_archer", "count": 2}], "text": "관통. 등장: 자연 +1, 빈 칸에 엘프 궁수(1/2) 2명 소환. 내가 주문을 시전할 때마다 자연 +1, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 6, "atk": 7, "hp": 9, "def": 1, "kw": ["pierce", "rush"], "spellTrigger": {"res": 2}, "entry": [{"op": "addRes", "attr": "N", "v": 2}, {"op": "summonToken", "token": "tok_elf", "count": 1}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "관통, 속공. 등장: 자연 +2, 빈 칸에 엘프(1/3) 1명 소환, 내 크리처 모두 공격력 +1. 내가 주문을 시전할 때마다 자연 +2."}
    ]
  });
  C.push({
    id: 'n_millennium_treant', name: '천년 고목의 수호자', attr: 'N', type: 'creature', rarity: 'legend', pack: 'V103',
    lore: "천 년의 나이테 하나마다 지켜 낸 봄이 새겨져 있다.",
    lv: [
      {"cost": 4, "atk": 2, "hp": 9, "def": 1, "kw": ["guard"], "turnHpGrow": 1, "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "수호. 등장: 자연 +1. 매 내 턴 시작 시 체력 +1."},
      {"cost": 5, "atk": 3, "hp": 12, "def": 2, "kw": ["guard"], "turnHpGrow": 1, "turnHeal": 1, "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "수호. 등장: 자연 +1. 매 내 턴 시작 시 최대·현재 체력 +1, 체력 1 회복."},
      {"cost": 6, "atk": 5, "hp": 15, "def": 2, "kw": ["guard", "mres:1"], "turnHpGrow": 2, "turnHeal": 2, "entry": [{"op": "addRes", "attr": "N", "v": 2}], "death": [{"op": "healHero", "v": 4}], "text": "수호, 마법 내성 1. 등장: 자연 +2. 매 내 턴 시작 시 최대·현재 체력 +2, 체력 2 회복. 유언: 내 영웅 4 회복."}
    ]
  });
  C.push({
    id: 'n_crystal_stag', name: '수정 뿔 사슴', attr: 'N', type: 'creature', rarity: 'epic', pack: 'V103',
    lore: "사슴이 지나간 자리에는 꽃이 피고 상처가 닫힌다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": ["rush"], "entry": [{"op": "healHero", "v": 2}, {"op": "addRes", "attr": "N", "v": 1}], "text": "속공. 등장: 내 영웅 2 회복, 자연 +1."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 0, "kw": ["rush"], "turnHealAllAlly": 1, "entry": [{"op": "healHero", "v": 3}, {"op": "addRes", "attr": "N", "v": 1}], "text": "속공. 등장: 내 영웅 3 회복, 자연 +1. 매 내 턴 시작 시 아군 크리처 모두 1 회복."},
      {"cost": 5, "atk": 5, "hp": 8, "def": 1, "kw": ["rush", "pierce"], "turnHealAllAlly": 1, "entry": [{"op": "healHero", "v": 4}, {"op": "addRes", "attr": "N", "v": 2}], "text": "속공, 관통. 등장: 내 영웅 4 회복, 자연 +2. 매 내 턴 시작 시 아군 크리처 모두 1 회복."}
    ]
  });
  C.push({
    id: 'n_storm_hawk_shaman', name: '폭풍 매의 정령사', attr: 'N', type: 'creature', rarity: 'epic', pack: 'V103',
    lore: "바람이 거센 날일수록 매의 정령사는 더 신이 난다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": [], "turnRandomEnemy": 1, "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "등장: 자연 +1. 매 내 턴 시작 시 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 0, "kw": [], "turnRandomEnemy": 1, "spellTrigger": {"dmgRandom": 1}, "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "등장: 자연 +1. 매 내 턴 시작 시 무작위 적 크리처 1명에게 1 피해. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": ["mres:1"], "turnRandomEnemy": 2, "spellTrigger": {"dmgRandom": 1}, "entry": [{"op": "addRes", "attr": "N", "v": 2}], "text": "마법 내성 1. 등장: 자연 +2. 매 내 턴 시작 시 무작위 적 크리처 1명에게 2 피해. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 1 피해."}
    ]
  });
  C.push({
    id: 'n_wolf_knight', name: '숲의 늑대기사', attr: 'N', type: 'creature', rarity: 'epic', pack: 'V103',
    lore: "늑대기사가 울부짖으면 숲의 늑대들이 대답한다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": ["rush"], "entry": [{"op": "summonToken", "token": "tok_wolf2", "count": 1}], "text": "속공. 등장: 빈 칸에 늑대(2/2) 1명 소환."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 1, "kw": ["rush"], "entry": [{"op": "summonToken", "token": "tok_wolf3", "count": 1}, {"op": "addRes", "attr": "N", "v": 1}], "text": "속공. 등장: 빈 칸에 늑대(3/3) 1명 소환, 자연 +1."},
      {"cost": 5, "atk": 6, "hp": 8, "def": 1, "kw": ["rush", "pierce"], "entry": [{"op": "summonToken", "token": "tok_wolf4", "count": 1}, {"op": "addRes", "attr": "N", "v": 1}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "속공, 관통. 등장: 빈 칸에 야성 늑대(4/4) 1명 소환, 자연 +1, 내 크리처 모두 공격력 +1."}
    ]
  });
  C.push({
    id: 'n_forest_tempest', name: '숲의 대폭풍', attr: 'N', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'V103',
    spellCats: ["광역", "공격"],
    lore: "숲이 화가 나면 바람도 가시를 싣고 분다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "poisonAllEnemy", "v": 1}], "text": "모든 적 크리처에게 2 피해, 독 1 부여."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "poisonAllEnemy", "v": 2}], "text": "모든 적 크리처에게 2 피해, 독 2 부여."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "poisonAllEnemy", "v": 2}], "text": "모든 적 크리처에게 3 피해, 독 2 부여."}
    ]
  });
  C.push({
    id: 'n_moss_swamper', name: '이끼 늪지기', attr: 'N', type: 'creature', rarity: 'rare', pack: 'V103',
    lore: "늪은 오래 서 있을수록 물러지지 않고 더 단단해진다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 5, "def": 1, "kw": ["guard"], "text": "수호."},
      {"cost": 3, "atk": 2, "hp": 7, "def": 1, "kw": ["guard"], "turnHeal": 1, "text": "수호. 매 내 턴 시작 시 체력 1 회복."},
      {"cost": 4, "atk": 3, "hp": 9, "def": 2, "kw": ["guard"], "turnHeal": 2, "death": [{"op": "addRes", "attr": "N", "v": 1}], "text": "수호. 매 내 턴 시작 시 체력 2 회복. 유언: 자연 +1."}
    ]
  });
  C.push({
    id: 'n_grove_ward', name: '숲의 가호', attr: 'N', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '지정', pack: 'V103',
    spellCats: ["회복", "강화"],
    lore: "숲이 감싸 준 자는 상처가 아물고, 다시는 독에 물들지 않는다.",
    lv: [
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "purifyChosen", "atk": 1, "hp": 2, "regen": 1, "mres": 0}], "text": "지정한 아군 크리처의 독을 정화하고 +1/+2, 재생 1 부여."},
      {"cost": 3, "target": "allyCreature", "eff": [{"op": "purifyChosen", "atk": 2, "hp": 3, "regen": 2, "mres": 1}], "text": "지정한 아군 크리처의 독을 정화하고 +2/+3, 재생 2, 마법 내성 1 부여."},
      {"cost": 4, "target": "allyCreature", "eff": [{"op": "purifyChosen", "atk": 2, "hp": 4, "regen": 2, "mres": 2}, {"op": "grantKeywordChosenAlly", "kw": "guard"}], "text": "지정한 아군 크리처의 독을 정화하고 +2/+4, 재생 2, 마법 내성 2 및 수호 부여."}
    ]
  });
  C.push({
    id: 'n_sprout_sprite', name: '새싹 정령', attr: 'N', type: 'creature', rarity: 'common', pack: 'V103',
    lore: "새싹 하나가 피면 숲에 봄이 한 걸음 다가온다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "등장: 자연 +1."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "N", "v": 1}], "death": [{"op": "addRes", "attr": "N", "v": 1}], "text": "등장: 자연 +1. 유언: 자연 +1."},
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "N", "v": 1}, {"op": "healHero", "v": 1}], "death": [{"op": "addRes", "attr": "N", "v": 1}], "text": "등장: 자연 +1, 내 영웅 1 회복. 유언: 자연 +1."}
    ]
  });
  // ============ 🃏 v112 일일 50장 추가 (928 → 978장 · 2D 마비노기 애니풍) ============
  // 구성: 오리지널 50장(G10·M10·L10·D10·N10) — 속성별 10장 · 원작 위키 잔여 0
  // 희귀도: 신화 5 · 전설 7 · 영웅급 13 · 희귀 13 · 일반 12 · 크리처 30 + 주문 20 · 전체 데이터는 work/v112_art/v112_cards_50.json
  // 신규 엔진 훅·토큰 없음 — 기존 op 20종 + 기존 패시브 훅(atkPerGrave·attackBuff·doubleStrike·healBuff·onAttackMaxHpGrow·onEnemyDeath·poisonStrike·poisonThorns·spellReflect·spellTrigger·thorns·turnAtkGrow·turnDefGrow·turnHeal·turnHealAllAlly·turnHealHero·turnRandomEnemy·turnRes) + 기존 토큰(tok_gear·tok_gear2·tok_gear3·tok_skeleton·tok_skeleton2·tok_undead1)만 사용
  // v112 완주까지 22장 남음 (다음 v113 · 978 → 1,000장)
  // --- 골드(G) — 투기장의 황금왕: 발터 · 보물사냥 여왕: 아델 · 검투사: 렌 · 경매인: 보스웰 · 미믹 보물상자 · 동전 세는 고블린 · 거리 악사: 레오 · 황금 폭풍 · 황금 투창 · 현상금 거래 ---
  C.push({
    id: 'g_arena_king_valter', name: '투기장의 황금왕: 발터', attr: 'G', type: 'creature', rarity: 'hero', pack: 'V112',
    lore: "발터가 선 투기장의 모래는 언제나 금빛으로 번쩍인다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 5, "def": 1, "kw": ["rush"], "turnRes": {"attr": "G", "v": 1}, "attackBuff": {"atk": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 1}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "속공. 등장: 골드 +1, 무작위 적 크리처 1명에게 2 피해. 공격할 때마다 다른 아군 크리처 공격력 +1. 매 내 턴 시작 시 골드 +1."},
      {"cost": 5, "atk": 5, "hp": 7, "def": 1, "kw": ["rush"], "turnRes": {"attr": "G", "v": 1}, "attackBuff": {"atk": 1, "hp": 1}, "turnAtkGrow": 1, "entry": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "속공. 등장: 골드 +2, 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 골드 +1, 공격력 +1. 공격할 때마다 다른 아군 크리처 +1/+1."},
      {"cost": 6, "atk": 7, "hp": 9, "def": 2, "kw": ["rush", "pierce"], "turnRes": {"attr": "G", "v": 2}, "attackBuff": {"atk": 2, "hp": 1}, "turnAtkGrow": 1, "entry": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "death": [{"op": "addRes", "attr": "G", "v": 2}], "text": "속공, 관통. 등장: 골드 +2, 무작위 적 크리처 2명에게 2 피해, 내 크리처 모두 공격력 +1. 매 내 턴 시작 시 골드 +2, 공격력 +1. 공격할 때마다 다른 아군 크리처 +2/+1. 유언: 골드 +2."}
    ]
  });
  C.push({
    id: 'g_treasure_queen_adel', name: '보물사냥 여왕: 아델', attr: 'G', type: 'creature', rarity: 'legend', pack: 'V112',
    lore: "아델의 지도에는 늘 아직 아무도 모르는 유적이 하나 더 그려져 있다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 5, "def": 0, "kw": ["rush"], "doubleStrike": true, "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "속공, 2회 공격. 등장: 골드 +1."},
      {"cost": 5, "atk": 4, "hp": 7, "def": 1, "kw": ["rush"], "doubleStrike": true, "turnRes": {"attr": "G", "v": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "속공, 2회 공격. 등장: 골드 +2, 무작위 적 크리처 1명에게 1 피해. 매 내 턴 시작 시 골드 +1."},
      {"cost": 6, "atk": 5, "hp": 9, "def": 1, "kw": ["rush", "pierce"], "doubleStrike": true, "turnRes": {"attr": "G", "v": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "death": [{"op": "addRes", "attr": "G", "v": 2}], "text": "속공, 관통, 2회 공격. 등장: 골드 +2, 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 골드 +1. 유언: 골드 +2."}
    ]
  });
  C.push({
    id: 'g_gladiator_ren', name: '검투사: 렌', attr: 'G', type: 'creature', rarity: 'epic', pack: 'V112',
    lore: "렌은 관중이 뛰는 소리보다 자기 심장이 뛰는 소리를 먼저 듣는다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 3, "def": 0, "kw": ["rush"], "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "속공. 등장: 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "atk": 4, "hp": 5, "def": 0, "kw": ["rush"], "turnAtkGrow": 1, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "속공. 등장: 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 공격력 +1."},
      {"cost": 5, "atk": 6, "hp": 7, "def": 1, "kw": ["rush", "pierce"], "turnAtkGrow": 1, "thorns": 1, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}, {"op": "addRes", "attr": "G", "v": 1}], "text": "속공, 관통. 등장: 무작위 적 크리처 1명에게 2 피해, 골드 +1. 매 내 턴 시작 시 공격력 +1. 가시: 공격받을 때 공격자에게 1 피해."}
    ]
  });
  C.push({
    id: 'g_auctioneer_boswell', name: '경매인: 보스웰', attr: 'G', type: 'creature', rarity: 'epic', pack: 'V112',
    lore: "보스웰의 망치가 세 번 울리면 상대의 주머니도 함께 텅 빈다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 2}], "death": [{"op": "drainEnemyRes", "v": 1}], "text": "등장: 골드 +2. 유언: 상대 자원 -1."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": [], "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 2}], "death": [{"op": "drainEnemyRes", "v": 1}], "text": "등장: 골드 +2. 내가 주문을 시전할 때마다 골드 +1. 유언: 상대 자원 -1."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": [], "spellTrigger": {"res": 2}, "entry": [{"op": "addRes", "attr": "G", "v": 3}], "death": [{"op": "drainEnemyRes", "v": 2}], "text": "등장: 골드 +3. 내가 주문을 시전할 때마다 골드 +2. 유언: 상대 자원 -2."}
    ]
  });
  C.push({
    id: 'g_mimic_chest', name: '미믹 보물상자', attr: 'G', type: 'creature', rarity: 'rare', pack: 'V112',
    lore: "반짝이는 상자일수록 안에 이빨이 있다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 4, "def": 1, "kw": ["guard"], "death": [{"op": "addRes", "attr": "G", "v": 1}], "text": "수호. 유언: 골드 +1."},
      {"cost": 3, "atk": 2, "hp": 5, "def": 1, "kw": ["guard"], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "death": [{"op": "addRes", "attr": "G", "v": 1}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "수호. 등장: 골드 +1. 유언: 골드 +1, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 2, "kw": ["guard"], "entry": [{"op": "addRes", "attr": "G", "v": 2}], "death": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "수호. 등장: 골드 +2. 유언: 골드 +2, 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'g_coin_goblin_hopper', name: '동전 세는 고블린', attr: 'G', type: 'creature', rarity: 'common', pack: 'V112',
    lore: "세다가 잃어버리고, 세다가 또 잃어버린다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 골드 +1."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "death": [{"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 골드 +1. 유언: 골드 +1."},
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 2}], "death": [{"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 골드 +2. 유언: 골드 +1."}
    ]
  });
  C.push({
    id: 'g_street_bard_leo', name: '거리 악사: 레오', attr: 'G', type: 'creature', rarity: 'common', pack: 'V112',
    lore: "레오의 노래가 끝나면 모자에 동전이 세 닢 더 늘어 있다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 1}, {"op": "healHero", "v": 1}], "text": "등장: 골드 +1, 내 영웅 1 회복."},
      {"cost": 2, "atk": 2, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 1}, {"op": "healHero", "v": 2}], "text": "등장: 골드 +1, 내 영웅 2 회복."},
      {"cost": 3, "atk": 2, "hp": 5, "def": 1, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "healHero", "v": 2}], "death": [{"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 골드 +2, 내 영웅 2 회복. 유언: 골드 +1."}
    ]
  });
  C.push({
    id: 'g_golden_storm', name: '황금 폭풍', attr: 'G', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'V112',
    spellCats: ["광역", "공격"],
    lore: "금빛 회오리 속에서는 누구도 발을 붙이지 못한다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 2, "n": 3}, {"op": "addRes", "attr": "G", "v": 1}], "text": "무작위 적 크리처 3명에게 2 피해. 골드 +1."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 3, "n": 3}, {"op": "addRes", "attr": "G", "v": 1}], "text": "무작위 적 크리처 3명에게 3 피해. 골드 +1."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgRandomEnemy", "v": 3, "n": 4}, {"op": "addRes", "attr": "G", "v": 2}], "text": "무작위 적 크리처 4명에게 3 피해. 골드 +2."}
    ]
  });
  C.push({
    id: 'g_gold_spear', name: '황금 투창', attr: 'G', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '지정', pack: 'V112',
    spellCats: ["공격"],
    lore: "던진 창은 반드시 돌아오지만, 맞은 자는 그렇지 못하다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}, {"op": "addRes", "attr": "G", "v": 1}], "text": "지정한 적 크리처 1명에게 3 피해. 골드 +1."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "addRes", "attr": "G", "v": 1}], "text": "지정한 적 크리처 1명에게 4 피해. 골드 +1."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 6}, {"op": "addRes", "attr": "G", "v": 2}], "text": "지정한 적 크리처 1명에게 6 피해. 골드 +2."}
    ]
  });
  C.push({
    id: 'g_bounty_trade', name: '현상금 거래', attr: 'G', type: 'spell', rarity: 'rare', spellCat: '약화', castMode: '즉시', pack: 'V112',
    spellCats: ["자원", "약화"],
    lore: "누군가의 머리에 값이 붙으면, 그 값은 곧 당신의 몫이 된다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}, {"op": "addRes", "attr": "G", "v": 1}], "text": "상대 핸드에서 무작위 카드 1장을 무덤으로 보낸다(무덤 비용 +1). 골드 +1."},
      {"cost": 2, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 1}, {"op": "drainEnemyRes", "v": 1}, {"op": "addRes", "attr": "G", "v": 2}], "text": "상대 핸드에서 무작위 카드 1장을 무덤으로 보낸다(무덤 비용 +1). 상대 자원 -1, 골드 +2."},
      {"cost": 3, "target": "none", "eff": [{"op": "discardRandomEnemy", "n": 2}, {"op": "drainEnemyRes", "v": 1}, {"op": "addRes", "attr": "G", "v": 2}], "text": "상대 핸드에서 무작위 카드 2장을 무덤으로 보낸다(각 무덤 비용 +1). 상대 자원 -1, 골드 +2."}
    ]
  });
  // --- 마나(M) — 시계탑의 대마도사: 클로드 · 시간술사: 리브 · 마력 도관 기사 · 시계태엽 소환사 · 시계탑 견습생 · 마법서 정리 요정 · 유성우 강림 · 마력 역류 · 마나 전환 · 시간 가속 ---
  C.push({
    id: 'm_clocktower_archmage_claude', name: '시계탑의 대마도사: 클로드', attr: 'M', type: 'creature', rarity: 'hero', pack: 'V112',
    lore: "클로드의 시계는 한 번도 늦지 않았다. 그가 늦어질 때는 시간이 먼저 멈췄기 때문이다.",
    lv: [
      {"cost": 5, "atk": 4, "hp": 6, "def": 1, "kw": [], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"res": 1, "dmgRandom": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}, {"op": "summonToken", "token": "tok_gear", "count": 1}], "text": "등장: 마나 +1, 빈 칸에 기계 병사(2/2) 1명 소환. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 6, "atk": 5, "hp": 8, "def": 1, "kw": [], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"res": 1, "dmgRandom": 2}, "turnDefGrow": 1, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "summonToken", "token": "tok_gear2", "count": 1}], "text": "등장: 마나 +2, 빈 칸에 기계 병사(3/3) 1명 소환. 매 내 턴 시작 시 마나 +1, 방어력 +1. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 7, "atk": 7, "hp": 10, "def": 2, "kw": ["guard"], "turnRes": {"attr": "M", "v": 2}, "spellTrigger": {"res": 2, "dmgRandom": 2}, "turnDefGrow": 1, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "summonToken", "token": "tok_gear3", "count": 1}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "수호. 등장: 마나 +2, 빈 칸에 강철 골렘(4/4) 1명 소환, 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 마나 +2, 방어력 +1. 내가 주문을 시전할 때마다 마나 +2, 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_chronomancer_liv', name: '시간술사: 리브', attr: 'M', type: 'creature', rarity: 'legend', pack: 'V112',
    lore: "리브에게 시간은 흐르는 것이 아니라, 그녀가 손짓할 때마다 흐른다.",
    lv: [
      {"cost": 4, "atk": 2, "hp": 6, "def": 1, "kw": [], "spellReflect": 2, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 2 피해."},
      {"cost": 5, "atk": 3, "hp": 8, "def": 1, "kw": ["mres:1"], "spellReflect": 3, "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "마법 내성 1. 등장: 마나 +1, 무작위 적 크리처 1명에게 1 피해. 매 내 턴 시작 시 마나 +1. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 3 피해."},
      {"cost": 6, "atk": 4, "hp": 10, "def": 2, "kw": ["mres:2"], "spellReflect": 4, "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"res": 1, "dmgRandom": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "마법 내성 2. 등장: 마나 +2, 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 1 피해. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 4 피해."}
    ]
  });
  C.push({
    id: 'm_mana_conduit_knight', name: '마력 도관 기사', attr: 'M', type: 'creature', rarity: 'epic', pack: 'V112',
    lore: "그의 갑옷은 막는 것보다 흘려보내는 데 더 익숙하다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 5, "def": 1, "kw": ["guard"], "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "수호. 등장: 마나 +1. 매 내 턴 시작 시 마나 +1."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 2, "kw": ["guard", "mres:1"], "turnRes": {"attr": "M", "v": 1}, "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "수호, 마법 내성 1. 등장: 마나 +1. 매 내 턴 시작 시 마나 +1. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 5, "atk": 4, "hp": 9, "def": 2, "kw": ["guard", "mres:2"], "turnRes": {"attr": "M", "v": 2}, "spellTrigger": {"res": 1, "dmgRandom": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "수호, 마법 내성 2. 등장: 마나 +2. 매 내 턴 시작 시 마나 +2. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 1 피해."}
    ]
  });
  C.push({
    id: 'm_clockwork_summoner', name: '시계태엽 소환사', attr: 'M', type: 'creature', rarity: 'epic', pack: 'V112',
    lore: "태엽을 감는 순간, 작업장은 그대로 군대가 된다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 1, "kw": [], "spellTrigger": {"dmgRandom": 1}, "entry": [{"op": "summonToken", "token": "tok_gear", "count": 1}], "text": "등장: 빈 칸에 기계 병사(2/2) 1명 소환. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": [], "spellTrigger": {"res": 1, "dmgRandom": 1}, "entry": [{"op": "summonToken", "token": "tok_gear", "count": 1}, {"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 빈 칸에 기계 병사(2/2) 1명 소환, 마나 +1. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": [], "spellTrigger": {"res": 1, "dmgRandom": 2}, "entry": [{"op": "summonToken", "token": "tok_gear2", "count": 1}, {"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 빈 칸에 기계 병사(3/3) 1명 소환, 마나 +1. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_clocktower_apprentice', name: '시계탑 견습생', attr: 'M', type: 'creature', rarity: 'common', pack: 'V112',
    lore: "매일 아침 시계를 맞추는 일은 지루하지만, 그 덕에 시간을 아는 법도 배운다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "text": "매 내 턴 시작 시 마나 +1."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 매 내 턴 시작 시 마나 +1."}
    ]
  });
  C.push({
    id: 'm_tome_fairy', name: '마법서 정리 요정', attr: 'M', type: 'creature', rarity: 'common', pack: 'V112',
    lore: "정리하다 넘어진 책 한 권이, 때로는 작은 폭발이 된다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 1, "def": 0, "kw": [], "death": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "유언: 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 2, "atk": 2, "hp": 2, "def": 0, "kw": [], "death": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}, {"op": "addRes", "attr": "M", "v": 1}], "text": "유언: 무작위 적 크리처 1명에게 1 피해, 마나 +1."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "death": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}, {"op": "addRes", "attr": "M", "v": 1}], "text": "유언: 무작위 적 크리처 1명에게 2 피해, 마나 +1."}
    ]
  });
  C.push({
    id: 'm_meteor_shower', name: '유성우 강림', attr: 'M', type: 'spell', rarity: 'legend', spellCat: '마법', castMode: '즉시', pack: 'V112',
    spellCats: ["광역", "공격"],
    lore: "별이 떨어지는 밤에는 아무도 밖에 서 있지 않는다.",
    lv: [
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "모든 적 크리처에게 2 피해. 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "dmgRandomEnemy", "v": 2, "n": 2}], "text": "모든 적 크리처에게 3 피해. 무작위 적 크리처 2명에게 2 피해."},
      {"cost": 7, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}, {"op": "dmgEnemyHero", "v": 2}], "text": "모든 적 크리처에게 4 피해. 상대 영웅에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_mana_backflow', name: '마력 역류', attr: 'M', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '지정', pack: 'V112',
    spellCats: ["공격", "약화"],
    lore: "남의 마법을 삼키면, 그 힘은 반드시 어딘가로 터져 나온다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "silenceChosenEnemy"}], "text": "지정한 적 크리처 1명에게 4 피해. 잠재워 마비(침묵)시킨다."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5}, {"op": "silenceChosenEnemy"}, {"op": "addRes", "attr": "M", "v": 1}], "text": "지정한 적 크리처 1명에게 5 피해, 잠재워 마비(침묵)시킨다. 마나 +1."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 7}, {"op": "silenceChosenEnemy"}, {"op": "addRes", "attr": "M", "v": 2}], "text": "지정한 적 크리처 1명에게 7 피해, 잠재워 마비(침묵)시킨다. 마나 +2."}
    ]
  });
  C.push({
    id: 'm_mana_conversion', name: '마나 전환', attr: 'M', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '즉시', pack: 'V112',
    spellCats: ["자원"],
    lore: "지금의 마나를 아껴 두면, 내일의 마나는 두 배가 된다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 1}, {"op": "nextTurnRes", "attr": "M", "v": 1}], "text": "마나 +1. 내 다음 턴 시작 시 마나 +1."},
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "nextTurnRes", "attr": "M", "v": 1}], "text": "마나 +2. 내 다음 턴 시작 시 마나 +1."},
      {"cost": 3, "target": "none", "eff": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "nextTurnRes", "attr": "M", "v": 2}], "text": "마나 +2. 내 다음 턴 시작 시 마나 +2."}
    ]
  });
  C.push({
    id: 'm_time_acceleration', name: '시간 가속', attr: 'M', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '즉시', pack: 'V112',
    spellCats: ["강화"],
    lore: "시간이 빨라진 것이 아니라, 다른 모두가 느려진 것이다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "grantKeywordAllAlly", "kw": "rush"}], "text": "내 크리처 모두 속공 부여."},
      {"cost": 4, "target": "none", "eff": [{"op": "grantKeywordAllAlly", "kw": "rush"}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "내 크리처 모두 속공 부여, 공격력 +1."},
      {"cost": 5, "target": "none", "eff": [{"op": "grantKeywordAllAlly", "kw": "rush"}, {"op": "grantKeywordAllAlly", "kw": "pierce"}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "내 크리처 모두 속공, 관통 부여, 공격력 +1."}
    ]
  });
  // --- 빛(L) — 새벽 성가대장: 세레나 · 순례 기사단장: 갈라드 · 성수 뿌리는 순례자 · 빛의 방패기사 · 순례길 등불지기 · 마을 종지기 소년 · 새벽의 미사 · 심판의 광선 · 축복의 종소리 · 순례자의 기도 ---
  C.push({
    id: 'l_dawn_choir_leader_serena', name: '새벽 성가대장: 세레나', attr: 'L', type: 'creature', rarity: 'hero', pack: 'V112',
    lore: "세레나의 첫 소절이 울리면, 밤은 물러날 준비를 한다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": ["guard"], "healBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "healHero", "v": 3}, {"op": "addRes", "attr": "L", "v": 1}, {"op": "healAllAllyCreatures", "v": 1}], "text": "수호. 등장: 내 영웅 3 회복, 빛 +1, 내 크리처 모두 체력 1 회복. 치유(회복)될 때마다 공격력 +1, 체력 +1."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": ["guard"], "healBuff": {"atk": 1, "hp": 1}, "turnHealHero": 1, "entry": [{"op": "healHero", "v": 4}, {"op": "addRes", "attr": "L", "v": 2}, {"op": "healAllAllyCreatures", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "수호. 등장: 내 영웅 4 회복, 빛 +2, 내 크리처 모두 체력 2 회복·공격력 +1. 매 내 턴 시작 시 내 영웅 1 회복. 치유(회복)될 때마다 공격력 +1, 체력 +1."},
      {"cost": 6, "atk": 6, "hp": 10, "def": 2, "kw": ["guard", "mres:1"], "healBuff": {"atk": 1, "hp": 2}, "turnHealHero": 2, "turnHealAllAlly": 1, "entry": [{"op": "healHero", "v": 5}, {"op": "addRes", "attr": "L", "v": 2}, {"op": "healAllAllyCreatures", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "수호, 마법 내성 1. 등장: 내 영웅 5 회복, 빛 +2, 내 크리처 모두 체력 2 회복·+1/+1. 매 내 턴 시작 시 내 영웅 2 회복, 아군 크리처 모두 1 회복. 치유(회복)될 때마다 공격력 +1, 체력 +2."}
    ]
  });
  C.push({
    id: 'l_pilgrim_captain_galad', name: '순례 기사단장: 갈라드', attr: 'L', type: 'creature', rarity: 'legend', pack: 'V112',
    lore: "갈라드의 순례는 끝이 없지만, 그가 지나간 길에는 언제나 빛이 남는다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": ["guard"], "turnHealHero": 1, "entry": [{"op": "healHero", "v": 3}, {"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 1}], "text": "수호. 등장: 내 영웅 3 회복, 내 크리처 모두 방어 +1. 매 내 턴 시작 시 내 영웅 1 회복."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": ["guard", "rush"], "turnHealHero": 1, "entry": [{"op": "healHero", "v": 4}, {"op": "buffAllAlly", "atk": 1, "hp": 0, "def": 1}, {"op": "addRes", "attr": "L", "v": 1}], "text": "수호, 속공. 등장: 내 영웅 4 회복, 내 크리처 모두 공격력 +1·방어 +1, 빛 +1. 매 내 턴 시작 시 내 영웅 1 회복."},
      {"cost": 6, "atk": 6, "hp": 10, "def": 2, "kw": ["guard", "rush", "pierce"], "turnHealHero": 2, "spellReflect": 3, "entry": [{"op": "healHero", "v": 5}, {"op": "buffAllAlly", "atk": 1, "hp": 0, "def": 1}, {"op": "addRes", "attr": "L", "v": 2}, {"op": "healAllAllyCreatures", "v": 2}], "text": "수호, 속공, 관통. 등장: 내 영웅 5 회복, 내 크리처 모두 공격력 +1·방어 +1, 빛 +2, 내 크리처 모두 체력 2 회복. 매 내 턴 시작 시 내 영웅 2 회복. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 3 피해."}
    ]
  });
  C.push({
    id: 'l_holywater_pilgrim', name: '성수 뿌리는 순례자', attr: 'L', type: 'creature', rarity: 'epic', pack: 'V112',
    lore: "성수는 물보다 묽어도, 저주보다는 진하다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "cleanseAllAlly"}, {"op": "healAllAllyCreatures", "v": 1}], "text": "등장: 내 크리처 모두의 독을 정화하고 독 면역 부여, 체력 1 회복."},
      {"cost": 3, "atk": 2, "hp": 5, "def": 1, "kw": [], "entry": [{"op": "cleanseAllAlly"}, {"op": "healAllAllyCreatures", "v": 2}, {"op": "healHero", "v": 1}], "text": "등장: 내 크리처 모두의 독을 정화하고 독 면역 부여, 체력 2 회복. 내 영웅 1 회복."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 1, "kw": ["mres:1"], "entry": [{"op": "cleanseAllAlly"}, {"op": "healAllAllyCreatures", "v": 3}, {"op": "healHero", "v": 2}, {"op": "addRes", "attr": "L", "v": 1}], "text": "마법 내성 1. 등장: 내 크리처 모두의 독을 정화하고 독 면역 부여, 체력 3 회복. 내 영웅 2 회복, 빛 +1."}
    ]
  });
  C.push({
    id: 'l_light_shield_knight', name: '빛의 방패기사', attr: 'L', type: 'creature', rarity: 'epic', pack: 'V112',
    lore: "방패가 빛나는 것은 막아냈다는 증거다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 5, "def": 2, "kw": ["guard"], "thorns": 1, "text": "수호. 가시: 공격받을 때 공격자에게 1 피해."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 2, "kw": ["guard", "mres:1"], "thorns": 1, "spellReflect": 2, "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 1}], "text": "수호, 마법 내성 1. 등장: 내 크리처 모두 방어 +1. 가시: 공격받을 때 공격자에게 1 피해. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 2 피해."},
      {"cost": 5, "atk": 5, "hp": 9, "def": 3, "kw": ["guard", "mres:2"], "thorns": 2, "spellReflect": 3, "entry": [{"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 1}, {"op": "addRes", "attr": "L", "v": 1}], "text": "수호, 마법 내성 2. 등장: 내 크리처 모두 방어 +1, 빛 +1. 가시: 공격받을 때 공격자에게 2 피해. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 3 피해."}
    ]
  });
  C.push({
    id: 'l_lantern_keeper', name: '순례길 등불지기', attr: 'L', type: 'creature', rarity: 'rare', pack: 'V112',
    lore: "등불 하나가 밤길의 절반을 밝힌다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 2}], "text": "등장: 내 영웅 2 회복."},
      {"cost": 3, "atk": 2, "hp": 5, "def": 1, "kw": [], "turnHealHero": 1, "entry": [{"op": "healHero", "v": 3}, {"op": "addRes", "attr": "L", "v": 1}], "text": "등장: 내 영웅 3 회복, 빛 +1. 매 내 턴 시작 시 내 영웅 1 회복."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 1, "kw": [], "turnHealHero": 2, "entry": [{"op": "healHero", "v": 4}, {"op": "addRes", "attr": "L", "v": 1}], "death": [{"op": "healHero", "v": 2}], "text": "등장: 내 영웅 4 회복, 빛 +1. 매 내 턴 시작 시 내 영웅 2 회복. 유언: 내 영웅 2 회복."}
    ]
  });
  C.push({
    id: 'l_bell_boy', name: '마을 종지기 소년', attr: 'L', type: 'creature', rarity: 'common', pack: 'V112',
    lore: "종을 울릴 때마다 한 마디씩, 마을의 아침이 밝아 온다.",
    lv: [
      {"cost": 1, "atk": 0, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 2}], "text": "등장: 내 영웅 2 회복."},
      {"cost": 2, "atk": 1, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 2}, {"op": "addRes", "attr": "L", "v": 1}], "text": "등장: 내 영웅 2 회복, 빛 +1."},
      {"cost": 2, "atk": 1, "hp": 5, "def": 1, "kw": [], "entry": [{"op": "healHero", "v": 3}, {"op": "addRes", "attr": "L", "v": 1}], "text": "등장: 내 영웅 3 회복, 빛 +1."}
    ]
  });
  C.push({
    id: 'l_dawn_mass', name: '새벽의 미사', attr: 'L', type: 'spell', rarity: 'epic', spellCat: '마법', castMode: '즉시', pack: 'V112',
    spellCats: ["광역", "회복"],
    lore: "새벽이 오면 어둠은 스스로 물러난다.",
    lv: [
      {"cost": 4, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "healAllAllyCreatures", "v": 2}], "text": "모든 적 크리처에게 2 피해. 내 크리처 모두 체력 2 회복."},
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "healAllAllyCreatures", "v": 3}, {"op": "healHero", "v": 2}], "text": "모든 적 크리처에게 3 피해. 내 크리처 모두 체력 3 회복, 내 영웅 2 회복."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}, {"op": "healAllAllyCreatures", "v": 3}, {"op": "healHero", "v": 4}, {"op": "addRes", "attr": "L", "v": 1}], "text": "모든 적 크리처에게 4 피해. 내 크리처 모두 체력 3 회복, 내 영웅 4 회복, 빛 +1."}
    ]
  });
  C.push({
    id: 'l_judgment_ray', name: '심판의 광선', attr: 'L', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '지정', pack: 'V112',
    spellCats: ["공격"],
    lore: "심판은 늘 한 줄기 빛으로 찾아온다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "healHero", "v": 2}], "text": "지정한 적 크리처 1명에게 4 피해. 내 영웅 2 회복."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5}, {"op": "healHero", "v": 3}], "text": "지정한 적 크리처 1명에게 5 피해. 내 영웅 3 회복."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 7}, {"op": "healHero", "v": 4}, {"op": "addRes", "attr": "L", "v": 1}], "text": "지정한 적 크리처 1명에게 7 피해. 내 영웅 4 회복, 빛 +1."}
    ]
  });
  C.push({
    id: 'l_blessing_bell', name: '축복의 종소리', attr: 'L', type: 'spell', rarity: 'rare', spellCat: '강화', castMode: '즉시', pack: 'V112',
    spellCats: ["강화"],
    lore: "종소리 한 번에 겁먹은 어둠이 길을 비켜 준다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "grantKeywordAllAlly", "kw": "pierce"}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "내 크리처 모두 관통 부여, 공격력 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "grantKeywordAllAlly", "kw": "pierce"}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "내 크리처 모두 관통 부여, +1/+1."},
      {"cost": 5, "target": "none", "eff": [{"op": "grantKeywordAllAlly", "kw": "pierce"}, {"op": "buffAllAlly", "atk": 2, "hp": 1, "def": 1}], "text": "내 크리처 모두 관통 부여, 공격력 +2, 체력 +1, 방어 +1."}
    ]
  });
  C.push({
    id: 'l_pilgrim_prayer', name: '순례자의 기도', attr: 'L', type: 'spell', rarity: 'common', spellCat: '강화', castMode: '즉시', pack: 'V112',
    spellCats: ["회복"],
    lore: "짧은 기도 한 마디에도 빛은 대답한다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "healHero", "v": 2}, {"op": "healAllAllyCreatures", "v": 1}], "text": "내 영웅 2 회복. 내 크리처 모두 체력 1 회복."},
      {"cost": 2, "target": "none", "eff": [{"op": "healHero", "v": 3}, {"op": "healAllAllyCreatures", "v": 1}], "text": "내 영웅 3 회복. 내 크리처 모두 체력 1 회복."},
      {"cost": 2, "target": "none", "eff": [{"op": "healHero", "v": 3}, {"op": "healAllAllyCreatures", "v": 2}], "text": "내 영웅 3 회복. 내 크리처 모두 체력 2 회복."}
    ]
  });
  // --- 어둠(D) — 망자의 항구 사공: 카론 · 해골 기사단장: 말코르 · 그림자 처형인 · 무덤 박쥐 떼 · 해골 잡역부 · 망자의 파도 · 부패의 손길 · 공포의 속삭임 · 영혼 수확 · 뼈 부르기 ---
  C.push({
    id: 'd_ferryman_charon', name: '망자의 항구 사공: 카론', attr: 'D', type: 'creature', rarity: 'hero', pack: 'V112',
    lore: "카론의 배에는 늘 한 자리가 비어 있다. 당신을 위한 자리가.",
    lv: [
      {"cost": 5, "atk": 4, "hp": 6, "def": 1, "kw": ["vamp"], "atkPerGrave": {"per": 1, "cap": 3}, "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "addRes", "attr": "D", "v": 1}, {"op": "summonToken", "token": "tok_skeleton", "count": 1}], "text": "흡혈. 등장: 어둠 +1, 빈 칸에 해골(1/1) 1명 소환. 매 내 턴 시작 시 어둠 +1, 내 묘지의 크리처 1장당 공격력 +1 (최대 +3)."},
      {"cost": 6, "atk": 6, "hp": 8, "def": 1, "kw": ["vamp"], "atkPerGrave": {"per": 1, "cap": 4}, "turnRes": {"attr": "D", "v": 1}, "onEnemyDeath": {"res": 1}, "entry": [{"op": "addRes", "attr": "D", "v": 2}, {"op": "summonToken", "token": "tok_skeleton2", "count": 1}], "text": "흡혈. 등장: 어둠 +2, 빈 칸에 해골(2/2) 1명 소환. 매 내 턴 시작 시 어둠 +1, 내 묘지의 크리처 1장당 공격력 +1 (최대 +4). 적 크리처가 파괴될 때마다 어둠 +1."},
      {"cost": 7, "atk": 8, "hp": 11, "def": 2, "kw": ["vamp", "guard"], "atkPerGrave": {"per": 1, "cap": 5}, "turnRes": {"attr": "D", "v": 2}, "onEnemyDeath": {"res": 1, "heroDmg": 1}, "entry": [{"op": "addRes", "attr": "D", "v": 2}, {"op": "summonToken", "token": "tok_undead1", "count": 1}], "death": [{"op": "summonToken", "token": "tok_skeleton2", "count": 1}], "text": "수호, 흡혈. 등장: 어둠 +2, 빈 칸에 망자(3/3) 1명 소환. 매 내 턴 시작 시 어둠 +2, 내 묘지의 크리처 1장당 공격력 +1 (최대 +5). 적 크리처가 파괴될 때마다 어둠 +1, 상대 영웅에게 1 피해. 유언: 빈 칸에 해골(2/2) 1명 소환."}
    ]
  });
  C.push({
    id: 'd_skeleton_captain_malkor', name: '해골 기사단장: 말코르', attr: 'D', type: 'creature', rarity: 'legend', pack: 'V112',
    lore: "말코르가 검을 들면, 잊혀진 병사들이 다시 대열을 갖춘다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 5, "def": 1, "kw": ["guard", "reborn:3"], "entry": [{"op": "addRes", "attr": "D", "v": 1}, {"op": "summonToken", "token": "tok_skeleton", "count": 1}], "text": "수호, 부활 3. 등장: 어둠 +1, 빈 칸에 해골(1/1) 1명 소환."},
      {"cost": 5, "atk": 5, "hp": 7, "def": 1, "kw": ["guard", "reborn:4"], "onEnemyDeath": {"res": 1}, "entry": [{"op": "addRes", "attr": "D", "v": 1}, {"op": "summonToken", "token": "tok_skeleton2", "count": 1}], "text": "수호, 부활 4. 등장: 어둠 +1, 빈 칸에 해골(2/2) 1명 소환. 적 크리처가 파괴될 때마다 어둠 +1."},
      {"cost": 6, "atk": 7, "hp": 9, "def": 2, "kw": ["guard", "reborn:5"], "turnRes": {"attr": "D", "v": 1}, "onEnemyDeath": {"res": 1, "heroDmg": 1}, "entry": [{"op": "addRes", "attr": "D", "v": 2}, {"op": "summonToken", "token": "tok_skeleton2", "count": 1}], "death": [{"op": "summonToken", "token": "tok_skeleton", "count": 1}], "text": "수호, 부활 5. 등장: 어둠 +2, 빈 칸에 해골(2/2) 1명 소환. 매 내 턴 시작 시 어둠 +1. 적 크리처가 파괴될 때마다 어둠 +1, 상대 영웅에게 1 피해. 유언: 빈 칸에 해골(1/1) 1명 소환."}
    ]
  });
  C.push({
    id: 'd_shadow_executioner', name: '그림자 처형인', attr: 'D', type: 'creature', rarity: 'epic', pack: 'V112',
    lore: "그림자가 드리운 자리에는 이미 이름이 지워져 있다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 3, "def": 0, "kw": ["rush"], "onAttackMaxHpGrow": 1, "text": "속공. 공격할 때마다 최대 체력 +1."},
      {"cost": 4, "atk": 4, "hp": 5, "def": 0, "kw": ["rush", "pierce"], "onAttackMaxHpGrow": 1, "entry": [{"op": "addRes", "attr": "D", "v": 1}], "text": "속공, 관통. 등장: 어둠 +1. 공격할 때마다 최대 체력 +1."},
      {"cost": 5, "atk": 6, "hp": 7, "def": 1, "kw": ["rush", "pierce", "vamp"], "onAttackMaxHpGrow": 1, "turnAtkGrow": 1, "entry": [{"op": "addRes", "attr": "D", "v": 1}], "text": "속공, 관통, 흡혈. 등장: 어둠 +1. 매 내 턴 시작 시 공격력 +1. 공격할 때마다 최대 체력 +1."}
    ]
  });
  C.push({
    id: 'd_grave_bat_swarm', name: '무덤 박쥐 떼', attr: 'D', type: 'creature', rarity: 'rare', pack: 'V112',
    lore: "박쥐 한 마리는 귀엽지만, 떼가 되면 무덤이 열린다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 1, "def": 0, "kw": ["rush", "vamp"], "text": "속공, 흡혈."},
      {"cost": 3, "atk": 3, "hp": 2, "def": 0, "kw": ["rush", "vamp"], "death": [{"op": "summonToken", "token": "tok_skeleton", "count": 1}], "text": "속공, 흡혈. 유언: 빈 칸에 해골(1/1) 1명 소환."},
      {"cost": 4, "atk": 4, "hp": 3, "def": 0, "kw": ["rush", "vamp"], "death": [{"op": "summonToken", "token": "tok_skeleton2", "count": 1}], "text": "속공, 흡혈. 유언: 빈 칸에 해골(2/2) 1명 소환."}
    ]
  });
  C.push({
    id: 'd_skeleton_drifter', name: '해골 잡역부', attr: 'D', type: 'creature', rarity: 'common', pack: 'V112',
    lore: "죽어서도 일을 한다니, 참 부지런한 뼈다귀다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": [], "death": [{"op": "addRes", "attr": "D", "v": 1}], "text": "유언: 어둠 +1."},
      {"cost": 2, "atk": 2, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "D", "v": 1}], "death": [{"op": "addRes", "attr": "D", "v": 1}], "text": "등장: 어둠 +1. 유언: 어둠 +1."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "D", "v": 1}], "death": [{"op": "addRes", "attr": "D", "v": 2}], "text": "등장: 어둠 +1. 유언: 어둠 +2."}
    ]
  });
  C.push({
    id: 'd_undead_tide', name: '망자의 파도', attr: 'D', type: 'spell', rarity: 'legend', spellCat: '마법', castMode: '즉시', pack: 'V112',
    spellCats: ["광역", "공격"],
    lore: "파도가 빠져나간 자리에는 뼈만 남는다.",
    lv: [
      {"cost": 5, "target": "none", "eff": [{"op": "shadowBurst", "v": 2, "per": 1, "max": 4}, {"op": "summonToken", "token": "tok_skeleton", "count": 1}], "text": "모든 적 크리처에게 2 피해. 내 묘지의 크리처 1장당 피해 +1 (최대 +4). 빈 칸에 해골(1/1) 1명 소환."},
      {"cost": 6, "target": "none", "eff": [{"op": "shadowBurst", "v": 2, "per": 1, "max": 5}, {"op": "summonToken", "token": "tok_skeleton2", "count": 1}], "text": "모든 적 크리처에게 2 피해. 내 묘지의 크리처 1장당 피해 +1 (최대 +5). 빈 칸에 해골(2/2) 1명 소환."},
      {"cost": 7, "target": "none", "eff": [{"op": "shadowBurst", "v": 3, "per": 1, "max": 5}, {"op": "summonToken", "token": "tok_undead1", "count": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "모든 적 크리처에게 3 피해. 내 묘지의 크리처 1장당 피해 +1 (최대 +5). 빈 칸에 망자(3/3) 1명 소환, 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_rot_touch', name: '부패의 손길', attr: 'D', type: 'spell', rarity: 'epic', spellCat: '저주', castMode: '지정', pack: 'V112',
    spellCats: ["약화"],
    lore: "닿은 것은 삭고, 곁에 있던 것도 따라 삭는다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -1}, {"op": "poisonChosenEnemy", "v": 2}, {"op": "poisonAdjacentEnemies", "v": 1}], "text": "지정한 적 크리처 1명의 공격력 -1, 독 2 부여. 양옆 적 크리처에게 독 1 부여."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -2}, {"op": "poisonChosenEnemy", "v": 2}, {"op": "poisonAdjacentEnemies", "v": 1}], "text": "지정한 적 크리처 1명의 공격력 -2, 독 2 부여. 양옆 적 크리처에게 독 1 부여."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -2}, {"op": "poisonChosenEnemy", "v": 3}, {"op": "poisonAdjacentEnemies", "v": 2}], "text": "지정한 적 크리처 1명의 공격력 -2, 독 3 부여. 양옆 적 크리처에게 독 2 부여."}
    ]
  });
  C.push({
    id: 'd_whisper_fear', name: '공포의 속삭임', attr: 'D', type: 'spell', rarity: 'rare', spellCat: '약화', castMode: '지정', pack: 'V112',
    spellCats: ["약화"],
    lore: "가장 무서운 것은 어둠이 아니라, 어둠이 하는 말이다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -2}, {"op": "silenceChosenEnemy"}], "text": "지정한 적 크리처 1명의 공격력 -2, 잠재워 마비(침묵)시킨다."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -3}, {"op": "silenceChosenEnemy"}], "text": "지정한 적 크리처 1명의 공격력 -3, 잠재워 마비(침묵)시킨다."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "debuffChosenEnemy", "atk": -3}, {"op": "silenceChosenEnemy"}, {"op": "addRes", "attr": "D", "v": 1}], "text": "지정한 적 크리처 1명의 공격력 -3, 잠재워 마비(침묵)시킨다. 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_soul_reap', name: '영혼 수확', attr: 'D', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '지정', pack: 'V112',
    spellCats: ["공격", "자원"],
    lore: "베어 낸 영혼은 그대로 시전자의 양식이 된다.",
    lv: [
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "drainEnemyRes", "v": 1}], "text": "지정한 적 크리처 1명에게 4 피해. 상대 자원 -1."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 5}, {"op": "drainEnemyRes", "v": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "지정한 적 크리처 1명에게 5 피해. 상대 자원 -1, 어둠 +1."},
      {"cost": 5, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 7}, {"op": "drainEnemyRes", "v": 2}, {"op": "addRes", "attr": "D", "v": 1}], "text": "지정한 적 크리처 1명에게 7 피해. 상대 자원 -2, 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_bone_call', name: '뼈 부르기', attr: 'D', type: 'spell', rarity: 'common', spellCat: '저주', castMode: '즉시', pack: 'V112',
    spellCats: ["부활", "강화"],
    lore: "땅속에 잠든 뼈는 부르는 소리를 잊지 않는다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "summonToken", "token": "tok_skeleton", "count": 1}], "text": "빈 칸에 해골(1/1) 1명 소환."},
      {"cost": 3, "target": "none", "eff": [{"op": "summonToken", "token": "tok_skeleton2", "count": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "빈 칸에 해골(2/2) 1명 소환, 어둠 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "summonToken", "token": "tok_skeleton2", "count": 1}, {"op": "summonToken", "token": "tok_skeleton", "count": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "빈 칸에 해골(2/2) 1명과 해골(1/1) 1명 소환, 어둠 +1."}
    ]
  });
  // --- 자연(N) — 바람 성소의 대정령: 카일 · 독 늪의 대모: 미레아 · 바람칼 늑대 우두머리 · 약초 올빼미 · 숲의 아기 사슴 · 이끼 개구리 · 봄비의 축복 · 가시넝쿨 올가미 · 야생 열매 · 벌떼 습격 ---
  C.push({
    id: 'n_wind_sanctuary_spirit_kail', name: '바람 성소의 대정령: 카일', attr: 'N', type: 'creature', rarity: 'hero', pack: 'V112',
    lore: "카일의 날개가 한 번 펄럭이면, 산 하나의 바람이 방향을 바꾼다.",
    lv: [
      {"cost": 5, "atk": 4, "hp": 6, "def": 0, "kw": ["rush"], "turnRes": {"attr": "N", "v": 1}, "turnRandomEnemy": 1, "entry": [{"op": "addRes", "attr": "N", "v": 1}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "속공. 등장: 자연 +1, 무작위 적 크리처 1명에게 1 피해. 매 내 턴 시작 시 자연 +1, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 6, "atk": 5, "hp": 8, "def": 1, "kw": ["rush", "pierce"], "turnRes": {"attr": "N", "v": 1}, "turnRandomEnemy": 2, "entry": [{"op": "addRes", "attr": "N", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "속공, 관통. 등장: 자연 +2, 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 자연 +1, 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 7, "atk": 7, "hp": 10, "def": 1, "kw": ["rush", "pierce"], "turnRes": {"attr": "N", "v": 2}, "turnRandomEnemy": 2, "spellTrigger": {"res": 1, "dmgRandom": 1}, "entry": [{"op": "addRes", "attr": "N", "v": 2}, {"op": "dmgRandomEnemy", "v": 3, "n": 2}], "text": "속공, 관통. 등장: 자연 +2, 무작위 적 크리처 2명에게 3 피해. 매 내 턴 시작 시 자연 +2, 무작위 적 크리처 1명에게 2 피해. 내가 주문을 시전할 때마다 자연 +1, 무작위 적 크리처 1명에게 1 피해."}
    ]
  });
  C.push({
    id: 'n_swamp_matron_mirea', name: '독 늪의 대모: 미레아', attr: 'N', type: 'creature', rarity: 'legend', pack: 'V112',
    lore: "미레아의 늪에서 물을 마시려면, 먼저 늪에게 허락을 받아야 한다.",
    lv: [
      {"cost": 4, "atk": 2, "hp": 7, "def": 1, "kw": ["guard"], "poisonThorns": 1, "entry": [{"op": "poisonAllEnemy", "v": 1}, {"op": "addRes", "attr": "N", "v": 1}], "text": "수호. 등장: 모든 적 크리처에게 독 1 부여, 자연 +1. 피격 시 공격자에게 독 1 부여."},
      {"cost": 5, "atk": 3, "hp": 9, "def": 2, "kw": ["guard"], "poisonStrike": 1, "poisonThorns": 1, "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "poisonAllEnemy", "v": 1}, {"op": "addRes", "attr": "N", "v": 1}], "text": "수호. 등장: 모든 적 크리처에게 독 1 부여, 자연 +1. 매 내 턴 시작 시 자연 +1. 공격한 적 크리처에게 독 1 부여. 피격 시 공격자에게 독 1 부여."},
      {"cost": 6, "atk": 4, "hp": 12, "def": 2, "kw": ["guard", "mres:1"], "poisonStrike": 2, "poisonThorns": 2, "turnRes": {"attr": "N", "v": 1}, "turnHeal": 1, "entry": [{"op": "poisonAllEnemy", "v": 2}, {"op": "addRes", "attr": "N", "v": 2}], "text": "수호, 마법 내성 1. 등장: 모든 적 크리처에게 독 2 부여, 자연 +2. 매 내 턴 시작 시 자연 +1, 체력 1 회복. 공격한 적 크리처에게 독 2 부여. 피격 시 공격자에게 독 2 부여."}
    ]
  });
  C.push({
    id: 'n_windblade_wolf_alpha', name: '바람칼 늑대 우두머리', attr: 'N', type: 'creature', rarity: 'epic', pack: 'V112',
    lore: "바람보다 빠르게 달리는 늑대의 발톱은 두 번 번쩍인다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 3, "def": 0, "kw": ["rush"], "doubleStrike": true, "text": "속공, 2회 공격."},
      {"cost": 4, "atk": 3, "hp": 5, "def": 0, "kw": ["rush"], "doubleStrike": true, "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "속공, 2회 공격. 등장: 자연 +1."},
      {"cost": 5, "atk": 4, "hp": 7, "def": 1, "kw": ["rush", "pierce"], "doubleStrike": true, "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "속공, 관통, 2회 공격. 등장: 자연 +1."}
    ]
  });
  C.push({
    id: 'n_herb_owl', name: '약초 올빼미', attr: 'N', type: 'creature', rarity: 'rare', pack: 'V112',
    lore: "이 올빼미가 밤에 우는 곳에는 반드시 귀한 약초가 자란다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "def": 0, "kw": [], "entry": [{"op": "healHero", "v": 1}, {"op": "addRes", "attr": "N", "v": 1}], "text": "등장: 내 영웅 1 회복, 자연 +1."},
      {"cost": 3, "atk": 2, "hp": 5, "def": 0, "kw": [], "turnHealHero": 1, "entry": [{"op": "healHero", "v": 2}, {"op": "addRes", "attr": "N", "v": 1}], "text": "등장: 내 영웅 2 회복, 자연 +1. 매 내 턴 시작 시 내 영웅 1 회복."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 1, "kw": [], "turnHealHero": 1, "entry": [{"op": "healHero", "v": 3}, {"op": "addRes", "attr": "N", "v": 1}], "death": [{"op": "healAllAllyCreatures", "v": 2}], "text": "등장: 내 영웅 3 회복, 자연 +1. 매 내 턴 시작 시 내 영웅 1 회복. 유언: 내 크리처 모두 체력 2 회복."}
    ]
  });
  C.push({
    id: 'n_forest_fawn', name: '숲의 아기 사슴', attr: 'N', type: 'creature', rarity: 'common', pack: 'V112',
    lore: "아직 뿔도 없지만, 숲은 이미 이 아이의 편이다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 2, "def": 0, "kw": [], "death": [{"op": "addRes", "attr": "N", "v": 1}], "text": "유언: 자연 +1."},
      {"cost": 2, "atk": 1, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "N", "v": 1}], "death": [{"op": "healHero", "v": 1}], "text": "등장: 자연 +1. 유언: 내 영웅 1 회복."},
      {"cost": 2, "atk": 2, "hp": 5, "def": 0, "kw": [], "turnHealHero": 1, "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "등장: 자연 +1. 매 내 턴 시작 시 내 영웅 1 회복."}
    ]
  });
  C.push({
    id: 'n_moss_frog', name: '이끼 개구리', attr: 'N', type: 'creature', rarity: 'common', pack: 'V112',
    lore: "이끼가 끼면 끼울수록 늪과 친해진다.",
    lv: [
      {"cost": 1, "atk": 1, "hp": 3, "def": 0, "kw": ["guard", "regen:1"], "text": "수호, 재생 1."},
      {"cost": 2, "atk": 1, "hp": 4, "def": 1, "kw": ["guard", "regen:1"], "death": [{"op": "addRes", "attr": "N", "v": 1}], "text": "수호, 재생 1. 유언: 자연 +1."},
      {"cost": 3, "atk": 2, "hp": 6, "def": 1, "kw": ["guard", "regen:2"], "entry": [{"op": "addRes", "attr": "N", "v": 1}], "text": "수호, 재생 2. 등장: 자연 +1."}
    ]
  });
  C.push({
    id: 'n_spring_rain', name: '봄비의 축복', attr: 'N', type: 'spell', rarity: 'epic', spellCat: '강화', castMode: '즉시', pack: 'V112',
    spellCats: ["회복", "강화"],
    lore: "봄비는 소리 없이 내려 모두를 자라게 한다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 2}, {"op": "healHero", "v": 2}, {"op": "addRes", "attr": "N", "v": 1}], "text": "내 크리처 모두 체력 2 회복, 내 영웅 2 회복, 자연 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 3}, {"op": "healHero", "v": 3}, {"op": "addRes", "attr": "N", "v": 1}, {"op": "buffAllAlly", "atk": 0, "hp": 1}], "text": "내 크리처 모두 체력 3 회복·체력 +1, 내 영웅 3 회복, 자연 +1."},
      {"cost": 5, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 4}, {"op": "healHero", "v": 4}, {"op": "addRes", "attr": "N", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "내 크리처 모두 체력 4 회복·+1/+1, 내 영웅 4 회복, 자연 +2."}
    ]
  });
  C.push({
    id: 'n_thorn_lasso', name: '가시넝쿨 올가미', attr: 'N', type: 'spell', rarity: 'rare', spellCat: '마법', castMode: '지정', pack: 'V112',
    spellCats: ["약화", "공격"],
    lore: "한 번 감기면 풀려날수록 더 깊이 박힌다.",
    lv: [
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 1}, {"op": "poisonChosenEnemy", "v": 2}, {"op": "poisonAdjacentEnemies", "v": 1}], "text": "지정한 적 크리처 1명에게 1 피해, 독 2 부여. 양옆 적 크리처에게 독 1 부여."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2}, {"op": "poisonChosenEnemy", "v": 3}, {"op": "poisonAdjacentEnemies", "v": 1}], "text": "지정한 적 크리처 1명에게 2 피해, 독 3 부여. 양옆 적 크리처에게 독 1 부여."},
      {"cost": 4, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}, {"op": "poisonChosenEnemy", "v": 3}, {"op": "poisonAdjacentEnemies", "v": 2}, {"op": "silenceChosenEnemy"}], "text": "지정한 적 크리처 1명에게 3 피해, 독 3 부여, 잠재워 마비(침묵)시킨다. 양옆 적 크리처에게 독 2 부여."}
    ]
  });
  C.push({
    id: 'n_wild_berry', name: '야생 열매', attr: 'N', type: 'spell', rarity: 'common', spellCat: '강화', castMode: '즉시', pack: 'V112',
    spellCats: ["회복"],
    lore: "배고픈 모험가에게 숲의 열매는 귀한 보약이다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "healHero", "v": 2}, {"op": "healAllAllyCreatures", "v": 1}], "text": "내 영웅 2 회복. 내 크리처 모두 체력 1 회복."},
      {"cost": 2, "target": "none", "eff": [{"op": "healHero", "v": 3}, {"op": "healAllAllyCreatures", "v": 1}], "text": "내 영웅 3 회복. 내 크리처 모두 체력 1 회복."},
      {"cost": 2, "target": "none", "eff": [{"op": "healHero", "v": 3}, {"op": "healAllAllyCreatures", "v": 2}, {"op": "addRes", "attr": "N", "v": 1}], "text": "내 영웅 3 회복. 내 크리처 모두 체력 2 회복. 자연 +1."}
    ]
  });
  C.push({
    id: 'n_bee_swarm', name: '벌떼 습격', attr: 'N', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '지정', pack: 'V112',
    spellCats: ["공격"],
    lore: "벌집을 건드린 자는 꿀 대신 침을 맛본다.",
    lv: [
      {"cost": 1, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 1}, {"op": "poisonChosenEnemy", "v": 1}], "text": "지정한 적 크리처 1명에게 1 피해, 독 1 부여."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2}, {"op": "poisonChosenEnemy", "v": 1}], "text": "지정한 적 크리처 1명에게 2 피해, 독 1 부여."},
      {"cost": 3, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}, {"op": "poisonChosenEnemy", "v": 2}], "text": "지정한 적 크리처 1명에게 3 피해, 독 2 부여."}
    ]
  });
  // ============ 🃏 v113 최종 22장 (978 → 1,000장 · 1,000 / 1,000 대완주 · 2D 마비노기 애니풍) ============
  // 구성: 오리지널 22장(G5·M5·L4·D4·N4) — 속성별 신화 1장씩 피날레 상징 · 원작 위키 잔여 0
  // 희귀도: 신화 5 · 전설 4 · 영웅급 5 · 희귀 4 · 일반 4 · 크리처 14 + 주문 8 · 전체 데이터는 work/v113_art/v113_cards_22.json
  // 신규 엔진 훅·토큰 0 — 기존 op 12종 + 기존 패시브 훅(atkPerGrave·attackBuff·healBuff·onEnemyDeath·spellReflect·spellTrigger·thorns·turnHealAllAlly·turnHealHero·turnRes) + 기존 토큰(없음)만 사용 · 매복/필드결계 0
  // 🎉 1,000 / 1,000장 대완주 (978 + 22 = 1,000장)
  // --- 골드(G) — 대관식의 황금왕: 아우룸 · 황금 행렬 단장: 루멘 · 미다스의 황금 창고 · 반짝이는 고블린 결투사 · 동전 던지기의 행운 ---
  C.push({
    id: 'g_coronation_king_aurum', name: '대관식의 황금왕: 아우룸', attr: 'G', type: 'creature', rarity: 'hero', pack: 'V113',
    lore: "아우룸의 대관식 날, 에린의 모든 금화가 한 번에 울렸다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 5, "def": 1, "kw": ["rush"], "turnRes": {"attr": "G", "v": 1}, "attackBuff": {"atk": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "속공. 등장: 골드 +2, 내 크리처 모두 공격력 +1. 공격할 때마다 다른 아군 크리처 공격력 +1. 매 내 턴 시작 시 골드 +1."},
      {"cost": 5, "atk": 5, "hp": 7, "def": 1, "kw": ["rush"], "turnRes": {"attr": "G", "v": 1}, "attackBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "속공. 등장: 골드 +2, 무작위 적 크리처 1명에게 2 피해, 내 크리처 모두 +1/+1. 공격할 때마다 다른 아군 크리처 +1/+1. 매 내 턴 시작 시 골드 +1."},
      {"cost": 6, "atk": 7, "hp": 10, "def": 2, "kw": ["rush", "pierce"], "turnRes": {"attr": "G", "v": 2}, "attackBuff": {"atk": 2, "hp": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 3}, {"op": "dmgRandomEnemy", "v": 2, "n": 2}, {"op": "buffAllAlly", "atk": 2, "hp": 1}], "death": [{"op": "addRes", "attr": "G", "v": 2}], "text": "속공, 관통. 등장: 골드 +3, 무작위 적 크리처 2명에게 2 피해, 내 크리처 모두 공격력 +2·체력 +1. 공격할 때마다 다른 아군 크리처 공격력 +2·체력 +1. 매 내 턴 시작 시 골드 +2. 유언: 골드 +2."}
    ]
  });
  C.push({
    id: 'g_parade_marshal_lumen', name: '황금 행렬 단장: 루멘', attr: 'G', type: 'creature', rarity: 'legend', pack: 'V113',
    lore: "루멘이 지휘봉을 들면, 거리 전체가 황금빛 물결이 된다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 5, "def": 0, "kw": ["rush"], "onEnemyDeath": {"res": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "속공. 등장: 골드 +2, 내 크리처 모두 공격력 +1. 적 크리처가 죽을 때마다 골드 +1."},
      {"cost": 5, "atk": 4, "hp": 7, "def": 1, "kw": ["rush"], "turnRes": {"attr": "G", "v": 1}, "onEnemyDeath": {"res": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "속공. 등장: 골드 +2, 내 크리처 모두 +1/+1. 적 크리처가 죽을 때마다 골드 +1. 매 내 턴 시작 시 골드 +1."},
      {"cost": 6, "atk": 6, "hp": 9, "def": 1, "kw": ["rush", "pierce"], "turnRes": {"attr": "G", "v": 1}, "onEnemyDeath": {"res": 2}, "entry": [{"op": "addRes", "attr": "G", "v": 3}, {"op": "buffAllAlly", "atk": 2, "hp": 1}], "death": [{"op": "addRes", "attr": "G", "v": 2}], "text": "속공, 관통. 등장: 골드 +3, 내 크리처 모두 공격력 +2·체력 +1. 적 크리처가 죽을 때마다 골드 +2. 매 내 턴 시작 시 골드 +1. 유언: 골드 +2."}
    ]
  });
  C.push({
    id: 'g_midas_treasury', name: '미다스의 황금 창고', attr: 'G', type: 'spell', rarity: 'epic', spellCat: '강화', castMode: '즉시', pack: 'V113',
    spellCats: ["자원", "강화"],
    lore: "문을 연 자에게는 황금이, 문을 지키려는 자에게는 반짝임만 남는다.",
    lv: [
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 1}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "골드 +1. 내 크리처 모두 공격력 +1."},
      {"cost": 3, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "골드 +2. 내 크리처 모두 +1/+1."},
      {"cost": 4, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 3}, {"op": "buffAllAlly", "atk": 2, "hp": 1}, {"op": "nextTurnRes", "attr": "G", "v": 2}], "text": "골드 +3. 내 크리처 모두 공격력 +2·체력 +1. 다음 내 턴 시작 시 골드 +2."}
    ]
  });
  C.push({
    id: 'g_glittering_goblin_duelist', name: '반짝이는 고블린 결투사', attr: 'G', type: 'creature', rarity: 'rare', pack: 'V113',
    lore: "고블린은 금화보다 반짝이는 승리 순간을 더 좋아한다.",
    lv: [
      {"cost": 2, "atk": 2, "hp": 2, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 골드 +1."},
      {"cost": 3, "atk": 3, "hp": 4, "def": 0, "kw": [], "attackBuff": {"atk": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 1}], "text": "등장: 골드 +1. 공격할 때마다 다른 아군 크리처 공격력 +1."},
      {"cost": 4, "atk": 4, "hp": 6, "def": 0, "kw": ["rush"], "attackBuff": {"atk": 1, "hp": 1}, "entry": [{"op": "addRes", "attr": "G", "v": 2}], "text": "속공. 등장: 골드 +2. 공격할 때마다 다른 아군 크리처 +1/+1."}
    ]
  });
  C.push({
    id: 'g_coin_flip_fortune', name: '동전 던지기의 행운', attr: 'G', type: 'spell', rarity: 'common', spellCat: '강화', castMode: '즉시', pack: 'V113',
    spellCats: ["자원", "강화"],
    lore: "동전이 앞면으로 떨어지면, 오늘만은 운이 편들어 준다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 1}, {"op": "buffRandomAlly", "atk": 1, "hp": 0, "n": 1}], "text": "골드 +1. 내 크리처 1명 공격력 +1."},
      {"cost": 2, "target": "none", "eff": [{"op": "nextTurnRes", "attr": "G", "v": 2}, {"op": "buffRandomAlly", "atk": 1, "hp": 1, "n": 1}], "text": "다음 내 턴 시작 시 골드 +2. 내 크리처 1명 +1/+1."},
      {"cost": 2, "target": "none", "eff": [{"op": "addRes", "attr": "G", "v": 2}, {"op": "buffRandomAlly", "atk": 2, "hp": 1, "n": 1}], "text": "골드 +2. 내 크리처 1명 공격력 +2·체력 +1."}
    ]
  });
  // --- 마나(M) — 천공의 대현자: 셀린 · 천공의 대법진 · 별실 직조사: 리라 · 성도 지도 견습생 · 마나 별조각 ---
  C.push({
    id: 'm_celestial_sage_celine', name: '천공의 대현자: 셀린', attr: 'M', type: 'creature', rarity: 'hero', pack: 'V113',
    lore: "셀린이 지팡이를 한 번 짚을 때마다 밤하늘에 별이 하나씩 늘어난다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 5, "def": 1, "kw": ["mres:1"], "spellTrigger": {"res": 1, "dmgRandom": 1}, "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "마법 내성 1. 등장: 마나 +1, 무작위 적 크리처 1명에게 2 피해. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 1 피해. 매 내 턴 시작 시 마나 +1."},
      {"cost": 5, "atk": 4, "hp": 7, "def": 1, "kw": ["mres:1"], "spellTrigger": {"res": 1, "dmgRandom": 1}, "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}, {"op": "healHero", "v": 2}], "text": "마법 내성 1. 등장: 마나 +2, 무작위 적 크리처 1명에게 2 피해, 내 영웅 2 회복. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 1 피해. 매 내 턴 시작 시 마나 +1."},
      {"cost": 6, "atk": 6, "hp": 9, "def": 2, "kw": ["mres:2"], "spellTrigger": {"res": 2, "dmgRandom": 2}, "turnRes": {"attr": "M", "v": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "dmgRandomEnemy", "v": 3, "n": 2}, {"op": "healHero", "v": 3}], "text": "마법 내성 2. 등장: 마나 +2, 무작위 적 크리처 2명에게 3 피해, 내 영웅 3 회복. 내가 주문을 시전할 때마다 마나 +2, 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 마나 +2."}
    ]
  });
  C.push({
    id: 'm_celestial_grand_circle', name: '천공의 대법진', attr: 'M', type: 'spell', rarity: 'legend', spellCat: '마법', castMode: '즉시', pack: 'V113',
    spellCats: ["광역", "공격"],
    lore: "하늘의 별들이 하나의 원을 그릴 때, 대지는 잠시 숨을 멈춘다.",
    lv: [
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "addRes", "attr": "M", "v": 1}], "text": "모든 적 크리처에게 2 피해. 마나 +1."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "addRes", "attr": "M", "v": 2}, {"op": "nextTurnRes", "attr": "M", "v": 1}], "text": "모든 적 크리처에게 3 피해. 마나 +2. 다음 내 턴 시작 시 마나 +1."},
      {"cost": 7, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}, {"op": "dmgEnemyHero", "v": 2}, {"op": "addRes", "attr": "M", "v": 2}, {"op": "nextTurnRes", "attr": "M", "v": 1}], "text": "모든 적 크리처에게 4 피해, 적 영웅에게 2 피해. 마나 +2. 다음 내 턴 시작 시 마나 +1."}
    ]
  });
  C.push({
    id: 'm_starweave_weaver_lira', name: '별실 직조사: 리라', attr: 'M', type: 'creature', rarity: 'epic', pack: 'V113',
    lore: "리라의 직물에는 별의 이름이 한 땀씩 새겨진다.",
    lv: [
      {"cost": 3, "atk": 2, "hp": 4, "def": 0, "kw": [], "spellTrigger": {"res": 0, "dmgRandom": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": ["mres:1"], "spellTrigger": {"res": 0, "dmgRandom": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 1}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "마법 내성 1. 등장: 마나 +1, 무작위 적 크리처 1명에게 1 피해. 내가 주문을 시전할 때마다 무작위 적 크리처 1명에게 2 피해."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": ["mres:1"], "spellTrigger": {"res": 1, "dmgRandom": 2}, "entry": [{"op": "addRes", "attr": "M", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "마법 내성 1. 등장: 마나 +2, 무작위 적 크리처 1명에게 2 피해. 내가 주문을 시전할 때마다 마나 +1, 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  C.push({
    id: 'm_starchart_apprentice', name: '성도 지도 견습생', attr: 'M', type: 'creature', rarity: 'rare', pack: 'V113',
    lore: "지도에 없는 별을 찾아내는 것이 견습생의 첫 번째 숙제다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 3, "def": 0, "kw": [], "spellTrigger": {"res": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 내가 주문을 시전할 때마다 마나 +1."},
      {"cost": 3, "atk": 2, "hp": 5, "def": 0, "kw": [], "spellTrigger": {"res": 1}, "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 1}], "text": "등장: 마나 +1. 내가 주문을 시전할 때마다 마나 +1. 매 내 턴 시작 시 마나 +1."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 1, "kw": ["mres:1"], "spellTrigger": {"res": 1}, "turnRes": {"attr": "M", "v": 1}, "entry": [{"op": "addRes", "attr": "M", "v": 2}], "text": "마법 내성 1. 등장: 마나 +2. 내가 주문을 시전할 때마다 마나 +1. 매 내 턴 시작 시 마나 +1."}
    ]
  });
  C.push({
    id: 'm_mana_star_shard', name: '마나 별조각', attr: 'M', type: 'spell', rarity: 'common', spellCat: '마법', castMode: '지정', pack: 'V113',
    spellCats: ["공격", "자원"],
    lore: "별이 부서진 조각은 아직 마나를 품고 있다.",
    lv: [
      {"cost": 1, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 2}], "text": "지정한 적 크리처 1명에게 2 피해."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 3}, {"op": "addRes", "attr": "M", "v": 1}], "text": "지정한 적 크리처 1명에게 3 피해. 마나 +1."},
      {"cost": 2, "target": "enemyCreature", "eff": [{"op": "dmgChosen", "v": 4}, {"op": "addRes", "attr": "M", "v": 1}], "text": "지정한 적 크리처 1명에게 4 피해. 마나 +1."}
    ]
  });
  // --- 빛(L) — 새벽의 주권자: 아우리엘 · 천상 합창단 지휘자: 하리엘 · 빛의 서약 기사: 티에르 · 촛불의 서약 ---
  C.push({
    id: 'l_dawn_sovereign_auriel', name: '새벽의 주권자: 아우리엘', attr: 'L', type: 'creature', rarity: 'hero', pack: 'V113',
    lore: "아우리엘이 눈을 뜨면, 그날의 새벽은 한결같이 길게 이어진다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": ["guard"], "healBuff": {"atk": 1, "hp": 1}, "turnHealHero": 1, "entry": [{"op": "healHero", "v": 4}, {"op": "addRes", "attr": "L", "v": 1}, {"op": "healAllAllyCreatures", "v": 1}], "text": "수호. 등장: 내 영웅 4 회복, 빛 +1, 내 크리처 모두 체력 1 회복. 매 내 턴 시작 시 내 영웅 1 회복. 치유(회복)될 때마다 공격력 +1, 체력 +1."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": ["guard", "mres:1"], "healBuff": {"atk": 1, "hp": 1}, "turnHealHero": 2, "entry": [{"op": "healHero", "v": 5}, {"op": "addRes", "attr": "L", "v": 2}, {"op": "healAllAllyCreatures", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "수호, 마법 내성 1. 등장: 내 영웅 5 회복, 빛 +2, 내 크리처 모두 체력 2 회복·공격력 +1. 매 내 턴 시작 시 내 영웅 2 회복. 치유(회복)될 때마다 공격력 +1, 체력 +1."},
      {"cost": 6, "atk": 6, "hp": 11, "def": 2, "kw": ["guard", "mres:2"], "healBuff": {"atk": 1, "hp": 2}, "turnHealHero": 2, "turnHealAllAlly": 1, "entry": [{"op": "healHero", "v": 6}, {"op": "addRes", "attr": "L", "v": 2}, {"op": "healAllAllyCreatures", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 1}], "text": "수호, 마법 내성 2. 등장: 내 영웅 6 회복, 빛 +2, 내 크리처 모두 체력 2 회복·+1/+1. 매 내 턴 시작 시 내 영웅 2 회복, 내 크리처 모두 체력 1 회복. 치유(회복)될 때마다 공격력 +1, 체력 +2."}
    ]
  });
  C.push({
    id: 'l_choir_conductor_hariel', name: '천상 합창단 지휘자: 하리엘', attr: 'L', type: 'creature', rarity: 'legend', pack: 'V113',
    lore: "하리엘의 지휘봉이 빛나면, 상처 입은 이들의 노래가 다시 시작된다.",
    lv: [
      {"cost": 4, "atk": 2, "hp": 6, "def": 1, "kw": [], "healBuff": {"atk": 1, "hp": 1}, "turnHealAllAlly": 1, "entry": [{"op": "healHero", "v": 3}, {"op": "addRes", "attr": "L", "v": 1}, {"op": "healAllAllyCreatures", "v": 2}], "text": "등장: 내 영웅 3 회복, 빛 +1, 내 크리처 모두 체력 2 회복. 매 내 턴 시작 시 내 크리처 모두 체력 1 회복. 내 크리처가 치유(회복)될 때마다 그 크리처 공격력 +1, 체력 +1."},
      {"cost": 5, "atk": 3, "hp": 8, "def": 1, "kw": ["mres:1"], "healBuff": {"atk": 1, "hp": 1}, "turnHealAllAlly": 1, "turnHealHero": 1, "entry": [{"op": "healHero", "v": 4}, {"op": "addRes", "attr": "L", "v": 1}, {"op": "healAllAllyCreatures", "v": 3}], "text": "마법 내성 1. 등장: 내 영웅 4 회복, 빛 +1, 내 크리처 모두 체력 3 회복. 매 내 턴 시작 시 내 영웅 1 회복, 내 크리처 모두 체력 1 회복. 내 크리처가 치유(회복)될 때마다 그 크리처 공격력 +1, 체력 +1."},
      {"cost": 6, "atk": 5, "hp": 10, "def": 2, "kw": ["mres:2"], "healBuff": {"atk": 1, "hp": 2}, "turnHealAllAlly": 2, "turnHealHero": 2, "entry": [{"op": "healHero", "v": 5}, {"op": "addRes", "attr": "L", "v": 2}, {"op": "healAllAllyCreatures", "v": 3}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "text": "마법 내성 2. 등장: 내 영웅 5 회복, 빛 +2, 내 크리처 모두 체력 3 회복·공격력 +1. 매 내 턴 시작 시 내 영웅 2 회복, 내 크리처 모두 체력 2 회복. 내 크리처가 치유(회복)될 때마다 그 크리처 공격력 +1, 체력 +2."}
    ]
  });
  C.push({
    id: 'l_oathblade_squire_tierre', name: '빛의 서약 기사: 티에르', attr: 'L', type: 'creature', rarity: 'epic', pack: 'V113',
    lore: "티에르의 서약은 한 문장이다. \"여기서 물러나지 않는다.\"",
    lv: [
      {"cost": 3, "atk": 2, "hp": 5, "def": 1, "kw": ["guard"], "spellReflect": 2, "entry": [{"op": "healHero", "v": 2}], "text": "수호. 등장: 내 영웅 2 회복. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 2 피해."},
      {"cost": 4, "atk": 3, "hp": 7, "def": 1, "kw": ["guard", "rush"], "spellReflect": 2, "thorns": 1, "entry": [{"op": "healHero", "v": 3}, {"op": "addRes", "attr": "L", "v": 1}], "text": "수호, 속공. 등장: 내 영웅 3 회복, 빛 +1. 가시: 공격받을 때 공격자에게 1 피해. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 2 피해."},
      {"cost": 5, "atk": 5, "hp": 9, "def": 2, "kw": ["guard", "rush"], "spellReflect": 3, "thorns": 1, "entry": [{"op": "healHero", "v": 4}, {"op": "addRes", "attr": "L", "v": 1}, {"op": "buffAllAlly", "atk": 0, "hp": 0, "def": 1}], "text": "수호, 속공. 등장: 내 영웅 4 회복, 빛 +1, 내 크리처 모두 방어 +1. 가시: 공격받을 때 공격자에게 1 피해. 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 3 피해."}
    ]
  });
  C.push({
    id: 'l_candle_vow', name: '촛불의 서약', attr: 'L', type: 'spell', rarity: 'common', spellCat: '강화', castMode: '지정', pack: 'V113',
    spellCats: ["회복", "강화"],
    lore: "작은 촛불 하나면 어두운 밤을 버틸 수 있다.",
    lv: [
      {"cost": 1, "target": "allyCreature", "eff": [{"op": "healChosenAlly", "v": 3}, {"op": "healHero", "v": 1}], "text": "지정한 아군 크리처 체력 3 회복. 내 영웅 1 회복."},
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "healChosenAlly", "v": 4}, {"op": "healHero", "v": 2}, {"op": "addRes", "attr": "L", "v": 1}], "text": "지정한 아군 크리처 체력 4 회복. 내 영웅 2 회복, 빛 +1."},
      {"cost": 2, "target": "allyCreature", "eff": [{"op": "healChosenAlly", "v": 5}, {"op": "healHero", "v": 2}, {"op": "healAllAllyCreatures", "v": 1}], "text": "지정한 아군 크리처 체력 5 회복. 내 영웅 2 회복, 내 크리처 모두 체력 1 회복."}
    ]
  });
  // --- 어둠(D) — 심연의 옥좌: 닉스 · 영원한 밤의 진혼곡 · 그림자 궁정의 광대: 모르트 · 창백한 등불지기 ---
  C.push({
    id: 'd_abyss_throne_nix', name: '심연의 옥좌: 닉스', attr: 'D', type: 'creature', rarity: 'hero', pack: 'V113',
    lore: "닉스가 옥좌에 앉아 있는 동안, 심연은 결코 잠들지 않는다.",
    lv: [
      {"cost": 5, "atk": 4, "hp": 6, "def": 1, "kw": ["vamp"], "atkPerGrave": {"per": 1, "cap": 3}, "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "addRes", "attr": "D", "v": 1}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "흡혈. 등장: 어둠 +1, 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 어둠 +1. 묘지의 크리처 1장당 공격력 +1(최대 +3)."},
      {"cost": 6, "atk": 6, "hp": 8, "def": 1, "kw": ["vamp", "guard"], "atkPerGrave": {"per": 1, "cap": 4}, "turnRes": {"attr": "D", "v": 1}, "entry": [{"op": "addRes", "attr": "D", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "흡혈, 수호. 등장: 어둠 +2, 무작위 적 크리처 1명에게 2 피해. 매 내 턴 시작 시 어둠 +1. 묘지의 크리처 1장당 공격력 +1(최대 +4)."},
      {"cost": 7, "atk": 8, "hp": 11, "def": 2, "kw": ["vamp", "guard", "mres:1"], "atkPerGrave": {"per": 1, "cap": 5}, "turnRes": {"attr": "D", "v": 2}, "entry": [{"op": "addRes", "attr": "D", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 2}], "death": [{"op": "addRes", "attr": "D", "v": 1}], "text": "흡혈, 수호, 마법 내성 1. 등장: 어둠 +2, 무작위 적 크리처 2명에게 2 피해. 매 내 턴 시작 시 어둠 +2. 묘지의 크리처 1장당 공격력 +1(최대 +5). 유언: 어둠 +1."}
    ]
  });
  C.push({
    id: 'd_eternal_night_requiem', name: '영원한 밤의 진혼곡', attr: 'D', type: 'spell', rarity: 'legend', spellCat: '저주', castMode: '즉시', pack: 'V113',
    spellCats: ["광역", "약화", "공격"],
    lore: "진혼곡의 마지막 음이 울리면, 밤은 영원해진다.",
    lv: [
      {"cost": 5, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 2}, {"op": "poisonAllEnemy", "v": 1}, {"op": "addRes", "attr": "D", "v": 1}], "text": "모든 적 크리처에게 2 피해, 독 1 부여. 어둠 +1."},
      {"cost": 6, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 3}, {"op": "poisonAllEnemy", "v": 1}, {"op": "addRes", "attr": "D", "v": 2}], "text": "모든 적 크리처에게 3 피해, 독 1 부여. 어둠 +2."},
      {"cost": 7, "target": "none", "eff": [{"op": "dmgAllEnemy", "v": 4}, {"op": "poisonAllEnemy", "v": 2}, {"op": "dmgEnemyHero", "v": 2}, {"op": "addRes", "attr": "D", "v": 2}], "text": "모든 적 크리처에게 4 피해, 독 2 부여, 적 영웅에게 2 피해. 어둠 +2."}
    ]
  });
  C.push({
    id: 'd_shadow_court_jester_mort', name: '그림자 궁정의 광대: 모르트', attr: 'D', type: 'creature', rarity: 'epic', pack: 'V113',
    lore: "모르트의 웃음소리가 들리면, 궁정의 그림자가 하나 둘 줄어든다.",
    lv: [
      {"cost": 3, "atk": 3, "hp": 3, "def": 0, "kw": ["rush"], "onEnemyDeath": {"res": 1}, "entry": [{"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "속공. 등장: 무작위 적 크리처 1명에게 1 피해. 적 크리처가 죽을 때마다 어둠 +1."},
      {"cost": 4, "atk": 4, "hp": 5, "def": 0, "kw": ["rush"], "onEnemyDeath": {"res": 1, "heroDmg": 1}, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "속공. 등장: 무작위 적 크리처 1명에게 2 피해. 적 크리처가 죽을 때마다 어둠 +1, 적 영웅에게 1 피해."},
      {"cost": 5, "atk": 6, "hp": 7, "def": 1, "kw": ["rush", "pierce"], "onEnemyDeath": {"res": 2, "heroDmg": 1}, "entry": [{"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "속공, 관통. 등장: 무작위 적 크리처 1명에게 2 피해. 적 크리처가 죽을 때마다 어둠 +2, 적 영웅에게 1 피해."}
    ]
  });
  C.push({
    id: 'd_pale_lantern_keeper', name: '창백한 등불지기', attr: 'D', type: 'creature', rarity: 'rare', pack: 'V113',
    lore: "등불이 꺼지지 않는 한, 망자들은 길을 잃지 않는다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 4, "def": 0, "kw": [], "entry": [{"op": "addRes", "attr": "D", "v": 1}], "death": [{"op": "addRes", "attr": "D", "v": 1}], "text": "등장: 어둠 +1. 유언: 어둠 +1."},
      {"cost": 3, "atk": 2, "hp": 6, "def": 1, "kw": ["guard"], "entry": [{"op": "addRes", "attr": "D", "v": 1}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "death": [{"op": "addRes", "attr": "D", "v": 1}, {"op": "dmgRandomEnemy", "v": 1, "n": 1}], "text": "수호. 등장: 어둠 +1, 무작위 적 크리처 1명에게 1 피해. 유언: 어둠 +1, 무작위 적 크리처 1명에게 1 피해."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 1, "kw": ["guard", "vamp"], "entry": [{"op": "addRes", "attr": "D", "v": 2}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "death": [{"op": "addRes", "attr": "D", "v": 1}, {"op": "dmgRandomEnemy", "v": 2, "n": 1}], "text": "수호, 흡혈. 등장: 어둠 +2, 무작위 적 크리처 1명에게 2 피해. 유언: 어둠 +1, 무작위 적 크리처 1명에게 2 피해."}
    ]
  });
  // --- 자연(N) — 세계수의 어머니: 에덴 · 봄의 각성 · 가시덤불 파수꾼 · 반딧불 숲의 기도 ---
  C.push({
    id: 'n_worldtree_mother_eden', name: '세계수의 어머니: 에덴', attr: 'N', type: 'creature', rarity: 'hero', pack: 'V113',
    lore: "에덴의 가지가 흔들리면, 에린 땅 곳곳에서 새순이 돋아난다.",
    lv: [
      {"cost": 4, "atk": 3, "hp": 6, "def": 1, "kw": ["guard", "regen:1"], "turnHealAllAlly": 1, "entry": [{"op": "addRes", "attr": "N", "v": 1}, {"op": "healAllAllyCreatures", "v": 2}], "text": "수호, 재생 1. 등장: 자연 +1, 내 크리처 모두 체력 2 회복. 매 내 턴 시작 시 내 크리처 모두 체력 1 회복."},
      {"cost": 5, "atk": 4, "hp": 8, "def": 1, "kw": ["guard", "regen:2"], "turnHealAllAlly": 1, "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "addRes", "attr": "N", "v": 2}, {"op": "healAllAllyCreatures", "v": 3}, {"op": "healHero", "v": 1}], "text": "수호, 재생 2. 등장: 자연 +2, 내 크리처 모두 체력 3 회복, 내 영웅 1 회복. 매 내 턴 시작 시 내 크리처 모두 체력 1 회복, 자연 +1."},
      {"cost": 6, "atk": 6, "hp": 10, "def": 2, "kw": ["guard", "regen:2"], "turnHealAllAlly": 2, "turnRes": {"attr": "N", "v": 1}, "entry": [{"op": "addRes", "attr": "N", "v": 2}, {"op": "healAllAllyCreatures", "v": 4}, {"op": "healHero", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 0}], "death": [{"op": "healAllAllyCreatures", "v": 2}], "text": "수호, 재생 2. 등장: 자연 +2, 내 크리처 모두 체력 4 회복, 내 영웅 2 회복, 내 크리처 모두 공격력 +1. 매 내 턴 시작 시 내 크리처 모두 체력 2 회복, 자연 +1. 유언: 내 크리처 모두 체력 2 회복."}
    ]
  });
  C.push({
    id: 'n_spring_awakening', name: '봄의 각성', attr: 'N', type: 'spell', rarity: 'epic', spellCat: '강화', castMode: '즉시', pack: 'V113',
    spellCats: ["회복", "강화"],
    lore: "봄은 언제나 가장 조용한 땅에서 가장 크게 움직인다.",
    lv: [
      {"cost": 3, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 2}, {"op": "buffAllAlly", "atk": 1, "hp": 0}, {"op": "addRes", "attr": "N", "v": 1}], "text": "내 크리처 모두 체력 2 회복, 공격력 +1. 자연 +1."},
      {"cost": 4, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 3}, {"op": "buffAllAlly", "atk": 1, "hp": 1}, {"op": "addRes", "attr": "N", "v": 1}, {"op": "nextTurnRes", "attr": "N", "v": 1}], "text": "내 크리처 모두 체력 3 회복, +1/+1. 자연 +1. 다음 내 턴 시작 시 자연 +1."},
      {"cost": 5, "target": "none", "eff": [{"op": "healAllAllyCreatures", "v": 4}, {"op": "buffAllAlly", "atk": 2, "hp": 1}, {"op": "addRes", "attr": "N", "v": 2}, {"op": "nextTurnRes", "attr": "N", "v": 1}], "text": "내 크리처 모두 체력 4 회복, 공격력 +2·체력 +1. 자연 +2. 다음 내 턴 시작 시 자연 +1."}
    ]
  });
  C.push({
    id: 'n_briar_warden', name: '가시덤불 파수꾼', attr: 'N', type: 'creature', rarity: 'rare', pack: 'V113',
    lore: "숲은 길을 알려 주지 않는다. 다만 막아설 뿐이다.",
    lv: [
      {"cost": 2, "atk": 1, "hp": 4, "def": 1, "kw": ["guard"], "thorns": 1, "text": "수호. 가시: 공격받을 때 공격자에게 1 피해."},
      {"cost": 3, "atk": 2, "hp": 6, "def": 1, "kw": ["guard"], "thorns": 1, "entry": [{"op": "healAllAllyCreatures", "v": 1}], "text": "수호. 등장: 내 크리처 모두 체력 1 회복. 가시: 공격받을 때 공격자에게 1 피해."},
      {"cost": 4, "atk": 3, "hp": 8, "def": 2, "kw": ["guard"], "thorns": 2, "entry": [{"op": "healAllAllyCreatures", "v": 2}, {"op": "addRes", "attr": "N", "v": 1}], "text": "수호. 등장: 내 크리처 모두 체력 2 회복, 자연 +1. 가시: 공격받을 때 공격자에게 2 피해."}
    ]
  });
  C.push({
    id: 'n_firefly_grove_prayer', name: '반딧불 숲의 기도', attr: 'N', type: 'spell', rarity: 'common', spellCat: '강화', castMode: '즉시', pack: 'V113',
    spellCats: ["회복"],
    lore: "반딧불이 모여드는 곳에, 지친 이의 잠자리가 마련된다.",
    lv: [
      {"cost": 1, "target": "none", "eff": [{"op": "healHero", "v": 1}, {"op": "healAllAllyCreatures", "v": 1}], "text": "내 영웅 1 회복. 내 크리처 모두 체력 1 회복."},
      {"cost": 2, "target": "none", "eff": [{"op": "healHero", "v": 2}, {"op": "healAllAllyCreatures", "v": 2}], "text": "내 영웅 2 회복. 내 크리처 모두 체력 2 회복."},
      {"cost": 2, "target": "none", "eff": [{"op": "healHero", "v": 2}, {"op": "healAllAllyCreatures", "v": 2}, {"op": "addRes", "attr": "N", "v": 1}], "text": "내 영웅 2 회복. 내 크리처 모두 체력 2 회복. 자연 +1."}
    ]
  });
  MD.CARDS = C;
  MD.CARD = {};
  C.forEach((c, i) => { c.no = i + 1; c.art = 'assets/cards/' + c.id + '.webp'; MD.CARD[c.id] = c; });

  /* ---------------- 토큰 ---------------- */
  MD.TOKENS = {
    tok_gear: { id: 'tok_gear', name: '기계 병사', attr: 'G', token: true, art: 'assets/cards/g_golem.webp', atk: 2, hp: 2, kw: [] },
    tok_gear2: { id: 'tok_gear2', name: '기계 병사', attr: 'G', token: true, art: 'assets/cards/g_golem.webp', atk: 3, hp: 3, kw: [] },
    tok_gear3: { id: 'tok_gear3', name: '강철 골렘', attr: 'G', token: true, art: 'assets/cards/g_golem.webp', atk: 4, hp: 4, kw: [] },
    tok_youngtrent: { id: 'tok_youngtrent', name: '젊은 트렌트', attr: 'N', token: true, art: 'assets/cards/n_trent.webp', atk: 3, hp: 3, kw: [] },
    tok_wolf2: { id: 'tok_wolf2', name: '늑대', attr: 'N', token: true, art: 'assets/cards/n_wolf.webp', atk: 2, hp: 2, kw: [] },
    tok_wolf3: { id: 'tok_wolf3', name: '늑대', attr: 'N', token: true, art: 'assets/cards/n_wolf.webp', atk: 3, hp: 3, kw: [] },
    tok_wolf4: { id: 'tok_wolf4', name: '야성 늑대', attr: 'N', token: true, art: 'assets/cards/n_wolf.webp', atk: 4, hp: 4, kw: [] },
    tok_frog: { id: 'tok_frog', name: '개구리', attr: 'N', token: true, art: 'assets/cards/d_curse.webp', atk: 1, hp: 1, def: 0, kw: [] },
    /* v37 신규 토큰: 총동원령 경비병(G) · 망령 소환사 해골/망령(D) */
    tok_guard: { id: 'tok_guard', name: '경비병', attr: 'G', token: true, art: 'assets/cards/g_knight.webp', atk: 1, hp: 2, def: 0, kw: ['guard'] },
    tok_guard2: { id: 'tok_guard2', name: '경비병', attr: 'G', token: true, art: 'assets/cards/g_shieldmaiden.webp', atk: 2, hp: 2, def: 0, kw: ['guard'] },
    tok_guard3: { id: 'tok_guard3', name: '황금 경비병', attr: 'G', token: true, art: 'assets/cards/g_relic_guardian.webp', atk: 3, hp: 3, def: 0, kw: ['guard'] },
    tok_skeleton: { id: 'tok_skeleton', name: '해골', attr: 'D', token: true, art: 'assets/cards/d_skeleton.webp', atk: 1, hp: 1, def: 0, kw: [] },
    tok_skeleton2: { id: 'tok_skeleton2', name: '해골', attr: 'D', token: true, art: 'assets/cards/d_skeleton.webp', atk: 2, hp: 2, def: 0, kw: [] },
    tok_wraith: { id: 'tok_wraith', name: '망령', attr: 'D', token: true, art: 'assets/cards/d_wraith.webp', atk: 3, hp: 2, def: 0, kw: [] },
    /* v38 원작 카드용 신규 토큰 6종: 고블린(G) · 슬라임/덩굴/엘프 궁수/엘프/곰(N) */
    tok_goblin: { id: 'tok_goblin', name: '고블린', attr: 'G', token: true, art: 'assets/cards/g_goblin_bomber.webp', atk: 1, hp: 1, def: 0, kw: [] },
    tok_slime: { id: 'tok_slime', name: '슬라임', attr: 'N', token: true, art: 'assets/cards/tok_slime.webp', atk: 1, hp: 1, def: 0, kw: [] },
    tok_vine: { id: 'tok_vine', name: '덩굴', attr: 'N', token: true, art: 'assets/cards/n_arachne.webp', atk: 1, hp: 1, def: 0, kw: [] },
    tok_elf_archer: { id: 'tok_elf_archer', name: '엘프 궁수', attr: 'N', token: true, art: 'assets/cards/n_archer.webp', atk: 1, hp: 2, def: 0, kw: [] },
    tok_elf: { id: 'tok_elf', name: '엘프', attr: 'N', token: true, art: 'assets/cards/n_elf_tris.webp', atk: 1, hp: 3, def: 0, kw: [] },
    tok_bear: { id: 'tok_bear', name: '곰', attr: 'N', token: true, art: 'assets/cards/tok_bear.webp', atk: 4, hp: 4, def: 0, kw: [] },
    /* v56 변신 폼: 마녀: 스카하 (d_scathach_persona → 마녀: 스카하) — 레벨 스케일 토큰 */
    tok_scathach_witch: {
      id: 'tok_scathach_witch', name: '마녀: 스카하', attr: 'D', token: true, formOf: 'd_scathach_persona', art: 'assets/cards/tok_scathach_witch.webp',
      atk: 4, hp: 8, def: 0, kw: [],
      lv: [
        {"atk": 4, "hp": 8, "def": 0, "kw": [], "immortalMin1": true, "witchHarvest": {"when": "ownTurnEnd", "killFrontEnemy": true, "summonToken": "tok_undead1", "moveToEmptyLane": true}, "transformAfterTurns": {"turns": 2, "when": "ownTurnEnd", "to": "d_scathach_persona"}, "text": "불사 — 체력이 1 이하로 내려가지 않는다. 매 내 턴 끝에 정면 적을 처치하고 빈 아군 칸에 망자(3/3)를 소환한 뒤 빈 아군 칸으로 이동한다. 2턴 뒤 내 턴 끝에 「페르소나: 스카하」로 복귀한다."},
        {"atk": 6, "hp": 12, "def": 0, "kw": [], "immortalMin1": true, "witchHarvest": {"when": "ownTurnEnd", "killFrontEnemy": true, "summonToken": "tok_undead2", "moveToEmptyLane": true}, "transformAfterTurns": {"turns": 2, "when": "ownTurnEnd", "to": "d_scathach_persona"}, "text": "불사 — 체력이 1 이하로 내려가지 않는다. 매 내 턴 끝에 정면 적을 처치하고 빈 아군 칸에 망자(4/4)를 소환한 뒤 빈 아군 칸으로 이동한다. 2턴 뒤 내 턴 끝에 「페르소나: 스카하」로 복귀한다."},
        {"atk": 8, "hp": 16, "def": 0, "kw": [], "immortalMin1": true, "witchHarvest": {"when": "ownTurnEnd", "killFrontEnemy": true, "summonToken": "tok_undead3", "moveToEmptyLane": true}, "transformAfterTurns": {"turns": 2, "when": "ownTurnEnd", "to": "d_scathach_persona"}, "text": "불사 — 체력이 1 이하로 내려가지 않는다. 매 내 턴 끝에 정면 적을 처치하고 빈 아군 칸에 망자(5/5)를 소환한 뒤 빈 아군 칸으로 이동한다. 2턴 뒤 내 턴 끝에 「페르소나: 스카하」로 복귀한다."}
      ]
    },
    /* v56 변신 폼: 곰: 타르라크 (n_druid_tarlach → 곰: 타르라크) — 레벨 스케일 토큰 */
    tok_tarlach_bear: {
      id: 'tok_tarlach_bear', name: '곰: 타르라크', attr: 'N', token: true, formOf: 'n_druid_tarlach', art: 'assets/cards/tok_tarlach_bear.webp',
      atk: 5, hp: 14, def: 1, kw: [],
      lv: [
        {"atk": 5, "hp": 14, "def": 1, "kw": [], "transformAfterTurns": {"turns": 2, "when": "ownTurnEnd", "to": "n_druid_tarlach"}, "text": "2턴 뒤 내 턴 끝에 「드루이드: 타르라크」(2/10)로 복귀한다."},
        {"atk": 7, "hp": 18, "def": 1, "kw": [], "transformAfterTurns": {"turns": 2, "when": "ownTurnEnd", "to": "n_druid_tarlach"}, "text": "2턴 뒤 내 턴 끝에 「드루이드: 타르라크」(3/13)로 복귀한다."},
        {"atk": 9, "hp": 22, "def": 1, "kw": [], "transformAfterTurns": {"turns": 2, "when": "ownTurnEnd", "to": "n_druid_tarlach"}, "text": "2턴 뒤 내 턴 끝에 「드루이드: 타르라크」(4/16)로 복귀한다."}
      ]
    },
    /* v56 변신 폼: 야수: 데이빗 (l_beast_david → 야수: 데이빗) — 레벨 스케일 토큰 */
    tok_beast_david: {
      id: 'tok_beast_david', name: '야수: 데이빗', attr: 'L', token: true, formOf: 'l_beast_david', art: 'assets/cards/tok_beast_david.webp',
      atk: 5, hp: 14, def: 0, kw: [],
      lv: [
        {"atk": 5, "hp": 14, "def": 0, "kw": [], "turnHealFull": true, "transformAfterTurns": {"turns": 2, "when": "ownTurnEnd", "to": "l_beast_david"}, "text": "매 내 턴 시작 시 체력 완전 회복. 2턴 뒤 내 턴 끝에 「야수인: 데이빗」(3/10)으로 복귀한다."},
        {"atk": 7, "hp": 16, "def": 0, "kw": [], "turnHealFull": true, "transformAfterTurns": {"turns": 2, "when": "ownTurnEnd", "to": "l_beast_david"}, "text": "매 내 턴 시작 시 체력 완전 회복. 2턴 뒤 내 턴 끝에 「야수인: 데이빗」(5/12)으로 복귀한다."},
        {"atk": 9, "hp": 18, "def": 0, "kw": [], "turnHealFull": true, "transformAfterTurns": {"turns": 2, "when": "ownTurnEnd", "to": "l_beast_david"}, "text": "매 내 턴 시작 시 체력 완전 회복. 2턴 뒤 내 턴 끝에 「야수인: 데이빗」(6/14)으로 복귀한다."}
      ]
    },
    /* v56 변신 폼: 야수: 유르겐 (d_beastman_jurgen → 야수: 유르겐) — 레벨 스케일 토큰 */
    tok_beast_jurgen: {
      id: 'tok_beast_jurgen', name: '야수: 유르겐', attr: 'D', token: true, formOf: 'd_beastman_jurgen', art: 'assets/cards/tok_beast_jurgen.webp',
      atk: 6, hp: 12, def: 2, kw: [],
      lv: [
        {"atk": 6, "hp": 12, "def": 2, "kw": [], "turnEndFrontDmg": 6, "onFatalTransform": {"to": "d_beastman_jurgen", "aoeEnemy": 4}, "text": "매 내 턴 끝에 정면 적에게 6 피해(정면에 적 크리처가 없으면 적 영웅). 죽기 직전 모든 적 크리처에게 4 피해를 준 뒤 「야수인: 유르겐」(5/10, 방어 2)으로 복귀한다."},
        {"atk": 8, "hp": 14, "def": 2, "kw": [], "turnEndFrontDmg": 8, "onFatalTransform": {"to": "d_beastman_jurgen", "aoeEnemy": 5}, "text": "매 내 턴 끝에 정면 적에게 8 피해(정면에 적 크리처가 없으면 적 영웅). 죽기 직전 모든 적 크리처에게 5 피해를 준 뒤 「야수인: 유르겐」(6/12, 방어 2)으로 복귀한다."},
        {"atk": 10, "hp": 16, "def": 2, "kw": [], "turnEndFrontDmg": 10, "onFatalTransform": {"to": "d_beastman_jurgen", "aoeEnemy": 6}, "text": "매 내 턴 끝에 정면 적에게 10 피해(정면에 적 크리처가 없으면 적 영웅). 죽기 직전 모든 적 크리처에게 6 피해를 준 뒤 「야수인: 유르겐」(7/14, 방어 2)으로 복귀한다."}
      ]
    },
    /* v56 토큰: 망자 */
    tok_undead1: { id: 'tok_undead1', name: '망자', attr: 'D', token: true, art: 'assets/cards/d_wraith.webp', atk: 3, hp: 3, def: 0, kw: [] },
    /* v56 토큰: 망자 */
    tok_undead2: { id: 'tok_undead2', name: '망자', attr: 'D', token: true, art: 'assets/cards/d_wraith.webp', atk: 4, hp: 4, def: 0, kw: [] },
    /* v56 토큰: 망자 */
    tok_undead3: { id: 'tok_undead3', name: '망자', attr: 'D', token: true, art: 'assets/cards/d_wraith.webp', atk: 5, hp: 5, def: 0, kw: [] },
    /* v56 토큰: 통나무 */
    tok_hanzo_log: { id: 'tok_hanzo_log', name: '통나무', attr: 'M', token: true, art: 'assets/cards/n_logtrap.webp', atk: 0, hp: 2, def: 0, kw: [], silencedOnSummon: true },
    /* v56 한조 분신 토큰 — 소환 시 한조의 현재 스탯을 복사(기본값 Lv.별 7/5·9/6·11/7, 방어 2) */
    tok_hanzo_clone: { id: 'tok_hanzo_clone', name: '분신', attr: 'M', token: true, art: 'assets/cards/m_ninja_hanzo.webp', atk: 7, hp: 5, def: 2, kw: [], silencedOnSummon: true }
,
    /* v65 변신 폼: 천년용 (어린용 → 천년용) — 레벨 스케일 토큰 */
    tok_millennium_dragon: {"id": "tok_millennium_dragon", "name": "천년용", "attr": "N", "type": "creature", "rarity": "legend", "token": true, "formOf": "n_baby_dragon", "pack": "V65", "atk": 8, "hp": 9, "def": 1, "kw": ["guard", "pierce", "mres:2"], "lore": "천 년의 세월을 비늘에 새긴 용. 어린 시절의 울음소리는 아직 남아 있지만, 그 앞에 선 자들은 시간의 무게를 견뎌야 한다.", "lv": [{"atk": 8, "hp": 9, "def": 1, "kw": ["guard", "pierce", "mres:2"], "turnEndFrontDmg": 4, "text": "수호, 관통, 마법 내성 2. 매 내 턴 끝에 정면 적에게 4 피해(없으면 적 영웅). 천년을 산 존재 — 노화로 파괴되지 않는다."}, {"atk": 10, "hp": 12, "def": 1, "kw": ["guard", "pierce", "mres:3"], "turnEndFrontDmg": 5, "text": "수호, 관통, 마법 내성 3. 매 내 턴 끝에 정면 적에게 5 피해(없으면 적 영웅). 천년을 산 존재 — 노화로 파괴되지 않는다."}, {"atk": 12, "hp": 15, "def": 2, "kw": ["guard", "pierce", "mres:3", "regen:2"], "turnEndFrontDmg": 6, "text": "수호, 관통, 마법 내성 3, 재생 2. 매 내 턴 끝에 정면 적에게 6 피해(없으면 적 영웅). 천년을 산 존재 — 노화로 파괴되지 않는다."}], "art": "assets/cards/tok_millennium_dragon.webp"}
  };

  /* ============================================================
     v65: 시간·장수 종족 & 원소 상성 팩
     · MD.TAG_MAP — 원소 상성표(water→aquatic 면역 · earth→earth_forest 50% · fire→fire 50%)
       와 시간 돌리기 장수 태그(undead · vampire · elf · dragon)
     · 기존 원소 주문 9종에 elem 부여 (fire 7종 · earth 2종)
     ============================================================ */
  MD.TIME_WARP_IMMORTAL_TAGS = ['undead', 'vampire', 'elf', 'dragon'];
  MD.TAG_MAP = {
    card_tags: {"g_bomber":["fire"],"g_golem":["earth_forest"],"g_warlord":["vampire"],"m_storm":["earth_forest"],"d_skeleton":["undead"],"d_ghoul":["undead"],"d_vampire":["vampire"],"d_reaper":["undead"],"d_lord":["vampire"],"n_archer":["elf","earth_forest"],"n_wolf":["vampire","earth_forest"],"n_druid":["earth_forest"],"n_trent":["earth_forest"],"n_worldtree":["earth_forest"],"n_avatar":["earth_forest"],"m_runic_golem":["earth_forest"],"d_wraith":["undead"],"d_blood_priestess":["vampire"],"d_soul_armor":["undead"],"d_king_of_ghouls":["undead","vampire"],"n_venom_spider":["earth_forest"],"n_spirit_wolf":["earth_forest"],"n_stag_knight":["earth_forest"],"n_forest_guardian":["earth_forest"],"d_crom":["dragon","vampire","fire"],"n_ceridwen":["earth_forest"],"b_knox":["vampire"],"b_morgana":["dragon","vampire","fire"],"b_avis":["vampire"],"b_vega":["vampire"],"b_adelheid":["vampire"],"b_ignis":["fire"],"b_sola":["earth_forest"],"c_hero_archer":["earth_forest"],"d_wraith_summoner":["undead"],"d_cursed_knight":["vampire"],"d_soul_harvester":["undead"],"n_thorn_hunter":["earth_forest"],"n_forest_tuner":["earth_forest"],"n_lifespring_warden":["earth_forest"],"n_elder_spirit":["earth_forest"],"g_goblin_bomber":["fire"],"g_phoenix":["fire"],"g_red_dragon":["dragon","fire"],"g_ifrit_paiora":["fire"],"m_fairy":["earth_forest"],"m_undine_aquora":["aquatic"],"d_skeleton_knight":["undead"],"n_elf_tris":["elf","earth_forest"],"n_wolfking_boro":["earth_forest"],"n_giant_tob":["earth_forest"],"n_druid_tarlach":["earth_forest"],"n_arachne":["earth_forest"],"g_magma_monster":["fire"],"g_barbarian_shasha":["vampire"],"g_volcano_barus":["dragon","fire"],"m_fire_servant":["fire"],"m_stone_golem":["earth_forest"],"m_metal_golem":["earth_forest"],"n_slime":["earth_forest"],"n_wolf_perry":["earth_forest"],"n_lion_croa":["earth_forest"],"m_water_servant":["aquatic"],"l_machine_dragon_tiranok":["dragon","fire"],"d_zombie_dragon":["dragon","undead","fire"],"d_vampire_goblin":["vampire"],"d_zombie":["undead"],"n_grandelf_ishla":["elf","earth_forest"],"n_horn_boar":["earth_forest"],"n_lifegarden":["earth_forest"],"m_golem":["earth_forest"],"d_skeleton_unit":["undead"],"n_fox":["earth_forest"],"n_elf":["elf","earth_forest"],"n_hound":["earth_forest"],"m_soul_reaper_fraus":["undead","vampire"],"m_penguin":["aquatic"],"d_skeleton_soldier":["undead"],"n_great_dragon_jinbar":["dragon","earth_forest","fire"],"n_elf_knight":["elf","earth_forest"],"n_green_dragon":["dragon","earth_forest","fire"],"n_eagle":["earth_forest"],"n_grandelf_norka":["elf","earth_forest"],"g_gold_golem":["earth_forest"],"m_merfolk_seris":["aquatic"],"m_great_whale_shark":["aquatic"],"m_dolphin":["aquatic"],"l_raphak":["dragon","fire"],"d_vampire_besh":["vampire"],"d_golem_tavartas":["earth_forest"],"n_summoner_raimo":["earth_forest"],"n_spellweaver_elbenkier":["earth_forest"],"n_boar":["earth_forest"],"n_giant_ant":["earth_forest"],"g_dwarf":["earth_forest"],"g_mud_pyromancer":["fire"],"g_wanderer_pao":["vampire"],"g_doom_yong":["dragon","fire"],"m_fairy_yormi":["earth_forest"],"m_jellyfish":["aquatic"],"m_wolf_phantom":["earth_forest"],"m_sky_dragon_spira":["dragon","fire"],"m_white_shark":["aquatic"],"l_lady_serre":["vampire"],"l_merna":["vampire"],"l_dantruger":["earth_forest"],"d_doom_machine_mak":["vampire"],"d_vampire_hero_seira":["vampire"],"d_vampire_thirst":["vampire"],"d_blood_bat":["vampire"],"d_dark_elf":["elf"],"d_ghost_tracker":["undead"],"d_grave_golem":["earth_forest"],"d_piyojenjor":["vampire"],"d_skeleton_king":["undead"],"n_aurora_dragon":["dragon","earth_forest","fire"],"n_big_hippo":["earth_forest"],"n_doom_machine_cho":["earth_forest"],"n_hawk":["earth_forest"],"n_tiger_hecta":["earth_forest"],"n_wolf_beast":["earth_forest"],"n_shurka":["earth_forest"],"n_grandelf_elenoa":["elf","earth_forest"],"n_king_mandrake":["earth_forest"],"n_rhino":["earth_forest"],"g_red_crossbow_golem":["earth_forest"],"m_dragon_phantom":["dragon","fire"],"m_merfolk_sise":["aquatic"],"m_shield_spirit":["earth_forest"],"m_giant_squid":["aquatic"],"l_holy_dragon":["dragon","fire"],"d_vampire_hero_yura":["vampire"],"d_black_dragon_zeraska":["dragon","fire"],"d_nightmare":["vampire"],"d_skeleton_swordmaster":["undead"],"d_dark_elf_hero":["elf"],"n_dragon_hunter_jack":["earth_forest"],"n_rainbow_dragon":["dragon","earth_forest","fire"],"n_alby_golem":["earth_forest"],"n_grandelf_tijiroi":["elf","earth_forest"],"n_titanoboa":["earth_forest"],"n_elfa_miroka":["elf","earth_forest"],"n_herald_owl":["earth_forest"],"n_grizzly_bear":["earth_forest"],"n_giant_snake":["earth_forest"],"g_sunking_arthur":["vampire"],"d_abyss_soulking":["undead","vampire"],"n_life_aurora":["dragon","earth_forest","fire"],"d_abyss_overlord":["vampire"],"n_prime_avatar":["earth_forest"],"n_baby_dragon":["dragon","fire","earth_forest"],"m_time_guardian":["dragon","fire"],"m_time_warp":[],"m_tidal_wave":[],"n_great_earthquake":[],"g_fire_storm":[],"l_christmas_promise":[],"l_arena_champion":[],"l_newyear_dawn":[],"g_mud_hero_puga":["earth_forest"],"g_barbarian_watchtower":["earth_forest"],"g_alchemist_goldhand":["earth_forest"],"g_mud_shaman":["earth_forest"],"g_mud_shieldman":["earth_forest"],"g_orc":["earth_forest"],"m_hawk_phantom":["earth_forest"],"m_tech_reed":["earth_forest"],"m_hero_phantom":["earth_forest"],"m_blue_crossbow_golem":["earth_forest"],"l_machine_dragon_norik":["dragon","fire"],"l_machine_dragon_lamuz":["dragon","fire"],"l_persona_nark":["vampire"],"l_mage_39":["earth_forest"],"l_village_hall":["earth_forest"],"l_banner":["earth_forest"],"d_persona_mercedes":["vampire"],"d_manticore_helord":["vampire"],"d_revenge_ghosts":["undead"],"d_duel_master_nao":["vampire"],"d_mirror_naier":["undead"],"d_devil_teo":["vampire"],"d_ghost_pirate_silver":["undead"],"d_lizardman_defender":["earth_forest"],"d_succubus_kiss":["vampire"],"n_dragon_guardian":["dragon","earth_forest"],"n_giant_hero_chao":["earth_forest"],"n_elfa_kropika":["elf","earth_forest"],"n_acid_monster":["earth_forest"],"n_big_feast":["earth_forest"],"n_giant":["earth_forest"],"n_hyena":["earth_forest"],"n_wasp":["earth_forest"],"g_bandit_boss":["earth_forest"],"g_goblin_treasure_chest":["earth_forest"],"g_ogre":["earth_forest"],"g_volley_gunner":["earth_forest"],"m_siege_golem":["earth_forest"],"m_fire_spirit":["fire"],"m_blue_ring_octopus":["aquatic"],"l_bard_jinbaepak":["earth_forest"],"l_guardian_golem":["earth_forest"],"l_garrison_trebo":["earth_forest"],"l_town_crier":["earth_forest"],"d_devil_takaros":["vampire"],"d_vampire_marika":["vampire"],"d_vampire_cat":["vampire"],"d_army_ant":["earth_forest"],"n_acroterium":["earth_forest"],"n_grandelf":["elf","earth_forest"],"n_tiger":["earth_forest"],"n_hyena_king":["earth_forest"],"n_elephant":["earth_forest"],"n_basilisk":["earth_forest"],"n_net_spider":["earth_forest"],"n_wildcat":["earth_forest"],"g_goblin_mortar":["earth_forest"],"g_half_goblin":["earth_forest"],"m_bear_phantom":["earth_forest"],"g_dwarf_hero":["earth_forest"],"g_goblin_village":["earth_forest"],"g_goblin_sprinter":["earth_forest"],"g_mud_merchant":["earth_forest"],"m_wisdom_golem":["earth_forest"],"m_mage_jure":["earth_forest"],"m_armor_spirit":["earth_forest"],"m_knight_phantom":["undead"],"m_witch_phantom":["undead"],"m_dolphin_ria":["aquatic"],"m_swallow":["earth_forest"],"l_hermit_serre":["earth_forest"],"l_inn":["earth_forest"],"l_siege_ram":["earth_forest"],"l_monk_kadien":["earth_forest"],"l_judgment_altar":["earth_forest"],"l_demolition_expert":["earth_forest"],"l_bodyguard":["earth_forest"],"l_astro_clock":["earth_forest"],"l_trade_wagon":["earth_forest"],"d_zena_dead_king":["undead","vampire"],"d_grudge_grave":["undead"],"d_manticore_hellride":["vampire"],"d_assassin_shasra":["vampire"],"n_giant_worm":["earth_forest"],"n_altar_of_abundance":["earth_forest"],"n_rhino_king":["earth_forest"],"n_stalker_spider":["earth_forest"],"n_eagle_chief":["earth_forest"],"n_red_moon_reflector":["earth_forest"],"n_mandrake_harvest":["earth_forest"],"n_grave_worm":["earth_forest"],"n_giant_spider":["earth_forest"],"g_dragonkin_knight":["dragon","earth_forest"],"g_goldspoon_merchant":["earth_forest"],"g_donar_clown":["earth_forest"],"g_card_merchant":["earth_forest"],"g_gambling_den":["earth_forest"],"g_fearless_goblin":["earth_forest"],"g_treasure_chest":["earth_forest"],"m_sword_spirit":["earth_forest"],"m_corrupt_judgment_altar":["undead"],"m_shapeshifter":["earth_forest"],"m_shadow_human":["undead"],"m_dark_fairy_yomi":["earth_forest","undead"],"m_water_ghost":["aquatic","undead"],"m_fairy_luna":["earth_forest"],"m_altar_of_knowledge":["earth_forest"],"l_prisoner_serre":["vampire"],"l_fugitive_serre":["vampire"],"l_blacksmith_aidern":["earth_forest"],"l_timebomb_golem":["earth_forest"],"l_apprentice_iro_ma":["earth_forest"],"l_pessimist_ally":["earth_forest"],"l_altar_of_light":["earth_forest"],"l_tavern":["earth_forest"],"d_mage_xenon_yornda":["vampire"],"d_assassin_nosran":["vampire"],"d_dark_knight":["vampire"],"d_devil_tintarka":["vampire"],"d_demon_zakara":["vampire"],"d_dark_elf_archer":["elf"],"d_skeleton_sage":["undead"],"d_mirror_ghost":["undead"],"n_red_moon_charger":["earth_forest"],"n_lurking_vine":["earth_forest"],"n_queen_ant":["earth_forest"],"n_traveling_rat":["earth_forest"],"n_swarm_mushroom":["earth_forest"],"g_dealer_zab":["earth_forest"],"g_goblin_bunker":["earth_forest"],"g_goblin_gravekeeper":["earth_forest"],"g_ratman":["earth_forest"],"g_golden_clown":["earth_forest"],"g_bandit":["earth_forest"],"g_anger_curse":["earth_forest"],"m_guild_archmage":["earth_forest"],"m_star_library":["earth_forest"],"m_arcane_familiar":["earth_forest"],"m_fairy_yorna":["earth_forest"],"m_coward_imp":["earth_forest"],"m_guild_apprentice":["earth_forest"],"l_tiron_statue":["earth_forest"],"l_professor":["earth_forest"],"l_net_warrior":["earth_forest"],"l_restaurant":["earth_forest"],"l_siege_tank":["earth_forest"],"l_machine_soldier":["earth_forest"],"l_young_thief":["earth_forest"],"l_mercenary":["earth_forest"],"d_demon_calamos":["vampire"],"d_succubus":["vampire"],"d_tanor_jailer":["vampire"],"d_dark_cat_merchant":["earth_forest"],"d_hell_wheel":["vampire"],"d_ghost_ship":["undead","aquatic"],"d_city_rat":["earth_forest"],"d_fallen_monk":["undead"],"n_forest_archdruid":["earth_forest"],"n_dunbarton_guardian":["earth_forest"],"n_elf_ranger":["elf","earth_forest"],"n_seed_of_life":["earth_forest"],"n_wandering_herbalist":["earth_forest"],"n_thorn_vine_lasso":["earth_forest"],"n_tir_farmer":["earth_forest"],"n_herb_brew":["earth_forest"],"n_forest_sprite":["earth_forest"],"n_wild_bloom":["earth_forest"],"g_cowardly_goblin":["earth_forest"],"g_magic_sensor_bomb":["earth_forest"],"g_summon_sensor_bomb":["earth_forest"],"g_cowardly_ogre":["earth_forest"],"g_wandering_knight":["earth_forest"],"g_dragon_bombardment":["dragon"],"g_fire_execution":["fire"],"g_poison_gas_trap":["earth_forest"],"g_summon_jammer_bomb":["earth_forest"],"g_guided_missile":["earth_forest"],"l_thief":["earth_forest"],"l_hoodlum":["earth_forest"],"l_scholar":["earth_forest"],"l_lumberjack":["earth_forest"],"l_slash_burner":["fire"],"l_angler":["aquatic"],"l_peace_sign":["earth_forest"],"l_summon_weaken":["earth_forest"],"l_endurance_trap":["earth_forest"],"l_effort_talent":["earth_forest"],"d_succubus_semi":["vampire"],"d_demon_chafrak":["vampire"],"d_masked_field":["undead"],"d_black_sheep_pen":["vampire"],"d_lonely_grave":["undead"],"d_shadow_merchant":["earth_forest"],"d_ghost_lighthouse":["undead"],"d_lizardman_knight":["earth_forest"],"d_mirror_battle":["undead"],"d_demon_hands":["vampire"],"m_imen_court_mage":["earth_forest"],"m_tara_star_archivist":["earth_forest"],"m_crystal_cave_spirit":["earth_forest"],"m_runelight_golem":["earth_forest"],"m_mana_well_keeper":["earth_forest"],"m_spell_thief":["earth_forest"],"m_owl_familiar":["earth_forest"],"m_starlight_volley":["earth_forest"],"m_arcane_surge":["earth_forest"],"m_mana_overflow":["earth_forest"],"n_druid_elder":["earth_forest"],"n_giant_stag_spirit":["earth_forest"],"n_moss_treant":["earth_forest"],"n_moonlit_wolf":["earth_forest"],"n_wild_boar":["earth_forest"],"n_butterfly_fairy":["earth_forest"],"n_mushroom_sprite":["earth_forest"],"n_sunbeam_blessing":["earth_forest"],"n_quaking_roots":["earth_forest"],"n_wolf_howl":["earth_forest"],"g_summon_commission":["earth_forest"],"g_mushroom_frenzy":["earth_forest"],"g_mushroom_cultivation":["earth_forest"],"g_lucky_vessel":["earth_forest"],"g_bomb_throw":["earth_forest"],"g_wildfire":["fire"],"g_summon_throw":["earth_forest"],"g_boomerang":["earth_forest"],"g_domingo_support":["earth_forest"],"g_paralyze_bullet":["earth_forest"],"l_beast_josh":["earth_forest"],"l_beast_jones":["earth_forest"],"l_beast_obi":["earth_forest"],"l_clown":["earth_forest"],"l_beast_calm":["earth_forest"],"l_great_harvest":["earth_forest"],"l_mass_move":["earth_forest"],"l_bandwagon":["earth_forest"],"l_dawn_archangel":["earth_forest"],"l_valkyrie_captain":["earth_forest"],"d_witch_lilisin_meria":["vampire"],"d_witch_inferia":["vampire"],"d_witch_zena":["vampire"],"d_witch_stephanie":["vampire"],"d_witch_barba":["vampire"],"d_apprentice_chichi":["earth_forest"],"d_dark_altar":["undead"],"d_summon_swap":["undead"],"d_nymph_temptation":["undead"],"d_to_grave":["undead"],"m_tara_grand_magister":["earth_forest"],"m_imen_archmage":["earth_forest"],"m_starfall_sage":["earth_forest"],"m_crystal_matron":["earth_forest"],"m_spellblade_dancer":["earth_forest"],"m_arcanist_apprentice":["earth_forest"],"m_mana_knight":["earth_forest"],"m_mana_spring_wisp":["earth_forest"],"m_crystal_beetle":["earth_forest"],"m_rune_hunter":["earth_forest"],"n_worldtree_guardian":["earth_forest"],"n_forest_queen":["earth_forest"],"n_ancient_ent_elder":["earth_forest"],"n_white_wolf_alpha":["earth_forest"],"n_hawk_scout":["earth_forest"],"n_spore_shaman":["earth_forest"],"n_thornback_boar":["earth_forest"],"n_forest_wisp":["earth_forest"],"n_wolf_caller":["earth_forest"],"n_sprout_cub":["earth_forest"],"g_cheek_slap":["earth_forest"],"g_anesthesia_bomb":["earth_forest"],"g_mushroom_burst":["earth_forest"],"g_goblin_megaphone":["earth_forest"],"g_mercenary_warlord":["earth_forest"],"g_karu_caravan_master":["earth_forest"],"g_treasure_goblin_chief":["earth_forest"],"g_caravan_guard":["earth_forest"],"g_mercenary_contract":["earth_forest"],"g_goblin_errand":["earth_forest"],"d_witch_jen":["vampire"],"d_apprentice_susu":["vampire"],"d_grave_press":["undead"],"d_memory_erase_ray":["undead"],"d_undying_totem":["undead"],"d_ancient_curse":["undead"],"d_death_revenge":["undead"],"d_unlucky_number":["undead"],"d_death_wave":["undead"],"d_aging":["undead"],"l_radiant_seraph":["earth_forest"],"l_oath_paladin":["earth_forest"],"l_light_arbiter":["earth_forest"],"l_temple_warden":["earth_forest"],"l_sun_priestess":["earth_forest"],"l_bell_keeper":["earth_forest"],"l_blessing_ritual":["earth_forest"],"l_shrine_acolyte":["earth_forest"],"l_town_militia":["earth_forest"],"l_candle_wisp":["earth_forest"],"m_astral_archmage":["earth_forest"],"m_imen_swordmaster":["earth_forest"],"m_crystal_colossus":["earth_forest"],"m_star_oracle":["earth_forest"],"m_rune_aegis_knight":["earth_forest"],"m_manawell_healer":["earth_forest"],"m_mana_convergence":["earth_forest"],"m_starlight_moth":["earth_forest"],"m_mana_drop_sprite":["earth_forest"],"m_arcane_cat":["earth_forest"],"n_filia_great_spirit":["earth_forest"],"n_thunder_griffin":["earth_forest"],"n_elder_treant_priest":["earth_forest"],"n_filia_beast_lord":["earth_forest"],"n_stalker_panther":["earth_forest"],"n_elf_marksman":["elf","earth_forest"],"n_briar_horror":["earth_forest"],"n_grove_revival":["earth_forest"],"n_herb_deer":["earth_forest"],"n_acorn_squirrel":["earth_forest"],"eg_tower_sovereign":["earth_forest"],"eg_expedition_pioneer":["elf","earth_forest"],"eg_raid_slayer":["dragon","fire"],"eg_challenge_breaker":["vampire"],"g_golden_treasurer":["earth_forest"],"g_golden_guildmaster":["earth_forest"],"g_mercenary_archer_captain":["earth_forest"],"g_treasure_appraiser":["earth_forest"],"g_golden_baptism":["earth_forest"],"g_goblin_tax_collector":["earth_forest"],"g_caravan_support":["earth_forest"],"g_gold_contract_renewal":["earth_forest"],"g_goblin_coin_tosser":["earth_forest"],"g_novice_merchant":["earth_forest"],"m_starway_archmage":["earth_forest"],"m_crystal_citadel_guardian":["earth_forest"],"m_starlight_librarian":["earth_forest"],"m_rune_golem_pilot":["earth_forest"],"m_mana_eruption":["fire","earth_forest"],"m_crystal_resonance":["earth_forest"],"m_rune_engraving":["earth_forest"],"m_apprentice_mage":["earth_forest"],"m_mana_ember":["fire"],"m_mana_bead":["earth_forest"],"l_grand_holy_knight":["earth_forest"],"l_heavenly_guardian":["earth_forest"],"l_holy_war_prayer":["earth_forest"],"l_pillar_of_light":["earth_forest"],"l_blessing_shield":["earth_forest"],"l_temple_chanter":["earth_forest"],"l_pilgrim_knight":["earth_forest"],"l_purifying_light":["earth_forest"],"l_temple_gatekeeper":["earth_forest"],"l_village_choir":["earth_forest"],"d_dark_lord_noctis":["undead","vampire"],"d_fallen_paladin_valen":["vampire"],"d_graveyard_necromancer":["undead"],"d_grave_seal":["undead"],"d_condensed_bomb":["undead"],"d_heavy_sacrifice":["undead"],"d_wraith_rotation":["undead"],"d_sell_soul":["vampire"],"d_number_of_death":["undead"],"d_sleepwalking":["undead"],"n_silvanus_guardian":["earth_forest"],"n_moonlight_elf_queen":["elf","earth_forest"],"n_millennium_treant":["earth_forest"],"n_crystal_stag":["earth_forest"],"n_storm_hawk_shaman":["earth_forest"],"n_wolf_knight":["earth_forest"],"n_forest_tempest":["earth_forest"],"n_moss_swamper":["earth_forest","aquatic"],"n_grove_ward":["earth_forest"],"n_sprout_sprite":["earth_forest"],"g_arena_king_valter":["earth_forest"],"g_treasure_queen_adel":["earth_forest"],"g_gladiator_ren":["earth_forest"],"g_auctioneer_boswell":["earth_forest"],"g_mimic_chest":["earth_forest"],"g_coin_goblin_hopper":["earth_forest"],"g_street_bard_leo":["earth_forest"],"g_golden_storm":["earth_forest"],"g_gold_spear":["earth_forest"],"g_bounty_trade":["earth_forest"],"m_clocktower_archmage_claude":["earth_forest"],"m_chronomancer_liv":["earth_forest"],"m_mana_conduit_knight":["earth_forest"],"m_clockwork_summoner":["earth_forest"],"m_clocktower_apprentice":["earth_forest"],"m_tome_fairy":["earth_forest"],"m_meteor_shower":["fire","earth_forest"],"m_mana_backflow":["earth_forest"],"m_mana_conversion":["earth_forest"],"m_time_acceleration":["earth_forest"],"l_dawn_choir_leader_serena":["earth_forest"],"l_pilgrim_captain_galad":["earth_forest"],"l_holywater_pilgrim":["earth_forest"],"l_light_shield_knight":["earth_forest"],"l_lantern_keeper":["earth_forest"],"l_bell_boy":["earth_forest"],"l_dawn_mass":["earth_forest"],"l_judgment_ray":["earth_forest"],"l_blessing_bell":["earth_forest"],"l_pilgrim_prayer":["earth_forest"],"d_ferryman_charon":["undead","vampire"],"d_skeleton_captain_malkor":["undead"],"d_shadow_executioner":["vampire"],"d_grave_bat_swarm":["vampire"],"d_skeleton_drifter":["undead"],"d_undead_tide":["undead"],"d_rot_touch":["undead"],"d_whisper_fear":["undead"],"d_soul_reap":["undead","vampire"],"d_bone_call":["undead"],"n_wind_sanctuary_spirit_kail":["earth_forest"],"n_swamp_matron_mirea":["earth_forest","aquatic"],"n_windblade_wolf_alpha":["earth_forest"],"n_herb_owl":["earth_forest"],"n_forest_fawn":["earth_forest"],"n_moss_frog":["earth_forest","aquatic"],"n_spring_rain":["earth_forest"],"n_thorn_lasso":["earth_forest"],"n_wild_berry":["earth_forest"],"n_bee_swarm":["earth_forest"],"g_coronation_king_aurum":["earth_forest"],"g_parade_marshal_lumen":["earth_forest"],"g_midas_treasury":["earth_forest"],"g_glittering_goblin_duelist":["earth_forest"],"g_coin_flip_fortune":["earth_forest"],"m_celestial_sage_celine":["earth_forest"],"m_celestial_grand_circle":["earth_forest"],"m_starweave_weaver_lira":["earth_forest"],"m_starchart_apprentice":["earth_forest"],"m_mana_star_shard":["earth_forest"],"l_dawn_sovereign_auriel":["earth_forest"],"l_choir_conductor_hariel":["earth_forest"],"l_oathblade_squire_tierre":["earth_forest"],"l_candle_vow":["earth_forest"],"d_abyss_throne_nix":["undead","vampire"],"d_eternal_night_requiem":["undead"],"d_shadow_court_jester_mort":["vampire"],"d_pale_lantern_keeper":["undead"],"n_worldtree_mother_eden":["earth_forest"],"n_spring_awakening":["earth_forest"],"n_briar_warden":["earth_forest"],"n_firefly_grove_prayer":["earth_forest"]},
    token_tags: {"tok_youngtrent":["earth_forest"],"tok_wolf2":["earth_forest"],"tok_wolf3":["earth_forest"],"tok_wolf4":["earth_forest"],"tok_frog":["earth_forest"],"tok_skeleton":["undead"],"tok_skeleton2":["undead"],"tok_wraith":["undead"],"tok_slime":["earth_forest"],"tok_vine":["earth_forest"],"tok_elf_archer":["elf","earth_forest"],"tok_elf":["elf","earth_forest"],"tok_bear":["earth_forest"],"tok_tarlach_bear":["earth_forest"],"tok_undead1":["undead"],"tok_undead2":["undead"],"tok_undead3":["undead"],"tok_millennium_dragon":["dragon","fire","earth_forest"]},
    elem_affinity: {"water":{"tag":"aquatic","mul":0.0,"label":"면역(피해 0)","elemName":"물","icon":"💧","target":"수생·물고기류"},"earth":{"tag":"earth_forest","mul":0.5,"label":"50% 경감","elemName":"대지","icon":"🪨","target":"숲·대지 계열"},"fire":{"tag":"fire","mul":0.5,"label":"50% 경감","elemName":"화염","icon":"🔥","target":"화염·용 계열"}}
  };
  (function () {
    /* 기존 원소 주문 9종에 elem 필드 부여 — engine.js 원소 상성 커서가 읽는다 */
    var EM = { fire: ['g_firebomb', 'g_flame_throw', 'g_volcano_shot', 'g_eternal_fire', 'm_fireball', 'm_firebolt', 'm_firewall'], earth: ['n_earthquake', 'n_earth_split'] };
    Object.keys(EM).forEach(function (k) {
      EM[k].forEach(function (id) { if (MD.CARD[id]) MD.CARD[id].elem = k; });
    });
  })();

  /* ============================================================
     v94: 🧬 종족 · 속성 이중 시너지 (10대 종족 + 속성×종족 복합 패시브 + 분석 도감)
     · MD.TRIBES — 10대 종족 기본 종족 패시브 (내 덱 12장 전원 같은 종족이면 전투 시작 시 발동)
     · MD.COMBO_SYNERGIES — 속성 × 종족 복합 추가 패시브 15종(대표 10 + 크로스 속성 5)
       → 12장 전원 같은 종족 + 덱 속성이 조합의 속성과 정확히 일치하면 기본 패시브에 중첩 발동
     · MD.CARD_TRIBE — 878장 전 카드의 종족 결정적 매핑
       (기존 TAG_MAP.card_tags elf · undead · vampire · dragon · aquatic 은 100% 보존 —
        이름 → 화염(G) → 기존 태그 순으로 결정적으로 분류하고, 주문 카드까지 빠짐없이 매핑)
     · MD.deckSynergy(cards) · MD.tribeStats(tribeId, isOwnedFn) — 엔진 · 배틀 배지 · 덱 편성 칩 · 조합 도감 공용
     ============================================================ */
  MD.TRIBE_ORDER = ['elf', 'undead', 'vampire', 'dragon', 'aquatic', 'human', 'goblin', 'beast', 'golem', 'fairy'];
  MD.SYNERGY_DECK_SIZE = 12;
  MD.TRIBES = {
    elf: { id: 'elf', icon: '🏹', name: '엘프', color: '#6fe08a', attr: 'N',
      passiveName: '숲의 가호', passiveText: '전투 시작 시 자연 +1 · 매 내 턴 시작 시 아군 크리처 전체 HP +1 · 아군 크리처 공격 +1',
      desc: '세계수의 축복을 받은 숲의 사수. 자연 자원과 원거리 사격으로 전장을 지배한다.',
      passive: { startRes: { N: 1 }, perTurnHealAll: 1, atkAll: 1 } },
    undead: { id: 'undead', icon: '💀', name: '언데드', color: '#b9a8ff', attr: 'D',
      passiveName: '불멸의 맹세', passiveText: '아군 크리처 전체에 부활 1 부여',
      desc: '묘지에서 다시 일어난 망자들의 군단. 쓰러져도 한 번은 다시 일어난다.',
      passive: { rebornAll: 1 } },
    vampire: { id: 'vampire', icon: '🩸', name: '뱀파이어', color: '#ff6b8b', attr: 'D',
      passiveName: '혈족의 갈증', passiveText: '아군 크리처 전체 공격 +1 · 흡혈 부여 (공격 시 내 영웅 HP 회복)',
      desc: '밤의 귀족과 혈족. 적의 피를 마시며 스스로를 치유한다.',
      passive: { atkAll: 1, vampAll: true } },
    dragon: { id: 'dragon', icon: '🐉', name: '드래곤', color: '#ff9a4d', attr: 'G',
      passiveName: '용의 위엄', passiveText: '아군 크리처 전체 공격 +2 · 최대 HP +2',
      desc: '비늘과 불꽃의 지배자. 압도적인 공격력과 체력으로 전장을 태운다.',
      passive: { atkAll: 2, hpAll: 2 } },
    aquatic: { id: 'aquatic', icon: '💧', name: '수생', color: '#5ec8ff', attr: 'M',
      passiveName: '심해의 숨결', passiveText: '매 내 턴 시작 시 마나 +1 · 아군 크리처 전체 최대 HP +3',
      desc: '심해와 바다의 존재들. 풍부한 마력과 두꺼운 몸집으로 버틴다.',
      passive: { perTurnRes: { M: 1 }, hpAll: 3 } },
    human: { id: 'human', icon: '🛡️', name: '인간', color: '#ffe08a', attr: 'L',
      passiveName: '연합의 결속', passiveText: '아군 크리처 전체 최대 HP +2 · 공격 +1 · 전투 시작 시 골드 +1 · 빛 +1',
      desc: '에린에서 가장 많은 이들. 기사·성직자·상인·모험가가 힘을 합친다.',
      passive: { hpAll: 2, atkAll: 1, startRes: { G: 1, L: 1 } } },
    goblin: { id: 'goblin', icon: '💣', name: '고블린', color: '#ffd24d', attr: 'G',
      passiveName: '약탈의 본능', passiveText: '매 내 턴 시작 시 골드 +1 · 전투 시작 시 상대 영웅에게 2 피해',
      desc: '폭탄과 약탈을 좋아하는 수다쟁이들. 머드·오거·오크까지 한 패거리.',
      passive: { perTurnRes: { G: 1 }, startEnemyDmg: 2 } },
    beast: { id: 'beast', icon: '🐺', name: '야수', color: '#a8e063', attr: 'N',
      passiveName: '야생의 본능', passiveText: '아군 크리처 전체 공격 +2 · 전투 시작 시 자연 +1',
      desc: '숲과 들판의 짐승·곤충·새. 무리지어 달려들어 찢어 발긴다.',
      passive: { atkAll: 2, startRes: { N: 1 } } },
    golem: { id: 'golem', icon: '🪨', name: '골렘', color: '#c9b48a', attr: 'M',
      passiveName: '철벽의 룬', passiveText: '아군 크리처 전체 최대 HP +4 · 수호 부여',
      desc: '돌과 쇠, 룬으로 빚은 인공 존재. 굳건한 벽이 되어 아군을 지킨다.',
      passive: { hpAll: 4, guardAll: true } },
    fairy: { id: 'fairy', icon: '✨', name: '요정', color: '#ffb3f0', attr: 'M',
      passiveName: '별빛의 가호', passiveText: '매 내 턴 시작 시 마나 +1 · 영웅 HP +1 회복 · 전투 시작 시 마나 +1',
      desc: '별빛과 숲의 작은 정령들. 마력과 치유로 아군을 감싼다.',
      passive: { perTurnRes: { M: 1 }, perTurnHeroHeal: 1, startRes: { M: 1 } } }
  };
  /* 속성 × 종족 복합 추가 패시브 — 기본 종족 패시브에 중첩 */
  MD.COMBO_SYNERGIES = [
    { id: 'goblin_gold', tribe: 'goblin', attrs: ['G'], icon: '💰', name: '황금 약탈단', desc: '매 내 턴 시작 시 골드 +1 · 전투 시작 시 상대 영웅에게 3 피해', effects: { perTurnRes: { G: 1 }, startEnemyDmg: 3 } },
    { id: 'human_light', tribe: 'human', attrs: ['L'], icon: '🛡️', name: '성광 기사단', desc: '아군 크리처 최대 HP +2 · 매 내 턴 시작 시 빛 +1', effects: { hpAll: 2, perTurnRes: { L: 1 } } },
    { id: 'elf_nature', tribe: 'elf', attrs: ['N'], icon: '🌳', name: '세계수 파수꾼', desc: '매 내 턴 시작 시 아군 크리처 전체 HP +1 · 자연 +1', effects: { perTurnHealAll: 1, perTurnRes: { N: 1 } } },
    { id: 'undead_dark', tribe: 'undead', attrs: ['D'], icon: '💀', name: '불멸의 군단', desc: '내 크리처를 소환할 때마다 상대 영웅에게 1 피해 · 매 내 턴 시작 시 어둠 +1', effects: { onSummonEnemyDmg: 1, perTurnRes: { D: 1 } } },
    { id: 'vampire_dark', tribe: 'vampire', attrs: ['D'], icon: '🩸', name: '혈월의 귀족', desc: '아군 크리처 공격 +1 · 매 내 턴 시작 시 영웅 HP +2 회복', effects: { atkAll: 1, perTurnHeroHeal: 2 } },
    { id: 'dragon_gold', tribe: 'dragon', attrs: ['G'], icon: '🐉', name: '화염 제국', desc: '아군 크리처 공격 +2 · 전투 시작 시 상대 영웅에게 2 피해', effects: { atkAll: 2, startEnemyDmg: 2 } },
    { id: 'aquatic_mana', tribe: 'aquatic', attrs: ['M'], icon: '🌊', name: '심해의 해일', desc: '매 내 턴 시작 시 마나 +1 · 아군 크리처 최대 HP +2', effects: { perTurnRes: { M: 1 }, hpAll: 2 } },
    { id: 'golem_mana', tribe: 'golem', attrs: ['M'], icon: '🪨', name: '룬 방벽', desc: '아군 크리처 최대 HP +3 · 전투 시작 시 마나 +1', effects: { hpAll: 3, startRes: { M: 1 } } },
    { id: 'fairy_mana', tribe: 'fairy', attrs: ['M'], icon: '✨', name: '별빛 가호', desc: '매 내 턴 시작 시 영웅 HP +2 회복 · 마나 +1', effects: { perTurnHeroHeal: 2, perTurnRes: { M: 1 } } },
    { id: 'beast_nature', tribe: 'beast', attrs: ['N'], icon: '🐺', name: '대자연의 포효', desc: '아군 크리처 공격 +2 · 전투 시작 시 자연 +2', effects: { atkAll: 2, startRes: { N: 2 } } },
    { id: 'dragon_gold_dark', tribe: 'dragon', attrs: ['G', 'D'], icon: '🔥', name: '쌍룡 제국', desc: '아군 크리처 공격 +2 · 전투 시작 시 상대 영웅에게 3 피해', effects: { atkAll: 2, startEnemyDmg: 3 } },
    { id: 'human_gold_light', tribe: 'human', attrs: ['G', 'L'], icon: '👑', name: '황금 성기사단', desc: '매 내 턴 시작 시 골드 +1 · 빛 +1 · 아군 크리처 최대 HP +1', effects: { perTurnRes: { G: 1, L: 1 }, hpAll: 1 } },
    { id: 'fairy_nature_mana', tribe: 'fairy', attrs: ['N', 'M'], icon: '🍄', name: '요정의 숲', desc: '매 내 턴 시작 시 마나 +1 · 아군 크리처 전체 HP +1', effects: { perTurnRes: { M: 1 }, perTurnHealAll: 1 } },
    { id: 'golem_mana_light', tribe: 'golem', attrs: ['M', 'L'], icon: '⚙️', name: '성광의 골렘군', desc: '아군 크리처 최대 HP +3 · 전투 시작 시 빛 +1', effects: { hpAll: 3, startRes: { L: 1 } } },
    { id: 'undead_dark_mana', tribe: 'undead', attrs: ['D', 'M'], icon: '📖', name: '죽음의 마도서', desc: '매 내 턴 시작 시 어둠 +1 · 마나 +1', effects: { perTurnRes: { D: 1, M: 1 } } }
  ];
  MD.COMBO_BY_ID = {};
  MD.COMBO_SYNERGIES.forEach(function (cb) { MD.COMBO_BY_ID[cb.id] = cb; });
  MD.comboAttrText = function (attrs) { return (attrs || []).map(function (a) { return ((MD.ATTRS[a] || {}).name || a) + ' ' + a; }).join(' + '); };

  /* ---------- 878장 전 카드 종족 매핑 (결정적) ---------- */
  MD.CARD_TRIBE = {}; MD.TOKEN_TRIBE = {}; MD.TRIBE_SOURCE = {};
  (function () {
    var TAG_PRIO = ['dragon', 'undead', 'vampire', 'aquatic', 'elf'];
    var NAME_RULES = [
      ['fairy', /페어리|요정|정령|영령|스프라이트|윌오위습|사역마|도깨비불|마법부엉이|별빛 나방|마나 방울|하수인/],
      ['goblin', /고블린|머드|오거|오크|랫맨/],
      ['dragon', /드래곤|용인|비룡|지룡|어린용|천년용|흑룡|그린드래곤|오로라룡|용의 |용의$|파멸기계:용/],
      ['aquatic', /인어|고래|상어|돌고래|해파리|오징어|문어|해일|쓰나미|바다|파도|낚시꾼|물귀신|해저|물의 하수인/],
      ['undead', /해골|스켈레톤|구울|좀비|망령|유령|원혼|망자|사신|시체|무덤|묘지|영혼|죽은|죽음|사령|공동묘지|유체이탈|비명/],
      ['vampire', /뱀파이어|흡혈|피의|혈월|피빛|서큐버스|데몬|악마|데빌|마녀|만티코어|나이트메어|지옥|저주|타락|심연|암흑|어둠의|그림자/],
      ['golem', /골렘|기계|오토마타|파멸기계|시계태엽|거신|공성탱크|공성추|과학생물|신체합성|신체분리|신체강탈/],
      ['beast', /늑대|호랑이|곰|사자:|표범|여우|사냥개|독수리|매 정찰병|매의 환영|뱀|거미|멧돼지|돼지|코뿔소|하이에나|코끼리|하마|슬라임|벌|개미|쥐|다람쥐|고양이|박쥐|사슴|알파카|그리핀|키메라|야수|웜|나방|거북|물개|들소|까마귀|전서 부엉이|부엉이|매$|거대한 뱀|반시 뱀|천둥갈기|악토테리움|슈르카|투망거미|잠입거미|거대거미|숲멧돼지|약초 사슴|새싹 곰돌이|그림자 표범|도토리 다람쥐|무리위협|무리 사냥|야생의 포효|발톱|겨울잠|나눠먹기|지휘 사냥|포획|유인|펭귄/]
    ];
    var FIRE_RX = /화염|불꽃|이프리트|마그마|불사조|화산|이터널 파이어|화형식|산불/;
    var HUMAN_RX = /기사|전사|대장|왕|여왕|제왕|성왕|영웅왕|시민|병사|무희|음유시인|광대|상인|해적|바바리안|방랑자|드워프|궁수|사냥꾼|교수|학자|나무꾼|화전민|낚시꾼|도둑|건달|경비병|용병|대장장이|연금술사|마법사|마술사|성직자|수녀|사제|주교|승려|여사제|성기사|팔라딘|발키리|천사|카메라걸|경호원|현상금|교역|신관|집사|기수|선원|농부|약초꾼|민병대/;
    var ATTR_FALLBACK = { G: 'human', M: 'human', L: 'human', D: 'undead', N: 'beast' };
    function classify(def, tags) {
      if (!def) return null;
      var i, j, nm = String(def.name || '');
      for (i = 0; i < TAG_PRIO.length; i++) if ((tags || []).indexOf(TAG_PRIO[i]) >= 0) return { tribe: TAG_PRIO[i], src: 'tag' };
      for (j = 0; j < NAME_RULES.length; j++) if (NAME_RULES[j][1].test(nm)) return { tribe: NAME_RULES[j][0], src: 'name' };
      if (def.attr === 'G' && FIRE_RX.test(nm)) return { tribe: 'dragon', src: 'fire' };
      if (HUMAN_RX.test(nm)) return { tribe: 'human', src: 'name' };
      return { tribe: ATTR_FALLBACK[def.attr] || 'human', src: 'attr' };
    }
    (MD.CARDS || []).forEach(function (c) {
      var tags = (MD.TAG_MAP && MD.TAG_MAP.card_tags && MD.TAG_MAP.card_tags[c.id]) || [];
      var r = classify(c, tags); if (!r) return;
      MD.CARD_TRIBE[c.id] = r.tribe; MD.TRIBE_SOURCE[c.id] = r.src;
    });
    Object.keys(MD.TOKENS || {}).forEach(function (tid) {
      var t = MD.TOKENS[tid]; if (!t) return;
      var tags = (MD.TAG_MAP && MD.TAG_MAP.token_tags && MD.TAG_MAP.token_tags[tid]) || [];
      var r = classify(t, tags);
      MD.TOKEN_TRIBE[tid] = r ? r.tribe : 'human';
    });
    MD.classifyTribe = classify;
  })();
  MD.tribeOf = function (id) {
    if (!id) return null;
    var sp = (MD.splitVariantId ? MD.splitVariantId(id) : null) || { baseId: id };
    var bid = sp.baseId || id;
    return MD.CARD_TRIBE[bid] || MD.TOKEN_TRIBE[bid] || MD.CARD_TRIBE[id] || MD.TOKEN_TRIBE[id] || null;
  };
  MD.tribeInfo = function (tribeId) { return MD.TRIBES[tribeId] || null; };
  /* v95: 변종 ID 안전 해석 — '기본ID#태그'(+1 · −1 · 속성 변종)를 Proxy 지원 여부와 무관하게 카드 정의로 푼다.
     · MD.CARD[id] 가 변종을 돌려주지 못하는 환경(구형 WebView 등)에서도 종족·속성 집계에서 변종 카드가 빠지지 않는다.
     · +1/−1 변종은 기본 카드와 같은 종족·속성, 속성 변종(#G/#M/#L/#D/#N)은 바뀐 속성을 쓴다. */
  MD.resolveCardDef = function (id) {
    if (id == null) return null;
    var direct = MD.CARD[id];
    if (direct) return direct;
    var sp = (MD.splitVariantId ? MD.splitVariantId(id) : null) || { baseId: id, tag: null };
    var base = MD.CARD[sp.baseId];
    if (!base) return null;
    if (sp.tag && MD.variantDef && MD.variantKind && MD.variantKind(sp.tag)) return MD.variantDef(sp.baseId, sp.tag) || base;
    return base;
  };
  /* v95: 변종(속성 변종 포함)을 반영한 카드 속성 — '기본ID#G' → 'G', +1/−1 변종 → 기본 속성 */
  MD.cardAttrOf = function (id) {
    var sp = (MD.splitVariantId ? MD.splitVariantId(id) : null) || { baseId: id, tag: null };
    if (sp.tag && MD.VARIANT_ATTRS && MD.VARIANT_ATTRS.indexOf(sp.tag) >= 0) return sp.tag;
    var c = MD.resolveCardDef(id);
    if (c && c.attr) return c.attr;
    var b = MD.CARD[sp.baseId];
    return (b && b.attr) || null;
  };
  MD.mergeSynergyEffects = function (list) {
    var out = { startRes: {}, perTurnRes: {}, startEnemyDmg: 0, onSummonEnemyDmg: 0, perTurnHeroHeal: 0, perTurnHealAll: 0, atkAll: 0, hpAll: 0, rebornAll: 0, vampAll: false, guardAll: false };
    (list || []).forEach(function (e) {
      if (!e) return;
      ['startRes', 'perTurnRes'].forEach(function (k) {
        if (e[k]) Object.keys(e[k]).forEach(function (a) { out[k][a] = (out[k][a] || 0) + (e[k][a] || 0); });
      });
      ['startEnemyDmg', 'onSummonEnemyDmg', 'perTurnHeroHeal', 'perTurnHealAll', 'atkAll', 'hpAll', 'rebornAll'].forEach(function (k) { if (e[k]) out[k] += e[k]; });
      if (e.vampAll) out.vampAll = true;
      if (e.guardAll) out.guardAll = true;
    });
    return out;
  };
  /* 덱 12장 종족·속성 분석 — 활성 종족 패시브/복합 시너지/부족 장수/후보 조합 · v95: 변종 카드 포함 집계 + 비종족 카드(outliers)
     (v94 버그: MD.CARD[id] 가 변종 ID에 undefined 를 돌려주는 환경에서 `if (!c) return;` 이 변종 카드를 통째로 건너뛰어 '인간 11/12' 처럼 1장 부족하게 집계됨) */
  MD.deckSynergy = function (cards) {
    var list = Array.isArray(cards) ? cards.slice() : [];
    var n = list.length, counts = {}, attrs = {}, entries = [];
    list.forEach(function (id) {
      var c = MD.resolveCardDef(id); if (!c) return;
      var t = MD.tribeOf(id); if (t) counts[t] = (counts[t] || 0) + 1;
      var at = (MD.cardAttrOf ? MD.cardAttrOf(id) : null) || c.attr;
      if (at) attrs[at] = (attrs[at] || 0) + 1;
      entries.push({ id: id, name: c.name || String(id), tribe: t || '', attr: at || '' });
    });
    var topTribe = null, topCount = 0;
    MD.TRIBE_ORDER.forEach(function (t) { if ((counts[t] || 0) > topCount) { topCount = counts[t] || 0; topTribe = t; } });
    /* v95: 최다 종족(topTribe)이 아닌 카드 목록 — 12/12 인데 발동하지 않을 때 어떤 카드가 종족을 깨는지 바로 보여 준다 */
    var outliers = [];
    if (topTribe) {
      entries.forEach(function (e) {
        if (e.tribe === topTribe) return;
        var td = e.tribe ? MD.TRIBES[e.tribe] : null;
        outliers.push({ id: e.id, name: e.name, tribe: e.tribe || '', tribeName: td ? td.name : '종족 미상', tribeIcon: td ? td.icon : '❓', attr: e.attr || '' });
      });
    }
    var attrKeys = Object.keys(attrs).filter(function (a) { return attrs[a] > 0; }).sort(function (a, b) { return MD.ATTR_ORDER.indexOf(a) - MD.ATTR_ORDER.indexOf(b); });
    var single = !!(n === MD.SYNERGY_DECK_SIZE && topTribe && topCount === MD.SYNERGY_DECK_SIZE);
    var combos = [], candidates = [];
    if (topTribe) {
      MD.COMBO_SYNERGIES.forEach(function (cb) {
        if (cb.tribe !== topTribe) return;
        if (!attrKeys.every(function (a) { return cb.attrs.indexOf(a) >= 0; })) return;
        candidates.push(cb);
        if (single && cb.attrs.length === attrKeys.length) combos.push(cb);
      });
    }
    var tribeDef = topTribe ? MD.TRIBES[topTribe] : null;
    var combo = combos[0] || null;
    var effects = MD.mergeSynergyEffects(single ? [tribeDef && tribeDef.passive, combo && combo.effects] : []);
    return {
      total: n, counts: counts, attrs: attrKeys, attrCounts: attrs, entries: entries, outliers: outliers,
      topTribe: topTribe, topTribeName: tribeDef ? tribeDef.name : '', topTribeIcon: tribeDef ? tribeDef.icon : '', topCount: topCount,
      need: topTribe ? Math.max(0, MD.SYNERGY_DECK_SIZE - topCount) : MD.SYNERGY_DECK_SIZE,
      full: n === MD.SYNERGY_DECK_SIZE, active: single,
      tribe: single ? topTribe : null, tribeName: single && tribeDef ? tribeDef.name : '', tribeIcon: single && tribeDef ? tribeDef.icon : '',
      passiveName: single && tribeDef ? tribeDef.passiveName : '', passiveText: single && tribeDef ? tribeDef.passiveText : '',
      combos: combos, combo: combo, candidateCombos: candidates,
      comboId: combo ? combo.id : '', comboName: combo ? combo.name : '', comboIcon: combo ? combo.icon : '', comboDesc: combo ? combo.desc : '',
      effects: effects
    };
  };
  /* 종족 1종 분석(조합 도감) — 보유/전체, 12장 완성도, 속성·코스트·종류 분포, 핵심 키워드, 복합 시너지 보유 현황 */
  MD.tribeStats = function (tribeId, isOwnedFn) {
    var t = MD.TRIBES[tribeId]; if (!t) return null;
    var ownFn = (typeof isOwnedFn === 'function') ? isOwnedFn : function () { return false; };
    var all = [], attrMap = {}, costDist = { low: 0, mid: 0, high: 0 }, ownedCost = { low: 0, mid: 0, high: 0 };
    var typeDist = { creature: 0, spell: 0 }, kwCounts = {}, ownedN = 0;
    (MD.CARDS || []).forEach(function (c) {
      if (MD.tribeOf(c.id) !== tribeId) return;
      var owned = !!ownFn(c.id); if (owned) ownedN++;
      all.push({ id: c.id, name: c.name, attr: c.attr, type: c.type, rarity: c.rarity, owned: owned });
      var a = c.attr || '?';
      if (!attrMap[a]) attrMap[a] = { n: 0, owned: 0 };
      attrMap[a].n++; if (owned) attrMap[a].owned++;
      var lv1 = (c.lv && c.lv[0]) || {}; var cost = Number(lv1.cost) || 0;
      var bk = cost <= 2 ? 'low' : (cost <= 4 ? 'mid' : 'high');
      costDist[bk]++; if (owned) ownedCost[bk]++;
      typeDist[c.type === 'spell' ? 'spell' : 'creature']++;
      ((lv1.kw && lv1.kw.length ? lv1.kw : (c.kw || []))).forEach(function (k) { var nm = String(k).split(':')[0]; kwCounts[nm] = (kwCounts[nm] || 0) + 1; });
    });
    var total = all.length;
    var attrDist = MD.ATTR_ORDER.map(function (a) {
      var o = attrMap[a] || { n: 0, owned: 0 };
      return { attr: a, name: MD.ATTRS[a].name, n: o.n, owned: o.owned, pct: total ? Math.round(o.n / total * 100) : 0 };
    });
    var combos = MD.COMBO_SYNERGIES.filter(function (cb) { return cb.tribe === tribeId; }).map(function (cb) {
      var pool = 0, ownedPool = 0;
      all.forEach(function (c) { if (cb.attrs.indexOf(c.attr) >= 0) { pool++; if (c.owned) ownedPool++; } });
      return { id: cb.id, tribe: cb.tribe, attrs: cb.attrs.slice(), icon: cb.icon, name: cb.name, desc: cb.desc, effects: cb.effects, pool: pool, ownedPool: ownedPool, need: Math.max(0, MD.SYNERGY_DECK_SIZE - ownedPool), ready: ownedPool >= MD.SYNERGY_DECK_SIZE };
    });
    return {
      tribe: tribeId, def: t, total: total, owned: ownedN,
      need: Math.max(0, MD.SYNERGY_DECK_SIZE - ownedN), ready: ownedN >= MD.SYNERGY_DECK_SIZE,
      pct: Math.min(100, Math.round(ownedN / MD.SYNERGY_DECK_SIZE * 100)),
      ownedPct: total ? Math.round(ownedN / total * 100) : 0,
      attrDist: attrDist, costDist: costDist, ownedCost: ownedCost,
      typeDist: { creature: typeDist.creature, spell: typeDist.spell, creaturePct: total ? Math.round(typeDist.creature / total * 100) : 0, spellPct: total ? Math.round(typeDist.spell / total * 100) : 0 },
      kwCounts: kwCounts, combos: combos, cards: all
    };
  };

  /* ---------------- 기본 보유 & 경제 ---------------- */
  MD.START_GOLD = 500;
  MD.START_GEMS = 60;
  MD.STARTER_OWNED = C.filter(c => c.rarity === 'common' || c.rarity === 'rare').map(c => c.id);

  MD.PACKS = [
    {
      id: 'normal', name: '기본 부스터 팩', short: '기본 팩', tier: 'normal', cost: { gold: 150 }, count: 5,
      desc: '일반~희귀 중심의 표준 부스터. 가끔 영웅급 이상도 등장합니다.',
      img: 'assets/bg/pack_normal.webp',
      odds: [['common', 55], ['rare', 32], ['epic', 10], ['legend', 2.4], ['hero', 0.6]],
      primordialOdds: 0.05   // ✦ 태초: 카드 1장당 0.05% (별도 독립 추첨 · 팩 5장 기준 약 0.25%)
    },
    {
      id: 'premium', name: '프리미엄 팩', short: '프리미엄 팩', tier: 'premium', cost: { gems: 40 }, altCost: { gold: 600 }, count: 5,
      desc: '희귀 이상만 등장! 에픽·전설 확률 대폭 UP, 영웅급 1장 이상 확정.',
      img: 'assets/bg/pack_premium.webp', minRarity: 'rare', guaranteeEpic: 1,
      odds: [['rare', 36], ['epic', 42], ['legend', 17], ['hero', 5]],
      primordialOdds: 0.15   // ✦ 태초: 카드 1장당 0.15% (팩 5장 기준 약 0.75%)
    },
    {
      id: 'royal', name: '황실 전설 확정 팩', short: '황실 전설 팩', tier: 'royal', cost: { gems: 90 }, count: 5,
      desc: '전설 이상 1장 이상 확정! 황실의 보석함에서 최고의 한 장을 뽑아라.',
      img: 'assets/bg/pack_royal.webp', guaranteeLegend: 1,
      odds: [['rare', 22], ['epic', 53], ['legend', 20], ['hero', 5]],
      primordialOdds: 0.5    // ✦ 태초: 카드 1장당 0.5% (팩 5장 기준 약 2.5%)
    },
    /* v82: ⚡ G3·G4 확장팩 부스터 — 원작 G3 「천년전쟁」 · G4 「빛과 어둠의 경계」 + 신규 10장(pack 'G34')만 등장 · 고등급 확률 보정 */
    {
      id: 'G34', name: '⚡ G3·G4 확장팩 부스터', short: 'G3·G4 확장팩', tier: 'g34', cost: { gold: 300 }, count: 5,
      desc: '원작 G3 「천년전쟁」·G4 「빛과 어둠의 경계」 카드만! 확장팩 신규 10장(매복·결계) 포함 · 고등급 확률 보정.',
      img: 'assets/bg/pack_royal.webp', minRarity: 'rare', guaranteeEpic: 1,
      cardPacks: ['G3', 'G4', 'G34'],
      odds: [['rare', 22], ['epic', 44], ['legend', 24], ['hero', 10]],
      primordialOdds: 0.12   // ✦ 태초: G3·G4 태초 8종 · 카드 1장당 0.12%
    }
  ];
  MD.ATTR_PACKS = MD.ATTR_ORDER.map((a, i) => ({
    id: 'attr_' + a, name: MD.ATTRS[a].name + ' 특화 팩', short: MD.ATTRS[a].name + ' 팩', tier: 'attr', attr: a,
    cost: { gold: 180 }, count: 4, img: 'assets/bg/pack_normal.webp',
    desc: MD.ATTRS[a].name + ' 속성 카드만 4장! 원하는 속성 덱을 빠르게 완성하세요.',
    odds: [['common', 52], ['rare', 32], ['epic', 12], ['legend', 3], ['hero', 1]],
    // ✦ 태초: 전 5속성 모두 해당 속성 태초 카드 1종씩 보유 → 카드 1장당 0.08%
    primordialOdds: 0.08
  }));
  MD.PACK_BY_ID = {};
  MD.PACKS.concat(MD.ATTR_PACKS).forEach(p => { MD.PACK_BY_ID[p.id] = p; });
  MD.STARLIGHT = {
    exchange: [{ need: 300, pack: 'normal', label: '기본 팩 교환' }, { need: 700, pack: 'premium', label: '프리미엄 팩 교환' }],
    /* ⚗️ 카드 조합소 — ✨ 별빛을 소모해 상위 등급 카드를 확정 조합(미보유 우선, 전부 보유 시 중복)
       ✦ 태초(primordial)는 조합 대상이 아니며 팩 뽑기로만 등장한다. */
    craft: [
      { id: 'craft_rare', from: 'common', to: 'rare', need: 60, label: '일반 → 희귀 확정 조합' },
      { id: 'craft_epic', from: 'rare', to: 'epic', need: 180, label: '희귀 → 영웅급 확정 조합' },
      { id: 'craft_legend', from: 'epic', to: 'legend', need: 450, label: '영웅급 → 전설 확정 조합' },
      { id: 'craft_hero', from: 'legend', to: 'hero', need: 1200, label: '전설 → 신화 확정 조합' }
    ],
    craftNote: '✦ 태초(primordial) 등급은 조합 불가 · 뽑기 전용'
  };
  MD.CRAFT_PACK = { id: 'craft', name: '카드 조합', short: '조합', tier: 'craft', count: 1, img: 'assets/bg/pack_normal.webp' };
  MD.rarityName = r => (MD.RARITY[r] || MD.RARITY.common).name;

  /* ---------------- 추천 덱 프리셋 ---------------- */
  MD.PRESETS = [
    { id: 'pre_gold', name: '황금 성기사단', desc: '수호와 치유로 버티며 반격하는 빛·골드 덱', cards: ['g_knight', 'g_bomber', 'g_goldarmor', 'g_captain', 'g_trade', 'g_firebomb', 'l_priest', 'l_acolyte', 'l_paladin', 'l_heal', 'l_judgment', 'l_purify'] },
    { id: 'pre_storm', name: '폭풍과 그림자', desc: '주문과 속공으로 빠르게 압박하는 마나·어둠 덱', cards: ['m_ice_mage', 'm_storm', 'm_scholar', 'm_fireball', 'm_frostshield', 'm_warp', 'd_skeleton', 'd_ghoul', 'd_assassin', 'd_vampire', 'd_soulthief', 'd_contract'] },
    { id: 'pre_nature', name: '대자연의 맹세', desc: '회복과 독, 소환으로 판을 키우는 자연 중심 덱', cards: ['n_archer', 'n_wolf', 'n_druid', 'n_poison', 'n_grace', 'n_call', 'l_priest', 'l_paladin', 'l_heal', 'l_judgment', 'g_knight', 'g_goldarmor'] },
    { id: 'pre_chaos', name: '혼돈의 삼중주', desc: '3속성 자원을 자유롭게 굴리는 고난도 전략 덱', cards: ['g_bomber', 'g_firebomb', 'g_captain', 'g_trade', 'm_ice_mage', 'm_storm', 'm_fireball', 'm_scholar', 'd_skeleton', 'd_assassin', 'd_ghoul', 'd_soulthief'] }
  ];

  /* ---------------- AI 덱 ---------------- */
  MD.AI_DECKS = {
    beginner: [
      { name: '라케의 습격단', cards: ['g_knight', 'g_bomber', 'g_goldarmor', 'g_captain', 'g_firebomb', 'g_trade', 'n_archer', 'n_wolf', 'n_druid', 'n_poison', 'n_grace', 'n_call'] }
    ],
    intermediate: MD.PRESETS.map(p => ({ name: p.name, cards: p.cards.slice() })),
    master: [
      { name: '황금 제국', cards: ['g_warlord', 'g_hero_kadan', 'g_golem', 'g_goldarmor', 'g_captain', 'g_oath', 'm_witchlady', 'm_archmage', 'm_icegiant', 'm_frostshield', 'm_drain', 'm_fireball'] },
      { name: '심연의 군단', cards: ['d_lord', 'd_reaper', 'd_vampire', 'd_assassin', 'd_curse', 'd_contract', 'l_archangel', 'l_sanctuary', 'l_angel', 'l_paladin', 'l_judgment', 'l_blessing'] },
      { name: '에린의 수호자', cards: ['n_avatar', 'n_worldtree', 'n_trent', 'n_druid', 'n_call', 'n_thorns', 'l_angel', 'l_sanctuary', 'l_heal', 'g_warlord', 'g_golem', 'g_oath'] },
      { name: '차원의 폭풍', cards: ['m_archmage', 'm_witchlady', 'm_icegiant', 'm_scholar', 'm_warp', 'm_drain', 'd_lord', 'd_reaper', 'd_curse', 'n_avatar', 'n_druid', 'n_thorns'] },
      { name: '빛의 심판', cards: ['l_sanctuary', 'l_archangel', 'l_angel', 'l_paladin', 'l_blessing', 'l_judgment', 'm_archmage', 'm_witchlady', 'm_frostshield', 'm_fireball', 'm_scholar', 'm_warp'] }
    ]
  };

  /* v9: 빠른 대전 보상 2~3배 상향 (승리 시 골드·💎·✨·EXP / 패배 시 참여 보상 80G·✨15·EXP+15) */
  MD.QUICK_MODES = [
    { id: 'beginner', name: '초급', sub: '수련생의 손놀림', desc: '기본기를 익히는 초보 AI. 승리 보상 200G · 💎10 · ✨30', reward: 200, gems: 10, starlight: 30, exp: 40, lv: 0 },
    { id: 'intermediate', name: '중급', sub: '노련한 전술가', desc: '추천 덱으로 싸우는 중급 AI. 승리 보상 320G · 💎18 · ✨50', reward: 320, gems: 18, starlight: 50, exp: 50, lv: 1 },
    { id: 'master', name: '마스터', sub: '전설의 도전자', desc: '전설·신화 카드로 무장한 최강 AI. 승리 보상 500G · 💎30 · ✨80', reward: 500, gems: 30, starlight: 80, exp: 60, lv: 2 }
  ];
  MD.QUICK_DEFEAT_REWARD = { gold: 80, starlight: 15, exp: 15 };

  /* ---------------- 스토리: 에린 연대기 (시즌 1~4 = 24장) ---------------- */
  MD.STORY_SEASONS = [
    {
      id: 1, name: '에린의 그림자', from: 1, to: 6,
      sub: '시즌 1 · 에린의 그림자 (1~6장)',
      desc: '초원의 약탈자부터 에린을 삼키려던 흑룡 여왕까지 — 에린의 평화를 지키는 첫 번째 이야기.',
      bonus: { gold: 1000, gems: 100, packs: 1 },
      bonusText: '황실 전설팩 1개 + 💎100 + 1,000G'
    },
    {
      id: 2, name: '신들의 균열', from: 7, to: 12,
      sub: '시즌 2 · 신들의 균열 (7~12장)',
      desc: '흑룡이 봉인된 뒤, 에린을 지탱하던 고대 신들의 봉인이 갈라지기 시작한다. 태초의 힘을 쥔 자들이 깨어난다.',
      bonus: { gold: 2500, gems: 200, packs: 2 },
      bonusText: '황실 전설팩 2개 + 💎200 + 2,500G'
    },
    {
      id: 3, name: '별빛의 성전', from: 13, to: 18,
      sub: '시즌 3 · 별빛의 성전 (13~18장)',
      desc: '신들의 균열이 봉인된 뒤, 밤하늘에 별빛으로 모습을 드러낸 성전. 여섯 시험을 통과하고 별의 계약을 얻어라.',
      bonus: { gold: 3000, gems: 250, packs: 2 },
      bonusText: '황실 전설팩 2개 + 💎250 + 3,000G'
    },
    {
      id: 4, name: '영원의 왕좌', from: 19, to: 24,
      sub: '시즌 4 · 영원의 왕좌 (19~24장)',
      desc: '별빛 성전의 가장 깊은 곳, 시간마저 잠든 영원의 왕좌가 모습을 드러낸다. 왕좌를 차지하려는 자들과, 그것을 지키는 최후의 왕이 기다린다.',
      bonus: { gold: 5000, gems: 400, packs: 3 },
      bonusText: '황실 전설팩 3개 + 💎400 + 5,000G'
    },
    {
      id: 5, name: '침묵의 경계', from: 25, to: 30, hidden: true,
      sub: '시즌 5 · 침묵의 경계 (25~30장)',
      desc: '영원의 왕마저 잠든 뒤, 왕좌 너머의 균열이 열리며 드러난 에린의 기록에 없는 미지의 영역. 봉인된 경계 너머에서 여섯 수호자가 기다린다.',
      bonus: { gold: 10000, gems: 777, packs: 5 },
      bonusText: '황실 전설팩 5개 + 💎777 + 10,000G'
    },
    {
      id: 6, name: '균열 너머', from: 31, to: 36, hidden: true,
      sub: '시즌 6 · 균열 너머 (31~36장)',
      desc: '경계마저 무너진 뒤, 균열 너머의 뒤집힌 세계가 드러난다. 별이 거꾸로 뜨고 시간이 태엽처럼 감기는 땅에서, 여섯 수호자가 최후의 문을 지킨다.',
      bonus: { gold: 15000, gems: 1000, packs: 6 },
      bonusText: '황실 전설팩 6개 + 💎1,000 + 15,000G'
    }
  ];

  MD.STORY = [
    /* ===================== 시즌 1 · 에린의 그림자 (1~6장) ===================== */
    {
      no: 1, season: 1, title: '초원의 약탈자', sub: '시즌 1 · 에린의 그림자 · 제1장', bossName: '약탈자 두목 라케', bossImg: 'assets/bg/portraits/boss1.webp',
      lore: '에린 초원의 통행로를 막아선 도적단의 두목. 큰 소리와 큰 칼이 트레이드마크지만, 마을 사람들은 그를 무서워하기보다 어처구니없어한다.',
      quote: '이 초원은 내 구역이야! 통행세를 내놓고 꼬리를 내려라!', taunt: '어이, 꼬마야! 그 정도 수작으로 날 잡을 생각이야?',
      desc: '에린 초원을 어지럽히는 도적단의 두목. 첫 전투로 기본을 익혀 보자.',
      guide: { attrs: ['G', 'N'], style: '초반 속공 · 주도권 장악',
        tips: [
          '보스에 특수 능력이 없어 정면 수 싸움이 통하는 첫 관문입니다.',
          '1~2코스트 크리처로 레인을 먼저 채워 수적 우위와 주도권을 잡으세요.',
          '속공(rush) 크리처는 소환한 턴에도 바로 공격하니, 초반부터 영웅 HP를 깎아 빠르게 끝내세요.'
        ] },
      deck: ['g_knight', 'g_bomber', 'g_goldarmor', 'g_captain', 'g_firebomb', 'g_trade', 'n_archer', 'n_wolf', 'n_druid', 'n_poison', 'n_grace', 'n_call'],
      passive: null, passiveText: '특수 능력 없음', ai: 'beginner', bossHp: 20,
      winQuote: '크윽… 이 초원이… 너에게 빼앗기다니…. 좋아, 오늘은 내가 진 거다!', loseQuote: '흐하하! 겁도 없이 덤벼들다니, 다음엔 더 세게 짓밟아 주지!',
      reward: { gold: 300, gems: 20, starlight: 50, card: 'n_druid', pack: 'normal', repeat: { gold: 150, gems: 5, starlight: 20 } }
    },
    {
      no: 2, season: 1, title: '얼어붙은 탑', sub: '시즌 1 · 에린의 그림자 · 제2장', bossName: '얼음 탑의 마도사 세리나', bossImg: 'assets/bg/portraits/boss2.webp',
      lore: '하늘에 떠 있는 얼음 탑의 주인. 차가운 말투와 달리, 탑 아래 마을의 아이들에게 몰래 눈사람을 만들어 주곤 한다.',
      quote: '내 얼음은 네 열정쯤은 순식간에 식혀 주지.', taunt: '아직도 덥다고 느끼니? 차갑게 식혀 주마.',
      desc: '매 턴 마나를 1씩 추가로 모으는 냉기 마법사. 초급 AI이니 빠른 속공으로 압박하라.',
      guide: { attrs: ['N', 'G'], style: '수호·회복 버티기 · 후반 역전',
        tips: [
          '보스가 매 턴 마나를 1씩 추가로 얻으니, 장기전보다 저코스트 크리처로 초반부터 몰아치세요.',
          '마나 덱은 체력이 낮은 크리처가 많아 골드(G) 광역 주문(화염 폭격·폭약 수레)으로 쉽게 정리됩니다.',
          '자연(N)의 수호·재생 크리처로 주문 피해를 버티며 보스의 손패가 마른 뒤에 역전하세요.'
        ],
        hardTip: '최고 난이도는 영웅이 매 턴 1씩 회복하니, 관통·속공으로 영웅을 계속 때려 회복량을 이기세요.' },
      deck: ['m_ice_mage', 'm_ice_mage', 'm_scholar', 'm_storm', 'm_storm', 'm_frostshield', 'm_fireball', 'm_fireball', 'm_icegiant', 'm_witchlady', 'n_archer', 'n_wolf'],
      passive: { resBonus: { attr: 'M', amt: 1 } }, passiveText: '매 턴 시작 마나 +1', ai: 'beginner', bossHp: 22,
      winQuote: '내 얼음탑이… 무너지다니. 다음에 다시 만나지. 그때는 더 차갑게 준비해 두겠어.', loseQuote: '얼음처럼 차가운 절망을 맛보았지? 얼음 아래에서 다시 도전해 오렴.',
      reward: { gold: 400, gems: 25, starlight: 70, card: 'm_witchlady', pack: 'attr_M', repeat: { gold: 170, gems: 6, starlight: 24 } },
      /* v13: 👑 보스 한정 카드 — 🔥 최고 난이도 격파 시에만 획득 */
      rewardCard: 'b_selina',
      hard: {
        bossHp: 32, ai: 'intermediate',
        passive: { resBonus: { attr: 'M', amt: 1 }, heroRegen: 1 },
        passiveText: '매 턴 마나 +1 · 영웅 1 회복',
        deck: ['b_selina', 'm_archmage', 'm_witchlady', 'm_icegiant', 'm_icegiant', 'm_storm', 'm_storm', 'm_frostshield', 'm_fireball', 'm_fireball', 'm_scholar', 'm_ice_mage']
      }
    },
    {
      no: 3, season: 1, title: '심판의 성당', sub: '시즌 1 · 에린의 그림자 · 제3장', bossName: '심판관 아리에', bossImg: 'assets/bg/portraits/boss3.webp',
      lore: '성당의 심판관. 죄를 묻는 말투는 냉정하지만, 그가 남긴 유언장에는 고아원에 전 재산을 기부하는 문장이 적혀 있었다.',
      quote: '빛 앞에서 너의 죄를 고백하라.', taunt: '심판의 빛은 자비를 베풀지 않는다.',
      desc: '매 턴 영웅이 1씩 회복되는 성기사단. 초급 AI지만 꾸준한 회복은 놓치지 마라.',
      guide: { attrs: ['G', 'M'], style: '순간 화력 · 회복 돌파',
        tips: [
          '보스 영웅이 매 턴 1씩 회복하므로 소모전보다 공격을 끊지 않는 템포가 중요합니다.',
          '빛 덱은 수호·재생 크리처로 버티니, 마법(M) 단일 주문으로 수호 크리처부터 제거하세요.',
          '골드(G)의 속공·고공격력 크리처로 영웅을 직접 노려 회복량을 상쇄하세요.'
        ] },
      deck: ['l_priest', 'l_acolyte', 'l_paladin', 'l_heal', 'l_judgment', 'l_blessing', 'l_angel', 'l_angel', 'l_archangel', 'g_knight', 'g_goldarmor', 'g_warlord'],
      passive: { heroRegen: 1 }, passiveText: '매 턴 시작 영웅 1 회복', ai: 'beginner', bossHp: 24,
      winQuote: '빛이… 너를 선택했군. 나의 심판은 여기서 끝내지. 더 높은 곳에서 다시 보자.', loseQuote: '불경한 자여, 심판의 빛 앞에서 무릎을 꿇어라.',
      reward: { gold: 500, gems: 30, starlight: 90, card: 'l_archangel', pack: 'attr_L', repeat: { gold: 190, gems: 7, starlight: 28 } }
    },
    {
      no: 4, season: 1, title: '그림자 길드', sub: '시즌 1 · 에린의 그림자 · 제4장', bossName: '그림자 길드장 녹스', bossImg: 'assets/bg/portraits/boss4.webp',
      lore: '달빛이 들지 않는 골목의 주인. 정체를 아는 이는 아무도 없지만, 에린의 밤을 지키는 그림자라는 소문만은 널리 퍼져 있다.',
      quote: '그림자 속에서 죽음은 항상 뒤통수에 있지.', taunt: '허, 제법이군. 그럼 이번엔 진짜 그림자를 보여 주지.',
      desc: '모든 크리처가 공격력 +1로 등장하는 그림자 길드. 중급 AI이니 묘지와 부활을 조심하라.',
      guide: { attrs: ['G', 'L'], style: '광역 정리 · 수호 방어',
        tips: [
          '모든 보스 크리처가 공격력 +1로 등장해 저체력 크리처가 쉽게 무너집니다. 수호(guard) 크리처를 앞세우세요.',
          '체력이 낮은 어둠 크리처가 많아 골드(G) 광역 주문(폭약 수레)이 큰 효율을 냅니다.',
          '흡혈·부활로 버티는 크리처에는 빛(L)의 광역·회복으로 맞서며 후반 화력을 쌓으세요.'
        ],
        hardTip: '최고 난이도는 매 턴 어둠 +1로 전개가 빨라집니다. 초반 광역 주문으로 보스 손패를 비워 주세요.' },
      deck: ['d_skeleton', 'd_ghoul', 'd_assassin', 'd_vampire', 'd_soulthief', 'd_curse', 'd_contract', 'd_reaper', 'd_lord', 'n_archer', 'n_wolf', 'n_poison'],
      passive: { boardBuff: { atk: 1, hp: 0 } }, passiveText: '내 크리처 공격력 +1', ai: 'intermediate', bossHp: 26,
      winQuote: '그림자조차 네 앞길을 막지 못하는군… 길드의 문이 닫힌다.', loseQuote: '그림자에 삼켜진 기분은 어때? 영원히 잊지 못할 거야.',
      reward: { gold: 600, gems: 35, starlight: 110, card: 'd_reaper', pack: 'attr_D', repeat: { gold: 210, gems: 8, starlight: 32 } },
      rewardCard: 'b_knox',
      hard: {
        bossHp: 36, ai: 'intermediate',
        passive: { resBonus: { attr: 'D', amt: 1 }, boardBuff: { atk: 1, hp: 0 } },
        passiveText: '매 턴 어둠 +1 · 내 크리처 공격력 +1',
        deck: ['b_knox', 'd_lord', 'd_reaper', 'd_vampire', 'd_assassin', 'd_curse', 'd_contract', 'd_wraith', 'd_blood_priestess', 'd_soul_armor', 'd_hex_doll', 'd_skeleton']
      }
    },
    {
      no: 5, season: 1, title: '고대의 숲', sub: '시즌 1 · 에린의 그림자 · 제5장', bossName: '대현자 실바누스', bossImg: 'assets/bg/portraits/boss5.webp',
      lore: '천 년 넘게 세계수의 뿌리를 지켜 온 숲의 수호자. 그는 나뭇잎 하나가 떨어지는 것도 기억한다.',
      quote: '숲은 너를 기다린 적이 없다. 그러나 숲은 모두를 기억한다.', taunt: '흙으로 돌아갈 시간이다.',
      desc: '영웅이 매 턴 1씩 회복되는 숲의 수호자. 단단한 크리처를 차근차근 돌파하라.',
      guide: { attrs: ['G', 'M'], style: '화력 집중 · 회복 돌파',
        tips: [
          '보스 영웅이 매 턴 1씩 회복하니, 영웅을 계속 직접 때려 회복 이상의 피해를 누적해야 합니다.',
          '자연 크리처는 수호·재생이 강하므로 마법(M) 주문으로 수호 크리처를 먼저 끊으세요.',
          '골드(G)의 관통·속공 크리처는 수호를 뚫고 영웅에게 피해를 넣어 회복량을 상쇄합니다.'
        ] },
      deck: ['n_archer', 'n_wolf', 'n_druid', 'n_trent', 'n_poison', 'n_grace', 'n_call', 'n_thorns', 'n_worldtree', 'n_avatar', 'l_angel', 'l_sanctuary'],
      passive: { heroRegen: 1 }, passiveText: '매 턴 영웅 1 회복', ai: 'intermediate', bossHp: 28,
      winQuote: '숲이 너를 인정하는군… 에린의 마지막 문이 열리려 한다. 부디 그 문 뒤의 어둠을 견뎌 내거라.', loseQuote: '숲으로 돌아가라. 대지가 너를 기억할 것이다.',
      reward: { gold: 700, gems: 40, starlight: 130, card: 'n_worldtree', pack: 'attr_N', repeat: { gold: 230, gems: 9, starlight: 36 } }
    },
    {
      no: 6, season: 1, title: '에린의 흑룡', sub: '시즌 1 · 에린의 그림자 · 최종장', bossName: '흑룡 여왕 모르가나', bossImg: 'assets/bg/portraits/boss6.webp',
      lore: '고대 에린을 불태웠던 흑룡의 여왕. 봉인이 풀리자 그녀는 에린의 왕좌를 다시 차지하려 한다. — 그녀를 잠재운 뒤, 시즌 2 「신들의 균열」이 시작된다.',
      quote: '에린의 왕좌는 나의 것이다. 어리석은 필멸자여, 불꽃에 몸을 바쳐라!', taunt: '그래, 그 눈빛! 드디어 흑룡을 깨웠구나!',
      desc: '에린 연대기 시즌 1의 최종 보스. 어둠·골드·마나 3속성 덱과 크리처 +1/+1로 등장하는 흑룡의 여왕을 쓰러뜨려라!',
      guide: { attrs: ['G', 'L'], style: '광역·수호로 맞서는 정면 승부',
        tips: [
          '보스 크리처가 모두 +1/+1로 등장하니, 체력 높은 수호 크리처와 회복 카드로 전선을 유지하세요.',
          '어둠(D)을 중심으로 골드(G)·마나(M) 카드가 섞여 나오니, 골드(G) 광역 주문과 빛(L) 회복·부활로 교환하며 후반을 노리세요.',
          '흑룡 여왕처럼 몸이 두꺼운 크리처는 관통(pierce)·속공으로 영웅을 직접 노려 빠르게 끝내세요.'
        ],
        hardTip: '최고 난이도는 영웅이 매 턴 1 회복하고 보스 전용 카드가 수호·관통·흡혈로 버티니, 침묵·변신·고화력 관통으로 돌파하세요.' },
      deck: ['d_skeleton', 'd_assassin', 'd_vampire', 'd_curse', 'd_contract', 'd_reaper', 'd_lord', 'm_scholar', 'm_witchlady', 'g_warlord', 'g_hero_kadan', 'g_shieldmaiden'],
      passive: { boardBuff: { atk: 1, hp: 1 } }, passiveText: '내 크리처 +1/+1', ai: 'intermediate', bossHp: 32,
      winQuote: '크아아…! 이 몸이… 꺾이다니…! 에린에 진정한 왕이 태어났구나…! …하지만 조심해라. 내가 지킨 봉인이, 이제 꺾이려 하니…', loseQuote: '어리석은 필멸자여, 내 불꽃 앞에 무릎을 꿇어라!',
      reward: { gold: 900, gems: 50, starlight: 160, card: 'd_lord', pack: 'royal', repeat: { gold: 250, gems: 10, starlight: 40 } },
      rewardCard: 'b_morgana',
      hard: {
        bossHp: 40, ai: 'master',
        passive: { heroRegen: 1, boardBuff: { atk: 1, hp: 1 } },
        passiveText: '매 턴 영웅 1 회복 · 크리처 +1/+1',
        deck: ['b_morgana', 'd_crom', 'd_lord', 'd_reaper', 'd_vampire', 'd_curse', 'd_contract', 'd_assassin', 'm_witchlady', 'm_archmage', 'g_hero_kadan', 'l_sanctuary']
      }
    },

    /* ===================== 시즌 2 · 신들의 균열 (7~12장) ===================== */
    {
      no: 7, season: 2, title: '봉인의 균열', sub: '시즌 2 · 신들의 균열 · 제7장', bossName: '균열의 파수꾼 켈트', bossImg: 'assets/bg/portraits/boss7.webp',
      lore: '흑룡을 봉인한 거대한 황금 문을 천 년째 지켜 온 파수꾼. 문틈에서 새어 나온 균열의 빛에, 그의 갑옷도 금이 가기 시작했다.',
      quote: '멈춰라, 이 문은 너의 힘으로 열 수 없다. …하지만, 어쩌면 너라면.', taunt: '문이 열리고 있다… 안에서 무언가가 깨어났다!',
      desc: '매 턴 골드 +1의 황금 수호 기사. 신규 골드 카드로 무장한 선봉이다.',
      guide: { attrs: ['M', 'D'], style: '제거·약화로 황금 진형 무너뜨리기',
        tips: [
          '보스가 매 턴 골드를 추가로 모아 두꺼운 수호 크리처를 빠르게 전개합니다.',
          '황금 크리처는 방어와 수호가 강하니 마법(M)의 파이어볼·유성 낙하로 앞라인부터 정리하세요.',
          '어둠(D)의 변신·심연의 문으로 고비용 크리처를 무력화하면 자원 싸움에서 앞섭니다.'
        ] },
      deck: ['g_squire', 'g_goldarmor', 'g_shieldmaiden', 'g_captain', 'g_bounty', 'g_boomcart', 'g_golem', 'g_gilded_lion', 'g_warlord', 'g_hero_kadan', 'g_oath', 'g_knight'],
      passive: { resBonus: { attr: 'G', amt: 1 } }, passiveText: '매 턴 골드 +1', ai: 'intermediate', bossHp: 34,
      winQuote: '크윽… 문이… 열렸다. 필멸자여, 부탁한다… 이 문 너머의 신들을 막아 주거라…', loseQuote: '문은 닫혀 있지 않다. 너는 아직 그 문을 열 자격이 없다.',
      reward: { gold: 700, gems: 45, starlight: 120, card: 'g_shieldmaiden', pack: 'attr_G', repeat: { gold: 200, gems: 8, starlight: 30 } }
    },
    {
      no: 8, season: 2, title: '별의 탑', sub: '시즌 2 · 신들의 균열 · 제8장', bossName: '별의 탑주 아스트라', bossImg: 'assets/bg/portraits/boss8.webp',
      lore: '하늘 높이 치솟은 별의 탑. 그녀는 별들의 운명을 읽고, 깨진 별의 조각으로 태초의 현자를 다시 깨우려 한다.',
      quote: '별들이 속삭이네. 너의 운명에는 별 하나가 부족하다고.', taunt: '별이 떨어진다… 네 모든 것을 짓밟고!',
      desc: '매 턴 마나 +1, 영웅 1 회복의 별 마법사. 태초 카드 「별의 현자 엘라하」를 사용한다!',
      guide: { attrs: ['N', 'G'], style: '수호·회복 버티기 · 후반 역전',
        tips: [
          '보스가 매 턴 마나를 1씩 추가로 얻어 주문을 쏟아 내니, 초반부터 수호 크리처를 세워 전선을 지키세요.',
          '마나 크리처는 체력이 낮아 골드(G) 광역 주문으로 한 번에 정리할 수 있습니다.',
          '자연(N)의 재생·수호 크리처와 회복 주문으로 버티며 보스 손패가 마른 뒤 역전하세요.'
        ],
        hardTip: '최고 난이도는 영웅이 매 턴 2씩 회복하고 보스가 마법 내성 3으로 등장하니, 주문보다 크리처 공격으로 승부하세요.' },
      deck: ['m_ice_mage', 'm_storm', 'm_mirror_mage', 'm_scholar', 'm_arcane_tome', 'm_seal', 'm_runic_golem', 'm_meteor', 'm_elatha', 'm_witchlady', 'm_archmage', 'm_icegiant'],
      passive: { resBonus: { attr: 'M', amt: 1 }, heroRegen: 1 }, passiveText: '매 턴 마나 +1 · 영웅 1 회복', ai: 'intermediate', bossHp: 36,
      winQuote: '별들이… 너를 선택했구나. 부탁이야, 엘라하를… 달래 주거라…', loseQuote: '별의 탑에 오른 것을 후회하게 해 주마. 모든 것이 별빛 아래 사라진다.',
      reward: { gold: 800, gems: 50, starlight: 140, card: 'm_runic_golem', pack: 'premium', repeat: { gold: 230, gems: 9, starlight: 34 } },
      rewardCard: 'b_astra',
      hard: {
        bossHp: 44, ai: 'master',
        passive: { resBonus: { attr: 'M', amt: 1 }, heroRegen: 2 },
        passiveText: '매 턴 마나 +1 · 영웅 2 회복',
        deck: ['b_astra', 'm_elatha', 'm_archmage', 'm_witchlady', 'm_icegiant', 'm_meteor', 'm_seal', 'm_arcane_tome', 'm_runic_golem', 'm_mirror_mage', 'm_storm', 'm_ice_mage']
      }
    },
    {
      no: 9, season: 2, title: '황금 성채', sub: '시즌 2 · 신들의 균열 · 제9장', bossName: '심판의 대천사 세라핌', bossImg: 'assets/bg/portraits/boss9.webp',
      lore: '여섯 날개로 하늘의 문을 지키는 대천사. 신들의 균열이 세상을 삼키지 않도록, 그녀는 오직 심판만을 기다려 왔다.',
      quote: '여섯 날개 앞에서 무릎을 꿇어라. 심판은 이미 시작되었다.', taunt: '빛의 심판이 너를 부른다!',
      desc: '영웅이 매 턴 2씩 회복되는 빛의 덱. 태초 「여신 모리안의 강림」까지 지녔으니 순간 화력으로 밀어붙여라!',
      guide: { attrs: ['G', 'M'], style: '속공·고화력으로 회복 돌파',
        tips: [
          '보스 영웅이 매 턴 2씩 회복하니 소모전은 불리합니다. 매 턴 2 이상 피해를 넣는 템포를 유지하세요.',
          '빛 덱의 수호·재생 크리처에는 마법(M) 주문으로 앞라인을 먼저 무너뜨리세요.',
          '골드(G)의 관통 크리처(황금 사자 갈레온 등)는 수호를 뚫고 영웅을 직접 때립니다.'
        ] },
      deck: ['l_priest', 'l_acolyte', 'l_cleric', 'l_paladin', 'l_valkyrie', 'l_crusader', 'l_angel', 'l_sunburst', 'l_archangel', 'l_sanctuary', 'l_morrighan', 'l_blessing'],
      passive: { heroRegen: 2 }, passiveText: '매 턴 영웅 2 회복', ai: 'intermediate', bossHp: 38,
      winQuote: '빛이여… 나를 용서하소서. 필멸자여, 타락한 심판관에게 실제로 마지막 빛이 남아 있음을 증명해 보여라.', loseQuote: '심판의 빛 앞에서 그대의 모든 죄가 드러났다.',
      reward: { gold: 850, gems: 55, starlight: 150, card: 'l_valkyrie', pack: 'attr_L', repeat: { gold: 260, gems: 10, starlight: 38 } }
    },
    {
      no: 10, season: 2, title: '심연의 문', sub: '시즌 2 · 신들의 균열 · 제10장', bossName: '심연의 지배자 아비스', bossImg: 'assets/bg/portraits/boss10.webp',
      lore: '심연의 가장 깊은 곳에서 태초의 흑룡보다 오래 잠들어 있던 지배자. 그녀가 눈을 뜨자, 에린의 모든 그림자가 고개를 들었다.',
      quote: '어둠은 쓰러지지 않는다. 쓰러지는 건 언제나 어둠에 맞서는 자들뿐.', taunt: '심연이 너의 이름을 불렀다…!',
      desc: '매 턴 어둠 +1, 크리처 공격력 +1의 심연 지배자. 태초 「흑룡왕 크롬 바스」를 사용한다!',
      guide: { attrs: ['G', 'L'], style: '광역 정리 · 수호 방어',
        tips: [
          '보스 크리처가 공격력 +1로 등장하고 어둠 자원까지 늘어나 저체력 크리처로는 버티기 어렵습니다.',
          '체력 높은 수호 크리처와 빛(L)의 회복으로 버티며 골드(G) 광역 주문으로 어둠 크리처를 쓸어 담으세요.',
          '흡혈·재생으로 버티는 크리처에는 침묵(저주 인형·마력 봉인)이나 변신으로 회복 효과를 지우세요.'
        ],
        hardTip: '최고 난이도는 「심연의 지배자 아비스」가 재생·흡혈로 버티니, 침묵·변신으로 회복 효과를 먼저 지우고 광역으로 정리하세요.' },
      deck: ['d_skeleton', 'd_assassin', 'd_wraith', 'd_ghoul', 'd_blood_priestess', 'd_hex_doll', 'd_vampire', 'd_soul_armor', 'd_abyss_gate', 'd_king_of_ghouls', 'd_lord', 'd_crom'],
      passive: { resBonus: { attr: 'D', amt: 1 }, boardBuff: { atk: 1, hp: 0 } }, passiveText: '매 턴 어둠 +1 · 크리처 공격력 +1', ai: 'intermediate', bossHp: 40,
      winQuote: '흥… 심연조차 네 앞에서 문을 닫는군. 가 봐라, 세계수의 곁으로… 거기서 모든 것이 끝난다.', loseQuote: '어둠에 삼켜진 이름이 하나 늘었군.',
      reward: { gold: 950, gems: 60, starlight: 170, card: 'd_soul_armor', pack: 'attr_D', repeat: { gold: 290, gems: 12, starlight: 42 } },
      rewardCard: 'b_avis',
      hard: {
        bossHp: 48, ai: 'master',
        passive: { resBonus: { attr: 'D', amt: 1 }, boardBuff: { atk: 1, hp: 0 } },
        passiveText: '매 턴 어둠 +1 · 크리처 공격력 +1',
        deck: ['b_avis', 'd_crom', 'd_lord', 'd_king_of_ghouls', 'd_soul_armor', 'd_abyss_gate', 'd_blood_priestess', 'd_wraith', 'd_hex_doll', 'd_vampire', 'd_curse', 'd_assassin']
      }
    },
    {
      no: 11, season: 2, title: '세계수의 뿌리', sub: '시즌 2 · 신들의 균열 · 제11장', bossName: '세계수를 삼킨 재앙', bossImg: 'assets/bg/portraits/boss11.webp',
      lore: '세계수의 뿌리를 갉아먹은 균열의 덩어리. 한때 숲을 사랑했던 여왕의 모습으로, 에린의 생명을 스스로에게 흡수하고 있다.',
      quote: '모든 뿌리가 나의 것이 되면, 에린은 다시 태어난다. …나 하나를 위해서.', taunt: '세계수가 시들어 간다… 이제 돌아갈 숲도 없다!',
      desc: '매 턴 자연 +1, 영웅 1 회복의 재앙. 태초 「세계수의 여신 케리드웬」을 사용한다!',
      guide: { attrs: ['G', 'M'], style: '화력 집중 · 회복 돌파',
        tips: [
          '보스가 매 턴 자연을 추가로 얻고 영웅이 1씩 회복하니, 빠른 템포로 영웅을 압박해야 합니다.',
          '자연 크리처는 수호·재생이 많아 끌수록 불리합니다. 마법(M) 주문으로 수호 크리처를 먼저 제거하세요.',
          '골드(G)의 관통·속공으로 재생이 회복할 틈을 주지 말고 영웅을 직접 노리세요.'
        ] },
      deck: ['n_archer', 'n_wolf', 'n_spirit_wolf', 'n_druid', 'n_venom_spider', 'n_stag_knight', 'n_bloom', 'n_trent', 'n_forest_guardian', 'n_avatar', 'n_worldtree', 'n_ceridwen'],
      passive: { resBonus: { attr: 'N', amt: 1 }, heroRegen: 1 }, passiveText: '매 턴 자연 +1 · 영웅 1 회복', ai: 'master', bossHp: 42,
      winQuote: '대지가… 다시 숨을 쉬기 시작했구나. 고마워… 이제, 마지막 균열만이 남았다.', loseQuote: '숲은 너를 삼키고, 너는 흙이 되어 세계수의 양분이 될 것이다.',
      reward: { gold: 1050, gems: 70, starlight: 185, card: 'd_king_of_ghouls', pack: 'premium', repeat: { gold: 320, gems: 13, starlight: 46 } }
    },
    {
      no: 12, season: 2, title: '신들의 균열', sub: '시즌 2 · 신들의 균열 · 최종장', bossName: '태초의 균열 아르카나', bossImg: 'assets/bg/portraits/boss12.webp',
      lore: '모든 신화가 시작되고 끝나는 곳. 에린을 만든 태초의 힘이 스스로 형상을 얻었다. 신들의 균열을 봉인하는 마지막 전투가 시작된다.',
      quote: '나는 시작이자 끝이다. 너의 도전도, 승리도, 모두 나의 안에서 다시 잠들리라.', taunt: '태초의 힘이 눈을 뜬다!!',
      desc: '시즌 2 최종 보스. 일반 모드는 빛·마나·골드 3속성과 영웅 회복 1로 정리된 정예 덱이다. 전략을 갖춰 신들의 균열을 봉인하라!',
      guide: { attrs: ['M', 'G', 'L'], style: '유연한 대응 · 고화력 승부',
        tips: [
          '일반 모드는 빛(L)·마나(M)·골드(G) 3속성 덱이며, 태초는 「여신 모리안의 강림」 1장뿐입니다. 보스 영웅은 매 턴 1 회복합니다.',
          '수호·회복으로 버티는 빛 크리처에는 마법(M) 제거 주문과 골드(G) 광역·관통을 섞어 대응하세요.',
          '보스 영웅 회복은 매 턴 1뿐이니, 관통·속공으로 영웅을 직접 노려 회복량보다 큰 피해를 누적하세요.'
        ],
        hardTip: '최고 난이도는 보스가 매 턴 마나까지 얻고 「태초의 균열 아르카나」가 수호·관통·마법 내성 2로 등장하니, 침묵과 고화력 관통으로 돌파하세요.' },
      deck: ['l_cleric', 'l_paladin', 'l_valkyrie', 'l_angel', 'l_crusader', 'l_sunburst', 'l_morrighan', 'm_scholar', 'm_icegiant', 'm_meteor', 'g_shieldmaiden', 'g_warlord'],
      passive: { heroRegen: 1 }, passiveText: '매 턴 영웅 1 회복', ai: 'master', bossHp: 46,
      winQuote: '…그렇구나. 나는 너를 막으려 한 것이 아니라, 너를 기다리고 있었던 것이었구나. 에린이여, 영원히 피어나라…!', loseQuote: '모든 것은 태초로 돌아간다. 에린에 영원은 없으리라.',
      reward: { gold: 1200, gems: 80, starlight: 200, card: 'n_forest_guardian', pack: 'royal', repeat: { gold: 350, gems: 15, starlight: 50 } },
      rewardCard: 'b_arcana',
      hard: {
        bossHp: 54, ai: 'master',
        passive: { resBonus: { attr: 'M', amt: 1 }, heroRegen: 2, boardBuff: { atk: 1, hp: 1 } },
        passiveText: '매 턴 마나 +1 · 영웅 2 회복 · 크리처 +1/+1',
        deck: ['b_arcana', 'l_morrighan', 'd_crom', 'g_nuada', 'm_elatha', 'n_ceridwen', 'g_gilded_lion', 'g_hero_kadan', 'l_crusader', 'm_meteor', 'l_sunburst', 'n_forest_guardian']
      }
    },

    /* ===================== 시즌 3 · 별빛의 성전 (13~18장) ===================== */
    {
      no: 13, season: 3, title: '은빛 관문', sub: '시즌 3 · 별빛의 성전 · 제13장', bossName: '성문의 기사장 알드린', bossImg: 'assets/bg/portraits/boss13.webp',
      lore: '별빛 성전의 첫 관문을 지키는 기사장. 은빛 갑옷에 반사된 별빛이 성문 너머를 환하게 비춘다.',
      quote: '은빛 문 앞에 선 자여, 검을 내리고 성전의 시험을 받아라.', taunt: '성문은 쉽게 열리지 않는다.',
      desc: '매 턴 골드 +1, 크리처 공격력 +1의 성문 수호 기사. 중급 AI의 황금 덱이다.',
      guide: { attrs: ['M', 'D'], style: '제거·약화로 황금 진형 무너뜨리기',
        tips: [
          '보스가 골드를 추가로 얻고 모든 크리처가 공격력 +1로 등장해 압박이 셉니다.',
          '황금 크리처는 수호·방어가 두꺼우니 마법(M) 주문과 유성 낙하로 앞라인부터 잘라 내세요.',
          '어둠(D)의 변신·심연의 문으로 고비용 수호 크리처를 무력화하면 한결 쉬워집니다.'
        ] },
      deck: ['g_squire', 'g_knight', 'g_goldarmor', 'g_shieldmaiden', 'g_captain', 'g_bounty', 'g_boomcart', 'g_trade', 'g_firebomb', 'g_oath', 'g_golem', 'g_gilded_lion'],
      passive: { resBonus: { attr: 'G', amt: 1 }, boardBuff: { atk: 1, hp: 0 } }, passiveText: '매 턴 골드 +1 · 크리처 공격력 +1', ai: 'intermediate', bossHp: 42,
      winQuote: '은빛 문이… 그대를 인정하네. 안으로 들어가시오. 앞의 시험은 더 혹독하리니.', loseQuote: '관문조차 지나지 못하네. 수련을 쌓고 다시 오시오.',
      reward: { gold: 1300, gems: 85, starlight: 220, card: 'g_gilded_lion', pack: 'attr_G', repeat: { gold: 520, gems: 16, starlight: 55 } }
    },
    {
      no: 14, season: 3, title: '별의 대성당', sub: '시즌 3 · 별빛의 성전 · 제14장', bossName: '별노래 사제 리아', bossImg: 'assets/bg/portraits/boss14.webp',
      lore: '별의 노래로 성전을 밝히는 사제. 그녀가 성가를 올리면 대성당의 스테인드글라스가 저절로 빛난다.',
      quote: '별들의 노래를 들어 보셨나요? 치유의 빛이 그대를 감싸리라.', taunt: '별의 노래가 그대의 상처를 노래하고 있어요.',
      desc: '매 턴 영웅 2 회복 + 크리처 +1/+1의 빛의 덱. 꾸준히 회복하니 순간 화력으로 밀어붙여라.',
      guide: { attrs: ['G', 'M'], style: '속공·관통으로 회복 돌파',
        tips: [
          '보스 크리처가 +1/+1, 영웅이 매 턴 2 회복이라 오래 끌수록 불리합니다. 매 턴 2 이상 영웅을 때리세요.',
          '빛 덱의 수호·재생 크리처는 마법(M) 주문으로 앞라인부터 무너뜨리고, 골드(G) 관통·속공으로 영웅을 노리세요.',
          '묘지에서 부활하는 크리처가 많으니, 묘지가 쌓이기 전에 영웅 피해를 마무리하는 편이 좋습니다.'
        ],
        hardTip: '최고 난이도는 영웅 방어 +1까지 더해져 약한 공격이 무효가 됩니다. 고공격력 크리처와 관통·마법으로 한 방 피해를 키우세요.' },
      deck: ['l_acolyte', 'l_priest', 'l_cleric', 'l_paladin', 'l_valkyrie', 'l_angel', 'l_heal', 'l_judgment', 'l_blessing', 'l_sunburst', 'l_archangel', 'l_revive'],
      passive: { heroRegen: 2, boardBuff: { atk: 1, hp: 1 } }, passiveText: '매 턴 영웅 2 회복 · 크리처 +1/+1', ai: 'intermediate', bossHp: 44,
      winQuote: '별의 노래가… 그대의 승리를 노래하네요. 성전의 다음 회랑은 그대로 이어집니다.', loseQuote: '별의 노래 앞에서 그대의 힘은 잦아들었어요. 다시 수련하러 오세요.',
      reward: { gold: 1400, gems: 90, starlight: 235, card: 'l_sunburst', pack: 'attr_L', repeat: { gold: 560, gems: 17, starlight: 58 } },
      /* v19: 👑 보스 한정 카드 — 🔥 최고 난이도 격파 시에만 획득 */
      rewardCard: 'b_ria',
      hard: {
        bossHp: 52, ai: 'master',
        passive: { heroRegen: 2, heroArmor: 1, boardBuff: { atk: 1, hp: 1 } },
        passiveText: '매 턴 영웅 2 회복 · 영웅 방어 +1 · 크리처 +1/+1',
        deck: ['b_ria', 'l_priest', 'l_cleric', 'l_paladin', 'l_valkyrie', 'l_angel', 'l_crusader', 'l_sunburst', 'l_archangel', 'l_sanctuary', 'l_morrighan', 'l_blessing']
      }
    },
    {
      no: 15, season: 3, title: '혜성의 회랑', sub: '시즌 3 · 별빛의 성전 · 제15장', bossName: '혜성 마도사 엘렌', bossImg: 'assets/bg/portraits/boss15.webp',
      lore: '혜성의 꼬리를 따라 별빛 회랑을 누비는 마도사. 그녀가 지팡이를 휘두르면 복도 전체가 별자리로 변한다.',
      quote: '혜성이 가리키는 곳에 별의 심판이 떨어져요!', taunt: '혜성의 꼬리가 그대의 그림자를 태우고 있어요.',
      desc: '매 턴 마나 +1과 동시에 영웅도 1 회복하는 혜성 마도사. 폭발적인 마나 덱이다.',
      guide: { attrs: ['N', 'G'], style: '수호·회복 버티기 · 후반 역전',
        tips: [
          '보스가 매 턴 마나를 추가로 얻고 영웅이 1씩 회복하는 폭발적인 마나 덱입니다.',
          '저체력 마나 크리처가 많아 골드(G) 광역 주문으로 정리하며, 자연(N)의 재생·수호 크리처로 버티세요.',
          '보스의 주문은 단일 피해가 많으니 체력 높은 크리처를 여럿 전개해 화력을 나눠 받으세요.'
        ] },
      deck: ['m_ice_mage', 'm_storm', 'm_mirror_mage', 'm_scholar', 'm_arcane_tome', 'm_frostshield', 'm_fireball', 'm_warp', 'm_seal', 'm_drain', 'm_runic_golem', 'm_icegiant'],
      passive: { resBonus: { attr: 'M', amt: 1 }, heroRegen: 1 }, passiveText: '매 턴 마나 +1 · 영웅 1 회복', ai: 'intermediate', bossHp: 46,
      winQuote: '혜성이 꺾였어요… 하지만 다음 회랑의 별자리는 훨씬 밝을 거예요.', loseQuote: '혜성의 궤도에 휩쓸렸네요. 별밤 아래로 돌아가세요.',
      reward: { gold: 1500, gems: 95, starlight: 250, card: 'm_meteor', pack: 'attr_M', repeat: { gold: 600, gems: 18, starlight: 62 } }
    },
    {
      no: 16, season: 3, title: '그림자 별자리', sub: '시즌 3 · 별빛의 성전 · 제16장', bossName: '별그림자 사냥꾼 베가', bossImg: 'assets/bg/portraits/boss16.webp',
      lore: '별빛이 닿지 않는 별자리를 쫓는 사냥꾼. 달빛이 없는 밤에도 그의 보랏빛 눈만은 또렷하게 빛난다.',
      quote: '가장 어두운 별자리에 숨는 것만이 너를 살려 줄 거라 믿었느냐?', taunt: '그림자 별자리가 너의 이름을 기록하고 있다.',
      desc: '매 턴 어둠 +1과 크리처 +1/+1을 갖춘 그림자 덱. 이제 마스터 AI가 본격적으로 등장한다.',
      guide: { attrs: ['G', 'L'], style: '광역 정리 · 수호 방어',
        tips: [
          '보스 크리처가 +1/+1로 강화되고 마스터 AI가 어둠 자원을 꾸준히 불려 압박합니다.',
          '골드(G)의 광역 주문(폭약 수레·화염 폭격)으로 저체력 어둠 크리처를 한 번에 정리하세요.',
          '빛(L)의 수호·회복 크리처로 전선을 버티고, 흡혈 크리처는 침묵으로 회복을 끊으세요.'
        ],
        hardTip: '최고 난이도는 매 턴 어둠 +2로 전개 속도가 두 배입니다. 초반 광역 주문과 수호 크리처로 템포를 반드시 끊으세요.' },
      deck: ['d_skeleton', 'd_ghoul', 'd_assassin', 'd_wraith', 'd_vampire', 'd_blood_priestess', 'd_hex_doll', 'd_soulthief', 'd_contract', 'd_curse', 'd_soul_armor', 'd_king_of_ghouls'],
      passive: { resBonus: { attr: 'D', amt: 1 }, boardBuff: { atk: 1, hp: 1 } }, passiveText: '매 턴 어둠 +1 · 크리처 +1/+1', ai: 'master', bossHp: 48,
      winQuote: '내 별자리가… 끊어졌군. 별빛 성전의 속삭임에 도달했는지 확인해 봐라.', loseQuote: '그림자 별자리 속에 영원히 새겨졌군.',
      reward: { gold: 1600, gems: 100, starlight: 265, card: 'd_abyss_gate', pack: 'attr_D', repeat: { gold: 640, gems: 19, starlight: 66 } },
      /* v19: 👑 보스 한정 카드 — 🔥 최고 난이도 격파 시에만 획득 */
      rewardCard: 'b_vega',
      hard: {
        bossHp: 55, ai: 'master',
        passive: { resBonus: { attr: 'D', amt: 2 }, boardBuff: { atk: 1, hp: 1 } },
        passiveText: '매 턴 어둠 +2 · 크리처 +1/+1',
        deck: ['b_vega', 'd_assassin', 'd_wraith', 'd_vampire', 'd_blood_priestess', 'd_hex_doll', 'd_curse', 'd_contract', 'd_soul_armor', 'd_abyss_gate', 'd_king_of_ghouls', 'd_crom']
      }
    },
    {
      no: 17, season: 3, title: '세계수의 별실', sub: '시즌 3 · 별빛의 성전 · 제17장', bossName: '별꽃 수호자 플로라', bossImg: 'assets/bg/portraits/boss17.webp',
      lore: '세계수의 뿌리 곁에 자란 별꽃을 돌보는 요정. 밤이 되면 그녀의 뿔과 머리칼에 스며든 별꽃이 은은하게 빛난다.',
      quote: '별꽃은 밤에만 피어나요. 대지의 약속을 지키러 오셨나요?', taunt: '별꽃이 그대의 발자국을 따라 피어나고 있어요.',
      desc: '매 턴 자연 +1과 영웅 2 회복을 지닌 자연 덱. 뿌리처럼 끈질긴 수호자가 길을 막는다.',
      guide: { attrs: ['G', 'M'], style: '화력 집중 · 회복 돌파',
        tips: [
          '보스가 매 턴 자연을 추가로 얻고 영웅이 2씩 회복하니, 느린 덱으로는 회복량을 이기지 못합니다.',
          '재생·수호로 버티는 자연 크리처는 마법(M) 주문과 침묵으로 끊고, 골드(G) 관통·속공으로 영웅을 노리세요.',
          '늑대 토큰과 회복 주문이 계속 나오니 광역 주문을 한 장 이상 챙겨 두면 전선 정리가 쉽습니다.'
        ] },
      deck: ['n_archer', 'n_wolf', 'n_spirit_wolf', 'n_druid', 'n_venom_spider', 'n_stag_knight', 'n_grace', 'n_call', 'n_poison', 'n_bloom', 'n_thorns', 'n_trent'],
      passive: { resBonus: { attr: 'N', amt: 1 }, heroRegen: 2 }, passiveText: '매 턴 자연 +1 · 영웅 2 회복', ai: 'master', bossHp: 50,
      winQuote: '별꽃이 활짝 피었어요… 성전의 중심부로 가는 길을 열어 드릴게요.', loseQuote: '대지로 돌아가세요. 별꽃이 그대의 자리를 기억할 거예요.',
      reward: { gold: 1750, gems: 110, starlight: 285, card: 'n_avatar', pack: 'attr_N', repeat: { gold: 700, gems: 21, starlight: 70 } }
    },
    {
      no: 18, season: 3, title: '별빛의 성전', sub: '시즌 3 · 별빛의 성전 · 최종장', bossName: '별빛의 대주교 루시엔', bossImg: 'assets/bg/portraits/boss18.webp',
      lore: '별빛 성전을 세운 대주교. 무수한 별의 노래를 한 몸에 새긴 그녀는 성전의 문이 열리는 날을 천 년째 기다려 왔다.',
      quote: '별빛이 한자리에 모였도다. 그대의 힘을 성전에 바치겠느냐?', taunt: '성전의 별들이 모두 그대를 향하고 있다!',
      desc: '시즌 3 최종 보스. 매 턴 빛 +1, 영웅 2 회복, 영웅 방어 +1, 크리처 +1/+1. 태초 「여신 모리안의 강림」까지 지닌 별빛 덱을 무너뜨려라!',
      guide: { attrs: ['G', 'M', 'D'], style: '관통·제거로 성전 무너뜨리기',
        tips: [
          '시즌 3 최종 보스. 보스 크리처 +1/+1, 영웅 2 회복에 영웅 방어 +1까지 갖춰 약한 공격이 무효가 됩니다.',
          '고공격력 크리처와 관통으로 영웅 방어를 뚫고, 마법(M)·어둠(D)의 제거 주문으로 수호 크리처를 먼저 끊으세요.',
          '태초 크리처는 침묵·변신으로 무력화하면 승부가 쉬워집니다.'
        ],
        hardTip: '최고 난이도는 빛 자원 +2에 다른 속성 태초 카드까지 섞여 나옵니다. 광역과 침묵을 아끼지 말고 초반부터 템포를 잡으세요.' },
      deck: ['l_cleric', 'l_paladin', 'l_valkyrie', 'l_angel', 'l_crusader', 'l_sunburst', 'l_archangel', 'l_sanctuary', 'l_revive', 'l_blessing', 'l_judgment', 'l_morrighan'],
      passive: { resBonus: { attr: 'L', amt: 1 }, heroRegen: 2, heroArmor: 1, boardBuff: { atk: 1, hp: 1 } }, passiveText: '매 턴 빛 +1 · 영웅 2 회복 · 영웅 방어 +1 · 크리처 +1/+1', ai: 'master', bossHp: 54,
      winQuote: '별빛이 그대의 손에 들어왔구나…! 이제 성전 깊은 곳, 영원의 왕좌가 그대를 부를 것이다.', loseQuote: '별빛의 성전 앞에서 그대의 길은 끝났도다.',
      reward: { gold: 2000, gems: 130, starlight: 320, card: 'l_crusader', pack: 'royal', repeat: { gold: 800, gems: 25, starlight: 80 } },
      /* v19: 👑 보스 한정 카드 — 🔥 최고 난이도 격파 시에만 획득 */
      rewardCard: 'b_lucien',
      hard: {
        bossHp: 58, ai: 'master',
        passive: { resBonus: { attr: 'L', amt: 2 }, heroRegen: 2, heroArmor: 1, boardBuff: { atk: 1, hp: 1 } },
        passiveText: '매 턴 빛 +2 · 영웅 2 회복 · 영웅 방어 +1 · 크리처 +1/+1',
        deck: ['b_lucien', 'l_crusader', 'l_sanctuary', 'l_sunburst', 'l_archangel', 'l_morrighan', 'm_elatha', 'm_meteor', 'g_hero_kadan', 'g_gilded_lion', 'n_avatar', 'n_forest_guardian']
      }
    },

    /* ===================== 시즌 4 · 영원의 왕좌 (19~24장) ===================== */
    {
      no: 19, season: 4, title: '왕좌의 문턱', sub: '시즌 4 · 영원의 왕좌 · 제19장', bossName: '왕좌의 문지기 발드', bossImg: 'assets/bg/portraits/boss19.webp',
      lore: '영원의 왕좌로 향하는 마지막 문을 지키는 노기사. 그의 흰 수염과 검은 갑옷에는 수천 년의 먼지가 쌓여 있다.',
      quote: '이 문 너머에는 영원이 있다. 자격 없는 자는 한 발짝도 들이지 못하리라.', taunt: '문턱을 넘어서려면 나를 먼저 넘어라!',
      desc: '시즌 4의 첫 관문. 매 턴 골드 +1, 크리처 +1/+1의 중무장 골드 덱. 마스터 AI의 진검승부가 시작된다.',
      guide: { attrs: ['M', 'D'], style: '제거·약화로 황금 진형 무너뜨리기',
        tips: [
          '마스터 AI가 골드를 추가로 얻고 수호 크리처가 +1/+1로 등장해 전선이 매우 단단합니다.',
          '마법(M)의 유성 낙하·파이어볼과 어둠(D)의 변신·심연의 문으로 고비용 수호 크리처부터 제거하세요.',
          '고공격력 크리처를 방치하면 영웅이 순식간에 녹으니 침묵·제거 주문을 아껴 두세요.'
        ] },
      deck: ['g_squire', 'g_knight', 'g_goldarmor', 'g_shieldmaiden', 'g_captain', 'g_boomcart', 'g_bounty', 'g_oath', 'g_golem', 'g_warlord', 'g_gilded_lion', 'g_hero_kadan'],
      passive: { resBonus: { attr: 'G', amt: 1 }, boardBuff: { atk: 1, hp: 1 } }, passiveText: '매 턴 골드 +1 · 크리처 +1/+1', ai: 'master', bossHp: 48,
      winQuote: '…문이 열렸군. 부디 저 안에서 길을 잃지 말거라.', loseQuote: '문은 여전히 닫혀 있다. 너의 결심이 부족했을 뿐.',
      reward: { gold: 2200, gems: 145, starlight: 350, card: 'g_hero_kadan', pack: 'attr_G', repeat: { gold: 880, gems: 27, starlight: 87 } }
    },
    {
      no: 20, season: 4, title: '잊혀진 왕국', sub: '시즌 4 · 영원의 왕좌 · 제20장', bossName: '몰락한 왕국의 여왕 아델하이트', bossImg: 'assets/bg/portraits/boss20.webp',
      lore: '한때 에린을 호령했으나, 시간의 모래에 묻혀 버린 왕국의 마지막 여왕. 재가 된 대궁에서 그녀는 아직도 왕좌를 지키고 있다.',
      quote: '나의 왕국을 기억하느냐? 잊혀진 자들은 모두 이곳에서 잠들었다.', taunt: '왕관은 아직 나의 것이다. 그대 따위에게 내줄 수 없다.',
      desc: '매 턴 빛 +1, 영웅 2 회복, 크리처 +1/+1의 몰락한 여왕. 빛과 어둠이 뒤섞인 왕실 덱이다.',
      guide: { attrs: ['G', 'M'], style: '관통·속공으로 회복 돌파',
        tips: [
          '빛과 어둠이 섞인 왕실 덱입니다. 보스 크리처 +1/+1에 영웅 2 회복이라 딜이 부족하면 버티지 못합니다.',
          '골드(G)의 관통·속공으로 영웅을 계속 때리고, 마법(M) 주문으로 수호·흡혈 크리처를 먼저 정리하세요.',
          '부활·흡혈 크리처에는 침묵을, 수호 크리처에는 단일 제거를 배분하면 효율적입니다.'
        ],
        hardTip: '최고 난이도는 영웅 방어 +1과 빛 자원 +2가 더해집니다. 고공격력 크리처·관통·유성 낙하로 한 번의 피해를 크게 만드세요.' },
      deck: ['l_cleric', 'l_paladin', 'l_valkyrie', 'l_angel', 'l_sunburst', 'l_archangel', 'l_sanctuary', 'd_wraith', 'd_vampire', 'd_blood_priestess', 'd_soul_armor', 'd_king_of_ghouls'],
      passive: { resBonus: { attr: 'L', amt: 1 }, heroRegen: 2, boardBuff: { atk: 1, hp: 1 } }, passiveText: '매 턴 빛 +1 · 영웅 2 회복 · 크리처 +1/+1', ai: 'master', bossHp: 50,
      winQuote: '나의 왕국은… 이제 정말 잠들었구나. 부디 그대의 왕국은 잊히지 않기를.', loseQuote: '잊혀진 왕국에 또 하나의 이름이 묻혔구나.',
      reward: { gold: 2350, gems: 155, starlight: 370, card: 'l_sanctuary', pack: 'premium', repeat: { gold: 940, gems: 29, starlight: 92 } },
      /* v19: 👑 보스 한정 카드 — 🔥 최고 난이도 격파 시에만 획득 */
      rewardCard: 'b_adelheid',
      hard: {
        bossHp: 60, ai: 'master',
        passive: { resBonus: { attr: 'L', amt: 2 }, heroRegen: 2, heroArmor: 1, boardBuff: { atk: 1, hp: 1 } },
        passiveText: '매 턴 빛 +2 · 영웅 2 회복 · 영웅 방어 +1 · 크리처 +1/+1',
        deck: ['b_adelheid', 'l_sanctuary', 'l_crusader', 'l_sunburst', 'l_morrighan', 'd_crom', 'd_lord', 'd_king_of_ghouls', 'd_soul_armor', 'd_abyss_gate', 'd_blood_priestess', 'l_archangel']
      }
    },
    {
      no: 21, season: 4, title: '시간의 회랑', sub: '시즌 4 · 영원의 왕좌 · 제21장', bossName: '시간의 사서 크로노', bossImg: 'assets/bg/portraits/boss21.webp',
      lore: '시간의 회랑을 떠도는 사서. 그녀가 펼치는 책장마다 지나간 왕들의 하루가 한 줄씩 적혀 있다.',
      quote: '자, 어느 쪽을 읽어 드릴까요? 그대의 과거? 아니면 아직 쓰이지 않은 미래?', taunt: '시간은 그대처럼 조급한 자를 좋아하지 않아요.',
      desc: '매 턴 마나 +2의 시간 마법사. 끊임없이 쏟아지는 주문과 태초 「별의 현자 엘라하」를 조심하라.',
      guide: { attrs: ['N', 'G'], style: '수호·회복 버티기 · 후반 역전',
        tips: [
          '보스가 매 턴 마나를 2씩 추가로 얻어 주문을 쏟아 내니, 초반부터 수호 크리처를 세워 전선을 지키세요.',
          '마나 크리처는 체력이 낮아 골드(G) 광역 주문이 잘 정리하고, 자연(N)의 재생·수호 크리처로 주문 피해를 버팁니다.',
          '마법 내성 3인 「별의 현자 엘라하」는 주문이 통하지 않으니 크리처로 처리하거나 침묵·변신을 쓰세요.'
        ] },
      deck: ['m_mirror_mage', 'm_scholar', 'm_arcane_tome', 'm_frostshield', 'm_fireball', 'm_warp', 'm_seal', 'm_drain', 'm_runic_golem', 'm_icegiant', 'm_witchlady', 'm_archmage'],
      passive: { resBonus: { attr: 'M', amt: 2 } }, passiveText: '매 턴 마나 +2', ai: 'master', bossHp: 52,
      winQuote: '후후, 그대의 오늘도 이제 책장 한 켤레에 기록되었네요. 다음 장을 기대할게요.', loseQuote: '시간의 책장은 그대의 오늘을 덮어 버렸습니다.',
      reward: { gold: 2500, gems: 165, starlight: 390, card: 'm_archmage', pack: 'attr_M', repeat: { gold: 1000, gems: 31, starlight: 97 } }
    },
    {
      no: 22, season: 4, title: '영원의 불꽃', sub: '시즌 4 · 영원의 왕좌 · 제22장', bossName: '영원불꽃의 화신 이그니스', bossImg: 'assets/bg/portraits/boss22.webp',
      lore: '영원의 왕좌를 지키는 불의 화신. 그녀의 날개에서 흩날리는 불씨는 천 년이 지나도 꺼지지 않는다.',
      quote: '꺼지지 않는 불꽃 앞에서, 그대의 의지는 얼마나 버틸 수 있겠는가?', taunt: '영원의 불꽃에 타 버려라!',
      desc: '매 턴 골드 +1, 크리처 공격력 +2·체력 +1의 영원불꽃 덱. 불처럼 거세게 몰아치는 화력을 버텨 내라.',
      guide: { attrs: ['G', 'L'], style: '수호로 버티고 관통으로 돌파',
        tips: [
          '보스 크리처가 공격력 +2·체력 +1로 등장해 맞교환 싸움이 매우 불리합니다.',
          '체력 높은 수호 크리처와 빛(L)의 회복으로 버티고, 골드(G)의 관통·속공으로 거세게 몰아치는 화력을 받아 내세요.',
          '보스 영웅을 빠르게 끝내야 하므로 저코스트 크리처로 초반부터 공세를 유지하세요.'
        ],
        hardTip: '최고 난이도는 골드 +2에 영웅 2 회복까지 더해집니다. 고공격력 관통과 침묵·변신으로 몰아치는 크리처를 끊으세요.' },
      deck: ['g_bomber', 'g_firebomb', 'g_boomcart', 'g_captain', 'g_oath', 'g_warlord', 'g_gilded_lion', 'g_hero_kadan', 'l_sunburst', 'l_archangel', 'l_crusader', 'l_morrighan'],
      passive: { resBonus: { attr: 'G', amt: 1 }, boardBuff: { atk: 2, hp: 1 } }, passiveText: '매 턴 골드 +1 · 크리처 공격력 +2·체력 +1', ai: 'master', bossHp: 54,
      winQuote: '영원의 불꽃이 꺼지다니… 그대 안에 더 뜨거운 불이 타오르고 있군.', loseQuote: '영원의 불꽃에 모든 것이 재가 되어 사라졌다.',
      reward: { gold: 2700, gems: 180, starlight: 415, card: 'l_archangel', pack: 'premium', repeat: { gold: 1080, gems: 33, starlight: 105 } },
      /* v19: 👑 보스 한정 카드 — 🔥 최고 난이도 격파 시에만 획득 */
      rewardCard: 'b_ignis',
      hard: {
        bossHp: 62, ai: 'master',
        passive: { resBonus: { attr: 'G', amt: 2 }, heroRegen: 2, boardBuff: { atk: 2, hp: 1 } },
        passiveText: '매 턴 골드 +2 · 영웅 2 회복 · 크리처 공격력 +2·체력 +1',
        deck: ['b_ignis', 'g_nuada', 'g_hero_kadan', 'g_gilded_lion', 'l_morrighan', 'l_crusader', 'l_sunburst', 'l_archangel', 'm_elatha', 'm_meteor', 'm_archmage', 'l_sanctuary']
      }
    },
    {
      no: 23, season: 4, title: '왕좌의 그림자', sub: '시즌 4 · 영원의 왕좌 · 제23장', bossName: '왕좌를 노리는 자 카인', bossImg: 'assets/bg/portraits/boss23.webp',
      lore: '영원의 왕좌를 차지하려 자신의 영혼마저 불태운 야심가. 검붉은 불꽃으로 물든 왕좌의 홀에서 그는 웃고 있다.',
      quote: '왕좌는 원래 강한 자가 차지하는 법. 그대는 그저 내 디딤돌일 뿐이다.', taunt: '흑룡과 심연도 내 앞에서는 무릎을 꿇었다!',
      desc: '매 턴 어둠 +2, 크리처 공격력 +2·체력 +1의 최상급 어둠 덱. 태초 「흑룡왕 크롬 바스」까지 지녔다.',
      guide: { attrs: ['G', 'L'], style: '광역 정리 · 수호 방어',
        tips: [
          '매 턴 어둠 +2, 크리처 공격력 +2·체력 +1의 최상급 어둠 덱입니다.',
          '골드(G) 광역 주문으로 저체력 어둠 크리처를 정리하고, 빛(L)의 수호·회복 크리처로 버티세요.',
          '「식시귀의 왕」·「심연의 군주」처럼 흡혈·부활로 버티는 크리처가 많으니 침묵·변신·제거 주문을 아껴 두세요.'
        ] },
      deck: ['d_skeleton', 'd_assassin', 'd_wraith', 'd_vampire', 'd_blood_priestess', 'd_hex_doll', 'd_curse', 'd_contract', 'd_soul_armor', 'd_abyss_gate', 'd_king_of_ghouls', 'd_lord'],
      passive: { resBonus: { attr: 'D', amt: 2 }, boardBuff: { atk: 2, hp: 1 } }, passiveText: '매 턴 어둠 +2 · 크리처 공격력 +2·체력 +1', ai: 'master', bossHp: 56,
      winQuote: '크윽… 내 야심이… 이렇게…! 왕좌는… 그대에게 돌아갔다…', loseQuote: '역시 왕좌는 강한 자의 것이군. 그대는 내 흑염에 삼켜졌다.',
      reward: { gold: 2900, gems: 195, starlight: 440, card: 'd_lord', pack: 'attr_D', repeat: { gold: 1160, gems: 36, starlight: 110 } }
    },
    {
      no: 24, season: 4, title: '영원의 왕좌', sub: '시즌 4 · 영원의 왕좌 · 최종장', bossName: '영원의 왕 아를렌', bossImg: 'assets/bg/portraits/boss24.webp',
      lore: '시간이 시작되기 전부터 영원의 왕좌를 지켜 온 왕. 별이 태어나고 사라지는 것을 모두 지켜본 그는, 오직 진정한 후계자를 기다리고 있었다.',
      quote: '영원은 끝나지 않는다. 그러나 그대가 바란다면, 이 왕좌의 주인이 되어 보아라.', taunt: '모든 별이 그대를 위해 무너지리라!',
      desc: '시즌 4 최종 보스. 매 턴 빛 +2, 영웅 3 회복, 영웅 방어 +2, 크리처 +2/+2. 빛·골드·마나 3속성의 정예 덱과 태초 2종이 기다린다!',
      guide: { attrs: ['G', 'L', 'M'], style: '모든 수단을 동원한 최종 결전',
        tips: [
          '일반 모드는 빛(L)·골드(G)·마나(M) 3속성과 태초 2종으로 정리됐지만, 보스 크리처 +2/+2, 영웅 3 회복, 영웅 방어 +2, 빛 자원 +2는 그대로입니다.',
          '고공격력 크리처와 관통·광역으로 보스 영웅의 회복량을 이겨 내고, 태초 크리처는 침묵·변신으로 끊으세요.',
          '마나(M) 폭발과 골드(G) 속공, 빛(L) 회복·수호를 섞은 3속성 균형 덱이 가장 안정적입니다.'
        ],
        hardTip: '최고 난이도는 보스 전용 카드 4종과 태초 카드가 한 덱에 모입니다. 침묵·변신·관통을 아끼지 말고 매 턴 3 이상 영웅 피해를 유지하세요.' },
      deck: ['g_shieldmaiden', 'g_gilded_lion', 'g_hero_kadan', 'g_nuada', 'l_paladin', 'l_angel', 'l_sunburst', 'l_crusader', 'l_morrighan', 'm_icegiant', 'm_meteor', 'm_witchlady'],
      passive: { resBonus: { attr: 'L', amt: 2 }, heroRegen: 3, heroArmor: 2, boardBuff: { atk: 2, hp: 2 } }, passiveText: '매 턴 빛 +2 · 영웅 3 회복 · 영웅 방어 +2 · 크리처 +2/+2', ai: 'master', bossHp: 60,
      winQuote: '…완벽하구나. 영원의 왕좌가 마침내 진정한 주인을 맞이했도다. 에린의 연대기는 이제 그대의 것이다.', loseQuote: '영원의 왕좌는 여전히 그대를 기다리고 있다. 별들이 다시 모일 것을.',
      reward: { gold: 3200, gems: 220, starlight: 480, card: 'l_crusader', pack: 'royal', repeat: { gold: 1280, gems: 40, starlight: 120 } },
      /* v19: 👑 보스 한정 카드 — 🔥 최고 난이도 격파 시에만 획득 */
      rewardCard: 'b_arlen',
      hard: {
        bossHp: 66, ai: 'master',
        passive: { resBonus: { attr: 'L', amt: 2 }, heroRegen: 3, heroArmor: 2, boardBuff: { atk: 2, hp: 2 } },
        passiveText: '매 턴 빛 +2 · 영웅 3 회복 · 영웅 방어 +2 · 크리처 +2/+2',
        deck: ['b_arlen', 'b_arcana', 'b_morgana', 'b_avis', 'g_nuada', 'm_elatha', 'n_ceridwen', 'd_crom', 'l_morrighan', 'l_crusader', 'g_hero_kadan', 'n_forest_guardian']
      }
    }
,
    /* ===================== 시즌 5 · 침묵의 경계 (25~30장 · v23 히든 시즌) ===================== */
    {
      no: 25, season: 5, title: '침묵의 회랑', sub: '시즌 5 · 침묵의 경계 · 제25장', bossName: '침묵의 파수꾼 녹티스', bossImg: 'assets/bg/portraits/boss25.webp',
      lore: '영원의 왕마저 잠든 뒤, 왕좌 너머에 열린 균열을 지키는 검은 갑옷의 파수꾼. 그의 발소리조차 이 회랑에서는 들리지 않는다.',
      quote: '……소리 내지 마라. 이곳에서는 침묵만이 살아남는다.', taunt: '그대의 주문도, 함성도 모두 이 회랑에서 삼켜지리라.',
      desc: '시즌 5의 첫 관문. 매 턴 어둠 +1, 영웅 방어 +1의 침묵 파수꾼. 어둠과 봉인 주문으로 압박하는 덱이다.',
      guide: { attrs: ['L', 'G'], style: '빛의 수호·회복으로 버티며 정면 돌파',
        tips: [
          '보스가 매 턴 어둠을 얻고 영웅 방어 +1로 버티므로, 빛(L)의 수호·회복으로 전선을 지키며 골드(G)의 화력으로 밀어붙이세요.',
          '어둠 덱 특유의 흡혈·부활 크리처가 많으니 침묵·제거 주문을 아껴 두었다가 핵심 크리처에 쓰세요.',
          '보스의 봉인 주문은 마나(M)를 말려 주문 중심 덱을 흔드니, 크리처 비중이 높은 덱이 안정적입니다.'
        ],
        hardTip: '최고 난이도는 어둠 +2에 보스 덱이 한층 두꺼워집니다. 고공격력 크리처의 관통으로 영웅 방어를 뚫고, 침묵으로 보스의 흡혈 크리처를 잠그세요.' },
      deck: ['d_skeleton', 'd_assassin', 'd_wraith', 'd_vampire', 'd_hex_doll', 'd_curse', 'd_contract', 'd_soul_armor', 'm_seal', 'm_warp', 'd_abyss_gate', 'd_king_of_ghouls'],
      passive: { resBonus: { attr: 'D', amt: 1 }, heroArmor: 1 }, passiveText: '매 턴 어둠 +1 · 영웅 방어 +1', ai: 'master', bossHp: 56,
      winQuote: '…회랑의 침묵이 갈라졌군. 너머의 거울들이 그대를 기다린다.', loseQuote: '그대의 모든 소리가 침묵에 삼켜졌다.',
      reward: { gold: 3600, gems: 250, starlight: 540, card: 'd_reaper', pack: 'attr_D', repeat: { gold: 1440, gems: 45, starlight: 135 } },
      hard: {
        bossHp: 64, ai: 'master',
        passive: { resBonus: { attr: 'D', amt: 2 }, heroArmor: 1 },
        passiveText: '매 턴 어둠 +2 · 영웅 방어 +1',
        deck: ['d_lord', 'd_reaper', 'd_king_of_ghouls', 'd_vampire', 'd_blood_priestess', 'd_soul_armor', 'd_abyss_gate', 'd_curse', 'd_contract', 'm_seal', 'm_warp', 'd_soulthief']
      }
    },
    {
      no: 26, season: 5, title: '거울의 제단', sub: '시즌 5 · 침묵의 경계 · 제26장', bossName: '거울의 마녀 미라주', bossImg: 'assets/bg/portraits/boss26.webp',
      lore: '깨진 거울마다 다른 얼굴이 비친다. 그녀는 그중 어느 것이 진짜 자신인지 오래전에 잊었다.',
      quote: '어느 쪽이 진짜 나일까? 맞혀 보아라. 틀리면, 그대의 얼굴도 거울 속에 갇히리라.', taunt: '거울아, 거울아 — 오늘은 누가 가장 약할까?',
      desc: '매 턴 마나 +1, 영웅 1 회복의 거울 마녀. 주문을 쏟아 내며 환영을 부리는 마나 컨트롤 덱이다.',
      guide: { attrs: ['N', 'G'], style: '자연의 재생·수호로 주문 폭풍 버티기',
        tips: [
          '보스가 매 턴 마나를 추가로 얻고 영웅을 회복하며 주문을 퍼붓습니다. 자연(N)의 재생·수호 크리처로 버티세요.',
          '마법 내성이 높은 크리처와 골드(G)의 속공으로 마나 크리처를 먼저 정리하면 주문 압박이 줄어듭니다.',
          '봉인·변신 주문은 보스의 핵심 크리처가 나온 직후에 쓰는 것이 가장 효과적입니다.'
        ],
        hardTip: '최고 난이도는 마나 +2에 영웅 회복 2, 그리고 보스 전용 「거울의 마녀 미라주」가 합류합니다. 침묵·제거로 미라주를 끊고 마법 내성 크리처로 주문을 흘려보내세요.' },
      deck: ['m_ice_mage', 'm_mirror_mage', 'm_scholar', 'm_arcane_tome', 'm_frostshield', 'm_fireball', 'm_warp', 'm_seal', 'm_drain', 'm_runic_golem', 'm_icegiant', 'm_archmage'],
      passive: { resBonus: { attr: 'M', amt: 1 }, heroRegen: 1 }, passiveText: '매 턴 마나 +1 · 영웅 1 회복', ai: 'master', bossHp: 58,
      winQuote: '거울이… 전부 무너졌어. 이제야 내 얼굴이 하나로 보이는구나.', loseQuote: '그대의 얼굴은 이제 내 거울 컬렉션의 일부다.',
      reward: { gold: 3900, gems: 270, starlight: 580, card: 'm_archmage', pack: 'attr_M', repeat: { gold: 1560, gems: 49, starlight: 145 } },
      /* v23: 👑 숨은 보상 한정 카드 — 🔥 최고 난이도 격파 시에만 획득 (미보유 일반 유저 도감에서는 ??? 실루엣) */
      rewardCard: 'b_mirage',
      hard: {
        bossHp: 66, ai: 'master',
        passive: { resBonus: { attr: 'M', amt: 2 }, heroRegen: 2 },
        passiveText: '매 턴 마나 +2 · 영웅 2 회복',
        deck: ['b_mirage', 'm_archmage', 'm_witchlady', 'm_elatha', 'm_meteor', 'm_seal', 'm_warp', 'm_drain', 'm_frostshield', 'm_runic_golem', 'm_icegiant', 'm_arcane_tome']
      }
    },
    {
      no: 27, season: 5, title: '재의 성채', sub: '시즌 5 · 침묵의 경계 · 제27장', bossName: '잿빛의 대장군 베인', bossImg: 'assets/bg/portraits/boss27.webp',
      lore: '한때 에린을 지키던 대장군. 불타 버린 성채와 함께 잿빛이 되어, 이제는 누구의 편도 아닌 채 검을 들고 있다.',
      quote: '이 성채에는 함락된 날보다 많은 재가 쌓였다. 그대도 한 줌 재가 되어 보겠는가?', taunt: '재 위에 선 자는, 재로 돌아갈 뿐!',
      desc: '매 턴 골드 +1, 크리처 공격력 +1의 잿빛 군단. 파괴적인 속공과 광역으로 압박하는 골드 덱이다.',
      guide: { attrs: ['L', 'M'], style: '수호·회복으로 화력 받아 내기',
        tips: [
          '보스 크리처가 공격력 +1로 등장해 맞교환이 불리합니다. 빛(L)의 수호·회복으로 전열을 지키세요.',
          '마법(M)의 광역 주문으로 저체력 속공 크리처를 한 번에 쓸어 내면 피해가 급감합니다.',
          '보스가 골드를 추가로 얻어 고코스트 크리처를 빠르게 꺼내니, 관통·단일 제거를 아껴 두세요.'
        ],
        hardTip: '최고 난이도는 골드 +2에 크리처 +1/+1, 강화된 군단이 쏟아집니다. 수호 크리처를 먼저 세우고 고공격력으로 보스 영웅을 빠르게 노리세요.' },
      deck: ['g_squire', 'g_knight', 'g_bomber', 'g_goldarmor', 'g_shieldmaiden', 'g_captain', 'g_golem', 'g_firebomb', 'g_boomcart', 'g_warlord', 'g_gilded_lion', 'g_hero_kadan'],
      passive: { resBonus: { attr: 'G', amt: 1 }, boardBuff: { atk: 1, hp: 0 } }, passiveText: '매 턴 골드 +1 · 크리처 공격력 +1', ai: 'master', bossHp: 60,
      winQuote: '…재가 바람에 흩어지는구나. 이번에는, 편히 잠들 수 있겠지.', loseQuote: '재의 성채에 또 하나의 이름이 묻혔다.',
      reward: { gold: 4200, gems: 290, starlight: 620, card: 'g_warlord', pack: 'attr_G', repeat: { gold: 1680, gems: 52, starlight: 155 } },
      hard: {
        bossHp: 70, ai: 'master',
        passive: { resBonus: { attr: 'G', amt: 2 }, boardBuff: { atk: 1, hp: 1 } },
        passiveText: '매 턴 골드 +2 · 크리처 +1/+1',
        deck: ['g_nuada', 'g_hero_kadan', 'g_gilded_lion', 'g_warlord', 'g_golem', 'g_captain', 'g_goldarmor', 'g_boomcart', 'g_firebomb', 'g_oath', 'g_shieldmaiden', 'g_knight']
      }
    },
    {
      no: 28, season: 5, title: '별을 잃은 정원', sub: '시즌 5 · 침묵의 경계 · 제28장', bossName: '공허의 수호자 솔라', bossImg: 'assets/bg/portraits/boss28.webp',
      lore: '별이 하나둘 꺼진 정원을 홀로 지키는 수호자. 가슴의 공허는 그가 잃어버린 밤하늘을 대신 품고 있다.',
      quote: '이 정원의 별은 모두 내가 삼켰다. 그대의 빛도 여기서 꺼지리라.', taunt: '별이 없는 밤에는, 아무것도 길을 비춰 주지 않는다.',
      desc: '매 턴 자연 +1, 영웅 2 회복의 공허 수호자. 재생·수호 크리처와 회복으로 버티는 자연 덱이다.',
      guide: { attrs: ['G', 'D'], style: '관통·속공으로 회복 돌파',
        tips: [
          '보스가 매 턴 자연을 얻고 영웅을 2 회복하며 크리처를 재생으로 되살립니다. 화력이 부족하면 버티지 못합니다.',
          '골드(G)의 관통·속공으로 보스 영웅을 계속 압박하고, 어둠(D)의 침묵·제거로 재생·수호 크리처를 끊으세요.',
          '광역 주문으로 정원의 수호 크리처를 한꺼번에 정리하면 보스의 회복 속도를 따라잡을 수 있습니다.'
        ],
        hardTip: '최고 난이도는 자연 +2, 영웅 회복 2, 영웅 방어 +1에 보스 전용 「공허의 수호자 솔라」가 합류합니다. 침묵·관통으로 솔라를 먼저 제거하세요.' },
      deck: ['n_archer', 'n_wolf', 'n_druid', 'n_grace', 'n_call', 'n_poison', 'n_trent', 'n_worldtree', 'n_thorns', 'n_bloom', 'n_stag_knight', 'n_avatar'],
      passive: { resBonus: { attr: 'N', amt: 1 }, heroRegen: 2 }, passiveText: '매 턴 자연 +1 · 영웅 2 회복', ai: 'master', bossHp: 62,
      winQuote: '꺼진 별들이… 다시 희미하게 빛나는군. 부디 이 정원에 별을 남겨 다오.', loseQuote: '정원의 공허가 그대의 빛까지 삼켰다.',
      reward: { gold: 4500, gems: 310, starlight: 660, card: 'n_worldtree', pack: 'attr_N', repeat: { gold: 1800, gems: 56, starlight: 168 } },
      /* v23: 👑 숨은 보상 한정 카드 */
      rewardCard: 'b_sola',
      hard: {
        bossHp: 72, ai: 'master',
        passive: { resBonus: { attr: 'N', amt: 2 }, heroRegen: 2, heroArmor: 1 },
        passiveText: '매 턴 자연 +2 · 영웅 2 회복 · 영웅 방어 +1',
        deck: ['b_sola', 'n_ceridwen', 'n_forest_guardian', 'n_avatar', 'n_worldtree', 'n_trent', 'n_druid', 'n_stag_knight', 'n_bloom', 'n_thorns', 'n_call', 'n_grace']
      }
    },
    {
      no: 29, season: 5, title: '시간의 균열', sub: '시즌 5 · 침묵의 경계 · 제29장', bossName: '잊혀진 예언자 오라클', bossImg: 'assets/bg/portraits/boss29.webp',
      lore: '눈을 가린 예언자. 그녀는 이미 모든 결말을 보았기에, 지금 일어나는 일조차 지나간 과거처럼 이야기한다.',
      quote: '그대가 여기 설 것을 나는 천 년 전에 보았다. 그리고 그대가 쓰러질 순간도.', taunt: '시간은 이미 정해져 있다. 그대의 선택 따윈 예외가 아니야.',
      desc: '매 턴 빛 +2의 예언자. 회복·수호·심판을 끊임없이 되풀이하며 시간을 되감아 버티는 빛 덱이다.',
      guide: { attrs: ['G', 'D'], style: '속공·관통으로 빠른 승부',
        tips: [
          '보스가 매 턴 빛을 2씩 얻어 회복·심판·수호를 계속 되풀이합니다. 길게 끌면 결국 지는 싸움입니다.',
          '골드(G)의 속공과 관통, 어둠(D)의 침묵·변신으로 초반부터 보스 영웅을 최대한 빠르게 깎으세요.',
          '「부활」 크리처는 침묵으로 무력화하고, 「수호」 크리처는 변신·제거로 치워 전선을 열어야 합니다.'
        ],
        hardTip: '최고 난이도는 빛 +2에 영웅 회복 2, 영웅 방어 +1이 더해집니다. 고공격력 관통 크리처로 영웅을 직접 겨냥하고, 회복을 이겨 낼 한 방을 아껴 두세요.' },
      deck: ['l_priest', 'l_acolyte', 'l_cleric', 'l_paladin', 'l_angel', 'l_valkyrie', 'l_archangel', 'l_sanctuary', 'l_sunburst', 'l_blessing', 'l_judgment', 'l_revive'],
      passive: { resBonus: { attr: 'L', amt: 2 } }, passiveText: '매 턴 빛 +2', ai: 'master', bossHp: 64,
      winQuote: '…내가 보지 못한 미래가 있구나. 오랜만에, 예언이 틀렸다.', loseQuote: '예언대로였다. 그대는 여기서 문을 닫았다.',
      reward: { gold: 4800, gems: 330, starlight: 700, card: 'l_archangel', pack: 'attr_L', repeat: { gold: 1920, gems: 60, starlight: 178 } },
      hard: {
        bossHp: 76, ai: 'master',
        passive: { resBonus: { attr: 'L', amt: 2 }, heroRegen: 2, heroArmor: 1 },
        passiveText: '매 턴 빛 +2 · 영웅 2 회복 · 영웅 방어 +1',
        deck: ['l_morrighan', 'l_sanctuary', 'l_crusader', 'l_sunburst', 'l_archangel', 'l_valkyrie', 'l_paladin', 'l_angel', 'l_judgment', 'l_blessing', 'l_revive', 'l_cleric']
      }
    },
    {
      no: 30, season: 5, title: '침묵의 경계', sub: '시즌 5 · 침묵의 경계 · 최종장', bossName: '경계의 신 제로', bossImg: 'assets/bg/portraits/boss30.webp',
      lore: '빛과 공허의 경계, 그 선 위에 홀로 서 있는 신. 영원의 왕좌 너머에 있던 모든 균열은 그가 내뱉은 한숨에서 시작되었다.',
      quote: '나는 빛도 어둠도 아니다. 이 경계를 넘으려는 자여, 그대의 끝을 보여 다오.', taunt: '경계를 넘는 순간, 그대는 있지도 않았던 것이 된다!',
      desc: '시즌 5 최종 보스. 매 턴 어둠 +2, 크리처 +1/+1의 최상급 어둠 덱. 최고 난이도에서는 태초와 숨은 보스 카드가 모두 쏟아진다!',
      guide: { attrs: ['G', 'L', 'M'], style: '모든 수단을 동원한 최종 결전',
        tips: [
          '시즌 5 최종 보스. 보스 크리처 +1/+1, 어둠 +2로 모든 크리처가 단단하고 강합니다.',
          '관통·광역으로 보스 크리처를 정리하면서 영웅을 직접 압박하고, 태초·숨은 보스 크리처는 침묵·변신으로 끊으세요.',
          '골드(G) 속공·빛(L) 수호·회복·마나(M) 폭발을 섞은 3속성 균형 덱이 가장 안정적입니다.'
        ],
        hardTip: '최고 난이도는 어둠 +2, 영웅 회복 2, 크리처 +2/+2에 보스 전용 「경계의 신 제로」와 숨은 보스 3종이 모두 합류합니다. 침묵·관통·제거를 아끼지 말고 매 턴 3 이상 영웅 피해를 유지하세요.' },
      deck: ['d_skeleton', 'd_assassin', 'd_wraith', 'd_vampire', 'd_blood_priestess', 'd_reaper', 'd_curse', 'd_contract', 'd_soul_armor', 'd_abyss_gate', 'd_king_of_ghouls', 'd_lord'],
      passive: { resBonus: { attr: 'D', amt: 2 }, boardBuff: { atk: 1, hp: 1 } }, passiveText: '매 턴 어둠 +2 · 크리처 +1/+1', ai: 'master', bossHp: 72,
      winQuote: '…경계가 무너지는구나. 그대라면, 너머의 세계도 열어도 좋겠다.', loseQuote: '경계는 다시 닫혔다. 그대는 그저 스쳐 가는 그림자였을 뿐.',
      reward: { gold: 5500, gems: 380, starlight: 800, card: 'l_sanctuary', pack: 'royal', repeat: { gold: 2200, gems: 70, starlight: 200 } },
      /* v23: 👑 숨은 보상 한정 카드 — 최종 에이스 */
      rewardCard: 'b_zero',
      hard: {
        bossHp: 82, ai: 'master',
        passive: { resBonus: { attr: 'D', amt: 2 }, heroRegen: 2, boardBuff: { atk: 2, hp: 2 } },
        passiveText: '매 턴 어둠 +2 · 영웅 2 회복 · 크리처 +2/+2',
        deck: ['b_zero', 'b_mirage', 'b_sola', 'd_crom', 'd_lord', 'd_king_of_ghouls', 'd_reaper', 'd_abyss_gate', 'l_morrighan', 'm_elatha', 'n_ceridwen', 'l_crusader']
      }
    },
    /* ===================== 시즌 6 · 균열 너머 (31~36장 · v73 히든 시즌) ===================== */
    {
      no: 31, season: 6, title: '뒤집힌 하늘', sub: '시즌 6 · 균열 너머 · 제31장', bossName: '뒤집힌 하늘의 추적자 카일', bossImg: 'assets/bg/portraits/boss31.webp',
      lore: '균열 너머로 가장 먼저 발을 들인 자리를 지키는 황금빛 추적자. 하늘과 땅이 뒤바뀐 세계에서도 그의 화살은 언제나 정확히 목표를 꿰뚫는다.',
      quote: '하늘이 거꾸로 떠 있어도 내 활시위는 똑바로 당겨진다. 네가 설 자리는 없어.', taunt: '뒤집힌 하늘 아래에서는 도망칠 곳도 없지!',
      desc: '시즌 6의 첫 관문. 매 턴 골드 +1, 크리처 공격력 +1의 황금 추적자. 속공과 광역으로 압박하는 골드 덱이다.',
      guide: { attrs: ['L', 'M'], style: '수호·회복으로 받아 내고 광역으로 정리',
        tips: [
          '보스 크리처가 공격력 +1로 등장해 맞교환이 불리합니다. 빛(L)의 수호·회복 크리처로 전열을 지키세요.',
          '마법(M)의 광역 주문과 제거로 저체력 속공 크리처를 한 번에 정리하면 피해가 급감합니다.',
          '보스가 골드를 추가로 얻어 고코스트 크리처를 빠르게 꺼내니, 관통·단일 제거를 아껴 보스 영웅을 노리세요.'
        ],
        hardTip: '최고 난이도는 골드 +2, 크리처 +1/+1, 영웅 방어 +1까지 더해집니다. 수호 크리처를 먼저 세우고 고공격력 크리처로 보스 영웅을 빠르게 압박하세요.' },
      deck: ['g_squire', 'g_knight', 'g_shieldmaiden', 'g_captain', 'g_golem', 'g_boomcart', 'g_warlord', 'g_gilded_lion', 'g_phoenix', 'g_relic_guardian', 'g_red_dragon', 'g_hero_kadan'],
      passive: { resBonus: { attr: 'G', amt: 1 }, boardBuff: { atk: 1, hp: 0 } }, passiveText: '매 턴 골드 +1 · 크리처 공격력 +1', ai: 'master', bossHp: 62,
      winQuote: '…하늘이 다시 제자리로 돌아오는군. 다음 문은, 시계 소리가 들리는 폐허 너머에 있다.', loseQuote: '뒤집힌 하늘 아래, 또 하나의 사냥감이 늘었다.',
      reward: { gold: 5800, gems: 390, starlight: 820, card: 'g_hero_kadan', pack: 'attr_G', repeat: { gold: 2320, gems: 72, starlight: 205 } },
      hard: {
        bossHp: 72, ai: 'master',
        passive: { resBonus: { attr: 'G', amt: 2 }, boardBuff: { atk: 1, hp: 1 }, heroArmor: 1 },
        passiveText: '매 턴 골드 +2 · 크리처 +1/+1 · 영웅 방어 +1',
        deck: ['g_nuada', 'g_hero_kadan', 'g_gilded_lion', 'g_warlord', 'g_phoenix', 'g_red_dragon', 'g_volcano_barus', 'g_ifrit_paiora', 'g_cat_merchant', 'g_oath', 'g_relic_guardian', 'g_shieldmaiden']
      }
    },
    {
      no: 32, season: 6, title: '시계태엽 폐허', sub: '시즌 6 · 균열 너머 · 제32장', bossName: '시계태엽 마도사 리제트', bossImg: 'assets/bg/portraits/boss32.webp',
      lore: '무너진 시계탑에서 홀로 태엽을 감는 마도사. 멈춰 버린 시간을 되감기 위해, 지나가는 모든 이의 시간을 톱니에 걸어 두었다.',
      quote: '자, 몇 시인지 맞혀 볼까요? 틀리면 당신의 시간은 영영 멈춰 버려요.', taunt: '똑딱, 똑딱 — 아직 당신의 차례는 오지 않았어요.',
      desc: '매 턴 마나 +1, 영웅 1 회복의 시계태엽 마도사. 봉인·변신 주문으로 시간을 되감아 버티는 마나 컨트롤 덱이다.',
      guide: { attrs: ['N', 'G'], style: '재생·수호로 주문을 버티고 속공으로 압박',
        tips: [
          '보스가 매 턴 마나를 추가로 얻고 영웅을 회복하며 주문을 퍼붓습니다. 자연(N)의 재생·수호 크리처로 버티세요.',
          '마법 내성이 높은 크리처와 골드(G)의 속공으로 마나 크리처를 먼저 정리하면 주문 압박이 줄어듭니다.',
          '봉인·변신 주문은 보스의 핵심 크리처가 나온 직후에 쓰는 것이 가장 효과적입니다.'
        ],
        hardTip: '최고 난이도는 마나 +2, 영웅 회복 2, 영웅 방어 +1에 보스 전용 「시계태엽 마도사 리제트」가 합류합니다. 침묵·제거로 리제트를 끊고 마법 내성 크리처로 주문을 흘려보내세요.' },
      deck: ['m_ice_mage', 'm_mirror_mage', 'm_scholar', 'm_arcane_tome', 'm_frostshield', 'm_polymorph', 'm_seal', 'm_drain', 'm_ice_spear', 'm_freeze_ray', 'm_metal_golem', 'm_witchlady'],
      passive: { resBonus: { attr: 'M', amt: 1 }, heroRegen: 1 }, passiveText: '매 턴 마나 +1 · 영웅 1 회복', ai: 'master', bossHp: 64,
      winQuote: '태엽이… 멈췄어요. 이제야 흐르는 시간이 무엇인지 기억이 나네요.', loseQuote: '똑딱 — 당신의 시간은 제 톱니 위에서 멈췄어요.',
      reward: { gold: 6100, gems: 410, starlight: 860, card: 'm_archmage', pack: 'attr_M', repeat: { gold: 2440, gems: 76, starlight: 215 } },
      /* v73: 👑 숨은 보상 한정 카드 — 🔥 최고 난이도 격파 시에만 획득 (미보유 일반 유저 도감에서는 ??? 실루엣) */
      rewardCard: 'b_rizet',
      hard: {
        bossHp: 74, ai: 'master',
        passive: { resBonus: { attr: 'M', amt: 2 }, heroRegen: 2, heroArmor: 1 },
        passiveText: '매 턴 마나 +2 · 영웅 2 회복 · 영웅 방어 +1',
        deck: ['b_rizet', 'm_archmage', 'm_witchlady', 'm_elatha', 'm_meteor', 'm_doom_machine_jin', 'm_archmage_zeras', 'm_time_reversal', 'm_seal', 'm_body_synthesis', 'm_metal_golem', 'm_polymorph']
      }
    },
    {
      no: 33, season: 6, title: '무너진 정원', sub: '시즌 6 · 균열 너머 · 제33장', bossName: '무너진 정원의 맹수왕 그룸', bossImg: 'assets/bg/portraits/boss33.webp',
      lore: '무너진 정원에 남은 마지막 수호자. 뿌리가 뒤엉킨 폐허에서 그는 아직도 꽃이 피던 시절의 주인으로 군림한다.',
      quote: '그르르르… 이 정원에 발을 들인 자는 뿌리 아래 흙이 되어라!', taunt: '꽃은 다 졌어도, 내 이빨은 아직 살아 있다!',
      desc: '매 턴 자연 +1, 영웅 2 회복의 맹수왕. 재생·수호 크리처로 버티며 광역 독으로 압박하는 자연 덱이다.',
      guide: { attrs: ['G', 'D'], style: '관통·속공으로 회복 돌파',
        tips: [
          '보스가 매 턴 자연을 얻고 영웅을 2 회복하며 재생·수호 크리처로 버팁니다. 길게 끌면 회복 속도를 이기기 어렵습니다.',
          '골드(G)의 관통·속공으로 보스 영웅을 계속 압박하고, 어둠(D)의 침묵·제거로 핵심 크리처를 끊으세요.',
          '광역 주문으로 정원의 수호 크리처를 한꺼번에 정리하면 전선이 열립니다.'
        ],
        hardTip: '최고 난이도는 자연 +2, 영웅 2 회복, 영웅 방어 +1에 강화된 정원 군단이 쏟아집니다. 침묵·관통으로 「대지의 수호신」을 먼저 제거하세요.' },
      deck: ['n_archer', 'n_wolf', 'n_druid', 'n_grace', 'n_call', 'n_poison', 'n_trent', 'n_thorns', 'n_bloom', 'n_venom_spider', 'n_stag_knight', 'n_elf_tris'],
      passive: { resBonus: { attr: 'N', amt: 1 }, heroRegen: 2 }, passiveText: '매 턴 자연 +1 · 영웅 2 회복', ai: 'master', bossHp: 66,
      winQuote: '크르르… 정원에 다시 바람이 부는구나. 다음 문은 성역 너머의 빛에서 기다린다.', loseQuote: '정원의 뿌리가 그대를 다시 흙으로 되돌렸다.',
      reward: { gold: 6400, gems: 430, starlight: 900, card: 'n_worldtree', pack: 'attr_N', repeat: { gold: 2560, gems: 80, starlight: 225 } },
      hard: {
        bossHp: 78, ai: 'master',
        passive: { resBonus: { attr: 'N', amt: 2 }, heroRegen: 2, heroArmor: 1 },
        passiveText: '매 턴 자연 +2 · 영웅 2 회복 · 영웅 방어 +1',
        deck: ['n_ceridwen', 'n_forest_guardian', 'n_avatar', 'n_worldtree', 'n_rainbow_dragon', 'n_summoner_raimo', 'n_tiger_hecta', 'n_great_dragon_jinbar', 'n_nature_fury', 'n_life_wave', 'n_spellweaver_elbenkier', 'n_doom_machine_cho']
      }
    },
    {
      no: 34, season: 6, title: '빛의 성역 너머', sub: '시즌 6 · 균열 너머 · 제34장', bossName: '성역 너머의 대사제 루미나', bossImg: 'assets/bg/portraits/boss34.webp',
      lore: '균열 너머에 남아 있던 마지막 성역의 대사제. 그녀의 기도는 부서진 성당을 빛으로 다시 세우고, 쓰러진 이들을 다시 일으켜 세운다.',
      quote: '이 빛은 심판이 아니라 자비입니다. 그러나 자비를 거부하는 이에게는, 심판이 되겠지요.', taunt: '빛 앞에서 무릎 꿇으세요. 이 성역에는 그대의 그림자조차 들어올 수 없습니다.',
      desc: '매 턴 빛 +2의 대사제. 회복·수호·부활로 전선을 되살리며 끊임없이 심판을 내리는 빛 덱이다.',
      guide: { attrs: ['G', 'D'], style: '속공·관통으로 회복을 뚫는 빠른 승부',
        tips: [
          '보스가 매 턴 빛을 2씩 얻어 회복·수호·부활을 끊임없이 되풀이합니다. 길게 끌면 결국 지는 싸움입니다.',
          '골드(G)의 속공과 관통, 어둠(D)의 침묵·변신으로 초반부터 보스 영웅을 최대한 빠르게 깎으세요.',
          '「수호」 크리처는 제거·변신으로 치우고, 「부활」 크리처는 침묵으로 잠가 두세요.'
        ],
        hardTip: '최고 난이도는 빛 +2, 영웅 회복 2, 영웅 방어 +1에 보스 전용 「성역 너머의 대사제 루미나」가 합류합니다. 고공격력 관통 크리처로 영웅을 직접 겨냥하고, 회복을 이겨 낼 한 방을 아껴 두세요.' },
      deck: ['l_priest', 'l_acolyte', 'l_cleric', 'l_paladin', 'l_angel', 'l_valkyrie', 'l_archangel', 'l_sanctuary', 'l_sunburst', 'l_blessing', 'l_judgment', 'l_revive'],
      passive: { resBonus: { attr: 'L', amt: 2 } }, passiveText: '매 턴 빛 +2', ai: 'master', bossHp: 68,
      winQuote: '…성역의 빛이 꺼져 가는군요. 부디 그 빛을, 다른 이에게 건네 주세요.', loseQuote: '성역의 빛이 그대를 심판했다. 편히 잠들라.',
      reward: { gold: 6700, gems: 450, starlight: 940, card: 'l_sanctuary', pack: 'attr_L', repeat: { gold: 2680, gems: 84, starlight: 235 } },
      /* v73: 👑 숨은 보상 한정 카드 */
      rewardCard: 'b_lumina',
      hard: {
        bossHp: 82, ai: 'master',
        passive: { resBonus: { attr: 'L', amt: 2 }, heroRegen: 2, heroArmor: 1 },
        passiveText: '매 턴 빛 +2 · 영웅 2 회복 · 영웅 방어 +1',
        deck: ['b_lumina', 'l_morrighan', 'l_crusader', 'l_archangel', 'l_sanctuary', 'l_judgment_day', 'l_angel_elia', 'l_angel_mikaela', 'l_blessed_hymn', 'l_celestial_shield', 'l_sunburst', 'l_revive']
      }
    },
    {
      no: 35, season: 6, title: '심연의 균열기사', sub: '시즌 6 · 균열 너머 · 제35장', bossName: '심연의 균열기사 베리드', bossImg: 'assets/bg/portraits/boss35.webp',
      lore: '균열이 찢어질 때마다 그 틈에서 걸어 나오는 검은 기사. 갑주 안에는 아무것도 없고, 오직 끝나지 않은 전투만이 그를 움직인다.',
      quote: '나는 이미 한 번 죽었다. 그러나 균열은 나를 다시 불러냈다. 이번에는 누구를 베어야 하나?', taunt: '검을 잡아라. 균열은 사투를 기억하는 자만 통과시킨다.',
      desc: '매 턴 어둠 +1, 크리처 +1/+1의 심연 균열기사. 흡혈·부활로 버티며 강력한 어둠 크리처를 쏟아 내는 덱이다.',
      guide: { attrs: ['L', 'G'], style: '수호·회복과 화력으로 정면 대결',
        tips: [
          '보스 크리처가 +1/+1로 등장해 장기전이 불리합니다. 빛(L)의 수호·회복으로 버티며 전열을 유지하세요.',
          '골드(G)의 관통·속공으로 보스 영웅을 노리고, 어둠의 부활·흡혈 크리처는 침묵·제거로 끊으세요.',
          '보스가 어둠을 꾸준히 얻으니, 광역 주문으로 크리처를 정리하면서 짧게 승부를 내는 것이 안정적입니다.'
        ],
        hardTip: '최고 난이도는 어둠 +2, 영웅 2 회복, 크리처 +2/+2로 심연의 정예가 쏟아집니다. 관통·제거를 아껴 두었다가 최상위 크리처에 쓰고, 매 턴 영웅 피해를 유지하세요.' },
      deck: ['d_skeleton', 'd_assassin', 'd_wraith', 'd_hex_doll', 'd_vampire', 'd_blood_priestess', 'd_reaper', 'd_curse', 'd_contract', 'd_soul_armor', 'd_king_of_ghouls', 'd_lord'],
      passive: { resBonus: { attr: 'D', amt: 1 }, boardBuff: { atk: 1, hp: 1 } }, passiveText: '매 턴 어둠 +1 · 크리처 +1/+1', ai: 'master', bossHp: 70,
      winQuote: '…균열이 잠시 닫히는구나. 그러나 너머의 지배자는, 이미 그대를 보고 있다.', loseQuote: '균열기사의 검이 그대의 이름을 새기지 못하고, 그냥 지나갔다.',
      reward: { gold: 7000, gems: 470, starlight: 980, card: 'd_lord', pack: 'attr_D', repeat: { gold: 2800, gems: 88, starlight: 245 } },
      hard: {
        bossHp: 86, ai: 'master',
        passive: { resBonus: { attr: 'D', amt: 2 }, heroRegen: 2, boardBuff: { atk: 2, hp: 2 } },
        passiveText: '매 턴 어둠 +2 · 영웅 2 회복 · 크리처 +2/+2',
        deck: ['d_crom', 'd_vampire_besh', 'd_doom_machine_mak', 'd_piyojenjor', 'd_beastman_jurgen', 'd_scathach_persona', 'd_vampire_hero_yura', 'd_blood_armor', 'd_shadow_burst', 'd_hell_gate', 'd_reaper_summon', 'd_lord']
      }
    },
    {
      no: 36, season: 6, title: '균열 너머', sub: '시즌 6 · 균열 너머 · 최종장', bossName: '균열 너머의 지배자 아카샤', bossImg: 'assets/bg/portraits/boss36.webp',
      lore: '균열 너머의 모든 별이 꺼지고, 시간이 멈춘 자리에 홀로 앉아 있는 지배자. 그녀가 눈을 뜨면 세계의 순서가 뒤집히고, 그녀가 숨을 쉴 때마다 새로운 균열이 태어난다.',
      quote: '경계를 넘어 여기까지 왔는가. 그대의 세계도 이제 내 별자리에 한 점으로 걸릴 뿐이다.', taunt: '이곳에서는 끝도 시작도 내 손 안에 있다. 소멸을 건네받아라!',
      desc: '시즌 6 최종 보스. 매 턴 어둠 +2, 크리처 +1/+1의 최상급 균열 덱. 최고 난이도에서는 아카샤와 시즌 6 보스 카드가 모두 쏟아진다!',
      guide: { attrs: ['G', 'L', 'M'], style: '모든 수단을 동원한 최종 결전',
        tips: [
          '시즌 6 최종 보스. 보스 크리처 +1/+1, 어둠 +2로 모든 크리처가 단단하고 강합니다.',
          '관통·광역으로 보스 크리처를 정리하면서 영웅을 직접 압박하고, 아카샤·숨은 보스 카드는 침묵·변신으로 끊으세요.',
          '골드(G) 속공·빛(L) 수호·회복·마나(M) 폭발을 섞은 3속성 균형 덱이 가장 안정적입니다.'
        ],
        hardTip: '최고 난이도는 어둠 +2, 영웅 2 회복, 크리처 +2/+2에 보스 전용 「균열 너머의 지배자 아카샤」와 시즌 6 숨은 보스 3종이 모두 합류합니다. 침묵·관통·제거를 아끼지 말고 매 턴 영웅 피해를 유지하세요.' },
      deck: ['d_skeleton_knight', 'd_cursed_knight', 'd_hellhound', 'd_witch_jaina', 'd_vampire', 'd_blood_priestess', 'd_reaper', 'd_king_of_ghouls', 'd_manticore', 'd_abyss_gate', 'd_dark_ritual', 'd_lord'],
      passive: { resBonus: { attr: 'D', amt: 2 }, boardBuff: { atk: 1, hp: 1 } }, passiveText: '매 턴 어둠 +2 · 크리처 +1/+1', ai: 'master', bossHp: 78,
      winQuote: '…내 별자리가 무너지는구나. 그대라면, 이 너머의 끝도 열어도 좋겠다.', loseQuote: '균열이 다시 닫혔다. 그대는 그저 별자리 한 점으로 남았다.',
      reward: { gold: 8000, gems: 520, starlight: 1080, card: 'l_morrighan', pack: 'royal', repeat: { gold: 3200, gems: 100, starlight: 270 } },
      /* v73: 👑 숨은 보상 한정 카드 — 최종 에이스 */
      rewardCard: 'b_akasha',
      hard: {
        bossHp: 92, ai: 'master',
        passive: { resBonus: { attr: 'D', amt: 2 }, heroRegen: 2, boardBuff: { atk: 2, hp: 2 } },
        passiveText: '매 턴 어둠 +2 · 영웅 2 회복 · 크리처 +2/+2',
        deck: ['b_akasha', 'b_lumina', 'b_rizet', 'd_crom', 'd_lord', 'd_piyojenjor', 'd_doom_machine_mak', 'd_vampire_besh', 'd_scathach_persona', 'l_morrighan', 'm_elatha', 'n_ceridwen']
      }
    }
  ];

  /* ---------------- v13: 👑 보스 한정 카드 조회 헬퍼 ---------------- */
  MD.BOSS_STORY_NOS = MD.STORY.filter(s => s.rewardCard).map(s => s.no);   // [2,4,6,8,10,12,14,16,18,20,22,24] (v19: 시즌 3·4 보스 한정 6종 추가)
  MD.storyBossCard = function (no) {
    const st = MD.STORY.find(x => x.no === no);
    return (st && st.rewardCard && MD.CARD[st.rewardCard]) || null;
  };
  MD.bossCardStage = function (cardId) {
    const c = MD.CARD[cardId];
    if (!c || !c.storyOnly) return null;
    return MD.STORY.find(x => x.no === c.bossStage) || null;
  };

  /* ---------------- v23~v73: 히든 시즌 5·6 헬퍼 (관리자 미리보기 · 이전 시즌 클리어 해금 · 숨은 보상) ---------------- */
  MD.HIDDEN_SEASON_IDS = (MD.STORY_SEASONS || []).filter(sn => sn.hidden).map(sn => sn.id);   // [5, 6]
  MD.STORY_PUBLIC_COUNT = MD.STORY.filter(s => MD.HIDDEN_SEASON_IDS.indexOf(s.season) < 0).length;   // 24
  MD.HIDDEN_TITLE = '🌌 경계를 넘은 자';
  MD.HIDDEN_UNLOCK_MSG = '🌌 봉인된 경계가 열렸습니다 — 히든 시즌 5 해금!';
  /* v73: 히든 시즌 6 「균열 너머」 완주 칭호 · 해금 문구 */
  MD.SEASON6_TITLE = '👑 균열의 지배자';
  MD.SEASON6_UNLOCK_MSG = '🌌 균열 너머가 열렸습니다 — 히든 시즌 6 해금!';
  MD.HIDDEN_MYSTERY_REWARD = '❓ 숨은 보상';
  MD.HIDDEN_MYSTERY_NOTE = '봉인된 전리품 — 직접 깨서 확인해 보세요';
  MD.HIDDEN_MYSTERY_CARD = '👑 ??? (숨은 한정 카드)';
  MD.HIDDEN_MYSTERY_BONUS = '✨ ??? (미지의 대보상)';
  MD.isHiddenSeasonId = function (sid) { return MD.HIDDEN_SEASON_IDS.indexOf(sid) >= 0; };
  MD.isHiddenSeason = function (sn) { return !!(sn && sn.hidden); };
  MD.isHiddenCard = function (c) { const d = (typeof c === 'string') ? MD.CARD[c] : c; return !!(d && d.hiddenUntilOwned); };
  MD.storySeason = function (no) { const st = MD.STORY.find(x => x.no === no); return st ? ((MD.STORY_SEASONS || []).find(x => x.id === st.season) || null) : null; };

  /* ---------------- 드래프트 아레나 ---------------- */
  MD.ARENA = {
    maxWins: 7, maxLosses: 3,
    rewards: [
      { min: 7, gold: 1000, gems: 150, label: '7승 전설 달성!' },
      { min: 5, gold: 700, gems: 90, label: '5승 이상!' },
      { min: 3, gold: 400, gems: 45, label: '3승 이상!' },
      { min: 0, gold: 150, gems: 12, label: '참가 보상' }
    ],
    /* v9: 아레나 매치 보상 상향 */
    perWin: { gold: 120, gems: 8, starlight: 20 },
    perLoss: { gold: 40, starlight: 5 }
  };

  /* ---------------- 영웅(플레이어) 기본 정보 ---------------- */
  MD.PLAYER_HERO = { name: '에린의 모험가', img: 'assets/bg/portraits/hero_player.webp', hp: 25, lvXp: [6, 14], levelHpPct: 25 };

  /* ============ 🎭 v24 영웅 선택 시스템 — 영웅 특성 3종 (저장 키 md_hero_class) ============ */
  MD.HERO_CLASS_KEY = 'md_hero_class';
  MD.HERO_CLASSES = [
    { id: 'adventurer', name: '기본 모험가', icon: '⚔️', tag: '밸런스형', short: '모험가',
      desc: '기본 효과 없음', effect: '특별한 보정 없이 기본 능력치 그대로 전투합니다. 어떤 덱과도 무난하게 어울립니다.' },
    { id: 'sage', name: '아케인 현자', icon: '🔮', tag: '스펠 강화형', short: '현자',
      desc: '스펠 카드 사용 시 코스트 -1 (최소 1)', effect: '주문(스펠) 카드를 낼 때마다 코스트가 1 감소합니다(최소 1, 묘지 비용과 합산 후 적용). 주문 중심 덱을 지원합니다.' },
    { id: 'guardian', name: '원소의 수호자', icon: '🌟', tag: '속성 특화형', short: '수호자',
      desc: '단일 속성 12장 덱으로 출전 시 매 턴 시작 해당 속성 자원 +1', effect: '12장 덱이 모두 한 속성일 때만 발동합니다. 매 턴 시작 시 그 속성 자원을 1 추가로 얻습니다. (다속성 덱에서는 발동하지 않음)' }
  ];

  /* ============ 🎭 v81 영웅 스킨 & 고유 스킬(필살기) 5종 — 5속성 대표 영웅 (저장 키 md_hero_skin) ============
     · 스킨 = 영웅 초상 + 전투 중 1회 발동하는 고유 필살기(내 턴 · 행동 소모 0 자유 행동)
     · 일러스트는 기존 2D 애니풍 카드 아트를 재사용한다 (새 파일 0 · 미니앱 75파일 유지)
     · v24 영웅 특성(md_hero_class)과 함께 적용된다 — 특성 = 패시브, 스킨 = 초상 + 필살기 */
  MD.HERO_SKIN_KEY = 'md_hero_skin';
  MD.HERO_SKIN_DEFAULT = 'gold_knight';
  MD.HERO_SKINS = [
    { id: 'gold_knight', name: '황금의 기사', icon: '⚔️', attr: 'G', title: '황금의 맹세', img: 'assets/cards/g_goldarmor.webp',
      desc: '빛나는 황금 갑옷의 기사. 골드와 함께 적을 정면으로 베어 넘긴다.',
      skill: { id: 'gold_strike', name: '황금의 일격', icon: '⚡', desc: '적 영웅과 무작위 적 크리처 1명에게 각각 3 피해 · 골드 자원 +1', short: '적 영웅·적 크리처 3 피해 · 골드 +1' } },
    { id: 'mana_sage', name: '마나의 현자', icon: '🔮', attr: 'M', title: '별의 지식', img: 'assets/cards/m_archmage.webp',
      desc: '별자리를 읽는 대마도사. 마나를 폭발시켜 아군을 벼린다.',
      skill: { id: 'mana_burst', name: '마나 폭발', icon: '⚡', desc: '마나 자원 +2 · 내 필드에서 가장 강한 크리처 1명 ATK +2', short: '마나 +2 · 아군 최강 크리처 ATK +2' } },
    { id: 'light_saint', name: '성광의 성녀', icon: '✨', attr: 'L', title: '성스러운 빛', img: 'assets/cards/l_priest.webp',
      desc: '황금 성광을 내려 주는 성녀. 상처 입은 영웅과 아군을 치유한다.',
      skill: { id: 'holy_prayer', name: '성스러운 기도', icon: '⚡', desc: '내 영웅 HP +6 · 내 필드 모든 크리처 HP +2', short: '영웅 HP +6 · 아군 모두 HP +2' } },
    { id: 'abyss_noble', name: '심연의 귀족', icon: '🩸', attr: 'D', title: '보랏빛 월광', img: 'assets/cards/d_lord.webp',
      desc: '심연의 달 아래 군림하는 귀족. 적의 생명을 빨아들인다.',
      skill: { id: 'dark_absorb', name: '어둠의 흡수', icon: '⚡', desc: '적 영웅에게 3 피해 · 내 영웅 HP +3 · 어둠 자원 +1', short: '적 영웅 3 피해 · 영웅 HP +3 · 어둠 +1' } },
    { id: 'forest_guardian', name: '숲의 수호자', icon: '🌿', attr: 'N', title: '고대 숲의 가호', img: 'assets/cards/n_forest_guardian.webp',
      desc: '뿔달린 고대 숲의 수호신. 생명의 숨결로 아군을 키운다.',
      skill: { id: 'life_breath', name: '생명의 숨결', icon: '⚡', desc: '자연 자원 +2 · 내 필드 모든 크리처 ATK +1 · HP +1', short: '자연 +2 · 아군 모두 ATK +1 · HP +1' } }
  ];

  /* ============ 🎚️ v26 스토리 난이도 1~10단계 배율 (GM 전용 · 저장 키 md_story_diff_level · 기본 6단계 ×1.12) ============
     · MD.STORY 의 bossHp(일반/최고 난이도)는 5단계(×1.00 · v16 완화 기준값)를 기본 HP 로 둔다.
     · 실제 표시(스토리 목록·모달)와 전투 시작 보스 HP에는 Core.storyBossHp(base) = Math.round(base × mult) 로
       딱 한 번만 배율을 곱한다 (이중 곱셈 없음).
     · 기본 단계 6(×1.12) — v16보다 '살짝만' 어렵게. 3중 패시브 스택 같은 옛 하드 요소는 되살리지 않는다. */
  MD.STORY_DIFF_KEY = 'md_story_diff_level';
  MD.STORY_DIFF_DEFAULT = 6;
  MD.STORY_DIFF_LEVELS = [
    { lv: 1, mult: 0.65, name: '아주 쉬움', desc: '보스 HP 35% 감소 — 입문·연습용' },
    { lv: 2, mult: 0.75, name: '쉬움', desc: '보스 HP 25% 감소' },
    { lv: 3, mult: 0.85, name: '약간 쉬움', desc: '보스 HP 15% 감소' },
    { lv: 4, mult: 0.92, name: '조금 쉬움', desc: '보스 HP 8% 감소' },
    { lv: 5, mult: 1.00, name: '표준 (v16 기준)', desc: 'v16 완화 난이도 그대로' },
    { lv: 6, mult: 1.12, name: '살짝 상향 (기본값)', desc: '기본값 — 보스 HP 12% 상향' },
    { lv: 7, mult: 1.25, name: '어려움', desc: '보스 HP 25% 상향' },
    { lv: 8, mult: 1.38, name: '매우 어려움', desc: '보스 HP 38% 상향' },
    { lv: 9, mult: 1.52, name: '가혹', desc: '보스 HP 52% 상향' },
    { lv: 10, mult: 1.70, name: '극한', desc: '보스 HP 70% 상향 — 최고 난도' }
  ];
  MD.storyDiffInfo = function (lv) {
    let n = Math.round(Number(lv));
    if (!isFinite(n) || n < 1 || n > 10) n = MD.STORY_DIFF_DEFAULT;
    return MD.STORY_DIFF_LEVELS[n - 1];
  };

  /* ============ ✨ v25 처치(소멸) 이펙트 카탈로그 — 상점 구매 · 장착 (저장 키 md_ko_fx_owned / md_ko_fx_equipped) ============ */
  MD.KO_FX = [
    { id: 'default', name: '기본 소멸', icon: '🌫️', free: true, cost: null,
      desc: '연기와 어두운 파편으로 사라짐',
      colors: ['#aab2c4', '#6b7287', '#2c3040'], sound: '기본 소멸' },
    { id: 'ember', name: '불꽃 재', icon: '🔥', free: false, cost: { gold: 1500 },
      desc: '불씨가 타오르며 위로 흩어짐 · 지글거리는 화염 소멸음',
      colors: ['#fff0a8', '#ff8a2a', '#e03a14'], sound: '화염 소멸음' },
    { id: 'frost', name: '빙결 파편', icon: '🧊', free: false, cost: { gold: 2500 },
      desc: '얼음 조각으로 산산이 깨지며 반짝임 · 맑은 유리 파쇄음',
      colors: ['#e8f8ff', '#8fd8ff', '#3f8fd8'], sound: '유리 얼음 파쇄음' },
    { id: 'lightning', name: '번개 분해', icon: '⚡', free: false, cost: { gold: 3500, gems: 35 },
      desc: '전기 아크와 함께 파직 분해 · 지지직 스파크 소멸음',
      colors: ['#eef4ff', '#7fa8ff', '#3f5fff'], sound: '스파크 소멸음' },
    { id: 'starlight', name: '별빛 승화', icon: '🌌', free: false, cost: { gems: 50, starlight: 120 },
      desc: '황금·보라 별가루로 하늘로 승화 · 영롱한 차임음',
      colors: ['#fff3b0', '#c9a8ff', '#7b6bff'], sound: '차임음' },
    { id: 'sakura', name: '벚꽃 흩날림', icon: '🌸', free: false, cost: { gold: 2000 },
      desc: '분홍 꽃잎이 회전하며 흩날림 · 부드러운 바람 차임음',
      colors: ['#ffd6e8', '#ff8fb8', '#ff4f8b'], sound: '바람 차임음' },
    { id: 'void', name: '심연 균열', icon: '🕳️', free: false, cost: { starlight: 180 },
      desc: '어둠의 소용돌이로 빨려듦 · 심연의 저음 소멸음',
      colors: ['#c9a0ff', '#7a2fd1', '#1a0b2e'], sound: '심연 소멸음' }
  ];
  MD.KO_FX_BY_ID = {};
  MD.KO_FX.forEach(function (f) { MD.KO_FX_BY_ID[f.id] = f; });
  MD.KO_FX_OWNED_KEY = 'md_ko_fx_owned';
  MD.KO_FX_EQUIPPED_KEY = 'md_ko_fx_equipped';

  /* ============ 📅 v26 31일 출석 보상 테이블 (저장 키 md_attendance · Asia/Seoul 날짜 기준) ============
     · 1~30일: 매일 보상(골드/다이아/별빛/부스터 팩 조합) · 7·14·21·28일 마일스톤은 특별 보너스
     · 31일차 최종 보상: 도르마무(s_dormammu · 출석 한정) 확정 지급 + 보너스 골드/다이아/별빛/황실 팩 */
  MD.ATTENDANCE_TOTAL = 31;
  MD.ATTENDANCE_FINAL_CARD = 's_dormammu';
  MD.ATTENDANCE_REWARDS = [
    { day: 1, gold: 200, gems: 5 },
    { day: 2, gold: 250, starlight: 20 },
    { day: 3, gems: 6, starlight: 20 },
    { day: 4, gold: 300 },
    { day: 5, gold: 250, gems: 6 },
    { day: 6, gold: 200, starlight: 40 },
    { day: 7, gold: 600, gems: 20, packs: ['premium'], milestone: true, label: '7일 마일스톤' },
    { day: 8, gold: 250, starlight: 30 },
    { day: 9, gems: 8 },
    { day: 10, gold: 300, gems: 5 },
    { day: 11, gold: 200, starlight: 40 },
    { day: 12, gold: 350 },
    { day: 13, gems: 10, starlight: 30 },
    { day: 14, gold: 1000, gems: 30, packs: ['royal'], milestone: true, label: '14일 마일스톤' },
    { day: 15, gold: 300, gems: 8 },
    { day: 16, gold: 300, starlight: 50 },
    { day: 17, gems: 12 },
    { day: 18, gold: 400 },
    { day: 19, gold: 250, gems: 10 },
    { day: 20, gems: 10, starlight: 60 },
    { day: 21, gold: 1500, gems: 40, starlight: 100, packs: ['premium', 'premium'], milestone: true, label: '21일 마일스톤' },
    { day: 22, gold: 400, gems: 12 },
    { day: 23, gold: 400, starlight: 60 },
    { day: 24, gold: 300, gems: 15 },
    { day: 25, gold: 500, starlight: 60 },
    { day: 26, gems: 15, starlight: 80 },
    { day: 27, gold: 600, gems: 15 },
    { day: 28, gold: 2000, gems: 60, starlight: 150, packs: ['royal', 'royal'], milestone: true, label: '28일 마일스톤' },
    { day: 29, gold: 600, gems: 20 },
    { day: 30, gold: 700, gems: 20, starlight: 120 },
    { day: 31, card: 's_dormammu', label: '도르마무 (출석 한정)', gold: 3000, gems: 100, starlight: 300, packs: ['royal'], final: true }
  ];
  MD.attendanceReward = function (day) { return MD.ATTENDANCE_REWARDS[day - 1] || null; };
  MD.attendanceRewardText = function (rw) {
    if (!rw) return '';
    const parts = [];
    if (rw.gold) parts.push('💰 ' + rw.gold.toLocaleString() + ' G');
    if (rw.gems) parts.push('💎 ' + rw.gems);
    if (rw.starlight) parts.push('✨ ' + rw.starlight + ' 별빛');
    const pk = { normal: '📦 기본 팩', premium: '🌟 프리미엄 팩', royal: '👑 황실 전설 확정 팩' };
    const pc = {};
    (rw.packs || []).forEach(function (p) { pc[p] = (pc[p] || 0) + 1; });
    Object.keys(pc).forEach(function (p) { parts.push((pk[p] || ('📦 ' + p + ' 팩')) + ' ×' + pc[p]); });
    if (rw.card && MD.CARD[rw.card]) parts.push('🃏 ' + MD.CARD[rw.card].name + ' 확정');
    return parts.join(' · ');
  };

  /* ---------------- 융합/진화 (선택 카드 전용) ---------------- */
  // 손패의 카드 2장을 행동 1회로 융합해 결과 카드 1장을 손패에 만든다. (일부 카드만)
  MD.FUSIONS = [
    { a: 'm_ice_mage', b: 'm_storm', result: 'm_witchlady', label: '얼음+번개=폭풍의 탑주' },
    { a: 'n_wolf', b: 'n_fox', result: 'n_avatar', label: '늑대+여우=자연의화신' },
    { a: 'd_skeleton', b: 'd_ghoul', result: 'd_vampire', label: '해골+구울=밤의뱀파이어' },
    { a: 'g_knight', b: 'g_squire', result: 'g_captain', label: '기사+신출내기=용병대장' },
    { a: 'g_bomber', b: 'g_goblin_bomber', result: 'g_golem', label: '폭탄고블린+고블린폭탄병=기계골렘' },
    { a: 'g_goblin', b: 'g_goblin_archer', result: 'g_goblin_ten', label: '고블린+고블린궁수=고블린십인장' },
    { a: 'g_mud', b: 'g_mud_archer', result: 'g_mud_pyromancer', label: '머드+머드궁수=머드화염술사' },
    { a: 'g_barbarian', b: 'g_barbarian_shasha', result: 'g_barbarian_king_tanak', label: '바바리안+샤샤=바바리안왕타낙' },
    { a: 'g_dwarf', b: 'g_goldarmor', result: 'g_golem', label: '드워프+황금갑옷=기계골렘' },
    { a: 'g_goblin_treasurer', b: 'g_pirate_domingo', result: 'g_pirate_coin', label: '보물지기+도밍고=해적코인' },
    { a: 'm_water_servant', b: 'm_fire_servant', result: 'm_storm', label: '물하수인+불하수인=번개정령' },
    { a: 'm_ice_mage', b: 'm_scholar', result: 'm_icegiant', label: '얼음마법사+비전학자=얼음거인' },
    { a: 'm_wisp', b: 'm_imp', result: 'm_storm', label: '윌오위습+임프=번개정령' },
    { a: 'm_mirror_mage', b: 'm_mana_thief', result: 'm_spellscribe', label: '거울마법사+마나도둑=주문학자' },
    { a: 'm_penguin', b: 'm_jellyfish', result: 'm_dolphin', label: '펭귄+해파리=돌고래' },
    { a: 'm_golem', b: 'm_stone_golem', result: 'm_metal_golem', label: '골렘+스톤골렘=메탈골렘' },
    { a: 'l_acolyte', b: 'l_priest', result: 'l_paladin', label: '수련생+사제=성기사' },
    { a: 'l_priest', b: 'l_healer', result: 'l_cleric', label: '사제+힐러=치유사리나' },
    { a: 'l_paladin', b: 'l_shield_soldier', result: 'l_crusader', label: '성기사+방패병=성전기사단장' },
    { a: 'l_angel_basic', b: 'l_angel_mika', result: 'l_angel', label: '천사+미카=수호천사' },
    { a: 'l_archer', b: 'l_hammer_warrior', result: 'l_knight', label: '궁수+해머전사=기사' },
    { a: 'l_dancer', b: 'l_bard', result: 'l_mage_seimora', label: '무희+음유시인=마법사세이모라' },
    { a: 'd_skeleton', b: 'd_skeleton_soldier', result: 'd_skeleton_knight', label: '해골전사+해골병사=스켈레톤기사' },
    { a: 'd_wraith', b: 'd_wraith_summoner', result: 'd_reaper', label: '망령+망령소환사=사신' },
    { a: 'd_blood_bat', b: 'd_vampire_thirst', result: 'd_vampire', label: '흡혈박쥐+뱀파이어=밤의뱀파이어' },
    { a: 'd_grave_rat', b: 'd_black_cat', result: 'd_hellhound', label: '무덤쥐+검은고양이=헬하운드' },
    { a: 'd_zombie', b: 'd_ghoul', result: 'd_soul_harvester', label: '좀비+구울=영혼수확자' },
    { a: 'd_lizardman', b: 'd_lizardman_archer', result: 'd_lizard_jindairo', label: '리자드맨+리자드맨궁수=진다이로' },
    { a: 'n_archer', b: 'n_hound', result: 'n_stag_knight', label: '엘프궁수+사냥개=사슴뿔기사' },
    { a: 'n_wolf', b: 'n_spirit_wolf', result: 'n_wolfking_boro', label: '늑대+정령늑대=늑대왕보로' },
    { a: 'n_fox', b: 'n_wolf_beast', result: 'n_druid', label: '여우+늑대=숲의드루이드' },
    { a: 'n_venom_spider', b: 'n_giant_ant', result: 'n_arachne', label: '독거미여왕+거대개미=아라우네' },
    { a: 'n_elf', b: 'n_archer', result: 'n_elf_knight', label: '엘프+엘프궁수=엘프기사' },
    /* v58 공방 전용(forgeOnly) 합성 레시피 5개 — 결과 카드는 영구 공방 합성으로만 획득 */
    { a: 'g_warlord', b: 'g_gilded_lion', result: 'g_sunking_arthur', label: '황금의 지휘관 발칸+황금 사자 갈레온=황금 성왕 아르투르' },
    { a: 'm_witchlady', b: 'm_frost_giant', result: 'm_froststorm_titan', label: '폭풍의 탑주 아르카+눈의 거인=빙폭풍의 거신왕' },
    { a: 'l_archangel', b: 'l_nao_white', result: 'l_judgment_savior', label: '심판의 대천사+백의의 나오=심판과 구원의 대천사' },
    { a: 'd_reaper', b: 'd_demon_parka', result: 'd_abyss_soulking', label: '사신+데몬:파르카의 제왕=심연의 사신왕' },
    { a: 'n_worldtree', b: 'n_aurora_dragon', result: 'n_life_aurora', label: '에린의 세계수+오로라 드래곤=생명의 오로라룡' },
  ];
  MD.fusionResult = function (idA, idB) {
    if (!idA || !idB || idA === idB) return null;
    return MD.FUSIONS.find(r => (r.a === idA && r.b === idB) || (r.a === idB && r.b === idA)) || null;
  };
  MD.fusionsFor = function (id) {
    if (!id) return [];
    return MD.FUSIONS.filter(r => r.a === id || r.b === id);
  };

  /* ---------------- 효과 설명(키워드 한 줄) ---------------- */
  MD.keywordList = function (kw) {
    const out = [];
    (kw || []).forEach(k => {
      const [name, val] = k.split(':');
      const info = MD.KW_INFO[name];
      if (!info) return;
      out.push(val ? `${info.name} ${val}` : info.name);
    });
    return out;
  };

  /* ============================================================
     🧬 v63: 원작 변종 카드 시스템 (+1 / -1 / 속성 변종)
     ------------------------------------------------------------
     · 카드 키 형식: '<baseId>#<tag>' — tag ∈ '+1' | '-1' | 'G' | 'M' | 'L' | 'D' | 'N'
       (예: 'g_goblin_ten#+1' · 'n_hunt#L' · 'n_hound#-1')
     · 원작 룰
       - -1 변종: 카드 레벨 = 영웅 레벨 - 1  (영웅 Lv.1 발동 불가 · Lv.2→Lv.1 · Lv.3→Lv.2 능력치/비용)
       - +1 변종: 카드 레벨 = 영웅 레벨 + 1  (Lv.1→Lv.2 · Lv.2→Lv.3 · Lv.3→Lv.4 = Lv.4 외삽 — 능력치·효과·비용 강화)
                  발동 시 영웅 경험치(EXP) -1 소모 (EXP 0이면 발동 불가 · 영웅 Lv.3 만렙은 EXP 면제 — v69)
       - 속성 변종: 기본 카드 1장을 소모해 변환(같은 카드 남지 않음) · 능력치·효과는 그대로, 발동 속성(자원)만 해당 속성으로 변경 (v110)
       - 덱 페널티: 덱에 포함된 변종 카드 1장당 시작 HP -1 · 레벨업 HP 회복률 -2%p (기본 +25% → 최소 +10%)
     · 변종 정의는 MD.CARD Proxy 가 '기본ID#태그' 조회 시 즉석 합성해 돌려준다.
       (MD.CARDS 배열은 기본 카드 452장 그대로 — 뽑기 풀·도감 수·백업 요약에 변종이 섞이지 않는다)
     ============================================================ */
  MD.VARIANT_SEP = '#';
  MD.VARIANT_ATTRS = ['G', 'M', 'L', 'D', 'N'];
  MD.VARIANT_TAGS = ['+1', '-1'].concat(MD.VARIANT_ATTRS);
  MD.VARIANT_PENALTY = { hpPerCard: 1, levelupPctPerCard: 0.02, levelupMinPct: 0.10, baseStartHp: 25, baseLevelupPct: 0.25 };
  MD.VARIANT_SHOP = {
    plus: { tag: '+1', gold: 400, label: '+1 레벨 변종', desc: '영웅 레벨 +1 능력치로 발동 · 발동 시 영웅 EXP -1 (영웅 Lv.3 만렙은 EXP 면제)' },
    minus: { tag: '-1', gold: 300, label: '-1 레벨 변종', desc: '영웅 레벨 -1 능력치로 발동 · 영웅 Lv.1 발동 불가' },
    attr: { gold: 350, label: '속성 변종', desc: '기본 카드 1장을 소모해 속성 변환 · 능력치·효과 유지' },
    booster: { gold: 600, label: '변종 부스터', desc: '보유 카드 1종의 변종을 무작위로 1장 획득' }
  };
  /* 대표 변종 3종 — 첫 부팅 때 1회 무료 지급 (고블린 십인장 +1 · 사냥 빛 속성 · 사냥개 -1) */
  MD.VARIANT_STARTERS = ['g_goblin_ten#+1', 'n_hunt#L', 'n_hound#-1'];

  MD.variantKind = function (tag) {
    if (tag === '+1') return 'plus';
    if (tag === '-1') return 'minus';
    if (MD.VARIANT_ATTRS.indexOf(tag) >= 0) return 'attr';
    return null;
  };
  MD.splitVariantId = function (id) {
    if (typeof id !== 'string') return { baseId: id, tag: null };
    const k = id.indexOf(MD.VARIANT_SEP);
    if (k <= 0) return { baseId: id, tag: null };
    const baseId = id.slice(0, k), tag = id.slice(k + 1);
    if (!MD.CARD[baseId] || MD.VARIANT_TAGS.indexOf(tag) < 0) return { baseId: id, tag: null };
    return { baseId: baseId, tag: tag };
  };
  MD.isVariantId = function (id) { return !!MD.splitVariantId(id).tag; };
  MD.variantId = function (baseId, tag) { return baseId + MD.VARIANT_SEP + tag; };
  MD.cardBaseId = function (id) { const sp = MD.splitVariantId(id); return sp.tag ? sp.baseId : id; };
  MD.variantTagText = function (tag) { return tag === '+1' ? '+1' : (tag === '-1' ? '−1' : (MD.ATTRS[tag] ? MD.ATTRS[tag].name : String(tag || ''))); };
  MD.variantTagTitle = function (tag) {
    if (tag === '+1') return '+1 변종 — 영웅 레벨 +1 능력치로 발동 · 발동 시 영웅 EXP -1 (영웅 Lv.3 만렙은 EXP 면제)';
    if (tag === '-1') return '−1 변종 — 영웅 레벨 -1 능력치로 발동 · 영웅 Lv.1 발동 불가';
    if (MD.ATTRS[tag]) return MD.ATTRS[tag].name + '(' + tag + ') 속성 변종 — 기본 카드 1장을 소모해 변환 · 발동 속성만 변경';
    return '변종';
  };
  /* 영웅 레벨(1~3)에서 이 카드가 실제로 쓰는 카드 레벨 (변종 없으면 영웅 레벨 그대로) */
  MD.cardEffectiveLevel = function (id, heroLv) {
    const tag = MD.splitVariantId(id).tag;
    if (tag === '+1') return Math.max(1, Math.min(4, (heroLv || 1) + 1));
    if (tag === '-1') return (heroLv || 1) - 1;
    return heroLv || 1;
  };
  const VARIANT_DEF_CACHE = {};
  /* ============================================================
     🔧 v64: +1 변종 Lv.4 외삽 스케일링
     ------------------------------------------------------------
     · 기본 카드의 Lv.3 = 영웅 Lv.3. +1 변종은 영웅 Lv.3 에서 Lv.4 로 발동한다.
     · Lv.2 → Lv.3 사이의 실제 증가폭을 한 번 더 적용해 Lv.4 를 외삽한다.
       - 크리처: atk = lv3 + max(공격형이면 최소 1, lv3.atk-lv2.atk) · hp = lv3 + max(1, lv3.hp-lv2.hp)
                 def = lv3.def + (lv3.def > lv2.def ? 증가폭 : 0) · cost = lv3.cost + 1
       - 효과 수치: eff/entry/death 배열(깊은 복사)의 같은 op·같은 숫자 필드가 lv3 > lv2 면 증가폭만큼 더한다.
       - 패시브 숫자(최상위·중첩 객체) · 키워드 수치(mres:N 등) · 연사 횟수(multiHit) 도 같은 규칙.
       - 변신 카드: 설명 문구의 괄호 스탯(예: 「야수: 데이빗」(9/18) → (11/20))도 같은 폭으로 외삽하고,
         실제 변신 폼(토큰)은 MD.variantExtrapolateLevel 로 같은 규칙의 Lv.4 스탯을 쓴다(engine.js transformCreature).
     · 고정 턴 수(transformAfterTurns.turns)처럼 레벨과 무관한 값은 증가하지 않았으므로 그대로 유지된다.
     · 고정 효과(파괴·개구리 변신 등)처럼 Lv.3 과 효과가 완전히 같은 카드는 텍스트 끝에 ' (Lv.4)' 를 붙인다.
     ============================================================ */
  function l4Num(v) { return typeof v === 'number' && isFinite(v); }
  function l4DeepCopy(o) { return JSON.parse(JSON.stringify(o)); }
  function l4IsDigit(tok) { return /^[0-9]+$/.test(tok); }
  /* 문구를 숫자 · 단어(한글/라틴) · 공백 · 문장부호 토큰으로 분해 (정규식 유니코드 클래스 없이 Duktape 호환) */
  function l4Tokenize(s) {
    const t = String(s == null ? '' : s), out = [];
    let i = 0;
    const isWord = function (c) { return (c >= 0xAC00 && c <= 0xD7A3) || (c >= 0x3131 && c <= 0x318E) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 0x00C0 && c <= 0x024F); };
    while (i < t.length) {
      const c = t.charCodeAt(i);
      let j = i + 1;
      if (c >= 48 && c <= 57) { while (j < t.length && t.charCodeAt(j) >= 48 && t.charCodeAt(j) <= 57) j++; }
      else if (c === 32 || c === 9 || c === 10) { while (j < t.length && (t.charCodeAt(j) === 32 || t.charCodeAt(j) === 9 || t.charCodeAt(j) === 10)) j++; }
      else if (isWord(c)) { while (j < t.length && isWord(t.charCodeAt(j))) j++; }
      else if (c >= 0xD800 && c <= 0xDBFF && j < t.length) j = i + 2;   /* 서로게이트 쌍(이모지) */
      out.push(t.slice(i, j)); i = j;
    }
    return out;
  }
  /* 설명 문구 숫자 외삽 — lv2·lv3 문구를 LCS 로 정렬(숫자 토큰은 기준점에서 제외)해 같은 자리의 숫자를
     쌍으로 묶고, 실제 효과에서 확인된 증가 쌍(x2→x3)일 때만 같은 폭만큼 더한다. */
  function l4ScaleText(t2, t3, pairs, statSetsIn) {
    const t3s = String(t3 == null ? '' : t3);
    if (t2 == null) return t3s;
    const a = l4Tokenize(t2), b = l4Tokenize(t3s);
    const n = a.length, m = b.length;
    if (!n || !m) return t3s;
    const eq = function (x, y) { return x === y && !l4IsDigit(x); };
    const dp = [];
    for (let i = 0; i <= n; i++) dp.push(new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = eq(a[i], b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const out = b.slice();
    /* 생물 스탯 표기 'A/B' (예: 분신(11/7) · 「야수: 데이빗」(9/18) · 3/3 경비병) — 토큰/자신의 실제 스탯표로만 대사 */
    const slashIdx = {};
    const statSets = statSetsIn || [];
    for (let k = 1; k + 1 < m; k++) {
      if (b[k] === '/' && l4IsDigit(b[k - 1]) && l4IsDigit(b[k + 1])) {
        slashIdx[k - 1] = true; slashIdx[k + 1] = true;
        const x3a = parseInt(b[k - 1], 10), x3h = parseInt(b[k + 1], 10);
        for (let z = 0; z < statSets.length; z++) {
          const st = statSets[z];
          if (st.a2 === x3a && st.h2 === x3h && (st.a4 !== x3a || st.h4 !== x3h)) {
            out[k - 1] = String(st.a4); out[k + 1] = String(st.h4);
            break;
          }
        }
      }
    }
    const pairOk = function (x2, x3) {
      if (!pairs || !pairs.length) return false;
      for (let z = 0; z < pairs.length; z++) if (pairs[z][0] === x2 && pairs[z][1] === x3) return true;
      return false;
    };
    let i = 0, j = 0, pendA = [], pendB = [];
    const flush = function () {
      const na = pendA.filter(l4IsDigit);
      const nb = pendB.filter(function (k) { return l4IsDigit(b[k]) && !slashIdx[k]; });
      if (na.length && nb.length) {
        const k = Math.min(na.length, nb.length);
        for (let z = 0; z < k; z++) {
          const x2 = parseInt(na[z], 10), x3 = parseInt(b[nb[z]], 10);
          if (x3 > x2 && pairOk(x2, x3)) out[nb[z]] = String(x3 + (x3 - x2));
        }
      }
      pendA = []; pendB = [];
    };
    while (i < n && j < m) {
      if (eq(a[i], b[j])) { flush(); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { pendA.push(a[i]); i++; }
      else { pendB.push(j); j++; }
    }
    while (i < n) { pendA.push(a[i]); i++; }
    while (j < m) { pendB.push(j); j++; }
    flush();
    return out.join('');
  }
  /* Lv.2·Lv.3 레벨 정의 → Lv.4 외삽 레벨 정의 (깊은 복사 후 스케일링). 토큰(변신 폼)에도 그대로 쓴다. */
  MD.variantExtrapolateLevel = function (lv2, lv3, opts) {
    opts = opts || {};
    if (!lv3) return null;
    const o2 = lv2 || {};
    const lv4 = l4DeepCopy(lv3);
    const pairs = opts.pairs || [];
    const rec = function (x2, x3) { if (l4Num(x2) && l4Num(x3) && x3 > x2) pairs.push([x2, x3]); };
    if (opts.withCost) lv4.cost = (lv3.cost || 1) + 1;
    /* 크리처 능력치 — 공격형은 최소 +1 · 벽/토템(atk 0)은 0 유지 · 체력은 최소 +1 */
    if (l4Num(lv3.atk)) {
      const dAtk = l4Num(o2.atk) ? (lv3.atk - o2.atk) : 0;
      lv4.atk = lv3.atk + Math.max(lv3.atk > 0 ? 1 : 0, dAtk); rec(o2.atk, lv3.atk);
    }
    if (l4Num(lv3.hp)) {
      const dHp = l4Num(o2.hp) ? (lv3.hp - o2.hp) : 0;
      lv4.hp = lv3.hp + Math.max(1, dHp); rec(o2.hp, lv3.hp);
    }
    if (l4Num(lv3.def)) {
      const dDef = l4Num(o2.def) ? (lv3.def - o2.def) : 0;
      lv4.def = lv3.def + (dDef > 0 ? dDef : 0); rec(o2.def, lv3.def);
    }
    /* 효과 배열(eff · entry · death) — 같은 op 의 숫자 필드 증가폭만큼 외삽 */
    ['eff', 'entry', 'death'].forEach(function (f) {
      if (!Array.isArray(lv4[f])) return;
      const arr3 = lv4[f], arr2 = Array.isArray(o2[f]) ? o2[f] : [];
      const used = {};
      arr3.forEach(function (o3, i) {
        if (!o3 || typeof o3 !== 'object') return;
        let i2 = -1;
        if (arr2[i] && arr2[i].op === o3.op && !used[i]) i2 = i;
        else {
          let want = 0, seen = 0;
          for (let j = 0; j <= i; j++) if (arr3[j] && arr3[j].op === o3.op) want++;
          for (let j = 0; j < arr2.length; j++) {
            if (arr2[j] && arr2[j].op === o3.op && !used[j]) { seen++; if (seen === want) { i2 = j; break; } }
          }
        }
        if (i2 < 0) return;
        used[i2] = true;
        const o2o = arr2[i2];
        Object.keys(o3).forEach(function (k) {
          if (k === 'op' || !l4Num(o3[k])) return;
          if (l4Num(o2o[k]) && o3[k] > o2o[k]) { const nv = o3[k] + (o3[k] - o2o[k]); rec(o2o[k], o3[k]); arr3[i][k] = nv; }
        });
      });
    });
    /* 최상위 숫자 필드(패시브) — cost/atk/hp/def 제외 */
    Object.keys(lv4).forEach(function (k) {
      if (k === 'atk' || k === 'hp' || k === 'def' || k === 'cost') return;
      if (l4Num(lv4[k]) && l4Num(o2[k]) && lv4[k] > o2[k]) { rec(o2[k], lv4[k]); lv4[k] = lv4[k] + (lv4[k] - o2[k]); }
    });
    /* 중첩 객체 숫자 필드 (turnRes.v · attackBuff · spellTrigger · healBuff · atkPerGrave · onEnemyDeath · onFatalTransform · healOnTransform 등) */
    Object.keys(lv4).forEach(function (k) {
      const o4 = lv4[k], p2 = o2[k];
      if (!o4 || typeof o4 !== 'object' || Array.isArray(o4) || !p2 || typeof p2 !== 'object' || Array.isArray(p2)) return;
      Object.keys(o4).forEach(function (kk) {
        if (k === 'transformAfterTurns' && kk === 'turns') return;   /* 변신까지의 턴 수는 고정 */
        if (l4Num(o4[kk]) && l4Num(p2[kk]) && o4[kk] > p2[kk]) { rec(p2[kk], o4[kk]); o4[kk] = o4[kk] + (o4[kk] - p2[kk]); }
      });
    });
    /* 키워드 수치 (mres:2 → 3 등) */
    if (Array.isArray(lv4.kw)) {
      const map2 = {};
      (Array.isArray(o2.kw) ? o2.kw : []).forEach(function (k) {
        const p = String(k).split(':'); if (p.length >= 2) map2[p[0]] = parseFloat(p[1]);
      });
      lv4.kw = lv4.kw.map(function (k) {
        const p = String(k).split(':');
        if (p.length < 2) return k;
        const v3 = parseFloat(p[1]), v2 = map2[p[0]];
        if (!isFinite(v3) || !isFinite(v2) || v3 <= v2) return k;
        rec(v2, v3);
        return p[0] + ':' + (v3 + (v3 - v2));
      });
    }
    /* 연사(multiHit): 배열이면 다음 단계 값을 스칼라로 (mkCreature 가 Lv.4 레벨 정의에서 스칼라로 읽는다) */
    if (Array.isArray(lv4.multiHit)) {
      const a3 = lv4.multiHit, a2 = Array.isArray(o2.multiHit) ? o2.multiHit : [];
      const last = a3[a3.length - 1];
      const prev = a3.length >= 2 ? a3[a3.length - 2] : (l4Num(a2[a2.length - 1]) ? a2[a2.length - 1] : last - 1);
      const next = (l4Num(last) ? last : 1) + Math.max(1, (l4Num(last) && l4Num(prev)) ? (last - prev) : 1);
      rec(last, next);
      lv4.multiHit = next;
    }
    /* 생물 스탯표(A/B) 대사 — 자신의 스탯 + 변신·소환 토큰(고정 토큰 포함)의 스탯 */
    const statSets = opts.statSets || [];
    if (l4Num(lv3.atk) && l4Num(lv3.hp)) statSets.push({ a2: lv3.atk, h2: lv3.hp, a4: lv4.atk, h4: lv4.hp });
    /* 변신 폼(토큰) · 소환 토큰 · 상대 변신 카드의 lv2→lv3 변화 쌍도 문구 외삽에 반영 (예: 「야수: 데이빗」(9/18) → (11/20)) */
    if (opts.gatherTargets) {
      const refIds = [];
      (opts.extraRefs || []).forEach(function (id) { if (id && refIds.indexOf(id) < 0) refIds.push(id); });
      ['transformAfterTurns', 'onFatalTransform'].forEach(function (ck) {
        const to = lv3[ck] && lv3[ck].to;
        if (to && refIds.indexOf(to) < 0) refIds.push(to);
      });
      ['eff', 'entry', 'death'].forEach(function (f) {
        (Array.isArray(lv3[f]) ? lv3[f] : []).forEach(function (o) { if (o && o.token && refIds.indexOf(o.token) < 0) refIds.push(o.token); });
      });
      refIds.forEach(function (rid) {
        const td = MD.TOKENS[rid] || MD.CARD[rid];
        if (!td) return;
        if (Array.isArray(td.lv) && td.lv.length >= 3) {
          const tv = MD.variantExtrapolateLevel(td.lv[1], td.lv[2], { withCost: false, pairs: pairs, gatherTargets: false, statSets: statSets });
          if (tv && l4Num(td.lv[2].atk) && l4Num(td.lv[2].hp)) statSets.push({ a2: td.lv[2].atk, h2: td.lv[2].hp, a4: tv.atk, h4: tv.hp });
        } else if (l4Num(td.atk) && l4Num(td.hp)) {
          statSets.push({ a2: td.atk, h2: td.hp, a4: td.atk, h4: td.hp });
        }
      });
    }
    /* 설명 문구 숫자 외삽 — 실제 효과에서 확인된 증가 쌍과 맞을 때만 */
    lv4.text = l4ScaleText(o2.text, lv3.text, pairs, statSets);
    /* 효과가 Lv.3 과 완전히 같으면(고정 효과 주문: 파괴·개구리 변신 등) 텍스트에 (Lv.4) 표시 */
    const sig = function (L) {
      const c = Object.assign({}, L);
      delete c.cost; delete c.lv4; delete c.variantShift; delete c.text;
      return JSON.stringify(c);
    };
    if (sig(lv4) === sig(lv3) && lv4.text === lv3.text) {
      lv4.text = String(lv3.text == null ? '' : lv3.text) + ' (Lv.4)';
      lv4.lv4Fixed = true;
    }
    return lv4;
  };
  /* 기본 카드 + 변종 태그 → 변종 카드 정의 (def.lv[영웅레벨-1] 이 그 영웅 레벨에서의 실제 능력치/비용) */
  MD.variantDef = function (baseId, tag) {
    const base = MD.CARD[baseId];
    if (!base || !MD.variantKind(tag)) return null;
    const vid = MD.variantId(baseId, tag);
    if (VARIANT_DEF_CACHE[vid]) return VARIANT_DEF_CACHE[vid];
    const kind = MD.variantKind(tag);
    let lvArr;
    if (kind === 'plus') {
      /* v64: Lv.4 = Lv.2→Lv.3 증가폭을 외삽한 능력치·효과 + 비용 +1 (더 이상 Lv.3 복사 + 비용만 오르지 않는다) */
      const lv2 = base.lv[1] || base.lv[0];
      const lv3 = base.lv[2] || base.lv[1];
      /* v65: timeWarpTo(어린용) · timeWarp op(시간 돌리기) 문구의 변신 폼 스탯(「천년용」(12/15)→(14/18))도 Lv.4 외삽 대상에 포함 */
      const extraRefs = base.timeWarpTo ? [base.timeWarpTo] : [];
      if (!extraRefs.length) {
        ['eff', 'entry', 'death'].forEach(function (f) {
          (Array.isArray(lv3[f]) ? lv3[f] : []).forEach(function (o) {
            if (o && o.op === 'timeWarp') (MD.CARDS || []).forEach(function (cc) { if (cc && cc.timeWarpTo && extraRefs.indexOf(cc.timeWarpTo) < 0) extraRefs.push(cc.timeWarpTo); });
          });
        });
      }
      const lv4 = MD.variantExtrapolateLevel(lv2, lv3, { withCost: true, gatherTargets: true, pairs: [], extraRefs: extraRefs }) || {};
      lv4.lv4 = true; lv4.variantShift = 1;
      lvArr = [
        Object.assign({}, base.lv[1], { variantShift: 1 }),
        Object.assign({}, base.lv[2], { variantShift: 1 }),
        lv4
      ];
    } else if (kind === 'minus') {
      lvArr = [
        Object.assign({}, base.lv[0], { variantShift: -1, blocked: 'variant_low' }),
        Object.assign({}, base.lv[0], { variantShift: -1 }),
        Object.assign({}, base.lv[1], { variantShift: -1 })
      ];
    } else {
      lvArr = base.lv.map(function (L) { return Object.assign({}, L); });
    }
    const def = Object.assign({}, base, {
      id: vid, baseId: baseId, variant: tag, variantKind: kind, isVariant: true,
      attr: kind === 'attr' ? tag : base.attr,
      lv: lvArr, lvBase: base.lv, baseLv: base.lv
    });
    VARIANT_DEF_CACHE[vid] = def;
    return def;
  };
  /* 덱 변종 페널티 — 변종 1장당 시작 HP -1 · 레벨업 회복률 -2%p (최소 +10%) */
  MD.variantPenaltyOf = function (cards) {
    const list = Array.isArray(cards) ? cards : [];
    const P0 = MD.VARIANT_PENALTY;
    let count = 0;
    list.forEach(function (id) { if (MD.splitVariantId(id).tag) count++; });
    const pct = Math.max(P0.levelupMinPct, P0.baseLevelupPct - count * P0.levelupPctPerCard);
    return {
      count: count,
      startHpPenalty: count * P0.hpPerCard,
      startHp: Math.max(1, P0.baseStartHp - count * P0.hpPerCard),
      levelupPctPenalty: count * P0.levelupPctPerCard,
      levelupPct: pct
    };
  };
  /* MD.CARD Proxy — '기본ID#태그' 조회를 변종 정의로 해석 (기본 카드 460장은 그대로) */
  try {
    const CARD_RAW = MD.CARD;
    MD.CARD = new Proxy(CARD_RAW, {
      get: function (t, k) {
        if (typeof k === 'string' && k.indexOf(MD.VARIANT_SEP) > 0 && !(k in t)) {
          const sp = MD.splitVariantId(k);
          if (sp.tag) return MD.variantDef(sp.baseId, sp.tag) || undefined;
        }
        return t[k];
      },
      has: function (t, k) {
        return (k in t) || (typeof k === 'string' && !!MD.splitVariantId(k).tag);
      }
    });
  } catch (e) { /* Proxy 미지원 환경 — 기본 카드는 정상, 변종 카드 조회만 불가 */ }
})(window.MD);
