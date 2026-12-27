/* ============================================================
   마비노기 듀얼: 에린 아레나 — 이용 현황 기록 (v16, 웹 빌드 전용)
   · 기존 통합 관리자 페이지(AI 소설 · 타운 머지와 같은 UsageLogs 시트)에
     "🃏 마비노기 듀얼" 탭용 접속 통계를 조용히 남긴다.
   · playerId = md_ + localStorage['md_stats_pid'] (기기별 랜덤 ID)
   · worldId = 'erin_arena' (한 사람 = 한 행), worldTitle = 현재 최고 연대기 장
   · ua = app=md|lv=..|st=..|bt=..|rf=..|dev=.. (160자 제한)
   · 이벤트: visit(접속·체류 갱신) · battle(전투 종료) · story(스토리 클리어) · pack(카드팩 개봉)
   · v102: visit 를 '하루 한 번' 게이트로 묶지 않는다 — 앱을 열 때마다 · 다른 앱에서 돌아올 때마다
     (visibilitychange) · 앱을 보는 동안 2분마다(하트비트) · 앱을 떠날 때(hidden/pagehide) 보내
     UsageLogs updatedAt(=관리자 '최근 접속')이 실제 마지막 사용 시각을 반영하게 한다.
   · 전송 실패·차단은 게임 동작에 아무 영향을 주지 않는다(에러도 남기지 않음).
   ============================================================ */
(function (MD) {
  'use strict';
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbzWZlNqOqDPqt3GKF6Xr4hf9We1c5xZWTXER7AArmwE7S8RGSfpEuqgvpDqvThjXZke/exec';
  var K = { pid: 'md_stats_pid', ref: 'md_stats_ref', day: 'md_stats_day', sess: 'md_stats_sess' };
  var MIN_GAP = { battle: 1200, story: 1000, pack: 900, visit: 20000 };   /* v102: visit 20초 안 중복 호출만 묶는다 */
  var VISIT_HEARTBEAT_MS = 120000;   /* v102: 앱을 보는 동안 2분마다 접속 시각 갱신(Apps Script 호출 부담을 줄인 주기) */
  var lastSent = {};
  var timers = {};
  var sentLog = [];   /* 최근 전송 기록(콘솔 확인용, 최대 20건) */

  function rd(store, k) { try { return store.getItem(k) || ''; } catch (e) { return ''; } }
  function wr(store, k, v) { try { store.setItem(k, v); } catch (e) { } }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey() {
    var d = new Date(Date.now() + 9 * 3600 * 1000);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }

  function rawPid() {
    var v = rd(window.localStorage, K.pid);
    if (/^[a-z0-9]{6,24}$/.test(v)) return v;
    v = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    wr(window.localStorage, K.pid, v);
    return v;
  }
  function playerId() { return ('md_' + rawPid()).slice(0, 64); }

  function slug(v) {
    return String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24);
  }
  /* ?ref=… 로 들어오면 이 브라우저에 남겨 모든 기록에 rf= 로 따라붙게 한다 */
  function ref() {
    var stored = slug(rd(window.localStorage, K.ref));
    try {
      var m = String(location.search || '').match(/[?&]ref=([A-Za-z0-9_%.-]{1,48})/);
      if (m) {
        var s = '';
        try { s = slug(decodeURIComponent(m[1])); } catch (e) { s = slug(m[1]); }
        if (s) { wr(window.localStorage, K.ref, s); stored = s; }
      }
    } catch (e) { }
    return stored;
  }

  /* 긴 User-Agent 대신 사람이 읽는 기기명 (예: iPhone · Safari) */
  function device() {
    var ua = navigator.userAgent || '';
    var os = '';
    if (/iPhone|iPod/.test(ua)) os = 'iPhone';
    else if (/iPad/.test(ua)) os = 'iPad';
    else if (/Android/.test(ua)) os = 'Android';
    else if (/Windows/.test(ua)) os = 'Windows';
    else if (/CrOS/.test(ua)) os = 'ChromeOS';
    else if (/Macintosh|Mac OS X/.test(ua)) os = 'Mac';
    else if (/Linux/.test(ua)) os = 'Linux';
    var br = '';
    if (/SamsungBrowser/.test(ua)) br = 'Samsung Internet';
    else if (/Whale/.test(ua)) br = 'Whale';
    else if (/Edg\//.test(ua)) br = 'Edge';
    else if (/OPR\/|Opera/.test(ua)) br = 'Opera';
    else if (/FxiOS|Firefox/.test(ua)) br = 'Firefox';
    else if (/CriOS|Chrome\//.test(ua)) br = 'Chrome';
    else if (/Safari/.test(ua)) br = 'Safari';
    if (os && br) return os + ' · ' + br;
    return os || br || '기기 정보 없음';
  }

  /* 현재 게임 상태 요약 — Core.boot 이후에만 읽는다 */
  function snapshot() {
    var core = MD.Core || {};
    var story = core.story || { cleared: [], hardCleared: [] };
    var all = [].concat(Array.isArray(story.cleared) ? story.cleared : [], Array.isArray(story.hardCleared) ? story.hardCleared : []);
    var maxStage = 0;
    for (var i = 0; i < all.length; i++) { var n = Number(all[i]) || 0; if (n > maxStage) maxStage = n; }
    var lv = 1;
    try { lv = core.level ? core.level() : 1; } catch (e) { lv = 1; }
    var st = core.stats || {};
    var battles = (Number(st.wins) || 0) + (Number(st.losses) || 0);
    // 백그라운드/로컬 저장값도 합쳐 누적 전투 수가 뒤로 줄지 않게 한다
    try {
      var saved = JSON.parse(rd(window.localStorage, 'md_stats') || 'null');
      if (saved) battles = Math.max(battles, (Number(saved.wins) || 0) + (Number(saved.losses) || 0));
    } catch (e) { }
    var seasonId = 1;
    try {
      var seasons = MD.STORY_SEASONS || [];
      for (var s = 0; s < seasons.length; s++) {
        if (maxStage >= seasons[s].from && maxStage <= seasons[s].to) { seasonId = seasons[s].id; break; }
        if (maxStage > seasons[s].to) seasonId = seasons[s].id;
      }
    } catch (e) { }
    var worldTitle = maxStage >= 1 ? ('시즌 ' + seasonId + ' · ' + maxStage + '장') : '시즌 1 · 시작 전';
    var nick = '';
    try { nick = String((core.me && core.me.name) || '').trim(); } catch (e) { nick = ''; }
    if (nick === '에린의 모험가' || nick === '모험가') nick = '';
    return { lv: lv, maxStage: maxStage, battles: battles, seasonId: seasonId, worldTitle: worldTitle, nick: nick, device: device() };
  }

  function uaStr(snap) {
    /* v20: ua = app=md|id=닉네임|lv=..|st=..|bt=..|rf=..|dev=.. (닉네임이 있을 때 id= 포함) */
    var parts = ['app=md'];
    var id = String(snap.nick || '').replace(/[|=]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 16);
    if (id) parts.push('id=' + id);
    parts.push('lv=' + snap.lv, 'st=' + snap.maxStage, 'bt=' + snap.battles);
    var r = ref();
    if (r) parts.push('rf=' + r);
    parts.push('dev=' + snap.device);
    return parts.join('|').slice(0, 160);
  }

  function payload(ev) {
    var snap = snapshot();
    return {
      playerId: playerId(),
      heroName: (snap.nick || snap.device || '기기 정보 없음').slice(0, 60),
      heroGender: '',
      worldId: 'erin_arena',
      worldTitle: String(snap.worldTitle).slice(0, 80),
      partnerName: '',
      affection: snap.battles,      /* 누적 전투 수 */
      turn: snap.maxStage,          /* 최고 연대기 진행 장 */
      endings: '',
      event: ev,
      reqCode: '',
      mind: 0,
      ua: uaStr(snap)
    };
  }

  function send(ev) {
    try {
      if (!ENDPOINT) return;
      var body = JSON.stringify(payload(ev));
      sentLog.push({ event: ev, body: body, at: Date.now() });
      if (sentLog.length > 20) sentLog.shift();
      if (navigator.sendBeacon) {
        var blob = new Blob([body], { type: 'text/plain;charset=UTF-8' });
        if (navigator.sendBeacon(ENDPOINT, blob)) return;
      }
      fetch(ENDPOINT, {
        method: 'POST',
        mode: 'no-cors',
        keepalive: true,
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: body
      }).catch(function () { /* 조용히 무시 */ });
    } catch (e) { /* 통계 전송 실패는 앱 동작에 영향 없음 */ }
  }

  /* 같은 이벤트가 짧은 시간에 몰리면 첫 전송 후 마지막 상태 한 번만 더 보낸다 */
  function schedule(ev) {
    try {
      var gap = MIN_GAP[ev] || 1000;
      var now = Date.now();
      var last = lastSent[ev] || 0;
      if (now - last >= gap) {
        lastSent[ev] = now;
        send(ev);
        return;
      }
      if (timers[ev]) clearTimeout(timers[ev]);
      timers[ev] = setTimeout(function () {
        timers[ev] = null;
        lastSent[ev] = Date.now();
        send(ev);
      }, Math.max(30, gap - (now - last) + 30));
    } catch (e) { }
  }

  /* ---------- v33: 🎚️ 원격 실시간 난이도 제어 ----------
     관리자 페이지(admin.html)가 같은 UsageLogs 시트에 남기는 제어 행을 JSONP로 읽어 온다.
       · playerId   = '__mddiff__' + 내 playerId (md_…)
       · worldId    = 'md_diff'  (행 키 = pid|worldId → 사람마다 1행, 최신 값으로 덮어씀)
       · worldTitle = 'L4' (1~10단계) 또는 'default' (기본 6단계 복귀)
       · event      = 'diff_set'
       · ua         = 'app=md_ctrl|lv=4|ts=1700000000000' (또는 lv=default)
     서버가 찍어 주는 updatedAt(ms)이 로컬에 저장한 md_remote_diff_ts 보다 새로울 때만 적용한다.
     실패·타임아웃은 전부 조용히 무시 — 게임 진행을 절대 막지 않는다. */
  var STATS_KEY = 'novel26-2k9f-4x7d';      /* 관리자 페이지와 같은 읽기 키(공개 값) */
  var K_DIFF_TS = 'md_remote_diff_ts';     /* 마지막으로 적용한 원격 명령 시각(ms) */
  var K_DIFF_LV = 'md_remote_diff_lv';     /* 마지막으로 적용한 원격 값('4' | 'default') */
  /* v35: 👑 원격 서브 관리자 (같은 JSONP 응답의 __mdrole__<pid> 행을 함께 확인 — 추가 요청 0) */
  var K_ROLE = 'md_remote_subadmin';       /* '1' 지정 | '0' 해제 (원문 문자열) */
  var K_ROLE_TS = 'md_remote_role_ts';     /* 마지막으로 적용한 원격 역할 명령 시각(ms) */
  var DIFF_COOLDOWN = 15000;               /* 스토리 탭 진입 시 재조회 쿨다운 15초 */
  var DIFF_TIMEOUT = 8000;                 /* JSONP 타임아웃 — 지나면 조용히 정리 */
  var remoteBusy = false;
  var lastDiffPoll = 0;

  function parseDiffLevelFrom(ua) {
    var lv = '';
    String(ua || '').split('|').forEach(function (part) {
      var i = part.indexOf('=');
      if (i < 0) return;
      if (part.slice(0, i).trim().toLowerCase() === 'lv') lv = part.slice(i + 1).trim();
    });
    return lv;
  }
  /* 제어 행 → { lv(1~10), isDefault, ts(ms) } | null */
  function parseDiffRow(r) {
    var wt = String((r && r.worldTitle) || '').trim();
    var uaLv = parseDiffLevelFrom(r && r.ua);
    var lv = 0, isDefault = false;
    var m = wt.match(/^L(\d{1,2})$/i);
    if (m) lv = parseInt(m[1], 10);
    else if (/^default$/i.test(wt)) isDefault = true;
    else if (/^\d{1,2}$/.test(uaLv)) lv = parseInt(uaLv, 10);
    else if (/^default$/i.test(uaLv)) isDefault = true;
    if (!isDefault && (!isFinite(lv) || lv < 1 || lv > 10)) return null;
    var ts = Date.parse(String((r && r.updatedAt) || ''));
    if (!isFinite(ts)) {
      var um = String((r && r.ua) || '').match(/(?:^|\|)\s*ts=(\d+)/);
      ts = um ? Number(um[1]) : 0;
    }
    var defLv = (MD.STORY_DIFF_DEFAULT || 6);
    return { lv: isDefault ? defLv : lv, isDefault: isDefault, ts: ts };
  }

  /* rows 중 내 __mddiff__ 행의 최신 값을 찾아 적용. 적용했으면 true */
  function applyRemoteRows(rows) {
    var core = MD.Core;
    if (!core || !core.setStoryDiffLevel || !Array.isArray(rows)) return false;
    var key = '__mddiff__' + playerId();
    var best = null;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (String((r && r.playerId) || '') !== key) continue;
      if (r.worldId && String(r.worldId) !== 'md_diff') continue;
      var info = parseDiffRow(r);
      if (!info) continue;
      if (!best || info.ts >= best.ts) best = info;
    }
    if (!best) return false;
    var prevTs = Number(rd(window.localStorage, K_DIFF_TS) || 0) || 0;
    if (!(best.ts > prevTs)) return false;   /* 같은/오래된 명령은 재적용·토스트 없음 */
    var before = core.storyDiffLevel();
    var target = best.isDefault ? (MD.STORY_DIFF_DEFAULT || 6) : best.lv;
    core.setStoryDiffLevel(target);
    wr(window.localStorage, K_DIFF_TS, JSON.stringify(best.ts));
    wr(window.localStorage, K_DIFF_LV, JSON.stringify(best.isDefault ? 'default' : String(target)));
    if (target !== before) {
      var inf = (MD.storyDiffInfo ? MD.storyDiffInfo(target) : null) || { mult: 1 };
      var multTxt = Number(inf.mult).toFixed(2);
      var msg = best.isDefault
        ? '🎚️ 스토리 난이도가 기본값 Lv.' + target + ' (×' + multTxt + ')으로 돌아왔습니다'
        : '🎚️ 스토리 난이도가 Lv.' + target + ' (×' + multTxt + ')로 조정되었습니다';
      try { if (MD.UI && MD.UI.toast) MD.UI.toast(msg, 3200); } catch (e) { }
    }
    try { if (MD.UI && MD.UI.current === 'story' && MD.UI.refresh) MD.UI.refresh(); } catch (e) { }
    return true;
  }

  /* ---------- v35: 👑 원격 서브 관리자 제어 행(__mdrole__<pid>) ----------
       · playerId   = '__mdrole__' + 내 playerId
       · worldId    = 'md_role'
       · worldTitle = 'subadmin' (지정 · 전체 GM 권한 ON) | 'user' (해제)
       · event      = 'role_set'
       · ua         = 'app=md_ctrl|role=subadmin|ts=1700000000000' (또는 role=user)
     서버 updatedAt(ms)이 md_remote_role_ts 보다 새로울 때만 적용하고,
     같은/오래된 ts 는 재적용·토스트 없이 무시한다. */
  function parseRoleFrom(ua) {
    var role = '';
    String(ua || '').split('|').forEach(function (part) {
      var i = part.indexOf('=');
      if (i < 0) return;
      if (part.slice(0, i).trim().toLowerCase() === 'role') role = part.slice(i + 1).trim().toLowerCase();
    });
    return role;
  }
  /* 제어 행 → { on: true(서브 관리자) | false(일반 유저), ts(ms) } | null */
  function parseRoleRow(r) {
    var wt = String((r && r.worldTitle) || '').trim().toLowerCase();
    var uaRole = parseRoleFrom(r && r.ua);
    var on;
    if (wt === 'subadmin') on = true;
    else if (wt === 'user') on = false;
    else if (uaRole === 'subadmin') on = true;
    else if (uaRole === 'user') on = false;
    else return null;
    var ts = Date.parse(String((r && r.updatedAt) || ''));
    if (!isFinite(ts)) {
      var um = String((r && r.ua) || '').match(/(?:^|\|)\s*ts=(\d+)/);
      ts = um ? Number(um[1]) : 0;
    }
    return { on: on, ts: ts };
  }
  /* rows 중 내 __mdrole__ 행의 최신 값을 찾아 적용. 적용했으면 true */
  function applyRemoteRoleRows(rows) {
    var core = MD.Core;
    if (!core || !Array.isArray(rows)) return false;
    var key = '__mdrole__' + playerId();
    var best = null;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (String((r && r.playerId) || '') !== key) continue;
      if (r.worldId && String(r.worldId) !== 'md_role') continue;
      var info = parseRoleRow(r);
      if (!info) continue;
      if (!best || info.ts >= best.ts) best = info;
    }
    if (!best) return false;
    var prevTs = Number(String(rd(window.localStorage, K_ROLE_TS) || '0').replace(/"/g, '')) || 0;
    if (!(best.ts > prevTs)) return false;   /* 같은/오래된 명령은 재적용·토스트 없음 */
    var wasSub = !!(core.isRemoteSubAdmin && core.isRemoteSubAdmin());
    wr(window.localStorage, K_ROLE, best.on ? '1' : '0');
    wr(window.localStorage, K_ROLE_TS, JSON.stringify(best.ts));
    var isLocalGm = !!(core.isLocalAdminUnlocked && core.isLocalAdminUnlocked());
    if (best.on) {
      /* 지정 — 전체 GM 권한 ON */
      if (!wasSub) {
        try { if (MD.UI && MD.UI.toast) MD.UI.toast('👑 서브 관리자로 지정되었습니다 (전체 GM 권한 ON)', 3600); } catch (e) { }
      }
      /* 배틀 화면이면 GM 자동 토글을 즉시 표시 */
      try { window.dispatchEvent(new CustomEvent('md-gm-auto-change', { detail: { on: false, role: 'subadmin' } })); } catch (e) { }
      try { if (MD.UI && MD.UI.current && MD.UI.refresh) MD.UI.refresh(); } catch (e) { }
    } else {
      /* 해제 — 이 기기가 PIN 으로 직접 해제한 본체 GM이 아니면 GM 권한 회수 */
      if (!isLocalGm) {
        try { if (core.setGmAutoBattle) core.setGmAutoBattle(false); } catch (e) { }
        try { if (MD.UI && MD.UI.toast) MD.UI.toast('서브 관리자 권한이 해제되었습니다', 3200); } catch (e) { }
        /* 현재 화면 리렌더(프로필 → GM 탭 숨김 · 배틀은 md-gm-auto-change 이벤트로 재렌더 → 자동 토글 숨김) */
        try { if (MD.UI && MD.UI.current && MD.UI.refresh) MD.UI.refresh(); } catch (e) { }
        /* setGmAutoBattle 이 없는 비정상 환경에서도 배틀 UI 재렌더를 보장 */
        try { window.dispatchEvent(new CustomEvent('md-gm-auto-change', { detail: { on: false, role: 'user' } })); } catch (e) { }
      }
      /* 본체 GM(PIN)은 원격 해제와 무관하게 GM 유지 */
    }
    return true;
  }

  /* JSONP로 UsageLogs 읽기 — 실패·타임아웃은 조용히 무시 */
  function pollRemoteDiff(force) {
    try {
      if (!ENDPOINT || remoteBusy) return;
      var now = Date.now();
      if (!force && (now - lastDiffPoll) < DIFF_COOLDOWN) return;
      lastDiffPoll = now;
      remoteBusy = true;
      var cb = '__mdDiffCb_' + Math.floor(Math.random() * 1e9);
      var sc = document.createElement('script');
      var done = false;
      function cleanup() {
        if (done) return;
        done = true;
        remoteBusy = false;
        try { if (sc.parentNode) sc.parentNode.removeChild(sc); } catch (e) { }
        try { delete window[cb]; } catch (e) { window[cb] = undefined; }
      }
      window[cb] = function (obj) {
        /* v35: 같은 JSONP 응답 1회로 __mddiff__(난이도) + __mdrole__(서브 관리자) 두 제어 행을 함께 확인 */
        var rows = (obj && obj.rows) || [];
        try { applyRemoteRoleRows(rows); } catch (e) { }
        try { applyRemoteRows(rows); } catch (e) { }
        cleanup();
      };
      sc.onerror = function () { cleanup(); };
      sc.src = ENDPOINT + (ENDPOINT.indexOf('?') >= 0 ? '&' : '?') +
        'key=' + encodeURIComponent(STATS_KEY) + '&callback=' + cb + '&t=' + now;
      (document.head || document.documentElement).appendChild(sc);
      setTimeout(cleanup, DIFF_TIMEOUT);
    } catch (e) { try { remoteBusy = false; } catch (e2) { } }
  }

  var Stats = {
    /* v102: 접속(체류) 시각 갱신 — 예전(v16~v101)은 같은 탭 세션 1번 + '같은 날' 1번만 보내서
       그날 두 번째로 앱을 열거나 백그라운드에서 돌아와도 관리자 '최근 접속'이 하루 첫 접속 시각에 멈췄다.
       이제 앱을 열 때마다 · 돌아올 때마다 · 보는 동안 2분마다 · 떠날 때 보낸다(20초 안 중복만 묶음).
       visit(true) 는 20초 중복 제한까지 건너뛰고 지금 상태로 즉시 보낸다(v20 닉네임 입력·변경 직후). */
    visit: function (force) {
      try {
        var now = Date.now();
        if (!force && lastSent.visit && (now - lastSent.visit) < MIN_GAP.visit) return;
        wr(window.sessionStorage, K.sess, '1');
        wr(window.localStorage, K.day, dayKey());
        lastSent.visit = now;
        send('visit');
      } catch (e) { }
    },
    /* v20: 닉네임(아이디) 입력·변경 즉시 — 같은 playerId 행의 heroName·ua(id=)를 바로 갱신 */
    identify: function () {
      lastSent.visit = 0;
      Stats.visit(true);
    },
    battle: function () { schedule('battle'); },
    story: function () { schedule('story'); },
    pack: function () { schedule('pack'); },
    /* v33/v35: 원격 제어 확인 — 부팅 직후·스토리 탭 진입 시 호출(15초 쿨다운, force=true 면 쿨다운 무시)
       한 번의 JSONP 요청으로 __mddiff__(난이도) 와 __mdrole__(서브 관리자) 를 함께 읽는다. */
    checkRemoteDiff: function (force) { pollRemoteDiff(!!force); },
    checkRemoteControl: function (force) { pollRemoteDiff(!!force); },
    /* 콘솔 확인용 — 현재 저장된 원격 난이도 상태와 마지막 조회 시각 */
    remoteDiffInfo: function () {
      return { ts: Number(rd(window.localStorage, K_DIFF_TS) || 0) || 0, raw: rd(window.localStorage, K_DIFF_LV), lastPoll: lastDiffPoll, busy: remoteBusy };
    },
    /* 콘솔 확인용 — 현재 원격 서브 관리자 상태 */
    remoteRoleInfo: function () {
      return { ts: Number(String(rd(window.localStorage, K_ROLE_TS) || '0').replace(/"/g, '')) || 0, raw: rd(window.localStorage, K_ROLE), subadmin: !!(MD.Core && MD.Core.isRemoteSubAdmin && MD.Core.isRemoteSubAdmin()), lastPoll: lastDiffPoll, busy: remoteBusy };
    },
    /* 콘솔 확인용 */
    debug: function () {
      var snap = snapshot();
      return {
        playerId: playerId(), heroName: snap.nick || snap.device, worldId: 'erin_arena', worldTitle: snap.worldTitle,
        lv: snap.lv, maxStage: snap.maxStage, battles: snap.battles, ua: uaStr(snap), ref: ref(), device: snap.device,
        sent: sentLog.slice()
      };
    }
  };
  MD.Stats = Stats;

  /* 앱 로드 시 visit — screens2.js 부트(Core.boot) 뒤에 실행되도록 한 박자 늦춘다 */
  var heartbeatTimer = null;
  function bootVisit() {
    setTimeout(function () { try { Stats.visit(); } catch (e) { } }, 350);
    /* v33: 부팅 직후 원격 난이도 설정을 한 번 확인 (쿨다운 무시) */
    setTimeout(function () { try { pollRemoteDiff(true); } catch (e) { } }, 650);
    /* v102: 접속 시각 갱신 훅 — 포그라운드 복귀 · 화면 이탈 · 오프라인 복원 · 2분 하트비트.
       홈 화면 바로가기(PWA)는 페이지를 새로 불러오지 않고 백그라운드에서 돌아오므로 visibilitychange 가 핵심이다. */
    try {
      document.addEventListener('visibilitychange', function () {
        try { Stats.visit(); } catch (e) { }   /* visible 복귀 = 지금 접속 시각, hidden 이탈 = 마지막 사용 시각 */
      });
      window.addEventListener('pagehide', function () { try { Stats.visit(); } catch (e) { } });
      window.addEventListener('pageshow', function (ev) { try { if (ev && ev.persisted) Stats.visit(); } catch (e) { } });
      if (!heartbeatTimer) heartbeatTimer = setInterval(function () {
        try { if (document.visibilityState !== 'hidden') Stats.visit(); } catch (e) { }
      }, VISIT_HEARTBEAT_MS);
    } catch (e) { }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootVisit);
  else bootVisit();
})(window.MD);
