/* ============================================================
   마비노기 듀얼: 에린 아레나 — v89~v94 「내 덱 도전」 엔드게임 (orig-endgame.js · MD.Orig.Endgame)
   ------------------------------------------------------------
   · v89 🗼 무한의 탑 (Infinite Tower) — 내 덱(Core.activeDeck()) 전용 끝없는 층별 PvE
     - 층별 결정적 시드(floor * 7919 + 104729 + 89)로 874장 카탈로그에서 AI 덱 생성
       (층수 구간별 속성 테마 · 등급 가중치 스케일 · AI 난이도 easy→normal→hard 자동 상승)
     - 5의 배수 보스층(👑 보스 강화): 적 시작 HP +10 · 매 턴 시작 시 적 랜덤 속성 자원 +1
     - 10의 배수 시련층(🌀 주문 폭주): 양측 시작 자원 +1 · 매 턴 시작 시 양측 마나 +1 · 마나/주문 중심 적 덱 · 적 HP +10
     - 5/10/15/20/30/50층 마일스톤(보석 · 골드 · 공방 아이템 · 팩 · 칭호) — md_tower_claimed 로 중복 수령 차단
     - 저장 키: md_tower_floor(도전 층) · md_tower_best(최고 클리어 층) · md_tower_claimed(수령 마일스톤) · md_tower_titles(칭호)
   · v90 ⚔️ 에린 로그라이크 원정 (Roguelike Expedition) — 내 덱 12장 · 총 10전 연속 원정 · HP 승계 · 유물 3택 1
     - 저장 키: md_expedition_run(진행 상태 · HP · 유물 · 출발 덱 스냅샷 · 시드) · md_expedition_best(최고 스테이지)
       · md_expedition_clears(완주 횟수) · md_expedition_titles(칭호) · md_expedition_claims(완주 보상 수령한 원정 ID · 중복 차단)
     - 10전 연속: 1~4전 입문 · 5전 중간보스(HP +8 · AI intermediate) · 10전 최종보스(HP +16 · AI master) · 유물 17종(중첩 가능)
     - engine.js state.meta.expedition 훅으로 유물 효과를 실제 전투에 반영 (첫 턴 자원 · 턴 마나/회복 · 소환 버프 · 주문 피해 · 죽음 환원 · 보호막)
   · v91 👹 주간 거대 보스 (World Boss Raid) — KST ISO 주(YYYY-Www) 시즌 · 매주 로테이션 5종 보스(HP 400 · 2속성 테마 · 전용 초상 · 특징 1줄)
     - 내 덱 12장으로 10턴(내 턴 기준) 최대 딜 도전 — 10턴 종료 시 즉시 결산, 400 HP 격파 시 처치 보너스 +100딜
     - 저장 키: md_raid_week(주간 시즌 기록 · best/attempts/clears/titles) · md_raid_best(이번 주 최고 딜) · md_raid_attempts(도전 횟수)
       · md_raid_claimed(주별 수령 키 'YYYY-Www:50' … 'YYYY-Www:part') — 중복 수령 절대 차단
     - 딜 구간 보상 5단계(50/120/220/320/400딜) · 첫 도전 참가 보상 200 G(주간 1회) · 칭호 「👹 거대 보스 토벌자」
     - 주간 서버 전체 딜 랭킹: 웹은 공개 MQTT 허브(hub/raid/{weekId}/{uid} retained), 미니앱은 Flask SQLite(raid_weekly · GET api/raid/rank · POST api/raid/submit)
     - engine.js state.meta.raid 훅: 보스에게 입힌 실제 누적 피해(raidDmg) · 내 턴 카운트 · 10턴 종료 결산(raidSettle · raidTurnLimit) · 보스 레벨업 없음(HP 400 고정)
   · v92 🏆 주간 제약 챌린지 (Weekly Constraint Challenge) — KST ISO 주 시즌 · 매주 제약 테마 6종 로테이션
     - 실시간 덱 조건 판정(1속성 · 코스트 3 이하 · 주문 6장+ · 크리처 9장+ · 일반·희귀만 · 삼원소 3속성) · AI 3연전(초급/중급/상급 HP 20/26/34)
     - 저장 키: md_challenge_week(prevWeekId/prevCleared 보존) · md_challenge_cleared · md_challenge_claimed(주별 키) · md_challenge_titles
     - 단계별 보상 1회 수령(800G·💎20 / 1,600G·💎40·📜 / 3,200G·💎80·🔨·🎒·칭호 🏆 제약의 파훼자)
   · v93 🏆 내 덱 도전 4종 모드 전용 신화 카드 4장 (874 → 878장 · endgameOnly · hiddenUntilOwned)
     - 🗼 무한의 탑 15층 마일스톤 → eg_tower_sovereign 「천공의 탑주: 아스테리온」 (빛 · 3/3/4코 · 8/20 · 10/26 · 13/32 · 수호 · 부활 1 · 등장 내 크리처 전체 최대·현재 체력 +3/+4/+5 · 매 내 턴 시작 시 빛 +1)
     - ⚔️ 에린 로그라이크 원정 10/10전 완주 → eg_expedition_pioneer 「에린의 개척자: 셀레스트」 (자연 · 3/3/4코 · 9/18 · 12/23 · 15/28 · 매복 · 관통 · 등장 자연 +2)
     - 👹 주간 거대 보스 400딜 격파 → eg_raid_slayer 「고룡 토벌자: 이그니스」 (골드 · 3/4/4코 · 11/19 · 14/25 · 17/31 · 관통 · 부활 1 · 등장 상대 영웅 3/5/7 피해 + 모든 적 크리처 2/3/4 피해)
     - 🏆 주간 제약 챌린지 3/3 상급 완주 → eg_challenge_breaker 「제약의 파훼자: 발타르」 (어둠 · 3/3/4코 · 10/18 · 13/23 · 16/29 · 관통 · 부활 1 · 등장 무작위 적 1명 파괴 + 모든 적 독 1/2 + 상대 자원 -1(Lv.2+) + 전체 2 피해(Lv.3))
     - 이미 보유 중이면 💎 +100 대체 지급 (중복 카드 0장) · v92 이전에 이미 조건을 달성·수령한 사용자는 각 모드 화면에서 1회 소급 수령
     - 저장 키: md_tower_card_v93 · md_expedition_card_v93 · md_raid_card_v93 · md_challenge_card_v93
   · v94 🤖 GM 연속 자동 — 승리 시 약 1.5초 카운트다운 후 다음 단계로 자동 진행 (MD.Orig.AutoContinue)
     - 🗼 무한의 탑 다음 층 자동 도전 · ⚔️ 원정 유물 3택 1 자동 선택→다음 전 · 🏆 제약 챌린지 다음 단계 자동 도전 · 패배/완주 시 정지 + 최종 결과 토스트
   · v99 🎫 내 덱 도전 4종 일일 도전 횟수 제한 + 💎 다이아 충전권 + 👑 GM 무제한 (EG.DailyLimit)
     - KST 매일 00:00 자동 충전: 🗼 무한의 탑 10회(전투 진입 시 1) · ⚔️ 원정 3회(새 런 시작 시 1 · 진행 중 런의 다음 전투는 추가 차감 없음) · 👹 거대 보스 3회(보스전 시작 시 1) · 🏆 제약 챌린지 5회(도전 전투 시작 시 1)
     - 💎 충전권: 탑 +5회 30 · 원정 +1회 40 · 거대 보스 +1회 30 · 제약 챌린지 +2회 25 (0회일 때 도전/충전 버튼 → 확인 모달 → 다이아 즉시 차감 · 횟수 즉시 +N)
     - 저장 키: md_eg_daily { date:'YYYY-MM-DD'(KST), used:{tower,expedition,raid,challenge}, bonus:{...} } — 날짜가 바뀌면 used·bonus 모두 0 리셋
     - 👑 관리자(GM · isOwner)는 4종 모두 횟수 차감 없이 무제한 (∞ 무제한 · 👑 GM 무제한 도전 배지)
     - AutoContinue 연속 자동 중 일반 유저가 0회가 되면 자동 정지 + "오늘 도전 횟수를 모두 사용했어요 · 💎 충전권으로 이어하기" 안내
   ------------------------------------------------------------
   · data.js · core.js 는 수정하지 않는다 (v89~v92). engine.js 는 state.meta.tower / state.meta.expedition / state.meta.raid 훅만 추가(v89 · v90 · v91).
   · v93: data.js(전용 카드 4장 추가) · core.js/dom.js/screens*.js/orig-*.js/web-api.js(endgameOnly 제외 필터 · 셀/배지) 만 추가 — engine.js 무변경.
   · 신규 DOM/CSS 는 모두 .orig-tower* / #orig-tower* / .orig-tms* / #orig-hub-tower / .orig-exp* / #orig-exp* / #orig-expedition* / .orig-raid* / #orig-raid* / #orig-hub-raid / .orig-chal* / #orig-chal* / #orig-hub-challenge / #orig-challenge / #orig-challenge-badge 접두사.
   ============================================================ */
(function (MD) {
  'use strict';
  const O = MD.Orig = MD.Orig || {};
  const EG = O.Endgame = O.Endgame || {};
  EG.VERSION = 'v106';

  const Core = () => MD.Core;
  const UI = () => MD.UI;
  const E = () => MD.Engine;
  const Store = () => MD.Store;
  const Packs = () => MD.Packs;
  const esc = (s) => (MD.UI && MD.UI.esc) ? MD.UI.esc(s) : String(s == null ? '' : s);
  const fmt = (n) => (Number(n) || 0).toLocaleString('ko-KR');
  function clickSfx() { try { const a = MD.Audio; if (a) { if (a.unlock) a.unlock(); if (a.click) a.click(); } } catch (e) { } }
  function toast(msg, ms) { try { if (MD.UI && MD.UI.toast) MD.UI.toast(msg, ms); } catch (e) { } }
  function rnd(n) { return Math.floor(Math.random() * n); }
  /* v94: 🤖 GM 연속 자동 헬퍼 — 승리 시 다음 단계 자동 진행 / 패배·완주 시 정지 안내 */
  function AC() { return (MD.Orig && MD.Orig.AutoContinue) ? MD.Orig.AutoContinue : null; }
  function autoContinue(opts) { const a = AC(); if (!a) return false; return a.schedule(opts); }
  function autoStop(msg) { const a = AC(); if (a) a.stopWithToast(msg); }

  /* ============================================================
     v99 — 🎫 내 덱 도전 4종 일일 도전 횟수 제한 + 💎 다이아 충전권 + 👑 GM 무제한 (EG.DailyLimit)
     · KST 매일 00:00 자동 충전 — 🗼 탑 10 · ⚔️ 원정 3 · 👹 거대 보스 3 · 🏆 제약 챌린지 5
     · 저장 키 md_eg_daily: { date:'YYYY-MM-DD'(KST), used:{tower,expedition,raid,challenge}, bonus:{...} }
       — 날짜(KST)가 바뀌면 used·bonus 모두 0 으로 리셋(당일 충전분은 그날까지만 유효)
     · 💎 충전권: 탑 +5회/30 · 원정 +1회/40 · 거대 보스 +1회/30 · 제약 챌린지 +2회/25 (다이아 즉시 차감 · 횟수 즉시 +N)
     · 👑 GM(isOwner)은 4종 모두 횟수 차감 없이 무제한 (∞ 무제한 · 👑 GM 무제한 도전 배지)
     ============================================================ */
  const DAILY = {
    KEY: 'md_eg_daily',
    MODES: ['tower', 'expedition', 'raid', 'challenge'],
    LIMITS: { tower: 10, expedition: 3, raid: 3, challenge: 5 },
    PACKS: {
      tower: { n: 5, gems: 30, icon: '🗼', name: '무한의 탑' },
      expedition: { n: 1, gems: 40, icon: '⚔️', name: '에린 로그라이크 원정' },
      raid: { n: 1, gems: 30, icon: '👹', name: '주간 거대 보스' },
      challenge: { n: 2, gems: 25, icon: '🏆', name: '주간 제약 챌린지' }
    },
    KST_OFF: 9 * 3600 * 1000, DAY_MS: 86400000,
    MSG_EMPTY: '오늘 도전 횟수를 모두 사용했어요 · 💎 충전권으로 이어하기'
  };
  function dlIsGm() { try { return !!(MD.Core && MD.Core.isOwner && MD.Core.isOwner()); } catch (e) { return false; } }
  function dlKstDate(ms) { const t = (ms == null ? Date.now() : Number(ms)); return new Date(t + DAILY.KST_OFF).toISOString().slice(0, 10); }
  function dlNextResetAt(ms) { const t = (ms == null ? Date.now() : Number(ms)); return (Math.floor((t + DAILY.KST_OFF) / DAILY.DAY_MS) + 1) * DAILY.DAY_MS - DAILY.KST_OFF; }
  function dlFmtReset(ms) {
    const rem = Math.max(0, dlNextResetAt(ms) - Date.now());
    const h = Math.floor(rem / 3600000), m = Math.floor((rem % 3600000) / 60000);
    if (h > 0) return h + '시간 ' + m + '분 후 자동 충전';
    return Math.max(1, m) + '분 후 자동 충전';
  }
  function dlZeroCounts() { return { tower: 0, expedition: 0, raid: 0, challenge: 0 }; }
  function dlNorm(raw) {
    const today = dlKstDate();
    const out = { date: today, used: dlZeroCounts(), bonus: dlZeroCounts() };
    if (raw && typeof raw === 'object' && String(raw.date) === today) {
      DAILY.MODES.forEach(function (m) {
        out.used[m] = Math.max(0, toInt(raw.used && raw.used[m], 0));
        out.bonus[m] = Math.max(0, toInt(raw.bonus && raw.bonus[m], 0));
      });
    }
    return out;
  }
  function dlRaw() { return tGet(DAILY.KEY, null); }
  /* 날짜(KST)가 바뀌었으면 used·bonus 0 리셋 후 저장 — 매일 00:00 자동 충전 */
  function dlLoadAndSync() {
    const raw = dlRaw(); const st = dlNorm(raw);
    if (!raw || typeof raw !== 'object' || String(raw.date) !== st.date || !raw.used || !raw.bonus) dlSave(st);
    return st;
  }
  function dlSave(st) { tSet(DAILY.KEY, st); return st; }
  function dlStatus(mode) {
    const lim = DAILY.LIMITS[mode] || 0; const pack = DAILY.PACKS[mode] || { n: 0, gems: 0 };
    const st = dlLoadAndSync();
    const gm = dlIsGm();
    const used = Math.max(0, toInt(st.used[mode], 0)), bonus = Math.max(0, toInt(st.bonus[mode], 0));
    const total = lim + bonus;
    const remaining = Math.max(0, total - used);
    const reset = dlNextResetAt();
    return { mode: mode, date: st.date, limit: lim, bonus: bonus, total: total, used: used, remaining: remaining,
      gm: gm, unlimited: gm, price: pack.gems, packN: pack.n, exhausted: remaining <= 0,
      nextResetAt: reset, remainingMs: Math.max(0, reset - Date.now()) };
  }
  function dlSummary() {
    const out = {};
    DAILY.MODES.forEach(function (m) { out[m] = dlStatus(m); });
    return out;
  }
  function dlCan(mode) { if (dlIsGm()) return true; return dlStatus(mode).remaining > 0; }
  function dlConsume(mode) {
    if (!DAILY.LIMITS[mode]) return { ok: false, reason: 'bad_mode' };
    if (dlIsGm()) return { ok: true, gm: true, consumed: false, remaining: Infinity };
    const st = dlLoadAndSync();
    const total = DAILY.LIMITS[mode] + Math.max(0, toInt(st.bonus[mode], 0));
    const used = Math.max(0, toInt(st.used[mode], 0));
    if (used >= total) return { ok: false, reason: 'limit', remaining: 0, status: dlStatus(mode) };
    st.used[mode] = used + 1;
    dlSave(st);
    const status = dlStatus(mode);
    return { ok: true, gm: false, consumed: true, remaining: status.remaining, status: status };
  }
  /* 💎 충전권 — 다이아 즉시 차감 후 오늘 보너스 횟수 +N (부족하면 거절) */
  function dlRecharge(mode) {
    const pack = DAILY.PACKS[mode];
    if (!pack || !DAILY.LIMITS[mode]) return { ok: false, reason: 'bad_mode' };
    const C = Core(); if (!C) return { ok: false, reason: 'no_core' };
    const gems = (C.wallet && Number(C.wallet.gems)) || 0;
    if (gems < pack.gems) return { ok: false, reason: 'gems', need: pack.gems, have: gems, short: pack.gems - gems, status: dlStatus(mode) };
    if (C.addGems) C.addGems(-pack.gems); else { C.wallet.gems = gems - pack.gems; if (C.saveWallet) C.saveWallet(); }
    const st = dlLoadAndSync();
    st.bonus[mode] = Math.max(0, toInt(st.bonus[mode], 0)) + pack.n;
    dlSave(st);
    const status = dlStatus(mode);
    return { ok: true, mode: mode, n: pack.n, gems: pack.gems, gemsBefore: gems, gemsAfter: gems - pack.gems, remaining: status.remaining, status: status };
  }
  /* 퀘스트 허브 컴팩트 배지 — 일반 🎫 N/M(0회면 붉게) · GM ∞ 무제한 */
  function dlBadgeHTML(mode) {
    const s = dlStatus(mode);
    if (s.gm) return '<span class="orig-dl-badge gm" id="orig-hub-daily-' + mode + '" data-mode="' + mode + '" data-gm="1" data-remaining="inf" data-limit="' + s.limit + '">👑 ∞ 무제한</span>';
    return '<span class="orig-dl-badge' + (s.exhausted ? ' zero' : '') + '" id="orig-hub-daily-' + mode + '" data-mode="' + mode + '" data-gm="0" data-remaining="' + s.remaining + '" data-limit="' + s.total + '" data-used="' + s.used + '" data-bonus="' + s.bonus + '">🎫 ' + s.remaining + '/' + s.total + '</span>';
  }
  /* 각 모드 상세 화면 상단 — 오늘 남은 도전 N/M회 + 자정 충전 안내 + 💎 +K회 충전 버튼 (GM: 👑 GM 무제한 도전) */
  function dlHeadHTML(mode) {
    const s = dlStatus(mode); const pack = DAILY.PACKS[mode];
    if (s.gm) {
      return '<section class="orig-dl-head gm" id="orig-dl-head-' + mode + '" data-mode="' + mode + '" data-gm="1" data-remaining="inf">' +
        '<div class="odh-top"><span class="odh-gm" id="orig-dl-gm-' + mode + '">👑 GM 무제한 도전</span>' +
        '<span class="odh-sub">' + esc(pack.icon + ' ' + pack.name) + ' — 관리자 계정은 횟수 차감 없이 무제한 도전</span></div>' +
      '</section>';
    }
    return '<section class="orig-dl-head' + (s.exhausted ? ' zero' : '') + '" id="orig-dl-head-' + mode + '" data-mode="' + mode + '" data-gm="0" data-remaining="' + s.remaining + '" data-limit="' + s.total + '" data-used="' + s.used + '" data-bonus="' + s.bonus + '">' +
      '<div class="odh-top">' +
        '<span class="odh-lb">🎫 오늘 남은 도전</span>' +
        '<span class="odh-count" id="orig-dl-count-' + mode + '">남은 <b>' + s.remaining + '</b> / ' + s.total + '회</span>' +
        (s.bonus > 0 ? '<span class="odh-bonus" id="orig-dl-bonus-' + mode + '">충전 +' + s.bonus + '회 포함</span>' : '') +
        '<button type="button" class="orig-dl-recharge" data-dl-recharge="' + mode + '" id="orig-dl-recharge-' + mode + '">💎 +' + pack.n + '회 충전</button>' +
      '</div>' +
      '<div class="odh-sub" id="orig-dl-sub-' + mode + '">매일 00:00(KST) 자동 충전 · ' + esc(dlFmtReset()) + ' · 💎 ' + pack.gems + '로 ' + esc(pack.icon + ' ' + pack.name) + ' +' + pack.n + '회</div>' +
    '</section>';
  }
  function dlRefreshView(mode) {
    try {
      if (UI().current !== 'story') return false;
      if (O.Quest && O.Quest.setView) O.Quest.setView(mode);
      UI().show('story');
      return true;
    } catch (e) { return false; }
  }
  /* 충전 확인 모달 — 0회 도전 버튼 · 💎 충전 버튼 · 다이아 부족 안내(상점/보유량) */
  function dlRechargeModal(mode, opts) {
    opts = opts || {};
    const pack = DAILY.PACKS[mode];
    if (!pack || !UI() || !UI().modal) return false;
    const s = dlStatus(mode);
    const C = Core();
    const gems = (C && C.wallet) ? (Number(C.wallet.gems) || 0) : 0;
    const enough = gems >= pack.gems;
    const empty = s.remaining <= 0;
    const afterRemain = s.remaining + pack.n;
    const title = enough ? (empty ? '🎫 오늘 남은 횟수가 없어요' : ('💎 ' + pack.icon + ' ' + pack.name + ' 충전')) : '💎 다이아가 부족해요';
    const sub = enough
      ? ('💎 ' + pack.gems + '로 ' + pack.icon + ' ' + pack.name + ' +' + pack.n + '회를 충전할까요?')
      : ('💎 ' + pack.gems + '로 +' + pack.n + '회를 충전하려면 다이아가 ' + (pack.gems - gems) + '개 더 필요해요. 상점에서 다이아를 충전해 주세요.');
    const wallet = enough
      ? ('보유 💎 <b>' + fmt(gems) + '</b> → 충전 후 <b>' + fmt(gems - pack.gems) + '</b> · 남은 횟수 <b>' + s.remaining + ' → ' + afterRemain + '</b>회')
      : ('보유 💎 <b class="odm-have">' + fmt(gems) + '</b> · 필요 💎 <b>' + fmt(pack.gems) + '</b> (' + (pack.gems - gems) + ' 부족)');
    const actions = enough
      ? '<button type="button" class="btn ghost orig-dl-close" id="orig-dl-modal-close">닫기</button>' +
        '<button type="button" class="btn orig-dl-buy" id="orig-dl-buy">💎 ' + pack.gems + ' ' + (empty ? '충전하고 도전 ▶' : '충전하기 ▶') + '</button>'
      : '<button type="button" class="btn ghost orig-dl-close" id="orig-dl-modal-close">닫기</button>' +
        '<button type="button" class="btn orig-dl-shop" id="orig-dl-shop">🛍 상점으로</button>';
    const html =
      '<div class="orig-dl-modal" id="orig-dl-recharge-modal" data-mode="' + esc(mode) + '" data-price="' + pack.gems + '" data-pack="' + pack.n + '" data-gems="' + gems + '" data-enough="' + (enough ? '1' : '0') + '" data-remaining="' + s.remaining + '" data-exhausted="' + (empty ? '1' : '0') + '">' +
        '<div class="odm-head"><span class="odm-eyebrow">DAILY LIMIT · 충전권</span>' +
          '<h3 class="odm-title" id="orig-dl-modal-title">' + esc(title) + '</h3>' +
          '<div class="odm-sub" id="orig-dl-modal-sub">' + esc(sub) + '</div></div>' +
        '<div class="odm-plan"><span class="odm-ico">' + esc(pack.icon) + '</span>' +
          '<span class="odm-body"><b>' + esc(pack.name + ' +' + pack.n + '회 충전권') + '</b>' +
          '<span>오늘 남은 도전 ' + s.remaining + ' / ' + s.total + '회 → 충전 후 ' + afterRemain + ' / ' + (s.total + pack.n) + '회</span></span>' +
          '<span class="odm-price">💎 ' + pack.gems + '</span></div>' +
        '<div class="odm-wallet' + (enough ? '' : ' short') + '" id="orig-dl-modal-wallet">' + wallet + '</div>' +
        '<div class="odm-actions">' + actions + '</div>' +
        '<div class="odm-note">충전한 횟수는 오늘(' + esc(dlKstDate()) + ', KST)까지만 유효 · 매일 00:00(KST) 기본 횟수 자동 충전</div>' +
      '</div>';
    UI().modal(html, { cls: 'orig-dl-modal-wrap', onMount: function (m) {
      const closeB = m.querySelector('#orig-dl-modal-close');
      if (closeB) closeB.onclick = function () { clickSfx(); UI().closeModal(); };
      const shopB = m.querySelector('#orig-dl-shop');
      if (shopB) shopB.onclick = function () { clickSfx(); UI().closeModal(); try { UI().show('shop'); } catch (e) { } };
      const buyB = m.querySelector('#orig-dl-buy');
      if (buyB) buyB.onclick = function () {
        clickSfx();
        const res = dlRecharge(mode);
        if (!res.ok) { toast(res.reason === 'gems' ? '💎 다이아가 부족해요' : '충전할 수 없어요', 2600); return; }
        UI().closeModal();
        toast('💎 ' + res.gems + '로 ' + pack.icon + ' ' + pack.name + ' +' + res.n + '회 충전 완료! (오늘 남은 ' + res.remaining + '회)', 3200);
        if (typeof opts.afterBuy === 'function') { try { opts.afterBuy(res); } catch (e) { } }
        else dlRefreshView(mode);
      };
    } });
    return true;
  }

  /* ============================================================
     v93 — 🏆 내 덱 도전 4종 모드 전용 신화 카드 4장 (endgameOnly · hiddenUntilOwned)
     · 각 모드의 해금 조건 달성 시 1장 지급 · 이미 보유 중이면 💎 +100 대체 지급
     · 소급 수령: v92 이전에 이미 조건을 달성·수령한 사용자를 위해 모드 화면에서 1회 수령
     ============================================================ */
  const EG_CARDS = {
    tower: { role: 'tower', id: 'eg_tower_sovereign', icon: '🗼', modeName: '무한의 탑', how: '15층 클리어 마일스톤', fallbackGems: 100, lockTxt: '15층 달성 시 획득' },
    expedition: { role: 'expedition', id: 'eg_expedition_pioneer', icon: '⚔️', modeName: '에린 로그라이크 원정', how: '10/10전 완주 보상', fallbackGems: 100, lockTxt: '10/10전 완주 시 획득' },
    raid: { role: 'raid', id: 'eg_raid_slayer', icon: '👹', modeName: '주간 거대 보스', how: '400딜 격파 보상', fallbackGems: 100, lockTxt: '400딜 격파 시 획득' },
    challenge: { role: 'challenge', id: 'eg_challenge_breaker', icon: '🏆', modeName: '주간 제약 챌린지', how: '3/3 상급 완주 보상', fallbackGems: 100, lockTxt: '3/3 상급 완주 시 획득' }
  };
  const EG_CARD_ROLES = ['tower', 'expedition', 'raid', 'challenge'];
  function egCardDef(role) { return EG_CARDS[role] || null; }
  function egCardObj(role) { const d = egCardDef(role); return (d && MD.CARD && MD.CARD[d.id]) || null; }
  function egCardName(role) { const def = egCardObj(role); const d = egCardDef(role); return def ? def.name : (d ? d.id : ''); }
  function egCardOwned(role) { const C = Core(); const d = egCardDef(role); return !!(C && d && C.hasCard && C.hasCard(d.id)); }
  /* 카드 1장 지급 — 이미 보유 중이면 💎 +100 대체 지급 (중복 카드 0장) */
  function egGrantRewardCard(role) {
    const C = Core(); const d = egCardDef(role);
    if (!C || !d || !MD.CARD || !MD.CARD[d.id]) return { ok: false, reason: 'no_card', role: role };
    const name = egCardName(role);
    if (C.hasCard(d.id)) {
      C.addGems(d.fallbackGems);
      return { ok: true, role: role, cardId: d.id, name: name, granted: false, replaced: true, gems: d.fallbackGems,
        txt: '🃏 ' + name + ' 이미 보유 중 → 💎 +' + d.fallbackGems + ' 대체 지급' };
    }
    const res = C.addCard(d.id);
    return { ok: true, role: role, cardId: d.id, name: name, granted: true, replaced: false, isNew: !!(res && res.isNew), gems: 0,
      txt: '🃏 모드 전용 신화 카드 「' + name + '」 획득!' };
  }
  function egCardStatsLine(def) {
    if (!def || !def.lv) return '';
    return def.lv.map(function (L, i) { return 'Lv.' + (i + 1) + ' ' + L.cost + '코 ' + L.atk + '/' + L.hp; }).join(' · ');
  }
  /* 모드 진입 화면 보상 섹션 — 전용 카드 썸네일 · 이름 · 신화 배지 · 능력치 요약 · '모드 전용 · 팩 획득 불가' 라벨 */
  function egCardRewardHTML(role, opt) {
    opt = opt || {};
    const d = egCardDef(role); if (!d) return '';
    const def = egCardObj(role);
    const owned = egCardOwned(role);
    const claimable = !!opt.claimable && !owned;
    const st = owned ? 'owned' : (claimable ? 'claimable' : 'locked');
    const artPath = (def && def.art) ? def.art : ('assets/cards/' + d.id + '.webp');
    const url = (MD.Art && MD.Art.url) ? MD.Art.url(artPath) : artPath;
    const attrDef = (MD.ATTRS && def) ? MD.ATTRS[def.attr] : null;
    const stateTxt = owned ? '✔ 보유 중' : (claimable ? '🎁 지금 획득 가능!' : '🔒 ' + (d.lockTxt || '조건 달성 시 획득'));
    const lv1 = (def && def.lv && def.lv[0]) ? def.lv[0] : {};
    return '<section class="orig-egc-card ' + st + '" id="orig-egc-' + role + '" data-role="' + role + '" data-card-id="' + d.id + '" data-owned="' + (owned ? '1' : '0') + '" data-state="' + st + '">' +
      '<div class="oec-head"><span class="oec-lb">🃏 모드 전용 신화 카드</span><span class="oec-state">' + esc(stateTxt) + '</span></div>' +
      '<div class="oec-body">' +
        '<span class="oec-thumb"><img src="' + esc(url) + '" data-art-path="' + esc(artPath) + '" alt="' + esc(def ? def.name : d.id) + '" draggable="false"><i class="oec-myth">신화</i></span>' +
        '<span class="oec-info">' +
          '<b class="oec-name">' + esc(def ? def.name : d.id) + '</b>' +
          '<span class="oec-meta">' + esc(((attrDef && attrDef.name) || '') + ' ' + (def ? def.attr : '') + ' · 크리처 · 신화') + '</span>' +
          '<span class="oec-stats">' + esc(egCardStatsLine(def)) + '</span>' +
          '<span class="oec-eff">' + esc(lv1.text || '') + '</span>' +
          '<span class="oec-labels"><em class="oec-only">' + esc(d.icon + ' ' + d.modeName + ' 전용') + '</em><em class="oec-nopack">팩 획득 불가</em><em class="oec-how">' + esc(opt.how || d.how) + '</em></span>' +
        '</span>' +
      '</div>' +
      (opt.extraHTML || '') +
    '</section>';
  }

  /* ============================================================
     1. 🗼 무한의 탑 — 상수 · 저장 · 층별 특수 룰 · 스케일링
     ============================================================ */
  const TOWER = {
    FLOOR_KEY: 'md_tower_floor', BEST_KEY: 'md_tower_best', CLAIMED_KEY: 'md_tower_claimed', TITLES_KEY: 'md_tower_titles', CARD_KEY: 'md_tower_card_v93',
    SEED_MUL: 7919, SEED_BASE: 104729 + 89,
    BASE_HP: 18, HP_PER_FLOOR: 2, BOSS_HP_BONUS: 10, HP_CAP: 200,
    GOLD_BASE: 150, GOLD_PER_FLOOR: 25, EXP_CLEAR: 30, EXP_MS: 50
  };
  const TOWER_ATTRS = ['G', 'M', 'L', 'D', 'N'];
  const TOWER_AI = {
    beginner: { id: 'beginner', key: 'easy', label: '쉬움' },
    intermediate: { id: 'intermediate', key: 'normal', label: '보통' },
    master: { id: 'master', key: 'hard', label: '어려움' }
  };
  /* 층별 마일스톤 — 5 · 10 · 15 · 20 · 30 · 50층 (중복 수령 절대 차단: md_tower_claimed) */
  const TOWER_MILESTONES = [
    { floor: 5, icon: '🎁', title: '탑의 등반가', titleIcon: '🗼', gold: 1000, gems: 30, items: [{ id: 'rate_scroll', n: 1 }], packs: [] },
    { floor: 10, icon: '🎁', title: '구름 위의 도전자', titleIcon: '☁️', gold: 2500, gems: 60, items: [{ id: 'artisan_hammer', n: 1 }], packs: [{ id: 'premium', n: 1 }] },
    { floor: 15, icon: '🎁', title: '하늘을 걷는 자', titleIcon: '🪜', gold: 4000, gems: 80, items: [{ id: 'rate_scroll', n: 2 }], packs: [{ id: 'premium', n: 1 }], card: 'tower', cardFallbackGems: 100 },
    { floor: 20, icon: '🎁', title: '폭풍의 정복자', titleIcon: '🌩️', gold: 6000, gems: 120, items: [{ id: 'protect_charm', n: 1 }], packs: [{ id: 'royal', n: 1 }] },
    { floor: 30, icon: '🎁', title: '천공의 지배자', titleIcon: '👑', gold: 10000, gems: 180, items: [{ id: 'artisan_hammer', n: 2 }, { id: 'protect_charm', n: 1 }], packs: [{ id: 'royal', n: 2 }] },
    { floor: 50, icon: '🎁', title: '무한의 탑 주인', titleIcon: '♾️', gold: 25000, gems: 300, items: [{ id: 'protect_charm', n: 2 }, { id: 'rate_scroll', n: 3 }], packs: [{ id: 'royal', n: 3 }] }
  ];

  function tGet(key, def) { try { const v = Store().get(key, def); return (v == null) ? def : v; } catch (e) { return def; } }
  function tSet(key, v) { try { Store().set(key, v); } catch (e) { } }
  function toInt(v, def) { const n = Math.floor(Number(v)); return isFinite(n) ? n : def; }
  function towerFloor() { const n = toInt(tGet(TOWER.FLOOR_KEY, 1), 1); return n >= 1 ? n : 1; }
  function towerBest() { const n = toInt(tGet(TOWER.BEST_KEY, 0), 0); return n >= 0 ? n : 0; }
  function saveTowerFloor(n) { tSet(TOWER.FLOOR_KEY, Math.max(1, toInt(n, 1))); }
  function saveTowerBest(n) { tSet(TOWER.BEST_KEY, Math.max(0, toInt(n, 0))); }
  function towerClaimed() {
    const a = tGet(TOWER.CLAIMED_KEY, []);
    if (!Array.isArray(a)) return [];
    return a.map(function (x) { return toInt(x, 0); }).filter(function (x) { return x > 0; });
  }
  function saveTowerClaimed(list) {
    const uniq = [];
    (list || []).forEach(function (x) { const n = toInt(x, 0); if (n > 0 && uniq.indexOf(n) < 0) uniq.push(n); });
    uniq.sort(function (a, b) { return a - b; });
    tSet(TOWER.CLAIMED_KEY, uniq);
  }
  function towerTitles() {
    const a = tGet(TOWER.TITLES_KEY, []);
    return Array.isArray(a) ? a.slice() : [];
  }
  function saveTowerTitles(list) { tSet(TOWER.TITLES_KEY, list.slice()); }
  function milestoneByFloor(floor) {
    const f = toInt(floor, 0);
    for (let i = 0; i < TOWER_MILESTONES.length; i++) { if (TOWER_MILESTONES[i].floor === f) return TOWER_MILESTONES[i]; }
    return null;
  }

  /* ---------- 층별 특수 룰 ----------
     ordinary: 특수 룰 없음 (내 덱으로 시원하게 돌파하는 템포)
     boss   : 5의 배수(10의 배수 제외) — 👑 보스 강화 (적 HP +10 · 매 턴 시작 시 적 랜덤 자원 +1)
     trial  : 10의 배수 — 🌀 주문 폭주 (양측 시작 자원 +1 · 매 턴 시작 시 양측 마나 +1 · 마나/주문 중심 적 덱 · 적 HP +10) */
  function towerRuleFor(floor) {
    const f = Math.max(1, toInt(floor, 1));
    if (f % 10 === 0) {
      return {
        id: 'trial', floor: f, icon: '🌀', name: '주문 폭주', tag: '시련층', short: '시련층 · 주문 폭주',
        desc: '양측 시작 자원 +1 · 매 턴 시작 시 양측 마나 +1 · 마나/주문 중심 적 덱 · 적 HP +10',
        hpBonus: TOWER.BOSS_HP_BONUS, enemyRes: 0, manaFlood: 1, startBonus: { me: 1, enemy: 1 }
      };
    }
    if (f % 5 === 0) {
      return {
        id: 'boss', floor: f, icon: '👑', name: '보스 강화', tag: '보스층', short: '보스층 · 보스 강화',
        desc: '적 시작 HP +10 · 매 턴 시작 시 적 랜덤 속성 자원 +1',
        hpBonus: TOWER.BOSS_HP_BONUS, enemyRes: 1, manaFlood: 0, startBonus: null
      };
    }
    return {
      id: 'normal', floor: f, icon: '🗼', name: '일반층', tag: '일반층', short: '일반층',
      desc: '특수 룰 없음 — 내 덱으로 시원하게 돌파',
      hpBonus: 0, enemyRes: 0, manaFlood: 0, startBonus: null
    };
  }

  /* 적 영웅 HP: 1층 18 → 매 층 +2 · 5층 단위 보스/시련층 +10 · 상한 200 */
  function towerEnemyHp(floor) {
    const f = Math.max(1, toInt(floor, 1));
    let hp = TOWER.BASE_HP + (f - 1) * TOWER.HP_PER_FLOOR;
    if (f % 5 === 0) hp += TOWER.BOSS_HP_BONUS;
    return Math.max(1, Math.min(TOWER.HP_CAP, hp));
  }

  /* AI 난이도: 1~4층 easy(beginner) → 5~9층 normal(intermediate) → 10층+ hard(master) */
  function towerAiFor(floor) {
    const f = Math.max(1, toInt(floor, 1));
    if (f >= 10) return TOWER_AI.master;
    if (f >= 5) return TOWER_AI.intermediate;
    return TOWER_AI.beginner;
  }

  /* ---------- 결정적 난수 (mulberry32) — 같은 층은 언제나 같은 상대 덱 ---------- */
  function towerSeed(floor) {
    const f = Math.max(1, toInt(floor, 1));
    return ((f * TOWER.SEED_MUL) + TOWER.SEED_BASE) >>> 0;
  }
  function towerRng(seed) {
    let a = (seed >>> 0);
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* 874장 카탈로그 풀 — 스토리 전용(보스) · 출석 · 이벤트 · 아레나 · 히든(미보유 마스킹) 전용 카드는 제외해
     스포일러/전용 등급이 AI 덱에 섞이지 않게 한다(수집 가능한 전체 카드 풀). */
  function towerPool() {
    return (MD.CARDS || []).filter(function (c) {
      return c && c.id && c.lv && c.lv[0] && c.attr && !c.storyOnly && !c.attendanceOnly && !c.eventOnly && !c.arenaOnly && !c.hiddenUntilOwned && !c.endgameOnly;   /* v93: 내 덱 도전 전용 카드는 AI 덱 풀에서도 제외 */
    });
  }
  /* 층수 구간별 등급 가중치 — 1~4층 입문(일반/희귀) → 5~9층 희귀/영웅급 → 10층+ 전설/신화 비중 상승 */
  function towerRarityWeights(floor) {
    const f = Math.max(1, toInt(floor, 1));
    if (f <= 4) return { common: 60, rare: 32, epic: 8, legend: 0, hero: 0, primordial: 0 };
    if (f <= 9) return { common: 6, rare: 40, epic: 42, legend: 12, hero: 0, primordial: 0 };
    if (f <= 19) return { common: 0, rare: 4, epic: 34, legend: 42, hero: 18, primordial: 2 };
    return { common: 0, rare: 0, epic: 24, legend: 36, hero: 30, primordial: 10 };
  }
  function towerThemeAttr(floor, rule) {
    const f = Math.max(1, toInt(floor, 1));
    const r = rule || towerRuleFor(f);
    if (r.id === 'trial') return 'M';                        /* 시련층은 마나 테마 고정 */
    return TOWER_ATTRS[(f - 1) % TOWER_ATTRS.length];
  }
  function towerWeightedPick(list, weights, rng) {
    let total = 0;
    for (let i = 0; i < list.length; i++) total += (weights[list[i].rarity] || 0);
    if (total <= 0) return list[Math.floor(rng() * list.length) % list.length];
    let x = rng() * total, acc = 0;
    for (let i = 0; i < list.length; i++) {
      acc += (weights[list[i].rarity] || 0);
      if (x < acc) return list[i];
    }
    return list[list.length - 1];
  }
  /* 적 덱 12장 — 결정적(층 고정) · 중복 0 · 최대 3속성 · 층수에 따라 강해짐 */
  function towerEnemyDeck(floor, ruleArg) {
    const f = Math.max(1, toInt(floor, 1));
    const rule = ruleArg || towerRuleFor(f);
    const rng = towerRng(towerSeed(f));
    const pool = towerPool();
    const weights = towerRarityWeights(f);
    const theme = towerThemeAttr(f, rule);
    const ti = TOWER_ATTRS.indexOf(theme);
    const second = TOWER_ATTRS[(ti + 2) % TOWER_ATTRS.length];
    const costCap = (f <= 2) ? 2 : (f <= 4 ? 3 : 99);        /* 입문 1~4층은 저코스트 위주 */
    const used = {};
    const picked = [];
    function candidates(attr, spellOnly) {
      const out = [];
      for (let i = 0; i < pool.length; i++) {
        const c = pool[i];
        if (used[c.id]) continue;
        if (attr && c.attr !== attr) continue;
        if (spellOnly === true && c.type !== 'spell') continue;
        if (spellOnly === false && c.type !== 'creature') continue;
        if (costCap < 99 && ((c.lv[0].cost || 0) > costCap)) continue;
        if ((weights[c.rarity] || 0) <= 0) continue;
        out.push(c);
      }
      return out;
    }
    function take(attr, spellOnly) {
      let cs = candidates(attr, spellOnly);
      if (!cs.length && spellOnly != null) cs = candidates(attr, null);
      if (!cs.length && attr) cs = candidates(null, spellOnly);
      if (!cs.length) cs = candidates(null, null);
      if (!cs.length) {
        /* 가중치 0 등급이라 아무도 없을 때(이론상 미도달) — 가중치 무시하고 하나 고른다 */
        for (let i = 0; i < pool.length && !cs.length; i++) { const c = pool[i]; if (!used[c.id] && (!attr || c.attr === attr)) cs.push(c); }
      }
      if (!cs.length) return false;
      const c = towerWeightedPick(cs, weights, rng);
      picked.push(c.id); used[c.id] = 1;
      return true;
    }
    if (rule.id === 'trial') {
      /* 시련층: 마나 테마 주문 7장 + 마나 크리처 3장 + 다른 속성 주문 2장 = 주문 9장 */
      for (let i = 0; i < 7; i++) take(theme, true);
      for (let i = 0; i < 3; i++) take(theme, false);
      for (let i = 0; i < 2; i++) take(second, true);
    } else {
      for (let i = 0; i < 8; i++) take(theme, null);
      for (let i = 0; i < 4; i++) take(second, null);
    }
    return picked;
  }

  function towerThemeName(attr) {
    const a = (MD.ATTRS && MD.ATTRS[attr]) ? MD.ATTRS[attr] : null;
    return a ? a.name : attr;
  }
  function towerEnemyInfo(floor) {
    const f = Math.max(1, toInt(floor, 1));
    const rule = towerRuleFor(f);
    const ai = towerAiFor(f);
    const deck = towerEnemyDeck(f, rule);
    const theme = towerThemeAttr(f, rule);
    const rar = { common: 0, rare: 0, epic: 0, legend: 0, hero: 0, primordial: 0 };
    let spells = 0;
    deck.forEach(function (id) { const c = MD.CARD[id] || (poolIndex()[id]); if (!c) return; if (rar[c.rarity] != null) rar[c.rarity]++; if (c.type === 'spell') spells++; });
    const names = { trial: '주문 폭주의 마도왕', boss: '탑의 수호 기사단장' };
    const name = (names[rule.id] || ('무한의 탑 ' + f + '층 수호자'));
    const img = 'assets/bg/portraits/boss' + (1 + ((f * 7) % 30)) + '.webp';
    return {
      floor: f, rule: rule, ai: ai, hp: towerEnemyHp(f), deck: deck, themeAttr: theme, themeName: towerThemeName(theme),
      rarity: rar, spells: spells, name: name, heroName: '🗼 무한의 탑 ' + f + '층',
      deckName: towerThemeName(theme) + ' 테마 · ' + rule.name, img: img
    };
  }
  let _poolIdx = null;
  function poolIndex() {
    if (_poolIdx && _poolIdx._n === (MD.CARDS || []).length) return _poolIdx;
    const m = { _n: (MD.CARDS || []).length };
    (MD.CARDS || []).forEach(function (c) { if (c && c.id) m[c.id] = c; });
    _poolIdx = m;
    return m;
  }

  function towerFloorReward(floor) {
    const f = Math.max(1, toInt(floor, 1));
    return {
      gold: TOWER.GOLD_BASE + f * TOWER.GOLD_PER_FLOOR,
      gems: (f % 10 === 0) ? 8 : (f % 5 === 0 ? 5 : 1),
      exp: TOWER.EXP_CLEAR
    };
  }

  function milestoneRewardText(ms) {
    if (!ms) return '';
    const C = Core();
    const parts = [];
    if (ms.gold) parts.push('💰 ' + fmt(ms.gold) + ' G');
    if (ms.gems) parts.push('💎 ' + ms.gems);
    (ms.items || []).forEach(function (it) {
      const d = (C && C.shopItem) ? C.shopItem(it.id) : null;
      parts.push(((d && d.icon) ? d.icon + ' ' : '🎒 ') + ((d && d.name) || it.id) + ' ×' + it.n);
    });
    (ms.packs || []).forEach(function (p) {
      const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {};
      parts.push('🎒 ' + (pk.short || pk.name || p.id) + ' ×' + p.n);
    });
    if (ms.card) parts.push('🃏 모드 전용 신화 「' + egCardName(ms.card) + '」');
    if (ms.title) parts.push('🏅 칭호 「' + (ms.titleIcon || '') + ' ' + ms.title + '」');
    return parts.join(' · ');
  }
  function nextMilestone() {
    const best = towerBest(); const claimed = towerClaimed();
    for (let i = 0; i < TOWER_MILESTONES.length; i++) {
      const ms = TOWER_MILESTONES[i];
      if (claimed.indexOf(ms.floor) < 0 && best < ms.floor) return ms;
    }
    for (let i = 0; i < TOWER_MILESTONES.length; i++) {
      const ms = TOWER_MILESTONES[i];
      if (claimed.indexOf(ms.floor) < 0) return ms;
    }
    return null;
  }

  /* ---------- 마일스톤 수령 — 중복 수령 절대 차단 (md_tower_claimed) ---------- */
  function towerClaimMilestone(floor) {
    const C = Core();
    const ms = milestoneByFloor(floor);
    if (!ms) return { ok: false, reason: 'no_ms', floor: floor };
    if (!C) return { ok: false, reason: 'no_core' };
    if (towerBest() < ms.floor) return { ok: false, reason: 'not_reached', need: ms.floor, best: towerBest() };
    const claimed = towerClaimed();
    if (claimed.indexOf(ms.floor) >= 0) return { ok: false, reason: 'already', floor: ms.floor };
    claimed.push(ms.floor);
    saveTowerClaimed(claimed);                  /* 지급 전에 먼저 기록 → 어떤 경로로도 중복 지급 0 */
    const rewards = [];
    if (ms.gold) { C.addGold(ms.gold); rewards.push({ txt: '💰 +' + fmt(ms.gold) + ' G' }); }
    if (ms.gems) { C.addGems(ms.gems); rewards.push({ txt: '💎 +' + ms.gems }); }
    (ms.items || []).forEach(function (it) {
      const r = (C.addItem ? C.addItem(it.id, it.n) : null);
      if (r && r.ok) {
        const d = (C.shopItem ? C.shopItem(it.id) : null) || {};
        rewards.push({ txt: ((d.icon) ? d.icon + ' ' : '🎒 ') + (d.name || it.id) + ' ×' + it.n });
      }
    });
    (ms.packs || []).forEach(function (p) {
      if (C.addOwnedPack && C.addOwnedPack(p.id, p.n)) {
        const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {};
        rewards.push({ txt: '🎒 ' + (pk.short || pk.name || p.id) + ' ×' + p.n });
      }
    });
    if (ms.title) {
      const tl = towerTitles();
      if (tl.indexOf(ms.title) < 0) { tl.push(ms.title); saveTowerTitles(tl); }
      rewards.push({ txt: '🏅 칭호 「' + (ms.titleIcon || '') + ' ' + ms.title + '」 획득!' });
    }
    if (ms.card) {
      const gr = egGrantRewardCard(ms.card);
      if (gr.ok) {
        rewards.push({ txt: gr.txt });
        if (ms.card === 'tower') tSet(TOWER.CARD_KEY, { done: 1, at: Date.now(), via: 'milestone' });
      }
    }
    try { C.addExp(TOWER.EXP_MS); rewards.push({ txt: '⭐ EXP +' + TOWER.EXP_MS }); } catch (e) { }
    return { ok: true, floor: ms.floor, ms: ms, rewards: rewards };
  }

  /* v93: 15층 마일스톤을 v92 이전에 이미 수령한 사용자 — 전용 카드 1회 소급 수령 */
  function towerCardBackfillDone() { const v = tGet(TOWER.CARD_KEY, null); return !!(v && (v.done || v.at)); }
  function towerCardBackfillNeeded() { return towerBest() >= 15 && towerClaimed().indexOf(15) >= 0 && !towerCardBackfillDone(); }
  function towerClaimCardBackfill() {
    if (!Core()) return { ok: false, reason: 'no_core' };
    if (towerCardBackfillDone()) return { ok: false, reason: 'already' };
    if (towerBest() < 15 || towerClaimed().indexOf(15) < 0) return { ok: false, reason: 'not_reached' };
    const gr = egGrantRewardCard('tower');
    if (!gr.ok) return { ok: false, reason: gr.reason };
    tSet(TOWER.CARD_KEY, { done: 1, at: Date.now(), via: 'backfill' });
    return { ok: true, floor: 15, grant: gr, rewards: [{ txt: gr.txt }] };
  }
  function towerClaimCardBackfillAndShow() {
    const r = towerClaimCardBackfill();
    if (!r.ok) { toast(r.reason === 'already' ? '15층 전용 카드는 이미 받았습니다' : '15층 마일스톤을 먼저 달성해야 합니다'); return r; }
    Packs().showResult({
      win: true, title: 'TOWER CARD REWARD',
      sub: '🃏 🗼 무한의 탑 15층 전용 신화 카드 — 소급 수령',
      rewards: r.rewards,
      buttons: [
        { label: '🗼 무한의 탑으로', cls: 'lg', onClick: function () { gotoView('tower'); } },
        { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
      ]
    });
    return r;
  }

  function towerClaimAndShow(floor) {
    const r = towerClaimMilestone(floor);
    if (!r.ok) {
      const msg = r.reason === 'already' ? '이미 ' + floor + '층 마일스톤을 받았습니다'
        : (r.reason === 'not_reached' ? (floor + '층을 클리어하면 받을 수 있습니다 (최고 ' + r.best + '층)') : '받을 수 없습니다');
      toast(msg);
      return r;
    }
    const ms = r.ms;
    Packs().showResult({
      win: true, title: 'TOWER MILESTONE',
      sub: '🎁 🗼 무한의 탑 ' + ms.floor + '층 마일스톤 — 🏅 ' + (ms.titleIcon || '') + ' ' + ms.title,
      rewards: r.rewards,
      buttons: [
        { label: '🗼 무한의 탑으로', cls: 'lg', onClick: function () { gotoView('tower'); } },
        { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
      ]
    });
    return r;
  }

  /* ============================================================
     2. 전투 시작 · 승패 처리
     ============================================================ */
  function gotoView(view) {
    /* v96: 결과창에서 연속 자동으로 화면을 옮길 때 이전 결과 오버레이가 남지 않게 */
    try { if (MD.Packs && MD.Packs.resultOpen && MD.Packs.resultOpen() && MD.Packs.hideResult) MD.Packs.hideResult(); } catch (e) { }
    const Q = O.Quest;
    if (Q && Q.setView) Q.setView(view || 'hub');
    try { UI().show('story'); } catch (e) { }
  }

  function towerStart(opts) {
    opts = opts || {};
    const C = Core(), E2 = E();
    if (!C || !E2) return false;
    const f = towerFloor();
    const deck = C.activeDeck ? C.activeDeck() : null;
    if (!deck) { toast('내 덱을 불러올 수 없습니다'); return false; }
    const errs = (C.validateDeck ? C.validateDeck(deck.cards) : []) || [];
    const unknown = (deck.cards || []).filter(function (id) { return !MD.CARD[id]; });
    if (errs.length || unknown.length) {
      toast('내 덱 오류 — ' + (errs[0] || '알 수 없는 카드가 포함되어 있습니다'));
      return false;
    }
    /* v99: 🎫 일일 도전 횟수 — 탑 전투 진입 시 1회 차감 (GM 은 무제한) */
    if (!dlCan('tower')) {
      if (!opts.auto) dlRechargeModal('tower', { afterBuy: function () { return towerStart(); } });
      return false;
    }
    const info = towerEnemyInfo(f);
    const rule = info.rule;
    const meta = {
      tower: {
        floor: f, rule: rule.id, ruleName: rule.name, ruleIcon: rule.icon, ruleDesc: rule.desc,
        enemyRes: rule.enemyRes || 0, manaFlood: rule.manaFlood || 0, startBonus: rule.startBonus || null,
        enemyHp: info.hp, aiTier: info.ai.key, theme: info.themeAttr
      },
      towerFloor: f, aiLevel: info.ai.id, deckRef: deck.key, deckCards: deck.cards.slice()
    };
    const stage = { no: f, title: '무한의 탑 ' + f + '층', bossName: info.name, quote: '', taunt: '', passiveText: '' };
    meta.stage = stage;
    let state;
    try {
      state = E2.newGame({
        seed: rnd(1e9) + 1, mode: 'tower', meta: meta,
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: deck.cards.slice(), deckName: deck.name, heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
        p1: { uid: 'tower_' + f, name: info.name, heroImg: info.img, heroName: info.heroName, deck: info.deck.slice(), deckName: info.deckName, isAI: true, ai: info.ai.id, bossHp: info.hp }
      });
    } catch (e) {
      console.error('tower newGame', e);
      toast('전투를 시작할 수 없습니다');
      return false;
    }
    /* v99: 전투 생성 성공 후 1회 차감 (GM 은 차감 없음) */
    const dres = dlConsume('tower');
    if (!dres.ok) {
      if (!opts.auto) dlRechargeModal('tower', { afterBuy: function () { return towerStart(); } });
      return false;
    }
    MD.Battle.start({
      state: state, myIdx: 0, mode: 'tower', meta: meta,
      onFinish: function (win, s) { towerFinish(f, win, s); },
      onForfeit: function () { }
    });
    return true;
  }

  function towerFinish(floor, win, s) {
    try {
      const f = Math.max(1, toInt(floor, 1));
      const C = Core();
      const cur = towerFloor();
      const info = towerEnemyInfo(f);
      const rule = info.rule;
      if (win) {
        /* 중복 처리 방어 — 이 층이 이미 넘어갔다면 보상을 다시 주지 않는다 */
        if (f !== cur) {
          Packs().showResult({
            win: true, title: 'VICTORY',
            sub: '🗼 무한의 탑 ' + f + '층 — 이미 클리어한 층입니다 (현재 도전 ' + cur + '층)',
            rewards: [],
            buttons: [
              { label: '🗼 무한의 탑으로', cls: 'lg', onClick: function () { gotoView('tower'); } },
              { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
            ]
          });
          return;
        }
        const rw = towerFloorReward(f);
        const rewards = [];
        const prevBest = towerBest();
        saveTowerFloor(f + 1);
        if (f > prevBest) saveTowerBest(f);
        if (rw.gold) { C.addGold(rw.gold); rewards.push({ txt: '💰 +' + fmt(rw.gold) + ' G' }); }
        if (rw.gems) { C.addGems(rw.gems); rewards.push({ txt: '💎 +' + rw.gems }); }
        try { C.addExp(rw.exp); rewards.push({ txt: '⭐ EXP +' + rw.exp }); } catch (e) { }
        const ms = milestoneByFloor(f);
        const msReady = !!(ms && towerClaimed().indexOf(ms.floor) < 0);
        if (f > prevBest) rewards.push({ txt: '🏔 최고 기록 갱신 — ' + f + '층!' + (f === 1 ? ' (첫 등반!)' : '') });
        else rewards.push({ txt: '🏔 최고 ' + prevBest + '층' });
        const next = f + 1;
        const nextRule = towerRuleFor(next);
        const buttons = [];
        if (msReady) buttons.push({ label: '🎁 ' + f + '층 마일스톤 받기', cls: 'lg', onClick: function () { towerClaimAndShow(f); } });
        buttons.push({ label: '▶ 다음 층 — ' + next + '층 ' + nextRule.icon + ' ' + nextRule.name, cls: msReady ? '' : 'lg', onClick: function () { gotoView('tower'); } });
        buttons.push({ label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } });
        Packs().showResult({
          win: true, title: 'VICTORY',
          sub: '🗼 무한의 탑 ' + f + '층 돌파! — ' + info.name + ' 격파 (' + rule.icon + ' ' + rule.name + ')'
            + (msReady ? ' · 🎁 ' + f + '층 마일스톤을 받으세요!' : ' · 🔓 ' + next + '층 해금!'),
          rewards: rewards, buttons: buttons
        });
        /* v94: 🔁 GM 연속 자동 — 승리 시 약 1.5초 카운트다운 후 다음 층 자동 도전
           v99: 일반 유저가 오늘 도전 횟수를 모두 사용했으면 자동 정지 + 충전권 안내 (GM 은 무제한) */
        if (dlCan('tower')) {
          autoContinue({ mode: 'tower', label: '무한의 탑 ' + next + '층 ' + nextRule.icon + ' ' + nextRule.name + ' 자동 도전', delay: 1500, run: function () { return towerStart({ auto: true }); } });
        } else {
          autoStop('🔁 연속 자동 정지 — 🗼 무한의 탑 ' + DAILY.MSG_EMPTY);
        }
      } else {
        const hints = {
          boss: '👑 보스 강화 — 적이 매 턴 랜덤 자원 +1을 얻는다. 빠르게 압박하거나 덱을 바꿔 보자.',
          trial: '🌀 주문 폭주 — 양측 시작 자원 +1 · 매 턴 양측 마나 +1. 주문이 강해진 시련층이다.',
          normal: '내 덱을 바꿔 다시 도전해 보자. 층수는 그대로 유지된다.'
        };
        Packs().showResult({
          win: false, title: 'DEFEAT',
          sub: '🗼 무한의 탑 ' + f + '층 — ' + info.name + '에게 패배했습니다 (층수 유지 · 바로 재도전)',
          rewards: [{ txt: '💬 ' + hints[rule.id] }],
          buttons: [
            { label: '다시 도전 (' + f + '층)', cls: 'lg', onClick: function () { towerStart(); } },
            { label: '덱 변경', cls: '', onClick: function () { try { UI().show('deck'); } catch (e) { } } },
            { label: '🗼 무한의 탑으로', cls: 'ghost', onClick: function () { gotoView('tower'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
          ]
        });
        /* v94: 🔁 GM 연속 자동 — 패배 시 정지 + 최종 도달 층 안내 */
        autoStop('🔁 연속 자동 정지 — 🗼 무한의 탑 최종 도달 ' + f + '층 (' + info.name + '에게 패배)');
      }
    } catch (e) {
      console.error('finishTowerBattle error', e);
      try {
        Packs().showResult({
          win: !!win, title: win ? 'VICTORY' : 'DEFEAT', sub: '무한의 탑 결과 처리 중 오류', rewards: [],
          buttons: [{ label: '🗼 무한의 탑으로', cls: 'lg', onClick: function () { gotoView('tower'); } }]
        });
      } catch (e2) { }
    }
  }

  /* ============================================================
     3. 화면 — 퀘스트 허브 요약 · 무한의 탑 진입 화면
     ============================================================ */
  function towerSummary() {
    const floor = towerFloor(); const best = towerBest();
    return { floor: floor, best: best, rule: towerRuleFor(floor), claimed: towerClaimed(), titles: towerTitles(), nextMs: nextMilestone() };
  }

  function attrChipsHTML(cards) {
    const C = Core();
    let set;
    try { set = (C && C.deckAttrSet) ? C.deckAttrSet(cards) : null; } catch (e) { set = null; }
    const arr = set ? TOWER_ATTRS.filter(function (a) { return set.has(a); }) : [];
    if (!arr.length) return '';
    return arr.map(function (a) {
      const inf = (MD.ATTRS && MD.ATTRS[a]) || { name: a, color: '#999' };
      return '<span class="otd-attr" style="--ac:' + esc(inf.color || '#999') + '" title="' + esc(inf.name || a) + ' 속성">' + esc(a) + '</span>';
    }).join('');
  }

  function msRowHTML(ms, best, claimed) {
    const isClaimed = claimed.indexOf(ms.floor) >= 0;
    const claimable = !isClaimed && best >= ms.floor;
    const st = isClaimed ? 'claimed' : (claimable ? 'claimable' : 'locked');
    const txt = milestoneRewardText(ms);
    let right;
    if (isClaimed) right = '<span class="orig-tms-state">✔ 수령 완료</span>';
    else if (claimable) right = '<button type="button" class="orig-tms-btn" data-ms-claim="' + ms.floor + '">🎁 받기 ▶</button>';
    else right = '<span class="orig-tms-state">🔒 ' + ms.floor + '층 필요</span>';
    const cdef = ms.card ? egCardObj(ms.card) : null;
    const cid = ms.card ? (egCardDef(ms.card) || {}).id : '';
    const cthumb = cdef ? '<span class="orig-tms-cthumb" data-card-id="' + esc(cid) + '" title="' + esc(cdef.name) + '"><img src="' + esc(MD.Art.cardUrl(cid)) + '" data-art-path="' + esc(cdef.art || ('assets/cards/' + cid + '.webp')) + '" alt="' + esc(cdef.name) + '"></span>' : '';
    return '<div class="orig-tms ' + st + '" data-ms-floor="' + ms.floor + '" data-state="' + st + '"' + (cdef ? (' data-ms-card="' + esc(cid) + '"') : '') + '>' +
      '<span class="orig-tms-ico">' + (isClaimed ? '✔' : (ms.icon || '🎁')) + '</span>' +
      '<span class="orig-tms-body"><b>' + ms.floor + '층 · ' + esc((ms.titleIcon || '') + ' ' + ms.title) + (cdef ? ' <em class="orig-tms-cardbadge">🃏 전용 신화</em>' : '') + '</b><span>' + esc(txt) + '</span></span>' +
      cthumb +
      right +
    '</div>';
  }

  function renderTower(el) {
    if (!el) return;
    const C = Core();
    const st = towerSummary();
    const f = st.floor, best = st.best;
    const rule = st.rule;
    const info = towerEnemyInfo(f);
    const deck = (C && C.activeDeck) ? C.activeDeck() : { name: '내 덱', cards: [] };
    const cards = (deck.cards || []).slice();
    const errs = ((C && C.validateDeck) ? C.validateDeck(cards) : []) || [];
    const unknown = cards.filter(function (id) { return !MD.CARD[id]; });
    const deckOk = !errs.length && !unknown.length;
    const rw = towerFloorReward(f);
    const prevBest = best;
    const ruleTitle = (rule.tag && rule.tag !== rule.name) ? (rule.tag + ' · ' + rule.name) : rule.name;
    const rarTxt = [['common', '일반'], ['rare', '희귀'], ['epic', '영웅급'], ['legend', '전설'], ['hero', '신화'], ['primordial', '태초']]
      .filter(function (p) { return info.rarity[p[0]] > 0; })
      .map(function (p) { return p[1] + ' ' + info.rarity[p[0]]; }).join(' · ');
    const cardsHTML = cards.map(function (id) {
      const c = MD.CARD[id];
      const nm = c ? c.name : id;
      const url = c ? MD.Art.cardUrl(id) : '';
      return '<span class="otd-card" title="' + esc(nm) + '"><img src="' + url + '" data-art-path="' + esc(c && c.art ? c.art : ('assets/cards/' + id + '.webp')) + '" alt="' + esc(nm) + '"></span>';
    }).join('');
    const msHTML = TOWER_MILESTONES.map(function (ms) { return msRowHTML(ms, best, st.claimed); }).join('');
    const titles = st.titles || [];
    const titleIconOf = {};
    TOWER_MILESTONES.forEach(function (ms) { if (ms.title) titleIconOf[ms.title] = ms.titleIcon || '🏅'; });
    const titlesHTML = titles.length
      ? ('<div class="orig-tower-titles" id="orig-tower-titles"><span class="ott-lb">🏅 획득 칭호</span>' +
         titles.map(function (t) { return '<span class="orig-tower-titlechip">' + esc(titleIconOf[t] || '🏅') + ' ' + esc(t) + '</span>'; }).join('') + '</div>')
      : '<div class="orig-tower-titles" id="orig-tower-titles"><span class="ott-lb">🏅 획득 칭호</span><span class="ott-none">아직 없음 — 5층 마일스톤부터</span></div>';
    const nextMs = st.nextMs;
    const nextMsTxt = nextMs ? ('다음 마일스톤: ' + nextMs.floor + '층 — ' + milestoneRewardText(nextMs)) : '모든 마일스톤 달성! 끝없이 더 높이 올라가자.';
    const towerCardOwned = egCardOwned('tower');
    const towerCardBackfill = towerCardBackfillNeeded();
    const towerCardHTML = egCardRewardHTML('tower', {
      claimable: best >= 15 && !towerCardOwned, how: '15층 클리어 마일스톤 보상 · 최초 1회',
      extraHTML: towerCardBackfill ? '<button type="button" class="orig-egc-claim" id="orig-tower-card-backfill">🃏 15층 전용 신화 카드 소급 수령 ▶</button>' : ''
    });

    el.innerHTML =
      '<div class="orig-quest orig-tower" id="orig-tower" data-view="tower" data-floor="' + f + '" data-best="' + best + '" data-rule="' + esc(rule.id) + '" data-deck-ok="' + (deckOk ? '1' : '0') + '" data-ai="' + esc(info.ai.key) + '" data-enemy-hp="' + info.hp + '">' +
        '<header class="orig-q-head orig-q-subhead">' +
          '<button type="button" class="orig-q-back" data-qback="hub" aria-label="퀘스트 허브로">◀</button>' +
          '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">ENDGAME · 내 덱 도전</div><h1 class="orig-q-title">🗼 무한의 탑</h1></div>' +
        '</header>' +
        dlHeadHTML('tower') +

        '<section class="orig-tower-hero" id="orig-tower-hero" data-floor="' + f + '" data-best="' + best + '">' +
          '<div class="orig-tower-stats">' +
            '<span class="orig-tower-stat best" id="orig-tower-best">최고 <b>' + best + '</b>층</span>' +
            '<span class="orig-tower-stat cur" id="orig-tower-cur">도전 <b>' + f + '</b>층</span>' +
            '<span class="orig-tower-stat ai" id="orig-tower-ai" data-ai="' + esc(info.ai.key) + '">AI <b>' + esc(info.ai.label) + '</b></span>' +
          '</div>' +
          '<div class="orig-tower-floorbig">' + f + '층 <small>— ' + esc(info.name) + ' · HP ' + info.hp + '</small></div>' +
          '<div class="orig-tower-rule rule-' + esc(rule.id) + '" id="orig-tower-rule" data-rule="' + esc(rule.id) + '" data-floor="' + f + '">' +
            '<span class="otr-ico">' + esc(rule.icon) + '</span>' +
            '<span class="otr-body"><b>' + esc(ruleTitle) + '</b><span>' + esc(rule.desc) + '</span></span>' +
          '</div>' +
        '</section>' +

        '<section class="orig-tower-deck' + (deckOk ? '' : ' bad') + '" id="orig-tower-deck" data-deck-ok="' + (deckOk ? '1' : '0') + '" data-deck-key="' + esc(deck.key || '') + '">' +
          '<div class="otd-head">' +
            '<span class="otd-lb">내 덱</span>' +
            '<b class="otd-name" id="orig-tower-deck-name">' + esc(deck.name || '내 덱') + '</b>' +
            '<span class="otd-attrs" id="orig-tower-deck-attrs">' + attrChipsHTML(cards) + '</span>' +
            '<button type="button" class="orig-tower-deckbtn" id="orig-tower-change-deck">덱 변경</button>' +
          '</div>' +
          (deckOk ? '' : '<div class="otd-err" id="orig-tower-deck-err">⚠ 덱 오류 — ' + esc(errs[0] || '알 수 없는 카드가 포함되어 있습니다') + ' · 덱을 바꿔 주세요</div>') +
          '<div class="otd-cards" id="orig-tower-deck-cards">' + cardsHTML + '</div>' +
        '</section>' +

        '<section class="orig-tower-enemy" id="orig-tower-enemy" data-theme="' + esc(info.themeAttr) + '" data-enemy-hp="' + info.hp + '">' +
          '<img class="ote-portrait" src="' + MD.Art.url(info.img) + '" data-art-path="' + esc(info.img) + '" alt="">' +
          '<span class="ote-body">' +
            '<span class="ote-lb">' + esc(rule.icon) + ' ' + f + '층 상대 — ' + esc(info.themeName) + ' 테마 덱</span>' +
            '<b>' + esc(info.name) + '</b>' +
            '<span>적 영웅 HP ' + info.hp + ' · AI ' + esc(info.ai.label) + ' · ' + esc(rarTxt) + ' · 주문 ' + info.spells + '장</span>' +
          '</span>' +
        '</section>' +

        '<div class="orig-tower-rw" id="orig-tower-rw">' +
          '<span>클리어 보상</span><b>💰 ' + fmt(rw.gold) + ' G · 💎 ' + rw.gems + ' · ⭐ EXP ' + rw.exp + '</b>' +
        '</div>' +

        '<button type="button" class="orig-tower-start" id="orig-tower-start"' + (deckOk ? '' : ' disabled') + '>⚔ ' + f + '층 도전 ▶ <small>' + esc(rule.icon + ' ' + rule.name) + '</small></button>' +

        '<section class="orig-tower-mswrap" id="orig-tower-ms">' +
          '<div class="orig-tower-mshead"><b>🎁 층별 마일스톤</b><span>' + esc(nextMsTxt) + '</span></div>' +
          msHTML +
        '</section>' +
        towerCardHTML +
        titlesHTML +
        '<div class="orig-q-foot">내 덱 12장으로 끝없이 오르는 무한의 탑 — 패배해도 층은 그대로, 덱을 바꿔 다시 도전! · 5층마다 👑 보스층 · 10층마다 🌀 시련층</div>' +
      '</div>';

    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-qback],[data-ms-claim],#orig-tower-card-backfill,#orig-tower-start,#orig-tower-change-deck,[data-dl-recharge]') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.qback === 'hub') { gotoView('hub'); return; }
      if (t.getAttribute('data-dl-recharge')) { dlRechargeModal(t.getAttribute('data-dl-recharge')); return; }
      if (t.id === 'orig-tower-change-deck') { try { UI().show('deck'); } catch (e2) { } return; }
      if (t.id === 'orig-tower-start') {
        if (t.disabled || !deckOk) { toast('내 덱을 먼저 확인해 주세요'); return; }
        towerStart(); return;
      }
      if (t.getAttribute('data-ms-claim')) { towerClaimAndShow(Number(t.getAttribute('data-ms-claim'))); return; }
      if (t.id === 'orig-tower-card-backfill') { towerClaimCardBackfillAndShow(); return; }
    };
  }

  /* ---------- 공개 API ---------- */
  EG.Tower = {
    KEYS: TOWER, MILESTONES: TOWER_MILESTONES,
    FLOOR_KEY: TOWER.FLOOR_KEY, BEST_KEY: TOWER.BEST_KEY, CLAIMED_KEY: TOWER.CLAIMED_KEY, TITLES_KEY: TOWER.TITLES_KEY, CARD_KEY: TOWER.CARD_KEY,
    cardBackfillDone: towerCardBackfillDone, cardBackfillNeeded: towerCardBackfillNeeded, claimCardBackfill: towerClaimCardBackfill, claimCardBackfillAndShow: towerClaimCardBackfillAndShow,
    floor: towerFloor, best: towerBest, saveFloor: saveTowerFloor, saveBest: saveTowerBest,
    claimed: towerClaimed, saveClaimed: saveTowerClaimed, titles: towerTitles,
    milestones: function () { return TOWER_MILESTONES.slice(); }, milestoneByFloor: milestoneByFloor, nextMilestone: nextMilestone,
    claimMilestone: towerClaimMilestone, claimAndShow: towerClaimAndShow, claimRewardText: milestoneRewardText,
    ruleFor: towerRuleFor, seed: towerSeed, rng: towerRng, pool: towerPool, poolSize: function () { return towerPool().length; },
    rarityWeights: towerRarityWeights, themeAttr: towerThemeAttr, enemyDeck: towerEnemyDeck, enemyHp: towerEnemyHp,
    aiFor: towerAiFor, enemyInfo: towerEnemyInfo, floorReward: towerFloorReward,
    start: towerStart, finish: towerFinish, render: renderTower, summary: towerSummary,
    rewardText: function (f) { const r = towerFloorReward(f); return '💰 ' + fmt(r.gold) + ' G · 💎 ' + r.gems + ' · ⭐ EXP ' + r.exp; }
  };
  EG.towerSummary = towerSummary;
  EG.towerRuleFor = towerRuleFor;
  EG.towerEnemyDeck = towerEnemyDeck;
  EG.towerEnemyHp = towerEnemyHp;
  EG.towerStart = towerStart;

  /* ============================================================
     4. ⚔️ 에린 로그라이크 원정 (v90 · Roguelike Expedition)
        — 내 덱 12장 · 총 10전 연속 원정 · HP 승계 · 전투 승리마다 유물 3택 1
     ============================================================ */
  const EXP = {
    STAGES: 10, MID_STAGE: 5, FINAL_STAGE: 10,
    RUN_KEY: 'md_expedition_run', BEST_KEY: 'md_expedition_best', CLEARS_KEY: 'md_expedition_clears', TITLES_KEY: 'md_expedition_titles', CLAIMS_KEY: 'md_expedition_claims', CARD_KEY: 'md_expedition_card_v93',
    BASE_HP: 25, HP_BASE: 16, HP_PER_STAGE: 2, MID_HP_BONUS: 8, FINAL_HP_BONUS: 16,
    GOLD_BASE: 120, GOLD_PER_STAGE: 30, PARTIAL_GOLD: 100,
    WIN_HEAL: 6, MAX_HP_UP: 5, SEED_ADD: 90, SEED_MUL: 31, SHIELD: 3,
    COMPLETE: { gold: 5000, gems: 100, items: [{ id: 'artisan_hammer', n: 1 }, { id: 'rate_scroll', n: 1 }], packs: [{ id: 'royal', n: 1 }], title: '⚔️ 에린 원정대장', exp: 200, card: 'expedition', cardFallbackGems: 100 }
  };
  const EXP_STAGES = [
    { s: 1, icon: '🌿', name: '숲의 도적떼' },
    { s: 2, icon: '🕸', name: '폐허의 고블린' },
    { s: 3, icon: '🐺', name: '붉은 늑대 무리' },
    { s: 4, icon: '🗿', name: '고대 유적의 골렘' },
    { s: 5, icon: '☠', name: '유적의 수호 기사', boss: true },
    { s: 6, icon: '🕷', name: '어둠의 사제' },
    { s: 7, icon: '🌩', name: '폭풍의 마도사' },
    { s: 8, icon: '🔥', name: '용암의 비룡' },
    { s: 9, icon: '⚔', name: '심연의 기사단' },
    { s: 10, icon: '👑', name: '에린의 심판자', boss: true, final: true }
  ];
  /* 원정 전용 유물 17종 — 모두 engine.js state.meta.expedition 훅으로 실제 전투에 반영 · max = 중첩 상한 */
  const EXP_RELICS = [
    { id: 'first_res', icon: '🍀', name: '개척자의 나침반', eff: '첫 턴 시작 시 무작위 덱 속성 자원 +1', max: 2 },
    { id: 'start_mana', icon: '⭐', name: '마력의 잔불', eff: '첫 턴 시작 시 마나 +2', max: 2 },
    { id: 'turn_mana', icon: '💧', name: '마나의 크리스탈', eff: '매 내 턴 시작 시 마나 +1', max: 2 },
    { id: 'turn_heal', icon: '💗', name: '생명의 샘', eff: '매 내 턴 시작 시 영웅 HP +2 회복', max: 2 },
    { id: 'max_hp_up', icon: '🛡', name: '강철의 서약', eff: '최대 HP +5 & 즉시 5 회복', max: 2 },
    { id: 'win_heal', icon: '🌙', name: '승리의 잔향', eff: '전투 승리 시 HP +6 회복', max: 2 },
    { id: 'first_heal', icon: '🌅', name: '아침 이슬의 축복', eff: '전투 시작 시 HP +4 회복', max: 2 },
    { id: 'start_enemy_dmg', icon: '🗡', name: '선제 일격', eff: '전투 시작 시 적 영웅 HP -4', max: 2 },
    { id: 'summon_atk', icon: '⚔', name: '용맹의 깃발', eff: '아군 크리처 소환 시 공격력 +1', max: 3 },
    { id: 'summon_hp', icon: '🌿', name: '생명의 뿌리', eff: '아군 크리처 소환 시 HP +2', max: 3 },
    { id: 'summon_def', icon: '🧱', name: '수호의 갑옷', eff: '아군 크리처 소환 시 방어 +1', max: 3 },
    { id: 'summon_res', icon: '🔗', name: '에린의 결속', eff: '아군 크리처 소환 시 그 속성 자원 +1', max: 2 },
    { id: 'first_def', icon: '🪨', name: '철벽의 문장', eff: '첫 턴에 소환한 내 크리처 방어 +1', max: 2 },
    { id: 'spell_dmg', icon: '🔮', name: '주문 폭주의 고서', eff: '내 주문 사용 시 적 영웅에게 1 피해', max: 3 },
    { id: 'spell_heal', icon: '📜', name: '치유의 주문서', eff: '내 주문 사용 시 영웅 HP +1 회복', max: 2 },
    { id: 'death_res', icon: '💀', name: '죽음의 환원', eff: '내 크리처가 죽을 때 랜덤 자원 +1', max: 2 },
    { id: 'hero_shield', icon: '✨', name: '수호의 성광', eff: '전투 시작 시 내 영웅 보호막 3 (피해 흡수)', max: 2 }
  ];

  /* ---------- 저장 ---------- */
  function exBest() { const n = toInt(tGet(EXP.BEST_KEY, 0), 0); return Math.max(0, Math.min(EXP.STAGES, n)); }
  function exSaveBest(n) { tSet(EXP.BEST_KEY, Math.max(0, Math.min(EXP.STAGES, toInt(n, 0)))); }
  function exClears() { const n = toInt(tGet(EXP.CLEARS_KEY, 0), 0); return n > 0 ? n : 0; }
  function exSaveClears(n) { tSet(EXP.CLEARS_KEY, Math.max(0, toInt(n, 0))); }
  function exTitles() { const a = tGet(EXP.TITLES_KEY, []); return Array.isArray(a) ? a.slice() : []; }
  function exSaveTitles(list) { tSet(EXP.TITLES_KEY, (list || []).slice()); }
  function exClaims() { const a = tGet(EXP.CLAIMS_KEY, []); return Array.isArray(a) ? a.slice() : []; }

  function exRun() {
    const r = tGet(EXP.RUN_KEY, null);
    if (!r || typeof r !== 'object') return null;
    const stage = toInt(r.stage, 0);
    if (stage < 1 || stage > EXP.STAGES) return null;
    let maxHp = toInt(r.maxHp, EXP.BASE_HP); if (maxHp < EXP.BASE_HP) maxHp = EXP.BASE_HP;
    let hp = toInt(r.hp, maxHp); if (hp < 1) hp = 1; if (hp > maxHp) hp = maxHp;
    const relics = Array.isArray(r.relics) ? r.relics.filter(function (x) { return typeof x === 'string'; }) : [];
    const deck = Array.isArray(r.deck) ? r.deck.slice(0, 12) : [];
    const pending = Array.isArray(r.pending) ? r.pending.filter(function (x) { return typeof x === 'string'; }).slice(0, 3) : null;
    return {
      id: r.id || ('ex' + toInt(r.startedAt, 1)), stage: stage, cleared: Math.max(0, Math.min(EXP.STAGES, toInt(r.cleared, stage - 1))),
      hp: hp, maxHp: maxHp, relics: relics, deck: deck, deckName: r.deckName || '내 덱', deckKey: r.deckKey || '',
      seed: toInt(r.seed, 9090), pending: (pending && pending.length) ? pending : null, startedAt: toInt(r.startedAt, Date.now())
    };
  }
  function exSaveRun(run) {
    try {
      if (!run) { Store().del(EXP.RUN_KEY); return; }
      Store().set(EXP.RUN_KEY, run);
    } catch (e) { }
  }
  function exRelicById(id) {
    for (let i = 0; i < EXP_RELICS.length; i++) { if (EXP_RELICS[i].id === id) return EXP_RELICS[i]; }
    return null;
  }
  function exCountsFromArr(arr) {
    const m = {};
    (arr || []).forEach(function (id) { if (id) m[id] = (m[id] || 0) + 1; });
    return m;
  }
  function exCountsOf(run) { return exCountsFromArr(run ? run.relics : []); }
  function exRelicCountOf(run, id) { const c = exCountsOf(run); return c[id] || 0; }
  function exRelicCountMap(map) {
    let n = 0; const m = (map && typeof map === 'object') ? map : {};
    Object.keys(m).forEach(function (k) { const v = Math.floor(Number(m[k]) || 0); if (v > 0) n += v; });
    return n;
  }
  /* 보유 유물 목록 한 줄 (전투 배지 탭 토스트 · 화면 공용) — 배열/카운트맵 모두 허용 */
  function exRelicSummaryText(relics) {
    const counts = Array.isArray(relics) ? exCountsFromArr(relics) : (relics && typeof relics === 'object' ? relics : {});
    const parts = [];
    EXP_RELICS.forEach(function (r) { const n = Math.floor(Number(counts[r.id]) || 0); if (n > 0) parts.push(r.icon + ' ' + r.name + (n > 1 ? ' ×' + n : '')); });
    return parts.join(' · ');
  }

  /* ---------- 스테이지 정의 · 결정적 시드 ---------- */
  function exStageDef(stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    for (let i = 0; i < EXP_STAGES.length; i++) { if (EXP_STAGES[i].s === s) return EXP_STAGES[i]; }
    return EXP_STAGES[s - 1] || EXP_STAGES[0];
  }
  function exSeed(seed, stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    return ((((toInt(seed, 1) >>> 0) * EXP.SEED_MUL) + (s * TOWER.SEED_MUL) + EXP.SEED_ADD) >>> 0);
  }
  function exRarityWeights(stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    if (s <= 3) return { common: 55, rare: 35, epic: 10, legend: 0, hero: 0, primordial: 0 };
    if (s <= 6) return { common: 8, rare: 42, epic: 40, legend: 10, hero: 0, primordial: 0 };
    if (s <= 9) return { common: 0, rare: 6, epic: 36, legend: 40, hero: 16, primordial: 2 };
    return { common: 0, rare: 0, epic: 22, legend: 34, hero: 34, primordial: 10 };
  }
  function exThemeAttr(seed, stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    const i = Math.abs((toInt(seed, 1) + (s - 1))) % TOWER_ATTRS.length;
    return TOWER_ATTRS[i];
  }
  function exEnemyHp(stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    let hp = EXP.HP_BASE + (s - 1) * EXP.HP_PER_STAGE;
    if (s === EXP.MID_STAGE) hp += EXP.MID_HP_BONUS;
    if (s === EXP.FINAL_STAGE) hp += EXP.FINAL_HP_BONUS;
    return hp;
  }
  function exAiFor(stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    if (s >= EXP.FINAL_STAGE) return TOWER_AI.master;
    if (s >= EXP.MID_STAGE) return TOWER_AI.intermediate;
    return TOWER_AI.beginner;
  }
  /* 874장 수집 풀(towerPool — 스토리 전용·출석·이벤트·아레나·히든 마스킹 제외)에서 12장 결정적 생성 (중복 0 · 테마 8 + 보조 4) */
  function exEnemyDeck(seed, stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    const rng = towerRng(exSeed(seed, s));
    const pool = towerPool();
    const weights = exRarityWeights(s);
    const theme = exThemeAttr(seed, s);
    const ti = TOWER_ATTRS.indexOf(theme);
    const second = TOWER_ATTRS[(ti + 2) % TOWER_ATTRS.length];
    const used = {};
    const picked = [];
    function gather(a) {
      const out = [];
      for (let i = 0; i < pool.length; i++) {
        const c = pool[i];
        if (used[c.id] || (weights[c.rarity] || 0) <= 0) continue;
        if (a && c.attr !== a) continue;
        out.push(c);
      }
      return out;
    }
    function pick(attr) {
      let cs = gather(attr);
      if (!cs.length) cs = gather(null);
      if (!cs.length) {
        for (let i = 0; i < pool.length && !cs.length; i++) { const c = pool[i]; if (!used[c.id]) cs.push(c); }
      }
      if (!cs.length) return;
      const c = towerWeightedPick(cs, weights, rng);
      picked.push(c.id); used[c.id] = 1;
    }
    for (let i = 0; i < 8; i++) pick(theme);
    for (let i = 0; i < 4; i++) pick(second);
    for (let i = 0; i < pool.length && picked.length < 12; i++) { const c = pool[i]; if (!used[c.id]) { picked.push(c.id); used[c.id] = 1; } }
    return picked;
  }
  function exEnemyInfo(seed, stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    const def = exStageDef(s);
    const ai = exAiFor(s);
    const deck = exEnemyDeck(seed, s);
    const theme = exThemeAttr(seed, s);
    const hp = exEnemyHp(s);
    const rar = { common: 0, rare: 0, epic: 0, legend: 0, hero: 0, primordial: 0 };
    let spells = 0;
    deck.forEach(function (id) { const c = MD.CARD[id] || poolIndex()[id]; if (!c) return; if (rar[c.rarity] != null) rar[c.rarity]++; if (c.type === 'spell') spells++; });
    const img = 'assets/bg/portraits/boss' + (1 + ((Math.abs(toInt(seed, 1)) + s * 7) % 30)) + '.webp';
    const bossLabel = def.final ? '최종보스' : (def.boss ? '중간보스' : '');
    return {
      stage: s, def: def, icon: def.icon, name: def.name, boss: !!def.boss, final: !!def.final, bossLabel: bossLabel,
      ai: ai, hp: hp, deck: deck, themeAttr: theme, themeName: towerThemeName(theme), rarity: rar, spells: spells,
      heroName: '⚔️ 에린 원정 ' + s + '/10전', deckName: towerThemeName(theme) + ' 테마 · ' + def.name, img: img
    };
  }
  function exStageReward(stage) {
    const s = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
    return { gold: EXP.GOLD_BASE + s * EXP.GOLD_PER_STAGE, gems: (s % 5 === 0) ? 5 : 1 };
  }
  function exCompleteText() {
    const c = EXP.COMPLETE;
    return '💰 ' + fmt(c.gold) + ' G · 💎 ' + c.gems + ' · 🔨 장인의 망치 ×1 · 📜 확률 상승 주문서 ×1 · 🎒 황실 전설 팩 ×1 · 🏅 칭호 「' + c.title + '」 · 🃏 모드 전용 신화 「' + egCardName('expedition') + '」';
  }

  /* ---------- 유물 3택 1 ---------- */
  function exOfferRelics(run) {
    const owned = exCountsOf(run);
    const avail = EXP_RELICS.filter(function (r) { return (owned[r.id] || 0) < r.max; });
    const rng = towerRng((exSeed(run ? run.seed : 1, run ? run.stage : 1) ^ 0x5bd1e995) >>> 0);
    const arr = avail.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1)) % (i + 1);
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr.slice(0, 3).map(function (r) { return r.id; });
  }

  function exOpenRelicModal() {
    const run = exRun();
    if (!run || !run.pending || !run.pending.length) { toast('선택할 유물이 없습니다'); return false; }
    const offers = run.pending.map(exRelicById).filter(function (x) { return !!x; });
    if (!offers.length) { toast('선택할 유물이 없습니다'); return false; }
    const html =
      '<div class="orig-ex-relicmodal" id="orig-expedition-relic-modal" data-stage="' + run.stage + '" data-count="' + offers.length + '">' +
        '<div class="oerm-head"><span class="oerm-eyebrow">EXPEDITION REWARD</span><h3 class="oerm-title">🎁 유물 3택 1</h3>' +
          '<div class="oerm-sub">전투 승리 보상 — 유물 1개를 선택하면 ' + run.stage + '/10전으로 이어집니다</div></div>' +
        '<div class="oerm-cards">' +
          offers.map(function (r) {
            const n = exRelicCountOf(run, r.id);
            return '<button type="button" class="orig-ex-reliccard" data-relic="' + esc(r.id) + '">' +
              '<span class="oer-ico">' + esc(r.icon) + '</span>' +
              '<span class="oer-body"><b class="oer-name">' + esc(r.name) + '</b><span class="oer-eff">' + esc(r.eff) + '</span></span>' +
              (n > 0 ? '<span class="oer-stack">보유 ' + n + '/' + r.max + '</span>' : '') +
            '</button>';
          }).join('') +
        '</div>' +
        '<div class="oerm-foot">✔ 선택한 유물은 이번 원정이 끝날 때까지 유지됩니다' + (run.relics.length ? (' · 현재 유물 ' + run.relics.length + '개') : '') + '</div>' +
      '</div>';
    /* 모달은 원정 화면 위에 띄운다 — 전투 화면(결과 오버레이 직후)의 안전망이 결과 화면을 다시 덮지 않도록 먼저 원정 화면으로 이동 */
    if (UI().current === 'battle') gotoView('expedition');
    UI().modal(html, {
      cls: 'orig-ex-relic-modal-wrap', noClose: true, backdropClose: false,
      onMount: function (m) {
        m.querySelectorAll('.orig-ex-reliccard').forEach(function (b) {
          b.onclick = function () { clickSfx(); exPickRelic(b.dataset.relic); };
        });
        /* v94: 🔁 GM 연속 자동 — 유물 3택 1 모달에서도 카운트다운 후 첫 추천 유물 자동 선택 → 다음 전 자동 진입 */
        const aoEx = AC();
        if (aoEx && aoEx.isOn() && offers.length) {
          const firstRelic = offers[0];
          aoEx.schedule({
            mode: 'expedition', label: '추천 유물 「' + firstRelic.name + '」 자동 선택 → ' + (run.stage) + '/10전 자동 진입', delay: 1500,
            host: m.querySelector('#orig-expedition-relic-modal') || m,
            run: function () { const rr = exPickRelic(firstRelic.id); if (!rr || !rr.ok) return false; return exStart({ auto: true }) !== false; }
          });
        }
      }
    });
    return true;
  }

  function exPickRelic(id) {
    /* v94: 사용자가 직접 유물을 고르면 예약된 GM 연속 자동 타이머를 즉시 취소 */
    const aoPick = AC(); if (aoPick) aoPick.cancel('manual');
    const run = exRun();
    if (!run || !run.pending || !run.pending.length) return { ok: false, reason: 'no_pending' };
    if (run.pending.indexOf(id) < 0) return { ok: false, reason: 'not_offered', relic: id };
    const rel = exRelicById(id);
    if (!rel) return { ok: false, reason: 'no_relic', relic: id };
    const cur = exRelicCountOf(run, id);
    if (cur >= rel.max) return { ok: false, reason: 'max', relic: id };
    run.relics.push(id);
    if (id === 'max_hp_up') { run.maxHp += EXP.MAX_HP_UP; run.hp = Math.min(run.maxHp, run.hp + EXP.MAX_HP_UP); }
    run.pending = null;
    exSaveRun(run);
    try { UI().closeModal(); } catch (e) { }
    gotoView('expedition');
    toast('🎁 유물 획득 — ' + rel.icon + ' ' + rel.name + ' · ' + rel.eff, 3200);
    return { ok: true, relic: rel, run: run };
  }

  /* ---------- 원정 생성 · 출발 · 전투 ---------- */
  function exNewRun(deckArg, opts) {
    opts = opts || {};
    const C = Core();
    const deck = deckArg || (C && C.activeDeck ? C.activeDeck() : null);
    if (!deck || !deck.cards) { toast('내 덱을 불러올 수 없습니다'); return null; }
    const cards = deck.cards.slice();
    const errs = (C.validateDeck ? C.validateDeck(cards) : []) || [];
    const unknown = cards.filter(function (id) { return !MD.CARD[id]; });
    if (errs.length || unknown.length) { toast('내 덱 오류 — ' + (errs[0] || '알 수 없는 카드가 포함되어 있습니다')); return null; }
    /* v99: 🎫 일일 도전 횟수 — 새 원정 런 시작 시 1회 차감 (진행 중인 런의 다음 전투는 추가 차감 없음 · GM 무제한) */
    if (!dlCan('expedition')) {
      if (!opts.auto) dlRechargeModal('expedition', { afterBuy: function () { return exNewRunAndBattle(); } });
      return null;
    }
    const now = Date.now();
    const run = {
      id: 'ex' + now.toString(36) + '_' + rnd(1e6), stage: 1, cleared: 0, hp: EXP.BASE_HP, maxHp: EXP.BASE_HP,
      relics: [], deck: cards, deckName: deck.name || '내 덱', deckKey: deck.key || '',
      seed: 1 + rnd(999983), pending: null, startedAt: now
    };
    const dres = dlConsume('expedition');
    if (!dres.ok) {
      if (!opts.auto) dlRechargeModal('expedition', { afterBuy: function () { return exNewRunAndBattle(); } });
      return null;
    }
    exSaveRun(run);
    return exRun();
  }
  function exStart(opts) {
    opts = opts || {};
    if (!Core() || !E()) return false;
    let run = exRun();
    if (!run) { run = exNewRun(null, opts); if (!run) return false; }
    if (run.pending && run.pending.length) { exOpenRelicModal(); return false; }
    return exBattleStart(run);
  }
  function exNewRunAndBattle(opts) {
    const run = exNewRun(null, opts);
    if (!run) return false;
    return exBattleStart(run);
  }
  function exBattleStart(run) {
    const C = Core(), E2 = E();
    if (!C || !E2 || !run) return false;
    const cards = (run.deck || []).slice();
    const errs = (C.validateDeck ? C.validateDeck(cards) : []) || [];
    const unknown = cards.filter(function (id) { return !MD.CARD[id]; });
    if (errs.length || unknown.length) { toast('원정 덱 오류 — ' + (errs[0] || '알 수 없는 카드가 포함되어 있습니다')); return false; }
    const stage = run.stage;
    const info = exEnemyInfo(run.seed, stage);
    const counts = exCountsOf(run);
    const meta = {
      expedition: { stage: stage, maxStage: EXP.STAGES, relics: counts, relicCount: run.relics.length, hp: run.hp, maxHp: run.maxHp, shield: 0, boss: !!info.boss, final: !!info.final },
      aiLevel: info.ai.id
    };
    const stageDef = { no: stage, title: '에린 로그라이크 원정 ' + stage + '/10전', bossName: info.name, quote: '', taunt: '', passiveText: '' };
    meta.stage = stageDef;
    let state;
    try {
      state = E2.newGame({
        seed: rnd(1e9) + 1, mode: 'expedition', meta: meta,
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: cards, deckName: run.deckName, heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
        p1: { uid: 'expedition_' + stage, name: info.name, heroImg: info.img, heroName: info.heroName, deck: info.deck.slice(), deckName: info.deckName, isAI: true, ai: info.ai.id, bossHp: info.hp }
      });
    } catch (e) {
      console.error('expedition newGame', e);
      toast('전투를 시작할 수 없습니다');
      return false;
    }
    MD.Battle.start({
      state: state, myIdx: 0, mode: 'expedition', meta: meta,
      onFinish: function (win, s) { exFinish(stage, win, s); },
      onForfeit: function () { }
    });
    return true;
  }

  /* 완주 보상 지급 — 원정 ID 단위로 중복 수령 절대 차단 (md_expedition_claims) */
  function exGrantComplete(run) {
    const C = Core(); const comp = EXP.COMPLETE; const rewards = [];
    if (run && run.id) {
      const claims = exClaims();
      if (claims.indexOf(run.id) >= 0) return { ok: false, reason: 'already', rewards: [] };
      claims.push(run.id); tSet(EXP.CLAIMS_KEY, claims);
    }
    if (C) {
      if (comp.gold) { C.addGold(comp.gold); rewards.push({ txt: '🏆 완주 보상 — 💰 +' + fmt(comp.gold) + ' G' }); }
      if (comp.gems) { C.addGems(comp.gems); rewards.push({ txt: '💎 +' + comp.gems }); }
      (comp.items || []).forEach(function (it) {
        const r = (C.addItem ? C.addItem(it.id, it.n) : null);
        if (r && r.ok) { const d = (C.shopItem ? C.shopItem(it.id) : null) || {}; rewards.push({ txt: ((d.icon) ? d.icon + ' ' : '🎒 ') + (d.name || it.id) + ' ×' + it.n }); }
      });
      (comp.packs || []).forEach(function (p) {
        if (C.addOwnedPack && C.addOwnedPack(p.id, p.n) != null) { const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {}; rewards.push({ txt: '🎒 ' + (pk.short || pk.name || p.id) + ' ×' + p.n }); }
      });
      if (comp.title) {
        const tl = exTitles(); if (tl.indexOf(comp.title) < 0) { tl.push(comp.title); exSaveTitles(tl); }
        rewards.push({ txt: '🏅 칭호 「' + comp.title + '」 획득!' });
      }
      if (comp.card) {
        const gr = egGrantRewardCard(comp.card);
        if (gr.ok) {
          rewards.push({ txt: gr.txt });
          if (comp.card === 'expedition') tSet(EXP.CARD_KEY, { done: 1, at: Date.now(), via: 'complete' });
        }
      }
      try { C.addExp(comp.exp); rewards.push({ txt: '⭐ EXP +' + comp.exp }); } catch (e) { }
    }
    exSaveClears(exClears() + 1);
    return { ok: true, rewards: rewards, title: comp.title, clears: exClears() };
  }

  function exFinish(stage, win, s) {
    try {
      const st = Math.max(1, Math.min(EXP.STAGES, toInt(stage, 1)));
      const C = Core();
      const run = exRun();
      /* 중복 처리 방어 — 이미 넘어간 스테이지이거나 종료된 원정이면 보상을 다시 주지 않는다 */
      if (!run || run.stage !== st) {
        Packs().showResult({
          win: !!win, title: win ? 'VICTORY' : 'DEFEAT',
          sub: '⚔️ 에린 로그라이크 원정 — 이미 처리된 전투입니다', rewards: [],
          buttons: [
            { label: '⚔️ 원정 화면으로', cls: 'lg', onClick: function () { gotoView('expedition'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
          ]
        });
        return;
      }
      const info = exEnemyInfo(run.seed, st);
      if (win && st >= EXP.STAGES && run.id && exClaims().indexOf(run.id) >= 0) {
        /* 이미 완주 보상을 받은 원정 ID — 어떤 경로로도 재지급하지 않는다 */
        Packs().showResult({
          win: true, title: 'EXPEDITION COMPLETE',
          sub: '⚔️ 에린 로그라이크 원정 — 이미 완주 보상을 받은 원정입니다', rewards: [],
          buttons: [
            { label: '⚔️ 원정 화면으로', cls: 'lg', onClick: function () { gotoView('expedition'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
          ]
        });
        return;
      }
      if (win) {
        const rw = exStageReward(st);
        const rewards = [];
        const beforeHp = run.hp;
        let hp = run.hp;
        if (s && s.players && s.players[0]) hp = toInt(s.players[0].hp, run.hp);
        hp = Math.max(1, Math.min(run.maxHp, hp));
        const nWinHeal = exRelicCountOf(run, 'win_heal');
        let winHealAmt = 0;
        if (nWinHeal > 0) {
          const nh = Math.min(run.maxHp, hp + EXP.WIN_HEAL * nWinHeal);
          winHealAmt = nh - hp; hp = nh;
        }
        run.hp = hp; run.cleared = st; run.stage = st + 1;
        const prevBest = exBest();
        if (st > prevBest) exSaveBest(st);
        if (C) { if (rw.gold) C.addGold(rw.gold); if (rw.gems) C.addGems(rw.gems); }
        rewards.push({ txt: '💰 +' + fmt(rw.gold) + ' G' });
        rewards.push({ txt: '💎 +' + rw.gems });
        rewards.push({ txt: '❤ HP 승계 — ' + beforeHp + ' → ' + run.hp + '/' + run.maxHp + (winHealAmt > 0 ? (' (🌙 승리의 잔향 +' + winHealAmt + ')') : '') });
        if (info.boss) rewards.push({ txt: info.icon + ' ' + info.bossLabel + ' 「' + info.name + '」 격파!' });
        if (st > prevBest) rewards.push({ txt: '🏔 최고 기록 갱신 — ' + st + '/10전!' });

        /* ★ 10전 완주 — 완주 보상 + 칭호 + 원정 종료 */
        if (st >= EXP.STAGES) {
          const comp = exGrantComplete(run);
          rewards.push({ txt: '⚔️ 10/10전 완주!' });
          if (comp.ok) { comp.rewards.forEach(function (x) { rewards.push(x); }); }
          rewards.push({ txt: '🏆 완주 횟수 — 총 ' + exClears() + '회' });
          exSaveRun(null);
          Packs().showResult({
            win: true, title: 'EXPEDITION COMPLETE',
            sub: '⚔️ 에린 로그라이크 원정 완주! — 10/10전 · ' + info.name + ' 격파',
            rewards: rewards,
            buttons: [
              { label: '🔄 새 원정 출발 ▶', cls: 'lg', onClick: function () { exNewRunAndBattle(); } },
              { label: '⚔️ 원정 화면으로', cls: '', onClick: function () { gotoView('expedition'); } },
              { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
            ]
          });
          /* v94: 🔁 GM 연속 자동 — 10/10전 완주 시 정지 */
          autoStop('🔁 연속 자동 정지 — ⚔️ 에린 로그라이크 원정 10/10전 완주!');
          return;
        }

        /* 다음 스테이지 유물 3택 1 대기 저장 */
        run.pending = exOfferRelics(run);
        exSaveRun(run);
        rewards.push({ txt: '🎁 유물 3택 1 — 하나를 선택하세요' });
        Packs().showResult({
          win: true, title: 'VICTORY',
          sub: '⚔️ 에린 원정 ' + st + '/10전 돌파! — ' + info.name + ' 격파' + (info.boss ? ' (' + info.bossLabel + ')' : ''),
          rewards: rewards,
          buttons: [
            { label: '🎁 유물 3택 1 선택 ▶', cls: 'lg', onClick: function () { exOpenRelicModal(); } },
            { label: '⚔️ 원정 화면으로', cls: '', onClick: function () { gotoView('expedition'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
          ]
        });
        /* v94: 🔁 GM 연속 자동 — 승리 시 약 1.4초 후 유물 3택 1 모달 자동 오픈(모달에서 추천 유물 자동 선택) */
        autoContinue({ mode: 'expedition', label: '유물 3택 1 자동 선택', delay: 1400, run: function () { return exOpenRelicModal(); } });
      } else {
        /* 패배(HP 0) — 도달 기록 + 부분 보상(stage*100 G) 정산 후 원정 종료 */
        const cleared = Math.max(0, st - 1);
        const partial = cleared * EXP.PARTIAL_GOLD;
        const prevBest = exBest();
        if (cleared > prevBest) exSaveBest(cleared);
        if (C && partial > 0) C.addGold(partial);
        exSaveRun(null);
        const rewards = [{ txt: '⚔️ 도달 기록 — ' + cleared + '/10전' },
          { txt: '💰 부분 보상 +' + fmt(partial) + ' G' + (partial > 0 ? '' : ' (0전 — 다음엔 더 멀리!)') },
          { txt: '🏔 최고 기록 — ' + exBest() + '/10전' },
          { txt: '💬 새 원정 출발로 바로 재도전 — 유물을 쌓으면 더 멀리 갑니다' }];
        Packs().showResult({
          win: false, title: 'DEFEAT',
          sub: '⚔️ 에린 로그라이크 원정 — ' + cleared + '/10전 도달 · ' + info.name + '에게 패배',
          rewards: rewards,
          buttons: [
            { label: '🔄 새 원정 출발 ▶', cls: 'lg', onClick: function () { exNewRunAndBattle(); } },
            { label: '⚔️ 원정 화면으로', cls: '', onClick: function () { gotoView('expedition'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
          ]
        });
        /* v94: 🔁 GM 연속 자동 — 패배 시 정지 + 도달 기록 안내 */
        autoStop('🔁 연속 자동 정지 — ⚔️ 에린 로그라이크 원정 ' + cleared + '/10전 도달');
      }
    } catch (e) {
      console.error('finishExpeditionBattle error', e);
      try {
        Packs().showResult({
          win: !!win, title: win ? 'VICTORY' : 'DEFEAT', sub: '에린 로그라이크 원정 결과 처리 중 오류', rewards: [],
          buttons: [{ label: '⚔️ 원정 화면으로', cls: 'lg', onClick: function () { gotoView('expedition'); } }]
        });
      } catch (e2) { }
    }
  }

  function exAbandon() {
    const run = exRun();
    if (!run) return { ok: false, reason: 'no_run' };
    const cleared = Math.max(0, Math.min(run.cleared || (run.stage - 1), EXP.STAGES));
    if (cleared > exBest()) exSaveBest(cleared);
    exSaveRun(null);
    toast('🏳 원정을 포기했습니다 — ' + cleared + '/10전 기록', 3000);
    try { if (UI().current === 'story') renderExpedition(document.getElementById('screen-story')); } catch (e) { }
    return { ok: true, cleared: cleared };
  }

  /* v93: v92 이전에 이미 10/10전을 완주한 사용자 — 원정 전용 카드 1회 소급 수령 */
  function exCardBackfillDone() { const v = tGet(EXP.CARD_KEY, null); return !!(v && (v.done || v.at)); }
  function exCardBackfillNeeded() { return exClears() >= 1 && !egCardOwned('expedition') && !exCardBackfillDone(); }
  function exClaimCardBackfill() {
    if (!Core()) return { ok: false, reason: 'no_core' };
    if (exCardBackfillDone() || egCardOwned('expedition')) return { ok: false, reason: 'already' };
    if (exClears() < 1) return { ok: false, reason: 'not_reached' };
    const gr = egGrantRewardCard('expedition');
    if (!gr.ok) return { ok: false, reason: gr.reason };
    tSet(EXP.CARD_KEY, { done: 1, at: Date.now(), via: 'backfill' });
    return { ok: true, grant: gr, rewards: [{ txt: gr.txt }] };
  }
  function exClaimCardBackfillAndShow() {
    const r = exClaimCardBackfill();
    if (!r.ok) { toast(r.reason === 'already' ? '원정 전용 카드는 이미 받았습니다' : '10/10전 완주 기록이 있어야 소급 수령할 수 있습니다'); return r; }
    Packs().showResult({
      win: true, title: 'EXPEDITION CARD REWARD',
      sub: '🃏 ⚔️ 에린 로그라이크 원정 10/10전 완주 전용 신화 카드 — 소급 수령',
      rewards: r.rewards,
      buttons: [
        { label: '⚔️ 원정 화면으로', cls: 'lg', onClick: function () { gotoView('expedition'); } },
        { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
      ]
    });
    return r;
  }

  /* ---------- 요약 · 화면 ---------- */
  function exSummary() {
    const run = exRun();
    return {
      best: exBest(), clears: exClears(), titles: exTitles(), inProgress: !!run,
      stage: run ? run.stage : 1, hp: run ? run.hp : EXP.BASE_HP, maxHp: run ? run.maxHp : EXP.BASE_HP,
      relics: run ? run.relics.slice() : [], relicCount: run ? run.relics.length : 0, pending: !!(run && run.pending && run.pending.length),
      cleared: run ? run.cleared : 0
    };
  }

  function renderExpedition(el) {
    if (!el) return;
    const C = Core();
    const run = exRun();
    const best = exBest(), clears = exClears(), titles = exTitles();
    const stage = run ? run.stage : 1;
    const pending = !!(run && run.pending && run.pending.length);
    const seed = run ? run.seed : 1;
    const info = exEnemyInfo(seed, stage);
    const deck = run ? { name: run.deckName, cards: run.deck, key: run.deckKey } : ((C && C.activeDeck) ? C.activeDeck() : { name: '내 덱', cards: [] });
    const cards = (deck.cards || []).slice();
    const errs = ((C && C.validateDeck) ? C.validateDeck(cards) : []) || [];
    const unknown = cards.filter(function (id) { return !MD.CARD[id]; });
    const deckOk = !errs.length && !unknown.length;
    const hpNow = run ? run.hp : EXP.BASE_HP, maxHpNow = run ? run.maxHp : EXP.BASE_HP;
    const hpPct = Math.max(0, Math.min(100, Math.round(hpNow / Math.max(1, maxHpNow) * 100)));
    const counts = exCountsOf(run);
    const relicTotal = exRelicCountMap(counts);
    const rw = exStageReward(stage);

    /* 스테이지 진행도 1~10 노드 */
    let trackHTML = '<div class="orig-exp-track" id="orig-exp-track">';
    EXP_STAGES.forEach(function (d) {
      const stt = run ? (d.s < stage ? 'done' : (d.s === stage ? 'now' : 'todo')) : 'todo';
      const cls = 'orig-exp-node ' + stt + (d.boss ? ' boss' : '') + (d.final ? ' final' : '');
      trackHTML += '<span class="' + cls + '" data-stage="' + d.s + '" data-state="' + stt + '" title="' + esc(d.s + '전 · ' + d.name) + '"><b>' + (stt === 'done' ? '✔' : d.s) + '</b><small>' + esc(d.icon) + '</small></span>';
    });
    trackHTML += '</div>';

    /* 보유 유물 칩 */
    let relicChips = '';
    const ownedList = run ? run.relics : [];
    if (ownedList.length) {
      EXP_RELICS.forEach(function (r) {
        const n = counts[r.id] || 0;
        if (n > 0) relicChips += '<span class="orig-exp-relicchip" data-relic="' + esc(r.id) + '" title="' + esc(r.eff) + '"><i>' + esc(r.icon) + '</i>' + esc(r.name) + (n > 1 ? ' <em>×' + n + '</em>' : '') + '</span>';
      });
    } else {
      relicChips = '<span class="orig-exp-relics-none">' + (run ? '아직 유물 없음 — 전투 승리마다 유물 3택 1' : '전투 승리마다 유물 3택 1 — 최대 10전까지 쌓아갑니다') + '</span>';
    }

    const cardsHTML = cards.map(function (id) {
      const c = MD.CARD[id];
      const nm = c ? c.name : id;
      const url = c ? MD.Art.cardUrl(id) : '';
      return '<span class="otd-card" title="' + esc(nm) + '"><img src="' + url + '" data-art-path="' + esc(c && c.art ? c.art : ('assets/cards/' + id + '.webp')) + '" alt="' + esc(nm) + '"></span>';
    }).join('');

    const rarTxt = [['common', '일반'], ['rare', '희귀'], ['epic', '영웅급'], ['legend', '전설'], ['hero', '신화'], ['primordial', '태초']]
      .filter(function (p) { return info.rarity[p[0]] > 0; })
      .map(function (p) { return p[1] + ' ' + info.rarity[p[0]]; }).join(' · ');

    const nextHTML =
      '<section class="orig-exp-next' + (info.boss ? ' boss' : '') + '" id="orig-exp-next" data-stage="' + stage + '" data-theme="' + esc(info.themeAttr) + '" data-enemy-hp="' + info.hp + '" data-boss="' + (info.boss ? '1' : '0') + '">' +
        '<img class="oen-portrait" src="' + MD.Art.url(info.img) + '" data-art-path="' + esc(info.img) + '" alt="">' +
        '<span class="oen-body">' +
          '<span class="oen-lb">' + esc(info.icon) + ' ' + stage + '/10전 상대' + (info.boss ? (' · ' + esc(info.bossLabel)) : '') + ' — ' + esc(info.themeName) + ' 테마 덱</span>' +
          '<b class="oen-name">' + esc(info.name) + '</b>' +
          '<span class="oen-sub">적 영웅 HP ' + info.hp + ' · AI ' + esc(info.ai.label) + ' · ' + esc(rarTxt) + ' · 주문 ' + info.spells + '장</span>' +
        '</span>' +
      '</section>';

    /* 스테이지 목록 1~10 */
    let stagesHTML = '<section class="orig-exp-stages" id="orig-exp-stages">';
    EXP_STAGES.forEach(function (d) {
      const stt = run ? (d.s < stage ? 'done' : (d.s === stage ? 'now' : 'todo')) : 'todo';
      const dInfo = exEnemyInfo(seed, d.s);
      const dRw = exStageReward(d.s);
      stagesHTML += '<div class="orig-exp-srow ' + stt + (d.boss ? ' boss' : '') + (d.final ? ' final' : '') + '" data-stage="' + d.s + '" data-state="' + stt + '">' +
        '<span class="osr-ico">' + esc(d.icon) + '</span>' +
        '<span class="osr-body"><b>' + d.s + '전 · ' + esc(d.name) + (d.boss ? (' <em>' + esc(dInfo.bossLabel) + '</em>') : '') + '</b>' +
          '<span>HP ' + dInfo.hp + ' · AI ' + esc(dInfo.ai.label) + ' · 💰 ' + fmt(dRw.gold) + ' G · 💎 ' + dRw.gems + '</span></span>' +
        '<span class="osr-state">' + (stt === 'done' ? '✔ 클리어' : (stt === 'now' ? '▶ 지금' : (run ? '🔒' : d.s === 1 ? '▶ 첫 전투' : '·'))) + '</span>' +
      '</div>';
    });
    stagesHTML += '</section>';

    let actionHTML = '';
    if (run && pending) {
      actionHTML += '<button type="button" class="orig-exp-start orig-exp-pickbtn" id="orig-exp-pickrelic">🎁 유물 3택 1 선택 ▶ <small>' + run.pending.length + '개 중 1개 — 선택 후 ' + stage + '/10전</small></button>';
    } else {
      actionHTML += '<button type="button" class="orig-exp-start" id="orig-exp-start"' + (deckOk ? '' : ' disabled') + '>' + (run ? ('⚔ ' + stage + '전 출발 ▶') : '⚔ 새 원정 출발 ▶') + ' <small>' + esc(info.icon + ' ' + info.name) + (run ? (' · HP ' + hpNow + '/' + maxHpNow) : ' · 1/10전 · HP ' + EXP.BASE_HP) + '</small></button>';
    }
    if (run) actionHTML += '<button type="button" class="orig-exp-abandon" id="orig-exp-abandon">🏳 원정 포기</button>';

    let titlesHTML = '<div class="orig-exp-titles" id="orig-exp-titles"><span class="oet-lb">🏅 획득 칭호</span>' +
      (titles.length ? titles.map(function (t) { return '<span class="orig-exp-titlechip">' + esc(t) + '</span>'; }).join('') : '<span class="oet-none">아직 없음 — 10/10전 완주 시 「⚔️ 에린 원정대장」</span>') + '</div>';
    const exCardOwned = egCardOwned('expedition');
    const exCardBackfill = exCardBackfillNeeded();
    const exCardHTML = egCardRewardHTML('expedition', {
      claimable: !exCardOwned && (exCardBackfill || clears >= 1 || (run && run.stage >= EXP.STAGES)), how: '10/10전 완주 보상 · 완주할 때마다 (보유 중이면 💎 +100)',
      extraHTML: exCardBackfill ? '<button type="button" class="orig-egc-claim" id="orig-exp-card-backfill">🃏 완주 전용 신화 카드 소급 수령 ▶</button>' : ''
    });

    el.innerHTML =
      '<div class="orig-quest orig-expedition" id="orig-expedition" data-view="expedition" data-stage="' + stage + '" data-best="' + best + '" data-clears="' + clears + '" data-hp="' + hpNow + '" data-max-hp="' + maxHpNow + '" data-inprogress="' + (run ? '1' : '0') + '" data-relics="' + relicTotal + '" data-pending="' + (pending ? '1' : '0') + '" data-deck-ok="' + (deckOk ? '1' : '0') + '" data-ai="' + esc(info.ai.key) + '" data-enemy-hp="' + info.hp + '">' +
        '<header class="orig-q-head orig-q-subhead">' +
          '<button type="button" class="orig-q-back" data-qback="hub" aria-label="퀘스트 허브로">◀</button>' +
          '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">ENDGAME · 내 덱 도전</div><h1 class="orig-q-title">⚔️ 에린 로그라이크 원정</h1></div>' +
        '</header>' +
        dlHeadHTML('expedition') +

        '<section class="orig-exp-hero" id="orig-exp-hero" data-stage="' + stage + '" data-best="' + best + '">' +
          '<div class="orig-exp-stats">' +
            '<span class="orig-exp-stat best" id="orig-exp-best">최고 <b>' + best + '</b>/10전</span>' +
            '<span class="orig-exp-stat clears" id="orig-exp-clears">완주 <b>' + clears + '</b>회</span>' +
            '<span class="orig-exp-stat state ' + (run ? 'run' : 'new') + '" id="orig-exp-state">' + (run ? ('진행 중 ' + stage + '/10전') : '새 원정') + '</span>' +
          '</div>' +
          '<div class="orig-exp-hp" id="orig-exp-hp" data-hp="' + hpNow + '" data-max="' + maxHpNow + '"><span class="ehp-lb">❤ HP</span><span class="ehp-bar"><i style="width:' + hpPct + '%"></i></span><b class="ehp-n">' + hpNow + ' / ' + maxHpNow + '</b></div>' +
          trackHTML +
        '</section>' +

        '<section class="orig-exp-relics" id="orig-exp-relics" data-count="' + relicTotal + '"><span class="oer-lb">🎁 보유 유물 <b>' + relicTotal + '</b>개</span>' + relicChips + '</section>' +

        '<section class="orig-tower-deck orig-exp-deck" id="orig-exp-deck" data-deck-ok="' + (deckOk ? '1' : '0') + '" data-deck-key="' + esc(deck.key || '') + '" data-snapshot="' + (run ? '1' : '0') + '">' +
          '<div class="otd-head">' +
            '<span class="otd-lb">' + (run ? '출발 덱' : '내 덱') + '</span>' +
            '<b class="otd-name" id="orig-exp-deck-name">' + esc(deck.name || '내 덱') + '</b>' +
            '<span class="otd-attrs" id="orig-exp-deck-attrs">' + attrChipsHTML(cards) + '</span>' +
            '<button type="button" class="orig-tower-deckbtn" id="orig-exp-change-deck">덱 변경</button>' +
          '</div>' +
          (deckOk ? '' : '<div class="otd-err" id="orig-exp-deck-err">⚠ 덱 오류 — ' + esc(errs[0] || '알 수 없는 카드가 포함되어 있습니다') + ' · 덱을 바꿔 주세요</div>') +
          (run ? '<div class="orig-exp-decknote">출발 덱 스냅샷 고정 — 덱 변경은 다음 원정부터 적용됩니다</div>' : '') +
          '<div class="otd-cards" id="orig-exp-deck-cards">' + cardsHTML + '</div>' +
        '</section>' +

        nextHTML +

        '<div class="orig-exp-rw" id="orig-exp-rw"><span>' + stage + '전 클리어 보상</span><b>💰 ' + fmt(rw.gold) + ' G · 💎 ' + rw.gems + '</b></div>' +
        actionHTML +
        stagesHTML +
        '<section class="orig-exp-bonus" id="orig-exp-bonus"><b>🏆 10/10전 완주 보상</b><span>' + esc(exCompleteText()) + '</span></section>' +
        exCardHTML +
        titlesHTML +
        '<div class="orig-q-foot">내 덱 12장으로 10전 연속 원정 — 남은 HP가 다음 전투로 그대로 이어집니다 · 승리할 때마다 🎁 유물 3택 1 · 5전 ☠ 중간보스 · 10전 👑 최종보스</div>' +
      '</div>';

    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-qback],#orig-exp-start,#orig-exp-abandon,#orig-exp-change-deck,#orig-exp-pickrelic,#orig-exp-card-backfill,[data-dl-recharge]') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.qback === 'hub') { gotoView('hub'); return; }
      if (t.getAttribute('data-dl-recharge')) { dlRechargeModal(t.getAttribute('data-dl-recharge')); return; }
      if (t.id === 'orig-exp-change-deck') { try { UI().show('deck'); } catch (e2) { } return; }
      if (t.id === 'orig-exp-pickrelic') { exOpenRelicModal(); return; }
      if (t.id === 'orig-exp-card-backfill') { exClaimCardBackfillAndShow(); return; }
      if (t.id === 'orig-exp-abandon') {
        const rr = exRun(); if (!rr) return;
        UI().confirm('원정 포기', '진행 중인 원정(' + rr.stage + '/10전)을 포기할까요? 도달 기록은 최고 기록에 남고 부분 보상은 없습니다.', '포기하기').then(function (ok) { if (ok) exAbandon(); });
        return;
      }
      if (t.id === 'orig-exp-start') {
        if (t.disabled) { toast('내 덱을 먼저 확인해 주세요'); return; }
        const cur = exRun();
        const cardsNow = cur ? cur.deck : ((Core().activeDeck() || {}).cards || []);
        const errsNow = (Core().validateDeck ? Core().validateDeck(cardsNow) : []) || [];
        if (errsNow.length || cardsNow.filter(function (id) { return !MD.CARD[id]; }).length) { toast('내 덱을 먼저 확인해 주세요'); return; }
        exStart();
        return;
      }
    };
  }

  /* ---------- 공개 API ---------- */
  EG.Expedition = {
    KEYS: EXP, STAGES: EXP_STAGES, RELICS: EXP_RELICS, COMPLETE: EXP.COMPLETE,
    RUN_KEY: EXP.RUN_KEY, BEST_KEY: EXP.BEST_KEY, CLEARS_KEY: EXP.CLEARS_KEY, TITLES_KEY: EXP.TITLES_KEY, CLAIMS_KEY: EXP.CLAIMS_KEY, CARD_KEY: EXP.CARD_KEY,
    MAX_STAGE: EXP.STAGES, BASE_HP: EXP.BASE_HP,
    cardBackfillDone: exCardBackfillDone, cardBackfillNeeded: exCardBackfillNeeded, claimCardBackfill: exClaimCardBackfill, claimCardBackfillAndShow: exClaimCardBackfillAndShow,
    run: exRun, saveRun: exSaveRun, best: exBest, clears: exClears, titles: exTitles, summary: exSummary,
    relicById: exRelicById, relicList: function () { return EXP_RELICS.slice(); }, relicCount: exRelicCountOf, relicCounts: exCountsOf, relicCountMap: exRelicCountMap,
    relicSummaryText: exRelicSummaryText,
    seedFor: exSeed, rarityWeights: exRarityWeights, themeAttr: exThemeAttr, enemyDeck: exEnemyDeck, enemyHp: exEnemyHp, aiFor: exAiFor,
    stageDef: exStageDef, stageList: function () { return EXP_STAGES.map(function (d) { return { s: d.s, icon: d.icon, name: d.name, boss: !!d.boss, final: !!d.final }; }); },
    enemyInfo: exEnemyInfo, stageReward: exStageReward, completeText: exCompleteText,
    offerRelics: exOfferRelics, openRelicModal: exOpenRelicModal, pickRelic: exPickRelic,
    newRun: exNewRun, start: exStart, newRunAndBattle: exNewRunAndBattle, battleStart: exBattleStart, finish: exFinish, abandon: exAbandon,
    render: renderExpedition, gotoView: gotoView
  };
  EG.expeditionSummary = exSummary;
  EG.expeditionStart = exStart;
  EG.expeditionRelicById = exRelicById;

  /* ============================================================
     5. 👹 주간 거대 보스 (v91 · World Boss Raid)
        — KST ISO 주(YYYY-Www) 시즌 · 매주 로테이션 5종 거대 보스(HP 400)
        — 내 덱 12장으로 내 턴 10턴 최대 딜 도전 · 10턴 종료 시 즉시 결산 · 400 HP 격파 시 +100딜
        — 저장: md_raid_week(주간 기록) · md_raid_best(이번 주 최고 딜) · md_raid_attempts(도전 횟수) · md_raid_claimed(주별 수령 키)
        — 보상: 첫 도전 참가 200 G(주간 1회 자동) · 딜 구간 5단계(50/120/220/320/400딜) · 칭호 「👹 거대 보스 토벌자」
        — 주간 서버 랭킹: 웹 MQTT 허브 hub/raid/{weekId}/{uid} · 미니앱 Flask raid_weekly (GET api/raid/rank · POST api/raid/submit)
     ============================================================ */
  const RAID = {
    WEEK_KEY: 'md_raid_week', BEST_KEY: 'md_raid_best', ATTEMPTS_KEY: 'md_raid_attempts', CLAIMED_KEY: 'md_raid_claimed', CARD_KEY: 'md_raid_card_v93',
    BOSS_HP: 400, MAX_TURNS: 10, CLEAR_BONUS: 100, PARTICIPATION_GOLD: 200,
    SEED_BASE: 104729 + 91, SEED_MUL: 7907,
    TITLE: '👹 거대 보스 토벌자',
    WEEK_MS: 7 * 24 * 3600 * 1000, KST_OFF: 9 * 3600 * 1000
  };
  /* 매주 로테이션되는 거대 보스 5종 — 각 2속성 테마 · 전용 초상(assets/bg/portraits/bossN.webp) · 특징 1줄 */
  const RAID_BOSSES = [
    { id: 'flame_dragon', icon: '🔥', name: '화염의 고룡', attrs: ['G', 'L'], img: 'assets/bg/portraits/boss22.webp',
      trait: '끓어오르는 용의 불길 — 골드·빛의 화력 덱으로 정면 승부를 건다', deckName: '골드·빛 테마 덱' },
    { id: 'frost_giant', icon: '❄️', name: '혹한의 거인', attrs: ['M', 'N'], img: 'assets/bg/portraits/boss2.webp',
      trait: '빙결의 거인 — 마나·자연의 서리 덱으로 발을 묶어 온다', deckName: '마나·자연 테마 덱' },
    { id: 'abyss_demon', icon: '🌑', name: '심연의 마왕', attrs: ['D', 'M'], img: 'assets/bg/portraits/boss23.webp',
      trait: '심연의 군주 — 어둠·마나의 저주 덱으로 영웅을 갉아먹는다', deckName: '어둠·마나 테마 덱' },
    { id: 'ancient_forest', icon: '🌿', name: '고대 숲의 수호신', attrs: ['N', 'L'], img: 'assets/bg/portraits/boss5.webp',
      trait: '고대의 수호신 — 자연·빛의 수호 덱으로 굳건히 버틴다', deckName: '자연·빛 테마 덱' },
    { id: 'storm_tyrant', icon: '⚡', name: '뇌전의 폭군', attrs: ['G', 'N'], img: 'assets/bg/portraits/boss30.webp',
      trait: '폭풍의 지배자 — 골드·자연의 속공 덱으로 몰아친다', deckName: '골드·자연 테마 덱' }
  ];
  /* 주간 딜 구간 보상 5단계 — 이번 주 최고 딜 기준 · md_raid_claimed 주별 키로 중복 수령 절대 차단 */
  const RAID_MILESTONES = [
    { need: 50, label: '50딜', gold: 500, gems: 10, items: [], packs: [] },
    { need: 120, label: '120딜', gold: 1200, gems: 25, items: [{ id: 'rate_scroll', n: 1 }], packs: [] },
    { need: 220, label: '220딜', gold: 2500, gems: 50, items: [{ id: 'artisan_hammer', n: 1 }], packs: [] },
    { need: 320, label: '320딜', gold: 4000, gems: 80, items: [{ id: 'protect_charm', n: 1 }], packs: [{ id: 'premium', n: 1 }] },
    { need: 400, label: '400딜 격파!', gold: 8000, gems: 150, items: [], packs: [{ id: 'royal', n: 1 }], title: '👹 거대 보스 토벌자', clear: true, card: 'raid', cardFallbackGems: 100 }
  ];
  /* 보스 덱 등급 가중치 — 일반/희귀/영웅급/전설 범위의 공정한 2속성 테마 덱 (신화·태초 없음) */
  const RAID_DECK_WEIGHTS = { common: 0, rare: 45, epic: 45, legend: 10, hero: 0, primordial: 0 };

  function raidPad2(n) { return (n < 10 ? '0' : '') + n; }
  /* KST(UTC+9) ISO 주 코드 — orig-arena.js 주간 랭킹과 같은 계산 방식(우선 재사용 · 없으면 동일 알고리즘) */
  function raidWeekId(ms) {
    try { const W = O.Arena && O.Arena.weekly; if (W && typeof W.isoWeekId === 'function') return W.isoWeekId(ms); } catch (e) { }
    const t = (ms == null) ? Date.now() : Number(ms);
    const d = new Date(t + RAID.KST_OFF);
    const day = d.getUTCDay() || 7;
    const th = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + (4 - day)));
    const y = th.getUTCFullYear();
    const jan1 = Date.UTC(y, 0, 1);
    const wn = Math.ceil((((th.getTime() - jan1) / 86400000) + 1) / 7);
    return y + '-W' + raidPad2(wn);
  }
  function raidNextResetAt(ms) {
    try { const W = O.Arena && O.Arena.weekly; if (W && typeof W.nextResetAt === 'function') return W.nextResetAt(ms); } catch (e) { }
    const t = (ms == null) ? Date.now() : Number(ms);
    const d = new Date(t + RAID.KST_OFF);
    const day = d.getUTCDay() || 7;
    const addDays = 8 - day;
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + addDays) - RAID.KST_OFF;
  }
  function raidFmtRemain(ms) {
    ms = Math.max(0, Number(ms) || 0);
    const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
    if (d > 0) return d + '일 ' + h + '시간 ' + raidPad2(m) + '분';
    if (h > 0) return h + '시간 ' + raidPad2(m) + '분 ' + raidPad2(s) + '초';
    return raidPad2(m) + '분 ' + raidPad2(s) + '초';
  }
  function raidFmtRemainShort(ms) {
    ms = Math.max(0, Number(ms) || 0);
    const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000);
    if (d > 0) return d + '일 ' + h + '시간';
    if (h > 0) return h + '시간 ' + m + '분';
    return m + '분';
  }

  /* ---------- 주간 보스 로테이션 · 결정적 상대 덱 ---------- */
  function raidWeekNum(weekId) {
    const m = /^(\d{4})-W(\d{2})$/.exec(String(weekId || ''));
    if (!m) return 0;
    return (parseInt(m[1], 10) * 53 + parseInt(m[2], 10));
  }
  function raidBossIndexForWeek(weekId) {
    const n = raidWeekNum(weekId);
    return ((n % RAID_BOSSES.length) + RAID_BOSSES.length) % RAID_BOSSES.length;
  }
  function raidBossForWeek(weekId) { return RAID_BOSSES[raidBossIndexForWeek(weekId || raidWeekId())]; }
  function raidSeed(weekId, bossId) {
    let h = ((raidWeekNum(weekId) * RAID.SEED_MUL) + RAID.SEED_BASE) >>> 0;
    const s = String(bossId || '');
    for (let i = 0; i < s.length; i++) h = ((h * 31) + s.charCodeAt(i)) >>> 0;
    return h >>> 0;
  }
  /* 874장 수집 풀(towerPool — 852장)에서 시드 기반 12장 결정적 생성 (중복 0 · 테마 8+4) */
  function raidEnemyDeck(weekId, boss) {
    const w = weekId || raidWeekId();
    const b = boss || raidBossForWeek(w);
    const rng = towerRng(raidSeed(w, b.id));
    const pool = towerPool();
    const weights = RAID_DECK_WEIGHTS;
    const used = {}, picked = [];
    function gather(attr) {
      const out = [];
      for (let i = 0; i < pool.length; i++) {
        const c = pool[i];
        if (used[c.id] || (weights[c.rarity] || 0) <= 0) continue;
        if (attr && c.attr !== attr) continue;
        out.push(c);
      }
      return out;
    }
    function pick(attr) {
      let cs = gather(attr);
      if (!cs.length) cs = gather(null);
      if (!cs.length) { for (let i = 0; i < pool.length && !cs.length; i++) { const c = pool[i]; if (!used[c.id] && c.attr === attr) cs.push(c); } }
      if (!cs.length) { for (let i = 0; i < pool.length && !cs.length; i++) { const c = pool[i]; if (!used[c.id]) cs.push(c); } }
      if (!cs.length) return;
      const c = towerWeightedPick(cs, weights, rng);
      picked.push(c.id); used[c.id] = 1;
    }
    for (let i = 0; i < 8; i++) pick(b.attrs[0]);
    for (let i = 0; i < 4; i++) pick(b.attrs[1]);
    for (let i = 0; i < pool.length && picked.length < 12; i++) { const c = pool[i]; if (!used[c.id]) { picked.push(c.id); used[c.id] = 1; } }
    return picked;
  }
  function raidEnemyInfo(weekId, boss) {
    const w = weekId || raidWeekId();
    const b = boss || raidBossForWeek(w);
    const deck = raidEnemyDeck(w, b);
    const rar = { common: 0, rare: 0, epic: 0, legend: 0, hero: 0, primordial: 0 };
    let spells = 0;
    deck.forEach(function (id) { const c = MD.CARD[id] || poolIndex()[id]; if (!c) return; if (rar[c.rarity] != null) rar[c.rarity]++; if (c.type === 'spell') spells++; });
    const ai = TOWER_AI.master;
    return {
      weekId: w, boss: b, bossId: b.id, icon: b.icon, name: b.name, attrs: b.attrs.slice(), trait: b.trait, img: b.img,
      hp: RAID.BOSS_HP, maxTurns: RAID.MAX_TURNS, ai: ai, deck: deck, deckName: b.deckName || (b.name + ' 테마 덱'),
      rarity: rar, spells: spells, themeName: b.attrs.map(function (a) { return towerThemeName(a); }).join('·')
    };
  }

  /* ---------- 저장 (주간 시즌) ---------- */
  function raidWeekRec() {
    const cur = raidWeekId();
    let raw = tGet(RAID.WEEK_KEY, null);
    if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch (e) { raw = null; } }
    const rec = { v: 1, weekId: cur, best: 0, attempts: 0, clears: 0, updated: 0, titles: [], prevWeekId: '', prevBest: 0 };
    if (raw && typeof raw === 'object') {
      rec.titles = Array.isArray(raw.titles) ? raw.titles.filter(function (x) { return typeof x === 'string' && x; }) : [];
      if (raw.weekId === cur) {
        rec.best = Math.max(0, toInt(raw.best, 0));
        rec.attempts = Math.max(0, toInt(raw.attempts, 0));
        rec.clears = Math.max(0, toInt(raw.clears, 0));
        rec.updated = Math.max(0, toInt(raw.updated, 0));
        rec.prevWeekId = String(raw.prevWeekId || '');
        rec.prevBest = Math.max(0, toInt(raw.prevBest, 0));
      } else {
        rec.prevWeekId = String(raw.weekId || '');
        rec.prevBest = Math.max(0, toInt(raw.best, 0));
      }
    }
    return rec;
  }
  function raidSaveRec(rec) {
    if (!rec) return;
    tSet(RAID.WEEK_KEY, rec);
    tSet(RAID.BEST_KEY, Math.max(0, toInt(rec.best, 0)));
    tSet(RAID.ATTEMPTS_KEY, Math.max(0, toInt(rec.attempts, 0)));
  }
  /* 주가 바뀌었으면 저장된 주간 기록을 새 주차로 롤오버(칭호는 유지 · best/attempts 0부터) */
  function raidEnsureWeek() {
    const cur = raidWeekId();
    let raw = tGet(RAID.WEEK_KEY, null);
    if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch (e) { raw = null; } }
    if (raw && typeof raw === 'object' && raw.weekId && raw.weekId !== cur) {
      const rec = raidWeekRec();
      raidSaveRec(rec);
      return rec;
    }
    return raidWeekRec();
  }
  function raidBest() { return raidWeekRec().best; }
  function raidAttempts() { return raidWeekRec().attempts; }
  function raidTitles() { return raidWeekRec().titles.slice(); }
  function raidClaims() {
    const a = tGet(RAID.CLAIMED_KEY, []);
    if (!Array.isArray(a)) return [];
    return a.map(function (x) { return String(x); }).filter(function (x) { return !!x; });
  }
  function raidClaimKey(weekId, need) { return String(weekId) + ':' + String(need); }
  function raidIsClaimed(weekId, need) { return raidClaims().indexOf(raidClaimKey(weekId, need)) >= 0; }
  function raidMilestoneByNeed(need) {
    const n = toInt(need, 0);
    for (let i = 0; i < RAID_MILESTONES.length; i++) { if (RAID_MILESTONES[i].need === n) return RAID_MILESTONES[i]; }
    return null;
  }
  function raidClaimableList() {
    const w = raidWeekId(); const rec = raidWeekRec();
    return RAID_MILESTONES.filter(function (m) { return rec.best >= m.need && !raidIsClaimed(w, m.need); });
  }

  function raidRewardText(ms) {
    if (!ms) return '';
    const C = Core();
    const parts = [];
    if (ms.gold) parts.push('💰 ' + fmt(ms.gold) + ' G');
    if (ms.gems) parts.push('💎 ' + ms.gems);
    (ms.items || []).forEach(function (it) {
      const d = (C && C.shopItem) ? C.shopItem(it.id) : null;
      parts.push(((d && d.icon) ? d.icon + ' ' : '🎒 ') + ((d && d.name) || it.id) + ' ×' + it.n);
    });
    (ms.packs || []).forEach(function (p) {
      const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {};
      parts.push('🎒 ' + (pk.short || pk.name || p.id) + ' ×' + p.n);
    });
    if (ms.card) parts.push('🃏 모드 전용 신화 「' + egCardName(ms.card) + '」');
    if (ms.title) parts.push('🏅 칭호 「' + ms.title + '」');
    return parts.join(' · ');
  }

  /* ---------- 딜 구간 보상 수령 — 중복 수령 절대 차단 (md_raid_claimed 주별 키) ---------- */
  function raidClaimMilestone(need) {
    const C = Core();
    const cur = raidWeekId();
    const ms = raidMilestoneByNeed(need);
    if (!ms) return { ok: false, reason: 'no_ms', need: need };
    if (!C) return { ok: false, reason: 'no_core' };
    raidEnsureWeek();
    const rec = raidWeekRec();
    if (rec.best < ms.need) return { ok: false, reason: 'not_reached', need: ms.need, best: rec.best };
    const claims = raidClaims();
    const key = raidClaimKey(cur, ms.need);
    if (claims.indexOf(key) >= 0) return { ok: false, reason: 'already', need: ms.need };
    claims.push(key);
    tSet(RAID.CLAIMED_KEY, claims);              /* 지급 전에 먼저 기록 → 어떤 경로로도 중복 지급 0 */
    const rewards = [];
    if (ms.gold) { C.addGold(ms.gold); rewards.push({ txt: '💰 +' + fmt(ms.gold) + ' G' }); }
    if (ms.gems) { C.addGems(ms.gems); rewards.push({ txt: '💎 +' + ms.gems }); }
    (ms.items || []).forEach(function (it) {
      const r = (C.addItem ? C.addItem(it.id, it.n) : null);
      if (r && r.ok) {
        const d = (C.shopItem ? C.shopItem(it.id) : null) || {};
        rewards.push({ txt: ((d.icon) ? d.icon + ' ' : '🎒 ') + (d.name || it.id) + ' ×' + it.n });
      }
    });
    (ms.packs || []).forEach(function (p) {
      if (C.addOwnedPack && C.addOwnedPack(p.id, p.n) != null) {
        const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {};
        rewards.push({ txt: '🎒 ' + (pk.short || pk.name || p.id) + ' ×' + p.n });
      }
    });
    if (ms.title) {
      if (rec.titles.indexOf(ms.title) < 0) { rec.titles.push(ms.title); raidSaveRec(rec); }
      rewards.push({ txt: '🏅 칭호 「' + ms.title + '」 획득!' });
    }
    if (ms.card) {
      const gr = egGrantRewardCard(ms.card);
      if (gr.ok) {
        rewards.push({ txt: gr.txt });
        if (ms.card === 'raid') tSet(RAID.CARD_KEY, { week: cur, at: Date.now(), via: 'milestone' });
      }
    }
    return { ok: true, need: ms.need, ms: ms, rewards: rewards };
  }

  function raidClaimAndShow(need) {
    const r = raidClaimMilestone(need);
    if (!r.ok) {
      const msg = r.reason === 'already' ? '이미 ' + need + '딜 보상을 받았습니다'
        : (r.reason === 'not_reached' ? (need + '딜을 달성하면 받을 수 있습니다 (이번 주 최고 ' + fmt(r.best) + '딜)') : '받을 수 없습니다');
      toast(msg);
      return r;
    }
    const ms = r.ms;
    Packs().showResult({
      win: true, title: 'RAID MILESTONE',
      sub: '🎁 👹 주간 거대 보스 ' + ms.label + ' 보상 — ' + raidRewardText(ms),
      rewards: r.rewards,
      buttons: [
        { label: '👹 주간 거대 보스로', cls: 'lg', onClick: function () { gotoView('raid'); } },
        { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
      ]
    });
    return r;
  }

  /* v93: v92 이전에 이번 주 400딜 격파 보상을 이미 수령한 사용자 — 전용 카드 1회 소급 수령 */
  function raidCardWeek() { const v = tGet(RAID.CARD_KEY, null); return (v && typeof v === 'object' && v.week) ? String(v.week) : ''; }
  function raidCardBackfillNeeded() { const w = raidWeekId(); const rec = raidWeekRec(); return rec.best >= 400 && raidIsClaimed(w, 400) && raidCardWeek() !== w; }
  function raidClaimCardBackfill() {
    if (!Core()) return { ok: false, reason: 'no_core' };
    const w = raidWeekId();
    if (raidCardWeek() === w) return { ok: false, reason: 'already' };
    const rec = raidWeekRec();
    if (!(rec.best >= 400 && raidIsClaimed(w, 400))) return { ok: false, reason: 'not_reached' };
    const gr = egGrantRewardCard('raid');
    if (!gr.ok) return { ok: false, reason: gr.reason };
    tSet(RAID.CARD_KEY, { week: w, at: Date.now(), via: 'backfill' });
    return { ok: true, weekId: w, grant: gr, rewards: [{ txt: gr.txt }] };
  }
  function raidClaimCardBackfillAndShow() {
    const r = raidClaimCardBackfill();
    if (!r.ok) { toast(r.reason === 'already' ? '이번 주 거대 보스 전용 카드는 이미 받았습니다' : '이번 주 400딜 격파 보상을 수령한 기록이 있어야 소급 수령할 수 있습니다'); return r; }
    Packs().showResult({
      win: true, title: 'RAID CARD REWARD',
      sub: '🃏 👹 주간 거대 보스 400딜 격파 전용 신화 카드 — 소급 수령',
      rewards: r.rewards,
      buttons: [
        { label: '👹 주간 거대 보스로', cls: 'lg', onClick: function () { gotoView('raid'); } },
        { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
      ]
    });
    return r;
  }

  /* ---------- 주간 서버 전체 딜 랭킹 (웹 MQTT 허브 · 미니앱 Flask · 오프라인 로컬 폴백) ---------- */
  let raidData = { ok: false, weekId: null, nextResetAt: 0, serverTime: 0, entries: [], myRank: 0, myEntry: null, total: 0, conn: 'pending', source: 'local', loadedAt: 0 };
  let raidSubmitSeq = 0;
  let raidServerOffset = 0;
  let raidTimer = null;

  function raidNormEntry(e) {
    const rawScore = (e && e.score != null) ? e.score : (e && e.damage);
    const score = Math.max(0, toInt(rawScore, 0));
    return {
      uid: String((e && e.uid) || ''), name: String((e && e.name) || '모험가').slice(0, 16), avatar: String((e && e.avatar) || '').slice(0, 24),
      score: Math.min(999, score), cleared: toInt(e && e.cleared, 0) > 0 ? 1 : 0, updated: Math.max(0, toInt(e && e.updated, 0))
    };
  }
  /* 정렬: 최고 딜 내림차순 → 먼저 달성한 기록 → uid */
  function raidSortEntries(list) {
    const arr = (Array.isArray(list) ? list : []).map(raidNormEntry).filter(function (e) { return e.uid && e.score > 0; });
    const map = {};
    arr.forEach(function (e) {
      const p = map[e.uid];
      if (!p) { map[e.uid] = e; return; }
      const better = (e.score > p.score) || (e.score === p.score && (e.updated || 0) < (p.updated || 0));
      if (better) {
        map[e.uid] = { uid: e.uid, name: e.name || p.name, avatar: e.avatar || p.avatar, score: Math.max(e.score, p.score), cleared: (e.cleared || p.cleared) ? 1 : 0, updated: e.updated || p.updated };
      } else {
        if (!p.name || p.name === '모험가') p.name = e.name || p.name;
        if (!p.avatar) p.avatar = e.avatar || '';
        p.cleared = (p.cleared || e.cleared) ? 1 : 0;
      }
    });
    const out = Object.keys(map).map(function (k) { return map[k]; });
    out.sort(function (a, b) { return (b.score - a.score) || ((a.updated || 0) - (b.updated || 0)) || (String(a.uid) < String(b.uid) ? -1 : 1); });
    out.forEach(function (e, i) { e.rank = i + 1; });
    return out;
  }
  function raidLocalEntry(rec) {
    const C = Core();
    const r = rec || raidWeekRec();
    return raidNormEntry({
      uid: (C && C.me && C.me.uid) || 'local', name: (C && C.me && C.me.name) || '모험가',
      avatar: (C && C.avatarCardId) ? (C.avatarCardId() || '') : '',
      score: r.best, cleared: (r.clears || 0) > 0 ? 1 : 0, updated: r.updated || Date.now()
    });
  }
  function raidFallbackRank(week) {
    const cur = raidWeekId();
    const w = week || cur;
    const rec = raidWeekRec();
    let entries = [];
    if (w === cur && rec.best > 0) entries = raidSortEntries([raidLocalEntry(rec)]);
    const uid = (Core() && Core().me && Core().me.uid) || '';
    const myEntry = entries.filter(function (e) { return e.uid === uid; })[0] || null;
    return { ok: true, weekId: w, nextResetAt: raidNextResetAt(), serverTime: Date.now(), entries: entries.slice(0, 50), myRank: myEntry ? myEntry.rank : 0, myEntry: myEntry, total: entries.length, conn: 'offline', source: 'local', loadedAt: Date.now() };
  }
  function raidLoadRank(force) {
    const cur = raidWeekId();
    if (!force && raidData && raidData.weekId === cur && raidData.loadedAt && (Date.now() - raidData.loadedAt < 15000)) return Promise.resolve(raidData);
    const fallback = raidFallbackRank(cur);
    if (!Core() || !Core().api) { raidData = fallback; return Promise.resolve(raidData); }
    return Core().api('raid/rank?week=' + encodeURIComponent(cur)).then(function (res) {
      if (!res || !Array.isArray(res.entries)) throw new Error('bad_rank');
      const uid = (Core().me && Core().me.uid) || '';
      const resWeek = res.weekId || cur;
      const rec = raidWeekRec();
      const myLocal = (resWeek === cur && rec.best > 0) ? raidLocalEntry(rec) : null;
      let list = raidSortEntries(res.entries.concat(res.myEntry ? [res.myEntry] : []));
      if (myLocal) {
        const merged = list.map(function (e) {
          if (e.uid !== myLocal.uid) return e;
          if (myLocal.score > e.score) return Object.assign({}, e, { score: myLocal.score, cleared: myLocal.cleared ? 1 : e.cleared, updated: myLocal.updated || e.updated, name: myLocal.name, avatar: myLocal.avatar || e.avatar });
          return e;
        });
        if (!merged.some(function (e) { return e.uid === myLocal.uid; })) merged.push(myLocal);
        list = raidSortEntries(merged);
      }
      const myFromList = list.filter(function (e) { return e.uid === uid; })[0] || null;
      const myEntry = myFromList || (res.myEntry ? raidNormEntry(res.myEntry) : null);
      const myRank = myFromList ? myFromList.rank : Math.max(0, toInt(res.myRank, 0));
      let conn = 'server';
      if (window.IS_WEB_BUILD) conn = (Number(res.hubLive) > 0) ? 'hub' : 'pending';
      const st = Number(res.serverTime) || Date.now();
      raidServerOffset = st - Date.now();
      raidData = {
        ok: true, weekId: resWeek, nextResetAt: Number(res.nextResetAt) || raidNextResetAt(), serverTime: st,
        entries: list.slice(0, 50), myRank: myRank, myEntry: myEntry, total: Math.max(list.length, toInt(res.total, 0)),
        conn: conn, source: conn === 'server' ? 'server' : (conn === 'hub' ? 'hub' : 'local'), loadedAt: Date.now()
      };
      return raidData;
    }).catch(function () {
      raidData = fallback;
      return raidData;
    });
  }
  function raidSubmitScore(score, dmg, cleared, weekId) {
    const C = Core();
    const rec = raidWeekRec();
    const payload = {
      weekId: weekId || rec.weekId, score: Math.max(0, toInt(score, 0)), damage: Math.max(0, toInt(dmg, 0)), cleared: cleared ? 1 : 0,
      name: (C && C.me && C.me.name) || '모험가', avatar: (C && C.avatarCardId) ? (C.avatarCardId() || '') : ''
    };
    if (!C || !C.api) return Promise.resolve({ ok: false, offline: true });
    const seq = ++raidSubmitSeq;
    return C.api('raid/submit', 'POST', payload).then(function (res) {
      if (res && res.ok && seq === raidSubmitSeq) {
        const cur = raidWeekId();
        const r2 = raidWeekRec();
        const myLocal = r2.best > 0 ? raidLocalEntry(r2) : null;
        const base = (raidData && raidData.weekId === cur && Array.isArray(raidData.entries)) ? raidData.entries : [];
        const list = raidSortEntries(base.concat(res.entry ? [res.entry] : []).concat(myLocal ? [myLocal] : []));
        const mine = list.filter(function (e) { return e.uid === myLocal.uid; })[0] || null;
        raidData = Object.assign({}, raidData, {
          ok: true, weekId: cur, entries: list.slice(0, 50), myEntry: mine || (res.entry ? raidNormEntry(res.entry) : null),
          myRank: mine ? mine.rank : Math.max(0, toInt(res.myRank, 0)), total: Math.max(list.length, toInt(res.total, 0)), loadedAt: 0
        });
      }
      return res;
    }).catch(function (e) { return { ok: false, offline: true, error: String((e && e.message) || e) }; });
  }

  /* ---------- 전투 시작 · 10턴 결산 ---------- */
  function raidStart(opts) {
    opts = opts || {};
    const C = Core(), E2 = E();
    if (!C || !E2) return false;
    const deck = C.activeDeck ? C.activeDeck() : null;
    if (!deck) { toast('내 덱을 불러올 수 없습니다'); return false; }
    const cards = (deck.cards || []).slice();
    const errs = (C.validateDeck ? C.validateDeck(cards) : []) || [];
    const unknown = cards.filter(function (id) { return !MD.CARD[id]; });
    if (errs.length || unknown.length) { toast('내 덱 오류 — ' + (errs[0] || '알 수 없는 카드가 포함되어 있습니다')); return false; }
    /* v99: 🎫 일일 도전 횟수 — 거대 보스전 시작 시 1회 차감 (GM 무제한) */
    if (!dlCan('raid')) {
      if (!opts.auto) dlRechargeModal('raid', { afterBuy: function () { return raidStart(); } });
      return false;
    }
    raidEnsureWeek();
    const weekId = raidWeekId();
    const boss = raidBossForWeek(weekId);
    const info = raidEnemyInfo(weekId, boss);
    const meta = {
      raid: { weekId: weekId, bossId: boss.id, bossName: boss.name, bossIcon: boss.icon, bossHp: RAID.BOSS_HP, maxTurns: RAID.MAX_TURNS, dmg: 0, myTurns: 0, cleared: false },
      aiLevel: info.ai.id,
      stage: { no: 1, title: '주간 거대 보스 · ' + boss.name, bossName: boss.name, quote: '', taunt: '', passiveText: '' }
    };
    let state;
    try {
      state = E2.newGame({
        seed: rnd(1e9) + 1, mode: 'raid', meta: meta,
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: cards, deckName: deck.name, heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
        p1: { uid: 'raid_' + boss.id, name: boss.name, heroImg: boss.img, heroName: boss.icon + ' ' + boss.name, deck: info.deck.slice(), deckName: info.deckName, isAI: true, ai: info.ai.id, bossHp: RAID.BOSS_HP }
      });
    } catch (e) {
      console.error('raid newGame', e);
      toast('전투를 시작할 수 없습니다');
      return false;
    }
    /* v99: 보스전 생성 성공 후 1회 차감 (GM 은 차감 없음) */
    const dres = dlConsume('raid');
    if (!dres.ok) {
      if (!opts.auto) dlRechargeModal('raid', { afterBuy: function () { return raidStart(); } });
      return false;
    }
    MD.Battle.start({
      state: state, myIdx: 0, mode: 'raid', meta: meta,
      onFinish: function (win, s) { raidFinish(win, s); },
      onForfeit: function () { }
    });
    return true;
  }

  function raidFinish(win, s) {
    try {
      const C = Core();
      const rd = (s && s.meta && s.meta.raid) ? s.meta.raid : null;
      if (!rd) {
        Packs().showResult({
          win: !!win, title: 'RAID RESULT', sub: '👹 주간 거대 보스 — 전투 기록을 찾을 수 없습니다', rewards: [],
          buttons: [{ label: '👹 주간 거대 보스로', cls: 'lg', onClick: function () { gotoView('raid'); } }]
        });
        return;
      }
      if (rd.settled) {
        Packs().showResult({
          win: !!win, title: 'RAID RESULT', sub: '👹 주간 거대 보스 — 이미 처리된 전투입니다', rewards: [],
          buttons: [
            { label: '👹 주간 거대 보스로', cls: 'lg', onClick: function () { gotoView('raid'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
          ]
        });
        return;
      }
      rd.settled = true;
      const weekId = String(rd.weekId || raidWeekId());
      const curWeek = raidWeekId();
      const sameWeek = (weekId === curWeek);
      raidEnsureWeek();
      const rec = raidWeekRec();
      const p1hp = (s.players && s.players[1]) ? Math.max(0, toInt(s.players[1].hp, 0)) : 0;
      const cleared = p1hp <= 0 || rd.cleared === true || toInt(rd.dmg, 0) >= RAID.BOSS_HP;
      const dmg = cleared ? RAID.BOSS_HP : Math.max(0, Math.min(RAID.BOSS_HP - 1, toInt(rd.dmg, Math.max(0, RAID.BOSS_HP - p1hp))));
      const score = dmg + (cleared ? RAID.CLEAR_BONUS : 0);
      const turnsUsed = Math.max(1, Math.min(RAID.MAX_TURNS, toInt(rd.myTurns, RAID.MAX_TURNS)));
      const bossName = rd.bossName || raidBossForWeek(curWeek).name;
      const rewards = [];
      let newBest = false, partGold = 0, prevBest = 0;
      if (sameWeek) {
        prevBest = rec.best;
        rec.attempts += 1;
        if (score > rec.best) { rec.best = score; newBest = true; }
        if (cleared) rec.clears = (rec.clears || 0) + 1;
        rec.updated = Date.now();
        raidSaveRec(rec);
        const claims = raidClaims();
        const pKey = raidClaimKey(curWeek, 'part');
        if (claims.indexOf(pKey) < 0) {
          claims.push(pKey); tSet(RAID.CLAIMED_KEY, claims);
          partGold = RAID.PARTICIPATION_GOLD;
          if (C) C.addGold(partGold);
        }
        rewards.push({ txt: '👹 이번 판 데미지 — ' + fmt(dmg) + '딜' + (cleared ? (' + 처치 보너스 +' + RAID.CLEAR_BONUS + ' = ' + fmt(score) + '딜!') : '') });
        rewards.push({ txt: (newBest ? ('🏆 새 주간 최고 기록! — ' + fmt(rec.best) + '딜') : ('🏆 이번 주 최고 기록 — ' + fmt(rec.best) + '딜')) + ((prevBest > 0 && !newBest) ? (' (이번 판 ' + fmt(score) + '딜)') : '') });
        if (partGold > 0) rewards.push({ txt: '🎁 첫 도전 참가 보상 — 💰 +' + fmt(partGold) + ' G (주간 1회 자동 지급)' });
        const claimable = RAID_MILESTONES.filter(function (m) { return rec.best >= m.need && !raidIsClaimed(curWeek, m.need); });
        if (claimable.length) rewards.push({ txt: '🎁 받을 수 있는 딜 보상 ' + claimable.length + '개 (' + claimable.map(function (m) { return m.need + '딜'; }).join(' · ') + ') — 주간 거대 보스 화면에서 수령!' });
        try { const sp = raidSubmitScore(score, dmg, cleared, curWeek); if (sp && sp.catch) sp.catch(function () { }); } catch (e2) { }
      } else {
        rewards.push({ txt: '👹 이번 판 데미지 — ' + fmt(dmg) + '딜' + (cleared ? (' · 처치 보너스 +' + RAID.CLEAR_BONUS) : '') });
        rewards.push({ txt: '⏰ 주간 시즌이 바뀌어 새 주차 기록에는 반영되지 않습니다 — 새 주차 ' + curWeek + ' ' + raidBossForWeek(curWeek).icon + ' ' + raidBossForWeek(curWeek).name });
      }
      const claimableNow = raidClaimableList();
      const title = cleared ? 'WORLD BOSS SLAIN' : 'RAID RESULT';
      const sub = cleared
        ? ('👹 주간 거대 보스 「' + bossName + '」 격파! — ' + fmt(dmg) + '딜 + 처치 보너스 +' + RAID.CLEAR_BONUS + ' = ' + fmt(score) + '딜 (' + turnsUsed + '턴)')
        : (s.winner === 0
          ? ('⏱ 10턴 종료 — 「' + bossName + '」에게 ' + fmt(dmg) + '딜! · 이번 주 최고 ' + fmt(raidWeekRec().best) + '딜')
          : ('💀 「' + bossName + '」에게 패배 — ' + fmt(dmg) + '딜 기록 · 이번 주 최고 ' + fmt(raidWeekRec().best) + '딜'));
      const buttons = [];
      if (claimableNow.length) buttons.push({ label: '🎁 딜 보상 ' + claimableNow.length + '개 받기 ▶', cls: 'lg', onClick: function () { gotoView('raid'); } });
      buttons.push({ label: '⚔ 다시 도전 ▶', cls: claimableNow.length ? '' : 'lg', onClick: function () { raidStart(); } });
      buttons.push({ label: '👹 주간 거대 보스로', cls: '', onClick: function () { gotoView('raid'); } });
      buttons.push({ label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } });
      Packs().showResult({ win: (cleared || s.winner === 0), title: title, sub: sub, rewards: rewards, buttons: buttons });
      /* v96: 🔁 GM 연속 자동 — 주간 거대 보스 — 400 HP 격파(완주) 또는 패배 시 정지 · 10턴 결산 후에는 다시 도전 자동 시작 */
      if (cleared) {
        autoStop('🔁 연속 자동 정지 — 👹 주간 거대 보스 「' + bossName + '」 격파! ' + fmt(score) + '딜');
      } else if (!win) {
        autoStop('🔁 연속 자동 정지 — 👹 주간 거대 보스 「' + bossName + '」 패배 (' + fmt(dmg) + '딜)');
      } else if (dlCan('raid')) {
        autoContinue({ mode: 'raid', label: '👹 주간 거대 보스 다시 도전 (이번 주 최고 ' + fmt(raidWeekRec().best) + '딜)', delay: 1500, run: function () { return raidStart({ auto: true }); } });
      } else {
        autoStop('🔁 연속 자동 정지 — 👹 주간 거대 보스 ' + DAILY.MSG_EMPTY);
      }
    } catch (e) {
      console.error('finishRaidBattle error', e);
      try {
        Packs().showResult({
          win: !!win, title: win ? 'RAID RESULT' : 'DEFEAT', sub: '주간 거대 보스 결과 처리 중 오류', rewards: [],
          buttons: [{ label: '👹 주간 거대 보스로', cls: 'lg', onClick: function () { gotoView('raid'); } }]
        });
      } catch (e2) { }
    }
  }

  /* ---------- 요약 · 화면 ---------- */
  function raidSummary() {
    raidEnsureWeek();
    const weekId = raidWeekId();
    const rec = raidWeekRec();
    const boss = raidBossForWeek(weekId);
    const d = (raidData && raidData.weekId === weekId) ? raidData : null;
    return {
      weekId: weekId, boss: { id: boss.id, icon: boss.icon, name: boss.name, attrs: boss.attrs.slice(), img: boss.img, trait: boss.trait },
      best: rec.best, attempts: rec.attempts, clears: rec.clears, titles: rec.titles.slice(),
      myRank: d ? Math.max(0, toInt(d.myRank, 0)) : 0, total: d ? Math.max(0, toInt(d.total, 0)) : 0,
      nextResetAt: raidNextResetAt(), remainingMs: Math.max(0, raidNextResetAt() - Date.now()),
      claimable: RAID_MILESTONES.filter(function (m) { return rec.best >= m.need && !raidIsClaimed(weekId, m.need); }).length
    };
  }

  function raidConnInfo(d) {
    if (!window.IS_WEB_BUILD) {
      if (d && d.conn === 'offline') return { txt: '📴 오프라인 · 로컬 기록', cls: 'offline' };
      return { txt: '🌐 전체 서버 실시간', cls: 'live' };
    }
    if (d && d.conn === 'hub') return { txt: '🌐 전체 서버 실시간', cls: 'live' };
    if (d && d.conn === 'pending') return { txt: '🟡 연결 중… · 로컬 기록', cls: 'pending' };
    return { txt: '📴 오프라인 · 로컬 기록', cls: 'offline' };
  }

  function raidMsRowHTML(ms, weekId, best) {
    const isClaimed = raidIsClaimed(weekId, ms.need);
    const claimable = !isClaimed && best >= ms.need;
    const st = isClaimed ? 'claimed' : (claimable ? 'claimable' : 'locked');
    const txt = raidRewardText(ms);
    let right;
    if (isClaimed) right = '<span class="orig-tms-state">✔ 수령 완료</span>';
    else if (claimable) right = '<button type="button" class="orig-tms-btn" data-raid-claim="' + ms.need + '">🎁 받기 ▶</button>';
    else right = '<span class="orig-tms-state">🔒 ' + ms.need + '딜 필요</span>';
    const cdef = ms.card ? egCardObj(ms.card) : null;
    const cid = ms.card ? (egCardDef(ms.card) || {}).id : '';
    const cthumb = cdef ? '<span class="orig-tms-cthumb" data-card-id="' + esc(cid) + '" title="' + esc(cdef.name) + '"><img src="' + esc(MD.Art.cardUrl(cid)) + '" data-art-path="' + esc(cdef.art || ('assets/cards/' + cid + '.webp')) + '" alt="' + esc(cdef.name) + '"></span>' : '';
    return '<div class="orig-tms ' + st + '" data-ms-need="' + ms.need + '" data-state="' + st + '"' + (cdef ? (' data-ms-card="' + esc(cid) + '"') : '') + '>' +
      '<span class="orig-tms-ico">' + (isClaimed ? '✔' : (ms.clear ? '👹' : '🎁')) + '</span>' +
      '<span class="orig-tms-body"><b>' + esc(ms.label + (ms.clear ? ' — 거대 보스 격파!' : ' 보상')) + (cdef ? ' <em class="orig-tms-cardbadge">🃏 전용 신화</em>' : '') + '</b><span>' + esc(txt) + '</span></span>' +
      cthumb +
      right +
    '</div>';
  }

  function stopRaidTimer() { if (raidTimer) { clearInterval(raidTimer); raidTimer = null; } }
  function raidStartTimer() {
    stopRaidTimer();
    const tick = function () {
      const cnt = document.getElementById('orig-raid-countdown');
      const season = document.getElementById('orig-raid-season');
      if (!cnt || !season) { stopRaidTimer(); return; }
      const reset = Number(season.dataset.nextReset) || raidNextResetAt();
      const rem = Math.max(0, reset - (Date.now() + (raidServerOffset || 0)));
      cnt.textContent = '남은 시간 ' + raidFmtRemain(rem);
      if (rem <= 0) { stopRaidTimer(); }
    };
    tick();
    raidTimer = setInterval(tick, 1000);
  }

  function renderRaid(el) {
    if (!el) return;
    const C = Core();
    raidEnsureWeek();
    const weekId = raidWeekId();
    const rec = raidWeekRec();
    const boss = raidBossForWeek(weekId);
    const info = raidEnemyInfo(weekId, boss);
    const deck = (C && C.activeDeck) ? C.activeDeck() : { name: '내 덱', cards: [] };
    const cards = (deck.cards || []).slice();
    const errs = ((C && C.validateDeck) ? C.validateDeck(cards) : []) || [];
    const unknown = cards.filter(function (id) { return !MD.CARD[id]; });
    const deckOk = !errs.length && !unknown.length;
    const reset = raidNextResetAt();
    const rem = Math.max(0, reset - Date.now());
    const d = (raidData && raidData.weekId === weekId) ? raidData : null;
    const conn = raidConnInfo(d);
    const rankRows = (d && d.entries) ? d.entries.slice(0, 10) : [];
    const myUid = (C && C.me && C.me.uid) || '';
    const myRank = d ? Math.max(0, toInt(d.myRank, 0)) : 0;
    const totalN = d ? Math.max(0, toInt(d.total, 0)) : 0;
    const cardsHTML = cards.map(function (id) {
      const c = MD.CARD[id];
      const nm = c ? c.name : id;
      const url = c ? MD.Art.cardUrl(id) : '';
      return '<span class="otd-card" title="' + esc(nm) + '"><img src="' + url + '" data-art-path="' + esc(c && c.art ? c.art : ('assets/cards/' + id + '.webp')) + '" alt="' + esc(nm) + '"></span>';
    }).join('');
    const attrsHTML = boss.attrs.map(function (a) {
      const inf = (MD.ATTRS && MD.ATTRS[a]) || { name: a, color: '#999' };
      return '<span class="orig-raid-attr" style="--ac:' + esc(inf.color || '#999') + '" title="' + esc(inf.name || a) + ' 속성">' + esc(a + ' ' + (inf.name || a)) + '</span>';
    }).join('');
    const msHTML = RAID_MILESTONES.map(function (ms) { return raidMsRowHTML(ms, weekId, rec.best); }).join('');
    const nextMs = RAID_MILESTONES.filter(function (m) { return rec.best < m.need; })[0] || null;
    const msHeadSub = nextMs
      ? ('이번 주 최고 ' + fmt(rec.best) + '딜 · 다음 보상 ' + nextMs.need + '딜')
      : ('이번 주 최고 ' + fmt(rec.best) + '딜 · 모든 딜 보상 달성!');
    const rarTxt = [['common', '일반'], ['rare', '희귀'], ['epic', '영웅급'], ['legend', '전설'], ['hero', '신화'], ['primordial', '태초']]
      .filter(function (p) { return info.rarity[p[0]] > 0; })
      .map(function (p) { return p[1] + ' ' + info.rarity[p[0]]; }).join(' · ');
    const titles = rec.titles || [];
    const raidCardOwned = egCardOwned('raid');
    const raidCardBackfill = raidCardBackfillNeeded();
    const raidCardHTML = egCardRewardHTML('raid', {
      claimable: rec.best >= 400 && !raidCardOwned, how: '400딜 격파 보상 · 주간 1회 (보유 중이면 💎 +100)',
      extraHTML: raidCardBackfill ? '<button type="button" class="orig-egc-claim" id="orig-raid-card-backfill">🃏 400딜 격파 전용 신화 카드 소급 수령 ▶</button>' : ''
    });
    const titlesHTML = '<div class="orig-tower-titles orig-raid-titles" id="orig-raid-titles"><span class="ott-lb">🏅 획득 칭호</span>' +
      (titles.length ? titles.map(function (t) { return '<span class="orig-tower-titlechip">' + esc(t) + '</span>'; }).join('') : '<span class="ott-none">아직 없음 — 400딜 격파 시 「👹 거대 보스 토벌자」</span>') + '</div>';
    const rankHTML = rankRows.length
      ? rankRows.map(function (e, i) {
          const rk = e.rank || (i + 1);
          const medal = rk === 1 ? '🥇' : (rk === 2 ? '🥈' : (rk === 3 ? '🥉' : (rk + '위')));
          const mine = e.uid === myUid;
          return '<div class="orig-raid-rankrow' + (mine ? ' me' : '') + '" data-rank="' + rk + '" data-score="' + e.score + '" data-mine="' + (mine ? '1' : '0') + '">' +
            '<span class="orr-rank">' + medal + '</span>' +
            '<span class="orr-name">' + esc(e.name || '모험가') + (mine ? ' <em>나</em>' : '') + (e.cleared ? ' <i>👹격파</i>' : '') + '</span>' +
            '<span class="orr-score"><b>' + fmt(e.score) + '</b>딜</span>' +
          '</div>';
        }).join('')
      : '<div class="orig-raid-rankempty" id="orig-raid-rankempty">아직 이번 주 기록이 없습니다 — 첫 도전으로 1위를 노려보세요!</div>';

    el.innerHTML =
      '<div class="orig-quest orig-raid" id="orig-raid" data-view="raid" data-week="' + esc(weekId) + '" data-boss="' + esc(boss.id) + '" data-best="' + rec.best + '" data-attempts="' + rec.attempts + '" data-my-rank="' + myRank + '" data-deck-ok="' + (deckOk ? '1' : '0') + '" data-boss-hp="' + RAID.BOSS_HP + '" data-max-turns="' + RAID.MAX_TURNS + '" data-reset="' + reset + '">' +
        '<header class="orig-q-head orig-q-subhead">' +
          '<button type="button" class="orig-q-back" data-qback="hub" aria-label="퀘스트 허브로">◀</button>' +
          '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">ENDGAME · 내 덱 도전</div><h1 class="orig-q-title">👹 주간 거대 보스</h1></div>' +
        '</header>' +
        dlHeadHTML('raid') +

        '<section class="orig-raid-hero" id="orig-raid-hero" data-week="' + esc(weekId) + '" data-boss="' + esc(boss.id) + '" data-boss-hp="' + RAID.BOSS_HP + '">' +
          '<img class="ora-portrait" src="' + MD.Art.url(boss.img) + '" data-art-path="' + esc(boss.img) + '" alt="' + esc(boss.name) + '">' +
          '<div class="ora-body">' +
            '<div class="ora-topline">' +
              '<span class="orig-raid-season" id="orig-raid-season" data-week="' + esc(weekId) + '" data-next-reset="' + reset + '">시즌 ' + esc(weekId) + '</span>' +
              '<span class="orig-raid-countdown" id="orig-raid-countdown">남은 시간 ' + esc(raidFmtRemain(rem)) + '</span>' +
            '</div>' +
            '<div class="orig-raid-bossname" id="orig-raid-bossname">' + esc(boss.icon + ' ' + boss.name) + '</div>' +
            '<div class="orig-raid-attrs" id="orig-raid-attrs">' + attrsHTML + '</div>' +
            '<div class="orig-raid-trait" id="orig-raid-trait">' + esc(boss.trait) + '</div>' +
            '<div class="orig-raid-hprow">' +
              '<span class="orh-lb">BOSS HP</span>' +
              '<span class="orh-bar"><i style="width:100%"></i></span>' +
              '<b class="orh-n" id="orig-raid-hp">' + RAID.BOSS_HP + ' / ' + RAID.BOSS_HP + '</b>' +
              '<span class="orh-turns">⏱ ' + RAID.MAX_TURNS + '턴</span>' +
            '</div>' +
            '<div class="orig-raid-stats">' +
              '<span class="orig-raid-stat best" id="orig-raid-best">이번 주 최고 <b>' + fmt(rec.best) + '</b>딜</span>' +
              '<span class="orig-raid-stat attempts" id="orig-raid-attempts">도전 <b>' + rec.attempts + '</b>회</span>' +
              '<span class="orig-raid-stat rank" id="orig-raid-myrank">내 순위 <b>' + (myRank > 0 ? (myRank + '위') : '—') + '</b>' + (totalN > 0 ? (' <small>/ ' + totalN + '명</small>') : '') + '</span>' +
            '</div>' +
          '</div>' +
        '</section>' +

        '<div class="orig-raid-rule" id="orig-raid-rule">' +
          '<span class="orr-ico">⏱</span>' +
          '<span class="orr-body"><b>내 턴 ' + RAID.MAX_TURNS + '턴 제한 · 최대 딜 도전</b><span>' + RAID.MAX_TURNS + '턴이 끝나면 즉시 결산 — 이번 판에 보스에게 넣은 누적 데미지가 점수! ' + RAID.BOSS_HP + ' HP를 다 깎으면 처치 보너스 +' + RAID.CLEAR_BONUS + '딜과 즉시 격파!</span></span>' +
        '</div>' +

        '<section class="orig-tower-deck orig-raid-deck' + (deckOk ? '' : ' bad') + '" id="orig-raid-deck" data-deck-ok="' + (deckOk ? '1' : '0') + '" data-deck-key="' + esc(deck.key || '') + '">' +
          '<div class="otd-head">' +
            '<span class="otd-lb">내 덱</span>' +
            '<b class="otd-name" id="orig-raid-deck-name">' + esc(deck.name || '내 덱') + '</b>' +
            '<span class="otd-attrs" id="orig-raid-deck-attrs">' + attrChipsHTML(cards) + '</span>' +
            '<button type="button" class="orig-tower-deckbtn" id="orig-raid-change-deck">덱 변경</button>' +
          '</div>' +
          (deckOk ? '' : '<div class="otd-err" id="orig-raid-deck-err">⚠ 덱 오류 — ' + esc(errs[0] || '알 수 없는 카드가 포함되어 있습니다') + ' · 덱을 바꿔 주세요</div>') +
          '<div class="otd-cards" id="orig-raid-deck-cards">' + cardsHTML + '</div>' +
        '</section>' +

        '<section class="orig-tower-enemy orig-raid-enemy" id="orig-raid-enemy" data-boss="' + esc(boss.id) + '" data-theme="' + esc(boss.attrs.join('')) + '" data-enemy-hp="' + RAID.BOSS_HP + '">' +
          '<img class="ote-portrait" src="' + MD.Art.url(info.img) + '" data-art-path="' + esc(info.img) + '" alt="">' +
          '<span class="ote-body">' +
            '<span class="ote-lb">' + esc(boss.icon) + ' 이번 주 상대 — ' + esc(info.themeName) + ' 테마 덱</span>' +
            '<b>' + esc(boss.name) + '</b>' +
            '<span>보스 HP ' + RAID.BOSS_HP + ' · ' + RAID.MAX_TURNS + '턴 · AI ' + esc(info.ai.label) + ' · ' + esc(rarTxt) + ' · 주문 ' + info.spells + '장</span>' +
          '</span>' +
        '</section>' +

        '<button type="button" class="orig-tower-start orig-raid-start" id="orig-raid-start"' + (deckOk ? '' : ' disabled') + '>⚔ 보스 도전 ▶ <small>' + esc(boss.icon + ' ' + boss.name + ' · HP ' + RAID.BOSS_HP + ' · ' + RAID.MAX_TURNS + '턴') + '</small></button>' +

        '<section class="orig-tower-mswrap orig-raid-ms" id="orig-raid-ms" data-best="' + rec.best + '">' +
          '<div class="orig-tower-mshead"><b>🎁 주간 딜 보상 <small>(이번 주 최고 딜 기준 · 중복 수령 불가)</small></b><span id="orig-raid-ms-sub">' + esc(msHeadSub) + '</span></div>' +
          msHTML +
        '</section>' +
        raidCardHTML +
        titlesHTML +

        '<section class="orig-raid-rank" id="orig-raid-rank" data-conn="' + conn.cls + '" data-total="' + totalN + '">' +
          '<div class="orig-raid-rankhead"><b>🌐 주간 딜 랭킹</b><span class="orig-raid-conn ' + conn.cls + '" id="orig-raid-conn">' + esc(conn.txt) + '</span></div>' +
          '<div class="orig-raid-ranksub">' + esc(weekId) + ' 시즌 서버 전체 최고 딜 — 자동 제출 · 최고 기록 갱신 시 반영</div>' +
          '<div class="orig-raid-ranks" id="orig-raid-ranks">' + rankHTML + '</div>' +
        '</section>' +
        '<div class="orig-q-foot">매주 월요일 00:00(KST) 새 시즌 — 거대 보스 로테이션 · 내 덱 12장으로 ' + RAID.MAX_TURNS + '턴 최대 딜 도전 · 🎫 하루 3회 도전(00:00 KST 자동 충전 · 💎 ' + DAILY.PACKS.raid.gems + '로 +' + DAILY.PACKS.raid.n + '회) · 첫 도전 참가 보상 💰 ' + fmt(RAID.PARTICIPATION_GOLD) + ' G</div>' +
      '</div>';

    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-qback],[data-raid-claim],#orig-raid-card-backfill,#orig-raid-start,#orig-raid-change-deck,[data-dl-recharge]') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.qback === 'hub') { stopRaidTimer(); gotoView('hub'); return; }
      if (t.getAttribute('data-dl-recharge')) { dlRechargeModal(t.getAttribute('data-dl-recharge')); return; }
      if (t.id === 'orig-raid-change-deck') { try { UI().show('deck'); } catch (e2) { } return; }
      if (t.id === 'orig-raid-start') {
        if (t.disabled || !deckOk) { toast('내 덱을 먼저 확인해 주세요'); return; }
        raidStart(); return;
      }
      if (t.getAttribute('data-raid-claim')) { raidClaimAndShow(Number(t.getAttribute('data-raid-claim'))); return; }
      if (t.id === 'orig-raid-card-backfill') { raidClaimCardBackfillAndShow(); return; }
    };

    raidStartTimer();
    if (!d || !d.loadedAt || (Date.now() - d.loadedAt > 15000)) {
      raidLoadRank().then(function () {
        const el2 = document.getElementById('orig-raid');
        if (el2 && UI() && UI().current === 'story') renderRaid(el2);
      });
    }
  }

  /* ---------- 공개 API ---------- */
  EG.Raid = {
    KEYS: RAID, BOSSES: RAID_BOSSES, MILESTONES: RAID_MILESTONES, TITLE: RAID.TITLE,
    WEEK_KEY: RAID.WEEK_KEY, BEST_KEY: RAID.BEST_KEY, ATTEMPTS_KEY: RAID.ATTEMPTS_KEY, CLAIMED_KEY: RAID.CLAIMED_KEY, CARD_KEY: RAID.CARD_KEY,
    cardWeek: raidCardWeek, cardBackfillNeeded: raidCardBackfillNeeded, claimCardBackfill: raidClaimCardBackfill, claimCardBackfillAndShow: raidClaimCardBackfillAndShow,
    BOSS_HP: RAID.BOSS_HP, MAX_TURNS: RAID.MAX_TURNS, CLEAR_BONUS: RAID.CLEAR_BONUS, PARTICIPATION_GOLD: RAID.PARTICIPATION_GOLD,
    weekId: raidWeekId, nextResetAt: raidNextResetAt, fmtRemain: raidFmtRemain, fmtRemainShort: raidFmtRemainShort,
    bossForWeek: raidBossForWeek, bossIndexForWeek: raidBossIndexForWeek, bosses: function () { return RAID_BOSSES.slice(); },
    seed: raidSeed, enemyDeck: raidEnemyDeck, enemyInfo: raidEnemyInfo,
    rec: raidWeekRec, best: raidBest, attempts: raidAttempts, titles: raidTitles, claims: raidClaims, isClaimed: raidIsClaimed,
    milestones: function () { return RAID_MILESTONES.slice(); }, milestoneByNeed: raidMilestoneByNeed, rewardText: raidRewardText,
    claimMilestone: raidClaimMilestone, claimAndShow: raidClaimAndShow, claimableList: raidClaimableList,
    start: raidStart, finish: raidFinish, render: renderRaid, summary: raidSummary, gotoView: gotoView,
    rankData: function () { return raidData; }, setRankData: function (d) { raidData = d || { ok: false, weekId: null, entries: [], myRank: 0, total: 0, loadedAt: 0, conn: 'pending' }; },
    loadRank: raidLoadRank, submitScore: raidSubmitScore, fallbackRank: raidFallbackRank, sortEntries: raidSortEntries, normEntry: raidNormEntry
  };
  EG.raidSummary = raidSummary;
  EG.raidStart = raidStart;

  /* ============================================================
     6. 🏆 주간 제약 챌린지 (v92 · Weekly Constraint Challenge)
        — KST ISO 주(YYYY-Www) 시즌 · 매주 1개의 덱 제약 테마 로테이션(6종)
        — 같은 주간 제약을 만족하는 내 덱으로 AI 3연전(1/3 초급 · 2/3 중급 · 3/3 상급 · HP 20/26/34)
        — 저장: md_challenge_week(주간 시즌 기록 · prevWeekId/prevCleared 보존) · md_challenge_cleared(이번 주 통과 단계)
          · md_challenge_claimed(주별 수령 키 'YYYY-Www:1'…) · md_challenge_titles(누적 칭호)
        — 보상(주별·단계별 1회 수령 · 중복 절대 차단): 1단계 800 G·💎20 / 2단계 1,600 G·💎40·📜 주문서 / 3단계 3,200 G·💎80·🔨 망치·🎒 프리미엄 팩·칭호 「🏆 제약의 파훼자」
     ============================================================ */
  const CHAL = {
    WEEK_KEY: 'md_challenge_week', CLEARED_KEY: 'md_challenge_cleared', CLAIMED_KEY: 'md_challenge_claimed', TITLES_KEY: 'md_challenge_titles', CARD_KEY: 'md_challenge_card_v93',
    STAGES: 3, SEED_BASE: 104729 + 92, SEED_MUL: 7919,
    TITLE: '🏆 제약의 파훼자',
    WEEK_MS: 7 * 24 * 3600 * 1000, KST_OFF: 9 * 3600 * 1000
  };
  /* 주간 로테이션 덱 제약 테마 6종 */
  const CHAL_THEMES = [
    { id: 'single_attr', icon: '🎯', name: '단일 속성 마스터', short: '모든 카드 1속성으로만 구성', rule: '1속성', check: '1속성' },
    { id: 'low_cost', icon: '⚡', name: '저코스트 러시', short: '전 카드 Lv.1 코스트 3 이하만', rule: '코스트 3 이하', check: '코스트 3 이하' },
    { id: 'spell_heavy', icon: '🔮', name: '마법사의 시대', short: '주문 카드 6장 이상', rule: '주문 6장 이상', check: '주문 6장 이상' },
    { id: 'creature_army', icon: '🐺', name: '야수의 군단', short: '크리처 카드 9장 이상', rule: '크리처 9장 이상', check: '크리처 9장 이상' },
    { id: 'budget_rarity', icon: '🪙', name: '서민의 반란', short: '일반·희귀 카드만 (영웅급·전설·신화·태초 금지)', rule: '일반·희귀 카드만', check: '일반·희귀 카드만' },
    { id: 'tri_attr', icon: '🌈', name: '삼원소 조화', short: '정확히 3속성, 각 속성 3장 이상', rule: '정확히 3속성 · 각 3장 이상', check: '삼원소 3속성' }
  ];
  /* 3단계 연전 — 초급 · 중급 · 상급 (단계별 HP · AI · 보상) */
  const CHAL_STAGES = [
    { no: 1, tier: '초급', icon: '🥉', hp: 20, ai: TOWER_AI.beginner, gold: 800, gems: 20, items: [], packs: [], title: '' },
    { no: 2, tier: '중급', icon: '🥈', hp: 26, ai: TOWER_AI.intermediate, gold: 1600, gems: 40, items: [{ id: 'rate_scroll', n: 1 }], packs: [], title: '' },
    { no: 3, tier: '상급', icon: '🥇', hp: 34, ai: TOWER_AI.master, gold: 3200, gems: 80, items: [{ id: 'artisan_hammer', n: 1 }], packs: [{ id: 'premium', n: 1 }], title: CHAL.TITLE, card: 'challenge', cardFallbackGems: 100 }
  ];
  /* 단계별 상대 덱 등급 가중치 — 874장 수집 풀(852장)에서 결정적 시드로 생성 */
  const CHAL_DECK_WEIGHTS = [
    null,
    { common: 62, rare: 32, epic: 6, legend: 0, hero: 0, primordial: 0 },
    { common: 8, rare: 44, epic: 40, legend: 8, hero: 0, primordial: 0 },
    { common: 0, rare: 6, epic: 38, legend: 40, hero: 16, primordial: 0 }
  ];
  const CHAL_RARITY_KO = { common: '일반', rare: '희귀', epic: '영웅급', legend: '전설', hero: '신화', primordial: '태초', boss: '보스', mythic: '초월' };

  /* ---------- 주간 시즌 · 테마 로테이션 ---------- */
  function chalPad2(n) { return (n < 10 ? '0' : '') + n; }
  function chalWeekId(ms) { return raidWeekId(ms); }
  function chalNextResetAt(ms) { return raidNextResetAt(ms); }
  function chalWeekNum(weekId) {
    const m = /^(\d{4})-W(\d{2})$/.exec(String(weekId || ''));
    if (!m) return 0;
    return (parseInt(m[1], 10) * 53 + parseInt(m[2], 10));
  }
  function chalThemeIndexForWeek(weekId) {
    const n = chalWeekNum(weekId);
    return ((n % CHAL_THEMES.length) + CHAL_THEMES.length) % CHAL_THEMES.length;
  }
  function chalThemeForWeek(weekId) { return CHAL_THEMES[chalThemeIndexForWeek(weekId || chalWeekId())]; }
  function chalThemeById(id) {
    for (let i = 0; i < CHAL_THEMES.length; i++) { if (CHAL_THEMES[i].id === id) return CHAL_THEMES[i]; }
    return null;
  }
  function chalStageDef(no) {
    const n = toInt(no, 0);
    for (let i = 0; i < CHAL_STAGES.length; i++) { if (CHAL_STAGES[i].no === n) return CHAL_STAGES[i]; }
    return null;
  }

  /* ---------- 결정적 상대 덱 · 적 정보 ---------- */
  function chalSeed(weekId, themeId, stage) {
    let h = ((chalWeekNum(weekId) * CHAL.SEED_MUL) + CHAL.SEED_BASE) >>> 0;
    const s = String(themeId || '') + ':' + String(toInt(stage, 1));
    for (let i = 0; i < s.length; i++) h = ((h * 31) + s.charCodeAt(i)) >>> 0;
    return h >>> 0;
  }
  function chalEnemyDeck(weekId, theme, stage) {
    const w = weekId || chalWeekId();
    const th = theme || chalThemeForWeek(w);
    const st = Math.max(1, Math.min(CHAL.STAGES, toInt(stage, 1)));
    const rng = towerRng(chalSeed(w, th.id, st));
    const pool = towerPool();
    const weights = CHAL_DECK_WEIGHTS[st];
    const used = {}, picked = [];
    const attrFilter = (th.id === 'single_attr') ? TOWER_ATTRS[(Math.floor(rng() * TOWER_ATTRS.length) % TOWER_ATTRS.length + TOWER_ATTRS.length) % TOWER_ATTRS.length] : null;
    function gather(attr, ignoreWeights) {
      const out = [];
      for (let i = 0; i < pool.length; i++) {
        const c = pool[i];
        if (used[c.id]) continue;
        if (attr && c.attr !== attr) continue;
        if (!ignoreWeights && (weights[c.rarity] || 0) <= 0) continue;
        out.push(c);
      }
      return out;
    }
    function pick() {
      let cs = gather(attrFilter, false);
      if (!cs.length) cs = gather(attrFilter, true);
      if (!cs.length) cs = gather(null, false);
      if (!cs.length) cs = gather(null, true);
      if (!cs.length) return;
      const c = towerWeightedPick(cs, weights, rng);
      picked.push(c.id); used[c.id] = 1;
    }
    for (let i = 0; i < 12; i++) pick();
    if (picked.length < 12) {
      for (let i = 0; i < pool.length && picked.length < 12; i++) { const c = pool[i]; if (!used[c.id]) { picked.push(c.id); used[c.id] = 1; } }
    }
    return picked;
  }
  function chalEnemyInfo(weekId, theme, stage) {
    const w = weekId || chalWeekId();
    const th = theme || chalThemeForWeek(w);
    const st = Math.max(1, Math.min(CHAL.STAGES, toInt(stage, 1)));
    const def = CHAL_STAGES[st - 1];
    const deck = chalEnemyDeck(w, th, st);
    const rar = { common: 0, rare: 0, epic: 0, legend: 0, hero: 0, primordial: 0 };
    const attrs = {};
    let spells = 0;
    deck.forEach(function (id) {
      const c = MD.CARD[id] || poolIndex()[id]; if (!c) return;
      if (rar[c.rarity] != null) rar[c.rarity]++;
      if (c.type === 'spell') spells++;
      if (c.attr) attrs[c.attr] = (attrs[c.attr] || 0) + 1;
    });
    const img = 'assets/bg/portraits/boss' + (1 + ((Math.abs(chalWeekNum(w)) * 3 + st * 11) % 30)) + '.webp';
    const name = def.icon + ' ' + def.tier + ' 시험관';
    return {
      weekId: w, theme: th, themeId: th.id, themeName: th.name, themeIcon: th.icon, themeRule: th.short,
      stage: st, tier: def.tier, icon: def.icon, hp: def.hp, ai: def.ai, deck: deck,
      name: name, heroName: '🏆 제약 챌린지 ' + st + '/3 · ' + def.tier, deckName: th.name + ' · ' + def.tier + ' 덱',
      img: img, rarity: rar, spells: spells, attrs: Object.keys(attrs),
      attrTxt: Object.keys(attrs).map(function (a) { return towerThemeName(a) + ' ' + attrs[a]; }).join(' · ')
    };
  }

  /* ---------- 실시간 덱 제약 판정 (6종) ----------
     반환: { themeId, ok, items:[{key,label,ok,detail,offenders}], offenders:[cardId], passCount, total } */
  function chalCardInfo(id) { return (MD.CARD && MD.CARD[id]) || poolIndex()[id] || null; }
  function chalNamesTxt(ids, max) {
    const m = max || 4;
    const names = (ids || []).map(function (id) { const c = chalCardInfo(id); return c ? c.name : id; });
    if (names.length <= m) return names.join(', ');
    return names.slice(0, m).join(', ') + ' 외 ' + (names.length - m) + '장';
  }
  function chalNamesCostTxt(infos) {
    const names = infos.slice(0, 4).map(function (x) { const lv1 = x.c.lv && x.c.lv[0]; return x.c.name + '(코스트 ' + (lv1 ? Number(lv1.cost) || 0 : 0) + ')'; });
    if (infos.length > 4) names.push('외 ' + (infos.length - 4) + '장');
    return names.join(', ');
  }
  function chalNamesRarTxt(infos) {
    const names = infos.slice(0, 4).map(function (x) { return x.c.name + '(' + (CHAL_RARITY_KO[x.c.rarity] || x.c.rarity || '?') + ')'; });
    if (infos.length > 4) names.push('외 ' + (infos.length - 4) + '장');
    return names.join(', ');
  }
  function chalEval(themeId, cards) {
    const th = chalThemeById(themeId) || CHAL_THEMES[0];
    const list = Array.isArray(cards) ? cards.slice() : [];
    const infos = list.map(function (id) { return { id: id, c: chalCardInfo(id) }; });
    const known = infos.filter(function (x) { return !!x.c; });
    const complete = known.length > 0 && known.length === list.length;
    const items = [];
    function pushItem(key, label, pass, detail, offenders) {
      items.push({ key: key, label: label, ok: !!pass, detail: detail || '', offenders: (pass ? [] : (offenders || [])).slice() });
    }
    if (th.id === 'single_attr') {
      const cnt = {};
      known.forEach(function (x) { const a = x.c.attr || '?'; cnt[a] = (cnt[a] || 0) + 1; });
      const attrs = Object.keys(cnt).sort(function (a, b) { return (cnt[b] - cnt[a]) || (TOWER_ATTRS.indexOf(a) - TOWER_ATTRS.indexOf(b)); });
      const main = attrs[0] || null;
      const pass = complete && attrs.length === 1;
      const offenders = pass ? [] : known.filter(function (x) { return x.c.attr !== main; }).map(function (x) { return x.id; });
      let detail;
      if (pass) detail = '현재 1속성 (' + towerThemeName(attrs[0]) + ')';
      else if (!attrs.length) detail = '카드 정보를 읽을 수 없습니다';
      else detail = '현재 ' + attrs.length + '속성 (' + attrs.map(function (a) { return towerThemeName(a) + ' ' + cnt[a]; }).join(' · ') + ')' + (offenders.length ? (' · 위반 카드 ' + offenders.length + '장: ' + chalNamesTxt(offenders)) : '');
      pushItem('single_attr', th.check, pass, detail, offenders);
    } else if (th.id === 'low_cost') {
      const badInfos = [];
      known.forEach(function (x) { const lv1 = x.c.lv && x.c.lv[0]; const cost = lv1 ? (Number(lv1.cost) || 0) : 0; if (!(cost <= 3)) badInfos.push(x); });
      const maxCost = known.reduce(function (m, x) { const lv1 = x.c.lv && x.c.lv[0]; const c = lv1 ? (Number(lv1.cost) || 0) : 0; return c > m ? c : m; }, 0);
      const pass = complete && badInfos.length === 0;
      const offenders = badInfos.map(function (x) { return x.id; });
      const detail = pass ? ('전 카드 Lv.1 코스트 3 이하 (최고 코스트 ' + maxCost + ')') : ('위반 카드 ' + badInfos.length + '장: ' + chalNamesCostTxt(badInfos));
      pushItem('low_cost', th.check, pass, detail, offenders);
    } else if (th.id === 'spell_heavy') {
      const nSpell = known.filter(function (x) { return x.c.type === 'spell'; }).length;
      const pass = complete && nSpell >= 6;
      const detail = nSpell >= 6 ? ('주문 ' + nSpell + '장 / 6장 이상') : ('주문 ' + nSpell + '장 / 6장 이상 — ' + (6 - nSpell) + '장 부족');
      pushItem('spell_heavy', th.check, pass, detail, []);
    } else if (th.id === 'creature_army') {
      const nCre = known.filter(function (x) { return x.c.type === 'creature'; }).length;
      const pass = complete && nCre >= 9;
      const detail = nCre >= 9 ? ('크리처 ' + nCre + '장 / 9장 이상') : ('크리처 ' + nCre + '장 / 9장 이상 — ' + (9 - nCre) + '장 부족');
      pushItem('creature_army', th.check, pass, detail, []);
    } else if (th.id === 'budget_rarity') {
      const badInfos = known.filter(function (x) { return !(x.c.rarity === 'common' || x.c.rarity === 'rare'); });
      const pass = complete && badInfos.length === 0;
      const offenders = badInfos.map(function (x) { return x.id; });
      const detail = pass ? '전 카드 일반·희귀' : ('위반 카드 ' + badInfos.length + '장: ' + chalNamesRarTxt(badInfos));
      pushItem('budget_rarity', th.check, pass, detail, offenders);
    } else { /* tri_attr */
      const cnt = {};
      known.forEach(function (x) { const a = x.c.attr || '?'; cnt[a] = (cnt[a] || 0) + 1; });
      const attrs = Object.keys(cnt).sort(function (a, b) { return (cnt[b] - cnt[a]) || (TOWER_ATTRS.indexOf(a) - TOWER_ATTRS.indexOf(b)); });
      let pass = false, offenders = [], detail = '';
      if (attrs.length === 3) {
        const deficient = attrs.filter(function (a) { return cnt[a] < 3; });
        pass = complete && deficient.length === 0;
        const cntTxt = attrs.map(function (a) { return towerThemeName(a) + ' ' + cnt[a]; }).join(' · ');
        if (pass) detail = cntTxt + ' (정확히 3속성 · 각 3장 이상)';
        else {
          offenders = known.filter(function (x) { return cnt[x.c.attr] < 3; }).map(function (x) { return x.id; });
          detail = cntTxt + ' — ' + deficient.map(function (a) { return towerThemeName(a) + ' ' + (3 - cnt[a]) + '장 부족'; }).join(', ') +
            (offenders.length ? (' · 위반 카드 ' + offenders.length + '장: ' + chalNamesTxt(offenders)) : '');
        }
      } else {
        if (attrs.length > 3) {
          const top3 = attrs.slice(0, 3);
          offenders = known.filter(function (x) { return top3.indexOf(x.c.attr) < 0; }).map(function (x) { return x.id; });
        }
        detail = '현재 ' + attrs.length + '속성 (' + attrs.map(function (a) { return towerThemeName(a) + ' ' + cnt[a]; }).join(' · ') + ') — 정확히 3속성이어야 합니다' +
          (offenders.length ? (' · 위반 카드 ' + offenders.length + '장: ' + chalNamesTxt(offenders)) : '');
      }
      pushItem('tri_attr', th.check, pass, detail, offenders);
    }
    const allOff = [];
    items.forEach(function (it) { it.offenders.forEach(function (id) { if (allOff.indexOf(id) < 0) allOff.push(id); }); });
    const passCount = items.filter(function (it) { return it.ok; }).length;
    return { themeId: th.id, theme: th, ok: passCount === items.length && items.length > 0, items: items, offenders: allOff, passCount: passCount, total: items.length };
  }

  /* ---------- 저장 (주간 시즌 롤오버: prevWeekId/prevCleared 보존) ---------- */
  function chalNormCleared(a) {
    const out = [];
    (Array.isArray(a) ? a : []).forEach(function (x) { const n = toInt(x, 0); if (n >= 1 && n <= CHAL.STAGES && out.indexOf(n) < 0) out.push(n); });
    out.sort(function (x, y) { return x - y; });
    return out;
  }
  function chalRawWeek() {
    let raw = tGet(CHAL.WEEK_KEY, null);
    if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch (e) { raw = null; } }
    return (raw && typeof raw === 'object') ? raw : null;
  }
  function chalWeekRec() {
    const cur = chalWeekId();
    const raw = chalRawWeek();
    const rec = { v: 1, weekId: cur, cleared: [], updated: 0, prevWeekId: '', prevCleared: [] };
    if (raw) {
      rec.prevWeekId = String(raw.prevWeekId || '');
      rec.prevCleared = chalNormCleared(raw.prevCleared);
      if (raw.weekId === cur) {
        rec.cleared = chalNormCleared(raw.cleared);
        rec.updated = Math.max(0, toInt(raw.updated, 0));
      } else {
        rec.prevWeekId = String(raw.weekId || '');
        rec.prevCleared = chalNormCleared(raw.cleared);
      }
    }
    return rec;
  }
  function chalSaveRec(rec) {
    if (!rec) return;
    tSet(CHAL.WEEK_KEY, rec);
    tSet(CHAL.CLEARED_KEY, chalNormCleared(rec.cleared));
  }
  /* 주가 바뀌었으면 새 주차로 롤오버(통과 단계 0부터 · prevWeekId/prevCleared 보존) */
  function chalEnsureWeek() {
    const cur = chalWeekId();
    const raw = chalRawWeek();
    if (raw && raw.weekId && raw.weekId !== cur) {
      const rec = chalWeekRec();
      chalSaveRec(rec);
      return rec;
    }
    return chalWeekRec();
  }
  function chalCleared() { return chalWeekRec().cleared.slice(); }
  function chalRecordClear(stage) {
    const st = toInt(stage, 0);
    if (!chalStageDef(st)) return { ok: false, reason: 'no_stage', stage: st };
    chalEnsureWeek();
    const rec = chalWeekRec();
    if (rec.cleared.indexOf(st) < 0) rec.cleared = chalNormCleared(rec.cleared.concat([st]));
    rec.updated = Date.now();
    chalSaveRec(rec);
    return { ok: true, stage: st, rec: rec };
  }
  function chalClaims() {
    const a = tGet(CHAL.CLAIMED_KEY, []);
    if (!Array.isArray(a)) return [];
    return a.map(function (x) { return String(x); }).filter(function (x) { return !!x; });
  }
  function chalClaimKey(weekId, stage) { return String(weekId) + ':' + String(stage); }
  function chalIsClaimed(weekId, stage) { return chalClaims().indexOf(chalClaimKey(weekId, stage)) >= 0; }
  function chalTitles() {
    const a = tGet(CHAL.TITLES_KEY, []);
    return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string' && x; }) : [];
  }
  function chalSaveTitles(list) {
    const out = [];
    (list || []).forEach(function (x) { if (typeof x === 'string' && x && out.indexOf(x) < 0) out.push(x); });
    tSet(CHAL.TITLES_KEY, out);
  }
  function chalNextStage(recArg) {
    const rec = recArg || chalWeekRec();
    for (let i = 1; i <= CHAL.STAGES; i++) { if (rec.cleared.indexOf(i) < 0) return i; }
    return CHAL.STAGES;
  }

  /* ---------- 보상 (주별·단계별 1회 수령 · 중복 절대 차단) ---------- */
  function chalRewardText(def) {
    if (!def) return '';
    const C = Core();
    const parts = [];
    if (def.gold) parts.push('💰 ' + fmt(def.gold) + ' G');
    if (def.gems) parts.push('💎 ' + def.gems);
    (def.items || []).forEach(function (it) {
      const d = (C && C.shopItem) ? C.shopItem(it.id) : null;
      parts.push(((d && d.icon) ? d.icon + ' ' : '🎒 ') + ((d && d.name) || it.id) + ' ×' + it.n);
    });
    (def.packs || []).forEach(function (p) {
      const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {};
      parts.push('🎒 ' + (pk.short || pk.name || p.id) + ' ×' + p.n);
    });
    if (def.card) parts.push('🃏 모드 전용 신화 「' + egCardName(def.card) + '」');
    if (def.title) parts.push('🏅 칭호 「' + def.title + '」');
    return parts.join(' · ');
  }
  function chalClaimStage(stage) {
    const C = Core();
    const st = toInt(stage, 0);
    const def = chalStageDef(st);
    if (!def) return { ok: false, reason: 'no_stage', stage: st };
    if (!C) return { ok: false, reason: 'no_core' };
    chalEnsureWeek();
    const cur = chalWeekId();
    const rec = chalWeekRec();
    if (rec.cleared.indexOf(st) < 0) return { ok: false, reason: 'not_cleared', stage: st, cleared: rec.cleared.slice() };
    const claims = chalClaims();
    const key = chalClaimKey(cur, st);
    if (claims.indexOf(key) >= 0) return { ok: false, reason: 'already', stage: st };
    claims.push(key);
    tSet(CHAL.CLAIMED_KEY, claims);              /* 지급 전에 먼저 기록 → 어떤 경로로도 중복 지급 0 */
    const rewards = [];
    if (def.gold) { C.addGold(def.gold); rewards.push({ txt: '💰 +' + fmt(def.gold) + ' G' }); }
    if (def.gems) { C.addGems(def.gems); rewards.push({ txt: '💎 +' + def.gems }); }
    (def.items || []).forEach(function (it) {
      const r = (C.addItem ? C.addItem(it.id, it.n) : null);
      if (r && r.ok) {
        const d = (C.shopItem ? C.shopItem(it.id) : null) || {};
        rewards.push({ txt: ((d.icon) ? d.icon + ' ' : '🎒 ') + (d.name || it.id) + ' ×' + it.n });
      }
    });
    (def.packs || []).forEach(function (p) {
      if (C.addOwnedPack && C.addOwnedPack(p.id, p.n) != null) {
        const pk = (MD.PACK_BY_ID && MD.PACK_BY_ID[p.id]) || {};
        rewards.push({ txt: '🎒 ' + (pk.short || pk.name || p.id) + ' ×' + p.n });
      }
    });
    if (def.title) {
      const tl = chalTitles();
      if (tl.indexOf(def.title) < 0) { tl.push(def.title); chalSaveTitles(tl); }
      rewards.push({ txt: '🏅 칭호 「' + def.title + '」 획득!' });
    }
    if (def.card) {
      const gr = egGrantRewardCard(def.card);
      if (gr.ok) {
        rewards.push({ txt: gr.txt });
        if (def.card === 'challenge') tSet(CHAL.CARD_KEY, { week: cur, at: Date.now(), via: 'stage3' });
      }
    }
    return { ok: true, stage: st, def: def, rewards: rewards };
  }
  function chalClaimAndShow(stage) {
    const r = chalClaimStage(stage);
    if (!r.ok) {
      const def = chalStageDef(stage);
      const msg = r.reason === 'already' ? '이미 이번 주 ' + (def ? def.tier : stage) + ' 보상을 받았습니다'
        : (r.reason === 'not_cleared' ? ((def ? def.tier : stage) + ' 단계를 격파하면 받을 수 있습니다') : '받을 수 없습니다');
      toast(msg);
      return r;
    }
    const def = r.def;
    Packs().showResult({
      win: true, title: 'CHALLENGE REWARD',
      sub: '🎁 🏆 주간 제약 챌린지 ' + def.icon + ' ' + def.tier + ' 보상 — ' + chalRewardText(def),
      rewards: r.rewards,
      buttons: [
        { label: '🏆 제약 챌린지로', cls: 'lg', onClick: function () { gotoView('challenge'); } },
        { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
      ]
    });
    return r;
  }

  /* v93: v92 이전에 이번 주 3/3 상급 보상을 이미 수령한 사용자 — 전용 카드 1회 소급 수령 */
  function chalCardWeek() { const v = tGet(CHAL.CARD_KEY, null); return (v && typeof v === 'object' && v.week) ? String(v.week) : ''; }
  function chalCardBackfillNeeded() { const w = chalWeekId(); return chalIsClaimed(w, CHAL.STAGES) && chalCardWeek() !== w; }
  function chalClaimCardBackfill() {
    if (!Core()) return { ok: false, reason: 'no_core' };
    const w = chalWeekId();
    if (chalCardWeek() === w) return { ok: false, reason: 'already' };
    if (!chalIsClaimed(w, CHAL.STAGES)) return { ok: false, reason: 'not_reached' };
    const gr = egGrantRewardCard('challenge');
    if (!gr.ok) return { ok: false, reason: gr.reason };
    tSet(CHAL.CARD_KEY, { week: w, at: Date.now(), via: 'backfill' });
    return { ok: true, weekId: w, grant: gr, rewards: [{ txt: gr.txt }] };
  }
  function chalClaimCardBackfillAndShow() {
    const r = chalClaimCardBackfill();
    if (!r.ok) { toast(r.reason === 'already' ? '이번 주 제약 챌린지 전용 카드는 이미 받았습니다' : '이번 주 3/3 상급 보상을 수령한 기록이 있어야 소급 수령할 수 있습니다'); return r; }
    Packs().showResult({
      win: true, title: 'CHALLENGE CARD REWARD',
      sub: '🃏 🏆 주간 제약 챌린지 3/3 상급 완주 전용 신화 카드 — 소급 수령',
      rewards: r.rewards,
      buttons: [
        { label: '🏆 제약 챌린지로', cls: 'lg', onClick: function () { gotoView('challenge'); } },
        { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
      ]
    });
    return r;
  }

  /* ---------- 전투 시작 · 승패 처리 ---------- */
  function chalStart(stageArg, opts) {
    opts = opts || {};
    const C = Core(), E2 = E();
    if (!C || !E2) return false;
    const deck = C.activeDeck ? C.activeDeck() : null;
    if (!deck) { toast('내 덱을 불러올 수 없습니다'); return false; }
    const cards = (deck.cards || []).slice();
    const errs = (C.validateDeck ? C.validateDeck(cards) : []) || [];
    const unknown = cards.filter(function (id) { return !MD.CARD[id]; });
    if (errs.length || unknown.length) { toast('내 덱 오류 — ' + (errs[0] || '알 수 없는 카드가 포함되어 있습니다')); return false; }
    chalEnsureWeek();
    const weekId = chalWeekId();
    const theme = chalThemeForWeek(weekId);
    const ev = chalEval(theme.id, cards);
    if (!ev.ok) {
      const bad = ev.items.filter(function (it) { return !it.ok; }).map(function (it) { return it.label; }).join(' / ');
      toast('🏆 덱 제약 조건 미달 — ' + (bad || theme.short));
      return false;
    }
    const rec = chalWeekRec();
    const next = chalNextStage(rec);
    const st = (stageArg == null) ? next : Math.max(1, Math.min(CHAL.STAGES, toInt(stageArg, next)));
    if (st > 1 && rec.cleared.indexOf(st - 1) < 0) {
      toast('🔒 ' + (st - 1) + '전 ' + CHAL_STAGES[st - 2].tier + '을(를) 먼저 격파하세요');
      return false;
    }
    /* v99: 🎫 일일 도전 횟수 — 도전 전투 시작 시 1회 차감 (GM 무제한) */
    if (!dlCan('challenge')) {
      if (!opts.auto) dlRechargeModal('challenge', { afterBuy: function () { return chalStart(stageArg); } });
      return false;
    }
    const info = chalEnemyInfo(weekId, theme, st);
    const meta = {
      challenge: {
        weekId: weekId, themeId: theme.id, themeName: theme.name, themeIcon: theme.icon, themeRule: theme.short,
        stage: st, stages: CHAL.STAGES, tier: info.tier, hp: info.hp, ai: info.ai.id, settled: false
      },
      aiLevel: info.ai.id
    };
    meta.stage = { no: st, title: '주간 제약 챌린지 ' + st + '/3 · ' + theme.name, bossName: info.name, quote: '', taunt: '', passiveText: '' };
    let state;
    try {
      state = E2.newGame({
        seed: rnd(1e9) + 1, mode: 'challenge', meta: meta,
        p0: { uid: C.me.uid, name: C.me.name, heroImg: C.avatarImgPath(), heroName: MD.PLAYER_HERO.name, deck: cards, deckName: deck.name, heroClass: C.heroClassId(), heroSkin: C.heroSkinId() },
        p1: { uid: 'challenge_' + st, name: info.name, heroImg: info.img, heroName: info.heroName, deck: info.deck.slice(), deckName: info.deckName, isAI: true, ai: info.ai.id, bossHp: info.hp }
      });
    } catch (e) {
      console.error('challenge newGame', e);
      toast('전투를 시작할 수 없습니다');
      return false;
    }
    /* v99: 도전 전투 생성 성공 후 1회 차감 (GM 은 차감 없음) */
    const dres = dlConsume('challenge');
    if (!dres.ok) {
      if (!opts.auto) dlRechargeModal('challenge', { afterBuy: function () { return chalStart(stageArg); } });
      return false;
    }
    MD.Battle.start({
      state: state, myIdx: 0, mode: 'challenge', meta: meta,
      onFinish: function (win, s) { chalFinish(st, win, s); },
      onForfeit: function () { }
    });
    return true;
  }

  function chalFinish(stage, win, s) {
    try {
      const C = Core();
      const st = Math.max(1, Math.min(CHAL.STAGES, toInt(stage, 1)));
      const def = CHAL_STAGES[st - 1];
      const ch = (s && s.meta && s.meta.challenge) ? s.meta.challenge : null;
      if (!ch) {
        Packs().showResult({
          win: !!win, title: 'CHALLENGE RESULT', sub: '🏆 주간 제약 챌린지 — 전투 기록을 찾을 수 없습니다', rewards: [],
          buttons: [{ label: '🏆 제약 챌린지로', cls: 'lg', onClick: function () { gotoView('challenge'); } }]
        });
        return;
      }
      if (ch.settled) {
        Packs().showResult({
          win: !!win, title: 'CHALLENGE RESULT', sub: '🏆 주간 제약 챌린지 — 이미 처리된 전투입니다', rewards: [],
          buttons: [
            { label: '🏆 제약 챌린지로', cls: 'lg', onClick: function () { gotoView('challenge'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
          ]
        });
        return;
      }
      ch.settled = true;
      const weekId = String(ch.weekId || chalWeekId());
      const cur = chalWeekId();
      const sameWeek = (weekId === cur);
      const theme = chalThemeForWeek(weekId);
      chalEnsureWeek();
      const rewards = [];
      let alreadyCleared = false, claimable = false;
      if (win) {
        if (sameWeek) {
          const before = chalWeekRec();
          alreadyCleared = before.cleared.indexOf(st) >= 0;
          if (!alreadyCleared) chalRecordClear(st);
          const rec2 = chalWeekRec();
          claimable = (rec2.cleared.indexOf(st) >= 0) && !chalIsClaimed(cur, st);
        }
        const title = (st >= CHAL.STAGES && sameWeek && claimable === false && chalIsClaimed(cur, st)) ? 'CHALLENGE COMPLETE' : (st >= CHAL.STAGES ? 'CHALLENGE COMPLETE' : 'CHALLENGE CLEARED');
        if (sameWeek) {
          rewards.push({ txt: '🏆 ' + theme.icon + ' ' + theme.name + ' — ' + st + '/3 ' + def.icon + ' ' + def.tier + ' 시험관 격파!' });
          if (alreadyCleared) rewards.push({ txt: '✔ 이번 주 이미 격파한 단계입니다 (보상은 주간 1회)' });
          else rewards.push({ txt: '🔓 ' + st + '/3 통과 기록 저장' + (st < CHAL.STAGES ? (' — 다음: ' + (st + 1) + '/3 ' + CHAL_STAGES[st].tier) : ' — 3연전 완주!') });
          if (claimable) rewards.push({ txt: '🎁 ' + def.tier + ' 보상 수령 가능 — ' + chalRewardText(def) });
          else if (chalIsClaimed(cur, st)) rewards.push({ txt: '✔ ' + def.tier + ' 보상은 이번 주 이미 수령 완료' });
        } else {
          const nw = chalThemeForWeek(cur);
          rewards.push({ txt: '⏰ 주간 시즌이 바뀌어 새 주차 기록에는 반영되지 않습니다 — 새 주차 ' + cur + ' ' + nw.icon + ' ' + nw.name });
        }
        const sub = '🏆 주간 제약 챌린지 ' + st + '/3 — ' + def.icon + ' ' + def.tier + ' 시험관 격파! · ' + theme.icon + ' ' + theme.name;
        const buttons = [];
        if (sameWeek && claimable) buttons.push({ label: '🎁 ' + def.tier + ' 보상 받기 ▶', cls: 'lg', onClick: function () { chalClaimAndShow(st); } });
        if (sameWeek && st < CHAL.STAGES) {
          buttons.push({ label: '⚔ ' + (st + 1) + '전 ' + CHAL_STAGES[st].tier + ' 도전 ▶', cls: claimable ? '' : 'lg', onClick: function () { chalStart(st + 1); } });
        }
        buttons.push({ label: '🏆 제약 챌린지로', cls: '', onClick: function () { gotoView('challenge'); } });
        buttons.push({ label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } });
        Packs().showResult({ win: true, title: title, sub: sub, rewards: rewards, buttons: buttons });
        /* v94: 🔁 GM 연속 자동 — 승리 시 다음 단계 자동 도전 (3/3 완주 시 정지)
           v99: 일반 유저가 오늘 도전 횟수를 모두 사용했으면 자동 정지 + 충전권 안내 (GM 은 무제한) */
        if (sameWeek && st < CHAL.STAGES) {
          if (dlCan('challenge')) {
            autoContinue({ mode: 'challenge', label: '🏆 ' + (st + 1) + '전 ' + CHAL_STAGES[st].tier + ' 자동 도전', delay: 1500, run: function () { return chalStart(st + 1, { auto: true }); } });
          } else {
            autoStop('🔁 연속 자동 정지 — 🏆 주간 제약 챌린지 ' + DAILY.MSG_EMPTY);
          }
        } else if (st >= CHAL.STAGES) {
          autoStop('🔁 연속 자동 정지 — 🏆 주간 제약 챌린지 3/3 상급 완주!');
        }
      } else {
        rewards.push({ txt: '💬 ' + theme.icon + ' ' + theme.name + ' — ' + theme.short });
        rewards.push({ txt: '💬 조건을 지킨 내 덱으로 다시 도전해 보자 (단계 기록 유지)' });
        Packs().showResult({
          win: false, title: 'DEFEAT',
          sub: '🏆 주간 제약 챌린지 ' + st + '/3 — ' + def.icon + ' ' + def.tier + ' 시험관에게 패배했습니다',
          rewards: rewards,
          buttons: [
            { label: '⚔ 다시 도전 (' + st + '전)', cls: 'lg', onClick: function () { chalStart(st); } },
            { label: '덱 변경', cls: '', onClick: function () { try { UI().show('deck'); } catch (e) { } } },
            { label: '🏆 제약 챌린지로', cls: '', onClick: function () { gotoView('challenge'); } },
            { label: '퀘스트 허브', cls: 'ghost', onClick: function () { gotoView('hub'); } }
          ]
        });
        /* v94: 🔁 GM 연속 자동 — 패배 시 정지 */
        autoStop('🔁 연속 자동 정지 — 🏆 주간 제약 챌린지 ' + st + '/3 패배');
      }
    } catch (e) {
      console.error('finishChallengeBattle error', e);
      try {
        Packs().showResult({
          win: !!win, title: win ? 'CHALLENGE CLEARED' : 'DEFEAT', sub: '주간 제약 챌린지 결과 처리 중 오류', rewards: [],
          buttons: [{ label: '🏆 제약 챌린지로', cls: 'lg', onClick: function () { gotoView('challenge'); } }]
        });
      } catch (e2) { }
    }
  }

  /* ---------- 요약 · 화면 ---------- */
  function chalSummary() {
    chalEnsureWeek();
    const weekId = chalWeekId();
    const rec = chalWeekRec();
    const theme = chalThemeForWeek(weekId);
    let claimable = 0;
    rec.cleared.forEach(function (s) { if (!chalIsClaimed(weekId, s)) claimable++; });
    const resetAt = chalNextResetAt();
    return {
      weekId: weekId, theme: theme, themeId: theme.id, themeName: theme.name, themeIcon: theme.icon, themeShort: theme.short,
      cleared: rec.cleared.slice(), clearedCount: rec.cleared.length, nextStage: chalNextStage(rec), claimable: claimable,
      titles: chalTitles(), nextResetAt: resetAt, remainingMs: Math.max(0, resetAt - Date.now())
    };
  }

  let chalTimer = null;
  function stopChalTimer() { if (chalTimer) { clearInterval(chalTimer); chalTimer = null; } }
  function chalStartTimer() {
    stopChalTimer();
    const tick = function () {
      const cnt = document.getElementById('orig-chal-countdown');
      const season = document.getElementById('orig-chal-season');
      if (!cnt || !season) { stopChalTimer(); return; }
      const reset = Number(season.dataset.nextReset) || chalNextResetAt();
      const rem = Math.max(0, reset - Date.now());
      cnt.textContent = '남은 시간 ' + raidFmtRemain(rem);
      if (rem <= 0) { stopChalTimer(); }
    };
    tick();
    chalTimer = setInterval(tick, 1000);
  }

  function renderChallenge(el) {
    if (!el) return;
    const C = Core();
    chalEnsureWeek();
    const weekId = chalWeekId();
    const rec = chalWeekRec();
    const theme = chalThemeForWeek(weekId);
    const deck = (C && C.activeDeck) ? C.activeDeck() : { name: '내 덱', cards: [] };
    const cards = (deck.cards || []).slice();
    const errs = ((C && C.validateDeck) ? C.validateDeck(cards) : []) || [];
    const unknown = cards.filter(function (id) { return !MD.CARD[id]; });
    const deckOk = !errs.length && !unknown.length;
    const ev = chalEval(theme.id, cards);
    const chalOk = deckOk && ev.ok;
    const nextStage = chalNextStage(rec);
    const nextDef = CHAL_STAGES[nextStage - 1];
    const nextInfo = chalEnemyInfo(weekId, theme, nextStage);
    const reset = chalNextResetAt();
    const rem = Math.max(0, reset - Date.now());
    const titles = chalTitles();
    const offSet = {};
    ev.offenders.forEach(function (id) { offSet[id] = 1; });
    const cardsHTML = cards.map(function (id) {
      const c = MD.CARD[id];
      const nm = c ? c.name : id;
      const url = c ? MD.Art.cardUrl(id) : '';
      const viol = !!offSet[id];
      return '<span class="otd-card' + (viol ? ' viol' : '') + '" data-card-id="' + esc(id) + '" data-viol="' + (viol ? '1' : '0') + '" title="' + esc(nm + (viol ? ' — 제약 위반' : '')) + '"><img src="' + url + '" data-art-path="' + esc(c && c.art ? c.art : ('assets/cards/' + id + '.webp')) + '" alt="' + esc(nm) + '">' + (viol ? '<i class="otd-viol">✕</i>' : '') + '</span>';
    }).join('');
    const chkHTML = ev.items.map(function (it) {
      const ico = it.ok ? '✅' : '❌';
      return '<div class="orig-chal-chk ' + (it.ok ? 'ok' : 'no') + '" data-key="' + esc(it.key) + '" data-ok="' + (it.ok ? '1' : '0') + '">' +
        '<span class="occ-ico">' + ico + '</span>' +
        '<span class="occ-body"><b>' + esc(it.label) + '</b><span>' + esc(it.detail) + '</span></span>' +
      '</div>';
    }).join('');
    const stagesHTML = CHAL_STAGES.map(function (def) {
      const st = def.no;
      const cleared = rec.cleared.indexOf(st) >= 0;
      const claimed = chalIsClaimed(weekId, st);
      const prevOk = st === 1 || rec.cleared.indexOf(st - 1) >= 0;
      let state, right;
      if (claimed) { state = 'claimed'; right = '<span class="orig-chal-state done">✔ 수령 완료</span>'; }
      else if (cleared) { state = 'claimable'; right = '<button type="button" class="orig-chal-claimbtn" data-chal-claim="' + st + '">🎁 받기 ▶</button>'; }
      else if (prevOk) { state = 'available'; right = '<button type="button" class="orig-chal-gobtn" data-chal-go="' + st + '">▶ 도전</button>'; }
      else { state = 'locked'; right = '<span class="orig-chal-state">🔒 ' + (st - 1) + '전 먼저</span>'; }
      const rw = chalRewardText(def);
      return '<div class="orig-chal-stage ' + state + '" data-stage="' + st + '" data-state="' + state + '" data-claimed="' + (claimed ? '1' : '0') + '" data-cleared="' + (cleared ? '1' : '0') + '">' +
        '<span class="ocs-ico">' + def.icon + '</span>' +
        '<span class="ocs-body"><b>' + st + '/3 ' + esc(def.tier) + ' 시험관 <em>HP ' + def.hp + ' · AI ' + esc(def.ai.label) + '</em></b><span class="ocs-reward">' + esc(rw) + '</span></span>' +
        '<span class="ocs-right">' + right + '</span>' +
      '</div>';
    }).join('');
    const titlesHTML = '<div class="orig-tower-titles orig-chal-titles" id="orig-chal-titles"><span class="ott-lb">🏅 획득 칭호</span>' +
      (titles.length ? titles.map(function (t) { return '<span class="orig-tower-titlechip">' + esc(t) + '</span>'; }).join('') : '<span class="ott-none">아직 없음 — 3/3 상급 완주 보상 「' + CHAL.TITLE + '」</span>') + '</div>';
    const sumTxt = chalOk
      ? ('✅ 덱 조건 충족 — ' + theme.icon + ' ' + theme.name + ' (' + ev.passCount + '/' + ev.total + ')')
      : ('❌ 덱 조건 미달 — ' + theme.icon + ' ' + theme.name + ' (' + ev.passCount + '/' + ev.total + ')');
    const chalCardOwned = egCardOwned('challenge');
    const chalCardBackfill = chalCardBackfillNeeded();
    const chalCardHTML = egCardRewardHTML('challenge', {
      claimable: rec.cleared.indexOf(CHAL.STAGES) >= 0 && !chalCardOwned, how: '3/3 상급 완주 보상 · 주간 1회 (보유 중이면 💎 +100)',
      extraHTML: chalCardBackfill ? '<button type="button" class="orig-egc-claim" id="orig-chal-card-backfill">🃏 3/3 상급 전용 신화 카드 소급 수령 ▶</button>' : ''
    });
    const blockHTML = chalOk ? '' :
      '<div class="orig-chal-block" id="orig-chal-block">' + (deckOk ? '❌ 덱 제약 조건을 만족해야 도전할 수 있습니다 — 위반 카드 ' + ev.offenders.length + '장을 바꾸거나 「덱 변경」으로 새 덱을 만드세요' : '⚠ 덱 오류 — ' + esc(errs[0] || '알 수 없는 카드가 포함되어 있습니다') + ' · 덱을 바꿔 주세요') + '</div>';

    el.innerHTML =
      '<div class="orig-quest orig-chal" id="orig-challenge" data-view="challenge" data-week="' + esc(weekId) + '" data-theme="' + esc(theme.id) + '" data-theme-name="' + esc(theme.name) + '" data-cleared="' + esc(rec.cleared.join(',')) + '" data-cleared-count="' + rec.cleared.length + '" data-next="' + nextStage + '" data-challenge-ok="' + (chalOk ? '1' : '0') + '" data-deck-ok="' + (deckOk ? '1' : '0') + '" data-reset="' + reset + '">' +
        '<header class="orig-q-head orig-q-subhead">' +
          '<button type="button" class="orig-q-back" data-qback="hub" aria-label="퀘스트 허브로">◀</button>' +
          '<div class="orig-q-head-txt"><div class="orig-q-eyebrow">ENDGAME · 내 덱 도전</div><h1 class="orig-q-title">🏆 주간 제약 챌린지</h1></div>' +
        '</header>' +
        dlHeadHTML('challenge') +

        '<section class="orig-chal-hero" id="orig-chal-hero" data-week="' + esc(weekId) + '" data-theme="' + esc(theme.id) + '">' +
          '<div class="orig-chal-topline">' +
            '<span class="orig-raid-season orig-chal-season" id="orig-chal-season" data-week="' + esc(weekId) + '" data-next-reset="' + reset + '">시즌 ' + esc(weekId) + '</span>' +
            '<span class="orig-raid-countdown orig-chal-countdown" id="orig-chal-countdown">남은 시간 ' + esc(raidFmtRemain(rem)) + '</span>' +
          '</div>' +
          '<div class="orig-chal-theme" id="orig-chal-theme"><span class="oct-ico">' + esc(theme.icon) + '</span><b class="oct-name" id="orig-chal-theme-name">' + esc(theme.name) + '</b></div>' +
          '<div class="orig-chal-rule-txt" id="orig-chal-theme-rule">📜 이번 주 제약 — ' + esc(theme.short) + '</div>' +
          '<div class="orig-chal-stats">' +
            '<span class="orig-chal-stat" id="orig-chal-cleared">3연전 진행 <b>' + rec.cleared.length + '/3</b></span>' +
            '<span class="orig-chal-stat next" id="orig-chal-next">다음 <b>' + nextStage + '전 ' + esc(nextDef.tier) + '</b></span>' +
            '<span class="orig-chal-stat" id="orig-chal-claimcnt">🎁 받을 보상 <b>' + rec.cleared.filter(function (s) { return !chalIsClaimed(weekId, s); }).length + '</b></span>' +
          '</div>' +
          '<div class="orig-chal-progress" id="orig-chal-progress">' + CHAL_STAGES.map(function (def) {
            const cl = rec.cleared.indexOf(def.no) >= 0;
            const now = def.no === nextStage && !cl;
            return '<span class="orig-chal-pnode' + (cl ? ' done' : (now ? ' now' : '')) + '" data-stage="' + def.no + '" data-done="' + (cl ? '1' : '0') + '">' + def.icon + '<b>' + def.no + '/3 ' + esc(def.tier) + '</b><small>HP ' + def.hp + '</small></span>';
          }).join('') + '</div>' +
        '</section>' +

        '<div class="orig-raid-rule orig-chal-rule" id="orig-chal-rule">' +
          '<span class="orr-ico">🏆</span>' +
          '<span class="orr-body"><b>같은 주간 제약을 만족하는 내 덱으로 AI 3연전 (초급 → 중급 → 상급)</b><span>매주 월요일 00:00(KST) 새 제약 테마로 바뀌는 3연전 — 단계별 HP 20 / 26 / 34 · AI 쉬움 / 보통 / 어려움. 덱이 제약을 만족해야 도전할 수 있고, 단계별 보상은 주간 1회만 받을 수 있습니다.</span></span>' +
        '</div>' +

        '<section class="orig-tower-deck orig-chal-deck' + (deckOk ? '' : ' bad') + '" id="orig-chal-deck" data-deck-ok="' + (deckOk ? '1' : '0') + '" data-challenge-ok="' + (chalOk ? '1' : '0') + '" data-deck-key="' + esc(deck.key || '') + '">' +
          '<div class="otd-head">' +
            '<span class="otd-lb">내 덱</span>' +
            '<b class="otd-name" id="orig-chal-deck-name">' + esc(deck.name || '내 덱') + '</b>' +
            '<span class="otd-attrs" id="orig-chal-deck-attrs">' + attrChipsHTML(cards) + '</span>' +
            '<button type="button" class="orig-tower-deckbtn" id="orig-chal-change-deck">덱 변경</button>' +
          '</div>' +
          (deckOk ? '' : '<div class="otd-err" id="orig-chal-deck-err">⚠ 덱 오류 — ' + esc(errs[0] || '알 수 없는 카드가 포함되어 있습니다') + ' · 덱을 바꿔 주세요</div>') +
          '<div class="otd-cards" id="orig-chal-deck-cards">' + cardsHTML + '</div>' +
        '</section>' +

        '<section class="orig-chal-checkwrap" id="orig-chal-checkwrap" data-ok="' + (ev.ok ? '1' : '0') + '">' +
          '<div class="orig-chal-checkhead"><b>🔍 실시간 덱 조건 판정</b><span id="orig-chal-check-sum" class="' + (chalOk ? 'ok' : 'no') + '">' + esc(sumTxt) + '</span></div>' +
          '<div class="orig-chal-check" id="orig-chal-check">' + chkHTML + '</div>' +
          blockHTML +
        '</section>' +

        '<button type="button" class="orig-tower-start orig-chal-start" id="orig-chal-start"' + (chalOk ? '' : ' disabled') + '>⚔ ' + nextStage + '전 도전 ▶ <small>' + esc(nextDef.icon + ' ' + nextDef.tier + ' · HP ' + nextInfo.hp + ' · AI ' + nextDef.ai.label + ' · ' + theme.icon + ' ' + theme.name) + '</small></button>' +

        '<section class="orig-chal-stages-wrap" id="orig-chal-stages-wrap">' +
          '<div class="orig-tower-mshead"><b>🎁 3단계 연전 보상 <small>(주별·단계별 1회 수령 · 중복 수령 불가)</small></b><span>3연전 총 💰 5,600 G · 💎 140 · 📜 주문서 ×1 · 🔨 망치 ×1 · 🎒 프리미엄 팩 ×1 · 🃏 모드 전용 신화 카드 1장</span></div>' +
          '<div class="orig-chal-stages" id="orig-chal-stages">' + stagesHTML + '</div>' +
        '</section>' +
        chalCardHTML +
        titlesHTML +
        '<div class="orig-q-foot">매주 월요일 00:00(KST) 새 시즌 — 제약 테마 6종 로테이션 · 내 덱 12장이 이번 주 제약을 만족해야 도전 가능 · AI 3연전(초급 HP 20 → 중급 HP 26 → 상급 HP 34) · 보상은 주간 1회 · 🎫 하루 5회 도전(00:00 KST 자동 충전 · 💎 25로 +2회)</div>' +
      '</div>';

    el.onclick = function (e) {
      const t = e.target.closest ? e.target.closest('[data-qback],[data-chal-claim],[data-chal-go],#orig-chal-card-backfill,#orig-chal-start,#orig-chal-change-deck,[data-dl-recharge]') : null;
      if (!t) return;
      clickSfx();
      if (t.dataset.qback === 'hub') { stopChalTimer(); gotoView('hub'); return; }
      if (t.getAttribute('data-dl-recharge')) { dlRechargeModal(t.getAttribute('data-dl-recharge')); return; }
      if (t.id === 'orig-chal-change-deck') { try { UI().show('deck'); } catch (e2) { } return; }
      if (t.id === 'orig-chal-start') {
        if (t.disabled || !chalOk) { toast('🏆 덱 제약 조건을 먼저 확인해 주세요'); return; }
        chalStart(nextStage); return;
      }
      if (t.getAttribute('data-chal-go')) {
        if (!chalOk) { toast('🏆 덱 제약 조건을 먼저 확인해 주세요'); return; }
        chalStart(Number(t.getAttribute('data-chal-go'))); return;
      }
      if (t.getAttribute('data-chal-claim')) { chalClaimAndShow(Number(t.getAttribute('data-chal-claim'))); return; }
      if (t.id === 'orig-chal-card-backfill') { chalClaimCardBackfillAndShow(); return; }
    };

    chalStartTimer();
  }

  /* ---------- 공개 API ---------- */
  EG.Challenge = {
    KEYS: CHAL, THEMES: CHAL_THEMES, STAGES: CHAL_STAGES, TITLE: CHAL.TITLE, STAGE_COUNT: CHAL.STAGES,
    WEEK_KEY: CHAL.WEEK_KEY, CLEARED_KEY: CHAL.CLEARED_KEY, CLAIMED_KEY: CHAL.CLAIMED_KEY, TITLES_KEY: CHAL.TITLES_KEY, CARD_KEY: CHAL.CARD_KEY,
    cardWeek: chalCardWeek, cardBackfillNeeded: chalCardBackfillNeeded, claimCardBackfill: chalClaimCardBackfill, claimCardBackfillAndShow: chalClaimCardBackfillAndShow,
    weekId: chalWeekId, nextResetAt: chalNextResetAt, fmtRemain: raidFmtRemain, fmtRemainShort: raidFmtRemainShort,
    themeForWeek: chalThemeForWeek, themeIndexForWeek: chalThemeIndexForWeek, themeById: chalThemeById, themes: function () { return CHAL_THEMES.slice(); },
    stageDef: chalStageDef, stages: function () { return CHAL_STAGES.slice(); },
    evalDeck: chalEval, eval: chalEval,
    seed: chalSeed, enemyDeck: chalEnemyDeck, enemyInfo: chalEnemyInfo,
    rec: chalWeekRec, cleared: chalCleared, claims: chalClaims, isClaimed: chalIsClaimed, claimKey: chalClaimKey,
    titles: chalTitles, rewardText: chalRewardText, claimStage: chalClaimStage, claimAndShow: chalClaimAndShow,
    nextStage: chalNextStage, summary: chalSummary, start: chalStart, finish: chalFinish, render: renderChallenge, gotoView: gotoView
  };
  EG.challengeSummary = chalSummary;
  EG.challengeStart = chalStart;

  /* ---------- v93 공개 API — 모드 전용 신화 카드 4장 ---------- */
  function egCardInfo(role) {
    const d = egCardDef(role); if (!d) return null;
    const owned = egCardOwned(role);
    let claimable = false;
    try {
      if (role === 'tower') claimable = towerBest() >= 15 && !owned;
      else if (role === 'expedition') claimable = !owned && (exCardBackfillNeeded() || exClears() >= 1);
      else if (role === 'raid') claimable = raidWeekRec().best >= 400 && !owned;
      else if (role === 'challenge') claimable = chalWeekRec().cleared.indexOf(CHAL.STAGES) >= 0 && !owned;
    } catch (e) { }
    return { role: role, id: d.id, name: egCardName(role), owned: owned, claimable: !!claimable };
  }
  EG.cards = EG_CARDS;
  EG.cardRoles = EG_CARD_ROLES;
  EG.cardInfo = egCardInfo;
  EG.cardOwned = egCardOwned;
  EG.grantRewardCard = egGrantRewardCard;
  EG.cardRewardHTML = egCardRewardHTML;
  EG.TOWER_CARD_KEY = TOWER.CARD_KEY;
  EG.EXP_CARD_KEY = EXP.CARD_KEY;
  EG.RAID_CARD_KEY = RAID.CARD_KEY;
  EG.CHAL_CARD_KEY = CHAL.CARD_KEY;

  /* ---------- v99 공개 API — 🎫 일일 도전 횟수 제한 · 💎 충전권 · 👑 GM 무제한 ---------- */
  EG.DailyLimit = {
    KEY: DAILY.KEY, MODES: DAILY.MODES.slice(), LIMITS: DAILY.LIMITS, PACKS: DAILY.PACKS,
    KST_OFF: DAILY.KST_OFF, DAY_MS: DAILY.DAY_MS, MSG_EMPTY: DAILY.MSG_EMPTY,
    kstDate: dlKstDate, nextResetAt: dlNextResetAt, fmtReset: dlFmtReset,
    isGm: dlIsGm, norm: dlNorm, load: dlLoadAndSync, status: dlStatus, summary: dlSummary,
    can: dlCan, consume: dlConsume, recharge: dlRecharge,
    badgeHTML: dlBadgeHTML, headHTML: dlHeadHTML, rechargeModal: dlRechargeModal, refreshView: dlRefreshView
  };

})(window.MD);
