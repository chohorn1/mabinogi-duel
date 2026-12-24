/* ============================================================
   마비노기 듀얼: 에린 아레나 — GitHub Pages 웹 빌드용 백엔드 어댑터
   ------------------------------------------------------------
   GitHub Pages에는 Flask(app.py) 백엔드가 없으므로, 기존 게임 코드
   (core.js / screens2.js / battle.js)가 호출하는 fetch("api/...") 를
   가로채 모두 브라우저 안에서 처리한다.

   · 프로필 · 전적 · 랭킹 · 공유 덱 · 거래소  → localStorage 영구 저장 + 기본 시드
   · 친구 대전(?room=XXXX)  → vendor/mqtt.min.js + 공개 WSS MQTT 브로커 5곳 동시 접속
                              (town-merge-atelier 에서 검증된 방식)
   · 공유 덱 / 거래소 등록 / 랭킹        → MQTT 허브 토픽으로 실시간 브로드캐스트
   · 네트워크가 막혀 MQTT 연결이 실패해도 로컬 모드로 자연스럽게 동작한다.
   ============================================================ */
(function () {
  'use strict';

  window.IS_WEB_BUILD = true;
  if (window.__MD_WEB_API__) return;
  window.__MD_WEB_API__ = true;

  var LS = 'mdweb_';
  var ROOM_TTL = 6 * 3600 * 1000;
  var HUB_TTL = 30 * 24 * 3600 * 1000;
  var START_RATING = 1000;
  var CARD_VALUES = { common: 60, rare: 150, epic: 400, legend: 1200, hero: 3000, primordial: 30000, boss: 30000, mythic: 5000 };
  var CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var TOPIC_ROOT = 'mabinogi-duel/v1/';

  /* ---------- 웹 관리자(GM) 잠금 해제 ----------
     · 여기에는 패스프레이즈의 SHA-256 해시만 보관한다(평문 저장 금지).
     · 프로필 하단 버전 표시를 5회 연속 탭 → 패스프레이즈 입력 → 해시 일치 시
       localStorage 'mdweb_admin_unlocked' = '1' + 메모리 플래그 adminMem = true.
     · 그때부터 api/me 의 role 이 'owner' 로 바뀌고 api/gm/* 이 열린다.
     · 일반 방문자(role 'member')는 api/gm/* 가 계속 403 으로 차단된다. */
  var ADMIN_FLAG = 'mdweb_admin_unlocked';
  var ADMIN_PASS_SHA256 = '7211eeadde60a9831eef6386f2e25570a4736aafe78f5b4e08ce945d023b6e27';
  var REMOTE_SUBADMIN_KEY = 'md_remote_subadmin';   /* v35: 관리자 페이지가 원격으로 지정한 서브 관리자 */
  var adminMem = false;
  /* 이 기기에서 PIN 패스프레이즈로 직접 해제한 본체 GM 여부 */
  function localAdminUnlocked() {
    if (adminMem) return true;
    try { if (localStorage.getItem(ADMIN_FLAG) === '1') { adminMem = true; return true; } } catch (e) { }
    return false;
  }
  /* v35: 원격 서브 관리자 여부 — web-stats.js 가 __mdrole__ 제어 행으로 갱신하는 localStorage 키 */
  function remoteSubAdminOn() {
    try {
      var v = localStorage.getItem(REMOTE_SUBADMIN_KEY);
      if (v == null) return false;
      var s = String(v).replace(/"/g, '').trim().toLowerCase();
      return s === '1' || s === 'true' || s === 'on';
    } catch (e) { return false; }
  }
  /* 관리자 권한 판정: 본체 GM(PIN) 또는 원격 서브 관리자 → 전체 GM 권한(owner) */
  function adminUnlocked() {
    if (localAdminUnlocked()) return true;
    return remoteSubAdminOn();
  }
  function adminRole() { return adminUnlocked() ? 'owner' : 'member'; }

  /* 공개 WSS MQTT 브로커 5곳 — 모두 동시에 접속해 하나라도 겹치면 소통한다 */
  var BROKERS = [
    { id: 'tbmq', url: 'wss://demo.tbmq.io:443/mqtt', opts: { username: 'demo' } },
    { id: 'iotbhai', url: 'wss://mqtt.iotbhai.io:443/mqtt', opts: {} },
    { id: 'shiftr', url: 'wss://public.cloud.shiftr.io:443/', opts: { username: 'public', password: 'public' } },
    { id: 'eclipse', url: 'wss://mqtt.eclipseprojects.io:443/mqtt', opts: {} },
    { id: 'emqx', url: 'wss://broker.emqx.io:8084/mqtt', opts: {} }
  ];

  /* ---------- 공용 유틸 ---------- */
  function now() { return Date.now(); }
  function getJSON(k, def) {
    try { var v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; }
  }
  function setJSON(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; }
  }
  function str(v, max) { return String(v == null ? '' : v).trim().slice(0, max || 64); }
  function toInt(v, d) { var n = parseInt(v, 10); return isFinite(n) ? n : (d || 0); }
  function clone(o) { try { return JSON.parse(JSON.stringify(o)); } catch (e) { return o; } }
  function safeArr(v) { return Array.isArray(v) ? v : []; }
  function randomStr(n) {
    var s = '', chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    for (var i = 0; i < n; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
    return s;
  }
  function newId() {
    /* 숫자 id — 화면이 +b.dataset.id / +b.dataset.xxx 로 숫자 변환해 쓴다 */
    return Math.floor(Date.now() / 1000) * 100000 + Math.floor(Math.random() * 100000);
  }

  /* 브라우저(기기)마다 고유한 uid — 서버의 X-User 헤더 역할 */
  function getCid() {
    var v = '';
    try { v = localStorage.getItem(LS + 'cid') || ''; } catch (e) { }
    if (!/^[a-z0-9]{6,10}$/.test(v)) { v = randomStr(6); try { localStorage.setItem(LS + 'cid', v); } catch (e) { } }
    return v;
  }
  function myUid() {
    var u = '';
    try { u = localStorage.getItem(LS + 'uid') || ''; } catch (e) { }
    if (!u) {
      u = 'web-' + getCid() + randomStr(4);
      try { localStorage.setItem(LS + 'uid', u); } catch (e) { }
    }
    return u;
  }
  var CID = getCid();
  var SID = randomStr(4);

  /* ---------- JSON 응답 헬퍼 ---------- */
  function ApiError(status, data) { this.status = status; this.data = data; }
  function fail(status, error, extra) {
    var d = { ok: false, error: error };
    if (extra) for (var k in extra) d[k] = extra[k];
    throw new ApiError(status, d);
  }

  /* ============================================================
     플레이어 (프로필 · 전적 · 레이팅) — localStorage
     ============================================================ */
  function ensurePlayer() {
    var p = getJSON(LS + 'player', null);
    if (!p || !p.uid) {
      p = {
        uid: myUid(), name: '에린의 모험가', rating: START_RATING, wins: 0, losses: 0,
        exp: 0, role: 'member', updated: now()
      };
      savePlayer(p);
    }
    /* 🔒 공개 웹 빌드 기본값은 member — 관리자 잠금 해제(adminUnlocked) 상태가 아니면
       예전에 저장된 role:'owner' 나 개발자도구로 바꾼 값도 항상 member 로 덮어쓴다.
       (관리자 잠금 해제는 프로필 하단 버전 5탭 → SHA-256 패스프레이즈 인증으로만 가능) */
    if (!adminUnlocked() && p.role !== 'member') { p.role = 'member'; savePlayer(p); }
    return p;
  }
  function savePlayer(p) { p.updated = now(); setJSON(LS + 'player', p); return p; }
  function playerJson(p, role) {
    var d = { uid: p.uid, name: p.name, rating: p.rating, wins: p.wins, losses: p.losses, exp: p.exp, updated: p.updated };
    if (role !== undefined) d.role = role;
    return d;
  }
  function localStats() {
    var s = getJSON('md_stats', {});
    return (s && typeof s === 'object') ? s : {};
  }
  /* AI/로컬 전적(md_stats) + 친구 대전 전적(player) 통합 기록 */
  function combinedRecord(p) {
    var s = localStats();
    return {
      wins: Math.max(toInt(s.wins, 0), toInt(p.wins, 0)),
      losses: Math.max(toInt(s.losses, 0), toInt(p.losses, 0))
    };
  }

  /* ============================================================
     시드 데이터 (기본 공유 덱 · 거래소 · 랭킹 NPC)
     ============================================================ */
  var SEED_RANKS = [
    { uid: 'npc_morrian', name: '모리안의 용사', rating: 1284, wins: 41, losses: 12 },
    { uid: 'npc_avon', name: '아브누아 기사', rating: 1188, wins: 33, losses: 15 },
    { uid: 'npc_tara', name: '타라 연금술사', rating: 1121, wins: 27, losses: 17 },
    { uid: 'npc_beltane', name: '벨테인 수호자', rating: 1058, wins: 21, losses: 16 },
    { uid: 'npc_filia', name: '필리아 탐험가', rating: 987, wins: 15, losses: 18 },
    { uid: 'npc_immen', name: '이멘마하 음유시인', rating: 934, wins: 11, losses: 20 },
    { uid: 'npc_dunbarton', name: '던바튼 견습생', rating: 876, wins: 6, losses: 22 },
    { uid: 'npc_taillteann', name: '타라 석공', rating: 812, wins: 2, losses: 25 }
  ];
  var SEED_SELLERS = ['모리안의 용사', '아브누아 기사', '타라 연금술사', '벨테인 수호자', '필리아 탐험가', '이멘마하 음악가', '던바튼 상인', '타라 대장장이'];
  var SEED_PRICE_FACTOR = [0.9, 1.0, 1.15, 0.8, 1.25, 0.95, 1.1, 1.0, 0.85, 1.2, 1.05, 0.92];

  function mdReady() { return window.MD && Array.isArray(window.MD.CARDS) && window.MD.CARDS.length > 0; }

  function ensureSeeded() {
    if (getJSON(LS + 'seeded', 0) === 1) return;
    if (!mdReady()) return;
    var MD = window.MD;
    var t0 = now() - 3 * 24 * 3600 * 1000;

    /* 공유 덱 시드 — 추천 프리셋 4종 */
    var decks = safeArr(getJSON(LS + 'decks', []));
    safeArr(MD.PRESETS).forEach(function (p, i) {
      var id = 1001 + i;
      if (!decks.some(function (d) { return String(d.id) === String(id); })) {
        decks.push({ id: id, uid: 'npc_library', author: '에린 추천 덱', name: p.name, cards: p.cards.slice(), created: t0 + i * 60000, seed: true });
      }
    });
    setJSON(LS + 'decks', decks);

    /* 거래소 시드 — NPC 판매 상품 12종 (v13: 👑 보스 한정 카드 · v58: ⚗️ 공방 전용(forgeOnly) 카드는 거래소에 등장하지 않는다) */
    var cards = MD.CARDS.filter(function (c) { return !c.token && !c.storyOnly && c.rarity !== 'boss' && !c.attendanceOnly && !c.forgeOnly && !c.eventOnly; });
    var listings = safeArr(getJSON(LS + 'listings', []));
    for (var i = 0; i < 12 && cards.length; i++) {
      var c = cards[(i * 4 + 3) % cards.length];
      var id2 = 9001 + i;
      if (listings.some(function (l) { return String(l.id) === String(id2); })) continue;
      var base = (MD.cardValue && MD.cardValue(c.id)) || CARD_VALUES[c.rarity] || 60;
      var price = Math.max(10, Math.min(99999, Math.round(base * SEED_PRICE_FACTOR[i % SEED_PRICE_FACTOR.length] / 10) * 10));
      listings.push({
        id: id2, uid: 'npc_seller_' + (i % SEED_SELLERS.length), seller_name: SEED_SELLERS[i % SEED_SELLERS.length],
        card_id: c.id, card_name: c.name, attr: c.attr, rarity: c.rarity, price: price,
        status: 'open', buyer_uid: null, buyer_name: null, created: t0 + i * 90000, sold_at: null, seed: true
      });
    }
    setJSON(LS + 'listings', listings);
    setJSON(LS + 'seeded', 1);
  }

  /* ============================================================
     공개 MQTT 브로커 연결 (허브 + 방 코드별)
     ============================================================ */
  function createClient(broker, clientId) {
    if (typeof window.mqtt === 'undefined' || !window.mqtt.connect) return null;
    try {
      var c = window.mqtt.connect(broker.url, Object.assign({
        clientId: clientId, clean: true, reconnectPeriod: 0, connectTimeout: 7000,
        protocolVersion: 4, keepalive: 30
      }, broker.opts || {}));
      return c;
    } catch (e) { return null; }
  }

  /* ---------- 허브 (랭킹 · 공유 덱 · 거래소 · 교환) ---------- */
  var hub = { clients: {}, retries: {}, started: false, waiters: [] };
  var HUB_TOPICS = [
    TOPIC_ROOT + 'hub/rank/+',
    TOPIC_ROOT + 'hub/decks/+',
    TOPIC_ROOT + 'hub/market/+',
    TOPIC_ROOT + 'hub/trade/+'
  ];

  function hubLiveCount() {
    var n = 0;
    for (var k in hub.clients) if (hub.clients[k] && hub.clients[k].connected) n++;
    return n;
  }
  function hubResolveWaiters() {
    if (!hubLiveCount()) return;
    var w = hub.waiters; hub.waiters = [];
    w.forEach(function (fn) { try { fn(true); } catch (e) { } });
  }
  function hubWait(ms) {
    if (hubLiveCount()) return Promise.resolve(true);
    return new Promise(function (resolve) {
      var done = false;
      var fin = function (v) { if (done) return; done = true; resolve(v); };
      hub.waiters.push(fin);
      setTimeout(function () { fin(hubLiveCount() > 0); }, ms || 600);
    });
  }

  function ensureHub() {
    if (hub.started) return;
    hub.started = true;
    if (typeof window.mqtt === 'undefined' || !window.mqtt.connect) return;
    BROKERS.forEach(function (b) { connectHubOne(b); });
  }

  function connectHubOne(b) {
    var c = createClient(b, 'mdweb_h_' + CID + SID + '_' + b.id.slice(0, 4));
    if (!c) return;
    hub.clients[b.id] = c;
    var dead = false;
    var drop = function () {
      if (dead) return; dead = true;
      try { c.end(true); } catch (e) { }
      if (hub.clients[b.id] === c) delete hub.clients[b.id];
      clearTimeout(hub.retries[b.id]);
      hub.retries[b.id] = setTimeout(function () { if (hub.started) connectHubOne(b); }, 25000);
    };
    c.on('connect', function () {
      if (dead) return;
      clearTimeout(hub.retries[b.id]);
      try { c.subscribe(HUB_TOPICS, { qos: 0 }, function () { }); } catch (e) { }
      hubResolveWaiters();
      /* 내 기록을 retained 로 다시 올려 브로커가 재시작돼도 남아 있게 한다 */
      setTimeout(function () {
        if (dead) return;
        publishMyRank();
        republishMine();
      }, 700);
    });
    c.on('message', function (topic, payload) {
      if (dead) return;
      var msg = null;
      try { msg = JSON.parse(payload.toString()); } catch (e) { return; }
      if (!msg || typeof msg !== 'object') return;
      onHubMsg(topic, msg);
    });
    c.on('error', function () { });
    c.on('close', drop);
    c.on('offline', function () { });
  }

  function hubPub(topic, obj, retain) {
    var payload;
    try { payload = JSON.stringify(obj); } catch (e) { return; }
    for (var id in hub.clients) {
      var c = hub.clients[id];
      if (!c || !c.connected) continue;
      try { c.publish(topic, payload, { qos: 0, retain: !!retain }); } catch (e) { }
    }
  }

  function publishMyRank() {
    var p = ensurePlayer();
    var rec = combinedRecord(p);
    hubPub(TOPIC_ROOT + 'hub/rank/' + p.uid, {
      uid: p.uid, name: p.name, rating: p.rating,
      wins: rec.wins, losses: rec.losses, pvpWins: p.wins, pvpLosses: p.losses,
      updated: now()
    }, true);
  }
  function republishMine() {
    var p = ensurePlayer();
    safeArr(getJSON(LS + 'decks', [])).forEach(function (d) {
      if (d && d.authorUid === p.uid) hubPub(TOPIC_ROOT + 'hub/decks/' + d.id, d, true);
    });
    safeArr(getJSON(LS + 'listings', [])).forEach(function (l) {
      if (l && l.uid === p.uid) hubPub(TOPIC_ROOT + 'hub/market/' + l.id, l, true);
    });
    safeArr(getJSON(LS + 'trades', [])).forEach(function (t) {
      if (t && t.from_uid === p.uid) hubPub(TOPIC_ROOT + 'hub/trade/' + t.id, t, true);
    });
  }

  function upsertBy(arr, item) {
    for (var i = 0; i < arr.length; i++) {
      if (String(arr[i].id) === String(item.id)) { arr[i] = item; return arr; }
    }
    arr.push(item);
    return arr;
  }

  function onHubMsg(topic, msg) {
    try {
      if (topic.indexOf(TOPIC_ROOT + 'hub/rank/') === 0) {
        if (!msg.uid || msg.uid === myUid() || msg.uid === 'npc') return;
        if (now() - toInt(msg.updated, 0) > HUB_TTL) return;
        var ranks = safeArr(getJSON(LS + 'ranks', [])).filter(function (r) { return r && r.uid !== msg.uid; });
        ranks.push({
          uid: str(msg.uid, 40), name: str(msg.name, 16) || '모험가', rating: toInt(msg.rating, START_RATING),
          wins: toInt(msg.wins, 0), losses: toInt(msg.losses, 0), updated: toInt(msg.updated, now())
        });
        /* 60일 지난 항목 정리 */
        ranks = ranks.filter(function (r) { return now() - toInt(r.updated, 0) < HUB_TTL * 2; }).slice(-60);
        setJSON(LS + 'ranks', ranks);
        return;
      }
      if (topic.indexOf(TOPIC_ROOT + 'hub/decks/') === 0) {
        if (!msg.id || !Array.isArray(msg.cards) || msg.cards.length !== 12) return;
        if (now() - toInt(msg.created, 0) > HUB_TTL * 2) return;
        var deck = {
          id: msg.id, uid: str(msg.uid, 40), author: str(msg.author, 24) || '모험가', authorUid: msg.authorUid || msg.uid || null,
          name: str(msg.name, 24) || '이름 없는 덱', cards: msg.cards.map(function (c) { return str(c, 24); }).slice(0, 12),
          created: toInt(msg.created, now())
        };
        var decks = upsertBy(safeArr(getJSON(LS + 'decks', [])), deck);
        decks.sort(function (a, b) { return toInt(b.created, 0) - toInt(a.created, 0); });
        setJSON(LS + 'decks', decks.slice(0, 40));
        return;
      }
      if (topic.indexOf(TOPIC_ROOT + 'hub/market/') === 0) {
        if (!msg.id || !msg.card_id) return;
        if (String(msg.uid || '').indexOf('npc_') === 0) return; /* NPC 시드 상품 판매 상태는 기기별 로컬로만 관리 */
        if (now() - toInt(msg.created, now()) > HUB_TTL * 2) return;
        var l = {
          id: msg.id, uid: str(msg.uid, 40), seller_name: str(msg.seller_name, 16) || '모험가',
          card_id: str(msg.card_id, 24), card_name: str(msg.card_name, 24), attr: str(msg.attr, 4), rarity: str(msg.rarity, 16),
          price: toInt(msg.price, 0), status: str(msg.status, 10) || 'open',
          buyer_uid: msg.buyer_uid || null, buyer_name: msg.buyer_name || null,
          created: toInt(msg.created, now()), sold_at: msg.sold_at || null
        };
        var list = upsertBy(safeArr(getJSON(LS + 'listings', [])), l);
        setJSON(LS + 'listings', list);
        return;
      }
      if (topic.indexOf(TOPIC_ROOT + 'hub/trade/') === 0) {
        if (!msg.id || !msg.from_uid) return;
        var me = ensurePlayer();
        if (msg.from_uid !== me.uid && msg.to_name !== me.name) return;
        var trad = {
          id: msg.id, from_uid: str(msg.from_uid, 40), from_name: str(msg.from_name, 16), to_name: str(msg.to_name, 16),
          offer_card: str(msg.offer_card, 24), offer_name: str(msg.offer_name, 24),
          want_card: str(msg.want_card, 24), want_name: str(msg.want_name, 24),
          message: str(msg.message, 60), status: str(msg.status, 12) || 'pending',
          created: toInt(msg.created, now()), updated: toInt(msg.updated, now())
        };
        var trades = safeArr(getJSON(LS + 'trades', []));
        var idx = -1;
        for (var i = 0; i < trades.length; i++) if (String(trades[i].id) === String(trad.id)) { idx = i; break; }
        if (idx >= 0) {
          if (toInt(trad.updated, 0) >= toInt(trades[idx].updated, 0)) { trades[idx].status = trad.status; trades[idx].updated = trad.updated; }
        } else { trades.push(trad); }
        setJSON(LS + 'trades', trades);
        return;
      }
    } catch (e) { }
  }

  /* ---------- 방 코드 실시간 대전 (room/{CODE}/meta | state | result | evt) ---------- */
  var roomConns = {};      /* code -> { clients:{}, retries:{}, destroyed:false } */
  var discovered = {};     /* 조인 탐색 중 받은 방 정보 (joined 하기 전 임시) */
  var metaWaiters = {};    /* code -> [fn] */

  function roomTopics(code) {
    var base = TOPIC_ROOT + 'room/' + code + '/';
    return { meta: base + 'meta', state: base + 'state', result: base + 'result', evt: base + 'evt' };
  }
  function roomsAll() {
    var all = getJSON(LS + 'rooms', {});
    if (!all || typeof all !== 'object') all = {};
    var out = {}, changed = false;
    for (var code in all) {
      var r = all[code];
      if (!r || !r.code) { changed = true; continue; }
      if (now() - toInt(r.updated, r.createdAt || 0) > ROOM_TTL) { changed = true; continue; }
      out[code] = r;
    }
    if (changed) setJSON(LS + 'rooms', out);
    return out;
  }
  function getRoom(code) { var all = roomsAll(); return all[code] || null; }
  function saveRoom(room) {
    room.updated = now();
    var all = roomsAll(); all[room.code] = room;
    /* 최근 12개 방만 유지 */
    var keys = Object.keys(all);
    if (keys.length > 12) {
      keys.sort(function (a, b) { return toInt(all[a].updated, 0) - toInt(all[b].updated, 0); });
      keys.slice(0, keys.length - 12).forEach(function (k) { delete all[k]; });
    }
    setJSON(LS + 'rooms', all);
  }
  function delRoom(code) {
    var all = roomsAll(); delete all[code]; setJSON(LS + 'rooms', all);
    delete discovered[code];
  }
  function roomJson(r, includeState) {
    var out = {
      code: r.code, status: r.status, version: r.version || 0,
      p0: r.p0 ? { uid: r.p0.uid, name: r.p0.name, deckName: r.p0.deckName, deck: r.p0.deck } : null,
      p1: r.p1 ? { uid: r.p1.uid, name: r.p1.name, deckName: r.p1.deckName, deck: r.p1.deck } : null,
      result: r.result || null, updated: r.updated
    };
    if (includeState !== false) out.state = (r.state === undefined ? null : r.state);
    return out;
  }
  function memberJson(m) {
    return { uid: m.uid, name: m.name, deckName: m.deckName, deck: m.deck, rating: toInt(m.rating, START_RATING) };
  }
  function newCode() {
    var all = roomsAll();
    for (var t = 0; t < 40; t++) {
      var c = '';
      for (var i = 0; i < 4; i++) c += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
      if (!all[c] && !discovered[c]) return c;
    }
    return String(now()).slice(-4);
  }

  function connectRoom(code) {
    if (roomConns[code]) return roomConns[code];
    var conn = { code: code, clients: {}, retries: {}, destroyed: false };
    roomConns[code] = conn;
    if (typeof window.mqtt === 'undefined' || !window.mqtt.connect) return conn;
    BROKERS.forEach(function (b) { connectRoomOne(conn, b); });
    return conn;
  }

  function connectRoomOne(conn, b) {
    if (conn.destroyed) return;
    var code = conn.code;
    var T = roomTopics(code);
    var c = createClient(b, 'mdweb_r_' + code + '_' + CID + SID + '_' + b.id.slice(0, 4));
    if (!c) return;
    conn.clients[b.id] = c;
    var dead = false;
    var drop = function () {
      if (dead) return; dead = true;
      try { c.end(true); } catch (e) { }
      if (conn.clients[b.id] === c) delete conn.clients[b.id];
      clearTimeout(conn.retries[b.id]);
      if (conn.destroyed || roomConns[code] !== conn) return;
      if (!getRoom(code)) return;
      conn.retries[b.id] = setTimeout(function () { connectRoomOne(conn, b); }, 20000);
    };
    c.on('connect', function () {
      if (dead) return;
      clearTimeout(conn.retries[b.id]);
      try { c.subscribe([T.meta, T.state, T.result, T.evt], { qos: 0 }, function () { }); } catch (e) { }
      /* retained 수신을 잠깐 기다렸다가 내 방 스냅샷을 다시 올린다 (오래된 스냅샷으로 덮어쓰지 않도록) */
      setTimeout(function () {
        if (dead || conn.destroyed || roomConns[code] !== conn) return;
        publishRoomRetained(code);
      }, 450);
    });
    c.on('message', function (topic, payload) {
      if (dead) return;
      var txt = '';
      try { txt = payload.toString(); } catch (e) { return; }
      if (!txt) return; /* retained 삭제 알림 */
      var msg = null;
      try { msg = JSON.parse(txt); } catch (e) { return; }
      if (!msg || typeof msg !== 'object') return;
      var kind = topic.slice(topic.lastIndexOf('/') + 1);
      try { onRoomMsg(code, kind, msg); } catch (e) { }
    });
    c.on('error', function () { });
    c.on('close', drop);
    c.on('offline', function () { });
  }

  function roomClients(code) {
    var conn = roomConns[code];
    if (!conn) return [];
    var out = [];
    for (var id in conn.clients) { var c = conn.clients[id]; if (c && c.connected) out.push(c); }
    return out;
  }
  function pubRoom(code, kind, obj, retain) {
    var payload;
    try { payload = JSON.stringify(obj); } catch (e) { return; }
    var T = roomTopics(code);
    var topic = T[kind];
    roomClients(code).forEach(function (c) {
      try { c.publish(topic, payload, { qos: 0, retain: !!retain }); } catch (e) { }
    });
  }
  function clearRoomRetained(code, kinds) {
    var T = roomTopics(code);
    var list = Array.isArray(kinds) ? kinds : Object.keys(T);
    list.forEach(function (k) {
      roomClients(code).forEach(function (c) { try { c.publish(T[k], '', { qos: 0, retain: true }); } catch (e) { } });
    });
  }
  function publishRoomRetained(code) {
    var r = getRoom(code);
    if (!r) return;
    var T = roomTopics(code);
    /* 옛 같은 코드 방의 state/result retained 찌꺼기 정리 */
    if (r.state === null || r.state === undefined) roomClients(code).forEach(function (c) { try { c.publish(T.state, '', { qos: 0, retain: true }); } catch (e) { } });
    if (!r.result) roomClients(code).forEach(function (c) { try { c.publish(T.result, '', { qos: 0, retain: true }); } catch (e) { } });
    pubRoom(code, 'meta', {
      t: 'meta', f: CID, code: code, createdAt: r.createdAt, hostCid: r.hostCid,
      p0: memberJson(r.p0), p1: r.p1 ? Object.assign({ joinedAt: r.p1.joinedAt || r.createdAt }, memberJson(r.p1)) : null,
      p1LeftAt: r.p1LeftAt || 0, status: r.status, updated: r.updated
    }, true);
    if (r.state) pubRoom(code, 'state', { t: 'state', f: CID, version: r.version, state: r.state, status: r.status, updated: r.updated, uid: r.stateUid || null, createdAt: r.createdAt }, true);
    if (r.result) pubRoom(code, 'result', { t: 'result', f: CID, result: r.result, updated: r.updated, createdAt: r.createdAt }, true);
  }
  function disconnectRoom(code) {
    var conn = roomConns[code];
    if (!conn) return;
    conn.destroyed = true;
    for (var id in conn.clients) { try { conn.clients[id].end(true); } catch (e) { } }
    for (var k in conn.retries) clearTimeout(conn.retries[k]);
    delete roomConns[code];
  }

  function resolveMetaWaiters(code) {
    var w = metaWaiters[code]; if (!w) return;
    delete metaWaiters[code];
    w.forEach(function (fn) { try { fn(true); } catch (e) { } });
  }
  function waitForRoomMeta(code, ms) {
    if (getRoom(code) || discovered[code]) return Promise.resolve(true);
    return new Promise(function (resolve) {
      var done = false;
      var fin = function (v) { if (done) return; done = true; resolve(v); };
      (metaWaiters[code] = metaWaiters[code] || []).push(fin);
      setTimeout(function () { fin(!!(getRoom(code) || discovered[code])); }, ms);
    });
  }

  /* 방 메시지 병합 — 클록 오차에 흔들리지 않게 '같은 방(createdAt)' 인지와 필드별 규칙을 쓴다 */
  function sameRoom(a, b) { return Math.abs(toInt(a.createdAt, 0) - toInt(b.createdAt, 0)) <= 1500; }
  function fromMeta(m, code) {
    return {
      code: code, createdAt: toInt(m.createdAt, now()), hostCid: m.hostCid || null,
      p0: m.p0 ? memberJson(m.p0) : null, p1: m.p1 ? Object.assign(memberJson(m.p1), { joinedAt: toInt(m.p1.joinedAt, toInt(m.createdAt, now())) }) : null,
      p1LeftAt: toInt(m.p1LeftAt, 0), status: m.status || 'waiting', version: 0, state: null, result: null, updated: toInt(m.updated, now())
    };
  }
  function applyMeta(target, m, code) {
    if (!m || !m.p0 || !m.p0.uid) return target;
    var incoming = fromMeta(m, code);
    if (!target) return incoming;
    if (!sameRoom(target, incoming)) {
      /* 같은 코드를 새 방이 다시 만들었으면 새 방(더 늦은 createdAt)이 이긴다 */
      if (incoming.createdAt > target.createdAt + 1500) return incoming;
      return target;
    }
    if (incoming.createdAt > target.createdAt) target.createdAt = incoming.createdAt;
    target.hostCid = target.hostCid || incoming.hostCid;
    if (!target.p0 || (incoming.p0.uid === target.p0.uid && incoming.updated > target.updated)) target.p0 = incoming.p0;
    /* p1: 참여(p1.joinedAt) vs 퇴장(p1LeftAt) 중 더 늦은 쪽 */
    var curJoin = target.p1 ? toInt(target.p1.joinedAt, 0) : 0;
    var incJoin = incoming.p1 ? toInt(incoming.p1.joinedAt, 0) : 0;
    if (incoming.p1 && incJoin >= curJoin && incJoin >= toInt(target.p1LeftAt, 0) && incJoin >= toInt(incoming.p1LeftAt, 0)) {
      target.p1 = incoming.p1;
      target.p1LeftAt = toInt(incoming.p1LeftAt, 0);
    } else if (toInt(incoming.p1LeftAt, 0) > curJoin && toInt(incoming.p1LeftAt, 0) > toInt(target.p1LeftAt, 0)) {
      target.p1 = null; target.p1LeftAt = toInt(incoming.p1LeftAt, 0);
    }
    var rank = { waiting: 0, playing: 1, done: 2 };
    if ((rank[incoming.status] || 0) > (rank[target.status] || 0)) target.status = incoming.status;
    target.updated = Math.max(toInt(target.updated, 0), incoming.updated);
    return target;
  }

  function onRoomMsg(code, kind, msg) {
    if (msg.f === CID) return; /* 내가 보낸 것의 에코 무시 */
    if (kind === 'evt') {
      if (msg.t === 'hello') {
        var room = getRoom(code);
        if (room && room.p0 && room.p0.uid === myUid()) publishRoomRetained(code); /* 호스트가 방 스냅샷 재전송 */
      }
      return;
    }
    if (kind === 'meta') {
      if (msg.code && msg.code !== code) return;
      if (now() - toInt(msg.createdAt, now()) > ROOM_TTL) return;
      var r = getRoom(code);
      if (r) {
        var merged = applyMeta(r, msg, code);
        if (merged !== r) { saveRoom(merged); r = merged; }
        saveRoom(r);
      } else {
        var d = applyMeta(discovered[code] || null, msg, code);
        if (d && d.createdAt) {
          /* 내가 만든 방이 아닌 남의 방 — 아직 조인 전이면 임시 보관만 한다 */
          discovered[code] = d;
          resolveMetaWaiters(code);
        }
      }
      resolveMetaWaiters(code);
      return;
    }
    var room2 = getRoom(code) || discovered[code];
    if (!room2) return;
    if (msg.createdAt && !sameRoom(room2, { createdAt: msg.createdAt })) return;
    if (kind === 'state') {
      var v = toInt(msg.version, 0);
      if (v > toInt(room2.version, 0)) {
        room2.version = v; room2.state = msg.state; room2.stateUid = msg.uid || null;
        if (msg.status) room2.status = msg.status;
        room2.updated = Math.max(toInt(room2.updated, 0), toInt(msg.updated, now()));
        if (getRoom(code)) saveRoom(room2);
        resolveMetaWaiters(code);
      }
      return;
    }
    if (kind === 'result') {
      if (msg.result && !room2.result) {
        room2.result = msg.result; room2.status = 'done';
        room2.updated = Math.max(toInt(room2.updated, 0), toInt(msg.updated, now()));
        if (getRoom(code)) saveRoom(room2);
      }
      return;
    }
  }

  /* ============================================================
     API 핸들러
     ============================================================ */
  var handlers = {};

  handlers['load'] = function () {
    return {
      app: '마비노기 듀얼: 에린 아레나', version: 1, web: true,
      features: ['story', 'quick', 'arena', 'pvp', 'missions', 'market', 'trade', 'ranking', 'pack_bulk'],
      cardValues: CARD_VALUES,
      packBulk: { max: 10 },
      serverTime: null
    };
  };

  /* ---------- 프로필 ---------- */
  handlers['me'] = function (ctx) {
    ensureHub();
    var p = ensurePlayer();
    return playerJson(p, adminRole());
  };
  handlers['profile'] = function (ctx) {
    var p = ensurePlayer();
    var b = ctx.body || {};
    p.name = str(b.name, 16) || '모험가';
    p.exp = Math.max(0, toInt(b.exp, 0));
    savePlayer(p);
    ensureHub();
    setTimeout(publishMyRank, 30);
    return playerJson(p, adminRole());
  };
  handlers['rank'] = function (ctx) {
    ensureHub();
    return hubWait(500).then(function () {
      var p = ensurePlayer();
      var meRec = combinedRecord(p);
      var list = SEED_RANKS.map(function (s) { return { uid: s.uid, name: s.name, rating: s.rating, wins: s.wins, losses: s.losses, updated: 0 }; });
      safeArr(getJSON(LS + 'ranks', [])).forEach(function (r) {
        if (!r || !r.uid || r.uid === p.uid) return;
        list.push({ uid: r.uid, name: r.name, rating: r.rating, wins: r.wins, losses: r.losses, updated: r.updated });
      });
      list.push({ uid: p.uid, name: p.name, rating: p.rating, wins: meRec.wins, losses: meRec.losses, updated: p.updated });
      list.sort(function (a, b) {
        return (b.rating - a.rating) || (b.wins - a.wins) || ((a.updated || 0) - (b.updated || 0));
      });
      var myRank = 0;
      for (var i = 0; i < list.length; i++) if (list[i].uid === p.uid) { myRank = i + 1; break; }
      return { list: list.slice(0, 50), myRank: myRank, me: playerJson(p) };
    });
  };

  /* ---------- 공유 덱 ---------- */
  handlers['decks'] = function (ctx) {
    ensureHub(); ensureSeeded();
    return hubWait(500).then(function () {
      var decks = safeArr(getJSON(LS + 'decks', [])).filter(function (d) {
        return d && d.id != null && Array.isArray(d.cards) && d.cards.length === 12 && (now() - toInt(d.created, now()) < HUB_TTL * 2);
      });
      decks.sort(function (a, b) { return toInt(b.created, 0) - toInt(a.created, 0); });
      return { decks: decks.slice(0, 30).map(function (d) { return { id: d.id, name: d.name, author: d.author, cards: d.cards, created: d.created }; }) };
    });
  };
  handlers['decks/share'] = function (ctx) {
    ensureHub(); ensureSeeded();
    var b = ctx.body || {};
    var name = str(b.name, 24) || '이름 없는 덱';
    var cards = safeArr(b.cards).map(function (c) { return str(c, 24); }).slice(0, 12);
    if (cards.length !== 12) fail(400, 'need_12_cards');
    var p = ensurePlayer();
    var deck = { id: newId(), uid: p.uid, authorUid: p.uid, author: p.name, name: name, cards: cards, created: now() };
    var decks = safeArr(getJSON(LS + 'decks', []));
    decks.push(deck);
    setJSON(LS + 'decks', decks);
    hubPub(TOPIC_ROOT + 'hub/decks/' + deck.id, deck, true);
    return { ok: true, id: deck.id };
  };

  /* ---------- 친구 대전 (PvP) ---------- */
  handlers['pvp/create'] = function (ctx) {
    var b = ctx.body || {};
    var deck = safeArr(b.deck).map(function (c) { return str(c, 24); }).slice(0, 12);
    if (deck.length !== 12) fail(400, 'need_12_cards');
    var deckName = str(b.deckName, 24) || '나의 덱';
    var p = ensurePlayer();
    var code = newCode();
    var room = {
      code: code, createdAt: now(), hostCid: CID,
      p0: memberJson({ uid: p.uid, name: p.name, deckName: deckName, deck: deck, rating: p.rating }),
      p1: null, p1LeftAt: 0, status: 'waiting', version: 0, state: null, result: null, updated: now()
    };
    delRoom(code); delete discovered[code];
    saveRoom(room);
    connectRoom(code);
    return { ok: true, room: roomJson(room) };
  };

  handlers['pvp/join'] = function (ctx) {
    var b = ctx.body || {};
    var code = str(b.code, 8).toUpperCase();
    var deck = safeArr(b.deck).map(function (c) { return str(c, 24); }).slice(0, 12);
    var deckName = str(b.deckName, 24) || '나의 덱';
    if (!code) fail(400, 'no_code');
    if (deck.length !== 12) fail(400, 'need_12_cards');
    var p = ensurePlayer();

    var finish = function (room) {
      if (!room || !room.p0) return { ok: false, error: 'no_room' };
      if (room.p0.uid === p.uid) return { ok: false, error: 'same_user' };
      if (room.p1 && room.p1.uid !== p.uid) return { ok: false, error: 'room_full' };
      if (room.p1 && room.p1.uid === p.uid) {
        /* 이미 입장한 방에 다시 들어옴 */
        if (!getRoom(code)) { saveRoom(room); connectRoom(code); }
        return { ok: true, room: roomJson(getRoom(code) || room) };
      }
      if (room.status !== 'waiting') return { ok: false, error: 'already_started' };
      room.p1 = memberJson({ uid: p.uid, name: p.name, deckName: deckName, deck: deck, rating: p.rating });
      room.p1.joinedAt = now();
      room.p1LeftAt = 0;
      room.status = 'waiting';
      if (!room.version) room.version = 0;
      if (room.state === undefined) room.state = null;
      if (room.result === undefined) room.result = null;
      if (!room.hostCid) room.hostCid = null;
      saveRoom(room);
      connectRoom(code);
      publishRoomRetained(code);
      return { ok: true, room: roomJson(room) };
    };

    var local = getRoom(code);
    if (local) return finish(local);

    connectRoom(code);
    return waitForRoomMeta(code, 2600).then(function (ok) {
      var r = getRoom(code) || discovered[code];
      if (!r) {
        /* retained 가 없거나 늦은 브로커 — 호스트에게 직접 물어본다 */
        pubRoom(code, 'evt', { t: 'hello', code: code, f: CID, uid: p.uid, ts: now() }, false);
        return waitForRoomMeta(code, 1600).then(function () {
          var r2 = getRoom(code) || discovered[code];
          if (!r2) { return { ok: false, error: 'no_room' }; }
          discovered[code] = null; delete discovered[code];
          saveRoom(r2);
          return finish(r2);
        });
      }
      discovered[code] = null; delete discovered[code];
      if (!getRoom(code)) saveRoom(r);
      return finish(getRoom(code));
    });
  };

  handlers['pvp/state'] = function (ctx) {
    var code = str(ctx.query.get('code'), 8).toUpperCase();
    var r = getRoom(code);
    if (!r) return { ok: false, error: 'no_room' };
    return { ok: true, room: roomJson(r) };
  };

  handlers['pvp/update'] = function (ctx) {
    var b = ctx.body || {};
    var code = str(b.code, 8).toUpperCase();
    var version = parseInt(b.version, 10);
    if (!isFinite(version)) fail(400, 'bad_version');
    var state = b.state;
    if (!state || typeof state !== 'object') fail(400, 'bad_state');
    var p = ensurePlayer();
    var r = getRoom(code);
    if (!r) return { ok: false, error: 'no_room' };
    var uid = p.uid;
    if (!r.p0 || !r.p1 || (uid !== r.p0.uid && uid !== r.p1.uid)) return { ok: false, error: 'not_member' };
    if (toInt(r.version, 0) !== version) return { ok: false, conflict: true, room: roomJson(r) };
    var status = state.winner != null ? 'done' : 'playing';
    r.version = version + 1; r.state = state; r.status = status; r.stateUid = uid;
    saveRoom(r);
    publishRoomRetained(code);
    return { ok: true, version: r.version, status: r.status };
  };

  function applyResultToPlayer(r, p) {
    /* 결과는 방에 한 번만 저장되지만, 레이팅/전적 반영은 각자 자기 플레이어에 한 번씩 적용해야 한다 */
    var res = r.result;
    if (res && res.ratings) {
      r.applied = r.applied || {};
      if (!r.applied[p.uid] && res.ratings[p.uid] != null) {
        p.rating = res.ratings[p.uid];
        if (p.uid === res.winnerUid) p.wins = toInt(p.wins, 0) + 1;
        else if (p.uid === res.loserUid) p.losses = toInt(p.losses, 0) + 1;
        savePlayer(p);
        r.applied[p.uid] = 1;
        saveRoom(r);
        setTimeout(publishMyRank, 30);
      }
    }
    return { ok: true, result: res };
  }

  handlers['pvp/result'] = function (ctx) {
    var b = ctx.body || {};
    var code = str(b.code, 8).toUpperCase();
    var winner = str(b.winnerUid, 64);
    var p = ensurePlayer();
    var r = getRoom(code);
    if (!r) return { ok: false, error: 'no_room' };
    if (r.result) return applyResultToPlayer(r, p);
    if (!r.p1) return { ok: false, error: 'no_opponent' };
    if (winner !== r.p0.uid && winner !== r.p1.uid) return { ok: false, error: 'bad_winner' };
    var lUid = (winner === r.p0.uid) ? r.p1.uid : r.p0.uid;
    var p0r = (r.p0.uid === p.uid) ? toInt(p.rating, START_RATING) : toInt(r.p0.rating, START_RATING);
    var p1r = (r.p1.uid === p.uid) ? toInt(p.rating, START_RATING) : toInt(r.p1.rating, START_RATING);
    var wr = (winner === r.p0.uid) ? p0r : p1r;
    var lr = (winner === r.p0.uid) ? p1r : p0r;
    var ew = 1.0 / (1.0 + Math.pow(10, (lr - wr) / 400.0));
    var dw = Math.max(8, Math.round(24 * (1 - ew)));
    var res = {
      winnerUid: winner, loserUid: lUid, delta: dw,
      ratings: {} /* 채워 넣는다 */
    };
    res.ratings[winner] = wr + dw;
    res.ratings[lUid] = Math.max(0, lr - dw);
    r.result = res; r.status = 'done';
    saveRoom(r);
    pubRoom(code, 'result', { t: 'result', f: CID, result: res, updated: now(), createdAt: r.createdAt }, true);
    /* 끝난 방의 retained 스냅샷은 잠시 뒤 공개 브로커에서 정리한다 */
    setTimeout(function () {
      try {
        clearRoomRetained(code, ['meta', 'state', 'result']);
        var rr = getRoom(code);
        if (rr && rr.status === 'done') disconnectRoom(code);
      } catch (e) { }
    }, 5 * 60 * 1000);
    return applyResultToPlayer(r, p);
  };

  handlers['pvp/leave'] = function (ctx) {
    var b = ctx.body || {};
    var code = str(b.code, 8).toUpperCase();
    var p = ensurePlayer();
    var r = getRoom(code);
    if (!r) return { ok: true };
    if (r.p0 && r.p0.uid === p.uid && r.status === 'waiting') {
      clearRoomRetained(code, ['meta', 'state', 'result']);
      delRoom(code);
      disconnectRoom(code);
    } else if (r.p1 && r.p1.uid === p.uid && (r.status === 'waiting' || r.status === 'playing')) {
      r.p1 = null; r.p1LeftAt = now();
      saveRoom(r);
      publishRoomRetained(code);
    }
    return { ok: true };
  };

  /* ---------- 거래소 (개인 상점) ---------- */
  function listingsAll() { ensureSeeded(); return safeArr(getJSON(LS + 'listings', [])); }

  handlers['shop'] = function (ctx) {
    ensureHub(); ensureSeeded();
    return hubWait(500).then(function () {
      var attr = str(ctx.query.get('attr'), 4), rarity = str(ctx.query.get('rarity'), 16), q = str(ctx.query.get('q'), 24).toLowerCase();
      var rows = listingsAll().filter(function (l) {
        if (!l || l.status !== 'open') return false;
        if (attr && l.attr !== attr) return false;
        if (rarity && l.rarity !== rarity) return false;
        if (q && String(l.card_name || '').toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
      rows.sort(function (a, b) { return (toInt(a.price, 0) - toInt(b.price, 0)) || (b.id - a.id); });
      return { listings: rows.slice(0, 100) };
    });
  };
  handlers['shop/mine'] = function (ctx) {
    ensureSeeded();
    var p = ensurePlayer();
    var rows = listingsAll().filter(function (l) { return l && l.uid === p.uid; });
    rows.sort(function (a, b) { return b.id - a.id; });
    return { listings: rows.slice(0, 60) };
  };
  handlers['shop/list'] = function (ctx) {
    ensureHub(); ensureSeeded();
    var b = ctx.body || {};
    var card_id = str(b.card, 24), card_name = str(b.name, 24), attr = str(b.attr, 4), rarity = str(b.rarity, 16);
    var price = toInt(b.price, 0);
    if (rarity === 'boss' || card_id.indexOf('b_') === 0) return { ok: false, error: 'boss_exclusive' };
    /* v26: 📅 출석 한정(도르마무)은 거래소 판매 금지 */
    if (rarity === 'mythic' || card_id === 's_dormammu') return { ok: false, error: 'attendance_exclusive' };
    /* v58: ⚗️ 공방 전용(forgeOnly) 카드는 거래소 판매·교환 불가 */
    if (MD.CARD && MD.CARD[card_id] && MD.CARD[card_id].forgeOnly) return { ok: false, error: 'forge_exclusive' };
    /* v66: 🎄 이벤트 한정(eventOnly) 카드도 거래소 판매·교환 불가 */
    if (MD.CARD && MD.CARD[card_id] && MD.CARD[card_id].eventOnly) return { ok: false, error: 'event_exclusive' };
    if (!card_id) fail(400, 'no_card');
    if (price < 10 || price > 99999) fail(400, 'bad_price');
    var p = ensurePlayer();
    var list = listingsAll();
    var myOpen = list.filter(function (l) { return l.uid === p.uid && l.status === 'open'; }).length;
    if (myOpen >= 20) return { ok: false, error: 'too_many' };
    var row = {
      id: newId(), uid: p.uid, seller_name: p.name, card_id: card_id, card_name: card_name, attr: attr, rarity: rarity,
      price: price, status: 'open', buyer_uid: null, buyer_name: null, created: now(), sold_at: null
    };
    list.push(row); setJSON(LS + 'listings', list);
    hubPub(TOPIC_ROOT + 'hub/market/' + row.id, row, true);
    return { ok: true, id: row.id };
  };
  handlers['shop/buy'] = function (ctx) {
    ensureHub(); ensureSeeded();
    var b = ctx.body || {};
    var id = toInt(b.id, -1);
    var p = ensurePlayer();
    var list = listingsAll();
    var l = null;
    for (var i = 0; i < list.length; i++) if (toInt(list[i].id, -1) === id) { l = list[i]; break; }
    if (!l) return { ok: false, error: 'no_listing' };
    if (l.status !== 'open') return { ok: false, error: 'not_open' };
    if (l.uid === p.uid) return { ok: false, error: 'own_listing' };
    var snapshot = clone(l);
    l.status = 'sold'; l.buyer_uid = p.uid; l.buyer_name = p.name; l.sold_at = now();
    setJSON(LS + 'listings', list);
    if (String(l.uid || '').indexOf('npc_') !== 0) hubPub(TOPIC_ROOT + 'hub/market/' + l.id, l, true);
    return { ok: true, listing: snapshot };
  };
  handlers['shop/cancel'] = function (ctx) {
    ensureHub(); ensureSeeded();
    var b = ctx.body || {};
    var id = toInt(b.id, -1);
    var p = ensurePlayer();
    var list = listingsAll();
    var l = null;
    for (var i = 0; i < list.length; i++) if (toInt(list[i].id, -1) === id) { l = list[i]; break; }
    if (!l || l.uid !== p.uid) return { ok: false, error: 'not_owner' };
    if (l.status !== 'open') return { ok: false, error: 'not_open' };
    l.status = 'cancelled';
    setJSON(LS + 'listings', list);
    if (String(l.uid || '').indexOf('npc_') !== 0) hubPub(TOPIC_ROOT + 'hub/market/' + l.id, l, true);
    return { ok: true };
  };

  /* ---------- 카드 교환 ---------- */
  handlers['trades'] = function () {
    ensureHub();
    var p = ensurePlayer();
    var all = safeArr(getJSON(LS + 'trades', []));
    var incoming = all.filter(function (t) { return t && t.to_name === p.name && t.from_uid !== p.uid; })
      .sort(function (a, b) { return b.id - a.id; }).slice(0, 40);
    var outgoing = all.filter(function (t) { return t && t.from_uid === p.uid; })
      .sort(function (a, b) { return b.id - a.id; }).slice(0, 40);
    return { ok: true, incoming: clone(incoming), outgoing: clone(outgoing), name: p.name };
  };
  handlers['trades/create'] = function (ctx) {
    ensureHub();
    var b = ctx.body || {};
    var to_name = str(b.toName, 16), offer_card = str(b.offerCard, 24), want_card = str(b.wantCard, 24), message = str(b.message, 60);
    if (offer_card.indexOf('b_') === 0 || want_card.indexOf('b_') === 0) return { ok: false, error: 'boss_exclusive' };
    /* v26: 📅 출석 한정(도르마무)은 카드 교환 불가 */
    if (offer_card === 's_dormammu' || want_card === 's_dormammu') return { ok: false, error: 'attendance_exclusive' };
    /* v58: ⚗️ 공방 전용(forgeOnly) 카드는 거래소 판매·교환 불가 */
    if ((MD.CARD && MD.CARD[offer_card] && MD.CARD[offer_card].forgeOnly) || (MD.CARD && MD.CARD[want_card] && MD.CARD[want_card].forgeOnly)) return { ok: false, error: 'forge_exclusive' };
    /* v66: 🎄 이벤트 한정(eventOnly) 카드도 카드 교환 불가 */
    if ((MD.CARD && MD.CARD[offer_card] && MD.CARD[offer_card].eventOnly) || (MD.CARD && MD.CARD[want_card] && MD.CARD[want_card].eventOnly)) return { ok: false, error: 'event_exclusive' };
    if (!to_name || !offer_card || !want_card) fail(400, 'missing');
    var p = ensurePlayer();
    if (p.name === to_name) return { ok: false, error: 'self_trade' };
    var t = {
      id: newId(), from_uid: p.uid, from_name: p.name, to_name: to_name,
      offer_card: offer_card, offer_name: str(b.offerName, 24), want_card: want_card, want_name: str(b.wantName, 24),
      message: message, status: 'pending', created: now(), updated: now()
    };
    var all = safeArr(getJSON(LS + 'trades', []));
    all.push(t); setJSON(LS + 'trades', all);
    hubPub(TOPIC_ROOT + 'hub/trade/' + t.id, t, true);
    return { ok: true, id: t.id };
  };
  handlers['trades/respond'] = function (ctx) {
    ensureHub();
    var b = ctx.body || {};
    var id = toInt(b.id, -1), action = str(b.action, 12);
    if (action !== 'accept' && action !== 'decline' && action !== 'cancel') fail(400, 'bad_action');
    var p = ensurePlayer();
    var all = safeArr(getJSON(LS + 'trades', []));
    var t = null;
    for (var i = 0; i < all.length; i++) if (toInt(all[i].id, -1) === id) { t = all[i]; break; }
    if (!t) return { ok: false, error: 'no_trade' };
    if (t.status !== 'pending') return { ok: false, error: 'not_pending' };
    if (action === 'cancel') {
      if (t.from_uid !== p.uid) return { ok: false, error: 'not_owner' };
      t.status = 'cancelled'; t.updated = now();
      setJSON(LS + 'trades', all);
      hubPub(TOPIC_ROOT + 'hub/trade/' + t.id, t, true);
      return { ok: true, status: 'cancelled' };
    }
    if (t.from_uid === p.uid || p.name !== t.to_name) return { ok: false, error: 'not_recipient' };
    t.status = action === 'accept' ? 'accepted' : 'declined'; t.updated = now();
    setJSON(LS + 'trades', all);
    hubPub(TOPIC_ROOT + 'hub/trade/' + t.id, t, true);
    return { ok: true, status: t.status, trade: clone(t) };
  };

  /* ---------- 운영자(GM) 통계 — 관리자 잠금 해제 시에만 허용, 아니면 403 ---------- */
  handlers['gm/stats'] = function () {
    ensureHub(); ensureSeeded();
    var p = ensurePlayer();
    if (!adminUnlocked()) fail(403, '권한 없음');
    var rooms = roomsAll();
    var ranks = safeArr(getJSON(LS + 'ranks', []));
    var trades = safeArr(getJSON(LS + 'trades', []));
    return {
      role: 'owner',
      players: 1 + SEED_RANKS.length + ranks.length,
      rooms: Object.keys(rooms).length,
      active_listings: listingsAll().filter(function (l) { return l && l.status === 'open'; }).length,
      pending_trades: trades.filter(function (t) { return t && t.status === 'pending' && (t.from_uid === p.uid || t.to_name === p.name); }).length
    };
  };

  /* ---------- 라우팅 ---------- */
  function handleApi(path, method, query, body) {
    /* market → shop 별칭 */
    if (path === 'market') path = 'shop';
    else if (path.indexOf('market/') === 0) path = 'shop/' + path.slice(7);
    var key = path;
    /* 🔒 운영자(GM) 전용 API 차단 — 관리자 잠금 해제(adminUnlocked) 상태일 때만 허용.
       일반 유저(member)는 누가 호출해도 403 { ok:false, error:'권한 없음' } 으로 거부한다. */
    if (key === 'gm' || key.indexOf('gm/') === 0) {
      if (!adminUnlocked()) return Promise.resolve({ status: 403, data: { ok: false, error: '권한 없음' } });
    }
    var fn = handlers[key];
    if (!fn) return Promise.resolve({ status: 404, data: { ok: false, error: 'not_found', path: path } });
    var ctx = { method: method, query: query || new URLSearchParams(''), body: body || {} };
    try {
      var out = fn(ctx);
      if (out && typeof out.then === 'function') {
        return out.then(function (data) { return { status: 200, data: data }; }, function (e) {
          if (e instanceof ApiError) return { status: e.status, data: e.data };
          return { status: 500, data: { ok: false, error: String((e && e.message) || e) } };
        });
      }
      return Promise.resolve({ status: 200, data: out });
    } catch (e) {
      if (e instanceof ApiError) return Promise.resolve({ status: e.status, data: e.data });
      return Promise.resolve({ status: 500, data: { ok: false, error: String((e && e.message) || e) } });
    }
  }

  function makeResponse(status, data) {
    var bodyText = JSON.stringify(data);
    if (typeof Response === 'function') {
      return new Response(bodyText, { status: status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
    }
    return {
      ok: status >= 200 && status < 300, status: status,
      json: function () { return Promise.resolve(JSON.parse(bodyText)); },
      text: function () { return Promise.resolve(bodyText); }
    };
  }

  /* ---------- fetch 가로채기 ---------- */
  var origFetch = (typeof window.fetch === 'function') ? window.fetch.bind(window) : null;
  window.fetch = function (input, init) {
    try {
      var urlStr = (typeof input === 'string') ? input : ((input && input.url) ? input.url : String(input));
      var abs = new URL(urlStr, location.href);
      var m = abs.pathname.match(/\/api\/(.+)$/);
      if (m && abs.origin === location.origin) {
        var path = decodeURIComponent(m[1]).replace(/^\/+|\/+$/g, '');
        var method = String((init && init.method) || 'GET').toUpperCase();
        var body = null;
        if (init && init.body != null) {
          try { body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body; } catch (e) { body = {}; }
        }
        return handleApi(path, method, abs.searchParams, body).then(function (r) { return makeResponse(r.status, r.data); });
      }
    } catch (e) { /* 아래 원래 fetch 로 통과 */ }
    if (origFetch) return origFetch(input, init);
    return Promise.reject(new Error('fetch is not available'));
  };

  /* ---------- 디버그 / 테스트용 공개 핸들 ★ ---------- */
  window.MDWeb = {
    version: 1, uid: myUid, cid: CID,
    api: function (path, method, body) {
      var q = ''; var qi = String(path).indexOf('?');
      if (qi >= 0) { q = String(path).slice(qi + 1); path = String(path).slice(0, qi); }
      return handleApi(path, method || 'GET', new URLSearchParams(q), body || {});
    },
    hub: {
      status: function () {
        var out = {};
        for (var id in hub.clients) out[id] = !!(hub.clients[id] && hub.clients[id].connected);
        return { live: hubLiveCount(), clients: out, started: hub.started };
      },
      wait: function (ms) { ensureHub(); return hubWait(ms || 4000); }
    },
    room: {
      connStatus: function (code) {
        var conn = roomConns[code]; var out = {};
        if (conn) for (var id in conn.clients) out[id] = !!(conn.clients[id] && conn.clients[id].connected);
        return out;
      },
      get: function (code) { return getRoom(code); }
    },
    reset: function () {
      ['player', 'rooms', 'decks', 'listings', 'trades', 'ranks', 'seeded'].forEach(function (k) {
        try { localStorage.removeItem(LS + k); } catch (e) { }
      });
    },
    /* 웹 관리자(GM) 잠금 해제 — web-ui.js 가 SHA-256 hex 를 넘겨 비교한다 */
    admin: {
      unlocked: function () { return adminUnlocked(); },
      /* v35: 이 기기에서 PIN 으로 직접 해제한 본체 GM인지 / 원격 서브 관리자인지 구분 */
      localUnlocked: function () { return localAdminUnlocked(); },
      isRemoteSubAdmin: function () { return remoteSubAdminOn(); },
      role: function () { return adminRole(); },
      unlock: function (hashHex) {
        var ok = String(hashHex || '').toLowerCase() === ADMIN_PASS_SHA256;
        if (ok) {
          adminMem = true;
          try { localStorage.setItem(ADMIN_FLAG, '1'); } catch (e) { }
        }
        return ok;
      },
      lock: function () {
        adminMem = false;
        try { localStorage.removeItem(ADMIN_FLAG); } catch (e) { }
        var p = getJSON(LS + 'player', null);
        if (p && p.role !== 'member') { p.role = 'member'; savePlayer(p); }
      }
    }
  };

  /* 부트 시 허브 연결 시작 (실패해도 로컬 모드로 동작) */
  try { ensureHub(); } catch (e) { }
})();
