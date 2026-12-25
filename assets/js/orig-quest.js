/* ============================================================
   마비노기 듀얼: 에린 아레나 — v48 원작 퀘스트 (orig-quest.js · MD.Orig)
   ------------------------------------------------------------
   Phase 3 — 원작 「마비노기 듀얼」(2015) 퀘스트 리뉴얼:
     1) 스태미나 시스템 (최대 58 + Lv×2 · 5분마다 +1 · 보석 7개 즉시 충전 · GM ∞)
     2) 원작 퀘스트 허브 (스토리 G1 · 랜덤 드래프트 챌린지 · 오늘의 미션 · 클래식 36장 보존)
     3) G1 「파르카의 제왕」 20화 (5챕터) — 대화 연출 + 조력자 대여 덱 + 특수 클리어 조건
     4) 랜덤 드래프트 챌린지 — 4×3 = 12장 보드 · 줄 고정(LOCK) · 무료 리롤 3회 · 100G 추가 리롤
        · 3속성 초과 시 속성 제외 · 초급/중급/상급 연전 (스태미나 5/10/20 · 보석 1/2/4)
     5) 오늘의 미션 — 오늘의 요일 효과 자동 적용 · KST 날짜 시드 테마 NPC 연전
   ------------------------------------------------------------
   · engine.js v47 훅(objective · setup · scriptedAi · dayEffect)을 그대로 사용.
   · data.js · engine.js · battle.js 는 수정하지 않는다(읽기 전용).
   · 신규 DOM/CSS 는 모두 .orig- / #orig- 접두사. 저장 키: md_st_* · md_g1_*.
   ============================================================ */
(function (MD) {
  'use strict';
  const O = MD.Orig = MD.Orig || {};
  O.VERSION = 'v74';

  const Core = () => MD.Core;
  const UI = () => MD.UI;
  const E = () => MD.Engine;
  const Store = () => MD.Store;
  const esc = (s) => (MD.UI && MD.UI.esc) ? MD.UI.esc(s) : String(s == null ? '' : s);
  const fmt = (n) => (Number(n) || 0).toLocaleString('ko-KR');
  function clickSfx() { try { const a = MD.Audio; if (a) { if (a.unlock) a.unlock(); if (a.click) a.click(); } } catch (e) { } }
  function toast(msg, ms) { try { if (MD.UI && MD.UI.toast) MD.UI.toast(msg, ms); } catch (e) { } }
  function rnd(n) { return Math.floor(Math.random() * n); }

  /* ============================================================
     1. 스태미나 (원작: 랭크마다 최대 +2 · 5분마다 +1 · 보석 7개 즉시 충전 · GM ∞)
     ============================================================ */
  /* v60: 🧪 스태미나 포션 — 최대치를 넘겨서 최대 +30까지 회복 허용 */
  const ST_CUR = 'md_st_cur', ST_TS = 'md_st_ts', ST_REGEN_MS = 5 * 60 * 1000, ST_GEM_COST = 7, ST_OVER_CAP = 30;
  const Stamina = O.Stamina = {
    CUR_KEY: ST_CUR, TS_KEY: ST_TS, REGEN_MS: ST_REGEN_MS, GEM_COST: ST_GEM_COST, OVER_CAP: ST_OVER_CAP,
    max: function () {
      const C = Core();
      const lv = (C && C.level) ? C.level() : 1;
      return 58 + Math.max(1, lv) * 2;
    },
    unlimited: function () {
      try { return !!(MD.Core && MD.Core.isOwner && MD.Core.isOwner()); } catch (e) { return false; }
    },
    fmtMs: function (ms) {
      const s = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
      const m = Math.floor(s / 60), r = s % 60;
      return m + ':' + (r < 10 ? '0' : '') + r;
    },
    _read: function () {
      const S = Store();
      let cur = null, ts = null;
      try { cur = S.get(ST_CUR, null); ts = S.get(ST_TS, null); } catch (e) { }
      cur = (cur == null || isNaN(Number(cur))) ? null : Number(cur);
      ts = (ts == null || isNaN(Number(ts))) ? null : Number(ts);
      return { cur: cur, ts: ts };
    },
    _write: function (cur, ts) {
      const S = Store();
      try { S.set(ST_CUR, Math.max(0, Math.round(cur))); S.set(ST_TS, Math.round(ts)); } catch (e) { }
    },
    /* 경과 시간만큼 5분당 1 회복한 뒤 {cur, max, ts} 반환 */
    sync: function (now) {
      now = (now == null) ? Date.now() : now;
      const max = this.max();
      const r = this._read();
      let cur = r.cur, ts = r.ts;
      if (cur == null) { cur = max; ts = now; this._write(cur, ts); return { cur: cur, max: max, ts: ts }; }
      if (ts == null) ts = now;
      if (cur >= max) {
        /* v60: 최대치 초과분(포션 +30까지)은 그대로 유지하고 자연 회복은 멈춘다 */
        const cap = max + ST_OVER_CAP;
        if (cur > cap) cur = cap;
        ts = now; this._write(cur, ts); return { cur: cur, max: max, ts: ts };
      }
      let dirty = false;
      if (now > ts) {
        const gained = Math.floor((now - ts) / ST_REGEN_MS);
        if (gained > 0) {
          cur = Math.min(max, cur + gained);
          ts = (cur >= max) ? now : (ts + gained * ST_REGEN_MS);
          dirty = true;
        }
      }
      if (cur > max) { cur = max; ts = now; dirty = true; }
      if (dirty) this._write(cur, ts);
      return { cur: cur, max: max, ts: ts };
    },
    info: function (now) {
      now = (now == null) ? Date.now() : now;
      const s = this.sync(now);
      const inf = this.unlimited();
      const max = s.max;
      const cur = inf ? max : s.cur;
      const nextInMs = (inf || s.cur >= max) ? 0 : Math.max(0, s.ts + ST_REGEN_MS - now);
      return { cur: cur, raw: s.cur, max: max, unlimited: inf, nextInMs: nextInMs, ratio: max > 0 ? Math.min(1, cur / max) : 0 };
    },
    /* 스태미나 소모 — 모자라면 {ok:false} (GM 은 무제한이라 그대로 통과) */
    spend: function (n) {
      n = Math.max(0, Math.round(Number(n) || 0));
      if (this.unlimited()) return { ok: true, unlimited: true, cur: this.max() };
      const now = Date.now();
      const s = this.sync(now);
      if (s.cur < n) return { ok: false, need: n, cur: s.cur };
      const wasFull = s.cur >= s.max;
      const cur = s.cur - n;
      this._write(cur, wasFull ? now : s.ts);
      return { ok: true, cur: cur, max: s.max };
    },
    add: function (n) {
      if (this.unlimited()) return { ok: true, unlimited: true };
      const now = Date.now();
      const s = this.sync(now);
      const cur = Math.min(s.max, s.cur + Math.max(0, Math.round(Number(n) || 0)));
      this._write(cur, cur >= s.max ? now : s.ts);
      return { ok: true, cur: cur };
    },
    /* v60: 🧪 스태미나 포션 — 최대치를 넘겨 회복(최대 max+30). 한계면 {ok:false, reason:'cap'} */
    addOver: function (n) {
      if (this.unlimited()) return { ok: true, unlimited: true };
      const now = Date.now();
      const s = this.sync(now);
      const cap = s.max + ST_OVER_CAP;
      const want = Math.max(0, Math.round(Number(n) || 0));
      const cur = Math.min(cap, s.cur + want);
      if (cur <= s.cur) return { ok: false, reason: 'cap', cur: s.cur, max: s.max, cap: cap, gained: 0 };
      this._write(cur, now);
      return { ok: true, cur: cur, max: s.max, cap: cap, gained: cur - s.cur };
    },
    /* 💎 보석 7개로 즉시 완충 */
    refillWithGems: function () {
      if (this.unlimited()) return { ok: true, unlimited: true };
      const C = Core();
      const gems = (C && C.wallet) ? (Number(C.wallet.gems) || 0) : 0;
      if (gems < ST_GEM_COST) return { ok: false, reason: 'gems', need: ST_GEM_COST, gems: gems };
      const now = Date.now();
      const max = this.max();
      try { C.addGems(-ST_GEM_COST); } catch (e) { return { ok: false, reason: 'wallet' }; }
      this._write(max, now);
      return { ok: true, cur: max, max: max, gems: C.wallet.gems };
    }
  };

  function staminaChipInner(st) {
    const inf = st.unlimited;
    return '<span class="oqs-txt">' + (inf ? '⚡ ∞' : ('⚡ ' + st.cur + '/' + st.max)) + '</span>' +
      '<span class="oqs-sub">' + (inf ? 'GM 무제한' : (st.cur >= st.max ? '가득 참' : ('+1 · ' + Stamina.fmtMs(st.nextInMs)))) + '</span>';
  }

  function paintStamina(el, st) {
    if (!el) return;
    el.dataset.stamina = st.unlimited ? 'inf' : (st.cur + '/' + st.max);
    el.dataset.gm = st.unlimited ? '1' : '0';
    el.dataset.nextMs = String(st.nextInMs || 0);
    const t = el.querySelector('#orig-stamina-txt, .oqs-txt');
    if (t) t.textContent = st.unlimited ? '⚡ ∞' : ('⚡ ' + st.cur + '/' + st.max);
    const s = el.querySelector('#orig-stamina-next, .oqs-sub');
    if (s) s.textContent = st.unlimited ? 'GM 무제한' : (st.cur >= st.max ? '가득 참' : ('+1 · ' + Stamina.fmtMs(st.nextInMs)));
    const f = el.querySelector('#orig-stamina-fill, .oqs-i');
    if (f) f.style.width = (st.unlimited ? 100 : Math.round(st.ratio * 100)) + '%';
  }
  O.paintStamina = paintStamina;

  /* 스태미나 캡슐/시간 실시간 갱신 (20초마다) */
  if (typeof setInterval === 'function') {
    try {
      setInterval(function () {
        try {
          if (!MD.Orig || !MD.Orig.Stamina) return;
          const st = MD.Orig.Stamina.info();
          document.querySelectorAll('#orig-stamina, .orig-q-stamina').forEach(function (el) { paintStamina(el, st); });
        } catch (e) { }
      }, 20000);
    } catch (e) { }
  }

  /* ============================================================
     2. G1 「파르카의 제왕」 — 20화 (5챕터)
     ============================================================ */
  const DECK = {
    /* 대여 덱 (조력자) */
    elf_guide: ['n_wolf', 'n_archer', 'n_elf', 'n_druid', 'n_trent', 'n_hound', 'n_boar', 'n_giant_ant', 'n_fox', 'n_hawk', 'n_grace', 'n_call'],
    elf_guard: ['n_elf', 'n_archer', 'n_druid', 'n_trent', 'n_wolf', 'n_boar', 'l_priest', 'l_acolyte', 'l_heal', 'l_knight', 'l_archer', 'l_blessing'],
    three_flag: ['l_knight', 'l_archer', 'l_priest', 'l_heal', 'l_paladin', 'l_angel_basic', 'g_knight', 'g_squire', 'g_barbarian', 'g_mud', 'g_goblin_archer', 'g_bomber'],
    forest_mana: ['n_elf', 'n_archer', 'n_druid', 'n_wolf', 'n_boar', 'n_hawk', 'm_wisp', 'm_frostshield', 'm_magic_missile', 'm_water_servant', 'm_icebolt', 'm_dolphin'],
    witch_loan: ['n_elf', 'n_archer', 'n_druid', 'n_wolf', 'n_boar', 'n_thorns', 'l_priest', 'l_heal', 'l_knight', 'l_angel_basic', 'l_blessing', 'l_paladin'],
    kobold_gold: ['g_goblin', 'g_knight', 'g_squire', 'g_bomber', 'g_firebomb', 'g_barbarian', 'g_health_potion', 'g_goldarmor', 'n_archer', 'n_wolf', 'n_druid', 'n_boar'],
    gold_light: ['g_knight', 'g_squire', 'g_barbarian', 'g_goldarmor', 'g_recruiter', 'g_captain', 'l_archer', 'l_knight', 'l_priest', 'l_heal', 'l_paladin', 'l_angel_basic'],
    dark_nature: ['d_skeleton', 'd_ghoul', 'd_dark_elf', 'd_wraith', 'd_grave_warden', 'n_wolf', 'n_archer', 'n_druid', 'n_trent', 'n_boar', 'n_poison', 'n_thorns'],
    gold_dark: ['g_goblin', 'g_dwarf', 'g_knight', 'g_squire', 'g_goldarmor', 'g_gold_invest', 'd_skeleton', 'd_assassin', 'd_dark_elf', 'd_curse', 'd_soulthief', 'd_vampire'],
    gold_light_shield: ['g_goblin', 'g_dwarf', 'g_knight', 'g_squire', 'g_health_potion', 'g_goldarmor', 'l_priest', 'l_heal', 'l_knight', 'l_paladin', 'l_blessing', 'l_angel_basic'],
    gold_mana: ['g_goblin', 'g_goblin_archer', 'g_bomber', 'g_goblin_bomber', 'g_golem', 'g_firebomb', 'g_barbarian', 'g_cat_merchant', 'm_wisp', 'm_imp', 'm_frostshield', 'm_magic_missile'],
    nature_light: ['n_elf', 'n_archer', 'n_druid', 'n_trent', 'n_boar', 'n_slime', 'l_priest', 'l_acolyte', 'l_heal', 'l_knight', 'l_paladin', 'l_angel_basic'],
    gold_dark_castif: ['g_mud', 'g_mud_archer', 'g_knight', 'g_barbarian', 'g_captain', 'g_mud_dras', 'd_curse', 'd_skeleton', 'd_dark_elf', 'd_vampire', 'd_wraith', 'd_grave_warden'],
    mana_light: ['m_wisp', 'm_imp', 'm_frostshield', 'm_magic_missile', 'm_icebolt', 'm_dolphin', 'm_water_servant', 'l_priest', 'l_heal', 'l_knight', 'l_angel_basic', 'l_blessing'],
    light_nature: ['l_priest', 'l_acolyte', 'l_heal', 'l_knight', 'l_paladin', 'l_angel_basic', 'n_elf', 'n_archer', 'n_druid', 'n_trent', 'n_boar', 'n_wolf'],
    light_dark: ['l_priest', 'l_heal', 'l_knight', 'l_paladin', 'l_angel_basic', 'l_judgment', 'd_skeleton', 'd_dark_elf', 'd_curse', 'd_vampire', 'd_wraith', 'd_grave_warden'],
    light_dark_gold: ['l_knight', 'l_angel_basic', 'l_heal', 'l_blessing', 'd_skeleton', 'd_vampire', 'd_curse', 'd_wraith', 'g_knight', 'g_barbarian', 'g_captain', 'g_shieldmaiden'],
    free_final: ['g_knight', 'g_barbarian', 'l_archer', 'l_heal', 'l_angel_basic', 'n_elf', 'n_archer', 'n_wolf', 'n_druid', 'g_squire', 'l_knight', 'n_trent'],
    /* 보스 덱 */
    boss_goblin: ['g_goblin', 'g_goblin_archer', 'g_bomber', 'g_squire', 'g_dwarf', 'g_pirate_domingo', 'g_goblin_bomber', 'g_barbarian', 'g_mud', 'g_mud_archer', 'g_goldarmor', 'g_pirate_coin'],
    boss_elf: ['n_elf', 'n_archer', 'n_druid', 'n_wolf', 'n_trent', 'l_priest', 'l_knight', 'l_heal', 'l_angel_basic', 'n_boar', 'n_hawk', 'l_paladin'],
    boss_mercenary: ['g_knight', 'g_squire', 'g_barbarian', 'g_goldarmor', 'g_recruiter', 'g_captain', 'g_mud', 'g_shieldmaiden', 'l_knight', 'l_archer', 'l_heal', 'l_priest'],
    boss_witch: ['n_elf', 'n_archer', 'n_wolf', 'n_druid', 'n_poison', 'n_thorns', 'l_priest', 'l_heal', 'l_angel_basic', 'l_knight', 'n_hawk', 'n_boar'],
    boss_forest: ['n_elf', 'n_archer', 'n_wolf', 'n_druid', 'n_boar', 'n_slime', 'm_wisp', 'm_frostshield', 'm_magic_missile', 'm_icebolt', 'm_water_servant', 'm_dolphin'],
    boss_kobold: ['g_goblin', 'g_goblin_archer', 'g_goblin_bomber', 'g_bomber', 'g_goblin_treasurer', 'g_barbarian', 'n_elf', 'n_archer', 'n_wolf', 'n_boar', 'n_hound', 'n_druid'],
    boss_grave: ['d_skeleton', 'd_ghoul', 'd_dark_elf', 'd_wraith', 'd_grave_warden', 'd_curse', 'n_wolf', 'n_archer', 'n_druid', 'n_trent', 'n_poison', 'n_thorns'],
    boss_relic: ['g_dwarf', 'g_knight', 'g_squire', 'g_goldarmor', 'g_gold_invest', 'g_goblin', 'd_skeleton', 'd_assassin', 'd_dark_elf', 'd_curse', 'd_soulthief', 'd_vampire'],
    boss_shield: ['g_dwarf', 'g_knight', 'g_squire', 'g_goldarmor', 'g_health_potion', 'g_goblin', 'l_priest', 'l_heal', 'l_knight', 'l_paladin', 'l_blessing', 'l_angel_basic'],
    boss_tarlach: ['n_elf', 'n_archer', 'n_druid', 'n_wolf', 'n_trent', 'n_boar', 'm_wisp', 'm_frostshield', 'm_magic_missile', 'm_icebolt', 'm_water_servant', 'm_dolphin'],
    boss_blin: ['g_goblin', 'g_goblin_archer', 'g_bomber', 'g_goblin_bomber', 'g_golem', 'g_firebomb', 'g_barbarian', 'g_cat_merchant', 'm_wisp', 'm_imp', 'm_frostshield', 'm_magic_missile'],
    boss_house: ['n_elf', 'n_archer', 'n_druid', 'n_trent', 'n_boar', 'n_slime', 'l_priest', 'l_acolyte', 'l_heal', 'l_knight', 'l_paladin', 'l_angel_basic'],
    boss_castif: ['g_mud', 'g_mud_archer', 'g_knight', 'g_barbarian', 'g_captain', 'g_mud_dras', 'd_curse', 'd_skeleton', 'd_dark_elf', 'd_vampire', 'd_wraith', 'd_grave_warden'],
    boss_airship: ['m_wisp', 'm_imp', 'm_frostshield', 'm_magic_missile', 'm_icebolt', 'm_dolphin', 'm_water_servant', 'l_priest', 'l_heal', 'l_knight', 'l_angel_basic', 'l_blessing'],
    boss_lake: ['l_priest', 'l_acolyte', 'l_heal', 'l_knight', 'l_paladin', 'l_angel_basic', 'n_elf', 'n_archer', 'n_druid', 'n_trent', 'n_boar', 'n_wolf'],
    boss_truth: ['l_priest', 'l_heal', 'l_knight', 'l_paladin', 'l_angel_basic', 'l_judgment', 'd_skeleton', 'd_dark_elf', 'd_curse', 'd_vampire', 'd_wraith', 'd_grave_warden'],
    boss_parka: ['l_knight', 'l_angel_basic', 'l_heal', 'l_blessing', 'd_skeleton', 'd_vampire', 'd_curse', 'd_wraith', 'g_knight', 'g_barbarian', 'g_captain', 'g_shieldmaiden'],
    boss_final: ['g_knight', 'g_barbarian', 'l_archer', 'l_heal', 'l_angel_basic', 'n_elf', 'n_archer', 'n_wolf', 'n_druid', 'g_squire', 'l_knight', 'n_trent']
  };

  const G1_CHARS = {
    remiel: { name: '레미엘', img: '@hero' },
    sera: { name: '세라', img: 'card:g_wanderer_sara' },
    elis: { name: '엘리시스', img: 'card:n_elf_tris' },
    jegenoa: { name: '제제노아', img: 'card:d_witch_jegenoa' },
    jorgela: { name: '쉐이리 제메라', img: 'card:d_witch_jorgela' },
    jaina: { name: '바노바', img: 'card:d_witch_jaina' },
    rueri: { name: '루에리', img: 'card:g_warrior_rueri' },
    mari: { name: '마리', img: 'card:l_archer_mari' },
    tarlach: { name: '타르라크', img: 'card:n_druid_tarlach' },
    blin: { name: '닥터 블린블린', img: 'card:g_goblin_trandar' },
    castif: { name: '카스티프', img: 'card:g_mud_dras' },
    titi: { name: '티티', img: 'card:g_wanderer_chaki' },
    fergus: { name: '퍼거스', img: 'card:g_dwarf' },
    penne: { name: '펜네', img: 'card:n_aurora_dragon' },
    grandpa: { name: '할아버지', img: 'card:n_druid' },
    parka: { name: '제왕 파르카', img: 'card:d_demon_parka' },
    narrator: { name: '나레이터', img: '@emblem' }
  };
  O.G1_CHARS = G1_CHARS;

  const CHAPTER_TITLES = {
    1: '제1장 출발, 그리고 엘프',
    2: '제2장 마녀 세 자매',
    3: '제3장 용의 무덤',
    4: '제4장 머드와 고블린',
    5: '제5장 성지로'
  };
  O.G1_CHAPTERS = CHAPTER_TITLES;

  const G1_STORY = O.G1_STORY = [
    /* ---------- 제1장 출발, 그리고 엘프 ---------- */
    {
      no: 1, chapter: 1, ep: 1, title: '출발, 그리고 엘프', stamina: 5,
      bossName: '고블린 약탈대장', bossImg: 'assets/bg/portraits/boss1.webp', ai: 'beginner', bossHp: 20,
      loanName: '엘프의 안내 덱', loanDeck: DECK.elf_guide, bossDeck: DECK.boss_goblin,
      objective: { type: 'summonCount', count: 2, winText: '첫 소환 성공!', loseText: '소환 연습 실패…' },
      setup: { myRes: { N: 2 } }, scriptedAi: { mode: 'passive' },
      quote: '크르르… 하프엘프 놈, 이 길은 우리 땅이다!', taunt: '제법이군!',
      winQuote: '…뭐야, 그냥 고블린이었네.', loseQuote: '길이 막혀 버렸다…',
      reward: { gold: 200, gems: 10, card: 'n_elf' },
      script: {
        intro: [
          { who: 'sera', text: '정말 갈 거야? 성지의 물로 엘프의 피를 씻어 낸다고?' },
          { who: 'remiel', text: '…결정했어. 마을에선 더 못 견디겠어.' },
          { who: 'sera', text: '츳. 어쩔 수 없네. 내가 데려가 줄 테니까 따라와!' },
          { who: 'narrator', text: '고블린 무리가 길을 막아섰다. 빈 레인에 크리처를 2회 소환해 길을 열자.' }
        ],
        clear: [{ who: 'sera', text: '뭐야, 좀 하는데? 다음엔 내가 앞장설 거야.' }],
        fail: [{ who: 'sera', text: '정신 차려! 다시 해 보자고.' }]
      }
    },
    {
      no: 2, chapter: 1, ep: 2, title: '숲의 엘프 엘리시스', stamina: 5,
      bossName: '엘프 순찰대장', bossImg: 'assets/bg/portraits/boss2.webp', ai: 'beginner', bossHp: 25,
      loanName: '숲의 엘프 호위 덱', loanDeck: DECK.elf_guard, bossDeck: DECK.boss_elf,
      objective: { type: 'surviveTurns', turns: 5, winText: '5턴을 버텨 냈다!', loseText: '엘프들이 밀려났다…' },
      setup: { myRes: { N: 1, L: 1 }, enemyField: [{ lane: 2, card: 'g_goblin', lv: 1, tag: 'foe' }] },
      scriptedAi: { mode: 'passive' },
      quote: '인간 소년, 이 숲은 우리가 지킨다.', taunt: '호위가 굳건하군.',
      winQuote: '…버텨 냈어. 다음으로 가자.', loseQuote: '엘프의 호위가 뚫렸다.',
      reward: { gold: 220, gems: 10, card: 'n_archer' },
      script: {
        intro: [
          { who: 'elis', text: '엘프를 대표해 길을 안내하러 왔습니다. 제가 뒤를 지킬게요.' },
          { who: 'sera', text: '…아줌마 같은 말투네.' },
          { who: 'elis', text: '후후, 고운 말을 배워 두세요. 5턴만 버텨 주시면 됩니다.' },
          { who: 'remiel', text: '…알겠어.' }
        ],
        clear: [{ who: 'elis', text: '훌륭합니다. 이 숲이 두 분을 기억할 거예요.' }],
        fail: [{ who: 'elis', text: '괜찮아요, 다시 한 번 지켜 드릴게요.' }]
      }
    },
    {
      no: 3, chapter: 1, ep: 3, title: '진영 깃발', stamina: 5,
      bossName: '머드 용병대장', bossImg: 'assets/bg/portraits/boss3.webp', ai: 'beginner', bossHp: 24,
      loanName: '삼용사의 깃발 덱', loanDeck: DECK.three_flag, bossDeck: DECK.boss_mercenary,
      objective: { type: 'protectUnit', turns: 4, name: '진영 깃발 수호자', winText: '깃발을 지켜 냈다!', loseText: '깃발이 쓰러졌다…' },
      setup: { myField: [{ lane: 1, card: 'n_elf', lv: 1, tag: 'protect', protected: true, name: '진영 깃발 수호자', hp: 5, atk: 1 }], enemyField: [{ lane: 3, card: 'g_goblin', lv: 1, atk: 1, hp: 2 }] },
      scriptedAi: { mode: 'passive' },
      quote: '깃발을 꺾으면 주도권은 우리 것이다!', taunt: '용병단, 밀어붙여라!',
      winQuote: '깃발이 버텼어. …다음엔 내가 들고 갈까?', loseQuote: '깃발이 꺾였다…',
      reward: { gold: 250, gems: 12, card: 'l_archer' },
      script: {
        intro: [
          { who: 'rueri', text: '정의의 삼용사 루에리, 참전! 엘프들이 진영 깃발을 노리고 있다!' },
          { who: 'mari', text: '루에리, 흥분하지 말고. 깃발 곁의 수호자를 4라운드 지켜 내자.' },
          { who: 'remiel', text: '…시끄러운 사람들.' },
          { who: 'rueri', text: '정의는 시끄러워도 꺾이지 않는다!' }
        ],
        clear: [{ who: 'rueri', text: '정의가 승리했다! 자, 이 카드를 받아 가라!' }],
        fail: [{ who: 'mari', text: '루에리, 차분히 다음에 다시 해 보자.' }]
      }
    },
    {
      no: 4, chapter: 1, ep: 4, title: '만남', stamina: 5,
      bossName: '제제노아', bossImg: 'assets/bg/portraits/boss4.webp', ai: 'beginner', bossHp: 24,
      loanName: '숲과 마나의 덱', loanDeck: DECK.forest_mana, bossDeck: DECK.boss_witch,
      objective: { type: 'killTarget', target: { tag: 'minion', name: '제제노아의 부하' }, count: 1, withinTurns: 5, winText: '부하를 처치했다!', loseText: '부하가 도망쳤다…' },
      setup: { enemyField: [{ lane: 2, card: 'g_goblin', lv: 1, tag: 'minion', name: '제제노아의 부하', atk: 2, hp: 4 }], enemyRes: { G: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '거기 하프엘프! 예쁜 마녀 언니들이 데려가 줄게~', taunt: '츳, 부하 하나쯤이야.',
      winQuote: '…부하는 처리했어. 다음엔 본체다.', loseQuote: '부하에게 길이 막혔다…',
      reward: { gold: 280, gems: 12, card: 'n_wolf' },
      script: {
        intro: [
          { who: 'jegenoa', text: '거기 하프엘프! 예쁜 마녀 언니들이 데려가 줄게~' },
          { who: 'remiel', text: '…그쪽은 부하가 먼저 덤벼들었다.' },
          { who: 'sera', text: '뒤에 숨은 그 녀석! 저 부하부터 처리하자.' },
          { who: 'jegenoa', text: '츳, 쓸모없는 녀석은 버려야지.' }
        ],
        clear: [{ who: 'sera', text: '흥, 마녀가 뭘 해도 우리가 이기지!' }],
        fail: [{ who: 'jegenoa', text: '에헤헤, 부하도 못 이기네~' }]
      }
    },
    /* ---------- 제2장 마녀 세 자매 ---------- */
    {
      no: 5, chapter: 2, ep: 1, title: '마녀 세 자매', stamina: 5,
      bossName: '마녀 세 자매', bossImg: 'assets/bg/portraits/boss5.webp', ai: 'beginner', bossHp: 25,
      loanName: '마녀 동맹의 덱', loanDeck: DECK.witch_loan, bossDeck: DECK.boss_witch,
      objective: { type: 'surviveTurns', turns: 4, winText: '4턴을 버텨 냈다!', loseText: '세 자매에게 밀렸다…' },
      setup: { myRes: { N: 1, L: 1 }, enemyField: [{ lane: 0, card: 'n_elf', lv: 1, atk: 1, hp: 2 }, { lane: 4, card: 'n_archer', lv: 1, atk: 1, hp: 2 }] },
      scriptedAi: { mode: 'passive' },
      quote: '세 자매가 한꺼번에 덤벼들 줄이야!', taunt: '언니, 아직 안 끝났어!',
      winQuote: '…시끄러운 세 자매였어.', loseQuote: '세 자매의 만담에 밀렸다…',
      reward: { gold: 300, gems: 15, card: 'n_hunt' },
      script: {
        intro: [
          { who: 'jegenoa', text: '제제노아 언니 등장~' },
          { who: 'jorgela', text: '하프엘프가 누구였더라… 아무튼 내가 데려갈래!' },
          { who: 'jaina', text: '…나, 나쁘지 않겠지? 4턴만 버텨 보면 알려 줄게.' },
          { who: 'sera', text: '세 자매가 떠드는 통에 머리가 아파…!' }
        ],
        clear: [{ who: 'jegenoa', text: '흥, 다음엔 언니가 직접 나설 거야!' }],
        fail: [{ who: 'jaina', text: '으아… 또 실패했어…' }]
      }
    },
    {
      no: 6, chapter: 2, ep: 2, title: '하프엘프는 누구?', stamina: 5,
      bossName: '쉐이리 제메라', bossImg: 'assets/bg/portraits/boss6.webp', ai: 'beginner', bossHp: 25,
      loanName: '자연과 마나의 덱', loanDeck: DECK.forest_mana, bossDeck: DECK.boss_forest,
      objective: { type: 'playCard', kind: 'creature', count: 2, winText: '크리처 2회 소환 완료!', loseText: '소환이 막혔다…' },
      setup: { myRes: { M: 2, N: 1 } }, scriptedAi: { mode: 'passive' },
      quote: '잠깐, 하프엘프가 누구였더라? 너? 너?', taunt: '기억났어! 아마도…',
      winQuote: '…이제 기억났어?', loseQuote: '건망증에게 졌다…',
      reward: { gold: 320, gems: 15, card: 'n_druid' },
      script: {
        intro: [
          { who: 'jorgela', text: '잠깐, 하프엘프가 누구였더라? 너? 너?' },
          { who: 'remiel', text: '…한 명씩 물어봐.' },
          { who: 'jorgela', text: '아무튼 크리처를 두 번 소환하면 기억날 거야!' },
          { who: 'sera', text: '건망증이 아니라 그냥 무관심한 거 아니야?' }
        ],
        clear: [{ who: 'jorgela', text: '아하! 기억났다! …아마도.' }],
        fail: [{ who: 'jorgela', text: '어라, 내가 뭘 하려고 했더라?' }]
      }
    },
    {
      no: 7, chapter: 2, ep: 3, title: '코볼트 동굴의 상자', stamina: 5,
      bossName: '코볼트 족장', bossImg: 'assets/bg/portraits/boss7.webp', ai: 'beginner', bossHp: 24,
      loanName: '상인 티티의 덱', loanDeck: DECK.kobold_gold, bossDeck: DECK.boss_kobold,
      objective: { type: 'killTarget', target: { tag: 'treasure', name: '수상한 보물상자' }, count: 1, withinTurns: 4, winText: '보물상자 파괴!', loseText: '상자가 숨을 참았다…' },
      setup: { myRes: { G: 2, N: 1 }, enemyField: [{ lane: 2, card: 'g_goblin_treasurer', lv: 1, tag: 'treasure', name: '수상한 보물상자', hp: 8, atk: 0 }] },
      scriptedAi: { mode: 'passive' },
      quote: '내 보물에 손대지 마라!', taunt: '크르륵… 상자가!',
      winQuote: '…상자 안은 비었어. 함정이었네.', loseQuote: '상자를 열지 못했다…',
      reward: { gold: 350, gems: 15, card: 'g_goblin_treasurer' },
      script: {
        intro: [
          { who: 'titi', text: '저 상자… 열면 뭐가 있을까??' },
          { who: 'sera', text: '열지 마. 저건 함정이야!' },
          { who: 'titi', text: '에이~ 4턴 안에 저 보물상자만 부수면 되는 거지? 해 볼게!' },
          { who: 'remiel', text: '…상자에 손대는 건 자유지만, 뒤는 책임져.' }
        ],
        clear: [{ who: 'titi', text: '뿌듯해! 필요 없는 건 다 부숴 버리는 거야!' }],
        fail: [{ who: 'sera', text: '그래서 열지 말랬잖아!' }]
      }
    },
    {
      no: 8, chapter: 2, ep: 4, title: '바노바의 눈물', stamina: 5,
      bossName: '바노바', bossImg: 'assets/bg/portraits/boss8.webp', ai: 'beginner', bossHp: 25,
      loanName: '골드와 빛의 덱', loanDeck: DECK.gold_light, bossDeck: DECK.boss_mercenary,
      objective: { type: 'heroHpAtLeast', hp: 10, turns: 4, winText: 'HP 10 이상 유지!', loseText: '영웅 HP가 10 아래로…' },
      setup: { myRes: { G: 2, L: 1 }, enemyField: [{ lane: 1, card: 'g_goblin', lv: 1, atk: 1, hp: 2 }] },
      scriptedAi: { mode: 'passive' },
      quote: '나 같은 게 마녀라니… 다 부서 버렸으면 좋겠어.', taunt: '…나, 제법이잖아?',
      winQuote: '루에리 덕분에 버텼어.', loseQuote: '…역시 나는 안 되는 걸까.',
      reward: { gold: 380, gems: 18, card: 'l_knight' },
      script: {
        intro: [
          { who: 'jaina', text: '나… 나 같은 게 마녀라니. 다 부서 버렸으면 좋겠어.' },
          { who: 'rueri', text: '그런 말 마라! 영웅의 HP를 10 이상 지키면 할 수 있다!' },
          { who: 'jaina', text: '…정 말? 그런데 왜 그렇게 정의로운 척하는 거야?' },
          { who: 'sera', text: '…이상한 커플이네.' }
        ],
        clear: [{ who: 'jaina', text: '해 냈어…! 나도 아직 포기 안 할래.' }],
        fail: [{ who: 'rueri', text: '괜찮아! 정의는 다시 일어선다!' }]
      }
    },
    /* ---------- 제3장 용의 무덤 ---------- */
    {
      no: 9, chapter: 3, ep: 1, title: '용의 무덤', stamina: 5,
      bossName: '무덤의 망령', bossImg: 'assets/bg/portraits/boss9.webp', ai: 'beginner', bossHp: 25,
      loanName: '어둠과 자연의 덱', loanDeck: DECK.dark_nature, bossDeck: DECK.boss_grave,
      objective: { type: 'surviveTurns', turns: 6, winText: '6턴을 버텨 냈다!', loseText: '무덤에 삼켜졌다…' },
      setup: { myRes: { D: 1, N: 1 }, enemyField: [{ lane: 1, card: 'd_skeleton', lv: 1, atk: 1, hp: 2 }, { lane: 3, card: 'n_wolf', lv: 1, atk: 1, hp: 2 }] },
      scriptedAi: { mode: 'passive' },
      quote: '여기가… 용의 무덤인가.', taunt: '아직 살아 있구나…',
      winQuote: '…6턴을 버텼어. 무덤이 우리를 통과시켰네.', loseQuote: '무덤의 어둠이 짙다…',
      reward: { gold: 420, gems: 20, card: 'n_trent' },
      script: {
        intro: [
          { who: 'grandpa', text: '이곳이 용의 무덤… 6턴만 버텨도 무엇이 보일 거야.' },
          { who: 'elis', text: '…높은 곳은 아니지만, 숨이 막히네요.' },
          { who: 'remiel', text: '…무덤이 살아 있네.' },
          { who: 'narrator', text: '어둠이 깔린 항아리들 사이에서 무언가가 숨을 쉰다. 6턴을 버텨라.' }
        ],
        clear: [{ who: 'grandpa', text: '흐흐, 무덤도 인내 앞에서는 길을 비켜 주지.' }],
        fail: [{ who: 'elis', text: '제가… 제가 뒤를 보지 못했어요.' }]
      }
    },
    {
      no: 10, chapter: 3, ep: 2, title: '자르카의 무구', stamina: 5,
      bossName: '무구의 혼', bossImg: 'assets/bg/portraits/boss10.webp', ai: 'beginner', bossHp: 26,
      loanName: '골드와 어둠의 덱', loanDeck: DECK.gold_dark, bossDeck: DECK.boss_relic,
      objective: { type: 'killTarget', target: { tag: 'relic', name: '자르카의 무구의 혼' }, count: 1, winText: '무구의 혼을 파괴했다!', loseText: '무구가 봉인을 거부한다…' },
      setup: { myRes: { G: 1, D: 2 }, enemyField: [{ lane: 2, card: 'd_soul_armor', lv: 1, tag: 'relic', name: '자르카의 무구의 혼', atk: 2, hp: 7 }] },
      scriptedAi: { mode: 'passive' },
      quote: '이 무구는 내가 다뤄야 한다고요!', taunt: '아직 혼이 남아 있군!',
      winQuote: '…이제 무구도 얌전해졌군요.', loseQuote: '무구의 혼이 사나워지고 있다!',
      reward: { gold: 450, gems: 20, card: 'g_dwarf' },
      script: {
        intro: [
          { who: 'fergus', text: '이보시오! 아름다운 마녀 양반, 이 무구는 내가 다뤄야 한다고요!' },
          { who: 'jorgela', text: '누구세요, 아저씨?' },
          { who: 'fergus', text: '…아직 무구의 혼이 깃들어 있군. 저 녀석부터 파괴해야 해!' },
          { who: 'elis', text: '…쓸데없는 데 정신이 팔리는군요.' }
        ],
        clear: [{ who: 'fergus', text: '흐흐, 대장장이의 솜씨를 보았는가!' }],
        fail: [{ who: 'fergus', text: '이보시오! 다시 한 번 부탁드리오!' }]
      }
    },
    {
      no: 11, chapter: 3, ep: 3, title: '영원한 봉인', stamina: 5,
      bossName: '봉인 파괴자', bossImg: 'assets/bg/portraits/boss11.webp', ai: 'beginner', bossHp: 25,
      loanName: '골드와 빛의 봉인 덱', loanDeck: DECK.gold_light_shield, bossDeck: DECK.boss_shield,
      objective: { type: 'noHeroDamage', turns: 3, winText: '영원한 봉인 완성!', loseText: '봉인이 깨졌다…' },
      setup: { myRes: { G: 1, L: 2 }, enemyField: [{ lane: 0, card: 'd_skeleton', lv: 1, atk: 1, hp: 2 }, { lane: 4, card: 'd_ghoul', lv: 1, atk: 1, hp: 2 }] },
      scriptedAi: { mode: 'passive' },
      quote: '영원한 봉인… 수리인 척 부숴 버리겠습니다.', taunt: '조금만 더 버티시오!',
      winQuote: '봉인이 완성됐어… 고생했어.', loseQuote: '봉인이 다시 흔들린다…',
      reward: { gold: 480, gems: 22, card: 'l_sword_zarka' },
      script: {
        intro: [
          { who: 'fergus', text: '영원의 봉인… 이 무구는 내가 수리하는 척 부숴야 합니다.' },
          { who: 'elis', text: '3턴 동안 영웅이 공격받지 않으면 봉인이 완성됩니다.' },
          { who: 'remiel', text: '…봉인 중엔 공격하지 말라는 거네.' },
          { who: 'fergus', text: '그렇습니다! 대장장이 양반을 믿어 주시오.' }
        ],
        clear: [{ who: 'fergus', text: '영원히… 다시는 깨어나지 못하겠군.' }],
        fail: [{ who: 'fergus', text: '이보시오! 영웅이 다치면 안 된다고요!' }]
      }
    },
    {
      no: 12, chapter: 3, ep: 4, title: '타르라크의 약', stamina: 5,
      bossName: '타르라크 (곰)', bossImg: 'assets/bg/portraits/boss12.webp', ai: 'beginner', bossHp: 26,
      loanName: '자연과 마나의 덱', loanDeck: DECK.forest_mana, bossDeck: DECK.boss_tarlach,
      objective: { type: 'killTarget', target: { tag: 'mandrake', name: '만드라고라·거인벌레' }, count: 2, winText: '만드라고라·거인벌레 격파!', loseText: '약 재료가 사라졌다…' },
      setup: { myRes: { N: 1, M: 2 }, enemyField: [{ lane: 1, card: 'n_king_mandrake', lv: 1, tag: 'mandrake', name: '만드라고라', hp: 5, atk: 2 }, { lane: 3, card: 'n_giant_ant', lv: 1, tag: 'mandrake', name: '거인벌레', hp: 6, atk: 3 }] },
      scriptedAi: { mode: 'passive' },
      quote: '으르렁… 약을 먹으면 내가 곰이 된다고?', taunt: '아직 하나 남았다!',
      winQuote: '…약 재료는 모았어. 이제 곰이 되나?', loseQuote: '재료를 놓쳤다…',
      reward: { gold: 520, gems: 22, card: 'n_king_mandrake' },
      script: {
        intro: [
          { who: 'tarlach', text: '으르렁… 약을 먹으면 내가 곰이 된다고?' },
          { who: 'penne', text: '곰이 되면 멍청해 보인다. …그냥 만드라고라부터 없애.' },
          { who: 'tarlach', text: '그래! 만드라고라와 거인벌레, 내가 해치우겠다!' },
          { who: 'sera', text: '…왜 약을 먹고 곰이 되는 거야.' }
        ],
        clear: [{ who: 'tarlach', text: '으르렁! 좋아, 이제 약을… 어? 변신이 안 돼?' }],
        fail: [{ who: 'penne', text: '역시 멍청하다.' }]
      }
    },
    /* ---------- 제4장 머드와 고블린 ---------- */
    {
      no: 13, chapter: 4, ep: 1, title: '블린블린의 발명품', stamina: 5,
      bossName: '닥터 블린블린', bossImg: 'assets/bg/portraits/boss13.webp', ai: 'beginner', bossHp: 25,
      loanName: '골드와 마나의 덱', loanDeck: DECK.gold_mana, bossDeck: DECK.boss_blin,
      objective: { type: 'killTarget', count: 5, winText: '적 소환수 5마리 처치!', loseText: '발명품에 밀렸다…' },
      setup: { myRes: { G: 2, M: 1 }, enemyField: [{ lane: 1, card: 'g_goblin', lv: 1, atk: 1, hp: 2 }, { lane: 3, card: 'g_goblin_archer', lv: 1, atk: 1, hp: 2 }], enemyRes: { G: 3, M: 2 } },
      quote: '요! 내 발명품을 맛볼 준비 됐나, 하프엘프!', taunt: '리듬 탄다, 리듬!',
      winQuote: '…발명품이 다 부서졌네.', loseQuote: '블린블린의 발명품이 폭주한다!',
      reward: { gold: 560, gems: 25, card: 'g_goblin_bomber' },
      script: {
        intro: [
          { who: 'blin', text: '요! 내 발명품을 맛볼 준비 됐나, 하프엘프!' },
          { who: 'penne', text: '이자를… 힙합 소리 좀 그만 해.' },
          { who: 'blin', text: '리듬 있게 터뜨려 드리지, 적 소환수 5마리 쯤은 분해해 줘!' },
          { who: 'remiel', text: '…발명품이 참 냄새가 지독하네.' }
        ],
        clear: [{ who: 'blin', text: '쳇… 내 발명품이 이럴 리가 없는데.' }],
        fail: [{ who: 'blin', text: '요! 다음엔 더 센 걸로 가야겠네!' }]
      }
    },
    {
      no: 14, chapter: 4, ep: 2, title: '펜네의 집', stamina: 5,
      bossName: '펜네의 불길', bossImg: 'assets/bg/portraits/boss14.webp', ai: 'beginner', bossHp: 25,
      loanName: '자연과 빛의 수호 덱', loanDeck: DECK.nature_light, bossDeck: DECK.boss_house,
      objective: { type: 'protectUnit', turns: 5, name: '펜네의 집', winText: '펜네의 집을 지켜 냈다!', loseText: '집이 불타 버렸다…' },
      setup: { myField: [{ lane: 2, card: 'n_trent', lv: 1, tag: 'protect', protected: true, name: '펜네의 집', hp: 8, atk: 2 }], enemyField: [{ lane: 0, card: 'g_bomber', lv: 1, atk: 1, hp: 2 }] },
      scriptedAi: { mode: 'passive' },
      quote: '내 집이다. 불타 버리면 다시 지으면 되지만… 지금은 싫다.', taunt: '아직 타지 않았어!',
      winQuote: '흥, 5턴이나 버티다니… 인정해 주지.', loseQuote: '집이… 불타 버렸어.',
      reward: { gold: 600, gems: 25, card: 'n_lifespring_warden' },
      script: {
        intro: [
          { who: 'penne', text: '내 집이다. 불타 버리면 다시 지으면 되지만… 지금은 싫다.' },
          { who: 'remiel', text: '…지켜 주지.' },
          { who: 'penne', text: '흥, 5턴만 버텨 주면 인정해 주겠다.' },
          { who: 'sera', text: '삐진 아가씨를 달래려면 시간이 걸리네.' }
        ],
        clear: [{ who: 'penne', text: '…고맙다. 딱히 기쁜 건 아니지만.' }],
        fail: [{ who: 'penne', text: '집이… 다시 지으면 되는데, 왜 눈물이 나지.' }]
      }
    },
    {
      no: 15, chapter: 4, ep: 3, title: '카스티프의 우월함', stamina: 5,
      bossName: '카스티프', bossImg: 'assets/bg/portraits/boss15.webp', ai: 'beginner', bossHp: 25,
      loanName: '골드와 어둠의 덱', loanDeck: DECK.gold_dark_castif, bossDeck: DECK.boss_castif,
      objective: { type: 'turnLimitWin', turns: 8, winText: '8턴 안에 카스티프 격파!', loseText: '카스티프가 시간을 벌었다…' },
      setup: { enemyField: [{ lane: 2, card: 'g_mud_dras', lv: 1, atk: 2, hp: 5 }] },
      quote: '이 몸 카스티프가 우월하다! 하프엘프, 머드의 힘을 보아라!', taunt: '아직 이 몸이 우월하다!',
      winQuote: '…우월하다는 말만 많았네.', loseQuote: '카스티프가 우월했던 건가…',
      reward: { gold: 650, gems: 28, card: 'g_mud_dras' },
      script: {
        intro: [
          { who: 'castif', text: '이 몸 카스티프가 우월하다! 하프엘프, 머드의 힘을 보아라!' },
          { who: 'blin', text: '요, 잠깐만! 내가 아군이 되면 되잖아?' },
          { who: 'castif', text: '배신자! 상관없다, 이 몸이 8턴 안에 끝내 주지!' },
          { who: 'remiel', text: '…우월하다는 말만 많이 하네.' }
        ],
        clear: [{ who: 'blin', text: '요! 우월함은 이걸로 끝이군, 락 온!' }],
        fail: [{ who: 'castif', text: '하! 이 몸이 우월하다니까!' }]
      }
    },
    {
      no: 16, chapter: 4, ep: 4, title: '하늘의 비행선', stamina: 5,
      bossName: '폭풍의 비행선', bossImg: 'assets/bg/portraits/boss16.webp', ai: 'beginner', bossHp: 25,
      loanName: '마나와 빛의 비행선 덱', loanDeck: DECK.mana_light, bossDeck: DECK.boss_airship,
      objective: { type: 'reachResource', attr: 'M', total: 8, turns: 6, winText: '비행선 엔진 수리 완료!', loseText: '엔진이 멈추고 말았다…' },
      setup: { myRes: { M: 3, L: 1 } }, scriptedAi: { mode: 'passive' },
      quote: '비행선이… 정말… 높이 있네요.', taunt: '바닥이 안 보여요…!',
      winQuote: '…엔진을 고쳤어. 이제 내려가자.', loseQuote: '고소공포증이 발목을 잡았다…',
      reward: { gold: 720, gems: 28, card: 'g_cat_merchant' },
      script: {
        intro: [
          { who: 'elis', text: '비행선이… 정말… 높이 있네요. 바닥이 안 보여요.' },
          { who: 'penne', text: '고소공포증이라고? 밑을 보지 마.' },
          { who: 'elis', text: '마나 자원을 8까지 끌어올려 엔진을 수리하면 됩니다… 우웁.' },
          { who: 'remiel', text: '…떨어지지 않으니까 괜찮아.' }
        ],
        clear: [{ who: 'penne', text: '착륙이다. …괜찮아? 얼굴이 하얗다.' }],
        fail: [{ who: 'elis', text: '엔진이… 엔진이 멈췄어요…' }]
      }
    },
    /* ---------- 제5장 성지로 ---------- */
    {
      no: 17, chapter: 5, ep: 1, title: '최초인의 호수', stamina: 5,
      bossName: '호수의 수호자', bossImg: 'assets/bg/portraits/boss17.webp', ai: 'beginner', bossHp: 25,
      loanName: '빛과 자연의 덱', loanDeck: DECK.light_nature, bossDeck: DECK.boss_lake,
      objective: { type: 'surviveTurns', turns: 8, winText: '8턴을 버텨 냈다!', loseText: '호수의 물결이 우리를 밀어냈다…' },
      setup: { myRes: { L: 2, N: 1 }, enemyField: [{ lane: 1, card: 'n_elf', lv: 1, atk: 1, hp: 2 }, { lane: 3, card: 'l_knight', lv: 1, atk: 1, hp: 3 }] },
      scriptedAi: { mode: 'passive' },
      quote: '성지가 저 앞이야. …그런데 왜 다들 날 쳐다보지?', taunt: '아직… 설명이 끝나지 않았어!',
      winQuote: '…8턴을 버텼어. 이제 이야기를 들을 차례다.', loseQuote: '호수가 우리를 허락하지 않는다…',
      reward: { gold: 800, gems: 35, card: 'n_aurora_dragon' },
      script: {
        intro: [
          { who: 'sera', text: '성지가 저 앞이야. …그런데 왜 다들 날 쳐다보지?' },
          { who: 'elis', text: '세라… 사실은 말씀드려야 할 게 있습니다.' },
          { who: 'remiel', text: '…8턴만 버텨. 다 설명이 들릴 때까지.' },
          { who: 'sera', text: '…왜 나만 가만히 있어야 하는 건데!' }
        ],
        clear: [{ who: 'elis', text: '역시… 당신이 진짜 하프엘프였어요.' }],
        fail: [{ who: 'sera', text: '레미엘! 정신 차려!' }]
      }
    },
    {
      no: 18, chapter: 5, ep: 2, title: '엘프의 진실', stamina: 5,
      bossName: '배신자 엘프 장로', bossImg: 'assets/bg/portraits/boss18.webp', ai: 'beginner', bossHp: 26,
      loanName: '빛과 어둠의 덱', loanDeck: DECK.light_dark, bossDeck: DECK.boss_truth,
      objective: { type: 'killTarget', target: { tag: 'betrayer', name: '배신자 엘프 장로' }, count: 1, winText: '배신자를 처치했다!', loseText: '배신자가 성지를 더럽혔다…' },
      setup: { myRes: { L: 1, D: 2 }, enemyField: [{ lane: 2, card: 'd_dark_elf', lv: 1, tag: 'betrayer', name: '배신자 엘프 장로', hp: 8, atk: 3 }], enemyRes: { L: 1, D: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '하프엘프는 세라였습니다. 레미엘은 인간이었어요.', taunt: '진실을 알아도 늦었다!',
      winQuote: '…진실을 알았어. 세라는 어떻게 됐지?', loseQuote: '배신자의 속삭임이 이겼다…',
      reward: { gold: 900, gems: 40, card: 'l_light_rider' },
      script: {
        intro: [
          { who: 'elis', text: '하프엘프는 세라였습니다. 레미엘은 인간이었어요.' },
          { who: 'remiel', text: '…그래.' },
          { who: 'sera', text: '…나, 나는 배신한 적 없어! 저 엘프가 배신자인 거야!' },
          { who: 'remiel', text: '…배신자를 처리하고 이야기하자.' }
        ],
        clear: [{ who: 'sera', text: '…진실을 알았어도, 우리는 우리잖아.' }],
        fail: [{ who: 'sera', text: '레미엘! 아직 포기하기 일러!' }]
      }
    },
    {
      no: 19, chapter: 5, ep: 3, title: '제왕의 부활', stamina: 5,
      bossName: '제왕 파르카', bossImg: 'assets/bg/portraits/boss19.webp', ai: 'beginner', bossHp: 30,
      loanName: '전원 집결의 덱', loanDeck: DECK.light_dark_gold, bossDeck: DECK.boss_parka,
      objective: { type: 'killTarget', target: { tag: 'parka', name: '제왕 파르카' }, count: 1, winText: '제왕 파르카 격파!', loseText: '제왕의 위압에 밀렸다…' },
      setup: { myRes: { L: 1, D: 1, G: 1 }, enemyField: [{ lane: 2, card: 'd_demon_parka', lv: 1, tag: 'parka', name: '제왕 파르카', atk: 5, hp: 9 }], enemyRes: { D: 2, L: 1, G: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '하찮은 것들. 성지를 노린 자에게는 내가 심판을 내리지.', taunt: '하! 겨우 이 정도인가!',
      winQuote: '…우리가 해냈어. 제왕 파르카를 넘어뜨렸어.', loseQuote: '제왕 파르카의 그림자가 짙어졌다…',
      reward: { gold: 1200, gems: 50, card: 'd_demon_parka' },
      script: {
        intro: [
          { who: 'parka', text: '하찮은 것들. 성지를 노린 자에게는 내가 심판을 내리지.' },
          { who: 'jegenoa', text: '언니들… 우리도 도와줄게! 힘내는 거야!' },
          { who: 'jorgela', text: '하프엘프가 누구였더라… 아무튼 저 파르카를 부수자!' },
          { who: 'remiel', text: '…제왕 파르카를 격파한다.' }
        ],
        clear: [{ who: 'parka', text: '…이것이… 에린의 힘인가.' }],
        fail: [{ who: 'elis', text: '아직… 아직 끝나지 않았습니다!' }]
      }
    },
    {
      no: 20, chapter: 5, ep: 4, title: '에린의 아침', stamina: 5,
      bossName: '에린의 여명', bossImg: 'assets/bg/portraits/boss20.webp', ai: 'beginner', bossHp: 20,
      loanName: '자유의 덱', loanDeck: DECK.free_final, bossDeck: DECK.boss_final,
      objective: null,
      setup: { myRes: { G: 1, L: 1, N: 1 } },
      quote: '해가 떴네. …레미엘, 앞으로 어디 갈 거야?', taunt: '에린의 아침이 밝아 온다.',
      winQuote: '…에린을 조금 더 걸어 보려고.', loseQuote: '아침이 아직 오지 않았다…',
      reward: { gold: 1500, gems: 60, card: 'n_worldtree' },
      script: {
        intro: [
          { who: 'sera', text: '해가 떴네. …레미엘, 앞으로 어디 갈 거야?' },
          { who: 'remiel', text: '…에린을 조금 더 걸어 보려고.' },
          { who: 'elis', text: '그 길에 저도 함께하겠습니다. 물론 높은 곳은 빼고요.' },
          { who: 'narrator', text: '모험이 끝나고, 에린의 아침이 밝았다. — G1 파르카의 제왕 · 완' }
        ],
        clear: [{ who: 'sera', text: '…다음 이야기도 기대해도 되지? 츤.' }],
        fail: [{ who: 'sera', text: '아침은 아직이야. 다시 가자!' }]
      }
    }
  ];

  /* ---------- G1 진행도 저장 (md_g1_cleared) ---------- */
  const G1_KEY = 'md_g1_cleared';
  function g1Cleared() {
    try { const a = Store().get(G1_KEY, []); return Array.isArray(a) ? a.slice() : []; } catch (e) { return []; }
  }
  function g1Save(list) {
    try { Store().set(G1_KEY, list.slice()); } catch (e) { }
  }
  function g1ByNo(no) { return G1_STORY.find(function (e) { return e.no === Number(no); }) || null; }
  function g1IsCleared(no) { return g1Cleared().indexOf(Number(no)) >= 0; }
  function g1Unlocked(no) { return Number(no) === 1 || g1IsCleared(Number(no) - 1); }
  function g1Next() {
    for (let i = 0; i < G1_STORY.length; i++) { if (!g1IsCleared(G1_STORY[i].no)) return G1_STORY[i]; }
    return null;
  }
  function g1Label(ep) { return ep.chapter + '-' + ep.ep + ' ' + ep.title; }
  O.G1 = { KEY: G1_KEY, cleared: g1Cleared, save: g1Save, byNo: g1ByNo, isCleared: g1IsCleared, unlocked: g1Unlocked, next: g1Next, label: g1Label, CHAPTERS: CHAPTER_TITLES };

  function objectiveText(def) {
    if (!def || !def.type) return '';
    try { return E().objectiveLabel({ type: def.type, def: def, goal: (E().objectiveLabel ? def.count || def.turns || def.total || 1 : 1), progress: 0, done: false, failed: false }) || ''; }
    catch (e) { return def.type; }
  }
  function objectiveChip(def) {
    if (!def || !def.type) return '<span class="orig-g1-obj none">⚔ 자유 전투</span>';
    const label = objectiveText(def).replace(/\s*\([^)]*\)/g, '').trim();
    return '<span class="orig-g1-obj">🎯 ' + esc(label || def.type) + '</span>';
  }

  function charImgHTML(who) {
    const ch = G1_CHARS[who] || G1_CHARS.narrator;
    const img = ch.img || '@emblem';
    if (img.indexOf('card:') === 0) {
      const cid = img.slice(5);
      const c = MD.CARD[cid];
      const path = (c && c.art) ? c.art : ('assets/cards/' + cid + '.webp');
      return '<img src="' + MD.Art.cardUrl(cid) + '" data-art-path="' + esc(path) + '" alt="' + esc(ch.name) + '">';
    }
    if (img === '@hero') return '<img src="' + (Core().avatarUrl ? Core().avatarUrl() : MD.Art.url('assets/bg/portraits/hero_player.webp')) + '" data-art-path="' + esc(Core().avatarImgPath ? Core().avatarImgPath() : 'assets/bg/portraits/hero_player.webp') + '" alt="' + esc(ch.name) + '">';
    return '<img src="' + MD.Art.url('assets/bg/emblem.webp') + '" data-art-path="assets/bg/emblem.webp" alt="' + esc(ch.name) + '">';
  }

  /* ---------- G1 대화 연출 (초상 + 말풍선 + 스킵 + 조력자 대여 덱) ---------- */
  let dlg = null;   /* { no, step } */
  function openG1Episode(no) {
    const ep = g1ByNo(no); if (!ep) return false;
    if (!g1Unlocked(no)) { toast('이전 화를 먼저 클리어해야 해금됩니다'); return false; }
    dlg = { no: ep.no, step: 0 };
    const lines = (ep.script && ep.script.intro) ? ep.script.intro : [];
    if (!lines.length) { dlg = null; return Quest.startG1Battle(no); }
    UI().modal('<div class="orig-g1-dlg" id="orig-g1-dialog"></div>', {
      cls: 'orig-g1-dialog-modal', backdropClose: false,
      onMount: function (m) {
        const root = m.querySelector('#orig-g1-dialog');
        if (!root) return;
        root.onclick = function (e) {
          const b = e.target.closest ? e.target.closest('button') : null;
          if (!b) return;
          if (b.id === 'orig-g1-dlg-skip') { clickSfx(); const n = dlg ? dlg.no : ep.no; dlg = null; UI().closeModal(); Quest.startG1Battle(n); return; }
          if (b.id === 'orig-g1-dlg-next') {
            clickSfx();
            const n = dlg ? dlg.no : ep.no; const e2 = g1ByNo(n); const total = (e2.script && e2.script.intro) ? e2.script.intro.length : 0;
            if (dlg && dlg.step + 1 < total) { dlg.step += 1; renderG1Dialog(); }
            else { dlg = null; UI().closeModal(); Quest.startG1Battle(n); }
          }
        };
        renderG1Dialog();
      }
    });
    return true;
  }
  function renderG1Dialog() {
    const root = document.getElementById('orig-g1-dialog'); if (!root || !dlg) return;
    const ep = g1ByNo(dlg.no); if (!ep) return;
    const lines = (ep.script && ep.script.intro) ? ep.script.intro : [];
    const step = Math.max(0, Math.min(lines.length - 1, dlg.step));
    const ln = lines[step] || { who: 'narrator', text: '' };
    const ch = G1_CHARS[ln.who] || G1_CHARS.narrator;
    const last = step >= lines.length - 1;
    const deck = (ep.loanDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    const deckHTML = deck.map(function (id) {
      const c = MD.CARD[id]; if (!c) return '';
      const path = c.art || ('assets/cards/' + id + '.webp');
      return '<div class="orig-g1-dlg-deck-card" data-card-id="' + esc(id) + '" data-attr="' + esc(c.attr) + '"><img src="' + MD.Art.cardUrl(id) + '" data-art-path="' + esc(path) + '" alt="' + esc(c.name) + '"><span>' + esc(c.name) + '</span></div>';
    }).join('');
    root.dataset.ep = String(ep.no); root.dataset.step = String(step); root.dataset.total = String(lines.length); root.dataset.who = ln.who || '';
    root.innerHTML =
      '<div class="orig-g1-dlg-top">' +
        '<span class="orig-g1-dlg-ch">' + esc(CHAPTER_TITLES[ep.chapter] || '') + ' · ' + ep.chapter + '-' + ep.ep + '</span>' +
        '<span class="orig-g1-dlg-step" id="orig-g1-dlg-step">' + (step + 1) + ' / ' + lines.length + '</span>' +
      '</div>' +
      '<div class="orig-g1-dlg-scene">' +
        '<div class="orig-g1-dlg-portrait' + (ln.who === 'narrator' ? ' narr' : '') + '" id="orig-g1-dlg-portrait">' + charImgHTML(ln.who) + '</div>' +
        '<div class="orig-g1-dlg-say">' +
          '<span class="orig-g1-dlg-name" id="orig-g1-dlg-name">' + esc(ch.name) + '</span>' +
          '<div class="orig-g1-dlg-bubble" id="orig-g1-dlg-text">' + esc(ln.text || '') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="orig-g1-dlg-deck" id="orig-g1-dlg-deck">' +
        '<div class="orig-g1-dlg-deck-head"><b>🎴 조력자 대여 덱</b><span class="orig-g1-dlg-deck-name" id="orig-g1-dlg-deck-name">' + esc(ep.loanName || '대여 덱') + ' · ' + deck.length + '장</span><span class="orig-g1-dlg-objwrap" id="orig-g1-dlg-objective">' + objectiveChip(ep.objective) + '</span></div>' +
        '<div class="orig-g1-dlg-deck-grid">' + deckHTML + '</div>' +
        '<div class="orig-g1-dlg-deck-note">💡 내 덱 선택 없이 이 대여 덱으로 바로 도전합니다. ' + esc(ep.title) + ' — ' + esc(ep.bossName) + '</div>' +
      '</div>' +
      '<div class="orig-g1-dlg-actions">' +
        '<button type="button" class="btn ghost" id="orig-g1-dlg-skip">건너뛰기</button>' +
        '<button type="button" class="btn" id="orig-g1-dlg-next">' + (last ? '⚔ 전투 시작' : '다음 ▶') + '</button>' +
      '</div>';
  }

  function startG1Battle(no) {
    const ep = g1ByNo(no); if (!ep) return false;
    const C = Core(), E2 = E();
    if (!C || !E2) return false;
    const cost = ep.stamina || 5;
    const st = Stamina.spend(cost);
    if (!st.ok) { toast('스태미나가 부족합니다 (필요 ⚡' + cost + ' — 현재 ' + st.cur + ')'); openStaminaModal(); return false; }
    const loan = (ep.loanDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    const boss = (ep.bossDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    if (loan.length !== 12 || boss.length !== 12) { toast('스테이지 덱 데이터 오류'); return false; }
    const stage = { no: ep.no, title: ep.title, bossName: ep.bossName, bossImg: ep.bossImg, quote: ep.quote, taunt: ep.taunt, passiveText: '' };
    const meta = { g1: true, epNo: ep.no, chapter: ep.chapter, stage: stage, aiLevel: ep.ai, objective: ep.objective || null, setup: ep.setup || null, scriptedAi: ep.scriptedAi || null, dayEffect: null, loan: true, deckRef: 'loan', deckCards: loan.slice() };
    let state;
    try {
      state = E2.newGame({
        seed: rnd(1e9) + 1, mode: 'story', meta: meta,
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: '레미엘', deck: loan.slice(), deckName: ep.loanName, heroClass: C.heroClassId() },
        p1: { uid: 'g1boss' + ep.no, name: ep.bossName, heroImg: ep.bossImg, heroName: CHAPTER_TITLES[ep.chapter] || ep.title, deck: boss.slice(), deckName: '보스 덱', isAI: true, ai: ep.ai, bossHp: ep.bossHp || 25 }
      });
    } catch (e) { console.error('g1 newGame', e); toast('전투를 시작할 수 없습니다'); return false; }
    MD.Battle.start({
      state: state, myIdx: 0, mode: 'story', meta: meta,
      onFinish: function (win, s) { finishG1Battle(ep.no, win, s); },
      onForfeit: function () { }
    });
    return true;
  }

  function finishG1Battle(no, win, s) {
    try {
      const ep = g1ByNo(no); if (!ep) return;
      const C = Core();
      const rw = ep.reward || { gold: 200, gems: 10 };
      const failLn = (ep.script && ep.script.fail && ep.script.fail[0]) || null;
      const clearLn = (ep.script && ep.script.clear && ep.script.clear[0]) || null;
      if (win) {
        const first = !g1IsCleared(no);
        const rewards = [];
        if (first) {
          const list = g1Cleared(); if (list.indexOf(no) < 0) list.push(no); g1Save(list);
          if (rw.gold) { C.addGold(rw.gold); rewards.push({ txt: '💰 +' + fmt(rw.gold) + ' G' }); }
          if (rw.gems) { C.addGems(rw.gems); rewards.push({ txt: '💎 +' + rw.gems }); }
          if (rw.card && MD.CARD[rw.card]) {
            const r = C.addCard(rw.card);
            rewards.push({ txt: '🃏 ' + MD.CARD[rw.card].name + (r.isNew ? ' (NEW!)' : ' → ✨+' + r.starlight) });
          }
        } else {
          C.addGold(80); rewards.push({ txt: '💰 +80 G (반복 클리어)' });
        }
        try { C.addExp(20); rewards.push({ txt: '⭐ EXP +20' }); } catch (e) { }
        const next = g1ByNo(no + 1);
        const buttons = [];
        if (next) buttons.push({ label: '▶ 다음 화 — ' + g1Label(next), cls: 'lg', onClick: function () { questView = 'g1'; UI().show('story'); setTimeout(function () { Quest.openG1Episode(next.no); }, 140); } });
        buttons.push({ label: '스토리 목록', cls: next ? '' : 'lg', onClick: function () { questView = 'g1'; UI().show('story'); } });
        buttons.push({ label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; UI().show('story'); } });
        const objTxt = (ep.objective && s && (s.winReason === 'objective' || s.winReason === 'turnLimit' || s.winReason === 'hp')) ? ('🎯 ' + (s.winReason === 'objective' ? (ep.objective.winText || '특수 조건 달성!') : '전투 승리!') + ' · ') : '';
        Packs().showResult({
          win: true, title: 'VICTORY',
          sub: objTxt + '“' + ep.winQuote + '” — ' + ep.bossName + ' 격파!' + (first && next ? ' · 🔓 ' + next.chapter + '-' + next.ep + ' 「' + next.title + '」 해금!' : ''),
          rewards: rewards, buttons: buttons
        });
        if (clearLn) {
          const ch = G1_CHARS[clearLn.who] || G1_CHARS.narrator;
          setTimeout(function () { toast('💬 ' + ch.name + ': ' + clearLn.text, 3200); }, 650);
        }
        if (first && next) setTimeout(function () { toast('🔓 ' + next.chapter + '-' + next.ep + ' 「' + next.title + '」 해금!', 3000); }, 420);
      } else {
        const objFail = ep.objective && s && (s.winReason === 'objectiveFail' || s.winReason === 'turnLimit');
        Packs().showResult({
          win: false, title: 'DEFEAT',
          sub: (objFail ? '🎯 ' + (ep.objective.loseText || '특수 조건 실패…') + ' · ' : '') + '“' + ep.loseQuote + '” — ' + ep.bossName + '에게 패배했습니다',
          rewards: [{ txt: failLn ? ('💬 ' + ((G1_CHARS[failLn.who] || G1_CHARS.narrator).name) + ': ' + failLn.text) : '💬 다시 한 번 도전해 보자.' }],
          buttons: [
            { label: '다시 도전', cls: 'lg', onClick: function () { questView = 'g1'; Quest.startG1Battle(no); } },
            { label: '스토리 목록', cls: 'ghost', onClick: function () { questView = 'g1'; UI().show('story'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; UI().show('story'); } }
          ]
        });
      }
    } catch (e) {
      console.error('finishG1Battle error', e);
      try { Packs().showResult({ win: !!win, title: win ? 'VICTORY' : 'DEFEAT', sub: '결과 처리 중 오류', rewards: [], buttons: [{ label: '스토리 목록', cls: 'lg', onClick: function () { questView = 'g1'; UI().show('story'); } }] }); } catch (e2) { }
    }
  }
  function Packs() { return MD.Packs; }

  /* ============================================================
     3. 랜덤 드래프트 챌린지 (원작 4×3 = 12장 · 줄 고정 · 리롤 3회 · 100G 추가)
     ============================================================ */
  const DRAFT_DIFFS = {
    beginner: { id: 'beginner', name: '초급', stamina: 5, stages: 2, gems: 1, gold: 300, ai: 'beginner', cardTier: ['common', 'rare'], desc: '2연전' },
    intermediate: { id: 'intermediate', name: '중급', stamina: 10, stages: 3, gems: 2, gold: 500, ai: 'intermediate', cardTier: ['rare', 'epic'], desc: '3연전' },
    master: { id: 'master', name: '상급', stamina: 20, stages: 4, gems: 4, gold: 800, ai: 'master', cardTier: ['epic', 'legend'], desc: '4연전' }
  };

  function shuffleArr(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  const Draft = O.Draft = {
    DIFFS: DRAFT_DIFFS,
    S: { diff: 'beginner', board: [], locked: -1, rerolls: 3, exclude: null, allowed: null, stage: 0, charged: false, extra: 0, inited: false },
    _pool: function (attrs) {
      return MD.CARDS.filter(function (c) {
        if (!c || c.storyOnly || c.attendanceOnly || c.forgeOnly || c.eventOnly || c.arenaOnly) return false;
        if (attrs && attrs.length && attrs.indexOf(c.attr) < 0) return false;
        return true;
      }).map(function (c) { return c.id; });
    },
    draw: function (n, attrs, used) {
      used = used || new Set();
      const pool = this._pool(attrs).filter(function (id) { return !used.has(id); });
      shuffleArr(pool);
      return pool.slice(0, n);
    },
    attrSet: function (board) {
      const b = board || this.S.board; const set = [];
      b.forEach(function (id) { const c = MD.CARD[id]; if (c && set.indexOf(c.attr) < 0) set.push(c.attr); });
      return MD.ATTR_ORDER.filter(function (a) { return set.indexOf(a) >= 0; });
    },
    needsExclude: function () { return this.attrSet().length > 3; },
    rollFresh: function () {
      const S = this.S;
      S.locked = -1; S.rerolls = 3; S.exclude = null; S.allowed = null; S.stage = 0; S.charged = false; S.extra = 0; S.inited = true;
      /* 5속성 고르게: 3·3·2·2·2 분배 후 12장 섞기 */
      const attrs = shuffleArr(MD.ATTR_ORDER.slice());
      const counts = [3, 3, 2, 2, 2];
      const ids = []; const used = new Set();
      for (let i = 0; i < attrs.length; i++) {
        const got = this.draw(counts[i], [attrs[i]], used);
        got.forEach(function (id) { used.add(id); ids.push(id); });
      }
      /* 부족분(혹시 모를) 채우기 */
      while (ids.length < 12) { const more = this.draw(12 - ids.length, null, used); if (!more.length) break; more.forEach(function (id) { used.add(id); ids.push(id); }); }
      S.board = shuffleArr(ids.slice(0, 12));
      return S.board.slice();
    },
    /* 3속성 초과 → 제외할 속성 선택: 남은 속성 중 많은 순서로 3속성만 허용, 나머지 카드는 허용 속성에서 재추첨 */
    excludeAttr: function (attr) {
      const S = this.S;
      if (this.attrSet().indexOf(attr) < 0) return null;
      const counts = {}; S.board.forEach(function (id) { const a = MD.CARD[id].attr; counts[a] = (counts[a] || 0) + 1; });
      const rem = this.attrSet().filter(function (a) { return a !== attr; });
      const allowed = rem.slice().sort(function (x, y) {
        return (counts[y] - counts[x]) || (MD.ATTR_ORDER.indexOf(x) - MD.ATTR_ORDER.indexOf(y));
      }).slice(0, 3);
      S.exclude = attr; S.allowed = allowed;
      const keep = S.board.filter(function (id) { return allowed.indexOf(MD.CARD[id].attr) >= 0; });
      const used = new Set(keep);
      const fresh = this.draw(12 - keep.length, allowed, used);
      S.board = shuffleArr(keep.concat(fresh)).slice(0, 12);
      return { excluded: attr, allowed: allowed.slice(), attrs: this.attrSet() };
    },
    setDiff: function (id) {
      if (!DRAFT_DIFFS[id]) return false;
      this.S.diff = id;
      this.rollFresh();
      return true;
    },
    ensureInit: function () { if (!this.S.inited || this.S.board.length !== 12) this.rollFresh(); },
    /* 리롤: 고정한 줄(LOCK)은 유지, 나머지 줄 교체 · 무료 3회 → 0이면 100G로 3회 추가 */
    reroll: function () {
      const S = this.S; const C = Core();
      if (!S.board.length) this.rollFresh();
      if (this.needsExclude()) { toast('먼저 제외할 속성을 선택해 3속성 이하로 맞추세요'); return { ok: false, error: 'need_exclude' }; }
      let paid = 0;
      if (S.rerolls <= 0) {
        if (!C || !C.wallet || (Number(C.wallet.gold) || 0) < 100) { toast('골드가 부족합니다 — 추가 리롤은 100G'); return { ok: false, error: 'gold', need: 100 }; }
        C.addGold(-100); S.rerolls += 3; S.extra += 1; paid = 100;
      }
      S.rerolls -= 1;
      const allowed = (S.allowed && S.allowed.length) ? S.allowed : null;
      const next = S.board.slice();
      for (let r = 0; r < 3; r++) {
        if (S.locked === r) continue;
        const keepIds = new Set();
        for (let i = 0; i < 12; i++) { if (Math.floor(i / 4) !== r) keepIds.add(next[i]); }
        const fresh = this.draw(4, allowed, keepIds);
        const got = fresh.slice(0, 4);
        const stillNeed = new Set(keepIds); got.forEach(function (id) { stillNeed.add(id); });
        let guard = 0;
        while (got.length < 4 && guard++ < 5) { const extra = this.draw(4 - got.length, allowed, stillNeed); extra.forEach(function (id) { stillNeed.add(id); got.push(id); }); }
        for (let c = 0; c < 4; c++) next[r * 4 + c] = got[c] || next[r * 4 + c];
      }
      S.board = next;
      return { ok: true, paid: paid, rerolls: S.rerolls, attrs: this.attrSet(), locked: S.locked, board: S.board.slice() };
    },
    toggleLock: function (row) {
      const S = this.S; row = Number(row);
      if (!(row >= 0 && row <= 2)) return -1;
      S.locked = (S.locked === row) ? -1 : row;
      return S.locked;
    },
    state: function () {
      const S = this.S;
      return { diff: S.diff, board: S.board.slice(), locked: S.locked, rerolls: S.rerolls, exclude: S.exclude, allowed: S.allowed ? S.allowed.slice() : null, stage: S.stage, charged: S.charged, extra: S.extra, attrs: this.attrSet(), needExclude: this.needsExclude(), boardGold: Core() && Core().wallet ? Core().wallet.gold : 0 };
    },
    aiDeckFor: function (stage) {
      const def = DRAFT_DIFFS[this.S.diff];
      const pool = (MD.AI_DECKS && MD.AI_DECKS[def.ai]) ? MD.AI_DECKS[def.ai] : MD.AI_DECKS.beginner;
      return pool[stage % pool.length];
    },
    pickRewardCard: function (def) {
      const tiers = def.cardTier || ['rare'];
      const pool = MD.CARDS.filter(function (c) { return !c.storyOnly && !c.attendanceOnly && !c.forgeOnly && !c.eventOnly && !c.arenaOnly && tiers.indexOf(c.rarity) >= 0; });
      if (!pool.length) return null;
      return pool[rnd(pool.length)].id;
    },
    start: function () {
      const S = this.S; const def = DRAFT_DIFFS[S.diff]; const C = Core();
      this.ensureInit();
      if (this.needsExclude()) { toast('3속성 이하가 되도록 제외할 속성을 선택하세요'); return false; }
      const errs = (C && C.validateDeck) ? C.validateDeck(S.board) : [];
      if (errs.length) { toast(errs[0]); return false; }
      if (!S.charged) {
        const st = Stamina.spend(def.stamina);
        if (!st.ok) { toast('스태미나가 부족합니다 (필요 ⚡' + def.stamina + ' — 현재 ' + st.cur + ')'); openStaminaModal(); return false; }
        S.charged = true; S.stage = 0;
      }
      return this.battleAt(S.stage);
    },
    battleAt: function (stage) {
      const S = this.S; const def = DRAFT_DIFFS[S.diff]; const C = Core(), E2 = E();
      const aiDeck = this.aiDeckFor(stage);
      const dayEff = (O.metaDayEffect ? O.metaDayEffect('draft') : null);
      const meta = { draft: true, diff: S.diff, stage: stage, stages: def.stages, aiLevel: def.ai, dayEffect: dayEff, deckRef: 'draft', deckCards: S.board.slice() };
      let state;
      try {
        state = E2.newGame({
          seed: rnd(1e9) + 1, mode: 'draft', meta: meta,
          p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: S.board.slice(), deckName: '드래프트 덱', heroClass: C.heroClassId() },
          p1: { uid: 'draftai' + stage, name: aiDeck.name, heroImg: 'assets/bg/portraits/boss' + (1 + ((stage + (S.diff === 'master' ? 7 : S.diff === 'intermediate' ? 3 : 0)) % 6)) + '.webp', heroName: '드래프트 상대', deck: aiDeck.cards.slice(), deckName: aiDeck.name, isAI: true, ai: def.ai }
        });
      } catch (e) { console.error('draft newGame', e); toast('전투를 시작할 수 없습니다'); return false; }
      MD.Battle.start({
        state: state, myIdx: 0, mode: 'draft', meta: meta,
        onFinish: function (win, s) { Draft.finish(win, s); },
        onForfeit: function () { }
      });
      return true;
    },
    finish: function (win, s) {
      try {
        const S = this.S; const def = DRAFT_DIFFS[S.diff]; const C = Core();
        if (win) {
          const last = (S.stage + 1) >= def.stages;
          if (!last) {
            const nextStage = S.stage + 1;
            Packs().showResult({
              win: true, title: 'VICTORY',
              sub: '🎲 랜덤 드래프트 챌린지 · ' + def.name + ' ' + (nextStage) + '/' + def.stages + ' 스테이지 돌파!',
              rewards: [{ txt: '연전 중 — 다음 상대가 기다리고 있습니다.' }],
              buttons: [
                { label: '▶ 다음 스테이지 (' + (nextStage + 1) + '/' + def.stages + ')', cls: 'lg', onClick: function () { S.stage = nextStage; Draft.battleAt(S.stage); } },
                { label: '그만두기', cls: 'ghost', onClick: function () { S.stage = 0; S.charged = false; questView = 'draft'; UI().show('story'); } }
              ]
            });
            return;
          }
          const rewards = [];
          if (def.gems) { C.addGems(def.gems); rewards.push({ txt: '💎 +' + def.gems }); }
          if (def.gold) { C.addGold(def.gold); rewards.push({ txt: '💰 +' + fmt(def.gold) + ' G' }); }
          const cid = this.pickRewardCard(def);
          if (cid && MD.CARD[cid]) { const r = C.addCard(cid); rewards.push({ txt: '🃏 ' + MD.CARD[cid].name + (r.isNew ? ' (NEW!)' : ' → ✨+' + r.starlight) }); }
          try { C.addExp(30); rewards.push({ txt: '⭐ EXP +30' }); } catch (e) { }
          S.lastReward = { card: cid, gems: def.gems, gold: def.gold };
          S.charged = false; S.stage = 0;
          Packs().showResult({
            win: true, title: 'VICTORY',
            sub: '🎲 랜덤 드래프트 챌린지 · ' + def.name + ' 완주! ' + def.stages + '연전 돌파!',
            rewards: rewards,
            buttons: [
              { label: '🎲 다시 도전', cls: 'lg', onClick: function () { questView = 'draft'; Draft.rollFresh(); UI().show('story'); } },
              { label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; UI().show('story'); } }
            ]
          });
        } else {
          Packs().showResult({
            win: false, title: 'DEFEAT',
            sub: '🎲 랜덤 드래프트 챌린지 · ' + def.name + ' ' + (S.stage + 1) + '/' + def.stages + ' 스테이지에서 패배',
            rewards: [{ txt: '재도전은 스태미나 추가 소모 없이 가능합니다.' }],
            buttons: [
              { label: '다시 도전', cls: 'lg', onClick: function () { Draft.battleAt(S.stage); } },
              { label: '드래프트로 돌아가기', cls: 'ghost', onClick: function () { S.charged = false; S.stage = 0; questView = 'draft'; UI().show('story'); } }
            ]
          });
        }
      } catch (e) {
        console.error('finishDraft error', e);
        try { Packs().showResult({ win: !!win, title: win ? 'VICTORY' : 'DEFEAT', sub: '드래프트 결과 처리 오류', rewards: [], buttons: [{ label: '퀘스트 허브', cls: 'lg', onClick: function () { questView = 'hub'; UI().show('story'); } }] }); } catch (e2) { }
      }
    }
  };

  /* ============================================================
     4. 오늘의 미션 (요일 효과 자동 적용 · KST 날짜 시드 테마 NPC 연전)
     ============================================================ */
  const DAILY_KEY = 'md_st_daily_mission';
  const DAILY_THEMES = [
    { attr: 'G', icon: '🪙', npc: '황금 상인 티티', title: '황금의 거래' },
    { attr: 'M', icon: '🔮', npc: '마법사 미리', title: '마법의 시험' },
    { attr: 'L', icon: '☀️', npc: '성기사 루에리', title: '빛의 맹세' },
    { attr: 'D', icon: '🌑', npc: '암살자 세이라', title: '심연의 속삭임' },
    { attr: 'N', icon: '🌿', npc: '드루이드 타르라크', title: '숲의 포효' }
  ];
  const DAILY_DIFFS = {
    beginner: { id: 'beginner', name: '초급', stages: 2, stamina: 5, gold: 500, gems: 0, ai: 'beginner', card: false, desc: '2연전' },
    intermediate: { id: 'intermediate', name: '중급', stages: 3, stamina: 10, gold: 500, gems: 2, ai: 'intermediate', card: false, desc: '3연전' },
    master: { id: 'master', name: '상급', stages: 4, stamina: 20, gold: 700, gems: 4, ai: 'master', card: true, desc: '4연전' }
  };

  function kstDate(now) {
    const ms = (now == null) ? Date.now() : now;
    return new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);
  }
  function dateSeed(d) {
    let h = 2166136261;
    const s = String(d);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function seededShuffle(arr, seed) {
    const a = arr.slice(); let x = seed >>> 0 || 1;
    for (let i = a.length - 1; i > 0; i--) {
      x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0;
      const j = x % (i + 1); const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  const Daily = O.Daily = {
    KEY: DAILY_KEY, THEMES: DAILY_THEMES, DIFFS: DAILY_DIFFS,
    S: { diff: 'beginner', stage: 0, charged: false },
    kstDate: kstDate, dateSeed: dateSeed,
    themeFor: function (date) {
      const d = date || kstDate();
      const i = dateSeed(d) % DAILY_THEMES.length;
      return DAILY_THEMES[i];
    },
    loadRecord: function (date) {
      const d = date || kstDate();
      let rec = null;
      try { rec = Store().get(DAILY_KEY, null); } catch (e) { rec = null; }
      if (!rec || typeof rec !== 'object' || rec.date !== d || !rec.cleared || typeof rec.cleared !== 'object') rec = { date: d, cleared: {} };
      return rec;
    },
    saveRecord: function (rec) { try { Store().set(DAILY_KEY, rec); } catch (e) { } },
    isCleared: function (diff, date) { const rec = this.loadRecord(date); return rec.cleared[diff] === true; },
    markCleared: function (diff, date) { const rec = this.loadRecord(date); rec.cleared[diff] = true; this.saveRecord(rec); return rec; },
    clearedCount: function (date) { const rec = this.loadRecord(date); return ['beginner', 'intermediate', 'master'].filter(function (k) { return rec.cleared[k] === true; }).length; },
    dayEffect: function () {
      const idx = (MD.dayEffectToday ? MD.dayEffectToday() : new Date().getDay());
      const info = MD.dayEffectFor ? MD.dayEffectFor(idx) : (MD.DAY_EFFECTS || [])[idx];
      return { index: idx, info: info };
    },
    themeDeck: function (diff, date) {
      const theme = this.themeFor(date); const def = DAILY_DIFFS[diff] || DAILY_DIFFS.beginner;
      const pool = MD.CARDS.filter(function (c) { return c && !c.storyOnly && !c.attendanceOnly && !c.forgeOnly && !c.eventOnly && !c.arenaOnly && c.attr === theme.attr; });
      const sorted = pool.slice().sort(function (a, b) { return ((a.lv && a.lv[0] && a.lv[0].cost) || 0) - ((b.lv && b.lv[0] && b.lv[0].cost) || 0) || String(a.id).localeCompare(String(b.id)); });
      /* 난이도별 코스트 대역: 초급=저코스트, 중급=중간, 상급=전체 */
      let band;
      if (diff === 'beginner') band = sorted.slice(0, 26);
      else if (diff === 'intermediate') band = sorted.slice(6, 48);
      else band = sorted.slice();
      const seed = dateSeed((date || kstDate()) + '|' + diff + '|' + theme.attr);
      const sh = seededShuffle(band, seed);
      const picked = sh.slice(0, 12);
      /* 12장 미만이면 같은 속성 전체 풀에서 보충 */
      if (picked.length < 12) {
        const rest = seededShuffle(sorted.filter(function (c) { return picked.indexOf(c) < 0; }), seed ^ 0x9e3779b9);
        while (picked.length < 12 && rest.length) picked.push(rest.shift());
      }
      return picked.map(function (c) { return c.id; });
    },
    start: function (diff) {
      const id = DAILY_DIFFS[diff] ? diff : 'beginner';
      const def = DAILY_DIFFS[id]; const S = this.S; const C = Core();
      S.diff = id;
      const deck = C.activeDeck();
      const errs = (C && C.validateDeck) ? C.validateDeck(deck.cards) : [];
      if (errs.length) { toast('대전 덱 오류 — ' + errs[0]); return false; }
      const st = Stamina.spend(def.stamina);
      if (!st.ok) { toast('스태미나가 부족합니다 (필요 ⚡' + def.stamina + ' — 현재 ' + st.cur + ')'); openStaminaModal(); return false; }
      S.charged = true; S.stage = 0;
      return this.battleAt(S.stage);
    },
    battleAt: function (stage) {
      const S = this.S; const def = DAILY_DIFFS[S.diff]; const C = Core(), E2 = E();
      const theme = this.themeFor(); const date = kstDate();
      const deck = C.activeDeck();
      const bossDeck = this.themeDeck(S.diff, date);
      const de = this.dayEffect();
      const meta = { daily: true, diff: S.diff, stage: stage, stages: def.stages, aiLevel: def.ai, dayEffect: de.index, theme: theme.attr, themeName: theme.title, deckRef: deck.key, deckCards: deck.cards.slice() };
      let state;
      try {
        state = E2.newGame({
          seed: rnd(1e9) + 1, mode: 'daily', meta: meta,
          p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: deck.cards.slice(), deckName: deck.name, heroClass: C.heroClassId() },
          p1: { uid: 'daily_' + date + '_' + S.diff + '_' + stage, name: theme.npc + ' · ' + theme.title, heroImg: 'assets/bg/portraits/boss' + (1 + ((dateSeed(date) + stage) % 30)) + '.webp', heroName: '오늘의 미션', deck: bossDeck, deckName: theme.title + ' 덱', isAI: true, ai: def.ai }
        });
      } catch (e) { console.error('daily newGame', e); toast('전투를 시작할 수 없습니다'); return false; }
      MD.Battle.start({
        state: state, myIdx: 0, mode: 'daily', meta: meta,
        onFinish: function (win, s) { Daily.finish(win, s); },
        onForfeit: function () { }
      });
      return true;
    },
    finish: function (win, s) {
      try {
        const S = this.S; const def = DAILY_DIFFS[S.diff]; const C = Core(); const theme = this.themeFor();
        const de = this.dayEffect();
        if (win) {
          const last = (S.stage + 1) >= def.stages;
          if (!last) {
            const nextStage = S.stage + 1;
            Packs().showResult({
              win: true, title: 'VICTORY',
              sub: '📅 오늘의 미션 · ' + def.name + ' ' + nextStage + '/' + def.stages + ' 스테이지 돌파! (' + de.info.icon + ' ' + de.info.short + ' 적용)',
              rewards: [{ txt: '연전 중 — 다음 상대: ' + theme.npc }],
              buttons: [
                { label: '▶ 다음 스테이지 (' + (nextStage + 1) + '/' + def.stages + ')', cls: 'lg', onClick: function () { S.stage = nextStage; Daily.battleAt(S.stage); } },
                { label: '그만두기', cls: 'ghost', onClick: function () { S.charged = false; S.stage = 0; questView = 'daily'; UI().show('story'); } }
              ]
            });
            return;
          }
          const rewards = []; const already = this.isCleared(S.diff);
          if (!already) {
            if (def.gold) { C.addGold(def.gold); rewards.push({ txt: '💰 +' + fmt(def.gold) + ' G' }); }
            if (def.gems) { C.addGems(def.gems); rewards.push({ txt: '💎 +' + def.gems }); }
            if (def.card) {
              const tiers = ['epic', 'legend'];
              const pool = MD.CARDS.filter(function (c) { return !c.storyOnly && !c.attendanceOnly && !c.forgeOnly && !c.eventOnly && !c.arenaOnly && tiers.indexOf(c.rarity) >= 0; });
              if (pool.length) { const c = pool[rnd(pool.length)]; const r = C.addCard(c.id); rewards.push({ txt: '🃏 ' + c.name + (r.isNew ? ' (NEW!)' : ' → ✨+' + r.starlight) }); }
            }
            try { C.addExp(30); rewards.push({ txt: '⭐ EXP +30' }); } catch (e) { }
            this.markCleared(S.diff);
          } else {
            C.addGold(100); rewards.push({ txt: '💰 +100 G (오늘 재클리어)' });
          }
          S.charged = false; S.stage = 0;
          Packs().showResult({
            win: true, title: 'VICTORY',
            sub: '📅 오늘의 미션 · ' + def.name + ' 완주! ' + def.stages + '연전 돌파 (' + de.info.icon + ' ' + de.info.short + ' 적용)',
            rewards: rewards,
            buttons: [
              { label: '오늘의 미션으로', cls: 'lg', onClick: function () { questView = 'daily'; UI().show('story'); } },
              { label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; UI().show('story'); } }
            ]
          });
        } else {
          Packs().showResult({
            win: false, title: 'DEFEAT',
            sub: '📅 오늘의 미션 · ' + def.name + ' ' + (S.stage + 1) + '/' + def.stages + ' 스테이지에서 패배',
            rewards: [{ txt: '다시 도전해 보세요. (현재 스테이지 재도전)' }],
            buttons: [
              { label: '다시 도전', cls: 'lg', onClick: function () { Daily.battleAt(S.stage); } },
              { label: '오늘의 미션으로', cls: 'ghost', onClick: function () { S.charged = false; S.stage = 0; questView = 'daily'; UI().show('story'); } }
            ]
          });
        }
      } catch (e) {
        console.error('finishDaily error', e);
        try { Packs().showResult({ win: !!win, title: win ? 'VICTORY' : 'DEFEAT', sub: '오늘의 미션 결과 처리 오류', rewards: [], buttons: [{ label: '퀘스트 허브', cls: 'lg', onClick: function () { questView = 'hub'; UI().show('story'); } }] }); } catch (e2) { }
      }
    }
  };

  /* ============================================================
     5. 퀘스트 허브 · 뷰 렌더
     ============================================================ */
  let questView = 'hub';

  function bossArtURL(ep) {
    const cid = 'd_demon_parka';
    if (MD.CARD[cid]) return MD.Art.cardUrl(cid);
    return MD.Art.url(ep.bossImg || 'assets/bg/bg_lobby.webp');
  }

  function hubStaminaHTML() {
    const st = Stamina.info();
    return '<button type="button" class="orig-q-stamina" data-qstamina="1" data-stamina="' + (st.unlimited ? 'inf' : (st.cur + '/' + st.max)) + '" data-gm="' + (st.unlimited ? '1' : '0') + '" data-next-ms="' + (st.nextInMs || 0) + '" aria-label="스태미나 — 탭하면 보석 충전">' + staminaChipInner(st) + '</button>';
  }

  function renderHub(el) {
    const clearedG1 = g1Cleared().length;
    const nextEp = g1Next();
    const C = Core();
    const classicCleared = (C && C.visibleStoryCleared) ? C.visibleStoryCleared() : ((C && C.story) ? C.story.cleared.length : 0);
    const classicTotal = (C && C.visibleStoryTotal) ? C.visibleStoryTotal() : (MD.STORY ? MD.STORY.length : 36);
    const today = Daily.dayEffect();
    const deInfo = today.info || { icon: '📅', dow: '', short: '', desc: '' };
    const dailyCleared = Daily.clearedCount();
    const g1Hero = bossArtURL(G1_STORY[18]);
    const g1HeroPath = (MD.CARD['d_demon_parka'] && MD.CARD['d_demon_parka'].art) ? MD.CARD['d_demon_parka'].art : 'assets/cards/d_demon_parka.webp';
    el.innerHTML =
      '<div class="orig-quest" id="orig-quest-hub" data-view="hub">' +
        '<header class="orig-q-head">' +
          '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">QUEST · 퀘스트</div><h1 class="orig-q-title">원작 퀘스트</h1></div>' +
          hubStaminaHTML() +
        '</header>' +

        '<button type="button" class="orig-q-card orig-q-g1" id="orig-hub-g1" data-go="g1">' +
          '<img class="orig-q-g1-art" src="' + g1Hero + '" data-art-path="' + esc(g1HeroPath) + '" alt="">' +
          '<span class="orig-q-g1-shade"></span>' +
          '<span class="orig-q-g1-body">' +
            '<span class="orig-q-tag">📖 스토리 모드</span>' +
            '<span class="orig-q-g1-g">G1</span>' +
            '<span class="orig-q-g1-title">파르카의 제왕</span>' +
            '<span class="orig-q-g1-sub">20화 · 5챕터 · ' + clearedG1 + '/20 클리어' + (nextEp ? (' · 다음: ' + nextEp.chapter + '-' + nextEp.ep + ' ' + esc(nextEp.title)) : ' · 🏆 전 화 클리어!') + '</span>' +
          '</span>' +
          '<span class="orig-q-go">입장 ▶</span>' +
        '</button>' +

        '<div class="orig-q-two">' +
          '<button type="button" class="orig-q-card orig-q-draft" id="orig-hub-draft" data-go="draft">' +
            '<span class="orig-q-ico">🎲</span>' +
            '<span class="orig-q-card-title">랜덤 드래프트 챌린지</span>' +
            '<span class="orig-q-card-sub">4×3 = 12장 드래프트 · 줄 고정 리롤 3회 · 초급/중급/상급</span>' +
            '<span class="orig-q-card-meta">⚡ 5/10/20 · 💎 1/2/4 · 🃏 카드 보상</span>' +
          '</button>' +
          '<button type="button" class="orig-q-card orig-q-daily" id="orig-hub-daily" data-go="daily">' +
            '<span class="orig-q-ico">📅</span>' +
            '<span class="orig-q-card-title">오늘의 미션</span>' +
            '<span class="orig-q-card-sub">' + esc(deInfo.icon || '') + ' ' + esc(deInfo.dow || '') + '요일 · ' + esc(deInfo.short || '') + ' 자동 적용</span>' +
            '<span class="orig-q-card-meta">테마 NPC 연전 · 오늘 클리어 ' + dailyCleared + '/3</span>' +
          '</button>' +
        '</div>' +

        '<details class="orig-q-more" id="orig-hub-more">' +
          '<summary><span class="oqm-tag">보조</span><span class="oqm-txt">클래식 스토리 · 기존 36장 · 히든 시즌 5~6 보존</span><span class="oqm-sub">' + classicCleared + '/' + classicTotal + '</span></summary>' +
          '<button type="button" class="orig-q-classic" id="orig-hub-classic" data-go="classic">' +
            '<span class="orig-q-classic-ico">📚</span>' +
            '<span class="orig-q-classic-txt"><b>클래식 스토리 (기존 36장)</b><span>에린 연대기 · ' + classicCleared + '/' + classicTotal + ' 클리어 · 히든 시즌 5~6 보존</span></span>' +
            '<span class="orig-q-classic-go">▶</span>' +
          '</button>' +
        '</details>' +
        '<div class="orig-q-foot">원작 「마비노기 듀얼」(2015) G1 파르카의 제왕 · 스토리는 조력자 대여 덱으로, 오늘의 미션은 내 덱으로!</div>' +
      '</div>';
    el.onclick = function (e) {
      const b = e.target.closest ? e.target.closest('[data-go],[data-qstamina],#orig-hub-stamina') : null;
      if (!b) return;
      clickSfx();
      if (b.dataset.qstamina || b.id === 'orig-hub-stamina') { openStaminaModal(); return; }
      const go = b.dataset.go;
      if (go === 'g1') { questView = 'g1'; renderStoryTab(); }
      else if (go === 'draft') { questView = 'draft'; Draft.ensureInit(); renderStoryTab(); }
      else if (go === 'daily') { questView = 'daily'; renderStoryTab(); }
      else if (go === 'classic') { questView = 'classic'; renderStoryTab(); }
    };
  }

  function g1EpCardHTML(ep, opts) {
    opts = opts || {};
    const cleared = g1IsCleared(ep.no);
    const unlocked = g1Unlocked(ep.no);
    const isNext = opts.isNext;
    const cls = 'orig-g1-ep' + (cleared ? ' cleared' : '') + (unlocked ? '' : ' locked') + (isNext ? ' next-target' : '');
    const stTxt = !unlocked ? '🔒' : (cleared ? '✔ 클리어' : (isNext ? '▶ 지금 진행' : '도전'));
    const rw = ep.reward || {};
    return '<div class="' + cls + '" data-g1-no="' + ep.no + '" data-state="' + (!unlocked ? 'locked' : (cleared ? 'cleared' : (isNext ? 'next' : 'open'))) + '" role="button" tabindex="0">' +
      '<div class="orig-g1-ep-thumb"><img src="' + MD.Art.url(ep.bossImg) + '" data-art-path="' + esc(ep.bossImg) + '" alt=""></div>' +
      '<div class="orig-g1-ep-body">' +
        '<div class="orig-g1-ep-no">' + ep.chapter + '-' + ep.ep + (isNext ? ' <span class="orig-g1-badge next">▶ 지금 진행할 화</span>' : '') + (cleared ? ' <span class="orig-g1-badge ok">✔ 클리어</span>' : '') + (!unlocked ? ' <span class="orig-g1-badge no">🔒 이전 화 클리어 필요</span>' : '') + '</div>' +
        '<div class="orig-g1-ep-title">' + esc(ep.title) + '</div>' +
        '<div class="orig-g1-ep-desc">' + esc(ep.bossName) + ' · 🎴 ' + esc(ep.loanName || '대여 덱') + '</div>' +
        '<div class="orig-g1-ep-chips">' + objectiveChip(ep.objective) + '<span class="orig-g1-rw">💰 ' + fmt(rw.gold || 0) + ' · 💎 ' + (rw.gems || 0) + (rw.card && MD.CARD[rw.card] ? (' · 🃏 ' + esc(MD.CARD[rw.card].name)) : '') + '</span></div>' +
      '</div>' +
      '<span class="orig-g1-ep-go">' + stTxt + '</span>' +
    '</div>';
  }

  function renderG1List(el) {
    const cleared = g1Cleared().length;
    const nextEp = g1Next();
    const chapters = [1, 2, 3, 4, 5];
    let html = '<div class="orig-quest" id="orig-g1-list" data-view="g1" data-cleared="' + cleared + '">' +
      '<header class="orig-q-head orig-q-subhead">' +
        '<button type="button" class="orig-q-back" data-qback="hub" aria-label="퀘스트 허브로">◀</button>' +
        '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">STORY MODE · 원작 스토리</div><h1 class="orig-q-title">G1 파르카의 제왕</h1></div>' +
        hubStaminaHTML() +
      '</header>' +
      '<div class="orig-q-prog"><span>진행도 <b>' + cleared + '/20</b> 화</span><span class="orig-q-prog-bar"><i style="width:' + Math.round(cleared / 20 * 100) + '%"></i></span></div>';
    if (nextEp) {
      html += '<div class="orig-g1-next" id="orig-g1-next" data-g1-next="' + nextEp.no + '" role="button" tabindex="0">' +
        '<div class="orig-g1-next-txt"><span class="orig-g1-next-lb">▶ 다음 진행 화 · ' + nextEp.chapter + '-' + nextEp.ep + '</span><b>' + esc(nextEp.title) + '</b><span>' + esc(nextEp.bossName) + ' · 🎴 ' + esc(nextEp.loanName) + ' · ⚡' + (nextEp.stamina || 5) + '</span></div>' +
        '<span class="orig-g1-next-go">대화 시작 ▶</span>' +
      '</div>';
    } else {
      html += '<div class="orig-g1-next done" id="orig-g1-next"><div class="orig-g1-next-txt"><span class="orig-g1-next-lb">🏆 G1 완주</span><b>파르카의 제왕 — 20화 클리어!</b><span>클래식 스토리와 오늘의 미션도 도전해 보세요.</span></div></div>';
    }
    chapters.forEach(function (ch) {
      const eps = G1_STORY.filter(function (e) { return e.chapter === ch; });
      const cc = eps.filter(function (e) { return g1IsCleared(e.no); }).length;
      html += '<section class="orig-g1-chapter" data-chapter="' + ch + '">' +
        '<div class="orig-g1-ch-head"><b>' + esc(CHAPTER_TITLES[ch]) + '</b><span>' + cc + '/' + eps.length + '</span></div>' +
        '<div class="orig-g1-ep-list">' + eps.map(function (e) { return g1EpCardHTML(e, { isNext: nextEp && nextEp.no === e.no }); }).join('') + '</div>' +
      '</section>';
    });
    html += '</div>';
    el.innerHTML = html;
    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-qback],[data-qstamina],[data-g1-no],#orig-g1-next') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.qstamina) { openStaminaModal(); return; }
      if (t.dataset.qback === 'hub') { questView = 'hub'; renderStoryTab(); return; }
      let no = null;
      if (t.getAttribute('data-g1-no')) no = Number(t.getAttribute('data-g1-no'));
      else if (t.id === 'orig-g1-next' && t.dataset.g1Next) no = Number(t.dataset.g1Next);
      if (no) openG1Episode(no);
    };
  }

  function draftCardHTML(id, cls) {
    const c = MD.CARD[id]; if (!c) return '<div class="orig-draft-card ' + (cls || '') + '"></div>';
    const path = c.art || ('assets/cards/' + id + '.webp');
    const L = (c.lv && c.lv[0]) || {};
    return '<div class="orig-draft-card ' + (cls || '') + '" data-card-id="' + esc(id) + '" data-attr="' + esc(c.attr) + '">' +
      '<img src="' + MD.Art.cardUrl(id) + '" data-art-path="' + esc(path) + '" alt="' + esc(c.name) + '">' +
      '<span class="orig-draft-cost">' + (L.cost != null ? L.cost : '') + '</span>' +
      '<span class="orig-draft-attr r' + esc(c.attr) + '" title="' + esc((MD.ATTRS[c.attr] || {}).name || c.attr) + '">' + esc(c.attr) + '</span>' +
      '<b class="orig-draft-name">' + esc(c.name) + '</b>' +
    '</div>';
  }

  function renderDraftView(el) {
    Draft.ensureInit();
    const S = Draft.state(); const def = DRAFT_DIFFS[S.diff];
    const attrs = S.attrs; const needEx = S.needExclude;
    const attrChips = attrs.map(function (a) { const inf = MD.ATTRS[a] || { name: a }; return '<span class="orig-draft-attr-chip r' + a + '">' + esc(a) + ' ' + esc(inf.name) + '</span>'; }).join('');
    const diffTabs = ['beginner', 'intermediate', 'master'].map(function (id) {
      const d = DRAFT_DIFFS[id]; const on = S.diff === id;
      return '<button type="button" class="orig-draft-diff' + (on ? ' active' : '') + '" data-diff="' + id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + d.name + '<small>⚡' + d.stamina + ' · ' + d.desc + '</small></button>';
    }).join('');
    let rowsHTML = '';
    for (let r = 0; r < 3; r++) {
      const locked = S.locked === r;
      rowsHTML += '<div class="orig-draft-row' + (locked ? ' locked' : '') + '" data-row="' + r + '">' +
        '<button type="button" class="orig-draft-lock' + (locked ? ' on' : '') + '" data-lock-row="' + r + '" aria-pressed="' + (locked ? 'true' : 'false') + '" aria-label="' + (r + 1) + '번째 줄 고정">' + (locked ? '🔒<span>고정</span>' : '🔓<span>고정</span>') + '</button>' +
        '<div class="orig-draft-row-cards">' + [0, 1, 2, 3].map(function (c) { return draftCardHTML(S.board[r * 4 + c], locked ? 'locked' : ''); }).join('') + '</div>' +
      '</div>';
    }
    let exclHTML = '';
    if (needEx) {
      exclHTML = '<div class="orig-draft-exclude" id="orig-draft-exclude">' +
        '<div class="orig-draft-excl-title">⚠ ' + attrs.length + '속성 — 3속성 이하로 맞추려면 <b>제외할 속성</b>을 고르세요</div>' +
        '<div class="orig-draft-excl-btns">' + attrs.map(function (a) {
          const inf = MD.ATTRS[a] || { name: a };
          return '<button type="button" class="orig-draft-excl r' + a + '" data-exclude-attr="' + a + '">' + esc(a) + ' ' + esc(inf.name) + ' 제외</button>';
        }).join('') + '</div>' +
      '</div>';
    } else {
      exclHTML = '<div class="orig-draft-exclude done" id="orig-draft-exclude" data-exclude="' + esc(S.exclude || '') + '">✔ ' + attrs.length + '속성 구성 완료' + (S.exclude ? (' · <b>' + esc(S.exclude) + '</b> 속성 제외됨') : '') + ' — 덱 규칙 통과</div>';
    }
    const freeLeft = S.rerolls;
    const rlTxt = freeLeft > 0 ? ('🔄 무료 리롤 (' + freeLeft + '회 남음)') : '🔄 리롤 (100G · 3회 충전)';
    const startDisabled = needEx ? ' disabled' : '';
    el.innerHTML =
      '<div class="orig-quest" id="orig-draft" data-view="draft" data-diff="' + S.diff + '" data-attrs="' + esc(attrs.join(',')) + '" data-exclude="' + esc(S.exclude || '') + '" data-locked="' + S.locked + '" data-rerolls="' + S.rerolls + '" data-stage="' + S.stage + '">' +
        '<header class="orig-q-head orig-q-subhead">' +
          '<button type="button" class="orig-q-back" data-qback="hub" aria-label="퀘스트 허브로">◀</button>' +
          '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">RANDOM DRAFT CHALLENGE</div><h1 class="orig-q-title">🎲 랜덤 드래프트 챌린지</h1></div>' +
          hubStaminaHTML() +
        '</header>' +
        '<div class="orig-draft-diffs" id="orig-draft-diffs">' + diffTabs + '</div>' +
        '<div class="orig-draft-info" id="orig-draft-info">⚡ 스태미나 ' + def.stamina + ' · ' + def.stages + '연전 · 승리 보상 💎' + def.gems + ' · 💰 ' + fmt(def.gold) + 'G · 🃏 카드 1장</div>' +
        '<div class="orig-draft-attrs" id="orig-draft-attrs"><span class="orig-draft-attrs-lb">속성</span>' + attrChips + '<span class="orig-draft-attrs-cnt' + (needEx ? ' bad' : ' ok') + '">' + attrs.length + '/3</span></div>' +
        '<div class="orig-draft-board" id="orig-draft-board">' + rowsHTML + '</div>' +
        exclHTML +
        '<div class="orig-draft-ctrls">' +
          '<button type="button" class="btn blue" id="orig-draft-reroll">' + rlTxt + '</button>' +
          '<button type="button" class="btn" id="orig-draft-start"' + startDisabled + '>⚔ 전투 시작 (⚡' + def.stamina + ')</button>' +
        '</div>' +
        '<div class="orig-draft-note">원하는 줄을 <b>🔒 고정</b>하고 나머지 줄을 리롤하세요. 무료 3회 후에는 100G로 3회씩 추가 리롤 · 3속성을 넘으면 제외할 속성을 고릅니다.</div>' +
      '</div>';

    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-qback],[data-qstamina],[data-diff],[data-lock-row],[data-exclude-attr],#orig-draft-reroll,#orig-draft-start') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.qstamina) { openStaminaModal(); return; }
      if (t.dataset.qback === 'hub') { questView = 'hub'; renderStoryTab(); return; }
      if (t.dataset.diff) { Draft.setDiff(t.dataset.diff); renderStoryTab(); return; }
      if (t.getAttribute('data-lock-row') != null) { Draft.toggleLock(t.getAttribute('data-lock-row')); renderStoryTab(); return; }
      if (t.getAttribute('data-exclude-attr')) { const r = Draft.excludeAttr(t.getAttribute('data-exclude-attr')); if (r) toast(r.excluded + ' 속성을 제외했습니다 (' + r.allowed.join('·') + ' 유지)'); renderStoryTab(); return; }
      if (t.id === 'orig-draft-reroll') { const r = Draft.reroll(); if (r.ok) toast(r.paid ? '100G로 리롤 3회를 충전했습니다' : ('리롤 완료 · 남은 무료 ' + r.rerolls + '회')); renderStoryTab(); return; }
      if (t.id === 'orig-draft-start') { Draft.start(); return; }
    };
  }

  function renderDailyView(el) {
    const S = Daily.S; const today = kstDate();
    const theme = Daily.themeFor(today);
    const de = Daily.dayEffect(); const info = de.info || { icon: '📅', dow: '', short: '', desc: '' };
    const rec = Daily.loadRecord(today);
    const diffCards = ['beginner', 'intermediate', 'master'].map(function (id) {
      const d = DAILY_DIFFS[id]; const done = rec.cleared[id] === true;
      return '<div class="orig-daily-diff' + (done ? ' cleared' : '') + '" data-diff="' + id + '" data-cleared="' + (done ? '1' : '0') + '">' +
        '<div class="orig-daily-diff-head"><b>' + d.name + '</b><span>' + d.desc + ' · ⚡' + d.stamina + '</span></div>' +
        '<div class="orig-daily-diff-rw">💰 ' + fmt(d.gold) + 'G' + (d.gems ? (' · 💎 ' + d.gems) : '') + (d.card ? ' · 🃏 카드 1장' : '') + (done ? ' · ✔ 오늘 완료' : '') + '</div>' +
        '<button type="button" class="btn ' + (done ? 'ghost' : '') + ' sm orig-daily-go" data-daily-go="' + id + '">' + (done ? '↻ 다시 도전' : '도전 ▶') + '</button>' +
      '</div>';
    }).join('');
    el.innerHTML =
      '<div class="orig-quest" id="orig-daily" data-view="daily" data-date="' + esc(today) + '" data-theme-attr="' + esc(theme.attr) + '" data-day="' + de.index + '">' +
        '<header class="orig-q-head orig-q-subhead">' +
          '<button type="button" class="orig-q-back" data-qback="hub" aria-label="퀘스트 허브로">◀</button>' +
          '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">DAILY MISSION · ' + esc(today) + '</div><h1 class="orig-q-title">📅 오늘의 미션</h1></div>' +
          hubStaminaHTML() +
        '</header>' +
        '<div class="orig-daily-dayeffect" id="orig-daily-dayeffect" data-day="' + de.index + '" data-on="1">' +
          '<span class="orig-daily-de-ico">' + esc(info.icon || '📅') + '</span>' +
          '<span class="orig-daily-de-txt"><b>오늘의 요일 효과 — ' + esc(info.dow || '') + '요일 · ' + esc(info.short || '') + '</b><span>' + esc(info.desc || '') + '</span></span>' +
          '<span class="orig-daily-de-tag">자동 적용</span>' +
        '</div>' +
        '<div class="orig-daily-theme" id="orig-daily-theme" data-theme-attr="' + esc(theme.attr) + '">' +
          '<span class="orig-daily-theme-ico">' + esc(theme.icon) + '</span>' +
          '<span class="orig-daily-theme-txt"><span class="orig-daily-theme-lb">오늘의 테마 NPC</span><b>' + esc(theme.npc) + ' · 「' + esc(theme.title) + '」</b><span>' + esc((MD.ATTRS[theme.attr] || {}).name || theme.attr) + ' 속성 테마 덱 · 날짜 시드(' + esc(today) + ')로 매일 변경</span></span>' +
        '</div>' +
        '<div class="orig-daily-diffs">' + diffCards + '</div>' +
        '<div class="orig-q-foot">내 덱으로 도전 · 오늘의 요일 효과가 자동 적용됩니다. 클리어 보상은 난이도별 1일 1회.</div>' +
      '</div>';
    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-qback],[data-qstamina],[data-daily-go]') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.qstamina) { openStaminaModal(); return; }
      if (t.dataset.qback === 'hub') { questView = 'hub'; renderStoryTab(); return; }
      if (t.dataset.dailyGo) { Daily.start(t.dataset.dailyGo); return; }
    };
  }

  function injectClassicHubBar(el) {
    if (!el) return;
    if (el.querySelector('#orig-classic-hubbar')) return;
    const bar = document.createElement('div');
    bar.className = 'orig-classic-hubbar';
    bar.id = 'orig-classic-hubbar';
    bar.innerHTML = '<button type="button" id="orig-classic-to-hub">◀ 원작 퀘스트 허브</button><span>📚 클래식 스토리 — 에린 연대기 36장</span>';
    el.insertBefore(bar, el.firstChild);
    const b = bar.querySelector('#orig-classic-to-hub');
    if (b) b.onclick = function () { clickSfx(); questView = 'hub'; renderStoryTab(); };
  }

  function renderStoryTab() {
    const el = document.getElementById('screen-story'); if (!el) return;
    if (questView === 'classic') {
      const r = (MD.UI && MD.UI.renderers) ? MD.UI.renderers : null;
      if (r && r.classicStory) r.classicStory();
      injectClassicHubBar(el);
      return;
    }
    if (questView === 'g1') { renderG1List(el); return; }
    if (questView === 'draft') { renderDraftView(el); return; }
    if (questView === 'daily') { renderDailyView(el); return; }
    renderHub(el);
  }

  /* ---------- 스태미나 충전 모달 ---------- */
  function openStaminaModal() {
    if (!MD.UI || !MD.UI.modal) return;
    const st = Stamina.info(); const C = Core();
    const gems = (C && C.wallet) ? (Number(C.wallet.gems) || 0) : 0;
    const inf = st.unlimited;
    const canCharge = !inf && gems >= ST_GEM_COST;
    const nextTxt = inf ? 'GM 모드 — 스태미나 무제한 (∞)' : (st.cur >= st.max ? '가득 참' : ('다음 +1 까지 ' + Stamina.fmtMs(st.nextInMs)));
    MD.UI.modal(
      '<div class="orig-st-modal" id="orig-stamina-modal" data-stamina="' + (inf ? 'inf' : (st.cur + '/' + st.max)) + '" data-gm="' + (inf ? '1' : '0') + '">' +
        '<h3>⚡ 스태미나</h3>' +
        '<div class="orig-st-big"><b id="orig-st-cur">' + (inf ? '∞' : st.cur) + '</b><span>/ ' + st.max + '</span></div>' +
        '<div class="orig-st-track"><i id="orig-st-fill" style="width:' + (inf ? 100 : Math.round(st.ratio * 100)) + '%"></i></div>' +
        '<div class="orig-st-next" id="orig-st-next">' + esc(nextTxt) + '</div>' +
        '<div class="orig-st-note">최대 스태미나 = 58 + 급수 × 2 (현재 Lv.' + ((C && C.level) ? C.level() : 1) + ') · 5분마다 1 자동 회복</div>' +
        '<div class="orig-st-gems">보유 보석: 💎 <b id="orig-st-gems">' + fmt(gems) + '</b></div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn ghost" id="orig-st-close">닫기</button>' +
          '<button type="button" class="btn" id="orig-stamina-charge"' + (canCharge ? '' : ' disabled') + '>' + (inf ? '👑 GM 무제한' : ('💎 보석 7개로 즉시 충전')) + '</button>' +
        '</div>' +
        (inf ? '<div class="orig-st-gm-note">👑 GM 모드 — 스태미나는 무제한(∞)이며 소모되지 않습니다.</div>' : (gems < ST_GEM_COST ? '<div class="orig-st-gm-note">보석이 7개 미만이라 지금은 충전할 수 없습니다.</div>' : '')) +
      '</div>',
      { cls: 'orig-stamina-modal', onMount: function (m) {
        const cl = m.querySelector('#orig-st-close'); if (cl) cl.onclick = function () { clickSfx(); MD.UI.closeModal(); };
        const ch = m.querySelector('#orig-stamina-charge');
        if (ch) ch.onclick = function () {
          clickSfx();
          const r = Stamina.refillWithGems();
          if (r.ok) {
            toast(r.unlimited ? '👑 GM 모드 — 스태미나 무제한' : '⚡ 스태미나를 가득 채웠습니다! (💎7 사용)');
            MD.UI.closeModal();
            try { if (MD.UI.current === 'story' && questView !== 'classic') renderStoryTab(); else MD.UI.refresh(); } catch (e) { }
          } else {
            toast(r.reason === 'gems' ? '보석이 7개 미만입니다' : '충전할 수 없습니다');
          }
        };
      } }
    );
  }

  /* ---------- 공개 API ---------- */
  const Quest = O.Quest = {
    renderStoryTab: renderStoryTab,
    openStaminaModal: openStaminaModal,
    setView: function (v) { questView = v || 'hub'; },
    view: function () { return questView; },
    openG1Episode: openG1Episode,
    startG1Battle: startG1Battle,
    staminaChipHTML: hubStaminaHTML,
    /* 테스트·다른 모듈용: 스토리 G1 요약 */
    g1Progress: function () { return { cleared: g1Cleared(), next: g1Next() ? g1Next().no : null, total: G1_STORY.length }; }
  };

  /* ---------- 화면 이동 시 허브 뷰 초기화 (orig-ui.onShow 래핑) ---------- */
  try {
    const prevOnShow = O.onShow;
    if (typeof prevOnShow === 'function') {
      O.onShow = function (id) {
        try { prevOnShow(id); } catch (e) { }
        if (id !== 'story') questView = 'hub';
      };
    }
  } catch (e) { }

})(window.MD);
