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
  UI.modal = function (html, opts) {
    opts = opts || {};
    modalOpts = opts;
    const root = document.getElementById('modal-root');
    root.innerHTML = '<div class="modal ' + (opts.cls || '') + '"><button class="close-x" aria-label="닫기">✕</button>' + html + '</div>';
    root.classList.add('show');
    root.querySelector('.close-x').onclick = () => UI.closeModal();
    root.onclick = (e) => { if (e.target === root && opts.backdropClose !== false) UI.closeModal(); };
    if (opts.onMount) opts.onMount(root.querySelector('.modal'));
    return root.querySelector('.modal');
  };
  UI.closeModal = function () {
    const root = document.getElementById('modal-root');
    root.classList.remove('show'); root.innerHTML = '';
    const cb = modalOpts.onClose; modalOpts = {};
    if (cb) cb();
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
  // opt: { lv, w, cls, token:{atk,hp,def,name,attr,art}, noText, showStats, cur }
  UI.cardEl = function (id, opt) {
    opt = opt || {};
    const def = MD.CARD[id];
    const t = def ? null : MD.TOKENS[id];
    const name = def ? def.name : (opt.token && opt.token.name) || (t ? t.name : id);
    const attr = def ? def.attr : (opt.token && opt.token.attr) || (t ? t.attr : 'G');
    const art = MD.Art ? MD.Art.url(def ? def.art : (opt.token && opt.token.art) || (t ? t.art : '')) : (def ? def.art : (opt.token && opt.token.art) || (t ? t.art : ''));
    const rarity = def ? def.rarity : 'common';
    const type = def ? def.type : 'creature';
    let lv = opt.lv || 1;
    let L;
    if (def) L = def.lv[lv - 1];
    else if (opt.token) L = opt.token;
    else L = t;
    const el = document.createElement('div');
    el.className = 'card attr-' + attr + ' r-' + rarity + ' lv-' + lv + ' ' + (opt.cls || '') +
      ((rarity === 'epic' || rarity === 'legend' || rarity === 'hero' || rarity === 'primordial') ? ' gloss' : '');
    if (opt.w != null) el.style.setProperty('--w', typeof opt.w === 'number' ? opt.w + 'px' : opt.w);
    el.dataset.id = id;
    if (opt.dataset) Object.keys(opt.dataset).forEach(k => { el.dataset[k] = opt.dataset[k]; });

    const stars = MD.RARITY[rarity] ? MD.RARITY[rarity].stars : 1;
    const pips = `<div class="card-pips"><i class="${lv === 1 ? 'on' : ''}">I</i><i class="${lv === 2 ? 'on' : ''}">II</i><i class="${lv === 3 ? 'on' : ''}">III</i></div>`;
    const ribbon = type === 'creature' ? '크리처' : '주문';
    const kwHtml = (def && def.type === 'creature') ? '' : '';
    let stats = '';
    if (type === 'creature') {
      stats = `<div class="card-stats">` +
        `<div class="stat-badge atk" title="공격력"><small>⚔</small>${L.atk}</div>` +
        `<div class="stat-badge def" title="방어력 (받는 피해 감소)" style="background:linear-gradient(180deg,#d9d2b8,#8b7b4a 55%,#3c3212);color:#fff"><small>🛡</small>${L.def || 0}</div>` +
        `<div class="stat-badge hp" title="체력"><small>♥</small>${L.hp}</div>` +
        `</div>`;
    } else {
      const cats = (def && def.spellCats) || [];
      stats = `<div class="card-stats spell-cats">` + cats.map(c => `<span class="chip" style="font-size:.72em;padding:.1em .5em">${UI.esc(c)}</span>`).join('') + `</div>`;
    }
    const textScroll = opt.noText ? '' : `<div class="card-text"><div>${UI.esc(L.text || '—')}</div></div>`;

    // tooltip keyword dots for small cards
    let kwDots = '';
    if (type === 'creature' && (L.kw || []).length) {
      kwDots = `<div class="kw-dots">` + MD.keywordList(L.kw).map(k => `<span class="kw-dot">${UI.esc(k)}</span>`).join('') + `</div>`;
    }
    el.innerHTML =
      `<div class="card-frame"><div class="card-inner">` +
        pips +
        `<div class="card-art"><img src="${art}" alt="${UI.esc(name)}" draggable="false"><div class="card-type-ribbon">${ribbon}</div></div>` +
        `<div class="card-head">` +
          `<div class="cost-gem ${opt.unaff ? 'unaff' : ''}"><span>${L.cost != null ? L.cost : ''}</span></div>` +
          `<div class="card-head-name">${UI.esc(name)}</div>` +
          `<div class="rarity-gem" title="${MD.RARITY[rarity].name}">${rarity === 'primordial' ? '✦✦✦' : '★'.repeat(stars)}</div>` +
        `</div>` +
        stats +
        (textScroll ? `<div class="card-text"><div>${UI.esc(L.text || '—')}</div>${kwDots}</div>` : '') +
        `<div class="card-emblem">${attr}</div>` +
        (rarity === 'primordial' ? `<div class="prim-badge">✦ 태초 ✦</div>` : '') +
      `</div></div>` +
      `<div class="fc tl"></div><div class="fc tr"></div><div class="fc bl"></div><div class="fc br"></div>` +
      `<div class="foil"></div>`;
    if (opt.noText && kwDots) el.querySelector('.card-inner').insertAdjacentHTML('beforeend', kwDots);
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

  /* ---------- 카드 상세 팝업 ---------- */
  UI.showCardDetail = function (id, opt) {
    opt = opt || {};
    const def = MD.CARD[id];
    if (!def) return;
    const Core = MD.Core;
    const own = Core.ownCount(id);
    const curLv = opt.curLv || 1;
    const cardsHtml = [1, 2, 3].map(lv => {
      const tmp = UI.cardEl(id, { lv, w: '104px', cls: lv === curLv ? 'cur' : '' });
      return tmp.outerHTML;
    }).join('');
    const lvRows = [1, 2, 3].map(lv => {
      const L = def.lv[lv - 1];
      const stat = def.type === 'creature' ? `${L.atk} / ${L.def || 0} / ${L.hp}` : '주문';
      return `<tr class="lv${lv} ${lv === curLv ? 'cur-lv' : ''}">
        <td class="badge-${['I', 'II', 'III'][lv - 1]}">Lv.${lv}</td>
        <td>${L.cost}${def.attr}</td>
        <td>${stat}</td>
        <td class="tl">${UI.esc(L.text || '—')}</td>
      </tr>`;
    }).join('');
    // keyword legend
    const kws = [];
    def.lv.forEach(L => (L.kw || []).forEach(k => { const n = k.split(':')[0]; if (!kws.includes(n)) kws.push(n); }));
    const kwLegend = kws.map(k => {
      const info = MD.KW_INFO[k];
      return `<span class="kw" title="${UI.esc(info ? info.desc : '')}"><b>${UI.esc(info ? info.name : k)}</b> · ${UI.esc(info ? info.desc : '')}</span>`;
    }).join('');
    const cats = def.spellCats ? `<div class="detail-meta">${def.spellCats.map(c => `<span class="chip gold">${UI.esc(c)} 주문</span>`).join('')}</div>` : '';
    const rar = MD.RARITY[def.rarity];
    const actions = (opt.actions || []).map((a, i) => `<button class="btn ${a.cls || ''}" data-act="${i}">${UI.esc(a.label)}</button>`).join('');
    const html =
      `<h3>${UI.esc(def.name)} <span style="font-family:var(--f-num);font-size:15px;color:${rar.color}">${def.rarity === 'primordial' ? '✦ 태초 ✦' : '★'.repeat(rar.stars) + ' ' + UI.esc(rar.name)}</span></h3>` +
      `<div class="detail-top">` +
        `<div class="detail-cards">${cardsHtml}</div>` +
        `<div class="detail-info">` +
          `<div class="detail-name">${UI.esc(def.name)} <span class="chip attr-${def.attr}">${MD.ATTRS[def.attr].name}${def.attr}</span> <span class="chip">${def.type === 'creature' ? '크리처' : '주문'}</span></div>` +
          cats +
          `<div class="detail-lore">${UI.esc(def.lore)}</div>` +
          `<div class="detail-meta">` +
            `<span class="chip gold">💰 기준가 ${Core.cardValue(id).toLocaleString()} G</span>` +
            `<span class="chip">보유 ${own}장</span>` +
            (def.type === 'creature' ? `<span class="chip">속성 ${MD.ATTRS[def.attr].name}</span>` : '') +
          `</div>` +
          (kwLegend ? `<div class="kw-legend">${kwLegend}</div>` : '') +
        `</div>` +
      `</div>` +
      `<table class="lv-table"><thead><tr><th>레벨</th><th>비용</th><th>${def.type === 'creature' ? '공격 / 방어 / 체력' : '분류'}</th><th>효과</th></tr></thead><tbody>${lvRows}</tbody></table>` +
      (def.type === 'creature' ? `<div style="font-size:11px;color:var(--dim);margin-top:6px">공격력 ⚔ · 방어력 🛡(모든 받는 피해 감소) · 체력 ♥ · 비용은 상단 속성 보석. Lv.1→2→3은 영웅 레벨업으로 강화됩니다.</div>` : '') +
      `<div class="modal-actions">${actions}<button class="btn ghost" data-act="close">닫기</button></div>`;
    UI.modal(html, { cls: 'card-detail', onMount: (m) => {
      UI.bindTilt(m);
      m.querySelectorAll('[data-act]').forEach(b => {
        b.onclick = () => {
          if (b.dataset.act === 'close') { UI.closeModal(); return; }
          const a = opt.actions[+b.dataset.act]; if (a && a.onClick) a.onClick();
        };
      });
    } });
  };
})(window.MD);
