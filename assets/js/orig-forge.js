/* ============================================================
   마비노기 듀얼: 에린 아레나 — v58 ⚗️ 공방 전용(forgeOnly) 카드 · 합성·진화 공방 (orig-forge.js)
   ------------------------------------------------------------
   · 덱 편성(deck) · 도감(collection) 상단의 「⚗️ 합성·진화 공방」 버튼 + 가능 건수 배지
   · 공방 모달: [합성 (33)] / [진화 (58)] 서브 탭 + 「가능한 것만 보기」 토글
     - 재료 일러스트 → 결과 일러스트 · 보유 수량(×N) · 골드 비용 · 성공 확률 배지 · 실패 경고
     - 재료 부족·골드 부족 시 비활성 + 사유 표시
     - 실행 전 확인 모달(확률·실패 위험·보유 변화·덱 자동 조정 안내) → 결과 토스트 + 확대 오버레이
   · v57 확률제: 결과 카드 등급별 성공 확률(80/65/50/35%) · 실패 시 골드와 재료(원본) 1장 소모
     - 성공: 금빛 후광 + 「✨ 합성/진화 성공! (확률%)」 + 결과 카드 확대 팝인 오버레이
     - 실패: 붉은 플래시 + 흔들림 + 흑백·금 간 카드 확대 오버레이 + 「소모됨 / 보존됨」
   · 카드 상세 모달(UI.showCardDetail)의 기존 퍼거스 수리·고양이 상인 도구 아래에
     「⚗️ 합성 레시피」 · 「✨ 영구 진화 → [상위 카드]」 섹션 + 원터치 실행 버튼
   · 도감·덱 카드 그리드의 융합 재료·진화 원본 카드에 작은 미니 배지(⚗ / ✨, 가능 시 금빛)
   · 실제 데이터 변경은 전부 core.js 의 Core.fusePermanent / Core.evolvePermanent 가 담당
   · 신규 DOM/CSS 는 모두 .forge-* / .orig-cd-forge / #orig-cd-forge / #forge-result-overlay 접두사
   ============================================================ */
(function (MD) {
  'use strict';
  const O = MD.Orig = MD.Orig || {};
  O.VERSION = 'v58';
  const RATE_WARN_FUSE = '실패 시 골드·재료 1장 소모';
  const RATE_WARN_EVOLVE = '실패 시 골드·원본 1장 소모';

  const Core = () => MD.Core;
  const UI = () => MD.UI;
  const esc = (s) => (MD.UI && MD.UI.esc) ? MD.UI.esc(s) : String(s == null ? '' : s);
  const fmt = (n) => (Number(n) || 0).toLocaleString('ko-KR');
  function clickSfx() { try { const a = MD.Audio; if (a) { if (a.unlock) a.unlock(); if (a.click) a.click(); } } catch (e) { } }
  function revealSfx(rarity) { try { const a = MD.Audio; if (a) { if (a.unlock) a.unlock(); if (a.reveal) a.reveal(rarity || 'rare'); } } catch (e) { } }
  function toast(msg, ms) { try { if (MD.UI && MD.UI.toast) MD.UI.toast(msg, ms || 2600); } catch (e) { } }

  function evoTotal() {
    return (MD.CARDS || []).filter(function (c) { return c && c.evolveTo && c.evolveOnHeroLevel && MD.CARD[c.evolveTo]; }).length;
  }

  function rateCls(rate) {
    const r = Number(rate) || 0;
    if (r >= 80) return 'rate-80';
    if (r >= 65) return 'rate-65';
    if (r >= 50) return 'rate-50';
    return 'rate-35';
  }
  function rateBadgeHTML(rate) {
    return `<span class="forge-rate ${rateCls(rate)}" title="영구 합성·진화 성공 확률">성공 ${Math.round(Number(rate) || 0)}%</span>`;
  }
  function warnHTML(kind) {
    return `<span class="forge-warn">⚠ ${kind === 'evolve' ? RATE_WARN_EVOLVE : RATE_WARN_FUSE}</span>`;
  }
  function rateOf(cardId) {
    const C = Core();
    return (C && C.forgeSuccessRate) ? C.forgeSuccessRate(cardId) : 65;
  }

  function reasonText(chk) {
    if (!chk) return '';
    return (chk.problems || []).map(function (p) {
      if (p.type === 'gold') return '골드 ' + fmt(p.need) + 'G 부족';
      if (p.type === 'missing') return p.name + ' 없음';
      return '';
    }).filter(Boolean).join(' · ');
  }

  function thumbHTML(id, count, extraCls, lackZero) {
    const def = MD.CARD[id] || {};
    const lack = lackZero && !(count > 0);
    return `<span class="forge-thumb${extraCls ? ' ' + extraCls : ''}">` +
      `<img src="${esc(MD.Art.cardUrl(id))}" alt="${esc(def.name || id)}" loading="lazy" draggable="false">` +
      `<em class="forge-thumb-cnt${lack ? ' lack' : ''}">×${Number(count) || 0}</em></span>`;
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
    const total = a.total;
    return `<div class="forge-bar">` +
      `<button type="button" class="forge-open-btn" data-open-forge="1" aria-label="합성·진화 공방 열기">` +
        `<span class="fob-ico" aria-hidden="true">⚗️</span>` +
        `<span class="fob-txt"><b>합성·진화 공방</b><em>영구 합성 ${(MD.FUSIONS || []).length} · 영구 진화 ${evoTotal()}</em></span>` +
        `<span class="fob-badge${total ? ' on' : ''}" id="forge-count-badge">${total ? total + '건 가능' : '가능 0'}</span>` +
        `<span class="fob-arrow" aria-hidden="true">›</span>` +
      `</button></div>`;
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
      const ready = own >= 1 && gold >= info.evolve.cost;
      out += `<span class="forge-mini evo${ready ? ' ready' : ''}" title="${esc('영구 진화 → ' + ((info.evolve.toDef || {}).name || info.evolve.toId) + ' (💰' + fmt(info.evolve.cost) + ' G)')}">✨</span>`;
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
      const html =
        `<div class="forge-row${can ? ' can' : ''}${rDef.forgeOnly ? ' forge-only-row' : ''}" data-forge-row="fuse:${i}" data-a="${esc(r.a)}" data-b="${esc(r.b)}" data-result="${esc(r.result)}"${rDef.forgeOnly ? ' data-forge-only="1"' : ''}>` +
          `<div class="forge-arts-row">` +
            `<div class="forge-arts">` +
              thumbHTML(r.a, ownA, '', true) + `<span class="forge-op">+</span>` + thumbHTML(r.b, ownB, '', true) +
              `<span class="forge-op arrow">→</span>` + thumbHTML(r.result, ownR, 'res', false) +
            `</div>` +
            `<span class="forge-cost${gold < chk.cost ? ' lack' : ''}">💰 ${fmt(chk.cost)} G</span>` +
          `</div>` +
          `<div class="forge-title"><b>${esc(aDef.name || r.a)}</b> + <b>${esc(bDef.name || r.b)}</b> <span class="res">→ ${esc(rDef.name || r.result)}</span>${forgeOnlyBadgeHTML(rDef, 'fuse')}</div>` +
          `<div class="forge-chips">` +
            `<span class="forge-chip${ownA ? '' : ' lack'}">${esc(aDef.name || r.a)} ×${ownA}</span>` +
            `<span class="forge-chip${ownB ? '' : ' lack'}">${esc(bDef.name || r.b)} ×${ownB}</span>` +
            `<span class="forge-chip res">결과 ×${ownR}</span>` +
          `</div>` +
          `<div class="forge-meta">${rateBadgeHTML(C.forgeSuccessRate(r.result))}${warnHTML('fuse')}</div>` +
          `<div class="forge-row-act">` +
            (can ? `<span class="forge-reason ok">재료 준비 완료 · 영구 획득</span>` : `<span class="forge-reason">${esc(reasonText(chk))}</span>`) +
            `<button type="button" class="btn sm forge-go${can ? '' : ' dis'}" data-forge-fuse="${i}"${can ? '' : ' disabled'}>영구 합성</button>` +
          `</div>` +
        `</div>`;
      out.push({ can: can, html: html });
    });
    return out;
  }

  function buildEvolveRows(C) {
    const out = [];
    (MD.CARDS || []).forEach(function (c) {
      if (!c || !c.evolveTo || !c.evolveOnHeroLevel || !MD.CARD[c.evolveTo]) return;
      const chk = C.forgeEvolveCheck(c.id);
      const can = !!chk.ok;
      const toDef = MD.CARD[c.evolveTo];
      const ownF = C.ownCount(c.id), ownT = C.ownCount(c.evolveTo);
      const gold = Math.max(0, Number(C.wallet.gold) || 0);
      const html =
        `<div class="forge-row${can ? ' can' : ''}${toDef.forgeOnly ? ' forge-only-row' : ''}" data-forge-row="evolve:${esc(c.id)}" data-from="${esc(c.id)}" data-to="${esc(c.evolveTo)}"${toDef.forgeOnly ? ' data-forge-only="1"' : ''}>` +
          `<div class="forge-arts-row">` +
            `<div class="forge-arts">` +
              thumbHTML(c.id, ownF, '', true) + `<span class="forge-op arrow">→</span>` + thumbHTML(c.evolveTo, ownT, 'res', false) +
            `</div>` +
            `<span class="forge-cost${gold < chk.cost ? ' lack' : ''}">💰 ${fmt(chk.cost)} G</span>` +
          `</div>` +
          `<div class="forge-title"><b>${esc(c.name)}</b> <span class="res">→ ${esc(toDef.name)}</span>${forgeOnlyBadgeHTML(toDef, 'evolve')}</div>` +
          `<div class="forge-chips">` +
            `<span class="forge-chip">Lv.${c.evolveOnHeroLevel} 각성</span>` +
            `<span class="forge-chip${ownF ? '' : ' lack'}">원본 ×${ownF}</span>` +
            `<span class="forge-chip res">결과 ×${ownT}</span>` +
          `</div>` +
          `<div class="forge-meta">${rateBadgeHTML(C.forgeSuccessRate(c.evolveTo))}${warnHTML('evolve')}</div>` +
          `<div class="forge-row-act">` +
            (can ? `<span class="forge-reason ok">영구 변환 가능</span>` : `<span class="forge-reason">${esc(reasonText(chk))}</span>`) +
            `<button type="button" class="btn sm forge-go${can ? '' : ' dis'}" data-forge-evolve="${esc(c.id)}"${can ? '' : ' disabled'}>영구 진화</button>` +
          `</div>` +
        `</div>`;
      out.push({ can: can, html: html });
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
    const only = m.querySelector('#forge-only');
    if (only) only.checked = !!Forge.state.only;
    const all = Forge.state.tab === 'fuse' ? buildFuseRows(C) : buildEvolveRows(C);
    const canCount = all.filter(function (x) { return x.can; }).length;
    const ordered = all.filter(function (x) { return x.can; }).concat(all.filter(function (x) { return !x.can; }));
    const shown = Forge.state.only ? ordered.filter(function (x) { return x.can; }) : ordered;
    const list = m.querySelector('#forge-list');
    if (list) {
      list.innerHTML = shown.length ? shown.map(function (x) { return x.html; }).join('')
        : `<div class="forge-empty">지금 바로 가능한 ${Forge.state.tab === 'fuse' ? '합성' : '진화'}가 없습니다.<br><span>재료 카드나 💰 골드를 더 모아 보세요.</span></div>`;
    }
    const avail = m.querySelector('#forge-avail');
    if (avail) avail.textContent = '가능 ' + canCount + ' / ' + all.length;
    const foot = m.querySelector('#forge-foot');
    if (foot) {
      foot.innerHTML = '영구 합성 💰' + fmt(C.FORGE_FUSE_COST) + ' G · 영구 진화 Lv.2 각성 💰' + fmt(C.FORGE_EVO_COST_LV2) + ' G / Lv.3 각성 💰' + fmt(C.FORGE_EVO_COST_LV3) + ' G' +
        (C.isOwner && C.isOwner() ? ' · <b>관리자(GM)도 동일하게 골드가 차감됩니다.</b>' : '') +
        ' · 보유 0장이 되는 카드는 편성된 덱에서 자동 제외/치환됩니다.';
    }
  }

  /* ---------- v57 결과 확대 오버레이 (성공 = 금빛 팝인 / 실패 = 붉은 플래시·흔들림·흑백·금) ---------- */
  let _resKeyHandler = null;
  function closeResultOverlay() {
    const ov = document.getElementById('forge-result-overlay');
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    if (_resKeyHandler) { document.removeEventListener('keydown', _resKeyHandler); _resKeyHandler = null; }
  }
  function resultCardHTML(cardId) {
    const U = UI();
    const def = MD.CARD[cardId] || {};
    try {
      if (U && U.cardEl) {
        const el = U.cardEl(cardId, { lv: 1, w: 'min(228px, 62vw)', cls: 'forge-res-bigcard' });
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
    const cardId = success ? (isFuse ? res.result : res.toId) : res.lostId;
    const def = MD.CARD[cardId] || {};
    const rar = def.rarity || 'common';
    let banner, nameHTML, subHTML = '', detail = '';
    if (success) {
      banner = `✨ ${kindLabel} 성공! (${rate}%)`;
      nameHTML = `<div class="forge-res-name">${esc(def.name || cardId)}</div>`;
      if (isFuse) {
        const aN = (MD.CARD[res.aId] || {}).name || res.aId, bN = (MD.CARD[res.bId] || {}).name || res.bId;
        detail = `💰 ${fmt(res.cost)} G 차감 · ${esc(aN)} ×${res.ownBefore.a}→×${res.ownAfter.a} · ${esc(bN)} ×${res.ownBefore.b}→×${res.ownAfter.b} · ${esc(def.name || res.result)} ×${res.ownBefore.result}→×${res.ownAfter.result}`;
      } else {
        detail = `💰 ${fmt(res.cost)} G 차감 · ${esc(res.fromName)} ×${res.ownBefore.from}→×${res.ownAfter.from} · ${esc(res.toName)} ×${res.ownBefore.to}→×${res.ownAfter.to}`;
      }
    } else {
      banner = `💥 ${kindLabel} 실패… (${rate}%)`;
      nameHTML = `<div class="forge-res-name lost">${esc(res.lostName || def.name || cardId)} 소모됨</div>`;
      if (isFuse) {
        subHTML = `<div class="forge-res-sub">${esc(res.keptName || res.keptId)} 보존됨</div>`;
        detail = `💰 ${fmt(res.cost)} G 차감 · ${esc(res.keptName || res.keptId)} ×${C.ownCount(res.keptId)} 유지 · 남은 골드 ${fmt(res.goldAfter)} G`;
      } else {
        detail = `💰 ${fmt(res.cost)} G 차감 · ${esc(res.fromName)} ×${res.ownBefore.from}→×${res.ownAfter.from} · ${esc(res.toName)} 미획득 · 남은 골드 ${fmt(res.goldAfter)} G`;
      }
    }
    const ov = document.createElement('div');
    ov.id = 'forge-result-overlay';
    ov.className = 'forge-result-overlay show ' + (success ? 'success' : 'fail');
    ov.dataset.forgeResult = success ? 'success' : 'fail';
    ov.dataset.kind = kind;
    ov.dataset.cardId = cardId;
    ov.dataset.rate = String(rate);
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', '영구 ' + kindLabel + (success ? ' 성공' : ' 실패'));
    ov.innerHTML =
      (success ? '<div class="forge-res-glow" aria-hidden="true"></div>' : '<div class="forge-res-flash" aria-hidden="true"></div>') +
      `<div class="forge-res-panel">` +
        `<div class="forge-res-banner">${banner}</div>` +
        `<div class="forge-res-cardpop" data-card-id="${esc(cardId)}">` +
          `<div class="forge-res-frame r-${esc(rar)}${success ? '' : ' lost'}">` +
            resultCardHTML(cardId) +
            (success ? '' : '<i class="forge-res-crack" aria-hidden="true"></i>') +
          `</div>` +
        `</div>` +
        nameHTML + subHTML +
        `<div class="forge-res-detail">${detail}</div>` +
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
    state: { tab: 'fuse', only: false },
    showResultOverlay: showResultOverlay,
    closeResultOverlay: closeResultOverlay,
    get COST_FUSE() { return Core().FORGE_FUSE_COST; },
    get COST_EVO_LV2() { return Core().FORGE_EVO_COST_LV2; },
    get COST_EVO_LV3() { return Core().FORGE_EVO_COST_LV3; },
    available: function () { return Core().forgeAvailableCounts(); },
    badgeCount: function () { return Core().forgeAvailableCounts().total; },
    barHTML: barHTML,
    cardBadges: cardBadges,
    reasonText: reasonText,
    evoTotal: evoTotal,
    refreshScreens: refreshScreens,

    open: function (tab) {
      if (tab === 'fuse' || tab === 'evolve') Forge.state.tab = tab;
      const U = UI();
      const html =
        `<h3>⚗️ 합성·진화 공방 <span class="forge-wallet" id="forge-wallet"></span></h3>` +
        `<div class="forge-sub-note">보유 재료 카드와 💰 골드를 소비해 상위 카드를 <b>영구 획득</b>합니다. 전투 중 융합·각성은 그대로 유지됩니다. <b>⚗️ 공방 전용</b> 카드 10종(합성 전용 5 · 진화 전용 5)은 오직 이 공방에서만 얻을 수 있습니다.</div>` +
        `<div class="forge-tabs" role="tablist" aria-label="공방 종류">` +
          `<button type="button" class="forge-tab" data-forge-tab="fuse" role="tab" aria-selected="false">⚗ 합성 (${(MD.FUSIONS || []).length})</button>` +
          `<button type="button" class="forge-tab" data-forge-tab="evolve" role="tab" aria-selected="false">✨ 진화 (${evoTotal()})</button>` +
        `</div>` +
        `<div class="forge-tools">` +
          `<label class="forge-only-label"><input type="checkbox" id="forge-only"> 가능한 것만 보기</label>` +
          `<span class="forge-avail" id="forge-avail" aria-live="polite"></span>` +
        `</div>` +
        `<div class="forge-list" id="forge-list"></div>` +
        `<div class="forge-foot" id="forge-foot"></div>` +
        `<div class="modal-actions"><button type="button" class="btn ghost" data-forge-close="1">닫기</button></div>`;
      U.modal(html, { cls: 'md-forge-modal', onMount: function (m) {
        m.querySelectorAll('[data-forge-tab]').forEach(function (b) {
          b.onclick = function () { clickSfx(); Forge.state.tab = b.dataset.forgeTab; paintForge(m); };
        });
        const only = m.querySelector('#forge-only');
        if (only) only.onchange = function () { clickSfx(); Forge.state.only = !!only.checked; paintForge(m); };
        const list = m.querySelector('#forge-list');
        if (list) list.onclick = function (e) {
          const fb = e.target.closest ? e.target.closest('[data-forge-fuse]') : null;
          if (fb) { if (fb.disabled) return; e.preventDefault(); clickSfx(); Forge.confirmFuse(+fb.dataset.forgeFuse, { from: 'forge' }); return; }
          const eb = e.target.closest ? e.target.closest('[data-forge-evolve]') : null;
          if (eb) { if (eb.disabled) return; e.preventDefault(); clickSfx(); Forge.confirmEvolve(eb.dataset.forgeEvolve, { from: 'forge' }); return; }
        };
        const close = m.querySelector('[data-forge-close]');
        if (close) close.onclick = function () { clickSfx(); U.closeModal(); };
        paintForge(m);
      } });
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
      const willZero = [];
      if (ownA - 1 <= 0) willZero.push(r.a);
      if (ownB - 1 <= 0) willZero.push(r.b);
      const plan = C.planDeckAdjustForForge(willZero, null);
      const warn = plan.length ? `<div class="forge-cf-warn">⚠ 덱 자동 조정: ${plan.map(function (p) { return esc('슬롯 ' + (p.slot + 1) + ' 「' + p.slotName + '」에서 ' + p.cardName + ' 제외'); }).join(' · ')}</div>` : '';
      const rate = C.forgeSuccessRate(r.result);
      const risky = rate <= 50 || ownA <= 1 || ownB <= 1;
      const riskHTML = `<div class="forge-cf-risk${risky ? ' danger' : ''}">${rateBadgeHTML(rate)}<span>⚠ 영구 합성 실패 시 💰 ${fmt(chk.cost)} G와 재료 1장(${esc(aDef.name || r.a)} / ${esc(bDef.name || r.b)} 중 무작위 1장)이 소모되며, 나머지 1장은 유지됩니다.${(ownA <= 1 || ownB <= 1) ? ' 보유 1장뿐인 재료는 실패 시 0장이 되어 덱에서 제외될 수 있습니다.' : ''}</span></div>`;
      const html =
        `<h3>⚗️ 영구 합성 확인</h3>` +
        `<div class="forge-cf-box">` +
          `<div class="forge-arts">` + thumbHTML(r.a, ownA, '', true) + `<span class="forge-op">+</span>` + thumbHTML(r.b, ownB, '', true) + `<span class="forge-op arrow">→</span>` + thumbHTML(r.result, ownR, 'res', false) + `</div>` +
          `<div class="forge-cf-line">${esc(aDef.name || r.a)} ×1 + ${esc(bDef.name || r.b)} ×1 + 💰 ${fmt(chk.cost)} G<br>→ <span style="color:#8a4a06">${esc(rDef.name || r.result)}</span> ×1 영구 획득</div>` +
          `<div class="forge-cf-note">보유 변화: ${esc(aDef.name || r.a)} ${ownA}→${ownA - 1} · ${esc(bDef.name || r.b)} ${ownB}→${ownB - 1} · ${esc(rDef.name || r.result)} ${ownR}→${ownR + 1} · 골드 ${fmt(gold)}→${fmt(gold - chk.cost)} G</div>` +
          riskHTML + warn +
        `</div>` +
        `<div class="modal-actions"><button type="button" class="btn ghost" id="forge-confirm-cancel">취소</button><button type="button" class="btn" id="forge-confirm-ok" data-forge-kind="fuse">영구 합성 실행</button></div>`;
      U.modal(html, { cls: 'md-forge-confirm', onMount: function (m) {
        m.querySelector('#forge-confirm-cancel').onclick = function () {
          clickSfx();
          if (opts.from === 'forge') Forge.open(Forge.state.tab);
          else if (opts.from === 'detail' && opts.cardId) { U.closeModal(); U.showCardDetail(opts.cardId, { curLv: 1 }); }
          else U.closeModal();
        };
        m.querySelector('#forge-confirm-ok').onclick = function () {
          clickSfx();
          const res = C.fusePermanent(r.a, r.b);
          if (!res.ok) { toast('❌ ' + reasonText(res)); if (opts.from === 'forge') Forge.open(Forge.state.tab); else U.closeModal(); return; }
          if (res.succeeded) {
            revealSfx(rDef.rarity || 'rare');
            toast('✨ 영구 합성 성공! 「' + res.name + '」 획득 (💰' + fmt(res.cost) + ' G · 성공 ' + res.rate + '%)', 2800);
          } else {
            toast('💥 영구 합성 실패… 「' + res.lostName + '」 소모됨 · 「' + res.keptName + '」 보존됨 (' + res.rate + '%)', 2800);
          }
          if (opts.from === 'forge') { refreshScreens(); Forge.open(Forge.state.tab); }
          else { U.closeModal(); refreshScreens(); if (opts.onDone) { try { opts.onDone(res); } catch (e) { } } }
          showResultOverlay('fuse', res);
        };
      } });
    },

    confirmEvolve: function (cardId, opts) {
      opts = opts || {};
      const C = Core(), U = UI();
      const def = MD.CARD[cardId];
      if (!def) return;
      const chk = C.forgeEvolveCheck(cardId);
      if (!chk.ok) { toast('❌ ' + reasonText(chk)); return; }
      const toDef = MD.CARD[def.evolveTo] || {};
      const ownF = C.ownCount(cardId), ownT = C.ownCount(def.evolveTo);
      const gold = Math.max(0, Number(C.wallet.gold) || 0);
      const plan = C.planDeckAdjustForForge(ownF - 1 <= 0 ? [cardId] : [], def.evolveTo);
      const warn = plan.length ? `<div class="forge-cf-warn">⚠ 덱 자동 조정: ${plan.map(function (p) {
        return esc('슬롯 ' + (p.slot + 1) + ' 「' + p.slotName + '」에서 ' + (p.type === 'replace' ? (p.cardName + ' → ' + p.toName + ' 자동 치환') : (p.cardName + ' 제외')));
      }).join(' · ')}</div>` : '';
      const chainNext = (toDef.evolveTo && toDef.evolveOnHeroLevel && MD.CARD[toDef.evolveTo])
        ? `<div class="forge-cf-note">연쇄 진화 가능: ${esc(toDef.name)} → ${esc(MD.CARD[toDef.evolveTo].name)} (💰${fmt(C.forgeEvolveCost(toDef.id))} G)</div>` : '';
      const rate = C.forgeSuccessRate(def.evolveTo);
      const risky = rate <= 50 || ownF <= 1;
      const riskHTML = `<div class="forge-cf-risk${risky ? ' danger' : ''}">${rateBadgeHTML(rate)}<span>⚠ 영구 진화 실패 시 💰 ${fmt(chk.cost)} G와 ${esc(def.name)} 1장이 소모되며, 상위 카드 ${esc(toDef.name)}은(는) 획득하지 못합니다.${ownF <= 1 ? ' 보유 1장뿐이라 실패 시 0장이 되어 덱에서 제외될 수 있습니다.' : ''}</span></div>`;
      const html =
        `<h3>✨ 영구 진화 확인</h3>` +
        `<div class="forge-cf-box">` +
          `<div class="forge-arts">` + thumbHTML(cardId, ownF, '', true) + `<span class="forge-op arrow">→</span>` + thumbHTML(def.evolveTo, ownT, 'res', false) + `</div>` +
          `<div class="forge-cf-line">${esc(def.name)} ×1 + 💰 ${fmt(chk.cost)} G<br>→ <span style="color:#8a4a06">${esc(toDef.name)}</span> ×1 영구 변환</div>` +
          `<div class="forge-cf-note">보유 변화: ${esc(def.name)} ${ownF}→${ownF - 1} · ${esc(toDef.name)} ${ownT}→${ownT + 1} · 골드 ${fmt(gold)}→${fmt(gold - chk.cost)} G</div>` +
          chainNext + riskHTML + warn +
        `</div>` +
        `<div class="modal-actions"><button type="button" class="btn ghost" id="forge-confirm-cancel">취소</button><button type="button" class="btn" id="forge-confirm-ok" data-forge-kind="evolve">영구 진화 실행</button></div>`;
      U.modal(html, { cls: 'md-forge-confirm', onMount: function (m) {
        m.querySelector('#forge-confirm-cancel').onclick = function () {
          clickSfx();
          if (opts.from === 'forge') Forge.open(Forge.state.tab);
          else if (opts.from === 'detail' && opts.cardId) { U.closeModal(); U.showCardDetail(opts.cardId, { curLv: 1 }); }
          else U.closeModal();
        };
        m.querySelector('#forge-confirm-ok').onclick = function () {
          clickSfx();
          const res = C.evolvePermanent(cardId);
          if (!res.ok) { toast('❌ ' + reasonText(res)); if (opts.from === 'forge') Forge.open(Forge.state.tab); else U.closeModal(); return; }
          if (res.succeeded) {
            revealSfx(toDef.rarity || 'rare');
            toast('✨ 영구 진화 성공! 「' + res.fromName + '」 → 「' + res.toName + '」 (💰' + fmt(res.cost) + ' G · 성공 ' + res.rate + '%)', 2800);
          } else {
            toast('💥 영구 진화 실패… 「' + res.lostName + '」 소모됨 · 상위 카드 미획득 (' + res.rate + '%)', 2800);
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
        html += `<div class="ocd-f-row${can ? ' can' : ''}" data-cd-fuse-row="${rec.index}">` +
          `<div class="ocd-f-main">` +
            `<div class="forge-arts">` + thumbHTML(rec.a, ownA, '', true) + `<span class="forge-op">+</span>` + thumbHTML(rec.b, ownB, '', true) + `<span class="forge-op arrow">→</span>` + thumbHTML(rec.result, C.ownCount(rec.result), 'res', false) + `</div>` +
            `<div class="ocd-f-txt">` +
              `<b>→ ${esc(rDef.name || rec.result)}</b>` +
              `<span>${esc(aDef.name || rec.a)} ×${ownA} + ${esc(bDef.name || rec.b)} ×${ownB} · 💰 ${fmt(chk.cost)} G</span>` +
              `<span class="ocd-f-meta">${rateBadgeHTML(C.forgeSuccessRate(rec.result))}<span class="forge-warn">⚠ ${RATE_WARN_FUSE}</span></span>` +
              (can ? `<span>재료 준비 완료 · 영구 획득</span>` : `<span class="lack">${esc(reasonText(chk))}</span>`) +
            `</div>` +
          `</div>` +
          `<button type="button" class="btn sm ocd-f-go${can ? '' : ' dis'}" data-cd-fuse="${rec.index}"${can ? '' : ' disabled'}>영구 합성</button>` +
        `</div>`;
      });
    }
    if (info.evolve) {
      const ev = info.evolve;
      const chk = C.forgeEvolveCheck(id);
      const can = !!chk.ok;
      const ownF = C.ownCount(id), ownT = C.ownCount(ev.toId);
      const toDef = ev.toDef || {};
      const chain = (toDef.evolveTo && toDef.evolveOnHeroLevel && MD.CARD[toDef.evolveTo])
        ? `<span>연쇄 진화: ${esc(toDef.name)} → ${esc(MD.CARD[toDef.evolveTo].name)} (💰${fmt(C.forgeEvolveCost(ev.toId))} G)</span>` : '';
      html += '<div class="ocd-f-sec-lbl">✨ 영구 진화</div>' +
        `<div class="ocd-f-row${can ? ' can' : ''}" data-cd-evolve-row="${esc(id)}">` +
          `<div class="ocd-f-main">` +
            `<div class="forge-arts">` + thumbHTML(id, ownF, '', true) + `<span class="forge-op arrow">→</span>` + thumbHTML(ev.toId, ownT, 'res', false) + `</div>` +
            `<div class="ocd-f-txt">` +
              `<b>영구 진화 → ${esc(toDef.name || ev.toId)}</b>` +
              `<span>Lv.${ev.onHeroLevel} 각성 · 원본 ×${ownF} · 결과 ×${ownT} · 💰 ${fmt(ev.cost)} G</span>` +
              `<span class="ocd-f-meta">${rateBadgeHTML(C.forgeSuccessRate(ev.toId))}<span class="forge-warn">⚠ ${RATE_WARN_EVOLVE}</span></span>` +
              chain +
              (can ? `<span>영구 변환 가능</span>` : `<span class="lack">${esc(reasonText(chk))}</span>`) +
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
        Forge.confirmEvolve(b.dataset.cdEvolve, { from: 'detail', cardId: id });
      };
    });
  }

})(window.MD);
