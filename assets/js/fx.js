/* ============================================================
   마비노기 듀얼: 에린 아레나 — 전투 이펙트 & 사운드
   ============================================================ */
(function (MD) {
  'use strict';
  const FX = {};
  let canvas, ctx, DPR = 1, W = 0, H = 0;
  let parts = [];
  let running = false;

  FX.init = function () {
    canvas = document.getElementById('fx-canvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    if (!running) { running = true; requestAnimationFrame(loop); }
  };
  function resize() {
    if (!canvas) return;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  }
  FX.centerOf = function (el) {
    if (!el) return { x: W / 2, y: H / 2 };
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  FX.rectOf = function (el) { return el ? el.getBoundingClientRect() : { left: W / 2, top: H / 2, width: 0, height: 0 }; };

  function spawn(x, y, o) {
    const n = o.count || 12;
    for (let i = 0; i < n; i++) {
      const a = o.angle != null ? o.angle + (Math.random() - .5) * (o.spread || Math.PI * 2) : Math.random() * Math.PI * 2;
      const sp = (o.speed || 5) * (0.35 + Math.random() * 0.9);
      parts.push({
        x: x + (Math.random() - .5) * (o.jitter || 0), y: y + (Math.random() - .5) * (o.jitter || 0),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0),
        life: 0, max: (o.life || 0.7) * (0.6 + Math.random() * 0.7),
        size: (o.size || 3) * (0.5 + Math.random() * 0.9),
        color: Array.isArray(o.color) ? o.color[Math.floor(Math.random() * o.color.length)] : (o.color || '#ffd35e'),
        gravity: o.gravity != null ? o.gravity : 0.12,
        drag: o.drag || 0.985, shape: o.shape || 'circle', spin: (Math.random() - .5) * 0.3, rot: Math.random() * 6
      });
    }
  }
  FX.burst = spawn;

  let frozenUntil = 0;
  function loop() {
    if (!ctx) return;
    if (performance.now() < frozenUntil) { requestAnimationFrame(loop); return; }   /* v9: 히트스톱 프리즈 */
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += 1 / 60;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      p.vx *= p.drag; p.vy = p.vy * p.drag + p.gravity;
      p.x += p.vx; p.y += p.vy; p.rot += p.spin;
      const t = p.life / p.max, alpha = Math.max(0, 1 - t * t);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color; ctx.shadowBlur = 8;
      if (p.shape === 'spark') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillRect(-p.size * 1.6, -p.size * .35, p.size * 3.2, p.size * .7);
        ctx.restore();
      } else if (p.shape === 'star') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = k * Math.PI * 2 / 5 - Math.PI / 2;
          ctx.lineTo(Math.cos(a) * p.size * 1.6, Math.sin(a) * p.size * 1.6);
          ctx.lineTo(Math.cos(a + Math.PI / 5) * p.size * .7, Math.sin(a + Math.PI / 5) * p.size * .7);
        }
        ctx.closePath(); ctx.fill(); ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - t * .5), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    requestAnimationFrame(loop);
  }

  /* ---------- DOM effects ---------- */
  function dom() { return document.getElementById('fx-dom'); }
  function addEl(el) { const d = dom(); if (d) d.appendChild(el); return el; }

  FX.floatNum = function (x, y, text, cls, extra) {
    const el = document.createElement('div');
    el.className = 'float-num ' + (cls || 'dmg');
    el.textContent = text;
    el.style.left = x + 'px'; el.style.top = y + 'px';
    if (extra) el.style.cssText += extra;
    addEl(el);
    setTimeout(() => el.remove(), 1000);
  };

  FX.ring = function (x, y, color, size, cls) {
    const el = document.createElement('div');
    el.className = 'fx-ring ' + (cls || '');
    el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.color = color || '#ffd35e';
    el.style.setProperty('--rs', (size || 180) + 'px');
    addEl(el);
    setTimeout(() => el.remove(), 650);
  };
  FX.flash = function (x, y, color) {
    const el = document.createElement('div');
    el.className = 'fx-burst'; el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.color = color || '#fff';
    addEl(el); setTimeout(() => el.remove(), 520);
  };
  FX.slash = function (x1, y1, x2, y2, color) {
    const el = document.createElement('div');
    el.className = 'fx-slash';
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    el.style.left = x1 + 'px'; el.style.top = y1 + 'px'; el.style.width = len + 'px';
    el.style.transform = 'rotate(' + ang + 'rad)';
    el.style.color = color || '#ffb347';
    addEl(el); setTimeout(() => el.remove(), 420);
  };
  FX.beam = function (x1, y1, x2, y2, color) {
    const el = document.createElement('div');
    el.className = 'fx-beam';
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    el.style.left = x1 + 'px'; el.style.top = y1 + 'px'; el.style.width = len + 'px';
    el.style.transform = 'rotate(' + ang + 'rad)';
    el.style.color = color || '#9db6ff';
    addEl(el); setTimeout(() => el.remove(), 480);
  };
  FX.pillar = function (x, y, color, h) {
    const el = document.createElement('div');
    el.className = 'fx-pillar'; el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.color = color || '#9dffc4';
    el.style.setProperty('--ph', (h || 220) + 'px');
    addEl(el); setTimeout(() => el.remove(), 850);
  };
  FX.banner = function (b1, b2, cls, dur) {
    const el = document.createElement('div');
    el.className = 'fx-banner ' + (cls || '');
    el.innerHTML = '<div class="b1"></div>' + (b2 ? '<div class="b2"></div>' : '');
    el.querySelector('.b1').textContent = b1;
    if (b2) el.querySelector('.b2').textContent = b2;
    addEl(el); setTimeout(() => el.remove(), dur || 1500);
  };
  FX.shake = function (el, cls, dur) {
    const target = el || document.getElementById('app');
    if (!target) return;
    const c = cls || 'screen-shake';
    const cl = c.split(' ');
    cl.forEach(function (x) { target.classList.remove(x); });
    void target.offsetWidth;
    cl.forEach(function (x) { target.classList.add(x); });
    setTimeout(function () { cl.forEach(function (x) { target.classList.remove(x); }); }, dur || 380);
  };
  FX.shakeLane = function (el) {
    if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    setTimeout(() => el.classList.remove('shake'), 340);
  };
  FX.shards = function (x, y, color, n) {
    spawn(x, y, { count: n || 10, color: color || '#ffe9a8', speed: 5, size: 3, life: 0.65, shape: 'spark', gravity: 0.28 });
  };

  /* ============================================================
     v9 전투 임팩트 강화 — 히트스톱 · 속성 풀스크린 파동 · 비네트 · 번개 · 처치 폭발
     ============================================================ */
  FX.floatNum = FX.floatNum;   // (아래에서 참조)
  FX.hitstop = function (ms) {
    ms = ms || 60;
    frozenUntil = performance.now() + ms;          /* 캔버스 파티클 프리즈 */
    const app = document.getElementById('app');
    if (app) {
      app.classList.remove('hitstop'); void app.offsetWidth; app.classList.add('hitstop');
      setTimeout(function () { app.classList.remove('hitstop'); }, ms);
    }
  };
  const ATTR_FX = {
    G: { c1: '#ffe07a', c2: '#ff7a2a' }, M: { c1: '#b9c4ff', c2: '#4a7bff' },
    L: { c1: '#fff6c4', c2: '#ffcf4d' }, D: { c1: '#e2b6ff', c2: '#7a2fd1' }, N: { c1: '#b6f5c8', c2: '#2c9d5c' }
  };
  FX.attrFx = function (attr) { return ATTR_FX[attr] || ATTR_FX.G; };

  /* 주문 시전: 속성별 풀스크린 컬러 플래시/파동 */
  FX.spellWave = function (attr, strong) {
    const f = FX.attrFx(attr);
    const el = document.createElement('div');
    el.className = 'fx-swave wave-' + attr + (strong ? ' strong' : '');
    addEl(el);
    setTimeout(function () { el.remove(); }, 760);
    const cx = innerWidth / 2, cy = innerHeight * 0.5;
    if (attr === 'G') {                         /* 골드 = 화염 폭발 */
      spawn(cx, cy, { count: 34, color: [f.c1, f.c2, '#ffffff'], speed: 8.5, size: 4.2, life: .95, shape: 'spark', gravity: .04 });
      FX.ring(cx, cy, f.c2, 440, 'thick');
    } else if (attr === 'M') {                  /* 마나 = 푸른 번개 / 아케인 */
      for (let i = 0; i < 3; i++) FX.bolt(innerWidth * (0.12 + Math.random() * 0.76), 0, innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.4 + Math.random() * 0.3), f.c1);
      const a = document.createElement('div'); a.className = 'fx-arcane'; addEl(a); setTimeout(function () { a.remove(); }, 680);
      FX.ring(cx, cy, f.c2, 400, 'thick');
      spawn(cx, cy, { count: 26, color: [f.c1, f.c2, '#ffffff'], speed: 6.5, size: 3.2, life: .8, shape: 'spark', gravity: 0 });
    } else if (attr === 'L') {                  /* 빛 = 황금 신성 광선 */
      FX.pillar(cx, innerHeight * 0.42, f.c1, Math.min(innerHeight * 0.92, 620));
      FX.pillar(cx, innerHeight * 0.42, '#ffffff', Math.min(innerHeight * 0.7, 440));
      spawn(cx, innerHeight * 0.25, { count: 30, color: [f.c1, '#ffffff', f.c2], speed: 4.5, size: 3.4, life: 1.05, shape: 'star', gravity: -.02 });
    } else if (attr === 'D') {                  /* 어둠 = 보라 암흑 파동 */
      for (let i = 0; i < 3; i++) FX.ring(cx, cy, i === 1 ? '#e2b6ff' : f.c2, 240 + i * 180, 'thick');
      spawn(cx, innerHeight * 0.55, { count: 28, color: ['#b56bff', '#5b1f9d', '#ffffff'], speed: 5.5, size: 3.6, life: 1.0, shape: 'circle', gravity: -.05 });
    } else if (attr === 'N') {                  /* 자연 = 녹색 치유 / 가시 파동 */
      for (let i = 0; i < 5; i++) FX.pillar(innerWidth * (0.12 + i * 0.19), innerHeight * 0.55, i % 2 ? '#9dffc4' : f.c2, 220 + Math.random() * 140);
      spawn(cx, innerHeight * 0.6, { count: 30, color: ['#7df0a4', '#d6ffd9', '#ffe27a'], speed: 4.6, size: 3.2, life: 1.05, shape: 'star', gravity: -.03 });
    }
  };
  FX.fullFlash = function (color, cls) {
    const el = document.createElement('div');
    el.className = 'fx-fullflash ' + (cls || '');
    if (color) el.style.color = color;
    addEl(el); setTimeout(function () { el.remove(); }, 460);
  };
  /* 영웅 직타: 붉은 화면 비네트 플래시 */
  FX.vignette = function (color, strong) {
    const el = document.createElement('div');
    el.className = 'fx-vignette' + (strong ? ' strong' : '');
    if (color) el.style.color = color;
    addEl(el); setTimeout(function () { el.remove(); }, 560);
  };
  /* 번개 줄기 (SVG 폴리라인) */
  FX.bolt = function (x1, y1, x2, y2, color) {
    const d = document.getElementById('fx-dom'); if (!d) return;
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'fx-bolt-svg');
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    const segs = 7, pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, j = (i === 0 || i === segs) ? 0 : (Math.random() - .5) * 38;
      pts.push((x1 + dx * t + nx * j).toFixed(1) + ',' + (y1 + dy * t + ny * j).toFixed(1));
    }
    const pl = document.createElementNS(NS, 'polyline');
    pl.setAttribute('points', pts.join(' ')); pl.setAttribute('fill', 'none');
    pl.setAttribute('stroke', color || '#b9c4ff'); pl.setAttribute('stroke-width', '4');
    pl.setAttribute('stroke-linejoin', 'round'); pl.setAttribute('stroke-linecap', 'round');
    pl.style.filter = 'drop-shadow(0 0 9px ' + (color || '#b9c4ff') + ')';
    svg.appendChild(pl); d.appendChild(svg);
    setTimeout(function () { svg.remove(); }, 400);
  };
  /* 크리처 처치: 파편 폭발 강화 */
  FX.deathBurst = function (x, y, color) {
    FX.ring(x, y, '#ffffff', 200, 'thick');
    FX.ring(x, y, color || '#ffb347', 140);
    spawn(x, y, { count: 28, color: [color || '#ffb347', '#ffffff', '#ffd35e'], speed: 9, size: 3.9, life: .9, shape: 'spark', gravity: .2 });
    spawn(x, y, { count: 14, color: [color || '#ffb347', '#3a2a1a'], speed: 5.5, size: 4.4, life: .8, shape: 'circle', gravity: .32 });
  };

  /* ---------- 사운드 (WebAudio, AudioContext 있을 때만) ---------- */
  const AU = {};
  let actx = null, muted = false;
  try { muted = localStorage.getItem('md_muted') === '1'; } catch (e) { }
  function ctxAudio() {
    if (muted) return null;
    try {
      if (typeof AudioContext === 'undefined' && typeof webkitAudioContext === 'undefined') return null;
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      return actx;
    } catch (e) { return null; }
  }
  function tone(freq, dur, type, vol, when, slideTo) {
    const a = ctxAudio(); if (!a) return;
    try {
      const t0 = a.currentTime + (when || 0);
      const o = a.createOscillator(), g = a.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.08, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(a.destination);
      o.start(t0); o.stop(t0 + dur + 0.03);
    } catch (e) { }
  }
  function noise(dur, vol) {
    const a = ctxAudio(); if (!a) return;
    try {
      const len = Math.floor(a.sampleRate * dur);
      const buf = a.createBuffer(1, len, a.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = a.createBufferSource(); src.buffer = buf;
      const g = a.createGain(); g.gain.value = vol || 0.08;
      src.connect(g); g.connect(a.destination); src.start();
    } catch (e) { }
  }
  AU.click = () => tone(620, 0.06, 'triangle', 0.05);
  AU.card = () => { tone(520, 0.08, 'triangle', 0.05); tone(780, 0.1, 'sine', 0.04, 0.05); };
  AU.summon = () => { tone(110, 0.28, 'sawtooth', 0.06, 0, 45); noise(0.2, 0.06); tone(330, 0.18, 'triangle', 0.04, 0.08, 520); };
  AU.hit = () => { noise(0.16, 0.09); tone(160, 0.16, 'square', 0.07, 0, 60); };
  AU.magic = () => { tone(480, 0.22, 'sine', 0.06, 0, 960); tone(720, 0.25, 'triangle', 0.04, 0.05, 1400); };
  AU.heal = () => { tone(520, 0.18, 'sine', 0.05, 0, 780); tone(660, 0.22, 'sine', 0.04, 0.08, 990); };
  AU.discard = () => tone(240, 0.12, 'triangle', 0.05, 0, 120);
  AU.levelup = () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.06, i * 0.07)); noise(0.4, 0.04); };
  AU.win = () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.4, 'triangle', 0.07, i * 0.1)); };
  AU.lose = () => { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'sine', 0.06, i * 0.16)); };
  AU.pack = () => { tone(300, 0.3, 'sawtooth', 0.05, 0, 900); noise(0.25, 0.05); };
  AU.reveal = (r) => {
    const base = r === 'primordial' ? 1040 : r === 'hero' ? 880 : r === 'legend' ? 740 : r === 'epic' ? 620 : r === 'rare' ? 520 : 440;
    tone(base, 0.25, 'triangle', 0.06, 0, base * 1.5);
    if (r === 'primordial') [1, 1.25, 1.5, 2, 2.5].forEach((m, i) => tone(base * m * 0.75, 0.55, 'sine', 0.045, i * 0.1));
    else if (r === 'legend' || r === 'hero') [1, 1.25, 1.5, 2].forEach((m, i) => tone(base * m, 0.4, 'sine', 0.05, i * 0.08));
  };
  AU.setMuted = (m) => { muted = m; try { localStorage.setItem('md_muted', m ? '1' : '0'); } catch (e) { } };
  AU.isMuted = () => muted;
  AU.unlock = () => { const a = ctxAudio(); if (a && a.state === 'suspended') { try { a.resume(); } catch (e) { } } };

  MD.FX = FX; MD.Audio = AU;
})(window.MD);
