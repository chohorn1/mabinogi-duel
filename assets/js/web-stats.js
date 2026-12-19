/* ============================================================
   마비노기 듀얼: 에린 아레나 — 이용 현황 기록 (v16, 웹 빌드 전용)
   · 기존 통합 관리자 페이지(AI 소설 · 타운 머지와 같은 UsageLogs 시트)에
     "🃏 마비노기 듀얼" 탭용 접속 통계를 조용히 남긴다.
   · playerId = md_ + localStorage['md_stats_pid'] (기기별 랜덤 ID)
   · worldId = 'erin_arena' (한 사람 = 한 행), worldTitle = 현재 최고 연대기 장
   · ua = app=md|lv=..|st=..|bt=..|rf=..|dev=.. (160자 제한)
   · 이벤트: visit(앱 로드) · battle(전투 종료) · story(스토리 클리어) · pack(카드팩 개봉)
   · 전송 실패·차단은 게임 동작에 아무 영향을 주지 않는다(에러도 남기지 않음).
   ============================================================ */
(function (MD) {
  'use strict';
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbzWZlNqOqDPqt3GKF6Xr4hf9We1c5xZWTXER7AArmwE7S8RGSfpEuqgvpDqvThjXZke/exec';
  var K = { pid: 'md_stats_pid', ref: 'md_stats_ref', day: 'md_stats_day', sess: 'md_stats_sess' };
  var MIN_GAP = { battle: 1200, story: 1000, pack: 900 };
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

  var Stats = {
    /* 앱 첫 진입 — 같은 탭 세션·같은 날에는 한 번만.
       visit(true) 는 세션·일자 중복 게이트를 건너뛰고 지금 상태로 즉시 다시 보낸다(v20 닉네임 입력·변경 직후). */
    visit: function (force) {
      try {
        if (!force) {
          if (rd(window.sessionStorage, K.sess) === '1') return;
          wr(window.sessionStorage, K.sess, '1');
          if (rd(window.localStorage, K.day) === dayKey()) return;
          wr(window.localStorage, K.day, dayKey());
        } else {
          wr(window.sessionStorage, K.sess, '1');
          wr(window.localStorage, K.day, dayKey());
        }
        lastSent.visit = Date.now();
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
  function bootVisit() { setTimeout(function () { try { Stats.visit(); } catch (e) { } }, 350); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootVisit);
  else bootVisit();
})(window.MD);
