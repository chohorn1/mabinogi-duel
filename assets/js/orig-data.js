/* ============================================================
   마비노기 듀얼: 에린 아레나 — v47 원작 데이터 (orig-data.js)
   · 원작 「마비노기 듀얼」(2015) 요일 효과 7종 — 나무위키 2.7 표 기준
   · 전투 훅은 engine.js(state.dayEffect 0..6) · 기본 OFF(스토리/PvP 제외)
   · orig-ui.js(MD.Orig)가 오늘 요일·배지·토글을 표시하고,
     Phase 3·4(AI 아레나·오늘의 미션·선택 토글)에서 그대로 연결한다.
   ============================================================ */
(function (MD) {
  'use strict';

  /* day: 0=일요일 … 6=토요일 (JS getDay 와 동일) */
  MD.DAY_EFFECTS = [
    { day: 0, key: 'sun', dow: '일', icon: '☀️', name: '임볼릭, 왕국의 날', short: '왕국의 날', battle: false,
      desc: '부스터 구매 시 보너스 골드 증정 · 스태미나 소모량 절반', effects: ['boosterBonusGold', 'staminaHalf'] },
    { day: 1, key: 'mon', dow: '월', icon: '⚔️', name: '알반 에일레르, 빛나는 검의 날', short: '빛나는 검의 날', battle: true,
      desc: '빛 소환수 방어력 +1 · 빛 소환수가 죽으면 그 주인의 영웅 최대 체력 −1', effects: ['lightSummonDef+1', 'lightDeathMaxHp-1'] },
    { day: 2, key: 'tue', dow: '화', icon: '🪙', name: '벨테인, 골드의 날', short: '골드의 날', battle: true,
      desc: '골드 소환수 사망 시 30% 확률로 골드 자원 +1 · 자원 얻기로 골드를 얻으면 20% 확률로 상대 영웅 1 피해 + 골드 +1', effects: ['goldDeath30%+G', 'gatherGold20%dmg+G'] },
    { day: 3, key: 'wed', dow: '수', icon: '🔮', name: '알반 헤루인, 마나의 날', short: '마나의 날', battle: true,
      desc: '마나 카드 사용 시 추가 경험치(Lv.1 +1 · Lv.2 +4) · 묘지 재생 시 묘지의 마나 카드 수만큼 상대 영웅에게 추가 피해', effects: ['manaCardExtraXp', 'recallManaBonusDmg'] },
    { day: 4, key: 'thu', dow: '목', icon: '🌿', name: '루나사, 위대한 자연의 날', short: '위대한 자연의 날', battle: true,
      desc: '자연 소환수 소환 시 랜덤 소환수 최대 체력 +1 · 자연 주문 시 반대편 랜덤 소환수 최대 체력 +1', effects: ['natureSummonRandomMaxHp+1', 'natureSpellEnemyMaxHp+1'] },
    { day: 5, key: 'fri', dow: '금', icon: '🌑', name: '알반 엘베드, 어둠의 날', short: '어둠의 날', battle: true,
      desc: '묘지 재생 시 어둠 자원 +1 · 자원 얻기로 어둠을 얻으면 상대 영웅 1 피해', effects: ['recall+D', 'gatherDarkDmg'] },
    { day: 6, key: 'sat', dow: '토', icon: '🔥', name: '삼하인, 불멸자의 날', short: '불멸자의 날', battle: true,
      desc: '영웅 HP ≤3에서 상대 영웅 공격 시 랜덤 자원 +1 · HP ≤5에서 공격 시 영웅 3 회복', effects: ['lowHpHeroHitRes+1', 'lowHpAttackHeal3'] }
  ];

  /* 오늘(KST, Asia/Seoul UTC+9) 요일 인덱스 0..6 — 기기 시간대와 무관하게 계산 */
  MD.dayEffectToday = function (date) {
    const ms = (date && typeof date.getTime === 'function') ? date.getTime() : Date.now();
    return new Date(ms + 9 * 3600 * 1000).getUTCDay();
  };
  MD.dayEffectFor = function (idx) {
    const i = ((Math.round(Number(idx) || 0) % 7) + 7) % 7;
    return MD.DAY_EFFECTS[i];
  };
  MD.dayEffectInfo = function (idx) { return MD.dayEffectFor(idx); };
  MD.dayEffectMeta = function (idx) {
    const d = MD.dayEffectFor(idx);
    return { day: d.day, key: d.key, name: d.name, short: d.short, icon: d.icon, desc: d.desc, battle: d.battle };
  };
})(window.MD = window.MD || {});
