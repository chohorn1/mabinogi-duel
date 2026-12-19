/* ============================================================
   마비노기 듀얼: 에린 아레나 — v17 전투 장면 연출 (BattleFX)
   · 크리처·영웅 공격 시 카드 vs 카드 / 카드 vs 영웅 클로즈업 충돌 컷인
   · localStorage 'md_battle_scene' = '1'(ON, 기본) / '0'(OFF)
   · 전투 상단 바 pill 토글 · 프로필 iOS 스타일 슬라이드 토글과 실시간 동기화
   · 여러 공격은 큐(queue)로 순서대로 재생, 탭하면 남은 연출 일괄 스킵
   ============================================================ */
(function (MD) {
  'use strict';
  const BF = MD.BattleFX = {};
  const KEY = 'md_battle_scene';
  BF.KEY = KEY;

  /* ---------------- ON/OFF 저장 & 토글 동기화 ---------------- */
  BF.enabled = function () {
    let v = null;
    try { v = localStorage.getItem(KEY); } catch (e) { }
    if (v == null) return true;                       /* 기본값 ON */
    v = String(v).replace(/"/g, '').trim().toLowerCase();
    return !(v === '0' || v === 'false' || v === 'off');
  };
  BF.setEnabled = function (on) {
    on = !!on;
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { }
    BF.syncToggles();
    try { window.dispatchEvent(new CustomEvent('md-battle-scene-change', { detail: { on: on } })); } catch (e) { }
    return on;
  };
  BF.toggle = function () { return BF.setEnabled(!BF.enabled()); };

  /* 전투 상단 바 pill · 프로필 스위치의 표시 상태를 한 번에 맞춘다 */
  BF.syncToggles = function (root) {
    const on = BF.enabled();
    const list = (root || document).querySelectorAll('[data-scene-toggle]');
    for (let i = 0; i < list.length; i++) {
      const el = list[i];
      el.classList.toggle('on', on);
      el.setAttribute('aria-checked', on ? 'true' : 'false');
      if (el.classList.contains('scene-pill')) {
        el.title = '전투 장면 연출 ' + (on ? '켜짐' : '꺼짐') + ' — 눌러서 ' + (on ? '끄기' : '켜기');
      } else {
        el.setAttribute('aria-label', '전투 장면 연출 ' + (on ? '켜짐' : '꺼짐'));
      }
    }
  };
  BF.battlePillHTML = function () {
    const on = BF.enabled();
    return `<button type="button" id="battle-scene-toggle" class="scene-pill ${on ? 'on' : ''}" data-scene-toggle role="switch" aria-checked="${on ? 'true' : 'false'}" title="전투 장면 연출 ${on ? '켜짐' : '꺼짐'} — 눌러서 ${on ? '끄기' : '켜기'}"><span class="sp-txt">전투연출</span><span class="sw"><i></i></span></button>`;
  };
  BF.profileSwitchHTML = function (id) {
    const on = BF.enabled();
    return `<button type="button" id="${id || 'prof-scene-toggle'}" class="scene-switch ${on ? 'on' : ''}" data-scene-toggle role="switch" aria-checked="${on ? 'true' : 'false'}" aria-label="전투 장면 연출 ${on ? '켜짐' : '꺼짐'}"><i class="knob"></i></button>`;
  };

  /* ---------------- 큐(queue) & 일괄 스킵 ---------------- */
  const queue = [];
  let current = null;      /* { data, resolve, finish } */
  let batchSkip = false;

  BF.beginBatch = function () { batchSkip = false; };
  BF.endBatch = function () { batchSkip = false; };
  BF.isPlaying = function () { return !!current; };
  BF.pending = function () { return queue.length + (current ? 1 : 0); };
  BF.skipAll = function () {
    batchSkip = true;
    const cur = current;
    if (cur && cur.finish) cur.finish('skipped');
    while (queue.length) { const q = queue.shift(); q.resolve('skipped'); }
  };
  /* 반환 Promise: 'played'(끝까지 재생) | 'skipped'(탭으로 스킵) | 'off'(OFF 상태) */
  BF.play = function (data) {
    if (!BF.enabled()) return Promise.resolve('off');
    if (batchSkip) return Promise.resolve('skipped');
    return new Promise(function (resolve) {
      queue.push({ data: data, resolve: resolve });
      if (!current) next();
    });
  };
  function next() {
    if (current) return;
    const item = queue.shift();
    if (!item) return;
    if (batchSkip) { item.resolve('skipped'); return next(); }
    if (!BF.enabled()) { item.resolve('off'); return next(); }
    current = item;
    runScene(item.data, function (fin) { item.finish = fin; }).then(function (res) {
      current = null;
      item.resolve(res);
      next();
    });
  }

  /* ---------------- DOM helpers ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function cleanClone(cardEl) {
    if (!cardEl) return null;
    const c = cardEl.cloneNode(true);
    ['summon-pop', 'selected', 'canplay', 'cant', 'dim', 'lunge', 'unit-dying', 'tilting', 'in-deck', 'locked', 'held', 'bs-clone'].forEach(function (k) { c.classList.remove(k); });
    c.removeAttribute('style');
    c.removeAttribute('data-iid'); c.removeAttribute('data-hand-idx'); c.removeAttribute('data-playable');
    c.classList.add('bs-clone');
    return c;
  }
  function screenEl() { return document.getElementById('screen-battle'); }

  /* ---------------- 컷인 장면 HTML ---------------- */
  function sideHTML(d) {
    const atkClone = cleanClone(d.atkCardEl);
    const atkInner = atkClone ? atkClone.outerHTML : '<div class="bs-fallback">⚔</div>';
    let defInner, defBottom = '';
    if (d.tgtSide === 'hero') {
      const pct = Math.max(0, Math.min(1, (d.hpBefore / Math.max(1, d.maxHp))));
      defInner = `<div class="bs-hporb" style="--p:${pct.toFixed(3)}"><div class="bs-hporb-in"><img src="${esc(d.heroImg || '')}" alt=""></div><div class="bs-hporb-n"><b class="bs-hp-before">${d.hpBefore}</b><small>/${d.maxHp}</small></div></div>`;
      defBottom = '';
    } else {
      const defClone = cleanClone(d.tgtCardEl);
      defInner = defClone ? defClone.outerHTML : '<div class="bs-fallback">🛡</div>';
      const pct = Math.max(0, Math.min(100, Math.round(d.hpBefore / Math.max(1, d.maxHp) * 100)));
      defBottom = `<div class="bs-hpbar ${pct <= 35 ? 'low' : ''}"><i style="width:${pct}%"></i><b class="bs-hpnum">${d.hpBefore}/${d.maxHp}</b></div>`;
    }
    let dmgTxt, dmgCls;
    if (d.blocked) { dmgTxt = '방어!'; dmgCls = 'blocked'; }
    else { dmgTxt = '-' + d.amount; dmgCls = ''; }
    const sub = (!d.blocked && d.defLost > 0) ? `<div class="bs-dmg-sub">🛡-${d.defLost}</div>` : '';
    return (
      `<div class="bs-backdrop"></div>` +
      `<div class="bs-rays"></div>` +
      `<div class="bs-vignette"></div>` +
      `<div class="bs-stage">` +
        `<div class="bs-banner">` +
          `<div class="bs-side bs-atk">` +
            `<div class="bs-card-frame"><div class="bs-card-in">${atkInner}</div></div>` +
            `<div class="bs-name">${esc(d.atkName)}</div>` +
          `</div>` +
          `<div class="bs-vs">VS</div>` +
          `<div class="bs-side bs-def">` +
            `<div class="bs-card-frame"><div class="bs-card-in">${defInner}</div></div>` +
            defBottom +
            `<div class="bs-name">${esc(d.tgtName)}</div>` +
          `</div>` +
        `</div>` +
        `<div class="bs-killstamp">처치!</div>` +
        `<div class="bs-dmg ${d.kill ? 'is-kill' : ''}"><div class="bs-dmg-n ${dmgCls}">${esc(dmgTxt)}</div>${sub}</div>` +
      `</div>` +
      `<div class="bs-skip">탭하여 건너뛰기</div>`
    );
  }

  /* ---------------- 장면 재생 ---------------- */
  function runScene(d, onFinishReady) {
    return new Promise(function (resolve) {
      const fast = !!d.fast || queue.length > 0;
      const total = fast ? 560 : 850;
      const k = total / 850;
      const tIn = Math.round(100 * k);
      const tLunge = Math.round(110 * k);
      const tImpact = tIn + tLunge;
      const tOut = Math.round(120 * k);
      const hpMs = Math.round(300 * k);
      const timers = [];
      let raf = 0, done = false;
      const later = function (fn, ms) { timers.push(setTimeout(fn, ms)); };

      const FX = MD.FX || {};
      const AU = MD.Audio || {};
      const col = (MD.ATTRS && MD.ATTRS[d.atkAttr] && MD.ATTRS[d.atkAttr].color) || '#ffd35e';

      const root = document.createElement('div');
      root.id = 'battle-scene';
      root.className = 'bs-root bs-init' + (fast ? ' fast' : '') + (d.kill ? ' is-kill' : '') + (d.tgtSide === 'hero' ? ' is-hero' : '');
      root.innerHTML = sideHTML(d);
      document.body.appendChild(root);

      const finish = function (result) {
        if (done) return; done = true;
        timers.forEach(clearTimeout);
        if (raf) cancelAnimationFrame(raf);
        root.removeEventListener('pointerdown', onTap);
        root.remove();
        resolve(result);
      };
      const onTap = function (ev) {
        if (ev) { try { ev.preventDefault(); ev.stopPropagation(); } catch (e) { } }
        if (BF.skipAll) BF.skipAll(); else finish('skipped');
      };
      root.addEventListener('pointerdown', onTap, { passive: false });
      onFinishReady(finish);

      const atkSide = root.querySelector('.bs-atk');
      const defSide = root.querySelector('.bs-def');
      const defFrame = root.querySelector('.bs-def .bs-card-frame');

      /* 1) 등장 → 2) 돌진 */
      void root.offsetWidth;
      root.classList.remove('bs-init');
      later(function () { root.classList.add('bs-lunge'); }, tIn);

      /* 3) 충돌 임팩트 */
      later(function () {
        if (done) return;
        root.classList.add('bs-impact');
        /* 충돌 지점: 두 카드 사이 중앙 */
        let ix = innerWidth / 2, iy = innerHeight * 0.46;
        try {
          const ar = atkSide.getBoundingClientRect(), dr = defSide.getBoundingClientRect();
          ix = (ar.right + dr.left) / 2 || innerWidth / 2;
          iy = ((ar.top + ar.bottom) / 2 + (dr.top + dr.bottom) / 2) / 2 - 4;
        } catch (e) { }
        if (FX.flash) FX.flash(ix, iy, '#ffffff');
        if (FX.flash) FX.flash(ix, iy, col);
        if (FX.ring) { FX.ring(ix, iy, col, 240, 'thick'); FX.ring(ix, iy, '#ffffff', 120); }
        if (FX.slash) {
          FX.slash(ix - 78, iy - 58, ix + 78, iy + 58, col);
          FX.slash(ix + 78, iy - 58, ix - 78, iy + 58, '#ffffff');
        }
        if (FX.burst) {
          FX.burst(ix, iy, { count: 26, color: [col, '#ffffff', '#ffd35e'], speed: 8.5, size: 3.8, life: .7, shape: 'spark' });
          FX.burst(ix, iy, { count: 8, color: [col, '#fff6c4'], speed: 4, size: 2.8, life: .55, shape: 'star', gravity: -.02 });
        }
        if (d.tgtSide === 'hero') {
          if (FX.vignette) FX.vignette('#ff2d3d', true);
          if (FX.hitstop) FX.hitstop(60);
          if (FX.shake) FX.shake(screenEl(), 'screen-shake strong', 420);
        } else {
          if (FX.hitstop) FX.hitstop(50);
          if (FX.shake) FX.shake(screenEl(), 'screen-shake', 340);
        }
        if (AU.hit) { try { AU.hit(); } catch (e) { } }
        if (d.kill) { if (AU.discard) { try { AU.discard(); } catch (e) { } } }

        /* 체력 게이지 · HP 숫자 실시간 감소 트윈 */
        const bar = root.querySelector('.bs-def .bs-hpbar > i');
        const barWrap = root.querySelector('.bs-def .bs-hpbar');
        const hpNum = root.querySelector('.bs-def .bs-hpnum');
        const hporb = root.querySelector('.bs-def .bs-hporb');
        const orbNum = root.querySelector('.bs-def .bs-hporb-n b');
        const cloneBadge = root.querySelector('.bs-def .bs-card-in .stat-badge.hp');
        const from = Math.max(0, d.hpBefore), to = Math.max(0, d.hpAfter);
        const maxHp = Math.max(1, d.maxHp);
        const t0 = performance.now();
        const paint = function (curHp) {
          const hp = Math.round(curHp);
          if (bar) {
            const pct = Math.max(0, Math.min(100, curHp / maxHp * 100));
            bar.style.width = pct.toFixed(1) + '%';
            if (barWrap && !barWrap.classList.contains('low') && pct <= 35) barWrap.classList.add('low');
          }
          if (hpNum) hpNum.textContent = hp + '/' + maxHp;
          if (orbNum) orbNum.textContent = String(hp);
          if (hporb) hporb.style.setProperty('--p', Math.max(0, Math.min(1, curHp / maxHp)).toFixed(3));
          if (cloneBadge) cloneBadge.innerHTML = '<small>♥</small>' + hp;
        };
        const tick = function (now) {
          if (done) return;
          const t = Math.max(0, Math.min(1, (now - t0) / hpMs));
          const e = 1 - Math.pow(1 - t, 3);
          paint(from + (to - from) * e);
          if (t < 1) raf = requestAnimationFrame(tick);
          else paint(to);
        };
        paint(from);
        raf = requestAnimationFrame(tick);
      }, tImpact);

      /* 4) 처치 시 산산조각 + 페이드 */
      if (d.kill) {
        later(function () {
          if (done) return;
          root.classList.add('bs-die');
          try {
            const r = defFrame.getBoundingClientRect();
            const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
            if (FX.deathBurst) FX.deathBurst(cx, cy, col);
            if (FX.flash) FX.flash(cx, cy, '#ffffff');
            if (FX.floatNum) FX.floatNum(cx, cy - 10, '처치!', 'buff big');
          } catch (e) { }
        }, tImpact + Math.round(110 * k));
      }

      /* 5) 페이드 아웃 후 종료 */
      later(function () { if (!done) root.classList.add('bs-out'); }, total - tOut);
      later(function () { finish('played'); }, total);
    });
  }

  BF._runScene = runScene;
})(window.MD);
