/* ============================================================
   마비노기 듀얼: 에린 아레나 — v46 원작풍 로비 UI (orig-ui.js · MD.Orig)
   ------------------------------------------------------------
   원작 「마비노기 듀얼」(2015 G1 파르카의 제왕 시기) 로비 구조를 따른다.
     · 상단 상태 바 : 아바타(붉은 링) + 급수 배지 + 닉네임 + 급수/레이팅
                    + EXP 게이지 + 스태미나(임시 표시, GM ∞) + 골드·보석·별빛 + ☰
     · G1 「파르카의 제왕」 시즌 배너 (보유 카드 아트 배경, 탭 → story)
     · 공지 1줄 티커 · 이벤트 배너 · 추천/화제 카드 3장 (탭 → 카드 상세)
     · 빠른 대전 / 렌탈 랜덤덱 (내 덱은 건드리지 않는 대여 덱)
     · 하단 고정 5탭 : 퀘스트(story) · 아레나(arena) · 소울링크(pvp) · 덱편성(deck) · 샵(shop)
                    + 로비(home) 아이콘 · 활성 탭 금색 강조 · 전투(battle) 화면에서는 자동 숨김
     · 햄버거 슬라이드 시트(☰) : 메인 메뉴로 / 게임 속도 / 사운드 / 카드 도감(LIKE 검색)
                    / 룰북 / 출석 체크 / 일일 미션 / 프로필 / GM 관리(백업·복원) / 거래소 / 조합소
   ------------------------------------------------------------
   · data.js · engine.js · battle.js · core.js 는 일절 수정하지 않는다(읽기 전용).
   · 신규 DOM/CSS 는 모두 orig- 접두사. 저장소 키는 만들지 않으며(게임 속도는 기존
     전투연출 토글 md_battle_scene 을 그대로 사용), 기존 화면 이동은 UI.show(id) 만 쓴다.
   ============================================================ */
(function (MD) {
  'use strict';
  const O = MD.Orig = MD.Orig || {};
  O.VERSION = 'v96';

  /* ---------------- v47: 원작 요일 효과 옵션 토글 (기본 OFF · 스토리/PvP 제외) ---------------- */
  O.DAY_KEY = 'md_orig_dayeffect';
  O.dayEffectEnabled = function () {
    try { return (MD.Store && MD.Store.get(O.DAY_KEY, '0')) === '1'; } catch (e) { return false; }
  };
  O.setDayEffectEnabled = function (on) {
    try { if (MD.Store && MD.Store.set) MD.Store.set(O.DAY_KEY, on ? '1' : '0'); } catch (e) { }
    return !!on;
  };
  O.toggleDayEffect = function () { return O.setDayEffectEnabled(!O.dayEffectEnabled()); };
  O.todayDayEffect = function () {
    const idx = MD.dayEffectToday ? MD.dayEffectToday() : new Date().getDay();
    const d = MD.dayEffectFor ? MD.dayEffectFor(idx) : (MD.DAY_EFFECTS || [])[idx];
    return { index: idx, info: d };
  };
  O.dayBadgeHTML = function () {
    const t = O.todayDayEffect(); if (!t.info) return '';
    const on = O.dayEffectEnabled();
    return `<span class="orig-day-badge ${on ? 'on' : ''}" data-day="${t.index}" data-on="${on ? '1' : '0'}" title="${esc(t.info.name + ' — ' + t.info.desc)}"><span class="odb-ico">${t.info.icon}</span>${t.info.dow}요일 · ${esc(t.info.short)}</span>`;
  };
  /* 전투 meta.dayEffect 값 — 토글 OFF / 스토리 / PvP 이면 null(적용 안 함) */
  O.metaDayEffect = function (mode) {
    if (!O.dayEffectEnabled()) return null;
    if (mode === 'story' || mode === 'pvp') return null;
    return MD.dayEffectToday ? MD.dayEffectToday() : new Date().getDay();
  };

  const fmt = (n) => (Number(n) || 0).toLocaleString('ko-KR');
  const esc = (s) => (MD.UI && MD.UI.esc) ? MD.UI.esc(s) : String(s == null ? '' : s);
  const Core = () => MD.Core;
  const UI = () => MD.UI;
  const AU = () => MD.Audio;

  function clickSfx() { try { const a = AU(); if (a) { if (a.unlock) a.unlock(); if (a.click) a.click(); } } catch (e) { } }

  /* ---------------- 인라인 SVG 아이콘 (원작식 단색 실루엣) ---------------- */
  const IC = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg>',
    story: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4.5h11.5A2.5 2.5 0 0 1 19 7v11.5H7.5A2.5 2.5 0 0 1 5 16V4.5z"/><path d="M5 16a2.5 2.5 0 0 1 2.5-2.5H19"/><path d="M9 8.5h6M9 11.5h4"/></svg>',
    arena: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h8v3.5a4 4 0 0 1-8 0V4z"/><path d="M8 5.5H5a3 3 0 0 0 3 3M16 5.5h3a3 3 0 0 1-3 3"/><path d="M12 11.5V15M8.5 20h7M9.5 20c0-2.2 1-3.3 2.5-3.3s2.5 1.1 2.5 3.3"/></svg>',
    pvp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 14.5 14.5 9.5"/><path d="M7.5 12 5.8 13.7a3.2 3.2 0 0 0 4.5 4.5L12 16.5"/><path d="M16.5 12l1.7-1.7a3.2 3.2 0 0 0-4.5-4.5L12 7.5"/></svg>',
    deck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="4" width="10" height="14" rx="1.6"/><path d="M4.5 7v11.5A1.5 1.5 0 0 0 6 20h9"/><path d="M10.2 8.5h3.6M10.2 12h3.6"/></svg>',
    shop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 5h2.2l2 9.5h9.6l1.9-6.5H6.5"/><circle cx="9.5" cy="18" r="1.4"/><circle cx="16" cy="18" r="1.4"/></svg>',
    speed: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 6l6 6-6 6M12.5 6l6 6-6 6"/></svg>',
    sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3.2L11.5 6v12l-4.3-3.5H4z"/><path d="M15 9a4.2 4.2 0 0 1 0 6M17.5 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    codex: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 5.5A1.5 1.5 0 0 1 6.5 4H18v15H6.5A1.5 1.5 0 0 1 5 17.5v-12z"/><path d="M5 17.5A1.5 1.5 0 0 1 6.5 16H18"/><path d="M9 8h5"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6.5C10.3 5 8.2 4.5 5 4.5V17c3.2 0 5.3.5 7 2 1.7-1.5 3.8-2 7-2V4.5c-3.2 0-5.3.5-7 2z"/><path d="M12 6.5V19"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14" rx="1.8"/><path d="M4 9.5h16M8 3.5v4M16 3.5v4"/></svg>',
    mission: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 20V4"/><path d="M6 5h11l-2.2 3.5L17 12H6"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M5 20c.8-3.6 3.5-5.5 7-5.5s6.2 1.9 7 5.5"/></svg>',
    gm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 17.5 3.5 7l4.6 3.4L12 4.5l3.9 5.9L20.5 7l-1 10.5z"/><path d="M5 20h14"/></svg>',
    market: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5 5.5 5h13L20 9.5"/><path d="M4 9.5h16V19H4z"/><path d="M9 9.5V19M15 9.5V19"/></svg>',
    craft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 4.5 7.5v5c0 4.2 3 6.7 7.5 8 4.5-1.3 7.5-3.8 7.5-8v-5L12 4z"/><path d="M12 9v6M9 12h6"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>'
  };
  O.ICONS = IC;

  /* 하단 5탭 정의 (원작: クエスト / アリーナ / ソウルリンク / デッキ編成 / ショップ) */
  const TABS = [
    { id: 'story', label: '퀘스트', screen: 'story' },
    { id: 'arena', label: '아레나', screen: 'arena' },
    { id: 'pvp', label: '소울링크', screen: 'pvp' },
    { id: 'deck', label: '덱편성', screen: 'deck' },
    { id: 'shop', label: '샵', screen: 'shop' }
  ];
  O.TABS = TABS;
  /* 화면 id → 활성 탭 id */
  const SCREEN_TAB = { lobby: 'home', story: 'story', missions: 'story', arena: 'arena', pvp: 'pvp', deck: 'deck', shop: 'shop', market: 'shop' };
  O.SCREEN_TAB = SCREEN_TAB;

  /* ---------------- 공통 크롬(하단 탭바 · 햄버거 시트) ---------------- */
  let chrome = null;
  function refreshChromeRef() {
    const tb = document.getElementById('orig-tabbar');
    if (!tb) { chrome = null; return null; }
    chrome = { tabbar: tb, bd: document.getElementById('orig-sheet-backdrop'), sheet: document.getElementById('orig-sheet') };
    return chrome;
  }

  O.ensureChrome = function () {
    if (chrome && chrome.tabbar && chrome.tabbar.isConnected && chrome.sheet && chrome.sheet.isConnected) return chrome;
    const ref = refreshChromeRef();
    if (ref && ref.bd) return ref;
    const app = document.getElementById('app');
    if (!app) return null;
    ['orig-tabbar', 'orig-sheet-backdrop', 'orig-sheet'].forEach(function (id) { const old = document.getElementById(id); if (old) old.remove(); });

    const tabbar = document.createElement('nav');
    tabbar.id = 'orig-tabbar';
    tabbar.className = 'orig-tabbar';
    tabbar.setAttribute('aria-label', '메인 탭 내비게이션');
    tabbar.addEventListener('click', function (e) {
      const b = e.target.closest('[data-otab]');
      if (!b) return;
      clickSfx();
      const tab = b.dataset.otab;
      if (tab === 'home') { UI().show('lobby'); return; }
      const def = TABS.find(function (t) { return t.id === tab; });
      if (!def) return;
      if (UI().current === def.screen) { try { UI().refresh(); } catch (err) { } }
      else UI().show(def.screen);
    });

    const bd = document.createElement('div');
    bd.id = 'orig-sheet-backdrop';
    bd.className = 'orig-sheet-backdrop';
    bd.addEventListener('click', function () { O.closeSheet(); });

    const sheet = document.createElement('aside');
    sheet.id = 'orig-sheet';
    sheet.className = 'orig-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', '메인 메뉴');
    sheet.setAttribute('aria-hidden', 'true');
    sheet.addEventListener('click', function (e) {
      if (e.target.closest('#orig-sheet-close')) { O.closeSheet(); return; }
      const b = e.target.closest('[data-oact]');
      if (!b) return;
      handleSheetAction(b.dataset.oact);
    });

    app.appendChild(bd);
    app.appendChild(sheet);
    app.appendChild(tabbar);
    return refreshChromeRef();
  };

  /* ---------------- 탭바 렌더 ---------------- */
  O.tabbarHTML = function (activeTab) {
    const C = Core();
    const attSt = (C && C.attendanceState) ? C.attendanceState() : { day: 0 };
    const canAtt = (C && C.canClaimAttendance) ? C.canClaimAttendance() : false;
    const mlist = (C && C.missionList) ? C.missionList() : [];
    const claimable = mlist.filter(function (m) { return !m.claimed && m.progress >= m.goal; }).length;
    const storyDot = !!(canAtt || claimable > 0);
    const homeBtn = '<button type="button" class="orig-tab orig-tab-home' + (activeTab === 'home' ? ' active' : '') + '" id="orig-tab-home" data-otab="home" aria-label="로비로 돌아가기"' + (activeTab === 'home' ? ' aria-current="page"' : '') + '>' +
      IC.home + '<span class="orig-tab-lb">로비</span></button>';
    const tabs = TABS.map(function (t) {
      const on = activeTab === t.id;
      const dot = (t.id === 'story' && storyDot) ? '<i class="orig-tab-dot" aria-label="받을 보상 있음"></i>' : '';
      return '<button type="button" class="orig-tab' + (on ? ' active' : '') + '" id="orig-tab-' + t.id + '" data-otab="' + t.id + '"' + (on ? ' aria-current="page"' : '') + '>' +
        IC[t.id] + '<span class="orig-tab-lb">' + t.label + '</span>' + dot + '</button>';
    }).join('');
    return homeBtn + tabs;
  };

  O.syncTabbar = function (active) {
    const ch = O.ensureChrome();
    if (!ch) return;
    const tabId = (active && SCREEN_TAB[active] !== undefined) ? SCREEN_TAB[active] : (active || '');
    if (ch.tabbar.classList.contains('hidden')) { ch.tabbar.dataset.active = tabId; return; }
    ch.tabbar.innerHTML = O.tabbarHTML(tabId);
    ch.tabbar.dataset.active = tabId;
  };

  /* UI.show(id) 가 끝날 때마다 호출(screens.js 한 줄 연결) — 전투에서는 탭바 자동 숨김 */
  O.onShow = function (id) {
    const ch = O.ensureChrome();
    if (!ch) return;
    const app = document.getElementById('app');
    const isBattle = (id === 'battle');
    if (app) app.classList.toggle('orig-tabs-on', !isBattle);
    ch.tabbar.classList.toggle('hidden', isBattle);
    ch.tabbar.setAttribute('aria-hidden', isBattle ? 'true' : 'false');
    if (!isBattle) O.syncTabbar(SCREEN_TAB[id] || '');
    O.closeSheet();
  };

  /* ---------------- 햄버거 슬라이드 시트 ---------------- */
  O.sheetOpen = function () {
    const s = document.getElementById('orig-sheet');
    return !!(s && s.classList.contains('open'));
  };
  O.openSheet = function () {
    const ch = O.ensureChrome();
    if (!ch) return;
    O.renderSheet();
    ch.sheet.classList.add('open');
    ch.sheet.setAttribute('aria-hidden', 'false');
    if (ch.bd) ch.bd.classList.add('open');
  };
  O.closeSheet = function () {
    const s = document.getElementById('orig-sheet');
    const bd = document.getElementById('orig-sheet-backdrop');
    if (s) { s.classList.remove('open'); s.setAttribute('aria-hidden', 'true'); }
    if (bd) bd.classList.remove('open');
  };

  O.renderSheet = function () {
    const s = document.getElementById('orig-sheet');
    if (!s) return;
    const C = Core();
    const w = (C && C.wallet) || { gold: 0, gems: 0, starlight: 0 };
    const attSt = (C && C.attendanceState) ? C.attendanceState() : { day: 0 };
    const canAtt = (C && C.canClaimAttendance) ? C.canClaimAttendance() : false;
    const mlist = (C && C.missionList) ? C.missionList() : [];
    const claimable = mlist.filter(function (m) { return !m.claimed && m.progress >= m.goal; }).length;
    const silent = !!(MD.Audio && MD.Audio.isSilent && MD.Audio.isSilent());
    const fast = !!(MD.BattleFX && MD.BattleFX.enabled && !MD.BattleFX.enabled());
    const isOwner = !!(C && C.isOwner && C.isOwner());
    const coll = (C && C.collectionCount) ? C.collectionCount() : 0;
    const lv = (C && C.level) ? C.level() : 1;

    function row(act, icon, label, val) {
      return '<button type="button" class="orig-sheet-item" id="orig-sheet-' + act + '" data-oact="' + act + '">' +
        '<span class="orig-sheet-ico">' + icon + '</span>' +
        '<span class="orig-sheet-lb">' + label + '</span>' +
        (val ? '<span class="orig-sheet-val">' + val + '</span>' : '') +
        '</button>';
    }

    s.innerHTML =
      '<div class="orig-sheet-head">' +
        '<span class="orig-sheet-title">메뉴</span>' +
        '<button type="button" class="orig-sheet-close" id="orig-sheet-close" aria-label="메뉴 닫기">✕</button>' +
      '</div>' +
      '<div class="orig-sheet-list">' +
        row('home', IC.back, '메인 메뉴로', '') +
        '<div class="orig-sheet-sep"></div>' +
        row('speed', IC.speed, '게임 속도', fast ? '빠름' : '보통') +
        row('sound', IC.sound, '사운드', silent ? '꺼짐' : '켜짐') +
        row('collection', IC.codex, '카드 도감 (LIKE 검색)', coll + '/' + MD.CARDS.length) +
        row('rules', IC.book, '룰북', '') +
        row('attendance', IC.calendar, '출석 체크', attSt.day + '/31' + (canAtt ? ' · 받기' : '')) +
        row('missions', IC.mission, '일일 미션', claimable ? '받기 ' + claimable : '') +
        '<div class="orig-sheet-sep"></div>' +
        row('profile', IC.user, '프로필', '') +
        row('gm', IC.gm, 'GM 관리 · 백업/복원', isOwner ? 'GM' : '백업') +
        row('market', IC.market, '거래소', '') +
        row('craft', IC.craft, '카드 조합소', '✦ ' + fmt(w.starlight)) +
      '</div>' +
      '<div class="orig-sheet-foot">마비노기 듀얼: 에린 아레나 · 원작풍 v96<br>카드 ' + MD.CARDS.length + '장 · 도감 ' + coll + '장 · 플레이어 Lv.' + lv + '</div>';
  };

  function handleSheetAction(act) {
    clickSfx();
    const UIx = UI(), C = Core();
    if (act === 'speed') {
      /* 원작 「ゲーム速度: 普通/速い」 — 기존 전투연출 토글(md_battle_scene)과 연동:
         보통 = 전투 장면 컷인 재생, 빠름 = 컷인 생략으로 빠르게 진행 */
      try { if (MD.BattleFX && MD.BattleFX.toggle) MD.BattleFX.toggle(); } catch (e) { }
      O.renderSheet();
      return;
    }
    if (act === 'sound') {
      try { const a = AU(); if (a) { if (a.unlock) a.unlock(); if (a.toggleMute) a.toggleMute(); } } catch (e) { }
      O.renderSheet();
      return;
    }
    O.closeSheet();
    switch (act) {
      case 'home': UIx.show('lobby'); break;
      case 'collection': UIx.show('collection'); break;
      case 'rules': if (UIx.showRules) UIx.showRules(); break;
      case 'attendance': if (MD.Screens && MD.Screens.openAttendance) MD.Screens.openAttendance(); break;
      case 'missions': UIx.show('missions'); break;
      case 'profile': UIx.show('profile'); break;
      case 'gm':
        /* GM 관리 · 백업/복원 — 프로필의 📦 데이터 백업·복원 카드로 바로 스크롤 */
        UIx.show('profile');
        setTimeout(function () {
          try { const t = document.querySelector('#prof-backup-card'); if (t && t.scrollIntoView) t.scrollIntoView({ block: 'start' }); } catch (e) { }
        }, 90);
        break;
      case 'market': UIx.show('market'); break;
      case 'craft':
        /* v61: 카드 조합소 — 상점 화면의 '조합·도구' 서브 탭으로 전환 후 #craft-box 로 스크롤 */
        if (MD.Screens && MD.Screens.setShopTab) MD.Screens.setShopTab('tools');
        UIx.show('shop');
        setTimeout(function () {
          try { if (MD.Screens && MD.Screens.setShopTab) MD.Screens.setShopTab('tools'); } catch (e2) { }
          try { const t = document.querySelector('#craft-box'); if (t && t.scrollIntoView) t.scrollIntoView({ block: 'start' }); } catch (e) { }
        }, 140);
        break;
      default: break;
    }
  }
  O.handleSheetAction = handleSheetAction;

  /* ---------------- 로비 ---------------- */
  function pickFeatured() {
    const C = Core();
    const weight = { mythic: 8, primordial: 7, boss: 6, hero: 5, legend: 4, epic: 3, rare: 2, common: 1 };
    const notMasked = function (c) { return !(C && C.isCardMasked && C.isCardMasked(c.id, c)); };
    const owned = C ? MD.CARDS.filter(function (c) { return C.hasCard && C.hasCard(c.id) && notMasked(c); }) : [];
    let pool = owned.length >= 3 ? owned : MD.CARDS.filter(notMasked);
    if (pool.length < 3) pool = MD.CARDS.slice();
    const sorted = pool.slice().sort(function (a, b) {
      return ((weight[b.rarity] || 0) - (weight[a.rarity] || 0)) || String(a.name).localeCompare(String(b.name));
    });
    const out = [];
    const seenRarity = {};
    for (let i = 0; i < sorted.length && out.length < 3; i++) {
      const c = sorted[i];
      if (seenRarity[c.rarity]) continue;
      seenRarity[c.rarity] = 1; out.push(c);
    }
    for (let i = 0; i < sorted.length && out.length < 3; i++) {
      if (out.indexOf(sorted[i]) < 0) out.push(sorted[i]);
    }
    return out.slice(0, 3);
  }
  O.pickFeatured = pickFeatured;

  /* ============================================================
     v79 📢 이벤트 통합 슬라이드 공지 — 🏆 주간 아레나 · 🎄 성탄의 약속 · 🌅 새해의 여명
     ------------------------------------------------------------
     · 로비 첫 진입(페이지당 1회)에 자동 표시 — localStorage 'md_event_notice_hide_date'
       가 오늘(KST YYYY-MM-DD)과 같으면 표시하지 않는다.
     · 3장 슬라이드: 터치/드래그 스와이프 + 좌우 화살표 + 하단 점 표시
       ① 주간 아레나(현재 KST ISO 주 · 시즌 종료까지 실시간 카운트다운 · 1위 보상)
       ② 2026 크리스마스 「성탄의 약속」 ③ 2027 신년 「새해의 여명」
     · 오늘 하루 보지 않기 → md_event_notice_hide_date 저장 후 닫힘 · ✕ 닫기(오늘 숨김 아님)
     · 로비 공지 티커의 '📢 이벤트' 버튼으로 언제든 다시 열 수 있다.
     ============================================================ */
  O.NOTICE_HIDE_KEY = 'md_event_notice_hide_date';
  O.NOTICE_COUNT = 3;
  O._noticeIdx = 0;
  O._noticeTimer = null;
  O._noticeAutoTimer = null;
  O._noticeAutoDone = false;
  O._notice = null;
  O.kstTodayStr = function (ms) {
    const d = new Date(((ms == null) ? Date.now() : Number(ms)) + 9 * 3600 * 1000);
    const p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate());
  };
  O.eventNoticeHiddenToday = function () {
    try { return localStorage.getItem(O.NOTICE_HIDE_KEY) === O.kstTodayStr(); } catch (e) { return false; }
  };
  O.hideEventNoticeToday = function () {
    const t = O.kstTodayStr();
    try { localStorage.setItem(O.NOTICE_HIDE_KEY, t); } catch (e) { }
    return t;
  };
  O.noticeWeekInfo = function (ms) {
    const A = (MD.Orig && MD.Orig.Arena && MD.Orig.Arena.weekly) ? MD.Orig.Arena.weekly : null;
    const now = (ms == null) ? Date.now() : Number(ms);
    if (A && A.isoWeekId && A.nextResetAt) {
      const reset = A.nextResetAt(now);
      const rem = Math.max(0, reset - now);
      return { weekId: A.isoWeekId(now), reset: reset, remaining: rem, cd: (A.fmtCountdown ? A.fmtCountdown(rem) : '') };
    }
    return { weekId: '', reset: 0, remaining: 0, cd: '' };
  };
  O._stopNoticeTimer = function () { if (O._noticeTimer) { clearInterval(O._noticeTimer); O._noticeTimer = null; } };
  O._startNoticeTimer = function () {
    O._stopNoticeTimer();
    const tick = function () {
      const cnt = document.getElementById('orig-notice-countdown');
      if (!cnt) { O._stopNoticeTimer(); return; }
      const wk = O.noticeWeekInfo();
      if (wk.cd) cnt.textContent = '시즌 종료까지 ' + wk.cd;
      const wkEl = document.getElementById('orig-notice-week');
      if (wkEl && wk.weekId) wkEl.textContent = wk.weekId + ' 시즌';
      const tm = document.getElementById('orig-notice-timer');
      if (tm) { tm.dataset.week = wk.weekId; tm.dataset.reset = String(wk.reset); tm.dataset.remaining = String(wk.remaining); }
    };
    tick();
    O._noticeTimer = setInterval(tick, 1000);
  };

  O.noticeHTML = function () {
    const C = Core();
    const wk = O.noticeWeekInfo();
    const xmasClaimed = !!(C && C.xmasGiftClaimed && C.xmasGiftClaimed());
    const newyearClaimed = !!(C && C.newyearGiftClaimed && C.newyearGiftClaimed());
    const art = function (id, p) { return (MD.Art && MD.Art.cardUrl) ? MD.Art.cardUrl(id) : p; };
    const arenaArt = art('l_arena_champion', 'assets/cards/l_arena_champion.webp');
    const xmasArt = art('l_christmas_promise', 'assets/cards/l_christmas_promise.webp');
    const nyArt = art('l_newyear_dawn', 'assets/cards/l_newyear_dawn.webp');
    const xc = (MD.CARD && MD.CARD['l_christmas_promise']) || null;
    const nc = (MD.CARD && MD.CARD['l_newyear_dawn']) || null;
    const xmasTxt = (xc && xc.lv && xc.lv[0] && xc.lv[0].text) ? xc.lv[0].text : '매 턴 아군 전체 체력 +1 / 사망 시 부활 1';
    const nyTxt = (nc && nc.lv && nc.lv[0] && nc.lv[0].text) ? nc.lv[0].text : '수호. 등장: 내 크리처 모두 3 회복. 매 내 턴 시작 시 빛 +1.';
    const xmasState = xmasClaimed
      ? '<span class="on-state done" id="orig-notice-xmas-state" data-claimed="1">✅ 수령 완료</span>'
      : '<span class="on-state open" id="orig-notice-xmas-state" data-claimed="0">🎁 아직 받지 않았어요</span>';
    const nyState = newyearClaimed
      ? '<span class="on-state done" id="orig-notice-newyear-state" data-claimed="1">✅ 수령 완료</span>'
      : '<span class="on-state open" id="orig-notice-newyear-state" data-claimed="0">🎁 아직 받지 않았어요</span>';

    return (
      '<div class="orig-notice" id="orig-event-notice" data-slide="0" data-slides="3">' +
        '<div class="on-top">' +
          '<span class="on-badge">📢 이벤트 공지</span>' +
          '<span class="on-pager" id="orig-notice-pager">1 / 3</span>' +
          '<button type="button" class="on-close" id="orig-notice-close" aria-label="공지 닫기">✕</button>' +
        '</div>' +
        '<div class="on-viewport" id="orig-notice-viewport">' +
          '<div class="on-track" id="orig-notice-track">' +
            /* 슬라이드 1 — 🏆 주간 아레나 */
            '<section class="on-slide on-slide-arena" data-slide="0" aria-label="주간 아레나 이벤트">' +
              '<div class="on-art"><img src="' + arenaArt + '" data-art-path="assets/cards/l_arena_champion.webp" alt="아레나 제왕" draggable="false"><span class="on-art-tag">🏆 주간 아레나</span></div>' +
              '<div class="on-body">' +
                '<div class="on-kicker">🏆 주간 아레나 · 서버 전체 랭킹 이벤트</div>' +
                '<h3 class="on-title">주간 아레나 제왕에 도전하세요!</h3>' +
                '<div class="on-timer" id="orig-notice-timer" data-week="' + esc(wk.weekId) + '" data-reset="' + wk.reset + '" data-remaining="' + wk.remaining + '">' +
                  '<span class="on-week" id="orig-notice-week">' + esc(wk.weekId) + ' 시즌</span>' +
                  '<span class="on-count" id="orig-notice-countdown">시즌 종료까지 ' + esc(wk.cd) + '</span>' +
                '</div>' +
                '<ul class="on-rewards">' +
                  '<li><b>🥇 1위 한정 신화 「아레나 제왕」</b> 1장 확정</li>' +
                  '<li><b>🏆 칭호</b> 「주간 아레나 제왕」</li>' +
                  '<li><b>💎 50 · 💰 5,000 G</b> · 아이템 3종 🛡️×3 🔨×2 📜×3</li>' +
                '</ul>' +
                '<button type="button" class="on-cta arena" id="orig-notice-arena-go">아레나 바로 가기 ▶</button>' +
              '</div>' +
            '</section>' +
            /* 슬라이드 2 — 🎄 2026 크리스마스 */
            '<section class="on-slide on-slide-xmas" data-slide="1" aria-label="2026 크리스마스 이벤트">' +
              '<div class="on-art"><img src="' + xmasArt + '" data-art-path="assets/cards/l_christmas_promise.webp" alt="성탄의 약속" draggable="false"><span class="on-art-tag">🎄 2026 크리스마스</span></div>' +
              '<div class="on-body">' +
                '<div class="on-kicker">🎄 2026 크리스마스 이벤트</div>' +
                '<h3 class="on-title">특별 신화 「성탄의 약속」</h3>' +
                '<p class="on-desc" id="orig-notice-xmas-desc">' + esc(xmasTxt) + '</p>' +
                xmasState +
                '<button type="button" class="on-cta xmas' + (xmasClaimed ? ' done' : '') + '" id="orig-notice-xmas-go" data-claimed="' + (xmasClaimed ? '1' : '0') + '">' + (xmasClaimed ? '수령 완료 · 카드 보기' : '지금 받기 ▶') + '</button>' +
              '</div>' +
            '</section>' +
            /* 슬라이드 3 — 🌅 2027 신년 */
            '<section class="on-slide on-slide-newyear" data-slide="2" aria-label="2027 신년 이벤트">' +
              '<div class="on-art"><img src="' + nyArt + '" data-art-path="assets/cards/l_newyear_dawn.webp" alt="새해의 여명" draggable="false"><span class="on-art-tag">🌅 2027 신년</span></div>' +
              '<div class="on-body">' +
                '<div class="on-kicker">🌅 2027 신년 이벤트</div>' +
                '<h3 class="on-title">특별 신화 「새해의 여명」</h3>' +
                '<p class="on-desc" id="orig-notice-newyear-desc">' + esc(nyTxt) + '</p>' +
                nyState +
                '<button type="button" class="on-cta newyear' + (newyearClaimed ? ' done' : '') + '" id="orig-notice-newyear-go" data-claimed="' + (newyearClaimed ? '1' : '0') + '">' + (newyearClaimed ? '수령 완료 · 카드 보기' : '지금 받기 ▶') + '</button>' +
              '</div>' +
            '</section>' +
          '</div>' +
          '<button type="button" class="on-arrow on-prev" id="orig-notice-prev" aria-label="이전 슬라이드">‹</button>' +
          '<button type="button" class="on-arrow on-next" id="orig-notice-next" aria-label="다음 슬라이드">›</button>' +
        '</div>' +
        '<div class="on-foot">' +
          '<div class="on-dots" id="orig-notice-dots" role="tablist" aria-label="이벤트 슬라이드">' +
            '<button type="button" class="on-dot active" data-dot="0" role="tab" aria-selected="true" aria-label="1. 주간 아레나"></button>' +
            '<button type="button" class="on-dot" data-dot="1" role="tab" aria-selected="false" aria-label="2. 성탄의 약속"></button>' +
            '<button type="button" class="on-dot" data-dot="2" role="tab" aria-selected="false" aria-label="3. 새해의 여명"></button>' +
          '</div>' +
          '<button type="button" class="on-hide" id="orig-notice-hide">오늘 하루 보지 않기</button>' +
        '</div>' +
      '</div>'
    );
  };

  O._bindNotice = function (m) {
    const root = m.querySelector('#orig-event-notice');
    if (!root) return;
    const track = m.querySelector('#orig-notice-track');
    const viewport = m.querySelector('#orig-notice-viewport');
    const prev = m.querySelector('#orig-notice-prev');
    const next = m.querySelector('#orig-notice-next');
    const dots = Array.prototype.slice.call(m.querySelectorAll('.on-dot'));
    const pager = m.querySelector('#orig-notice-pager');
    const st = { idx: Math.max(0, Math.min(2, O._noticeIdx || 0)), dragging: false, startX: 0, startY: 0, dx: 0, pid: null, horiz: false };
    O._notice = { root: root, track: track, viewport: viewport };

    function apply(animate) {
      if (track) {
        track.style.transition = (animate === false) ? 'none' : '';
        track.style.transform = 'translateX(' + (-st.idx * 100) + '%)';
      }
      root.dataset.slide = String(st.idx);
      dots.forEach(function (d, i) {
        const on = i === st.idx;
        d.classList.toggle('active', on);
        d.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      if (pager) pager.textContent = (st.idx + 1) + ' / 3';
      if (prev) prev.disabled = st.idx <= 0;
      if (next) next.disabled = st.idx >= 2;
      O._noticeIdx = st.idx;
    }
    function go(i) {
      const n = Math.max(0, Math.min(2, i));
      if (n === st.idx) return;
      st.idx = n; apply(true); clickSfx();
    }

    function endDrag(e) {
      if (!st.dragging) return;
      st.dragging = false;
      if (e && e.pointerId != null && st.pid != null && e.pointerId !== st.pid) return;
      const dx = st.dx;
      if (st.horiz && Math.abs(dx) >= 40) {
        st.idx = Math.max(0, Math.min(2, st.idx + (dx < 0 ? 1 : -1)));
      }
      st.horiz = false; st.dx = 0; st.pid = null;
      apply(true);
      if (Math.abs(dx) >= 40) clickSfx();
    }
    if (viewport) {
      viewport.addEventListener('pointerdown', function (e) {
        if (e.target && e.target.closest && e.target.closest('.on-arrow')) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        st.dragging = true; st.horiz = false; st.dx = 0;
        st.startX = e.clientX; st.startY = e.clientY; st.pid = e.pointerId;
      });
      viewport.addEventListener('pointermove', function (e) {
        if (!st.dragging || e.pointerId !== st.pid) return;
        const dx = e.clientX - st.startX, dy = e.clientY - st.startY;
        if (!st.horiz) {
          if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
          if (Math.abs(dx) <= Math.abs(dy)) { st.dragging = false; return; }
          st.horiz = true;
          /* 수평 드래그가 시작된 뒤에만 포인터를 캡처 — 탭(버튼 클릭)은 그대로 버튼으로 전달 */
          try { viewport.setPointerCapture(e.pointerId); } catch (err3) { }
        }
        st.dx = dx;
        if (track) {
          track.style.transition = 'none';
          track.style.transform = 'translateX(calc(' + (-st.idx * 100) + '% + ' + dx + 'px))';
        }
        if (e.cancelable) { try { e.preventDefault(); } catch (err2) { } }
      });
      viewport.addEventListener('pointerup', endDrag);
      viewport.addEventListener('pointercancel', endDrag);
    }

    dots.forEach(function (d) {
      d.onclick = function () { go(Number(d.dataset.dot) || 0); };
    });
    if (prev) prev.onclick = function () { if (st.idx > 0) go(st.idx - 1); };
    if (next) next.onclick = function () { if (st.idx < 2) go(st.idx + 1); };

    const closeBtn = m.querySelector('#orig-notice-close');
    if (closeBtn) closeBtn.onclick = function () { clickSfx(); O._stopNoticeTimer(); UI().closeModal(); };
    const hideBtn = m.querySelector('#orig-notice-hide');
    if (hideBtn) hideBtn.onclick = function () { clickSfx(); O.hideEventNoticeToday(); O._stopNoticeTimer(); UI().closeModal(); };

    /* 슬라이드 1 CTA — 모달 닫고 아레나 주간 전체 랭킹 탭으로 이동 */
    const arenaGo = m.querySelector('#orig-notice-arena-go');
    if (arenaGo) arenaGo.onclick = function () {
      clickSfx(); O._stopNoticeTimer(); O._notice = null; UI().closeModal();
      try { if (MD.Orig && MD.Orig.Arena && MD.Orig.Arena.setView) MD.Orig.Arena.setView('weekly'); } catch (err) { }
      UI().show('arena');
    };

    /* 슬라이드 2 CTA — 미수령: 지급 + 축하 모달 / 수령 완료: 카드 상세 */
    const xmasGo = m.querySelector('#orig-notice-xmas-go');
    if (xmasGo) xmasGo.onclick = function () {
      clickSfx();
      const C = Core();
      const claimed = !!(C && C.xmasGiftClaimed && C.xmasGiftClaimed());
      O._stopNoticeTimer(); O._notice = null;
      if (claimed) {
        UI().closeModal();
        if (MD.UI && MD.UI.showCardDetail) MD.UI.showCardDetail('l_christmas_promise', { curLv: 1 });
        return;
      }
      const res = (C && C.claimXmasGift) ? C.claimXmasGift() : { ok: false, error: 'no_api' };
      if (res && res.ok) {
        if (MD.Screens && MD.Screens.openXmasGift) MD.Screens.openXmasGift(res);
        else if (MD.UI && MD.UI.toast) MD.UI.toast('🎄 특별 신화 카드 「성탄의 약속」을 받았습니다');
      } else {
        if (MD.UI && MD.UI.toast) MD.UI.toast(res && res.error === 'already' ? '🎄 성탄의 약속은 이미 받았습니다' : '🎄 이벤트 카드를 받을 수 없습니다');
        UI().closeModal();
      }
      try { O.renderLobby(); } catch (err2) { }
    };

    /* 슬라이드 3 CTA — 미수령: 지급 + 축하 모달 / 수령 완료: 카드 상세 */
    const nyGo = m.querySelector('#orig-notice-newyear-go');
    if (nyGo) nyGo.onclick = function () {
      clickSfx();
      const C = Core();
      const claimed = !!(C && C.newyearGiftClaimed && C.newyearGiftClaimed());
      O._stopNoticeTimer(); O._notice = null;
      if (claimed) {
        UI().closeModal();
        if (MD.UI && MD.UI.showCardDetail) MD.UI.showCardDetail('l_newyear_dawn', { curLv: 1 });
        return;
      }
      const res = (C && C.claimNewyearGift) ? C.claimNewyearGift() : { ok: false, error: 'no_api' };
      if (res && res.ok) {
        if (MD.Screens && MD.Screens.openNewyearGift) MD.Screens.openNewyearGift(res);
        else if (MD.UI && MD.UI.toast) MD.UI.toast('🌅 특별 신화 카드 「새해의 여명」을 받았습니다');
      } else {
        if (MD.UI && MD.UI.toast) MD.UI.toast(res && res.error === 'already' ? '🌅 새해의 여명은 이미 받았습니다' : '🌅 이벤트 카드를 받을 수 없습니다');
        UI().closeModal();
      }
      try { O.renderLobby(); } catch (err2) { }
    };

    apply(false);
    O._startNoticeTimer();
  };

  O.openEventNotice = function (opts) {
    opts = opts || {};
    const UIx = UI();
    if (!UIx || !UIx.modal) return null;
    if (UIx.modalLock) return null;
    O._stopNoticeTimer();
    O._noticeIdx = Math.max(0, Math.min(2, opts.slide || 0));
    return UIx.modal(O.noticeHTML(), {
      cls: 'event-notice-modal', noClose: true,
      onClose: function () { O._stopNoticeTimer(); O._notice = null; },
      onMount: function (m) { O._bindNotice(m); }
    });
  };

  /* 로비 첫 진입 1회 자동 표시 — 오늘 하루 보지 않기(md_event_notice_hide_date = 오늘 KST)면 건너뜀 */
  O.maybeShowEventNotice = function () {
    if (O._noticeAutoDone) return false;
    if (O.eventNoticeHiddenToday()) { O._noticeAutoDone = true; return false; }
    const UIx = UI();
    if (!UIx || !UIx.modal) return false;
    if (UIx.modalLock || UIx.modalOpen()) return false;   /* 닉네임 입력 게이트 등 다른 모달이 먼저 */
    if (document.getElementById('orig-event-notice')) return false;
    O._noticeAutoDone = true;
    O.openEventNotice({ slide: 0 });
    return true;
  };

  O.renderLobby = function (el) {
    el = el || document.getElementById('screen-lobby');
    if (!el) return;
    const C = Core();
    const lv = (C && C.level) ? C.level() : 1;
    const exp = Math.max(0, Number(C && C.me && C.me.exp) || 0);
    const expIn = exp % 100;
    const expPct = Math.max(0, Math.min(100, expIn));
    const w = (C && C.wallet) || { gold: 0, gems: 0, starlight: 0 };
    const isGM = !!(C && C.isOwner && C.isOwner());
    /* v48: 원작 스태미나 — max = 58 + Lv×2 · 5분마다 +1 · 보석 7개 즉시 충전 · GM ∞ */
    const stInfo = (O.Stamina && O.Stamina.info) ? O.Stamina.info() : null;
    const stMax = stInfo ? stInfo.max : (58 + lv * 2);
    const stInf = stInfo ? stInfo.unlimited : isGM;
    const stCur = stInfo ? stInfo.cur : stMax;
    const stTxt = stInf ? '∞' : (stCur + '/' + stMax);
    const stPct = stInf ? 100 : Math.round((stInfo ? stInfo.ratio : 1) * 100);
    const stSub = stInf ? 'GM 무제한' : (stCur >= stMax ? '가득 참' : ('+1 · ' + O.Stamina.fmtMs(stInfo.nextInMs)));
    const stNextMs = stInfo ? (stInfo.nextInMs || 0) : 0;
    const g1Clr = (MD.Orig.G1 && MD.Orig.G1.cleared) ? MD.Orig.G1.cleared().length : 0;
    const g2Clr = (MD.Orig.G2 && MD.Orig.G2.cleared) ? MD.Orig.G2.cleared().length : 0;
    const attSt = (C && C.attendanceState) ? C.attendanceState() : { day: 0 };
    const mlist = (C && C.missionList) ? C.missionList() : [];
    const claimable = mlist.filter(function (m) { return !m.claimed && m.progress >= m.goal; }).length;
    const cleared = (C && C.visibleStoryCleared) ? C.visibleStoryCleared() : 0;
    const total = (C && C.visibleStoryTotal) ? C.visibleStoryTotal() : 0;
    const coll = (C && C.collectionCount) ? C.collectionCount() : 0;
    const name = (C && C.me && C.me.name) || '모험가';
    const rating = (C && C.me && C.me.rating) || 0;

    /* G1 시즌 배너 배경 — 실제 보유/대표 보스 카드 아트 (없으면 로비 배경) */
    const heroCard = (MD.CARD && MD.CARD['d_demon_parka']) ? MD.CARD['d_demon_parka'] : (MD.CARDS.find(function (c) { return c.rarity === 'boss'; }) || MD.CARDS[0]);
    const heroArt = heroCard ? MD.Art.cardUrl(heroCard.id) : MD.Art.url('assets/bg/bg_lobby.webp');
    const heroPath = heroCard ? (heroCard.art || ('assets/cards/' + heroCard.id + '.webp')) : 'assets/bg/bg_lobby.webp';
    const lobbyBg = MD.Art.url('assets/bg/bg_lobby.webp');

    const featured = pickFeatured();
    const featHTML = featured.map(function (c) {
      const rar = MD.RARITY[c.rarity] || MD.RARITY.common;
      const at = MD.ATTRS[c.attr] || { name: c.attr };
      const cost = (c.lv && c.lv[0] && c.lv[0].cost != null) ? ('코스트 ' + c.lv[0].cost) : (c.type === 'spell' ? '주문' : '크리처');
      return '<button type="button" class="orig-feature" data-feature="' + esc(c.id) + '" aria-label="' + esc(c.name) + ' 카드 상세">' +
        '<span class="orig-feature-img"><img src="' + MD.Art.cardUrl(c.id) + '" data-art-path="' + esc(c.art || ('assets/cards/' + c.id + '.webp')) + '" alt="' + esc(c.name) + '">' +
        '<span class="orig-feature-rar" style="background:' + rar.color + '">' + esc(rar.name) + '</span></span>' +
        '<span class="orig-feature-body"><b class="orig-feature-name">' + esc(c.name) + '</b>' +
        '<span class="orig-feature-sub">' + esc(at.name) + ' · ' + esc(cost) + '</span></span>' +
        '</button>';
    }).join('');

    const ticker = '카드 ' + MD.CARDS.length + ' / 1,000장 · 오늘도 듀얼! · 출석 ' + attSt.day + '/31' + (claimable ? ' · 받을 일일 미션 ' + claimable + '개' : '') + ' · 도감 ' + coll + '/' + MD.CARDS.length;
    /* v66: 🎄 2026 크리스마스 이벤트 — 아직 안 받았으면 금박·레드 배너, 수령 후엔 컴팩트 수령 완료 칩 */
    /* v77: 🌅 2027 신년 이벤트 — 크리스마스와 나란히 2단 이벤트 스트립(393×793 + safe 59/34 로비 한 화면 수납 유지) */
    const xmasClaimed = !!(C && C.xmasGiftClaimed && C.xmasGiftClaimed());
    const newyearClaimed = !!(C && C.newyearGiftClaimed && C.newyearGiftClaimed());
    const xmasBannerHTML = xmasClaimed
      ? '<button type="button" class="orig-xmas-done orig-ev-card" id="orig-xmas-done" title="성탄의 약속 카드 상세 보기" aria-label="2026 크리스마스 이벤트 · 「성탄의 약속」 수령 완료 — 카드 보기"><span class="oev-ico">🎄</span><span class="oev-body"><span class="oev-kicker">2026 크리스마스 이벤트</span><span class="oev-row"><span class="oev-title">「성탄의 약속」 수령 완료</span></span></span></button>'
      : '<button type="button" class="orig-xmas-banner orig-ev-card" id="orig-xmas-banner" aria-label="2026 크리스마스 이벤트 · 특별 신화 「성탄의 약속」 받기"><span class="oev-ico">🎄</span><span class="oev-body"><span class="oev-kicker">2026 크리스마스 이벤트</span><span class="oev-row"><span class="oev-title">「성탄의 약속」</span><span class="oev-go">받기 ▶</span></span></span></button>';
    const newyearBannerHTML = newyearClaimed
      ? '<button type="button" class="orig-newyear-done orig-ev-card" id="orig-newyear-done" title="새해의 여명 카드 상세 보기" aria-label="2027 신년 이벤트 · 「새해의 여명」 수령 완료 — 카드 보기"><span class="oev-ico">🌅</span><span class="oev-body"><span class="oev-kicker">2027 신년 이벤트</span><span class="oev-row"><span class="oev-title">「새해의 여명」 수령 완료</span></span></span></button>'
      : '<button type="button" class="orig-newyear-banner orig-ev-card" id="orig-newyear-banner" aria-label="2027 신년 이벤트 · 특별 신화 「새해의 여명」 받기"><span class="oev-ico">🌅</span><span class="oev-body"><span class="oev-kicker">2027 신년 이벤트</span><span class="oev-row"><span class="oev-title">「새해의 여명」</span><span class="oev-go">받기 ▶</span></span></span></button>';
    const eventStripHTML = '<div class="orig-event-strip" id="orig-event-strip">' + xmasBannerHTML + newyearBannerHTML + '</div>';

    el.innerHTML =
      '<div class="orig-lobby" id="orig-lobby">' +
        '<section class="orig-hero">' +
          '<div class="orig-hero-bg" style="background-image:url(\'' + lobbyBg + '\')"></div>' +
          '<header class="orig-topbar" id="orig-topbar" aria-label="상태 바">' +
            '<div class="orig-tb-row">' +
              '<button type="button" class="orig-avatar" id="orig-profile-btn" aria-label="프로필 열기 — 급수 Lv.' + lv + '" title="프로필">' +
                '<img id="orig-avatar-img" src="' + C.avatarUrl() + '" data-art-path="' + esc(C.avatarImgPath()) + '" alt="프로필 사진">' +
                '<span class="orig-lv-badge" id="orig-lv-badge" aria-label="급수 ' + lv + '">' + lv + '</span>' +
              '</button>' +
              '<div class="orig-id"><div class="orig-name-row">' +
                '<span class="orig-name" id="orig-name">' + esc(name) + '</span>' +
                '<span class="orig-rank" id="orig-rank">급수 Lv.' + lv + '</span>' +
                '<span class="orig-rating" id="orig-rating">🏆 ' + fmt(rating) + '</span>' +
              '</div>' +
              (function () { const at = (O.Arena && O.Arena.activeTitle) ? O.Arena.activeTitle() : null; return at ? '<span class="orig-arena-title-badge t-' + at.id + '" id="orig-arena-title">' + esc(at.label) + '</span>' : ''; })() +
              '</div>' +
              '<button type="button" class="orig-menu-btn" id="orig-menu-btn" aria-label="메뉴 열기" title="메뉴">☰</button>' +
            '</div>' +
            '<div class="orig-tb-row orig-tb-sub">' +
              '<div class="orig-exp" id="orig-exp" data-exp="' + exp + '" data-exp-pct="' + expPct + '" title="경험치 ' + exp + ' · 다음 급수까지 ' + (100 - expIn) + '">' +
                '<div class="orig-exp-top"><span>EXP</span><b>' + expIn + '/100</b></div>' +
                '<div class="orig-exp-track"><i style="width:' + expPct + '%"></i></div>' +
              '</div>' +
              '<button type="button" class="orig-stamina" id="orig-stamina" data-stamina="' + (stInf ? 'inf' : (stCur + '/' + stMax)) + '" data-gm="' + (stInf ? '1' : '0') + '" data-next-ms="' + stNextMs + '" title="스태미나 ' + (stInf ? '∞ (GM)' : (stCur + '/' + stMax)) + ' — 탭하면 보석 7개로 즉시 충전">' +
                '<span class="orig-stamina-bar"><i id="orig-stamina-fill" style="width:' + stPct + '%"></i><span id="orig-stamina-txt">⚡ ' + stTxt + '</span></span>' +
                '<span class="orig-stamina-sub" id="orig-stamina-next">' + esc(stSub) + '</span>' +
              '</button>' +
              '<div class="orig-wallet" id="orig-wallet">' +
                '<span class="orig-coin gold" data-coin="gold" title="골드"><span class="ci">G</span>' + fmt(w.gold) + '</span>' +
                '<span class="orig-coin gem" data-coin="gems" title="보석"><span class="ci">◆</span>' + fmt(w.gems) + '</span>' +
                '<span class="orig-coin star" data-coin="starlight" title="별빛 (티켓 재화)"><span class="ci">✦</span>' + fmt(w.starlight) + '</span>' +
              '</div>' +
            '</div>' +
          '</header>' +
          '<button type="button" class="orig-season" id="orig-season-banner" aria-label="G1 파르카의 제왕 — 스토리 시작">' +
            '<img class="orig-season-art" src="' + heroArt + '" data-art-path="' + esc(heroPath) + '" alt="G1 파르카의 제왕">' +
            '<span class="orig-season-shade"></span>' +
            '<span class="orig-season-txt">' +
              '<span class="orig-season-g">G1</span>' +
              '<span class="orig-season-title">파르카의 제왕</span>' +
              '<span class="orig-season-sub">G1 ' + g1Clr + '/20 · G2 ' + g2Clr + '/20 · 에린 연대기 ' + cleared + '/' + total + ' · 퀘스트 ▶</span>' +
            '</span>' +
            '<span class="orig-season-go">입장 ▶</span>' +
          '</button>' +
        '</section>' +
        '<section class="orig-paper">' +
          '<div class="orig-paper-inner">' +
            '<div class="orig-ticker" id="orig-ticker"><span class="orig-ticker-tag">공지</span><span class="orig-ticker-track">' + esc(ticker) + '</span>' +
              /* v79: 📢 이벤트 통합 슬라이드 공지 재오픈 버튼 — 티커(28px) 안에 넣어 로비 높이 변화 0px */
              '<button type="button" class="orig-notice-reopen" id="orig-notice-btn" aria-label="이벤트 공지 다시 보기" title="이벤트 공지 다시 보기">📢 이벤트</button></div>' +
            eventStripHTML +
            '<button type="button" class="orig-event" id="orig-event-banner">' +
              '<span class="oe-tag">이벤트</span>' +
              '<span class="oe-txt">일일 미션 · 31일 출석 보상' + (claimable ? ' — 받을 보상 ' + claimable + '개!' : ' — 매일 보상을 챙기세요!') + '</span>' +
              '<span class="oe-go">▶</span>' +
            '</button>' +
            '<div class="orig-sec-head">' +
              '<span class="orig-sec-title">추천 · 화제 카드</span>' +
              '<button type="button" class="orig-sec-more" id="orig-shop-link">상점 ▶</button>' +
            '</div>' +
            '<div class="orig-featured" id="orig-featured">' + featHTML + '</div>' +
            /* v68: 로비 메인 3버튼(퀘스트 · 아레나 · 소울링크) 제거 — 하단 고정 5탭과 중복되어 가려지던 문제 해소 */
            '<div class="orig-quick">' +
              '<button type="button" class="orig-btn orig-btn-blue" id="orig-quick-btn">⚔ 빠른 대전</button>' +
              '<button type="button" class="orig-btn orig-btn-gray" id="orig-rental-btn">🎴 렌탈 랜덤덱</button>' +
            '</div>' +
          '</div>' +
        '</section>' +
      '</div>';

    const q = function (sel) { return el.querySelector(sel); };
    const bind = function (id, fn) { const b = q('#' + id); if (b) b.onclick = fn; };

    bind('orig-profile-btn', function () { clickSfx(); UI().show('profile'); });
    bind('orig-stamina', function () { clickSfx(); if (O.Quest && O.Quest.openStaminaModal) O.Quest.openStaminaModal(); });
    bind('orig-menu-btn', function () { clickSfx(); O.openSheet(); });
    bind('orig-season-banner', function () { clickSfx(); UI().show('story'); });
    bind('orig-event-banner', function () { clickSfx(); UI().show('missions'); });
    /* v79: 📢 이벤트 통합 슬라이드 공지 재오픈 */
    bind('orig-notice-btn', function () { clickSfx(); O.openEventNotice({ slide: 0 }); });
    /* v66: 🎄 2026 크리스마스 이벤트 — 배너 클릭 시 1장 수령 + 축하 모달 → 로비 재렌더(수령 완료 칩으로 축소) */
    bind('orig-xmas-banner', function () {
      clickSfx();
      const res = (C && C.claimXmasGift) ? C.claimXmasGift() : { ok: false, error: 'no_api' };
      if (res && res.ok) {
        if (MD.Screens && MD.Screens.openXmasGift) MD.Screens.openXmasGift(res);
        else if (MD.UI && MD.UI.toast) MD.UI.toast('🎄 특별 신화 카드 「성탄의 약속」을 받았습니다');
      } else if (MD.UI && MD.UI.toast) {
        MD.UI.toast(res && res.error === 'already' ? '🎄 성탄의 약속은 이미 받았습니다' : '🎄 이벤트 카드를 받을 수 없습니다');
      }
      O.renderLobby(el);
    });
    bind('orig-xmas-done', function () { clickSfx(); if (MD.UI && MD.UI.showCardDetail) MD.UI.showCardDetail('l_christmas_promise', { curLv: 1 }); });
    /* v77: 🌅 2027 신년 이벤트 — 배너 클릭 시 1장 수령 + 축하 모달 → 로비 재렌더(수령 완료 칩으로 축소) */
    bind('orig-newyear-banner', function () {
      clickSfx();
      const res = (C && C.claimNewyearGift) ? C.claimNewyearGift() : { ok: false, error: 'no_api' };
      if (res && res.ok) {
        if (MD.Screens && MD.Screens.openNewyearGift) MD.Screens.openNewyearGift(res);
        else if (MD.UI && MD.UI.toast) MD.UI.toast('🌅 특별 신화 카드 「새해의 여명」을 받았습니다');
      } else if (MD.UI && MD.UI.toast) {
        MD.UI.toast(res && res.error === 'already' ? '🌅 새해의 여명은 이미 받았습니다' : '🌅 이벤트 카드를 받을 수 없습니다');
      }
      O.renderLobby(el);
    });
    bind('orig-newyear-done', function () { clickSfx(); if (MD.UI && MD.UI.showCardDetail) MD.UI.showCardDetail('l_newyear_dawn', { curLv: 1 }); });
    bind('orig-shop-link', function () { clickSfx(); UI().show('shop'); });
    bind('orig-quick-btn', function () { clickSfx(); if (MD.Screens && MD.Screens.openQuickModal) MD.Screens.openQuickModal(); });
    bind('orig-rental-btn', function () { clickSfx(); O.openRentalModal(); });
    el.querySelectorAll('[data-feature]').forEach(function (b) {
      b.onclick = function () {
        clickSfx();
        const id = b.dataset.feature;
        if (MD.UI && MD.UI.showCardDetail) MD.UI.showCardDetail(id, { curLv: 1 });
      };
    });

    /* v79: 📢 이벤트 통합 슬라이드 공지 — 이번 페이지 첫 로비 진입에 1회 자동 표시 */
    if (!O._noticeAutoDone && !O._noticeAutoTimer) {
      O._noticeAutoTimer = setTimeout(function () {
        O._noticeAutoTimer = null;
        try { O.maybeShowEventNotice(); } catch (e) { }
      }, 380);
    }

    const ch = O.ensureChrome();
    if (ch) {
      const app = document.getElementById('app');
      if (app && (UI().current || 'lobby') !== 'battle') { app.classList.add('orig-tabs-on'); ch.tabbar.classList.remove('hidden'); }
      O.syncTabbar('lobby');
    }
  };

  /* ---------------- 렌탈 랜덤덱 (원작 로비의 「レンタルランダムデッキ」) ----------------
     · 내 덱/보유 카드는 건드리지 않고, 보유 카드에서 무작위 12장(최대 3속성)을 빌려 즉시 대전
     · 모든 카드는 MD.CARD 에서만 읽는다(데이터 변경 0) */
  O._rentalDiff = 'beginner';

  O.rollRentalDeck = function () {
    const C = Core();
    const base = MD.CARDS.filter(function (c) {
      return !c.storyOnly && !c.attendanceOnly && !c.forgeOnly && !c.eventOnly && !c.arenaOnly && !c.endgameOnly && !(C && C.isCardMasked && C.isCardMasked(c.id, c));
    });
    const owned = base.filter(function (c) { return C && C.hasCard && C.hasCard(c.id); });
    const pool = owned.length >= 12 ? owned : base;
    const sh = pool.slice();
    for (let i = sh.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = sh[i]; sh[i] = sh[j]; sh[j] = t; }
    const attrs = {}; const out = [];
    for (let i = 0; i < sh.length && out.length < 12; i++) {
      const c = sh[i];
      if (attrs[c.attr] || Object.keys(attrs).length < 3) { attrs[c.attr] = 1; out.push(c); }
    }
    for (let i = 0; i < sh.length && out.length < 12; i++) { if (out.indexOf(sh[i]) < 0) out.push(sh[i]); }
    let cards = out.slice(0, 12).map(function (c) { return c.id; });
    let errs = [];
    try { errs = (C && C.validateDeck) ? C.validateDeck(cards) : []; } catch (e) { errs = []; }
    if (errs.length) {
      const pre = MD.PRESETS[Math.floor(Math.random() * MD.PRESETS.length)];
      cards = pre.cards.slice();
      Object.keys(attrs).forEach(function (k) { delete attrs[k]; });
      cards.forEach(function (id) { const c = MD.CARD[id]; if (c) attrs[c.attr] = 1; });
    }
    return { cards: cards, name: '렌탈 랜덤덱', attrs: Object.keys(attrs) };
  };

  O.openRentalModal = function () {
    if (!MD.UI || !MD.UI.modal) return;
    const rental = O.rollRentalDeck();
    const grid = rental.cards.map(function (id) {
      const c = MD.CARD[id]; if (!c) return '';
      return '<div class="orig-rental-card"><img src="' + MD.Art.cardUrl(id) + '" data-art-path="' + esc(c.art || ('assets/cards/' + id + '.webp')) + '" alt="' + esc(c.name) + '"><b>' + esc(c.name) + '</b></div>';
    }).join('');
    const diffs = (MD.QUICK_MODES || []).map(function (m) {
      const on = O._rentalDiff === m.id;
      return '<button type="button" class="orig-diff-btn' + (on ? ' active' : '') + '" data-rental-diff="' + m.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(m.name) + '</button>';
    }).join('');
    MD.UI.modal(
      '<h3>🎴 렌탈 랜덤덱</h3>' +
      '<div class="orig-rental-meta">보유 카드에서 무작위로 <b>12장</b>(최대 3속성)을 빌려 즉시 대전합니다. 내 덱과 보유 카드는 그대로 유지됩니다.</div>' +
      '<div class="orig-rental-grid" id="orig-rental-grid">' + grid + '</div>' +
      '<div class="orig-rental-meta">난이도</div>' +
      '<div class="orig-diff-row" id="orig-rental-diffs">' + diffs + '</div>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" id="orig-rental-reroll">🔄 다시 뽑기</button><button type="button" class="btn" id="orig-rental-start">⚔ 이 덱으로 대전</button></div>',
      { cls: 'orig-rental-modal', onMount: function (m) {
        m.querySelectorAll('[data-rental-diff]').forEach(function (b) {
          b.onclick = function () {
            O._rentalDiff = b.dataset.rentalDiff;
            m.querySelectorAll('[data-rental-diff]').forEach(function (x) {
              const on = x === b;
              x.classList.toggle('active', on);
              x.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
          };
        });
        const rr = m.querySelector('#orig-rental-reroll');
        if (rr) rr.onclick = function () { clickSfx(); O.openRentalModal(); };
        const st = m.querySelector('#orig-rental-start');
        if (st) st.onclick = function () { clickSfx(); MD.UI.closeModal(); O.startRentalBattle(rental.cards, O._rentalDiff); };
      } }
    );
  };

  O.startRentalBattle = function (cards, diffId) {
    const C = Core();
    const S = MD.Screens;
    const E = MD.Engine;
    const modes = MD.QUICK_MODES || [];
    const mode = modes.find(function (m) { return m.id === diffId; }) || modes[0];
    diffId = mode.id;
    let errs = [];
    try { errs = C.validateDeck(cards); } catch (e) { errs = []; }
    if (errs.length) { if (MD.UI.toast) MD.UI.toast(errs[0]); return; }
    const rnd = function (n) { return Math.floor(Math.random() * n); };
    let aiDeck;
    if (diffId === 'beginner') aiDeck = MD.AI_DECKS.beginner[0];
    else if (diffId === 'intermediate') aiDeck = MD.AI_DECKS.intermediate[rnd(MD.AI_DECKS.intermediate.length)];
    else aiDeck = MD.AI_DECKS.master[rnd(MD.AI_DECKS.master.length)];
    const state = E.newGame({
      seed: rnd(1e9) + 1, mode: 'quick',
      meta: { dayEffect: O.metaDayEffect('quick') },
      p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: cards.slice(), deckName: '렌탈 랜덤덱', heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
      p1: { uid: 'ai', name: aiDeck.name, heroImg: 'assets/bg/portraits/boss' + (1 + rnd(6)) + '.webp', heroName: 'AI', deck: aiDeck.cards, deckName: aiDeck.name, isAI: true, ai: diffId, heroSkin: C.heroSkinForDeck(aiDeck.cards) }
    });
    MD.Battle.start({
      state: state, myIdx: 0, mode: 'quick',
      meta: { difficulty: diffId, aiLevel: diffId, reward: mode.reward, modeName: mode.name, deckRef: 'rental', deckCards: cards.slice(), dayEffect: O.metaDayEffect('quick') },
      onFinish: function (win, s) {
        if (S && S.finishBattle) S.finishBattle('quick', win, s, { diffId: diffId, reward: mode.reward, modeName: mode.name, deckRef: 'rental', deckCards: cards.slice() });
      },
      onForfeit: function () { }
    });
  };

  /* ============================================================
     v94: 🤖 GM 연속 자동 (MD.Orig.AutoContinue) — 승리 시 다음 단계로 자동 진행
     v96: 전체 PvE 모드 확대 적용 + 결과 오버레이 잔존 버그 근본 수정
     · 대상(전체 PvE): 🗼 무한의 탑 · ⚔️ 에린 로그라이크 원정 · 🏆 주간 제약 챌린지 · 👹 주간 거대 보스 ·
       G1/G2/G3·G4 · 클래식 스토리 · ⚡ 빠른 대전(렌탈 포함) · 🏆 아레나(뉴비·루키·베테랑·드래프트·클래식·특훈) ·
       🎲 랜덤 드래프트 챌린지 · 📅 오늘의 미션 (PvP — 친구 대전·소울링크·PvP 아레나 — 는 제외)
     · 관리자(owner) && GM 자동 전투 ON && 연속 자동 설정(localStorage md_gm_auto_continue, 기본 '1') 일 때만 예약
     · 예약 시 결과 오버레이/유물 모달 안에 카운트다운 바(#gm-auto-continue-bar) + ⏸ 자동 정지 버튼(#gm-auto-continue-stop)
     · ⏸ 누르거나 결과 버튼을 직접 누르거나 화면을 이탈하면 즉시 타이머 취소
     · v96 근본 수정: 타이머가 발동해 run() 을 실행하기 직전에 반드시 Packs.hideResult() 로 이전 결과 오버레이를 닫는다.
       (v94는 다음 전투를 시작해도 #result-overlay 가 그대로 남아 GM 자동 전투 루프가 '결과창 열림'으로 판단해 멈췄음)
     ============================================================ */
  O.AutoContinue = (function () {
    const KEY = 'md_gm_auto_continue';
    const st = { timer: null, tick: null, barEl: null, deadline: 0, active: false, run: null, mode: '', label: '' };
    function isOwner() { try { return !!(MD.Core && MD.Core.isOwner && MD.Core.isOwner()); } catch (e) { return false; } }
    function gmOn() { try { return !!(MD.Core && MD.Core.gmAutoBattleEnabled && MD.Core.gmAutoBattleEnabled()); } catch (e) { return false; } }
    function prefOn() { try { return (MD.Store && MD.Store.get) ? (String(MD.Store.get(KEY, '1')) !== '0') : true; } catch (e) { return true; } }
    function setPref(on) { try { if (MD.Store && MD.Store.set) MD.Store.set(KEY, on ? '1' : '0'); } catch (e) { } }
    function isAvailable() { return isOwner() && gmOn(); }
    function isOn() { return isAvailable() && prefOn(); }
    function emitChange(detail) { try { window.dispatchEvent(new CustomEvent('md-gm-auto-continue-change', { detail: detail || { on: isOn() } })); } catch (e) { } }
    function removeBar() { if (st.barEl && st.barEl.parentNode) st.barEl.parentNode.removeChild(st.barEl); st.barEl = null; }
    function cancel(reason) {
      if (st.timer) { clearTimeout(st.timer); st.timer = null; }
      if (st.tick) { clearInterval(st.tick); st.tick = null; }
      const wasActive = st.active;
      st.active = false; st.run = null; st.deadline = 0;
      removeBar();
      if (wasActive) emitChange({ on: isOn(), stopped: true, reason: reason || '' });
      return wasActive;
    }
    function toggle(force) {
      if (!isOwner()) return false;
      const on = (force == null) ? !isOn() : !!force;
      if (on && !gmOn()) { try { MD.Core.setGmAutoBattle(true); } catch (e) { } }
      setPref(on);
      if (!on) cancel('user');
      emitChange({ on: isOn() });
      return isOn();
    }
    function fmtSec(ms) { return (Math.max(0, ms) / 1000).toFixed(1); }
    /* 예약: opts { mode, label, delay, host, run } — host(없으면 #result-overlay) 안에 카운트다운 바를 띄운다 */
    function schedule(opts) {
      opts = opts || {};
      if (!isOn()) return false;
      cancel('replace');
      const host = opts.host || document.getElementById('result-overlay');
      if (!host) return false;
      st.mode = opts.mode || '';
      st.label = opts.label || '다음 단계 진행';
      st.run = (typeof opts.run === 'function') ? opts.run : null;
      const delay = Math.max(200, Number(opts.delay) || 1500);
      const barEl = document.createElement('div');
      barEl.className = 'gm-ac-bar active';
      barEl.id = 'gm-auto-continue-bar';
      barEl.dataset.active = '1'; barEl.dataset.mode = st.mode;
      barEl.dataset.deadline = String(Date.now() + delay);
      barEl.innerHTML = '<span class="gac-ico">🔁</span><span class="gac-txt">연속 자동 — <b class="gac-sec">1.5</b>초 후 ' + esc(st.label) + '</span><button type="button" class="gac-stop" id="gm-auto-continue-stop">⏸ 자동 정지</button>';
      host.appendChild(barEl);
      st.barEl = barEl;
      st.deadline = Date.now() + delay;
      st.active = true;
      const secEl = barEl.querySelector('.gac-sec');
      const refresh = function () { const rem = Math.max(0, st.deadline - Date.now()); if (secEl) secEl.textContent = fmtSec(rem); };
      refresh();
      st.tick = setInterval(refresh, 100);
      st.timer = setTimeout(function () {
        if (st.tick) { clearInterval(st.tick); st.tick = null; }
        st.timer = null;
        const run = st.run; st.active = false; st.run = null;
        removeBar();
        emitChange({ on: isOn(), fired: true, mode: st.mode });
        /* v96 근본 수정: run() 직전에 이전 결과 오버레이(VICTORY/DEFEAT · z-index 240)를 반드시 닫는다.
           이 오버레이가 남아 있으면 새 전투가 뒤에서 시작돼도 GM 자동 전투 루프(gmAutoModalOpen→Packs.resultOpen)가
           '결과창 열림'으로 보고 첫 행동을 시작하지 않아 탑에서 자동으로 안 넘어가는 것처럼 멈춘다. */
        try { if (MD.Packs && MD.Packs.hideResult && MD.Packs.resultOpen && MD.Packs.resultOpen()) MD.Packs.hideResult(); } catch (e0) { }
        if (!run) return;
        let res;
        try { res = run(); } catch (e) { console.error('AutoContinue run error', e); res = false; }
        /* v96: 다음 단계 시작이 실패하면 남아 있을 수 있는 결과 오버레이를 안전하게 정리 */
        if (res === false) {
          try { if (MD.Packs && MD.Packs.hideResult && MD.Packs.resultOpen && MD.Packs.resultOpen()) MD.Packs.hideResult(); } catch (e1) { }
          try { if (MD.UI && MD.UI.toast) MD.UI.toast('⏸ 연속 자동 정지 — 다음 단계로 진행할 수 없습니다', 3000); } catch (e2) { }
        }
      }, delay);
      /* ⏸ 자동 정지 — 누르는 즉시 타이머 취소 */
      const stopBtn = barEl.querySelector('.gac-stop');
      if (stopBtn) stopBtn.onclick = function (ev) {
        if (ev) ev.stopPropagation();
        try { if (MD.Audio && MD.Audio.click) MD.Audio.click(); } catch (e) { }
        toggle(false);
        try { if (MD.UI && MD.UI.toast) MD.UI.toast('⏸ 연속 자동 정지 — 예약된 자동 진행을 취소했습니다', 2600); } catch (e) { }
      };
      return true;
    }
    /* 패배/완주로 더 진행할 단계가 없을 때 — 예약 취소 + 최종 결과 안내 토스트 */
    function stopWithToast(msg) {
      const show = isOn();
      cancel('finish');
      if (show && msg) { try { if (MD.UI && MD.UI.toast) MD.UI.toast(msg, 3600); } catch (e) { } }
      return true;
    }
    return {
      KEY: KEY, isOwner: isOwner, isAvailable: isAvailable, isOn: isOn, prefOn: prefOn, setPref: setPref,
      toggle: toggle, cancel: cancel, schedule: schedule, stopWithToast: stopWithToast,
      status: function () { return { active: st.active, mode: st.mode, deadline: st.deadline, on: isOn(), hasBar: !!st.barEl }; }
    };
  })();
})(window.MD);
