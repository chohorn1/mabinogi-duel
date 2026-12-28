/* 마비노기 듀얼: 에린 아레나 — PWA 서비스 워커 (v113)
   · 페이지 이동(navigate)과 .html · .js · .css · .webmanifest: 네트워크 우선.
     fetch(req, { cache: 'no-cache' }) 로 서버에 재확인 → 성공 시 캐시 갱신, 오프라인 실패 시에만 캐시 폴백.
   · 이미지(.webp · .png · .jpg · .jpeg · .svg): 캐시 우선(빠른 로딩 · 용량 절약).
   · v52: 예전 ignoreSearch 캐시 우선이 ?v=N 쿼리를 무시하고 옛 data.js 를 계속 돌려주던 문제를 고침.
     캐시 키는 쿼리(?v=)를 뺀 경로(url.origin + url.pathname)로 통일해 CORE 캐시와 같은 자리를 쓴다.
   · v53: 융합·진화(data.js · engine.js · battle.js · style.css) 반영 — CACHE 이름만 v53 으로 올림(정책 변화 없음).
   · v54: ⚗️ 합성·진화 공방(core.js · orig-forge.js · orig-theme.css · screens2.js) 반영 — CACHE 이름만 v54 로 올림(정책 변화 없음).
   · v55: ⚔️ 5속성 장착형 장비 5종(data.js · engine.js · battle.js · cards/*.webp · classic/cards/*.webp · classic-map.js) 반영 — CACHE 이름만 v55 로 올림(정책 변화 없음).
   · v56: 🌙 원작 순환·조건부 변신 카드팩(스카하 · 타르라크 · 데이빗 · 유르겐 · 한조 — data.js · engine.js · battle.js · cards/*.webp 5장 교체·신규 + 토큰 4장) 반영 — CACHE 이름만 v56 로 올림(정책 변화 없음).
   · v57: 🔥 영구 합성·진화 하드코어 확률제(core.js · orig-forge.js · orig-theme.css · orig-ui.js · orig-arena.js · orig-social.js · screens2.js · index.html) — CACHE 이름만 v57 로 올림(정책 변화 없음).
   · v58: ⚗️ 신규 공방 전용(forgeOnly) 카드 10장(data.js · engine.js · battle.js · core.js · screens.js · orig-quest.js · orig-social.js · orig-ui.js · orig-forge.js · screens2.js · dom.js · web-api.js · orig-theme.css · cards/*.webp 10장) — CACHE 이름만 v58 로 올림(정책 변화 없음).
   · v59: 🔥 하드코어 공방 개편(core.js · orig-forge.js · orig-theme.css · dom.js · orig-ui.js · orig-arena.js · orig-social.js · screens2.js · index.html) — CACHE 이름만 v59 로 올림(정책 변화 없음).
   · v60: 🛍️ 아이템 상점 & 공방 아이템 연동(core.js · orig-forge.js · orig-quest.js · orig-social.js · orig-ui.js · orig-arena.js · screens2.js · orig-theme.css · index.html · app.py) — CACHE 이름만 v60 으로 올림(정책 변화 없음).
   · v61: 🎯 원작 1:1 UI · 배틀 HUD · 모드 흐름 정밀 맞춤(battle.js · orig-ui.js · orig-quest.js · orig-arena.js · orig-forge.js · orig-social.js · screens2.js · orig-theme.css · index.html · app.py) — CACHE 이름만 v61 로 올림(정책 변화 없음).
   · v62: 🃏 일일 50장 추가(402→452장 · 2D 마비노기 애니풍 · data.js · cards/*.webp 50장 · 미니 cards-art-o.js) — CACHE 이름만 v62 로 올림(정책 변화 없음).
   · v63: 🧬 원작 전장 룰 맞춤(data.js · engine.js · core.js · battle.js · dom.js · screens2.js · orig-theme.css · style.css · index.html · app.py) — 전투 중 커스텀 융합·레벨업 각성 제거 + 원작 변종(+1/-1·속성) 시스템 추가 — CACHE 이름만 v63 로 올림(정책 변화 없음).
   · v64: 🔧 +1 변종 Lv.4 능력치·효과 실제 스케일링 핫픽스(data.js · engine.js · dom.js · screens.js · screens2.js · index.html · app.py · orig-ui/orig-arena/orig-social/orig-forge/orig-quest O.VERSION) — Lv.3→Lv.4 외삽(크리처 공/방/체·효과 수치·패시브·키워드·문구 숫자·변신 폼 토큰) + 변종 레벨 표 표시 — CACHE 이름만 v64 로 올림(정책 변화 없음).
   · v65: 🐉 어린용·천년용·시간 돌리기·원소 상성 팩(data.js · engine.js · battle.js · dom.js · style.css · cards/*.webp 7장 · 미니 cards-art-o.js append · index.html · app.py) — 원소 상성(water 면역 · earth/fire 50% 경감) + 시간 돌리기(timeWarp) — CACHE 이름만 v65 로 올림(정책 변화 없음).
   · v66: 🎄 2026 크리스마스 이벤트 — 특별 신화 「성탄의 약속」(data.js · engine.js · core.js · dom.js · screens.js · screens2.js · orig-ui.js · orig-quest.js · orig-arena.js · orig-social.js · orig-forge.js · web-api.js · style.css · orig-theme.css · cards/l_christmas_promise.webp · 미니 cards-art-o.js append · index.html · app.py) — eventOnly 이벤트 한정 1장(459장) + 매 턴 아군 전체 회복(turnHealAllAlly) — CACHE 이름만 v66 으로 올림(정책 변화 없음).
   · v67: 🎨 성탄의 약속 일러스트 구도 보정 — 기본 = 클래식 유화풍(상단 여백 넉넉 · 두 사람 얼굴이 이름판 아래) · 보조(클래식 화풍 토글) = 구도 보정 애니풍(cards/l_christmas_promise.webp · classic/cards/l_christmas_promise.webp · classic-map.js · 미니 cards-art-o.js/classic-art.js · index.html · app.py) — CACHE 이름만 v67 로 올림(정책 변화 없음).
   · v68: 🧹 메인 로비 중복 버튼 제거 · 하단 겹침 수정(orig-ui.js · orig-theme.css · index.html · app.py) — v61 로비 메인 3버튼(퀘스트·아레나·소울링크)이 하단 고정 5탭과 중복되어 가려지던 문제로 제거 + 전 화면 하단 여백에 여유 14px 추가 — CACHE 이름만 v68 로 올림(정책 변화 없음).
   · v69: 🔧 만렙(+1 변종 Lv.4) 소환 버그 · 액션바 버튼 세로 찌그러짐 수정(engine.js · battle.js · data.js · dom.js · screens.js · screens2.js · style.css · index.html · app.py) — 영웅 Lv.3 만렙은 경험치가 쌓이지 않아 +1 변종(Lv.4)을 영구히 못 내던 버그 수정(EXP 조건·차감 면제) + 전투 카드 선택 액션바 버튼 nowrap/flex-shrink:0 · 힌트 줄바꿈 — CACHE 이름만 v69 로 올림(정책 변화 없음).
   · v70: 📱 로비 스크롤 해제 · 아이폰 노치/홈바 한 화면 맞춤(style.css · orig-theme.css · index.html · app.py) — #screen-lobby overflow:hidden 제거(세로 스크롤 허용) + 로비 여백·시즌 배너·추천 카드 높이 슬림화(393×852 · safe-top 59 / safe-bottom 34 한 화면 수납 · 스크롤 0에서 빠른 대전·렌탈 랜덤덱이 탭 바 위에 온전히 보임) — CACHE 이름만 v70 으로 올림(정책 변화 없음).
   · v71: 🏆 아레나 주간 서버 전체 랭킹 · 주간 특별 보상(data.js · core.js · dom.js · screens.js · screens2.js · orig-ui.js · orig-quest.js · orig-social.js · orig-forge.js · orig-arena.js · web-api.js · style.css · orig-theme.css · index.html · app.py · cards/l_arena_champion.webp · 미니 cards-art-o.js append) — CACHE 이름만 v71 로 올림(정책 변화 없음).
   · v72: 🃏 일일 50장 추가(460→510장 · 2D 마비노기 애니풍 · data.js · cards/*.webp 50장 · 미니 cards-art-o.js append) — CACHE 이름만 v72 로 올림(정책 변화 없음).
   · v73: 🌌 클래식 시즌 6 「균열 너머」(31~36장 · 보스 6명 · 숨은 보상 3장 · 510→513장 · data.js · core.js · screens.js · screens2.js · orig-quest.js · index.html · assets/bg/portraits/boss31~36.webp · assets/cards/b_rizet/b_lumina/b_akasha.webp · 미니 cards-art-o.js append · 성탄의 약속 하향) — CACHE 이름만 v73 으로 올림(정책 변화 없음).
   · v74: 📱 전투 손패 잘림·선택 카드 튀는 현상 핫픽스(battle.js · style.css · orig-theme.css · index.html · app.py) — .sel-bar 를 hand-zone 예약 슬롯에 absolute 로 띄워 선택/해제 때 손패·보드·HUD 가 밀리지 않게 + 손패 하단 패딩에 safe-area-inset-bottom 반영 · 양 끝 카드 처짐(--fy)·부채꼴 회전 축소로 카드 하단 잘림 0 + 5~7장 겹침 자동 조절·scroll-snap 제거·render() scrollLeft 보존 + 선택 카드 -9px/1.03 금빛 테두리 강조 — CACHE 이름만 v74 로 올림(정책 변화 없음).
   · v75: 📜 원작 G2 「망각의 해안」 20화(5챕터)(orig-quest.js · orig-ui.js · orig-theme.css · orig-arena.js · orig-forge.js · orig-social.js · screens2.js · index.html · app.py) — G1 완주/GM 해금 · 20화 대화 연출 + 조력자 대여 덱(12장) + 특수 클리어 조건 11종 + 20화 완주 보상(5,000G · 💎200 · 황실 전설 팩 ×1 + 프리미엄 팩 ×2 · 중복 차단 md_g2_claimed) + 퀘스트 허브 G2 카드 · 로비 시즌 배너 G1/G2 진행도 — CACHE 이름만 v75 로 올림(정책 변화 없음).
   · v76: 👑 「아레나 제왕」 일러스트·능력치 교체(data.js · orig-arena.js · screens2.js · style.css · README.md · assets/cards/l_arena_champion.webp · 미니 cards-art-o.js · index.html · app.py) — 아레나 주간 랭킹 1위 한정 신화 l_arena_champion: 이름 「아레나 제왕」 · 홀인원 트로피 일러스트(420×280 WebP 구도 보정 — 이름판이 트로피를 가리지 않음) · 빛(L) 크리처 신화 · 코스트 3 · 공 8/10/12 · 체 18/23/28 · 관통 + 부활 1 + 매 내 턴 시작 시 빛 +1(turnRes L+1) · +1 변종 Lv.4 14/33(코스트 4) 외삽 — CACHE 이름만 v76 으로 올림(정책 변화 없음).
   · v77: 🌅 2027 신년 이벤트 — 특별 신화 「새해의 여명」(data.js · core.js · dom.js · screens2.js · orig-ui.js · orig-arena.js · orig-forge.js · orig-quest.js · orig-social.js · style.css · orig-theme.css · assets/cards/l_newyear_dawn.webp · 미니 cards-art-o.js append · index.html · app.py) — eventOnly 이벤트 한정 1장(513→514장) · 코스트 3/3/4 · 공 5/7/9 · 체 16/21/26 · 수호 + 등장 시 내 크리처 모두 3/4/5 회복(entry healAllAllyCreatures) + 매 내 턴 시작 시 빛 +1(turnRes L+1) · 로비 2단 이벤트 스트립(크리스마스 + 신년 배너·수령 완료 칩, 로비 한 화면 수납 유지) — CACHE 이름만 v77 로 올림(정책 변화 없음).
   · v78: 🃏 v78 대전 카드 크기 확대 — 손패 5~8장 카드 폭 +14%(25.5vw≈100px@393) · 겹침(--hm) 화면 폭 자동 계산(가로 스크롤 0) · .card.selected translateY(-13px) scale(1.08) 복원 · hand-zone 예약 슬롯 48px + hand-strip 상단 여백 31px(선택 카드 잘림 0 · .sel-bar 겹침 0 · 손패/보드 Δ0.00px 유지)(orig-theme.css · style.css · index.html · app.py) — CACHE 이름만 v78 로 올림(정책 변화 없음).
   · v79: 📢 이벤트 통합 슬라이드 공지(orig-ui.js · orig-theme.css · orig-arena/orig-social/orig-forge/orig-quest O.VERSION · screens2.js · index.html · app.py) — 로비 첫 진입 1회 자동 표시(3장 슬라이드: 🏆 주간 아레나 · 🎄 성탄의 약속 · 🌅 새해의 여명 · 터치 스와이프 + 화살표 + 점 · 오늘 하루 보지 않기 md_event_notice_hide_date · ✕ 닫기 · 로비 공지 티커 '📢 이벤트' 재오픈) — CACHE 이름만 v79 로 올림(정책 변화 없음).
   · v80: 🃏 일일 50장 추가(514→564장 · data.js · assets/cards/*.webp 50장 · 미니 cards-art-o.js append 50키 · index.html · app.py) — 신규 주문 16종 SPELL_CAT_MAP/SPELL_TYPE_MAP 등록 · MD.TAG_MAP.card_tags 26키 · 미니 75파일 유지 · CACHE 이름만 v80 으로 올림(정책 변화 없음).
   · v81: 🎭 영웅 스킨 & 전투 중 1회 고유 필살기(data.js · core.js · engine.js · battle.js · screens2.js · orig-theme.css · screens.js · orig-ui/arena/quest/social + O.VERSION · index.html · app.py) — 5속성 대표 영웅 스킨 5종(md_hero_skin · 기존 카드 아트 재사용 · 새 파일 0 · 미니 75파일 유지) · 매 전투 1회 내 턴 자유 행동(행동 소모 0) · 전투 HUD ⚡ 스킬 배지 + 0.9초 컷인 배너 · AI는 HP≤15 또는 턴 4+ 에서 1회 사용 · 프로필 '🎭 영웅 스킨 · 고유 스킬' 선택 패널 · CACHE 이름만 v81 로 올림(정책 변화 없음).
   · v82: ⚡ 원작 G3·G4 확장팩(data.js · engine.js · core.js · battle.js · orig-quest.js · screens2.js · orig-theme.css · index.html · app.py · assets/cards/*.webp 10장 · 미니 cards-art-o.js append 10키) — 신규 메커니즘 ① 매복(ambush) ② 필드 결계(fieldAura: storm_sea · holy_ward · abyss_mist · 3턴) + G3·G4 확장팩 대표 카드 10장(564→574장) + 상점 ⚡ G3·G4 확장팩 부스터(pack G34) + 퀘스트 허브 G3·G4 확장팩 챌린지 6전(md_g34_cleared · md_g34_claimed · 완주 3,000G · 💎100 · G34 확정 팩 ×1) — CACHE 이름만 v82 로 올림(정책 변화 없음).
   · v83: 🃏 일일 50장 추가(574→624장 · data.js · assets/cards/*.webp 50장 · 미니 cards-art-o.js append 50키 · index.html · app.py) — 신규 주문 14종 SPELL_CAT_MAP/SPELL_TYPE_MAP 등록 · MD.TAG_MAP.card_tags 33키 · 매복 5장 · 필드 결계 5장 · 미니 75파일 유지 · CACHE 이름만 v83 으로 올림(정책 변화 없음).
   · v84: 🃏 일일 50장 추가(624→674장 · data.js · assets/cards/*.webp 50장 · 미니 cards-art-o.js append 50키 · index.html · app.py) — 신규 주문 14종 SPELL_CAT_MAP/SPELL_TYPE_MAP 등록 · MD.TAG_MAP.card_tags 36키 · 매복 7장 · 필드 결계 5장 · 미니 75파일 유지 · CACHE 이름만 v84 로 올림(정책 변화 없음).
   · v85: 🃏 일일 50장 추가(674→724장 · data.js · assets/cards/*.webp 50장 · 미니 cards-art-o.js append 50키 · index.html · app.py) — 미사용 원작 33장 + 오리지널 17장(속성별 10장) · 신규 주문 14종 SPELL_CAT_MAP/SPELL_TYPE_MAP 등록 · MD.TAG_MAP.card_tags 39키 · 매복 6장 · 필드 결계 4장 · 미니 75파일 유지 · CACHE 이름만 v85 로 올림(정책 변화 없음).
   · v86: 🃏 일일 50장 추가(724→774장 · data.js · assets/cards/*.webp 50장 · 미니 cards-art-p.js append 50키 · index.html · app.py) — 미사용 원작 30장(G10·L10·D10) + 오리지널 20장(M10·N10 · 속성별 10장) · 신규 주문 16종 SPELL_CAT_MAP/SPELL_TYPE_MAP 등록 · MD.TAG_MAP.card_tags 50키 · 매복 5장 · 필드 결계 5장 · 미니 76파일 유지 · CACHE 이름만 v86 로 올림(정책 변화 없음).
   · v87: 🃏 일일 50장 추가(774→824장 · data.js · assets/cards/*.webp 50장 · 미니 cards-art-p.js append 50키 · index.html · app.py) — 미사용 원작 28장(G10·L8·D10) + 오리지널 22장(M10·N10·L2 · 속성별 10장) · 신규 주문 17종 SPELL_CAT_MAP/SPELL_TYPE_MAP 등록 · MD.TAG_MAP.card_tags 50키 · 매복 6장 · 필드 결계 5장 · 미니 76파일 유지 · CACHE 이름만 v87 로 올림(정책 변화 없음).
   · v88: 🃏 일일 50장 추가(824→874장 · data.js · assets/cards/*.webp 50장 · 미니 새 번들 cards-art-q.js 50키 분할 · index.html · app.py) — 미사용 원작 14장(G4·D10) + 오리지널 36장(G6·L10·M10·N10 · 속성별 10장) · 신규 주문 16종 SPELL_CAT_MAP/SPELL_TYPE_MAP 등록 · MD.TAG_MAP.card_tags 50키 · 매복 5장 · 필드 결계 3장 · 미니 77파일(≤80) · CACHE 이름만 v88 로 올림(정책 변화 없음).
   · v89: 🗼 무한의 탑 — 내 덱 도전 엔드게임(orig-endgame.js 신규 · orig-quest.js 허브/뷰 · engine.js meta.tower 훅 · battle.js 층별 룰 칩 · orig-theme.css v89 · index.html · app.py) — 5층마다 보스층 · 10층마다 시련층 · 5/10/15/20/30/50층 마일스톤 · 카드 수 874장 유지 · 미니 78파일(≤80) · CACHE 이름만 v89 로 올림(정책 변화 없음).
   · v90: ⚔️ 에린 로그라이크 원정 — 내 덱 도전 2차(orig-endgame.js Expedition 모듈 · orig-quest.js 허브 카드/뷰 · engine.js meta.expedition 유물 훅 · battle.js #orig-expedition-badge · orig-theme.css v90 · index.html · app.py) — 10전 연속 원정 · HP 승계 · 유물 17종 3택 1 · 5전 중간보스/10전 최종보스 · 완주 보상(5,000 G · 💎100 · 황실 전설 팩 · 칭호 ⚔️ 에린 원정대장) · 카드 수 874장 유지 · 미니 78파일(≤80) · CACHE 이름만 v90 으로 올림(정책 변화 없음).
   · v91: 👹 주간 거대 보스 — 내 덱 도전 3차(orig-endgame.js Raid 모듈 · orig-quest.js 허브 카드/뷰 · engine.js meta.raid 훅(누적 딜·내 턴 카운트·10턴 종료 결산·보스 레벨업 없음) · battle.js #orig-raid-badge · web-api.js hub/raid/{weekId}/{uid} · orig-theme.css v91 · index.html · app.py raid_weekly · api/raid/rank·submit) — KST ISO 주 시즌 · 거대 보스 5종 로테이션(HP 400) · 10턴 최대 딜 · 처치 보너스 +100딜 · 딜 구간 보상 5단계(50/120/220/320/400딜) · 참가 200 G · 칭호 👹 거대 보스 토벌자 · 주간 서버 딜 랭킹 · 카드 수 874장 유지 · 미니 78파일(≤80) · CACHE 이름만 v91 로 올림(정책 변화 없음).
   · v92: 🏆 주간 제약 챌린지 — 내 덱 도전 4차 완결(orig-endgame.js Challenge 모듈 · orig-quest.js 허브 카드/뷰 · battle.js #orig-challenge-badge · orig-theme.css v92 · index.html) — KST ISO 주 시즌 · 매주 제약 테마 6종 로테이션(단일 속성 마스터 · 저코스트 러시 · 마법사의 시대 · 야수의 군단 · 서민의 반란 · 삼원소 조화) · 실시간 덱 조건 판정 체크리스트 · AI 3연전(초급/중급/상급 · HP 20/26/34) · 단계별 보상 1회 수령(주당 5,600 G · 💎140 · 주문서 ×1 · 망치 ×1 · 프리미엄 팩 ×1 · 칭호 🏆 제약의 파훼자) · 카드 수 874장 유지 · 미니 78파일(≤80) · CACHE 이름만 v92 로 올림(정책 변화 없음).
   · v93: 🏆 내 덱 도전 4종 모드 전용 신화 카드 4장 + ⚗️ 합성·진화 미보유 우선 정렬(data.js 874→878장 · assets/cards/eg_*.webp 4장 · orig-endgame.js 모드별 보상/소급 수령 · orig-quest.js 허브 부제 · orig-forge.js 미보유 우선 토글 · dom.js 씰/배지 · 원작풍 CSS v93 · index.html) — 🗼 무한의 탑 15층 → 천공의 탑주: 아스테리온 · ⚔️ 원정 10/10전 → 에린의 개척자: 셀레스트 · 👹 거대 보스 400딜 → 고룡 토벌자: 이그니스 · 🏆 제약 3/3 → 제약의 파훼자: 발타르 · endgameOnly(팩·조합소·렌탈·드래프트·거래소·미션·AI 풀 0%) · 이미 보유 시 💎+100 · 미니 cards-art-q.js 4키 추가 · 미니 78파일(≤80) · CACHE 이름만 v93 로 올림(정책 변화 없음).
   · v94: 🧬 종족·속성 이중 시너지 + 분석 도감 + 🤖 GM 연속 자동(data.js TRIBES/COMBO_SYNERGIES/CARD_TRIBE 878장 · engine.js 종족/복합 패시브 훅 · battle.js #orig-synergy-badge · orig-quest.js #orig-synergy-codex 도감 · screens2.js 덱 편성 칩/프로필 연속 자동 · orig-endgame.js/orig-quest.js/screens.js 연속 자동 · orig-ui.js AutoContinue · orig-theme.css v94 · index.html · app.py) — 10대 종족 패시브 + 속성×종족 복합 15종 · 카드 878장 유지 · 새 파일 0 · 미니 78파일(≤80) · CACHE 이름만 v94 로 올림(정책 변화 없음).
   · v95: 🔧 변종 카드 종족 시너지 누락 + 덱 빌더 상단 헤더 겹침 핫픽스(data.js MD.resolveCardDef·MD.cardAttrOf·MD.deckSynergy 변종 안전 집계+outliers · core.js/deckAttrSet · engine.js/deckAttrs · dom.js cardEl/showCardDetail · screens2.js 덱 칩 비종족 카드 안내·sub-head-main · screens.js subHead · orig-theme.css v95 헤더 줄바꿈/불투명 배경 · index.html · app.py variant_synergy_fix_v95) — 카드 878장 유지 · 새 파일 0 · 미니 78파일(≤80) · CACHE 이름만 v95 로 올림(정책 변화 없음).
   · v96: 🔁 GM 연속 자동 전체 PvE 확대 + 탑 자동 진행 멈춤 버그 근본 수정(orig-ui.js AutoContinue 타이머 run() 직전 Packs.hideResult() 강제 · battle.js B.start() 안전 닫기 · orig-endgame.js gotoView()/raidFinish · orig-arena.js 아레나·특훈 · screens.js 빠른 대전(렌탈)·클래식 아레나·클래식 스토리 보상 팩 자동 개봉 · orig-quest.js 드래프트·오늘의 미션 · screens2.js GM 패널 전체 모드 안내 · orig-theme.css v96 · orig-arena/orig-endgame/orig-forge/orig-quest/orig-social/orig-ui O.VERSION v96 · index.html · app.py auto_continue_all_v96) — 카드 878장 유지 · 새 파일 0 · 미니 78파일(≤80) · CACHE 이름만 v96 로 올림(정책 변화 없음).
   · v97: 📺 전투 PiP 미니 창 모드(battle.js #battle-pip-toggle · orig-ui.js O.BattlePiP · orig-theme.css v97 · screens.js UI.show 이탈 훅 · index.html · app.py battle_pip_v97) — 전투 중 480×270 캔버스(모드/층/단계 · 내 HP vs 상대 HP · 턴 · 누구 턴 · 승패 · 연속 자동 카운트다운 · 연승/골드)를 초당 4회 렌더 → canvas.captureStream(10) → 숨긴 <video> → 홈 화면에서도 PiP 미니 창(Chrome/Android requestPictureInPicture · iOS Safari 16.4+ webkitSetPresentationMode) · 미지원/거부 시 안내 토스트 · PiP ⏸/▶ 로 GM 자동·연속 자동 일시정지/재개 · 백그라운드 복귀 시 AutoContinue 마감 즉시 실행 — 카드 878장 유지 · 새 파일 0 · 미니 78파일(≤80) · CACHE 이름만 v97 로 올림(정책 변화 없음).
   · v98: ↔️ 전투 손패 겹침 최소화(orig-theme.css v98 블록 · battle.js syncHandScrollHints) — v78 겹침(--hm -20~-60px)·부채꼴 회전(--fan) 제거 → gap 6px 수평 정렬 · 카드 폭 clamp(78px, 21.8vw, 108px)(390≈85px · 393≈85.7px · 8~12장도 줄지 않음) · 4장 이하는 safe center 중앙 정렬(4×85+3×6=358≤362) · 5장 이상 가로 스크롤(overflow-x auto · touch-action pan-x · 스크롤바 숨김) · 좌우 끝 페이드 + ◀/▶ 힌트(.hand-zone.scroll-l/.scroll-r · pointer-events none) · 선택 카드 v78 그대로(translateY(-13px) scale(1.08) · 잘림 0 · scrollLeft 보존) · index.html · app.py hand_scroll_v98 — 카드 878장 유지 · 새 파일 0 · 미니 78파일(≤80) · CACHE 이름만 v98 로 올림(정책 변화 없음).
   · v99: 🎫 내 덱 도전 4종 일일 도전 횟수 제한 + 💎 다이아 충전권 + 👑 GM 무제한(orig-endgame.js EG.DailyLimit · orig-quest.js 허브 배지 · orig-theme.css v99 · index.html · app.py daily_limit_v99) — KST 매일 00:00 자동 충전(탑 10 · 원정 3 · 거대 보스 3 · 제약 챌린지 5) · 충전권(탑 +5/💎30 · 원정 +1/💎40 · 보스 +1/💎30 · 챌린지 +2/💎25) · 0회 도전 시 충전 확인 모달 · 다이아 부족 안내 · GM ∞ 무제한 · AutoContinue 0회 안전 정지 — CACHE 이름만 v99 로 올림(정책 변화 없음).
   · v100: 🏆 아레나 연속 자동 전면 해제(orig-arena.js · orig-ui.js/battle.js/screens2.js GM 패널 문구 · orig-theme.css v100 · index.html · app.py arena_auto_v100) — 뉴비·루키·베테랑·드래프트·PvP 아레나(고스트 AI) 5종 연속 자동(승리 1.5초 후 다음 상대) · 관리자(GM · Core.isOwner) 일일 횟수·스태미나 ∞ 무제한('👑 ∞ 무제한' 배지 · used 불변) · 패배해도 1.8초 후 자동 재도전(autoContinue · 결과 오버레이 자동 닫힘) · 일반 유저는 잔여 횟수·스태미나·입장 골드 부족 시 안전 정지 · ⏸ 자동 정지 유지 — 카드 878장 유지 · 새 파일 0 · 미니 78파일(≤80) · CACHE 이름만 v100 로 올림(정책 변화 없음).
   · v101: 🃏 전투 손패 살짝 겹침(-16px)(orig-theme.css v101 · index.html · app.py hand_slight_overlap_v101) — v98(gap 6px · 겹침 0)을 이어받아 gap 0 + 5장 이상 인접 카드 margin-left -16px(카드 폭 85.02px · 한 칸 69.02px · 가시 폭 69.02px ≈ 81.2%) · 5장은 가로 스크롤 없이 5장이 꽉 차게 · 6~12장은 가로 스크롤(한 화면에 5장 온전히 + 다음 카드 일부) · 1~4장은 겹침 0 · gap 4px 중앙 정렬 · 선택 카드 v98 강조(1.08× · z-index 5 최상단 · 잘림 0 · scrollLeft 보존) 유지 — 카드 878장 유지 · 새 파일 0 · 미니 78파일(≤80) · CACHE 이름만 v101 로 올림(정책 변화 없음).
   · v102: ⏱️ 이용현황 접속 시간 실시간 반영(web-stats.js · index.html · app.py usage_heartbeat_v102) — visit 를 하루 1회 게이트(sessionStorage+localStorage day)로 묶던 것을 풀어 앱을 열 때마다 · 포그라운드 복귀(visibilitychange) · 화면 이탈(hidden/pagehide) · 보는 동안 2분 하트비트마다 UsageLogs updatedAt(최근 접속)을 갱신 — 카드 878장 유지 · 새 파일 0 · 미니 78파일(≤80) · CACHE 이름만 v102 로 올림(정책 변화 없음).
   · v103: 🃏 일일 50장 추가(878→928장 · data.js · assets/cards/*.webp 50장 · 미니 cards-art-q.js 54→104키 확장 · index.html · app.py) — 미사용 원작 잔여 7장(전부 어둠 주문: 무덤봉인·응축 폭파·무거운 제물·암령의 회전·영혼을 팔다·죽음의 숫자·몽유병) + 오리지널 43장(G10·M10·L10·D3·N10) · 신규 주문 19종 SPELL_CAT_MAP/SPELL_TYPE_MAP 등록 · MD.TAG_MAP.card_tags 50키(480→530) · 미니 30MB 총량 확보를 위해 cards-art-a/b/c 135장 480×320→420×280 경량 재압축(3840KB 절감) · 미니 78파일(≤80) · CACHE 이름만 v103 로 올림(정책 변화 없음).
   · v104: ⚔️ 「아레나 제왕」 레벨별 효과 제왕급 상향(data.js l_arena_champion · battle.js creatureRes/turnRes 실제 수치 표시 · index.html · app.py arena_champ_scaling_v104) — Lv.1 관통·부활 1·빛 +1 · Lv.2 방어 2·부활 2·빛 +1 · Lv.3 방어 3·부활 2·빛 +2 · +1 변종 Lv.4 외삽 14/4/33·빛 +3 · 카드 928장 유지 · 새 파일 0 · 미니 78파일(≤80) · CACHE 이름만 v104 로 올림(정책 변화 없음).
   · v105: 🎁 주간 아레나 1~3위 한정 신화 카드 「아레나 제왕」 확대 + 1~3위 보상 상향(orig-arena.js WEEKLY_REWARDS/rewardForRank/보상 표·수령 문구 · web-api.js ARENA_REWARDS · dom.js 획득처 문구 · data.js 주석 · orig-ui.js 이벤트 슬라이드 · index.html · app.py arena_top3_reward_v105) — 1위 💎80·8,000 G, 2위 💎50·5,000 G·한정 카드 1장, 3위 💎35·3,500 G·한정 카드 1장(중복 시 💎+30) · 카드 928장 유지 · 새 파일 0 · 미니 78파일 유지
   · v111: 📐 전투 카드·전장 위치 완전 고정(Δy=0.00px)(orig-theme.css v111 · battle.js #orig-status-extra · index.html · app.py battle_hud_fixed_v111) — 전투 상단 상태줄(.orig-status-row)을 항상 2줄 고정 구조로 잠금(#turn-chip 26px 고정 · flex-wrap:nowrap · .tc-label flex:1+min-width:0+nowrap+ellipsis · 난이도/🤖 자동/⏸ 자동 정지 flex:0 0 auto → 「⏸ 자동 정지」 줄바꿈 0 · #orig-status-extra 22px 고정 한 줄) · 목표 배너 27px · 적 HUD 74px · 손패 슬롯(hand-strip 최소 높이) 고정 · 보스 말풍선 상태줄 아래 · 전투 컷인(.fx-banner.battle-banner) 46% 로 자막과 분리 · 내 턴↔상대 턴↔자동 정지 유무 Δy 0.00px · 카드 928장 유지 · 새 파일 0 · 미니 79파일 ≤ 80 — CACHE 이름만 v111 로 올림(정책 변화 없음).
   · v112: 🃏 일일 50장 추가(928→978장 · data.js · assets/cards/*.webp 50장 · 미니 cards-art-q.js 104→154키 확장 · index.html · app.py) — 오리지널 50장(G10·M10·L10·D10·N10 · 크리처 30 + 주문 20 · 신규 주문 20종 SPELL_CAT_MAP/SPELL_TYPE_MAP 등록 · MD.TAG_MAP.card_tags 50키(530→580) · 신규 엔진 훅·토큰 0 · 기존 훅만 재사용) · 미니 79파일(≤80) · CACHE 이름만 v112 로 올림(정책 변화 없음).
   · v113: 🎉 최종 22장 추가(978→1,000장 · 1,000 / 1,000 대완주 · data.js · assets/cards/*.webp 22장 · 미니 cards-art-q.js 154→176키 확장 · index.html · app.py) — 오리지널 22장(G5·M5·L4·D4·N4 · 속성별 신화 1장씩 피날레 · 크리처 14 + 주문 8 · 신규 주문 8종 SPELL_CAT_MAP/SPELL_TYPE_MAP 등록 · MD.TAG_MAP.card_tags 22키(580→602) · 신규 엔진 훅·토큰 0 · 기존 훅만 재사용) · 미니 79파일(≤80) · CACHE 이름만 v113 로 올림(정책 변화 없음).
   · v110: 🔄 속성 변종 기본 카드 1장 소모·변환(core.js createVariant · dom.js variantBoxHTML/bindVariantBox · screens2.js 변종 상점 · data.js 문구 · screens.js 도움말 · index.html · app.py attr_variant_consume_v110) — #G/#M/#L/#D/#N 속성 변종 제작 시 기본 카드 1장을 소모하고 변종 1장으로 변환(기본 카드가 0장이 되면 덱 슬롯의 해당 카드를 새 변종으로 자동 교체 · replacedDecks) · +1/−1 레벨 변종은 기존처럼 기본 카드 소모 없음 · 카드 928장 유지 · 새 파일 0 · 미니 79파일 ≤ 80 — CACHE 이름만 v110 로 올림(정책 변화 없음).
   · v109: ⚔️ G3 「천년전쟁」 · ✨ G4 「빛과 어둠」 풀 스토리 분리·확장(각 10화 · 5챕터 × 2화 · orig-quest.js G3_STORY/G4_STORY · orig-theme.css v109 · orig-ui.js 모드 배지 G3/G4 · screens2.js GM 연속 자동 data-modes g3·g4 · index.html · app.py story_g3_g4_split_v109) — MAP_DEFS.g3/g4 10거점·5지역·시안 전장/빛↔어둠 테마 베일 · 퀘스트 허브 G1·G2·G3·G4·G5·G6 6장 통일 카드 · 완주 보상 G3 4,000G·💎150·프리미엄 팩×2·G34 확정 팩×1 / G4 4,500G·💎180·황실 전설 팩×1·프리미엄 팩×2 · 기존 md_g34_cleared/md_g34_claimed·G34 함수 하위 호환 보존 · 카드 928장 유지 · 새 파일 0 · 미니 79파일 ≤ 80 — CACHE 이름만 v109 로 올림(정책 변화 없음).
   · v108: ⚡ 퀘스트 허브 G3·G4 확장팩 챌린지 카드를 G1·G2·G5·G6 와 동일한 풀배경 스토리 카드 디자인으로 통일(orig-quest.js 허브 카드 #orig-hub-g34 · orig-theme.css v108 .orig-q-g34x · index.html · app.py g34_card_unified_v108) — orig-q-g1 베이스 + .orig-q-g34x 테마(148px 풀배경 일러스트 · 어두운 그라데이션 · ⚡ 확장팩 챌린지 · G3·G4 큰 타이포(시안·골드 그라데이션) · 천년전쟁 · 빛과 어둠 · 입장 ▶ 필 버튼) · 기존 G3·G4 진입/잠김/클리어 카운트/GM 해금/월드맵 연동 100% 보존 · 카드 928장 유지 · 새 파일 0 · 미니 79파일 ≤ 80 — CACHE 이름만 v108 로 올림(정책 변화 없음).
   · v107: 🏜️ G5 「마법의 사막」 · 🖤 G6 「칠흑의 제국」 신설(각 10화 · 5챕터 × 2화) + 에린 월드맵 MAP_DEFS.g5/g6 연동 · orig-quest.js · orig-ui.js · orig-theme.css v107 · screens2.js/battle.js GM 연속 자동 문구 · index.html · app.py story_g5_g6_v107 — CACHE 이름만 v107 로 올림(정책 변화 없음).
   · v106: 🗺️ 에린 월드맵 + 캐릭터 이동(G1 · G2 · G3·G4 — assets/bg/erinn_world_map.webp 신규 1장 · orig-quest.js MAP_DEFS/월드맵 · orig-theme.css v106 · index.html · app.py erinn_world_map_v106) — 지도↔목록 1탭 토글(기본 지도) · 20화/20화/6전 노드·SVG 황금 경로 · 완료 황금 실선 · 현재 맥동 테두리+「현재」 · 잠김 🔒(GM 전체 해금) · hero-map-pin 캐릭터 보행 이동(450~700ms·먼지/발자국) · md_story_map_last_ep 복귀 자동 걷기 · prefers-reduced-motion 즉시 이동 · 카드 928장 유지 · 새 파일 1(미니 79파일 ≤ 80)
   · install: addAll 에 cache:'reload'(HTTP 캐시 우회) + skipWaiting() / activate: 구버전 mabinogi-duel-* 캐시 전부 삭제 + clients.claim()
   · /api/* 는 페이지 안의 web-api.js(fetch 가로채기)가 처리하므로 여기까지 오지 않는다.
   · 파일을 고쳐 다시 배포할 때는 아래 CACHE 이름의 버전을 올려 주세요. */
const CACHE = 'mabinogi-duel-v113';
const CACHE_PREFIX = 'mabinogi-duel-';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/css/style.css',
  './assets/css/orig-theme.css',
  './assets/js/data.js',
  './assets/js/orig-data.js',
  './assets/js/classic-map.js',
  './assets/js/engine.js',
  './assets/js/fx.js',
  './assets/js/audio.js',
  './assets/js/battlefx.js',
  './assets/js/core.js',
  './assets/js/dom.js',
  './assets/js/packs.js',
  './assets/js/battle.js',
  './assets/js/screens.js',
  './assets/js/orig-ui.js',
  './assets/js/orig-quest.js',
  './assets/js/orig-endgame.js',
  './assets/js/orig-arena.js',
  './assets/js/orig-social.js',
  './assets/js/orig-forge.js',
  './assets/js/screens2.js',
  './assets/js/web-api.js',
  './assets/js/web-ui.js',
  './assets/js/web-stats.js',
  './vendor/mqtt.min.js',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-192-maskable.png',
  './assets/icons/icon-512-maskable.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon-32.png',
  './assets/bg/bg_lobby.webp',
  './assets/bg/bg_arena.webp',
  './assets/bg/cardback.webp',
  './assets/bg/emblem.webp',
  './assets/classic/bg/bg_lobby.webp',
  './assets/classic/bg/bg_arena.webp',
  './assets/classic/bg/cardback.webp',
  './assets/classic/bg/emblem.webp'
];

function scopeUrl(u) { return new URL(u, self.registration.scope).href; }
function cacheKey(url) { return url.origin + url.pathname; }          /* ?v=N 쿼리를 뺀 정규 캐시 키 */
function isImagePath(p) { return /\.(webp|png|jpg|jpeg|svg)$/i.test(p); }
function isCodePath(p) { return /\.(html|js|css|webmanifest)$/i.test(p); }

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) {
        /* HTTP 캐시를 건너뛰고(cache:'reload') 서버에서 새 파일을 받아 둔다 */
        return c.addAll(CORE.map(function (u) { return new Request(scopeUrl(u), { cache: 'reload' }); }));
      })
      .catch(function () { })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        /* 구버전 mabinogi-duel-v1~v52 캐시 전면 삭제(다른 앱의 캐시는 건드리지 않는다) */
        return Promise.all(keys.filter(function (k) {
          return k !== CACHE && k.indexOf(CACHE_PREFIX) === 0;
        }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

/* 네트워크 우선: 서버에 재확인(fetch, cache:'no-cache') → 성공하면 캐시 갱신, 오프라인 실패 시에만 캐시 폴백 */
function networkFirst(e, req, url) {
  const isNav = req.mode === 'navigate';
  const key = cacheKey(url);
  const storeKey = isNav ? './index.html' : key;
  /* navigate Request 는 init 을 주면 다시 만들 수 없어 URL 로 요청한다 */
  const remote = isNav ? fetch(req.url, { cache: 'no-cache' }) : fetch(req, { cache: 'no-cache' });
  e.respondWith(
    remote.then(function (res) {
      if (res && res.ok) {
        const copy = res.clone();
        e.waitUntil(
          caches.open(CACHE)
            .then(function (c) { return c.put(storeKey, copy); })
            .catch(function () { })
        );
      }
      return res;
    }).catch(function () {
      return caches.match(storeKey).then(function (hit) {
        if (hit) return hit;
        return caches.match(key, { ignoreSearch: true }).then(function (hit2) {
          if (hit2) return hit2;
          return isNav ? caches.match('./') : Response.error();
        });
      });
    })
  );
}

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;        /* MQTT(WSS)·외부 자원은 그대로 통과 */
  if (url.pathname.indexOf('/api/') >= 0) return;          /* 백엔드 API 자리 — 건드리지 않는다 */

  /* 1) 페이지 이동 + HTML · JS · CSS · 매니페스트: 네트워크 우선 (v52) */
  if (req.mode === 'navigate' || isCodePath(url.pathname)) {
    networkFirst(e, req, url);
    return;
  }

  /* 2) 이미지: 캐시 우선(있으면 바로, 없으면 받아서 캐시) — 빠른 로딩 · 용량 절약 */
  if (isImagePath(url.pathname)) {
    const key = cacheKey(url);
    e.respondWith(
      caches.match(key).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.ok) {
            const copy = res.clone();
            e.waitUntil(
              caches.open(CACHE)
                .then(function (c) { return c.put(key, copy); })
                .catch(function () { })
            );
          }
          return res;
        });
      })
    );
    return;
  }

  /* 3) 그 밖의 같은 출처 GET: 네트워크 우선, 실패 시 캐시 */
  e.respondWith(
    fetch(req).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || Response.error(); });
    })
  );
});
