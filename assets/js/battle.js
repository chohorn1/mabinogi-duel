/* ============================================================
   마비노기 듀얼: 에린 아레나 — 전투 화면 컨트롤러 (연출 · AI · PvP 동기화)
   ============================================================ */
(function (MD) {
  'use strict';
  const E = MD.Engine, UI = MD.UI, FX = MD.FX, AU = MD.Audio;
  const B = MD.Battle = {};
  /* v30: 🤖 관리자(GM) 자동 전투(오토) 중에는 속도 설정(1×/2×)에 따라 전투 진행 딜레이만 줄인다 */
  function gmAutoPace(ms) {
    try { if (MD.Core && MD.Core.gmAutoPace) return MD.Core.gmAutoPace(ms); } catch (e) { }
    return ms;
  }
  const sleep = (ms) => new Promise(r => setTimeout(r, gmAutoPace(ms)));
  B.sleep = sleep;
  /* v63: 원작 전장 — 전투 중 손패 카드 2장 커스텀 융합 없음 (융합은 보조 영구 공방 orig-forge.js 에서만) */

  B.state = null; B.myIdx = 0; B.busy = false; B.mode = 'quick'; B.meta = {};
  B.config = null;
  B.sel = null; B.fuseSel = null; B.targetMode = null; B.gatherMode = false;
  B.pvpTimer = null; B.pvpVersion = 0; B.lastSeq = 0; B.tauntShown = false; B.resultShown = false;
  B.autoToken = 0; B.autoTimer = null; B.autoActive = false;   /* v30: GM 자동 전투 루프 토큰·타이머·진행 상태 */
  B.autoStallTicks = 0; B.GM_AUTO_BUSY_STUCK_MS = 30000;      /* v31: 자동 전투 워치독 — 멈춤 연속 틱 · busy 고착 해제 기준(30초) */

  /* ---------- v30: 🤖 관리자(GM) 전용 자동 전투(오토) ----------
     · Core.isOwner() && Core.gmAutoBattleEnabled() 일 때만 내 턴(active === myIdx)에 동작.
     · 엔진의 기존 AI 판단(E.aiChoose(state, myIdx, 'master'))을 그대로 써서 내 실제 덱·손패·자원·영웅 특성에 맞게 플레이.
     · 크리처 소환·일반/지정 주문·체인라이트닝·마검·아마겟돈·광란·도르마무·3용사·자원·레벨업·버리기·묘지 재생 모두 applyAction 으로 처리.
     · 중지 안전장치: 전투 화면 이탈, 모달/결과 오버레이, finished(winner/resultShown), 토글 OFF, 토큰 불일치 → 즉시 중단.
     · 무한 루프 방지: 한 턴 최대 Core.GM_AUTO_MAX_ACTIONS(25)회 행동 후 안전하게 턴 종료. */
  function gmAutoOn() {
    try { return !!(MD.Core && MD.Core.gmAutoBattleEnabled && MD.Core.gmAutoBattleEnabled()); } catch (e) { return false; }
  }
  function gmAutoModalOpen() {
    try { if (MD.UI && MD.UI.modalOpen && MD.UI.modalOpen()) return true; } catch (e) { }
    try { if (MD.Packs && MD.Packs.resultOpen && MD.Packs.resultOpen()) return true; } catch (e) { }
    return false;
  }
  function autoStillOn(token) {
    if (token !== B.autoToken) return false;
    if (!gmAutoOn()) return false;
    if (MD.Orig && MD.Orig.BattlePiP && MD.Orig.BattlePiP.isPaused && MD.Orig.BattlePiP.isPaused()) return false;   /* v97: 📺 PiP ⏸ 일시정지 */
    if (!B.state || B.state.winner != null || B.resultShown) return false;
    if (!B.isActive || !B.isActive()) return false;
    try { if (MD.UI && MD.UI.current && MD.UI.current !== 'battle') return false; } catch (e) { }
    if (gmAutoModalOpen()) return false;
    return true;
  }
  B.cancelAuto = function () {
    B.autoToken = (B.autoToken || 0) + 1;
    if (B.autoTimer) { clearTimeout(B.autoTimer); B.autoTimer = null; }
    B.autoActive = false;
  };
  function scheduleAutoTurn(waitMs) {
    if (!gmAutoOn()) return false;
    if (MD.Orig && MD.Orig.BattlePiP && MD.Orig.BattlePiP.isPaused && MD.Orig.BattlePiP.isPaused()) return false;   /* v97: 📺 PiP ⏸ 일시정지 중에는 새 자동 턴 예약 안 함 */
    if (!B.state || B.state.winner != null || B.resultShown) return false;
    if (B.mode === 'pvp') return false;                 /* 친구 대전(PvP)은 상대와 동기화되므로 자동 전투 대상에서 제외 */
    if (B.state.active !== B.myIdx) return false;
    if (!B.isActive || !B.isActive()) return false;
    const token = ++B.autoToken;
    if (B.autoTimer) { clearTimeout(B.autoTimer); B.autoTimer = null; }
    B.autoStallTicks = 0;
    B.autoTimer = setTimeout(function () {
      B.autoTimer = null;
      try {
        const pr = autoTurn(token);
        if (pr && typeof pr.catch === 'function') pr.catch(function (e) { console.error('gmAutoTurn fatal', e); });
      } catch (e) { console.error('gmAutoTurn fatal', e); }
    }, gmAutoPace(waitMs == null ? 420 : waitMs));
    return true;
  }
  B.scheduleAutoTurn = scheduleAutoTurn;
  /* v31: GM 자동 전투 루프 — 모든 예외 경로를 try/catch/finally 로 감싸 B.autoActive 가 굳지 않게 하고,
     무효 행동(상태 무변화)이나 busy 대기 초과로 루프가 끊겨도 반드시 아래 안전 처리(턴 종료) 또는 워치독 재개로 이어지게 한다. */
  async function autoTurn(token) {
    if (!autoStillOn(token)) { syncGmAutoDom(); return; }
    const s0 = st();
    if (!s0 || s0.active !== B.myIdx) return;
    B.autoActive = true; syncGmAutoDom();
    let acts = 0;
    const maxActs = Math.max(1, Number((MD.Core && MD.Core.GM_AUTO_MAX_ACTIONS) || 25));
    try {
      while (autoStillOn(token)) {
        const s = st();
        if (!s || s.active !== B.myIdx || s.winner != null) break;
        const me = P(B.myIdx);
        if ((me.actionsLeft || 0) <= 0) break;
        if (acts >= maxActs) break;
        await sleep(340);
        if (!autoStillOn(token)) break;
        let waited = 0;
        while (B.busy && waited < 20000) {
          if (!autoStillOn(token)) break;
          await sleep(100); waited += 100;
        }
        if (!autoStillOn(token)) break;
        if (B.busy) break;                     /* v31: busy 대기가 끝나지 않으면 조용히 끝내지 않고 아래/워치독이 다시 이어받는다 */
        const cur = st();
        if (!cur || cur.active !== B.myIdx || cur.winner != null) break;
        let act = null;
        try { act = E.aiChoose(cur, B.myIdx, 'master'); } catch (e) { console.error('gmAuto choose error', e); act = null; }
        if (!act) break;                       /* AI 판단: 지금은 턴 종료가 최선 */
        acts++;
        const beforeSeq = cur.seq;
        const beforeLeft = cur.players[B.myIdx].actionsLeft;
        try { subtitle('🤖 ' + aiActionText(act)); } catch (e) { }
        try { await doAction(act); } catch (e) { console.error('gmAuto doAction error', e); }
        const after = st();
        if (!after || after.winner != null) break;
        /* v31: AI가 막힌 액션을 반환해 상태가 그대로면(무효 행동 반복) 무한 정지 대신 루프를 끊고
           아래에서 안전하게 턴 종료(endTurnFlow)를 1회 수행한다. */
        if (after.seq === beforeSeq && after.players[B.myIdx].actionsLeft === beforeLeft) break;
        await sleep(120);
      }
      if (autoStillOn(token)) {
        const cur = st();
        if (cur && cur.winner == null && cur.active === B.myIdx && !B.busy) {
          await sleep(120);
          if (autoStillOn(token) && !B.busy) await endTurnFlow(B.myIdx);
        }
      }
    } catch (e) { console.error('gmAutoTurn error', e); }
    finally {
      if (token === B.autoToken) {
        B.autoActive = false;
        try { syncGmAutoDom(); } catch (e) { }
        try { if (B.isActive() && B.state && B.state.winner == null && !B.resultShown && !B.busy) render(); } catch (e) { }
      }
    }
  }
  function gmAutoMiniHTML() {
    if (!(MD.Core && MD.Core.isOwner && MD.Core.isOwner())) return '';   /* 관리자(owner) 전용 — 일반 유저에게는 렌더되지 않음 */
    const on = gmAutoOn();
    const running = !!(on && B.autoActive);
    const txt = running ? '🤖 자동 진행 중' : '🤖 자동';
    /* v94: 🔁 GM 연속 자동 — 승리 시 다음 단계(탑 층·원정 전·챌린지 단계·스토리 화)로 자동 진행 / ⏸ 누르면 즉시 정지 */
    const AC = (MD.Orig && MD.Orig.AutoContinue) ? MD.Orig.AutoContinue : null;
    const contOn = !!(AC && AC.isOn());
    const contTxt = contOn ? '⏸ 자동 정지' : '🔁 연속 자동';
    return `<button type="button" id="battle-gm-auto-toggle" class="gm-auto-mini ${on ? 'on' : ''} ${running ? 'running' : ''}" data-gm-auto-toggle data-gm-auto-running="${running ? '1' : '0'}" role="switch" aria-checked="${on ? 'true' : 'false'}" title="관리자 자동 전투 ${on ? '켜짐' : '꺼짐'} — 눌러서 ${on ? '끄기(즉시 정지)' : '켜기'}"><span class="gtxt">${txt}</span><span class="gsw"><i></i></span></button>` +
      `<button type="button" id="battle-gm-cont-toggle" class="gm-auto-mini gm-cont-mini ${contOn ? 'on' : ''}" data-gm-cont-toggle="1" data-gm-cont-on="${contOn ? '1' : '0'}" role="switch" aria-checked="${contOn ? 'true' : 'false'}" title="관리자 연속 자동 ${contOn ? '켜짐 — 승리 시 다음 단계로 자동 진행 (누르면 즉시 정지)' : '꺼짐 — 누르면 승리 시 다음 단계로 자동 진행'}"><span class="gctxt">${contTxt}</span></button>`;
  }
  /* ---------- v97: 📺 전투 PiP 미니 창 버튼 (일반 유저 포함 모든 플레이어 · 전투 상단 상태줄) ---------- */
  function pipState() {
    try { return (MD.Orig && MD.Orig.BattlePiP) ? MD.Orig.BattlePiP.state() : null; } catch (e) { return null; }
  }
  function battlePiPButtonHTML() {
    const ps = pipState();
    const on = !!(ps && ps.active);
    const title = on ? '📺 PiP 미니 창 닫기' : '📺 PiP 미니 창 — 홈으로 나가도 층·HP·턴·승패를 작은 창으로 봅니다';
    return `<button type="button" id="battle-pip-toggle" class="battle-pip-btn ${on ? 'on' : ''}" data-pip-on="${on ? '1' : '0'}" data-pip-supported="${ps && ps.supported ? '1' : '0'}" aria-pressed="${on ? 'true' : 'false'}" title="${title}"><span class="pbtxt">${on ? '📺 닫기' : '📺 PiP'}</span></button>`;
  }
  function syncPiPButtonDom() {
    try {
      const btn = document.getElementById('battle-pip-toggle'); if (!btn) return;
      const ps = pipState(); const on = !!(ps && ps.active);
      btn.classList.toggle('on', on);
      btn.setAttribute('data-pip-on', on ? '1' : '0');
      btn.setAttribute('data-pip-supported', ps && ps.supported ? '1' : '0');
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      const t = btn.querySelector('.pbtxt'); if (t) t.textContent = on ? '📺 닫기' : '📺 PiP';
      btn.title = on ? '📺 PiP 미니 창 닫기' : '📺 PiP 미니 창 — 홈으로 나가도 층·HP·턴·승패를 작은 창으로 봅니다';
    } catch (e) { }
  }
  function toggleBattlePiPFromBattle() {
    const P = (MD.Orig && MD.Orig.BattlePiP) ? MD.Orig.BattlePiP : null; if (!P) return;
    try { if (AU.click) AU.click(); } catch (e) { }
    if (P.state().active) { P.stop(); syncPiPButtonDom(); return; }
    /* 사용자 탭 제스처 안에서 즉시 start() → canvas.captureStream → video.play → requestPictureInPicture / webkitSetPresentationMode */
    const pr = P.toggle();
    syncPiPButtonDom();
    if (pr && typeof pr.then === 'function') pr.then(function () { try { syncPiPButtonDom(); } catch (e) { } });
  }
  function syncGmAutoDom() {
    const on = gmAutoOn();
    try {
      const btn = document.getElementById('battle-gm-auto-toggle');
      if (btn) {
        const running = !!(on && B.autoActive);
        btn.classList.toggle('on', on); btn.classList.toggle('running', running);
        btn.setAttribute('aria-checked', on ? 'true' : 'false');
        btn.setAttribute('data-gm-auto-running', running ? '1' : '0');
        const t = btn.querySelector('.gtxt'); if (t) t.textContent = running ? '🤖 자동 진행 중' : '🤖 자동';
        btn.title = '관리자 자동 전투 ' + (on ? '켜짐' : '꺼짐') + ' — 눌러서 ' + (on ? '끄기(즉시 정지)' : '켜기');
      }
      const profSw = document.getElementById('gm-auto-toggle');
      if (profSw) { profSw.classList.toggle('on', on); profSw.setAttribute('aria-checked', on ? 'true' : 'false'); }
      const profSt = document.getElementById('gm-auto-state');
      if (profSt) { profSt.setAttribute('data-gm-auto-on', on ? '1' : '0'); profSt.style.color = on ? '#9df0b8' : 'var(--dim)'; profSt.textContent = on ? '● 현재 ON — 다음 전투(빠른 대전·스토리·아레나)에서 내 턴을 AI가 대신 플레이합니다.' : '○ 현재 OFF — 수동 조작입니다.'; }
      /* v94: 🔁 연속 자동 토글 동기화 (전투 상단 배지 · 프로필 GM 패널) */
      const ACs = (MD.Orig && MD.Orig.AutoContinue) ? MD.Orig.AutoContinue : null;
      const contOn = !!(ACs && ACs.isOn());
      const contBtn = document.getElementById('battle-gm-cont-toggle');
      if (contBtn) {
        contBtn.classList.toggle('on', contOn);
        contBtn.setAttribute('data-gm-cont-on', contOn ? '1' : '0');
        contBtn.setAttribute('aria-checked', contOn ? 'true' : 'false');
        const ct = contBtn.querySelector('.gctxt'); if (ct) ct.textContent = contOn ? '⏸ 자동 정지' : '🔁 연속 자동';
        contBtn.title = '관리자 연속 자동 ' + (contOn ? '켜짐 — 승리 시 다음 단계로 자동 진행 (누르면 즉시 정지)' : '꺼짐 — 누르면 승리 시 다음 단계로 자동 진행');
      }
      const profCont = document.getElementById('gm-auto-continue-toggle');
      if (profCont) { profCont.classList.toggle('on', contOn); profCont.setAttribute('aria-checked', contOn ? 'true' : 'false'); }
      const profContSt = document.getElementById('gm-auto-continue-state');
      if (profContSt) { profContSt.setAttribute('data-gm-cont-on', contOn ? '1' : '0'); profContSt.style.color = contOn ? '#9df0b8' : 'var(--dim)'; profContSt.textContent = contOn ? '● 현재 ON — 무한의 탑·원정·제약 챌린지·거대 보스·G1~G6·클래식 스토리·빠른 대전·아레나·드래프트·오늘의 미션·특훈에서 승리 시 다음 단계로 자동 진행합니다. (아레나 패배 후 자동 재도전 · 사람과의 PvP 제외)' : '○ 현재 OFF — 승리 결과 화면에서 멈춥니다.'; }
    } catch (e) { }
  }
  function toggleAutoContinueFromBattle() {
    const C = MD.Core; if (!C || !C.isOwner || !C.isOwner()) return;
    const AC = (MD.Orig && MD.Orig.AutoContinue) ? MD.Orig.AutoContinue : null; if (!AC) return;
    const on = AC.toggle();
    try { if (AU.click) AU.click(); } catch (e) { }
    try { UI.toast(on ? '🔁 연속 자동 ON — 승리 시 다음 단계로 자동 진행합니다 (전체 PvE 모드 · 아레나 패배 후 자동 재도전 · 사람과의 PvP 제외)' : '⏸ 연속 자동 정지 — 예약된 자동 진행을 취소했습니다', 2400); } catch (e) { }
    syncGmAutoDom();
    try { if (B.isActive && B.isActive()) render(); } catch (e) { }
  }
  function toggleGmAutoFromBattle() {
    const C = MD.Core; if (!C || !C.isOwner || !C.isOwner()) return;
    const on = C.setGmAutoBattle(!C.gmAutoBattleEnabled());
    try { if (AU.click) AU.click(); } catch (e) { }
    try { UI.toast(on ? '🤖 자동 전투 ON — 내 턴을 AI가 대신 플레이합니다' : '⏸ 자동 전투 OFF — 수동 모드로 정지했습니다', 2400); } catch (e) { }
    if (on) scheduleAutoTurn(200);
  }
  try {
    window.addEventListener('md-gm-auto-change', function () {
      try {
        if (!gmAutoOn() || !B.isActive || !B.isActive()) B.cancelAuto();
        syncGmAutoDom();
        if (gmAutoOn() && B.isActive && B.isActive() && B.state && B.state.winner == null && B.state.active === B.myIdx && !B.busy) scheduleAutoTurn(240);
        else if (!B.busy && B.isActive && B.isActive()) render();
      } catch (e) { }
    });
    window.addEventListener('md-gm-auto-continue-change', function () {
      try { syncGmAutoDom(); if (B.isActive && B.isActive() && B.state && B.state.winner == null && !B.busy) render(); } catch (e) { }
    });
    /* v97: 📺 PiP 미니 창 상태 변경 → 전투 상단 버튼 동기화 */
    window.addEventListener('md-battle-pip-change', function () { try { syncPiPButtonDom(); } catch (e) { } });
  } catch (e) { }
  /* v98: 화면 폭·방향이 바뀌어도 손패 가로 스크롤 힌트(◀/▶)를 맞춘다 */
  try { window.addEventListener('resize', function () { try { syncHandScrollHints(); } catch (e) { } }); } catch (e) { }
  /* v97: 백그라운드/홈 복귀 — GM 자동 전투가 숨김 동안 멈춰 있으면 즉시 재개 + PiP 프레임 갱신 */
  try {
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible') return;
      try { if (MD.Orig && MD.Orig.BattlePiP && MD.Orig.BattlePiP.onBattleRender) MD.Orig.BattlePiP.onBattleRender(); } catch (e) { }
      try {
        if (gmAutoOn() && B.isActive && B.isActive() && B.state && B.state.winner == null && !B.resultShown && !gmAutoModalOpen()
          && B.state.active === B.myIdx && !B.busy && !B.autoActive && !B.autoTimer
          && !(MD.Orig && MD.Orig.BattlePiP && MD.Orig.BattlePiP.isPaused && MD.Orig.BattlePiP.isPaused())) {
          scheduleAutoTurn(150);
        }
      } catch (e2) { }
    });
  } catch (e) { }

  B.start = function (config) {
    B.config = config;
    B.state = config.state;
    B.myIdx = config.myIdx || 0;
    B.mode = config.mode || 'quick';
    B.meta = config.meta || {};
    B.sel = null; B.targetMode = null; B.gatherMode = false; B.busy = false;
    B.lastSeq = B.state.seq || 0; B.tauntShown = false; B.resultShown = false;
    B.autoToken = (B.autoToken || 0) + 1; B.autoActive = false;   /* v30: 새 전투 — 이전 자동 루프 무효화 */
    if (B.autoTimer) { clearTimeout(B.autoTimer); B.autoTimer = null; }
    try { if (MD.Orig && MD.Orig.AutoContinue) MD.Orig.AutoContinue.cancel('battle-start'); } catch (e) { }   /* v94: 새 전투 시작 — 이전 연속 자동 예약 정리 */
    if (config.pvp) { B.pvpVersion = config.pvp.version || 0; B.pvpCode = config.pvp.code; }
    /* v96: 새 전투를 시작할 때 혹시 열려 있는 이전 결과 오버레이(#result-overlay.show)를 반드시 닫는다.
       (연속 자동·결과 버튼 등 어떤 경로로 시작해도 이전 VICTORY/DEFEAT 화면이 새 전투 위에 남지 않게 — 근본 안전망) */
    try { if (MD.Packs && MD.Packs.resultOpen && MD.Packs.resultOpen() && MD.Packs.hideResult) MD.Packs.hideResult(); } catch (e) { }
    UI.show('battle');
    /* v18: 상황별 BGM — 일반 전투 / 최고 난이도·보스전(템포·화음 강화) */
    try {
      const bossBgm = B.mode === 'story' || !!(B.meta && (B.meta.hard || B.meta.aiLevel === 'master' || B.meta.difficulty === 'master'));
      if (AU && AU.setBgm) AU.setBgm(bossBgm ? 'boss' : 'battle');
    } catch (e) { }
    render();
    startWatchdog();
    if (B.mode === 'story' && B.meta.stage) showBossIntro();
    // if AI is first to act (rare), trigger — 내 턴이 먼저면 GM 자동 전투 시작
    setTimeout(() => {
      try { maybeAITurn(); } catch (e) { console.error('maybeAITurn error', e); }
      try { if (B.mode === 'pvp') startPvpPoll(); } catch (e) { console.error('startPvpPoll error', e); }
      try { scheduleAutoTurn(420); } catch (e) { console.error('scheduleAutoTurn error', e); }
    }, 500);
  };   

  /* v17: 전투 종료 안전장치 — 승자가 정해졌는데 결과 처리가 빠지면(=‘전투 종료’ 화면에 멈춤) 반드시 finish() 를 1회 호출한다.
     v31: GM 자동 전투 자가 복구 워치독 추가 — 🤖 자동이 ON 인데 내 턴에서 루프가 끊긴 채 멈춰 있으면
     연속 2틱(약 1초) 유지 확인 후 자동으로 scheduleAutoTurn(250) 을 호출해 다시 이어 간다.
     · 사용자가 🤖 자동을 OFF 로 누른 경우 gmAutoOn() === false 이므로 절대 재개하지 않는다.
     · 모달/결과 화면/상대 턴/PvP/이미 예약·진행 중(autoTimer·autoActive)일 때는 건드리지 않는다. */
  function startWatchdog() {
    if (B.watchdog) { clearInterval(B.watchdog); B.watchdog = null; }
    B.autoStallTicks = 0; B.wdSeq = -1; B.wdSeqAt = Date.now();
    B.watchdog = setInterval(() => {
      try {
        if (B.state && B.state.winner != null && !B.resultShown && !B.busy && B.isActive()) finish();
      } catch (e) { }
      try {
        const s = B.state;
        if (s && B.wdSeq !== s.seq) { B.wdSeq = s.seq; B.wdSeqAt = Date.now(); }
        const pipPaused = !!(MD.Orig && MD.Orig.BattlePiP && MD.Orig.BattlePiP.isPaused && MD.Orig.BattlePiP.isPaused());   /* v97: 📺 PiP ⏸ 일시정지 */
        const gmReady = !!(gmAutoOn() && B.mode !== 'pvp' && B.isActive && B.isActive() && s && s.winner == null && !B.resultShown && !gmAutoModalOpen() && !pipPaused);
        if (!gmReady) { B.autoStallTicks = 0; return; }
        /* v31: B.busy 가 30초 넘게 상태 변화 없이 고착되면(=예외로 풀리지 않는 상황) 해제해 자동 복구가 이어지게 한다 */
        if (B.busy && (Date.now() - (B.wdSeqAt || Date.now())) > (Number(B.GM_AUTO_BUSY_STUCK_MS) || 30000)) {
          console.warn('gmAuto watchdog: busy 고착 해제');
          B.busy = false;
          try { render(); } catch (e) { }
        }
        const waiting = !!(s.active === B.myIdx && !B.busy && !B.autoActive && !B.autoTimer);
        if (waiting) {
          B.autoStallTicks = (B.autoStallTicks || 0) + 1;
          if (B.autoStallTicks >= 2) { B.autoStallTicks = 0; scheduleAutoTurn(250); }
        } else {
          B.autoStallTicks = 0;
        }
      } catch (e) { }
    }, 500);
  }
  function stopWatchdog() { if (B.watchdog) { clearInterval(B.watchdog); B.watchdog = null; } }

  B.destroy = function () {
    if (B.pvpTimer) { clearInterval(B.pvpTimer); B.pvpTimer = null; }
    stopWatchdog();
    try { if (B.cancelAuto) B.cancelAuto(); } catch (e) { }   /* v30: 전투 화면 이탈 시 GM 자동 루프 중단 */
  };

  /* ---------------- helpers ---------------- */
  function st() { return B.state; }
  function side(p) { return p === B.myIdx ? 'me' : 'enemy'; }
  function P(i) { return st().players[i]; }
  function myTurn() { return st().winner == null && st().active === B.myIdx; }
  function canAct() { const me = P(B.myIdx); return myTurn() && !B.busy && (me.actionsLeft || 0) > 0; }
  function laneEl(p, lane) { return document.getElementById('lane-' + side(p) + '-' + lane); }
  function orbEl(p) { return document.getElementById('hero-orb-' + side(p)); }
  function center(el) { if (!el) return { x: innerWidth / 2, y: innerHeight / 2 }; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function heroOrbCenter(p) { return center(orbEl(p)); }

  /* ---------------- rendering ---------------- */
  function resMini(p) {
    const at = p.attrs || MD.ATTR_ORDER;
    return MD.ATTR_ORDER.filter(a => at.includes(a)).map(a => `<span class="res-mini r${a} ${p.res[a] === 0 ? 'zero' : ''}"><i></i>${p.res[a]}</span>`).join('') || MD.ATTR_ORDER.map(a => `<span class="res-mini r${a} zero"><i></i>${p.res[a]}</span>`).join('');
  }
  // 행동 카운터(불꽃) — 원작처럼 레벨만큼 행동할 수 있고 남은 횟수를 보여 준다
  function actionPips(p, active) {
    const max = p.lv, left = Math.max(0, p.actionsLeft || 0);
    let h = '';
    for (let i = 0; i < max; i++) h += `<i class="ap ${i < left ? 'on' : ''} ${active && i < left ? 'live' : ''}">🔥</i>`;
    return `<div class="action-pips" title="이번 턴 남은 행동 ${left}/${max}">${h}<span class="ap-n">${left}/${max}</span></div>`;
  }
  function orderBadge(p) {
    const s = st(); if (s.firstActive == null) return '';
    const first = s.firstActive === p.idx;
    return `<span class="order-badge ${first ? 'first' : 'second'}" title="${first ? '선공 — 첫 턴은 자원 페이즈 생략' : '후공 — 경험치 +1과 많은 시작 자원'} ">${first ? '선공' : '후공'}</span>`;
  }
  function xpBar(p) {
    const req = E.levelReq(p.lv);
    if (req == null) return `<div class="xp-wrap max"><span class="xp-lbl">MAX Lv.3</span></div>`;
    const xp = Math.max(0, Math.min(req, p.xp || 0));
    const pct = Math.round(xp / req * 100);
    return `<div class="xp-wrap" title="레벨 업까지 경험치 ${xp}/${req}"><span class="xp-lbl">EXP ${xp}/${req}</span><div class="xp-bar"><i style="width:${pct}%"></i></div></div>`;
  }

  /* v47: 원작풍 배틀 HUD 헬퍼 — 초록 Level/EXP 원형 링 · 특수 조건 배너 · 요일 배지 · 묘지 */
  function expRingHTML(p, isMe) {
    const req = E.levelReq(p.lv);
    const xp = req == null ? 1 : Math.max(0, Math.min(req, p.xp || 0));
    const pct = req == null ? 100 : Math.round(xp / req * 100);
    const canLvl = isMe && E.canLevelUp(st(), B.myIdx);
    const id = isMe ? 'lv-ring-me' : 'lv-ring-enemy';
    const title = req == null ? '최대 레벨 Lv.3' : ('Lv.' + p.lv + ' · 경험치 ' + xp + '/' + req + (isMe ? ' — 탭하면 레벨 업' : ''));
    return `<div class="orig-lv-ring ${canLvl ? 'ready' : ''} ${req == null ? 'max' : ''}" id="${id}" ${isMe ? 'role="button" tabindex="0"' : ''} style="--xp:${Math.round(pct * 3.6)}deg" data-lv="${p.lv}" data-xp="${xp}" data-req="${req == null ? 0 : req}" data-pct="${pct}" data-canlvl="${canLvl ? 1 : 0}" title="${UI.esc(title)}"><span class="lv-n">${p.lv}</span><span class="lv-word">Level</span></div>`;
  }
  function enemyResBeads(p) {
    const at = p.attrs || MD.ATTR_ORDER;
    return MD.ATTR_ORDER.map(a => `<span class="res-mini r${a} ${p.res[a] === 0 ? 'zero' : ''} ${at.includes(a) ? '' : 'offdeck'}" data-attr="${a}" title="${MD.ATTRS[a].name} 자원"><i></i>${p.res[a]}</span>`).join('');
  }
  function graveHTML(p, isMe) {
    if (isMe) return `<span class="grave-chip orig-grave clickable" id="grave-me" role="button" tabindex="0" title="내 묘지 ${p.cemetery.length}장 — 탭하면 묘지 재생">☠ <b>${p.cemetery.length}</b></span>`;
    return `<span class="grave-chip orig-grave" id="grave-enemy" title="상대 묘지 ${p.cemetery.length}장">☠ <b>${p.cemetery.length}</b></span>`;
  }
  function objectiveBannerHTML(s) {
    const ob = s.obj; if (!ob || !ob.def) return '';
    const label = E.objectiveLabel ? E.objectiveLabel(ob) : ob.type;
    const stt = ob.done ? 'done' : (ob.failed ? 'failed' : 'active');
    const pct = ob.goal > 0 ? Math.max(0, Math.min(100, Math.round(ob.progress / ob.goal * 100))) : 0;
    return `<div class="orig-obj-banner ${stt}" id="orig-obj-banner" data-type="${UI.esc(ob.type)}" data-progress="${ob.progress}" data-goal="${ob.goal}" data-state="${stt}" role="status" aria-live="polite"><span class="oob-ico">🎯</span> <span class="oob-txt">${UI.esc(label)}</span><span class="oob-bar"><i style="width:${pct}%"></i></span></div>`;
  }
  function dayEffectBadgeHTML(s) {
    if (!MD.dayEffectToday) return '';
    const idx = MD.dayEffectToday();
    const d = MD.dayEffectFor ? MD.dayEffectFor(idx) : (MD.DAY_EFFECTS && MD.DAY_EFFECTS[idx]);
    if (!d) return '';
    const on = s.dayEffect != null && s.dayEffect === idx;
    return `<span class="orig-day-badge ${on ? 'on' : ''}" id="orig-day-badge" data-day="${idx}" data-on="${on ? '1' : '0'}" role="button" tabindex="0" title="${UI.esc(d.name + ' — ' + d.desc)} (탭하면 설명)"><span class="odb-ico">${d.icon}</span>${d.dow}요일 · ${UI.esc(d.short)}</span>`;
  }

  /* v82: ⚡ 필드 결계 배지 — 요일 배지 옆에 표시 (속성 색 · 남은 턴 수 · 탭하면 설명) */
  function fieldAuraBadgeHTML(s) {
    const fa = s && s.fieldAura; if (!fa) return '';
    const info = (MD.fieldAuraInfo ? MD.fieldAuraInfo(fa.id) : null) || (MD.FIELD_AURA_BY_ID && MD.FIELD_AURA_BY_ID[fa.id]);
    if (!info) return '';
    const col = info.color || '#ffe9a3';
    return `<span class="orig-aura-badge aura-${info.id}" id="orig-aura-badge" data-aura="${info.id}" data-turns="${fa.turns}" data-owner="${fa.owner}" style="--auc:${col}" role="button" tabindex="0" title="${UI.esc(info.icon + ' ' + info.name + ' — ' + info.desc + ' · 남은 ' + fa.turns + '턴')}"><span class="oab-ico">${info.icon}</span><span class="oab-nm">${UI.esc(info.name)}</span><span class="oab-turns">${fa.turns}턴</span></span>`;
  }

  /* v89: 🗼 무한의 탑 층별 특수 룰 배지 — 요일/결계 배지 옆 (층수 · 룰 이름 · 탭하면 설명) */
  function towerRuleBadgeHTML(s) {
    const tw = s && s.meta && s.meta.tower; if (!tw) return '';
    const cls = tw.rule === 'trial' ? 'rule-trial' : (tw.rule === 'boss' ? 'rule-boss' : 'rule-normal');
    const ric = tw.ruleIcon || (tw.rule === 'trial' ? '🌀' : (tw.rule === 'boss' ? '👑' : '🗼'));
    const rnm = tw.ruleName || (tw.rule === 'trial' ? '주문 폭주' : (tw.rule === 'boss' ? '보스 강화' : '일반층'));
    return `<span class="orig-tower-badge ${cls}" id="orig-tower-badge" data-rule="${UI.esc(tw.rule || 'normal')}" data-floor="${tw.floor || 1}" role="button" tabindex="0" title="${UI.esc(ric + ' 무한의 탑 ' + (tw.floor || 1) + '층 — ' + rnm + ' · ' + (tw.ruleDesc || ''))}"><span class="otb-ico">${UI.esc(ric)}</span><span class="otb-floor">${tw.floor || 1}층</span><span class="otb-nm">${UI.esc(rnm)}</span></span>`;
  }

  /* v90: ⚔️ 에린 로그라이크 원정 배지 — 원정 N/10 · 유물 M개 (탭하면 보유 유물 목록 토스트) */
  function expeditionRelicCount(ex) {
    let n = 0; const r = ex && ex.relics;
    if (r && typeof r === 'object') Object.keys(r).forEach(function (k) { const v = Math.floor(Number(r[k]) || 0); if (v > 0) n += v; });
    return n;
  }
  function expeditionBadgeHTML(s) {
    const ex = s && s.meta && s.meta.expedition; if (!ex) return '';
    const stg = ex.stage || 1;
    const n = expeditionRelicCount(ex);
    return `<span class="orig-expedition-badge${ex.boss ? (ex.final ? ' final' : ' boss') : ''}" id="orig-expedition-badge" data-stage="${stg}" data-relics="${n}" data-boss="${ex.boss ? '1' : '0'}" role="button" tabindex="0" title="${UI.esc('⚔️ 에린 로그라이크 원정 ' + stg + '/10전 · 유물 ' + n + '개 — 탭하면 보유 유물 목록')}">⚔️ 원정 ${stg}/10 · 유물 ${n}개</span>`;
  }
  /* v91: 👹 주간 거대 보스 배지 — 남은 N턴 · 누적 XXX딜 (데미지가 들어갈 때마다 실시간 갱신) */
  function raidRemainingTurns(s) {
    const rd = s && s.meta && s.meta.raid; if (!rd) return 0;
    if (s.winner != null) return 0;
    const maxT = Math.max(1, Math.floor(Number(rd.maxTurns) || 10));
    const cur = Math.max(1, Math.floor(Number(rd.myTurns) || 1));
    const used = Math.max(0, cur - 1) + ((s.active === 1) ? 1 : 0);
    return Math.max(0, maxT - used);
  }
  function raidBadgeHTML(s) {
    const rd = s && s.meta && s.meta.raid; if (!rd) return '';
    const left = raidRemainingTurns(s);
    const dmg = Math.max(0, Math.floor(Number(rd.dmg) || 0));
    const cls = (rd.cleared ? ' cleared' : '') + (left > 0 && left <= 3 && s.winner == null ? ' urgent' : '');
    const bossHp = Math.floor(Number(rd.bossHp) || 400);
    return `<span class="orig-raid-badge${cls}" id="orig-raid-badge" data-week="${UI.esc(rd.weekId || '')}" data-boss="${UI.esc(rd.bossId || '')}" data-turns="${left}" data-dmg="${dmg}" data-max-turns="${Math.floor(Number(rd.maxTurns) || 10)}" data-boss-hp="${bossHp}" role="button" tabindex="0" title="${UI.esc('👹 주간 거대 보스 — 남은 ' + left + '턴 · 누적 ' + dmg + '딜 / 보스 HP ' + bossHp)}">👹 남은 ${left}턴 · 누적 ${dmg}딜</span>`;
  }
  function refreshRaidBadge(s) {
    const el = document.getElementById('orig-raid-badge');
    if (!el || !s || !s.meta || !s.meta.raid) return;
    const rd = s.meta.raid;
    const left = raidRemainingTurns(s);
    const dmg = Math.max(0, Math.floor(Number(rd.dmg) || 0));
    el.dataset.turns = String(left); el.dataset.dmg = String(dmg);
    el.textContent = '👹 남은 ' + left + '턴 · 누적 ' + dmg + '딜';
    el.classList.toggle('urgent', left > 0 && left <= 3 && s.winner == null);
    el.classList.toggle('cleared', !!rd.cleared);
    el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse');
  }
  /* v92: 🏆 주간 제약 챌린지 배지 — 🏆 제약 챌린지 N/3 · [테마명] (탭하면 테마·조건 요약 토스트) */
  function challengeBadgeHTML(s) {
    const ch = s && s.meta && s.meta.challenge; if (!ch) return '';
    const st = Math.max(1, Math.floor(Number(ch.stage) || 1));
    const total = Math.max(1, Math.floor(Number(ch.stages) || 3));
    const nm = ch.themeName || ch.themeId || '제약';
    return `<span class="orig-challenge-badge${st >= total ? ' final' : ''}" id="orig-challenge-badge" data-stage="${st}" data-stages="${total}" data-theme="${UI.esc(ch.themeId || '')}" data-theme-name="${UI.esc(nm)}" data-week="${UI.esc(ch.weekId || '')}" data-hp="${Math.floor(Number(ch.hp) || 0)}" data-ai="${UI.esc(ch.ai || '')}" role="button" tabindex="0" title="${UI.esc('🏆 주간 제약 챌린지 ' + st + '/' + total + ' · ' + nm + ' — ' + (ch.themeRule || ''))}">🏆 제약 챌린지 ${st}/${total} · ${UI.esc(nm)}</span>`;
  }
  /* v94: 🧬 종족·속성 이중 시너지 배지 — 내 덱 12장이 단일 종족이면 상단에 표시(복합 시너지 포함, 탭하면 효과 토스트) */
  function synergyBadgeHTML(s) {
    const p = s && s.players ? s.players[B.myIdx] : null;
    const sy = p && p.synergy;
    if (!sy || !sy.active || !sy.tribe) return '';
    const combo = sy.comboId || '';
    const txt = sy.tribeIcon + ' ' + sy.tribeName + ' 12/12' + (combo ? (' · ' + sy.comboIcon + ' ' + sy.comboName) : '');
    return `<span class="orig-synergy-badge${combo ? ' combo' : ''}" id="orig-synergy-badge" data-active="1" data-tribe="${UI.esc(sy.tribe)}" data-tribe-name="${UI.esc(sy.tribeName)}" data-combo="${UI.esc(combo)}" data-combo-name="${UI.esc(sy.comboName || '')}" role="button" tabindex="0" title="${UI.esc('🧬 종족 시너지 — ' + sy.passiveName + ': ' + sy.passiveText + (combo ? (' / 복합 패시브 ' + sy.comboName + ': ' + sy.comboDesc) : '') + ' (탭하면 설명)')}">🧬 ${UI.esc(txt)}</span>`;
  }
  function expRelicSubtitle(ev) {
    if (!ev) return '';
    const an = a => (MD.ATTRS && MD.ATTRS[a] && MD.ATTRS[a].name) || a;
    switch (ev.kind) {
      case 'firstRes': return '🍀 개척자의 나침반 — ' + an(ev.attr) + ' 자원 +' + (ev.v || 1);
      case 'startMana': return '⭐ 마력의 잔불 — 마나 +' + (ev.v || 1);
      case 'turnMana': return '💧 마나의 크리스탈 — 마나 +' + (ev.v || 1);
      case 'turnHeal': return '💗 생명의 샘 — HP +' + (ev.amount || 0);
      case 'firstHeal': return '🌅 아침 이슬의 축복 — HP +' + (ev.amount || 0);
      case 'startEnemyDmg': return '🗡 선제 일격 — 적 영웅 HP -' + (ev.amount || 0);
      case 'summonBuff': return '⚔ 원정 유물 — 소환 크리처 강화' + (ev.atk ? ' 공+' + ev.atk : '') + (ev.hp ? ' HP+' + ev.hp : '') + (ev.def ? ' 방+' + ev.def : '');
      case 'summonRes': return '🔗 에린의 결속 — ' + an(ev.attr) + ' 자원 +' + (ev.v || 1);
      case 'spellDmg': return '🔮 주문 폭주의 고서 — 적 영웅 -' + (ev.amount || 1);
      case 'spellHeal': return '📜 치유의 주문서 — HP +' + (ev.amount || 0);
      case 'deathRes': return '💀 죽음의 환원 — ' + an(ev.attr) + ' 자원 +' + (ev.v || 1);
      case 'shieldStart': return '✨ 수호의 성광 — 보호막 ' + (ev.amount || 0);
      case 'shieldAbsorb': return '✨ 수호의 성광 — 피해 ' + (ev.amount || 0) + ' 흡수';
      default: return '';
    }
  }

  function boardCardHTML(c) {
    // creature on board — compact card with live stats
    const id = c.cid;
    const tmp = UI.cardEl(id, { lv: c.lv, cls: 'mini', noText: true, dataset: { name: c.name, iid: c.iid }, token: c.isToken ? { name: c.name, attr: c.attr, art: c.art, atk: c.atk, hp: c.hp, def: c.def } : undefined });
    const el = tmp;
    // override stats badges with live values
    const badges = el.querySelectorAll('.stat-badge');
    if (badges.length >= 3) {
      badges[0].innerHTML = '<small>⚔</small>' + c.atk;
      badges[1].innerHTML = '<small>🛡</small>' + (c.def || 0);
      badges[1].classList.toggle('zero', !(c.def > 0));
      badges[2].innerHTML = '<small>♥</small>' + c.hp;
    }
    // hp bar
    const hpPct = Math.max(0, Math.min(100, Math.round(c.hp / Math.max(1, c.maxHp) * 100)));
    const wrap = document.createElement('div');
    wrap.className = 'unit-wrap';
    wrap.dataset.p = ''; // set later
    wrap.innerHTML = `<div class="hp-bar-wrap unit-hp" style="position:absolute;left:6%;right:6%;bottom:15%;height:7px;z-index:11;display:${c.hp < c.maxHp ? 'block' : 'none'}"><div class="hp-bar small" style="width:${hpPct}%"></div></div>`;
    wrap.appendChild(el);
    // keywords
    const kws = [];
    if (c.kw.guard) kws.push('수호'); if (c.kw.rush) kws.push('속공'); if (c.kw.vamp) kws.push('흡혈'); if (c.kw.pierce) kws.push('관통');
    if (c.kw.ignoreGuard) kws.push('수호무시');
    if (c.regen) kws.push('재생' + c.regen); if (c.mres) kws.push('내성' + c.mres); if (c.reborn && !c.rebornUsed) kws.push('부활' + c.reborn);
    /* v24: 특수 크리처 표시 */
    if (c.ignoreDef) kws.push('방무'); if (c.multiHitNum > 1) kws.push('연사' + c.multiHitNum); if (c.doubleStrike) kws.push('2회공격');
    if (c.turnAtkGrow) kws.push('⚔성장'); if (c.turnDefGrow) kws.push('🛡성장'); if (c.turnAoeEnemy) kws.push('광역');
    /* v37 시너지 확장팩 패시브 배지 */
    if (c.turnHpGrow) kws.push('♥성장');
    if (c.turnRes) kws.push(({ G: '골드', M: '마나', L: '빛', D: '어둠', N: '자연' }[c.turnRes.attr] || '자원') + '+');
    if (c.attackBuff) kws.push('⚔지휘');
    if (c.spellTrigger) kws.push('주문+');
    if (c.spellReflect) kws.push('주문반사');
    if (c.turnHealHero) kws.push('♥치유');
    if (c.healBuff) kws.push('치유성장');
    if (c.atkPerGrave) kws.push('묘지+');
    if (c.onEnemyDeath) kws.push('수확');
    if (c.poisonStrike) kws.push('독공격');
    if (c.poisonThorns) kws.push('독가시');
    if (c.thorns) kws.push('가시');
    if (c.turnRandomEnemy) kws.push('⚡뇌전');
    if (kws.length) wrap.insertAdjacentHTML('beforeend', `<div class="unit-kws">${kws.map(k => `<span class="k">${k}</span>`).join('')}</div>`);
    if (c.poison > 0) wrap.insertAdjacentHTML('beforeend', `<div class="unit-poison">☠${c.poison}</div>`);
    if (c.silenced) wrap.insertAdjacentHTML('beforeend', `<div class="unit-poison" style="background:linear-gradient(180deg,#ddd,#888);color:#111;left:auto;right:-2px">침묵</div>`);
    if (c.frenzy > 0) wrap.insertAdjacentHTML('beforeend', `<div class="unit-frenzy" title="광란 — 다음 ${c.frenzy}회 공격이 수호 무시·무작위 대상">😵 광란${c.frenzy > 1 ? c.frenzy : ''}</div>`);
    if (c.bladeFrenzy) wrap.insertAdjacentHTML('beforeend', `<div class="unit-frenzy blade" title="마검의 광란 — 매 턴 커지는 지속 피해 + 무작위 타격">😵 마검${(c.bladeFrenzy.dmg || 1) > 1 ? ' ' + c.bladeFrenzy.dmg : ''}</div>`);
    if (E.canAttackNow(st(), B.myIdx === st().active ? B.myIdx : st().active, c) && c.attacked === false && side(st().active) === (wrap.dataset.s || '')) { /* handled per owner below */ }
    return wrap;
  }

  function laneHTML(p, lane, c, opts) {
    const s = side(p);
    const me = st().players[p];
    let cls = 'lane';
    let inner = '';
    if (c) {
      const wEl = boardCardHTML(c);
      wEl.dataset.p = s; // owner side
      if (st().active === p && E.canAttackNow(st(), p, c) && c.atk > 0) wEl.insertAdjacentHTML('beforeend', '<div class="unit-ready"></div>');
      inner = wEl.outerHTML;
    }
    const tm = B.targetMode;
    if (tm) {
      if (tm.type === 'lane' && p === B.myIdx && !c) cls += ' pickable';
      if (tm.type === 'enemyCreature' && p !== B.myIdx && c) cls += ' targetable';
      if (tm.type === 'allyCreature' && p === B.myIdx && c) cls += ' targetable ally-target';
      if (tm.type === 'anyCreature' && c) cls += ' targetable' + (p === B.myIdx ? ' ally-target' : '');
      if (tm.type === 'chainLine' && p !== B.myIdx) cls += ' targetable chain-line';
      if (tm.type === 'chainRange' && p !== B.myIdx) {
        cls += ' targetable chain-line';
        /* 1차 탭으로 시작 칸을 고르면 그 칸만 강조(▶·하이라이트). 2차 탭에서 시작~끝 범위로 시전 */
        if (tm.start != null && lane === tm.start) cls += ' chain-hl chain-start';
      }
    }
    return `<div class="${cls}" id="lane-${s}-${lane}" data-p="${s}" data-lane="${lane}">${inner}</div>`;
  }

  /* v36: 지금 낼 수 없는 카드의 사유 배지 문구 — 엔진의 E.playBlockReason 분기 그대로 */
  function handBlockLabel(reason) {
    if (reason === 'board_full') return '필드 가득';
    if (reason === 'no_target') return '대상 없음';
    if (reason === 'variant_low') return 'Lv.1 불가';
    if (reason === 'exp') return 'EXP 부족';
    return '사용 불가';
  }
  function handCardEl(h, me, active, handIdx) {
    const def = MD.CARD[h.id]; const L = def.lv[me.lv - 1];
    const cost = E.cardCostNow(st(), B.myIdx, h); // 기본 비용 + 무덤 비용
    const affordable = (me.res[def.attr] || 0) >= cost;
    const canPlayNow = active && E.canPlay(st(), B.myIdx, h.iid);
    /* v36: 밝기(cant)도 정렬(handDisplayOrder)과 똑같이 '지금 낼 수 있는 카드(canPlay)' 기준으로 통일.
       자원은 충분하지만 대상 없음·필드 가득 등으로 낼 수 없는 카드도 어둡게(cant) 표시하고 사유 배지를 단다. */
    const blockReason = canPlayNow ? '' : ((E.playBlockReason && E.playBlockReason(st(), B.myIdx, h.iid)) || 'unplayable');
    /* v63: 원작 전장 — 전투 중 손패 합체 강조 표시 제거 */
    const cls = (B.sel === h.iid ? 'selected ' : '') + (!active ? 'dim ' : '') + ((active && !canPlayNow) ? 'cant ' : '') + (canPlayNow && B.sel !== h.iid ? 'canplay ' : '');
    /* v14: data-playable(지금 낼 수 있는지)·data-hand-idx(원본 hand 인덱스) — 표시 순서와 원본 인덱스를 분리해 둔다.
       클릭·소환·버리기·상세 핸들러는 종전대로 dataset.iid → 원본 hand의 iid 조회만 사용한다. */
    const el = UI.cardEl(h.id, { lv: me.lv, cls: cls, dataset: { iid: h.iid, name: def.name, playable: canPlayNow ? '1' : '0', reason: blockReason || '', handIdx: String(handIdx == null ? -1 : handIdx) } });
    if (cost !== L.cost) {
      const cs = el.querySelector('.cost-gem .cost-num'); if (cs) cs.textContent = cost;
      const row = el.querySelector('.cost-gem .cost-row');
      if (row) { row.className = UI.costRowCls(cost); row.innerHTML = UI.costIcons(def.attr, cost); }
      const cg = el.querySelector('.cost-gem'); if (cg) { cg.classList.add('grave-up'); cg.title = '무덤 비용 +' + (h.graveCost || 0); }
    }
    if (active && !affordable) el.querySelector('.cost-gem').classList.add('unaff');
    /* v36: 자원은 충분한데 대상 없음/필드 가득으로 지금 못 내는 카드 → 코스트 보석은 그대로 두고 사유 배지만 표시
       v63: 변종 사유(Lv.1 -1 변종 불가 · +1 변종 EXP 부족)는 자원과 무관하게 사유 배지로 표시 */
    const vReason = (blockReason === 'variant_low' || blockReason === 'exp');
    if (active && !canPlayNow && (affordable || vReason)) {
      const chip = document.createElement('div');
      chip.className = 'hand-reason-chip' + (blockReason === 'board_full' ? ' full' : (vReason ? ' variant' : ''));
      chip.textContent = handBlockLabel(blockReason);
      chip.title = blockReason === 'board_full' ? '필드에 빈 레인이 없어 지금은 낼 수 없습니다'
        : (blockReason === 'no_target' ? '지정할 대상이 없어 지금은 낼 수 없습니다'
        : (blockReason === 'variant_low' ? '-1 변종은 영웅 Lv.1에서 발동할 수 없습니다 (Lv.2부터 Lv.1 능력치로 발동)'
        : (blockReason === 'exp' ? '+1 변종은 발동 시 영웅 EXP -1이 필요합니다 (현재 EXP ' + (me.xp || 0) + ' · 영웅 Lv.3 만렙은 EXP 면제)' : '지금은 낼 수 없습니다')));
      el.appendChild(chip);
    }
    return el;
  }

  /* v14: 전투 손패 '표시 순서'만 안정 정렬 — 지금 낼 수 있는 카드(canPlay) → 맨 앞(왼쪽), 못 내는 카드 → 뒤(오른쪽).
     · 원본 me.hand 배열과 인덱스는 절대 변경하지 않는다(PvP 동기화·소환·버리기·AI 모두 원본 hand/iid 기준).
     · 같은 그룹 안에서는 원래 상대 순서(원본 인덱스)를 그대로 유지해 시선이 덜 흔들리게 한다. */
  function handDisplayOrder(me, active) {
    const s = st();
    const rows = me.hand.map((h, idx) => ({ h: h, idx: idx, playable: (active && E.canPlay(s, B.myIdx, h.iid)) ? 0 : 1 }));
    rows.sort((a, b) => (a.playable - b.playable) || (a.idx - b.idx));
    return rows;
  }

  /* ---------- v98: 손패 가로 스크롤 힌트 ----------
     카드가 화면보다 많을 때만(5장 이상) 남은 카드가 있는 쪽에 페이드 + ◀/▶ 힌트를 켠다(.hand-zone.scroll-l/.scroll-r).
     · 카드 크기는 v78 수준 유지 · 겹침 0(gap 6px) · 4장 이하 중앙 정렬은 CSS(safe center)가 처리
     · 힌트 오버레이는 pointer-events:none → 터치 스크롤·카드 탭을 가로채지 않는다 */
  function syncHandScrollHints() {
    const hs = document.getElementById('hand-strip');
    const hz = hs ? hs.closest('.hand-zone') : (document.querySelector('#screen-battle .hand-zone'));
    if (!hs || !hz) return;
    const max = Math.max(0, hs.scrollWidth - hs.clientWidth);
    const sl = Math.max(0, hs.scrollLeft);
    const more = max > 1;
    hz.classList.toggle('hand-scrollable', more);
    hz.classList.toggle('scroll-l', more && sl > 1);
    hz.classList.toggle('scroll-r', more && sl < max - 1);
  }

  function render() {
    const s = st(); const my = B.myIdx, en = 1 - my;
    const me = P(my), op = P(en);
    const screen = document.getElementById('screen-battle');
    const myActive = myTurn();
    const act = canAct();
    const lvReq = E.levelReq(me.lv);
    const xpNow = Math.min(lvReq || 0, me.xp || 0);
    const canLvl = E.canLevelUp(s, my);
    const canRec = E.canRecall(s, my);
    const recallCost = E.recallHpCost(s, my);
    const stage = B.meta.stage;

    const enemyLanes = [0, 1, 2, 3, 4].map(l => laneHTML(en, l, op.lanes[l])).join('');
    const myLanes = [0, 1, 2, 3, 4].map(l => laneHTML(my, l, me.lanes[l])).join('');

    // hand — v14: 표시 순서만 정렬(낼 수 있는 카드가 맨 앞). 원본 me.hand는 그대로 둔다.
    const handOrder = handDisplayOrder(me, act);
    const handCards = handOrder.map(r => handCardEl(r.h, me, act, r.idx).outerHTML).join('') || '<div class="hand-empty">손패가 비었습니다</div>';

    // selected bar
    let selBar = '';
    if (B.targetMode) {
      const def = MD.CARD[me.hand.find(h => h.iid === B.targetMode.iid)?.id || ''] || null;
      const tmT = B.targetMode.type;
      let hint = '아군 크리처를 선택하세요';
      if (tmT === 'lane') hint = '소환할 빈 아군 레인을 선택하세요';
      else if (tmT === 'enemyCreature') hint = '적 크리처를 선택하세요';
      else if (tmT === 'allyCreature') hint = '아군 크리처를 선택하세요';
      else if (tmT === 'anyCreature') hint = '크리처를 선택하세요 (적·아군 모두 가능)';
      else if (tmT === 'chainLine') hint = '⚡ ' + (B.targetMode.dir === 'ltr' ? '좌→우' : '우→좌') + ' 감쇠 시작 칸을 선택하세요';
      else if (tmT === 'chainRange') hint = B.targetMode.start == null ? '⚡ 범위 시작 칸을 선택하세요 (2회 탭)' : '⚡ 범위 끝 칸을 선택하세요 (같은 칸 = 1칸)';
      selBar = `<div class="sel-bar"><span class="hint">🎯 ${hint}</span><button class="btn ghost" id="btn-cancel-target">취소</button></div>`;
    } else if (B.sel) {
      const h = me.hand.find(x => x.iid === B.sel);
      if (h) {
        const def = MD.CARD[h.id]; const L = def.lv[me.lv - 1];
        const okPlay = act && E.canPlay(s, my, h.iid);
        const tag = def.type === 'creature' ? '크리처' : '주문';
        /* v63: 원작 전장 — 손패 합체 힌트 제거 · 대신 변종 카드 안내 */
        const vSp = MD.splitVariantId ? MD.splitVariantId(h.id) : { tag: null };
        const vTip = vSp.tag ? `<div class="sel-variant-tip">🧬 <b>${UI.esc(MD.variantTagText(vSp.tag))} 변종</b> · 영웅 Lv.${me.lv} 기준 Lv.${MD.cardEffectiveLevel(h.id, me.lv)} ${def.type === 'creature' ? '능력치' : '비용'}${vSp.tag === '+1' ? (me.lv >= 3 ? ' · 영웅 Lv.3 만렙 EXP 면제 (차감 없음)' : ' · 발동 시 영웅 EXP -1') : (vSp.tag === '-1' && me.lv <= 1 ? ' · 영웅 Lv.1 발동 불가' : '')}</div>` : '';
        selBar = `<div class="sel-bar"><span class="sel-name">${UI.esc(def.name)} <small>Lv.${me.lv} · ${L.cost}${def.attr} · ${tag}${def.spellCat ? ' · ' + def.spellCat + '/' + def.castMode : ''}${def.spellCats ? ' · ' + def.spellCats.join('/') : ''}</small></span>` +
          `<button class="btn ${okPlay ? '' : 'dis'}" id="btn-use">${def.type === 'creature' ? '소환' : '시전'}</button>` +
          `<button class="btn blue" id="btn-discard">버리기 <small>+1${def.attr}</small></button>` +
          `<button class="btn ghost" id="btn-detail">상세</button>` +
          `<button class="btn ghost" id="btn-sel-cancel">✕</button>${vTip}</div>`;
      }
    }

    /* v24: 전투 상단 내 영웅 특성 배지 (🎭 아케인 현자 · 🌟 원소의 수호자 …) */
    const myHC = (MD.HERO_CLASSES || []).find(x => x.id === (me.heroClass || 'adventurer')) || null;
    const myHCActive = myHC ? (myHC.id === 'guardian' ? ((me.attrs || []).length === 1) : true) : true;
    const myHeroChip = myHC ? `<span class="hero-class-chip ${myHCActive ? '' : 'inactive'}" id="my-hero-class" title="${UI.esc(myHC.name + ' · ' + myHC.tag + ' — ' + myHC.effect)}">${myHC.icon} ${UI.esc(myHC.tag)}${myHCActive ? '' : ' (비활성)'}</span>` : '';
    const pvpTag = B.mode === 'pvp' ? (B.meta.pvp && B.meta.pvp.waitingOpp ? ' · 상대 응답 대기 중…' : '') : '';
    /* v81: 🎭 영웅 스킨 고유 필살기 버튼 상태 — 사용 가능(금박 펄스 ⚡ 스킬) · 사용 완료(어둡게 ✓ 완료) · 대기(내 턴 아님) */
    const mySkin = (E.heroSkinOf ? E.heroSkinOf(me) : null);
    const skUsed = !!(me.heroSkillUsed);
    const skCan = !!(mySkin && myActive && !B.busy && !skUsed && E.canHeroSkill(s, my));
    const skState = !mySkin ? 'none' : (skUsed ? 'used' : (skCan ? 'ready' : 'wait'));
    const skTitle = mySkin
      ? (skUsed ? ('✓ 필살기 사용 완료 — 「' + mySkin.skill.name + '」')
        : ('⚡ 필살기 「' + mySkin.skill.name + '」 — ' + mySkin.skill.desc + (skCan ? ' · 탭해서 바로 발동 (매 전투 1회 · 행동 소모 0)' : (myActive ? ' · 지금은 발동할 수 없습니다' : ' · 내 턴에 발동할 수 있습니다'))))
      : '영웅 스킨 없음';
    const heroSkillBadge = mySkin ? `<span class="hero-skill-badge ${skState}" id="btn-hero-skill" role="button" tabindex="0" data-skill="${UI.esc(mySkin.skill.id)}" data-state="${skState}">${skUsed ? '✓ 완료' : '⚡ 스킬'}</span>` : '';
    const leftN = Math.max(0, me.actionsLeft || 0);
    const enLeftN = Math.max(0, op.actionsLeft || 0);
    const turnLabel = s.winner != null ? '전투 종료' : (myActive ? (leftN <= 0 ? '행동 완료 — 턴 종료!' : '내 턴 — 행동 ' + leftN + '회 남음') : '상대 턴… (행동 ' + enLeftN + '/' + op.lv + ')');

    /* v74: 선택/해제·재렌더 때 손패 가로 스크롤 위치가 0으로 튀지 않게 보존 (뒤쪽 카드 선택 시 '맨앞으로 가버림' 방지) */
    const prevHandEl = document.getElementById('hand-strip');
    const prevHandScroll = prevHandEl ? prevHandEl.scrollLeft : 0;
    screen.classList.add('orig-battle');
    const enReq = E.levelReq(op.lv);
    const enXp = Math.min(enReq || 0, op.xp || 0);
    screen.innerHTML =
      `<div class="battle-bg" style="background-image:url('${MD.Art.url('assets/bg/bg_arena.webp')}')"></div>` +
      `<div class="battle-grid orig-battle-grid">` +
        /* v47: 특수 승리 조건 배너 (목표가 있는 스테이지일 때만) */
        objectiveBannerHTML(s) +
        /* ---- 상대 영웅 (좌상단): HP 구체 + 초록 Level/EXP 링 · 자원 구슬 5종 · 묘지 · 닉네임 ---- */
        `<div class="battle-topbar orig-enemy-zone">` +
          `<div class="orig-orb-wrap enemy" id="orb-wrap-enemy">` +
            expRingHTML(op, false) +
            `<div class="hp-orb side-enemy" id="hero-orb-enemy" style="--p:${Math.max(0, op.hp / op.maxHp).toFixed(3)}"><div class="hp-n">${op.hp}<small>/${op.maxHp}</small></div></div>` +
          `</div>` +
          `<div class="hero-portrait orig-enemy-portrait"><img src="${MD.Art.url(op.heroImg)}" data-art-path="${UI.esc(op.heroImg || '')}" alt=""></div>` +
          `<div class="hero-info">` +
            `<div class="hero-name-row"><span class="hero-name">${UI.esc(op.name)}${op.deckName && op.deckName !== op.name ? `<small>${UI.esc(op.deckName)}</small>` : ''}</span>${orderBadge(op)}${op.passive ? `<span class="passive-chip" title="${UI.esc(stage ? stage.passiveText : '')}">✦ ${UI.esc(op.passiveText || (stage && stage.passiveText) || '보스 기믹')}</span>` : ''}<span class="top-ctrls">${AU.muteBtnHTML ? AU.muteBtnHTML('battle-mute') : ''}${MD.BattleFX ? MD.BattleFX.battlePillHTML() : ''}</span></div>` +
            `<div class="orig-enemy-stats"><div class="enemy-res">${enemyResBeads(op)}</div>${graveHTML(op, false)}<div class="enemy-hand" title="상대 손패"><i></i><i></i><i></i><span>×${op.hand.length}</span></div></div>` +
            `<div class="orig-enemy-sub">${actionPips(op, s.active === en)}<span class="orig-exp-mini" title="상대 경험치">EXP ${enReq == null ? 'MAX' : enXp + '/' + enReq}</span></div>` +
          `</div>` +
          `<button class="menu-fab" id="battle-menu" title="메뉴">⋯</button>` +
        `</div>` +
        /* ---- 상태 표시줄(v111 고정 2줄): 1줄 = 턴 표시 · 난이도 배지 · 🤖 GM 자동/연속 자동 토글 · 2줄 = PiP · 요일 효과 · 모드 배지 ---- */
        `<div class="orig-status-row">` +
          `<div class="turn-chip" id="turn-chip"><span class="tc-label">${UI.esc(turnLabel)}${pvpTag}</span>${(() => {
            /* v26: 스토리 전투에서 GM 난이도가 기본값(6단계)과 다르면 작은 배지로 표시 */
            try {
              if (B.mode !== 'story' || !MD.Core || !MD.Core.storyDiffLevel) return '';
              const dl = MD.Core.storyDiffLevel();
              if (dl === (MD.STORY_DIFF_DEFAULT || 6)) return '';
              const dm = MD.Core.storyDiffMult();
              return `<span class="chip diff-lv-chip battle-diff-badge" id="battle-diff-badge" title="스토리 난이도 Lv.${dl} · 배율 ×${dm.toFixed(2)}">🎚️ 난이도 Lv.${dl} ×${dm.toFixed(2)}</span>`;
            } catch (e) { return ''; }
          })()}${gmAutoMiniHTML()}</div>` +
          /* v111: 📐 상태줄 2번째 줄 — PiP · 요일 · 결계 · 탑 · 원정 · 보스 · 챌린지 · 시너지 배지 (고정 높이 한 줄 · 줄바꿈 없음) */
          `<div class="orig-status-extra" id="orig-status-extra">` +
            battlePiPButtonHTML() +   /* v97: 📺 PiP 미니 창 버튼 — 일반 유저 포함 전투 중 언제든 */
            dayEffectBadgeHTML(s) +
            fieldAuraBadgeHTML(s) +
            towerRuleBadgeHTML(s) +
            expeditionBadgeHTML(s) +
            raidBadgeHTML(s) +
            challengeBadgeHTML(s) +
            synergyBadgeHTML(s) +
          `</div>` +
        `</div>` +
        // ---- board (5×2) ----
        `<div class="battle-board">` +
          `<div class="lanes-row enemy-row">${enemyLanes}</div>` +
          `<div class="board-center-line"><div class="rune">⚔</div></div>` +
          `<div class="lanes-row player-row">${myLanes}</div>` +
        `</div>` +
        /* ---- v61: 내 영웅 — 원작 1:1 배틀 HUD ----
           · 위 줄: 닉네임 · 행동 불꽃 · 자원 구슬 5종 · ☠ 묘지 카운터
           · 아래 줄: 좌하단 사각 초상화 · (스페이서) · HP 구체+LEVEL 링에 붙은 [레벨 업][묘지 재생] 원형 · 우측 [턴 종료](금박)[자원 획득](파랑) 원형
           · 하단 3버튼 바(action-strip) 제거 — 부채꼴 손패가 화면 맨 아래를 차지한다 */
        `<div class="battle-bottom-v2 orig-my-zone">` +
          `<div class="mybar orig-my-row">` +
            `<div class="orig-my-top">` +
              `<div class="my-ident">` +
                `<div class="my-name">${UI.esc(me.name)}${orderBadge(me)}${myHeroChip}</div>` +
                `<div class="my-sub-row">${actionPips(me, myActive)}</div>` +
              `</div>` +
              `<div class="res-bar orig-my-res">` + MD.ATTR_ORDER.map(a => `<div class="res-orb r${a} ${(!me.attrs || me.attrs.includes(a)) ? '' : 'offdeck'} ${me.res[a] === 0 ? 'zero' : ''}" id="orb-me-${a}" data-attr="${a}" title="${MD.ATTRS[a].name} 자원"><div class="gem"></div><span class="gn">${me.res[a]}</span></div>`).join('') + `</div>` +
              graveHTML(me, true) +
            `</div>` +
            `<div class="orig-my-ctl">` +
              `<div class="hero-portrait my-hero-portrait sk-${skState}${skCan ? ' clickable' : ''}" id="hero-skill-btn" role="button" tabindex="0" data-skin="${UI.esc(mySkin ? mySkin.id : '')}" data-state="${skState}" aria-label="${UI.esc(mySkin ? ('필살기 — ' + mySkin.name + ' 「' + mySkin.skill.name + '」') : '내 영웅 초상화')}" title="${UI.esc(skTitle)}"><img src="${MD.Core && MD.Core.avatarUrl ? MD.Core.avatarUrl() : MD.Art.url(me.heroImg)}" data-art-path="${MD.Core && MD.Core.avatarImgPath ? MD.Core.avatarImgPath() : (me.heroImg || '')}" alt="내 영웅 초상화">${heroSkillBadge}</div>` +
              `<div class="orig-my-spacer" aria-hidden="true"></div>` +
              `<div class="orig-act-cluster orig-act-orb" id="orig-act-orb">` +
                `<button type="button" class="orig-hud-btn orig-lvl-btn ${canLvl ? 'ready pulse' : ''}" id="btn-level" ${canLvl ? '' : 'disabled'} title="레벨 업 — ${lvReq ? ('경험치 ' + xpNow + '/' + lvReq + ' (행동 1회)') : '최대 레벨 Lv.3'}"><span class="ohb-ico">⬆</span><span class="ohb-lb">레벨 업</span><span class="ohb-sub">${lvReq ? xpNow + '/' + lvReq : 'MAX'}</span></button>` +
                `<button type="button" class="orig-hud-btn orig-recall-btn ${canRec ? 'ready' : ''}" id="btn-recall" ${canRec ? '' : 'disabled'} title="묘지 재생 — ${me.cemetery.length ? ('묘지 ' + me.cemetery.length + '장 회수 · 영웅 HP -' + recallCost) : '묘지가 비어 있음'}"><span class="ohb-ico">🪦</span><span class="ohb-lb">묘지 재생</span><span class="cnt">${me.cemetery.length}</span></button>` +
              `</div>` +
              `<div class="orig-orb-wrap me" id="orb-wrap-me">` +
                expRingHTML(me, true) +
                `<div class="hp-orb side-ally" id="hero-orb-me" style="--p:${Math.max(0, me.hp / me.maxHp).toFixed(3)}"><div class="hp-n">${me.hp}<small>/${me.maxHp}</small></div></div>` +
              `</div>` +
              `<div class="orig-act-cluster orig-act-right" id="orig-act-right">` +
                `<button type="button" class="orig-hud-btn orig-end-btn ${myActive && !B.busy ? 'ready' : ''}" id="btn-end" ${myActive && !B.busy ? '' : 'disabled'} title="턴 종료 — ${myActive ? (leftN <= 0 ? '전투를 시작합니다!' : '남은 행동 ' + leftN + '회를 버리고 턴을 넘깁니다') : '상대 차례'}"><span class="ohb-ico">⚔</span><span class="ohb-lb">턴 종료</span></button>` +
                `<button type="button" class="gather-fab orig-gather ${!act ? 'dis' : 'ready'}" id="btn-gather" title="자원 획득 — 덱 속성 중 무작위 +1 (행동 1회)"><span class="gi">💧</span><span class="gl">자원 획득</span></button>` +
              `</div>` +
            `</div>` +
          `</div>` +
          `<div class="hand-zone">` +
            selBar +
            `<div class="hand-strip hand-n${Math.min(handOrder.length, 8)}" id="hand-strip" data-count="${handOrder.length}">${handCards}</div>` +
          `</div>` +
        `</div>` +
      `</div>` +
      `<div class="battle-subtitle" id="battle-subtitle"></div>`;

    /* v74: 재렌더 직후 이전 손패 스크롤 위치 복원 */
    if (prevHandScroll) { const nh = document.getElementById('hand-strip'); if (nh) nh.scrollLeft = prevHandScroll; }
    /* v98: 손패 가로 스크롤 힌트(◀/▶ 페이드) 동기화 + 스크롤할 때마다 갱신 */
    syncHandScrollHints();
    const handStripEl = document.getElementById('hand-strip');
    if (handStripEl) {
      handStripEl.onscroll = syncHandScrollHints;
      /* 손패 장수가 바뀌거나 화면 폭이 달라져도 힌트가 맞도록 — 레이아웃 직후 한 번 더 */
      if (window.requestAnimationFrame) window.requestAnimationFrame(syncHandScrollHints);
    }

    // bindings
    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
    bind('battle-menu', openMenu);
    /* v30: 🤖 관리자 자동 전투 토글(전투 상단 턴 표시줄) — 전투 도중 실시간 ON/OFF, 진행 중 누르면 즉시 정지 */
    bind('battle-gm-auto-toggle', (e) => {
      if (e) { e.stopPropagation(); }
      toggleGmAutoFromBattle();
    });
    /* v94: 🔁 GM 연속 자동 버튼 — 누르는 즉시 예약 취소·정지 */
    bind('battle-gm-cont-toggle', (e) => {
      if (e) { e.stopPropagation(); }
      toggleAutoContinueFromBattle();
    });
    /* v97: 📺 PiP 미니 창 버튼 — 켜기/끄기 (사용자 탭 제스처 안에서 PiP 요청) */
    bind('battle-pip-toggle', (e) => {
      if (e) { e.stopPropagation(); }
      toggleBattlePiPFromBattle();
    });
    /* v94: 🧬 종족 시너지 배지 — 탭하면 기본 패시브 + 복합 패시브 효과 토스트 */
    bind('orig-synergy-badge', (e) => {
      if (e) { e.stopPropagation(); }
      try {
        const sy = B.state && B.state.players ? B.state.players[B.myIdx].synergy : null; if (!sy || !sy.active) return;
        const parts = ['🧬 ' + sy.tribeIcon + ' ' + sy.tribeName + ' 12/12 — ' + sy.passiveName + ': ' + sy.passiveText];
        if (sy.comboId) parts.push(sy.comboIcon + ' ' + sy.comboName + ' (복합 패시브): ' + sy.comboDesc);
        UI.toast(parts.join(' / '), 4200);
      } catch (err) { }
    });
    /* v18: 전투 상단 바 작은 음소거 버튼(🔊/🔇) */
    bind('battle-mute', (e) => {
      if (e) { e.stopPropagation(); }
      const on = AU.toggleMute ? AU.toggleMute() : !AU.isMuted();
      if (AU.syncControls) AU.syncControls();
      UI.toast(on ? '🔊 사운드 ON' : '🔇 전체 음소거');
    });
    /* v17: 전투연출 슬라이드 토글 — 누르는 즉시 이 기기에 저장되고 다음 공격부터 반영 */
    const sceneTog = document.getElementById('battle-scene-toggle');
    if (sceneTog && MD.BattleFX) sceneTog.onclick = (e) => {
      if (e) { e.stopPropagation(); }
      const on = MD.BattleFX.toggle();
      AU.click();
      UI.toast(on ? '⚔️ 전투 장면 연출 ON' : '⏩ 전투 장면 연출 OFF — 빠르게 진행');
      try { sceneTog.blur(); } catch (err) { }
    };
    bind('btn-gather', onGatherFab);
    /* v47: 원작 문맥 행동 — 초록 EXP 링(내 것) 탭 → 레벨 업 · 묘지 ☠ 탭 → 묘지 재생 */
    bind('lv-ring-me', (e) => { if (e) e.stopPropagation(); onLevel(); });
    bind('grave-me', (e) => { if (e) e.stopPropagation(); onRecall(); });
    bind('orig-day-badge', (e) => {
      if (e) e.stopPropagation();
      try {
        const idx = MD.dayEffectToday ? MD.dayEffectToday() : new Date().getDay();
        const d = MD.dayEffectFor ? MD.dayEffectFor(idx) : (MD.DAY_EFFECTS || [])[idx];
        if (d) UI.toast(d.icon + ' 오늘은 ' + d.name + ' — ' + d.desc + (s.dayEffect === idx ? '' : ' (전투 메뉴에서 켜기)'), 3600);
      } catch (err) { }
    });
    bind('orig-aura-badge', (e) => {
      if (e) e.stopPropagation();
      try {
        const fa = s.fieldAura; const info = fa && (MD.fieldAuraInfo ? MD.fieldAuraInfo(fa.id) : (MD.FIELD_AURA_BY_ID || {})[fa.id]);
        if (info) UI.toast(info.icon + ' 필드 결계 「' + info.name + '」 — ' + info.desc + ' · 남은 ' + fa.turns + '턴', 3200);
      } catch (err) { }
    });
    bind('orig-tower-badge', (e) => {
      if (e) e.stopPropagation();
      try {
        const tw = s.meta && s.meta.tower; if (!tw) return;
        UI.toast((tw.ruleIcon || '🗼') + ' 🗼 무한의 탑 ' + (tw.floor || 1) + '층 — ' + (tw.ruleName || '일반층') + ' · ' + (tw.ruleDesc || ''), 3400);
      } catch (err) { }
    });
    bind('orig-expedition-badge', (e) => {
      if (e) e.stopPropagation();
      try {
        const ex = s.meta && s.meta.expedition; if (!ex) return;
        const EX = MD.Orig && MD.Orig.Endgame && MD.Orig.Endgame.Expedition;
        const listTxt = (EX && EX.relicSummaryText) ? EX.relicSummaryText(ex.relics) : '';
        UI.toast('⚔️ 에린 로그라이크 원정 ' + (ex.stage || 1) + '/10전 · 유물 ' + expeditionRelicCount(ex) + '개 — ' + (listTxt || '아직 없음'), 3800);
      } catch (err) { }
    });
    bind('orig-raid-badge', (e) => {
      if (e) e.stopPropagation();
      try {
        const rd = s.meta && s.meta.raid; if (!rd) return;
        const left = raidRemainingTurns(s);
        const dmg = Math.max(0, Math.floor(Number(rd.dmg) || 0));
        const bossHp = Math.floor(Number(rd.bossHp) || 400);
        UI.toast('👹 주간 거대 보스 ' + (rd.bossName || '') + ' — 남은 ' + left + '턴 · 누적 ' + dmg + '딜 / 보스 HP ' + Math.max(0, Math.floor(Number(P(1 - B.myIdx).hp) || 0)) + ' · ' + (rd.cleared ? '격파!' : '10턴 안에 최대 딜을 노려보세요!'), 3600);
      } catch (err) { }
    });
    bind('orig-challenge-badge', (e) => {
      if (e) e.stopPropagation();
      try {
        const ch = s.meta && s.meta.challenge; if (!ch) return;
        const st = Math.max(1, Math.floor(Number(ch.stage) || 1));
        const total = Math.max(1, Math.floor(Number(ch.stages) || 3));
        UI.toast('🏆 주간 제약 챌린지 ' + st + '/' + total + ' · ' + (ch.themeIcon || '') + ' ' + (ch.themeName || '') + ' — ' + (ch.themeRule || '') + ' · 적 HP ' + Math.max(0, Math.floor(Number(P(1 - B.myIdx).hp) || 0)) + ' · ' + (ch.tier || '') + ' 시험관', 3600);
      } catch (err) { }
    });
    bind('btn-level', onLevel);
    bind('btn-recall', onRecall);
    bind('hero-skill-btn', onHeroSkill);
    const heroSkillBadgeEl = document.getElementById('btn-hero-skill'); if (heroSkillBadgeEl) heroSkillBadgeEl.onclick = onHeroSkill;
    bind('btn-end', onEnd);
    bind('btn-use', onUse);
    bind('btn-discard', onDiscard);
    bind('btn-detail', onDetailSel);
    bind('btn-sel-cancel', () => { B.sel = null; B.targetMode = null; render(); });
    bind('btn-cancel-target', () => { B.targetMode = null; render(); });
    document.querySelectorAll('#screen-battle .res-orb').forEach(o => { o.onclick = () => onOrb(o.dataset.attr); });
    document.querySelectorAll('#screen-battle .hand-strip .card').forEach(c => { c.onclick = () => onHandCard(c.dataset.iid); });
    document.querySelectorAll('#screen-battle .lane').forEach(l => { l.onclick = () => onLane(l.dataset.p, +l.dataset.lane); });
    UI.bindTilt(screen);
    /* v17: 승자가 정해진 상태로 렌더됐는데 결과 처리가 빠졌다면 잠시 뒤 finish() 재시도 */
    if (s.winner != null && !B.resultShown && !B.busy) {
      setTimeout(() => {
        try { const cur = st(); if (cur && cur.winner != null && !B.resultShown && !B.busy) finish(); } catch (e) { }
      }, 80);
    }
    /* v97: 📺 PiP 미니 창이 켜져 있으면 상태 변경(HP·턴·배지·카운트다운)을 즉시 캔버스에 반영 */
    try { if (MD.Orig && MD.Orig.BattlePiP && MD.Orig.BattlePiP.onBattleRender) MD.Orig.BattlePiP.onBattleRender(); } catch (e) { }
  }
  B.render = render;
  B.syncHandScrollHints = syncHandScrollHints;   /* v98: 손패 가로 스크롤 힌트 재계산(테스트·외부 호출용) */

  /* ---------------- interactions ---------------- */
  function onHandCard(iid) {
    if (B.busy) return;
    if (B.targetMode) { if (B.targetMode.iid === iid) { B.targetMode = null; render(); return; } }
    /* v63: 원작 전장 — 손패 두 장을 탭해 합체하는 경로 제거 */
    B.sel = (B.sel === iid) ? null : iid; B.fuseSel = null; B.targetMode = null; B.gatherMode = false;
    AU.click(); render();
  }
  function onUse() {
    if (B.busy || !B.sel) return;
    const s = st(), my = B.myIdx, me = P(my);
    const h = me.hand.find(x => x.iid === B.sel); if (!h) return;
    const def = MD.CARD[h.id]; const L = def.lv[me.lv - 1];
    if (!myTurn() || !(me.actionsLeft > 0)) { UI.toast('남은 행동이 없습니다 — 턴을 종료하세요'); return; }
    const costNow = E.cardCostNow(s, my, h);
    if (!E.canPlay(s, my, h.iid)) {
      const why = E.playBlockReason ? E.playBlockReason(s, my, h.iid) : '';
      if (why === 'variant_low') UI.toast('-1 변종은 영웅 Lv.1에서 발동할 수 없습니다 — Lv.2부터 Lv.1 능력치로 발동합니다', 2600);
      else if (why === 'exp') UI.toast('+1 변종은 발동 시 영웅 EXP -1이 필요합니다 (현재 EXP ' + (me.xp || 0) + ' · 영웅 Lv.3 만렙은 EXP 면제)', 2600);
      else if ((me.res[def.attr] || 0) < costNow) UI.toast(MD.ATTRS[def.attr].name + ' 자원이 부족합니다 (필요 ' + costNow + (h.graveCost ? ' = ' + L.cost + '+무덤 ' + h.graveCost : '') + ')');
      else if (def.type === 'creature' && !me.lanes.some(l => !l)) UI.toast('빈 레인이 없습니다');
      else if (def.type === 'spell' && (L.eff || []).some(o => o.op === 'summonThreeHeroes') && !me.lanes.some(l => !l)) UI.toast('빈 레인이 없어 3용사를 소환할 수 없습니다');
      else UI.toast('대상이 없습니다');
      return;
    }
    if (def.type === 'creature') { B.targetMode = { iid: h.iid, type: 'lane' }; AU.click(); render(); return; }
    const tgt = L.target || 'none';
    if (tgt === 'none') { doAction({ type: 'play', iid: h.iid, targetLane: null }); }
    else if (tgt === 'chain') { openChainModal(h); }
    else if (tgt === 'anyCreature') { B.targetMode = { iid: h.iid, type: 'anyCreature' }; AU.click(); render(); }
    else { B.targetMode = { iid: h.iid, type: tgt === 'enemyCreature' ? 'enemyCreature' : 'allyCreature' }; AU.click(); render(); }
  }

  /* v24: ⚡ 체인라이트닝 — 컴팩트한 발동 방식 선택 팝업 (좌→우 감쇠 / 우→좌 감쇠 / 범위 지정 1~5칸) */
  function openChainModal(h) {
    const s = st(), me = P(B.myIdx);
    const L = MD.CARD[h.id].lv[me.lv - 1];
    const base = ((L.eff || []).find(o => o.op === 'chainLightning') || {}).base || 0;
    const html = `<h3>⚡ 체인라이트닝 <span style="font-size:12px;color:var(--dim);font-family:var(--f-body)">Lv.${me.lv} · 시작 피해 ${base} · 마법 · 지정</span></h3>` +
      `<div class="chain-mode-list">` +
        `<button type="button" class="chain-mode" data-chain-mode="ltr"><b>➡️ 좌 → 우 (감쇠형)</b><small>지정한 칸부터 오른쪽 끝까지 <b>${base}</b>에서 칸마다 <b>-1</b> 감소한 마법 피해</small></button>` +
        `<button type="button" class="chain-mode" data-chain-mode="rtl"><b>⬅️ 우 → 좌 (감쇠형)</b><small>지정한 칸부터 왼쪽 끝까지 <b>${base}</b>에서 칸마다 <b>-1</b> 감소한 마법 피해</small></button>` +
        `<button type="button" class="chain-mode" data-chain-mode="range"><b>🎯 범위 지정 (1~5칸)</b><small>2회 탭으로 시작~끝 칸 선택 · 좁을수록 강함 (1칸 ×1.6 · 2칸 ×1.3 · 3칸 ×1.0 · 4칸 ×0.8 · 5칸 ×0.65)</small></button>` +
      `</div>` +
      `<div class="modal-actions"><button class="btn ghost" id="chain-cancel">취소</button></div>`;
    UI.modal(html, { cls: 'chain-modal', onMount: (m) => {
      m.querySelectorAll('[data-chain-mode]').forEach(b => { b.onclick = () => {
        const mode = b.dataset.chainMode; UI.closeModal(); AU.click();
        if (mode === 'range') B.targetMode = { iid: h.iid, type: 'chainRange', start: null };
        else B.targetMode = { iid: h.iid, type: 'chainLine', dir: mode };
        render();
      } });
      const cb = m.querySelector('#chain-cancel'); if (cb) cb.onclick = () => { UI.closeModal(); };
    } });
  }
  function onDiscard() {
    if (B.busy || !B.sel) return;
    const s = st(), my = B.myIdx, me = P(my);
    if (!myTurn() || !(me.actionsLeft > 0)) { UI.toast('남은 행동이 없습니다 — 턴을 종료하세요'); return; }
    doAction({ type: 'discard', iid: B.sel });
  }
  function onDetailSel() {
    const me = P(B.myIdx); const h = me.hand.find(x => x.iid === B.sel); if (!h) return;
    UI.showCardDetail(h.id, { curLv: me.lv, actions: [
      { label: MD.CARD[h.id].type === 'creature' ? '소환' : '시전', cls: '', onClick: () => { UI.closeModal(); onUse(); } },
      { label: '버리기 (+1' + MD.CARD[h.id].attr + ' 자원)', cls: 'blue', onClick: () => { UI.closeModal(); onDiscard(); } }
    ] });
  }
  function onOrb(attr) {
    // 원작: 자원 얻기는 속성을 고를 수 없고 덱 속성 중 무작위 +1
    if (B.busy) return;
    UI.toast('자원 얻기는 덱 속성 중 무작위 +1 — 오른쪽 아래 [자원 얻기] 버튼을 누르세요');
  }
  function onGatherFab() {
    if (B.busy || !canAct()) return;
    B.sel = null; B.targetMode = null; AU.click();
    doAction({ type: 'gather' });
  }
  function onLevel() {
    if (B.busy) return;
    const s = st(); const me = P(B.myIdx);
    if (!myTurn() || !(me.actionsLeft > 0)) { UI.toast('남은 행동이 없습니다 — 턴을 종료하세요'); return; }
    if (!E.canLevelUp(s, B.myIdx)) {
      const req = E.levelReq(me.lv);
      UI.toast(req ? '레벨 업에는 경험치 ' + req + '이 필요합니다 (현재 ' + Math.min(req, me.xp || 0) + '/' + req + ')' : '이미 최대 레벨입니다');
      return;
    }
    doAction({ type: 'levelup' });
  }
  /* v81: ⚡ 영웅 고유 필살기 — 확인 없이 1탭 즉시 발동 (내 턴 · 매 전투 1회 · 행동 소모 0) */
  function onHeroSkill(e) {
    if (e && e.stopPropagation) e.stopPropagation();
    if (B.busy) return;
    const s = st(); if (!s) return;
    if (!myTurn()) { UI.toast('내 턴에만 필살기를 발동할 수 있습니다'); return; }
    const me = P(B.myIdx);
    if (me.heroSkillUsed) { UI.toast('이번 전투의 필살기는 이미 사용했습니다'); return; }
    if (!E.canHeroSkill(s, B.myIdx)) { UI.toast('지금은 필살기를 발동할 수 없습니다'); return; }
    B.sel = null; B.targetMode = null; B.gatherMode = false;
    try { AU.click(); } catch (err) { }
    doAction({ type: 'heroSkill' });
  }
  /* v81: 필살기 컷인 배너 — 화면 중앙에 영웅 초상 + ⚡ 「스킬명」 + 효과 0.9초 페이드 */
  function showHeroSkillCutin(ev) {
    try {
      const old = document.getElementById('hero-skill-cutin'); if (old) old.remove();
      const skin = (MD.HERO_SKINS || []).find(x => x.id === ev.skinId) || null;
      const mine = ev.p === B.myIdx;
      const rawImg = ev.img || (skin && skin.img) || '';
      const img = rawImg ? (MD.Art && MD.Art.url ? MD.Art.url(rawImg) : rawImg) : '';
      const el = document.createElement('div');
      el.id = 'hero-skill-cutin';
      el.className = 'hero-skill-cutin attr-' + (ev.attr || 'G') + (mine ? ' mine' : ' foe');
      el.dataset.skin = ev.skinId || '';
      el.dataset.skill = ev.skillId || '';
      el.dataset.p = String(ev.p);
      el.innerHTML = '<div class="hsk-band">' +
        '<div class="hsk-portrait">' + (img ? '<img src="' + img + '" alt="">' : '') + '</div>' +
        '<div class="hsk-text">' +
          '<div class="hsk-kicker">⚡ 필살기 · ' + UI.esc((ev.skinIcon || '') + ' ' + (ev.skinName || '')) + (mine ? '' : ' · 상대') + '</div>' +
          '<div class="hsk-name">「' + UI.esc(ev.name || '필살기') + '」!</div>' +
          '<div class="hsk-eff">' + UI.esc(ev.short || ev.desc || '') + '</div>' +
        '</div>' +
      '</div>';
      el.style.pointerEvents = 'none';
      document.body.appendChild(el);
      try { if (AU.skillCharge) AU.skillCharge(ev.attr || 'G', true); } catch (err) { }
      setTimeout(function () { try { if (AU.skillImpact) AU.skillImpact(ev.attr || 'G', { royal: true, quiet: true }); } catch (err) { } }, 140);
      setTimeout(function () { try { el.classList.add('out'); } catch (err) { } }, 820);
      setTimeout(function () { try { if (el.parentNode) el.parentNode.removeChild(el); } catch (err) { } }, 1100);
    } catch (err) { console.error('heroSkill cutin error', err); }
  }
  function onRecall() {
    if (B.busy) return;
    const s = st(); const me = P(B.myIdx);
    if (!myTurn() || !(me.actionsLeft > 0)) { UI.toast('남은 행동이 없습니다 — 턴을 종료하세요'); return; }
    if (!E.canRecall(s, B.myIdx)) {
      UI.toast(me.cemetery.length === 0 ? '묘지가 비어 있습니다' : '남은 행동이 없습니다');
      return;
    }
    const cost = E.recallHpCost(s, B.myIdx);
    UI.confirm('묘지 재생', '묘지의 카드 ' + me.cemetery.length + '장을 모두 손패로 되돌립니다.\n영웅 HP를 ' + cost + ' 잃고(1 미만으로 내려가지 않음), 되돌린 카드는 비용이 1씩 오릅니다.', '묘지 재생').then(ok => { if (ok) doAction({ type: 'recall' }); });
  }
  function onLane(sideStr, lane) {
    if (B.busy) return;
    const nowSide = sideStr === 'me' ? B.myIdx : 1 - B.myIdx;
    const c = P(nowSide).lanes[lane];
    const tm = B.targetMode;
    if (tm) {
      if (tm.type === 'lane' && nowSide === B.myIdx && !c) { doAction({ type: 'play', iid: tm.iid, lane }); return; }
      if (tm.type === 'enemyCreature' && nowSide !== B.myIdx && c) { doAction({ type: 'play', iid: tm.iid, targetLane: lane }); return; }
      if (tm.type === 'allyCreature' && nowSide === B.myIdx && c) { doAction({ type: 'play', iid: tm.iid, targetLane: lane }); return; }
      if (tm.type === 'anyCreature' && c) { doAction({ type: 'play', iid: tm.iid, targetLane: lane, targetSide: nowSide === B.myIdx ? 'ally' : 'enemy' }); return; }
      if (tm.type === 'chainLine' && nowSide !== B.myIdx) { doAction({ type: 'play', iid: tm.iid, mode: tm.dir, startLane: lane }); return; }
      if (tm.type === 'chainRange' && nowSide !== B.myIdx) {
        if (tm.start == null) { tm.start = lane; AU.click(); render(); return; }
        const a = Math.min(tm.start, lane), b = Math.max(tm.start, lane);
        doAction({ type: 'play', iid: tm.iid, mode: 'range', startLane: a, endLane: b }); return;
      }
      UI.toast('선택할 수 없는 대상입니다'); return;
    }
    if (c) {
      // detail view of board creature
      UI.showCardDetail(c.cid, { curLv: c.lv, actions: [] });
      const info = { atk: c.atk, def: c.def, hp: c.hp, maxHp: c.maxHp };
      UI.toast(c.name + ' — 현재 공격력 ' + c.atk + ' / 방어력 ' + c.def + ' / 체력 ' + c.hp + '/' + c.maxHp + (c.poison ? ' · 독 ' + c.poison : ''));
    }
  }

  function trackMission(action) {
    const C = MD.Core;
    if (action.type === 'play') {
      const me = P(B.myIdx); // card already moved; use action id? look at events
    }
    const s = st();
    const evs = s.events;
    // based on recent events since B.lastSeq (will be advanced after playback)
    evs.filter(e => e.seq > B.lastSeq).forEach(e => {
      if (e.t === 'spell' && e.p === B.myIdx) { C.stats.spells = (C.stats.spells || 0) + 1; C.missionEvent('spell', 1); }
      if (e.t === 'summon' && e.p === B.myIdx) { C.stats.summons = (C.stats.summons || 0) + 1; C.missionEvent('summon', 1); }
      if (e.t === 'levelup' && e.p === B.myIdx) { C.stats.levelups = (C.stats.levelups || 0) + 1; C.missionEvent('levelup', 1); }
    });
    if (action.type === 'recall') C.missionEvent('recall', 1);
    if (action.type === 'discard') C.missionEvent('discard', 1);
    C.saveStats();
  }

  /* v31: doAction — 예외가 나도 B.busy 가 영구 고착되지 않게 try/catch/finally 로 감싼다.
     (v30 까지는 E.applyAction / trackMission / playEvents 어디서든 예외가 나면 B.busy=true 로 굳어 전투가 멈췄다) */
  async function doAction(action) {
    if (B.busy) return;
    const s = st();
    if (!s || s.winner != null) return;
    B.busy = true; B.sel = null; B.targetMode = null; B.gatherMode = false;
    try {
      const res = E.applyAction(s, B.myIdx, action);
      if (!res.ok) { UI.toast('할 수 없는 행동입니다 (' + res.error + ')'); return; }
      try { trackMission(action); } catch (e) { console.error('trackMission error', e); }
      try { render(); } catch (e) { console.error('doAction render error', e); } // reflect immediately, then animate events
      await playEvents(res.events, s.seq);
      B.lastSeq = s.seq;
    } catch (e) {
      console.error('doAction error', e);
    } finally {
      B.busy = false;
      if (B.state === s) {
        try { render(); } catch (e) { console.error('doAction render error', e); }
      }
    }
    if (B.state !== s) return;
    try { if (B.mode === 'pvp') pushPvp(); } catch (e) { }
    try { checkBossTaunt(); } catch (e) { }
    if (s.winner != null) finish();
  }

  async function onEnd() {
    if (B.busy || !myTurn()) return;
    try { await endTurnFlow(B.myIdx); } catch (e) { console.error('endTurn error', e); try { B.busy = false; render(); } catch (e2) { } }
  }
  B.endTurn = onEnd;

  /* v31: endTurnFlow — E.endTurn/playEvents/aiTurn 예외에서도 B.busy 를 반드시 해제 */
  async function endTurnFlow(actor) {
    B.busy = true; B.sel = null; B.targetMode = null; B.gatherMode = false;
    const s = st();
    try {
      const res = E.endTurn(s, actor);
      if (res.ok) await playEvents(res.events, s.seq);
      B.lastSeq = s.seq;
    } catch (e) {
      console.error('endTurnFlow error', e);
      try { B.lastSeq = s.seq; } catch (e2) { }
    } finally {
      B.busy = false;
      if (B.state === s) {
        try { render(); } catch (e) { console.error('endTurnFlow render error', e); }
      }
    }
    if (B.state !== s) return;
    try { checkBossTaunt(); } catch (e) { }
    if (s.winner != null) { finish(); return; }
    if (B.mode === 'pvp') { if (actor === B.myIdx) pushPvp(); return; }
    if (s.active !== B.myIdx) { await aiTurn(); }
  }
  B.endTurnFlow = endTurnFlow;

  function aiLevel() {
    const s = st(); const ai = P(1 - B.myIdx);
    if (B.meta.aiLevel) return B.meta.aiLevel;
    if (ai.aiLevel) return ai.aiLevel;
    return 'master';
  }

  /* v31: aiTurn — 예외가 나도 B.busy 를 반드시 해제하고, 내 턴 복귀 시 GM 자동 전투를 재개(또는 워치독이 이어받음) */
  async function aiTurn() {
    const s = st();
    if (!s) return;
    const aiIdx = s.active;
    if (s.winner != null || aiIdx === B.myIdx) return;
    B.busy = true;
    let guard = 0;
    try {
      // 원작: 레벨만큼 여러 번 행동한 뒤 턴 종료 (전투 페이즈) · v81: 행동 소모 0 필살기 1회는 행동을 다 쓴 뒤에도 시도
      while (s.winner == null && s.active === aiIdx && guard++ < 10) {
        const aiNow = s.players[aiIdx];
        if (aiNow.actionsLeft <= 0 && !(E.canHeroSkill && E.canHeroSkill(s, aiIdx))) break;
        await sleep(420);
        if (B.state !== s) return;
        const act = E.aiChoose(s, aiIdx, aiLevel());
        if (!act) break;
        const res = E.applyAction(s, aiIdx, act);
        if (!res.ok) break;
        subtitle(aiActionText(act));
        render();
        await playEvents(res.events, s.seq);
        render();
        await sleep(280);
      }
    } catch (e) { console.error('aiTurn error', e); }
    if (B.state !== s) { if (!B.state) B.busy = false; return; }   /* 새 전투/화면으로 바뀌었으면 종료 */
    if (s.winner != null) { B.busy = false; try { render(); } catch (e) { } finish(); return; }
    if (s.active === aiIdx) {
      try { await endTurnFlow(aiIdx); } catch (e) { console.error('aiTurn endTurnFlow error', e); }
      if (B.state === s && s.winner == null) { B.busy = false; try { render(); } catch (e) { } scheduleAutoTurn(420); }
      return;
    }
    B.busy = false;
    try { render(); } catch (e) { }
    scheduleAutoTurn(420);   /* v30: 상대 턴이 끝나 내 턴이 되면 GM 자동 전투 재개 */
  }
  async function maybeAITurn() {
    const s = st(); if (!s) return;
    if (B.mode === 'pvp') return;
    if (s.winner == null && s.active !== B.myIdx && !B.busy) {
      try { await aiTurn(); } catch (e) { console.error('maybeAITurn error', e); try { B.busy = false; } catch (e2) { } }
    }
  }

  function aiActionText(act) {
    const s = st(); const aiIdx = s.active; const p = P(aiIdx);
    switch (act.type) {
      case 'gather': return `${p.name}: 자원 획득`;
      case 'discard': return `${p.name}: 카드를 버리고 자원을 모읍니다`;
      case 'levelup': return `${p.name}: 영웅 레벨 업!`;
      case 'recall': return `${p.name}: 묘지 재생!`;
      case 'heroSkill': { const sk = p.heroSkillUsed ? (E.heroSkinOf(p) || {}).skill : null; return `${p.name}: ⚡ 필살기${sk ? ' 「' + sk.name + '」' : ''} 발동!`; }
      case 'play': {
        const card = p.hand.find(h => h.iid === act.iid);
        if (!card) return `${p.name}의 행동`;
        const def = MD.CARD[card.id];
        return `${p.name}: ${def.name} ${def.type === 'creature' ? '소환' : '시전'}!`;
      }
      default: return `${p.name}의 행동`;
    }
  }

  function josa(word, withFinal, withoutFinal) {
    const w = String(word || '').trim();
    if (!w) return withoutFinal;
    const code = w.charCodeAt(w.length - 1);
    if (code < 0xAC00 || code > 0xD7A3) return withoutFinal;
    return ((code - 0xAC00) % 28) > 0 ? withFinal : withoutFinal;
  }

  /* ---------------- event playback ---------------- */
  function subtitle(text) {
    const el = document.getElementById('battle-subtitle');
    if (!el) return;
    el.textContent = text; el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 900);
  }

  function laneCenter(p, lane) {
    const el = laneEl(p, lane);
    return center(el);
  }
  function attrColor(attr) { return (MD.ATTRS[attr] || MD.ATTRS.G).color; }

  function popInCardAt(p, lane, cid, lv, isToken, c) {
    const el = laneEl(p, lane); if (!el) return;
    let wrap = el.querySelector('.unit-wrap');
    if (wrap) return;
    const tmp = UI.cardEl(cid, { lv: lv || 1, cls: 'mini', noText: true, token: isToken ? (c || { name: '토큰', attr: 'G', art: (MD.TOKENS[cid] && MD.TOKENS[cid].art) || '', atk: 0, hp: 0 }) : undefined });
    /* v9: 카드 착지 스케일 바운스 (CSS keyframes summonBounce) */
    tmp.classList.add('summon-pop');
    el.appendChild(tmp);
  }

  /* v31: playEvents — 시작/종료 훅(BeginBatch·EndBatch·batch 계산)의 예외도 전투 루프 밖으로 새지 않게 보호 */
  async function playEvents(events, seqLimit) {
    if (!events || !events.length) return;
    const my = B.myIdx;
    const BF = MD.BattleFX;
    /* v17: 전투 장면 연출 큐 — 한 번의 재생 묶음(행동·턴 종료)마다 스킵 상태를 새로 연다 */
    try { if (BF && BF.beginBatch) BF.beginBatch(); } catch (e) { }
    let batch = { atkCount: 0, spellCount: 0, consumed: {} };
    try {
      batch.atkCount = events.filter(e => e.t === 'attack' && (seqLimit == null || e.seq <= seqLimit)).length;
      batch.spellCount = events.filter(e => e.t === 'spell' && (seqLimit == null || e.seq <= seqLimit)).length;
    } catch (e) { }
    try {
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (seqLimit != null && ev.seq > seqLimit) break;
        try { await handleEvent(ev, events, i, batch); } catch (e) { /* keep playing */ }
      }
    } finally {
      try { if (BF && BF.endBatch) BF.endBatch(); } catch (e) { }
    }
  }
  B.playEvents = playEvents;

  /* v17: 공격 이벤트 바로 뒤의 피해/처치 이벤트를 미리 찾아 컷인 장면 데이터를 만든다 */
  function readCardHp(cardEl) {
    if (!cardEl) return null;
    const el = cardEl.querySelector('.stat-badge.hp');
    if (!el) return null;
    const n = parseInt(String(el.textContent || '').replace(/[^0-9]/g, ''), 10);
    return isFinite(n) ? n : null;
  }
  function readLaneMaxHp(lane, curHp) {
    if (!lane || curHp == null) return Math.max(1, curHp || 1);
    const wrap = lane.querySelector('.unit-hp');
    const bar = wrap ? wrap.querySelector('.hp-bar') : null;
    if (!wrap || !bar) return Math.max(1, curHp);
    if (wrap.style.display === 'none') return Math.max(1, curHp);   /* 풀피면 바가 숨겨져 있음 → 현재 HP = 최대 HP */
    const pct = parseFloat(bar.style.width);
    if (!isFinite(pct) || pct <= 0) return Math.max(1, curHp);
    return Math.max(curHp, Math.round(curHp / (pct / 100)));
  }
  function buildClashScene(ev, events, idx, batch) {
    const s = st(); if (!s) return null;
    const defP = 1 - ev.atkP;
    let hit = null, death = null, reborn = false;
    for (let j = idx + 1; j < events.length && j <= idx + 8; j++) {
      const e = events[j];
      if (e.t === 'attack' || e.t === 'turnEnd' || e.t === 'turnStart') break;
      if (!hit && (e.t === 'dmg' || e.t === 'heroDmg' || e.t === 'blocked')) hit = e;
      if (hit) {
        if (e.t === 'death' && e.p === defP && (ev.tgtSide === 'hero' || e.lane === ev.tgtLane)) { death = e; break; }
        if (e.t === 'reborn' && e.p === defP && e.lane === ev.tgtLane) reborn = true;
      }
    }
    const aEl = laneEl(ev.atkP, ev.atkLane);
    const aCardEl = aEl ? (aEl.querySelector('.unit-wrap .card') || aEl.querySelector('.card')) : null;
    const aAttr = aCardEl ? ((aCardEl.className.match(/attr-(\w)/) || [0, 'G'])[1]) : 'G';
    const aName = aCardEl ? (aCardEl.dataset.name || '크리처') : '크리처';
    const def = s.players[defP] || {};
    const fast = !!(batch && batch.atkCount >= 3);
    /* v25: 공격자 무기 계열(칼질/활/마법/발톱) + 관통(관통·방어 무시) 판정 */
    const atkStateC = (s.players[ev.atkP] && s.players[ev.atkP].lanes) ? s.players[ev.atkP].lanes[ev.atkLane] : null;
    const atkWeapon = (MD.BattleFX && MD.BattleFX.weaponType) ? MD.BattleFX.weaponType({ id: (atkStateC && atkStateC.cid) || (aCardEl && aCardEl.dataset.id) || '', name: (atkStateC && atkStateC.name) || aName }) : 'slash';
    const atkPierce = !!(atkStateC && ((atkStateC.kw && atkStateC.kw.pierce) || atkStateC.ignoreDef));
    if (ev.tgtSide === 'hero') {
      const imgEl = document.querySelector('#screen-battle .battle-topbar .hero-portrait img');
      const heroImg = imgEl ? imgEl.getAttribute('src') : ((defP === B.myIdx && MD.Core && MD.Core.avatarUrl) ? MD.Core.avatarUrl() : (def.heroImg && MD.Art ? MD.Art.url(def.heroImg) : ''));
      const heroHit = hit && hit.t === 'heroDmg' ? hit : null;
      const amount = heroHit ? heroHit.amount : Math.max(0, ev.atk || 0);
      const hpAfter = heroHit && heroHit.hp != null ? heroHit.hp : Math.max(0, def.hp || 0);
      const maxHp = Math.max(1, def.maxHp || hpAfter || 1);
      const hpBefore = Math.min(maxHp, hpAfter + amount);
      const blocked = !heroHit && !!(hit && hit.t === 'blocked') || amount <= 0;
      return {
        atkName: aName, atkAttr: aAttr, atkCardEl: aCardEl,
        tgtSide: 'hero', tgtName: def.name || '영웅', heroImg: heroImg || '',
        amount: amount, blocked: blocked, defLost: 0,
        hpBefore: hpBefore, hpAfter: hpAfter, maxHp: maxHp,
        kill: !!(heroHit && (heroHit.hp <= 0 || s.winner === ev.atkP)),
        fast: fast, _hitSeq: hit ? hit.seq : null,
        weapon: atkWeapon, pierce: atkPierce, blockTier: blocked ? 'full' : ''
      };
    }
    const tEl = laneEl(defP, ev.tgtLane);
    const tCardEl = tEl ? (tEl.querySelector('.unit-wrap .card') || tEl.querySelector('.card')) : null;
    const tAttr = tCardEl ? ((tCardEl.className.match(/attr-(\w)/) || [0, 'G'])[1]) : 'G';
    const tName = tCardEl ? (tCardEl.dataset.name || (death && death.name) || '크리처') : ((death && death.name) || '크리처');
    let amount = 0, hpAfter = null, hpBefore = null, blocked = false, defLost = 0;
    if (hit && hit.t === 'dmg') {
      amount = hit.amount; hpAfter = hit.hp; hpBefore = (hit.hp != null ? hit.hp : 0) + hit.amount; defLost = hit.defLost || 0;
    } else if (hit && hit.t === 'blocked') {
      blocked = true; defLost = hit.defLost || 0;
      hpAfter = readCardHp(tCardEl); hpBefore = hpAfter;
    } else {
      amount = Math.max(0, (ev.atk || 0) - (ev.tgtDef || 0));
      hpAfter = readCardHp(tCardEl); hpBefore = (hpAfter != null ? hpAfter + amount : null);
    }
    if (hpAfter == null) hpAfter = 0;
    if (hpBefore == null) hpBefore = hpAfter;
    const maxHp = readLaneMaxHp(tEl, hpBefore);
    /* v25: 완전 방어(full) 또는 DEF가 원시 피해의 40% 이상을 흡수하면 부분 방어(partial) */
    const blockTier = blocked ? 'full' : (defLost > 0 && defLost >= Math.max(1, Math.floor((amount + defLost) * 0.4)) ? 'partial' : '');
    return {
      atkName: aName, atkAttr: aAttr, atkCardEl: aCardEl,
      tgtSide: 'creature', tgtName: tName, tgtAttr: tAttr, tgtCardEl: tCardEl,
      amount: amount, blocked: blocked, defLost: defLost,
      hpBefore: hpBefore, hpAfter: hpAfter, maxHp: maxHp,
      kill: !!(death && !reborn),
      fast: fast, _hitSeq: hit ? hit.seq : null,
      weapon: atkWeapon, pierce: atkPierce, blockTier: blockTier
    };
  }

  async function handleEvent(ev, events, idx, batch) {
    const my = B.myIdx;
    const s = st();
    const consumed = batch && batch.consumed; 
    switch (ev.t) {
      case 'summon': {
        const c = laneCenter(ev.p, ev.lane);
        const col = attrColor(ev.attr || (MD.CARD[ev.cid] && MD.CARD[ev.cid].attr) || (MD.TOKENS[ev.cid] && MD.TOKENS[ev.cid].attr) || 'G');
        /* v18: 등장 스킬 컷인 — 캐릭터 일러스트가 화면을 가로지르며 등장 (부활·토큰 제외) */
        let enterPlayed = 'off';
        if (MD.BattleFX && MD.BattleFX.enabled && MD.BattleFX.enabled() && !ev.revived && !ev.isToken) {
          try {
            const def = MD.CARD[ev.cid] || MD.TOKENS[ev.cid] || {};
            const artRaw = def.art || ev.art || '';
            const artUrl = (MD.Art && artRaw) ? MD.Art.url(artRaw) : artRaw;
            enterPlayed = await MD.BattleFX.play({ enter: true, atkName: ev.name || def.name || '크리처', atkAttr: ev.attr || def.attr || 'G', atkArt: artUrl, atkRarity: def.rarity || 'common', fast: !!(batch && (batch.atkCount >= 3 || batch.spellCount >= 2)) });
          } catch (e) { }
        }
        if (!ev.revived) subtitle(`${ev.name} 소환!`);
        else subtitle(`${ev.name} 부활!`);
        popInCardAt(ev.p, ev.lane, ev.cid, ev.lv, ev.isToken, { name: ev.name, attr: (MD.CARD[ev.cid] && MD.CARD[ev.cid].attr) || (MD.TOKENS[ev.cid] && MD.TOKENS[ev.cid].attr) || 'G', art: (MD.CARD[ev.cid] && MD.CARD[ev.cid].art) || (MD.TOKENS[ev.cid] && MD.TOKENS[ev.cid].art) || '', atk: ev.atk || 0, hp: ev.hp || 0, def: 0 });
        /* v9 소환 임팩트: 착지 바운스 + 속성 컬러 충격파 이중 링 + 파티클 버스트 */
        FX.ring(c.x, c.y, col, 170, 'thick');
        FX.ring(c.x, c.y, '#ffffff', 96);
        FX.flash(c.x, c.y, col);
        FX.burst(c.x, c.y, { count: 20, color: [col, '#ffffff'], speed: 6.5, size: 3.4, life: .7, shape: 'spark' });
        FX.burst(c.x, c.y, { count: 8, color: [col, '#fff6c4'], speed: 3, size: 2.8, life: .55, shape: 'star', gravity: -.02 });
        FX.floatNum(c.x, c.y - 26, ev.revived ? '부활!' : '소환!', 'buff');
        FX.shakeLane(laneEl(ev.p, ev.lane));
        if (enterPlayed !== 'played') AU.summon();
        await sleep(ev.revived ? 330 : 270);
        break;
      }
      case 'spell': {
        const col = attrColor(ev.attr);
        subtitle(`${ev.name} 시전!`);
        /* v18: 주문 시전 스킬 컷인 — 주문 카드 일러스트로 풀스크린 컷인 후 보드 이펙트 */
        let spellPlayed = 'off';
        if (MD.BattleFX && MD.BattleFX.enabled && MD.BattleFX.enabled()) {
          try {
            const def = MD.CARD[ev.cid] || MD.TOKENS[ev.cid] || {};
            const artRaw = def.art || ev.art || '';
            const artUrl = (MD.Art && artRaw) ? MD.Art.url(artRaw) : artRaw;
            spellPlayed = await MD.BattleFX.play({ spell: true, atkName: ev.name || def.name || '주문', atkAttr: ev.attr || def.attr || 'G', atkArt: artUrl, atkRarity: def.rarity || 'common', fast: !!(batch && (batch.spellCount >= 2 || batch.atkCount >= 3)) });
          } catch (e) { }
        }
        const from = { x: innerWidth / 2, y: innerHeight - 120 };
        const to = ev.targetLane != null ? laneCenter(ev.targetSide === 'enemy' ? 1 - ev.p : ev.p, ev.targetLane) : { x: innerWidth / 2, y: innerHeight * 0.45 };
        /* v9 주문 시전 이펙트: 속성별 풀스크린 컬러 플래시/파동 + 빔 + 충격파 */
        FX.spellWave(ev.attr, ev.lv >= 3);
        FX.beam(from.x, from.y, to.x, to.y, col);
        if (ev.attr === 'M' || ev.attr === 'G') FX.bolt(from.x, from.y - 30, to.x, to.y, ev.attr === 'M' ? '#b9c4ff' : '#ffb347');
        await sleep(170);
        FX.flash(to.x, to.y, col); FX.ring(to.x, to.y, col, 200, 'thick'); FX.ring(to.x, to.y, '#ffffff', 110);
        FX.burst(to.x, to.y, { count: 24, color: [col, '#ffffff'], speed: 7, size: 3.6, life: .8, shape: 'spark' });
        if (ev.attr === 'L') FX.pillar(to.x, to.y, '#fff3b0', 240);
        if (ev.attr === 'D') FX.vignette('#7a2fd1', false);
        FX.hitstop(60);
        FX.shake(screenEl(), 'screen-shake');
        /* v25: 아마겟돈 — 적 필드 전체에 연속 낙뢰·폭발 폭격 */
        if (ev.cid === 's_armageddon' || ev.name === '아마겟돈') {
          try {
            const enP = 1 - ev.p;
            for (let l = 0; l < 5; l++) {
              const lp = laneCenter(enP, l);
              FX.bolt(lp.x + (Math.random() * 30 - 15), 0, lp.x, lp.y, '#c6d4ff');
              FX.ring(lp.x, lp.y, l === 2 ? '#ffffff' : '#9fb8ff', l === 2 ? 190 : 140, l === 2 ? 'thick' : '');
              FX.burst(lp.x, lp.y, { count: 12, color: ['#c6d4ff', '#ffffff', '#7b8cff'], speed: 6.2, size: 3, life: .72, shape: 'spark' });
            }
            FX.vignette('#7b8cff', true); FX.hitstop(70); FX.shake(screenEl(), 'screen-shake strong', 380);
            if (AU.sfxArmageddon) AU.sfxArmageddon();
          } catch (e) { }
        }
        /* v26: 📅 도르마무 — 보라/황금 차원 파동이 화면을 뒤덮는 양측 전멸 연출 */
        if (ev.cid === 's_dormammu' || ev.name === '도르마무') {
          try {
            const allPts = [];
            for (let pI = 0; pI < 2; pI++) for (let l = 0; l < 5; l++) allPts.push(laneCenter(pI, l));
            if (MD.BattleFX && MD.BattleFX.dormammuWave) MD.BattleFX.dormammuWave({ points: allPts });
            else {
              const cc = { x: innerWidth / 2, y: innerHeight * 0.46 };
              FX.ring(cc.x, cc.y, '#b56bff', 420, 'thick'); FX.ring(cc.x, cc.y, '#ffd76a', 300, 'thick'); FX.ring(cc.x, cc.y, '#ffffff', 180);
            }
            FX.vignette('#7a2fd1', true);
            FX.shake(screenEl(), 'screen-shake strong', 520);
            FX.hitstop(90);
            if (AU.sfxDormammu) AU.sfxDormammu(); else if (AU.sfxArmageddon) AU.sfxArmageddon();
          } catch (e) { }
        }
        /* v26: 📅 3용사 — 삼색 영웅이 나란히 강림하는 연출 */
        if (ev.cid === 's_three_heroes' || ev.name === '3용사') {
          try {
            const cc = { x: innerWidth / 2, y: innerHeight * 0.45 };
            FX.flash(cc.x, cc.y, '#fff3b0');
            FX.ring(cc.x, cc.y, '#ffd76a', 260, 'thick');
            FX.ring(cc.x, cc.y, '#ffffff', 150);
            FX.shake(screenEl(), 'screen-shake', 300);
            if (AU.sfxThreeHeroes) AU.sfxThreeHeroes();
          } catch (e) { }
        }
        if (spellPlayed !== 'played') { if (AU.spell) AU.spell(ev.attr); else AU.magic(); }
        await sleep(240);
        break;
      }
      case 'attack': {
        const atkP = ev.atkP;
        const aEl = laneEl(atkP, ev.atkLane);
        const aCard = aEl ? (aEl.querySelector('.unit-wrap .card') || aEl.querySelector('.card')) : null;
        const aName = aCard ? (aCard.dataset.name || '크리처') : '크리처';
        const tgtPos = ev.tgtSide === 'hero' ? center(orbEl(1 - atkP)) : laneCenter(1 - atkP, ev.tgtLane);
        const aPos = center(aEl);
        const tColor = ev.tgtSide === 'hero' ? '#ff8a5c' : attrColor(aCard ? (aCard.className.match(/attr-(\w)/) || [0, 'G'])[1] : 'G');
        const attrName = aCard ? ((aCard.className.match(/attr-(\w)/) || [0, 'G'])[1]) : 'G';
        const col = attrColor(attrName);
        /* v82: ⚡ 매복 기습 — 일반 공격 타격 연출에 ⚡ 매복 표식 */
        if (ev.ambush) { FX.floatNum(aPos.x, aPos.y - 34, '⚡ 매복', 'buff big'); FX.ring(aPos.x, aPos.y, '#ffe9a3', 150, 'thick'); }
        subtitle(ev.ambush ? `⚡ 매복! ${aName}${josa(aName, '이', '가')} ${ev.tgtSide === 'hero' ? '영웅을' : '적 크리처를'} 기습 공격!` : (ev.tgtSide === 'hero' ? `${aName}${josa(aName, '이', '가')} 영웅을 공격!` : `${aName}${josa(aName, '이', '가')} 적 크리처를 공격!`));
        /* v17: 전투 장면 연출 ON — 클로즈업 충돌 컷인을 먼저 재생. 컷인이 데미지·HP 감소를 보여 준 공격은
           보드 위 기존 공격/데미지 이펙트를 건너뛰어 중복되지 않게 하고, 스킵됐다면 기존 연출을 그대로 이어 간다. */
        if (MD.BattleFX && MD.BattleFX.enabled()) {
          const sc = buildClashScene(ev, events, idx, batch);
          if (sc) {
            const played = await MD.BattleFX.play(sc);
            if (played === 'played') {
              if (consumed && sc._hitSeq != null) consumed[sc._hitSeq] = 1;
              await sleep(25);
              break;
            }
          }
        }
        /* v9 크리처 공격 임팩트: 공격자 런지(돌진) + 히트스톱 + 화면 흔들림 + 슬래시/충격파 */
        if (aCard) {
          const dx = (tgtPos.x - aPos.x) * 0.72, dy = (tgtPos.y - aPos.y) * 0.72;
          aCard.style.transition = 'transform .12s cubic-bezier(.3,.95,.3,1)';
          aCard.style.zIndex = '40';
          aCard.style.transform = `translate(${dx}px, ${dy}px) scale(1.16) rotate(${dx >= 0 ? 6 : -6}deg)`;
        }
        await sleep(130);
        if (ev.tgtSide === 'hero') {
          FX.slash(aPos.x, aPos.y, tgtPos.x, tgtPos.y, col);
          FX.slash(aPos.x, aPos.y - 16, tgtPos.x, tgtPos.y, '#ffffff');
          FX.ring(tgtPos.x, tgtPos.y, '#ff6d5e', 200, 'thick');
          FX.flash(tgtPos.x, tgtPos.y, '#ff6d5e');
          FX.hitstop(70);
          FX.shake(screenEl(), 'screen-shake strong', 420);
          const orb = orbEl(1 - atkP); if (orb) { orb.classList.remove('hit'); void orb.offsetWidth; orb.classList.add('hit'); }
        } else {
          FX.slash(aPos.x, aPos.y, tgtPos.x, tgtPos.y, col);
          FX.slash(aPos.x + 16, aPos.y - 16, tgtPos.x, tgtPos.y, '#ffffff');
          FX.flash(tgtPos.x, tgtPos.y, col);
          FX.ring(tgtPos.x, tgtPos.y, col, 160, 'thick');
          FX.burst(tgtPos.x, tgtPos.y, { count: 12, color: [col, '#ffffff'], speed: 6.2, size: 3.2, life: .55, shape: 'spark' });
          FX.hitstop(60);
          FX.shakeLane(laneEl(1 - atkP, ev.tgtLane));
          FX.shake(screenEl(), 'screen-shake');
        }
        if (aCard) { setTimeout(() => { if (aCard.isConnected) { aCard.style.transition = 'transform .16s'; aCard.style.transform = ''; aCard.style.zIndex = ''; } }, 330); }
        /* v25: 컷인 없이 진행되는 레거시 공격에도 무기별 타격 이펙트·사운드(참격/화살/관통/방어) 적용 */
        {
          const atkC = (st().players[atkP] && st().players[atkP].lanes) ? st().players[atkP].lanes[ev.atkLane] : null;
          const wpn = (MD.BattleFX && MD.BattleFX.weaponType) ? MD.BattleFX.weaponType({ id: (atkC && atkC.cid) || (aCard && aCard.dataset.id) || '', name: (atkC && atkC.name) || aName }) : 'slash';
          const wpPierce = !!(atkC && ((atkC.kw && atkC.kw.pierce) || atkC.ignoreDef));
          let hitEv = null;
          for (let j = idx + 1; j < events.length && j <= idx + 4; j++) {
            const e2 = events[j];
            if (e2.t === 'dmg' || e2.t === 'blocked' || e2.t === 'heroDmg') { hitEv = e2; break; }
            if (e2.t === 'attack') break;
          }
          const wpBlock = (hitEv && hitEv.t === 'blocked') ? 'full' : ((hitEv && hitEv.t === 'dmg' && hitEv.defLost > 0 && hitEv.defLost >= Math.max(1, Math.floor((hitEv.amount + hitEv.defLost) * 0.4))) ? 'partial' : '');
          if (MD.BattleFX && MD.BattleFX.attackFx) {
            try {
              MD.BattleFX.attackFx({ from: aPos, to: tgtPos, weapon: wpn, pierce: wpPierce, block: wpBlock, color: col });
              MD.BattleFX.hitSound(wpn, { pierce: wpPierce, block: !!wpBlock });
            } catch (e) { }
          }
        }
        if (ev.tgtSide === 'hero') { if (AU.heroHit) AU.heroHit(); else AU.hit(); } else { if (AU.clash) AU.clash(); else AU.hit(); }
        await sleep(155);
        break;
      }
      case 'dmg': {
        if (consumed && consumed[ev.seq]) { await sleep(20); break; }   /* v17: 컷인이 데미지 표시를 대신함 */
        const pos = laneCenter(ev.p, ev.lane);
        const col = ev.kind === 'magic' ? '#c9a8ff' : '#ff5d6e';
        const bigHit = ev.amount >= (ev.kind === 'magic' ? 5 : 4);
        FX.floatNum(pos.x + (Math.random() * 16 - 8), pos.y - 8, '-' + ev.amount, bigHit ? (ev.kind === 'magic' ? 'magic big' : 'dmg big') : (ev.kind === 'magic' ? 'magic' : 'dmg'));
        if (ev.defLost > 0) FX.floatNum(pos.x + 18, pos.y - 26, '🛡-' + ev.defLost, 'magic');
        FX.shards(pos.x, pos.y, ev.kind === 'magic' ? '#c9a8ff' : '#ffb36b', ev.amount >= 5 ? 16 : 7);
        FX.ring(pos.x, pos.y, col, bigHit ? 130 : 90, bigHit ? 'thick' : '');
        await sleep(120);
        break;
      }
      case 'blocked': {
        if (consumed && consumed[ev.seq]) { await sleep(20); break; }   /* v17: 컷인이 '방어!' 표시를 대신함 */
        if (ev.lane != null && ev.lane >= 0) {
          const pos = laneCenter(ev.p, ev.lane);
          FX.floatNum(pos.x, pos.y - 8, '방어!', 'buff');
          if (ev.defLost > 0) FX.floatNum(pos.x + 18, pos.y - 26, '🛡-' + ev.defLost, 'magic');
          await sleep(90);
        }
        break;
      }
      case 'heroDmg': {
        /* v91: 👹 주간 거대 보스 — 보스 피격마다 상단 배지(남은 턴 · 누적 딜)를 실시간 갱신 */
        if (ev.p === 1 && s.meta && s.meta.raid) { try { refreshRaidBadge(s); } catch (e) { } }
        if (consumed && consumed[ev.seq]) { await sleep(20); break; }   /* v17: 컷인이 영웅 피해 표시를 대신함 */
        const pos = center(orbEl(ev.p));
        const orb = orbEl(ev.p);
        if (orb) { orb.classList.remove('hit'); void orb.offsetWidth; orb.classList.add('hit'); }
        /* v9 영웅 직타: 붉은 화면 비네트 플래시 + 강한 셰이크 + 히트스톱 */
        FX.floatNum(pos.x, pos.y - 20, '-' + ev.amount, 'dmg big');
        FX.flash(pos.x, pos.y, '#ff6d5e');
        FX.ring(pos.x, pos.y, '#ff6d5e', 200, 'thick');
        FX.vignette('#ff2d3d', true);
        FX.burst(pos.x, pos.y, { count: 16, color: ['#ff5d6e', '#ffd35e', '#ffffff'], speed: 6, size: 3.4, life: .65, shape: 'spark' });
        FX.hitstop(70);
        FX.shake(screenEl(), 'screen-shake strong', 420);
        AU.hit();
        await sleep(190);
        break;
      }
      case 'heroHeal': {
        const pos = center(orbEl(ev.p));
        const orb = orbEl(ev.p);
        if (orb) { orb.classList.remove('heal'); void orb.offsetWidth; orb.classList.add('heal'); }
        FX.floatNum(pos.x, pos.y - 18, '+' + ev.amount, 'heal');
        FX.pillar(pos.x, pos.y, '#9dffc4', 120);
        FX.burst(pos.x, pos.y, { count: 8, color: ['#9dffc4', '#fff6c4'], speed: 3, size: 2.5, life: .7, up: 1.2, gravity: -0.05 });
        FX.ring(pos.x, pos.y, '#9dffc4', 120);
        AU.heal();
        await sleep(180);
        break;
      }
      case 'heal': {
        const pos = laneCenter(ev.p, ev.lane);
        FX.floatNum(pos.x, pos.y - 10, '+' + ev.amount, 'heal');
        FX.pillar(pos.x, pos.y, '#9dffc4', 110);
        AU.heal();
        await sleep(130);
        break;
      }
      case 'buff': {
        const pos = laneCenter(ev.p, ev.lane);
        const txt = (ev.kw ? ({ guard: '수호', rush: '속공', vamp: '흡혈', pierce: '관통' }[ev.kw] || ev.kw) : '') +
          (ev.atk ? (ev.atk > 0 ? '+' : '') + ev.atk + '⚔' : '') + (ev.hp ? (ev.hp > 0 ? '+' : '') + ev.hp + '♥' : '') || '강화';
        FX.floatNum(pos.x, pos.y - 16, txt, 'buff');
        FX.burst(pos.x, pos.y, { count: 8, color: ['#ffe27a', '#fff'], speed: 3, size: 2.5, life: .5, up: 1 });
        await sleep(110);
        break;
      }
      case 'purify': {
        const pos = laneCenter(ev.p, ev.lane);
        FX.pillar(pos.x, pos.y, '#fff2b0', 150);
        FX.floatNum(pos.x, pos.y - 16, '정화', 'heal');
        AU.heal();
        await sleep(170);
        break;
      }
      case 'transform': {
        const pos = laneCenter(ev.p, ev.lane);
        FX.ring(pos.x, pos.y, '#b56bff', 150);
        FX.burst(pos.x, pos.y, { count: 14, color: ['#b56bff', '#c9a8ff', '#fff'], speed: 4.5, size: 3, life: .6, shape: 'star' });
        FX.floatNum(pos.x, pos.y - 16, ev.reason === 'magicHit' ? '마법 변신!' : (ev.reason === 'age' ? '성장!' : '변신!'), 'magic');
        popInCardAt(ev.p, ev.lane, ev.to, P(ev.p).lv, false, { name: ev.name, attr: (MD.CARD[ev.to]||{}).attr, art: MD.Art.card(ev.to), atk: ev.atk, hp: ev.hp, def: ev.def||0 });
        AU.magic();
        await sleep(260);
        break;
      }
      case 'evolve': {
        if (ev.where === 'field' && ev.lane != null) {
          const pos = laneCenter(ev.p, ev.lane);
          FX.ring(pos.x, pos.y, '#7ef2ff', 170);
          FX.burst(pos.x, pos.y, { count: 18, color: ['#7ef2ff', '#ffe27a', '#ffffff'], speed: 4.8, size: 3.2, life: .7, shape: 'star' });
          FX.floatNum(pos.x, pos.y - 18, '각성!', 'heal big');
          AU.levelup();
          popInCardAt(ev.p, ev.lane, ev.to, P(ev.p).lv, false, { name: ev.name, attr: (MD.CARD[ev.to]||{}).attr, art: MD.Art.cardUrl(ev.to), atk: ev.atk, hp: ev.hp, def: ev.def||0 });
          await sleep(260);
        } else {
          const mePos = heroOrbCenter(ev.p);
          FX.ring(mePos.x, mePos.y, '#7ef2ff', 140);
          FX.burst(mePos.x, mePos.y, { count: 10, color: ['#7ef2ff', '#ffe27a', '#fff'], speed: 4, size: 2.8, life: .6, shape: 'star' });
          subtitle((ev.fromName || '카드') + ' → ' + (ev.name || '각성') + '!');
          AU.levelup();
          await sleep(180);
        }
        break;
      }
      case 'silence': {
        const pos = laneCenter(ev.p, ev.lane);
        FX.floatNum(pos.x, pos.y - 12, '침묵', 'magic');
        FX.ring(pos.x, pos.y, '#b56bff', 120);
        await sleep(150);
        break;
      }
      case 'poisoned': {
        const pos = laneCenter(ev.p, ev.lane);
        FX.floatNum(pos.x, pos.y - 12, '독 +' + ev.v, 'magic');
        FX.burst(pos.x, pos.y, { count: 8, color: ['#8dff6b', '#4a9d2f'], speed: 3, size: 2.5, life: .6 });
        await sleep(110);
        break;
      }
      case 'poisonTick': {
        const pos = laneCenter(ev.p, ev.lane);
        FX.floatNum(pos.x, pos.y - 8, '-' + ev.amount, 'magic');
        FX.burst(pos.x, pos.y, { count: 8, color: ['#8dff6b', '#2f6b1f'], speed: 3, size: 2.5, life: .55 });
        await sleep(130);
        break;
      }
      case 'regenTick': {
        const pos = laneCenter(ev.p, ev.lane);
        FX.floatNum(pos.x, pos.y - 8, '+' + ev.amount, 'heal');
        await sleep(100);
        break;
      }
      case 'death': {
        const el = laneEl(ev.p, ev.lane);
        const card = el ? el.querySelector('.card') : null;
        const pos = center(el);
        if (card) { card.classList.add('unit-dying'); }
        if (el) { const w = el.querySelector('.unit-wrap'); if (w) w.classList.add('unit-dying'); }
        /* v9 처치 폭발 연출 강화 */
        const dcol = attrColor(ev.attr || 'G');
        if (FX.deathBurst) FX.deathBurst(pos.x, pos.y, dcol); else FX.shards(pos.x, pos.y, dcol, 14);
        FX.flash(pos.x, pos.y, '#ffffff');
        FX.floatNum(pos.x, pos.y - 6, '파괴', 'buff big');
        FX.hitstop(50);
        FX.shake(screenEl(), 'screen-shake');
        /* v25: 장착된 ✨ 처치 이펙트(KO_FX) 소멸 연출 + 전용 소멸음 (상대·내 크리처 처치 모두 적용) */
        let koId = 'default';
        try { koId = (MD.Core && MD.Core.koFxEquipped) ? MD.Core.koFxEquipped() : 'default'; } catch (e) { koId = 'default'; }
        if (MD.BattleFX && MD.BattleFX.koEffect) {
          try { MD.BattleFX.koEffect(pos.x, pos.y, koId, { size: 92, attr: ev.attr || 'G' }); } catch (e) { if (AU.shatter) AU.shatter(); }
        } else if (AU.shatter) AU.shatter();
        await sleep(230);
        break;
      }
      case 'reborn': {
        const pos = laneCenter(ev.p, ev.lane);
        FX.ring(pos.x, pos.y, '#b56bff', 150);
        FX.burst(pos.x, pos.y, { count: 12, color: ['#b56bff', '#fff'], speed: 4, size: 3, life: .6 });
        FX.floatNum(pos.x, pos.y - 16, '부활!', 'magic');
        await sleep(200);
        break;
      }
      case 'destroy': {
        const pos = laneCenter(ev.p, ev.lane);
        FX.ring(pos.x, pos.y, '#ff4d5e', 140);
        FX.floatNum(pos.x, pos.y - 10, '파괴!', 'dmg');
        await sleep(120);
        break;
      }
      case 'bounce': {
        const pos = laneCenter(ev.p, ev.lane);
        FX.ring(pos.x, pos.y, '#9db6ff', 130);
        FX.floatNum(pos.x, pos.y - 10, '귀환', 'magic');
        await sleep(120);
        break;
      }
      case 'gather': {
        const orb = document.getElementById('orb-' + side(ev.p) + '-' + ev.attr);
        const pos = center(orb);
        FX.floatNum(pos.x, pos.y - 14, '+1', 'buff');
        FX.ring(pos.x, pos.y, attrColor(ev.attr), 80);
        FX.burst(pos.x, pos.y, { count: 8, color: [attrColor(ev.attr), '#fff'], speed: 3, size: 2.4, life: .5 });
        if (AU.chime) AU.chime(); else AU.card();
        await sleep(160);
        break;
      }
      case 'discard': {
        const orb = document.getElementById('orb-' + side(ev.p) + '-' + ev.attr);
        const pos = orb ? center(orb) : { x: innerWidth / 2, y: innerHeight - 120 };
        FX.floatNum(pos.x, pos.y - 14, '+1 ' + MD.ATTRS[ev.attr].name, 'buff');
        FX.floatNum(innerWidth / 2, innerHeight - 120, MD.CARD[ev.id] ? MD.CARD[ev.id].name + ' 버리기' : '카드 버리기', 'magic');
        AU.discard();
        await sleep(150);
        break;
      }
      case 'turnRes': {
        const orb = document.getElementById('orb-' + side(ev.p) + '-' + ev.attr);
        const pos = center(orb);
        /* v104: 실제 증가량(ev.v) 표시 — 2 이상 지급(빛 +2 등)도 정확히 */
        FX.floatNum(pos.x, pos.y - 12, '+' + (ev.v || 1), 'buff');
        FX.ring(pos.x, pos.y, attrColor(ev.attr), 60);
        await sleep(70);
        break;
      }
      /* v104: 🛡 크리처 턴 시작 자원 패시브(turnRes) — 「아레나 제왕」 Lv.3 빛 +2 등 실제 증가량을 자원 오브·크리처 위에 표시 */
      case 'creatureRes': {
        const resName = (MD.ATTRS[ev.attr] && MD.ATTRS[ev.attr].name) || '자원';
        const orbC = document.getElementById('orb-' + side(ev.p) + '-' + ev.attr);
        const posC = orbC ? center(orbC) : null;
        if (posC) {
          FX.floatNum(posC.x, posC.y - 14, '+' + (ev.v || 1) + ' ' + resName, 'buff');
          FX.ring(posC.x, posC.y, attrColor(ev.attr), 70);
        }
        if (ev.lane != null) {
          const posL = laneCenter(ev.p, ev.lane);
          FX.floatNum(posL.x, posL.y - 12, resName + ' +' + (ev.v || 1), 'buff');
        }
        await sleep(90);
        break;
      }
      case 'xp': { await sleep(8); break; }
      /* v63: +1 변종 발동 — 영웅 경험치 -1 소모 피드백 */
      case 'variantXp': {
        const vOrb = orbEl(ev.p); const vPos = vOrb ? center(vOrb) : { x: innerWidth / 2, y: innerHeight - 120 };
        FX.floatNum(vPos.x, vPos.y - 26, '-1 EXP', 'magic big');
        FX.ring(vPos.x, vPos.y, '#9fefff', 110);
        subtitle('🧬 +1 변종 발동 — 영웅 경험치 -1');
        await sleep(160);
        break;
      }
      case 'actionLeft': { await sleep(8); break; }
      case 'recall': {
        FX.banner('묘지 재생!', ev.n + '장 회수 · HP -' + (ev.hpCost || 0), 'battle-banner', 900);
        const orb = orbEl(ev.p); const pos = orb ? center(orb) : { x: innerWidth / 2, y: innerHeight - 90 };
        if (ev.hpCost > 0) { FX.floatNum(pos.x, pos.y - 20, '-' + ev.hpCost, 'dmg'); FX.flash(pos.x, pos.y, '#ff6d5e'); }
        FX.ring(innerWidth / 2, innerHeight - 90, '#ffe27a', 220);
        FX.burst(innerWidth / 2, innerHeight - 90, { count: 14, color: ['#ffe27a', '#fff'], speed: 4, size: 3, life: .7, up: 1 });
        if (AU.recall) AU.recall(); else AU.card();
        await sleep(320);
        break;
      }
      case 'levelup': {
        const pos = center(orbEl(ev.p));
        FX.banner('LEVEL UP!', 'Lv.' + ev.lv + ' — 최대 HP +' + (ev.hpGain || 0) + ' · 행동 +1 · 카드 강화', 'battle-banner', 1300);
        FX.ring(pos.x, pos.y, '#ffe27a', 260);
        FX.ring(pos.x, pos.y, '#ffffff', 160);
        FX.flash(pos.x, pos.y, '#fff3b0');
        FX.burst(pos.x, pos.y, { count: 26, color: ['#ffe27a', '#fff6c4', '#ffb347'], speed: 6.5, size: 3.2, life: .9, shape: 'star', gravity: .02 });
        FX.pillar(pos.x, pos.y, '#ffe27a', 240);
        FX.shake(screenEl(), 'screen-shake');
        AU.levelup();
        await sleep(520);
        break;
      }
      case 'res': { if (ev.p === B.myIdx) { const orb = document.getElementById('orb-me-' + ev.attr); const pos = center(orb); FX.floatNum(pos.x, pos.y - 14, (ev.v > 0 ? '+' : '') + ev.v, ev.v > 0 ? 'buff' : 'dmg'); } await sleep(30); break; }
      case 'enemyDiscard': { if (ev.p !== B.myIdx) subtitle('상대가 손패 1장을 버렸습니다'); await sleep(90); break; }
      case 'recalled': { if (ev.p === B.myIdx) { const p = center(document.getElementById('btn-recall') || document.body); FX.floatNum(p.x, p.y - 20, '+1장', 'heal'); } await sleep(60); break; }
      case 'turnStart': {
        if (s.meta && s.meta.raid) { try { refreshRaidBadge(s); } catch (e) { } }
        if (ev.turn > 1) {
          const mine = ev.p === B.myIdx;
          const el = document.getElementById('battle-subtitle');
          FX.banner(mine ? '내 턴' : '상대 턴', 'TURN ' + ev.turn, 'battle-banner' + (mine ? '' : ' prism'), 800);
          AU.click();
          await sleep(300);
        }
        break;
      }
      /* ---------- v24 신규 이벤트 연출 ---------- */
      case 'frenzy': {
        const pos = laneCenter(ev.p, ev.lane);
        FX.floatNum(pos.x, pos.y - 14, '😵 광란', 'magic');
        FX.ring(pos.x, pos.y, '#b56bff', 110);
        await sleep(60);
        break;
      }
      case 'bladeCurse': {
        const pos = laneCenter(ev.p, ev.lane);
        subtitle(`${ev.name || '크리처'}에게 마검의 광란!`);
        FX.floatNum(pos.x, pos.y - 16, '😵 광란', 'magic');
        FX.ring(pos.x, pos.y, '#ff5d6e', 150, 'thick');
        FX.burst(pos.x, pos.y, { count: 14, color: ['#b56bff', '#ff5d6e', '#fff'], speed: 4.5, size: 3, life: .6 });
        FX.shakeLane(laneEl(ev.p, ev.lane));
        await sleep(160);
        break;
      }
      case 'bladeBuff': {
        const pos = laneCenter(ev.p, ev.lane);
        const txt = `+${ev.atk || 0}⚔ +${ev.def || 0}🛡 +${ev.hp || 0}♥` + (ev.ignoreGuard ? ' 수호무시' : (ev.pierce ? ' 관통' : ''));
        subtitle('마검의 가호 — 어둠의 힘이 깃듭니다!');
        FX.floatNum(pos.x, pos.y - 18, txt, 'buff big');
        FX.ring(pos.x, pos.y, '#c9a8ff', 150, 'thick');
        FX.pillar(pos.x, pos.y, '#b56bff', 180);
        await sleep(170);
        break;
      }
      case 'frenzyTick': {
        const pos = laneCenter(ev.p, ev.lane);
        FX.floatNum(pos.x, pos.y - 10, '😵 -' + ev.amount, 'magic');
        FX.burst(pos.x, pos.y, { count: 8, color: ['#b56bff', '#ff5d6e'], speed: 3, size: 2.5, life: .55 });
        await sleep(85);
        break;
      }
      case 'frenzyStrike': {
        const pos = laneCenter(ev.p, ev.lane);
        const tgtPos = ev.tgtSide === 'hero' ? center(orbEl(ev.tgtP)) : laneCenter(ev.tgtP, ev.tgtLane);
        subtitle(`😵 ${ev.name || '광란의 크리처'}${josa(ev.name || '크리처', '이', '가')} 무작위 대상을 공격!`);
        FX.slash(pos.x, pos.y, tgtPos.x, tgtPos.y, '#b56bff');
        FX.flash(tgtPos.x, tgtPos.y, '#b56bff');
        FX.ring(tgtPos.x, tgtPos.y, '#b56bff', 130, 'thick');
        FX.shakeLane(ev.tgtSide === 'hero' ? orbEl(ev.tgtP) : laneEl(ev.tgtP, ev.tgtLane));
        await sleep(150);
        break;
      }
      /* ---------- v55 5속성 장착형 장비 이벤트 ---------- */
      case 'equipBuff': {
        const pos = laneCenter(ev.p, ev.lane);
        const label = ({ holySword: '성검', arcGrimoire: '아크 마도서', dragonArmor: '용의 갑옷', worldtreeShield: '세계수의 방패', obsidianScythe: '흑요석 낫' })[ev.card] || '장비';
        subtitle(`${ev.name || '크리처'}에게 ${label}의 가호!`);
        FX.floatNum(pos.x, pos.y - 18, `✦ ${label}`, 'buff big');
        FX.ring(pos.x, pos.y, '#ffe9a3', 150, 'thick');
        FX.burst(pos.x, pos.y, { count: 12, color: ['#ffe9a3', '#fff', '#9fefff'], speed: 4, size: 2.8, life: .55 });
        await sleep(150);
        break;
      }
      case 'equipCurse': {
        const pos = laneCenter(ev.p, ev.lane);
        const cl = ({ holyJudgment: '빛의 심판', manaOverload: '마력 역류', dragonArmor: '무거운 비늘', rootRot: '뿌리 침식', obsidianRage: '흑요석 광기' })[ev.curse] || '저주';
        subtitle(`${ev.name || '크리처'}에게 ${cl}!`);
        FX.floatNum(pos.x, pos.y - 16, `☠ ${cl}`, 'magic');
        FX.ring(pos.x, pos.y, '#ff5d6e', 140, 'thick');
        FX.burst(pos.x, pos.y, { count: 10, color: ['#ff5d6e', '#b56bff', '#fff'], speed: 4, size: 2.6, life: .55 });
        await sleep(140);
        break;
      }
      case 'equipTick': {
        const pos = laneCenter(ev.p, ev.lane);
        FX.floatNum(pos.x, pos.y - 10, `☠ -${ev.amount}`, 'magic');
        FX.burst(pos.x, pos.y, { count: 6, color: ['#ff5d6e', '#b56bff'], speed: 3, size: 2.4, life: .5 });
        await sleep(80);
        break;
      }
      case 'equipHarvest': {
        const pos = laneCenter(ev.p, ev.lane);
        if (ev.heal > 0) FX.floatNum(pos.x, pos.y - 14, `+${ev.heal}♥`, 'buff');
        FX.ring(pos.x, pos.y, '#b56bff', 120);
        await sleep(80);
        break;
      }
      case 'attackDelay': {
        const pos = laneCenter(ev.p, ev.lane);
        FX.floatNum(pos.x, pos.y - 14, '🛡 행동 지연', 'magic');
        await sleep(90);
        break;
      }
      case 'grow': {
        const pos = laneCenter(ev.p, ev.lane);
        FX.floatNum(pos.x, pos.y - 14, ev.stat === 'def' ? '🛡+' + ev.amount : '⚔+' + ev.amount, 'buff');
        FX.burst(pos.x, pos.y, { count: 6, color: ['#ffe27a', '#fff'], speed: 2.6, size: 2.4, life: .5, up: 1 });
        await sleep(85);
        break;
      }
      case 'aoeTick': {
        const pos = laneCenter(ev.p, ev.lane);
        FX.floatNum(pos.x, pos.y - 14, '✦ 광역 ' + ev.amount, 'magic');
        FX.ring(pos.x, pos.y, '#7b8cff', 130);
        await sleep(95);
        break;
      }
      case 'chainZap': {
        if (ev.lanes && ev.lanes.length) {
          /* v25: 체인라이트닝 전용 — 카드에서 카드로 이어지는 Canvas 전기 아크 + 첫 낙뢰음(꽝! 쫘좌좌작) + 칸마다 따다다닥 스파크 */
          if (MD.BattleFX && MD.BattleFX.chainLightning) {
            const targets = ev.lanes.map(l => laneEl(ev.p, l)).filter(Boolean);
            const span = MD.BattleFX.chainLightning(targets.length ? targets : ev.lanes.map(l => laneCenter(ev.p, l)), ev.mode || 'ltr');
            const step = (span && span.step) ? span.step : 95;
            if (AU.sfxChainBolt) { try { AU.sfxChainBolt(); } catch (e) { } }
            for (let k = 1; k < ev.lanes.length; k++) {
              (function (n) { setTimeout(function () { try { if (AU.sfxThunderCrackle) AU.sfxThunderCrackle(); } catch (e) { } }, n * step); })(k);
            }
            for (const l of ev.lanes) { const pos = laneCenter(ev.p, l); FX.ring(pos.x, pos.y, '#b9c4ff', 110); }
            await sleep(Math.max(240, step * (ev.lanes.length - 1) + 200));
          } else {
            for (const l of ev.lanes) {
              const pos = laneCenter(ev.p, l);
              FX.bolt(innerWidth / 2, innerHeight * 0.78, pos.x, pos.y, '#b9c4ff');
              FX.ring(pos.x, pos.y, '#b9c4ff', 110);
            }
            await sleep(140);
          }
        }
        break;
      }
      /* ---------- v26 신규 이벤트 연출: 도르마무 양측 전멸 · 3용사 동시 소환 ---------- */
      case 'wipeAll': {
        subtitle(ev.reviveOwn ? '📅 도르마무 — 모든 크리처가 차원 너머로 소멸하고, 균열이 다시 열립니다!' : '📅 도르마무 — 모든 크리처가 차원 너머로 소멸합니다!');
        const cw = { x: innerWidth / 2, y: innerHeight * 0.46 };
        const bigR = Math.max(innerWidth, innerHeight);
        FX.ring(cw.x, cw.y, '#b56bff', bigR * 0.95, 'thick');
        FX.ring(cw.x, cw.y, '#ffd76a', bigR * 0.72, 'thick');
        FX.ring(cw.x, cw.y, '#ffffff', bigR * 0.42);
        FX.flash(cw.x, cw.y, '#e2b6ff');
        FX.burst(cw.x, cw.y, { count: 28, color: ['#e2b6ff', '#ffd76a', '#7b6cff', '#ffffff'], speed: 8.5, size: 3.8, life: 1.0, shape: 'star' });
        for (let pi = 0; pi < 2; pi++) {
          for (let l = 0; l < 5; l++) {
            const wpos = laneCenter(pi, l);
            FX.ring(wpos.x, wpos.y, '#b56bff', 150, 'thick');
            FX.ring(wpos.x, wpos.y, '#ffd76a', 96);
            FX.burst(wpos.x, wpos.y, { count: 10, color: ['#ffd76a', '#e2b6ff', '#ffffff'], speed: 5, size: 3, life: .7, shape: 'star', gravity: -.02 });
          }
        }
        FX.shake(screenEl(), 'screen-shake strong', 420);
        await sleep(300);
        break;
      }
      /* v28: 도르마무 Lv.2·Lv.3 — 양측 전멸 후 내 묘지에서 부활한 크리처가 차원 균열을 뚫고 돌아오는 연출 */
      case 'dormammuRevive': {
        const rvName = ev.name || '크리처';
        const rvCol = attrColor(ev.attr || (MD.CARD[ev.cid] && MD.CARD[ev.cid].attr) || (MD.CARD[ev.id] && MD.CARD[ev.id].attr) || 'D');
        const rvPos = laneCenter(ev.p, ev.lane);
        /* 양측 전멸(death) 연출 때 같은 칸에 미리 그려진 부활 크리처가 unit-dying 으로 줄어들지 않게,
           부활 순간 카드를 되살려 summon-pop 바운스로 다시 등장시킨다. */
        try {
          const rvLane = laneEl(ev.p, ev.lane);
          if (rvLane) {
            const rvWrap = rvLane.querySelector('.unit-wrap');
            if (rvWrap) rvWrap.classList.remove('unit-dying');
            const rvCard = rvLane.querySelector('.card');
            if (rvCard) {
              rvCard.classList.remove('unit-dying', 'summon-pop');
              void rvCard.offsetWidth;
              rvCard.classList.add('summon-pop');
            }
          }
        } catch (e) { }
        subtitle(`📅 도르마무 — ${rvName}${josa(rvName, '이', '가')} 차원 너머에서 돌아옵니다!`);
        if (MD.BattleFX && MD.BattleFX.dormammuRevive) {
          try { MD.BattleFX.dormammuRevive({ points: [{ x: rvPos.x, y: rvPos.y, color: rvCol }] }); } catch (e) { }
        }
        FX.pillar(rvPos.x, rvPos.y, '#b56bff', 240);
        FX.ring(rvPos.x, rvPos.y, '#ffd76a', 200, 'thick');
        FX.ring(rvPos.x, rvPos.y, '#ffffff', 120);
        FX.flash(rvPos.x, rvPos.y, '#e2b6ff');
        FX.burst(rvPos.x, rvPos.y, { count: 22, color: ['#e2b6ff', '#ffd76a', '#ffffff', rvCol], speed: 5.5, size: 3.2, life: .85, shape: 'star', gravity: -.04 });
        try { if (AU.sfxDormammuRevive) AU.sfxDormammuRevive(); else if (AU.summon) AU.summon(); } catch (e) { }
        try { if (UI && UI.toast) UI.toast('📅 도르마무 — ' + rvName + ' 부활!'); } catch (e) { }
        await sleep(200);
        break;
      }
      case 'threeHeroes': {
        subtitle('📅 3용사 강림 — 궁수 · 전사 · 마법사!');
        FX.banner('3용사 강림!', '궁수 · 전사 · 마법사', 'battle-banner', 1000);
        const triCols = ['#5fe08a', '#f5c542', '#7b8cff'];
        const pts3 = (ev.lanes || []).map((lane, i) => { const lp3 = laneCenter(ev.p, lane); return { x: lp3.x, y: lp3.y, color: triCols[i % triCols.length] }; });
        if (MD.BattleFX && MD.BattleFX.threeHeroesRise) {
          try { MD.BattleFX.threeHeroesRise({ points: pts3 }); } catch (e) { }
        } else {
          pts3.forEach((tp3) => { FX.pillar(tp3.x, tp3.y, tp3.color, 220); FX.ring(tp3.x, tp3.y, tp3.color, 180, 'thick'); FX.ring(tp3.x, tp3.y, '#ffffff', 100); });
        }
        (ev.summoned || []).forEach((sx, i) => {
          const spos = laneCenter(ev.p, sx.lane);
          FX.flash(spos.x, spos.y, triCols[i % 3]);
          FX.floatNum(spos.x, spos.y - 26, '영웅 강림!', 'buff big');
          FX.burst(spos.x, spos.y, { count: 16, color: [triCols[i % 3], '#fff6c4'], speed: 5.5, size: 3.2, life: .8, shape: 'star' });
        });
        FX.shake(screenEl(), 'screen-shake', 320);
        await sleep(320);
        break;
      }
      /* ---------- v82: ⚡ 필드 결계 · 매복 기습 이벤트 ---------- */
      case 'fieldAura': {
        subtitle(`${ev.icon || '✦'} 필드 결계 「${ev.name}」 전개! (${ev.turns}턴 · ${ev.desc || ''})`);
        try { FX.banner(`${ev.icon || '✦'} ${ev.name}`, 'FIELD AURA · ' + (ev.turns || 3) + '턴', 'battle-banner', 1100); } catch (e) { }
        FX.flash(innerWidth / 2, innerHeight * 0.42, ev.color || '#ffe9a3');
        FX.ring(innerWidth / 2, innerHeight * 0.42, ev.color || '#ffe9a3', 320, 'thick');
        FX.ring(innerWidth / 2, innerHeight * 0.42, '#ffffff', 180);
        FX.shake(screenEl(), 'screen-shake', 280);
        try { const ab = document.getElementById('orig-aura-badge'); if (ab) { ab.classList.remove('pulse'); void ab.offsetWidth; ab.classList.add('pulse'); } } catch (e) { }
        await sleep(260);
        break;
      }
      case 'fieldAuraTick': {
        if (ev.kind === 'storm') subtitle('⚡ 폭풍의 해역 — 모든 크리처에게 1 피해!');
        else if (ev.kind === 'heal') subtitle('✨ 성광의 결계 — 아군 크리처 1 회복');
        else subtitle('🌑 심연의 안개 — 어둠·마법 주문의 힘이 깃든다');
        try { const ab = document.getElementById('orig-aura-badge'); if (ab) { ab.classList.remove('pulse'); void ab.offsetWidth; ab.classList.add('pulse'); } } catch (e) { }
        await sleep(110);
        break;
      }
      case 'fieldAuraEnd': {
        subtitle(`${ev.name || '필드 결계'}의 기운이 사라집니다`);
        try { UI.toast('✦ ' + (ev.name || '필드 결계') + ' 종료', 1800); } catch (e) { }
        await sleep(80);
        break;
      }
      /* ---------- v89: 🗼 무한의 탑 층별 특수 룰 ---------- */
      case 'towerRule': {
        if (ev.kind === 'enemyRes') subtitle('👑 보스 강화 — 적이 ' + ((MD.ATTRS[ev.attr] && MD.ATTRS[ev.attr].name) || ev.attr) + ' 자원 +' + (ev.v || 1));
        else if (ev.kind === 'manaFlood') subtitle('🌀 주문 폭주 — ' + (ev.p === 0 ? '내' : '적') + ' 마나 +' + (ev.v || 1));
        else if (ev.kind === 'startBonus') subtitle('🌀 주문 폭주 — ' + (ev.p === 0 ? '내' : '적') + ' ' + ((MD.ATTRS[ev.attr] && MD.ATTRS[ev.attr].name) || ev.attr) + ' 시작 자원 +' + (ev.v || 1));
        try { const tb = document.getElementById('orig-tower-badge'); if (tb) { tb.classList.remove('pulse'); void tb.offsetWidth; tb.classList.add('pulse'); } } catch (e) { }
        await sleep(120);
        break;
      }
      /* ---------- v90: ⚔️ 에린 로그라이크 원정 유물 ---------- */
      case 'expeditionRelic': {
        const exSubTxt = expRelicSubtitle(ev);
        if (exSubTxt) subtitle(exSubTxt);
        try { const eb = document.getElementById('orig-expedition-badge'); if (eb) { eb.classList.remove('pulse'); void eb.offsetWidth; eb.classList.add('pulse'); } } catch (e) { }
        await sleep(90);
        break;
      }
      /* ---------- v91: 👹 주간 거대 보스 — 누적 딜 · 10턴 종료 결산 ---------- */
      case 'raidDmg': {
        try { refreshRaidBadge(s); } catch (e) { }
        subtitle('👹 거대 보스에게 ' + (ev.amount || 0) + ' 피해! (누적 ' + (ev.total || 0) + '딜)' + (ev.cleared ? ' — 격파!' : ''));
        await sleep(40);
        break;
      }
      case 'raidSettle': {
        try { refreshRaidBadge(s); } catch (e) { }
        subtitle('⏱ ' + (ev.turns || 10) + '턴 종료 — 거대 보스 결산! 누적 ' + (ev.dmg || 0) + '딜');
        await sleep(120);
        break;
      }
      case 'ambush': {
        const ap = laneCenter(ev.p, ev.lane);
        const tp = ev.tgtSide === 'hero' ? center(orbEl(1 - ev.p)) : laneCenter(1 - ev.p, ev.tgtLane != null ? ev.tgtLane : ev.lane);
        subtitle(`⚡ 매복! ${ev.name}${josa(ev.name || '크리처', '이', '가')} 기습 공격!`);
        FX.floatNum(ap.x, ap.y - 30, '⚡ 매복!', 'buff big');
        FX.ring(ap.x, ap.y, '#ffe9a3', 150, 'thick');
        FX.slash(ap.x, ap.y, tp.x, tp.y, '#ffe9a3');
        FX.flash(tp.x, tp.y, '#ffe9a3');
        FX.shake(screenEl(), 'screen-shake', 260);
        await sleep(140);
        break;
      }
      case 'heroSkill': {
        /* v81: 🎭 영웅 고유 필살기 발동 — 화면 중앙 컷인 배너(영웅 초상 + ⚡ 「스킬명」) 0.9초 후 다음 효과 이벤트 재생 */
        showHeroSkillCutin(ev);
        subtitle((ev.p === B.myIdx ? '⚡ ' : '상대 ⚡ ') + '필살기 「' + (ev.name || '') + '」!');
        await sleep(950);
        break;
      }
      case 'heroClassRes': {
        if (ev.p === B.myIdx) {
          const orb = document.getElementById('orb-me-' + ev.attr);
          const pos = center(orb);
          FX.floatNum(pos.x, pos.y - 14, '🌟 +' + (ev.v || 1) + ' ' + MD.ATTRS[ev.attr].name, 'buff');
          FX.ring(pos.x, pos.y, attrColor(ev.attr), 80);
        }
        await sleep(55);
        break;
      }
      case 'objective': {
        /* v47: 특수 승리 조건 진행/달성 연출 */
        if (ev.failed) subtitle('❌ 조건 실패 — ' + (ev.text || ''));
        else if (ev.done) subtitle('🎯 조건 달성! ' + (ev.text || ''));
        else subtitle('🎯 ' + (ev.text || ''));
        await sleep(60);
        break;
      }
      case 'dayEffect': {
        /* v47: 요일 효과 연출 (수·월·화·목·금·토) */
        const dn = (MD.dayEffectFor && MD.dayEffectFor(ev.kind === 'lightDeath' || ev.kind === 'goldDeath' ? 1 : 3) || {}).short || '요일 효과';
        if (ev.kind === 'manaXp') subtitle('🔮 마나의 날 — 추가 경험치 +' + (ev.amount || 0));
        else if (ev.kind === 'lightSummon') subtitle('⚔️ 빛나는 검의 날 — 빛 소환수 방어력 +1');
        else if (ev.kind === 'lightDeath' && ev.p === B.myIdx) subtitle('⚔️ 빛나는 검의 날 — 빛 소환수 소멸, 영웅 최대 체력 −1');
        else if (ev.kind === 'goldDeath') subtitle('🪙 골드의 날 — 골드 소환수 소멸, 골드 +' + (ev.v || 1));
        else if (ev.kind === 'gatherGold') subtitle('🪙 골드의 날 — 추가 골드 +' + (ev.v || 1) + ' · 상대 영웅 1 피해');
        else if (ev.kind === 'recallMana') subtitle('🔮 마나의 날 — 묘지의 마나 카드 ' + (ev.amount || 0) + '장만큼 추가 피해');
        else if (ev.kind === 'gatherDark') subtitle('🌑 어둠의 날 — 어둠 자원 획득, 상대 영웅 1 피해');
        else if (ev.kind === 'recallDark') subtitle('🌑 어둠의 날 — 묘지 재생 시 어둠 자원 +1');
        else if (ev.kind === 'natureSummon' || ev.kind === 'natureSpell') subtitle('🌿 위대한 자연의 날 — ' + (ev.name || '소환수') + ' 최대 체력 +1');
        else if (ev.kind === 'satRes') subtitle('🔥 불멸자의 날 — 영웅 HP≤3 공격, 랜덤 자원 +1');
        else if (ev.kind === 'satHeal') subtitle('🔥 불멸자의 날 — 영웅 HP≤5 공격, 영웅 3 회복');
        else if (ev.kind === 'gatherGold') subtitle('🪙 골드의 날');
        await sleep(40);
        break;
      }
      case 'immortal': {
        /* v56: 마녀: 스카하 — 불사(체력 1 하한) */
        const pos = laneCenter(ev.p, ev.lane);
        FX.floatNum(pos.x, pos.y - 18, '불사!', 'magic big');
        FX.ring(pos.x, pos.y, '#c9a8ff', 145);
        FX.burst(pos.x, pos.y, { count: 12, color: ['#c9a8ff', '#7ef2ff', '#fff'], speed: 4.2, size: 2.8, life: .6, shape: 'star' });
        AU.magic();
        await sleep(150);
        break;
      }
      case 'witchHarvest': {
        /* v56: 마녀: 스카하 — 정면 적 수확 → 망자 소환 */
        const pos = laneCenter(ev.p, ev.lane);
        const tp = laneCenter(ev.p ^ 1, ev.tgtLane != null ? ev.tgtLane : ev.lane);
        FX.floatNum(tp.x, tp.y - 14, '수확', 'magic');
        FX.ring(tp.x, tp.y, '#b56bff', 130);
        FX.floatNum(pos.x, pos.y - 18, '망자 소환', 'heal');
        AU.magic();
        await sleep(180);
        break;
      }
      case 'move': {
        /* v56: 마녀: 스카하 — 빈 칸 이동 */
        const pos = laneCenter(ev.p, ev.from != null ? ev.from : ev.to);
        FX.floatNum(pos.x, pos.y - 12, '이동', 'buff');
        await sleep(90);
        break;
      }
      /* v65: 원소 상성(면역/50% 경감) · 시간의 가호(노화 면역) 텍스트 피드백 */
      case 'elemImmune': {
        if (ev.lane != null && ev.lane >= 0) {
          const pos = laneCenter(ev.p, ev.lane);
          FX.floatNum(pos.x, pos.y - 10, '면역!', 'buff');
          FX.ring(pos.x, pos.y, '#7fd6ff', 110);
          await sleep(80);
        }
        break;
      }
      case 'elemResist': {
        if (ev.lane != null && ev.lane >= 0) {
          const pos = laneCenter(ev.p, ev.lane);
          FX.floatNum(pos.x, pos.y - 22, '50% 경감', 'magic');
          await sleep(70);
        }
        break;
      }
      case 'timeWarpAegis': {
        if (ev.lane != null && ev.lane >= 0) {
          const pos = laneCenter(ev.p, ev.lane);
          FX.floatNum(pos.x, pos.y - 10, '노화 면역', 'buff');
          await sleep(60);
        }
        break;
      }
      default: await sleep(20);
    }
  }
  function screenEl() { return document.getElementById('screen-battle'); }

  /* ---------------- pvp sync ---------------- */
  function pushPvp() {
    const cfg = B.config;
    if (!cfg || !cfg.pvp || !cfg.pvp.code) return;
    const s = B.state;
    (async () => {
      try {
        const res = await MD.Core.api('pvp/update', 'POST', { code: cfg.pvp.code, version: B.pvpVersion, state: s });
        if (res.ok) B.pvpVersion = res.version;
        else if (res.conflict && res.room && res.room.state) {
          B.pvpVersion = res.room.version; adoptState(res.room.state);
        }
      } catch (e) { UI.toast('동기화 실패: ' + e.message); }
    })();
  }
  B.pushPvp = pushPvp;

  function adoptState(newState) {
    if (!newState || !B.state) return;
    if ((newState.seq || 0) <= (B.state.seq || 0) && newState.turn === B.state.turn) { B.state = newState; return; }
    const my = B.myIdx;
    const prevSeq = B.lastSeq;
    const evs = (newState.events || []).filter(e => e.seq > prevSeq);
    B.state = newState;
    if (newState.winner != null) {
      render(); finish(); B.lastSeq = newState.seq; return;
    }
    if (newState.active === my) {
      // it's my turn now — animate their end-turn events
      (async () => {
        B.busy = true;
        try {
          render();
          await playEvents(evs, newState.seq);
          B.lastSeq = newState.seq;
        } catch (e) { console.error('adoptState error', e); }
        finally { B.busy = false; try { render(); } catch (e) { } }
      })();
    } else {
      (async () => {
        try {
          render();
          await playEvents(evs, newState.seq);
          B.lastSeq = newState.seq;
        } catch (e) { console.error('adoptState error', e); }
        try { render(); } catch (e) { }
      })();
    }
  }
  B.adoptState = adoptState;

  function startPvpPoll() {
    const cfg = B.config;
    if (!cfg.pvp || !cfg.pvp.code) return;
    if (B.pvpTimer) clearInterval(B.pvpTimer);
    B.pvpTimer = setInterval(async () => {
      try {
        const res = await MD.Core.api('pvp/state?code=' + encodeURIComponent(cfg.pvp.code), 'GET');
        if (res.ok && res.room && res.room.state) {
          if (res.room.version > B.pvpVersion) { B.pvpVersion = res.room.version; }
          if ((res.room.state.seq || 0) > (B.state.seq || 0)) adoptState(res.room.state);
        }
      } catch (e) { }
    }, 1300);
  }

  /* ---------------- boss dialogue / menu / finish ---------------- */
  function showBossIntro() {
    const stage = B.meta.stage; if (!stage) return;
    try { if (AU.bossRoar) AU.bossRoar(); } catch (e) { }
    const bubble = document.createElement('div');
    bubble.className = 'boss-bubble';
    bubble.innerHTML = `<b>${UI.esc(stage.bossName)}</b>“${UI.esc(stage.quote)}”`;
    document.getElementById('screen-battle').appendChild(bubble);
    setTimeout(() => bubble.remove(), 3800);
  }
  function checkBossTaunt() {
    const stage = B.meta.stage; if (!stage || B.tauntShown || !stage.taunt) return;
    const boss = P(1 - B.myIdx);
    if (boss.hp > 0 && boss.hp <= boss.maxHp * 0.5) {
      B.tauntShown = true;
      const bubble = document.createElement('div');
      bubble.className = 'boss-bubble';
      bubble.innerHTML = `<b>${UI.esc(stage.bossName)}</b>“${UI.esc(stage.taunt)}”`;
      const sc = document.getElementById('screen-battle'); if (sc) { sc.appendChild(bubble); setTimeout(() => bubble.remove(), 3600); }
    }
  }

  function openMenu() {
    const deOn = !!(MD.Orig && MD.Orig.dayEffectEnabled && MD.Orig.dayEffectEnabled());
    let deRow = '';
    try {
      const idx = MD.dayEffectToday ? MD.dayEffectToday() : new Date().getDay();
      const d = MD.dayEffectFor ? MD.dayEffectFor(idx) : (MD.DAY_EFFECTS || [])[idx];
      if (d) deRow = `<button class="btn ghost" id="m-dayeffect">${d.icon} 오늘의 요일 효과: ${d.dow}요일 · ${UI.esc(d.short)} — ${deOn ? '켜짐' : '꺼짐'}</button>` +
        `<div style="font-size:11px;color:var(--dim);line-height:1.5">${UI.esc(d.desc)}<br>${deOn ? '다음 전투부터 적용됩니다 (스토리·PvP 제외 — 원작 규칙)' : '눌러서 켜면 다음 전투부터 적용됩니다 (스토리·PvP 제외 — 원작 규칙)'}</div>`;
    } catch (e) { }
    UI.modal(`<h3>전투 메뉴</h3>
      <div style="display:flex;flex-direction:column;gap:8px">
        ${AU.audioCardHTML ? AU.audioCardHTML('menu-audio') : ''}
        ${deRow}
        <button class="btn ghost" id="m-help">📖 전투 규칙 보기</button>
        <button class="btn red" id="m-forfeit">🏳 전투 포기</button>
        <button class="btn dark" id="m-close">계속하기</button>
      </div>`, { onMount: (m) => {
        if (AU.bindControls) AU.bindControls(m);
        const dbtn = m.querySelector('#m-dayeffect');
        if (dbtn) dbtn.onclick = () => {
          if (MD.Orig && MD.Orig.toggleDayEffect) {
            const now = MD.Orig.toggleDayEffect();
            UI.closeModal();
            UI.toast(now ? '📅 요일 효과 ON — 다음 전투부터 적용됩니다' : '📅 요일 효과 OFF', 2600);
            try { render(); } catch (e) { }
          }
        };
        m.querySelector('#m-help').onclick = () => { UI.closeModal(); MD.UI.showRules(); };
        m.querySelector('#m-close').onclick = () => UI.closeModal();
        m.querySelector('#m-forfeit').onclick = async () => {
          UI.closeModal();
          if (B.busy) return;
          const ok = await UI.confirm('전투 포기', '이번 전투를 포기하고 패배로 처리할까요?', '포기하기');
          if (!ok) return;
          const s = st(); if (s.winner != null) return;
          if (E.finishWith) E.finishWith(s, 1 - B.myIdx, 'forfeit');
          else { s.winner = 1 - B.myIdx; s.seq = (s.seq || 0) + 1; s.events.push({ t: 'win', p: s.winner, seq: s.seq }); }
          if (B.mode === 'pvp') pushPvp();
          if (B.config && B.config.onForfeit) B.config.onForfeit();
          finish();
        };
      } });
  }

  /* v17: onFinish(결과 화면 처리)가 예외를 내거나 아무 화면도 띄우지 못해도 ‘전투 종료’ 화면에 갇히지 않도록
     기본 승리/패배 결과 화면을 대신 띄우는 안전망 */
  function showSafeResult(win, s) {
    try {
      UI.toast('⚠ 결과 화면 처리 중 오류 — 안전하게 전투를 마무리합니다', 3600);
      if (MD.Packs && MD.Packs.showResult) {
        const isStory = B.mode === 'story';
        MD.Packs.showResult({
          win: !!win,
          title: win ? 'VICTORY' : 'DEFEAT',
          sub: win ? '전투에서 승리했습니다!' : '전투에서 패배했습니다.',
          rewards: [],
          buttons: [
            { label: isStory ? '스토리 목록' : '로비', cls: 'lg', onClick: () => { UI.show(isStory ? 'story' : 'lobby'); } },
            { label: isStory ? '로비' : '덱 변경', cls: 'ghost', onClick: () => { UI.show(isStory ? 'lobby' : 'deck'); } }
          ]
        });
        return;
      }
      UI.show(B.mode === 'story' ? 'story' : 'lobby');
    } catch (e) {
      console.error('showSafeResult error', e);
      try { UI.toast('결과 화면 오류: ' + ((e && e.message) || e), 3600); } catch (e2) { }
      try { UI.show('story'); } catch (e3) { }
    }
  }

  function finish() {
    if (B.resultShown) return;
    const s = st(); if (s.winner == null) return;
    B.resultShown = true;
    stopWatchdog();
    if (B.pvpTimer) { clearInterval(B.pvpTimer); B.pvpTimer = null; }
    const win = s.winner === B.myIdx;
    /* v18: 전투 결과 BGM (승리 팡파르 / 패배 멜로디와 함께 승전·패전 루프로 전환) */
    try { if (AU.setBgm) AU.setBgm(win ? 'victory' : 'lose'); } catch (e) { }
    try { render(); } catch (e) { console.error('finish render error', e); }
    if (B.config && B.config.onFinish) {
      try {
        B.config.onFinish(win, s);
      } catch (e) {
        console.error('onFinish error', e);
        showSafeResult(win, s);
        return;
      }
      /* onFinish 가 예외 없이 끝났는데도 결과 화면이 뜨지 않고 전투 화면에 머물러 있으면 안전 결과 화면으로 마무리 */
      setTimeout(() => {
        try {
          if (B.state !== s) return;                       /* 이미 다음 전투나 다른 화면으로 넘어갔으면 건드리지 않는다 */
          const ov = document.getElementById('result-overlay');
          const overlayShown = !!(ov && ov.classList.contains('show'));
          const cur = (UI.current || '');
          if (!overlayShown && cur === 'battle' && B.isActive()) showSafeResult(win, s);
        } catch (e) { }
      }, 400);
    } else {
      showSafeResult(win, s);
    }
  }
  B.finish = finish;
  B.isActive = function () { return !!(document.getElementById('screen-battle') && document.getElementById('screen-battle').classList.contains('active')); };
})(window.MD);
