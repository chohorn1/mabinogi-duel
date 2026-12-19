/* ============================================================
   마비노기 듀얼: 에린 아레나 — 저장소 · 백엔드 연동 · 공용 유틸
   ============================================================ */
(function (MD) {
  'use strict';
  const S = {};
  S.get = function (k, def) {
    try { const v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; }
  };
  S.set = function (k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { }
  };
  S.del = function (k) { try { localStorage.removeItem(k); } catch (e) { } };
  MD.Store = S;

  /* ---------- 아트 화풍 (개인 설정) ----------
     localStorage 'md_art_style' 값: 'mabinogi' (기본, v9 반실사 원작풍) | 'classic' (기존 어두운 유화풍)
     · 기본 아트 : 웹 = assets/cards/*, assets/bg/*  |  미니앱 = window.MD_CARD_ART(data-URI 번들, 80장)
     · 클래식   : window.MD_CLASSIC_ART — 웹은 classic-map.js 경로 매핑, 미니앱은 classic-art.js(data-URI)
                  v9 신규 27장·시즌2 보스는 클래식 화풍 파일이 없으므로 기본(반실사) 아트로 폴백한다.
  ------------------------------------------------- */
  const Art = MD.Art = {
    KEY: 'md_art_style',
    DEFAULT: 'mabinogi',
    get: function () {
      let v = null;
      try { v = localStorage.getItem(Art.KEY); } catch (e) { }
      if (v == null) return Art.DEFAULT;
      try { v = JSON.parse(v); } catch (e) { }
      return v === 'classic' ? 'classic' : Art.DEFAULT;
    },
    _map: function (style, path) {
      if (!path) return path;
      const s = String(path);
      const m = s.match(/^assets\/(?:classic\/)?(cards|bg)\/(.+)$/);
      if (!m) return s;
      const key = m[1] + '/' + m[2];
      const base = function () {
        if (typeof window !== 'undefined' && window.MD_CARD_ART && window.MD_CARD_ART[key]) return window.MD_CARD_ART[key];
        return 'assets/' + key;
      };
      if (style === 'classic') {
        if (typeof window !== 'undefined' && window.MD_CLASSIC_ART && window.MD_CLASSIC_ART[key]) return window.MD_CLASSIC_ART[key];
        return base();   /* 클래식 아트가 없는 신규 카드/보스는 기본(반실사) 아트로 폴백 */
      }
      return base();
    },
    url: function (path) { return Art._map(Art.get(), path); },
    urlAs: function (style, path) { return Art._map(style === 'classic' ? 'classic' : 'mabinogi', path); },
    set: function (style) {
      style = style === 'classic' ? 'classic' : 'mabinogi';
      try { localStorage.setItem(Art.KEY, style); } catch (e) { }
      Art.apply();
      try {
        if (MD.UI && MD.UI.current === 'battle' && MD.Battle && MD.Battle.render) MD.Battle.render();
        else if (MD.UI && MD.UI.current && MD.UI.refresh) MD.UI.refresh();
      } catch (e) { }
      return style;
    },
    /* 이미 그려진 DOM(카드 img, 배경 inline style)도 즉시 새 화풍으로 치환한다. */
    apply: function () {
      const style = Art.get();
      try { document.documentElement.setAttribute('data-art-style', style); } catch (e) { }
      try {
        const imgs = document.querySelectorAll('img');
        for (let i = 0; i < imgs.length; i++) {
          const im = imgs[i];
          const s = im.getAttribute('src') || '';
          let lp = im.getAttribute('data-art-path');
          if (!lp && /^assets\/(classic\/)?(cards|bg)\//.test(s)) lp = s;
          if (!lp) continue;
          lp = lp.replace(/^assets\/classic\//, 'assets/');
          im.setAttribute('data-art-path', lp);
          const nu = Art._map(style, lp);
          if (nu && nu !== s) im.setAttribute('src', nu);
        }
      } catch (e) { }
      try {
        const els = document.querySelectorAll('[style*="assets/cards/"], [style*="assets/bg/"], [style*="assets/classic/"]');
        for (let j = 0; j < els.length; j++) {
          const st = els[j].getAttribute('style') || '';
          if (st.indexOf('url(') < 0) continue;
          const ns = st.replace(/url\((['"]?)assets\/(?:classic\/)?(cards|bg)\/([^)'"]+)\1\)/g, function (m0, q, grp, rest) {
            return 'url(' + (q || "'") + Art._map(style, 'assets/' + grp + '/' + rest) + (q || "'") + ')';
          });
          if (ns !== st) els[j].setAttribute('style', ns);
        }
      } catch (e) { }
    }
  };

  const Core = {};
  Core.me = { uid: 'local', name: '에린의 모험가', rating: 1000, wins: 0, losses: 0, exp: 0, role: 'member', online: false };
  Core.wallet = { gold: MD.START_GOLD, gems: MD.START_GEMS, starlight: 0 };
  Core.owned = {};
  Core.ownedPacks = {};   /* v11: 보유(미개봉) 팩 보관함 — ×10 개봉 지원 */
  Core.decks = { slots: [], active: 0, activeKey: 'slot0' };
  Core.story = { cleared: [], hardCleared: [] };
  Core.arena = { best: 0, run: null };
  Core.missions = { date: '', progress: {}, claimed: {} };
  Core.stats = { wins: 0, losses: 0, winsByMode: {}, spells: 0, levelups: 0, summons: 0, packs: 0, recalls: 0, discards: 0 };
  Core.initialData = null;

  /* ---------- backend ---------- */
  Core.api = async function (path, method, body) {
    const opt = { method: method || 'GET', headers: { 'Accept': 'application/json' } };
    if (body != null) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    const res = await fetch('api/' + path, opt);
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok) throw new Error((data && (data.error || data.message)) || ('HTTP ' + res.status));
    return data;
  };
  Core.server = { online: false, checked: false };

  /* ---------- boot ---------- */
  Core.boot = function () {
    Core.initialData = (typeof window !== 'undefined' && window.initialData) ? window.initialData : null;
    // profile
    const p = S.get('md_profile', null);
    if (p) Core.me.name = p.name || Core.me.name;
    else S.set('md_profile', { name: Core.me.name, exp: 0 });
    // wallet
    const w = S.get('md_wallet', null);
    if (w) Core.wallet = Object.assign({ gold: MD.START_GOLD, gems: MD.START_GEMS, starlight: 0 }, w);
    else S.set('md_wallet', Core.wallet);
    // owned
    const o = S.get('md_owned', null);
    if (o && typeof o === 'object') Core.owned = o;
    else { Core.owned = {}; MD.STARTER_OWNED.forEach(id => { Core.owned[id] = 1; }); S.set('md_owned', Core.owned); }
    // owned packs (v11)
    const op = S.get('md_packs_owned', null);
    Core.ownedPacks = {};
    if (op && typeof op === 'object') {
      Object.keys(op).forEach(k => {
        const n = Math.floor(Number(op[k]) || 0);
        if (MD.PACK_BY_ID[k] && n > 0) Core.ownedPacks[k] = n;
      });
    }
    // decks (v11: 5슬롯 — 예전 3슬롯 저장 데이터는 1~3번 그대로 두고 4·5번을 보충)
    const d = S.get('md_decks', null);
    const ensured = Core.ensureDecks(d);
    Core.decks = ensured.decks;
    if (ensured.changed) S.set('md_decks', Core.decks);
    // story / arena / missions / stats
    Core.story = S.get('md_story', { cleared: [], hardCleared: [] });
    if (!Array.isArray(Core.story.cleared)) Core.story.cleared = [];
    /* v13: 🔥 최고 난이도 클리어 기록은 일반 cleared 와 분리 저장한다.
       기존에 일반 난이도만 클리어한 유저의 hardCleared 는 비어 있으며, 👑 보스 한정 카드는 자동 소급 지급하지 않는다. */
    if (!Array.isArray(Core.story.hardCleared)) Core.story.hardCleared = [];
    if (!Core.story.seasonClaimed || typeof Core.story.seasonClaimed !== 'object') Core.story.seasonClaimed = {};
    Core.arena = S.get('md_arena', { best: 0, run: null });
    Core.stats = Object.assign(Core.stats, S.get('md_stats', {}));
    Core.ensureMissions();
    try { MD.Art.apply(); } catch (e) { }
    Core.syncMe();
  };
  Core.saveProfile = function () { S.set('md_profile', { name: Core.me.name, exp: Core.me.exp }); };
  Core.saveWallet = function () { S.set('md_wallet', Core.wallet); };
  Core.saveOwned = function () { S.set('md_owned', Core.owned); };
  Core.saveDecks = function () { S.set('md_decks', Core.decks); };
  Core.saveStory = function () { S.set('md_story', Core.story); };
  Core.saveArena = function () { S.set('md_arena', Core.arena); };
  Core.saveStats = function () { S.set('md_stats', Core.stats); };

  Core.syncMe = async function () {
    try {
      const me = await Core.api('me', 'GET');
      Core.server.online = true; Core.server.checked = true;
      Core.me.uid = me.uid; Core.me.role = me.role || 'member';
      Core.me.rating = me.rating; Core.me.wins = me.wins; Core.me.losses = me.losses;
      const local = S.get('md_profile', null);
      if (local && local.name && local.name !== '에린의 모험가' && local.name !== me.name) {
        // push local nickname to server
        await Core.api('profile', 'POST', { name: local.name, exp: Core.me.exp });
      } else if (me.name && !local) {
        Core.me.name = me.name; Core.saveProfile();
      } else if (me.name && me.name !== '모험가' && (!local || local.name === '에린의 모험가') && Core.stats.wins === 0) {
        // prefer server name if local still default? keep local default
      }
      Core.me.exp = Math.max(Core.me.exp, me.exp || 0);
    } catch (e) {
      Core.server.online = false; Core.server.checked = true;
    }
  };
  Core.pushProfile = async function () {
    Core.saveProfile();
    try { await Core.api('profile', 'POST', { name: Core.me.name, exp: Core.me.exp }); return true; } catch (e) { return false; }
  };

  /* ---------- wallet / cards ---------- */
  Core.addGold = function (n) { Core.wallet.gold = Math.max(0, Core.wallet.gold + n); Core.saveWallet(); };
  Core.addGems = function (n) { Core.wallet.gems = Math.max(0, Core.wallet.gems + n); Core.saveWallet(); };
  Core.addStarlight = function (n) { Core.wallet.starlight = Math.max(0, Core.wallet.starlight + n); Core.saveWallet(); };
  Core.hasCard = function (id) { return (Core.owned[id] || 0) > 0; };
  Core.ownCount = function (id) { return Core.owned[id] || 0; };
  Core.addCard = function (id) {
    // returns { isNew, starlight }
    const c = MD.CARD[id]; if (!c) return { isNew: false, starlight: 0 };
    const before = Core.owned[id] || 0;
    Core.owned[id] = before + 1;
    let starlight = 0;
    if (before > 0) {
      starlight = Math.round((MD.RARITY[c.rarity].dupGems || 3) * 1.5);
      Core.wallet.starlight += starlight;
    }
    Core.saveOwned(); Core.saveWallet();
    return { isNew: before === 0, starlight };
  };
  Core.removeCard = function (id) {
    if ((Core.owned[id] || 0) <= 0) return false;
    Core.owned[id] -= 1;
    if (Core.owned[id] <= 0) delete Core.owned[id];
    Core.saveOwned();
    return true;
  };
  Core.collectionCount = function () { return MD.CARDS.filter(c => Core.hasCard(c.id)).length; };
  Core.level = function () { return 1 + Math.floor((Core.me.exp || 0) / 100); };
  Core.addExp = function (n) { Core.me.exp = (Core.me.exp || 0) + n; Core.saveProfile(); };

  /* ---------- 🔥 연승 보너스 (v9) ----------
     localStorage 'md_win_streak' 에 현재 연승 기록.
     2연승 +50G · 3연승 +100G·💎5 · 5연승 이상 +200G·💎15 자동 지급, 패배 시 0으로 초기화. */
  Core.WIN_STREAK_KEY = 'md_win_streak';
  Core.getWinStreak = function () {
    const n = Math.floor(Number(S.get(Core.WIN_STREAK_KEY, 0)) || 0);
    return n > 0 ? n : 0;
  };
  Core.setWinStreak = function (n) { S.set(Core.WIN_STREAK_KEY, Math.max(0, n | 0)); };
  Core.streakBonusFor = function (n) {
    if (n >= 5) return { gold: 200, gems: 15 };
    if (n === 3) return { gold: 100, gems: 5 };
    if (n === 2) return { gold: 50, gems: 0 };
    return null;
  };
  Core.applyWinStreak = function (win) {
    const prev = Core.getWinStreak();
    if (!win) { Core.setWinStreak(0); return { streak: 0, prev, bonus: null }; }
    const streak = prev + 1;
    Core.setWinStreak(streak);
    const bonus = Core.streakBonusFor(streak);
    if (bonus) { if (bonus.gold) Core.addGold(bonus.gold); if (bonus.gems) Core.addGems(bonus.gems); }
    return { streak, prev, bonus };
  };

  /* ---------- decks ---------- */
  /* v11: 덱 슬롯 3개 → 5개 확장.
     저장된 데이터에 덱이 3개(또는 그 미만)만 있어도 1~3번 덱의 이름·카드·HOLD·전적을
     손대지 않고 그대로 보존하며, 부족한 4·5번 슬롯을 빈 '커스텀 덱'으로 보충한다. */
  Core.DECK_SLOTS = 5;
  Core.DECK_PRESET_SLOTS = 3;   /* 기본 제공 추천 덱은 1~3번 슬롯만. 4·5번은 빈 '커스텀 덱'으로 시작 */
  Core.ensureDecks = function (raw) {
    const want = Core.DECK_SLOTS;
    const src = (raw && Array.isArray(raw.slots)) ? raw.slots : [];
    const out = [];
    let changed = !(raw && Array.isArray(raw.slots));
    const normSlot = function (s, i) {
      let o = (s && typeof s === 'object') ? s : null;
      if (!o) { o = {}; changed = true; }
      if (!o.id) { o.id = 'slot' + i; changed = true; }
      if (!Array.isArray(o.cards)) { o.cards = []; changed = true; }
      if (!Array.isArray(o.hold)) { o.hold = []; changed = true; }
      if (!o.stats || typeof o.stats !== 'object') { o.stats = { w: 0, l: 0 }; changed = true; }
      if (typeof o.stats.w !== 'number') { o.stats.w = 0; changed = true; }
      if (typeof o.stats.l !== 'number') { o.stats.l = 0; changed = true; }
      const def = (i < Core.DECK_PRESET_SLOTS && i < MD.PRESETS.length) ? MD.PRESETS[i] : null;
      if (!o.name) { o.name = def ? def.name : '커스텀 덱'; changed = true; }
      return o;
    };
    const makeDefaultSlot = function (i) {
      changed = true;
      if (i < Core.DECK_PRESET_SLOTS && i < MD.PRESETS.length) {
        const p = MD.PRESETS[i];
        return { id: 'slot' + i, name: p.name, cards: p.cards.slice(), hold: [], stats: { w: 0, l: 0 } };
      }
      return { id: 'slot' + i, name: '커스텀 덱', cards: [], hold: [], stats: { w: 0, l: 0 } };
    };
    for (let i = 0; i < src.length; i++) out.push(normSlot(src[i], i));
    while (out.length < want) out.push(makeDefaultSlot(out.length));
    if (src.length !== out.length) changed = true;
    let act = (raw && raw.active != null) ? Math.floor(Number(raw.active)) : 0;
    if (!isFinite(act) || act < 0 || act >= out.length) { act = 0; changed = true; }
    const activeKey = (raw && raw.activeKey) ? raw.activeKey : 'slot0';
    if (!(raw && raw.activeKey)) changed = true;
    return { decks: { slots: out, active: act, activeKey: activeKey }, changed: changed };
  };
  Core.deckAttrSet = function (cards) {
    const s = new Set();
    (cards || []).forEach(id => { const c = MD.CARD[id]; if (c) s.add(c.attr); });
    return s;
  };
  Core.validateDeck = function (cards) {
    const errs = [];
    if (!cards || cards.length !== 12) errs.push('카드는 정확히 12장이어야 합니다');
    if (new Set(cards).size !== (cards || []).length) errs.push('같은 카드는 1장만 넣을 수 있습니다');
    if (Core.deckAttrSet(cards).size > 3) errs.push('최대 3속성까지만 조합할 수 있습니다');
    return errs;
  };
  /* ---------- 🎲 랜덤 채우기 (v11) ----------
     현재 덱에 이미 들어 있는 카드·HOLD 는 모두 그대로 두고, 남은 빈칸만
     보유 카드(Core.hasCard) 중에서 중복 없이 · 최대 3속성 규칙을 지켜 무작위로 채운다.
     · 3속성 이상: 그 속성 카드 중에서만 선택
     · 1~2속성: 기존 속성 중심 + 필요하면 보유가 많은 새 속성을 3속성 한도까지 추가
     · 빈 덱: 보유 카드가 많은 2~3속성을 가중 무작위로 골라 채움
     반환: 실제로 추가할 카드 id 배열 (최대 count 장) */
  Core.randomFill = function (cards, count) {
    const cur = Array.isArray(cards) ? cards : [];
    const room = Math.max(0, 12 - cur.length);
    let need = (count == null) ? room : Math.min(count, room);
    if (need <= 0) return [];
    const used = new Set(cur);
    const attrs = Core.deckAttrSet(cur);
    const pool = {};
    MD.ATTR_ORDER.forEach(a => { pool[a] = []; });
    MD.CARDS.forEach(c => {
      if (!c || !pool[c.attr] || used.has(c.id)) return;
      if (!Core.hasCard(c.id)) return;
      pool[c.attr].push(c.id);
    });
    const total = arr => arr.reduce((n, a) => n + pool[a].length, 0);
    let allow;
    if (cur.length === 0 || attrs.size === 0) {
      /* 빈 덱: 보유 카드가 많은 2~3속성 조합을 가중 무작위로 선택 */
      const avail = MD.ATTR_ORDER.filter(a => pool[a].length > 0);
      if (!avail.length) return [];
      const combos = [];
      const build = function (start, k, acc) {
        if (acc.length === k) { combos.push(acc.slice()); return; }
        for (let i = start; i < avail.length; i++) { acc.push(avail[i]); build(i + 1, k, acc); acc.pop(); }
      };
      if (avail.length >= 2) build(0, 2, []);
      if (avail.length >= 3) build(0, 3, []);
      if (!combos.length) combos.push(avail.slice());
      const fit = combos.filter(c => total(c) >= need);
      const list = fit.length ? fit : combos;
      const weights = list.map(c => Math.pow(total(c), 2) * (c.length === 2 ? 1.15 : 1));
      const sum = weights.reduce((x, y) => x + y, 0) || 1;
      let r = Math.random() * sum;
      allow = list[list.length - 1];
      for (let i = 0; i < list.length; i++) { r -= weights[i]; if (r <= 0) { allow = list[i]; break; } }
    } else if (attrs.size >= 3) {
      /* 이미 3속성: 그 3속성 카드 중에서만 랜덤 선택 */
      allow = MD.ATTR_ORDER.filter(a => attrs.has(a));
    } else {
      /* 1~2속성: 기존 속성 중심, 빈칸을 채우기에 후보가 부족하면 새 속성을 3속성 한도까지 추가 */
      allow = MD.ATTR_ORDER.filter(a => attrs.has(a));
      while (allow.length < 3 && total(allow) < need) {
        const rest = MD.ATTR_ORDER.filter(a => allow.indexOf(a) < 0 && pool[a].length > 0);
        if (!rest.length) break;
        const best = rest.map(a => ({ a: a, s: pool[a].length + Math.random() * 0.6 })).sort((x, y) => y.s - x.s)[0].a;
        allow.push(best);
      }
    }
    const cand = [];
    allow.forEach(a => { pool[a].forEach(id => cand.push({ id: id, a: a })); });
    for (let i = cand.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = cand[i]; cand[i] = cand[j]; cand[j] = t;
    }
    const take = Math.min(need, cand.length);
    /* 균형: 기존 속성 후보가 있는데 한 장도 안 뽑혔으면 마지막 한 장을 기존 속성 카드로 교체 */
    if (cur.length > 0 && attrs.size > 0 && attrs.size < 3 && take > 0) {
      let hasOld = false;
      for (let i = 0; i < take; i++) { if (attrs.has(cand[i].a)) { hasOld = true; break; } }
      if (!hasOld) {
        for (let i = take; i < cand.length; i++) {
          if (attrs.has(cand[i].a)) { const t = cand[i]; cand[i] = cand[take - 1]; cand[take - 1] = t; break; }
        }
      }
    }
    return cand.slice(0, take).map(x => x.id);
  };
  Core.activeDeck = function () {
    if (Core.decks.activeKey && Core.decks.activeKey.indexOf('preset:') === 0) {
      const pid = Core.decks.activeKey.slice(7);
      const p = MD.PRESETS.find(x => x.id === pid);
      if (p) return { key: 'preset:' + pid, name: p.name, cards: p.cards.slice(), stats: Core.getPresetStats(pid), isPreset: true };
    }
    const slot = Core.decks.slots[Core.decks.active] || Core.decks.slots[0];
    return { key: 'slot:' + slot.id, name: slot.name, cards: slot.cards.slice(), stats: slot.stats || { w: 0, l: 0 }, slot };
  };
  Core.getPresetStats = function (pid) { const m = S.get('md_preset_stats', {}); return m[pid] || { w: 0, l: 0 }; };
  Core.recordDeckResult = function (deckRef, win) {
    if (!deckRef) return;
    if (deckRef.indexOf('preset:') === 0) {
      const pid = deckRef.slice(7); const m = S.get('md_preset_stats', {});
      const s = m[pid] || { w: 0, l: 0 }; if (win) s.w++; else s.l++; m[pid] = s; S.set('md_preset_stats', m);
    } else if (deckRef.indexOf('slot:') === 0) {
      const sid = deckRef.slice(5);
      const slot = Core.decks.slots.find(x => x.id === sid);
      if (slot) { slot.stats = slot.stats || { w: 0, l: 0 }; if (win) slot.stats.w++; else slot.stats.l++; Core.saveDecks(); }
    }
  };

  /* ---------- missions ---------- */
  Core.today = function () {
    const d = new Date();
    const m = ('0' + (d.getMonth() + 1)).slice(-2), dd = ('0' + d.getDate()).slice(-2);
    return d.getFullYear() + '-' + m + '-' + dd;
  };
  Core.ensureMissions = function () {
    const today = Core.today();
    if (Core.missions.date !== today) {
      Core.missions = { date: today, progress: {}, claimed: {} };
      S.set('md_missions', Core.missions);
    }
  };
  Core.missionList = function () {
    Core.ensureMissions();
    return MD.missionsForDate(Core.missions.date).map(m => ({
      id: m.id, title: m.title, icon: m.icon, goal: m.goal, reward: m.reward,
      ev: m.ev, attr: m.attr || null,
      progress: Math.min(m.goal, Core.missions.progress[m.id] || 0),
      claimed: !!Core.missions.claimed[m.id]
    }));
  };
  Core.missionEvent = function (ev, n, extra) {
    Core.ensureMissions();
    const extra_ = extra || {};
    const list = MD.missionsForDate(Core.missions.date);
    list.forEach(m => {
      let hit = false;
      if (m.ev === ev) hit = true;
      if (m.ev === 'win' && ev === 'win') hit = true;
      if (m.ev === 'win_attr' && ev === 'win' && extra_.deckCards) {
        const cnt = (extra_.deckCards || []).filter(id => MD.CARD[id] && MD.CARD[id].attr === m.attr).length;
        if (cnt >= 6) hit = true;
      }
      if (!hit) return;
      if ((Core.missions.progress[m.id] || 0) >= m.goal) return;
      Core.missions.progress[m.id] = Math.min(m.goal, (Core.missions.progress[m.id] || 0) + (n || 1));
    });
    S.set('md_missions', Core.missions);
  };
  Core.claimMission = function (id) {
    const m = Core.missionList().find(x => x.id === id);
    if (!m || m.claimed || m.progress < m.goal) return false;
    Core.missions.claimed[id] = true; S.set('md_missions', Core.missions);
    if (m.reward.gold) Core.addGold(m.reward.gold);
    if (m.reward.gems) Core.addGems(m.reward.gems);
    return true;
  };

  /* ---------- packs ---------- */
  Core.rnd = () => Math.random();
  Core.rollRarity = function (odds) {
    const total = odds.reduce((s, o) => s + o[1], 0);
    let r = Math.random() * total;
    for (const [k, v] of odds) { r -= v; if (r <= 0) return k; }
    return odds[0][0];
  };
  Core.rollPack = function (packId) {
    const pack = MD.PACK_BY_ID[packId];
    const cards = [];
    /* v13: 👑 보스 한정(storyOnly) 카드는 rarity 'boss' 이면서 storyOnly — 뽑기 어디에서도 절대 등장하지 않는다 */
    const rollable = c => !c.storyOnly && c.rarity !== 'boss';
    const pool = MD.CARDS.filter(c => rollable(c) && (!pack.attr || c.attr === pack.attr));
    /* ✦ 태초(primordial)는 일반 등급 확률표(odds)에 넣지 않는다.
       오직 pack.primordialOdds(카드 1장당 %)의 별도 독립 추첨으로만 등장하며,
       당첨된 슬롯은 일반 확정 슬롯(보장 포함) 대신 태초 카드로 대체된다. */
    const poolNormal = pool.filter(c => c.rarity !== 'primordial');
    const primPool = pool.filter(c => c.rarity === 'primordial');
    const primRate = Math.max(0, pack.primordialOdds || 0) / 100;
    for (let i = 0; i < pack.count; i++) {
      if (primRate > 0 && primPool.length && Math.random() < primRate) {
        const defP = primPool[Math.floor(Math.random() * primPool.length)];
        cards.push({ id: defP.id });
        continue;
      }
      let rar = Core.rollRarity(pack.odds);
      if (pack.attr) rar = Core.rollRarity(pack.odds);
      if (rar === 'common' && pack.minRarity === 'rare') rar = 'rare';
      if (i === 0 && pack.guaranteeEpic) rar = (Math.random() < 0.22 ? 'legend' : (Math.random() < 0.08 ? 'hero' : 'epic'));
      if (i === 0 && pack.guaranteeLegend) rar = (Math.random() < 0.22 ? 'hero' : 'legend');
      let cands = poolNormal.filter(c => c.rarity === rar);
      if (!cands.length) cands = poolNormal.filter(c => c.rarity === (rar === 'hero' ? 'legend' : 'epic'));
      if (!cands.length) cands = poolNormal;
      if (!cands.length) cands = MD.CARDS.filter(c => rollable(c) && c.rarity !== 'primordial');
      const def = cands[Math.floor(Math.random() * cands.length)];
      cards.push({ id: def.id });
    }
    return cards;
  };  
  /* ---------- ⚗️ 카드 조합소 — 상위 등급 확정 조합 (✦ 태초·👑 보스는 절대 나오지 않음) ---------- */
  Core.rollCraft = function (toRarity) {
    if (!toRarity || toRarity === 'primordial' || toRarity === 'boss') return null;   // ✦ 태초 · 👑 보스는 조합 불가
    const pool = MD.CARDS.filter(c => c.rarity === toRarity && c.rarity !== 'primordial' && c.rarity !== 'boss' && !c.storyOnly);
    if (!pool.length) return null;
    const unowned = pool.filter(c => !Core.hasCard(c.id));      // 미보유 우선
    const pick = unowned.length ? unowned : pool;               // 전부 보유 시 중복
    return pick[Math.floor(Math.random() * pick.length)];
  };
  Core.craftCard = function (craftId) {
    const c = (MD.STARLIGHT.craft || []).find(x => x.id === craftId);
    if (!c) return { ok: false, error: 'no_craft' };
    if (Core.wallet.starlight < c.need) return { ok: false, error: 'no_starlight' };
    const def = Core.rollCraft(c.to);
    if (!def) return { ok: false, error: 'no_card' };
    Core.addStarlight(-c.need);
    const res = Core.addCard(def.id);
    return { ok: true, card: def, need: c.need, isNew: res.isNew, starlight: res.starlight, rarity: def.rarity };
  };
  /* ---------- v13: 👑 스토리 최고 난이도 보스 한정 카드 ----------
     storyOnly 카드는 오직 "🔥 최고 난이도"로 해당 장 보스를 격파해 hardCleared 에 들어갈 때만 1회 지급된다.
     (일반 난이도 클리어 · 기존 일반 클리어자 소급 지급 · 팩 · 조합소 · 아레나 어디에서도 지급되지 않음) */
  Core.isHardCleared = function (no) { return (Core.story.hardCleared || []).includes(no); };
  Core.grantHardBossCard = function (no) {
    if (Core.isHardCleared(no)) return null;
    /* v15: 보스 한정 카드가 없는 홀수 장(1·3·5·7·9·11장)도 최고 난이도로 처음 격파하면 hardCleared 기록은 반드시 저장한다. */
    Core.story.hardCleared.push(no);
    Core.saveStory();
    const card = MD.storyBossCard ? MD.storyBossCard(no) : null;
    if (!card || !card.storyOnly || card.bossStage !== no) return null;
    const res = Core.addCard(card.id);
    return { card: card, isNew: res.isNew, starlight: res.starlight };
  };
  Core.grantPackCards = function (rolled) {
    // apply ownership & returns enriched list
    return rolled.map(r => {
      const res = Core.addCard(r.id);
      const def = MD.CARD[r.id];
      return { id: r.id, isNew: res.isNew, starlight: res.starlight, rarity: def.rarity };
    });
  };
  /* ---------- v11: 보유 팩(미개봉 보관함) · ×10 뽑기/개봉 한도 ---------- */
  Core.PACK_BULK_MAX = 10;   /* 한 번에 최대 10팩(10회)까지 한꺼번에 뽑기/개봉 */
  Core.ownedPackCount = function (packId) { return Math.max(0, Math.floor(Number(Core.ownedPacks[packId]) || 0)); };
  Core.ownedPackTotal = function () { return Object.keys(Core.ownedPacks).reduce((n, k) => n + Core.ownedPackCount(k), 0); };
  Core.saveOwnedPacks = function () { S.set('md_packs_owned', Core.ownedPacks); };
  Core.addOwnedPack = function (packId, n) {
    if (!MD.PACK_BY_ID[packId]) return 0;
    const add = Math.max(1, Math.floor(Number(n) || 1));
    Core.ownedPacks[packId] = Core.ownedPackCount(packId) + add;
    Core.saveOwnedPacks();
    return Core.ownedPacks[packId];
  };
  Core.takeOwnedPack = function (packId, n) {
    const have = Core.ownedPackCount(packId);
    const take = Math.max(0, Math.min(have, Math.floor(Number(n) || 0)));
    if (take <= 0) return 0;
    if (have - take > 0) Core.ownedPacks[packId] = have - take; else delete Core.ownedPacks[packId];
    Core.saveOwnedPacks();
    return take;
  };
  /* 팩 여러 개를 한꺼번에 굴린다 (보유/구매 ×10 뽑기 공용). 최대 PACK_BULK_MAX 개 */
  Core.rollPacks = function (packId, times) {
    const n = Math.max(1, Math.min(Core.PACK_BULK_MAX, Math.floor(Number(times) || 1)));
    let out = [];
    for (let i = 0; i < n; i++) out = out.concat(Core.rollPack(packId));
    return out;
  };

  /* ---------- shared card value ---------- */
  Core.cardValue = function (id) { return MD.cardValue(id); };

  MD.Core = Core;
})(window.MD);
