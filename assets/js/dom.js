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
  /* v93: 🏆 내 덱 도전 4종 모드 전용(endgameOnly) 라벨·획득처 */
  const ENDGAME_MODE_LABEL = { tower: '🗼 무한의 탑 전용', expedition: '⚔️ 원정 전용', raid: '👹 거대 보스 전용', challenge: '🏆 제약 챌린지 전용' };
  const ENDGAME_MODE_HOW = {
    tower: '무한의 탑 15층 클리어 마일스톤 보상 (이미 15층을 달성했다면 탑 화면에서 소급 수령)',
    expedition: '에린 로그라이크 원정 10/10전 첫 완주 보상 (재완주 시 이미 보유면 💎 +100)',
    raid: '주간 거대 보스 400딜 격파 보상 (주간 1회 수령 · 재수령 시 이미 보유면 💎 +100)',
    challenge: '주간 제약 챌린지 3/3 상급 완주 보상 (주간 1회 수령 · 재수령 시 이미 보유면 💎 +100)'
  };
  function endgameModeLabel(mode) { return ENDGAME_MODE_LABEL[mode] || '🏆 모드 전용'; }
  function endgameModeHow(mode) { return ENDGAME_MODE_HOW[mode] || '내 덱 도전 모드 보상'; }

  UI.cardEl = function (id, opt) {
    opt = opt || {};
    /* v95: 변종 ID는 MD.resolveCardDef 로 해석(Proxy 미지원 환경에서도 변종 카드 일러스트·능력치 정상 표시) */
    const def = (MD.resolveCardDef ? MD.resolveCardDef(id) : null) || MD.CARD[id];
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
    /* v63: 🧬 변종 카드 배지 — 표시 레벨은 영웅 레벨 ±1 (표시만 1~4로 클램프) */
    const vtag = (def && def.variant) ? def.variant : null;
    const vKind = vtag ? (def.variantKind || (MD.variantKind ? MD.variantKind(vtag) : null)) : null;
    const vShift = vtag === '+1' ? 1 : (vtag === '-1' ? -1 : 0);
    const vBlocked = (vtag === '-1' && lv <= 1);
    const shownLv = Math.max(1, Math.min(4, lv + vShift));
    const el = document.createElement('div');
    el.className = 'card attr-' + attr + ' r-' + rarity + ' rarity-' + rarity + ' lv-' + shownLv + ' ' + (opt.cls || '') +
      (type === 'spell' ? ' is-spell' : '') +
      ((rarity === 'epic' || rarity === 'legend' || rarity === 'hero' || rarity === 'primordial' || rarity === 'boss' || rarity === 'mythic') ? ' gloss' : '');
    if (def && def.storyOnly) el.classList.add('story-only');
    if (def && def.forgeOnly) el.classList.add('forge-only-card');
    if (def && def.eventOnly) el.classList.add(def.id === 'l_newyear_dawn' ? 'newyear-event-card' : 'xmas-event-card');   /* v66: 🎄 2026 크리스마스 이벤트 한정 · v77: 🌅 2027 신년 이벤트 한정 */
    if (def && def.arenaOnly) el.classList.add('arena-only-card');   /* v71/v105: 🏆 아레나 주간 랭킹 1~3위 한정 */
    if (def && def.endgameOnly) el.classList.add('endgame-only-card');   /* v93: 🏆 내 덱 도전 4종 모드 전용 */
    if (vtag) { el.classList.add('has-variant', 'v-' + (vKind || 'attr')); el.dataset.variant = vtag; }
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
        `<div class="lv-badge${vtag ? ' variant-lv' : ''}${vBlocked ? ' variant-blocked' : ''}" title="${vtag ? ('영웅 Lv.' + lv + ' 기준 — ' + UI.esc(MD.variantTagTitle(vtag))) : ('Lv.' + lv)}"><span class="lv-s">Lv.</span><b class="lv-n">${shownLv}</b></div>` +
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
      ((def && def.eventOnly) ? (def.id === 'l_newyear_dawn' ? `<div class="xmas-event-seal newyear-event-seal">🌅 2027 신년 이벤트</div>` : `<div class="xmas-event-seal">🎄 크리스마스 이벤트</div>`) : '') +
      ((def && def.arenaOnly) ? `<div class="arena-only-seal">🏆 아레나 한정</div>` : '') +
      ((def && def.endgameOnly) ? `<div class="endgame-only-seal" data-endgame-mode="${UI.esc(def.endgameOnly)}">${UI.esc(endgameModeLabel(def.endgameOnly))}</div>` : '') +
      (vtag ? `<div class="variant-badge vb-${vKind}${vBlocked ? ' blocked' : ''}" title="${UI.esc(MD.variantTagTitle ? MD.variantTagTitle(vtag) : ('변종 ' + vtag))}">${vKind === 'attr' ? `<i class="vb-dot" style="background:${(MD.ATTRS[vtag] || {}).color || '#fff'}"></i>${UI.esc(MD.ATTRS[vtag] ? MD.ATTRS[vtag].name : vtag)}<small>${UI.esc(vtag)}</small>` : ('🧬 ' + UI.esc(vtag === '+1' ? '+1' : '−1'))}</div>` : '') +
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

  /* ---------- v63: 🧬 카드 상세 — 원작 변종 안내/제작/전환 UI ---------- */
  UI.variantBoxHTML = function (id, baseId, curTag) {
    const Core = MD.Core;
    if (!Core || !MD.variantTagText) return '';
    const base = MD.CARD[baseId]; if (!base) return '';
    const ownBase = Core.hasCard(baseId);
    const gold = Math.max(0, Number(Core.wallet && Core.wallet.gold) || 0);
    const tags = ['+1', '-1'].concat(MD.VARIANT_ATTRS.filter(function (a) { return a !== base.attr; }));
    const rows = tags.map(function (tag) {
      const vid = MD.variantId(baseId, tag);
      const owned = Core.hasVariant ? Core.hasVariant(vid) : false;
      const kind = MD.variantKind(tag);
      const sh = (MD.VARIANT_SHOP || {})[kind] || {};
      const cost = (Core.variantCreateCost ? Core.variantCreateCost(tag) : 0);
      const can = !owned && ownBase && gold >= cost;
      let desc = sh.desc || '';
      if (tag === '+1') desc = '영웅 Lv.1→Lv.2 · Lv.2→Lv.3 · Lv.3→Lv.4(능력치·효과·비용 강화)로 발동 · 발동 시 영웅 EXP -1 (영웅 Lv.3 만렙은 EXP 면제)';
      else if (tag === '-1') desc = '영웅 Lv.2→Lv.1 · Lv.3→Lv.2 능력치로 발동 · 영웅 Lv.1에서는 발동 불가';
      else if (MD.ATTRS[tag]) desc = '기본 카드 1장을 소모해 속성 변환 · 골드 ' + cost + ' G · 발동 속성(자원)을 ' + MD.ATTRS[tag].name + '(' + tag + ')로 변경 · 능력치·효과 유지 (같은 카드 남지 않음)';
      return `<div class="vb-row${owned ? ' owned' : ''}${curTag === tag ? ' current' : ''}" data-variant-row="${UI.esc(vid)}" data-variant-tag="${UI.esc(tag)}">
        <div class="vb-thumb">${owned ? UI.cardEl(vid, { lv: 1, w: '42px', noText: true }).outerHTML : `<span class="vb-empty">${kind === 'attr' ? `<i class="vb-dot" style="background:${(MD.ATTRS[tag] || {}).color || '#fff'}"></i>` : '🧬'}</span>`}</div>
        <div class="vb-info">
          <b>${UI.esc(sh.label || (MD.variantTagText(tag) + ' 변종'))} <span class="variant-badge vb-${UI.esc(kind)}">${kind === 'attr' ? UI.esc(MD.variantTagText(tag)) : UI.esc(tag === '+1' ? '+1' : '−1')}</span>${owned ? ' <span class="vb-owned">보유</span>' : ''}</b>
          <span>${UI.esc(desc)}</span>
          <span class="vb-state">${owned ? '보유 중 — 카드 목록·덱에서 바로 사용할 수 있습니다' : (ownBase ? (kind === 'attr' ? ('💰 ' + cost.toLocaleString() + ' G로 변환 · 기본 카드 1장 소모 (보유 기본 ' + (Core.ownCount ? Core.ownCount(baseId) : 0) + '장 → ' + Math.max(0, (Core.ownCount ? Core.ownCount(baseId) : 0) - 1) + '장)') : ('💰 ' + cost.toLocaleString() + ' G로 제작')) : '기본 카드 미보유 — 먼저 기본 카드를 획득하세요')}</span>
        </div>
        <div class="vb-act">${owned ? `<button type="button" class="btn ghost sm" data-var-open="${UI.esc(vid)}">보기</button>` : `<button type="button" class="btn sm${can ? '' : ' dis'}" data-var-create="${UI.esc(vid)}" data-var-base="${UI.esc(baseId)}" data-var-tag="${UI.esc(tag)}"${can ? '' : ' disabled'}>${kind === 'attr' ? '변환' : '제작'}</button>`}</div>
      </div>`;
    }).join('');
    return `<div class="variant-box" id="orig-cd-variant" data-card="${UI.esc(id)}" data-base="${UI.esc(baseId)}">
      <div class="vb-head"><span>🧬 원작 변종</span><span class="vb-sub">변종 1장당 시작 HP -1 · 레벨업 회복 -2%p (최소 +10%)</span></div>
      <div class="vb-rule"><b>-1 변종</b> 영웅 레벨 -1 능력치 (Lv.1 발동 불가) · <b>+1 변종</b> 영웅 레벨 +1 능력치 · 발동 시 EXP -1 (Lv.3 만렙은 면제) · <b>속성 변종</b> 기본 카드 1장을 소모해 속성 변환 (같은 카드가 남지 않음)</div>
      <div class="vb-list">${rows}</div>
    </div>`;
  };
  UI.bindVariantBox = function (m) {
    const Core = MD.Core;
    if (!m || !Core || !Core.createVariant) return;
    m.querySelectorAll('[data-var-create]').forEach(function (b) {
      b.onclick = function () {
        if (b.disabled) return;
        const baseId = b.dataset.varBase, tag = b.dataset.varTag;
        const r = Core.createVariant(baseId, tag);
        if (!r.ok) {
          if (r.error === 'gold') UI.toast('골드가 부족합니다 — ' + (r.need || 0).toLocaleString() + ' G 필요 (보유 ' + (r.have || 0).toLocaleString() + ' G)', 2600);
          else if (r.error === 'owned') UI.toast('이미 보유 중인 변종입니다');
          else if (r.error === 'no_base') UI.toast('기본 카드를 먼저 보유해야 변종을 만들 수 있습니다');
          else UI.toast('변종을 만들 수 없습니다');
          return;
        }
        try { if (MD.Audio && MD.Audio.reveal) MD.Audio.reveal('rare'); } catch (e) { }
        if (MD.variantKind(tag) === 'attr') {
          UI.toast('🔄 속성 변환 완료! 기본 카드 1장이 ' + MD.variantTagText(tag) + ' 변종으로 바뀌었습니다' + (r.replacedDecks ? ' (덱 ' + r.replacedDecks + '곳 자동 교체)' : ''), 2800);
        } else {
          UI.toast('🧬 변종 제작 완료! ' + (MD.CARD[r.vid] || {}).name + ' (' + MD.variantTagText(tag) + ' 변종) — 덱에서 사용할 수 있습니다', 2800);
        }
        UI.showCardDetail(r.vid, { curLv: 1 });
      };
    });
    m.querySelectorAll('[data-var-open]').forEach(function (b) {
      b.onclick = function () { UI.showCardDetail(b.dataset.varOpen, { curLv: 1 }); };
    });
  };

  /* ---------- 카드 상세 팝업 (v12: Lv 탭 전환 + 큰 카드 1장 확대) ---------- */
  UI.showCardDetail = function (id, opt) {
    opt = opt || {};
    const def = (MD.resolveCardDef ? MD.resolveCardDef(id) : null) || MD.CARD[id];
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
    /* v63: 🧬 변종 카드 상세 — 큰 카드는 영웅 레벨 기준 변종 능력치 */
    /* v64: +1/−1 변종 레벨 표는 영웅 Lv.별 실제 변종 레벨(→ Lv.3 · → Lv.4)과 그 능력치·효과를 그대로 보여 준다 */
    const vSp = MD.splitVariantId ? MD.splitVariantId(id) : { baseId: id, tag: null };
    const isVar = !!vSp.tag;
    const isVarShift = isVar && (vSp.tag === '+1' || vSp.tag === '-1');
    const baseDef = isVar ? (MD.CARD[vSp.baseId] || def) : def;
    const lvRows = [1, 2, 3].map(lv => {
      const L = isVarShift ? def.lv[lv - 1] : baseDef.lv[lv - 1];
      const effLv = MD.cardEffectiveLevel ? MD.cardEffectiveLevel(id, lv) : lv;
      const stat = baseDef.type === 'creature' ? `${L.atk} / ${L.def || 0} / ${L.hp}` : '주문';
      const lvLbl = isVarShift ? (effLv < 1 ? ('영웅 Lv.' + lv + ' → 발동 불가') : ('영웅 Lv.' + lv + ' → Lv.' + effLv)) : ('Lv.' + lv);
      return `<tr class="lv${lv}${lv === startLv ? ' cur-lv' : ''}" data-row-lv="${lv}">
        <td class="badge-${['I', 'II', 'III'][lv - 1]} lv-row-lbl">${lvLbl}</td>
        <td>${L.cost}${baseDef.attr}</td>
        <td>${stat}</td>
        <td class="tl">${UI.esc(L.text || '—')}</td>
      </tr>`;
    }).join('');
    const lvTabs = [1, 2, 3].map(lv =>
      `<button type="button" class="lv-tab${lv === startLv ? ' active' : ''}" data-lv="${lv}" role="tab" aria-selected="${lv === startLv}" aria-controls="detail-stage">${isVar ? ('영웅 Lv.' + lv) : ('Lv.' + lv)}</button>`
    ).join('');
    const bigCardHtml = UI.cardEl(id, { lv: startLv, w: bigW, cls: 'detail-big-card' }).outerHTML;
    // keyword legend
    const kws = [];
    baseDef.lv.forEach(L => (L.kw || []).forEach(k => { const n = k.split(':')[0]; if (!kws.includes(n)) kws.push(n); }));
    const kwLegend = kws.map(k => {
      const info = MD.KW_INFO[k];
      return `<span class="kw" title="${UI.esc(info ? info.desc : '')}"><b>${UI.esc(info ? info.name : k)}</b> · ${UI.esc(info ? info.desc : '')}</span>`;
    }).join('');
    /* v65: 원소 상성 · 시간 돌리기 칩 — 카드 상세에서 상성 대상과 효과를 한눈에 */
    const elemAff = (def.elem && MD.TAG_MAP && MD.TAG_MAP.elem_affinity) ? MD.TAG_MAP.elem_affinity[def.elem] : null;
    const elemChip = elemAff ? `<span class="chip elem-chip elem-${UI.esc(def.elem)}" data-elem="${UI.esc(def.elem)}">${elemAff.icon || '✦'} ${UI.esc(elemAff.elemName || def.elem)} 원소 · ${UI.esc(elemAff.target || '')} ${UI.esc(elemAff.label)}</span>` : '';
    const cats = def.type === 'spell' ? `<div class="detail-meta">${def.spellCat ? `<span class="chip cast-cat-chip">${UI.esc(def.spellCat)}</span><span class="chip cast-mode-chip">${UI.esc(def.castMode || '지정')} 발동</span>` : ''}${(def.spellCats || []).map(c => `<span class="chip gold">${UI.esc(c)} 주문</span>`).join('')}${elemChip}</div>` : (elemChip ? `<div class="detail-meta">${elemChip}</div>` : '');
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
    /* v66: 🎄 2026 크리스마스 이벤트 한정 — 획득처 안내 (v77: 「새해의 여명」은 신년 이벤트 문구로 분리) */
    const isNewyearDef = !!(def.eventOnly && def.id === 'l_newyear_dawn');
    const newyearExclBox = isNewyearDef ? `<div class="detail-excl-box newyear-excl-box">` +
      `<span class="newyear-badge">🌅 2027 신년 이벤트</span>` +
      `<b class="dex-main">획득처: 🌅 2027 신년 이벤트 — 로비 이벤트 배너에서 1장 확정 지급</b>` +
      `<span class="dex-note">팩 뽑기 · 카드 조합소 · 아레나 드래프트 · 거래소 · 일일 미션 보상 등에서는 등장하지 않는 이벤트 한정 카드입니다. 도감 · 덱 편성 · 전투 · 변종(+1/-1/속성) 조회는 정상 동작합니다.</span>` +
      `</div>` : '';
    const xmasExclBox = (def.eventOnly && !isNewyearDef) ? `<div class="detail-excl-box xmas-excl-box">` +
      `<span class="xmas-badge">🎄 크리스마스 이벤트</span>` +
      `<b class="dex-main">획득처: 🎄 2026 크리스마스 이벤트 — 로비 이벤트 배너에서 1장 확정 지급</b>` +
      `<span class="dex-note">팩 뽑기 · 카드 조합소 · 아레나 드래프트 · 거래소 · 일일 미션 보상 등에서는 등장하지 않는 이벤트 한정 카드입니다. 도감 · 덱 편성 · 전투 · 변종(+1/-1/속성) 조회는 정상 동작합니다.</span>` +
      `</div>` : '';
    /* v71/v105: 🏆 아레나 주간 서버 전체 랭킹 1~3위 한정 — 획득처 안내 */
    const arenaExclBox = def.arenaOnly ? `<div class="detail-excl-box arena-excl-box">` +
      `<span class="arena-only-badge">🏆 아레나 한정</span>` +
      `<b class="dex-main">획득처: 🏆 주간 아레나 서버 전체 랭킹 1~3위 보상 — 지난주 보상 수령 시 1장 확정 지급</b>` +
      `<span class="dex-note">팩 뽑기 · 카드 조합소 · 렌탈 랜덤덱 · 아레나 드래프트 · 거래소 · 일일 미션 보상 등에서는 등장하지 않는 아레나 한정 카드입니다. 이미 보유 중이면 보석 <b>+30</b>으로 대체 지급됩니다.</span>` +
      `</div>` : '';
    /* v93: 🏆 내 덱 도전 4종 모드 전용 — 획득처 안내 */
    const endgameExclBox = def.endgameOnly ? `<div class="detail-excl-box endgame-excl-box" data-endgame-mode="${UI.esc(def.endgameOnly)}">` +
      `<span class="endgame-only-badge">${UI.esc(endgameModeLabel(def.endgameOnly))}</span>` +
      `<b class="dex-main">획득처: ⚔️ 내 덱 도전 — ${UI.esc(endgameModeHow(def.endgameOnly))}</b>` +
      `<span class="dex-note">팩 뽑기 · 카드 조합소 · 렌탈 랜덤덱 · 아레나 드래프트 · 거래소 · 일일 미션 보상 등에서는 등장하지 않는 모드 전용 신화 카드입니다. 이미 보유 중이면 💎 <b>+100</b>으로 대체 지급됩니다.</span>` +
      `</div>` : '';
    const exclBox = forgeExclBox || xmasExclBox || newyearExclBox || arenaExclBox || endgameExclBox || (def.attendanceOnly ? `<div class="detail-excl-box att-excl-box">` +
      `<span class="att-badge">📅 출석 한정</span>` +
      `<b class="dex-main">획득처: 31일 출석 보상 최종일 — 31일차 확정 지급</b>` +
      `<span class="dex-note">팩 · 카드 조합소 · 아레나 드래프트 · 거래소에서는 획득할 수 없습니다. 매일 1회(한국 시간 자정 기준) 출석하여 <b>31일</b>을 채우면 반드시 얻을 수 있습니다.</span>` +
      `</div>` : (def.storyOnly ? `<div class="detail-excl-box">` +
      `<span class="boss-excl-badge">👑 보스 한정</span>` +
      `<b class="dex-main">획득처: 스토리 ${exclStage ? exclStage.no : def.bossStage}장 「${UI.esc(exclStage ? exclStage.title : '')}」${exclStage ? ' — ' + UI.esc(exclStage.bossName) : ''} 🔥 최고 난이도 클리어</b>` +
      `<span class="dex-note">팩 · 카드 조합소 · 아레나 드래프트 · 거래소에서는 획득할 수 없습니다. 오직 해당 스토리 보스를 <b>🔥 최고 난이도</b>로 격파해야만 얻을 수 있는 한정 카드!</span>` +
      `</div>` : ''));
    const bossTitleTag = def.rarity === 'mythic' ? '✦ 초월 ✦' : (def.rarity === 'boss' ? '👑 보스 👑' : (def.rarity === 'primordial' ? '✦ 태초 ✦' : '★'.repeat(rar.stars) + ' ' + UI.esc(rar.name)));
    const curTagText = isVar ? (MD.variantTagText(vSp.tag) + ' 변종') : '';
    /* v94: 🧬 종족 배지 — 카드 상세 모달에 작은 종족 칩 (12장 단일 종족 패시브 + 속성 조합 안내) */
    const trId = (MD.tribeOf ? MD.tribeOf(id) : null);
    const trDef = (trId && MD.TRIBES) ? MD.TRIBES[trId] : null;
    const tribeChip = trDef ? `<span class="chip tribe-chip" id="orig-cd-tribe" data-tribe="${UI.esc(trId)}" title="${UI.esc('종족: ' + trDef.name + ' — 12장 전원 이 종족이면 「' + trDef.passiveName + '」 발동: ' + trDef.passiveText)}">${trDef.icon} ${UI.esc(trDef.name)}</span>` : '';
    const variantBox = (MD.Core && MD.Core.createVariant) ? UI.variantBoxHTML(id, vSp.baseId || id, isVar ? vSp.tag : null) : '';
    const actions = (opt.actions || []).map((a, i) => `<button class="btn ${a.cls || ''}" data-act="${i}">${UI.esc(a.label)}</button>`).join('');
    const html =
      `<h3>${UI.esc(def.name)}${isVar ? ` <span class="variant-title-chip">🧬 ${UI.esc(curTagText)}</span>` : ''} <span style="font-family:var(--f-num);font-size:15px;color:${rar.color}">${bossTitleTag}</span></h3>` +
      `<div class="detail-zoom">` +
        `<div class="lv-tabs" role="tablist" aria-label="카드 레벨 선택">${lvTabs}</div>` +
        `<div class="detail-stage" id="detail-stage" data-lv="${startLv}">${bigCardHtml}</div>` +
        `<div class="detail-lv-note" id="detail-lv-note">${isVar ? ('영웅 Lv.' + startLv + ' 기준 — <b>Lv.' + (MD.cardEffectiveLevel ? MD.cardEffectiveLevel(id, startLv) : startLv) + '</b> 능력치로 발동') : ('지금 보는 레벨: <b>Lv.' + startLv + '</b>')}</div>` +
      `</div>` +
      `<div class="detail-info">` +
        `<div class="detail-name">${UI.esc(def.name)} ${isVar && MD.ATTRS[vSp.tag] ? `<span class="chip attr-${vSp.tag}">${MD.ATTRS[vSp.tag].name}${vSp.tag}</span>` : `<span class="chip attr-${def.attr}">${MD.ATTRS[def.attr].name}${def.attr}</span>`} <span class="chip">${def.type === 'creature' ? '크리처' : '주문'}</span>` +
          (isVar ? ` <span class="variant-chip vb-${UI.esc(MD.variantKind(vSp.tag))}">🧬 ${UI.esc(curTagText)}</span>` : '') +
          tribeChip +
          (def.attendanceOnly ? ` <span class="att-badge sm">📅 출석 한정</span>` : '') +
          (def.storyOnly ? ` <span class="boss-excl-badge sm">👑 보스 한정</span>` : '') +
          (def.forgeOnly ? ` <span class="forge-only-badge sm" data-forge-kind="${UI.esc(def.forgeKind || '')}">⚗️ 공방 전용 · ${forgeKindLbl}</span>` : '') +
          (def.eventOnly ? (isNewyearDef ? ` <span class="newyear-badge sm">🌅 2027 신년 이벤트</span>` : ` <span class="xmas-badge sm">🎄 크리스마스 이벤트</span>`) : '') +
          (def.arenaOnly ? ` <span class="arena-only-badge sm">🏆 아레나 한정</span>` : '') +
          (def.endgameOnly ? ` <span class="endgame-only-badge sm">${UI.esc(endgameModeLabel(def.endgameOnly))}</span>` : '') +
          (def.timeWarpTo ? ` <span class="chip elem-chip warp-chip">⏳ 시간 돌리기 → ${UI.esc((MD.TOKENS[def.timeWarpTo] || MD.CARD[def.timeWarpTo] || {}).name || '천년용')}</span>` : '') +
          (def.timeAegis ? ` <span class="chip elem-chip warp-chip">⏳ 시간의 가호 — 내 크리처 노화 면역</span>` : '') + `</div>` +
        cats +
        exclBox +
        (isVar ? `<div class="variant-note">🧬 <b>${UI.esc(curTagText)}</b> — ${UI.esc(MD.variantTagTitle(vSp.tag))}. 덱 변종 페널티: 시작 HP -1 · 레벨업 회복 -2%p (변종 1장당)</div>` : '') +
        variantBox +
        `<div class="detail-lore">${UI.esc(def.lore)}</div>` +
        `<div class="detail-meta">` +
          `<span class="chip gold">💰 기준가 ${Core.cardValue(id).toLocaleString()} G</span>` +
          `<span class="chip">보유 ${own}장</span>` +
          (def.type === 'creature' ? `<span class="chip">속성 ${MD.ATTRS[def.attr].name}</span>` : '') +
        `</div>` +
        (kwLegend ? `<div class="kw-legend">${kwLegend}</div>` : '') +
      `</div>` +
      `<table class="lv-table"><thead><tr><th>${isVarShift ? '변종 레벨' : (isVar ? '원본 레벨' : '레벨')}</th><th>비용</th><th>${def.type === 'creature' ? '공격 / 방어 / 체력' : '분류'}</th><th>효과</th></tr></thead><tbody>${lvRows}</tbody></table>` +
      (def.type === 'creature' ? `<div style="font-size:11px;color:var(--dim);margin-top:6px">공격력 ⚔(중앙 사각 배지) · 방어력 🛡(좌측 방패, 모든 받는 피해 감소) · 체력 ♥(우측 빨간 구슬) · 비용은 상단 속성 코스트 아이콘. Lv.1→2→3은 영웅 레벨업으로 강화됩니다.${isVar ? ' (변종 카드는 영웅 레벨에 ±1 이동한 레벨 능력치로 발동하며, +1 변종 Lv.4는 Lv.2→Lv.3 증가폭을 외삽한 능력치·효과 + 비용 +1입니다)' : ''}</div>` : '') +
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
        if (note) note.innerHTML = isVar ? ('영웅 Lv.' + lv + ' 기준 — <b>Lv.' + (MD.cardEffectiveLevel ? MD.cardEffectiveLevel(id, lv) : lv) + '</b> 능력치로 발동') : ('지금 보는 레벨: <b>Lv.' + lv + '</b>');
      };
      UI.bindTilt(stage);
      m.querySelectorAll('.lv-tab').forEach(t => { t.onclick = () => setLv(+t.dataset.lv); });
      m.querySelectorAll('[data-act]').forEach(b => {
        b.onclick = () => {
          if (b.dataset.act === 'close') { UI.closeModal(); return; }
          const a = opt.actions[+b.dataset.act]; if (a && a.onClick) a.onClick();
        };
      });
      try { UI.bindVariantBox(m); } catch (e) { console.error('bindVariantBox', e); }
    } });
  };
})(window.MD);
