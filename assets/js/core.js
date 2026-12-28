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
    /* v21: 카드 id → 일러스트 경로/URL (반실사·클래식 화풍 자동 반영 · 미니앱 data-URI 번들 포함) */
    cardUrl: function (cardId, style) {
      if (!cardId) return '';
      const c = (typeof MD !== 'undefined' && MD.CARD) ? MD.CARD[cardId] : null;
      const raw = (c && c.art) ? c.art : ('assets/cards/' + cardId + '.webp');
      return style ? Art.urlAs(style, raw) : Art.url(raw);
    },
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
  Core.me = { uid: 'local', name: '에린의 모험가', rating: 1000, wins: 0, losses: 0, exp: 0, role: 'member', online: false, avatarCard: '' };
  Core.wallet = { gold: MD.START_GOLD, gems: MD.START_GEMS, starlight: 0 };
  Core.owned = {};
  Core.ownedPacks = {};   /* v11: 보유(미개봉) 팩 보관함 — ×10 개봉 지원 */
  Core.variants = {};     /* v63: 🧬 보유 변종 카드 보관함 — { 'g_goblin_ten#+1': 1, ... } (localStorage md_variants) */
  Core.decks = { slots: [], active: 0, activeKey: 'slot0' };
  Core.story = { cleared: [], hardCleared: [] };
  Core.arena = { best: 0, run: null };
  Core.missions = { date: '', progress: {}, claimed: {} };
  Core.stats = { wins: 0, losses: 0, winsByMode: {}, spells: 0, levelups: 0, summons: 0, packs: 0, recalls: 0, discards: 0 };
  Core.initialData = null;
  Core.AVATAR_KEY = 'md_avatar_card';   /* v21: 프로필 사진(보유 카드 id 또는 ''=기본 초상화) */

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
    if (p) {
      Core.me.name = p.name || Core.me.name;
      /* v29: 재접속 시 md_profile.exp 를 복원하지 않아 매 접속마다 Lv.1 로 리셋되던 버그 수정 */
      Core.me.exp = Math.max(0, Number(p.exp) || 0);
    }
    else S.set('md_profile', { name: Core.me.name, exp: 0 });
    // wallet
    const w = S.get('md_wallet', null);
    if (w) Core.wallet = Object.assign({ gold: MD.START_GOLD, gems: MD.START_GEMS, starlight: 0 }, w);
    else S.set('md_wallet', Core.wallet);
    // owned
    const o = S.get('md_owned', null);
    if (o && typeof o === 'object') Core.owned = o;
    else { Core.owned = {}; MD.STARTER_OWNED.forEach(id => { Core.owned[id] = 1; }); S.set('md_owned', Core.owned); }
    /* v63: 🧬 변종 보관함 복원 + 대표 변종 3종 1회 지급 */
    Core.loadVariants();
    try { Core.grantStarterVariants(); } catch (e) { }
    /* v21: 프로필 사진(아바타) — localStorage['md_avatar_card'] 우선, 없으면 md_profile.avatarCard.
       보유하지 않은 카드(또는 없는 카드)면 기본 모험가 초상화('')로 되돌린다. */
    let avRaw = null;
    try { avRaw = localStorage.getItem(Core.AVATAR_KEY); } catch (e) { }
    if (avRaw != null) {
      try { const j = JSON.parse(avRaw); if (typeof j === 'string') avRaw = j; } catch (e) { }
    } else if (p && p.avatarCard != null) avRaw = String(p.avatarCard);
    Core.me.avatarCard = (avRaw && MD.CARD[avRaw] && (Core.owned[avRaw] || 0) > 0) ? avRaw : '';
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
    /* v23: 히든 시즌 5 완주 칭호 보관 */
    if (Core.story.hiddenTitle == null) Core.story.hiddenTitle = false;
    /* v73: 히든 시즌 6 완주 칭호 보관 */
    if (Core.story.season6Title == null) Core.story.season6Title = false;
    Core.arena = S.get('md_arena', { best: 0, run: null });
    Core.stats = Object.assign(Core.stats, S.get('md_stats', {}));
    /* v29: 경험치 리셋 버그 핫픽스 — 이전 버전은 재접속마다 Core.me.exp 를 0 으로 두고 saveProfile() 로 md_profile.exp 까지
       0 으로 덮어썼다. 업데이트 직후 1회에 한해, exp 가 0 인데 전적(wins/losses)이 남아 있는 유저의 경험치를
       실제 전투 지급 규칙의 최소치(승리 40 · 패배 15 — 빠른 대전 초급 승리 40 / 모든 패배 15)로 보수적으로 추정해 복구한다.
       · 이미 exp > 0 이거나 전적이 없는 유저는 건드리지 않는다.
       · md_exp_repair_v29 플래그로 1회만 실행한다. */
    try {
      if (!S.get('md_exp_repair_v29', false)) {
        const stw = Math.max(0, Math.floor(Number(Core.stats.wins) || 0));
        const stl = Math.max(0, Math.floor(Number(Core.stats.losses) || 0));
        if ((Number(Core.me.exp) || 0) === 0 && (stw > 0 || stl > 0)) {
          Core.me.exp = stw * 40 + stl * 15;
          Core.saveProfile();
        }
        S.set('md_exp_repair_v29', true);
      }
    } catch (e) { }
    Core.ensureMissions();
    try { MD.Art.apply(); } catch (e) { }
    Core.syncMe();
  };
  Core.saveProfile = function () {
    /* v29: exp 가 undefined/NaN 이 되어 저장값을 오염시키지 않도록 항상 0 이상의 숫자로 보정 */
    Core.me.exp = Math.max(0, Number(Core.me.exp) || 0);
    S.set('md_profile', { name: Core.me.name, exp: Core.me.exp, avatarCard: Core.me.avatarCard || '' });
  };

  /* ---------- v21: 프로필 사진(아바타) ----------
     localStorage['md_avatar_card'] = 카드 id(예: 'l_morrighan') 또는 ''(기본 모험가 초상화).
     · Core.me.avatarCard + md_profile.avatarCard 에도 함께 저장한다.
     · 선택은 내가 보유한 카드(Core.hasCard)만 가능. 프로필·로비·전투 내 영웅 초상화가 모두 Core.avatarUrl() 을 쓴다. */
  Core.AVATAR_KEY = 'md_avatar_card';
  Core.avatarCardId = function () {
    const id = (Core.me && Core.me.avatarCard) || '';
    if (!id) return '';
    return (MD.CARD[id] && Core.hasCard(id)) ? id : '';
  };
  Core.avatarImgPath = function () {
    const id = Core.avatarCardId();
    if (id) return MD.CARD[id].art || ('assets/cards/' + id + '.webp');
    /* v81: 프로필 사진을 고르지 않았으면 장착한 영웅 스킨 초상(로비·전투·아레나 공통) */
    if (Core.heroSkinImg) return Core.heroSkinImg();
    return (MD.PLAYER_HERO && MD.PLAYER_HERO.img) || 'assets/bg/portraits/hero_player.webp';
  };
  Core.avatarUrl = function (style) {
    const path = Core.avatarImgPath();
    return style ? MD.Art.urlAs(style, path) : MD.Art.url(path);
  };
  Core.setAvatarCard = function (id) {
    id = id ? String(id) : '';
    if (id && (!MD.CARD[id] || !Core.hasCard(id))) return false;
    Core.me.avatarCard = id;
    try { localStorage.setItem(Core.AVATAR_KEY, id); } catch (e) { }
    Core.saveProfile();
    return true;
  };

  /* ---------- v24: 🎭 영웅 선택 시스템 (localStorage['md_hero_class']) ----------
     adventurer(⚔️ 기본 모험가 · 밸런스형) / sage(🔮 아케인 현자 · 스펠 강화형) / guardian(🌟 원소의 수호자 · 속성 특화형) */
  Core.HERO_CLASS_KEY = 'md_hero_class';
  Core.heroClassId = function () {
    let v = null;
    try { v = localStorage.getItem(Core.HERO_CLASS_KEY); } catch (e) { v = null; }
    if (v != null) { try { v = JSON.parse(v); } catch (e) { } }
    if (!v || !(MD.HERO_CLASSES || []).some(h => h.id === v)) v = 'adventurer';
    return v;
  };
  Core.setHeroClass = function (id) {
    if (!(MD.HERO_CLASSES || []).some(h => h.id === id)) id = 'adventurer';
    try { localStorage.setItem(Core.HERO_CLASS_KEY, id); } catch (e) { }
    return id;
  };
  Core.heroClassInfo = function (id) {
    const list = MD.HERO_CLASSES || [];
    const want = id || Core.heroClassId();
    return list.find(h => h.id === want) || list[0] || { id: 'adventurer', name: '기본 모험가', icon: '⚔️', tag: '밸런스형', short: '모험가', desc: '기본 효과 없음', effect: '' };
  };
  Core.heroClassActive = function (clsId, cards) {
    const cls = Core.heroClassInfo(clsId);
    if (cls.id !== 'guardian') return true;
    return Core.deckAttrSet(cards || []).size === 1;
  };
  Core.isSageHero = function () { return Core.heroClassId() === 'sage'; };

  /* ---------- v81: 🎭 영웅 스킨 & 고유 스킬(필살기) (localStorage['md_hero_skin']) ----------
     5속성 대표 영웅 스킨(gold_knight · mana_sage · light_saint · abyss_noble · forest_guardian).
     · md_hero_skin 은 md_ 접두사라 v34 백업·복원에 자동 포함된다.
     · 스킨을 장착하면 그 초상이 로비·전투·아레나 영웅 초상(Core.avatarUrl)에 반영되고,
       전투 중 내 턴에 1회 고유 필살기(행동 소모 0)를 쓸 수 있다. */
  Core.HERO_SKIN_KEY = 'md_hero_skin';
  Core.heroSkinId = function () {
    let v = null;
    try { v = localStorage.getItem(Core.HERO_SKIN_KEY); } catch (e) { v = null; }
    if (v != null) { try { v = JSON.parse(v); } catch (e) { } }
    if (!v || !(MD.HERO_SKINS || []).some(h => h.id === v)) v = MD.HERO_SKIN_DEFAULT || ((MD.HERO_SKINS && MD.HERO_SKINS[0]) ? MD.HERO_SKINS[0].id : '');
    return v;
  };
  Core.heroSkinInfo = function (id) {
    const list = MD.HERO_SKINS || [];
    const want = id || Core.heroSkinId();
    return list.find(h => h.id === want) || list[0] || null;
  };
  Core.heroSkinImg = function (id) {
    const s = Core.heroSkinInfo(id);
    return (s && s.img) || (MD.PLAYER_HERO && MD.PLAYER_HERO.img) || 'assets/bg/portraits/hero_player.webp';
  };
  /* AI·추천용 — 덱에서 가장 많이 쓰인 속성의 영웅 스킨 id */
  Core.heroSkinForDeck = function (deck) {
    const cnt = {};
    (deck || []).forEach(function (id) { const c = MD.CARD[id]; if (c) cnt[c.attr] = (cnt[c.attr] || 0) + 1; });
    let best = null, bn = 0;
    (MD.HERO_SKINS || []).forEach(function (s) { const n = cnt[s.attr] || 0; if (n > bn) { bn = n; best = s; } });
    return (best || Core.heroSkinInfo() || { id: 'gold_knight' }).id;
  };
  Core.setHeroSkin = function (id) {
    if (!(MD.HERO_SKINS || []).some(h => h.id === id)) id = MD.HERO_SKIN_DEFAULT || ((MD.HERO_SKINS && MD.HERO_SKINS[0]) ? MD.HERO_SKINS[0].id : 'gold_knight');
    try { localStorage.setItem(Core.HERO_SKIN_KEY, id); } catch (e) { }
    /* 스킨을 장착하면 예전에 고른 프로필 사진(보유 카드 아바타)이 가려도 새 영웅 초상이 바로 보이도록 아바타 카드를 비운다 */
    try {
      if (Core.me && Core.me.avatarCard) {
        Core.me.avatarCard = '';
        try { localStorage.setItem(Core.AVATAR_KEY, ''); } catch (e2) { }
        Core.saveProfile();
      }
    } catch (e3) { }
    return id;
  };

  /* ---------- v25: ✨ 처치(소멸) 이펙트 상점 · 장착 (localStorage['md_ko_fx_owned'] / ['md_ko_fx_equipped']) ----------
     · md_ko_fx_owned: 보유한 KO_FX id 배열(JSON, 기본 ['default']), md_ko_fx_equipped: 장착한 id(기본 'default')
     · buyKoFx(id, currency?) → 재화(골드/다이아/별빛) 차감 후 보유 목록에 추가 · 부족 시 { ok:false, error:'insufficient', costs }
     · equipKoFx(id) → 보유한 이펙트만 장착 · ownsKoFx(id) / koFxEquipped() */
  Core.KO_FX_OWNED_KEY = 'md_ko_fx_owned';
  Core.KO_FX_EQUIPPED_KEY = 'md_ko_fx_equipped';
  Core.koFxCatalog = function () { return MD.KO_FX || []; };
  Core.koFxInfo = function (id) {
    const list = MD.KO_FX || [];
    for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  };
  Core.koFxOwnedList = function () {
    let raw = null;
    try { raw = localStorage.getItem(Core.KO_FX_OWNED_KEY); } catch (e) { raw = null; }
    let arr = null;
    if (raw != null) { try { arr = JSON.parse(raw); } catch (e) { arr = null; } }
    if (!Array.isArray(arr)) arr = ['default'];
    const out = ['default'];
    arr.forEach(function (id) { if (id && out.indexOf(id) < 0 && Core.koFxInfo(id)) out.push(id); });
    return out;
  };
  Core.ownsKoFx = function (id) { return !!id && Core.koFxOwnedList().indexOf(id) >= 0; };
  Core.koFxEquipped = function () {
    let v = null;
    try { v = localStorage.getItem(Core.KO_FX_EQUIPPED_KEY); } catch (e) { v = null; }
    if (v != null) { try { const j = JSON.parse(v); if (typeof j === 'string') v = j; } catch (e) { } }
    if (typeof v !== 'string') v = '';
    v = v.replace(/^"/, '').replace(/"$/, '').trim();
    if (!v || !Core.koFxInfo(v) || !Core.ownsKoFx(v)) v = 'default';
    return v;
  };
  Core.koFxCosts = function (id) {
    const info = Core.koFxInfo(id);
    if (!info || !info.cost) return [];
    const c = info.cost, out = [];
    if (c.gold) out.push({ cur: 'gold', n: c.gold });
    if (c.gems) out.push({ cur: 'gems', n: c.gems });
    if (c.starlight) out.push({ cur: 'starlight', n: c.starlight });
    return out;
  };
  Core.koFxCostText = function (id) {
    const costs = Core.koFxCosts(id);
    if (!costs.length) return '무료';
    return costs.map(function (c) { return c.cur === 'gold' ? ('💰 ' + c.n + ' G') : c.cur === 'gems' ? ('💎 ' + c.n) : ('✨ ' + c.n + ' 별빛'); }).join(' 또는 ');
  };
  Core.hasCurrency = function (cur, n) {
    const w = Core.wallet;
    if (cur === 'gold') return (w.gold || 0) >= n;
    if (cur === 'gems') return (w.gems || 0) >= n;
    return (w.starlight || 0) >= n;
  };
  Core.payCurrency = function (cur, n) {
    if (cur === 'gold') Core.addGold(-n);
    else if (cur === 'gems') Core.addGems(-n);
    else Core.addStarlight(-n);
  };
  Core.buyKoFx = function (id, currency) {
    const info = Core.koFxInfo(id);
    if (!info) return { ok: false, error: 'no_fx' };
    if (Core.ownsKoFx(id)) return { ok: false, error: 'owned' };
    const costs = Core.koFxCosts(id);
    let opt = null;
    if (currency) { for (let i = 0; i < costs.length; i++) if (costs[i].cur === currency) opt = costs[i]; }
    else { for (let i = 0; i < costs.length; i++) if (Core.hasCurrency(costs[i].cur, costs[i].n)) { opt = costs[i]; break; } }
    if (costs.length && (!opt || !Core.hasCurrency(opt.cur, opt.n))) return { ok: false, error: 'insufficient', costs: costs };
    if (opt) Core.payCurrency(opt.cur, opt.n);
    const list = Core.koFxOwnedList(); list.push(id);
    try { localStorage.setItem(Core.KO_FX_OWNED_KEY, JSON.stringify(list)); } catch (e) { }
    return { ok: true, id: id, currency: opt ? opt.cur : 'free', cost: opt ? opt.n : 0 };
  };
  Core.equipKoFx = function (id) {
    if (!Core.koFxInfo(id) || !Core.ownsKoFx(id)) return { ok: false, error: 'not_owned' };
    try { localStorage.setItem(Core.KO_FX_EQUIPPED_KEY, id); } catch (e) { }
    return { ok: true, id: id };
  };
  /* ---------- v26: 📅 31일 출석 보상 (localStorage['md_attendance'] · Asia/Seoul 날짜 기준) ----------
     저장 구조: { day: 0~31, lastDate: 'YYYY-MM-DD', claimedDays: [1..day] }
     · attendanceToday()      — 한국 시간(UTC+9) 기준 오늘 날짜 'YYYY-MM-DD'
     · attendanceState()      — 정규화된 출석 상태 반환
     · canClaimAttendance()   — 오늘 아직 안 받았고 31일 미만이면 true (하루 1회)
     · claimAttendance()      — 오늘 보상 1일차 지급 → 31일차 도달 시 s_dormammu 확정 지급
     · resetAttendance() / attendanceAdvanceTest() — 운영자(GM) 전용 테스트 도구 */
  Core.ATTENDANCE_KEY = 'md_attendance';
  Core.ATTENDANCE_TOTAL = 31;
  Core.attendanceToday = function () {
    /* 한국 시간은 UTC+9 고정(서머타임 없음) — 기기 시간대와 무관하게 서울 날짜를 계산한다 */
    const kst = new Date(Date.now() + 9 * 3600 * 1000);
    return kst.toISOString().slice(0, 10);
  };
  Core.attendanceState = function () {
    let raw = null;
    try { raw = S.get(Core.ATTENDANCE_KEY, null); } catch (e) { raw = null; }
    if (!raw || typeof raw !== 'object') raw = {};
    let days = Array.isArray(raw.claimedDays) ? raw.claimedDays.map(function (d) { return Math.floor(Number(d)) || 0; }).filter(function (d) { return d >= 1 && d <= 31; }) : [];
    let day = Math.floor(Number(raw.day) || 0);
    if (!days.length && day > 0) { for (let i = 1; i <= Math.min(31, day); i++) days.push(i); }
    const maxDay = days.length ? Math.max.apply(null, days) : 0;
    day = Math.max(0, Math.min(31, Math.max(day, maxDay)));
    days = days.filter(function (d, i, arr) { return arr.indexOf(d) === i; }).sort(function (a, b) { return a - b; });
    return { day: day, lastDate: (typeof raw.lastDate === 'string') ? raw.lastDate : '', claimedDays: days };
  };
  Core.saveAttendance = function (st) { S.set(Core.ATTENDANCE_KEY, st); };
  Core.attendanceReward = function (day) {
    return (MD.attendanceReward ? MD.attendanceReward(day) : ((MD.ATTENDANCE_REWARDS || [])[day - 1] || null));
  };
  Core.attendanceRewardText = function (rw) {
    return (MD.attendanceRewardText ? MD.attendanceRewardText(rw) : '');
  };
  Core.attendanceClaimedToday = function () {
    const st = Core.attendanceState();
    return st.lastDate === Core.attendanceToday();
  };
  Core.canClaimAttendance = function () {
    const st = Core.attendanceState();
    return st.day < 31 && st.lastDate !== Core.attendanceToday();
  };
  Core.attendanceNextDay = function () {
    const st = Core.attendanceState();
    return st.day >= 31 ? 31 : st.day + 1;
  };
  Core._grantAttendanceReward = function (day) {
    const rw = Core.attendanceReward(day);
    if (!rw) return null;
    const got = { day: day, gold: 0, gems: 0, starlight: 0, packs: [], card: null, isNew: false };
    if (rw.gold) { Core.addGold(rw.gold); got.gold = rw.gold; }
    if (rw.gems) { Core.addGems(rw.gems); got.gems = rw.gems; }
    if (rw.starlight) { Core.addStarlight(rw.starlight); got.starlight = rw.starlight; }
    (rw.packs || []).forEach(function (pid) { if (Core.addOwnedPack(pid, 1)) got.packs.push(pid); });
    if (rw.card && MD.CARD[rw.card]) {
      if (Core.hasCard(rw.card)) { Core.owned[rw.card] = Core.owned[rw.card] || 1; Core.saveOwned(); got.isNew = false; }
      else { const res = Core.addCard(rw.card); got.isNew = !!res.isNew; }
      got.card = rw.card;
    }
    return got;
  };
  Core.claimAttendance = function () {
    const st = Core.attendanceState();
    if (st.day >= 31) return { ok: false, error: 'complete', state: st };
    const today = Core.attendanceToday();
    if (st.lastDate === today) return { ok: false, error: 'already', state: st };
    const next = st.day + 1;
    const got = Core._grantAttendanceReward(next);
    st.day = next; st.lastDate = today;
    if (st.claimedDays.indexOf(next) < 0) st.claimedDays.push(next);
    st.claimedDays.sort(function (a, b) { return a - b; });
    Core.saveAttendance(st);
    return { ok: true, day: next, reward: Core.attendanceReward(next), got: got, state: st, complete: next >= 31 };
  };
  Core.resetAttendance = function () {
    const st = { day: 0, lastDate: '', claimedDays: [] };
    Core.saveAttendance(st);
    return st;
  };
  Core.attendanceAdvanceTest = function () {
    /* 운영자(GM) 테스트: 날짜 제약 없이 다음 일차 보상을 즉시 지급 (+1일) — 마지막 날짜(lastDate)는 건드리지 않는다 */
    const st = Core.attendanceState();
    if (st.day >= 31) return { ok: false, error: 'complete', state: st };
    const next = st.day + 1;
    const got = Core._grantAttendanceReward(next);
    st.day = next;
    if (st.claimedDays.indexOf(next) < 0) st.claimedDays.push(next);
    st.claimedDays.sort(function (a, b) { return a - b; });
    Core.saveAttendance(st);
    return { ok: true, day: next, reward: Core.attendanceReward(next), got: got, state: st, complete: next >= 31 };
  };
  /* ---------- v66: 🎄 2026 크리스마스 이벤트 — 특별 신화 「성탄의 약속」 1장 지급 ----------
     · localStorage['md_xmas_2026_gift'] 플래그가 없으면 로비 상단 이벤트 배너에서 1장 수령(자동 지급 아님).
     · xmasGiftClaimed()   — 이미 수령했는지 (true 또는 { claimed:true } 둘 다 인정)
     · canClaimXmasGift()  — 아직 안 받았으면 true
     · claimXmasGift()     — l_christmas_promise 1장 지급 + md_xmas_2026_gift 저장 (재호출·재로딩 시 중복 지급 0)
     · 기존 카드/저장값은 건드리지 않고 Core.addCard 만 사용 · md_ 접두사라 v34 백업에도 자동 포함된다. */
  Core.XMAS_GIFT_KEY = 'md_xmas_2026_gift';
  Core.XMAS_GIFT_CARD = 'l_christmas_promise';
  Core.xmasGiftClaimed = function () {
    let v = null;
    try { v = S.get(Core.XMAS_GIFT_KEY, null); } catch (e) { v = null; }
    if (v === true) return true;
    return !!(v && typeof v === 'object' && v.claimed);
  };
  Core.canClaimXmasGift = function () { return !Core.xmasGiftClaimed(); };
  Core.claimXmasGift = function () {
    if (Core.xmasGiftClaimed()) return { ok: false, error: 'already' };
    const def = MD.CARD[Core.XMAS_GIFT_CARD];
    if (!def) return { ok: false, error: 'no_card' };
    const res = Core.addCard(Core.XMAS_GIFT_CARD);
    let at = '';
    try { at = new Date().toISOString(); } catch (e) { at = ''; }
    S.set(Core.XMAS_GIFT_KEY, { claimed: true, at: at, card: Core.XMAS_GIFT_CARD });
    return { ok: true, card: def, id: Core.XMAS_GIFT_CARD, isNew: !!res.isNew, starlight: res.starlight || 0, count: Core.owned[Core.XMAS_GIFT_CARD] || 0 };
  };
  /* ---------- v77: 🌅 2027 신년 이벤트 — 특별 신화 「새해의 여명」 1장 지급 ----------
     · localStorage['md_newyear_2027_gift'] 플래그가 없으면 로비 신년 이벤트 배너에서 1장 수령(자동 지급 아님).
     · newyearGiftClaimed()   — 이미 수령했는지 (true 또는 { claimed:true } 둘 다 인정)
     · canClaimNewyearGift()  — 아직 안 받았으면 true
     · claimNewyearGift()     — l_newyear_dawn 1장 지급 + md_newyear_2027_gift 저장 (재호출·재로딩 시 중복 지급 0)
     · xmas 패턴 그대로 · Core.addCard 만 사용 · md_ 접두사라 v34 백업에도 자동 포함된다. */
  Core.NEWYEAR_GIFT_KEY = 'md_newyear_2027_gift';
  Core.NEWYEAR_GIFT_CARD = 'l_newyear_dawn';
  Core.newyearGiftClaimed = function () {
    let v = null;
    try { v = S.get(Core.NEWYEAR_GIFT_KEY, null); } catch (e) { v = null; }
    if (v === true) return true;
    return !!(v && typeof v === 'object' && v.claimed);
  };
  Core.canClaimNewyearGift = function () { return !Core.newyearGiftClaimed(); };
  Core.claimNewyearGift = function () {
    if (Core.newyearGiftClaimed()) return { ok: false, error: 'already' };
    const def = MD.CARD[Core.NEWYEAR_GIFT_CARD];
    if (!def) return { ok: false, error: 'no_card' };
    const res = Core.addCard(Core.NEWYEAR_GIFT_CARD);
    let at = '';
    try { at = new Date().toISOString(); } catch (e) { at = ''; }
    S.set(Core.NEWYEAR_GIFT_KEY, { claimed: true, at: at, card: Core.NEWYEAR_GIFT_CARD });
    return { ok: true, card: def, id: Core.NEWYEAR_GIFT_CARD, isNew: !!res.isNew, starlight: res.starlight || 0, count: Core.owned[Core.NEWYEAR_GIFT_CARD] || 0 };
  };

  /* ---------- v26: 🎚️ 스토리 난이도 1~10단계 (localStorage['md_story_diff_level'] · 기본 6단계 ×1.12) ----------
     · storyDiffLevel()      — 저장된 단계(1~10), 없으면 기본 6
     · setStoryDiffLevel(lv) — 1~10 으로 정규화해 즉시 저장
     · storyDiffMult()       — 현재 배율(예: 6단계 1.12)
     · storyBossHp(baseHp)   — Math.round(baseHp × mult) — 표시·전투 HP 공용(딱 한 번만 적용) */
  Core.STORY_DIFF_KEY = (MD.STORY_DIFF_KEY || 'md_story_diff_level');
  Core.storyDiffLevel = function () {
    let v = null;
    try { v = S.get(Core.STORY_DIFF_KEY, null); } catch (e) { v = null; }
    if (v == null) {
      try { v = localStorage.getItem(Core.STORY_DIFF_KEY); } catch (e) { v = null; }
      if (v != null) { try { v = JSON.parse(v); } catch (e) { } }
    }
    let n = Math.round(Number(v));
    if (!isFinite(n) || n < 1 || n > 10) n = MD.STORY_DIFF_DEFAULT || 6;
    return n;
  };
  Core.setStoryDiffLevel = function (lv) {
    let n = Math.round(Number(lv));
    if (!isFinite(n)) n = MD.STORY_DIFF_DEFAULT || 6;
    n = Math.max(1, Math.min(10, n));
    try { localStorage.setItem(Core.STORY_DIFF_KEY, JSON.stringify(n)); } catch (e) { }
    return n;
  };
  Core.storyDiffInfo = function (lv) {
    const n = (lv == null) ? Core.storyDiffLevel() : Math.max(1, Math.min(10, Math.round(Number(lv)) || 6));
    return MD.storyDiffInfo ? MD.storyDiffInfo(n) : { lv: n, mult: 1, name: '', desc: '' };
  };
  Core.storyDiffMult = function () {
    const inf = Core.storyDiffInfo();
    return inf && isFinite(inf.mult) ? inf.mult : 1;
  };
  Core.storyBossHp = function (baseHp) {
    return Math.max(1, Math.round((Number(baseHp) || 0) * Core.storyDiffMult()));
  };
  /* ---------- v33: 🎚️ 원격 실시간 난이도 제어 상태 (web-stats.js 가 JSONP로 읽어 갱신) ----------
     · md_remote_diff_ts — 마지막으로 적용한 원격 명령의 서버 시각(ms, JSON 숫자)
     · md_remote_diff_lv — 마지막으로 적용한 원격 값 ('4' … '10' | 'default')
     실제 난이도 자체는 md_story_diff_level 에 Core.setStoryDiffLevel 로 저장된다. */
  Core.REMOTE_DIFF_TS_KEY = 'md_remote_diff_ts';
  Core.REMOTE_DIFF_LV_KEY = 'md_remote_diff_lv';
  Core.remoteDiffState = function () {
    let ts = 0, lv = null;
    try { ts = Number(S.get(Core.REMOTE_DIFF_TS_KEY, 0)) || 0; } catch (e) { ts = 0; }
    try { lv = S.get(Core.REMOTE_DIFF_LV_KEY, null); } catch (e) { lv = null; }
    return { ts: ts, lv: lv, level: Core.storyDiffLevel(), mult: Core.storyDiffMult() };
  };
  /* ---------- v35: 👑 원격 서브 관리자 (전체 GM 권한) ----------
     · md_remote_subadmin — '1' (지정) | '0' (해제)  (localStorage 원문 문자열)
     · md_remote_role_ts  — 마지막으로 적용한 원격 역할 명령의 서버 시각(ms, JSON 숫자)
     관리자 페이지가 UsageLogs 시트에 남기는 __mdrole__<pid> 제어 행을 web-stats.js 가
     기존 __mddiff__ JSONP 요청 1회에서 함께 읽어 갱신한다(추가 네트워크 요청 0).
     · Core.isRemoteSubAdmin()  — 원격 서브 관리자 여부
     · Core.isLocalAdminUnlocked() — 이 기기에서 PIN 패스프레이즈로 직접 해제한 본체 GM 여부
     · Core.isOwner() — 본체 GM(PIN) 또는 원격 서브 관리자 → 전체 GM 권한 ON */
  Core.REMOTE_SUBADMIN_KEY = 'md_remote_subadmin';
  Core.REMOTE_ROLE_TS_KEY = 'md_remote_role_ts';
  Core.isRemoteSubAdmin = function () {
    try {
      const v = localStorage.getItem(Core.REMOTE_SUBADMIN_KEY);
      if (v == null) return false;
      const s = String(v).replace(/"/g, '').trim().toLowerCase();
      return s === '1' || s === 'true' || s === 'on';
    } catch (e) { return false; }
  };
  Core.isLocalAdminUnlocked = function () {
    try {
      if (typeof window !== 'undefined' && window.IS_WEB_BUILD && window.MDWeb && window.MDWeb.admin) {
        if (window.MDWeb.admin.localUnlocked) return !!window.MDWeb.admin.localUnlocked();
        return !!(window.MDWeb.admin.unlocked && window.MDWeb.admin.unlocked());
      }
      return false;
    } catch (e) { return false; }
  };
  Core.remoteRoleState = function () {
    let ts = 0;
    try { ts = Number(String(localStorage.getItem(Core.REMOTE_ROLE_TS_KEY) || '0').replace(/"/g, '')) || 0; } catch (e) { ts = 0; }
    return { ts: ts, subadmin: Core.isRemoteSubAdmin(), localGm: Core.isLocalAdminUnlocked() };
  };
  Core.saveWallet = function () { S.set('md_wallet', Core.wallet); };
  Core.saveOwned = function () { S.set('md_owned', Core.owned); };

  /* ---------- v63: 🧬 변종 카드 시스템 (localStorage['md_variants']) ----------
     · md_variants 는 md_ 접두사라 v34 백업·복원(Core.exportSaveData/importSaveData)에 자동 포함된다.
     · 변종 카드 키: '<기본ID>#<태그>' (태그: '+1' | '-1' | 'G' | 'M' | 'L' | 'D' | 'N')
     · 대표 변종 3종(MD.VARIANT_STARTERS)은 첫 부팅 때 1회 무료 지급(md_variants_init_v63 플래그).
     · 변종 제작: Core.createVariant(baseId, tag) — 보유 기본 카드 필요 · 골드 소모(상점 가격 MD.VARIANT_SHOP)
     · v110: 🔄 속성 변종(#G/#M/#L/#D/#N)은 기본 카드 1장을 소모해 변환 — 변환 후 기본 카드가 0장이 되면 덱 슬롯의 기본 카드를 새 변종으로 자동 교체
     · 변종 부스터: Core.buyVariantBooster() — 보유 카드 1종의 미보유 변종 1장을 무작위 획득(MD.VARIANT_SHOP.booster.gold) */
  Core.VARIANT_INIT_KEY = 'md_variants_init_v63';
  Core.loadVariants = function () {
    const raw = S.get('md_variants', null);
    const out = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      Object.keys(raw).forEach(function (vid) {
        const n = Math.floor(Number(raw[vid]) || 0);
        if (n > 0 && MD.isVariantId && MD.isVariantId(vid)) out[vid] = n;
      });
    }
    Core.variants = out;
    return out;
  };
  Core.saveVariants = function () { S.set('md_variants', Core.variants); };
  Core.hasVariant = function (vid) { return !!vid && (Core.variants[vid] || 0) > 0; };
  Core.ownsVariant = Core.hasVariant;
  Core.variantOwnedIds = function () {
    return Object.keys(Core.variants).filter(function (vid) { return (Core.variants[vid] || 0) > 0 && MD.isVariantId(vid); });
  };
  Core.variantCount = function () { return Core.variantOwnedIds().length; };
  Core.ownedVariantsOf = function (baseId) {
    return Core.variantOwnedIds().filter(function (vid) { return MD.splitVariantId(vid).baseId === baseId; });
  };
  Core.grantVariant = function (vid) {
    if (!MD.isVariantId(vid)) return false;
    Core.variants[vid] = (Core.variants[vid] || 0) + 1;
    Core.saveVariants();
    return true;
  };
  Core.grantStarterVariants = function () {
    if (S.get(Core.VARIANT_INIT_KEY, false)) return false;
    let added = 0;
    (MD.VARIANT_STARTERS || []).forEach(function (vid) {
      if (MD.isVariantId(vid) && !(Core.variants[vid] > 0)) { Core.variants[vid] = 1; added++; }
    });
    if (added) Core.saveVariants();
    S.set(Core.VARIANT_INIT_KEY, true);
    return added > 0;
  };
  Core.variantCreateCost = function (tag) {
    const kind = MD.variantKind ? MD.variantKind(tag) : null;
    const sh = (MD.VARIANT_SHOP || {})[kind];
    return sh ? sh.gold : 0;
  };
  Core.createVariant = function (baseId, tag, opts) {
    opts = opts || {};
    const base = MD.CARD[baseId];
    if (!base || base.isVariant || !MD.variantKind(tag)) return { ok: false, error: 'bad_variant' };
    const vid = MD.variantId(baseId, tag);
    if (Core.hasVariant(vid)) return { ok: false, error: 'owned', vid: vid };
    if (!Core.hasCard(baseId)) return { ok: false, error: 'no_base', baseId: baseId };
    const kind = MD.variantKind(tag);
    const cost = opts.free ? 0 : Core.variantCreateCost(tag);
    if (cost && (Core.wallet.gold || 0) < cost) return { ok: false, error: 'gold', need: cost, have: Core.wallet.gold || 0, vid: vid };
    if (cost) Core.addGold(-cost);
    /* 🔄 v110: 속성 변종은 기본 카드 1장을 소모해 변환한다(같은 카드가 남지 않음).
       +1 / −1 레벨 변종은 기존처럼 기본 카드를 소모하지 않는다. */
    if (kind === 'attr') {
      Core.owned[baseId] = (Core.owned[baseId] || 0) - 1;
      if (Core.owned[baseId] <= 0) { Core.owned[baseId] = 0; delete Core.owned[baseId]; }
      Core.saveOwned();
      Core.variants[vid] = (Core.variants[vid] || 0) + 1;
      Core.saveVariants();
      /* 덱 안전 처리: 변환 후 기본 카드가 0장이 되었고 저장된 덱 슬롯에 그 카드가 있으면 새 변종으로 자동 교체 */
      let replacedDecks = 0;
      if (!(Core.owned[baseId] > 0)) {
        const slots = (Core.decks && Array.isArray(Core.decks.slots)) ? Core.decks.slots : [];
        slots.forEach(function (slot) {
          if (!slot || !Array.isArray(slot.cards)) return;
          let hit = false;
          for (let i = 0; i < slot.cards.length; i++) {
            if (slot.cards[i] !== baseId) continue;
            hit = true;
            if (slot.cards.indexOf(vid) < 0) slot.cards[i] = vid;
            else { slot.cards.splice(i, 1); i--; }
          }
          if (!hit) return;
          if (Array.isArray(slot.hold)) slot.hold = slot.hold.map(function (h) { return h === baseId ? vid : h; });
          replacedDecks++;
        });
        if (replacedDecks) Core.saveDecks();
      }
      return { ok: true, vid: vid, baseId: baseId, tag: tag, cost: cost, consumedBase: true, replacedDecks: replacedDecks };
    }
    Core.variants[vid] = 1; Core.saveVariants();
    return { ok: true, vid: vid, baseId: baseId, tag: tag, cost: cost, consumedBase: false, replacedDecks: 0 };
  };
  /* 보유 카드 중 미보유 변종 후보 목록 */
  Core.variantBoosterCandidates = function () {
    const out = [];
    (MD.CARDS || []).forEach(function (c) {
      if (!c || c.forgeOnly || !Core.hasCard(c.id)) return;
      MD.VARIANT_TAGS.forEach(function (tag) {
        if (tag === c.attr) return;                 /* 자기 속성과 같은 색 변종은 제외 */
        const vid = MD.variantId(c.id, tag);
        if (!Core.hasVariant(vid)) out.push(vid);
      });
    });
    return out;
  };
  Core.buyVariantBooster = function (opts) {
    opts = opts || {};
    const cost = opts.free ? 0 : (MD.VARIANT_SHOP.booster.gold || 600);
    if (!opts.free && (Core.wallet.gold || 0) < cost) return { ok: false, error: 'gold', need: cost, have: Core.wallet.gold || 0 };
    const cand = Core.variantBoosterCandidates();
    if (!cand.length) return { ok: false, error: 'all_owned' };
    const pick = (opts.roll != null && opts.roll >= 0 && opts.roll < cand.length) ? cand[Math.floor(opts.roll)] : cand[Math.floor(Math.random() * cand.length)];
    if (cost) Core.addGold(-cost);
    Core.variants[pick] = 1; Core.saveVariants();
    const sp = MD.splitVariantId(pick);
    return { ok: true, vid: pick, baseId: sp.baseId, tag: sp.tag, cost: cost };
  };
  Core.variantDeckPenalty = function (cards) { return MD.variantPenaltyOf ? MD.variantPenaltyOf(cards || []) : { count: 0, startHp: 25, startHpPenalty: 0, levelupPct: 0.25, levelupPctPenalty: 0 }; };
  Core.saveDecks = function () { S.set('md_decks', Core.decks); };
  Core.saveStory = function () { S.set('md_story', Core.story); };
  Core.saveArena = function () { S.set('md_arena', Core.arena); };
  Core.saveStats = function () { S.set('md_stats', Core.stats); };


  /* ---------- v23: 히든 시즌 5 (관리자 미리보기 · 시즌 4 클리어 해금 · 숨은 보상) ---------- */
  /* 관리자 판별 — 공개 웹 빌드는 숨김 관리자 잠금 해제(MDWeb.admin.unlocked) + role 'owner',
     피클 앱 내부 미니앱은 api/me 의 role 'owner'. */
  Core.isOwner = function () {
    /* v35: 원격 서브 관리자(전체 GM 권한) — 관리자 페이지에서 지정되면 PIN 잠금 해제 없이도 owner */
    if (Core.isRemoteSubAdmin()) return true;
    if (typeof window !== 'undefined' && window.IS_WEB_BUILD) {
      const wa = !!(window.MDWeb && window.MDWeb.admin && window.MDWeb.admin.unlocked());
      return wa && Core.me.role === 'owner';
    }
    return Core.me.role === 'owner';
  };
  /* ---------- v30: 🤖 관리자(GM) 전용 자동 전투(오토) 설정 ----------
     · localStorage['md_gm_auto_battle'] = '1' / '0' (기본 '0')
     · localStorage['md_gm_auto_speed']  = '1' / '2' (기본 '1' — 전투 진행 딜레이만 조절)
     · Core.gmAutoBattleEnabled(): Core.isOwner() 가 false 면 저장값과 무관하게 항상 false (일반 유저 절대 동작 금지)
     · Core.setGmAutoBattle(on): 관리자일 때만 켤 수 있고, 끄기는 누구나 저장값을 '0' 으로 되돌린다
     · 변경 시 window CustomEvent 'md-gm-auto-change' 발행 (전투 화면 pill·루프 동기화용) */
  Core.GM_AUTO_KEY = 'md_gm_auto_battle';
  Core.GM_AUTO_SPEED_KEY = 'md_gm_auto_speed';
  Core.GM_AUTO_MAX_ACTIONS = 25;   /* 한 턴 최대 자동 행동 수 — 초과 시 안전하게 턴 종료 */
  Core.gmAutoBattleEnabled = function () {
    if (!Core.isOwner()) return false;
    let v = null;
    try { v = localStorage.getItem(Core.GM_AUTO_KEY); } catch (e) { return false; }
    if (v == null) return false;
    const s = String(v).replace(/"/g, '').trim().toLowerCase();
    return s === '1' || s === 'true' || s === 'on' || s === 'yes';
  };
  Core.setGmAutoBattle = function (on) {
    on = !!on && Core.isOwner();
    try { localStorage.setItem(Core.GM_AUTO_KEY, on ? '1' : '0'); } catch (e) { }
    try { window.dispatchEvent(new CustomEvent('md-gm-auto-change', { detail: { on: on } })); } catch (e) { }
    return on;
  };
  Core.gmAutoSpeed = function () {
    let v = null;
    try { v = localStorage.getItem(Core.GM_AUTO_SPEED_KEY); } catch (e) { return 1; }
    if (v == null) return 1;
    const n = Number(String(v).replace(/"/g, '').trim());
    return n === 2 ? 2 : 1;
  };
  Core.setGmAutoSpeed = function (n) {
    const v = (Number(n) === 2) ? 2 : 1;
    try { localStorage.setItem(Core.GM_AUTO_SPEED_KEY, String(v)); } catch (e) { }
    try { window.dispatchEvent(new CustomEvent('md-gm-auto-change', { detail: { speed: v } })); } catch (e) { }
    return v;
  };
  /* 자동 전투 진행 중일 때만 딜레이를 속도(1×/2×)로 나눈다 — 꺼져 있으면 원래 속도 그대로 */
  Core.gmAutoPace = function (ms) {
    const n = Number(ms) || 0;
    try {
      if (Core.gmAutoBattleEnabled() && Core.gmAutoSpeed() === 2) return Math.max(0, Math.round(n * 0.5));
    } catch (e) { }
    return n;
  };
  /* v73: 시즌 완주 여부 — 일반 cleared 또는 hardCleared 로 모든 장을 깼으면 true */
  Core.isSeasonCleared = function (sid) {
    const list = (MD.STORY || []).filter(s => s.season === sid);
    if (!list.length) return false;
    const c = Core.story.cleared || [], h = Core.story.hardCleared || [];
    return list.every(s => c.includes(s.no) || h.includes(s.no));
  };
  /* 시즌 4(19~24장) 완주 여부 */
  Core.isSeason4Cleared = function () { return Core.isSeasonCleared(4); };
  /* v73: 시즌 5(25~30장) 완주 여부 */
  Core.isSeason5Cleared = function () { return Core.isSeasonCleared(5); };
  /* 히든 시즌 5 노출 조건: 시즌 4 완주 또는 관리자(미리보기) */
  Core.isHiddenUnlocked = function () { return !!(Core.isSeason4Cleared() || Core.isOwner()); };
  /* v73: 히든 시즌 6 노출 조건: 시즌 5 완주 또는 관리자(미리보기) */
  Core.isSeason6Unlocked = function () { return !!(Core.isSeason5Cleared() || Core.isOwner()); };
  /* v73: 히든 시즌별 해금 여부 — 시즌 5 → 시즌 4 완주 · 시즌 6 → 시즌 5 완주 · 관리자는 전부 해금 */
  Core.isSeasonUnlocked = function (sid) {
    if (!MD.isHiddenSeasonId(sid)) return true;
    if (Core.isOwner()) return true;
    if (Number(sid) === 6) return Core.isSeason5Cleared();
    return Core.isHiddenUnlocked();
  };
  /* 일반 유저에게 보여 줄 스토리 목록 — 미클리어 시 다음 히든 시즌 완전 비노출 */
  Core.visibleStory = function () {
    return (MD.STORY || []).filter(s => !MD.isHiddenSeasonId(s.season) || Core.isSeasonUnlocked(s.season));
  };
  Core.visibleStoryTotal = function () { return Core.visibleStory().length; };
  Core.visibleStoryCleared = function () {
    const c = Core.story.cleared || [];
    return Core.visibleStory().filter(s => c.includes(s.no)).length;
  };
  Core.visibleBossNos = function () {
    return (MD.BOSS_STORY_NOS || []).filter(no => {
      const st = MD.STORY.find(x => x.no === no);
      return st && (!MD.isHiddenSeasonId(st.season) || Core.isSeasonUnlocked(st.season));
    });
  };
  /* hiddenUntilOwned 카드 마스킹 — 미보유 일반 유저에게만 ??? 실루엣, 획득하거나 관리자면 공개 */
  Core.isCardMasked = function (id, def) {
    const d = def || (typeof id === 'object' ? id : MD.CARD[id]);
    if (!d || !d.hiddenUntilOwned) return false;
    if (Core.isOwner()) return false;
    return !Core.hasCard(d.id);
  };
  Core.hasHiddenTitle = function () { return !!(Core.story && Core.story.hiddenTitle); };
  /* 시즌 5 완주 특별 칭호 지급 */
  Core.grantHiddenTitle = function () {
    if (!Core.story) return false;
    if (Core.story.hiddenTitle) return false;
    Core.story.hiddenTitle = true; Core.saveStory();
    return true;
  };
  /* v73: 시즌 6 완주 특별 칭호 지급 */
  Core.hasSeason6Title = function () { return !!(Core.story && Core.story.season6Title); };
  Core.grantSeason6Title = function () {
    if (!Core.story) return false;
    if (Core.story.season6Title) return false;
    Core.story.season6Title = true; Core.saveStory();
    return true;
  };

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
      Core.me.exp = Math.max(Number(Core.me.exp) || 0, Number(me.exp) || 0);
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
  Core.hasCard = function (id) {
    /* v63: 변종 카드도 보유 카드로 친다 (md_variants) */
    if (MD.isVariantId && MD.isVariantId(id)) return Core.hasVariant(id);
    return (Core.owned[id] || 0) > 0;
  };
  Core.ownCount = function (id) {
    if (MD.isVariantId && MD.isVariantId(id)) return Core.variants[id] || 0;
    return Core.owned[id] || 0;
  };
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


  /* ============================================================
     ⚗️ v54 영구 합성·진화 공방 — Core 순수 로직 (state.owned · wallet.gold · decks · localStorage 호환)
     · Core.fusePermanent(aId, bId) : MD.FUSIONS 38레시피 · 재료 2장 각 -1 + 골드 200G → 결과 카드 +1 영구 획득
     · Core.evolvePermanent(cardId, opts) : evolveTo 63종 · 원본 1장 + 같은 속성 재료 카드 N장 + 골드(Lv.2 각성 300G · Lv.3 각성 600G) → 상위 카드 +1 영구 변환
     · Core.getFuseEvoInfo(cardId) : 해당 카드가 속한 융합 레시피 목록 + 진화 대상(+ v59 highTier · matCount)
     · v59: 🔥 하드코어 공방 개편 — 진화 재료 카드 · 고등급 합성 실패 2장 전소 · 합성/진화 게이지
       - 고등급(forgeIsHighTier): 결과 카드 등급 legend · hero(신화) · primordial(태초) · mythic(초월) · boss(보스) 또는 forgeOnly
       - 합성 실패: 일반~영웅급(common/rare/epic) → 재료 1장만 소모(1장 보존) · 고등급 → 재료 2장 모두 소모(bothConsumed)
       - 진화 실패: 일반~영웅급 → 추가 재료 전체 소모 · 원본 보존 · 고등급 → 원본 1장 + 추가 재료 전체 소모
       - 진화 재료: 결과 카드(toId) 등급 기준 같은 속성(attr) 아무 카드 N장 — 일반~영웅급 1 · 전설 2 · 신화/태초/초월/보스/공방 전용 3
       - 게이지(localStorage md_forge_gauge {fuse,evo}): 실패 누적 — 합성 일반 +10%p/고등급 +15%p · 진화 일반 +10%p/전설 +15%p/신화 이상 +20%p
         실효 확률 = Math.min(100, 기본 확률 + 게이지) · 100% 는 확정 성공 · 성공 시 해당 게이지 0% 초기화
     · GM(isOwner)도 동일 규칙(골드 차감) — 별도 할인 없음
     · 소모 후 보유 0장이 되는 카드가 편성된 덱(slots)에 있으면 자동 조정:
       합성 → 덱에서 제외 · 진화 → 상위 카드로 자동 치환(같은 속성 3속성 규칙을 지킬 때), 불가하면 제외
     · md_forge_gauge 는 md_ 접두사라 v34 백업·복원(Core.exportSaveData/importSaveData)에 자동 포함
     · v63 원작 전장 룰: 전투 중 즉석 손패 융합·레벨업 각성은 제거됐고, 보조 영구 공방(Core.fusePermanent · Core.evolvePermanent)만 이 데이터를 그대로 쓴다.
     ============================================================ */
  Core.FORGE_FUSE_COST = 200;
  Core.FORGE_EVO_COST_LV2 = 300;
  Core.FORGE_EVO_COST_LV3 = 600;
  Core.FORGE_GM_SAME_RULE = true;
  /* v57: 영구 합성·진화 하드코어 확률제 — 결과 카드 rarity 기준 성공 확률(%) */
  Core.FORGE_RATES = { common: 80, rare: 65, epic: 65, legend: 50, hero: 35, primordial: 35, mythic: 35, boss: 35 };
  Core.FORGE_DEFAULT_RATE = 65;
  /* v59: 게이지 · 진화 재료 · 고등급 2장 전소 */
  Core.FORGE_GAUGE_KEY = 'md_forge_gauge';
  Core.FORGE_GAUGE_MAX = 100;
  Core.FORGE_HIGH_TIERS = ['legend', 'hero', 'primordial', 'mythic', 'boss'];
  Core.FORGE_FUSE_GAUGE_LOW = 10;
  Core.FORGE_FUSE_GAUGE_HIGH = 15;
  Core.FORGE_EVO_GAUGE_LOW = 10;
  Core.FORGE_EVO_GAUGE_LEGEND = 15;
  Core.FORGE_EVO_GAUGE_HIGH = 20;
  Core.forgeSuccessRate = function (targetCardId) {
    const def = (MD.CARD && targetCardId) ? MD.CARD[targetCardId] : null;
    const rar = def ? def.rarity : null;
    if (rar && Object.prototype.hasOwnProperty.call(Core.FORGE_RATES, rar)) return Core.FORGE_RATES[rar];
    return Core.FORGE_DEFAULT_RATE;
  };
  /* v59: 결과 카드가 고등급(전설·신화·태초·초월·보스·공방 전용)인가 — 합성 실패 2장 전소·진화 실패 원본 소모 기준 */
  Core.forgeIsHighTier = function (targetCardId) {
    const def = (MD.CARD && targetCardId) ? MD.CARD[targetCardId] : null;
    if (!def) return false;
    if (def.forgeOnly === true) return true;
    return Core.FORGE_HIGH_TIERS.indexOf(def.rarity) >= 0;
  };
  /* v59: 영구 진화에 필요한 같은 속성 추가 재료 카드 장수 (결과 카드 toId 기준) */
  Core.forgeEvolveMatCount = function (toId) {
    const def = (MD.CARD && toId) ? MD.CARD[toId] : null;
    if (!def) return 1;
    if (def.forgeOnly === true) return 3;
    const r = def.rarity;
    if (r === 'legend') return 2;
    if (r === 'hero' || r === 'primordial' || r === 'mythic' || r === 'boss') return 3;
    return 1;   /* common · rare · epic(영웅급) */
  };
  /* ---------- v59 게이지 (localStorage md_forge_gauge) ---------- */
  function forgeGaugeClamp(n) { n = Math.round(Number(n) || 0); return Math.max(0, Math.min(Core.FORGE_GAUGE_MAX, n)); }
  Core.forgeGauge = function () {
    let raw = S.get(Core.FORGE_GAUGE_KEY, null);
    if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch (e) { raw = null; } }
    if (!raw || typeof raw !== 'object') raw = {};
    return { fuse: forgeGaugeClamp(raw.fuse), evo: forgeGaugeClamp(raw.evo) };
  };
  Core.saveForgeGauge = function (g) {
    const cur = Core.forgeGauge();
    const src = (g && typeof g === 'object') ? g : cur;
    const out = {
      fuse: forgeGaugeClamp(src.fuse != null ? src.fuse : cur.fuse),
      evo: forgeGaugeClamp(src.evo != null ? src.evo : cur.evo)
    };
    S.set(Core.FORGE_GAUGE_KEY, out);
    return out;
  };
  Core.forgeGaugeBonus = function (kind) {
    const g = Core.forgeGauge();
    return (kind === 'evolve' || kind === 'evo') ? g.evo : g.fuse;
  };
  Core.forgeGaugeGain = function (kind, targetCardId) {
    if (kind === 'evolve') {
      const def = (MD.CARD && targetCardId) ? MD.CARD[targetCardId] : null;
      if (!def) return Core.FORGE_EVO_GAUGE_LOW;
      if (def.forgeOnly === true || ['hero', 'primordial', 'mythic', 'boss'].indexOf(def.rarity) >= 0) return Core.FORGE_EVO_GAUGE_HIGH;
      if (def.rarity === 'legend') return Core.FORGE_EVO_GAUGE_LEGEND;
      return Core.FORGE_EVO_GAUGE_LOW;
    }
    return Core.forgeIsHighTier(targetCardId) ? Core.FORGE_FUSE_GAUGE_HIGH : Core.FORGE_FUSE_GAUGE_LOW;
  };
  /* v60: extraBonus(📜 확률 상승 주문서 +15%p 등)까지 포함한 실효 확률 */
  Core.forgeEffectiveRate = function (kind, targetCardId, extraBonus) {
    const base = Core.forgeSuccessRate(targetCardId);
    const bonus = Core.forgeGaugeBonus(kind);
    const extra = Math.max(0, Number(extraBonus) || 0);
    return Math.max(0, Math.min(100, base + bonus + extra));
  };
  Core.forgeGaugeGuaranteed = function (kind, targetCardId) {
    return Core.forgeEffectiveRate(kind, targetCardId) >= 100;
  };
  /* 테스트/검증용 고정 난수 — opts.roll 은 0~100(백분율) 또는 1 미만(0~1 비율) */
  Core._forgeRoll = function (opts) {
    if (opts && opts.roll != null && isFinite(Number(opts.roll))) {
      let r = Number(opts.roll);
      if (r < 0) r = 0;
      if (r > 100) r = 100;
      if (r < 1) r = r * 100;
      return Math.round(r * 10000) / 10000;
    }
    return Math.random() * 100;
  };
  Core.forgeFuseCost = function () { return Core.FORGE_FUSE_COST; };
  Core.forgeEvolveCost = function (cardId) {
    const def = MD.CARD[cardId];
    if (!def || !def.evolveTo || !def.evolveOnHeroLevel) return 0;
    return def.evolveOnHeroLevel >= 3 ? Core.FORGE_EVO_COST_LV3 : Core.FORGE_EVO_COST_LV2;
  };
  Core.getFuseEvoInfo = function (cardId) {
    const id = cardId;
    const def = MD.CARD[id] || null;
    const list = MD.FUSIONS || [];
    const mapRec = function (r, idx) {
      const partner = r.a === id ? r.b : (r.b === id ? r.a : null);
      return { index: idx, a: r.a, b: r.b, result: r.result, label: r.label || '', partner: partner,
        partnerDef: partner ? (MD.CARD[partner] || null) : null,
        resultDef: MD.CARD[r.result] || null,
        aDef: MD.CARD[r.a] || null, bDef: MD.CARD[r.b] || null, cost: Core.FORGE_FUSE_COST,
        rate: Core.forgeSuccessRate(r.result), highTier: Core.forgeIsHighTier(r.result) };
    };
    const fusions = [], fusionsAsResult = [];
    list.forEach(function (r, idx) {
      if (r.a === id || r.b === id) fusions.push(mapRec(r, idx));
      if (r.result === id) fusionsAsResult.push(mapRec(r, idx));
    });
    let evolve = null;
    if (def && def.evolveTo && def.evolveOnHeroLevel && MD.CARD[def.evolveTo]) {
      evolve = { toId: def.evolveTo, toDef: MD.CARD[def.evolveTo], onHeroLevel: def.evolveOnHeroLevel, cost: Core.forgeEvolveCost(id),
        rate: Core.forgeSuccessRate(def.evolveTo), highTier: Core.forgeIsHighTier(def.evolveTo), matCount: Core.forgeEvolveMatCount(def.evolveTo) };
    }
    const evolvedFrom = (MD.CARDS || []).filter(function (c) { return c && c.evolveTo === id && MD.CARD[id]; }).map(function (c) {
      return { id: c.id, name: c.name, onHeroLevel: c.evolveOnHeroLevel, cost: Core.forgeEvolveCost(c.id) };
    });
    return { cardId: id, def: def, fusions: fusions, fusionsAsResult: fusionsAsResult, evolve: evolve, evolvedFrom: evolvedFrom, fuseCost: Core.FORGE_FUSE_COST };
  };
  Core.forgeFuseCheck = function (aId, bId, extraBonus) {
    const extra = Math.max(0, Number(extraBonus) || 0);
    const gold = Math.max(0, Number(Core.wallet.gold) || 0);
    const cost = Core.FORGE_FUSE_COST;
    const rec = (MD.fusionResult ? MD.fusionResult(aId, bId) : null);
    if (!rec || !MD.CARD[rec.result] || aId === bId) {
      return { ok: false, error: 'no_recipe', problems: [{ type: 'recipe' }], missing: [], cost: cost, gold: gold, needGold: Math.max(0, cost - gold),
        rate: 0, baseRate: 0, gaugeBonus: 0, extraBonus: extra, highTier: false };
    }
    const baseRate = Core.forgeSuccessRate(rec.result);
    const gaugeBonus = Core.forgeGaugeBonus('fuse');
    const rate = Math.max(0, Math.min(100, baseRate + gaugeBonus + extra));
    const highTier = Core.forgeIsHighTier(rec.result);
    const problems = [], missing = [];
    const ownA = Core.ownCount(aId), ownB = Core.ownCount(bId);
    if (ownA < 1) { problems.push({ type: 'missing', id: aId, name: (MD.CARD[aId] || {}).name || aId }); missing.push((MD.CARD[aId] || {}).name || aId); }
    if (ownB < 1) { problems.push({ type: 'missing', id: bId, name: (MD.CARD[bId] || {}).name || bId }); missing.push((MD.CARD[bId] || {}).name || bId); }
    if (gold < cost) { problems.push({ type: 'gold', need: cost - gold }); }
    const err = problems.length ? (problems[0].type === 'gold' ? 'gold' : 'owned') : null;
    return { ok: problems.length === 0, error: err, problems: problems, missing: missing, recipe: rec, cost: cost, gold: gold,
      needGold: Math.max(0, cost - gold), rate: rate, baseRate: baseRate, gaugeBonus: gaugeBonus, extraBonus: extra, highTier: highTier };
  };
  /* ---------- v59 진화 재료 카드 (원본과 같은 속성 attr · 아무 카드 · 원본 1장 예약) ---------- */
  Core._forgeDeckUseMap = function () {
    const map = {};
    const slots = (Core.decks && Array.isArray(Core.decks.slots)) ? Core.decks.slots : [];
    slots.forEach(function (slot) {
      if (!slot || !Array.isArray(slot.cards)) return;
      slot.cards.forEach(function (id) { if (id) map[id] = (map[id] || 0) + 1; });
    });
    return map;
  };
  Core.forgeEvolveMaterialCandidates = function (cardId) {
    const def = (MD.CARD && cardId) ? MD.CARD[cardId] : null;
    if (!def) return [];
    const deckUse = Core._forgeDeckUseMap();
    const out = [];
    (MD.CARDS || []).forEach(function (c) {
      if (!c || c.attr !== def.attr) return;
      if (c.eventOnly) return;   /* v66: 🎄 이벤트 한정 카드는 공방 재료로 사용하지 않는다 */
      if (c.arenaOnly) return;   /* v71: 🏆 아레나 한정 카드는 공방 재료로 사용하지 않는다 */
      if (c.endgameOnly) return;   /* v93: 🏆 내 덱 도전 전용 카드는 공방 재료로 사용하지 않는다 */
      const owned = Core.ownCount(c.id);
      if (owned <= 0) return;
      const reserve = (c.id === cardId) ? 1 : 0;   /* 원본 1장은 진화에 쓰고 남는 여분만 재료 가능 */
      const available = owned - reserve;
      if (available <= 0) return;
      const rar = MD.RARITY[c.rarity] || {};
      const orderIdx = (MD.RARITY_ORDER || []).indexOf(c.rarity);
      out.push({ id: c.id, name: c.name || c.id, def: c, attr: c.attr, rarity: c.rarity,
        rarityName: rar.name || c.rarity, stars: Number(rar.stars) || 0,
        rarityOrder: orderIdx < 0 ? 0 : orderIdx,   /* 클수록 낮은 등급(일반 7 … 초월 0) */
        owned: owned, reserve: reserve, available: available,
        isOriginal: c.id === cardId, duplicate: owned >= 2,
        forgeOnly: c.forgeOnly === true, inDeck: (deckUse[c.id] || 0) > 0 });
    });
    return out;
  };
  /* 자동 선택 v59: forgeOnly 제외 · 덱 편성 카드 제외 우선 · 중복(2장 이상 보유) 우선 · 낮은 등급 우선 */
  Core.forgeEvolveAutoPick = function (cardId, count) {
    const def = (MD.CARD && cardId) ? MD.CARD[cardId] : null;
    const need = (count != null) ? Math.max(0, Math.floor(Number(count) || 0)) : Core.forgeEvolveMatCount(def ? def.evolveTo : null);
    const cands = Core.forgeEvolveMaterialCandidates(cardId).filter(function (x) { return !x.forgeOnly; });
    cands.sort(function (a, b) {
      if (a.inDeck !== b.inDeck) return a.inDeck ? 1 : -1;
      if (a.duplicate !== b.duplicate) return a.duplicate ? -1 : 1;
      if (a.rarityOrder !== b.rarityOrder) return b.rarityOrder - a.rarityOrder;
      if (b.available !== a.available) return b.available - a.available;
      return String(a.id) < String(b.id) ? -1 : (String(a.id) > String(b.id) ? 1 : 0);
    });
    const picked = [];
    for (let i = 0; i < cands.length && picked.length < need; i++) {
      const use = Math.min(cands[i].available, need - picked.length);
      for (let k = 0; k < use; k++) picked.push(cands[i].id);
    }
    return picked;
  };
  Core.forgeEvolveMaterialPool = function (cardId) {
    return Core.forgeEvolveMaterialCandidates(cardId).reduce(function (n, x) { return n + x.available; }, 0);
  };
  Core.forgeEvolveCanAttempt = function (cardId) {
    const def = (MD.CARD && cardId) ? MD.CARD[cardId] : null;
    if (!def || !def.evolveTo || !def.evolveOnHeroLevel || !MD.CARD[def.evolveTo] || def.evolveTo === cardId) return false;
    const gold = Math.max(0, Number(Core.wallet.gold) || 0);
    if (Core.ownCount(cardId) < 1 || gold < Core.forgeEvolveCost(cardId)) return false;
    return Core.forgeEvolveMaterialPool(cardId) >= Core.forgeEvolveMatCount(def.evolveTo);
  };
  Core.forgeEvolveCheck = function (cardId, materialIds, extraBonus) {
    const extra = Math.max(0, Number(extraBonus) || 0);
    const gold = Math.max(0, Number(Core.wallet.gold) || 0);
    const def = MD.CARD[cardId];
    if (!def || !def.evolveTo || !def.evolveOnHeroLevel || !MD.CARD[def.evolveTo] || def.evolveTo === cardId) {
      return { ok: false, error: 'no_evolve', problems: [{ type: 'recipe' }], missing: [], cost: 0, gold: gold, needGold: 0,
        rate: 0, baseRate: 0, gaugeBonus: 0, extraBonus: extra, matCount: 0, materials: [], highTier: false };
    }
    const cost = Core.forgeEvolveCost(cardId);
    const toId = def.evolveTo, toDef = MD.CARD[toId];
    const baseRate = Core.forgeSuccessRate(toId);
    const gaugeBonus = Core.forgeGaugeBonus('evolve');
    const rate = Math.max(0, Math.min(100, baseRate + gaugeBonus + extra));
    const matCount = Core.forgeEvolveMatCount(toId);
    const highTier = Core.forgeIsHighTier(toId);
    const problems = [], missing = [];
    if (Core.ownCount(cardId) < 1) { problems.push({ type: 'missing', id: cardId, name: def.name || cardId }); missing.push(def.name || cardId); }
    if (gold < cost) { problems.push({ type: 'gold', need: cost - gold }); }
    const mats = Array.isArray(materialIds) ? materialIds.slice() : [];
    const matProblems = [];
    if (mats.length < matCount) {
      matProblems.push({ type: 'materials', need: matCount - mats.length, total: matCount, selected: mats.length });
    } else if (mats.length > matCount) {
      matProblems.push({ type: 'materials_over', total: matCount, selected: mats.length });
    }
    const useCount = {};
    mats.forEach(function (id) { if (id != null) useCount[id] = (useCount[id] || 0) + 1; });
    Object.keys(useCount).forEach(function (id) {
      const mdef = MD.CARD[id];
      if (!mdef) { matProblems.push({ type: 'material_invalid', id: id }); return; }
      if (mdef.attr !== def.attr) { matProblems.push({ type: 'material_attr', id: id, name: mdef.name || id }); return; }
      const reserve = (id === cardId) ? 1 : 0;
      const usable = Core.ownCount(id) - reserve;
      if (useCount[id] > usable) {
        matProblems.push({ type: 'material_owned', id: id, name: mdef.name || id, need: useCount[id], have: Math.max(0, usable) });
      }
    });
    const allProblems = problems.concat(matProblems);
    let err = null;
    if (allProblems.length) {
      if (problems.some(function (p) { return p.type === 'gold'; })) err = 'gold';
      else if (problems.some(function (p) { return p.type === 'missing'; })) err = 'owned';
      else err = 'materials';
    }
    return { ok: allProblems.length === 0, error: err, problems: allProblems, missing: missing, cost: cost, gold: gold,
      needGold: Math.max(0, cost - gold), toId: toId, rate: rate, baseRate: baseRate, gaugeBonus: gaugeBonus, extraBonus: extra,
      matCount: matCount, materials: mats, highTier: highTier };
  };
  /* 덱 자동 조정 계산/적용 — consumedIds 중 보유 0장이 된 카드만 넘긴다.
     apply=false 이면 변경 예고 목록만 반환(확인 모달 안내용). */
  Core._forgeDeckPlan = function (consumedIds, replaceWith, apply) {
    const ids = (consumedIds || []).filter(Boolean);
    const changes = [];
    if (!ids.length) return changes;
    const slots = (Core.decks && Array.isArray(Core.decks.slots)) ? Core.decks.slots : [];
    slots.forEach(function (slot, si) {
      if (!slot || !Array.isArray(slot.cards)) return;
      const had = ids.filter(function (id) { return slot.cards.indexOf(id) >= 0; });
      if (!had.length) return;
      let next = slot.cards.slice();
      had.forEach(function (id) {
        const idx = next.indexOf(id);
        if (idx < 0) return;
        let replaced = false;
        if (replaceWith && replaceWith !== id && next.indexOf(replaceWith) < 0) {
          const trial = next.slice(); trial[idx] = replaceWith;
          if (Core.deckAttrSet(trial).size <= 3) { next = trial; replaced = true; }
        }
        if (!replaced) next.splice(next.indexOf(id), 1);
        changes.push({ slot: si, slotName: slot.name || ('슬롯 ' + (si + 1)), card: id,
          cardName: (MD.CARD[id] || {}).name || id, type: replaced ? 'replace' : 'remove',
          to: replaced ? replaceWith : null, toName: replaced ? ((MD.CARD[replaceWith] || {}).name || replaceWith) : null });
      });
      if (apply) {
        slot.cards = next;
        if (Array.isArray(slot.hold)) slot.hold = slot.hold.filter(function (h) { return ids.indexOf(h) < 0; });
      }
    });
    return changes;
  };
  Core.planDeckAdjustForForge = function (consumedIds, replaceWith) { return Core._forgeDeckPlan(consumedIds, replaceWith, false); };
  Core.adjustDecksForForge = function (consumedIds, replaceWith) {
    const changes = Core._forgeDeckPlan(consumedIds, replaceWith, true);
    if (changes.length) Core.saveDecks();
    return changes;
  };
  Core.fusePermanent = function (aId, bId, opts) {
    opts = opts || {};
    const useProtect = !!opts.useProtect, useScroll = !!opts.useScroll;
    const extraBonus = useScroll ? Core.FORGE_SCROLL_BONUS : 0;
    const chk = Core.forgeFuseCheck(aId, bId, extraBonus);
    if (!chk.ok) return { ok: false, error: chk.error, problems: chk.problems, missing: chk.missing, cost: chk.cost, gold: chk.gold,
      needGold: chk.needGold, baseRate: chk.baseRate, gaugeBonus: chk.gaugeBonus, extraBonus: extraBonus, rate: chk.rate };
    if (useScroll && Core.itemCount('rate_scroll') < 1) return { ok: false, error: 'scroll', needItem: 'rate_scroll', have: 0 };
    if (useProtect && Core.itemCount('protect_charm') < 1) return { ok: false, error: 'protect', needItem: 'protect_charm', have: 0 };
    const rec = chk.recipe;
    const cost = chk.cost;
    const baseRate = chk.baseRate, gaugeBonus = chk.gaugeBonus, rate = chk.rate, highTier = chk.highTier;
    const gaugeBefore = gaugeBonus;
    const roll = Core._forgeRoll(opts);
    const succeeded = roll < rate;
    const ownBefore = { a: Core.ownCount(aId), b: Core.ownCount(bId), result: Core.ownCount(rec.result) };
    const uniqueAB = (aId === bId) ? [aId] : [aId, bId];
    const finishFuse = function (succeeded, consumedMaterials, gaugeGain, keptId, flags) {
      flags = flags || {};
      const protectedHit = !!flags.protected;
      const gaugeAfter = succeeded ? 0 : Math.min(Core.FORGE_GAUGE_MAX, gaugeBefore + gaugeGain);
      Core.saveForgeGauge({ fuse: gaugeAfter });
      Core.saveOwned(); Core.saveWallet();
      const consumedZero = uniqueAB.filter(function (id) { return !Core.hasCard(id); });
      const deckAdjust = consumedZero.length ? Core.adjustDecksForForge(consumedZero, null) : [];
      const res = { ok: true, succeeded: succeeded, aId: aId, bId: bId, result: rec.result,
        name: (MD.CARD[rec.result] || {}).name || rec.result,
        baseRate: baseRate, gaugeBonus: gaugeBonus, extraBonus: extraBonus, rate: rate, roll: roll,
        gaugeBefore: gaugeBefore, gaugeAfter: gaugeAfter, gaugeGain: succeeded ? 0 : gaugeGain,
        highTier: highTier, bothConsumed: succeeded ? true : (protectedHit ? false : (highTier === true)),
        consumedMaterials: consumedMaterials.slice(), protected: protectedHit, protectRequested: useProtect,
        charmUsed: !!flags.charmUsed, scrollUsed: !!flags.scrollUsed,
        charmLeft: Core.itemCount('protect_charm'), scrollLeft: Core.itemCount('rate_scroll'),
        cost: cost, goldAfter: Core.wallet.gold, ownBefore: ownBefore,
        ownAfter: { a: Core.ownCount(aId), b: Core.ownCount(bId), result: Core.ownCount(rec.result) },
        consumedZero: consumedZero, deckAdjust: deckAdjust };
      if (!succeeded) {
        res.lostIds = consumedMaterials.slice();
        res.lostNames = consumedMaterials.map(function (id) { return (MD.CARD[id] || {}).name || id; });
        res.lostId = consumedMaterials[0] || null;
        res.lostName = res.lostNames[0] || '';
        res.keptId = keptId || null;
        res.keptName = keptId ? ((MD.CARD[keptId] || {}).name || keptId) : '';
      }
      return res;
    };
    if (!succeeded) {
      /* 📜 v60 확률 상승 주문서 — 성공·실패 관계없이 도전 1회당 1개 소모 */
      if (useScroll) Core.useItem('rate_scroll', 1);
      /* v59 실패: 골드는 항상 차감 · 고등급은 재료 2장 모두 소멸 · 일반~영웅급은 기존처럼 무작위 1장만 소모(1장 보존) */
      Core.wallet.gold = Math.max(0, (Number(Core.wallet.gold) || 0) - cost);
      /* 🛡️ v60 파괴 방지 부적 — 실패 시에만 1개 소모 · 원본·재료 모두 보존 · 골드만 차감 · 게이지는 정상 상승 */
      if (useProtect) {
        Core.useItem('protect_charm', 1);
        const gain = Core.forgeGaugeGain('fuse', rec.result);
        return finishFuse(false, [], gain, null, { protected: true, charmUsed: true, scrollUsed: useScroll });
      }
      let lostIds, keptId = null;
      if (highTier) {
        Core.owned[aId] = ownBefore.a - 1; if (Core.owned[aId] <= 0) delete Core.owned[aId];
        Core.owned[bId] = ownBefore.b - 1; if (Core.owned[bId] <= 0) delete Core.owned[bId];
        lostIds = uniqueAB.slice();
      } else {
        let lostId;
        if (opts.lost === 'a' || opts.lost === aId) lostId = aId;
        else if (opts.lost === 'b' || opts.lost === bId) lostId = bId;
        else lostId = (Math.random() < 0.5) ? aId : bId;
        keptId = (lostId === aId) ? bId : aId;
        Core.owned[lostId] = ownBefore[lostId === aId ? 'a' : 'b'] - 1;
        if (Core.owned[lostId] <= 0) delete Core.owned[lostId];
        lostIds = [lostId];
      }
      const gain = Core.forgeGaugeGain('fuse', rec.result);
      return finishFuse(false, lostIds, gain, keptId, { scrollUsed: useScroll });
    }
    if (useScroll) Core.useItem('rate_scroll', 1);
    Core.owned[aId] = ownBefore.a - 1; if (Core.owned[aId] <= 0) delete Core.owned[aId];
    Core.owned[bId] = ownBefore.b - 1; if (Core.owned[bId] <= 0) delete Core.owned[bId];
    Core.owned[rec.result] = (Core.owned[rec.result] || 0) + 1;
    Core.wallet.gold = Math.max(0, (Number(Core.wallet.gold) || 0) - cost);
    return finishFuse(true, uniqueAB, 0, null, { scrollUsed: useScroll });
  };
  Core.evolvePermanent = function (cardId, opts) {
    opts = opts || {};
    const useProtect = !!opts.useProtect, useScroll = !!opts.useScroll;
    const extraBonus = useScroll ? Core.FORGE_SCROLL_BONUS : 0;
    const materialIds = Array.isArray(opts.materialIds) ? opts.materialIds.slice() : (Array.isArray(opts.materials) ? opts.materials.slice() : []);
    const chk = Core.forgeEvolveCheck(cardId, materialIds, extraBonus);
    if (!chk.ok) return { ok: false, error: chk.error, problems: chk.problems, missing: chk.missing, cost: chk.cost, gold: chk.gold,
      needGold: chk.needGold, needMaterials: chk.matCount, baseRate: chk.baseRate, gaugeBonus: chk.gaugeBonus, extraBonus: extraBonus, rate: chk.rate };
    if (useScroll && Core.itemCount('rate_scroll') < 1) return { ok: false, error: 'scroll', needItem: 'rate_scroll', have: 0 };
    if (useProtect && Core.itemCount('protect_charm') < 1) return { ok: false, error: 'protect', needItem: 'protect_charm', have: 0 };
    const def = MD.CARD[cardId], toId = def.evolveTo, toDef = MD.CARD[toId], cost = chk.cost;
    const highTier = chk.highTier, matCount = chk.matCount;
    const baseRate = chk.baseRate, gaugeBonus = chk.gaugeBonus, rate = chk.rate;
    const gaugeBefore = gaugeBonus;
    const roll = Core._forgeRoll(opts);
    const succeeded = roll < rate;
    const ownBefore = { from: Core.ownCount(cardId), to: Core.ownCount(toId) };
    const matIds = materialIds.slice();
    const matBefore = {};
    matIds.forEach(function (id) { matBefore[id] = (matBefore[id] || 0) + 1; });
    const matOwnedBefore = {};
    Object.keys(matBefore).forEach(function (id) { matOwnedBefore[id] = Core.ownCount(id); });
    /* 📜 v60 확률 상승 주문서 — 성공·실패 관계없이 도전 1회당 1개 소모 */
    if (useScroll) Core.useItem('rate_scroll', 1);
    /* 🛡️ v60 파괴 방지 부적 — 실패 시에만 1개 소모 → 원본·재료 모두 보존 · 골드만 차감 · 게이지는 정상 상승 */
    const protectedHit = (!succeeded && useProtect);
    const charmUsed = protectedHit;
    if (charmUsed) Core.useItem('protect_charm', 1);
    /* 추가 재료 카드는 성공·실패 모두 전부 소모 · 원본은 성공 또는 고등급(전설 이상·공방 전용) 실패 시 소모 (부적 발동 시 전부 보존) */
    const originalConsumed = protectedHit ? false : (!!succeeded || highTier);
    if (!protectedHit) {
      matIds.forEach(function (id) {
        Core.owned[id] = (Core.owned[id] || 0) - 1;
        if (Core.owned[id] <= 0) delete Core.owned[id];
      });
      if (originalConsumed) {
        Core.owned[cardId] = (Core.owned[cardId] || 0) - 1;
        if (Core.owned[cardId] <= 0) delete Core.owned[cardId];
      }
      if (succeeded) Core.owned[toId] = (Core.owned[toId] || 0) + 1;
    }
    Core.wallet.gold = Math.max(0, (Number(Core.wallet.gold) || 0) - cost);
    const gaugeGain = succeeded ? 0 : Core.forgeGaugeGain('evolve', toId);
    const gaugeAfter = succeeded ? 0 : Math.min(Core.FORGE_GAUGE_MAX, gaugeBefore + gaugeGain);
    Core.saveForgeGauge({ evo: gaugeAfter });
    Core.saveOwned(); Core.saveWallet();
    const touched = protectedHit ? [] : [cardId].concat(matIds).filter(function (id, i, a) { return a.indexOf(id) === i; });
    const consumedZero = touched.filter(function (id) { return Core.ownCount(id) <= 0; });
    let deckAdjust = [];
    if (consumedZero.indexOf(cardId) >= 0) deckAdjust = deckAdjust.concat(Core.adjustDecksForForge([cardId], succeeded ? toId : null));
    const matZero = consumedZero.filter(function (id) { return id !== cardId; });
    if (matZero.length) deckAdjust = deckAdjust.concat(Core.adjustDecksForForge(matZero, null));
    const materialSummary = Object.keys(matBefore).map(function (id) {
      return { id: id, name: (MD.CARD[id] || {}).name || id, count: matBefore[id], before: matOwnedBefore[id], after: Core.ownCount(id) };
    });
    const res = { ok: true, succeeded: succeeded, fromId: cardId, fromName: def.name, toId: toId, toName: (toDef || {}).name || toId,
      baseRate: baseRate, gaugeBonus: gaugeBonus, extraBonus: extraBonus, rate: rate, roll: roll,
      gaugeBefore: gaugeBefore, gaugeAfter: gaugeAfter, gaugeGain: gaugeGain,
      highTier: highTier, originalConsumed: originalConsumed, bothConsumed: originalConsumed,
      protected: protectedHit, protectRequested: useProtect, charmUsed: charmUsed, scrollUsed: useScroll,
      charmLeft: Core.itemCount('protect_charm'), scrollLeft: Core.itemCount('rate_scroll'),
      consumedMaterials: protectedHit ? [] : matIds.slice(), materialSummary: materialSummary, matCount: matCount,
      cost: cost, goldAfter: Core.wallet.gold,
      ownBefore: ownBefore, ownAfter: { from: Core.ownCount(cardId), to: Core.ownCount(toId) },
      consumedZero: consumedZero, deckAdjust: deckAdjust };
    if (!succeeded) {
      res.lostId = originalConsumed ? cardId : null;
      res.lostName = originalConsumed ? def.name : '';
      res.keptId = originalConsumed ? null : cardId;
      res.keptName = originalConsumed ? '' : def.name;
      res.lostMaterials = protectedHit ? [] : matIds.slice();
      return res;
    }
    res.chain = (toDef && toDef.evolveTo && toDef.evolveOnHeroLevel && MD.CARD[toDef.evolveTo]) ? { toId: toDef.evolveTo, name: (MD.CARD[toDef.evolveTo] || {}).name || toDef.evolveTo, cost: Core.forgeEvolveCost(toId) } : null;
    return res;
  };
  Core.forgeAvailableCounts = function () {
    const gold = Math.max(0, Number(Core.wallet.gold) || 0);
    let fuse = 0, evolve = 0;
    (MD.FUSIONS || []).forEach(function (r) {
      if (r && r.a !== r.b && MD.CARD[r.result] && Core.ownCount(r.a) >= 1 && Core.ownCount(r.b) >= 1 && gold >= Core.FORGE_FUSE_COST) fuse++;
    });
    (MD.CARDS || []).forEach(function (c) {
      if (c && c.evolveTo && c.evolveOnHeroLevel && c.evolveTo !== c.id && MD.CARD[c.evolveTo]) {
        if (Core.forgeEvolveCanAttempt(c.id)) evolve++;
      }
    });
    return { fuse: fuse, evolve: evolve, total: fuse + evolve, gold: gold };
  };

  /* ============================================================
     🛍️ v60 아이템 상점 — 소비 아이템 5종 · 인벤토리 (localStorage md_items)
     · Core.SHOP_ITEMS: protect_charm(600G/💎15) · artisan_hammer(500G/💎12) · rate_scroll(350G/💎8)
                        · stamina_potion(200G/💎5) · repair_kit(250G/💎6) — GM(isOwner)도 동일 가격
     · Core.items()/saveItems(m)/itemCount(id)/addItem(id,n)/useItem(id,n)/buyShopItem(id,'gold'|'gems')
     · Core.useArtisanHammer(kind) — 합성/진화 게이지 +20%p (0~100 클램프 · 100%면 미사용)
     · Core.useStaminaPotion() — MD.Orig.Stamina.addOver(30) (최대치 초과 +30까지 허용)
     · Core.useRepairKit(cardId) — MD.Orig.Durability 4/4 즉시 수리 (골드 무료)
     · 공방 연동: fusePermanent/evolvePermanent opts.useProtect(실패 시에만 1개 소모 · 카드 보존)
                                    opts.useScroll(도전 1회 +15%p · 성공·실패 관계없이 1개 소모)
     · md_items 는 md_ 접두사라 v34 백업·복원(Core.exportSaveData/importSaveData)에 자동 포함 · summarizeSaveData.items
     ============================================================ */
  Core.ITEMS_KEY = 'md_items';
  Core.FORGE_SCROLL_BONUS = 15;
  Core.FORGE_HAMMER_GAUGE = 20;
  Core.STAMINA_POTION_AMOUNT = 30;
  Core.SHOP_ITEMS = [
    { id: 'protect_charm', icon: '🛡️', name: '파괴 방지 부적', gold: 600, gems: 15,
      desc: '합성·진화 실패 시 카드 소모를 막아 줍니다 (실패 시에만 1개 소모 · 골드만 차감 · 게이지 정상 상승)' },
    { id: 'artisan_hammer', icon: '🔨', name: '장인의 망치', gold: 500, gems: 12,
      desc: '합성 또는 진화 게이지를 즉시 +20%p 충전합니다 (100%에서는 사용 불가)' },
    { id: 'rate_scroll', icon: '📜', name: '확률 상승 주문서', gold: 350, gems: 8,
      desc: '이번 도전(합성/진화 1회) 성공 확률 +15%p (성공·실패 관계없이 1회 소모)' },
    { id: 'stamina_potion', icon: '🧪', name: '스태미나 포션', gold: 200, gems: 5,
      desc: '스태미나 즉시 +30 회복 (최대치를 넘겨 최대 +30까지 허용)' },
    { id: 'repair_kit', icon: '🔧', name: '퍼거스 수리 키트', gold: 250, gems: 6,
      desc: '원하는 카드의 내구도를 4/4로 즉시 수리합니다 (골드 무료)' }
  ];
  Core.shopItem = function (id) {
    for (let i = 0; i < Core.SHOP_ITEMS.length; i++) { if (Core.SHOP_ITEMS[i].id === id) return Core.SHOP_ITEMS[i]; }
    return null;
  };
  Core.items = function () {
    let raw = S.get(Core.ITEMS_KEY, null);
    if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch (e) { raw = null; } }
    if (!raw || typeof raw !== 'object') raw = {};
    const out = {};
    Core.SHOP_ITEMS.forEach(function (it) { out[it.id] = Math.max(0, Math.floor(Number(raw[it.id]) || 0)); });
    return out;
  };
  Core.saveItems = function (m) {
    const cur = Core.items();
    const src = (m && typeof m === 'object') ? m : cur;
    const out = {};
    Core.SHOP_ITEMS.forEach(function (it) {
      const v = (src[it.id] != null) ? src[it.id] : cur[it.id];
      out[it.id] = Math.max(0, Math.floor(Number(v) || 0));
    });
    S.set(Core.ITEMS_KEY, out);
    return out;
  };
  Core.itemCount = function (id) {
    if (!Core.shopItem(id)) return 0;
    return Core.items()[id] || 0;
  };
  Core.addItem = function (id, n) {
    if (!Core.shopItem(id)) return { ok: false, error: 'bad_item' };
    const add = Math.floor(Number(n == null ? 1 : n) || 0);
    const m = Core.items();
    m[id] = Math.max(0, (m[id] || 0) + add);
    Core.saveItems(m);
    return { ok: true, id: id, delta: add, count: m[id], items: m };
  };
  Core.useItem = function (id, n) {
    if (!Core.shopItem(id)) return { ok: false, error: 'bad_item' };
    const use = Math.max(1, Math.floor(Number(n == null ? 1 : n) || 1));
    const m = Core.items();
    if ((m[id] || 0) < use) return { ok: false, error: 'insufficient', id: id, need: use, have: m[id] || 0 };
    m[id] = (m[id] || 0) - use;
    Core.saveItems(m);
    return { ok: true, id: id, used: use, count: m[id], items: m };
  };
  Core.buyShopItem = function (id, currency) {
    const def = Core.shopItem(id);
    if (!def) return { ok: false, error: 'bad_item' };
    const cur = (currency === 'gems') ? 'gems' : 'gold';
    const price = Math.max(0, Math.floor(Number(def[cur]) || 0));
    const have = Math.max(0, Number(Core.wallet[cur]) || 0);
    if (have < price) return { ok: false, error: 'insufficient', currency: cur, need: price, have: have, short: price - have };
    if (cur === 'gold') Core.addGold(-price); else Core.addGems(-price);
    const r = Core.addItem(id, 1);
    return { ok: true, id: id, currency: cur, cost: price, count: r.count,
      gold: Core.wallet.gold, gems: Core.wallet.gems, goldAfter: Core.wallet.gold, gemsAfter: Core.wallet.gems, items: r.items };
  };
  /* 🔨 장인의 망치 — 합성/진화 게이지 +20%p (100% 클램프) */
  Core.useArtisanHammer = function (kind) {
    const k = (kind === 'evolve' || kind === 'evo') ? 'evo' : 'fuse';
    if (Core.itemCount('artisan_hammer') < 1) return { ok: false, error: 'insufficient', id: 'artisan_hammer' };
    const g = Core.forgeGauge();
    const before = g[k];
    if (before >= Core.FORGE_GAUGE_MAX) return { ok: false, error: 'max', kind: k, before: before, after: before };
    const after = Math.min(Core.FORGE_GAUGE_MAX, before + Core.FORGE_HAMMER_GAUGE);
    Core.saveForgeGauge(k === 'evo' ? { evo: after } : { fuse: after });
    const used = Core.useItem('artisan_hammer', 1);
    return { ok: true, kind: k, before: before, after: after, gain: after - before, count: used.count };
  };
  /* 🧪 스태미나 포션 — 즉시 +30 (최대치 초과 허용 · orig-quest.js Stamina.addOver) */
  Core.useStaminaPotion = function () {
    if (Core.itemCount('stamina_potion') < 1) return { ok: false, error: 'insufficient', id: 'stamina_potion' };
    const St = (MD.Orig && MD.Orig.Stamina) ? MD.Orig.Stamina : null;
    if (!St || !St.addOver) return { ok: false, error: 'no_stamina' };
    const st = St.info();
    if (st.unlimited) return { ok: false, error: 'unlimited' };
    const r = St.addOver(Core.STAMINA_POTION_AMOUNT);
    if (!r.ok) return { ok: false, error: r.reason || 'cap', cur: r.cur, max: r.max };
    const used = Core.useItem('stamina_potion', 1);
    return { ok: true, id: 'stamina_potion', before: st.raw, after: r.cur, max: r.max, gain: r.gained, count: used.count };
  };
  /* 🔧 퍼거스 수리 키트 — 원하는 카드 내구도 4/4 즉시 수리 (orig-social.js Durability) */
  Core.useRepairKit = function (cardId) {
    if (Core.itemCount('repair_kit') < 1) return { ok: false, error: 'insufficient', id: 'repair_kit' };
    const D = (MD.Orig && MD.Orig.Durability) ? MD.Orig.Durability : null;
    if (!D) return { ok: false, error: 'no_durability' };
    if (!cardId || !MD.CARD[cardId]) return { ok: false, error: 'no_card' };
    if (!Core.hasCard(cardId)) return { ok: false, error: 'not_owned' };
    const before = D.get(cardId);
    if (before >= D.MAX) return { ok: false, error: 'full', cardId: cardId, before: before };
    const used = Core.useItem('repair_kit', 1);
    D.set(cardId, D.MAX);
    return { ok: true, id: 'repair_kit', cardId: cardId, name: (MD.CARD[cardId] || {}).name || cardId, before: before, after: D.MAX, count: used.count };
  };

  Core.collectionCount = function () { return MD.CARDS.filter(c => Core.hasCard(c.id)).length; };
  Core.level = function () { return 1 + Math.floor(Math.max(0, Number(Core.me.exp) || 0) / 100); };
  Core.addExp = function (n) { Core.me.exp = Math.max(0, (Number(Core.me.exp) || 0) + (Number(n) || 0)); Core.saveProfile(); };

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
    /* v95: 변종 카드(속성 변종 포함)도 속성 집합에 포함 — MD.cardAttrOf 가 기본/변종 속성을 Proxy 없이도 해석 */
    (cards || []).forEach(id => { const a = (MD.cardAttrOf ? MD.cardAttrOf(id) : null) || ((MD.CARD[id] || {}).attr); if (a) s.add(a); });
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
  /* ---------- ⭐ v17 카드 파워 · 덱 시너지 점수 (내 최강 추천 덱 · 스마트 채우기 공용) ----------
     · 등급 점수(boss > primordial > 신화(hero) > legend > epic > rare > common)가 가장 큰 비중
     · Lv.1~2 스탯/효과 효율 + 키워드 + 등장/유언 효과 가산
     · 현재 덱의 부족한 역할(저/중/고코스트 · 크리처/주문 · 수호 · 회복/방어) 보완 가산
     · opts.preferAttrs(스토리 보스 추천 속성)와 일치하면 속성 상성 보너스 */
  const RARITY_SCORE = { mythic: 160, boss: 140, primordial: 130, hero: 100, legend: 78, epic: 58, rare: 40, common: 22 };
  Core.RARITY_SCORE = RARITY_SCORE;
  Core.rarityScore = function (r) { return RARITY_SCORE[r] || 22; };
  Core.RARITY_LABEL = { mythic: '초월', boss: '보스', primordial: '태초', hero: '신화', legend: '전설', epic: '영웅급', rare: '희귀', common: '일반' };
  Core.raritySummary = function (counts) {
    const order = ['boss', 'primordial', 'hero', 'legend', 'epic', 'rare', 'common'];
    return order.filter(r => counts && counts[r] > 0).map(r => (Core.RARITY_LABEL[r] || r) + counts[r]).join('·');
  };
  function cardHasKw(c, name) {
    const kws = (c && c.lv && c.lv[0] && c.lv[0].kw) || [];
    for (let i = 0; i < kws.length; i++) { if (String(kws[i]).split(':')[0] === name) return true; }
    return false;
  }
  function cardKwVal(c, name) {
    const kws = (c && c.lv && c.lv[0] && c.lv[0].kw) || [];
    let v = 0;
    kws.forEach(k => { const p = String(k).split(':'); if (p[0] === name) v = Math.max(v, p[1] != null ? +p[1] : 1); });
    return v;
  }
  function cardLv1Cost(c) { const L = (c && c.lv && c.lv[0]) || {}; return Math.max(1, L.cost || 1); }
  const OP_VALUE = {
    dmgChosen: 3.2, dmgAllEnemy: 4.4, dmgEnemyHero: 3.8, dmgRandomEnemy: 3.0, dmgRandomEnemyFromChosenAtk: 3.0, chain: 3.0,
    healHero: 2.0, healChosenAlly: 2.0, healAllAllyCreatures: 2.0,
    buffChosenAlly: 3.0, buffAllAlly: 4.0, buffRandomAlly: 3.0,
    grantKeywordChosenAlly: 4.0, grantKeywordAllAlly: 5.0,
    addRes: 3.5, recallRandom: 3.5, recallAttr: 3.5, drainEnemyRes: 4.0, discardRandomEnemy: 3.5,
    silenceChosenEnemy: 6.0, transformChosenEnemy: 8.0, destroyWeakRandomEnemy: 6.0, destroyStrongestEnemy: 8.0, destroyRandomEnemy: 7.0, destroyChosenAlly: 1.0,
    poisonAllEnemy: 2.6, poisonChosenEnemy: 2.0, poisonAdjacentEnemies: 2.0,
    summonToken: 6.0, reviveFromCemetery: 8.0, cleanseAllAlly: 2.0, purifyChosen: 2.0, mresChosen: 2.0, regenChosen: 2.0, bounceChosenAlly: 1.0,
    /* v37 시너지 확장팩 신규 주문 효과 */
    nextTurnRes: 2.6, shadowBurst: 4.6,
    /* v38 원작 카드 공통 신규 훅 */
    destroyChosenEnemy: 8.0, destroyAllEnemy: 6.6, sacrificeOtherAllies: 0.6
  };
  function opsValue(ops) {
    let v = 0;
    (ops || []).forEach(o => {
      const op = o && o.op; if (!op) return;
      const base = OP_VALUE[op] || 2;
      let mag = 1;
      if (o.v != null) mag = Math.min(3, 0.55 + (+o.v || 0) * 0.25);
      if (o.n != null) mag *= Math.min(3, +o.n || 1);
      if (op === 'buffAllAlly' || op === 'buffChosenAlly' || op === 'buffRandomAlly') mag = Math.max(0.8, ((+o.atk || 0) + (+o.hp || 0) + (+o.def || 0)) / 3);
      if (op === 'summonToken') mag = 2.4;
      if (op === 'reviveFromCemetery') mag = 2.2;
      if (op === 'dmgAllEnemy') mag = 0.5 + (+o.v || 0) * 0.4;
      if (op === 'dmgChosen') { mag = 0.4 + (+o.v || 0) * 0.42; if (o.ignoreDef) mag *= 1.15; }
      if (op === 'healHero') mag = 0.4 + (+o.v || 0) * 0.22;
      if (op === 'addRes') mag = 1;
      v += base * mag;
    });
    return v;
  }
  /* 카드 한 장의 절대 파워 점수 (등급 + 스탯/효과 효율 + 키워드 + 등장/유언) */
  Core.cardPowerScore = function (cardId) {
    const c = MD.CARD[cardId]; if (!c) return 0;
    const L = (c.lv && c.lv[0]) || {};
    let s = Core.rarityScore(c.rarity);
    if (c.type === 'creature') {
      let eff = 0;
      for (let i = 0; i < 2 && c.lv[i]; i++) {
        const X = c.lv[i], cx = Math.max(1, X.cost || 1);
        const e = ((X.atk || 0) + (X.hp || 0) + (X.def || 0) * 1.4) / cx;
        eff += e * (i === 0 ? 0.65 : 0.35);
      }
      s += Math.min(36, eff * 4.2);
      const kwScore = { guard: 5, rush: 4.5, pierce: 4.5, vamp: 4.5, reborn: 3.5 };
      Object.keys(kwScore).forEach(k => { if (cardHasKw(c, k)) s += kwScore[k]; });
      const mres = cardKwVal(c, 'mres'); if (mres) s += Math.min(6, 2.5 + mres * 1.2);
      const regen = cardKwVal(c, 'regen'); if (regen) s += Math.min(7, 2 + regen * 1.6);
      /* v37 시너지 확장팩 크리처 패시브 가산 (스마트 채우기·추천 덱 점수) */
      if (L.turnRes) s += 5;
      if (L.turnHealHero) s += 3.5;
      if (L.attackBuff) s += 3.5;
      if (L.spellTrigger) s += 4;
      if (L.spellReflect) s += 2.5;
      if (L.healBuff) s += 3;
      if (L.atkPerGrave) s += 3.5;
      if (L.onEnemyDeath) s += 3.5;
      if (L.turnHpGrow) s += 3.5;
      if (L.poisonStrike) s += 2.5;
      if (L.poisonThorns) s += 1.5;
      if (L.thorns) s += 2.5;
      if (L.turnRandomEnemy) s += 3.5;
      const entryDeath = opsValue(L.entry) + opsValue(L.death);
      if (entryDeath > 0) s += Math.min(15, 2.5 + entryDeath * 1.1);
    } else {
      const cost = cardLv1Cost(c);
      const eff = opsValue(L.eff);
      s += Math.min(30, eff / cost * 2.4);
      const cats = c.spellCats || [];
      if (cats.indexOf('광역') >= 0) s += 4;
      if (cats.indexOf('제거') >= 0) s += 4;
    }
    return Math.round(s * 10) / 10;
  };
  /* 현재 덱 구성 분석 — 부족한 역할을 센다 */
  Core.analyzeDeckNeeds = function (cards) {
    const list = (cards || []).map(id => MD.CARD[id]).filter(Boolean);
    const need = { total: list.length, low: 0, mid: 0, high: 0, creatures: 0, spells: 0, guards: 0, heal: 0, defense: 0, power: 0 };
    list.forEach(c => {
      const L = (c.lv && c.lv[0]) || {};
      const cost = Math.max(1, L.cost || 1);
      if (cost <= 2) need.low++; else if (cost <= 4) need.mid++; else need.high++;
      if (c.type === 'creature') need.creatures++; else need.spells++;
      const hasGuard = cardHasKw(c, 'guard') || ((L.text || '').indexOf('수호') >= 0);
      if (hasGuard) need.guards++;
      const ops = (L.entry || []).concat(L.death || [], L.eff || []);
      let heal = cardHasKw(c, 'regen') || cardKwVal(c, 'mres') > 0;
      if (ops.some(o => o && ['healHero', 'healChosenAlly', 'healAllAllyCreatures'].indexOf(o.op) >= 0)) heal = true;
      if ((L.text || '').indexOf('회복') >= 0) heal = true;
      if (heal) need.heal++;
      if (heal || hasGuard || cardKwVal(c, 'mres') > 0) need.defense++;
      need.power += Core.cardPowerScore(c.id);
    });
    return need;
  };
  /* 부족한 역할 보완 점수 */
  Core.cardNeedBonus = function (card, needs, opts) {
    opts = opts || {};
    const L = (card.lv && card.lv[0]) || {};
    const cost = Math.max(1, L.cost || 1);
    const isCreature = card.type === 'creature', isSpell = card.type === 'spell';
    let b = 0;
    /* 저코스트(1~2코) 목표 3~4장 */
    if (needs.low < 4 && cost <= 2) b += (4 - needs.low) * 9;
    /* 중코스트(3~4코) 목표 4~5장 */
    if (needs.mid < 4 && cost >= 3 && cost <= 4) b += (4 - needs.mid) * 4;
    /* 고코스트(5코+) 피니셔 목표 2~3장 */
    if (needs.high < 2 && cost >= 5) b += (2 - needs.high) * 14;
    /* 크리처 목표 7~9장 · 주문 목표 2~4장 — 부족한 역할은 등급 차이를 넘어설 만큼 가산해 실제로 보완되게 한다 */
    if (needs.creatures < 7 && isCreature) b += (7 - needs.creatures) * 4.5;
    if (needs.spells < 2 && isSpell) b += (2 - needs.spells) * 30;
    if (needs.spells < 4 && isSpell) b += 8;
    if (needs.creatures >= 9 && isCreature) b -= 8;
    if (needs.spells >= 4 && isSpell) b -= 5;
    /* 수호 0~1장이면 가산 */
    if (needs.guards <= 1 && (cardHasKw(card, 'guard') || ((L.text || '').indexOf('수호') >= 0))) b += (needs.guards === 0 ? 16 : 10);
    /* 회복/방어(healHero·regen·mres) 전무 시 가산 */
    if (!needs.defense && (cardHasKw(card, 'regen') || cardKwVal(card, 'mres') > 0 || ((L.text || '').indexOf('회복') >= 0))) b += 12;
    /* 속성 상성 보너스 */
    const pref = opts.preferAttrs || [];
    if (pref.length && pref.indexOf(card.attr) >= 0) b += 16;
    return b;
  };
  /* 덱에 카드 한 장을 넣었을 때의 종합 점수 — 배치 불가(중복·4속성)면 -9999 */
  Core.scoreCardForDeck = function (cardId, currentDeck, opts) {
    opts = opts || {};
    const card = MD.CARD[cardId]; if (!card) return -9999;
    const deck = Array.isArray(currentDeck) ? currentDeck : [];
    if (deck.indexOf(cardId) >= 0) return -9999;
    if (!opts.ignoreAttrLimit && Core.deckAttrSet(deck.concat([cardId])).size > 3) return -9999;
    const needs = Core.analyzeDeckNeeds(deck);
    let s = Core.cardPowerScore(cardId) + Core.cardNeedBonus(card, needs, opts);
    if (deck.length && Core.deckAttrSet(deck).has(card.attr)) s += (opts.sameAttrBonus != null ? opts.sameAttrBonus : 4);
    return Math.round(s * 10) / 10;
  };
  /* 🧠 스마트 채우기 — 빈칸을 하나씩 채울 때마다 부족한 부분을 다시 계산해 보유 최강 카드를 투입 */
  Core.smartFill = function (cards, count, opts) {
    opts = opts || {};
    const cur = Array.isArray(cards) ? cards.slice() : [];
    const room = Math.max(0, 12 - cur.length);
    const need = (count == null) ? room : Math.min(count, room);
    const picked = [], labels = {};
    if (need <= 0) return { picked: picked, labels: labels, added: 0 };
    const curAttrs = Core.deckAttrSet(cur);
    const preferAttrs = opts.preferAttrs || MD.ATTR_ORDER.filter(a => curAttrs.has(a));
    let guard = 0;
    while (picked.length < need && guard++ < 30) {
      const deck = cur.concat(picked);
      const needs0 = Core.analyzeDeckNeeds(deck);
      let best = null, bestScore = -Infinity;
      MD.CARDS.forEach(c => {
        if (deck.indexOf(c.id) >= 0 || !Core.hasCard(c.id)) return;
        const sc = Core.scoreCardForDeck(c.id, deck, { preferAttrs: preferAttrs });
        if (sc <= -9998) return;
        if (sc > bestScore) { bestScore = sc; best = c.id; }
      });
      if (!best) break;
      const c = MD.CARD[best], L = (c.lv && c.lv[0]) || {}, cost = Math.max(1, L.cost || 1);
      const hasGuard = cardHasKw(c, 'guard') || ((L.text || '').indexOf('수호') >= 0);
      const hasHeal = cardHasKw(c, 'regen') || cardKwVal(c, 'mres') > 0 || ((L.text || '').indexOf('회복') >= 0);
      let label = '전력';
      if (hasGuard && needs0.guards <= 1) label = '수호';
      else if (c.type === 'spell' && needs0.spells < 4) label = '주문';
      else if (hasHeal && !needs0.defense) label = '회복';
      else if (cost <= 2 && needs0.low < 4) label = '저코';
      else if (cost >= 5 && needs0.high < 2) label = '고코';
      else if (c.type === 'creature' && needs0.creatures < 7) label = '크리처';
      else if (cost >= 3 && cost <= 4 && needs0.mid < 4) label = '중코';
      else if (Core.rarityScore(c.rarity) >= RARITY_SCORE.epic) label = '고등급';
      picked.push(best);
      labels[label] = (labels[label] || 0) + 1;
    }
    return { picked: picked, labels: labels, added: picked.length };
  };
  /* ⭐ 내 보유 카드로 추천 덱 자동 편성 — 추천 속성(preferAttrs) + 보유 최강 + 최적 밸런스 12장 */
  Core.buildRecommendedDeck = function (opts) {
    opts = opts || {};
    const wantCount = Math.min(12, opts.count || 12);
    const pref = (opts.preferAttrs || []).filter(a => MD.ATTRS[a]);
    const keep = (opts.keep || []).filter(id => MD.CARD[id] && Core.hasCard(id));
    const cards = [];
    keep.forEach(id => { if (cards.length < wantCount && cards.indexOf(id) < 0) cards.push(id); });
    const allow = new Set(Core.deckAttrSet(cards));
    pref.forEach(a => { if (allow.size < 3 || allow.has(a)) allow.add(a); });
    const roomIn = function () {
      let n = 0;
      MD.CARDS.forEach(c => { if (allow.has(c.attr) && Core.hasCard(c.id) && cards.indexOf(c.id) < 0) n++; });
      return n >= (wantCount - cards.length);
    };
    if (!roomIn() && allow.size < 3) {
      const attrPower = {};
      MD.CARDS.forEach(c => { if (Core.hasCard(c.id) && !allow.has(c.attr)) attrPower[c.attr] = (attrPower[c.attr] || 0) + Core.scoreCardForDeck(c.id, [], { ignoreAttrLimit: true }); });
      MD.ATTR_ORDER.filter(a => !allow.has(a)).sort((a, b) => (attrPower[b] || 0) - (attrPower[a] || 0)).forEach(a => { if (!roomIn() && allow.size < 3) allow.add(a); });
    }
    let guard = 0;
    while (cards.length < wantCount && guard++ < 40) {
      let best = null, bestScore = -Infinity;
      MD.CARDS.forEach(c => {
        if (cards.indexOf(c.id) >= 0 || !Core.hasCard(c.id) || !allow.has(c.attr)) return;
        const sc = Core.scoreCardForDeck(c.id, cards, { preferAttrs: pref, ignoreAttrLimit: true });
        if (sc > bestScore) { bestScore = sc; best = c.id; }
      });
      if (!best) break;
      cards.push(best);
    }
    const counts = {}, attrs = {};
    cards.forEach(id => { const c = MD.CARD[id]; counts[c.rarity] = (counts[c.rarity] || 0) + 1; attrs[c.attr] = (attrs[c.attr] || 0) + 1; });
    return { cards: cards, counts: counts, attrs: attrs, attrList: Array.from(allow), kept: keep.length, power: Math.round(cards.reduce((n, id) => n + Core.cardPowerScore(id), 0)) };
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
    /* v13: 👑 보스 한정(storyOnly) 카드는 rarity 'boss' 이면서 storyOnly — 뽑기 어디에서도 절대 등장하지 않는다
       v26: 📅 출석 한정(attendanceOnly) 카드(도르마무)도 팩·조합소·아레나·거래소 등장 0%
       v58: ⚗️ 공방 전용(forgeOnly) 카드 10장도 모든 팩·조합소·아레나·상점 등장 0% — 오직 영구 공방 합성/진화로만 획득 */
    const rollable = c => !c.storyOnly && c.rarity !== 'boss' && !c.attendanceOnly && !c.forgeOnly && !c.eventOnly && !c.arenaOnly && !c.endgameOnly;   /* v66: 🎄 이벤트 한정(eventOnly) 카드도 팩 등장 0% · v71: 🏆 아레나 한정(arenaOnly) 카드도 팩 등장 0% · v93: 🏆 내 덱 도전 전용(endgameOnly) 카드도 팩 등장 0% */
    /* v82: ⚡ 확장팩 부스터(cardPacks) — 지정한 pack 태그의 카드만 등장 (예: G34 = 원작 G3·G4 + 신규 10장) */
    const inPack = c => !pack.cardPacks || !pack.cardPacks.length || pack.cardPacks.indexOf(c.pack) >= 0;
    const pool = MD.CARDS.filter(c => rollable(c) && (!pack.attr || c.attr === pack.attr) && inPack(c));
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
      if (!cands.length) cands = MD.CARDS.filter(c => rollable(c) && c.rarity !== 'primordial' && inPack(c));
      const def = cands[Math.floor(Math.random() * cands.length)];
      cards.push({ id: def.id });
    }
    return cards;
  };  
  /* ---------- ⚗️ 카드 조합소 — 상위 등급 확정 조합 (✦ 태초·👑 보스는 절대 나오지 않음) ---------- */
  Core.rollCraft = function (toRarity) {
    if (!toRarity || toRarity === 'primordial' || toRarity === 'boss' || toRarity === 'mythic') return null;   // ✦ 태초 · 👑 보스 · 📅 초월은 조합 불가
    const pool = MD.CARDS.filter(c => c.rarity === toRarity && c.rarity !== 'primordial' && c.rarity !== 'boss' && c.rarity !== 'mythic' && !c.storyOnly && !c.attendanceOnly && !c.forgeOnly && !c.eventOnly && !c.arenaOnly && !c.endgameOnly);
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

  /* ---------- v34: 📦 데이터 백업 · 복원 (기기 이동) ----------
     · localStorage 의 'md_' 로 시작하는 모든 키 + 웹 빌드의 'mdweb_' 키(관리자 잠금 해제 mdweb_admin_unlocked 포함)를
       자동 수집해 JSON { app:'mabinogi-duel', ver:34, exportedAt, data:{키:값} } 으로 만들고,
       UTF-8 안전 Base64 로 인코딩한 백업 코드 문자열 'MD34:…' 를 만든다.
     · Core.exportSaveData()        → { ok, code:'MD34:…', json, fileName, exportedAt, keyCount, summary }
     · Core.previewSaveData(input)   → 저장소를 건드리지 않고 복원 가능 여부·요약만 반환 { ok, error?, summary, keyCount, exportedAt }
     · Core.importSaveData(input, o) → 'MD34:…' 코드 · 순수 JSON 문자열 · 파싱된 객체 모두 허용.
         실패 시 기존 데이터를 절대 건드리지 않고 { ok:false, error } 반환.
         성공 시 기존 키를 mdv34_safety_backup 에 안전 백업 → data 의 모든 키로 교체 → 요약 반환 + 새로고침(location.reload).
         (대상 기기의 원격 난이도 타임스탬프 md_remote_diff_ts 가 백업보다 새로우면 그 원격 설정 3키는 유지)
  --------------------------------------------------------------- */
  Core.SAVE_VER = 34;
  Core.SAVE_APP = 'mabinogi-duel';
  Core.SAVE_CODE_PREFIX = 'MD34:';
  Core.SAVE_KEY_PREFIXES = ['md_'];
  /* 웹 빌드에서 내 기기·계정에 속하는 mdweb_ 키만 포함(관리자 잠금 해제 mdweb_admin_unlocked 포함).
     mdweb_ranks·mdweb_listings·mdweb_decks·mdweb_trades·mdweb_rooms 같은 공개 허브 공유 캐시는 제외한다. */
  Core.SAVE_MDWEB_OWN_KEYS = ['mdweb_admin_unlocked', 'mdweb_player', 'mdweb_uid', 'mdweb_cid', 'mdweb_claimed_gifts', 'mdweb_gm_gift_history'];
  Core.SAVE_ADMIN_KEY = 'mdweb_admin_unlocked';
  Core.SAVE_SAFETY_KEY = 'mdv34_safety_backup';   /* 복원 직전 기존 데이터 안전 백업(백업 대상 접두사 아님) */
  Core.SAVE_REMOTE_KEYS = ['md_remote_diff_ts', 'md_remote_diff_lv', 'md_story_diff_level'];

  function saveIsKey(k) {
    if (!k || typeof k !== 'string') return false;
    for (var i = 0; i < Core.SAVE_KEY_PREFIXES.length; i++) {
      if (k.indexOf(Core.SAVE_KEY_PREFIXES[i]) === 0) return true;
    }
    return Core.SAVE_MDWEB_OWN_KEYS.indexOf(k) >= 0;
  }
  function saveB64EncodeUtf8(str) {
    var s = String(str);
    if (typeof TextEncoder === 'undefined') return btoa(unescape(encodeURIComponent(s)));
    var bytes = new TextEncoder().encode(s);
    var bin = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return btoa(bin);
  }
  function saveB64DecodeUtf8(b64) {
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    }
    /* 아주 오래된 브라우저 폴백 */
    var esc = '';
    for (var j = 0; j < bytes.length; j++) esc += '%' + ('0' + bytes[j].toString(16)).slice(-2);
    return decodeURIComponent(esc);
  }
  function saveMaybeJson(v, def) {
    if (v == null) return def;
    try { return JSON.parse(v); } catch (e) { return v; }
  }
  function saveNumTs(v) {
    if (v == null) return 0;
    var n = Number(String(v).replace(/"/g, '').trim());
    return (isFinite(n) && n > 0) ? n : 0;
  }
  function savePad2(n) { return (n < 10 ? '0' : '') + n; }

  Core.collectSaveKeys = function () {
    var out = [];
    try {
      var ls = window.localStorage;
      for (var i = 0; i < ls.length; i++) {
        var k = ls.key(i);
        if (saveIsKey(k)) out.push(k);
      }
    } catch (e) { }
    out.sort();
    return out;
  };
  Core.collectSaveData = function () {
    var data = {};
    try {
      var ls = window.localStorage;
      Core.collectSaveKeys().forEach(function (k) {
        var v = ls.getItem(k);
        if (v != null) data[k] = v;
      });
    } catch (e) { }
    return data;
  };
  /* raw data({키:문자열}) → 복원 요약(닉네임 · 레벨 · 스토리 · 카드 종수 · 재화 · 난이도 · GM) */
  Core.summarizeSaveData = function (data) {
    data = (data && typeof data === 'object') ? data : {};
    var p = saveMaybeJson(data['md_profile'], null);
    if (!p || typeof p !== 'object') p = {};
    var exp = Math.max(0, Math.floor(Number(p.exp) || 0));
    var w = saveMaybeJson(data['md_wallet'], null);
    if (!w || typeof w !== 'object') w = {};
    var ownedRaw = saveMaybeJson(data['md_owned'], null);
    if (!ownedRaw || typeof ownedRaw !== 'object') ownedRaw = {};
    var cardCount = 0;
    try {
      var catalog = (typeof MD !== 'undefined' && MD.CARD) ? MD.CARD : null;
      Object.keys(ownedRaw).forEach(function (id) {
        var isVar = (typeof MD !== 'undefined' && MD.isVariantId && MD.isVariantId(id));
        if (!isVar && (Number(ownedRaw[id]) || 0) > 0 && (!catalog || catalog[id])) cardCount++;
      });
    } catch (e) { cardCount = 0; }
    /* v63: 🧬 보유 변종 수(md_variants) 요약 */
    var varRaw = saveMaybeJson(data['md_variants'], null);
    var variantCount = 0;
    if (varRaw && typeof varRaw === 'object' && !Array.isArray(varRaw)) {
      Object.keys(varRaw).forEach(function (vid) {
        if ((Number(varRaw[vid]) || 0) > 0 && (!MD.isVariantId || MD.isVariantId(vid))) variantCount++;
      });
    }
    var st = saveMaybeJson(data['md_story'], null);
    if (!st || typeof st !== 'object') st = {};
    var cleared = Array.isArray(st.cleared) ? st.cleared : [];
    var hardCleared = Array.isArray(st.hardCleared) ? st.hardCleared : [];
    var maxStage = 0;
    cleared.concat(hardCleared).forEach(function (n) { var x = Number(n) || 0; if (x > maxStage) maxStage = x; });
    var diffRaw = saveMaybeJson(data['md_story_diff_level'], null);
    var diffLv = Math.round(Number(diffRaw));
    if (!isFinite(diffLv) || diffLv < 1 || diffLv > 10) diffLv = (MD.STORY_DIFF_DEFAULT || 6);
    var att = saveMaybeJson(data['md_attendance'], null);
    if (!att || typeof att !== 'object') att = {};
    /* v59: 공방 게이지(md_forge_gauge) 요약 */
    var gaugeRaw = saveMaybeJson(data['md_forge_gauge'], null);
    var forgeGauge = { fuse: 0, evo: 0 };
    if (gaugeRaw && typeof gaugeRaw === 'object') {
      forgeGauge.fuse = Math.max(0, Math.min(100, Math.round(Number(gaugeRaw.fuse) || 0)));
      forgeGauge.evo = Math.max(0, Math.min(100, Math.round(Number(gaugeRaw.evo) || 0)));
    }
    /* v60: 🛍️ 아이템 상점 보유(md_items) 요약 */
    var itemsRaw = saveMaybeJson(data['md_items'], null);
    if (!itemsRaw || typeof itemsRaw !== 'object') itemsRaw = {};
    var items = {};
    (typeof Core.SHOP_ITEMS !== 'undefined' ? Core.SHOP_ITEMS : []).forEach(function (it) {
      items[it.id] = Math.max(0, Math.floor(Number(itemsRaw[it.id]) || 0));
    });
    var unlockedRaw = data[Core.SAVE_ADMIN_KEY];
    var gmUnlocked = String(unlockedRaw == null ? '' : unlockedRaw).replace(/"/g, '').trim() === '1';
    var gmAutoRaw = data[Core.GM_AUTO_KEY];
    var gmAuto = String(gmAutoRaw == null ? '' : gmAutoRaw).replace(/"/g, '').trim() === '1';
    var keys = Object.keys(data).length;
    return {
      name: String(p.name || '에린의 모험가'), exp: exp, level: 1 + Math.floor(exp / 100),
      storyCleared: cleared.length, storyHardCleared: hardCleared.length, storyMax: maxStage,
      cardCount: cardCount,
      gold: Math.max(0, Number(w.gold) || 0), gems: Math.max(0, Number(w.gems) || 0), starlight: Math.max(0, Number(w.starlight) || 0),
      diffLevel: diffLv, attendanceDay: Math.max(0, Math.min(31, Math.floor(Number(att.day) || 0))),
      forgeGauge: forgeGauge, items: items, variants: variantCount,
      gm: gmUnlocked, gmAuto: gmAuto, keyCount: keys
    };
  };

  /* 현재 localStorage → 백업 코드(MD34:…) · JSON 문자열 · 파일명 · 요약 */
  Core.exportSaveData = function (opts) {
    opts = opts || {};
    var data = Core.collectSaveData();
    var exportedAt = Date.now();
    var payload = { app: Core.SAVE_APP, ver: Core.SAVE_VER, exportedAt: exportedAt, data: data };
    var json = JSON.stringify(payload);
    var code = Core.SAVE_CODE_PREFIX + saveB64EncodeUtf8(json);
    var d = new Date(exportedAt);
    var fileName = 'mabinogi-duel-backup-' + d.getFullYear() + savePad2(d.getMonth() + 1) + savePad2(d.getDate()) + '.json';
    return {
      ok: true, code: code, json: json, fileName: fileName, exportedAt: exportedAt,
      keyCount: Object.keys(data).length, summary: Core.summarizeSaveData(data)
    };
  };

  /* 입력(코드 문자열 · 순수 JSON 텍스트 · 파싱된 객체) → { payload:{app,ver,exportedAt,data}, keyCount } | throw Error */
  Core.parseSavePayload = function (input) {
    var obj = null;
    if (input && typeof input === 'object') {
      obj = input;
    } else {
      var s = String(input == null ? '' : input).replace(/^\uFEFF/, '').trim();
      if (!s) throw new Error('백업 코드나 JSON 파일 내용을 붙여넣어 주세요.');
      if (/^MD34\s*:/i.test(s)) {
        var b64 = s.slice(s.indexOf(':') + 1).replace(/\s+/g, '');
        if (!b64) throw new Error('백업 코드가 비어 있습니다.');
        var decoded;
        try { decoded = saveB64DecodeUtf8(b64); } catch (e) { throw new Error('백업 코드가 손상되었습니다 (Base64 해독 실패).'); }
        try { obj = JSON.parse(decoded); } catch (e) { throw new Error('백업 코드가 손상되었습니다 (JSON 형식 오류).'); }
      } else if (s.charAt(0) === '{') {
        try { obj = JSON.parse(s); } catch (e) { throw new Error('백업 JSON을 읽을 수 없습니다 (형식 오류).'); }
      } else {
        throw new Error('백업 코드(MD34:…) 또는 백업 JSON 파일 내용이 필요합니다.');
      }
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('백업 데이터 형식이 올바르지 않습니다.');
    var payload;
    if (obj.app != null || obj.data != null) {
      if (String(obj.app || '') !== Core.SAVE_APP) throw new Error('마비노기 듀얼 백업 데이터가 아닙니다.');
      if (!obj.data || typeof obj.data !== 'object' || Array.isArray(obj.data)) throw new Error('백업 데이터에 저장 내용(data)이 없습니다.');
      payload = { app: Core.SAVE_APP, ver: Number(obj.ver) || Core.SAVE_VER, exportedAt: Number(obj.exportedAt) || 0, data: obj.data };
    } else {
      /* data 래퍼 없는 순수 {키:값} 맵도 허용(모든 키가 md_/mdweb_ 인 경우만) */
      var bareKeys = Object.keys(obj);
      if (!bareKeys.length || !bareKeys.every(function (k) { return saveIsKey(k); })) throw new Error('마비노기 듀얼 백업 데이터가 아닙니다.');
      payload = { app: Core.SAVE_APP, ver: Core.SAVE_VER, exportedAt: 0, data: obj };
    }
    var data = {}, count = 0;
    Object.keys(payload.data).forEach(function (k) {
      if (!saveIsKey(k)) return;
      var v = payload.data[k];
      if (v == null) return;
      if (typeof v !== 'string') v = JSON.stringify(v);
      data[k] = v; count++;
    });
    if (!count) throw new Error('백업 데이터에 복원할 항목이 없습니다.');
    return { payload: { app: payload.app, ver: payload.ver, exportedAt: payload.exportedAt, data: data }, keyCount: count };
  };

  Core.previewSaveData = function (input) {
    try {
      var res = Core.parseSavePayload(input);
      return { ok: true, ver: res.payload.ver, exportedAt: res.payload.exportedAt, keyCount: res.keyCount, summary: Core.summarizeSaveData(res.payload.data) };
    } catch (e) {
      return { ok: false, error: (e && e.message) ? e.message : String(e) };
    }
  };

  Core.importSaveData = function (input, opts) {
    opts = opts || {};
    var parsed;
    try { parsed = Core.parseSavePayload(input); }
    catch (e) { return { ok: false, error: (e && e.message) ? e.message : String(e) }; }
    var data = parsed.payload.data;
    var ls = null;
    try { ls = window.localStorage; ls.getItem(''); } catch (e) { ls = null; }
    if (!ls) return { ok: false, error: '이 브라우저에서는 저장소를 사용할 수 없습니다.' };

    var current = Core.collectSaveData();
    /* 원격 난이도 타임스탬프(md_remote_diff_ts)가 유효하고 백업보다 새로우면 대상 기기의 원격 설정을 유지 */
    var curTs = saveNumTs(current['md_remote_diff_ts']);
    var backTs = saveNumTs(data['md_remote_diff_ts']);
    var keepRemote = (curTs > 0 && curTs > backTs);
    var keepRemoteKeys = {};
    if (keepRemote) {
      Core.SAVE_REMOTE_KEYS.forEach(function (k) { if (current[k] != null) keepRemoteKeys[k] = current[k]; });
    }

    /* 안전장치: 복원 직전 상태 백업 */
    try { ls.setItem(Core.SAVE_SAFETY_KEY, JSON.stringify({ at: Date.now(), keys: current })); } catch (e) { }

    try {
      Core.collectSaveKeys().forEach(function (k) { try { ls.removeItem(k); } catch (e) { } });
      Object.keys(data).forEach(function (k) { ls.setItem(k, data[k]); });
      if (keepRemote) Object.keys(keepRemoteKeys).forEach(function (k) { ls.setItem(k, keepRemoteKeys[k]); });
    } catch (e) {
      /* 쓰기 실패 시 기존 상태로 롤백 */
      try {
        Core.collectSaveKeys().forEach(function (k) { try { ls.removeItem(k); } catch (e2) { } });
        Object.keys(current).forEach(function (k) { try { ls.setItem(k, current[k]); } catch (e2) { } });
      } catch (e3) { }
      return { ok: false, error: '저장 공간이 부족하여 복원하지 못했습니다. 기존 데이터는 그대로 유지했습니다.' };
    }

    var finalData = Core.collectSaveData();
    var summary = Core.summarizeSaveData(finalData);
    var autoReload = opts.autoReload !== false;
    if (autoReload) {
      var delay = (opts.reloadDelay != null) ? Math.max(0, Number(opts.reloadDelay) || 0) : 600;
      setTimeout(function () { try { location.reload(); } catch (e) { } }, delay);
    }
    return { ok: true, summary: summary, keyCount: parsed.keyCount, remoteKept: keepRemote, reloading: autoReload };
  };

  MD.Core = Core;
})(window.MD);
