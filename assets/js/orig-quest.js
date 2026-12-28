/* ============================================================
   마비노기 듀얼: 에린 아레나 — v48 원작 퀘스트 (orig-quest.js · MD.Orig)
   ------------------------------------------------------------
   Phase 3 — 원작 「마비노기 듀얼」(2015) 퀘스트 리뉴얼:
     1) 스태미나 시스템 (최대 58 + Lv×2 · 5분마다 +1 · 보석 7개 즉시 충전 · GM ∞)
     2) 원작 퀘스트 허브 (스토리 G1 · 랜덤 드래프트 챌린지 · 오늘의 미션 · 클래식 36장 보존)
     3) G1 「파르카의 제왕」 20화 (5챕터) — 대화 연출 + 조력자 대여 덱 + 특수 클리어 조건
     3-B) G2 「망각의 해안」 20화 (5챕터 · v75) — G1 완주/GM 해금 · 대화 연출 + 조력자 대여 덱 + 완주 보상
     3-C) ⚡ G3·G4 확장팩 챌린지 6전 (v82) — 매복 · 필드 결계 체험전 · 완주 보상 3,000G · 💎100 · G34 확정 팩 ×1 (md_g34_claimed)
     3-D) 🏜️ G5 「마법의 사막」 10화 (v107 · 5챕터 × 2화) — G2/G3·G4 완주 해금 · 완주 보상 5,000G · 💎200 · 프리미엄 팩 (md_g5_claimed)
     3-E) 🖤 G6 「칠흑의 제국」 10화 (v107 · 5챕터 × 2화) — G5 완주 해금 · 완주 보상 7,000G · 💎300 · 프리미엄 팩 (md_g6_claimed)
     3-F) ⚡ G3·G4 허브 카드 풀배경 스토리 카드 통일 (v108) — G1·G2·G5·G6 와 동일한 .orig-q-g1 + .orig-q-g34x 구조 (동작·잠김·클리어 카운트·GM 해금·월드맵 100% 보존)
     3-G) ⚔️ G3 「천년전쟁」 10화 (v109 · 5챕터 × 2화) — G2 완주 해금 · 완주 보상 4,000G · 💎150 · 프리미엄 팩 ×2 · G34 확정 팩 ×1 (md_g3_cleared · md_g3_claimed)
     3-H) ✨ G4 「빛과 어둠」 10화 (v109 · 5챕터 × 2화) — G3 완주 해금 · 완주 보상 4,500G · 💎180 · 황실 전설 팩 ×1 · 프리미엄 팩 ×2 (md_g4_cleared · md_g4_claimed)
          · 기존 ⚡ G3·G4 확장팩 챌린지(6전 · md_g34_cleared · md_g34_claimed) 데이터·함수는 하위 호환으로 보존
     4) 랜덤 드래프트 챌린지 — 4×3 = 12장 보드 · 줄 고정(LOCK) · 무료 리롤 3회 · 100G 추가 리롤
        · 3속성 초과 시 속성 제외 · 초급/중급/상급 연전 (스태미나 5/10/20 · 보석 1/2/4)
     5) 오늘의 미션 — 오늘의 요일 효과 자동 적용 · KST 날짜 시드 테마 NPC 연전
   ------------------------------------------------------------
   · engine.js v47 훅(objective · setup · scriptedAi · dayEffect)을 그대로 사용.
   · data.js · engine.js · battle.js 는 수정하지 않는다(읽기 전용).
   · 신규 DOM/CSS 는 모두 .orig- / #orig- 접두사. 저장 키: md_st_* · md_g1_* · md_g2_*.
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
  /* v94: 🤖 GM 연속 자동 헬퍼 — 스토리(G1·G2·G3·G4) 승리 시 다음 화/전 자동 진입 / 패배·완주 시 정지 */
  function AC() { return (MD.Orig && MD.Orig.AutoContinue) ? MD.Orig.AutoContinue : null; }
  function autoContinue(opts) { const a = AC(); if (!a) return false; return a.schedule(opts); }
  function autoStop(msg) { const a = AC(); if (a) a.stopWithToast(msg); }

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

  /* ============================================================
     2-B. G2 「망각의 해안」 — 20화 (5챕터 · v75)
     · G1 「파르카의 제왕」 완주(20/20) 또는 관리자(GM) 시 해금
     · 대화 연출 + 조력자 대여 덱 + 특수 클리어 조건 + 20화 완주 보상
     · 저장 키: md_g2_cleared (진행도) · md_g2_claimed (완주 보상 수령)
     ============================================================ */
  const G2_DECK = {
    /* 조력자 대여 덱 (각 12장 · 중복 0 · ≤3속성) */
    g2_fog_guide: ['n_elf', 'n_archer', 'n_druid', 'n_wolf', 'n_hawk', 'n_boar', 'n_call', 'n_grace', 'l_priest', 'l_acolyte', 'l_knight', 'l_heal'],
    g2_fisher_net: ['n_archer', 'n_wolf', 'n_boar', 'n_elf', 'n_hound', 'n_call', 'm_water_servant', 'm_jellyfish', 'm_dolphin', 'm_icebolt', 'm_magic_missile', 'm_wisp'],
    g2_siren_song: ['m_merfolk_sise', 'm_water_servant', 'm_jellyfish', 'm_dolphin', 'm_undine_aquora', 'm_wisp', 'm_icebolt', 'm_magic_missile', 'l_priest', 'l_acolyte', 'l_heal', 'l_archer'],
    g2_fog_star: ['n_elf', 'n_archer', 'n_druid', 'n_trent', 'n_fog', 'n_thorns', 'l_priest', 'l_heal', 'l_knight', 'l_paladin', 'l_angel', 'l_blessing'],
    g2_lamp_keeper: ['l_priest', 'l_acolyte', 'l_knight', 'l_archer', 'l_heal', 'l_paladin', 'l_blessing', 'g_knight', 'g_squire', 'g_goldarmor', 'g_dwarf', 'g_health_potion'],
    g2_lamp_patrol: ['l_archer', 'l_knight', 'l_heal', 'l_blessing', 'l_valkyrie', 'l_paladin', 'n_elf', 'n_archer', 'n_hawk', 'n_wolf', 'n_druid', 'n_trent'],
    g2_wisp_hunt: ['g_knight', 'g_squire', 'g_bomber', 'g_goblin_archer', 'g_dwarf', 'g_firebomb', 'g_health_potion', 'm_wisp', 'm_imp', 'm_ice_mage', 'm_magic_missile', 'm_icebolt'],
    g2_ember: ['g_bomber', 'g_firebomb', 'g_goblin_archer', 'g_squire', 'g_knight', 'g_dwarf', 'g_boomcart', 'm_fireball', 'm_imp', 'm_ice_mage', 'm_magic_missile', 'm_wisp'],
    g2_ruin_explore: ['n_elf', 'n_archer', 'n_druid', 'n_hawk', 'n_wolf', 'n_trent', 'd_assassin', 'd_curse', 'd_ghost_pirate_silver', 'd_soulthief', 'd_wraith', 'd_grave_warden'],
    g2_sea_sise: ['m_merfolk_sise', 'm_water_servant', 'm_undine_aquora', 'm_jellyfish', 'm_dolphin', 'm_great_whale_shark', 'm_white_shark', 'n_elf', 'n_archer', 'n_druid', 'n_wolf', 'n_hawk'],
    g2_fronda_crew: ['g_pirate_domingo', 'g_pirate_coin', 'g_pirate_kaka', 'g_pirate_redeye', 'g_knight', 'g_squire', 'g_shieldmaiden', 'g_captain', 'l_pirate_captain_fronda', 'l_archer', 'l_knight', 'l_heal'],
    g2_memory_guard: ['m_scholar', 'm_ice_mage', 'm_icebolt', 'm_frostshield', 'm_magic_missile', 'm_water_servant', 'm_merfolk_sise', 'l_priest', 'l_heal', 'l_knight', 'l_paladin', 'l_angel'],
    g2_wave_dark: ['m_water_servant', 'm_magic_missile', 'm_icebolt', 'm_fireball', 'm_frostshield', 'm_scholar', 'd_wraith', 'd_ghoul', 'd_skeleton', 'd_curse', 'd_soulthief', 'd_vampire'],
    g2_name_guard: ['l_priest', 'l_heal', 'l_blessing', 'l_paladin', 'l_knight', 'l_archer', 'n_elf', 'n_archer', 'n_druid', 'n_trent', 'n_fog', 'n_grace'],
    g2_ghost_buster: ['g_knight', 'g_squire', 'g_barbarian', 'g_goldarmor', 'g_captain', 'g_firebomb', 'g_health_potion', 'l_knight', 'l_archer', 'l_priest', 'l_heal', 'l_paladin'],
    g2_memory_shield: ['l_knight', 'l_paladin', 'l_heal', 'l_blessing', 'l_angel', 'l_light_rider', 'n_trent', 'n_elf', 'n_druid', 'n_archer', 'n_bloom', 'n_wild_roar'],
    g2_gate_break: ['l_priest', 'l_heal', 'l_knight', 'l_paladin', 'l_angel', 'l_light_rider', 'd_ghost_pirate_silver', 'd_ghost_tracker', 'd_curse', 'd_wraith', 'd_soulthief', 'd_skeleton_knight'],
    g2_seris_oath: ['m_merfolk_seris', 'm_merfolk_sise', 'm_undine_aquora', 'm_water_servant', 'm_jellyfish', 'm_dolphin', 'm_icebolt', 'n_elf', 'n_archer', 'n_druid', 'n_hawk', 'n_trent'],
    g2_all_coast: ['l_knight', 'l_angel', 'l_heal', 'l_blessing', 'd_ghost_pirate_silver', 'd_vampire', 'd_curse', 'd_wraith', 'g_knight', 'g_barbarian', 'g_captain', 'g_shieldmaiden'],
    g2_recall_memory: ['g_knight', 'g_barbarian', 'l_archer', 'l_heal', 'l_angel', 'n_elf', 'n_archer', 'n_wolf', 'n_druid', 'n_fog', 'l_knight', 'g_squire'],
    /* 보스 덱 (각 12장 · 중복 0 · ≤3속성) */
    g2_boss_fog: ['d_ghost_tracker', 'd_wraith', 'd_ghoul', 'd_skeleton', 'd_assassin', 'd_curse', 'd_wraith_summon', 'n_fog', 'n_wolf', 'n_archer', 'n_elf', 'n_druid'],
    g2_boss_fisher: ['n_wolf', 'n_archer', 'n_elf', 'n_boar', 'n_fox', 'n_hound', 'n_call', 'n_grace', 'm_water_servant', 'm_jellyfish', 'm_icebolt', 'm_magic_missile'],
    g2_boss_bubble: ['m_merfolk_sise', 'm_water_servant', 'm_jellyfish', 'm_dolphin', 'm_undine_aquora', 'm_wisp', 'm_icebolt', 'm_frostshield', 'm_magic_missile', 'l_priest', 'l_acolyte', 'l_heal'],
    g2_boss_fogeye: ['d_wraith_summoner', 'd_wraith', 'd_ghost_summon', 'd_ghoul', 'd_skeleton', 'd_curse', 'd_wraith_summon', 'd_soulthief', 'n_fog', 'n_elf', 'n_druid', 'n_archer'],
    g2_boss_shadow: ['d_grave_warden', 'd_skeleton_knight', 'd_wraith', 'd_curse', 'd_soulthief', 'd_ghoul', 'l_priest', 'l_heal', 'l_knight', 'l_paladin', 'l_angel', 'l_blessing'],
    g2_boss_lamp: ['d_wraith_summon', 'd_soul_armor', 'd_skeleton_knight', 'd_wraith', 'd_ghost_summon', 'd_curse', 'l_priest', 'l_paladin', 'l_knight', 'l_heal', 'l_sanctum_sentinel', 'l_celestial_shield'],
    g2_boss_wisp: ['m_wisp', 'm_fire_servant', 'm_imp', 'm_ice_mage', 'm_storm', 'm_magic_missile', 'm_icebolt', 'm_fireball', 'n_archer', 'n_elf', 'n_hawk', 'n_wolf'],
    g2_boss_ember: ['g_bomber', 'g_goblin_archer', 'g_squire', 'g_knight', 'g_dwarf', 'g_firebomb', 'g_boomcart', 'm_fire_servant', 'm_imp', 'm_ice_mage', 'm_magic_missile', 'm_wisp'],
    g2_boss_ruin: ['d_skeleton', 'd_skeleton_knight', 'd_grave_warden', 'd_wraith', 'd_ghoul', 'd_curse', 'd_skeleton_soldier', 'm_water_servant', 'm_jellyfish', 'm_icebolt', 'm_ice_mage', 'm_frostshield'],
    g2_boss_kraken: ['m_giant_squid', 'm_water_servant', 'm_jellyfish', 'm_dolphin', 'm_icebolt', 'm_ice_mage', 'm_frostshield', 'm_white_shark', 'n_wolf', 'n_archer', 'n_boar', 'n_hawk'],
    g2_boss_silver: ['d_ghost_pirate_silver', 'd_ghost_tracker', 'd_wraith', 'd_assassin', 'd_skeleton', 'd_curse', 'd_soulthief', 'g_pirate_domingo', 'g_pirate_coin', 'g_pirate_kaka', 'g_pirate_redeye', 'g_bomber'],
    g2_boss_gatekeeper: ['d_soul_armor', 'd_skeleton_knight', 'd_black_knight', 'd_curse', 'd_wraith', 'd_soulthief', 'l_priest', 'l_paladin', 'l_heal', 'l_knight', 'l_celestial_shield', 'l_sanctum_sentinel'],
    g2_boss_wave: ['m_water_servant', 'm_undine_aquora', 'm_jellyfish', 'm_dolphin', 'm_icebolt', 'm_frostshield', 'm_magic_missile', 'd_wraith', 'd_ghoul', 'd_curse', 'd_memory_loss', 'd_mind_storm'],
    g2_boss_nameless: ['d_mind_storm', 'd_memory_loss', 'd_wraith', 'd_wraith_summon', 'd_curse', 'd_soulthief', 'd_ghost_summon', 'm_wisp', 'm_ice_mage', 'm_icebolt', 'm_frostshield', 'm_magic_missile'],
    g2_boss_ghostcap: ['d_cursed_knight', 'd_ghost_pirate_silver', 'd_ghost_tracker', 'd_wraith', 'd_skeleton', 'd_curse', 'd_assassin', 'g_pirate_domingo', 'g_pirate_coin', 'g_pirate_kaka', 'g_pirate_redeye', 'g_health_potion'],
    g2_boss_mirror: ['m_mirror_mage', 'm_blue_moon_well', 'm_scholar', 'm_ice_mage', 'm_icebolt', 'm_frostshield', 'm_magic_missile', 'l_priest', 'l_heal', 'l_knight', 'l_paladin', 'l_angel'],
    g2_boss_threshold: ['d_grave_golem', 'd_skeleton_knight', 'd_skeleton_king', 'd_wraith', 'd_ghoul', 'd_curse', 'd_soulthief', 'd_grave_warden', 'm_water_servant', 'm_icebolt', 'm_ice_mage', 'm_frostshield'],
    g2_boss_drowned: ['m_merfolk_seris', 'm_undine_aquora', 'm_water_servant', 'm_jellyfish', 'm_dolphin', 'm_icebolt', 'm_frostshield', 'd_wraith', 'd_curse', 'd_soulthief', 'd_memory_loss', 'd_mind_storm'],
    g2_boss_oblivion: ['d_abyss_overlord', 'd_abyss_soulking', 'd_king_of_ghouls', 'd_reaper', 'd_soul_armor', 'd_lord', 'd_wraith', 'd_curse', 'd_soulthief', 'l_priest', 'l_heal', 'l_blessing'],
    g2_boss_throne: ['g_knight', 'g_barbarian', 'g_captain', 'g_shieldmaiden', 'l_knight', 'l_archer', 'l_heal', 'l_angel', 'd_skeleton', 'd_vampire', 'd_curse', 'd_wraith']
  };

  const G2_CHARS = Object.assign({}, G1_CHARS, {
    fisher: { name: '넋 나간 어부', img: 'card:g_wanderer_napar' },
    napar: { name: '등대지기 나파르', img: 'card:g_wanderer_napar' },
    sise: { name: '인어 시세', img: 'card:m_merfolk_sise' },
    seris: { name: '인어 왕녀 세리스', img: 'card:m_merfolk_seris' },
    silver: { name: '유령해적 실버', img: 'card:d_ghost_pirate_silver' },
    fronda: { name: '해적선장 프론다', img: 'card:l_pirate_captain_fronda' },
    kraken: { name: '대왕오징어', img: 'card:m_giant_squid' },
    memory: { name: '기억의 파도', img: 'card:m_water_servant' },
    oblivion: { name: '망각의 왕', img: 'card:d_abyss_overlord' },
    narrator: G1_CHARS.narrator
  });
  O.G2_CHARS = G2_CHARS;

  const G2_CHAPTERS = {
    1: '제1장 안개 낀 해안선',
    2: '제2장 잃어버린 등대',
    3: '제3장 침몰한 유적',
    4: '제4장 기억을 삼키는 파도',
    5: '제5장 망각의 왕좌'
  };
  O.G2_CHAPTERS = G2_CHAPTERS;

  const G2_STORY = O.G2_STORY = [
    /* ---------- 제1장 안개 낀 해안선 ---------- */
    {
      no: 1, chapter: 1, ep: 1, title: '안개 낀 해안선', stamina: 5,
      bossName: '안개 서리꾼', bossImg: 'assets/cards/d_ghost_tracker.webp', ai: 'beginner', bossHp: 20,
      loanName: '안개 해안의 길잡이 덱', loanDeck: G2_DECK.g2_fog_guide, bossDeck: G2_DECK.g2_boss_fog,
      objective: { type: 'summonCount', count: 2, winText: '안개 속 소환 성공!', loseText: '소환 연습 실패…' },
      setup: { myRes: { N: 1, M: 1 } }, scriptedAi: { mode: 'passive' },
      quote: '…이 해안에는 발자국이 남지 않는다.', taunt: '기억을 내놔라…',
      winQuote: '…안개가 잠깐 걷혔어.', loseQuote: '안개에 발이 묶였다…',
      reward: { gold: 240, gems: 12, card: 'm_jellyfish' },
      script: {
        intro: [
          { who: 'sera', text: '여기가 망각의 해안…? 안개가 너무 짙어. 앞이 안 보여.' },
          { who: 'remiel', text: '…발자국이 없어. 우리가 걸어온 자리에도.' },
          { who: 'elis', text: '해안 마을 사람들이 기억을 잃어 간다는 소문이 있었습니다. 안개 속에서 누군가 소환을 방해해요.' },
          { who: 'narrator', text: '안개 서리꾼이 길을 막아섰다. 빈 레인에 크리처를 2회 소환해 안개를 걷어 내자.' }
        ],
        clear: [{ who: 'sera', text: '…뭐야, 안개가 조금 옅어졌잖아? 가자!' }],
        fail: [{ who: 'sera', text: '정신 차려, 레미엘! 안개가 또 짙어지고 있어.' }]
      }
    },
    {
      no: 2, chapter: 1, ep: 2, title: '표류한 어부', stamina: 5,
      bossName: '넋 나간 어부', bossImg: 'assets/cards/g_wanderer_napar.webp', ai: 'beginner', bossHp: 22,
      loanName: '어촌의 그물 덱', loanDeck: G2_DECK.g2_fisher_net, bossDeck: G2_DECK.g2_boss_fisher,
      objective: { type: 'surviveTurns', turns: 5, winText: '5턴을 버텨 냈다!', loseText: '어부에게 밀려났다…' },
      setup: { myRes: { N: 1, M: 1 }, enemyField: [{ lane: 2, card: 'm_water_servant', lv: 1, atk: 1, hp: 2 }] },
      scriptedAi: { mode: 'passive' },
      quote: '내 이름이… 뭐였더라. 그물은… 아직 쓸 만한데.', taunt: '…가야 해. 바다로 돌아가야 해.',
      winQuote: '…아, 맞다. 내 이름은… 아직 기억나지 않아.', loseQuote: '어부의 그물에 붙잡혔다…',
      reward: { gold: 260, gems: 12, card: 'm_water_servant' },
      script: {
        intro: [
          { who: 'fisher', text: '내 이름이… 뭐였더라. 그물은… 아직 쓸 만한데.' },
          { who: 'sera', text: '저 어부, 자기가 누군지도 모르는 거야?' },
          { who: 'remiel', text: '…5턴만 버텨. 물러나면 다시 말해 줘.' },
          { who: 'narrator', text: '기억을 잃은 어부가 그물을 던진다. 5턴을 버텨 내면 호흡을 고를 수 있다.' }
        ],
        clear: [{ who: 'fisher', text: '…고맙다. 바다가 부르는 소리가 조금 작아졌어.' }],
        fail: [{ who: 'sera', text: '레미엘! 그물에 감겨 버렸잖아!' }]
      }
    },
    {
      no: 3, chapter: 1, ep: 3, title: '인어 시세의 노래', stamina: 5,
      bossName: '거품의 환영', bossImg: 'assets/cards/m_merfolk_sise.webp', ai: 'beginner', bossHp: 22,
      loanName: '인어의 노래 덱', loanDeck: G2_DECK.g2_siren_song, bossDeck: G2_DECK.g2_boss_bubble,
      objective: { type: 'protectUnit', turns: 4, name: '인어의 노래 소녀', winText: '인어의 노래를 지켜 냈다!', loseText: '노래가 끊겼다…' },
      setup: { myField: [{ lane: 2, card: 'm_merfolk_sise', lv: 1, tag: 'protect', protected: true, name: '인어의 노래 소녀', hp: 5, atk: 1 }], enemyField: [{ lane: 0, card: 'd_ghoul', lv: 1, atk: 1, hp: 2 }] },
      scriptedAi: { mode: 'passive' },
      quote: '…안개가 자꾸 내 노래를 삼켜.', taunt: '아직… 노래가 남아 있어.',
      winQuote: '고마워… 이제 바다가 내 노래를 다시 기억할 거야.', loseQuote: '노래가… 안개에 삼켜졌어.',
      reward: { gold: 300, gems: 14, card: 'm_merfolk_sise' },
      script: {
        intro: [
          { who: 'sise', text: '…사람이 이 해안까지 온 건 오랜만이야. 안개가 자꾸 내 노래를 삼켜.' },
          { who: 'sera', text: '인어가… 우리 편이야?' },
          { who: 'sise', text: '내 노래가 4턴만 버티면 안개의 주인을 알려 줄게. 나를 지켜 줘!' },
          { who: 'remiel', text: '…알겠어. 노래를 지킨다.' }
        ],
        clear: [{ who: 'sise', text: '노래가 돌아왔어… 해저 유적 쪽에서 안개가 시작됐어.' }],
        fail: [{ who: 'sise', text: '괜찮아… 다시 불러 보면 돼.' }]
      }
    },
    {
      no: 4, chapter: 1, ep: 4, title: '안개 속의 눈동자', stamina: 5,
      bossName: '안개눈 망령', bossImg: 'assets/cards/d_wraith_summoner.webp', ai: 'beginner', bossHp: 24,
      loanName: '안개와 별의 덱', loanDeck: G2_DECK.g2_fog_star, bossDeck: G2_DECK.g2_boss_fogeye,
      objective: { type: 'killTarget', target: { tag: 'fogeye', name: '안개눈 망령' }, count: 1, withinTurns: 5, winText: '안개눈 망령 격파!', loseText: '안개눈이 도망쳤다…' },
      setup: { myRes: { L: 1, N: 1 }, enemyField: [{ lane: 2, card: 'd_wraith_summoner', lv: 1, tag: 'fogeye', name: '안개눈 망령', atk: 2, hp: 6 }], enemyRes: { D: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '…보인다. 너희가 잃어버릴 기억이.', taunt: '기억은… 이미 내 것이다.',
      winQuote: '…안개눈이 닫혔다. 등대가 보여.', loseQuote: '안개눈이 필드를 덮었다…',
      reward: { gold: 320, gems: 14, card: 'm_dolphin' },
      script: {
        intro: [
          { who: 'jorgela', text: '…잠깐, 하프엘프가 누구였더라? 여긴 어디고?' },
          { who: 'elis', text: '이 안개, 사람의 기억을 삼키고 있습니다!' },
          { who: 'jorgela', text: '저 눈동자! 저 녀석이 안개의 주인일 거야. 5턴 안에 처치하면 기억이 돌아올 거야!' },
          { who: 'remiel', text: '…안개눈 망령을 격파한다.' }
        ],
        clear: [{ who: 'jorgela', text: '…아하, 기억났다! 등대가 저기 있었네!' }],
        fail: [{ who: 'elis', text: '제가… 기억을 놓쳤습니다.' }]
      }
    },
    /* ---------- 제2장 잃어버린 등대 ---------- */
    {
      no: 5, chapter: 2, ep: 1, title: '꺼진 등대', stamina: 5,
      bossName: '등대지기의 그림자', bossImg: 'assets/cards/d_grave_warden.webp', ai: 'beginner', bossHp: 24,
      loanName: '등대지기의 등불 덱', loanDeck: G2_DECK.g2_lamp_keeper, bossDeck: G2_DECK.g2_boss_shadow,
      objective: { type: 'reachResource', attr: 'L', total: 8, turns: 6, winText: '등불의 빛이 8! 등대 점등 준비 완료!', loseText: '등불이 꺼졌다…' },
      setup: { myRes: { L: 3, N: 1, G: 1 } }, scriptedAi: { mode: 'passive' },
      quote: '등대를 켜려면… 아직 빛이 부족하다.', taunt: '빛을 모아라… 어서.',
      winQuote: '…빛이 모였다. 등대를 켤 수 있겠어.', loseQuote: '등대는 여전히 어둡다…',
      reward: { gold: 360, gems: 16, card: 'm_wisp' },
      script: {
        intro: [
          { who: 'napar', text: '저 등대가 꺼진 건 백 년 전… 그때부터 이 해안에 안개가 내렸지.' },
          { who: 'sera', text: '백 년이면… 마을 사람들도 기억을 못 버틸 만하네.' },
          { who: 'napar', text: '등불을 켜려면 빛 자원을 8까지 모아야 해. 6턴 안에 해내 주시오.' },
          { who: 'remiel', text: '…등대의 불을 밝히자.' }
        ],
        clear: [{ who: 'napar', text: '…빛이 보인다! 등대가 아직 살아 있었군.' }],
        fail: [{ who: 'napar', text: '촛불처럼 꺼져 버렸구먼…' }]
      }
    },
    {
      no: 6, chapter: 2, ep: 2, title: '등대의 수호령', stamina: 5,
      bossName: '등대의 수호령', bossImg: 'assets/cards/d_wraith_summon.webp', ai: 'beginner', bossHp: 26,
      loanName: '등대 순찰자의 덱', loanDeck: G2_DECK.g2_lamp_patrol, bossDeck: G2_DECK.g2_boss_lamp,
      objective: { type: 'surviveTurns', turns: 6, winText: '6턴을 버텨 냈다!', loseText: '수호령에게 밀려났다…' },
      setup: { myRes: { L: 1, G: 1 }, enemyField: [{ lane: 0, card: 'd_skeleton', lv: 1, atk: 1, hp: 2 }, { lane: 4, card: 'd_ghoul', lv: 1, atk: 1, hp: 2 }] },
      scriptedAi: { mode: 'passive' },
      quote: '…누구의 허락으로 등대에 오른 것이냐.', taunt: '아직 서 있구나…',
      winQuote: '…6턴을 버텼다. 수호령이 길을 열었다.', loseQuote: '수호령의 빛에 밀려났다…',
      reward: { gold: 380, gems: 16, card: 'l_sanctum_sentinel' },
      script: {
        intro: [
          { who: 'elis', text: '등대 안에… 무언가가 옵니다. 백 년 전, 등대지기를 기다리던 수호령입니다.' },
          { who: 'penne', text: '흥, 6턴만 버티면 통과야? 간단하네.' },
          { who: 'elis', text: '방심하면 안 됩니다. 빛이 우리를 시험하려는 거예요.' },
          { who: 'remiel', text: '…6턴, 버틴다.' }
        ],
        clear: [{ who: 'elis', text: '수호령이 길을 열어 주었습니다. 위층에 등불이 있어요.' }],
        fail: [{ who: 'penne', text: '…여기서 쓰러질 줄은 몰랐다.' }]
      }
    },
    {
      no: 7, chapter: 2, ep: 3, title: '등불을 삼키는 안개', stamina: 5,
      bossName: '등불 도둑 윌오위습', bossImg: 'assets/cards/m_wisp.webp', ai: 'beginner', bossHp: 25,
      loanName: '등불 도둑 사냥 덱', loanDeck: G2_DECK.g2_wisp_hunt, bossDeck: G2_DECK.g2_boss_wisp,
      objective: { type: 'killTarget', target: { tag: 'wisp', name: '등불 도둑 윌오위습' }, count: 3, withinTurns: 5, winText: '윌오위습 3마리 격파!', loseText: '등불이 윌오위습에게 삼켜졌다…' },
      setup: {
        myRes: { G: 1, M: 2 }, enemyRes: { M: 1 },
        enemyField: [
          { lane: 0, card: 'm_wisp', lv: 1, tag: 'wisp', name: '등불 도둑 윌오위습', atk: 1, hp: 2 },
          { lane: 2, card: 'm_wisp', lv: 1, tag: 'wisp', name: '등불 도둑 윌오위습', atk: 1, hp: 2 },
          { lane: 4, card: 'm_wisp', lv: 1, tag: 'wisp', name: '등불 도둑 윌오위습', atk: 1, hp: 2 }
        ]
      },
      scriptedAi: { mode: 'passive' },
      quote: '불빛 냄새가 난다! 다 우리 거야!', taunt: '하나 둘… 아직 남았다!',
      winQuote: '…윌오위습을 모두 잡았다. 등불이 보인다.', loseQuote: '윌오위습이 등불을 삼켰다…',
      reward: { gold: 420, gems: 18, card: 'm_fire_servant' },
      script: {
        intro: [
          { who: 'penne', text: '저 푸른 불꽃들… 등대의 불씨를 먹고 있어.' },
          { who: 'blin', text: '요! 내 발명품으로 한 방에 날려 버리면 되잖아?' },
          { who: 'penne', text: '5턴 안에 세 마리 다 떨어뜨려. 하나라도 남으면 등불이 꺼져.' },
          { who: 'remiel', text: '…윌오위습부터 격파한다.' }
        ],
        clear: [{ who: 'blin', text: '요! 불꽃 냄새가 사라졌네. 락 온!' }],
        fail: [{ who: 'penne', text: '…하나 놓쳤잖아.' }]
      }
    },
    {
      no: 8, chapter: 2, ep: 4, title: '등대의 불씨', stamina: 5,
      bossName: '등대의 불씨', bossImg: 'assets/cards/m_fire_servant.webp', ai: 'beginner', bossHp: 26,
      loanName: '불씨의 덱', loanDeck: G2_DECK.g2_ember, bossDeck: G2_DECK.g2_boss_ember,
      objective: { type: 'spellCount', count: 3, winText: '주문 3회로 불씨를 되살렸다!', loseText: '불씨가 꺼져 버렸다…' },
      setup: { myRes: { G: 1, M: 2 } }, scriptedAi: { mode: 'passive' },
      quote: '…뜨거워. 아직 꺼지지 않았어.', taunt: '주문으로… 나를 깨워라.',
      winQuote: '…등대의 불씨가 다시 타오른다.', loseQuote: '불씨가 잦아들었다…',
      reward: { gold: 460, gems: 18, card: 'm_ice_mage' },
      script: {
        intro: [
          { who: 'fergus', text: '이보시오! 이 불씨는 대장장이의 불과 달라서 주문으로 깨워야 합니다.' },
          { who: 'sera', text: '주문 세 번? 주문 카드가 손에 올까?' },
          { who: 'fergus', text: '등대의 심장이니 조심히 다뤄야 합니다. 주문을 3회 펼쳐 주시오!' },
          { who: 'remiel', text: '…주문 3회. 해 보자.' }
        ],
        clear: [{ who: 'fergus', text: '불씨가 되살아났습니다! 등대가 깨어나고 있어요!' }],
        fail: [{ who: 'fergus', text: '이보시오! 불씨가 꺼지면 안 된다고요!' }]
      }
    },
    /* ---------- 제3장 침몰한 유적 ---------- */
    {
      no: 9, chapter: 3, ep: 1, title: '침몰한 유적', stamina: 5,
      bossName: '해저 유적의 파수꾼', bossImg: 'assets/cards/d_skeleton_knight.webp', ai: 'beginner', bossHp: 26,
      loanName: '해저 유적 탐험대 덱', loanDeck: G2_DECK.g2_ruin_explore, bossDeck: G2_DECK.g2_boss_ruin,
      objective: { type: 'surviveTurns', turns: 5, winText: '5턴을 버텨 냈다!', loseText: '유적의 물이 우리를 삼켰다…' },
      setup: { myRes: { N: 1, D: 1 }, enemyField: [{ lane: 1, card: 'd_skeleton', lv: 1, atk: 1, hp: 2 }, { lane: 3, card: 'm_jellyfish', lv: 1, atk: 1, hp: 2 }] },
      scriptedAi: { mode: 'passive' },
      quote: '…여기는 살아 있는 자의 자리가 아니다.', taunt: '아직 물속에 숨이 남아 있군.',
      winQuote: '…버텼어. 유적의 문이 열렸다.', loseQuote: '유적의 물이 우리를 삼켰다…',
      reward: { gold: 520, gems: 20, card: 'd_skeleton_knight' },
      script: {
        intro: [
          { who: 'elis', text: '등대 아래의 문이… 해저로 이어져 있습니다. 이곳이 침몰한 유적이에요.' },
          { who: 'sera', text: '숨 쉬고 있는데? 물속인데 신기하네.' },
          { who: 'remiel', text: '…파수꾼이 깨어났어. 5턴만 버티자.' },
          { who: 'narrator', text: '침몰한 유적의 파수꾼이 길을 막는다. 5턴을 버텨 유적의 문을 열어라.' }
        ],
        clear: [{ who: 'elis', text: '문이 열렸습니다… 유적 깊은 곳에서 인어의 노래가 들려요.' }],
        fail: [{ who: 'sera', text: '으아, 유적이 우리를 뭉개 버렸어…' }]
      }
    },
    {
      no: 10, chapter: 3, ep: 2, title: '대왕오징어의 소굴', stamina: 5,
      bossName: '대왕오징어', bossImg: 'assets/cards/m_giant_squid.webp', ai: 'beginner', bossHp: 28,
      loanName: '인어 시세의 바다 덱', loanDeck: G2_DECK.g2_sea_sise, bossDeck: G2_DECK.g2_boss_kraken,
      objective: { type: 'killTarget', target: { tag: 'kraken', name: '대왕오징어' }, count: 1, winText: '대왕오징어 격파!', loseText: '대왕오징어에게 붙잡혔다…' },
      setup: { myRes: { M: 2, N: 1 }, enemyField: [{ lane: 2, card: 'm_giant_squid', lv: 1, tag: 'kraken', name: '대왕오징어', atk: 4, hp: 10 }], enemyRes: { M: 2, N: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '크르르릉…!', taunt: '아직… 배가 고프다…',
      winQuote: '…오징어가 물러났어. 유적의 바닥이 보인다.', loseQuote: '대왕오징어의 촉수가 우리를 붙잡았다…',
      reward: { gold: 560, gems: 22, card: 'm_giant_squid' },
      script: {
        intro: [
          { who: 'sise', text: '저 녀석이 해저 유적을 지키는 대왕오징어야. 내 노래를 먹고 커졌어.' },
          { who: 'kraken', text: '크르르릉…!' },
          { who: 'sise', text: '녀석이 버티고 있으면 유적의 기억에 닿을 수 없어. 내 바다 덱으로 격파해 줘!' },
          { who: 'remiel', text: '…대왕오징어를 격파한다.' }
        ],
        clear: [{ who: 'sise', text: '해냈어…! 이제 유적의 기억이 우리에게 열릴 거야.' }],
        fail: [{ who: 'sise', text: '촉수에 감기면 안 돼…!' }]
      }
    },
    {
      no: 11, chapter: 3, ep: 3, title: '유령선 실버', stamina: 5,
      bossName: '유령해적 실버', bossImg: 'assets/cards/d_ghost_pirate_silver.webp', ai: 'beginner', bossHp: 28,
      loanName: '해적선장 프론다의 덱', loanDeck: G2_DECK.g2_fronda_crew, bossDeck: G2_DECK.g2_boss_silver,
      objective: { type: 'clearBoard', winText: '유령선의 갑판을 비웠다!', loseText: '유령선이 갑판을 장악했다…' },
      setup: { myRes: { G: 1, L: 1 }, enemyField: [{ lane: 0, card: 'd_ghost_pirate_silver', lv: 1, atk: 1, hp: 2 }, { lane: 4, card: 'd_skeleton', lv: 1, atk: 1, hp: 2 }], enemyRes: { D: 1, G: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '쳐라! 이 배는 백 년 전에 이미 가라앉았다!', taunt: '갑판 위에 아직 내 선원들이 있다!',
      winQuote: '…갑판이 비었다. 유령선이 가라앉기 시작한다.', loseQuote: '유령선의 갑판이 꽉 찼다…',
      reward: { gold: 600, gems: 24, card: 'l_pirate_captain_fronda' },
      script: {
        intro: [
          { who: 'fronda', text: '유령선 실버가 나타났다! 저놈들, 침몰한 유적의 기억을 실어 나르고 있어!' },
          { who: 'silver', text: '쳐라! 이 배는 백 년 전에 이미 가라앉았다!' },
          { who: 'fronda', text: '갑판 위 유령 선원을 모두 쓸어내야 해! 내 선원들로 갑판을 비워 줘!' },
          { who: 'remiel', text: '…상대 필드를 비운다.' }
        ],
        clear: [{ who: 'fronda', text: '갑판이 비었어! 이제 이 배도 편히 잠들 수 있겠군!' }],
        fail: [{ who: 'fronda', text: '쳇, 갑판에 유령이 너무 많아!' }]
      }
    },
    {
      no: 12, chapter: 3, ep: 4, title: '해저의 기억 조각', stamina: 5,
      bossName: '기억을 지키는 문지기', bossImg: 'assets/cards/d_soul_armor.webp', ai: 'beginner', bossHp: 28,
      loanName: '해저의 기억 수호 덱', loanDeck: G2_DECK.g2_memory_guard, bossDeck: G2_DECK.g2_boss_gatekeeper,
      objective: { type: 'heroHpAtLeast', hp: 12, turns: 5, winText: 'HP 12 이상 유지!', loseText: '영웅 HP가 12 아래로…' },
      setup: { myRes: { M: 1, L: 1 }, enemyField: [{ lane: 2, card: 'd_soul_armor', lv: 1, atk: 1, hp: 3 }], enemyRes: { D: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '…기억은 이 문 너머에 있다. 약한 자에게는 열리지 않는다.', taunt: '아직 버틸 힘이 남아 있군.',
      winQuote: '…문이 열렸다. 기억 조각이 빛난다.', loseQuote: '문지기가 문을 닫았다…',
      reward: { gold: 650, gems: 24, card: 'd_soul_armor' },
      script: {
        intro: [
          { who: 'jaina', text: '기억 조각이… 저 문 안에서 빛나고 있어요. 그런데 문지기가 너무 무서워요.' },
          { who: 'rueri', text: '괜찮아! 영웅의 HP를 12 이상 지키면 정의는 반드시 이긴다!' },
          { who: 'jaina', text: '…5턴만 버티면 문이 열려요. 나, 이번엔 도망치지 않을래.' },
          { who: 'remiel', text: '…5턴을 버틴다.' }
        ],
        clear: [{ who: 'jaina', text: '해냈어…! 기억 조각을 손에 넣었어요.' }],
        fail: [{ who: 'jaina', text: '…역시 나는 안 되는 걸까.' }]
      }
    },
    /* ---------- 제4장 기억을 삼키는 파도 ---------- */
    {
      no: 13, chapter: 4, ep: 1, title: '기억을 삼키는 파도', stamina: 5,
      bossName: '기억의 파도', bossImg: 'assets/cards/m_water_servant.webp', ai: 'beginner', bossHp: 30,
      loanName: '파도와 어둠의 덱', loanDeck: G2_DECK.g2_wave_dark, bossDeck: G2_DECK.g2_boss_wave,
      objective: { type: 'playCard', kind: 'creature', count: 3, winText: '크리처 3회 소환으로 파도를 막았다!', loseText: '파도에 크리처가 휩쓸렸다…' },
      setup: { myRes: { M: 2, D: 1 } }, scriptedAi: { mode: 'passive' },
      quote: '기억을… 삼킨다… 삼킨다…', taunt: '아직… 더 삼킬 수 있어…',
      winQuote: '…파도가 잠시 멈췄다. 기억이 돌아오기 시작한다.', loseQuote: '파도가 기억을 전부 삼켰다…',
      reward: { gold: 700, gems: 26, card: 'd_memory_loss' },
      script: {
        intro: [
          { who: 'sera', text: '기억 조각이… 우리 손에서 녹아내리고 있어!' },
          { who: 'memory', text: '기억을… 삼킨다… 삼킨다…' },
          { who: 'remiel', text: '…크리처로 파도를 막는다. 세 번이면 버틸 수 있어.' },
          { who: 'narrator', text: '기억을 삼키는 파도가 밀려온다. 크리처를 3회 소환해 파도를 막아 내라.' }
        ],
        clear: [{ who: 'elis', text: '파도가 물러났습니다… 잃어버린 기억이 돌아오고 있어요.' }],
        fail: [{ who: 'elis', text: '기억이… 또 흘러가 버렸어요.' }]
      }
    },
    {
      no: 14, chapter: 4, ep: 2, title: '잊혀진 이름', stamina: 5,
      bossName: '이름을 지우는 마법사', bossImg: 'assets/cards/d_mind_storm.webp', ai: 'beginner', bossHp: 30,
      loanName: '잊혀진 이름 수호 덱', loanDeck: G2_DECK.g2_name_guard, bossDeck: G2_DECK.g2_boss_nameless,
      objective: { type: 'noHeroDamage', turns: 3, winText: '영웅 무피해 3턴!', loseText: '영웅이 기억의 공격을 받았다…' },
      setup: { myRes: { L: 1, N: 1 }, enemyField: [{ lane: 2, card: 'd_wraith', lv: 1, atk: 1, hp: 2 }], enemyRes: { D: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '네 이름도… 곧 잊히겠지.', taunt: '아직 이름이 남아 있군.',
      winQuote: '…이름을 지켰다. 서로의 이름을 불러 보자.', loseQuote: '영웅의 이름이 희미해진다…',
      reward: { gold: 760, gems: 28, card: 'd_mind_storm' },
      script: {
        intro: [
          { who: 'elis', text: '레미엘… 방금 제 이름을 뭐라고 불렀나요?' },
          { who: 'narrator', text: '…이름을 지우는 마법사가 캄캄한 안개 속에 가만히 서 있다.' },
          { who: 'penne', text: '…바보야, 이름 잃으면 끝장이야. 3턴 동안 영웅이 한 대도 맞지 마.' },
          { who: 'remiel', text: '…영웅 무피해 3턴. 서로의 이름을 지킨다.' }
        ],
        clear: [{ who: 'elis', text: '…레미엘. 방금 제 이름을 또 불러 주셨네요.' }],
        fail: [{ who: 'penne', text: '…누구냐, 너.' }]
      }
    },
    {
      no: 15, chapter: 4, ep: 3, title: '유령 해적단의 습격', stamina: 5,
      bossName: '유령 선장', bossImg: 'assets/cards/d_cursed_knight.webp', ai: 'beginner', bossHp: 30,
      loanName: '유령선 격퇴 덱', loanDeck: G2_DECK.g2_ghost_buster, bossDeck: G2_DECK.g2_boss_ghostcap,
      objective: { type: 'turnLimitWin', turns: 8, winText: '8턴 안에 유령 선장 격파!', loseText: '유령 선장이 시간을 벌었다…' },
      setup: { myRes: { G: 1, L: 1 }, enemyField: [{ lane: 2, card: 'd_ghost_pirate_silver', lv: 1, atk: 1, hp: 3 }], enemyRes: { D: 1, G: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '큭큭… 기억을 싣고 어디까지 갈 셈이냐.', taunt: '아직 이 배는 가라앉지 않는다!',
      winQuote: '…유령 선장이 사라졌다. 8턴이면 충분했어.', loseQuote: '유령 선장이 배를 몰아갔다…',
      reward: { gold: 820, gems: 30, card: 'd_cursed_knight' },
      script: {
        intro: [
          { who: 'fronda', text: '유령 선장이 직접 나섰다! 전에 싸웠던 실버보다 훨씬 독해!' },
          { who: 'rueri', text: '정의의 삼용사 루에리도 있잖아! 8턴 안에 끝내 주자고!' },
          { who: 'fronda', text: '저 녀석이 기억을 싣고 도망가지 못하게 8턴 안에 격파해야 해!' },
          { who: 'remiel', text: '…8턴 안에 유령 선장을 넘어뜨린다.' }
        ],
        clear: [{ who: 'fronda', text: '해냈어! 이걸로 유령 해적단도 끝이군!' }],
        fail: [{ who: 'fronda', text: '제기랄… 도망쳤어!' }]
      }
    },
    {
      no: 16, chapter: 4, ep: 4, title: '레미엘의 기억', stamina: 5,
      bossName: '기억의 거울', bossImg: 'assets/cards/d_mirror_naier.webp', ai: 'beginner', bossHp: 30,
      loanName: '기억을 지키는 덱', loanDeck: G2_DECK.g2_memory_shield, bossDeck: G2_DECK.g2_boss_mirror,
      objective: { type: 'protectUnit', turns: 4, name: '레미엘의 기억', winText: '레미엘의 기억을 지켜 냈다!', loseText: '레미엘의 기억이 깨졌다…' },
      setup: { myField: [{ lane: 2, card: 'l_knight', lv: 1, tag: 'protect', protected: true, name: '레미엘의 기억', hp: 6, atk: 2 }], enemyField: [{ lane: 0, card: 'd_skeleton', lv: 1, atk: 1, hp: 2 }] },
      scriptedAi: { mode: 'passive' },
      quote: '네가 잃어버린 것… 전부 여기 비치고 있다.', taunt: '거울 속 기억이 흔들린다.',
      winQuote: '…기억이 제자리로 돌아왔다. 이제 망각의 왕이 보여.', loseQuote: '거울이 깨져 기억이 흩어졌다…',
      reward: { gold: 900, gems: 32, card: 'd_mirror_naier' },
      script: {
        intro: [
          { who: 'sera', text: '레미엘… 저 거울 속에 네 기억이 들어 있어.' },
          { who: 'remiel', text: '…어릴 적 마을, 세라… 그리고 여기까지 걷던 길.' },
          { who: 'elis', text: '4턴만 거울을 지켜 내세요. 기억이 깨지기 전에.' },
          { who: 'remiel', text: '…레미엘의 기억을 지킨다.' }
        ],
        clear: [{ who: 'sera', text: '…다 돌아왔어? 다행이다, 진짜로.' }],
        fail: [{ who: 'sera', text: '레미엘! 거울에 손대지 마!' }]
      }
    },
    /* ---------- 제5장 망각의 왕좌 ---------- */
    {
      no: 17, chapter: 5, ep: 1, title: '망각의 문턱', stamina: 5,
      bossName: '망각의 문지기', bossImg: 'assets/cards/d_grave_golem.webp', ai: 'beginner', bossHp: 32,
      loanName: '망각의 문턱 덱', loanDeck: G2_DECK.g2_gate_break, bossDeck: G2_DECK.g2_boss_threshold,
      objective: { type: 'surviveTurns', turns: 8, winText: '8턴을 버텨 냈다!', loseText: '망각의 문턱에 삼켜졌다…' },
      setup: { myRes: { L: 1, D: 1 }, enemyField: [{ lane: 1, card: 'd_skeleton', lv: 1, atk: 1, hp: 2 }, { lane: 3, card: 'd_grave_warden', lv: 1, atk: 1, hp: 3 }] },
      scriptedAi: { mode: 'passive' },
      quote: '…여기가 망각의 왕좌로 가는 문터다.', taunt: '아직… 문은 닫히지 않았다.',
      winQuote: '…8턴을 버텼다. 문 너머에 왕좌가 보인다.', loseQuote: '문터의 어둠이 짙어졌다…',
      reward: { gold: 980, gems: 36, card: 'd_ghost_tracker' },
      script: {
        intro: [
          { who: 'sise', text: '망각의 왕은 해저 유적보다 더 아래에 있어. 이 문을 지나야 해.' },
          { who: 'fronda', text: '우리도 함께 갈게! 은혜는 갚아야지!' },
          { who: 'sise', text: '문지기가 버티는 동안은 들어갈 수 없어. 8턴만 버텨 주면 문이 열려!' },
          { who: 'remiel', text: '…8턴을 버틴다.' }
        ],
        clear: [{ who: 'sise', text: '문이 열렸어… 안쪽에서 망각의 왕이 기다리고 있어.' }],
        fail: [{ who: 'fronda', text: '물러서! 여기서 죽으면 안 돼!' }]
      }
    },
    {
      no: 18, chapter: 5, ep: 2, title: '심연에 물든 시세', stamina: 5,
      bossName: '심연에 물든 시세', bossImg: 'assets/cards/m_merfolk_seris.webp', ai: 'beginner', bossHp: 34,
      loanName: '인어 왕녀의 맹세 덱', loanDeck: G2_DECK.g2_seris_oath, bossDeck: G2_DECK.g2_boss_drowned,
      objective: { type: 'killTarget', target: { tag: 'fallen', name: '심연에 물든 시세' }, count: 1, winText: '물든 시세를 되돌렸다!', loseText: '시세가 심연에 잠겼다…' },
      setup: { myRes: { M: 1, L: 1 }, enemyField: [{ lane: 2, card: 'm_merfolk_seris', lv: 1, tag: 'fallen', name: '심연에 물든 시세', atk: 3, hp: 9 }], enemyRes: { M: 1, D: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '…나를… 잊어버려…', taunt: '아직… 바다가 날 부르고 있어…',
      winQuote: '…시세가 제정신을 차렸다. 고마워…', loseQuote: '시세가 심연의 물에 삼켜졌다…',
      reward: { gold: 1100, gems: 40, card: 'm_undine_aquora' },
      script: {
        intro: [
          { who: 'seris', text: '언니…! 망각의 왕이 시세를 심연의 물에 물들게 했어요.' },
          { who: 'sise', text: '…나를… 잊어버려…' },
          { who: 'seris', text: '제 맹세의 덱으로 언니를 되돌려 주세요. 저분이야말로 이 해안을 지켜 온 인어예요.' },
          { who: 'remiel', text: '…시세를 되돌린다.' }
        ],
        clear: [{ who: 'sise', text: '…고마워. 바다의 노래가 다시 들려.' }],
        fail: [{ who: 'seris', text: '언니…! 꼭 다시 돌아와야 해요.' }]
      }
    },
    {
      no: 19, chapter: 5, ep: 3, title: '망각의 왕', stamina: 5,
      bossName: '망각의 왕', bossImg: 'assets/cards/d_abyss_overlord.webp', ai: 'beginner', bossHp: 32,
      loanName: '전원 집결의 해안 덱', loanDeck: G2_DECK.g2_all_coast, bossDeck: G2_DECK.g2_boss_oblivion,
      objective: { type: 'killTarget', target: { tag: 'oblivion', name: '망각의 왕' }, count: 1, winText: '망각의 왕 격파!', loseText: '망각의 왕의 위압에 밀렸다…' },
      setup: { myRes: { L: 1, D: 1, G: 1 }, enemyField: [{ lane: 2, card: 'd_abyss_overlord', lv: 1, tag: 'oblivion', name: '망각의 왕', atk: 5, hp: 10 }], enemyRes: { D: 2, L: 1, G: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '기억이란… 잊히기 위해 생겨난 것이다.', taunt: '하! 겨우 이 정도인가!',
      winQuote: '…망각의 왕이 무너졌다. 해안이 빛을 되찾는다.', loseQuote: '망각의 왕의 그림자가 짙어졌다…',
      reward: { gold: 1300, gems: 50, card: 'd_abyss_soulking' },
      script: {
        intro: [
          { who: 'oblivion', text: '기억이란… 잊히기 위해 생겨난 것이다. 이 해안의 모든 이름을 지워 주지.' },
          { who: 'seris', text: '시세를 돌려놓은 것만으로는 부족해요. 저자가 왕좌에 앉아 있는 한 또 누군가의 기억이 사라져요.' },
          { who: 'fronda', text: '온 해안의 친구들이 모였다! 이번엔 우리가 한 번에 부숴 버리자!' },
          { who: 'remiel', text: '…망각의 왕을 격파한다.' }
        ],
        clear: [{ who: 'oblivion', text: '…이것이… 기억의 힘인가.' }],
        fail: [{ who: 'elis', text: '아직… 아직 버틸 수 있습니다!' }]
      }
    },
    {
      no: 20, chapter: 5, ep: 4, title: '기억이 돌아오는 아침', stamina: 5,
      bossName: '망각의 왕좌', bossImg: 'assets/bg/portraits/boss36.webp', ai: 'beginner', bossHp: 20,
      loanName: '기억을 되찾는 덱', loanDeck: G2_DECK.g2_recall_memory, bossDeck: G2_DECK.g2_boss_throne,
      objective: null,
      setup: { myRes: { G: 1, L: 1, N: 1 } },
      quote: '…왕좌가 빛나고 있어. 여기서 끝내자.', taunt: '기억이 돌아오는 아침이 밝아 온다.',
      winQuote: '…기억이 돌아왔어. 해안에 아침이 밝았다.', loseQuote: '아침이 아직 오지 않았다…',
      reward: { gold: 1600, gems: 70, card: 'n_fog' },
      script: {
        intro: [
          { who: 'sera', text: '해가 떠… 안개가 걷히고 있어!' },
          { who: 'elis', text: '마을 사람들이… 기억을 되찾았습니다. 저기, 저를 알아보고 있어요.' },
          { who: 'remiel', text: '…에린을 조금 더 걸어 보자. 지워지지 않게.' },
          { who: 'narrator', text: '왕좌에 남은 마지막 안개를 걷어 내면, 해안에 아침이 밝는다. — G2 망각의 해안 · 완' }
        ],
        clear: [{ who: 'sera', text: '…다음 이야기도 기다리고 있는 거지? 츤.' }],
        fail: [{ who: 'sera', text: '아침은 아직이야. 다시 가자!' }]
      }
    }
  ];

  /* ---------- G2 진행도 저장 (md_g2_cleared) · 완주 보상 (md_g2_claimed) ---------- */
  const G2_KEY = 'md_g2_cleared';
  const G2_CLAIM_KEY = 'md_g2_claimed';
  const G2_FINAL_REWARD = { gold: 5000, gems: 200, packs: [{ id: 'royal', n: 1 }, { id: 'premium', n: 2 }], exp: 100 };
  function g2Cleared() {
    try { const a = Store().get(G2_KEY, []); return Array.isArray(a) ? a.slice() : []; } catch (e) { return []; }
  }
  function g2Save(list) {
    try { Store().set(G2_KEY, list.slice()); } catch (e) { }
  }
  function g2ByNo(no) { return G2_STORY.find(function (e) { return e.no === Number(no); }) || null; }
  function g2IsCleared(no) { return g2Cleared().indexOf(Number(no)) >= 0; }
  function g2EpisodeUnlocked(no) { return Number(no) === 1 || g2IsCleared(Number(no) - 1); }
  function g2Next() {
    for (let i = 0; i < G2_STORY.length; i++) { if (!g2IsCleared(G2_STORY[i].no)) return G2_STORY[i]; }
    return null;
  }
  function g2Label(ep) { return ep.chapter + '-' + ep.ep + ' ' + ep.title; }
  /* G2 해금 — G1 「파르카의 제왕」 20화 완주 또는 관리자(GM) */
  function g2SeriesUnlocked() {
    try { if (Core() && Core().isOwner && Core().isOwner()) return true; } catch (e) { }
    return g1Cleared().length >= G1_STORY.length;
  }
  function g2Claimed() {
    try { return !!Store().get(G2_CLAIM_KEY, false); } catch (e) { return false; }
  }
  /* 20화 전 화 완주 보상 — 중복 수령 차단(md_g2_claimed) */
  function g2ClaimCompletion() {
    const C = Core();
    if (!C) return { ok: false, reason: 'no_core' };
    if (g2Cleared().length < G2_STORY.length) return { ok: false, reason: 'not_cleared', cleared: g2Cleared().length };
    if (g2Claimed()) return { ok: false, reason: 'already' };
    const rw = G2_FINAL_REWARD; const rewards = [];
    try { Store().set(G2_CLAIM_KEY, true); } catch (e) { }
    if (rw.gold) { C.addGold(rw.gold); rewards.push({ txt: '💰 +' + fmt(rw.gold) + ' G' }); }
    if (rw.gems) { C.addGems(rw.gems); rewards.push({ txt: '💎 +' + rw.gems }); }
    (rw.packs || []).forEach(function (p) {
      if (C.addOwnedPack && C.addOwnedPack(p.id, p.n)) {
        const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {};
        rewards.push({ txt: '🎒 ' + (pk.short || pk.name || p.id) + ' ×' + p.n });
      }
    });
    try { C.addExp(rw.exp || 100); rewards.push({ txt: '⭐ EXP +' + (rw.exp || 100) }); } catch (e) { }
    return { ok: true, rewards: rewards };
  }
  O.G2 = {
    KEY: G2_KEY, CLAIM_KEY: G2_CLAIM_KEY, FINAL_REWARD: G2_FINAL_REWARD, TOTAL: G2_STORY.length,
    cleared: g2Cleared, save: g2Save, byNo: g2ByNo, isCleared: g2IsCleared, unlocked: g2EpisodeUnlocked,
    next: g2Next, label: g2Label, CHAPTERS: G2_CHAPTERS, seriesUnlocked: g2SeriesUnlocked,
    claimed: g2Claimed, claimCompletion: g2ClaimCompletion
  };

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

  function charImgHTML(who, chars) {
    const map = chars || G1_CHARS;
    const ch = map[who] || map.narrator || G1_CHARS.narrator;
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
    if (!g1Unlocked(no) && !mapGM()) { toast('이전 화를 먼저 클리어해야 해금됩니다'); return false; }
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
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: '레미엘', deck: loan.slice(), deckName: ep.loanName, heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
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
        /* v94: 🔁 GM 연속 자동 — 승리 시 다음 화 자동 진입 (20화 완주 시 정지) */
        if (next) autoContinue({ mode: 'g1', label: 'G1 ' + g1Label(next) + ' 「' + next.title + '」 자동 진입', delay: 1500, run: function () { return startG1Battle(next.no); } });
        else autoStop('🔁 연속 자동 정지 — 📖 G1 파르카의 제왕 20화 완주!');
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
        /* v94: 🔁 GM 연속 자동 — 패배 시 정지 */
        autoStop('🔁 연속 자동 정지 — 📖 G1 ' + no + '화 패배');
      }
    } catch (e) {
      console.error('finishG1Battle error', e);
      try { Packs().showResult({ win: !!win, title: win ? 'VICTORY' : 'DEFEAT', sub: '결과 처리 중 오류', rewards: [], buttons: [{ label: '스토리 목록', cls: 'lg', onClick: function () { questView = 'g1'; UI().show('story'); } }] }); } catch (e2) { }
    }
  }
  /* ---------- G2 대화 연출 (초상 + 말풍선 + 스킵 + 조력자 대여 덱) · v75 ---------- */
  let dlg2 = null;   /* { no, step } */
  function openG2Episode(no) {
    const ep = g2ByNo(no); if (!ep) return false;
    if (!g2SeriesUnlocked()) { toast('G1 「파르카의 제왕」 20화를 완주하면 해금됩니다'); return false; }
    if (!g2EpisodeUnlocked(no) && !mapGM()) { toast('이전 화를 먼저 클리어해야 해금됩니다'); return false; }
    dlg2 = { no: ep.no, step: 0 };
    const lines = (ep.script && ep.script.intro) ? ep.script.intro : [];
    if (!lines.length) { dlg2 = null; return Quest.startG2Battle(no); }
    UI().modal('<div class="orig-g1-dlg" id="orig-g2-dialog"></div>', {
      cls: 'orig-g1-dialog-modal', backdropClose: false,
      onMount: function (m) {
        const root = m.querySelector('#orig-g2-dialog'); if (!root) return;
        root.onclick = function (e) {
          const b = e.target.closest ? e.target.closest('button') : null;
          if (!b) return;
          if (b.id === 'orig-g2-dlg-skip') { clickSfx(); const n = dlg2 ? dlg2.no : ep.no; dlg2 = null; UI().closeModal(); Quest.startG2Battle(n); return; }
          if (b.id === 'orig-g2-dlg-next') {
            clickSfx();
            const n = dlg2 ? dlg2.no : ep.no; const e2 = g2ByNo(n); const total = (e2.script && e2.script.intro) ? e2.script.intro.length : 0;
            if (dlg2 && dlg2.step + 1 < total) { dlg2.step += 1; renderG2Dialog(); }
            else { dlg2 = null; UI().closeModal(); Quest.startG2Battle(n); }
          }
        };
        renderG2Dialog();
      }
    });
    return true;
  }
  function renderG2Dialog() {
    const root = document.getElementById('orig-g2-dialog'); if (!root || !dlg2) return;
    const ep = g2ByNo(dlg2.no); if (!ep) return;
    const lines = (ep.script && ep.script.intro) ? ep.script.intro : [];
    const step = Math.max(0, Math.min(lines.length - 1, dlg2.step));
    const ln = lines[step] || { who: 'narrator', text: '' };
    const ch = G2_CHARS[ln.who] || G2_CHARS.narrator;
    const last = step >= lines.length - 1;
    const deck = (ep.loanDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    const deckHTML = deck.map(function (id) {
      const c = MD.CARD[id]; if (!c) return '';
      const path = c.art || ('assets/cards/' + id + '.webp');
      return '<div class="orig-g1-dlg-deck-card orig-g2-dlg-deck-card" data-card-id="' + esc(id) + '" data-attr="' + esc(c.attr) + '"><img src="' + MD.Art.cardUrl(id) + '" data-art-path="' + esc(path) + '" alt="' + esc(c.name) + '"><span>' + esc(c.name) + '</span></div>';
    }).join('');
    root.dataset.ep = String(ep.no); root.dataset.step = String(step); root.dataset.total = String(lines.length); root.dataset.who = ln.who || ''; root.dataset.series = 'g2';
    root.innerHTML =
      '<div class="orig-g1-dlg-top">' +
        '<span class="orig-g1-dlg-ch">G2 · ' + esc(G2_CHAPTERS[ep.chapter] || '') + ' · ' + ep.chapter + '-' + ep.ep + '</span>' +
        '<span class="orig-g1-dlg-step" id="orig-g2-dlg-step">' + (step + 1) + ' / ' + lines.length + '</span>' +
      '</div>' +
      '<div class="orig-g1-dlg-scene">' +
        '<div class="orig-g1-dlg-portrait' + (ln.who === 'narrator' ? ' narr' : '') + '" id="orig-g2-dlg-portrait">' + charImgHTML(ln.who, G2_CHARS) + '</div>' +
        '<div class="orig-g1-dlg-say">' +
          '<span class="orig-g1-dlg-name" id="orig-g2-dlg-name">' + esc(ch.name) + '</span>' +
          '<div class="orig-g1-dlg-bubble" id="orig-g2-dlg-text">' + esc(ln.text || '') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="orig-g1-dlg-deck" id="orig-g2-dlg-deck">' +
        '<div class="orig-g1-dlg-deck-head"><b>🎴 조력자 대여 덱</b><span class="orig-g1-dlg-deck-name" id="orig-g2-dlg-deck-name">' + esc(ep.loanName || '대여 덱') + ' · ' + deck.length + '장</span><span class="orig-g1-dlg-objwrap" id="orig-g2-dlg-objective">' + objectiveChip(ep.objective) + '</span></div>' +
        '<div class="orig-g1-dlg-deck-grid">' + deckHTML + '</div>' +
        '<div class="orig-g1-dlg-deck-note">💡 내 덱 선택 없이 이 대여 덱으로 바로 도전합니다. ' + esc(ep.title) + ' — ' + esc(ep.bossName) + '</div>' +
      '</div>' +
      '<div class="orig-g1-dlg-actions">' +
        '<button type="button" class="btn ghost" id="orig-g2-dlg-skip">건너뛰기</button>' +
        '<button type="button" class="btn" id="orig-g2-dlg-next">' + (last ? '⚔ 전투 시작' : '다음 ▶') + '</button>' +
      '</div>';
  }

  function startG2Battle(no) {
    const ep = g2ByNo(no); if (!ep) return false;
    const C = Core(), E2 = E();
    if (!C || !E2) return false;
    if (!g2SeriesUnlocked()) { toast('G1 「파르카의 제왕」 20화를 완주하면 해금됩니다'); return false; }
    const cost = ep.stamina || 5;
    const st = Stamina.spend(cost);
    if (!st.ok) { toast('스태미나가 부족합니다 (필요 ⚡' + cost + ' — 현재 ' + st.cur + ')'); openStaminaModal(); return false; }
    const loan = (ep.loanDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    const boss = (ep.bossDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    if (loan.length !== 12 || boss.length !== 12) { toast('스테이지 덱 데이터 오류'); return false; }
    const stage = { no: ep.no, title: ep.title, bossName: ep.bossName, bossImg: ep.bossImg, quote: ep.quote, taunt: ep.taunt, passiveText: '' };
    const meta = { g2: true, g1: false, epNo: ep.no, chapter: ep.chapter, stage: stage, aiLevel: ep.ai, objective: ep.objective || null, setup: ep.setup || null, scriptedAi: ep.scriptedAi || null, dayEffect: null, loan: true, deckRef: 'loan', deckCards: loan.slice() };
    let state;
    try {
      state = E2.newGame({
        seed: rnd(1e9) + 1, mode: 'story', meta: meta,
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: '레미엘', deck: loan.slice(), deckName: ep.loanName, heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
        p1: { uid: 'g2boss' + ep.no, name: ep.bossName, heroImg: ep.bossImg, heroName: G2_CHAPTERS[ep.chapter] || ep.title, deck: boss.slice(), deckName: '보스 덱', isAI: true, ai: ep.ai, bossHp: ep.bossHp || 25 }
      });
    } catch (e) { console.error('g2 newGame', e); toast('전투를 시작할 수 없습니다'); return false; }
    MD.Battle.start({
      state: state, myIdx: 0, mode: 'story', meta: meta,
      onFinish: function (win, s) { finishG2Battle(ep.no, win, s); },
      onForfeit: function () { }
    });
    return true;
  }

  function finishG2Battle(no, win, s) {
    try {
      const ep = g2ByNo(no); if (!ep) return;
      const C = Core();
      const rw = ep.reward || { gold: 240, gems: 12 };
      const failLn = (ep.script && ep.script.fail && ep.script.fail[0]) || null;
      const clearLn = (ep.script && ep.script.clear && ep.script.clear[0]) || null;
      if (win) {
        const first = !g2IsCleared(no);
        const rewards = [];
        if (first) {
          const list = g2Cleared(); if (list.indexOf(no) < 0) list.push(no); g2Save(list);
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
        const next = g2ByNo(no + 1);
        const buttons = [];
        if (next) buttons.push({ label: '▶ 다음 화 — ' + g2Label(next), cls: 'lg', onClick: function () { questView = 'g2'; UI().show('story'); setTimeout(function () { Quest.openG2Episode(next.no); }, 140); } });
        if (!next && !g2Claimed() && g2Cleared().length >= G2_STORY.length) {
          buttons.push({ label: '🏆 G2 20화 완주 보상 받기', cls: 'lg', onClick: function () { questView = 'g2'; Quest.claimG2(); } });
        }
        buttons.push({ label: '스토리 목록', cls: (next || !buttons.length) ? '' : 'lg', onClick: function () { questView = 'g2'; UI().show('story'); } });
        buttons.push({ label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; UI().show('story'); } });
        const objTxt = (ep.objective && s && (s.winReason === 'objective' || s.winReason === 'turnLimit' || s.winReason === 'hp')) ? ('🎯 ' + (s.winReason === 'objective' ? (ep.objective.winText || '특수 조건 달성!') : '전투 승리!') + ' · ') : '';
        Packs().showResult({
          win: true, title: 'VICTORY',
          sub: objTxt + '“' + ep.winQuote + '” — ' + ep.bossName + ' 격파!' + (first && next ? ' · 🔓 ' + next.chapter + '-' + next.ep + ' 「' + next.title + '」 해금!' : '') + (first && !next ? ' · 🏆 G2 「망각의 해안」 20화 완주! 완주 보상을 받으세요!' : ''),
          rewards: rewards, buttons: buttons
        });
        if (clearLn) {
          const ch = G2_CHARS[clearLn.who] || G2_CHARS.narrator;
          setTimeout(function () { toast('💬 ' + ch.name + ': ' + clearLn.text, 3200); }, 650);
        }
        if (first && next) setTimeout(function () { toast('🔓 ' + next.chapter + '-' + next.ep + ' 「' + next.title + '」 해금!', 3000); }, 420);
        /* v94: 🔁 GM 연속 자동 — 승리 시 다음 화 자동 진입 (20화 완주 시 정지) */
        if (next) autoContinue({ mode: 'g2', label: 'G2 ' + g2Label(next) + ' 「' + next.title + '」 자동 진입', delay: 1500, run: function () { return startG2Battle(next.no); } });
        else autoStop('🔁 연속 자동 정지 — 📖 G2 망각의 해안 20화 완주!');
      } else {
        const objFail = ep.objective && s && (s.winReason === 'objectiveFail' || s.winReason === 'turnLimit');
        Packs().showResult({
          win: false, title: 'DEFEAT',
          sub: (objFail ? '🎯 ' + (ep.objective.loseText || '특수 조건 실패…') + ' · ' : '') + '“' + ep.loseQuote + '” — ' + ep.bossName + '에게 패배했습니다',
          rewards: [{ txt: failLn ? ('💬 ' + ((G2_CHARS[failLn.who] || G2_CHARS.narrator).name) + ': ' + failLn.text) : '💬 다시 한 번 도전해 보자.' }],
          buttons: [
            { label: '다시 도전', cls: 'lg', onClick: function () { questView = 'g2'; Quest.startG2Battle(no); } },
            { label: '스토리 목록', cls: 'ghost', onClick: function () { questView = 'g2'; UI().show('story'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; UI().show('story'); } }
          ]
        });
        /* v94: 🔁 GM 연속 자동 — 패배 시 정지 */
        autoStop('🔁 연속 자동 정지 — 📖 G2 ' + no + '화 패배');
      }
    } catch (e) {
      console.error('finishG2Battle error', e);
      try { Packs().showResult({ win: !!win, title: win ? 'VICTORY' : 'DEFEAT', sub: '결과 처리 중 오류', rewards: [], buttons: [{ label: '스토리 목록', cls: 'lg', onClick: function () { questView = 'g2'; UI().show('story'); } }] }); } catch (e2) { }
    }
  }

  /* G2 완주 보상 수령 — 결과 화면 표시 (중복 차단) */
  function claimG2AndShow() {
    const r = g2ClaimCompletion();
    if (!r.ok) {
      toast(r.reason === 'already' ? '이미 G2 완주 보상을 받았습니다' : '아직 20화를 모두 클리어하지 않았습니다');
      return r;
    }
    Packs().showResult({
      win: true, title: 'G2 COMPLETE',
      sub: '🏆 G2 「망각의 해안」 20화 완주! 망각의 안개가 걷히고 해안에 기억이 돌아왔습니다.',
      rewards: r.rewards,
      buttons: [
        { label: 'G2 스토리 목록', cls: 'lg', onClick: function () { questView = 'g2'; if (MD.UI.current === 'story') renderStoryTab(); else MD.UI.show('story'); } },
        { label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; if (MD.UI.current === 'story') renderStoryTab(); else MD.UI.show('story'); } }
      ]
    });
    return r;
  }

  function g2EpCardHTML(ep, opts) {
    opts = opts || {};
    const cleared = g2IsCleared(ep.no);
    const unlocked = g2EpisodeUnlocked(ep.no);
    const isNext = opts.isNext;
    const cls = 'orig-g2-ep' + (cleared ? ' cleared' : '') + (unlocked ? '' : ' locked') + (isNext ? ' next-target' : '');
    const stTxt = !unlocked ? '🔒' : (cleared ? '✔ 클리어' : (isNext ? '▶ 지금 진행' : '도전'));
    const rw = ep.reward || {};
    return '<div class="' + cls + '" data-g2-no="' + ep.no + '" data-state="' + (!unlocked ? 'locked' : (cleared ? 'cleared' : (isNext ? 'next' : 'open'))) + '" role="button" tabindex="0">' +
      '<div class="orig-g2-ep-thumb"><img src="' + MD.Art.url(ep.bossImg) + '" data-art-path="' + esc(ep.bossImg) + '" alt=""></div>' +
      '<div class="orig-g2-ep-body">' +
        '<div class="orig-g2-ep-no">' + ep.chapter + '-' + ep.ep + (isNext ? ' <span class="orig-g2-badge next">▶ 지금 진행할 화</span>' : '') + (cleared ? ' <span class="orig-g2-badge ok">✔ 클리어</span>' : '') + (!unlocked ? ' <span class="orig-g2-badge no">🔒 이전 화 클리어 필요</span>' : '') + '</div>' +
        '<div class="orig-g2-ep-title">' + esc(ep.title) + '</div>' +
        '<div class="orig-g2-ep-desc">' + esc(ep.bossName) + ' · 🎴 ' + esc(ep.loanName || '대여 덱') + '</div>' +
        '<div class="orig-g2-ep-chips">' + objectiveChip(ep.objective) + '<span class="orig-g2-rw">💰 ' + fmt(rw.gold || 0) + ' · 💎 ' + (rw.gems || 0) + (rw.card && MD.CARD[rw.card] ? (' · 🃏 ' + esc(MD.CARD[rw.card].name)) : '') + '</span></div>' +
      '</div>' +
      '<span class="orig-g2-ep-go">' + stTxt + '</span>' +
    '</div>';
  }

  function renderG2List(el) {
    const unlockedSeries = g2SeriesUnlocked();
    const cleared = g2Cleared().length;
    const nextEp = g2Next();
    const claimed = g2Claimed();
    const fr = G2_FINAL_REWARD;
    const frTxt = '💰 ' + fmt(fr.gold) + ' G · 💎 ' + fr.gems + ' · ' + fr.packs.map(function (p) { const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {}; return (pk.short || p.id) + ' ×' + p.n; }).join(' · ');
    const chapters = [1, 2, 3, 4, 5];
    const mapView = unlockedSeries && mapMode('g2') === 'map';   /* v106: 기본값 🗺️ 지도 */
    let html = '<div class="orig-quest' + (mapView ? ' orig-mapview' : '') + '" id="orig-g2-list" data-view="g2" data-mode="' + (!unlockedSeries ? 'locked' : (mapView ? 'map' : 'list')) + '" data-cleared="' + cleared + '" data-unlocked="' + (unlockedSeries ? '1' : '0') + '" data-claimed="' + (claimed ? '1' : '0') + '">' +
      '<header class="orig-q-head orig-q-subhead">' +
        '<button type="button" class="orig-q-back" data-qback="hub" aria-label="퀘스트 허브로">◀</button>' +
        '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">STORY MODE · 원작 스토리 G2</div><h1 class="orig-q-title">G2 망각의 해안</h1></div>' +
        hubStaminaHTML() +
      '</header>';
    if (!unlockedSeries) {
      html += '<div class="orig-g2-lockbox" id="orig-g2-locked"><b>🔒 G1 「파르카의 제왕」 20화 완주 시 해금</b><span>현재 G1 ' + g1Cleared().length + '/20 클리어 — G2는 G1의 이야기를 이어갑니다.</span></div>';
    } else {
      html += mapToggleHTML('g2');
      html += '<div class="orig-q-prog"><span>진행도 <b>' + cleared + '/20</b> 화</span><span class="orig-q-prog-bar"><i style="width:' + Math.round(cleared / 20 * 100) + '%"></i></span></div>';
      if (nextEp) {
        html += '<div class="orig-g2-next" id="orig-g2-next" data-g2-next="' + nextEp.no + '" role="button" tabindex="0">' +
          '<div class="orig-g2-next-txt"><span class="orig-g2-next-lb">▶ 다음 진행 화 · ' + nextEp.chapter + '-' + nextEp.ep + '</span><b>' + esc(nextEp.title) + '</b><span>' + esc(nextEp.bossName) + ' · 🎴 ' + esc(nextEp.loanName) + ' · ⚡' + (nextEp.stamina || 5) + '</span></div>' +
          '<span class="orig-g2-next-go">대화 시작 ▶</span>' +
        '</div>';
      } else {
        html += '<div class="orig-g2-next done" id="orig-g2-next"><div class="orig-g2-next-txt"><span class="orig-g2-next-lb">🏆 G2 완주</span><b>망각의 해안 — 20화 클리어!</b><span>해안에 기억이 돌아왔습니다. 완주 보상을 챙기세요.</span></div></div>';
      }
      if (cleared >= 20 && !claimed) {
        html += '<div class="orig-g2-final ready" id="orig-g2-final" data-claimed="0"><div class="orig-g2-final-txt"><span class="orig-g2-final-lb">🏆 G2 20화 완주 보상</span><b>' + esc(frTxt) + '</b></div><button type="button" class="orig-g2-claimbtn" id="orig-g2-claim">🏆 받기 ▶</button></div>';
      } else if (cleared >= 20 && claimed) {
        html += '<div class="orig-g2-final done" id="orig-g2-final" data-claimed="1"><div class="orig-g2-final-txt"><span class="orig-g2-final-lb">🏆 G2 20화 완주 보상</span><b>✔ 완주 보상 수령 완료</b></div></div>';
      } else if (!mapView) {
        html += '<div class="orig-g2-final pending" id="orig-g2-final" data-claimed="0"><div class="orig-g2-final-txt"><span class="orig-g2-final-lb">🏆 G2 20화 완주 보상</span><b>' + esc(frTxt) + '</b><span>남은 화 ' + (20 - cleared) + ' — 20화 전 화 클리어 시 수령</span></div></div>';
      }
      if (mapView) {
        html += mapBoxHTML('g2');
      } else {
        chapters.forEach(function (ch) {
          const eps = G2_STORY.filter(function (e) { return e.chapter === ch; });
          const cc = eps.filter(function (e) { return g2IsCleared(e.no); }).length;
          html += '<section class="orig-g2-chapter" data-chapter="' + ch + '">' +
            '<div class="orig-g2-ch-head"><b>' + esc(G2_CHAPTERS[ch]) + '</b><span>' + cc + '/' + eps.length + '</span></div>' +
            '<div class="orig-g2-ep-list">' + eps.map(function (e) { return g2EpCardHTML(e, { isNext: nextEp && nextEp.no === e.no }); }).join('') + '</div>' +
          '</section>';
        });
      }
    }
    html += '</div>';
    el.innerHTML = html;
    if (mapView) mapMount(el, 'g2');
    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-qback],[data-qstamina],[data-map-mode],[data-g2-no],#orig-g2-next,#orig-g2-claim') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.qstamina) { openStaminaModal(); return; }
      if (t.dataset.qback === 'hub') { questView = 'hub'; renderStoryTab(); return; }
      if (t.dataset.mapMode) { setMapMode('g2', t.dataset.mapMode); renderStoryTab(); return; }
      if (t.id === 'orig-g2-claim') { claimG2AndShow(); return; }
      const isNode = !!(t.classList && t.classList.contains('map-node'));
      let no = null;
      if (t.getAttribute('data-g2-no')) no = Number(t.getAttribute('data-g2-no'));
      else if (t.id === 'orig-g2-next' && t.dataset.g2Next) no = Number(t.dataset.g2Next);
      if (!no) return;
      if (isNode || (unlockedSeries && mapMode('g2') === 'map' && t.id === 'orig-g2-next')) { mapWalkThen(el, 'g2', no, function () { openG2Episode(no); }); return; }
      openG2Episode(no);
    };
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
        if (!c || c.storyOnly || c.attendanceOnly || c.forgeOnly || c.eventOnly || c.arenaOnly || c.endgameOnly) return false;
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
      const pool = MD.CARDS.filter(function (c) { return !c.storyOnly && !c.attendanceOnly && !c.forgeOnly && !c.eventOnly && !c.arenaOnly && !c.endgameOnly && tiers.indexOf(c.rarity) >= 0; });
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
          p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: S.board.slice(), deckName: '드래프트 덱', heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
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
            /* v96: 🔁 GM 연속 자동 — 랜덤 드래프트 챌린지 승리 시 다음 스테이지 자동 도전 */
            autoContinue({ mode: 'draft', label: '🎲 드래프트 ' + def.name + ' ' + (nextStage + 1) + '/' + def.stages + ' 스테이지 자동 도전', delay: 1500, run: function () { S.stage = nextStage; return Draft.battleAt(S.stage); } });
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
          /* v96: 🔁 GM 연속 자동 — 랜덤 드래프트 챌린지 완주 시 정지 */
          autoStop('🔁 연속 자동 정지 — 🎲 랜덤 드래프트 챌린지 ' + def.name + ' 완주! (' + def.stages + '연전 돌파)');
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
          /* v96: 🔁 GM 연속 자동 — 패배 시 정지 */
          autoStop('🔁 연속 자동 정지 — 🎲 드래프트 챌린지 ' + def.name + ' ' + (S.stage + 1) + '/' + def.stages + ' 패배');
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
      const pool = MD.CARDS.filter(function (c) { return c && !c.storyOnly && !c.attendanceOnly && !c.forgeOnly && !c.eventOnly && !c.arenaOnly && !c.endgameOnly && c.attr === theme.attr; });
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
          p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: deck.cards.slice(), deckName: deck.name, heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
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
            /* v96: 🔁 GM 연속 자동 — 오늘의 미션 승리 시 다음 스테이지 자동 도전 */
            autoContinue({ mode: 'daily', label: '📅 오늘의 미션 ' + def.name + ' ' + (nextStage + 1) + '/' + def.stages + ' 스테이지 자동 도전', delay: 1500, run: function () { S.stage = nextStage; return Daily.battleAt(S.stage); } });
            return;
          }
          const rewards = []; const already = this.isCleared(S.diff);
          if (!already) {
            if (def.gold) { C.addGold(def.gold); rewards.push({ txt: '💰 +' + fmt(def.gold) + ' G' }); }
            if (def.gems) { C.addGems(def.gems); rewards.push({ txt: '💎 +' + def.gems }); }
            if (def.card) {
              const tiers = ['epic', 'legend'];
              const pool = MD.CARDS.filter(function (c) { return !c.storyOnly && !c.attendanceOnly && !c.forgeOnly && !c.eventOnly && !c.arenaOnly && !c.endgameOnly && tiers.indexOf(c.rarity) >= 0; });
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
          /* v96: 🔁 GM 연속 자동 — 오늘의 미션 완주 시 정지 */
          autoStop('🔁 연속 자동 정지 — 📅 오늘의 미션 ' + def.name + ' 완주! (' + def.stages + '연전 돌파)');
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
          /* v96: 🔁 GM 연속 자동 — 패배 시 정지 */
          autoStop('🔁 연속 자동 정지 — 📅 오늘의 미션 ' + def.name + ' ' + (S.stage + 1) + '/' + def.stages + ' 패배');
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
    const g2Open = g2SeriesUnlocked();
    const clearedG2 = g2Cleared().length;
    const nextEp2 = g2Next();
    const g2HeroCard = (MD.CARD && MD.CARD['m_merfolk_sise']) ? MD.CARD['m_merfolk_sise'] : null;
    const g2Hero = g2HeroCard ? MD.Art.cardUrl('m_merfolk_sise') : MD.Art.url('assets/bg/bg_lobby.webp');
    const g2HeroPath = g2HeroCard ? (g2HeroCard.art || 'assets/cards/m_merfolk_sise.webp') : 'assets/bg/bg_lobby.webp';
    const g2Sub = !g2Open ? ('20화 · 5챕터 · 🔒 G1 완주 해금 (' + clearedG1 + '/20)') : ('20화 · 5챕터 · ' + clearedG2 + '/20 클리어' + (nextEp2 ? (' · 다음: ' + nextEp2.chapter + '-' + nextEp2.ep + ' ' + nextEp2.title) : ' · 🏆 전 화 클리어!'));
    /* v109: ⚔️ G3 「천년전쟁」 · ✨ G4 「빛과 어둠」 — 각 10화(5챕터 × 2화) 풀 스토리 허브 카드 요약 (G1·G2·G5·G6 와 동일 구조) */
    const g3Open = g3SeriesUnlocked();
    const clearedG3 = g3Cleared().length;
    const nextEp3 = g3Next();
    const g3ArtCard = (MD.CARD && MD.CARD['g_warlord']) ? MD.CARD['g_warlord'] : null;
    const g3Hero = g3ArtCard ? MD.Art.cardUrl('g_warlord') : MD.Art.url('assets/cards/g_warlord.webp');
    const g3HeroPath = g3ArtCard ? (g3ArtCard.art || 'assets/cards/g_warlord.webp') : 'assets/cards/g_warlord.webp';
    const g3Sub = !g3Open ? ('10화 · 5챕터 · 🔒 G2 완주 해금 (' + clearedG2 + '/20)') : ('10화 · 5챕터 · ' + clearedG3 + '/10 클리어' + (nextEp3 ? (' · 다음: ' + nextEp3.chapter + '-' + nextEp3.ep + ' ' + nextEp3.title) : ' · 🏆 전 화 클리어!'));
    const g4Open = g4SeriesUnlocked();
    const clearedG4 = g4Cleared().length;
    const nextEp4 = g4Next();
    const g4ArtCard = (MD.CARD && MD.CARD['l_radiant_ward_knight']) ? MD.CARD['l_radiant_ward_knight'] : null;
    const g4Hero = g4ArtCard ? MD.Art.cardUrl('l_radiant_ward_knight') : MD.Art.url('assets/cards/l_radiant_ward_knight.webp');
    const g4HeroPath = g4ArtCard ? (g4ArtCard.art || 'assets/cards/l_radiant_ward_knight.webp') : 'assets/cards/l_radiant_ward_knight.webp';
    const g4Sub = !g4Open ? ('10화 · 5챕터 · 🔒 G3 완주 해금 (' + clearedG3 + '/10)') : ('10화 · 5챕터 · ' + clearedG4 + '/10 클리어' + (nextEp4 ? (' · 다음: ' + nextEp4.chapter + '-' + nextEp4.ep + ' ' + nextEp4.title) : ' · 🏆 전 화 클리어!'));
    /* v107: 🏜️ G5 「마법의 사막」 · 🖤 G6 「칠흑의 제국」 — 허브 스토리 카드 요약 */
    const g5Open = g5SeriesUnlocked();
    const clearedG5 = g5Cleared().length;
    const nextEp5 = g5Next();
    const g5ArtCard = (MD.CARD && MD.CARD['g_gilded_lion']) ? MD.CARD['g_gilded_lion'] : null;
    const g5Hero = g5ArtCard ? MD.Art.cardUrl('g_gilded_lion') : MD.Art.url('assets/cards/g_gilded_lion.webp');
    const g5HeroPath = g5ArtCard ? (g5ArtCard.art || 'assets/cards/g_gilded_lion.webp') : 'assets/cards/g_gilded_lion.webp';
    const g5Sub = !g5Open ? ('10화 · 5챕터 · 🔒 G4 완주 또는 G2 완주 해금 (' + clearedG2 + '/20)') : ('10화 · 5챕터 · ' + clearedG5 + '/10 클리어' + (nextEp5 ? (' · 다음: ' + nextEp5.chapter + '-' + nextEp5.ep + ' ' + nextEp5.title) : ' · 🏆 전 화 클리어!'));
    const g6Open = g6SeriesUnlocked();
    const clearedG6 = g6Cleared().length;
    const nextEp6 = g6Next();
    const g6ArtCard = (MD.CARD && MD.CARD['b_avis']) ? MD.CARD['b_avis'] : null;
    const g6Hero = g6ArtCard ? MD.Art.cardUrl('b_avis') : MD.Art.url('assets/cards/b_avis.webp');
    const g6HeroPath = g6ArtCard ? (g6ArtCard.art || 'assets/cards/b_avis.webp') : 'assets/cards/b_avis.webp';
    const g6Sub = !g6Open ? ('10화 · 5챕터 · 🔒 G5 완주 해금 (' + clearedG5 + '/10)') : ('10화 · 5챕터 · ' + clearedG6 + '/10 클리어' + (nextEp6 ? (' · 다음: ' + nextEp6.chapter + '-' + nextEp6.ep + ' ' + nextEp6.title) : ' · 🏆 전 화 클리어!'));
    /* v89: 🗼 내 덱 도전 — 무한의 탑 (내 덱 전용 엔드게임 · 이후 v90~v92 에서 확장) */
    const EG = (MD.Orig && MD.Orig.Endgame && MD.Orig.Endgame.Tower) ? MD.Orig.Endgame : null;
    const twSum = EG ? EG.Tower.summary() : { floor: 1, best: 0, rule: { id: 'normal', icon: '🗼', name: '일반층' } };
    const twRule = twSum.rule || { id: 'normal', icon: '🗼', name: '일반층' };
    const twArtCard = (MD.CARD && MD.CARD['g_barbarian_watchtower']) ? MD.CARD['g_barbarian_watchtower'] : null;
    const twHero = twArtCard ? MD.Art.cardUrl('g_barbarian_watchtower') : MD.Art.url('assets/cards/g_barbarian_watchtower.webp');
    const twHeroPath = twArtCard ? (twArtCard.art || 'assets/cards/g_barbarian_watchtower.webp') : 'assets/cards/g_barbarian_watchtower.webp';
    /* v93: 🏆 내 덱 도전 4종 모드 전용 신화 카드 상태 (허브 부제 앞머리 — 잘리지 않게 최우선 노출) */
    const egCardTag = function (role) {
      try {
        const info = (MD.Orig && MD.Orig.Endgame && MD.Orig.Endgame.cardInfo) ? MD.Orig.Endgame.cardInfo(role) : null;
        if (!info) return '';
        if (info.owned) return '✔ 전용 카드 보유 · ';
        if (info.claimable) return '🏅 전용 카드 획득 가능 · ';
      } catch (e) { }
      return '🃏 전용 카드 · ';
    };
    const egCardMeta = function (role) {
      try {
        const info = (MD.Orig && MD.Orig.Endgame && MD.Orig.Endgame.cardInfo) ? MD.Orig.Endgame.cardInfo(role) : null;
        if (!info) return '';
        return ' data-card-id="' + esc(info.id) + '" data-card-owned="' + (info.owned ? '1' : '0') + '" data-card-claimable="' + (info.claimable ? '1' : '0') + '"';
      } catch (e) { return ''; }
    };
    const twCardTag = egCardTag('tower');
    /* v99: 🎫 내 덱 도전 4종 일일 도전 횟수 컴팩트 배지 — 일반 🎫 N/M(0회 붉게) · GM ∞ 무제한 */
    const dlBadge = function (mode) {
      try {
        const dl = (MD.Orig && MD.Orig.Endgame && MD.Orig.Endgame.DailyLimit) ? MD.Orig.Endgame.DailyLimit : null;
        return (dl && dl.badgeHTML) ? dl.badgeHTML(mode) : '';
      } catch (e) { return ''; }
    };
    const twSub = twCardTag + '최고 ' + twSum.best + '층 · 도전 ' + twSum.floor + '층 · ' + twRule.icon + ' ' + twRule.name;
    /* v90: ⚔️ 에린 로그라이크 원정 — 허브 슬림 카드 요약 (무한의 탑 바로 아래) */
    const exMod = (MD.Orig && MD.Orig.Endgame && MD.Orig.Endgame.Expedition) ? MD.Orig.Endgame.Expedition : null;
    const exSum = exMod ? exMod.summary() : { best: 0, clears: 0, inProgress: false, stage: 1, relicCount: 0, pending: false };
    const exArtCard = (MD.CARD && MD.CARD['n_elf_ranger']) ? MD.CARD['n_elf_ranger'] : null;
    const exHero = exArtCard ? MD.Art.cardUrl('n_elf_ranger') : MD.Art.url('assets/cards/n_elf_ranger.webp');
    const exHeroPath = exArtCard ? (exArtCard.art || 'assets/cards/n_elf_ranger.webp') : 'assets/cards/n_elf_ranger.webp';
    const exSub = egCardTag('expedition') + '최고 ' + exSum.best + '/10전 · ' + (exSum.inProgress ? ('진행 중 ' + exSum.stage + '전' + (exSum.relicCount ? (' · 유물 ' + exSum.relicCount + '개') : '')) : '새 원정');
    /* v91: 👹 주간 거대 보스 — 허브 슬림 카드 요약 (에린 로그라이크 원정 바로 아래) */
    const rdMod = (MD.Orig && MD.Orig.Endgame && MD.Orig.Endgame.Raid) ? MD.Orig.Endgame.Raid : null;
    const rdSum = rdMod ? rdMod.summary() : { weekId: '', best: 0, attempts: 0, remainingMs: 0, boss: { id: 'flame_dragon', icon: '👹', name: '화염의 고룡', img: 'assets/bg/portraits/boss5.webp' } };
    const rdBoss = rdSum.boss || { id: 'flame_dragon', icon: '👹', name: '화염의 고룡', img: 'assets/bg/portraits/boss5.webp' };
    const rdHeroPath = rdBoss.img || 'assets/bg/portraits/boss5.webp';
    const rdHero = MD.Art.url(rdHeroPath);
    const rdRemainTxt = (rdMod && rdMod.fmtRemainShort) ? rdMod.fmtRemainShort(rdSum.remainingMs) : '';
    const rdSub = egCardTag('raid') + '이번 주 최고 ' + fmt(rdSum.best || 0) + '딜 · ' + rdBoss.icon + ' ' + rdBoss.name + ' · 남은 ' + rdRemainTxt;
    /* v92: 🏆 주간 제약 챌린지 — 허브 4번째 카드 요약 (거대 보스 바로 아래) */
    const chMod = (MD.Orig && MD.Orig.Endgame && MD.Orig.Endgame.Challenge) ? MD.Orig.Endgame.Challenge : null;
    const chSum = chMod ? chMod.summary() : { weekId: '', theme: { id: 'single_attr', icon: '🏆', name: '단일 속성 마스터' }, clearedCount: 0, claimable: 0, nextStage: 1 };
    const chTheme = chSum.theme || { id: 'single_attr', icon: '🏆', name: '단일 속성 마스터' };
    const chArtCard = (MD.CARD && MD.CARD['d_duel_master_nao']) ? MD.CARD['d_duel_master_nao'] : null;
    const chHero = chArtCard ? MD.Art.cardUrl('d_duel_master_nao') : MD.Art.url('assets/cards/d_duel_master_nao.webp');
    const chHeroPath = chArtCard ? (chArtCard.art || 'assets/cards/d_duel_master_nao.webp') : 'assets/cards/d_duel_master_nao.webp';
    const chSub = egCardTag('challenge') + '이번 주 ' + chTheme.icon + ' ' + chTheme.name + ' · ' + (chSum.clearedCount || 0) + '/3 클리어' + ((chSum.claimable || 0) > 0 ? (' · 🎁 ' + chSum.claimable) : '');
    const C = Core();
    /* v94: 🧬 종족·속성 조합 도감 — 허브 진입 카드 요약 (10대 종족 · 복합 시너지 · 지금 12장 가능 종족 수) */
    const cxSum = (O.Codex && O.Codex.summary) ? O.Codex.summary() : { readyCount: 0, comboCount: (MD.COMBO_SYNERGIES || []).length, tribeCount: (MD.TRIBE_ORDER || []).length };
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

        '<button type="button" class="orig-q-card orig-q-g1 orig-q-g2' + (g2Open ? '' : ' locked') + '" id="orig-hub-g2" data-go="g2" data-locked="' + (g2Open ? '0' : '1') + '">' +
          '<img class="orig-q-g1-art" src="' + g2Hero + '" data-art-path="' + esc(g2HeroPath) + '" alt="">' +
          '<span class="orig-q-g1-shade"></span>' +
          '<span class="orig-q-g1-body">' +
            '<span class="orig-q-tag">📖 스토리 모드' + (g2Open ? '' : ' · 🔒 잠김') + '</span>' +
            '<span class="orig-q-g1-g">G2</span>' +
            '<span class="orig-q-g1-title">망각의 해안</span>' +
            '<span class="orig-q-g1-sub">' + esc(g2Sub) + '</span>' +
          '</span>' +
          '<span class="orig-q-go">' + (g2Open ? '입장 ▶' : '🔒 잠김') + '</span>' +
        '</button>' +

        /* v109: ⚔️ G3 「천년전쟁」 — 풀 스토리 10화 (G2 완주 해금 · G1·G2·G4·G5·G6 와 동일한 풀배경 스토리 카드) */
        '<button type="button" class="orig-q-card orig-q-g1 orig-q-g3' + (g3Open ? '' : ' locked') + '" id="orig-hub-g3" data-go="g3" data-locked="' + (g3Open ? '0' : '1') + '" data-cleared="' + clearedG3 + '">' +
          '<img class="orig-q-g1-art" src="' + g3Hero + '" data-art-path="' + esc(g3HeroPath) + '" alt="">' +
          '<span class="orig-q-g1-shade"></span>' +
          '<span class="orig-q-g1-body">' +
            '<span class="orig-q-tag">📖 스토리 모드' + (g3Open ? '' : ' · 🔒 잠김') + '</span>' +
            '<span class="orig-q-g1-g">G3</span>' +
            '<span class="orig-q-g1-title">천년전쟁</span>' +
            '<span class="orig-q-g1-sub">' + esc(g3Sub) + '</span>' +
          '</span>' +
          '<span class="orig-q-go">' + (g3Open ? '입장 ▶' : '🔒 잠김') + '</span>' +
        '</button>' +

        /* v109: ✨ G4 「빛과 어둠」 — 풀 스토리 10화 (G3 완주 해금 · G1·G2·G3·G5·G6 와 동일한 풀배경 스토리 카드) */
        '<button type="button" class="orig-q-card orig-q-g1 orig-q-g4' + (g4Open ? '' : ' locked') + '" id="orig-hub-g4" data-go="g4" data-locked="' + (g4Open ? '0' : '1') + '" data-cleared="' + clearedG4 + '">' +
          '<img class="orig-q-g1-art" src="' + g4Hero + '" data-art-path="' + esc(g4HeroPath) + '" alt="">' +
          '<span class="orig-q-g1-shade"></span>' +
          '<span class="orig-q-g1-body">' +
            '<span class="orig-q-tag">📖 스토리 모드' + (g4Open ? '' : ' · 🔒 잠김') + '</span>' +
            '<span class="orig-q-g1-g">G4</span>' +
            '<span class="orig-q-g1-title">빛과 어둠</span>' +
            '<span class="orig-q-g1-sub">' + esc(g4Sub) + '</span>' +
          '</span>' +
          '<span class="orig-q-go">' + (g4Open ? '입장 ▶' : '🔒 잠김') + '</span>' +
        '</button>' +

        /* v107: 🏜️ G5 「마법의 사막」 · 🖤 G6 「칠흑의 제국」 스토리 카드 (G1 · G2 · G3·G4 아래 G5 · G6 순서) */
        '<button type="button" class="orig-q-card orig-q-g1 orig-q-g5' + (g5Open ? '' : ' locked') + '" id="orig-hub-g5" data-go="g5" data-locked="' + (g5Open ? '0' : '1') + '">' +
          '<img class="orig-q-g1-art" src="' + g5Hero + '" data-art-path="' + esc(g5HeroPath) + '" alt="">' +
          '<span class="orig-q-g1-shade"></span>' +
          '<span class="orig-q-g1-body">' +
            '<span class="orig-q-tag">📖 스토리 모드' + (g5Open ? '' : ' · 🔒 잠김') + '</span>' +
            '<span class="orig-q-g1-g">G5</span>' +
            '<span class="orig-q-g1-title">마법의 사막</span>' +
            '<span class="orig-q-g1-sub">' + esc(g5Sub) + '</span>' +
          '</span>' +
          '<span class="orig-q-go">' + (g5Open ? '입장 ▶' : '🔒 잠김') + '</span>' +
        '</button>' +

        '<button type="button" class="orig-q-card orig-q-g1 orig-q-g6' + (g6Open ? '' : ' locked') + '" id="orig-hub-g6" data-go="g6" data-locked="' + (g6Open ? '0' : '1') + '">' +
          '<img class="orig-q-g1-art" src="' + g6Hero + '" data-art-path="' + esc(g6HeroPath) + '" alt="">' +
          '<span class="orig-q-g1-shade"></span>' +
          '<span class="orig-q-g1-body">' +
            '<span class="orig-q-tag">📖 스토리 모드' + (g6Open ? '' : ' · 🔒 잠김') + '</span>' +
            '<span class="orig-q-g1-g">G6</span>' +
            '<span class="orig-q-g1-title">칠흑의 제국</span>' +
            '<span class="orig-q-g1-sub">' + esc(g6Sub) + '</span>' +
          '</span>' +
          '<span class="orig-q-go">' + (g6Open ? '입장 ▶' : '🔒 잠김') + '</span>' +
        '</button>' +

        /* v89: ⚔️ 내 덱 도전 — 🗼 무한의 탑 · v90 ⚔️ 에린 로그라이크 원정 · v91 👹 주간 거대 보스 · v92 🏆 주간 제약 챌린지 (4종 라인업 완성) */
        '<section class="orig-eg-sec" id="orig-eg-sec">' +
          '<div class="orig-eg-head"><span class="orig-eg-lb">⚔️ 내 덱 도전</span><span class="orig-eg-sub">내 덱 12장으로 끝없이 도전하는 엔드게임</span></div>' +
          '<button type="button" class="orig-q-card orig-q-tower rule-' + esc(twRule.id) + '" id="orig-hub-tower" data-go="tower" data-floor="' + twSum.floor + '" data-best="' + twSum.best + '" data-rule="' + esc(twRule.id) + '"' + egCardMeta('tower') + '>' +
            '<span class="orig-q-tower-badge">🗼<br>탑</span>' +
            '<span class="orig-q-tower-body">' +
              '<span class="orig-q-tag">내 덱 전용 · 무한 층 등반</span>' +
              '<span class="orig-q-tower-title">무한의 탑</span>' +
              '<span class="orig-q-tower-sub">' + dlBadge('tower') + ' ' + esc(twSub) + '</span>' +
            '</span>' +
            '<img class="orig-q-tower-art" src="' + twHero + '" data-art-path="' + esc(twHeroPath) + '" alt="">' +
            '<span class="orig-q-go">입장 ▶</span>' +
          '</button>' +
          '<button type="button" class="orig-q-card orig-q-tower orig-q-expedition" id="orig-hub-expedition" data-go="expedition" data-best="' + exSum.best + '" data-stage="' + exSum.stage + '" data-clears="' + exSum.clears + '" data-inprogress="' + (exSum.inProgress ? '1' : '0') + '" data-relics="' + exSum.relicCount + '"' + egCardMeta('expedition') + '>' +
            '<span class="orig-q-tower-badge exp-badge">⚔️<br>원정</span>' +
            '<span class="orig-q-tower-body">' +
              '<span class="orig-q-tag">내 덱 전용 · 로그라이크 10연전</span>' +
              '<span class="orig-q-tower-title">에린 로그라이크 원정</span>' +
              '<span class="orig-q-tower-sub">' + dlBadge('expedition') + ' ' + esc(exSub) + '</span>' +
            '</span>' +
            '<img class="orig-q-tower-art" src="' + exHero + '" data-art-path="' + esc(exHeroPath) + '" alt="">' +
            '<span class="orig-q-go">입장 ▶</span>' +
          '</button>' +
          '<button type="button" class="orig-q-card orig-q-tower orig-q-raid" id="orig-hub-raid" data-go="raid" data-week="' + esc(rdSum.weekId || '') + '" data-boss="' + esc(rdBoss.id || '') + '" data-best="' + (rdSum.best || 0) + '" data-attempts="' + (rdSum.attempts || 0) + '" data-reset="' + (rdSum.nextResetAt || 0) + '"' + egCardMeta('raid') + '>' +
            '<span class="orig-q-tower-badge raid-badge">👹<br>보스</span>' +
            '<span class="orig-q-tower-body">' +
              '<span class="orig-q-tag">내 덱 전용 · 주간 월드 보스 레이드</span>' +
              '<span class="orig-q-tower-title">주간 거대 보스</span>' +
              '<span class="orig-q-tower-sub">' + dlBadge('raid') + ' ' + esc(rdSub) + '</span>' +
            '</span>' +
            '<img class="orig-q-tower-art" src="' + rdHero + '" data-art-path="' + esc(rdHeroPath) + '" alt="">' +
            '<span class="orig-q-go">입장 ▶</span>' +
          '</button>' +
          '<button type="button" class="orig-q-card orig-q-tower orig-q-challenge" id="orig-hub-challenge" data-go="challenge" data-week="' + esc(chSum.weekId || '') + '" data-theme="' + esc(chTheme.id || '') + '" data-cleared="' + (chSum.clearedCount || 0) + '" data-next="' + (chSum.nextStage || 1) + '" data-claimable="' + (chSum.claimable || 0) + '" data-reset="' + (chSum.nextResetAt || 0) + '"' + egCardMeta('challenge') + '>' +
            '<span class="orig-q-tower-badge chal-badge">🏆<br>제약</span>' +
            '<span class="orig-q-tower-body">' +
              '<span class="orig-q-tag">내 덱 전용 · 주간 제약 3연전</span>' +
              '<span class="orig-q-tower-title">주간 제약 챌린지</span>' +
              '<span class="orig-q-tower-sub">' + dlBadge('challenge') + ' ' + esc(chSub) + '</span>' +
            '</span>' +
            '<img class="orig-q-tower-art" src="' + chHero + '" data-art-path="' + esc(chHeroPath) + '" alt="">' +
            '<span class="orig-q-go">입장 ▶</span>' +
          '</button>' +
        '</section>' +

        /* v94: 🧬 종족·속성 조합 도감 진입 카드 (내 덱 도전 4종 아래 · 랜덤 드래프트/오늘의 미션 위) */
        '<button type="button" class="orig-q-card orig-q-g34 orig-q-codex" id="orig-hub-codex" data-go="codex" data-tribes="' + cxSum.tribeCount + '" data-combos="' + cxSum.comboCount + '" data-ready="' + cxSum.readyCount + '">' +
          '<span class="orig-q-g34-badge orig-q-codex-badge">🧬<br>도감</span>' +
          '<span class="orig-q-g34-body">' +
            '<span class="orig-q-tag">분석 도감 · 종족 × 속성 이중 시너지</span>' +
            '<span class="orig-q-g34-title">종족·속성 조합 도감</span>' +
            '<span class="orig-q-g34-sub">10대 종족 패시브 · 복합 시너지 ' + cxSum.comboCount + '종 · 지금 12장 단일 종족 덱 가능 <b>' + cxSum.readyCount + '/' + cxSum.tribeCount + '</b>종</span>' +
          '</span>' +
          '<span class="orig-q-go">열기 ▶</span>' +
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
        '<div class="orig-q-foot">원작 「마비노기 듀얼」(2015) G1 파르카의 제왕 · G2 망각의 해안 · ⚔️ G3 천년전쟁 · ✨ G4 빛과 어둠 · 🏜️ G5 마법의 사막 · 🖤 G6 칠흑의 제국 · 🗼 내 덱 도전(무한의 탑 · 에린 로그라이크 원정 · 주간 거대 보스 · 주간 제약 챌린지) · 스토리는 조력자 대여 덱으로, 오늘의 미션·무한의 탑·원정·거대 보스·제약 챌린지는 내 덱으로!</div>' +
      '</div>';
    el.onclick = function (e) {
      const b = e.target.closest ? e.target.closest('[data-go],[data-qstamina],#orig-hub-stamina') : null;
      if (!b) return;
      clickSfx();
      if (b.dataset.qstamina || b.id === 'orig-hub-stamina') { openStaminaModal(); return; }
      const go = b.dataset.go;
      if (go === 'g1') { questView = 'g1'; renderStoryTab(); }
      else if (go === 'g2') {
        if (!g2SeriesUnlocked()) { toast('🔒 G1 「파르카의 제왕」 20화를 완주하면 G2가 해금됩니다'); return; }
        questView = 'g2'; renderStoryTab();
      }
      else if (go === 'g3') {
        if (!g3SeriesUnlocked()) { toast('🔒 G2 「망각의 해안」 20화를 완주하면 G3가 해금됩니다'); return; }
        questView = 'g3'; renderStoryTab();
      }
      else if (go === 'g4') {
        if (!g4SeriesUnlocked()) { toast('🔒 G3 「천년전쟁」 10화를 완주하면 G4가 해금됩니다'); return; }
        questView = 'g4'; renderStoryTab();
      }
      else if (go === 'g34') { questView = 'g34'; renderStoryTab(); }
      else if (go === 'g5') {
        if (!g5SeriesUnlocked()) { toast('🔒 G4 「빛과 어둠」 10화 또는 G2 「망각의 해안」 20화를 완주하면 G5가 해금됩니다'); return; }
        questView = 'g5'; renderStoryTab();
      }
      else if (go === 'g6') {
        if (!g6SeriesUnlocked()) { toast('🔒 G5 「마법의 사막」 10화를 완주하면 G6가 해금됩니다'); return; }
        questView = 'g6'; renderStoryTab();
      }
      else if (go === 'tower') { questView = 'tower'; renderStoryTab(); }
      else if (go === 'expedition') { questView = 'expedition'; renderStoryTab(); }
      else if (go === 'raid') { questView = 'raid'; renderStoryTab(); }
      else if (go === 'challenge') { questView = 'challenge'; renderStoryTab(); }
      else if (go === 'codex') { codexScrollTop = true; questView = 'codex'; renderStoryTab(); }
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
    const mapView = mapMode('g1') === 'map';   /* v106: 기본값 🗺️ 지도 */
    let html = '<div class="orig-quest' + (mapView ? ' orig-mapview' : '') + '" id="orig-g1-list" data-view="g1" data-mode="' + (mapView ? 'map' : 'list') + '" data-cleared="' + cleared + '">' +
      '<header class="orig-q-head orig-q-subhead">' +
        '<button type="button" class="orig-q-back" data-qback="hub" aria-label="퀘스트 허브로">◀</button>' +
        '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">STORY MODE · 원작 스토리</div><h1 class="orig-q-title">G1 파르카의 제왕</h1></div>' +
        hubStaminaHTML() +
      '</header>' +
      mapToggleHTML('g1') +
      '<div class="orig-q-prog"><span>진행도 <b>' + cleared + '/20</b> 화</span><span class="orig-q-prog-bar"><i style="width:' + Math.round(cleared / 20 * 100) + '%"></i></span></div>';
    if (nextEp) {
      html += '<div class="orig-g1-next" id="orig-g1-next" data-g1-next="' + nextEp.no + '" role="button" tabindex="0">' +
        '<div class="orig-g1-next-txt"><span class="orig-g1-next-lb">▶ 다음 진행 화 · ' + nextEp.chapter + '-' + nextEp.ep + '</span><b>' + esc(nextEp.title) + '</b><span>' + esc(nextEp.bossName) + ' · 🎴 ' + esc(nextEp.loanName) + ' · ⚡' + (nextEp.stamina || 5) + '</span></div>' +
        '<span class="orig-g1-next-go">대화 시작 ▶</span>' +
      '</div>';
    } else {
      html += '<div class="orig-g1-next done" id="orig-g1-next"><div class="orig-g1-next-txt"><span class="orig-g1-next-lb">🏆 G1 완주</span><b>파르카의 제왕 — 20화 클리어!</b><span>클래식 스토리와 오늘의 미션도 도전해 보세요.</span></div></div>';
    }
    if (mapView) {
      html += mapBoxHTML('g1');
    } else {
      chapters.forEach(function (ch) {
        const eps = G1_STORY.filter(function (e) { return e.chapter === ch; });
        const cc = eps.filter(function (e) { return g1IsCleared(e.no); }).length;
        html += '<section class="orig-g1-chapter" data-chapter="' + ch + '">' +
          '<div class="orig-g1-ch-head"><b>' + esc(CHAPTER_TITLES[ch]) + '</b><span>' + cc + '/' + eps.length + '</span></div>' +
          '<div class="orig-g1-ep-list">' + eps.map(function (e) { return g1EpCardHTML(e, { isNext: nextEp && nextEp.no === e.no }); }).join('') + '</div>' +
        '</section>';
      });
    }
    html += '</div>';
    el.innerHTML = html;
    if (mapView) mapMount(el, 'g1');
    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-qback],[data-qstamina],[data-map-mode],[data-g1-no],#orig-g1-next') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.qstamina) { openStaminaModal(); return; }
      if (t.dataset.qback === 'hub') { questView = 'hub'; renderStoryTab(); return; }
      if (t.dataset.mapMode) { setMapMode('g1', t.dataset.mapMode); renderStoryTab(); return; }
      const isNode = !!(t.classList && t.classList.contains('map-node'));
      let no = null;
      if (t.getAttribute('data-g1-no')) no = Number(t.getAttribute('data-g1-no'));
      else if (t.id === 'orig-g1-next' && t.dataset.g1Next) no = Number(t.dataset.g1Next);
      if (!no) return;
      if (isNode || (mapMode('g1') === 'map' && t.id === 'orig-g1-next')) { mapWalkThen(el, 'g1', no, function () { openG1Episode(no); }); return; }
      openG1Episode(no);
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
    if (questView === 'g2') { renderG2List(el); return; }
    if (questView === 'g3') { renderG3List(el); return; }
    if (questView === 'g4') { renderG4List(el); return; }
    if (questView === 'g34') { renderG34List(el); return; }
    if (questView === 'g5') { renderG5List(el); return; }
    if (questView === 'g6') { renderG6List(el); return; }
    if (questView === 'tower') {
      if (MD.Orig && MD.Orig.Endgame && MD.Orig.Endgame.Tower && MD.Orig.Endgame.Tower.render) { MD.Orig.Endgame.Tower.render(el); return; }
      questView = 'hub';
    }
    if (questView === 'expedition') {
      if (MD.Orig && MD.Orig.Endgame && MD.Orig.Endgame.Expedition && MD.Orig.Endgame.Expedition.render) { MD.Orig.Endgame.Expedition.render(el); return; }
      questView = 'hub';
    }
    if (questView === 'raid') {
      if (MD.Orig && MD.Orig.Endgame && MD.Orig.Endgame.Raid && MD.Orig.Endgame.Raid.render) { MD.Orig.Endgame.Raid.render(el); return; }
      questView = 'hub';
    }
    if (questView === 'challenge') {
      if (MD.Orig && MD.Orig.Endgame && MD.Orig.Endgame.Challenge && MD.Orig.Endgame.Challenge.render) { MD.Orig.Endgame.Challenge.render(el); return; }
      questView = 'hub';
    }
    if (questView === 'codex') { renderCodex(el); return; }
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

  /* ============================================================
     v82 ⚡ G3·G4 확장팩 챌린지 — 6전 (매복 · 필드 결계 체험전)
     · 원작 G3 「천년전쟁」 · G4 「빛과 어둠의 경계」 확장팩의 신규 메커니즘(ambush / fieldAura)을 차례로 체험하는 6연전
     · 저장 키: md_g34_cleared (진행도) · md_g34_claimed (완주 보상 수령 · 중복 차단)
     · 완주 보상: 3,000 G · 💎100 · ⚡ G3·G4 확장팩 확정 팩 ×1 · EXP 100
     ============================================================ */
  const G34_KEY = 'md_g34_cleared';
  const G34_CLAIM_KEY = 'md_g34_claimed';
  const G34_FINAL_REWARD = { gold: 3000, gems: 100, packs: [{ id: 'G34', n: 1 }], exp: 100 };
  const G34_STAGES = [
    {
      no: 1, chapter: 'G3', focus: '매복', focusIcon: '⚡', title: '첫 번째 매복', bossName: '천년전쟁 선발대',
      bossImg: 'assets/cards/g_warhound_scout.webp', quote: '빈 레인이 보이면 바로 달려들어라!', taunt: '매복은 한 번뿐이다 — 빈틈을 노려라.',
      loseQuote: '맞은편 빈 레인에 매복 카드를 내려 보자.',
      desc: '⚡ 매복 — 맞은편 레인이 비어 있으면 소환한 턴 즉시 기습 공격!',
      loanName: '천년전쟁 척후대 덱', loanDeck: ['g_warhound_scout', 'g_knight', 'g_bomber', 'g_goldarmor', 'g_squire', 'g_dwarf', 'n_forest_ambusher', 'n_elf', 'n_archer', 'n_wolf', 'n_hawk', 'n_druid'],
      bossDeck: ['g_knight', 'g_squire', 'g_bomber', 'g_goblin_archer', 'g_dwarf', 'g_shieldmaiden', 'g_goldarmor', 'g_captain', 'g_barbarian', 'g_firebomb', 'g_health_potion', 'g_ogre'],
      setup: { enemyField: [{ lane: 1, card: 'g_knight' }, { lane: 2, card: 'g_bomber' }, { lane: 3, card: 'g_goldarmor' }] },
      ai: 'intermediate', bossHp: 22, stamina: 5, reward: { gold: 300, gems: 10 }
    },
    {
      no: 2, chapter: 'G3', focus: '결계 · 폭풍', focusIcon: '⚡', title: '폭풍의 해역', bossName: '폭풍의 함대장',
      bossImg: 'assets/cards/g_storm_sea_edict.webp', quote: '이 바다에 폭풍이 몰아친다!', taunt: '폭풍은 모든 크리처를 가리지 않는다.',
      loseQuote: '폭풍의 해역을 전개하면 매 턴 모든 크리처가 1 피해를 입는다.',
      desc: '⚡ 폭풍의 해역 — 3턴간 매 턴 시작 시 모든 크리처 1 피해.',
      loanName: '폭풍의 해역 덱', loanDeck: ['g_storm_sea_edict', 'g_warhound_scout', 'g_knight', 'g_squire', 'g_dwarf', 'g_bomber', 'g_goldarmor', 'g_captain', 'm_arcane_scout_drone', 'm_wisp', 'm_icebolt', 'm_magic_missile'],
      bossDeck: ['g_knight', 'g_shieldmaiden', 'g_barbarian', 'g_goblin_archer', 'g_squire', 'g_dwarf', 'g_goldarmor', 'g_captain', 'g_bomber', 'g_firebomb', 'g_health_potion', 'g_ogre'],
      setup: { enemyField: [{ lane: 0, card: 'g_knight' }, { lane: 1, card: 'g_bomber' }, { lane: 2, card: 'g_goldarmor' }, { lane: 3, card: 'g_captain' }] },
      ai: 'intermediate', bossHp: 24, stamina: 5, reward: { gold: 350, gems: 10 }
    },
    {
      no: 3, chapter: 'G3', focus: '매복 · 마력', focusIcon: '⚡', title: '천년의 대현자', bossName: '천년전쟁 마도대장',
      bossImg: 'assets/cards/m_elder_sage_of_ages.webp', quote: '천 년을 지켜본 마법을 보여 주마.', taunt: '빈 레인을 내어주면 기습당한다.',
      loseQuote: '매복 카드로 빈 레인을 노리고, 대현자의 마나로 주문을 이어 가자.',
      desc: '⚡ 매복 + 마력 — 빈 레인 기습과 마나 수급으로 전장을 굴려라.',
      loanName: '천년의 대현자 덱', loanDeck: ['m_elder_sage_of_ages', 'm_arcane_scout_drone', 'm_wisp', 'm_imp', 'm_ice_mage', 'm_icebolt', 'm_magic_missile', 'm_frostshield', 'g_warhound_scout', 'g_storm_sea_edict', 'g_knight', 'g_bomber'],
      bossDeck: ['g_warhound_scout', 'm_arcane_scout_drone', 'g_knight', 'g_squire', 'g_bomber', 'g_goblin_archer', 'g_dwarf', 'g_shieldmaiden', 'm_ice_mage', 'm_wisp', 'm_icebolt', 'm_magic_missile'],
      setup: { enemyField: [{ lane: 0, card: 'g_knight' }, { lane: 2, card: 'g_bomber' }, { lane: 4, card: 'g_goldarmor' }] },
      ai: 'master', bossHp: 26, stamina: 5, reward: { gold: 350, gems: 10 }
    },
    {
      no: 4, chapter: 'G4', focus: '결계 · 성광', focusIcon: '✨', title: '성광의 결계', bossName: '성광의 수호대장',
      bossImg: 'assets/cards/l_radiant_ward_knight.webp', quote: '성광이 우리를 감싼다.', taunt: '빛의 돔 안에서는 상처가 아물 뿐이다.',
      loseQuote: '성광의 결계를 펼치면 매 턴 아군 크리처가 1씩 회복된다.',
      desc: '✨ 성광의 결계 — 3턴간 매 턴 시작 시 내 크리처 모두 1 회복.',
      loanName: '성광의 결계 덱', loanDeck: ['l_radiant_ward_knight', 'l_holy_ward_prayer', 'n_sanctuary_grove_keeper', 'l_priest', 'l_heal', 'l_blessing', 'l_knight', 'l_archer', 'l_paladin', 'l_angel', 'n_elf', 'n_archer'],
      bossDeck: ['l_knight', 'l_paladin', 'l_angel', 'l_archer', 'l_valkyrie', 'l_light_rider', 'l_priest', 'l_acolyte', 'l_heal', 'l_blessing', 'l_celestial_shield', 'l_sanctum_sentinel'],
      setup: { myField: [{ lane: 1, card: 'n_archer', hp: 1, maxHp: 3 }, { lane: 2, card: 'l_knight', hp: 2, maxHp: 5 }] },
      ai: 'intermediate', bossHp: 26, stamina: 5, reward: { gold: 350, gems: 10 }
    },
    {
      no: 5, chapter: 'G4', focus: '결계 · 심연', focusIcon: '🌑', title: '심연의 안개', bossName: '심연의 안개 군주',
      bossImg: 'assets/cards/d_abyss_mist_witch.webp', quote: '안개가 깔리면 어둠의 주문이 깨어난다.', taunt: '심연의 안개 속에서 내 주문이 더 깊어진다.',
      loseQuote: '심연의 안개를 펼치면 3턴간 어둠·마법 주문 피해가 +1 된다.',
      desc: '🌑 심연의 안개 — 3턴간 내 어둠·마법 주문 피해 +1.',
      loanName: '심연의 안개 덱', loanDeck: ['d_abyss_mist_witch', 'd_abyss_mist_spell', 'd_wraith', 'd_ghoul', 'd_skeleton', 'd_curse', 'd_soulthief', 'd_vampire', 'd_assassin', 'm_wisp', 'm_icebolt', 'm_magic_missile'],
      bossDeck: ['d_skeleton', 'd_skeleton_knight', 'd_grave_warden', 'd_wraith', 'd_ghoul', 'd_curse', 'd_soulthief', 'd_soul_armor', 'd_black_knight', 'd_lord', 'd_reaper', 'd_king_of_ghouls'],
      setup: { enemyField: [{ lane: 1, card: 'd_skeleton' }, { lane: 3, card: 'd_ghoul' }] },
      ai: 'master', bossHp: 28, stamina: 5, reward: { gold: 350, gems: 10 }
    },
    {
      no: 6, chapter: 'G4', focus: '빛 vs 어둠', focusIcon: '⚔', title: '빛과 어둠의 경계 — 최종전', bossName: '경계의 지배자',
      bossImg: 'assets/cards/d_abyss_mist_spell.webp', quote: '빛과 어둠의 경계에서 최후의 승부를 가리자.', taunt: '네 성광의 결계조차 내 안개 앞에서는 흔들린다.',
      loseQuote: '성광의 결계와 매복으로 어둠의 안개를 뚫어 보자.',
      desc: '✨ 성광의 결계 · ⚡ 매복으로 어둠의 안개를 뚫어라!',
      loanName: '빛과 어둠의 경계 덱', loanDeck: ['l_radiant_ward_knight', 'l_holy_ward_prayer', 'n_sanctuary_grove_keeper', 'n_forest_ambusher', 'l_priest', 'l_heal', 'l_knight', 'l_paladin', 'n_elf', 'n_archer', 'n_druid', 'n_trent'],
      bossDeck: ['d_abyss_mist_witch', 'd_abyss_mist_spell', 'd_abyss_overlord', 'd_abyss_soulking', 'd_skeleton_knight', 'd_wraith', 'd_ghoul', 'd_curse', 'd_soulthief', 'd_black_knight', 'd_lord', 'd_soul_armor'],
      setup: { myField: [{ lane: 2, card: 'l_knight' }], enemyField: [{ lane: 1, card: 'd_skeleton' }, { lane: 3, card: 'd_ghoul' }] },
      ai: 'master', bossHp: 32, stamina: 5, reward: { gold: 500, gems: 20 }
    }
  ];
  O.G34_STAGES = G34_STAGES;

  function g34Cleared() {
    try { const a = Store().get(G34_KEY, []); return Array.isArray(a) ? a.slice() : []; } catch (e) { return []; }
  }
  function g34Save(list) {
    try { Store().set(G34_KEY, list.slice()); } catch (e) { }
  }
  function g34ByNo(no) { return G34_STAGES.find(function (e) { return e.no === Number(no); }) || null; }
  function g34IsCleared(no) { return g34Cleared().indexOf(Number(no)) >= 0; }
  function g34Unlocked(no) { return Number(no) === 1 || g34IsCleared(Number(no) - 1); }
  function g34Next() {
    for (let i = 0; i < G34_STAGES.length; i++) { if (!g34IsCleared(G34_STAGES[i].no)) return G34_STAGES[i]; }
    return null;
  }
  function g34Claimed() {
    try { return !!Store().get(G34_CLAIM_KEY, false); } catch (e) { return false; }
  }
  /* 6전 완주 보상 — 중복 수령 차단(md_g34_claimed) */
  function g34ClaimCompletion() {
    const C = Core();
    if (!C) return { ok: false, reason: 'no_core' };
    if (g34Cleared().length < G34_STAGES.length) return { ok: false, reason: 'not_cleared', cleared: g34Cleared().length };
    if (g34Claimed()) return { ok: false, reason: 'already' };
    const rw = G34_FINAL_REWARD; const rewards = [];
    try { Store().set(G34_CLAIM_KEY, true); } catch (e) { }
    if (rw.gold) { C.addGold(rw.gold); rewards.push({ txt: '💰 +' + fmt(rw.gold) + ' G' }); }
    if (rw.gems) { C.addGems(rw.gems); rewards.push({ txt: '💎 +' + rw.gems }); }
    (rw.packs || []).forEach(function (p) {
      if (C.addOwnedPack && C.addOwnedPack(p.id, p.n)) {
        const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {};
        rewards.push({ txt: '🎒 ' + (pk.short || pk.name || p.id) + ' ×' + p.n });
      }
    });
    try { C.addExp(rw.exp || 100); rewards.push({ txt: '⭐ EXP +' + (rw.exp || 100) }); } catch (e) { }
    return { ok: true, rewards: rewards };
  }
  O.G34 = {
    KEY: G34_KEY, CLAIM_KEY: G34_CLAIM_KEY, FINAL_REWARD: G34_FINAL_REWARD, TOTAL: G34_STAGES.length, STAGES: G34_STAGES,
    cleared: g34Cleared, save: g34Save, byNo: g34ByNo, isCleared: g34IsCleared, unlocked: g34Unlocked,
    next: g34Next, claimed: g34Claimed, claimCompletion: g34ClaimCompletion
  };

  function startG34Battle(no) {
    const stg = g34ByNo(no); if (!stg) return false;
    const C = Core(), E2 = E();
    if (!C || !E2) return false;
    if (!g34Unlocked(no) && !mapGM()) { toast('🔒 이전 전을 클리어하면 해금됩니다'); return false; }
    const cost = stg.stamina || 5;
    const st = Stamina.spend(cost);
    if (!st.ok) { toast('스태미나가 부족합니다 (필요 ⚡' + cost + ' — 현재 ' + st.cur + ')'); openStaminaModal(); return false; }
    const loan = (stg.loanDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    const boss = (stg.bossDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    if (loan.length !== 12 || boss.length !== 12) { toast('스테이지 덱 데이터 오류'); return false; }
    const stage = { no: stg.no, title: stg.title, bossName: stg.bossName, bossImg: stg.bossImg, quote: stg.quote, taunt: stg.taunt, passiveText: '' };
    const meta = { g34: true, g1: false, g2: false, epNo: stg.no, stage: stage, aiLevel: stg.ai, setup: stg.setup || null, dayEffect: null, loan: true, deckRef: 'loan', deckCards: loan.slice() };
    let state;
    try {
      state = E2.newGame({
        seed: rnd(1e9) + 1, mode: 'story', meta: meta,
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: '레미엘', deck: loan.slice(), deckName: stg.loanName, heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
        p1: { uid: 'g34boss' + stg.no, name: stg.bossName, heroImg: stg.bossImg, heroName: 'G3·G4 챌린지', deck: boss.slice(), deckName: '챌린지 덱', isAI: true, ai: stg.ai, bossHp: stg.bossHp || 25 }
      });
    } catch (e) { console.error('g34 newGame', e); toast('전투를 시작할 수 없습니다'); return false; }
    MD.Battle.start({
      state: state, myIdx: 0, mode: 'story', meta: meta,
      onFinish: function (win, s) { finishG34Battle(stg.no, win, s); },
      onForfeit: function () { }
    });
    return true;
  }

  function finishG34Battle(no, win, s) {
    try {
      const stg = g34ByNo(no); if (!stg) return;
      const C = Core();
      const rw = stg.reward || { gold: 300, gems: 10 };
      if (win) {
        const first = !g34IsCleared(no);
        const rewards = [];
        if (first) {
          const list = g34Cleared(); if (list.indexOf(no) < 0) list.push(no); g34Save(list);
          if (rw.gold) { C.addGold(rw.gold); rewards.push({ txt: '💰 +' + fmt(rw.gold) + ' G' }); }
          if (rw.gems) { C.addGems(rw.gems); rewards.push({ txt: '💎 +' + rw.gems }); }
        } else {
          C.addGold(80); rewards.push({ txt: '💰 +80 G (반복 클리어)' });
        }
        try { C.addExp(20); rewards.push({ txt: '⭐ EXP +20' }); } catch (e) { }
        const next = g34ByNo(no + 1);
        const buttons = [];
        if (next) buttons.push({ label: '▶ 다음 전 — ' + next.title, cls: 'lg', onClick: function () { questView = 'g34'; UI().show('story'); } });
        if (!next && !g34Claimed() && g34Cleared().length >= G34_STAGES.length) {
          buttons.push({ label: '🏆 G3·G4 챌린지 완주 보상 받기', cls: 'lg', onClick: function () { claimG34AndShow(); } });
        }
        buttons.push({ label: '챌린지 목록', cls: (next || buttons.length > 1) ? '' : 'lg', onClick: function () { questView = 'g34'; UI().show('story'); } });
        buttons.push({ label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; UI().show('story'); } });
        Packs().showResult({
          win: true, title: 'VICTORY',
          sub: '⚡ G3·G4 확장팩 챌린지 ' + no + '/6 — ' + stg.title + ' · ' + stg.bossName + ' 격파!'
            + (first && next ? ' · 🔓 다음 전 「' + next.title + '」 해금!' : '')
            + (first && !next ? ' · 🏆 6전 완주! 완주 보상을 받으세요!' : '')
            + (!first ? ' · ✔ 재클리어' : ''),
          rewards: rewards, buttons: buttons
        });
        /* v94: 🔁 GM 연속 자동 — 승리 시 다음 전 자동 도전 (6전 완주 시 정지) */
        if (next) autoContinue({ mode: 'g34', label: 'G3·G4 ' + next.no + '/6 「' + next.title + '」 자동 도전', delay: 1500, run: function () { return startG34Battle(next.no); } });
        else autoStop('🔁 연속 자동 정지 — ⚡ G3·G4 확장팩 챌린지 6전 완주!');
      } else {
        Packs().showResult({
          win: false, title: 'DEFEAT',
          sub: '⚡ G3·G4 확장팩 챌린지 ' + no + '/6 — ' + stg.title + ' · ' + stg.bossName + '에게 패배했습니다',
          rewards: [{ txt: '💬 ' + (stg.loseQuote || '매복과 결계를 다시 노려 보자.') }],
          buttons: [
            { label: '다시 도전', cls: 'lg', onClick: function () { startG34Battle(no); } },
            { label: '챌린지 목록', cls: 'ghost', onClick: function () { questView = 'g34'; UI().show('story'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; UI().show('story'); } }
          ]
        });
        /* v94: 🔁 GM 연속 자동 — 패배 시 정지 */
        autoStop('🔁 연속 자동 정지 — ⚡ G3·G4 챌린지 ' + no + '/6 패배');
      }
    } catch (e) {
      console.error('finishG34Battle error', e);
      try { Packs().showResult({ win: !!win, title: win ? 'VICTORY' : 'DEFEAT', sub: '결과 처리 중 오류', rewards: [], buttons: [{ label: '챌린지 목록', cls: 'lg', onClick: function () { questView = 'g34'; UI().show('story'); } }] }); } catch (e2) { }
    }
  }

  /* 6전 완주 보상 수령 — 결과 화면 표시 (중복 차단) */
  function claimG34AndShow() {
    const r = g34ClaimCompletion();
    if (!r.ok) {
      toast(r.reason === 'already' ? '이미 G3·G4 챌린지 완주 보상을 받았습니다' : '아직 6전을 모두 클리어하지 않았습니다');
      return r;
    }
    Packs().showResult({
      win: true, title: 'G3·G4 COMPLETE',
      sub: '🏆 ⚡ G3·G4 확장팩 챌린지 6전 완주! 매복과 필드 결계를 모두 익혔습니다.',
      rewards: r.rewards,
      buttons: [
        { label: '챌린지 목록', cls: 'lg', onClick: function () { questView = 'g34'; if (MD.UI.current === 'story') renderStoryTab(); else MD.UI.show('story'); } },
        { label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; if (MD.UI.current === 'story') renderStoryTab(); else MD.UI.show('story'); } }
      ]
    });
    return r;
  }

  function g34EpCardHTML(stg, opts) {
    opts = opts || {};
    const cleared = g34IsCleared(stg.no);
    const unlocked = g34Unlocked(stg.no);
    const isNext = opts.isNext;
    const cls = 'orig-g34-ep' + (cleared ? ' cleared' : '') + (unlocked ? '' : ' locked') + (isNext ? ' next-target' : '');
    const stTxt = !unlocked ? '🔒' : (cleared ? '✔ 클리어' : (isNext ? '▶ 도전' : '도전'));
    const rw = stg.reward || {};
    return '<div class="' + cls + '" data-g34-no="' + stg.no + '" data-state="' + (!unlocked ? 'locked' : (cleared ? 'cleared' : (isNext ? 'next' : 'open'))) + '" role="button" tabindex="0">' +
      '<div class="orig-g34-ep-thumb"><img src="' + MD.Art.url(stg.bossImg) + '" data-art-path="' + esc(stg.bossImg) + '" alt=""></div>' +
      '<div class="orig-g34-ep-body">' +
        '<div class="orig-g34-ep-no">' + stg.chapter + ' 챌린지 ' + stg.no + '/6'
          + (isNext ? ' <span class="orig-g34-badge next">▶ 다음 전</span>' : '')
          + (cleared ? ' <span class="orig-g34-badge ok">✔ 클리어</span>' : '')
          + (!unlocked ? ' <span class="orig-g34-badge no">🔒 이전 전 클리어 필요</span>' : '') + '</div>' +
        '<div class="orig-g34-ep-title">' + esc(stg.title) + '</div>' +
        '<div class="orig-g34-ep-desc">' + esc(stg.desc) + '</div>' +
        '<div class="orig-g34-ep-chips"><span class="orig-g34-obj">' + esc((stg.focusIcon || '⚡') + ' ' + (stg.focus || '체험전')) + '</span>' +
          '<span class="orig-g34-rw">💰 ' + fmt(rw.gold || 0) + ' · 💎 ' + (rw.gems || 0) + ' · ⚡ 스태미나 ' + (stg.stamina || 5) + '</span></div>' +
      '</div>' +
      '<span class="orig-g34-ep-go">' + stTxt + '</span>' +
    '</div>';
  }

  function renderG34List(el) {
    const clearedList = g34Cleared();
    const cleared = clearedList.filter(function (n) { return !!g34ByNo(n); }).length;
    const nextEp = g34Next();
    const claimed = g34Claimed();
    const fr = G34_FINAL_REWARD;
    const frTxt = '💰 ' + fmt(fr.gold) + ' G · 💎 ' + fr.gems + ' · ' + fr.packs.map(function (p) { const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {}; return (pk.short || p.id) + ' ×' + p.n; }).join(' · ');
    const mapView = mapMode('g34') === 'map';   /* v106: 기본값 🗺️ 지도 */
    let html = '<div class="orig-quest' + (mapView ? ' orig-mapview' : '') + '" id="orig-g34-list" data-view="g34" data-mode="' + (mapView ? 'map' : 'list') + '" data-cleared="' + cleared + '" data-claimed="' + (claimed ? '1' : '0') + '">' +
      '<header class="orig-q-head orig-q-subhead">' +
        '<button type="button" class="orig-q-back" data-qback="hub" aria-label="퀘스트 허브로">◀</button>' +
        '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">EXPANSION CHALLENGE · G3 · G4</div><h1 class="orig-q-title">⚡ G3·G4 확장팩 챌린지</h1></div>' +
        hubStaminaHTML() +
      '</header>' +
      mapToggleHTML('g34') +
      '<div class="orig-q-prog"><span>진행도 <b>' + cleared + '/6</b> 전</span><span class="orig-q-prog-bar"><i style="width:' + Math.round(cleared / 6 * 100) + '%"></i></span></div>';
    if (nextEp) {
      html += '<div class="orig-g34-next" id="orig-g34-next" data-g34-next="' + nextEp.no + '" role="button" tabindex="0">' +
        '<div class="orig-g34-next-txt"><span class="orig-g34-next-lb">▶ 다음 전 · ' + nextEp.chapter + ' 챌린지 ' + nextEp.no + '/6</span><b>' + esc(nextEp.title) + '</b><span>' + esc(nextEp.bossName) + ' · ' + esc(nextEp.desc) + ' · ⚡' + (nextEp.stamina || 5) + '</span></div>' +
        '<span class="orig-g34-next-go">도전 ▶</span>' +
      '</div>';
    } else {
      html += '<div class="orig-g34-next done" id="orig-g34-next"><div class="orig-g34-next-txt"><span class="orig-g34-next-lb">🏆 6전 완주</span><b>G3·G4 확장팩 챌린지 — 전 전 클리어!</b><span>매복과 필드 결계를 모두 체험했습니다. 완주 보상을 챙기세요.</span></div></div>';
    }
    if (cleared >= 6 && !claimed) {
      html += '<div class="orig-g34-final ready" id="orig-g34-final" data-claimed="0"><div class="orig-g34-final-txt"><span class="orig-g34-final-lb">🏆 6전 완주 보상</span><b>' + esc(frTxt) + '</b></div><button type="button" class="orig-g34-claimbtn" id="orig-g34-claim">🏆 받기 ▶</button></div>';
    } else if (cleared >= 6 && claimed) {
      html += '<div class="orig-g34-final done" id="orig-g34-final" data-claimed="1"><div class="orig-g34-final-txt"><span class="orig-g34-final-lb">🏆 6전 완주 보상</span><b>✔ 완주 보상 수령 완료</b></div></div>';
    } else if (!mapView) {
      html += '<div class="orig-g34-final pending" id="orig-g34-final" data-claimed="0"><div class="orig-g34-final-txt"><span class="orig-g34-final-lb">🏆 6전 완주 보상</span><b>' + esc(frTxt) + '</b><span>남은 전 ' + (6 - cleared) + ' — 6전 전부 클리어 시 수령</span></div></div>';
    }
    if (mapView) {
      html += mapBoxHTML('g34');
    } else {
      html += '<div class="orig-g34-ep-list">' + G34_STAGES.map(function (e) { return g34EpCardHTML(e, { isNext: nextEp && nextEp.no === e.no }); }).join('') + '</div>';
    }
    html += '<div class="orig-g34-note">⚡ <b>매복</b> — 맞은편 레인이 비어 있으면 소환한 턴 즉시 기습 공격 · ✨ <b>성광의 결계</b> 아군 1 회복 · ⚡ <b>폭풍의 해역</b> 모든 크리처 1 피해 · 🌑 <b>심연의 안개</b> 어둠·마법 주문 피해 +1 (모두 3턴 지속)</div>';
    html += '<div class="orig-q-foot">원작 「마비노기 듀얼」 G3 「천년전쟁」 · G4 「빛과 어둠의 경계」 확장팩 체험전 — 6전 · 완주 보상 3,000 G · 💎100 · ⚡ G3·G4 확장팩 확정 팩 ×1</div>';
    html += '</div>';
    el.innerHTML = html;
    if (mapView) mapMount(el, 'g34');
    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-qback],[data-qstamina],[data-map-mode],[data-g34-no],#orig-g34-next,#orig-g34-claim') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.qstamina) { openStaminaModal(); return; }
      if (t.dataset.qback === 'hub') { questView = 'hub'; renderStoryTab(); return; }
      if (t.dataset.mapMode) { setMapMode('g34', t.dataset.mapMode); renderStoryTab(); return; }
      if (t.id === 'orig-g34-claim') { claimG34AndShow(); return; }
      const isNode = !!(t.classList && t.classList.contains('map-node'));
      let no = null;
      if (t.getAttribute('data-g34-no')) no = Number(t.getAttribute('data-g34-no'));
      else if (t.id === 'orig-g34-next' && t.dataset.g34Next) no = Number(t.dataset.g34Next);
      if (!no) return;
      if (isNode || (mapMode('g34') === 'map' && t.id === 'orig-g34-next')) { mapWalkThen(el, 'g34', no, function () { startG34Battle(no); }); return; }
      if (!g34Unlocked(no) && !mapGM()) { toast('🔒 이전 전을 클리어하면 해금됩니다'); return; }
      startG34Battle(no);
    };
  }

  /* ============================================================
     v94: 🧬 분석형 종족·속성 조합 도감 (#orig-synergy-codex)
     · 10대 종족 기본 패시브 + 속성×종족 복합 추가 패시브(15종)
     · 보유 현황 & 12장 완성도 · 속성 분포 · 코스트 분포 · 크리처/주문 비율 · 핵심 키워드 요약
     · 필터(전체 / ✅ 12장 가능 / 📊 완성도순) · 종족 카드 탭 펼침 · 원탭 「덱 편성으로 이동」
     ============================================================ */
  const CODEX_FILTERS = [['all', '전체'], ['ready', '✅ 12장 가능'], ['pct', '📊 완성도순']];
  let codexFilter = 'all';
  let codexOpen = {};
  let codexScrollTop = false;   /* 도감을 새로 열 때 화면을 맨 위로 (탭 펼침/필터 변경 때는 스크롤 유지) */

  function codexOwnedFn() { const C = Core(); return function (id) { return !!(C && C.hasCard && C.hasCard(id)); }; }
  function codexSummary() {
    const isOwned = codexOwnedFn();
    const stats = MD.TRIBE_ORDER.map(function (t) { return MD.tribeStats(t, isOwned); }).filter(function (x) { return !!x; });
    const byTribe = {};
    stats.forEach(function (x) { byTribe[x.tribe] = x; });
    let ownedTotal = 0;
    (MD.CARDS || []).forEach(function (c) { if (isOwned(c.id)) ownedTotal++; });
    return {
      stats: stats, byTribe: byTribe,
      readyCount: stats.filter(function (x) { return x.ready; }).length,
      tribeCount: stats.length, comboCount: (MD.COMBO_SYNERGIES || []).length,
      ownedTotal: ownedTotal, total: (MD.CARDS || []).length,
      filter: codexFilter, filters: CODEX_FILTERS.map(function (f) { return { id: f[0], label: f[1] }; })
    };
  }
  function codexOrderedStats(sm) {
    const list = (sm ? sm.stats : codexSummary().stats).slice();
    if (codexFilter === 'ready') return list.filter(function (x) { return x.ready; });
    if (codexFilter === 'pct') list.sort(function (a, b) { return (b.pct - a.pct) || (b.owned - a.owned) || (MD.TRIBE_ORDER.indexOf(a.tribe) - MD.TRIBE_ORDER.indexOf(b.tribe)); });
    return list;
  }
  function codexComboHTML(cb, st) {
    const t = st.def;
    const condTxt = '조건: ' + t.icon + ' ' + t.name + ' 12장 + 속성 ' + MD.comboAttrText(cb.attrs) + ' 전원';
    const ownedTxt = '보유 ' + cb.ownedPool + '/' + cb.pool + '장 · ' + (cb.ready ? '✅ 12장 가능' : ('🔒 ' + cb.need + '장 부족'));
    return '<div class="oct-combo ' + (cb.ready ? 'ready' : 'locked') + '" data-combo="' + esc(cb.id) + '" data-attrs="' + esc(cb.attrs.join(',')) + '" data-owned-pool="' + cb.ownedPool + '" data-pool="' + cb.pool + '" data-ready="' + (cb.ready ? '1' : '0') + '">' +
      '<span class="occ-ico">' + esc(cb.icon) + '</span>' +
      '<span class="occ-body">' +
        '<b class="occ-name">' + esc(MD.comboAttrText(cb.attrs)) + ' × ' + esc(t.name) + ' — 「' + esc(cb.name) + '」</b>' +
        '<span class="occ-desc">' + esc(cb.desc) + '</span>' +
        '<span class="occ-cond">' + esc(condTxt) + ' · ' + esc(ownedTxt) + '</span>' +
      '</span>' +
    '</div>';
  }
  function codexTribeHTML(st) {
    const t = st.def, tid = st.tribe;
    const isOpen = !!codexOpen[tid];
    const pctBar = '<span class="oct-bar"><i style="width:' + st.pct + '%"></i></span>';
    const stateTxt = st.ready ? '✅ 12장 가능' : ('🔒 ' + st.need + '장 부족');
    const attrsN = st.attrDist.filter(function (a) { return a.n > 0; });
    const attrSegs = attrsN.map(function (a) {
      return '<span class="oct-aseg attr-' + a.attr + '" data-attr="' + a.attr + '" style="width:' + a.pct + '%;background:' + MD.ATTRS[a.attr].color + '" title="' + esc(a.attr + ' ' + a.name + ' ' + a.n + '장 (' + a.pct + '%)') + '"></span>';
    }).join('');
    const attrChips = attrsN.map(function (a) {
      return '<span class="oct-achip attr-' + a.attr + '" data-attr="' + a.attr + '"><b>' + esc(a.attr + ' ' + a.name) + '</b> ' + a.n + '장 (' + a.pct + '%) · 보유 ' + a.owned + '</span>';
    }).join('');
    const kwInfo = MD.KW_INFO || {};
    const kwKeys = Object.keys(st.kwCounts).filter(function (k) { return st.kwCounts[k] > 0; }).sort(function (a, b) { return (st.kwCounts[b] - st.kwCounts[a]) || (a < b ? -1 : 1); });
    const kwChips = kwKeys.map(function (k) {
      return '<span class="oct-kw" data-kw="' + esc(k) + '">' + esc((kwInfo[k] && kwInfo[k].name) || k) + ' <b>' + st.kwCounts[k] + '</b></span>';
    }).join('') || '<span class="oct-none">키워드 없음</span>';
    const combosHTML = st.combos.length ? st.combos.map(function (cb) { return codexComboHTML(cb, st); }).join('') : '<div class="oct-none">이 종족 전용 복합 시너지는 아직 없습니다.</div>';
    const cardsHTML = st.cards.map(function (c) {
      const url = MD.Art.cardUrl(c.id);
      return '<span class="oct-card ' + (c.owned ? 'owned' : 'locked') + '" data-card-id="' + esc(c.id) + '" data-owned="' + (c.owned ? '1' : '0') + '" data-attr="' + esc(c.attr) + '" data-type="' + esc(c.type) + '" title="' + esc(c.name + (c.owned ? ' · 보유' : ' · 미보유')) + '">' +
        '<img src="' + url + '" data-art-path="' + esc(c.art || ('assets/cards/' + c.id + '.webp')) + '" alt="' + esc(c.name) + '" loading="lazy">' +
        '<b class="oct-cname">' + esc(c.name) + '</b>' +
        '<i class="oct-cown">' + (c.owned ? '보유' : '미보유') + '</i>' +
      '</span>';
    }).join('');
    return '<article class="orig-codex-tribe' + (st.ready ? ' ready' : '') + (isOpen ? ' open' : '') + '" id="orig-codex-tribe-' + esc(tid) + '" data-tribe="' + esc(tid) + '" data-expanded="' + (isOpen ? '1' : '0') + '" data-owned="' + st.owned + '" data-total="' + st.total + '" data-ready="' + (st.ready ? '1' : '0') + '" data-pct="' + st.pct + '" data-combos="' + st.combos.length + '">' +
      '<button type="button" class="oct-head" data-codex-toggle="' + esc(tid) + '" aria-expanded="' + (isOpen ? 'true' : 'false') + '">' +
        '<span class="oct-ico" style="color:' + esc(t.color || '#ffe9b0') + '">' + esc(t.icon) + '</span>' +
        '<span class="oct-main">' +
          '<span class="oct-name">' + esc(t.name) + ' <em>' + st.owned + '/' + st.total + '장 보유</em></span>' +
          '<span class="oct-pass">' + esc(t.passiveName) + ' — ' + esc(t.passiveText) + '</span>' +
          '<span class="oct-prog">' + pctBar + '<span class="oct-pct">12장 완성도 ' + st.pct + '%</span><span class="oct-state ' + (st.ready ? 'ok' : 'no') + '">' + stateTxt + '</span></span>' +
        '</span>' +
        '<span class="oct-caret" aria-hidden="true">' + (isOpen ? '▴' : '▾') + '</span>' +
      '</button>' +
      (isOpen
        ? '<div class="oct-body">' +
            '<section class="oct-sec oct-passive-sec"><h4>🎁 기본 종족 패시브 (12장 전원 같은 종족)</h4><b>' + esc(t.icon + ' ' + t.passiveName) + '</b><span>' + esc(t.passiveText) + '</span><em>' + esc(t.desc || '') + '</em></section>' +
            '<section class="oct-sec oct-combos-sec"><h4>🔗 속성 × 종족 복합 추가 패시브 <small>' + st.combos.length + '종</small></h4>' + combosHTML + '</section>' +
            '<section class="oct-sec oct-own-sec"><h4>📦 보유 현황 & 12장 완성도</h4><div class="oct-ownline">보유 <b>' + st.owned + '</b> / 전체 <b>' + st.total + '</b>장 · 12장 완성도 <b>' + st.pct + '%</b> (' + stateTxt + ') · 수집률 ' + st.ownedPct + '%</div>' + pctBar + '</section>' +
            '<section class="oct-sec oct-attr-sec"><h4>🎨 속성 분포</h4><div class="oct-abar" data-attr-dist="' + esc(attrsN.map(function (a) { return a.attr + ':' + a.n; }).join(',')) + '">' + attrSegs + '</div><div class="oct-alabels">' + attrChips + '</div></section>' +
            '<section class="oct-sec oct-cost-sec"><h4>💠 코스트 분포</h4><div class="oct-costline" data-cost-dist="low:' + st.costDist.low + ',mid:' + st.costDist.mid + ',high:' + st.costDist.high + '">저코(1~2) <b>' + st.costDist.low + '</b> · 중코(3~4) <b>' + st.costDist.mid + '</b> · 고코(5+) <b>' + st.costDist.high + '</b></div></section>' +
            '<section class="oct-sec oct-type-sec"><h4>🃏 크리처 vs 주문</h4><div class="oct-typeline" data-type-dist="creature:' + st.typeDist.creature + ',spell:' + st.typeDist.spell + '">크리처 <b>' + st.typeDist.creature + '</b>장 (' + st.typeDist.creaturePct + '%) · 주문 <b>' + st.typeDist.spell + '</b>장 (' + st.typeDist.spellPct + '%)</div><div class="oct-tbar"><i class="cre" style="width:' + st.typeDist.creaturePct + '%"></i><i class="spe" style="width:' + st.typeDist.spellPct + '%"></i></div></section>' +
            '<section class="oct-sec oct-kw-sec"><h4>⚔ 핵심 키워드 요약</h4><div class="oct-kwchips" data-kw-dist="' + esc(kwKeys.map(function (k) { return k + ':' + st.kwCounts[k]; }).join(',')) + '">' + kwChips + '</div></section>' +
            '<div class="oct-actions"><button type="button" class="btn sm oct-todeck" id="orig-codex-todeck-' + esc(tid) + '" data-codex-to-deck="' + esc(tid) + '">🃏 덱 편성으로 이동 ▶</button><span class="oct-hint">보유 ' + st.owned + '장 · 12장 덱 ' + (st.ready ? '편성 가능!' : (st.need + '장 더 필요')) + '</span></div>' +
            '<section class="oct-sec oct-cards-sec"><h4>🃏 ' + esc(t.name) + ' 카드 목록 <small>보유 ' + st.owned + ' · 미보유 ' + (st.total - st.owned) + '</small></h4><div class="oct-cardgrid" data-codex-cards="' + esc(tid) + '">' + cardsHTML + '</div></section>' +
          '</div>'
        : '') +
    '</article>';
  }
  function renderCodex(el) {
    if (!el) return;
    const sm = codexSummary();
    const list = codexOrderedStats(sm);
    const filtersHTML = CODEX_FILTERS.map(function (f) {
      return '<button type="button" class="orig-codex-fchip' + (codexFilter === f[0] ? ' active' : '') + '" data-codex-filter="' + f[0] + '" aria-pressed="' + (codexFilter === f[0] ? 'true' : 'false') + '">' + esc(f[1]) + '</button>';
    }).join('');
    const listHTML = list.length ? list.map(codexTribeHTML).join('') : '<div class="orig-codex-empty">조건에 맞는 종족이 없습니다 — 보유 카드를 더 모으면 12장 단일 종족 덱을 짤 수 있습니다.</div>';
    el.innerHTML =
      '<div class="orig-quest orig-codex" id="orig-synergy-codex" data-view="codex" data-filter="' + esc(codexFilter) + '" data-tribes="' + sm.tribeCount + '" data-combos="' + sm.comboCount + '" data-ready="' + sm.readyCount + '" data-owned="' + sm.ownedTotal + '" data-total="' + sm.total + '">' +
        '<header class="orig-q-head orig-q-subhead">' +
          '<button type="button" class="orig-q-back" data-qback="hub" aria-label="퀘스트 허브로">◀</button>' +
          '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">SYNERGY CODEX · 분석 도감</div><h1 class="orig-q-title">🧬 종족·속성 조합 도감</h1></div>' +
        '</header>' +
        '<section class="orig-codex-summary" id="orig-codex-summary">' +
          '<div class="ocs-row"><span class="ocs-big"><b>' + sm.tribeCount + '</b>대 종족</span><span class="ocs-big"><b>' + sm.comboCount + '</b>종 복합 시너지</span><span class="ocs-big"><b>' + sm.readyCount + '</b>/' + sm.tribeCount + ' 지금 12장 단일 종족 덱 가능</span></div>' +
          '<div class="ocs-sub">보유 ' + sm.ownedTotal + '/' + sm.total + '장 · 12장 전원 같은 종족이면 <b>기본 종족 패시브</b>, 속성까지 조합과 정확히 일치하면 <b>복합 추가 패시브</b>가 중첩 발동합니다.</div>' +
          '<div class="ocs-rule">🧬 덱 12장 전원 같은 종족 → 기본 패시브 · 🔗 + 속성 일치 → 복합 패시브 중첩 · 카드를 탭해 종족별 분석 펼치기</div>' +
        '</section>' +
        '<div class="orig-codex-filters" id="orig-codex-filters">' + filtersHTML + '</div>' +
        '<div class="orig-codex-list" id="orig-codex-list">' + listHTML + '</div>' +
        '<div class="orig-q-foot">🧬 10대 종족 — 🏹 엘프 · 💀 언데드 · 🩸 뱀파이어 · 🐉 드래곤 · 💧 수생 · 🛡️ 인간 · 💣 고블린 · 🐺 야수 · 🪨 골렘 · ✨ 요정 · 878장 전 카드 종족 매핑 · 덱 편성 화면에서도 실시간 종족 구성 칩을 확인할 수 있습니다.</div>' +
      '</div>';

    if (codexScrollTop) {
      codexScrollTop = false;
      try { el.scrollTop = 0; const sc = document.getElementById('screen-story'); if (sc) sc.scrollTop = 0; } catch (e0) { }
    }
    el.onclick = function (e) {
      const t = e.target && e.target.closest ? e.target.closest('[data-qback],[data-codex-toggle],[data-codex-filter],[data-codex-to-deck],[data-card-id]') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.qback === 'hub') { questView = 'hub'; renderStoryTab(); return; }
      if (t.dataset.codexFilter) { codexFilter = t.dataset.codexFilter; renderStoryTab(); return; }
      if (t.dataset.codexToggle) { const tid = t.dataset.codexToggle; codexOpen[tid] = !codexOpen[tid]; renderStoryTab(); return; }
      if (t.dataset.codexToDeck) {
        try { questView = 'hub'; MD.UI.closeModal(); MD.UI.show('deck'); MD.UI.toast('🃏 덱 편성으로 이동 — 「' + (MD.TRIBES[t.dataset.codexToDeck] || {}).name + '」 종족 카드로 12장 덱을 짜 보세요!', 3000); } catch (e2) { }
        return;
      }
      if (t.dataset.cardId) { try { MD.UI.showCardDetail(t.dataset.cardId, { curLv: 1 }); } catch (e3) { } return; }
    };
  }
  function openCodex(tribe) {
    if (tribe && MD.TRIBES[tribe]) { codexOpen[tribe] = true; }
    codexScrollTop = true;
    questView = 'codex';
    if (MD.UI && MD.UI.current === 'story' && MD.Orig && MD.Orig.Quest && MD.Orig.Quest.view && MD.Orig.Quest.view() === 'codex') renderStoryTab();
    else if (MD.UI) MD.UI.show('story');
  }
  O.Codex = {
    FILTERS: CODEX_FILTERS,
    summary: codexSummary, ordered: function () { return codexOrderedStats(codexSummary()); },
    open: openCodex, render: renderCodex,
    getFilter: function () { return codexFilter; },
    setFilter: function (f) { codexFilter = (f === 'ready' || f === 'pct') ? f : 'all'; return codexFilter; },
    isOpen: function (tid) { return !!codexOpen[tid]; },
    setOpen: function (tid, on) { codexOpen[tid] = !!on; return codexOpen[tid]; }
  };
  O.codexChipHTML = function () {
    const sm = codexSummary();
    return '<button type="button" class="orig-codex-chip" data-open-codex="1" aria-label="종족·속성 조합 도감 열기" title="🧬 종족·속성 조합 도감 — 10대 종족 패시브 · 복합 시너지 ' + sm.comboCount + '종 · 지금 12장 가능 ' + sm.readyCount + '/' + sm.tribeCount + '종"><span>🧬 조합 도감</span></button>';
  };
  /* 덱 편성·카드 도감 상단의 🧬 조합 도감 칩 → 도감 뷰 열기 */
  try {
    document.addEventListener('click', function (e) {
      const b = (e.target && e.target.closest) ? e.target.closest('[data-open-codex]') : null;
      if (!b) return;
      e.preventDefault(); clickSfx(); openCodex();
    });
  } catch (e) { }

  /* ============================================================
     v107: 🏜️ G5 「마법의 사막」 — 10화 (5챕터 × 2화)
     · 해금: G2 「망각의 해안」 20화 완주 또는 ⚡ G3·G4 확장팩 챌린지 6전 완주 또는 관리자(GM)
     · 대화 연출 + 조력자 대여 덱 + 특수 클리어 조건 + 10화 완주 보상 (5,000 G · 💎 200 · 프리미엄 팩)
     · 저장 키: md_g5_cleared · md_g5_claimed
     ============================================================ */
  const G5_DECK = {
    g5_dune_guide: ['g_caravan', 'g_caravan_guard', 'g_knight', 'g_squire', 'g_shieldmaiden', 'g_dwarf', 'n_hyena', 'n_hyena_king', 'n_elephant', 'n_fox', 'n_hawk', 'n_druid'],
    g5_boss_scorpion: ['n_arachne', 'n_venom_spider', 'n_giant_spider', 'n_net_spider', 'n_stalker_spider', 'n_giant_ant', 'n_queen_ant', 'n_wasp', 'n_basilisk', 'n_giant_snake', 'n_giant_worm', 'n_titanoboa'],
    g5_sand_ward: ['m_fire_spirit', 'm_crystal_cave_spirit', 'm_mana_spring_wisp', 'm_wisp', 'm_stone_golem', 'm_runic_golem', 'm_fireball', 'm_firebolt', 'n_sunbeam_blessing', 'n_grace', 'n_druid', 'n_elf'],
    g5_boss_sandspirit: ['m_fire_spirit', 'm_crystal_cave_spirit', 'm_arcane_warden', 'm_mana_spring_wisp', 'm_stone_golem', 'm_runic_golem', 'm_fireball', 'm_firebolt', 'm_firewall', 'm_fire_servant', 'm_imp', 'm_wisp'],
    g5_oasis: ['m_undine_aquora', 'm_water_servant', 'm_jellyfish', 'm_dolphin', 'm_merfolk_sise', 'm_icebolt', 'n_elf', 'n_archer', 'n_druid', 'l_heal', 'l_priest', 'l_blessing'],
    g5_boss_oasis: ['m_undine_aquora', 'm_water_servant', 'm_jellyfish', 'm_dolphin', 'm_merfolk_seris', 'm_icebolt', 'm_ice_mage', 'm_frostshield', 'm_tidal_wave', 'm_tsunami', 'n_elephant', 'n_big_hippo'],
    g5_illusion: ['m_mirror_mage', 'm_beauty_phantom', 'm_wolf_phantom', 'm_hawk_phantom', 'm_hero_phantom', 'm_bear_phantom', 'm_knight_phantom', 'm_witch_phantom', 'l_true_mirror', 'l_priest', 'l_heal', 'l_blessing'],
    g5_boss_mirage: ['m_mirror_mage', 'm_beauty_phantom', 'm_wolf_phantom', 'm_hawk_phantom', 'm_hero_phantom', 'm_bear_phantom', 'm_knight_phantom', 'm_witch_phantom', 'm_shapeshifter', 'm_doppelganger_trauma', 'm_disappear', 'm_illusion_shot'],
    g5_ruin: ['g_dwarf', 'g_relic_guardian', 'g_caravan_guard', 'g_knight', 'g_squire', 'g_gold_golem', 'm_runic_golem', 'm_stone_golem', 'm_arcane_tome', 'm_scholar', 'm_mana_shield', 'm_seal'],
    g5_boss_golem: ['m_runelight_golem', 'm_runic_golem', 'm_stone_golem', 'm_metal_golem', 'm_golem', 'm_siege_golem', 'm_wisdom_golem', 'm_blue_crossbow_golem', 'm_rune_golem_pilot', 'g_gold_golem', 'g_red_crossbow_golem', 'm_arcane_warden'],
    g5_starlight: ['m_star_oracle', 'm_tara_star_archivist', 'm_starlight_librarian', 'm_scholar', 'm_spellscribe', 'm_arcane_tome', 'm_starlight_volley', 'm_starfall_sage', 'l_scholar', 'l_book_of_knowledge', 'l_priest', 'l_heal'],
    g5_boss_scribe: ['m_tara_star_archivist', 'm_spellscribe', 'm_starlight_librarian', 'm_scholar', 'm_arcane_tome', 's_arc_grimoire', 'm_star_library', 'm_altar_of_knowledge', 'm_magic_missile', 'm_icebolt', 'm_fireball', 'm_lightning'],
    g5_fire_tower: ['g_firebomb', 'g_flame_throw', 'g_fire_storm', 'g_volcano_shot', 'g_magma_monster', 'g_phoenix', 'g_red_dragon', 'g_ifrit_paiora', 'm_fireball', 'm_firebolt', 'm_firewall', 'm_flame_barrage'],
    g5_boss_archmage: ['m_astral_archmage', 'm_imen_archmage', 'm_archmage', 'm_mage_genoa', 'm_guild_archmage', 'm_tara_grand_magister', 'm_fire_servant', 'm_fire_spirit', 'm_flame_barrage', 'm_fireball', 'm_firewall', 'm_firebolt'],
    g5_flame_cmd: ['g_ifrit_paiora', 'g_red_dragon', 'g_phoenix', 'g_volcano_barus', 'g_magma_monster', 'g_firebomb', 'g_flame_throw', 'g_fire_storm', 'g_eternal_fire', 'm_fire_servant', 'm_fireball', 'm_flame_barrage'],
    g5_boss_flamecmd: ['g_ifrit_paiora', 'g_red_dragon', 'g_phoenix', 'g_volcano_barus', 'g_magma_monster', 'g_firebomb', 'g_flame_throw', 'g_fire_storm', 'g_eternal_fire', 'g_volcano_shot', 'g_mud_pyromancer', 'g_phoenix_feather'],
    g5_spinx: ['g_gilded_lion', 'g_sunking_arthur', 'g_emperor_kadan', 'g_warlord', 'g_hero_kadan', 'g_gold_golem', 'g_relic_guardian', 'g_oath', 'g_golden_baptism', 'l_sunburst', 'l_blessing', 'l_angel'],
    g5_boss_sphinx: ['g_gilded_lion', 'g_sunking_arthur', 'g_emperor_kadan', 'g_warlord', 'g_hero_kadan', 'g_gold_golem', 'g_relic_guardian', 'g_oath', 'g_golden_baptism', 'g_muster', 'g_nuada', 'g_tarka'],
    g5_sage: ['m_elder_sage_of_ages', 'm_starfall_sage', 'm_elatha', 'm_star_oracle', 'm_star_library', 'm_starlight_volley', 'l_judgment', 'l_blessing', 'l_sunburst', 'n_sunbeam_blessing', 'n_grace', 'n_worldtree'],
    g5_boss_sage: ['m_elatha', 'm_elder_sage_of_ages', 'm_starfall_sage', 'm_star_oracle', 'm_star_library', 'm_starlight_volley', 'm_meteor', 's_armageddon', 'm_arcane_surge', 'm_mana_eruption', 'm_starlight_moth', 'm_thunder'],
  };

  const G5_CHARS = Object.assign({}, G1_CHARS, {
    sahira: { name: '사막의 무녀 사히라', img: 'card:m_star_oracle' },
    jamil: { name: '사막 상인 자밀', img: 'card:g_caravan' },
    scorpion: { name: '붉은 모래 전갈', img: 'card:n_arachne' },
    sandspirit: { name: '모래 정령', img: 'card:m_fire_spirit' },
    oasis: { name: '오아시스 수호자', img: 'card:m_undine_aquora' },
    mirage: { name: '신기루 환술사', img: 'card:b_mirage' },
    golem: { name: '마도 골렘', img: 'card:m_runelight_golem' },
    scribe: { name: '고대 서기관', img: 'card:m_tara_star_archivist' },
    flamemage: { name: '불꽃의 대마도사', img: 'card:m_astral_archmage' },
    flamecmd: { name: '화염 사령관', img: 'card:g_ifrit_paiora' },
    sphinx: { name: '황금 스핑크스', img: 'card:g_gilded_lion' },
    sage: { name: '사막의 현자', img: 'card:m_starfall_sage' },
    narrator: G1_CHARS.narrator
  });
  O.G5_CHARS = G5_CHARS;

  const G5_CHAPTERS = {
    1: '제1장 붉은 모래 언덕',
    2: '제2장 신기루 오아시스',
    3: '제3장 별이 잠든 고대 유적',
    4: '제4장 화염 마법사의 탑',
    5: '제5장 황금 스핑크스의 왕좌'
  };
  O.G5_CHAPTERS = G5_CHAPTERS;

  const G5_STORY = O.G5_STORY = [
    {
      no: 1, chapter: 1, ep: 1, title: '붉은 모래 언덕', stamina: 5,
      bossName: '붉은 모래 전갈', bossImg: 'assets/cards/n_arachne.webp', ai: 'beginner', bossHp: 22,
      loanName: '사막 대상단 덱', loanDeck: G5_DECK.g5_dune_guide, bossDeck: G5_DECK.g5_boss_scorpion,
      objective: { type: 'summonCount', count: 2, winText: '모래 속에서 크리처 소환 성공!', loseText: '소환 연습 실패…' },
      setup: { myRes: { G: 1, N: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '사삭… 붉은 모래 속에서 누가 오는지 보아라.', taunt: '크르륵… 독침을 맞아라!',
      winQuote: '…모래 언덕 너머로 오아시스의 빛이 보인다.', loseQuote: '전갈 떼에게 길이 막혔다…',
      reward: { gold: 300, gems: 12, card: 'n_hyena' },
      script: {
        intro: [
          { who: 'sahira', text: '사막에 오신 것을 환영해요, 에린의 아이. 제 이름은 사히라 — 이 모래의 별을 읽는 무녀예요.' },
          { who: 'sera', text: '뭐야, 모래밖에 없잖아! …저기, 뭐가 움직이는데?' },
          { who: 'sahira', text: '붉은 모래 언덕에는 전갈 떼가 살아요. 먼저 빈 레인에 크리처를 두 번 소환해 길을 열어 보세요.' },
          { who: 'narrator', text: '붉은 모래가 들썩인다. 빈 레인에 크리처를 2회 소환해 전갈 떼를 밀어 내자.' }
        ],
        clear: [{ who: 'sahira', text: '훌륭해요. 모래가 당신의 발자국을 기억했어요.' }],
        fail: [{ who: 'sera', text: '으아, 모래가 눈에 들어왔어! 한 번 더 가자고.' }]
      }
    },
    {
      no: 2, chapter: 1, ep: 2, title: '모래 정령의 속삭임', stamina: 5,
      bossName: '모래 정령', bossImg: 'assets/cards/m_fire_spirit.webp', ai: 'beginner', bossHp: 24,
      loanName: '모래 결속 덱', loanDeck: G5_DECK.g5_sand_ward, bossDeck: G5_DECK.g5_boss_sandspirit,
      objective: { type: 'surviveTurns', turns: 5, winText: '5턴을 버텨 냈다!', loseText: '모래에 발이 묶였다…' },
      setup: { myRes: { M: 1, N: 1 }, enemyField: [{ lane: 2, card: 'm_wisp', lv: 1, atk: 1, hp: 2 }] },
      scriptedAi: { mode: 'passive' },
      quote: '…따뜻한 모래가 네 발목을 붙잡으리라.', taunt: '…도망칠 수 없다…',
      winQuote: '…모래가 고개를 숙였다. 길이 열린다.', loseQuote: '모래에 발이 묶였다…',
      reward: { gold: 320, gems: 12, card: 'm_fire_spirit' },
      script: {
        intro: [
          { who: 'remiel', text: '…모래가 스스로 움직인다.' },
          { who: 'sahira', text: '사막의 마법이 깨어난 거예요. 모래 정령이 우리를 시험하고 있어요.' },
          { who: 'elis', text: '5턴만 버티면 정령도 길을 비켜 줄 거예요. 제가 뒤를 지킬게요.' },
          { who: 'narrator', text: '모래 정령이 회오리를 일으킨다. 5턴을 버텨 모래의 길을 열자!' }
        ],
        clear: [{ who: 'sahira', text: '모래의 별이 길을 열었어요. 오아시스는 멀지 않았어요.' }],
        fail: [{ who: 'elis', text: '모래의 무게에 밀렸어요… 다시 한 번 버텨 봐요.' }]
      }
    },
    {
      no: 3, chapter: 2, ep: 1, title: '신기루 오아시스', stamina: 5,
      bossName: '오아시스 수호자', bossImg: 'assets/cards/m_undine_aquora.webp', ai: 'intermediate', bossHp: 26,
      loanName: '오아시스 정찰 덱', loanDeck: G5_DECK.g5_oasis, bossDeck: G5_DECK.g5_boss_oasis,
      objective: { type: 'protectUnit', turns: 4, name: '오아시스 샘물 수호자', winText: '샘물을 4턴 지켜 냈다!', loseText: '샘물이 모래에 묻혔다…' },
      setup: { myRes: { M: 1, L: 1 }, myField: [{ lane: 1, card: 'n_lifespring_warden', lv: 1, tag: 'protect', protected: true, name: '오아시스 샘물 수호자', hp: 6, atk: 1 }], enemyField: [{ lane: 3, card: 'm_water_servant', lv: 1, atk: 1, hp: 2 }] },
      scriptedAi: { mode: 'passive' },
      quote: '이 샘물은 사막의 목숨이다. 함부로 손대지 마라.', taunt: '물이 모든 것을 씻어 내리라.',
      winQuote: '…샘물이 다시 맑아졌다. 가라, 순례자여.', loseQuote: '샘물이 모래에 잠겼다…',
      reward: { gold: 340, gems: 15, card: 'm_water_servant' },
      script: {
        intro: [
          { who: 'sera', text: '와! 진짜 오아시스다! 물이 반짝여!' },
          { who: 'jamil', text: '잠깐, 손대지 마! 그 샘물엔 수호자가 깃들어 있소. 함부로 다가가면 목숨을 잃지.' },
          { who: 'elis', text: '샘물 곁의 수호자를 4턴 동안 지켜 내면 수호자께서 길을 허락하실 거예요.' },
          { who: 'narrator', text: '오아시스의 샘물이 소용돌이친다. 샘물 수호자를 4턴 지켜 내자!' }
        ],
        clear: [{ who: 'jamil', text: '훗, 이 샘물을 지켜 낸 이는 오랜만이오. 자, 이 카드를 받으시오.' }],
        fail: [{ who: 'sera', text: '물이… 또 사라지고 있어! 다시 지켜 보자!' }]
      }
    },
    {
      no: 4, chapter: 2, ep: 2, title: '신기루의 환술사', stamina: 5,
      bossName: '신기루 환술사', bossImg: 'assets/cards/b_mirage.webp', ai: 'intermediate', bossHp: 26,
      loanName: '환영을 꿰뚫는 덱', loanDeck: G5_DECK.g5_illusion, bossDeck: G5_DECK.g5_boss_mirage,
      objective: { type: 'killTarget', target: { tag: 'mirage', name: '신기루의 환영' }, count: 1, withinTurns: 5, winText: '환영을 꿰뚫었다!', loseText: '환영 속에서 길을 잃었다…' },
      setup: { myRes: { M: 1, L: 1 }, enemyField: [{ lane: 2, card: 'm_beauty_phantom', lv: 1, tag: 'mirage', name: '신기루의 환영', atk: 2, hp: 6 }], enemyRes: { M: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '어머, 내가 보이니? 아니면 저쪽이 진짜일까~?', taunt: '어느 쪽을 노려도 다 환영이야~',
      winQuote: '…치, 진짜를 찾아냈네. 오아시스 뒤의 길은 열어 줄게.', loseQuote: '환영에게 속아 샘을 잃었다…',
      reward: { gold: 360, gems: 15, card: 'm_mirror_mage' },
      script: {
        intro: [
          { who: 'sahira', text: '이 오아시스… 사실은 신기루일지도 몰라요. 사막의 환술사가 길을 접고 있어요.' },
          { who: 'remiel', text: '…저기 샘물이 두 개다.' },
          { who: 'sera', text: '뭐? 같은 게 두 개? 그럼 하나는 가짜네!' },
          { who: 'narrator', text: '환술사가 수많은 환영을 만들어 낸다. 5턴 안에 신기루의 환영을 꿰뚫자!' }
        ],
        clear: [{ who: 'sahira', text: '환영이 걷히니 진짜 길이 보여요. 사막은 거짓 너머에 진실을 감춰요.' }],
        fail: [{ who: 'remiel', text: '…환영이 너무 많았다.' }]
      }
    },
    {
      no: 5, chapter: 3, ep: 1, title: '별이 잠든 고대 유적', stamina: 5,
      bossName: '마도 골렘', bossImg: 'assets/cards/m_runelight_golem.webp', ai: 'intermediate', bossHp: 28,
      loanName: '유적 탐험 덱', loanDeck: G5_DECK.g5_ruin, bossDeck: G5_DECK.g5_boss_golem,
      objective: { type: 'playCard', kind: 'creature', count: 3, winText: '유적의 골렘 3체 소환!', loseText: '골렘 소환 실패…' },
      setup: { myRes: { G: 1, M: 1 }, enemyField: [{ lane: 1, card: 'm_golem', lv: 1, atk: 2, hp: 4 }] },
      scriptedAi: { mode: 'passive' },
      quote: '…침입자… 별의 기록을… 지켜라…', taunt: '…기동… 룬이… 빛난다…',
      winQuote: '…코드… 해제… 깊은 곳의… 별이… 깨어난다…', loseQuote: '골렘의 룬이 길을 막았다…',
      reward: { gold: 380, gems: 18, card: 'm_runic_golem' },
      script: {
        intro: [
          { who: 'elis', text: '저 거대한 돌문… 사막의 유적이군요. 별이 잠든다는 전설이 있어요.' },
          { who: 'sahira', text: '마도 골렘은 침입자를 가리지 않아요. 룬빛이 꺼지기 전에 우리 크리처를 세워야 해요.' },
          { who: 'remiel', text: '…골렘 안에 별빛이 들어 있다.' },
          { who: 'narrator', text: '유적의 수호 골렘이 깨어난다. 크리처를 3회 소환해 골렘의 룬을 멈추자!' }
        ],
        clear: [{ who: 'elis', text: '골렘이 멈췄습니다… 문이 열렸어요. 저 안쪽에 서기관의 석실이 있어요.' }],
        fail: [{ who: 'sahira', text: '룬빛이 너무 강해요… 다시 도전해 볼까요?' }]
      }
    },
    {
      no: 6, chapter: 3, ep: 2, title: '고대 서기관의 석실', stamina: 5,
      bossName: '고대 서기관', bossImg: 'assets/cards/m_tara_star_archivist.webp', ai: 'intermediate', bossHp: 28,
      loanName: '별빛 기록 덱', loanDeck: G5_DECK.g5_starlight, bossDeck: G5_DECK.g5_boss_scribe,
      objective: { type: 'killTarget', target: { tag: 'tome', name: '고대 마도서' }, count: 1, withinTurns: 4, winText: '고대 마도서 봉인!', loseText: '마도서가 스스로를 닫지 않았다…' },
      setup: { myRes: { M: 1, L: 1 }, enemyField: [{ lane: 2, card: 'm_star_library', lv: 1, tag: 'tome', name: '고대 마도서', atk: 1, hp: 8 }], enemyRes: { M: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '별이 잠든 기록에 손을 대려는 자인가.', taunt: '한 줄도 놓치지 않고 기록해 두겠다.',
      winQuote: '…기록이 열렸다. 모래 아래의 별이 길을 가리킨다.', loseQuote: '기록의 봉인이 풀리지 않았다…',
      reward: { gold: 400, gems: 18, card: 'm_spellscribe' },
      script: {
        intro: [
          { who: 'scribe', text: '여기는 별이 잠든 서고. 침입자의 이름을 기록 중이다.' },
          { who: 'sahira', text: '저 서기관이 매개 없이 끄는 마도서… 4턴 안에 봉인하지 못하면 어디로든 도망가요.' },
          { who: 'remiel', text: '…그 마도서를 먼저 끊는다.' },
          { who: 'narrator', text: '고대 마도서가 페이지를 뒤집는다. 4턴 안에 고대 마도서를 격파하자!' }
        ],
        clear: [{ who: 'scribe', text: '…기록이 끝났다. 사막 북쪽, 화염의 탑으로 가라. 별의 열쇠가 너희를 기다린다.' }],
        fail: [{ who: 'elis', text: '마도서가 더 강해졌어요… 다시 봉인을 노려 봐요.' }]
      }
    },
    {
      no: 7, chapter: 4, ep: 1, title: '화염 마법사의 탑', stamina: 5,
      bossName: '불꽃의 대마도사', bossImg: 'assets/cards/m_astral_archmage.webp', ai: 'master', bossHp: 30,
      loanName: '화염의 탑 공략 덱', loanDeck: G5_DECK.g5_fire_tower, bossDeck: G5_DECK.g5_boss_archmage,
      objective: { type: 'playCard', kind: 'spell', count: 3, winText: '화염 주문 3회 발동!', loseText: '화염 주문이 막혔다…' },
      setup: { myRes: { G: 1, M: 2 }, enemyField: [{ lane: 2, card: 'm_fire_servant', lv: 1, atk: 2, hp: 3 }], enemyRes: { M: 2 } },
      scriptedAi: { mode: 'passive' },
      quote: '이 탑의 불꽃은 천 년을 태워 왔다. 네 잿더미도 여기 남으리라.', taunt: '타올라라, 나의 불꽃!',
      winQuote: '…불꽃이 꺼지지 않는다… 위층의 사령관이 기다린다.', loseQuote: '불꽃에 모든 것을 태워졌다…',
      reward: { gold: 420, gems: 20, card: 'm_fire_servant' },
      script: {
        intro: [
          { who: 'sera', text: '뜨거워…! 저 탑, 불꽃이 뿜어져 나오고 있어!' },
          { who: 'sahira', text: '불꽃의 대마도사가 탑 꼭대기의 별을 불로 봉인하고 있어요. 화염 주문으로 맞불을 놓아야 해요.' },
          { who: 'elis', text: '3번의 주문이면 탑의 불꽃 결계가 흔들릴 거예요.' },
          { who: 'narrator', text: '탑의 불길이 뛰어오른다. 화염 주문을 3회 발동해 불꽃의 봉인을 깨자!' }
        ],
        clear: [{ who: 'sera', text: '불길이 잠깐 꺾였어! 지금 올라가자!' }],
        fail: [{ who: 'sahira', text: '불꽃이 너무 뜨거워요… 물러섰다가 다시 가요.' }]
      }
    },
    {
      no: 8, chapter: 4, ep: 2, title: '화염 사령관의 불길', stamina: 5,
      bossName: '화염 사령관', bossImg: 'assets/cards/g_ifrit_paiora.webp', ai: 'master', bossHp: 30,
      loanName: '화염 사령부 덱', loanDeck: G5_DECK.g5_flame_cmd, bossDeck: G5_DECK.g5_boss_flamecmd,
      objective: { type: 'killTarget', target: { tag: 'flame_guard', name: '화염 정예병' }, count: 1, withinTurns: 5, winText: '화염 정예병 격파!', loseText: '화염에 밀려났다…' },
      setup: { myRes: { G: 2, M: 1 }, enemyField: [{ lane: 1, card: 'g_red_dragon', lv: 1, tag: 'flame_guard', name: '화염 정예병', atk: 3, hp: 8 }], enemyRes: { G: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '불꽃의 탑을 오른 자여, 내 정예병을 꺾어 보아라.', taunt: '불길이 모든 것을 삼킨다!',
      winQuote: '…불꽃이 잦아든다. 탑 꼭대기의 별이 모습을 드러냈다.', loseQuote: '화염 사령관의 불길이 길을 막았다…',
      reward: { gold: 450, gems: 20, card: 'g_phoenix' },
      script: {
        intro: [
          { who: 'flamecmd', text: '탑의 불꽃을 지키는 것이 내 임무다. 정예병의 불길을 뚫어 보아라.' },
          { who: 'remiel', text: '…정예병이 앞을 막는다.' },
          { who: 'sahira', text: '저 정예병부터 쓰러뜨려야 사령관의 불길이 약해져요! 5턴 안에 부탁해요!' },
          { who: 'narrator', text: '화염 사령관의 정예병이 불길을 내뿜는다. 5턴 안에 화염 정예병을 격파하자!' }
        ],
        clear: [{ who: 'sera', text: '정예병이 쓰러졌어! 사령관도 물러나고 있어!' }],
        fail: [{ who: 'remiel', text: '…불길이 너무 거셌다.' }]
      }
    },
    {
      no: 9, chapter: 5, ep: 1, title: '황금 스핑크스의 왕좌', stamina: 5,
      bossName: '황금 스핑크스', bossImg: 'assets/cards/g_gilded_lion.webp', ai: 'master', bossHp: 34,
      loanName: '황금 왕좌 도전 덱', loanDeck: G5_DECK.g5_spinx, bossDeck: G5_DECK.g5_boss_sphinx,
      objective: { type: 'killTarget', target: { tag: 'sphinx_guard', name: '황금 수호병' }, count: 1, withinTurns: 5, winText: '황금 수호병 돌파!', loseText: '황금의 벽에 막혔다…' },
      setup: { myRes: { G: 2, L: 1 }, enemyField: [{ lane: 2, card: 'g_gold_golem', lv: 1, tag: 'sphinx_guard', name: '황금 수호병', atk: 3, hp: 9 }], enemyRes: { G: 2 } },
      scriptedAi: { mode: 'passive' },
      quote: '수수께끼를 풀지 못한 자는 황금 모래에 묻히리라.', taunt: '황금이 모든 것을 압도한다!',
      winQuote: '…왕좌의 문이 열렸다. 현자가 너를 기다린다.', loseQuote: '황금의 무게에 짓눌렸다…',
      reward: { gold: 500, gems: 25, card: 'g_gold_golem' },
      script: {
        intro: [
          { who: 'sahira', text: '황금 스핑크스의 왕좌… 별이 잠든 사막의 심장이에요.' },
          { who: 'sphinx', text: '에린에서 온 자여, 왕좌에 오르려면 먼저 나의 황금 수호병을 넘어라.' },
          { who: 'sera', text: '수호병? 저 커다란 황금 골렘 말이야? 5턴 안에 부수면 되는 거지?' },
          { who: 'narrator', text: '황금 모래가 일어선다. 5턴 안에 황금 수호병을 돌파하자!' }
        ],
        clear: [{ who: 'sphinx', text: '…훌륭하다. 왕좌 너머의 길을 열어 주마. 현자가 너를 기다린다.' }],
        fail: [{ who: 'elis', text: '황금의 벽이 두껍습니다… 다시 도전해 봐요.' }]
      }
    },
    {
      no: 10, chapter: 5, ep: 2, title: '사막의 현자', stamina: 5,
      bossName: '사막의 현자', bossImg: 'assets/cards/m_starfall_sage.webp', ai: 'master', bossHp: 36,
      loanName: '현자의 시험 덱', loanDeck: G5_DECK.g5_sage, bossDeck: G5_DECK.g5_boss_sage,
      objective: { type: 'killTarget', target: { tag: 'sage', name: '사막의 현자' }, count: 1, winText: '사막의 현자 격파!', loseText: '현자의 별빛 앞에 무릎을 꿇었다…' },
      setup: { myRes: { M: 2, L: 1 }, enemyField: [{ lane: 2, card: 'm_starfall_sage', lv: 1, tag: 'sage', name: '사막의 현자', atk: 3, hp: 11 }], enemyRes: { M: 2, L: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '별이 잠든 사막의 끝에 온 것을 환영하노라. 나의 별빛을 꺾어 보아라.', taunt: '별빛이여, 길을 밝혀라!',
      winQuote: '…훌륭하다. 사막의 별은 이제 그대의 것이다. 그러나 북쪽 칠흑의 제국이 눈을 떴으니…', loseQuote: '현자의 별빛에 길이 가려졌다…',
      reward: { gold: 800, gems: 40, card: 'm_star_oracle' },
      script: {
        intro: [
          { who: 'sage', text: '나는 사막의 현자. 잠든 별이 깨어나면 북쪽의 칠흑도 함께 깨어난다는 것을 알고 있느냐.' },
          { who: 'sahira', text: '현자님… 사막의 별을 지키는 마지막 수호자시죠.' },
          { who: 'remiel', text: '…우리는 그 별을 지켜야 한다. 칠흑이 오기 전에.' },
          { who: 'narrator', text: '현자의 별빛이 사막을 가득 채운다. 사막의 현자를 꺾어 잠든 별을 깨우자!' }
        ],
        clear: [{ who: 'sage', text: '…사막의 시험을 통과하였다. 별의 열쇠를 가져가라. 칠흑의 제국이 기다린다.' }],
        fail: [{ who: 'sahira', text: '현자님의 별빛은 아직 너무 강해요… 다시 도전해요!' }]
      }
    }
  ];

  /* ---------- G5 진행도 저장 (md_g5_cleared) · 완주 보상 (md_g5_claimed) ---------- */
  const G5_KEY = 'md_g5_cleared';
  const G5_CLAIM_KEY = 'md_g5_claimed';
  const G5_FINAL_REWARD = { gold: 5000, gems: 200, packs: [{ id: 'royal', n: 1 }, { id: 'premium', n: 2 }], exp: 100 };
  function g5Cleared() {
    try { const a = Store().get(G5_KEY, []); return Array.isArray(a) ? a.slice() : []; } catch (e) { return []; }
  }
  function g5Save(list) {
    try { Store().set(G5_KEY, list.slice()); } catch (e) { }
  }
  function g5ByNo(no) { return G5_STORY.find(function (e) { return e.no === Number(no); }) || null; }
  function g5IsCleared(no) { return g5Cleared().indexOf(Number(no)) >= 0; }
  function g5EpisodeUnlocked(no) { return Number(no) === 1 || g5IsCleared(Number(no) - 1); }
  function g5Next() {
    for (let i = 0; i < G5_STORY.length; i++) { if (!g5IsCleared(G5_STORY[i].no)) return G5_STORY[i]; }
    return null;
  }
  function g5Label(ep) { return ep.chapter + '-' + ep.ep + ' ' + ep.title; }
  /* G5 해금 — G4 「빛과 어둠」 10화 완주 또는 G2 「망각의 해안」 20화 완주 또는 기존 ⚡ G3·G4 확장팩 챌린지 6전 완주 또는 관리자(GM) */
  function g5SeriesUnlocked() {
    try { if (Core() && Core().isOwner && Core().isOwner()) return true; } catch (e) { }
    return g2Cleared().length >= G2_STORY.length || g4Cleared().length >= G4_STORY.length || g34Cleared().length >= G34_STAGES.length;
  }
  function g5Claimed() {
    try { return !!Store().get(G5_CLAIM_KEY, false); } catch (e) { return false; }
  }
  /* 10화 전 화 완주 보상 — 중복 수령 차단(md_g5_claimed) */
  function g5ClaimCompletion() {
    const C = Core();
    if (!C) return { ok: false, reason: 'no_core' };
    if (g5Cleared().length < G5_STORY.length) return { ok: false, reason: 'not_cleared', cleared: g5Cleared().length };
    if (g5Claimed()) return { ok: false, reason: 'already' };
    const rw = G5_FINAL_REWARD; const rewards = [];
    try { Store().set(G5_CLAIM_KEY, true); } catch (e) { }
    if (rw.gold) { C.addGold(rw.gold); rewards.push({ txt: '💰 +' + fmt(rw.gold) + ' G' }); }
    if (rw.gems) { C.addGems(rw.gems); rewards.push({ txt: '💎 +' + rw.gems }); }
    (rw.packs || []).forEach(function (p) {
      if (C.addOwnedPack && C.addOwnedPack(p.id, p.n)) {
        const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {};
        rewards.push({ txt: '🎒 ' + (pk.short || pk.name || p.id) + ' ×' + p.n });
      }
    });
    try { C.addExp(rw.exp || 100); rewards.push({ txt: '⭐ EXP +' + (rw.exp || 100) }); } catch (e) { }
    return { ok: true, rewards: rewards };
  }
  O.G5 = {
    KEY: G5_KEY, CLAIM_KEY: G5_CLAIM_KEY, FINAL_REWARD: G5_FINAL_REWARD, TOTAL: G5_STORY.length,
    cleared: g5Cleared, save: g5Save, byNo: g5ByNo, isCleared: g5IsCleared, unlocked: g5EpisodeUnlocked,
    next: g5Next, label: g5Label, CHAPTERS: G5_CHAPTERS, seriesUnlocked: g5SeriesUnlocked,
    claimed: g5Claimed, claimCompletion: g5ClaimCompletion
  };

  /* ---------- G5 대화 연출 · 전투 · 보상 (v107) ---------- */
  let dlg5 = null;   /* { no, step } */
  function openG5Episode(no) {
    const ep = g5ByNo(no); if (!ep) return false;
    if (!g5SeriesUnlocked()) { toast('G4 「빛과 어둠」 10화 또는 G2 「망각의 해안」 20화를 완주하면 G5가 해금됩니다'); return false; }
    if (!g5EpisodeUnlocked(no) && !mapGM()) { toast('이전 화를 먼저 클리어해야 해금됩니다'); return false; }
    dlg5 = { no: ep.no, step: 0 };
    const lines = (ep.script && ep.script.intro) ? ep.script.intro : [];
    if (!lines.length) { dlg5 = null; return Quest.startG5Battle(no); }
    UI().modal('<div class="orig-g1-dlg" id="orig-g5-dialog" data-series="g5"></div>', {
      cls: 'orig-g1-dialog-modal', backdropClose: false,
      onMount: function (m) {
        const root = m.querySelector('#orig-g5-dialog'); if (!root) return;
        root.onclick = function (e) {
          const b = e.target.closest ? e.target.closest('button') : null;
          if (!b) return;
          if (b.id === 'orig-g5-dlg-skip') { clickSfx(); const n = dlg5 ? dlg5.no : ep.no; dlg5 = null; UI().closeModal(); Quest.startG5Battle(n); return; }
          if (b.id === 'orig-g5-dlg-next') {
            clickSfx();
            const n = dlg5 ? dlg5.no : ep.no; const e2 = g5ByNo(n); const total = (e2.script && e2.script.intro) ? e2.script.intro.length : 0;
            if (dlg5 && dlg5.step + 1 < total) { dlg5.step += 1; renderG5Dialog(); }
            else { dlg5 = null; UI().closeModal(); Quest.startG5Battle(n); }
          }
        };
        renderG5Dialog();
      }
    });
    return true;
  }
  function renderG5Dialog() {
    const root = document.getElementById('orig-g5-dialog'); if (!root || !dlg5) return;
    const ep = g5ByNo(dlg5.no); if (!ep) return;
    const lines = (ep.script && ep.script.intro) ? ep.script.intro : [];
    const step = Math.max(0, Math.min(lines.length - 1, dlg5.step));
    const ln = lines[step] || { who: 'narrator', text: '' };
    const ch = G5_CHARS[ln.who] || G5_CHARS.narrator;
    const last = step >= lines.length - 1;
    const deck = (ep.loanDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    const deckHTML = deck.map(function (id) {
      const c = MD.CARD[id]; if (!c) return '';
      const path = c.art || ('assets/cards/' + id + '.webp');
      return '<div class="orig-g1-dlg-deck-card orig-g5-dlg-deck-card" data-card-id="' + esc(id) + '" data-attr="' + esc(c.attr) + '"><img src="' + MD.Art.cardUrl(id) + '" data-art-path="' + esc(path) + '" alt="' + esc(c.name) + '"><span>' + esc(c.name) + '</span></div>';
    }).join('');
    root.dataset.ep = String(ep.no); root.dataset.step = String(step); root.dataset.total = String(lines.length); root.dataset.who = ln.who || ''; root.dataset.series = 'g5';
    root.innerHTML =
      '<div class="orig-g1-dlg-top">' +
        '<span class="orig-g1-dlg-ch">G5 · ' + esc(G5_CHAPTERS[ep.chapter] || '') + ' · ' + ep.chapter + '-' + ep.ep + '</span>' +
        '<span class="orig-g1-dlg-step" id="orig-g5-dlg-step">' + (step + 1) + ' / ' + lines.length + '</span>' +
      '</div>' +
      '<div class="orig-g1-dlg-scene">' +
        '<div class="orig-g1-dlg-portrait' + (ln.who === 'narrator' ? ' narr' : '') + '" id="orig-g5-dlg-portrait">' + charImgHTML(ln.who, G5_CHARS) + '</div>' +
        '<div class="orig-g1-dlg-say">' +
          '<span class="orig-g1-dlg-name" id="orig-g5-dlg-name">' + esc(ch.name) + '</span>' +
          '<div class="orig-g1-dlg-bubble" id="orig-g5-dlg-text">' + esc(ln.text || '') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="orig-g1-dlg-deck" id="orig-g5-dlg-deck">' +
        '<div class="orig-g1-dlg-deck-head"><b>🎴 조력자 대여 덱</b><span class="orig-g1-dlg-deck-name" id="orig-g5-dlg-deck-name">' + esc(ep.loanName || '대여 덱') + ' · ' + deck.length + '장</span><span class="orig-g1-dlg-objwrap" id="orig-g5-dlg-objective">' + objectiveChip(ep.objective) + '</span></div>' +
        '<div class="orig-g1-dlg-deck-grid">' + deckHTML + '</div>' +
        '<div class="orig-g1-dlg-deck-note">💡 내 덱 선택 없이 이 대여 덱으로 바로 도전합니다. ' + esc(ep.title) + ' — ' + esc(ep.bossName) + '</div>' +
      '</div>' +
      '<div class="orig-g1-dlg-actions">' +
        '<button type="button" class="btn ghost" id="orig-g5-dlg-skip">건너뛰기</button>' +
        '<button type="button" class="btn" id="orig-g5-dlg-next">' + (last ? '⚔ 전투 시작' : '다음 ▶') + '</button>' +
      '</div>';
  }

  function startG5Battle(no) {
    const ep = g5ByNo(no); if (!ep) return false;
    const C = Core(), E2 = E();
    if (!C || !E2) return false;
    if (!g5SeriesUnlocked()) { toast('G4 「빛과 어둠」 10화 또는 G2 「망각의 해안」 20화를 완주하면 G5가 해금됩니다'); return false; }
    const cost = ep.stamina || 5;
    const st = Stamina.spend(cost);
    if (!st.ok) { toast('스태미나가 부족합니다 (필요 ⚡' + cost + ' — 현재 ' + st.cur + ')'); openStaminaModal(); return false; }
    const loan = (ep.loanDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    const boss = (ep.bossDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    if (loan.length !== 12 || boss.length !== 12) { toast('스테이지 덱 데이터 오류'); return false; }
    const stage = { no: ep.no, title: ep.title, bossName: ep.bossName, bossImg: ep.bossImg, quote: ep.quote, taunt: ep.taunt, passiveText: '' };
    const meta = { g5: true, g1: false, g2: false, g34: false, epNo: ep.no, chapter: ep.chapter, stage: stage, aiLevel: ep.ai, objective: ep.objective || null, setup: ep.setup || null, scriptedAi: ep.scriptedAi || null, dayEffect: null, loan: true, deckRef: 'loan', deckCards: loan.slice() };
    let state;
    try {
      state = E2.newGame({
        seed: rnd(1e9) + 1, mode: 'story', meta: meta,
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: '레미엘', deck: loan.slice(), deckName: ep.loanName, heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
        p1: { uid: 'g5boss' + ep.no, name: ep.bossName, heroImg: ep.bossImg, heroName: G5_CHAPTERS[ep.chapter] || ep.title, deck: boss.slice(), deckName: '보스 덱', isAI: true, ai: ep.ai, bossHp: ep.bossHp || 25 }
      });
    } catch (e) { console.error('g5 newGame', e); toast('전투를 시작할 수 없습니다'); return false; }
    MD.Battle.start({
      state: state, myIdx: 0, mode: 'story', meta: meta,
      onFinish: function (win, s) { finishG5Battle(ep.no, win, s); },
      onForfeit: function () { }
    });
    return true;
  }

  function finishG5Battle(no, win, s) {
    try {
      const ep = g5ByNo(no); if (!ep) return;
      const C = Core();
      const rw = ep.reward || { gold: 300, gems: 12 };
      const failLn = (ep.script && ep.script.fail && ep.script.fail[0]) || null;
      const clearLn = (ep.script && ep.script.clear && ep.script.clear[0]) || null;
      if (win) {
        const first = !g5IsCleared(no);
        const rewards = [];
        if (first) {
          const list = g5Cleared(); if (list.indexOf(no) < 0) list.push(no); g5Save(list);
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
        const next = g5ByNo(no + 1);
        const buttons = [];
        if (next) buttons.push({ label: '▶ 다음 화 — ' + g5Label(next), cls: 'lg', onClick: function () { questView = 'g5'; UI().show('story'); setTimeout(function () { Quest.openG5Episode(next.no); }, 140); } });
        if (!next && !g5Claimed() && g5Cleared().length >= G5_STORY.length) {
          buttons.push({ label: '🏆 G5 10화 완주 보상 받기', cls: 'lg', onClick: function () { questView = 'g5'; Quest.claimG5(); } });
        }
        buttons.push({ label: '스토리 목록', cls: (next || !buttons.length) ? '' : 'lg', onClick: function () { questView = 'g5'; UI().show('story'); } });
        buttons.push({ label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; UI().show('story'); } });
        const objTxt = (ep.objective && s && (s.winReason === 'objective' || s.winReason === 'turnLimit' || s.winReason === 'hp')) ? ('🎯 ' + (s.winReason === 'objective' ? (ep.objective.winText || '특수 조건 달성!') : '전투 승리!') + ' · ') : '';
        Packs().showResult({
          win: true, title: 'VICTORY',
          sub: objTxt + '“' + ep.winQuote + '” — ' + ep.bossName + ' 격파!' + (first && next ? ' · 🔓 ' + next.chapter + '-' + next.ep + ' 「' + next.title + '」 해금!' : '') + (first && !next ? ' · 🏆 G5 「마법의 사막」 10화 완주! 완주 보상을 받으세요!' : ''),
          rewards: rewards, buttons: buttons
        });
        if (clearLn) {
          const ch = G5_CHARS[clearLn.who] || G5_CHARS.narrator;
          setTimeout(function () { toast('💬 ' + ch.name + ': ' + clearLn.text, 3200); }, 650);
        }
        if (first && next) setTimeout(function () { toast('🔓 ' + next.chapter + '-' + next.ep + ' 「' + next.title + '」 해금!', 3000); }, 420);
        /* v107: 🔁 GM 연속 자동 — G5 승리 시 다음 화 자동 진입 (10화 완주 시 정지) */
        if (next) autoContinue({ mode: 'g5', label: 'G5 ' + g5Label(next) + ' 「' + next.title + '」 자동 진입', delay: 1500, run: function () { return startG5Battle(next.no); } });
        else autoStop('🔁 연속 자동 정지 — 🏜️ G5 마법의 사막 10화 완주!');
      } else {
        const objFail = ep.objective && s && (s.winReason === 'objectiveFail' || s.winReason === 'turnLimit');
        Packs().showResult({
          win: false, title: 'DEFEAT',
          sub: (objFail ? '🎯 ' + (ep.objective.loseText || '특수 조건 실패…') + ' · ' : '') + '“' + ep.loseQuote + '” — ' + ep.bossName + '에게 패배했습니다',
          rewards: [{ txt: failLn ? ('💬 ' + ((G5_CHARS[failLn.who] || G5_CHARS.narrator).name) + ': ' + failLn.text) : '💬 다시 한 번 도전해 보자.' }],
          buttons: [
            { label: '다시 도전', cls: 'lg', onClick: function () { questView = 'g5'; Quest.startG5Battle(no); } },
            { label: '스토리 목록', cls: 'ghost', onClick: function () { questView = 'g5'; UI().show('story'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; UI().show('story'); } }
          ]
        });
        autoStop('🔁 연속 자동 정지 — 🏜️ G5 ' + no + '화 패배');
      }
    } catch (e) {
      console.error('finishG5Battle error', e);
      try { Packs().showResult({ win: !!win, title: win ? 'VICTORY' : 'DEFEAT', sub: '결과 처리 중 오류', rewards: [], buttons: [{ label: '스토리 목록', cls: 'lg', onClick: function () { questView = 'g5'; UI().show('story'); } }] }); } catch (e2) { }
    }
  }

  function claimG5AndShow() {
    const r = g5ClaimCompletion();
    if (!r.ok) {
      toast(r.reason === 'already' ? '이미 G5 완주 보상을 받았습니다' : '아직 10화를 모두 클리어하지 않았습니다');
      return r;
    }
    Packs().showResult({
      win: true, title: 'G5 COMPLETE',
      sub: '🏜️ G5 「마법의 사막」 10화 완주! 잠든 별이 깨어나 사막에 황금빛이 내렸습니다.',
      rewards: r.rewards,
      buttons: [
        { label: 'G5 스토리 목록', cls: 'lg', onClick: function () { questView = 'g5'; if (MD.UI.current === 'story') renderStoryTab(); else MD.UI.show('story'); } },
        { label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; if (MD.UI.current === 'story') renderStoryTab(); else MD.UI.show('story'); } }
      ]
    });
    return r;
  }

  function g5EpCardHTML(ep, opts) {
    opts = opts || {};
    const cleared = g5IsCleared(ep.no);
    const unlocked = g5EpisodeUnlocked(ep.no);
    const isNext = opts.isNext;
    const cls = 'orig-g5-ep' + (cleared ? ' cleared' : '') + (unlocked ? '' : ' locked') + (isNext ? ' next-target' : '');
    const stTxt = !unlocked ? '🔒' : (cleared ? '✔ 클리어' : (isNext ? '▶ 지금 진행' : '도전'));
    const rw = ep.reward || {};
    return '<div class="' + cls + '" data-g5-no="' + ep.no + '" data-state="' + (!unlocked ? 'locked' : (cleared ? 'cleared' : (isNext ? 'next' : 'open'))) + '" role="button" tabindex="0">' +
      '<div class="orig-g5-ep-thumb"><img src="' + MD.Art.url(ep.bossImg) + '" data-art-path="' + esc(ep.bossImg) + '" alt=""></div>' +
      '<div class="orig-g5-ep-body">' +
        '<div class="orig-g5-ep-no">' + ep.chapter + '-' + ep.ep + (isNext ? ' <span class="orig-g5-badge next">▶ 지금 진행할 화</span>' : '') + (cleared ? ' <span class="orig-g5-badge ok">✔ 클리어</span>' : '') + (!unlocked ? ' <span class="orig-g5-badge no">🔒 이전 화 클리어 필요</span>' : '') + '</div>' +
        '<div class="orig-g5-ep-title">' + esc(ep.title) + '</div>' +
        '<div class="orig-g5-ep-desc">' + esc(ep.bossName) + ' · 🎴 ' + esc(ep.loanName || '대여 덱') + '</div>' +
        '<div class="orig-g5-ep-chips">' + objectiveChip(ep.objective) + '<span class="orig-g5-rw">💰 ' + fmt(rw.gold || 0) + ' · 💎 ' + (rw.gems || 0) + (rw.card && MD.CARD[rw.card] ? (' · 🃏 ' + esc(MD.CARD[rw.card].name)) : '') + '</span></div>' +
      '</div>' +
      '<span class="orig-g5-ep-go">' + stTxt + '</span>' +
    '</div>';
  }

  function renderG5List(el) {
    const unlockedSeries = g5SeriesUnlocked();
    const cleared = g5Cleared().length;
    const nextEp = g5Next();
    const claimed = g5Claimed();
    const fr = G5_FINAL_REWARD;
    const frTxt = '💰 ' + fmt(fr.gold) + ' G · 💎 ' + fr.gems + ' · ' + fr.packs.map(function (p) { const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {}; return (pk.short || p.id) + ' ×' + p.n; }).join(' · ');
    const chapters = [1, 2, 3, 4, 5];
    const mapView = unlockedSeries && mapMode('g5') === 'map';   /* v107: 기본값 🗺️ 지도 */
    let html = '<div class="orig-quest' + (mapView ? ' orig-mapview' : '') + '" id="orig-g5-list" data-view="g5" data-mode="' + (!unlockedSeries ? 'locked' : (mapView ? 'map' : 'list')) + '" data-cleared="' + cleared + '" data-unlocked="' + (unlockedSeries ? '1' : '0') + '" data-claimed="' + (claimed ? '1' : '0') + '">' +
      '<header class="orig-q-head orig-q-subhead">' +
        '<button type="button" class="orig-q-back" data-qback="hub" aria-label="퀘스트 허브로">◀</button>' +
        '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">STORY MODE · 원작 스토리 G5</div><h1 class="orig-q-title">🏜️ G5 마법의 사막</h1></div>' +
        hubStaminaHTML() +
      '</header>';
    if (!unlockedSeries) {
      html += '<div class="orig-g5-lockbox" id="orig-g5-locked"><b>🔒 G4 「빛과 어둠」 10화 또는 G2 20화 완주 시 해금</b><span>현재 G2 ' + g2Cleared().length + '/20 · G4 ' + g4Cleared().length + '/10 — G5는 빛과 어둠의 저울 너머 사막으로 이어지는 이야기입니다.</span></div>';
    } else {
      html += mapToggleHTML('g5');
      html += '<div class="orig-q-prog"><span>진행도 <b>' + cleared + '/10</b> 화</span><span class="orig-q-prog-bar"><i style="width:' + Math.round(cleared / 10 * 100) + '%"></i></span></div>';
      if (nextEp) {
        html += '<div class="orig-g5-next" id="orig-g5-next" data-g5-next="' + nextEp.no + '" role="button" tabindex="0">' +
          '<div class="orig-g5-next-txt"><span class="orig-g5-next-lb">▶ 다음 진행 화 · ' + nextEp.chapter + '-' + nextEp.ep + '</span><b>' + esc(nextEp.title) + '</b><span>' + esc(nextEp.bossName) + ' · 🎴 ' + esc(nextEp.loanName) + ' · ⚡' + (nextEp.stamina || 5) + '</span></div>' +
          '<span class="orig-g5-next-go">대화 시작 ▶</span>' +
        '</div>';
      } else {
        html += '<div class="orig-g5-next done" id="orig-g5-next"><div class="orig-g5-next-txt"><span class="orig-g5-next-lb">🏆 G5 완주</span><b>마법의 사막 — 10화 클리어!</b><span>잠든 별이 깨어났습니다. 완주 보상을 챙기세요.</span></div></div>';
      }
      if (cleared >= 10 && !claimed) {
        html += '<div class="orig-g5-final ready" id="orig-g5-final" data-claimed="0"><div class="orig-g5-final-txt"><span class="orig-g5-final-lb">🏆 G5 10화 완주 보상</span><b>' + esc(frTxt) + '</b></div><button type="button" class="orig-g5-claimbtn" id="orig-g5-claim">🏆 받기 ▶</button></div>';
      } else if (cleared >= 10 && claimed) {
        html += '<div class="orig-g5-final done" id="orig-g5-final" data-claimed="1"><div class="orig-g5-final-txt"><span class="orig-g5-final-lb">🏆 G5 10화 완주 보상</span><b>✔ 완주 보상 수령 완료</b></div></div>';
      } else if (!mapView) {
        html += '<div class="orig-g5-final pending" id="orig-g5-final" data-claimed="0"><div class="orig-g5-final-txt"><span class="orig-g5-final-lb">🏆 G5 10화 완주 보상</span><b>' + esc(frTxt) + '</b><span>남은 화 ' + (10 - cleared) + ' — 10화 전 화 클리어 시 수령</span></div></div>';
      }
      if (mapView) {
        html += mapBoxHTML('g5');
      } else {
        chapters.forEach(function (ch) {
          const eps = G5_STORY.filter(function (e) { return e.chapter === ch; });
          const cc = eps.filter(function (e) { return g5IsCleared(e.no); }).length;
          html += '<section class="orig-g5-chapter" data-chapter="' + ch + '">' +
            '<div class="orig-g5-ch-head"><b>' + esc(G5_CHAPTERS[ch]) + '</b><span>' + cc + '/' + eps.length + '</span></div>' +
            '<div class="orig-g5-ep-list">' + eps.map(function (e) { return g5EpCardHTML(e, { isNext: nextEp && nextEp.no === e.no }); }).join('') + '</div>' +
          '</section>';
        });
      }
    }
    html += '</div>';
    el.innerHTML = html;
    if (mapView) mapMount(el, 'g5');
    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-qback],[data-qstamina],[data-map-mode],[data-g5-no],#orig-g5-next,#orig-g5-claim') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.qstamina) { openStaminaModal(); return; }
      if (t.dataset.qback === 'hub') { questView = 'hub'; renderStoryTab(); return; }
      if (t.dataset.mapMode) { setMapMode('g5', t.dataset.mapMode); renderStoryTab(); return; }
      if (t.id === 'orig-g5-claim') { claimG5AndShow(); return; }
      const isNode = !!(t.classList && t.classList.contains('map-node'));
      let no = null;
      if (t.getAttribute('data-g5-no')) no = Number(t.getAttribute('data-g5-no'));
      else if (t.id === 'orig-g5-next' && t.dataset.g5Next) no = Number(t.dataset.g5Next);
      if (!no) return;
      if (isNode || (unlockedSeries && mapMode('g5') === 'map' && t.id === 'orig-g5-next')) { mapWalkThen(el, 'g5', no, function () { openG5Episode(no); }); return; }
      openG5Episode(no);
    };
  }


  /* ============================================================
     v107: 🖤 G6 「칠흑의 제국」 — 10화 (5챕터 × 2화)
     · 해금: G5 「마법의 사막」 10화 완주 또는 관리자(GM)
     · 대화 연출 + 조력자 대여 덱 + 특수 클리어 조건 + 10화 완주 보상 (7,000 G · 💎 300 · 프리미엄 팩)
     · 저장 키: md_g6_cleared · md_g6_claimed
     ============================================================ */
  const G6_DECK = {
    g6_iron_gate: ['g_knight', 'g_squire', 'g_shieldmaiden', 'g_goldarmor', 'g_captain', 'g_barbarian', 'l_knight', 'l_archer', 'l_paladin', 'l_priest', 'l_heal', 'l_blessing'],
    g6_boss_vanguard: ['d_skeleton', 'd_skeleton_soldier', 'd_skeleton_knight', 'd_black_knight', 'd_grave_warden', 'd_cursed_knight', 'd_dark_knight', 'd_soul_armor', 'd_skeleton_swordmaster', 'd_skeleton_king', 'd_curse', 'd_dark_armor'],
    g6_iron_armor: ['l_knight', 'l_paladin', 'l_celestial_shield', 'l_sanctum_sentinel', 'l_shield_soldier', 'l_hammer_warrior', 'l_barricade', 'l_aegis', 'l_light_rider', 'l_light_reflect', 'l_angel', 'l_blessing'],
    g6_boss_ironknight: ['d_black_knight', 'd_soul_armor', 'd_cursed_knight', 'd_dark_knight', 'd_skeleton_knight', 'd_skeleton_king', 'd_skeleton_swordmaster', 'd_blood_armor', 'd_dark_armor', 'd_curse', 'd_curse_arrow', 'd_death_sentence'],
    g6_shadow_net: ['l_archer', 'l_knight', 'l_priest', 'l_heal', 'n_elf', 'n_archer', 'n_druid', 'n_hawk', 'n_hawk_scout', 'n_stalker_panther', 'n_wolf', 'n_spellweaver_elbenkier'],
    g6_boss_assassin: ['d_assassin', 'd_silent_assassin', 'd_assassin_shasra', 'd_assassin_nosran', 'd_black_cat', 'd_nightmare', 'd_medusa', 'd_hellhound', 'd_ghost_tracker', 'd_wraith', 'd_curse', 'd_shadow_burst'],
    g6_silence: ['m_mage_genoa', 'm_mage_miro', 'm_arcane_warden', 'm_mana_knight', 'm_spellblade_dancer', 'm_rune_aegis_knight', 'm_spell_counter', 'm_seal', 'l_priest', 'l_purify', 'l_heal', 'l_blessing'],
    g6_boss_inquisitor: ['d_executioner', 'd_torture_device', 'd_tanor_jailer', 'd_blood_priestess', 'd_dark_knight', 'd_curse', 'd_death_sentence', 'd_mind_storm', 'd_memory_loss', 'd_silent_assassin', 'd_curse_doll', 'd_hypnosis'],
    g6_cathedral: ['l_crusader', 'l_sanctuary', 'l_archangel', 'l_valkyrie', 'l_heal', 'l_blessing', 'l_purify', 'l_judgment', 'l_sunburst', 'l_holy_spear', 'l_dawn_archangel', 'l_radiant_seraph'],
    g6_boss_valen: ['d_fallen_paladin_valen', 'd_dark_knight', 'd_cursed_knight', 'd_black_knight', 'd_abyss_mist_spell', 'd_blood_armor', 'd_curse', 'd_death_sentence', 'd_soul_armor', 'd_dark_elf_archer', 'd_dark_elf', 'd_dark_elf_hero'],
    g6_black_bishop: ['l_grand_holy_knight', 'l_dawn_archangel', 'l_radiant_seraph', 'l_oath_paladin', 'l_paladin', 'l_heal', 'l_purify', 'l_judgment', 'l_sunburst', 'm_mana_knight', 'm_rune_aegis_knight', 'm_mana_spring'],
    g6_boss_bishop: ['d_blood_priestess', 'd_wraith_summoner', 'd_abyss_mist_witch', 'd_abyss_mist_spell', 'd_curse', 'd_dark_ritual', 'd_blood_armor', 'd_death_ray', 'd_plague', 'd_undying_totem', 'd_manticore', 'd_dark_knight'],
    g6_dragon_hall: ['g_hunter_scott', 'g_dragonkin_knight', 'g_dragon_rider_bombing', 'g_red_dragon', 'g_phoenix', 'g_dragon_bombardment', 'm_sky_dragon_spira', 'm_dragon_phantom', 'm_knight_phantom', 'm_mana_knight', 'g_squire', 'g_knight'],
    g6_boss_zeraska: ['d_black_dragon_zeraska', 'd_zombie_dragon', 'd_hellhound', 'd_manticore', 'd_manticore_helord', 'd_nightmare', 'd_dark_knight', 'd_black_knight', 'd_cursed_knight', 'd_curse', 'd_shadow_burst', 'd_death_sentence'],
    g6_royal_guard: ['g_warlord', 'g_mercenary_warlord', 'g_golden_guildmaster', 'g_gold_golem', 'g_captain', 'g_shieldmaiden', 'g_barbarian', 'g_knight', 'm_imen_swordmaster', 'm_mana_knight', 'm_astral_archmage', 'm_starway_archmage'],
    g6_boss_guard: ['d_cursed_knight', 'd_dark_knight', 'd_black_knight', 'd_soul_armor', 'd_blood_armor', 'd_dark_armor', 'd_skeleton_knight', 'd_skeleton_king', 'd_curse', 'd_death_sentence', 'd_curse_arrow', 'd_dark_blade'],
    g6_black_throne: ['l_grand_holy_knight', 'l_dawn_archangel', 'l_radiant_seraph', 'l_judgment_savior', 'l_heavenly_guardian', 'l_paladin', 'l_knight', 'm_astral_archmage', 'm_mana_knight', 'g_warlord', 'g_shieldmaiden', 'g_captain'],
    g6_boss_emperor: ['d_abyss_overlord', 'd_dark_lord_noctis', 'd_demon_calamos', 'd_demon_chafrak', 'd_succubus', 'd_succubus_semi', 'd_black_dragon_zeraska', 'd_dark_knight', 'd_curse', 'd_shadow_burst', 'd_death_sentence', 'd_blood_armor'],
    g6_final_oath: ['l_grand_holy_knight', 'l_dawn_archangel', 'l_oath_paladin', 'l_paladin', 'l_heal', 'l_blessing', 'm_astral_archmage', 'm_mana_knight', 'm_arcane_warden', 'g_warlord', 'g_shieldmaiden', 'g_gold_golem'],
    g6_boss_end: ['d_abyss_overlord', 'd_abyss_soulking', 'd_king_of_ghouls', 'd_reaper', 'd_soul_armor', 'd_lord', 'd_doom_machine_mak', 'd_black_dragon_zeraska', 'd_dark_lord_noctis', 'd_curse', 'd_soulthief', 'd_death_wave'],
  };

  const G6_CHARS = Object.assign({}, G1_CHARS, {
    crusader: { name: '성전 기사단장', img: 'card:l_crusader' },
    vanguard: { name: '제국 선봉대장', img: 'card:d_skeleton_knight' },
    ironknight: { name: '철갑 기사단장', img: 'card:d_black_knight' },
    shasra: { name: '그림자 암살단장 샤스라', img: 'card:d_assassin_shasra' },
    inquisitor: { name: '침묵의 심문관', img: 'card:d_executioner' },
    valen: { name: '타락한 성기사 발렌', img: 'card:d_fallen_paladin_valen' },
    bishop: { name: '칠흑의 주교', img: 'card:d_blood_priestess' },
    zeraska: { name: '흑룡 기사 제라스카', img: 'card:d_black_dragon_zeraska' },
    guard: { name: '황제의 근위병', img: 'card:d_cursed_knight' },
    emperor: { name: '칠흑의 황제', img: 'card:b_avis' },
    avatar: { name: '종말의 화신', img: 'card:d_doom_machine_mak' },
    narrator: G1_CHARS.narrator
  });
  O.G6_CHARS = G6_CHARS;

  const G6_CHAPTERS = {
    1: '제1장 검은 철문',
    2: '제2장 잿빛 수도',
    3: '제3장 심연의 대성당',
    4: '제4장 용기사의 회랑',
    5: '제5장 칠흑의 황좌'
  };
  O.G6_CHAPTERS = G6_CHAPTERS;

  const G6_STORY = O.G6_STORY = [
    {
      no: 1, chapter: 1, ep: 1, title: '검은 철문', stamina: 5,
      bossName: '제국 선봉대', bossImg: 'assets/cards/d_skeleton_knight.webp', ai: 'intermediate', bossHp: 28,
      loanName: '검은 철문 돌파 덱', loanDeck: G6_DECK.g6_iron_gate, bossDeck: G6_DECK.g6_boss_vanguard,
      objective: { type: 'surviveTurns', turns: 5, winText: '5턴을 버텨 철문을 돌파했다!', loseText: '철문이 굳게 닫혔다…' },
      setup: { myRes: { G: 1, L: 1 }, enemyField: [{ lane: 1, card: 'd_skeleton_soldier', lv: 1, atk: 1, hp: 2 }, { lane: 3, card: 'd_skeleton', lv: 1, atk: 1, hp: 2 }] },
      scriptedAi: { mode: 'passive' },
      quote: '멈춰라. 이 철문 뒤는 칠흑의 제국 영토다.', taunt: '선봉대, 전진하라!',
      winQuote: '…철문이 열렸다. 잿빛 수도의 냄새가 풍긴다.', loseQuote: '철문이 굳게 닫혔다…',
      reward: { gold: 400, gems: 15, card: 'd_skeleton' },
      script: {
        intro: [
          { who: 'sahira', text: '이게… 칠흑의 제국. 사막 너머 북쪽에 이런 곳이 있었다니.' },
          { who: 'sera', text: '저 검은 철문, 엄청나게 두꺼워 보여…!' },
          { who: 'elis', text: '제국 선봉대가 문 앞을 지키고 있어요. 5턴만 버티면 문 안쪽으로 길이 열릴 거예요.' },
          { who: 'narrator', text: '검은 철문 앞에서 제국 선봉대가 길을 막는다. 5턴을 버텨 철문을 돌파하자!' }
        ],
        clear: [{ who: 'elis', text: '철문이 열렸어요… 잿빛 수도의 안개가 보여요.' }],
        fail: [{ who: 'sera', text: '으윽, 벌써 밀렸어! 다시 가자!' }]
      }
    },
    {
      no: 2, chapter: 1, ep: 2, title: '철갑 기사단', stamina: 5,
      bossName: '철갑 기사단', bossImg: 'assets/cards/d_black_knight.webp', ai: 'intermediate', bossHp: 30,
      loanName: '철벽 돌파 덱', loanDeck: G6_DECK.g6_iron_armor, bossDeck: G6_DECK.g6_boss_ironknight,
      objective: { type: 'killTarget', target: { tag: 'ironwall', name: '철갑 기사단장' }, count: 1, withinTurns: 5, winText: '철갑 기사단장 격파!', loseText: '철갑의 벽에 막혔다…' },
      setup: { myRes: { L: 1, G: 1 }, enemyField: [{ lane: 2, card: 'd_black_knight', lv: 1, tag: 'ironwall', name: '철갑 기사단장', atk: 3, hp: 9 }], enemyRes: { D: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '우리의 갑옷은 빛조차 튕겨 낸다.', taunt: '철갑의 벽을 넘어 보아라!',
      winQuote: '…철갑이 무너졌다. 수도로 가는 길이 열렸다.', loseQuote: '철갑의 벽에 막혔다…',
      reward: { gold: 420, gems: 15, card: 'l_knight' },
      script: {
        intro: [
          { who: 'crusader', text: '에린의 용사들이여, 나는 이 땅에 남은 저항군을 이끄는 성전 기사단장이다. 제국의 철갑 기사단을 뚫어야 수도로 갈 수 있다.' },
          { who: 'sera', text: '저 녀석들, 갑옷이 엄청 단단해 보이는데?' },
          { who: 'crusader', text: '철갑 기사단장을 5턴 안에 꺾어라. 그자가 서 있는 한 대열이 무너지지 않는다.' },
          { who: 'narrator', text: '철갑 기사단이 창을 세운다. 5턴 안에 철갑 기사단장을 격파하자!' }
        ],
        clear: [{ who: 'crusader', text: '좋아! 대열이 무너졌어. 잿빛 수도로 들어가자.' }],
        fail: [{ who: 'elis', text: '철갑이 너무 두껍습니다… 다시 노려 봐요.' }]
      }
    },
    {
      no: 3, chapter: 2, ep: 1, title: '잿빛 수도의 그림자', stamina: 5,
      bossName: '그림자 암살단', bossImg: 'assets/cards/d_assassin_shasra.webp', ai: 'intermediate', bossHp: 30,
      loanName: '그림자 추적 덱', loanDeck: G6_DECK.g6_shadow_net, bossDeck: G6_DECK.g6_boss_assassin,
      objective: { type: 'killTarget', target: { tag: 'shadow', name: '그림자 암살단장' }, count: 1, withinTurns: 4, winText: '그림자 암살단장 격파!', loseText: '그림자에 발목을 붙잡혔다…' },
      setup: { myRes: { L: 1, N: 1 }, enemyField: [{ lane: 2, card: 'd_assassin_shasra', lv: 1, tag: 'shadow', name: '그림자 암살단장', atk: 2, hp: 7 }], enemyRes: { D: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '…그림자 속에 사는 자가 왜 빛을 밟았느냐.', taunt: '어둠은 영원히 네 등에 있다!',
      winQuote: '…암살단장이 쓰러졌다. 잿빛 안개가 잠시 걷힌다.', loseQuote: '그림자에 발목을 붙잡혔다…',
      reward: { gold: 450, gems: 18, card: 'd_assassin' },
      script: {
        intro: [
          { who: 'crusader', text: '잿빛 수도는 제국의 심장부다. 어디에나 그림자 암살자들이 숨어 있다.' },
          { who: 'remiel', text: '…등 뒤에 기척이 있다.' },
          { who: 'sera', text: '봤어! 저 그림자, 사람이었어!' },
          { who: 'narrator', text: '잿빛 안개 속에서 그림자 암살단이 덤벼든다. 4턴 안에 그림자 암살단장을 격파하자!' }
        ],
        clear: [{ who: 'crusader', text: '암살단이 흩어졌어. 이제 수도 안쪽으로 들어가자.' }],
        fail: [{ who: 'remiel', text: '…그림자에 당했다.' }]
      }
    },
    {
      no: 4, chapter: 2, ep: 2, title: '침묵의 심문관', stamina: 5,
      bossName: '침묵의 심문관', bossImg: 'assets/cards/d_executioner.webp', ai: 'intermediate', bossHp: 32,
      loanName: '침묵을 깨는 덱', loanDeck: G6_DECK.g6_silence, bossDeck: G6_DECK.g6_boss_inquisitor,
      objective: { type: 'noHeroDamage', turns: 4, winText: '4턴 동안 영웅 무피해!', loseText: '심문관의 칼이 영웅을 스쳤다…' },
      setup: { myRes: { M: 1, L: 1 }, enemyField: [{ lane: 2, card: 'd_torture_device', lv: 1, atk: 0, hp: 4 }], enemyRes: { D: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '…말하라. 누가 너희를 이곳으로 들였는가.', taunt: '침묵은 고문으로 깨지리라.',
      winQuote: '…심문관이 무릎을 꿇었다. 성당으로 가는 문이 열렸다.', loseQuote: '심문관의 칼날에 영웅이 쓰러졌다…',
      reward: { gold: 480, gems: 18, card: 'd_silent_assassin' },
      script: {
        intro: [
          { who: 'inquisitor', text: '…말하라. 누가 너희를 이곳으로 들였는가.' },
          { who: 'sera', text: '으아, 저 눈빛 싫어! 말할 것 같아?' },
          { who: 'elis', text: '심문관의 칼날이 영웅을 노립니다. 4턴 동안 영웅이 단 한 대도 맞지 않게 막아 내요!' },
          { who: 'narrator', text: '침묵의 심문관이 칼을 휘두른다. 4턴 동안 영웅 무피해로 버텨 내자!' }
        ],
        clear: [{ who: 'elis', text: '…영웅께서 무사하세요. 심문관이 길을 비켰어요.' }],
        fail: [{ who: 'sera', text: '아야! 영웅이 맞았잖아… 다시 해 보자.' }]
      }
    },
    {
      no: 5, chapter: 3, ep: 1, title: '타락한 성기사', stamina: 5,
      bossName: '타락한 성기사 발렌', bossImg: 'assets/cards/d_fallen_paladin_valen.webp', ai: 'master', bossHp: 34,
      loanName: '심연의 대성당 덱', loanDeck: G6_DECK.g6_cathedral, bossDeck: G6_DECK.g6_boss_valen,
      objective: { type: 'surviveTurns', turns: 5, winText: '5턴을 버텨 대성당의 문을 열었다!', loseText: '어둠의 성광에 짓눌렸다…' },
      setup: { myRes: { L: 1, M: 1 }, enemyField: [{ lane: 1, card: 'd_black_knight', lv: 1, atk: 2, hp: 4 }] },
      scriptedAi: { mode: 'passive' },
      quote: '빛을 버린 자가 어떻게 다시 빛을 두려워하겠는가.', taunt: '이 어둠이 나의 새로운 신이다!',
      winQuote: '…빛이… 아직… 남아 있었는가…', loseQuote: '어둠의 성광에 짓눌렸다…',
      reward: { gold: 520, gems: 22, card: 'l_paladin' },
      script: {
        intro: [
          { who: 'crusader', text: '심연의 대성당… 제국의 왕좌로 가는 마지막 문이다.' },
          { who: 'valen', text: '빛을 버린 자가 어떻게 다시 빛을 두려워하겠는가. 나는 이미 어둠의 기사다.' },
          { who: 'remiel', text: '…빛의 사제가 되었던 기사. 발렌.' },
          { who: 'narrator', text: '타락한 성기사 발렌이 어둠의 검을 뽑는다. 5턴을 버텨 대성당의 문을 열자!' }
        ],
        clear: [{ who: 'valen', text: '…빛이… 아직… 남아 있었는가… 주교가… 기다린다…' }],
        fail: [{ who: 'crusader', text: '발렌의 검이 너무 무겁다… 다시 버텨 보자.' }]
      }
    },
    {
      no: 6, chapter: 3, ep: 2, title: '칠흑의 주교', stamina: 5,
      bossName: '칠흑의 주교', bossImg: 'assets/cards/d_blood_priestess.webp', ai: 'master', bossHp: 34,
      loanName: '성광 결전 덱', loanDeck: G6_DECK.g6_black_bishop, bossDeck: G6_DECK.g6_boss_bishop,
      objective: { type: 'killTarget', target: { tag: 'bishop', name: '칠흑의 주교' }, count: 1, withinTurns: 5, winText: '칠흑의 주교 격파!', loseText: '칠흑의 기도에 짓눌렸다…' },
      setup: { myRes: { L: 2, M: 1 }, enemyField: [{ lane: 2, card: 'd_blood_priestess', lv: 1, tag: 'bishop', name: '칠흑의 주교', atk: 2, hp: 9 }], enemyRes: { D: 2 } },
      scriptedAi: { mode: 'passive' },
      quote: '어서 오라, 어린 순례자여. 이 대성당이 너희의 제단이 되리라.', taunt: '칠흑의 기도가 너희를 삼키리라!',
      winQuote: '…주교가 쓰러졌다. 대성당 너머 용기사의 회랑이 드러났다.', loseQuote: '칠흑의 기도에 짓눌렸다…',
      reward: { gold: 560, gems: 22, card: 'l_grand_holy_knight' },
      script: {
        intro: [
          { who: 'bishop', text: '어서 오라, 어린 순례자여. 이 대성당이 너희의 제단이 되리라.' },
          { who: 'crusader', text: '저 자가 제국의 주교… 수도의 모든 어둠을 모아 두었다.' },
          { who: 'elis', text: '성광의 힘으로 주교를 꺾어야 해요. 5턴 안에 부탁해요!' },
          { who: 'narrator', text: '칠흑의 주교가 검은 기도를 올린다. 5턴 안에 칠흑의 주교를 격파하자!' }
        ],
        clear: [{ who: 'crusader', text: '주교가 쓰러졌다! 대성당 뒤, 용기사의 회랑이 보인다.' }],
        fail: [{ who: 'remiel', text: '…어둠의 기도가 강했다.' }]
      }
    },
    {
      no: 7, chapter: 4, ep: 1, title: '흑룡 기사', stamina: 5,
      bossName: '흑룡 기사 제라스카', bossImg: 'assets/cards/d_black_dragon_zeraska.webp', ai: 'master', bossHp: 36,
      loanName: '용기사의 회랑 덱', loanDeck: G6_DECK.g6_dragon_hall, bossDeck: G6_DECK.g6_boss_zeraska,
      objective: { type: 'playCard', kind: 'creature', count: 3, winText: '용기사 3체 소환!', loseText: '용의 회랑에 밀려났다…' },
      setup: { myRes: { G: 1, M: 1 }, enemyField: [{ lane: 2, card: 'd_zombie_dragon', lv: 1, atk: 3, hp: 5 }], enemyRes: { D: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '용의 피가 흐르는 회랑에 발을 들였다면, 비늘에 짓밟혀라.', taunt: '흑룡의 숨결이 회랑을 태운다!',
      winQuote: '…흑룡이 고개를 숙였다. 회랑 너머 황좌의 문이 열린다.', loseQuote: '흑룡의 숨결에 길이 막혔다…',
      reward: { gold: 620, gems: 26, card: 'd_hellhound' },
      script: {
        intro: [
          { who: 'zeraska', text: '용의 피가 흐르는 회랑에 발을 들였다면, 비늘에 짓밟혀라.' },
          { who: 'sera', text: '저 거대한 흑룡… 진짜 용이야?!' },
          { who: 'crusader', text: '흑룡 기사가 회랑을 지키고 있다. 크리처를 3체 세워 용의 위세를 꺾어야 한다!' },
          { who: 'narrator', text: '용기사의 회랑에 흑룡의 포효가 울린다. 크리처를 3회 소환해 흑룡 기사를 꺾자!' }
        ],
        clear: [{ who: 'zeraska', text: '…크윽… 황제께서… 기다리신다…' }],
        fail: [{ who: 'elis', text: '용의 위세가 너무 강합니다… 다시 세워 봐요.' }]
      }
    },
    {
      no: 8, chapter: 4, ep: 2, title: '황제의 근위병', stamina: 5,
      bossName: '황제의 근위병', bossImg: 'assets/cards/d_cursed_knight.webp', ai: 'master', bossHp: 36,
      loanName: '근위대 돌파 덱', loanDeck: G6_DECK.g6_royal_guard, bossDeck: G6_DECK.g6_boss_guard,
      objective: { type: 'surviveTurns', turns: 5, winText: '5턴을 버텨 황좌의 문을 열었다!', loseText: '근위대의 창벽에 막혔다…' },
      setup: { myRes: { G: 2, M: 1 }, enemyField: [{ lane: 1, card: 'd_cursed_knight', lv: 1, atk: 3, hp: 5 }, { lane: 3, card: 'd_black_knight', lv: 1, atk: 3, hp: 5 }], enemyRes: { D: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '황좌 앞에는 오직 우리의 칼날만이 허락되어 있다.', taunt: '근위대, 황좌를 사수하라!',
      winQuote: '…근위대가 무너졌다. 황좌의 문이 열린다.', loseQuote: '근위대의 창벽에 막혔다…',
      reward: { gold: 680, gems: 26, card: 'd_dark_knight' },
      script: {
        intro: [
          { who: 'crusader', text: '드디어 황좌로 가는 마지막 문… 황제의 근위병들이 문을 막고 있다.' },
          { who: 'guard', text: '황좌 앞에는 오직 우리의 칼날만이 허락되어 있다.' },
          { who: 'sera', text: '5턴만 버티면 저 문도 열리는 거지? 좋아, 가자!' },
          { who: 'narrator', text: '황제의 근위병이 창벽을 세운다. 5턴을 버텨 황좌의 문을 열자!' }
        ],
        clear: [{ who: 'crusader', text: '문이 열렸다! 이제… 칠흑의 황좌뿐이다.' }],
        fail: [{ who: 'remiel', text: '…근위대가 강하다.' }]
      }
    },
    {
      no: 9, chapter: 5, ep: 1, title: '칠흑의 황제', stamina: 5,
      bossName: '칠흑의 황제', bossImg: 'assets/cards/b_avis.webp', ai: 'master', bossHp: 38,
      loanName: '황좌 도전 덱', loanDeck: G6_DECK.g6_black_throne, bossDeck: G6_DECK.g6_boss_emperor,
      objective: { type: 'killTarget', target: { tag: 'emperor', name: '칠흑의 황제' }, count: 1, withinTurns: 6, winText: '칠흑의 황제 격파!', loseText: '황제의 칠흑에 눈이 멀었다…' },
      setup: { myRes: { G: 1, M: 1, L: 1 }, enemyField: [{ lane: 2, card: 'd_abyss_overlord', lv: 1, tag: 'emperor', name: '칠흑의 황제', atk: 4, hp: 12 }], enemyRes: { D: 2, G: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '에린의 빛이 이 황좌 앞에서 꺾여 왔다. 너희도 다르지 않다.', taunt: '칠흑이 모든 것을 삼키리라!',
      winQuote: '…황제가 쓰러졌다. 그러나 황좌 뒤에서 종말의 그림자가 일어선다.', loseQuote: '황제의 칠흑에 눈이 멀었다…',
      reward: { gold: 900, gems: 45, card: 'd_dark_lord_noctis' },
      script: {
        intro: [
          { who: 'emperor', text: '에린의 빛이 이 황좌 앞에서 꺾여 왔다. 너희도 다르지 않다.' },
          { who: 'remiel', text: '…황제를 꺾으면 이 어둠도 끝난다.' },
          { who: 'crusader', text: '칠흑의 황제를 6턴 안에! 황좌의 힘이 황제에게 쏠려 있다!' },
          { who: 'narrator', text: '칠흑의 황좌에서 황제가 일어선다. 6턴 안에 칠흑의 황제를 격파하자!' }
        ],
        clear: [{ who: 'emperor', text: '…어리석은… 나는… 겨우 문지기였을 뿐… 종말이… 이미… 깨어났다…' }],
        fail: [{ who: 'elis', text: '황제의 어둠이 너무 짙습니다… 다시 도전해요.' }]
      }
    },
    {
      no: 10, chapter: 5, ep: 2, title: '종말의 화신', stamina: 5,
      bossName: '종말의 화신', bossImg: 'assets/cards/d_doom_machine_mak.webp', ai: 'master', bossHp: 40,
      loanName: '종말에 맞서는 맹세 덱', loanDeck: G6_DECK.g6_final_oath, bossDeck: G6_DECK.g6_boss_end,
      objective: { type: 'killTarget', target: { tag: 'avatar', name: '종말의 화신' }, count: 1, winText: '종말의 화신 격파!', loseText: '종말이 현실이 되었다…' },
      setup: { myRes: { G: 1, M: 1, L: 1 }, enemyField: [{ lane: 2, card: 'd_doom_machine_mak', lv: 1, tag: 'avatar', name: '종말의 화신', atk: 5, hp: 13 }], enemyRes: { D: 3 } },
      scriptedAi: { mode: 'passive' },
      quote: '…종말이… 너희의… 이름을… 부른다…', taunt: '모든 것이… 끝난다…',
      winQuote: '…종말의 그림자가 걷혔다. 에린의 하늘이 다시 맑아진다.', loseQuote: '종말의 그림자가 에린을 덮었다…',
      reward: { gold: 1200, gems: 60, card: 'l_grand_holy_knight' },
      script: {
        intro: [
          { who: 'avatar', text: '…종말이… 너희의… 이름을… 부른다…' },
          { who: 'sera', text: '저게… 황제 뒤에 있던 거야? 뭐야, 이건…' },
          { who: 'remiel', text: '…에린의 모든 빛을 모아 여기서 끝낸다.' },
          { who: 'crusader', text: '모두의 맹세를 모았다! 이 한 전투로 칠흑의 제국을 끝내자!' },
          { who: 'narrator', text: '종말의 화신이 칠흑의 황좌를 집어삼킨다. 에린을 지키기 위해, 종말의 화신을 격파하자!' }
        ],
        clear: [{ who: 'sera', text: '…끝났어. 해가… 떠오르고 있어. 다음 이야기도… 기다리고 있겠지, 츤.' }],
        fail: [{ who: 'elis', text: '아직… 에린은 끝나지 않았습니다! 다시 일어서요!' }]
      }
    }
  ];

  /* ---------- G6 진행도 저장 (md_g6_cleared) · 완주 보상 (md_g6_claimed) ---------- */
  const G6_KEY = 'md_g6_cleared';
  const G6_CLAIM_KEY = 'md_g6_claimed';
  const G6_FINAL_REWARD = { gold: 7000, gems: 300, packs: [{ id: 'royal', n: 2 }, { id: 'premium', n: 3 }], exp: 150 };
  function g6Cleared() {
    try { const a = Store().get(G6_KEY, []); return Array.isArray(a) ? a.slice() : []; } catch (e) { return []; }
  }
  function g6Save(list) {
    try { Store().set(G6_KEY, list.slice()); } catch (e) { }
  }
  function g6ByNo(no) { return G6_STORY.find(function (e) { return e.no === Number(no); }) || null; }
  function g6IsCleared(no) { return g6Cleared().indexOf(Number(no)) >= 0; }
  function g6EpisodeUnlocked(no) { return Number(no) === 1 || g6IsCleared(Number(no) - 1); }
  function g6Next() {
    for (let i = 0; i < G6_STORY.length; i++) { if (!g6IsCleared(G6_STORY[i].no)) return G6_STORY[i]; }
    return null;
  }
  function g6Label(ep) { return ep.chapter + '-' + ep.ep + ' ' + ep.title; }
  /* G6 해금 — G5 「마법의 사막」 10화 완주 또는 관리자(GM) */
  function g6SeriesUnlocked() {
    try { if (Core() && Core().isOwner && Core().isOwner()) return true; } catch (e) { }
    return g5Cleared().length >= G5_STORY.length;
  }
  function g6Claimed() {
    try { return !!Store().get(G6_CLAIM_KEY, false); } catch (e) { return false; }
  }
  /* 10화 전 화 완주 보상 — 중복 수령 차단(md_g6_claimed) */
  function g6ClaimCompletion() {
    const C = Core();
    if (!C) return { ok: false, reason: 'no_core' };
    if (g6Cleared().length < G6_STORY.length) return { ok: false, reason: 'not_cleared', cleared: g6Cleared().length };
    if (g6Claimed()) return { ok: false, reason: 'already' };
    const rw = G6_FINAL_REWARD; const rewards = [];
    try { Store().set(G6_CLAIM_KEY, true); } catch (e) { }
    if (rw.gold) { C.addGold(rw.gold); rewards.push({ txt: '💰 +' + fmt(rw.gold) + ' G' }); }
    if (rw.gems) { C.addGems(rw.gems); rewards.push({ txt: '💎 +' + rw.gems }); }
    (rw.packs || []).forEach(function (p) {
      if (C.addOwnedPack && C.addOwnedPack(p.id, p.n)) {
        const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {};
        rewards.push({ txt: '🎒 ' + (pk.short || pk.name || p.id) + ' ×' + p.n });
      }
    });
    try { C.addExp(rw.exp || 100); rewards.push({ txt: '⭐ EXP +' + (rw.exp || 100) }); } catch (e) { }
    return { ok: true, rewards: rewards };
  }
  O.G6 = {
    KEY: G6_KEY, CLAIM_KEY: G6_CLAIM_KEY, FINAL_REWARD: G6_FINAL_REWARD, TOTAL: G6_STORY.length,
    cleared: g6Cleared, save: g6Save, byNo: g6ByNo, isCleared: g6IsCleared, unlocked: g6EpisodeUnlocked,
    next: g6Next, label: g6Label, CHAPTERS: G6_CHAPTERS, seriesUnlocked: g6SeriesUnlocked,
    claimed: g6Claimed, claimCompletion: g6ClaimCompletion
  };

  /* ---------- G6 대화 연출 · 전투 · 보상 (v107) ---------- */
  let dlg6 = null;   /* { no, step } */
  function openG6Episode(no) {
    const ep = g6ByNo(no); if (!ep) return false;
    if (!g6SeriesUnlocked()) { toast('G5 「마법의 사막」 10화를 완주하면 G6가 해금됩니다'); return false; }
    if (!g6EpisodeUnlocked(no) && !mapGM()) { toast('이전 화를 먼저 클리어해야 해금됩니다'); return false; }
    dlg6 = { no: ep.no, step: 0 };
    const lines = (ep.script && ep.script.intro) ? ep.script.intro : [];
    if (!lines.length) { dlg6 = null; return Quest.startG6Battle(no); }
    UI().modal('<div class="orig-g1-dlg" id="orig-g6-dialog" data-series="g6"></div>', {
      cls: 'orig-g1-dialog-modal', backdropClose: false,
      onMount: function (m) {
        const root = m.querySelector('#orig-g6-dialog'); if (!root) return;
        root.onclick = function (e) {
          const b = e.target.closest ? e.target.closest('button') : null;
          if (!b) return;
          if (b.id === 'orig-g6-dlg-skip') { clickSfx(); const n = dlg6 ? dlg6.no : ep.no; dlg6 = null; UI().closeModal(); Quest.startG6Battle(n); return; }
          if (b.id === 'orig-g6-dlg-next') {
            clickSfx();
            const n = dlg6 ? dlg6.no : ep.no; const e2 = g6ByNo(n); const total = (e2.script && e2.script.intro) ? e2.script.intro.length : 0;
            if (dlg6 && dlg6.step + 1 < total) { dlg6.step += 1; renderG6Dialog(); }
            else { dlg6 = null; UI().closeModal(); Quest.startG6Battle(n); }
          }
        };
        renderG6Dialog();
      }
    });
    return true;
  }
  function renderG6Dialog() {
    const root = document.getElementById('orig-g6-dialog'); if (!root || !dlg6) return;
    const ep = g6ByNo(dlg6.no); if (!ep) return;
    const lines = (ep.script && ep.script.intro) ? ep.script.intro : [];
    const step = Math.max(0, Math.min(lines.length - 1, dlg6.step));
    const ln = lines[step] || { who: 'narrator', text: '' };
    const ch = G6_CHARS[ln.who] || G6_CHARS.narrator;
    const last = step >= lines.length - 1;
    const deck = (ep.loanDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    const deckHTML = deck.map(function (id) {
      const c = MD.CARD[id]; if (!c) return '';
      const path = c.art || ('assets/cards/' + id + '.webp');
      return '<div class="orig-g1-dlg-deck-card orig-g6-dlg-deck-card" data-card-id="' + esc(id) + '" data-attr="' + esc(c.attr) + '"><img src="' + MD.Art.cardUrl(id) + '" data-art-path="' + esc(path) + '" alt="' + esc(c.name) + '"><span>' + esc(c.name) + '</span></div>';
    }).join('');
    root.dataset.ep = String(ep.no); root.dataset.step = String(step); root.dataset.total = String(lines.length); root.dataset.who = ln.who || ''; root.dataset.series = 'g6';
    root.innerHTML =
      '<div class="orig-g1-dlg-top">' +
        '<span class="orig-g1-dlg-ch">G6 · ' + esc(G6_CHAPTERS[ep.chapter] || '') + ' · ' + ep.chapter + '-' + ep.ep + '</span>' +
        '<span class="orig-g1-dlg-step" id="orig-g6-dlg-step">' + (step + 1) + ' / ' + lines.length + '</span>' +
      '</div>' +
      '<div class="orig-g1-dlg-scene">' +
        '<div class="orig-g1-dlg-portrait' + (ln.who === 'narrator' ? ' narr' : '') + '" id="orig-g6-dlg-portrait">' + charImgHTML(ln.who, G6_CHARS) + '</div>' +
        '<div class="orig-g1-dlg-say">' +
          '<span class="orig-g1-dlg-name" id="orig-g6-dlg-name">' + esc(ch.name) + '</span>' +
          '<div class="orig-g1-dlg-bubble" id="orig-g6-dlg-text">' + esc(ln.text || '') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="orig-g1-dlg-deck" id="orig-g6-dlg-deck">' +
        '<div class="orig-g1-dlg-deck-head"><b>🎴 조력자 대여 덱</b><span class="orig-g1-dlg-deck-name" id="orig-g6-dlg-deck-name">' + esc(ep.loanName || '대여 덱') + ' · ' + deck.length + '장</span><span class="orig-g1-dlg-objwrap" id="orig-g6-dlg-objective">' + objectiveChip(ep.objective) + '</span></div>' +
        '<div class="orig-g1-dlg-deck-grid">' + deckHTML + '</div>' +
        '<div class="orig-g1-dlg-deck-note">💡 내 덱 선택 없이 이 대여 덱으로 바로 도전합니다. ' + esc(ep.title) + ' — ' + esc(ep.bossName) + '</div>' +
      '</div>' +
      '<div class="orig-g1-dlg-actions">' +
        '<button type="button" class="btn ghost" id="orig-g6-dlg-skip">건너뛰기</button>' +
        '<button type="button" class="btn" id="orig-g6-dlg-next">' + (last ? '⚔ 전투 시작' : '다음 ▶') + '</button>' +
      '</div>';
  }

  function startG6Battle(no) {
    const ep = g6ByNo(no); if (!ep) return false;
    const C = Core(), E2 = E();
    if (!C || !E2) return false;
    if (!g6SeriesUnlocked()) { toast('G5 「마법의 사막」 10화를 완주하면 G6가 해금됩니다'); return false; }
    const cost = ep.stamina || 5;
    const st = Stamina.spend(cost);
    if (!st.ok) { toast('스태미나가 부족합니다 (필요 ⚡' + cost + ' — 현재 ' + st.cur + ')'); openStaminaModal(); return false; }
    const loan = (ep.loanDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    const boss = (ep.bossDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    if (loan.length !== 12 || boss.length !== 12) { toast('스테이지 덱 데이터 오류'); return false; }
    const stage = { no: ep.no, title: ep.title, bossName: ep.bossName, bossImg: ep.bossImg, quote: ep.quote, taunt: ep.taunt, passiveText: '' };
    const meta = { g6: true, g1: false, g2: false, g34: false, epNo: ep.no, chapter: ep.chapter, stage: stage, aiLevel: ep.ai, objective: ep.objective || null, setup: ep.setup || null, scriptedAi: ep.scriptedAi || null, dayEffect: null, loan: true, deckRef: 'loan', deckCards: loan.slice() };
    let state;
    try {
      state = E2.newGame({
        seed: rnd(1e9) + 1, mode: 'story', meta: meta,
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: '레미엘', deck: loan.slice(), deckName: ep.loanName, heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
        p1: { uid: 'g6boss' + ep.no, name: ep.bossName, heroImg: ep.bossImg, heroName: G6_CHAPTERS[ep.chapter] || ep.title, deck: boss.slice(), deckName: '보스 덱', isAI: true, ai: ep.ai, bossHp: ep.bossHp || 25 }
      });
    } catch (e) { console.error('g6 newGame', e); toast('전투를 시작할 수 없습니다'); return false; }
    MD.Battle.start({
      state: state, myIdx: 0, mode: 'story', meta: meta,
      onFinish: function (win, s) { finishG6Battle(ep.no, win, s); },
      onForfeit: function () { }
    });
    return true;
  }

  function finishG6Battle(no, win, s) {
    try {
      const ep = g6ByNo(no); if (!ep) return;
      const C = Core();
      const rw = ep.reward || { gold: 400, gems: 15 };
      const failLn = (ep.script && ep.script.fail && ep.script.fail[0]) || null;
      const clearLn = (ep.script && ep.script.clear && ep.script.clear[0]) || null;
      if (win) {
        const first = !g6IsCleared(no);
        const rewards = [];
        if (first) {
          const list = g6Cleared(); if (list.indexOf(no) < 0) list.push(no); g6Save(list);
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
        const next = g6ByNo(no + 1);
        const buttons = [];
        if (next) buttons.push({ label: '▶ 다음 화 — ' + g6Label(next), cls: 'lg', onClick: function () { questView = 'g6'; UI().show('story'); setTimeout(function () { Quest.openG6Episode(next.no); }, 140); } });
        if (!next && !g6Claimed() && g6Cleared().length >= G6_STORY.length) {
          buttons.push({ label: '🏆 G6 10화 완주 보상 받기', cls: 'lg', onClick: function () { questView = 'g6'; Quest.claimG6(); } });
        }
        buttons.push({ label: '스토리 목록', cls: (next || !buttons.length) ? '' : 'lg', onClick: function () { questView = 'g6'; UI().show('story'); } });
        buttons.push({ label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; UI().show('story'); } });
        const objTxt = (ep.objective && s && (s.winReason === 'objective' || s.winReason === 'turnLimit' || s.winReason === 'hp')) ? ('🎯 ' + (s.winReason === 'objective' ? (ep.objective.winText || '특수 조건 달성!') : '전투 승리!') + ' · ') : '';
        Packs().showResult({
          win: true, title: 'VICTORY',
          sub: objTxt + '“' + ep.winQuote + '” — ' + ep.bossName + ' 격파!' + (first && next ? ' · 🔓 ' + next.chapter + '-' + next.ep + ' 「' + next.title + '」 해금!' : '') + (first && !next ? ' · 🏆 G6 「칠흑의 제국」 10화 완주! 완주 보상을 받으세요!' : ''),
          rewards: rewards, buttons: buttons
        });
        if (clearLn) {
          const ch = G6_CHARS[clearLn.who] || G6_CHARS.narrator;
          setTimeout(function () { toast('💬 ' + ch.name + ': ' + clearLn.text, 3200); }, 650);
        }
        if (first && next) setTimeout(function () { toast('🔓 ' + next.chapter + '-' + next.ep + ' 「' + next.title + '」 해금!', 3000); }, 420);
        /* v107: 🔁 GM 연속 자동 — G6 승리 시 다음 화 자동 진입 (10화 완주 시 정지) */
        if (next) autoContinue({ mode: 'g6', label: 'G6 ' + g6Label(next) + ' 「' + next.title + '」 자동 진입', delay: 1500, run: function () { return startG6Battle(next.no); } });
        else autoStop('🔁 연속 자동 정지 — 🖤 G6 칠흑의 제국 10화 완주!');
      } else {
        const objFail = ep.objective && s && (s.winReason === 'objectiveFail' || s.winReason === 'turnLimit');
        Packs().showResult({
          win: false, title: 'DEFEAT',
          sub: (objFail ? '🎯 ' + (ep.objective.loseText || '특수 조건 실패…') + ' · ' : '') + '“' + ep.loseQuote + '” — ' + ep.bossName + '에게 패배했습니다',
          rewards: [{ txt: failLn ? ('💬 ' + ((G6_CHARS[failLn.who] || G6_CHARS.narrator).name) + ': ' + failLn.text) : '💬 다시 한 번 도전해 보자.' }],
          buttons: [
            { label: '다시 도전', cls: 'lg', onClick: function () { questView = 'g6'; Quest.startG6Battle(no); } },
            { label: '스토리 목록', cls: 'ghost', onClick: function () { questView = 'g6'; UI().show('story'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; UI().show('story'); } }
          ]
        });
        autoStop('🔁 연속 자동 정지 — 🖤 G6 ' + no + '화 패배');
      }
    } catch (e) {
      console.error('finishG6Battle error', e);
      try { Packs().showResult({ win: !!win, title: win ? 'VICTORY' : 'DEFEAT', sub: '결과 처리 중 오류', rewards: [], buttons: [{ label: '스토리 목록', cls: 'lg', onClick: function () { questView = 'g6'; UI().show('story'); } }] }); } catch (e2) { }
    }
  }

  function claimG6AndShow() {
    const r = g6ClaimCompletion();
    if (!r.ok) {
      toast(r.reason === 'already' ? '이미 G6 완주 보상을 받았습니다' : '아직 10화를 모두 클리어하지 않았습니다');
      return r;
    }
    Packs().showResult({
      win: true, title: 'G6 COMPLETE',
      sub: '🖤 G6 「칠흑의 제국」 10화 완주! 칠흑의 황좌가 무너지고 에린의 하늘이 다시 맑아졌습니다.',
      rewards: r.rewards,
      buttons: [
        { label: 'G6 스토리 목록', cls: 'lg', onClick: function () { questView = 'g6'; if (MD.UI.current === 'story') renderStoryTab(); else MD.UI.show('story'); } },
        { label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; if (MD.UI.current === 'story') renderStoryTab(); else MD.UI.show('story'); } }
      ]
    });
    return r;
  }

  function g6EpCardHTML(ep, opts) {
    opts = opts || {};
    const cleared = g6IsCleared(ep.no);
    const unlocked = g6EpisodeUnlocked(ep.no);
    const isNext = opts.isNext;
    const cls = 'orig-g6-ep' + (cleared ? ' cleared' : '') + (unlocked ? '' : ' locked') + (isNext ? ' next-target' : '');
    const stTxt = !unlocked ? '🔒' : (cleared ? '✔ 클리어' : (isNext ? '▶ 지금 진행' : '도전'));
    const rw = ep.reward || {};
    return '<div class="' + cls + '" data-g6-no="' + ep.no + '" data-state="' + (!unlocked ? 'locked' : (cleared ? 'cleared' : (isNext ? 'next' : 'open'))) + '" role="button" tabindex="0">' +
      '<div class="orig-g6-ep-thumb"><img src="' + MD.Art.url(ep.bossImg) + '" data-art-path="' + esc(ep.bossImg) + '" alt=""></div>' +
      '<div class="orig-g6-ep-body">' +
        '<div class="orig-g6-ep-no">' + ep.chapter + '-' + ep.ep + (isNext ? ' <span class="orig-g6-badge next">▶ 지금 진행할 화</span>' : '') + (cleared ? ' <span class="orig-g6-badge ok">✔ 클리어</span>' : '') + (!unlocked ? ' <span class="orig-g6-badge no">🔒 이전 화 클리어 필요</span>' : '') + '</div>' +
        '<div class="orig-g6-ep-title">' + esc(ep.title) + '</div>' +
        '<div class="orig-g6-ep-desc">' + esc(ep.bossName) + ' · 🎴 ' + esc(ep.loanName || '대여 덱') + '</div>' +
        '<div class="orig-g6-ep-chips">' + objectiveChip(ep.objective) + '<span class="orig-g6-rw">💰 ' + fmt(rw.gold || 0) + ' · 💎 ' + (rw.gems || 0) + (rw.card && MD.CARD[rw.card] ? (' · 🃏 ' + esc(MD.CARD[rw.card].name)) : '') + '</span></div>' +
      '</div>' +
      '<span class="orig-g6-ep-go">' + stTxt + '</span>' +
    '</div>';
  }

  function renderG6List(el) {
    const unlockedSeries = g6SeriesUnlocked();
    const cleared = g6Cleared().length;
    const nextEp = g6Next();
    const claimed = g6Claimed();
    const fr = G6_FINAL_REWARD;
    const frTxt = '💰 ' + fmt(fr.gold) + ' G · 💎 ' + fr.gems + ' · ' + fr.packs.map(function (p) { const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {}; return (pk.short || p.id) + ' ×' + p.n; }).join(' · ');
    const chapters = [1, 2, 3, 4, 5];
    const mapView = unlockedSeries && mapMode('g6') === 'map';   /* v107: 기본값 🗺️ 지도 */
    let html = '<div class="orig-quest' + (mapView ? ' orig-mapview' : '') + '" id="orig-g6-list" data-view="g6" data-mode="' + (!unlockedSeries ? 'locked' : (mapView ? 'map' : 'list')) + '" data-cleared="' + cleared + '" data-unlocked="' + (unlockedSeries ? '1' : '0') + '" data-claimed="' + (claimed ? '1' : '0') + '">' +
      '<header class="orig-q-head orig-q-subhead">' +
        '<button type="button" class="orig-q-back" data-qback="hub" aria-label="퀘스트 허브로">◀</button>' +
        '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">STORY MODE · 원작 스토리 G6</div><h1 class="orig-q-title">🖤 G6 칠흑의 제국</h1></div>' +
        hubStaminaHTML() +
      '</header>';
    if (!unlockedSeries) {
      html += '<div class="orig-g6-lockbox" id="orig-g6-locked"><b>🔒 G5 「마법의 사막」 10화 완주 시 해금</b><span>현재 G5 ' + g5Cleared().length + '/10 클리어 — G6는 사막 너머 칠흑의 제국으로 이어지는 최종 이야기입니다.</span></div>';
    } else {
      html += mapToggleHTML('g6');
      html += '<div class="orig-q-prog"><span>진행도 <b>' + cleared + '/10</b> 화</span><span class="orig-q-prog-bar"><i style="width:' + Math.round(cleared / 10 * 100) + '%"></i></span></div>';
      if (nextEp) {
        html += '<div class="orig-g6-next" id="orig-g6-next" data-g6-next="' + nextEp.no + '" role="button" tabindex="0">' +
          '<div class="orig-g6-next-txt"><span class="orig-g6-next-lb">▶ 다음 진행 화 · ' + nextEp.chapter + '-' + nextEp.ep + '</span><b>' + esc(nextEp.title) + '</b><span>' + esc(nextEp.bossName) + ' · 🎴 ' + esc(nextEp.loanName) + ' · ⚡' + (nextEp.stamina || 5) + '</span></div>' +
          '<span class="orig-g6-next-go">대화 시작 ▶</span>' +
        '</div>';
      } else {
        html += '<div class="orig-g6-next done" id="orig-g6-next"><div class="orig-g6-next-txt"><span class="orig-g6-next-lb">🏆 G6 완주</span><b>칠흑의 제국 — 10화 클리어!</b><span>칠흑의 황좌가 무너졌습니다. 완주 보상을 챙기세요.</span></div></div>';
      }
      if (cleared >= 10 && !claimed) {
        html += '<div class="orig-g6-final ready" id="orig-g6-final" data-claimed="0"><div class="orig-g6-final-txt"><span class="orig-g6-final-lb">🏆 G6 10화 완주 보상</span><b>' + esc(frTxt) + '</b></div><button type="button" class="orig-g6-claimbtn" id="orig-g6-claim">🏆 받기 ▶</button></div>';
      } else if (cleared >= 10 && claimed) {
        html += '<div class="orig-g6-final done" id="orig-g6-final" data-claimed="1"><div class="orig-g6-final-txt"><span class="orig-g6-final-lb">🏆 G6 10화 완주 보상</span><b>✔ 완주 보상 수령 완료</b></div></div>';
      } else if (!mapView) {
        html += '<div class="orig-g6-final pending" id="orig-g6-final" data-claimed="0"><div class="orig-g6-final-txt"><span class="orig-g6-final-lb">🏆 G6 10화 완주 보상</span><b>' + esc(frTxt) + '</b><span>남은 화 ' + (10 - cleared) + ' — 10화 전 화 클리어 시 수령</span></div></div>';
      }
      if (mapView) {
        html += mapBoxHTML('g6');
      } else {
        chapters.forEach(function (ch) {
          const eps = G6_STORY.filter(function (e) { return e.chapter === ch; });
          const cc = eps.filter(function (e) { return g6IsCleared(e.no); }).length;
          html += '<section class="orig-g6-chapter" data-chapter="' + ch + '">' +
            '<div class="orig-g6-ch-head"><b>' + esc(G6_CHAPTERS[ch]) + '</b><span>' + cc + '/' + eps.length + '</span></div>' +
            '<div class="orig-g6-ep-list">' + eps.map(function (e) { return g6EpCardHTML(e, { isNext: nextEp && nextEp.no === e.no }); }).join('') + '</div>' +
          '</section>';
        });
      }
    }
    html += '</div>';
    el.innerHTML = html;
    if (mapView) mapMount(el, 'g6');
    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-qback],[data-qstamina],[data-map-mode],[data-g6-no],#orig-g6-next,#orig-g6-claim') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.qstamina) { openStaminaModal(); return; }
      if (t.dataset.qback === 'hub') { questView = 'hub'; renderStoryTab(); return; }
      if (t.dataset.mapMode) { setMapMode('g6', t.dataset.mapMode); renderStoryTab(); return; }
      if (t.id === 'orig-g6-claim') { claimG6AndShow(); return; }
      const isNode = !!(t.classList && t.classList.contains('map-node'));
      let no = null;
      if (t.getAttribute('data-g6-no')) no = Number(t.getAttribute('data-g6-no'));
      else if (t.id === 'orig-g6-next' && t.dataset.g6Next) no = Number(t.dataset.g6Next);
      if (!no) return;
      if (isNode || (unlockedSeries && mapMode('g6') === 'map' && t.id === 'orig-g6-next')) { mapWalkThen(el, 'g6', no, function () { openG6Episode(no); }); return; }
      openG6Episode(no);
    };
  }


  /* ============================================================
     v109: ⚔️ G3 「천년전쟁」 — 10화 (5챕터 × 2화) · ✨ G4 「빛과 어둠」 — 10화 (5챕터 × 2화)
     · v82 ⚡ G3·G4 확장팩 챌린지(6전)를 G5·G6 와 같은 풀 스토리 2종으로 분리·확장
     · G3 해금: G2 「망각의 해안」 20화 완주 또는 관리자(GM) — 기존 md_g34_cleared 보유자 호환 유지
     · G4 해금: G3 「천년전쟁」 10화 완주 또는 관리자(GM) — 기존 md_g34_cleared 보유자 호환 유지
     · G3 완주 보상: 4,000 G · 💎 150 · 프리미엄 팩 ×2 · G34 확정 팩 ×1 (md_g3_cleared · md_g3_claimed)
     · G4 완주 보상: 4,500 G · 💎 180 · 황실 전설 팩 ×1 · 프리미엄 팩 ×2 (md_g4_cleared · md_g4_claimed)
     · 기존 md_g34_cleared · md_g34_claimed 데이터와 G34 함수(O.G34 · startG34Battle · g34Unlocked 등)는
       삭제하지 않고 하위 호환으로 보존한다.
     ============================================================ */
  const G3_DECK = {
    g3_vanguard_loan: ['g_knight', 'g_squire', 'g_shieldmaiden', 'g_captain', 'g_warhound_scout', 'g_goldarmor', 'g_barbarian', 'n_forest_ambusher', 'n_archer', 'n_hawk_scout', 'n_hawk', 'n_wolf'],
    g3_boss_ambush: ['g_warhound_scout', 'g_knight', 'g_squire', 'g_bomber', 'g_goblin_archer', 'g_dwarf', 'g_shieldmaiden', 'g_goldarmor', 'n_forest_ambusher', 'n_stalker_panther', 'n_hawk_scout', 'n_wolf'],
    g3_scout_loan: ['n_hawk_scout', 'n_forest_ambusher', 'n_archer', 'n_elf', 'n_wolf', 'n_hawk', 'n_druid', 'g_warhound_scout', 'g_knight', 'g_squire', 'g_shieldmaiden', 'g_captain'],
    g3_boss_scout: ['n_forest_ambusher', 'n_hawk_scout', 'n_stalker_panther', 'n_wolf', 'n_archer', 'n_elf', 'g_warhound_scout', 'g_goblin_archer', 'g_bomber', 'g_knight', 'n_venom_spider', 'n_giant_spider'],
    g3_fieldcmd_loan: ['g_captain', 'g_mercenary_warlord', 'g_knight', 'g_shieldmaiden', 'g_goldarmor', 'g_barbarian', 'g_squire', 'g_mercenary_archer_captain', 'l_knight', 'l_archer', 'l_paladin', 'l_heal'],
    g3_boss_fieldcmd: ['g_mercenary_warlord', 'g_captain', 'g_knight', 'g_goldarmor', 'g_shieldmaiden', 'g_barbarian', 'g_goblin_archer', 'g_bomber', 'g_dwarf', 'g_squire', 'g_warhound_scout', 'g_firebomb'],
    g3_cavalry_loan: ['g_warlord', 'g_captain', 'g_knight', 'g_shieldmaiden', 'l_knight', 'l_light_rider', 'l_archer', 'l_paladin', 'g_squire', 'g_goldarmor', 'l_hammer_warrior', 'g_mercenary_archer_captain'],
    g3_boss_cavalry: ['g_warlord', 'g_captain', 'g_knight', 'g_shieldmaiden', 'g_goldarmor', 'g_barbarian', 'g_squire', 'g_warhound_scout', 'g_mercenary_archer_captain', 'g_mercenary_warlord', 'g_firebomb', 'g_bomber'],
    g3_sage_loan: ['m_elder_sage_of_ages', 'm_arcane_scout_drone', 'm_wisp', 'm_imp', 'm_ice_mage', 'm_icebolt', 'm_magic_missile', 'm_frostshield', 'g_warhound_scout', 'g_storm_sea_edict', 'g_knight', 'g_bomber'],
    g3_boss_sage: ['m_elder_sage_of_ages', 'm_arcane_scout_drone', 'm_starlight_librarian', 'm_archmage', 'm_ice_mage', 'm_wisp', 'm_magic_missile', 'm_icebolt', 'm_fireball', 'm_lightning', 'm_frostshield', 'm_mana_spring_wisp'],
    g3_bombard_loan: ['m_arcane_scout_drone', 'm_starfall_sage', 'm_magic_missile', 'm_fireball', 'm_lightning', 'm_frostshield', 'm_mana_spring_wisp', 'm_arcane_warden', 'g_dragon_bombardment', 'g_firebomb', 'g_knight', 'g_bomber'],
    g3_boss_bombard: ['m_arcane_scout_drone', 'm_astral_archmage', 'm_starway_archmage', 'm_archmage', 'm_mage_genoa', 'm_arcane_warden', 'm_magic_missile', 'm_fireball', 'm_lightning', 'm_icebolt', 'm_mana_spring_wisp', 'm_starlight_volley'],
    g3_siege_loan: ['m_siege_golem', 'm_runic_golem', 'm_stone_golem', 'm_metal_golem', 'm_golem', 'g_gold_golem', 'g_dwarf', 'g_relic_guardian', 'g_knight', 'g_squire', 'g_shieldmaiden', 'g_captain'],
    g3_boss_siege: ['m_siege_golem', 'm_runic_golem', 'm_stone_golem', 'm_metal_golem', 'm_golem', 'm_runelight_golem', 'm_wisdom_golem', 'm_blue_crossbow_golem', 'g_red_crossbow_golem', 'm_rune_golem_pilot', 'g_gold_golem', 'm_arcane_warden'],
    g3_gate_loan: ['g_shieldmaiden', 'g_knight', 'g_goldarmor', 'l_shield_soldier', 'l_knight', 'l_paladin', 'l_celestial_shield', 'l_aegis', 'l_barricade', 'l_hammer_warrior', 'g_squire', 'g_captain'],
    g3_boss_gate: ['g_shieldmaiden', 'g_goldarmor', 'g_knight', 'g_captain', 'l_sanctum_sentinel', 'l_celestial_shield', 'l_shield_soldier', 'l_knight', 'l_paladin', 'l_light_rider', 'g_mercenary_warlord', 'l_hammer_warrior'],
    g3_warlord_loan: ['g_warlord', 'g_mercenary_warlord', 'g_knight', 'g_captain', 'g_shieldmaiden', 'g_goldarmor', 'l_paladin', 'l_knight', 'l_heal', 'l_blessing', 'm_elder_sage_of_ages', 'm_arcane_warden'],
    g3_boss_warlord: ['g_warrior_rueri', 'g_warlord', 'g_mercenary_warlord', 'g_hero_kadan', 'g_knight', 'g_captain', 'g_shieldmaiden', 'g_goldarmor', 'g_barbarian', 'g_squire', 'g_firebomb', 'g_bomber'],
    g3_judge_loan: ['g_warrior_rueri', 'g_warlord', 'g_hero_kadan', 'g_captain', 'g_shieldmaiden', 'g_knight', 'l_paladin', 'l_knight', 'l_heal', 'l_blessing', 'l_angel', 'l_judgment'],
    g3_boss_judge: ['g_emperor_kadan', 'g_hero_kadan', 'g_sunking_arthur', 'g_warlord', 'g_mercenary_warlord', 'g_warrior_rueri', 'g_knight', 'g_captain', 'g_goldarmor', 'l_judgment_savior', 'l_archangel', 'l_light_rider'],
  };

  const G3_CHARS = Object.assign({}, G1_CHARS, {
    g3vanguard: { name: '기습 선봉대장', img: 'card:g_warhound_scout' },
    g3scout: { name: '매복 정찰병', img: 'card:n_hawk_scout' },
    g3fieldcmd: { name: '야전 지휘관', img: 'card:g_mercenary_archer_captain' },
    g3redcav: { name: '붉은 기병단장', img: 'card:l_light_rider' },
    g3sage: { name: '천년의 대현자', img: 'card:m_elder_sage_of_ages' },
    g3bombard: { name: '마력 폭격수', img: 'card:m_arcane_scout_drone' },
    g3siege: { name: '공성 거신병', img: 'card:m_siege_golem' },
    g3gate: { name: '철벽 수문장', img: 'card:g_shieldmaiden' },
    g3warlord: { name: '전쟁군주', img: 'card:g_warlord' },
    g3judge: { name: '시대의 심판자', img: 'card:g_emperor_kadan' },
    narrator: G1_CHARS.narrator
  });
  O.G3_CHARS = G3_CHARS;

  const G3_CHAPTERS = {
    1: '제1장 천년의 전운',
    2: '제2장 피의 전장',
    3: '제3장 마도의 포성',
    4: '제4장 부서진 성채',
    5: '제5장 전쟁의 끝'
  };
  O.G3_CHAPTERS = G3_CHAPTERS;

  const G3_STORY = O.G3_STORY = [
    {
      no: 1, chapter: 1, ep: 1, title: '기습 선봉대', stamina: 5,
      bossName: '기습 선봉대', bossImg: 'assets/cards/g_warhound_scout.webp', ai: 'beginner', bossHp: 24,
      loanName: '천년전쟁 척후대 덱', loanDeck: G3_DECK.g3_vanguard_loan, bossDeck: G3_DECK.g3_boss_ambush,
      objective: { type: 'summonCount', count: 2, winText: '크리처 2체 소환으로 대열을 세웠다!', loseText: '대열을 세우지 못했다…' },
      setup: { myRes: { G: 1, N: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '들판을 가로지르는 자, 먼저 피를 보리라.', taunt: '선봉대, 돌격하라!',
      winQuote: '…척후견이 물러났다. 전장의 안개가 걷힌다.', loseQuote: '기습에 밀려 진영이 흔들렸다…',
      reward: { gold: 320, gems: 12, card: 'g_warhound_scout' },
      script: {
        intro: [
          { who: 'narrator', text: '천 년 전의 전쟁이 다시 깨어났다. 국경 너머, 낯선 깃발이 들판을 검게 물들인다.' },
          { who: 'sera', text: '저기 봐! 저 깃발… 천년전쟁 때 사라졌다던 선봉대의 문장이야!' },
          { who: 'elis', text: '기습 선봉대가 먼저 길을 막았어요. 우선 빈 레인에 우리 크리처를 두 번 세워 대열을 만들죠.' },
          { who: 'narrator', text: '들판에 전운이 감돈다. 크리처를 2회 소환해 기습 선봉대의 길을 열자!' }
        ],
        clear: [{ who: 'rueri', text: '좋아, 첫 관문은 열었다. 하지만 저 먼지 너머 — 진짜 전장이 기다리고 있어.' }],
        fail: [{ who: 'sera', text: '으아, 너무 빨리 몰려왔어! 처음부터 다시 가자!' }]
      }
    },
    {
      no: 2, chapter: 1, ep: 2, title: '매복 정찰병', stamina: 5,
      bossName: '매복 정찰병', bossImg: 'assets/cards/n_hawk_scout.webp', ai: 'beginner', bossHp: 26,
      loanName: '숲 매복 정찰 덱', loanDeck: G3_DECK.g3_scout_loan, bossDeck: G3_DECK.g3_boss_scout,
      objective: { type: 'killTarget', target: { tag: 'scout', name: '매복 정찰병' }, count: 1, withinTurns: 4, winText: '매복 정찰병 격파!', loseText: '정찰병이 본대를 불렀다…' },
      setup: { myRes: { N: 1, G: 1 }, enemyField: [{ lane: 2, card: 'n_hawk_scout', lv: 1, tag: 'scout', name: '매복 정찰병', atk: 2, hp: 6 }], enemyRes: { N: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '보고 있다… 너희의 모든 발걸음을.', taunt: '우두두— 본대에 연락을 보내라!',
      winQuote: '…큭, 본대는… 이미…', loseQuote: '정찰병이 본대를 불렀다…',
      reward: { gold: 340, gems: 12, card: 'n_hawk_scout' },
      script: {
        intro: [
          { who: 'elis', text: '이 숲… 뭔가 시선이 느껴져요. 매 정찰병들이 덤불 뒤에 숨어 있어요.' },
          { who: 'remiel', text: '…저기, 나뭇가지가 움직였다.' },
          { who: 'rueri', text: '매복 정찰병은 아군 본대의 눈이다. 4턴 안에 놈을 떨어뜨려야 본대가 흔들리지 않아.' },
          { who: 'narrator', text: '숲이 숨을 죽인다. 4턴 안에 매복 정찰병을 격파하자!' }
        ],
        clear: [{ who: 'rueri', text: '정찰망을 끊었다! 이제 전장의 눈을 가릴 수 있어.' }],
        fail: [{ who: 'remiel', text: '…숲이 우리를 지켜보고 있었다.' }]
      }
    },
    {
      no: 3, chapter: 2, ep: 1, title: '야전 지휘관', stamina: 5,
      bossName: '야전 지휘관', bossImg: 'assets/cards/g_mercenary_archer_captain.webp', ai: 'intermediate', bossHp: 28,
      loanName: '전장 돌격 덱', loanDeck: G3_DECK.g3_fieldcmd_loan, bossDeck: G3_DECK.g3_boss_fieldcmd,
      objective: { type: 'killTarget', target: { tag: 'fieldcmd', name: '야전 지휘관' }, count: 1, withinTurns: 5, winText: '야전 지휘관 격파!', loseText: '지휘 깃발이 버텼다…' },
      setup: { myRes: { G: 1, L: 1 }, enemyField: [{ lane: 2, card: 'g_mercenary_archer_captain', lv: 1, tag: 'fieldcmd', name: '야전 지휘관', atk: 3, hp: 8 }], enemyRes: { G: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '이 전장의 모든 화살은 내 명령에서 시작된다.', taunt: '전군, 화살을 쏟아내라!',
      winQuote: '…깃발이… 꺾였다…', loseQuote: '화살 세례에 길이 막혔다…',
      reward: { gold: 360, gems: 15, card: 'g_mercenary_archer_captain' },
      script: {
        intro: [
          { who: 'rueri', text: '드디어 전장 한복판이다. 저 언덕 위, 깃발을 흔드는 자가 야전 지휘관이다.' },
          { who: 'sera', text: '저 녀석만 쓰러뜨리면 되는 거야? 명령이 끊기면 대열이 무너진다던데!' },
          { who: 'elis', text: '지휘관이 살아 있는 한 적의 공세가 이어져요. 5턴 안에 결단을 내야 해요.' },
          { who: 'narrator', text: '피의 전장이 시작된다. 5턴 안에 야전 지휘관을 격파하자!' }
        ],
        clear: [{ who: 'rueri', text: '지휘 깃발이 떨어졌다! 적 대열이 흔들린다. 밀어붙여!' }],
        fail: [{ who: 'elis', text: '지휘관이 계속 명령을 내려요… 다시 노려 봐요.' }]
      }
    },
    {
      no: 4, chapter: 2, ep: 2, title: '붉은 기병단', stamina: 5,
      bossName: '붉은 기병단', bossImg: 'assets/cards/l_light_rider.webp', ai: 'intermediate', bossHp: 30,
      loanName: '기병 대열 방어 덱', loanDeck: G3_DECK.g3_cavalry_loan, bossDeck: G3_DECK.g3_boss_cavalry,
      objective: { type: 'surviveTurns', turns: 5, winText: '5턴을 버텨 기병단을 막아 냈다!', loseText: '기병단의 돌격에 무너졌다…' },
      setup: { myRes: { G: 1, L: 1 }, enemyField: [{ lane: 1, card: 'g_captain', lv: 1, atk: 2, hp: 4 }, { lane: 3, card: 'l_light_rider', lv: 1, atk: 2, hp: 4 }], enemyRes: { G: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '붉은 먼지가 인다. 우리 발굽 앞에 길은 없다.', taunt: '돌격! 전부 짓밟아라!',
      winQuote: '…기병단이 흩어졌다. 성채의 그림자가 보인다.', loseQuote: '붉은 기병단에 진영이 무너졌다…',
      reward: { gold: 380, gems: 15, card: 'l_light_rider' },
      script: {
        intro: [
          { who: 'sera', text: '쿵쿵거리는 소리…! 저 먼지 속에서 뭔가 달려오고 있어!' },
          { who: 'rueri', text: '붉은 기병단이다. 정면으로 부딪히면 전멸이야. 대열을 지키며 버텨야 한다!' },
          { who: 'elis', text: '5턴만 버티면 성채 방향으로 지원군이 도착할 거예요!' },
          { who: 'narrator', text: '붉은 기병단의 발굽 소리가 대지를 울린다. 5턴을 버텨 내자!' }
        ],
        clear: [{ who: 'rueri', text: '기병단이 물러났다! 성채가 우리를 받아 줄 거야.' }],
        fail: [{ who: 'sera', text: '으아, 기병이 너무 빨라! 다시 버텨 보자!' }]
      }
    },
    {
      no: 5, chapter: 3, ep: 1, title: '천년의 대현자', stamina: 5,
      bossName: '천년의 대현자', bossImg: 'assets/cards/m_elder_sage_of_ages.webp', ai: 'intermediate', bossHp: 30,
      loanName: '천년의 대현자 덱', loanDeck: G3_DECK.g3_sage_loan, bossDeck: G3_DECK.g3_boss_sage,
      objective: { type: 'playCard', kind: 'spell', count: 3, winText: '주문 3회로 대현자의 결계를 깼다!', loseText: '마도 결계가 버텼다…' },
      setup: { myRes: { G: 1, M: 2 }, enemyField: [{ lane: 2, card: 'm_arcane_scout_drone', lv: 1, atk: 2, hp: 3 }], enemyRes: { M: 2 } },
      scriptedAi: { mode: 'passive' },
      quote: '천 년을 지켜본 마법을 보여 주마.', taunt: '빈 레인을 내어주면 기습당한다.',
      winQuote: '…천 년의 지혜가 너희의 결의에 졌구나. 포성이 있는 곳으로 가라.', loseQuote: '대현자의 결계에 마력이 막혔다…',
      reward: { gold: 420, gems: 18, card: 'm_elder_sage_of_ages' },
      script: {
        intro: [
          { who: 'remiel', text: '…저 탑 위에, 천 년을 살아온 눈이 우리를 내려다본다.' },
          { who: 'rueri', text: '천년의 대현자… 천년전쟁의 마도대장이다. 매복과 마력이 뒤섞인 전법을 쓴다.' },
          { who: 'elis', text: '대현자의 마도 결계는 주문에만 반응해요. 주문을 3번 발동하면 결계가 풀려요!' },
          { who: 'narrator', text: '마도의 포성이 시작된다. 주문을 3회 발동해 천년의 대현자의 결계를 깨자!' }
        ],
        clear: [{ who: 'rueri', text: '결계가 무너졌다! 대현자가 마지막 문을 열어 주며 물러났다.' }],
        fail: [{ who: 'elis', text: '결계가 아직 단단해요… 주문을 더 이어 가요.' }]
      }
    },
    {
      no: 6, chapter: 3, ep: 2, title: '마력 폭격수', stamina: 5,
      bossName: '마력 폭격수', bossImg: 'assets/cards/m_arcane_scout_drone.webp', ai: 'intermediate', bossHp: 30,
      loanName: '포격 회피 덱', loanDeck: G3_DECK.g3_bombard_loan, bossDeck: G3_DECK.g3_boss_bombard,
      objective: { type: 'noHeroDamage', turns: 4, winText: '4턴 동안 영웅 무피해!', loseText: '마력탄이 영웅을 스쳤다…' },
      setup: { myRes: { M: 1, L: 1 }, enemyField: [{ lane: 2, card: 'm_arcane_scout_drone', lv: 1, atk: 0, hp: 5 }], enemyRes: { M: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '좌표 확인. 마력탄, 발사.', taunt: '모두 불타라.',
      winQuote: '…포격 부대… 후퇴한다…', loseQuote: '마력탄의 폭격에 영웅이 쓰러졌다…',
      reward: { gold: 440, gems: 18, card: 'm_arcane_scout_drone' },
      script: {
        intro: [
          { who: 'elis', text: '하늘에서 마력탄이 쏟아져요! 저 마력 정찰기들이 폭격을 유도하고 있어요.' },
          { who: 'sera', text: '우와, 저거 날아다니잖아! 영웅이 맞으면 끝이야!' },
          { who: 'remiel', text: '…4턴. 한 번도 맞지 않는다.' },
          { who: 'narrator', text: '마력 폭격수가 포격을 퍼붓는다. 4턴 동안 영웅 무피해로 버텨 내자!' }
        ],
        clear: [{ who: 'elis', text: '영웅께서 단 한 대도 맞지 않으셨어요! 폭격수가 물러났어요.' }],
        fail: [{ who: 'sera', text: '아야! 영웅이 맞았어… 다시 막아 보자!' }]
      }
    },
    {
      no: 7, chapter: 4, ep: 1, title: '공성 거신병', stamina: 5,
      bossName: '공성 거신병', bossImg: 'assets/cards/m_siege_golem.webp', ai: 'master', bossHp: 32,
      loanName: '성채 방어 덱', loanDeck: G3_DECK.g3_siege_loan, bossDeck: G3_DECK.g3_boss_siege,
      objective: { type: 'killTarget', target: { tag: 'siege', name: '공성 거신병' }, count: 1, withinTurns: 5, winText: '공성 거신병 격파!', loseText: '성벽이 무너졌다…' },
      setup: { myRes: { G: 2, M: 1 }, enemyField: [{ lane: 2, card: 'm_siege_golem', lv: 1, tag: 'siege', name: '공성 거신병', atk: 3, hp: 10 }], enemyRes: { G: 1, M: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '…성벽… 붕괴… 개시…', taunt: '…융단… 폭격…',
      winQuote: '…코어… 정지… 성채… 열린다…', loseQuote: '성벽이 무너졌다…',
      reward: { gold: 480, gems: 20, card: 'm_siege_golem' },
      script: {
        intro: [
          { who: 'sera', text: '저… 저 큰 돌덩이가 성벽을 부수고 있어!' },
          { who: 'rueri', text: '공성 거신병이다. 성채의 외벽이 뚫리기 전에 놈을 막아야 한다. 5턴이면 충분해.' },
          { who: 'elis', text: '거신병의 코어를 노리면 멈출 수 있어요. 앞을 막는 적을 뚫고 집중해요!' },
          { who: 'narrator', text: '부서진 성채가 흔들린다. 5턴 안에 공성 거신병을 격파하자!' }
        ],
        clear: [{ who: 'rueri', text: '거신병이 무너졌다! 성채 안쪽으로 들어갈 틈이 생겼다.' }],
        fail: [{ who: 'elis', text: '거신병의 주먹이 너무 무거워요… 다시 도전해요.' }]
      }
    },
    {
      no: 8, chapter: 4, ep: 2, title: '철벽 수문장', stamina: 5,
      bossName: '철벽 수문장', bossImg: 'assets/cards/g_shieldmaiden.webp', ai: 'master', bossHp: 32,
      loanName: '수문 사수 덱', loanDeck: G3_DECK.g3_gate_loan, bossDeck: G3_DECK.g3_boss_gate,
      objective: { type: 'protectUnit', turns: 4, name: '성채의 수호 방패', winText: '성채의 수호 방패를 지켜 냈다!', loseText: '수문 방패가 무너졌다…' },
      setup: { myRes: { G: 1, L: 1 }, myField: [{ lane: 1, card: 'l_celestial_shield', lv: 1, tag: 'protect', protected: true, name: '성채의 수호 방패', hp: 8, atk: 1 }], enemyField: [{ lane: 3, card: 'g_knight', lv: 1, atk: 1, hp: 3 }] },
      scriptedAi: { mode: 'passive' },
      quote: '이 수문은 성채의 마지막 벽이다. 이 방패를 넘어 보아라.', taunt: '무슨 수를 써도 뚫리지 않는다!',
      winQuote: '…수문이 열렸다. 저 너머, 옥좌에서 전쟁군주가 기다린다.', loseQuote: '수문 방패가 무너졌다…',
      reward: { gold: 520, gems: 22, card: 'g_shieldmaiden' },
      script: {
        intro: [
          { who: 'rueri', text: '성채의 수문을 지키는 철벽 수문장. 저자가 들고 있는 방패가 성채의 마지막 벽이다.' },
          { who: 'elis', text: '수문 앞의 방패를 4턴 동안 지켜 내야 해요. 방패가 쓰러지면 수문도 열리지 않아요!' },
          { who: 'sera', text: '저 방패만 계속 지키면 되는 거지? 좋아, 막아 보자!' },
          { who: 'narrator', text: '철벽 수문장이 수문을 봉쇄한다. 성채의 수호 방패를 4턴 지켜 내자!' }
        ],
        clear: [{ who: 'g3gate', text: '…함은… 인정하지… 않는다… 그러나… 길은… 열렸다…' }],
        fail: [{ who: 'elis', text: '방패가 밀렸어요… 다시 수문을 지켜요.' }]
      }
    },
    {
      no: 9, chapter: 5, ep: 1, title: '전쟁군주', stamina: 5,
      bossName: '전쟁군주', bossImg: 'assets/cards/g_warlord.webp', ai: 'master', bossHp: 36,
      loanName: '전쟁군주 도전 덱', loanDeck: G3_DECK.g3_warlord_loan, bossDeck: G3_DECK.g3_boss_warlord,
      objective: { type: 'killTarget', target: { tag: 'warlord', name: '전쟁군주' }, count: 1, withinTurns: 6, winText: '전쟁군주 격파!', loseText: '전쟁군주의 검에 길이 막혔다…' },
      setup: { myRes: { G: 2, L: 1 }, enemyField: [{ lane: 2, card: 'g_warlord', lv: 1, tag: 'warlord', name: '전쟁군주', atk: 4, hp: 12 }], enemyRes: { G: 2 } },
      scriptedAi: { mode: 'passive' },
      quote: '천 년을 다시 걷는 전쟁의 발길을, 네가 멈추겠는가.', taunt: '전선이여, 불타라!',
      winQuote: '…쓰러졌다… 그러나… 진짜 심판이… 기다린다…', loseQuote: '전쟁군주의 검에 길이 막혔다…',
      reward: { gold: 800, gems: 35, card: 'g_warlord' },
      script: {
        intro: [
          { who: 'g3warlord', text: '천 년을 다시 걷는 전쟁의 발길을, 네가 멈추겠는가.' },
          { who: 'rueri', text: '전쟁군주… 천년전쟁의 모든 전선을 지휘했던 자다. 6턴 안에 끝내야 해!' },
          { who: 'remiel', text: '…전쟁을 끝내는 건, 이 자를 쓰러뜨리는 것.' },
          { who: 'narrator', text: '옥좌의 전쟁군주가 대검을 뽑는다. 6턴 안에 전쟁군주를 격파하자!' }
        ],
        clear: [{ who: 'g3warlord', text: '…크윽… 나는… 전쟁의 종이 아닌… 시작이었을 뿐…' }],
        fail: [{ who: 'sera', text: '전쟁군주의 검이 너무 커! 다시 도전하자!' }]
      }
    },
    {
      no: 10, chapter: 5, ep: 2, title: '시대의 심판자', stamina: 5,
      bossName: '시대의 심판자', bossImg: 'assets/cards/g_emperor_kadan.webp', ai: 'master', bossHp: 40,
      loanName: '시대의 심판 덱', loanDeck: G3_DECK.g3_judge_loan, bossDeck: G3_DECK.g3_boss_judge,
      objective: { type: 'killTarget', target: { tag: 'judge', name: '시대의 심판자' }, count: 1, withinTurns: 6, winText: '시대의 심판자 격파!', loseText: '시대의 심판자에게 무릎을 꿇었다…' },
      setup: { myRes: { G: 2, L: 1 }, enemyField: [{ lane: 2, card: 'g_emperor_kadan', lv: 1, tag: 'judge', name: '시대의 심판자', atk: 5, hp: 13 }], enemyRes: { G: 3, L: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '전쟁의 끝에 선 너희에게 묻겠다. 이 시대는 누가 심판해야 하는가.', taunt: '심판의 시간이다.',
      winQuote: '…천년전쟁이 끝났다. 그러나 빛과 어둠의 전투가 아직 남아 있다…', loseQuote: '시대의 심판자에게 무릎을 꿇었다…',
      reward: { gold: 1000, gems: 45, card: 'g_emperor_kadan' },
      script: {
        intro: [
          { who: 'g3judge', text: '전쟁의 끝에 선 너희에게 묻겠다. 이 시대는 누가 심판해야 하는가.' },
          { who: 'rueri', text: '시대의 심판자… 천 년의 전쟁을 지켜보며 왕좌를 지켰다는 전설의 존재다.' },
          { who: 'sera', text: '뭐야, 저 사람… 황금 갑옷이 번쩍번쩍해! 엄청 강해 보여!' },
          { who: 'remiel', text: '…시대를 심판할 건 그 자가 아니다. 우리가 전쟁을 끝낸다.' },
          { who: 'narrator', text: '시대의 심판자가 황금 심판의 검을 들어 올린다. 6턴 안에 시대의 심판자를 격파하자!' }
        ],
        clear: [{ who: 'g3judge', text: '…흥… 이 시대의 심판은… 너희에게 맡기마… 빛과 어둠이… 기다린다…' }],
        fail: [{ who: 'elis', text: '심판의 빛이 너무 강해요… 다시 도전해요!' }]
      }
    }
  ];

  /* ---------- G3 진행도 저장 (md_g3_cleared) · 완주 보상 (md_g3_claimed) ---------- */
  const G3_KEY = 'md_g3_cleared';
  const G3_CLAIM_KEY = 'md_g3_claimed';
  const G3_FINAL_REWARD = { gold: 4000, gems: 150, packs: [{ id: 'premium', n: 2 }, { id: 'G34', n: 1 }], exp: 120 };
  /* v109 하위 호환: 기존 md_g34_cleared 1~3(G3 시절) → G3 1~3화 클리어로 병합 */
  function g3LegacyCleared() {
    const out = [];
    try {
      const leg = Store().get('md_g34_cleared', []);
      if (Array.isArray(leg)) [1, 2, 3].forEach(function (n) { if (leg.indexOf(n) >= 0) out.push(n); });
    } catch (e) { }
    return out;
  }
  function g3Cleared() {
    let stored = [];
    try { const a = Store().get(G3_KEY, []); stored = Array.isArray(a) ? a.slice() : []; } catch (e) { stored = []; }
    g3LegacyCleared().forEach(function (n) { if (stored.indexOf(n) < 0) stored.push(n); });
    stored.sort(function (a, b) { return a - b; });
    return stored;
  }
  function g3Save(list) {
    try { Store().set(G3_KEY, list.slice()); } catch (e) { }
  }
  function g3ByNo(no) { return G3_STORY.find(function (e) { return e.no === Number(no); }) || null; }
  function g3IsCleared(no) { return g3Cleared().indexOf(Number(no)) >= 0; }
  function g3EpisodeUnlocked(no) { return Number(no) === 1 || g3IsCleared(Number(no) - 1); }
  function g3Next() {
    for (let i = 0; i < G3_STORY.length; i++) { if (!g3IsCleared(G3_STORY[i].no)) return G3_STORY[i]; }
    return null;
  }
  function g3Label(ep) { return ep.chapter + '-' + ep.ep + ' ' + ep.title; }
  /* G3 해금 — G2 「망각의 해안」 20화 완주 또는 관리자(GM) · 기존 md_g34_cleared 보유자(해금 상태) 호환 유지 */
  function g3SeriesUnlocked() {
    try { if (Core() && Core().isOwner && Core().isOwner()) return true; } catch (e) { }
    if (g2Cleared().length >= G2_STORY.length) return true;
    if (g3LegacyCleared().length > 0) return true;
    return g3Cleared().length > 0;
  }
  function g3Claimed() {
    try { return !!Store().get(G3_CLAIM_KEY, false); } catch (e) { return false; }
  }
  /* 10화 전 화 완주 보상 — 중복 수령 차단(md_g3_claimed) */
  function g3ClaimCompletion() {
    const C = Core();
    if (!C) return { ok: false, reason: 'no_core' };
    if (g3Cleared().length < G3_STORY.length) return { ok: false, reason: 'not_cleared', cleared: g3Cleared().length };
    if (g3Claimed()) return { ok: false, reason: 'already' };
    const rw = G3_FINAL_REWARD; const rewards = [];
    try { Store().set(G3_CLAIM_KEY, true); } catch (e) { }
    if (rw.gold) { C.addGold(rw.gold); rewards.push({ txt: '💰 +' + fmt(rw.gold) + ' G' }); }
    if (rw.gems) { C.addGems(rw.gems); rewards.push({ txt: '💎 +' + rw.gems }); }
    (rw.packs || []).forEach(function (p) {
      if (C.addOwnedPack && C.addOwnedPack(p.id, p.n)) {
        const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {};
        rewards.push({ txt: '🎒 ' + (pk.short || pk.name || p.id) + ' ×' + p.n });
      }
    });
    try { C.addExp(rw.exp || 100); rewards.push({ txt: '⭐ EXP +' + (rw.exp || 100) }); } catch (e) { }
    return { ok: true, rewards: rewards };
  }
  O.G3 = {
    KEY: G3_KEY, CLAIM_KEY: G3_CLAIM_KEY, FINAL_REWARD: G3_FINAL_REWARD, TOTAL: G3_STORY.length,
    cleared: g3Cleared, save: g3Save, byNo: g3ByNo, isCleared: g3IsCleared, unlocked: g3EpisodeUnlocked,
    next: g3Next, label: g3Label, CHAPTERS: G3_CHAPTERS, seriesUnlocked: g3SeriesUnlocked,
    claimed: g3Claimed, claimCompletion: g3ClaimCompletion
  };

  /* ---------- G3 대화 연출 · 전투 · 보상 (v109) ---------- */
  let dlg3 = null;   /* { no, step } */
  function openG3Episode(no) {
    const ep = g3ByNo(no); if (!ep) return false;
    if (!g3SeriesUnlocked()) { toast('G2 「망각의 해안」 20화를 완주하면 G3가 해금됩니다'); return false; }
    if (!g3EpisodeUnlocked(no) && !mapGM()) { toast('이전 화를 먼저 클리어해야 해금됩니다'); return false; }
    dlg3 = { no: ep.no, step: 0 };
    const lines = (ep.script && ep.script.intro) ? ep.script.intro : [];
    if (!lines.length) { dlg3 = null; return Quest.startG3Battle(no); }
    UI().modal('<div class="orig-g1-dlg" id="orig-g3-dialog" data-series="g3"></div>', {
      cls: 'orig-g1-dialog-modal', backdropClose: false,
      onMount: function (m) {
        const root = m.querySelector('#orig-g3-dialog'); if (!root) return;
        root.onclick = function (e) {
          const b = e.target.closest ? e.target.closest('button') : null;
          if (!b) return;
          if (b.id === 'orig-g3-dlg-skip') { clickSfx(); const n = dlg3 ? dlg3.no : ep.no; dlg3 = null; UI().closeModal(); Quest.startG3Battle(n); return; }
          if (b.id === 'orig-g3-dlg-next') {
            clickSfx();
            const n = dlg3 ? dlg3.no : ep.no; const e2 = g3ByNo(n); const total = (e2.script && e2.script.intro) ? e2.script.intro.length : 0;
            if (dlg3 && dlg3.step + 1 < total) { dlg3.step += 1; renderG3Dialog(); }
            else { dlg3 = null; UI().closeModal(); Quest.startG3Battle(n); }
          }
        };
        renderG3Dialog();
      }
    });
    return true;
  }
  function renderG3Dialog() {
    const root = document.getElementById('orig-g3-dialog'); if (!root || !dlg3) return;
    const ep = g3ByNo(dlg3.no); if (!ep) return;
    const lines = (ep.script && ep.script.intro) ? ep.script.intro : [];
    const step = Math.max(0, Math.min(lines.length - 1, dlg3.step));
    const ln = lines[step] || { who: 'narrator', text: '' };
    const ch = G3_CHARS[ln.who] || G3_CHARS.narrator;
    const last = step >= lines.length - 1;
    const deck = (ep.loanDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    const deckHTML = deck.map(function (id) {
      const c = MD.CARD[id]; if (!c) return '';
      const path = c.art || ('assets/cards/' + id + '.webp');
      return '<div class="orig-g1-dlg-deck-card orig-g3-dlg-deck-card" data-card-id="' + esc(id) + '" data-attr="' + esc(c.attr) + '"><img src="' + MD.Art.cardUrl(id) + '" data-art-path="' + esc(path) + '" alt="' + esc(c.name) + '"><span>' + esc(c.name) + '</span></div>';
    }).join('');
    root.dataset.ep = String(ep.no); root.dataset.step = String(step); root.dataset.total = String(lines.length); root.dataset.who = ln.who || ''; root.dataset.series = 'g3';
    root.innerHTML =
      '<div class="orig-g1-dlg-top">' +
        '<span class="orig-g1-dlg-ch">⚔️ G3 · ' + esc(G3_CHAPTERS[ep.chapter] || '') + ' · ' + ep.chapter + '-' + ep.ep + '</span>' +
        '<span class="orig-g1-dlg-step" id="orig-g3-dlg-step">' + (step + 1) + ' / ' + lines.length + '</span>' +
      '</div>' +
      '<div class="orig-g1-dlg-scene">' +
        '<div class="orig-g1-dlg-portrait' + (ln.who === 'narrator' ? ' narr' : '') + '" id="orig-g3-dlg-portrait">' + charImgHTML(ln.who, G3_CHARS) + '</div>' +
        '<div class="orig-g1-dlg-say">' +
          '<span class="orig-g1-dlg-name" id="orig-g3-dlg-name">' + esc(ch.name) + '</span>' +
          '<div class="orig-g1-dlg-bubble" id="orig-g3-dlg-text">' + esc(ln.text || '') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="orig-g1-dlg-deck" id="orig-g3-dlg-deck">' +
        '<div class="orig-g1-dlg-deck-head"><b>🎴 조력자 대여 덱</b><span class="orig-g1-dlg-deck-name" id="orig-g3-dlg-deck-name">' + esc(ep.loanName || '대여 덱') + ' · ' + deck.length + '장</span><span class="orig-g1-dlg-objwrap" id="orig-g3-dlg-objective">' + objectiveChip(ep.objective) + '</span></div>' +
        '<div class="orig-g1-dlg-deck-grid">' + deckHTML + '</div>' +
        '<div class="orig-g1-dlg-deck-note">💡 내 덱 선택 없이 이 대여 덱으로 바로 도전합니다. ' + esc(ep.title) + ' — ' + esc(ep.bossName) + '</div>' +
      '</div>' +
      '<div class="orig-g1-dlg-actions">' +
        '<button type="button" class="btn ghost" id="orig-g3-dlg-skip">건너뛰기</button>' +
        '<button type="button" class="btn" id="orig-g3-dlg-next">' + (last ? '⚔ 전투 시작' : '다음 ▶') + '</button>' +
      '</div>';
  }

  function startG3Battle(no) {
    const ep = g3ByNo(no); if (!ep) return false;
    const C = Core(), E2 = E();
    if (!C || !E2) return false;
    if (!g3SeriesUnlocked()) { toast('G2 「망각의 해안」 20화를 완주하면 G3가 해금됩니다'); return false; }
    const cost = ep.stamina || 5;
    const st = Stamina.spend(cost);
    if (!st.ok) { toast('스태미나가 부족합니다 (필요 ⚡' + cost + ' — 현재 ' + st.cur + ')'); openStaminaModal(); return false; }
    const loan = (ep.loanDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    const boss = (ep.bossDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    if (loan.length !== 12 || boss.length !== 12) { toast('스테이지 덱 데이터 오류'); return false; }
    const stage = { no: ep.no, title: ep.title, bossName: ep.bossName, bossImg: ep.bossImg, quote: ep.quote, taunt: ep.taunt, passiveText: '' };
    const meta = { g3: true, g1: false, g2: false, g34: false, epNo: ep.no, chapter: ep.chapter, stage: stage, aiLevel: ep.ai, objective: ep.objective || null, setup: ep.setup || null, scriptedAi: ep.scriptedAi || null, dayEffect: null, loan: true, deckRef: 'loan', deckCards: loan.slice() };
    let state;
    try {
      state = E2.newGame({
        seed: rnd(1e9) + 1, mode: 'story', meta: meta,
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: '레미엘', deck: loan.slice(), deckName: ep.loanName, heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
        p1: { uid: 'g3boss' + ep.no, name: ep.bossName, heroImg: ep.bossImg, heroName: G3_CHAPTERS[ep.chapter] || ep.title, deck: boss.slice(), deckName: '보스 덱', isAI: true, ai: ep.ai, bossHp: ep.bossHp || 25 }
      });
    } catch (e) { console.error('g3 newGame', e); toast('전투를 시작할 수 없습니다'); return false; }
    MD.Battle.start({
      state: state, myIdx: 0, mode: 'story', meta: meta,
      onFinish: function (win, s) { finishG3Battle(ep.no, win, s); },
      onForfeit: function () { }
    });
    return true;
  }

  function finishG3Battle(no, win, s) {
    try {
      const ep = g3ByNo(no); if (!ep) return;
      const C = Core();
      const rw = ep.reward || { gold: 300, gems: 12 };
      const failLn = (ep.script && ep.script.fail && ep.script.fail[0]) || null;
      const clearLn = (ep.script && ep.script.clear && ep.script.clear[0]) || null;
      if (win) {
        const first = !g3IsCleared(no);
        const rewards = [];
        if (first) {
          const list = g3Cleared(); if (list.indexOf(no) < 0) list.push(no); g3Save(list);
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
        const next = g3ByNo(no + 1);
        const buttons = [];
        if (next) buttons.push({ label: '▶ 다음 화 — ' + g3Label(next), cls: 'lg', onClick: function () { questView = 'g3'; UI().show('story'); setTimeout(function () { Quest.openG3Episode(next.no); }, 140); } });
        if (!next && !g3Claimed() && g3Cleared().length >= G3_STORY.length) {
          buttons.push({ label: '🏆 G3 10화 완주 보상 받기', cls: 'lg', onClick: function () { questView = 'g3'; Quest.claimG3(); } });
        }
        buttons.push({ label: '스토리 목록', cls: (next || !buttons.length) ? '' : 'lg', onClick: function () { questView = 'g3'; UI().show('story'); } });
        buttons.push({ label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; UI().show('story'); } });
        const objTxt = (ep.objective && s && (s.winReason === 'objective' || s.winReason === 'turnLimit' || s.winReason === 'hp')) ? ('🎯 ' + (s.winReason === 'objective' ? (ep.objective.winText || '특수 조건 달성!') : '전투 승리!') + ' · ') : '';
        Packs().showResult({
          win: true, title: 'VICTORY',
          sub: objTxt + '“' + ep.winQuote + '” — ' + ep.bossName + ' 격파!' + (first && next ? ' · 🔓 ' + next.chapter + '-' + next.ep + ' 「' + next.title + '」 해금!' : '') + (first && !next ? ' · 🏆 G3 「천년전쟁」 10화 완주! 완주 보상을 받으세요!' : ''),
          rewards: rewards, buttons: buttons
        });
        if (clearLn) {
          const ch = G3_CHARS[clearLn.who] || G3_CHARS.narrator;
          setTimeout(function () { toast('💬 ' + ch.name + ': ' + clearLn.text, 3200); }, 650);
        }
        if (first && next) setTimeout(function () { toast('🔓 ' + next.chapter + '-' + next.ep + ' 「' + next.title + '」 해금!', 3000); }, 420);
        /* v109: 🔁 GM 연속 자동 — G3 승리 시 다음 화 자동 진입 (10화 완주 시 정지) */
        if (next) autoContinue({ mode: 'g3', label: 'G3 ' + g3Label(next) + ' 「' + next.title + '」 자동 진입', delay: 1500, run: function () { return startG3Battle(next.no); } });
        else autoStop('🔁 연속 자동 정지 — ⚔️ G3 천년전쟁 10화 완주!');
      } else {
        const objFail = ep.objective && s && (s.winReason === 'objectiveFail' || s.winReason === 'turnLimit');
        Packs().showResult({
          win: false, title: 'DEFEAT',
          sub: (objFail ? '🎯 ' + (ep.objective.loseText || '특수 조건 실패…') + ' · ' : '') + '“' + ep.loseQuote + '” — ' + ep.bossName + '에게 패배했습니다',
          rewards: [{ txt: failLn ? ('💬 ' + ((G3_CHARS[failLn.who] || G3_CHARS.narrator).name) + ': ' + failLn.text) : '💬 다시 한 번 도전해 보자.' }],
          buttons: [
            { label: '다시 도전', cls: 'lg', onClick: function () { questView = 'g3'; Quest.startG3Battle(no); } },
            { label: '스토리 목록', cls: 'ghost', onClick: function () { questView = 'g3'; UI().show('story'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; UI().show('story'); } }
          ]
        });
        autoStop('🔁 연속 자동 정지 — ⚔️ G3 ' + no + '화 패배');
      }
    } catch (e) {
      console.error('finishG3Battle error', e);
      try { Packs().showResult({ win: !!win, title: win ? 'VICTORY' : 'DEFEAT', sub: '결과 처리 중 오류', rewards: [], buttons: [{ label: '스토리 목록', cls: 'lg', onClick: function () { questView = 'g3'; UI().show('story'); } }] }); } catch (e2) { }
    }
  }

  function claimG3AndShow() {
    const r = g3ClaimCompletion();
    if (!r.ok) {
      toast(r.reason === 'already' ? '이미 G3 완주 보상을 받았습니다' : '아직 10화를 모두 클리어하지 않았습니다');
      return r;
    }
    Packs().showResult({
      win: true, title: 'G3 COMPLETE',
      sub: '⚔️ G3 「천년전쟁」 10화 완주! 천 년의 전운이 걷히고 전쟁의 시대가 막을 내렸습니다.',
      rewards: r.rewards,
      buttons: [
        { label: 'G3 스토리 목록', cls: 'lg', onClick: function () { questView = 'g3'; if (MD.UI.current === 'story') renderStoryTab(); else MD.UI.show('story'); } },
        { label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; if (MD.UI.current === 'story') renderStoryTab(); else MD.UI.show('story'); } }
      ]
    });
    return r;
  }

  function g3EpCardHTML(ep, opts) {
    opts = opts || {};
    const cleared = g3IsCleared(ep.no);
    const unlocked = g3EpisodeUnlocked(ep.no);
    const isNext = opts.isNext;
    const cls = 'orig-g3-ep' + (cleared ? ' cleared' : '') + (unlocked ? '' : ' locked') + (isNext ? ' next-target' : '');
    const stTxt = !unlocked ? '🔒' : (cleared ? '✔ 클리어' : (isNext ? '▶ 지금 진행' : '도전'));
    const rw = ep.reward || {};
    return '<div class="' + cls + '" data-g3-no="' + ep.no + '" data-state="' + (!unlocked ? 'locked' : (cleared ? 'cleared' : (isNext ? 'next' : 'open'))) + '" role="button" tabindex="0">' +
      '<div class="orig-g3-ep-thumb"><img src="' + MD.Art.url(ep.bossImg) + '" data-art-path="' + esc(ep.bossImg) + '" alt=""></div>' +
      '<div class="orig-g3-ep-body">' +
        '<div class="orig-g3-ep-no">' + ep.chapter + '-' + ep.ep + (isNext ? ' <span class="orig-g3-badge next">▶ 지금 진행할 화</span>' : '') + (cleared ? ' <span class="orig-g3-badge ok">✔ 클리어</span>' : '') + (!unlocked ? ' <span class="orig-g3-badge no">🔒 이전 화 클리어 필요</span>' : '') + '</div>' +
        '<div class="orig-g3-ep-title">' + esc(ep.title) + '</div>' +
        '<div class="orig-g3-ep-desc">' + esc(ep.bossName) + ' · 🎴 ' + esc(ep.loanName || '대여 덱') + '</div>' +
        '<div class="orig-g3-ep-chips">' + objectiveChip(ep.objective) + '<span class="orig-g3-rw">💰 ' + fmt(rw.gold || 0) + ' · 💎 ' + (rw.gems || 0) + (rw.card && MD.CARD[rw.card] ? (' · 🃏 ' + esc(MD.CARD[rw.card].name)) : '') + '</span></div>' +
      '</div>' +
      '<span class="orig-g3-ep-go">' + stTxt + '</span>' +
    '</div>';
  }

  function renderG3List(el) {
    const unlockedSeries = g3SeriesUnlocked();
    const cleared = g3Cleared().length;
    const nextEp = g3Next();
    const claimed = g3Claimed();
    const fr = G3_FINAL_REWARD;
    const frTxt = '💰 ' + fmt(fr.gold) + ' G · 💎 ' + fr.gems + ' · ' + fr.packs.map(function (p) { const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {}; return (pk.short || p.id) + ' ×' + p.n; }).join(' · ');
    const chapters = [1, 2, 3, 4, 5];
    const mapView = unlockedSeries && mapMode('g3') === 'map';   /* v109: 기본값 🗺️ 지도 */
    let html = '<div class="orig-quest' + (mapView ? ' orig-mapview' : '') + '" id="orig-g3-list" data-view="g3" data-mode="' + (!unlockedSeries ? 'locked' : (mapView ? 'map' : 'list')) + '" data-cleared="' + cleared + '" data-unlocked="' + (unlockedSeries ? '1' : '0') + '" data-claimed="' + (claimed ? '1' : '0') + '">' +
      '<header class="orig-q-head orig-q-subhead">' +
        '<button type="button" class="orig-q-back" data-qback="hub" aria-label="퀘스트 허브로">◀</button>' +
        '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">STORY MODE · 원작 스토리 G3</div><h1 class="orig-q-title">⚔️ G3 천년전쟁</h1></div>' +
        hubStaminaHTML() +
      '</header>';
    if (!unlockedSeries) {
      html += '<div class="orig-g3-lockbox" id="orig-g3-locked"><b>🔒 G2 「망각의 해안」 20화 완주 시 해금</b><span>현재 G2 ' + g2Cleared().length + '/20 클리어 — G3는 천 년 전의 전쟁이 다시 시작되는 이야기입니다.</span></div>';
    } else {
      html += mapToggleHTML('g3');
      html += '<div class="orig-q-prog"><span>진행도 <b>' + cleared + '/10</b> 화</span><span class="orig-q-prog-bar"><i style="width:' + Math.round(cleared / 10 * 100) + '%"></i></span></div>';
      if (nextEp) {
        html += '<div class="orig-g3-next" id="orig-g3-next" data-g3-next="' + nextEp.no + '" role="button" tabindex="0">' +
          '<div class="orig-g3-next-txt"><span class="orig-g3-next-lb">▶ 다음 진행 화 · ' + nextEp.chapter + '-' + nextEp.ep + '</span><b>' + esc(nextEp.title) + '</b><span>' + esc(nextEp.bossName) + ' · 🎴 ' + esc(nextEp.loanName) + ' · ⚡' + (nextEp.stamina || 5) + '</span></div>' +
          '<span class="orig-g3-next-go">대화 시작 ▶</span>' +
        '</div>';
      } else {
        html += '<div class="orig-g3-next done" id="orig-g3-next"><div class="orig-g3-next-txt"><span class="orig-g3-next-lb">🏆 G3 완주</span><b>천년전쟁 — 10화 클리어!</b><span>천 년의 전운이 걷혔습니다. 완주 보상을 챙기세요.</span></div></div>';
      }
      if (cleared >= 10 && !claimed) {
        html += '<div class="orig-g3-final ready" id="orig-g3-final" data-claimed="0"><div class="orig-g3-final-txt"><span class="orig-g3-final-lb">🏆 G3 10화 완주 보상</span><b>' + esc(frTxt) + '</b></div><button type="button" class="orig-g3-claimbtn" id="orig-g3-claim">🏆 받기 ▶</button></div>';
      } else if (cleared >= 10 && claimed) {
        html += '<div class="orig-g3-final done" id="orig-g3-final" data-claimed="1"><div class="orig-g3-final-txt"><span class="orig-g3-final-lb">🏆 G3 10화 완주 보상</span><b>✔ 완주 보상 수령 완료</b></div></div>';
      } else if (!mapView) {
        html += '<div class="orig-g3-final pending" id="orig-g3-final" data-claimed="0"><div class="orig-g3-final-txt"><span class="orig-g3-final-lb">🏆 G3 10화 완주 보상</span><b>' + esc(frTxt) + '</b><span>남은 화 ' + (10 - cleared) + ' — 10화 전 화 클리어 시 수령</span></div></div>';
      }
      if (mapView) {
        html += mapBoxHTML('g3');
      } else {
        chapters.forEach(function (ch) {
          const eps = G3_STORY.filter(function (e) { return e.chapter === ch; });
          const cc = eps.filter(function (e) { return g3IsCleared(e.no); }).length;
          html += '<section class="orig-g3-chapter" data-chapter="' + ch + '">' +
            '<div class="orig-g3-ch-head"><b>' + esc(G3_CHAPTERS[ch]) + '</b><span>' + cc + '/' + eps.length + '</span></div>' +
            '<div class="orig-g3-ep-list">' + eps.map(function (e) { return g3EpCardHTML(e, { isNext: nextEp && nextEp.no === e.no }); }).join('') + '</div>' +
          '</section>';
        });
      }
    }
    html += '</div>';
    el.innerHTML = html;
    if (mapView) mapMount(el, 'g3');
    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-qback],[data-qstamina],[data-map-mode],[data-g3-no],#orig-g3-next,#orig-g3-claim') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.qstamina) { openStaminaModal(); return; }
      if (t.dataset.qback === 'hub') { questView = 'hub'; renderStoryTab(); return; }
      if (t.dataset.mapMode) { setMapMode('g3', t.dataset.mapMode); renderStoryTab(); return; }
      if (t.id === 'orig-g3-claim') { claimG3AndShow(); return; }
      const isNode = !!(t.classList && t.classList.contains('map-node'));
      let no = null;
      if (t.getAttribute('data-g3-no')) no = Number(t.getAttribute('data-g3-no'));
      else if (t.id === 'orig-g3-next' && t.dataset.g3Next) no = Number(t.dataset.g3Next);
      if (!no) return;
      if (isNode || (unlockedSeries && mapMode('g3') === 'map' && t.id === 'orig-g3-next')) { mapWalkThen(el, 'g3', no, function () { openG3Episode(no); }); return; }
      openG3Episode(no);
    };
  }


  /* ============================================================
     v109: ✨ G4 「빛과 어둠」 — 10화 (5챕터 × 2화)
     · 해금: G3 「천년전쟁」 10화 완주 또는 관리자(GM) — 기존 md_g34_cleared 보유자 호환 유지
     · 대화 연출 + 조력자 대여 덱 + 특수 클리어 조건 + 10화 완주 보상 (4,500 G · 💎 180 · 황실 전설 팩 ×1 + 프리미엄 팩 ×2)
     · 저장 키: md_g4_cleared · md_g4_claimed
     ============================================================ */
  const G4_DECK = {
    g4_ward_loan: ['l_radiant_ward_knight', 'l_holy_ward_prayer', 'n_sanctuary_grove_keeper', 'l_priest', 'l_heal', 'l_blessing', 'l_knight', 'l_archer', 'l_paladin', 'l_angel', 'n_elf', 'n_archer'],
    g4_boss_ward: ['l_knight', 'l_paladin', 'l_angel', 'l_archer', 'l_valkyrie', 'l_light_rider', 'l_priest', 'l_acolyte', 'l_heal', 'l_blessing', 'l_celestial_shield', 'l_sanctum_sentinel'],
    g4_templar_loan: ['l_sanctum_sentinel', 'l_temple_warden', 'l_celestial_shield', 'l_shield_soldier', 'l_knight', 'l_paladin', 'l_priest', 'l_heal', 'l_blessing', 'l_purify', 'n_elf', 'n_druid'],
    g4_boss_templar: ['l_temple_warden', 'l_sanctum_sentinel', 'l_celestial_shield', 'l_shield_soldier', 'l_knight', 'l_paladin', 'l_light_rider', 'l_hammer_warrior', 'l_valkyrie', 'l_acolyte', 'l_priest', 'l_blessing'],
    g4_storm_loan: ['n_storm_hawk_shaman', 'm_storm', 'm_storm_tuner', 'm_lightning_servant', 'm_witchlady', 'm_arcane_surge', 'm_storm_summon_circle', 'm_icebolt', 'm_frostshield', 'n_elf', 'n_archer', 'n_druid'],
    g4_boss_storm: ['n_storm_hawk_shaman', 'm_storm', 'm_storm_tuner', 'm_lightning_servant', 'm_witchlady', 'm_arcane_surge', 'm_storm_summon_circle', 'm_tidal_wave', 'm_tsunami', 'm_icebolt', 'm_frostshield', 'm_lightning'],
    g4_tide_loan: ['m_undine_aquora', 'm_water_servant', 'm_jellyfish', 'm_dolphin', 'm_merfolk_sise', 'm_icebolt', 'm_tidal_wave', 'm_tsunami', 'm_frostshield', 'n_elf', 'n_archer', 'n_druid'],
    g4_boss_tide: ['m_undine_aquora', 'm_merfolk_seris', 'm_water_servant', 'm_jellyfish', 'm_dolphin', 'm_giant_squid', 'm_ice_mage', 'm_icebolt', 'm_tidal_wave', 'm_tsunami', 'm_frostshield', 'm_arcane_warden'],
    g4_abyss_loan: ['d_abyss_mist_witch', 'd_abyss_mist_spell', 'd_wraith', 'd_ghoul', 'd_skeleton', 'd_curse', 'd_soulthief', 'd_vampire', 'd_assassin', 'm_wisp', 'm_icebolt', 'm_magic_missile'],
    g4_boss_abyss: ['d_abyss_mist_witch', 'd_abyss_mist_spell', 'd_graveyard_necromancer', 'd_wraith_summoner', 'd_skeleton', 'd_skeleton_knight', 'd_wraith', 'd_ghoul', 'd_curse', 'd_soulthief', 'd_ancient_curse', 'd_mind_storm'],
    g4_priest_loan: ['l_priest', 'l_heal', 'l_purifying_light', 'l_blessing', 'l_judgment', 'l_knight', 'd_blood_priestess', 'd_curse', 'd_wraith', 'd_assassin', 'd_shadow_burst', 'd_abyss_mist_spell'],
    g4_boss_priest: ['d_blood_priestess', 'd_wraith_summoner', 'd_abyss_mist_witch', 'd_abyss_mist_spell', 'd_curse', 'd_dark_ritual', 'd_blood_armor', 'd_death_ray', 'd_skeleton', 'd_wraith', 'd_ghoul', 'd_grave_warden'],
    g4_gate_loan: ['m_time_guardian', 'm_arcane_warden', 'm_mana_knight', 'm_rune_aegis_knight', 'm_astral_archmage', 'm_mana_spring_wisp', 'm_starlight_volley', 'm_blue_moon_well', 'l_paladin', 'l_knight', 'l_heal', 'l_blessing'],
    g4_boss_gate: ['m_time_guardian', 'm_arcane_warden', 'm_mana_knight', 'm_astral_archmage', 'm_archmage', 'm_elder_sage_of_ages', 'm_mana_spring_wisp', 'm_magic_missile', 'm_icebolt', 'm_fireball', 'm_lightning', 'm_rune_aegis_knight'],
    g4_twins_loan: ['l_light_arbiter', 'l_judgment', 'l_sunburst', 'l_archangel', 'l_paladin', 'l_heal', 'l_blessing', 'm_starfall_sage', 'm_star_oracle', 'm_starlight_volley', 'm_arcane_surge', 'm_mana_spring_wisp'],
    g4_boss_twins: ['l_light_arbiter', 'l_archangel', 'l_judgment', 'l_sunburst', 'l_dawn_archangel', 'l_radiant_seraph', 'l_valkyrie_captain', 'l_light_rider', 'm_starfall_sage', 'm_star_oracle', 'm_starlight_volley', 'm_arcane_surge'],
    g4_dawn_loan: ['l_dawn_archangel', 'l_radiant_seraph', 'l_heavenly_guardian', 'l_grand_holy_knight', 'l_oath_paladin', 'l_paladin', 'l_angel', 'l_priest', 'l_heal', 'l_blessing', 'l_judgment', 'l_pillar_of_light'],
    g4_boss_dawn: ['l_dawn_archangel', 'l_radiant_seraph', 'l_heavenly_guardian', 'l_grand_holy_knight', 'l_valkyrie_captain', 'l_archangel', 'l_angel_orpheia', 'l_angel_mikaela', 'l_angel_elia', 'l_light_rider', 'l_sunburst', 'l_judgment_day'],
    g4_dusk_loan: ['l_grand_holy_knight', 'l_dawn_archangel', 'l_radiant_seraph', 'l_oath_paladin', 'l_paladin', 'l_heal', 'l_blessing', 'l_judgment', 'l_purifying_light', 'm_astral_archmage', 'm_mana_knight', 'm_arcane_warden'],
    g4_boss_dusk: ['d_abyss_overlord', 'd_dark_lord_noctis', 'd_abyss_soulking', 'd_abyss_mist_witch', 'd_abyss_mist_spell', 'd_fallen_paladin_valen', 'd_cursed_knight', 'd_black_knight', 'd_dark_knight', 'd_curse', 'd_shadow_burst', 'd_death_sentence'],
  };

  const G4_CHARS = Object.assign({}, G1_CHARS, {
    g4ward: { name: '빛의 수호기사', img: 'card:l_radiant_ward_knight' },
    g4templar: { name: '성전 파수꾼', img: 'card:l_sanctum_sentinel' },
    g4storm: { name: '폭풍의 정령사', img: 'card:n_storm_hawk_shaman' },
    g4tide: { name: '해일 군주', img: 'card:m_undine_aquora' },
    g4abyss: { name: '심연의 주술사', img: 'card:d_abyss_mist_witch' },
    g4priest: { name: '그림자 사제', img: 'card:d_blood_priestess' },
    g4gate: { name: '경계의 감시자', img: 'card:m_time_guardian' },
    g4twins: { name: '쌍성의 심판자', img: 'card:l_light_arbiter' },
    g4dawn: { name: '여명의 천사장', img: 'card:l_dawn_archangel' },
    g4dusk: { name: '황혼의 군주', img: 'card:d_abyss_overlord' },
    narrator: G1_CHARS.narrator
  });
  O.G4_CHARS = G4_CHARS;

  const G4_CHAPTERS = {
    1: '제1장 성광의 결계',
    2: '제2장 폭풍의 해역',
    3: '제3장 심연의 안개',
    4: '제4장 균열의 문',
    5: '제5장 빛과 어둠의 저울'
  };
  O.G4_CHAPTERS = G4_CHAPTERS;

  const G4_STORY = O.G4_STORY = [
    {
      no: 1, chapter: 1, ep: 1, title: '빛의 수호기사', stamina: 5,
      bossName: '빛의 수호기사', bossImg: 'assets/cards/l_radiant_ward_knight.webp', ai: 'intermediate', bossHp: 28,
      loanName: '성광의 결계 덱', loanDeck: G4_DECK.g4_ward_loan, bossDeck: G4_DECK.g4_boss_ward,
      objective: { type: 'surviveTurns', turns: 5, winText: '5턴을 버텨 성광의 시험을 통과했다!', loseText: '성광의 결계에 짓눌렸다…' },
      setup: { myRes: { L: 1, N: 1 }, enemyField: [{ lane: 1, card: 'l_knight', lv: 1, atk: 1, hp: 3 }] },
      scriptedAi: { mode: 'passive' },
      quote: '성광이 우리를 감싼다.', taunt: '빛의 심판을 받아라!',
      winQuote: '…성광의 시험을 통과했다. 결계의 문이 열린다.', loseQuote: '성광의 결계에 짓눌렸다…',
      reward: { gold: 340, gems: 12, card: 'l_radiant_ward_knight' },
      script: {
        intro: [
          { who: 'narrator', text: '천년전쟁이 끝난 자리, 빛과 어둠의 결계가 세상을 반으로 가른다.' },
          { who: 'elis', text: '여기가 빛과 어둠의 경계… 성광의 결계가 우리를 받아 주고 있어요.' },
          { who: 'sera', text: '근데 왜 적인데 빛의 기사들이 우리를 막고 있는 거야?' },
          { who: 'narrator', text: '빛의 수호기사가 성광의 결계를 펼친다. 5턴을 버텨 결계의 시험을 통과하자!' }
        ],
        clear: [{ who: 'g4ward', text: '…성광의 결계를 견뎌 냈군. 경계 너머로 가라.' }],
        fail: [{ who: 'sera', text: '빛이 너무 눈부셔! 다시 버텨 보자!' }]
      }
    },
    {
      no: 2, chapter: 1, ep: 2, title: '성전 파수꾼', stamina: 5,
      bossName: '성전 파수꾼', bossImg: 'assets/cards/l_sanctum_sentinel.webp', ai: 'intermediate', bossHp: 30,
      loanName: '성역 돌파 덱', loanDeck: G4_DECK.g4_templar_loan, bossDeck: G4_DECK.g4_boss_templar,
      objective: { type: 'killTarget', target: { tag: 'templar', name: '성전 파수꾼' }, count: 1, withinTurns: 4, winText: '성전 파수꾼 격파!', loseText: '성전 파수꾼의 창에 막혔다…' },
      setup: { myRes: { L: 1, N: 1 }, enemyField: [{ lane: 2, card: 'l_sanctum_sentinel', lv: 1, tag: 'templar', name: '성전 파수꾼', atk: 2, hp: 7 }], enemyRes: { L: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '이 성역에 어둠은 들지 못한다.', taunt: '성광의 창을 받아라!',
      winQuote: '…성역의 문이 열렸다. 폭풍 소리가 들린다.', loseQuote: '성전 파수꾼의 창에 막혔다…',
      reward: { gold: 360, gems: 15, card: 'l_sanctum_sentinel' },
      script: {
        intro: [
          { who: 'elis', text: '성역의 입구를 지키는 성전 파수꾼이에요. 성광의 방패로 길을 막고 있어요.' },
          { who: 'remiel', text: '…저 파수꾼이 열쇠를 쥐고 있다.' },
          { who: 'sera', text: '4턴 안에 저 방패 기사를 넘어뜨리면 되는 거지? 한번 해 보자!' },
          { who: 'narrator', text: '성전 파수꾼이 창을 세운다. 4턴 안에 성전 파수꾼을 격파하자!' }
        ],
        clear: [{ who: 'elis', text: '파수꾼이 길을 비켰어요! 폭풍의 해역으로 가는 문이 열렸어요.' }],
        fail: [{ who: 'remiel', text: '…성광의 방패가 단단했다.' }]
      }
    },
    {
      no: 3, chapter: 2, ep: 1, title: '폭풍의 정령사', stamina: 5,
      bossName: '폭풍의 정령사', bossImg: 'assets/cards/n_storm_hawk_shaman.webp', ai: 'intermediate', bossHp: 30,
      loanName: '폭풍 진압 덱', loanDeck: G4_DECK.g4_storm_loan, bossDeck: G4_DECK.g4_boss_storm,
      objective: { type: 'playCard', kind: 'spell', count: 3, winText: '주문 3회로 폭풍을 잠재웠다!', loseText: '폭풍이 더 거세졌다…' },
      setup: { myRes: { N: 1, M: 2 }, enemyField: [{ lane: 2, card: 'm_storm', lv: 1, atk: 2, hp: 3 }], enemyRes: { M: 2 } },
      scriptedAi: { mode: 'passive' },
      quote: '폭풍은 내 말을 듣는다.', taunt: '번개여, 내려쳐라!',
      winQuote: '…폭풍이 가라앉았다. 그러나 해일이 다가온다…', loseQuote: '폭풍의 소용돌이에 휩쓸렸다…',
      reward: { gold: 400, gems: 15, card: 'n_storm_hawk_shaman' },
      script: {
        intro: [
          { who: 'sera', text: '꺄! 바람이 엄청 불어! 바다가 끓어오르고 있어!' },
          { who: 'elis', text: '폭풍의 정령사가 폭풍을 부르고 있어요. 주문으로 맞서 바람을 잠재워야 해요.' },
          { who: 'remiel', text: '…주문 세 번이면 폭풍의 눈이 흔들린다.' },
          { who: 'narrator', text: '폭풍의 해역이 요동친다. 주문을 3회 발동해 폭풍의 정령사를 멈추자!' }
        ],
        clear: [{ who: 'sera', text: '바람이 잦아들었어! 해일이… 저쪽에서 밀려오고 있어!' }],
        fail: [{ who: 'elis', text: '폭풍이 너무 거셉니다… 다시 주문을 걸어요.' }]
      }
    },
    {
      no: 4, chapter: 2, ep: 2, title: '해일 군주', stamina: 5,
      bossName: '해일 군주', bossImg: 'assets/cards/m_undine_aquora.webp', ai: 'intermediate', bossHp: 32,
      loanName: '해일 방벽 덱', loanDeck: G4_DECK.g4_tide_loan, bossDeck: G4_DECK.g4_boss_tide,
      objective: { type: 'surviveTurns', turns: 5, winText: '5턴을 버텨 해일을 넘겼다!', loseText: '해일에 휩쓸렸다…' },
      setup: { myRes: { M: 1, N: 1 }, enemyField: [{ lane: 1, card: 'm_water_servant', lv: 1, atk: 1, hp: 3 }] },
      scriptedAi: { mode: 'passive' },
      quote: '바다의 분노를 받아라.', taunt: '해일이여, 모든 것을 삼켜라!',
      winQuote: '…해일이 갈라졌다. 바다 너머 심연이 드러난다.', loseQuote: '해일에 휩쓸렸다…',
      reward: { gold: 440, gems: 18, card: 'm_undine_aquora' },
      script: {
        intro: [
          { who: 'elis', text: '해일 군주가 바다를 끌어올리고 있어요! 저 파도가 마을을 삼키기 전에 막아야 해요.' },
          { who: 'sera', text: '물이… 물이 너무 많아! 발이 젖는다고!' },
          { who: 'remiel', text: '…5턴. 파도가 지나갈 때까지 버틴다.' },
          { who: 'narrator', text: '거대한 해일이 밀려온다. 5턴을 버텨 해일을 넘기자!' }
        ],
        clear: [{ who: 'g4tide', text: '…바다가 너희를 인정했다. 심연의 안개가 기다린다…' }],
        fail: [{ who: 'sera', text: '으아, 파도한테 쓸려 갔어! 다시 가자!' }]
      }
    },
    {
      no: 5, chapter: 3, ep: 1, title: '심연의 주술사', stamina: 5,
      bossName: '심연의 주술사', bossImg: 'assets/cards/d_abyss_mist_witch.webp', ai: 'master', bossHp: 32,
      loanName: '안개 꿰뚫기 덱', loanDeck: G4_DECK.g4_abyss_loan, bossDeck: G4_DECK.g4_boss_abyss,
      objective: { type: 'killTarget', target: { tag: 'abyss', name: '심연의 주술사' }, count: 1, withinTurns: 5, winText: '심연의 주술사 격파!', loseText: '심연의 안개에 삼켜졌다…' },
      setup: { myRes: { D: 1, M: 1 }, enemyField: [{ lane: 2, card: 'd_abyss_mist_witch', lv: 1, tag: 'abyss', name: '심연의 주술사', atk: 3, hp: 9 }], enemyRes: { D: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '안개가 깔리면 어둠의 주문이 깨어난다.', taunt: '심연이 너희를 부른다!',
      winQuote: '…주술사가 안개에 스러졌다. 안개 너머 그림자가 움직인다.', loseQuote: '심연의 안개에 삼켜졌다…',
      reward: { gold: 480, gems: 20, card: 'd_abyss_mist_witch' },
      script: {
        intro: [
          { who: 'narrator', text: '빛이 사라진 해역, 짙은 안개가 모든 것을 삼킨다.' },
          { who: 'g4abyss', text: '안개가 깔리면 어둠의 주문이 깨어난다…' },
          { who: 'remiel', text: '…앞이 보이지 않는다. 그러나 저 안개의 중심에 주술사가 있다.' },
          { who: 'elis', text: '5턴 안에 심연의 주술사를 꺾어야 안개가 걷혀요!' },
          { who: 'narrator', text: '심연의 안개가 짙어진다. 5턴 안에 심연의 주술사를 격파하자!' }
        ],
        clear: [{ who: 'g4abyss', text: '…안개는… 걷히지… 않는다… 사제께서… 기다리신다…' }],
        fail: [{ who: 'remiel', text: '…안개 속에서 길을 잃었다.' }]
      }
    },
    {
      no: 6, chapter: 3, ep: 2, title: '그림자 사제', stamina: 5,
      bossName: '그림자 사제', bossImg: 'assets/cards/d_blood_priestess.webp', ai: 'master', bossHp: 34,
      loanName: '빛의 정화 덱', loanDeck: G4_DECK.g4_priest_loan, bossDeck: G4_DECK.g4_boss_priest,
      objective: { type: 'noHeroDamage', turns: 4, winText: '4턴 동안 영웅 무피해!', loseText: '그림자 사제의 칼날에 영웅이 쓰러졌다…' },
      setup: { myRes: { L: 1, D: 1 }, enemyField: [{ lane: 2, card: 'd_blood_priestess', lv: 1, atk: 0, hp: 5 }], enemyRes: { D: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '어서 오라, 빛에 기댄 순례자여. 이 안개가 너희의 제단이 되리라.', taunt: '어둠의 기도가 너희를 삼키리라!',
      winQuote: '…사제가 쓰러졌다. 안개 너머 균열의 문이 드러났다.', loseQuote: '그림자 사제의 칼날에 영웅이 쓰러졌다…',
      reward: { gold: 520, gems: 22, card: 'd_blood_priestess' },
      script: {
        intro: [
          { who: 'elis', text: '그림자 사제… 어둠의 기도로 영웅을 노리고 있어요!' },
          { who: 'g4priest', text: '어서 오라, 빛에 기댄 순례자여. 이 안개가 너희의 제단이 되리라.' },
          { who: 'sera', text: '저 기도 소리… 듣기만 해도 무서워! 영웅이 칼에 맞지 않게 막아야 해!' },
          { who: 'narrator', text: '그림자 사제가 검은 기도를 올린다. 4턴 동안 영웅 무피해로 버텨 내자!' }
        ],
        clear: [{ who: 'g4priest', text: '…어둠의 기도가… 꺾였다… 균열의 문 너머로… 가라…' }],
        fail: [{ who: 'sera', text: '아야! 영웅이 맞았잖아… 다시 해 보자.' }]
      }
    },
    {
      no: 7, chapter: 4, ep: 1, title: '경계의 감시자', stamina: 5,
      bossName: '경계의 감시자', bossImg: 'assets/cards/m_time_guardian.webp', ai: 'master', bossHp: 34,
      loanName: '균열의 문 덱', loanDeck: G4_DECK.g4_gate_loan, bossDeck: G4_DECK.g4_boss_gate,
      objective: { type: 'killTarget', target: { tag: 'gatekeeper', name: '경계의 감시자' }, count: 1, withinTurns: 5, winText: '경계의 감시자 격파!', loseText: '경계에서 길을 잃었다…' },
      setup: { myRes: { M: 1, L: 1 }, enemyField: [{ lane: 2, card: 'm_time_guardian', lv: 1, tag: 'gatekeeper', name: '경계의 감시자', atk: 3, hp: 10 }], enemyRes: { M: 2 } },
      scriptedAi: { mode: 'passive' },
      quote: '경계를 넘으려는 자여. 너희는 어느 쪽의 편이냐.', taunt: '균열이 너희를 삼킨다.',
      winQuote: '…감시자가 물러났다. 균열 너머 쌍성이 빛난다.', loseQuote: '경계에서 길을 잃었다…',
      reward: { gold: 620, gems: 26, card: 'm_time_guardian' },
      script: {
        intro: [
          { who: 'narrator', text: '균열의 문. 빛과 어둠이 맞닿은 곳에서 시간이 비틀린다.' },
          { who: 'g4gate', text: '경계를 넘으려는 자여. 너희는 어느 쪽의 편이냐.' },
          { who: 'elis', text: '경계의 감시자가 균열의 문을 지키고 있어요. 5턴 안에 문을 열어야 해요!' },
          { who: 'remiel', text: '…우리는 빛도 어둠도 아니다. 경계를 넘는다.' },
          { who: 'narrator', text: '균열의 문이 맥동친다. 5턴 안에 경계의 감시자를 격파하자!' }
        ],
        clear: [{ who: 'g4gate', text: '…문이 열렸다. 쌍성이 너희를 심판할 것이다…' }],
        fail: [{ who: 'elis', text: '시간이 뒤틀려요… 다시 문을 노려 봐요.' }]
      }
    },
    {
      no: 8, chapter: 4, ep: 2, title: '쌍성의 심판자', stamina: 5,
      bossName: '쌍성의 심판자', bossImg: 'assets/cards/l_light_arbiter.webp', ai: 'master', bossHp: 36,
      loanName: '쌍성 균형 덱', loanDeck: G4_DECK.g4_twins_loan, bossDeck: G4_DECK.g4_boss_twins,
      objective: { type: 'playCard', kind: 'creature', count: 3, winText: '크리처 3체 소환으로 균형을 맞췄다!', loseText: '쌍성의 저울이 우리를 거부했다…' },
      setup: { myRes: { L: 1, M: 1 }, enemyField: [{ lane: 2, card: 'l_light_arbiter', lv: 1, atk: 2, hp: 4 }], enemyRes: { L: 1 } },
      scriptedAi: { mode: 'passive' },
      quote: '빛과 어둠의 무게가 같아야 저울이 기운다.', taunt: '쌍성이 너희를 재리라!',
      winQuote: '…심판이 끝났다. 저울의 문이 열린다.', loseQuote: '쌍성의 저울이 우리를 거부했다…',
      reward: { gold: 680, gems: 28, card: 'l_light_arbiter' },
      script: {
        intro: [
          { who: 'narrator', text: '균열 너머, 두 개의 별이 빛과 어둠으로 맞서고 있다.' },
          { who: 'g4twins', text: '빛과 어둠의 무게가 같아야 저울이 기운다. 너희의 편을 세워 보아라.' },
          { who: 'elis', text: '쌍성의 심판자는 크리처의 수로 편을 가려요. 크리처를 3체 세워 균형을 맞혀요!' },
          { who: 'sera', text: '크리처 세 마리면 되는 거지? 좋아, 다 세워 보자!' },
          { who: 'narrator', text: '쌍성의 심판자가 저울을 든다. 크리처를 3회 소환해 심판을 통과하자!' }
        ],
        clear: [{ who: 'g4twins', text: '…균형이 잡혔다. 저울의 끝, 빛과 어둠의 저울이 열린다…' }],
        fail: [{ who: 'sera', text: '저울이 자꾸 기울어! 크리처를 더 세워 보자!' }]
      }
    },
    {
      no: 9, chapter: 5, ep: 1, title: '여명의 천사장', stamina: 5,
      bossName: '여명의 천사장', bossImg: 'assets/cards/l_dawn_archangel.webp', ai: 'master', bossHp: 38,
      loanName: '여명 수호 덱', loanDeck: G4_DECK.g4_dawn_loan, bossDeck: G4_DECK.g4_boss_dawn,
      objective: { type: 'protectUnit', turns: 4, name: '여명의 성광', winText: '여명의 성광을 지켜 냈다!', loseText: '여명의 성광이 꺼졌다…' },
      setup: { myRes: { L: 1, M: 1 }, myField: [{ lane: 1, card: 'l_angel', lv: 1, tag: 'protect', protected: true, name: '여명의 성광', hp: 8, atk: 1 }], enemyField: [{ lane: 3, card: 'l_valkyrie', lv: 1, atk: 1, hp: 3 }] },
      scriptedAi: { mode: 'passive' },
      quote: '여명의 성광을 지켜 내라. 빛이 꺼지면 저울은 어둠으로 기운다.', taunt: '새벽이 어둠을 태운다!',
      winQuote: '…여명이 빛났다. 이제 마지막 저울만이 남았다.', loseQuote: '여명의 성광이 꺼졌다…',
      reward: { gold: 900, gems: 45, card: 'l_dawn_archangel' },
      script: {
        intro: [
          { who: 'narrator', text: '빛과 어둠의 저울 앞, 새벽빛이 처음으로 어둠을 밀어낸다.' },
          { who: 'g4dawn', text: '여명의 성광을 지켜 내라. 빛이 꺼지면 저울은 어둠으로 기운다.' },
          { who: 'elis', text: '여명의 성광을 4턴 동안 지켜야 해요! 성광이 살아 있어야 빛이 이어져요.' },
          { who: 'remiel', text: '…성광을 지킨다. 4턴.' },
          { who: 'narrator', text: '여명의 천사장이 성광을 세운다. 4턴 동안 여명의 성광을 지켜 내자!' }
        ],
        clear: [{ who: 'g4dawn', text: '…여명이 밝았다. 황혼의 군주가 저울 끝에서 기다린다…' }],
        fail: [{ who: 'elis', text: '여명의 성광이 흔들렸어요… 다시 지켜 내요.' }]
      }
    },
    {
      no: 10, chapter: 5, ep: 2, title: '황혼의 군주', stamina: 5,
      bossName: '황혼의 군주', bossImg: 'assets/cards/d_abyss_overlord.webp', ai: 'master', bossHp: 40,
      loanName: '빛과 어둠의 저울 덱', loanDeck: G4_DECK.g4_dusk_loan, bossDeck: G4_DECK.g4_boss_dusk,
      objective: { type: 'killTarget', target: { tag: 'dusk', name: '황혼의 군주' }, count: 1, withinTurns: 6, winText: '황혼의 군주 격파!', loseText: '황혼의 군주가 저울을 어둠에 가라앉혔다…' },
      setup: { myRes: { L: 2, M: 1 }, enemyField: [{ lane: 2, card: 'd_abyss_overlord', lv: 1, tag: 'dusk', name: '황혼의 군주', atk: 5, hp: 13 }], enemyRes: { D: 3 } },
      scriptedAi: { mode: 'passive' },
      quote: '빛이 지고 어둠이 오는 순간… 이 저울은 나의 것이다.', taunt: '황혼이 모든 것을 삼키리라!',
      winQuote: '…저울이 균형을 되찾았다. 빛과 어둠이 다시 나뉘어 흐른다.', loseQuote: '황혼의 군주가 저울을 어둠에 가라앉혔다…',
      reward: { gold: 1200, gems: 60, card: 'd_abyss_overlord' },
      script: {
        intro: [
          { who: 'g4dusk', text: '빛이 지고 어둠이 오는 순간… 이 저울은 나의 것이다.' },
          { who: 'g4dawn', text: '여명의 힘을 모아라! 황혼의 군주가 저울을 기울이면 모든 것이 어둠에 잠긴다!' },
          { who: 'sera', text: '저 흑보랏빛… 정말 무서운데? 우리가 이길 수 있는 거야?' },
          { who: 'remiel', text: '…빛과 어둠은 둘 다 필요하다. 그러나 저울을 혼자 가지려는 자는 쓰러뜨린다.' },
          { who: 'narrator', text: '황혼의 군주가 저울을 어둠으로 기울인다. 6턴 안에 황혼의 군주를 격파하자!' }
        ],
        clear: [{ who: 'g4dusk', text: '…빛과… 어둠이… 다시… 균형을… 이루는가…' }],
        fail: [{ who: 'elis', text: '황혼의 어둠이 너무 짙어요… 다시 도전해요!' }]
      }
    }
  ];

  /* ---------- G4 진행도 저장 (md_g4_cleared) · 완주 보상 (md_g4_claimed) ---------- */
  const G4_KEY = 'md_g4_cleared';
  const G4_CLAIM_KEY = 'md_g4_claimed';
  const G4_FINAL_REWARD = { gold: 4500, gems: 180, packs: [{ id: 'royal', n: 1 }, { id: 'premium', n: 2 }], exp: 150 };
  /* v109 하위 호환: 기존 md_g34_cleared 4~6(G4 시절) → G4 1~3화 클리어로 병합 */
  function g4LegacyCleared() {
    const out = [];
    try {
      const leg = Store().get('md_g34_cleared', []);
      if (Array.isArray(leg)) [4, 5, 6].forEach(function (n) { if (leg.indexOf(n) >= 0) out.push(n - 3); });
    } catch (e) { }
    return out;
  }
  function g4Cleared() {
    let stored = [];
    try { const a = Store().get(G4_KEY, []); stored = Array.isArray(a) ? a.slice() : []; } catch (e) { stored = []; }
    g4LegacyCleared().forEach(function (n) { if (stored.indexOf(n) < 0) stored.push(n); });
    stored.sort(function (a, b) { return a - b; });
    return stored;
  }
  function g4Save(list) {
    try { Store().set(G4_KEY, list.slice()); } catch (e) { }
  }
  function g4ByNo(no) { return G4_STORY.find(function (e) { return e.no === Number(no); }) || null; }
  function g4IsCleared(no) { return g4Cleared().indexOf(Number(no)) >= 0; }
  function g4EpisodeUnlocked(no) { return Number(no) === 1 || g4IsCleared(Number(no) - 1); }
  function g4Next() {
    for (let i = 0; i < G4_STORY.length; i++) { if (!g4IsCleared(G4_STORY[i].no)) return G4_STORY[i]; }
    return null;
  }
  function g4Label(ep) { return ep.chapter + '-' + ep.ep + ' ' + ep.title; }
  /* G4 해금 — G3 「천년전쟁」 10화 완주 또는 관리자(GM) · 기존 md_g34_cleared 보유자 호환 유지 */
  function g4SeriesUnlocked() {
    try { if (Core() && Core().isOwner && Core().isOwner()) return true; } catch (e) { }
    if (g3Cleared().length >= G3_STORY.length) return true;
    if (g4LegacyCleared().length > 0) return true;
    if (g3LegacyCleared().length >= 3) return true;
    return g4Cleared().length > 0;
  }
  function g4Claimed() {
    try { return !!Store().get(G4_CLAIM_KEY, false); } catch (e) { return false; }
  }
  /* 10화 전 화 완주 보상 — 중복 수령 차단(md_g4_claimed) */
  function g4ClaimCompletion() {
    const C = Core();
    if (!C) return { ok: false, reason: 'no_core' };
    if (g4Cleared().length < G4_STORY.length) return { ok: false, reason: 'not_cleared', cleared: g4Cleared().length };
    if (g4Claimed()) return { ok: false, reason: 'already' };
    const rw = G4_FINAL_REWARD; const rewards = [];
    try { Store().set(G4_CLAIM_KEY, true); } catch (e) { }
    if (rw.gold) { C.addGold(rw.gold); rewards.push({ txt: '💰 +' + fmt(rw.gold) + ' G' }); }
    if (rw.gems) { C.addGems(rw.gems); rewards.push({ txt: '💎 +' + rw.gems }); }
    (rw.packs || []).forEach(function (p) {
      if (C.addOwnedPack && C.addOwnedPack(p.id, p.n)) {
        const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {};
        rewards.push({ txt: '🎒 ' + (pk.short || pk.name || p.id) + ' ×' + p.n });
      }
    });
    try { C.addExp(rw.exp || 100); rewards.push({ txt: '⭐ EXP +' + (rw.exp || 100) }); } catch (e) { }
    return { ok: true, rewards: rewards };
  }
  O.G4 = {
    KEY: G4_KEY, CLAIM_KEY: G4_CLAIM_KEY, FINAL_REWARD: G4_FINAL_REWARD, TOTAL: G4_STORY.length,
    cleared: g4Cleared, save: g4Save, byNo: g4ByNo, isCleared: g4IsCleared, unlocked: g4EpisodeUnlocked,
    next: g4Next, label: g4Label, CHAPTERS: G4_CHAPTERS, seriesUnlocked: g4SeriesUnlocked,
    claimed: g4Claimed, claimCompletion: g4ClaimCompletion
  };

  /* ---------- G4 대화 연출 · 전투 · 보상 (v109) ---------- */
  let dlg4 = null;   /* { no, step } */
  function openG4Episode(no) {
    const ep = g4ByNo(no); if (!ep) return false;
    if (!g4SeriesUnlocked()) { toast('G3 「천년전쟁」 10화를 완주하면 G4가 해금됩니다'); return false; }
    if (!g4EpisodeUnlocked(no) && !mapGM()) { toast('이전 화를 먼저 클리어해야 해금됩니다'); return false; }
    dlg4 = { no: ep.no, step: 0 };
    const lines = (ep.script && ep.script.intro) ? ep.script.intro : [];
    if (!lines.length) { dlg4 = null; return Quest.startG4Battle(no); }
    UI().modal('<div class="orig-g1-dlg" id="orig-g4-dialog" data-series="g4"></div>', {
      cls: 'orig-g1-dialog-modal', backdropClose: false,
      onMount: function (m) {
        const root = m.querySelector('#orig-g4-dialog'); if (!root) return;
        root.onclick = function (e) {
          const b = e.target.closest ? e.target.closest('button') : null;
          if (!b) return;
          if (b.id === 'orig-g4-dlg-skip') { clickSfx(); const n = dlg4 ? dlg4.no : ep.no; dlg4 = null; UI().closeModal(); Quest.startG4Battle(n); return; }
          if (b.id === 'orig-g4-dlg-next') {
            clickSfx();
            const n = dlg4 ? dlg4.no : ep.no; const e2 = g4ByNo(n); const total = (e2.script && e2.script.intro) ? e2.script.intro.length : 0;
            if (dlg4 && dlg4.step + 1 < total) { dlg4.step += 1; renderG4Dialog(); }
            else { dlg4 = null; UI().closeModal(); Quest.startG4Battle(n); }
          }
        };
        renderG4Dialog();
      }
    });
    return true;
  }
  function renderG4Dialog() {
    const root = document.getElementById('orig-g4-dialog'); if (!root || !dlg4) return;
    const ep = g4ByNo(dlg4.no); if (!ep) return;
    const lines = (ep.script && ep.script.intro) ? ep.script.intro : [];
    const step = Math.max(0, Math.min(lines.length - 1, dlg4.step));
    const ln = lines[step] || { who: 'narrator', text: '' };
    const ch = G4_CHARS[ln.who] || G4_CHARS.narrator;
    const last = step >= lines.length - 1;
    const deck = (ep.loanDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    const deckHTML = deck.map(function (id) {
      const c = MD.CARD[id]; if (!c) return '';
      const path = c.art || ('assets/cards/' + id + '.webp');
      return '<div class="orig-g1-dlg-deck-card orig-g4-dlg-deck-card" data-card-id="' + esc(id) + '" data-attr="' + esc(c.attr) + '"><img src="' + MD.Art.cardUrl(id) + '" data-art-path="' + esc(path) + '" alt="' + esc(c.name) + '"><span>' + esc(c.name) + '</span></div>';
    }).join('');
    root.dataset.ep = String(ep.no); root.dataset.step = String(step); root.dataset.total = String(lines.length); root.dataset.who = ln.who || ''; root.dataset.series = 'g4';
    root.innerHTML =
      '<div class="orig-g1-dlg-top">' +
        '<span class="orig-g1-dlg-ch">✨ G4 · ' + esc(G4_CHAPTERS[ep.chapter] || '') + ' · ' + ep.chapter + '-' + ep.ep + '</span>' +
        '<span class="orig-g1-dlg-step" id="orig-g4-dlg-step">' + (step + 1) + ' / ' + lines.length + '</span>' +
      '</div>' +
      '<div class="orig-g1-dlg-scene">' +
        '<div class="orig-g1-dlg-portrait' + (ln.who === 'narrator' ? ' narr' : '') + '" id="orig-g4-dlg-portrait">' + charImgHTML(ln.who, G4_CHARS) + '</div>' +
        '<div class="orig-g1-dlg-say">' +
          '<span class="orig-g1-dlg-name" id="orig-g4-dlg-name">' + esc(ch.name) + '</span>' +
          '<div class="orig-g1-dlg-bubble" id="orig-g4-dlg-text">' + esc(ln.text || '') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="orig-g1-dlg-deck" id="orig-g4-dlg-deck">' +
        '<div class="orig-g1-dlg-deck-head"><b>🎴 조력자 대여 덱</b><span class="orig-g1-dlg-deck-name" id="orig-g4-dlg-deck-name">' + esc(ep.loanName || '대여 덱') + ' · ' + deck.length + '장</span><span class="orig-g1-dlg-objwrap" id="orig-g4-dlg-objective">' + objectiveChip(ep.objective) + '</span></div>' +
        '<div class="orig-g1-dlg-deck-grid">' + deckHTML + '</div>' +
        '<div class="orig-g1-dlg-deck-note">💡 내 덱 선택 없이 이 대여 덱으로 바로 도전합니다. ' + esc(ep.title) + ' — ' + esc(ep.bossName) + '</div>' +
      '</div>' +
      '<div class="orig-g1-dlg-actions">' +
        '<button type="button" class="btn ghost" id="orig-g4-dlg-skip">건너뛰기</button>' +
        '<button type="button" class="btn" id="orig-g4-dlg-next">' + (last ? '⚔ 전투 시작' : '다음 ▶') + '</button>' +
      '</div>';
  }

  function startG4Battle(no) {
    const ep = g4ByNo(no); if (!ep) return false;
    const C = Core(), E2 = E();
    if (!C || !E2) return false;
    if (!g4SeriesUnlocked()) { toast('G3 「천년전쟁」 10화를 완주하면 G4가 해금됩니다'); return false; }
    const cost = ep.stamina || 5;
    const st = Stamina.spend(cost);
    if (!st.ok) { toast('스태미나가 부족합니다 (필요 ⚡' + cost + ' — 현재 ' + st.cur + ')'); openStaminaModal(); return false; }
    const loan = (ep.loanDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    const boss = (ep.bossDeck || []).filter(function (id) { return !!MD.CARD[id]; });
    if (loan.length !== 12 || boss.length !== 12) { toast('스테이지 덱 데이터 오류'); return false; }
    const stage = { no: ep.no, title: ep.title, bossName: ep.bossName, bossImg: ep.bossImg, quote: ep.quote, taunt: ep.taunt, passiveText: '' };
    const meta = { g4: true, g1: false, g2: false, g34: false, epNo: ep.no, chapter: ep.chapter, stage: stage, aiLevel: ep.ai, objective: ep.objective || null, setup: ep.setup || null, scriptedAi: ep.scriptedAi || null, dayEffect: null, loan: true, deckRef: 'loan', deckCards: loan.slice() };
    let state;
    try {
      state = E2.newGame({
        seed: rnd(1e9) + 1, mode: 'story', meta: meta,
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: '레미엘', deck: loan.slice(), deckName: ep.loanName, heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
        p1: { uid: 'g4boss' + ep.no, name: ep.bossName, heroImg: ep.bossImg, heroName: G4_CHAPTERS[ep.chapter] || ep.title, deck: boss.slice(), deckName: '보스 덱', isAI: true, ai: ep.ai, bossHp: ep.bossHp || 25 }
      });
    } catch (e) { console.error('g4 newGame', e); toast('전투를 시작할 수 없습니다'); return false; }
    MD.Battle.start({
      state: state, myIdx: 0, mode: 'story', meta: meta,
      onFinish: function (win, s) { finishG4Battle(ep.no, win, s); },
      onForfeit: function () { }
    });
    return true;
  }

  function finishG4Battle(no, win, s) {
    try {
      const ep = g4ByNo(no); if (!ep) return;
      const C = Core();
      const rw = ep.reward || { gold: 340, gems: 12 };
      const failLn = (ep.script && ep.script.fail && ep.script.fail[0]) || null;
      const clearLn = (ep.script && ep.script.clear && ep.script.clear[0]) || null;
      if (win) {
        const first = !g4IsCleared(no);
        const rewards = [];
        if (first) {
          const list = g4Cleared(); if (list.indexOf(no) < 0) list.push(no); g4Save(list);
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
        const next = g4ByNo(no + 1);
        const buttons = [];
        if (next) buttons.push({ label: '▶ 다음 화 — ' + g4Label(next), cls: 'lg', onClick: function () { questView = 'g4'; UI().show('story'); setTimeout(function () { Quest.openG4Episode(next.no); }, 140); } });
        if (!next && !g4Claimed() && g4Cleared().length >= G4_STORY.length) {
          buttons.push({ label: '🏆 G4 10화 완주 보상 받기', cls: 'lg', onClick: function () { questView = 'g4'; Quest.claimG4(); } });
        }
        buttons.push({ label: '스토리 목록', cls: (next || !buttons.length) ? '' : 'lg', onClick: function () { questView = 'g4'; UI().show('story'); } });
        buttons.push({ label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; UI().show('story'); } });
        const objTxt = (ep.objective && s && (s.winReason === 'objective' || s.winReason === 'turnLimit' || s.winReason === 'hp')) ? ('🎯 ' + (s.winReason === 'objective' ? (ep.objective.winText || '특수 조건 달성!') : '전투 승리!') + ' · ') : '';
        Packs().showResult({
          win: true, title: 'VICTORY',
          sub: objTxt + '“' + ep.winQuote + '” — ' + ep.bossName + ' 격파!' + (first && next ? ' · 🔓 ' + next.chapter + '-' + next.ep + ' 「' + next.title + '」 해금!' : '') + (first && !next ? ' · 🏆 G4 「빛과 어둠」 10화 완주! 완주 보상을 받으세요!' : ''),
          rewards: rewards, buttons: buttons
        });
        if (clearLn) {
          const ch = G4_CHARS[clearLn.who] || G4_CHARS.narrator;
          setTimeout(function () { toast('💬 ' + ch.name + ': ' + clearLn.text, 3200); }, 650);
        }
        if (first && next) setTimeout(function () { toast('🔓 ' + next.chapter + '-' + next.ep + ' 「' + next.title + '」 해금!', 3000); }, 420);
        /* v109: 🔁 GM 연속 자동 — G4 승리 시 다음 화 자동 진입 (10화 완주 시 정지) */
        if (next) autoContinue({ mode: 'g4', label: 'G4 ' + g4Label(next) + ' 「' + next.title + '」 자동 진입', delay: 1500, run: function () { return startG4Battle(next.no); } });
        else autoStop('🔁 연속 자동 정지 — ✨ G4 빛과 어둠 10화 완주!');
      } else {
        const objFail = ep.objective && s && (s.winReason === 'objectiveFail' || s.winReason === 'turnLimit');
        Packs().showResult({
          win: false, title: 'DEFEAT',
          sub: (objFail ? '🎯 ' + (ep.objective.loseText || '특수 조건 실패…') + ' · ' : '') + '“' + ep.loseQuote + '” — ' + ep.bossName + '에게 패배했습니다',
          rewards: [{ txt: failLn ? ('💬 ' + ((G4_CHARS[failLn.who] || G4_CHARS.narrator).name) + ': ' + failLn.text) : '💬 다시 한 번 도전해 보자.' }],
          buttons: [
            { label: '다시 도전', cls: 'lg', onClick: function () { questView = 'g4'; Quest.startG4Battle(no); } },
            { label: '스토리 목록', cls: 'ghost', onClick: function () { questView = 'g4'; UI().show('story'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; UI().show('story'); } }
          ]
        });
        autoStop('🔁 연속 자동 정지 — ✨ G4 ' + no + '화 패배');
      }
    } catch (e) {
      console.error('finishG4Battle error', e);
      try { Packs().showResult({ win: !!win, title: win ? 'VICTORY' : 'DEFEAT', sub: '결과 처리 중 오류', rewards: [], buttons: [{ label: '스토리 목록', cls: 'lg', onClick: function () { questView = 'g4'; UI().show('story'); } }] }); } catch (e2) { }
    }
  }

  function claimG4AndShow() {
    const r = g4ClaimCompletion();
    if (!r.ok) {
      toast(r.reason === 'already' ? '이미 G4 완주 보상을 받았습니다' : '아직 10화를 모두 클리어하지 않았습니다');
      return r;
    }
    Packs().showResult({
      win: true, title: 'G4 COMPLETE',
      sub: '✨ G4 「빛과 어둠」 10화 완주! 빛과 어둠의 저울이 균형을 되찾았습니다.',
      rewards: r.rewards,
      buttons: [
        { label: 'G4 스토리 목록', cls: 'lg', onClick: function () { questView = 'g4'; if (MD.UI.current === 'story') renderStoryTab(); else MD.UI.show('story'); } },
        { label: '퀘스트 허브', cls: 'ghost', onClick: function () { questView = 'hub'; if (MD.UI.current === 'story') renderStoryTab(); else MD.UI.show('story'); } }
      ]
    });
    return r;
  }

  function g4EpCardHTML(ep, opts) {
    opts = opts || {};
    const cleared = g4IsCleared(ep.no);
    const unlocked = g4EpisodeUnlocked(ep.no);
    const isNext = opts.isNext;
    const cls = 'orig-g4-ep' + (cleared ? ' cleared' : '') + (unlocked ? '' : ' locked') + (isNext ? ' next-target' : '');
    const stTxt = !unlocked ? '🔒' : (cleared ? '✔ 클리어' : (isNext ? '▶ 지금 진행' : '도전'));
    const rw = ep.reward || {};
    return '<div class="' + cls + '" data-g4-no="' + ep.no + '" data-state="' + (!unlocked ? 'locked' : (cleared ? 'cleared' : (isNext ? 'next' : 'open'))) + '" role="button" tabindex="0">' +
      '<div class="orig-g4-ep-thumb"><img src="' + MD.Art.url(ep.bossImg) + '" data-art-path="' + esc(ep.bossImg) + '" alt=""></div>' +
      '<div class="orig-g4-ep-body">' +
        '<div class="orig-g4-ep-no">' + ep.chapter + '-' + ep.ep + (isNext ? ' <span class="orig-g4-badge next">▶ 지금 진행할 화</span>' : '') + (cleared ? ' <span class="orig-g4-badge ok">✔ 클리어</span>' : '') + (!unlocked ? ' <span class="orig-g4-badge no">🔒 이전 화 클리어 필요</span>' : '') + '</div>' +
        '<div class="orig-g4-ep-title">' + esc(ep.title) + '</div>' +
        '<div class="orig-g4-ep-desc">' + esc(ep.bossName) + ' · 🎴 ' + esc(ep.loanName || '대여 덱') + '</div>' +
        '<div class="orig-g4-ep-chips">' + objectiveChip(ep.objective) + '<span class="orig-g4-rw">💰 ' + fmt(rw.gold || 0) + ' · 💎 ' + (rw.gems || 0) + (rw.card && MD.CARD[rw.card] ? (' · 🃏 ' + esc(MD.CARD[rw.card].name)) : '') + '</span></div>' +
      '</div>' +
      '<span class="orig-g4-ep-go">' + stTxt + '</span>' +
    '</div>';
  }

  function renderG4List(el) {
    const unlockedSeries = g4SeriesUnlocked();
    const cleared = g4Cleared().length;
    const nextEp = g4Next();
    const claimed = g4Claimed();
    const fr = G4_FINAL_REWARD;
    const frTxt = '💰 ' + fmt(fr.gold) + ' G · 💎 ' + fr.gems + ' · ' + fr.packs.map(function (p) { const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {}; return (pk.short || p.id) + ' ×' + p.n; }).join(' · ');
    const chapters = [1, 2, 3, 4, 5];
    const mapView = unlockedSeries && mapMode('g4') === 'map';   /* v109: 기본값 🗺️ 지도 */
    let html = '<div class="orig-quest' + (mapView ? ' orig-mapview' : '') + '" id="orig-g4-list" data-view="g4" data-mode="' + (!unlockedSeries ? 'locked' : (mapView ? 'map' : 'list')) + '" data-cleared="' + cleared + '" data-unlocked="' + (unlockedSeries ? '1' : '0') + '" data-claimed="' + (claimed ? '1' : '0') + '">' +
      '<header class="orig-q-head orig-q-subhead">' +
        '<button type="button" class="orig-q-back" data-qback="hub" aria-label="퀘스트 허브로">◀</button>' +
        '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">STORY MODE · 원작 스토리 G4</div><h1 class="orig-q-title">✨ G4 빛과 어둠</h1></div>' +
        hubStaminaHTML() +
      '</header>';
    if (!unlockedSeries) {
      html += '<div class="orig-g4-lockbox" id="orig-g4-locked"><b>🔒 G3 「천년전쟁」 10화 완주 시 해금</b><span>현재 G3 ' + g3Cleared().length + '/10 클리어 — G4는 전쟁이 끝난 자리, 빛과 어둠의 저울로 이어지는 이야기입니다.</span></div>';
    } else {
      html += mapToggleHTML('g4');
      html += '<div class="orig-q-prog"><span>진행도 <b>' + cleared + '/10</b> 화</span><span class="orig-q-prog-bar"><i style="width:' + Math.round(cleared / 10 * 100) + '%"></i></span></div>';
      if (nextEp) {
        html += '<div class="orig-g4-next" id="orig-g4-next" data-g4-next="' + nextEp.no + '" role="button" tabindex="0">' +
          '<div class="orig-g4-next-txt"><span class="orig-g4-next-lb">▶ 다음 진행 화 · ' + nextEp.chapter + '-' + nextEp.ep + '</span><b>' + esc(nextEp.title) + '</b><span>' + esc(nextEp.bossName) + ' · 🎴 ' + esc(nextEp.loanName) + ' · ⚡' + (nextEp.stamina || 5) + '</span></div>' +
          '<span class="orig-g4-next-go">대화 시작 ▶</span>' +
        '</div>';
      } else {
        html += '<div class="orig-g4-next done" id="orig-g4-next"><div class="orig-g4-next-txt"><span class="orig-g4-next-lb">🏆 G4 완주</span><b>빛과 어둠 — 10화 클리어!</b><span>빛과 어둠의 저울이 균형을 되찾았습니다. 완주 보상을 챙기세요.</span></div></div>';
      }
      if (cleared >= 10 && !claimed) {
        html += '<div class="orig-g4-final ready" id="orig-g4-final" data-claimed="0"><div class="orig-g4-final-txt"><span class="orig-g4-final-lb">🏆 G4 10화 완주 보상</span><b>' + esc(frTxt) + '</b></div><button type="button" class="orig-g4-claimbtn" id="orig-g4-claim">🏆 받기 ▶</button></div>';
      } else if (cleared >= 10 && claimed) {
        html += '<div class="orig-g4-final done" id="orig-g4-final" data-claimed="1"><div class="orig-g4-final-txt"><span class="orig-g4-final-lb">🏆 G4 10화 완주 보상</span><b>✔ 완주 보상 수령 완료</b></div></div>';
      } else if (!mapView) {
        html += '<div class="orig-g4-final pending" id="orig-g4-final" data-claimed="0"><div class="orig-g4-final-txt"><span class="orig-g4-final-lb">🏆 G4 10화 완주 보상</span><b>' + esc(frTxt) + '</b><span>남은 화 ' + (10 - cleared) + ' — 10화 전 화 클리어 시 수령</span></div></div>';
      }
      if (mapView) {
        html += mapBoxHTML('g4');
      } else {
        chapters.forEach(function (ch) {
          const eps = G4_STORY.filter(function (e) { return e.chapter === ch; });
          const cc = eps.filter(function (e) { return g4IsCleared(e.no); }).length;
          html += '<section class="orig-g4-chapter" data-chapter="' + ch + '">' +
            '<div class="orig-g4-ch-head"><b>' + esc(G4_CHAPTERS[ch]) + '</b><span>' + cc + '/' + eps.length + '</span></div>' +
            '<div class="orig-g4-ep-list">' + eps.map(function (e) { return g4EpCardHTML(e, { isNext: nextEp && nextEp.no === e.no }); }).join('') + '</div>' +
          '</section>';
        });
      }
    }
    html += '</div>';
    el.innerHTML = html;
    if (mapView) mapMount(el, 'g4');
    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-qback],[data-qstamina],[data-map-mode],[data-g4-no],#orig-g4-next,#orig-g4-claim') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.qstamina) { openStaminaModal(); return; }
      if (t.dataset.qback === 'hub') { questView = 'hub'; renderStoryTab(); return; }
      if (t.dataset.mapMode) { setMapMode('g4', t.dataset.mapMode); renderStoryTab(); return; }
      if (t.id === 'orig-g4-claim') { claimG4AndShow(); return; }
      const isNode = !!(t.classList && t.classList.contains('map-node'));
      let no = null;
      if (t.getAttribute('data-g4-no')) no = Number(t.getAttribute('data-g4-no'));
      else if (t.id === 'orig-g4-next' && t.dataset.g4Next) no = Number(t.dataset.g4Next);
      if (!no) return;
      if (isNode || (unlockedSeries && mapMode('g4') === 'map' && t.id === 'orig-g4-next')) { mapWalkThen(el, 'g4', no, function () { openG4Episode(no); }); return; }
      openG4Episode(no);
    };
  }


  /* ============================================================
     v106: 🗺️ 에린 월드맵 + 캐릭터 이동 (G1 · G2 · G3·G4 확장팩)
     ------------------------------------------------------------
     · MAP_DEFS — 시리즈별 거점(노드)·지역 테이블(좌표는 지도 박스 기준 %).
       v107: MAP_DEFS.g5 · MAP_DEFS.g6 (10화 · 5챕터 × 2화) 추가 — 같은 형식으로 지도·경로·이동 연출 연동.
       v109: MAP_DEFS.g3(⚔️ 천년전쟁 · 시안 전장 테마) · MAP_DEFS.g4(✨ 빛과 어둠 · 금빛↔보라 결계 테마) 10거점 추가 ·
             기존 MAP_DEFS.g34 는 하위 호환용으로 보존.
     · 지도 ↔ 목록 1탭 토글(기본값 🗺️ 지도) — 저장: md_story_map_mode
     · 노드 상태: cleared(✓ 금빛 + 완료된 길 황금 실선) · next(맥동 금빛 테두리 + 「현재」) · locked(🔒 흐림)
       · GM(Core.isOwner) 은 전체 해금 표시
     · 캐릭터 마커(hero-map-pin)가 SVG 경로를 따라 통통 뛰며 이동(약 450~700ms) + 발자국/먼지 반짝임
     · 마지막 위치 저장: md_story_map_last_ep — 전투 승리 후 지도로 복귀하면 직전 클리어 노드 → 다음 화 노드로 자동으로 걸어간다
     · prefers-reduced-motion: reduce → 애니메이션 없이 즉시 이동
     ============================================================ */
  const MAP_BG = 'assets/bg/erinn_world_map.webp';
  const MAP_VERSION = 'erinn_world_map_v106';
  const MAP_MODE_KEY = 'md_story_map_mode';
  const MAP_LAST_KEY = 'md_story_map_last_ep';
  const MAP_ASPECT = 1365 / 1024;   /* 세로형 월드맵 1024×1365 */
  const MAP_BASE_Y = [12.5, 31.2, 49.9, 68.6, 87.3];   /* 5챕터 밴드(y%) — 간격 18.7% */
  const MAP_WAVE = [0, -0.4, 1.3, 0.6];                /* 밴드 안 구불거림(dy% · 핀·라벨 겹침 방지 하한 -0.4 / 상한 1.3) */
  const MAP_X_LR = [12, 37.5, 63, 88];                /* 왼→오 */
  const MAP_X_RL = [88, 63, 37.5, 12];                /* 오→왼 (지그재그) */
  const MAP_X_2_LR = [26, 70];                        /* v107: 10화(챕터당 2노드) 왼→오 */
  const MAP_X_2_RL = [70, 26];                        /* v107: 오→왼 (지그재그) */
  const MAP_WAVE2 = [0, 1.3];                          /* v107: 2노드 밴드 안 구불거림(dy%) */
  const MAP_PIN_LIFT = 0;                             /* 핀 끝(아래 꼭짓점)이 노드 중심에 닿게 선다 */
  const MAP_MOVE_MS = 560;                            /* 기본 보행 연출(450~700ms 범위) */
  const MAP_DONE_LEN = {};
  let mapWalking = false;
  let mapRenderSeq = 0;

  function buildEpMapNodes(startRight) {
    const out = [];
    for (let ch = 1; ch <= 5; ch++) {
      const base = MAP_BASE_Y[ch - 1];
      const rev = startRight ? (ch % 2 === 1) : (ch % 2 === 0);
      const xs = rev ? MAP_X_RL : MAP_X_LR;
      for (let ep = 1; ep <= 4; ep++) {
        out.push({ no: (ch - 1) * 4 + ep, ch: ch, ep: ep, x: xs[ep - 1], y: base + MAP_WAVE[ep - 1] });
      }
    }
    return out;
  }
  function buildEp2MapNodes(startRight) {
    const out = [];
    for (let ch = 1; ch <= 5; ch++) {
      const base = MAP_BASE_Y[ch - 1];
      const rev = startRight ? (ch % 2 === 1) : (ch % 2 === 0);
      const xs = rev ? MAP_X_2_RL : MAP_X_2_LR;
      for (let ep = 1; ep <= 2; ep++) {
        out.push({ no: (ch - 1) * 2 + ep, ch: ch, ep: ep, x: xs[ep - 1], y: base + MAP_WAVE2[ep - 1] });
      }
    }
    return out;
  }
  function epMapRegions(names, startRight) {
    return names.map(function (r, i) {
      const ch = i + 1;
      const rev = startRight ? (ch % 2 === 1) : (ch % 2 === 0);
      return { key: String(ch), ch: ch, icon: r[0], name: r[1], side: rev ? 'right' : 'left', y: Math.round((MAP_BASE_Y[i] - 11.2) * 10) / 10 };
    });
  }

  const MAP_DEFS = {
    g1: {
      id: 'g1', series: 'ep', theme: 'g1', title: 'G1 파르카의 제왕', sub: '20화 · 5챕터',
      regions: epMapRegions([
        ['🌾', '티르코네일 초원'], ['🌲', '두갈드 숲 · 마녀의 오두막'], ['🐉', '용의 무덤 협곡'],
        ['🏰', '머드 습지 · 고블린 요새'], ['✨', '파르카의 성지']
      ], false),
      nodes: buildEpMapNodes(false),
      code: function (n) { return n.ch + '-' + n.ep; }
    },
    g2: {
      id: 'g2', series: 'ep', theme: 'g2', title: 'G2 망각의 해안', sub: '20화 · 5챕터',
      regions: epMapRegions([
        ['🌫️', '안개 낀 해안선'], ['🗼', '잃어버린 등대'], ['🏛️', '침몰한 유적'],
        ['🌊', '기억의 파도 해협'], ['👑', '망각의 왕좌']
      ], true),
      nodes: buildEpMapNodes(true),
      code: function (n) { return n.ch + '-' + n.ep; }
    },
    g3: {
      id: 'g3', series: 'ep', theme: 'g3', title: 'G3 천년전쟁', sub: '10화 · 5챕터',
      regions: epMapRegions([
        ['⚔️', '천년의 전운'], ['🩸', '피의 전장'], ['🔮', '마도의 포성'],
        ['🏯', '부서진 성채'], ['👑', '전쟁의 끝']
      ], false),
      nodes: buildEp2MapNodes(false),
      code: function (n) { return n.ch + '-' + n.ep; }
    },
    g4: {
      id: 'g4', series: 'ep', theme: 'g4', title: 'G4 빛과 어둠', sub: '10화 · 5챕터',
      regions: epMapRegions([
        ['✨', '성광의 결계'], ['🌊', '폭풍의 해역'], ['🌑', '심연의 안개'],
        ['🌀', '균열의 문'], ['⚖️', '빛과 어둠의 저울']
      ], true),
      nodes: buildEp2MapNodes(true),
      code: function (n) { return n.ch + '-' + n.ep; }
    },
    g34: {
      id: 'g34', series: 'stage', theme: 'g34', title: 'G3·G4 확장팩 챌린지', sub: '6전',
      regions: [
        { key: 'G3', ch: 'G3', icon: '⚡', name: '천년전쟁 — 매복 거점', side: 'left', y: 22.5 },
        { key: 'G4', ch: 'G4', icon: '✨', name: '빛과 어둠의 경계 — 결계 거점', side: 'right', y: 58.5 }
      ],
      nodes: [
        { no: 1, ch: 'G3', ep: 1, x: 20, y: 39 },
        { no: 2, ch: 'G3', ep: 2, x: 50, y: 34 },
        { no: 3, ch: 'G3', ep: 3, x: 80, y: 39 },
        { no: 4, ch: 'G4', ep: 1, x: 80, y: 75 },
        { no: 5, ch: 'G4', ep: 2, x: 50, y: 79 },
        { no: 6, ch: 'G4', ep: 3, x: 20, y: 75 }
      ],
      code: function (n) { return String(n.no); }
    },
    g5: {
      id: 'g5', series: 'ep', theme: 'g5', title: 'G5 마법의 사막', sub: '10화 · 5챕터',
      regions: epMapRegions([
        ['🏜️', '붉은 모래 언덕'], ['🏝️', '신기루 오아시스'], ['🌌', '별이 잠든 고대 유적'],
        ['🔥', '화염 마법사의 탑'], ['👑', '황금 스핑크스의 왕좌']
      ], false),
      nodes: buildEp2MapNodes(false),
      code: function (n) { return n.ch + '-' + n.ep; }
    },
    g6: {
      id: 'g6', series: 'ep', theme: 'g6', title: 'G6 칠흑의 제국', sub: '10화 · 5챕터',
      regions: epMapRegions([
        ['🚪', '검은 철문'], ['🏙️', '잿빛 수도'], ['⛪', '심연의 대성당'],
        ['🐉', '용기사의 회랑'], ['🖤', '칠흑의 황좌']
      ], true),
      nodes: buildEp2MapNodes(true),
      code: function (n) { return n.ch + '-' + n.ep; }
    }
  };

  function mapAllModes() { const v = Store().get(MAP_MODE_KEY, null); return (v && typeof v === 'object') ? v : {}; }
  function mapMode(id) { return mapAllModes()[id] === 'list' ? 'list' : 'map'; }
  function setMapMode(id, mode) { const o = mapAllModes(); o[id] = (mode === 'list') ? 'list' : 'map'; Store().set(MAP_MODE_KEY, o); }
  function mapAllLast() { const v = Store().get(MAP_LAST_KEY, null); return (v && typeof v === 'object') ? v : {}; }
  function mapLastGet(id) { const n = Number(mapAllLast()[id]); return n > 0 ? n : 0; }
  function mapLastSet(id, no) { const o = mapAllLast(); o[id] = Number(no) || 0; Store().set(MAP_LAST_KEY, o); }
  function mapGM() { try { return !!(Core() && Core().isOwner && Core().isOwner()); } catch (e) { return false; } }

  function mapState(id) {
    const gm = mapGM();
    if (id === 'g2') {
      return { gm: gm, cleared: g2Cleared(), isCleared: g2IsCleared, isUnlocked: function (no) { return gm || g2EpisodeUnlocked(no); }, next: g2Next(), open: g2SeriesUnlocked(), byNo: g2ByNo };
    }
    if (id === 'g3') {
      return { gm: gm, cleared: g3Cleared(), isCleared: g3IsCleared, isUnlocked: function (no) { return gm || g3EpisodeUnlocked(no); }, next: g3Next(), open: g3SeriesUnlocked(), byNo: g3ByNo };
    }
    if (id === 'g4') {
      return { gm: gm, cleared: g4Cleared(), isCleared: g4IsCleared, isUnlocked: function (no) { return gm || g4EpisodeUnlocked(no); }, next: g4Next(), open: g4SeriesUnlocked(), byNo: g4ByNo };
    }
    if (id === 'g34') {
      return { gm: gm, cleared: g34Cleared(), isCleared: g34IsCleared, isUnlocked: function (no) { return gm || g34Unlocked(no); }, next: g34Next(), open: true, byNo: g34ByNo };
    }
    if (id === 'g5') {
      return { gm: gm, cleared: g5Cleared(), isCleared: g5IsCleared, isUnlocked: function (no) { return gm || g5EpisodeUnlocked(no); }, next: g5Next(), open: g5SeriesUnlocked(), byNo: g5ByNo };
    }
    if (id === 'g6') {
      return { gm: gm, cleared: g6Cleared(), isCleared: g6IsCleared, isUnlocked: function (no) { return gm || g6EpisodeUnlocked(no); }, next: g6Next(), open: g6SeriesUnlocked(), byNo: g6ByNo };
    }
    return { gm: gm, cleared: g1Cleared(), isCleared: g1IsCleared, isUnlocked: function (no) { return gm || g1Unlocked(no); }, next: g1Next(), open: true, byNo: g1ByNo };
  }

  function mapR(v) { return Math.round(v * 10) / 10; }
  /* 부드러운 Catmull-Rom → 3차 베지어 SVG 경로 */
  function mapPathD(pts) {
    if (!pts || !pts.length) return '';
    let d = 'M' + mapR(pts[0].x) + ' ' + mapR(pts[0].y);
    if (pts.length === 1) return d;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += ' C' + mapR(p1.x + (p2.x - p0.x) / 6) + ' ' + mapR(p1.y + (p2.y - p0.y) / 6)
        + ' ' + mapR(p2.x - (p3.x - p1.x) / 6) + ' ' + mapR(p2.y - (p3.y - p1.y) / 6)
        + ' ' + mapR(p2.x) + ' ' + mapR(p2.y);
    }
    return d;
  }
  function mapReducedMotion() { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  function mapPinSet(pin, x, y) { if (!pin) return; pin.style.left = mapR(x) + 'px'; pin.style.top = mapR(y) + 'px'; }
  function mapNodeState(id, no) {
    const st = mapState(id);
    if (st.isCleared(no)) return 'cleared';
    if (st.next && Number(st.next.no) === Number(no)) return 'next';
    return st.isUnlocked(no) ? 'open' : 'locked';
  }

  /* 지도 ↔ 목록 1탭 토글 칩 (기본값 🗺️ 지도) */
  function mapToggleHTML(id) {
    const mode = mapMode(id);
    return '<div class="orig-map-toggle" id="orig-' + id + '-toggle" data-map-toggle="' + id + '" role="group" aria-label="지도와 목록 전환">' +
      '<button type="button" class="orig-map-tab' + (mode === 'map' ? ' active' : '') + '" data-map-mode="map" data-map-for="' + id + '" aria-pressed="' + (mode === 'map' ? 'true' : 'false') + '">🗺️ 지도</button>' +
      '<button type="button" class="orig-map-tab' + (mode === 'list' ? ' active' : '') + '" data-map-mode="list" data-map-for="' + id + '" aria-pressed="' + (mode === 'list' ? 'true' : 'false') + '">📋 목록</button>' +
    '</div>';
  }

  function mapBoxHTML(id) {
    const def = MAP_DEFS[id]; if (!def) return '';
    const st = mapState(id);
    const nextNo = st.next ? Number(st.next.no) : 0;
    const cleared = {}; st.cleared.forEach(function (n) { cleared[Number(n)] = true; });
    const has = function (n) { return def.nodes.some(function (x) { return x.no === n; }); };
    let target = (nextNo && has(nextNo)) ? nextNo : 0;
    if (!target) { for (let i = def.nodes.length - 1; i >= 0; i--) { if (cleared[def.nodes[i].no]) { target = def.nodes[i].no; break; } } }
    if (!target) target = def.nodes[0].no;
    let last = mapLastGet(id);
    if (!has(last) || !(cleared[last] || st.isUnlocked(last))) last = target;
    let doneIdx = -1;
    for (let i = 0; i < def.nodes.length; i++) { if (cleared[def.nodes[i].no]) doneIdx = i; }
    let pinSrc = '';
    try { pinSrc = Core().avatarUrl(); } catch (e) { pinSrc = MD.Art.url('assets/bg/portraits/hero_player.webp'); }
    const regions = def.regions.map(function (r) {
      const side = r.side === 'right' ? 'right:3%;' : 'left:3%;';
      return '<div class="map-region" data-region="' + esc(r.key) + '" style="' + side + ' top:' + r.y + '%;">' +
        '<span class="map-region-ico">' + esc(r.icon) + '</span>' +
        (def.series === 'ep' ? ('<b>제' + r.ch + '장</b> ') : ('<b>' + esc(r.ch) + '</b> ')) + esc(r.name) + '</div>';
    }).join('');
    const nodes = def.nodes.map(function (n) {
      const isCleared = !!cleared[n.no];
      const unlocked = st.isUnlocked(n.no);
      const isNext = !isCleared && nextNo === n.no;
      const state = isCleared ? 'cleared' : (isNext ? 'next' : (unlocked ? 'open' : 'locked'));
      const rec = st.byNo ? st.byNo(n.no) : null;
      const nm = rec && rec.title ? rec.title : '';
      const code = def.code(n);
      const glyph = isCleared ? '✓' : (isNext ? '▶' : (unlocked ? '•' : '🔒'));
      const label = isNext ? ('<b>' + esc(code) + '</b><em class="map-node-now">현재</em>') : ('<b>' + esc(code) + '</b>');
      const attr = id === 'g1' ? (' data-g1-no="' + n.no + '"') : (id === 'g2' ? (' data-g2-no="' + n.no + '"') : (id === 'g3' ? (' data-g3-no="' + n.no + '"') : (id === 'g4' ? (' data-g4-no="' + n.no + '"') : (id === 'g34' ? (' data-g34-no="' + n.no + '"') : (id === 'g5' ? (' data-g5-no="' + n.no + '"') : (' data-g6-no="' + n.no + '"'))))));
      const aria = code + ' ' + nm + ' — ' + (isCleared ? '클리어' : (isNext ? '현재 진행' : (unlocked ? '도전 가능' : '잠김')));
      return '<button type="button" class="map-node ' + state + '" data-map-no="' + n.no + '" data-state="' + state + '"' + attr +
        ' style="left:' + n.x + '%; top:' + n.y + '%;" title="' + esc(aria) + '" aria-label="' + esc(aria) + '">' +
        '<span class="map-node-disc">' + glyph + '</span>' +
        '<span class="map-node-lb">' + label + '</span></button>';
    }).join('');
    return '<section class="orig-map-box" id="orig-' + id + '-map" data-map="' + id + '" data-theme="' + esc(def.theme) + '" data-gm="' + (st.gm ? '1' : '0') +
        '" data-cleared="' + st.cleared.length + '" data-next="' + nextNo + '" data-target="' + target + '" data-pin-at="' + last + '" data-done-idx="' + doneIdx + '" data-move-ms="' + MAP_MOVE_MS + '">' +
      '<div class="orig-map-stage">' +
        '<img class="orig-map-bg" src="' + MD.Art.url(MAP_BG) + '" data-art-path="' + esc(MAP_BG) + '" alt="에린 월드맵" draggable="false">' +
        '<div class="orig-map-veil"></div>' +
        regions +
        '<svg class="orig-map-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg>' +
        nodes +
        '<div class="hero-map-pin" id="orig-' + id + '-map-pin" data-at="' + last + '"><span class="hero-map-pin-bob"><img src="' + pinSrc + '" alt=""></span><i class="hero-map-pin-pt"></i></div>' +
      '</div>' +
      '<div class="orig-map-legend"><span class="ml ok">✓ 클리어</span><span class="ml now">▶ 현재</span><span class="ml lk">🔒 잠김</span>' +
        '<span class="ml tip">' + (st.gm ? '👑 GM — 전체 해금' : '거점을 탭하면 캐릭터가 걸어갑니다') + '</span></div>' +
    '</section>';
  }

  /* 실제 픽셀 좌표로 경로·노드·핀 배치 (지도 박스가 DOM 에 붙은 직후 호출) */
  function mapHydrate(mapEl) {
    if (!mapEl) return null;
    const id = mapEl.getAttribute('data-map');
    const def = MAP_DEFS[id]; if (!def) return null;
    const stage = mapEl.querySelector('.orig-map-stage');
    const svg = mapEl.querySelector('.orig-map-svg');
    if (!stage || !svg) return null;
    const w = Math.max(240, Math.round(stage.clientWidth || mapEl.clientWidth || 366));
    const h = Math.round(w * MAP_ASPECT);
    stage.style.height = h + 'px';
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    const px = function (n) { return { x: w * n.x / 100, y: h * n.y / 100 }; };
    const pts = def.nodes.map(px);
    const fullD = mapPathD(pts);
    const doneIdx = Number(mapEl.getAttribute('data-done-idx'));
    const doneD = doneIdx >= 1 ? mapPathD(pts.slice(0, doneIdx + 1)) : '';
    svg.innerHTML =
      '<path class="map-path-outline" d="' + fullD + '"></path>' +
      '<path class="map-path-base" d="' + fullD + '"></path>' +
      (doneD ? ('<path class="map-path-done-glow" d="' + doneD + '"></path><path class="map-path-done" d="' + doneD + '"></path>') : '') +
      '<path class="map-walk-path" d="" fill="none" stroke="none"></path>';
    def.nodes.forEach(function (n, i) {
      const b = mapEl.querySelector('.map-node[data-map-no="' + n.no + '"]');
      if (b) { b.style.left = mapR(pts[i].x) + 'px'; b.style.top = mapR(pts[i].y) + 'px'; }
    });
    const pin = mapEl.querySelector('.hero-map-pin');
    const pinAt = Number(mapEl.getAttribute('data-pin-at')) || def.nodes[0].no;
    const si = def.nodes.findIndex(function (n) { return n.no === pinAt; });
    const sp = px(def.nodes[si >= 0 ? si : 0]);
    mapPinSet(pin, sp.x, sp.y - MAP_PIN_LIFT);
    /* 완료된 길(황금 실선) 성장 애니메이션 — 새로 클리어한 구간만 이어서 그린다 */
    const doneEl = svg.querySelector('.map-path-done');
    if (doneEl && doneEl.getTotalLength) {
      try {
        const len = doneEl.getTotalLength() || 0;
        const prev = MAP_DONE_LEN[id] || 0;
        if (len > prev + 1 && !mapReducedMotion()) {
          doneEl.style.transition = 'none';
          doneEl.style.strokeDasharray = len + 'px';
          doneEl.style.strokeDashoffset = (len - prev) + 'px';
          void doneEl.getBBox();
          requestAnimationFrame(function () {
            doneEl.style.transition = 'stroke-dashoffset .62s ease-out';
            doneEl.style.strokeDashoffset = '0px';
          });
          setTimeout(function () { try { doneEl.style.strokeDasharray = ''; doneEl.style.transition = ''; doneEl.style.strokeDashoffset = ''; } catch (e) { } }, 780);
        }
        MAP_DONE_LEN[id] = len;
      } catch (e) { }
    }
    mapEl.setAttribute('data-stage-w', String(w));
    mapEl.setAttribute('data-stage-h', String(h));
    return { w: w, h: h };
  }

  function mapDust(mapEl, x, y, star) {
    const stage = mapEl.querySelector('.orig-map-stage'); if (!stage) return;
    const el = document.createElement('i');
    el.className = 'map-dust' + (star ? ' star' : '');
    el.style.left = mapR(x + (Math.random() * 8 - 4)) + 'px';
    el.style.top = mapR(y + 6 + (Math.random() * 4 - 2)) + 'px';
    stage.appendChild(el);
    setTimeout(function () { try { if (el.parentNode) el.parentNode.removeChild(el); } catch (e) { } }, 640);
  }

  /* 캐릭터 마커를 SVG 경로를 따라 걷게 한다 — 통통 뛰는 보행 + 발자국/먼지 반짝임 */
  function walkPin(mapEl, fromNo, toNo, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      const id = mapEl.getAttribute('data-map');
      const def = MAP_DEFS[id];
      const pin = mapEl.querySelector('.hero-map-pin');
      const svg = mapEl.querySelector('.orig-map-svg');
      if (!def || !pin || !svg) { resolve(false); return; }
      const w = Number(mapEl.getAttribute('data-stage-w')) || Math.round(mapEl.clientWidth || 366);
      const h = Number(mapEl.getAttribute('data-stage-h')) || Math.round(w * MAP_ASPECT);
      const iFrom = def.nodes.findIndex(function (n) { return n.no === Number(fromNo); });
      const iTo = def.nodes.findIndex(function (n) { return n.no === Number(toNo); });
      if (iFrom < 0 || iTo < 0) { resolve(false); return; }
      const px = function (n) { return { x: w * n.x / 100, y: h * n.y / 100 }; };
      const dest = px(def.nodes[iTo]);
      pin.setAttribute('data-at', String(toNo));
      mapEl.setAttribute('data-pin-at', String(toNo));
      if (iFrom === iTo || mapReducedMotion()) {
        mapPinSet(pin, dest.x, dest.y - MAP_PIN_LIFT);
        mapEl.setAttribute('data-walk-ms', '0');
        resolve(iFrom !== iTo); return;
      }
      const a = Math.min(iFrom, iTo), b = Math.max(iFrom, iTo);
      const pts = def.nodes.slice(a, b + 1).map(px);
      if (iFrom > iTo) pts.reverse();
      const walkEl = svg.querySelector('.map-walk-path');
      if (!walkEl) { mapPinSet(pin, dest.x, dest.y - MAP_PIN_LIFT); resolve(true); return; }
      walkEl.setAttribute('d', mapPathD(pts));
      let total = 1, lenOk = true;
      try { total = walkEl.getTotalLength() || 1; } catch (e) { lenOk = false; }
      const dur = Math.round(Math.max(450, Math.min(700, 420 + total * 0.55)));
      mapEl.setAttribute('data-walk-ms', String(dur));
      const t0 = (window.performance && performance.now) ? performance.now() : Date.now();
      let lastDust = -999, stepN = 0;
      pin.classList.remove('landed'); pin.classList.add('walking');
      mapEl.setAttribute('data-walking', 'to:' + toNo);
      function finish() {
        pin.classList.remove('walking');
        pin.classList.add('landed');
        setTimeout(function () { try { pin.classList.remove('landed'); } catch (e) { } }, 360);
        mapEl.removeAttribute('data-walking');
        mapPinSet(pin, dest.x, dest.y - MAP_PIN_LIFT);
        resolve(true);
      }
      if (!lenOk) { finish(); return; }
      function frame(now) {
        const t = Math.min(1, Math.max(0, (now - t0) / dur));
        const e = 0.5 - 0.5 * Math.cos(Math.PI * t);
        let pt;
        try { pt = walkEl.getPointAtLength(total * e); } catch (err) { finish(); return; }
        mapPinSet(pin, pt.x, pt.y - MAP_PIN_LIFT);
        if (now - lastDust >= 62) { lastDust = now; mapDust(mapEl, pt.x, pt.y, (stepN++ % 2) === 1); }
        if (t < 1) requestAnimationFrame(frame); else finish();
      }
      requestAnimationFrame(frame);
    });
  }

  /* 지도 박스 마운트 — 픽셀 배치 + (전투 후 복귀 시) 직전 클리어 노드 → 새 다음 화 노드 자동 보행 */
  function mapMount(el, id) {
    const mapEl = el.querySelector('#orig-' + id + '-map');
    if (!mapEl) return null;
    mapHydrate(mapEl);
    const token = ++mapRenderSeq;
    const pinAt = Number(mapEl.getAttribute('data-pin-at')) || 0;
    const target = Number(mapEl.getAttribute('data-target')) || 0;
    const def = MAP_DEFS[id]; const st = mapState(id);
    const iFrom = def.nodes.findIndex(function (n) { return n.no === pinAt; });
    const iTo = def.nodes.findIndex(function (n) { return n.no === target; });
    if (pinAt && target && pinAt !== target && iFrom >= 0 && iTo > iFrom && st.isCleared(pinAt) && st.isUnlocked(target)) {
      mapEl.setAttribute('data-autowalk', 'pending');
      setTimeout(function () {
        if (token !== mapRenderSeq) return;
        if (!mapEl.parentNode || !document.body.contains(mapEl)) return;
        if (questView !== id || mapMode(id) !== 'map') return;
        mapEl.setAttribute('data-autowalk', 'walking');
        walkPin(mapEl, pinAt, target, { auto: true }).then(function () {
          mapEl.setAttribute('data-autowalk', 'done');
          mapEl.setAttribute('data-last', String(target));
          mapLastSet(id, target);
        });
      }, 440);
    }
    return mapEl;
  }

  /* 거점 탭 → 해금 확인 → 경로 따라 걷기 → 도착 후 브리핑/출전 */
  function mapWalkThen(el, id, no, cb) {
    const mapEl = el.querySelector('#orig-' + id + '-map');
    if (!mapEl) { if (cb) cb(); return; }
    if (mapWalking) return;
    const st = mapState(id);
    if (!st.isUnlocked(no)) {
      toast('🔒 ' + (id === 'g34' ? '이전 전을 클리어하면 해금됩니다' : '이전 화를 먼저 클리어해야 해금됩니다'));
      return;
    }
    const from = Number(mapEl.getAttribute('data-pin-at')) || mapLastGet(id) || no;
    mapWalking = true;
    walkPin(mapEl, from, no).then(function () {
      mapWalking = false;
      mapLastSet(id, no);
      mapEl.setAttribute('data-last', String(no));
      try { if (typeof cb === 'function') cb(); } catch (e) { console.error('mapWalkThen', e); }
    });
  }

  O.WorldMap = {
    KEY_MODE: MAP_MODE_KEY, KEY_LAST: MAP_LAST_KEY, BG: MAP_BG, VERSION: MAP_VERSION, MOVE_MS: MAP_MOVE_MS, ASPECT: MAP_ASPECT, PIN_LIFT: MAP_PIN_LIFT,
    DEFS: MAP_DEFS,
    mode: mapMode, setMode: setMapMode, last: mapLastGet, setLast: mapLastSet, state: mapState, nodeState: mapNodeState,
    pathD: mapPathD, hydrate: mapHydrate, mount: mapMount, walk: walkPin, reducedMotion: mapReducedMotion,
    isGM: mapGM, toggleHTML: mapToggleHTML, boxHTML: mapBoxHTML
  };

  /* 화면 회전·리사이즈 시 지도 픽셀 좌표 재계산 */
  try {
    let mapResizeT = null;
    window.addEventListener('resize', function () {
      if (mapResizeT) clearTimeout(mapResizeT);
      mapResizeT = setTimeout(function () {
        try {
          if (!MD.UI || MD.UI.current !== 'story') return;
          if (!MAP_DEFS[questView] || mapMode(questView) !== 'map') return;
          if (questView === 'g2' && !g2SeriesUnlocked()) return;
          if (questView === 'g3' && !g3SeriesUnlocked()) return;
          if (questView === 'g4' && !g4SeriesUnlocked()) return;
          if (questView === 'g5' && !g5SeriesUnlocked()) return;
          if (questView === 'g6' && !g6SeriesUnlocked()) return;
          renderStoryTab();
        } catch (e) { }
      }, 220);
    });
  } catch (e) { }

  /* ---------- 공개 API ---------- */
  const Quest = O.Quest = {
    renderStoryTab: renderStoryTab,
    openStaminaModal: openStaminaModal,
    setView: function (v) { questView = v || 'hub'; },
    view: function () { return questView; },
    openG1Episode: openG1Episode,
    startG1Battle: startG1Battle,
    openG2Episode: openG2Episode,
    startG2Battle: startG2Battle,
    /* v109: ⚔️ G3 「천년전쟁」 · ✨ G4 「빛과 어둠」 — 풀 스토리 10화 */
    openG3Episode: openG3Episode,
    startG3Battle: startG3Battle,
    claimG3: claimG3AndShow,
    openG4Episode: openG4Episode,
    startG4Battle: startG4Battle,
    claimG4: claimG4AndShow,
    /* v107: 🏜️ G5 「마법의 사막」 · 🖤 G6 「칠흑의 제국」 */
    openG5Episode: openG5Episode,
    startG5Battle: startG5Battle,
    claimG5: claimG5AndShow,
    openG6Episode: openG6Episode,
    startG6Battle: startG6Battle,
    claimG6: claimG6AndShow,
    /* v94: 🧬 분석형 종족·속성 조합 도감 */
    openCodex: openCodex,
    codexSummary: codexSummary,
    codexChipHTML: O.codexChipHTML,
    claimG2: claimG2AndShow,
    /* v82: ⚡ G3·G4 확장팩 챌린지(6전) */
    startG34Battle: startG34Battle,
    claimG34: claimG34AndShow,
    g34Progress: function () { return { cleared: g34Cleared(), next: g34Next() ? g34Next().no : null, total: G34_STAGES.length, claimed: g34Claimed() }; },
    staminaChipHTML: hubStaminaHTML,
    /* 테스트·다른 모듈용: 스토리 G1 · G2 요약 */
    g1Progress: function () { return { cleared: g1Cleared(), next: g1Next() ? g1Next().no : null, total: G1_STORY.length }; },
    g2Progress: function () { return { cleared: g2Cleared(), next: g2Next() ? g2Next().no : null, total: G2_STORY.length, unlocked: g2SeriesUnlocked(), claimed: g2Claimed() }; },
    g3Progress: function () { return { cleared: g3Cleared(), next: g3Next() ? g3Next().no : null, total: G3_STORY.length, unlocked: g3SeriesUnlocked(), claimed: g3Claimed() }; },
    g4Progress: function () { return { cleared: g4Cleared(), next: g4Next() ? g4Next().no : null, total: G4_STORY.length, unlocked: g4SeriesUnlocked(), claimed: g4Claimed() }; },
    g5Progress: function () { return { cleared: g5Cleared(), next: g5Next() ? g5Next().no : null, total: G5_STORY.length, unlocked: g5SeriesUnlocked(), claimed: g5Claimed() }; },
    g6Progress: function () { return { cleared: g6Cleared(), next: g6Next() ? g6Next().no : null, total: G6_STORY.length, unlocked: g6SeriesUnlocked(), claimed: g6Claimed() }; }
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
