/* ============================================================
   마비노기 듀얼: 에린 아레나 — v50 원작 소셜·경제 (orig-social.js)
   ------------------------------------------------------------
   Phase 5 — 원작 「마비노기 듀얼」(2015) 소셜·경제 리뉴얼:
     1) MD.Orig.Soul — 소울링크 허브 (pvp 탭)
        🤝 친선전   : 내 덱을 비동기 링크 코드(MDSL1.…)로 발급 → 친구 코드 입력 → 그림자 대전
        🏅 승단전   : 월간 시즌 · 승리 왕관 1~2개 · 단별 2~5승 승급 (1단~10단) · 비동기 링크 코드 대전
        🔄 카드 트레이드 : 내 보유 카드 선택 → 트레이드 코드(MDTD1.…) 발급(−1 내구도) / 친구 코드 입력 수령
        🏪 개인상점 코드 : 💎10 · 3일 유효 · 판매장 코드(MDSH1.…) 발급 · 등록 카드 · 수수료 일반 10% / 특별 20%
        🎮 클래식 PvP : 기존 실시간 방 코드·랭킹·공유 덱(Screens.renderPvp) 그대로 보존
     2) MD.Orig.Durability — 카드 내구도 4/4 (md_orig_dur)
        · 트레이드 1회마다 −1 · 0/4 = 「낡음」 거래 잠금 · 도감(바인더) 배지 · 🔨 퍼거스 수리(보석으로 4/4 복구)
        · 🐱 고양이 상인 — 잉여/중복 보유 카드를 골드로 매입
     3) MD.Orig.Shop — 카드샵 도구 스트립(퍼거스 수리 · 고양이 상인 · 개인상점 코드) + 개인상점 코드 뷰
   ------------------------------------------------------------
   · data.js · engine.js · battle.js · core.js 는 수정하지 않는다(읽기 전용).
   · 신규 DOM/CSS 는 모두 .orig- / #orig- 접두사. 저장 키: md_orig_dur · md_orig_soul_state · md_orig_shop_state.
   ============================================================ */
(function (MD) {
  'use strict';
  const O = MD.Orig = MD.Orig || {};
  O.VERSION = 'v110';

  const Core = () => MD.Core;
  const UI = () => MD.UI;
  const Store = () => MD.Store;
  const esc = (s) => (MD.UI && MD.UI.esc) ? MD.UI.esc(s) : String(s == null ? '' : s);
  const fmt = (n) => (Number(n) || 0).toLocaleString('ko-KR');
  function clickSfx() { try { const a = MD.Audio; if (a) { if (a.unlock) a.unlock(); if (a.click) a.click(); } } catch (e) { } }
  function toast(msg, ms) { try { if (MD.UI && MD.UI.toast) MD.UI.toast(msg, ms); } catch (e) { } }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function uidShort() { return Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36); }
  function kstDate(now) { const ms = (now == null) ? Date.now() : now; return new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10); }
  function kstMonth(now) { return kstDate(now).slice(0, 7); }
  function safeGet(key, dflt) { let v = null; try { v = Store().get(key, null); } catch (e) { v = null; } if (v == null) return dflt; if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { return dflt; } } return v; }
  function safeSet(key, val) { try { Store().set(key, val); } catch (e) { } }

  /* ---------------- Base64url (UTF-8 안전) 코드 코덱 ---------------- */
  function b64uEncode(obj) {
    const json = JSON.stringify(obj);
    let bin = '';
    try { bin = unescape(encodeURIComponent(json)); } catch (e) { bin = json; }
    const b = btoa(bin);
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }
  function b64uDecode(str) {
    let s = String(str || '').replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    const bin = atob(s);
    let json = bin;
    try { json = decodeURIComponent(escape(bin)); } catch (e) { }
    return JSON.parse(json);
  }
  function copyText(txt, label) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () { toast(label || '📋 복사했습니다'); }, function () { toast('코드를 길게 눌러 복사하세요'); });
        return;
      }
    } catch (e) { }
    toast('코드를 길게 눌러 복사하세요');
  }

  /* ============================================================
     1. MD.Orig.Durability — 카드 내구도 4/4 (md_orig_dur)
     ============================================================ */
  const DUR_KEY = 'md_orig_dur';
  const DUR_MAX = 4;
  const REPAIR_COST = { common: 1, rare: 2, epic: 3, legend: 5, hero: 8, primordial: 10, boss: 10, mythic: 10 };

  function readDur() {
    const raw = safeGet(DUR_KEY, null);
    const out = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      Object.keys(raw).forEach(function (k) {
        const n = Math.round(Number(raw[k]));
        if (isFinite(n)) out[k] = Math.max(0, Math.min(DUR_MAX, n));
      });
    }
    return out;
  }
  function saveDur(m) { safeSet(DUR_KEY, m); }

  const Durability = O.Durability = {
    KEY: DUR_KEY, MAX: DUR_MAX, REPAIR_COST: REPAIR_COST,
    read: readDur,
    save: saveDur,
    get: function (id) { if (!id) return DUR_MAX; const m = readDur(); return (id in m) ? m[id] : DUR_MAX; },
    set: function (id, n) {
      if (!id) return DUR_MAX;
      const m = readDur();
      m[id] = Math.max(0, Math.min(DUR_MAX, Math.round(Number(n) || 0)));
      saveDur(m);
      return m[id];
    },
    dec: function (id, n) { return this.set(id, this.get(id) - (n == null ? 1 : n)); },
    restore: function (id) { return this.set(id, DUR_MAX); },
    reset: function (id) { const m = readDur(); delete m[id]; saveDur(m); return DUR_MAX; },
    isWorn: function (id) { return this.get(id) <= 0; },
    label: function (id) { const d = this.get(id); return d <= 0 ? '낡음 0/4' : (d + '/' + DUR_MAX); },
    /* 거래/판매 가능 카드 조건 (보스 한정 · 출석 한정 · v58 공방 전용 제외) */
    eligible: function (id) {
      const c = MD.CARD[id]; if (!c) return false;
      const C = Core(); if (!C || !C.hasCard || !C.hasCard(id)) return false;
      if (c.storyOnly || c.rarity === 'boss' || c.rarity === 'mythic' || c.attendanceOnly || c.forgeOnly || c.eventOnly || c.arenaOnly || c.endgameOnly || id === 's_dormammu') return false;
      return true;
    },
    isTradable: function (id) { return this.eligible(id) && this.get(id) > 0; },
    tradableIds: function () {
      const C = Core(); const owned = (C && C.owned) || {};
      return Object.keys(owned).filter(function (id) { return (Number(owned[id]) || 0) > 0 && MD.CARD[id]; }).filter(function (id) { return Durability.eligible(id); })
        .sort(function (a, b) { return (MD.cardValue(b) - MD.cardValue(a)) || String(MD.CARD[a].name).localeCompare(String(MD.CARD[b].name), 'ko'); });
    },
    repairCost: function (id) { const c = MD.CARD[id]; if (!c) return 0; return REPAIR_COST[c.rarity] || 2; },
    repair: function (id) {
      const C = Core(); const c = MD.CARD[id];
      if (!c) return { ok: false, error: 'no_card' };
      const cur = this.get(id);
      if (cur >= DUR_MAX) return { ok: false, error: 'full' };
      const cost = this.repairCost(id);
      if ((C.wallet.gems || 0) < cost) return { ok: false, error: 'gems', cost: cost };
      C.addGems(-cost);
      this.set(id, DUR_MAX);
      return { ok: true, id: id, cost: cost, dur: DUR_MAX, name: c.name };
    },
    damagedIds: function () {
      const C = Core(); const owned = (C && C.owned) || {};
      return Object.keys(owned).filter(function (id) { return (Number(owned[id]) || 0) > 0 && MD.CARD[id] && Durability.get(id) < DUR_MAX; })
        .sort(function (a, b) { return (Durability.get(a) - Durability.get(b)) || (MD.cardValue(b) - MD.cardValue(a)); });
    },
    summary: function () {
      const C = Core(); const owned = (C && C.owned) || {};
      let total = 0, damaged = 0, worn = 0;
      Object.keys(owned).forEach(function (id) {
        if ((Number(owned[id]) || 0) > 0 && MD.CARD[id]) {
          total++;
          const d = Durability.get(id);
          if (d < DUR_MAX) damaged++;
          if (d <= 0) worn++;
        }
      });
      return { owned: total, damaged: damaged, worn: worn, max: DUR_MAX };
    }
  };

  /* ============================================================
     2. MD.Orig.Shop — 개인상점 코드 · 퍼거스 수리 · 고양이 상인 · 카드샵 도구
     ============================================================ */
  const SHOP_KEY = 'md_orig_shop_state';
  const FEE_NORMAL = 10;
  const FEE_SPECIAL = 20;
  const PERSONAL_SHOP_GEM_COST = 10;
  const SHOP_CODE_DAYS = 3;
  const CAT_RATE = 0.5;
  const SHOP_CODE_PREFIX = 'MDSH1.';
  const CAT_LINES = [
    '냥! 이봐, 좋은 카드가 있다면서? 트레이드하자!',
    '후후후… 내가 관심 있을 것 같은 카드가 있는데.',
    '좋아! 좋아! 거래 성사냥!',
    '흠… 내가 손해 보는 것 같지만 어쩔 수 없지.',
    '냥냥, 잉여 카드는 나한테 팔면 골드로 바꿔 줄게!'
  ];

  function blankShop() { return { v: 1, seq: 1, listings: [], catSold: [], fergusLog: [] }; }
  function readShop() {
    const raw = safeGet(SHOP_KEY, null);
    const S = blankShop();
    if (raw && typeof raw === 'object') {
      S.seq = Math.max(1, Math.floor(Number(raw.seq) || 1));
      if (Array.isArray(raw.listings)) S.listings = raw.listings.filter(function (x) { return x && typeof x === 'object' && x.code; });
      if (Array.isArray(raw.catSold)) S.catSold = raw.catSold.slice(-30);
      if (Array.isArray(raw.fergusLog)) S.fergusLog = raw.fergusLog.slice(-30);
    }
    return S;
  }
  function saveShop(s) { safeSet(SHOP_KEY, s); }

  /* 원작 수수료: 일반 10% / 특별(변종·특별판·5성·시즌P·콜라보) 20% — 우리 등급 매핑: 신화(5성)·태초(별6/특별판)·보스·초월 = 특별 */
  function isSpecialCard(cardOrId) {
    const c = (typeof cardOrId === 'string') ? MD.CARD[cardOrId] : cardOrId;
    if (!c) return false;
    if (c.special || c.variant || c.varOf || c.seasonP || c.collab || c.limited) return true;
    return ['hero', 'primordial', 'boss', 'mythic'].indexOf(c.rarity) >= 0;
  }
  function feePctFor(cardOrId) { return isSpecialCard(cardOrId) ? FEE_SPECIAL : FEE_NORMAL; }
  function feeCalc(cardOrId, price) {
    const p = Math.max(0, Math.round(Number(price) || 0));
    const pct = feePctFor(cardOrId);
    const fee = Math.round(p * pct / 100);
    return { pct: pct, fee: fee, net: p - fee, special: pct === FEE_SPECIAL };
  }
  function catPriceFor(id) {
    const c = MD.CARD[id]; if (!c) return 0;
    return Math.max(10, Math.round((MD.cardValue(id) || 60) * CAT_RATE));
  }

  function makeShopCode(listing) {
    const payload = {
      v: 1, t: 'shop', id: listing.id, n: listing.seller || '',
      c: listing.cardId, cn: listing.cardName || '', p: listing.price,
      f: listing.feePct, ts: listing.ts, exp: listing.exp
    };
    return SHOP_CODE_PREFIX + b64uEncode(payload);
  }
  function parseShopCode(code) {
    const raw = String(code == null ? '' : code).trim();
    if (!raw) return { ok: false, error: 'empty' };
    if (raw.indexOf(SHOP_CODE_PREFIX) !== 0) return { ok: false, error: 'prefix' };
    let p = null;
    try { p = b64uDecode(raw.slice(SHOP_CODE_PREFIX.length)); } catch (e) { return { ok: false, error: 'format' }; }
    if (!p || typeof p !== 'object' || p.t !== 'shop') return { ok: false, error: 'format' };
    if (!p.c || !MD.CARD[p.c] || MD.CARD[p.c].forgeOnly || MD.CARD[p.c].eventOnly || MD.CARD[p.c].arenaOnly || MD.CARD[p.c].endgameOnly) return { ok: false, error: 'card' };
    const price = Math.round(Number(p.p) || 0);
    if (price < 10 || price > 99999) return { ok: false, error: 'price' };
    if (p.exp && Date.now() > Number(p.exp)) return { ok: false, error: 'expired', payload: p };
    return { ok: true, payload: p, code: raw };
  }

  /* 개인상점 코드 발급 — 💎10 · 3일 유효 · 카드 1장 보관(에스크로) */
  function issuePersonalShop(cardId, price) {
    const C = Core(); const c = MD.CARD[cardId];
    if (!c) return { ok: false, error: 'no_card' };
    if (!C.hasCard(cardId)) return { ok: false, error: 'not_owned' };
    if (c.storyOnly || c.rarity === 'boss' || c.rarity === 'mythic' || c.attendanceOnly || c.forgeOnly || c.eventOnly || c.arenaOnly || c.endgameOnly || cardId === 's_dormammu') return { ok: false, error: 'exclusive' };
    if (Durability.get(cardId) <= 0) return { ok: false, error: 'worn' };
    const p = Math.round(Number(price) || 0);
    if (!isFinite(p) || p < 10 || p > 99999) return { ok: false, error: 'price' };
    if ((C.wallet.gems || 0) < PERSONAL_SHOP_GEM_COST) return { ok: false, error: 'gems', cost: PERSONAL_SHOP_GEM_COST };
    C.addGems(-PERSONAL_SHOP_GEM_COST);
    C.removeCard(cardId);
    const fc = feeCalc(cardId, p);
    const S = readShop();
    const id = S.seq++;
    const ts = Date.now();
    const listing = {
      id: id, cardId: cardId, cardName: c.name, rarity: c.rarity,
      price: p, feePct: fc.pct, fee: fc.fee, net: fc.net, special: fc.special,
      seller: Core().me.name || '모험가', ts: ts, exp: ts + SHOP_CODE_DAYS * 86400000,
      status: 'open', buyer: ''
    };
    listing.code = makeShopCode(listing);
    S.listings.unshift(listing);
    if (S.listings.length > 30) S.listings.length = 30;
    saveShop(S);
    return { ok: true, listing: listing, code: listing.code, fee: fc, gemCost: PERSONAL_SHOP_GEM_COST };
  }

  function cancelListing(id) {
    const S = readShop();
    const l = S.listings.find(function (x) { return String(x.id) === String(id); });
    if (!l) return { ok: false, error: 'no_listing' };
    if (l.status !== 'open') return { ok: false, error: 'not_open' };
    l.status = 'cancelled';
    saveShop(S);
    try { Core().addCard(l.cardId); } catch (e) { }
    return { ok: true, listing: l };
  }

  /* 상점 코드 구매 — 골드 지불 · 밀봉 구입(내구도 4/4) · 판매 대금은 수수료 공제 후 지급 */
  function redeemShop(code) {
    const parsed = parseShopCode(code);
    if (!parsed.ok) return parsed;
    const p = parsed.payload;
    const S = readShop();
    const local = S.listings.find(function (x) { return x.code === parsed.code; }) || S.listings.find(function (x) { return String(x.id) === String(p.id) && x.cardId === p.c; });
    if (local && local.status === 'sold') return { ok: false, error: 'used', listing: local };
    if (local && local.status === 'cancelled') return { ok: false, error: 'cancelled', listing: local };
    const price = local ? local.price : Math.round(Number(p.p) || 0);
    const fc = local ? feeCalc(local.cardId, price) : feeCalc(p.c, price);
    const C = Core();
    if ((C.wallet.gold || 0) < price) return { ok: false, error: 'gold', price: price };
    C.addGold(-price);
    try { C.addCard(p.c); } catch (e) { }
    Durability.set(p.c, DUR_MAX); /* 밀봉 구입 — 내구도 소모 없음(4/4) */
    if (local) {
      C.addGold(fc.net); /* 같은 기기(로컬) 판매자에게 수수료 공제 후 판매 대금 지급 */
      local.status = 'sold';
      local.buyer = (C.me && C.me.name) || '구매자';
      local.soldAt = Date.now();
      saveShop(S);
    }
    return { ok: true, payload: p, listing: local || null, price: price, fee: fc, cardName: (MD.CARD[p.c] && MD.CARD[p.c].name) || p.cn || p.c };
  }

  /* 🐱 고양이 상인 — 잉여/중복 보유 카드(2장 이상)를 골드로 매입 */
  function catBuyable() {
    const C = Core(); const owned = (C && C.owned) || {};
    return Object.keys(owned).filter(function (id) {
      return (Number(owned[id]) || 0) >= 2 && Durability.eligible(id) && Durability.get(id) > 0;
    }).sort(function (a, b) { return (catPriceFor(b) - catPriceFor(a)) || ((owned[b] || 0) - (owned[a] || 0)); });
  }
  function catBuy(id) {
    const C = Core(); const c = MD.CARD[id];
    if (!c) return { ok: false, error: 'no_card' };
    if (!Durability.eligible(id)) return { ok: false, error: 'ineligible' };
    if (Durability.get(id) <= 0) return { ok: false, error: 'worn' };
    if ((C.ownCount(id) || 0) < 2) return { ok: false, error: 'not_duplicate' };
    const price = catPriceFor(id);
    C.removeCard(id);
    C.addGold(price);
    const S = readShop();
    S.catSold.push({ cardId: id, name: c.name, price: price, ts: Date.now() });
    if (S.catSold.length > 20) S.catSold.shift();
    saveShop(S);
    return { ok: true, id: id, name: c.name, price: price, left: C.ownCount(id) };
  }

  function cardThumbHTML(id, cls) {
    const c = MD.CARD[id]; if (!c) return '';
    return '<span class="orig-thumb ' + (cls || '') + '"><img src="' + MD.Art.cardUrl(id) + '" data-art-path="' + esc(c.art || ('assets/cards/' + id + '.webp')) + '" alt="' + esc(c.name) + '"></span>';
  }
  function rarityName(id) { const c = MD.CARD[id]; return (c && MD.RARITY[c.rarity]) ? MD.RARITY[c.rarity].name : ''; }

  /* 🔨 퍼거스 수리 모달 — 보석으로 내구도 4/4 복구 */
  function openFergusModal() {
    if (!UI() || !UI().modal) return;
    const C = Core();
    const ids = Durability.damagedIds();
    const rows = ids.map(function (id) {
      const c = MD.CARD[id]; const d = Durability.get(id); const cost = Durability.repairCost(id);
      return '<div class="orig-fergus-row' + (d <= 0 ? ' worn' : '') + '" data-fergus-card="' + esc(id) + '" data-dur="' + d + '" data-cost="' + cost + '">' +
        cardThumbHTML(id, 'ofr-thumb') +
        '<div class="ofr-info"><b>' + esc(c.name) + '</b><span>' + esc(rarityName(id)) + ' · 내구도 <b class="ofr-dur">' + (d <= 0 ? '낡음 0/4' : d + '/4') + '</b></span></div>' +
        '<button type="button" class="btn sm ofr-fix" data-fergus-fix="' + esc(id) + '">🔨 💎' + cost + ' 수리</button>' +
        '</div>';
    }).join('');
    const empty = '<div class="orig-fergus-empty" id="orig-fergus-empty">🔨 수리할 카드가 없습니다 — 모든 카드가 <b>4/4</b> 상태입니다.</div>';
    const html = '<div class="orig-fergus-modal" id="orig-fergus-modal" data-cards="' + ids.length + '">' +
      '<h3>🔨 퍼거스 수리 <span class="ofm-sub">대장장이 퍼거스 — 보석으로 카드 내구도 4/4 복구</span></h3>' +
      '<div class="orig-fergus-note">트레이드·판매 1회마다 내구도가 −1 닳습니다. <b>0/4 낡음</b> 카드는 거래·판매가 잠깁니다. 수리하면 <b>4/4</b>로 회복!</div>' +
      '<div class="orig-fergus-gems">보유 보석: 💎 <b id="orig-fergus-gems">' + fmt(C.wallet.gems) + '</b></div>' +
      '<div class="orig-fergus-list" id="orig-fergus-list">' + (rows || empty) + '</div>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" id="orig-fergus-close">닫기</button></div>' +
      '</div>';
    UI().modal(html, { cls: 'orig-fergus-modal-wrap', onMount: function (m) {
      const cl = m.querySelector('#orig-fergus-close'); if (cl) cl.onclick = function () { clickSfx(); UI().closeModal(); };
      m.querySelectorAll('[data-fergus-fix]').forEach(function (b) {
        b.onclick = function () {
          clickSfx();
          const id = b.getAttribute('data-fergus-fix');
          const r = Durability.repair(id);
          if (r.ok) {
            toast('🔨 퍼거스가 「' + r.name + '」을(를) 4/4로 수리했습니다! (💎' + r.cost + ' 사용)', 2800);
            try { if (MD.Audio && MD.Audio.chime) MD.Audio.chime(); } catch (e) { }
            openFergusModal();
            if (UI().current === 'shop') { try { MD.Screens.renderShop(); } catch (e) { } }
            else if (UI().current === 'pvp') { try { if (O.Soul) O.Soul.renderSoulTab(); } catch (e) { } }
            else if (UI().current === 'collection') { try { UI().refresh(); } catch (e) { } }
          } else if (r.error === 'gems') {
            toast('💎 보석이 부족합니다 — 수리 비용 💎' + r.cost + ' (보유 💎' + fmt(Core().wallet.gems) + ')', 2800);
          } else if (r.error === 'full') {
            toast('이미 내구도가 4/4입니다');
          }
        };
      });
    } });
  }

  /* 🐱 고양이 상인 모달 — 중복 보유 카드 골드 매입 */
  function openCatModal() {
    if (!UI() || !UI().modal) return;
    const C = Core();
    const ids = catBuyable();
    const line = CAT_LINES[rnd(CAT_LINES.length)];
    const rows = ids.map(function (id) {
      const c = MD.CARD[id]; const n = C.ownCount(id); const price = catPriceFor(id);
      return '<div class="orig-cat-row" data-cat-card="' + esc(id) + '" data-price="' + price + '" data-owned="' + n + '">' +
        cardThumbHTML(id, 'ocr-thumb') +
        '<div class="ocr-info"><b>' + esc(c.name) + '</b><span>' + esc(rarityName(id)) + ' · 보유 ×' + n + ' · 내구도 ' + Durability.label(id) + '</span></div>' +
        '<button type="button" class="btn sm ocr-sell" data-cat-buy="' + esc(id) + '">🐱 💰' + fmt(price) + ' 매입</button>' +
        '</div>';
    }).join('');
    const empty = '<div class="orig-cat-empty" id="orig-cat-empty">🐱 고양이 상인: "냥… 중복으로 가진 카드가 없어서 살 게 없네. 다음에 또 보자!"</div>';
    const lastSold = (readShop().catSold || []).slice(-3).reverse().map(function (x) {
      return '<div class="orig-cat-log-row">🐱 ' + esc(x.name) + ' → 💰' + fmt(x.price) + ' G</div>';
    }).join('');
    const html = '<div class="orig-cat-modal" id="orig-cat-modal" data-cards="' + ids.length + '">' +
      '<h3>🐱 고양이 상인 <span class="ocm-sub">잉여 · 중복 보유 카드 골드 매입</span></h3>' +
      '<div class="orig-cat-say">"' + esc(line) + '"</div>' +
      '<div class="orig-cat-note">보유 <b>2장 이상</b>인 중복 카드(낡지 않은 카드)를 <b>기준가의 50%</b> 골드로 매입합니다. 덱에 쓰는 1장은 그대로 남습니다.</div>' +
      '<div class="orig-cat-list" id="orig-cat-list">' + (rows || empty) + '</div>' +
      (lastSold ? '<div class="orig-cat-log"><b>최근 매입</b>' + lastSold + '</div>' : '') +
      '<div class="modal-actions"><button type="button" class="btn ghost" id="orig-cat-close">닫기</button></div>' +
      '</div>';
    UI().modal(html, { cls: 'orig-cat-modal-wrap', onMount: function (m) {
      const cl = m.querySelector('#orig-cat-close'); if (cl) cl.onclick = function () { clickSfx(); UI().closeModal(); };
      m.querySelectorAll('[data-cat-buy]').forEach(function (b) {
        b.onclick = function () {
          clickSfx();
          const r = catBuy(b.getAttribute('data-cat-buy'));
          if (r.ok) {
            toast('🐱 고양이 상인: 「' + r.name + '」을(를) 💰' + fmt(r.price) + ' G에 매입했습니다! (' + CAT_LINES[2] + ')', 2800);
            try { if (MD.Audio && MD.Audio.coin) MD.Audio.coin(); } catch (e) { }
            openCatModal();
            if (UI().current === 'shop') { try { MD.Screens.renderShop(); } catch (e) { } }
            else if (UI().current === 'pvp') { try { if (O.Soul) O.Soul.renderSoulTab(); } catch (e) { } }
          } else if (r.error === 'worn') toast('낡은 카드(0/4)는 고양이 상인이 매입하지 않습니다 — 퍼거스에게 수리하세요');
          else if (r.error === 'not_duplicate') toast('중복 보유(2장 이상) 카드만 매입합니다');
          else if (r.error === 'ineligible') toast('이 카드는 매입 대상이 아닙니다 (보스·출석 한정 제외)');
        };
      });
    } });
  }

  /* ---- 카드샵 도구 스트립 (상점 화면 상단에 삽입) ---- */
  function durSummaryText() {
    const s = Durability.summary();
    return '내구도 4/4 정상 ' + Math.max(0, s.owned - s.damaged) + '종 · 손상 ' + s.damaged + '종 · 낡음 ' + s.worn + '종';
  }
  function shopHubHTML() {
    return '<div class="orig-shop-hub" id="orig-shop-hub">' +
      '<div class="orig-shop-hub-head">' +
        '<span class="orig-shop-eyebrow">SHOP · 카드샵 · 부스터 · 조합소</span>' +
        '<span class="orig-shop-dur" id="orig-shop-dur">' + esc(durSummaryText()) + '</span>' +
      '</div>' +
      '<div class="orig-shop-tools">' +
        '<button type="button" class="orig-tool-btn" id="orig-fergus-btn"><span class="otb-ico">🔨</span><span class="otb-txt"><b>퍼거스 수리</b><small>보석으로 내구도 4/4 복구</small></span><span class="otb-go">▶</span></button>' +
        '<button type="button" class="orig-tool-btn" id="orig-cat-btn"><span class="otb-ico">🐱</span><span class="otb-txt"><b>고양이 상인</b><small>중복 카드 골드 매입</small></span><span class="otb-go">▶</span></button>' +
        '<button type="button" class="orig-tool-btn" id="orig-shop-personal-btn"><span class="otb-ico">🏪</span><span class="otb-txt"><b>개인상점 코드</b><small>💎10 발급 · 수수료 10% / 20%</small></span><span class="otb-go">▶</span></button>' +
        '<button type="button" class="orig-tool-btn" id="orig-item-shop-btn"><span class="otb-ico">🛍️</span><span class="otb-txt"><b>아이템 상점</b><small>부적 · 망치 · 주문서 · 포션 · 수리 키트</small></span><span class="otb-go">▶</span></button>' +
      '</div>' +
      '</div>';
  }
  function enhanceShop() {
    const el = document.getElementById('screen-shop'); if (!el) return;
    el.classList.add('orig-themed', 'orig-shop-screen');
    if (el.querySelector('#orig-shop-hub')) return;
    const body = el.querySelector('.sub-body');
    if (!body) return;
    body.insertAdjacentHTML('afterbegin', shopHubHTML());
    const bind = function (id, fn) { const b = body.querySelector('#' + id); if (b) b.onclick = fn; };
    bind('orig-fergus-btn', function () { clickSfx(); openFergusModal(); });
    bind('orig-cat-btn', function () { clickSfx(); openCatModal(); });
    bind('orig-shop-personal-btn', function () { clickSfx(); if (O.Soul && O.Soul.setView) { O.Soul.setView('shop'); UI().show('pvp'); } });
    bind('orig-item-shop-btn', function () {
      clickSfx();
      if (MD.Screens && MD.Screens.scrollToItemShop) { MD.Screens.scrollToItemShop(); return; }
      const sec = document.getElementById('item-shop-section');
      const scr = document.getElementById('screen-shop');
      if (sec && scr) { const top = sec.getBoundingClientRect().top - scr.getBoundingClientRect().top; scr.scrollTop = Math.max(0, scr.scrollTop + top - 60); }
    });
  }

  /* ---- 개인상점 코드 뷰 (소울링크 → 🏪 개인상점 코드) ---- */
  function shopFeePreviewText(cardId, price) {
    if (!cardId || !MD.CARD[cardId]) return '카드를 선택하면 수수료가 표시됩니다';
    const fc = feeCalc(cardId, price);
    return (fc.special ? '특별 카드 · 수수료 20%' : '일반 카드 · 수수료 10%') + ' (−' + fmt(fc.fee) + ' G) · 실수령 ' + fmt(fc.net) + ' G';
  }
  function shopCardOptions(selected) {
    return Durability.tradableIds().map(function (id) {
      const c = MD.CARD[id]; const d = Durability.get(id); const fc = feeCalc(id, 100);
      return '<option value="' + esc(id) + '"' + (id === selected ? ' selected' : '') + '>' +
        esc(c.name) + ' · ' + esc(MD.RARITY[c.rarity].name) + ' · 내구도 ' + (d <= 0 ? '낡음 0/4' : d + '/4') + ' · 수수료 ' + fc.pct + '% · 기준가 ' + fmt(MD.cardValue(id)) + 'G</option>';
    }).join('');
  }
  function listingRowHTML(l) {
    const badge = l.status === 'open' ? '<span class="chip gold">판매 중</span>' : l.status === 'sold' ? '<span class="chip ok">판매 완료' + (l.buyer ? ' → ' + esc(l.buyer) : '') + '</span>' : '<span class="chip">취소됨</span>';
    const leftMs = Math.max(0, (l.exp || 0) - Date.now());
    const hours = Math.ceil(leftMs / 3600000);
    return '<div class="orig-shop-listing' + (l.status !== 'open' ? ' closed' : '') + '" data-code="' + esc(l.code) + '" data-card="' + esc(l.cardId) + '" data-price="' + l.price + '" data-fee-pct="' + l.feePct + '" data-fee="' + l.fee + '" data-net="' + l.net + '" data-status="' + esc(l.status) + '">' +
      cardThumbHTML(l.cardId, 'osl-thumb') +
      '<div class="osl-info"><b>' + esc(l.cardName) + ' ' + badge + '</b>' +
        '<span>판매가 💰' + fmt(l.price) + ' G · 수수료 ' + l.feePct + '% (−' + fmt(l.fee) + ' G) · 실수령 💰' + fmt(l.net) + ' G</span>' +
        '<span class="osl-meta">' + (l.status === 'open' ? ('⏳ 남은 기간 약 ' + hours + '시간 · ' + (l.special ? '특별 카드 20%' : '일반 카드 10%')) : '종료된 상점 코드') + '</span>' +
      '</div>' +
      (l.status === 'open' ? '<button type="button" class="btn ghost sm osl-cancel" data-shop-cancel="' + l.id + '">거래 취소</button>' : '') +
      '</div>';
  }
  function renderPersonalShopView(el) {
    const C = Core(); const w = C.wallet;
    const list = Durability.tradableIds();
    const selCard = (list.indexOf(pendingShopCard) >= 0) ? pendingShopCard : (list[0] || '');
    const priceVal = pendingShopPrice || (selCard ? Math.round(MD.cardValue(selCard) * 1.0) : '');
    const listings = readShop().listings || [];
    const openCount = listings.filter(function (x) { return x.status === 'open'; }).length;
    const stChip = (O.Quest && O.Quest.staminaChipHTML) ? O.Quest.staminaChipHTML() : '';
    el.innerHTML =
      '<div class="orig-quest orig-soul" id="orig-soul-view" data-view="shop">' +
        '<header class="orig-q-head orig-q-subhead">' +
          '<button type="button" class="orig-q-back" data-sback="hub" aria-label="소울링크 허브로">◀</button>' +
          '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">SOUL LINK · PERSONAL SHOP</div><h1 class="orig-q-title">🏪 개인상점 코드</h1></div>' +
          stChip +
        '</header>' +
        '<div class="orig-soul-info" id="orig-pshop-info">' +
          '<span class="osi-tag">비동기 판매장 코드</span>' +
          '<span class="osi-desc">보석 <b>💎' + PERSONAL_SHOP_GEM_COST + '</b>개로 <b>' + SHOP_CODE_DAYS + '일</b>간 유효한 개인상점 코드를 발급합니다. 코드를 받은 친구가 골드로 구매합니다.</span>' +
          '<span class="osi-rule">수수료 — <b>일반 카드 10%</b> / <b>특별 카드 20%</b> (신화·태초·보스·초월·변종·특별판·시즌P·콜라보)</span>' +
        '</div>' +

        '<div class="orig-soul-panel" id="orig-shop-issue-panel">' +
          '<div class="osp-title"><span>🏪 상점 코드 발급</span><span class="osp-badge">💎' + PERSONAL_SHOP_GEM_COST + ' · ' + SHOP_CODE_DAYS + '일</span></div>' +
          '<label class="orig-field"><span>판매할 카드 (카드 1장이 상점에 보관됩니다)</span>' +
            '<select class="input-dark orig-select" id="orig-shop-card">' + (shopCardOptions(selCard) || '<option value="">판매 가능한 카드가 없습니다</option>') + '</select>' +
          '</label>' +
          '<label class="orig-field"><span>판매 가격 (골드 · 10 ~ 99,999)</span>' +
            '<input class="input-dark" id="orig-shop-price" type="number" inputmode="numeric" min="10" max="99999" step="10" placeholder="가격 (G)" value="' + esc(priceVal) + '">' +
          '</label>' +
          '<div class="orig-shop-fee" id="orig-shop-fee">' + esc(shopFeePreviewText(selCard, priceVal || 0)) + '</div>' +
          '<div class="orig-soul-error" id="orig-shop-error" role="alert"></div>' +
          '<button type="button" class="btn lg" id="orig-shop-issue">🏪 상점 코드 발급 (💎' + PERSONAL_SHOP_GEM_COST + ')</button>' +
          '<div class="orig-soul-issued" id="orig-shop-issued" hidden>' +
            '<div class="osi-lb">🔗 발급된 개인상점 코드</div>' +
            '<div class="orig-code-row"><input class="input-dark orig-code-input" id="orig-shop-code" type="text" readonly value=""><button type="button" class="btn sm" id="orig-shop-copy">📋 복사</button></div>' +
            '<div class="osi-hint">친구에게 이 코드를 보내면 상점에 등록된 카드를 구매할 수 있습니다.</div>' +
          '</div>' +
        '</div>' +

        '<div class="orig-soul-panel" id="orig-shop-listings-panel">' +
          '<div class="osp-title"><span>📋 등록 카드 확인</span><span class="osp-badge">판매 중 ' + openCount + '개 · 전체 ' + listings.length + '개</span></div>' +
          '<div class="orig-shop-listings" id="orig-shop-listings">' +
            (listings.length ? listings.map(listingRowHTML).join('') : '<div class="orig-soul-empty">아직 등록한 개인상점 코드가 없습니다. 위에서 첫 상점 코드를 발급해 보세요!</div>') +
          '</div>' +
        '</div>' +

        '<div class="orig-soul-panel" id="orig-shop-redeem-panel">' +
          '<div class="osp-title"><span>🎁 친구 상점 코드로 구매</span></div>' +
          '<div class="orig-code-row"><input class="input-dark orig-code-input" id="orig-shop-code-input" type="text" placeholder="MDSH1.… 상점 코드를 붙여넣으세요" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="btn sm" id="orig-shop-check">코드 확인</button></div>' +
          '<div class="orig-soul-error" id="orig-shop-check-error" role="alert"></div>' +
          '<div class="orig-soul-preview" id="orig-shop-preview" hidden></div>' +
        '</div>' +
        '<div class="orig-q-foot">원작 「마비노기 듀얼」 개인상점 — 개인상점 코드(💎10 · 3일) · 판매 수수료 일반 10% / 특별 20% · 밀봉 구입은 내구도 소모 없음(4/4)</div>' +
      '</div>';

    const q = function (s) { return el.querySelector(s); };
    const back = q('[data-sback="hub"]'); if (back) back.onclick = function () { clickSfx(); if (O.Soul) { O.Soul.setView('hub'); O.Soul.renderSoulTab(); } };
    const stBtn = el.querySelector('[data-qstamina]'); if (stBtn) stBtn.onclick = function () { clickSfx(); if (O.Quest && O.Quest.openStaminaModal) O.Quest.openStaminaModal(); };

    const cardSel = q('#orig-shop-card'); const priceInp = q('#orig-shop-price'); const feeEl = q('#orig-shop-fee'); const errEl = q('#orig-shop-error');
    function refreshFee() {
      if (!cardSel || !priceInp) return;
      pendingShopCard = cardSel.value; pendingShopPrice = priceInp.value;
      if (feeEl) feeEl.textContent = shopFeePreviewText(cardSel.value, priceInp.value);
    }
    if (cardSel) cardSel.onchange = function () {
      const c = MD.CARD[cardSel.value];
      if (c && priceInp && (!priceInp.value || Number(priceInp.value) < 10)) priceInp.value = Math.round(MD.cardValue(c.id));
      refreshFee();
    };
    if (priceInp) priceInp.oninput = refreshFee;
    const issueBtn = q('#orig-shop-issue');
    if (issueBtn) issueBtn.onclick = function () {
      clickSfx();
      if (errEl) errEl.textContent = '';
      const res = issuePersonalShop(cardSel ? cardSel.value : '', priceInp ? priceInp.value : 0);
      if (!res.ok) {
        const msg = res.error === 'gems' ? ('💎 보석이 부족합니다 — 개인상점 코드 발급에는 💎' + PERSONAL_SHOP_GEM_COST + '이 필요합니다 (보유 💎' + fmt(Core().wallet.gems) + ')')
          : res.error === 'price' ? '판매 가격은 10 ~ 99,999 골드여야 합니다'
          : res.error === 'worn' ? '⚠ 낡은 카드(0/4)는 판매할 수 없습니다 — 🔨 퍼거스 수리 후 다시 시도하세요'
          : res.error === 'exclusive' ? '이 카드는 판매할 수 없습니다 (보스 한정 · 출석 한정 · 스토리 전용)'
          : res.error === 'not_owned' ? '보유하지 않은 카드입니다'
          : res.error === 'no_card' ? '판매할 카드를 선택하세요'
          : ('상점 코드를 발급할 수 없습니다 (' + res.error + ')');
        if (errEl) errEl.textContent = msg;
        toast(msg, 2800);
        return;
      }
      const issued = q('#orig-shop-issued'); const codeInp = q('#orig-shop-code');
      if (issued && codeInp) {
        issued.hidden = false;
        codeInp.value = res.code;
        issued.setAttribute('data-code', res.code);
        issued.setAttribute('data-card', res.listing.cardId);
        issued.setAttribute('data-price', String(res.listing.price));
        issued.setAttribute('data-fee-pct', String(res.listing.feePct));
        issued.setAttribute('data-fee', String(res.listing.fee));
        issued.setAttribute('data-net', String(res.listing.net));
      }
      toast('🏪 개인상점 코드 발급! (💎' + res.gemCost + ' 사용 · 수수료 ' + res.fee.pct + '% / 실수령 💰' + fmt(res.fee.net) + ' G)', 3000);
      renderPersonalShopView(el);
      // 재렌더 후 발급 결과 복원
      const issued2 = el.querySelector('#orig-shop-issued'); const codeInp2 = el.querySelector('#orig-shop-code');
      if (issued2 && codeInp2) {
        issued2.hidden = false; codeInp2.value = res.code;
        issued2.setAttribute('data-code', res.code); issued2.setAttribute('data-card', res.listing.cardId);
        issued2.setAttribute('data-price', String(res.listing.price)); issued2.setAttribute('data-fee-pct', String(res.listing.feePct));
        issued2.setAttribute('data-fee', String(res.listing.fee)); issued2.setAttribute('data-net', String(res.listing.net));
      }
    };
    const copyBtn = q('#orig-shop-copy'); if (copyBtn) copyBtn.onclick = function () { const i = q('#orig-shop-code'); if (i && i.value) copyText(i.value, '📋 상점 코드 복사 완료'); };

    el.querySelectorAll('[data-shop-cancel]').forEach(function (b) {
      b.onclick = function () {
        clickSfx();
        const r = cancelListing(b.getAttribute('data-shop-cancel'));
        if (r.ok) { toast('🏪 상점 등록을 취소하고 카드를 돌려받았습니다'); renderPersonalShopView(el); }
      };
    });

    const codeInp = q('#orig-shop-code-input');
    const checkBtn = q('#orig-shop-check');
    const checkErr = q('#orig-shop-check-error');
    const preview = q('#orig-shop-preview');
    if (checkBtn) checkBtn.onclick = function () {
      clickSfx();
      if (checkErr) checkErr.textContent = '';
      const parsed = parseShopCode(codeInp ? codeInp.value : '');
      if (!parsed.ok) {
        const msg = parsed.error === 'empty' ? '상점 코드를 입력하세요'
          : parsed.error === 'prefix' ? '상점 코드는 MDSH1. 로 시작해야 합니다'
          : parsed.error === 'expired' ? '기간이 만료된 상점 코드입니다 (3일 유효)'
          : parsed.error === 'price' ? '상점 코드의 가격이 올바르지 않습니다'
          : parsed.error === 'card' ? '상점 코드의 카드를 찾을 수 없습니다'
          : '상점 코드 형식이 올바르지 않습니다';
        if (checkErr) checkErr.textContent = msg;
        if (preview) { preview.hidden = true; preview.innerHTML = ''; }
        return;
      }
      const p = parsed.payload;
      pendingShopCode = parsed.code; pendingShopPayload = p;
      const price = Math.round(Number(p.p) || 0);
      const fc = feeCalc(p.c, price);
      const S = readShop();
      const local = S.listings.find(function (x) { return x.code === parsed.code; });
      const soldOut = local && local.status !== 'open';
      if (preview) {
        preview.hidden = false;
        preview.setAttribute('data-card', p.c);
        preview.setAttribute('data-price', String(price));
        preview.setAttribute('data-fee-pct', String(fc.pct));
        preview.innerHTML =
          '<div class="osp-title"><span>🏪 ' + esc(p.n || '친구') + '의 개인상점</span><span class="osp-badge">' + (fc.special ? '특별 20%' : '일반 10%') + '</span></div>' +
          '<div class="orig-soul-preview-card">' + cardThumbHTML(p.c, 'ospc-thumb') +
            '<div class="ospc-info"><b>' + esc(MD.CARD[p.c].name) + ' <span class="ospc-rar">' + esc(rarityName(p.c)) + '</span></b>' +
            '<span>판매가 💰' + fmt(price) + ' G · 수수료 ' + fc.pct + '% (−' + fmt(fc.fee) + ' G) · 판매자 실수령 💰' + fmt(fc.net) + ' G</span>' +
            '<span class="ospc-note">밀봉 구입 — 내구도 소모 없이 4/4 상태로 받습니다</span></div></div>' +
          (soldOut ? '<div class="orig-soul-empty">이 상점 코드는 이미 ' + (local.status === 'sold' ? '판매 완료' : '취소') + '되었습니다.</div>'
            : '<button type="button" class="btn lg" id="orig-shop-buy"' + ((Core().wallet.gold || 0) < price ? ' disabled' : '') + '>💰 ' + fmt(price) + ' G로 구매</button>');
        const buy = preview.querySelector('#orig-shop-buy');
        if (buy) buy.onclick = function () {
          clickSfx();
          const r = redeemShop(pendingShopCode);
          if (!r.ok) {
            const msg = r.error === 'gold' ? ('골드가 부족합니다 — 필요 💰' + fmt(r.price) + ' G') : r.error === 'used' ? '이미 사용된 상점 코드입니다' : ('구매할 수 없습니다 (' + r.error + ')');
            if (checkErr) checkErr.textContent = msg;
            toast(msg, 2600);
            return;
          }
          toast('🏪 개인상점 구매 완료! 「' + r.cardName + '」 획득 (💰' + fmt(r.price) + ' G · 수수료 ' + r.fee.pct + '% 공제)', 3000);
          try { if (MD.Audio && MD.Audio.reveal) MD.Audio.reveal('rare'); } catch (e) { }
          pendingShopCode = null; pendingShopPayload = null;
          renderPersonalShopView(el);
        };
      }
    };
  }

  /* ============================================================
     3. MD.Orig.Soul — 소울링크 허브 · 친선전/승단전 · 카드 트레이드
     ============================================================ */
  const SOUL_KEY = 'md_orig_soul_state';
  const SOUL_CODE_PREFIX = 'MDSL1.';
  const TRADE_CODE_PREFIX = 'MDTD1.';
  const PROMO_MAX_RANK = 10;
  function blankSoul() {
    return {
      v: 1, monthKey: kstMonth(),
      promotion: { rank: 1, crowns: 0, wins: 0, losses: 0, bestRank: 1 },
      issuedSoul: [], usedSoul: [], tradeIssued: [], usedTrade: [], history: []
    };
  }
  function readSoul() {
    const raw = safeGet(SOUL_KEY, null);
    const S = blankSoul();
    if (raw && typeof raw === 'object') {
      if (raw.promotion && typeof raw.promotion === 'object') {
        const p = raw.promotion;
        S.promotion.rank = Math.max(1, Math.min(PROMO_MAX_RANK, Math.floor(Number(p.rank) || 1)));
        S.promotion.crowns = Math.max(0, Math.floor(Number(p.crowns) || 0));
        S.promotion.wins = Math.max(0, Math.floor(Number(p.wins) || 0));
        S.promotion.losses = Math.max(0, Math.floor(Number(p.losses) || 0));
        S.promotion.bestRank = Math.max(S.promotion.rank, Math.floor(Number(p.bestRank) || 1));
      }
      if (raw.monthKey === kstMonth()) {
        // 같은 달이면 승단전 기록 유지
        S.monthKey = raw.monthKey;
      } else {
        // 새 달 — 승단전만 월간 초기화 (최고 단 유지)
        S.promotion = { rank: 1, crowns: 0, wins: 0, losses: 0, bestRank: S.promotion.bestRank || 1 };
      }
      if (Array.isArray(raw.issuedSoul)) S.issuedSoul = raw.issuedSoul.slice(-10);
      if (Array.isArray(raw.usedSoul)) S.usedSoul = raw.usedSoul.slice(-30);
      if (Array.isArray(raw.tradeIssued)) S.tradeIssued = raw.tradeIssued.slice(-20);
      if (Array.isArray(raw.usedTrade)) S.usedTrade = raw.usedTrade.slice(-50);
      if (Array.isArray(raw.history)) S.history = raw.history.slice(-30);
    }
    return S;
  }
  function saveSoul(S) { safeSet(SOUL_KEY, S); }

  function promotionNeed(rank) { return Math.min(5, Math.max(1, Math.floor(Number(rank) || 1)) + 1); }
  function crownsGain(rank) { return Math.min(2, 1 + Math.floor(Math.max(1, Math.floor(Number(rank) || 1)) / 5)); }
  function promotionInfo() {
    const S = readSoul(); const p = S.promotion; const need = promotionNeed(p.rank);
    return { monthKey: S.monthKey, rank: p.rank, crowns: p.crowns, need: need, wins: p.wins, losses: p.losses, bestRank: p.bestRank, maxRank: PROMO_MAX_RANK };
  }
  function applyPromotionResult(win) {
    const S = readSoul(); const p = S.promotion; const need = promotionNeed(p.rank);
    const before = { rank: p.rank, crowns: p.crowns, need: need };
    let gained = 0, rankedUp = false;
    if (win) {
      p.wins++;
      gained = crownsGain(p.rank);
      if (p.rank >= PROMO_MAX_RANK) { p.crowns = Math.min(need, p.crowns + gained); }
      else {
        p.crowns += gained;
        if (p.crowns >= need) { p.crowns -= need; p.rank++; rankedUp = true; }
      }
    } else { p.losses++; }
    p.bestRank = Math.max(p.bestRank, p.rank);
    saveSoul(S);
    return { win: !!win, gained: gained, rankedUp: rankedUp, before: before, after: { rank: p.rank, crowns: p.crowns, need: promotionNeed(p.rank), bestRank: p.bestRank } };
  }

  /* ---- 코드: 소울링크 (친선전/승단전) ---- */
  function encodeSoulCode(mode) {
    const C = Core(); const deck = C.activeDeck();
    const cards = (deck && deck.cards) ? deck.cards.slice(0, 12) : [];
    let errs = [];
    try { errs = C.validateDeck(cards); } catch (e) { errs = ['error']; }
    if (errs.length) return { ok: false, error: 'deck', detail: errs[0] };
    const payload = {
      v: 1, t: 'soul', m: (mode === 'promotion' ? 'promotion' : 'friendly'),
      n: (C.me && C.me.name) || '모험가', dn: (deck && deck.name) || '내 덱',
      cs: cards, ts: Date.now(), u: uidShort()
    };
    return { ok: true, code: SOUL_CODE_PREFIX + b64uEncode(payload), payload: payload };
  }
  function decodeSoulCode(code) {
    const raw = String(code == null ? '' : code).trim();
    if (!raw) return { ok: false, error: 'empty' };
    if (raw.indexOf(SOUL_CODE_PREFIX) !== 0) return { ok: false, error: 'prefix' };
    let p = null;
    try { p = b64uDecode(raw.slice(SOUL_CODE_PREFIX.length)); } catch (e) { return { ok: false, error: 'format' }; }
    if (!p || typeof p !== 'object' || p.t !== 'soul') return { ok: false, error: 'format' };
    if (p.m !== 'friendly' && p.m !== 'promotion') return { ok: false, error: 'mode' };
    if (!Array.isArray(p.cs) || p.cs.length !== 12) return { ok: false, error: 'cards' };
    for (let i = 0; i < p.cs.length; i++) { if (!MD.CARD[p.cs[i]]) return { ok: false, error: 'cards' }; }
    return { ok: true, payload: p, code: raw };
  }

  /* ---- 코드: 카드 트레이드 ---- */
  function encodeTradeCode(cardId, durAfter) {
    const C = Core(); const c = MD.CARD[cardId];
    if (!c) return { ok: false, error: 'no_card' };
    if (!Durability.eligible(cardId)) return { ok: false, error: 'ineligible' };
    const payload = {
      v: 1, t: 'trade', n: (C.me && C.me.name) || '모험가',
      c: cardId, cn: c.name, d: Math.max(0, Math.min(DUR_MAX, Math.round(Number(durAfter) || 0))),
      ts: Date.now(), u: uidShort()
    };
    return { ok: true, code: TRADE_CODE_PREFIX + b64uEncode(payload), payload: payload };
  }
  function decodeTradeCode(code) {
    const raw = String(code == null ? '' : code).trim();
    if (!raw) return { ok: false, error: 'empty' };
    if (raw.indexOf(TRADE_CODE_PREFIX) !== 0) return { ok: false, error: 'prefix' };
    let p = null;
    try { p = b64uDecode(raw.slice(TRADE_CODE_PREFIX.length)); } catch (e) { return { ok: false, error: 'format' }; }
    if (!p || typeof p !== 'object' || p.t !== 'trade') return { ok: false, error: 'format' };
    if (!p.c || !MD.CARD[p.c] || MD.CARD[p.c].forgeOnly || MD.CARD[p.c].eventOnly || MD.CARD[p.c].arenaOnly || MD.CARD[p.c].endgameOnly) return { ok: false, error: 'card' };
    const d = Math.max(0, Math.min(DUR_MAX, Math.round(Number(p.d) || 0)));
    p.d = d;
    return { ok: true, payload: p, code: raw };
  }
  function issueTradeCode(cardId) {
    const C = Core(); const c = MD.CARD[cardId];
    if (!c) return { ok: false, error: 'no_card' };
    if (!C.hasCard(cardId)) return { ok: false, error: 'not_owned' };
    if (!Durability.eligible(cardId)) return { ok: false, error: 'ineligible' };
    const dur = Durability.get(cardId);
    if (dur <= 0) return { ok: false, error: 'worn', dur: 0 };
    const enc = encodeTradeCode(cardId, dur - 1);
    if (!enc.ok) return enc;
    C.removeCard(cardId);                 /* 카드 1장 보관(에스크로) */
    Durability.set(cardId, dur - 1);      /* 트레이드 1회 → 내구도 −1 */
    const S = readSoul();
    S.tradeIssued.push({ u: enc.payload.u, c: cardId, d: dur - 1, ts: Date.now() });
    if (S.tradeIssued.length > 20) S.tradeIssued.shift();
    saveSoul(S);
    return { ok: true, code: enc.code, payload: enc.payload, durAfter: dur - 1, name: c.name, durBefore: dur };
  }
  function redeemTradeCode(code) {
    const dec = decodeTradeCode(code);
    if (!dec.ok) return dec;
    const p = dec.payload; const S = readSoul();
    if (S.usedTrade.indexOf(p.u) >= 0 || S.usedTrade.indexOf(dec.code) >= 0) return { ok: false, error: 'used', payload: p };
    const C = Core();
    const hadCard = C.hasCard(p.c);
    const prevDur = Durability.get(p.c);
    C.addCard(p.c);
    const newDur = hadCard ? Math.min(prevDur, p.d) : p.d;
    Durability.set(p.c, newDur);
    S.usedTrade.push(p.u || dec.code);
    if (S.usedTrade.length > 50) S.usedTrade.shift();
    S.history.push({ type: 'trade', c: p.c, d: p.d, from: p.n || '', ts: Date.now() });
    saveSoul(S);
    return { ok: true, payload: p, card: p.c, name: MD.CARD[p.c].name, dur: newDur };
  }

  /* ---- 소울링크 뷰 상태 ---- */
  let soulView = 'hub';
  let pendingSoul = null, pendingSoulCode = '';
  let pendingTrade = null, pendingTradeCode = '';
  let pendingShopCard = '', pendingShopPrice = '';
  let pendingShopCode = '', pendingShopPayload = null;

  function soulHead(eyebrow, title, back) {
    const stChip = (O.Quest && O.Quest.staminaChipHTML) ? O.Quest.staminaChipHTML() : '';
    return '<header class="orig-q-head orig-q-subhead">' +
      '<button type="button" class="orig-q-back" data-sback="' + (back || 'hub') + '" aria-label="소울링크 허브로">◀</button>' +
      '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">' + esc(eyebrow) + '</div><h1 class="orig-q-title">' + title + '</h1></div>' +
      stChip + '</header>';
  }
  function attrSummary(cards) {
    let set = []; try { set = Array.from(Core().deckAttrSet(cards)); } catch (e) { set = []; }
    return MD.ATTR_ORDER.filter(function (a) { return set.indexOf(a) >= 0; }).join('·') || '—';
  }
  function deckPreviewGrid(cards) {
    return '<div class="orig-soul-deck-grid">' + cards.map(function (id) {
      const c = MD.CARD[id]; if (!c) return '';
      return '<span class="osd-card"><img src="' + MD.Art.cardUrl(id) + '" data-art-path="' + esc(c.art || ('assets/cards/' + id + '.webp')) + '" alt="' + esc(c.name) + '"><b>' + esc(c.name) + '</b></span>';
    }).join('') + '</div>';
  }

  function renderHub(el) {
    const C = Core(); const deck = C.activeDeck();
    const st = Durability.summary();
    const p = promotionInfo();
    const stChip = (O.Quest && O.Quest.staminaChipHTML) ? O.Quest.staminaChipHTML() : '';
    const cards = [
      { id: 'friendly', icon: '🤝', name: '친선전', tag: '비동기 링크 코드', desc: '내 덱을 링크 코드(MDSL1.…)로 발급 → 친구가 코드를 입력해 내 덱의 그림자와 대전', meta: '코드 발급 · 코드 입력 · 비동기 대전' },
      { id: 'promotion', icon: '🏅', name: '승단전', tag: '월간 시즌', desc: '승리 왕관 1~2개 · 단별 2~5승 승급 (1단~10단) · 비동기 링크 코드로 도전', meta: p.rank + '단 · 왕관 ' + p.crowns + '/' + p.need + ' · ' + p.wins + '승 ' + p.losses + '패' },
      { id: 'trade', icon: '🔄', name: '카드 트레이드', tag: '코드 교환', desc: '내 보유 카드 선택 → 트레이드 코드(MDTD1.…) 발급 / 친구 코드 입력 수령 · 1회마다 내구도 −1', meta: '내구도 4/4 · 낡음 0/4 거래 잠금' },
      { id: 'shop', icon: '🏪', name: '개인상점 코드', tag: '💎10 · 3일', desc: '보석 10개로 판매장 코드(MDSH1.…) 발급 · 등록 카드 확인 · 수수료 일반 10% / 특별 20%', meta: '수수료 일반 10% · 특별 20%' }
    ];
    const cardsHTML = cards.map(function (c) {
      return '<button type="button" class="orig-soul-card" id="orig-soul-card-' + c.id + '" data-soul-go="' + c.id + '">' +
        '<span class="osc-top"><span class="osc-ico">' + c.icon + '</span><span class="osc-name">' + esc(c.name) + '</span><span class="osc-tag">' + esc(c.tag) + '</span></span>' +
        '<span class="osc-desc">' + esc(c.desc) + '</span>' +
        '<span class="osc-meta">' + esc(c.meta) + '</span>' +
        '</button>';
    }).join('');

    el.innerHTML =
      '<div class="orig-quest orig-soul orig-soul-hub" id="orig-soul-hub" data-view="hub" data-promo-rank="' + p.rank + '" data-promo-crowns="' + p.crowns + '">' +
        '<header class="orig-q-head">' +
          '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">SOUL LINK · 소울링크</div><h1 class="orig-q-title">🔗 소울링크</h1></div>' +
          stChip +
        '</header>' +
        '<div class="orig-soul-hero">' +
          '<div class="orig-soul-hero-ico">🔗</div>' +
          '<div class="orig-soul-hero-txt">' +
            '<b>코드로 이어지는 비동기 소셜</b>' +
            '<span>친선전 · 승단전 · 카드 트레이드 · 개인상점 — 친구와 코드만 주고받으면 언제든 연결됩니다.</span>' +
            '<span class="osh-me">🙋 ' + esc((C.me && C.me.name) || '모험가') + ' · 활성 덱 「' + esc((deck && deck.name) || '내 덱') + '」 ' + ((deck && deck.cards) ? deck.cards.length : 0) + '장 · ' + attrSummary((deck && deck.cards) || []) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="orig-soul-sec"><span class="orig-soul-sec-lb">🤝 친선전 / 승단전 · 🔄 트레이드 · 🏪 개인상점</span></div>' +
        '<div class="orig-soul-grid" id="orig-soul-grid">' + cardsHTML + '</div>' +
        '<div class="orig-soul-dur" id="orig-soul-dur" data-damaged="' + st.damaged + '" data-worn="' + st.worn + '">' +
          '<span class="osd-ico">🛠</span>' +
          '<span class="osd-txt">' + esc(durSummaryText()) + '</span>' +
          '<button type="button" class="btn ghost sm" id="orig-soul-fergus-btn">🔨 퍼거스 수리</button>' +
        '</div>' +
        '<button type="button" class="orig-soul-classic" id="orig-soul-classic">' +
          '<span class="osc-ico">🎮</span>' +
          '<span class="orig-q-classic-txt"><b>클래식 PvP (실시간 방 코드 · 랭킹 · 공유 덱)</b><span>기존 친구 대전 방 코드·레이팅·공유 덱을 그대로 보존합니다</span></span>' +
          '<span class="orig-q-classic-go">▶</span>' +
        '</button>' +
        '<div class="orig-q-foot">원작 「마비노기 듀얼」 소울링크 — 위치 기반 실시간 연결 대신, 이 게임에서는 비동기 코드로 친구와 연결합니다.</div>' +
      '</div>';

    const q = function (s) { return el.querySelector(s); };
    el.querySelectorAll('[data-soul-go]').forEach(function (b) {
      b.onclick = function () { clickSfx(); soulView = b.getAttribute('data-soul-go'); pendingSoul = null; pendingTrade = null; renderSoulTab(); };
    });
    const classic = q('#orig-soul-classic'); if (classic) classic.onclick = function () { clickSfx(); soulView = 'classic'; renderSoulTab(); };
    const ferg = q('#orig-soul-fergus-btn'); if (ferg) ferg.onclick = function () { clickSfx(); openFergusModal(); };
    const stBtn = el.querySelector('[data-qstamina]'); if (stBtn) stBtn.onclick = function () { clickSfx(); if (O.Quest && O.Quest.openStaminaModal) O.Quest.openStaminaModal(); };
  }

  /* ---- 친선전 / 승단전 뷰 ---- */
  function renderLinkView(el, mode) {
    const C = Core(); const deck = C.activeDeck();
    const isPromo = (mode === 'promotion');
    const p = promotionInfo();
    const cards = (deck && deck.cards) ? deck.cards : [];
    const title = isPromo ? '🏅 승단전' : '🤝 친선전';
    const info = isPromo
      ? '월간 시즌(매달 1일 초기화 · 최고 단 유지) · 승리 시 <b>왕관 1~2개</b> · <b>단별 2~5승</b> 승급 (1단 → 10단) · 비동기 링크 코드로 친구의 덱 그림자와 대전!'
      : '내 덱을 링크 코드로 발급해 친구에게 보내면, 친구가 그 코드를 입력해 <b>내 덱의 그림자</b>와 비동기로 대전합니다. 친구 코드를 입력해 친구 덱과 붙어도 됩니다!';
    const promoHTML = isPromo
      ? '<div class="orig-promo-info" id="orig-promo-info" data-rank="' + p.rank + '" data-crowns="' + p.crowns + '" data-need="' + p.need + '" data-wins="' + p.wins + '" data-losses="' + p.losses + '">' +
          '<div class="opi-top"><span class="opi-rank">🏅 ' + p.rank + '단</span><span class="opi-crown">👑 왕관 ' + p.crowns + ' / ' + p.need + '</span><span class="opi-best">최고 ' + p.bestRank + '단</span></div>' +
          '<div class="opi-bar"><i style="width:' + Math.round(Math.min(1, p.need ? p.crowns / p.need : 0) * 100) + '%"></i></div>' +
          '<div class="opi-sub">이번 시즌 ' + p.wins + '승 ' + p.losses + '패 · ' + p.rank + '단 승급까지 왕관 ' + Math.max(0, p.need - p.crowns) + '개 남음 · 윈스트릭 최고 ' + p.bestRank + '단</div>' +
        '</div>'
      : '';

    el.innerHTML =
      '<div class="orig-quest orig-soul" id="orig-soul-view" data-view="' + mode + '">' +
        soulHead('SOUL LINK · ' + (isPromo ? 'PROMOTION' : 'FRIENDLY'), title, 'hub') +
        '<div class="orig-soul-info" id="orig-soul-modeinfo" data-mode="' + mode + '">' +
          '<span class="osi-tag">' + (isPromo ? '🏅 승단전 · 월간 시즌' : '🤝 친선전 · 비동기 링크 코드') + '</span>' +
          '<span class="osi-desc">' + info + '</span>' +
        '</div>' +
        promoHTML +
        '<div class="orig-soul-panel" id="orig-soul-issue-panel">' +
          '<div class="osp-title"><span>🔗 내 덱 링크 코드 발급</span><span class="osp-badge">' + esc((deck && deck.name) || '내 덱') + ' · ' + cards.length + '장 · ' + attrSummary(cards) + '</span></div>' +
          '<div class="orig-soul-deck" id="orig-soul-mydeck">' + deckPreviewGrid(cards) + '</div>' +
          '<button type="button" class="btn lg" id="orig-soul-issue">🔗 내 덱 링크 코드 발급</button>' +
          '<div class="orig-soul-error" id="orig-soul-issue-error" role="alert"></div>' +
          '<div class="orig-soul-issued" id="orig-soul-issued" hidden>' +
            '<div class="osi-lb">🔗 발급된 ' + (isPromo ? '승단전' : '친선전') + ' 링크 코드</div>' +
            '<div class="orig-code-row"><input class="input-dark orig-code-input" id="orig-soul-code" type="text" readonly value=""><button type="button" class="btn sm" id="orig-soul-copy">📋 복사</button></div>' +
            '<div class="osi-hint">친구에게 이 코드를 보내면 내 덱의 그림자와 대전할 수 있습니다.</div>' +
          '</div>' +
        '</div>' +
        '<div class="orig-soul-panel" id="orig-soul-enter-panel">' +
          '<div class="osp-title"><span>🎟 친구 링크 코드 입력</span><span class="osp-badge">MDSL1.…</span></div>' +
          '<div class="orig-code-row"><input class="input-dark orig-code-input" id="orig-soul-input" type="text" placeholder="MDSL1.… 링크 코드를 붙여넣으세요" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="btn sm" id="orig-soul-enter">코드 확인</button></div>' +
          '<div class="orig-soul-error" id="orig-soul-error" role="alert"></div>' +
          '<div class="orig-soul-preview" id="orig-soul-preview" hidden></div>' +
        '</div>' +
        '<div class="orig-q-foot">' + (isPromo ? '승단전 — 승리 왕관으로 1단~10단 승급 · 월간 시즌 종료 시 최고 단 유지' : '친선전 — 비동기 링크 코드 대전 · 가벼운 보상') + ' · 링크 코드는 친구 덱(12장)만 담고 보상·계정 정보는 담지 않습니다.</div>' +
      '</div>';

    const q = function (s) { return el.querySelector(s); };
    const back = q('[data-sback="hub"]'); if (back) back.onclick = function () { clickSfx(); soulView = 'hub'; renderSoulTab(); };
    const stBtn = el.querySelector('[data-qstamina]'); if (stBtn) stBtn.onclick = function () { clickSfx(); if (O.Quest && O.Quest.openStaminaModal) O.Quest.openStaminaModal(); };

    const issueBtn = q('#orig-soul-issue'); const issueErr = q('#orig-soul-issue-error');
    if (issueBtn) issueBtn.onclick = function () {
      clickSfx();
      if (issueErr) issueErr.textContent = '';
      const enc = encodeSoulCode(mode);
      if (!enc.ok) {
        const msg = enc.error === 'deck' ? ('활성 덱이 12장 · 최대 3속성 규칙을 만족해야 링크 코드를 발급할 수 있습니다' + (enc.detail ? ' — ' + enc.detail : '')) : '링크 코드를 발급할 수 없습니다';
        if (issueErr) issueErr.textContent = msg;
        toast(msg, 2800);
        return;
      }
      const issued = q('#orig-soul-issued'); const codeInp = q('#orig-soul-code');
      if (issued && codeInp) {
        issued.hidden = false; codeInp.value = enc.code;
        issued.setAttribute('data-code', enc.code);
        issued.setAttribute('data-name', enc.payload.n);
        issued.setAttribute('data-cards', enc.payload.cs.length);
      }
      const S = readSoul();
      S.issuedSoul.push({ u: enc.payload.u, m: mode, ts: enc.payload.ts });
      if (S.issuedSoul.length > 10) S.issuedSoul.shift();
      saveSoul(S);
      toast((isPromo ? '🏅 승단전' : '🤝 친선전') + ' 링크 코드를 발급했습니다! 친구에게 보내세요.', 2600);
    };
    const copyBtn = q('#orig-soul-copy'); if (copyBtn) copyBtn.onclick = function () { const i = q('#orig-soul-code'); if (i && i.value) copyText(i.value, '📋 링크 코드 복사 완료'); };

    const inp = q('#orig-soul-input'); const enterBtn = q('#orig-soul-enter'); const errEl = q('#orig-soul-error'); const preview = q('#orig-soul-preview');
    if (enterBtn) enterBtn.onclick = function () {
      clickSfx();
      if (errEl) errEl.textContent = '';
      const dec = decodeSoulCode(inp ? inp.value : '');
      if (!dec.ok) {
        const msg = dec.error === 'empty' ? '링크 코드를 입력하세요'
          : dec.error === 'prefix' ? '소울링크 코드는 MDSL1. 로 시작해야 합니다'
          : dec.error === 'cards' ? '링크 코드의 덱(12장)이 올바르지 않습니다'
          : dec.error === 'mode' ? '링크 코드의 모드가 올바르지 않습니다'
          : '링크 코드 형식이 올바르지 않습니다';
        if (errEl) errEl.textContent = msg;
        if (preview) { preview.hidden = true; preview.innerHTML = ''; }
        pendingSoul = null; pendingSoulCode = '';
        return;
      }
      pendingSoul = dec.payload; pendingSoulCode = dec.code;
      const pl = dec.payload;
      if (preview) {
        preview.hidden = false;
        preview.setAttribute('data-name', pl.n || '');
        preview.setAttribute('data-mode', pl.m || '');
        preview.setAttribute('data-cards', String(pl.cs.length));
        preview.innerHTML =
          '<div class="osp-title"><span>🎟 ' + esc(pl.n || '친구') + '의 덱 <span class="ospc-rar">' + (pl.m === 'promotion' ? '승단전' : '친선전') + '</span></span><span class="osp-badge">' + pl.cs.length + '장 · ' + attrSummary(pl.cs) + '</span></div>' +
          '<div class="ospc-info"><b>' + esc(pl.dn || '친구 덱') + '</b><span>상대: ' + esc(pl.n || '친구') + '의 그림자 · ' + (mode === 'promotion' ? '마스터 AI' : '중급 AI') + '</span></div>' +
          deckPreviewGrid(pl.cs) +
          '<button type="button" class="btn lg" id="orig-soul-start">⚔ ' + (isPromo ? '승단전' : '친선전') + ' 대전 시작</button>';
        const start = preview.querySelector('#orig-soul-start');
        if (start) start.onclick = function () { clickSfx(); startSoulBattle(mode, pendingSoul, pendingSoulCode); };
      }
    };
  }

  /* ---- 카드 트레이드 뷰 ---- */
  function renderTradeView(el) {
    const ids = Durability.tradableIds();
    const wornCount = ids.filter(function (id) { return Durability.get(id) <= 0; }).length;
    const optsHtml = ids.length ? ids.map(function (id) {
      const c = MD.CARD[id]; const d = Durability.get(id);
      return '<option value="' + esc(id) + '"' + (id === pendingTradeSel ? ' selected' : '') + '>' +
        esc(c.name) + ' · ' + esc(MD.RARITY[c.rarity].name) + ' · 내구도 ' + (d <= 0 ? '⚠ 낡음 0/4 (거래 불가)' : d + '/4') + ' · 보유 ×' + Core().ownCount(id) + '</option>';
    }).join('') : '<option value="">거래 가능한 카드가 없습니다</option>';

    el.innerHTML =
      '<div class="orig-quest orig-soul" id="orig-soul-view" data-view="trade">' +
        soulHead('SOUL LINK · CARD TRADE', '🔄 카드 트레이드', 'hub') +
        '<div class="orig-soul-info" id="orig-trade-info">' +
          '<span class="osi-tag">🔄 비동기 코드 교환</span>' +
          '<span class="osi-desc">내 보유 카드를 골라 <b>트레이드 코드(MDTD1.…)</b>를 발급하고, 친구 코드를 입력하면 친구 카드를 받습니다. <b>트레이드 1회마다 내구도 −1</b> · <b>0/4 낡음</b> 카드는 거래가 잠깁니다.</span>' +
        '</div>' +

        '<div class="orig-soul-panel" id="orig-trade-issue-panel">' +
          '<div class="osp-title"><span>🔄 트레이드 코드 발급</span><span class="osp-badge">내구도 −1 · 카드 1장 보관</span></div>' +
          '<label class="orig-field"><span>내 보유 카드 선택 (트레이드 가능 ' + ids.length + '종' + (wornCount ? ' · 낡음 ' + wornCount + '종 거래 불가' : '') + ')</span>' +
            '<select class="input-dark orig-select" id="orig-trade-card">' + optsHtml + '</select>' +
          '</label>' +
          '<div class="orig-soul-error" id="orig-trade-error" role="alert"></div>' +
          '<button type="button" class="btn lg" id="orig-trade-issue">🔄 트레이드 코드 발급 (−1 내구도)</button>' +
          '<div class="orig-soul-issued" id="orig-trade-issued" hidden>' +
            '<div class="osi-lb">🔄 발급된 트레이드 코드</div>' +
            '<div class="orig-code-row"><input class="input-dark orig-code-input" id="orig-trade-code" type="text" readonly value=""><button type="button" class="btn sm" id="orig-trade-copy">📋 복사</button></div>' +
            '<div class="osi-hint">친구 코드란에 이 코드를 입력하면 같은 카드를 받을 수 있습니다.</div>' +
          '</div>' +
        '</div>' +

        '<div class="orig-soul-panel" id="orig-trade-claim-panel">' +
          '<div class="osp-title"><span>🎁 친구 트레이드 코드 입력</span><span class="osp-badge">MDTD1.…</span></div>' +
          '<div class="orig-code-row"><input class="input-dark orig-code-input" id="orig-trade-input" type="text" placeholder="MDTD1.… 트레이드 코드를 붙여넣으세요" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="btn sm" id="orig-trade-check">코드 확인</button></div>' +
          '<div class="orig-soul-error" id="orig-trade-check-error" role="alert"></div>' +
          '<div class="orig-soul-preview" id="orig-trade-preview" hidden></div>' +
        '</div>' +

        '<div class="orig-soul-dur" id="orig-trade-dur" data-damaged="' + Durability.summary().damaged + '" data-worn="' + Durability.summary().worn + '">' +
          '<span class="osd-ico">🛠</span><span class="osd-txt">' + esc(durSummaryText()) + '</span>' +
          '<button type="button" class="btn ghost sm" id="orig-trade-fergus-btn">🔨 퍼거스 수리</button>' +
        '</div>' +
        '<div class="orig-q-foot">트레이드 1회 = 내구도 −1 · 내구도 0/4「낡음」은 거래 잠금 · 🔨 퍼거스 수리로 4/4 복구</div>' +
      '</div>';

    const q = function (s) { return el.querySelector(s); };
    const back = q('[data-sback="hub"]'); if (back) back.onclick = function () { clickSfx(); soulView = 'hub'; renderSoulTab(); };
    const stBtn = el.querySelector('[data-qstamina]'); if (stBtn) stBtn.onclick = function () { clickSfx(); if (O.Quest && O.Quest.openStaminaModal) O.Quest.openStaminaModal(); };
    const ferg = q('#orig-trade-fergus-btn'); if (ferg) ferg.onclick = function () { clickSfx(); openFergusModal(); };

    const cardSel = q('#orig-trade-card'); const issueErr = q('#orig-trade-error');
    if (cardSel) cardSel.onchange = function () { pendingTradeSel = cardSel.value; };
    const issueBtn = q('#orig-trade-issue');
    if (issueBtn) issueBtn.onclick = function () {
      clickSfx();
      if (issueErr) issueErr.textContent = '';
      const id = cardSel ? cardSel.value : '';
      const res = issueTradeCode(id);
      if (!res.ok) {
        const msg = res.error === 'worn' ? '⚠ 낡은 카드(0/4)는 트레이드할 수 없습니다 — 🔨 퍼거스 수리로 4/4로 복구하세요'
          : res.error === 'not_owned' ? '보유하지 않은 카드입니다'
          : res.error === 'ineligible' ? '이 카드는 트레이드할 수 없습니다 (보스 한정 · 출석 한정 · 스토리 전용)'
          : res.error === 'no_card' ? '트레이드할 카드를 선택하세요'
          : ('트레이드 코드를 발급할 수 없습니다 (' + res.error + ')');
        if (issueErr) issueErr.textContent = msg;
        toast(msg, 2800);
        return;
      }
      const issued = q('#orig-trade-issued'); const codeInp = q('#orig-trade-code');
      if (issued && codeInp) {
        issued.hidden = false; codeInp.value = res.code;
        issued.setAttribute('data-code', res.code); issued.setAttribute('data-card', res.payload.c);
        issued.setAttribute('data-dur', String(res.durAfter));
      }
      toast('🔄 「' + res.name + '」 트레이드 코드 발급! 내구도 ' + res.durBefore + '/4 → ' + res.durAfter + '/4', 3000);
      pendingTradeSel = '';
      renderTradeView(el);
      // 재렌더 후 발급 결과 복원
      const i2 = el.querySelector('#orig-trade-issued'); const c2 = el.querySelector('#orig-trade-code');
      if (i2 && c2) { i2.hidden = false; c2.value = res.code; i2.setAttribute('data-code', res.code); i2.setAttribute('data-card', res.payload.c); i2.setAttribute('data-dur', String(res.durAfter)); }
    };
    const copyBtn = q('#orig-trade-copy'); if (copyBtn) copyBtn.onclick = function () { const i = q('#orig-trade-code'); if (i && i.value) copyText(i.value, '📋 트레이드 코드 복사 완료'); };

    const inp = q('#orig-trade-input'); const checkBtn = q('#orig-trade-check'); const checkErr = q('#orig-trade-check-error'); const preview = q('#orig-trade-preview');
    if (checkBtn) checkBtn.onclick = function () {
      clickSfx();
      if (checkErr) checkErr.textContent = '';
      const dec = decodeTradeCode(inp ? inp.value : '');
      if (!dec.ok) {
        const msg = dec.error === 'empty' ? '트레이드 코드를 입력하세요'
          : dec.error === 'prefix' ? '트레이드 코드는 MDTD1. 로 시작해야 합니다'
          : dec.error === 'card' ? '트레이드 코드의 카드를 찾을 수 없습니다'
          : '트레이드 코드 형식이 올바르지 않습니다';
        if (checkErr) checkErr.textContent = msg;
        if (preview) { preview.hidden = true; preview.innerHTML = ''; }
        pendingTrade = null;
        return;
      }
      const pl = dec.payload;
      const S = readSoul();
      if (S.usedTrade.indexOf(pl.u) >= 0) {
        if (checkErr) checkErr.textContent = '이미 사용한 트레이드 코드입니다';
        if (preview) { preview.hidden = true; preview.innerHTML = ''; }
        pendingTrade = null;
        return;
      }
      pendingTrade = pl; pendingTradeCode = dec.code;
      if (preview) {
        preview.hidden = false;
        preview.setAttribute('data-card', pl.c);
        preview.setAttribute('data-dur', String(pl.d));
        preview.innerHTML =
          '<div class="osp-title"><span>🎁 ' + esc(pl.n || '친구') + '가 보낸 카드</span><span class="osp-badge">내구도 ' + (pl.d <= 0 ? '낡음 0/4' : pl.d + '/4') + '</span></div>' +
          '<div class="orig-soul-preview-card">' + cardThumbHTML(pl.c, 'ospc-thumb') +
            '<div class="ospc-info"><b>' + esc(MD.CARD[pl.c].name) + ' <span class="ospc-rar">' + esc(rarityName(pl.c)) + '</span></b>' +
            '<span>받으면 내구도 <b>' + (pl.d <= 0 ? '낡음 0/4' : pl.d + '/4') + '</b> 상태로 바뀝니다' + (pl.d <= 0 ? ' — 낡음 카드는 거래 불가' : '') + '</span></div></div>' +
          '<button type="button" class="btn lg" id="orig-trade-claim">🎁 카드 받기</button>';
        const claim = preview.querySelector('#orig-trade-claim');
        if (claim) claim.onclick = function () {
          clickSfx();
          const r = redeemTradeCode(pendingTradeCode);
          if (!r.ok) {
            const msg = r.error === 'used' ? '이미 사용한 트레이드 코드입니다' : ('카드를 받을 수 없습니다 (' + r.error + ')');
            if (checkErr) checkErr.textContent = msg;
            toast(msg, 2600);
            return;
          }
          toast('🎁 「' + r.name + '」 카드를 받았습니다! (내구도 ' + (r.dur <= 0 ? '낡음 0/4' : r.dur + '/4') + ')', 3000);
          try { if (MD.Audio && MD.Audio.card) MD.Audio.card(); } catch (e) { }
          pendingTrade = null; pendingTradeCode = '';
          renderTradeView(el);
        };
      }
    };
  }
  let pendingTradeSel = '';

  /* ---- 비동기 소울링크 대전 시작 / 결과 ---- */
  function startSoulBattle(kind, payload, code) {
    if (!payload || !Array.isArray(payload.cs) || payload.cs.length !== 12) return false;
    const C = Core(); const deck = C.activeDeck(); const cards = (deck && deck.cards) ? deck.cards.slice() : [];
    let errs = [];
    try { errs = C.validateDeck(cards); } catch (e) { errs = ['error']; }
    if (errs.length) { toast('활성 덱을 먼저 완성해 주세요' + (errs[0] ? ' — ' + errs[0] : ''), 2600); return false; }
    const isPromo = kind === 'promotion';
    const aiLv = isPromo ? 'master' : 'intermediate';
    const seed = rnd(1e9) + 1;
    const names = ['hero_player', 'boss1', 'boss4', 'boss7'];
    const oppName = (payload.n || '친구');
    const state = MD.Engine.newGame({
      seed: seed, mode: 'pvp',
      meta: { dayEffect: null, soul: { kind: kind, code: code || '', oppName: oppName } },
      p0: {
        uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: '도전자',
        deck: cards.slice(), deckName: deck.name, heroClass: C.heroClassId(), heroSkin: C.heroSkinId()
      },
      p1: {
        uid: 'soul-' + (payload.u || 'friend'), name: oppName + '의 그림자',
        heroImg: 'assets/bg/portraits/' + names[rnd(names.length)] + '.webp', heroName: isPromo ? '승단전 상대' : '친선 상대',
        deck: payload.cs.slice(), deckName: payload.dn || '친구 덱', isAI: true, ai: aiLv
      }
    });
    const meta = { soul: { kind: kind, code: code || '', oppName: oppName }, origSoul: kind, aiLevel: aiLv, difficulty: aiLv, dayEffect: null, deckRef: deck.key, deckCards: cards.slice() };
    MD.Battle.start({
      state: state, myIdx: 0, mode: 'pvp', meta: meta,
      onFinish: function (win, s) { finishSoulBattle(kind, win, s, payload, deck); },
      onForfeit: function () { }
    });
    return true;
  }

  function finishSoulBattle(kind, win, s, payload, deck) {
    const C = Core(); const isPromo = kind === 'promotion';
    const extra = { deckRef: deck ? deck.key : null, deckCards: deck ? deck.cards.slice() : [] };
    try { if (MD.Screens && MD.Screens.recordCommon) MD.Screens.recordCommon(win, 'pvp', extra, win ? 30 : 12); } catch (e) { }
    const rewards = [];
    let sub = '';
    let promo = null;
    if (isPromo) {
      promo = applyPromotionResult(win);
      if (win) { C.addGold(300); C.addGems(4); rewards.push({ txt: '💰 +300 G' }, { txt: '💎 +4' }, { txt: '👑 왕관 +' + promo.gained }); }
      else { C.addGold(80); rewards.push({ txt: '💰 +80 G (참여 보상)' }); }
      if (promo.rankedUp) { rewards.push({ txt: '🏅 ' + promo.before.rank + '단 → ' + promo.after.rank + '단 승급!' }); C.addGems(10); rewards.push({ txt: '💎 +10 (승급 보상)' }); }
      sub = win
        ? '🏅 승단전 승리! ' + (promo.rankedUp ? (promo.before.rank + '단 → ' + promo.after.rank + '단 승급!') : (promo.after.rank + '단 · 왕관 ' + promo.after.crowns + '/' + promo.after.need))
        : '🏅 승단전 패배 — ' + promo.after.rank + '단 · 왕관 ' + promo.after.crowns + '/' + promo.after.need + ' 유지';
      const S = readSoul(); S.history.push({ type: 'promotion', win: !!win, opp: payload && payload.n, ts: Date.now() }); if (S.history.length > 30) S.history.shift(); saveSoul(S);
    } else {
      if (win) { C.addGold(120); C.addGems(2); rewards.push({ txt: '💰 +120 G' }, { txt: '💎 +2' }, { txt: '⭐ EXP +30' }); }
      else { C.addGold(40); rewards.push({ txt: '💰 +40 G (참여 보상)' }, { txt: '⭐ EXP +12' }); }
      sub = win ? ('🤝 친선전 승리! ' + ((payload && payload.n) || '친구') + '의 그림자를 꺾었습니다!') : ('🤝 친선전 패배 — ' + ((payload && payload.n) || '친구') + '의 그림자에게 졌습니다');
      const S = readSoul(); S.history.push({ type: 'friendly', win: !!win, opp: payload && payload.n, ts: Date.now() }); if (S.history.length > 30) S.history.shift(); saveSoul(S);
    }
    const doneView = isPromo ? 'promotion' : 'friendly';
    try {
      MD.Packs.showResult({
        win: !!win, title: win ? 'VICTORY' : 'DEFEAT', sub: sub, rewards: rewards,
        buttons: [
          { label: isPromo ? '🏅 승단전으로' : '🤝 친선전으로', cls: 'lg', onClick: function () { soulView = doneView; if (MD.UI) MD.UI.show('pvp'); } },
          { label: '소울링크 허브', cls: 'ghost', onClick: function () { soulView = 'hub'; if (MD.UI) MD.UI.show('pvp'); } }
        ]
      });
    } catch (e) { console.error('finishSoulBattle', e); }
  }

  const Soul = O.Soul = {
    STATE_KEY: SOUL_KEY, SOUL_PREFIX: SOUL_CODE_PREFIX, TRADE_PREFIX: TRADE_CODE_PREFIX,
    FRIENDLY: 'friendly', PROMOTION: 'promotion', TRADE: 'trade', SHOP: 'shop', CLASSIC: 'classic',
    PROMO_MAX_RANK: PROMO_MAX_RANK,
    state: readSoul, save: saveSoul,
    promotionNeed: promotionNeed, crownsGain: crownsGain, promotionInfo: promotionInfo, applyPromotionResult: applyPromotionResult,
    encodeSoulCode: encodeSoulCode, decodeSoulCode: decodeSoulCode,
    encodeTradeCode: encodeTradeCode, decodeTradeCode: decodeTradeCode,
    issueTradeCode: issueTradeCode, redeemTradeCode: redeemTradeCode,
    startSoulBattle: startSoulBattle, finishSoulBattle: finishSoulBattle,
    renderSoulTab: renderSoulTab,
    setView: function (v) { soulView = v || 'hub'; },
    view: function () { return soulView; }
  };

  /* ---- 클래식 PvP 보존 바 ---- */
  function injectClassicPvpBar(el) {
    if (!el || el.querySelector('#orig-soul-classicbar')) return;
    const bar = document.createElement('div');
    bar.className = 'orig-classic-hubbar orig-soul-classicbar';
    bar.id = 'orig-soul-classicbar';
    bar.innerHTML = '<button type="button" id="orig-soul-to-hub">◀ 소울링크 허브</button><span>🎮 클래식 PvP — 실시간 방 코드 · 랭킹 · 공유 덱</span>';
    el.insertBefore(bar, el.firstChild);
    const b = bar.querySelector('#orig-soul-to-hub');
    if (b) b.onclick = function () { clickSfx(); soulView = 'hub'; renderSoulTab(); };
  }

  function renderSoulTab() {
    const el = document.getElementById('screen-pvp'); if (!el) return;
    el.classList.add('orig-soul-screen');
    if (soulView === 'classic') {
      const S = MD.Screens;
      if (S && typeof S.renderPvp === 'function') { try { const p = S.renderPvp(); if (p && p.catch) p.catch(function () { }); } catch (e) { } }
      injectClassicPvpBar(el);
      return;
    }
    if (soulView === 'friendly' || soulView === 'promotion') { renderLinkView(el, soulView); return; }
    if (soulView === 'trade') { renderTradeView(el); return; }
    if (soulView === 'shop') { renderPersonalShopView(el); return; }
    renderHub(el);
  }

  /* ============================================================
     3-1. v50 강화 — 카드 상세 모달(UI.showCardDetail) 원작 양피지/남색/금박 + 내구도/퍼거스/고양이 상인
     ============================================================ */
  function refreshCardDetailTools(id) {
    const m = document.querySelector('#modal-root .modal.card-detail.orig-card-detail');
    if (!m) return;
    const C = Core(); const own = C.ownCount(id); const dur = Durability.get(id); const worn = own > 0 && dur <= 0;
    m.dataset.dur = String(dur); m.dataset.owned = String(own);
    const d = m.querySelector('#orig-cd-dur');
    if (d) {
      d.dataset.dur = String(dur); d.dataset.owned = String(own);
      d.className = 'chip orig-detail-dur' + (worn ? ' worn' : '');
      d.textContent = own <= 0 ? '🛠 미보유' : ('🛠 내구도 ' + (worn ? '낡음 0/4' : dur + '/4'));
    }
    const oc = m.querySelector('#orig-cd-own');
    if (oc) { oc.dataset.owned = String(own); oc.textContent = '보유 ' + own + '장'; }
    const tools = m.querySelector('#orig-cd-tools');
    if (tools) { tools.dataset.dur = String(dur); tools.dataset.owned = String(own); }
    const cost = Durability.repairCost(id); const price = catPriceFor(id);
    const fer = m.querySelector('#orig-cd-fergus-btn');
    if (fer) {
      const can = own > 0 && dur < DUR_MAX;
      fer.disabled = !can; fer.classList.toggle('dis', !can);
      fer.textContent = own <= 0 ? '🔨 퍼거스 수리 (미보유)' : (dur >= DUR_MAX ? '🔨 내구도 4/4 정상' : '🔨 퍼거스 수리 (💎' + cost + ')');
    }
    const cat = m.querySelector('#orig-cd-cat-btn');
    if (cat) {
      const can = own >= 2 && dur > 0 && Durability.eligible(id);
      cat.disabled = !can; cat.classList.toggle('dis', !can);
      cat.textContent = own < 2 ? '🐱 고양이 상인 (중복 아님)' : (dur <= 0 ? '🐱 고양이 상인 (낡음 수리 필요)' : '🐱 고양이 상인 매입 (💰' + fmt(price) + ')');
    }
    const note = m.querySelector('#orig-cd-tool-note');
    if (note) {
      note.textContent = (own > 0 ? (dur >= DUR_MAX ? '내구도가 4/4로 정상입니다.' : ('수리하면 내구도가 4/4로 회복됩니다 (💎' + cost + ').')) : '보유하지 않은 카드입니다.') +
        (own >= 2 && dur > 0 ? (' 중복 보유 ×' + own + ' — 고양이 상인이 💰' + fmt(price) + ' G에 매입합니다.') : '');
    }
  }
  function refreshAfterCardTool() {
    try {
      const cur = UI().current;
      if (cur === 'collection' || cur === 'deck' || cur === 'shop' || cur === 'pvp') MD.UI.refresh();
    } catch (e) { }
  }
  function enhanceCardDetail(id) {
    const root = document.getElementById('modal-root');
    const m = root ? root.querySelector('.modal.card-detail') : null;
    if (!m) return;
    if (m.classList.contains('card-hidden-detail')) return; /* ??? 숨은 한정 카드는 가림 유지 */
    const def = MD.CARD[id]; if (!def) return;
    m.classList.add('orig-card-detail');
    const C = Core(); const own = C.ownCount(id); const dur = Durability.get(id); const worn = own > 0 && dur <= 0;
    m.dataset.origCard = id; m.dataset.dur = String(dur); m.dataset.owned = String(own);
    m.querySelectorAll('.detail-meta .chip').forEach(function (ch) {
      if (/^보유\s*\d+장/.test(String(ch.textContent || '').trim())) { ch.id = 'orig-cd-own'; ch.dataset.owned = String(own); }
    });
    const meta = m.querySelector('.detail-meta');
    if (meta && !m.querySelector('#orig-cd-dur')) {
      const chip = document.createElement('span');
      chip.className = 'chip orig-detail-dur' + (worn ? ' worn' : '');
      chip.id = 'orig-cd-dur'; chip.dataset.dur = String(dur); chip.dataset.owned = String(own);
      chip.textContent = own <= 0 ? '🛠 미보유' : ('🛠 내구도 ' + (worn ? '낡음 0/4' : dur + '/4'));
      meta.appendChild(chip);
    }
    const table = m.querySelector('.lv-table');
    if (table && !m.querySelector('#orig-cd-tools')) {
      const cost = Durability.repairCost(id); const price = catPriceFor(id);
      const canFer = own > 0 && dur < DUR_MAX;
      const canCat = own >= 2 && dur > 0 && Durability.eligible(id);
      const tools = document.createElement('div');
      tools.className = 'orig-cd-tools';
      tools.id = 'orig-cd-tools';
      tools.dataset.card = id; tools.dataset.dur = String(dur); tools.dataset.owned = String(own);
      tools.innerHTML =
        '<div class="ocd-t-head"><span>🛠 카드 관리</span><span class="ocd-t-sub">내구도 4/4 · 트레이드 1회 −1 · 0/4 낡음 거래 잠금</span></div>' +
        '<div class="ocd-t-btns">' +
          '<button type="button" class="btn sm' + (canFer ? '' : ' dis') + '" id="orig-cd-fergus-btn" data-cd-fergus="' + esc(id) + '"' + (canFer ? '' : ' disabled') + '>' +
            (own <= 0 ? '🔨 퍼거스 수리 (미보유)' : (dur >= DUR_MAX ? '🔨 내구도 4/4 정상' : '🔨 퍼거스 수리 (💎' + cost + ')')) + '</button>' +
          '<button type="button" class="btn sm' + (canCat ? '' : ' dis') + '" id="orig-cd-cat-btn" data-cd-cat="' + esc(id) + '"' + (canCat ? '' : ' disabled') + '>' +
            (own < 2 ? '🐱 고양이 상인 (중복 아님)' : (dur <= 0 ? '🐱 고양이 상인 (낡음 수리 필요)' : '🐱 고양이 상인 매입 (💰' + fmt(price) + ')')) + '</button>' +
        '</div>' +
        '<div class="ocd-t-note" id="orig-cd-tool-note">' +
          (own > 0 ? (dur >= DUR_MAX ? '내구도가 4/4로 정상입니다.' : ('수리하면 내구도가 4/4로 회복됩니다 (💎' + cost + ').')) : '보유하지 않은 카드입니다.') +
          (own >= 2 && dur > 0 ? (' 중복 보유 ×' + own + ' — 고양이 상인이 💰' + fmt(price) + ' G에 매입합니다.') : '') +
        '</div>';
      table.parentNode.insertBefore(tools, table.nextSibling);
      const ferBtn = tools.querySelector('#orig-cd-fergus-btn');
      if (ferBtn) ferBtn.onclick = function () {
        clickSfx();
        const r = Durability.repair(id);
        if (r.ok) {
          toast('🔨 퍼거스가 「' + r.name + '」을(를) 4/4로 수리했습니다! (💎' + r.cost + ' 사용)', 2600);
          try { if (MD.Audio && MD.Audio.chime) MD.Audio.chime(); } catch (e) { }
          refreshAfterCardTool(); refreshCardDetailTools(id);
        } else if (r.error === 'gems') toast('💎 보석이 부족합니다 — 수리 비용 💎' + r.cost, 2600);
        else if (r.error === 'full') toast('이미 내구도가 4/4입니다');
      };
      const catBtn = tools.querySelector('#orig-cd-cat-btn');
      if (catBtn) catBtn.onclick = function () {
        clickSfx();
        const r = catBuy(id);
        if (r.ok) {
          toast('🐱 고양이 상인: 「' + r.name + '」을(를) 💰' + fmt(r.price) + ' G에 매입했습니다!', 2600);
          refreshAfterCardTool(); refreshCardDetailTools(id);
        } else if (r.error === 'not_duplicate') toast('중복 보유(2장 이상) 카드만 매입합니다');
        else if (r.error === 'worn') toast('낡은 카드(0/4)는 고양이 상인이 매입하지 않습니다');
        else if (r.error === 'ineligible') toast('이 카드는 매입 대상이 아닙니다');
      };
    }
  }

  /* ============================================================
     4. MD.Orig.Shop 공개 API (개인상점 · 퍼거스 · 고양이 상인 · 카드샵 도구 · 카드 상세)
     ============================================================ */
  const Shop = O.Shop = {
    STATE_KEY: SHOP_KEY, CODE_PREFIX: SHOP_CODE_PREFIX,
    FEE_NORMAL: FEE_NORMAL, FEE_SPECIAL: FEE_SPECIAL, GEM_COST: PERSONAL_SHOP_GEM_COST,
    CODE_DAYS: SHOP_CODE_DAYS, CAT_RATE: CAT_RATE, CAT_LINES: CAT_LINES,
    state: readShop, save: saveShop,
    isSpecial: isSpecialCard, feePct: feePctFor, feeCalc: feeCalc, feePreviewText: shopFeePreviewText,
    encodeShopCode: makeShopCode, decodeShopCode: parseShopCode,
    issuePersonalShop: issuePersonalShop, cancelListing: cancelListing, redeemShop: redeemShop,
    catPrice: catPriceFor, catBuyable: catBuyable, catBuy: catBuy,
    openFergusModal: openFergusModal, openCatModal: openCatModal,
    enhanceShop: enhanceShop, renderShopTab: function () { try { if (MD.Screens && MD.Screens.renderShop) MD.Screens.renderShop(); } catch (e) { } try { enhanceShop(); } catch (e) { } },
    renderPersonalShopView: renderPersonalShopView,
    enhanceCardDetail: enhanceCardDetail,
    refreshCardDetailTools: refreshCardDetailTools,
    install: function () {
      const S = MD.Screens;
      if (S && typeof S.renderShop === 'function' && !S._origShopWrapped) {
        const orig = S.renderShop;
        S._origShopWrapped = true;
        S.renderShop = function () { const r = orig.apply(S, arguments); try { enhanceShop(); } catch (e) { } return r; };
      }
      /* v50 강화: 카드 상세 모달(UI.showCardDetail)을 원작 양피지/남색/금박 + 내구도/퍼거스/고양이 상인 도구로 보강 */
      if (MD.UI && typeof MD.UI.showCardDetail === 'function' && !MD.UI._origCardDetailWrapped) {
        const origCD = MD.UI.showCardDetail;
        MD.UI._origCardDetailWrapped = true;
        MD.UI.showCardDetail = function (id, opt) {
          const r = origCD.call(MD.UI, id, opt);
          try { enhanceCardDetail(id); } catch (e) { console.error('enhanceCardDetail', e); }
          return r;
        };
      }
    }
  };

  /* ============================================================
     5. 화면 이동 시 소울링크 뷰 초기화 (orig-arena onShow 래핑)
     ============================================================ */
  try {
    const prevOnShow = O.onShow;
    if (typeof prevOnShow === 'function') {
      O.onShow = function (id) {
        try { prevOnShow(id); } catch (e) { }
        if (id !== 'pvp' && id !== 'battle') { soulView = 'hub'; pendingSoul = null; pendingTrade = null; pendingSoulCode = ''; pendingTradeCode = ''; pendingShopCode = ''; pendingShopPayload = null; }
      };
    }
  } catch (e) { }

})(window.MD);
