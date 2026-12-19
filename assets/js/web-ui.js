/* ============================================================
   마비노기 듀얼: 에린 아레나 — 웹 빌드 UI 확장
   ------------------------------------------------------------
   · ?room=XXXX 초대 링크로 열면 자동으로 친구 대전 화면 → 코드 입장
   · 방을 만들면 초대 링크(https://chohorn1.github.io/mabinogi-duel/?room=XXXX)
     표시 + 복사 버튼 제공
   · ?gift=friend10k 1회용 선물 링크 — 골드 +10,000 · 다이아 +10,000 지급
     (기기별 localStorage mdweb_claimed_gifts 로 중복 수령 차단)
   · PWA 서비스 워커 등록
   (원본 게임 코드는 건드리지 않고 DOM 관찰로 확장한다)
   ============================================================ */
(function () {
  'use strict';
  var MD = window.MD;
  if (!MD || !window.IS_WEB_BUILD) return;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function baseUrl() {
    var p = location.pathname.replace(/index\.html?$/i, '');
    if (p.charAt(p.length - 1) !== '/') p += '/';
    return location.origin + p;
  }
  function inviteUrl(code) { return baseUrl() + '?room=' + encodeURIComponent(code); }

  function copyText(text, inputEl) {
    /* 클립보드 API → 실패 시 input 선택 + execCommand → 그래도 안 되면 선택만 */
    var p = Promise.resolve(false);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        p = navigator.clipboard.writeText(text).then(function () { return true; }, function () { return false; });
      }
    } catch (e) { }
    return p.then(function (ok) {
      if (!ok) {
        try {
          if (inputEl) { inputEl.focus(); inputEl.select(); inputEl.setSelectionRange(0, inputEl.value.length); }
          ok = document.execCommand('copy');
        } catch (e2) { ok = false; }
      }
      return ok;
    });
  }

  /* ---------- 1. 방 코드 초대 링크 UI ---------- */
  function decorateHostArea() {
    var area = document.getElementById('pvp-host-area');
    if (!area) return;
    var codeEl = area.querySelector('.room-code');
    var old = area.querySelector('#web-invite');
    if (!codeEl) { if (old) old.remove(); return; }
    var code = (codeEl.textContent || '').trim().toUpperCase();
    if (!code) return;
    var url = inviteUrl(code);
    if (old && old.dataset.code === code) return;
    if (old) old.remove();

    var box = document.createElement('div');
    box.id = 'web-invite';
    box.dataset.code = code;
    box.style.cssText = 'margin-top:10px;padding:10px;border-radius:12px;background:rgba(255,220,140,.07);border:1px solid rgba(255,220,140,.28);display:flex;flex-direction:column;gap:6px';
    box.innerHTML =
      '<div style="font-size:11.5px;color:#ffe9b0;font-weight:700;text-align:center">🔗 초대 링크 — 누르면 친구가 바로 이 방에 입장</div>' +
      '<input id="web-invite-url" class="input-dark" readonly value="' + url.replace(/"/g, '&quot;') + '" style="font-size:11px;min-height:36px;text-align:center;letter-spacing:0;user-select:all;-webkit-user-select:all">' +
      '<div style="display:flex;gap:6px">' +
      '<button class="btn sm" id="web-invite-copy" type="button" style="flex:1">📋 초대 링크 복사</button>' +
      '<button class="btn ghost sm" id="web-invite-select" type="button">🔍 링크 선택</button>' +
      '</div>';
    area.appendChild(box);

    var input = box.querySelector('#web-invite-url');
    var UI = MD.UI;
    box.querySelector('#web-invite-copy').onclick = function () {
      copyText(url, input).then(function (ok) {
        if (UI && UI.toast) UI.toast(ok ? '🔗 초대 링크를 복사했습니다 — 친구에게 붙여넣어 보내세요!' : '링크가 선택되었습니다 — 길게 눌러 복사하세요');
      });
    };
    box.querySelector('#web-invite-select').onclick = function () {
      input.focus(); input.select();
      try { input.setSelectionRange(0, input.value.length); } catch (e) { }
      if (UI && UI.toast) UI.toast('링크가 선택되었습니다 — Ctrl+C(길게 눌러 복사)로 복사하세요');
    };
    input.onclick = function () { input.select(); };

    /* 방 코드 표시를 누르면 코드만 복사 */
    if (!codeEl.dataset.webCopy) {
      codeEl.dataset.webCopy = '1';
      codeEl.style.cursor = 'pointer';
      codeEl.title = '눌러서 방 코드 복사';
      codeEl.addEventListener('click', function () {
        copyText(code, null).then(function (ok) {
          if (UI && UI.toast) UI.toast(ok ? '📋 방 코드 ' + code + ' 복사 완료!' : '방 코드: ' + code);
        });
      });
    }
  }

  var watching = false;
  function watchHostArea() {
    if (watching) return;
    var screen = document.getElementById('screen-pvp');
    if (!screen) return;
    watching = true;
    var mo = new MutationObserver(function () { decorateHostArea(); });
    mo.observe(screen, { childList: true, subtree: true, characterData: true });
    decorateHostArea();
  }

  /* ---------- 2. ?room=XXXX 자동 입장 ---------- */
  async function autoJoinFromUrl() {
    var params = new URLSearchParams(location.search || '');
    var code = String(params.get('room') || params.get('code') || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{4,8}$/.test(code)) return;
    var UI = MD.UI, Core = MD.Core;
    /* 서버(어댑터) 동기화가 끝날 때까지 잠깐 대기 */
    for (var i = 0; i < 120 && !(Core && Core.server && Core.server.checked); i++) await sleep(50);
    if (!Core.server || !Core.server.online) {
      if (UI && UI.toast) UI.toast('초대 방에 입장하려면 연결이 필요합니다');
      return;
    }
    /* 주소창에서 room 파라미터 제거(새로고침 시 재입장 방지) */
    try {
      var u = new URL(location.href);
      u.searchParams.delete('room'); u.searchParams.delete('code');
      history.replaceState(null, '', u.pathname + (u.search || '') + (u.hash || ''));
    } catch (e) { }

    if (UI.current !== 'pvp') UI.show('pvp');
    var btn = null, inp = null;
    for (var j = 0; j < 60; j++) {
      btn = document.getElementById('pvp-join');
      inp = document.getElementById('pvp-code-input');
      if (btn && inp) break;
      await sleep(50);
      if (UI.current !== 'pvp') UI.show('pvp');
    }
    if (!btn || !inp) { if (UI && UI.toast) UI.toast('친구 대전 화면을 열지 못했습니다'); return; }
    inp.value = code;
    if (UI && UI.toast) UI.toast('🔗 초대 코드 ' + code + ' — 방에 입장 중…');
    btn.click();
  }

  /* ---------- 3. 1회용 선물 링크 (?gift=friend10k) ----------
     · 코드 friend10k → 골드 +10,000 · 다이아(보석) +10,000
     · 실제 지갑은 core.js 의 Core.wallet + localStorage 'md_wallet' 이며
       Core.addGold / Core.addGems 가 값 갱신과 저장을 함께 처리한다.
     · 같은 기기(브라우저)에서의 중복 수령은 'mdweb_claimed_gifts' 로 막는다. */
  var GIFT_STORE_KEY = 'mdweb_claimed_gifts';
  var GIFTS = {
    friend10k: { id: 'friend10k', name: '친구 초대 선물', gold: 10000, gems: 10000 },
    welcome10k: { id: 'friend10k', name: '환영 선물', gold: 10000, gems: 10000 },
    md10k: { id: 'friend10k', name: '에린 선물', gold: 10000, gems: 10000 }
  };

  function loadClaimedGifts() {
    try {
      var raw = localStorage.getItem(GIFT_STORE_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return [];
      return arr.map(function (x) { return String(x); });
    } catch (e) { return []; }
  }
  function saveClaimedGifts(arr) {
    try { localStorage.setItem(GIFT_STORE_KEY, JSON.stringify(arr)); } catch (e) { }
  }
  function stripGiftParam() {
    try {
      var u = new URL(location.href);
      if (!u.searchParams.has('gift')) return;
      u.searchParams.delete('gift');
      history.replaceState(null, '', u.pathname + (u.search || '') + (u.hash || ''));
    } catch (e) { }
  }
  function fmtNum(n) { try { return Number(n).toLocaleString('ko-KR'); } catch (e) { return String(n); } }

  function showGiftModal(gift) {
    var UI = MD.UI;
    if (!UI || !UI.modal) return;
    var goldTxt = fmtNum(gift.gold), gemTxt = fmtNum(gift.gems);
    var card = function (label, amount, color, edge, bg) {
      return '<div style="flex:1;min-width:0;padding:12px 8px;border-radius:14px;border:1px solid ' + edge + ';background:' + bg + '">' +
        '<div style="font-size:11.5px;font-weight:700;letter-spacing:.04em;color:' + color + '">' + label + '</div>' +
        '<div style="font-family:var(--f-num);font-size:23px;font-weight:900;line-height:1.25;color:' + color + '">+' + amount + '</div>' +
        '</div>';
    };
    var html =
      '<div class="gift-modal" style="text-align:center">' +
        '<div style="font-size:46px;line-height:1;margin:4px 0 8px;filter:drop-shadow(0 0 12px rgba(255,210,90,.65))">🎁</div>' +
        '<h3 style="text-align:center;font-size:24px;margin-bottom:4px">선물 도착!</h3>' +
        '<p style="font-size:13px;color:#d9d0c0;line-height:1.55;margin:0 0 14px">친구가 보낸 특별한 선물이 지갑에 바로 들어왔습니다.</p>' +
        '<div style="display:flex;gap:10px;justify-content:center;margin:0 0 12px">' +
          card('💰 골드', goldTxt, '#ffd35e', 'rgba(255,214,110,.5)', 'linear-gradient(180deg,rgba(255,214,110,.18),rgba(255,214,110,.04))') +
          card('💎 다이아', gemTxt, '#9fdcff', 'rgba(140,200,255,.5)', 'linear-gradient(180deg,rgba(140,200,255,.18),rgba(140,200,255,.04))') +
        '</div>' +
        '<div style="font-size:12.5px;font-weight:700;color:#ffe9b0">골드 +' + goldTxt + ' · 다이아 +' + gemTxt + ' 지급 완료</div>' +
        '<div class="modal-actions" style="justify-content:center"><button class="btn" id="gift-ok" type="button">✨ 확인</button></div>' +
      '</div>';
    UI.modal(html, { cls: 'gift-modal-wrap', onMount: function (m) {
      var ok = m.querySelector('#gift-ok');
      if (ok) ok.onclick = function () { UI.closeModal(); };
    } });
  }

  async function processGiftFromUrl() {
    var params = new URLSearchParams(location.search || '');
    var code = String(params.get('gift') || '').trim().toLowerCase();
    if (!code) return;
    var UI = MD.UI, Core = MD.Core;
    /* 게임 초기화(Core.boot → 로비 렌더)가 끝날 때까지 잠깐 대기 */
    for (var i = 0; i < 200; i++) {
      if (UI && Core && UI.current === 'lobby' && document.querySelector('#screen-lobby .wallet')) break;
      await sleep(50);
    }
    var gift = GIFTS[code];
    if (!gift) {
      stripGiftParam();
      if (UI && UI.toast) UI.toast('선물 코드를 확인해 주세요');
      return;
    }
    var claimed = loadClaimedGifts();
    if (claimed.indexOf(gift.id) >= 0) {
      stripGiftParam();
      if (UI && UI.toast) UI.toast('이미 받은 선물입니다');
      return;
    }
    /* 지급: Core.addGold/addGems 가 md_wallet 저장까지 처리 */
    Core.addGold(gift.gold);
    Core.addGems(gift.gems);
    claimed.push(gift.id);
    saveClaimedGifts(claimed);
    stripGiftParam();
    /* 로비 상단 지갑 숫자 즉시 반영 */
    try { if (UI && UI.current && UI.refresh) UI.refresh(); } catch (e) { }
    showGiftModal(gift);
  }

  /* ---------- 4. 숨김 관리자(GM) 잠금 해제 ----------
     · 프로필 화면 맨 아래 버전 표시(#prof-version)를 5회 연속 탭하면 패스프레이즈 입력 모달이 열린다.
     · 입력값의 SHA-256 hex 를 web-api.js 의 해시 상수와 비교해 일치하면
       mdweb_admin_unlocked='1' → api/me role 'owner' → GM 탭·api/gm/* 즉시 허용.
     · 일반 방문자 화면에는 GM 탭·안내가 전혀 보이지 않는다. */
  var ADMIN_TAPS = 5;
  var ADMIN_TAP_GAP = 1500; /* ms — 이보다 오래 쉬면 연속 탭 횟수를 초기화 */

  function sha256Hex(text) {
    if (!(window.crypto && window.crypto.subtle && window.crypto.subtle.digest)) {
      return Promise.reject(new Error('subtle_unavailable'));
    }
    var data = new TextEncoder().encode(String(text));
    return window.crypto.subtle.digest('SHA-256', data).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
    });
  }

  function openAdminModal() {
    var UI = MD.UI;
    if (!UI || !UI.modal) return;
    var html =
      '<h3 style="text-align:center">🔐 관리자(GM) 잠금 해제</h3>' +
      '<p style="font-size:12.5px;color:#d9d0c0;line-height:1.55;text-align:center;margin:0 0 10px">운영자 패스프레이즈를 입력하면 이 기기에서만 GM 도구가 열립니다.</p>' +
      '<input type="password" class="input-dark" id="admin-pass" placeholder="패스프레이즈" autocomplete="off" autocapitalize="off" spellcheck="false" style="width:100%;min-height:44px;text-align:center;letter-spacing:.08em">' +
      '<div id="admin-msg" style="font-size:12px;text-align:center;min-height:18px;margin-top:6px;color:#ff9b9b"></div>' +
      '<div class="modal-actions" style="justify-content:center"><button class="btn ghost" id="admin-cancel" type="button">취소</button><button class="btn" id="admin-ok" type="button">잠금 해제</button></div>';
    UI.modal(html, { cls: 'admin-modal', onMount: function (m) {
      var inp = m.querySelector('#admin-pass');
      var msg = m.querySelector('#admin-msg');
      var busy = false;
      function submit() {
        if (busy) return;
        var val = inp.value || '';
        if (!val.trim()) { msg.textContent = '패스프레이즈를 입력하세요'; return; }
        busy = true;
        sha256Hex(val).then(function (hex) {
          busy = false;
          var ok = !!(window.MDWeb && window.MDWeb.admin && window.MDWeb.admin.unlock(hex));
          if (!ok) {
            msg.textContent = '패스프레이즈가 올바르지 않습니다';
            inp.value = ''; try { inp.focus(); } catch (e) { }
            return;
          }
          UI.closeModal();
          MD.Core.syncMe().then(function () {
            try { if (MD.Screens && MD.Screens.renderProfile) MD.Screens.renderProfile(); } catch (e) { }
            if (UI.toast) UI.toast('👑 관리자(GM) 모드가 열렸습니다');
          }, function () {
            try { if (MD.Screens && MD.Screens.renderProfile) MD.Screens.renderProfile(); } catch (e) { }
          });
        }, function () {
          busy = false;
          msg.textContent = '이 브라우저에서는 보안 해시를 사용할 수 없습니다';
        });
      }
      m.querySelector('#admin-ok').onclick = submit;
      m.querySelector('#admin-cancel').onclick = function () { UI.closeModal(); };
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
      setTimeout(function () { try { inp.focus(); } catch (e) { } }, 60);
    } });
  }

  function bindAdminTrigger() {
    var v = document.getElementById('prof-version');
    if (!v || v.dataset.adminBound) return;
    v.dataset.adminBound = '1';
    v.dataset.taps = '0';
    v.dataset.lastTap = '0';
    v.addEventListener('click', function () {
      var t = Date.now();
      if (t - (+v.dataset.lastTap || 0) > ADMIN_TAP_GAP) v.dataset.taps = '0';
      v.dataset.lastTap = t;
      var n = (+v.dataset.taps || 0) + 1;
      v.dataset.taps = n;
      if (n >= ADMIN_TAPS) {
        v.dataset.taps = '0';
        openAdminModal();
      }
    });
  }

  function watchProfileVersion() {
    var scr = document.getElementById('screen-profile');
    if (!scr) return;
    try {
      var mo = new MutationObserver(function () { bindAdminTrigger(); });
      mo.observe(scr, { childList: true, subtree: true });
    } catch (e) { }
    bindAdminTrigger();
  }

  /* ---------- 5. PWA 서비스 워커 ---------- */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
    try {
      navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () { });
    } catch (e) { }
  }

  function start() {
    watchHostArea();
    watchProfileVersion();
    registerSW();
    processGiftFromUrl().catch(function () { });
    autoJoinFromUrl().catch(function () { });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  window.MDWebUI = { inviteUrl: inviteUrl, baseUrl: baseUrl, decorateHostArea: decorateHostArea, GIFTS: GIFTS };
})();
