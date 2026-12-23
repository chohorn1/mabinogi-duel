/* ============================================================
   마비노기 듀얼: 에린 아레나 — DOM 헬퍼 · 카드 렌더러 · 모달
   ============================================================ */
(function (MD) {
  'use strict';
  const UI = MD.UI = MD.UI || {};
  const $ = UI.$ = (sel, root) => (root || document).querySelector(sel);
  const $$ = UI.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  UI.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); };

  UI.toast = function (msg, ms) {
    const root = document.getElementById('toast-root');
    const el = document.createElement('div');
    el.className = 'toast'; el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => el.remove(), ms || 2600);
  };

  let modalOpts = {};
  /* v20: 첫 접속 닉네임(아이디) 입력 모달이 열려 있는 동안에는 다른 모달·닫기를 막는다 */
  UI.modalLock = false;
  UI._pendingModal = null;
  UI.modal = function (html, opts) {
    opts = opts || {};
    if (UI.modalLock && !opts.force) { UI._pendingModal = { html: html, opts: opts }; return null; }
    modalOpts = opts;
    const root = document.getElementById('modal-root');
    /* v12: 팩 개봉 결과(#pack-overlay z250) 위에 상세 모달을 띄울 때는 한 단계 올려 준다 */
    root.classList.toggle('above-pack', !!opts.abovePack);
    root.innerHTML = '<div class="modal ' + (opts.cls || '') + '"><button class="close-x" aria-label="닫기">✕</button>' + html + '</div>';
    root.classList.add('show');
    const closeBtn = root.querySelector('.close-x');
    if (opts.noClose) { if (closeBtn) closeBtn.remove(); }
    else if (closeBtn) closeBtn.onclick = () => UI.closeModal();
    root.onclick = (e) => { if (e.target === root && opts.backdropClose !== false) UI.closeModal(); };
    if (opts.onMount) opts.onMount(root.querySelector('.modal'));
    return root.querySelector('.modal');
  };
  UI.closeModal = function () {
    if (UI.modalLock) return;
    const root = document.getElementById('modal-root');
    root.classList.remove('show', 'above-pack'); root.innerHTML = '';
    const cb = modalOpts.onClose; modalOpts = {};
    if (cb) cb();
    const pm = UI._pendingModal; UI._pendingModal = null;
    if (pm) { setTimeout(() => { try { UI.modal(pm.html, pm.opts); } catch (e) { } }, 0); }
  };
  UI.modalOpen = function () { return document.getElementById('modal-root').classList.contains('show'); };

  UI.confirm = function (title, text, okLabel) {
    return new Promise(resolve => {
      let done = false;
      const finish = (v) => { if (done) return; done = true; resolve(v); };
      UI.modal('<h3>' + UI.esc(title) + '</h3><p style="font-size:13.5px;color:#d9d0c0;line-height:1.55">' + UI.esc(text || '') + '</p>' +
        '<div class="modal-actions"><button class="btn ghost" id="cfm-no">취소</button><button class="btn" id="cfm-yes">' + UI.esc(okLabel || '확인') + '</button></div>',
        { onMount: (m) => {
            m.querySelector('#cfm-no').onclick = () => { finish(false); UI.closeModal(); };
            m.querySelector('#cfm-yes').onclick = () => { finish(true); UI.closeModal(); };
          }, onClose: () => finish(false) });
    });
  };

  /* ---------- 카드 DOM ---------- */
  // 원작 마비노기 듀얼 카드 배치:
  //  상단 중앙 코스트 아이콘 나열 · 좌측 상단 Lv 메탈 배지 · 리본 이름 배너 · 큰 일러스트 · 우측 세로 별
  //  좌 은색 방패(방어) · 중앙 크레스트 사각 배지 + 교차 검(공격) · 우 큰 빨간 HP 구슬 · 하단 속성별 효과 박스
  UI.costIcons = function (attr, n) {
    let out = '';
    const cnt = Math.max(0, Math.min(14, n | 0));
    for (let i = 0; i < cnt; i++) out += '<i class="ci ci-' + attr + '"></i>';
    return out;
  };
  UI.costRowCls = function (n) {
    return 'cost-row' + (n >= 5 && n <= 7 ? ' n' + n : '') + (n > 7 ? ' n7 many' : '');
  };
  // opt: { lv, w, cls, token:{atk,hp,def,name,attr,art}, noText, showStats, cur }
  UI.cardEl = function (id, opt) {
    opt = opt || {};
    const def = MD.CARD[id];
    const t = def ? null : MD.TOKENS[id];
    /* v23: hiddenUntilOwned 카드 — 미보유 일반 유저에게는 ??? 어두운 실루엣으로 가린다 */
    const isMasked = !!(def && MD.Core && MD.Core.isCardMasked && MD.Core.isCardMasked(id, def) && !opt.unmask);
    const name = isMasked ? '???' : (def ? def.name : (opt.token && opt.token.name) || (t ? t.name : id));
    const attr = def ? def.attr : (opt.token && opt.token.attr) || (t ? t.attr : 'G');
    const artRaw = def ? def.art : (opt.token && opt.token.art) || (t ? t.art : '');
    const art = (MD.Art && artRaw) ? MD.Art.url(artRaw) : artRaw;
    const rarity = def ? def.rarity : 'common';
    const type = def ? def.type : 'creature';
    let lv = opt.lv || 1;
    let L;
    if (def) L = def.lv[lv - 1];
    else if (opt.token) L = opt.token;
    else L = t;
    L = L || {};
    const el = document.createElement('div');
    el.className = 'card attr-' + attr + ' r-' + rarity + ' rarity-' + rarity + ' lv-' + lv + ' ' + (opt.cls || '') +
      (type === 'spell' ? ' is-spell' : '') +
      ((rarity === 'epic' || rarity === 'legend' || rarity === 'hero' || rarity === 'primordial' || rarity === 'boss' || rarity === 'mythic') ? ' gloss' : '');
    if (def && def.storyOnly) el.classList.add('story-only');
    if (def && def.forgeOnly) el.classList.add('forge-only-card');
    if (isMasked) { el.classList.add('card-hidden-mask'); el.dataset.hiddenMask = '1'; }
    if (opt.w != null) el.style.setProperty('--w', typeof opt.w === 'number' ? opt.w + 'px' : opt.w);
    el.dataset.id = id;
    if (opt.dataset) Object.keys(opt.dataset).forEach(k => { el.dataset[k] = opt.dataset[k]; });

    const rar = MD.RARITY[rarity] || MD.RARITY.common;
    const isPrim = rarity === 'primordial';
    const isBoss = rarity === 'boss';
    const isMythic = rarity === 'mythic';
    const stars = (isPrim || isBoss || isMythic) ? 6 : rar.stars;
    let starsHtml = '';
    if (isBoss) starsHtml += '<i class="boss-crown" aria-hidden="true">👑</i>';
    if (isMythic) starsHtml += '<i class="myth-crown" aria-hidden="true">✦</i>';
    for (let i = 0; i < stars; i++) starsHtml += '<i class="star"></i>';
    const starsTitle = isMythic ? '✦ 초월 6★ — 출석 한정' : (isBoss ? '👑 보스 6★' : (isPrim ? '✦ 태초' : (rar.name + ' ' + rar.stars + '★')));

    /* v24: 주문 카드 분류(spellCat) · 발동 방식(castMode) 배지 — 도감·덱 빌더·전투 손패 공통 */
    const castBadges = (def && type === 'spell' && !isMasked && (def.spellCat || def.castMode))
      ? `<div class="cast-badges" title="${UI.esc((def.spellCat || '마법') + ' · ' + (def.castMode || '지정') + ' 발동')}"><span class="cb-cat">${UI.esc(def.spellCat || '마법')}</span><span class="cb-mode">${UI.esc(def.castMode || '지정')}</span></div>` : '';
    const hasCost = L.cost != null && !isMasked;
    const costN = hasCost ? (L.cost | 0) : 0;
    const costHtml = isMasked ? '<span class="cost-num">?</span>'
      : (hasCost
      ? `<span class="cost-num">${costN}</span><span class="${UI.costRowCls(costN)}">${UI.costIcons(attr, costN)}</span>`
      : '');

    let stats;
    if (isMasked) {
      stats = `<div class="card-stats hidden-stats"><div class="stat-badge atk" title="???"><small>⚔</small>?</div><div class="stat-badge def" title="???"><small>🛡</small>?</div><div class="stat-badge hp" title="???"><small>♥</small>?</div></div>`;
    } else if (type === 'creature') {
      const defV = L.def || 0;
      stats = `<div class="card-stats">` +
        `<div class="stat-badge atk" title="공격력"><small>⚔</small>${L.atk}</div>` +
        `<div class="stat-badge def${defV > 0 ? '' : ' zero'}" title="방어력 (받는 피해 감소)"><small>🛡</small>${defV}</div>` +
        `<div class="stat-badge hp" title="체력"><small>♥</small>${L.hp}</div>` +
        `</div>`;
    } else {
      const cats = (def && def.spellCats) || [];
      stats = `<div class="card-stats spell-cats">` + cats.map(c => `<span class="sc-chip">${UI.esc(c)}</span>`).join('') + `</div>`;
    }

    // tooltip keyword dots for small cards
    let kwDots = '';
    if (!isMasked && def && type === 'creature' && (L.kw || []).length) {
      kwDots = `<div class="kw-dots">` + MD.keywordList(L.kw).map(k => `<span class="kw-dot">${UI.esc(k)}</span>`).join('') + `</div>`;
    }
    const textHtml = isMasked ? `<div class="ct-txt hidden-txt">??? — 정체를 알 수 없는 숨은 카드</div>`
      : (opt.noText ? '' : `<div class="ct-txt">${UI.esc(L.text || '—')}</div>${kwDots}`);
    el.innerHTML =
      `<div class="card-frame"><div class="card-inner">` +
        `<div class="card-crest"></div>` +
        `<div class="cost-gem${hasCost ? '' : ' no-cost'}${opt.unaff ? ' unaff' : ''}">${costHtml}</div>` +
        `<div class="lv-badge" title="Lv.${lv}"><span class="lv-s">Lv.</span><b class="lv-n">${lv}</b></div>` +
        castBadges +
        `<div class="name-ribbon"><i class="rb-tail l"></i><i class="rb-tail r"></i><div class="rb-band"><span class="rb-name">${UI.esc(name)}</span></div></div>` +
        `<div class="card-art${isMasked ? ' silhouette' : ''}"><img src="${art}" alt="${UI.esc(name)}" draggable="false"></div>` +
        `<div class="rarity-stars" title="${starsTitle}">${starsHtml}</div>` +
        stats +
        `<div class="card-text">${textHtml}</div>` +
      `</div></div>` +
      (isPrim ? `<div class="prim-badge">✦ 태초 ✦</div>` : '') +
      (isBoss ? `<div class="boss-badge">👑 보스 👑</div>` : '') +
      ((def && def.attendanceOnly) ? `<div class="myth-badge">📅 출석 한정 📅</div>` : '') +
      ((def && def.forgeOnly) ? `<div class="forge-only-seal" data-forge-kind="${UI.esc(def.forgeKind || '')}">⚗️ 공방 전용</div>` : '') +
      `<div class="fc tl"></div><div class="fc tr"></div><div class="fc bl"></div><div class="fc br"></div>` +
      `<div class="foil"></div>`;
    if (opt.cls && opt.cls.indexOf('selected') >= 0) el.classList.add('selected');
    return el;
  };

  // 3D tilt + foil shimmer for gloss cards
  UI.bindTilt = function (root) {
    (root || document).querySelectorAll('.card.gloss').forEach(card => {
      if (card._tiltBound) return; card._tiltBound = true;
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        card.classList.add('tilting');
        card.style.transform = `perspective(700px) rotateY(${(px - .5) * 16}deg) rotateX(${(.5 - py) * 16}deg) translateY(-4px) scale(1.04)`;
        card.style.setProperty('--fx', (px * 100) + '%');
        card.style.setProperty('--fy', (py * 100) + '%');
      });
      card.addEventListener('pointerleave', () => {
        card.classList.remove('tilting');
        card.style.transform = '';
      });
    });
  };

  /* ---------- 부스터 팩 래퍼 (CSS) ---------- */
  UI.packWrap = function (pack, cls) {
    let rgb = '';
    if (pack.attr) {
      const c = MD.ATTRS[pack.attr];
      const n = parseInt(c.color.slice(1), 16);
      rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].join(',');
    }
    const tier = pack.tier || 'normal';
    return `<div class="pack-wrap tier-${tier} ${cls || ''}" ${rgb ? 'style="--prgb:' + rgb + '"' : ''}>
      <div class="pw-crimp"></div>
      <div class="pw-emblem" style="background-image:url('${MD.Art.url('assets/bg/emblem.webp')}')"></div>
      <div class="pw-label">${UI.esc(pack.name)}</div>
      <div class="pw-sub">${pack.count} CARDS</div>
      <div class="pw-crimp bot"></div>
    </div>`;
  };

  /* ---------- 카드 상세 팝업 (v12: Lv 탭 전환 + 큰 카드 1장 확대) ---------- */
  UI.showCardDetail = function (id, opt) {
    opt = opt || {};
    const def = MD.CARD[id];
    if (!def) return;
    const Core = MD.Core;
    /* v23: 숨은 보상 한정 카드 — 미보유 일반 유저에게는 정체·일러스트·능력치를 모두 ??? 로 가린 상세 */
    if (Core && Core.isCardMasked && Core.isCardMasked(id, def) && !opt.unmask) {
      const packOv0 = document.getElementById('pack-overlay');
      const abovePack0 = opt.abovePack != null ? !!opt.abovePack : !!(packOv0 && packOv0.classList.contains('show'));
      const maskedBig = UI.cardEl(id, { lv: 1, w: 'clamp(210px, 60vw, 270px)', cls: 'detail-big-card' }).outerHTML;
      UI.modal(`<h3>??? <span class="chip boss-excl">👑 숨은 한정 카드</span></h3>` +
        `<div class="detail-zoom"><div class="detail-stage" id="detail-stage" data-lv="1">${maskedBig}</div></div>` +
        `<div class="detail-info"><div class="detail-name">??? <span class="chip boss-excl sm">👑 숨은 한정 카드</span></div>` +
        `<div class="detail-lore">아직 정체를 알 수 없는 숨은 카드입니다. 어딘가의 최고 난이도 보스를 격파하면 그 모습을 드러냅니다.</div>` +
        `<div class="detail-meta"><span class="chip">보유 0장</span><span class="chip">???</span></div></div>` +
        `<div class="modal-actions"><button class="btn ghost" data-mask-close="1">닫기</button></div>`,
        { cls: 'card-detail card-hidden-detail', abovePack: abovePack0, onMount: (m) => { const b = m.querySelector('[data-mask-close]'); if (b) b.onclick = () => UI.closeModal(); } });
      return;
    }
    const own = Core.ownCount(id);
    const startLv = Math.max(1, Math.min(3, opt.curLv || 1));
    const bigW = 'clamp(210px, 60vw, 270px)';
    const lvRows = [1, 2, 3].map(lv => {
      const L = def.lv[lv - 1];
      const stat = def.type === 'creature' ? `${L.atk} / ${L.def || 0} / ${L.hp}` : '주문';
      return `<tr class="lv${lv}${lv === startLv ? ' cur-lv' : ''}" data-row-lv="${lv}">
        <td class="badge-${['I', 'II', 'III'][lv - 1]}">Lv.${lv}</td>
        <td>${L.cost}${def.attr}</td>
        <td>${stat}</td>
        <td class="tl">${UI.esc(L.text || '—')}</td>
      </tr>`;
    }).join('');
    const lvTabs = [1, 2, 3].map(lv =>
      `<button type="button" class="lv-tab${lv === startLv ? ' active' : ''}" data-lv="${lv}" role="tab" aria-selected="${lv === startLv}" aria-controls="detail-stage">Lv.${lv}</button>`
    ).join('');
    const bigCardHtml = UI.cardEl(id, { lv: startLv, w: bigW, cls: 'detail-big-card' }).outerHTML;
    // keyword legend
    const kws = [];
    def.lv.forEach(L => (L.kw || []).forEach(k => { const n = k.split(':')[0]; if (!kws.includes(n)) kws.push(n); }));
    const kwLegend = kws.map(k => {
      const info = MD.KW_INFO[k];
      return `<span class="kw" title="${UI.esc(info ? info.desc : '')}"><b>${UI.esc(info ? info.name : k)}</b> · ${UI.esc(info ? info.desc : '')}</span>`;
    }).join('');
    const cats = def.type === 'spell' ? `<div class="detail-meta">${def.spellCat ? `<span class="chip cast-cat-chip">${UI.esc(def.spellCat)}</span><span class="chip cast-mode-chip">${UI.esc(def.castMode || '지정')} 발동</span>` : ''}${(def.spellCats || []).map(c => `<span class="chip gold">${UI.esc(c)} 주문</span>`).join('')}</div>` : '';
    const rar = MD.RARITY[def.rarity];
    const exclStage = def.storyOnly && MD.bossCardStage ? MD.bossCardStage(id) : null;
    const forgeKindLbl = def.forgeKind === 'evolve' ? '진화 전용' : '합성 전용';
    let forgeSrc = null;
    if (def.forgeOnly && def.forgeKind === 'evolve') {
      forgeSrc = (MD.CARDS || []).find(c => c && c.evolveTo === id) || null;
    }
    const forgeRate = (MD.Core && MD.Core.forgeSuccessRate) ? MD.Core.forgeSuccessRate(id) : (rar.tierRate || 35);
    /* v59: 진화 재료 장수(같은 속성 N장) · 고등급 2장 전소 안내 */
    const forgeMatNeed = (MD.Core && MD.Core.forgeEvolveMatCount) ? MD.Core.forgeEvolveMatCount(id) : 3;
    const forgeHigh = (MD.Core && MD.Core.forgeIsHighTier) ? MD.Core.forgeIsHighTier(id) : false;
    const forgeExclBox = def.forgeOnly ? `<div class="detail-excl-box forge-excl-box" data-forge-kind="${UI.esc(def.forgeKind || '')}">` +
      `<span class="forge-only-badge">⚗️ 공방 전용 · ${forgeKindLbl}</span>` +
      (def.forgeKind === 'evolve'
        ? `<b class="dex-main">획득처: ⚗️ 합성·진화 공방 — 영구 진화${forgeSrc ? ` · 원본 ${UI.esc(forgeSrc.name)} Lv.${forgeSrc.evolveOnHeroLevel} 각성` : ''} (💰${((MD.Core && MD.Core.forgeEvolveCost) ? MD.Core.forgeEvolveCost(forgeSrc ? forgeSrc.id : id) : 600).toLocaleString()}G · 성공 ${forgeRate}% · 같은 속성 재료 ${forgeMatNeed}장)</b>` +
          `<span class="dex-note">보석 뽑기 · 부스터 팩 · 상점 · 카드 조합소 · 아레나 드래프트 · 거래소 · 전투 중 각성에서는 획득·등장할 수 없습니다. <b>공방에서 원본 카드를 영구 진화</b>해야만 얻을 수 있는 전용 카드! 같은 속성 재료 ${forgeMatNeed}장이 추가로 소모되며, 실패 시 ${forgeHigh ? '원본 1장과 재료 모두 소모' : '재료만 소모되고 원본은 보존'}됩니다.</span>`
        : `<b class="dex-main">획득처: ⚗️ 합성·진화 공방 — 영구 합성 (💰${(MD.Core && MD.Core.FORGE_FUSE_COST ? MD.Core.FORGE_FUSE_COST : 200).toLocaleString()}G · 성공 ${forgeRate}%)</b>` +
          `<span class="dex-note">보석 뽑기 · 부스터 팩 · 상점 · 카드 조합소 · 아레나 드래프트 · 거래소 · 전투 중 융합에서는 획득·등장할 수 없습니다. <b>공방에서 재료 카드 2장을 영구 합성</b>해야만 얻을 수 있는 전용 카드!${forgeHigh ? ' <b>🔥 실패 시 재료 2장 모두 소멸!</b>' : ''}</span>`) +
      `</div>` : '';
    const exclBox = forgeExclBox || (def.attendanceOnly ? `<div class="detail-excl-box att-excl-box">` +
      `<span class="att-badge">📅 출석 한정</span>` +
      `<b class="dex-main">획득처: 31일 출석 보상 최종일 — 31일차 확정 지급</b>` +
      `<span class="dex-note">팩 · 카드 조합소 · 아레나 드래프트 · 거래소에서는 획득할 수 없습니다. 매일 1회(한국 시간 자정 기준) 출석하여 <b>31일</b>을 채우면 반드시 얻을 수 있습니다.</span>` +
      `</div>` : (def.storyOnly ? `<div class="detail-excl-box">` +
      `<span class="boss-excl-badge">👑 보스 한정</span>` +
      `<b class="dex-main">획득처: 스토리 ${exclStage ? exclStage.no : def.bossStage}장 「${UI.esc(exclStage ? exclStage.title : '')}」${exclStage ? ' — ' + UI.esc(exclStage.bossName) : ''} 🔥 최고 난이도 클리어</b>` +
      `<span class="dex-note">팩 · 카드 조합소 · 아레나 드래프트 · 거래소에서는 획득할 수 없습니다. 오직 해당 스토리 보스를 <b>🔥 최고 난이도</b>로 격파해야만 얻을 수 있는 한정 카드!</span>` +
      `</div>` : ''));
    const bossTitleTag = def.rarity === 'mythic' ? '✦ 초월 ✦' : (def.rarity === 'boss' ? '👑 보스 👑' : (def.rarity === 'primordial' ? '✦ 태초 ✦' : '★'.repeat(rar.stars) + ' ' + UI.esc(rar.name)));
    const actions = (opt.actions || []).map((a, i) => `<button class="btn ${a.cls || ''}" data-act="${i}">${UI.esc(a.label)}</button>`).join('');
    const html =
      `<h3>${UI.esc(def.name)} <span style="font-family:var(--f-num);font-size:15px;color:${rar.color}">${bossTitleTag}</span></h3>` +
      `<div class="detail-zoom">` +
        `<div class="lv-tabs" role="tablist" aria-label="카드 레벨 선택">${lvTabs}</div>` +
        `<div class="detail-stage" id="detail-stage" data-lv="${startLv}">${bigCardHtml}</div>` +
        `<div class="detail-lv-note" id="detail-lv-note">지금 보는 레벨: <b>Lv.${startLv}</b></div>` +
      `</div>` +
      `<div class="detail-info">` +
        `<div class="detail-name">${UI.esc(def.name)} <span class="chip attr-${def.attr}">${MD.ATTRS[def.attr].name}${def.attr}</span> <span class="chip">${def.type === 'creature' ? '크리처' : '주문'}</span>` +
          (def.attendanceOnly ? ` <span class="att-badge sm">📅 출석 한정</span>` : '') +
          (def.storyOnly ? ` <span class="boss-excl-badge sm">👑 보스 한정</span>` : '') +
          (def.forgeOnly ? ` <span class="forge-only-badge sm" data-forge-kind="${UI.esc(def.forgeKind || '')}">⚗️ 공방 전용 · ${forgeKindLbl}</span>` : '') + `</div>` +
        cats +
        exclBox +
        `<div class="detail-lore">${UI.esc(def.lore)}</div>` +
        `<div class="detail-meta">` +
          `<span class="chip gold">💰 기준가 ${Core.cardValue(id).toLocaleString()} G</span>` +
          `<span class="chip">보유 ${own}장</span>` +
          (def.type === 'creature' ? `<span class="chip">속성 ${MD.ATTRS[def.attr].name}</span>` : '') +
        `</div>` +
        (kwLegend ? `<div class="kw-legend">${kwLegend}</div>` : '') +
      `</div>` +
      `<table class="lv-table"><thead><tr><th>레벨</th><th>비용</th><th>${def.type === 'creature' ? '공격 / 방어 / 체력' : '분류'}</th><th>효과</th></tr></thead><tbody>${lvRows}</tbody></table>` +
      (def.type === 'creature' ? `<div style="font-size:11px;color:var(--dim);margin-top:6px">공격력 ⚔(중앙 사각 배지) · 방어력 🛡(좌측 방패, 모든 받는 피해 감소) · 체력 ♥(우측 빨간 구슬) · 비용은 상단 속성 코스트 아이콘. Lv.1→2→3은 영웅 레벨업으로 강화됩니다.</div>` : '') +
      `<div class="modal-actions">${actions}<button class="btn ghost" data-act="close">닫기</button></div>`;
    /* 팩 개봉 결과 위에서 열리면(z250) 상세 모달을 그 위(z260)로 올린다 — 닫아도 팩 결과는 그대로 유지 */
    const packOv = document.getElementById('pack-overlay');
    const abovePack = opt.abovePack != null ? !!opt.abovePack : !!(packOv && packOv.classList.contains('show'));
    UI.modal(html, { cls: 'card-detail', abovePack: abovePack, onMount: (m) => {
      m.dataset.curLv = startLv;
      const stage = m.querySelector('#detail-stage');
      const note = m.querySelector('#detail-lv-note');
      const setLv = (lv) => {
        lv = Math.max(1, Math.min(3, lv | 0));
        const fresh = UI.cardEl(id, { lv: lv, w: bigW, cls: 'detail-big-card swap' });
        stage.innerHTML = ''; stage.appendChild(fresh);
        stage.dataset.lv = lv; m.dataset.curLv = lv;
        UI.bindTilt(stage);
        m.querySelectorAll('.lv-tab').forEach(t => {
          const on = (+t.dataset.lv) === lv;
          t.classList.toggle('active', on);
          t.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        m.querySelectorAll('.lv-table tbody tr').forEach(tr => {
          tr.classList.toggle('cur-lv', (+tr.dataset.rowLv) === lv);
        });
        if (note) note.innerHTML = '지금 보는 레벨: <b>Lv.' + lv + '</b>';
      };
      UI.bindTilt(stage);
      m.querySelectorAll('.lv-tab').forEach(t => { t.onclick = () => setLv(+t.dataset.lv); });
      m.querySelectorAll('[data-act]').forEach(b => {
        b.onclick = () => {
          if (b.dataset.act === 'close') { UI.closeModal(); return; }
          const a = opt.actions[+b.dataset.act]; if (a && a.onClick) a.onClick();
        };
      });
    } });
  };
})(window.MD);
