/* ============================================================
   마비노기 듀얼: 에린 아레나 — v89~v90 「내 덱 도전」 엔드게임 (orig-endgame.js · MD.Orig.Endgame)
   ------------------------------------------------------------
   · v89 🗼 무한의 탑 (Infinite Tower) — 내 덱(Core.activeDeck()) 전용 끝없는 층별 PvE
     - 층별 결정적 시드(floor * 7919 + 104729 + 89)로 874장 카탈로그에서 AI 덱 생성
       (층수 구간별 속성 테마 · 등급 가중치 스케일 · AI 난이도 easy→normal→hard 자동 상승)
     - 5의 배수 보스층(👑 보스 강화): 적 시작 HP +10 · 매 턴 시작 시 적 랜덤 속성 자원 +1
     - 10의 배수 시련층(🌀 주문 폭주): 양측 시작 자원 +1 · 매 턴 시작 시 양측 마나 +1 · 마나/주문 중심 적 덱 · 적 HP +10
     - 5/10/15/20/30/50층 마일스톤(보석 · 골드 · 공방 아이템 · 팩 · 칭호) — md_tower_claimed 로 중복 수령 차단
     - 저장 키: md_tower_floor(도전 층) · md_tower_best(최고 클리어 층) · md_tower_claimed(수령 마일스톤) · md_tower_titles(칭호)
   · v90 ⚔️ 에린 로그라이크 원정 (Roguelike Expedition) — 내 덱 12장 · 총 10전 연속 원정 · HP 승계 · 유물 3택 1
     - 저장 키: md_expedition_run(진행 상태 · HP · 유물 · 출발 덱 스냅샷 · 시드) · md_expedition_best(최고 스테이지)
       · md_expedition_clears(완주 횟수) · md_expedition_titles(칭호) · md_expedition_claims(완주 보상 수령한 원정 ID · 중복 차단)
     - 10전 연속: 1~4전 입문 · 5전 중간보스(HP +8 · AI intermediate) · 10전 최종보스(HP +16 · AI master) · 유물 17종(중첩 가능)
     - engine.js state.meta.expedition 훅으로 유물 효과를 실제 전투에 반영 (첫 턴 자원 · 턴 마나/회복 · 소환 버프 · 주문 피해 · 죽음 환원 · 보호막)
   · v91~v92 에서 같은 파일에 주간 거대 보스 · 제약 챌린지를 이어 붙인다
     (피클 미니앱 80파일 한도를 넘지 않도록 새 파일을 더 만들지 않는다).
   ------------------------------------------------------------
   · data.js · core.js 는 수정하지 않는다. engine.js 는 state.meta.tower / state.meta.expedition 훅만 추가(v89 · v90).
   · 신규 DOM/CSS 는 모두 .orig-tower* / #orig-tower* / .orig-tms* / #orig-hub-tower / .orig-exp* / #orig-exp* / #orig-expedition* 접두사.
   ============================================================ */
(function (MD) {
  'use strict';
  const O = MD.Orig = MD.Orig || {};
  const EG = O.Endgame = O.Endgame || {};
  EG.VERSION = 'v90';

  const Core = () => MD.Core;
  const UI = () => MD.UI;
  const E = () => MD.Engine;
  const Store = () => MD.Store;
  const Packs = () => MD.Packs;
  const esc = (s) => (MD.UI && MD.UI.esc) ? MD.UI.esc(s) : String(s == null ? '' : s);
  const fmt = (n) => (Number(n) || 0).toLocaleString('ko-KR');
  function clickSfx() { try { const a = MD.Audio; if (a) { if (a.unlock) a.unlock(); if (a.click) a.click(); } } catch (e) { } }
  function toast(msg, ms) { try { if (MD.UI && MD.UI.toast) MD.UI.toast(msg, ms); } catch (e) { } }
  function rnd(n) { return Math.floor(Math.random() * n); }

  /* ============================================================
     1. 🗼 무한의 탑 — 상수 · 저장 · 층별 특수 룰 · 스케일링
     ============================================================ */
  const TOWER = {
    FLOOR_KEY: 'md_tower_floor', BEST_KEY: 'md_tower_best', CLAIMED_KEY: 'md_tower_claimed', TITLES_KEY: 'md_tower_titles',
    SEED_MUL: 7919, SEED_BASE: 104729 + 89,
    BASE_HP: 18, HP_PER_FLOOR: 2, BOSS_HP_BONUS: 10, HP_CAP: 200,
    GOLD_BASE: 150, GOLD_PER_FLOOR: 25, EXP_CLEAR: 30, EXP_MS: 50
  };
  const TOWER_ATTRS = ['G', 'M', 'L', 'D', 'N'];
  const TOWER_AI = {
    beginner: { id: 'beginner', key: 'easy', label: '쉬움' },
    intermediate: { id: 'intermediate', key: 'normal', label: '보통' },
    master: { id: 'master', key: 'hard', label: '어려움' }
  };
  /* 층별 마일스톤 — 5 · 10 · 15 · 20 · 30 · 50층 (중복 수령 절대 차단: md_tower_claimed) */
  const TOWER_MILESTONES = [
    { floor: 5, icon: '🎁', title: '탑의 등반가', titleIcon: '🗼', gold: 1000, gems: 30, items: [{ id: 'rate_scroll', n: 1 }], packs: [] },
    { floor: 10, icon: '🎁', title: '구름 위의 도전자', titleIcon: '☁️', gold: 2500, gems: 60, items: [{ id: 'artisan_hammer', n: 1 }], packs: [{ id: 'premium', n: 1 }] },
    { floor: 15, icon: '🎁', title: '하늘을 걷는 자', titleIcon: '🪜', gold: 4000, gems: 80, items: [{ id: 'rate_scroll', n: 2 }], packs: [{ id: 'premium', n: 1 }] },
    { floor: 20, icon: '🎁', title: '폭풍의 정복자', titleIcon: '🌩️', gold: 6000, gems: 120, items: [{ id: 'protect_charm', n: 1 }], packs: [{ id: 'royal', n: 1 }] },
    { floor: 30, icon: '🎁', title: '천공의 지배자', titleIcon: '👑', gold: 10000, gems: 180, items: [{ id: 'artisan_hammer', n: 2 }, { id: 'protect_charm', n: 1 }], packs: [{ id: 'royal', n: 2 }] },
    { floor: 50, icon: '🎁', title: '무한의 탑 주인', titleIcon: '♾️', gold: 25000, gems: 300, items: [{ id: 'protect_charm', n: 2 }, { id: 'rate_scroll', n: 3 }], packs: [{ id: 'royal', n: 3 }] }
  ];

  function tGet(key, def) { try { const v = Store().get(key, def); return (v == null) ? def : v; } catch (e) { return def; } }
  function tSet(key, v) { try { Store().set(key, v); } catch (e) { } }
  function toInt(v, def) { const n = Math.floor(Number(v)); return isFinite(n) ? n : def; }
  function towerFloor() { const n = toInt(tGet(TOWER.FLOOR_KEY, 1), 1); return n >= 1 ? n : 1; }
  function towerBest() { const n = toInt(tGet(TOWER.BEST_KEY, 0), 0); return n >= 0 ? n : 0; }
  function saveTowerFloor(n) { tSet(TOWER.FLOOR_KEY, Math.max(1, toInt(n, 1))); }
  function saveTowerBest(n) { tSet(TOWER.BEST_KEY, Math.max(0, toInt(n, 0))); }
  function towerClaimed() {
    const a = tGet(TOWER.CLAIMED_KEY, []);
    if (!Array.isArray(a)) return [];
    return a.map(function (x) { return toInt(x, 0); }).filter(function (x) { return x > 0; });
  }
  function saveTowerClaimed(list) {
    const uniq = [];
    (list || []).forEach(function (x) { const n = toInt(x, 0); if (n > 0 && uniq.indexOf(n) < 0) uniq.push(n); });
    uniq.sort(function (a, b) { return a - b; });
    tSet(TOWER.CLAIMED_KEY, uniq);
  }
  function towerTitles() {
    const a = tGet(TOWER.TITLES_KEY, []);
    return Array.isArray(a) ? a.slice() : [];
  }
  function saveTowerTitles(list) { tSet(TOWER.TITLES_KEY, list.slice()); }
  function milestoneByFloor(floor) {
    const f = toInt(floor, 0);
    for (let i = 0; i < TOWER_MILESTONES.length; i++) { if (TOWER_MILESTONES[i].floor === f) return TOWER_MILESTONES[i]; }
    return null;
  }

  /* ---------- 층별 특수 룰 ----------
     ordinary: 특수 룰 없음 (내 덱으로 시원하게 돌파하는 템포)
     boss   : 5의 배수(10의 배수 제외) — 👑 보스 강화 (적 HP +10 · 매 턴 시작 시 적 랜덤 자원 +1)
     trial  : 10의 배수 — 🌀 주문 폭주 (양측 시작 자원 +1 · 매 턴 시작 시 양측 마나 +1 · 마나/주문 중심 적 덱 · 적 HP +10) */
  function towerRuleFor(floor) {
    const f = Math.max(1, toInt(floor, 1));
    if (f % 10 === 0) {
      return {
        id: 'trial', floor: f, icon: '🌀', name: '주문 폭주', tag: '시련층', short: '시련층 · 주문 폭주',
        desc: '양측 시작 자원 +1 · 매 턴 시작 시 양측 마나 +1 · 마나/주문 중심 적 덱 · 적 HP +10',
        hpBonus: TOWER.BOSS_HP_BONUS, enemyRes: 0, manaFlood: 1, startBonus: { me: 1, enemy: 1 }
      };
    }
    if (f % 5 === 0) {
      return {
        id: 'boss', floor: f, icon: '👑', name: '보스 강화', tag: '보스층', short: '보스층 · 보스 강화',
        desc: '적 시작 HP +10 · 매 턴 시작 시 적 랜덤 속성 자원 +1',
        hpBonus: TOWER.BOSS_HP_BONUS, enemyRes: 1, manaFlood: 0, startBonus: null
      };
    }
    return {
      id: 'normal', floor: f, icon: '🗼', name: '일반층', tag: '일반층', short: '일반층',
      desc: '특수 룰 없음 — 내 덱으로 시원하게 돌파',
      hpBonus: 0, enemyRes: 0, manaFlood: 0, startBonus: null
    };
  }

  /* 적 영웅 HP: 1층 18 → 매 층 +2 · 5층 단위 보스/시련층 +10 · 상한 200 */
  function towerEnemyHp(floor) {
    const f = Math.max(1, toInt(floor, 1));
    let hp = TOWER.BASE_HP + (f - 1) * TOWER.HP_PER_FLOOR;
    if (f % 5 === 0) hp += TOWER.BOSS_HP_BONUS;
    return Math.max(1, Math.min(TOWER.HP_CAP, hp));
  }

  /* AI 난이도: 1~4층 easy(beginner) → 5~9층 normal(intermediate) → 10층+ hard(master) */
  function towerAiFor(floor) {
    const f = Math.max(1, toInt(floor, 1));
    if (f >= 10) return TOWER_AI.master;
    if (f >= 5) return TOWER_AI.intermediate;
    return TOWER_AI.beginner;
  }

  /* ---------- 결정적 난수 (mulberry32) — 같은 층은 언제나 같은 상대 덱 ---------- */
  function towerSeed(floor) {
    const f = Math.max(1, toInt(floor, 1));
    return ((f * TOWER.SEED_MUL) + TOWER.SEED_BASE) >>> 0;
  }
  function towerRng(seed) {
    let a = (seed >>> 0);
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* 874장 카탈로그 풀 — 스토리 전용(보스) · 출석 · 이벤트 · 아레나 · 히든(미보유 마스킹) 전용 카드는 제외해
     스포일러/전용 등급이 AI 덱에 섞이지 않게 한다(수집 가능한 전체 카드 풀). */
  function towerPool() {
    return (MD.CARDS || []).filter(function (c) {
      return c && c.id && c.lv && c.lv[0] && c.attr && !c.storyOnly && !c.attendanceOnly && !c.eventOnly && !c.arenaOnly && !c.hiddenUntilOwned;
    });
  }
  /* 층수 구간별 등급 가중치 — 1~4층 입문(일반/희귀) → 5~9층 희귀/영웅급 → 10층+ 전설/신화 비중 상승 */
  function towerRarityWeights(floor) {
    const f = Math.max(1, toInt(floor, 1));
    if (f <= 4) return { common: 60, rare: 32, epic: 8, legend: 0, hero: 0, primordial: 0 };
    if (f <= 9) return { common: 6, rare: 40, epic: 42, legend: 12, hero: 0, primordial: 0 };
    if (f <= 19) return { common: 0, rare: 4, epic: 34, legend: 42, hero: 18, primordial: 2 };
    return { common: 0, rare: 0, epic: 24, legend: 36, hero: 30, primordial: 10 };
  }
  function towerThemeAttr(floor, rule) {
    const f = Math.max(1, toInt(floor, 1));
    const r = rule || towerRuleFor(f);
    if (r.id === 'trial') return 'M';                        /* 시련층은 마나 테마 고정 */
    return TOWER_ATTRS[(f - 1) % TOWER_ATTRS.length];
  }
  function towerWeightedPick(list, weights, rng) {
    let total = 0;
    for (let i = 0; i < list.length; i++) total += (weights[list[i].rarity] || 0);
    if (total <= 0) return list[Math.floor(rng() * list.length) % list.length];
    let x = rng() * total, acc = 0;
    for (let i = 0; i < list.length; i++) {
      acc += (weights[list[i].rarity] || 0);
      if (x < acc) return list[i];
    }
    return list[list.length - 1];
  }
  /* 적 덱 12장 — 결정적(층 고정) · 중복 0 · 최대 3속성 · 층수에 따라 강해짐 */
  function towerEnemyDeck(floor, ruleArg) {
    const f = Math.max(1, toInt(floor, 1));
    const rule = ruleArg || towerRuleFor(f);
    const rng = towerRng(towerSeed(f));
    const pool = towerPool();
    const weights = towerRarityWeights(f);
    const theme = towerThemeAttr(f, rule);
    const ti = TOWER_ATTRS.indexOf(theme);
    const second = TOWER_ATTRS[(ti + 2) % TOWER_ATTRS.length];
    const costCap = (f <= 2) ? 2 : (f <= 4 ? 3 : 99);        /* 입문 1~4층은 저코스트 위주 */
    const used = {};
    const picked = [];
    function candidates(attr, spellOnly) {
      const out = [];
      for (let i = 0; i < pool.length; i++) {
        const c = pool[i];
        if (used[c.id]) continue;
        if (attr && c.attr !== attr) continue;
        if (spellOnly === true && c.type !== 'spell') continue;
        if (spellOnly === false && c.type !== 'creature') continue;
        if (costCap < 99 && ((c.lv[0].cost || 0) > costCap)) continue;
        if ((weights[c.rarity] || 0) <= 0) continue;
        out.push(c);
      }
      return out;
    }
    function take(attr, spellOnly) {
      let cs = candidates(attr, spellOnly);
      if (!cs.length && spellOnly != null) cs = candidates(attr, null);
      if (!cs.length && attr) cs = candidates(null, spellOnly);
      if (!cs.length) cs = candidates(null, null);
      if (!cs.length) {
        /* 가중치 0 등급이라 아무도 없을 때(이론상 미도달) — 가중치 무시하고 하나 고른다 */
        for (let i = 0; i < pool.length && !cs.length; i++) { const c = pool[i]; if (!used[c.id] && (!attr || c.attr === attr)) cs.push(c); }
      }
      if (!cs.length) return false;
      const c = towerWeightedPick(cs, weights, rng);
      picked.push(c.id); used[c.id] = 1;
      return true;
    }
    if (rule.id === 'trial') {
      /* 시련층: 마나 테마 주문 7장 + 마나 크리처 3장 + 다른 속성 주문 2장 = 주문 9장 */
      for (let i = 0; i < 7; i++) take(theme, true);
      for (let i = 0; i < 3; i++) take(theme, false);
      for (let i = 0; i < 2; i++) take(second, true);
    } else {
      for (let i = 0; i < 8; i++) take(theme, null);
      for (let i = 0; i < 4; i++) take(second, null);
    }
    return picked;
  }

  function towerThemeName(attr) {
    const a = (MD.ATTRS && MD.ATTRS[attr]) ? MD.ATTRS[attr] : null;
    return a ? a.name : attr;
  }
  function towerEnemyInfo(floor) {
    const f = Math.max(1, toInt(floor, 1));
    const rule = towerRuleFor(f);
    const ai = towerAiFor(f);
    const deck = towerEnemyDeck(f, rule);
    const theme = towerThemeAttr(f, rule);
    const rar = { common: 0, rare: 0, epic: 0, legend: 0, hero: 0, primordial: 0 };
    let spells = 0;
    deck.forEach(function (id) { const c = MD.CARD[id] || (poolIndex()[id]); if (!c) return; if (rar[c.rarity] != null) rar[c.rarity]++; if (c.type === 'spell') spells++; });
    const names = { trial: '주문 폭주의 마도왕', boss: '탑의 수호 기사단장' };
    const name = (names[rule.id] || ('무한의 탑 ' + f + '층 수호자'));
    const img = 'assets/bg/portraits/boss' + (1 + ((f * 7) % 30)) + '.webp';
    return {
      floor: f, rule: rule, ai: ai, hp: towerEnemyHp(f), deck: deck, themeAttr: theme, themeName: towerThemeName(theme),
      rarity: rar, spells: spells, name: name, heroName: '🗼 무한의 탑 ' + f + '층',
      deckName: towerThemeName(theme) + ' 테마 · ' + rule.name, img: img
    };
  }
  let _poolIdx = null;
  function poolIndex() {
    if (_poolIdx && _poolIdx._n === (MD.CARDS || []).length) return _poolIdx;
    const m = { _n: (MD.CARDS || []).length };
    (MD.CARDS || []).forEach(function (c) { if (c && c.id) m[c.id] = c; });
    _poolIdx = m;
    return m;
  }

  function towerFloorReward(floor) {
    const f = Math.max(1, toInt(floor, 1));
    return {
      gold: TOWER.GOLD_BASE + f * TOWER.GOLD_PER_FLOOR,
      gems: (f % 10 === 0) ? 8 : (f % 5 === 0 ? 5 : 1),
      exp: TOWER.EXP_CLEAR
    };
  }

  function milestoneRewardText(ms) {
    if (!ms) return '';
    const C = Core();
    const parts = [];
    if (ms.gold) parts.push('💰 ' + fmt(ms.gold) + ' G');
    if (ms.gems) parts.push('💎 ' + ms.gems);
    (ms.items || []).forEach(function (it) {
      const d = (C && C.shopItem) ? C.shopItem(it.id) : null;
      parts.push(((d && d.icon) ? d.icon + ' ' : '🎒 ') + ((d && d.name) || it.id) + ' ×' + it.n);
    });
    (ms.packs || []).forEach(function (p) {
      const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {};
      parts.push('🎒 ' + (pk.short || pk.name || p.id) + ' ×' + p.n);
    });
    if (ms.title) parts.push('🏅 칭호 「' + (ms.titleIcon || '') + ' ' + ms.title + '」');
    return parts.join(' · ');
  }
  function nextMilestone() {
    const best = towerBest(); const claimed = towerClaimed();
    for (let i = 0; i < TOWER_MILESTONES.length; i++) {
      const ms = TOWER_MILESTONES[i];
      if (claimed.indexOf(ms.floor) < 0 && best < ms.floor) return ms;
    }
    for (let i = 0; i < TOWER_MILESTONES.length; i++) {
      const ms = TOWER_MILESTONES[i];
      if (claimed.indexOf(ms.floor) < 0) return ms;
    }
    return null;
  }

  /* ---------- 마일스톤 수령 — 중복 수령 절대 차단 (md_tower_claimed) ---------- */
  function towerClaimMilestone(floor) {
    const C = Core();
    const ms = milestoneByFloor(floor);
    if (!ms) return { ok: false, reason: 'no_ms', floor: floor };
    if (!C) return { ok: false, reason: 'no_core' };
    if (towerBest() < ms.floor) return { ok: false, reason: 'not_reached', need: ms.floor, best: towerBest() };
    const claimed = towerClaimed();
    if (claimed.indexOf(ms.floor) >= 0) return { ok: false, reason: 'already', floor: ms.floor };
    claimed.push(ms.floor);
    saveTowerClaimed(claimed);                  /* 지급 전에 먼저 기록 → 어떤 경로로도 중복 지급 0 */
    const rewards = [];
    if (ms.gold) { C.addGold(ms.gold); rewards.push({ txt: '💰 +' + fmt(ms.gold) + ' G' }); }
    if (ms.gems) { C.addGems(ms.gems); rewards.push({ txt: '💎 +' + ms.gems }); }
    (ms.items || []).forEach(function (it) {
      const r = (C.addItem ? C.addItem(it.id, it.n) : null);
      if (r && r.ok) {
        const d = (C.shopItem ? C.shopItem(it.id) : null) || {};
        rewards.push({ txt: ((d.icon) ? d.icon + ' ' : '🎒 ') + (d.name || it.id) + ' ×' + it.n });
      }
    });
    (ms.packs || []).forEach(function (p) {
      if (C.addOwnedPack && C.addOwnedPack(p.id, p.n)) {
        const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {};
        rewards.push({ txt: '🎒 ' + (pk.short || pk.name || p.id) + ' ×' + p.n });
      }
    });
    if (ms.title) {
      const tl = towerTitles();
      if (tl.indexOf(ms.title) < 0) { tl.push(ms.title); saveTowerTitles(tl); }
      rewards.push({ txt: '🏅 칭호 「' + (ms.titleIcon || '') + ' ' + ms.title + '」 획득!' });
    }
    try { C.addExp(TOWER.EXP_MS); rewards.push({ txt: '⭐ EXP +' + TOWER.EXP_MS }); } catch (e) { }
    return { ok: true, floor: ms.floor, ms: ms, rewards: rewards };
  }

  function towerClaimAndShow(floor) {
    const r = towerClaimMilestone(floor);
    if (!r.ok) {
      const msg = r.reason === 'already' ? '이미 ' + floor + '층 마일스톤을 받았습니다'
        : (r.reason === 'not_reached' ? (floor + '층을 클리어하면 받을 수 있습니다 (최고 ' + r.best + '층)') : '받을 수 없습니다');
      toast(msg);
      return r;
    }
    const ms = r.ms;
    Packs().showResult({
      win: true, title: 'TOWER MILESTONE',
      sub: '🎁 🗼 무한의 탑 ' + ms.floor + '층 마일스톤 — 🏅 ' + (ms.titleIcon || '') + ' ' + ms.title,
      rewards: r.rewards,
      buttons: [
        { label: '🗼 무한의 탑으로', cls: 'lg', onClick: function () { gotoView('tower'); } },
        { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
      ]
    });
    return r;
  }

  /* ============================================================
     2. 전투 시작 · 승패 처리
     ============================================================ */
  function gotoView(view) {
    const Q = O.Quest;
    if (Q && Q.setView) Q.setView(view || 'hub');
    try { UI().show('story'); } catch (e) { }
  }

  function towerStart() {
    const C = Core(), E2 = E();
    if (!C || !E2) return false;
    const f = towerFloor();
    const deck = C.activeDeck ? C.activeDeck() : null;
    if (!deck) { toast('내 덱을 불러올 수 없습니다'); return false; }
    const errs = (C.validateDeck ? C.validateDeck(deck.cards) : []) || [];
    const unknown = (deck.cards || []).filter(function (id) { return !MD.CARD[id]; });
    if (errs.length || unknown.length) {
      toast('내 덱 오류 — ' + (errs[0] || '알 수 없는 카드가 포함되어 있습니다'));
      return false;
    }
    const info = towerEnemyInfo(f);
    const rule = info.rule;
    const meta = {
      tower: {
        floor: f, rule: rule.id, ruleName: rule.name, ruleIcon: rule.icon, ruleDesc: rule.desc,
        enemyRes: rule.enemyRes || 0, manaFlood: rule.manaFlood || 0, startBonus: rule.startBonus || null,
        enemyHp: info.hp, aiTier: info.ai.key, theme: info.themeAttr
      },
      towerFloor: f, aiLevel: info.ai.id, deckRef: deck.key, deckCards: deck.cards.slice()
    };
    const stage = { no: f, title: '무한의 탑 ' + f + '층', bossName: info.name, quote: '', taunt: '', passiveText: '' };
    meta.stage = stage;
    let state;
    try {
      state = E2.newGame({
        seed: rnd(1e9) + 1, mode: 'tower', meta: meta,
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: deck.cards.slice(), deckName: deck.name, heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
        p1: { uid: 'tower_' + f, name: info.name, heroImg: info.img, heroName: info.heroName, deck: info.deck.slice(), deckName: info.deckName, isAI: true, ai: info.ai.id, bossHp: info.hp }
      });
    } catch (e) {
      console.error('tower newGame', e);
      toast('전투를 시작할 수 없습니다');
      return false;
    }
    MD.Battle.start({
      state: state, myIdx: 0, mode: 'tower', meta: meta,
      onFinish: function (win, s) { towerFinish(f, win, s); },
      onForfeit: function () { }
    });
    return true;
  }

  function towerFinish(floor, win, s) {
    try {
      const f = Math.max(1, toInt(floor, 1));
      const C = Core();
      const cur = towerFloor();
      const info = towerEnemyInfo(f);
      const rule = info.rule;
      if (win) {
        /* 중복 처리 방어 — 이 층이 이미 넘어갔다면 보상을 다시 주지 않는다 */
        if (f !== cur) {
          Packs().showResult({
            win: true, title: 'VICTORY',
            sub: '🗼 무한의 탑 ' + f + '층 — 이미 클리어한 층입니다 (현재 도전 ' + cur + '층)',
            rewards: [],
            buttons: [
              { label: '🗼 무한의 탑으로', cls: 'lg', onClick: function () { gotoView('tower'); } },
              { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
            ]
          });
          return;
        }
        const rw = towerFloorReward(f);
        const rewards = [];
        const prevBest = towerBest();
        saveTowerFloor(f + 1);
        if (f > prevBest) saveTowerBest(f);
        if (rw.gold) { C.addGold(rw.gold); rewards.push({ txt: '💰 +' + fmt(rw.gold) + ' G' }); }
        if (rw.gems) { C.addGems(rw.gems); rewards.push({ txt: '💎 +' + rw.gems }); }
        try { C.addExp(rw.exp); rewards.push({ txt: '⭐ EXP +' + rw.exp }); } catch (e) { }
        const ms = milestoneByFloor(f);
        const msReady = !!(ms && towerClaimed().indexOf(ms.floor) < 0);
        if (f > prevBest) rewards.push({ txt: '🏔 최고 기록 갱신 — ' + f + '층!' + (f === 1 ? ' (첫 등반!)' : '') });
        else rewards.push({ txt: '🏔 최고 ' + prevBest + '층' });
        const next = f + 1;
        const nextRule = towerRuleFor(next);
        const buttons = [];
        if (msReady) buttons.push({ label: '🎁 ' + f + '층 마일스톤 받기', cls: 'lg', onClick: function () { towerClaimAndShow(f); } });
        buttons.push({ label: '▶ 다음 층 — ' + next + '층 ' + nextRule.icon + ' ' + nextRule.name, cls: msReady ? '' : 'lg', onClick: function () { gotoView('tower'); } });
        buttons.push({ label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } });
        Packs().showResult({
          win: true, title: 'VICTORY',
          sub: '🗼 무한의 탑 ' + f + '층 돌파! — ' + info.name + ' 격파 (' + rule.icon + ' ' + rule.name + ')'
            + (msReady ? ' · 🎁 ' + f + '층 마일스톤을 받으세요!' : ' · 🔓 ' + next + '층 해금!'),
          rewards: rewards, buttons: buttons
        });
      } else {
        const hints = {
          boss: '👑 보스 강화 — 적이 매 턴 랜덤 자원 +1을 얻는다. 빠르게 압박하거나 덱을 바꿔 보자.',
          trial: '🌀 주문 폭주 — 양측 시작 자원 +1 · 매 턴 양측 마나 +1. 주문이 강해진 시련층이다.',
          normal: '내 덱을 바꿔 다시 도전해 보자. 층수는 그대로 유지된다.'
        };
        Packs().showResult({
          win: false, title: 'DEFEAT',
          sub: '🗼 무한의 탑 ' + f + '층 — ' + info.name + '에게 패배했습니다 (층수 유지 · 바로 재도전)',
          rewards: [{ txt: '💬 ' + hints[rule.id] }],
          buttons: [
            { label: '다시 도전 (' + f + '층)', cls: 'lg', onClick: function () { towerStart(); } },
            { label: '덱 변경', cls: '', onClick: function () { try { UI().show('deck'); } catch (e) { } } },
            { label: '🗼 무한의 탑으로', cls: 'ghost', onClick: function () { gotoView('tower'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
          ]
        });
      }
    } catch (e) {
      console.error('finishTowerBattle error', e);
      try {
        Packs().showResult({
          win: !!win, title: win ? 'VICTORY' : 'DEFEAT', sub: '무한의 탑 결과 처리 중 오류', rewards: [],
          buttons: [{ label: '🗼 무한의 탑으로', cls: 'lg', onClick: function () { gotoView('tower'); } }]
        });
      } catch (e2) { }
    }
  }

  /* ============================================================
     3. 화면 — 퀘스트 허브 요약 · 무한의 탑 진입 화면
     ============================================================ */
  function towerSummary() {
    const floor = towerFloor(); const best = towerBest();
    return { floor: floor, best: best, rule: towerRuleFor(floor), claimed: towerClaimed(), titles: towerTitles(), nextMs: nextMilestone() };
  }

  function attrChipsHTML(cards) {
    const C = Core();
    let set;
    try { set = (C && C.deckAttrSet) ? C.deckAttrSet(cards) : null; } catch (e) { set = null; }
    const arr = set ? TOWER_ATTRS.filter(function (a) { return set.has(a); }) : [];
    if (!arr.length) return '';
    return arr.map(function (a) {
      const inf = (MD.ATTRS && MD.ATTRS[a]) || { name: a, color: '#999' };
      return '<span class="otd-attr" style="--ac:' + esc(inf.color || '#999') + '" title="' + esc(inf.name || a) + ' 속성">' + esc(a) + '</span>';
    }).join('');
  }

  function msRowHTML(ms, best, claimed) {
    const isClaimed = claimed.indexOf(ms.floor) >= 0;
    const claimable = !isClaimed && best >= ms.floor;
    const st = isClaimed ? 'claimed' : (claimable ? 'claimable' : 'locked');
    const txt = milestoneRewardText(ms);
    let right;
    if (isClaimed) right = '<span class="orig-tms-state">✔ 수령 완료</span>';
    else if (claimable) right = '<button type="button" class="orig-tms-btn" data-ms-claim="' + ms.floor + '">🎁 받기 ▶</button>';
    else right = '<span class="orig-tms-state">🔒 ' + ms.floor + '층 필요</span>';
    return '<div class="orig-tms ' + st + '" data-ms-floor="' + ms.floor + '" data-state="' + st + '">' +
      '<span class="orig-tms-ico">' + (isClaimed ? '✔' : (ms.icon || '🎁')) + '</span>' +
      '<span class="orig-tms-body"><b>' + ms.floor + '층 · ' + esc((ms.titleIcon || '') + ' ' + ms.title) + '</b><span>' + esc(txt) + '</span></span>' +
      right +
    '</div>';
  }

  function renderTower(el) {
    if (!el) return;
    const C = Core();
    const st = towerSummary();
    const f = st.floor, best = st.best;
    const rule = st.rule;
    const info = towerEnemyInfo(f);
    const deck = (C && C.activeDeck) ? C.activeDeck() : { name: '내 덱', cards: [] };
    const cards = (deck.cards || []).slice();
    const errs = ((C && C.validateDeck) ? C.validateDeck(cards) : []) || [];
    const unknown = cards.filter(function (id) { return !MD.CARD[id]; });
    const deckOk = !errs.length && !unknown.length;
    const rw = towerFloorReward(f);
    const prevBest = best;
    const ruleTitle = (rule.tag && rule.tag !== rule.name) ? (rule.tag + ' · ' + rule.name) : rule.name;
    const rarTxt = [['common', '일반'], ['rare', '희귀'], ['epic', '영웅급'], ['legend', '전설'], ['hero', '신화'], ['primordial', '태초']]
      .filter(function (p) { return info.rarity[p[0]] > 0; })
      .map(function (p) { return p[1] + ' ' + info.rarity[p[0]]; }).join(' · ');
    const cardsHTML = cards.map(function (id) {
      const c = MD.CARD[id];
      const nm = c ? c.name : id;
      const url = c ? MD.Art.cardUrl(id) : '';
      return '<span class="otd-card" title="' + esc(nm) + '"><img src="' + url + '" data-art-path="' + esc(c && c.art ? c.art : ('assets/cards/' + id + '.webp')) + '" alt="' + esc(nm) + '"></span>';
    }).join('');
    const msHTML = TOWER_MILESTONES.map(function (ms) { return msRowHTML(ms, best, st.claimed); }).join('');
    const titles = st.titles || [];
    const titleIconOf = {};
    TOWER_MILESTONES.forEach(function (ms) { if (ms.title) titleIconOf[ms.title] = ms.titleIcon || '🏅'; });
    const titlesHTML = titles.length
      ? ('<div class="orig-tower-titles" id="orig-tower-titles"><span class="ott-lb">🏅 획득 칭호</span>' +
         titles.map(function (t) { return '<span class="orig-tower-titlechip">' + esc(titleIconOf[t] || '🏅') + ' ' + esc(t) + '</span>'; }).join('') + '</div>')
      : '<div class="orig-tower-titles" id="orig-tower-titles"><span class="ott-lb">🏅 획득 칭호</span><span class="ott-none">아직 없음 — 5층 마일스톤부터</span></div>';
    const nextMs = st.nextMs;
    const nextMsTxt = nextMs ? ('다음 마일스톤: ' + nextMs.floor + '층 — ' + milestoneRewardText(nextMs)) : '모든 마일스톤 달성! 끝없이 더 높이 올라가자.';

    el.innerHTML =
      '<div class="orig-quest orig-tower" id="orig-tower" data-view="tower" data-floor="' + f + '" data-best="' + best + '" data-rule="' + esc(rule.id) + '" data-deck-ok="' + (deckOk ? '1' : '0') + '" data-ai="' + esc(info.ai.key) + '" data-enemy-hp="' + info.hp + '">' +
        '<header class="orig-q-head orig-q-subhead">' +
          '<button type="button" class="orig-q-back" data-qback="hub" aria-label="퀘스트 허브로">◀</button>' +
          '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">ENDGAME · 내 덱 도전</div><h1 class="orig-q-title">🗼 무한의 탑</h1></div>' +
        '</header>' +

        '<section class="orig-tower-hero" id="orig-tower-hero" data-floor="' + f + '" data-best="' + best + '">' +
          '<div class="orig-tower-stats">' +
            '<span class="orig-tower-stat best" id="orig-tower-best">최고 <b>' + best + '</b>층</span>' +
            '<span class="orig-tower-stat cur" id="orig-tower-cur">도전 <b>' + f + '</b>층</span>' +
            '<span class="orig-tower-stat ai" id="orig-tower-ai" data-ai="' + esc(info.ai.key) + '">AI <b>' + esc(info.ai.label) + '</b></span>' +
          '</div>' +
          '<div class="orig-tower-floorbig">' + f + '층 <small>— ' + esc(info.name) + ' · HP ' + info.hp + '</small></div>' +
          '<div class="orig-tower-rule rule-' + esc(rule.id) + '" id="orig-tower-rule" data-rule="' + esc(rule.id) + '" data-floor="' + f + '">' +
            '<span class="otr-ico">' + esc(rule.icon) + '</span>' +
            '<span class="otr-body"><b>' + esc(ruleTitle) + '</b><span>' + esc(rule.desc) + '</span></span>' +
          '</div>' +
        '</section>' +

        '<section class="orig-tower-deck' + (deckOk ? '' : ' bad') + '" id="orig-tower-deck" data-deck-ok="' + (deckOk ? '1' : '0') + '" data-deck-key="' + esc(deck.key || '') + '">' +
          '<div class="otd-head">' +
            '<span class="otd-lb">내 덱</span>' +
            '<b class="otd-name" id="orig-tower-deck-name">' + esc(deck.name || '내 덱') + '</b>' +
            '<span class="otd-attrs" id="orig-tower-deck-attrs">' + attrChipsHTML(cards) + '</span>' +
            '<button type="button" class="orig-tower-deckbtn" id="orig-tower-change-deck">덱 변경</button>' +
          '</div>' +
          (deckOk ? '' : '<div class="otd-err" id="orig-tower-deck-err">⚠ 덱 오류 — ' + esc(errs[0] || '알 수 없는 카드가 포함되어 있습니다') + ' · 덱을 바꿔 주세요</div>') +
          '<div class="otd-cards" id="orig-tower-deck-cards">' + cardsHTML + '</div>' +
        '</section>' +

        '<section class="orig-tower-enemy" id="orig-tower-enemy" data-theme="' + esc(info.themeAttr) + '" data-enemy-hp="' + info.hp + '">' +
          '<img class="ote-portrait" src="' + MD.Art.url(info.img) + '" data-art-path="' + esc(info.img) + '" alt="">' +
          '<span class="ote-body">' +
            '<span class="ote-lb">' + esc(rule.icon) + ' ' + f + '층 상대 — ' + esc(info.themeName) + ' 테마 덱</span>' +
            '<b>' + esc(info.name) + '</b>' +
            '<span>적 영웅 HP ' + info.hp + ' · AI ' + esc(info.ai.label) + ' · ' + esc(rarTxt) + ' · 주문 ' + info.spells + '장</span>' +
          '</span>' +
        '</section>' +

        '<div class="orig-tower-rw" id="orig-tower-rw">' +
          '<span>클리어 보상</span><b>💰 ' + fmt(rw.gold) + ' G · 💎 ' + rw.gems + ' · ⭐ EXP ' + rw.exp + '</b>' +
        '</div>' +

        '<button type="button" class="orig-tower-start" id="orig-tower-start"' + (deckOk ? '' : ' disabled') + '>⚔ ' + f + '층 도전 ▶ <small>' + esc(rule.icon + ' ' + rule.name) + '</small></button>' +

        '<section class="orig-tower-mswrap" id="orig-tower-ms">' +
          '<div class="orig-tower-mshead"><b>🎁 층별 마일스톤</b><span>' + esc(nextMsTxt) + '</span></div>' +
          msHTML +
        '</section>' +
        titlesHTML +
        '<div class="orig-q-foot">내 덱 12장으로 끝없이 오르는 무한의 탑 — 패배해도 층은 그대로, 덱을 바꿔 다시 도전! · 5층마다 👑 보스층 · 10층마다 🌀 시련층</div>' +
      '</div>';

    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-qback],[data-ms-claim],#orig-tower-start,#orig-tower-change-deck') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.qback === 'hub') { gotoView('hub'); return; }
      if (t.id === 'orig-tower-change-deck') { try { UI().show('deck'); } catch (e2) { } return; }
      if (t.id === 'orig-tower-start') {
        if (t.disabled || !deckOk) { toast('내 덱을 먼저 확인해 주세요'); return; }
        towerStart(); return;
      }
      if (t.getAttribute('data-ms-claim')) { towerClaimAndShow(Number(t.getAttribute('data-ms-claim'))); return; }
    };
  }

  /* ---------- 공개 API ---------- */
  EG.Tower = {
    KEYS: TOWER, MILESTONES: TOWER_MILESTONES,
    FLOOR_KEY: TOWER.FLOOR_KEY, BEST_KEY: TOWER.BEST_KEY, CLAIMED_KEY: TOWER.CLAIMED_KEY, TITLES_KEY: TOWER.TITLES_KEY,
    floor: towerFloor, best: towerBest, saveFloor: saveTowerFloor, saveBest: saveTowerBest,
    claimed: towerClaimed, saveClaimed: saveTowerClaimed, titles: towerTitles,
    milestones: function () { return TOWER_MILESTONES.slice(); }, milestoneByFloor: milestoneByFloor, nextMilestone: nextMilestone,
    claimMilestone: towerClaimMilestone, claimAndShow: towerClaimAndShow, claimRewardText: milestoneRewardText,
    ruleFor: towerRuleFor, seed: towerSeed, rng: towerRng, pool: towerPool, poolSize: function () { return towerPool().length; },
    rarityWeights: towerRarityWeights, themeAttr: towerThemeAttr, enemyDeck: towerEnemyDeck, enemyHp: towerEnemyHp,
    aiFor: towerAiFor, enemyInfo: towerEnemyInfo, floorReward: towerFloorReward,
    start: towerStart, finish: towerFinish, render: renderTower, summary: towerSummary,
    rewardText: function (f) { const r = towerFloorReward(f); return '💰 ' + fmt(r.gold) + ' G · 💎 ' + r.gems + ' · ⭐ EXP ' + r.exp; }
  };
  EG.towerSummary = towerSummary;
  EG.towerRuleFor = towerRuleFor;
  EG.towerEnemyDeck = towerEnemyDeck;
  EG.towerEnemyHp = towerEnemyHp;
  EG.towerStart = towerStart;

  /* ============================================================
     4. ⚔️ 에린 로그라이크 원정 (v90 · Roguelike Expedition)
        — 내 덱 12장 · 총 10전 연속 원정 · HP 승계 · 전투 승리마다 유물 3택 1
     ============================================================ */
  const EXP = {
    STAGES: 10, MID_STAGE: 5, FINAL_STAGE: 10,
    RUN_KEY: 'md_expedition_run', BEST_KEY: 'md_expedition_best', CLEARS_KEY: 'md_expedition_clears', TITLES_KEY: 'md_expedition_titles', CLAIMS_KEY: 'md_expedition_claims',
    BASE_HP: 25, HP_BASE: 16, HP_PER_STAGE: 2, MID_HP_BONUS: 8, FINAL_HP_BONUS: 16,
    GOLD_BASE: 120, GOLD_PER_STAGE: 30, PARTIAL_GOLD: 100,
    WIN_HEAL: 6, MAX_HP_UP: 5, SEED_ADD: 90, SEED_MUL: 31, SHIELD: 3,
    COMPLETE: { gold: 5000, gems: 100, items: [{ id: 'artisan_hammer', n: 1 }, { id: 'rate_scroll', n: 1 }], packs: [{ id: 'royal', n: 1 }], title: '⚔️ 에린 원정대장', exp: 200 }
  };
  const EXP_STAGES = [
    { s: 1, icon: '🌿', name: '숲의 도적떼' },
    { s: 2, icon: '🕸', name: '폐허의 고블린' },
    { s: 3, icon: '🐺', name: '붉은 늑대 무리' },
    { s: 4, icon: '🗿', name: '고대 유적의 골렘' },
    { s: 5, icon: '☠', name: '유적의 수호 기사', boss: true },
    { s: 6, icon: '🕷', name: '어둠의 사제' },
    { s: 7, icon: '🌩', name: '폭풍의 마도사' },
    { s: 8, icon: '🔥', name: '용암의 비룡' },
    { s: 9, icon: '⚔', name: '심연의 기사단' },
    { s: 10, icon: '👑', name: '에린의 심판자', boss: true, final: true }
  ];
  /* 원정 전용 유물 17종 — 모두 engine.js state.meta.expedition 훅으로 실제 전투에 반영 · max = 중첩 상한 */
  const EXP_RELICS = [
    { id: 'first_res', icon: '🍀', name: '개척자의 나침반', eff: '첫 턴 시작 시 무작위 덱 속성 자원 +1', max: 2 },
    { id: 'start_mana', icon: '⭐', name: '마력의 잔불', eff: '첫 턴 시작 시 마나 +2', max: 2 },
    { id: 'turn_mana', icon: '💧', name: '마나의 크리스탈', eff: '매 내 턴 시작 시 마나 +1', max: 2 },
    { id: 'turn_heal', icon: '💗', name: '생명의 샘', eff: '매 내 턴 시작 시 영웅 HP +2 회복', max: 2 },
    { id: 'max_hp_up', icon: '🛡', name: '강철의 서약', eff: '최대 HP +5 & 즉시 5 회복', max: 2 },
    { id: 'win_heal', icon: '🌙', name: '승리의 잔향', eff: '전투 승리 시 HP +6 회복', max: 2 },
    { id: 'first_heal', icon: '🌅', name: '아침 이슬의 축복', eff: '전투 시작 시 HP +4 회복', max: 2 },
    { id: 'start_enemy_dmg', icon: '🗡', name: '선제 일격', eff: '전투 시작 시 적 영웅 HP -4', max: 2 },
    { id: 'summon_atk', icon: '⚔', name: '용맹의 깃발', eff: '아군 크리처 소환 시 공격력 +1', max: 3 },
    { id: 'summon_hp', icon: '🌿', name: '생명의 뿌리', eff: '아군 크리처 소환 시 HP +2', max: 3 },
    { id: 'summon_def', icon: '🧱', name: '수호의 갑옷', eff: '아군 크리처 소환 시 방어 +1', max: 3 },
    { id: 'summon_res', icon: '🔗', name: '에린의 결속', eff: '아군 크리처 소환 시 그 속성 자원 +1', max: 2 },
    { id: 'first_def', icon: '🪨', name: '철벽의 문장', eff: '첫 턴에 소환한 내 크리처 방어 +1', max: 2 },
    { id: 'spell_dmg', icon: '🔮', name: '주문 폭주의 고서', eff: '내 주문 사용 시 적 영웅에게 1 피해', max: 3 },
    { id: 'spell_heal', icon: '📜', name: '치유의 주문서', eff: '내 주문 사용 시 영웅 HP +1 회복', max: 2 },
    { id: 'death_res', icon: '💀', name: '죽음의 환원', eff: '내 크리처가 죽을 때 랜덤 자원 +1', max: 2 },
    { id: 'hero_shield', icon: '✨', name: '수호의 성광', eff: '전투 시작 시 내 영웅 보호막 3 (피해 흡수)', max: 2 }
  ];

  /* ---------- 저장 ---------- */
  function exBest() { const n = toInt(tGet(EXP.BEST_KEY, 0), 0); return Math.max(0, Math.min(EXP.STAGES, n)); }
  function exSaveBest(n) { tSet(EXP.BEST_KEY, Math.max(0, Math.min(EXP.STAGES, toInt(n, 0)))); }
  function exClears() { const n = toInt(tGet(EXP.CLEARS_KEY, 0), 0); return n > 0 ? n : 0; }
  function exSaveClears(n) { tSet(EXP.CLEARS_KEY, Math.max(0, toInt(n, 0))); }
  function exTitles() { const a = tGet(EXP.TITLES_KEY, []); return Array.isArray(a) ? a.slice() : []; }
  function exSaveTitles(list) { tSet(EXP.TITLES_KEY, (list || []).slice()); }
  function exClaims() { const a = tGet(EXP.CLAIMS_KEY, []); return Array.isArray(a) ? a.slice() : []; }

  function exRun() {
    const r = tGet(EXP.RUN_KEY, null);
    if (!r || typeof r !== 'object') return null;
    const stage = toInt(r.stage, 0);
    if (stage < 1 || stage > EXP.STAGES) return null;
    let maxHp = toInt(r.maxHp, EXP.BASE_HP); if (maxHp < EXP.BASE_HP) maxHp = EXP.BASE_HP;
    let hp = toInt(r.hp, maxHp); if (hp < 1) hp = 1; if (hp > maxHp) hp = maxHp;
    const relics = Array.isArray(r.relics) ? r.relics.filter(function (x) { return typeof x === 'string'; }) : [];
    const deck = Array.isArray(r.deck) ? r.deck.slice(0, 12) : [];
    const pending = Array.isArray(r.pending) ? r.pending.filter(function (x) { return typeof x === 'string'; }).slice(0, 3) : null;
    return {
      id: r.id || ('ex' + toInt(r.startedAt, 1)), stage: stage, cleared: Math.max(0, Math.min(EXP.STAGES, toInt(r.cleared, stage - 1))),
      hp: hp, maxHp: maxHp, relics: relics, deck: deck, deckName: r.deckName || '내 덱', deckKey: r.deckKey || '',
      seed: toInt(r.seed, 9090), pending: (pending && pending.length) ? pending : null, startedAt: toInt(r.startedAt, Date.now())
    };
  }
  function exSaveRun(run) {
    try {
      if (!run) { Store().del(EXP.RUN_KEY); return; }
      Store().set(EXP.RUN_KEY, run);
    } catch (e) { }
  }
  function exRelicById(id) {
    for (let i = 0; i < EXP_RELICS.length; i++) { if (EXP_RELICS[i].id === id) return EXP_RELICS[i]; }
    return null;
  }
  function exCountsFromArr(arr) {
    const m = {};
    (arr || []).forEach(function (id) { if (id) m[id] = (m[id] || 0) + 1; });
    return m;
  }
  function exCountsOf(run) { return exCountsFromArr(run ? run.relics : []); }
  function exRelicCountOf(run, id) { const c = exCountsOf(run); return c[id] || 0; }
  function exRelicCountMap(map) {
    let n = 0; const m = (map && typeof map === 'object') ? map : {};
    Object.keys(m).forEach(function (k) { const v = Math.floor(Number(m[k]) || 0); if (v > 0) n += v; });
    return n;
  }
  /* 보유 유물 목록 한 줄 (전투 배지 탭 토스트 · 화면 공용) — 배열/카운트맵 모두 허용 */
  function exRelicSummaryText(relics) {
    const counts = Array.isArray(relics) ? exCountsFromArr(relics) : (relics && typeof relics === 'object' ? relics : {});
    const parts = [];
    EXP_RELICS.forEach(function (r) { const n = Math.floor(Number(counts[r.id]) || 0); if (n > 0) parts.push(r.icon + ' ' + r.name + (n > 1 ? ' ×' + n : '')); });
    return parts.join(' · ');
  }

  /* ---------- 스테이지 정의 · 결정적 시드 ---------- */
  function exStageDef(stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    for (let i = 0; i < EXP_STAGES.length; i++) { if (EXP_STAGES[i].s === s) return EXP_STAGES[i]; }
    return EXP_STAGES[s - 1] || EXP_STAGES[0];
  }
  function exSeed(seed, stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    return ((((toInt(seed, 1) >>> 0) * EXP.SEED_MUL) + (s * TOWER.SEED_MUL) + EXP.SEED_ADD) >>> 0);
  }
  function exRarityWeights(stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    if (s <= 3) return { common: 55, rare: 35, epic: 10, legend: 0, hero: 0, primordial: 0 };
    if (s <= 6) return { common: 8, rare: 42, epic: 40, legend: 10, hero: 0, primordial: 0 };
    if (s <= 9) return { common: 0, rare: 6, epic: 36, legend: 40, hero: 16, primordial: 2 };
    return { common: 0, rare: 0, epic: 22, legend: 34, hero: 34, primordial: 10 };
  }
  function exThemeAttr(seed, stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    const i = Math.abs((toInt(seed, 1) + (s - 1))) % TOWER_ATTRS.length;
    return TOWER_ATTRS[i];
  }
  function exEnemyHp(stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    let hp = EXP.HP_BASE + (s - 1) * EXP.HP_PER_STAGE;
    if (s === EXP.MID_STAGE) hp += EXP.MID_HP_BONUS;
    if (s === EXP.FINAL_STAGE) hp += EXP.FINAL_HP_BONUS;
    return hp;
  }
  function exAiFor(stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    if (s >= EXP.FINAL_STAGE) return TOWER_AI.master;
    if (s >= EXP.MID_STAGE) return TOWER_AI.intermediate;
    return TOWER_AI.beginner;
  }
  /* 874장 수집 풀(towerPool — 스토리 전용·출석·이벤트·아레나·히든 마스킹 제외)에서 12장 결정적 생성 (중복 0 · 테마 8 + 보조 4) */
  function exEnemyDeck(seed, stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    const rng = towerRng(exSeed(seed, s));
    const pool = towerPool();
    const weights = exRarityWeights(s);
    const theme = exThemeAttr(seed, s);
    const ti = TOWER_ATTRS.indexOf(theme);
    const second = TOWER_ATTRS[(ti + 2) % TOWER_ATTRS.length];
    const used = {};
    const picked = [];
    function gather(a) {
      const out = [];
      for (let i = 0; i < pool.length; i++) {
        const c = pool[i];
        if (used[c.id] || (weights[c.rarity] || 0) <= 0) continue;
        if (a && c.attr !== a) continue;
        out.push(c);
      }
      return out;
    }
    function pick(attr) {
      let cs = gather(attr);
      if (!cs.length) cs = gather(null);
      if (!cs.length) {
        for (let i = 0; i < pool.length && !cs.length; i++) { const c = pool[i]; if (!used[c.id]) cs.push(c); }
      }
      if (!cs.length) return;
      const c = towerWeightedPick(cs, weights, rng);
      picked.push(c.id); used[c.id] = 1;
    }
    for (let i = 0; i < 8; i++) pick(theme);
    for (let i = 0; i < 4; i++) pick(second);
    for (let i = 0; i < pool.length && picked.length < 12; i++) { const c = pool[i]; if (!used[c.id]) { picked.push(c.id); used[c.id] = 1; } }
    return picked;
  }
  function exEnemyInfo(seed, stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    const def = exStageDef(s);
    const ai = exAiFor(s);
    const deck = exEnemyDeck(seed, s);
    const theme = exThemeAttr(seed, s);
    const hp = exEnemyHp(s);
    const rar = { common: 0, rare: 0, epic: 0, legend: 0, hero: 0, primordial: 0 };
    let spells = 0;
    deck.forEach(function (id) { const c = MD.CARD[id] || poolIndex()[id]; if (!c) return; if (rar[c.rarity] != null) rar[c.rarity]++; if (c.type === 'spell') spells++; });
    const img = 'assets/bg/portraits/boss' + (1 + ((Math.abs(toInt(seed, 1)) + s * 7) % 30)) + '.webp';
    const bossLabel = def.final ? '최종보스' : (def.boss ? '중간보스' : '');
    return {
      stage: s, def: def, icon: def.icon, name: def.name, boss: !!def.boss, final: !!def.final, bossLabel: bossLabel,
      ai: ai, hp: hp, deck: deck, themeAttr: theme, themeName: towerThemeName(theme), rarity: rar, spells: spells,
      heroName: '⚔️ 에린 원정 ' + s + '/10전', deckName: towerThemeName(theme) + ' 테마 · ' + def.name, img: img
    };
  }
  function exStageReward(stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    return { gold: EXP.GOLD_BASE + s * EXP.GOLD_PER_STAGE, gems: (s % 5 === 0) ? 5 : 1 };
  }
  function exCompleteText() {
    const c = EXP.COMPLETE;
    return '💰 ' + fmt(c.gold) + ' G · 💎 ' + c.gems + ' · 🔨 장인의 망치 ×1 · 📜 확률 상승 주문서 ×1 · 🎒 황실 전설 팩 ×1 · 🏅 칭호 「' + c.title + '」';
  }

  /* ---------- 유물 3택 1 ---------- */
  function exOfferRelics(run) {
    const owned = exCountsOf(run);
    const avail = EXP_RELICS.filter(function (r) { return (owned[r.id] || 0) < r.max; });
    const rng = towerRng((exSeed(run ? run.seed : 1, run ? run.stage : 1) ^ 0x5bd1e995) >>> 0);
    const arr = avail.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1)) % (i + 1);
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr.slice(0, 3).map(function (r) { return r.id; });
  }

  function exOpenRelicModal() {
    const run = exRun();
    if (!run || !run.pending || !run.pending.length) { toast('선택할 유물이 없습니다'); return false; }
    const offers = run.pending.map(exRelicById).filter(function (x) { return !!x; });
    if (!offers.length) { toast('선택할 유물이 없습니다'); return false; }
    const html =
      '<div class="orig-ex-relicmodal" id="orig-expedition-relic-modal" data-stage="' + run.stage + '" data-count="' + offers.length + '">' +
        '<div class="oerm-head"><span class="oerm-eyebrow">EXPEDITION REWARD</span><h3 class="oerm-title">🎁 유물 3택 1</h3>' +
          '<div class="oerm-sub">전투 승리 보상 — 유물 1개를 선택하면 ' + run.stage + '/10전으로 이어집니다</div></div>' +
        '<div class="oerm-cards">' +
          offers.map(function (r) {
            const n = exRelicCountOf(run, r.id);
            return '<button type="button" class="orig-ex-reliccard" data-relic="' + esc(r.id) + '">' +
              '<span class="oer-ico">' + esc(r.icon) + '</span>' +
              '<span class="oer-body"><b class="oer-name">' + esc(r.name) + '</b><span class="oer-eff">' + esc(r.eff) + '</span></span>' +
              (n > 0 ? '<span class="oer-stack">보유 ' + n + '/' + r.max + '</span>' : '') +
            '</button>';
          }).join('') +
        '</div>' +
        '<div class="oerm-foot">✔ 선택한 유물은 이번 원정이 끝날 때까지 유지됩니다' + (run.relics.length ? (' · 현재 유물 ' + run.relics.length + '개') : '') + '</div>' +
      '</div>';
    /* 모달은 원정 화면 위에 띄운다 — 전투 화면(결과 오버레이 직후)의 안전망이 결과 화면을 다시 덮지 않도록 먼저 원정 화면으로 이동 */
    if (UI().current === 'battle') gotoView('expedition');
    UI().modal(html, {
      cls: 'orig-ex-relic-modal-wrap', noClose: true, backdropClose: false,
      onMount: function (m) {
        m.querySelectorAll('.orig-ex-reliccard').forEach(function (b) {
          b.onclick = function () { clickSfx(); exPickRelic(b.dataset.relic); };
        });
      }
    });
    return true;
  }

  function exPickRelic(id) {
    const run = exRun();
    if (!run || !run.pending || !run.pending.length) return { ok: false, reason: 'no_pending' };
    if (run.pending.indexOf(id) < 0) return { ok: false, reason: 'not_offered', relic: id };
    const rel = exRelicById(id);
    if (!rel) return { ok: false, reason: 'no_relic', relic: id };
    const cur = exRelicCountOf(run, id);
    if (cur >= rel.max) return { ok: false, reason: 'max', relic: id };
    run.relics.push(id);
    if (id === 'max_hp_up') { run.maxHp += EXP.MAX_HP_UP; run.hp = Math.min(run.maxHp, run.hp + EXP.MAX_HP_UP); }
    run.pending = null;
    exSaveRun(run);
    try { UI().closeModal(); } catch (e) { }
    gotoView('expedition');
    toast('🎁 유물 획득 — ' + rel.icon + ' ' + rel.name + ' · ' + rel.eff, 3200);
    return { ok: true, relic: rel, run: run };
  }

  /* ---------- 원정 생성 · 출발 · 전투 ---------- */
  function exNewRun(deckArg) {
    const C = Core();
    const deck = deckArg || (C && C.activeDeck ? C.activeDeck() : null);
    if (!deck || !deck.cards) { toast('내 덱을 불러올 수 없습니다'); return null; }
    const cards = deck.cards.slice();
    const errs = (C.validateDeck ? C.validateDeck(cards) : []) || [];
    const unknown = cards.filter(function (id) { return !MD.CARD[id]; });
    if (errs.length || unknown.length) { toast('내 덱 오류 — ' + (errs[0] || '알 수 없는 카드가 포함되어 있습니다')); return null; }
    const now = Date.now();
    const run = {
      id: 'ex' + now.toString(36) + '_' + rnd(1e6), stage: 1, cleared: 0, hp: EXP.BASE_HP, maxHp: EXP.BASE_HP,
      relics: [], deck: cards, deckName: deck.name || '내 덱', deckKey: deck.key || '',
      seed: 1 + rnd(999983), pending: null, startedAt: now
    };
    exSaveRun(run);
    return exRun();
  }
  function exStart() {
    if (!Core() || !E()) return false;
    let run = exRun();
    if (!run) { run = exNewRun(); if (!run) return false; }
    if (run.pending && run.pending.length) { exOpenRelicModal(); return false; }
    return exBattleStart(run);
  }
  function exNewRunAndBattle() {
    const run = exNewRun();
    if (!run) return false;
    return exBattleStart(run);
  }
  function exBattleStart(run) {
    const C = Core(), E2 = E();
    if (!C || !E2 || !run) return false;
    const cards = (run.deck || []).slice();
    const errs = (C.validateDeck ? C.validateDeck(cards) : []) || [];
    const unknown = cards.filter(function (id) { return !MD.CARD[id]; });
    if (errs.length || unknown.length) { toast('원정 덱 오류 — ' + (errs[0] || '알 수 없는 카드가 포함되어 있습니다')); return false; }
    const stage = run.stage;
    const info = exEnemyInfo(run.seed, stage);
    const counts = exCountsOf(run);
    const meta = {
      expedition: { stage: stage, maxStage: EXP.STAGES, relics: counts, relicCount: run.relics.length, hp: run.hp, maxHp: run.maxHp, shield: 0, boss: !!info.boss, final: !!info.final },
      aiLevel: info.ai.id
    };
    const stageDef = { no: stage, title: '에린 로그라이크 원정 ' + stage + '/10전', bossName: info.name, quote: '', taunt: '', passiveText: '' };
    meta.stage = stageDef;
    let state;
    try {
      state = E2.newGame({
        seed: rnd(1e9) + 1, mode: 'expedition', meta: meta,
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: cards, deckName: run.deckName, heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
        p1: { uid: 'expedition_' + stage, name: info.name, heroImg: info.img, heroName: info.heroName, deck: info.deck.slice(), deckName: info.deckName, isAI: true, ai: info.ai.id, bossHp: info.hp }
      });
    } catch (e) {
      console.error('expedition newGame', e);
      toast('전투를 시작할 수 없습니다');
      return false;
    }
    MD.Battle.start({
      state: state, myIdx: 0, mode: 'expedition', meta: meta,
      onFinish: function (win, s) { exFinish(stage, win, s); },
      onForfeit: function () { }
    });
    return true;
  }

  /* 완주 보상 지급 — 원정 ID 단위로 중복 수령 절대 차단 (md_expedition_claims) */
  function exGrantComplete(run) {
    const C = Core(); const comp = EXP.COMPLETE; const rewards = [];
    if (run && run.id) {
      const claims = exClaims();
      if (claims.indexOf(run.id) >= 0) return { ok: false, reason: 'already', rewards: [] };
      claims.push(run.id); tSet(EXP.CLAIMS_KEY, claims);
    }
    if (C) {
      if (comp.gold) { C.addGold(comp.gold); rewards.push({ txt: '🏆 완주 보상 — 💰 +' + fmt(comp.gold) + ' G' }); }
      if (comp.gems) { C.addGems(comp.gems); rewards.push({ txt: '💎 +' + comp.gems }); }
      (comp.items || []).forEach(function (it) {
        const r = (C.addItem ? C.addItem(it.id, it.n) : null);
        if (r && r.ok) { const d = (C.shopItem ? C.shopItem(it.id) : null) || {}; rewards.push({ txt: ((d.icon) ? d.icon + ' ' : '🎒 ') + (d.name || it.id) + ' ×' + it.n }); }
      });
      (comp.packs || []).forEach(function (p) {
        if (C.addOwnedPack && C.addOwnedPack(p.id, p.n) != null) { const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {}; rewards.push({ txt: '🎒 ' + (pk.short || pk.name || p.id) + ' ×' + p.n }); }
      });
      if (comp.title) {
        const tl = exTitles(); if (tl.indexOf(comp.title) < 0) { tl.push(comp.title); exSaveTitles(tl); }
        rewards.push({ txt: '🏅 칭호 「' + comp.title + '」 획득!' });
      }
      try { C.addExp(comp.exp); rewards.push({ txt: '⭐ EXP +' + comp.exp }); } catch (e) { }
    }
    exSaveClears(exClears() + 1);
    return { ok: true, rewards: rewards, title: comp.title, clears: exClears() };
  }

  function exFinish(stage, win, s) {
    try {
      const st = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
      const C = Core();
      const run = exRun();
      /* 중복 처리 방어 — 이미 넘어간 스테이지이거나 종료된 원정이면 보상을 다시 주지 않는다 */
      if (!run || run.stage !== st) {
        Packs().showResult({
          win: !!win, title: win ? 'VICTORY' : 'DEFEAT',
          sub: '⚔️ 에린 로그라이크 원정 — 이미 처리된 전투입니다', rewards: [],
          buttons: [
            { label: '⚔️ 원정 화면으로', cls: 'lg', onClick: function () { gotoView('expedition'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
          ]
        });
        return;
      }
      const info = exEnemyInfo(run.seed, st);
      if (win && st >= EXP.STAGES && run.id && exClaims().indexOf(run.id) >= 0) {
        /* 이미 완주 보상을 받은 원정 ID — 어떤 경로로도 재지급하지 않는다 */
        Packs().showResult({
          win: true, title: 'EXPEDITION COMPLETE',
          sub: '⚔️ 에린 로그라이크 원정 — 이미 완주 보상을 받은 원정입니다', rewards: [],
          buttons: [
            { label: '⚔️ 원정 화면으로', cls: 'lg', onClick: function () { gotoView('expedition'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
          ]
        });
        return;
      }
      if (win) {
        const rw = exStageReward(st);
        const rewards = [];
        const beforeHp = run.hp;
        let hp = run.hp;
        if (s && s.players && s.players[0]) hp = toInt(s.players[0].hp, run.hp);
        hp = Math.max(1, Math.min(run.maxHp, hp));
        const nWinHeal = exRelicCountOf(run, 'win_heal');
        let winHealAmt = 0;
        if (nWinHeal > 0) {
          const nh = Math.min(run.maxHp, hp + EXP.WIN_HEAL * nWinHeal);
          winHealAmt = nh - hp; hp = nh;
        }
        run.hp = hp; run.cleared = st; run.stage = st + 1;
        const prevBest = exBest();
        if (st > prevBest) exSaveBest(st);
        if (C) { if (rw.gold) C.addGold(rw.gold); if (rw.gems) C.addGems(rw.gems); }
        rewards.push({ txt: '💰 +' + fmt(rw.gold) + ' G' });
        rewards.push({ txt: '💎 +' + rw.gems });
        rewards.push({ txt: '❤ HP 승계 — ' + beforeHp + ' → ' + run.hp + '/' + run.maxHp + (winHealAmt > 0 ? (' (🌙 승리의 잔향 +' + winHealAmt + ')') : '') });
        if (info.boss) rewards.push({ txt: info.icon + ' ' + info.bossLabel + ' 「' + info.name + '」 격파!' });
        if (st > prevBest) rewards.push({ txt: '🏔 최고 기록 갱신 — ' + st + '/10전!' });

        /* ★ 10전 완주 — 완주 보상 + 칭호 + 원정 종료 */
        if (st >= EXP.STAGES) {
          const comp = exGrantComplete(run);
          rewards.push({ txt: '⚔️ 10/10전 완주!' });
          if (comp.ok) { comp.rewards.forEach(function (x) { rewards.push(x); }); }
          rewards.push({ txt: '🏆 완주 횟수 — 총 ' + exClears() + '회' });
          exSaveRun(null);
          Packs().showResult({
            win: true, title: 'EXPEDITION COMPLETE',
            sub: '⚔️ 에린 로그라이크 원정 완주! — 10/10전 · ' + info.name + ' 격파',
            rewards: rewards,
            buttons: [
              { label: '🔄 새 원정 출발 ▶', cls: 'lg', onClick: function () { exNewRunAndBattle(); } },
              { label: '⚔️ 원정 화면으로', cls: '', onClick: function () { gotoView('expedition'); } },
              { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
            ]
          });
          return;
        }

        /* 다음 스테이지 유물 3택 1 대기 저장 */
        run.pending = exOfferRelics(run);
        exSaveRun(run);
        rewards.push({ txt: '🎁 유물 3택 1 — 하나를 선택하세요' });
        Packs().showResult({
          win: true, title: 'VICTORY',
          sub: '⚔️ 에린 원정 ' + st + '/10전 돌파! — ' + info.name + ' 격파' + (info.boss ? ' (' + info.bossLabel + ')' : ''),
          rewards: rewards,
          buttons: [
            { label: '🎁 유물 3택 1 선택 ▶', cls: 'lg', onClick: function () { exOpenRelicModal(); } },
            { label: '⚔️ 원정 화면으로', cls: '', onClick: function () { gotoView('expedition'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
          ]
        });
      } else {
        /* 패배(HP 0) — 도달 기록 + 부분 보상(stage*100 G) 정산 후 원정 종료 */
        const cleared = Math.max(0, st - 1);
        const partial = cleared * EXP.PARTIAL_GOLD;
        const prevBest = exBest();
        if (cleared > prevBest) exSaveBest(cleared);
        if (C && partial > 0) C.addGold(partial);
        exSaveRun(null);
        const rewards = [{ txt: '⚔️ 도달 기록 — ' + cleared + '/10전' },
          { txt: '💰 부분 보상 +' + fmt(partial) + ' G' + (partial > 0 ? '' : ' (0전 — 다음엔 더 멀리!)') },
          { txt: '🏔 최고 기록 — ' + exBest() + '/10전' },
          { txt: '💬 새 원정 출발로 바로 재도전 — 유물을 쌓으면 더 멀리 갑니다' }];
        Packs().showResult({
          win: false, title: 'DEFEAT',
          sub: '⚔️ 에린 로그라이크 원정 — ' + cleared + '/10전 도달 · ' + info.name + '에게 패배',
          rewards: rewards,
          buttons: [
            { label: '🔄 새 원정 출발 ▶', cls: 'lg', onClick: function () { exNewRunAndBattle(); } },
            { label: '⚔️ 원정 화면으로', cls: '', onClick: function () { gotoView('expedition'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
          ]
        });
      }
    } catch (e) {
      console.error('finishExpeditionBattle error', e);
      try {
        Packs().showResult({
          win: !!win, title: win ? 'VICTORY' : 'DEFEAT', sub: '에린 로그라이크 원정 결과 처리 중 오류', rewards: [],
          buttons: [{ label: '⚔️ 원정 화면으로', cls: 'lg', onClick: function () { gotoView('expedition'); } }]
        });
      } catch (e2) { }
    }
  }

  function exAbandon() {
    const run = exRun();
    if (!run) return { ok: false, reason: 'no_run' };
    const cleared = Math.max(0, Math.min(run.cleared || (run.stage - 1), EXP.STAGES));
    if (cleared > exBest()) exSaveBest(cleared);
    exSaveRun(null);
    toast('🏳 원정을 포기했습니다 — ' + cleared + '/10전 기록', 3000);
    try { if (UI().current === 'story') renderExpedition(document.getElementById('screen-story')); } catch (e) { }
    return { ok: true, cleared: cleared };
  }

  /* ---------- 요약 · 화면 ---------- */
  function exSummary() {
    const run = exRun();
    return {
      best: exBest(), clears: exClears(), titles: exTitles(), inProgress: !!run,
      stage: run ? run.stage : 1, hp: run ? run.hp : EXP.BASE_HP, maxHp: run ? run.maxHp : EXP.BASE_HP,
      relics: run ? run.relics.slice() : [], relicCount: run ? run.relics.length : 0, pending: !!(run && run.pending && run.pending.length),
      cleared: run ? run.cleared : 0
    };
  }

  function renderExpedition(el) {
    if (!el) return;
    const C = Core();
    const run = exRun();
    const best = exBest(), clears = exClears(), titles = exTitles();
    const stage = run ? run.stage : 1;
    const pending = !!(run && run.pending && run.pending.length);
    const seed = run ? run.seed : 1;
    const info = exEnemyInfo(seed, stage);
    const deck = run ? { name: run.deckName, cards: run.deck, key: run.deckKey } : ((C && C.activeDeck) ? C.activeDeck() : { name: '내 덱', cards: [] });
    const cards = (deck.cards || []).slice();
    const errs = ((C && C.validateDeck) ? C.validateDeck(cards) : []) || [];
    const unknown = cards.filter(function (id) { return !MD.CARD[id]; });
    const deckOk = !errs.length && !unknown.length;
    const hpNow = run ? run.hp : EXP.BASE_HP, maxHpNow = run ? run.maxHp : EXP.BASE_HP;
    const hpPct = Math.max(0, Math.min(100, Math.round(hpNow / Math.max(1, maxHpNow) * 100)));
    const counts = exCountsOf(run);
    const relicTotal = exRelicCountMap(counts);
    const rw = exStageReward(stage);

    /* 스테이지 진행도 1~10 노드 */
    let trackHTML = '<div class="orig-exp-track" id="orig-exp-track">';
    EXP_STAGES.forEach(function (d) {
      const stt = run ? (d.s < stage ? 'done' : (d.s === stage ? 'now' : 'todo')) : 'todo';
      const cls = 'orig-exp-node ' + stt + (d.boss ? ' boss' : '') + (d.final ? ' final' : '');
      trackHTML += '<span class="' + cls + '" data-stage="' + d.s + '" data-state="' + stt + '" title="' + esc(d.s + '전 · ' + d.name) + '"><b>' + (stt === 'done' ? '✔' : d.s) + '</b><small>' + esc(d.icon) + '</small></span>';
    });
    trackHTML += '</div>';

    /* 보유 유물 칩 */
    let relicChips = '';
    const ownedList = run ? run.relics : [];
    if (ownedList.length) {
      EXP_RELICS.forEach(function (r) {
        const n = counts[r.id] || 0;
        if (n > 0) relicChips += '<span class="orig-exp-relicchip" data-relic="' + esc(r.id) + '" title="' + esc(r.eff) + '"><i>' + esc(r.icon) + '</i>' + esc(r.name) + (n > 1 ? ' <em>×' + n + '</em>' : '') + '</span>';
      });
    } else {
      relicChips = '<span class="orig-exp-relics-none">' + (run ? '아직 유물 없음 — 전투 승리마다 유물 3택 1' : '전투 승리마다 유물 3택 1 — 최대 10전까지 쌓아갑니다') + '</span>';
    }

    const cardsHTML = cards.map(function (id) {
      const c = MD.CARD[id];
      const nm = c ? c.name : id;
      const url = c ? MD.Art.cardUrl(id) : '';
      return '<span class="otd-card" title="' + esc(nm) + '"><img src="' + url + '" data-art-path="' + esc(c && c.art ? c.art : ('assets/cards/' + id + '.webp')) + '" alt="' + esc(nm) + '"></span>';
    }).join('');

    const rarTxt = [['common', '일반'], ['rare', '희귀'], ['epic', '영웅급'], ['legend', '전설'], ['hero', '신화'], ['primordial', '태초']]
      .filter(function (p) { return info.rarity[p[0]] > 0; })
      .map(function (p) { return p[1] + ' ' + info.rarity[p[0]]; }).join(' · ');

    const nextHTML =
      '<section class="orig-exp-next' + (info.boss ? ' boss' : '') + '" id="orig-exp-next" data-stage="' + stage + '" data-theme="' + esc(info.themeAttr) + '" data-enemy-hp="' + info.hp + '" data-boss="' + (info.boss ? '1' : '0') + '">' +
        '<img class="oen-portrait" src="' + MD.Art.url(info.img) + '" data-art-path="' + esc(info.img) + '" alt="">' +
        '<span class="oen-body">' +
          '<span class="oen-lb">' + esc(info.icon) + ' ' + stage + '/10전 상대' + (info.boss ? (' · ' + esc(info.bossLabel)) : '') + ' — ' + esc(info.themeName) + ' 테마 덱</span>' +
          '<b class="oen-name">' + esc(info.name) + '</b>' +
          '<span class="oen-sub">적 영웅 HP ' + info.hp + ' · AI ' + esc(info.ai.label) + ' · ' + esc(rarTxt) + ' · 주문 ' + info.spells + '장</span>' +
        '</span>' +
      '</section>';

    /* 스테이지 목록 1~10 */
    let stagesHTML = '<section class="orig-exp-stages" id="orig-exp-stages">';
    EXP_STAGES.forEach(function (d) {
      const stt = run ? (d.s < stage ? 'done' : (d.s === stage ? 'now' : 'todo')) : 'todo';
      const dInfo = exEnemyInfo(seed, d.s);
      const dRw = exStageReward(d.s);
      stagesHTML += '<div class="orig-exp-srow ' + stt + (d.boss ? ' boss' : '') + (d.final ? ' final' : '') + '" data-stage="' + d.s + '" data-state="' + stt + '">' +
        '<span class="osr-ico">' + esc(d.icon) + '</span>' +
        '<span class="osr-body"><b>' + d.s + '전 · ' + esc(d.name) + (d.boss ? (' <em>' + esc(dInfo.bossLabel) + '</em>') : '') + '</b>' +
          '<span>HP ' + dInfo.hp + ' · AI ' + esc(dInfo.ai.label) + ' · 💰 ' + fmt(dRw.gold) + ' G · 💎 ' + dRw.gems + '</span></span>' +
        '<span class="osr-state">' + (stt === 'done' ? '✔ 클리어' : (stt === 'now' ? '▶ 지금' : (run ? '🔒' : d.s === 1 ? '▶ 첫 전투' : '·'))) + '</span>' +
      '</div>';
    });
    stagesHTML += '</section>';

    let actionHTML = '';
    if (run && pending) {
      actionHTML += '<button type="button" class="orig-exp-start orig-exp-pickbtn" id="orig-exp-pickrelic">🎁 유물 3택 1 선택 ▶ <small>' + run.pending.length + '개 중 1개 — 선택 후 ' + stage + '/10전</small></button>';
    } else {
      actionHTML += '<button type="button" class="orig-exp-start" id="orig-exp-start"' + (deckOk ? '' : ' disabled') + '>' + (run ? ('⚔ ' + stage + '전 출발 ▶') : '⚔ 새 원정 출발 ▶') + ' <small>' + esc(info.icon + ' ' + info.name) + (run ? (' · HP ' + hpNow + '/' + maxHpNow) : ' · 1/10전 · HP ' + EXP.BASE_HP) + '</small></button>';
    }
    if (run) actionHTML += '<button type="button" class="orig-exp-abandon" id="orig-exp-abandon">🏳 원정 포기</button>';

    let titlesHTML = '<div class="orig-exp-titles" id="orig-exp-titles"><span class="oet-lb">🏅 획득 칭호</span>' +
      (titles.length ? titles.map(function (t) { return '<span class="orig-exp-titlechip">' + esc(t) + '</span>'; }).join('') : '<span class="oet-none">아직 없음 — 10/10전 완주 시 「⚔️ 에린 원정대장」</span>') + '</div>';

    el.innerHTML =
      '<div class="orig-quest orig-expedition" id="orig-expedition" data-view="expedition" data-stage="' + stage + '" data-best="' + best + '" data-clears="' + clears + '" data-hp="' + hpNow + '" data-max-hp="' + maxHpNow + '" data-inprogress="' + (run ? '1' : '0') + '" data-relics="' + relicTotal + '" data-pending="' + (pending ? '1' : '0') + '" data-deck-ok="' + (deckOk ? '1' : '0') + '" data-ai="' + esc(info.ai.key) + '" data-enemy-hp="' + info.hp + '">' +
        '<header class="orig-q-head orig-q-subhead">' +
          '<button type="button" class="orig-q-back" data-qback="hub" aria-label="퀘스트 허브로">◀</button>' +
          '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">ENDGAME · 내 덱 도전</div><h1 class="orig-q-title">⚔️ 에린 로그라이크 원정</h1></div>' +
        '</header>' +

        '<section class="orig-exp-hero" id="orig-exp-hero" data-stage="' + stage + '" data-best="' + best + '">' +
          '<div class="orig-exp-stats">' +
            '<span class="orig-exp-stat best" id="orig-exp-best">최고 <b>' + best + '</b>/10전</span>' +
            '<span class="orig-exp-stat clears" id="orig-exp-clears">완주 <b>' + clears + '</b>회</span>' +
            '<span class="orig-exp-stat state ' + (run ? 'run' : 'new') + '" id="orig-exp-state">' + (run ? ('진행 중 ' + stage + '/10전') : '새 원정') + '</span>' +
          '</div>' +
          '<div class="orig-exp-hp" id="orig-exp-hp" data-hp="' + hpNow + '" data-max="' + maxHpNow + '"><span class="ehp-lb">❤ HP</span><span class="ehp-bar"><i style="width:' + hpPct + '%"></i></span><b class="ehp-n">' + hpNow + ' / ' + maxHpNow + '</b></div>' +
          trackHTML +
        '</section>' +

        '<section class="orig-exp-relics" id="orig-exp-relics" data-count="' + relicTotal + '"><span class="oer-lb">🎁 보유 유물 <b>' + relicTotal + '</b>개</span>' + relicChips + '</section>' +

        '<section class="orig-tower-deck orig-exp-deck" id="orig-exp-deck" data-deck-ok="' + (deckOk ? '1' : '0') + '" data-deck-key="' + esc(deck.key || '') + '" data-snapshot="' + (run ? '1' : '0') + '">' +
          '<div class="otd-head">' +
            '<span class="otd-lb">' + (run ? '출발 덱' : '내 덱') + '</span>' +
            '<b class="otd-name" id="orig-exp-deck-name">' + esc(deck.name || '내 덱') + '</b>' +
            '<span class="otd-attrs" id="orig-exp-deck-attrs">' + attrChipsHTML(cards) + '</span>' +
            '<button type="button" class="orig-tower-deckbtn" id="orig-exp-change-deck">덱 변경</button>' +
          '</div>' +
          (deckOk ? '' : '<div class="otd-err" id="orig-exp-deck-err">⚠ 덱 오류 — ' + esc(errs[0] || '알 수 없는 카드가 포함되어 있습니다') + ' · 덱을 바꿔 주세요</div>') +
          (run ? '<div class="orig-exp-decknote">출발 덱 스냅샷 고정 — 덱 변경은 다음 원정부터 적용됩니다</div>' : '') +
          '<div class="otd-cards" id="orig-exp-deck-cards">' + cardsHTML + '</div>' +
        '</section>' +

        nextHTML +

        '<div class="orig-exp-rw" id="orig-exp-rw"><span>' + stage + '전 클리어 보상</span><b>💰 ' + fmt(rw.gold) + ' G · 💎 ' + rw.gems + '</b></div>' +
        actionHTML +
        stagesHTML +
        '<section class="orig-exp-bonus" id="orig-exp-bonus"><b>🏆 10/10전 완주 보상</b><span>' + esc(exCompleteText()) + '</span></section>' +
        titlesHTML +
        '<div class="orig-q-foot">내 덱 12장으로 10전 연속 원정 — 남은 HP가 다음 전투로 그대로 이어집니다 · 승리할 때마다 🎁 유물 3택 1 · 5전 ☠ 중간보스 · 10전 👑 최종보스</div>' +
      '</div>';

    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-qback],#orig-exp-start,#orig-exp-abandon,#orig-exp-change-deck,#orig-exp-pickrelic') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.qback === 'hub') { gotoView('hub'); return; }
      if (t.id === 'orig-exp-change-deck') { try { UI().show('deck'); } catch (e2) { } return; }
      if (t.id === 'orig-exp-pickrelic') { exOpenRelicModal(); return; }
      if (t.id === 'orig-exp-abandon') {
        const rr = exRun(); if (!rr) return;
        UI().confirm('원정 포기', '진행 중인 원정(' + rr.stage + '/10전)을 포기할까요? 도달 기록은 최고 기록에 남고 부분 보상은 없습니다.', '포기하기').then(function (ok) { if (ok) exAbandon(); });
        return;
      }
      if (t.id === 'orig-exp-start') {
        if (t.disabled) { toast('내 덱을 먼저 확인해 주세요'); return; }
        const cur = exRun();
        const cardsNow = cur ? cur.deck : ((Core().activeDeck() || {}).cards || []);
        const errsNow = (Core().validateDeck ? Core().validateDeck(cardsNow) : []) || [];
        if (errsNow.length || cardsNow.filter(function (id) { return !MD.CARD[id]; }).length) { toast('내 덱을 먼저 확인해 주세요'); return; }
        exStart();
        return;
      }
    };
  }

  /* ---------- 공개 API ---------- */
  EG.Expedition = {
    KEYS: EXP, STAGES: EXP_STAGES, RELICS: EXP_RELICS, COMPLETE: EXP.COMPLETE,
    RUN_KEY: EXP.RUN_KEY, BEST_KEY: EXP.BEST_KEY, CLEARS_KEY: EXP.CLEARS_KEY, TITLES_KEY: EXP.TITLES_KEY, CLAIMS_KEY: EXP.CLAIMS_KEY,
    MAX_STAGE: EXP.STAGES, BASE_HP: EXP.BASE_HP,
    run: exRun, saveRun: exSaveRun, best: exBest, clears: exClears, titles: exTitles, summary: exSummary,
    relicById: exRelicById, relicList: function () { return EXP_RELICS.slice(); }, relicCount: exRelicCountOf, relicCounts: exCountsOf, relicCountMap: exRelicCountMap,
    relicSummaryText: exRelicSummaryText,
    seedFor: exSeed, rarityWeights: exRarityWeights, themeAttr: exThemeAttr, enemyDeck: exEnemyDeck, enemyHp: exEnemyHp, aiFor: exAiFor,
    stageDef: exStageDef, stageList: function () { return EXP_STAGES.map(function (d) { return { s: d.s, icon: d.icon, name: d.name, boss: !!d.boss, final: !!d.final }; }); },
    enemyInfo: exEnemyInfo, stageReward: exStageReward, completeText: exCompleteText,
    offerRelics: exOfferRelics, openRelicModal: exOpenRelicModal, pickRelic: exPickRelic,
    newRun: exNewRun, start: exStart, newRunAndBattle: exNewRunAndBattle, battleStart: exBattleStart, finish: exFinish, abandon: exAbandon,
    render: renderExpedition, gotoView: gotoView
  };
  EG.expeditionSummary = exSummary;
  EG.expeditionStart = exStart;
  EG.expeditionRelicById = exRelicById;

})(window.MD);
