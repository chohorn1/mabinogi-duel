/* ============================================================
   마비노기 듀얼: 에린 아레나 — v71 주간 서버 전체 랭킹 · 주간 특별 보상 (orig-arena.js · MD.Orig.Arena)
   · v105 🎁 주간 아레나 1~3위 한정 신화 카드 「아레나 제왕」(l_arena_champion) 확대 + 1~3위 보상 상향 —
     1위 💎80 · 8,000 G · 🛡️×3 🔨×2 📜×3 / 2위 💎50 · 5,000 G · 🛡️×3 🔨×2 📜×3 / 3위 💎35 · 3,500 G · 🛡️×2 🔨×1 📜×2,
     1~3위 모두 l_arena_champion 1장(중복 보유 시 💎 +30 대체) · 4~10위·11~50위·참여 보상 유지
   · v100 🏆 아레나 연속 자동 전면 해제 — 뉴비·루키·베테랑·드래프트·PvP 아레나(고스트 AI) 5종 연속 자동 ·
     관리자(GM · Core.isOwner) 일일 횟수·스태미나 ∞ 무제한('👑 ∞ 무제한' 배지) · 패배해도 1.8초 후 자동 재도전
     (일반 유저는 잔여 횟수·스태미나·입장 골드가 부족하면 안전 정지 · 사람과의 PvP는 그대로 제외)
   · v49 원작 아레나 허브(뉴비·루키·베테랑·드래프트·PvP·특훈·클래식)
   · v71 🏆 주간 전체 랭킹(매주 월 00:00 KST 시즌 · 전체 서버 공유) + 지난주 순위 특별 보상(1~3위 한정 신화 l_arena_champion · 칭호)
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
  O.VERSION = 'v109';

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
  /* v96: 🔁 GM 연속 자동 헬퍼 — 승리 시 다음 경기 자동 시작 / 패배·완주·횟수 소진 시 정지 (PvP 아레나 제외) */
  function AC() { return (MD.Orig && MD.Orig.AutoContinue) ? MD.Orig.AutoContinue : null; }
  function autoContinue(opts) { const a = AC(); if (!a) return false; return a.schedule(opts); }
  function autoStop(msg) { const a = AC(); if (a) a.stopWithToast(msg); }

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
     0-B. 🏆 v71 주간 서버 전체 랭킹 · 주간 특별 보상
     ------------------------------------------------------------
     · 주간 시즌 = 매주 월요일 00:00:00 ~ 일요일 23:59:59 (Asia/Seoul, UTC+9)
       ISO 주 코드 예: 2026-W52 (2026-12-21 ~ 2026-12-27)
     · 주간 누적 아레나 포인트(승리 80 + 연승 30×n) · 주간 최고 연승 · 승/패를
       아레나 경기 종료/정산 시 자동으로 서버(POST api/arena/submit)에 제출한다.
     · 랭킹: GET api/arena/rank?week=YYYY-Www — 웹은 MQTT 허브(hub/arena/{week}/{uid} retained),
       미니앱은 Flask SQLite(arena_weekly)로 모든 유저가 같은 순위를 본다.
     · 보상: 지난주(prevWeekId) 최종 순위 기준 GET api/arena/claim-status · POST api/arena/claim
       서버(또는 허브 캐시) 중복 수령 1차 차단 + 로컬 md_arena_weekly_claimed 2차 차단
     · 저장: md_arena_weekly(내 주간 기록) · md_arena_weekly_claimed(수령 기록) · md_arena_titles(칭호)
     ============================================================ */
  const WEEKLY_KEY = 'md_arena_weekly';
  const WEEKLY_CLAIM_KEY = 'md_arena_weekly_claimed';
  const TITLES_KEY = 'md_arena_titles';
  const WEEK_MS = 7 * 24 * 3600 * 1000;
  const KST_OFF = 9 * 3600 * 1000;
  const CHAMPION_CARD = 'l_arena_champion';
  const ITEM_ICONS = { protect_charm: '🛡️', artisan_hammer: '🔨', rate_scroll: '📜', stamina_potion: '🧪', repair_kit: '🔧' };

  const TITLE_DEFS = {
    arena_champion: { id: 'arena_champion', icon: '🏆', name: '주간 아레나 제왕', label: '🏆 주간 아레나 제왕', prio: 3, desc: '아레나 주간 서버 전체 랭킹 1위' },
    arena_runnerup: { id: 'arena_runnerup', icon: '🥈', name: '주간 아레나 준우승', label: '🥈 주간 아레나 준우승', prio: 2, desc: '아레나 주간 서버 전체 랭킹 2위' },
    arena_bronze: { id: 'arena_bronze', icon: '🥉', name: '주간 아레나 동메달', label: '🥉 주간 아레나 동메달', prio: 1, desc: '아레나 주간 서버 전체 랭킹 3위' }
  };
  /* 주간 특별 보상 티어 (Option 1 — 종합 보상) · 서버(web-api.js · app.py)와 동일 규칙 · v105 1~3위 한정 카드 + 보상 상향 */
  const WEEKLY_REWARDS = [
    { tier: 'champion', rank: '1위', icon: '🥇', name: '챔피언', titleId: 'arena_champion', gems: 80, gold: 8000,
      items: { protect_charm: 3, artisan_hammer: 2, rate_scroll: 3 }, card: CHAMPION_CARD, cardFallbackGems: 30,
      summary: '🃏 한정 신화 카드 1장 · 🏆 칭호 · 💎 80 · 💰 8,000 G · 🛡️×3 🔨×2 📜×3' },
    { tier: 'runnerup', rank: '2위', icon: '🥈', name: '준우승', titleId: 'arena_runnerup', gems: 50, gold: 5000,
      items: { protect_charm: 3, artisan_hammer: 2, rate_scroll: 3 }, card: CHAMPION_CARD, cardFallbackGems: 30,
      summary: '🃏 한정 신화 카드 1장 · 🥈 칭호 · 💎 50 · 💰 5,000 G · 🛡️×3 🔨×2 📜×3' },
    { tier: 'bronze', rank: '3위', icon: '🥉', name: '동메달', titleId: 'arena_bronze', gems: 35, gold: 3500,
      items: { protect_charm: 2, artisan_hammer: 1, rate_scroll: 2 }, card: CHAMPION_CARD, cardFallbackGems: 30,
      summary: '🃏 한정 신화 카드 1장 · 🥉 칭호 · 💎 35 · 💰 3,500 G · 🛡️×2 🔨×1 📜×2' },
    { tier: 'top10', rank: '4~10위', icon: '🏅', name: 'TOP 10', gems: 10, gold: 1000,
      items: { rate_scroll: 1 }, summary: '💎 10 · 💰 1,000 G · 📜×1' },
    { tier: 'top50', rank: '11~50위', icon: '🎖', name: 'TOP 50', gems: 5, gold: 500,
      items: { stamina_potion: 2 }, summary: '💎 5 · 💰 500 G · 🧪×2' },
    { tier: 'participation', rank: '참여 (51위 이하)', icon: '🎁', name: '참여 보상', gems: 0, gold: 200,
      items: { stamina_potion: 1 }, summary: '💰 200 G · 🧪×1 (주간 1경기 이상)' }
  ];

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* KST(UTC+9) 기준 ISO 주 코드 — 예: 2026-12-24 → '2026-W52' */
  function isoWeekId(ms) {
    const t = (ms == null) ? Date.now() : Number(ms);
    const d = new Date(t + KST_OFF);
    const day = d.getUTCDay() || 7;                 /* 월=1 … 일=7 */
    const th = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + (4 - day)));
    const y = th.getUTCFullYear();
    const jan1 = Date.UTC(y, 0, 1);
    const wn = Math.ceil((((th.getTime() - jan1) / 86400000) + 1) / 7);
    return y + '-W' + pad2(wn);
  }
  /* 다음 주 월요일 00:00:00 (KST) → epoch ms */
  function nextWeekResetAt(ms) {
    const t = (ms == null) ? Date.now() : Number(ms);
    const d = new Date(t + KST_OFF);
    const day = d.getUTCDay() || 7;
    const addDays = 8 - day;                        /* 이번 주 일요일이면 1일 뒤, 월요일이면 7일 뒤 */
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + addDays) - KST_OFF;
  }
  function prevWeekId(ms) {
    const t = (ms == null) ? Date.now() : Number(ms);
    return isoWeekId(t - WEEK_MS);
  }

  function blankWeekly(weekId) {
    return { v: 1, weekId: weekId || isoWeekId(), score: 0, bestStreak: 0, wins: 0, losses: 0, matches: 0, streak: 0, allTimeBest: 0, updated: 0 };
  }
  /* 내 주간 기록 — 주가 바뀌면 주간 누적 점수·연승·승패가 0부터 자동으로 다시 시작된다(역대 최고 연승·수령 기록은 유지) */
  function readWeekly(nowMs) {
    const cur = isoWeekId(nowMs);
    let raw = null;
    try { raw = Store().get(WEEKLY_KEY, null); } catch (e) { raw = null; }
    if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch (e) { raw = null; } }
    const W = blankWeekly(cur);
    if (raw && typeof raw === 'object') {
      W.allTimeBest = Math.max(0, Math.floor(Number(raw.allTimeBest) || 0));
      const saved = String(raw.weekId || '');
      if (saved && saved !== cur) {
        W.allTimeBest = Math.max(W.allTimeBest, Math.max(0, Math.floor(Number(raw.bestStreak) || 0)));
        return W;                                   /* 새 주 시작 — 0부터 다시 */
      }
      ['score', 'bestStreak', 'wins', 'losses', 'matches', 'streak'].forEach(function (k) { W[k] = Math.max(0, Math.floor(Number(raw[k]) || 0)); });
      W.updated = Math.max(0, Number(raw.updated) || 0);
      if (raw.name) W.name = String(raw.name).slice(0, 16);
      if (raw.avatar != null) W.avatar = String(raw.avatar).slice(0, 24);
      W.allTimeBest = Math.max(W.allTimeBest, W.bestStreak);
    }
    return W;
  }
  function saveWeekly(W) { try { Store().set(WEEKLY_KEY, W); } catch (e) { } return W; }

  function readClaims() {
    let raw = null; try { raw = Store().get(WEEKLY_CLAIM_KEY, null); } catch (e) { raw = null; }
    if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch (e) { raw = null; } }
    return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  }
  function saveClaims(m) { try { Store().set(WEEKLY_CLAIM_KEY, m); } catch (e) { } return m; }
  function localClaimed(weekId) { return readClaims()[weekId] || null; }
  function markClaimed(weekId, info) {
    const m = readClaims();
    m[weekId] = Object.assign({ at: Date.now() }, info || {});
    saveClaims(m);
    return m[weekId];
  }

  function readTitles() {
    let raw = null; try { raw = Store().get(TITLES_KEY, null); } catch (e) { raw = null; }
    if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch (e) { raw = null; } }
    const T = { active: '', owned: {} };
    if (raw && typeof raw === 'object') {
      if (raw.active && TITLE_DEFS[raw.active]) T.active = raw.active;
      if (raw.owned && typeof raw.owned === 'object') {
        Object.keys(raw.owned).forEach(function (k) { if (TITLE_DEFS[k] && raw.owned[k]) T.owned[k] = raw.owned[k]; });
      }
    }
    return T;
  }
  function saveTitles(T) { try { Store().set(TITLES_KEY, T); } catch (e) { } return T; }
  function grantTitle(titleId, weekId) {
    const def = TITLE_DEFS[titleId]; if (!def) return null;
    const T = readTitles();
    const prev = T.owned[titleId] || { count: 0 };
    T.owned[titleId] = { weekId: weekId || '', at: Date.now(), count: (Number(prev.count) || 0) + 1 };
    const curDef = TITLE_DEFS[T.active] || null;
    if (!curDef || def.prio >= curDef.prio) T.active = titleId;   /* 보유 칭호 중 가장 높은 티어를 자동 착용 */
    saveTitles(T);
    return def;
  }
  function activeTitle() {
    const T = readTitles();
    return T.active ? (TITLE_DEFS[T.active] || null) : null;
  }

  function rewardForRank(rank) {
    rank = Math.max(1, Math.floor(Number(rank) || 0));
    let def;
    if (rank === 1) def = WEEKLY_REWARDS[0];
    else if (rank === 2) def = WEEKLY_REWARDS[1];
    else if (rank === 3) def = WEEKLY_REWARDS[2];
    else if (rank <= 10) def = WEEKLY_REWARDS[3];
    else if (rank <= 50) def = WEEKLY_REWARDS[4];
    else def = WEEKLY_REWARDS[5];
    const td = def.titleId ? TITLE_DEFS[def.titleId] : null;
    return {
      tier: def.tier, tierName: def.icon + ' ' + def.name, rank: rank, rankLabel: def.rank,
      gems: def.gems, gold: def.gold, items: Object.assign({}, def.items),
      card: def.card || null, cardFallbackGems: def.card ? def.cardFallbackGems : 0,
      titleId: def.titleId || null, titleLabel: td ? td.label : '', summary: def.summary
    };
  }

  function normEntry(e) {
    return {
      uid: String(e && e.uid || ''), name: String(e && e.name || '모험가').slice(0, 16), avatar: String(e && e.avatar || '').slice(0, 24),
      score: Math.max(0, Math.floor(Number(e && e.score) || 0)), bestStreak: Math.max(0, Math.floor(Number(e && e.bestStreak) || 0)),
      wins: Math.max(0, Math.floor(Number(e && e.wins) || 0)), losses: Math.max(0, Math.floor(Number(e && e.losses) || 0)),
      updated: Math.max(0, Number(e && e.updated) || 0)
    };
  }
  /* 정렬: 주간 점수 내림차순 → 최고 연승 내림차순 → 최근 갱신 순 */
  function sortEntries(list) {
    const arr = (Array.isArray(list) ? list : []).map(normEntry).filter(function (e) { return e.uid && (e.wins + e.losses > 0 || e.score > 0); });
    const map = {};
    arr.forEach(function (e) {
      const p = map[e.uid];
      if (!p) { map[e.uid] = e; return; }
      ['score', 'bestStreak', 'wins', 'losses'].forEach(function (k) { p[k] = Math.max(p[k], e[k]); });
      if (e.updated >= p.updated) { p.updated = e.updated; p.name = e.name || p.name; p.avatar = e.avatar || p.avatar; }
    });
    const out = Object.keys(map).map(function (k) { return map[k]; });
    out.sort(function (a, b) {
      return (b.score - a.score) || (b.bestStreak - a.bestStreak) || (b.updated - a.updated) || (String(a.uid) < String(b.uid) ? -1 : 1);
    });
    out.forEach(function (e, i) { e.rank = i + 1; });
    return out;
  }
  function localEntry(W) {
    const C = Core();
    return normEntry({
      uid: (C && C.me && C.me.uid) || 'local', name: (C && C.me && C.me.name) || '모험가',
      avatar: (C && C.avatarCardId) ? (C.avatarCardId() || '') : '',
      score: W.score, bestStreak: W.bestStreak, wins: W.wins, losses: W.losses, updated: W.updated
    });
  }
  function mergeEntry(a, b) {
    const m = Object.assign({}, a);
    ['score', 'bestStreak', 'wins', 'losses'].forEach(function (k) { m[k] = Math.max(Number(a[k]) || 0, Number(b[k]) || 0); });
    m.updated = Math.max(Number(a.updated) || 0, Number(b.updated) || 0);
    if ((Number(b.updated) || 0) >= (Number(a.updated) || 0)) { m.name = b.name || m.name; m.avatar = b.avatar || m.avatar; }
    return m;
  }

  /* ---------- 주간 기록 · 제출 ---------- */
  let weeklyData = { ok: false, weekId: null, prevWeekId: null, nextResetAt: 0, serverTime: 0, entries: [], myRank: 0, myEntry: null, total: 0, conn: 'pending', source: 'local', loadedAt: 0 };
  let weeklyClaim = { weekId: null, claimed: false, claim: null, rank: 0, total: 0, entry: null, reward: null, loadedAt: 0 };
  let weeklyLoading = false;
  let weeklySubmitSeq = 0;
  let weeklyServerOffset = 0;
  let weeklyTimer = null;
  let hubShownClaimKey = '';

  function recordWeekly(win, opts) {
    opts = opts || {};
    const W = readWeekly();
    const gain = win ? Math.max(0, Math.floor(Number(opts.gain) || 0)) : 0;
    if (win) {
      W.score += gain;
      W.streak = (Number(W.streak) || 0) + 1;
      W.wins += 1;
      if (W.streak > W.bestStreak) W.bestStreak = W.streak;
      if (W.bestStreak > W.allTimeBest) W.allTimeBest = W.bestStreak;
    } else {
      W.losses += 1;
      W.streak = 0;
    }
    W.matches = (Number(W.matches) || 0) + 1;
    W.updated = Date.now();
    const Cw = Core();
    W.name = (Cw && Cw.me && Cw.me.name) || '모험가';
    W.avatar = (Cw && Cw.avatarCardId) ? (Cw.avatarCardId() || '') : '';
    saveWeekly(W);
    const submit = submitWeekly();
    return { state: W, submit: submit };
  }

  function submitWeekly() {
    const W = readWeekly();
    if (!W.matches) return Promise.resolve({ ok: true, skipped: true });
    const C = Core();
    const payload = {
      weekId: W.weekId, score: W.score, bestStreak: W.bestStreak, wins: W.wins, losses: W.losses,
      name: (C.me && C.me.name) || '모험가', avatar: (C.avatarCardId ? (C.avatarCardId() || '') : '')
    };
    const seq = ++weeklySubmitSeq;
    return C.api('arena/submit', 'POST', payload).then(function (res) {
      if (res && res.ok && res.weekId && res.weekId !== W.weekId && seq === weeklySubmitSeq) {
        /* 서버 기준 주가 이미 넘어갔으면 로컬 기록도 새 주 0부터 */
        const fresh = blankWeekly(res.weekId);
        fresh.allTimeBest = W.allTimeBest;
        saveWeekly(fresh);
      }
      return res;
    }).catch(function (e) { return { ok: false, offline: true, error: String((e && e.message) || e) }; });
  }

  function fallbackRankData(week) {
    const cur = isoWeekId(); const prev = prevWeekId();
    const w = week || cur;
    const W = readWeekly();
    const uid = (Core() && Core().me && Core().me.uid) || '';
    let entries = [];
    if (w === W.weekId && W.matches > 0) entries = sortEntries([localEntry(W)]);
    const myEntry = entries.filter(function (e) { return e.uid === uid; })[0] || null;
    return { ok: true, weekId: w, prevWeekId: prev, nextResetAt: nextWeekResetAt(), serverTime: Date.now(), entries: entries.slice(0, 50), myRank: myEntry ? myEntry.rank : 0, myEntry: myEntry, total: entries.length, conn: 'offline', source: 'local', loadedAt: Date.now() };
  }

  function loadWeekly() {
    const cur = isoWeekId(); const prev = prevWeekId();
    const fallback = fallbackRankData(cur);
    return Core().api('arena/rank?week=' + encodeURIComponent(cur)).then(function (res) {
      if (!res || !Array.isArray(res.entries)) throw new Error('bad_rank');
      const uid = (Core().me && Core().me.uid) || '';
      const resWeek = res.weekId || cur;
      const list0 = sortEntries(res.entries.concat(res.myEntry ? [res.myEntry] : []));
      const W = readWeekly();
      const myLocal = (W.weekId === resWeek && W.matches > 0) ? localEntry(W) : null;
      let list = list0.slice();
      if (myLocal) {
        const ix = list.findIndex(function (e) { return e.uid === myLocal.uid; });
        if (ix >= 0) list[ix] = mergeEntry(list[ix], myLocal); else list.push(myLocal);
        list = sortEntries(list);
      }
      const myFromList = list.filter(function (e) { return e.uid === uid; })[0] || null;
      const myEntry = myFromList || (res.myEntry ? normEntry(res.myEntry) : null);
      const myRank = myFromList ? myFromList.rank : Math.max(0, Number(res.myRank) || 0);
      let conn = 'server';
      if (window.IS_WEB_BUILD) conn = (Number(res.hubLive) > 0) ? 'hub' : 'pending';
      const st = Number(res.serverTime) || Date.now();
      weeklyServerOffset = st - Date.now();
      weeklyData = {
        ok: true, weekId: resWeek, prevWeekId: res.prevWeekId || prev, nextResetAt: Number(res.nextResetAt) || nextWeekResetAt(),
        serverTime: st, entries: list.slice(0, 50), myRank: myRank, myEntry: myEntry,
        total: Math.max(list.length, Number(res.total) || 0), conn: conn,
        source: conn === 'server' ? 'server' : (conn === 'hub' ? 'hub' : 'local'), loadedAt: Date.now()
      };
      return weeklyData;
    }).catch(function () {
      weeklyData = fallback;
      return weeklyData;
    });
  }

  function normalizeClaimStatus(res) {
    const prev = prevWeekId();
    return {
      weekId: (res && res.weekId) || prev,
      claimed: !!(res && res.claimed),
      claim: (res && res.claim) || null,
      rank: Math.max(0, Math.floor(Number(res && res.rank) || 0)),
      total: Math.max(0, Math.floor(Number(res && res.total) || 0)),
      entry: (res && res.entry) || null,
      reward: (res && res.reward) || null,
      loadedAt: Date.now()
    };
  }
  function probeClaim(force) {
    const now = Date.now(); const prev = prevWeekId();
    if (!force && weeklyClaim.weekId === prev && weeklyClaim.loadedAt && now - weeklyClaim.loadedAt < 60000) return Promise.resolve(weeklyClaim);
    const lc = localClaimed(prev);
    if (lc) {
      weeklyClaim = { weekId: prev, claimed: true, claim: lc, rank: lc.rank || 0, total: 0, entry: null, reward: null, loadedAt: now };
      return Promise.resolve(weeklyClaim);
    }
    return Core().api('arena/claim-status?week=' + encodeURIComponent(prev)).then(function (res) {
      if (!res || !res.weekId) throw new Error('bad_claim');
      weeklyClaim = normalizeClaimStatus(res);
      if (weeklyClaim.claimed && weeklyClaim.claim) markClaimed(prev, weeklyClaim.claim);
      return weeklyClaim;
    }).catch(function () {
      weeklyClaim = { weekId: prev, claimed: false, claim: null, rank: 0, total: 0, entry: null, reward: null, loadedAt: now, offline: true };
      return weeklyClaim;
    });
  }

  /* 보상 지급 — Core.addGold/addGems/addItem(md_items)/addCard + 칭호(md_arena_titles) */
  function applyArenaReward(reward, weekId, rank) {
    const C = Core();
    const out = { gold: 0, gems: 0, items: {}, card: null, cardReplaced: false, cardFallbackGems: 0, title: null };
    if (!reward || typeof reward !== 'object') return out;
    const gold = Math.max(0, Math.floor(Number(reward.gold) || 0));
    const gems = Math.max(0, Math.floor(Number(reward.gems) || 0));
    if (gold) { C.addGold(gold); out.gold = gold; }
    if (gems) { C.addGems(gems); out.gems = gems; }
    if (reward.items && typeof reward.items === 'object') {
      Object.keys(reward.items).forEach(function (id) {
        const n = Math.max(0, Math.floor(Number(reward.items[id]) || 0));
        if (n > 0 && C.shopItem && C.shopItem(id)) { C.addItem(id, n); out.items[id] = n; }
      });
    }
    if (reward.card && MD.CARD[reward.card]) {
      if (C.hasCard(reward.card)) {
        const fb = Math.max(0, Math.floor(Number(reward.cardFallbackGems != null ? reward.cardFallbackGems : 30)));
        if (fb) C.addGems(fb);
        out.cardReplaced = true; out.cardFallbackGems = fb;
      } else {
        C.addCard(reward.card); out.card = reward.card;
      }
    }
    const tid = reward.titleId || (TITLE_DEFS.arena_champion && rank === 1 ? 'arena_champion' : (rank === 2 ? 'arena_runnerup' : (rank === 3 ? 'arena_bronze' : '')));
    if (tid && TITLE_DEFS[tid]) {
      grantTitle(tid, weekId);
      out.title = TITLE_DEFS[tid].label;
      if (!reward.titleId) reward.titleId = tid;
      if (!reward.titleLabel) reward.titleLabel = TITLE_DEFS[tid].label;
    }
    if ((reward.tier === 'champion' || reward.tier === 'runnerup' || reward.tier === 'bronze') && !reward.card) { reward.card = CHAMPION_CARD; reward.cardFallbackGems = 30; }
    return out;
  }

  function openClaimConfirm() {
    const prev = prevWeekId();
    const st = weeklyClaim;
    if (!st || st.weekId !== prev || (st.offline && !st.rank)) {
      probeClaim(true).then(function () { if (arenaView === 'weekly' || arenaView === 'hub') renderArenaTab(); if (weeklyClaim.rank > 0 && !weeklyClaim.claimed) openClaimConfirm(); });
      return;
    }
    if (st.claimed || localClaimed(prev)) { toast('지난주 보상은 이미 수령했습니다'); return; }
    if (!st.rank) { toast('지난주 아레나 기록이 없어 받을 보상이 없습니다'); return; }
    const rw = st.reward || rewardForRank(st.rank);
    UI().modal(claimConfirmHTML(prev, st.rank, rw), { cls: 'arena-claim-modal', onMount: function (m) {
      const yes = m.querySelector('#ow-claim-yes'); const no = m.querySelector('#ow-claim-no');
      if (no) no.onclick = function () { clickSfx(); UI().closeModal(); };
      if (yes) yes.onclick = function () { clickSfx(); yes.disabled = true; claimPrevWeek().then(function (res) { if (!res || !res.ok) { try { UI().closeModal(); } catch (e) { } } }); };
    } });
  }

  function claimPrevWeek() {
    const prev = prevWeekId();
    if (localClaimed(prev)) { toast('지난주 보상은 이미 수령했습니다'); return Promise.resolve({ ok: false, error: 'already_claimed', local: true }); }
    return Core().api('arena/claim', 'POST', { weekId: prev }).then(function (res) {
      if (!res || !res.ok) {
        if (res && res.error === 'already_claimed') {
          const c = res.claim || { rank: weeklyClaim.rank || 0, at: Date.now() };
          markClaimed(prev, c);
          weeklyClaim = { weekId: prev, claimed: true, claim: c, rank: c.rank || 0, total: 0, entry: null, reward: null, loadedAt: Date.now() };
        }
        toast(res && res.error === 'no_entry' ? '지난주 아레나 기록이 없어 받을 보상이 없습니다' : (res && res.error === 'not_claimable' ? '지난주 보상만 수령할 수 있습니다' : (res && res.error === 'already_claimed' ? '지난주 보상은 이미 수령했습니다' : '지난주 보상을 받을 수 없습니다')));
        if (arenaView === 'weekly' || arenaView === 'hub') renderArenaTab();
        return res || { ok: false, error: 'claim_failed' };
      }
      const wId = res.weekId || prev;
      const reward = res.reward || rewardForRank(res.rank);
      if (!reward.titleId) { const base = rewardForRank(res.rank); reward.titleId = base.titleId; reward.titleLabel = base.titleLabel; reward.tierName = reward.tierName || base.tierName; }
      const grant = applyArenaReward(reward, wId, res.rank);
      const info = { rank: res.rank, tier: res.tier, tierName: reward.tierName || res.tierName || '', at: Date.now(), title: grant.title || '', player: (Core().me && Core().me.name) || '' };
      markClaimed(wId, info);
      weeklyClaim = { weekId: wId, claimed: true, claim: info, rank: res.rank, total: res.total || 0, entry: null, reward: reward, loadedAt: Date.now() };
      showClaimResult(res, reward, grant);
      if (arenaView === 'weekly' || arenaView === 'hub') renderArenaTab();
      return res;
    }).catch(function (e) {
      toast('지난주 보상을 받을 수 없습니다 (서버 연결 실패)');
      return { ok: false, error: 'offline', message: String((e && e.message) || e) };
    });
  }

  function refreshWeekly() {
    toast('↻ 주간 랭킹을 새로 불러오는 중…', 900);
    return Promise.all([loadWeekly(), probeClaim(true)]).then(function () {
      if (arenaView === 'weekly' || arenaView === 'hub') renderArenaTab();
      return weeklyData;
    });
  }

  /* ---------- 주간 랭킹 UI ---------- */
  function fmtCountdown(ms) {
    ms = Math.max(0, Number(ms) || 0);
    const d = Math.floor(ms / 86400000);
    const h = Math.floor((ms % 86400000) / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    if (d > 0) return d + '일 ' + h + '시간 ' + pad2(m) + '분';
    if (h > 0) return h + '시간 ' + pad2(m) + '분 ' + pad2(s) + '초';
    return pad2(m) + '분 ' + pad2(s) + '초';
  }
  function connInfo(d) {
    if (!window.IS_WEB_BUILD) {
      if (d && d.conn === 'offline') return { k: 'offline', txt: '📴 오프라인 · 로컬 기록', short: '📴 오프라인', cls: 'offline' };
      return { k: 'live', txt: '🌐 전체 서버 실시간', short: '🌐 실시간', cls: 'live' };
    }
    if (d && d.conn === 'hub') return { k: 'live', txt: '🌐 전체 서버 실시간', short: '🌐 실시간', cls: 'live' };
    if (d && d.conn === 'pending') return { k: 'pending', txt: '🟡 연결 중… · 로컬 기록', short: '🟡 연결 중 · 로컬', cls: 'pending' };
    return { k: 'offline', txt: '📴 오프라인 · 로컬 기록', short: '📴 오프라인', cls: 'offline' };
  }
  function stopWeeklyTimer() { if (weeklyTimer) { clearInterval(weeklyTimer); weeklyTimer = null; } }
  function startWeeklyTimer() {
    stopWeeklyTimer();
    const tick = function () {
      const cnt = document.getElementById('orig-weekly-countdown');
      const season = document.getElementById('orig-weekly-season');
      if (!cnt || !season) { stopWeeklyTimer(); return; }
      const reset = Number(season.dataset.nextReset) || nextWeekResetAt();
      const rem = Math.max(0, reset - (Date.now() + (weeklyServerOffset || 0)));
      cnt.textContent = '시즌 종료까지 ' + fmtCountdown(rem);
      const bar = document.getElementById('orig-weekly-progress');
      if (bar) bar.style.width = Math.max(0, Math.min(100, Math.round((1 - rem / WEEK_MS) * 100))) + '%';
      if (rem <= 0) { stopWeeklyTimer(); if (arenaView === 'weekly') refreshWeekly(); }
    };
    weeklyTimer = setInterval(tick, 1000);
  }

  function avatarUrlFor(e) {
    const av = String((e && e.avatar) || '');
    if (av && MD.CARD && MD.CARD[av]) return MD.Art.cardUrl(av);
    return MD.Art.url('assets/bg/portraits/hero_player.webp');
  }
  function boardRowHTML(e, myUid) {
    const r = e.rank;
    const medal = r === 1 ? '🥇' : (r === 2 ? '🥈' : (r === 3 ? '🥉' : String(r)));
    const td = r === 1 ? TITLE_DEFS.arena_champion : (r === 2 ? TITLE_DEFS.arena_runnerup : (r === 3 ? TITLE_DEFS.arena_bronze : null));
    const isMe = e.uid === myUid;
    return '<div class="ow-row' + (r <= 3 ? (' rank-' + r) : '') + (isMe ? ' me' : '') + '" data-uid="' + esc(e.uid) + '" data-rank="' + r + '" data-score="' + e.score + '" data-best="' + e.bestStreak + '" data-wins="' + e.wins + '" data-losses="' + e.losses + '">' +
      '<span class="ow-rank">' + medal + '</span>' +
      '<img class="ow-ava" src="' + esc(avatarUrlFor(e)) + '" alt="" draggable="false">' +
      '<span class="ow-who"><b class="ow-name">' + esc(e.name) + (isMe ? ' <em>나</em>' : '') + '</b>' +
        (td ? '<span class="ow-title-badge t-' + td.id + '">' + esc(td.label) + '</span>' : '') +
      '</span>' +
      '<span class="ow-stat"><b>' + fmt(e.score) + '</b><small>🔥' + e.bestStreak + '연승 · ' + e.wins + '승 ' + e.losses + '패</small></span>' +
      '</div>';
  }
  function rewardChipsHTML(rw) {
    const chips = [];
    if (rw && rw.gems) chips.push('<span class="ow-chip gems">💎 ' + fmt(rw.gems) + '</span>');
    if (rw && rw.gold) chips.push('<span class="ow-chip gold">💰 ' + fmt(rw.gold) + ' G</span>');
    if (rw && rw.items) Object.keys(rw.items).forEach(function (id) { if (rw.items[id]) chips.push('<span class="ow-chip item">' + (ITEM_ICONS[id] || '🎁') + ' ×' + rw.items[id] + ' <small>' + esc((Core().shopItem && Core().shopItem(id) || {}).name || id) + '</small></span>'); });
    return chips.join('');
  }
  function rewardTableHTML() {
    const rows = WEEKLY_REWARDS.map(function (d) {
      const td = d.titleId ? TITLE_DEFS[d.titleId] : null;
      const card = d.card && MD.CARD[d.card] ? MD.CARD[d.card] : null;
      return '<div class="ow-rw t-' + d.tier + '" data-tier="' + d.tier + '" data-gems="' + d.gems + '" data-gold="' + d.gold + '">' +
        '<span class="ow-rw-rank">' + d.icon + ' <b>' + esc(d.rank) + '</b></span>' +
        '<span class="ow-rw-body">' +
          (card ? '<span class="ow-rw-card"><img src="' + MD.Art.cardUrl(d.card) + '" alt="' + esc(card.name) + '" data-art-path="' + esc(card.art || ('assets/cards/' + d.card + '.webp')) + '"><span class="ow-rw-card-txt"><b>🃏 ' + esc(card.name) + '</b><small>주간 1~3위 한정 신화 카드 1장 · 이미 보유 시 💎 +' + d.cardFallbackGems + ' 대체</small></span></span>' : '') +
          (td ? '<span class="ow-rw-title">' + esc(td.label) + ' 칭호</span>' : '') +
          '<span class="ow-rw-chips">' + rewardChipsHTML({ gems: d.gems, gold: d.gold, items: d.items }) + '</span>' +
        '</span></div>';
    }).join('');
    return '<details class="orig-q-more ow-rewards" id="orig-weekly-rewards">' +
      '<summary><span class="oqm-tag">보상</span><span class="oqm-txt">🎁 주간 보상 표 — 1~3위 한정 카드 · 1위 ~ 참여 보상</span><span class="oqm-sub">매주 갱신</span></summary>' +
      '<div class="ow-rw-list">' + rows + '</div>' +
      '</details>';
  }
  function claimConfirmHTML(prev, rank, rw) {
    const card = rw.card && MD.CARD[rw.card] ? MD.CARD[rw.card] : null;
    const td = rw.titleId ? TITLE_DEFS[rw.titleId] : null;
    return '<h3>🎁 지난주(' + esc(prev) + ') 보상 수령</h3>' +
      '<div class="ow-claim-modal-body">' +
        '<div class="ow-cm-rank">지난주(' + esc(prev) + ') · ' + esc(rw.tierName || ('#' + rank)) + ' <b>' + rank + '위</b> <span>/ ' + fmt(weeklyClaim.total || weeklyData.total || 0) + '명</span></div>' +
        (card ? '<div class="ow-cm-card"><img src="' + MD.Art.cardUrl(rw.card) + '" alt="' + esc(card.name) + '" data-art-path="' + esc(card.art || ('assets/cards/' + rw.card + '.webp')) + '"><span class="ow-cm-card-txt"><b>🃏 ' + esc(card.name) + ' <span>한정 신화</span></b><small>' + (Core().hasCard(rw.card) ? '이미 보유 중 → 💎 +' + (rw.cardFallbackGems || 30) + ' 대체 지급' : '1장 확정 지급 · 일반 뽑기·조합소·거래소 0%') + '</small></span></div>' : '') +
        (td ? '<div class="ow-cm-title">' + esc(td.label) + ' <small>칭호 획득 · 프로필·로비·랭킹에 표시</small></div>' : '') +
        '<div class="ow-cm-chips">' + rewardChipsHTML(rw) + '</div>' +
        '<div class="ow-cm-note">지난주 최종 순위 기준 · 수령은 1회만 가능하며 중복 수령은 차단됩니다.</div>' +
        '<div class="ow-cm-btns"><button type="button" class="btn lg" id="ow-claim-yes">🎁 보상 받기</button><button type="button" class="btn ghost" id="ow-claim-no">취소</button></div>' +
      '</div>';
  }
  function showClaimResult(res, rw, grant) {
    const card = rw.card && MD.CARD[rw.card] ? MD.CARD[rw.card] : null;
    const td = rw.titleId ? TITLE_DEFS[rw.titleId] : null;
    const chips = rewardChipsHTML({ gems: grant.gems, gold: grant.gold, items: grant.items });
    const cardHtml = (grant.card || grant.cardReplaced) && card ? '<div class="ow-cm-card got"><img src="' + MD.Art.cardUrl(rw.card) + '" alt="' + esc(card.name) + '" data-art-path="' + esc(card.art || ('assets/cards/' + rw.card + '.webp')) + '"><span class="ow-cm-card-txt"><b>🃏 ' + esc(card.name) + '</b><small>' + (grant.cardReplaced ? ('이미 보유 중 → 💎 +' + grant.cardFallbackGems + ' 대체 지급') : '주간 상위권(1~3위) 한정 신화 카드 획득!') + '</small></span></div>' : '';
    const html = '<h3>🏆 보상 수령 완료!</h3>' +
      '<div class="ow-claim-modal-body">' +
        '<div class="ow-cm-rank">지난주(' + esc(res.weekId) + ') · ' + esc((rw.tierName || res.tierName || '')) + ' <b>' + res.rank + '위</b> <span>/ ' + fmt(res.total || 0) + '명</span></div>' +
        cardHtml +
        (td ? '<div class="ow-cm-title">' + esc(td.label) + ' <small>칭호 획득!</small></div>' : '') +
        '<div class="ow-cm-chips">' + (chips || '<span class="ow-chip item">보상 지급 완료</span>') + '</div>' +
        '<div class="ow-cm-note">보상은 이 기기의 저장소에 즉시 반영되었습니다. 다음 주에도 1~3위를 노려 보세요!</div>' +
        '<div class="ow-cm-btns"><button type="button" class="btn lg" id="ow-claim-ok">확인</button></div>' +
      '</div>';
    UI().modal(html, { cls: 'arena-claim-modal', onMount: function (m) { const b = m.querySelector('#ow-claim-ok'); if (b) b.onclick = function () { clickSfx(); UI().closeModal(); }; } });
  }

  function hubWeeklyHTML() {
    const cur = isoWeekId(); const prev = prevWeekId();
    const st = (weeklyData.weekId === cur) ? weeklyData : null;
    const conn = connInfo(st || { conn: 'pending' });
    const reset = st ? Number(st.nextResetAt) : nextWeekResetAt();
    const rem = Math.max(0, reset - (Date.now() + (st ? (weeklyServerOffset || 0) : 0)));
    const lc = localClaimed(prev);
    const cl = (weeklyClaim.weekId === prev) ? weeklyClaim : null;
    const claimed = !!(lc || (cl && cl.claimed));
    const claimable = !claimed && cl && cl.rank > 0;
    let banner = '';
    if (claimable) {
      const rw = cl.reward || rewardForRank(cl.rank);
      banner = '<button type="button" class="ow-claim" id="orig-weekly-claim-hub" data-claim="' + esc(prev) + '" data-rank="' + cl.rank + '" data-tier="' + esc(rw.tier) + '">' +
        '<span class="ow-claim-ico">🎁</span><span class="ow-claim-txt"><b>지난주(' + esc(prev) + ') 보상 — ' + cl.rank + '위 · ' + esc(rw.tierName) + '</b><small>' + esc(rw.summary || '') + '</small></span><span class="ow-claim-go">받기 ▶</span></button>';
    } else if (claimed) {
      const c = lc || {};
      banner = '<div class="ow-claim done" id="orig-weekly-claim-done" data-week="' + esc(prev) + '" data-rank="' + (c.rank || 0) + '"><span class="ow-claim-ico">✓</span><span class="ow-claim-txt"><b>지난주(' + esc(prev) + ') 보상 수령 완료' + (c.rank ? ' — ' + c.rank + '위' : '') + '</b><small>중복 수령이 차단된 보상입니다</small></span></div>';
    }
    hubShownClaimKey = claimable ? ('c' + cl.rank) : (claimed ? 'd' : 'n');
    return banner +
      '<button type="button" class="orig-weekly-link" id="orig-arena-weekly-btn" data-go="weekly">' +
        '<span class="owl-ico">🏆</span>' +
        '<span class="owl-txt"><b>주간 전체 랭킹</b><small>' + esc(cur) + ' 시즌 · 종료까지 ' + fmtCountdown(rem) + ' · ' + esc(conn.short) + '</small></span>' +
        '<span class="owl-go">보기 ▶</span>' +
      '</button>';
  }

  function renderWeekly(el) {
    const cur = isoWeekId(); const prev = prevWeekId();
    const d = (weeklyData.weekId === cur) ? weeklyData : fallbackRankData(cur);
    const conn = connInfo(d);
    const W = readWeekly();
    const myUid = (Core().me && Core().me.uid) || '';
    const myEntry = d.myEntry;
    const myRank = d.myRank || (myEntry ? myEntry.rank : 0);
    const title = activeTitle();
    const lcPrev = localClaimed(prev);
    const cl = (weeklyClaim.weekId === prev) ? weeklyClaim : null;
    const claimed = !!(lcPrev || (cl && cl.claimed));
    const claimable = !claimed && cl && cl.rank > 0;
    const claimReward = claimable ? (cl.reward || rewardForRank(cl.rank)) : null;
    const reset = Number(d.nextResetAt) || nextWeekResetAt();
    const off = (d.weekId === cur) ? (weeklyServerOffset || 0) : 0;
    const remaining = Math.max(0, reset - (Date.now() + off));
    const pct = Math.max(0, Math.min(100, Math.round((1 - remaining / WEEK_MS) * 100)));

    let claimHtml = '';
    if (claimable) {
      claimHtml = '<button type="button" class="ow-claim" id="orig-weekly-claim" data-claim="' + esc(prev) + '" data-rank="' + cl.rank + '" data-tier="' + esc(claimReward.tier) + '">' +
        '<span class="ow-claim-ico">🎁</span><span class="ow-claim-txt"><b>지난주(' + esc(prev) + ') 보상 — ' + cl.rank + '위 · ' + esc(claimReward.tierName) + '</b><small>' + esc(claimReward.summary || '') + '</small></span><span class="ow-claim-go">받기 ▶</span></button>';
    } else if (claimed) {
      const c = lcPrev || (cl && cl.claim) || {};
      claimHtml = '<div class="ow-claim done" id="orig-weekly-claim-done" data-week="' + esc(prev) + '" data-rank="' + (c.rank || 0) + '"><span class="ow-claim-ico">✓</span><span class="ow-claim-txt"><b>지난주(' + esc(prev) + ') 보상 수령 완료' + (c.rank ? ' — ' + c.rank + '위 · ' + esc(c.tierName || '') : '') + '</b><small>중복 수령이 차단된 보상입니다</small></span></div>';
    } else if (cl && cl.offline) {
      claimHtml = '<div class="ow-claim none" id="orig-weekly-claim-offline"><span class="ow-claim-ico">·</span><span class="ow-claim-txt"><b>지난주(' + esc(prev) + ') 보상 확인 불가 — 오프라인</b><small>연결되면 ↻ 새로고침으로 서버 순위를 확인하세요</small></span></div>';
    } else if (cl && !cl.rank) {
      claimHtml = '<div class="ow-claim none" id="orig-weekly-claim-none" data-week="' + esc(prev) + '"><span class="ow-claim-ico">·</span><span class="ow-claim-txt"><b>지난주(' + esc(prev) + ') 아레나 기록 없음</b><small>이번 주에 1경기 이상 참여하면 다음 주에 보상을 받을 수 있어요</small></span></div>';
    } else {
      claimHtml = '<div class="ow-claim pending" id="orig-weekly-claim-pending"><span class="ow-claim-ico">…</span><span class="ow-claim-txt"><b>지난주(' + esc(prev) + ') 보상 확인 중…</b><small>서버 순위를 확인하고 있어요</small></span></div>';
    }

    const boardHtml = (d.entries && d.entries.length)
      ? d.entries.map(function (e) { return boardRowHTML(e, myUid); }).join('')
      : '<div class="ow-empty">아직 이번 주 기록이 없습니다.<br>첫 번째 도전자가 되어 전체 서버 랭킹 1~3위를 노려 보세요!</div>';

    el.innerHTML =
      '<div class="orig-arena orig-arena-weekly" id="orig-arena-weekly" data-view="weekly" data-week="' + esc(cur) + '" data-prev="' + esc(prev) + '" data-conn="' + conn.k + '">' +
        '<header class="orig-q-head orig-q-subhead">' +
          '<button type="button" class="orig-q-back" data-aback="hub" aria-label="아레나 허브로">◀</button>' +
          '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">ARENA · 주간 랭킹</div><h1 class="orig-q-title">🏆 주간 전체 랭킹</h1></div>' +
          hubStaminaHTML() +
        '</header>' +
        '<div class="ow-season" id="orig-weekly-season" data-week="' + esc(cur) + '" data-next-reset="' + reset + '">' +
          '<div class="ow-season-top"><span class="ow-season-code">' + esc(d.weekId || cur) + ' 시즌</span><span class="ow-conn ' + conn.cls + '" id="orig-weekly-conn" data-state="' + conn.k + '">' + esc(conn.txt) + '</span></div>' +
          '<div class="ow-season-count" id="orig-weekly-countdown">시즌 종료까지 ' + esc(fmtCountdown(remaining)) + '</div>' +
          '<div class="ow-season-bar"><i id="orig-weekly-progress" style="width:' + pct + '%"></i></div>' +
          '<div class="ow-season-note">매주 월요일 00:00 (KST) 새 시즌 · 주간 누적 아레나 포인트 → 최고 연승 → 최근 갱신 순</div>' +
        '</div>' +
        claimHtml +
        '<div class="ow-me" id="orig-weekly-me" data-rank="' + myRank + '" data-score="' + W.score + '" data-best="' + W.bestStreak + '" data-wins="' + W.wins + '" data-losses="' + W.losses + '">' +
          '<span class="ow-me-rank">' + (myRank ? ('#' + myRank) : '—') + '</span>' +
          '<div class="ow-me-txt"><b>내 주간 순위 <span class="ow-me-total">/ ' + fmt(d.total || 0) + '명</span></b>' +
            '<small>🏆 ' + fmt(W.score) + '점 · 🔥 최고 ' + W.bestStreak + '연승 · ' + W.wins + '승 ' + W.losses + '패</small>' +
            (title ? '<span class="ow-title-badge t-' + title.id + '">' + esc(title.label) + '</span>' : '') +
          '</div>' +
          '<button type="button" class="ow-refresh" id="orig-weekly-refresh">↻ 새로고침</button>' +
        '</div>' +
        '<div class="orig-sec-head"><span class="ow-sec-title">TOP 50 리더보드</span><span class="ow-board-total">참가 ' + fmt(d.total || 0) + '명</span></div>' +
        '<div class="ow-board" id="orig-weekly-board">' + boardHtml + '</div>' +
        rewardTableHTML() +
        '<div class="orig-q-foot">아레나(뉴비·루키·베테랑·드래프트·PvP·클래식) 경기마다 주간 점수가 자동 제출됩니다. 승리 80점 + 연승 30×n · 매주 월요일 00:00 (KST) 새 시즌 시작, 지난주 순위 보상은 이번 주에 수령!</div>' +
      '</div>';

    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-aback],[data-arena-stamina],[data-go="weekly"],#orig-weekly-refresh,#orig-weekly-claim') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.arenaStamina) { try { if (O.Quest && O.Quest.openStaminaModal) O.Quest.openStaminaModal(); } catch (err) { } return; }
      if (t.dataset.aback === 'hub') { stopWeeklyTimer(); arenaView = 'hub'; renderArenaTab(); return; }
      if (t.id === 'orig-weekly-refresh') { refreshWeekly(); return; }
      if (t.id === 'orig-weekly-claim') { openClaimConfirm(); return; }
    };
    startWeeklyTimer();
  }

  function ensureWeeklyLoaded() {
    const cur = isoWeekId();
    if (weeklyLoading) return;
    if (weeklyData.loadedAt && weeklyData.weekId === cur && Date.now() - weeklyData.loadedAt < 30000) return;
    weeklyLoading = true;
    loadWeekly().then(function () { return probeClaim(false); }).catch(function () { }).then(function () {
      weeklyLoading = false;
      if (arenaView === 'weekly') renderArenaTab();
    });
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
     v100: 🏆 아레나 연속 자동 · GM ∞ 무제한 판정 헬퍼
     ------------------------------------------------------------
     · arenaIsGm()            — 관리자(Core.isOwner) 여부 (원격 서브 관리자 포함)
     · arenaContinueState()   — 연속 자동 가능 여부 { ok, reason, ... }
         GM → 항상 ok(무제한 ∞) · 일반 유저 → 일일 횟수 · 스태미나 · (새 도전) 입장 골드 확인
     · arenaStopReason()      — 안전 정지 사유 문구 (일일 횟수 완료 · 스태미나 부족 · 입장 골드 부족)
     ============================================================ */
  function arenaIsGm() { try { return !!(Core() && Core().isOwner && Core().isOwner()); } catch (e) { return false; } }
  function arenaContinueState(m, sm, opts) {
    opts = opts || {};
    const C = Core();
    const isGM = !!(C && C.isOwner && C.isOwner());
    if (isGM) return { ok: true, reason: 'gm', isGM: true };
    if (m.dailyLimit != null && (Number(sm.used) || 0) >= m.dailyLimit) return { ok: false, reason: 'daily', isGM: false };
    const cost = m.stamina || 0;
    if (cost > 0) {
      let st = null;
      try { st = (O.Stamina && O.Stamina.info) ? O.Stamina.info() : null; } catch (e) { st = null; }
      if (st && !st.unlimited && (Number(st.cur) || 0) < cost) return { ok: false, reason: 'stamina', cost: cost, isGM: false };
    }
    if (opts.newRun && m.entryGold) {
      const gold = (C && C.wallet) ? (Number(C.wallet.gold) || 0) : 0;
      if (gold < m.entryGold) return { ok: false, reason: 'gold', need: m.entryGold, isGM: false };
    }
    return { ok: true, reason: (m.dailyLimit == null ? 'free' : 'remaining'), isGM: false };
  }
  function arenaStopReason(st) {
    if (st.reason === 'daily') return '오늘 도전 횟수 완료';
    if (st.reason === 'stamina') return '스태미나 부족 (필요 ⚡' + st.cost + ')';
    if (st.reason === 'gold') return '입장 골드 부족 (' + fmt(st.need) + 'G 필요)';
    return '진행할 수 없습니다';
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
    /* 일일 도전 횟수 (v100: GM ∞ 무제한 — 검사 건너뜀) */
    if (m.dailyLimit != null && !isGM && sm.used >= m.dailyLimit) {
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
    /* 스태미나 연동 (v100: GM ∞ 무제한 · 0이면 무료) */
    const cost = m.stamina || 0;
    if (cost > 0 && !isGM) {
      const sp = (O.Stamina && O.Stamina.spend) ? O.Stamina.spend(cost) : { ok: true };
      if (!sp.ok) {
        toast('스태미나가 부족합니다 (필요 ⚡' + cost + ' — 현재 ' + sp.cur + ')');
        try { if (O.Quest && O.Quest.openStaminaModal) O.Quest.openStaminaModal(); } catch (e) { }
        return false;
      }
    }
    /* 도전 횟수 소모 (v100: GM ∞ 무제한 — 차감 없음) */
    if (!isGM) sm.used = (Number(sm.used) || 0) + 1;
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
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: run.deckCards.slice(), deckName: '아레나 덱', heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
        p1: { uid: 'arena_' + modeId, name: aiDeck.name, heroImg: 'assets/bg/portraits/boss' + (1 + rnd(6)) + '.webp', heroName: m.name, deck: aiDeck.cards, deckName: aiDeck.name, isAI: true, ai: aiB.ai, heroSkin: C.heroSkinForDeck(aiDeck.cards) }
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
      const isGM = !!(C && C.isOwner && C.isOwner());
      run.battles = (Number(run.battles) || 0) + 1;
      const rewards = [];
      if (win) {
        run.streak += 1; run.wins += 1; sm.wins = (Number(sm.wins) || 0) + 1;
        const gain = 80 + 30 * run.streak;          /* 승리 기본 80 + 연승 30×n */
        run.score += gain;
        try { recordWeekly(true, { gain: gain, streak: run.streak, mode: modeId }); } catch (eW) { }   /* v71: 주간 서버 랭킹 자동 제출 */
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
        const canMore = isGM || m.dailyLimit == null || sm.used < m.dailyLimit;
        const cont = arenaContinueState(m, sm, { newRun: false });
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
        /* v100: 🏆 아레나 5종(뉴비·루키·베테랑·드래프트·PvP 고스트 AI 포함) 연속 자동 — 승리 시 1.5초 후 다음 상대 자동 도전
           · GM ∞ 무제한 · 일반 유저는 잔여 횟수/스태미나가 없으면 안전 정지 (사람과의 PvP는 이 파일 대상이 아님) */
        if (cont.ok) autoContinue({ mode: 'arena', label: '🏆 ' + m.name + ' ' + (run.streak + 1) + '연승 다음 상대 자동 도전', delay: 1500, run: function () { return startBattle(modeId); } });
        else autoStop('🔁 연속 자동 정지 — 🏆 ' + m.name + ' ' + arenaStopReason(cont));
      } else {
        run.losses += 1;
        if (run.streak > sm.bestStreak) sm.bestStreak = run.streak;
        sm.losses = (Number(sm.losses) || 0) + 1;
        try { recordWeekly(false, { streak: run.streak, mode: modeId }); } catch (eW) { }   /* v71: 주간 서버 랭킹 자동 제출 */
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
        /* v100: 🏆 패배해도 자동 재도전 — 1.8초 후 같은 아레나 다시 도전 (GM ∞ 무제한 · 일반 유저는 잔여 횟수·스태미나·입장 골드 충분할 때만 · 부족하면 안전 정지) */
        const retry = arenaContinueState(m, sm, { newRun: true });
        if (retry.ok) autoContinue({ mode: 'arena', label: '🏆 ' + m.name + ' 패배 후 자동 재도전', delay: 1800, run: function () { return startBattle(modeId); } });
        else autoStop('🔁 연속 자동 정지 — 🏆 ' + m.name + ' 패배 (' + run.streak + '연승에서 도전 종료) · ' + arenaStopReason(retry));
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
    try { submitWeekly(); } catch (eW) { }   /* v71: 정산 시 주간 랭킹 재제출 */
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
    /* v96: 🔁 GM 연속 자동 — 최대 연승 완주/정산 시 정지 (수동 정산 클릭은 타이머만 정리) */
    const aoS = AC();
    if (aoS) {
      if (opts.maxed || opts.auto) aoS.stopWithToast('🔁 연속 자동 정지 — 🏆 ' + m.name + ' 최대 ' + summary.streak + '연승 완주! (' + fmt(summary.score) + '점 · 등급 ' + grade.name + ')');
      else aoS.cancel('finish');
    }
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
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: myDeck.slice(), deckName: '내 덱', heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
        p1: { uid: 'train_' + kind, name: aiName, heroImg: 'assets/bg/portraits/boss' + (1 + rnd(6)) + '.webp', heroName: tr.name, deck: aiDeck, deckName: aiDeckName, isAI: true, ai: tr.ai, heroSkin: C.heroSkinForDeck(aiDeck) }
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
    /* v96: 🔁 GM 연속 자동 — 특훈 승리 시 같은 특훈 자동 재도전 · 패배 시 정지 */
    if (win) autoContinue({ mode: 'arena-training', label: (tr.icon || '🐱') + ' ' + tr.name + ' 특훈 자동 재도전', delay: 1500, run: function () { return startTraining(kind); } });
    else autoStop('🔁 연속 자동 정지 — ' + (tr.icon || '🐱') + ' ' + tr.name + ' 특훈 패배');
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
    /* v100: GM 은 오늘 N/M 대신 👑 ∞ 무제한 (아레나 5종 전부) */
    const usedTxt = isGM ? '👑 ∞ 무제한' : (m.dailyLimit != null ? ('오늘 ' + sm.used + '/' + m.dailyLimit) : ('횟수 무제한' + (m.stamina ? (' · ⚡' + m.stamina) : '')));
    const maxTxt = m.maxStreak ? ('최대 ' + m.maxStreak + '연승') : '최대 연승 무제한';
    const penTxt = m.penalty ? '연승 체력 −1' : '체력 패널티 없음';
    const run = sm.run;
    return '<button type="button" class="orig-arena-card' + (locked ? ' locked' : '') + (run ? ' running' : '') + '" id="orig-arena-card-' + m.id + '" data-arena-mode="' + m.id + '" data-locked="' + (locked ? '1' : '0') + '" data-gm="' + (isGM ? '1' : '0') + '" data-status="' + (locked ? 'locked' : (run ? 'running' : 'open')) + '">' +
      '<span class="oac-top"><span class="oac-ico">' + m.icon + '</span><span class="oac-name">' + esc(m.name) + '</span><span class="oac-tag">' + esc(m.tag) + '</span></span>' +
      '<span class="oac-desc">' + esc(m.short) + '</span>' +
      '<span class="oac-chips"><span class="oac-chip' + (isGM ? ' gm' : '') + '" id="orig-arena-chip-' + m.id + '">' + esc(usedTxt) + '</span><span class="oac-chip">' + esc(maxTxt) + '</span><span class="oac-chip' + (m.penalty ? ' pen' : ' good') + '">' + esc(penTxt) + '</span></span>' +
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
        hubWeeklyHTML() +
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
      const t = e.target.closest ? e.target.closest('[data-arena-mode],[data-train],[data-go],[data-claim],[data-arena-stamina],#orig-arena-de-toggle') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.arenaStamina) { try { if (O.Quest && O.Quest.openStaminaModal) O.Quest.openStaminaModal(); } catch (err) { } return; }
      if (t.id === 'orig-arena-de-toggle') { if (O.toggleDayEffect) O.toggleDayEffect(); renderArenaTab(); return; }
      if (t.dataset.train) { startTraining(t.dataset.train); return; }
      if (t.dataset.go === 'weekly') { arenaView = 'weekly'; renderArenaTab(); return; }
      if (t.dataset.claim) { openClaimConfirm(); return; }
      if (t.dataset.go === 'classic') { arenaView = 'classic'; renderArenaTab(); return; }
      if (t.dataset.arenaMode) { arenaView = t.dataset.arenaMode; renderArenaTab(); return; }
    };
    /* v71: 지난주 보상 수령 가능 여부를 조용히 확인 — 상태가 바뀌면 배너를 갱신한다 */
    try {
      probeClaim(false).then(function () {
        if (arenaView !== 'hub') return;
        const prev = prevWeekId();
        const lc = localClaimed(prev);
        const cl = (weeklyClaim.weekId === prev) ? weeklyClaim : null;
        const claimed = !!(lc || (cl && cl.claimed));
        const claimable = !claimed && cl && cl.rank > 0;
        const key = claimable ? ('c' + cl.rank) : (claimed ? 'd' : 'n');
        if (key !== hubShownClaimKey) renderArenaTab();
      });
    } catch (eP) { }
  }

  function renderMode(el, modeId) {
    const m = MODES[modeId]; const S = readState(); const sm = S.modes[modeId]; const run = sm.run;
    const C = Core(); const isGM = !!(C.isOwner && C.isOwner());
    const locked = !!(m.levelMax && C.level() >= m.levelMax && !isGM);
    const streak = run ? run.streak : 0;
    const nextHp = startHpFor(modeId, streak);
    const aiB = aiBuffFor(modeId, streak);
    /* v100: GM ∞ 무제한 — 오늘 도전 값 · 잔여 판정 · 소진 판정 모두 GM 예외 */
    const usedTxt = isGM ? '👑 ∞ 무제한' : (m.dailyLimit != null ? (sm.used + ' / ' + m.dailyLimit) : '무제한');
    const canMore = isGM || (m.dailyLimit == null || sm.used < m.dailyLimit);
    const exhausted = !isGM && (m.dailyLimit != null && sm.used >= m.dailyLimit);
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
      '<div class="orig-arena" id="orig-arena-mode" data-view="mode" data-mode="' + modeId + '" data-streak="' + streak + '" data-score="' + (run ? run.score : 0) + '" data-used="' + sm.used + '" data-gm="' + (isGM ? '1' : '0') + '" data-next-hp="' + nextHp + '">' +
        '<header class="orig-q-head orig-q-subhead">' +
          '<button type="button" class="orig-q-back" data-aback="hub" aria-label="아레나 허브로">◀</button>' +
          '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">ARENA · ' + esc(m.name) + '</div><h1 class="orig-q-title">' + m.icon + ' ' + esc(m.name) + '</h1></div>' +
          hubStaminaHTML() +
        '</header>' +
        '<div class="orig-arena-info" id="orig-arena-info"><span class="oai-tag">' + esc(m.tag) + '</span> <span class="oai-desc">' + esc(m.desc) + '</span></div>' +
        '<div class="orig-arena-rule" id="orig-arena-rule">' +
          '<div class="oarow"><span>오늘 도전</span> <b id="orig-arena-used"' + (isGM ? ' class="gm"' : '') + '>' + esc(usedTxt) + '</b></div>' +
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
      stopWeeklyTimer();
      const r = (MD.UI && MD.UI.renderers) ? MD.UI.renderers : null;
      if (r && r.classicArena) r.classicArena();
      injectClassicArenaBar(el);
      return;
    }
    if (arenaView === 'weekly') { ensureWeeklyLoaded(); renderWeekly(el); return; }
    stopWeeklyTimer();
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
    randomDeck: randomDeck,
    activeTitle: activeTitle,
    /* v100: 🏆 아레나 연속 자동 · GM ∞ 무제한 판정 헬퍼 공개 */
    isGM: arenaIsGm,
    continueState: arenaContinueState,
    /* v71: 🏆 주간 서버 전체 랭킹 · 주간 특별 보상 공개 API */
    weekly: {
      KEY: WEEKLY_KEY, CLAIM_KEY: WEEKLY_CLAIM_KEY, TITLES_KEY: TITLES_KEY, CHAMPION_CARD: CHAMPION_CARD,
      REWARDS: WEEKLY_REWARDS, TITLES: TITLE_DEFS, TITLE_DEFS: TITLE_DEFS,
      isoWeekId: isoWeekId, prevWeekId: prevWeekId, nextResetAt: nextWeekResetAt,
      state: readWeekly, claims: readClaims, titles: readTitles, activeTitle: activeTitle,
      title: function (id) { return TITLE_DEFS[id] || null; },
      record: recordWeekly, submit: submitWeekly, load: loadWeekly, probeClaim: probeClaim, refresh: refreshWeekly,
      data: function () { return weeklyData; }, claimStatus: function () { return weeklyClaim; },
      claim: claimPrevWeek, openClaim: openClaimConfirm, rewardForRank: rewardForRank, applyReward: applyArenaReward,
      grantTitle: grantTitle, sortEntries: sortEntries, fmtCountdown: fmtCountdown
    }
  };

  /* 화면 이동 시 허브 뷰 초기화 (orig-ui/quest onShow 래핑) */
  try {
    const prevOnShow = O.onShow;
    if (typeof prevOnShow === 'function') {
      O.onShow = function (id) {
        try { prevOnShow(id); } catch (e) { }
        if (id !== 'arena' && id !== 'battle') arenaView = 'hub';
        else if (id === 'arena' && arenaView !== 'classic' && arenaView !== 'weekly' && !MODES[arenaView]) arenaView = 'hub';
      };
    }
  } catch (e) { }

})(window.MD);
