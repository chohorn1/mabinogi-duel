/* ============================================================
   마비노기 듀얼: 에린 아레나 — v18 캐릭터 스킬 컷인 (BattleFX)
   · 공격 카드·주문 시전·등장 스킬 시: 카드 틀 없이 캐릭터 일러스트만으로
     화면을 가로지르는 대각선 풀폭(100vw) 스킬 컷인 배너 + 대형 스킬명 배너
   · 속성별 스킬 임팩트 Canvas 이펙트
       G 크로스 참격 + 불꽃 스파크 / M 번개 낙뢰 + 서리 크리스탈 /
       L 천상의 빛 기둥 + 황금 깃털 / D 쌍날 클로 + 어둠 파편 / N 덩굴·바람 칼날 + 잎사귀
     boss / primordial 등급은 진홍 금박 · 오로라 배너 + 오로라 팡파르 임팩트
   · v22: 절제·세련 튜닝 — 슬림 리본 배너 · 플래시/셰이크 절반 · 속성 이펙트 선/파티클 절제 · 0.60~0.80초 경쾌한 템포
   · 히트스톱 · 은은한 플래시 · 짧은 카메라 셰이크 → 방어 카드/영웅 밀려남 + 데미지 + 처치 파쇄
   · localStorage 'md_battle_scene' = '1'(ON, 기본) / '0'(OFF) · 전투 상단 pill · 프로필 스위치 동기화
   · 큐(queue)로 순서대로 재생, 연속 공격 자동 가속, 탭하면 진행 중+남은 컷인 일괄 스킵
   · 사운드(AU): 진입 whoosh → 차징 skillCharge → 임팩트 skillImpact(속성별) → 처치 shatter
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

  /* ---------------- 속성별 스킬 메타 ---------------- */
  const SKILLS = {
    G: { icon: '🔥', name: '불꽃 강타!', c1: '#ffe07a', c2: '#ff6a1e' },
    M: { icon: '⚡', name: '번개 일격!', c1: '#c6d4ff', c2: '#3f6fff' },
    L: { icon: '✨', name: '성스러운 심판!', c1: '#fff6c4', c2: '#ffc93d' },
    D: { icon: '🌑', name: '심연의 참격!', c1: '#e2b6ff', c2: '#6a1fc4' },
    N: { icon: '🌿', name: '대지의 분노!', c1: '#c2f8d2', c2: '#1f8a4c' }
  };
  const ATTR_FALLBACK = { G: '#ffe07a', M: '#b9c4ff', L: '#fff6c4', D: '#e2b6ff', N: '#b6f5c8' };

  function skillInfo(d) {
    const attr = (d && d.atkAttr && SKILLS[d.atkAttr]) ? d.atkAttr : 'G';
    const sk = SKILLS[attr];
    let rarity = d.atkRarity || '';
    if (!rarity && d.atkCardEl && d.atkCardEl.className) {
      const m = String(d.atkCardEl.className).match(/\br-([a-z]+)\b/);
      if (m) rarity = m[1];
    }
    if (!rarity) rarity = 'common';
    const royal = (rarity === 'boss' || rarity === 'primordial') ? rarity : '';
    let art = d.atkArt || '';
    if (!art && d.atkCardEl) {
      const img = d.atkCardEl.querySelector('.card-art img') || d.atkCardEl.querySelector('img');
      if (img) art = img.getAttribute('src') || '';
    }
    let skillText = sk.name;
    let tag = '';
    if (royal === 'boss') { skillText = '👑 ' + sk.name; tag = '👑 BOSS EXCLUSIVE SKILL'; }
    else if (royal === 'primordial') { skillText = '✦ 태초 · ' + sk.name; tag = '✦ PRIMORDIAL · AURORA ARTS'; }
    return { attr: attr, icon: sk.icon, name: sk.name, text: skillText, tag: tag, c1: sk.c1, c2: sk.c2, rarity: rarity, royal: royal, art: art };
  }

  /* ---------------- 풀스크린 대각선 스킬 컷인 HTML ---------------- */
  function cutinHTML(d, info) {
    const rcls = info.royal ? (' r-' + info.royal) : '';
    const artHtml = info.art
      ? `<img class="sk-char back" src="${esc(info.art)}" alt="" draggable="false"><img class="sk-char main" src="${esc(info.art)}" alt="${esc(d.atkName || '')}" draggable="false">`
      : `<div class="sk-char main noart">${esc(info.icon)}</div>`;
    return `<div class="sk-scene${rcls}" data-attr="${esc(info.attr)}" data-skill="${esc(info.name)}" data-rarity="${esc(info.rarity)}">` +
      `<div class="sk-speed"></div>` +
      `<div class="sk-band"><div class="sk-art">${artHtml}</div><div class="sk-tint"></div><div class="sk-sheen"></div><div class="sk-glint"></div></div>` +
      (info.tag ? `<div class="sk-royal-tag">${esc(info.tag)}</div>` : '') +
      `<div class="sk-name">` +
        `<div class="sk-cardname">${esc(d.atkName || '스킬')}</div>` +
        `<div class="sk-skillname"><span class="sk-ico">${esc(info.icon)}</span><span class="sk-txt">${esc(info.text)}</span></div>` +
      `</div>` +
      `<canvas class="sk-canvas"></canvas>` +
      `<div class="sk-flash"></div>` +
    `</div>`;
  }

  /* ---------------- 속성별 Canvas 스킬 임팩트 ---------------- */
  function drawArcSlash(ctx, cx, cy, r, ang, spread, width, color, alpha, glow) {
    if (alpha <= 0 || spread <= 0.01) return;
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(ang);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, r, -spread, spread);
    ctx.lineWidth = width; ctx.strokeStyle = color; ctx.globalAlpha = alpha;
    ctx.shadowColor = glow || color; ctx.shadowBlur = 15; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r, -spread * 0.92, spread * 0.92);
    ctx.lineWidth = Math.max(1.2, width * 0.2); ctx.strokeStyle = 'rgba(255,255,255,.82)'; ctx.shadowBlur = 6; ctx.stroke();
    ctx.restore();
  }

  function drawAttrFx(ctx, attr, W, H, cx, cy, p, E, fade, parts, bolts, isSpell) {
    const prog = Math.min(1, p / 0.3);
    const ease = 1 - Math.pow(1 - prog, 3);
    if (attr === 'G') {
      const w = 10 + 8 * ease;
      drawArcSlash(ctx, cx, cy, 140 + 80 * ease, -0.66, 0.98 * ease, w, 'rgba(255,207,77,.92)', fade, '#ff7a2a');
      drawArcSlash(ctx, cx, cy, 124 + 70 * ease, 0.82, 0.9 * ease, w * 0.8, 'rgba(255,243,176,.9)', fade * 0.95, '#ffb347');
      ctx.save(); ctx.globalAlpha = 0.3 * fade; ctx.strokeStyle = '#ff9a3d'; ctx.lineWidth = 4 * (1 - ease * 0.5);
      ctx.shadowColor = '#ff6a1e'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(cx, cy, 40 + 190 * ease, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      ctx.save();
      for (let i = 0; i < parts.length; i++) {
        const q = parts[i];
        const dist = (30 + 240 * q.sp) * ease;
        const x = cx + Math.cos(q.a) * dist, y = cy + Math.sin(q.a) * dist * 0.8 + 70 * p * p;
        const s = q.sz * (1 - p * 0.55);
        ctx.globalAlpha = fade * (0.4 + q.kind * 0.42);
        ctx.fillStyle = q.kind > 0.5 ? '#fff3b0' : '#ff8a2a';
        ctx.shadowColor = '#ff7a2a'; ctx.shadowBlur = 7;
        ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, s), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else if (attr === 'M') {
      for (let bi = 0; bi < bolts.length; bi++) {
        const pts = bolts[bi]; if (!pts || pts.length < 2) continue;
        const flick = 0.55 + 0.45 * Math.abs(Math.sin(p * 26 + bi * 1.7));
        ctx.save();
        ctx.globalAlpha = fade * flick;
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) { if (i) ctx.lineTo(pts[i][0], pts[i][1]); else ctx.moveTo(pts[i][0], pts[i][1]); }
        ctx.strokeStyle = 'rgba(120,160,255,.9)';
        ctx.lineWidth = 5 * (1 - p * 0.3) * (bi === 0 ? 1.2 : 0.8);
        ctx.shadowColor = '#7fa8ff'; ctx.shadowBlur = 14; ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8 * (1 - p * 0.25) * (bi === 0 ? 1.12 : 0.8);
        ctx.shadowBlur = 6; ctx.stroke();
        ctx.restore();
      }
      ctx.save(); ctx.globalAlpha = 0.4 * fade; ctx.strokeStyle = '#cfe2ff'; ctx.lineWidth = 1.8;
      ctx.shadowColor = '#5b8cff'; ctx.shadowBlur = 9;
      ctx.beginPath(); ctx.arc(cx, cy, 30 + 170 * ease, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      ctx.save();
      for (let i = 0; i < parts.length; i++) {
        const q = parts[i];
        const dist = (20 + 230 * q.sp) * ease;
        const x = cx + Math.cos(q.a) * dist, y = cy + Math.sin(q.a) * dist * 0.85;
        const s = q.sz * 1.5 * (1 - p * 0.5);
        ctx.save(); ctx.translate(x, y); ctx.rotate(q.a + q.rot + p * 3);
        ctx.globalAlpha = fade * (0.42 + q.kind * 0.4);
        ctx.fillStyle = q.kind > 0.5 ? '#dff0ff' : '#7fb0ff';
        ctx.shadowColor = '#4a7bff'; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.moveTo(0, -s * 1.6); ctx.lineTo(s * 0.75, 0); ctx.lineTo(0, s * 1.6); ctx.lineTo(-s * 0.75, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    } else if (attr === 'L') {
      ctx.save();
      const bw = 22 + 40 * ease;
      const gr = ctx.createLinearGradient(cx - bw, 0, cx + bw, 0);
      gr.addColorStop(0, 'rgba(255,240,180,0)'); gr.addColorStop(0.3, 'rgba(255,216,110,.28)');
      gr.addColorStop(0.5, 'rgba(255,252,232,.5)'); gr.addColorStop(0.7, 'rgba(255,216,110,.28)'); gr.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.globalAlpha = (0.46 + 0.22 * (1 - p)) * fade;
      ctx.fillStyle = gr; ctx.shadowColor = '#ffe08a'; ctx.shadowBlur = 14;
      ctx.fillRect(cx - bw, 0, bw * 2, cy + 34);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.24 * fade) + ')';
      ctx.fillRect(cx - bw * 0.11, 0, bw * 0.22, cy + 22);
      ctx.restore();
      for (let i = 0; i < 2; i++) {
        ctx.save(); ctx.globalAlpha = fade * (0.4 - i * 0.14); ctx.strokeStyle = i === 1 ? '#ffffff' : '#ffd35e';
        ctx.lineWidth = 3 - i * 0.9; ctx.shadowColor = '#ffd35e'; ctx.shadowBlur = 11;
        ctx.beginPath(); ctx.arc(cx, cy, 34 + i * 40 + 160 * ease, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
      ctx.save();
      for (let i = 0; i < parts.length; i++) {
        const q = parts[i];
        const dist = (40 + 245 * q.sp) * ease;
        const x = cx + Math.cos(q.a) * dist * 0.9;
        const y = cy + Math.sin(q.a) * dist * 0.5 - 40 * q.d + 120 * p * p * q.d;
        const s = q.sz * 1.7;
        ctx.save(); ctx.translate(x, y); ctx.rotate(q.a + p * 2.4 + q.rot);
        ctx.globalAlpha = fade * (0.4 + q.kind * 0.4);
        ctx.fillStyle = q.kind > 0.5 ? '#fffbe6' : '#ffd35e';
        ctx.shadowColor = '#ffd35e'; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.ellipse(0, 0, s * 1.9, s * 0.62, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    } else if (attr === 'D') {
      for (let i = 0; i < 3; i++) {
        const off = (i - 1);
        drawArcSlash(ctx, cx + off * 26, cy, 130 + 64 * ease + i * 8, -0.58 + i * 0.12, 0.9 * ease,
          11 + 4 * ease, i === 1 ? 'rgba(255,93,122,.92)' : 'rgba(181,107,255,.92)', fade * (0.7 + i * 0.14), i === 1 ? '#ff2d5a' : '#8a3cff');
      }
      ctx.save(); ctx.globalAlpha = 0.3 * fade; ctx.strokeStyle = '#7a2fd1'; ctx.lineWidth = 5.5;
      ctx.shadowColor = '#7a2fd1'; ctx.shadowBlur = 15; ctx.beginPath(); ctx.arc(cx, cy, 40 + 200 * ease, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      ctx.save();
      for (let i = 0; i < parts.length; i++) {
        const q = parts[i];
        const dist = (20 + 235 * q.sp) * ease;
        const x = cx + Math.cos(q.a) * dist, y = cy + Math.sin(q.a) * dist * 0.85 + 50 * p * p;
        const s = q.sz * 1.4 * (1 - p * 0.4);
        ctx.save(); ctx.translate(x, y); ctx.rotate(q.rot + p * 5);
        ctx.globalAlpha = fade * (0.42 + q.kind * 0.4);
        ctx.fillStyle = q.kind > 0.5 ? '#ff9ab0' : '#9b5cff';
        ctx.shadowColor = '#7a2fd1'; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.moveTo(0, -s * 1.5); ctx.lineTo(s, s); ctx.lineTo(-s * 0.8, s * 0.7); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    } else if (attr === 'N') {
      drawArcSlash(ctx, cx, cy, 134 + 70 * ease, -0.42, 0.92 * ease, 10 + 4 * ease, 'rgba(125,240,164,.92)', fade, '#2c9d5c');
      drawArcSlash(ctx, cx, cy, 120 + 58 * ease, 0.52, 0.86 * ease, 8 + 3 * ease, 'rgba(214,255,217,.9)', fade * 0.92, '#7df0a4');
      ctx.save(); ctx.globalAlpha = 0.28 * fade; ctx.strokeStyle = '#a5f5c0'; ctx.lineWidth = 2.4;
      ctx.shadowColor = '#2c9d5c'; ctx.shadowBlur = 9;
      for (let i = 0; i < 3; i++) {
        const yy = cy - 104 + i * 78 + Math.sin(p * 6 + i) * 8;
        const xx = cx - 170 + ((p * 240 + i * 40) % 340);
        ctx.beginPath(); ctx.moveTo(xx - 60, yy - 16); ctx.lineTo(xx + 40, yy + 12); ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      for (let i = 0; i < parts.length; i++) {
        const q = parts[i];
        const dist = (30 + 235 * q.sp) * ease;
        const x = cx + Math.cos(q.a + p * 0.9) * dist, y = cy + Math.sin(q.a + p * 0.9) * dist * 0.8 + 30 * p;
        const s = q.sz * 1.6;
        ctx.save(); ctx.translate(x, y); ctx.rotate(q.a + q.rot + p * 6 * (q.kind > .5 ? 1 : -1));
        ctx.globalAlpha = fade * (0.42 + q.kind * 0.4);
        ctx.fillStyle = q.kind > 0.5 ? '#e6ffe8' : '#5fe08d';
        ctx.shadowColor = '#2c9d5c'; ctx.shadowBlur = 7;
        ctx.beginPath(); ctx.ellipse(0, 0, s * 1.8, s * 0.72, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    } else {
      ctx.save(); ctx.globalAlpha = 0.42 * fade; ctx.strokeStyle = ATTR_FALLBACK[attr] || '#fff'; ctx.lineWidth = 3.4;
      ctx.shadowColor = ATTR_FALLBACK[attr] || '#fff'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(cx, cy, 30 + 170 * ease, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    /* 공통 중앙 은은한 화이트 코어 (v22: 과한 번쩍임 없이 50% 이상 완화) */
    ctx.save();
    const coreFade = Math.max(0, 1 - p * 2.3);
    const fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 150 + 80 * ease);
    fg.addColorStop(0, 'rgba(255,255,255,' + (0.28 * fade * coreFade) + ')');
    fg.addColorStop(0.4, 'rgba(255,255,255,' + (0.085 * fade * coreFade) + ')');
    fg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fg; ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(cx, cy, 200 + 46 * ease, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function startCanvasFx(cv, attr, opts) {
    if (!cv || !cv.getContext) return null;
    let ctx = null;
    try { ctx = cv.getContext('2d'); } catch (e) { return null; }
    if (!ctx) return null;
    opts = opts || {};
    const DPR = Math.min(1.25, window.devicePixelRatio || 1);  /* v22: 은은한 광택 위주라 1.25 로도 매끄럽고 프레임 부하 절감 */
    const W = window.innerWidth, H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const cx = opts.cx != null ? opts.cx : W / 2, cy = opts.cy != null ? opts.cy : H * 0.46;
    const dur = opts.dur || 620;
    const t0 = performance.now();
    let seed = 20261220 + (attr || 'G').charCodeAt(0) * 97 + (opts.rarity === 'primordial' ? 7 : opts.rarity === 'boss' ? 13 : 0);
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    const parts = [];
    for (let i = 0; i < 18; i++) {
      parts.push({ a: rnd() * Math.PI * 2, sp: (0.35 + rnd() * 0.85), sz: (1.5 + rnd() * 3.2), rot: rnd() * 6.28, d: rnd(), kind: rnd() });
    }
    const bolts = [];
    if (attr === 'M') {
      for (let b = 0; b < 3; b++) {
        const pts = [];
        let x = cx + (rnd() - 0.5) * W * 0.55, y = -30;
        const tx = cx + (b - 1) * 46 + (rnd() - .5) * 30, ty = cy + (rnd() - .5) * 40;
        const segs = 9;
        for (let i = 0; i <= segs; i++) {
          const tt = i / segs;
          pts.push([x + (tx - x) * tt + (i === 0 || i === segs ? 0 : (rnd() - .5) * 70), y + (ty - y) * tt]);
        }
        bolts.push(pts);
      }
    }
    let stopped = false, raf = 0;
    function draw(now) {
      if (stopped) return;
      const tm = now - t0;
      const p = Math.max(0, Math.min(1, tm / dur));
      const fade = p < 0.55 ? 1 : Math.max(0, 1 - (p - 0.55) / 0.45);
      const E = 1 - Math.pow(1 - Math.min(1, p / 0.26), 3);
      try {
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        drawAttrFx(ctx, attr, W, H, cx, cy, p, E, fade, parts, bolts, !!opts.spell);
        ctx.restore();
      } catch (e) { }
      if (p < 1) raf = requestAnimationFrame(draw);
      else { try { ctx.clearRect(0, 0, W, H); } catch (e) { } }
    }
    raf = requestAnimationFrame(draw);
    return {
      stop: function () {
        stopped = true; if (raf) cancelAnimationFrame(raf);
        try { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H); } catch (e) { }
      }
    };
  }

  /* ---------------- 기존 대결 구도(공격자 카드 ↔ 방어 카드/영웅) ---------------- */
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
      const kind = d.spell ? 'spell' : (d.enter ? 'enter' : 'attack');
      const info = skillInfo(d);
      const fast = !!d.fast || queue.length > 0;
      /* v22: 경쾌한 템포 — 일반 0.60~0.62초 · 보스/태초 0.72~0.73초 · 연속 가속 0.44~0.46초 */
      const kindBase = 620;   /* 공격·주문·등장 공통 기본 템포 */
      const totalBase = info.royal ? Math.max(720, Math.round(kindBase * 1.18)) : kindBase;
      const total = fast ? Math.round(totalBase * (info.royal ? 0.6 : 0.72)) : totalBase;
      const k = total / totalBase;
      const tLunge = Math.round((kind === 'attack' ? 120 : 70) * k);
      const tImpact = Math.round((kind === 'attack' ? 340 : kind === 'spell' ? 350 : 290) * k);
      const tOut = Math.round(110 * k);
      const hpMs = Math.round(240 * k);
      const timers = [];
      let raf = 0, done = false;
      const later = function (fn, ms) { timers.push(setTimeout(fn, ms)); };

      const FX = MD.FX || {};
      const AU = MD.Audio || {};
      const attr = info.attr;
      const col = (MD.ATTRS && MD.ATTRS[attr] && MD.ATTRS[attr].color) || info.c1 || '#ffd35e';

      const root = document.createElement('div');
      root.id = 'battle-scene';
      root.className = 'bs-root bs-init bs-cutin bs-' + kind +
        (fast ? ' fast' : '') +
        (kind === 'attack' && d.kill ? ' is-kill' : '') +
        (kind === 'attack' && d.tgtSide === 'hero' ? ' is-hero' : '') +
        (info.royal ? ' is-royal r-' + info.royal : '');
      root.style.setProperty('--sc1', info.c1);
      root.style.setProperty('--sc2', info.c2);
      root.setAttribute('data-attr', attr);
      root.setAttribute('data-skill', info.text);
      root.setAttribute('data-rarity', info.rarity);
      if (kind === 'attack') root.innerHTML = cutinHTML(d, info) + sideHTML(d);
      else root.innerHTML = cutinHTML(d, info) + `<div class="bs-backdrop"></div><div class="bs-rays"></div>` + (kind === 'enter' ? '' : `<div class="bs-waves"></div>`) + `<div class="bs-skip">탭하여 건너뛰기</div>`;
      document.body.appendChild(root);

      let canvasFx = null;
      const finish = function (result) {
        if (done) return; done = true;
        timers.forEach(clearTimeout);
        if (raf) cancelAnimationFrame(raf);
        if (canvasFx) { try { canvasFx.stop(); } catch (e) { } canvasFx = null; }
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

      /* 0) 컷인 진입 — whoosh */
      try { if (AU.whoosh) AU.whoosh(); } catch (e) { }

      /* 1) 등장 → 2) 돌진/차징 */
      void root.offsetWidth;
      root.classList.remove('bs-init');
      later(function () {
        if (done) return;
        root.classList.add('bs-lunge');
        if (kind === 'attack') { try { if (AU.whoosh) AU.whoosh(); } catch (e) { } }
        try { if (AU.skillCharge) AU.skillCharge(attr, info.royal); } catch (e) { }
      }, tLunge);

      /* 3) 임팩트 — 속성별 Canvas 스킬 이펙트 + 충돌/참격 + 히트스톱 + 강한 셰이크 */
      later(function () {
        if (done) return;
        root.classList.add('bs-impact');
        const W = innerWidth, H = innerHeight;
        let ix = W / 2, iy = H * 0.46;
        try {
          const atkSide = root.querySelector('.bs-atk'), defSide = root.querySelector('.bs-def');
          if (atkSide && defSide) {
            const ar = atkSide.getBoundingClientRect(), dr = defSide.getBoundingClientRect();
            ix = (ar.right + dr.left) / 2 || W / 2;
            iy = ((ar.top + ar.bottom) / 2 + (dr.top + dr.bottom) / 2) / 2 - 4;
          }
        } catch (e) { }
        /* Canvas 속성 스킬 이펙트 */
        try {
          const cv = root.querySelector('.sk-canvas');
          if (cv) canvasFx = startCanvasFx(cv, attr, { rarity: info.rarity, kind: kind, cx: W / 2, cy: H * 0.45, dur: Math.max(170, Math.min(fast ? 250 : 340, total - tImpact + 40)) });
        } catch (e) { }
        if (kind === 'attack') {
          /* v25: 공격자 무기 계열 자동 판별 + 관통/방어 막힘 정보 */
          const weapon = d.weapon || BF.weaponType(d.atkName || '');
          const wpPierce = !!d.pierce;
          const wpBlock = d.blocked ? (d.blockTier || 'full') : (d.blockTier || '');
          const weaponSfx = (weapon === 'slash' || weapon === 'claws' || weapon === 'arrow');
          /* 화이트/컬러 플래시는 .sk-flash + Canvas 코어가 담당(과도한 이중 섬광 방지) */
          if (FX.ring) { FX.ring(ix, iy, col, 190); FX.ring(ix, iy, 'rgba(255,255,255,.85)', 105); }
          if (FX.slash) { FX.slash(ix - 70, iy - 50, ix + 70, iy + 50, col); }
          if (FX.burst) {
            FX.burst(ix, iy, { count: 15, color: [col, '#ffffff', info.c1], speed: 7.2, size: 2.6, life: .52, shape: 'spark' });
            FX.burst(ix, iy, { count: 5, color: [col, '#fff6c4'], speed: 3.8, size: 2.1, life: .42, shape: 'star', gravity: -.02 });
          }
          if (d.tgtSide === 'hero') {
            if (FX.vignette) FX.vignette('#ff2d3d', true);
            if (FX.hitstop) FX.hitstop(42);
            if (FX.shake) FX.shake(screenEl(), 'screen-shake strong', 240);
          } else {
            if (FX.hitstop) FX.hitstop(38);
            if (FX.shake) FX.shake(screenEl(), 'screen-shake strong', 220);
          }
          /* v18 사운드: 속성별 스킬 임팩트(클래시/영웅 직타 + 속성 레이어 + 보스·태초 오로라)
             v25: 무기별 전용 타격음(sfxSlash/sfxArrowHit/sfxPierce/sfxBlock)이 대신 나므로 기본 clash 는 끈다 */
          if (AU.skillImpact) { try { AU.skillImpact(attr, { hero: d.tgtSide === 'hero', royal: info.royal || null, quiet: weaponSfx }); } catch (e) { } }
          else if (d.tgtSide === 'hero') { if (AU.heroHit) { try { AU.heroHit(); } catch (e) { } } }
          else { if (AU.clash) { try { AU.clash(); } catch (e) { } } }
          /* v25: 무기별 타격 이펙트(칼질 참격 · 화살 꽂힘 · 관통 · 방어 튕김) + 전용 사운드 */
          try {
            const atkFrame = root.querySelector('.bs-atk .bs-card-frame');
            const defFrame = root.querySelector('.bs-def .bs-card-frame') || root.querySelector('.bs-def');
            BF.attackFx({ from: atkFrame || { x: ix - 80, y: iy }, to: defFrame || { x: ix + 80, y: iy }, weapon: weapon, pierce: wpPierce, block: wpBlock, color: col, kill: d.kill, maxDur: Math.max(220, total - tImpact + 30) });
            BF.hitSound(weapon, { pierce: wpPierce, block: !!wpBlock, kill: d.kill });
          } catch (e) { }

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
        } else {
          /* 주문/등장 컷인 임팩트 */
          if (FX.flash) FX.flash(ix, iy, col);
          if (FX.ring) { FX.ring(ix, iy, col, 200); FX.ring(ix, iy, 'rgba(255,255,255,.85)', 110); }
          if (FX.pillar) FX.pillar(ix, iy, col, Math.min(H * 0.44, 300));
          if (FX.burst) FX.burst(ix, iy, { count: 13, color: [col, '#ffffff', info.c1], speed: 6.2, size: 2.4, life: .55, shape: 'star', gravity: -.02 });
          if (FX.hitstop) FX.hitstop(38);
          if (FX.shake) FX.shake(screenEl(), 'screen-shake strong', 220);
          if (kind === 'spell') {
            root.classList.add('bs-impact');
            if (AU.skillImpact) { try { AU.skillImpact(attr, { spell: true, royal: info.royal || null }); } catch (e) { } }
            else if (AU.spell) { try { AU.spell(attr); } catch (e) { } }
          } else {
            if (AU.summon) { try { AU.summon(); } catch (e) { } }
          }
        }
      }, tImpact);

      /* 4) 처치 시 산산조각 + 페이드 */
      if (kind === 'attack' && d.kill) {
        later(function () {
          if (done) return;
          root.classList.add('bs-die');
          try {
            const defFrame = root.querySelector('.bs-def .bs-card-frame');
            const r = defFrame.getBoundingClientRect();
            const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
            if (FX.deathBurst) FX.deathBurst(cx, cy, col);
            if (FX.flash) FX.flash(cx, cy, '#ffffff');
            if (FX.floatNum) FX.floatNum(cx, cy - 10, '처치!', 'buff big');
            if (AU.shatter) { try { AU.shatter(); } catch (e) { } }
          } catch (e) { }
        }, tImpact + Math.round(120 * k));
      }

      /* 5) 페이드 아웃 후 종료 */
      later(function () { if (!done) root.classList.add('bs-out'); }, total - tOut);
      later(function () { finish('played'); }, total);
    });
  }


  /* ============================================================
     v25: 무기 계열 판별 · 타격 이펙트/사운드 · 체인라이트닝 · 처치 이펙트
     ============================================================ */
  BF.version = 'v28';
  BF.stats = { chainLightning: 0, attackFx: 0, slash: 0, arrow: 0, pierce: 0, block: 0, koEffect: 0, koPreview: 0, dormammu: 0, threeHeroes: 0, dormammuRevive: 0 };
  BF.last = { weapon: [], ko: [], chain: null, dormammu: null, threeHeroes: null, dormammuRevive: null };   /* 검증용 최근 기록 */

  const WEAPON_RULES = [
    { type: 'arrow', re: /궁수|아처|사냥꾼|저격|활|화살|archer|hunter|sniper|bowman/i },
    { type: 'magic', re: /마법사|마도사|학자|마녀|사제|대주교|탑주|현자|수련생|치유사|드루이드|화신|여신|마도서|mage|scholar|witch|priest|cleric|acolyte|druid|archmage/i },
    { type: 'claws', re: /늑대|야수|드래곤|흑룡|용왕|거미|트렌트|구울|해골|망령|사신|골렘|거인|뱀파이어|고블린|식시귀|괴수|괴물|사자|호랑이|곰|wolf|dragon|spider|trent|ghoul|skeleton|wraith|reaper|golem|giant|vampire|goblin|lion/i },
    { type: 'slash', re: /전사|기사|검|용병|도적|암살자|대장|지휘관|군주|왕|여왕|발키리|수호자|천사|장군|기사단장|warrior|knight|sword|blade|assassin|paladin|crusader|valkyrie/i }
  ];
  /* 카드(또는 id·이름 문자열·DOM 요소) → 무기 계열: slash(근접 칼질) | arrow(활·화살) | magic(마법) | claws(야수 발톱) */
  BF.weaponType = function (card) {
    let id = '', name = '', type = '';
    if (card == null) return 'slash';
    if (typeof card === 'string') {
      const def = (MD.CARD && MD.CARD[card]) || null;
      if (def) return BF.weaponType(def);
      id = card; name = card;
    } else if (card.getAttribute || card.dataset) {
      id = (card.dataset && card.dataset.id) || (card.getAttribute ? (card.getAttribute('data-id') || '') : '');
      name = (card.dataset && card.dataset.name) || (card.getAttribute ? (card.getAttribute('data-name') || '') : '');
      const def = (id && MD.CARD && MD.CARD[id]) || null;
      if (def) return BF.weaponType(def);
      if (!name && card.querySelector) { const nm = card.querySelector('.card-name, .cn'); if (nm) name = nm.textContent || ''; }
    } else {
      id = card.id || card.cid || '';
      name = card.name || '';
      type = card.type || '';
      if (!name && id && MD.CARD && MD.CARD[id]) name = MD.CARD[id].name;
    }
    if (type === 'spell') return 'magic';
    const hay = String(name || '');
    const low = String(id || '').toLowerCase();
    for (let i = 0; i < WEAPON_RULES.length; i++) { if (WEAPON_RULES[i].re.test(hay)) return WEAPON_RULES[i].type; }
    for (let i = 0; i < WEAPON_RULES.length; i++) { if (WEAPON_RULES[i].re.test(low)) return WEAPON_RULES[i].type; }
    return 'slash';
  };
  MD.weaponType = BF.weaponType;
  BF.WEAPON_TYPES = ['slash', 'arrow', 'magic', 'claws'];

  /* ---------------- v25 공용: 전체 화면 오버레이 Canvas ---------------- */
  function makeOverlay(cls, z) {
    const cv = document.createElement('canvas');
    cv.className = 'fx-v25-canvas ' + (cls || '');
    cv.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:' + (z || 276) + ';';
    const DPR = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    document.body.appendChild(cv);
    let ctx = null; try { ctx = cv.getContext('2d'); } catch (e) { ctx = null; }
    if (!ctx) { try { cv.remove(); } catch (e) { } return null; }
    return { cv: cv, ctx: ctx, W: W, H: H, DPR: DPR, alive: true, remove: function () { if (!this.alive) return; this.alive = false; try { cv.remove(); } catch (e) { } } };
  }
  function ptOf(t) {
    if (!t) return { x: window.innerWidth / 2, y: window.innerHeight * 0.45 };
    if (typeof t.x === 'number' && typeof t.y === 'number' && !t.getBoundingClientRect) return { x: t.x, y: t.y };
    if (t.getBoundingClientRect) { const r = t.getBoundingClientRect(); if (r.width || r.height) return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    return { x: window.innerWidth / 2, y: window.innerHeight * 0.45 };
  }
  function rectOfEl(t) {
    if (t && t.getBoundingClientRect) { const r = t.getBoundingClientRect(); if (r.width || r.height) return r; }
    const p = ptOf(t); return { left: p.x - 30, top: p.y - 42, width: 60, height: 84, right: p.x + 30, bottom: p.y + 42 };
  }
  function zigzag(ctx, x1, y1, x2, y2, segs, jitter) {
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    ctx.beginPath(); ctx.moveTo(x1, y1);
    for (let i = 1; i < segs; i++) {
      const t = i / segs, j = (Math.random() - 0.5) * 2 * jitter * Math.sin(Math.PI * t);
      ctx.lineTo(x1 + dx * t + nx * j, y1 + dy * t + ny * j);
    }
    ctx.lineTo(x2, y2);
  }

  /* ---------------- ⚡ 체인라이트닝 전용 Canvas 이펙트 ----------------
     targets: 대상(카드/레인 요소 또는 {x,y}) 배열 — 지정한 순서대로 약 85~110ms 간격으로
     상단 낙뢰 볼트 + 이전 카드→이 카드로 이어지는 지그재그 전기 아크 + 스파크 파편 + 짧은 잔광을 그린다. */
  BF.chainLightning = function (targets, mode, opts) {
    opts = opts || {};
    const pts = (targets || []).map(ptOf);
    if (!pts.length) return null;
    BF.stats.chainLightning++;
    BF.last.chain = { mode: mode || 'ltr', n: pts.length, at: Date.now() };
    const ov = makeOverlay('fx-chain', 276);
    if (!ov) return null;
    ov.cv.setAttribute('data-fx', 'chainLightning');
    ov.cv.setAttribute('data-mode', mode || 'ltr');
    ov.cv.setAttribute('data-targets', String(pts.length));
    const step = (opts.step >= 85 && opts.step <= 110) ? opts.step : (95 + Math.floor(Math.random() * 13) - 6);   /* 89~101ms */
    const n = pts.length;
    const arcs = [], sparks = [], rings = [];
    const t0 = performance.now();
    const dur = step * (n - 1) + 900;
    let stopped = false, raf = 0;
    function stop() {
      if (stopped) return; stopped = true;
      if (raf) cancelAnimationFrame(raf);
      ov.remove();
    }
    for (let i = 0; i < n; i++) {
      (function (idx) {
        setTimeout(function () {
          if (stopped || !ov.alive) return;
          const p = pts[idx], born = performance.now();
          /* ① 상단 낙뢰 볼트 (하늘 → 카드) */
          arcs.push({ x1: p.x + (Math.random() - 0.5) * 46, y1: -12, x2: p.x, y2: p.y, born: born, life: 540, w: idx === 0 ? 5.8 : 4.0, kind: 'sky' });
          /* ② 이전 카드 → 이 카드로 이어지는 전기 아크 */
          if (idx > 0) arcs.push({ x1: pts[idx - 1].x, y1: pts[idx - 1].y, x2: p.x, y2: p.y, born: born, life: 500, w: 5.0, kind: 'chain' });
          /* 짧은 잔광 링 */
          rings.push({ x: p.x, y: p.y, born: born, life: 520, r0: 12, r1: 98, col: idx === 0 ? '#dfe9ff' : '#9fb8ff' });
          rings.push({ x: p.x, y: p.y, born: born, life: 360, r0: 6, r1: 56, col: '#ffffff' });
          /* 스파크 파편 */
          for (let k = 0; k < 16; k++) {
            const a = Math.random() * Math.PI * 2, sp = 1.4 + Math.random() * 5.2;
            sparks.push({ x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.8, born: born, life: 360 + Math.random() * 320, sz: 1.4 + Math.random() * 2.4, col: Math.random() < 0.45 ? '#ffffff' : (Math.random() < 0.5 ? '#9fb8ff' : '#6f8cff') });
          }
          if (typeof opts.onStep === 'function') { try { opts.onStep(idx, n); } catch (e) { } }
        }, idx * step);
      })(i);
    }
    function draw(now) {
      if (stopped || !ov.alive) return;
      const tm = now - t0, ctx = ov.ctx;
      ctx.setTransform(ov.DPR, 0, 0, ov.DPR, 0, 0);
      ctx.clearRect(0, 0, ov.W, ov.H);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i], age = now - r.born;
        if (age < 0) continue;
        if (age > r.life) { rings.splice(i, 1); continue; }
        const q = age / r.life, rr = r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - q, 2));
        ctx.globalAlpha = (1 - q) * 0.75;
        ctx.strokeStyle = r.col; ctx.lineWidth = 2.6 * (1 - q * 0.6);
        ctx.shadowColor = r.col; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.arc(r.x, r.y, rr, 0, Math.PI * 2); ctx.stroke();
      }
      for (let i = arcs.length - 1; i >= 0; i--) {
        const a = arcs[i], age = now - a.born;
        if (age < 0) continue;
        if (age > a.life) { arcs.splice(i, 1); continue; }
        const q = age / a.life;
        const flick = (0.62 + 0.38 * Math.abs(Math.sin(now * 0.045 + i * 1.9))) * (1 - q * 0.55);
        const jag = a.kind === 'sky' ? 26 : 18;
        ctx.globalAlpha = flick;
        ctx.strokeStyle = a.kind === 'sky' ? 'rgba(150,180,255,.95)' : 'rgba(120,160,255,.92)';
        ctx.lineWidth = a.w * (1 - q * 0.35);
        ctx.shadowColor = '#6f8cff'; ctx.shadowBlur = 18;
        zigzag(ctx, a.x1, a.y1, a.x2, a.y2, 8, jag); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.1, a.w * 0.32) * (1 - q * 0.3);
        ctx.shadowColor = '#cfe2ff'; ctx.shadowBlur = 7;
        zigzag(ctx, a.x1, a.y1, a.x2, a.y2, 8, jag * 0.8); ctx.stroke();
        if (a.kind === 'chain') {
          const mx = (a.x1 + a.x2) / 2 + (Math.random() - 0.5) * 16, my = (a.y1 + a.y2) / 2 + (Math.random() - 0.5) * 16;
          ctx.globalAlpha = flick * 0.6; ctx.strokeStyle = '#bcd0ff'; ctx.lineWidth = Math.max(1, a.w * 0.22);
          zigzag(ctx, mx, my, mx + (Math.random() - 0.5) * 60, my + (Math.random() - 0.5) * 60, 4, 10); ctx.stroke();
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i], age = now - s.born;
        if (age < 0) continue;
        if (age > s.life) { sparks.splice(i, 1); continue; }
        const q = age / s.life;
        s.x += s.vx; s.y += s.vy; s.vx *= 0.94; s.vy = s.vy * 0.94 + 0.1;
        ctx.globalAlpha = (1 - q) * 0.95;
        ctx.fillStyle = s.col; ctx.shadowColor = s.col; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(s.x, s.y, Math.max(0.5, s.sz * (1 - q * 0.5)), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      if (tm < dur) raf = requestAnimationFrame(draw);
      else stop();
    }
    raf = requestAnimationFrame(draw);
    setTimeout(function () { if (!stopped) stop(); }, dur + 200);
    return { stop: stop, duration: dur, step: step, targets: n, canvas: ov.cv };
  };

  /* ---------------- ⚔️🏹 무기별 타격 이펙트 (칼질 참격 · 화살 꽂힘 · 관통 · 방어 튕김) ---------------- */
  BF.attackFx = function (opts) {
    opts = opts || {};
    const weapon = opts.weapon || 'slash';
    const blockTier = opts.block || '';
    const pierce = !!opts.pierce;
    const fr = rectOfEl(opts.from), tr = rectOfEl(opts.to);
    const from = { x: fr.left + fr.width / 2, y: fr.top + fr.height / 2 };
    const to = { x: tr.left + tr.width / 2, y: tr.top + tr.height / 2 };
    const col = opts.color || '#ffd35e';
    BF.stats.attackFx++;
    if (weapon === 'arrow') { BF.stats.arrow++; BF.last.weapon.push('arrow'); }
    else if (weapon === 'slash' || weapon === 'claws') { BF.stats.slash++; BF.last.weapon.push(weapon); }
    if (pierce) BF.stats.pierce++;
    if (blockTier) BF.stats.block++;
    if (BF.last.weapon.length > 40) BF.last.weapon = BF.last.weapon.slice(-20);
    const ov = makeOverlay('fx-attack', 276);
    if (!ov) return null;
    ov.cv.setAttribute('data-fx', 'attack');
    ov.cv.setAttribute('data-weapon', weapon);
    ov.cv.setAttribute('data-pierce', pierce ? '1' : '0');
    ov.cv.setAttribute('data-block', blockTier || '0');
    const dur0 = Math.max(weapon === 'arrow' ? 700 : 560, blockTier ? 560 : 0);
    const dur = (opts.maxDur != null) ? Math.min(dur0, Math.max(180, opts.maxDur)) : dur0;
    const t0 = performance.now();
    const ang = Math.atan2(to.y - from.y, to.x - from.x);
    const cardW = Math.max(70, Math.min(130, tr.width * 0.92));
    const sparks = [];
    for (let i = 0; i < 16; i++) {
      const a = ang + Math.PI + (Math.random() - 0.5) * 2.2;
      const sp = 1.5 + Math.random() * 4.6;
      sparks.push({ x: to.x + (Math.random() - 0.5) * 24, y: to.y + (Math.random() - 0.5) * 28, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.6, life: 240 + Math.random() * 260, sz: 1.3 + Math.random() * 2.2, col: blockTier ? (Math.random() < 0.5 ? '#ffffff' : '#ffe9a8') : (Math.random() < 0.4 ? '#ffffff' : col) });
    }
    let stopped = false, raf = 0;
    function finish() { if (stopped) return; stopped = true; if (raf) cancelAnimationFrame(raf); ov.remove(); }
    function draw(now) {
      if (stopped) return;
      const tm = now - t0, ctx = ov.ctx;
      ctx.setTransform(ov.DPR, 0, 0, ov.DPR, 0, 0);
      ctx.clearRect(0, 0, ov.W, ov.H);
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      /* ---- 🏹 화살: 빠르게 날아가 딱! 꽂혀 미세하게 떨리는 연출 ---- */
      if (weapon === 'arrow') {
        const flyEnd = 150;
        if (tm < flyEnd) {
          const q = Math.max(0, tm / flyEnd), e = 1 - Math.pow(1 - q, 2);
          const x = from.x + (to.x - from.x) * e, y = from.y + (to.y - from.y) * e;
          const tx = x - Math.cos(ang) * 30, ty = y - Math.sin(ang) * 30;
          ctx.globalAlpha = 1;
          const grd = ctx.createLinearGradient(tx, ty, x, y);
          grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(1, 'rgba(255,248,220,.95)');
          ctx.strokeStyle = grd; ctx.lineWidth = 2.6; ctx.shadowColor = '#fff3c4'; ctx.shadowBlur = 8;
          ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
          ctx.strokeStyle = '#fffbe8'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(x - Math.cos(ang) * 12, y - Math.sin(ang) * 12); ctx.lineTo(x + Math.cos(ang) * 4, y + Math.sin(ang) * 4); ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.shadowColor = col; ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.moveTo(x + Math.cos(ang) * 10, y + Math.sin(ang) * 10); ctx.lineTo(x + Math.cos(ang + 2.5) * 9, y + Math.sin(ang + 2.5) * 9); ctx.lineTo(x + Math.cos(ang - 2.5) * 9, y + Math.sin(ang - 2.5) * 9); ctx.closePath(); ctx.fill();
        } else {
          const st = tm - flyEnd;
          const fade = st < 380 ? 1 : Math.max(0, 1 - (st - 380) / 240);
          const vib = Math.max(0, 1 - st / 380) * Math.sin(st * 0.09) * 3.4;
          ctx.save(); ctx.translate(to.x, to.y); ctx.rotate(ang + vib * 0.02);
          ctx.globalAlpha = fade;
          ctx.strokeStyle = '#f5e6c8'; ctx.lineWidth = 3.2; ctx.shadowColor = '#fff3c4'; ctx.shadowBlur = 8;
          ctx.beginPath(); ctx.moveTo(-cardW * 0.52, 0); ctx.lineTo(6, 0); ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(2, -5.5); ctx.lineTo(2, 5.5); ctx.closePath(); ctx.fill();
          ctx.fillStyle = col; ctx.globalAlpha = fade * 0.92;
          ctx.beginPath(); ctx.moveTo(-cardW * 0.52, 0); ctx.lineTo(-cardW * 0.52 - 13, -7); ctx.lineTo(-cardW * 0.44, 0); ctx.lineTo(-cardW * 0.52 - 13, 7); ctx.closePath(); ctx.fill();
          ctx.restore();
          if (st < 240) {
            const q = st / 240;
            ctx.globalAlpha = (1 - q) * 0.9; ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = 3 * (1 - q * 0.5); ctx.shadowColor = col; ctx.shadowBlur = 12;
            ctx.beginPath(); ctx.arc(to.x, to.y, 10 + 44 * q, 0, Math.PI * 2); ctx.stroke();
          }
        }
      }
      /* ---- ⚔️ 참격: 대각선으로 썰리는 궤적 + 금속 스파크 ---- */
      if (weapon === 'slash' || weapon === 'claws') {
        const q = Math.min(1, tm / 260);
        const fade = tm < 380 ? 1 : Math.max(0, 1 - (tm - 380) / 180);
        const len = cardW * 0.95;
        const reach = 0.55 + 0.45 * (1 - Math.pow(1 - q, 2));
        for (let k = 0; k < 2; k++) {
          const aa = ang + (k === 0 ? -0.62 : 0.52);
          ctx.save(); ctx.translate(to.x, to.y); ctx.rotate(aa);
          ctx.globalAlpha = fade;
          const grd = ctx.createLinearGradient(-len * 0.5, 0, len * 0.5, 0);
          grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.45, k === 0 ? '#ffffff' : col); grd.addColorStop(0.55, '#ffffff'); grd.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.strokeStyle = grd; ctx.lineWidth = (weapon === 'claws' ? 3.4 : 4.8) * (1 - q * 0.5); ctx.shadowColor = col; ctx.shadowBlur = 14;
          ctx.beginPath(); ctx.moveTo(-len * 0.45 * reach, 0); ctx.lineTo(len * 0.5 * reach, 0); ctx.stroke();
          if (weapon === 'claws') {
            for (let c = 1; c < 3; c++) { ctx.beginPath(); ctx.moveTo(-len * 0.42 * reach + c * 8, -9 * c); ctx.lineTo(len * 0.5 * reach + c * 6, -9 * c); ctx.stroke(); }
          }
          ctx.restore();
        }
        if (tm < 200) {
          const f = 1 - tm / 200;
          ctx.globalAlpha = f * 0.9; ctx.fillStyle = '#ffffff'; ctx.shadowColor = col; ctx.shadowBlur = 18;
          ctx.beginPath(); ctx.arc(to.x, to.y, 8 + 12 * f, 0, Math.PI * 2); ctx.fill();
        }
      }
      /* ---- 🗡 관통: 방패를 뚫고 지나가는 날카로운 직선 + 균열 ---- */
      if (pierce) {
        const q = Math.min(1, tm / 320);
        const fade = tm < 380 ? 1 : Math.max(0, 1 - (tm - 380) / 200);
        const L0 = cardW * 0.72, L1 = cardW * 1.5;
        const ux = Math.cos(ang), uy = Math.sin(ang);
        const tip = L0 + (L1 - L0) * q;
        ctx.globalAlpha = fade;
        const g = ctx.createLinearGradient(to.x - ux * L0, to.y - uy * L0, to.x + ux * L1, to.y + uy * L1);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, '#ffffff'); g.addColorStop(0.6, col); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 5.4 * (1 - q * 0.45); ctx.shadowColor = col; ctx.shadowBlur = 16;
        ctx.beginPath(); ctx.moveTo(to.x - ux * L0, to.y - uy * L0); ctx.lineTo(to.x + ux * tip, to.y + uy * tip); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(to.x - ux * L0, to.y - uy * L0); ctx.lineTo(to.x + ux * tip, to.y + uy * tip); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.shadowColor = col; ctx.shadowBlur = 10;
        for (let c = -1; c <= 1; c++) {
          const ca = ang + c * 0.9, cl = cardW * (0.42 + 0.16 * q);
          zigzag(ctx, to.x, to.y, to.x + Math.cos(ca) * cl, to.y + Math.sin(ca) * cl, 4, 7); ctx.stroke();
        }
        ctx.globalAlpha = (1 - q) * 0.8; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.shadowColor = col; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(to.x, to.y, 12 + 54 * q, 0, Math.PI * 2); ctx.stroke();
      }
      /* ---- 🛡 방어: 작은 금속 방패 반짝임 + 튕김 파편(팅팅!) ---- */
      if (blockTier) {
        const q = Math.min(1, tm / 380);
        const fade = tm < 400 ? 1 : Math.max(0, 1 - (tm - 400) / 200);
        const R = cardW * 0.62;
        ctx.save();
        ctx.translate(to.x, to.y); ctx.rotate(ang + Math.PI / 2);
        ctx.globalAlpha = fade;
        const rr = R * (0.82 + 0.18 * (1 - Math.pow(1 - q, 2)));
        ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 5.2 * (1 - q * 0.4); ctx.shadowColor = '#ffd35e'; ctx.shadowBlur = 16;
        ctx.beginPath(); ctx.arc(0, 0, rr, -Math.PI * 0.62, Math.PI * 0.62); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(0, 0, Math.max(4, rr - 7), -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
        ctx.restore();
        for (let s = 0; s < 2; s++) {
          const sx = to.x + (s === 0 ? -cardW * 0.22 : cardW * 0.26), sy = to.y + (s === 0 ? -cardW * 0.2 : -cardW * 0.32);
          const sp = Math.max(0, 1 - q * 1.4 - s * 0.12);
          if (sp <= 0) continue;
          ctx.save(); ctx.translate(sx, sy); ctx.rotate(q * 1.2);
          ctx.globalAlpha = sp; ctx.fillStyle = '#fffbe6'; ctx.shadowColor = '#ffd35e'; ctx.shadowBlur = 14;
          const ss = 4 + 12 * sp;
          ctx.beginPath();
          for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; ctx.lineTo(Math.cos(a) * ss, Math.sin(a) * ss); ctx.lineTo(Math.cos(a + Math.PI / 4) * ss * 0.3, Math.sin(a + Math.PI / 4) * ss * 0.3); }
          ctx.closePath(); ctx.fill(); ctx.restore();
        }
      }
      /* 공통 튕김 파편 */
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        if (tm > s.life) { sparks.splice(i, 1); continue; }
        s.x += s.vx; s.y += s.vy; s.vx *= 0.93; s.vy = s.vy * 0.93 + 0.14;
        const q = tm / s.life;
        ctx.globalAlpha = (1 - q) * 0.95; ctx.fillStyle = s.col; ctx.shadowColor = s.col; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(s.x, s.y, Math.max(0.5, s.sz * (1 - q * 0.5)), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      if (tm < dur) raf = requestAnimationFrame(draw);
      else finish();
    }
    raf = requestAnimationFrame(draw);
    setTimeout(function () { if (!stopped) finish(); }, dur + 140);
    return { canvas: ov.cv, duration: dur };
  };

  /* 무기/관통/방어에 맞는 타격음 재생 */
  BF.hitSound = function (weapon, opts) {
    opts = opts || {};
    const AU = MD.Audio || {};
    const pierce = !!opts.pierce, block = !!opts.block;
    try {
      if (pierce && !block) {
        if (AU.sfxPierce) AU.sfxPierce();
        if (weapon === 'arrow' && AU.sfxArrowHit) AU.sfxArrowHit();
      } else if (block) {
        if (weapon === 'arrow' && AU.sfxArrowHit) AU.sfxArrowHit();
        if (AU.sfxBlock) AU.sfxBlock();
      } else if (weapon === 'arrow') {
        if (AU.sfxArrowHit) AU.sfxArrowHit();
      } else if (weapon === 'slash' || weapon === 'claws') {
        if (AU.sfxSlash) AU.sfxSlash();
      }
    } catch (e) { }
  };

  /* ---------------- ✨ 처치(소멸) 이펙트 — 장착된 KO_FX 별 전용 Canvas 연출 + 소멸음 ---------------- */
  const KO_DUR = { default: 760, ember: 880, frost: 840, lightning: 740, starlight: 1000, sakura: 1100, void: 920 };
  BF.koEffect = function (x, y, id, opts) {
    opts = opts || {};
    const list = MD.KO_FX || [];
    let fx = null;
    for (let i = 0; i < list.length; i++) { if (list[i].id === id) { fx = list[i]; break; } }
    const info = fx || list[0] || { id: 'default', colors: ['#aab2c4', '#6b7287', '#2c3040'] };
    const kid = info.id;
    const cols = info.colors || ['#fff', '#aaa', '#666'];
    let px = x, py = y;
    if (opts.el) { const p = ptOf(opts.el); px = p.x; py = p.y; }
    if (typeof px !== 'number' || !isFinite(px)) px = window.innerWidth / 2;
    if (typeof py !== 'number' || !isFinite(py)) py = window.innerHeight * 0.45;
    BF.stats.koEffect++;
    BF.last.ko.push(kid); if (BF.last.ko.length > 20) BF.last.ko = BF.last.ko.slice(-10);
    const AU = MD.Audio || {};
    try { if (AU.koFx) AU.koFx(kid); } catch (e) { }
    const dur = KO_DUR[kid] || 820;
    const ov = makeOverlay('fx-ko', 276);
    if (!ov) return { id: kid, duration: dur };
    ov.cv.setAttribute('data-fx', 'koEffect');
    ov.cv.setAttribute('data-ko', kid);
    const R = Math.max(68, Math.min(124, (opts.size || 96)));
    let seed = 20261225 + kid.length * 977 + Math.floor(px * 13 + py * 7);
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    const P = [];
    function push(o) { P.push(o); }
    const ringCol = kid === 'ember' ? '#ffb347' : kid === 'frost' ? '#bfe9ff' : kid === 'lightning' ? '#bcd0ff' : kid === 'starlight' ? '#ffe9a8' : kid === 'sakura' ? '#ffb8d0' : kid === 'void' ? '#b56bff' : '#c9cfdd';
    if (kid === 'ember') {
      for (let i = 0; i < 36; i++) push({ type: 'ember', x: px + (rnd() - 0.5) * R * 1.4, y: py + (rnd() - 0.5) * R * 1.0, vx: (rnd() - 0.5) * 1.0, vy: -0.7 - rnd() * 2.2, sz: 2.2 + rnd() * 3.8, life: 460 + rnd() * 380, delay: rnd() * 120, col: cols[i % cols.length] });
      for (let i = 0; i < 7; i++) push({ type: 'smoke', x: px + (rnd() - 0.5) * R * 0.9, y: py + (rnd() - 0.4) * R * 0.7, vx: (rnd() - 0.5) * 0.4, vy: -0.35 - rnd() * 0.5, sz: 16 + rnd() * 18, life: 620 + rnd() * 200, delay: rnd() * 90, col: '#3a2a22' });
    } else if (kid === 'frost') {
      for (let i = 0; i < 32; i++) { const a = rnd() * Math.PI * 2, sp = 1.4 + rnd() * 4.8; push({ type: 'shard', x: px + (rnd() - 0.5) * R * 0.5, y: py + (rnd() - 0.5) * R * 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.1, sz: 3.6 + rnd() * 7, rot: rnd() * 6.28, vr: (rnd() - 0.5) * 0.3, life: 540 + rnd() * 320, delay: rnd() * 70, col: cols[i % cols.length] }); }
      for (let i = 0; i < 14; i++) push({ type: 'twinkle', x: px + (rnd() - 0.5) * R * 1.6, y: py + (rnd() - 0.5) * R * 1.4, sz: 4 + rnd() * 5, life: 380 + rnd() * 320, delay: 60 + rnd() * 300, col: i % 2 ? '#ffffff' : cols[0] });
    } else if (kid === 'lightning') {
      for (let i = 0; i < 32; i++) { const a = rnd() * Math.PI * 2, sp = 1.8 + rnd() * 5.2; push({ type: 'spark2', x: px, y: py, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, sz: 1.8 + rnd() * 2.8, life: 260 + rnd() * 320, delay: rnd() * 60, col: cols[i % cols.length] }); }
      for (let i = 0; i < 7; i++) { const a = rnd() * Math.PI * 2; push({ type: 'arc', x: px, y: py, x2: px + Math.cos(a) * R * 1.15, y2: py + Math.sin(a) * R * 1.15, life: 320 + rnd() * 200, delay: rnd() * 120, col: i % 2 ? '#ffffff' : cols[1] }); }
    } else if (kid === 'starlight') {
      for (let i = 0; i < 36; i++) push({ type: 'star2', x: px + (rnd() - 0.5) * R * 1.6, y: py + (rnd() - 0.5) * R * 1.1, vx: (rnd() - 0.5) * 0.5, vy: -0.8 - rnd() * 2.1, sz: 2.8 + rnd() * 4.2, life: 580 + rnd() * 400, delay: rnd() * 160, col: cols[i % cols.length], sway: rnd() * 6.28 });
    } else if (kid === 'sakura') {
      for (let i = 0; i < 30; i++) push({ type: 'petal', x: px + (rnd() - 0.5) * R * 1.6, y: py + (rnd() - 0.5) * R * 1.3, vx: (rnd() - 0.35) * 1.5, vy: 0.35 + rnd() * 1.1, sz: 5.2 + rnd() * 5, rot: rnd() * 6.28, vr: (rnd() - 0.5) * 0.24, life: 640 + rnd() * 420, delay: rnd() * 160, col: cols[i % cols.length], sway: rnd() * 6.28 });
    } else if (kid === 'void') {
      for (let i = 0; i < 36; i++) { const a = rnd() * Math.PI * 2, rr = R * (0.5 + rnd() * 0.95); push({ type: 'suck', x: px + Math.cos(a) * rr, y: py + Math.sin(a) * rr, a: a, r: rr, vr: 0.86 + rnd() * 0.1, va: 0.05 + rnd() * 0.08, sz: 2.4 + rnd() * 3.8, life: 540 + rnd() * 320, delay: rnd() * 120, col: cols[i % cols.length] }); }
      push({ type: 'vortex', x: px, y: py, sz: R * 1.05, life: 820, delay: 0, col: cols[1] });
    } else {
      for (let i = 0; i < 18; i++) push({ type: 'smoke', x: px + (rnd() - 0.5) * R * 1.1, y: py + (rnd() - 0.5) * R * 0.9, vx: (rnd() - 0.5) * 0.6, vy: -0.25 - rnd() * 0.6, sz: 16 + rnd() * 20, life: 480 + rnd() * 260, delay: rnd() * 100, col: i % 2 ? cols[0] : cols[1] });
      for (let i = 0; i < 14; i++) { const a = rnd() * Math.PI * 2, sp = 0.8 + rnd() * 2.8; push({ type: 'frag', x: px + (rnd() - 0.5) * R * 0.7, y: py + (rnd() - 0.5) * R * 0.7, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.8, sz: 2.4 + rnd() * 2.8, rot: rnd() * 6.28, vr: (rnd() - 0.5) * 0.4, life: 440 + rnd() * 260, delay: rnd() * 60, col: cols[2] }); }
    }
    /* 모든 처치 이펙트 공통: 시작 순간의 짧은 충격 링 + 은은한 발광 */
    push({ type: 'ring', x: px, y: py, sz: R * 1.25, life: 520, delay: 0, col: ringCol });
    push({ type: 'glow', x: px, y: py, sz: R * 1.2, life: 460, delay: 0, col: ringCol });
    const t0 = performance.now();
    let stopped = false, raf = 0;
    function finish() { if (stopped) return; stopped = true; if (raf) cancelAnimationFrame(raf); ov.remove(); }
    function draw(now) {
      if (stopped) return;
      const tm = now - t0, ctx = ov.ctx;
      ctx.setTransform(ov.DPR, 0, 0, ov.DPR, 0, 0);
      ctx.clearRect(0, 0, ov.W, ov.H);
      ctx.save();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (let i = 0; i < P.length; i++) {
        const p = P[i];
        const age = tm - (p.delay || 0);
        if (age < 0 || age > p.life) continue;
        const q = age / p.life, fade = q < 0.7 ? 1 : Math.max(0, 1 - (q - 0.7) / 0.3);
        if (p.type === 'ember') {
          p.x += p.vx + Math.sin((age + i * 37) * 0.02) * 0.5; p.y += p.vy; p.vy *= 0.985;
          ctx.globalAlpha = fade * (0.55 + 0.45 * Math.abs(Math.sin(age * 0.03 + i)));
          ctx.fillStyle = q > 0.65 ? p.col : (i % 3 === 0 ? '#ffe9a0' : p.col);
          ctx.shadowColor = p.col; ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.sz * (1 - q * 0.6)), 0, Math.PI * 2); ctx.fill();
        } else if (p.type === 'smoke') {
          p.x += p.vx; p.y += p.vy;
          ctx.globalAlpha = fade * 0.34; ctx.fillStyle = p.col; ctx.shadowBlur = 0;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.sz * (0.6 + q * 1.1), 0, Math.PI * 2); ctx.fill();
        } else if (p.type === 'shard') {
          p.x += p.vx; p.y += p.vy; p.vy = p.vy * 0.98 + 0.12; p.rot += p.vr;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.globalAlpha = fade; ctx.fillStyle = p.col; ctx.shadowColor = cols[1]; ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.moveTo(0, -p.sz * 1.5); ctx.lineTo(p.sz * 0.7, 0); ctx.lineTo(0, p.sz * 1.5); ctx.lineTo(-p.sz * 0.7, 0); ctx.closePath(); ctx.fill();
          ctx.restore();
        } else if (p.type === 'twinkle') {
          const sp = Math.sin(q * Math.PI);
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(q * 1.4);
          ctx.globalAlpha = sp; ctx.fillStyle = p.col; ctx.shadowColor = p.col; ctx.shadowBlur = 12;
          const ss = p.sz * sp;
          ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; ctx.lineTo(Math.cos(a) * ss, Math.sin(a) * ss); ctx.lineTo(Math.cos(a + Math.PI / 4) * ss * 0.28, Math.sin(a + Math.PI / 4) * ss * 0.28); } ctx.closePath(); ctx.fill();
          ctx.restore();
        } else if (p.type === 'spark2') {
          p.x += p.vx; p.y += p.vy; p.vx *= 0.93; p.vy = p.vy * 0.93 + 0.1;
          ctx.globalAlpha = fade; ctx.fillStyle = p.col; ctx.shadowColor = p.col; ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.sz * (1 - q * 0.5)), 0, Math.PI * 2); ctx.fill();
        } else if (p.type === 'arc') {
          const flick = 0.5 + 0.5 * Math.abs(Math.sin(age * 0.05 + i));
          ctx.globalAlpha = fade * flick; ctx.strokeStyle = p.col; ctx.lineWidth = 3.2 * (1 - q * 0.4); ctx.shadowColor = cols[1]; ctx.shadowBlur = 14;
          zigzag(ctx, p.x, p.y, p.x2, p.y2, 6, 16); ctx.stroke();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; zigzag(ctx, p.x, p.y, p.x2, p.y2, 6, 12); ctx.stroke();
        } else if (p.type === 'star2') {
          p.x += p.vx + Math.sin((age + p.sway) * 0.006) * 0.7; p.y += p.vy;
          const tw = 0.55 + 0.45 * Math.abs(Math.sin(age * 0.018 + p.sway));
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(age * 0.004 + p.sway);
          ctx.globalAlpha = fade * tw; ctx.fillStyle = p.col; ctx.shadowColor = p.col; ctx.shadowBlur = 14;
          const ss = p.sz * (1 - q * 0.4);
          ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; ctx.lineTo(Math.cos(a) * ss * 1.6, Math.sin(a) * ss * 1.6); ctx.lineTo(Math.cos(a + Math.PI / 4) * ss * 0.34, Math.sin(a + Math.PI / 4) * ss * 0.34); } ctx.closePath(); ctx.fill();
          ctx.restore();
        } else if (p.type === 'petal') {
          p.x += p.vx + Math.sin((age + p.sway) * 0.008) * 1.1; p.y += p.vy; p.rot += p.vr;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.globalAlpha = fade * 0.92; ctx.fillStyle = p.col; ctx.shadowColor = cols[1]; ctx.shadowBlur = 8;
          ctx.beginPath(); ctx.ellipse(0, 0, p.sz, p.sz * 0.58, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        } else if (p.type === 'suck') {
          p.r *= p.vr; p.a += p.va;
          const sx = px + Math.cos(p.a) * p.r, sy = py + Math.sin(p.a) * p.r;
          ctx.globalAlpha = fade * 0.95; ctx.fillStyle = p.col; ctx.shadowColor = cols[0]; ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.arc(sx, sy, Math.max(0.4, p.sz * (p.r / (R * 1.1)) + 0.4), 0, Math.PI * 2); ctx.fill();
          if (q > 0.82) { ctx.globalAlpha = (q - 0.82) / 0.18; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(px, py, 4 + 8 * ((q - 0.82) / 0.18), 0, Math.PI * 2); ctx.fill(); }
        } else if (p.type === 'vortex') {
          ctx.save(); ctx.translate(px, py); ctx.rotate(age * 0.012);
          ctx.globalAlpha = fade * 0.85; ctx.strokeStyle = p.col; ctx.lineWidth = 3; ctx.shadowColor = cols[0]; ctx.shadowBlur = 16;
          const rr = p.sz * (1 - q * 0.85);
          for (let s = 0; s < 3; s++) { ctx.beginPath(); ctx.arc(0, 0, rr, s * 2.1, s * 2.1 + 1.5); ctx.stroke(); }
          ctx.restore();
        } else if (p.type === 'ring') {
          const rr = p.sz * (0.32 + 0.68 * (1 - Math.pow(1 - q, 2)));
          ctx.globalAlpha = (1 - q) * 0.88; ctx.strokeStyle = p.col; ctx.lineWidth = 3.6 * (1 - q * 0.5); ctx.shadowColor = p.col; ctx.shadowBlur = 16;
          ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = (1 - q) * 0.5; ctx.lineWidth = 1.6; ctx.strokeStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(p.x, p.y, rr * 0.72, 0, Math.PI * 2); ctx.stroke();
        } else if (p.type === 'glow') {
          const fg = ctx.createRadialGradient(px, py, 0, px, py, p.sz * (0.8 + 0.4 * q));
          fg.addColorStop(0, p.col); fg.addColorStop(0.55, p.col); fg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = (1 - q) * 0.3; ctx.fillStyle = fg; ctx.fillRect(px - p.sz * 1.3, py - p.sz * 1.3, p.sz * 2.6, p.sz * 2.6);
        } else if (p.type === 'frag') {
          p.x += p.vx; p.y += p.vy; p.vy = p.vy * 0.97 + 0.16; p.rot += p.vr;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.globalAlpha = fade * 0.9; ctx.fillStyle = p.col;
          ctx.fillRect(-p.sz, -p.sz * 0.6, p.sz * 2, p.sz * 1.2);
          ctx.restore();
        }
      }
      ctx.restore();
      if (tm < dur) raf = requestAnimationFrame(draw);
      else finish();
    }
    raf = requestAnimationFrame(draw);
    setTimeout(function () { if (!stopped) finish(); }, dur + 140);
    return { id: kid, duration: dur, canvas: ov.cv };
  };
  /* 상점 미리보기 — 미리보기 무대(#ko-preview-stage) 위에서 실제 소멸 연출 + 소리를 즉시 재생 */
  BF.previewKoFx = function (id) {
    let el = null; try { el = document.getElementById('ko-preview-stage'); } catch (e) { }
    BF.stats.koPreview++;
    return BF.koEffect(null, null, id, el ? { el: el, size: 78 } : { size: 96 });
  };

  /* ============================================================
     v26 신규 연출: 📅 도르마무(양측 전멸 차원 파동) · 3용사(삼색 영웅 강림)
     ============================================================ */

  /* 도르마무 — 보라/황금 차원의 균열이 화면 중앙에서 퍼져 나가며 모든 크리처를 삼키는 Canvas 이펙트.
     opts: { dur, points:[{x,y}] } — points(각 레인 중심)가 있으면 그 위치로도 파동이 번진다. */
  BF.dormammuWave = function (opts) {
    opts = opts || {};
    BF.stats.dormammu++;
    BF.last.dormammu = { at: Date.now(), points: (opts.points || []).length };
    const ov = makeOverlay('fx-dormammu', 276);
    if (!ov) return null;
    ov.cv.setAttribute('data-fx', 'dormammu');
    const W = ov.W, H = ov.H, cx = W / 2, cy = H * 0.46;
    const dur = (opts.dur >= 600 && opts.dur <= 2000) ? opts.dur : 1100;
    const pts = (opts.points || []).map(ptOf);
    const t0 = performance.now();
    const rnd = (function () { let sd = 20261220; return function () { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; }; })();
    const colors = ['#e2b6ff', '#b56bff', '#7b6cff', '#ffd76a', '#fff3b0', '#ffffff'];
    const stars = [];
    for (let i = 0; i < 54; i++) {
      const a = rnd() * Math.PI * 2, sp = 2.2 + rnd() * 6.6;
      stars.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.82, sz: 1.6 + rnd() * 3.4, col: colors[Math.floor(rnd() * colors.length)], delay: rnd() * 0.22, tw: rnd() * Math.PI * 2 });
    }
    const sparks = [];
    for (let i = 0; i < 26; i++) sparks.push({ a: rnd() * Math.PI * 2, r: 20 + rnd() * 46, sp: 0.5 + rnd() * 1.6, col: colors[Math.floor(rnd() * colors.length)] });
    let stopped = false, raf = 0;
    function finish() { if (stopped) return; stopped = true; if (raf) cancelAnimationFrame(raf); ov.remove(); }
    function draw(now) {
      if (!ov.alive) return;
      const tm = now - t0, q = Math.max(0, Math.min(1, tm / dur));
      const ctx = ov.ctx;
      ctx.setTransform(ov.DPR, 0, 0, ov.DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const fade = 1 - Math.pow(q, 2.4);
      /* 1) 중앙 차원 균열 글로우 */
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * (0.28 + q * 0.5));
      g.addColorStop(0, 'rgba(255,240,190,' + (0.5 * fade) + ')');
      g.addColorStop(0.28, 'rgba(181,107,255,' + (0.42 * fade) + ')');
      g.addColorStop(0.62, 'rgba(70,40,160,' + (0.26 * fade) + ')');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      /* 2) 보라/황금 차원 파동 링 (3겹, 시차 확산) */
      const rings = [{ d: 0, c: '#ffd76a', w: 7 }, { d: 0.12, c: '#b56bff', w: 9 }, { d: 0.26, c: '#ffffff', w: 4 }];
      rings.forEach(function (rg) {
        const qq = Math.max(0, Math.min(1, (q - rg.d) / (1 - rg.d)));
        if (qq <= 0 || qq >= 1) return;
        const rr = Math.pow(qq, 0.72) * Math.max(W, H) * 0.78;
        ctx.save();
        ctx.globalAlpha = (1 - qq) * 0.9;
        ctx.strokeStyle = rg.c; ctx.shadowColor = rg.c; ctx.shadowBlur = 26;
        ctx.lineWidth = rg.w * (1 - qq * 0.65);
        ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      });
      /* 3) 회전하는 마법진 (보라 + 황금 룬 눈금) */
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(q * 1.5);
      const mcR = Math.min(W, H) * 0.3 * (0.7 + q * 0.35);
      ctx.globalAlpha = 0.8 * fade;
      ctx.strokeStyle = '#e2b6ff'; ctx.shadowColor = '#b56bff'; ctx.shadowBlur = 14; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, mcR, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ffd76a'; ctx.shadowColor = '#ffd76a';
      ctx.beginPath(); ctx.arc(0, 0, mcR * 0.74, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * mcR * 0.8, Math.sin(a) * mcR * 0.8);
        ctx.lineTo(Math.cos(a) * mcR * 0.97, Math.sin(a) * mcR * 0.97); ctx.stroke();
      }
      ctx.restore();
      /* 4) 레인별 차원 파동 (지정된 points) */
      pts.forEach(function (p, i) {
        const qq = Math.max(0, Math.min(1, (q - 0.08 - i * 0.03) / 0.62));
        if (qq <= 0 || qq >= 1) return;
        ctx.save();
        ctx.globalAlpha = (1 - qq) * 0.95;
        ctx.strokeStyle = i % 2 ? '#ffd76a' : '#b56bff'; ctx.shadowColor = '#b56bff'; ctx.shadowBlur = 18; ctx.lineWidth = 5 * (1 - qq * 0.6);
        ctx.beginPath(); ctx.arc(p.x, p.y, 26 + qq * 74, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      });
      /* 5) 황금·보라 별가루 폭발 */
      stars.forEach(function (st) {
        const qq = Math.max(0, Math.min(1, (q - st.delay) / (1 - st.delay)));
        if (qq <= 0) return;
        const x = st.x + st.vx * (tm / 16) * (1 - qq * 0.35), y = st.y + st.vy * (tm / 16) * (1 - qq * 0.35);
        const tw = 0.6 + 0.4 * Math.sin(tm * 0.02 + st.tw);
        ctx.save(); ctx.translate(x, y); ctx.rotate(tm * 0.004 + st.tw);
        ctx.globalAlpha = (1 - qq) * tw; ctx.fillStyle = st.col; ctx.shadowColor = st.col; ctx.shadowBlur = 14;
        const ss = st.sz * (1 - qq * 0.35);
        ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; ctx.lineTo(Math.cos(a) * ss * 1.8, Math.sin(a) * ss * 1.8); ctx.lineTo(Math.cos(a + Math.PI / 4) * ss * 0.4, Math.sin(a + Math.PI / 4) * ss * 0.4); } ctx.closePath(); ctx.fill();
        ctx.restore();
      });
      /* 6) 차원 번개 아크 (상단 → 중앙) */
      if (q < 0.85) {
        ctx.save(); ctx.globalAlpha = 0.85 * fade; ctx.lineWidth = 2.2; ctx.shadowBlur = 16;
        for (let i = 0; i < 4; i++) {
          const col = i % 2 ? '#ffd76a' : '#d9a6ff';
          ctx.strokeStyle = col; ctx.shadowColor = col;
          const tx = cx + (Math.sin(i * 2.1 + tm * 0.012) * W * 0.32), ty = cy + (Math.cos(i * 1.7 + tm * 0.01) * H * 0.2);
          zigzag(ctx, cx + (i - 1.5) * W * 0.2, 0, tx, ty, 7, 22 + (i * 4));
          ctx.stroke();
        }
        ctx.restore();
      }
      /* 7) 중앙 플래시 */
      if (q < 0.2) {
        ctx.save(); ctx.globalAlpha = (1 - q / 0.2) * 0.75;
        ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(cx, cy, 30 + q * 360, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      if (q < 1) raf = requestAnimationFrame(draw);
      else finish();
    }
    raf = requestAnimationFrame(draw);
    setTimeout(function () { if (!stopped) finish(); }, dur + 160);
    return { duration: dur, canvas: ov.cv, stop: finish };
  };

  /* v28: 도르마무 부활(Lv.2·Lv.3) — 차원의 균열이 다시 갈라지며 묘지에서 돌아온 내 크리처가 빛의 기둥으로 솟아나는 Canvas 이펙트.
     opts: { points:[{x,y,color}], dur } — points 는 부활한 크리처의 레인 중심 좌표(왼쪽 칸부터 1~2개). */
  BF.dormammuRevive = function (opts) {
    opts = opts || {};
    BF.stats.dormammuRevive++;
    const list = (opts.points || []).map(function (p, i) {
      const pt = ptOf(p);
      pt.color = p.color || ['#e2b6ff', '#ffd76a'][i % 2];
      return pt;
    });
    BF.last.dormammuRevive = { at: Date.now(), points: list.length };
    const ov = makeOverlay('fx-dormammu-revive', 276);
    if (!ov) return null;
    ov.cv.setAttribute('data-fx', 'dormammuRevive');
    const W = ov.W, H = ov.H;
    if (!list.length) list.push({ x: W * 0.5, y: H * 0.45, color: '#e2b6ff' });
    const dur = (opts.dur >= 500 && opts.dur <= 1800) ? opts.dur : 900;
    const t0 = performance.now();
    const rnd = (function () { let sd = 281220; return function () { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; }; })();
    const colors = ['#e2b6ff', '#b56bff', '#ffd76a', '#fff3b0', '#ffffff'];
    const stars = [];
    list.forEach(function (p, li) {
      for (let i = 0; i < 26; i++) {
        const a = rnd() * Math.PI * 2, r0 = 50 + rnd() * 70, sp = 30 + rnd() * 90;
        stars.push({ px: p.x, py: p.y, a: a, r0: r0, sp: sp, sz: 1.4 + rnd() * 3.2, col: colors[Math.floor(rnd() * colors.length)], delay: li * 0.06 + rnd() * 0.12, tw: rnd() * Math.PI * 2, rise: 20 + rnd() * 66 });
      }
    });
    let stopped = false, raf = 0;
    function finish() { if (stopped) return; stopped = true; if (raf) cancelAnimationFrame(raf); ov.remove(); }
    function draw(now) {
      if (!ov.alive) return;
      const tm = now - t0, q = Math.max(0, Math.min(1, tm / dur));
      const ctx = ov.ctx;
      ctx.setTransform(ov.DPR, 0, 0, ov.DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const fade = 1 - Math.pow(q, 2.2);
      /* 1) 차원 균열이 다시 갈라지는 보라·황금 링 (안쪽→바깥) */
      list.forEach(function (p, i) {
        const qq = Math.max(0, Math.min(1, (q - i * 0.08) / (1 - i * 0.08)));
        if (qq <= 0 || qq >= 1) return;
        const rr = 34 + Math.pow(qq, 0.7) * 86;
        ctx.save();
        ctx.globalAlpha = (1 - qq) * 0.95;
        ctx.strokeStyle = '#ffd76a'; ctx.shadowColor = '#ffd76a'; ctx.shadowBlur = 22; ctx.lineWidth = 5 * (1 - qq * 0.6);
        ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#b56bff'; ctx.shadowColor = '#b56bff';
        ctx.beginPath(); ctx.arc(p.x, p.y, rr * 0.72, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      });
      /* 2) 부활 광채 — 아래에서 위로 솟는 빛기둥 */
      list.forEach(function (p, i) {
        const qq = Math.max(0, Math.min(1, (q - i * 0.06) / (1 - i * 0.06)));
        if (qq <= 0) return;
        const hgt = 150 * Math.min(1, qq * 2.2);
        const lg = ctx.createLinearGradient(0, p.y + 24, 0, p.y + 24 - hgt);
        lg.addColorStop(0, 'rgba(255,231,150,' + (0.55 * fade) + ')');
        lg.addColorStop(0.5, 'rgba(181,107,255,' + (0.34 * fade) + ')');
        lg.addColorStop(1, 'rgba(181,107,255,0)');
        ctx.save();
        ctx.fillStyle = lg;
        const hw = 34 * (1 - qq * 0.35);
        ctx.beginPath(); ctx.moveTo(p.x - hw, p.y + 24); ctx.lineTo(p.x + hw, p.y + 24); ctx.lineTo(p.x + hw * 0.42, p.y + 24 - hgt); ctx.lineTo(p.x - hw * 0.42, p.y + 24 - hgt); ctx.closePath(); ctx.fill();
        /* 중심 글로우 */
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 96);
        g.addColorStop(0, 'rgba(255,246,214,' + (0.55 * fade) + ')');
        g.addColorStop(0.45, 'rgba(226,182,255,' + (0.3 * fade) + ')');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, 96, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });
      /* 3) 별가루 — 균열 바깥에서 중심으로 모여들며 위로 떠오른다 */
      stars.forEach(function (st) {
        const qq = Math.max(0, Math.min(1, (q - st.delay) / (1 - st.delay)));
        if (qq <= 0) return;
        const pull = 1 - Math.min(1, qq * 1.6);
        const x = st.px + Math.cos(st.a) * (st.r0 * pull + 6) + Math.sin(tm * 0.006 + st.tw) * 4;
        const y = st.py - st.rise * qq + Math.sin(st.a) * st.r0 * pull * 0.72;
        const tw = 0.6 + 0.4 * Math.sin(tm * 0.02 + st.tw);
        ctx.save(); ctx.translate(x, y); ctx.rotate(tm * 0.004 + st.tw);
        ctx.globalAlpha = (1 - qq * 0.65) * tw; ctx.fillStyle = st.col; ctx.shadowColor = st.col; ctx.shadowBlur = 12;
        const ss = st.sz * (1 - qq * 0.3);
        ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; ctx.lineTo(Math.cos(a) * ss * 1.8, Math.sin(a) * ss * 1.8); ctx.lineTo(Math.cos(a + Math.PI / 4) * ss * 0.4, Math.sin(a + Math.PI / 4) * ss * 0.4); } ctx.closePath(); ctx.fill();
        ctx.restore();
      });
      if (q < 1) raf = requestAnimationFrame(draw);
      else finish();
    }
    raf = requestAnimationFrame(draw);
    setTimeout(function () { if (!stopped) finish(); }, dur + 160);
    return { duration: dur, canvas: ov.cv, stop: finish };
  };

  /* 3용사 — 궁수(초록) · 전사(황금) · 마법사(파랑) 삼색 영웅 기둥이 빈 칸에서 솟아오르는 Canvas 이펙트.
     opts: { points:[{x,y,color}], dur } */
  BF.threeHeroesRise = function (opts) {
    opts = opts || {};
    BF.stats.threeHeroes++;
    const list = (opts.points || []).map(function (p, i) {
      const pt = ptOf(p);
      pt.color = p.color || ['#5fe08a', '#f5c542', '#7b8cff'][i % 3];
      return pt;
    });
    BF.last.threeHeroes = { at: Date.now(), points: list.length };
    const ov = makeOverlay('fx-threeheroes', 276);
    if (!ov) return null;
    ov.cv.setAttribute('data-fx', 'threeHeroes');
    const W = ov.W, H = ov.H;
    if (!list.length) {
      list.push({ x: W * 0.25, y: H * 0.56, color: '#5fe08a' });
      list.push({ x: W * 0.5, y: H * 0.5, color: '#f5c542' });
      list.push({ x: W * 0.75, y: H * 0.56, color: '#7b8cff' });
    }
    const dur = (opts.dur >= 500 && opts.dur <= 1800) ? opts.dur : 900;
    const t0 = performance.now();
    const rnd = (function () { let sd = 261220; return function () { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; }; })();
    const parts = [];
    list.forEach(function (p) {
      for (let i = 0; i < 22; i++) {
        const a = rnd() * Math.PI * 2, sp = 1.2 + rnd() * 4.2;
        parts.push({ x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.6, sz: 1.6 + rnd() * 3, col: i % 2 ? p.color : '#fff6d8', tw: rnd() * Math.PI * 2 });
      }
    });
    let stopped = false, raf = 0;
    function finish() { if (stopped) return; stopped = true; if (raf) cancelAnimationFrame(raf); ov.remove(); }
    function draw(now) {
      if (!ov.alive) return;
      const tm = now - t0, q = Math.max(0, Math.min(1, tm / dur));
      const ctx = ov.ctx;
      ctx.setTransform(ov.DPR, 0, 0, ov.DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const fade = 1 - Math.pow(q, 2.2);
      /* 삼색 영웅 기둥 */
      list.forEach(function (p, i) {
        const qq = Math.max(0, Math.min(1, (q - i * 0.06) / (1 - i * 0.06)));
        if (qq <= 0) return;
        const pillarH = Math.min(H * 0.62, 300) * Math.min(1, qq * 1.8);
        const lg = ctx.createLinearGradient(0, p.y - pillarH, 0, p.y + 30);
        lg.addColorStop(0, 'rgba(255,255,255,0)');
        lg.addColorStop(0.55, p.color);
        lg.addColorStop(1, 'rgba(255,255,255,0.85)');
        ctx.save(); ctx.globalAlpha = (1 - qq * 0.85) * 0.62; ctx.fillStyle = lg; ctx.shadowColor = p.color; ctx.shadowBlur = 24;
        ctx.fillRect(p.x - 14 - 8 * Math.sin(qq * Math.PI), p.y - pillarH, 28 + 16 * Math.sin(qq * Math.PI), pillarH + 30);
        ctx.restore();
        /* 확산 링 2겹 */
        ctx.save(); ctx.globalAlpha = (1 - qq) * 0.92; ctx.strokeStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 18; ctx.lineWidth = 5 * (1 - qq * 0.6);
        ctx.beginPath(); ctx.arc(p.x, p.y, 26 + qq * 90, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = (1 - qq) * 0.55; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, 14 + qq * 58, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      });
      /* 별가루 */
      parts.forEach(function (pt) {
        const x = pt.x + pt.vx * (tm / 15), y = pt.y + pt.vy * (tm / 15) + 0.0009 * tm * tm;
        const tw = 0.55 + 0.45 * Math.sin(tm * 0.02 + pt.tw);
        ctx.save(); ctx.translate(x, y); ctx.rotate(tm * 0.005 + pt.tw);
        ctx.globalAlpha = fade * tw; ctx.fillStyle = pt.col; ctx.shadowColor = pt.col; ctx.shadowBlur = 12;
        const ss = pt.sz * (1 - q * 0.3);
        ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; ctx.lineTo(Math.cos(a) * ss * 1.7, Math.sin(a) * ss * 1.7); ctx.lineTo(Math.cos(a + Math.PI / 4) * ss * 0.4, Math.sin(a + Math.PI / 4) * ss * 0.4); } ctx.closePath(); ctx.fill();
        ctx.restore();
      });
      if (q < 1) raf = requestAnimationFrame(draw);
      else finish();
    }
    raf = requestAnimationFrame(draw);
    setTimeout(function () { if (!stopped) finish(); }, dur + 160);
    return { duration: dur, canvas: ov.cv, stop: finish };
  };

  BF._runScene = runScene;
})(window.MD);
