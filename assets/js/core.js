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
  Core.decks = { slots: [], active: 0, activeKey: 'slot0' };
  Core.story = { cleared: [] };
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
    // decks
    const d = S.get('md_decks', null);
    if (d && d.slots && d.slots.length === 3) Core.decks = d;
    else {
      Core.decks = {
        slots: [
          { id: 'slot0', name: MD.PRESETS[0].name, cards: MD.PRESETS[0].cards.slice(), hold: [], stats: { w: 0, l: 0 } },
          { id: 'slot1', name: MD.PRESETS[1].name, cards: MD.PRESETS[1].cards.slice(), hold: [], stats: { w: 0, l: 0 } },
          { id: 'slot2', name: MD.PRESETS[2].name, cards: MD.PRESETS[2].cards.slice(), hold: [], stats: { w: 0, l: 0 } }
        ], active: 0, activeKey: 'slot0'
      };
      S.set('md_decks', Core.decks);
    }
    // story / arena / missions / stats
    Core.story = S.get('md_story', { cleared: [] });
    if (!Array.isArray(Core.story.cleared)) Core.story.cleared = [];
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
    const pool = MD.CARDS.filter(c => !pack.attr || c.attr === pack.attr);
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
      if (!cands.length) cands = MD.CARDS.filter(c => c.rarity !== 'primordial');
      const def = cands[Math.floor(Math.random() * cands.length)];
      cards.push({ id: def.id });
    }
    return cards;
  };  
  /* ---------- ⚗️ 카드 조합소 — 상위 등급 확정 조합 (✦ 태초는 절대 나오지 않음) ---------- */
  Core.rollCraft = function (toRarity) {
    if (!toRarity || toRarity === 'primordial') return null;   // ✦ 태초는 조합 불가 · 뽑기 전용
    const pool = MD.CARDS.filter(c => c.rarity === toRarity && c.rarity !== 'primordial');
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
  Core.grantPackCards = function (rolled) {
    // apply ownership & returns enriched list
    return rolled.map(r => {
      const res = Core.addCard(r.id);
      const def = MD.CARD[r.id];
      return { id: r.id, isNew: res.isNew, starlight: res.starlight, rarity: def.rarity };
    });
  };

  /* ---------- shared card value ---------- */
  Core.cardValue = function (id) { return MD.cardValue(id); };

  MD.Core = Core;
})(window.MD);
