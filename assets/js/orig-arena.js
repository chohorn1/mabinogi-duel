/* ============================================================
   마비노기 듀얼: 에린 아레나 — v49 원작 아레나 (orig-arena.js · MD.Orig.Arena)
   ------------------------------------------------------------
   Phase 4 — 원작 「마비노기 듀얼」(2015) 아레나 리뉴얼:
     1) 원작 아레나 허브 (양피지 · 남색 · 금박 원작 UI 통일)
        🏆 뉴비 아레나  (Lv.5 미만 초보자 전용 · 연승 패널티 없음 · 하루 10회 · 최대 10연승)
        ⚔️ 루키 아레나  (전 유저 · 슬롯 2개 · 연승 체력 패널티 · 하루 10회 · 최대 10연승 · 등급 컷/정산)
        👑 베테랑 아레나 (입장 1,000G(또는 GM) · 슬롯 2개 · 연승마다 시작 HP −1 · 최대 15연승 · 하루 15회)
        🎲 드래프트 아레나 (매 전투 무작위 12장 덱 연전 · 연승 체력 패널티 · 횟수 무제한 ⚡5)
        🥊 PvP 아레나   (비동기 덱 대결(그림자 덱) · 연승 패널티 없음 · 요일 효과 제외 · 슬롯 3개)
        🐱 혼자서 듀얼 특훈 (고양이 상인 랜덤 덱 / 거울유령 내 덱 미러전 · 무료 ⚡0)
        📚 클래식 아레나 (기존 7승 3패 3택 드래프트 — 그대로 보존)
     2) 원작 연승 패널티 · AI 버프 · 정산 보상 실전 적용
        · 연승할수록 내 시작 체력 −1 (setup.myHp · 최소 11 바닥 · 15연승 도전 = HP 11)
        · AI 상대 강화 (난이도 상승 · 상대 시작 HP 상승 · 초기 자원 추가)
        · 「여기서 정산」 → 현재 연승 포인트 · 골드 · 보석 · 등급(브론즈~챔피언) 확정 수령
        · 일일 도전 횟수 · 연승 기록 · 등급 저장 (md_orig_arena_state · KST 날짜로 일일 초기화)
        · 스태미나 연동 (GM ∞ 무제한 · 혼자서 특훈 무료)
        · 요일 효과는 AI 아레나에만(MD.Orig.metaDayEffect · 선택 토글) · PvP 아레나는 원작처럼 제외
   ------------------------------------------------------------
   · data.js · engine.js · battle.js · core.js 는 수정하지 않는다(읽기 전용).
   · 신규 DOM/CSS 는 모두 .orig- / #orig- 접두사. 저장 키: md_orig_arena_state.
   · v47 엔진 훅(setup · dayEffect) 과 v48 스태미나(MD.Orig.Stamina)를 그대로 사용한다.
   ============================================================ */
(function (MD) {
  'use strict';
  const O = MD.Orig = MD.Orig || {};
  O.VERSION = 'v69';

  const Core = () => MD.Core;
  const UI = () => MD.UI;
  const E = () => MD.Engine;
  const Store = () => MD.Store;
  const esc = (s) => (MD.UI && MD.UI.esc) ? MD.UI.esc(s) : String(s == null ? '' : s);
  const fmt = (n) => (Number(n) || 0).toLocaleString('ko-KR');
  function clickSfx() { try { const a = MD.Audio; if (a) { if (a.unlock) a.unlock(); if (a.click) a.click(); } } catch (e) { } }
  function toast(msg, ms) { try { if (MD.UI && MD.UI.toast) MD.UI.toast(msg, ms); } catch (e) { } }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function Packs() { return MD.Packs; }

  /* ============================================================
     0. 상수 · 모드 정의 (원작 아레나 5종 + 특훈 2종 + 클래식)
     ============================================================ */
  const STATE_KEY = 'md_orig_arena_state';
  const START_HP = 25;
  const PENALTY_FLOOR = 11;
  const GRADE_ORDER = ['bronze', 'silver', 'gold', 'plat', 'champ'];
  const GRADE_NAMES = { bronze: '브론즈', silver: '실버', gold: '골드', plat: '플래티넘', champ: '챔피언' };

  /* 원작 등급 컷 · 정산 보상 (나무위키 아레나 표 기반 · 서버리스 정산용) */
  const MODES = {
    newbie: {
      id: 'newbie', name: '뉴비 아레나', icon: '🏆', tag: '초보자 전용',
      short: 'Lv.5 미만 · 연승 체력 패널티 없음 · 하루 10회 · 최대 10연승',
      desc: 'Lv.5 미만 초보자 전용 · 연승 체력 패널티 없음 · 하루 10회 · 최대 10연승 · 1속성 슬롯',
      levelMax: 5, slots: 1, dailyLimit: 10, maxStreak: 10, penalty: false, stamina: 0, ai: 'beginner',
      grades: [
        { id: 'bronze', min: 0, gems: 2, gold: 300 },
        { id: 'silver', min: 100, gems: 3, gold: 500 },
        { id: 'gold', min: 400, gems: 5, gold: 800 },
        { id: 'plat', min: 600, gems: 7, gold: 1200 }
      ]
    },
    rookie: {
      id: 'rookie', name: '루키 아레나', icon: '⚔️', tag: '전 유저',
      short: '전 유저 · 슬롯 2개 · 연승마다 시작 HP −1 · 하루 10회 · 최대 10연승',
      desc: '전 유저 · 덱 슬롯 2개 · 연승할수록 내 시작 체력 −1 · 하루 10회 · 최대 10연승 · 등급 컷/정산 보상',
      slots: 2, dailyLimit: 10, maxStreak: 10, penalty: true, stamina: 5, ai: 'intermediate',
      grades: [
        { id: 'bronze', min: 0, gems: 5, gold: 500 },
        { id: 'silver', min: 1500, gems: 10, gold: 1000 },
        { id: 'gold', min: 2600, gems: 20, gold: 2000 },
        { id: 'plat', min: 3600, gems: 40, gold: 3500 },
        { id: 'champ', min: 5000, gems: 60, gold: 5000 }
      ]
    },
    veteran: {
      id: 'veteran', name: '베테랑 아레나', icon: '👑', tag: '입장권/골드 조건',
      short: '입장 1,000G · 슬롯 2개 · 연승마다 시작 HP −1 · 최대 15연승 · 하루 15회',
      desc: '입장 1,000G(또는 GM 무료) · 슬롯 2개 · 연승할수록 내 시작 HP −1 (15연승 도전 시작 HP 11) · 하루 15회 · 최대 15연승',
      entryGold: 1000, slots: 2, dailyLimit: 15, maxStreak: 15, penalty: true, stamina: 5, ai: 'intermediate',
      grades: [
        { id: 'bronze', min: 0, gems: 10, gold: 800 },
        { id: 'silver', min: 3000, gems: 20, gold: 1500 },
        { id: 'gold', min: 5000, gems: 40, gold: 3000 },
        { id: 'plat', min: 8000, gems: 80, gold: 5000 },
        { id: 'champ', min: 11000, gems: 120, gold: 8000 }
      ]
    },
    draft: {
      id: 'draft', name: '드래프트 아레나', icon: '🎲', tag: '무작위 덱 연전',
      short: '매 전투 무작위 12장 덱 · 연승마다 시작 HP −1 · 횟수 무제한(⚡5)',
      desc: '매 전투 무작위 12장 덱(최대 3속성)으로 연전 · 연승할수록 내 시작 HP −1 · 횟수 제한 없음(전투마다 ⚡5)',
      slots: 1, dailyLimit: null, maxStreak: null, penalty: true, stamina: 5, ai: 'intermediate', randomDeck: true,
      grades: [
        { id: 'bronze', min: 0, gems: 5, gold: 400 },
        { id: 'silver', min: 600, gems: 15, gold: 900 },
        { id: 'gold', min: 1500, gems: 25, gold: 1800 },
        { id: 'plat', min: 2500, gems: 35, gold: 3000 },
        { id: 'champ', min: 3500, gems: 50, gold: 4500 }
      ]
    },
    pvp: {
      id: 'pvp', name: 'PvP 아레나', icon: '🥊', tag: '비동기 덱 대결',
      short: '비동기 덱 대결 · 연승 패널티 없음 · 요일 효과 제외 · 슬롯 3개',
      desc: '다른 도전자의 덱(그림자 덱)과 비동기 대결 · 연승 체력 패널티 없음 · 원작처럼 요일 효과 제외 · 덱 슬롯 3개 · 횟수 무제한(⚡3)',
      slots: 3, dailyLimit: null, maxStreak: null, penalty: false, stamina: 3, ai: 'master', ghost: true, noDayEffect: true,
      grades: [
        { id: 'bronze', min: 0, gems: 8, gold: 500 },
        { id: 'silver', min: 300, gems: 15, gold: 1000 },
        { id: 'gold', min: 600, gems: 30, gold: 2000 },
        { id: 'plat', min: 1800, gems: 60, gold: 3500 },
        { id: 'champ', min: 3000, gems: 150, gold: 6000 }
      ]
    }
  };
  const MODE_ORDER = ['newbie', 'rookie', 'veteran', 'draft', 'pvp'];

  /* 🐱 혼자서 듀얼 특훈 2종 — 무료 (스태미나 0) · 기록/점수 없음 */
  const TRAINING = {
    cat: { id: 'cat', name: '고양이 상인', icon: '🐱', sub: '랜덤 덱', desc: '랜덤 12장 덱을 들고 나오는 고양이 상인과의 연습 대전 · 무료(스태미나 0)', stamina: 0, ai: 'intermediate' },
    ghost: { id: 'ghost', name: '거울유령', icon: '🪞', sub: '내 덱 미러전', desc: '내 활성 덱을 AI가 그대로 사용하는 미러 매치 · 무료(스태미나 0)', stamina: 0, ai: 'master' }
  };

  function kstDate(now) {
    const ms = (now == null) ? Date.now() : now;
    return new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);
  }

  /* ============================================================
     1. 저장 (md_orig_arena_state) · 일일 초기화 · 등급/버프 계산
     ============================================================ */
  function blankMode() {
    return { used: 0, bestStreak: 0, bestScore: 0, grade: 'bronze', wins: 0, losses: 0, settled: 0, run: null };
  }
  function blankState() {
    const S = { v: 1, dayKey: kstDate(), modes: {} };
    MODE_ORDER.forEach(function (id) { S.modes[id] = blankMode(); });
    return S;
  }
  function readState() {
    let raw = null;
    try { raw = Store().get(STATE_KEY, null); } catch (e) { raw = null; }
    if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch (e) { raw = null; } }
    const today = kstDate();
    const S = blankState();
    if (raw && typeof raw === 'object') {
      MODE_ORDER.forEach(function (id) {
        const r = (raw.modes && raw.modes[id]) || null;
        if (!r || typeof r !== 'object') return;
        const m = S.modes[id];
        ['bestStreak', 'bestScore', 'wins', 'losses', 'settled'].forEach(function (k) { m[k] = Math.max(0, Math.floor(Number(r[k]) || 0)); });
        if (GRADE_ORDER.indexOf(r.grade) >= 0) m.grade = r.grade;
        if (raw.dayKey === today) m.used = Math.max(0, Math.floor(Number(r.used) || 0));
        if (r.run && typeof r.run === 'object' && Array.isArray(r.run.deckCards)) {
          const cards = r.run.deckCards.filter(function (id) { return !!MD.CARD[id]; });
          if (cards.length === 12) {
            m.run = {
              slot: Math.max(0, Math.floor(Number(r.run.slot) || 0)),
              deckCards: cards,
              streak: Math.max(0, Math.floor(Number(r.run.streak) || 0)),
              wins: Math.max(0, Math.floor(Number(r.run.wins) || 0)),
              losses: Math.max(0, Math.floor(Number(r.run.losses) || 0)),
              score: Math.max(0, Math.floor(Number(r.run.score) || 0)),
              battles: Math.max(0, Math.floor(Number(r.run.battles) || 0))
            };
          }
        }
      });
      if (raw.dayKey === today) S.dayKey = today;
    }
    return S;
  }
  function saveState(S) { try { Store().set(STATE_KEY, S); } catch (e) { } return S; }

  function gradeList(modeId) {
    const m = MODES[modeId]; if (!m) return [];
    return m.grades.map(function (g) { return { id: g.id, name: GRADE_NAMES[g.id] || g.id, min: g.min, gems: g.gems, gold: g.gold }; });
  }
  function gradeFor(modeId, score) {
    const m = MODES[modeId]; if (!m) return null;
    score = Math.max(0, Number(score) || 0);
    let cur = m.grades[0];
    m.grades.forEach(function (g) { if (score >= g.min) cur = g; });
    return { id: cur.id, name: GRADE_NAMES[cur.id] || cur.id, min: cur.min, gems: cur.gems, gold: cur.gold };
  }
  /* 연승 체력 패널티 — 연승 1회마다 내 시작 HP −1 · 최소 11 바닥 */
  function startHpFor(modeId, streak) {
    const m = MODES[modeId]; if (!m) return START_HP;
    if (!m.penalty) return START_HP;
    const s = Math.max(0, Math.floor(Number(streak) || 0));
    return Math.max(PENALTY_FLOOR, START_HP - s);
  }
  /* AI 버프 — 연승이 오르면 AI 난이도 · 상대 시작 HP · 추가 자원 상승 */
  function aiBuffFor(modeId, streak) {
    const m = MODES[modeId]; if (!m) return { myHp: START_HP, enemyHp: START_HP, resBonus: 0, ai: 'intermediate', streak: 0 };
    const s = Math.max(0, Math.floor(Number(streak) || 0));
    let ai = m.ai;
    if (m.penalty) { if (s >= 8) ai = 'master'; else if (s >= 3) ai = 'intermediate'; }
    const enemyHp = m.penalty ? (START_HP + Math.min(12, Math.floor(s / 2) * 2)) : START_HP;
    const resBonus = m.penalty ? Math.min(3, Math.floor(s / 3)) : 0;
    return { myHp: startHpFor(modeId, s), enemyHp: enemyHp, resBonus: resBonus, ai: ai, streak: s };
  }
  /* v47 setup 훅 — 내 시작 HP · 상대 시작 HP · 상대 초기 자원 추가 */
  function buildSetup(modeId, streak, aiDeckCards) {
    const b = aiBuffFor(modeId, streak);
    const setup = {};
    if (b.myHp !== START_HP) setup.myHp = b.myHp;
    if (b.enemyHp > START_HP) { setup.enemyHp = b.enemyHp; setup.enemyMaxHp = b.enemyHp; }
    if (b.resBonus > 0) {
      const attrs = [];
      (aiDeckCards || []).forEach(function (id) { const c = MD.CARD[id]; if (c && attrs.indexOf(c.attr) < 0) attrs.push(c.attr); });
      const er = {};
      /* 후공(p1) 기본 시작 자원: 1속성 4 · 2속성 3+2 · 3속성 2+2+1 + 연승 추가 자원 */
      if (attrs.length === 1) er[attrs[0]] = 4 + b.resBonus;
      else if (attrs.length === 2) { er[attrs[0]] = 3 + b.resBonus; er[attrs[1]] = 2 + b.resBonus; }
      else { attrs.slice(0, 3).forEach(function (a, i) { er[a] = (i < 2 ? 2 : 1) + b.resBonus; }); }
      setup.enemyRes = er;
    }
    return setup;
  }
  function aiLabel(ai) { return ai === 'master' ? '마스터' : (ai === 'beginner' ? '초급' : '중급'); }

  function randomDeck() {
    try {
      if (O.rollRentalDeck) {
        for (let tries = 0; tries < 4; tries++) {
          const r = O.rollRentalDeck();
          if (r && r.cards && r.cards.length === 12) {
            let errs = [];
            try { errs = Core().validateDeck(r.cards); } catch (e) { errs = ['err']; }
            if (!errs.length) return r.cards.slice();
          }
        }
      }
    } catch (e) { }
    const pre = (MD.PRESETS && MD.PRESETS[rnd(MD.PRESETS.length)]) || null;
    if (pre && pre.cards && pre.cards.length === 12) return pre.cards.slice();
    return MD.AI_DECKS.beginner[0].cards.slice();
  }
  function aiDeckFor(aiLevel) {
    const pool = (MD.AI_DECKS && (MD.AI_DECKS[aiLevel] || MD.AI_DECKS.intermediate)) || [];
    const pick = pool.length ? pool[rnd(pool.length)] : { name: '아레나 AI', cards: MD.AI_DECKS.beginner[0].cards };
    return { name: pick.name, cards: pick.cards.slice() };
  }

  /* ============================================================
     2. 전투 진입 — 아레나 · 혼자서 특훈
     ============================================================ */
  function startBattle(modeId, opts) {
    opts = opts || {};
    const m = MODES[modeId]; if (!m) return false;
    const C = Core(), E2 = E();
    if (!C || !E2) return false;
    const S = readState();
    const sm = S.modes[modeId];
    const isGM = !!(C.isOwner && C.isOwner());
    /* 레벨 조건 (뉴비 아레나 Lv.5 미만 · GM 예외) */
    if (m.levelMax && C.level() >= m.levelMax && !isGM) {
      toast('뉴비 아레나는 Lv.' + m.levelMax + ' 미만만 입장할 수 있습니다'); return false;
    }
    /* 일일 도전 횟수 */
    if (m.dailyLimit != null && sm.used >= m.dailyLimit) {
      toast(m.name + ' 오늘 도전 횟수를 모두 사용했습니다 (' + sm.used + '/' + m.dailyLimit + ')'); return false;
    }
    /* 도전(런) 시작 — 슬롯 덱 등록 · 베테랑 입장 골드 */
    let run = sm.run;
    if (!run) {
      let deckCards;
      if (m.randomDeck) deckCards = randomDeck();
      else {
        let ad = null; try { ad = C.activeDeck(); } catch (e) { ad = null; }
        deckCards = ((opts.deckCards && opts.deckCards.length === 12) ? opts.deckCards : ((ad && ad.cards) || [])).slice();
        if (deckCards.length !== 12) { const pre = MD.PRESETS && MD.PRESETS[0]; if (pre) deckCards = pre.cards.slice(); }
      }
      let errs = [];
      try { errs = C.validateDeck(deckCards); } catch (e) { errs = ['덱 오류']; }
      if (errs.length) { toast(errs[0]); return false; }
      if (m.entryGold && !isGM) {
        if ((Number(C.wallet.gold) || 0) < m.entryGold) { toast(m.name + ' 입장에는 ' + fmt(m.entryGold) + 'G가 필요합니다'); return false; }
        C.addGold(-m.entryGold);
        toast('👑 ' + m.name + ' 입장료 ' + fmt(m.entryGold) + 'G를 사용했습니다');
      }
      run = { slot: (opts.slot != null ? Number(opts.slot) || 0 : 0), deckCards: deckCards.slice(), streak: 0, wins: 0, losses: 0, score: 0, battles: 0 };
      sm.run = run;
    }
    /* 드래프트 아레나 — 매 전투 무작위 덱 재배정 */
    if (m.randomDeck) run.deckCards = randomDeck();
    /* 스태미나 연동 (GM ∞ · 0이면 무료) */
    const cost = m.stamina || 0;
    if (cost > 0) {
      const sp = (O.Stamina && O.Stamina.spend) ? O.Stamina.spend(cost) : { ok: true };
      if (!sp.ok) {
        toast('스태미나가 부족합니다 (필요 ⚡' + cost + ' — 현재 ' + sp.cur + ')');
        try { if (O.Quest && O.Quest.openStaminaModal) O.Quest.openStaminaModal(); } catch (e) { }
        return false;
      }
    }
    /* 도전 횟수 소모 */
    sm.used = (Number(sm.used) || 0) + 1;
    run.battles = (Number(run.battles) || 0) + 1;

    const aiB = aiBuffFor(modeId, run.streak);
    let aiDeck;
    if (m.ghost) { aiDeck = aiDeckFor('master'); aiDeck.name = '그림자 · ' + aiDeck.name; }
    else aiDeck = aiDeckFor(aiB.ai);

    const setup = buildSetup(modeId, run.streak, aiDeck.cards);
    const de = (m.noDayEffect || modeId === 'pvp') ? null : (O.metaDayEffect ? O.metaDayEffect('arena') : null);
    const meta = {
      origArena: true, arenaMode: modeId, arenaName: m.name, streak: run.streak, startHp: aiB.myHp, enemyHp: aiB.enemyHp,
      aiLevel: aiB.ai, difficulty: aiB.ai, setup: setup, dayEffect: de, deckCards: run.deckCards.slice(), deckRef: null
    };
    let stateObj;
    try {
      stateObj = E2.newGame({
        seed: rnd(1e9) + 1, mode: 'arena', meta: meta,
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: run.deckCards.slice(), deckName: '아레나 덱', heroClass: C.heroClassId() },
        p1: { uid: 'arena_' + modeId, name: aiDeck.name, heroImg: 'assets/bg/portraits/boss' + (1 + rnd(6)) + '.webp', heroName: m.name, deck: aiDeck.cards, deckName: aiDeck.name, isAI: true, ai: aiB.ai }
      });
    } catch (e) { console.error('orig arena newGame', e); toast('전투를 시작할 수 없습니다'); return false; }
    saveState(S);
    MD.Battle.start({
      state: stateObj, myIdx: 0, mode: 'arena', meta: meta,
      onFinish: function (win, s) { finishBattle(modeId, win, s); },
      onForfeit: function () { }
    });
    return true;
  }

  function finishBattle(modeId, win, s) {
    try {
      const m = MODES[modeId]; if (!m) return;
      const S = readState(); const sm = S.modes[modeId]; const run = sm.run;
      if (!run) { UI().show('arena'); return; }
      const C = Core();
      run.battles = (Number(run.battles) || 0) + 1;
      const rewards = [];
      if (win) {
        run.streak += 1; run.wins += 1; sm.wins = (Number(sm.wins) || 0) + 1;
        const gain = 80 + 30 * run.streak;          /* 승리 기본 80 + 연승 30×n */
        run.score += gain;
        if (run.streak > sm.bestStreak) sm.bestStreak = run.streak;
        const wg = 60 + 20 * run.streak;
        C.addGold(wg); C.addExp(20);
        rewards.push({ txt: '💰 +' + fmt(wg) + ' G' });
        rewards.push({ txt: '⭐ EXP +20' });
        rewards.push({ txt: '🏆 연승 ' + run.streak + ' · 아레나 포인트 +' + gain + ' (누적 ' + fmt(run.score) + ')' });

        if (m.maxStreak && run.streak >= m.maxStreak) {
          saveState(S);
          settle(modeId, { auto: true, maxed: true });
          return;
        }
        saveState(S);
        const nextHp = startHpFor(modeId, run.streak);
        const canMore = (m.dailyLimit == null || sm.used < m.dailyLimit);
        const btns = [];
        if (canMore) btns.push({ label: '⚔ 다음 상대 (HP ' + nextHp + ')', cls: 'lg', onClick: function () { startBattle(modeId); } });
        btns.push({ label: '🏳 여기서 정산 — ' + fmt(run.score) + '점 확정', cls: canMore ? '' : 'lg', onClick: function () { settle(modeId); } });
        btns.push({ label: '아레나 허브', cls: 'ghost', onClick: function () { arenaView = 'hub'; UI().show('arena'); } });
        Packs().showResult({
          win: true, title: 'VICTORY',
          sub: m.name + ' ' + run.streak + '연승! (최고 ' + sm.bestStreak + '연승) · 다음 도전 시작 HP ' + nextHp +
            (m.penalty && nextHp < START_HP ? ' (−' + (START_HP - nextHp) + ')' : '') + (canMore ? '' : ' · 오늘 도전 횟수 완료!'),
          rewards: rewards, buttons: btns
        });
      } else {
        run.losses += 1;
        if (run.streak > sm.bestStreak) sm.bestStreak = run.streak;
        sm.losses = (Number(sm.losses) || 0) + 1;
        C.addGold(30); try { C.addExp(8); } catch (e) { }
        rewards.push({ txt: '💰 +30 G (참여 보상)' });
        rewards.push({ txt: '🏆 연승 ' + run.streak + ' → 0 · 최고 ' + sm.bestStreak + '연승' });
        sm.run = null;                                 /* 패배 → 연승 리셋 · 덱 레벨 1 */
        saveState(S);
        Packs().showResult({
          win: false, title: 'DEFEAT',
          sub: m.name + ' — 연승 도전이 종료되었습니다 (연승 리셋 · 덱 레벨 1)',
          rewards: rewards,
          buttons: [
            { label: '다시 도전', cls: 'lg', onClick: function () { arenaView = modeId; UI().show('arena'); } },
            { label: '아레나 허브', cls: 'ghost', onClick: function () { arenaView = 'hub'; UI().show('arena'); } }
          ]
        });
      }
    } catch (e) {
      console.error('orig arena finishBattle error', e);
      try { Packs().showResult({ win: !!win, title: win ? 'VICTORY' : 'DEFEAT', sub: '아레나 결과 처리 오류', rewards: [], buttons: [{ label: '아레나 허브', cls: 'lg', onClick: function () { arenaView = 'hub'; UI().show('arena'); } }] }); } catch (e2) { }
    }
  }

  /* 「여기서 정산」 — 현재 연승 포인트 · 골드 · 보석 · 등급 확정 수령 */
  function settle(modeId, opts) {
    opts = opts || {};
    const m = MODES[modeId]; if (!m) return null;
    const S = readState(); const sm = S.modes[modeId]; const run = sm.run;
    if (!run) { toast('정산할 연승 기록이 없습니다'); return null; }
    const C = Core();
    const grade = gradeFor(modeId, run.score);
    const streakGold = (run.streak || 0) * 50;
    const gold = grade.gold + streakGold;
    const gems = grade.gems;
    C.addGold(gold); C.addGems(gems);
    const prevBest = sm.bestScore;
    if (run.score > sm.bestScore) sm.bestScore = run.score;
    if (run.streak > sm.bestStreak) sm.bestStreak = run.streak;
    if (GRADE_ORDER.indexOf(grade.id) > GRADE_ORDER.indexOf(sm.grade)) sm.grade = grade.id;
    sm.settled = (Number(sm.settled) || 0) + 1;
    const summary = { mode: modeId, streak: run.streak, score: run.score, grade: grade.id, gradeName: grade.name, gold: gold, gems: gems, streakGold: streakGold, baseGold: grade.gold };
    sm.run = null;
    saveState(S);
    const rewards = [
      { txt: '🏆 ' + fmt(summary.score) + ' 아레나 포인트 확정' + (summary.score > prevBest ? ' (최고 기록 갱신!)' : '') },
      { txt: '👑 등급 ' + grade.name + ' (' + fmt(grade.min) + '점 컷)' },
      { txt: '💰 +' + fmt(gold) + ' G' + (streakGold ? ' (등급 ' + fmt(grade.gold) + ' + 연승 보너스 ' + fmt(streakGold) + ')' : '') },
      { txt: '💎 +' + gems }
    ];
    Packs().showResult({
      win: true, title: 'ARENA SETTLE',
      sub: m.name + ' 정산 — ' + summary.streak + '연승 · ' + fmt(summary.score) + '점 · 등급 ' + grade.name + (opts.maxed ? ' · 🎉 최대 연승 달성!' : ''),
      rewards: rewards,
      buttons: [
        { label: '한 번 더 도전', cls: 'lg', onClick: function () { arenaView = modeId; UI().show('arena'); } },
        { label: '아레나 허브', cls: 'ghost', onClick: function () { arenaView = 'hub'; UI().show('arena'); } }
      ]
    });
    return summary;
  }

  /* 혼자서 듀얼 특훈 — 무료(스태미나 0) · 고양이 상인 랜덤 덱 / 거울유령 내 덱 미러전 */
  function startTraining(kind) {
    const tr = TRAINING[kind]; if (!tr) return false;
    const C = Core(), E2 = E();
    if (!C || !E2) return false;
    let myDeck = [];
    try { const ad = C.activeDeck(); myDeck = (ad && ad.cards) ? ad.cards.slice() : []; } catch (e) { myDeck = []; }
    if (myDeck.length !== 12) { const pre = MD.PRESETS && MD.PRESETS[0]; if (pre) myDeck = pre.cards.slice(); }
    let errs = []; try { errs = C.validateDeck(myDeck); } catch (e) { errs = ['덱 오류']; }
    if (errs.length) { toast(errs[0]); return false; }
    let aiDeck, aiName, aiDeckName;
    if (kind === 'ghost') {
      aiDeck = myDeck.slice(); aiName = '거울유령'; aiDeckName = '미러 덱';
    } else {
      const d = randomDeck(); aiDeck = d.slice(); aiName = '고양이 상인'; aiDeckName = '랜덤 덱';
    }
    const meta = {
      origArena: true, training: kind, arenaMode: 'training', arenaName: '혼자서 듀얼 특훈 — ' + tr.name,
      streak: 0, startHp: START_HP, enemyHp: START_HP, aiLevel: tr.ai, difficulty: tr.ai, setup: {},
      dayEffect: (O.metaDayEffect ? O.metaDayEffect('arena') : null), deckCards: myDeck.slice(), deckRef: null
    };
    let stateObj;
    try {
      stateObj = E2.newGame({
        seed: rnd(1e9) + 1, mode: 'arena', meta: meta,
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: myDeck.slice(), deckName: '내 덱', heroClass: C.heroClassId() },
        p1: { uid: 'train_' + kind, name: aiName, heroImg: 'assets/bg/portraits/boss' + (1 + rnd(6)) + '.webp', heroName: tr.name, deck: aiDeck, deckName: aiDeckName, isAI: true, ai: tr.ai }
      });
    } catch (e) { console.error('orig arena training newGame', e); toast('전투를 시작할 수 없습니다'); return false; }
    MD.Battle.start({
      state: stateObj, myIdx: 0, mode: 'arena', meta: meta,
      onFinish: function (win, s) { finishTraining(kind, win, s); },
      onForfeit: function () { }
    });
    return true;
  }

  function finishTraining(kind, win, s) {
    const tr = TRAINING[kind] || { name: '특훈' };
    try { if (win) { Core().addExp(10); } } catch (e) { }
    Packs().showResult({
      win: !!win, title: win ? 'VICTORY' : 'DEFEAT',
      sub: '혼자서 듀얼 특훈 — ' + tr.name + (win ? ' 격파! 연습 승리 (무료 · 보상 없음' + (win ? ' · ⭐ EXP +10' : '') + ')' : '에게 패배 — 연습이니 부담 없이 다시 도전!'),
      rewards: [{ txt: '🐱 무료 특훈 — 스태미나 0 · 아레나 기록/점수 없음' }, { txt: win ? '⭐ EXP +10' : '💬 다시 한 번 도전해 보세요' }],
      buttons: [
        { label: '다시 특훈', cls: 'lg', onClick: function () { startTraining(kind); } },
        { label: '아레나 허브', cls: 'ghost', onClick: function () { arenaView = 'hub'; UI().show('arena'); } }
      ]
    });
  }

  /* ============================================================
     3. 원작 아레나 UI — 허브 · 모드 · 클래식 보존
     ============================================================ */
  let arenaView = 'hub';

  function hubStaminaHTML() {
    const st = (O.Stamina && O.Stamina.info) ? O.Stamina.info() : { cur: 0, max: 0, unlimited: true, nextInMs: 0 };
    return '<button type="button" class="orig-q-stamina" data-arena-stamina="1" data-stamina="' + (st.unlimited ? 'inf' : (st.cur + '/' + st.max)) + '" data-gm="' + (st.unlimited ? '1' : '0') + '" data-next-ms="' + (st.nextInMs || 0) + '" aria-label="스태미나 — 탭하면 보석 충전">' +
      '<span class="oqs-txt">' + (st.unlimited ? '⚡ ∞' : ('⚡ ' + st.cur + '/' + st.max)) + '</span>' +
      '<span class="oqs-sub">' + (st.unlimited ? 'GM 무제한' : (st.cur >= st.max ? '가득 참' : ('+1 · ' + O.Stamina.fmtMs(st.nextInMs)))) + '</span></button>';
  }

  function dayEffectMeta() {
    const idx = MD.dayEffectToday ? MD.dayEffectToday() : new Date().getDay();
    const d = MD.dayEffectFor ? MD.dayEffectFor(idx) : ((MD.DAY_EFFECTS || [])[idx] || null);
    return { index: idx, info: d };
  }

  function dayEffectHTML() {
    const t = dayEffectMeta(); const d = t.info;
    if (!d) return '';
    const on = O.dayEffectEnabled ? O.dayEffectEnabled() : false;
    return '<div class="orig-arena-dayeffect" id="orig-arena-dayeffect" data-day="' + t.index + '" data-on="' + (on ? '1' : '0') + '" data-name="' + esc(d.short) + '">' +
      '<span class="orig-daily-de-ico">' + d.icon + '</span>' +
      '<span class="orig-daily-de-txt"><b>오늘의 요일 효과 — ' + d.dow + '요일 · ' + esc(d.short) + '</b><span>' + esc(d.desc) + '</span><span class="oade-note">AI 아레나 자동 적용 · PvP 아레나는 제외</span></span>' +
      '<button type="button" class="orig-arena-de-toggle' + (on ? ' on' : '') + '" id="orig-arena-de-toggle" aria-pressed="' + (on ? 'true' : 'false') + '">' + (on ? '자동 ON' : 'OFF') + '</button>' +
      '</div>';
  }

  function modeRecordText(modeId, sm) {
    const gname = GRADE_NAMES[sm.grade] || '브론즈';
    return '최고 ' + sm.bestStreak + '연승 · 최고 ' + fmt(sm.bestScore) + '점 · ' + gname;
  }

  function modeCardHTML(m, sm) {
    const C = Core();
    const isGM = !!(C.isOwner && C.isOwner());
    const locked = !!(m.levelMax && C.level() >= m.levelMax && !isGM);
    const usedTxt = m.dailyLimit != null ? ('오늘 ' + sm.used + '/' + m.dailyLimit) : ('횟수 무제한' + (m.stamina ? (' · ⚡' + m.stamina) : ''));
    const maxTxt = m.maxStreak ? ('최대 ' + m.maxStreak + '연승') : '최대 연승 무제한';
    const penTxt = m.penalty ? '연승 체력 −1' : '체력 패널티 없음';
    const run = sm.run;
    return '<button type="button" class="orig-arena-card' + (locked ? ' locked' : '') + (run ? ' running' : '') + '" id="orig-arena-card-' + m.id + '" data-arena-mode="' + m.id + '" data-locked="' + (locked ? '1' : '0') + '" data-status="' + (locked ? 'locked' : (run ? 'running' : 'open')) + '">' +
      '<span class="oac-top"><span class="oac-ico">' + m.icon + '</span><span class="oac-name">' + esc(m.name) + '</span><span class="oac-tag">' + esc(m.tag) + '</span></span>' +
      '<span class="oac-desc">' + esc(m.short) + '</span>' +
      '<span class="oac-chips"><span class="oac-chip">' + esc(usedTxt) + '</span><span class="oac-chip">' + esc(maxTxt) + '</span><span class="oac-chip' + (m.penalty ? ' pen' : ' good') + '">' + esc(penTxt) + '</span></span>' +
      '<span class="oac-record">' + (locked ? ('🔒 Lv.' + m.levelMax + ' 이상 입장 불가 (GM 가능)') : (run ? ('🔥 도전 중 · ' + run.streak + '연승 · ' + fmt(run.score) + '점') : esc(modeRecordText(m.id, sm)))) + '</span>' +
      '</button>';
  }

  function renderHub(el) {
    const S = readState();
    const mini = ['newbie', 'rookie', 'veteran', 'draft'].map(function (id) { return modeCardHTML(MODES[id], S.modes[id]); }).join('');
    const trainBtns = Object.keys(TRAINING).map(function (k) {
      const t = TRAINING[k];
      return '<button type="button" class="oat-btn" id="orig-arena-train-' + k + '" data-train="' + k + '">' +
        '<span class="oat-ico">' + t.icon + '</span><span class="oat-txt"><b>' + esc(t.name) + '</b><small>' + esc(t.sub) + '</small></span></button>';
    }).join('');
    el.innerHTML =
      '<div class="orig-arena" id="orig-arena-hub" data-view="hub">' +
        '<header class="orig-q-head">' +
          '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">ARENA · 아레나</div><h1 class="orig-q-title">원작 아레나</h1></div>' +
          hubStaminaHTML() +
        '</header>' +
        dayEffectHTML() +
        '<div class="orig-arena-grid">' + mini + '</div>' +
        modeCardHTML(MODES.pvp, S.modes.pvp) +
        '<div class="orig-arena-train" id="orig-arena-train">' +
          '<div class="oat-head"><span class="oat-title">🐱 혼자서 듀얼 특훈</span><span class="oat-free">무료 · 연습</span></div>' +
          '<div class="oat-btns">' + trainBtns + '</div>' +
        '</div>' +
        '<details class="orig-q-more" id="orig-arena-more">' +
          '<summary><span class="oqm-tag">보조</span><span class="oqm-txt">클래식 아레나 · 기존 7승 3패 드래프트</span><span class="oqm-sub">3택 12장</span></summary>' +
          '<button type="button" class="orig-arena-classic" id="orig-arena-classic" data-go="classic">' +
            '<span class="orig-q-classic-ico">📚</span>' +
            '<span class="orig-q-classic-txt"><b>클래식 아레나 (기존 7승 3패 드래프트)</b><span>3택 드래프트 12장 → 최대 7승 도전 · 기존 아레나 그대로 보존</span></span>' +
            '<span class="orig-q-classic-go">▶</span>' +
          '</button>' +
        '</details>' +
        '<div class="orig-q-foot">원작 「마비노기 듀얼」(2015) 아레나 — 연승할수록 내 시작 HP −1 · 「여기서 정산」을 누르면 연승 포인트·등급 보상이 확정됩니다. 혼자서 특훈은 무료!</div>' +
      '</div>';
    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-arena-mode],[data-train],[data-go],[data-arena-stamina],#orig-arena-de-toggle') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.arenaStamina) { try { if (O.Quest && O.Quest.openStaminaModal) O.Quest.openStaminaModal(); } catch (err) { } return; }
      if (t.id === 'orig-arena-de-toggle') { if (O.toggleDayEffect) O.toggleDayEffect(); renderArenaTab(); return; }
      if (t.dataset.train) { startTraining(t.dataset.train); return; }
      if (t.dataset.go === 'classic') { arenaView = 'classic'; renderArenaTab(); return; }
      if (t.dataset.arenaMode) { arenaView = t.dataset.arenaMode; renderArenaTab(); return; }
    };
  }

  function renderMode(el, modeId) {
    const m = MODES[modeId]; const S = readState(); const sm = S.modes[modeId]; const run = sm.run;
    const C = Core(); const isGM = !!(C.isOwner && C.isOwner());
    const locked = !!(m.levelMax && C.level() >= m.levelMax && !isGM);
    const streak = run ? run.streak : 0;
    const nextHp = startHpFor(modeId, streak);
    const aiB = aiBuffFor(modeId, streak);
    const usedTxt = m.dailyLimit != null ? (sm.used + ' / ' + m.dailyLimit) : '무제한';
    const canMore = (m.dailyLimit == null || sm.used < m.dailyLimit);
    const exhausted = (m.dailyLimit != null && sm.used >= m.dailyLimit);
    const curGrade = gradeFor(modeId, run ? run.score : sm.bestScore);
    const gradesHtml = gradeList(modeId).map(function (g) {
      const on = g.id === curGrade.id;
      return '<div class="orig-arena-grade' + (on ? ' active' : '') + '" data-grade="' + g.id + '" data-min="' + g.min + '" data-active="' + (on ? '1' : '0') + '">' +
        '<b>' + esc(g.name) + '</b><span>' + fmt(g.min) + '점 이상</span><span>💎' + g.gems + ' · 💰' + fmt(g.gold) + '</span></div>';
    }).join('');

    let runOrSlots = '';
    if (run) {
      runOrSlots =
        '<div class="orig-arena-run" id="orig-arena-run" data-streak="' + run.streak + '" data-score="' + run.score + '" data-next-hp="' + nextHp + '" data-enemy-hp="' + aiB.enemyHp + '" data-ai="' + aiB.ai + '" data-res-bonus="' + aiB.resBonus + '">' +
          '<div class="oar-top"><span class="oar-streak">🔥 ' + run.streak + '연승</span><span class="oar-score">🏆 ' + fmt(run.score) + '점</span><span class="oar-wl">' + run.wins + '승 ' + run.losses + '패</span></div>' +
          (m.randomDeck ? '<div class="oar-deck">🎲 다음 전투는 무작위 드래프트 덱(12장 · 최대 3속성)이 새로 배정됩니다</div>' : '') +
          '<div class="oar-next">다음 상대: <b>' + esc(aiLabel(aiB.ai)) + '</b> AI · 상대 시작 HP <b>' + aiB.enemyHp + '</b>' + (aiB.resBonus ? (' · 상대 추가 자원 +' + aiB.resBonus) : '') + '</div>' +
          '<div class="oar-hp">내 시작 HP <b id="orig-arena-starthp">' + nextHp + '</b><span>' + (m.penalty ? (' (25 − ' + run.streak + (run.streak > 0 && nextHp < START_HP ? ' · 패널티 −' + (START_HP - nextHp) : '') + ' · 최소 ' + PENALTY_FLOOR + ')') : ' (연승 체력 패널티 없음)') + '</span></div>' +
          '<div class="orig-arena-ctrls">' +
            '<button type="button" class="btn lg" id="orig-arena-next"' + (canMore && !locked ? '' : ' disabled') + '>⚔ 다음 상대와 전투 (HP ' + nextHp + ' · ⚡' + (m.stamina || 0) + ')</button>' +
            '<button type="button" class="btn red" id="orig-arena-settle">🏳 여기서 정산 (' + fmt(run.score) + '점 · ' + esc(curGrade.name) + ')</button>' +
          '</div>' +
          (canMore ? '' : '<div class="oar-note">오늘 도전 횟수를 모두 사용했습니다 — 「여기서 정산」으로 연승 보상을 확정하세요.</div>') +
        '</div>';
    } else {
      let deckName = '내 활성 덱'; let deckCards = [];
      try { const ad = C.activeDeck(); if (ad) { deckCards = ad.cards || []; deckName = ad.name || '내 덱'; } } catch (e) { }
      let attrSet = new Set(); try { attrSet = C.deckAttrSet(deckCards); } catch (e) { }
      const attrs = MD.ATTR_ORDER.filter(function (a) { return attrSet.has(a); }).join('·') || '—';
      const slotCount = m.slots || 1;
      const slotBtns = [];
      for (let i = 0; i < slotCount; i++) {
        slotBtns.push('<button type="button" class="orig-arena-slot' + (i === 0 ? ' primary' : '') + '" id="orig-arena-slot-' + i + '" data-arena-start="' + i + '"' + ((locked || exhausted) ? ' disabled' : '') + '>' +
          '<span class="oas-no">슬롯 ' + (i + 1) + '</span>' +
          '<span class="oas-deck">' + esc(i === 0 ? deckName : '빈 슬롯 — 활성 덱 사용') + '</span>' +
          '<span class="oas-meta">' + (m.randomDeck ? '드래프트 랜덤 덱 (매 전투 새로 배정)' : (i === 0 ? (deckCards.length + '장 · ' + attrs) : '도전 시 활성 덱으로 등록')) + '</span>' +
          '<span class="oas-go">⚔ 도전 ▶</span></button>');
      }
      runOrSlots =
        '<div class="orig-arena-slots" id="orig-arena-slots" data-slots="' + slotCount + '">' + slotBtns.join('') + '</div>' +
        '<div class="orig-arena-ctrls">' +
          '<button type="button" class="btn lg" id="orig-arena-start" data-arena-start="0"' + ((locked || exhausted) ? ' disabled' : '') + '>' + (exhausted ? ('⛔ 오늘 도전 횟수 소진 (' + sm.used + '/' + m.dailyLimit + ')') : ('⚔ 도전 시작 (시작 HP ' + nextHp + (m.stamina ? ' · ⚡' + m.stamina : ' · 무료') + ')')) + '</button>' +
        '</div>' +
        (exhausted ? ('<div class="oar-note">오늘 도전 횟수를 모두 사용했습니다 (' + sm.used + '/' + m.dailyLimit + ') — 내일(KST) 다시 도전하세요.</div>') : (locked ? ('<div class="oar-note">🔒 뉴비 아레나는 Lv.' + m.levelMax + ' 미만만 입장할 수 있습니다 (GM은 예외).</div>') : ''));
    }

    el.innerHTML =
      '<div class="orig-arena" id="orig-arena-mode" data-view="mode" data-mode="' + modeId + '" data-streak="' + streak + '" data-score="' + (run ? run.score : 0) + '" data-used="' + sm.used + '" data-next-hp="' + nextHp + '">' +
        '<header class="orig-q-head orig-q-subhead">' +
          '<button type="button" class="orig-q-back" data-aback="hub" aria-label="아레나 허브로">◀</button>' +
          '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">ARENA · ' + esc(m.name) + '</div><h1 class="orig-q-title">' + m.icon + ' ' + esc(m.name) + '</h1></div>' +
          hubStaminaHTML() +
        '</header>' +
        '<div class="orig-arena-info" id="orig-arena-info"><span class="oai-tag">' + esc(m.tag) + '</span> <span class="oai-desc">' + esc(m.desc) + '</span></div>' +
        '<div class="orig-arena-rule" id="orig-arena-rule">' +
          '<div class="oarow"><span>오늘 도전</span> <b id="orig-arena-used">' + esc(usedTxt) + '</b></div>' +
          '<div class="oarow"><span>최대 연승</span> <b>' + (m.maxStreak ? (m.maxStreak + '연승') : '무제한') + '</b></div>' +
          '<div class="oarow"><span>연승 체력 패널티</span> <b>' + (m.penalty ? '연승 1회마다 내 시작 HP −1 (최소 ' + PENALTY_FLOOR + ')' : '없음') + '</b></div>' +
          '<div class="oarow"><span>다음 도전 시작 HP</span> <b id="orig-arena-starthp">' + nextHp + '</b></div>' +
          '<div class="oarow"><span>AI 강화</span> <b>' + esc(aiLabel(aiB.ai)) + ' AI · 상대 HP ' + aiB.enemyHp + (aiB.resBonus ? ' · 추가 자원 +' + aiB.resBonus : '') + '</b></div>' +
          '<div class="oarow"><span>기록</span> <b id="orig-arena-record">' + esc(modeRecordText(modeId, sm)) + '</b></div>' +
        '</div>' +
        runOrSlots +
        '<div class="orig-arena-grades-wrap">' +
          '<div class="orig-sec-head"><span class="orig-sec-title">등급 컷 · 정산 보상</span></div>' +
          '<div class="orig-arena-grades" id="orig-arena-grades">' + gradesHtml + '</div>' +
        '</div>' +
        '<div class="orig-q-foot">승리 기본 80점 + 연승 30×n 점 · 「여기서 정산」 시 등급 컷에 따라 💎·💰 보상 확정. 패배하면 연승이 리셋됩니다.</div>' +
      '</div>';

    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-aback],[data-arena-stamina],[data-arena-start],#orig-arena-next,#orig-arena-settle') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.arenaStamina) { try { if (O.Quest && O.Quest.openStaminaModal) O.Quest.openStaminaModal(); } catch (err) { } return; }
      if (t.dataset.aback === 'hub') { arenaView = 'hub'; renderArenaTab(); return; }
      if (t.getAttribute('data-arena-start') != null) { if (t.disabled) return; startBattle(modeId, { slot: Number(t.getAttribute('data-arena-start')) || 0 }); return; }
      if (t.id === 'orig-arena-next') { if (t.disabled) return; startBattle(modeId); return; }
      if (t.id === 'orig-arena-settle') { settle(modeId); return; }
    };
  }

  function injectClassicArenaBar(el) {
    if (!el || el.querySelector('#orig-arena-classicbar')) return;
    const bar = document.createElement('div');
    bar.className = 'orig-classic-hubbar';
    bar.id = 'orig-arena-classicbar';
    bar.innerHTML = '<button type="button" id="orig-arena-to-hub">◀ 원작 아레나 허브</button><span>📚 클래식 아레나 — 7승 3패 드래프트</span>';
    el.insertBefore(bar, el.firstChild);
    const b = bar.querySelector('#orig-arena-to-hub');
    if (b) b.onclick = function () { clickSfx(); arenaView = 'hub'; renderArenaTab(); };
  }

  function renderArenaTab() {
    const el = document.getElementById('screen-arena'); if (!el) return;
    if (arenaView === 'classic') {
      const r = (MD.UI && MD.UI.renderers) ? MD.UI.renderers : null;
      if (r && r.classicArena) r.classicArena();
      injectClassicArenaBar(el);
      return;
    }
    if (MODES[arenaView]) { renderMode(el, arenaView); return; }
    renderHub(el);
  }

  /* ============================================================
     4. 공개 API
     ============================================================ */
  const Arena = O.Arena = {
    KEY: STATE_KEY,
    MODES: MODES, MODE_ORDER: MODE_ORDER, TRAINING: TRAINING, GRADE_ORDER: GRADE_ORDER, GRADE_NAMES: GRADE_NAMES,
    START_HP: START_HP, PENALTY_FLOOR: PENALTY_FLOOR,
    kstDate: kstDate,
    state: readState,
    save: saveState,
    mode: function (id) { return MODES[id] || null; },
    grades: gradeList,
    gradeFor: gradeFor,
    startHpFor: startHpFor,
    penaltyHp: startHpFor,
    aiBuff: aiBuffFor,
    buildSetup: buildSetup,
    renderArenaTab: renderArenaTab,
    setView: function (v) { arenaView = v || 'hub'; },
    view: function () { return arenaView; },
    startBattle: startBattle,
    fightNext: function (modeId) { return startBattle(modeId); },
    finishBattle: finishBattle,
    settle: settle,
    startTraining: startTraining,
    randomDeck: randomDeck
  };

  /* 화면 이동 시 허브 뷰 초기화 (orig-ui/quest onShow 래핑) */
  try {
    const prevOnShow = O.onShow;
    if (typeof prevOnShow === 'function') {
      O.onShow = function (id) {
        try { prevOnShow(id); } catch (e) { }
        if (id !== 'arena' && id !== 'battle') arenaView = 'hub';
        else if (id === 'arena' && arenaView !== 'classic' && !MODES[arenaView]) arenaView = 'hub';
      };
    }
  } catch (e) { }

})(window.MD);
