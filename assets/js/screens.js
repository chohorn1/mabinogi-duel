/* ============================================================
   마비노기 듀얼: 에린 아레나 — 로비 · 빠른대전 · 스토리 · 아레나 · PvP
   ============================================================ */
(function (MD) {
  'use strict';
  const UI = MD.UI, Core = MD.Core, E = MD.Engine, Packs = MD.Packs, AU = MD.Audio;
  const S = MD.Screens = MD.Screens || {};
  const $ = UI.$, $$ = UI.$$;
  const rndInt = (n) => Math.floor(Math.random() * n);
  const fmt = (n) => (n || 0).toLocaleString();

  /* ================= 내비게이션 ================= */
  const renderers = UI.renderers = UI.renderers || {};
  UI.show = function (id) {
    $$('.screen').forEach(s => s.classList.remove('active'));
    const el = document.getElementById('screen-' + id);
    if (el) el.classList.add('active');
    UI.current = id;
    /* v18: 화면 전환에 맞춰 BGM 자동 전환 (로비·상점·덱·스토리 → lobby, 전투는 Battle.start 가 battle/boss 결정) */
    try { if (AU && AU.onScreen) AU.onScreen(id); } catch (e) { }
    if (id !== 'battle') { if (MD.Battle && MD.Battle.pvpTimer) { clearInterval(MD.Battle.pvpTimer); MD.Battle.pvpTimer = null; } if (MD.Battle && MD.Battle.cancelAuto) { try { MD.Battle.cancelAuto(); } catch (e) { } } }   /* v30: 전투 화면을 떠나면 GM 자동 전투 루프도 중단 */
    /* v94: 🔁 GM 연속 자동 — 전투 화면을 떠나면 예약된 연속 자동 타이머도 반드시 정리 */
    /* v97: 📺 전투 PiP — 결과/다음 전투 자동 진행(연속 자동 카운트다운) 중이면 유지, 사용자가 직접 다른 화면으로 나가면 자동 닫기 */
    if (id !== 'battle') {
      let keepPip = false;
      try { const ac = (MD.Orig && MD.Orig.AutoContinue) ? MD.Orig.AutoContinue.status() : null; keepPip = !!(ac && ac.active); } catch (e0) { }
      try { if (MD.Orig && MD.Orig.AutoContinue) MD.Orig.AutoContinue.cancel('screen'); } catch (e) { }
      try { if (MD.Orig && MD.Orig.BattlePiP && MD.Orig.BattlePiP.onLeaveBattle) MD.Orig.BattlePiP.onLeaveBattle(id, keepPip); } catch (e) { }
    }
    if (renderers[id]) renderers[id]();
    UI.closeModal();
    /* v46: 원작풍 하단 5탭·햄버거 시트 크롬 동기화 (전투 화면에서는 5탭 자동 숨김) */
    try { if (MD.Orig && MD.Orig.onShow) MD.Orig.onShow(id); } catch (e) { }
  };
  UI.refresh = function () { if (UI.current && renderers[UI.current]) renderers[UI.current](); };

  function subHead(title, sub, right) {
    return `<div class="sub-head"><button class="back-btn" data-back>◀</button><div class="sub-head-main"><div class="sub-title">${UI.esc(title)}</div><div class="sub-sub">${UI.esc(sub || '')}</div></div>${right || ''}</div>`;
  }
  function bindBack(root) {
    (root || document).querySelectorAll('[data-back]').forEach(b => { b.onclick = () => { AU.click(); UI.show('lobby'); }; });
  }
  function walletHTML() {
    const w = Core.wallet;
    return `<div class="wallet"><div class="w gold"><span class="ico">G</span><b>${fmt(w.gold)}</b></div><div class="w gem"><span class="ico">◆</span><b>${fmt(w.gems)}</b></div><div class="w" style="border-color:rgba(200,170,255,.45)"><span class="ico" style="background:radial-gradient(circle at 32% 28%,#fff,#d9b6ff 45%,#7a3bc4);color:#2a1148">✦</span><b>${fmt(w.starlight)}</b></div></div>`;
  }
  function attrDots(cards) {
    const set = Core.deckAttrSet(cards);
    return `<span class="attr-dots">` + MD.ATTR_ORDER.filter(a => set.has(a)).map(a => `<span class="attr-dot ${a}">${a}</span>`).join('') + `</span>`;
  }
  S.attrDots = attrDots;

  /* ================= 로비 ================= */
  renderers.lobby = function () {
    /* v46: 원작풍 메인 로비(상단 상태 바 · G1 시즌 배너 · 추천 카드 3장 · 하단 5탭 · 햄버거 시트) */
    if (MD.Orig && MD.Orig.renderLobby) { MD.Orig.renderLobby(document.getElementById('screen-lobby')); return; }
    const el = document.getElementById('screen-lobby');
    const deck = Core.activeDeck();
    const mlist = Core.missionList();
    const claimable = mlist.filter(m => !m.claimed && m.progress >= m.goal).length;
    /* v26: 📅 31일 출석 보상 — 로비 버튼(수령 가능 시 빨간 알림 점 dot) */
    const attSt = Core.attendanceState();
    const attCan = Core.canClaimAttendance();
    const showcase = UI.cardEl('g_warlord', { lv: 3, w: 'min(40vw, 170px)', cls: 'showcard' });
    const embers = Array.from({ length: 14 }).map((_, i) => {
      const l = Math.round(Math.random() * 100), d = (6 + Math.random() * 8).toFixed(1), dl = (Math.random() * 8).toFixed(1);
      return `<span class="ember" style="left:${l}%;bottom:-10px;--dx:${(Math.random() * 80 - 40).toFixed(0)}px;animation-duration:${d}s;animation-delay:-${dl}s"></span>`;
    }).join('');
    el.innerHTML = `
      <div class="lobby-bg" style="background-image:url('${MD.Art.url('assets/bg/bg_lobby.webp')}')"></div>
      <div class="lobby-embers">${embers}</div>
      <div class="lobby-wrap">
        <div class="lobby-top">
          <button class="profile-chip" id="lobby-profile" style="min-height:44px">
            <img id="lobby-avatar-img" src="${Core.avatarUrl()}" data-art-path="${Core.avatarImgPath()}" alt="프로필 사진">
            <span style="min-width:0;text-align:left"><span class="pn" style="display:block">${UI.esc(Core.me.name)}</span><span class="pr">Lv.${Core.level()} · 🏆 ${fmt(Core.me.rating)}</span></span>
          </button>
          ${walletHTML()}
        </div>
        <div class="lobby-hero">
          <div>
            <div class="brand-title lobby-brand">마비노기 듀얼</div>
            <div class="brand-sub lobby-sub">ERIN ARENA · 에린 아레나</div>
          </div>
          <div class="lobby-tag">12장 고정 덱, 5대 자원, 레벨만큼 행동! 원작 룰을 따른 전략의 카드 배틀</div>
        </div>
        <div class="lobby-showcase">
          <div class="show-card-wrap"><div class="halo"></div></div>
          <div class="show-info">
            <div class="t1">전설의 카드 — 황금의 지휘관 발칸</div>
            <div class="t2">영웅이 레벨 업하면 손패의 모든 카드가 Lv.2 → Lv.3으로 강화됩니다.</div>
          </div>
        </div>
        <div class="lobby-modes">
          <button class="mode-btn play" data-go="quick"><span class="mi">⚔️</span><span class="mt">PLAY</span><span class="ms">빠른 대전 — 초급 · 중급 · 마스터 AI와 즉시 결투</span></button>
          <button class="mode-btn story" data-go="story"><span class="mi">📖</span><span class="mt">스토리</span><span class="ms">에린 연대기 ${Core.visibleStoryTotal()}장 · ${Core.visibleStoryCleared()}/${Core.visibleStoryTotal()} 클리어</span></button>
          <button class="mode-btn arena" data-go="arena"><span class="mi">🏆</span><span class="mt">아레나</span><span class="ms">${Core.arena.run ? '도전 중 ' + Core.arena.run.wins + '승 ' + Core.arena.run.losses + '패' : '드래프트 최고 ' + Core.arena.best + '승'}</span></button>
          <button class="mode-btn pvp" data-go="pvp"><span class="mi">👥</span><span class="mt">친구 대전</span><span class="ms">방 코드 실시간 · 랭킹 · 공유 덱</span></button>
          <button class="mode-btn deck" data-go="deck"><span class="mi">🃏</span><span class="mt">덱 빌더</span><span class="ms">${UI.esc(deck.name)} · ${deck.cards.length}/12</span></button>
          <button class="mode-btn shop" data-go="shop"><span class="mi">🎁</span><span class="mt">상점·뽑기</span><span class="ms">기본 · 프리미엄 · 황실 전설 · 속성 팩</span></button>
        </div>
        <div class="lobby-util">
          <button class="util-btn att-lobby-btn ${attCan ? 'claimable' : ''} ${attSt.day >= 31 ? 'done' : ''}" id="lobby-attendance" type="button" style="grid-column:1 / -1;flex-direction:row;gap:8px">
            <span class="ui">📅</span>
            <span class="ut">출석 체크 (${attSt.day}/31)${attSt.day >= 31 ? ' ✓ 완료' : ''}</span>
            ${attCan ? '<i class="dot" id="lobby-att-dot" aria-label="받을 출석 보상 있음"></i>' : ''}
            <span class="att-lobby-go">${attSt.day >= 31 ? '보기' : (attCan ? '보상 받기 ▶' : '열기 ▶')}</span>
          </button>
          <button class="util-btn" data-go="missions"><span class="ui">📅</span><span class="ut">일일 미션${claimable ? ' <b style="color:#ffd35e">(' + claimable + ')</b>' : ''}</span></button>
          <button class="util-btn" data-go="collection"><span class="ui">📚</span><span class="ut">카드 도감 ${Core.collectionCount()}/${MD.CARDS.length}</span></button>
          <button class="util-btn" data-go="market"><span class="ui">🏪</span><span class="ut">거래소·상점</span></button>
          <button class="util-btn" data-go="profile"><span class="ui">👤</span><span class="ut">프로필${Core.isOwner() ? ' · GM' : ''}</span></button>
          <button class="util-btn" id="lobby-rules"><span class="ui">📜</span><span class="ut">전투 규칙</span></button>
          <button class="util-btn" id="lobby-sound"><span class="ui">${AU.isSilent() ? '🔇' : '🔊'}</span><span class="ut">사운드 ${AU.isSilent() ? '꺼짐' : '켜짐'}</span></button>
        </div>
      </div>`;
    el.querySelector('.show-card-wrap').appendChild(showcase);
    UI.bindTilt(el);
    el.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => { AU.unlock(); AU.click(); const g = b.dataset.go; if (g === 'quick') S.openQuickModal(); else UI.show(g); }; });
    document.getElementById('lobby-profile').onclick = () => UI.show('profile');
    const attLobbyBtn = document.getElementById('lobby-attendance');
    if (attLobbyBtn) attLobbyBtn.onclick = () => { try { AU.click(); } catch (e) { } S.openAttendance(); };
    document.getElementById('lobby-rules').onclick = () => UI.showRules();
    document.getElementById('lobby-sound').onclick = () => { AU.toggleMute(); AU.click(); renderers.lobby(); };
  };

  /* ================= 규칙 모달 ================= */
  UI.showRules = function () {
    UI.modal(`<h3>📜 에린 아레나 — 원작 마비노기 듀얼 규칙</h3>
      <div style="font-size:13px;line-height:1.65;color:#e2dac8;display:flex;flex-direction:column;gap:8px">
        <div><b style="color:#ffe9b0">1. 12장 고정 덱</b> — 덱의 12장을 모두 손에 들고 시작합니다. 드로우는 없습니다. 덱은 최대 3속성까지 조합할 수 있습니다.</div>
        <div><b style="color:#ffe9b0">2. 5대 자원</b> — 골드(G)·마나(M)·빛(L)·어둠(D)·자연(N). 자원은 턴이 지나도 계속 쌓이며 속성당 최대 20입니다.<br>
          · 시작 자원: 1속성 선공 3 / 후공 4 · 2속성 선공 3 / 후공 5 · 3속성 선공 2 / 후공 5 (후공은 경험치 +1로 시작)<br>
          · 매 턴 시작 시 덱에 넣은 속성마다 자원 +1 (선공의 첫 턴은 제외)</div>
        <div><b style="color:#ffe9b0">3. 행동 횟수 = 영웅 레벨</b> — Lv.1은 1회, Lv.2는 2회, Lv.3은 3회 행동합니다. 소환·주문 1회, 자원 얻기, 카드 버리기, 묘지 재생, 레벨 업이 각각 행동 1회를 씁니다.<br>
          · 자원 얻기: <b>덱 속성 중 무작위로 +1</b> (속성을 고를 수 없음)<br>
          · 카드 버리기: 손패 1장을 묘지로 보내고 <b>그 카드 속성 +1</b></div>
        <div><b style="color:#ffe9b0">4. 경험치와 레벨 업</b> — 행동할 때마다 경험치 +2, 상대 영웅을 맞히면 +1, 근접 공격으로 적 크리처를 처치하면 +2, 주문·원거리로 처치하면 +1. Lv.1→2는 6, Lv.2→3은 14.<br>
          레벨 업 1회: <b>현재 HP의 25%(올림)만큼 최대 HP·현재 HP 증가</b>, 덱 속성 수에 따른 추가 자원(1속성 +3 · 2속성 +2/+1 · 3속성 무작위 +2), <b>행동 횟수 +1</b>, 그리고 손패·묘지의 모든 카드가 새 레벨로 강화(능력치·비용 상승). 이미 필드에 나온 크리처는 레벨이 오르지 않습니다.</div>
        <div><b style="color:#ffe9b0">5. 묘지 재생</b> — 묘지의 <b>모든</b> 카드를 손패로 되돌립니다. 묘지에 있던 카드 수만큼 <b>영웅 HP를 지불</b>합니다(HP는 1 미만으로 내려가지 않음). 묘지에 다녀온 카드는 다시 쓸 때마다 <b>비용 +1</b>(무덤 비용)이 붙습니다.</div>
        <div><b style="color:#ffe9b0">6. 5칸 레인 전투 (반격 없음!)</b> — 턴 종료 시 내 크리처가 왼쪽부터 1회씩 정면의 적 크리처를 <b>일방적으로</b> 공격합니다. 정면이 비면 상대 영웅을 직접 타격! <b>맞은 쪽은 반격하지 않습니다.</b><br>
          · 피해 = 공격력(주문 수치) − 방어력 (0 미만이면 0)<br>
          · 맞은 크리처의 방어력은 1~공격력 사이의 무작위 수만큼 깎입니다.<br>
          · 소환한 턴에는 공격할 수 없습니다(속공 키워드 예외).</div>
        <div><b style="color:#ffe9b0">7. 카드 스탯 · 승리</b> — ⚔공격력 · 🛡방어력(피해 감소, 맞으면 깎임) · ♥체력 · 상단 보석 = 비용. 상대 영웅 HP를 0으로 만들면 승리! (영웅 시작 HP 25)</div>
        <div><b style="color:#ffe9b0">8. 원작 변종 카드 (+1 / -1 / 속성 변종)</b> — 카드 이름 오른쪽에 <b>🧬 변종 배지</b>가 붙습니다.<br>
          · <b>-1 변종</b>: 카드 레벨 = 영웅 레벨 -1 (영웅 Lv.1에서는 발동 불가 · Lv.2→Lv.1 · Lv.3→Lv.2 능력치·비용)<br>
          · <b>+1 변종</b>: 카드 레벨 = 영웅 레벨 +1 (Lv.1→Lv.2 · Lv.2→Lv.3 · Lv.3→Lv.4 = Lv.4 외삽 — 능력치·효과·비용 강화) · <b>발동 시 영웅 경험치(EXP) -1 소모</b> (EXP 0이면 발동 불가 · 영웅 Lv.3 만렙은 EXP 면제 — 차감 없음)<br>
          · <b>속성 변종</b>: 기본 카드 1장을 소모해 다른 속성으로 변환(같은 카드가 남지 않음) · 능력치·효과는 그대로, 발동 속성(자원)만 변경<br>
          · <b>덱 페널티</b>: 덱에 넣은 변종 1장당 <b>시작 HP -1</b> · <b>레벨업 HP 회복 -2%p</b>(기본 +25%, 최소 +10%)<br>
          · 전투 중 손패 카드 합체(융합)나 레벨업 각성은 없습니다 — 원작처럼 레벨업 시 손패 카드만 새 레벨 능력치로 강화됩니다. (카드 합성·진화는 보조 메뉴 「⚗️ 합성·진화 공방」의 영구 성장 전용)</div>
      </div>
      <div class="modal-actions"><button class="btn" id="rules-ok">알겠어요!</button></div>`, { onMount: (m) => { m.querySelector('#rules-ok').onclick = () => UI.closeModal(); } });
  };

  /* ================= 빠른 대전 ================= */
  S.openQuickModal = function () {
    const deck = Core.activeDeck();
    const errs = Core.validateDeck(deck.cards);
    const st = deck.stats || { w: 0, l: 0 };
    const html = `<h3>⚔️ 빠른 대전</h3>
      <div class="glass" style="padding:10px 12px;display:flex;align-items:center;gap:10px;margin-bottom:10px">
        <div style="flex:1;min-width:0"><div style="font-weight:800;font-size:14px;color:#ffe9b0">${UI.esc(deck.name)} ${attrDots(deck.cards)}</div>
        <div style="font-size:11.5px;color:var(--dim)">${deck.cards.length}/12장 · 전적 ${st.w}승 ${st.l}패${st.w + st.l ? ' · 승률 ' + Math.round(st.w / (st.w + st.l) * 100) + '%' : ''}${errs.length ? ' · <span class="bad">' + errs[0] + '</span>' : ''}</div></div>
        <button class="btn ghost sm" id="q-change">덱 변경</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px" id="q-modes">
        ${MD.QUICK_MODES.map(m => `<button class="story-card" data-diff="${m.id}" style="width:100%;text-align:left;align-items:center">
          <div style="width:46px;height:46px;border-radius:50%;display:grid;place-items:center;font-family:var(--f-num);font-weight:800;font-size:20px;color:#1a1104;background:radial-gradient(circle at 32% 28%,#fff6cc,${m.id === 'master' ? '#ff8a5c,#8a2a14' : m.id === 'intermediate' ? '#f4c964 50%,#8a5c14' : '#b8c4dc 50%,#4a5068'});flex:0 0 auto">${m.id === 'beginner' ? 'I' : m.id === 'intermediate' ? 'II' : 'III'}</div>
          <div class="story-info"><div class="st" style="font-size:16px">${m.name} <span style="font-size:11px;color:var(--dim);font-family:var(--f-body)">${m.sub}</span></div><div class="ds">${m.desc}</div></div>
          <span style="font-size:20px;color:var(--gold-hi)">▶</span>
        </button>`).join('')}
      </div>`;
    UI.modal(html, { onMount: (m) => {
      m.querySelector('#q-change').onclick = () => { UI.closeModal(); UI.show('deck'); };
      m.querySelectorAll('[data-diff]').forEach(b => { b.onclick = () => { UI.closeModal(); S.startQuickBattle(b.dataset.diff); }; });
    } });
  };

  S.startQuickBattle = function (diffId) {
    const mode = MD.QUICK_MODES.find(m => m.id === diffId);
    const deck = Core.activeDeck();
    const errs = Core.validateDeck(deck.cards);
    if (errs.length) { UI.toast(errs[0]); UI.show('deck'); return; }
    let aiDeck;
    if (diffId === 'beginner') aiDeck = MD.AI_DECKS.beginner[0];
    else if (diffId === 'intermediate') aiDeck = MD.AI_DECKS.intermediate[rndInt(MD.AI_DECKS.intermediate.length)];
    else aiDeck = MD.AI_DECKS.master[rndInt(MD.AI_DECKS.master.length)];
    const qMeta = { difficulty: diffId, aiLevel: diffId, reward: mode.reward, modeName: mode.name, deckRef: deck.key, deckCards: deck.cards.slice(), dayEffect: (MD.Orig && MD.Orig.metaDayEffect) ? MD.Orig.metaDayEffect('quick') : null };
    const state = E.newGame({
      seed: rndInt(1e9) + 1, mode: 'quick', meta: qMeta,
      p0: { uid: Core.me.uid, name: Core.me.name, heroImg: Core.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: deck.cards, deckName: deck.name, heroClass: Core.heroClassId(), heroSkin: Core.heroSkinId() },
      p1: { uid: 'ai', name: aiDeck.name, heroImg: 'assets/bg/portraits/boss' + (1 + rndInt(6)) + '.webp', heroName: 'AI', deck: aiDeck.cards, deckName: aiDeck.name, isAI: true, ai: diffId, heroSkin: Core.heroSkinForDeck(aiDeck.cards) }
    });
    MD.Battle.start({
      state, myIdx: 0, mode: 'quick', meta: qMeta,
      onFinish: (win, s) => S.finishBattle('quick', win, s, { diffId, reward: mode.reward, modeName: mode.name, deckRef: deck.key, deckCards: deck.cards.slice() }),
      onForfeit: () => { }
    });
  };

  /* ================= 스토리 (에린 연대기 — 시즌 1~4 = 24장) ================= */
  /* v13: 일반 해금 규칙과 동일 — 직전 장을 일반 또는 🔥 최고 난이도로 클리어하면 다음 장 해금 */
  function stageUnlocked(no) {
    if (no === 1) return true;
    const st = MD.STORY.find(x => x.no === no);
    /* v23: 히든 시즌 5 — 관리자(미리보기)는 시즌 4 클리어와 무관하게 전 장 플레이 가능,
       일반 유저는 24장(시즌 4 최종장) 클리어 후 25장부터 해금 */
    if (st && MD.isHiddenSeasonId(st.season) && !seasonUnlocked(st.season)) return false;
    if (st && MD.isHiddenSeasonId(st.season) && coreIsOwner()) return true;
    return Core.story.cleared.includes(no - 1) || Core.story.hardCleared.includes(no - 1);
  }
  S.stageUnlocked = stageUnlocked;
  /* v13: 스토리 난이도 토글 (일반 | 🔥 최고 난이도) — 이 기기에 저장 */
  S.STORY_DIFF_KEY = 'md_story_diff';
  S.getStoryDiff = function () { let v = null; try { v = MD.Store.get(S.STORY_DIFF_KEY, 'normal'); } catch (e) { v = 'normal'; } return v === 'hard' ? 'hard' : 'normal'; };
  S.setStoryDiff = function (d) { try { MD.Store.set(S.STORY_DIFF_KEY, d === 'hard' ? 'hard' : 'normal'); } catch (e) { } };
  /* 🔥 최고 난이도 보스 설정 — 보스는 자기 전용 👑 보스 한정 카드를 덱에 넣고 강화 패시브로 등장 */
  function hardCfg(st) {
    const h = (st && st.hard) || {};
    const baseHp = h.bossHp || (st.bossHp + 12);
    return {
      enabled: !!(st && st.hard),
      bossHpBase: baseHp,
      /* v26: 최고 난이도 보스 HP에도 1~10단계 난이도 배율을 딱 한 번 적용 */
      bossHp: Core.storyBossHp(baseHp),
      ai: h.ai || 'master',
      deck: h.deck || st.deck,
      passive: h.passive || st.passive,
      passiveText: h.passiveText || st.passiveText
    };
  }
  S.hardCfg = hardCfg;
  function storyStageView(st, hard) {
    /* v26: 스토리 실제 전투 보스 HP = Math.round(기본 HP × 난이도 배율) — 일반/최고 난이도 모두 1회만 적용 */
    const diffLv = Core.storyDiffLevel();
    if (!hard) return Object.assign({}, st, { bossHpBase: st.bossHp, bossHp: Core.storyBossHp(st.bossHp), diffLevel: diffLv });
    const hc = hardCfg(st);
    return Object.assign({}, st, {
      hardMode: true, bossHpBase: hc.bossHpBase, bossHp: hc.bossHp, diffLevel: diffLv, ai: hc.ai, deck: hc.deck, passive: hc.passive,
      netPassiveText: hc.passiveText,
      passiveText: '🔥 최고 난이도 · ' + hc.passiveText
    });
  }
  S.storyStageView = storyStageView;
  function seasonCleared(sn) { return MD.STORY.filter(x => x.season === sn.id && Core.story.cleared.includes(x.no)).length; }
  function seasonAllCleared(sn) { return MD.STORY.filter(x => x.season === sn.id).every(x => Core.story.cleared.includes(x.no)); }
  function seasonClaimed(sn) { return !!(Core.story.seasonClaimed && Core.story.seasonClaimed[sn.id]); }
  S.seasonCleared = seasonCleared; S.seasonAllCleared = seasonAllCleared; S.seasonClaimed = seasonClaimed;

  /* ================= v23~v73: 히든 시즌 5·6 (관리자 미리보기 · 이전 시즌 클리어 해금 · 숨은 보상) ================= */
  function coreIsOwner() { return !!(Core.isOwner && Core.isOwner()); }
  function hiddenSeasonUnlocked() { return !!(Core.isHiddenUnlocked && Core.isHiddenUnlocked()); }   /* 시즌 5: 시즌 4 완주 or 관리자 */
  /* v73: 히든 시즌별 해금 — 시즌 5 → 시즌 4 완주 · 시즌 6 → 시즌 5 완주 · 관리자는 전부 해금 */
  function seasonUnlocked(sid) {
    if (!MD.isHiddenSeasonId(sid)) return true;
    if (Core.isSeasonUnlocked) return !!Core.isSeasonUnlocked(sid);
    return hiddenSeasonUnlocked();
  }
  function visibleSeasonList() {
    return (MD.STORY_SEASONS || []).filter(sn => !MD.isHiddenSeason(sn) || seasonUnlocked(sn.id));
  }
  function visibleStoryList() {
    return MD.STORY.filter(st => !MD.isHiddenSeasonId(st.season) || seasonUnlocked(st.season));
  }
  function visibleBossNos() {
    return (MD.BOSS_STORY_NOS || []).filter(no => {
      const st = MD.STORY.find(x => x.no === no);
      return st && (!MD.isHiddenSeasonId(st.season) || seasonUnlocked(st.season));
    });
  }
  let hiddenUnlockSeen = false;   /* v23: 24장 클리어 직후 해금 모달을 이미 보여 줬는지 */
  let season6UnlockSeen = false;  /* v73: 30장 클리어 직후 시즌 6 해금 모달을 이미 보여 줬는지 */
  S.coreIsOwner = coreIsOwner; S.hiddenSeasonUnlocked = hiddenSeasonUnlocked; S.seasonUnlocked = seasonUnlocked;
  S.visibleSeasonList = visibleSeasonList; S.visibleStoryList = visibleStoryList; S.visibleBossNos = visibleBossNos;

  function renderStorySafe() { if (UI.current === 'story') renderers.story(); else UI.show('story'); }
  function renderStorySafe() { if (UI.current === 'story') renderers.story(); else UI.show('story'); }
  S.claimSeasonBonus = function (sid) {
    const sn = (MD.STORY_SEASONS || []).find(x => x.id === sid); if (!sn) return;
    if (!seasonAllCleared(sn)) { UI.toast('시즌의 모든 스테이지를 클리어해야 받을 수 있습니다'); return; }
    if (seasonClaimed(sn)) { UI.toast('이미 시즌 완주 보너스를 받았습니다'); return; }
    const isHidden = MD.isHiddenSeason(sn);
    const isOwnerNow = coreIsOwner();
    Core.story.seasonClaimed[sid] = true;
    const titleTxt = Number(sid) === 6 ? (MD.SEASON6_TITLE || '👑 균열의 지배자') : MD.HIDDEN_TITLE;
    if (isHidden) {   /* v23: 🌌 경계를 넘은 자 · v73: 👑 균열의 지배자 특별 칭호 지급 */
      if (Number(sid) === 6) Core.story.season6Title = true; else Core.story.hiddenTitle = true;
    }
    Core.saveStory();
    Core.addGold(sn.bonus.gold); Core.addGems(sn.bonus.gems);
    const rewards = [];
    if (isHidden) {
      /* v23: ✨ ??? (미지의 대보상) → 실제 보상 개봉! */
      rewards.push({ txt: '✨ ??? (미지의 대보상) → ' + sn.bonusText, cls: 'mystery-open' });
      rewards.push({ txt: '👑 황실 전설 확정 팩 ×' + sn.bonus.packs, cls: 'pack' });
      rewards.push({ txt: '💎 +' + fmt(sn.bonus.gems) });
      rewards.push({ txt: '💰 +' + fmt(sn.bonus.gold) + ' G' });
      rewards.push({ txt: titleTxt + ' 칭호 획득!', cls: 'hidden-title' });
      if (isOwnerNow) rewards.push({ txt: '(관리자 확인: 미지의 대보상 — 실제 ' + sn.bonusText + ')', cls: 'admin-note' });
    } else {
      rewards.push({ txt: '💰 +' + fmt(sn.bonus.gold) + ' G' });
      rewards.push({ txt: '💎 +' + sn.bonus.gems });
      rewards.push({ txt: '👑 황실 전설 확정 팩 ×' + sn.bonus.packs, cls: 'pack' });
    }
    AU.reveal('legend');
    setTimeout(() => { try { if (AU.celebrate) AU.celebrate(); } catch (e) { } }, 700);
    let left = sn.bonus.packs;
    const openNext = () => {
      if (left <= 0) { renderStorySafe(); return; }
      left -= 1;
      const rolled = Core.rollPack('royal');
      const contents = Core.grantPackCards(rolled);
      Core.stats.packs = (Core.stats.packs || 0) + 1; Core.missionEvent('pack', 1); Core.saveStats();
      Packs.open(contents, { pack: MD.PACK_BY_ID.royal, title: (isHidden ? '🎁 숨은 대보상 — ' : '👑 ') + sn.sub + ' 완주 보너스 — 황실 전설 확정 팩', onDone: openNext });
    };
    Packs.showResult({
      win: true,
      title: isHidden ? '🎁 숨은 보상 개봉!' : 'SEASON CLEAR!',
      sub: isHidden ? (sn.sub + ' 완주! ✨ ??? (미지의 대보상) → ' + sn.bonusText + ' · ' + titleTxt + ' 칭호 획득!') : sn.sub + ' 완주 보너스!',
      bossBanner: isHidden ? (titleTxt + ' 칭호 획득!') : '',
      rewards,
      buttons: [
        { label: '👑 황실 전설 팩 열기', cls: 'lg', onClick: openNext },
        { label: '스토리 목록', cls: 'ghost', onClick: () => UI.show('story') }
      ]
    });
  };

  S.diffSegHTML = function (cur, attrName) {
    const a = attrName || 'diff';
    const isHard = cur === 'hard';
    return `<div class="diff-seg" role="tablist" aria-label="스토리 난이도 선택">` +
      `<button type="button" class="diff-btn ${!isHard ? 'active' : ''}" data-${a}="normal" role="tab" aria-selected="${!isHard}">⚔ 일반</button>` +
      `<button type="button" class="diff-btn hard ${isHard ? 'active' : ''}" data-${a}="hard" role="tab" aria-selected="${isHard}">🔥 최고 난이도</button>` +
      `</div>`;
  };

  /* v17: 스토리 목록 카드의 한 줄 추천 배지 — 💡 추천: {속성 아이콘} {짧은 스타일} */
  function storyGuideLine(st) {
    const gd = st && st.guide; if (!gd || !gd.attrs || !gd.attrs.length) return '';
    return `<div class="story-guide-line"><span class="sg-lbl">💡 추천:</span>${gd.attrs.map(a => `<span class="sg-gem r${a}" title="${UI.esc((MD.ATTRS[a] || {}).name || a)} 속성">${a}</span>`).join('')}<span class="sg-style">${UI.esc(gd.style || '')}</span></div>`;
  }

  renderers.story = function () {
    /* v48: 원작 퀘스트 허브 (MD.Orig.Quest — G1 파르카의 제왕 · 랜덤 드래프트 챌린지 · 오늘의 미션)
       기존 에린 연대기 30장은 renderers.classicStory 로 그대로 보존한다(허브의 "클래식 스토리" 버튼으로 진입). */
    if (MD.Orig && MD.Orig.Quest && MD.Orig.Quest.renderStoryTab) { MD.Orig.Quest.renderStoryTab(); return; }
    renderers.classicStory();
  };
  renderers.classicStory = function () {
    /* v33: 스토리 탭 진입 시 원격 난이도 제어를 확인 (웹 빌드 전용 web-stats.js · 15초 쿨다운 · 미니앱은 없어도 안전) */
    try { if (MD.Stats && MD.Stats.checkRemoteDiff) MD.Stats.checkRemoteDiff(); } catch (e) { }
    const el = document.getElementById('screen-story');
    const visStory = visibleStoryList();
    const cleared = visStory.filter(x => Core.story.cleared.includes(x.no)).length, total = visStory.length;
    const diff = S.getStoryDiff();
    const isHard = diff === 'hard';
    const bossNos = visibleBossNos();
    const bossCleared = bossNos.filter(no => Core.story.hardCleared.includes(no)).length;
    const isOwnerNow = coreIsOwner();
    /* v32: 진행할 스토리(시즌·장) 최상단 자동 정렬 — 현재 모드(일반 / 🔥 최고 난이도) 기준 */
    /*  진행할 장: 일반 = 해금·미클리어 중 가장 작은 번호 / 최고 난이도 = 최고 난이도 대상 장(rewardCard·hard) 중 해금·하드 미클리어의 가장 작은 번호
        (하드 미클리어 장이 없으면 일반 기준과 동일 · 전 장을 다 깼으면 null → 수령 대기 시즌이 최상단) */
    const storyTargetNo = (function () {
      if (isHard) {
        const hardLeft = visStory.filter(st => (st.rewardCard || st.hard) && stageUnlocked(st.no) && !Core.story.hardCleared.includes(st.no));
        if (hardLeft.length) return Math.min.apply(null, hardLeft.map(st => st.no));
      }
      const normalLeft = visStory.filter(st => stageUnlocked(st.no) && !Core.story.cleared.includes(st.no));
      return normalLeft.length ? Math.min.apply(null, normalLeft.map(st => st.no)) : null;
    })();
    const stageDoneNow = st => isHard ? Core.story.hardCleared.includes(st.no) : Core.story.cleared.includes(st.no);
    const allStoryCleared = visStory.every(stageDoneNow);
    /*  시즌 정렬 키: 0 진행 중인 시즌(진행할 장이 속한 시즌 · 전 장 클리어 시 수령 대기 보너스 시즌)
        → 1 수령 가능한 완주 보너스 시즌 → 2 아직 깰 장이 남은 시즌 → 3 모두 클리어·수령 완료 (동순위는 시즌 번호 오름차순) */
    const seasonSortKey = (sn) => {
      const list = MD.STORY.filter(x => x.season === sn.id);
      const claimable = seasonAllCleared(sn) && !seasonClaimed(sn);
      const hasTarget = storyTargetNo != null && list.some(x => x.no === storyTargetNo);
      const hasLeft = list.some(st => !stageDoneNow(st));
      if (allStoryCleared) return claimable ? 0 : (hasLeft ? 2 : 3);
      return hasTarget ? 0 : (claimable ? 1 : (hasLeft ? 2 : 3));
    };
    const orderedSeasons = visibleSeasonList().map((sn, i) => ({ sn, i, k: seasonSortKey(sn) }))
      .sort((a, b) => (a.k - b.k) || ((Number(a.sn.id) || 0) - (Number(b.sn.id) || 0)) || (a.i - b.i))
      .map(x => x.sn);
    /*  시즌 내부 장 정렬 키: 0 진행할 장(맨 위) → 1 아직 안 깬 해금 장 → 2 잠긴 장 → 3 이미 클리어한 장 (무리 안은 번호 오름차순) */
    const storyStageKey = (st) => {
      const unlocked = stageUnlocked(st.no);
      if (storyTargetNo != null && st.no === storyTargetNo) return 0;
      if (isHard) { if (unlocked && !Core.story.hardCleared.includes(st.no)) return 1; }
      else if (unlocked && !Core.story.cleared.includes(st.no)) return 1;
      return unlocked ? 3 : 2;
    };
    const orderedStages = (list) => list.map((st, i) => ({ st, i, k: storyStageKey(st) }))
      .sort((a, b) => (a.k - b.k) || ((Number(a.st.no) || 0) - (Number(b.st.no) || 0)) || (a.i - b.i))
      .map(x => x.st);
    /* v26: 🎚️ 1~10단계 난이도 배율 (기본 6단계 ×1.12, GM 탭에서 조절) */
    const diffLv = Core.storyDiffLevel(), diffInf = Core.storyDiffInfo(diffLv);
    const diffLevelChip = `<span class="chip diff-lv-chip" id="story-diff-level-chip" title="스토리 난이도 ${diffLv}단계 — 보스 HP ×${diffInf.mult.toFixed(2)} (${UI.esc(diffInf.name)})">🎚️ 난이도 Lv.${diffLv} ×${diffInf.mult.toFixed(2)}</span>`;
    let html = subHead('📖 에린 연대기', `스토리 모드 · ${cleared}/${total}장 클리어 · 👑 보스 한정 ${bossCleared}/${bossNos.length} 획득`) +
      `<div class="sub-body">` +
      `<div class="diff-bar glass ${isHard ? 'hard' : ''}">` +
        `<div class="db-lbl">난이도</div>` + S.diffSegHTML(diff, 'diff') + diffLevelChip +
        `<div class="db-info">${isHard ? `🔥 최고 난이도 · 보스 HP 상향 + 강화 AI·패시브 · <b>${bossNos.join('·')}장 보스를 최고 난이도로 격파하면 👑 보스 한정 카드 획득!</b>` : `⚔ 일반 난이도 · 다음 장 해금 · <b>일반 난이도에서는 👑 보스 한정 카드가 지급되지 않습니다</b>`}${diffLv !== (MD.STORY_DIFF_DEFAULT || 6) ? ` <span class="diff-custom-note">🎚️ 현재 ${diffLv}단계(×${diffInf.mult.toFixed(2)}) 적용 중 — 기본 ${MD.STORY_DIFF_DEFAULT || 6}단계 기준</span>` : ''}</div>` +
      `</div>` +
      `<div class="glass" style="padding:10px 12px;font-size:12px;color:#e2dac8;line-height:1.5">🎭 <b style="color:#ffe9b0">스토리 진행</b> — 각 장의 보스를 이기면 다음 장이 해금됩니다. <b style="color:#ffe9b0">초회 클리어</b> 시 골드·💎·✨별빛·전용 카드·<b>전용 카드팩</b>을 받고, 이미 깬 장도 다시 이기면 <b style="color:#ffe9b0">반복 파밍 보상</b>(골드·💎·✨)을 받습니다.${isHard ? ` <span style="color:#ffb0bd">🔥 최고 난이도는 현재 해금된 장이면 바로 도전할 수 있습니다.</span>` : ''}</div>`;
    orderedSeasons.forEach(sn => {
      const list = MD.STORY.filter(x => x.season === sn.id);
      const sc = seasonCleared(sn), all = seasonAllCleared(sn), claimed = seasonClaimed(sn);
      const hardInSeason = list.filter(x => x.rewardCard);
      const hidden = MD.isHiddenSeason(sn);
      const ownerPrev = hidden && isOwnerNow;   /* 👑 관리자 미리보기 */
      /* v23: 히든 시즌 5 — 완주 보상 ✨ ??? (미지의 대보상) / 관리자 확인 텍스트 */
      const bonusMystery = hidden && !isOwnerNow && !claimed;
      const bonusTxtHtml = bonusMystery
        ? `<b>시즌 완주 보상</b> · <span class="chip mystery" data-mystery="season">${UI.esc(MD.HIDDEN_MYSTERY_BONUS)}</span>`
        : (ownerPrev
          ? `<b>시즌 완주 보상</b> · ${UI.esc(sn.bonusText)} <span class="admin-preview-note" data-admin-preview="season-bonus">(관리자 확인: 미지의 대보상 — 실제 ${UI.esc(sn.bonusText)})</span>`
          : `<b>시즌 완주 보너스</b> · ${UI.esc(sn.bonusText)}`);
      if (hidden && !isOwnerNow && seasonUnlocked(sn.id)) {
        const unlockMsg = Number(sn.id) === 6 ? (MD.SEASON6_UNLOCK_MSG || MD.HIDDEN_UNLOCK_MSG) : MD.HIDDEN_UNLOCK_MSG;
        const bannerId = Number(sn.id) === 6 ? 'season6-unlock-banner' : 'hidden-unlock-banner';
        html += `<div class="hidden-unlock-banner" id="${bannerId}" data-season="${sn.id}">${UI.esc(unlockMsg)}</div>`;
      }
      html += `<div class="season-head ${hidden ? 'season-hidden' : ''}" data-season-head="${sn.id}">
          <div class="sh-title"><b>${UI.esc(sn.sub)}</b>${ownerPrev ? '<span class="admin-prev-badge" id="admin-preview-badge">👑 관리자 미리보기</span>' : ''}<span class="sh-cnt">${sc}/${list.length} 클리어${hardInSeason.length ? ` · 🔥 ${hardInSeason.filter(x => Core.story.hardCleared.includes(x.no)).length}/${hardInSeason.length}` : ''}</span></div>
          <div class="sh-desc">${UI.esc(sn.desc)}</div>
          <div class="season-bonus ${all ? 'ready' : ''} ${claimed ? 'claimed' : ''}">
            <span class="sb-ico">${claimed ? '✔' : (bonusMystery ? '❓' : '🎁')}</span>
            <span class="sb-txt">${bonusTxtHtml}</span>
            ${claimed ? '<span class="sb-done">수령 완료</span>' : (all ? `<button class="btn sm sb-btn" data-season-claim="${sn.id}">보너스 받기!</button>` : `<span class="sb-prog">${sc}/${list.length}</span>`)}
          </div>
        </div>
        <div class="story-list">` +
        orderedStages(list).map(st => {
          const unlocked = stageUnlocked(st.no);
          const isCleared = Core.story.cleared.includes(st.no);
          const isHardCleared = Core.story.hardCleared.includes(st.no);
          const isTarget = storyTargetNo != null && st.no === storyTargetNo;
          const nextTarget = isHard ? (unlocked && !isHardCleared) : (!isCleared && unlocked);
          const rc = st.rewardCard ? MD.CARD[st.rewardCard] : null;
          const chHidden = hidden && MD.isHiddenSeasonId(st.season);
          const pendingMystery = chHidden && !isOwnerNow && !isCleared;   /* v23: 클리어 전 보상은 ??? 숨은 보상 */
          const hardMystery = chHidden && !isOwnerNow && !!rc && !isHardCleared;
          const rewardChips = pendingMystery
            ? `<span class="chip mystery" data-mystery="reward">${UI.esc(MD.HIDDEN_MYSTERY_REWARD)}</span><span class="mystery-note">${UI.esc(MD.HIDDEN_MYSTERY_NOTE)}</span>`
            : `<span class="chip gold">💰 ${fmt(st.reward.gold)}</span><span class="chip">💎 ${st.reward.gems}</span><span class="chip" style="color:#e2c4ff">✨ ${st.reward.starlight || 0}</span><span class="chip">🎁 ${UI.esc((MD.PACK_BY_ID[st.reward.pack] || {}).short || '팩')}</span>`;
          let bossChip = '';
          if (rc) {
            if (hardMystery) bossChip = `<span class="chip boss-excl locked" data-boss-chip="${st.no}">${UI.esc(MD.HIDDEN_MYSTERY_CARD)}</span>`;
            else if (chHidden && isOwnerNow) bossChip = `<span class="chip boss-excl ${isHardCleared ? 'owned' : 'locked'}" data-boss-chip="${st.no}">👑 한정: ${UI.esc(rc.name)} ${isHardCleared ? '✅ 획득 완료' : '🔒 최고 난이도 격파'}</span><span class="admin-preview-note" data-admin-preview="card">(관리자 확인: 숨은 한정 카드 — 실제 ${UI.esc(rc.name)})</span>`;
            else bossChip = `<span class="chip boss-excl ${isHardCleared ? 'owned' : 'locked'}" data-boss-chip="${st.no}">👑 한정: ${UI.esc(rc.name)} ${isHardCleared ? '✅ 획득 완료' : '🔒 최고 난이도 격파'}</span>`;
          }
          const adminLine = (chHidden && isOwnerNow)
            ? `<div class="admin-preview-note" data-admin-preview="reward">(관리자 확인: 숨은 보상 — 실제 💰 ${fmt(st.reward.gold)} · 💎 ${st.reward.gems} · ✨ ${st.reward.starlight || 0} · 🃏 ${UI.esc((MD.CARD[st.reward.card] || {}).name || '')} · 🎁 ${UI.esc((MD.PACK_BY_ID[st.reward.pack] || {}).name || '팩')})</div>`
            : '';
          return `<div class="story-card ${unlocked ? '' : 'locked'} ${(isCleared || isHardCleared) ? 'cleared' : ''} ${isHard ? 'hard-view' : ''} ${chHidden ? 'hidden-chapter' : ''} ${isTarget ? 'next-target' : ''}" data-stage="${st.no}"${isTarget ? ' data-next-target="1"' : ''}>
            <div class="story-portrait"><img src="${MD.Art.url(st.bossImg)}" alt=""></div>
            <div class="story-info">
              <div class="st">${UI.esc(st.title)}${chHidden && isOwnerNow ? ' <span class="admin-prev-badge sm">👑 관리자 미리보기</span>' : ''}</div>
              <div class="bn">${unlocked ? UI.esc(st.bossName) : '🔒 잠겨 있음 — ' + (st.no - 1) + '장 클리어 필요'}</div>
              <div class="ds">${UI.esc(st.desc)}</div>
              ${storyGuideLine(st)}
              <div class="rw"><span class="chip attr-${['G', 'M', 'L', 'D', 'N'][(st.no - 1) % 5]}">✦ ${UI.esc(isHard && st.hard ? st.hard.passiveText : st.passiveText)}</span><span class="chip story-hp-chip" data-story-hp="${st.no}">❤ ${Core.storyBossHp(isHard && st.hard ? st.hard.bossHp : st.bossHp)}</span>${rewardChips}${bossChip}</div>
              ${adminLine}
            </div>
            ${isTarget ? '<span class="story-badge target" data-target-badge="1">▶ 지금 진행할 스토리</span>' : (isHard ? (isHardCleared ? '<span class="story-badge hard-ok">🔥 최고 클리어</span>' : (unlocked ? '<span class="story-badge hard">🔥 도전!</span>' : '<span class="story-badge no">🔒</span>')) : (isCleared ? '<span class="story-badge ok">✔ 클리어</span>' : (unlocked ? (nextTarget ? '<span class="story-badge boss">도전!</span>' : '') : '<span class="story-badge no">🔒</span>')))}
          </div>`;
        }).join('') + `</div>`;
    });
    html += `</div>`;
    el.innerHTML = html;
    bindBack(el);
    el.querySelectorAll('[data-diff]').forEach(b => { b.onclick = () => { AU.click(); S.setStoryDiff(b.dataset.diff); renderers.story(); }; });
    el.querySelectorAll('.story-card').forEach(c => {
      c.onclick = () => { AU.click(); S.openStoryModal(+c.dataset.stage); };
    });
    el.querySelectorAll('[data-season-claim]').forEach(b => {
      b.onclick = (e) => { e.stopPropagation(); AU.click(); S.claimSeasonBonus(+b.dataset.seasonClaim); };
    });
  };

  S.openStoryModal = function (no) {
    const st = MD.STORY.find(x => x.no === no); if (!st) return;
    /* v23: 시즌 4 미클리어 일반 유저에게는 히든 시즌 5 장을 열어 주지 않는다 */
    if (MD.isHiddenSeasonId(st.season) && !seasonUnlocked(st.season)) { UI.toast('이전 스테이지를 먼저 클리어해야 해금됩니다'); return; }
    if (!stageUnlocked(no)) { UI.toast('이전 스테이지를 먼저 클리어해야 해금됩니다'); return; }
    const deck = Core.activeDeck();
    const diff = S.getStoryDiff();
    const isHard = diff === 'hard';
    const cleared = Core.story.cleared.includes(no);
    const hardCleared = Core.story.hardCleared.includes(no);
    const rw = st.reward, rep = rw.repeat || { gold: Math.round(rw.gold * 0.4), gems: 0, starlight: 0 };
    const hc = hardCfg(st);
    const rc = st.rewardCard ? MD.CARD[st.rewardCard] : null;
    /* v23: 히든 시즌 5 — 미클리어 일반 유저에게는 보상 정체를 가린다 (관리자는 확인 텍스트와 함께 공개) */
    const snM = MD.storySeason(st.no);
    const chHidden = !!(snM && MD.isHiddenSeason(snM));
    const isOwnerNow = coreIsOwner();
    const adminPrev = chHidden && isOwnerNow;
    const pendingMystery = chHidden && !isOwnerNow && !cleared;
    const hardMystery = chHidden && !isOwnerNow && !!rc && !cleared && !hardCleared;
    const pText = isHard && st.hard ? '🔥 최고 난이도 · ' + hc.passiveText : st.passiveText;
    /* v26: 현재 적용 중인 난이도 단계(1~10)의 배율을 딱 한 번 곱한 보스 HP */
    const diffLv = Core.storyDiffLevel(), diffInf = Core.storyDiffInfo(diffLv);
    const normalHpShown = Core.storyBossHp(st.bossHp);
    const bossHpShown = isHard ? hc.bossHp : normalHpShown;
    const diffBadge = diffLv !== (MD.STORY_DIFF_DEFAULT || 6)
      ? ` <span class="chip diff-lv-chip" id="story-diff-badge" title="스토리 난이도 ${diffLv}단계 — 보스 HP ×${diffInf.mult.toFixed(2)}">🎚️ 난이도 Lv.${diffLv} ×${diffInf.mult.toFixed(2)}</span>` : '';
    /* v17: 공략 가이드 · 추천 덱 + 현재 내 덱 상성 한 줄 체크 */
    const gd = st.guide || { attrs: [], style: '', tips: [], hardTip: '' };
    const recAttrs = (gd.attrs || []).filter(a => MD.ATTRS[a]);
    const deckAttrSet = Core.deckAttrSet(deck.cards);
    const overlap = recAttrs.filter(a => deckAttrSet.has(a)).length;
    const synCls = overlap >= 2 ? 'best' : (overlap >= 1 ? 'good' : 'none');
    const synHead = overlap >= 2 ? '🔥 최적 상성!' : (overlap >= 1 ? '✅ 현재 덱 상성 유리!' : '💡 추천 속성 카드가 포함된 덱으로 바꿔 보세요.');
    const synNote = overlap >= 1 ? ` <small>추천 속성 ${overlap}개 일치</small>` : '';
    const guideBox = `<div class="glass story-guide-box" id="story-guide-box" style="padding:10px 12px;font-size:12px;margin-bottom:8px;display:flex;flex-direction:column;gap:6px">
        <div class="sg-head"><b>🧭 공략 가이드 · 추천 덱</b><span class="sg-style-tag">${UI.esc(gd.style || '')}</span></div>
        <div class="sg-attrs"><span class="sg-lbl">추천 속성</span>${recAttrs.map(a => `<span class="chip attr-${a} sg-chip">${(MD.ATTRS[a] || {}).name || a} ${a}</span>`).join('')}</div>
        <ul class="sg-tips">${(gd.tips || []).map(t => `<li>${UI.esc(t)}</li>`).join('')}${isHard && gd.hardTip ? `<li class="sg-hardtip">🔥 최고 난이도 팁: ${UI.esc(gd.hardTip)}</li>` : ''}</ul>
        <div class="sg-syn ${synCls}" id="story-synergy"><span>${synHead}</span>${synNote}</div>
        <div class="sg-actions"><button type="button" class="btn sm" id="st-recdeck">⭐ 내 최강 추천 덱</button><span class="sg-rec-note">보유 카드 중 최고 등급·최적 밸런스 12장으로 즉시 편성 · 아래 <b>덱 변경</b>으로 직접 조정할 수 있어요.</span></div>
      </div>`;
    const adminCardNote = adminPrev && rc ? ` <span class="admin-preview-note" data-admin-preview="card">(관리자 확인: 숨은 한정 카드 — 실제 ${UI.esc(rc.name)})</span>` : '';
    const hardNote = rc ? (hardMystery
      ? `<div class="glass boss-reward-box mystery-hard-box" style="padding:8px 12px;font-size:12px;margin-bottom:8px;display:flex;flex-direction:column;gap:4px">
           <div><span class="boss-excl-badge sm">👑 보스 한정</span> <b style="color:#ffd0d8">${UI.esc(MD.HIDDEN_MYSTERY_CARD)}</b> <span class="chip boss-excl locked">🔒 최고 난이도 격파 시 획득</span></div>
           <div style="color:var(--dim)">획득처: 스토리 ${st.no}장 「${UI.esc(st.title)}」 🔥 최고 난이도 클리어 — 팩·조합소 획득 불가! 정체는 격파하는 순간 공개됩니다.</div>
         </div>`
      : isHard
      ? `<div class="glass boss-reward-box ${hardCleared ? 'done' : ''}" style="padding:8px 12px;font-size:12px;margin-bottom:8px;display:flex;flex-direction:column;gap:4px">
           <div><span class="boss-excl-badge sm">👑 보스 한정</span> <b style="color:#ffd0d8">${UI.esc(rc.name)}</b> ${hardCleared ? '<span class="chip ok">✅ 획득 완료</span>' : '<span class="chip boss-excl locked">🔒 최고 난이도 격파 시 획득</span>'}${adminCardNote}</div>
           <div style="color:var(--dim)">획득처: 스토리 ${st.no}장 「${UI.esc(st.title)}」 🔥 최고 난이도 클리어 — 팩·조합소 획득 불가!</div>
         </div>`
      : `<div class="glass boss-reward-box" style="padding:8px 12px;font-size:12px;margin-bottom:8px;display:flex;flex-direction:column;gap:4px">
           <div><span class="boss-excl-badge sm">👑 보스 한정</span> <b style="color:#ffd0d8">${UI.esc(rc.name)}</b> <span class="chip boss-excl locked">🔒 최고 난이도 전용</span>${adminCardNote}</div>
           <div style="color:var(--dim)">획득처: 스토리 ${st.no}장 「${UI.esc(st.title)}」 🔥 최고 난이도 클리어 — 일반 난이도에서는 지급되지 않습니다.</div>
         </div>`) : '';
    const actualRewardStr = `💰 ${fmt(rw.gold)} · 💎 ${rw.gems} · ✨ ${rw.starlight || 0} · 🃏 ${UI.esc(MD.CARD[rw.card].name)} · 🎁 ${UI.esc((MD.PACK_BY_ID[rw.pack] || {}).name || '팩')}`;
    const rewardBoxHtml = pendingMystery
      ? `<div class="glass mystery-reward-box" id="story-mystery-reward" style="padding:8px 12px;font-size:12px;margin-bottom:8px;display:flex;flex-direction:column;gap:4px">
        <div><b style="color:#ffe9b0">내 덱</b> ${attrDots(deck.cards)} ${UI.esc(deck.name)} (${deck.cards.length}/12)</div>
        <div class="mystery-line"><span class="chip mystery" data-mystery="reward">${UI.esc(MD.HIDDEN_MYSTERY_REWARD)}</span> <span class="mystery-note">${UI.esc(MD.HIDDEN_MYSTERY_NOTE)}</span></div>
        <div style="color:var(--dim)">봉인된 전리품 — 클리어하면 <b>🎁 숨은 보상 개봉!</b> 연출과 함께 실제 보상이 공개됩니다.</div>
      </div>`
      : `<div class="glass" style="padding:8px 12px;font-size:12px;margin-bottom:8px;display:flex;flex-direction:column;gap:4px">
        <div><b style="color:#ffe9b0">내 덱</b> ${attrDots(deck.cards)} ${UI.esc(deck.name)} (${deck.cards.length}/12)</div>
        <div><b style="color:#ffd35e">초회 클리어 보상</b>${cleared ? ' <span style="color:var(--dim)">(수령 완료)</span>' : ''} ${actualRewardStr}</div>
        ${adminPrev ? `<div class="admin-preview-note" data-admin-preview="reward">(관리자 확인: 숨은 보상 — 실제 ${actualRewardStr})</div>` : ''}
        <div><b style="color:#9fefff">반복 클리어 보상</b> 💰 ${fmt(rep.gold)} G · 💎 ${rep.gems || 0} · ✨ ${rep.starlight || 0} <span style="color:var(--dim)">(매 승리마다)</span></div>
      </div>`;
    UI.modal(`<h3>${UI.esc(st.sub)} — ${UI.esc(st.title)}${adminPrev ? ' <span class="admin-prev-badge sm" id="admin-preview-badge">👑 관리자 미리보기</span>' : ''}${diffBadge}</h3>
      <div style="margin-bottom:8px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">${S.diffSegHTML(diff, 'mdiff')}<span class="chip diff-lv-chip" id="story-modal-diff-chip" title="스토리 난이도 ${diffLv}단계 — 보스 HP ×${diffInf.mult.toFixed(2)}">🎚️ 난이도 ${diffLv}단계 ×${diffInf.mult.toFixed(2)}</span></div>
      <div style="display:flex;gap:12px;align-items:center;margin-bottom:10px">
        <div class="story-portrait" style="width:96px;height:96px"><img src="${MD.Art.url(st.bossImg)}" alt=""></div>
        <div style="flex:1;min-width:0">
          <div class="bn" style="font-size:15px">${UI.esc(st.bossName)} ${isHard ? '<span class="boss-excl-badge sm">🔥 최고 난이도</span>' : ''}</div>
          <div class="detail-lore" style="margin:4px 0 6px">“${UI.esc(st.quote)}”</div>
          <div class="chip attr-${['G', 'M', 'L', 'D', 'N'][(st.no - 1) % 5]}">✦ ${UI.esc(pText)}</div>
          <div class="chip ${isHard ? 'boss-excl' : ''}" id="story-boss-hp-chip" data-boss-hp="${bossHpShown}" data-boss-hp-base="${isHard ? hc.bossHpBase : st.bossHp}">❤ 보스 HP ${bossHpShown}${isHard ? ` <span style="opacity:.8">(일반 ${normalHpShown} → +${bossHpShown - normalHpShown})</span>` : ''}${diffLv !== 5 ? ` <span style="opacity:.8">· 기본 ${isHard ? hc.bossHpBase : st.bossHp} ×${diffInf.mult.toFixed(2)}</span>` : ''}</div>
        </div>
      </div>
      ${st.lore ? `<div class="detail-lore" style="margin-bottom:6px;font-size:12px">${UI.esc(st.lore)}</div>` : ''}
      <div style="font-size:12.5px;color:#d9d0c0;line-height:1.5;margin-bottom:8px">${UI.esc(st.desc)}${isHard && st.hard ? ` <b style="color:#ffb0bd">🔥 최고 난이도: ${st.hard.ai === 'master' ? '마스터' : '중급'} AI + 강화 패시브${rc ? ` + ${(hardMystery ? '숨은 보스 전용 카드 「???」' : `보스 전용 카드 「${UI.esc(rc.name)}」`)}` : ''} 사용!</b>` : ''}</div>
      ${guideBox}
      ${rewardBoxHtml}
      ${hardNote}
      <div class="modal-actions"><button class="btn ghost" id="st-deck">덱 변경</button><button class="btn ghost" id="st-cancel">취소</button><button class="btn lg ${isHard ? 'boss-go' : ''}" id="st-go">${isHard ? '🔥 최고 난이도 전투 시작!' : '⚔ 전투 시작!'}</button></div>`,
      { onMount: (m) => {
        m.querySelectorAll('[data-mdiff]').forEach(b => { b.onclick = () => { AU.click(); S.setStoryDiff(b.dataset.mdiff); UI.closeModal(); S.openStoryModal(no); }; });
        const recBtn = m.querySelector('#st-recdeck');
        if (recBtn) recBtn.onclick = () => {
          const res = S.applyRecommendedDeck(no);
          if (!res) return;
          UI.closeModal();
          S.openStoryModal(no);   /* 내 덱 · 상성 배지 즉시 갱신 */
          UI.toast(res.toast, 3200);
        };
        m.querySelector('#st-deck').onclick = () => { UI.closeModal(); UI.show('deck'); };
        m.querySelector('#st-cancel').onclick = () => UI.closeModal();
        m.querySelector('#st-go').onclick = () => { UI.closeModal(); S.startStoryBattle(no, isHard); };
      } });
  };

  /* v17: 스토리 모달 '⭐ 내 최강 추천 덱' — 보유 카드 중 추천 속성 + 최고 등급 + 최적 밸런스 12장으로 즉시 편성 */
  S.applyRecommendedDeck = function (no) {
    const st = MD.STORY.find(x => x.no === no); if (!st) return null;
    const gd = st.guide || {};
    const active = Core.activeDeck();
    let idx = -1, slot = null;
    if (active.key && active.key.indexOf('slot:') === 0) {
      idx = Core.decks.slots.findIndex(s => 'slot:' + s.id === active.key);
      if (idx >= 0) slot = Core.decks.slots[idx];
    }
    if (!slot) {
      idx = Core.decks.slots.findIndex(s => !s.cards.length);
      if (idx < 0) idx = 0;
      slot = Core.decks.slots[idx];
    }
    const keep = (slot.hold || []).filter(id => slot.cards.includes(id) && Core.hasCard(id));
    const res = Core.buildRecommendedDeck({ preferAttrs: gd.attrs || [], keep: keep, count: 12 });
    if (!res || !res.cards.length) { UI.toast('편성할 수 있는 보유 카드가 없습니다'); return null; }
    const wasEmpty = !slot.cards.length;
    slot.cards = res.cards.slice();
    slot.hold = (slot.hold || []).filter(h => res.cards.includes(h));
    if (wasEmpty || !slot.name || slot.name === '커스텀 덱') slot.name = ('추천 · ' + st.title).slice(0, 18);
    slot.stats = slot.stats || { w: 0, l: 0 };
    Core.decks.active = idx; Core.decks.activeKey = 'slot:' + slot.id;
    Core.saveDecks();
    try { AU.card(); } catch (e) { }
    const full = res.cards.length >= 12;
    const summary = Core.raritySummary(res.counts);
    const toast = '⭐ ' + (full ? '추천 속성 + 보유 최강 12장 편성!' : '보유 최강 ' + res.cards.length + '장 편성!') + (summary ? ' (' + summary + ')' : '');
    return { slot: idx, cards: res.cards, counts: res.counts, toast: toast };
  };

  S.startStoryBattle = function (no, hard) {
    const st = MD.STORY.find(x => x.no === no); if (!st) return;
    /* v23: 시즌 4 미클리어 일반 유저는 히든 시즌 5 전투를 직접 시작할 수 없다 (관리자 미리보기·해금 후에만 허용) */
    if (MD.isHiddenSeasonId(st.season) && !seasonUnlocked(st.season)) { UI.toast('이전 스테이지를 먼저 클리어해야 해금됩니다'); return; }
    const isHard = !!hard;
    const deck = Core.activeDeck();
    const errs = Core.validateDeck(deck.cards); if (errs.length) { UI.toast(errs[0]); return; }
    const sv = storyStageView(st, isHard);
    /* v47: 특수 승리 조건(objective) · 시작 배치(setup) · scriptedAi 훅 전달 (Phase 3 G1 데이터 대비) */
    const stMeta = { stage: sv, hard: isHard, aiLevel: sv.ai, deckRef: deck.key, deckCards: deck.cards.slice(),
      objective: st.objective || null, setup: st.setup || null, scriptedAi: st.scriptedAi || null, dayEffect: null };
    const state = E.newGame({
      seed: rndInt(1e9) + 1, mode: 'story', meta: stMeta,
      p0: { uid: Core.me.uid, name: Core.me.name, heroImg: Core.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: deck.cards, deckName: deck.name, heroClass: Core.heroClassId(), heroSkin: Core.heroSkinId() },
      p1: { uid: 'boss' + no, name: st.bossName, heroImg: st.bossImg, heroName: st.title, deck: sv.deck, deckName: isHard ? '🔥 최고 난이도 보스 덱' : '보스 덱', isAI: true, ai: sv.ai, passive: sv.passive, boardBuff: sv.passive && sv.passive.boardBuff, bossHp: sv.bossHp }
    });
    MD.Battle.start({
      state, myIdx: 0, mode: 'story', meta: stMeta,
      onFinish: (win, s) => S.finishStoryBattle(no, win, s, { deckRef: deck.key, deckCards: deck.cards.slice(), hard: isHard }),
      onForfeit: () => { }
    });
  };

  S.finishStoryBattle = function (no, win, s, extra) {
    /* v17: 보상 처리 중 어떤 예외가 나도 승리/패배 결과 화면은 반드시 뜨도록 전체를 감싼다 (전투 종료 화면 멈춤 방지) */
    try {
    const st = MD.STORY.find(x => x.no === no);
    const isHard = !!(extra && extra.hard);
    const streak = recordCommon(win, 'story', extra, win ? 45 : 15);
    const rw = st.reward, rep = rw.repeat || { gold: Math.round(rw.gold * 0.4), gems: 0, starlight: 0 };
    if (win) {
      Core.missionEvent('win_story', 1);
      const first = !Core.story.cleared.includes(no);
      const firstHard = isHard && !Core.story.hardCleared.includes(no);
      const wasHiddenUnlocked = hiddenSeasonUnlocked();
      const wasSeason6Unlocked = seasonUnlocked(6);
      hiddenUnlockSeen = false;   /* v23: 새 클리어 시 해금 연출 상태 초기화 */
      season6UnlockSeen = false;  /* v73: 시즌 6 해금 연출 상태 초기화 */
      const chHidden = MD.isHiddenSeasonId(st.season);
      const isOwnerNow = coreIsOwner();
      const mysteryOn = chHidden && !isOwnerNow;   /* v23: 일반 유저 — 시즌 5 보상은 ❓ 숨은 보상 */
      const rewards = [];
      if (first) {
        Core.story.cleared.push(no); Core.saveStory();
        Core.addGold(rw.gold); rewards.push({ txt: '💰 +' + fmt(rw.gold) + ' G' });
        Core.addGems(rw.gems); rewards.push({ txt: '💎 +' + rw.gems });
        if (rw.starlight) { Core.addStarlight(rw.starlight); rewards.push({ txt: '✨ +' + rw.starlight }); }
        const res = Core.addCard(rw.card);
        rewards.push({ txt: res.isNew ? '🃏 ' + MD.CARD[rw.card].name + ' (NEW!)' : '🃏 ' + MD.CARD[rw.card].name + ' → ✨+' + res.starlight });
        if (rw.pack) rewards.push({ txt: '🎁 ' + ((MD.PACK_BY_ID[rw.pack] || {}).name || '보상 팩'), cls: 'pack' });
      } else {
        Core.addGold(rep.gold); if (rep.gems) Core.addGems(rep.gems); if (rep.starlight) Core.addStarlight(rep.starlight);
        rewards.push({ txt: '💰 +' + fmt(rep.gold) + ' G (반복 클리어)' });
        if (rep.gems) rewards.push({ txt: '💎 +' + rep.gems });
        if (rep.starlight) rewards.push({ txt: '✨ +' + rep.starlight });
      }
      /* v13: 👑 보스 한정 카드는 🔥 최고 난이도로 처음 격파(hardCleared 진입)할 때만 지급 */
      let bossReward = null;
      if (firstHard) {
        bossReward = Core.grantHardBossCard(no);
        if (bossReward) {
          rewards.push({ txt: '👑 최고 난이도 보스 한정 — ' + bossReward.card.name + (bossReward.isNew ? ' (NEW!)' : ' → ✨+' + bossReward.starlight), cls: 'boss-excl' });
        }
      } else if (isHard && st.rewardCard && MD.CARD[st.rewardCard]) {
        rewards.push({ txt: '🔥 최고 난이도 클리어 · 👑 ' + MD.CARD[st.rewardCard].name + ' 획득 완료', cls: 'boss-excl done' });
      }
      rewards.push({ txt: '⭐ EXP +45' });
      try { if (MD.Stats && MD.Stats.story) MD.Stats.story(no, isHard); } catch (e) { }
      if (streak && streak.streak >= 2) rewards.push({ html: streakBadgeHTML(streak), cls: 'streak' });
      const next = MD.STORY.find(x => x.no === no + 1);
      const unlockedNext = next && stageUnlocked(next.no);
      /* v15: STORY_SEASONS 항목의 키는 id (season 아님) — 키 오타 수정 */
      const sn = (MD.STORY_SEASONS || []).find(x => x.id === st.season);
      const seasonDone = sn && seasonAllCleared(sn) && !seasonClaimed(sn);
      /* v23: 시즌 4 최종장(24장) 클리어 순간 — 히든 시즌 5 해금 연출 */
      const hiddenJustUnlocked = !wasHiddenUnlocked && hiddenSeasonUnlocked() && st.season === 4 && no === 24;
      /* v73: 시즌 5 최종장(30장) 클리어 순간 — 히든 시즌 6 해금 연출 */
      const season6JustUnlocked = !wasSeason6Unlocked && seasonUnlocked(6) && st.season === 5 && no === 30;
      /* v23: 시즌 5 — 클리어 순간 🎁 숨은 보상 개봉! 모달로 실제 보상을 공개 */
      let pendingHiddenOpen = null;
      if (mysteryOn && first) {
        const items = ['💰 +' + fmt(rw.gold) + ' G', '💎 +' + rw.gems];
        if (rw.starlight) items.push('✨ +' + rw.starlight);
        items.push('🃏 ' + MD.CARD[rw.card].name + ' (NEW!)');
        if (rw.pack) items.push('🎁 ' + ((MD.PACK_BY_ID[rw.pack] || {}).name || '보상 팩') + ' ×1');
        if (bossReward) items.push('👑 최고 난이도 보스 한정 — ' + bossReward.card.name + (bossReward.isNew ? ' (NEW!)' : ' → ✨+' + bossReward.starlight));
        pendingHiddenOpen = { no: no, title: st.title, bossName: st.bossName, items: items, cardId: (bossReward && bossReward.card) ? bossReward.card.id : '', season: st.season };
      }
      const buttons = [];
      if (hiddenJustUnlocked) buttons.push({ label: '🌌 히든 시즌 5 입장', cls: 'lg', onClick: () => { S.showHiddenSeasonUnlock(5, () => { UI.show('story'); setTimeout(() => S.openStoryModal(25), 80); }); } });
      if (season6JustUnlocked) buttons.push({ label: '🌌 히든 시즌 6 입장', cls: 'lg', onClick: () => { S.showHiddenSeasonUnlock(6, () => { UI.show('story'); setTimeout(() => S.openStoryModal(31), 80); }); } });
      if (seasonDone) buttons.push({ label: '🎁 시즌 완주 보너스 받기!', cls: (hiddenJustUnlocked || season6JustUnlocked) ? '' : 'lg', onClick: () => { UI.show('story'); S.claimSeasonBonus(sn.id); } });
      if (first && rw.pack) {
        buttons.push({ label: '🎁 보상 팩 열기', cls: (seasonDone || hiddenJustUnlocked || season6JustUnlocked) ? '' : 'lg', onClick: () => {
          const rolled = Core.rollPack(rw.pack);
          const contents = Core.grantPackCards(rolled);
          Core.missionEvent('pack', 1); Core.stats.packs = (Core.stats.packs || 0) + 1; Core.saveStats();
          Packs.open(contents, { pack: MD.PACK_BY_ID[rw.pack], title: rw.pack === 'royal' ? '황실 전설 확정 보상 팩' : st.title + ' 보상 팩', onDone: () => { try { if (typeof S.afterStoryContinue === 'function') S.afterStoryContinue(no, next, unlockedNext); else { UI.show('story'); } } catch (e) { console.error('afterStoryContinue', e); UI.show('story'); } } });
        } });
      }
      if (next && unlockedNext && !hiddenJustUnlocked && !season6JustUnlocked) buttons.push({ label: '▶ ' + next.sub + ' 도전', cls: seasonDone ? '' : 'lg', onClick: () => { UI.show('story'); S.openStoryModal(next.no); } });
      buttons.push({ label: '스토리 목록', cls: 'ghost', onClick: () => UI.show('story') });
      const newBoss = !!(bossReward && bossReward.card);
      let overlayRewards;
      if (mysteryOn && first) {
        overlayRewards = [{ txt: MD.HIDDEN_MYSTERY_REWARD + ' — ' + MD.HIDDEN_MYSTERY_NOTE, cls: 'mystery' }, { txt: '⭐ EXP +45' }];
      } else overlayRewards = rewards.slice();
      if (hiddenJustUnlocked) overlayRewards.push({ txt: MD.HIDDEN_UNLOCK_MSG, cls: 'hidden-unlock' });
      if (season6JustUnlocked) overlayRewards.push({ txt: MD.SEASON6_UNLOCK_MSG, cls: 'hidden-unlock' });
      Packs.showResult({
        win: true,
        title: 'VICTORY',
        sub: (isHard ? '🔥 최고 난이도 · ' : '') + (st.objective && s && (s.winReason === 'objective' || s.winReason === 'fatigue') ? '🎯 ' + (st.objective.winText || '특수 조건 달성!') + ' · ' : '') + `“${st.winQuote}” — ${st.bossName} 격파!` + (first && next ? ` · 🔓 ${next.sub} 「${next.title}」 해금!` : '') + (hiddenJustUnlocked ? ' · 🌌 히든 시즌 5 해금!' : '') + (season6JustUnlocked ? ' · 🌌 히든 시즌 6 해금!' : ''),
        bossBanner: newBoss ? (mysteryOn ? '??? 숨은 한정 카드 획득! — 🎁 숨은 보상 개봉에서 확인!' : '최고 난이도 보스 한정 카드 획득! — ' + bossReward.card.name) : '',
        cardShow: (newBoss && !mysteryOn) ? UI.cardEl(bossReward.card.id, { lv: 1, w: 'clamp(140px, 36vw, 185px)', cls: 'res-boss-card' }).outerHTML : '',
        rewards: overlayRewards, buttons
      });
      if (newBoss && !mysteryOn) { try { AU.reveal('hero'); } catch (e) { } }
      if (pendingHiddenOpen) {
        const info = pendingHiddenOpen;
        info.cardShowHtml = info.cardId ? UI.cardEl(info.cardId, { lv: 1, w: 'clamp(124px, 32vw, 165px)', cls: 'res-boss-card' }).outerHTML : '';
        setTimeout(() => { try { S.showHiddenRewardOpen(info); } catch (e) { console.error('hiddenRewardOpen', e); } }, 650);
      }
      if (hiddenJustUnlocked) {
        setTimeout(() => { try { UI.toast(MD.HIDDEN_UNLOCK_MSG, 4200); } catch (e) { } }, 400);
        setTimeout(() => { try { if (AU.celebrate) AU.celebrate(); } catch (e) { } }, 520);
      }
      if (season6JustUnlocked) {
        setTimeout(() => { try { UI.toast(MD.SEASON6_UNLOCK_MSG, 4200); } catch (e) { } }, 400);
        setTimeout(() => { try { if (AU.celebrate) AU.celebrate(); } catch (e) { } }, 520);
      }
      if (seasonDone) { setTimeout(() => { try { if (AU.celebrate) AU.celebrate(); } catch (e) { } }, 700); setTimeout(() => UI.toast('🎉 ' + sn.name + ' 시즌 완주! 시즌 완주 보너스를 받을 수 있습니다!', 3600), 400); }
      else if (first && next && !hiddenJustUnlocked && !season6JustUnlocked) setTimeout(() => UI.toast('🔓 ' + next.sub + ' 「' + next.title + '」가 해금되었습니다!', 3200), 400);
      if (newBoss && !mysteryOn) setTimeout(() => UI.toast('👑 최고 난이도 보스 한정 카드 「' + bossReward.card.name + '」 획득!', 3600), 600);
      /* v94: 🔁 GM 연속 자동 — 승리 시 다음 장 자동 진입 (마지막 장·해금 연출·숨은 보상 개봉 시 정지) */
      try {
        const AO = MD.Orig && MD.Orig.AutoContinue;
        if (AO) {
          if (next && unlockedNext && !hiddenJustUnlocked && !season6JustUnlocked && !pendingHiddenOpen) {
            /* v96: 자동 진행 시 '🎁 보상 팩 열기' 버튼을 건너뛰므로 첫 클리어 보상 팩은 여기서 자동 개봉해 카드가 누락되지 않게 한다 */
            if (first && rw.pack && AO.isOn()) {
              try {
                const rolled = Core.rollPack(rw.pack);
                const got = Core.grantPackCards(rolled);
                Core.missionEvent('pack', 1); Core.stats.packs = (Core.stats.packs || 0) + 1; Core.saveStats();
                UI.toast('🎁 🔁 연속 자동 — 첫 클리어 보상 팩 자동 개봉! ' + got.map(function (g) { const c = MD.CARD[g.id]; return (c ? c.name : g.id) + (g.isNew ? ' (NEW!)' : ' → ✨+' + g.starlight); }).join(' · '), 3600);
              } catch (eP) { console.error('classic auto pack', eP); }
            }
            AO.schedule({ mode: 'classic', label: next.sub + ' 「' + next.title + '」 자동 도전', delay: 1500, run: function () { S.startStoryBattle(next.no, false); return !!(MD.Battle.state && MD.Battle.state.winner == null && MD.UI.current === 'battle'); } });
          } else if (!next) {
            AO.stopWithToast('🔁 연속 자동 정지 — 📚 클래식 스토리 ' + no + '장 완주!');
          } else {
            AO.stopWithToast('🔁 연속 자동 정지 — 📚 ' + (hiddenJustUnlocked ? '히든 시즌 해금 연출' : (season6JustUnlocked ? '히든 시즌 6 해금 연출' : '해금 연출·보상 확인이 필요합니다')));
          }
        }
      } catch (e) { }
    } else {
      Core.addGold(20); Core.addStarlight(5);
      Packs.showResult({
        win: false, title: 'DEFEAT', sub: (isHard ? '🔥 최고 난이도 · ' : '') + (st.objective && s && (s.winReason === 'objectiveFail' || s.winReason === 'turnLimit') ? '🎯 ' + (st.objective.loseText || '특수 조건 실패…') + ' · ' : '') + `“${st.loseQuote}” — ${st.bossName}에게 패배했습니다`,
        rewards: [{ txt: '💰 +20 G (위로금)' }, { txt: '✨ +5' }, { txt: '⭐ EXP +15' }],
        buttons: [
          { label: '다시 도전', cls: 'lg', onClick: () => { S.startStoryBattle(no, isHard); } },
          { label: '덱 변경', cls: 'ghost', onClick: () => UI.show('deck') },
          { label: '스토리 목록', cls: 'ghost', onClick: () => UI.show('story') }
        ]
      });
      /* v94: 🔁 GM 연속 자동 — 패배 시 정지 */
      try { if (MD.Orig && MD.Orig.AutoContinue) MD.Orig.AutoContinue.stopWithToast('🔁 연속 자동 정지 — 📚 클래식 ' + no + '장 패배'); } catch (e) { }
    }
    } catch (e) {
      console.error('finishStoryBattle error', e);
      try {
        MD.Packs.showResult({
          win: !!win, title: win ? 'VICTORY' : 'DEFEAT',
          sub: win ? '보스를 격파했습니다! (보상 처리 중 오류가 있어 보상은 일부 누락될 수 있습니다)' : '전투에서 패배했습니다.',
          rewards: [{ txt: '⚠ 보상 처리 오류: ' + ((e && e.message) || e) }],
          buttons: [
            { label: '스토리 목록', cls: 'lg', onClick: () => UI.show('story') },
            { label: '로비', cls: 'ghost', onClick: () => UI.show('lobby') }
          ]
        });
        UI.toast('⚠ 보상 처리 중 오류 — 전투는 정상 종료되었습니다', 3600);
      } catch (e2) {
        console.error('finishStoryBattle fallback error', e2);
        try { UI.toast('결과 화면 오류 — 스토리 목록으로 돌아갑니다', 3600); UI.show('story'); } catch (e3) { }
      }
    }
  };

  /* v23: 🎁 숨은 보상 개봉! — 시즌 5 클리어 순간 봉인된 전리품의 실제 정체를 공개하는 연출 모달 */
  S.showHiddenRewardOpen = function (info) {
    info = info || {};
    try { if (AU.reveal) AU.reveal('hero'); } catch (e) { }
    try { if (AU.celebrate) AU.celebrate(); } catch (e) { }
    const itemsHtml = (info.items || []).map(t => `<div class="hro-item">${UI.esc(t)}</div>`).join('');
    UI.modal(`<div class="hidden-reward-open" id="hidden-reward-modal" data-stage="${info.no || ''}">
        <div class="hro-eyebrow">HIDDEN REWARD · 시즌 ${Number(info.season) === 6 ? 6 : 5}</div>
        <h3 class="hro-title">🎁 숨은 보상 개봉!</h3>
        <div class="hro-sub">${UI.esc(info.title || '')} 「${UI.esc(info.bossName || '')}」 격파 — 봉인된 전리품의 정체가 밝혀졌습니다!</div>
        <div class="hro-items">${itemsHtml}</div>
        ${info.cardShowHtml ? `<div class="hro-card"><div class="hro-card-lbl">👑 숨은 보상 한정 카드</div>${info.cardShowHtml}</div>` : ''}
        <div class="modal-actions" style="justify-content:center"><button class="btn lg" id="hro-ok" type="button">확인</button></div>
      </div>`, { cls: 'hidden-reward-modal', abovePack: true, onMount: (m) => {
        const ok = m.querySelector('#hro-ok'); if (ok) ok.onclick = () => { try { AU.click(); } catch (e) { } UI.closeModal(); };
        if (info.cardShowHtml) { try { UI.bindTilt(m); } catch (e) { } }
      } });
  };

  /* v23~v73: 🌌 히든 시즌 해금 연출 모달 — 24장 클리어 → 시즌 5 · 30장 클리어 → 시즌 6 */
  S.showHiddenSeasonUnlock = function (sid, cb) {
    if (typeof sid === 'function') { cb = sid; sid = 5; }
    sid = Number(sid) || 5;
    const isS6 = sid === 6;
    if (isS6) season6UnlockSeen = true; else hiddenUnlockSeen = true;
    const msg = isS6 ? (MD.SEASON6_UNLOCK_MSG || '🌌 균열 너머가 열렸습니다 — 히든 시즌 6 해금!') : MD.HIDDEN_UNLOCK_MSG;
    const desc = isS6
      ? '경계마저 무너진 뒤, 균열 너머의 뒤집힌 세계가 열리며 <b>에린의 기록 너머 — 시즌 6 「균열 너머」</b>(31~36장)가 모습을 드러냅니다.<br>별이 거꾸로 뜨는 땅에서, 정체를 감춘 <b>??? 숨은 보상</b>들이 기다립니다.'
      : '영원의 왕마저 잠든 뒤, 왕좌 너머의 균열이 열리며 <b>에린의 기록에 없는 미지의 영역 — 시즌 5 「침묵의 경계」</b>(25~30장)가 모습을 드러냅니다.<br>봉인된 경계 너머, 정체를 감춘 <b>??? 숨은 보상</b>들이 기다립니다.';
    const chapters = isS6
      ? '<span>31장 뒤집힌 하늘</span><span>32장 시계태엽 폐허</span><span>33장 무너진 정원</span><span>34장 빛의 성역 너머</span><span>35장 심연의 균열기사</span><span>36장 균열 너머</span>'
      : '<span>25장 침묵의 회랑</span><span>26장 거울의 제단</span><span>27장 재의 성채</span><span>28장 별을 잃은 정원</span><span>29장 시간의 균열</span><span>30장 침묵의 경계</span>';
    try { if (AU.reveal) AU.reveal('legend'); } catch (e) { }
    try { if (AU.celebrate) setTimeout(() => { try { AU.celebrate(); } catch (e) { } }, 260); } catch (e) { }
    UI.modal(`<div class="hidden-unlock-modal" id="hidden-unlock-modal" data-season="${sid}">
        <div class="hu-eyebrow">HIDDEN SEASON UNLOCKED</div>
        <h3 class="hu-title">${UI.esc(msg)}</h3>
        <div class="hu-emblem" aria-hidden="true">🌌</div>
        <div class="hu-desc">${desc}</div>
        <div class="hu-chapters">${chapters}</div>
        <div class="modal-actions" style="justify-content:center">
          <button class="btn ghost" id="hu-list" type="button">스토리 목록</button>
          <button class="btn lg" id="hu-go" type="button">🌌 시즌 ${isS6 ? 6 : 5} 도전</button>
        </div>
      </div>`, { cls: 'hidden-unlock-dialog', onMount: (m) => {
        m.querySelector('#hu-go').onclick = () => { UI.closeModal(); if (cb) cb(); else UI.show('story'); };
        m.querySelector('#hu-list').onclick = () => { UI.closeModal(); UI.show('story'); };
      } });
  };

  /* v15: 초회 클리어 승리 화면의 🎁 보상 팩을 다 열고 '확인'을 누른 뒤 이어서 진행하는 핸들러.
     (v13까지 S.afterStoryContinue 가 정의되지 않아 TypeError 로 다음 장으로 넘어가지 못하던 버그 수정)
     v23: 24장 클리어 직후에는 히든 시즌 5 해금 연출을 거쳐 25장으로 매끄럽게 이어진다. */
  S.afterStoryContinue = function (no, next, unlockedNext) {
    const st = MD.STORY.find(x => x.no === no);
    const sn = st ? (MD.STORY_SEASONS || []).find(x => x.id === st.season) : null;
    const seasonDone = !!(sn && seasonAllCleared(sn) && !seasonClaimed(sn));
    if (no === 24 && hiddenSeasonUnlocked() && !hiddenUnlockSeen) {
      S.showHiddenSeasonUnlock(5, () => { UI.show('story'); S.openStoryModal(25); });
      return;
    }
    if (no === 30 && seasonUnlocked(6) && !season6UnlockSeen) {
      S.showHiddenSeasonUnlock(6, () => { UI.show('story'); S.openStoryModal(31); });
      return;
    }
    hiddenUnlockSeen = false;
    season6UnlockSeen = false;
    UI.show('story');
    if (seasonDone) {
      UI.toast('🎉 ' + sn.name + ' 시즌 완주! 시즌 완주 보너스를 받을 수 있습니다!', 3600);
      return;
    }
    if (next && unlockedNext) {
      UI.toast('🔓 ' + next.sub + ' 「' + next.title + '」 해금!', 3200);
      S.openStoryModal(next.no);
      return;
    }
    /* 마지막 장(또는 다음 장이 없는 경우)은 스토리 목록 화면으로 깔끔히 복귀 */
  };

  /* ================= 공통 전적/보상 처리 ================= */
  function streakBadgeHTML(st) {
    const b = st.bonus;
    const amt = b ? (' +' + fmt(b.gold) + 'G' + (b.gems ? ' · 💎+' + b.gems : '')) : '';
    return '🔥 ' + st.streak + '연승 ' + (b ? '보너스!' : '달성!') + amt;
  }
  S.streakBadgeHTML = streakBadgeHTML;

  function recordCommon(win, mode, extra, exp) {
    Core.stats.wins = (Core.stats.wins || 0) + (win ? 1 : 0);
    Core.stats.losses = (Core.stats.losses || 0) + (win ? 0 : 1);
    Core.stats.winsByMode = Core.stats.winsByMode || {};
    if (win) Core.stats.winsByMode[mode] = (Core.stats.winsByMode[mode] || 0) + 1;
    Core.saveStats();
    Core.addExp(exp != null ? exp : (win ? 40 : 15));
    Core.recordDeckResult(extra && extra.deckRef, win);
    if (win) {
      Core.missionEvent('win', 1, { deckCards: extra && extra.deckCards });
      if (mode === 'quick') Core.missionEvent('win_quick', 1, { deckCards: extra && extra.deckCards });
    }
    try { if (MD.Stats && MD.Stats.battle) MD.Stats.battle(win, mode); } catch (e) { }
    return Core.applyWinStreak(win);   // 🔥 연승 보너스 (2연승 +50G · 3연승 +100G·💎5 · 5연승+ +200G·💎15)
  }
  S.recordCommon = recordCommon;

  S.finishBattle = function (mode, win, s, extra) {
    const qm = MD.QUICK_MODES.find(x => x.id === extra.diffId) || {};
    const dr = MD.QUICK_DEFEAT_REWARD || { gold: 80, starlight: 15, exp: 15 };
    const expWin = qm.exp || 40, expLose = dr.exp || 15;
    const streak = recordCommon(win, mode, extra, win ? expWin : expLose);
    if (mode === 'quick') {
      const rewards = [];
      if (win) {
        const gems = qm.gems || 0, sl = qm.starlight || 0;
        Core.addGold(extra.reward); if (gems) Core.addGems(gems); if (sl) Core.addStarlight(sl);
        rewards.push({ txt: '💰 +' + fmt(extra.reward) + ' G' }, { txt: '💎 +' + gems }, { txt: '✨ +' + sl }, { txt: '⭐ EXP +' + expWin });
      } else {
        Core.addGold(dr.gold); Core.addStarlight(dr.starlight);
        rewards.push({ txt: '💰 +' + fmt(dr.gold) + ' G (참여 보상)' }, { txt: '✨ +' + dr.starlight }, { txt: '⭐ EXP +' + expLose });
      }
      if (streak && streak.streak >= 2) rewards.push({ html: streakBadgeHTML(streak), cls: 'streak' });
      Packs.showResult({
        win, title: win ? 'VICTORY' : 'DEFEAT',
        sub: win ? `${extra.modeName} AI를 꺾었습니다! (+${fmt(extra.reward)} G)` : `${extra.modeName} AI에게 패배했습니다 — 참여 보상도 챙겼으니 다시 도전해 보세요`,
        rewards,
        buttons: [
          { label: '다시 대전', cls: 'lg', onClick: () => S.startQuickBattle(extra.diffId) },
          { label: '덱 변경', cls: 'ghost', onClick: () => UI.show('deck') },
          { label: '로비', cls: 'ghost', onClick: () => UI.show('lobby') }
        ]
      });
      /* v96: 🔁 GM 연속 자동 — ⚡ 빠른 대전(렌탈 랜덤덱 포함) 승리 시 약 1.5초 후 다음 빠른 대전 자동 시작 · 패배 시 정지 */
      try {
        const AO = MD.Orig && MD.Orig.AutoContinue;
        if (AO) {
          if (win) {
            const isRental = extra.deckRef === 'rental';
            AO.schedule({ mode: 'quick', label: (isRental ? '렌탈 ' : '') + extra.modeName + ' 다음 대전 자동 시작', delay: 1500, run: function () {
              if (isRental && MD.Orig.startRentalBattle) MD.Orig.startRentalBattle((extra.deckCards || []).slice(), extra.diffId);
              else S.startQuickBattle(extra.diffId);
              return !!(MD.Battle.state && MD.Battle.state.winner == null && MD.UI.current === 'battle');
            } });
          } else {
            AO.stopWithToast('🔁 연속 자동 정지 — ⚡ ' + extra.modeName + ' 패배');
          }
        }
      } catch (e) { }
    }
  };

  /* ================= 드래프트 아레나 ================= */
  function arenaSeedRng(seed, step) {
    let h = (seed + step * 7919) | 0;
    return () => { h = (Math.imul(h, 1103515245) + 12345) & 0x7fffffff; return h / 0x7fffffff; };
  }
  function arenaOffer(run) {
    const rng = arenaSeedRng(run.seed, run.cards.length + 1);
    const picked = new Set(run.cards);
    /* v13: 👑 보스 한정(storyOnly) · 보스 등급 카드는 아레나 드래프트에서 절대 등장하지 않는다
       v58: ⚗️ 공방 전용(forgeOnly) 카드도 아레나 드래프트에서 절대 등장하지 않는다 */
    const pool = MD.CARDS.filter(c => !picked.has(c.id) && !c.storyOnly && c.rarity !== 'boss' && !c.attendanceOnly && !c.forgeOnly && !c.eventOnly && !c.arenaOnly && !c.endgameOnly);
    const offer = []; const usedAttr = {};
    let guard = 0;
    while (offer.length < 3 && guard++ < 200) {
      const cand = pool[Math.floor(rng() * pool.length)];
      if (!cand || offer.some(o => o.id === cand.id)) continue;
      if (usedAttr[cand.attr]) continue;
      usedAttr[cand.attr] = true; offer.push(cand);
    }
    // ensure 3 distinct attrs; fallback
    guard = 0;
    while (offer.length < 3 && guard++ < 200) {
      const cand = pool[Math.floor(rng() * pool.length)];
      if (cand && !offer.some(o => o.id === cand.id)) offer.push(cand);
    }
    return offer;
  }
  function arenaAiDeck(run) {
    const rng = arenaSeedRng(run.seed + 999, run.wins + run.losses + 1);
    const attrs = MD.ATTR_ORDER.slice().sort(() => rng() - .5).slice(0, 2 + (rng() < 0.5 ? 1 : 0));
    const pool = MD.CARDS.filter(c => attrs.includes(c.attr) && !c.storyOnly && c.rarity !== 'boss' && !c.attendanceOnly && !c.forgeOnly && !c.eventOnly && !c.arenaOnly && !c.endgameOnly);
    const deck = [];
    let guard = 0;
    while (deck.length < 12 && guard++ < 300) {
      const cand = pool[Math.floor(rng() * pool.length)];
      if (cand && !deck.includes(cand.id)) deck.push(cand.id);
    }
    const diff = ['beginner', 'beginner', 'intermediate', 'intermediate', 'intermediate', 'master', 'master'][Math.min(6, run.wins)] || 'master';
    return { deck, diff, name: ['','',''][0] || ('아레나 도전자 ' + (run.wins + run.losses + 1) + '호') };
  }
  /* v49: 원작 아레나 허브(MD.Orig.Arena)로 진입 — 기존 7승 3패 드래프트는 renderers.classicArena 로 그대로 보존 */
  renderers.arena = function () {
    if (MD.Orig && MD.Orig.Arena && MD.Orig.Arena.renderArenaTab) { MD.Orig.Arena.renderArenaTab(); return; }
    renderers.classicArena();
  };
  renderers.classicArena = function () {
    const el = document.getElementById('screen-arena');
    const arena = Core.arena;
    const run = arena.run;
    let body = '';
    if (run && run.phase === 'draft') {
      const offer = arenaOffer(run);
      body = `
        <div class="glass" style="padding:14px;display:flex;flex-direction:column;gap:10px;align-items:center">
          <div class="arena-hero" style="padding:4px"><div class="ah-title">🎴 드래프트 픽</div><div class="ah-sub">3장 중 1장을 골라 12장 덱을 완성하세요 (${run.cards.length}/12)</div></div>
          <div class="draft-offer" id="draft-offer">${offer.map(c => `<div data-pick="${c.id}"></div>`).join('')}</div>
        </div>
        <div class="glass" style="padding:10px 12px"><div style="font-size:12px;color:var(--dim);margin-bottom:6px">내 드래프트 덱 ${attrDots(run.cards)} ${run.cards.length}/12</div>
          <div class="deck-cards" style="min-height:0;padding:2px 0">${run.cards.map(id => { const d = document.createElement('div'); d.innerHTML = UI.cardEl(id, { lv: 1, w: '62px', noText: true }).outerHTML; return d.innerHTML; }).join('')}</div></div>`;
    } else if (run) {
      const ai = arenaAiDeck(run);
      body = `
        <div class="glass arena-hero">
          <div class="ah-title">🏆 아레나 도전 진행 중</div>
          <div class="arena-run-info"><span class="chip gold" style="font-size:15px;padding:.2em .8em">${run.wins} 승</span><span class="chip" style="font-size:15px;padding:.2em .8em">${run.losses} 패</span><span class="chip">${arena.maxLosses || MD.ARENA.maxLosses}패 시 종료</span></div>
          <div class="ah-sub">다음 상대: <b>${UI.esc(ai.name)}</b> (${ai.diff === 'beginner' ? '초급' : ai.diff === 'intermediate' ? '중급' : '마스터'}) · 승리하면 다음 도전으로!</div>
          <div class="deck-cards" style="width:100%;justify-content:center">${run.cards.map(id => { const d = document.createElement('div'); d.innerHTML = UI.cardEl(id, { lv: 1, w: '58px', noText: true }).outerHTML; return d.innerHTML; }).join('')}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">
            <button class="btn lg" id="arena-fight">⚔ 다음 상대와 전투!</button>
            <button class="btn red" id="arena-retire">🏳 도전 포기하고 보상 받기</button>
          </div>
        </div>`;
    } else {
      body = `
        <div class="glass arena-hero">
          <div class="ah-title">🏆 드래프트 아레나</div>
          <div class="ah-sub">3장 중 1장씩 골라 나만의 12장 임시 덱을 만들고, <b>7승 도전</b>에 나서세요. 3패를 쌓으면 도전이 끝나고 성적에 따라 보상을 받습니다!</div>
          <div class="arena-stats">
            <div class="arena-stat"><b>${arena.best || 0}</b>최고 승수</div>
            <div class="arena-stat"><b>${(arena.runs || 0)}</b>총 도전</div>
            <div class="arena-stat"><b>${fmt(Core.wallet.gems)}</b>보유 💎</div>
          </div>
          <button class="btn lg" id="arena-start">🎴 드래프트 시작!</button>
        </div>
        <div class="glass" style="padding:12px;font-size:12px;color:#d9d0c0;line-height:1.7">
          <b style="color:#ffe9b0">보상</b><br>
          ${MD.ARENA.rewards.map(r => `· <b>${r.label}</b> — 💰 ${r.gold} G · 💎 ${r.gems}`).join('<br>')}<br>
          <span style="color:#ffe9b0">매치 보상</span> · 승리 💰 ${(MD.ARENA.perWin || {}).gold || 0} G · 💎 ${(MD.ARENA.perWin || {}).gems || 0} · ✨ ${(MD.ARENA.perWin || {}).starlight || 0} / 패배 참여 💰 ${(MD.ARENA.perLoss || {}).gold || 0} G · ✨ ${(MD.ARENA.perLoss || {}).starlight || 0}
        </div>`;
    }
    el.innerHTML = subHead('🏆 드래프트 아레나', '3택 드래프트로 12장 임시 덱 빌드 → 최대 7승 도전') + `<div class="sub-body">${body}</div>`;
    bindBack(el);
    el.querySelectorAll('#draft-offer > div').forEach(d => {
      const cid = d.dataset.pick; const card = UI.cardEl(cid, { lv: 1, w: 'min(27vw, 132px)' });
      d.appendChild(card);
      d.onclick = () => { AU.card(); const def = MD.CARD[cid]; UI.showCardDetail(cid, { curLv: 1, actions: [{ label: '이 카드 선택!', cls: '', onClick: () => { UI.closeModal(); S.arenaPick(cid); } }] }); };
    });
    UI.bindTilt(el);
    const bs = el.querySelector('#arena-start'); if (bs) bs.onclick = () => { AU.click(); Core.arena.run = { cards: [], wins: 0, losses: 0, seed: rndInt(1e6) + 1, phase: 'draft' }; Core.saveArena(); renderers.arena(); };
    const bf = el.querySelector('#arena-fight'); if (bf) bf.onclick = () => { AU.click(); S.startArenaBattle(); };
    const br = el.querySelector('#arena-retire'); if (br) br.onclick = async () => { const ok = await UI.confirm('도전 포기', '현재 ' + Core.arena.run.wins + '승 성적으로 도전을 마치고 보상을 받을까요?', '보상 받기'); if (ok) S.arenaEnd(); };
  };
  S.arenaPick = function (cid) {
    const run = Core.arena.run; if (!run) return;
    run.cards.push(cid);
    if (run.cards.length >= 12) run.phase = 'battle';
    Core.saveArena(); renderers.arena();
    if (run.phase === 'battle') UI.toast('드래프트 완성! 12장 덱으로 아레나 도전을 시작합니다');
  };
  S.startArenaBattle = function () {
    const run = Core.arena.run; if (!run || run.cards.length !== 12) return;
    const ai = arenaAiDeck(run);
    const arenaMeta = { aiLevel: ai.diff, deckRef: null, deckCards: run.cards.slice(), arena: true, dayEffect: (MD.Orig && MD.Orig.metaDayEffect) ? MD.Orig.metaDayEffect('arena') : null };
    const state = E.newGame({
      seed: rndInt(1e9) + 1, mode: 'arena', meta: arenaMeta,
      p0: { uid: Core.me.uid, name: Core.me.name, heroImg: Core.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: run.cards, deckName: '아레나 덱', heroClass: Core.heroClassId(), heroSkin: Core.heroSkinId() },
      p1: { uid: 'arena', name: ai.name, heroImg: 'assets/bg/portraits/boss' + (1 + rndInt(6)) + '.webp', heroName: '아레나', deck: ai.deck, deckName: '아레나 덱', isAI: true, ai: ai.diff, heroSkin: Core.heroSkinForDeck(ai.deck) }
    });
    MD.Battle.start({
      state, myIdx: 0, mode: 'arena', meta: arenaMeta,
      onFinish: (win, s) => S.finishArenaBattle(win, s), onForfeit: () => { S.arenaEnd(); }
    });
  };
  S.finishArenaBattle = function (win, s) {
    const run = Core.arena.run; if (!run) { UI.show('arena'); return; }
    if (win) run.wins++; else run.losses++;
    const streak = recordCommon(win, 'arena', {}, win ? 50 : 15);
    try { if (MD.Orig && MD.Orig.Arena && MD.Orig.Arena.recordWeekly) MD.Orig.Arena.recordWeekly(win, { gain: win ? 80 : 0, streak: win ? run.wins : 0, mode: 'classic' }); } catch (e) { }   /* v71: 클래식 아레나도 주간 랭킹 자동 제출 */
    const pw = MD.ARENA.perWin || { gold: 120, gems: 8, starlight: 20 };
    const pl = MD.ARENA.perLoss || { gold: 40, starlight: 5 };
    const rewards = [];
    if (win) {
      Core.addGold(pw.gold); Core.addGems(pw.gems); Core.addStarlight(pw.starlight);
      rewards.push({ txt: '💰 +' + fmt(pw.gold) + ' G' }, { txt: '💎 +' + pw.gems }, { txt: '✨ +' + pw.starlight }, { txt: '⭐ EXP +50' });
    } else {
      Core.addGold(pl.gold); Core.addStarlight(pl.starlight);
      rewards.push({ txt: '💰 +' + fmt(pl.gold) + ' G (참여 보상)' }, { txt: '✨ +' + pl.starlight }, { txt: '⭐ EXP +15' });
    }
    if (streak && streak.streak >= 2) rewards.push({ html: streakBadgeHTML(streak), cls: 'streak' });
    rewards.push({ txt: '🏆 ' + run.wins + '승 ' + run.losses + '패' });
    Core.saveArena();
    if (run.wins >= MD.ARENA.maxWins || run.losses >= MD.ARENA.maxLosses) {
      S.arenaEnd(win, rewards);
      return;
    }
    const ai = arenaAiDeck(run);
    Packs.showResult({
      win, title: win ? 'VICTORY' : 'DEFEAT', sub: win ? `아레나 ${run.wins}승 ${run.losses}패 — 다음 상대가 기다립니다!` : `아레나 ${run.wins}승 ${run.losses}패 — 남은 패배 ${MD.ARENA.maxLosses - run.losses}번`,
      rewards,
      buttons: [
        { label: '다음 상대와 전투', cls: 'lg', onClick: () => { UI.show('arena'); S.startArenaBattle(); } },
        { label: '아레나 화면', cls: 'ghost', onClick: () => UI.show('arena') }
      ]
    });
    /* v96: 🔁 GM 연속 자동 — 🏆 클래식 아레나(7승 3패 드래프트) 승리 시 다음 상대 자동 도전 · 패배 시 정지 (최대 승수 도달 시 S.arenaEnd가 정지 안내) */
    try {
      const AO = MD.Orig && MD.Orig.AutoContinue;
      if (AO) {
        if (win) AO.schedule({ mode: 'arena-classic', label: '🏆 클래식 아레나 다음 상대 자동 도전 (' + run.wins + '승 ' + run.losses + '패)', delay: 1500, run: function () { S.startArenaBattle(); return !!(MD.Battle.state && MD.Battle.state.winner == null && MD.UI.current === 'battle'); } });
        else AO.stopWithToast('🔁 연속 자동 정지 — 🏆 클래식 아레나 패배 (' + run.wins + '승 ' + run.losses + '패)');
      }
    } catch (e) { }
  };
  S.arenaEnd = function (winArg, matchRewards) {
    const run = Core.arena.run; if (!run) { UI.show('arena'); return; }
    const wins = run.wins || 0;
    const tier = MD.ARENA.rewards.find(r => wins >= r.min) || MD.ARENA.rewards[MD.ARENA.rewards.length - 1];
    Core.addGold(tier.gold); Core.addGems(tier.gems);
    if (wins > (Core.arena.best || 0)) Core.arena.best = wins;
    Core.arena.runs = (Core.arena.runs || 0) + 1;
    const record = wins + '승 ' + (run.losses || 0) + '패';
    Core.arena.run = null; Core.saveArena();
    Packs.showResult({
      win: wins >= 5, title: wins >= 5 ? 'ARENA CLEAR!' : 'ARENA RESULT', sub: `아레나 도전 종료 — ${record} · ${tier.label}`,
      rewards: (matchRewards || []).concat([{ txt: '💰 +' + fmt(tier.gold) + ' G (아레나 보상)' }, { txt: '💎 +' + tier.gems }, { txt: '🏆 최고 기록 ' + Core.arena.best + '승' }]),
      buttons: [{ label: '다시 도전', cls: 'lg', onClick: () => { Core.arena.run = { cards: [], wins: 0, losses: 0, seed: rndInt(1e6) + 1, phase: 'draft' }; Core.saveArena(); UI.show('arena'); } }, { label: '로비', cls: 'ghost', onClick: () => UI.show('lobby') }]
    });
    /* v96: 🔁 GM 연속 자동 — 클래식 아레나 최대 승수 완주/최대 패배 도전 종료 시 정지 */
    try { const AO = MD.Orig && MD.Orig.AutoContinue; if (AO) AO.stopWithToast('🔁 연속 자동 정지 — 🏆 클래식 아레나 도전 종료 (' + record + ' · ' + tier.label + ')'); } catch (e) { }
  };
})(window.MD);
