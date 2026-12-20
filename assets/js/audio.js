/* ============================================================
   마비노기 듀얼: 에린 아레나 — v18 오리지널 사운드 엔진 (MD.Audio)
   · 외부 음원 파일 없이 Web Audio API 로 직접 합성하는 켈틱·판타지 사운드
     - BGM: 하프/류트 아르페지오 · 플룻 멜로디 · 패드 · 베이스 · 전투 드럼
     - SFX: 카드/소환/전투 컷인(돌진·참격·처치·영웅 직타)·속성별 주문·자원·레벨업·
            묘지 재생·팩 찢기/개봉·등급별 뒤집기(태초 오로라 팡파르)·승리/패배/시즌 완주
   · iOS Safari 정책 대응: 첫 사용자 터치/클릭(제스처) 안에서 AudioContext 생성·resume()
   · localStorage: md_audio_bgm('1'/'0', 기본 ON) · md_audio_sfx('1'/'0', 기본 ON)
                   md_audio_vol(0~100, 기본 70) · (호환) md_muted 전체 음소거
   ============================================================ */
(function (MD) {
  'use strict';
  const AU = MD.Audio = {};
  const K_BGM = 'md_audio_bgm', K_SFX = 'md_audio_sfx', K_VOL = 'md_audio_vol', K_MUTE = 'md_muted';

  /* ---------------- 설정 (기기 영구 저장) ---------------- */
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  let bgmOn = lsGet(K_BGM) !== '0';
  let sfxOn = lsGet(K_SFX) !== '0';
  let vol = (function () { const v = parseInt(lsGet(K_VOL), 10); return isFinite(v) ? Math.max(0, Math.min(100, v)) : 70; })();
  let muted = lsGet(K_MUTE) === '1';

  /* ---------------- 오디오 그래프 ---------------- */
  let ac = null, master = null, comp = null, bgmBus = null, sfxBus = null, rev = null, revGain = null, noiseBuf = null;
  let unlocked = false;
  let wantedBgm = null, curTrack = null, activeTracks = [], schedTimer = null;
  const stats = { notes: 0, started: 0, sfx: {} };
  let lastToggleToastAt = 0;

  function volGain(v) { return Math.pow(Math.max(0, Math.min(100, v)) / 100, 1.5); }
  function applyMaster() {
    if (!master || !ac) return;
    try { master.gain.setTargetAtTime(volGain(vol) * (muted ? 0 : 1), ac.currentTime, 0.025); }
    catch (e) { try { master.gain.value = volGain(vol) * (muted ? 0 : 1); } catch (e2) { } }
  }
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  const N = mtof;

  function makeNoise() {
    const len = Math.floor(ac.sampleRate * 1.1);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  function makeImpulse(sec, decay) {
    const rate = ac.sampleRate, len = Math.floor(rate * sec);
    const buf = ac.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }
  function buildGraph() {
    master = ac.createGain(); master.gain.value = volGain(vol) * (muted ? 0 : 1);
    comp = ac.createDynamicsCompressor();
    try {
      comp.threshold.value = -15; comp.knee.value = 22; comp.ratio.value = 4.5; comp.attack.value = 0.004; comp.release.value = 0.24;
    } catch (e) { }
    master.connect(comp); comp.connect(ac.destination);
    bgmBus = ac.createGain(); bgmBus.gain.value = 0.62; bgmBus.connect(master);
    sfxBus = ac.createGain(); sfxBus.gain.value = 1.0; sfxBus.connect(master);
    try {
      rev = ac.createConvolver(); rev.buffer = makeImpulse(2.6, 2.4);
      revGain = ac.createGain(); revGain.gain.value = 0.55;
      rev.connect(revGain); revGain.connect(master);
    } catch (e) { rev = null; }
    noiseBuf = makeNoise();
  }

  /* ---------------- 악기 (모두 즉석 합성) ---------------- */
  function noiseSrc(t, dur) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    s.start(t, Math.random() * 0.8); s.stop(t + dur + 0.05);
    return s;
  }
  function noiseBurst(t, dur, v, ftype, f0, out, q, f1, swell) {
    if (!noiseBuf || !out) return null;
    const s = noiseSrc(t, dur);
    const f = ac.createBiquadFilter(); f.type = ftype || 'bandpass';
    f.frequency.setValueAtTime(Math.max(30, f0 || 1000), t);
    if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    f.Q.value = q || 0.8;
    const g = ac.createGain();
    const peak = Math.max(0.0002, v);
    g.gain.setValueAtTime(0.0001, t);
    if (swell) {
      g.gain.exponentialRampToValueAtTime(peak, t + dur * 0.55);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    } else {
      g.gain.exponentialRampToValueAtTime(peak, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    }
    s.connect(f); f.connect(g); g.connect(out);
    return g;
  }
  function finishNode(node, out, sendOut) { node.connect(out); if (sendOut && rev) node.connect(sendOut); }

  /* 하프/류트 플럭 */
  function pluck(freq, t, dur, v, out, sendOut, o) {
    if (!ac || !out) return;
    o = o || {};
    const parts = o.bright === false ? [[1, 'triangle', 1], [2, 'sine', 0.26]] : [[1, 'triangle', 1], [2, 'sine', 0.4], [3, 'sine', 0.13], [4.02, 'sine', 0.05]];
    const g0 = ac.createGain();
    const peak = Math.max(0.0002, v);
    g0.gain.setValueAtTime(0.0001, t);
    g0.gain.exponentialRampToValueAtTime(peak, t + 0.006);
    g0.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * 0.42), t + Math.min(0.16, dur * 0.35));
    g0.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    finishNode(g0, out, sendOut);
    for (let i = 0; i < parts.length; i++) {
      const mult = parts[i][0], type = parts[i][1], pv = parts[i][2];
      if (freq * mult > 13000) continue;
      const osc = ac.createOscillator(); osc.type = type; osc.frequency.value = freq * mult;
      const pg = ac.createGain(); pg.gain.value = pv;
      osc.connect(pg); pg.connect(g0); osc.start(t); osc.stop(t + dur + 0.06);
    }
    stats.notes++;
  }

  /* 벨/크리스털 차임 */
  function bellF(freq, t, dur, v, out, sendOut) {
    if (!ac || !out) return;
    const parts = [[1, 1], [2.0, 0.3], [2.76, 0.22], [5.4, 0.09]];
    const g0 = ac.createGain();
    const peak = Math.max(0.0002, v);
    g0.gain.setValueAtTime(0.0001, t);
    g0.gain.exponentialRampToValueAtTime(peak, t + 0.004);
    g0.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    finishNode(g0, out, sendOut);
    for (let i = 0; i < parts.length; i++) {
      const f = freq * parts[i][0];
      if (f > 14500) continue;
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const pg = ac.createGain(); pg.gain.value = parts[i][1];
      o.connect(pg); pg.connect(g0); o.start(t); o.stop(t + dur + 0.05);
    }
    stats.notes++;
  }

  /* 플룻/휘슬 */
  function flute(freq, t, dur, v, out, sendOut, o) {
    if (!ac || !out) return;
    o = o || {};
    const atk = o.atk || 0.06, rel = o.rel || 0.11;
    const peak = Math.max(0.0002, v);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + atk);
    g.gain.setValueAtTime(peak * 0.92, t + Math.max(atk + 0.01, dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(6500, freq * 5 + 700), t); lp.Q.value = 0.6;
    finishNode(g, out, sendOut);
    const o1 = ac.createOscillator(); o1.type = 'sine'; o1.frequency.value = freq;
    const o2 = ac.createOscillator(); o2.type = 'triangle'; o2.frequency.value = freq; o2.detune.value = 4;
    const g2 = ac.createGain(); g2.gain.value = 0.22;
    o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g);
    const lfo = ac.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = o.vib || 5.1;
    const lg = ac.createGain(); lg.gain.value = freq * (o.vibDepth || 0.0055);
    lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
    if (noiseBuf) {
      const ns = ac.createBufferSource(); ns.buffer = noiseBuf; ns.loop = true;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = Math.min(4200, freq * 2.6); bp.Q.value = 1.1;
      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(peak * 0.2, t + 0.045);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.22, Math.max(0.06, dur)));
      ns.connect(bp); bp.connect(ng); ng.connect(g);
      ns.start(t, Math.random() * 0.6); ns.stop(t + Math.min(0.24, Math.max(0.08, dur)) + 0.03);
    }
    const end = t + dur + rel + 0.06;
    o1.start(t); o2.start(t); lfo.start(t); o1.stop(end); o2.stop(end); lfo.stop(end);
    stats.notes++;
  }

  /* 패드(부드러운 현/합창) */
  function pad(freq, t, dur, v, out, sendOut) {
    if (!ac || !out) return;
    const peak = Math.max(0.0002, v);
    const atk = Math.min(0.5, dur * 0.3), rel = Math.min(0.6, dur * 0.4);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + atk);
    g.gain.setValueAtTime(peak, t + Math.max(atk + 0.01, dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(2200, freq * 4 + 320); lp.Q.value = 0.5;
    lp.connect(g); finishNode(g, out, sendOut);
    const det = [-7, 7];
    for (let i = 0; i < 2; i++) {
      const o = ac.createOscillator(); o.type = i ? 'triangle' : 'sawtooth';
      o.frequency.value = freq; o.detune.value = det[i];
      const og = ac.createGain(); og.gain.value = i ? 0.5 : 0.3;
      o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + rel + 0.07);
    }
    stats.notes++;
  }

  /* 베이스 */
  function bass(freq, t, dur, v, out, sendOut) {
    if (!ac || !out) return;
    const peak = Math.max(0.0002, v);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.012);
    g.gain.exponentialRampToValueAtTime(peak * 0.5, t + Math.min(Math.max(0.05, dur * 0.5), 0.22));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = freq;
    const o2 = ac.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq;
    const g2 = ac.createGain(); g2.gain.value = 0.7;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); finishNode(g, out, sendOut);
    o.start(t); o2.start(t); o.stop(t + dur + 0.06); o2.stop(t + dur + 0.06);
    stats.notes++;
  }

  /* 브라스(팡파르/전투 선율) */
  function brass(freq, t, dur, v, out, sendOut, o) {
    if (!ac || !out) return;
    o = o || {};
    const peak = Math.max(0.0002, v);
    const rel = o.rel || 0.09;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.032);
    g.gain.setValueAtTime(peak * 0.85, t + Math.max(0.04, dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2.0;
    lp.frequency.setValueAtTime(Math.max(480, freq * 2.1), t);
    lp.frequency.linearRampToValueAtTime(Math.min(4200, freq * 5 + 900), t + 0.06);
    try { lp.frequency.setTargetAtTime(Math.max(700, freq * 3), t + 0.08, 0.12); } catch (e) { }
    lp.connect(g); finishNode(g, out, sendOut);
    const o1 = ac.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = freq;
    const o2 = ac.createOscillator(); o2.type = 'triangle'; o2.frequency.value = freq; o2.detune.value = 5;
    const g2 = ac.createGain(); g2.gain.value = 0.6;
    o1.connect(lp); o2.connect(g2); g2.connect(lp);
    let lfo = null;
    if (o.vib) {
      lfo = ac.createOscillator(); lfo.frequency.value = 5.4;
      const lg = ac.createGain(); lg.gain.value = freq * 0.004;
      lfo.connect(lg); lg.connect(o1.frequency); lfo.start(t); lfo.stop(t + dur + rel + 0.06);
    }
    o1.start(t); o2.start(t); o1.stop(t + dur + rel + 0.06); o2.stop(t + dur + rel + 0.06);
    stats.notes++;
  }

  /* 드럼/퍼커션 */
  function kick(t, v, out, o) {
    if (!ac || !out || !noiseBuf) return;
    o = o || {};
    const dur = o.dur || 0.18;
    const g = ac.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, v), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const osc = ac.createOscillator(); osc.type = 'sine';
    osc.frequency.setValueAtTime(o.f0 || 120, t);
    osc.frequency.exponentialRampToValueAtTime(o.f1 || 44, t + dur);
    osc.connect(g); g.connect(out); osc.start(t); osc.stop(t + dur + 0.04);
    stats.notes++;
  }
  function hat(t, v, out, o) {
    if (!ac || !out || !noiseBuf) return;
    o = o || {};
    const dur = o.dur || 0.045;
    const s = noiseSrc(t, dur);
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = o.freq || 6500;
    const g = ac.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, v), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(hp); hp.connect(g); g.connect(out);
    stats.notes++;
  }

  /* ---------------- SFX ---------------- */
  function sfxAllowed() { return !!(ac && sfxOn && !muted && ac.state !== 'closed'); }
  function sfx(name) { stats.sfx[name] = (stats.sfx[name] || 0) + 1; }

  function slashAt(t, scale) {
    scale = scale || 1;
    const freqs = [3100, 4270, 5890, 7300];
    for (let i = 0; i < freqs.length; i++) {
      const f = freqs[i];
      const o = ac.createOscillator(); o.type = i % 2 ? 'square' : 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.16);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.045 * scale / (i * 0.5 + 1), t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13 + i * 0.02);
      o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.26);
    }
    noiseBurst(t, 0.11, 0.2 * scale, 'highpass', 2600, sfxBus, 0.6);
    noiseBurst(t + 0.005, 0.16, 0.1 * scale, 'bandpass', 5200, sfxBus, 1.8, 1200);
    stats.notes++;
  }
  function impactAt(t, heavy) {
    kick(t, heavy ? 0.4 : 0.26, sfxBus, { f0: heavy ? 190 : 160, f1: heavy ? 38 : 48, dur: heavy ? 0.28 : 0.16 });
    noiseBurst(t, heavy ? 0.2 : 0.1, heavy ? 0.22 : 0.15, 'lowpass', heavy ? 1800 : 2400, sfxBus, 0.7, heavy ? 160 : 380);
    if (heavy) {
      const o = ac.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.3);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
      o.connect(lp); lp.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.36);
    }
    stats.notes++;
  }

  /* 버튼 클릭 */
  AU.click = function () {
    if (!sfxAllowed()) return; sfx('click');
    const t = ac.currentTime + 0.004;
    pluck(880, t, 0.09, 0.085, sfxBus, null, { bright: false });
    pluck(1318.5, t + 0.012, 0.07, 0.045, sfxBus, null, { bright: false });
    noiseBurst(t, 0.02, 0.025, 'highpass', 2500, sfxBus, 0.8);
  };
  /* 카드 선택/탭 — 맑은 하프 틱 */
  AU.card = function () {
    if (!sfxAllowed()) return; sfx('card');
    const t = ac.currentTime + 0.004;
    pluck(N(88), t, 0.28, 0.11, sfxBus, rev, {});
    pluck(N(95), t + 0.045, 0.32, 0.075, sfxBus, rev, {});
  };
  /* 카드 소환 — 우렁찬 착지 + 마법 잔향 */
  AU.summon = function () {
    if (!sfxAllowed()) return; sfx('summon');
    const t = ac.currentTime + 0.004;
    kick(t, 0.34, sfxBus, { f0: 150, f1: 42, dur: 0.3 });
    noiseBurst(t, 0.2, 0.14, 'lowpass', 900, sfxBus, 0.7, 180);
    const chord = [62, 69, 74, 78, 81, 86];
    for (let i = 0; i < chord.length; i++) pluck(N(chord[i]), t + 0.05 + i * 0.045, 0.72, 0.08 - i * 0.004, sfxBus, rev, {});
    noiseBurst(t + 0.04, 0.32, 0.04, 'bandpass', 900, sfxBus, 1.4, 5200);
  };
  /* 기본 타격 */
  AU.hit = function () {
    if (!sfxAllowed()) return; sfx('hit');
    const t = ac.currentTime + 0.003;
    impactAt(t, false);
  };
  /* 참격 (금속 슬래시) */
  AU.slash = function () {
    if (!sfxAllowed()) return; sfx('slash');
    slashAt(ac.currentTime + 0.003, 1);
  };
  /* 컷인 충돌 — 금속 슬래시 + 저음 임팩트 */
  AU.clash = function () {
    if (!sfxAllowed()) return; sfx('clash');
    const t = ac.currentTime + 0.003;
    slashAt(t, 1);
    impactAt(t + 0.01, false);
  };
  /* 영웅 직타 — 묵직한 타격 + 경고 울림 */
  AU.heroHit = function () {
    if (!sfxAllowed()) return; sfx('heroHit');
    const t = ac.currentTime + 0.004;
    impactAt(t, true);
    slashAt(t + 0.02, 0.8);
    bellF(880, t + 0.05, 0.9, 0.075, sfxBus, rev);
    bellF(932.3, t + 0.07, 1.0, 0.065, sfxBus, rev);
    bellF(440, t + 0.05, 1.1, 0.065, sfxBus, rev);
    noiseBurst(t + 0.03, 0.45, 0.05, 'bandpass', 560, sfxBus, 3, 300);
  };
  /* 크리처 처치 — 유리/수정 파쇄 + 여운 */
  AU.shatter = function () {
    if (!sfxAllowed()) return; sfx('shatter');
    const t = ac.currentTime + 0.003;
    for (let i = 0; i < 14; i++) {
      const f = 1700 + Math.random() * 4200;
      const tt = t + Math.random() * 0.07;
      const o = ac.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(f, tt);
      o.frequency.exponentialRampToValueAtTime(f * (0.82 + Math.random() * 0.12), tt + 0.11);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.exponentialRampToValueAtTime(0.035 + Math.random() * 0.03, tt + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.09 + Math.random() * 0.14);
      o.connect(g); g.connect(sfxBus);
      if (rev) { const rs = ac.createGain(); rs.gain.value = 0.6; g.connect(rs); rs.connect(rev); }
      o.start(tt); o.stop(tt + 0.34);
    }
    noiseBurst(t, 0.16, 0.16, 'highpass', 3200, sfxBus, 0.8);
    noiseBurst(t + 0.02, 0.5, 0.035, 'bandpass', 5200, sfxBus, 1.2, 1800);
    kick(t, 0.18, sfxBus, { f0: 130, f1: 55, dur: 0.14 });
    stats.notes++;
  };
  AU.shards = AU.shatter;
  /* 돌진 whoosh */
  AU.whoosh = function () {
    if (!sfxAllowed()) return; sfx('whoosh');
    noiseBurst(ac.currentTime + 0.003, 0.2, 0.16, 'bandpass', 380, sfxBus, 1.1, 2600, true);
  };
  /* 주문 시전 — 속성별 느낌 */
  AU.spell = function (attr) {
    if (!sfxAllowed()) return; sfx('spell:' + (attr || 'M'));
    const t = ac.currentTime + 0.004;
    if (attr === 'G') {
      kick(t + 0.02, 0.22, sfxBus, { f0: 160, f1: 50, dur: 0.22 });
      noiseBurst(t, 0.34, 0.14, 'bandpass', 500, sfxBus, 0.9, 2600);
      [50, 57, 62, 69].forEach(function (m, i) { brass(N(m), t + 0.02 + i * 0.03, 0.3, 0.04, sfxBus, rev, { vib: true }); });
    } else if (attr === 'L') {
      [74, 81, 86, 90].forEach(function (m) { pad(N(m), t, 0.6, 0.035, sfxBus, rev); });
      [86, 90, 93, 98].forEach(function (m, i) { bellF(N(m), t + 0.04 + i * 0.05, 0.8, 0.04, sfxBus, rev); });
      noiseBurst(t, 0.4, 0.03, 'bandpass', 3200, sfxBus, 1.2, 7600);
    } else if (attr === 'D') {
      [38, 45, 51].forEach(function (m) { pad(N(m), t, 0.6, 0.05, sfxBus, rev); });
      const o = ac.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.45);
      const lfo = ac.createOscillator(); lfo.frequency.value = 9;
      const lg = ac.createGain(); lg.gain.value = 24; lfo.connect(lg); lg.connect(o.frequency);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
      o.connect(lp); lp.connect(g); g.connect(sfxBus);
      if (rev) { const rs = ac.createGain(); rs.gain.value = 0.5; g.connect(rs); rs.connect(rev); }
      o.start(t); lfo.start(t); o.stop(t + 0.56); lfo.stop(t + 0.56);
    } else if (attr === 'N') {
      [62, 64, 67, 69, 72, 74, 76, 79].forEach(function (m, i) { pluck(N(m), t + i * 0.035, 0.4, 0.055, sfxBus, rev, { bright: false }); });
      noiseBurst(t, 0.3, 0.04, 'bandpass', 2600, sfxBus, 0.8, 1200);
    } else {
      [76, 83, 88, 95, 100].forEach(function (m, i) { pluck(N(m), t + i * 0.035, 0.32, 0.055, sfxBus, rev, {}); });
      noiseBurst(t, 0.25, 0.05, 'bandpass', 1400, sfxBus, 2.4, 6200);
      bellF(N(76), t + 0.05, 0.7, 0.05, sfxBus, rev);
    }
  };
  AU.magic = function () { AU.spell('M'); };
  /* 회복/정화 */
  AU.heal = function () {
    if (!sfxAllowed()) return; sfx('heal');
    const t = ac.currentTime + 0.004;
    [69, 73, 76, 81].forEach(function (m, i) { bellF(N(m), t + i * 0.06, 0.65, 0.05, sfxBus, rev); });
    pad(N(69), t, 0.5, 0.025, sfxBus, rev);
  };
  /* 자원 획득 — 맑은 코인/크리스털 차임 */
  AU.chime = function () {
    if (!sfxAllowed()) return; sfx('chime');
    const t = ac.currentTime + 0.004;
    bellF(N(88), t, 0.35, 0.07, sfxBus, rev);
    bellF(N(93), t + 0.055, 0.45, 0.058, sfxBus, rev);
    bellF(N(100), t + 0.1, 0.5, 0.03, sfxBus, rev);
    noiseBurst(t, 0.03, 0.04, 'highpass', 5200, sfxBus, 1);
  };
  AU.coin = AU.chime;
  AU.discard = function () {
    if (!sfxAllowed()) return; sfx('discard');
    const t = ac.currentTime + 0.004;
    pluck(N(64), t, 0.25, 0.07, sfxBus, null, { bright: false });
    pluck(N(57), t + 0.05, 0.3, 0.06, sfxBus, null, { bright: false });
  };
  /* 묘지 재생 — 신비로운 역재생 느낌 */
  AU.recall = function () {
    if (!sfxAllowed()) return; sfx('recall');
    const t = ac.currentTime + 0.004;
    if (noiseBuf) {
      const s = noiseSrc(t, 0.5);
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.2;
      f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(2400, t + 0.45);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.1, t + 0.42); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      s.connect(f); f.connect(g); g.connect(sfxBus);
    }
    [74, 70, 65, 62, 57].forEach(function (m, i) { pluck(N(m), t + 0.08 + i * 0.06, 0.9, 0.05, sfxBus, rev, {}); });
    pad(N(50), t + 0.1, 0.55, 0.04, sfxBus, rev);
    bellF(N(74), t + 0.42, 0.9, 0.06, sfxBus, rev);
  };
  /* 레벨업 — 상승 팡파르 */
  AU.levelup = function () {
    if (!sfxAllowed()) return; sfx('levelup');
    const t = ac.currentTime + 0.004;
    const seq = [62, 66, 69, 74, 78, 81, 86];
    seq.forEach(function (m, i) {
      pluck(N(m), t + i * 0.07, 0.6, 0.075, sfxBus, rev, {});
      if (i >= 3) brass(N(m), t + i * 0.07, 0.35, 0.035, sfxBus, rev, { vib: true });
    });
    bellF(N(86), t + 0.52, 1.0, 0.07, sfxBus, rev);
    bellF(N(93), t + 0.6, 1.2, 0.05, sfxBus, rev);
    noiseBurst(t + 0.4, 0.5, 0.03, 'bandpass', 4000, sfxBus, 1.2, 9000);
  };
  /* 팩 찢기 */
  AU.tear = function () {
    if (!sfxAllowed()) return; sfx('tear');
    const t = ac.currentTime + 0.004;
    for (let i = 0; i < 6; i++) noiseBurst(t + i * 0.035, 0.05, 0.09 + (i % 2) * 0.05, 'bandpass', 1200 + i * 420, sfxBus, 1.6, 2600 + i * 400);
    noiseBurst(t, 0.3, 0.11, 'highpass', 1800, sfxBus, 0.9, 600);
  };
  /* 팩 개봉 — 찢기 + 마법 상승 */
  AU.pack = function () {
    if (!sfxAllowed()) return; sfx('pack');
    AU.tear();
    const t = ac.currentTime + 0.14;
    [50, 57, 62, 66, 69, 74].forEach(function (m, i) { pluck(N(m), t + i * 0.035, 0.6, 0.06, sfxBus, rev, {}); });
    noiseBurst(t, 0.45, 0.05, 'bandpass', 700, sfxBus, 1.1, 5200);
    bellF(N(86), t + 0.25, 0.9, 0.05, sfxBus, rev);
  };
  /* 등급별 카드 뒤집기 */
  AU.reveal = function (r) {
    if (!sfxAllowed()) return; sfx('reveal:' + (r || 'common'));
    const t = ac.currentTime + 0.004;
    const rar = r || 'common';
    if (rar === 'mythic') {
      /* ✦ 초월(도르마무 · 출석 한정): 차원 균열의 웅장한 팡파르 */
      kick(t, 0.36, sfxBus, { f0: 120, f1: 32, dur: 0.7 });
      [50, 57, 62, 66, 69, 74, 78, 81, 86, 93].forEach(function (m, i) {
        pluck(N(m), t + i * 0.06, 1.5, 0.085, sfxBus, rev, {});
        if (i >= 4) brass(N(m), t + i * 0.06, 0.55, 0.05, sfxBus, rev, { vib: true });
      });
      [[50, 57, 62, 66], [62, 66, 69, 74], [66, 69, 74, 78], [62, 66, 69, 74, 86]].forEach(function (ch, ci) {
        ch.forEach(function (m) { pad(N(m), t + ci * 0.34, 1.4, 0.05, sfxBus, rev); });
      });
      [86, 90, 93, 98, 101].forEach(function (m, i) { bellF(N(m), t + 0.55 + i * 0.08, 1.7, 0.055, sfxBus, rev); });
      noiseBurst(t + 0.05, 1.5, 0.05, 'bandpass', 600, sfxBus, 0.9, 7000);
      return;
    }
    if (rar === 'primordial') {
      /* ✦ 태초: 장엄한 오로라 팡파르 */
      const seq = [50, 57, 62, 66, 69, 74, 78, 81, 86, 90];
      seq.forEach(function (m, i) {
        pluck(N(m), t + i * 0.055, 1.4, 0.085, sfxBus, rev, {});
        if (i >= 4) brass(N(m), t + i * 0.055, 0.5, 0.045, sfxBus, rev, { vib: true });
      });
      [[62, 66, 69, 74], [67, 71, 74, 79], [62, 66, 69, 74, 86]].forEach(function (ch, ci) {
        ch.forEach(function (m) { pad(N(m), t + ci * 0.42, 1.3, 0.05, sfxBus, rev); });
      });
      [86, 90, 93, 98, 102].forEach(function (m, i) { bellF(N(m), t + 0.5 + i * 0.09, 1.6, 0.055, sfxBus, rev); });
      brass(N(38), t + 0.4, 1.2, 0.07, sfxBus, rev, {});
      noiseBurst(t + 0.1, 1.6, 0.045, 'bandpass', 2200, sfxBus, 0.9, 8200);
      return;
    }
    if (rar === 'boss') {
      /* 👑 보스: 묵직한 징 + 로열 팡파르 */
      kick(t, 0.34, sfxBus, { f0: 110, f1: 34, dur: 0.6 });
      bellF(N(45), t, 2.0, 0.1, sfxBus, rev); bellF(N(39), t, 2.2, 0.08, sfxBus, rev);
      [62, 66, 69, 74, 78, 81].forEach(function (m, i) { brass(N(m - 12), t + i * 0.08, 0.45, 0.06, sfxBus, rev, { vib: true }); });
      [86, 90, 93].forEach(function (m, i) { bellF(N(m), t + 0.45 + i * 0.08, 1.1, 0.05, sfxBus, rev); });
      noiseBurst(t, 0.7, 0.06, 'bandpass', 700, sfxBus, 1.2, 3000);
      return;
    }
    if (rar === 'hero') {
      /* 신화: 드라마틱 아르페지오 + 합창 */
      [62, 69, 74, 78, 81, 86, 90].forEach(function (m, i) {
        pluck(N(m), t + i * 0.06, 0.9, 0.08, sfxBus, rev, {});
        if (i >= 2) brass(N(m), t + i * 0.06, 0.4, 0.04, sfxBus, rev, { vib: true });
      });
      [74, 78, 81, 86].forEach(function (m) { pad(N(m), t + 0.12, 0.9, 0.045, sfxBus, rev); });
      bellF(N(90), t + 0.5, 1.3, 0.06, sfxBus, rev); bellF(N(98), t + 0.58, 1.4, 0.04, sfxBus, rev);
      noiseBurst(t, 0.9, 0.035, 'bandpass', 3600, sfxBus, 1.0, 8200);
      return;
    }
    if (rar === 'legend') {
      [62, 66, 69, 74, 78, 81].forEach(function (m, i) { pluck(N(m), t + i * 0.065, 0.85, 0.08, sfxBus, rev, {}); });
      [66, 69, 74, 78].forEach(function (m) { pad(N(m), t + 0.1, 0.65, 0.035, sfxBus, rev); });
      bellF(N(86), t + 0.36, 1.0, 0.06, sfxBus, rev);
      noiseBurst(t, 0.5, 0.03, 'bandpass', 3200, sfxBus, 1.1, 7000);
      return;
    }
    if (rar === 'epic') {
      [62, 66, 69, 74, 78].forEach(function (m, i) { pluck(N(m), t + i * 0.06, 0.65, 0.075, sfxBus, rev, {}); });
      bellF(N(86), t + 0.3, 0.75, 0.05, sfxBus, rev);
      noiseBurst(t, 0.3, 0.025, 'bandpass', 3000, sfxBus, 1.0, 5600);
      return;
    }
    if (rar === 'rare') {
      [69, 74, 78].forEach(function (m, i) { pluck(N(m), t + i * 0.055, 0.5, 0.07, sfxBus, rev, {}); });
      bellF(N(86), t + 0.16, 0.55, 0.045, sfxBus, rev);
      return;
    }
    pluck(N(74), t, 0.32, 0.075, sfxBus, rev, {});
    bellF(N(81), t + 0.07, 0.4, 0.035, sfxBus, rev);
  };
  /* 전투 승리 팡파르 */
  AU.win = function () {
    if (!sfxAllowed()) return; sfx('win');
    const t = ac.currentTime + 0.02;
    const mel = [[62, 0, .16], [62, .16, .1], [66, .26, .1], [69, .36, .14], [74, .5, .28], [69, .78, .12], [74, .9, .12], [78, 1.02, .16], [81, 1.18, .16], [86, 1.34, .7]];
    mel.forEach(function (n) {
      brass(N(n[0]), t + n[1], n[2], 0.075, sfxBus, rev, { vib: n[2] > 0.3 });
      pluck(N(n[0] + 12), t + n[1], n[2] + 0.5, 0.045, sfxBus, rev, {});
    });
    [[50, 0, .46], [54, .5, .4], [57, .9, .3], [62, 1.2, .8]].forEach(function (n) {
      brass(N(n[0]), t + n[1], n[2], 0.07, sfxBus, rev, {});
      bass(N(n[0] - 12), t + n[1], n[2] + 0.1, 0.09, sfxBus, rev);
    });
    kick(t, 0.3, sfxBus, { f0: 120, f1: 42, dur: 0.24 });
    kick(t + 1.02, 0.24, sfxBus, { f0: 120, f1: 42, dur: 0.24 });
    [86, 90, 93, 98].forEach(function (m, i) { bellF(N(m), t + 1.34 + i * 0.05, 1.6, 0.05, sfxBus, rev); });
    noiseBurst(t + 1.3, 1.2, 0.04, 'bandpass', 3000, sfxBus, 1.0, 8600);
  };
  /* 패배 멜로디 */
  AU.lose = function () {
    if (!sfxAllowed()) return; sfx('lose');
    const t = ac.currentTime + 0.02;
    const mel = [[69, 0, .5], [65, .5, .5], [62, 1.0, .5], [57, 1.5, .9]];
    mel.forEach(function (n) { flute(N(n[0]), t + n[1], n[2], 0.075, sfxBus, rev, { atk: 0.07 }); });
    [[50, 0, 1.4], [45, 1.4, 1.2]].forEach(function (n) {
      for (let i = 0; i < 3; i++) pad(N(n[0] + (i === 2 ? 12 : i * 7)), t + n[1], n[2], 0.045, sfxBus, rev);
    });
    bass(N(38), t, 1.4, 0.08, sfxBus, rev); bass(N(33), t + 1.4, 1.4, 0.08, sfxBus, rev);
    bellF(N(50), t + 1.5, 1.8, 0.05, sfxBus, rev);
  };
  /* 시즌 완주 축하 */
  AU.celebrate = function () {
    if (!sfxAllowed()) return; sfx('celebrate');
    const t = ac.currentTime + 0.02;
    const prog = [[62, 0], [67, 0.5], [69, 1.0], [74, 1.5], [78, 2.0], [86, 2.6]];
    prog.forEach(function (n) {
      brass(N(n[0] - 12), t + n[1], 0.42, 0.07, sfxBus, rev, { vib: true });
      brass(N(n[0]), t + n[1], 0.42, 0.045, sfxBus, rev, { vib: true });
      pluck(N(n[0] + 12), t + n[1], 0.9, 0.05, sfxBus, rev, {});
    });
    [[62, 66, 69, 74], [67, 71, 74, 79], [69, 73, 76, 81], [62, 66, 69, 74, 86]].forEach(function (ch, ci) {
      ch.forEach(function (m) { pad(N(m), t + ci * 0.55, 0.8, 0.04, sfxBus, rev); });
    });
    [86, 90, 93, 98, 102, 105].forEach(function (m, i) { bellF(N(m), t + 0.2 + i * 0.13, 1.4, 0.045, sfxBus, rev); });
    for (let i = 0; i < 4; i++) kick(t + i * 0.5, 0.26, sfxBus, { f0: 120, f1: 42, dur: 0.22 });
    noiseBurst(t, 2.4, 0.045, 'bandpass', 2400, sfxBus, 0.9, 8400);
    for (let i = 0; i < 16; i++) noiseBurst(t + 0.1 + Math.random() * 2.2, 0.05, 0.04, 'highpass', 6000, sfxBus, 1.2);
  };
  /* v18: 캐릭터 스킬 컷인 사운드 — 진입 차징 / 속성별 임팩트 / 보스·태초 오로라 팡파르 */
  AU.skillCharge = function (attr, royal) {
    if (!sfxAllowed()) return; sfx('skillCharge');
    const t = ac.currentTime + 0.004;
    noiseBurst(t, 0.36, 0.2, 'bandpass', 300, sfxBus, 1.3, 3400, true);
    const map = { G: [57, 64, 69, 74], M: [62, 69, 76, 81], L: [64, 71, 76, 83], D: [50, 57, 63, 69], N: [55, 62, 67, 74] };
    (map[attr] || map.M).forEach(function (m, i) { pluck(N(m + 12), t + i * 0.05, 0.5, 0.05, sfxBus, rev, {}); });
    if (royal) {
      brass(N(38), t, 0.34, 0.2, sfxBus, rev, {});
      brass(N(45), t + 0.04, 0.32, 0.16, sfxBus, rev, { vib: true });
      bellF(N(38), t, 0.7, 0.12, sfxBus, rev);
    }
  };
  AU.skillImpact = function (attr, opts) {
    if (!sfxAllowed()) return; sfx('skillImpact:' + (attr || 'G'));
    opts = opts || {};
    const t = ac.currentTime + 0.003;
    if (!opts.spell && !opts.quiet) { if (opts.hero) { AU.heroHit(); } else { AU.clash(); } }
    if (attr === 'G') {
      noiseBurst(t, 0.34, 0.16, 'bandpass', 600, sfxBus, 0.8, 3200);
      kick(t + 0.02, 0.24, sfxBus, { f0: 150, f1: 44, dur: 0.26 });
      [50, 57, 62, 69].forEach(function (m, i) { brass(N(m), t + i * 0.025, 0.28, 0.045, sfxBus, rev, { vib: true }); });
    } else if (attr === 'M') {
      noiseBurst(t, 0.12, 0.22, 'highpass', 5200, sfxBus, 0.7);
      noiseBurst(t + 0.02, 0.5, 0.18, 'lowpass', 900, sfxBus, 0.7, 120);
      kick(t + 0.04, 0.3, sfxBus, { f0: 120, f1: 36, dur: 0.34 });
      for (let i = 0; i < 3; i++) {
        const f = 1400 + Math.random() * 1800;
        const o = ac.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(f, t + i * 0.03); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + i * 0.03 + 0.12);
        const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t + i * 0.03); g.gain.exponentialRampToValueAtTime(0.05, t + i * 0.03 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.03 + 0.16);
        o.connect(g); g.connect(sfxBus); o.start(t + i * 0.03); o.stop(t + i * 0.03 + 0.2);
      }
      [74, 81, 88, 95].forEach(function (m, i) { bellF(N(m), t + 0.03 + i * 0.03, 0.5, 0.04, sfxBus, rev); });
    } else if (attr === 'L') {
      [62, 69, 74, 78, 86].forEach(function (m) { pad(N(m), t, 0.8, 0.05, sfxBus, rev); });
      noiseBurst(t, 0.6, 0.07, 'bandpass', 3000, sfxBus, 1.0, 8200);
      [86, 90, 93, 98].forEach(function (m, i) { bellF(N(m), t + i * 0.04, 1.0, 0.055, sfxBus, rev); });
      brass(N(50), t, 0.5, 0.06, sfxBus, rev, { vib: true });
    } else if (attr === 'D') {
      [38, 44, 51].forEach(function (m) { pad(N(m), t, 0.7, 0.06, sfxBus, rev); });
      const o = ac.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.45);
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
      o.connect(lp); lp.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.54);
      slashAt(t, 0.9); slashAt(t + 0.06, 0.7);
      bellF(N(45), t + 0.02, 1.0, 0.06, sfxBus, rev); bellF(N(46), t + 0.04, 1.0, 0.05, sfxBus, rev);
    } else if (attr === 'N') {
      noiseBurst(t, 0.4, 0.14, 'bandpass', 1800, sfxBus, 0.9, 500);
      kick(t, 0.24, sfxBus, { f0: 110, f1: 48, dur: 0.22 });
      [62, 67, 69, 74, 79].forEach(function (m, i) { pluck(N(m), t + i * 0.03, 0.5, 0.06, sfxBus, rev, { bright: false }); });
      noiseBurst(t + 0.05, 0.5, 0.05, 'highpass', 4200, sfxBus, 0.8);
    } else {
      noiseBurst(t, 0.3, 0.12, 'bandpass', 1200, sfxBus, 1.2, 5200);
    }
    if (opts.royal) {
      const r = opts.royal === 'boss';
      const chord = r ? [38, 45, 50, 53, 57, 62] : [38, 50, 57, 62, 66, 69, 74, 78, 86];
      chord.forEach(function (m, i) { brass(N(m), t + i * 0.02, 0.7, 0.085, sfxBus, rev, { vib: true }); });
      [50, 57, 62, 69, 74, 78, 86].forEach(function (m) { pad(N(m), t + 0.05, 1.0, 0.05, sfxBus, rev); });
      [86, 90, 93, 98, 102].forEach(function (m, i) { bellF(N(m), t + 0.12 + i * 0.06, 1.3, 0.05, sfxBus, rev); });
      kick(t, 0.36, sfxBus, { f0: 100, f1: 32, dur: 0.5 });
      noiseBurst(t + 0.05, 0.9, 0.06, 'bandpass', 2400, sfxBus, 0.9, 8600);
    }
  };
  /* ============================================================
     v25: 무기별 타격음 · 관통 · 방어 튕김 · 체인라이트닝 · 처치(소멸) 이펙트음
     ============================================================ */
  /* ⚡ 체인라이트닝 첫 낙뢰 — 저역 붐(꽝!) + 고역 크래클 버스트(쫘좌좌작 번갯불 콩볶는 소리) */
  AU.sfxChainBolt = function () {
    if (!sfxAllowed()) return; sfx('sfxChainBolt');
    const t = ac.currentTime + 0.003;
    kick(t, 0.46, sfxBus, { f0: 172, f1: 34, dur: 0.42 });
    const boom = ac.createOscillator(); boom.type = 'sawtooth';
    boom.frequency.setValueAtTime(92, t); boom.frequency.exponentialRampToValueAtTime(30, t + 0.42);
    const bg = ac.createGain(); bg.gain.setValueAtTime(0.0001, t); bg.gain.exponentialRampToValueAtTime(0.2, t + 0.012); bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.46);
    const blp = ac.createBiquadFilter(); blp.type = 'lowpass'; blp.frequency.value = 260;
    boom.connect(blp); blp.connect(bg); bg.connect(sfxBus); boom.start(t); boom.stop(t + 0.5);
    noiseBurst(t, 0.5, 0.24, 'lowpass', 1100, sfxBus, 0.7, 90);
    /* 쫘좌좌작 — 번갯불 튀는 크래클 버스트 */
    for (let i = 0; i < 16; i++) {
      const tt = t + 0.012 + i * 0.022 + Math.random() * 0.014;
      noiseBurst(tt, 0.035 + Math.random() * 0.05, 0.11 + Math.random() * 0.1, 'highpass', 3800 + Math.random() * 3600, sfxBus, 1.6);
      if (i % 3 === 0) {
        const o = ac.createOscillator(); o.type = 'square';
        const f = 2200 + Math.random() * 3600;
        o.frequency.setValueAtTime(f, tt); o.frequency.exponentialRampToValueAtTime(f * 0.4, tt + 0.05);
        const g = ac.createGain(); g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.05, tt + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.06);
        o.connect(g); g.connect(sfxBus); o.start(tt); o.stop(tt + 0.08);
      }
    }
    noiseBurst(t + 0.02, 0.55, 0.1, 'bandpass', 6200, sfxBus, 1.2, 2600);
    stats.notes++;
  };
  /* ⚡ 다음 칸으로 전기가 튈 때 — 짧은 전기 스파크(따다다닥) */
  AU.sfxThunderCrackle = function () {
    if (!sfxAllowed()) return; sfx('sfxThunderCrackle');
    const t = ac.currentTime + 0.002;
    for (let i = 0; i < 5; i++) {
      const tt = t + i * 0.026 + Math.random() * 0.008;
      const f = 1900 + Math.random() * 2800;
      const o = ac.createOscillator(); o.type = i % 2 ? 'sawtooth' : 'square';
      o.frequency.setValueAtTime(f, tt); o.frequency.exponentialRampToValueAtTime(f * 0.32, tt + 0.04);
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.055, tt + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.05);
      o.connect(g); g.connect(sfxBus); o.start(tt); o.stop(tt + 0.07);
    }
    noiseBurst(t, 0.05, 0.12, 'highpass', 4600, sfxBus, 1.2);
    noiseBurst(t + 0.04, 0.06, 0.09, 'highpass', 5200, sfxBus, 1.2);
    noiseBurst(t + 0.085, 0.05, 0.08, 'highpass', 4200, sfxBus, 1.2);
    stats.notes++;
  };
  /* ⚔️ 칼질 — 슈악(바람 가르는 스윕) + 채앵(짧은 금속 반짝) */
  AU.sfxSlash = function () {
    if (!sfxAllowed()) return; sfx('sfxSlash');
    const t = ac.currentTime + 0.003;
    noiseBurst(t, 0.09, 0.2, 'bandpass', 900, sfxBus, 1.4, 5600, true);
    noiseBurst(t + 0.01, 0.14, 0.13, 'highpass', 2800, sfxBus, 0.8);
    [5200, 6750, 8400].forEach(function (f, i) {
      const o = ac.createOscillator(); o.type = i === 1 ? 'square' : 'sawtooth';
      o.frequency.setValueAtTime(f, t + 0.02); o.frequency.exponentialRampToValueAtTime(f * 0.82, t + 0.14);
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t + 0.02); g.gain.exponentialRampToValueAtTime(0.035 / (i + 1), t + 0.025); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1 + i * 0.02);
      o.connect(g); g.connect(sfxBus); o.start(t + 0.02); o.stop(t + 0.2);
    });
    stats.notes++;
  };
  /* 🏹 화살 — 시위 튕김(퉁) + 화살 비행(휘익) + 딱! 꽂히는 타격음 */
  AU.sfxArrowHit = function () {
    if (!sfxAllowed()) return; sfx('sfxArrowHit');
    const t = ac.currentTime + 0.002;
    const twang = ac.createOscillator(); twang.type = 'triangle';
    twang.frequency.setValueAtTime(220, t); twang.frequency.exponentialRampToValueAtTime(118, t + 0.11);
    const tg = ac.createGain(); tg.gain.setValueAtTime(0.0001, t); tg.gain.exponentialRampToValueAtTime(0.16, t + 0.005); tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    twang.connect(tg); tg.connect(sfxBus); twang.start(t); twang.stop(t + 0.18);
    noiseBurst(t, 0.08, 0.08, 'bandpass', 1400, sfxBus, 2.2, 520);
    noiseBurst(t + 0.04, 0.1, 0.07, 'bandpass', 3600, sfxBus, 1.6, 1400, true);
    const ti = t + 0.16;
    kick(ti, 0.3, sfxBus, { f0: 250, f1: 66, dur: 0.12 });
    noiseBurst(ti, 0.05, 0.2, 'bandpass', 2200, sfxBus, 1.2, 700);
    noiseBurst(ti + 0.01, 0.09, 0.09, 'highpass', 3400, sfxBus, 0.8);
    const th = ac.createOscillator(); th.type = 'square';
    th.frequency.setValueAtTime(760, ti); th.frequency.exponentialRampToValueAtTime(260, ti + 0.05);
    const hg = ac.createGain(); hg.gain.setValueAtTime(0.0001, ti); hg.gain.exponentialRampToValueAtTime(0.06, ti + 0.004); hg.gain.exponentialRampToValueAtTime(0.0001, ti + 0.07);
    th.connect(hg); hg.connect(sfxBus); th.start(ti); th.stop(ti + 0.09);
    stats.notes++;
  };
  /* 🗡 관통 — 찌이익(고역 스윕) + 묵직한 관통 타격음 */
  AU.sfxPierce = function () {
    if (!sfxAllowed()) return; sfx('sfxPierce');
    const t = ac.currentTime + 0.002;
    const o = ac.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(4200, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.14);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700;
    o.connect(hp); hp.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.2);
    noiseBurst(t, 0.2, 0.14, 'bandpass', 5200, sfxBus, 2.4, 900);
    const ti = t + 0.12;
    kick(ti, 0.44, sfxBus, { f0: 210, f1: 40, dur: 0.26 });
    noiseBurst(ti, 0.16, 0.2, 'lowpass', 1500, sfxBus, 0.8, 160);
    noiseBurst(ti, 0.1, 0.12, 'bandpass', 3200, sfxBus, 1.4, 900);
    const sub = ac.createOscillator(); sub.type = 'sine';
    sub.frequency.setValueAtTime(74, ti); sub.frequency.exponentialRampToValueAtTime(38, ti + 0.24);
    const sg = ac.createGain(); sg.gain.setValueAtTime(0.0001, ti); sg.gain.exponentialRampToValueAtTime(0.16, ti + 0.01); sg.gain.exponentialRampToValueAtTime(0.0001, ti + 0.26);
    sub.connect(sg); sg.connect(sfxBus); sub.start(ti); sub.stop(ti + 0.3);
    stats.notes++;
  };
  /* 🛡 방어 — 팅! 팅팅! 경쾌한 금속성 튕김 소리 */
  AU.sfxBlock = function () {
    if (!sfxAllowed()) return; sfx('sfxBlock');
    const t = ac.currentTime + 0.002;
    function ping(tt, f0, v) {
      [[1, 1, 0.16], [2.36, 0.55, 0.12], [3.83, 0.32, 0.09], [5.2, 0.16, 0.06]].forEach(function (pt) {
        const o = ac.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(f0 * pt[0], tt);
        o.frequency.exponentialRampToValueAtTime(f0 * pt[0] * 0.985, tt + pt[2]);
        const g = ac.createGain(); g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(v * pt[1], tt + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, tt + pt[2]);
        o.connect(g); g.connect(sfxBus); o.start(tt); o.stop(tt + pt[2] + 0.05);
      });
      noiseBurst(tt, 0.03, v * 0.8, 'highpass', 5200, sfxBus, 1.2);
    }
    ping(t, 2350, 0.085);
    ping(t + 0.075, 2820, 0.065);
    ping(t + 0.14, 2520, 0.04);
    stats.notes++;
  };
  /* 💥 아마겟돈 — 연속 천둥 폭격 */
  AU.sfxArmageddon = function () {
    if (!sfxAllowed()) return; sfx('sfxArmageddon');
    const t = ac.currentTime + 0.003;
    for (let i = 0; i < 3; i++) {
      const tt = t + i * 0.11;
      kick(tt, 0.42, sfxBus, { f0: 150 - i * 20, f1: 32, dur: 0.5 });
      noiseBurst(tt, 0.5, 0.2, 'lowpass', 1500, sfxBus, 0.7, 90);
      noiseBurst(tt + 0.01, 0.3, 0.1, 'highpass', 3600, sfxBus, 0.9);
    }
    for (let i = 0; i < 12; i++) noiseBurst(t + 0.05 + Math.random() * 0.5, 0.04, 0.05, 'highpass', 4200 + Math.random() * 3000, sfxBus, 1.3);
    stats.notes++;
  };
  /* 📅 v26 도르마무 — 차원 균열이 열리고 모든 크리처가 소멸하는 웅장한 파동음 */
  AU.sfxDormammu = function () {
    if (!sfxAllowed()) return; sfx('sfxDormammu');
    const t = ac.currentTime + 0.003;
    kick(t, 0.5, sfxBus, { f0: 140, f1: 28, dur: 1.1 });
    const sub = ac.createOscillator(); sub.type = 'sine';
    sub.frequency.setValueAtTime(52, t); sub.frequency.exponentialRampToValueAtTime(24, t + 0.9);
    const sg = ac.createGain(); sg.gain.setValueAtTime(0.0001, t); sg.gain.exponentialRampToValueAtTime(0.16, t + 0.03); sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
    sub.connect(sg); sg.connect(sfxBus); sub.start(t); sub.stop(t + 1.0);
    noiseBurst(t, 0.9, 0.16, 'bandpass', 260, sfxBus, 1.1, 5200, true);
    noiseBurst(t + 0.05, 0.5, 0.08, 'highpass', 3600, sfxBus, 0.9);
    [50, 57, 61, 66, 74, 81].forEach(function (m, i) { bellF(N(m), t + 0.16 + i * 0.075, 1.2, 0.042, sfxBus, rev); });
    [62, 66, 69, 74].forEach(function (m) { pad(N(m), t + 0.12, 1.0, 0.04, sfxBus, rev); });
    for (let i = 0; i < 3; i++) {
      const tt = t + 0.22 + i * 0.13;
      noiseBurst(tt, 0.34, 0.12, 'lowpass', 1200, sfxBus, 0.8, 120);
      kick(tt, 0.26, sfxBus, { f0: 120 - i * 14, f1: 34, dur: 0.36 });
    }
    stats.notes++;
  };
  /* 📅 v28 도르마무 부활(Lv.2·Lv.3) — 차원 너머에서 크리처가 돌아올 때 터지는 보라·황금 광채의 상승 아르페지오 */
  AU.sfxDormammuRevive = function () {
    if (!sfxAllowed()) return; sfx('sfxDormammuRevive');
    const t = ac.currentTime + 0.003;
    /* 역방향 스웰(빨려 들어오는 기운) → 반짝이는 벨 상승 → 따뜻한 패드 */
    noiseBurst(t, 0.42, 0.07, 'bandpass', 420, sfxBus, 1.2, 5200, true);
    [62, 66, 69, 74, 78, 81, 86].forEach(function (m, i) {
      bellF(N(m), t + 0.06 + i * 0.055, 0.95, 0.05 - i * 0.003, sfxBus, rev);
    });
    [74, 78, 81, 86].forEach(function (m) { pad(N(m), t + 0.1, 0.9, 0.04, sfxBus, rev); });
    kick(t + 0.2, 0.28, sfxBus, { f0: 110, f1: 36, dur: 0.4 });
    noiseBurst(t + 0.18, 0.34, 0.06, 'highpass', 4200, sfxBus, 1.0);
    stats.notes++;
  };
  /* 📅 v26 3용사 — 삼색 영웅 강림 팡파르 */
  AU.sfxThreeHeroes = function () {
    if (!sfxAllowed()) return; sfx('sfxThreeHeroes');
    const t = ac.currentTime + 0.003;
    kick(t, 0.3, sfxBus, { f0: 130, f1: 40, dur: 0.38 });
    [62, 66, 69, 74, 78, 81].forEach(function (m, i) {
      brass(N(m), t + i * 0.055, 0.42, 0.055, sfxBus, rev, { vib: true });
      pluck(N(m + 12), t + i * 0.055, 0.7, 0.06, sfxBus, rev, {});
    });
    [74, 78, 81, 86].forEach(function (m) { pad(N(m), t + 0.1, 0.8, 0.04, sfxBus, rev); });
    [86, 90, 93].forEach(function (m, i) { bellF(N(m), t + 0.36 + i * 0.07, 1.0, 0.05, sfxBus, rev); });
    noiseBurst(t, 0.5, 0.04, 'bandpass', 2600, sfxBus, 1.0, 7600);
    stats.notes++;
  };
  /* ✨ 처치(소멸) 이펙트 소리 — 장착/미리보기한 KO_FX id 별 전용 소멸음 */
  AU.koFx = function (id) {
    if (!sfxAllowed()) return; sfx('koFx:' + (id || 'default'));
    const t = ac.currentTime + 0.004;
    if (id === 'ember') {
      noiseBurst(t, 0.5, 0.2, 'bandpass', 900, sfxBus, 0.8, 260, true);
      kick(t, 0.22, sfxBus, { f0: 120, f1: 45, dur: 0.25 });
      for (let i = 0; i < 14; i++) noiseBurst(t + 0.03 + Math.random() * 0.44, 0.03, 0.05 + Math.random() * 0.05, 'highpass', 3600 + Math.random() * 3600, sfxBus, 1.3);
      [74, 69, 62].forEach(function (m, i) { flute(N(m), t + 0.05 + i * 0.08, 0.28, 0.045, sfxBus, rev, {}); });
    } else if (id === 'frost') {
      for (let i = 0; i < 14; i++) {
        const f = 2200 + Math.random() * 4600, tt = t + Math.random() * 0.09;
        const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f, tt); o.frequency.exponentialRampToValueAtTime(f * 0.8, tt + 0.12);
        const g = ac.createGain(); g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.03 + Math.random() * 0.025, tt + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.16 + Math.random() * 0.12);
        o.connect(g); g.connect(sfxBus); if (rev) { const rs = ac.createGain(); rs.gain.value = 0.7; g.connect(rs); rs.connect(rev); }
        o.start(tt); o.stop(tt + 0.32);
      }
      noiseBurst(t, 0.14, 0.16, 'highpass', 4600, sfxBus, 0.8);
      bellF(N(88), t + 0.02, 0.5, 0.05, sfxBus, rev); bellF(N(95), t + 0.08, 0.55, 0.04, sfxBus, rev);
      kick(t, 0.16, sfxBus, { f0: 150, f1: 60, dur: 0.12 });
    } else if (id === 'lightning') {
      kick(t, 0.36, sfxBus, { f0: 160, f1: 36, dur: 0.3 });
      noiseBurst(t, 0.24, 0.2, 'highpass', 4200, sfxBus, 0.8);
      for (let i = 0; i < 10; i++) {
        const tt = t + 0.02 + i * 0.035, f = 1800 + Math.random() * 3000;
        const o = ac.createOscillator(); o.type = i % 2 ? 'sawtooth' : 'square';
        o.frequency.setValueAtTime(f, tt); o.frequency.exponentialRampToValueAtTime(f * 0.35, tt + 0.05);
        const g = ac.createGain(); g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.05, tt + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.06);
        o.connect(g); g.connect(sfxBus); o.start(tt); o.stop(tt + 0.08);
      }
      noiseBurst(t + 0.03, 0.4, 0.08, 'bandpass', 6000, sfxBus, 1.2, 2400);
    } else if (id === 'starlight') {
      [74, 78, 81, 86, 90, 93].forEach(function (m, i) { bellF(N(m), t + i * 0.06, 1.0, 0.05, sfxBus, rev); });
      pad(N(62), t, 0.8, 0.04, sfxBus, rev); pad(N(69), t + 0.05, 0.8, 0.035, sfxBus, rev);
      noiseBurst(t, 0.6, 0.04, 'bandpass', 5200, sfxBus, 1.2, 9200);
    } else if (id === 'sakura') {
      noiseBurst(t, 0.5, 0.12, 'bandpass', 1300, sfxBus, 0.9, 3800, true);
      [81, 86, 90, 86].forEach(function (m, i) { bellF(N(m), t + 0.04 + i * 0.07, 0.7, 0.04, sfxBus, rev); });
      flute(N(78), t + 0.05, 0.45, 0.04, sfxBus, rev, {});
    } else if (id === 'void') {
      [38, 44, 50].forEach(function (m) { pad(N(m), t, 0.9, 0.055, sfxBus, rev); });
      const o = ac.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.7);
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.1, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
      o.connect(lp); lp.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.8);
      noiseBurst(t, 0.6, 0.07, 'bandpass', 2400, sfxBus, 1.4, 320);
      bellF(N(45), t + 0.1, 1.0, 0.05, sfxBus, rev);
    } else {
      noiseBurst(t, 0.3, 0.13, 'lowpass', 1400, sfxBus, 0.8, 220, true);
      pluck(N(62), t, 0.3, 0.05, sfxBus, null, { bright: false });
      pluck(N(55), t + 0.07, 0.35, 0.045, sfxBus, null, { bright: false });
    }
    stats.notes++;
  };
  AU.aurora = function () {
    if (!sfxAllowed()) return; sfx('aurora');
    const t = ac.currentTime + 0.01;
    [38, 50, 57, 62, 66, 69, 74, 78, 81, 86].forEach(function (m, i) { brass(N(m), t + i * 0.03, 0.9, 0.075, sfxBus, rev, { vib: true }); });
    [[62, 66, 69, 74], [67, 71, 74, 79], [69, 73, 76, 81], [74, 78, 81, 86]].forEach(function (ch, ci) { ch.forEach(function (m) { pad(N(m), t + ci * 0.35, 1.1, 0.05, sfxBus, rev); }); });
    [86, 90, 93, 98, 102, 105].forEach(function (m, i) { bellF(N(m), t + 0.15 + i * 0.07, 1.5, 0.05, sfxBus, rev); });
    kick(t, 0.34, sfxBus, { f0: 110, f1: 34, dur: 0.5 });
    noiseBurst(t, 1.6, 0.06, 'bandpass', 2000, sfxBus, 0.9, 8600);
  };
  /* 보스 등장 포효 + 징 */
  AU.bossRoar = function () {
    if (!sfxAllowed()) return; sfx('bossRoar');
    const t = ac.currentTime + 0.01;
    const o = ac.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(72, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.9);
    const lfo = ac.createOscillator(); lfo.frequency.value = 17;
    const lg = ac.createGain(); lg.gain.value = 10; lfo.connect(lg); lg.connect(o.frequency);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, t); lp.frequency.exponentialRampToValueAtTime(180, t + 0.9);
    o.connect(lp); lp.connect(g); g.connect(sfxBus);
    if (rev) { const rs = ac.createGain(); rs.gain.value = 0.6; g.connect(rs); rs.connect(rev); }
    o.start(t); lfo.start(t); o.stop(t + 1.06); lfo.stop(t + 1.06);
    bellF(N(38), t + 0.05, 1.6, 0.09, sfxBus, rev);
    noiseBurst(t, 0.7, 0.07, 'lowpass', 420, sfxBus, 0.8, 200);
  };

  /* ---------------- BGM: 화음 · 트랙 정의 ---------------- */
  const CH = {
    D:   { root: 38, arp: [50, 57, 62, 66, 69, 74, 69, 66], pad: [50, 54, 57, 62] },
    Dm:  { root: 38, arp: [50, 57, 62, 65, 69, 74, 69, 65], pad: [50, 53, 57, 62] },
    G:   { root: 43, arp: [43, 50, 55, 59, 62, 67, 62, 59], pad: [43, 47, 50, 55] },
    A:   { root: 45, arp: [45, 52, 57, 61, 64, 69, 64, 61], pad: [45, 49, 52, 57] },
    Bm:  { root: 47, arp: [47, 54, 59, 62, 66, 71, 66, 62], pad: [47, 50, 54, 59] },
    Fsm: { root: 42, arp: [42, 49, 54, 57, 61, 66, 61, 57], pad: [42, 45, 49, 54] },
    Em:  { root: 40, arp: [40, 47, 52, 55, 59, 64, 59, 55], pad: [40, 43, 47, 52] },
    C:   { root: 36, arp: [48, 55, 60, 64, 67, 72, 67, 64], pad: [48, 52, 55, 60] },
    Bb:  { root: 46, arp: [46, 53, 58, 62, 65, 70, 65, 62], pad: [46, 50, 53, 58] },
    F:   { root: 41, arp: [41, 48, 53, 57, 60, 65, 60, 57], pad: [41, 45, 48, 53] },
    Am:  { root: 45, arp: [45, 52, 57, 60, 64, 69, 64, 60], pad: [45, 48, 52, 57] },
    Gm:  { root: 43, arp: [43, 50, 55, 58, 62, 67, 62, 58], pad: [43, 46, 50, 55] }
  };
  /* 멜로디 배열 [시작 박(beat), MIDI, 길이(박), 세기(기본 1)] → 8분음표 스텝 맵으로 변환 */
  function melMap(events) {
    const map = {};
    (events || []).forEach(function (e) {
      const step = Math.round(e[0] * 2);
      (map[step] = map[step] || []).push([e[1], e[2], e[3] == null ? 1 : e[3]]);
    });
    return map;
  }

  const LOBBY_MEL = melMap([
    [0, 69, 1.4], [1, 71, .45], [1.5, 69, .45], [2, 66, 1], [3, 64, 1],
    [4, 62, 1.9], [6, 64, .45], [6.5, 66, .45], [7, 69, 1],
    [8, 71, 1.4], [9.5, 69, .45], [10, 67, 1], [11, 69, 1],
    [12, 69, 2.4], [14.5, 73, .45], [15, 76, 1],
    [16, 78, 1.4], [17.5, 76, .45], [18, 74, 1], [19, 71, 1],
    [20, 74, 1], [21, 71, 1], [22, 67, 1], [23, 69, 1],
    [24, 73, 1], [25, 76, 1], [26, 81, 1.4], [27.5, 79, .45],
    [28, 78, 1.4], [29.5, 76, .45], [30, 74, 1.9],
    [32, 69, 1], [33, 74, 1], [34, 78, 1.4], [35.5, 76, .45],
    [36, 73, 1.4], [37.5, 69, .45], [38, 66, 1], [39, 69, 1],
    [40, 71, 1], [41, 74, 1], [42, 79, 1.4], [43.5, 78, .45],
    [44, 76, 1], [45, 73, 1], [46, 76, 1.9],
    [48, 74, 1.4], [49.5, 76, .45], [50, 78, 1], [51, 74, 1],
    [52, 71, 1], [53, 74, 1], [54, 79, 1], [55, 78, 1],
    [56, 76, 1], [57, 73, 1], [58, 69, 1.4], [59.5, 71, .45],
    [60, 74, 2.9]
  ]);

  const BATTLE_MEL = melMap([
    [0, 74, .45], [.5, 77, .45], [1, 81, .95], [2, 79, .45], [2.5, 77, .45], [3, 76, .95],
    [4, 74, 1.4], [5.5, 76, .45], [6, 77, .95], [7, 74, .95],
    [8, 76, .95], [9, 79, .95], [10, 84, 1.4], [11.5, 83, .45],
    [12, 79, .95], [13, 76, .95], [14, 79, .45], [14.5, 81, .45], [15, 83, .95],
    [16, 74, .45], [16.5, 77, .45], [17, 82, .95], [18, 81, .45], [18.5, 79, .45], [19, 77, .95],
    [20, 81, .95], [21, 84, .95], [22, 81, .45], [22.5, 79, .45], [23, 77, .95],
    [24, 76, .95], [25, 79, .95], [26, 76, .45], [26.5, 74, .45], [27, 76, .95],
    [28, 74, 1.9], [30, 69, .95], [31, 74, .95],
    [32, 74, .45], [32.5, 77, .45], [33, 81, .95], [34, 84, 1.4], [35.5, 81, .45],
    [36, 79, .95], [37, 77, .95], [38, 76, .45], [38.5, 74, .45], [39, 76, .95],
    [40, 79, .95], [41, 84, .95], [42, 83, 1.4], [43.5, 81, .45],
    [44, 79, .95], [45, 76, .95], [46, 79, .45], [46.5, 81, .45], [47, 83, .95],
    [48, 77, .45], [48.5, 81, .45], [49, 82, .95], [50, 81, .45], [50.5, 79, .45], [51, 77, .95],
    [52, 81, .95], [53, 84, .95], [54, 86, 1.4], [55.5, 84, .45],
    [56, 83, .95], [57, 81, .95], [58, 79, .45], [58.5, 76, .45], [59, 79, .95],
    [60, 74, 1.4], [61.5, 76, .45], [62, 77, .95], [63, 74, .95]
  ]);

  const VICTORY_MEL = melMap([
    [0, 74, .5], [.5, 78, .5], [1, 81, 1], [2, 86, .5], [2.5, 81, .5], [3, 81, 1],
    [4, 79, .5], [4.5, 74, .5], [5, 79, 1], [6, 83, .5], [6.5, 79, .5], [7, 79, 1],
    [8, 81, .5], [8.5, 78, .5], [9, 74, 1], [10, 78, .5], [10.5, 81, .5], [11, 86, 1],
    [12, 85, .5], [12.5, 81, .5], [13, 76, 1], [14, 79, .5], [14.5, 81, .5], [15, 85, 1],
    [16, 86, 1], [17, 90, .5], [17.5, 86, .5], [18, 81, 1], [19, 86, 1],
    [20, 83, 1], [21, 78, .5], [21.5, 83, .5], [22, 86, 1], [23, 83, 1],
    [24, 79, 1], [25, 74, 1], [26, 79, .5], [26.5, 83, .5], [27, 86, 1],
    [28, 85, 1.5], [29.5, 81, .5], [30, 76, 1], [31, 81, 1]
  ]);

  const LOSE_MEL = melMap([
    [0, 74, 1.8], [2, 77, 1.8],
    [4, 76, 1.8], [6, 74, 1.8],
    [8, 70, 1.8], [10, 74, 1.8],
    [12, 69, 1.8], [14, 70, 1.8],
    [16, 67, 1.8], [18, 70, 1.8],
    [20, 74, 2.8],
    [24, 76, 1.8], [26, 72, 1.8],
    [28, 74, 3.5]
  ]);

  const TRACK_DEFS = {
    /* 로비/상점/덱/스토리 — 따뜻하고 서정적인 에린 초원 (하프 아르페지오 + 플룻, 16마디) */
    lobby: {
      id: 'lobby', bpm: 82, bars: 16, level: 0.9, revSend: 0.34,
      chords: ['D', 'D', 'G', 'A', 'Bm', 'G', 'A', 'D', 'D', 'Fsm', 'G', 'A', 'Bm', 'G', 'A', 'D'],
      layers: { arp: 1, bass: 1, pad: 1, flute: 0.95, bell: 1, drums: 0 },
      mel: LOBBY_MEL
    },
    /* 전투(일반/아레나/PvP/스토리) — 16마디 긴장 리듬 + 펄스 + 전투 선율 */
    battle: {
      id: 'battle', bpm: 124, bars: 16, level: 0.82, revSend: 0.26,
      chords: ['Dm', 'Dm', 'C', 'C', 'Bb', 'F', 'C', 'Dm', 'Dm', 'Dm', 'C', 'C', 'Bb', 'F', 'C', 'Dm'],
      layers: { arp: 1, bass: 1, pad: 0.9, flute: 1, bell: 0, drums: 1 },
      mel: BATTLE_MEL
    },
    /* 최고 난이도/보스전 — 템포↑ · 화음/드럼/브라스 강화 */
    boss: {
      id: 'boss', bpm: 142, bars: 16, level: 0.86, revSend: 0.28,
      chords: ['Dm', 'Dm', 'C', 'C', 'Bb', 'F', 'C', 'Dm', 'Dm', 'Dm', 'C', 'C', 'Bb', 'F', 'C', 'Dm'],
      layers: { arp: 1.15, bass: 1.2, pad: 1.15, flute: 1, bell: 0, drums: 1.25, brass: 1.25 },
      mel: BATTLE_MEL
    },
    /* 승리 결과 — 장엄한 8마디 승전 루프 */
    victory: {
      id: 'victory', bpm: 108, bars: 8, level: 0.72, revSend: 0.34,
      chords: ['D', 'G', 'D', 'A', 'D', 'Bm', 'G', 'A'],
      layers: { arp: 1, bass: 1, pad: 1, flute: 1, bell: 1, drums: 0 },
      mel: VICTORY_MEL
    },
    /* 패배 결과 — 조용한 단조 멜로디 루프 */
    lose: {
      id: 'lose', bpm: 64, bars: 8, level: 0.68, revSend: 0.42,
      chords: ['Dm', 'Dm', 'Bb', 'Bb', 'Gm', 'Gm', 'Am', 'Dm'],
      layers: { arp: 0.8, bass: 0.9, pad: 0.9, flute: 1, bell: 0, drums: 0 },
      mel: LOSE_MEL
    }
  };

  /* ---------------- BGM 스케줄러 ---------------- */
  function scheduleStep(tr, step, t) {
    const def = tr.def, beatSec = 60 / def.bpm, eighth = beatSec * 0.5;
    const sInBar = step % 8, bar = Math.floor(step / 8) % def.bars;
    const ch = CH[def.chords[bar]];
    if (!ch) return;
    const L = def.layers || {};
    /* 하프/류트 아르페지오 */
    if (L.arp) {
      const m = ch.arp[sInBar];
      const acc = (sInBar === 0 || sInBar === 4) ? 1 : (sInBar % 2 === 0 ? 0.82 : 0.62);
      if (def.id === 'lobby') {
        pluck(N(m), t, eighth * 3.4, 0.16 * acc * L.arp, tr.gain, tr.send);
        if (sInBar === 0) pluck(N(m + 12), t + 0.02, eighth * 5, 0.055 * L.arp, tr.gain, tr.send);
      } else if (def.id === 'battle' || def.id === 'boss') {
        pluck(N(m + 12), t, eighth * 1.9, 0.13 * acc * L.arp, tr.gain, tr.send);
      } else {
        pluck(N(m), t, eighth * 3.2, 0.13 * acc * L.arp, tr.gain, tr.send);
      }
    }
    /* 베이스 */
    if (L.bass) {
      const isBattle = def.id === 'battle' || def.id === 'boss';
      if (sInBar === 0) bass(N(ch.root), t, beatSec * 1.7, 0.2 * L.bass, tr.gain, tr.send);
      else if (sInBar === 4) bass(N(ch.root + (isBattle ? 7 : 0)), t, beatSec * 1.5, 0.15 * L.bass, tr.gain, tr.send);
      else if (isBattle && (sInBar === 3 || sInBar === 6)) bass(N(ch.root + 7), t, eighth * 1.6, 0.12 * L.bass, tr.gain, tr.send);
    }
    /* 패드 화음 */
    if (L.pad && sInBar === 0) {
      const dur = beatSec * 4 - 0.15;
      ch.pad.forEach(function (m) { pad(N(m), t, dur, 0.042 * L.pad, tr.gain, tr.send); });
    }
    /* 벨 포인트 */
    if (L.bell && sInBar === 0 && bar % 4 === 0) {
      bellF(N(def.id === 'lobby' ? 86 : 81), t + 0.02, beatSec * 3, 0.05 * L.bell, tr.gain, tr.send);
    }
    /* 드럼 */
    if (L.drums) {
      const d = L.drums;
      const kb = def.id === 'boss' ? [0, 2, 3, 4, 6, 7] : [0, 3, 4];
      if (kb.indexOf(sInBar) >= 0) kick(t, (sInBar === 0 || sInBar === 4 ? 0.3 : 0.2) * d, tr.gain, { f0: 130, f1: 44, dur: 0.2 });
      if (def.id === 'boss' && sInBar === 4) kick(t + eighth, 0.16 * d, tr.gain, { f0: 150, f1: 50, dur: 0.12 });
      hat(t, (sInBar % 2 === 1 ? 0.05 : 0.028) * d, tr.gain, {});
      if (def.id === 'boss') hat(t + eighth, 0.02 * d, tr.gain, { freq: 8000, dur: 0.03 });
      if (sInBar === 4) noiseBurst(t, 0.09, 0.08 * d, 'bandpass', 1700, tr.gain, 0.9);
    }
    /* 멜로디 */
    if (def.mel) {
      const evs = def.mel[step];
      if (evs) evs.forEach(function (ev) {
        const m = ev[0], dur = ev[1] * beatSec, vel = ev[2];
        if (def.id === 'lobby') flute(N(m), t, dur, 0.12 * vel * (L.flute || 1), tr.gain, tr.send);
        else if (def.id === 'lose') flute(N(m), t, dur, 0.12 * vel * (L.flute || 1), tr.gain, tr.send, { atk: 0.09 });
        else if (def.id === 'victory') {
          flute(N(m), t, dur, 0.085 * vel * (L.flute || 1), tr.gain, tr.send);
          brass(N(m - 12), t, dur * 0.95, 0.05 * vel, tr.gain, tr.send, {});
        } else {
          flute(N(m), t, dur, 0.07 * vel * (L.flute || 1), tr.gain, tr.send);
          brass(N(m - 12), t, dur * 0.94, 0.05 * vel * (L.brass || 1), tr.gain, tr.send, {});
        }
      });
    }
    stats.notes++;
  }

  function buildTrack(def) {
    const g = ac.createGain(); g.gain.value = 0.0001;
    const send = ac.createGain(); send.gain.value = 1;
    const pre = ac.createGain(); pre.gain.value = def.revSend == null ? 0.3 : def.revSend;
    g.connect(bgmBus);
    if (rev) { send.connect(pre); pre.connect(rev); }
    return { def: def, gain: g, send: send, step: 0, nextT: ac.currentTime + 0.07, dying: false };
  }
  function fadeOutTrack(tr, fade) {
    if (!tr) return;
    tr.dying = true;
    activeTracks = activeTracks.filter(function (x) { return x !== tr; });
    try {
      const now = ac.currentTime;
      try { if (tr.gain.gain.cancelAndHoldAtTime) tr.gain.gain.cancelAndHoldAtTime(now); else tr.gain.gain.cancelScheduledValues(now); } catch (e) { }
      try { tr.gain.gain.linearRampToValueAtTime(0.0001, now + fade); } catch (e) { tr.gain.gain.value = 0.0001; }
    } catch (e) { }
    setTimeout(function () {
      try { tr.gain.disconnect(); } catch (e) { }
      try { tr.send.disconnect(); } catch (e) { }
    }, (fade + 0.6) * 1000);
  }
  function playTrack(name) {
    const def = TRACK_DEFS[name]; if (!def || !ac || !bgmBus) return;
    if (curTrack && curTrack.def.id === name && !curTrack.dying) return;
    if (curTrack) fadeOutTrack(curTrack, 0.55);
    const tr = buildTrack(def);
    curTrack = tr; activeTracks.push(tr);
    try {
      const now = ac.currentTime;
      tr.gain.gain.setValueAtTime(0.0001, now);
      tr.gain.gain.exponentialRampToValueAtTime(def.level || 0.85, now + 0.7);
    } catch (e) { }
    stats.started++;
  }
  function pump() {
    if (!ac || ac.state === 'closed') return;
    try {
      const horizon = ac.currentTime + 0.42;
      for (let k = 0; k < activeTracks.length; k++) {
        const tr = activeTracks[k];
        if (tr.dying) continue;
        if (tr.nextT < ac.currentTime - 0.5) tr.nextT = ac.currentTime + 0.05;
        const eighth = 30 / tr.def.bpm;
        let guard = 0;
        while (tr.nextT < horizon && guard++ < 40) {
          scheduleStep(tr, tr.step, tr.nextT);
          tr.step = (tr.step + 1) % (tr.def.bars * 8);
          tr.nextT += eighth;
        }
      }
    } catch (e) { }
  }
  function ensureSched() {
    if (schedTimer || !ac) return;
    schedTimer = setInterval(pump, 55);
  }

  /* ---------------- BGM 제어 API ---------------- */
  AU.setBgm = function (name) {
    if (name === 'none' || name === false || name == null) name = null;
    if (name && !TRACK_DEFS[name]) name = null;
    wantedBgm = name;
    if (!ac || ac.state === 'closed') return wantedBgm;
    if (!bgmOn) { if (curTrack) { fadeOutTrack(curTrack, 0.3); curTrack = null; } return wantedBgm; }
    if (name) { playTrack(name); ensureSched(); }
    else if (curTrack) { fadeOutTrack(curTrack, 0.4); curTrack = null; }
    return name;
  };
  AU.bgm = AU.setBgm;
  AU.currentBgm = function () { return (curTrack && !curTrack.dying && activeTracks.indexOf(curTrack) >= 0) ? curTrack.def.id : null; };
  AU.wantedBgm = function () { return wantedBgm; };
  AU.onScreen = function (id) {
    if (id === 'battle') return;
    AU.setBgm('lobby');
  };

  /* ---------------- 설정 API ---------------- */
  AU.bgmEnabled = function () { return bgmOn; };
  AU.sfxEnabled = function () { return sfxOn; };
  AU.volume = function () { return vol; };
  AU.isMuted = function () { return muted; };
  AU.isSilent = function () { return muted || (!bgmOn && !sfxOn) || vol <= 0; };

  function toggleToast(msg) {
    const now = Date.now();
    if (now - lastToggleToastAt < 200) return;
    lastToggleToastAt = now;
    try { if (MD.UI && MD.UI.toast) MD.UI.toast(msg, 1600); } catch (e) { }
  }
  AU.setBgmEnabled = function (on) {
    bgmOn = !!on; lsSet(K_BGM, bgmOn ? '1' : '0');
    if (ac) {
      if (bgmOn) { if (wantedBgm) { playTrack(wantedBgm); ensureSched(); } }
      else if (curTrack) { fadeOutTrack(curTrack, 0.35); curTrack = null; }
    }
    AU.syncControls();
    return bgmOn;
  };
  AU.setSfxEnabled = function (on) {
    sfxOn = !!on; lsSet(K_SFX, sfxOn ? '1' : '0');
    AU.syncControls();
    return sfxOn;
  };
  AU.setVolume = function (v) {
    v = Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
    vol = v; lsSet(K_VOL, String(v));
    applyMaster();
    AU.syncControls();
    return vol;
  };
  AU.setMuted = function (m) {
    muted = !!m; lsSet(K_MUTE, muted ? '1' : '0');
    applyMaster();
    AU.syncControls();
    return muted;
  };
  AU.toggleMute = function () {
    if (muted) AU.setMuted(false);
    else if (!bgmOn && !sfxOn) {
      bgmOn = true; sfxOn = true; lsSet(K_BGM, '1'); lsSet(K_SFX, '1');
      if (ac && wantedBgm) { playTrack(wantedBgm); ensureSched(); }
      AU.syncControls();
    } else AU.setMuted(true);
    return !AU.isSilent();
  };

  /* ---------------- iOS 대응: 첫 제스처에서 AudioContext 생성/resume ---------------- */
  AU.unlock = function () {
    try {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ac = new AC();
        buildGraph();
      }
      if (ac.state === 'suspended' || ac.state === 'interrupted') {
        try { const p = ac.resume(); if (p && p.catch) p.catch(function () { }); } catch (e) { }
      }
      if (!unlocked) unlocked = true;
      if (wantedBgm && bgmOn && ac.state !== 'closed') {
        if (!curTrack || curTrack.def.id !== wantedBgm) { playTrack(wantedBgm); ensureSched(); }
        else ensureSched();
      }
    } catch (e) { }
  };
  function gestureUnlock() {
    if (ac && ac.state === 'running' && curTrack && curTrack.def.id === wantedBgm) return;
    AU.unlock();
  }
  try {
    ['pointerdown', 'mousedown', 'touchstart', 'keydown', 'click'].forEach(function (ev) {
      window.addEventListener(ev, gestureUnlock, { capture: true, passive: true });
    });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && ac && ac.state === 'suspended' && wantedBgm && bgmOn) AU.unlock();
    });
  } catch (e) { }

  /* ---------------- 사운드 컨트롤 UI (프로필 · 전투 메뉴 공용) ---------------- */
  AU.audioCardHTML = function (prefix) {
    prefix = prefix || 'audio';
    const b = bgmOn, s = sfxOn;
    return `<div class="audio-ctl" id="${prefix}-ctls">
      <div class="audio-row">
        <div class="audio-lbl"><b>🎵 배경음악 (BGM)</b><small>에린 초원·전투·보스 상황별 오리지널 BGM</small></div>
        <button type="button" id="${prefix}-bgm" class="scene-switch ${b ? 'on' : ''}" data-audio-switch="bgm" role="switch" aria-checked="${b ? 'true' : 'false'}" aria-label="배경음악 ${b ? '켜짐' : '꺼짐'}"><i class="knob"></i></button>
      </div>
      <div class="audio-row">
        <div class="audio-lbl"><b>🔊 효과음 (SFX)</b><small>카드 선택·소환·주문·팩 개봉·승리 팡파르</small></div>
        <button type="button" id="${prefix}-sfx" class="scene-switch ${s ? 'on' : ''}" data-audio-switch="sfx" role="switch" aria-checked="${s ? 'true' : 'false'}" aria-label="효과음 ${s ? '켜짐' : '꺼짐'}"><i class="knob"></i></button>
      </div>
      <div class="audio-vol">
        <span class="av-ico" aria-hidden="true">🔈</span>
        <input type="range" id="${prefix}-vol" class="audio-range" min="0" max="100" step="1" value="${vol}" aria-label="전체 볼륨 ${vol}%" style="--fill:${vol}%">
        <span class="av-num" id="${prefix}-vol-num">${vol}%</span>
      </div>
    </div>`;
  };
  AU.muteBtnHTML = function (id) {
    id = id || 'battle-mute';
    const silent = AU.isSilent();
    return `<button type="button" id="${id}" class="audio-mini ${silent ? 'off' : ''}" data-audio-mute="${id}" title="${silent ? '음소거됨 — 눌러서 켜기' : '전체 음소거'}" aria-label="${silent ? '음소거 해제' : '전체 음소거'}">${silent ? '🔇' : '🔊'}</button>`;
  };
  AU.bindControls = function (root) {
    root = root || document;
    root.querySelectorAll('[data-audio-switch]').forEach(function (btn) {
      if (btn.__auBound) return; btn.__auBound = true;
      btn.onclick = function (e) {
        if (e) e.stopPropagation();
        const k = btn.dataset.audioSwitch;
        if (k === 'bgm') {
          const on = AU.setBgmEnabled(!bgmOn);
          try { AU.click(); } catch (x) { }
          toggleToast(on ? '🎵 배경음악 ON' : '🎵 배경음악 OFF');
        } else {
          const on = AU.setSfxEnabled(!sfxOn);
          if (on) { try { AU.click(); } catch (x) { } }
          toggleToast(on ? '🔊 효과음 ON' : '🔇 효과음 OFF');
        }
      };
    });
    root.querySelectorAll('.audio-range').forEach(function (inp) {
      if (inp.__auBound) return; inp.__auBound = true;
      const onInput = function () {
        const v = AU.setVolume(inp.value);
        inp.style.setProperty('--fill', v + '%');
      };
      inp.oninput = onInput; inp.onchange = onInput;
    });
    AU.syncControls(root);
  };
  AU.syncControls = function (root) {
    root = root || document;
    root.querySelectorAll('[data-audio-switch]').forEach(function (btn) {
      const on = btn.dataset.audioSwitch === 'bgm' ? bgmOn : sfxOn;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
      btn.setAttribute('aria-label', (btn.dataset.audioSwitch === 'bgm' ? '배경음악 ' : '효과음 ') + (on ? '켜짐' : '꺼짐'));
    });
    root.querySelectorAll('.audio-range').forEach(function (inp) {
      inp.style.setProperty('--fill', vol + '%');
      if (document.activeElement !== inp) inp.value = String(vol);
    });
    root.querySelectorAll('.av-num').forEach(function (n) { n.textContent = vol + '%'; });
    document.querySelectorAll('[data-audio-mute]').forEach(function (b) {
      const silent = AU.isSilent();
      b.textContent = silent ? '🔇' : '🔊';
      b.classList.toggle('off', silent);
      b.setAttribute('aria-label', silent ? '음소거 해제' : '전체 음소거');
      b.title = silent ? '음소거됨 — 눌러서 켜기' : '전체 음소거';
    });
  };

  /* ---------------- 진단(검증용) ---------------- */
  AU.debug = function () {
    return {
      version: 'v28', ctx: ac ? ac.state : 'none', unlocked: unlocked,
      bgm: AU.currentBgm(), wanted: wantedBgm, bgmOn: bgmOn, sfxOn: sfxOn, vol: vol, muted: muted,
      notes: stats.notes, started: stats.started, tracks: activeTracks.length, sfx: Object.assign({}, stats.sfx)
    };
  };
  AU._tracks = TRACK_DEFS;
  AU.version = 'v28';
})(window.MD);
