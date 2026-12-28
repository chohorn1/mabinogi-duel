/* ============================================================
   마비노기 듀얼: 에린 아레나 — PvP · 덱 빌더 · 상점/도감 · 미션 · 거래소 · 프로필/GM
   ============================================================ */
(function (MD) {
  'use strict';
  const UI = MD.UI, Core = MD.Core, E = MD.Engine, Packs = MD.Packs, AU = MD.Audio, S = MD.Screens;
  const $ = UI.$, $$ = UI.$$;
  const fmt = (n) => (n || 0).toLocaleString();
  const rndInt = (n) => Math.floor(Math.random() * n);

  function subHead(title, sub, right) {
    return `<div class="sub-head"><button class="back-btn" data-back>◀</button><div class="sub-head-main"><div class="sub-title">${UI.esc(title)}</div><div class="sub-sub">${UI.esc(sub || '')}</div></div>${right || ''}</div>`;
  }
  function bindBack(el) { el.querySelectorAll('[data-back]').forEach(b => { b.onclick = () => { AU.click(); UI.show('lobby'); }; }); }
  function attrDots(cards) { return S.attrDots(cards); }
  /* v54: ⚗️ 합성·진화 공방 상단 버튼 + 카드 미니 배지 (orig-forge.js 로드 전에도 안전) */
  function forgeBarHTML() { return (MD.Orig && MD.Orig.Forge && MD.Orig.Forge.barHTML) ? MD.Orig.Forge.barHTML() : ''; }
  /* v61: 덱 · 도감 상단 우측 컴팩트 ⚗️ 공방 칩 (기존 큰 배너 대체) */
  function forgeChipHTML() { return (MD.Orig && MD.Orig.Forge && MD.Orig.Forge.chipHTML) ? MD.Orig.Forge.chipHTML() : ''; }
  /* v94: 🧬 종족·속성 조합 도감 상단 칩 (덱 편성 · 도감) */
  function codexChipHTML() { return (MD.Orig && MD.Orig.Quest && MD.Orig.Quest.codexChipHTML) ? MD.Orig.Quest.codexChipHTML() : ''; }
  function subHeadChips() { return '<div class="sub-head-chips">' + forgeChipHTML() + codexChipHTML() + '</div>'; }
  function forgeMiniBadge(id) { return (MD.Orig && MD.Orig.Forge && MD.Orig.Forge.cardBadges) ? MD.Orig.Forge.cardBadges(id) : ''; }

  /* ============================================================
     PvP — 방 코드 실시간 대전 · 랭킹 · 공유 덱
     ============================================================ */
  const PV = S.pvp = { room: null, pollTimer: null, view: 'main', joinerRoom: null, error: '' };

  S.renderPvp = renderers_pvp();
  function renderers_pvp() {
    return async function () {
      const el = document.getElementById('screen-pvp');
      const online = Core.server.online;
      const deck = Core.activeDeck();
      el.innerHTML = subHead('👥 친구 대전', '방 코드 실시간 턴 동기화 · 랭킹 보드 · 공유 덱') +
        `<div class="sub-body" id="pvp-body">
          <div class="glass" style="padding:12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
            <div style="flex:1;min-width:140px"><div style="font-weight:800;font-size:14px;color:#ffe9b0">🏆 레이팅 ${fmt(Core.me.rating)}</div>
            <div style="font-size:11.5px;color:var(--dim)">전적 ${Core.me.wins}승 ${Core.me.losses}패 · ${online ? '<span class="ok">● 서버 연결됨</span>' : '<span class="bad">● 오프라인</span>'}</div></div>
            <div style="font-size:12px">${attrDots(deck.cards)} ${UI.esc(deck.name)}</div>
            <button class="btn ghost sm" id="pvp-deck">덱 변경</button>
          </div>
          ${online ? '' : '<div class="glass" style="padding:12px;font-size:12.5px;color:#ffcf8a">서버에 연결되지 않았습니다. Pickle 앱 안에서 열면 친구 대전·랭킹·거래소를 사용할 수 있습니다.</div>'}
          <div class="pvp-grid">
            <div class="pvp-panel glass">
              <h4>🏠 방 만들기 <span style="font-family:var(--f-body);font-weight:600;font-size:11px;color:var(--dim)">— 내가 선공(호스트)</span></h4>
              <div id="pvp-host-area"></div>
            </div>
            <div class="pvp-panel glass">
              <h4>🎟 코드로 참여</h4>
              <div style="display:flex;gap:6px"><input class="input-dark" id="pvp-code-input" placeholder="4자리 방 코드" maxlength="6" autocomplete="off" style="text-transform:uppercase;letter-spacing:.2em;font-family:var(--f-num);font-size:20px;text-align:center"><button class="btn" id="pvp-join">참여</button></div>
              <div id="pvp-join-area" style="font-size:12px;color:var(--dim)"></div>
            </div>
            <div class="pvp-panel glass">
              <h4>🏅 랭킹 보드</h4>
              <div id="pvp-rank" style="font-size:12px;color:var(--dim)">불러오는 중…</div>
            </div>
            <div class="pvp-panel glass">
              <h4>📤 공유 덱 <button class="btn ghost sm" id="pvp-share-deck">내 덱 공유</button></h4>
              <div id="pvp-decks" style="font-size:12px;color:var(--dim)">불러오는 중…</div>
            </div>
          </div>
        </div>`;
      bindBack(el);
      el.querySelector('#pvp-deck').onclick = () => UI.show('deck');
      el.querySelector('#pvp-share-deck').onclick = async () => {
        try { await Core.api('decks/share', 'POST', { name: deck.name, cards: deck.cards }); UI.toast('공유 덱에 등록했습니다!'); loadPvpDecks(); }
        catch (e) { UI.toast('공유 실패: ' + e.message); }
      };
      el.querySelector('#pvp-join').onclick = () => joinByCode(el.querySelector('#pvp-code-input').value);
      el.querySelector('#pvp-code-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') joinByCode(e.target.value); });
      if (!online) { el.querySelector('#pvp-host-area').innerHTML = '<div style="font-size:12px;color:var(--dim)">서버 연결이 필요합니다.</div>'; return; }
      renderHostArea();
      loadPvpRank(); loadPvpDecks();
    };
  }

  function renderHostArea() {
    const el = document.getElementById('pvp-host-area'); if (!el) return;
    const deck = Core.activeDeck();
    if (PV.room) {
      el.innerHTML = `<div style="font-size:12px;color:var(--dim);margin-bottom:4px">이 코드를 친구에게 알려 주세요</div>` +
        `<div class="room-code" id="pvp-room-code">${UI.esc(PV.room.code)}</div>` +
        `<div style="font-size:11.5px;color:var(--dim);margin-top:6px;text-align:center">코드를 길게 눌러 복사한 뒤 친구에게 알려 주세요</div>` +
        `<div style="display:flex;gap:6px;margin-top:8px"><button class="btn red sm" id="pvp-cancel-room">방 닫기</button></div>` +
        `<div style="font-size:12px;color:#ffe9b0;margin-top:8px" id="pvp-wait">⏳ 친구의 입장을 기다리는 중…</div>`;
      el.querySelector('#pvp-cancel-room').onclick = async () => { try { await Core.api('pvp/leave', 'POST', { code: PV.room.code }); } catch (e) { } stopRoomPoll(); PV.room = null; renderHostArea(); };
    } else {
      el.innerHTML = `<div style="font-size:12px;color:var(--dim);margin-bottom:8px">${attrDots(deck.cards)} ${UI.esc(deck.name)} (${deck.cards.length}/12)로 방을 엽니다.</div><button class="btn lg" id="pvp-create">🏠 방 코드 생성</button>`;
      el.querySelector('#pvp-create').onclick = async () => {
        const deck2 = Core.activeDeck(); const errs = Core.validateDeck(deck2.cards); if (errs.length) { UI.toast(errs[0]); return; }
        try {
          const res = await Core.api('pvp/create', 'POST', { deck: deck2.cards, deckName: deck2.name });
          PV.room = res.room; PV.room.deck = deck2.cards.slice(); PV.room.deckName = deck2.name; PV.room.hostDeckRef = deck2.key;
          PV.view = 'host'; PV.error = '';
          renderHostArea(); startRoomPoll();
        } catch (e) { UI.toast('방 생성 실패: ' + e.message); }
      };
    }
  }
  function stopRoomPoll() { if (PV.pollTimer) { clearInterval(PV.pollTimer); PV.pollTimer = null; } }

  function startRoomPoll() {
    stopRoomPoll();
    const code = PV.room.code;
    PV.pollTimer = setInterval(async () => {
      try {
        const res = await Core.api('pvp/state?code=' + encodeURIComponent(code), 'GET');
        if (!res.ok) { stopRoomPoll(); PV.room = null; renderHostArea(); UI.toast('방이 종료되었습니다'); return; }
        const room = res.room;
        if (room.p1 && room.status === 'waiting') {
          // opponent joined — host creates the game state and pushes it
          stopRoomPoll();
          const seed = rndInt(1e9) + 1;
          const state = E.newGame({
            seed, mode: 'pvp',
            p0: { uid: room.p0.uid, name: room.p0.name, heroImg: Core.avatarImgPath(), heroName: '도전자', deck: room.p0.deck, deckName: room.p0.deckName, heroClass: Core.heroClassId(), heroSkin: Core.heroSkinId() },
            p1: { uid: room.p1.uid, name: room.p1.name, heroImg: 'assets/bg/portraits/boss4.webp', heroName: '도전자', deck: room.p1.deck, deckName: room.p1.deckName }
          });
          AU.summon();
          const hostDeckRef = PV.room.hostDeckRef;
          MD.Battle.start({
            state, myIdx: 0, mode: 'pvp', meta: { pvp: { code: room.code }, deckRef: hostDeckRef, deckCards: room.p0.deck.slice() },
            pvp: { code: room.code, version: 0 },
            onFinish: (win, s) => finishPvp(win, s, { code: room.code, deckRef: hostDeckRef, deckCards: room.p0.deck.slice() })
          });
          PV.room = null;
        }
      } catch (e) { }
    }, 1300);
  }

  async function joinByCode(raw) {
    const code = String(raw || '').trim().toUpperCase();
    if (!code) { UI.toast('방 코드를 입력하세요'); return; }
    const deck = Core.activeDeck(); const errs = Core.validateDeck(deck.cards); if (errs.length) { UI.toast(errs[0]); return; }
    const ja = document.getElementById('pvp-join-area');
    try {
      const res = await Core.api('pvp/join', 'POST', { code, deck: deck.cards, deckName: deck.name });
      if (!res.ok) { UI.toast(res.error === 'no_room' ? '존재하지 않는 방 코드입니다' : res.error === 'room_full' ? '이미 인원이 찬 방입니다' : '참여할 수 없습니다 (' + res.error + ')'); return; }
      PV.joinerRoom = { code, deckRef: deck.key, deckCards: deck.cards.slice() };
      if (ja) ja.innerHTML = '<div style="color:#ffe9b0;margin-top:8px">✅ 입장 완료! 호스트가 전투를 시작하길 기다리는 중…</div>';
      startJoinPoll(code);
    } catch (e) { UI.toast('참여 실패: ' + e.message); }
  }
  function startJoinPoll(code) {
    stopRoomPoll();
    const ja = document.getElementById('pvp-join-area');
    PV.pollTimer = setInterval(async () => {
      try {
        const res = await Core.api('pvp/state?code=' + encodeURIComponent(code), 'GET');
        if (!res.ok) { stopRoomPoll(); if (ja) ja.innerHTML = ''; UI.toast('방이 사라졌습니다'); return; }
        const room = res.room;
        if (room.state) {
          stopRoomPoll();
          const ctxInfo = PV.joinerRoom || { code, deckRef: null, deckCards: (room.p1 && room.p1.deck) || [] };
          MD.Battle.start({
            state: room.state, myIdx: 1, mode: 'pvp', meta: { pvp: { code }, deckRef: ctxInfo.deckRef, deckCards: ctxInfo.deckCards },
            pvp: { code, version: room.version },
            onFinish: (win, s) => finishPvp(win, s, { code, deckRef: ctxInfo.deckRef, deckCards: ctxInfo.deckCards, isJoiner: true })
          });
          PV.joinerRoom = null;
        }
      } catch (e) { }
    }, 1200);
  }

  let lastPvpResult = null;
  async function finishPvp(win, s, ctx) {
    const winnerUid = s.players[s.winner].uid;
    let result = lastPvpResult; lastPvpResult = null;
    if (!result) {
      try { const res = await Core.api('pvp/result', 'POST', { code: ctx.code, winnerUid }); result = res.result; } catch (e) { }
    }
    if (result && result.ratings && result.ratings[Core.me.uid] != null) Core.me.rating = result.ratings[Core.me.uid];
    const streak = S.recordCommon(win, 'pvp', ctx, win ? 50 : 15);
    try { await Core.syncMe(); } catch (e) { }
    const delta = result ? (result.winnerUid === Core.me.uid ? '+' : '-') + result.delta : '';
    /* v9: 친구 대전(PvP) 보상 상향 + 연승 보너스 */
    const rewards = [];
    if (win) {
      Core.addGold(400); Core.addGems(15); Core.addStarlight(40);
      rewards.push({ txt: '💰 +400 G' }, { txt: '💎 +15' }, { txt: '✨ +40' }, { txt: '⭐ EXP +50' });
    } else {
      Core.addGold(100); Core.addGems(5); Core.addStarlight(15);
      rewards.push({ txt: '💰 +100 G (참여 보상)' }, { txt: '💎 +5' }, { txt: '✨ +15' }, { txt: '⭐ EXP +15' });
    }
    if (streak && streak.streak >= 2) rewards.push({ html: S.streakBadgeHTML(streak), cls: 'streak' });
    rewards.push({ txt: '🏆 레이팅 ' + fmt(Core.me.rating) });
    Packs.showResult({
      win, title: win ? 'VICTORY' : 'DEFEAT',
      sub: win ? `친구 대전 승리! 레이팅 ${delta} → ${fmt(Core.me.rating)}` : `친구 대전 패배… 레이팅 ${delta} → ${fmt(Core.me.rating)}`,
      rewards,
      buttons: [
        { label: '랭킹 보기', cls: '', onClick: () => UI.show('pvp') },
        { label: '로비', cls: 'ghost', onClick: () => UI.show('lobby') }
      ]
    });
  }

  async function loadPvpRank() {
    const box = document.getElementById('pvp-rank'); if (!box) return;
    try {
      const res = await Core.api('rank', 'GET');
      Core.me.rating = res.me.rating; Core.me.wins = res.me.wins; Core.me.losses = res.me.losses;
      box.innerHTML = `<div style="font-size:11.5px;color:var(--dim);margin-bottom:6px">내 순위 <b style="color:#ffe9b0">${res.myRank}위</b> · 참가자 ${Math.max(res.myRank, res.list.length)}명</div>` +
        res.list.map((p, i) => `<div class="rank-row ${p.uid === Core.me.uid ? 'me' : ''}"><span class="rk">${i === 0 ? '👑' : i + 1}</span><span class="rn">${UI.esc(p.name)}</span><span class="rwl">${p.wins}W ${p.losses}L</span><span class="rr">${fmt(p.rating)}</span></div>`).join('');
    } catch (e) { box.innerHTML = '<div style="color:var(--dim)">랭킹을 불러오지 못했습니다</div>'; }
  }
  async function loadPvpDecks() {
    const box = document.getElementById('pvp-decks'); if (!box) return;
    try {
      const res = await Core.api('decks', 'GET');
      if (!res.decks || !res.decks.length) { box.innerHTML = '<div style="color:var(--dim)">아직 공유된 덱이 없습니다. 내 덱을 공유해 보세요!</div>'; return; }
      box.innerHTML = res.decks.map(d => `<div class="share-deck-row"><div class="sd-info"><b>${UI.esc(d.name)}</b><span>${UI.esc(d.author)} · ${attrDots(d.cards)}</span></div><button class="btn ghost sm" data-copy-deck="${d.id}">가져오기</button><button class="btn sm" data-view-deck="${d.id}">보기</button></div>`).join('');
      box.querySelectorAll('[data-view-deck]').forEach(b => { b.onclick = () => { const d = res.decks.find(x => String(x.id) === b.dataset.viewDeck); S.viewSharedDeck(d); }; });
      box.querySelectorAll('[data-copy-deck]').forEach(b => { b.onclick = () => { const d = res.decks.find(x => String(x.id) === b.dataset.copyDeck); S.copySharedDeck(d); }; });
    } catch (e) { box.innerHTML = '<div style="color:var(--dim)">공유 덱을 불러오지 못했습니다</div>'; }
  }
  S.viewSharedDeck = function (d) {
    if (!d) return;
    UI.modal(`<h3>📤 ${UI.esc(d.name)} <span style="font-size:12px;color:var(--dim);font-family:var(--f-body)">by ${UI.esc(d.author)}</span></h3>
      <div class="deck-cards" style="flex-wrap:wrap;overflow:visible;justify-content:center">${d.cards.map(id => { const w = document.createElement('div'); w.innerHTML = UI.cardEl(id, { lv: 1, w: '82px', noText: true }).outerHTML; return w.innerHTML; }).join('')}</div>
      <div class="modal-actions"><button class="btn ghost" id="sd-close">닫기</button><button class="btn" id="sd-copy">📋 내 덱으로 가져오기</button></div>`,
      { onMount: (m) => { m.querySelector('#sd-close').onclick = () => UI.closeModal(); m.querySelector('#sd-copy').onclick = () => { UI.closeModal(); S.copySharedDeck(d); }; } });
  };
  S.copySharedDeck = function (d) {
    if (!d) return;
    UI.modal(`<h3>어느 덱 슬롯에 저장할까요?</h3><div style="display:flex;flex-direction:column;gap:6px">` +
      Core.decks.slots.map((s, i) => `<button class="btn ghost" data-slot="${i}" style="justify-content:space-between"><span>슬롯 ${i + 1} · ${UI.esc(s.name)}</span><span style="font-size:11px;color:var(--dim)">${s.cards.length}/12</span></button>`).join('') +
      `</div><div class="modal-actions"><button class="btn dark" id="cp-cancel">취소</button></div>`,
      { onMount: (m) => {
        m.querySelector('#cp-cancel').onclick = () => UI.closeModal();
        m.querySelectorAll('[data-slot]').forEach(b => { b.onclick = () => {
          const i = +b.dataset.slot; const s = Core.decks.slots[i];
          s.name = d.name.slice(0, 18); s.cards = d.cards.slice(0, 12); s.hold = []; s.stats = { w: 0, l: 0 };
          Core.saveDecks(); UI.closeModal(); UI.toast('슬롯 ' + (i + 1) + '에 「' + s.name + '」 덱을 저장했습니다'); UI.show('deck');
        } });
      } });
  };

  /* ============================================================
     덱 빌더
     ============================================================ */
  /* ---------- v9: 카드 정렬 (기본 = 등급순) ----------
     등급순: 태초 → 신화 → 전설 → 영웅급 → 희귀 → 일반, 같은 등급 내 코스트 오름차순 → 이름순
     속성순: 골드 → 마나 → 빛 → 어둠 → 자연, 그 안에서 등급순
     비용순: Lv.1 코스트 오름차순 → 등급순 */
  const RARITY_RANK = { primordial: 0, boss: 1, hero: 2, legend: 3, epic: 4, rare: 5, common: 6 };
  const RARITY_FILTER = MD.RARITY_FILTER_ORDER || ['boss', 'primordial', 'hero', 'legend', 'epic', 'rare', 'common'];
  const ATTR_RANK = { G: 0, M: 1, L: 2, D: 3, N: 4 };
  const SORT_MODES = [['rarity', '등급순'], ['attr', '속성순'], ['cost', '비용순']];
  function sortCards(list, mode) {
    const arr = list.slice();
    const cost = c => c.lv[0].cost;
    const nm = (a, b) => String(a.name).localeCompare(String(b.name), 'ko');
    if (mode === 'attr') arr.sort((a, b) => (ATTR_RANK[a.attr] - ATTR_RANK[b.attr]) || (RARITY_RANK[a.rarity] - RARITY_RANK[b.rarity]) || (cost(a) - cost(b)) || nm(a, b));
    else if (mode === 'cost') arr.sort((a, b) => (cost(a) - cost(b)) || (RARITY_RANK[a.rarity] - RARITY_RANK[b.rarity]) || nm(a, b));
    else arr.sort((a, b) => (RARITY_RANK[a.rarity] - RARITY_RANK[b.rarity]) || (cost(a) - cost(b)) || nm(a, b));
    return arr;
  }
  S.sortCards = sortCards;
  function sortChipsHTML(dataAttr, cur) {
    return `<div class="sort-row"><span class="sort-lbl">정렬</span>${SORT_MODES.map(([k, n]) => `<button class="fchip sort-chip ${cur === k ? 'active' : ''}" data-${dataAttr}="${k}">${n}</button>`).join('')}</div>`;
  }

  /* ============================================================
     🔍 v45 카드 조회 — LIKE 부분 일치 검색 (도감 · 덱 빌더)
     · 대소문자 무시 %검색어% 부분 일치 · 공백 다중 단어 AND
     · 카드명 / 효과(각 레벨 텍스트) / 키워드 / 주문 분류 / 속성 / 등급 / 타입 / 팩·시즌
     · 한국어 초성(ㄱㅂㄹ → 고블린) · 기존 속성·등급·타입 필터와 AND 결합
     ============================================================ */
  const CHOSEONG_JAMO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const CHOSEONG_FOLD = { 'ㄲ': 'ㄱ', 'ㄸ': 'ㄷ', 'ㅃ': 'ㅂ', 'ㅆ': 'ㅅ', 'ㅉ': 'ㅈ' };
  function foldChoseong(s) { let out = ''; for (const ch of String(s || '')) out += (CHOSEONG_FOLD[ch] || ch); return out; }
  function toChoseong(text) {
    let out = '';
    for (const ch of String(text || '')) {
      const code = ch.charCodeAt(0);
      if (code >= 0xAC00 && code <= 0xD7A3) out += CHOSEONG_JAMO[Math.floor((code - 0xAC00) / 588)];
      else if (/[a-zA-Z0-9]/.test(ch)) out += ch.toLowerCase();
    }
    return foldChoseong(out);
  }
  const SEARCH_INDEX_CACHE = Object.create(null);
  function cardSearchIndex(c) {
    let ix = SEARCH_INDEX_CACHE[c.id];
    if (ix) return ix;
    const kwNames = [];
    (c.lv || []).forEach(l => (l.kw || []).forEach(k => {
      const key = String(k).split(':')[0];
      kwNames.push(key);
      const info = MD.KW_INFO && MD.KW_INFO[key];
      if (info && info.name) kwNames.push(info.name);
    }));
    const attr = MD.ATTRS[c.attr] || {};
    const rar = MD.RARITY[c.rarity] || {};
    const parts = [
      c.name, c.lore || '',
      ...((c.lv || []).map(l => (l.text && l.text !== '—') ? l.text : '')),
      ...kwNames,
      c.spellCat || '', c.castMode || '', ...(c.spellCats || []),
      c.attr || '', attr.name || '',
      c.rarity || '', rar.name || '',
      c.type === 'spell' ? '주문 spell' : '크리처 creature',
      c.pack || '',
      /* v58: ⚗️ 공방 전용(forgeOnly) 카드 — '공방' / '공방 전용' 검색으로 바로 조회 */
      c.forgeOnly ? '공방 전용 공방전용 forgeOnly 공방' : '',
      /* v66: 🎄 2026 크리스마스 이벤트 한정 — '크리스마스' / '이벤트' / '성탄' 검색으로 바로 조회 (v77: 「새해의 여명」은 '신년' / '새해' / '여명'으로 조회) */
      c.eventOnly ? (c.id === 'l_newyear_dawn' ? '신년 이벤트 새해의 여명 2027 newyear eventOnly 새해 복 많이 받으세요' : '크리스마스 이벤트 eventOnly xmas 성탄 성탄의 약속') : '',
      /* v71: 🏆 아레나 주간 랭킹 한정 — '아레나' / '제왕' 검색으로 바로 조회 (v76: 「아레나 제왕」) */
      c.arenaOnly ? '아레나 한정 arena arenaOnly 주간 랭킹 아레나 제왕' : '',
      /* v93: 🏆 내 덱 도전 4종 모드 전용 — '도전' / '전용' / '엔드게임' 검색으로 조회 */
      c.endgameOnly ? '내 덱 도전 전용 endgameOnly 엔드게임 모드 전용' : ''
    ];
    ix = { text: parts.join(' \n ').toLowerCase(), nameChoseong: toChoseong(c.name) };
    SEARCH_INDEX_CACHE[c.id] = ix;
    return ix;
  }
  const CONSONANT_ONLY = /^[ㄱ-ㅎ]+$/;
  const ATTR_KEY_ONLY = { g: 1, m: 1, l: 1, d: 1, n: 1 };
  /* 다중 단어 AND — 각 단어가 검색 대상 필드 어딘가에 부분 일치(LIKE %단어%)해야 한다.
     일반 텍스트 일치를 먼저 보고, 단어가 자음(초성)뿐일 때만 카드명 초성과 비교한다.
     한 글자 영문 속성키(G/M/L/D/N)는 다른 글자(팩 코드 G1~G4 등)에 묻히지 않게 속성과 정확히 비교한다. */
  function cardMatchesQuery(c, query) {
    const terms = String(query == null ? '' : query).trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return true;
    const ix = cardSearchIndex(c);
    for (const term of terms) {
      if (term.length === 1 && ATTR_KEY_ONLY[term]) { if (String(c.attr || '').toLowerCase() === term) continue; return false; }
      if (ix.text.indexOf(term) >= 0) continue;
      if (CONSONANT_ONLY.test(term) && ix.nameChoseong.indexOf(foldChoseong(term)) >= 0) continue;
      return false;
    }
    return true;
  }
  S.cardMatchesQuery = cardMatchesQuery;

  function searchBarHTML(kind, q, count) {
    const has = !!(q && String(q).trim());
    return `<div class="md-search-row">
        <div class="md-search-box">
          <span class="md-search-ico" aria-hidden="true">🔍</span>
          <input class="input-dark md-search-input" id="${kind}-search" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="카드 검색 — 이름·효과·속성·등급·팩 · 초성 ㄱㅂㄹ" aria-label="카드 검색" value="${UI.esc(q || '')}">
          <button type="button" class="md-search-clear" id="${kind}-search-clear" aria-label="검색어 초기화" title="검색어 초기화"${has ? '' : ' hidden'}>✕</button>
        </div>
        <span class="md-search-count${has ? ' on' : ''}" id="${kind}-search-count" aria-live="polite">${count}장</span>
      </div>`;
  }

  /* 입력 중에는 화면 전체를 다시 그리지 않고 결과 그리드·건수만 갱신한다.
     (한글 IME 조합 · 포커스 · 커서 · 모바일 키보드 유지) */
  function bindSearchInput(el, kind, state, apply) {
    const inp = el.querySelector('#' + kind + '-search');
    if (!inp) return;
    const clr = el.querySelector('#' + kind + '-search-clear');
    let composing = false, timer = null;
    const syncClear = () => { if (clr) clr.hidden = !inp.value; };
    const commit = () => { state.q = inp.value; syncClear(); apply(); };
    const schedule = (ms) => { if (timer) clearTimeout(timer); timer = setTimeout(() => { timer = null; commit(); }, ms); };
    inp.addEventListener('compositionstart', () => { composing = true; });
    inp.addEventListener('compositionend', () => { composing = false; state.q = inp.value; schedule(0); });
    inp.addEventListener('input', () => { syncClear(); if (composing) return; state.q = inp.value; schedule(120); });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); if (timer) { clearTimeout(timer); timer = null; } commit(); }
      else if (e.key === 'Escape') { inp.value = ''; syncClear(); if (timer) { clearTimeout(timer); timer = null; } commit(); }
    });
    if (clr) {
      clr.addEventListener('mousedown', (e) => { e.preventDefault(); });
      clr.addEventListener('click', (e) => { e.preventDefault(); inp.value = ''; syncClear(); if (timer) { clearTimeout(timer); timer = null; } commit(); try { inp.focus(); } catch (err) { } });
    }
  }

  function deckGridHTML(gridCards, deckCards) {
    if (!gridCards.length) return `<div class="search-empty" id="search-empty">🔍 검색 결과가 없습니다<br><span>다른 검색어로 찾거나 ✕ 를 눌러 초기화하세요</span></div>`;
    return gridCards.map(c => `<div class="grid-cell" data-add="${c.id}" style="position:relative">${UI.cardEl(c.id, { lv: 1, noText: true, cls: (Core.hasCard(c.id) ? '' : 'locked') + (deckCards.includes(c.id) ? ' in-deck' : '') }).outerHTML}${Core.ownCount(c.id) > 1 ? `<span class="own-cnt">×${Core.ownCount(c.id)}</span>` : ''}${forgeMiniBadge(c.id)}</div>`).join('');
  }
  function collectionGridHTML(list) {
    if (!list.length) return `<div class="search-empty" id="search-empty">🔍 검색 결과가 없습니다<br><span>다른 검색어로 찾거나 ✕ 를 눌러 초기화하세요</span></div>`;
    const durTool = (MD.Orig && MD.Orig.Durability) ? MD.Orig.Durability : null;
    return list.map(c => {
      const masked = Core.isCardMasked(c.id);
      const own = Core.hasCard(c.id);
      /* v50: 내구도 4/4 배지 (md_orig_dur · 0/4 = 낡음 거래 잠금) */
      const dur = durTool ? durTool.get(c.id) : 4;
      const worn = own && dur <= 0;
      const durBadge = own ? `<span class="orig-dur-badge${worn ? ' worn' : ''}" data-dur="${dur}" title="내구도 ${worn ? '낡음 0/4 — 거래 잠금' : dur + '/4'}">${worn ? '낡음 0/4' : dur + '/4'}</span>` : '';
      /* v63: 🧬 보유 변종 칩 (이 카드의 변종을 보유 중이면 셀 아래에 +1 / −1 / 속성 배지) */
      const varIds = (Core.ownedVariantsOf ? Core.ownedVariantsOf(c.id) : []);
      const varChips = varIds.length ? `<span class="own-variant-chips">${varIds.map(vid => {
        const tg = MD.splitVariantId(vid).tag; const kd = MD.variantKind(tg);
        return `<span class="${kd}" title="${UI.esc(MD.variantTagTitle(tg))}">${kd === 'attr' ? UI.esc(MD.variantTagText(tg)) : UI.esc(tg === '+1' ? '+1' : '−1')}</span>`;
      }).join('')}</span>` : '';
      return `<div class="grid-cell${masked ? ' hidden-mask-cell' : ''}${worn ? ' orig-worn' : ''}" data-codex="${c.id}"${masked ? ' data-hidden-mask="1"' : ''} data-dur="${own ? dur : ''}" data-variants="${varIds.length}" style="position:relative">${UI.cardEl(c.id, { lv: 1, noText: true, cls: (own ? '' : 'locked') + (masked ? ' card-hidden-mask' : '') }).outerHTML}${masked ? '<span class="hidden-mask-lbl">???</span>' : ''}${Core.ownCount(c.id) > 1 ? `<span class="own-cnt">×${Core.ownCount(c.id)}</span>` : ''}${durBadge}${masked ? '' : forgeMiniBadge(c.id)}${masked ? '' : varChips}</div>`;
    }).join('');
  }

  function deckFilteredCards() {
    /* v63: 덱 빌더 카드 목록에는 기본 카드 452장 + 보유 중인 변종 카드(md_variants)를 같이 보여 준다 */
    const pool = MD.CARDS.slice();
    (Core.variantOwnedIds ? Core.variantOwnedIds() : []).forEach(vid => { const vd = MD.CARD[vid]; if (vd) pool.push(vd); });
    return sortCards(pool.filter(c => {
      if (DK.fAttr !== 'ALL' && c.attr !== DK.fAttr) return false;
      if (DK.fType !== 'ALL' && c.type !== DK.fType) return false;
      if (DK.fCat !== 'ALL' && !(c.spellCats || []).includes(DK.fCat)) return false;
      if (DK.fRarity && DK.fRarity !== 'ALL' && c.rarity !== DK.fRarity) return false;
      if (DK.fBoss && !c.storyOnly) return false;
      if (DK.ownedOnly && !Core.hasCard(c.id)) return false;
      if (c.isVariant) return cardMatchesQuery(c, DK.q) || variantTagMatchesQuery(c, DK.q);
      if (!cardMatchesQuery(c, DK.q)) return false;
      return true;
    }), DK.sort);
  }
  /* 변종 검색어: '변종' · '+1' · '-1' · '빛 변종' 등 */
  function variantTagMatchesQuery(c, query) {
    const q = String(query == null ? '' : query).trim().toLowerCase();
    if (!q) return true;
    const terms = q.split(/\s+/).filter(Boolean);
    const tag = c.variant || '';
    return terms.every(t => t === '변종' || t === 'variant' || t === tag.toLowerCase() || (MD.ATTRS[tag] && MD.ATTRS[tag].name.toLowerCase() === t) || t === (tag === '+1' ? '+1' : '−1'));
  }
  function updateDeckGrid() {
    const el = document.getElementById('screen-deck'); if (!el) return;
    const grid = el.querySelector('#deck-grid'); if (!grid) return;
    const slot = Core.decks.slots[DK.editing] || { cards: [] };
    const gridCards = deckFilteredCards();
    grid.innerHTML = deckGridHTML(gridCards, slot.cards || []);
    const has = !!(DK.q && DK.q.trim());
    const cnt = el.querySelector('#deck-search-count');
    if (cnt) { cnt.textContent = gridCards.length + '장'; cnt.classList.toggle('on', has); }
    const meta = el.querySelector('#deck-list-meta');
    if (meta) meta.textContent = '보유 ' + Core.collectionCount() + '/' + MD.CARDS.length + ' · ' + gridCards.length + '장 표시';
    UI.bindTilt(grid);
  }

  function collectionFilteredCards() {
    return sortCards(MD.CARDS.filter(c => {
      if (CD.fAttr !== 'ALL' && c.attr !== CD.fAttr) return false;
      if (CD.fRarity !== 'ALL' && c.rarity !== CD.fRarity) return false;
      if (CD.fType !== 'ALL' && c.type !== CD.fType) return false;
      if (CD.fCat !== 'ALL' && !(c.spellCats || []).includes(CD.fCat)) return false;
      if (CD.fBoss && !c.storyOnly) return false;
      if (CD.fOwn === 'owned' && !Core.hasCard(c.id)) return false;
      if (CD.fOwn === 'locked' && Core.hasCard(c.id)) return false;
      if (!cardMatchesQuery(c, CD.q)) return false;
      return true;
    }), CD.sort);   // v9: 기본 등급순 정렬 (v13: 태초 → 👑 보스 → 신화 → 전설 → 영웅급 → 희귀 → 일반)
  }
  function updateCollectionGrid() {
    const el = document.getElementById('screen-collection'); if (!el) return;
    const grid = el.querySelector('#collection-grid'); if (!grid) return;
    const list = collectionFilteredCards();
    grid.innerHTML = collectionGridHTML(list);
    const cnt = el.querySelector('#collection-search-count');
    if (cnt) { cnt.textContent = list.length + '장'; cnt.classList.toggle('on', !!(CD.q && CD.q.trim())); }
    UI.bindTilt(grid);
  }

  const DK = S.deckState = { slot: 0, viewingPreset: null, fAttr: 'ALL', fType: 'ALL', fCat: 'ALL', fRarity: 'ALL', fBoss: false, ownedOnly: false, editing: 0, q: '', sort: 'rarity' };

  S.renderDeck = function () {
    const el = document.getElementById('screen-deck');
    if (DK.viewingPreset) renderPresetView(el);
    else renderSlotView(el);
  };

  function deckCardCounts(cards) { const m = {}; cards.forEach(id => { m[id] = (m[id] || 0) + 1; }); return m; }

  function renderPresetView(el) {
    const p = MD.PRESETS.find(x => x.id === DK.viewingPreset) || MD.PRESETS[0];
    const st = Core.getPresetStats(p.id);
    el.innerHTML = subHead('🃏 추천 덱 미리보기', p.name + ' · ' + p.desc, subHeadChips()) + `<div class="sub-body">
      <div class="glass deck-panel">
        <div class="deck-head"><div style="font-family:var(--f-serif);font-weight:800;font-size:18px;color:#ffe9b0">${UI.esc(p.name)} ${attrDots(p.cards)}</div>
        <div class="deck-status">${st.w + st.l ? `<span class="chip">전적 ${st.w}승 ${st.l}패 · 승률 ${Math.round(st.w / (st.w + st.l) * 100)}%</span>` : '<span class="chip">아직 전적 없음</span>'}</div></div>
        <div style="font-size:12px;color:var(--dim)">${UI.esc(p.desc)}</div>
        <div class="deck-cards" style="flex-wrap:wrap;overflow:visible;justify-content:center">${p.cards.map(id => { const w = document.createElement('div'); w.innerHTML = UI.cardEl(id, { lv: 1, w: '86px', noText: true }).outerHTML; return w.innerHTML; }).join('')}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn lg" id="pre-use">✔ 이 덱으로 활성화</button><button class="btn" id="pre-smart">⭐ 내 보유 최강 덱으로 편성</button><button class="btn ghost" id="pre-copy">📋 내 슬롯에 복사</button><button class="btn dark" id="pre-back">추천 덱 목록</button></div>
      </div></div>`;
    bindBack(el);
    el.querySelector('#pre-use').onclick = () => { Core.decks.activeKey = 'preset:' + p.id; Core.saveDecks(); UI.toast('활성 덱: ' + p.name); UI.show('lobby'); };
    el.querySelector('#pre-smart').onclick = () => {
      const cnt = {};
      p.cards.forEach(id => { const c = MD.CARD[id]; if (c) cnt[c.attr] = (cnt[c.attr] || 0) + 1; });
      const pref = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 2);
      const res = Core.buildRecommendedDeck({ preferAttrs: pref, count: 12 });
      if (!res || !res.cards.length) { UI.toast('편성할 수 있는 보유 카드가 없습니다'); return; }
      const slot = Core.decks.slots[DK.editing] || Core.decks.slots[0];
      slot.cards = res.cards.slice(); slot.hold = []; slot.name = ('추천 · ' + p.name).slice(0, 18);
      slot.stats = slot.stats || { w: 0, l: 0 };
      Core.decks.active = DK.editing; Core.decks.activeKey = 'slot:' + slot.id; Core.saveDecks();
      const summary = Core.raritySummary(res.counts);
      UI.toast('⭐ 보유 최강 덱으로 편성!' + (summary ? ' (' + summary + ')' : ''), 3200);
      DK.viewingPreset = null; S.renderDeck();
    };
    el.querySelector('#pre-copy').onclick = () => { S.copyPresetToSlot(p); };
    el.querySelector('#pre-back').onclick = () => { DK.viewingPreset = null; S.renderDeck(); };
  }

  S.copyPresetToSlot = function (p) {
    UI.modal(`<h3>어느 슬롯에 「${UI.esc(p.name)}」을 복사할까요?</h3><div style="display:flex;flex-direction:column;gap:6px">` +
      Core.decks.slots.map((s, i) => `<button class="btn ghost" data-slot="${i}" style="justify-content:space-between"><span>슬롯 ${i + 1} · ${UI.esc(s.name)}</span><span style="font-size:11px;color:var(--dim)">${s.cards.length}/12</span></button>`).join('') +
      `</div><div class="modal-actions"><button class="btn dark" id="cp2-cancel">취소</button></div>`,
      { onMount: (m) => {
        m.querySelector('#cp2-cancel').onclick = () => UI.closeModal();
        m.querySelectorAll('[data-slot]').forEach(b => { b.onclick = () => {
          const i = +b.dataset.slot; const s = Core.decks.slots[i];
          s.name = p.name; s.cards = p.cards.slice(); s.hold = []; s.stats = { w: 0, l: 0 };
          Core.saveDecks(); DK.viewingPreset = null; DK.slot = i; DK.editing = i; Core.decks.active = i; Core.decks.activeKey = 'slot:' + s.id; Core.saveDecks();
          UI.closeModal(); UI.toast('슬롯 ' + (i + 1) + '에 복사하고 활성 덱으로 지정했습니다'); UI.show('deck');
        } });
      } });
  };

  function renderSlotView(el) {
    const slots = Core.decks.slots;
    if (DK.editing == null || DK.editing < 0 || DK.editing >= slots.length) DK.editing = 0;
    const slot = slots[DK.editing];
    const cards = slot.cards, hold = slot.hold || [];
    const errs = Core.validateDeck(cards);
    const st = slot.stats || { w: 0, l: 0 };
    const attrCount = Core.deckAttrSet(cards).size;
    const isActive = Core.decks.activeKey === 'slot:' + slot.id;
    const activeTab = DK.editing;
    /* v24: 🎭 영웅 특성 칩 (원소의 수호자는 이 슬롯이 단일 속성일 때만 발동) */
    const heroInfo = Core.heroClassInfo();
    const heroActive = Core.heroClassActive(heroInfo.id, cards);
    /* v63: 🧬 덱 변종 페널티 — 변종 1장당 시작 HP -1 · 레벨업 HP 회복률 -2%p (하한 +10%) */
    const vp = Core.variantDeckPenalty ? Core.variantDeckPenalty(cards) : { count: 0, startHp: 25, startHpPenalty: 0, levelupPct: 0.25, levelupPctPenalty: 0 };
    const vpPct = Math.round(vp.levelupPct * 100);
    const vpPenPct = Math.round(vp.levelupPctPenalty * 100);
    const variantPenaltyHTML = `<div class="variant-penalty-box${vp.count ? ' active' : ''}" id="deck-variant-penalty" data-variant-count="${vp.count}" data-start-hp="${vp.startHp}" data-levelup-pct="${vp.levelupPct}">` +
      `🧬 <b>변종 페널티${vp.count ? ' ' + vp.count + '장' : ''}</b>` +
      ` <span>시작 HP <span class="vp-n">25</span>${vp.count ? `<span class="vp-arrow"> → </span><span class="vp-n">${vp.startHp}</span> <span class="vp-warn">(-${vp.startHpPenalty})</span>` : ''}</span>` +
      ` · <span>레벨업 회복 <span class="vp-n">+25%</span>${vp.count ? `<span class="vp-arrow"> → </span><span class="vp-n">+${vpPct}%</span> <span class="vp-warn">(-${vpPenPct}%p)</span>` : ''}</span>` +
      `</div>`;
    /* v94: 🧬 종족·속성 이중 시너지 실시간 칩 — 현재 덱의 종족 구성(고블린 9/12 · 3장 더 넣으면 패시브 발동!)과 복합 시너지 조건 충족 여부 */
    const syn = (MD.deckSynergy ? MD.deckSynergy(cards) : null);
    let synergyDeckHTML = '';
    if (syn) {
      if (syn.active) {
        const compTxt = syn.combo
          ? (' · ' + syn.comboIcon + ' ' + UI.esc(syn.comboName) + ' 복합 패시브 발동!')
          : ' · 기본 종족 패시브 발동!';
        synergyDeckHTML = `<div class="variant-penalty-box deck-synergy-box active${syn.combo ? ' combo' : ''}" id="deck-synergy" data-tribe="${UI.esc(syn.tribe || '')}" data-count="${syn.topCount}" data-full="1" data-active="1" data-combo="${UI.esc(syn.comboId || '')}">` +
          `🧬 <b>${syn.tribeIcon} ${UI.esc(syn.tribeName)} 12/12${compTxt}</b>` +
          (syn.combo ? `<span> ${UI.esc(syn.comboDesc)}</span>` : `<span> ${UI.esc(syn.passiveName)} — ${UI.esc(syn.passiveText)}</span>`) +
          `</div>`;
      } else if (syn.topTribe) {
        const attrInfo = (syn.candidateCombos || []).length
          ? (' · 복합 조건: ' + syn.candidateCombos.map(function (cb) { return cb.icon + ' ' + MD.comboAttrText(cb.attrs) + ' × ' + syn.topTribeName; }).join(' / '))
          : '';
        const needTxt = syn.need > 0 ? (syn.full ? (syn.need + '장만 교체하면 패시브 발동!') : (syn.need + '장 더 넣으면 패시브 발동!')) : '속성 1가지만 남기면 발동!';
        /* v95: 12/12 인데 발동하지 않을 때 — 최다 종족이 아닌 카드가 무엇인지 바로 보여 준다 (예: 🩸 뱀파이어로 분류된 카드) */
        const outAll = syn.outliers || [];
        const outShow = outAll.slice(0, 3);
        const outInfo = outAll.length
          ? `<span class="ds-outliers" id="deck-synergy-outliers" data-outliers="${outAll.length}">🔍 ${UI.esc(syn.topTribeName)}이 아닌 카드 ${outAll.length}장: ` +
            outShow.map(function (o) { return UI.esc(o.name) + ' (' + o.tribeIcon + ' ' + UI.esc(o.tribeName) + ')'; }).join(', ') +
            (outAll.length > outShow.length ? ' 외 ' + (outAll.length - outShow.length) + '장' : '') + `</span>`
          : '';
        synergyDeckHTML = `<div class="variant-penalty-box deck-synergy-box${syn.full ? ' partial' : ''}" id="deck-synergy" data-tribe="${UI.esc(syn.topTribe)}" data-count="${syn.topCount}" data-full="${syn.full ? '1' : '0'}" data-active="0" data-combo="" data-outliers="${outAll.length}">` +
          `🧬 <b>종족 시너지</b> ${syn.topTribeIcon} ${UI.esc(syn.topTribeName)} ${syn.topCount}/12 · <span class="ds-need">${UI.esc(needTxt)}</span>` +
          (attrInfo ? `<span class="ds-combos">${UI.esc(attrInfo)}</span>` : '') +
          outInfo +
          `</div>`;
      } else {
        synergyDeckHTML = `<div class="variant-penalty-box deck-synergy-box" id="deck-synergy" data-tribe="" data-count="0" data-full="0" data-active="0" data-combo="">🧬 <b>종족 시너지</b> 12장 전원 같은 종족이면 종족 패시브 발동 · 속성까지 맞추면 복합 패시브 중첩!</div>`;
      }
    }

    // filters & grid (v9: 기본 등급순 정렬 · v45: LIKE 부분 일치 검색 AND 결합)
    const gridCards = deckFilteredCards();

    el.innerHTML = subHead('🃏 덱 빌더', `5슬롯 저장 · 12장 · 최대 3속성 · 카드 보호(HOLD)`, subHeadChips()) +
      `<div class="sub-body">
        <div class="deck-tabs">${slots.map((s, i) => `<button class="deck-tab ${i === DK.editing ? 'active' : ''}" data-tab="${i}">슬롯 ${i + 1} · ${UI.esc(s.name)}${Core.decks.activeKey === 'slot:' + s.id ? ' ⭐' : ''}</button>`).join('')}</div>
        <div class="glass deck-panel">
          <div class="deck-head">
            <input class="deck-name-input" id="deck-name" value="${UI.esc(slot.name)}" maxlength="18" placeholder="덱 이름">
            <button class="btn sm ${isActive ? 'ghost' : ''}" id="deck-activate">${isActive ? '✔ 활성 덱' : '이 덱 사용'}</button>
          </div>
          <div class="deck-status">
            <span class="chip ${cards.length === 12 ? 'gold' : ''}"><span class="count">${cards.length}</span>/12장</span>
            <span class="chip">속성 ${attrCount}/3 ${attrDots(cards)}</span>
            <span class="chip ${heroActive ? '' : 'bad'}" id="deck-hero-chip" title="${UI.esc(heroInfo.effect)}" style="${heroActive ? 'border-color:rgba(170,150,255,.6);color:#e6dcff' : 'border-color:#ff8a95'}">🎭 ${heroInfo.icon} ${UI.esc(heroInfo.name)}${heroInfo.id === 'guardian' ? (heroActive ? ' · 발동' : ' · 다속성 비활성') : ''}${heroInfo.id === 'sage' ? ' · 스펠 -1' : ''}</span>
            <span class="chip">전적 ${st.w}승 ${st.l}패${st.w + st.l ? ' · 승률 ' + Math.round(st.w / (st.w + st.l) * 100) + '%' : ''}</span>
            ${errs.length ? `<span class="chip bad" style="border-color:#ff8a95">⚠ ${UI.esc(errs[0])}</span>` : '<span class="chip ok">✔ 덱 완성!</span>'}
            <span class="chip variant-chip-mini" id="deck-variant-chip" title="덱에 넣은 변종 카드 수 — 1장당 시작 HP -1 · 레벨업 회복 -2%p">🧬 변종 ${vp.count}장</span>
          </div>
          <div class="deck-cards" id="deck-cards">${cards.map(id => {
            const isHold = hold.includes(id);
            return `<div class="dslot" data-id="${id}" style="position:relative;flex:0 0 auto">
              ${UI.cardEl(id, { lv: 1, w: '84px', noText: true, cls: isHold ? 'held' : '' }).outerHTML}
              <button class="hold-btn" data-hold="${id}" title="${isHold ? 'HOLD 해제' : 'HOLD — 프리셋 불러오기·비우기에도 보호'}" style="position:absolute;left:2px;top:2px;z-index:30;width:24px;height:24px;border-radius:50%;font-size:11px;display:grid;place-items:center;background:${isHold ? 'linear-gradient(180deg,#ffe7a0,#d9a538)' : 'rgba(8,10,20,.85)'};border:1px solid ${isHold ? '#fff2c2' : 'rgba(255,255,255,.35)'};box-shadow:0 2px 4px rgba(0,0,0,.6)">${isHold ? '📌' : '📍'}</button>
              <button class="rm-btn" data-rm="${id}" style="position:absolute;right:2px;top:2px;z-index:30;width:24px;height:24px;border-radius:50%;font-size:11px;display:grid;place-items:center;background:rgba(120,20,30,.9);border:1px solid #ff8a95;color:#fff;box-shadow:0 2px 4px rgba(0,0,0,.6)">✕</button>
              ${isHold ? '<div style="position:absolute;left:50%;bottom:-2px;transform:translateX(-50%);font-size:9px;font-weight:800;padding:1px 6px;border-radius:99px;background:linear-gradient(180deg,#ffe7a0,#d9a538);color:#221605;z-index:30">HOLD</div>' : ''}
            </div>`;
          }).join('')}${cards.length < 12 ? Array.from({ length: 12 - cards.length }).map(() => '<div class="empty-slot">＋</div>').join('') : ''}</div>
          ${variantPenaltyHTML}
          ${synergyDeckHTML}
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn ${cards.length < 12 ? '' : 'ghost'} sm" id="deck-smart">🧠 스마트 채우기</button>
            <button class="btn ghost sm" id="deck-copy">📋 덱 복사</button>
            <button class="btn ghost sm" id="deck-clear">🧹 전체 비우기</button>
            <button class="btn ghost sm" id="deck-share">📤 공유하기</button>
            <button class="btn ghost sm" id="deck-presets">✨ 추천 덱 보기</button>
            <button class="btn ghost sm" id="deck-hero">🎭 영웅 선택</button>
            <button class="btn ghost sm" id="deck-variant-shop">🧬 변종 상점</button>
          </div>
          <div style="font-size:11px;color:var(--dim);line-height:1.5">📌 <b>HOLD</b>한 카드는 추천 덱 불러오기·전체 비우기에서도 보호됩니다. 같은 카드는 덱에 1장만 넣을 수 있고, 보유한 카드만 사용할 수 있습니다. 🧠 <b>스마트 채우기</b>는 지금 덱에서 부족한 부분(저/중/고코스트 · 수호 · 회복 · 주문 · 고등급)을 분석해 <b>보유한 가장 강한 카드</b>로 빈칸을 보완합니다. 🧬 <b>변종 카드</b>(+1 / -1 / 속성)는 카드 목록에서 바로 덱에 넣을 수 있으며, 덱에 넣은 변종 1장당 시작 HP -1 · 레벨업 회복 -2%p 페널티가 적용됩니다.</div>
        </div>
        <div class="preset-row">${MD.PRESETS.map(p => `<button class="preset-chip" data-preset="${p.id}"><b>${UI.esc(p.name)}</b><span>${attrDots(p.cards)} ${p.cards.length}장 · 추천</span></button>`).join('')}</div>
        <div class="glass" style="padding:10px 12px;display:flex;flex-direction:column;gap:8px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
            <b style="font-family:var(--f-head);font-size:17px;color:#ffe9b0">카드 목록 <span style="font-family:var(--f-body);font-weight:600;font-size:11px;color:var(--dim)" id="deck-list-meta">보유 ${Core.collectionCount()}/${MD.CARDS.length} · ${gridCards.length}장 표시</span></b>
            <label style="font-size:12px;display:flex;align-items:center;gap:4px"><input type="checkbox" id="f-owned" ${DK.ownedOnly ? 'checked' : ''}> 보유 카드만</label>
          </div>
          ${searchBarHTML('deck', DK.q, gridCards.length)}
          ${sortChipsHTML('dksort', DK.sort)}
          <div class="filter-row">${[['ALL', '전체 속성']].concat(MD.ATTR_ORDER.map(a => [a, MD.ATTRS[a].name + ' ' + a])).map(([k, n]) => `<button class="fchip ${DK.fAttr === k ? 'active' : ''}" data-fattr="${k}">${n}</button>`).join('')}</div>
          <div class="filter-row">${[['ALL', '전체 등급']].concat(RARITY_FILTER.map(r => [r, (r === 'boss' ? '👑 ' : '') + MD.RARITY[r].name])).map(([k, n]) => `<button class="fchip ${DK.fRarity === k ? 'active' : ''} ${k === 'boss' ? 'boss-chip' : ''}" data-dkrar="${k}">${n}</button>`).join('')}
            <button class="fchip boss-chip ${DK.fBoss ? 'active' : ''}" data-dkboss>👑 보스 한정</button></div>
          <div class="filter-row">${[['ALL', '전체'], ['creature', '크리처'], ['spell', '주문']].map(([k, n]) => `<button class="fchip ${DK.fType === k ? 'active' : ''}" data-ftype="${k}">${n}</button>`).join('')}
            ${DK.fType === 'spell' ? MD.SPELL_CATS.map(c => `<button class="fchip ${DK.fCat === c ? 'active' : ''}" data-fcat="${c}">${c} 주문</button>`).join('') : ''}</div>
          <div class="collection-grid" id="deck-grid">${deckGridHTML(gridCards, cards)}</div>
        </div>
      </div>`;
    bindBack(el);
    UI.bindTilt(el);

    el.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { DK.editing = +b.dataset.tab; DK.slot = DK.editing; S.renderDeck(); }; });
    /* 5슬롯 탭이 390px 폭을 넘으면 활성 탭이 보이도록 가로 스크롤을 맞춰 준다 */
    const tabsEl = el.querySelector('.deck-tabs');
    const actTab = tabsEl && tabsEl.querySelector('.deck-tab.active');
    if (tabsEl && actTab && tabsEl.scrollWidth > tabsEl.clientWidth) {
      const tr = tabsEl.getBoundingClientRect(), ar = actTab.getBoundingClientRect();
      if (ar.left < tr.left || ar.right > tr.right) tabsEl.scrollLeft += (ar.left - tr.left) - Math.floor((tabsEl.clientWidth - ar.width) / 2);
    }
    const nameInp = el.querySelector('#deck-name');
    nameInp.onchange = () => { slot.name = nameInp.value.trim().slice(0, 18) || '내 덱'; Core.saveDecks(); S.renderDeck(); };
    el.querySelector('#deck-activate').onclick = () => {
      if (errs.length) { UI.toast('덱을 완성해야 사용할 수 있습니다: ' + errs[0]); return; }
      Core.decks.active = DK.editing; Core.decks.activeKey = 'slot:' + slot.id; Core.saveDecks(); UI.toast('활성 덱: ' + slot.name); S.renderDeck();
    };
    el.querySelector('#deck-smart').onclick = () => S.deckSmartFill();
    el.querySelector('#deck-copy').onclick = () => S.copyDeckToSlot(DK.editing);
    el.querySelector('#deck-clear').onclick = async () => {
      const held = cards.filter(id => hold.includes(id));
      if (!cards.length) return;
      const ok = await UI.confirm('전체 비우기', held.length ? `HOLD한 ${held.length}장은 남기고 나머지를 제거합니다.` : '덱의 모든 카드를 제거할까요?', '비우기');
      if (!ok) return;
      slot.cards = held; slots[DK.editing].cards = held; Core.saveDecks(); S.renderDeck();
    };
    el.querySelector('#deck-share').onclick = async () => {
      if (errs.length) { UI.toast('완성된 덱만 공유할 수 있습니다'); return; }
      try { await Core.api('decks/share', 'POST', { name: slot.name, cards }); UI.toast('📤 공유 덱에 등록했습니다!'); }
      catch (e) { UI.toast('공유 실패: ' + e.message); }
    };
    el.querySelector('#deck-presets').onclick = () => { DK.viewingPreset = MD.PRESETS[0].id; S.renderDeck(); };
    const deckHeroBtn = el.querySelector('#deck-hero'); if (deckHeroBtn) deckHeroBtn.onclick = () => S.openHeroSelect({ cards: cards, onPick: () => S.renderDeck() });
    const deckVarBtn = el.querySelector('#deck-variant-shop'); if (deckVarBtn) deckVarBtn.onclick = () => { try { AU.click(); } catch (e) { } UI.show('shop'); S.setShopTab('items'); try { const sb = document.getElementById('variant-shop-section'); if (sb && sb.scrollIntoView) sb.scrollIntoView({ block: 'start' }); } catch (e) { } };
    el.querySelectorAll('[data-preset]').forEach(b => { b.onclick = () => S.loadPresetIntoSlot(b.dataset.preset); });
    el.querySelectorAll('[data-hold]').forEach(b => { b.onclick = (e) => { e.stopPropagation(); const id = b.dataset.hold; slot.hold = hold.includes(id) ? hold.filter(x => x !== id) : hold.concat([id]); Core.saveDecks(); S.renderDeck(); UI.toast(slot.hold.includes(id) ? '📌 ' + MD.CARD[id].name + ' HOLD (보호)' : 'HOLD 해제'); }; });
    el.querySelectorAll('[data-rm]').forEach(b => { b.onclick = (e) => { e.stopPropagation(); S.deckRemove(b.dataset.rm); }; });
    el.querySelectorAll('[data-dksort]').forEach(b => { b.onclick = () => { DK.sort = b.dataset.dksort; S.renderDeck(); }; });
    el.querySelectorAll('[data-fattr]').forEach(b => { b.onclick = () => { DK.fAttr = b.dataset.fattr; DK.fCat = 'ALL'; S.renderDeck(); }; });
    el.querySelectorAll('[data-dkrar]').forEach(b => { b.onclick = () => { DK.fRarity = b.dataset.dkrar; S.renderDeck(); }; });
    el.querySelectorAll('[data-dkboss]').forEach(b => { b.onclick = () => { DK.fBoss = !DK.fBoss; S.renderDeck(); }; });
    el.querySelectorAll('[data-ftype]').forEach(b => { b.onclick = () => { DK.fType = b.dataset.ftype; DK.fCat = 'ALL'; S.renderDeck(); }; });
    el.querySelectorAll('[data-fcat]').forEach(b => { b.onclick = () => { DK.fCat = DK.fCat === b.dataset.fcat ? 'ALL' : b.dataset.fcat; S.renderDeck(); }; });
    el.querySelector('#f-owned').onchange = (e) => { DK.ownedOnly = e.target.checked; S.renderDeck(); };
    bindSearchInput(el, 'deck', DK, updateDeckGrid);
    /* v45: 검색으로 그리드만 부분 갱신되므로 카드 클릭은 그리드에 위임한다 */
    const deckGrid = el.querySelector('#deck-grid');
    if (deckGrid) deckGrid.onclick = (e) => {
      const cell = e.target.closest('[data-add]'); if (!cell) return;
      const id = cell.dataset.add; const def = MD.CARD[id];
      UI.showCardDetail(id, { curLv: 1, actions: Core.hasCard(id) ? [{ label: cards.includes(id) ? '덱에서 제거' : '➕ 덱에 추가', cls: cards.includes(id) ? 'red' : '', onClick: () => { UI.closeModal(); cards.includes(id) ? S.deckRemove(id) : S.deckAdd(id); } }] : [] });
    };
  }

  /* ================= 🎭 v24 영웅 선택 시스템 ================= */
  /* 프로필·덱 빌더에서 여는 영웅 선택 모달. 저장 키: localStorage['md_hero_class'] */
  S.openHeroSelect = function (opts) {
    opts = opts || {};
    const cards = (opts.cards || Core.activeDeck().cards || []);
    const attrCount = Core.deckAttrSet(cards).size;
    const cur = Core.heroClassId();
    const html = `<h3>🎭 영웅 선택 <span style="font-family:var(--f-body);font-size:11px;color:var(--dim);font-weight:600">전투 영웅 특성 · 이 기기에 저장</span></h3>` +
      `<div class="chain-mode-list hero-pick-list">` + MD.HERO_CLASSES.map(h => {
        const on = cur === h.id;
        const gActive = Core.heroClassActive(h.id, cards);
        let note = '';
        if (h.id === 'guardian') note = gActive
          ? `<small><span class="ok" style="color:#9dffc4">✔ 현재 덱(단일 속성)에서 발동 중 — 매 턴 시작 해당 속성 자원 +1</span></small>`
          : `<small><span class="inactive" style="color:#ffb0b8">⚠ 현재 덱은 ${attrCount}속성 — 발동하지 않음 (단일 속성 12장 덱 필요)</span></small>`;
        return `<button type="button" class="chain-mode hero-pick ${on ? 'active' : ''}" data-hero-pick="${h.id}" style="${on ? 'border-color:#ffcf6a;box-shadow:0 0 14px rgba(255,200,90,.3)' : ''}">` +
          `<b>${h.icon} ${UI.esc(h.name)} <span class="chip ${h.id === 'sage' ? 'cast-cat-chip' : h.id === 'guardian' ? 'attr-N' : ''}" style="font-size:10px;vertical-align:middle">${UI.esc(h.tag)}</span>${on ? ' <span class="chip gold" style="font-size:10px;vertical-align:middle">✔ 사용 중</span>' : ''}</b>` +
          `<small><b>${UI.esc(h.desc)}</b><br>${UI.esc(h.effect)}</small>${note}</button>`;
      }).join('') + `</div>` +
      `<div class="modal-actions"><button class="btn ghost" id="hero-pick-cancel">닫기</button></div>`;
    UI.modal(html, { cls: 'hero-select-modal', onMount: (m) => {
      m.querySelectorAll('[data-hero-pick]').forEach(b => { b.onclick = () => {
        const id = Core.setHeroClass(b.dataset.heroPick);
        const inf = Core.heroClassInfo(id);
        try { AU.click(); } catch (e) { }
        UI.closeModal();
        if (opts.onPick) opts.onPick(id); else UI.refresh();
        UI.toast('🎭 영웅 특성: ' + inf.icon + ' ' + inf.name + ' (' + inf.tag + ') — ' + inf.desc, 3000);
      } });
      const cb = m.querySelector('#hero-pick-cancel'); if (cb) cb.onclick = () => UI.closeModal();
    } });
  };

  S.deckAdd = function (id) {
    const slot = Core.decks.slots[DK.editing]; const cards = slot.cards;
    if (!Core.hasCard(id)) { UI.toast('아직 보유하지 않은 카드입니다 — 카드팩에서 획득하세요!'); return; }
    if (cards.includes(id)) { UI.toast('이미 덱에 들어 있는 카드입니다'); return; }
    if (cards.length >= 12) { UI.toast('덱은 12장까지만 넣을 수 있습니다'); return; }
    const attrs = Core.deckAttrSet(cards.concat([id]));
    if (attrs.size > 3) { UI.toast('최대 3속성까지만 조합할 수 있습니다'); return; }
    cards.push(id); Core.saveDecks(); AU.card(); S.renderDeck();
  };
  S.deckRemove = function (id) {
    const slot = Core.decks.slots[DK.editing];
    const i = slot.cards.indexOf(id); if (i < 0) return;
    slot.cards.splice(i, 1); slot.hold = (slot.hold || []).filter(h => h !== id); Core.saveDecks(); S.renderDeck();
  };
  /* 🧠 스마트 채우기 (v17): 기존 덱 카드·HOLD 는 그대로 두고, 빈칸을 하나씩 채울 때마다
     부족한 부분(저/중/고코스트 · 크리처/주문 · 수호 · 회복/방어 · 고등급)을 실시간 재계산해
     보유 최강 카드(Core.scoreCardForDeck)를 투입한다. 최대 3속성 · 중복 금지 · 보유 카드만. */
  S.deckSmartFill = function () {
    const slot = Core.decks.slots[DK.editing]; if (!slot) return;
    const cards = slot.cards;
    if (cards.length >= 12) { UI.toast('이미 12장이 모두 채워져 있어요!'); return; }
    const before = cards.length;
    const res = Core.smartFill(cards, 12 - before, {});
    if (!res.picked.length) { UI.toast('채울 수 있는 보유 카드가 없어요 — 보유 카드를 확인해 주세요'); return; }
    res.picked.forEach(id => { if (!cards.includes(id)) cards.push(id); });
    slot.hold = (slot.hold || []).filter(id => cards.includes(id));
    Core.saveDecks();
    try { AU.card(); } catch (e) { }
    S.renderDeck();
    const added = cards.length - before;
    const parts = [];
    ['저코', '중코', '고코', '수호', '회복', '주문', '크리처', '고등급', '전력'].forEach(k => { if (res.labels[k]) parts.push(k + ' ' + res.labels[k]); });
    const sum = parts.length ? ' (' + parts.join(' · ') + ')' : '';
    if (cards.length >= 12) UI.toast('🧠 빈칸 ' + added + '장 보완!' + sum, 3200);
    else UI.toast('🧠 ' + added + '장만 보완했어요' + sum, 3200);
  };
  S.deckRandomFill = S.deckSmartFill;   /* 이전 이름 호환 */
  S.loadPresetIntoSlot = async function (pid) {
    const p = MD.PRESETS.find(x => x.id === pid); if (!p) return;
    const slot = Core.decks.slots[DK.editing];
    const held = (slot.hold || []).filter(id => slot.cards.includes(id));
    const ok = await UI.confirm('추천 덱 불러오기', `「${p.name}」을 슬롯 ${DK.editing + 1}에 불러올까요?` + (held.length ? ` (HOLD한 ${held.length}장은 유지)` : ''), '불러오기');
    if (!ok) return;
    const merged = held.slice(); p.cards.forEach(id => { if (merged.length < 12 && !merged.includes(id)) merged.push(id); });
    if (Core.deckAttrSet(merged).size > 3) { slot.cards = p.cards.slice(); slot.hold = []; }
    else slot.cards = merged;
    slot.name = p.name; slot.stats = slot.stats || { w: 0, l: 0 };
    Core.saveDecks(); S.renderDeck(); UI.toast('✨ 「' + p.name + '」을 불러왔습니다');
  };
  S.copyDeckToSlot = function (fromIdx) {
    const src = Core.decks.slots[fromIdx];
    UI.modal(`<h3>📋 「${UI.esc(src.name)}」 덱을 어느 슬롯에 복사할까요?</h3><div style="display:flex;flex-direction:column;gap:6px">` +
      Core.decks.slots.map((s, i) => `<button class="btn ghost" data-slot="${i}" ${i === fromIdx ? 'disabled' : ''} style="justify-content:space-between"><span>슬롯 ${i + 1} · ${UI.esc(s.name)}${i === fromIdx ? ' (현재)' : ''}</span><span style="font-size:11px;color:var(--dim)">${s.cards.length}/12</span></button>`).join('') +
      `</div><div class="modal-actions"><button class="btn dark" id="cp3-cancel">취소</button></div>`,
      { onMount: (m) => {
        m.querySelector('#cp3-cancel').onclick = () => UI.closeModal();
        m.querySelectorAll('[data-slot]').forEach(b => { b.onclick = () => {
          const i = +b.dataset.slot; if (i === fromIdx) return;
          const s = Core.decks.slots[i];
          s.name = (src.name + ' 복사').slice(0, 18); s.cards = src.cards.slice(); s.hold = (src.hold || []).slice(); s.stats = { w: 0, l: 0 };
          Core.saveDecks(); DK.editing = i; UI.closeModal(); UI.toast('슬롯 ' + (i + 1) + '에 복사했습니다'); S.renderDeck();
        } });
      } });
  };

  /* ============================================================
     상점 (부스터 팩 3종 + 속성 특화 팩 5종 + 별빛 교환)
     ============================================================ */
  const SHOP = S.shopState = { buying: false, crafting: false, tab: 'pack' };

  S.setShopTab = function (tab) {
    const t = (tab === 'items' || tab === 'tools') ? tab : 'pack';
    const changed = SHOP.tab !== t;
    SHOP.tab = t;
    if (changed && UI.current === 'shop') {
      S.renderShop();
      const scr = document.getElementById('screen-shop'); if (scr) scr.scrollTop = 0;
    }
    return SHOP.tab;
  };

  S.renderShop = function () {
    const el = document.getElementById('screen-shop');
    const w = Core.wallet;
    const curKoId = Core.koFxEquipped();
    const curKo = Core.koFxInfo(curKoId) || MD.KO_FX[0];
    /* v61: 원작 카드샵처럼 카드 뽑기가 메인(기본 탭) — 아이템·가방 / 조합·도구는 서브 탭 */
    const tab = (SHOP.tab === 'items' || SHOP.tab === 'tools') ? SHOP.tab : (SHOP.tab = 'pack');
    const ownedMap = Core.items ? Core.items() : {};
    const itemsTotal = Object.keys(ownedMap).reduce((s, k) => s + (ownedMap[k] || 0), 0);

    const tabsHTML = `<div class="shop-subtabs" role="tablist" aria-label="상점 메뉴">` +
      `<button type="button" class="shop-subtab${tab === 'pack' ? ' active' : ''}" id="shop-tab-pack" data-shop-tab="pack" role="tab" aria-selected="${tab === 'pack' ? 'true' : 'false'}"><span class="sst-ico">🎴</span>카드 뽑기</button>` +
      `<button type="button" class="shop-subtab${tab === 'items' ? ' active' : ''}" id="shop-tab-items" data-shop-tab="items" role="tab" aria-selected="${tab === 'items' ? 'true' : 'false'}"><span class="sst-ico">🛍️</span>아이템·가방${itemsTotal ? ` <span class="sst-n">${itemsTotal}</span>` : ''}</button>` +
      `<button type="button" class="shop-subtab${tab === 'tools' ? ' active' : ''}" id="shop-tab-tools" data-shop-tab="tools" role="tab" aria-selected="${tab === 'tools' ? 'true' : 'false'}"><span class="sst-ico">⚗️</span>조합·도구</button>` +
      `</div>`;

    /* ---- 탭 1: 카드 뽑기 (부스터 팩 · 속성 특화 팩 · 보유 팩) ---- */
    const packHTML = `<div class="shop-panel" data-shop-panel="pack">
        <div class="glass" style="padding:10px 12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <b style="font-family:var(--f-head);font-size:18px;color:#ffe9b0">보유 재화</b>
          <span class="chip gold">💰 ${fmt(w.gold)} G</span><span class="chip" style="color:#9fdcff">💎 ${fmt(w.gems)}</span><span class="chip" id="shop-star-chip" style="color:#e2c4ff">✨ 별빛 ${fmt(w.starlight)}</span>
          <span style="font-size:11px;color:var(--dim);margin-left:auto">중복 카드는 자동으로 ✨별빛으로 변환됩니다</span>
        </div>
        <div class="glass prim-odds-note" id="prim-odds-note">
          <div><b style="color:#9fefff">✦ 태초 초희귀 (PRIMORDIAL)</b> <span style="color:var(--dim)">· 카드 1장당 확률 · 별도 독립 추첨</span></div>
          <div class="pon-row">
            <span class="pon">📦 기본 <b style="color:#9fefff">0.05%</b></span>
            <span class="pon">🌟 프리미엄 <b style="color:#9fefff">0.15%</b></span>
            <span class="pon">👑 황실 <b style="color:#9fefff">0.5%</b></span>
            <span class="pon">⚡ G3·G4 확장팩 <b style="color:#9fefff">0.12%</b></span>
            <span class="pon">🎨 속성 특화(전 5속성) <b style="color:#9fefff">0.08%</b></span>
          </div>
          <div style="font-size:11px;color:var(--dim)">태초 초희귀: 기본 0.05% · 프리미엄 0.15% · 황실 0.5% · 전 5속성 특화팩 0.08% — 일반 확정 슬롯과 무관한 별도 추첨으로만 등장합니다. (태초 5종: 모리안 · 크롬 바스 · 누아자 · 엘라하 · 케리드웬)</div>
        </div>
        <div class="shop-grid">
          ${MD.PACKS.map(p => {
            const odds = p.odds.map(([r, v]) => `<span class="o" style="color:${MD.RARITY[r].color}">${MD.RARITY[r].name} ${v}%</span>`).join('') +
              (p.primordialOdds > 0 ? `<span class="o prim" style="color:${MD.RARITY.primordial.color}">✦ 태초 ${p.primordialOdds}%</span>` : '');
            const costTxt = p.cost.gold ? `💰 ${p.cost.gold} G` : `💎 ${p.cost.gems}`;
            const cost10Txt = p.cost.gold ? `💰 ${fmt(p.cost.gold * 10)} G` : `💎 ${fmt(p.cost.gems * 10)}`;
            const altTxt = p.altCost ? `<span style="font-size:10.5px;color:var(--dim)">또는 💰 ${p.altCost.gold} G (×10 ${fmt(p.altCost.gold * 10)} G)</span>` : '';
            return `<div class="pack-card ${p.id}">
              <div class="pack-img">${UI.packWrap(p, '')}</div>
              <div class="pack-info">
                <div class="pk-n">${p.id === 'royal' ? '👑 ' : p.id === 'premium' ? '🌟 ' : p.id === 'G34' ? '⚡ ' : '📦 '}${UI.esc(p.name)}</div>
                <div class="pk-d">${UI.esc(p.desc)}</div>
                <div class="pack-odds">${odds}</div>
                <div style="display:flex;align-items:center;gap:6px;margin-top:auto;flex-wrap:wrap">
                  <button class="btn sm buy-pack" data-pack="${p.id}">${costTxt} · 뽑기!</button>
                  <button class="btn blue sm buy-pack10" data-pack10="${p.id}">×10 뽑기 · ${cost10Txt}</button>${altTxt}
                </div>
              </div>
            </div>`;
          }).join('')}
        </div>
        <div class="glass" style="padding:12px;display:flex;flex-direction:column;gap:8px">
          <b style="font-family:var(--f-head);font-size:18px;color:#ffe9b0">🍀 속성 특화 팩 — 원하는 속성만 4장!</b>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px">
            ${MD.ATTR_PACKS.map(p => `<div class="attr-pack-tile" style="display:flex;flex-direction:column;gap:6px;padding:10px;border-radius:12px;background:linear-gradient(135deg, rgba(var(--glow-rgb),.16), rgba(10,12,24,.9));border:1px solid ${MD.ATTRS[p.attr].color}66">
              <button class="buy-pack attr-pack-main" data-pack="${p.id}" style="display:flex;align-items:center;gap:8px;padding:0;min-height:44px;background:none;border:0;color:inherit;text-align:left;cursor:pointer;flex:1">
                <span style="width:34px;height:34px;border-radius:50%;flex:0 0 auto;display:grid;place-items:center;font-family:var(--f-num);font-weight:800;font-size:16px;color:#1a1206;background:radial-gradient(circle at 34% 28%, #fff, ${MD.ATTRS[p.attr].color} 45%, ${MD.ATTRS[p.attr].c3});box-shadow:0 0 12px ${MD.ATTRS[p.attr].glow}">${p.attr}</span>
                <span style="text-align:left;word-break:keep-all"><b style="display:block;font-size:13px;color:#ffe9b0">${UI.esc(p.name)}</b><span style="font-size:11px;color:var(--dim)">4장 · 💰 ${p.cost.gold} G · ✦태초 0.08%</span></span>
              </button>
              <button class="btn blue sm buy-pack10" data-pack10="${p.id}" style="width:100%">×10 뽑기 · 💰 ${fmt(p.cost.gold * 10)} G</button>
            </div>`).join('')}
          </div>
          <div style="font-size:11px;color:var(--dim)">✦ 태초 초희귀: 전 5속성 특화팩 모두 카드 1장당 <b style="color:#9fefff">0.08%</b> (골드=누아자 · 마나=엘라하 · 빛=모리안 · 어둠=크롬 바스 · 자연=케리드웬)</div>
        </div>
        ${Core.ownedPackTotal() > 0 ? `<div class="glass" id="owned-packs-box" style="padding:12px;display:flex;flex-direction:column;gap:8px">
          <b style="font-family:var(--f-head);font-size:18px;color:#ffe9b0">🎒 보유 팩 <span style="font-family:var(--f-body);font-weight:600;font-size:11px;color:var(--dim)">미개봉 ${Core.ownedPackTotal()}개 · 한 번에 최대 10개까지 ×10 개봉</span></b>
          <div style="display:flex;flex-direction:column;gap:6px">
            ${['normal', 'premium', 'royal', 'G34'].concat(MD.ATTR_PACKS.map(p => p.id)).filter(id => Core.ownedPackCount(id) > 0).map(id => {
              const op = MD.PACK_BY_ID[id], n = Core.ownedPackCount(id);
              return `<div class="owned-pack-row" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.1)">
                <b style="flex:1;min-width:120px;font-size:13px;color:#ffe9b0">📦 ${UI.esc(op.name)} <span style="color:#9fdcff">×${n}</span></b>
                <button class="btn ghost sm" data-open-owned="${id}" data-owned-count="1">개봉</button>
                <button class="btn sm" data-open-owned="${id}" data-owned-count="10">×10 개봉</button>
              </div>`;
            }).join('')}
          </div>
        </div>` : ''}
      </div>`;

    /* ---- 탭 2: 아이템·가방 (v60 아이템 상점 5종 + 내 가방 + v63 🧬 변종 상점) ---- */
    const itemsHTML = `<div class="shop-panel" data-shop-panel="items">` + S.itemShopHTML() + S.variantShopHTML() + `</div>`;

    /* ---- 탭 3: 조합·도구 (별빛 교환소 · 카드 조합소 · 처치 이펙트) ---- */
    const toolsHTML = `<div class="shop-panel" data-shop-panel="tools">
        <div class="glass" style="padding:12px;display:flex;flex-direction:column;gap:8px">
          <b style="font-family:var(--f-head);font-size:18px;color:#e2c4ff">✨ 별빛 교환소 <span style="font-family:var(--f-body);font-weight:600;font-size:11px;color:var(--dim)">보유 ${fmt(w.starlight)} ✨</span></b>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${MD.STARLIGHT.exchange.map((x, i) => `<button class="btn ghost sm" data-star="${i}" ${w.starlight < x.need ? 'disabled' : ''}>✨ ${x.need} → ${UI.esc(MD.PACK_BY_ID[x.pack].short)}</button>`).join('')}
          </div>
        </div>
        <div class="glass craft-box" id="craft-box" style="padding:12px;display:flex;flex-direction:column;gap:8px">
          <b style="font-family:var(--f-head);font-size:18px;color:#c8f3ff">⚗️ 카드 조합소 <span style="font-family:var(--f-body);font-weight:600;font-size:11px;color:var(--dim)">보유 <span id="craft-star-val">✨ ${fmt(w.starlight)}</span></span></b>
          <div style="font-size:11.5px;color:var(--dim)">✨ 별빛을 모아 <b style="color:#ffe9b0">상위 등급 카드를 확정 조합</b>합니다. 같은 등급이라도 <b style="color:#ffe9b0">미보유 카드 우선</b>, 전부 보유 시에만 중복이 나옵니다.</div>
          <div class="craft-grid">
            ${MD.STARLIGHT.craft.map((c, i) => `<button class="craft-btn ${w.starlight >= c.need ? '' : 'dis'}" data-craft="${i}" ${w.starlight >= c.need ? '' : 'disabled'}>
              <span class="cb-label" style="color:${MD.RARITY[c.to].color}">${UI.esc(c.label)}</span>
              <span class="cb-need">✨ ${fmt(c.need)} 별빛</span>
            </button>`).join('')}
          </div>
          <div class="prim-no-craft">✦ 태초(primordial) 등급은 <b>조합 불가 · 뽑기 전용</b> — 오직 부스터 팩의 초희귀 추첨으로만 등장합니다.</div>
        </div>
        <div class="glass ko-fx-section" id="ko-fx-section" style="padding:12px;display:flex;flex-direction:column;gap:8px;border-color:rgba(200,170,255,.42)">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <b style="font-family:var(--f-head);font-size:18px;color:#ffe9b0">✨ 처치 이펙트</b>
            <span style="font-size:11px;color:var(--dim)">크리처가 처치될 때 사라지는 소멸 연출 · 구매 후 장착</span>
            <span class="chip" id="ko-fx-owned-count" style="margin-left:auto;font-size:11px">보유 ${Core.koFxOwnedList().length}/${MD.KO_FX.length}</span>
          </div>
          <div class="ko-preview-stage" id="ko-preview-stage" aria-label="처치 이펙트 미리보기 무대">
            <span class="ko-preview-card" id="ko-preview-card">${curKo.icon}</span>
            <span class="ko-preview-label" id="ko-preview-label">장착 중: ${curKo.icon} ${UI.esc(curKo.name)} — 👁 미리보기를 눌러 실제 연출과 소리를 확인하세요</span>
          </div>
          <div class="ko-fx-grid">
            ${MD.KO_FX.map(f => {
              const owned = Core.ownsKoFx(f.id), equipped = curKoId === f.id, costs = Core.koFxCosts(f.id);
              const priceTxt = (!costs.length) ? '무료 · 기본 지급' : costs.map(c => c.cur === 'gold' ? ('💰 ' + fmt(c.n) + ' G') : c.cur === 'gems' ? ('💎 ' + fmt(c.n)) : ('✨ ' + fmt(c.n) + ' 별빛')).join(' 또는 ');
              return `<div class="ko-fx-card ${owned ? 'owned' : ''} ${equipped ? 'equipped' : ''}" data-ko-fx="${f.id}" style="--kfc1:${f.colors[0]};--kfc2:${f.colors[1]};--kfc3:${f.colors[2]}">
                <div class="ko-fx-thumb"><span class="ko-fx-icon">${f.icon}</span></div>
                <div class="ko-fx-info">
                  <div class="ko-fx-name">${UI.esc(f.name)} ${equipped ? '<span class="ko-eq-badge">✓ 장착 중</span>' : (owned ? '<span class="ko-own-badge">보유</span>' : '')}</div>
                  <div class="ko-fx-desc">${UI.esc(f.desc)}</div>
                  <div class="ko-fx-price">${priceTxt}</div>
                </div>
                <div class="ko-fx-btns">
                  <button type="button" class="btn ghost sm" data-ko-preview="${f.id}">👁 미리보기</button>
                  ${equipped ? `<button type="button" class="btn sm" disabled data-ko-equip="${f.id}">✓ 장착 중</button>` : owned ? `<button type="button" class="btn sm" data-ko-equip="${f.id}">장착</button>` : `<button type="button" class="btn sm" data-ko-buy="${f.id}">구매</button>`}
                </div>
              </div>`;
            }).join('')}
          </div>
          <div style="font-size:11px;color:var(--dim)">👁 미리보기는 보유 여부와 관계없이 실제 연출·소리를 재생합니다. 구매·장착은 이 기기에 저장되며(<code>md_ko_fx_owned</code> · <code>md_ko_fx_equipped</code>) 전투에서 크리처가 처치될 때마다 장착한 이펙트가 적용됩니다.</div>
        </div>
      </div>`;

    const sub = tab === 'pack'
      ? '카드 뽑기 — 기본 · 프리미엄 · 황실 전설 확정 · ⚡ G3·G4 확장팩 · 속성 특화 팩'
      : (tab === 'items' ? '🛍️ 아이템 상점 · 🎒 내 가방 — 골드/보석 구매' : '⚗️ 카드 조합소 · ✨ 별빛 교환소 · 처치 이펙트');
    el.innerHTML = subHead('🎁 상점', sub) +
      `<div class="sub-body">` + tabsHTML +
        (tab === 'pack' ? packHTML : (tab === 'items' ? itemsHTML : toolsHTML)) +
      `</div>`;
    bindBack(el);
    el.querySelectorAll('[data-shop-tab]').forEach(b => { b.onclick = () => { try { AU.click(); } catch (e) { } S.setShopTab(b.dataset.shopTab); }; });
    el.querySelectorAll('[data-pack]').forEach(b => { b.onclick = () => S.buyPack(b.dataset.pack); });
    el.querySelectorAll('[data-pack10]').forEach(b => { b.onclick = () => S.buyPack10(b.dataset.pack10); });
    el.querySelectorAll('[data-open-owned]').forEach(b => { b.onclick = () => S.openOwnedPacks(b.dataset.openOwned, +b.dataset.ownedCount); });
    el.querySelectorAll('[data-star]').forEach(b => { b.onclick = () => S.exchangeStarlight(+b.dataset.star); });
    el.querySelectorAll('[data-craft]').forEach(b => { b.onclick = () => S.craftCard(MD.STARLIGHT.craft[+b.dataset.craft].id); });
    el.querySelectorAll('[data-ko-preview]').forEach(b => { b.onclick = () => S.previewKoFx(b.dataset.koPreview); });
    el.querySelectorAll('[data-ko-buy]').forEach(b => { b.onclick = () => S.buyKoFxUI(b.dataset.koBuy); });
    el.querySelectorAll('[data-ko-equip]').forEach(b => { b.onclick = () => S.equipKoFxUI(b.dataset.koEquip); });
    el.querySelectorAll('[data-buy-item]').forEach(b => { b.onclick = () => { try { AU.click(); } catch (e) { } S.buyItemShop(b.dataset.buyItem, b.dataset.currency); }; });
    el.querySelectorAll('[data-use-hammer]').forEach(b => { b.onclick = () => { try { AU.click(); } catch (e) { } S.useHammerUI(b.dataset.useHammer); }; });
    el.querySelectorAll('[data-use-stamina]').forEach(b => { b.onclick = () => { try { AU.click(); } catch (e) { } S.useStaminaPotionUI(); }; });
    el.querySelectorAll('[data-use-repair]').forEach(b => { b.onclick = () => { try { AU.click(); } catch (e) { } S.openRepairKitModal(); }; });
    /* v63: 🧬 변종 상점 버튼 */
    el.querySelectorAll('[data-variant-buy]').forEach(b => { b.onclick = () => { try { AU.click(); } catch (e) { } S.buyVariantUI(b.dataset.variantBuy); }; });
    el.querySelectorAll('[data-variant-detail]').forEach(b => { b.onclick = () => { try { AU.click(); } catch (e) { } UI.showCardDetail(b.dataset.variantDetail, { curLv: 1 }); }; });
    const vBoostBtn = el.querySelector('#variant-booster-btn');
    if (vBoostBtn) vBoostBtn.onclick = () => { try { AU.click(); } catch (e) { } S.buyVariantBoosterUI(); };
    if (UI.current === 'shop' && el.scrollTop > 0) { /* keep */ }
  };

  /* ============================================================
     v60: 🛍️ 아이템 상점 · 🎒 내 가방 (보유 아이템)
     ============================================================ */
  S.itemShopHTML = function () {
    const C = Core;
    if (!C || !C.SHOP_ITEMS) return '';
    const w = C.wallet;
    const owned = C.items ? C.items() : {};
    const gold = Math.max(0, Number(w.gold) || 0), gems = Math.max(0, Number(w.gems) || 0);
    const cards = C.SHOP_ITEMS.map(it => {
      const n = owned[it.id] || 0;
      const canG = gold >= it.gold, canM = gems >= it.gems;
      return `<div class="item-card" data-item-card="${it.id}">
        <div class="item-ico" aria-hidden="true">${it.icon}</div>
        <div class="item-info">
          <div class="item-name-row"><b class="item-name">${UI.esc(it.name)}</b><span class="item-own" data-item-owned="${it.id}">보유 <b>${n}</b>개</span></div>
          <div class="item-desc">${UI.esc(it.desc)}</div>
          <div class="item-buy-row">
            <button type="button" class="item-buy-btn gold${canG ? '' : ' dis'}" data-buy-item="${it.id}" data-currency="gold" data-price="${it.gold}"${canG ? '' : ' disabled'}>💰 ${fmt(it.gold)} G</button>
            <button type="button" class="item-buy-btn gem${canM ? '' : ' dis'}" data-buy-item="${it.id}" data-currency="gems" data-price="${it.gems}"${canM ? '' : ' disabled'}>💎 ${fmt(it.gems)}</button>
          </div>
        </div>
      </div>`;
    }).join('');
    const st = (MD.Orig && MD.Orig.Stamina) ? MD.Orig.Stamina.info() : null;
    const g = C.forgeGauge ? C.forgeGauge() : { fuse: 0, evo: 0 };
    const damaged = (MD.Orig && MD.Orig.Durability) ? MD.Orig.Durability.damagedIds().length : 0;
    const bagRow = (icon, name, n, ctl, note) => `<div class="item-bag-row" data-bag-item="${name.id}">
        <div class="item-bag-info"><b>${icon} ${UI.esc(name.name)}</b><span>보유 <b class="ib-count" data-bag-count="${name.id}">${n}</b>개${note ? ' · ' + note : ''}</span></div>
        <div class="item-bag-ctl">${ctl}</div>
      </div>`;
    const it = id => (C.shopItem(id) || { id: id, name: id });
    const nH = owned.artisan_hammer || 0, nP = owned.stamina_potion || 0, nR = owned.repair_kit || 0;
    const stTxt = st ? (st.unlimited ? '⚡ GM 무제한' : `⚡ ${st.raw}/${st.max}`) : '';
    const stMaxed = !st || st.unlimited || st.raw >= st.max + 30;
    const bag =
      bagRow('🛡️', it('protect_charm'), owned.protect_charm || 0, `<span class="item-bag-note">공방 확인 창에서 🛡️ 토글로 사용</span>`, '실패 시에만 1개 소모') +
      bagRow('🔨', it('artisan_hammer'), nH,
        `<button type="button" class="item-use-btn" data-use-hammer="fuse"${(nH > 0 && g.fuse < 100) ? '' : ' disabled'}>⚗️ 합성 +20%p</button>` +
        `<button type="button" class="item-use-btn evo" data-use-hammer="evolve"${(nH > 0 && g.evo < 100) ? '' : ' disabled'}>✨ 진화 +20%p</button>`,
        `⚗️${g.fuse}% ✨${g.evo}%`) +
      bagRow('📜', it('rate_scroll'), owned.rate_scroll || 0, `<span class="item-bag-note">공방 확인 창에서 📜 토글로 사용</span>`, '+15%p · 1회 소모') +
      bagRow('🧪', it('stamina_potion'), nP,
        (st ? `<span class="item-bag-cur" data-stamina-cur="${st.unlimited ? 'inf' : st.raw + '/' + st.max}">${stTxt}</span>` : '') +
        `<button type="button" class="item-use-btn sta" data-use-stamina="1"${(nP > 0 && !stMaxed) ? '' : ' disabled'}>즉시 +30</button>`, '최대치 +30까지') +
      bagRow('🔧', it('repair_kit'), nR,
        `<span class="item-bag-cur" data-damaged-count="${damaged}">손상 ${damaged}종</span>` +
        `<button type="button" class="item-use-btn rep" data-use-repair="1"${(nR > 0 && damaged > 0) ? '' : ' disabled'}>내구도 수리</button>`, '골드 무료 4/4');
    return `<div class="glass item-shop-box" id="item-shop-section">
        <div class="item-shop-head">
          <div class="item-shop-title"><b>🛍️ 아이템 상점</b><span>공방·모험을 돕는 소비 아이템 5종 · 골드/보석 구매</span></div>
          <div class="item-shop-wallet"><span class="chip gold" id="item-shop-gold">💰 ${fmt(gold)} G</span><span class="chip" id="item-shop-gems" style="color:#1b5a86">💎 ${fmt(gems)}</span></div>
        </div>
        <div class="item-shop-note">💰 골드 또는 💎 보석 중 원하는 재화로 구매할 수 있습니다. 보유 아이템은 <b>🎒 내 가방</b>에서 바로 사용하거나, 공방 확인 창에서 토글로 켜서 사용합니다.</div>
        <div class="item-grid">${cards}</div>
        <div class="item-bag" id="item-bag">
          <div class="item-bag-head"><b>🎒 내 가방 (보유 아이템)</b><span>보유 총 <b>${Object.keys(owned).reduce((s, k) => s + (owned[k] || 0), 0)}</b>개</span></div>
          <div class="item-bag-list">${bag}</div>
        </div>
      </div>`;
  };

  S.scrollToItemShop = function () {
    /* v61: 아이템 상점은 '아이템·가방' 서브 탭에 있으므로 탭을 먼저 전환하고 맨 위로 올린다 */
    if (SHOP.tab !== 'items') { SHOP.tab = 'items'; S.renderShop(); }
    const el = document.getElementById('screen-shop');
    if (!el) return;
    el.scrollTop = 0;
  };
  /* ============================================================
     v63: 🧬 변종 상점 (상점 「아이템·가방」 탭) — 대표 변종 3종 + 변종 부스터
     ============================================================ */
  S.variantShopHTML = function () {
    const C = Core;
    if (!C || !MD.variantPenaltyOf) return '';
    const gold = Math.max(0, Number(C.wallet.gold) || 0);
    const ownedN = C.variantCount ? C.variantCount() : 0;
    const cards = MD.VARIANT_STARTERS.map(vid => {
      const sp = MD.splitVariantId(vid); const d = MD.CARD[vid]; if (!d) return '';
      const owned = C.hasVariant(vid);
      const kind = MD.variantKind(sp.tag);
      const cost = C.variantCreateCost(sp.tag);
      return `<div class="vsb-card${owned ? ' owned' : ''}" data-variant-card="${UI.esc(vid)}">
        ${UI.cardEl(vid, { lv: 1, w: '74px', noText: true }).outerHTML}
        <div class="vsb-name">${UI.esc(d.name)}</div>
        <div class="vsb-tag">${UI.esc((MD.VARIANT_SHOP[kind] || {}).label || '변종')} · ${UI.esc(MD.variantTagText(sp.tag))}</div>
        ${owned ? `<button type="button" class="btn ghost sm" data-variant-detail="${UI.esc(vid)}">보유 · 보기</button>`
                : `<button type="button" class="btn sm${gold >= cost ? '' : ' dis'}" data-variant-buy="${UI.esc(vid)}"${gold >= cost ? '' : ' disabled'}>💰 ${fmt(cost)} G</button>`}
      </div>`;
    }).join('');
    const bCost = MD.VARIANT_SHOP.booster.gold;
    return `<div class="glass variant-shop-box" id="variant-shop-section">
      <div class="vsb-head"><b>🧬 변종 상점</b><span>보유 변종 ${ownedN}장 · 원작 변종 (+1 / -1 / 속성)</span></div>
      <div class="vsb-rule">원작 변종 룰 — 덱에 넣은 변종 1장당 <b>시작 HP -1</b> · <b>레벨업 HP 회복 -2%p</b>(기본 +25%, 최소 +10%). <b>-1 변종</b>: 영웅 레벨 -1 능력치(영웅 Lv.1 발동 불가) · <b>+1 변종</b>: 영웅 레벨 +1 능력치(Lv.3→Lv.4는 능력치·효과·비용 강화), 발동 시 영웅 EXP -1(영웅 Lv.3 만렙은 EXP 면제) · <b>속성 변종</b>: 기본 카드 1장을 소모해 다른 속성으로 변환(같은 카드가 남지 않음 · 능력치·효과 유지).</div>
      <div class="vsb-grid">${cards}</div>
      <div class="vsb-booster">
        <div class="vsb-b-info"><b>🎲 변종 부스터</b><span>보유 카드 1종의 변종(+1 / -1 / 다른 속성)을 무작위로 1장 획득 · 이미 보유한 변종은 제외</span></div>
        <button type="button" class="btn sm${gold >= bCost ? '' : ' dis'}" id="variant-booster-btn"${gold >= bCost ? '' : ' disabled'}>💰 ${fmt(bCost)} G · 뽑기</button>
      </div>
      <div class="vsb-note">🧬 대표 변종 3종(고블린 십인장 +1 · 사냥 빛 속성 · 사냥개 -1)은 첫 부팅 때 무료 지급됩니다. 도감·덱의 카드 상세 모달에서도 보유 카드의 변종을 💰 골드로 직접 제작할 수 있습니다. 🔄 <b>속성 변종</b>은 구매 시에도 기본 카드 1장을 소모해 변환되며, 덱에 들어 있던 카드라면 새 변종으로 자동 교체됩니다.</div>
    </div>`;
  };
  S.buyVariantUI = function (vid) {
    const sp = MD.splitVariantId(vid);
    const r = Core.createVariant(sp.baseId, sp.tag);
    if (!r.ok) {
      if (r.error === 'gold') UI.toast('💰 골드가 부족합니다 — ' + (r.need || 0).toLocaleString() + ' G 필요 (보유 ' + (r.have || 0).toLocaleString() + ' G)', 2600);
      else if (r.error === 'owned') UI.toast('이미 보유 중인 변종입니다');
      else if (r.error === 'no_base') UI.toast('기본 카드「' + ((MD.CARD[sp.baseId] || {}).name || sp.baseId) + '」를 먼저 보유해야 변종을 만들 수 있습니다', 2600);
      else UI.toast('변종을 만들 수 없습니다: ' + r.error);
      return r;
    }
    try { if (AU && AU.reveal) AU.reveal('rare'); } catch (e) { }
    if (MD.variantKind(sp.tag) === 'attr') {
      UI.toast('🔄 속성 변환 완료! 기본 카드 1장이 ' + MD.variantTagText(sp.tag) + ' 변종으로 바뀌었습니다' + (r.replacedDecks ? ' (덱 ' + r.replacedDecks + '곳 자동 교체)' : ''), 2800);
    } else {
      UI.toast('🧬 「' + (MD.CARD[r.vid] || {}).name + '」 ' + MD.variantTagText(sp.tag) + ' 변종 획득! (💰 ' + fmt(r.cost) + ' G)', 2800);
    }
    S.renderShop();
    return r;
  };
  S.buyVariantBoosterUI = function (opts) {
    const r = Core.buyVariantBooster(opts || {});
    if (!r.ok) {
      if (r.error === 'gold') UI.toast('💰 골드가 부족합니다 — ' + (r.need || 0).toLocaleString() + ' G 필요 (보유 ' + (r.have || 0).toLocaleString() + ' G)', 2600);
      else if (r.error === 'all_owned') UI.toast('보유 카드의 모든 변종을 이미 모았습니다');
      else UI.toast('변종 부스터를 사용할 수 없습니다: ' + r.error);
      return r;
    }
    try { if (AU && AU.reveal) AU.reveal('legend'); } catch (e) { }
    const d = MD.CARD[r.vid] || {};
    UI.toast('🎲 변종 부스터 — 「' + d.name + '」 ' + MD.variantTagText(r.tag) + ' 변종 획득! (💰 ' + fmt(r.cost) + ' G)', 3000);
    S.renderShop();
    return r;
  };
  S.refreshItemShop = function () {
    S.renderShop();
    S.scrollToItemShop();
  };
  S.buyItemShop = function (id, currency) {
    const it = Core.shopItem ? Core.shopItem(id) : null;
    if (!it) return null;
    const cur = currency === 'gems' ? 'gems' : 'gold';
    const r = Core.buyShopItem(id, cur);
    if (!r.ok) {
      if (r.error === 'insufficient') {
        const needTxt = cur === 'gems' ? ('💎 ' + fmt(r.need)) : ('💰 ' + fmt(r.need) + ' G');
        const haveTxt = cur === 'gems' ? ('💎 ' + fmt(r.have)) : ('💰 ' + fmt(r.have) + ' G');
        UI.toast((cur === 'gems' ? '💎 보석' : '💰 골드') + '이 부족합니다 — ' + it.name + ' (' + needTxt + ' 필요 · 보유 ' + haveTxt + ')', 2800);
      } else UI.toast('구매할 수 없습니다: ' + r.error);
      return r;
    }
    try { if (AU && AU.reveal) AU.reveal('rare'); } catch (e) { }
    const paid = cur === 'gems' ? ('💎 ' + fmt(it.gems)) : ('💰 ' + fmt(it.gold) + ' G');
    UI.toast((cur === 'gems' ? '💎' : '💰') + ' 「' + it.name + '」 구매 완료! (' + paid + ') · 보유 ' + r.count + '개', 2600);
    S.refreshItemShop();
    return r;
  };
  S.useHammerUI = function (kind) {
    const r = Core.useArtisanHammer(kind);
    const k = (kind === 'evolve' || kind === 'evo') ? 'evo' : 'fuse';
    const kn = k === 'fuse' ? '합성' : '진화';
    if (!r.ok) {
      if (r.error === 'insufficient') UI.toast('🔨 장인의 망치가 없습니다 — 아이템 상점에서 구입하세요', 2400);
      else if (r.error === 'max') UI.toast('이미 ' + kn + ' 게이지가 100% 최대치입니다', 2400);
      else UI.toast('사용할 수 없습니다: ' + r.error);
      return r;
    }
    try { if (AU && AU.chime) AU.chime(); } catch (e) { }
    UI.toast('🔨 장인의 망치 사용! ' + kn + ' 게이지 +' + r.gain + '%p (' + r.before + '% → ' + r.after + '%) · 남은 망치 ×' + r.count, 2600);
    S.refreshItemShop();
    return r;
  };
  S.useStaminaPotionUI = function () {
    const r = Core.useStaminaPotion();
    if (!r.ok) {
      if (r.error === 'insufficient') UI.toast('🧪 스태미나 포션이 없습니다 — 아이템 상점에서 구입하세요', 2400);
      else if (r.error === 'no_stamina') UI.toast('스태미나 시스템을 사용할 수 없습니다');
      else if (r.error === 'unlimited') UI.toast('관리자(GM)는 스태미나가 무제한입니다', 2200);
      else if (r.error === 'cap') UI.toast('스태미나가 이미 최대치(+30)까지 가득 찼습니다', 2400);
      else UI.toast('사용할 수 없습니다: ' + r.error);
      return r;
    }
    try { if (AU && AU.chime) AU.chime(); } catch (e) { }
    UI.toast('🧪 스태미나 포션 사용! 스태미나 +' + r.gain + ' (' + r.before + ' → ' + r.after + ' / 최대 ' + r.max + ') · 남은 포션 ×' + r.count, 2800);
    try {
      if (MD.Orig && MD.Orig.paintStamina && MD.Orig.Stamina) {
        const sti = MD.Orig.Stamina.info();
        document.querySelectorAll('#orig-stamina, .orig-q-stamina').forEach(x => MD.Orig.paintStamina(x, sti));
      }
    } catch (e) { }
    S.refreshItemShop();
    return r;
  };
  S.openRepairKitModal = function () {
    const D = MD.Orig && MD.Orig.Durability;
    if (!D) { UI.toast('내구도 시스템을 사용할 수 없습니다'); return; }
    const kits = Core.itemCount('repair_kit');
    const ids = D.damagedIds();
    const rows = ids.map(id => {
      const c = MD.CARD[id] || {}; const d = D.get(id);
      const rar = ((MD.RARITY || {})[c.rarity] || {}).name || c.rarity || '';
      return `<div class="item-repair-row${d <= 0 ? ' worn' : ''}" data-repair-card="${UI.esc(id)}" data-dur="${d}">
        <div class="item-repair-info"><b>${UI.esc(c.name || id)}</b><span>${UI.esc(rar)} · 내구도 <b class="irr-dur">${d <= 0 ? '낡음 0/4' : d + '/4'}</b></span></div>
        <button type="button" class="btn sm irr-fix" data-repair-fix="${UI.esc(id)}"${kits > 0 ? '' : ' disabled'}>🔧 수리</button>
      </div>`;
    }).join('');
    const empty = `<div class="item-repair-empty">🔧 수리할 카드가 없습니다 — 모든 카드가 <b>4/4</b> 상태입니다.</div>`;
    const html = `<h3>🔧 퍼거스 수리 키트 <span class="ofm-sub">내구도 4/4 즉시 수리 · 골드 무료</span></h3>` +
      `<div class="item-repair-note">보유 키트: 🔧 <b id="item-repair-kits">${kits}</b>개 · 수리할 카드를 고르면 내구도가 <b>4/4</b>로 회복됩니다. (키트 1개 소모)</div>` +
      `<div class="item-repair-list" id="item-repair-list">${rows || empty}</div>` +
      `<div class="modal-actions"><button type="button" class="btn ghost" id="item-repair-close">닫기</button></div>`;
    UI.modal(html, { cls: 'md-repair-kit-modal', onMount: function (m) {
      const cl = m.querySelector('#item-repair-close'); if (cl) cl.onclick = function () { try { AU.click(); } catch (e) { } UI.closeModal(); };
      m.querySelectorAll('[data-repair-fix]').forEach(function (b) {
        b.onclick = function () {
          const id = b.getAttribute('data-repair-fix');
          const r = Core.useRepairKit(id);
          if (!r.ok) {
            if (r.error === 'insufficient') UI.toast('🔧 퍼거스 수리 키트가 없습니다 — 아이템 상점에서 구입하세요');
            else if (r.error === 'full') UI.toast('이미 내구도가 4/4입니다');
            else if (r.error === 'not_owned') UI.toast('보유하지 않은 카드입니다');
            else UI.toast('수리할 수 없습니다: ' + r.error);
            return;
          }
          try { if (AU && AU.chime) AU.chime(); } catch (e) { }
          UI.toast('🔧 퍼거스 수리 키트 사용! 「' + r.name + '」 내구도 ' + r.before + '/4 → 4/4 회복 · 남은 키트 ×' + r.count, 2800);
          UI.closeModal();
          S.refreshItemShop();
        };
      });
    } });
  };

  /* ============================================================
     v25: ✨ 처치 이펙트 상점 — 미리보기 · 구매(재화 차감) · 장착
     ============================================================ */
  S.previewKoFx = function (id) {
    const f = Core.koFxInfo(id); if (!f) return;
    try { AU.click(); } catch (e) { }
    const lb = document.getElementById('ko-preview-label');
    if (lb) lb.textContent = '👁 미리보기: ' + f.icon + ' ' + f.name + ' — ' + f.desc;
    const card = document.getElementById('ko-preview-card');
    if (card) { card.textContent = f.icon; card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop'); }
    if (MD.BattleFX && MD.BattleFX.previewKoFx) { try { MD.BattleFX.previewKoFx(id); } catch (e) { } }
  };
  S.buyKoFxUI = function (id) {
    const f = Core.koFxInfo(id); if (!f) return null;
    const res = Core.buyKoFx(id);
    if (!res.ok) {
      if (res.error === 'owned') UI.toast('이미 보유한 처치 이펙트입니다');
      else if (res.error === 'insufficient') {
        const need = (res.costs || []).map(c => c.cur === 'gold' ? ('💰 ' + fmt(c.n) + ' G') : c.cur === 'gems' ? ('💎 ' + fmt(c.n)) : ('✨ ' + fmt(c.n) + ' 별빛')).join(' 또는 ');
        UI.toast('재화가 부족합니다 — ' + f.name + ' (' + need + ' 필요)', 2800);
      } else UI.toast('구매할 수 없습니다');
      return res;
    }
    try { if (AU.reveal) AU.reveal('epic'); else AU.chime(); } catch (e) { }
    const paid = res.currency === 'gold' ? ('💰 ' + fmt(res.cost) + ' G') : res.currency === 'gems' ? ('💎 ' + res.cost) : res.currency === 'starlight' ? ('✨ ' + res.cost + ' 별빛') : '무료';
    UI.toast('✨ 처치 이펙트 「' + f.name + '」 구매 완료! (' + paid + ') — 장착 버튼으로 적용', 3000);
    S.renderShop();
    return res;
  };
  S.equipKoFxUI = function (id) {
    const f = Core.koFxInfo(id); if (!f) return null;
    const res = Core.equipKoFx(id);
    if (!res.ok) { UI.toast('아직 보유하지 않은 처치 이펙트입니다 — 먼저 구매하세요'); return res; }
    try { AU.chime(); } catch (e) { }
    UI.toast('✨ 처치 이펙트 「' + f.name + '」 장착! 이제 크리처 처치 시 이 연출이 재생됩니다', 2600);
    S.renderShop();
    return res;
  };

  /* ⚗️ 카드 조합소 — ✨ 별빛을 소모해 상위 등급 카드를 확정 조합 (✦ 태초는 절대 나오지 않음) */
  S.craftCard = function (craftId) {
    const c = (MD.STARLIGHT.craft || []).find(x => x.id === craftId); if (!c) return;
    if (SHOP.crafting) return;
    if (Core.wallet.starlight < c.need) { UI.toast('✨ 별빛이 부족합니다 (' + fmt(c.need) + ' 필요)'); return; }
    const res = Core.craftCard(craftId);
    if (!res.ok) { UI.toast(res.error === 'no_starlight' ? '✨ 별빛이 부족합니다' : '조합할 수 없습니다'); return; }
    SHOP.crafting = true;
    AU.pack();
    // 잔여 별빛 즉시 반영 (상점 DOM의 별빛 표시를 바로 갱신)
    const sc = document.getElementById('shop-star-chip'); if (sc) sc.textContent = '✨ 별빛 ' + fmt(Core.wallet.starlight);
    const cv = document.getElementById('craft-star-val'); if (cv) cv.textContent = '✨ ' + fmt(Core.wallet.starlight);
    Core.stats.crafts = (Core.stats.crafts || 0) + 1; Core.saveStats();
    const craftPack = Object.assign({}, MD.CRAFT_PACK, { name: '카드 조합 · ' + MD.RARITY[c.to].name });
    const contents = [{ id: res.card.id, isNew: res.isNew, starlight: res.starlight, rarity: res.rarity }];
    Packs.open(contents, { pack: craftPack, title: '⚗️ 카드 조합 — ' + c.label, mode: 'craft', onDone: () => { SHOP.crafting = false; S.renderShop(); } });
  };

  /* 한 팩 구매 가능 여부/결제 수단 계산 (times 팩 = 단가 × times) */
  function resolvePackCost(pack, times) {
    const w = Core.wallet;
    const cur = pack.cost.gold ? 'gold' : 'gems';
    const unit = cur === 'gold' ? pack.cost.gold : pack.cost.gems;
    const total = unit * times;
    if (cur === 'gold') {
      if (w.gold >= total) return { currency: 'gold', cost: total };
      return { fail: 'gold', alt: null };
    }
    if (w.gems >= total) return { currency: 'gems', cost: total };
    if (pack.altCost && w.gold >= pack.altCost.gold * times) return { currency: 'gold', cost: pack.altCost.gold * times };
    return { fail: 'gems', alt: pack.altCost ? pack.altCost.gold * times : null };
  }
  /* 1회 뽑기(times=1)와 ×10 뽑기(times=10) 공용 구매·개봉 처리 */
  function purchasePacks(packId, times) {
    if (SHOP.buying) return;
    const pack = MD.PACK_BY_ID[packId]; if (!pack) return;
    times = Math.max(1, Math.min(Core.PACK_BULK_MAX, Math.floor(Number(times) || 1)));
    const r = resolvePackCost(pack, times);
    if (r.fail) {
      const tag = times > 1 ? ' (×' + times + ')' : '';
      if (r.fail === 'gold') UI.toast('골드가 부족합니다' + tag);
      else UI.toast('💎 보석이 부족합니다' + tag + (r.alt != null ? ' (골드 ' + fmt(r.alt) + '도 가능)' : ''));
      return;
    }
    if (r.currency === 'gold') Core.addGold(-r.cost); else Core.addGems(-r.cost);
    SHOP.buying = true;
    AU.pack();
    const rolled = Core.rollPacks(packId, times);
    const contents = Core.grantPackCards(rolled);
    Core.stats.packs = (Core.stats.packs || 0) + times; Core.saveStats();
    Core.missionEvent('pack', times);
    const done = () => { SHOP.buying = false; S.renderShop(); };
    if (times <= 1) {
      Packs.open(contents, { pack, title: pack.name, onDone: done });
    } else {
      Packs.openBulk(contents, {
        pack, times, title: pack.name + ' ×' + times + ' 뽑기 결과',
        onDone: done,
        onAgain: () => { done(); S.buyPack10(packId); },
      });
    }
  }
  S.buyPack = function (packId) { return purchasePacks(packId, 1); };
  S.buyPack10 = function (packId) { return purchasePacks(packId, Core.PACK_BULK_MAX); };
  /* 🎒 보유 팩 개봉 — 최대 10개 한 번에, 10개 미만이면 보유분 전체 */
  S.openOwnedPacks = function (packId, want) {
    if (SHOP.buying) return;
    const pack = MD.PACK_BY_ID[packId]; if (!pack) return;
    const have = Core.ownedPackCount(packId);
    if (have <= 0) { UI.toast('보유한 팩이 없습니다'); return; }
    const limit = Math.max(1, Math.min(Core.PACK_BULK_MAX, Math.floor(Number(want) || 1)));
    const take = Math.min(have, limit);
    if (Core.takeOwnedPack(packId, take) !== take) { UI.toast('보유한 팩이 없습니다'); return; }
    SHOP.buying = true;
    AU.pack();
    const rolled = Core.rollPacks(packId, take);
    const contents = Core.grantPackCards(rolled);
    Core.stats.packs = (Core.stats.packs || 0) + take; Core.saveStats();
    Core.missionEvent('pack', take);
    const done = () => { SHOP.buying = false; S.renderShop(); };
    if (take <= 1) {
      Packs.open(contents, { pack, title: pack.name + ' 개봉', onDone: done });
    } else {
      const remain = Core.ownedPackCount(packId);
      Packs.openBulk(contents, {
        pack, times: take, title: pack.name + ' ×' + take + ' 개봉 결과',
        onDone: done,
        onAgain: remain > 0 ? () => { done(); S.openOwnedPacks(packId, Core.PACK_BULK_MAX); } : null,
      });
    }
  };
  S.buyPack = function (packId) { return purchasePacks(packId, 1); };

  S.exchangeStarlight = function (idx) {
    const x = MD.STARLIGHT.exchange[idx]; if (!x) return;
    if (Core.wallet.starlight < x.need) { UI.toast('별빛이 부족합니다'); return; }
    Core.addStarlight(-x.need);
    const rolled = Core.rollPack(x.pack);
    const contents = Core.grantPackCards(rolled);
    Core.stats.packs = (Core.stats.packs || 0) + 1; Core.saveStats(); Core.missionEvent('pack', 1);
    Packs.open(contents, { pack: MD.PACK_BY_ID[x.pack], title: '✨ 별빛 교환 — ' + MD.PACK_BY_ID[x.pack].name, onDone: () => S.renderShop() });
  };

  /* ============================================================
     카드 도감
     ============================================================ */
  const CD = S.codexState = { fAttr: 'ALL', fRarity: 'ALL', fType: 'ALL', fCat: 'ALL', fOwn: 'ALL', fBoss: false, q: '', sort: 'rarity' };
  S.renderCollection = function () {
    const el = document.getElementById('screen-collection');
    const owned = Core.collectionCount(), total = MD.CARDS.length, pct = Math.round(owned / total * 100);
    const list = collectionFilteredCards();
    /* v13·v19: 등급별 카운터 — 👑 보스 N/12 별도 강조 */
    const byRarity = RARITY_FILTER.map(r => ({ r, n: MD.CARDS.filter(c => c.rarity === r && Core.hasCard(c.id)).length, t: MD.CARDS.filter(c => c.rarity === r).length }));
    const bossR = byRarity.find(x => x.r === 'boss');
    el.innerHTML = subHead('📚 카드 도감', `수집 진행률 ${owned}/${total} (${pct}%) · 카드 가치 · 주문 8종 분류`, subHeadChips()) +
      `<div class="sub-body">
        <div class="glass" style="padding:12px;display:flex;flex-direction:column;gap:8px">
          <div style="display:flex;align-items:center;gap:10px"><b style="font-family:var(--f-head);font-size:20px;color:#ffe9b0">${pct}%</b>
            <div class="hp-bar-wrap" style="flex:1;height:12px"><div class="hp-bar" style="width:${pct}%;background:linear-gradient(90deg,#ffe27a,#ffb347)"></div></div></div>
          <div style="display:flex;gap:5px;flex-wrap:wrap">${bossR ? `<span class="chip boss-excl" id="codex-boss-count">👑 보스 ${bossR.n}/${bossR.t}</span>` : ''}${byRarity.filter(x => x.r !== 'boss').map(x => `<span class="chip" style="color:${MD.RARITY[x.r].color}">${MD.RARITY[x.r].name} ${x.n}/${x.t}</span>`).join('')}</div>
        </div>
        <div class="glass" style="padding:10px 12px;display:flex;flex-direction:column;gap:6px">
          ${searchBarHTML('collection', CD.q, list.length)}
          ${sortChipsHTML('cdsort', CD.sort)}
          <div class="filter-row">${[['ALL', '전체 속성']].concat(MD.ATTR_ORDER.map(a => [a, MD.ATTRS[a].name])).map(([k, n]) => `<button class="fchip ${CD.fAttr === k ? 'active' : ''}" data-cattr="${k}">${n}</button>`).join('')}</div>
          <div class="filter-row">${[['ALL', '전체 등급']].concat(RARITY_FILTER.map(r => [r, (r === 'boss' ? '👑 ' : '') + MD.RARITY[r].name])).map(([k, n]) => `<button class="fchip ${CD.fRarity === k ? 'active' : ''} ${k === 'boss' ? 'boss-chip' : ''}" data-crar="${k}">${n}</button>`).join('')}</div>
          <div class="filter-row">${[['ALL', '전체'], ['creature', '크리처'], ['spell', '주문']].map(([k, n]) => `<button class="fchip ${CD.fType === k ? 'active' : ''}" data-ctype="${k}">${n}</button>`).join('')}
            ${[['ALL', '보유 전체'], ['owned', '보유'], ['locked', '미보유']].map(([k, n]) => `<button class="fchip ${CD.fOwn === k ? 'active' : ''}" data-cown="${k}">${n}</button>`).join('')}
            <button class="fchip boss-chip ${CD.fBoss ? 'active' : ''}" data-cboss>👑 보스 한정</button></div>
          ${CD.fType === 'spell' || CD.fType === 'ALL' ? `<div class="filter-row"><span style="font-size:11px;color:var(--dim);align-self:center">주문 분류</span>${[['ALL', '전체']].concat(MD.SPELL_CATS.map(c => [c, c])).map(([k, n]) => `<button class="fchip ${CD.fCat === k ? 'active' : ''}" data-ccat="${k}">${n}</button>`).join('')}</div>` : ''}
        </div>
        <div class="collection-grid" id="collection-grid">${collectionGridHTML(list)}</div>
      </div>`;
    bindBack(el); UI.bindTilt(el);
    el.querySelectorAll('[data-cdsort]').forEach(b => { b.onclick = () => { CD.sort = b.dataset.cdsort; S.renderCollection(); }; });
    el.querySelectorAll('[data-cattr]').forEach(b => { b.onclick = () => { CD.fAttr = b.dataset.cattr; S.renderCollection(); }; });
    el.querySelectorAll('[data-crar]').forEach(b => { b.onclick = () => { CD.fRarity = b.dataset.crar; S.renderCollection(); }; });
    el.querySelectorAll('[data-cboss]').forEach(b => { b.onclick = () => { CD.fBoss = !CD.fBoss; S.renderCollection(); }; });
    el.querySelectorAll('[data-ctype]').forEach(b => { b.onclick = () => { CD.fType = b.dataset.ctype; CD.fCat = 'ALL'; S.renderCollection(); }; });
    el.querySelectorAll('[data-cown]').forEach(b => { b.onclick = () => { CD.fOwn = b.dataset.cown; S.renderCollection(); }; });
    el.querySelectorAll('[data-ccat]').forEach(b => { b.onclick = () => { CD.fCat = CD.fCat === b.dataset.ccat ? 'ALL' : b.dataset.ccat; S.renderCollection(); }; });
    bindSearchInput(el, 'collection', CD, updateCollectionGrid);
    /* v45: 검색으로 그리드만 부분 갱신되므로 카드 클릭은 그리드에 위임한다 */
    const colGrid = el.querySelector('#collection-grid');
    if (colGrid) colGrid.onclick = (e) => { const cell = e.target.closest('[data-codex]'); if (!cell) return; UI.showCardDetail(cell.dataset.codex, { curLv: 1 }); };
  };

  /* ============================================================
     일일 미션
     ============================================================ */
  S.renderMissions = function () {
    const el = document.getElementById('screen-missions');
    const list = Core.missionList();
    const done = list.filter(m => m.claimed).length;
    el.innerHTML = subHead('📅 일일 미션', `${Core.missions.date} · 매일 자정 새로운 도전이 열립니다 (${done}/${list.length} 완료)`) +
      `<div class="sub-body">
        <div class="glass" style="padding:12px;font-size:12.5px;color:#e2dac8">🎯 매일 새로운 4개의 미션이 주어집니다. 달성하면 골드·💎를 받고, 진행도는 어떤 전투에서든 쌓입니다.</div>
        ${list.map(m => {
          const pct = Math.round(m.progress / m.goal * 100);
          const can = !m.claimed && m.progress >= m.goal;
          return `<div class="glass" style="padding:12px;display:flex;flex-direction:column;gap:6px">
            <div style="display:flex;align-items:center;gap:8px"><span style="font-size:22px">${m.icon}</span><b style="flex:1;font-size:14px;color:#ffe9b0">${UI.esc(m.title)}</b>
              <span style="font-family:var(--f-num);font-weight:800;font-size:15px;color:${can ? '#7df0a4' : 'var(--dim)'}">${m.progress}/${m.goal}</span></div>
            <div class="hp-bar-wrap" style="height:10px"><div class="hp-bar" style="width:${pct}%;background:${m.claimed ? 'linear-gradient(90deg,#7df0a4,#2f9d5c)' : 'linear-gradient(90deg,#ffe27a,#ff9d3c)'}"></div></div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <span class="chip gold">💰 ${m.reward.gold}</span><span class="chip" style="color:#9fdcff">💎 ${m.reward.gems}</span>
              <span style="flex:1"></span>
              ${m.claimed ? '<span class="chip ok">✔ 수령 완료</span>' : `<button class="btn sm ${can ? '' : 'dis'}" data-claim="${m.id}">${can ? '보상 받기!' : '진행 중'}</button>`}
            </div>
          </div>`;
        }).join('')}
      </div>`;
    bindBack(el);
    el.querySelectorAll('[data-claim]').forEach(b => { b.onclick = () => {
      if (Core.claimMission(b.dataset.claim)) { AU.reveal('rare'); const m = Core.missionList().find(x => x.id === b.dataset.claim); UI.toast('🎉 미션 완료! 💰' + m.reward.gold + ' · 💎' + m.reward.gems); S.renderMissions(); }
    } });
  };

  /* ============================================================
     거래소 — 개인 상점 & 카드 교환 (SQLite 백엔드)
     ============================================================ */
  const MK = S.marketState = { tab: 'shop', attr: '', rarity: '', q: '', listings: null, mine: null, trades: null, loading: false };
  const CLAIMS_KEY = 'md_claims';

  S.renderMarket = async function () {
    const el = document.getElementById('screen-market');
    el.innerHTML = subHead('🏪 거래소 · 개인 상점', '유저 간 카드 구매/판매 · 카드 교환 제안 · 거래 기준가') +
      `<div class="sub-body">
        <div class="glass" style="padding:10px 12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span class="chip gold">💰 ${fmt(Core.wallet.gold)} G</span><span class="chip" style="color:#9fdcff">💎 ${fmt(Core.wallet.gems)}</span><span class="chip" style="color:#e2c4ff">✨ ${fmt(Core.wallet.starlight)}</span>
          <span style="font-size:11px;color:var(--dim);margin-left:auto">${Core.server.online ? '<span class="ok">● 거래소 연결됨</span>' : '<span class="bad">● 오프라인</span>'}</span>
        </div>
        <div class="deck-tabs">
          <button class="deck-tab ${MK.tab === 'shop' ? 'active' : ''}" data-mtab="shop">🏪 개인 상점</button>
          <button class="deck-tab ${MK.tab === 'trades' ? 'active' : ''}" data-mtab="trades">🔄 카드 교환</button>
          <button class="deck-tab ${MK.tab === 'mine' ? 'active' : ''}" data-mtab="mine">📤 내 판매/등록</button>
        </div>
        <div id="market-body"><div style="padding:20px;text-align:center;color:var(--dim)">불러오는 중…</div></div>
      </div>`;
    bindBack(el);
    el.querySelectorAll('[data-mtab]').forEach(b => { b.onclick = () => { MK.tab = b.dataset.mtab; S.renderMarket(); }; });
    if (!Core.server.online) {
      el.querySelector('#market-body').innerHTML = `<div class="glass" style="padding:14px;font-size:12.5px;color:#ffcf8a">거래소는 서버(SQLite) 연결이 필요합니다. Pickle 앱에서 이 미니앱을 열면 사용할 수 있습니다.<br><br>💡 카드 가치: 일반 ${MD.CARD_VALUE.common}G · 희귀 ${MD.CARD_VALUE.rare}G · 영웅급 ${MD.CARD_VALUE.epic}G · 전설 ${MD.CARD_VALUE.legend}G · 신화 ${MD.CARD_VALUE.hero}G</div>`;
      return;
    }
    await loadMarketData();
    renderMarketBody();
  };

  async function loadMarketData() {
    if (MK.loading) return; MK.loading = true;
    try {
      if (MK.tab === 'shop') {
        const qs = `?attr=${encodeURIComponent(MK.attr)}&rarity=${encodeURIComponent(MK.rarity)}&q=${encodeURIComponent(MK.q)}`;
        const res = await Core.api('shop' + qs, 'GET'); MK.listings = res.listings || [];
      } else if (MK.tab === 'mine') {
        const res = await Core.api('shop/mine', 'GET'); MK.mine = res.listings || [];
      } else {
        const res = await Core.api('trades', 'GET'); MK.trades = res;
      }
    } catch (e) { UI.toast('불러오기 실패: ' + e.message); MK.listings = MK.listings || []; }
    MK.loading = false;
  }

  function renderMarketBody() {
    const box = document.getElementById('market-body'); if (!box) return;
    if (MK.tab === 'shop') {
      const rows = MK.listings || [];
      box.innerHTML = `
        <div class="glass" style="padding:10px 12px;display:flex;flex-direction:column;gap:6px">
          <div class="filter-row">${[['', '전체 속성']].concat(MD.ATTR_ORDER.map(a => [a, MD.ATTRS[a].name])).map(([k, n]) => `<button class="fchip ${MK.attr === k ? 'active' : ''}" data-mattr="${k}">${n}</button>`).join('')}</div>
          <div class="filter-row">${[['', '전체 등급']].concat(RARITY_FILTER.map(r => [r, (r === 'boss' ? '👑 ' : '') + MD.RARITY[r].name])).map(([k, n]) => `<button class="fchip ${MK.rarity === k ? 'active' : ''}" data-mrar="${k}">${n}</button>`).join('')}</div>
          <div style="display:flex;gap:6px"><input class="input-dark" id="m-q" placeholder="카드 이름 검색" value="${UI.esc(MK.q)}" style="min-height:40px"><button class="btn sm" id="m-search">🔍 검색</button></div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${rows.length ? rows.map(l => {
            const def = MD.CARD[l.card_id]; const val = MD.cardValue(l.card_id);
            return `<div class="share-deck-row" style="padding:8px 10px">
              <div style="width:46px;height:62px;border-radius:6px;overflow:hidden;flex:0 0 auto;box-shadow:0 0 0 1px ${MD.RARITY[l.rarity] ? MD.RARITY[l.rarity].color : '#888'}"><img src="${def ? MD.Art.url(def.art) : ''}" style="width:100%;height:100%;object-fit:cover"></div>
              <div class="sd-info"><b>${UI.esc(l.card_name)} <span style="color:${MD.RARITY[l.rarity] ? MD.RARITY[l.rarity].color : '#aaa'};font-size:11px">${MD.RARITY[l.rarity] ? MD.RARITY[l.rarity].name : ''}</span> ${def ? attrDots([l.card_id]) : ''}</b>
                <span>판매자 ${UI.esc(l.seller_name)} · 기준가 ${fmt(val)} G</span></div>
              <div style="text-align:right"><div style="font-family:var(--f-num);font-weight:800;font-size:17px;color:#ffe9b0">${fmt(l.price)} G</div>
                <button class="btn sm ${l.uid === Core.me.uid ? 'dis' : ''}" data-buy="${l.id}" style="margin-top:3px">${l.uid === Core.me.uid ? '내 상품' : '구매'}</button></div>
            </div>`;
          }).join('') : '<div class="glass" style="padding:18px;text-align:center;color:var(--dim);font-size:12.5px">조건에 맞는 판매 상품이 없습니다. 내 중복 카드를 팔아 보세요!</div>'}
        </div>`;
      box.querySelectorAll('[data-mattr]').forEach(b => { b.onclick = async () => { MK.attr = b.dataset.mattr; await loadMarketData(); renderMarketBody(); }; });
      box.querySelectorAll('[data-mrar]').forEach(b => { b.onclick = async () => { MK.rarity = b.dataset.mrar; await loadMarketData(); renderMarketBody(); }; });
      box.querySelector('#m-search').onclick = async () => { MK.q = box.querySelector('#m-q').value.trim(); await loadMarketData(); renderMarketBody(); };
      box.querySelector('#m-q').addEventListener('keydown', (e) => { if (e.key === 'Enter') box.querySelector('#m-search').click(); });
      box.querySelectorAll('[data-buy]').forEach(b => { b.onclick = () => S.buyListing(+b.dataset.buy); });
    } else if (MK.tab === 'mine') {
      const rows = MK.mine || [];
      /* v13: 👑 보스 한정(storyOnly) 카드는 거래소 판매·교환 불가 (최고 난이도 격파 전용) · v58: ⚗️ 공방 전용(forgeOnly)도 거래소 판매·교환 불가 */
      const tradable = c => !c.storyOnly && c.rarity !== 'boss' && !c.attendanceOnly && !c.forgeOnly && !c.eventOnly && !c.arenaOnly && !c.endgameOnly;   /* v66: 🎄 이벤트 한정(eventOnly) 카드도 거래소 판매 불가 · v71: 🏆 아레나 한정(arenaOnly) 카드도 거래소 판매 불가 */
      const sellable = MD.CARDS.filter(c => Core.ownCount(c.id) > 0 && tradable(c)).sort((a, b) => Core.ownCount(b.id) - Core.ownCount(a.id));
      box.innerHTML = `
        <div class="glass" style="padding:12px;display:flex;flex-direction:column;gap:8px">
          <b style="font-family:var(--f-head);font-size:18px;color:#ffe9b0">📤 중복 카드 팔기 — 개인 상점 등록</b>
          <div style="font-size:11.5px;color:var(--dim)">보유 카드(중복 우선)를 골라 원하는 가격에 등록하세요. 거래 기준가가 참고용으로 표시됩니다.</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
            <select class="input-dark" id="sell-card" style="flex:1;min-width:160px;min-height:42px">${sellable.map(c => `<option value="${c.id}">${UI.esc(c.name)} (${MD.RARITY[c.rarity].name}) · 보유 ${Core.ownCount(c.id)}장 · 기준가 ${fmt(MD.cardValue(c.id))}G</option>`).join('')}</select>
            <input class="input-dark" id="sell-price" type="number" min="10" max="99999" placeholder="가격 (G)" style="width:120px;min-height:42px">
            <button class="btn sm" id="sell-submit">등록</button>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${rows.length ? rows.map(l => {
            const def = MD.CARD[l.card_id];
            const badge = l.status === 'open' ? '<span class="chip gold">판매 중</span>' : l.status === 'sold' ? `<span class="chip ok">판매 완료 → ${UI.esc(l.buyer_name || '구매자')}</span>` : '<span class="chip">취소됨</span>';
            return `<div class="share-deck-row" style="padding:8px 10px">
              <div style="width:40px;height:54px;border-radius:5px;overflow:hidden;flex:0 0 auto"><img src="${def ? MD.Art.url(def.art) : ''}" style="width:100%;height:100%;object-fit:cover"></div>
              <div class="sd-info"><b>${UI.esc(l.card_name)}</b><span>${badge} · ${fmt(l.price)} G</span></div>
              ${l.status === 'open' ? `<button class="btn red sm" data-cancel-listing="${l.id}">취소</button>` : ''}
            </div>`;
          }).join('') : '<div class="glass" style="padding:16px;text-align:center;color:var(--dim);font-size:12.5px">아직 등록한 상품이 없습니다.</div>'}
        </div>`;
      box.querySelector('#sell-card').onchange = (e) => { const inp = box.querySelector('#sell-price'); inp.value = Math.round(MD.cardValue(e.target.value) * 1.0); inp.placeholder = '기준가 ' + fmt(MD.cardValue(e.target.value)); };
      const sel = box.querySelector('#sell-card'); if (sel && sel.value) box.querySelector('#sell-price').placeholder = '기준가 ' + fmt(MD.cardValue(sel.value));
      box.querySelector('#sell-submit').onclick = async () => {
        const cid = box.querySelector('#sell-card').value; const price = parseInt(box.querySelector('#sell-price').value, 10);
        if (!cid) { UI.toast('카드를 선택하세요'); return; }
        if (!price || price < 10) { UI.toast('가격은 10G 이상이어야 합니다'); return; }
        const def = MD.CARD[cid];
        const cnt = Core.ownCount(cid);
        const go = async () => {
          try { const res = await Core.api('shop/list', 'POST', { card: cid, name: def.name, attr: def.attr, rarity: def.rarity, price }); if (res.ok) { Core.removeCard(cid); UI.toast('🏪 「' + def.name + '」을 ' + fmt(price) + 'G에 등록했습니다'); await loadMarketData(); renderMarketBody(); } else UI.toast('등록 실패: ' + res.error); }
          catch (e) { UI.toast('등록 실패: ' + e.message); }
        };
        if (cnt <= 1) { const ok = await UI.confirm('마지막 1장입니다', '보유한 마지막 1장을 판매하면 덱에서 사용할 수 없게 됩니다. 계속할까요?', '판매 등록'); if (!ok) return; }
        go();
      };
      box.querySelectorAll('[data-cancel-listing]').forEach(b => { b.onclick = async () => {
        try { const res = await Core.api('shop/cancel', 'POST', { id: +b.dataset.cancelListing }); if (res.ok) { const l = (MK.mine || []).find(x => x.id === +b.dataset.cancelListing); if (l) Core.addCard(l.card_id); UI.toast('판매 취소 — 카드를 돌려받았습니다'); await loadMarketData(); renderMarketBody(); } }
        catch (e) { UI.toast(e.message); }
      } });
    } else {
      const tr = MK.trades || { incoming: [], outgoing: [], name: Core.me.name };
      const claims = MD.Store.get(CLAIMS_KEY, {});
      box.innerHTML = `
        <div class="glass" style="padding:12px;display:flex;flex-direction:column;gap:8px">
          <b style="font-family:var(--f-head);font-size:18px;color:#ffe9b0">🔄 카드 교환 제안</b>
          <div style="font-size:11.5px;color:var(--dim)">내 닉네임 <b style="color:#ffe9b0">${UI.esc(tr.name || Core.me.name)}</b> — 상대가 이 닉네임으로 제안을 보내면 아래에 표시됩니다.</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
            <input class="input-dark" id="tr-to" placeholder="받는 사람 닉네임" maxlength="16" style="min-height:42px">
            <input class="input-dark" id="tr-msg" placeholder="메시지 (선택)" maxlength="40" style="min-height:42px">
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <select class="input-dark" id="tr-offer" style="flex:1;min-width:120px;min-height:42px"><option value="">🎁 내가 줄 카드 선택</option>${MD.CARDS.filter(c => Core.ownCount(c.id) > 0 && tradable(c)).map(c => `<option value="${c.id}">${UI.esc(c.name)} (보유 ${Core.ownCount(c.id)})</option>`).join('')}</select>
            <select class="input-dark" id="tr-want" style="flex:1;min-width:120px;min-height:42px"><option value="">🎯 받고 싶은 카드 선택</option>${MD.CARDS.filter(tradable).map(c => `<option value="${c.id}">${UI.esc(c.name)} (${MD.RARITY[c.rarity].name})</option>`).join('')}</select>
          </div>
          <button class="btn sm" id="tr-send">✉ 교환 제안 보내기</button>
        </div>
        <div class="glass" style="padding:12px"><b style="font-family:var(--f-head);font-size:17px;color:#ffe9b0">📥 받은 제안 (${(tr.incoming || []).length})</b>
          <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">
            ${(tr.incoming || []).length ? tr.incoming.map(t => {
              const stChip = t.status === 'pending' ? '<span class="chip gold">대기 중</span>' : t.status === 'accepted' ? '<span class="chip ok">수락됨</span>' : t.status === 'declined' ? '<span class="chip">거절됨</span>' : '<span class="chip">취소됨</span>';
              return `<div class="share-deck-row"><div class="sd-info"><b>${UI.esc(t.from_name)} → ${UI.esc(t.offer_name)} ↔ 내 ${UI.esc(t.want_name)}</b><span>${stChip} ${t.message ? '· “' + UI.esc(t.message) + '”' : ''}</span></div>
                ${t.status === 'pending' ? `<button class="btn sm" data-tacc="${t.id}">수락</button><button class="btn ghost sm" data-tdec="${t.id}">거절</button>` : ''}</div>`;
            }).join('') : '<div style="font-size:12px;color:var(--dim)">받은 제안이 없습니다.</div>'}
          </div>
        </div>
        <div class="glass" style="padding:12px"><b style="font-family:var(--f-head);font-size:17px;color:#ffe9b0">📤 보낸 제안 (${(tr.outgoing || []).length})</b>
          <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">
            ${(tr.outgoing || []).length ? tr.outgoing.map(t => {
              const claimed = !!claims[t.id];
              const stChip = t.status === 'pending' ? '<span class="chip gold">답변 대기</span>' : t.status === 'accepted' ? (claimed ? '<span class="chip ok">교환 완료</span>' : '<span class="chip ok">수락됨 — 카드 받기!</span>') : t.status === 'declined' ? '<span class="chip">거절됨</span>' : '<span class="chip">취소됨</span>';
              let act = '';
              if (t.status === 'pending') act = `<button class="btn ghost sm" data-tcan="${t.id}">취소</button>`;
              if (t.status === 'accepted' && !claimed) act = `<button class="btn sm" data-tclaim="${t.id}">🎁 교환 완료하기</button>`;
              return `<div class="share-deck-row"><div class="sd-info"><b>${UI.esc(t.to_name)}에게 → 내 ${UI.esc(t.offer_name)} ↔ ${UI.esc(t.want_name)}</b><span>${stChip}</span></div>${act}</div>`;
            }).join('') : '<div style="font-size:12px;color:var(--dim)">보낸 제안이 없습니다.</div>'}
          </div>
        </div>`;
      box.querySelector('#tr-send').onclick = async () => {
        const toName = box.querySelector('#tr-to').value.trim(); const offer = box.querySelector('#tr-offer').value; const want = box.querySelector('#tr-want').value; const msg = box.querySelector('#tr-msg').value.trim();
        if (!toName || !offer || !want) { UI.toast('받는 사람·줄 카드·받을 카드를 모두 입력하세요'); return; }
        try {
          const res = await Core.api('trades/create', 'POST', { toName, offerCard: offer, offerName: MD.CARD[offer].name, wantCard: want, wantName: MD.CARD[want].name, message: msg });
          if (res.ok) { UI.toast('✉ 교환 제안을 보냈습니다!'); MK.trades = await Core.api('trades', 'GET'); renderMarketBody(); }
          else UI.toast(res.error === 'self_trade' ? '자기 자신과는 교환할 수 없습니다' : '제안 실패: ' + res.error);
        } catch (e) { UI.toast('제안 실패: ' + e.message); }
      };
      box.querySelectorAll('[data-tacc]').forEach(b => { b.onclick = async () => {
        const t = (MK.trades.incoming || []).find(x => x.id === +b.dataset.tacc); if (!t) return;
        if (!Core.hasCard(t.want_card)) { UI.toast('상대가 원하는 「' + t.want_name + '」을 보유하고 있지 않습니다'); return; }
        const ok = await UI.confirm('교환 수락', `내 「${t.want_name}」을 주고 「${t.offer_name}」을 받습니다. 수락할까요?`, '수락');
        if (!ok) return;
        try {
          const res = await Core.api('trades/respond', 'POST', { id: t.id, action: 'accept' });
          if (res.ok) { Core.removeCard(t.want_card); const r = Core.addCard(t.offer_card); AU.reveal('epic'); UI.toast('🔄 교환 성공! 「' + t.offer_name + '」을 받았습니다' + (r.isNew ? ' (NEW!)' : '')); MK.trades = await Core.api('trades', 'GET'); renderMarketBody(); }
          else UI.toast('수락 실패: ' + res.error);
        } catch (e) { UI.toast(e.message); }
      }; });
      box.querySelectorAll('[data-tdec]').forEach(b => { b.onclick = async () => { try { await Core.api('trades/respond', 'POST', { id: +b.dataset.tdec, action: 'decline' }); UI.toast('제안을 거절했습니다'); MK.trades = await Core.api('trades', 'GET'); renderMarketBody(); } catch (e) { UI.toast(e.message); } }; });
      box.querySelectorAll('[data-tcan]').forEach(b => { b.onclick = async () => { try { await Core.api('trades/respond', 'POST', { id: +b.dataset.tcan, action: 'cancel' }); MK.trades = await Core.api('trades', 'GET'); renderMarketBody(); } catch (e) { UI.toast(e.message); } }; });
      box.querySelectorAll('[data-tclaim]').forEach(b => { b.onclick = async () => {
        const t = (MK.trades.outgoing || []).find(x => x.id === +b.dataset.tclaim); if (!t) return;
        if (Core.ownCount(t.offer_card) < 1) { UI.toast('줄 카드가 부족합니다'); return; }
        Core.removeCard(t.offer_card); const r = Core.addCard(t.want_card);
        const claims2 = MD.Store.get(CLAIMS_KEY, {}); claims2[t.id] = 1; MD.Store.set(CLAIMS_KEY, claims2);
        AU.reveal('epic'); UI.toast('🎁 교환 완료! 「' + t.want_name + '」을 받았습니다' + (r.isNew ? ' (NEW!)' : ''));
        renderMarketBody();
      }; });
    }
  }

  S.buyListing = async function (id) {
    const l = (MK.listings || []).find(x => x.id === id); if (!l) return;
    if (Core.wallet.gold < l.price) { UI.toast('골드가 부족합니다'); return; }
    const ok = await UI.confirm('카드 구매', `「${l.card_name}」을 ${fmt(l.price)} G에 구매할까요? (판매자: ${l.seller_name})`, '구매');
    if (!ok) return;
    try {
      const res = await Core.api('shop/buy', 'POST', { id });
      if (res.ok) {
        Core.addGold(-l.price); const r = Core.addCard(l.card_id);
        AU.reveal(l.rarity); UI.toast('🏪 「' + l.card_name + '」 구매 완료!' + (r.isNew ? ' (NEW!)' : ' (중복 → ✨+' + r.starlight + ')'));
        await loadMarketData(); renderMarketBody();
      } else UI.toast(res.error === 'own_listing' ? '내 상품은 살 수 없습니다' : '이미 판매된 상품입니다');
    } catch (e) { UI.toast(e.message); }
  };

  /* ============================================================
     v26: 📅 31일 출석 보상 모달 · 완료 축하 모달
     ============================================================ */
  function attCellIcon(rw) {
    if (!rw) return '🎁';
    if (rw.card) return '🃏';
    if (rw.milestone) return '🌟';
    if (rw.packs && rw.packs.length) return rw.packs[0] === 'royal' ? '👑' : '📦';
    if ((rw.gems || 0) >= 10) return '💎';
    if ((rw.starlight || 0) >= (rw.gold || 0)) return '✨';
    if (rw.gold) return '💰';
    return '🎁';
  }
  S.openAttendance = function () {
    const st = Core.attendanceState();
    const total = 31;
    const complete = st.day >= 31;
    const can = Core.canClaimAttendance();
    const nextDay = complete ? 31 : st.day + 1;
    const pct = Math.round(st.day / total * 100);
    const finalRw = Core.attendanceReward(31);
    let cells = '';
    for (let d = 1; d <= 30; d++) {
      const rw = Core.attendanceReward(d);
      const done = st.claimedDays.indexOf(d) >= 0;
      const isNext = !complete && d === nextDay;
      const cls = ['att-cell', done ? 'claimed' : '', isNext ? 'today' : '', (rw && rw.milestone) ? 'milestone' : ''].filter(Boolean).join(' ');
      cells += `<button type="button" class="${cls}" data-att-day="${d}" title="${UI.esc(d + '일차 — ' + Core.attendanceRewardText(rw))}">` +
        `<span class="att-d">${d}</span>` +
        `<span class="att-ico">${attCellIcon(rw)}</span>` +
        (done ? '<span class="att-check">✓</span>' : '') +
        (isNext ? '<span class="att-now">오늘</span>' : '') +
      `</button>`;
    }
    const finalDone = st.claimedDays.indexOf(31) >= 0 || complete;
    const finalToday = !complete && nextDay === 31;
    const finalCls = ['att-cell', 'att-final', finalDone ? 'claimed' : '', finalToday ? 'today' : ''].filter(Boolean).join(' ');
    const finalCardHtml = `<button type="button" class="${finalCls}" id="att-day-31" data-att-day="31" title="31일차 — 도르마무 (출석 한정) 확정 지급 · 카드를 누르면 상세 보기">` +
      `<span class="att-d">31</span>` +
      `<span class="att-final-thumb"><img src="${MD.Art.cardUrl('s_dormammu')}" alt="도르마무"></span>` +
      `<span class="att-final-txt"><b>🃏 도르마무</b><small>출석 한정 · 확정 지급!</small></span>` +
      (finalDone ? '<span class="att-check">✓</span>' : '') +
      (finalToday ? '<span class="att-now">오늘</span>' : '') +
    `</button>`;
    const claimLabel = complete ? '✓ 31/31 완료' : (can ? ('🎁 ' + nextDay + '일차 보상 받기') : '오늘 출석 완료!');
    const previewCard = UI.cardEl('s_dormammu', { lv: 1, w: 'clamp(110px, 30vw, 142px)', cls: 'att-prev-card-el' }).outerHTML;
    const html = `<h3>📅 31일 출석 보상 ${complete ? '<span class="chip gold" id="att-complete-chip">✓ 31/31 완료</span>' : ''}</h3>` +
      `<div class="att-progress-wrap" id="att-progress-wrap">` +
        `<div class="att-prog-row"><b id="att-progress-text">${st.day} / 31일</b><span id="att-progress-pct">${pct}%</span><span class="att-prog-note">매일 1회 · 한국 시간 자정 기준</span></div>` +
        `<div class="hp-bar-wrap att-bar"><div class="hp-bar" id="att-progress-bar" style="width:${pct}%"></div></div>` +
      `</div>` +
      `<div class="att-final-preview" id="att-final-preview">` +
        `<div class="att-prev-card">${previewCard}</div>` +
        `<div class="att-prev-info">` +
          `<b style="font-family:var(--f-head);font-size:18px;color:#ffe9b0">🏆 31일차 최종 보상</b>` +
          `<div class="att-prev-name">도르마무 <span class="chip attr-D">어둠 D</span> <span class="chip att-badge sm">📅 출석 한정</span></div>` +
          `<div class="att-prev-desc">내 필드와 상대 필드의 모든 크리처를 일괄 즉사! (부활·유언 무시 · 영웅은 피해 없음)</div>` +
          `<div class="att-prev-extra">${UI.esc(Core.attendanceRewardText(finalRw))}</div>` +
          `<button type="button" class="btn sm ghost" id="att-prev-detail">🔍 카드 상세 보기</button>` +
        `</div>` +
      `</div>` +
      `<div class="att-grid" id="att-grid">${cells}${finalCardHtml}</div>` +
      `<div class="att-legend"><span><i class="att-lg done"></i>수령 ✓</span><span><i class="att-lg today"></i>오늘 받을 보상</span><span><i class="att-lg ms"></i>마일스톤(7·14·21·28일)</span><span><i class="att-lg fn"></i>31일차 도르마무</span></div>` +
      `<div class="modal-actions att-actions">` +
        `<button type="button" class="btn ${can ? '' : 'dis'}" id="att-claim" ${can ? '' : 'disabled'}>${claimLabel}</button>` +
        `<button type="button" class="btn ghost" id="att-close">닫기</button>` +
      `</div>`;
    UI.modal(html, { cls: 'attendance-modal', onMount: (m) => {
      const claim = m.querySelector('#att-claim');
      if (claim) claim.onclick = () => {
        if (!Core.canClaimAttendance()) {
          UI.toast(Core.attendanceState().day >= 31 ? '이미 31일 출석을 완료했습니다' : '오늘 출석은 이미 완료했습니다');
          return;
        }
        const res = Core.claimAttendance();
        if (!res.ok) { UI.toast(res.error === 'already' ? '오늘 출석은 이미 완료했습니다' : '이미 31일 출석을 완료했습니다'); return; }
        try { AU.reveal(res.got && res.got.card ? 'mythic' : 'rare'); } catch (e) { }
        if (UI.current === 'lobby' || UI.current === 'profile') { try { UI.refresh(); } catch (e) { } }
        if (res.complete) { S.showAttendanceComplete(res); return; }
        UI.toast('📅 ' + res.day + '일차 출석 보상 수령! ' + Core.attendanceRewardText(res.reward), 3200);
        S.openAttendance();
      };
      const closeBtn = m.querySelector('#att-close'); if (closeBtn) closeBtn.onclick = () => UI.closeModal();
      const prevDet = m.querySelector('#att-prev-detail'); if (prevDet) prevDet.onclick = () => { try { AU.click(); } catch (e) { } UI.showCardDetail('s_dormammu', { curLv: 1 }); };
      const finalCell = m.querySelector('#att-day-31');
      if (finalCell) finalCell.onclick = (ev) => { ev.stopPropagation(); try { AU.click(); } catch (e) { } UI.showCardDetail('s_dormammu', { curLv: 1 }); };
      m.querySelectorAll('.att-cell[data-att-day]').forEach(c => {
        if (c.id === 'att-day-31') return;
        c.onclick = () => { try { AU.click(); } catch (e) { } const d = +c.dataset.attDay; const rw = Core.attendanceReward(d); UI.toast('📅 ' + d + '일차 — ' + Core.attendanceRewardText(rw) + (rw && rw.label ? ' (' + rw.label + ')' : ''), 2600); };
      });
    } });
  };
  S.showAttendanceComplete = function (res) {
    const got = (res && res.got) || {};
    const extra = [];
    if (got.gold) extra.push('💰 +' + got.gold.toLocaleString() + ' G');
    if (got.gems) extra.push('💎 +' + got.gems);
    if (got.starlight) extra.push('✨ +' + got.starlight + ' 별빛');
    (got.packs || []).forEach(pp => extra.push((MD.PACK_BY_ID[pp] || {}).short ? ('🎁 ' + MD.PACK_BY_ID[pp].short + ' ×1') : '🎁 팩 ×1'));
    const bigCard = UI.cardEl('s_dormammu', { lv: 1, w: 'clamp(190px, 54vw, 240px)' }).outerHTML;
    UI.modal(`<div class="att-complete-celebration" id="att-complete" data-att-complete="1">` +
      `<h3>🎉 31일 출석 완료!</h3>` +
      `<div class="att-complete-sub">31일간 매일 출석 — <b>도르마무 (출석 한정)</b>을 확정 획득했습니다!</div>` +
      `<div class="att-complete-card">${bigCard}</div>` +
      `<div class="att-complete-rewards">${extra.map(x => `<span class="chip gold">${UI.esc(x)}</span>`).join('')}</div>` +
      `<div class="modal-actions"><button type="button" class="btn" id="att-complete-detail">🃏 도르마무 상세 보기</button><button type="button" class="btn ghost" id="att-complete-close">닫기</button></div>` +
    `</div>`, { cls: 'attendance-modal att-celebration', onMount: (m) => {
      const d = m.querySelector('#att-complete-detail'); if (d) d.onclick = () => { try { AU.click(); } catch (e) { } UI.showCardDetail('s_dormammu', { curLv: 1 }); };
      const c = m.querySelector('#att-complete-close'); if (c) c.onclick = () => { UI.closeModal(); if (UI.current === 'profile') { try { S.renderProfile(); } catch (e) { } } };
    } });
  };

  /* ============================================================
     v66: 🎄 2026 크리스마스 이벤트 — 특별 신화 「성탄의 약속」 수령 축하 모달
     · 로비 상단 이벤트 배너(#orig-xmas-banner) 클릭 → Core.claimXmasGift() → 이 모달
     · 이미 받은 뒤 「수령 완료」 칩(#orig-xmas-done)을 누르면 카드 상세를 연다.
     ============================================================ */
  S.openXmasGift = function (res) {
    const got = res || Core.claimXmasGift();
    if (!got.ok) {
      if (got.error === 'already') { UI.toast('🎄 성탄의 약속은 이미 받았습니다'); }
      return got;
    }
    try { AU.reveal('hero'); } catch (e) { }
    const bigCard = UI.cardEl('l_christmas_promise', { lv: 1, w: 'clamp(190px, 54vw, 240px)' }).outerHTML;
    UI.modal(`<div class="xmas-gift-celebration" id="xmas-gift-modal" data-xmas-claimed="1">` +
      `<div class="xmas-snow" aria-hidden="true">🎄 ✨ 🎁 ✨ 🎄</div>` +
      `<h3>🎄 메리 크리스마스!</h3>` +
      `<div class="xmas-gift-sub">특별 신화 카드 <b>「성탄의 약속」</b>을 받았습니다</div>` +
      `<div class="xmas-gift-card">${bigCard}</div>` +
      `<div class="xmas-gift-desc">매 턴 아군 전체 체력 +2 · 사망 시 부활 1<br>행복한 성탄절 되세요!</div>` +
      `<div class="xmas-gift-note">이벤트 한정 카드 1장이 내 보유 카드에 추가되었습니다.</div>` +
      `<div class="modal-actions"><button type="button" class="btn" id="xmas-gift-detail">🃏 카드 상세 보기</button><button type="button" class="btn ghost" id="xmas-gift-close">확인</button></div>` +
    `</div>`, { cls: 'xmas-gift-modal', onMount: (m) => {
      const d = m.querySelector('#xmas-gift-detail'); if (d) d.onclick = () => { try { AU.click(); } catch (e) { } UI.showCardDetail('l_christmas_promise', { curLv: 1 }); };
      const c = m.querySelector('#xmas-gift-close'); if (c) c.onclick = () => { UI.closeModal(); try { if (UI.current === 'lobby' || UI.current === 'profile') UI.refresh(); } catch (e) { } };
    } });
    return got;
  };

  /* ============================================================
     v77: 🌅 2027 신년 이벤트 — 특별 신화 「새해의 여명」 수령 축하 모달
     · 로비 이벤트 배너(#orig-newyear-banner) 클릭 → Core.claimNewyearGift() → 이 모달
     · 이미 받은 뒤 「수령 완료」 칩(#orig-newyear-done)을 누르면 카드 상세를 연다.
     ============================================================ */
  S.openNewyearGift = function (res) {
    const got = res || Core.claimNewyearGift();
    if (!got.ok) {
      if (got.error === 'already') { UI.toast('🌅 새해의 여명은 이미 받았습니다'); }
      return got;
    }
    try { AU.reveal('hero'); } catch (e) { }
    const bigCard = UI.cardEl('l_newyear_dawn', { lv: 1, w: 'clamp(190px, 54vw, 240px)' }).outerHTML;
    UI.modal(`<div class="newyear-gift-celebration" id="newyear-gift-modal" data-newyear-claimed="1">` +
      `<div class="newyear-glow" aria-hidden="true">🌅 ✨ 🎆 ✨ 🌅</div>` +
      `<h3>🌅 2027 새해의 여명!</h3>` +
      `<div class="newyear-gift-sub">특별 신화 카드 <b>「새해의 여명」</b>을 받았습니다</div>` +
      `<div class="newyear-gift-card">${bigCard}</div>` +
      `<div class="newyear-gift-desc">수호 · 등장: 내 크리처 모두 3 회복 · 매 내 턴 시작 시 빛 +1<br>2027년 새해, 복 많이 받으세요!</div>` +
      `<div class="newyear-gift-note">이벤트 한정 카드 1장이 내 보유 카드에 추가되었습니다.</div>` +
      `<div class="modal-actions"><button type="button" class="btn" id="newyear-gift-detail">🃏 카드 상세 보기</button><button type="button" class="btn ghost" id="newyear-gift-close">확인</button></div>` +
    `</div>`, { cls: 'newyear-gift-modal', onMount: (m) => {
      const d = m.querySelector('#newyear-gift-detail'); if (d) d.onclick = () => { try { AU.click(); } catch (e) { } UI.showCardDetail('l_newyear_dawn', { curLv: 1 }); };
      const c = m.querySelector('#newyear-gift-close'); if (c) c.onclick = () => { UI.closeModal(); try { if (UI.current === 'lobby' || UI.current === 'profile') UI.refresh(); } catch (e) { } };
    } });
    return got;
  };

  /* ============================================================
     v34: 📦 데이터 백업 · 복원 (기기 이동) — 프로필 카드 헬퍼
     · Core.exportSaveData() 의 MD34:… 코드/JSON 파일을 다른 기기로 옮겨
       닉네임·레벨·스토리·카드·재화·덱·난이도·GM 잠금 해제 상태를 100% 그대로 복원한다.
     ============================================================ */
  function bkNum(n) { try { return Number(n || 0).toLocaleString('ko-KR'); } catch (e) { return String(n || 0); } }
  function backupSummaryText(sm, gmOn) {
    if (!sm) return '';
    const total = (MD.STORY && MD.STORY.length) ? MD.STORY.length : 30;
    const parts = [
      '👤 ' + (sm.name || '에린의 모험가'),
      'Lv.' + (sm.level || 1) + ' (EXP ' + (sm.exp || 0) + ')',
      '📖 ' + (sm.storyCleared || 0) + '/' + total + '장',
      '🃏 ' + (sm.cardCount || 0) + '종',
      '💰 ' + bkNum(sm.gold) + ' G',
      '💎 ' + bkNum(sm.gems),
      '🎚️ Lv.' + (sm.diffLevel || (MD.STORY_DIFF_DEFAULT || 6))
    ];
    if (gmOn) parts.push('👑 GM ' + (sm.gmAuto ? '자동 ON' : '잠금 해제'));
    return parts.join(' · ');
  }
  function backupSummaryHTML(sm) {
    if (!sm) return '';
    const total = (MD.STORY && MD.STORY.length) ? MD.STORY.length : 30;
    return `<div class="bk-sum-name">👤 ${UI.esc(sm.name || '에린의 모험가')} · <b>Lv.${sm.level || 1}</b> <span>(EXP ${sm.exp || 0})</span></div>` +
      `<div class="bk-sum-grid">` +
        `<span>📖 스토리 <b>${sm.storyCleared || 0}/${total}장</b>${sm.storyHardCleared ? ' · 🔥 최고 난이도 ' + sm.storyHardCleared + '장' : ''}</span>` +
        `<span>🃏 보유 카드 <b>${sm.cardCount || 0}종</b></span>` +
        `<span>💰 <b>${bkNum(sm.gold)} G</b></span>` +
        `<span>💎 <b>${bkNum(sm.gems)}</b> · ✨ ${bkNum(sm.starlight)}</span>` +
        `<span>🎚️ 스토리 난이도 <b>Lv.${sm.diffLevel || 6}</b></span>` +
        `<span>📅 출석 <b>${sm.attendanceDay || 0}일차</b></span>` +
        (sm.gm ? `<span class="bk-gm-on">👑 운영자(GM) 잠금 해제 상태 포함</span>` : '') +
      `</div>`;
  }
  function bkLegacyCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.left = '-9999px'; ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus(); ta.select();
      try { ta.setSelectionRange(0, text.length); } catch (e) { }
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function bkCopyText(text, cb) {
    let settled = false;
    const done = (ok) => { if (settled) return; settled = true; cb(!!ok); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(bkLegacyCopy(text)); });
        setTimeout(function () { done(bkLegacyCopy(text)); }, 1000);
        return;
      }
    } catch (e) { }
    done(bkLegacyCopy(text));
  }
  /* 📥 백업 코드 복원 모달 — 붙여넣기 → 미리보기(요약/검증) → 확인 후 복원 + 새로고침 */
  S.openBackupCodeModal = function (prefill, hint) {
    UI.modal(`<h3>📥 백업 코드 복원</h3>
      <div style="font-size:12px;color:#d9d0c0;line-height:1.55;margin-bottom:8px">모바일에서 <b>📋 백업 코드 복사</b>한 <b>MD34:…</b> 코드(또는 백업 JSON 파일 내용)를 붙여넣으세요. 복원하면 <b>이 기기의 기존 진행도는 백업 내용으로 교체</b>되고 페이지가 새로고침됩니다. (복원 직전 상태는 <b>mdv34_safety_backup</b>에 자동 보관)</div>
      <textarea id="backup-code-input" class="input-dark backup-textarea" rows="4" placeholder="MD34:… 백업 코드를 여기에 붙여넣으세요" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
      <div id="backup-code-hint" class="bk-hint" style="display:${hint ? 'block' : 'none'}">${UI.esc(hint || '')}</div>
      <div id="backup-preview" class="bk-preview">코드를 붙여넣으면 여기에 복원 내용이 표시됩니다.</div>
      <div class="modal-actions">
        <button type="button" class="btn ghost" id="backup-restore-cancel">취소</button>
        <button type="button" class="btn" id="backup-restore-confirm" disabled>복원하고 새로고침</button>
      </div>`, { cls: 'backup-modal', onMount: (m) => {
        const inp = m.querySelector('#backup-code-input');
        const pvEl = m.querySelector('#backup-preview');
        const okBtn = m.querySelector('#backup-restore-confirm');
        const noBtn = m.querySelector('#backup-restore-cancel');
        let lastOk = null, timer = null;
        const emptyText = '코드를 붙여넣으면 여기에 복원 내용이 표시됩니다.';
        const renderPreview = () => {
          const v = inp.value.trim();
          if (!v) { pvEl.className = 'bk-preview'; pvEl.textContent = emptyText; okBtn.disabled = true; lastOk = null; return; }
          const pv = Core.previewSaveData(v);
          if (!pv.ok) { pvEl.className = 'bk-preview bad'; pvEl.innerHTML = '<div class="bk-err">❌ ' + UI.esc(pv.error) + '</div>'; okBtn.disabled = true; lastOk = null; return; }
          lastOk = pv;
          pvEl.className = 'bk-preview good';
          pvEl.innerHTML = '<div class="bk-ok-title">✅ 복원 가능한 백업입니다</div>' + backupSummaryHTML(pv.summary) +
            '<div class="bk-meta">키 ' + pv.keyCount + '개' + (pv.exportedAt ? ' · 백업 시각 ' + UI.esc(new Date(pv.exportedAt).toLocaleString('ko-KR')) : '') + '</div>';
          okBtn.disabled = false;
        };
        const schedulePreview = (ms) => { clearTimeout(timer); timer = setTimeout(renderPreview, ms); };
        inp.addEventListener('input', () => schedulePreview(180));
        inp.addEventListener('paste', () => schedulePreview(30));
        noBtn.onclick = () => UI.closeModal();
        okBtn.onclick = () => {
          if (!lastOk) return;
          okBtn.disabled = true;
          const res = Core.importSaveData(inp.value.trim());
          if (!res.ok) {
            okBtn.disabled = false; lastOk = null;
            pvEl.className = 'bk-preview bad'; pvEl.innerHTML = '<div class="bk-err">❌ ' + UI.esc(res.error) + '</div>';
            UI.toast('❌ ' + res.error, 3200);
            return;
          }
          UI.toast('✅ 복원 완료 — ' + backupSummaryText(res.summary, res.summary.gm) + ' · 새로고침합니다', 3400);
        };
        if (prefill) { inp.value = prefill; renderPreview(); }
      } });
  };
  /* 📂 백업 파일 불러오기 확인 모달 — 파일 선택 → 즉시 검증·요약 확인 → 복원 + 새로고침 */
  S.openBackupFileConfirm = function (fileName, text, pv) {
    UI.modal(`<h3>📂 백업 파일 불러오기</h3>
      <div style="font-size:12px;color:#d9d0c0;line-height:1.55">📄 <b>${UI.esc(fileName)}</b></div>
      <div class="bk-preview good"><div class="bk-ok-title">✅ 복원 가능한 백업입니다</div>${backupSummaryHTML(pv.summary)}<div class="bk-meta">키 ${pv.keyCount}개${pv.exportedAt ? ' · 백업 시각 ' + UI.esc(new Date(pv.exportedAt).toLocaleString('ko-KR')) : ''}</div></div>
      <div style="font-size:11.5px;color:var(--dim);line-height:1.5;margin-top:8px">복원하면 이 기기의 기존 진행도가 백업 내용으로 교체되고 페이지가 새로고침됩니다. (복원 직전 상태는 <b>mdv34_safety_backup</b>에 자동 보관)</div>
      <div class="modal-actions">
        <button type="button" class="btn ghost" id="backup-file-cancel">취소</button>
        <button type="button" class="btn" id="backup-file-confirm">복원하고 새로고침</button>
      </div>`, { cls: 'backup-modal', onMount: (m) => {
        m.querySelector('#backup-file-cancel').onclick = () => UI.closeModal();
        const okBtn = m.querySelector('#backup-file-confirm');
        okBtn.onclick = () => {
          okBtn.disabled = true;
          const res = Core.importSaveData(text);
          if (!res.ok) { okBtn.disabled = false; UI.toast('❌ ' + res.error, 3200); return; }
          UI.toast('✅ 복원 완료 — ' + backupSummaryText(res.summary, res.summary.gm) + ' · 새로고침합니다', 3400);
        };
      } });
  };

  /* ============================================================
     프로필 · 운영자(GM) 탭
     ============================================================ */
  S.renderProfile = function () {
    const el = document.getElementById('screen-profile');
    const lvl = Core.level(), expPct = (Core.me.exp || 0) % 100;
    const st = Core.stats;
    const total = st.wins + st.losses;
    const bossExclTotal = MD.CARDS.filter(c => c.storyOnly && c.rarity === 'boss').length;   /* v19: 👑 보스 한정 12종 동적 카운트 */
    /* 🔒 공개 웹 빌드(window.IS_WEB_BUILD)는 프로필 하단 버전 표시 5회 연속 탭 → 패스프레이즈(SHA-256) 인증으로
       잠금 해제(mdweb_admin_unlocked='1')된 경우에만 운영자(GM) 탭이 열린다.
       피클 앱 내부 본인 전용 미니앱에서는 role === 'owner' 일 때 보인다. */
    const isOwner = Core.isOwner();   /* v23: 관리자 판별 헬퍼로 통일 (공개 웹 = 관리자 잠금 해제 + owner / 미니앱 = owner) */
    /* v35: 👑 원격 서브 관리자 — 관리자 페이지에서 지정되면 전체 GM 권한(owner) */
    const isRemoteSub = !!(Core.isRemoteSubAdmin && Core.isRemoteSubAdmin());
    const isLocalGm = !!(Core.isLocalAdminUnlocked && Core.isLocalAdminUnlocked());
    const curArt = MD.Art.get();
    /* v24: 🎭 영웅 선택 패널 상태 */
    const curHero = Core.heroClassInfo();
    const profDeckCards = Core.activeDeck().cards;
    const curHeroActive = Core.heroClassActive(curHero.id, profDeckCards);
    /* v81: 🎭 장착 중인 영웅 스킨(초상 + 고유 필살기) */
    const curSkin = Core.heroSkinInfo();
    /* v25: ✨ 장착 중인 처치 이펙트 */
    const pKo = Core.koFxInfo(Core.koFxEquipped()) || MD.KO_FX[0];
    /* v26: 📅 31일 출석 현황 · 🎚️ 스토리 난이도(운영자 GM 패널) 현재 값 */
    const attSt = Core.attendanceState();
    const attCan = Core.canClaimAttendance();
    const attComplete = attSt.day >= 31;
    const attNextRw = Core.attendanceReward(attComplete ? 31 : attSt.day + 1);
    const attSummaryTxt = attComplete
      ? '✓ 31/31 완료 — 🃏 도르마무 (출석 한정) 획득!'
      : (attCan
        ? ('출석 가능 — ' + (attSt.day + 1) + '일차 보상: ' + Core.attendanceRewardText(attNextRw))
        : ('오늘 출석 완료 — 내일 ' + (attSt.day + 1) + '일차 보상을 받을 수 있어요'));
    const attPct = Math.round(attSt.day / 31 * 100);
    const gmDiffLv = Core.storyDiffLevel(), gmDiffInf = Core.storyDiffInfo(gmDiffLv);
    /* v30: 🤖 운영자(GM) 전용 자동 전투(오토) 설정 상태 */
    const gmAutoOn = Core.gmAutoBattleEnabled();
    const gmAutoSpeed = Core.gmAutoSpeed();
    /* v94: 🔁 GM 연속 자동 상태 (프로필 GM 패널) */
    const gmContOn = !!(MD.Orig && MD.Orig.AutoContinue && MD.Orig.AutoContinue.isOn());
    /* v34: 📦 데이터 백업 · 복원 (기기 이동) — 현재 이 기기 저장 요약 */
    const bkNow = Core.summarizeSaveData(Core.collectSaveData());
    const bkGmOn = isOwner || bkNow.gm;
    el.innerHTML = subHead('👤 프로필' + (isOwner ? ' · 운영자(GM)' : ''), `닉네임 · 레이팅 · 전적 · 레벨/경험치`) +
      `<div class="sub-body">
        <div class="glass" style="padding:14px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">
          <button type="button" class="profile-avatar-btn" id="prof-avatar-btn" title="프로필 사진 변경" aria-label="프로필 사진 변경">
            <span class="hero-portrait" style="width:72px;height:72px"><img id="prof-avatar-img" src="${Core.avatarUrl()}" data-art-path="${Core.avatarImgPath()}" data-avatar-card="${Core.avatarCardId()}" alt="프로필 사진"></span>
            <span class="avatar-edit-badge">✏️ 사진 변경</span>
          </button>
          <div style="flex:1;min-width:160px">
            <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px">
              <input class="input-dark" id="prof-name" value="${UI.esc(Core.me.name)}" maxlength="16" style="font-weight:800;min-height:40px">
              <button class="btn sm" id="prof-save">저장</button>
            </div>
            ${isRemoteSub ? `<div style="margin-top:5px"><span class="chip gold" id="prof-subadmin-chip" title="관리자 페이지에서 원격으로 지정된 서브 관리자 — 전체 GM 권한" style="font-size:11px;font-weight:800;background:linear-gradient(90deg, rgba(255,200,80,.22), rgba(170,110,255,.25));border-color:rgba(255,215,120,.75);color:#ffe9b0">👑 서브 관리자</span></div>` : ''}
            <div style="font-size:12px;color:var(--dim)">Lv.${lvl} · EXP ${Core.me.exp || 0} · 🏆 레이팅 ${fmt(Core.me.rating)} · ${Core.me.wins}승 ${Core.me.losses}패</div>
            ${Core.hasHiddenTitle() ? `<div class="title-badge" id="prof-title-badge" title="시즌 5 「침묵의 경계」 완주 특별 칭호">${UI.esc(MD.HIDDEN_TITLE)}</div>` : ''}
            ${Core.hasSeason6Title && Core.hasSeason6Title() ? `<div class="title-badge" id="prof-season6-title-badge" title="시즌 6 「균열 너머」 완주 특별 칭호">${UI.esc(MD.SEASON6_TITLE || '👑 균열의 지배자')}</div>` : ''}
            ${(function () { const at = (MD.Orig && MD.Orig.Arena && MD.Orig.Arena.activeTitle) ? MD.Orig.Arena.activeTitle() : null; return at ? `<div class="arena-title-badge t-${at.id}" id="prof-arena-title" title="${UI.esc(at.desc)}">${UI.esc(at.label)} · 주간 아레나 칭호</div>` : ''; })()}
            <div class="hp-bar-wrap" style="height:9px;margin-top:5px"><div class="hp-bar" style="width:${expPct}%;background:linear-gradient(90deg,#9fdcff,#5b8cff)"></div></div>
          </div>
        </div>
        <div class="glass backup-card" id="prof-backup-card" style="padding:14px;display:flex;flex-direction:column;gap:9px;border-color:rgba(140,210,255,.5);background:linear-gradient(180deg, rgba(22,38,66,.92), rgba(10,14,26,.95))">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <b style="font-family:var(--f-head);font-size:18px;color:#ffe9b0">📦 데이터 백업 · 복원 <span style="font-family:var(--f-body);font-weight:600;font-size:11px;color:var(--dim)">(기기 이동)</span></b>
            ${bkGmOn ? '<span class="chip backup-gm-chip" id="prof-backup-gm-chip">👑 GM 모드 포함</span>' : ''}
          </div>
          <div style="font-size:11.5px;color:var(--dim);line-height:1.5">이 기기의 <b style="color:#d9ecff">모든 진행도(레벨·스토리·카드·재화·덱)와 운영자(GM) 모드 설정</b>을 백업해 <b style="color:#d9ecff">다른 기기(태블릿 등)</b>로 그대로 옮깁니다. 백업 코드는 다른 기기의 프로필 → <b>📥 백업 코드 복원</b>에 붙여넣으세요.</div>
          <div class="backup-summary" id="prof-backup-summary">${UI.esc(backupSummaryText(bkNow, bkGmOn))}</div>
          <div class="backup-actions" style="display:grid;grid-template-columns:repeat(2,1fr);gap:7px">
            <button type="button" class="btn sm" id="prof-backup-copy">📋 백업 코드 복사</button>
            <button type="button" class="btn sm" id="prof-backup-file">💾 백업 파일 저장</button>
            <button type="button" class="btn sm blue" id="prof-backup-restore">📥 백업 코드 복원</button>
            <button type="button" class="btn sm blue" id="prof-backup-load">📂 백업 파일 불러오기</button>
          </div>
          <input type="file" id="prof-backup-file-input" accept=".json,.txt,application/json,text/plain" style="display:none" aria-hidden="true">
          <div id="prof-backup-state" class="backup-state">백업 코드는 <b>MD34:…</b> 형식 · 백업 파일은 <b>mabinogi-duel-backup-YYYYMMDD.json</b></div>
        </div>
        <div class="glass" style="padding:14px;display:grid;grid-template-columns:repeat(2,1fr);gap:8px;font-size:12.5px">
          <div><b style="color:#ffe9b0">전체 전적</b><br>${st.wins}승 ${st.losses}패 ${total ? '(' + Math.round(st.wins / total * 100) + '%)' : ''}</div>
          <div><b style="color:#ffe9b0">모드별 승리</b><br>빠른 ${(st.winsByMode || {}).quick || 0} · 스토리 ${(st.winsByMode || {}).story || 0} · 아레나 ${(st.winsByMode || {}).arena || 0} · PvP ${(st.winsByMode || {}).pvp || 0}</div>
          <div><b style="color:#ffe9b0">스토리 진행</b><br>${Core.visibleStoryCleared()}/${Core.visibleStoryTotal()}장 · 🔥 최고 난이도 ${(Core.story.hardCleared || []).length}장 · 👑 보스 한정 ${(Core.story.hardCleared || []).filter(no => Core.visibleBossNos().includes(no)).length}/${Core.visibleBossNos().length} · 아레나 최고 ${Core.arena.best || 0}승</div>
          <div><b style="color:#ffe9b0">수집/플레이</b><br>도감 ${Core.collectionCount()}/${MD.CARDS.length} · 주문 ${st.spells || 0}회 · 레벨업 ${st.levelups || 0}회 · 팩 ${st.packs || 0}개</div>
          <div style="grid-column:1 / -1"><b style="color:#ffe9b0">서버 연결</b> ${Core.server.online ? '<span class="ok">● 연결됨</span>' : '<span class="bad">● 오프라인</span>'} · ${UI.esc(Core.me.uid).slice(0, 12)}… · 역할 <span class="chip">${UI.esc(Core.me.role)}</span></div>
        </div>
        <div class="glass art-style-card" id="prof-artstyle" style="padding:14px">
          <b style="font-family:var(--f-head);font-size:18px;color:#ffe9b0">🎨 카드·배경 화풍</b>
          <div style="font-size:11.5px;color:var(--dim)">이 기기에만 적용되는 개인 설정입니다. 선택 즉시 카드·배경·초상화가 바로 바뀝니다.</div>
          <div class="art-style-opts">
            <button type="button" class="art-opt ${curArt === 'mabinogi' ? 'active' : ''}" data-art-style="mabinogi">
              <span class="ao-thumb"><img src="${MD.Art.urlAs('mabinogi', 'assets/cards/g_knight.webp')}" alt=""></span>
              <span class="ao-txt"><span class="ao-t">✨ 반실사 (원작풍)</span><span class="ao-s">날렵한 원작풍 반실사 TCG 일러스트</span></span>
              <span class="ao-check">✔</span>
            </button>
            <button type="button" class="art-opt ${curArt === 'classic' ? 'active' : ''}" data-art-style="classic">
              <span class="ao-thumb"><img src="${MD.Art.urlAs('classic', 'assets/cards/g_knight.webp')}" alt=""></span>
              <span class="ao-txt"><span class="ao-t">🗡️ 클래식 판타지</span><span class="ao-s">어두운 유화풍 오리지널 아트 (기존 53장)</span></span>
              <span class="ao-check">✔</span>
            </button>
          </div>
        </div>
        <div class="glass hero-class-card" id="prof-hero-card" style="padding:14px;display:flex;flex-direction:column;gap:8px">
          <b style="font-family:var(--f-head);font-size:18px;color:#ffe9b0">🎭 영웅 선택</b>
          <div style="font-size:11.5px;color:var(--dim)">전투에 적용할 영웅 특성입니다. 선택은 이 기기에 저장되며 덱 빌더에서도 바꿀 수 있습니다.</div>
          <div class="hero-class-opts">${MD.HERO_CLASSES.map(h => {
            const on = curHero.id === h.id;
            const act = Core.heroClassActive(h.id, profDeckCards);
            return `<button type="button" class="art-opt hero-opt ${on ? 'active' : ''}" data-hero-class="${h.id}">
              <span class="ao-thumb" style="display:grid;place-items:center;font-size:24px;background:${h.id === 'sage' ? 'linear-gradient(180deg,#3b348c,#181240)' : h.id === 'guardian' ? 'linear-gradient(180deg,#1f6b45,#0c2a1a)' : 'linear-gradient(180deg,#6b5320,#2a1e08)'}">${h.icon}</span>
              <span class="ao-txt"><span class="ao-t">${UI.esc(h.name)} <span style="font-size:11px;color:#c9b8ff">${UI.esc(h.tag)}</span></span><span class="ao-s">${UI.esc(h.desc)}${h.id === 'guardian' && !act ? ' (현재 덱 비활성)' : ''}</span></span>
              <span class="ao-check">✔</span>
            </button>`;
          }).join('')}</div>
          <div class="hero-class-state" id="prof-hero-state">${curHero.icon} <b>${UI.esc(curHero.name)}</b> (${UI.esc(curHero.tag)}) — ${UI.esc(curHero.effect)}${curHero.id === 'guardian' && !curHeroActive ? ' <span class="inactive">⚠ 현재 활성 덱은 다속성이라 발동하지 않습니다.</span>' : ''}</div>
        </div>
        <div class="glass hero-skin-card" id="prof-hero-skin-card" style="padding:14px;display:flex;flex-direction:column;gap:8px">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <b style="font-family:var(--f-head);font-size:18px;color:#ffe9b0">🎭 영웅 스킨 · 고유 스킬</b>
            <span class="chip gold" id="prof-hero-skin-chip" style="font-size:10.5px">${curSkin.icon} ${UI.esc(curSkin.name)} · ⚡ ${UI.esc(curSkin.skill.name)}</span>
          </div>
          <div style="font-size:11.5px;color:var(--dim);line-height:1.5">영웅의 <b>초상과 필살기</b>를 고릅니다. 필살기는 <b>전투 중 내 턴에 1회, 행동을 쓰지 않고</b> 바로 발동합니다. 선택하신 스킨은 로비·전투·아레나 영웅 초상에 그대로 반영됩니다. (이 기기에 저장)</div>
          <div class="hero-skin-opts">${(MD.HERO_SKINS || []).map(s => {
            const on = curSkin.id === s.id;
            return `<button type="button" class="hero-skin-opt${on ? ' active' : ''}" data-hero-skin="${s.id}" aria-pressed="${on ? 'true' : 'false'}" title="${UI.esc(s.name + ' — ⚡ 「' + s.skill.name + '」 ' + s.skill.desc)} (탭해서 장착)">
              <span class="hso-art attr-${s.attr}"><img src="${MD.Art.url(s.img)}" data-art-path="${UI.esc(s.img)}" alt="${UI.esc(s.name)}"><span class="hso-attr">${s.icon} ${UI.esc((MD.ATTRS[s.attr] || {}).name || s.attr)}</span></span>
              <span class="hso-body">
                <span class="hso-name">${s.icon} ${UI.esc(s.name)}${on ? ' <span class="hso-on">✓ 장착 중</span>' : ''}</span>
                <span class="hso-skill">⚡ 「${UI.esc(s.skill.name)}」</span>
                <span class="hso-desc">${UI.esc(s.skill.desc)}</span>
              </span>
              <span class="ao-check">✔</span>
            </button>`;
          }).join('')}</div>
          <div class="hero-skin-state" id="prof-hero-skin-state" data-skin="${curSkin.id}">장착 중: <b>${curSkin.icon} ${UI.esc(curSkin.name)}</b> — ⚡ 「${UI.esc(curSkin.skill.name)}」 ${UI.esc(curSkin.skill.short)} · 매 전투 1회 (행동 소모 0)</div>
        </div>
        <div class="glass audio-card" id="prof-audio-card" style="padding:14px;display:flex;flex-direction:column;gap:10px">
          <div>
            <b style="font-family:var(--f-head);font-size:18px;color:#ffe9b0">🎵 사운드 설정</b>
            <div style="font-size:11.5px;color:var(--dim);line-height:1.5;margin-top:2px">켈틱·판타지 오리지널 BGM과 효과음을 켜고 끄거나 볼륨을 조절합니다. (이 기기에 저장)</div>
          </div>
          ${AU.audioCardHTML ? AU.audioCardHTML('prof-audio') : ''}
        </div>
        ${MD.BattleFX ? `<div class="glass" id="prof-scene-card" style="padding:14px;display:flex;align-items:center;gap:12px">
          <div style="flex:1;min-width:0">
            <b style="font-family:var(--f-head);font-size:18px;color:#ffe9b0">⚔️ 전투 장면 연출</b>
            <div style="font-size:11.5px;color:var(--dim);line-height:1.5;margin-top:2px">켜면 공격할 때 <b>카드가 충돌하는 클로즈업 컷인</b>이 재생됩니다. 끄면 컷인 없이 빠르게 진행됩니다. (이 기기에 저장 · 전투 상단 바에서도 전환)</div>
          </div>
          ${MD.BattleFX.profileSwitchHTML('prof-scene-toggle')}
        </div>` : ''}
        <div class="glass ko-fx-prof-card" id="prof-ko-fx" style="padding:14px;display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          <div style="width:48px;height:48px;border-radius:12px;display:grid;place-items:center;font-size:24px;flex:0 0 auto;background:radial-gradient(circle at 34% 28%, #fff, ${pKo.colors[0]} 35%, ${pKo.colors[1]} 70%, ${pKo.colors[2]});box-shadow:0 0 14px ${pKo.colors[1]}">${pKo.icon}</div>
          <div style="flex:1;min-width:150px">
            <b style="font-family:var(--f-head);font-size:18px;color:#ffe9b0">✨ 처치 이펙트</b>
            <div id="prof-ko-fx-state" style="font-size:12px;color:var(--dim);line-height:1.5;margin-top:2px">현재 장착: <b style="color:#ffe9b0">${pKo.icon} ${UI.esc(pKo.name)}</b> — ${UI.esc(pKo.desc)}</div>
          </div>
          <button type="button" class="btn sm" id="prof-ko-fx-shop">🛒 상점에서 바꾸기</button>
        </div>
        <div class="glass att-prof-card" id="prof-att-card" style="padding:14px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;border-color:rgba(226,182,255,.45)">
          <div class="att-prof-thumb"><img src="${MD.Art.cardUrl('s_dormammu')}" alt="도르마무"></div>
          <div style="flex:1;min-width:150px">
            <b style="font-family:var(--f-head);font-size:18px;color:#ffe9b0">📅 31일 출석 보상 ${attComplete ? '<span class="chip gold" id="prof-att-complete">✓ 31/31 완료</span>' : ''}</b>
            <div id="prof-att-state" style="font-size:12px;color:var(--dim);line-height:1.5;margin-top:2px">${UI.esc(attSummaryTxt)}</div>
            <div class="hp-bar-wrap att-bar" style="height:7px;margin-top:5px"><div class="hp-bar" style="width:${attPct}%"></div></div>
            <div id="prof-att-day" data-att-day="${attSt.day}" style="font-size:11px;color:var(--dim);margin-top:3px">${attSt.day}/31일 · 31일차 최종 보상 <b style="color:#ffd76a">🃏 도르마무</b></div>
          </div>
          <button type="button" class="btn sm" id="prof-att-open">📅 출석 보러 가기</button>
        </div>
        ${isOwner ? `<div class="glass" style="padding:14px;display:flex;flex-direction:column;gap:8px;border-color:rgba(200,140,255,.6);background:linear-gradient(180deg, rgba(52,30,80,.92), rgba(14,12,28,.95))">
          <b style="font-family:var(--f-head);font-size:19px;color:#e0b3ff">👑 운영자(GM) 탭 <span style="font-family:var(--f-body);font-weight:600;font-size:11px;color:var(--dim)">${isRemoteSub && !isLocalGm ? '— 원격 서브 관리자 · 전체 GM 권한' : '— 관리자 잠금 해제 전용'}</span></b>
          ${isRemoteSub ? `<span class="chip gold" id="gm-subadmin-badge" style="align-self:flex-start;font-size:11px;font-weight:800;background:linear-gradient(90deg, rgba(255,200,80,.22), rgba(170,110,255,.25));border-color:rgba(255,215,120,.75);color:#ffe9b0">👑 서브 관리자 <span style="font-weight:600;color:#e8dcff">— 원격 지정 · 전체 GM 권한 ON</span></span>` : ''}
          <div style="font-size:11.5px;color:var(--dim)">테스트·밸런스 확인용 도구입니다. 아래 지급은 이 계정의 로컬 지갑/보유 카드에만 적용됩니다.</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn sm" id="gm-gold">💰 +1,000 골드</button>
            <button class="btn sm" id="gm-gems">💎 +100 보석</button>
            <button class="btn sm" id="gm-star">✨ +500 별빛</button>
            <button class="btn sm blue" id="gm-packN">📦 기본 팩 지급</button>
            <button class="btn sm blue" id="gm-packP">🌟 프리미엄 팩 지급</button>
            <button class="btn sm blue" id="gm-packR">👑 황실 전설 팩 지급</button>
            <button class="btn sm red" id="gm-unlock">🃏 전체 카드 해금(1장씩)</button>
            <button class="btn sm" id="gm-prim">✦ 태초 5종 해금</button>
            <button class="btn sm" id="gm-boss" style="border-color:rgba(255,120,140,.6);color:#ffd0d8">👑 보스 한정 ${bossExclTotal}종 해금 (GM 테스트)</button>
            <button class="btn sm ghost" id="gm-att-reset" title="출석 기록을 0일차로 초기화 (GM 테스트)">📅 출석 초기화</button>
            <button class="btn sm ghost" id="gm-att-plus" title="날짜 제약 없이 다음 일차 출석 보상을 지급 (GM 테스트)">📅 +1일 테스트</button>
          </div>
          <div class="gm-diff-panel" id="gm-diff-panel" style="margin-top:4px;padding:12px;border-radius:12px;background:rgba(120,180,255,.07);border:1px solid rgba(140,190,255,.35);display:flex;flex-direction:column;gap:8px">
            <b style="font-family:var(--f-head);font-size:16px;color:#bfe0ff">🎚️ 스토리 난이도 조절 (1~10단계)</b>
            <div style="font-size:11.5px;color:var(--dim);line-height:1.5">스토리 보스 HP에 적용되는 배율을 실시간으로 조절합니다. 즉시 저장(<code>md_story_diff_level</code>)되며 스토리 목록·모달·전투 시작 HP에 바로 반영됩니다. <b>기본값 6단계(×1.12)</b>.</div>
            <div style="display:flex;align-items:center;gap:10px">
              <input type="range" id="gm-diff-range" min="1" max="10" step="1" value="${gmDiffLv}" aria-label="스토리 난이도 단계" style="flex:1;min-width:0;accent-color:#8fc7ff;height:30px">
              <b id="gm-diff-num" style="font-family:var(--f-num);font-size:17px;color:#dff0ff;min-width:46px;text-align:right">Lv.${gmDiffLv}</b>
              <span class="chip" id="gm-diff-mult" style="color:#bfe0ff">×${gmDiffInf.mult.toFixed(2)}</span>
            </div>
            <div id="gm-diff-desc" data-diff-level="${gmDiffLv}" style="font-size:12px;color:#d9e6f5;line-height:1.45">${gmDiffLv}단계 — ${UI.esc(gmDiffInf.name)} · ${UI.esc(gmDiffInf.desc)} · 보스 HP = 기본 HP × ${gmDiffInf.mult.toFixed(2)}</div>
            <div><button type="button" class="btn sm ghost" id="gm-diff-reset">↩ 기본값(6단계) 복귀</button></div>
          </div>
          <div class="gm-auto-panel" id="gm-auto-panel" style="margin-top:4px;padding:12px;border-radius:12px;background:rgba(90,230,160,.07);border:1px solid rgba(120,240,180,.4);display:flex;flex-direction:column;gap:8px">
            <div style="display:flex;align-items:center;gap:12px">
              <div style="flex:1;min-width:0">
                <b style="font-family:var(--f-head);font-size:16px;color:#bdf5d2">🤖 자동 전투 <span style="font-family:var(--f-body);font-weight:600;font-size:11px;color:var(--dim)">(내 덱 AI 오토)</span></b>
                <div style="font-size:11.5px;color:var(--dim);line-height:1.5;margin-top:2px">켜면 내 턴이 오면 AI가 <b>내 실제 덱·손패·자원·영웅 특성</b>에 맞춰 대신 플레이합니다. 전투 규칙·보상·스토리·덱·재화는 그대로이며, 전투 상단의 <b>🤖 자동</b> 버튼으로 도중에도 켜고 끌 수 있습니다. (관리자 전용)</div>
              </div>
              <button type="button" id="gm-auto-toggle" class="scene-switch gm-auto-switch ${gmAutoOn ? 'on' : ''}" data-gm-auto-toggle role="switch" aria-checked="${gmAutoOn ? 'true' : 'false'}" aria-label="자동 전투 ${gmAutoOn ? '켜짐' : '꺼짐'}"><i class="knob"></i></button>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <span style="font-size:11.5px;font-weight:800;color:#bdf5d2">⏩ 진행 속도</span>
              <button type="button" class="btn sm ${gmAutoSpeed === 1 ? '' : 'ghost'}" id="gm-auto-speed-1" data-gm-auto-speed="1" aria-pressed="${gmAutoSpeed === 1 ? 'true' : 'false'}">1× 기본</button>
              <button type="button" class="btn sm ${gmAutoSpeed === 2 ? '' : 'ghost'}" id="gm-auto-speed-2" data-gm-auto-speed="2" aria-pressed="${gmAutoSpeed === 2 ? 'true' : 'false'}">2× 빠르게</button>
              <span id="gm-auto-speed-state" data-gm-auto-speed="${gmAutoSpeed}" style="font-size:11px;color:var(--dim)">현재 ${gmAutoSpeed}× — 전투 진행 딜레이만 조절</span>
            </div>
            <div id="gm-auto-state" data-gm-auto-on="${gmAutoOn ? '1' : '0'}" style="font-size:11px;color:${gmAutoOn ? '#9df0b8' : 'var(--dim)'}">${gmAutoOn ? '● 현재 ON — 다음 전투(빠른 대전·스토리·아레나)에서 내 턴을 AI가 대신 플레이합니다.' : '○ 현재 OFF — 수동 조작입니다.'}</div>
            <div id="gm-auto-continue-panel" data-on="${gmContOn ? '1' : '0'}" style="display:flex;align-items:center;gap:12px;border-top:1px dashed rgba(120,240,180,.35);padding-top:8px">
              <div style="flex:1;min-width:0">
                <b style="font-family:var(--f-head);font-size:15px;color:#bdf5d2">🔁 연속 자동 <span style="font-family:var(--f-body);font-weight:600;font-size:11px;color:var(--dim)">(승리 시 다음 단계 자동 진행 · 전체 PvE)</span></b>
                <div style="font-size:11.5px;color:var(--dim);line-height:1.5;margin-top:2px">🗼 무한의 탑 다음 층 · ⚔️ 원정 유물 자동 선택→다음 전 · 🏆 제약 챌린지 다음 단계 · 👹 거대 보스 다시 도전 · G1~G6(⚔️ G3 · ✨ G4 포함)·클래식 스토리 다음 화 · ⚡ 빠른 대전(렌탈) · 🏆 아레나 5종(뉴비·루키·베테랑·드래프트·PvP 고스트 AI)·클래식·특훈 · 🎲 랜덤 드래프트 · 📅 오늘의 미션에서 승리 시 약 <b>1.5초 카운트다운</b> 후 다음 단계를 자동 진행합니다. 아레나는 <b>패배해도 1.8초 후 자동 재도전</b>(GM ∞ 무제한 · 잔여 횟수·스태미나가 없으면 정지)하며, 다른 모드는 패배·완주·횟수 소진 시 정지합니다. 결과창·전투 상단의 <b>⏸ 자동 정지</b>로 언제든 즉시 멈출 수 있습니다. <b>사람과의 PvP(친구 대전·소울링크)는 제외</b>됩니다. (GM 자동 전투 ON일 때 함께 동작 · 관리자 전용)</div>
              </div>
              <button type="button" id="gm-auto-continue-toggle" class="scene-switch gm-auto-switch ${gmContOn ? 'on' : ''}" data-gm-cont-toggle role="switch" aria-checked="${gmContOn ? 'true' : 'false'}" aria-label="연속 자동 ${gmContOn ? '켜짐' : '꺼짐'}"><i class="knob"></i></button>
            </div>
            <div id="gm-auto-continue-state" data-gm-cont-on="${gmContOn ? '1' : '0'}" data-modes="tower,expedition,challenge,raid,g1,g2,g3,g4,g34,g5,g6,classic,quick,arena,arena-classic,arena-training,draft,daily" style="font-size:11px;color:${gmContOn ? '#9df0b8' : 'var(--dim)'}">${gmContOn ? '● 현재 ON — 무한의 탑·원정·제약 챌린지·거대 보스·G1~G6·클래식 스토리·빠른 대전·아레나·드래프트·오늘의 미션·특훈에서 승리 시 다음 단계로 자동 진행합니다. (아레나 패배 후 자동 재도전 · 사람과의 PvP 제외)' : '○ 현재 OFF — 승리 결과 화면에서 멈춥니다.'}</div>
          </div>
          ${window.IS_WEB_BUILD ? `<div id="gm-gift-gen" style="margin-top:4px;padding:12px;border-radius:12px;background:rgba(255,220,140,.07);border:1px solid rgba(255,220,140,.3);display:flex;flex-direction:column;gap:8px">
            <b style="font-family:var(--f-head);font-size:16px;color:#ffe9b0">🎁 선물 코드·링크 자동 생성기</b>
            <div style="font-size:11.5px;color:var(--dim);line-height:1.5">버튼을 누를 때마다 <b>새 고유 코드</b>가 만들어집니다. 같은 코드는 기기당 1회만 수령되고, 새로 만들면 이전에 받은 친구도 새 코드로 다시 받을 수 있어요.</div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">
              <label style="display:flex;flex-direction:column;gap:4px;font-size:11px;font-weight:700;color:#ffe9b0">💰 골드
                <input id="gm-gift-gold" class="input-dark" type="text" inputmode="numeric" autocomplete="off" value="10000" style="min-height:38px;padding:7px 8px;font-size:13px;text-align:right">
              </label>
              <label style="display:flex;flex-direction:column;gap:4px;font-size:11px;font-weight:700;color:#ffe9b0">💎 다이아
                <input id="gm-gift-gems" class="input-dark" type="text" inputmode="numeric" autocomplete="off" value="10000" style="min-height:38px;padding:7px 8px;font-size:13px;text-align:right">
              </label>
              <label style="display:flex;flex-direction:column;gap:4px;font-size:11px;font-weight:700;color:#ffe9b0">✨ 별빛
                <input id="gm-gift-star" class="input-dark" type="text" inputmode="numeric" autocomplete="off" value="0" style="min-height:38px;padding:7px 8px;font-size:13px;text-align:right">
              </label>
            </div>
            <button class="btn" id="gm-gift-create" type="button" style="width:100%">🎁 새 선물 코드·링크 생성</button>
            <div id="gm-gift-result" style="display:none;flex-direction:column;gap:6px">
              <label style="display:flex;flex-direction:column;gap:4px;font-size:11px;font-weight:700;color:#ffe9b0">🔗 전체 선물 링크
                <div style="display:flex;gap:6px">
                  <input id="gm-gift-link" class="input-dark" type="text" readonly value="" style="flex:1;min-width:0;min-height:36px;padding:7px 8px;font-size:11px;letter-spacing:0;user-select:all;-webkit-user-select:all">
                  <button class="btn sm" id="gm-gift-copy-link" type="button" style="white-space:nowrap">📋 링크 복사</button>
                </div>
              </label>
              <label style="display:flex;flex-direction:column;gap:4px;font-size:11px;font-weight:700;color:#ffe9b0">🎟️ 짧은 쿠폰 코드
                <div style="display:flex;gap:6px">
                  <input id="gm-gift-code" class="input-dark" type="text" readonly value="" style="flex:1;min-width:0;min-height:36px;padding:7px 8px;font-size:11px;letter-spacing:0;user-select:all;-webkit-user-select:all">
                  <button class="btn sm" id="gm-gift-copy-code" type="button" style="white-space:nowrap">📋 코드 복사</button>
                </div>
              </label>
            </div>
            <div id="gm-gift-history-wrap" style="display:none;flex-direction:column;gap:4px">
              <div style="font-size:11px;font-weight:700;color:#ffe9b0">🕘 최근 생성 이력 (최대 3건)</div>
              <div id="gm-gift-history" style="display:flex;flex-direction:column;gap:4px"></div>
            </div>
          </div>` : ''}
          ${window.IS_WEB_BUILD ? `<button class="btn sm ghost" id="gm-web-logout" style="align-self:flex-start">🚪 로그아웃 (일반 모드로 돌아가기)</button>` : ''}
        </div>` : ''}
        ${window.IS_WEB_BUILD ? `<div class="glass" id="prof-coupon-card" style="padding:14px;display:flex;flex-direction:column;gap:8px;border-color:rgba(255,220,140,.35)">
          <b style="font-family:var(--f-head);font-size:17px;color:#ffe9b0">🎟️ 선물 코드 받기</b>
          <div style="font-size:11.5px;color:var(--dim);line-height:1.5">카카오톡 등으로 받은 선물 코드(<b>MDG-…</b> 또는 <b>friend10k</b>)를 붙여넣고 <b>선물 받기</b>를 누르세요.</div>
          <div style="display:flex;gap:6px">
            <input id="prof-coupon-input" class="input-dark" type="text" placeholder="선물 코드를 붙여넣으세요" autocomplete="off" autocapitalize="off" spellcheck="false" style="flex:1;min-width:0;min-height:42px;letter-spacing:0;user-select:all;-webkit-user-select:all">
            <button class="btn" id="prof-coupon-redeem" type="button" style="white-space:nowrap">선물 받기</button>
          </div>
        </div>` : ''}
        <div class="prof-footer" id="prof-version">Erin Arena · ${window.IS_WEB_BUILD ? 'web v111' : 'app v111'}</div>
      </div>`;
    bindBack(el);
    /* v21: 프로필 사진(아바타) 변경 — 상단 원형 초상화를 탭하면 보유 카드 일러스트 선택 모달이 열린다 */
    const profAvatarBtn = el.querySelector('#prof-avatar-btn');
    if (profAvatarBtn) profAvatarBtn.onclick = () => { try { AU.click(); } catch (e) { } S.openAvatarPicker(); };
    /* v34: 📦 데이터 백업 · 복원 (기기 이동) — 일반 유저·GM 모두 사용 가능 */
    const bkCopyBtn = el.querySelector('#prof-backup-copy');
    if (bkCopyBtn) bkCopyBtn.onclick = () => {
      try { AU.click(); } catch (e) { }
      const exp = Core.exportSaveData();
      const stEl = el.querySelector('#prof-backup-state');
      if (stEl) stEl.textContent = '📋 백업 코드 복사됨 · 키 ' + exp.keyCount + '개 · 다른 기기의 📥 백업 코드 복원에 붙여넣으세요';
      bkCopyText(exp.code, (ok) => {
        if (ok) { UI.toast('📋 백업 코드 복사 완료 — ' + backupSummaryText(exp.summary, Core.isOwner() || exp.summary.gm) + ' (키 ' + exp.keyCount + '개)', 3400); return; }
        UI.toast('⚠️ 자동 복사가 막혀 코드를 화면에 표시합니다 — 길게 눌러 복사하세요', 3200);
        S.openBackupCodeModal(exp.code, '⚠️ 클립보드 자동 복사가 막혀 있어요. 위 코드를 길게 눌러 전체 선택·복사한 뒤 다른 기기의 📥 백업 코드 복원에 붙여넣으세요.');
      });
    };
    const bkFileBtn = el.querySelector('#prof-backup-file');
    if (bkFileBtn) bkFileBtn.onclick = () => {
      try { AU.click(); } catch (e) { }
      const exp = Core.exportSaveData();
      try {
        const blob = new Blob([exp.json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = exp.fileName; a.style.display = 'none';
        document.body.appendChild(a); a.click();
        setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) { } try { a.remove(); } catch (e) { } }, 1500);
        const stEl = el.querySelector('#prof-backup-state');
        if (stEl) stEl.textContent = '💾 저장된 백업 파일: ' + exp.fileName + ' · 키 ' + exp.keyCount + '개';
        UI.toast('💾 백업 파일 저장 — ' + exp.fileName + ' (키 ' + exp.keyCount + '개)', 3200);
      } catch (e) { UI.toast('백업 파일을 저장하지 못했습니다: ' + (e && e.message ? e.message : e)); }
    };
    const bkRestoreBtn = el.querySelector('#prof-backup-restore');
    if (bkRestoreBtn) bkRestoreBtn.onclick = () => { try { AU.click(); } catch (e) { } S.openBackupCodeModal(); };
    const bkLoadBtn = el.querySelector('#prof-backup-load');
    const bkFileInput = el.querySelector('#prof-backup-file-input');
    if (bkLoadBtn && bkFileInput) {
      bkLoadBtn.onclick = () => { try { AU.click(); } catch (e) { } try { bkFileInput.value = ''; } catch (e) { } bkFileInput.click(); };
      bkFileInput.onchange = () => {
        const f = bkFileInput.files && bkFileInput.files[0];
        if (!f) return;
        if (f.size > 2 * 1024 * 1024) { UI.toast('백업 파일이 너무 큽니다 (2MB 이하만 가능)'); return; }
        const reader = new FileReader();
        reader.onload = () => {
          const text = String(reader.result || '');
          const pv = Core.previewSaveData(text);
          if (!pv.ok) { UI.toast('❌ ' + pv.error, 3400); return; }
          S.openBackupFileConfirm(f.name || 'backup.json', text, pv);
        };
        reader.onerror = () => UI.toast('❌ 백업 파일을 읽지 못했습니다');
        reader.readAsText(f, 'utf-8');
      };
    }
    /* v18: 프로필 사운드 설정 (BGM/SFX 슬라이드 토글 · 볼륨 슬라이더) */
    if (AU.bindControls) AU.bindControls(el);
    /* v25: ✨ 처치 이펙트 상점 바로가기 */
    const profKoBtn = el.querySelector('#prof-ko-fx-shop');
    if (profKoBtn) profKoBtn.onclick = () => {
      try { AU.click(); } catch (e) { }
      if (S.setShopTab) S.setShopTab('tools');
      UI.show('shop');
      setTimeout(() => { try { const sec = document.getElementById('ko-fx-section'); if (sec && sec.scrollIntoView) sec.scrollIntoView({ block: 'center' }); } catch (e) { } }, 80);
    };
    /* v26: 📅 출석 보러 가기 */
    const profAttBtn = el.querySelector('#prof-att-open');
    if (profAttBtn) profAttBtn.onclick = () => { try { AU.click(); } catch (e) { } S.openAttendance(); };
    el.querySelectorAll('[data-art-style]').forEach(b => {
      b.onclick = () => {
        const st = MD.Art.set(b.dataset.artStyle);
        UI.toast(st === 'classic' ? '🗡️ 클래식 판타지 화풍으로 바꿨습니다' : '✨ 반실사(원작풍) 화풍으로 바꿨습니다');
      };
    });
    /* v24: 🎭 영웅 선택 — 클릭 즉시 md_hero_class 저장 + 패널/토스트 갱신 */
    el.querySelectorAll('[data-hero-class]').forEach(b => {
      b.onclick = () => {
        const id = Core.setHeroClass(b.dataset.heroClass);
        const inf = Core.heroClassInfo(id);
        try { AU.click(); } catch (e) { }
        UI.toast('🎭 영웅 특성: ' + inf.icon + ' ' + inf.name + ' (' + inf.tag + ') — ' + inf.desc, 3000);
        S.renderProfile();
      };
    });
    /* v81: 🎭 영웅 스킨 · 고유 스킬 — 1탭 장착(md_hero_skin) · 스크롤 위치 유지하며 패널 갱신 */
    el.querySelectorAll('[data-hero-skin]').forEach(b => {
      b.onclick = () => {
        const scEl = document.getElementById('screen-profile');
        const scTop = scEl ? scEl.scrollTop : 0;
        const id = Core.setHeroSkin(b.dataset.heroSkin);
        const inf = Core.heroSkinInfo(id);
        try { AU.click(); } catch (e) { }
        UI.toast('🎭 영웅 스킨: ' + inf.icon + ' ' + inf.name + ' — ⚡ 「' + inf.skill.name + '」 ' + inf.skill.short, 3200);
        S.renderProfile();
        const ne = document.getElementById('screen-profile');
        if (ne) {
          ne.scrollTop = scTop;
          const card = ne.querySelector('#prof-hero-skin-card');
          if (card && card.scrollIntoView) { try { card.scrollIntoView({ block: 'center' }); } catch (e2) { } }
        }
      };
    });
    /* v17: 전투 장면 연출 슬라이드 토글 — 전투 상단 바 토글과 localStorage('md_battle_scene') 로 실시간 동기화 */
    const profSceneSw = el.querySelector('#prof-scene-toggle');
    if (profSceneSw && MD.BattleFX) profSceneSw.onclick = () => {
      const on = MD.BattleFX.toggle();
      try { AU.click(); } catch (e) { }
      UI.toast(on ? '⚔️ 전투 장면 연출 ON' : '⏩ 전투 장면 연출 OFF — 전투가 빠르게 진행됩니다');
    };
    el.querySelector('#prof-save').onclick = async () => {
      const v = el.querySelector('#prof-name').value.trim().slice(0, 16) || '모험가';
      Core.me.name = v;
      try { localStorage.setItem(NICK_SET_KEY, '1'); } catch (e) { }
      /* v20: 프로필에서 닉네임을 바꾸면 웹 빌드 UsageLogs 행도 바로 갱신 */
      try { if (MD.Stats && MD.Stats.identify) MD.Stats.identify(); } catch (e) { }
      const ok = await Core.pushProfile(); UI.toast(ok ? '프로필을 저장했습니다' : '로컬에 저장했습니다 (서버 오프라인)'); S.renderProfile();
    };
    if (isOwner) {
      const g = (id, fn) => { const b = el.querySelector(id); if (b) b.onclick = fn; };
      g('#gm-gold', () => { Core.addGold(1000); UI.toast('💰 +1,000 골드 지급'); });
      g('#gm-gems', () => { Core.addGems(100); UI.toast('💎 +100 지급'); S.renderProfile(); });
      g('#gm-star', () => { Core.addStarlight(500); UI.toast('✨ +500 별빛 지급'); S.renderProfile(); });
      g('#gm-packN', () => { const contents = Core.grantPackCards(Core.rollPack('normal')); Packs.open(contents, { pack: MD.PACK_BY_ID.normal, title: 'GM 지급 — 기본 부스터 팩', onDone: () => S.renderProfile() }); });
      g('#gm-packP', () => { const contents = Core.grantPackCards(Core.rollPack('premium')); Packs.open(contents, { pack: MD.PACK_BY_ID.premium, title: 'GM 지급 — 프리미엄 팩', onDone: () => S.renderProfile() }); });
      g('#gm-packR', () => { const contents = Core.grantPackCards(Core.rollPack('royal')); Packs.open(contents, { pack: MD.PACK_BY_ID.royal, title: 'GM 지급 — 황실 전설 확정 팩', onDone: () => S.renderProfile() }); });
      g('#gm-unlock', async () => { const ok = await UI.confirm('전체 카드 해금', '일반 카드를 모두 1장씩 보유하게 합니다. (👑 보스 한정 ' + bossExclTotal + '종과 ⚗️ 공방 전용 10종은 제외 — 별도 버튼 또는 스토리 최고 난이도 격파 · 공방 합성/진화로만)', '해금'); if (!ok) return; MD.CARDS.forEach(c => { if (!c.storyOnly && c.rarity !== 'boss' && !c.attendanceOnly && !c.forgeOnly && !c.eventOnly && !c.arenaOnly && !c.endgameOnly && !Core.owned[c.id]) Core.owned[c.id] = 1; }); Core.saveOwned(); UI.toast('🃏 ' + MD.CARDS.filter(c => !c.storyOnly && c.rarity !== 'boss' && !c.attendanceOnly && !c.forgeOnly && !c.eventOnly && !c.arenaOnly && !c.endgameOnly).length + '종 전체 해금 완료! (👑 보스 한정 ' + bossExclTotal + '종 · 📅 출석 한정 도르마무 · ⚗️ 공방 전용 10종 · 🏆 아레나 한정 1종 · 🏆 내 덱 도전 한정 4종 제외)'); S.renderProfile(); });
      g('#gm-prim', () => { const prims = MD.CARDS.filter(c => c.rarity === 'primordial' && !c.forgeOnly); prims.forEach(c => { if (!Core.owned[c.id]) Core.owned[c.id] = 1; }); Core.saveOwned(); AU.reveal('primordial'); UI.toast('✦ 태초 카드 ' + prims.length + '종을 지급했습니다'); S.renderProfile(); });
      g('#gm-boss', async () => { const ok = await UI.confirm('👑 보스 한정 ' + bossExclTotal + '종 해금 (GM 테스트)', '일반 유저는 스토리 🔥 최고 난이도 보스 격파로만 얻습니다. GM 테스트용으로만 지급합니다.', '지급'); if (!ok) return; MD.CARDS.filter(c => c.storyOnly && c.rarity === 'boss').forEach(c => { if (!Core.owned[c.id]) Core.owned[c.id] = 1; }); Core.saveOwned(); AU.reveal('hero'); UI.toast('👑 보스 한정 카드 ' + bossExclTotal + '종을 지급했습니다 (GM 테스트 전용)'); S.renderProfile(); });
      g('#gm-web-logout', async () => {
        /* v35: 원격 서브 관리자는 관리자 페이지에서만 해제할 수 있다 — 이 기기 로그아웃으로 꺼지지 않음 */
        if (isRemoteSub && !isLocalGm) { UI.toast('👑 서브 관리자 권한은 관리자 페이지에서 해제할 수 있습니다', 3000); return; }
        /* v30: GM 로그아웃 시 자동 전투도 안전하게 끄고 저장값을 '0' 으로 되돌린다 */
        try { Core.setGmAutoBattle(false); } catch (e) { }
        if (window.MDWeb && window.MDWeb.admin) window.MDWeb.admin.lock();
        if (!isRemoteSub) Core.me.role = 'member';
        try { await Core.syncMe(); } catch (e) { }
        UI.toast('일반 모드로 돌아왔습니다');
        S.renderProfile();
      });
      /* v30: 🤖 자동 전투 ON/OFF + 1× / 2× 속도 토글 (관리자 전용) */
      g('#gm-auto-toggle', () => {
        const on = Core.setGmAutoBattle(!Core.gmAutoBattleEnabled());
        try { AU.click(); } catch (e) { }
        UI.toast(on ? '🤖 자동 전투 ON — 이제 내 턴을 AI가 대신 플레이합니다' : '⏸ 자동 전투 OFF — 수동 조작으로 돌아왔습니다', 2800);
        S.renderProfile();
      });
      /* v94: 🔁 연속 자동 ON/OFF (GM 전용 — 켜면 GM 자동 전투도 함께 ON) */
      g('#gm-auto-continue-toggle', () => {
        const AC = MD.Orig && MD.Orig.AutoContinue; if (!AC) return;
        const on = AC.toggle();
        try { AU.click(); } catch (e) { }
        UI.toast(on ? '🔁 연속 자동 ON — 전체 PvE 모드에서 승리 시 다음 단계로 자동 진행합니다 (아레나 패배 후 자동 재도전 · 사람과의 PvP 제외)' : '⏸ 연속 자동 정지 — 예약된 자동 진행을 취소했습니다', 2800);
        S.renderProfile();
      });
      g('#gm-auto-speed-1', () => { Core.setGmAutoSpeed(1); try { AU.click(); } catch (e) { } UI.toast('⏩ 자동 전투 속도 1× (기본)'); S.renderProfile(); });
      g('#gm-auto-speed-2', () => { Core.setGmAutoSpeed(2); try { AU.click(); } catch (e) { } UI.toast('⏩ 자동 전투 속도 2× — 전투 진행 딜레이가 절반으로 빨라집니다'); S.renderProfile(); });
      /* v26: 📅 출석 초기화 / +1일 테스트 (GM 전용) */
      g('#gm-att-reset', () => { Core.resetAttendance(); UI.toast('📅 출석 기록을 0일차로 초기화했습니다 (GM 테스트)'); S.renderProfile(); });
      g('#gm-att-plus', () => { const r = Core.attendanceAdvanceTest(); if (!r.ok) { UI.toast('이미 31일 출석을 완료했습니다'); return; } const cardMsg = (r.got && r.got.card) ? ' · 🃏 도르마무 획득!' : ''; UI.toast('📅 +1일 테스트 — ' + r.day + '일차 보상 지급: ' + Core.attendanceRewardText(r.reward) + cardMsg, 3400); if (r.got && r.got.card) { try { AU.reveal('mythic'); } catch (e) { } } S.renderProfile(); });
      /* v26: 🎚️ 스토리 난이도 1~10단계 슬라이더 — 즉시 저장 + 라벨/배율 실시간 갱신 */
      const diffRange = el.querySelector('#gm-diff-range');
      if (diffRange) {
        const applyDiffUI = (lv) => {
          const inf = MD.storyDiffInfo(lv);
          const num = el.querySelector('#gm-diff-num'); if (num) num.textContent = 'Lv.' + lv;
          const mult = el.querySelector('#gm-diff-mult'); if (mult) mult.textContent = '×' + inf.mult.toFixed(2);
          const desc = el.querySelector('#gm-diff-desc');
          if (desc) { desc.textContent = lv + '단계 — ' + inf.name + ' · ' + inf.desc + ' · 보스 HP = 기본 HP × ' + inf.mult.toFixed(2); desc.setAttribute('data-diff-level', String(lv)); }
          diffRange.value = String(lv);
        };
        const onDiffInput = () => {
          const lv = Core.setStoryDiffLevel(Number(diffRange.value));
          applyDiffUI(lv);
          try { AU.click(); } catch (e) { }
        };
        diffRange.oninput = onDiffInput;
        diffRange.onchange = onDiffInput;
        const diffReset = el.querySelector('#gm-diff-reset');
        if (diffReset) diffReset.onclick = () => {
          const lv = Core.setStoryDiffLevel(MD.STORY_DIFF_DEFAULT || 6);
          applyDiffUI(lv);
          UI.toast('🎚️ 스토리 난이도를 기본값(' + lv + '단계 ×' + Core.storyDiffMult().toFixed(2) + ')으로 되돌렸습니다');
        };
      }
      g('#gm-stats', async () => {
        let srv = {};
        try { srv = await Core.api('gm/stats', 'GET'); } catch (e) { srv = { error: e.message }; }
        const byRar = Object.keys(MD.RARITY).map(r => { const arr = MD.CARDS.filter(c => c.rarity === r); const avgC = (arr.reduce((s, c) => s + c.lv[0].cost, 0) / arr.length).toFixed(1); const avgA = (arr.filter(c => c.type === 'creature').reduce((s, c) => s + c.lv[0].atk, 0) / Math.max(1, arr.filter(c => c.type === 'creature').length)).toFixed(1); return `<tr><td style="color:${MD.RARITY[r].color}">${MD.RARITY[r].name}</td><td>${arr.length}장</td><td>평균 비용(Lv1) ${avgC}</td><td>평균 공격력(Lv1) ${avgA}</td></tr>`; }).join('');
        UI.modal(`<h3>📊 서버 · 밸런스 통계</h3>
          <div style="font-size:12.5px;color:#e2dac8;line-height:1.7">플레이어 ${srv.players != null ? srv.players : '-'}명 · 진행 중 방 ${srv.rooms != null ? srv.rooms : '-'}개 · 판매 상품 ${srv.active_listings != null ? srv.active_listings : '-'}개 · 대기 교환 ${srv.pending_trades != null ? srv.pending_trades : '-'}건</div>
          <table class="lv-table"><thead><tr><th>등급</th><th>카드 수</th><th>밸런스</th><th></th></tr></thead><tbody>${byRar}</tbody></table>
          <div style="font-size:11.5px;color:var(--dim);margin-top:8px">속성별 카드 수: ${MD.ATTR_ORDER.map(a => MD.ATTRS[a].name + ' ' + MD.CARDS.filter(c => c.attr === a).length + '장').join(' · ')} · 주문 ${MD.CARDS.filter(c => c.type === 'spell').length}장 / 크리처 ${MD.CARDS.filter(c => c.type === 'creature').length}장</div>
          <div class="modal-actions"><button class="btn" id="gm-st-close">닫기</button></div>`, { onMount: (m) => { m.querySelector('#gm-st-close').onclick = () => UI.closeModal(); } });
      });
    }
  };

  /* ============================================================
     v20: 첫 접속 닉네임(아이디) 입력 모달 — 에린 아레나 입장
     · localStorage['md_user_id_set'] !== '1' 이거나 이름이 비어 있거나 기본값('에린의 모험가')이면
       앱 진입 시 1회 표시한다. 취소 버튼은 두지 않아(배경 탭·닫기 X·다른 모달로 덮임 모두 차단)
       반드시 이름을 받는다. 이미 직접 이름을 바꾼 기존 유저는 모달 없이 자동 통과 + '1' 마킹.
     · 입장 시 Core.me.name 저장(api/profile 동기화) + md_user_id_set='1' +
       웹 빌드는 MD.Stats.identify() 로 UsageLogs 행의 heroName·ua(id=)를 즉시 갱신한다.
     ============================================================ */
  /* ============================================================
     v21: 프로필 사진(아바타) 선택 — 내 보유 카드 일러스트에서 고르기
     · 프로필 상단 원형 아바타 탭 → '🖼️ 프로필 사진 선택' 모달
     · 기본 모험가 초상화 + 내가 보유한 카드(Core.owned) 일러스트 전부 선택 가능
     · 보유 카드를 등급순(태초 → 👑 보스 → 신화 → 전설 → 영웅급 → 희귀 → 일반)으로 먼저 보여 주고,
       미보유 카드는 반투명 잠금(탭 시 "아직 보유하지 않은 카드예요" 안내)으로 뒤에 표시
     · 속성/등급 필터 지원 · 현재 선택에 금색 체크 테두리
     · 선택 즉시 localStorage['md_avatar_card'] · Core.me.avatarCard · md_profile 저장 →
       프로필·로비·전투 내 영웅 초상화(Core.avatarUrl())에 바로 반영
     ============================================================ */
  const AV = { attr: 'ALL', rarity: 'ALL' };
  const AVATAR_RARITY = MD.RARITY_FILTER_ORDER || ['boss', 'primordial', 'hero', 'legend', 'epic', 'rare', 'common'];
  function avatarRord(c) { const i = MD.RARITY_ORDER.indexOf(c.rarity); return i < 0 ? 99 : i; }
  function avatarCardList() {
    const list = MD.CARDS.filter(c => {
      if (AV.attr !== 'ALL' && c.attr !== AV.attr) return false;
      if (AV.rarity !== 'ALL' && c.rarity !== AV.rarity) return false;
      return true;
    });
    /* 보유 카드 먼저(등급순), 그다음 미보유 잠금 카드(등급순) — 같은 등급 안에서는 도감 번호순 */
    list.sort((a, b) => ((Core.hasCard(b.id) ? 1 : 0) - (Core.hasCard(a.id) ? 1 : 0)) || (avatarRord(a) - avatarRord(b)) || ((a.no || 0) - (b.no || 0)));
    return list;
  }
  function avatarTileHTML(id, cur) {
    if (!id) {
      const sel = cur === '';
      return `<button type="button" class="av-tile av-default ${sel ? 'selected' : ''}" data-avatar-card="" data-owned="1" aria-label="기본 모험가 초상화" aria-pressed="${sel ? 'true' : 'false'}">
        <span class="av-img"><img src="${MD.Art.url(MD.PLAYER_HERO.img)}" data-art-path="${MD.PLAYER_HERO.img}" alt="기본 모험가 초상화"><span class="av-check">✔</span></span>
        <span class="av-name">기본 모험가</span>
      </button>`;
    }
    const c = MD.CARD[id]; if (!c) return '';
    const owned = Core.hasCard(id);
    const sel = cur === id;
    /* v23: 미보유 숨은 보상 한정 카드는 프로필 사진 선택에서도 ??? 실루엣으로 가린다 */
    const masked = Core.isCardMasked(id, c);
    const dispName = masked ? '???' : c.name;
    return `<button type="button" class="av-tile ${owned ? '' : 'locked '}${sel ? 'selected' : ''}${masked ? ' av-hidden-mask' : ''}" data-avatar-card="${id}" data-owned="${owned ? '1' : '0'}" data-rarity="${c.rarity}" data-attr="${c.attr}"${masked ? ' data-hidden-mask="1"' : ''} aria-label="${UI.esc(dispName)}${owned ? '' : ' (미보유)'}" aria-pressed="${sel ? 'true' : 'false'}">
      <span class="av-img">
        <img src="${MD.Art.cardUrl(id)}" data-art-path="${UI.esc(c.art || ('assets/cards/' + id + '.webp'))}" alt="${UI.esc(dispName)}" loading="lazy" decoding="async"${masked ? ' class="silhouette"' : ''}>
        ${owned ? '' : '<span class="av-lock" aria-hidden="true">🔒</span>'}
        <span class="av-check">✔</span>
      </span>
      <span class="av-name">${UI.esc(dispName)}</span>
    </button>`;
  }
  function avatarPickerBodyHTML() {
    const cur = Core.avatarCardId();
    const list = avatarCardList();
    const ownedN = list.filter(c => Core.hasCard(c.id)).length;
    const ownedTotal = Core.collectionCount ? Core.collectionCount() : 0;
    const defSel = cur === '';
    return `<div class="av-sub">보유한 카드 <b>${ownedTotal}장</b>의 일러스트 중에서 프로필 사진을 고를 수 있어요. 잠긴 카드는 아직 보유하지 않은 카드예요.</div>
      <div class="av-default-row">
        ${avatarTileHTML('', cur)}
        <div class="av-default-txt"><b>기본 모험가 초상화</b><span>에린의 모험가 기본 얼굴로 되돌립니다</span></div>
        ${defSel ? '<span class="av-cur-chip">✔ 사용 중</span>' : ''}
      </div>
      <div class="av-filters">
        <div class="filter-row">${[['ALL', '전체 속성']].concat(MD.ATTR_ORDER.map(a => [a, MD.ATTRS[a].name])).map(([k, n]) => `<button type="button" class="fchip ${AV.attr === k ? 'active' : ''}" data-avattr="${k}">${n}</button>`).join('')}</div>
        <div class="filter-row">${[['ALL', '전체 등급']].concat(AVATAR_RARITY.map(r => [r, (r === 'boss' ? '👑 ' : '') + MD.RARITY[r].name])).map(([k, n]) => `<button type="button" class="fchip ${AV.rarity === k ? 'active' : ''} ${k === 'boss' ? 'boss-chip' : ''}" data-avrar="${k}">${n}</button>`).join('')}</div>
      </div>
      <div class="av-count" id="av-count">${list.length}장 표시 · 보유 ${ownedN}장 선택 가능</div>
      <div class="av-grid" id="av-grid">${list.length ? list.map(c => avatarTileHTML(c.id, cur)).join('') : '<div class="av-empty">조건에 맞는 카드가 없습니다</div>'}</div>`;
  }
  S.openAvatarPicker = function () {
    AV.attr = 'ALL'; AV.rarity = 'ALL';
    const html = `<h3>🖼️ 프로필 사진 선택</h3><div id="av-body">${avatarPickerBodyHTML()}</div>`;
    UI.modal(html, { cls: 'avatar-picker-modal', onMount: (m) => {
      const bindBody = () => {
        m.querySelectorAll('[data-avattr]').forEach(b => { b.onclick = () => { AV.attr = b.dataset.avattr; refreshBody(); }; });
        m.querySelectorAll('[data-avrar]').forEach(b => { b.onclick = () => { AV.rarity = b.dataset.avrar; refreshBody(); }; });
        m.querySelectorAll('[data-avatar-card]').forEach(b => { b.onclick = () => pick(b); });
      };
      const refreshBody = () => {
        const body = m.querySelector('#av-body'); if (!body) return;
        body.innerHTML = avatarPickerBodyHTML();
        bindBody();
      };
      const pick = (b) => {
        const id = b.dataset.avatarCard || '';
        if (id && !Core.hasCard(id)) { UI.toast('아직 보유하지 않은 카드예요'); return; }
        if (!Core.setAvatarCard(id)) { UI.toast('아직 보유하지 않은 카드예요'); return; }
        try { AU.card(); } catch (e) { }
        UI.closeModal();
        UI.toast(id && MD.CARD[id] ? ('🖼️ 프로필 사진을 「' + MD.CARD[id].name + '」 일러스트로 바꿨습니다') : '🖼️ 기본 모험가 초상화로 되돌렸습니다');
        try { S.renderProfile(); } catch (e) { }
        if (UI.current === 'lobby' && UI.refresh) { try { UI.refresh(); } catch (e) { } }
      };
      bindBody();
    } });
  };

  const NICK_SET_KEY = 'md_user_id_set';
  const NICK_DEFAULTS = ['에린의 모험가', '모험가'];
  const NICK_MIN = 2, NICK_MAX = 16;
  function cleanNick(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, NICK_MAX); }
  function isDefaultNick(v) { const s = cleanNick(v); return !s || NICK_DEFAULTS.indexOf(s) >= 0; }
  S.isDefaultNick = isDefaultNick;
  S.maybeAskNickname = function () {
    let flag = '';
    try { flag = localStorage.getItem(NICK_SET_KEY) || ''; } catch (e) { }
    const cur = cleanNick(Core.me.name);
    if (flag === '1' && !isDefaultNick(cur)) return false;
    /* 이미 직접 이름을 바꾼 기존 유저는 모달 없이 자동 통과 */
    if (!isDefaultNick(cur)) {
      try { localStorage.setItem(NICK_SET_KEY, '1'); } catch (e) { }
      return false;
    }
    if (UI.modalLock) return true;   /* 이미 열려 있음 */
    const html = `
      <div class="nick-gate-emblem" style="background-image:url('${MD.Art.url('assets/bg/emblem.webp')}')" aria-hidden="true"></div>
      <h3 class="nick-gate-title"><span class="ng-spark">✨</span> <span class="ng-grad">에린 아레나 입장</span></h3>
      <p class="nick-gate-desc">친구 대전 · 랭킹 · 기록 저장에 사용할 닉네임(아이디)을 입력해 주세요.</p>
      <label class="nick-gate-label" for="nick-gate-input">닉네임 / 아이디</label>
      <input id="nick-gate-input" class="input-dark nick-gate-input" type="text" maxlength="${NICK_MAX}" placeholder="예: 민수, 김철수, 성민" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done">
      <div id="nick-gate-err" class="nick-gate-err" role="alert" aria-live="polite"></div>
      <button id="nick-gate-ok" class="btn lg nick-gate-ok" type="button">입장하기</button>
      <div class="nick-gate-foot">입장하면 이 기기의 이름이 저장되고, <b>프로필</b>에서 언제든 바꿀 수 있어요.</div>`;
    UI.modalLock = true;
    let submitted = false;
    UI.modal(html, {
      force: true, cls: 'nick-gate-modal', backdropClose: false, noClose: true,
      onMount: (m) => {
        const inp = m.querySelector('#nick-gate-input');
        const err = m.querySelector('#nick-gate-err');
        const okBtn = m.querySelector('#nick-gate-ok');
        const fail = (msg) => {
          err.textContent = msg;
          m.classList.remove('shake'); void m.offsetWidth; m.classList.add('shake');
          try { inp.focus(); } catch (e) { }
        };
        const submit = async () => {
          if (submitted) return;
          const v = cleanNick(inp.value);
          if (!v) { fail('닉네임(아이디)을 입력해 주세요.'); return; }
          if (v.length < NICK_MIN) { fail('닉네임은 ' + NICK_MIN + '자 이상 입력해 주세요.'); return; }
          if (isDefaultNick(v)) { fail("기본 이름 '에린의 모험가'는 사용할 수 없어요. 나만의 닉네임을 입력해 주세요."); return; }
          submitted = true;
          err.textContent = '';
          okBtn.disabled = true;
          Core.me.name = v;
          try { localStorage.setItem(NICK_SET_KEY, '1'); } catch (e) { }
          /* 웹 빌드: 닉네임 입력 즉시 UsageLogs에 heroName·ua(id=)를 반영(기본 이름으로 이미 찍힌 행도 같은 playerId로 갱신) */
          try { if (MD.Stats && MD.Stats.identify) MD.Stats.identify(); } catch (e) { }
          try { await Core.pushProfile(); } catch (e) { }
          UI.modalLock = false;
          try { UI.closeModal(); } catch (e) { }
          UI.toast('✨ ' + v + ' 님, 에린 아레나에 오신 것을 환영합니다!');
          try { if (UI.current === 'lobby') UI.refresh(); else UI.show('lobby'); } catch (e) { }
        };
        okBtn.onclick = submit;
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
        inp.addEventListener('input', () => { if (err.textContent) err.textContent = ''; });
        setTimeout(() => { try { inp.focus(); } catch (e) { } }, 120);
      }
    });
    return true;
  };
})(window.MD);


/* ============================================================
   부트 (기존 main.js 통합 — 미니앱 80파일 제한 대응)
   ============================================================ */
(function (MD) {
  'use strict';
  function boot() {
    const UI = MD.UI, S = MD.Screens, Core = MD.Core;
    Core.boot();
    MD.FX.init();
    // register sub-screen renderers
    /* v50: 소울링크 허브(MD.Orig.Soul) · 카드샵 도구(MD.Orig.Shop) — 기존 S.renderPvp / S.renderShop 은 클래식 PvP · 상점 코어로 그대로 보존 */
    UI.renderers.pvp = () => { if (MD.Orig && MD.Orig.Soul && MD.Orig.Soul.renderSoulTab) MD.Orig.Soul.renderSoulTab(); else S.renderPvp(); };
    UI.renderers.deck = () => S.renderDeck();
    UI.renderers.shop = () => { if (MD.Orig && MD.Orig.Shop && MD.Orig.Shop.renderShopTab) MD.Orig.Shop.renderShopTab(); else S.renderShop(); };
    UI.renderers.collection = () => S.renderCollection();
    UI.renderers.missions = () => S.renderMissions();
    UI.renderers.market = () => S.renderMarket();
    UI.renderers.profile = () => S.renderProfile();
    /* v50: S.renderShop 내부의 모든 재렌더(구매·개봉·조합·장착)에도 원작 카드샵 도구 스트립이 유지되도록 래핑 */
    try { if (MD.Orig && MD.Orig.Shop && MD.Orig.Shop.install) MD.Orig.Shop.install(); } catch (e) { }
    /* v54: ⚗️ 합성·진화 공방 — 카드 상세 보강 + 덱/도감 상단 버튼 위임 (orig-social 보강 뒤에 설치) */
    try { if (MD.Orig && MD.Orig.Forge && MD.Orig.Forge.install) MD.Orig.Forge.install(); } catch (e) { }
    UI.show('lobby');
    /* v20: 첫 접속 닉네임(아이디) 입력 모달 — 이름을 정하기 전까지 다른 모달·닫기를 막는다 */
    try { S.maybeAskNickname(); } catch (e) { }
    // server sync may change role (owner) / rating → refresh lobby if visible
    setTimeout(() => { if (Core.server.online && UI.current === 'lobby') UI.refresh(); }, 900);

    // visibility change: refresh lobby when coming back to the tab
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && UI.current === 'lobby') {
        Core.ensureMissions(); UI.refresh();
        if (Core.server.online) Core.syncMe().then(() => { if (UI.current === 'lobby') UI.refresh(); });
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window.MD);
