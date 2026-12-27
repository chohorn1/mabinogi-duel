/* ============================================================
   마비노기 듀얼: 에린 아레나 — 전투 엔진 (순수 로직)
   원작 「마비노기 듀얼」 규칙 반영:
     · 행동 횟수 = 영웅 레벨 (Lv.1=1 / Lv.2=2 / Lv.3=3)
     · 경험치로 레벨 업 (Lv.1→2 = 6, Lv.2→3 = 14)
     · 매 턴 시작 시 덱 속성마다 자원 +1 (선공 첫 턴 제외 · 4~5속성 덱은 무작위 최대 3속성까지만)
     · 자원 얻기 = 덱 속성 중 무작위 +1 / 버리기 = 그 속성 +1
     · 묘지 재생 = 묘지 장수만큼 HP 지불, 묘지 카드 전부 손패로 (+무덤 비용)
     · 전투 = 공격측 일방 공격 (반격 없음), 피해 = 공격력 - 방어력,
              맞은 크리처의 방어력은 1~공격력 사이 무작위로 감소
     · 영웅 시작 HP 25, 레벨 업 시 현재 HP의 25%(올림)만큼 최대·현재 HP 증가
   ============================================================ */
(function (MD) {
  'use strict';
  const E = {};
  const ATTRS = ['G', 'M', 'L', 'D', 'N'];
  const START_HP = 25;
  const LV_XP = [6, 14];        // Lv.1→2, Lv.2→3 필요 경험치
  const LEVELUP_HP_PCT = 0.25;  // 현재 HP의 25% (올림)만큼 최대 HP 증가
  const MAX_RES = 20;           // 속성당 최대 자원
  const MAX_EVENTS = 200;
  let killCtx = null;           // 처치 경험치 문맥 { killer, via: 'melee'|'spell'|'ranged', by }
  /* v55: 5속성 장착형 장비 5종 op (applyOps · anyCreature 대상) */
  const EQUIP_OPS = { holySword: 1, arcGrimoire: 1, dragonArmor: 1, worldtreeShield: 1, obsidianScythe: 1 };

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
    /* v95: 변종 카드(속성 변종 포함)도 덱 속성 집합에 포함 — Proxy 없이도 MD.cardAttrOf 가 해석 */
    (deck || []).forEach(id => { const a = (MD.cardAttrOf ? MD.cardAttrOf(id) : null) || ((MD.CARD[id] || {}).attr); if (a) s.add(a); });
    return ATTRS.filter(a => s.has(a));
  }
  E.deckAttrs = deckAttrs;
  function playerAttrs(p) { return (p.attrs && p.attrs.length) ? p.attrs : deckAttrs(p.deck); }

  function emit(state, ev) {
    ev.seq = ++state.seq;
    state.events.push(ev);
    if (state.events.length > MAX_EVENTS) state.events.splice(0, state.events.length - MAX_EVENTS);
  }
  function log(state, text) {
    state.log.push({ turn: state.turn, text });
    if (state.log.length > 60) state.log.shift();
  }
  E.log = log;

  function cardDef(id) { return MD.CARD[id] || MD.TOKENS[id]; }
  function cardLv(id, lv) {
    const d = cardDef(id);
    if (d && d.lv) return d.lv[lv - 1];
    return d;
  }
  E.cardLv = cardLv;

  function mkHandCard(state, id, graveCost) {
    return { iid: 'h' + (state.iid++), id: id, graveCost: graveCost || 0 };
  }


  /* ---------- v63: 전투 중 커스텀 융합·레벨업 각성 제거 (원작 전장 룰) ----------
     · 손패 카드 2장 합체(융합)는 전투 중 쓸 수 없다: canFuseHand → 항상 false · applyAction 'fuse' → fuse_disabled
     · 영웅 레벨업 시 다른 카드로 각성하지 않는다: applyEvolutions → no-op
     · 보조 영구 공방(v54~v59)은 MD.FUSIONS · Core.fusePermanent/evolvePermanent 쪽에서 그대로 유지
     · v56 조건부 변신(스카하·타르라크·데이빗·유르겐·한조)은 원작 기믹이라 그대로 유지 */
  function fusionRecipe() { return null; }
  E.fusionRecipe = fusionRecipe;
  function canFuseHand() { return false; }
  E.canFuseHand = canFuseHand;

  function evolveCardDef(def, heroLv) {
    if (!def || !def.evolveOnHeroLevel || !def.evolveTo) return null;
    if (heroLv < def.evolveOnHeroLevel) return null;
    const to = MD.CARD[def.evolveTo];
    if (!to) return null;
    return { toId: def.evolveTo, toDef: to };
  }

  function transformCreature(state, pIdx, lane, toId, reason, extra) {
    const p = P(state, pIdx); if (!p) return null;
    const c = p.lanes[lane]; if (!c || !toId) return null;
    const toDef = MD.CARD[toId]; if (!toDef) return null;
    if (c.cid === toId) return c;
    const fromId = c.cid, fromName = c.name;
    const oldMax = c.maxHp || 1; const oldHp = c.hp || 1;
    const heroLv = p.lv || 1;
    const nc = mkCreature(state, pIdx, toId, heroLv, { graveCost: c.graveCost || 0 });
    // preserve runtime state
    nc.iid = c.iid; nc.summonedTurn = c.summonedTurn; nc.fresh = c.fresh; nc.attacked = c.attacked;
    nc.attacksThisTurn = c.attacksThisTurn || 0; nc.firstStrike = !!c.firstStrike;
    nc.poison = c.poison || 0; nc.silenced = !!c.silenced;
    nc.turnAge = (c.turnAge || 0);
    // preserve HP damage proportionally / at least 1
    const lost = Math.max(0, oldMax - oldHp);
    nc.hp = Math.max(1, (nc.maxHp || 1) - lost);
    if (nc.hp > nc.maxHp) nc.hp = nc.maxHp;
    p.lanes[lane] = nc;
    emit(state, Object.assign({ t: 'transform', p: pIdx, lane: lane, iid: nc.iid, from: fromId, to: toId, name: nc.name, fromName: fromName, atk: nc.atk, hp: nc.hp, maxHp: nc.maxHp, def: nc.def || 0, reason: reason || 'transform' }, extra || {}));
    log(state, p.name + ': ' + fromName + ' → ' + nc.name + (reason ? ' (' + reason + ')' : ''));
    return nc;
  }

  function applyTurnTransforms(state, pIdx) {
    const p = P(state, pIdx); if (!p) return;
    for (let lane = 0; lane < 5; lane++) {
      const c = p.lanes[lane]; if (!c || c.isToken) continue;
      const def = MD.CARD[c.cid]; if (!def) continue;
      // cyclic transform (e.g. day/night witch)
      if (def.cycleTransformTo && (def.cycleTurns || 2) > 0) {
        c.turnAge = (c.turnAge || 0) + 1;
        if (c.turnAge >= (def.cycleTurns || 2)) {
          c.turnAge = 0;
          transformCreature(state, pIdx, lane, def.cycleTransformTo, def.cycleReason || 'cycle');
          continue;
        }
      }
      // age transform (one-way after N turns)
      if (def.ageTransformTo && (def.ageTurns || 0) > 0) {
        c.turnAge = (c.turnAge || 0) + 1;
        if (c.turnAge >= def.ageTurns) {
          transformCreature(state, pIdx, lane, def.ageTransformTo, def.ageReason || 'age');
          continue;
        }
      }
    }
  }
  E.applyTurnTransforms = applyTurnTransforms;

  function applyEvolutions(state, pIdx, reason) {
    const p = P(state, pIdx); if (!p) return;
    const heroLv = p.lv || 1;
    // hand
    for (let i = 0; i < p.hand.length; i++) {
      const h = p.hand[i]; if (!h) continue;
      const def = MD.CARD[h.id]; const ev = evolveCardDef(def, heroLv);
      if (!ev) continue;
      const fromId = h.id, fromName = def.name;
      h.id = ev.toId;
      emit(state, { t: 'evolve', p: pIdx, where: 'hand', iid: h.iid, from: fromId, to: ev.toId, name: ev.toDef.name, fromName: fromName, reason: reason || 'levelup' });
      log(state, p.name + ': ' + fromName + ' → ' + ev.toDef.name + ' 각성!');
    }
    // field
    for (let lane = 0; lane < 5; lane++) {
      const c = p.lanes[lane]; if (!c || c.isToken) continue;
      const def = MD.CARD[c.cid]; const ev = evolveCardDef(def, heroLv);
      if (!ev) continue;
      const fromId = c.cid, fromName = c.name;
      const oldMax = c.maxHp || 1; const oldHp = c.hp || 1;
      const nc = mkCreature(state, pIdx, ev.toId, heroLv, { graveCost: c.graveCost || 0 });
      // preserve runtime state
      nc.iid = c.iid; nc.summonedTurn = c.summonedTurn; nc.fresh = c.fresh; nc.attacked = c.attacked;
      nc.poison = c.poison || 0; nc.silenced = !!c.silenced;
      // preserve HP damage proportionally
      const lost = Math.max(0, oldMax - oldHp);
      nc.hp = Math.max(1, (nc.maxHp || 1) - lost);
      if (nc.hp > nc.maxHp) nc.hp = nc.maxHp;
      p.lanes[lane] = nc;
      emit(state, { t: 'evolve', p: pIdx, where: 'field', lane: lane, iid: nc.iid, from: fromId, to: ev.toId, name: nc.name, fromName: fromName, atk: nc.atk, hp: nc.hp, maxHp: nc.maxHp, def: nc.def || 0, reason: reason || 'levelup' });
      log(state, p.name + ': ' + fromName + ' → ' + nc.name + ' 각성! (' + (lane+1) + '번 레인)');
    }
  }
  E.applyEvolutions = applyEvolutions;
  function mkCreature(state, ownerIdx, id, lv, opts) {
    opts = opts || {};
    const p = P(state, ownerIdx);
    const d = MD.TOKENS[id];
    const isTok = !!d;
    const def = isTok ? d : MD.CARD[id];
    const c = {
      iid: 'c' + (state.iid++), cid: id, name: def.name, attr: def.attr, art: def.art || ('assets/cards/' + id + '.webp'),
      lv: lv || 1, isToken: isTok, atk: 0, hp: 0, maxHp: 0, def: 0, graveCost: opts.graveCost || 0,
      /* v63: 변종 카드 표시 (배지·로그용) — null 이면 기본 카드 */
      variant: def.variant || null, baseId: def.baseId || null, baseName: def.name,
      kw: { guard: false, rush: false, vamp: false, pierce: false, ignoreGuard: false, ambush: false },
      regen: 0, mres: 0, reborn: 0, rebornUsed: false, poison: 0, silenced: false, poisonImmune: false, turnAge: 0,
      /* v24: 광란(필드마법) · 마검 광란 · 2회 공격 · 연사 · 방어 무시 · 턴 성장 · 턴 종료 광역 */
      frenzy: 0, bladeFrenzy: null, doubleStrike: false, multiHitNum: 1, ignoreDef: false, turnAtkGrow: 0, turnDefGrow: 0, turnAoeEnemy: 0,
      /* v37 시너지 확장팩 크리처 패시브 */
      turnRes: null, attackBuff: null, spellTrigger: null, spellReflect: 0, turnHealHero: 0, healBuff: null,
      atkPerGrave: null, graveBonus: 0, onEnemyDeath: null, turnHpGrow: 0, poisonStrike: 0, poisonThorns: 0, thorns: 0, turnRandomEnemy: 0,
      /* v55: 5속성 장착형 장비 상태 (성검 · 아크 마도서 · 용의 갑옷 · 세계수의 방패 · 흑요석 낫) */
      holySword: null, holyJudgment: null, manaOverload: null, attackDelay: 0, rootRot: null, killHarvest: null, obsidianRage: false, obsidianBleed: null,
      /* v56: 순환·조건부 변신 패시브 (스카하 · 타르라크 · 데이빗 · 유르겐 · 한조) */
      transformAfterTurns: null, transformTurns: 0, transformJustSet: false, fatalUsed: false, immortalMin1: false,
      onAttackMaxHpGrow: 0, turnHeal: 0, turnHealFull: false, turnHealAllAlly: 0, turnEndFrontDmg: 0,
      witchHarvest: null, onFatalTransform: null, onSpellTargetSwapLog: null, formOf: null,
      summonedTurn: state.turn, fresh: true, attacked: false, tag: opts.tag || ''
    };
    /* v56: 레벨 스케일 토큰(변신 폼) 지원 — 토큰 def.lv 가 있으면 레벨로 스탯을 읽는다 */
    /* v64: +1 변종 Lv.4 변신 — 토큰도 Lv.2→Lv.3 외삽(토큰 Lv.4) 스탯을 쓴다 (opts.lv4) */
    const Lt = isTok
      ? ((opts.lv4 && MD.variantExtrapolateLevel && def.lv && def.lv.length >= 3)
          ? MD.variantExtrapolateLevel(def.lv[1], def.lv[2], { withCost: false, gatherTargets: true, pairs: [] })
          : ((def.lv && def.lv[Math.max(1, Math.min(3, lv || 1)) - 1]) || def))
      : def.lv[(lv || 1) - 1];
    c.lv4 = !!((Lt && Lt.lv4) || (isTok && opts.lv4));
    if (isTok) {
      c.atk = Lt.atk; c.hp = Lt.hp; c.maxHp = Lt.hp; c.def = Lt.def || 0;
      (Lt.kw || []).forEach(k => parseKw(c, k));
    } else {
      const L = Lt;
      c.atk = L.atk; c.hp = L.hp; c.maxHp = L.hp; c.def = L.def || 0;
      (L.kw || []).forEach(k => parseKw(c, k));
    }
    if (opts.kw) opts.kw.forEach(k => parseKw(c, k));
    /* v24: 특수 크리처 능력 (용사 3인방 · 용사냥꾼) 복사 */
    if (!isTok) {
      const Lc = def.lv[(lv || 1) - 1] || {};
      c.doubleStrike = !!Lc.doubleStrike;
      c.multiHitNum = Array.isArray(Lc.multiHit) ? (Lc.multiHit[(lv || 1) - 1] || 1) : (Lc.multiHit || 1);
      c.ignoreDef = !!Lc.ignoreDef;
      c.turnAtkGrow = Lc.turnAtkGrow || 0;
      c.turnDefGrow = Lc.turnDefGrow || 0;
      c.turnAoeEnemy = Lc.turnAoeEnemy || 0;
      /* v37 시너지 확장팩 크리처 패시브 복사 */
      c.turnRes = Lc.turnRes ? { attr: Lc.turnRes.attr || def.attr, v: Lc.turnRes.v || 0 } : null;
      c.attackBuff = Lc.attackBuff ? { atk: Lc.attackBuff.atk || 0, hp: Lc.attackBuff.hp || 0, def: Lc.attackBuff.def || 0 } : null;
      c.spellTrigger = Lc.spellTrigger ? { res: Lc.spellTrigger.res || 0, dmgRandom: Lc.spellTrigger.dmgRandom || 0 } : null;
      c.spellReflect = Lc.spellReflect || 0;
      c.turnHealHero = Lc.turnHealHero || 0;
      c.healBuff = Lc.healBuff ? { atk: Lc.healBuff.atk || 0, hp: Lc.healBuff.hp || 0 } : null;
      c.atkPerGrave = Lc.atkPerGrave ? { per: Lc.atkPerGrave.per || 1, cap: Lc.atkPerGrave.cap || 0 } : null;
      c.onEnemyDeath = Lc.onEnemyDeath ? { res: Lc.onEnemyDeath.res || 0, heroDmg: Lc.onEnemyDeath.heroDmg || 0 } : null;
      c.turnHpGrow = Lc.turnHpGrow || 0;
      c.poisonStrike = Lc.poisonStrike || 0;
      c.poisonThorns = Lc.poisonThorns || 0;
      c.thorns = Lc.thorns || 0;
      c.turnRandomEnemy = Lc.turnRandomEnemy || 0;
    }
    /* v56: 순환·조건부 변신 패시브 — 본체 카드·변신 폼 토큰 모두 Lc(카드 레벨 정의 또는 토큰 def.lv[k]/def)에서 복사 */
    {
      const Lc = isTok ? (Lt || def) : (def.lv[(lv || 1) - 1] || {});
      c.immortalMin1 = !!Lc.immortalMin1;
      c.onAttackMaxHpGrow = Lc.onAttackMaxHpGrow || 0;
      c.turnHeal = Lc.turnHeal || 0;
      c.turnHealFull = !!Lc.turnHealFull;
      /* v66: 성탄의 약속 — 매 내 턴 시작 시 아군 전체(자신 포함) 체력 +N */
      c.turnHealAllAlly = Lc.turnHealAllAlly || 0;
      c.turnEndFrontDmg = Lc.turnEndFrontDmg || 0;
      c.witchHarvest = Lc.witchHarvest ? Object.assign({}, Lc.witchHarvest) : null;
      c.onFatalTransform = Lc.onFatalTransform ? Object.assign({}, Lc.onFatalTransform) : null;
      c.onSpellTargetSwapLog = Lc.onSpellTargetSwapLog ? Object.assign({}, Lc.onSpellTargetSwapLog) : null;
      c.formOf = def.formOf || null;
      /* v82: ⚡ 필드 결계(fieldAura) — 크리처 등장 시 전장 결계 전개 */
      c.fieldAura = Lc.fieldAura || def.fieldAura || null;
      /* v65: 시간의 수호자 — 시간의 가호(timeAegis) 패시브 (카드 최상위 필드 def.timeAegis) */
      c.timeAegis = !isTok && !!(def.timeAegis || Lc.timeAegis);
      if (Lc.transformAfterTurns) {
        c.transformAfterTurns = Object.assign({}, Lc.transformAfterTurns);
        c.transformTurns = c.transformAfterTurns.turns || 1;
      }
    }
    // boss passive board buff
    if (p.passive && p.passive.boardBuff) {
      c.atk += p.passive.boardBuff.atk || 0;
      c.maxHp += p.passive.boardBuff.hp || 0;
      c.hp += p.passive.boardBuff.hp || 0;
    }
    /* v94: 🧬 종족 시너지 — 내 크리처 전체 스탯(+공격·최대 HP) · 키워드(부활·흡혈·수호) 부여 */
    const synE = (p.synergy && p.synergy.active && p.synergy.effects) ? p.synergy.effects : null;
    if (synE) {
      if (synE.atkAll) c.atk += synE.atkAll;
      if (synE.hpAll) { c.maxHp += synE.hpAll; c.hp += synE.hpAll; }
      if (synE.rebornAll > 0) c.reborn = Math.max(c.reborn, synE.rebornAll);
      if (synE.vampAll) c.kw.vamp = true;
      if (synE.guardAll) c.kw.guard = true;
    }
    return c;
  }
  function parseKw(c, k) {
    const [n, v] = k.split(':');
    if (n === 'guard') c.kw.guard = true;
    else if (n === 'rush') c.kw.rush = true;
    else if (n === 'vamp') c.kw.vamp = true;
    else if (n === 'pierce') c.kw.pierce = true;
    else if (n === 'ignoreGuard') c.kw.ignoreGuard = true;
    else if (n === 'ambush') c.kw.ambush = true;   /* v82: ⚡ 매복 */
    else if (n === 'regen') c.regen += (+v || 1);
    else if (n === 'mres') c.mres += (+v || 1);
    else if (n === 'reborn') c.reborn = Math.max(c.reborn, +v || 1);
  }
  E.parseKw = parseKw;

  function mkPlayer(state, o, idx) {
    const hero = MD.PLAYER_HERO;
    const hand = [];
    (o.deck || []).slice(0, 12).forEach((id, k) => hand.push(mkHandCard(state, id, 0)));
    /* v63: 덱 변종 페널티 — 변종 1장당 시작 HP -1 · 레벨업 HP 회복률 -2%p (하한 +10%) */
    const vp = MD.variantPenaltyOf ? MD.variantPenaltyOf(o.deck || []) : { count: 0, startHp: START_HP, startHpPenalty: 0, levelupPct: LEVELUP_HP_PCT };
    const startHp = Math.max(1, START_HP - (vp.count || 0) * ((MD.VARIANT_PENALTY && MD.VARIANT_PENALTY.hpPerCard) || 1));
    const lvPct = Math.max((MD.VARIANT_PENALTY && MD.VARIANT_PENALTY.levelupMinPct) || 0.10, LEVELUP_HP_PCT - (vp.count || 0) * ((MD.VARIANT_PENALTY && MD.VARIANT_PENALTY.levelupPctPerCard) || 0.02));
    const pl = {
      idx: idx,
      uid: o.uid || ('p' + idx), name: o.name || ('플레이어 ' + (idx + 1)), heroName: o.heroName || hero.name,
      heroImg: o.heroImg || hero.img, isAI: !!o.isAI, aiLevel: o.ai || 'master',
      lv: 1, xp: 0, hp: startHp, maxHp: startHp, variantCount: vp.count || 0, levelupHpPct: lvPct,
      res: { G: 0, M: 0, L: 0, D: 0, N: 0 },
      attrs: deckAttrs(o.deck),
      lanes: [null, null, null, null, null], hand: hand, cemetery: [], deck: (o.deck || []).slice(0, 12), deckName: o.deckName || '덱',
      passive: o.passive || null, heroClass: o.heroClass || '',
      /* v81: 🎭 영웅 스킨(초상 + 고유 필살기) — 매 전투 1회, 내 턴 자유 행동(행동 소모 0) */
      heroSkin: o.heroSkin || '', heroSkillUsed: false,
      actionsLeft: 1, actionsMax: 1, acted: null,
      nextTurnRes: []
    };
    /* v94: 🧬 종족·속성 이중 시너지 — 덱 12장 전원 같은 종족(+지정 속성)이면 p.synergy 활성(활성 시에만 effects 적용) */
    pl.synergy = (MD.deckSynergy ? MD.deckSynergy(o.deck || []) : null);
    return pl;
  }

  /* ---------- 자원 지급 (원작 규칙) ---------- */
  function addRes(p, attr, v) {
    if (!attr || !v) return 0;
    const before = p.res[attr] || 0;
    p.res[attr] = Math.min(MAX_RES, Math.max(0, before + v));
    return p.res[attr] - before;
  }
  // 게임 시작 시 초기 자원 (선공/후공 · 덱 속성 수)
  // 1속성: 선공 3 / 후공 4 · 2속성: 선공 3(2+1) / 후공 5(3+2) · 3속성: 선공 2 / 후공 5(2+2+1)
  function grantInitialResources(state, p, isFirst) {
    const attrs = playerAttrs(p).slice();
    const n = attrs.length;
    if (!n) return;
    const apply = (a, v) => { addRes(p, a, v); };
    if (n === 1) { apply(attrs[0], isFirst ? 3 : 4); return; }
    shuffle(state, attrs);
    if (n === 2) {
      if (isFirst) { apply(attrs[0], 2); apply(attrs[1], 1); }
      else { apply(attrs[0], 3); apply(attrs[1], 2); }
      return;
    }
    // 3속성
    if (isFirst) { apply(attrs[0], 2); }
    else { apply(attrs[0], 2); apply(attrs[1], 2); apply(attrs[2], 1); }
  }
  // 레벨 업 시 추가 자원: 1속성 +3 / 2속성 +2·+1 / 3속성 무작위 하나 +2
  function grantLevelUpResources(state, p) {
    const attrs = playerAttrs(p).slice();
    const n = attrs.length;
    const gained = [];
    if (!n) return gained;
    const give = (a, v) => { const d = addRes(p, a, v); if (d) gained.push({ attr: a, v: d }); };
    if (n === 1) give(attrs[0], 3);
    else if (n === 2) { shuffle(state, attrs); give(attrs[0], 2); give(attrs[1], 1); }
    else { give(pickRand(state, attrs), 2); }
    return gained;
  }

  /* ============================================================
     v47: 특수 승리/패배 조건 훅 (H1~H15) · setup · scriptedAi · 요일 효과
     · objective / setup / scriptedAi / dayEffect 가 없으면 기존 동작 100% 동일
     ============================================================ */
  function resolveDayEffect(v) {
    if (v == null || v === false) return null;
    if (v === true || v === 'today') return (MD.dayEffectToday ? MD.dayEffectToday() : new Date().getDay());
    if (typeof v === 'number' && v >= 0 && v <= 6) return Math.floor(v);
    if (typeof v === 'string' && v !== '') { const n = Number(v); if (!isNaN(n) && n >= 0 && n <= 6) return Math.floor(n); }
    return null;
  }
  E.resolveDayEffect = resolveDayEffect;

  /* H15: 승패 확정 단일화 — 이유 코드 hp / fatigue / objective / objectiveFail / turnLimit / forfeit */
  function finishWith(state, winner, reason, extra) {
    if (!state || state.winner != null) return false;
    state.winner = winner;
    state.winReason = reason || 'hp';
    if (extra) state.winExtra = extra;
    emit(state, { t: 'win', p: winner, reason: state.winReason });
    const wp = P(state, winner);
    log(state, (wp ? wp.name : '') + ' 승리!' + (state.winReason && state.winReason !== 'hp' ? ' [' + state.winReason + ']' : ''));
    return true;
  }
  E.finishWith = finishWith;

  function scriptedCfg(state) { return (state && state.meta && state.meta.scriptedAi) ? state.meta.scriptedAi : null; }
  function scriptedIdx(state) {
    const sa = scriptedCfg(state); if (!sa) return -1;
    if (sa.for != null) return sa.for;
    if (state.obj) return state.obj.owner ^ 1;
    return 1;
  }
  function scriptedSkipAttack(state, pIdx) {
    const sa = scriptedCfg(state); if (!sa) return false;
    if (scriptedIdx(state) !== pIdx) return false;
    if (sa.mode === 'passive' || sa.skipAttack) return true;
    if (Array.isArray(sa.skipAttackTurns) && sa.skipAttackTurns.indexOf(state.aiTurns || 0) >= 0) return true;
    const tl = sa.turns && (sa.turns[state.aiTurns || 0] || sa.turns[String(state.aiTurns || 0)]);
    if (tl && !Array.isArray(tl) && tl.skipAttack) return true;
    return false;
  }

  function objGoal(def) {
    switch (def.type) {
      case 'surviveTurns': return Math.max(1, def.turns || def.count || 5);
      case 'killTarget': return Math.max(1, def.count || 1);
      case 'playCard': return Math.max(1, def.count || 1);
      case 'noHeroDamage': return Math.max(1, def.turns || def.count || 3);
      case 'heroHpAtLeast': return Math.max(1, def.turns || def.count || 3);
      case 'clearBoard': return 1;
      case 'turnLimitWin': return Math.max(1, def.turns || def.count || 10);
      case 'protectUnit': return Math.max(1, def.turns || def.count || 5);
      case 'reachLevel': return Math.max(2, def.lv || def.level || def.count || 2);
      case 'reachResource': return Math.max(1, def.total != null ? def.total : (def.count != null ? def.count : (def.amount != null ? def.amount : 10)));
      case 'summonCount': return Math.max(1, def.count || 1);
      case 'spellCount': return Math.max(1, def.count || 1);
      default: return 1;
    }
  }

  function initObjective(state, def, owner) {
    if (!def || !def.type) return null;
    const ob = {
      def: def, type: def.type, owner: (owner == null ? 0 : owner),
      done: false, failed: false, progress: 0, goal: objGoal(def),
      dmgTaken: 0, kills: 0, cardsPlayed: 0, playedIds: [],
      summons: 0, spells: 0, enemyHadCreatures: false, enemyBoardCleared: false,
      protectedIid: null, protectDef: def.unit || def.target || (def.lane != null ? { lane: def.lane } : null),
      ownerTurns: 0, rounds: 0, minHp: null, _last: ''
    };
    state.obj = ob;
    return ob;
  }

  function objTargetMatches(c, target, lane) {
    if (!target) return true;
    if (target.iid && c.iid === target.iid) return true;
    if (target.cid && c.cid === target.cid) return true;
    if (target.name && c.name === target.name) return true;
    if (target.tag && c.tag && c.tag === target.tag) return true;
    if (target.lane != null && lane === target.lane) return true;
    return false;
  }

  function objTrackPlay(state, def, card) {
    const ob = state.obj; if (!ob || ob.type !== 'playCard') return;
    const d = ob.def; let match = true;
    if (d.card) match = match && ([].concat(d.card).indexOf(card.id) >= 0);
    if (d.ids) match = match && ([].concat(d.ids).indexOf(card.id) >= 0);
    if (d.attr) match = match && def.attr === d.attr;
    if (d.kind || d.cardType) match = match && def.type === (d.kind || d.cardType);
    if (match) { ob.cardsPlayed += 1; ob.playedIds.push(card.id); }
  }

  function resolveProtected(ob, me) {
    if (ob.protectedIid) return ob.protectedIid;
    const pd = ob.protectDef; if (!pd || !me) return null;
    if (pd.iid) { ob.protectedIid = pd.iid; return pd.iid; }
    if (pd.lane != null && me.lanes[pd.lane]) { ob.protectedIid = me.lanes[pd.lane].iid; return ob.protectedIid; }
    const f = me.lanes.find(c => c && ((pd.name && c.name === pd.name) || (pd.tag && c.tag === pd.tag) || (pd.cid && c.cid === pd.cid)));
    if (f) ob.protectedIid = f.iid;
    return ob.protectedIid;
  }

  function emitObjective(state, ob) {
    const key = [ob.type, ob.done ? 1 : 0, ob.failed ? 1 : 0, ob.progress, ob.goal].join('|');
    if (key === ob._last) return;
    ob._last = key;
    emit(state, { t: 'objective', p: ob.owner, type: ob.type, done: ob.done, failed: ob.failed, progress: ob.progress, goal: ob.goal, text: E.objectiveLabel(ob) });
  }

  E.objectiveLabel = function (ob) {
    if (!ob) return '';
    const d = ob.def || {};
    const withP = (t) => t + ' (' + ob.progress + '/' + ob.goal + ')';
    let t = '';
    switch (ob.type) {
      case 'surviveTurns': t = withP((d.turns || ob.goal) + '턴 버티기'); break;
      case 'killTarget': t = '목표 격파: ' + ((d.target && (d.target.name || d.target.tag || d.target.cid)) || d.name || '적 크리처') + (ob.goal > 1 ? ' (' + ob.progress + '/' + ob.goal + ')' : ''); break;
      case 'playCard': t = withP(((d.card && MD.CARD[d.card] && MD.CARD[d.card].name) || (d.attr ? (MD.ATTRS[d.attr] ? MD.ATTRS[d.attr].name : d.attr) : '') || (d.kind === 'spell' ? '주문' : '카드')) + ' ' + ob.goal + '회 사용'); break;
      case 'noHeroDamage': t = withP('영웅 무피해 ' + ob.goal + '턴 버티기'); break;
      case 'heroHpAtLeast': t = withP('영웅 HP ' + (d.hp != null ? d.hp : d.minHp || 0) + ' 이상 유지'); break;
      case 'clearBoard': t = '상대 필드 비우기'; break;
      case 'turnLimitWin': t = withP(ob.goal + '턴 안에 적 격파'); break;
      case 'protectUnit': t = withP((d.name || '아군') + ' 보호'); break;
      case 'reachLevel': t = withP('영웅 Lv.' + ob.goal + ' 달성'); break;
      case 'reachResource': t = withP((d.attr ? (MD.ATTRS[d.attr] ? MD.ATTRS[d.attr].name : d.attr) + ' ' : '') + '자원 ' + ob.goal + ' 달성'); break;
      case 'summonCount': t = withP('소환 ' + ob.goal + '회'); break;
      case 'spellCount': t = withP('주문 ' + ob.goal + '회'); break;
      default: t = String(ob.type); break;
    }
    return t + (ob.done ? ' ✅' : (ob.failed ? ' ❌' : ''));
  };

  function checkObjective(state) {
    const ob = state.obj; if (!ob || state.winner != null) return;
    const def = ob.def || {}, me = P(state, ob.owner), en = P(state, ob.owner ^ 1);
    let win = false, fail = false, failReason = 'objectiveFail';
    const aliveEnemy = en.lanes.filter(Boolean).length;
    if (aliveEnemy > 0) ob.enemyHadCreatures = true;
    switch (ob.type) {
      case 'surviveTurns':
        ob.progress = Math.min(ob.goal, ob.rounds);
        if (ob.rounds >= ob.goal) win = true;
        break;
      case 'killTarget':
        ob.progress = Math.min(ob.goal, ob.kills);
        if (ob.kills >= ob.goal) win = true;
        if (!win && def.withinTurns) { if (ob.ownerTurns > Math.max(1, def.withinTurns)) { fail = true; failReason = 'turnLimit'; } }
        break;
      case 'playCard':
        ob.progress = Math.min(ob.goal, ob.cardsPlayed);
        if (ob.cardsPlayed >= ob.goal) win = true;
        break;
      case 'noHeroDamage':
        ob.progress = Math.min(ob.goal, ob.rounds);
        if (ob.dmgTaken > 0) fail = true;
        else if (ob.rounds >= ob.goal) win = true;
        break;
      case 'heroHpAtLeast': {
        const need = (def.hp != null ? def.hp : (def.minHp != null ? def.minHp : 0));
        ob.minHp = ob.minHp == null ? me.hp : Math.min(ob.minHp, me.hp);
        ob.progress = Math.min(ob.goal, ob.rounds);
        if (me.hp < need) fail = true;
        else if (ob.rounds >= ob.goal) win = true;
        break;
      }
      case 'clearBoard':
        ob.progress = ob.enemyBoardCleared ? 1 : 0;
        if (ob.enemyHadCreatures && aliveEnemy === 0) { ob.enemyBoardCleared = true; ob.progress = 1; win = true; }
        break;
      case 'turnLimitWin':
        ob.progress = Math.min(ob.goal, ob.ownerTurns);
        if (ob.ownerTurns > ob.goal) { fail = true; failReason = 'turnLimit'; }
        break;
      case 'protectUnit': {
        const iid = resolveProtected(ob, me);
        const alive = iid ? me.lanes.some(c => c && c.iid === iid) : false;
        if (!alive) fail = true;
        else { ob.progress = Math.min(ob.goal, ob.rounds); if (ob.rounds >= ob.goal) win = true; }
        break;
      }
      case 'reachLevel':
        ob.progress = Math.min(ob.goal, me.lv);
        if (me.lv >= ob.goal) win = true;
        break;
      case 'reachResource': {
        const cur = def.attr ? (me.res[def.attr] || 0) : totalRes(me);
        ob.progress = Math.min(ob.goal, cur);
        if (cur >= ob.goal) win = true;
        break;
      }
      case 'summonCount':
        ob.progress = Math.min(ob.goal, ob.summons);
        if (ob.summons >= ob.goal) win = true;
        break;
      case 'spellCount':
        ob.progress = Math.min(ob.goal, ob.spells);
        if (ob.spells >= ob.goal) win = true;
        break;
      default: break;
    }
    if (ob.done || ob.failed) return;
    if (win && !fail) {
      ob.done = true; ob.progress = ob.goal;
      emitObjective(state, ob);
      finishWith(state, ob.owner, 'objective', { type: ob.type });
    } else if (fail) {
      ob.failed = true;
      emitObjective(state, ob);
      finishWith(state, ob.owner ^ 1, failReason, { type: ob.type });
    } else {
      emitObjective(state, ob);
    }
  }
  E.checkObjective = checkObjective;

  /* H13: setup — 시작 필드/자원/턴/HP/레벨/경험치/손패 커스텀 */
  function applySetup(state, setup, owner) {
    if (!setup) return;
    const me = P(state, owner), en = P(state, owner ^ 1);
    if (setup.myHp != null) { me.hp = setup.myHp; me.maxHp = (setup.myMaxHp != null) ? setup.myMaxHp : Math.max(me.maxHp, me.hp); }
    else if (setup.myMaxHp != null) { me.maxHp = setup.myMaxHp; me.hp = Math.min(me.hp, me.maxHp); }
    if (setup.enemyHp != null) { en.hp = setup.enemyHp; en.maxHp = (setup.enemyMaxHp != null) ? setup.enemyMaxHp : Math.max(en.maxHp, en.hp); }
    else if (setup.enemyMaxHp != null) { en.maxHp = setup.enemyMaxHp; en.hp = Math.min(en.hp, en.maxHp); }
    if (setup.myXp != null) me.xp = setup.myXp;
    if (setup.enemyXp != null) en.xp = setup.enemyXp;
    if (setup.myLv != null) me.lv = Math.max(1, Math.min(3, setup.myLv));
    if (setup.enemyLv != null) en.lv = Math.max(1, Math.min(3, setup.enemyLv));
    if (setup.myRes) { ['G', 'M', 'L', 'D', 'N'].forEach(a => { if (setup.myRes[a] != null) me.res[a] = Math.max(0, Math.min(MAX_RES, setup.myRes[a])); }); }
    if (setup.enemyRes) { ['G', 'M', 'L', 'D', 'N'].forEach(a => { if (setup.enemyRes[a] != null) en.res[a] = Math.max(0, Math.min(MAX_RES, setup.enemyRes[a])); }); }
    if (setup.myHand) { me.hand = setup.myHand.filter(id => MD.CARD[id]).map(id => mkHandCard(state, id, 0)); }
    if (setup.enemyHand) { en.hand = setup.enemyHand.filter(id => MD.CARD[id]).map(id => mkHandCard(state, id, 0)); }
    const place = (pIdx, list) => {
      (list || []).forEach(it => {
        if (!it) return;
        const id = (typeof it === 'string') ? it : (it.card || it.id);
        if (!id || !(MD.CARD[id] || MD.TOKENS[id])) return;
        const p = P(state, pIdx);
        let lane = (it && it.lane != null) ? it.lane : p.lanes.findIndex(l => !l);
        if (lane < 0 || lane > 4 || p.lanes[lane]) { lane = p.lanes.findIndex(l => !l); if (lane < 0) return; }
        const c = mkCreature(state, pIdx, id, (it && it.lv) || 1, { kw: it && it.kw, tag: (it && it.tag) || '' });
        if (it && typeof it === 'object') {
          if (it.hp != null) { c.hp = it.hp; c.maxHp = Math.max(it.maxHp != null ? it.maxHp : it.hp, it.hp); }
          if (it.atk != null) c.atk = it.atk;
          if (it.def != null) c.def = it.def;
          if (it.name) c.name = it.name;
        }
        c.summonedTurn = 0; c.fresh = false; c.attacked = false;
        p.lanes[lane] = c;
        emit(state, { t: 'setupSummon', p: pIdx, lane, cid: c.cid, name: c.name, atk: c.atk, hp: c.hp, def: c.def, tag: c.tag || '' });
        if (state.obj && pIdx === state.obj.owner && it && (it.protected || c.tag === 'protect')) state.obj.protectedIid = c.iid;
      });
    };
    place(owner, setup.myField);
    place(owner ^ 1, setup.enemyField);
    if (state.obj) {
      state.obj.enemyHadCreatures = state.obj.enemyHadCreatures || !!en.lanes.some(Boolean);
      resolveProtected(state.obj, me);
    }
  }

  /* ---------- game creation ---------- */
  E.newGame = function (opts) {
    const firstActive = opts.firstActive != null ? opts.firstActive : 0;
    const meta = opts.meta || {};
    if (opts.scriptedAi && !meta.scriptedAi) meta.scriptedAi = opts.scriptedAi;
    const state = {
      v: 2, seed: opts.seed || 12345, rng: (opts.seed || 12345) | 0,
      turn: 1, active: firstActive, firstActive: firstActive, winner: null, seq: 0,
      winReason: null, obj: null, dayEffect: null, aiTurns: 0, fieldAura: null,
      iid: 1, events: [], log: [],
      mode: opts.mode || 'quick', meta: meta,
      players: []
    };
    state.players = [
      mkPlayer(state, { uid: opts.p0.uid, name: opts.p0.name, heroName: opts.p0.heroName, heroImg: opts.p0.heroImg, deck: opts.p0.deck, deckName: opts.p0.deckName, isAI: !!opts.p0.isAI, ai: opts.p0.ai, passive: opts.p0.passive, heroClass: opts.p0.heroClass, heroSkin: opts.p0.heroSkin }, 0),
      mkPlayer(state, { uid: opts.p1.uid, name: opts.p1.name, heroName: opts.p1.heroName, heroImg: opts.p1.heroImg, deck: opts.p1.deck, deckName: opts.p1.deckName, isAI: !!opts.p1.isAI, ai: opts.p1.ai, passive: opts.p1.passive, heroClass: opts.p1.heroClass, heroSkin: opts.p1.heroSkin }, 1)
    ];
    if (opts.p0.bossHp) { state.players[0].hp = opts.p0.bossHp; state.players[0].maxHp = opts.p0.bossHp; }
    if (opts.p1.bossHp) { state.players[1].hp = opts.p1.bossHp; state.players[1].maxHp = opts.p1.bossHp; }
    /* v90: ⚔️ 에린 로그라이크 원정 — HP 승계 (state.meta.expedition.hp/maxHp 로 내 영웅 시작 HP 설정) */
    const exInit = (meta && meta.expedition) ? meta.expedition : null;
    if (exInit) {
      const pEx = state.players[0];
      const mxEx = Math.max(1, Math.floor(Number(exInit.maxHp) || 0) || pEx.maxHp);
      pEx.maxHp = mxEx;
      const hpExRaw = (exInit.hp != null) ? Math.floor(Number(exInit.hp)) : mxEx;
      const hpEx = isFinite(hpExRaw) ? hpExRaw : mxEx;
      pEx.hp = Math.max(1, Math.min(mxEx, hpEx));
    }
    // 초기 자원 + 후공 경험치 +1
    for (let i = 0; i < 2; i++) {
      const p = state.players[i];
      grantInitialResources(state, p, i === firstActive);
      if (i !== firstActive) p.xp = 1;
    }
    /* v89: 🗼 무한의 탑 — 시련층(10의 배수) 「주문 폭주」 시작 자원 보너스 (양측 덱 속성마다 +N) */
    const twStart = (meta && meta.tower) ? meta.tower : null;
    if (twStart && twStart.startBonus) {
      const sbT = twStart.startBonus;
      for (let i = 0; i < 2; i++) {
        const pT = state.players[i];
        const giveT = (sbT && typeof sbT === 'object') ? (i === 0 ? (sbT.me != null ? sbT.me : sbT) : (sbT.enemy != null ? sbT.enemy : sbT)) : sbT;
        if (giveT) playerAttrs(pT).forEach(aT => {
          const dT = addRes(pT, aT, giveT);
          if (dT) emit(state, { t: 'towerRule', kind: 'startBonus', p: i, attr: aT, v: dT, total: pT.res[aT] });
        });
      }
    }
    // v47: 특수 조건/시작 배치/요일 효과 (없으면 기존과 100% 동일)
    const objDef = meta.objective || opts.objective || null;
    const setupDef = meta.setup || opts.setup || null;
    const objOwner = (objDef && objDef.owner != null) ? objDef.owner : ((meta.objectiveOwner != null) ? meta.objectiveOwner : ((opts.objectiveOwner != null) ? opts.objectiveOwner : 0));
    const de = resolveDayEffect(meta.dayEffect != null ? meta.dayEffect : opts.dayEffect);
    if (de != null) state.dayEffect = de;
    if (objDef) initObjective(state, objDef, objOwner);
    if (setupDef) applySetup(state, setupDef, objOwner);
    /* v91: 👹 주간 거대 보스 — 보스 HP 400 · 내 턴 10턴 제한 · 누적 딜 0 초기화 */
    const rdInit = (meta && meta.raid) ? meta.raid : null;
    if (rdInit) {
      rdInit.dmg = Math.max(0, Math.floor(Number(rdInit.dmg) || 0));
      rdInit.myTurns = 0;
      rdInit.maxTurns = Math.max(1, Math.floor(Number(rdInit.maxTurns) || 10));
      rdInit.bossHp = Math.max(1, Math.floor(Number(rdInit.bossHp) || 400));
      rdInit.cleared = !!rdInit.cleared;
      rdInit.settled = false;
    }
    /* v94: 🧬 종족·속성 이중 시너지 — 전투 시작 효과 (시작 자원 · 전투 시작 상대 영웅 피해)
       · 덱 12장 전원 같은 종족이면 기본 종족 패시브(+속성 조합 일치 시 복합 패시브 중첩) 발동 */
    for (let i = 0; i < 2; i++) {
      const ps = state.players[i], sy = ps.synergy;
      if (!sy || !sy.active) continue;
      const ef = sy.effects || {};
      Object.keys(ef.startRes || {}).forEach(function (a) {
        const dv = addRes(ps, a, ef.startRes[a]);
        if (dv) emit(state, { t: 'synergyStart', p: i, kind: 'startRes', attr: a, v: dv, total: ps.res[a], tribe: sy.tribe, combo: sy.comboId || '' });
      });
      if (ef.startEnemyDmg > 0 && state.winner == null) {
        const foeI = i ^ 1;
        const dealtS = damageHero(state, foeI, ef.startEnemyDmg, { magic: true, noXp: true, synergy: true });
        if (dealtS) emit(state, { t: 'synergyStart', p: i, kind: 'startEnemyDmg', target: foeI, amount: dealtS, hp: state.players[foeI].hp, tribe: sy.tribe, combo: sy.comboId || '' });
      }
      log(state, '🧬 종족 시너지 발동 — ' + ps.name + ': ' + sy.tribeIcon + ' ' + sy.tribeName + ' 12/12' + (sy.comboId ? (' + ' + sy.comboIcon + ' ' + sy.comboName) : ''));
      emit(state, { t: 'synergyActive', p: i, tribe: sy.tribe, tribeName: sy.tribeName, icon: sy.tribeIcon, passiveName: sy.passiveName, passiveText: sy.passiveText, comboId: sy.comboId || '', comboName: sy.comboName || '', comboIcon: sy.comboIcon || '', comboDesc: sy.comboDesc || '', effects: ef });
    }
    // 선공의 첫 턴은 자원 페이즈 생략
    applyTurnStart(state, state.active, true);
    log(state, '전투 시작! ' + P(state, 0).name + ' vs ' + P(state, 1).name);
    if (state.obj) checkObjective(state);
    /* v90: ⚔️ 에린 로그라이크 원정 — 전투 시작 유물 (첫 턴 자원 · 마나 · 회복 · 선제 일격 · 보호막) */
    if (exInit && state.winner == null) applyExpeditionStart(state, exInit);
    if (state.obj) checkObjective(state);
    return state;
  };

  function applyTurnStart(state, idx, skipRes) {
    const p = P(state, idx);
    /* v91: 👹 주간 거대 보스 — 내 턴 시작마다 내 턴 카운트 (10턴 제한 · 상단 배지 남은 턴) */
    const rdTurn = (state.meta && state.meta.raid) ? state.meta.raid : null;
    if (rdTurn && state.winner == null && idx === 0) {
      rdTurn.myTurns = Math.min(rdTurn.maxTurns || 10, Math.max(0, Math.floor(Number(rdTurn.myTurns) || 0)) + 1);
    }
    p.actionsMax = p.lv; p.actionsLeft = p.lv; p.acted = null;
    // 공격 표시 초기화
    for (let pi = 0; pi < 2; pi++) P(state, pi).lanes.forEach(c => { if (c) c.attacked = false; });
    /* v82: ⚡ 필드 결계(Field Aura) — 매 턴 시작 시 1회 발동 후 턴 수 감소, 0이면 종료 */
    if (state.fieldAura && state.winner == null) {
      const fa = state.fieldAura;
      const fdef = MD.FIELD_AURA_BY_ID ? MD.FIELD_AURA_BY_ID[fa.id] : null;
      if (fdef) {
        if (fdef.effect === 'storm') {
          emit(state, { t: 'fieldAuraTick', id: fa.id, name: fdef.name, icon: fdef.icon, owner: fa.owner, turns: fa.turns, kind: 'storm', p: idx });
          for (let piA = 0; piA < 2; piA++) {
            const plA = P(state, piA);
            for (let lA = 0; lA < 5; lA++) {
              const ca = plA.lanes[lA]; if (!ca) continue;
              damageCreature(state, piA, lA, 1, { magic: true });
            }
          }
          cleanupDeaths(state);
          if (state.winner != null) return;
        } else if (fdef.effect === 'heal') {
          const ownA = fa.owner != null ? fa.owner : idx;
          emit(state, { t: 'fieldAuraTick', id: fa.id, name: fdef.name, icon: fdef.icon, owner: ownA, turns: fa.turns, kind: 'heal', p: idx });
          const plH = P(state, ownA);
          for (let lH = 0; lH < 5; lH++) {
            const ch = plH.lanes[lH]; if (!ch || ch.silenced || ch.hp <= 0 || ch.hp >= ch.maxHp) continue;
            const bhH = ch.hp; ch.hp = Math.min(ch.maxHp, ch.hp + 1);
            if (ch.hp > bhH) { emit(state, { t: 'heal', p: ownA, lane: lH, amount: ch.hp - bhH, hp: ch.hp, aura: true }); applyHealBuff(state, ownA, lH); }
          }
        } else {
          emit(state, { t: 'fieldAuraTick', id: fa.id, name: fdef.name, icon: fdef.icon, owner: fa.owner, turns: fa.turns, kind: fdef.effect, p: idx });
        }
      }
      fa.turns = Math.max(0, (fa.turns || 0) - 1);
      if (fa.turns <= 0) {
        state.fieldAura = null;
        emit(state, { t: 'fieldAuraEnd', id: fa.id, name: fdef ? fdef.name : '' });
      }
    }
    // 턴 시작 자원: 덱 속성마다 +1 (선공 첫 턴 제외)
    // v27: 4~5속성 덱도 매 턴 자동 지급은 무작위 최대 3속성까지만 (+4~+5 폭주 차단) · 1~3속성 덱은 기존과 100% 동일
    if (!skipRes) {
      const attrs = playerAttrs(p).slice();
      if (attrs.length > 3) { shuffle(state, attrs); attrs.length = 3; }
      attrs.forEach(a => {
        const d = addRes(p, a, 1);
        if (d) emit(state, { t: 'turnRes', p: idx, attr: a, v: d, total: p.res[a] });
      });
    }
    /* v37: 황금 투자 등 — 다음 내 턴 시작 시 추가 자원 지급 */
    if (!skipRes && p.nextTurnRes && p.nextTurnRes.length) {
      const pending = p.nextTurnRes; p.nextTurnRes = [];
      pending.forEach(function (nr) {
        if (!nr || !nr.attr || !nr.v) return;
        const d = addRes(p, nr.attr, nr.v);
        if (d) emit(state, { t: 'turnRes', p: idx, attr: nr.attr, v: d, total: p.res[nr.attr], extra: true });
      });
    }
    /* v89: 🗼 무한의 탑 — 층별 특수 룰 (meta.tower)
       · boss  : 5의 배수 보스층 — 매 턴 내(적) 턴 시작 시 적 랜덤 속성 자원 +1
       · trial : 10의 배수 시련층 — 매 턴 시작 시 양측 마나 +1 (주문 폭주) */
    const twRule = (state.meta && state.meta.tower) ? state.meta.tower : null;
    if (twRule && state.winner == null && !skipRes) {
      if (twRule.manaFlood) {
        const dMF = addRes(p, 'M', twRule.manaFlood);
        if (dMF) { emit(state, { t: 'towerRule', kind: 'manaFlood', p: idx, attr: 'M', v: dMF, total: p.res.M }); log(state, '🌀 주문 폭주 — ' + p.name + ' 마나 +' + dMF); }
      }
      if (twRule.enemyRes && idx === 1) {
        const eAttrsT = playerAttrs(p).slice();
        if (eAttrsT.length) {
          const aT = pickRand(state, eAttrsT);
          const dET = addRes(p, aT, twRule.enemyRes);
          if (dET) { emit(state, { t: 'towerRule', kind: 'enemyRes', p: idx, attr: aT, v: dET, total: p.res[aT] }); log(state, '👑 보스 강화 — ' + p.name + ' ' + ((MD.ATTRS[aT] && MD.ATTRS[aT].name) || aT) + ' 자원 +' + dET); }
        }
      }
    }
    /* v90: ⚔️ 에린 로그라이크 원정 — 내 턴 시작 유물 (💗 생명의 샘 HP 회복 · 💧 마나의 크리스탈 마나 +1) */
    const exTurn = (state.meta && state.meta.expedition) ? state.meta.expedition : null;
    if (exTurn && state.winner == null && idx === 0) {
      const exHealN = exRelic(state, 'turn_heal');
      if (exHealN > 0 && p.hp > 0 && p.hp < p.maxHp) {
        const ehA = healHero(state, 0, 2 * exHealN);
        if (ehA) emit(state, { t: 'expeditionRelic', kind: 'turnHeal', p: 0, amount: ehA, hp: p.hp });
      }
      const exManaN = exRelic(state, 'turn_mana');
      if (exManaN > 0) {
        const dEM = addRes(p, 'M', exManaN);
        if (dEM) emit(state, { t: 'expeditionRelic', kind: 'turnMana', p: 0, attr: 'M', v: dEM, total: p.res.M });
      }
    }
    // 심판의 시간 (장기전 방지): 턴 30부터 양측 영웅에게 점점 커지는 피해
    if (state.turn >= 30 && state.winner == null) {
      const fat = Math.floor((state.turn - 28) / 2);
      p.hp -= fat;
      emit(state, { t: 'fatigue', p: idx, amount: fat, hp: p.hp });
      if (p.hp <= 0) {
        p.hp = 0;
        finishWith(state, idx ^ 1, 'fatigue');
        log(state, '심판의 시간 — ' + p.name + ' 패배');
      }
    }
    if (p.passive) {
      if (p.passive.resBonus && state.turn > 1) {
        addRes(p, p.passive.resBonus.attr, p.passive.resBonus.amt);
        emit(state, { t: 'passiveRes', p: idx, attr: p.passive.resBonus.attr, v: p.passive.resBonus.amt });
      }
      if (p.passive.heroRegen && p.hp > 0 && p.hp < p.maxHp) {
        const before = p.hp;
        p.hp = Math.min(p.maxHp, p.hp + p.passive.heroRegen);
        if (p.hp > before) emit(state, { t: 'heroHeal', p: idx, amount: p.hp - before, hp: p.hp, passive: true });
      }
    }
    /* v94: 🧬 종족·속성 이중 시너지 — 매 내 턴 시작 효과 (자원 · 영웅 회복 · 아군 크리처 전체 HP 회복) */
    if (p.synergy && p.synergy.active && state.winner == null) {
      const efS = p.synergy.effects || {};
      Object.keys(efS.perTurnRes || {}).forEach(function (a) {
        const dS = addRes(p, a, efS.perTurnRes[a]);
        if (dS) emit(state, { t: 'synergyTick', p: idx, kind: 'res', attr: a, v: dS, total: p.res[a], tribe: p.synergy.tribe, combo: p.synergy.comboId || '' });
      });
      if (efS.perTurnHeroHeal > 0 && p.hp > 0 && p.hp < p.maxHp) {
        const hsS = healHero(state, idx, efS.perTurnHeroHeal);
        if (hsS) emit(state, { t: 'synergyTick', p: idx, kind: 'heroHeal', amount: hsS, hp: p.hp, tribe: p.synergy.tribe });
      }
      if (efS.perTurnHealAll > 0) {
        const nHA = efS.perTurnHealAll;
        livingAllies(state, idx).forEach(function (l) {
          const a = p.lanes[l]; if (!a || a.hp <= 0 || a.hp >= a.maxHp) return;
          const bHA = a.hp; a.hp = Math.min(a.maxHp, a.hp + nHA);
          if (a.hp > bHA) { emit(state, { t: 'heal', p: idx, lane: l, amount: a.hp - bHA, hp: a.hp, synergy: true }); applyHealBuff(state, idx, l); }
        });
      }
    }
    /* v24: 🌟 원소의 수호자(속성 특화형) — 단일 속성 12장 덱이면 매 턴 시작 해당 속성 자원 +1 추가 */
    if (p.heroClass === 'guardian' && !skipRes) {
      const hAttrs = playerAttrs(p);
      if (hAttrs.length === 1) {
        const d = addRes(p, hAttrs[0], 1);
        if (d) emit(state, { t: 'heroClassRes', p: idx, attr: hAttrs[0], v: d, total: p.res[hAttrs[0]] });
      }
    }
    /* v24: 용사: 궁수/전사 — 내 턴 시작 시 공격력/방어력 성장 */
    for (let lane = 0; lane < 5; lane++) {
      const c = p.lanes[lane]; if (!c) continue;
      if (c.turnAtkGrow) { c.atk += c.turnAtkGrow; emit(state, { t: 'grow', p: idx, lane, stat: 'atk', amount: c.turnAtkGrow, cAtk: c.atk, cDef: c.def }); }
      if (c.turnDefGrow) { c.def += c.turnDefGrow; emit(state, { t: 'grow', p: idx, lane, stat: 'def', amount: c.turnDefGrow, cAtk: c.atk, cDef: c.def }); }
      if (c.silenced) continue;
      /* v37: 고목 정령 — 턴 시작 시 최대·현재 체력 성장 */
      if (c.turnHpGrow) {
        c.maxHp += c.turnHpGrow; c.hp += c.turnHpGrow;
        emit(state, { t: 'grow', p: idx, lane, stat: 'hp', amount: c.turnHpGrow, cAtk: c.atk, cDef: c.def, cHp: c.hp, cMaxHp: c.maxHp });
      }
      /* v37: 황금 징집관 · 마력 증폭기 — 턴 시작 시 자원 + */
      if (c.turnRes) {
        const aTR = c.turnRes.attr || c.attr;
        const dTR = addRes(p, aTR, c.turnRes.v);
        if (dTR) emit(state, { t: 'creatureRes', p: idx, lane, attr: aTR, v: dTR, total: p.res[aTR], name: c.name });
      }
      /* v56: 야수인: 데이빗 — 매 내 턴 시작 시 체력 2 회복 / 야수: 데이빗 — 체력 완전 회복 */
      if (c.turnHeal > 0 && c.hp > 0 && c.hp < c.maxHp) {
        const bTH = c.hp; c.hp = Math.min(c.maxHp, c.hp + c.turnHeal);
        emit(state, { t: 'heal', p: idx, lane, amount: c.hp - bTH, hp: c.hp });
        if (c.hp > bTH) applyHealBuff(state, idx, lane);
      }
      if (c.turnHealFull && c.hp > 0 && c.hp < c.maxHp) {
        const bTHF = c.hp; c.hp = c.maxHp;
        emit(state, { t: 'heal', p: idx, lane, amount: c.hp - bTHF, hp: c.hp });
        if (c.hp > bTHF) applyHealBuff(state, idx, lane);
      }
      /* v66: 성탄의 약속 — 매 내 턴 시작 시 아군 전체(자신 포함) 체력 +N (turnHealAllAlly · 침묵 시 무효) */
      if (c.turnHealAllAlly > 0 && !c.silenced && c.hp > 0) {
        const amtHA = c.turnHealAllAlly;
        livingAllies(state, idx).forEach(function (l) {
          const a = p.lanes[l]; if (!a || a.hp <= 0 || a.hp >= a.maxHp) return;
          const bHA = a.hp; a.hp = Math.min(a.maxHp, a.hp + amtHA);
          if (a.hp > bHA) {
            emit(state, { t: 'heal', p: idx, lane: l, amount: a.hp - bHA, hp: a.hp, xmas: true });
            applyHealBuff(state, idx, l);
          }
        });
      }
      /* v37: 성역의 파수꾼 — 턴 시작 시 영웅 치유 */
      if (c.turnHealHero) healHero(state, idx, c.turnHealHero);
      /* v37: 묘지 파수꾼 — 묘지의 크리처 수에 비례해 공격력 변화 */
      if (c.atkPerGrave) {
        const graveC = p.cemetery.filter(function (x) { return MD.CARD[x.id] && MD.CARD[x.id].type === 'creature'; }).length;
        const want = (c.atkPerGrave.per || 1) * Math.min(c.atkPerGrave.cap || 99, graveC);
        const delta = want - (c.graveBonus || 0);
        if (delta !== 0) {
          buffCreature(state, idx, lane, delta, 0, 0);
          c.graveBonus = want;
          emit(state, { t: 'graveGrow', p: idx, lane, amount: delta, bonus: want, cAtk: c.atk, name: c.name });
        }
      }
      /* v37: 번개 조율사 — 턴 시작 시 무작위 적 크리처 타격 */
      if (c.turnRandomEnemy) {
        const tz = randomN(state, livingEnemies(state, idx), 1);
        if (tz.length) {
          tz.forEach(function (l) { damageCreature(state, foe(idx), l, c.turnRandomEnemy, { magic: true }); });
          emit(state, { t: 'turnZap', p: idx, lane, tgtLane: tz[0], amount: c.turnRandomEnemy, name: c.name });
          cleanupDeaths(state);
          if (state.winner != null) return;
        }
      }
    }
    /* v47: 특수 조건 — 내 턴 수 증가 + scriptedAi AI 턴 수 증가/고정 카드 지급 */
    if (state.obj && idx === state.obj.owner) state.obj.ownerTurns += 1;
    if (scriptedCfg(state) && scriptedIdx(state) === idx) {
      state.aiTurns = (state.aiTurns || 0) + 1;
      const sa = scriptedCfg(state);
      if (sa.mode === 'script' && sa.turns) {
        const list = sa.turns[state.aiTurns] || sa.turns[String(state.aiTurns)];
        if (Array.isArray(list)) list.forEach(id => { if (typeof id === 'string' && MD.CARD[id]) p.hand.push(mkHandCard(state, id, 0)); });
      }
    }
    /* v47: 특수 조건 평가 (턴 시작 시점) */
    if (state.obj) checkObjective(state);
  }

  /* ============================================================
     v90: ⚔️ 에린 로그라이크 원정 — 유물 훅 (state.meta.expedition)
     meta.expedition = { stage, maxStage, relics: { relicId: count }, hp, maxHp, shield }
     · 없으면 모든 훅이 no-op → 기존 모드 동작 100% 동일
     ============================================================ */
  function exRelic(state, id) {
    const ex = (state && state.meta && state.meta.expedition) ? state.meta.expedition : null;
    if (!ex || !ex.relics || typeof ex.relics !== 'object') return 0;
    const n = Math.floor(Number(ex.relics[id]) || 0);
    return n > 0 ? n : 0;
  }
  E.expeditionRelic = exRelic;
  /* v94: 🧬 종족·속성 이중 시너지 조회 (p.synergy — 활성 시에만 effects 적용) */
  E.synergyOf = function (state, pIdx) { const p = state && state.players ? state.players[pIdx] : null; return (p && p.synergy) ? p.synergy : null; };
  function applyExpeditionStart(state, ex) {
    const p0 = P(state, 0), p1 = P(state, 1);
    if (!p0 || !p1 || state.winner != null) return;
    /* 🍀 개척자의 나침반 — 첫 턴 시작 시 무작위 덱 속성 자원 +N */
    const nRes = exRelic(state, 'first_res');
    if (nRes > 0) {
      const attrsE = playerAttrs(p0);
      if (attrsE.length) {
        const aE = pickRand(state, attrsE);
        const dE = addRes(p0, aE, nRes);
        if (dE) emit(state, { t: 'expeditionRelic', kind: 'firstRes', p: 0, attr: aE, v: dE, total: p0.res[aE] });
      }
    }
    /* ⭐ 마력의 잔불 — 첫 턴 시작 시 마나 +2 */
    const nSM = exRelic(state, 'start_mana');
    if (nSM > 0) {
      const dSM = addRes(p0, 'M', 2 * nSM);
      if (dSM) emit(state, { t: 'expeditionRelic', kind: 'startMana', p: 0, attr: 'M', v: dSM, total: p0.res.M });
    }
    /* 🌅 아침 이슬의 축복 — 전투 시작 시 HP +4 회복 */
    const nFH = exRelic(state, 'first_heal');
    if (nFH > 0 && p0.hp > 0 && p0.hp < p0.maxHp) {
      const hFH = healHero(state, 0, 4 * nFH);
      if (hFH) emit(state, { t: 'expeditionRelic', kind: 'firstHeal', p: 0, amount: hFH, hp: p0.hp });
    }
    /* 🗡 선제 일격 — 전투 시작 시 적 영웅 HP -4 (최소 1은 남긴다) */
    const nED = exRelic(state, 'start_enemy_dmg');
    if (nED > 0 && state.winner == null) {
      const amtED = Math.min(4 * nED, Math.max(0, p1.hp - 1));
      if (amtED > 0) {
        damageHero(state, 1, amtED, { magic: true, noXp: true });
        emit(state, { t: 'expeditionRelic', kind: 'startEnemyDmg', p: 1, amount: amtED, hp: p1.hp });
      }
    }
    /* ✨ 수호의 성광 — 전투 시작 시 내 영웅 보호막 3 (받는 피해를 보호막이 대신 흡수) */
    const nSH = exRelic(state, 'hero_shield');
    if (nSH > 0 && state.winner == null) {
      ex.shield = 3 * nSH;
      emit(state, { t: 'expeditionRelic', kind: 'shieldStart', p: 0, amount: ex.shield });
    }
  }

  /* ---------- 경험치 ---------- */
  function gainXp(state, pIdx, amount, reason) {
    if (!amount || pIdx == null) return;
    /* v91: 👹 주간 거대 보스 — 보스는 경험치를 얻지 않는다 (레벨업·최대 HP 증가 없음 → HP 400 고정) */
    if (state && state.meta && state.meta.raid && pIdx === 1) return;
    const p = P(state, pIdx);
    if (!p || p.lv >= 3) return; // 최대 레벨에서는 경험치를 더 쌓지 않음
    p.xp += amount;
    emit(state, { t: 'xp', p: pIdx, amount, xp: p.xp, lv: p.lv, reason: reason || '' });
  }
  E.gainXp = gainXp;

  /* ---------- damage / heal / death ---------- */
  // 원작: 피해 = 공격력(또는 주문 수치) - 방어력. 0 미만은 0.
  // 맞은 크리처의 방어력은 1 ~ 피해값(원래 수치) 사이의 무작위 수만큼 감소한다.
  /* v56: 불사(체력 1 하한) — 피해·독 틱 등으로 0 이하가 되면 1로 막아 준다 (마녀: 스카하) */
  function clampImmortal(state, ownerIdx, lane) {
    const c = P(state, ownerIdx).lanes[lane];
    if (c && c.hp <= 0 && c.immortalMin1 && !c.silenced) {
      c.hp = 1;
      emit(state, { t: 'immortal', p: ownerIdx, lane, name: c.name, hp: 1 });
      return true;
    }
    return false;
  }

  /* v56: 공통 변신 헬퍼 — 같은 레벨·같은 칸·공격 권한 승계 (transformChosenEnemy의 토큰 교체와 달리 순환 변신용) */
  function transformCreature(state, ownerIdx, lane, toId, opts) {
    opts = opts || {};
    const p = P(state, ownerIdx);
    const old = p.lanes[lane];
    if (!old) return null;
    /* v64: +1 변종 Lv.4 크리처의 변신 — 기본 카드로 돌아갈 때도 변종(+1) 유지 · 토큰은 Lv.4 외삽 스탯 */
    const lv4 = !!old.lv4;
    if (lv4 && old.variant === '+1' && MD.variantDef && MD.variantId && MD.CARD[toId] && !MD.TOKENS[toId]) {
      toId = MD.variantId(toId, '+1');
    }
    const def = MD.TOKENS[toId] || MD.CARD[toId];
    if (!def) return null;
    const lv = Math.max(1, Math.min(3, old.lv || 1));
    const nc = mkCreature(state, ownerIdx, toId, lv, { lv4: lv4 });
    /* v64: +1 변종 Lv.4 변신 — 토큰으로 변한 뒤에도 변종 출처를 유지해 복귀 변신도 variantDef Lv.4 를 쓴다 */
    if (lv4 && old.variant === '+1' && !nc.variant) { nc.variant = '+1'; nc.baseName = old.baseName || old.name; }
    /* 공격 권한 승계: 이번 턴에 이미 공격했으면 유지, 소환된 턴이면 그대로 공격 불가 */
    nc.summonedTurn = old.summonedTurn;
    nc.attacked = old.attacked;
    nc.fresh = false;
    /* 체력 정책 */
    if (opts.hpMode === 'full') {
      nc.hp = nc.maxHp;
    } else {
      nc.hp = Math.max(1, Math.min(nc.maxHp, old.hp + (opts.heal || 0)));
    }
    /* 폼 진입 카운터: 이번 턴 끝 루프에서 곧바르 다시 집계되지 않게 한다 */
    if (nc.transformAfterTurns) {
      nc.transformTurns = nc.transformAfterTurns.turns || 1;
      nc.transformJustSet = true;
    }
    p.lanes[lane] = nc;
    emit(state, { t: 'transform', p: ownerIdx, lane, cid: toId, fromCid: old.cid, name: nc.name,
                  atk: nc.atk, hp: nc.hp, def: nc.def, maxHp: nc.maxHp, lv: nc.lv,
                  prevIid: old.iid, iid: nc.iid });
    return nc;
  }

  function damageCreature(state, ownerIdx, lane, amount, opts) {
    opts = opts || {};
    const p = P(state, ownerIdx), c = p.lanes[lane];
    if (!c || state.winner != null) return 0;
    const raw = Math.max(0, Math.floor(amount || 0));
    let amt = raw;
    /* v82: 🌑 심연의 안개 — 시전자의 어둠·마법 주문 피해 +1 */
    if (opts.magic && state.fieldAura && state.fieldAura.id === 'abyss_mist' && state._auraSpellCaster != null && state._auraSpellCaster === state.fieldAura.owner) amt += 1;
    /* v65: 원소 상성 — 주문(마법) 피해에만 적용. 상성 배율은 마법 내성·방어력 차감 '전'의 원래 피해에 곱한다. */
    const elemKey = opts.magic ? (opts.elem || state._elemCtx || null) : null;
    if (elemKey && !opts.elemDone && MD.TAG_MAP && MD.TAG_MAP.elem_affinity) {
      const mul = (function () {
        const aff = MD.TAG_MAP.elem_affinity[elemKey]; if (!aff) return 1;
        const baseId = MD.cardBaseId ? MD.cardBaseId(c.cid) : c.cid;
        const tags = (c.isToken ? (MD.TAG_MAP.token_tags[baseId] || MD.TAG_MAP.token_tags[c.cid]) : MD.TAG_MAP.card_tags[baseId]) || [];
        return tags.indexOf(aff.tag) >= 0 ? aff.mul : 1;
      })();
      if (mul <= 0) {
        emit(state, { t: 'elemImmune', p: ownerIdx, lane, elem: elemKey, name: c.name });
        return 0;                                   /* 피해 0 · 방어력도 깎지 않는다 */
      }
      if (mul < 1) {
        amt = Math.max(1, Math.round(raw * mul));   /* 50% 경감: 4→2, 5→3, 6→3 */
        emit(state, { t: 'elemResist', p: ownerIdx, lane, elem: elemKey, name: c.name, pct: Math.round((1 - mul) * 100) });
      }
    }
    if (opts.magic && c.mres > 0) amt = Math.max(0, amt - c.mres);
    if (!opts.ignoreDef && c.def > 0) amt = Math.max(0, amt - c.def);
    let defLost = 0;
    if (!opts.ignoreDef && c.def > 0 && raw > 0) {
      const wear = 1 + randInt(state, raw); // 1 ~ raw
      defLost = Math.min(c.def, wear);
      c.def -= defLost;
    }
    if (amt <= 0) {
      emit(state, { t: 'blocked', p: ownerIdx, lane, amount: 0, kind: opts.magic ? 'magic' : 'phys', defLost, def: c.def });
      return 0;
    }
    const before = c.hp;
    c.hp -= amt;
    emit(state, { t: 'dmg', p: ownerIdx, lane, amount: amt, hp: c.hp, kind: opts.magic ? 'magic' : 'phys', def: c.def, defLost });
    /* v56: 마녀: 스카하 — 불사(체력 1 미만으로 내려가지 않음 · 파괴 효과 destroyCreature 는 막지 않는다) */
    if (c.hp <= 0 && c.immortalMin1 && !c.silenced) {
      c.hp = 1;
      emit(state, { t: 'immortal', p: ownerIdx, lane, name: c.name, hp: 1 });
    }
    /* v37: 비전 수호령 — 주문(마법) 피해를 받고 살아 있으면 상대 영웅에게 반사 피해 */
    if (opts.magic && c.spellReflect && c.hp > 0 && !c.silenced) {
      emit(state, { t: 'spellReflect', p: ownerIdx, lane, amount: c.spellReflect, name: c.name });
      damageHero(state, ownerIdx ^ 1, c.spellReflect, { magic: true });
    }
    /* 선택 카드 전용: 마법 피해를 받고 살아 있으면 변신 */
    if (opts.magic && c.hp > 0) {
      const def = MD.CARD[c.cid];
      if (def && def.magicHitTransformTo) {
        transformCreature(state, ownerIdx, lane, def.magicHitTransformTo, def.magicHitReason || 'magicHit');
      }
    }
    return Math.min(amt, Math.max(0, before));
  }

  function damageHero(state, ownerIdx, amount, opts) {
    opts = opts || {};
    const p = P(state, ownerIdx);
    if (state.winner != null) return 0;
    let amt = Math.max(0, Math.floor(amount || 0));
    /* v82: 🌑 심연의 안개 — 시전자의 어둠·마법 주문 피해 +1 */
    if (opts.magic && state.fieldAura && state.fieldAura.id === 'abyss_mist' && state._auraSpellCaster != null && state._auraSpellCaster === state.fieldAura.owner) amt += 1;
    const armor = (p.passive && p.passive.heroArmor) || 0;
    if (armor > 0) amt = Math.max(0, amt - armor);
    /* v90: ⚔️ 에린 로그라이크 원정 — ✨ 수호의 성광 (내 영웅 보호막이 받는 피해를 먼저 흡수) */
    if (state.meta && state.meta.expedition && ownerIdx === 0 && (state.meta.expedition.shield || 0) > 0 && amt > 0) {
      const exShAbs = Math.min(amt, state.meta.expedition.shield);
      state.meta.expedition.shield -= exShAbs;
      amt -= exShAbs;
      emit(state, { t: 'expeditionRelic', kind: 'shieldAbsorb', p: 0, amount: exShAbs, left: state.meta.expedition.shield });
    }
    if (amt <= 0) { emit(state, { t: 'blocked', p: ownerIdx, lane: -1, amount: 0 }); return 0; }
    const hpBeforeRaid = p.hp;
    p.hp -= amt;
    emit(state, { t: 'heroDmg', p: ownerIdx, amount: amt, hp: p.hp });
    /* v91: 👹 주간 거대 보스 — 보스에게 실제로 넣은 누적 피해 추적 (실시간 배지 · 10턴 결산 점수) */
    const rdDmg = (state.meta && state.meta.raid) ? state.meta.raid : null;
    if (rdDmg && ownerIdx === 1) {
      const dealtR = Math.max(0, Math.min(amt, hpBeforeRaid));
      rdDmg.dmg = Math.max(0, Math.floor(Number(rdDmg.dmg) || 0)) + dealtR;
      if (rdDmg.bossHp && rdDmg.dmg > rdDmg.bossHp) rdDmg.dmg = rdDmg.bossHp;
      if (p.hp <= 0) { rdDmg.cleared = true; rdDmg.dmg = Math.max(rdDmg.dmg, rdDmg.bossHp || rdDmg.dmg); rdDmg.killTurn = rdDmg.myTurns || 0; }
      emit(state, { t: 'raidDmg', p: 1, amount: dealtR, total: rdDmg.dmg, hp: Math.max(0, p.hp), cleared: !!rdDmg.cleared });
    }
    // 상대 영웅이 피격당할 때마다(피해량 무관) 공격자 쪽 영웅 경험치 +1
    if (!opts.noXp) gainXp(state, ownerIdx ^ 1, 1, 'heroHit');
    /* v47: 특수 조건 — 내 영웅 피격 추적 */
    if (state.obj && ownerIdx === state.obj.owner) state.obj.dmgTaken += amt;
    if (p.hp <= 0) {
      p.hp = 0;
      finishWith(state, ownerIdx ^ 1, 'hp');
    } else if (state.obj) {
      checkObjective(state);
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

  function buffCreature(state, pIdx, lane, atk, hp, def) {
    const c = P(state, pIdx).lanes[lane];
    if (!c) return;
    c.atk += atk || 0;
    if (c.atk < 0) c.atk = 0;
    c.maxHp += hp || 0;
    c.hp += hp || 0;
    if (c.maxHp < 1) c.maxHp = 1;
    if (def) { c.def += def; if (c.def < 0) c.def = 0; }
    emit(state, { t: 'buff', p: pIdx, lane, atk: atk || 0, hp: hp || 0, def: def || 0, cAtk: c.atk, cHp: c.hp, cDef: c.def });
  }
  /* v37: 치유(회복)를 받은 크리처의 성장(빛의 기수) */
  function applyHealBuff(state, pIdx, lane) {
    const c = P(state, pIdx).lanes[lane];
    if (!c || !c.healBuff || c.silenced || c.hp <= 0) return;
    const a = c.healBuff.atk || 0, h = c.healBuff.hp || 0;
    if (!a && !h) return;
    buffCreature(state, pIdx, lane, a, h, 0);
    emit(state, { t: 'healBuff', p: pIdx, lane, atk: a, hp: h, cAtk: c.atk, cHp: c.hp, name: c.name });
  }

  function destroyCreature(state, ownerIdx, lane) {
    const c = P(state, ownerIdx).lanes[lane];
    if (!c) return;
    c.rebornUsed = true; c.reborn = 0;
    c.fatalUsed = true;   /* v56: 즉시 파괴 주문/효과는 죽기 직전 변신(onFatalTransform)을 막는다 */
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
          /* v56: 죽기 직전 변신 (reborn보다 먼저, 폼당 1회) — 유르겐 ↔ 야수: 유르겐 */
          if (c.onFatalTransform && !c.silenced && !c.fatalUsed && !c.wipeKill) {
            c.fatalUsed = true;
            const ft = c.onFatalTransform;
            if (ft.gainRes) {
              const g = addRes(p, ft.gainRes.attr || 'D', ft.gainRes.v || 0);
              if (g) emit(state, { t: 'res', p: pi, attr: ft.gainRes.attr || 'D', v: g });
            }
            if (ft.aoeEnemy) {
              const foeIdx = pi ^ 1;
              for (let l = 0; l < 5; l++) {
                const ec = P(state, foeIdx).lanes[l];
                if (ec) damageCreature(state, foeIdx, l, ft.aoeEnemy, { magic: true, ignoreDef: true });
              }
              emit(state, { t: 'aoeTick', p: pi, lane, amount: ft.aoeEnemy, name: c.name });
              died = true;   /* aoe 로 쓰러진 적 크리처가 다음 while 순회에서 정리되도록 */
            }
            const nc = transformCreature(state, pi, lane, ft.to, { hpMode: 'full' });
            if (nc) { log(state, c.name + ' 죽기 직전 변신 → ' + nc.name); if (state.winner != null) return; continue; }
          }
          // reborn
          if (c.reborn > 0 && !c.rebornUsed && !c.silenced) {
            c.rebornUsed = true; c.hp = c.reborn;
            emit(state, { t: 'reborn', p: pi, lane, hp: c.hp, name: c.name });
            continue;
          }
          // die
          p.lanes[lane] = null;
          if (!c.isToken) p.cemetery.push({ iid: c.iid, id: c.cid, graveCost: (c.graveCost || 0) + 1 });
          emit(state, { t: 'death', p: pi, lane, cid: c.cid, name: c.name, isToken: c.isToken, attr: c.attr, tag: c.tag || '' });
          /* v90: ⚔️ 에린 로그라이크 원정 — 💀 죽음의 환원 (내 크리처 사망 시 랜덤 덱 속성 자원 +N) */
          if (pi === 0 && state.meta && state.meta.expedition) {
            const exDrN = exRelic(state, 'death_res');
            if (exDrN > 0) {
              const attrsDr = playerAttrs(p);
              if (attrsDr.length) {
                const aDr = pickRand(state, attrsDr);
                const dDr = addRes(p, aDr, exDrN);
                if (dDr) emit(state, { t: 'expeditionRelic', kind: 'deathRes', p: 0, attr: aDr, v: dDr, total: p.res[aDr] });
              }
            }
          }
          died = true;
          log(state, c.name + ' 파괴 (' + p.name + ')');
          /* v47: 특수 조건 — 목표 격파 추적 */
          if (state.obj && pi !== state.obj.owner) {
            const ob = state.obj;
            if (ob.type === 'killTarget' && objTargetMatches(c, ob.def.target, lane)) ob.kills += 1;
          }
          /* v47: 요일 효과 — 빛/골드 소환수 사망 훅 */
          if (state.dayEffect === 1 && c.attr === 'L') {
            p.maxHp = Math.max(1, p.maxHp - 1); if (p.hp > p.maxHp) p.hp = p.maxHp;
            emit(state, { t: 'dayEffect', kind: 'lightDeath', p: pi, name: c.name, amount: 1, maxHp: p.maxHp });
          }
          if (state.dayEffect === 2 && c.attr === 'G') {
            if (rand(state) < 0.3) { const dG = addRes(p, 'G', 1); if (dG) emit(state, { t: 'dayEffect', kind: 'goldDeath', p: pi, attr: 'G', v: dG }); }
          }
          // 처치 경험치: 근접 공격 처치 +2 / 원거리·주문 처치 +1
          if (killCtx && killCtx.killer != null && killCtx.killer !== pi) {
            gainXp(state, killCtx.killer, killCtx.via === 'melee' ? 2 : 1, 'kill');
          }
          /* v26: 도르마무 양측 전멸(wipeKill)로 소멸한 크리처는 부활·유언 효과를 무시한다 */
          /* v37: 영혼 수확자 등 — 이 크리처의 적(pi^1) 필드에 있는 감시자가 적의 죽음을 수확한다 */
          if (state.winner == null) {
            const hp2 = P(state, pi ^ 1);
            for (let wl = 0; wl < 5; wl++) {
              const wc = hp2.lanes[wl];
              if (!wc || wc.silenced || !wc.onEnemyDeath) continue;
              const oe = wc.onEnemyDeath;
              if (oe.res > 0) {
                const aOE = wc.attr || 'D';
                const dOE = addRes(hp2, aOE, oe.res);
                if (dOE) emit(state, { t: 'res', p: pi ^ 1, attr: aOE, v: dOE });
              }
              if (oe.heroDmg > 0) damageHero(state, pi, oe.heroDmg, { magic: true });
              emit(state, { t: 'soulHarvest', p: pi ^ 1, lane: wl, name: wc.name, res: oe.res || 0, heroDmg: oe.heroDmg || 0 });
              if (state.winner != null) break;
            }
          }
          if (state.winner != null) return;
          /* v55: 흑요석 낫 — 장착 크리처가 적 크리처를 근접 공격으로 처치하면 체력 회복 + 어둠 자원 */
          if (killCtx && killCtx.by && killCtx.killer != null && killCtx.killer !== pi && killCtx.via === 'melee') {
            const kc = killCtx.by, kp = P(state, killCtx.killer), kh = kc.killHarvest;
            const klane = kp.lanes.indexOf(kc);
            if (kh && !kc.silenced && klane >= 0 && kc.hp > 0) {
              let healedH = 0, resH = 0;
              if (kh.heal > 0) { const hbH = kc.hp; kc.hp = Math.min(kc.maxHp, kc.hp + kh.heal); healedH = kc.hp - hbH; }
              if (kh.res > 0) resH = addRes(kp, kh.attr || 'D', kh.res) || 0;
              emit(state, { t: 'equipHarvest', p: killCtx.killer, lane: klane, name: kc.name, heal: healedH, res: resH, hp: kc.hp });
            }
          }
          if (!c.isToken && !c.silenced && !c.wipeKill) {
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
    /* v47: 특수 조건 — 보드 비움/보호 유닛/목표 격파 등 반영 */
    if (state.obj && state.winner == null) checkObjective(state);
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
    /* v65: 원소 상성 커서 — 주문(ctx.cid가 spell 카드)의 elem 을 이 applyOps 실행 동안만 실어 둔다.
       nested applyOps(유언 등)는 자기 curElem(null 포함)으로 덮어쓰고 복원하므로 상성이 새지 않는다. */
    const prevElemCtx = state._elemCtx || null;
    const prevAuraCaster = state._auraSpellCaster;
    const curCard = ctx.cid ? MD.CARD[ctx.cid] : null;
    const curElem = (curCard && curCard.type === 'spell' && curCard.elem) || ctx.elem || null;
    state._elemCtx = curElem;
    /* v82: 🌑 심연의 안개 — 이 주문이 시전자의 어둠·마법 주문인지 applyOps 실행 동안만 표시 */
    state._auraSpellCaster = (curCard && curCard.type === 'spell' && (curCard.attr === 'D' || curCard.spellCat === '마법' || (curCard.spellCats || []).indexOf('마법') >= 0)) ? actorIdx : undefined;
    for (const op of (ops || [])) {
      if (state.winner != null) break;
      switch (op.op) {
        case 'dmgChosen': {
          /* v38: ignoreDef:true — 방어력·방어 감소를 무시하고 피해 (마법 내성은 그대로 적용) */
          if (ctx.targetLane != null && ctx.targetLane >= 0 && ctx.targetLane < 5) {
            damageCreature(state, en, ctx.targetLane, op.v, { magic: true, ignoreDef: !!op.ignoreDef });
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
        /* ---------- v24 신규 주문 효과 ---------- */
        case 'armageddon': {
          /* 아마겟돈: 적 필드 중앙(2) 즉사 · 인접(1·3) 큰 피해 · 양끝(0·4) 감소 피해 */
          const epA = P(state, en);
          for (let l = 0; l < 5; l++) {
            const c = epA.lanes[l]; if (!c) continue;
            if (l === 2) destroyCreature(state, en, 2);
            else {
              const dv = (l === 1 || l === 3) ? op.vAdj : op.vEnd;
              damageCreature(state, en, l, dv, { magic: true });
            }
          }
          cleanupDeaths(state);
          break;
        }
        /* ---------- v26 신규 주문 효과: 도르마무(양측 전멸) · 3용사(3인 동시 소환) ---------- */
        /* ---------- v37 신규 주문 효과: 그림자 폭발(묘지 비례 광역) · 다음 턴 자원 ---------- */
        case 'shadowBurst': {
          const mpSB = P(state, me);
          const graveSB = mpSB.cemetery.filter(function (c) { return MD.CARD[c.id] && MD.CARD[c.id].type === 'creature'; }).length;
          const bonusSB = Math.min(op.max || 0, (op.per || 0) * graveSB);
          const dvSB = (op.v || 0) + bonusSB;
          emit(state, { t: 'shadowBurst', p: me, amount: dvSB, graveCreatures: graveSB, bonus: bonusSB });
          livingEnemies(state, me).forEach(function (l) { damageCreature(state, en, l, dvSB, { magic: true }); });
          cleanupDeaths(state);
          break;
        }
        case 'nextTurnRes': {
          const mpNR = P(state, me);
          mpNR.nextTurnRes = mpNR.nextTurnRes || [];
          mpNR.nextTurnRes.push({ attr: op.attr || selfAttr || 'G', v: op.v || 0 });
          emit(state, { t: 'nextTurnResSet', p: me, attr: op.attr || selfAttr || 'G', v: op.v || 0 });
          break;
        }
        case 'wipeAll': {
          /* 도르마무: 내 필드 + 상대 필드의 모든 크리처를 일괄 즉사.
             부활(reborn)·유언(death) 무시 · 영웅은 피해 없음 · 양측 크리처 전부 파괴
             v28 레벨별 스킬 차별화(👑 초월 폭주형):
               Lv.1 = 양측 전멸만 / Lv.2 = 양측 전멸 후 내 묘지 크리처 1장 무작위 부활
               Lv.3 = 양측 전멸 후 내 묘지 크리처 2장 무작위 부활 + 상대 영웅 5 피해 */
          const killed = [];
          for (let pi = 0; pi < 2; pi++) {
            const plW = P(state, pi);
            for (let l = 0; l < 5; l++) {
              const cw = plW.lanes[l]; if (!cw) continue;
              killed.push({ p: pi, lane: l, cid: cw.cid, name: cw.name, attr: cw.attr });
            }
          }
          emit(state, { t: 'wipeAll', p: actorIdx, killed: killed, reviveOwn: op.reviveOwn || 0, heroDmg: op.heroDmg || 0 });
          killed.forEach(function (k) {
            const cw = P(state, k.p).lanes[k.lane];
            if (cw) cw.wipeKill = true;   /* 부활·유언 무시 플래그 */
          });
          killed.forEach(function (k) { destroyCreature(state, k.p, k.lane); });
          cleanupDeaths(state);
          /* v28: 양측 전멸 직후(모든 크리처가 묘지로 이동한 다음) 내 묘지의 크리처를 최대 reviveOwn장 무작위 부활.
             내 빈 칸(0~4번 왼쪽부터)에 현재 영웅 레벨로 소환하고, 묘지에서는 제거한다. */
          const reviveN = op.reviveOwn || 0;
          if (reviveN > 0 && state.winner == null) {
            const mpR = P(state, me);
            const candsR = mpR.cemetery.filter(function (c) { return MD.CARD[c.id] && MD.CARD[c.id].type === 'creature'; });
            const lvR = Math.max(1, Math.min(3, mpR.lv || 1));
            for (let i = 0; i < reviveN && candsR.length; i++) {
              const pickC = candsR.splice(randInt(state, candsR.length), 1)[0];
              const kR = mpR.cemetery.findIndex(function (c) { return c.iid === pickC.iid; });
              if (kR >= 0) mpR.cemetery.splice(kR, 1);
              const laneR = mpR.lanes.findIndex(function (x) { return !x; });
              if (laneR < 0) { mpR.cemetery.push(pickC); break; }
              const rc = mkCreature(state, me, pickC.id, lvR, { graveCost: pickC.graveCost || 0 });
              rc.summonedTurn = state.turn - 1; // 부활한 크리처는 즉시 공격 가능
              rc.hp = rc.maxHp;
              mpR.lanes[laneR] = rc;
              emit(state, { t: 'dormammuRevive', p: me, lane: laneR, id: pickC.id, cid: pickC.id, iid: rc.iid, name: rc.name, lv: lvR, atk: rc.atk, hp: rc.hp, attr: rc.attr });
              emit(state, { t: 'summon', p: me, lane: laneR, iid: rc.iid, cid: pickC.id, lv: lvR, name: rc.name, atk: rc.atk, hp: rc.hp, def: rc.def || 0, revived: true, dormammu: true, attr: rc.attr });
            }
            cleanupDeaths(state);
          }
          /* v28: 상대 영웅에게 heroDmg 피해 (기존 damageHero — HP 차감 · 승리 판정 포함) */
          if (op.heroDmg > 0 && state.winner == null) {
            damageHero(state, en, op.heroDmg, { magic: true });
          }
          break;
        }
        case 'summonThreeHeroes': {
          /* 3용사: 아군 빈 칸(0~4번, 왼쪽부터)에 궁수 → 전사 → 마법사 순으로 현재 영웅 레벨로 동시 소환.
             빈 칸이 부족하면 가능한 만큼만 순서대로 소환. */
          const mp3 = P(state, me);
          const triIds = ['c_hero_archer', 'c_hero_warrior', 'c_hero_mage'];
          const triSummoned = [];
          for (let i = 0; i < triIds.length; i++) {
            const lane = mp3.lanes.findIndex(function (x) { return !x; });
            if (lane < 0) break;
            const def3 = MD.CARD[triIds[i]];
            if (!def3) continue;
            const c3 = mkCreature(state, me, triIds[i], mp3.lv, {});
            c3.summonedTurn = state.turn;
            mp3.lanes[lane] = c3;
            triSummoned.push({ lane: lane, cid: triIds[i], name: c3.name, attr: def3.attr, lv: mp3.lv, atk: c3.atk, hp: c3.hp });
            emit(state, { t: 'summon', p: me, lane: lane, iid: c3.iid, cid: triIds[i], lv: mp3.lv, name: c3.name, atk: c3.atk, hp: c3.hp, def: c3.def || 0, attr: def3.attr, triple: true });
          }
          emit(state, { t: 'threeHeroes', p: me, lv: mp3.lv, lanes: triSummoned.map(function (x) { return x.lane; }), summoned: triSummoned });
          cleanupDeaths(state);
          break;
        }
        case 'frenzyAll': {
          /* 광란: 아군·적군 구분 없이 필드 전체 크리처에 광란 부여 (다음 N회 공격이 수호 무시·무작위 대상) */
          for (let pi = 0; pi < 2; pi++) {
            const plF = P(state, pi);
            for (let l = 0; l < 5; l++) {
              const c = plF.lanes[l]; if (!c) continue;
              c.frenzy = Math.max(c.frenzy || 0, op.turns || 1);
              emit(state, { t: 'frenzy', p: pi, lane: l, turns: c.frenzy, name: c.name });
            }
          }
          break;
        }
        case 'chainLightning': {
          /* 체인라이트닝: ltr/rtl 감쇠형(시작 칸부터 -1씩) · range 범위형(좁을수록 강함 ×1.6~×0.65) */
          const base = op.base || 0;
          const mode = ctx.chainMode || 'ltr';
          const epC = P(state, en);
          const hitLanes = [];
          if (mode === 'range') {
            const s0 = ctx.chainStart == null ? 0 : ctx.chainStart;
            const e0 = ctx.chainEnd == null ? s0 : ctx.chainEnd;
            const lo = Math.min(s0, e0), hi = Math.max(s0, e0);
            const w = hi - lo + 1;
            const mult = w <= 1 ? 1.6 : w === 2 ? 1.3 : w === 3 ? 1.0 : w === 4 ? 0.8 : 0.65;
            const dv = Math.max(1, Math.round(base * mult));
            for (let l = lo; l <= hi; l++) { if (epC.lanes[l]) { damageCreature(state, en, l, dv, { magic: true }); hitLanes.push(l); } }
          } else {
            const start = ctx.chainStart == null ? 0 : ctx.chainStart;
            const step = mode === 'rtl' ? -1 : 1;
            for (let l = start, i = 0; l >= 0 && l < 5; l += step, i++) {
              const dv = base - i;
              if (dv <= 0) break;
              if (epC.lanes[l]) { damageCreature(state, en, l, dv, { magic: true }); hitLanes.push(l); }
            }
          }
          emit(state, { t: 'chainZap', p: en, lanes: hitLanes, mode, start: ctx.chainStart, end: ctx.chainEnd });
          cleanupDeaths(state);
          break;
        }
        case 'demonBlade': {
          /* 마검: 어둠(D) 대상 강화(ATK/DEF/HP + 관통/수호 무시) · 타 속성 대상 광란(지속 피해 + 무작위 타격) */
          const tOwner = (ctx.targetOwner != null) ? ctx.targetOwner : en;
          const tc = (ctx.targetLane != null) ? P(state, tOwner).lanes[ctx.targetLane] : null;
          if (tc) {
            if (tc.attr === 'D') {
              buffCreature(state, tOwner, ctx.targetLane, op.atk || 0, op.hp || 0);
              tc.def += (op.def || 0);
              if (op.pierce) tc.kw.pierce = true;
              if (op.ignoreGuard) tc.kw.ignoreGuard = true;
              emit(state, { t: 'bladeBuff', p: tOwner, lane: ctx.targetLane, atk: op.atk || 0, def: op.def || 0, hp: op.hp || 0, pierce: !!op.pierce, ignoreGuard: !!op.ignoreGuard, cAtk: tc.atk, cDef: tc.def, cHp: tc.hp });
            } else {
              /* v25 수정: 타 속성 대상도 공격력(피해량)이 Lv.1 +2 / Lv.2 +3 / Lv.3 +4 상승해야 한다 (atk 이 오르지 않던 오류 수정) */
              buffCreature(state, tOwner, ctx.targetLane, op.atk || 0, 0);
              tc.bladeFrenzy = { dmg: 1 };
              emit(state, { t: 'bladeCurse', p: tOwner, lane: ctx.targetLane, name: tc.name, atk: op.atk || 0, cAtk: tc.atk });
            }
          }
          break;
        }
        /* ============ v55: 5속성 장착형 장비 5종 ============ */
        case 'holySword': {
          /* 성검: 빛(L) 대상 = 공·방·체 + 수호·재생·마법내성 + 어둠(D) 추가 피해(holyStrike) · 타 속성 = 공 + 빛의 심판(턴 종료 자기 피해, D면 추가) */
          const tOwner = (ctx.targetOwner != null) ? ctx.targetOwner : en;
          const tc = (ctx.targetLane != null) ? P(state, tOwner).lanes[ctx.targetLane] : null;
          if (tc) {
            if (tc.attr === 'L') {
              buffCreature(state, tOwner, ctx.targetLane, op.atk || 0, op.hp || 0);
              tc.def += (op.def || 0);
              if (op.guard) tc.kw.guard = true;
              if (op.regen) tc.regen += op.regen;
              if (op.mres) tc.mres += op.mres;
              tc.holySword = { strike: op.holyStrike || 0 };
              emit(state, { t: 'equipBuff', p: tOwner, lane: ctx.targetLane, card: 'holySword', name: tc.name, atk: op.atk || 0, def: op.def || 0, hp: op.hp || 0, guard: !!op.guard, regen: op.regen || 0, mres: op.mres || 0, strike: op.holyStrike || 0, cAtk: tc.atk, cDef: tc.def, cHp: tc.hp, cMaxHp: tc.maxHp });
            } else {
              buffCreature(state, tOwner, ctx.targetLane, op.atk || 0, 0);
              const jd = (op.judge || 0) + ((tc.attr === 'D') ? (op.judgeDark || 0) : 0);
              tc.holyJudgment = { dmg: jd };
              emit(state, { t: 'equipCurse', p: tOwner, lane: ctx.targetLane, card: 'holySword', curse: 'holyJudgment', name: tc.name, atk: op.atk || 0, dmg: jd, cAtk: tc.atk });
            }
          }
          break;
        }
        case 'arcGrimoire': {
          /* 아크 마도서: 마나(M) 대상 = 체력·방어 + 주문 반응(spellTrigger) + 턴 시작 마나(turnRes) · 타 속성 = 체력 + 마력 역류(manaOverload) */
          const tOwner = (ctx.targetOwner != null) ? ctx.targetOwner : en;
          const tc = (ctx.targetLane != null) ? P(state, tOwner).lanes[ctx.targetLane] : null;
          if (tc) {
            if (tc.attr === 'M') {
              buffCreature(state, tOwner, ctx.targetLane, 0, op.hp || 0, op.def || 0);
              if (op.spellRes || op.spellDmg) {
                if (!tc.spellTrigger) tc.spellTrigger = { res: 0, dmgRandom: 0 };
                tc.spellTrigger.res = (tc.spellTrigger.res || 0) + (op.spellRes || 0);
                tc.spellTrigger.dmgRandom = (tc.spellTrigger.dmgRandom || 0) + (op.spellDmg || 0);
              }
              if (op.turnRes) {
                if (!tc.turnRes) tc.turnRes = { attr: 'M', v: 0 };
                tc.turnRes.v = (tc.turnRes.v || 0) + op.turnRes;
              }
              emit(state, { t: 'equipBuff', p: tOwner, lane: ctx.targetLane, card: 'arcGrimoire', name: tc.name, atk: 0, def: op.def || 0, hp: op.hp || 0, spellRes: op.spellRes || 0, spellDmg: op.spellDmg || 0, turnRes: op.turnRes || 0, cAtk: tc.atk, cDef: tc.def, cHp: tc.hp, cMaxHp: tc.maxHp });
            } else {
              buffCreature(state, tOwner, ctx.targetLane, 0, op.hpBad || 0, 0);
              tc.manaOverload = { dmg: op.overload || 0 };
              emit(state, { t: 'equipCurse', p: tOwner, lane: ctx.targetLane, card: 'arcGrimoire', curse: 'manaOverload', name: tc.name, dmg: op.overload || 0, cHp: tc.hp });
            }
          }
          break;
        }
        case 'dragonArmor': {
          /* 용의 갑옷: 골드(G) 대상 = 방어·체력 + 가시(thorns) · 타 속성 = 방어·체력·공격력 감소 + 행동 지연(attackDelay) */
          const tOwner = (ctx.targetOwner != null) ? ctx.targetOwner : en;
          const tc = (ctx.targetLane != null) ? P(state, tOwner).lanes[ctx.targetLane] : null;
          if (tc) {
            if (tc.attr === 'G') {
              buffCreature(state, tOwner, ctx.targetLane, 0, op.hp || 0, op.def || 0);
              if (op.thorns) tc.thorns += op.thorns;
              emit(state, { t: 'equipBuff', p: tOwner, lane: ctx.targetLane, card: 'dragonArmor', name: tc.name, atk: 0, def: op.def || 0, hp: op.hp || 0, thorns: op.thorns || 0, cAtk: tc.atk, cDef: tc.def, cHp: tc.hp, cMaxHp: tc.maxHp });
            } else {
              buffCreature(state, tOwner, ctx.targetLane, op.atkBad || 0, op.hpBad || 0, op.defBad || 0);
              if (op.skipAttack) tc.attackDelay = (tc.attackDelay || 0) + op.skipAttack;
              emit(state, { t: 'equipCurse', p: tOwner, lane: ctx.targetLane, card: 'dragonArmor', curse: 'dragonArmor', name: tc.name, atk: op.atkBad || 0, dmg: 0, delay: op.skipAttack || 0, cAtk: tc.atk, cDef: tc.def });
            }
          }
          break;
        }
        case 'worldtreeShield': {
          /* 세계수의 방패: 자연(N) 대상 = 방어·체력 + 수호 + 영웅 회복(turnHealHero) + 재생 · 타 속성 = 방어·체력 + 뿌리 침식(rootRot) */
          const tOwner = (ctx.targetOwner != null) ? ctx.targetOwner : en;
          const tc = (ctx.targetLane != null) ? P(state, tOwner).lanes[ctx.targetLane] : null;
          if (tc) {
            if (tc.attr === 'N') {
              buffCreature(state, tOwner, ctx.targetLane, 0, op.hp || 0, op.def || 0);
              if (op.guard) tc.kw.guard = true;
              if (op.turnHealHero) tc.turnHealHero += op.turnHealHero;
              if (op.regen) tc.regen += op.regen;
              emit(state, { t: 'equipBuff', p: tOwner, lane: ctx.targetLane, card: 'worldtreeShield', name: tc.name, atk: 0, def: op.def || 0, hp: op.hp || 0, guard: !!op.guard, turnHealHero: op.turnHealHero || 0, regen: op.regen || 0, cAtk: tc.atk, cDef: tc.def, cHp: tc.hp, cMaxHp: tc.maxHp });
            } else {
              buffCreature(state, tOwner, ctx.targetLane, 0, op.hpBad || 0, op.defBad || 0);
              tc.rootRot = { dmg: op.rot || 0 };
              emit(state, { t: 'equipCurse', p: tOwner, lane: ctx.targetLane, card: 'worldtreeShield', curse: 'rootRot', name: tc.name, dmg: op.rot || 0, cDef: tc.def });
            }
          }
          break;
        }
        case 'obsidianScythe': {
          /* 흑요석 낫: 어둠(D) 대상 = 공·방·체 + 관통·수호 무시 + 처치 수확(killHarvest) · 타 속성 = 공격력 + 흑요석 광기(obsidianRage) + 출혈(obsidianBleed) */
          const tOwner = (ctx.targetOwner != null) ? ctx.targetOwner : en;
          const tc = (ctx.targetLane != null) ? P(state, tOwner).lanes[ctx.targetLane] : null;
          if (tc) {
            if (tc.attr === 'D') {
              buffCreature(state, tOwner, ctx.targetLane, op.atk || 0, op.hp || 0, op.def || 0);
              if (op.pierce) tc.kw.pierce = true;
              if (op.ignoreGuard) tc.kw.ignoreGuard = true;
              tc.killHarvest = { heal: op.killHeal || 0, res: op.killRes || 0, attr: 'D' };
              emit(state, { t: 'equipBuff', p: tOwner, lane: ctx.targetLane, card: 'obsidianScythe', name: tc.name, atk: op.atk || 0, def: op.def || 0, hp: op.hp || 0, pierce: !!op.pierce, ignoreGuard: !!op.ignoreGuard, killHeal: op.killHeal || 0, killRes: op.killRes || 0, cAtk: tc.atk, cDef: tc.def, cHp: tc.hp, cMaxHp: tc.maxHp });
            } else {
              buffCreature(state, tOwner, ctx.targetLane, op.atkBad || 0, 0, 0);
              tc.obsidianRage = true;
              tc.obsidianBleed = { dmg: op.bleed || 0 };
              emit(state, { t: 'equipCurse', p: tOwner, lane: ctx.targetLane, card: 'obsidianScythe', curse: 'obsidianRage', name: tc.name, atk: op.atkBad || 0, dmg: op.bleed || 0, cAtk: tc.atk });
            }
          }
          break;
        }
        case 'dmgEnemyHero': { damageHero(state, en, op.v, { magic: true }); break; }
        case 'healHero': { healHero(state, me, op.v); break; }
        case 'healChosenAlly': {
          if (ctx.targetLane != null) {
            const c = P(state, me).lanes[ctx.targetLane];
            if (c) { const b = c.hp; c.hp = Math.min(c.maxHp, c.hp + op.v); const hl = c.hp - b; emit(state, { t: 'heal', p: me, lane: ctx.targetLane, amount: hl, hp: c.hp }); if (hl > 0) applyHealBuff(state, me, ctx.targetLane); }
          }
          break;
        }
        case 'healAllAllyCreatures': {
          livingAllies(state, actorIdx).forEach(l => {
            const c = P(state, me).lanes[l]; if (!c) return;
            const b = c.hp; c.hp = Math.min(c.maxHp, c.hp + op.v);
            if (c.hp > b) { emit(state, { t: 'heal', p: me, lane: l, amount: c.hp - b, hp: c.hp }); applyHealBuff(state, me, l); }
          });
          break;
        }
        case 'buffChosenAlly': { if (ctx.targetLane != null) buffCreature(state, me, ctx.targetLane, op.atk, op.hp, op.def); break; }
        case 'buffAllAlly': { livingAllies(state, actorIdx).forEach(l => buffCreature(state, me, l, op.atk, op.hp, op.def)); break; }
        case 'buffRandomAlly': {
          randomN(state, livingAllies(state, actorIdx), op.n || 1).forEach(l => buffCreature(state, me, l, op.atk, op.hp, op.def));
          break;
        }
        case 'debuffChosenEnemy': {
          if (ctx.targetLane != null) buffCreature(state, en, ctx.targetLane, op.atk, 0, 0);
          break;
        }
        case 'grantKeywordChosenAlly': {
          if (ctx.targetLane != null) {
            const c = P(state, me).lanes[ctx.targetLane];
            if (c) { c.kw[op.kw] = true; emit(state, { t: 'buff', p: me, lane: ctx.targetLane, atk: 0, hp: 0, kw: op.kw, cAtk: c.atk, cHp: c.hp, cDef: c.def }); }
          }
          break;
        }
        case 'grantKeywordAllAlly': {
          livingAllies(state, actorIdx).forEach(l => {
            const c = P(state, me).lanes[l]; if (!c) return;
            c.kw[op.kw] = true; emit(state, { t: 'buff', p: me, lane: l, atk: 0, hp: 0, kw: op.kw, cAtk: c.atk, cHp: c.hp, cDef: c.def });
          });
          break;
        }
        case 'regenChosen': {
          if (ctx.targetLane != null) { const c = P(state, me).lanes[ctx.targetLane]; if (c) { c.regen += op.v; emit(state, { t: 'buff', p: me, lane: ctx.targetLane, atk: 0, hp: 0, cAtk: c.atk, cHp: c.hp, cDef: c.def }); } }
          break;
        }
        case 'mresChosen': {
          if (ctx.targetLane != null) { const c = P(state, me).lanes[ctx.targetLane]; if (c) { c.mres = Math.max(c.mres, op.v); emit(state, { t: 'buff', p: me, lane: ctx.targetLane, atk: 0, hp: 0, cAtk: c.atk, cHp: c.hp, cDef: c.def }); } }
          break;
        }
        case 'purifyChosen': {
          if (ctx.targetLane != null) {
            const c = P(state, me).lanes[ctx.targetLane];
            if (c) {
              c.poison = 0; c.atk += op.atk || 0; c.maxHp += op.hp || 0; c.hp += op.hp || 0;
              c.regen += op.regen || 0; if (op.mres) c.mres = Math.max(c.mres, op.mres);
              emit(state, { t: 'purify', p: me, lane: ctx.targetLane, cAtk: c.atk, cHp: c.hp, cDef: c.def });
            }
          }
          break;
        }
        case 'destroyChosenAlly': {
          if (ctx.targetLane != null && ctx.targetLane >= 0 && ctx.targetLane < 5) { destroyCreature(state, me, ctx.targetLane); cleanupDeaths(state); }
          break;
        }
        /* ---------- v38 신규 op: 지정 적 파괴 · 적 전체 파괴 · 아군 희생(파르카) ---------- */
        case 'destroyChosenEnemy': {
          /* 사망선고: 지정한 적 크리처 1명 파괴 (cleanupDeaths → 유언 발동 · 부활 무시, 기존 destroy 계열과 동일) */
          const laneDE = ctx.targetLane;
          if (laneDE != null && laneDE >= 0 && laneDE < 5) {
            const tcDE = P(state, en).lanes[laneDE];
            if (tcDE) { destroyCreature(state, en, laneDE); cleanupDeaths(state); }
          }
          break;
        }
        case 'destroyAllEnemy': {
          /* 홀리스피어: 모든 적 크리처 파괴 (cleanupDeaths → 유언 발동 · 부활 무시) */
          const lanesDA = livingEnemies(state, actorIdx);
          if (lanesDA.length) {
            lanesDA.forEach(l => destroyCreature(state, en, l));
            cleanupDeaths(state);
          }
          break;
        }
        case 'sacrificeOtherAllies': {
          /* 데몬:파르카의 제왕: 소환된 자신(selfCreature)을 제외한 내 모든 크리처 파괴 */
          if (selfCreature && selfCreature.iid) {
            const lanesSA = livingAllies(state, actorIdx).filter(l => {
              const cSA = P(state, me).lanes[l];
              return cSA && cSA !== selfCreature && cSA.iid !== selfCreature.iid;
            });
            if (lanesSA.length) {
              lanesSA.forEach(l => destroyCreature(state, me, l));
              cleanupDeaths(state);
            }
          }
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
              c.silenced = true; c.kw = { guard: false, rush: false, vamp: false, pierce: false, ignoreGuard: false };
              c.regen = 0; c.mres = 0; c.reborn = 0; c.poisonImmune = false;
              c.frenzy = 0; c.bladeFrenzy = null; c.doubleStrike = false; c.multiHitNum = 1; c.ignoreDef = false;
              c.turnAtkGrow = 0; c.turnDefGrow = 0; c.turnAoeEnemy = 0;
              /* v37 시너지 확장팩 패시브도 침묵으로 해제 */
              c.turnRes = null; c.attackBuff = null; c.spellTrigger = null; c.spellReflect = 0; c.turnHealHero = 0; c.healBuff = null;
              c.atkPerGrave = null; c.graveBonus = 0; c.onEnemyDeath = null; c.turnHpGrow = 0; c.poisonStrike = 0; c.poisonThorns = 0; c.thorns = 0; c.turnRandomEnemy = 0;
              /* v55: 장착형 장비 효과도 침묵으로 해제 */
              c.holySword = null; c.holyJudgment = null; c.manaOverload = null; c.attackDelay = 0; c.rootRot = null; c.killHarvest = null; c.obsidianRage = false; c.obsidianBleed = null;
              /* v56: 순환·조건부 변신 패시브도 침묵으로 해제 */
              c.transformAfterTurns = null; c.transformTurns = 0; c.transformJustSet = false;
              c.immortalMin1 = false; c.onAttackMaxHpGrow = 0; c.turnHeal = 0; c.turnHealFull = false; c.turnHealAllAlly = 0; c.turnEndFrontDmg = 0;
              c.witchHarvest = null; c.onFatalTransform = null; c.onSpellTargetSwapLog = null;
              emit(state, { t: 'silence', p: en, lane: ctx.targetLane });
            }
          }
          break;
        }
        case 'poisonChosenEnemy': {
          if (ctx.targetLane != null) {
            const c = P(state, en).lanes[ctx.targetLane];
            if (c && !c.poisonImmune) { c.poison += op.v; emit(state, { t: 'poisoned', p: en, lane: ctx.targetLane, v: op.v }); }
          }
          break;
        }
        case 'poisonAdjacentEnemies': {
          if (ctx.targetLane != null) {
            [ctx.targetLane - 1, ctx.targetLane + 1].forEach(l => {
              if (l < 0 || l > 4) return; const c = P(state, en).lanes[l];
              if (c && !c.poisonImmune) { c.poison += op.v; emit(state, { t: 'poisoned', p: en, lane: l, v: op.v }); }
            });
          }
          break;
        }
        case 'poisonAllEnemy': {
          livingEnemies(state, actorIdx).forEach(l => { const c = P(state, en).lanes[l]; if (c && !c.poisonImmune) { c.poison += op.v; emit(state, { t: 'poisoned', p: en, lane: l, v: op.v }); } });
          break;
        }
        /* v9: 내 모든 크리처의 독을 정화하고 독 면역 부여 (세계수의 여신 케리드웬 · 개화의 축복) */
        case 'cleanseAllAlly': {
          livingAllies(state, actorIdx).forEach(l => {
            const c = P(state, me).lanes[l]; if (!c) return;
            const had = c.poison > 0;
            c.poison = 0; c.poisonImmune = true;
            if (had) emit(state, { t: 'purify', p: me, lane: l, cAtk: c.atk, cHp: c.hp, cDef: c.def });
          });
          break;
        }
        case 'addRes': {
          const a = op.attr || selfAttr;
          if (a) { const d = addRes(P(state, me), a, op.v); emit(state, { t: 'res', p: me, attr: a, v: d || op.v }); }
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
            ep.cemetery.push({ iid: card.iid, id: card.id, graveCost: (card.graveCost || 0) + 1 });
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
            mp.hand.push(mkHandCard(state, card.id, card.graveCost || 0));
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
            mp.hand.push(mkHandCard(state, card.id, card.graveCost || 0));
            emit(state, { t: 'recalled', p: me, id: card.id });
          }
          break;
        }
        case 'summonToken': {
          const order = [2, 1, 3, 0, 4];
          const mp = P(state, me);
          for (let i = 0; i < (op.count || 1); i++) {
            const lane = order.find(l => !mp.lanes[l]);
            if (lane == null) break;
            const tok = mkCreature(state, me, op.token, 1, { kw: op.kw });
            tok.summonedTurn = state.turn;
            mp.lanes[lane] = tok;
            emit(state, { t: 'summon', p: me, lane, iid: tok.iid, cid: tok.cid, lv: 1, name: tok.name, isToken: true, atk: tok.atk, hp: tok.hp, kw: op.kw || [] });
          }
          break;
        }
        case 'bounceChosenAlly': {
          if (ctx.targetLane != null) {
            const mp = P(state, me), c = mp.lanes[ctx.targetLane];
            if (c) {
              ctx.chosenSnap = { atk: c.atk, hp: c.hp, name: c.name, defId: c.cid };
              mp.lanes[ctx.targetLane] = null;
              if (!c.isToken) mp.hand.push(mkHandCard(state, c.cid, c.graveCost || 0));
              emit(state, { t: 'bounce', p: me, lane: ctx.targetLane, name: c.name });
            }
          }
          break;
        }
        case 'reviveFromCemetery': {
          const mp = P(state, me);
          const cands = mp.cemetery.filter(c => MD.CARD[c.id] && MD.CARD[c.id].type === 'creature');
          if (!cands.length) break;
          const wantN = op.n || 1;
          /* v31: 묘지의 크리처가 op.n 보다 적을 때 cands.splice(...)[0] 이 undefined 가 되어
             pickC.id 에서 TypeError 로 멈추던 버그 수정 — 남은 후보가 있을 때만 부활한다. */
          for (let i = 0; i < wantN; i++) {
            if (!cands.length) break;
            const pickC = cands.splice(randInt(state, cands.length), 1)[0];
            if (!pickC) break;
            const k = mp.cemetery.findIndex(c => c.iid === pickC.iid);
            if (k < 0) continue;
            const order = [2, 1, 3, 0, 4];
            const lane = order.find(l => !mp.lanes[l]);
            if (lane == null) break;   /* 빈 레인이 없으면 카드를 묘지에 그대로 둔 채 중단 */
            mp.cemetery.splice(k, 1);
            const rc = mkCreature(state, me, pickC.id, mp.lv, { kw: op.kw || [], graveCost: pickC.graveCost || 0 });
            rc.summonedTurn = state.turn - 1; // 부활한 크리처는 즉시 공격 가능
            rc.hp = Math.max(1, Math.ceil(rc.maxHp * (op.hpPct || 100) / 100));
            mp.lanes[lane] = rc;
            emit(state, { t: 'summon', p: me, lane, iid: rc.iid, cid: pickC.id, lv: mp.lv, name: rc.name, atk: rc.atk, hp: rc.hp, revived: true, attr: rc.attr });
          }
          cleanupDeaths(state);
          break;
        }
        /* ---------- v65 신규 주문: 시간 돌리기 (세월의 파동) ---------- */
        case 'timeWarp': {
          /* 전장 양쪽(내 진영 → 적 진영)의 모든 크리처에 세월을 흘려보낸다.
             op = { op:'timeWarp', atk:2, hp:2 } — atk/hp 는 장수 종족에게 주는 버프(주문 레벨 스케일) */
          for (const pi of [me, en]) {
            const pp = P(state, pi);
            /* 시간의 가호 — 이 진영에 비침묵 timeAegis 크리처(시간의 수호자)가 있으면 필멸 크리처는 노화 면역 */
            const aegis = pp.lanes.some(c => c && c.hp > 0 && !c.silenced &&
              (c.timeAegis || (MD.CARD[MD.cardBaseId ? MD.cardBaseId(c.cid) : c.cid] || {}).timeAegis));
            for (let l = 0; l < 5; l++) {
              const c = pp.lanes[l];
              if (!c || c.hp <= 0) continue;
              const baseId = MD.cardBaseId ? MD.cardBaseId(c.cid) : c.cid;
              const defC = MD.CARD[baseId] || MD.TOKENS[c.cid] || null;
              /* ① 어린용 → 천년용 (태그·불사 여부보다 먼저). 레벨은 old.lv 를 승계한다. */
              const toId = defC && defC.timeWarpTo;
              if (toId) {
                const nc = transformCreature(state, pi, l, toId, { hpMode: 'full' });
                if (nc) {
                  emit(state, { t: 'timeWarpTransform', p: pi, lane: l, from: c.cid, to: toId, name: nc.name,
                                atk: nc.atk, hp: nc.hp, def: nc.def, maxHp: nc.maxHp, lv: nc.lv,
                                prevIid: c.iid, iid: nc.iid });
                  log(state, c.name + ' → ' + nc.name + ' 변신 (시간 돌리기)');
                }
                continue;
              }
              /* ② 장수·불사 종족(언데드 · 뱀파이어 · 엘프 · 드래곤) 또는 기존 불사(immortalMin1) → 버프 */
              const tags = (MD.TAG_MAP && ((c.isToken ? MD.TAG_MAP.token_tags[baseId] : MD.TAG_MAP.card_tags[baseId]) || [])) || [];
              const immortal = (c.immortalMin1 && !c.silenced) ||
                tags.some(t => MD.TIME_WARP_IMMORTAL_TAGS.indexOf(t) >= 0);
              if (immortal) {
                buffCreature(state, pi, l, op.atk || 0, op.hp || 0, 0);
                emit(state, { t: 'timeWarpBuff', p: pi, lane: l, name: c.name, atk: op.atk || 0, hp: op.hp || 0 });
                log(state, c.name + ' 세월을 이겨내다 (+' + (op.atk || 0) + '/+' + (op.hp || 0) + ')');
                continue;
              }
              /* ③ 시간의 수호자 가호 → 노화 면역(버프 없음) */
              if (aegis) {
                emit(state, { t: 'timeWarpAegis', p: pi, lane: l, name: c.name });
                continue;
              }
              /* ④ 그 외 필멸 크리처 → 노화로 파괴 (destroyCreature 가 reborn·fatalUsed 를 막아 부활·죽기 직전 변신 무시) */
              destroyCreature(state, pi, l);
              log(state, c.name + ' 노화로 소멸');
            }
          }
          cleanupDeaths(state);
          break;
        }
        default: break;
      }
    }
    state._elemCtx = prevElemCtx;
    state._auraSpellCaster = prevAuraCaster;
  }

  /* ---------- play validation ---------- */
  E.canAct = function (state, pIdx) {
    const p = P(state, pIdx);
    return state.winner == null && state.active === pIdx && p.actionsLeft > 0;
  };
  E.canGather = function (state, pIdx) {
    return E.canAct(state, pIdx) && playerAttrs(P(state, pIdx)).length > 0;
  };
  /* ---------- v81: 🎭 영웅 스킨 고유 스킬(필살기) — 매 전투 1회 · 내 턴 · 행동 소모 0 ---------- */
  function heroSkinOf(p) {
    const list = MD.HERO_SKINS || [];
    const id = p && p.heroSkin;
    if (!id) return null;
    for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  E.heroSkinOf = heroSkinOf;
  E.canHeroSkill = function (state, pIdx) {
    if (!state || state.winner != null) return false;
    const p = P(state, pIdx);
    if (!p) return false;
    if (state.active !== pIdx) return false;
    if (p.hp <= 0 || p.heroSkillUsed) return false;
    return !!heroSkinOf(p);
  };
  /* 필살기 효과 실행 — 적용된 효과를 사람이 읽는 요약으로 돌려준다 (이벤트·로그 공통) */
  function runHeroSkill(state, pIdx, p, skin) {
    const en = foe(pIdx);
    const note = [];
    const gainRes = function (attr, v) {
      const d = addRes(p, attr, v);
      if (d) { emit(state, { t: 'res', p: pIdx, attr: attr, v: d, total: p.res[attr] }); note.push(MD.ATTRS[attr].name + ' +' + d); }
      return d;
    };
    const hitHero = function (v) {
      const dealt = damageHero(state, en, v, { magic: true });
      if (dealt) note.push('적 영웅 ' + dealt + ' 피해');
      return dealt;
    };
    const healSelf = function (v) {
      const h = healHero(state, pIdx, v);
      if (h) note.push('영웅 HP +' + h);
      return h;
    };
    const sid = (skin.skill && skin.skill.id) || '';
    if (sid === 'gold_strike') {
      /* ⚔️ 황금의 기사 「황금의 일격」: 적 영웅 + 무작위 적 크리처 1명에게 3 피해 · 골드 +1 */
      const lanes = livingEnemies(state, pIdx);
      if (lanes.length) {
        const l = pickRand(state, lanes);
        const tc = P(state, en).lanes[l];
        const beforeHp = tc ? tc.hp : 0;
        const tname = tc ? tc.name : '적 크리처';
        damageCreature(state, en, l, 3, { magic: true, ignoreDef: true });
        const afterC = P(state, en).lanes[l] === tc ? tc.hp : 0;
        note.push(tname + ' ' + Math.max(0, beforeHp - afterC) + ' 피해');
        cleanupDeaths(state);
      }
      if (state.winner == null) hitHero(3);
      if (state.winner == null) gainRes('G', 1);
    } else if (sid === 'mana_burst') {
      /* 🔮 마나의 현자 「마나 폭발」: 마나 +2 · 가장 강한 아군 크리처 1명 ATK +2 */
      gainRes('M', 2);
      const allies = livingAllies(state, pIdx).map(function (l) { return { l: l, c: p.lanes[l] }; }).filter(function (x) { return x.c && x.c.hp > 0; });
      if (allies.length) {
        allies.sort(function (a, b) { return (b.c.atk - a.c.atk) || (a.l - b.l); });
        const tg = allies[0];
        buffCreature(state, pIdx, tg.l, 2, 0, 0);
        note.push(tg.c.name + ' ATK +2');
      }
    } else if (sid === 'holy_prayer') {
      /* ✨ 성광의 성녀 「성스러운 기도」: 내 영웅 HP +6 · 내 크리처 모두 HP +2 */
      healSelf(6);
      const allies = livingAllies(state, pIdx).filter(function (l) { return p.lanes[l] && p.lanes[l].hp > 0; });
      allies.forEach(function (l) { buffCreature(state, pIdx, l, 0, 2, 0); });
      if (allies.length) note.push('내 크리처 ' + allies.length + '명 HP +2');
    } else if (sid === 'dark_absorb') {
      /* 🩸 심연의 귀족 「어둠의 흡수」: 적 영웅 3 피해 · 내 영웅 HP +3 · 어둠 +1 */
      hitHero(3);
      if (state.winner == null) healSelf(3);
      if (state.winner == null) gainRes('D', 1);
    } else if (sid === 'life_breath') {
      /* 🌿 숲의 수호자 「생명의 숨결」: 자연 +2 · 내 크리처 모두 ATK +1 · HP +1 */
      gainRes('N', 2);
      const allies = livingAllies(state, pIdx).filter(function (l) { return p.lanes[l] && p.lanes[l].hp > 0; });
      allies.forEach(function (l) { buffCreature(state, pIdx, l, 1, 1, 0); });
      if (allies.length) note.push('내 크리처 ' + allies.length + '명 ATK +1 · HP +1');
    }
    return note.join(' · ');
  }
  E.levelReq = function (lv) { return lv >= 3 ? null : LV_XP[lv - 1]; };
  E.xpLeft = function (p) { const req = E.levelReq(p.lv); return req == null ? 0 : Math.max(0, req - (p.xp || 0)); };
  E.canLevelUp = function (state, pIdx) {
    const p = P(state, pIdx);
    if (!E.canAct(state, pIdx) || p.lv >= 3) return false;
    return (p.xp || 0) >= LV_XP[p.lv - 1];
  };
  E.canRecall = function (state, pIdx) {
    const p = P(state, pIdx);
    return E.canAct(state, pIdx) && p.cemetery.length > 0;
  };
  E.recallHpCost = function (state, pIdx) {
    const p = P(state, pIdx);
    return Math.min(p.cemetery.length, Math.max(0, p.hp - 1));
  };
  // 손패 카드의 현재 비용 = 기본 비용 + 무덤 비용 (묘지에 다녀온 횟수)
  E.cardCostNow = function (state, pIdx, cardOrId) {
    const p = P(state, pIdx);
    const id = (typeof cardOrId === 'string') ? cardOrId : (cardOrId && cardOrId.id);
    const def = MD.CARD[id]; if (!def) return 0;
    const gc = (cardOrId && typeof cardOrId === 'object') ? (cardOrId.graveCost || 0) : 0;
    let cost = def.lv[p.lv - 1].cost + gc;
    /* v24: 🔮 아케인 현자(스펠 강화형) — 주문(스펠) 카드 코스트 -1 (최소 1) */
    if (p.heroClass === 'sage' && def.type === 'spell') cost = Math.max(1, cost - 1);
    return cost;
  };
  /* v36: 지금 이 카드를 낼 수 없는 '정확한 사유' — '' = 낼 수 있음.
     반환값: '' | 'inactive'(내 턴 아님·행동 소진·전투 종료) | 'no_card' | 'res'(자원 부족)
             | 'board_full'(빈 레인 없음) | 'no_target'(지정 대상 없음)
     · E.canPlay 는 이 함수가 '' 인지로만 판정한다(손패 밝기·정렬·사유 배지가 모두 같은 기준을 쓴다). */
  E.playBlockReason = function (state, pIdx, iid) {
    const p = P(state, pIdx);
    if (!E.canAct(state, pIdx)) return 'inactive';
    const h = p.hand.find(x => x.iid === iid); if (!h) return 'no_card';
    const def = MD.CARD[h.id]; if (!def) return 'no_card';
    /* v63: 원작 변종 룰 — -1 변종은 영웅 Lv.1 발동 불가 · +1 변종은 영웅 EXP -1 소모(EXP 0이면 발동 불가)
       v69: 영웅 Lv.3 만렙에서는 gainXp 가 경험치를 더 쌓지 않으므로 +1 변종(Lv.4)의 EXP 조건을 면제한다 */
    const vSp = MD.splitVariantId ? MD.splitVariantId(h.id) : { tag: null };
    if (vSp.tag === '-1' && (p.lv || 1) <= 1) return 'variant_low';
    if (vSp.tag === '+1' && (p.lv || 1) < 3 && (p.xp || 0) < 1) return 'exp';
    const L = def.lv[p.lv - 1];
    if ((p.res[def.attr] || 0) < E.cardCostNow(state, pIdx, h)) return 'res';
    if (def.type === 'creature' && !p.lanes.some(l => !l)) return 'board_full'; // board full
    if (def.type === 'spell') {
      if (L.target === 'enemyCreature' && livingEnemies(state, pIdx).length === 0) return 'no_target';
      if (L.target === 'allyCreature' && livingAllies(state, pIdx).length === 0) return 'no_target';
      if (L.target === 'chain' && livingEnemies(state, pIdx).length === 0) return 'no_target';
      if (L.target === 'anyCreature' && livingEnemies(state, pIdx).length === 0 && livingAllies(state, pIdx).length === 0) return 'no_target';
      /* v37: 영혼 제물 — 아군을 희생해 적을 제거하는 주문은 적 크리처가 없으면 시전 불가 */
      if (L.target === 'allyCreature' && livingEnemies(state, pIdx).length === 0 && (L.eff || []).some(function (o) { return o.op === 'destroyRandomEnemy' || o.op === 'destroyStrongestEnemy' || o.op === 'destroyWeakRandomEnemy'; })) return 'no_target';
      /* v26: 3용사 — 빈 레인이 없으면 시전 불가 */
      if ((L.eff || []).some(function (o) { return o.op === 'summonThreeHeroes'; }) && !p.lanes.some(l => !l)) return 'board_full';
      /* v38: 홀리스피어(적 전체 파괴) — 적 크리처가 없고, 영웅 피해 같은 다른 독립 효과도 없으면 대상 없음.
         (Lv.3처럼 destroyAllEnemy + dmgEnemyHero 조합이면 적이 없어도 영웅 피해를 줄 수 있으므로 막지 않는다) */
      if (L.target === 'none' && (L.eff || []).some(function (o) { return o.op === 'destroyAllEnemy'; }) && livingEnemies(state, pIdx).length === 0
          && !(L.eff || []).some(function (o) { return o.op === 'dmgEnemyHero' || o.op === 'healHero' || o.op === 'addRes' || o.op === 'summonToken' || o.op === 'buffAllAlly'; })) return 'no_target';
    }
    return '';
  };
  E.canPlay = function (state, pIdx, iid) {
    return E.playBlockReason(state, pIdx, iid) === '';
  };

  /* ---------- apply action ---------- */
  /* ============================================================
     v82: ⚡ 원작 G3·G4 확장팩 신규 메커니즘
     ① 매복(ambush) — 소환한 턴에 맞은편 레인이 비어 있으면 즉시 1회 기습 공격
     ② 필드 결계(fieldAura) — 3턴간 전장 결계 전개 · 매 턴 시작 시 1회 발동
     ============================================================ */
  function setFieldAura(state, pIdx, auraId) {
    const info = MD.FIELD_AURA_BY_ID ? MD.FIELD_AURA_BY_ID[auraId] : null;
    if (!info || state.winner != null) return null;
    const turns = info.turns || MD.FIELD_AURA_TURNS || 3;
    state.fieldAura = { id: info.id, turns, owner: pIdx, setTurn: state.turn };
    emit(state, { t: 'fieldAura', id: info.id, name: info.name, icon: info.icon, attr: info.attr, color: info.color, desc: info.desc, short: info.short, turns, owner: pIdx, p: pIdx });
    log(state, P(state, pIdx).name + ': ' + info.icon + ' 필드 결계 「' + info.name + '」 — ' + info.desc + ' (' + turns + '턴)');
    return info;
  }
  E.setFieldAura = setFieldAura;
  E.fieldAuraOf = function (state) { return (state && state.fieldAura) ? (MD.FIELD_AURA_BY_ID[state.fieldAura.id] || null) : null; };

  function runAmbushStrike(state, pIdx, lane, c) {
    if (state.winner != null || !c || c.hp <= 0) return false;
    const defP = foe(pIdx), enemy = P(state, defP);
    if (enemy.lanes[lane]) return false;   /* 맞은편 레인이 비어 있을 때만 */
    c.attacked = true;                      /* 기습으로 그 턴 공격을 마친다 */
    let target = { kind: 'hero', lane: -1 };
    if (!c.kw.ignoreGuard) {
      const gi = guardIntercept(state, defP, lane);
      if (gi != null) target = { kind: 'creature', lane: gi, intercepted: true };
    }
    emit(state, { t: 'ambush', p: pIdx, lane, name: c.name, atk: c.atk, tgtSide: target.kind === 'hero' ? 'hero' : 'creature', tgtLane: target.lane, intercepted: !!target.intercepted });
    const prevKillA = killCtx; killCtx = { killer: pIdx, via: 'melee' };
    if (target.kind === 'hero') {
      emit(state, { t: 'attack', atkP: pIdx, atkLane: lane, tgtSide: 'hero', tgtLane: -1, atk: c.atk, defAtk: 0, hit: 0, hits: 1, ambush: true });
      const dealtH = damageHero(state, defP, c.atk, { phys: true });
      if (c.kw.vamp) healHero(state, pIdx, c.atk);
      log(state, c.name + ' 매복 기습! → ' + P(state, defP).name + ' 영웅에게 ' + dealtH + ' 피해');
    } else {
      const tc = enemy.lanes[target.lane];
      if (tc) {
        emit(state, { t: 'attack', atkP: pIdx, atkLane: lane, tgtSide: 'creature', tgtLane: target.lane, atk: c.atk, defAtk: 0, tgtDef: tc.def, intercepted: !!target.intercepted, hit: 0, hits: 1, ambush: true });
        const defBefore = tc.hp;
        killCtx.by = c;
        const dealtC = damageCreature(state, defP, target.lane, c.atk, { magic: false, ignoreDef: !!c.ignoreDef });
        if (c.kw.pierce) {
          const excess = Math.max(0, (c.atk - (c.ignoreDef ? 0 : (tc.def || 0))) - Math.max(0, defBefore));
          if (excess > 0) damageHero(state, defP, excess, { phys: true });
        }
        if (c.kw.vamp) healHero(state, pIdx, Math.min(dealtC, Math.max(0, defBefore)));
        log(state, c.name + ' 매복 기습! → ' + tc.name + '에게 ' + dealtC + ' 피해');
      }
    }
    cleanupDeaths(state);
    killCtx = prevKillA;
    return true;
  }

  E.applyAction = function (state, pIdx, action) {
    if (state.winner != null) return { ok: false, error: 'ended' };
    if (state.active !== pIdx) return { ok: false, error: 'not_your_turn' };
    const p = P(state, pIdx);
    /* v81: heroSkill 은 행동 소모 0 자유 행동 — 행동을 다 쓴 뒤에도 내 턴이면 발동할 수 있다 */
    if (action.type !== 'end' && action.type !== 'heroSkill' && p.actionsLeft <= 0) return { ok: false, error: 'no_actions' };
    const eventsBefore = state.seq;

    switch (action.type) {
      case 'heroSkill': {
        if (p.heroSkillUsed) return { ok: false, error: 'hero_skill_used' };
        if (p.hp <= 0) return { ok: false, error: 'hero_down' };
        const skin = heroSkinOf(p);
        if (!skin) return { ok: false, error: 'no_hero_skin' };
        p.heroSkillUsed = true;
        emit(state, { t: 'heroSkill', p: pIdx, skinId: skin.id, skinName: skin.name, skinIcon: skin.icon, img: skin.img, attr: skin.attr,
          skillId: skin.skill.id, name: skin.skill.name, icon: skin.skill.icon, desc: skin.skill.desc, short: skin.skill.short });
        const effTxt = runHeroSkill(state, pIdx, p, skin);
        log(state, p.name + ': ' + skin.icon + ' 「' + skin.skill.name + '」 발동! (' + (effTxt || skin.skill.short) + ')');
        break;
      }
      case 'gather': {
        if (!E.canGather(state, pIdx)) return { ok: false, error: 'cannot_gather' };
        const attrs = playerAttrs(p);
        const attr = pickRand(state, attrs); // 덱 속성 중 무작위 +1
        const d = addRes(p, attr, 1);
        p.actionsLeft -= 1; p.acted = { type: 'gather', attr };
        emit(state, { t: 'gather', p: pIdx, attr, total: p.res[attr], gain: d, left: p.actionsLeft });
        log(state, p.name + ': ' + MD.ATTRS[attr].name + ' 자원 획득 (+' + (d || 0) + ')');
        gainXp(state, pIdx, 2, 'action');
        /* v47: 요일 효과 — 화(골드)/금(어둠) 자원 얻기 훅 */
        if (state.dayEffect === 2 && attr === 'G' && state.winner == null) {
          if (rand(state) < 0.2) {
            const dg2 = addRes(p, 'G', 1);
            emit(state, { t: 'dayEffect', kind: 'gatherGold', p: pIdx, attr: 'G', v: dg2, bonus: true });
            damageHero(state, pIdx ^ 1, 1, { magic: true });
          }
        }
        if (state.dayEffect === 5 && attr === 'D' && state.winner == null) {
          emit(state, { t: 'dayEffect', kind: 'gatherDark', p: pIdx, attr: 'D' });
          damageHero(state, pIdx ^ 1, 1, { magic: true });
        }
        break;
      }
      case 'discard': {
        if (p.actionsLeft <= 0) return { ok: false, error: 'no_actions' };
        const k = p.hand.findIndex(x => x.iid === action.iid);
        if (k < 0) return { ok: false, error: 'no_card' };
        const card = p.hand.splice(k, 1)[0];
        const def = MD.CARD[card.id];
        p.cemetery.push({ iid: card.iid, id: card.id, graveCost: (card.graveCost || 0) + 1 });
        const d = addRes(p, def.attr, 1); // 원작: 버린 카드의 속성 자원 +1
        p.actionsLeft -= 1; p.acted = { type: 'discard', id: card.id };
        emit(state, { t: 'discard', p: pIdx, iid: card.iid, id: card.id, attr: def.attr, res: p.res[def.attr], gain: d, left: p.actionsLeft });
        log(state, p.name + ': ' + def.name + ' 버리기 → ' + MD.ATTRS[def.attr].name + ' +1');
        gainXp(state, pIdx, 2, 'action');
        break;
      }
      case 'levelup': {
        if (!E.canLevelUp(state, pIdx)) return { ok: false, error: 'cannot_levelup' };
        const need = LV_XP[p.lv - 1];
        p.xp = Math.max(0, (p.xp || 0) - need);
        p.lv += 1;
        // 원작: 현재 HP의 25%(올림)만큼 최대 HP·현재 HP가 함께 증가 (v63: 변종 카드 N장 덱은 -2%p×N, 최소 +10%)
        const hpPct = (p.levelupHpPct != null) ? p.levelupHpPct : LEVELUP_HP_PCT;
        const hpGain = Math.ceil(p.hp * hpPct);
        p.maxHp += hpGain; p.hp += hpGain;
        const resGain = grantLevelUpResources(state, p);
        p.actionsLeft -= 1; p.acted = { type: 'levelup', lv: p.lv };
        emit(state, { t: 'levelup', p: pIdx, lv: p.lv, hp: p.hp, maxHp: p.maxHp, hpGain, hpPct, resGain, left: p.actionsLeft });
        log(state, p.name + ': 영웅 Lv.' + p.lv + ' 레벨 업! (HP +' + hpGain + ')');
        gainXp(state, pIdx, 2, 'action');
        /* v63: 원작 전장 — 레벨업 시 다른 카드로 각성하지 않는다 (손패 카드는 새 레벨 능력치로 자동 스케일링, 필드 크리처는 소환 당시 레벨 유지) */
        break;
      }
      case 'recall': {
        if (!E.canRecall(state, pIdx)) return { ok: false, error: 'cannot_recall' };
        // 원작: 묘지의 모든 카드를 손패로. 묘지 장수만큼 HP를 지불(1 미만으로는 내려가지 않음)
        const n = p.cemetery.length;
        const hpCost = Math.min(n, Math.max(0, p.hp - 1));
        /* v47: 요일 효과 — 수(마나의 날) 묘지 재생 시 묘지의 마나 카드 수만큼 추가 피해 */
        const recallManaN = (state.dayEffect === 3) ? p.cemetery.filter(c => MD.CARD[c.id] && MD.CARD[c.id].attr === 'M').length : 0;
        p.hp -= hpCost;
        emit(state, { t: 'recall', p: pIdx, n, hpCost, hp: p.hp });
        if (hpCost > 0) {
          gainXp(state, foe(pIdx), 1, 'recallHit'); // 상대 영웅 피격으로 처리 → 상대 경험치 +1
          log(state, p.name + ': 묘지 재생 — 카드 ' + n + '장, HP -' + hpCost);
        }
        if (recallManaN > 0 && state.winner == null) {
          emit(state, { t: 'dayEffect', kind: 'recallMana', p: pIdx, attr: 'M', amount: recallManaN });
          damageHero(state, pIdx ^ 1, recallManaN, { magic: true });
        }
        if (state.dayEffect === 5 && state.winner == null) {
          const dFri = addRes(p, 'D', 1);
          if (dFri) emit(state, { t: 'dayEffect', kind: 'recallDark', p: pIdx, attr: 'D', v: dFri });
        }
        p.cemetery.forEach(c => p.hand.push(mkHandCard(state, c.id, c.graveCost || 0)));
        p.cemetery = [];
        p.actionsLeft -= 1; p.acted = { type: 'recall', n };
        gainXp(state, pIdx, 2, 'action');
        break;
      }
      case 'fuse': {
        /* v63: 원작 전장 — 전투 중 손패 카드 합체(융합)는 사용할 수 없다 */
        return { ok: false, error: 'fuse_disabled' };
      }
      case 'play': {
        const k = p.hand.findIndex(x => x.iid === action.iid);
        if (k < 0) return { ok: false, error: 'no_card' };
        const card = p.hand[k];
        const def = MD.CARD[card.id];
        const L = def.lv[p.lv - 1];
        const cost = E.cardCostNow(state, pIdx, card);
        if ((p.res[def.attr] || 0) < cost) return { ok: false, error: 'no_res' };
        /* v63: 원작 변종 룰 — -1 변종 Lv.1 발동 불가 · +1 변종 EXP 0 발동 불가
           v69: 영웅 Lv.3 만렙은 EXP 조건 면제(경험치가 쌓이지 않으므로 +1 변종 Lv.4를 영구히 못 내던 버그 수정) */
        const vSp = MD.splitVariantId ? MD.splitVariantId(card.id) : { tag: null };
        if (vSp.tag === '-1' && (p.lv || 1) <= 1) return { ok: false, error: 'variant_low' };
        if (vSp.tag === '+1' && (p.lv || 1) < 3 && (p.xp || 0) < 1) return { ok: false, error: 'exp' };
        const vEffLv = MD.cardEffectiveLevel ? MD.cardEffectiveLevel(card.id, p.lv) : p.lv;
        const vTagTxt = vSp.tag ? (' [' + (MD.variantTagText ? MD.variantTagText(vSp.tag) : vSp.tag) + ' 변종]') : '';
        if (def.type === 'creature') {
          if (action.lane == null || action.lane < 0 || action.lane > 4) return { ok: false, error: 'no_lane' };
          if (p.lanes[action.lane]) return { ok: false, error: 'lane_full' };
          p.res[def.attr] -= cost;
          /* v63: +1 변종 — 발동 시 영웅 경험치 -1 소모 · v69: 영웅 Lv.3 만렙은 EXP 면제(차감·방출 없음) */
          if (vSp.tag === '+1' && (p.lv || 1) < 3) {
            p.xp = Math.max(0, (p.xp || 0) - 1);
            emit(state, { t: 'variantXp', p: pIdx, iid: card.iid, cid: card.id, xp: p.xp, v: -1 });
          }
          p.hand.splice(k, 1);
          const c = mkCreature(state, pIdx, card.id, p.lv, { graveCost: card.graveCost || 0 });
          c.summonedTurn = state.turn;
          p.lanes[action.lane] = c;
          p.actionsLeft -= 1; p.acted = { type: 'play', id: card.id, lane: action.lane };
          emit(state, { t: 'summon', p: pIdx, lane: action.lane, iid: c.iid, cid: card.id, lv: p.lv, name: def.name, atk: c.atk, hp: c.hp, def: c.def, cost, attr: def.attr, variant: vSp.tag || null, left: p.actionsLeft });
          log(state, p.name + ': ' + def.name + vTagTxt + ' Lv.' + vEffLv + ' 소환 (' + (action.lane + 1) + '번 레인)');
          /* v94: 🧬 종족 시너지 — 내 크리처 소환 시 상대 영웅 피해 (언데드 D 「불멸의 군단」) */
          if (state.winner == null && p.synergy && p.synergy.active && p.synergy.effects && p.synergy.effects.onSummonEnemyDmg > 0) {
            const sdN = p.synergy.effects.onSummonEnemyDmg;
            const sdDealt = damageHero(state, foe(pIdx), sdN, { magic: true, noXp: true, synergy: true });
            emit(state, { t: 'synergySummon', p: pIdx, kind: 'enemyDmg', amount: sdDealt, hp: P(state, foe(pIdx)).hp, combo: p.synergy.comboId || '' });
          }
          gainXp(state, pIdx, 2, 'action');
          /* v47: 요일 효과 — 수(마나 추가 경험치) / 월(빛 소환수 방어 +1) / 목(자연 소환수 → 랜덤 최대 체력 +1) */
          if (state.dayEffect === 3 && def.attr === 'M') {
            const bx = p.lv === 1 ? 1 : 4;
            gainXp(state, pIdx, bx, 'dayEffect');
            emit(state, { t: 'dayEffect', kind: 'manaXp', p: pIdx, amount: bx });
          }
          if (state.dayEffect === 1 && def.attr === 'L') {
            buffCreature(state, pIdx, action.lane, 0, 0, 1);
            emit(state, { t: 'dayEffect', kind: 'lightSummon', p: pIdx, lane: action.lane, def: 1 });
          }
          if (state.dayEffect === 4 && def.attr === 'N') {
            const allC = [];
            for (let pi4 = 0; pi4 < 2; pi4++) for (let l4 = 0; l4 < 5; l4++) { const cc4 = P(state, pi4).lanes[l4]; if (cc4) allC.push({ p: pi4, lane: l4, c: cc4 }); }
            if (allC.length) { const pk4 = pickRand(state, allC); pk4.c.maxHp += 1; emit(state, { t: 'dayEffect', kind: 'natureSummon', p: pIdx, tgtP: pk4.p, tgtLane: pk4.lane, name: pk4.c.name, maxHp: pk4.c.maxHp }); }
          }
          if (L.entry && L.entry.length) {
            applyOps(state, pIdx, L.entry, { cid: card.id, attr: def.attr, self: c }, c);
            cleanupDeaths(state);
          }
          /* v90: ⚔️ 에린 로그라이크 원정 — 소환 유물 (⚔ 용맹의 깃발 · 🌿 생명의 뿌리 · 🧱 수호의 갑옷 · 🪨 철벽의 문장 · 🔗 에린의 결속) */
          if (state.winner == null && pIdx === 0 && state.meta && state.meta.expedition && p.lanes[action.lane] === c && c.hp > 0) {
            const exSa = exRelic(state, 'summon_atk');
            const exSh = exRelic(state, 'summon_hp');
            const exSd = exRelic(state, 'summon_def') + (state.turn === 1 ? exRelic(state, 'first_def') : 0);
            const exSr = exRelic(state, 'summon_res');
            if (exSa || exSh || exSd) {
              buffCreature(state, 0, action.lane, exSa, 2 * exSh, exSd);
              emit(state, { t: 'expeditionRelic', kind: 'summonBuff', p: 0, lane: action.lane, atk: exSa, hp: 2 * exSh, def: exSd, cAtk: c.atk, cHp: c.hp, cDef: c.def });
            }
            if (exSr > 0) {
              const dSr = addRes(p, def.attr, exSr);
              if (dSr) emit(state, { t: 'expeditionRelic', kind: 'summonRes', p: 0, attr: def.attr, v: dSr, total: p.res[def.attr] });
            }
          }
          /* v82: ⚡ 매복(ambush) — 맞은편 레인이 비어 있으면 그 턴 즉시 1회 기습 공격 */
          if (state.winner == null && p.lanes[action.lane] === c && c.hp > 0 && !c.silenced && c.kw.ambush && !P(state, foe(pIdx)).lanes[action.lane]) {
            runAmbushStrike(state, pIdx, action.lane, c);
          }
          /* v82: ⚡ 필드 결계(fieldAura) — 크리처 등장 시 3턴간 결계 전개 */
          if (state.winner == null && (p.lanes[action.lane] === c)) {
            const faCr = (L && L.fieldAura) || def.fieldAura;
            if (faCr) setFieldAura(state, pIdx, faCr);
          }
        } else {
          // spell target validation
          const tgt = L.target || 'none';
          let targetLane = null;
          let targetOwner = null;
          if (tgt === 'enemyCreature') {
            if (action.targetLane == null || !P(state, foe(pIdx)).lanes[action.targetLane]) return { ok: false, error: 'bad_target' };
            targetLane = action.targetLane;
          } else if (tgt === 'allyCreature') {
            if (action.targetLane == null || !p.lanes[action.targetLane]) return { ok: false, error: 'bad_target' };
            targetLane = action.targetLane;
          } else if (tgt === 'anyCreature') {
            /* v24 마검: 적·아군 크리처 어느 쪽이든 지정 가능 */
            const ts = (action.targetSide === 'ally') ? pIdx : foe(pIdx);
            if (action.targetLane == null || action.targetLane < 0 || action.targetLane > 4 || !P(state, ts).lanes[action.targetLane]) return { ok: false, error: 'bad_target' };
            targetLane = action.targetLane; targetOwner = ts;
          } else if (tgt === 'none' && (L.eff || []).some(function (o) { return o.op === 'summonThreeHeroes'; })) {
            /* v26: 3용사 — 빈 레인이 없으면 시전 불가 */
            if (!p.lanes.some(l => !l)) return { ok: false, error: 'no_lane' };
          } else if (tgt === 'chain') {
            /* v24 체인라이트닝: ltr / rtl / range */
            if (livingEnemies(state, pIdx).length === 0) return { ok: false, error: 'bad_target' };
            if (action.mode !== 'ltr' && action.mode !== 'rtl' && action.mode !== 'range') return { ok: false, error: 'bad_mode' };
            if (action.startLane == null || action.startLane < 0 || action.startLane > 4) return { ok: false, error: 'bad_target' };
            if (action.mode === 'range' && (action.endLane == null || action.endLane < 0 || action.endLane > 4)) return { ok: false, error: 'bad_target' };
          }
          p.res[def.attr] -= cost;
          /* v63: +1 변종 — 발동 시 영웅 경험치 -1 소모 · v69: 영웅 Lv.3 만렙은 EXP 면제(차감·방출 없음) */
          if (vSp.tag === '+1' && (p.lv || 1) < 3) {
            p.xp = Math.max(0, (p.xp || 0) - 1);
            emit(state, { t: 'variantXp', p: pIdx, iid: card.iid, cid: card.id, xp: p.xp, v: -1 });
          }
          p.hand.splice(k, 1);
          p.actionsLeft -= 1; p.acted = { type: 'play', id: card.id };
          const sideOut = (tgt === 'enemyCreature') ? 'enemy' : (tgt === 'allyCreature' ? 'ally' : (targetOwner != null ? (targetOwner === pIdx ? 'ally' : 'enemy') : null));
          emit(state, { t: 'spell', p: pIdx, cid: card.id, lv: p.lv, name: def.name, attr: def.attr, targetLane, targetSide: sideOut, cost, left: p.actionsLeft,
            variant: vSp.tag || null,
            chainMode: (tgt === 'chain') ? action.mode : undefined, chainStart: (tgt === 'chain') ? action.startLane : undefined, chainEnd: (tgt === 'chain' && action.mode === 'range') ? action.endLane : undefined });
          log(state, p.name + ': ' + def.name + vTagTxt + ' Lv.' + vEffLv + ' 주문' + ((tgt === 'chain') ? ' (' + action.mode + ' ' + (action.startLane + 1) + (action.mode === 'range' ? '~' + (action.endLane + 1) : '') + '번 칸)' : ''));
          gainXp(state, pIdx, 2, 'action');
          /* v47: 요일 효과 — 수(마나 카드 추가 경험치) */
          if (state.dayEffect === 3 && def.attr === 'M') {
            const bxS = p.lv === 1 ? 1 : 4;
            gainXp(state, pIdx, bxS, 'dayEffect');
            emit(state, { t: 'dayEffect', kind: 'manaXp', p: pIdx, amount: bxS });
          }
          const prevKill = killCtx; killCtx = { killer: pIdx, via: 'spell' };
          /* v56: 닌자: 한조 — 주문 타겟이 될 때 분신 소환 + 통나무 변신 (주문은 같은 좌표의 통나무에 해결된다) */
          if (targetLane != null) {
            const swOwner = (targetOwner != null) ? targetOwner : ((tgt === 'enemyCreature') ? foe(pIdx) : (tgt === 'allyCreature' ? pIdx : null));
            if (swOwner != null) {
              const tcSW = P(state, swOwner).lanes[targetLane];
              if (tcSW && !tcSW.isToken && !tcSW.silenced && tcSW.onSpellTargetSwapLog) {
                const sw = tcSW.onSpellTargetSwapLog;
                const opSW = P(state, swOwner);
                const orderSW = [2, 1, 3, 0, 4].filter(l => l !== targetLane && !opSW.lanes[l]);
                if (orderSW.length) {
                  const slSW = orderSW[0];
                  const cl = mkCreature(state, swOwner, sw.clone, tcSW.lv, {});
                  cl.atk = tcSW.atk; cl.hp = tcSW.hp; cl.maxHp = tcSW.maxHp; cl.def = tcSW.def;   /* 현재 스탯 스냅샷 복사 */
                  cl.silenced = true; cl.summonedTurn = state.turn; cl.onSpellTargetSwapLog = null;
                  opSW.lanes[slSW] = cl;
                  emit(state, { t: 'summon', p: swOwner, lane: slSW, iid: cl.iid, cid: cl.cid, lv: cl.lv, name: cl.name, isToken: true, atk: cl.atk, hp: cl.hp, kw: [] });
                  log(state, tcSW.name + ' 분신 소환');
                }
                const lg = transformCreature(state, swOwner, targetLane, sw.log, { hpMode: 'full' });
                if (lg) { lg.silenced = true; lg.summonedTurn = tcSW.summonedTurn; log(state, tcSW.name + ' → 통나무 변신'); }
              }
            }
          }
          applyOps(state, pIdx, L.eff, { cid: card.id, attr: def.attr, targetLane, targetSide: sideOut, targetOwner,
            chainMode: (tgt === 'chain') ? action.mode : null, chainStart: action.startLane, chainEnd: action.endLane }, null);
          cleanupDeaths(state);
          /* v90: ⚔️ 에린 로그라이크 원정 — 주문 유물 (🔮 주문 폭주의 고서 적 영웅 -1 · 📜 치유의 주문서 HP +1) */
          if (state.winner == null && pIdx === 0 && state.meta && state.meta.expedition) {
            const exSpD = exRelic(state, 'spell_dmg');
            const exSpH = exRelic(state, 'spell_heal');
            if (exSpD > 0) {
              damageHero(state, 1, exSpD, { magic: true, noXp: true });
              emit(state, { t: 'expeditionRelic', kind: 'spellDmg', p: 1, amount: exSpD, hp: P(state, 1).hp });
            }
            if (exSpH > 0 && state.winner == null && p.hp > 0 && p.hp < p.maxHp) {
              const hSp = healHero(state, 0, exSpH);
              if (hSp) emit(state, { t: 'expeditionRelic', kind: 'spellHeal', p: 0, amount: hSp, hp: p.hp });
            }
          }
          /* v82: ⚡ 필드 결계(fieldAura) 주문 — 시전 후 3턴간 결계 전개 */
          if (state.winner == null) {
            const faSp = (L && L.fieldAura) || def.fieldAura;
            if (faSp) setFieldAura(state, pIdx, faSp);
          }
          /* v47: 요일 효과 — 목(자연 주문 → 상대 랜덤 소환수 최대 체력 +1) */
          if (state.dayEffect === 4 && def.attr === 'N' && state.winner == null) {
            const les4 = livingEnemies(state, pIdx);
            if (les4.length) {
              const le4 = pickRand(state, les4); const ec4 = P(state, foe(pIdx)).lanes[le4];
              if (ec4) { ec4.maxHp += 1; emit(state, { t: 'dayEffect', kind: 'natureSpell', p: pIdx, tgtP: foe(pIdx), tgtLane: le4, name: ec4.name, maxHp: ec4.maxHp }); }
            }
          }
          /* v37: 주문학자 등 — 주문 시전 시 아군 크리처의 발동 효과 */
          if (state.winner == null) {
            for (let sl = 0; sl < 5; sl++) {
              const sc = p.lanes[sl];
              if (!sc || sc.silenced || !sc.spellTrigger) continue;
              const stg = sc.spellTrigger;
              if (stg.res > 0) {
                const aST = sc.attr || 'M';
                const dST = addRes(p, aST, stg.res);
                if (dST) emit(state, { t: 'res', p: pIdx, attr: aST, v: dST });
              }
              if (stg.dmgRandom > 0) {
                const lanesST = randomN(state, livingEnemies(state, pIdx), 1);
                lanesST.forEach(function (l) { damageCreature(state, foe(pIdx), l, stg.dmgRandom, { magic: true }); });
                cleanupDeaths(state);
              }
              emit(state, { t: 'spellTrigger', p: pIdx, lane: sl, name: sc.name, res: stg.res || 0, dmgRandom: stg.dmgRandom || 0 });
              if (state.winner != null) break;
            }
          }
          /* v55: 아크 마도서(타 속성) — 마력 역류: 내가 주문을 시전할 때마다 장착 크리처가 방어 무시 피해 */
          if (state.winner == null) {
            for (let ml = 0; ml < 5; ml++) {
              const mc = p.lanes[ml];
              if (!mc || mc.silenced || !mc.manaOverload || !(mc.manaOverload.dmg > 0)) continue;
              const hpBM = mc.hp;
              damageCreature(state, pIdx, ml, mc.manaOverload.dmg, { magic: false, ignoreDef: true });
              emit(state, { t: 'equipTick', p: pIdx, lane: ml, kind: 'overload', amount: Math.min(mc.manaOverload.dmg, Math.max(0, hpBM)), hp: mc.hp, name: mc.name });
              cleanupDeaths(state);
              if (state.winner != null) break;
            }
          }
          killCtx = prevKill;
          p.cemetery.push({ iid: card.iid, id: card.id, graveCost: (card.graveCost || 0) + 1 });
        }
        /* v47: 특수 조건 — 카드 사용 지정 횟수 */
        if (state.obj && pIdx === state.obj.owner) objTrackPlay(state, def, card);
        break;
      }
      default: return { ok: false, error: 'unknown_action' };
    }
    /* v47: 특수 조건 평가 + 소환/주문 카운터 반영 (objective 없으면 no-op) */
    if (state.obj) {
      const ob = state.obj;
      if (pIdx === ob.owner) {
        const evsN = state.events.filter(e => e.seq > eventsBefore);
        ob.summons += evsN.filter(e => e.t === 'summon' && e.p === pIdx).length;
        ob.spells += evsN.filter(e => e.t === 'spell' && e.p === pIdx).length;
      }
      checkObjective(state);
    }
    return { ok: true, events: state.events.filter(e => e.seq > eventsBefore) };
  };

  /* ---------- combat ---------- */
  // 원작: 소환한 턴에는 공격 불가(속공 키워드 예외). 선공 첫 턴 별도 제약은 없음.
  E.canAttackNow = function (state, pIdx, c) {
    if (!c) return false;
    if (c.attacked) return false;
    if (c.summonedTurn < state.turn) return true;
    if (c.kw.rush) return true; // 속공: 소환한 턴에도 공격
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
    me.actionsLeft = 0;

    // 1) 전투 페이즈: 내 크리처가 왼쪽부터 공격 (공격측 일방 공격 · 반격 없음)
    //    v24: 2회 공격(doubleStrike) · 연사(multiHit) · 방어 무시(ignoreDef) · 수호 무시(ignoreGuard) · 광란(frenzy)
    const prevKill = killCtx; killCtx = { killer: atkP, via: 'melee' };
    /* v47: scriptedAi — passive / skipAttack 턴이면 공격하지 않는다 */
    const scriptedSkip = scriptedSkipAttack(state, atkP);
    for (let lane = 0; lane < 5 && !scriptedSkip; lane++) {
      if (state.winner != null) break;
      const c = me.lanes[lane];
      if (!c || !E.canAttackNow(state, atkP, c)) continue;
      /* v55: 용의 갑옷(타 속성) 무거운 비늘 — 다음 공격을 건너뛴다 (atk 0 이어도 지연 1회는 소모) */
      if (c.attackDelay > 0) {
        c.attackDelay -= 1;
        emit(state, { t: 'attackDelay', p: atkP, lane, name: c.name, left: c.attackDelay });
        continue;
      }
      if (c.atk <= 0) continue;
      const hits = c.multiHitNum > 1 ? c.multiHitNum : (c.doubleStrike ? 2 : 1);
      const frenzied = (c.frenzy || 0) > 0;
      const raging = !c.silenced && !!c.obsidianRage;   /* v55: 흑요석 광기 — 적 진영 무작위 · 수호 무시 */
      c.attacked = true;
      /* v37: 황금 용병 대장 — 공격 시 다른 아군 크리처 버프 */
      if (!c.silenced && c.attackBuff && (c.attackBuff.atk || c.attackBuff.hp || c.attackBuff.def)) {
        for (let al = 0; al < 5; al++) {
          if (al === lane) continue;
          const ac = me.lanes[al]; if (!ac) continue;
          buffCreature(state, atkP, al, c.attackBuff.atk || 0, c.attackBuff.hp || 0, c.attackBuff.def || 0);
        }
        emit(state, { t: 'attackBuff', p: atkP, lane, atk: c.attackBuff.atk || 0, name: c.name });
      }
      /* v56: 야수인: 데이빗 — 공격할 때마다 최대 체력 +2 (현재 체력도 +2, buffCreature 가 buff 이벤트 출력) */
      if (!c.silenced && c.onAttackMaxHpGrow) {
        buffCreature(state, atkP, lane, 0, c.onAttackMaxHpGrow, 0);
        emit(state, { t: 'attackBuff', p: atkP, lane, atk: 0, hp: c.onAttackMaxHpGrow, name: c.name });
      }
      for (let hit = 0; hit < hits; hit++) {
        if (state.winner != null) break;
        if (me.lanes[lane] !== c || c.hp <= 0) break;
        let target;
        if (frenzied || raging) {
          /* v24 광란 / v55 흑요석 광기: 수호 무시 · 적 크리처 + 적 영웅 중 무작위 대상 */
          const pool = livingEnemies(state, atkP).map(l => ({ kind: 'creature', lane: l }));
          pool.push({ kind: 'hero', lane: -1 });
          target = pickRand(state, pool);
        } else {
          target = { kind: enemy.lanes[lane] ? 'creature' : 'hero', lane: lane };
          if (!c.kw.ignoreGuard) {
            if (target.kind === 'creature' && !enemy.lanes[lane].kw.guard) {
              const gi = guardIntercept(state, defP, lane);
              if (gi != null) target = { kind: 'creature', lane: gi, intercepted: true };
            } else if (target.kind === 'hero') {
              const gi = guardIntercept(state, defP, lane);
              if (gi != null) target = { kind: 'creature', lane: gi, intercepted: true };
            }
          }
        }
        if (target.kind === 'hero') {
          /* v47: 요일 효과 — 토(삼하인): 영웅 HP≤3에서 상대 영웅 공격 시 랜덤 자원 +1 / HP≤5이면 영웅 3 회복 */
          if (state.dayEffect === 6) {
            if (me.hp <= 3) {
              const aa6 = playerAttrs(me);
              if (aa6.length) { const ra6 = pickRand(state, aa6); const d6 = addRes(me, ra6, 1); if (d6) emit(state, { t: 'dayEffect', kind: 'satRes', p: atkP, attr: ra6, v: d6 }); }
            }
            if (me.hp <= 5) { const h6 = healHero(state, atkP, 3); if (h6) emit(state, { t: 'dayEffect', kind: 'satHeal', p: atkP, amount: h6 }); }
          }
          killCtx.by = null;
          emit(state, { t: 'attack', atkP, atkLane: lane, tgtSide: 'hero', tgtLane: -1, atk: c.atk, defAtk: 0, hit: hit, hits, frenzy: frenzied, rage: raging || undefined });
          damageHero(state, defP, c.atk, { phys: true });
          if (c.kw.vamp) healHero(state, atkP, c.atk);
          cleanupDeaths(state);
        } else {
          const tc = enemy.lanes[target.lane];
          if (!tc) continue;
          /* v55: 성검 — 어둠(D) 속성 대상 공격 시 추가 피해(holyStrike) */
          const holyBonus = (!c.silenced && c.holySword && c.holySword.strike && tc.attr === 'D') ? c.holySword.strike : 0;
          const atkNow = c.atk + holyBonus;
          emit(state, { t: 'attack', atkP, atkLane: lane, tgtSide: 'creature', tgtLane: target.lane, atk: atkNow, defAtk: 0, tgtDef: tc.def, intercepted: !!target.intercepted, hit: hit, hits, frenzy: frenzied, rage: raging || undefined, holyStrike: holyBonus || undefined });
          const defBefore = tc.hp;
          const defAtk = c.ignoreDef ? 0 : (tc.def || 0);
          // 공격측 일방 타격: 피해 = 공격력 - 방어력 (0 미만 0). 방어측은 반격하지 않는다.
          killCtx.by = c;   /* v55: 흑요석 낫 처치 수확(killHarvest)용 킬러 크리처 참조 */
          const dealt = damageCreature(state, defP, target.lane, atkNow, { magic: false, ignoreDef: !!c.ignoreDef });
          if (c.kw.pierce) {
            const excess = Math.max(0, (atkNow - defAtk) - Math.max(0, defBefore));
            if (excess > 0) damageHero(state, defP, excess, { phys: true });
          }
          if (c.kw.vamp) healHero(state, atkP, Math.min(dealt, Math.max(0, defBefore)));
          /* v37: 가시 반사(생명수 파수꾼) · 피격 독(독가시 사냥꾼) · 공격 독(독가시 사냥꾼) */
          if (!tc.silenced && tc.thorns > 0 && me.lanes[lane] === c && c.hp > 0) {
            emit(state, { t: 'thorns', p: defP, lane: target.lane, amount: tc.thorns, name: tc.name });
            damageCreature(state, atkP, lane, tc.thorns, { ignoreDef: true });
          }
          if (tc.hp > 0) {
            if (!tc.silenced && tc.poisonThorns > 0 && c.hp > 0) {
              c.poison += tc.poisonThorns;
              emit(state, { t: 'poisoned', p: atkP, lane, v: tc.poisonThorns });
            }
            if (!c.silenced && c.poisonStrike > 0 && !tc.poisonImmune) {
              tc.poison += c.poisonStrike;
              emit(state, { t: 'poisoned', p: defP, lane: target.lane, v: c.poisonStrike });
            }
          }
          cleanupDeaths(state);
        }
      }
      if (frenzied && me.lanes[lane] === c) c.frenzy = Math.max(0, (c.frenzy || 0) - 1);
    }
    killCtx = prevKill;

    // 2) end-of-turn effects on attacker's creatures (poison, regen · v24: 마법사 광역 · 마검 광란)
    if (state.winner == null) {
      for (let lane = 0; lane < 5; lane++) {
        const c = me.lanes[lane];
        if (!c) continue;
        if (c.poison > 0) {
          c.hp -= c.poison;
          emit(state, { t: 'poisonTick', p: atkP, lane, amount: c.poison, hp: c.hp });
          clampImmortal(state, atkP, lane);   /* v56: 불사 — 독 틱으로 0 이하가 되면 체력 1로 막는다 */
        }
        if (c.regen > 0 && c.hp > 0 && c.hp < c.maxHp) {
          const b = c.hp; c.hp = Math.min(c.maxHp, c.hp + c.regen);
          emit(state, { t: 'regenTick', p: atkP, lane, amount: c.hp - b, hp: c.hp });
        }
      }
      /* v24: 용사: 마법사 — 턴 종료 시 모든 적 크리처에게 1 피해 (마법) */
      for (let lane = 0; lane < 5 && !scriptedSkip; lane++) {
        const c = me.lanes[lane];
        if (!c || !c.turnAoeEnemy || c.silenced) continue;
        emit(state, { t: 'aoeTick', p: atkP, lane, amount: c.turnAoeEnemy });
        livingEnemies(state, atkP).forEach(l => { if (P(state, defP).lanes[l]) damageCreature(state, defP, l, c.turnAoeEnemy, { magic: true }); });
      }
      /* v24: 마검 — 타 속성 광란: 매 턴 +1씩 커지는 지속 피해(1→2→3…) + 무작위 타격(영웅·아군·적군, 수호 무시) */
      for (let lane = 0; lane < 5 && !scriptedSkip; lane++) {
        const c = me.lanes[lane];
        if (!c || !c.bladeFrenzy || c.silenced) continue;
        const amt = c.bladeFrenzy.dmg || 1;
        const hpBefore = c.hp;
        damageCreature(state, atkP, lane, amt, { magic: false, ignoreDef: true });
        emit(state, { t: 'frenzyTick', p: atkP, lane, amount: Math.min(amt, Math.max(0, hpBefore)), hp: c.hp, next: amt + 1 });
        c.bladeFrenzy.dmg = amt + 1;
        cleanupDeaths(state);
        if (state.winner != null) break;
        if (me.lanes[lane] !== c || c.hp <= 0) continue;
        const pool = [{ kind: 'hero', p: 0 }, { kind: 'hero', p: 1 }];
        for (let pi = 0; pi < 2; pi++) {
          const plB = P(state, pi);
          for (let l = 0; l < 5; l++) { const tc = plB.lanes[l]; if (tc && tc !== c) pool.push({ kind: 'creature', p: pi, lane: l }); }
        }
        if (!pool.length) continue;
        const tg = pickRand(state, pool);
        if (tg.kind === 'hero') {
          emit(state, { t: 'frenzyStrike', p: atkP, lane, tgtSide: 'hero', tgtP: tg.p, name: c.name, atk: c.atk });
          damageHero(state, tg.p, c.atk, { phys: true });
        } else {
          emit(state, { t: 'frenzyStrike', p: atkP, lane, tgtSide: 'creature', tgtP: tg.p, tgtLane: tg.lane, name: c.name, atk: c.atk });
          damageCreature(state, tg.p, tg.lane, c.atk, { magic: false });
        }
        cleanupDeaths(state);
      }
      /* v55: 장비 저주 — 빛의 심판(holyJudgment) · 뿌리 침식(rootRot) · 흑요석 출혈(obsidianBleed): 소유자 턴 종료 시 고정 피해(방어 무시 · 마법 피해 아님) */
      for (let lane = 0; lane < 5 && !scriptedSkip; lane++) {
        const c = me.lanes[lane];
        if (!c || c.silenced) continue;
        const curses = [];
        if (c.holyJudgment && c.holyJudgment.dmg > 0) curses.push({ kind: 'judge', amount: c.holyJudgment.dmg });
        if (c.rootRot && c.rootRot.dmg > 0) curses.push({ kind: 'rootRot', amount: c.rootRot.dmg });
        if (c.obsidianBleed && c.obsidianBleed.dmg > 0) curses.push({ kind: 'bleed', amount: c.obsidianBleed.dmg });
        for (let ci = 0; ci < curses.length; ci++) {
          const cur = curses[ci];
          const hpBC = c.hp;
          damageCreature(state, atkP, lane, cur.amount, { magic: false, ignoreDef: true });
          emit(state, { t: 'equipTick', p: atkP, lane, kind: cur.kind, amount: Math.min(cur.amount, Math.max(0, hpBC)), hp: c.hp, name: c.name });
          cleanupDeaths(state);
          if (state.winner != null) break;
          if (me.lanes[lane] !== c || c.hp <= 0) break;
        }
        if (state.winner != null) break;
      }
      /* v56: 순환·조건부 변신 — ① 변신 카운트다운 ② 정면 턴 종료 피해(야수: 유르겐) ③ 마녀 수확(마녀: 스카하) */
      {
        const v56Done = {};
        for (let lane = 0; lane < 5 && state.winner == null; lane++) {
          let c = me.lanes[lane];
          if (!c || v56Done[c.iid]) continue;
          v56Done[c.iid] = true;
          let transformedNow = false;
          /* transformJustSet = 직전 턴 끝 패스에서 변신해 왔다는 표시 → 이번 패스에서 해제하고 정상 처리
             (같은 패스 안에서 변신한 폼은 아래 transformedNow 로 이번 패스의 다른 훅을 건너뛰어 왕복 변신을 막는다) */
          if (c.transformJustSet) c.transformJustSet = false;
          /* ① transformAfterTurns — 매 내 턴 끝 카운트다운 → 변신 (변신한 폼은 이번 턴 끝 훅을 건너뛴다) */
          if (!c.silenced && c.transformAfterTurns) {
            if (c.transformTurns > 0) c.transformTurns -= 1;
            if (c.transformTurns <= 0) {
              const tta = c.transformAfterTurns;
              const nc = transformCreature(state, atkP, lane, tta.to, {
                hpMode: tta.hpMode || 'clamp',
                heal: tta.healOnTransform || 0
              });
              if (nc) {
                log(state, c.name + ' → ' + nc.name + ' 변신');
                v56Done[nc.iid] = true;
                transformedNow = true;
                c = nc;
              }
            }
          }
          if (transformedNow) continue;
          if (c.silenced) continue;
          /* ② turnEndFrontDmg — 야수: 유르겐: 정면 적 크리처(없으면 적 영웅)에게 6/8/10 마법 피해 */
          if (c.turnEndFrontDmg > 0 && !scriptedSkip) {
            const dmgFE = c.turnEndFrontDmg;
            const tcFE = P(state, defP).lanes[lane];
            if (tcFE) damageCreature(state, defP, lane, dmgFE, { magic: true });
            else damageHero(state, defP, dmgFE, { magic: true });
            emit(state, { t: 'aoeTick', p: atkP, lane, amount: dmgFE, name: c.name, tgtSide: tcFE ? 'creature' : 'hero', frontEnd: true });
            cleanupDeaths(state);
            if (state.winner != null) break;
            if (me.lanes[lane] !== c || c.hp <= 0) continue;
          }
          /* ③ witchHarvest — 마녀: 스카하: 정면 적 처치 → 빈 아군 칸에 망자 소환 → 빈 아군 칸으로 이동 */
          if (c.witchHarvest) {
            const wh = c.witchHarvest;
            const frontWH = P(state, defP).lanes[lane];
            let killedWH = false;
            if (frontWH && wh.killFrontEnemy !== false) {
              const fname = frontWH.name;
              destroyCreature(state, defP, lane);
              cleanupDeaths(state);
              killedWH = true;
              emit(state, { t: 'witchHarvest', p: atkP, lane, name: c.name, tgtLane: lane, killed: fname });
              if (state.winner != null) break;
            }
            if (me.lanes[lane] !== c || c.hp <= 0) continue;
            if (killedWH && wh.summonToken) {
              const orderWH = [2, 1, 3, 0, 4].filter(l => l !== lane && !me.lanes[l]);
              if (orderWH.length) {
                const slWH = orderWH[0];
                const tokWH = mkCreature(state, atkP, wh.summonToken, 1, {});
                tokWH.summonedTurn = state.turn;
                me.lanes[slWH] = tokWH;
                emit(state, { t: 'summon', p: atkP, lane: slWH, iid: tokWH.iid, cid: wh.summonToken, lv: 1, name: tokWH.name, isToken: true, atk: tokWH.atk, hp: tokWH.hp, kw: [] });
              }
            }
            if (killedWH || wh.moveToEmptyLane) {
              const emptiesWH = [0, 1, 2, 3, 4].filter(l => l !== lane && !me.lanes[l]);
              if (emptiesWH.length) {
                const mvWH = emptiesWH[randInt(state, emptiesWH.length)];
                me.lanes[lane] = null; me.lanes[mvWH] = c;
                emit(state, { t: 'move', p: atkP, from: lane, to: mvWH, name: c.name });
              }
            }
          }
        }
      }
      killCtx = { killer: atkP, via: 'spell' };
      cleanupDeaths(state);
      killCtx = prevKill;
    }

    // clear fresh flags for all creatures
    for (let pi = 0; pi < 2; pi++) P(state, pi).lanes.forEach(c => { if (c) c.fresh = false; });

    if (state.winner == null) {
      emit(state, { t: 'turnEnd', p: atkP });
      /* v91: 👹 주간 거대 보스 — 내 턴 기준 10턴 종료 시 즉시 결산 (보스 생존 → 0~399딜 점수) */
      const rdLim = (state.meta && state.meta.raid) ? state.meta.raid : null;
      if (rdLim && atkP === 0 && (rdLim.myTurns || 0) >= (rdLim.maxTurns || 10)) {
        rdLim.settledBy = 'turnLimit';
        emit(state, { t: 'raidSettle', p: 0, dmg: Math.max(0, Math.floor(Number(rdLim.dmg) || 0)), turns: rdLim.myTurns, cleared: !!rdLim.cleared });
        finishWith(state, 0, 'raidTurnLimit');
        return { ok: true, events: state.events.filter(e => e.seq > eventsBefore) };
      }
      state.active = defP;
      state.turn += 1;
      /* v47: 특수 조건 — 상대(적) 턴 종료로 1라운드 경과 */
      if (state.obj && atkP === (state.obj.owner ^ 1)) state.obj.rounds += 1;
      applyTurnStart(state, state.active, false);
      applyTurnTransforms(state, state.active);
      emit(state, { t: 'turnStart', p: state.active, turn: state.turn, actions: P(state, state.active).actionsLeft });
      if (state.obj && state.winner == null) checkObjective(state);
    }
    return { ok: true, events: state.events.filter(e => e.seq > eventsBefore) };
  };

  /* ---------- AI ---------- */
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
        // 반격 없음: 공격력 - 방어력이 적 HP 이상이면 처치
        const dmg = Math.max(0, c.atk - (e.def || 0));
        if (dmg >= e.hp) s += 4.5 + e.atk * 0.4;      // 처치 가능
        else s += dmg * 0.5;                           // 방어력·HP 깎기
        if (e.kw.guard) s += 1.0;
      } else {
        s += 1.4 + (c.kw.rush ? 1.5 : 0) + (c.kw.ambush ? 2.2 : 0) + (c.hp * 0.04); // 빈 레인 → 영웅 직접 타격 (v82: 매복 가산)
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
      const en = P(state, foe(pIdx));
      let best = lanes[0], bs = -99;
      const destroyOp = L.eff.find(o => o.op === 'destroyChosenEnemy');
      const transformOp = L.eff.find(o => o.op === 'transformChosenEnemy');
      lanes.forEach(l => {
        const c = en.lanes[l];
        const dOp = L.eff.find(o => o.op === 'dmgChosen' || o.op === 'chain');
        let s = 0;
        /* v56: 한조처럼 주문 타겟 시 분신·통나무로 바뀌는 적은 주문 대상 가치를 낮춘다 */
        if (c.onSpellTargetSwapLog && !c.silenced && !c.isToken) s -= 3;
        if (destroyOp) {
          /* v38: 사망선고 — 어떤 적이든 파괴하므로 가장 위협적인 적(공격력·체력·수호)을 노린다 */
          s += 9 + c.atk * 0.6 + c.hp * 0.35 + (c.def || 0) * 0.3 + (c.kw.guard ? 0.8 : 0) + ((c.kw.pierce || c.kw.vamp || c.kw.rush) ? 0.6 : 0);
        } else if (transformOp) {
          /* v38: 개구리로 바꾸기 — 강한 적일수록 이득 */
          s += 7 + c.atk * 0.8 + c.hp * 0.4 + (c.def || 0) * 0.3 + (c.kw.guard ? 0.5 : 0);
        } else if (dOp) {
          const igDef = dOp.op === 'dmgChosen' && !!dOp.ignoreDef;
          const dmg = Math.max(0, dOp.v - (igDef ? (c.mres || 0) : (c.def || 0)));
          if (dmg >= c.hp) s += 8 + c.atk * 0.5 + (c.def || 0) * 0.3 + (igDef ? 0.5 : 0); else s += dmg * 0.6 + (igDef ? 0.2 : 0);
        }
        if (c.kw.guard) s += 1;
        s += c.atk * 0.5 + (c.def || 0) * 0.2;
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
        if (isSac) s = -(c.atk + c.hp) * 0.4 + ((c.reborn && !c.rebornUsed) ? 4 : 0) + (c.isToken ? 3 : 0);
        else if (isBounce) s = c.atk * 1.1 + (c.isToken ? 3 : 0) - c.hp * 0.2;
        else if (isHeal) s = (c.maxHp - c.hp) * 1.0 + c.atk * 0.4;
        if (s > bs) { bs = s; best = l; }
      });
      return best;
    }
    return 0;
  }

  /* ---------- v24 AI: 신규 스펠/크리처 가치 평가 ---------- */
  function aiArmageddonValue(state, pIdx, op) {
    const en = P(state, foe(pIdx));
    let val = 0;
    for (let l = 0; l < 5; l++) {
      const c = en.lanes[l]; if (!c) continue;
      if (l === 2) val += 6.5 + c.atk * 0.5 + c.hp * 0.25 + (c.def || 0) * 0.3;
      else {
        const dv = (l === 1 || l === 3) ? op.vAdj : op.vEnd;
        const eff = Math.max(0, dv - (c.def || 0) - (c.mres || 0));
        val += eff >= c.hp ? (5 + c.atk * 0.5) : eff * 0.85;
      }
    }
    return val;
  }
  /* v26 AI: 도르마무(양측 전멸) — 상대 크리처 가치에서 내 크리처 손실을 뺀 순가치
     v28: reviveOwn(내 묘지 부활 가치) · heroDmg(상대 영웅 피해 가치)도 가산 반영 */
  function aiWipeAllValue(state, pIdx, op) {
    const me = P(state, pIdx), en = P(state, foe(pIdx));
    let myVal = 0, enVal = 0;
    const scoreC = (c, w) => c.hp * 0.3 + (c.def || 0) * 0.25 + (c.kw && c.kw.reborn ? 1.8 : 0) + (c.mres || 0) * 0.4 - (c.isToken ? 1.5 : 0);
    for (let l = 0; l < 5; l++) {
      const a = me.lanes[l];
      if (a) myVal += 4.2 + a.atk * 0.55 + scoreC(a);
      const e = en.lanes[l];
      if (e) enVal += 5.0 + e.atk * 0.62 + scoreC(e) + (e.kw && e.kw.guard ? 0.6 : 0);
    }
    let val;
    if (!enVal && !myVal) val = -4.5;
    else val = enVal - myVal * 1.08 - 0.8;
    if (op.reviveOwn > 0) {
      const graveC = me.cemetery.filter(c => MD.CARD[c.id] && MD.CARD[c.id].type === 'creature').length;
      const dyingC = me.lanes.filter(Boolean).length;
      const pool = Math.min(5, graveC + dyingC);
      const lvW = Math.max(1, Math.min(3, me.lv || 1));
      val += Math.min(op.reviveOwn, pool) * (2.6 + lvW * 1.05);
    }
    if (op.heroDmg > 0) val += op.heroDmg * (en.hp <= op.heroDmg ? 4.0 : 1.05);
    return val;
  }
  /* v65 AI: 시간 돌리기 — 내 어린용 변신 가치 + 내 장수 종족 버프 + 내 필멸 크리처 소멸 페널티 − 적 필멸 크리처 소멸 이득
     (적 장수 종족 버프는 페널티, 내 진영에 시간의 수호자가 있으면 내 필멸 소멸 페널티 0) */
  function aiTimeWarpValue(state, pIdx, op) {
    const me = P(state, pIdx), en = P(state, foe(pIdx));
    const aegis = me.lanes.some(c => c && c.hp > 0 && !c.silenced &&
      (c.timeAegis || (MD.CARD[MD.cardBaseId ? MD.cardBaseId(c.cid) : c.cid] || {}).timeAegis));
    const immortalOf = (c) => {
      const baseId = MD.cardBaseId ? MD.cardBaseId(c.cid) : c.cid;
      const tags = (MD.TAG_MAP && ((c.isToken ? MD.TAG_MAP.token_tags[baseId] : MD.TAG_MAP.card_tags[baseId]) || [])) || [];
      return (c.immortalMin1 && !c.silenced) || tags.some(t => MD.TIME_WARP_IMMORTAL_TAGS.indexOf(t) >= 0);
    };
    let val = 0;
    me.lanes.forEach(c => {
      if (!c) return;
      const baseId = MD.cardBaseId ? MD.cardBaseId(c.cid) : c.cid;
      const defC = MD.CARD[baseId] || MD.TOKENS[c.cid] || {};
      if (defC.timeWarpTo) val += 4.5 + op.atk * 0.9 + op.hp * 0.45;       /* 어린용 → 천년용 */
      else if (immortalOf(c)) val += op.atk * 0.6 + op.hp * 0.4;
      else if (!aegis) val -= 2.2 + c.atk * 0.45 + c.hp * 0.22;            /* 내 필멸 소멸 */
    });
    en.lanes.forEach(c => {
      if (!c) return;
      if (immortalOf(c)) val -= op.atk * 0.5 + op.hp * 0.35;               /* 적 장수 버프는 손해 */
      else val += 3.6 + c.atk * 0.55 + c.hp * 0.25 + (c.kw && c.kw.guard ? 0.8 : 0);
    });
    return val;
  }
  /* v26 AI: 3용사 — 빈 칸 수만큼 궁수→전사→마법사 소환 가치 */
  function aiThreeHeroesValue(state, pIdx, op) {
    const me = P(state, pIdx);
    const empty = me.lanes.filter(l => !l).length;
    if (empty <= 0) return -20;
    const n = Math.min(3, empty);
    const lv = me.lv || 1;
    let val = 0;
    const base = lv === 1 ? [2.4, 2.8, 2.2] : lv === 2 ? [4.2, 4.8, 3.6] : [6.4, 7.2, 5.6];
    for (let i = 0; i < n; i++) val += base[i];
    return val;
  }
  function aiFrenzyValue(state, pIdx, op) {
    const en = P(state, foe(pIdx));
    const myN = livingAllies(state, pIdx).length, enN = livingEnemies(state, pIdx).length;
    const guards = livingEnemies(state, pIdx).filter(l => en.lanes[l].kw.guard).length;
    return (enN - myN) * 1.1 + guards * 1.4 + (enN ? 1.2 : -3);
  }
  function aiChainScoreLane(c, dv) {
    const eff = Math.max(0, dv - (c.def || 0) - (c.mres || 0));
    return eff >= c.hp ? (5.5 + c.atk * 0.5 + (c.def || 0) * 0.3) : eff * 0.9;
  }
  function aiChainOptions(state, pIdx, L) {
    const en = P(state, foe(pIdx));
    const op = (L.eff || []).find(o => o.op === 'chainLightning'); if (!op) return [];
    const base = op.base || 0;
    const out = [], seen = {};
    const add = (mode, start, end, field) => {
      let val = 0, any = false;
      for (let l = 0; l < 5; l++) {
        const c = en.lanes[l]; if (!c) continue;
        let dv = 0;
        if (mode === 'range') {
          const lo = Math.min(start, end), hi = Math.max(start, end);
          if (l < lo || l > hi) continue;
          const w = hi - lo + 1; const mult = w <= 1 ? 1.6 : w === 2 ? 1.3 : w === 3 ? 1.0 : w === 4 ? 0.8 : 0.65;
          dv = Math.max(1, Math.round(base * mult));
        } else {
          const d = mode === 'ltr' ? (l - start) : (start - l);
          if (d < 0) continue;
          dv = base - d; if (dv <= 0) continue;
        }
        val += aiChainScoreLane(c, dv); any = true;
      }
      if (!any) return;
      const key = mode + ':' + start + ':' + (end == null ? '' : end);
      if (seen[key]) return; seen[key] = 1;
      out.push({ value: val, field: Object.assign({ mode: mode, startLane: start }, mode === 'range' ? { endLane: end } : {}) });
    };
    for (let s = 0; s < 5; s++) { add('ltr', s, null); add('rtl', s, null); }
    for (let a = 0; a < 5; a++) for (let b = a; b < 5; b++) add('range', a, b);
    out.sort((x, y) => y.value - x.value);
    return out.slice(0, 6);
  }
  function aiDemonBladeOptions(state, pIdx, L) {
    const me = P(state, pIdx), en = P(state, foe(pIdx));
    const op = (L.eff || []).find(o => o.op === 'demonBlade'); if (!op) return [];
    const out = [];
    for (let l = 0; l < 5; l++) {
      const ally = me.lanes[l];
      if (ally) {
        if (ally.attr === 'D') out.push({ value: 4.2 + ((op.atk || 0) + (op.hp || 0)) * 0.55 + (op.def || 0) * 0.4, field: { targetSide: 'ally', targetLane: l } });
        else out.push({ value: 0.8, field: { targetSide: 'ally', targetLane: l } });
      }
      const fc = en.lanes[l];
      if (fc) {
        if (fc.attr === 'D') out.push({ value: 1.0 + (fc.hp >= 4 ? 2.2 : 0), field: { targetSide: 'enemy', targetLane: l } });
        else out.push({ value: 4.0 + fc.atk * 0.55 + (fc.kw.guard ? 1.2 : 0), field: { targetSide: 'enemy', targetLane: l } });
      }
    }
    out.sort((x, y) => y.value - x.value);
    return out.slice(0, 4);
  }
  /* v55: 5속성 장착형 장비 AI 평가 — 같은 속성 아군에게 높은 점수, 타 속성 아군은 낮게, 적에게는 고가치 적에게 사용 */
  function aiEquipmentOptions(state, pIdx, L) {
    const me = P(state, pIdx), en = P(state, foe(pIdx));
    const op = (L.eff || []).find(o => EQUIP_OPS[o.op]); if (!op) return [];
    const sameAttr = op.op === 'holySword' ? 'L' : op.op === 'arcGrimoire' ? 'M' : op.op === 'dragonArmor' ? 'G' : op.op === 'worldtreeShield' ? 'N' : 'D';
    const out = [];
    for (let l = 0; l < 5; l++) {
      const ally = me.lanes[l];
      if (ally) {
        if (ally.attr === sameAttr) {
          let val = 4.2 + ((op.atk || 0) + (op.hp || 0)) * 0.35 + (op.def || 0) * 0.35;
          if (op.thorns) val += op.thorns * 0.4;
          if (op.spellRes) val += op.spellRes * 0.5;
          if (op.killHeal) val += 0.4;
          out.push({ value: val, field: { targetSide: 'ally', targetLane: l } });
        } else {
          out.push({ value: 0.6, field: { targetSide: 'ally', targetLane: l } });
        }
      }
      const fc = en.lanes[l];
      if (fc) {
        if (fc.attr === sameAttr) out.push({ value: 1.0 + (fc.hp >= 4 ? 2.0 : 0) + (fc.atk >= 4 ? 1.0 : 0), field: { targetSide: 'enemy', targetLane: l } });
        else out.push({ value: 4.0 + fc.atk * 0.45 + fc.hp * 0.15 + (fc.kw.guard ? 1.0 : 0), field: { targetSide: 'enemy', targetLane: l } });
      }
    }
    out.sort((x, y) => y.value - x.value);
    return out.slice(0, 4);
  }

  E.aiChoose = function (state, pIdx, difficulty) {
    const p = P(state, pIdx), enemy = P(state, foe(pIdx));
    if (state.winner != null || state.active !== pIdx) return null;
    /* v81: 행동을 다 쓴 뒤에도 영웅 고유 스킬(행동 소모 0)은 조건을 만족하면 1회 사용한다 */
    if (p.actionsLeft <= 0) {
      if (E.canHeroSkill(state, pIdx) && (p.hp <= 15 || state.turn >= 4)) return { type: 'heroSkill' };
      return null;
    }
    /* v47: scriptedAi — passive(행동·공격 안 함) / script(지정 턴 고정 카드 소환) */
    const saTop = state.meta && state.meta.scriptedAi;
    if (saTop && scriptedIdx(state) === pIdx) {
      const sm = saTop.mode || 'script';
      if (sm === 'passive') return null;
      if (sm === 'script' && saTop.turns) {
        const tl = saTop.turns[state.aiTurns] || saTop.turns[String(state.aiTurns)];
        const list = Array.isArray(tl) ? tl : (tl && Array.isArray(tl.play) ? tl.play : []);
        for (let ti = 0; ti < list.length; ti++) {
          const want = list[ti];
          if (!want || typeof want !== 'string') continue;
          const h = p.hand.find(x => x.id === want && E.canPlay(state, pIdx, x.iid));
          if (!h) continue;
          const df = MD.CARD[h.id]; const Lw = df.lv[p.lv - 1];
          if (df.type === 'creature') {
            const lane = [0, 1, 2, 3, 4].find(l => !p.lanes[l]);
            if (lane != null) return { type: 'play', iid: h.iid, lane: lane };
          } else {
            const tg = Lw.target || 'none';
            if (tg === 'none') return { type: 'play', iid: h.iid, targetLane: null };
            const ec = livingEnemies(state, pIdx), ac = livingAllies(state, pIdx);
            if (tg === 'enemyCreature' && ec.length) return { type: 'play', iid: h.iid, targetLane: ec[0] };
            if (tg === 'allyCreature' && ac.length) return { type: 'play', iid: h.iid, targetLane: ac[0] };
            if (tg === 'anyCreature' && ec.length) return { type: 'play', iid: h.iid, targetLane: ec[0] };
          }
        }
      }
      if (saTop.fallback !== 'normal') return null;
    }
    const diff = difficulty || p.aiLevel || 'master';
    const lv = p.lv;
    const cands = [];
    const attrs = playerAttrs(p);

    // --- gather candidates (원작: 덱 속성 중 무작위 +1) ---
    {
      let sum = 0, cnt = 0;
      attrs.forEach(a => {
        if ((p.res[a] || 0) >= MAX_RES) return;
        let need = 0;
        p.hand.forEach(h => {
          const def = MD.CARD[h.id]; if (!def || def.attr !== a) return;
          const L = def.lv[lv - 1];
          const n = E.cardCostNow(state, pIdx, h) - (p.res[a] || 0);
          if (n > 0 && n <= 3) need += (4 - n) * 0.5 + (def.type === 'creature' ? 0.3 : 0);
        });
        sum += need; cnt++;
      });
      const gatherScore = 2.4 + (cnt ? sum / cnt : 0) * 0.9 + ((p.res[attrs[0]] || 0) === 0 ? 0.2 : 0);
      cands.push({ action: { type: 'gather' }, score: gatherScore });
    }

    // --- level up (경험치가 모이면 최우선: 행동력·HP·자원·카드 강화) ---
    if (E.canLevelUp(state, pIdx)) {
      cands.push({ action: { type: 'levelup' }, score: p.lv === 1 ? 13.0 : 13.5 });
    }
    /* v81: 🎭 영웅 고유 스킬(필살기) — 매 전투 1회 · AI는 영웅 HP ≤ 15 또는 턴 4+ 에서 사용한다 */
    if (E.canHeroSkill(state, pIdx) && (p.hp <= 15 || state.turn >= 4)) {
      const hsk = heroSkinOf(p);
      let hsScore = 17.5;
      if (hsk && hsk.skill.id === 'holy_prayer' && p.hp <= p.maxHp - 6) hsScore += 1.5;
      if (hsk && hsk.skill.id === 'dark_absorb' && p.hp <= p.maxHp - 3) hsScore += 1.0;
      if (hsk && (hsk.skill.id === 'gold_strike' || hsk.skill.id === 'dark_absorb') && enemy.hp <= 3) hsScore += 20;
      cands.push({ action: { type: 'heroSkill' }, score: hsScore });
    }
    // 레벨업에 가까우면(경험치 부족분 <= 2 = 행동 1회) 자원·버리기·소환을 조금 더 선호
    const xpLeft = E.xpLeft(p);
    if (E.levelReq(p.lv) != null && xpLeft > 0 && xpLeft <= 2) {
      cands.filter(c => c.action.type === 'gather').forEach(c => { c.score += 0.7; });
    }

    // --- recall (묘지 재생: 묘지 장수만큼 HP 지불, 묘지 전부 손패로) ---
    if (E.canRecall(state, pIdx)) {
      const n = p.cemetery.length;
      const hpCost = E.recallHpCost(state, pIdx);
      const handBonus = p.hand.length <= 4 ? 3.2 : (p.hand.length <= 6 ? 1.4 : (p.hand.length <= 8 ? 0.2 : -2.5));
      let score = 1.6 + Math.min(2.0, n * 0.4) + handBonus;
      score -= hpCost * (p.hp <= 10 ? 1.1 : 0.35);
      if (p.hp - hpCost <= 3) score -= 4; // 저체력에서 자해 회피
      if (handBonus > 0) cands.push({ action: { type: 'recall' }, score });
    }

    // --- discard (손패 1장 → 묘지, 그 속성 자원 +1) ---
    if (p.hand.length >= 2) {
      const sorted = p.hand.slice().sort((a, b) => {
        const la = MD.CARD[a.id].lv[lv - 1], lb = MD.CARD[b.id].lv[lv - 1];
        const va = (la.atk || 0) + (la.hp || 0) * 0.6 + (la.def || 0) * 0.4 + la.cost * 0.8 + (a.graveCost || 0) + (MD.CARD[a.id].type === 'spell' ? 1.5 : 0);
        const vb = (lb.atk || 0) + (lb.hp || 0) * 0.6 + (lb.def || 0) * 0.4 + lb.cost * 0.8 + (b.graveCost || 0) + (MD.CARD[b.id].type === 'spell' ? 1.5 : 0);
        return va - vb;
      });
      const lo = sorted[0];
      const loDef = MD.CARD[lo.id], loL = loDef.lv[lv - 1];
      const loVal = (loL.atk || 0) + (loL.hp || 0) * 0.6 + loL.cost * 0.8;
      let dScore = 2.1 + (p.hand.length >= 6 ? 1.0 : 0) - loVal * 0.09;
      // 버려서 얻는 속성 자원이 지금 당장 필요한 카드가 있는가
      if ((p.res[loDef.attr] || 0) < 3) dScore += 0.4;
      cands.push({ action: { type: 'discard', iid: lo.iid }, score: dScore });
    }

    // --- fuse (v63: 원작 전장 — 전투 중 융합 없음) ---
    /* v63: 선택 카드 전용 융합 후보 계산 삭제 (원작 전장 룰) */

    // --- plays ---
    p.hand.forEach(h => {
      /* v63: 변종 룰(Lv.1 -1 변종 불가 · +1 변종 EXP 부족) 포함 — 낼 수 없는 카드는 AI도 고르지 않는다 */
      if (E.playBlockReason(state, pIdx, h.iid) !== '') return;
      const def = MD.CARD[h.id], L = def.lv[lv - 1];
      const cost = E.cardCostNow(state, pIdx, h);
      if ((p.res[def.attr] || 0) < cost) return;
      if (def.type === 'creature') {
        if (!p.lanes.some(l => !l)) return;
        let val = L.atk * 1.15 + L.hp * 0.75 + (L.def || 0) * 0.85 - cost * 0.35;
        (L.kw || []).forEach(k => { if (k.startsWith('guard')) val += 1.2; if (k.startsWith('rush')) val += 1.0; if (k.startsWith('vamp')) val += 1.0; if (k.startsWith('pierce')) val += 0.8; if (k.startsWith('regen')) val += 1.0; if (k.startsWith('mres')) val += 0.5; if (k.startsWith('reborn')) val += 1.0; if (k.startsWith('ambush')) val += 1.4; });
        /* v82: 필드 결계 크리처 가치 */
        if (L.fieldAura || def.fieldAura) val += 1.3;
        if (L.entry) val += L.entry.length * 1.1;
        /* v38: 아군 희생 등장(데몬:파르카의 제왕) — 희생되는 다른 아군 가치만큼 감점 */
        if (L.entry && L.entry.some(function (o) { return o.op === 'sacrificeOtherAllies'; })) {
          livingAllies(state, pIdx).forEach(al => { const ac = p.lanes[al]; if (ac) val -= (2.4 + ac.atk * 0.45 + ac.hp * 0.25) * (ac.isToken ? 0.45 : 1); });
        }
        if (L.death) val += L.death.length * 0.8;
        /* v24 신규 크리처 능력 가치 */
        if (L.doubleStrike) val += 1.8;
        if (L.multiHit) val += (Array.isArray(L.multiHit) ? (L.multiHit[lv - 1] || 1) : L.multiHit) * 0.9;
        if (L.ignoreDef) val += 1.4;
        if (L.turnAtkGrow) val += 1.3;
        if (L.turnDefGrow) val += 1.1;
        if (L.turnAoeEnemy) val += 1.6 * Math.max(1, livingEnemies(state, pIdx).length);
        /* v37 시너지 확장팩 크리처 패시브 가치 */
        if (L.turnHpGrow) val += 1.1;
        if (L.turnRes) val += 1.4;
        if (L.attackBuff) val += 0.9 + (L.attackBuff.atk || 0) * 0.3;
        if (L.spellTrigger) val += 1.2;
        if (L.spellReflect) val += 0.5;
        if (L.turnHealHero) val += L.turnHealHero * 0.7;
        /* v66: 성탄의 약속 — 매 턴 아군 전체 회복 가치 */
        if (L.turnHealAllAlly) val += L.turnHealAllAlly * 0.55 * Math.max(1, livingAllies(state, pIdx).length);
        if (L.healBuff) val += 0.8;
        if (L.atkPerGrave) val += 0.8;
        if (L.onEnemyDeath) val += 1.0;
        if (L.poisonStrike) val += 0.6;
        if (L.poisonThorns) val += 0.4;
        if (L.thorns) val += L.thorns * 0.5;
        if (L.turnRandomEnemy) val += L.turnRandomEnemy * 0.9 * Math.max(1, livingEnemies(state, pIdx).length);
        val += 1.2; // tempo: a body on board
        cands.push({ action: { type: 'play', iid: h.iid, lane: findLaneFor(state, pIdx, { atk: L.atk, hp: L.hp, kw: { guard: (L.kw || []).includes('guard'), rush: (L.kw || []).includes('rush'), ambush: (L.kw || []).includes('ambush') } }, diff !== 'beginner') }, score: val, isCreature: true });
      } else {
        const tgt = L.target || 'none';
        let targetLane = null;
        if (tgt === 'chain') {
          /* v24: 체인라이트닝 AI — 피해가 가장 큰 발동 방식·칸 자동 선택 */
          const cOpts = aiChainOptions(state, pIdx, L);
          if (!cOpts.length) return;
          cOpts.forEach(o => { cands.push({ action: Object.assign({ type: 'play', iid: h.iid }, o.field), score: o.value - cost * 0.3 }); });
          return;
        }
        if (tgt === 'anyCreature') {
          /* v24: 마검 AI — 아군 어둠 강화 또는 적 크리처 광란 저주 자동 선택 · v55: 장착형 장비 5종은 aiEquipmentOptions */
          const eqOp = (L.eff || []).find(o => o.op === 'demonBlade' || EQUIP_OPS[o.op]);
          const dOpts = (eqOp && eqOp.op === 'demonBlade') ? aiDemonBladeOptions(state, pIdx, L) : aiEquipmentOptions(state, pIdx, L);
          if (!dOpts.length) return;
          dOpts.forEach(o => { cands.push({ action: Object.assign({ type: 'play', iid: h.iid }, o.field), score: o.value - cost * 0.3 }); });
          return;
        }
        if (tgt !== 'none') {
          targetLane = aiChooseTarget(state, pIdx, h.id, lv, diff === 'master');
          if (targetLane == null) return;
        }
        let val = 0;
        const eff = L.eff || [];
        eff.forEach(o => {
          if (o.op === 'dmgChosen' || o.op === 'chain') {
            const tc = tgt === 'enemyCreature' ? enemy.lanes[targetLane] : null;
            if (tc) {
              const igDef = o.op === 'dmgChosen' && !!o.ignoreDef;
              const effDmg = Math.max(0, o.v - (igDef ? (tc.mres || 0) : (tc.def || 0)));
              if (effDmg >= tc.hp) val += (6 + tc.atk * 0.6 + tc.hp * 0.3 + (tc.def || 0) * 0.4) + (igDef ? 0.6 : 0); else val += effDmg * 0.9 + (igDef ? 0.3 : 0);
              if (o.op === 'chain') val += 1.5;
            }
          } else if (o.op === 'destroyChosenEnemy') {
            /* v38: 사망선고 — 지정 적 1명 즉사 가치 */
            const tc = tgt === 'enemyCreature' ? enemy.lanes[targetLane] : null;
            if (tc) val += 7 + tc.atk * 0.6 + tc.hp * 0.35 + (tc.def || 0) * 0.4 + (tc.kw.guard ? 1.0 : 0);
          } else if (o.op === 'destroyAllEnemy') {
            /* v38: 홀리스피어 — 적 전체 즉사 가치 합계 */
            const lDE = livingEnemies(state, pIdx);
            if (!lDE.length) val -= 1.5;
            lDE.forEach(l => { const cDE = enemy.lanes[l]; if (cDE) val += 4.2 + cDE.atk * 0.55 + cDE.hp * 0.25 + (cDE.def || 0) * 0.3; });
          } else if (o.op === 'sacrificeOtherAllies') {
            livingAllies(state, pIdx).forEach(l => { const cSA = p.lanes[l]; if (cSA) val -= (2.4 + cSA.atk * 0.45 + cSA.hp * 0.25); });
          } else if (o.op === 'dmgRandomEnemy') val += o.v * 0.8 * (livingEnemies(state, pIdx).length ? 1 : 0);
          else if (o.op === 'dmgAllEnemy') val += o.v * 0.9 * livingEnemies(state, pIdx).length;
          else if (o.op === 'dmgEnemyHero') val += o.v * (enemy.hp <= o.v ? 3 : 1.0);
          else if (o.op === 'healHero') val += (p.maxHp - p.hp > 0 ? Math.min(o.v, p.maxHp - p.hp) * 0.45 : 0.2);
          else if (o.op === 'buffChosenAlly') val += (o.atk * 1.1 + o.hp * 0.7);
          else if (o.op === 'buffRandomAlly') val += (o.atk * 1.1 + o.hp * 0.7) * (o.n || 1);
          else if (o.op === 'buffAllAlly') val += (o.atk * 1.0 + o.hp * 0.6 + (o.def || 0) * 0.8) * Math.max(1, livingAllies(state, pIdx).length);
          else if (o.op === 'healChosenAlly') val += 1.0;
          else if (o.op === 'healAllAllyCreatures') val += Math.min(o.v || 0, 3) * 0.55 * Math.max(1, livingAllies(state, pIdx).length);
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
          else if (o.op === 'cleanseAllAlly') val += 1.6;
          else if (o.op === 'reviveFromCemetery') val += p.cemetery.some(c => MD.CARD[c.id] && MD.CARD[c.id].type === 'creature') && livingAllies(state, pIdx).length < 5 ? 5.5 : 0;
          else if (o.op === 'grantKeywordChosenAlly') val += 0.9;
          /* v24 신규 주문 — armageddon · frenzyAll (chain/demonBlade 는 위에서 자동 선택) */
          else if (o.op === 'armageddon') val += aiArmageddonValue(state, pIdx, o);
          else if (o.op === 'frenzyAll') val += aiFrenzyValue(state, pIdx, o);
          else if (o.op === 'chainLightning' || o.op === 'demonBlade' || EQUIP_OPS[o.op]) val += 0;
          /* v26 신규 주문 — 도르마무(wipeAll) · 3용사(summonThreeHeroes) */
          else if (o.op === 'wipeAll') val += aiWipeAllValue(state, pIdx, o);
          else if (o.op === 'summonThreeHeroes') val += aiThreeHeroesValue(state, pIdx, o);
          /* v37 신규 주문 */
          else if (o.op === 'nextTurnRes') val += (o.v || 0) * 0.55;
          else if (o.op === 'shadowBurst') {
            const gSB = p.cemetery.filter(c => MD.CARD[c.id] && MD.CARD[c.id].type === 'creature').length;
            const dvSB = (o.v || 0) + Math.min(o.max || 0, (o.per || 0) * gSB);
            val += dvSB * 0.9 * livingEnemies(state, pIdx).length;
          }
          /* v65 신규 주문 — 시간 돌리기 가치 */
          else if (o.op === 'timeWarp') val += aiTimeWarpValue(state, pIdx, o);
        });
        /* v82: 필드 결계 주문 가치 */
        if (L.fieldAura || def.fieldAura) val += 1.6;
        val -= cost * 0.3;
        cands.push({ action: { type: 'play', iid: h.iid, targetLane }, score: val });
      }
    });

    // --- lethal check: 이번 전투 페이즈에 영웅을 잡을 수 있으면 바로 턴 종료 ---
    let boardDmg = 0;
    for (let l = 0; l < 5; l++) {
      const c = p.lanes[l];
      if (c && E.canAttackNow(state, pIdx, c) && c.atk > 0) {
        const e = enemy.lanes[l];
        if (e) {
          if (c.kw.pierce) boardDmg += Math.max(0, (c.atk - (e.def || 0)) - e.hp);
        } else {
          const gi = guardIntercept(state, foe(pIdx), l);
          if (gi == null) boardDmg += c.atk;
          else { const g = enemy.lanes[gi]; if (g && c.kw.pierce) boardDmg += Math.max(0, (c.atk - (g.def || 0)) - g.hp); }
        }
      }
    }
    let burn = 0;
    p.hand.forEach(h => {
      if (E.playBlockReason(state, pIdx, h.iid) !== '') return;
      const def = MD.CARD[h.id], L = def.lv[lv - 1];
      if (def.type === 'spell' && (p.res[def.attr] || 0) >= E.cardCostNow(state, pIdx, h)) {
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
        return { type: 'gather' };
      }
      cands.forEach(c => { c.score += Math.random() * 2.5 - 1.2; });
    } else if (diff === 'intermediate') {
      cands.forEach(c => { c.score += Math.random() * 1.2 - 0.6; });
    }

    // If board lethal is enough, prefer ending turn (score baseline)
    let endScore = 1.2;
    if (boardDmg >= enemy.hp && enemy.hp > 0) endScore = 99;
    else if (boardDmg + burn >= enemy.hp && enemy.hp > 0 && p.actionsLeft <= 1) endScore = 50;
    cands.push({ action: null, score: endScore });

    cands.sort((a, b) => b.score - a.score);
    let best = cands[0];
    // beginner never recalls
    if (diff === 'beginner' && best.action && best.action.type === 'recall') {
      const rest = cands.filter(c => !c.action || c.action.type !== 'recall');
      best = rest.sort((a, b) => b.score - a.score)[0];
    }
    return best.action;
  };

  /* ---------- misc ---------- */
  E.describeAction = function (state, pIdx, action) {
    if (!action) return '턴 종료';
    if (action.type === 'gather') return '자원 얻기';
    if (action.type === 'heroSkill') return '필살기';
    if (action.type === 'discard') return '카드 버리기';
    if (action.type === 'levelup') return '레벨 업';
    if (action.type === 'recall') return '묘지 재생';
    if (action.type === 'play') return '카드 사용';
    return action.type;
  };

  E.hpClass = function (p) { return p.hp / p.maxHp; };

  E.RULES = { START_HP, LV_XP, LEVELUP_HP_PCT, MAX_RES, VARIANT_PENALTY: MD.VARIANT_PENALTY };
  E.fuseDisabled = true;   /* v63: 원작 전장 — 전투 중 커스텀 융합 없음 */

  MD.Engine = E;
})(window.MD);
