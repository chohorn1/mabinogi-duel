/* ============================================================
   마비노기 듀얼: 에린 아레나 — 웹 빌드 UI 확장
   ------------------------------------------------------------
   · ?room=XXXX 초대 링크로 열면 자동으로 친구 대전 화면 → 코드 입장
   · 방을 만들면 초대 링크(https://chohorn1.github.io/mabinogi-duel/?room=XXXX)
     표시 + 복사 버튼 제공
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

  /* ---------- 3. PWA 서비스 워커 ---------- */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
    try {
      navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () { });
    } catch (e) { }
  }

  function start() {
    watchHostArea();
    registerSW();
    autoJoinFromUrl().catch(function () { });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  window.MDWebUI = { inviteUrl: inviteUrl, baseUrl: baseUrl, decorateHostArea: decorateHostArea };
})();
