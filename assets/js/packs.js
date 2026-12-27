/* ============================================================
   마비노기 듀얼: 에린 아레나 — 팩 개봉 · 결과 오버레이
   ============================================================ */
(function (MD) {
  'use strict';
  const UI = MD.UI, FX = MD.FX, AU = MD.Audio;
  const Packs = MD.Packs = {};

  /* ---------------- 팩 개봉 ---------------- */
  // contents: [{id, isNew, starlight, rarity}], opts: {pack, title, sub, onDone}
  Packs.open = function (contents, opts) {
    opts = opts || {};
    const pack = opts.pack || MD.PACK_BY_ID.normal;
    try { if (MD.Stats && MD.Stats.pack) MD.Stats.pack((contents || []).length, pack.id); } catch (e) { }
    const ov = document.getElementById('pack-overlay');
    const rarName = r => MD.RARITY[r] ? MD.RARITY[r].name : '';
    const bestRarity = ['primordial', 'hero', 'legend', 'epic', 'rare', 'common'].find(r => contents.some(c => c.rarity === r));
    const title = opts.title || pack.name;
    const isCraft = opts.mode === 'craft';
    const hasPrim = contents.some(c => c.rarity === 'primordial');
    let revealed = 0, opened = false;

    ov.innerHTML = `
      <div class="pack-stage" id="pack-stage">
        <div id="pack-sealed" style="display:flex;flex-direction:column;align-items:center;gap:14px;cursor:pointer;position:relative">
          ${isCraft ? `<div class="craft-circle" aria-hidden="true"><i></i><i></i><i></i><b>✦</b></div>` : ''}
          <div style="font-family:var(--f-num);letter-spacing:.3em;font-size:12px;color:#ffd97a;position:relative;z-index:2">${isCraft ? 'TAP TO CRAFT' : 'TAP TO OPEN'}</div>
          <div id="pack-envelope" style="position:relative;z-index:2;filter:drop-shadow(0 0 34px ${isCraft ? 'rgba(140,220,255,.75)' : 'rgba(255,190,80,.6)'});transition:transform .12s">
            ${UI.packWrap(pack, 'big')}
            <div style="position:absolute;left:0;right:0;top:0;height:42%;background:linear-gradient(180deg,rgba(255,255,255,.16),transparent);clip-path:polygon(0 0,100% 0,50% 100%);pointer-events:none"></div>
          </div>
          <div class="pack-title" style="position:relative;z-index:2">${UI.esc(title)}</div>
          <div class="pack-sub" style="position:relative;z-index:2">${isCraft ? '탭하여 마법진에 카드를 조합하세요!' : '탭하여 봉투를 찢고 개봉하세요!'}</div>
        </div>
        <div id="pack-revealed" class="pack-stage" style="display:none;min-height:0"></div>
      </div>
      <div id="pack-actions" style="display:none;gap:8px;justify-content:center"></div>
      <div id="pack-footer" style="font-size:12px;color:var(--dim)"></div>`;

    ov.classList.add('show');
    ov.classList.toggle('primordial-open', hasPrim);
    ov.classList.toggle('craft-open', isCraft);
    const sealed = ov.querySelector('#pack-sealed');
    const env = ov.querySelector('#pack-envelope');

    sealed.onclick = async () => {
      if (opened) return; opened = true;
      AU.pack();
      // tear animation: shake + split + flash
      env.animate([
        { transform: 'rotate(0deg) scale(1)' },
        { transform: 'rotate(-4deg) scale(1.06)' },
        { transform: 'rotate(4deg) scale(1.08)' },
        { transform: 'rotate(0deg) scale(1.16)' },
        { transform: 'scale(1.4) rotate(8deg)', opacity: 0.2 }
      ], { duration: 620, easing: 'ease-in-out' });
      sealed.animate([{ opacity: 1 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: 700, fill: 'forwards' });
      const rc = sealed.getBoundingClientRect();
      FX.burst(rc.left + rc.width / 2, rc.top + rc.height * 0.42, { count: 26, color: ['#ffe07a', '#fff', '#ffb347'], speed: 8, size: 3.5, life: .8, shape: 'spark' });
      FX.ring(rc.left + rc.width / 2, rc.top + rc.height * 0.42, '#ffe07a', 260);
      FX.flash(rc.left + rc.width / 2, rc.top + rc.height * 0.42, '#fff6c4');
      FX.shake(document.getElementById('pack-overlay'), 'screen-shake');
      await new Promise(r => setTimeout(r, 560));
      sealed.style.display = 'none';
      showCards();
    };

    function showCards() {
      const stage = ov.querySelector('#pack-revealed');
      stage.style.display = 'flex';
      const flipCls = { rare: 'rare-glow', epic: 'epic-glow', legend: 'legend-glow', hero: 'hero-glow', primordial: 'prim-glow' };
      contents.forEach((c, i) => {
        const w = document.createElement('div');
        w.className = 'pack-card-flip ' + (flipCls[c.rarity] || '');
        w.dataset.idx = i;
        const cardHtml = UI.cardEl(c.id, { lv: 1, cls: '' }).outerHTML;
        w.innerHTML = `<div class="flip-inner"><div class="flip-face flip-back" style="background-image:url('${MD.Art.url('assets/bg/cardback.webp')}')"></div><div class="flip-face flip-front">${cardHtml}</div></div>` +
          `<span class="new-badge">${c.isNew ? 'NEW!' : '✨×' + c.starlight}</span>`;
        w.style.animation = `rewardPop .35s ${i * 0.08}s backwards`;
        stage.appendChild(w);
        /* v12: 아직 안 뒤집힌 카드는 뒤집기, 이미 뒤집힌 카드를 다시 탭하면 확대 상세 팝업 */
        w.onclick = () => {
          if (!w.classList.contains('flipped')) { reveal(w, c); return; }
          if (w.classList.contains('revealed')) { AU.card(); UI.showCardDetail(c.id, { curLv: 1 }); }
        };
      });
      // actions
      const acts = ov.querySelector('#pack-actions');
      acts.style.display = 'flex';
      acts.innerHTML = `<button class="btn lg" id="pack-all">모두 뒤집기</button><button class="btn ghost" id="pack-close" style="display:none">확인</button>`;
      acts.querySelector('#pack-all').onclick = () => {
        stage.querySelectorAll('.pack-card-flip:not(.flipped)').forEach((w, k) => setTimeout(() => reveal(w, contents[+w.dataset.idx]), k * 110));
      };
      acts.querySelector('#pack-close').onclick = close;
      ov.querySelector('#pack-footer').textContent = `${contents.length}장의 카드가 들어 있습니다. 카드를 탭해 뒤집고, 뒤집은 카드를 다시 탭하면 크게 볼 수 있어요!`;
    }

    function reveal(w, c) {
      if (w.classList.contains('flipped')) return;
      w.classList.add('flipped');
      AU.reveal(c.rarity);
      setTimeout(() => {
        w.classList.add('revealed');
        const r = w.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const col = MD.RARITY[c.rarity].color;
        if (c.rarity === 'primordial') {
          /* ✦ 태초 초희귀 강림: 오로라·골드 이중 섬광 + 특별 배너 */
          FX.ring(cx, cy, '#9fefff', 520);
          FX.ring(cx, cy, '#ffe9a0', 380);
          FX.burst(cx, cy, { count: 56, color: ['#9fefff', '#fff3b0', '#ffd0f0', '#c8b3ff', '#ffffff'], speed: 10, size: 3.8, life: 1.35, shape: 'star', gravity: .02 });
          FX.floatNum(cx, cy - 34, '✦ 태초 ✦', 'buff big prim');
          FX.banner('✦ 태초 초희귀 강림!! ✦', 'PRIMORDIAL · CHASE CARD', 'aurora', 2600);
          FX.flash(cx, cy, '#fff7d8');
          FX.shake(document.getElementById('pack-overlay'), 'screen-shake');
        } else if (c.rarity !== 'common') {
          FX.ring(cx, cy, col, c.rarity === 'hero' ? 340 : c.rarity === 'legend' ? 300 : 220);
          FX.burst(cx, cy, { count: c.rarity === 'hero' ? 30 : 18, color: [col, '#fff', '#ffe27a'], speed: 6, size: 3.2, life: .8, shape: 'star', gravity: .03 });
          FX.floatNum(cx, cy - 30, rarName(c.rarity).toUpperCase(), c.rarity === 'hero' || c.rarity === 'legend' ? 'buff big' : 'buff');
          if (c.rarity === 'legend') FX.shake(document.getElementById('pack-overlay'), 'screen-shake');
          if (c.rarity === 'hero') { FX.banner('MYTHIC!', '신화 등급 등장!', 'prism', 1200); FX.shake(document.getElementById('pack-overlay'), 'screen-shake'); }
        } else {
          FX.burst(cx, cy, { count: 6, color: ['#ffffff'], speed: 3, size: 2.2, life: .5 });
        }
      }, 280);
      revealed++;
      if (revealed >= contents.length) {
        const closeBtn = ov.querySelector('#pack-close');
        if (closeBtn) closeBtn.style.display = '';
        const allBtn = ov.querySelector('#pack-all');
        if (allBtn) allBtn.style.display = 'none';
        ov.querySelector('#pack-footer').innerHTML = `<b style="color:${MD.RARITY[bestRarity].color}">최고 등급: ${rarName(bestRarity)}</b>${bestRarity === 'primordial' ? ' ✦' : ''} · 중복 카드는 ✨별빛으로 자동 변환됩니다 · 카드를 다시 탭하면 크게 보기`;
      }
    }

    function close() {
      ov.classList.remove('show', 'primordial-open', 'craft-open'); ov.innerHTML = '';
      if (opts.onDone) opts.onDone();
    }
  };

  /* ---------------- ×10 뽑기 결과 오버레이 (v11) ----------------
     contents: [{id, isNew, starlight, rarity}], opts: {pack, title, times, onDone, onAgain}
     · 상위 등급 우선(태초 → 신화 → 전설 → 영웅급 → 희귀 → 일반)으로 정렬한 그리드 요약
     · 상단에 총 NEW 수 · 총 변환 ✨ 별빛 합계를 크게 표시
     · ✦ 태초가 있으면 기존 강림 배너/오로라 연출 + 맨 위 오로라 배너 강조
     · opts.onAgain 이 있으면 '한 번 더 ×10' 버튼 표시 */
  Packs.openBulk = function (contents, opts) {
    opts = opts || {};
    contents = contents || [];
    const pack = opts.pack || MD.PACK_BY_ID.normal;
    try { if (MD.Stats && MD.Stats.pack) MD.Stats.pack(contents.length, pack.id); } catch (e) { }
    const ov = document.getElementById('pack-overlay');
    const RANK = { primordial: 0, hero: 1, legend: 2, epic: 3, rare: 4, common: 5 };
    const rarName = r => MD.RARITY[r] ? MD.RARITY[r].name : '';
    const list = contents.map((c, i) => ({ c: c, i: i }))
      .sort((a, b) => ((RANK[a.c.rarity] == null ? 9 : RANK[a.c.rarity]) - (RANK[b.c.rarity] == null ? 9 : RANK[b.c.rarity]))
        || ((b.c.isNew ? 1 : 0) - (a.c.isNew ? 1 : 0)) || (a.i - b.i))
      .map(x => x.c);
    const newCount = contents.filter(c => c.isNew).length;
    const starSum = contents.reduce((n, c) => n + (Number(c.starlight) || 0), 0);
    const primCount = contents.filter(c => c.rarity === 'primordial').length;
    const hasPrim = primCount > 0;
    const bestRarity = ['primordial', 'hero', 'legend', 'epic', 'rare', 'common'].find(r => contents.some(c => c.rarity === r)) || 'common';
    const times = opts.times || Math.max(1, Math.round(contents.length / (pack.count || 5)));
    const title = opts.title || (pack.name + ' ×' + times + ' 뽑기 결과');
    const fmtN = n => { try { return Number(n).toLocaleString('ko-KR'); } catch (e) { return String(n); } };

    ov.innerHTML = `
      <div class="bulk-wrap" id="pack-bulk">
        <div class="bulk-head">
          ${hasPrim ? `<div class="bulk-prim-aurora" id="bulk-prim-banner">✦ 태초 초희귀 강림! ✦<span>PRIMORDIAL · CHASE CARD</span></div>` : ''}
          <div class="bulk-title">🎁 ${UI.esc(title)}</div>
          <div class="bulk-summary">
            <div class="bulk-stat new"><span class="bs-lbl">🆕 NEW!</span><b class="bs-num" id="bulk-new-count">${fmtN(newCount)}</b><span class="bs-unit">장</span></div>
            <div class="bulk-stat star"><span class="bs-lbl">✨ 변환 별빛</span><b class="bs-num" id="bulk-star-sum">+${fmtN(starSum)}</b></div>
          </div>
          <div class="bulk-sub">총 <b>${contents.length}장</b> · ${times}팩 개봉 · 등급 높은 순 정렬${hasPrim ? ` · <b style="color:#9fefff">✦ 태초 ${primCount}장</b>` : ''} · 최고 등급 <b style="color:${MD.RARITY[bestRarity].color}">${rarName(bestRarity)}</b> · <span class="bulk-tap-hint">👆 카드를 탭하면 크게 볼 수 있어요</span></div>
        </div>
        <div class="bulk-grid-wrap" id="bulk-grid-wrap">
          <div class="bulk-grid" id="bulk-grid">
            ${list.map((c, k) => `<div class="bulk-card r-${c.rarity}${c.rarity === 'primordial' ? ' prim' : ''}" data-id="${c.id}" data-rarity="${c.rarity}" data-new="${c.isNew ? 1 : 0}" style="animation-delay:${Math.min(k * 12, 420)}ms">
              ${UI.cardEl(c.id, { lv: 1, w: '64px', noText: true }).outerHTML}
              <span class="bulk-badge ${c.isNew ? 'new' : 'dup'}">${c.isNew ? 'NEW!' : '✨+' + fmtN(c.starlight || 0)}</span>
            </div>`).join('')}
          </div>
        </div>
        <div class="bulk-actions">
          ${opts.onAgain ? `<button class="btn lg" id="pack-bulk-again" type="button">🔁 한 번 더 ×10</button>` : ''}
          <button class="btn ${opts.onAgain ? 'ghost ' : ''}lg" id="pack-bulk-close" type="button">확인</button>
        </div>
      </div>`;

    ov.classList.add('show', 'bulk-open');
    ov.classList.remove('craft-open');
    ov.classList.toggle('primordial-open', hasPrim);
    AU.pack();

    /* v12: ×10 결과 그리드의 카드를 탭하면 확대 상세 팝업 (팩 결과 오버레이는 그대로 유지) */
    ov.querySelectorAll('.bulk-card').forEach(el => {
      el.onclick = () => {
        const cid = el.dataset.id;
        if (cid && MD.CARD[cid]) { AU.card(); UI.showCardDetail(cid, { curLv: 1 }); }
      };
    });

    /* 태초 강림 배너/오로라 · 신화 배너 (기존 단일 팩 강림 연출 그대로) */
    setTimeout(() => {
      const cx = innerWidth / 2, cy = innerHeight * 0.3;
      if (hasPrim) {
        FX.banner('✦ 태초 초희귀 강림!! ✦', 'PRIMORDIAL · CHASE CARD', 'aurora', 2600);
        FX.flash(cx, cy, '#fff7d8');
        FX.ring(cx, cy, '#9fefff', 560);
        FX.ring(cx, cy, '#ffe9a0', 420);
        FX.burst(cx, cy, { count: 60, color: ['#9fefff', '#fff3b0', '#ffd0f0', '#c8b3ff', '#ffffff'], speed: 10, size: 3.8, life: 1.4, shape: 'star', gravity: .02 });
        FX.shake(ov, 'screen-shake');
      } else if (bestRarity === 'hero') {
        FX.banner('MYTHIC!', '신화 등급 등장!', 'prism', 1300);
        FX.shake(ov, 'screen-shake');
      } else if (bestRarity === 'legend') {
        FX.burst(cx, cy, { count: 30, color: ['#ffd35e', '#fff', '#ffe27a'], speed: 7, size: 3.4, life: 1.0, shape: 'star', gravity: .03 });
      }
    }, 80);

    function close(runDone) {
      ov.classList.remove('show', 'primordial-open', 'craft-open', 'bulk-open');
      ov.innerHTML = '';
      if (runDone !== false && opts.onDone) opts.onDone();
    }
    const closeBtn = ov.querySelector('#pack-bulk-close');
    if (closeBtn) closeBtn.onclick = () => close();
    const againBtn = ov.querySelector('#pack-bulk-again');
    if (againBtn) againBtn.onclick = () => { close(false); if (opts.onAgain) opts.onAgain(); };
  };

  /* ---------------- 결과 오버레이 ---------------- */
  // opts: {win, title, sub, rewards:[{txt,cls, delay}], buttons:[{label, cls, onClick}], onMount}
  Packs.showResult = function (opts) {
    const ov = document.getElementById('result-overlay');
    ov.className = 'show ' + (opts.win ? 'win' : 'lose') + (opts.cardShow ? ' has-card-show' : '');
    const rewardsHtml = (opts.rewards || []).map((r, i) => `<div class="res-reward ${r.cls || ''}" style="animation-delay:${.25 + i * 0.12}s">${r.html || UI.esc(r.txt)}</div>`).join('');
    const buttonsHtml = (opts.buttons || []).map((b, i) => `<button class="btn ${b.cls || ''} lg" data-i="${i}">${UI.esc(b.label)}</button>`).join('');
    /* v13: 보스 한정 카드 획득 축하 배너 + 큰 카드 미리보기 */
    const bossBannerHtml = opts.bossBanner ? `<div class="res-boss-banner" id="res-boss-banner">👑 ${UI.esc(opts.bossBanner)}</div>` : '';
    const cardShowHtml = opts.cardShow ? `<div class="res-card-show" id="res-card-show">${opts.cardShow}</div>` : '';
    ov.innerHTML = `
      <div class="res-rays"></div>
      <div class="res-emblem" style="background-image:url('${MD.Art.url('assets/bg/emblem.webp')}')"></div>
      <h2 class="res-title">${UI.esc(opts.title || (opts.win ? 'VICTORY' : 'DEFEAT'))}</h2>
      <div class="res-sub">${UI.esc(opts.sub || '')}</div>
      ${bossBannerHtml}${cardShowHtml}
      <div class="res-rewards">${rewardsHtml}</div>
      <div class="res-actions">${buttonsHtml}</div>`;
    if (opts.cardShow) UI.bindTilt(ov);
    ov.querySelectorAll('.res-actions button').forEach(b => {
      b.onclick = () => {
        AU.click();
        /* v94: 결과 화면 버튼을 직접 누르면 예약된 GM 연속 자동 타이머를 즉시 취소 (사용자 개입 = 정지) */
        try { if (MD.Orig && MD.Orig.AutoContinue) MD.Orig.AutoContinue.cancel('manual'); } catch (e) { }
        const o = opts.buttons[+b.dataset.i]; Packs.hideResult(); if (o && o.onClick) o.onClick();
      };
    });
    if (opts.onMount) opts.onMount(ov);
    // celebration particles
    const cx = innerWidth / 2, cy = innerHeight * 0.4;
    if (opts.win) {
      FX.burst(cx, cy, { count: 34, color: ['#ffe27a', '#fff6c4', '#ffb347', '#ff8a5c'], speed: 9, size: 3.6, life: 1.3, shape: 'star', gravity: .06 });
      FX.ring(cx, cy, '#ffe27a', 420);
      if (opts.bossBanner) {
        FX.ring(cx, cy, '#ff4d6d', 520);
        FX.burst(cx, cy, { count: 46, color: ['#ff4d6d', '#f6c453', '#fff3b0', '#ffffff'], speed: 10, size: 3.8, life: 1.4, shape: 'star', gravity: .03 });
        FX.banner('👑 BOSS EXCLUSIVE!', '최고 난이도 보스 한정 카드 획득!', 'aurora', 2400);
        FX.shake(ov, 'screen-shake');
      }
      AU.win();
      try { if (AU.setBgm) AU.setBgm('victory'); } catch (e) { }
    } else {
      FX.burst(cx, cy, { count: 16, color: ['#9a6ad0', '#4a2a78', '#c9a8ff'], speed: 4, size: 3, life: 1.1, gravity: -.02 });
      AU.lose();
      try { if (AU.setBgm) AU.setBgm('lose'); } catch (e) { }
    }
  };
  Packs.hideResult = function () {
    const ov = document.getElementById('result-overlay');
    ov.className = ''; ov.innerHTML = '';
  };
  Packs.resultOpen = function () { return document.getElementById('result-overlay').classList.contains('show'); };
})(window.MD);
