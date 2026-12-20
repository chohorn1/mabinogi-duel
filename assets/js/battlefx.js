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
          /* v18 사운드: 속성별 스킬 임팩트(클래시/영웅 직타 + 속성 레이어 + 보스·태초 오로라) */
          if (AU.skillImpact) { try { AU.skillImpact(attr, { hero: d.tgtSide === 'hero', royal: info.royal || null }); } catch (e) { } }
          else if (d.tgtSide === 'hero') { if (AU.heroHit) { try { AU.heroHit(); } catch (e) { } } }
          else { if (AU.clash) { try { AU.clash(); } catch (e) { } } }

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

  BF._runScene = runScene;
})(window.MD);
