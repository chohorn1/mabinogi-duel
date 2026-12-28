/* ============================================================
   마비노기 듀얼: 에린 아레나 — v60 🛍️ 아이템 상점 연동 공방(파괴 방지 부적 · 확률 상승 주문서 · 장인의 망치) (orig-forge.js)
   ------------------------------------------------------------
   · 덱 편성(deck) · 도감(collection) 상단의 「⚗️ 합성·진화 공방」 버튼 + 가능 건수 배지
   · 공방 모달: 상단 합성·진화 게이지 바 + [합성 (38)] / [진화 (63)] 서브 탭 + 「가능한 것만 보기」 토글
     - 재료 일러스트 → 결과 일러스트 · 보유 수량(×N) · 골드 비용 · 성공 확률 배지(기본 → 게이지 보너스 적용) · 실패 경고
     - v59: 진화 레시피는 같은 속성 재료 N장 표시 · 고등급 합성은 「🔥 실패 시 재료 2장 모두 소멸!」 붉은 경고
     - 재료 부족·골드 부족·진화 재료 부족 시 비활성 + 사유 표시
     - 진화 실행: 같은 속성 재료 카드 N장 선택 시트(자동 선택 · 선택 초기화 · N / M장 선택됨) → 확인 모달 → 결과 토스트 + 확대 오버레이
   · v57 확률제: 결과 카드 등급별 기본 성공 확률(80/65/50/35%) + v59 게이지 보너스(실효 확률 = min(100, 기본 + 게이지))
   · v59 게이지: 실패 누적 · 성공 시 0% 초기화 · 100% 면 「100% 확정 성공!」 골든 배지
   · v60 아이템 연동: 게이지 바 옆 🔨 +20%p 충전 버튼(장인의 망치 · 0개면 상점 이동) ·
     확인 모달의 🛡️ 파괴 방지 부적(실패 시에만 소모 · 카드 보존) / 📜 확률 상승 주문서(+15%p · 도전 1회 소모) 체크 토글 ·
     결과 오버레이의 「🛡️ 파괴 방지 부적 발동! 모든 카드 보존됨」 배지 · 📜 주문서 사용 배지
   · 성공/실패 확대 오버레이(#forge-result-overlay):
     - 성공: 금빛 후광 + 팝인 + 「✨ 합성/진화 성공! (확률%)」 + 결과 카드 + 「✨ 게이지 초기화 (N% → 0%)」
     - 고등급 합성 실패: 소모된 재료 카드 2장 모두 붉게 흔들림·흑백·금 간 카드 + 「🔥 실패 시 재료 2장 모두 소멸!」 + 게이지 상승 배지
     - 일반 합성 실패: 소모 1장 + 보존 1장 + 게이지 상승 배지
     - 진화 실패: 소모된 원본(고등급) 또는 보존된 원본(일반~영웅급) + 재료 요약 + 「게이지 +N%p 상승! (현재 M%)」
   · 카드 상세 모달(UI.showCardDetail)의 기존 퍼거스 수리·고양이 상인 도구 아래 「⚗️ 합성·진화 공방」 섹션
   · 실제 데이터 변경은 전부 core.js 의 Core.fusePermanent / Core.evolvePermanent 가 담당
   · 신규 DOM/CSS 는 모두 .forge-* / .orig-cd-forge / #orig-cd-forge / #forge-result-overlay 접두사
   ============================================================ */
(function (MD) {
  'use strict';
  const O = MD.Orig = MD.Orig || {};
  O.VERSION = 'v107';
  const RATE_WARN_FUSE = '⚠ 실패 시 골드·재료 1장 소모';
  const RATE_WARN_FUSE_HIGH = '🔥 실패 시 재료 2장 모두 소멸!';

  const Core = () => MD.Core;
  const UI = () => MD.UI;
  const esc = (s) => (MD.UI && MD.UI.esc) ? MD.UI.esc(s) : String(s == null ? '' : s);
  const fmt = (n) => (Number(n) || 0).toLocaleString('ko-KR');
  function clickSfx() { try { const a = MD.Audio; if (a) { if (a.unlock) a.unlock(); if (a.click) a.click(); } } catch (e) { } }
  function revealSfx(rarity) { try { const a = MD.Audio; if (a) { if (a.unlock) a.unlock(); if (a.reveal) a.reveal(rarity || 'rare'); } } catch (e) { } }
  function toast(msg, ms) { try { if (MD.UI && MD.UI.toast) MD.UI.toast(msg, ms || 2600); } catch (e) { } }
  function nm(id) { return (MD.CARD[id] || {}).name || id || ''; }
  function attrName(a) { return ((MD.ATTRS || {})[a] || {}).name || a || ''; }

  function evoTotal() {
    return (MD.CARDS || []).filter(function (c) { return c && c.evolveTo && c.evolveOnHeroLevel && MD.CARD[c.evolveTo]; }).length;
  }

  function rateCls(rate) {
    const r = Number(rate) || 0;
    if (r >= 100) return 'rate-100';
    if (r >= 80) return 'rate-80';
    if (r >= 65) return 'rate-65';
    if (r >= 50) return 'rate-50';
    return 'rate-35';
  }
  /* v59: 기본 확률 + 게이지 보너스 → 실효 확률을 한눈에 (35% → 65% · 100% 확정 성공!) */
  function rateBadgeHTML(baseRate, effRate) {
    const base = Math.round(Number(baseRate) || 0);
    const eff = Math.round(Number(effRate != null ? effRate : base) || 0);
    if (eff >= 100) {
      return `<span class="forge-rate rate-100 guar" data-base="${base}" data-eff="${eff}" title="기본 ${base}% + 게이지 보너스 ${eff - base}%p — 100% 확정 성공">🔥 100% 확정 성공!</span>`;
    }
    if (eff > base) {
      return `<span class="forge-rate ${rateCls(eff)} boost" data-base="${base}" data-eff="${eff}" title="기본 ${base}% + 게이지 보너스 ${eff - base}%p">성공 ${base}% → ${eff}%</span>`;
    }
    return `<span class="forge-rate ${rateCls(eff)}" data-base="${base}" data-eff="${eff}" title="영구 합성·진화 성공 확률">성공 ${eff}%</span>`;
  }
  function warnHTML(kind, opt) {
    opt = opt || {};
    if (kind === 'evolve') {
      if (opt.highTier) return `<span class="forge-warn high">🔥 실패 시 원본 1장 + 재료 ${opt.matCount || 3}장 모두 소모!</span>`;
      return `<span class="forge-warn">⚠ 실패 시 재료만 소모 · 원본 보존</span>`;
    }
    if (opt.highTier) return `<span class="forge-warn high">${RATE_WARN_FUSE_HIGH}</span>`;
    return `<span class="forge-warn">${RATE_WARN_FUSE}</span>`;
  }
  function baseRateOf(cardId) {
    const C = Core();
    return (C && C.forgeSuccessRate) ? C.forgeSuccessRate(cardId) : 65;
  }
  function effRateOf(kind, cardId) {
    const C = Core();
    return (C && C.forgeEffectiveRate) ? C.forgeEffectiveRate(kind, cardId) : baseRateOf(cardId);
  }

  function reasonText(chk) {
    if (!chk) return '';
    return (chk.problems || []).map(function (p) {
      if (p.type === 'gold') return '골드 ' + fmt(p.need) + 'G 부족';
      if (p.type === 'missing') return p.name + ' 없음';
      if (p.type === 'materials') return '진화 재료 ' + p.need + '장 부족 (' + p.selected + '/' + p.total + ')';
      if (p.type === 'materials_over') return '진화 재료는 ' + p.total + '장만 (' + p.selected + '장 선택됨)';
      if (p.type === 'material_attr') return (p.name || p.id) + ' 다른 속성';
      if (p.type === 'material_owned') return (p.name || p.id) + ' 보유 부족 (' + p.have + '장 사용 가능)';
      if (p.type === 'material_invalid') return '알 수 없는 재료';
      return '';
    }).filter(Boolean).join(' · ');
  }

  /* v60: 아이템 부족 등 fusePermanent/evolvePermanent 전용 오류 문구 */
  function itemErrText(res) {
    const e = res && res.error;
    if (e === 'protect') return '🛡️ 파괴 방지 부적이 부족합니다 — 아이템 상점에서 구입하세요';
    if (e === 'scroll') return '📜 확률 상승 주문서가 부족합니다 — 아이템 상점에서 구입하세요';
    return reasonText(res);
  }
  function itemOwnTxt(C, id) { return (C.itemCount ? C.itemCount(id) : 0); }

  function thumbHTML(id, count, extraCls, lackZero) {
    const def = MD.CARD[id] || {};
    const lack = lackZero && !(count > 0);
    return `<span class="forge-thumb${extraCls ? ' ' + extraCls : ''}">` +
      `<img src="${esc(MD.Art.cardUrl(id))}" alt="${esc(def.name || id)}" loading="lazy" draggable="false">` +
      `<em class="forge-thumb-cnt${lack ? ' lack' : ''}">×${Number(count) || 0}</em></span>`;
  }

  /* v59: 자동 선택(forgeOnly 제외) → 모자라면 forgeOnly 포함 같은 속성 여분으로 채운 '최선의 선택' */
  function bestPick(C, cardId, need) {
    const def = MD.CARD[cardId];
    if (!def) return [];
    const want = (need != null) ? need : C.forgeEvolveMatCount(def.evolveTo);
    const picked = C.forgeEvolveAutoPick(cardId, want).slice();
    if (picked.length < want) {
      const used = {};
      picked.forEach(function (id) { used[id] = (used[id] || 0) + 1; });
      const rest = C.forgeEvolveMaterialCandidates(cardId).filter(function (x) { return x.forgeOnly; });
      for (let i = 0; i < rest.length && picked.length < want; i++) {
        let rem = rest[i].available - (used[rest[i].id] || 0);
        while (rem-- > 0 && picked.length < want) picked.push(rest[i].id);
      }
    }
    return picked;
  }

  /* v60: 게이지 바 오른쪽 🔨 장인의 망치 버튼 (보유 0개면 상점 이동) */
  function hammerBtnHTML(C, kind) {
    const n = itemOwnTxt(C, 'artisan_hammer');
    const kn = kind === 'fuse' ? '합성' : '진화';
    const k2 = kind === 'fuse' ? 'fuse' : 'evolve';
    if (n > 0) {
      return `<button type="button" class="forge-hammer-btn" data-forge-hammer="${k2}" aria-label="장인의 망치로 ${kn} 게이지 +20%p 충전">🔨 +20%p <em>×${n}</em></button>`;
    }
    return `<button type="button" class="forge-hammer-btn empty" data-forge-hammer-shop="1" aria-label="장인의 망치가 없습니다 — 아이템 상점으로 이동">🔨 상점 가기</button>`;
  }
  /* v59: 공방 상단 게이지 바 (합성 · 진화) + v60 🔨 장인의 망치 버튼 */
  function gaugeBarsHTML(C) {
    const g = C.forgeGauge();
    const one = function (kind, label, val, notes) {
      const guar = val >= 100;
      return `<div class="forge-gauge fg-${kind}${guar ? ' guar' : ''}" data-gauge-kind="${kind}" data-gauge-val="${val}">` +
        `<div class="fg-head"><span class="fg-name">${label}</span>` +
          `<span class="fg-tools">` +
            (guar ? `<span class="fg-guar">100% 확정 성공!</span>` : `<b class="fg-val">${val}% <em>(+${val}%p)</em></b>`) +
            hammerBtnHTML(C, kind) +
          `</span>` +
        `</div>` +
        `<div class="fg-bar" role="progressbar" aria-label="${kind === 'fuse' ? '합성' : '진화'} 게이지" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${val}"><i style="width:${val}%"></i></div>` +
        `<div class="fg-note">${notes}</div>` +
      `</div>`;
    };
    return `<div class="forge-gauges" id="forge-gauges">` +
      one('fuse', '⚗️ 합성 게이지', g.fuse, '실패 시 누적 (일반~영웅급 +10%p · 고등급 2장 전소 +15%p) · 성공 시 0% 초기화 · 🔨 장인의 망치 +20%p') +
      one('evo', '✨ 진화 게이지', g.evo, '실패 시 누적 (일반~영웅급 +10%p · 전설 +15%p · 신화 이상 +20%p) · 성공 시 0% 초기화 · 🔨 장인의 망치 +20%p') +
    `</div>`;
  }

  function refreshScreens() {
    try {
      const cur = UI().current;
      if (cur === 'collection' || cur === 'deck') UI().refresh();
    } catch (e) { }
  }

  /* ---------- 상단 공방 버튼 (덱 · 도감) ---------- */
  function barHTML() {
    const C = Core();
    if (!C || !C.forgeAvailableCounts) return '';
    const a = C.forgeAvailableCounts();
    const g = C.forgeGauge ? C.forgeGauge() : { fuse: 0, evo: 0 };
    const total = a.total;
    return `<div class="forge-bar">` +
      `<button type="button" class="forge-open-btn" data-open-forge="1" aria-label="합성·진화 공방 열기">` +
        `<span class="fob-ico" aria-hidden="true">⚗️</span>` +
        `<span class="fob-txt"><b>합성·진화 공방</b><em>영구 합성 ${(MD.FUSIONS || []).length} · 영구 진화 ${evoTotal()} · ⚗️${g.fuse}% ✨${g.evo}%</em></span>` +
        `<span class="fob-badge${total ? ' on' : ''}" id="forge-count-badge">${total ? total + '건 가능' : '가능 0'}</span>` +
        `<span class="fob-arrow" aria-hidden="true">›</span>` +
      `</button></div>`;
  }

  /* v61: 덱 · 도감 상단 우측 컴팩트 ⚗️ 공방 칩 — 기존의 큼지막한 상단 배너를 대체해
     양피지 덱/바인더 화면이 주인공이 되게 한다. 가능 건수 배지 · data-open-forge 위임은 그대로 유지. */
  function chipHTML() {
    const C = Core();
    if (!C || !C.forgeAvailableCounts) return '';
    const a = C.forgeAvailableCounts();
    const total = a.total;
    const g = C.forgeGauge ? C.forgeGauge() : { fuse: 0, evo: 0 };
    return `<button type="button" class="orig-forge-chip" data-open-forge="1" aria-label="합성·진화 공방 열기" title="합성·진화 공방 — 영구 합성 ${(MD.FUSIONS || []).length} · 영구 진화 ${evoTotal()} · ⚗️${g.fuse}% ✨${g.evo}%">` +
      `<span class="ofc-ico" aria-hidden="true">⚗️</span><span class="ofc-txt">공방</span>` +
      `<span class="ofc-badge${total ? '' : ' off'}" id="forge-count-badge">${total ? total + '건' : '0'}</span>` +
    `</button>`;
  }

  /* ---------- 카드 그리드 미니 배지 (융합 재료 ⚗ · 진화 원본 ✨) ---------- */
  function cardBadges(cardId) {
    const C = Core();
    if (!C || !C.getFuseEvoInfo || !MD.CARD[cardId]) return '';
    const info = C.getFuseEvoInfo(cardId);
    const gold = Math.max(0, Number(C.wallet.gold) || 0);
    const own = C.ownCount(cardId);
    let out = '';
    if (info.fusions.length) {
      const ready = own >= 1 && gold >= C.FORGE_FUSE_COST && info.fusions.some(function (r) { return C.ownCount(r.partner) >= 1; });
      const titles = info.fusions.map(function (r) { return r.label || ((r.aDef || {}).name + ' + ' + (r.bDef || {}).name); }).join(' / ');
      out += `<span class="forge-mini fuse${ready ? ' ready' : ''}" title="${esc('영구 합성 재료 — ' + titles)}">⚗</span>`;
    }
    if (info.evolve) {
      const ready = C.forgeEvolveCanAttempt ? C.forgeEvolveCanAttempt(cardId) : (own >= 1 && gold >= info.evolve.cost);
      const need = info.evolve.matCount || 3;
      out += `<span class="forge-mini evo${ready ? ' ready' : ''}" title="${esc('영구 진화 → ' + ((info.evolve.toDef || {}).name || info.evolve.toId) + ' (💰' + fmt(info.evolve.cost) + ' G · 같은 속성 재료 ' + need + '장)')}">✨</span>`;
    }
    return out ? `<span class="forge-mini-row">${out}</span>` : '';
  }

  /* v58: ⚗️ 공방 전용(forgeOnly) 배지 — 합성 전용 / 진화 전용 구분 */
  function forgeOnlyBadgeHTML(def, forceKind) {
    if (!def || !def.forgeOnly) return '';
    const kind = forceKind || def.forgeKind || 'fuse';
    return `<span class="forge-only-badge sm" data-forge-kind="${esc(kind)}">⚗️ 공방 전용 · ${kind === 'evolve' ? '진화 전용' : '합성 전용'}</span>`;
  }

  /* ---------- 공방 행 빌더 ---------- */
  function buildFuseRows(C) {
    const out = [];
    (MD.FUSIONS || []).forEach(function (r, i) {
      const chk = C.forgeFuseCheck(r.a, r.b);
      const can = !!chk.ok;
      const aDef = MD.CARD[r.a] || {}, bDef = MD.CARD[r.b] || {}, rDef = MD.CARD[r.result] || {};
      const ownA = C.ownCount(r.a), ownB = C.ownCount(r.b), ownR = C.ownCount(r.result);
      const gold = Math.max(0, Number(C.wallet.gold) || 0);
      const high = !!chk.highTier;
      const resOwned = ownR > 0;
      const base = chk.baseRate != null ? chk.baseRate : baseRateOf(r.result);
      const eff = chk.rate != null ? chk.rate : effRateOf('fuse', r.result);
      const html =
        `<div class="forge-row${can ? ' can' : ''}${rDef.forgeOnly ? ' forge-only-row' : ''}${high ? ' high-tier' : ''}${resOwned ? '' : ' unowned'}" data-forge-row="fuse:${i}" data-a="${esc(r.a)}" data-b="${esc(r.b)}" data-result="${esc(r.result)}"${rDef.forgeOnly ? ' data-forge-only="1"' : ''} data-high-tier="${high ? '1' : '0'}" data-owned="${resOwned ? '1' : '0'}">` +
          `<div class="forge-arts-row">` +
            `<div class="forge-arts">` +
              thumbHTML(r.a, ownA, '', true) + `<span class="forge-op">+</span>` + thumbHTML(r.b, ownB, '', true) +
              `<span class="forge-op arrow">→</span>` + thumbHTML(r.result, ownR, 'res', false) +
            `</div>` +
            `<span class="forge-cost${gold < chk.cost ? ' lack' : ''}">💰 ${fmt(chk.cost)} G</span>` +
          `</div>` +
          `<div class="forge-title"><b>${esc(aDef.name || r.a)}</b> + <b>${esc(bDef.name || r.b)}</b> <span class="res">→ ${esc(rDef.name || r.result)}</span>${forgeOnlyBadgeHTML(rDef, 'fuse')}${resOwned ? '' : '<span class="forge-new-badge" title="도감 미보유 결과 카드 — 미보유 우선 정렬">🆕 미보유</span>'}</div>` +
          `<div class="forge-chips">` +
            `<span class="forge-chip${ownA ? '' : ' lack'}">${esc(aDef.name || r.a)} ×${ownA}</span>` +
            `<span class="forge-chip${ownB ? '' : ' lack'}">${esc(bDef.name || r.b)} ×${ownB}</span>` +
            `<span class="forge-chip res">결과 ×${ownR}</span>` +
            (high ? `<span class="forge-chip burn">🔥 실패 시 2장 전소</span>` : '') +
          `</div>` +
          `<div class="forge-meta">${rateBadgeHTML(base, eff)}${warnHTML('fuse', { highTier: high })}</div>` +
          `<div class="forge-row-act">` +
            (can ? `<span class="forge-reason ok">재료 준비 완료 · 영구 획득</span>` : `<span class="forge-reason">${esc(reasonText(chk))}</span>`) +
            `<button type="button" class="btn sm forge-go${can ? '' : ' dis'}" data-forge-fuse="${i}"${can ? '' : ' disabled'}>영구 합성</button>` +
          `</div>` +
        `</div>`;
      out.push({ can: can, owned: resOwned, html: html });
    });
    return out;
  }

  function buildEvolveRows(C) {
    const out = [];
    (MD.CARDS || []).forEach(function (c) {
      if (!c || !c.evolveTo || !c.evolveOnHeroLevel || !MD.CARD[c.evolveTo]) return;
      const toDef = MD.CARD[c.evolveTo];
      const need = C.forgeEvolveMatCount(c.evolveTo);
      const high = C.forgeIsHighTier(c.evolveTo);
      const pool = C.forgeEvolveMaterialPool ? C.forgeEvolveMaterialPool(c.id) : 0;
      const chk = C.forgeEvolveCheck(c.id, bestPick(C, c.id, need));
      const can = !!chk.ok;
      const ownF = C.ownCount(c.id), ownT = C.ownCount(c.evolveTo);
      const resOwned = ownT > 0;
      const gold = Math.max(0, Number(C.wallet.gold) || 0);
      const base = chk.baseRate != null ? chk.baseRate : baseRateOf(c.evolveTo);
      const eff = chk.rate != null ? chk.rate : effRateOf('evolve', c.evolveTo);
      const html =
        `<div class="forge-row${can ? ' can' : ''}${toDef.forgeOnly ? ' forge-only-row' : ''}${high ? ' high-tier' : ''}${resOwned ? '' : ' unowned'}" data-forge-row="evolve:${esc(c.id)}" data-from="${esc(c.id)}" data-to="${esc(c.evolveTo)}"${toDef.forgeOnly ? ' data-forge-only="1"' : ''} data-high-tier="${high ? '1' : '0'}" data-mat-need="${need}" data-owned="${resOwned ? '1' : '0'}">` +
          `<div class="forge-arts-row">` +
            `<div class="forge-arts">` +
              thumbHTML(c.id, ownF, '', true) + `<span class="forge-op arrow">→</span>` + thumbHTML(c.evolveTo, ownT, 'res', false) +
            `</div>` +
            `<span class="forge-cost${gold < chk.cost ? ' lack' : ''}">💰 ${fmt(chk.cost)} G</span>` +
          `</div>` +
          `<div class="forge-title"><b>${esc(c.name)}</b> <span class="res">→ ${esc(toDef.name)}</span>${forgeOnlyBadgeHTML(toDef, 'evolve')}${resOwned ? '' : '<span class="forge-new-badge" title="도감 미보유 결과 카드 — 미보유 우선 정렬">🆕 미보유</span>'}</div>` +
          `<div class="forge-chips">` +
            `<span class="forge-chip">Lv.${c.evolveOnHeroLevel} 각성</span>` +
            `<span class="forge-chip${ownF ? '' : ' lack'}">원본 ×${ownF}</span>` +
            `<span class="forge-chip${pool >= need ? '' : ' lack'} mat-need">재료 ${need}장 (${esc(attrName(c.attr))} 속성 · 여분 ${pool})</span>` +
            `<span class="forge-chip res">결과 ×${ownT}</span>` +
          `</div>` +
          `<div class="forge-meta">${rateBadgeHTML(base, eff)}${warnHTML('evolve', { highTier: high, matCount: need })}</div>` +
          `<div class="forge-row-act">` +
            (can ? `<span class="forge-reason ok">재료 선택 후 영구 변환</span>` : `<span class="forge-reason">${esc(reasonText(chk))}</span>`) +
            `<button type="button" class="btn sm forge-go${can ? '' : ' dis'}" data-forge-evolve="${esc(c.id)}"${can ? '' : ' disabled'}>영구 진화</button>` +
          `</div>` +
        `</div>`;
      out.push({ can: can, owned: resOwned, html: html });
    });
    return out;
  }

  function paintForge(m) {
    const C = Core();
    if (!m || !C) return;
    m.querySelectorAll('[data-forge-tab]').forEach(function (b) {
      const on = b.dataset.forgeTab === Forge.state.tab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    m.dataset.forgeTab = Forge.state.tab;
    const w = m.querySelector('#forge-wallet');
    if (w) w.textContent = '💰 ' + fmt(Math.max(0, Number(C.wallet.gold) || 0)) + ' G';
    const gg = m.querySelector('#forge-gauges');
    if (gg && C.forgeGauge) gg.outerHTML = gaugeBarsHTML(C);
    const only = m.querySelector('#forge-only');
    if (only) only.checked = !!Forge.state.only;
    const ufOn = Forge.state.unownedFirst !== false;
    const ufBtn = m.querySelector('#forge-unowned-first');
    if (ufBtn) { ufBtn.classList.toggle('on', ufOn); ufBtn.setAttribute('aria-pressed', ufOn ? 'true' : 'false'); }
    const all = Forge.state.tab === 'fuse' ? buildFuseRows(C) : buildEvolveRows(C);
    const canCount = all.filter(function (x) { return x.can; }).length;
    const unownedCount = all.filter(function (x) { return !x.owned; }).length;
    const baseOrdered = all.filter(function (x) { return x.can; }).concat(all.filter(function (x) { return !x.can; }));
    /* v93: 미보유(도감 미획득 결과 카드) 우선 정렬 — 켜져 있으면 미보유 그룹이 항상 보유 그룹보다 앞(그룹 내 기존 정렬 유지) */
    const ordered = ufOn ? baseOrdered.filter(function (x) { return !x.owned; }).concat(baseOrdered.filter(function (x) { return x.owned; })) : baseOrdered;
    const shown = Forge.state.only ? ordered.filter(function (x) { return x.can; }) : ordered;
    const list = m.querySelector('#forge-list');
    if (list) {
      list.setAttribute('data-unowned-first', ufOn ? '1' : '0');
      list.setAttribute('data-total', String(all.length));
      list.setAttribute('data-unowned', String(unownedCount));
      list.setAttribute('data-shown', String(shown.length));
      list.innerHTML = shown.length ? shown.map(function (x) { return x.html; }).join('')
        : `<div class="forge-empty">지금 바로 가능한 ${Forge.state.tab === 'fuse' ? '합성' : '진화'}가 없습니다.<br><span>재료 카드나 💰 골드를 더 모아 보세요.</span></div>`;
    }
    const avail = m.querySelector('#forge-avail');
    if (avail) avail.textContent = '가능 ' + canCount + ' / ' + all.length;
    const foot = m.querySelector('#forge-foot');
    if (foot) {
      foot.innerHTML = '영구 합성 💰' + fmt(C.FORGE_FUSE_COST) + ' G · 영구 진화 Lv.2 각성 💰' + fmt(C.FORGE_EVO_COST_LV2) + ' G / Lv.3 각성 💰' + fmt(C.FORGE_EVO_COST_LV3) + ' G' +
        ' · 고등급 합성 실패 시 재료 2장 모두 소멸 · 진화 실패 시 게이지(+) 누적 · 성공 시 게이지 0% 초기화' +
        (C.isOwner && C.isOwner() ? ' · <b>관리자(GM)도 동일하게 골드가 차감됩니다.</b>' : '') +
        ' · 보유 0장이 되는 카드는 편성된 덱에서 자동 제외/치환됩니다.';
    }
  }

  /* ---------- v57/v59 결과 확대 오버레이 ---------- */
  let _resKeyHandler = null;
  function closeResultOverlay() {
    const ov = document.getElementById('forge-result-overlay');
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    if (_resKeyHandler) { document.removeEventListener('keydown', _resKeyHandler); _resKeyHandler = null; }
  }
  function resultCardHTML(cardId, width) {
    const U = UI();
    const def = MD.CARD[cardId] || {};
    try {
      if (U && U.cardEl) {
        const el = U.cardEl(cardId, { lv: 1, w: width || 'min(228px, 62vw)', cls: 'forge-res-bigcard' });
        return el.outerHTML;
      }
    } catch (e) { }
    return `<img class="forge-res-bigimg" src="${esc(MD.Art.cardUrl(cardId))}" alt="${esc(def.name || cardId)}" draggable="false">`;
  }
  function showResultOverlay(kind, res) {
    const C = Core();
    if (!res || !res.ok || !document.body) return null;
    closeResultOverlay();
    const success = !!res.succeeded;
    const isFuse = kind === 'fuse';
    const kindLabel = isFuse ? '합성' : '진화';
    const rate = Math.round(Number(res.rate) || 0);
    const baseRate = Math.round(Number(res.baseRate != null ? res.baseRate : res.rate) || 0);
    const high = !!res.highTier;
    const both = !!res.bothConsumed;
    const gaugeKind = isFuse ? 'fuse' : 'evo';
    let cards = [];
    let banner, nameHTML, subHTML = '', detail = '', matsHTML = '';
    const protectedHit = !success && !!res.protected;
    if (success) {
      banner = `✨ ${kindLabel} 성공! (${rate}%)`;
      const cid = isFuse ? res.result : res.toId;
      cards = [{ id: cid, lost: false }];
      nameHTML = `<div class="forge-res-name">${esc(nm(cid))}</div>`;
      if (isFuse) {
        detail = `💰 ${fmt(res.cost)} G 차감 · ${esc(nm(res.aId))} ×${res.ownBefore.a}→×${res.ownAfter.a} · ${esc(nm(res.bId))} ×${res.ownBefore.b}→×${res.ownAfter.b} · ${esc(nm(res.result))} ×${res.ownBefore.result}→×${res.ownAfter.result}`;
      } else {
        const matTxt = (res.materialSummary || []).map(function (m) { return esc(m.name) + ' ×' + m.count; }).join(' · ');
        detail = `💰 ${fmt(res.cost)} G 차감 · ${esc(res.fromName)} ×${res.ownBefore.from}→×${res.ownAfter.from} · 재료 ${res.matCount || 0}장 소모${matTxt ? ' (' + matTxt + ')' : ''} · ${esc(res.toName)} ×${res.ownBefore.to}→×${res.ownAfter.to}`;
      }
      if (res.protectRequested) detail += ` · 🛡️ 부적 ×${res.charmLeft != null ? res.charmLeft : '—'} 유지 (성공 시 미소모)`;
    } else {
      banner = `💥 ${kindLabel} 실패… (${rate}%)`;
      if (protectedHit) {
        /* 🛡️ v60 파괴 방지 부적 발동 — 모든 카드 보존 */
        if (isFuse) {
          cards = [{ id: res.aId, lost: false, kept: true }, { id: res.bId, lost: false, kept: true }];
          nameHTML = `<div class="forge-res-name kept">모든 카드 보존됨</div>`;
          subHTML = `<div class="forge-res-charm" data-protected="1">🛡️ 파괴 방지 부적 발동! 모든 카드 보존됨</div>`;
          detail = `💰 ${fmt(res.cost)} G 차감 · ${esc(nm(res.aId))} ×${res.ownBefore.a}→×${res.ownAfter.a} · ${esc(nm(res.bId))} ×${res.ownBefore.b}→×${res.ownAfter.b} · 🛡️ 부적 1개 소모 (남은 ${res.charmLeft != null ? res.charmLeft : '—'}개) · 남은 골드 ${fmt(res.goldAfter)} G`;
        } else {
          const matTxt = (res.materialSummary || []).map(function (m) { return esc(m.name) + ' ×' + m.count + ' (' + m.before + '→' + m.after + ')'; }).join(' · ');
          cards = [{ id: res.fromId, lost: false, kept: true }];
          nameHTML = `<div class="forge-res-name kept">${esc(res.fromName)} 포함 모든 카드 보존됨</div>`;
          subHTML = `<div class="forge-res-charm" data-protected="1">🛡️ 파괴 방지 부적 발동! 모든 카드 보존됨</div>`;
          matsHTML = `<div class="forge-res-mats saved" data-mats="">재료 ${res.matCount || 0}장 보존: ${matTxt || '—'}</div>`;
          detail = `💰 ${fmt(res.cost)} G 차감 · ${esc(res.fromName)} ×${res.ownBefore.from}→×${res.ownAfter.from} · 재료 ${res.matCount || 0}장 보존 · 🛡️ 부적 1개 소모 (남은 ${res.charmLeft != null ? res.charmLeft : '—'}개) · 남은 골드 ${fmt(res.goldAfter)} G`;
        }
      } else if (isFuse) {
        if (both || high) {
          const ids = (res.lostIds && res.lostIds.length) ? res.lostIds : [res.aId, res.bId];
          cards = ids.map(function (id) { return { id: id, lost: true }; });
          nameHTML = `<div class="forge-res-name lost two">${ids.map(function (id) { return esc(nm(id)); }).join(' · ')} 모두 소모됨</div>`;
          subHTML = `<div class="forge-res-sub burn">${RATE_WARN_FUSE_HIGH}</div>`;
          detail = `💰 ${fmt(res.cost)} G 차감 · 재료 2장 모두 소멸 · 남은 골드 ${fmt(res.goldAfter)} G`;
        } else {
          cards = [{ id: res.lostId, lost: true }];
          nameHTML = `<div class="forge-res-name lost">${esc(res.lostName || nm(res.lostId))} 소모됨</div>`;
          subHTML = `<div class="forge-res-sub">${esc(res.keptName || res.keptId)} 보존됨</div>`;
          detail = `💰 ${fmt(res.cost)} G 차감 · ${esc(res.keptName || res.keptId)} ×${C.ownCount(res.keptId)} 유지 · 남은 골드 ${fmt(res.goldAfter)} G`;
        }
      } else {
        const matTxt = (res.materialSummary || []).map(function (m) { return esc(m.name) + ' ×' + m.count + ' (' + m.before + '→' + m.after + ')'; }).join(' · ');
        matsHTML = `<div class="forge-res-mats" data-mats="${esc((res.consumedMaterials || []).join(','))}">재료 ${res.matCount || 0}장 소모: ${matTxt || '—'}</div>`;
        if (res.originalConsumed) {
          cards = [{ id: res.fromId, lost: true }];
          nameHTML = `<div class="forge-res-name lost">${esc(res.fromName)} 소모됨</div>`;
          subHTML = `<div class="forge-res-sub burn">🔥 원본 1장 + 재료 ${res.matCount || 0}장 모두 소모됨</div>`;
        } else {
          cards = [{ id: res.fromId, lost: false, kept: true }];
          nameHTML = `<div class="forge-res-name kept">${esc(res.fromName)} 보존됨</div>`;
          subHTML = `<div class="forge-res-sub">⚠ 재료 ${res.matCount || 0}장 소모 · 상위 카드 ${esc(res.toName || '')} 미획득</div>`;
        }
        detail = `💰 ${fmt(res.cost)} G 차감 · ${esc(res.fromName)} ×${res.ownBefore.from}→×${res.ownAfter.from} · ${esc(res.toName)} ×${res.ownBefore.to}→×${res.ownAfter.to} · 남은 골드 ${fmt(res.goldAfter)} G`;
      }
    }
    const gaugeHTML = success
      ? `<div class="forge-res-gauge reset" data-gauge-kind="${gaugeKind}">✨ 게이지 초기화 (${res.gaugeBefore || 0}% → 0%)</div>`
      : `<div class="forge-res-gauge up" data-gauge-kind="${gaugeKind}" data-gain="${res.gaugeGain || 0}" data-after="${res.gaugeAfter || 0}">${isFuse ? '⚗️' : '✨'} ${kindLabel} 게이지 +${res.gaugeGain || 0}%p 상승! (현재 ${res.gaugeAfter || 0}%)</div>`;
    const scrollHTML = res.scrollUsed ? `<div class="forge-res-scroll" data-scroll-used="1">📜 확률 상승 주문서 사용 (+15%p) — 실효 ${rate}%</div>` : '';
    const charmHTML = (res.charmUsed && !protectedHit) ? `<div class="forge-res-scroll" data-charm-used="1">🛡️ 파괴 방지 부적 1개 소모 (남은 ${res.charmLeft != null ? res.charmLeft : '—'}개)</div>` : '';
    const two = cards.length > 1;
    const cardsHTML = cards.map(function (c) {
      const def = MD.CARD[c.id] || {};
      const rar = def.rarity || 'common';
      const frameCls = 'forge-res-frame r-' + esc(rar) + (c.lost ? ' lost' : '') + (c.kept ? ' kept' : '');
      return `<div class="forge-res-cardpop${two ? ' two' : ''}" data-card-id="${esc(c.id)}">` +
        `<div class="${frameCls}">` + resultCardHTML(c.id, two ? 'min(148px, 40vw)' : 'min(228px, 62vw)') +
        (c.lost ? '<i class="forge-res-crack" aria-hidden="true"></i>' : '') + `</div></div>`;
    }).join('');
    const ov = document.createElement('div');
    ov.id = 'forge-result-overlay';
    ov.className = 'forge-result-overlay show ' + (success ? 'success' : 'fail') + (!success && high ? ' high-tier' : '') + (protectedHit ? ' protected' : '') + (two ? ' two-cards' : '');
    ov.dataset.forgeResult = success ? 'success' : 'fail';
    ov.dataset.protected = protectedHit ? '1' : '0';
    ov.dataset.charmUsed = res.charmUsed ? '1' : '0';
    ov.dataset.scrollUsed = res.scrollUsed ? '1' : '0';
    ov.dataset.extraBonus = String(res.extraBonus || 0);
    ov.dataset.kind = kind;
    ov.dataset.cardId = success ? (isFuse ? res.result : res.toId) : (isFuse ? (res.lostId || res.aId) : res.fromId);
    ov.dataset.rate = String(rate);
    ov.dataset.baseRate = String(baseRate);
    ov.dataset.highTier = high ? '1' : '0';
    ov.dataset.bothConsumed = both ? '1' : '0';
    ov.dataset.gaugeKind = gaugeKind;
    ov.dataset.gaugeBefore = String(res.gaugeBefore || 0);
    ov.dataset.gaugeAfter = String(res.gaugeAfter || 0);
    ov.dataset.gaugeGain = String(res.gaugeGain || 0);
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', '영구 ' + kindLabel + (success ? ' 성공' : ' 실패'));
    ov.innerHTML =
      (success ? '<div class="forge-res-glow" aria-hidden="true"></div>' : '<div class="forge-res-flash" aria-hidden="true"></div>') +
      `<div class="forge-res-panel">` +
        `<div class="forge-res-banner">${banner}</div>` +
        `<div class="forge-res-cards${two ? ' two' : ''}">${cardsHTML}</div>` +
        nameHTML + subHTML + matsHTML +
        `<div class="forge-res-detail">${detail}</div>` +
        gaugeHTML + scrollHTML + charmHTML +
        `<button type="button" class="btn forge-res-ok" data-forge-res-close="1">확인</button>` +
      `</div>`;
    ov.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('[data-forge-res-close]')) { clickSfx(); closeResultOverlay(); return; }
      closeResultOverlay();
    });
    document.body.appendChild(ov);
    _resKeyHandler = function (e) { if (e.key === 'Escape') closeResultOverlay(); };
    document.addEventListener('keydown', _resKeyHandler);
    return ov;
  }

  const Forge = O.Forge = {
    state: { tab: 'fuse', only: false, unownedFirst: true },
    showResultOverlay: showResultOverlay,
    closeResultOverlay: closeResultOverlay,
    get COST_FUSE() { return Core().FORGE_FUSE_COST; },
    get COST_EVO_LV2() { return Core().FORGE_EVO_COST_LV2; },
    get COST_EVO_LV3() { return Core().FORGE_EVO_COST_LV3; },
    available: function () { return Core().forgeAvailableCounts(); },
    badgeCount: function () { return Core().forgeAvailableCounts().total; },
    barHTML: barHTML,
    chipHTML: chipHTML,
    cardBadges: cardBadges,
    reasonText: reasonText,
    evoTotal: evoTotal,
    refreshScreens: refreshScreens,

    open: function (tab) {
      if (tab === 'fuse' || tab === 'evolve') Forge.state.tab = tab;
      const U = UI();
      const C = Core();
      const html =
        `<h3>⚗️ 합성·진화 공방 <span class="forge-wallet" id="forge-wallet"></span></h3>` +
        `<div class="forge-sub-note">보유 재료 카드와 💰 골드를 소비해 상위 카드를 <b>영구 획득</b>합니다. 전투 중 융합·각성은 그대로 유지됩니다. <b>⚗️ 공방 전용</b> 카드 10종은 오직 이 공방에서만 얻을 수 있습니다.<br><b>🆕 미보유 우선</b> 정렬 — 도감에 아직 없는 결과 카드가 맨 위에 먼저 보입니다(상단 칩으로 끄고 켤 수 있습니다).<br><b>🔥 고등급(전설 이상·공방 전용)</b> 합성은 실패 시 <b>재료 2장 모두 소멸</b> · 진화는 <b>같은 속성 재료 카드</b>가 추가로 필요합니다. 실패할수록 <b>합성/진화 게이지</b>가 차올라 성공 확률을 높여 줍니다!<br>🛍️ <b>아이템</b>: 🔨 장인의 망치(게이지 바 옆 버튼 +20%p) · 🛡️ 파괴 방지 부적 / 📜 확률 상승 주문서(확인 창 토글)는 <b>상점 → 🛍️ 아이템 상점</b>에서 구입합니다.</div>` +
        gaugeBarsHTML(C) +
        `<div class="forge-tabs" role="tablist" aria-label="공방 종류">` +
          `<button type="button" class="forge-tab" data-forge-tab="fuse" role="tab" aria-selected="false">⚗ 합성 (${(MD.FUSIONS || []).length})</button>` +
          `<button type="button" class="forge-tab" data-forge-tab="evolve" role="tab" aria-selected="false">✨ 진화 (${evoTotal()})</button>` +
        `</div>` +
        `<div class="forge-tools">` +
          `<button type="button" class="forge-sort-chip on" id="forge-unowned-first" aria-pressed="true" title="미보유(도감 미획득) 결과 카드를 먼저 보여줍니다 — 누르면 끄고 켤 수 있습니다">🆕 미보유 우선</button>` +
          `<label class="forge-only-label"><input type="checkbox" id="forge-only"> 가능한 것만 보기</label>` +
          `<span class="forge-avail" id="forge-avail" aria-live="polite"></span>` +
        `</div>` +
        `<div class="forge-list" id="forge-list"></div>` +
        `<div class="forge-foot" id="forge-foot"></div>` +
        `<div class="modal-actions"><button type="button" class="btn ghost" data-forge-close="1">닫기</button></div>`;
      U.modal(html, { cls: 'md-forge-modal', onMount: function (m) {
        m.addEventListener('click', function (e) {
          const hb = e.target.closest ? e.target.closest('[data-forge-hammer]') : null;
          if (hb) { clickSfx(); Forge.useHammer(hb.dataset.forgeHammer, m); return; }
          const sb = e.target.closest ? e.target.closest('[data-forge-hammer-shop]') : null;
          if (sb) { clickSfx(); toast('🔨 장인의 망치가 없습니다 — 🛍️ 아이템 상점으로 이동합니다', 2400); Forge.gotoItemShop(); return; }
        });
        m.querySelectorAll('[data-forge-tab]').forEach(function (b) {
          b.onclick = function () { clickSfx(); Forge.state.tab = b.dataset.forgeTab; paintForge(m); };
        });
        const only = m.querySelector('#forge-only');
        if (only) only.onchange = function () { clickSfx(); Forge.state.only = !!only.checked; paintForge(m); };
        const ufBtn = m.querySelector('#forge-unowned-first');
        if (ufBtn) ufBtn.onclick = function () { clickSfx(); Forge.state.unownedFirst = !(Forge.state.unownedFirst !== false); paintForge(m); };
        const list = m.querySelector('#forge-list');
        if (list) list.onclick = function (e) {
          const fb = e.target.closest ? e.target.closest('[data-forge-fuse]') : null;
          if (fb) { if (fb.disabled) return; e.preventDefault(); clickSfx(); Forge.confirmFuse(+fb.dataset.forgeFuse, { from: 'forge' }); return; }
          const eb = e.target.closest ? e.target.closest('[data-forge-evolve]') : null;
          if (eb) { if (eb.disabled) return; e.preventDefault(); clickSfx(); Forge.openEvolveSelect(eb.dataset.forgeEvolve, { from: 'forge' }); return; }
        };
        const close = m.querySelector('[data-forge-close]');
        if (close) close.onclick = function () { clickSfx(); U.closeModal(); };
        paintForge(m);
      } });
    },

    /* v60: 🔨 장인의 망치로 합성/진화 게이지 +20%p 충전 */
    useHammer: function (kind, m) {
      const C = Core();
      const k = (kind === 'evolve' || kind === 'evo') ? 'evo' : 'fuse';
      const kn = k === 'fuse' ? '합성' : '진화';
      const r = C.useArtisanHammer(k);
      if (!r.ok) {
        if (r.error === 'insufficient') { toast('🔨 장인의 망치가 없습니다 — 🛍️ 아이템 상점에서 구입하세요', 2600); Forge.gotoItemShop(); }
        else if (r.error === 'max') toast('이미 ' + kn + ' 게이지가 100% 최대치입니다', 2200);
        else toast('사용할 수 없습니다: ' + r.error, 2200);
        return r;
      }
      try { const a = MD.Audio; if (a && a.chime) a.chime(); } catch (e) { }
      toast('🔨 장인의 망치 사용! ' + kn + ' 게이지 +' + r.gain + '%p (' + r.before + '% → ' + r.after + '%) · 남은 망치 ×' + r.count, 2800);
      if (m && document.body.contains(m)) paintForge(m);
      return r;
    },
    gotoItemShop: function () {
      const U = UI();
      try {
        if (U && U.closeModal) U.closeModal();
        if (U && U.show) U.show('shop');
        setTimeout(function () {
          try {
            if (MD.Screens && MD.Screens.scrollToItemShop) { MD.Screens.scrollToItemShop(); return; }
            const el = document.getElementById('screen-shop');
            const sec = document.getElementById('item-shop-section');
            if (el && sec) {
              const top = sec.getBoundingClientRect().top - el.getBoundingClientRect().top;
              el.scrollTop = Math.max(0, el.scrollTop + top - 60);
            }
          } catch (e) { }
        }, 120);
      } catch (e) { }
    },

    confirmFuse: function (i, opts) {
      opts = opts || {};
      const C = Core(), U = UI();
      const r = (MD.FUSIONS || [])[i];
      if (!r) return;
      const chk = C.forgeFuseCheck(r.a, r.b);
      if (!chk.ok) { toast('❌ ' + reasonText(chk)); return; }
      const aDef = MD.CARD[r.a] || {}, bDef = MD.CARD[r.b] || {}, rDef = MD.CARD[r.result] || {};
      const ownA = C.ownCount(r.a), ownB = C.ownCount(r.b), ownR = C.ownCount(r.result);
      const gold = Math.max(0, Number(C.wallet.gold) || 0);
      const high = !!chk.highTier;
      const base = chk.baseRate, gauge = chk.gaugeBonus, gainPct = C.forgeGaugeGain('fuse', r.result);
      const charmHave = itemOwnTxt(C, 'protect_charm'), scrollHave = itemOwnTxt(C, 'rate_scroll');
      const state = { protect: !!opts.protect && charmHave > 0, scroll: !!opts.scroll && scrollHave > 0 };
      const extra = state.scroll ? C.FORGE_SCROLL_BONUS : 0;
      const eff = Math.min(100, base + gauge + extra);
      const willZero = [];
      if (ownA - 1 <= 0) willZero.push(r.a);
      if (ownB - 1 <= 0) willZero.push(r.b);
      const plan = C.planDeckAdjustForForge(willZero, null);
      const warn = plan.length ? `<div class="forge-cf-warn">⚠ 덱 자동 조정: ${plan.map(function (p) { return esc('슬롯 ' + (p.slot + 1) + ' 「' + p.slotName + '」에서 ' + p.cardName + ' 제외'); }).join(' · ')}</div>` : '';
      const risky = eff < 50 || ownA <= 1 || ownB <= 1 || high;
      const gaugeLine = `<div class="forge-cf-gauge" id="forge-cf-gauge" data-gauge-kind="fuse" data-base="${base}" data-eff="${eff}" data-gauge="${gauge}" data-extra="${extra}">` +
        (eff >= 100 ? `⚗️ <b>합성 게이지 ${gauge}%${extra ? ' + 📜 주문서 +15%p' : ''} — 100% 확정 성공!</b>`
          : ((gauge > 0 ? `⚗️ 합성 게이지 보너스 <b>+${gauge}%p</b>` : `⚗️ 합성 게이지 보너스 없음 (0%p)`) +
             (extra ? ` + 📜 주문서 <b>+15%p</b>` : '') + ` — 기본 ${base}% → 실효 <b>${eff}%</b>`)) +
        ` · 실패 시 게이지 +${gainPct}%p</div>`;
      const charmLine = `<b class="forge-charm-on">🛡️ 파괴 방지 부적 사용 — 실패해도 카드 보존!</b><span>실패 시 🛡️ 부적 1개 소모 · ${esc(aDef.name || r.a)} · ${esc(bDef.name || r.b)} <b>카드 소모 0</b> · 💰 ${fmt(chk.cost)} G만 차감 · 게이지 +${gainPct}%p 상승 · <b>성공 시 부적은 소모되지 않습니다.</b></span>`;
      const riskHTML = high
        ? (state.protect
            ? `<div class="forge-cf-risk danger high"><div class="forge-cf-rate">${rateBadgeHTML(base, eff)}</div>${charmLine}</div>`
            : `<div class="forge-cf-risk danger high"><div class="forge-cf-rate">${rateBadgeHTML(base, eff)}</div><b class="forge-burn">${RATE_WARN_FUSE_HIGH}</b><span>영구 합성 실패 시 💰 ${fmt(chk.cost)} G와 <b>${esc(aDef.name || r.a)} · ${esc(bDef.name || r.b)} 2장 모두</b>가 소모되며, 결과 카드 ${esc(rDef.name || r.result)}은(는) 획득하지 못합니다. 🛡️ 파괴 방지 부적을 쓰면 카드를 지킬 수 있습니다.</span></div>`)
        : (state.protect
            ? `<div class="forge-cf-risk${risky ? ' danger' : ''}"><div class="forge-cf-rate">${rateBadgeHTML(base, eff)}</div>${charmLine}</div>`
            : `<div class="forge-cf-risk${risky ? ' danger' : ''}"><div class="forge-cf-rate">${rateBadgeHTML(base, eff)}</div><span>⚠ 영구 합성 실패 시 💰 ${fmt(chk.cost)} G와 재료 1장(${esc(aDef.name || r.a)} / ${esc(bDef.name || r.b)} 중 무작위 1장)이 소모되며, 나머지 1장은 유지됩니다.${(ownA <= 1 || ownB <= 1) ? ' 보유 1장뿐인 재료는 실패 시 0장이 되어 덱에서 제외될 수 있습니다.' : ''} 🛡️ 부적을 쓰면 카드를 지킬 수 있습니다.</span></div>`);
      const failNote = state.protect
        ? `실패 시 (🛡️ 부적): 카드 소모 0 · ${esc(aDef.name || r.a)} ${ownA}→${ownA} · ${esc(bDef.name || r.b)} ${ownB}→${ownB} · 🛡️ 부적 1개 소모 · 골드 ${fmt(gold)}→${fmt(gold - chk.cost)} G`
        : (high
            ? `실패 시: ${esc(aDef.name || r.a)} ${ownA}→${Math.max(0, ownA - 1)} · ${esc(bDef.name || r.b)} ${ownB}→${Math.max(0, ownB - 1)} (2장 모두 소모)`
            : `실패 시: 재료 2장 중 무작위 1장만 소모(1장 보존)`);
      const toggleHTML =
        `<div class="forge-item-toggles" id="forge-item-toggles">` +
          `<label class="forge-item-toggle${charmHave > 0 ? '' : ' dis'}${state.protect ? ' on' : ''}" data-toggle="protect">` +
            `<input type="checkbox" id="forge-use-protect"${state.protect ? ' checked' : ''}${charmHave > 0 ? '' : ' disabled'}>` +
            `<span class="fit-txt"><b>🛡️ 파괴 방지 부적 사용 <em>(보유 ${charmHave}개)</em></b><small>실패 시 카드 보호! 실패할 때만 1개 소모 · 성공 시 소모 안 함 · 골드만 차감 · 게이지 정상 상승</small></span>` +
          `</label>` +
          `<label class="forge-item-toggle${scrollHave > 0 ? '' : ' dis'}${state.scroll ? ' on' : ''}" data-toggle="scroll">` +
            `<input type="checkbox" id="forge-use-scroll"${state.scroll ? ' checked' : ''}${scrollHave > 0 ? '' : ' disabled'}>` +
            `<span class="fit-txt"><b>📜 확률 상승 주문서 사용 <em>(보유 ${scrollHave}개)</em></b><small>성공 확률 +15%p! 성공·실패 관계없이 이번 도전 1회에 1개 소모</small></span>` +
          `</label>` +
        `</div>`;
      const html =
        `<h3>⚗️ 영구 합성 확인</h3>` +
        `<div class="forge-cf-box">` +
          `<div class="forge-arts">` + thumbHTML(r.a, ownA, '', true) + `<span class="forge-op">+</span>` + thumbHTML(r.b, ownB, '', true) + `<span class="forge-op arrow">→</span>` + thumbHTML(r.result, ownR, 'res', false) + `</div>` +
          `<div class="forge-cf-line">${esc(aDef.name || r.a)} ×1 + ${esc(bDef.name || r.b)} ×1 + 💰 ${fmt(chk.cost)} G<br>→ <span style="color:#8a4a06">${esc(rDef.name || r.result)}</span> ×1 영구 획득</div>` +
          `<div class="forge-cf-note">보유 변화(성공): ${esc(aDef.name || r.a)} ${ownA}→${ownA - 1} · ${esc(bDef.name || r.b)} ${ownB}→${ownB - 1} · ${esc(rDef.name || r.result)} ${ownR}→${ownR + 1} · 골드 ${fmt(gold)}→${fmt(gold - chk.cost)} G<br>${failNote}</div>` +
          gaugeLine + riskHTML + toggleHTML + warn +
        `</div>` +
        `<div class="modal-actions"><button type="button" class="btn ghost" id="forge-confirm-cancel">취소</button><button type="button" class="btn" id="forge-confirm-ok" data-forge-kind="fuse" data-protect="${state.protect ? '1' : '0'}" data-scroll="${state.scroll ? '1' : '0'}" data-base="${base}" data-eff="${eff}">영구 합성 실행</button></div>`;
      U.modal(html, { cls: 'md-forge-confirm', onMount: function (m) {
        const cbP = m.querySelector('#forge-use-protect'), cbS = m.querySelector('#forge-use-scroll');
        if (cbP) cbP.onchange = function () { clickSfx(); Forge.confirmFuse(i, Object.assign({}, opts, { protect: !!cbP.checked, scroll: cbS ? !!cbS.checked : state.scroll })); };
        if (cbS) cbS.onchange = function () { clickSfx(); Forge.confirmFuse(i, Object.assign({}, opts, { protect: cbP ? !!cbP.checked : state.protect, scroll: !!cbS.checked })); };
        m.querySelector('#forge-confirm-cancel').onclick = function () {
          clickSfx();
          if (opts.from === 'forge') Forge.open(Forge.state.tab);
          else if (opts.from === 'detail' && opts.cardId) { U.closeModal(); U.showCardDetail(opts.cardId, { curLv: 1 }); }
          else U.closeModal();
        };
        m.querySelector('#forge-confirm-ok').onclick = function () {
          clickSfx();
          const res = C.fusePermanent(r.a, r.b, { useProtect: state.protect, useScroll: state.scroll });
          if (!res.ok) { toast('❌ ' + itemErrText(res)); if (opts.from === 'forge') Forge.open(Forge.state.tab); else U.closeModal(); return; }
          if (res.succeeded) {
            revealSfx(rDef.rarity || 'rare');
            toast('✨ 영구 합성 성공! 「' + res.name + '」 획득 (💰' + fmt(res.cost) + ' G · 성공 ' + res.rate + '%)' + (res.gaugeBefore > 0 ? ' · 게이지 초기화' : '') + (res.scrollUsed ? ' · 📜 주문서 사용' : ''), 3000);
          } else if (res.protected) {
            toast('🛡️ 파괴 방지 부적 발동! 모든 카드 보존됨 · 💰 ' + fmt(res.cost) + ' G 차감 · 게이지 +' + res.gaugeGain + '%p (현재 ' + res.gaugeAfter + '%)' + (res.scrollUsed ? ' · 📜 주문서 사용' : ''), 3400);
          } else if (res.bothConsumed) {
            toast('💥 영구 합성 실패… 재료 2장 모두 소멸 (' + res.lostNames.join(' · ') + ') · 게이지 +' + res.gaugeGain + '%p (현재 ' + res.gaugeAfter + '%)' + (res.scrollUsed ? ' · 📜 주문서 사용' : ''), 3200);
          } else {
            toast('💥 영구 합성 실패… 「' + res.lostName + '」 소모됨 · 「' + res.keptName + '」 보존됨 (' + res.rate + '%) · 게이지 +' + res.gaugeGain + '%p (현재 ' + res.gaugeAfter + '%)' + (res.scrollUsed ? ' · 📜 주문서 사용' : ''), 3200);
          }
          if (opts.from === 'forge') { refreshScreens(); Forge.open(Forge.state.tab); }
          else { U.closeModal(); refreshScreens(); if (opts.onDone) { try { opts.onDone(res); } catch (e) { } } }
          showResultOverlay('fuse', res);
        };
      } });
    },

    /* ---------- v59: 진화 재료 카드 N장 선택 시트 ---------- */
    openEvolveSelect: function (cardId, opts) {
      opts = opts || {};
      const C = Core(), U = UI();
      const def = MD.CARD[cardId];
      if (!def) return;
      const toDef = MD.CARD[def.evolveTo] || {};
      const need = C.forgeEvolveMatCount(def.evolveTo);
      const aName = attrName(def.attr), aCode = def.attr;
      const sel = { ids: [] };
      const cands = C.forgeEvolveMaterialCandidates(cardId);
      cands.sort(function (a, b) {
        if (a.forgeOnly !== b.forgeOnly) return a.forgeOnly ? 1 : -1;
        if (a.inDeck !== b.inDeck) return a.inDeck ? 1 : -1;
        if (a.duplicate !== b.duplicate) return a.duplicate ? -1 : 1;
        if (a.rarityOrder !== b.rarityOrder) return b.rarityOrder - a.rarityOrder;
        return String(a.id) < String(b.id) ? -1 : 1;
      });
      const countOf = function (id) { return sel.ids.filter(function (x) { return x === id; }).length; };
      const listHTML = function () {
        if (!cands.length) return `<div class="forge-sel-empty">같은 속성(${esc(aName)})의 재료로 쓸 여분 카드가 없습니다.<br><span>같은 속성의 카드를 더 모아 보세요.</span></div>`;
        return cands.map(function (x) {
          const n = countOf(x.id);
          const tags = [];
          if (x.isOriginal) tags.push('원본 예약 1장');
          if (x.duplicate) tags.push('중복');
          if (x.inDeck) tags.push('덱 편성');
          if (x.forgeOnly) tags.push('⚗️ 공방 전용');
          return `<div class="forge-sel-item${n > 0 ? ' on' : ''}${x.forgeOnly ? ' fo' : ''}" data-sel-id="${esc(x.id)}" data-sel-rarity="${esc(x.rarity)}">` +
            thumbHTML(x.id, x.owned, 'sel', false) +
            `<div class="forge-sel-info">` +
              `<b class="forge-sel-name">${esc(x.name)}</b>` +
              `<span class="forge-sel-sub">${esc(x.rarityName)} · 보유 ×${x.owned} · 여분 ${x.available}</span>` +
              (tags.length ? `<span class="forge-sel-tags">${tags.map(function (t) { return `<em>${esc(t)}</em>`; }).join('')}</span>` : '') +
            `</div>` +
            `<div class="forge-sel-ctl">` +
              `<button type="button" class="forge-sel-btn" data-sel-dec="${esc(x.id)}" aria-label="${esc(x.name)} 빼기"${n > 0 ? '' : ' disabled'}>−</button>` +
              `<b class="forge-sel-n" data-sel-count="${esc(x.id)}">${n} / ${x.available}</b>` +
              `<button type="button" class="forge-sel-btn" data-sel-inc="${esc(x.id)}" aria-label="${esc(x.name)} 더하기"${n < x.available ? '' : ' disabled'}>＋</button>` +
            `</div>` +
          `</div>`;
        }).join('');
      };
      const base = baseRateOf(def.evolveTo), eff = effRateOf('evolve', def.evolveTo);
      const rateTxt = eff >= 100
        ? `<b class="fg-guar-inline">🔥 100% 확정 성공!</b>`
        : (eff > base ? `성공 ${base}% → <b>${eff}%</b>` : `성공 ${eff}%`);
      const html =
        `<h3>✨ 영구 진화 재료 선택</h3>` +
        `<div class="forge-sub-note">같은 <b>${esc(aName)}(${esc(aCode)}) 속성</b>의 보유 카드 <b class="mat-need">${need}장</b>을 추가 재료로 골라 주세요. 결과: <b>${esc(toDef.name || def.evolveTo)}</b> · ${rateTxt}<br>추가 재료는 <b>성공·실패 모두 소모</b>됩니다. 실패 시 일반~영웅급은 원본 보존 · 전설 이상/공방 전용은 <b>원본도 소모</b>됩니다.</div>` +
        `<div class="forge-sel-head">` +
          `<div class="forge-arts">` + thumbHTML(cardId, C.ownCount(cardId), '', true) + `<span class="forge-op arrow">→</span>` + thumbHTML(def.evolveTo, C.ownCount(def.evolveTo), 'res', false) + `</div>` +
          `<div class="forge-sel-countbox"><b id="forge-sel-count" data-need="${need}">0 / ${need}장 선택됨</b><span class="forge-sel-cntnote">같은 속성 ${esc(aName)} 속성 재료</span></div>` +
        `</div>` +
        `<div class="forge-sel-tools">` +
          `<button type="button" class="btn sm" id="forge-sel-auto">🪄 자동 선택</button>` +
          `<button type="button" class="btn sm ghost" id="forge-sel-reset">선택 초기화</button>` +
        `</div>` +
        `<div class="forge-sel-list" id="forge-sel-list">${listHTML()}</div>` +
        `<div class="modal-actions"><button type="button" class="btn ghost" id="forge-sel-cancel">취소</button><button type="button" class="btn" id="forge-sel-ok" disabled>진화 확인 →</button></div>`;
      U.modal(html, { cls: 'md-forge-select', onMount: function (m) {
        const listEl = m.querySelector('#forge-sel-list');
        const cntEl = m.querySelector('#forge-sel-count');
        const okBtn = m.querySelector('#forge-sel-ok');
        const repaint = function () {
          if (listEl) listEl.innerHTML = listHTML();
          if (cntEl) cntEl.textContent = sel.ids.length + ' / ' + need + '장 선택됨';
          const chk = C.forgeEvolveCheck(cardId, sel.ids);
          if (okBtn) { okBtn.disabled = !chk.ok; okBtn.classList.toggle('dis', !chk.ok); }
          if (cntEl) cntEl.classList.toggle('full', sel.ids.length === need);
        };
        const add = function (id) {
          const x = cands.find(function (c) { return c.id === id; });
          if (!x) return;
          const n = countOf(id);
          if (n >= x.available) return;
          if (sel.ids.length >= need) { toast('같은 속성 재료는 ' + need + '장만 고를 수 있어요'); return; }
          sel.ids.push(id); repaint();
        };
        const remove = function (id) {
          const i = sel.ids.lastIndexOf(id);
          if (i >= 0) { sel.ids.splice(i, 1); repaint(); }
        };
        if (listEl) listEl.onclick = function (e) {
          const inc = e.target.closest ? e.target.closest('[data-sel-inc]') : null;
          if (inc) { if (inc.disabled) return; clickSfx(); add(inc.dataset.selInc); return; }
          const dec = e.target.closest ? e.target.closest('[data-sel-dec]') : null;
          if (dec) { if (dec.disabled) return; clickSfx(); remove(dec.dataset.selDec); return; }
          const item = e.target.closest ? e.target.closest('[data-sel-id]') : null;
          if (item) { clickSfx(); add(item.dataset.selId); }
        };
        const auto = m.querySelector('#forge-sel-auto');
        if (auto) auto.onclick = function () {
          clickSfx();
          sel.ids = bestPick(C, cardId, need);
          repaint();
          if (sel.ids.length < need) toast('같은 속성 여분 카드가 ' + sel.ids.length + '장뿐이에요 (필요 ' + need + '장)');
        };
        const reset = m.querySelector('#forge-sel-reset');
        if (reset) reset.onclick = function () { clickSfx(); sel.ids = []; repaint(); };
        const cancel = m.querySelector('#forge-sel-cancel');
        if (cancel) cancel.onclick = function () {
          clickSfx();
          if (opts.from === 'detail' && opts.cardId) U.showCardDetail(opts.cardId, { curLv: 1 });
          else if (opts.from === 'forge') Forge.open(Forge.state.tab);
          else U.closeModal();
        };
        if (okBtn) okBtn.onclick = function () {
          if (okBtn.disabled) return;
          const chk = C.forgeEvolveCheck(cardId, sel.ids);
          if (!chk.ok) { toast('❌ ' + reasonText(chk)); return; }
          clickSfx();
          Forge.confirmEvolve(cardId, { from: opts.from, cardId: opts.cardId, materialIds: sel.ids.slice() });
        };
        repaint();
      } });
    },

    confirmEvolve: function (cardId, opts) {
      opts = opts || {};
      const C = Core(), U = UI();
      const def = MD.CARD[cardId];
      if (!def) return;
      const materialIds = Array.isArray(opts.materialIds) ? opts.materialIds.slice() : [];
      const chk = C.forgeEvolveCheck(cardId, materialIds);
      if (!chk.ok) { toast('❌ ' + reasonText(chk)); return; }
      const toDef = MD.CARD[def.evolveTo] || {};
      const ownF = C.ownCount(cardId), ownT = C.ownCount(def.evolveTo);
      const gold = Math.max(0, Number(C.wallet.gold) || 0);
      const high = !!chk.highTier, need = chk.matCount;
      const base = chk.baseRate, gauge = chk.gaugeBonus, gainPct = C.forgeGaugeGain('evolve', def.evolveTo);
      const charmHave = itemOwnTxt(C, 'protect_charm'), scrollHave = itemOwnTxt(C, 'rate_scroll');
      const state = { protect: !!opts.protect && charmHave > 0, scroll: !!opts.scroll && scrollHave > 0 };
      const extra = state.scroll ? C.FORGE_SCROLL_BONUS : 0;
      const eff = Math.min(100, base + gauge + extra);
      const matCount = {};
      materialIds.forEach(function (id) { matCount[id] = (matCount[id] || 0) + 1; });
      const matList = Object.keys(matCount).map(function (id) { return { id: id, name: nm(id), n: matCount[id], owned: C.ownCount(id) }; });
      const matThumbs = materialIds.map(function (id) { return `<span class="forge-mat-mini" data-mat-id="${esc(id)}">` + thumbHTML(id, C.ownCount(id), '', false) + `</span>`; }).join('');
      const matNote = matList.map(function (x) { return `${esc(x.name)} ×${x.n} (${x.owned}→${x.owned - x.n})`; }).join(' · ');
      /* 덱 자동 조정 예고 — 성공/고등급 실패 시 원본·재료가 0장이 되면 제외/치환 (부적 발동 시 전부 보존 → 조정 없음) */
      const use = {};
      materialIds.forEach(function (id) { use[id] = (use[id] || 0) + 1; });
      const zeroIds = [];
      Object.keys(use).forEach(function (id) { const dec = use[id] + ((id === cardId) ? 1 : 0); if (C.ownCount(id) - dec <= 0) zeroIds.push(id); });
      if (!(cardId in use) && C.ownCount(cardId) - 1 <= 0) zeroIds.push(cardId);
      const plan = state.protect ? [] : C.planDeckAdjustForForge(zeroIds, def.evolveTo);
      const warn = plan.length ? `<div class="forge-cf-warn">⚠ 덱 자동 조정: ${plan.map(function (p) {
        return esc('슬롯 ' + (p.slot + 1) + ' 「' + p.slotName + '」에서 ' + (p.type === 'replace' ? (p.cardName + ' → ' + p.toName + ' 자동 치환') : (p.cardName + ' 제외')));
      }).join(' · ')}</div>` : '';
      const chainNext = (toDef.evolveTo && toDef.evolveOnHeroLevel && MD.CARD[toDef.evolveTo])
        ? `<div class="forge-cf-note">연쇄 진화 가능: ${esc(toDef.name)} → ${esc(MD.CARD[toDef.evolveTo].name)} (💰${fmt(C.forgeEvolveCost(toDef.id))} G)</div>` : '';
      const gaugeLine = `<div class="forge-cf-gauge" id="forge-cf-gauge" data-gauge-kind="evo" data-base="${base}" data-eff="${eff}" data-gauge="${gauge}" data-extra="${extra}">` +
        (eff >= 100 ? `✨ <b>진화 게이지 ${gauge}%${extra ? ' + 📜 주문서 +15%p' : ''} — 100% 확정 성공!</b>`
          : ((gauge > 0 ? `✨ 진화 게이지 보너스 <b>+${gauge}%p</b>` : `✨ 진화 게이지 보너스 없음 (0%p)`) +
             (extra ? ` + 📜 주문서 <b>+15%p</b>` : '') + ` — 기본 ${base}% → 실효 <b>${eff}%</b>`)) +
        ` · 실패 시 게이지 +${gainPct}%p</div>`;
      const charmLine = `<b class="forge-charm-on">🛡️ 파괴 방지 부적 사용 — 실패해도 카드 보존!</b><span>실패 시 🛡️ 부적 1개 소모 · ${esc(def.name)} 원본 + 재료 ${need}장 <b>카드 소모 0</b> · 💰 ${fmt(chk.cost)} G만 차감 · 게이지 +${gainPct}%p 상승 · <b>성공 시 부적은 소모되지 않습니다.</b></span>`;
      const riskHTML = high
        ? (state.protect
            ? `<div class="forge-cf-risk danger high"><div class="forge-cf-rate">${rateBadgeHTML(base, eff)}</div>${charmLine}</div>`
            : `<div class="forge-cf-risk danger high"><div class="forge-cf-rate">${rateBadgeHTML(base, eff)}</div><b class="forge-burn">🔥 실패 시 원본 1장 + 재료 ${need}장 모두 소모!</b><span>영구 진화 실패 시 💰 ${fmt(chk.cost)} G, ${esc(def.name)} 1장과 재료 ${need}장이 모두 소모되며, 상위 카드 ${esc(toDef.name)}은(는) 획득하지 못합니다.${ownF <= 1 ? ' 보유 1장뿐이라 실패 시 0장이 되어 덱에서 제외될 수 있습니다.' : ''} 🛡️ 파괴 방지 부적을 쓰면 카드를 지킬 수 있습니다.</span></div>`)
        : (state.protect
            ? `<div class="forge-cf-risk"><div class="forge-cf-rate">${rateBadgeHTML(base, eff)}</div>${charmLine}</div>`
            : `<div class="forge-cf-risk"><div class="forge-cf-rate">${rateBadgeHTML(base, eff)}</div><span>⚠ 영구 진화 실패 시 💰 ${fmt(chk.cost)} G와 재료 ${need}장이 소모되며, 원본 ${esc(def.name)}은(는) <b>보존</b>됩니다. 상위 카드 ${esc(toDef.name)}은(는) 획득하지 못합니다. 🛡️ 부적을 쓰면 재료까지 지킬 수 있습니다.</span></div>`);
      const failLine = state.protect
        ? `실패 시 (🛡️ 부적): 카드 소모 0 · ${esc(def.name)} ${ownF}→${ownF} + 재료 ${need}장 보존 · 🛡️ 부적 1개 소모 · 골드 ${fmt(gold)}→${fmt(gold - chk.cost)} G`
        : (high ? `실패 시: 원본 ${ownF}→${ownF - 1} + 재료 ${need}장 모두 소모` : `실패 시: 원본 보존 · 재료 ${need}장만 소모`);
      const toggleHTML =
        `<div class="forge-item-toggles" id="forge-item-toggles">` +
          `<label class="forge-item-toggle${charmHave > 0 ? '' : ' dis'}${state.protect ? ' on' : ''}" data-toggle="protect">` +
            `<input type="checkbox" id="forge-use-protect"${state.protect ? ' checked' : ''}${charmHave > 0 ? '' : ' disabled'}>` +
            `<span class="fit-txt"><b>🛡️ 파괴 방지 부적 사용 <em>(보유 ${charmHave}개)</em></b><small>실패 시 카드 보호! 실패할 때만 1개 소모 · 성공 시 소모 안 함 · 골드만 차감 · 게이지 정상 상승</small></span>` +
          `</label>` +
          `<label class="forge-item-toggle${scrollHave > 0 ? '' : ' dis'}${state.scroll ? ' on' : ''}" data-toggle="scroll">` +
            `<input type="checkbox" id="forge-use-scroll"${state.scroll ? ' checked' : ''}${scrollHave > 0 ? '' : ' disabled'}>` +
            `<span class="fit-txt"><b>📜 확률 상승 주문서 사용 <em>(보유 ${scrollHave}개)</em></b><small>성공 확률 +15%p! 성공·실패 관계없이 이번 도전 1회에 1개 소모</small></span>` +
          `</label>` +
        `</div>`;
      const html =
        `<h3>✨ 영구 진화 확인</h3>` +
        `<div class="forge-cf-box">` +
          `<div class="forge-arts">` + thumbHTML(cardId, ownF, '', true) + `<span class="forge-op">+</span><span class="forge-mat-mini-row">${matThumbs}</span><span class="forge-op arrow">→</span>` + thumbHTML(def.evolveTo, ownT, 'res', false) + `</div>` +
          `<div class="forge-cf-line">${esc(def.name)} ×1 + 같은 속성 재료 ${need}장 + 💰 ${fmt(chk.cost)} G<br>→ <span style="color:#8a4a06">${esc(toDef.name)}</span> ×1 영구 변환</div>` +
          `<div class="forge-cf-note">재료: ${matNote}<br>보유 변화(성공): ${esc(def.name)} ${ownF}→${ownF - 1} · ${esc(toDef.name)} ${ownT}→${ownT + 1} · 골드 ${fmt(gold)}→${fmt(gold - chk.cost)} G<br>${failLine}</div>` +
          gaugeLine + riskHTML + toggleHTML + chainNext + warn +
        `</div>` +
        `<div class="modal-actions"><button type="button" class="btn ghost" id="forge-confirm-cancel">취소</button><button type="button" class="btn" id="forge-confirm-ok" data-forge-kind="evolve" data-protect="${state.protect ? '1' : '0'}" data-scroll="${state.scroll ? '1' : '0'}" data-base="${base}" data-eff="${eff}">영구 진화 실행</button></div>`;
      U.modal(html, { cls: 'md-forge-confirm', onMount: function (m) {
        const cbP = m.querySelector('#forge-use-protect'), cbS = m.querySelector('#forge-use-scroll');
        if (cbP) cbP.onchange = function () { clickSfx(); Forge.confirmEvolve(cardId, Object.assign({}, opts, { materialIds: materialIds.slice(), protect: !!cbP.checked, scroll: cbS ? !!cbS.checked : state.scroll })); };
        if (cbS) cbS.onchange = function () { clickSfx(); Forge.confirmEvolve(cardId, Object.assign({}, opts, { materialIds: materialIds.slice(), protect: cbP ? !!cbP.checked : state.protect, scroll: !!cbS.checked })); };
        m.querySelector('#forge-confirm-cancel').onclick = function () {
          clickSfx();
          if (opts.from === 'forge') Forge.open(Forge.state.tab);
          else if (opts.from === 'detail' && opts.cardId) { U.closeModal(); U.showCardDetail(opts.cardId, { curLv: 1 }); }
          else U.closeModal();
        };
        m.querySelector('#forge-confirm-ok').onclick = function () {
          clickSfx();
          const res = C.evolvePermanent(cardId, { materialIds: materialIds, useProtect: state.protect, useScroll: state.scroll });
          if (!res.ok) { toast('❌ ' + itemErrText(res)); if (opts.from === 'forge') Forge.open(Forge.state.tab); else U.closeModal(); return; }
          if (res.succeeded) {
            revealSfx(toDef.rarity || 'rare');
            toast('✨ 영구 진화 성공! 「' + res.fromName + '」 → 「' + res.toName + '」 (💰' + fmt(res.cost) + ' G · 재료 ' + res.matCount + '장 소모 · 성공 ' + res.rate + '%)' + (res.gaugeBefore > 0 ? ' · 게이지 초기화' : '') + (res.scrollUsed ? ' · 📜 주문서 사용' : ''), 3200);
          } else if (res.protected) {
            toast('🛡️ 파괴 방지 부적 발동! 모든 카드 보존됨 · 💰 ' + fmt(res.cost) + ' G 차감 · 게이지 +' + res.gaugeGain + '%p (현재 ' + res.gaugeAfter + '%)' + (res.scrollUsed ? ' · 📜 주문서 사용' : ''), 3400);
          } else {
            toast('💥 영구 진화 실패… ' + (res.originalConsumed ? ('「' + res.fromName + '」 + 재료 ' + res.matCount + '장 소모됨') : ('원본 「' + res.fromName + '」 보존 · 재료 ' + res.matCount + '장 소모됨')) + ' (' + res.rate + '%) · 게이지 +' + res.gaugeGain + '%p (현재 ' + res.gaugeAfter + '%)' + (res.scrollUsed ? ' · 📜 주문서 사용' : ''), 3400);
          }
          if (opts.from === 'forge') { refreshScreens(); Forge.open(Forge.state.tab); }
          else { U.closeModal(); refreshScreens(); if (opts.onDone) { try { opts.onDone(res); } catch (e) { } } }
          showResultOverlay('evolve', res);
        };
      } });
    },

    /* ---------- 카드 상세 모달 보강 (퍼거스·고양이 도구 아래) ---------- */
    enhanceCardDetail: function (id) { enhanceForgeCardDetail(id); },

    install: function () {
      const U = UI();
      if (!U || Forge._installed) return;
      Forge._installed = true;
      if (typeof U.showCardDetail === 'function' && !U._origForgeCardDetailWrapped) {
        const prev = U.showCardDetail;
        U._origForgeCardDetailWrapped = true;
        U.showCardDetail = function (id, opt) {
          const r = prev.apply(U, arguments);
          try { enhanceForgeCardDetail(id); } catch (e) { console.error('enhanceForgeCardDetail', e); }
          return r;
        };
      }
      document.addEventListener('click', function (e) {
        const b = (e.target && e.target.closest) ? e.target.closest('[data-open-forge]') : null;
        if (!b) return;
        e.preventDefault();
        clickSfx();
        Forge.open();
      });
    }
  };

  function cardDetailForgeHTML(id, info, C) {
    const rows = [];
    info.fusions.forEach(function (rec) { rows.push(rec); });
    info.fusionsAsResult.forEach(function (rec) { if (rows.indexOf(rec) < 0) rows.push(rec); });
    let html = '<div class="ocd-f-head"><span>⚗️ 합성·진화 공방</span>' +
      '<span class="ocd-f-sub">영구 합성 💰' + fmt(C.FORGE_FUSE_COST) + ' G · 영구 진화 Lv.2 ' + fmt(C.FORGE_EVO_COST_LV2) + ' G / Lv.3 ' + fmt(C.FORGE_EVO_COST_LV3) + ' G</span></div>';
    if (rows.length) {
      html += '<div class="ocd-f-sec-lbl">⚗️ 합성 레시피</div>';
      rows.forEach(function (rec) {
        const chk = C.forgeFuseCheck(rec.a, rec.b);
        const can = !!chk.ok;
        const aDef = MD.CARD[rec.a] || {}, bDef = MD.CARD[rec.b] || {}, rDef = MD.CARD[rec.result] || {};
        const ownA = C.ownCount(rec.a), ownB = C.ownCount(rec.b);
        const high = !!chk.highTier;
        const base = chk.baseRate != null ? chk.baseRate : baseRateOf(rec.result);
        const eff = chk.rate != null ? chk.rate : effRateOf('fuse', rec.result);
        html += `<div class="ocd-f-row${can ? ' can' : ''}" data-cd-fuse-row="${rec.index}">` +
          `<div class="ocd-f-main">` +
            `<div class="forge-arts">` + thumbHTML(rec.a, ownA, '', true) + `<span class="forge-op">+</span>` + thumbHTML(rec.b, ownB, '', true) + `<span class="forge-op arrow">→</span>` + thumbHTML(rec.result, C.ownCount(rec.result), 'res', false) + `</div>` +
            `<div class="ocd-f-txt">` +
              `<b>→ ${esc(rDef.name || rec.result)}</b>` +
              `<span>${esc(aDef.name || rec.a)} ×${ownA} + ${esc(bDef.name || rec.b)} ×${ownB} · 💰 ${fmt(chk.cost)} G</span>` +
              `<span class="ocd-f-meta">${rateBadgeHTML(base, eff)}${warnHTML('fuse', { highTier: high })}</span>` +
              (can ? `<span>재료 준비 완료 · 영구 획득</span>` : `<span class="lack">${esc(reasonText(chk))}</span>`) +
            `</div>` +
          `</div>` +
          `<button type="button" class="btn sm ocd-f-go${can ? '' : ' dis'}" data-cd-fuse="${rec.index}"${can ? '' : ' disabled'}>영구 합성</button>` +
        `</div>`;
      });
    }
    if (info.evolve) {
      const ev = info.evolve;
      const need = ev.matCount || C.forgeEvolveMatCount(ev.toId);
      const pool = C.forgeEvolveMaterialPool ? C.forgeEvolveMaterialPool(id) : 0;
      const chk = C.forgeEvolveCheck(id, bestPick(C, id, need));
      const can = !!chk.ok;
      const ownF = C.ownCount(id), ownT = C.ownCount(ev.toId);
      const toDef = ev.toDef || {};
      const high = !!chk.highTier;
      const base = chk.baseRate != null ? chk.baseRate : baseRateOf(ev.toId);
      const eff = chk.rate != null ? chk.rate : effRateOf('evolve', ev.toId);
      const chain = (toDef.evolveTo && toDef.evolveOnHeroLevel && MD.CARD[toDef.evolveTo])
        ? `<span>연쇄 진화: ${esc(toDef.name)} → ${esc(MD.CARD[toDef.evolveTo].name)} (💰${fmt(C.forgeEvolveCost(ev.toId))} G)</span>` : '';
      html += '<div class="ocd-f-sec-lbl">✨ 영구 진화</div>' +
        `<div class="ocd-f-row${can ? ' can' : ''}" data-cd-evolve-row="${esc(id)}">` +
          `<div class="ocd-f-main">` +
            `<div class="forge-arts">` + thumbHTML(id, ownF, '', true) + `<span class="forge-op arrow">→</span>` + thumbHTML(ev.toId, ownT, 'res', false) + `</div>` +
            `<div class="ocd-f-txt">` +
              `<b>영구 진화 → ${esc(toDef.name || ev.toId)}</b>` +
              `<span>Lv.${ev.onHeroLevel} 각성 · 원본 ×${ownF} · 같은 속성 재료 ${need}장(여분 ${pool}) · 결과 ×${ownT} · 💰 ${fmt(ev.cost)} G</span>` +
              `<span class="ocd-f-meta">${rateBadgeHTML(base, eff)}${warnHTML('evolve', { highTier: high, matCount: need })}</span>` +
              chain +
              (can ? `<span>재료 선택 후 영구 변환</span>` : `<span class="lack">${esc(reasonText(chk))}</span>`) +
            `</div>` +
          `</div>` +
          `<button type="button" class="btn sm ocd-f-go${can ? '' : ' dis'}" data-cd-evolve="${esc(id)}"${can ? '' : ' disabled'}>영구 진화</button>` +
        `</div>`;
    }
    if (info.evolvedFrom && info.evolvedFrom.length) {
      html += `<div class="ocd-f-note">이전 단계: ${info.evolvedFrom.map(function (x) { return esc(x.name) + ' (Lv.' + x.onHeroLevel + ')'; }).join(' · ')}</div>`;
    }
    return html;
  }

  function enhanceForgeCardDetail(id) {
    const U = UI();
    if (!U) return;
    const m = document.querySelector('#modal-root .modal.card-detail');
    if (!m || m.classList.contains('card-hidden-detail')) return;
    if (m.querySelector('#orig-cd-forge')) return;
    const C = Core();
    if (!C || !C.getFuseEvoInfo) return;
    const info = C.getFuseEvoInfo(id);
    if (!info.def) return;
    /* v58: ⚗️ 공방 전용 진화 결과(evolvedFrom 만 있는 카드)도 공방 섹션(이전 단계)을 표시 */
    if (!info.fusions.length && !info.fusionsAsResult.length && !info.evolve && !info.evolvedFrom.length) return;
    const anchor = m.querySelector('#orig-cd-tools') || m.querySelector('.lv-table');
    if (!anchor) return;
    const div = document.createElement('div');
    div.className = 'orig-cd-forge';
    div.id = 'orig-cd-forge';
    div.dataset.card = id;
    div.innerHTML = cardDetailForgeHTML(id, info, C);
    anchor.parentNode.insertBefore(div, anchor.nextSibling);
    div.querySelectorAll('[data-cd-fuse]').forEach(function (b) {
      b.onclick = function () {
        if (b.disabled) return;
        clickSfx();
        Forge.confirmFuse(+b.dataset.cdFuse, { from: 'detail', cardId: id });
      };
    });
    div.querySelectorAll('[data-cd-evolve]').forEach(function (b) {
      b.onclick = function () {
        if (b.disabled) return;
        clickSfx();
        Forge.openEvolveSelect(b.dataset.cdEvolve, { from: 'detail', cardId: id });
      };
    });
  }

})(window.MD);
