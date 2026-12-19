/* ============================================================
   마비노기 듀얼: 에린 아레나 — 전투 엔진 (순수 로직)
   ============================================================ */
(function (MD) {
  'use strict';
  const E = {};
  const ATTRS = ['G', 'M', 'L', 'D', 'N'];
  const LV_RES = [5, 8];       // Lv.1→2, Lv.2→3 총 자원 요건
  const LV_HP = [30, 38, 46];
  const RECALL_COST = 3;       // 묘지 재생 총 자원 비용
  const LEVELUP_HEAL = 8;
  const MAX_EVENTS = 120;

  /* ---------- RNG (deterministic, stored in state.rng) ---------- */
  function rand(state) {
    state.rng = (state.rng + 0x6D2B79F5) | 0;
    let t = state.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function randInt(state, n) { return Math.floor(rand(state) * n); }
  function shuffle(state, arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = randInt(state, i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  function pickRand(state, arr) { return arr[randInt(state, arr.length)]; }
  E.randInt = randInt; E.pickRand = pickRand; E.shuffle = shuffle;

  /* ---------- helpers ---------- */
  function P(state, i) { return state.players[i]; }
  function foe(i) { return i ^ 1; }
  function totalRes(p) { return ATTRS.reduce((s, a) => s + (p.res[a] || 0), 0); }
  E.totalRes = totalRes;
  function deckAttrs(deck) {
    const s = new Set();
    (deck || []).forEach(id => { const d = MD.CARD[id]; if (d) s.add(d.attr); });
    return ATTRS.filter(a => s.has(a));
  }
  E.deckAttrs = deckAttrs;

  function emit(state, ev) {
    ev.seq = ++state.seq;
    state.events.push(ev);
    if (state.events.length > MAX_EVENTS) state.events.splice(0, state.events.length - MAX_EVENTS);
  }
  function log(state, text) {
    state.log.push({ turn: state.turn, text });
    if (state.log.length > 40) state.log.shift();
  }
  E.log = log;

  function cardDef(id) { return MD.CARD[id] || MD.TOKENS[id]; }
  function cardLv(id, lv) {
    const d = cardDef(id);
    if (d && d.lv) return d.lv[lv - 1];
    return d;
  }
  E.cardLv = cardLv;

  function mkHandCard(state, id) {
    return { iid: 'h' + (state.iid++), id: id };
  }

  function mkCreature(state, ownerIdx, id, lv, opts) {
    opts = opts || {};
    const p = P(state, ownerIdx);
    const d = MD.TOKENS[id];
    const isTok = !!d;
    const def = isTok ? d : MD.CARD[id];
    const c = {
      iid: 'c' + (state.iid++), cid: id, name: def.name, attr: def.attr, art: def.art || ('assets/cards/' + id + '.webp'),
      lv: lv || 1, isToken: isTok, atk: 0, hp: 0, maxHp: 0, def: 0,
      kw: { guard: false, rush: false, vamp: false, pierce: false },
      regen: 0, mres: 0, reborn: 0, rebornUsed: false, poison: 0, silenced: false,
      summonedTurn: state.turn, fresh: true
    };
    if (isTok) {
      c.atk = def.atk; c.hp = def.hp; c.maxHp = def.hp; c.def = def.def || 0;
      (def.kw || []).forEach(k => parseKw(c, k));
    } else {
      const L = def.lv[(lv || 1) - 1];
      c.atk = L.atk; c.hp = L.hp; c.maxHp = L.hp; c.def = L.def || 0;
      (L.kw || []).forEach(k => parseKw(c, k));
    }
    if (opts.kw) opts.kw.forEach(k => parseKw(c, k));
    // boss passive board buff
    if (p.passive && p.passive.boardBuff) {
      c.atk += p.passive.boardBuff.atk || 0;
      c.maxHp += p.passive.boardBuff.hp || 0;
      c.hp += p.passive.boardBuff.hp || 0;
    }
    return c;
  }
  function parseKw(c, k) {
    const [n, v] = k.split(':');
    if (n === 'guard') c.kw.guard = true;
    else if (n === 'rush') c.kw.rush = true;
    else if (n === 'vamp') c.kw.vamp = true;
    else if (n === 'pierce') c.kw.pierce = true;
    else if (n === 'regen') c.regen += (+v || 1);
    else if (n === 'mres') c.mres += (+v || 1);
    else if (n === 'reborn') c.reborn = Math.max(c.reborn, +v || 1);
  }
  E.parseKw = parseKw;

  function mkPlayer(state, o, idx) {
    const hero = MD.PLAYER_HERO;
    const hand = [];
    (o.deck || []).slice(0, 12).forEach(id => hand.push(mkHandCard(state, id)));
    return {
      uid: o.uid || ('p' + idx), name: o.name || ('플레이어 ' + (idx + 1)), heroName: o.heroName || hero.name,
      heroImg: o.heroImg || hero.img, isAI: !!o.isAI, aiLevel: o.ai || 'master',
      lv: 1, hp: LV_HP[0], maxHp: LV_HP[0],
      res: { G: 0, M: 0, L: 0, D: 0, N: 0 },
      lanes: [null, null, null, null, null], hand: hand, cemetery: [], deck: (o.deck || []).slice(0, 12), deckName: o.deckName || '덱',
      passive: o.passive || null, actionUsed: false, acted: null
    };
  }

  /* ---------- game creation ---------- */
  E.newGame = function (opts) {
    const state = {
      v: 1, seed: opts.seed || 12345, rng: (opts.seed || 12345) | 0,
      turn: 1, active: opts.firstActive != null ? opts.firstActive : 0, winner: null, seq: 0,
      iid: 1, events: [], log: [],
      mode: opts.mode || 'quick', meta: opts.meta || {},
      players: []
    };
    state.players = [
      mkPlayer(state, { uid: opts.p0.uid, name: opts.p0.name, heroName: opts.p0.heroName, heroImg: opts.p0.heroImg, deck: opts.p0.deck, deckName: opts.p0.deckName, isAI: !!opts.p0.isAI, ai: opts.p0.ai, passive: opts.p0.passive }, 0),
      mkPlayer(state, { uid: opts.p1.uid, name: opts.p1.name, heroName: opts.p1.heroName, heroImg: opts.p1.heroImg, deck: opts.p1.deck, deckName: opts.p1.deckName, isAI: !!opts.p1.isAI, ai: opts.p1.ai, passive: opts.p1.passive }, 1)
    ];
    if (opts.p0.bossHp) { state.players[0].hp = opts.p0.bossHp; state.players[0].maxHp = opts.p0.bossHp; }
    if (opts.p1.bossHp) { state.players[1].hp = opts.p1.bossHp; state.players[1].maxHp = opts.p1.bossHp; }
    // turn-start passives for the first player (player 0 starts, usually no passive)
    applyTurnStart(state, state.active);
    log(state, '전투 시작! ' + P(state, 0).name + ' vs ' + P(state, 1).name);
    return state;
  };

  function applyTurnStart(state, idx) {
    const p = P(state, idx);
    p.actionUsed = false; p.acted = null;
    // 심판의 시간 (장기전 방지): 턴 30부터 양측 영웅에게 점점 커지는 피해
    if (state.turn >= 30 && state.winner == null) {
      const fat = Math.floor((state.turn - 28) / 2);
      p.hp -= fat;
      emit(state, { t: 'fatigue', p: idx, amount: fat, hp: p.hp });
      if (p.hp <= 0) {
        p.hp = 0; state.winner = idx ^ 1;
        emit(state, { t: 'win', p: state.winner });
        log(state, '심판의 시간 — ' + p.name + ' 패배');
      }
    }
    if (p.passive) {
      if (p.passive.resBonus && state.turn > 1) {
        p.res[p.passive.resBonus.attr] += p.passive.resBonus.amt;
        emit(state, { t: 'passiveRes', p: idx, attr: p.passive.resBonus.attr, v: p.passive.resBonus.amt });
      }
      if (p.passive.heroRegen && p.hp > 0 && p.hp < p.maxHp) {
        const before = p.hp;
        p.hp = Math.min(p.maxHp, p.hp + p.passive.heroRegen);
        if (p.hp > before) emit(state, { t: 'heroHeal', p: idx, amount: p.hp - before, hp: p.hp, passive: true });
      }
    }
  }

  /* ---------- damage / heal / death ---------- */
  function damageCreature(state, ownerIdx, lane, amount, opts) {
    opts = opts || {};
    const p = P(state, ownerIdx), c = p.lanes[lane];
    if (!c || state.winner != null) return 0;
    let amt = amount;
    if (opts.magic) { if (c.mres > 0) amt = Math.max(0, amt - c.mres); }
    else if (!opts.raw) { if (c.def > 0) amt = Math.max(0, amt - c.def); }
    if (amt <= 0) { emit(state, { t: 'blocked', p: ownerIdx, lane, amount: 0, kind: opts.magic ? 'magic' : 'phys' }); return 0; }
    const before = c.hp;
    c.hp -= amt;
    emit(state, { t: 'dmg', p: ownerIdx, lane, amount: amt, hp: c.hp, kind: opts.magic ? 'magic' : 'phys', def: (!opts.magic && !opts.raw) ? (c.def || 0) : 0 });
    return Math.min(amt, Math.max(0, before));
  }

  function damageHero(state, ownerIdx, amount, opts) {
    opts = opts || {};
    const p = P(state, ownerIdx);
    if (state.winner != null) return 0;
    let amt = amount;
    const armor = (p.passive && p.passive.heroArmor) || 0;
    if (armor > 0) amt = Math.max(0, amt - armor);
    if (amt <= 0) { emit(state, { t: 'blocked', p: ownerIdx, lane: -1, amount: 0 }); return 0; }
    p.hp -= amt;
    emit(state, { t: 'heroDmg', p: ownerIdx, amount: amt, hp: p.hp });
    if (p.hp <= 0) {
      p.hp = 0;
      state.winner = ownerIdx ^ 1;
      emit(state, { t: 'win', p: state.winner });
      log(state, P(state, state.winner).name + ' 승리!');
    }
    return amt;
  }

  function healHero(state, idx, amount) {
    const p = P(state, idx);
    if (p.hp <= 0) return 0;
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + amount);
    if (p.hp > before) emit(state, { t: 'heroHeal', p: idx, amount: p.hp - before, hp: p.hp });
    return p.hp - before;
  }

  function buffCreature(state, pIdx, lane, atk, hp) {
    const c = P(state, pIdx).lanes[lane];
    if (!c) return;
    c.atk += atk || 0;
    if (c.atk < 0) c.atk = 0;
    c.maxHp += hp || 0;
    c.hp += hp || 0;
    if (c.maxHp < 1) c.maxHp = 1;
    emit(state, { t: 'buff', p: pIdx, lane, atk: atk || 0, hp: hp || 0, cAtk: c.atk, cHp: c.hp });
  }

  function destroyCreature(state, ownerIdx, lane) {
    const c = P(state, ownerIdx).lanes[lane];
    if (!c) return;
    c.rebornUsed = true; c.reborn = 0;
    c.hp = 0;
    emit(state, { t: 'destroy', p: ownerIdx, lane, name: c.name });
  }

  function cleanupDeaths(state, ctxExtra) {
    let guard = 0;
    while (state.winner == null && guard++ < 20) {
      let died = false;
      for (let pi = 0; pi < 2; pi++) {
        const p = P(state, pi);
        for (let lane = 0; lane < 5; lane++) {
          const c = p.lanes[lane];
          if (!c || c.hp > 0) continue;
          // reborn
          if (c.reborn > 0 && !c.rebornUsed && !c.silenced) {
            c.rebornUsed = true; c.hp = c.reborn;
            emit(state, { t: 'reborn', p: pi, lane, hp: c.hp, name: c.name });
            continue;
          }
          // die
          p.lanes[lane] = null;
          if (!c.isToken) p.cemetery.push({ iid: c.iid, id: c.cid });
          emit(state, { t: 'death', p: pi, lane, cid: c.cid, name: c.name, isToken: c.isToken, attr: c.attr });
          died = true;
          log(state, c.name + ' 파괴 (' + p.name + ')');
          if (!c.isToken && !c.silenced) {
            const def = MD.CARD[c.cid];
            const L = def && def.lv[c.lv - 1];
            if (L && L.death && L.death.length) {
              applyOps(state, pi, L.death, Object.assign({ self: c }, ctxExtra || {}), c);
            }
          }
          if (state.winner != null) return;
        }
      }
      if (!died) break;
    }
  }

  /* ---------- effect interpreter ---------- */
  function livingEnemies(state, actorIdx) {
    const e = P(state, foe(actorIdx)), out = [];
    for (let l = 0; l < 5; l++) if (e.lanes[l]) out.push(l);
    return out;
  }
  function livingAllies(state, actorIdx) {
    const me = P(state, actorIdx), out = [];
    for (let l = 0; l < 5; l++) if (me.lanes[l]) out.push(l);
    return out;
  }
  function randomN(state, arr, n) {
    const a = arr.slice();
    shuffle(state, a);
    return a.slice(0, Math.max(0, n));
  }

  function applyOps(state, actorIdx, ops, ctx, selfCreature) {
    ctx = ctx || {};
    const me = actorIdx, en = foe(actorIdx);
    const selfAttr = ctx.attr || (selfCreature && selfCreature.attr) || (MD.CARD[ctx.cid] && MD.CARD[ctx.cid].attr);
    for (const op of (ops || [])) {
      if (state.winner != null) break;
      switch (op.op) {
        case 'dmgChosen': {
          if (ctx.targetLane != null) {
            const dealt = damageCreature(state, en, ctx.targetLane, op.v, { magic: true });
            if (ctx.chosenSnap && ctx.chosenSnap.lane === ctx.targetLane && ctx.targetSide === 'enemy') { /* keep */ }
            cleanupDeaths(state);
          }
          break;
        }
        case 'dmgRandomEnemy': {
          const lanes = randomN(state, livingEnemies(state, actorIdx), op.n || 1);
          lanes.forEach(l => damageCreature(state, en, l, op.v, { magic: true }));
          cleanupDeaths(state);
          break;
        }
        case 'dmgRandomEnemyFromChosenAtk': {
          const base = (ctx.chosenSnap ? ctx.chosenSnap.atk : 0) + (op.bonus || 0);
          if (base > 0) {
            const lanes = randomN(state, livingEnemies(state, actorIdx), op.n || 1);
            lanes.forEach(l => damageCreature(state, en, l, base, { magic: true }));
            cleanupDeaths(state);
          }
          break;
        }
        case 'dmgAllEnemy': {
          livingEnemies(state, actorIdx).forEach(l => damageCreature(state, en, l, op.v, { magic: true }));
          cleanupDeaths(state);
          break;
        }
        case 'chain': {
          if (ctx.targetLane != null) {
            const t = ctx.targetLane;
            damageCreature(state, en, t, op.v, { magic: true });
            [t - 1, t + 1].forEach(l => { if (l >= 0 && l < 5 && P(state, en).lanes[l]) damageCreature(state, en, l, op.v2, { magic: true }); });
            cleanupDeaths(state);
          }
          break;
        }
        case 'dmgEnemyHero': { damageHero(state, en, op.v, { magic: true }); break; }
        case 'healHero': { healHero(state, me, op.v); break; }
        case 'healChosenAlly': {
          if (ctx.targetLane != null) {
            const c = P(state, me).lanes[ctx.targetLane];
            if (c) { const b = c.hp; c.hp = Math.min(c.maxHp, c.hp + op.v); emit(state, { t: 'heal', p: me, lane: ctx.targetLane, amount: c.hp - b, hp: c.hp }); }
          }
          break;
        }
        case 'healAllAllyCreatures': {
          livingAllies(state, actorIdx).forEach(l => {
            const c = P(state, me).lanes[l]; if (!c) return;
            const b = c.hp; c.hp = Math.min(c.maxHp, c.hp + op.v);
            if (c.hp > b) emit(state, { t: 'heal', p: me, lane: l, amount: c.hp - b, hp: c.hp });
          });
          break;
        }
        case 'buffChosenAlly': { if (ctx.targetLane != null) buffCreature(state, me, ctx.targetLane, op.atk, op.hp); break; }
        case 'buffAllAlly': { livingAllies(state, actorIdx).forEach(l => buffCreature(state, me, l, op.atk, op.hp)); break; }
        case 'buffRandomAlly': {
          randomN(state, livingAllies(state, actorIdx), op.n || 1).forEach(l => buffCreature(state, me, l, op.atk, op.hp));
          break;
        }
        case 'debuffChosenEnemy': {
          if (ctx.targetLane != null) buffCreature(state, en, ctx.targetLane, op.atk, 0);
          break;
        }
        case 'grantKeywordChosenAlly': {
          if (ctx.targetLane != null) {
            const c = P(state, me).lanes[ctx.targetLane];
            if (c) { c.kw[op.kw] = true; emit(state, { t: 'buff', p: me, lane: ctx.targetLane, atk: 0, hp: 0, kw: op.kw, cAtk: c.atk, cHp: c.hp }); }
          }
          break;
        }
        case 'grantKeywordAllAlly': {
          livingAllies(state, actorIdx).forEach(l => {
            const c = P(state, me).lanes[l]; if (!c) return;
            c.kw[op.kw] = true; emit(state, { t: 'buff', p: me, lane: l, atk: 0, hp: 0, kw: op.kw, cAtk: c.atk, cHp: c.hp });
          });
          break;
        }
        case 'regenChosen': {
          if (ctx.targetLane != null) { const c = P(state, me).lanes[ctx.targetLane]; if (c) { c.regen += op.v; emit(state, { t: 'buff', p: me, lane: ctx.targetLane, atk: 0, hp: 0, cAtk: c.atk, cHp: c.hp }); } }
          break;
        }
        case 'mresChosen': {
          if (ctx.targetLane != null) { const c = P(state, me).lanes[ctx.targetLane]; if (c) { c.mres = Math.max(c.mres, op.v); emit(state, { t: 'buff', p: me, lane: ctx.targetLane, atk: 0, hp: 0, cAtk: c.atk, cHp: c.hp }); } }
          break;
        }
        case 'purifyChosen': {
          if (ctx.targetLane != null) {
            const c = P(state, me).lanes[ctx.targetLane];
            if (c) {
              c.poison = 0; c.atk += op.atk || 0; c.maxHp += op.hp || 0; c.hp += op.hp || 0;
              c.regen += op.regen || 0; if (op.mres) c.mres = Math.max(c.mres, op.mres);
              emit(state, { t: 'purify', p: me, lane: ctx.targetLane, cAtk: c.atk, cHp: c.hp });
            }
          }
          break;
        }
        case 'destroyChosenAlly': {
          if (ctx.targetLane != null) { destroyCreature(state, me, ctx.targetLane); cleanupDeaths(state); }
          break;
        }
        case 'destroyRandomEnemy': {
          const lanes = randomN(state, livingEnemies(state, actorIdx), 1);
          lanes.forEach(l => destroyCreature(state, en, l));
          cleanupDeaths(state);
          break;
        }
        case 'destroyWeakRandomEnemy': {
          const cand = livingEnemies(state, actorIdx).filter(l => P(state, en).lanes[l].atk <= op.maxAtk);
          randomN(state, cand, 1).forEach(l => destroyCreature(state, en, l));
          cleanupDeaths(state);
          break;
        }
        case 'destroyStrongestEnemy': {
          let best = -1, ba = -1;
          livingEnemies(state, actorIdx).forEach(l => { const c = P(state, en).lanes[l]; if (c.atk > ba) { ba = c.atk; best = l; } });
          if (best >= 0) destroyCreature(state, en, best);
          cleanupDeaths(state);
          break;
        }
        case 'transformChosenEnemy': {
          if (ctx.targetLane != null) {
            const lane = ctx.targetLane;
            const c = P(state, en).lanes[lane];
            if (c && MD.TOKENS[op.token]) {
              const tok = mkCreature(state, en, op.token, 1, {});
              tok.silenced = true; tok.summonedTurn = state.turn;
              P(state, en).lanes[lane] = tok;
              emit(state, { t: 'transform', p: en, lane, cid: op.token, name: tok.name, atk: tok.atk, hp: tok.hp });
            }
          }
          break;
        }
        case 'silenceChosenEnemy': {
          if (ctx.targetLane != null) {
            const c = P(state, en).lanes[ctx.targetLane];
            if (c) {
              c.silenced = true; c.kw = { guard: false, rush: false, vamp: false, pierce: false };
              c.regen = 0; c.mres = 0; c.reborn = 0;
              emit(state, { t: 'silence', p: en, lane: ctx.targetLane });
            }
          }
          break;
        }
        case 'poisonChosenEnemy': {
          if (ctx.targetLane != null) {
            const c = P(state, en).lanes[ctx.targetLane];
            if (c) { c.poison += op.v; emit(state, { t: 'poisoned', p: en, lane: ctx.targetLane, v: op.v }); }
          }
          break;
        }
        case 'poisonAdjacentEnemies': {
          if (ctx.targetLane != null) {
            [ctx.targetLane - 1, ctx.targetLane + 1].forEach(l => {
              if (l < 0 || l > 4) return; const c = P(state, en).lanes[l];
              if (c) { c.poison += op.v; emit(state, { t: 'poisoned', p: en, lane: l, v: op.v }); }
            });
          }
          break;
        }
        case 'poisonAllEnemy': {
          livingEnemies(state, actorIdx).forEach(l => { const c = P(state, en).lanes[l]; c.poison += op.v; emit(state, { t: 'poisoned', p: en, lane: l, v: op.v }); });
          break;
        }
        case 'addRes': {
          const a = op.attr || selfAttr;
          if (a) { P(state, me).res[a] += op.v; emit(state, { t: 'res', p: me, attr: a, v: op.v }); }
          break;
        }
        case 'drainEnemyRes': {
          const ep = P(state, en);
          for (let i = 0; i < op.v; i++) {
            let best = null, bv = 0;
            ATTRS.forEach(a => { if (ep.res[a] > bv) { bv = ep.res[a]; best = a; } });
            if (!best) break;
            ep.res[best] -= 1;
            emit(state, { t: 'res', p: en, attr: best, v: -1 });
          }
          break;
        }
        case 'discardRandomEnemy': {
          const ep = P(state, en);
          for (let i = 0; i < (op.n || 1); i++) {
            if (!ep.hand.length) break;
            const k = randInt(state, ep.hand.length);
            const card = ep.hand.splice(k, 1)[0];
            ep.cemetery.push(card);
            emit(state, { t: 'enemyDiscard', p: en, id: card.id });
          }
          break;
        }
        case 'recallRandom': {
          const mp = P(state, me);
          for (let i = 0; i < (op.n || 1); i++) {
            if (!mp.cemetery.length) break;
            const k = randInt(state, mp.cemetery.length);
            const card = mp.cemetery.splice(k, 1)[0];
            mp.hand.push(mkHandCard(state, card.id));
            emit(state, { t: 'recalled', p: me, id: card.id });
          }
          break;
        }
        case 'recallAttr': {
          const mp = P(state, me);
          for (let i = 0; i < (op.n || 1); i++) {
            const cands = mp.cemetery.filter(c => MD.CARD[c.id] && MD.CARD[c.id].attr === op.attr);
            if (!cands.length) break;
            const card = pickRand(state, cands);
            const k = mp.cemetery.findIndex(c => c.iid === card.iid);
            mp.cemetery.splice(k, 1);
            mp.hand.push(mkHandCard(state, card.id));
            emit(state, { t: 'recalled', p: me, id: card.id });
          }
          break;
        }
        case 'summonToken': {
          const order = [2, 1, 3, 0, 4];
          const mp = P(state, me);
          let placed = 0;
          for (let i = 0; i < (op.count || 1); i++) {
            const lane = order.find(l => !mp.lanes[l]);
            if (lane == null) break;
            const tok = mkCreature(state, me, op.token, 1, { kw: op.kw });
            tok.summonedTurn = state.turn;
            mp.lanes[lane] = tok;
            emit(state, { t: 'summon', p: me, lane, iid: tok.iid, cid: tok.cid, lv: 1, name: tok.name, isToken: true, atk: tok.atk, hp: tok.hp, kw: op.kw || [] });
            placed++;
          }
          break;
        }
        case 'bounceChosenAlly': {
          if (ctx.targetLane != null) {
            const mp = P(state, me), c = mp.lanes[ctx.targetLane];
            if (c) {
              ctx.chosenSnap = { atk: c.atk, hp: c.hp, name: c.name, defId: c.cid };
              mp.lanes[ctx.targetLane] = null;
              if (!c.isToken) mp.hand.push(mkHandCard(state, c.cid));
              emit(state, { t: 'bounce', p: me, lane: ctx.targetLane, name: c.name });
            }
          }
          break;
        }
        case 'reviveFromCemetery': {
          const mp = P(state, me);
          const cands = mp.cemetery.filter(c => MD.CARD[c.id] && MD.CARD[c.id].type === 'creature');
          if (!cands.length) break;
          for (let i = 0; i < (op.n || 1); i++) {
            const pickC = cands.splice(randInt(state, cands.length), 1)[0];
            const k = mp.cemetery.findIndex(c => c.iid === pickC.iid);
            if (k >= 0) mp.cemetery.splice(k, 1);
            const order = [2, 1, 3, 0, 4];
            const lane = order.find(l => !mp.lanes[l]);
            if (lane == null) { mp.cemetery.push(pickC); break; }
            const rc = mkCreature(state, me, pickC.id, mp.lv, { kw: op.kw || [] });
            rc.summonedTurn = state.turn - 1; // 부활한 크리처는 즉시 공격 가능
            rc.hp = Math.max(1, Math.ceil(rc.maxHp * (op.hpPct || 100) / 100));
            mp.lanes[lane] = rc;
            emit(state, { t: 'summon', p: me, lane, iid: rc.iid, cid: pickC.id, lv: mp.lv, name: rc.name, atk: rc.atk, hp: rc.hp, revived: true, attr: rc.attr });
          }
          cleanupDeaths(state);
          break;
        }
        default: break;
      }
    }
  }

  /* ---------- play validation ---------- */
  E.canGather = function (state, pIdx, attr) {
    const p = P(state, pIdx);
    return state.winner == null && state.active === pIdx && !p.actionUsed && ATTRS.includes(attr);
  };
  E.canLevelUp = function (state, pIdx) {
    const p = P(state, pIdx);
    if (state.winner != null || state.active !== pIdx || p.actionUsed || p.lv >= 3) return false;
    return totalRes(p) >= LV_RES[p.lv - 1];
  };
  E.levelReq = function (lv) { return lv >= 3 ? null : LV_RES[lv - 1]; };
  E.recallCost = RECALL_COST;
  E.canRecall = function (state, pIdx) {
    const p = P(state, pIdx);
    return state.winner == null && state.active === pIdx && !p.actionUsed && p.cemetery.length > 0 && totalRes(p) >= RECALL_COST;
  };
  E.cardCostNow = function (state, pIdx, id) {
    const p = P(state, pIdx);
    const def = MD.CARD[id];
    return def.lv[p.lv - 1].cost;
  };
  E.canPlay = function (state, pIdx, iid) {
    const p = P(state, pIdx);
    if (state.winner != null || state.active !== pIdx || p.actionUsed) return false;
    const h = p.hand.find(x => x.iid === iid); if (!h) return false;
    const def = MD.CARD[h.id]; const L = def.lv[p.lv - 1];
    if ((p.res[def.attr] || 0) < L.cost) return false;
    if (def.type === 'creature' && !p.lanes.some(l => !l)) return false; // board full
    if (def.type === 'spell') {
      if (L.target === 'enemyCreature' && livingEnemies(state, pIdx).length === 0) return false;
      if (L.target === 'allyCreature' && livingAllies(state, pIdx).length === 0) return false;
    }
    return true;
  };

  /* ---------- apply action ---------- */
  E.applyAction = function (state, pIdx, action) {
    if (state.winner != null) return { ok: false, error: 'ended' };
    if (state.active !== pIdx) return { ok: false, error: 'not_your_turn' };
    const p = P(state, pIdx);
    if (action.type !== 'end' && p.actionUsed) return { ok: false, error: 'action_used' };
    const eventsBefore = state.seq;

    switch (action.type) {
      case 'gather': {
        if (!E.canGather(state, pIdx, action.attr)) return { ok: false, error: 'cannot_gather' };
        p.res[action.attr] += 1;
        p.actionUsed = true; p.acted = { type: 'gather', attr: action.attr };
        emit(state, { t: 'gather', p: pIdx, attr: action.attr, total: p.res[action.attr] });
        log(state, p.name + ': ' + MD.ATTRS[action.attr].name + ' 자원 수집');
        break;
      }
      case 'discard': {
        const k = p.hand.findIndex(x => x.iid === action.iid);
        if (k < 0) return { ok: false, error: 'no_card' };
        const card = p.hand.splice(k, 1)[0];
        const def = MD.CARD[card.id];
        p.cemetery.push(card);
        p.res[def.attr] += 2;
        p.actionUsed = true; p.acted = { type: 'discard', id: card.id };
        emit(state, { t: 'discard', p: pIdx, iid: card.iid, id: card.id, attr: def.attr, res: p.res[def.attr] });
        log(state, p.name + ': ' + def.name + ' 버리기 → ' + MD.ATTRS[def.attr].name + ' +2');
        break;
      }
      case 'levelup': {
        if (!E.canLevelUp(state, pIdx)) return { ok: false, error: 'cannot_levelup' };
        p.lv += 1;
        p.maxHp = LV_HP[p.lv - 1];
        p.hp = Math.min(p.maxHp, p.hp + LEVELUP_HEAL);
        const attrs = new Set(deckAttrs(p.deck));
        ATTRS.forEach(a => { if (p.res[a] > 0) attrs.add(a); });
        attrs.forEach(a => { p.res[a] += 1; });
        p.actionUsed = true; p.acted = { type: 'levelup', lv: p.lv };
        emit(state, { t: 'levelup', p: pIdx, lv: p.lv, hp: p.hp, maxHp: p.maxHp });
        log(state, p.name + ': 영웅 Lv.' + p.lv + ' 레벨 업!');
        break;
      }
      case 'recall': {
        if (!E.canRecall(state, pIdx)) return { ok: false, error: 'cannot_recall' };
        // pay RECALL_COST greedily from largest pools
        let remain = RECALL_COST;
        while (remain > 0) {
          let best = null, bv = 0;
          ATTRS.forEach(a => { if (p.res[a] > bv) { bv = p.res[a]; best = a; } });
          if (!best) break;
          p.res[best] -= 1; remain--;
        }
        const n = p.cemetery.length;
        p.cemetery.forEach(c => p.hand.push(mkHandCard(state, c.id)));
        p.cemetery = [];
        p.actionUsed = true; p.acted = { type: 'recall', n };
        emit(state, { t: 'recall', p: pIdx, n });
        log(state, p.name + ': 묘지 재생! 카드 ' + n + '장을 손패로');
        break;
      }
      case 'play': {
        const k = p.hand.findIndex(x => x.iid === action.iid);
        if (k < 0) return { ok: false, error: 'no_card' };
        const card = p.hand[k];
        const def = MD.CARD[card.id];
        const L = def.lv[p.lv - 1];
        if ((p.res[def.attr] || 0) < L.cost) return { ok: false, error: 'no_res' };
        if (def.type === 'creature') {
          if (action.lane == null || action.lane < 0 || action.lane > 4) return { ok: false, error: 'no_lane' };
          if (p.lanes[action.lane]) return { ok: false, error: 'lane_full' };
          p.res[def.attr] -= L.cost;
          p.hand.splice(k, 1);
          const c = mkCreature(state, pIdx, card.id, p.lv);
          c.summonedTurn = state.turn;
          p.lanes[action.lane] = c;
          p.actionUsed = true; p.acted = { type: 'play', id: card.id, lane: action.lane };
          emit(state, { t: 'summon', p: pIdx, lane: action.lane, iid: c.iid, cid: card.id, lv: p.lv, name: def.name, atk: c.atk, hp: c.hp, cost: L.cost, attr: def.attr });
          log(state, p.name + ': ' + def.name + ' Lv.' + p.lv + ' 소환 (' + (action.lane + 1) + '번 레인)');
          if (L.entry && L.entry.length) {
            applyOps(state, pIdx, L.entry, { cid: card.id, attr: def.attr, self: c }, c);
            cleanupDeaths(state);
          }
        } else {
          // spell target validation
          const tgt = L.target || 'none';
          let targetLane = null;
          if (tgt === 'enemyCreature') {
            if (action.targetLane == null || !P(state, foe(pIdx)).lanes[action.targetLane]) return { ok: false, error: 'bad_target' };
            targetLane = action.targetLane;
          } else if (tgt === 'allyCreature') {
            if (action.targetLane == null || !p.lanes[action.targetLane]) return { ok: false, error: 'bad_target' };
            targetLane = action.targetLane;
          }
          p.res[def.attr] -= L.cost;
          p.hand.splice(k, 1);
          p.actionUsed = true; p.acted = { type: 'play', id: card.id };
          emit(state, { t: 'spell', p: pIdx, cid: card.id, lv: p.lv, name: def.name, attr: def.attr, targetLane, targetSide: tgt === 'enemyCreature' ? 'enemy' : (tgt === 'allyCreature' ? 'ally' : null), cost: L.cost });
          log(state, p.name + ': ' + def.name + ' Lv.' + p.lv + ' 주문');
          applyOps(state, pIdx, L.eff, { cid: card.id, attr: def.attr, targetLane, targetSide: tgt === 'enemyCreature' ? 'enemy' : 'ally' }, null);
          cleanupDeaths(state);
          p.cemetery.push({ iid: card.iid, id: card.id });
        }
        break;
      }
      default: return { ok: false, error: 'unknown_action' };
    }
    return { ok: true, events: state.events.filter(e => e.seq > eventsBefore) };
  };

  /* ---------- combat ---------- */
  E.canAttackNow = function (state, pIdx, c) {
    if (!c) return false;
    if (c.attacked) return false;
    if (state.turn === 1) return false; // 선공 첫 턴 공격 제약 (속공 포함)
    if (c.summonedTurn < state.turn) return true;
    if (c.kw.rush && state.turn > 1) return true;
    return false;
  };

  function guardIntercept(state, defP, lane) {
    // adjacent guard creatures (excluding the lane's own creature being attacked)
    const mp = P(state, defP);
    const cands = [];
    [lane - 1, lane + 1].forEach(l => {
      if (l < 0 || l > 4) return;
      const g = mp.lanes[l];
      if (g && g.kw.guard) cands.push({ lane: l, hp: g.hp, atk: g.atk });
    });
    if (!cands.length) return null;
    cands.sort((a, b) => (b.hp - a.hp) || (a.lane - b.lane));
    return cands[0].lane;
  }

  E.endTurn = function (state, pIdx) {
    if (state.winner != null) return { ok: false, error: 'ended' };
    if (state.active !== pIdx) return { ok: false, error: 'not_your_turn' };
    const eventsBefore = state.seq;
    const atkP = pIdx, defP = foe(pIdx);
    const me = P(state, atkP), enemy = P(state, defP);

    // 1) attacks left -> right
    for (let lane = 0; lane < 5; lane++) {
      if (state.winner != null) break;
      const c = me.lanes[lane];
      if (!c || !E.canAttackNow(state, atkP, c) || c.atk <= 0) continue;
      let target = { kind: enemy.lanes[lane] ? 'creature' : 'hero', lane: lane };
      if (target.kind === 'creature' && !enemy.lanes[lane].kw.guard) {
        const gi = guardIntercept(state, defP, lane);
        if (gi != null) target = { kind: 'creature', lane: gi, intercepted: true };
      } else if (target.kind === 'hero') {
        const gi = guardIntercept(state, defP, lane);
        if (gi != null) target = { kind: 'creature', lane: gi, intercepted: true };
      }
      c.attacked = true;
      if (target.kind === 'hero') {
        emit(state, { t: 'attack', atkP, atkLane: lane, tgtSide: 'hero', tgtLane: -1, atk: c.atk, defAtk: 0 });
        damageHero(state, defP, c.atk, { phys: true });
        if (c.kw.vamp) healHero(state, atkP, c.atk);
        cleanupDeaths(state);
      } else {
        const tc = enemy.lanes[target.lane];
        if (!tc) continue;
        emit(state, { t: 'attack', atkP, atkLane: lane, tgtSide: 'creature', tgtLane: target.lane, atk: c.atk, defAtk: tc.atk, intercepted: !!target.intercepted });
        const defBefore = tc.hp;
        // attacker hits defender
        damageCreature(state, defP, target.lane, c.atk, { magic: false });
        if (c.kw.pierce) {
          const excess = Math.max(0, c.atk - Math.max(0, defBefore));
          if (excess > 0) damageHero(state, defP, excess, { phys: true });
        }
        if (c.kw.vamp) healHero(state, atkP, Math.min(c.atk, Math.max(0, defBefore)));
        // defender counterattacks
        if (tc.atk > 0) {
          const atkBefore = c.hp;
          damageCreature(state, atkP, lane, tc.atk, { magic: false });
          if (tc.kw.pierce) {
            const excess2 = Math.max(0, tc.atk - Math.max(0, atkBefore));
            if (excess2 > 0) damageHero(state, atkP, excess2, { phys: true });
          }
          if (tc.kw.vamp) healHero(state, defP, Math.min(tc.atk, Math.max(0, atkBefore)));
        }
        cleanupDeaths(state);
      }
    }

    // 2) end-of-turn effects on attacker's creatures (poison, regen)
    if (state.winner == null) {
      for (let lane = 0; lane < 5; lane++) {
        const c = me.lanes[lane];
        if (!c) continue;
        if (c.poison > 0) {
          c.hp -= c.poison;
          emit(state, { t: 'poisonTick', p: atkP, lane, amount: c.poison, hp: c.hp });
        }
        if (c.regen > 0 && c.hp > 0 && c.hp < c.maxHp) {
          const b = c.hp; c.hp = Math.min(c.maxHp, c.hp + c.regen);
          emit(state, { t: 'regenTick', p: atkP, lane, amount: c.hp - b, hp: c.hp });
        }
      }
      cleanupDeaths(state);
    }

    // clear fresh flags for all creatures
    for (let pi = 0; pi < 2; pi++) P(state, pi).lanes.forEach(c => { if (c) c.fresh = false; });

    if (state.winner == null) {
      emit(state, { t: 'turnEnd', p: atkP });
      state.active = defP;
      state.turn += 1;
      applyTurnStart(state, state.active);
      emit(state, { t: 'turnStart', p: state.active, turn: state.turn });
    }
    return { ok: true, events: state.events.filter(e => e.seq > eventsBefore) };
  };

  /* ---------- AI ---------- */
  function evalCreatureValue(c) { return c.atk * 1.15 + c.hp * 0.75 + (c.kw.guard ? 1.5 : 0) + (c.kw.rush ? 1.2 : 0) + (c.kw.vamp ? 1.2 : 0) + (c.kw.pierce ? 1.0 : 0) + c.regen * 1.2; }

  function findLaneFor(state, pIdx, c, smart) {
    const me = P(state, pIdx), en = P(state, foe(pIdx));
    const empties = [0, 1, 2, 3, 4].filter(l => !me.lanes[l]);
    if (!empties.length) return null;
    if (!smart) return empties[Math.floor(Math.random() * empties.length)];
    let best = empties[0], bs = -99;
    empties.forEach(l => {
      let s = 0;
      const e = en.lanes[l];
      if (e) {
        if (c.atk >= e.hp) s += 3; // can kill
        if (e.atk >= c.hp) s -= 2.5; // dies to counter
        else if (c.atk >= e.hp) s += 2; // survives & kills
        s += (c.kw.guard ? 1 : -1) * (e.atk * 0.3);
      } else {
        s += 1.2 + (c.kw.rush ? 2 : 0) + (c.hp * 0.05);
        // danger from adjacent enemy with guard...
      }
      if (c.kw.guard) s += (2 - Math.abs(l - 2)) * 0.8;
      s += Math.random() * 0.4;
      if (s > bs) { bs = s; best = l; }
    });
    return best;
  }

  function aiChooseTarget(state, pIdx, cardId, lv, smart) {
    const def = MD.CARD[cardId], L = def.lv[lv - 1];
    if (L.target === 'enemyCreature') {
      const lanes = livingEnemies(state, pIdx);
      if (!lanes.length) return null;
      if (!smart) return lanes[Math.floor(Math.random() * lanes.length)];
      // prefer: killable creature (highest value), else highest atk
      const en = P(state, foe(pIdx));
      let best = lanes[0], bs = -99;
      lanes.forEach(l => {
        const c = en.lanes[l];
        const dmg = (L.eff.find(o => o.op === 'dmgChosen' || o.op === 'chain')) ? (L.eff.find(o => o.op === 'dmgChosen' || o.op === 'chain').v) : 0;
        let s = 0;
        if (dmg >= c.hp) s += 8 + c.atk * 0.5; else s += dmg * 0.6;
        if (c.kw.guard) s += 1;
        s += c.atk * 0.5;
        if (s > bs) { bs = s; best = l; }
      });
      return best;
    }
    if (L.target === 'allyCreature') {
      const lanes = livingAllies(state, pIdx);
      if (!lanes.length) return null;
      if (!smart) return lanes[Math.floor(Math.random() * lanes.length)];
      const me = P(state, pIdx);
      let best = lanes[0], bs = -99;
      lanes.forEach(l => {
        const c = me.lanes[l];
        let s = 0;
        const isHeal = L.eff.some(o => o.op === 'healChosenAlly' || o.op === 'buffChosenAlly' && (o.hp || 0) > 0);
        const isSac = L.eff.some(o => o.op === 'destroyChosenAlly');
        const isBounce = L.eff.some(o => o.op === 'bounceChosenAlly');
        if (isSac) s = -(c.atk + c.hp) * 0.4 + (c.kw.reborn ? 4 : 0);
        else if (isBounce) s = c.atk * 1.1 + (c.isToken ? 3 : 0) - c.hp * 0.2;
        else if (isHeal) s = (c.maxHp - c.hp) * 1.0 + c.atk * 0.4;
        if (s > bs) { bs = s; best = l; }
      });
      return best;
    }
    return 0;
  }

  E.aiChoose = function (state, pIdx, difficulty) {
    const p = P(state, pIdx), enemy = P(state, foe(pIdx));
    if (state.winner != null || state.active !== pIdx || p.actionUsed) return null;
    const diff = difficulty || p.aiLevel || 'master';
    const lv = p.lv;
    const cands = [];

    // --- gather candidates ---
    ATTRS.forEach(a => {
      if (p.res[a] < 9) cands.push({ action: { type: 'gather', attr: a }, score: 2.2 + (p.res[a] === 0 ? 0.3 : 0) });
    });
    // gather bonus for attributes needed by near-affordable cards
    p.hand.forEach(h => {
      const def = MD.CARD[h.id], L = def.lv[lv - 1];
      const need = L.cost - (p.res[def.attr] || 0);
      if (need > 0 && need <= 3) {
        const c = cands.find(c => c.action.type === 'gather' && c.action.attr === def.attr);
        if (c) c.score = Math.max(c.score, 3.4 - need * 0.5 + (def.type === 'creature' ? 0.3 : 0));
      }
    });

    // --- level up (highest priority: makes every hand card stronger) ---
    if (E.canLevelUp(state, pIdx)) {
      cands.push({ action: { type: 'levelup' }, score: p.lv === 1 ? 12.5 : 13.0 });
    }
    // gather bonus when close to the next level-up threshold
    const nextReq = E.levelReq(p.lv);
    if (nextReq && nextReq - totalRes(p) <= 2) {
      cands.filter(c => c.action.type === 'gather').forEach(c => { c.score = Math.max(c.score, 5.2); });
      cands.filter(c => c.action.type === 'discard').forEach(c => { c.score = Math.max(c.score, 4.8); });
    }
    // --- recall (only useful when the hand is getting thin) ---
    if (E.canRecall(state, pIdx) && p.cemetery.length >= 2) {
      const handBonus = p.hand.length <= 5 ? 1.6 : (p.hand.length <= 7 ? 0.4 : -1.5);
      cands.push({ action: { type: 'recall' }, score: 2.6 + Math.min(1.8, p.cemetery.length * 0.35) + handBonus + (totalRes(p) >= 6 ? 0.8 : 0) });
    }
    // --- discard ---
    if (p.hand.length >= 2) {
      // discard the least useful affordable-ish card for +2 res
      const sorted = p.hand.slice().sort((a, b) => {
        const la = MD.CARD[a.id].lv[lv - 1], lb = MD.CARD[b.id].lv[lv - 1];
        const va = (la.atk || 0) + (la.hp || 0) * 0.6 + la.cost * 0.8;
        const vb = (lb.atk || 0) + (lb.hp || 0) * 0.6 + lb.cost * 0.8;
        return va - vb;
      });
      const needDisc = p.hand.length >= 4 ? 0.9 : 0;
      cands.push({ action: { type: 'discard', iid: sorted[0].iid }, score: 2.0 + needDisc });
    }
    // --- plays ---
    p.hand.forEach(h => {
      const def = MD.CARD[h.id], L = def.lv[lv - 1];
      if ((p.res[def.attr] || 0) < L.cost) return;
      if (def.type === 'creature') {
        if (!p.lanes.some(l => !l)) return;
        let val = L.atk * 1.15 + L.hp * 0.75 + (L.def || 0) * 0.8 - L.cost * 0.35;
        (L.kw || []).forEach(k => { if (k.startsWith('guard')) val += 1.2; if (k.startsWith('rush')) val += 1.0; if (k.startsWith('vamp')) val += 1.0; if (k.startsWith('pierce')) val += 0.8; if (k.startsWith('regen')) val += 1.0; if (k.startsWith('mres')) val += 0.5; if (k.startsWith('reborn')) val += 1.0; });
        if (L.entry) val += L.entry.length * 1.1;
        if (L.death) val += L.death.length * 0.8;
        val += 1.2; // tempo: a body on board
        cands.push({ action: { type: 'play', iid: h.iid, lane: findLaneFor(state, pIdx, { atk: L.atk, hp: L.hp, kw: { guard: (L.kw || []).includes('guard'), rush: (L.kw || []).includes('rush') } }, diff !== 'beginner') }, score: val, isCreature: true });
      } else {
        const tgt = L.target || 'none';
        let targetLane = null;
        if (tgt !== 'none') {
          targetLane = aiChooseTarget(state, pIdx, h.id, lv, diff === 'master');
          if (targetLane == null) return;
        }
        let val = 0;
        const eff = L.eff || [];
        eff.forEach(o => {
          if (o.op === 'dmgChosen' || o.op === 'chain') {
            const tc = tgt === 'enemyCreature' ? enemy.lanes[targetLane] : null;
            if (tc) { val += (o.v >= tc.hp) ? (6 + tc.atk * 0.6 + tc.hp * 0.3) : o.v * 0.9; if (o.op === 'chain') val += 1.5; }
          } else if (o.op === 'dmgRandomEnemy') val += o.v * 0.8 * (livingEnemies(state, pIdx).length ? 1 : 0);
          else if (o.op === 'dmgAllEnemy') val += o.v * 0.9 * livingEnemies(state, pIdx).length;
          else if (o.op === 'dmgEnemyHero') val += o.v * (enemy.hp <= o.v ? 3 : 1.0);
          else if (o.op === 'healHero') val += (p.maxHp - p.hp > 0 ? Math.min(o.v, p.maxHp - p.hp) * 0.45 : 0.2);
          else if (o.op === 'buffChosenAlly') val += (o.atk * 1.1 + o.hp * 0.7) + (tgt === 'allyCreature' ? 0 : 0);
          else if (o.op === 'buffAllAlly') val += (o.atk * 1.0 + o.hp * 0.6) * Math.max(1, livingAllies(state, pIdx).length);
          else if (o.op === 'healChosenAlly') val += 1.0;
          else if (o.op === 'destroyChosenAlly') val -= 2.2;
          else if (o.op === 'destroyStrongestEnemy' || o.op === 'destroyRandomEnemy') val += livingEnemies(state, pIdx).length ? 6 : 0;
          else if (o.op === 'destroyWeakRandomEnemy') val += livingEnemies(state, pIdx).some(l => enemy.lanes[l].atk <= o.maxAtk) ? 5 : 0;
          else if (o.op === 'silenceChosenEnemy') val += tgt === 'enemyCreature' && enemy.lanes[targetLane] ? 2.5 : 0;
          else if (o.op === 'poisonChosenEnemy' || o.op === 'poisonAllEnemy') val += 1.4;
          else if (o.op === 'addRes') val += 1.0;
          else if (o.op === 'recallRandom' || o.op === 'recallAttr') val += Math.min(o.n, p.cemetery.length) * 0.9;
          else if (o.op === 'summonToken') val += 1.8 * (o.count || 1);
          else if (o.op === 'drainEnemyRes') val += 1.2;
          else if (o.op === 'discardRandomEnemy') val += enemy.hand.length ? 1.8 : 0;
          else if (o.op === 'bounceChosenAlly') val += tgt === 'allyCreature' && p.lanes[targetLane] ? p.lanes[targetLane].atk * 0.8 : 0;
          else if (o.op === 'purifyChosen') val += 1.2;
          else if (o.op === 'reviveFromCemetery') val += p.cemetery.some(c => MD.CARD[c.id] && MD.CARD[c.id].type === 'creature') && livingAllies(state, pIdx).length < 5 ? 5.5 : 0;
          else if (o.op === 'grantKeywordChosenAlly') val += 0.9;
        });
        val -= L.cost * 0.3;
        cands.push({ action: { type: 'play', iid: h.iid, targetLane }, score: val });
      }
    });

    // --- saving toward the next level-up: hold resources instead of spending them ---
    {
      const req = E.levelReq(p.lv);
      const dist = req ? req - totalRes(p) : 99;
      if (dist > 0 && dist <= 3) {
        cands.forEach(c => {
          if (c.action.type === 'gather') c.score = Math.max(c.score, dist === 1 ? 7.2 : dist === 2 ? 6.4 : 5.7);
          else if (c.action.type === 'discard') c.score = Math.max(c.score, dist === 1 ? 6.8 : 6.0);
          else if (c.action.type === 'play') c.score -= 2.4;
          else if (c.action.type === 'recall') c.score -= 3;
        });
      }
    }

    // --- lethal check: if we can deal lethal with current board, end turn now unless a play helps ---
    let boardDmg = 0;
    for (let l = 0; l < 5; l++) {
      const c = p.lanes[l];
      if (c && E.canAttackNow(state, pIdx, c)) {
        if (enemy.lanes[l]) {
          if (c.atk >= enemy.lanes[l].hp + (enemy.lanes[l].kw.guard ? 0 : 0)) boardDmg += 0; // blocked by creature (no pierce)
          if (c.kw.pierce) boardDmg += Math.max(0, c.atk - enemy.lanes[l].hp);
        } else {
          // guard intercept risk
          const gi = guardIntercept(state, foe(pIdx), l);
          if (gi == null) boardDmg += c.atk;
        }
      }
    }
    // direct burn lethal
    let burn = 0;
    p.hand.forEach(h => {
      const def = MD.CARD[h.id], L = def.lv[lv - 1];
      if (def.type === 'spell' && (p.res[def.attr] || 0) >= L.cost) {
        (L.eff || []).forEach(o => { if (o.op === 'dmgEnemyHero') burn += o.v; });
      }
    });

    if (diff === 'beginner') {
      // 55% random among a subset
      if (Math.random() < 0.55) {
        const plays = cands.filter(c => c.action.type === 'play');
        const gathers = cands.filter(c => c.action.type === 'gather');
        const others = cands.filter(c => c.action.type === 'discard');
        const pool = [].concat(plays, plays, gathers, others);
        if (pool.length) return pool[Math.floor(Math.random() * pool.length)].action;
        return { type: 'gather', attr: 'G' in p.res ? 'G' : ATTRS[0] };
      }
      cands.forEach(c => { c.score += Math.random() * 2.5 - 1.2; });
    } else if (diff === 'intermediate') {
      cands.forEach(c => { c.score += Math.random() * 1.2 - 0.6; });
    }

    // If board lethal is enough, prefer ending turn (score baseline)
    let endScore = 1.2;
    if (boardDmg + burn >= enemy.hp && enemy.hp > 0) endScore = boardDmg >= enemy.hp ? 99 : endScore;
    cands.push({ action: null, score: endScore });

    cands.sort((a, b) => b.score - a.score);
    let best = cands[0];
    // beginner never recalls
    if (diff === 'beginner' && best.action && best.action.type === 'recall') {
      cands = cands.filter(c => !c.action || c.action.type !== 'recall');
      best = cands.sort((a, b) => b.score - a.score)[0];
    }
    return best.action;
  };

  /* ---------- misc ---------- */
  E.describeAction = function (state, pIdx, action) {
    if (!action) return '턴 종료';
    if (action.type === 'gather') return MD.ATTRS[action.attr].name + ' 자원 수집';
    if (action.type === 'discard') return '카드 버리기';
    if (action.type === 'levelup') return '레벨 업';
    if (action.type === 'recall') return '묘지 재생';
    if (action.type === 'play') return '카드 사용';
    return action.type;
  };

  E.hpClass = function (p) { return p.hp / p.maxHp; };

  MD.Engine = E;
})(window.MD);
