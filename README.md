# 🌐 마비노기 듀얼: 에린 아레나 — GitHub Pages 웹 배포판

**배포 주소:** https://chohorn1.github.io/mabinogi-duel/

`mini-apps/mabinogi-duel`(Pickle 앱 안에서 Flask 백엔드와 함께 돌던 게임)을 **GitHub Pages 정적 호스팅에서 단독으로** 실행할 수 있게 만든 웹 빌드입니다.
서버(Python/Flask)가 없어도 프로필·전적·랭킹·공유 덱·거래소·친구 대전이 모두 동작합니다.

## 무엇이 다른가요?

| 기능 | Pickle 앱 내 실행(원본) | 이 GitHub Pages 빌드 |
|---|---|---|
| 프로필 · 전적 · 레이팅 | Flask + SQLite | 브라우저 `localStorage` 영구 저장 (+ AI/로컬 전적 통합) |
| 랭킹 보드 | 서버 DB | NPC 8명 시드 + 내 기록 + 공개 MQTT 허브에 올라온 다른 모험가 기록 |
| 친구 대전 (`?room=XXXX`) | 서버 폴링 | **공개 WSS MQTT 브로커 5곳 동시 접속**으로 방 코드·턴 상태·승패·레이팅 실시간 동기화 |
| 공유 덱 · 거래소 · 카드 교환 | 서버 DB | `localStorage` + 시드 데이터 + 공개 MQTT 허브 브로드캐스트 |
| 초대 | - | 방 생성 시 **초대 링크 복사**(`https://chohorn1.github.io/mabinogi-duel/?room=XXXX`) — 친구가 링크를 열면 자동 입장 |
| 🎁 선물 링크 · 코드 | - | `?gift=friend10k` 링크를 열면 **골드 +10,000 · 다이아 +10,000** 1회 지급(같은 기기 중복 수령 차단: `mdweb_claimed_gifts`). v10: 운영자(GM) 잠금 해제 상태에서 **선물 코드·링크 자동 생성기**로 골드/다이아/별빛 금액을 정해 `MDG-…` 고유 코드를 만들고, 친구는 프로필 하단 **🎟️ 선물 코드 받기** 입력칸에 붙여넣기만 하면 수령(새 코드마다 고유 ID → 같은 기기라도 새 코드는 또 1회 수령 가능) |
| 🃏 덱 빌더 (v11) | - | **덱 슬롯 5개**(기존 3슬롯 저장 데이터는 1~3번 그대로 보존 + 4·5번 `커스텀 덱` 자동 보충) · **🎲 랜덤 채우기** — 지금 덱의 카드·HOLD 는 그대로 두고 남은 빈칸만 보유 카드로, 중복 없이 최대 3속성 규칙을 지켜 무작위로 채움 |
| 🎲 ×10 뽑기 (v11) | - | 상점의 모든 팩(기본·프리미엄·황실 전설·속성 특화 5종)에 **`×10 뽑기`** 버튼(단가 × 10 표시) — 한 번에 10팩(5장 팩 = 50장, 속성 특화 4장 팩 = 40장)을 뽑아 **등급 높은 순 그리드 요약**(태초 → 신화 → 전설 → 영웅급 → 희귀 → 일반), 상단에 **총 `NEW!` 수 + 총 변환 ✨ 별빛 합계**, ✦ 태초 출현 시 강림 배너/오로라 강조, **확인** + **🔁 한 번 더 ×10** 버튼. 🎒 **보유 팩** 보관함의 `×10 개봉`(최대 10개, 10개 미만이면 보유분 전체) 지원 |
| 🔍 카드 상세 확대 (v12) | - | 카드 상세 팝업을 **`Lv.1 | Lv.2 | Lv.3` 세그먼트 탭 + 큰 카드 1장 확대 보기**(`--w: clamp(210px, 60vw, 270px)`)**로 리디자인 — 탭을 누르면 코스트 아이콘·Lv 배지·공/방/체·효과 텍스트가 즉시 바뀌고 아래 레벨별 능력치 표의 해당 행도 하이라이트. **팩 개봉 결과(일반 1팩 · `×10 뽑기` 50장 그리드)**의 카드를 탭해도 확대 상세가 결과 화면 위(z260)에 열리고, 닫으면 팩 결과 화면이 그대로 유지됨 |
| 👑 v13 보스 한정 카드 6종 | - | **총 카드 80 → 86장**. 스토리 🔥 최고 난이도로 2·4·6·8·10·12장 보스를 격파해야만 얻는 전용 신규 등급 **`👑 보스`(rarity `boss`, 진홍·로열골드)** 카드 6종: 빙결의 탑주 세리나(2장) · 그림자 길드장 녹스(4장) · 흑룡 여왕 모르가나(6장) · 별의 탑주 아스트라(8장) · 심연의 지배자 아비스(10장) · 태초의 균열 아르카나(12장). 모두 `storyOnly: true` — **팩(기본·프리미엄·황실·속성)·×10 뽑기·카드 조합소·아레나 드래프트·거래소에서 등장 확률 0%**, 오직 스토리 최고 난이도 격파(`hardCleared`)로만 1회 획득(일반 난이도 클리어·기존 클리어자 소급 지급 없음). 스토리 상단 **`⚔ 일반 | 🔥 최고 난이도`** 토글, 최고 난이도 보스는 HP 대폭 상향(+12~15, 12장 75) + 마스터 AI + 강화 패시브 + 자기 전용 보스 카드를 덱에 넣고 등장. 승리 시 큰 카드 미리보기 + `👑 최고 난이도 보스 한정 카드 획득!` 축하 배너, 확대 상세에 `👑 보스 한정` 배지와 획득처 안내, 도감·덱 빌더에 `보스` 등급·`👑 보스 한정` 필터와 `👑 보스 N/6` 카운터 추가(등급순: 태초 → 보스 → 신화 → 전설 → 영웅급 → 희귀 → 일반) |
| 🃏 v14 손패 자동 정렬 | - | **전투 손패 표시 순서만 안정 정렬** — 지금 낼 수 있는 카드(`canPlay`: 자원 충분·빈 레인/대상 존재·행동 남음)를 **맨 앞(왼쪽)**, 못 내는 카드를 **뒤(오른쪽)**로 모은다. 같은 그룹 안에서는 원래 상대 순서를 유지해 시선이 덜 흔들리고, 원본 `hand` 배열·인덱스는 건드리지 않아 클릭·소환·버리기·상세·PvP 동기화·AI가 모두 `iid` 기준으로 안전하게 동작한다. 턴 진행·자원 획득·카드 소환으로 `canPlay`가 바뀌면 다음 렌더에서 즉시 재정렬 |
| 🚑 v15 스토리 진행 핫픽스 | - | 스토리 초회 클리어 승리 화면의 **🎁 보상 팩**을 다 열고 **확인**을 눌러도 다음 장으로 넘어가지 않던 버그 수정 — 빠져 있던 `S.afterStoryContinue` 핸들러 구현(다음 장 해금 토스트 + 다음 장 모달 자동 오픈, 시즌 완주 시 스토리 목록 + 완주 보너스 토스트, 12장 최종장은 스토리 목록 복귀). 시즌 완주 판정의 `STORY_SEASONS` 키 오타(`season`→`id`) 수정. 🔥 최고 난이도 첫 격파 시 보스 한정 카드가 없는 홀수 장(1·3·5·7·9·11장)도 `hardCleared` 에 기록되어 `🔥 최고 클리어` 로 표시·다음 장 해금 |
| PWA | - | `manifest.webmanifest` + `sw.js` + 아이콘 — 휴대폰 홈 화면에 추가하면 주소창 없는 전체화면(standalone) |
| ✦ 태초(PRIMORDIAL) | - | 신화 위 초희귀 최고 등급 **5종 완성**: 여신 모리안의 강림(L) · 흑룡왕 크롬 바스(D) · 황금의 영웅왕 누아자(G) · 별의 현자 엘라하(M) · 세계수의 여신 케리드웬(N) — 일반 확률표 제외, 별도 독립 추첨(기본 0.05% · 전 5속성 특화팩 0.08% · 프리미엄 0.15% · 황실 0.5%, 카드 1장당) |
| 🎨 v9 반실사 아트 | - | 카드 80장(5속성 각 16장) 전부 원작풍 반실사 TCG 일러스트로 교체 + 시즌2 보스 6명 초상화. 화풍 토글(반실사 ↔ 클래식 유화풍, 클래식은 기존 53장 + 신규는 자동 폴백) |
| 📖 스토리 12장 | - | 시즌 1 「에린의 그림자」(1~6장) · 시즌 2 「신들의 균열」(7~12장) — 초회 보상 대폭 상향 + 반복 클리어 파밍 보상 + 시즌 완주 보너스(황실 전설팩) |
| 🔥 전투 보상·연승 | - | 빠른 대전 승리 보상 2~3배(200/320/500G + 💎 + ✨), 패배 참여 보상 80G·✨15, 아레나·PvP 보상 상향, 연승 보너스(2연승 +50G · 3연승 +100G·💎5 · 5연승+ +200G·💎15) |
| ⚗️ 카드 조합소 | - | ✨ 별빛 60/180/450/1,200으로 상위 등급(희귀/영웅급/전설/신화) 확정 조합 — 미보유 우선, ✦ 태초는 조합 불가(뽑기 전용) |
| GM 탭 | `X-User-Role: owner` | 🔒 **공개 웹 빌드에는 없음** — 플레이어 역할은 항상 `member`, 프로필의 운영자(GM) 탭은 숨겨지고 `api/gm/*` 는 403 `{ok:false, error:'권한 없음'}`. 운영자(GM) 도구는 피클 앱 내부 본인 전용 미니앱(`mini-apps/mabinogi-duel`)에서만 쓴다. (v10: 관리자 잠금 해제 상태의 프로필 GM 탭에 🎁 선물 코드·링크 자동 생성기 — 골드 0~1,000,000 · 다이아/별빛 0~100,000 안전 가드) |

> 데이터는 **기기(브라우저)별**로 저장됩니다. 브라우저 데이터를 지우면 프로필·보유 카드·덱도 초기화됩니다.
> 랭킹·공유 덱·거래소·교환은 공개 MQTT 브로커의 공개 토픽(`mabinogi-duel/v1/...`)을 통해 서로 오갑니다. 민감한 개인정보는 올리지 마세요.

## 친구 대전 방법

1. 로비 → **👥 친구 대전** → **🏠 방 코드 생성** → 4자리 코드와 **초대 링크**가 표시됩니다.
2. **📋 초대 링크 복사**를 눌러 친구에게 보내면, 친구는 링크를 열기만 하면 자동으로 그 방에 입장합니다. (코드를 직접 입력해도 됩니다.)
3. 호스트가 전투를 시작하면 두 사람의 화면에서 같은 판이 턴마다 동기화됩니다.
4. 승패가 나면 레이팅(Elo, K=24)과 전적이 양쪽에 반영됩니다.

- 사용하는 공개 브로커: `demo.tbmq.io`, `mqtt.iotbhai.io`, `public.cloud.shiftr.io`, `mqtt.eclipseprojects.io`, `broker.emqx.io:8084`
- 5곳에 동시에 붙기 때문에 한두 곳이 막혀도 나머지로 연결됩니다. 네트워크가 전혀 없어도 게임 자체(AI 대전·덱·팩·도감)는 로컬 모드로 동작합니다.
- 일부 사내망/방화벽에서 WebSocket(WSS)이 차단되면 친구 대전만 연결되지 않을 수 있습니다.

## 파일 구성

```
index.html                게임 셸 (PWA 메타태그 · 스크립트 로드 순서)
manifest.webmanifest      PWA 매니페스트 (display: standalone)
sw.js                     서비스 워커 (앱 셸 오프라인 캐시, 캐시명 mabinogi-duel-v15)
.nojekyll                 GitHub Pages Jekyll 처리 생략
assets/
  css/style.css           게임 스타일 (원본 + 웹 빌드 버튼 줄바꿈 보정 + 로비 한 화면 맞춤 반응형: 390×844·375×667·728×560·840×720·1280×800)
  js/data.js … screens2.js  원본 게임 코드 (+ 부트는 screens2.js 끝에 통합 · 공개 웹 빌드용 GM 탭 잠금 — screens2.js 의 IS_WEB_BUILD 가드)
  js/web-api.js           ★ 웹 백엔드 어댑터 — fetch("api/...") 가로채기 + localStorage + MQTT
  js/web-ui.js            ★ 웹 UI 확장 — ?room= 자동 입장, ?gift= 선물 링크(MDG- 동적 코드·friend10k), GM 선물 생성기·수동 쿠폰 입력, 초대 링크 복사 UI, SW 등록
  icons/                  PWA 아이콘 (192/512/maskable/apple-touch/favicon)
  bg/, cards/             게임 이미지
vendor/mqtt.min.js        MQTT.js (WebSocket) — 타운 머지 아틀리에에서 검증된 라이브러리
server-optional/app.py    원래의 Flask+SQLite 백엔드 (참고용, GitHub Pages에서는 실행되지 않음)
```

### `api/...` 매핑 (web-api.js)

| 호출 경로 | 웹 빌드 처리 |
|---|---|
| `GET api/me`, `POST api/profile`, `GET api/rank` | `localStorage` 플레이어/랭킹 |
| `POST api/pvp/create` · `join` · `update` · `result` · `leave`, `GET api/pvp/state` | MQTT 방 토픽 `mabinogi-duel/v1/room/{CODE}/meta|state|result|evt` |
| `GET api/decks`, `POST api/decks/share` | 로컬 + MQTT `hub/decks/{id}` (retained) |
| `GET api/shop`, `api/shop/mine`, `POST api/shop/list|buy|cancel` | 로컬 + NPC 시드 + MQTT `hub/market/{id}` (retained) |
| `GET api/trades`, `POST api/trades/create|respond` | 로컬 + MQTT `hub/trade/{id}` (retained) |
| `GET api/gm/stats` | 🔒 공개 웹 빌드에서는 항상 `403 {ok:false, error:'권한 없음'}` (일반 플레이어 차단) |
| `api/load` | 기능 목록·카드 기준가 |

브라우저 콘솔에서 `window.MDWeb` 로 어댑터 상태(허브 연결, 방 상태)를 확인할 수 있습니다.

## GitHub Pages 배포

1. 이 폴더를 저장소 `chohorn1/mabinogi-duel` 의 `main` 브랜치 루트에 푸시
   ```bash
   git remote add origin https://github.com/chohorn1/mabinogi-duel.git   # 새 저장소를 만든 뒤
   git push -u origin main
   ```
2. GitHub 저장소 → **Settings → Pages → Build and deployment**: Source `Deploy from a branch`, Branch `main` / `/ (root)` 저장
3. 1~2분 뒤 https://chohorn1.github.io/mabinogi-duel/ 접속 확인

### 수정 후 다시 배포할 때

- 원본 `mini-apps/mabinogi-duel` 을 고쳤다면 `index.html`, `assets/`, `style.css` 를 이 저장소로 다시 복사하되 **`assets/js/web-api.js`, `assets/js/web-ui.js`, `vendor/`, `manifest.webmanifest`, `sw.js`, `.nojekyll` 는 유지**하세요.
- `index.html` 의 스크립트 순서를 지켜 주세요: `data.js → engine.js → fx.js → vendor/mqtt.min.js → web-api.js → core.js → dom.js → packs.js → battle.js → screens.js → screens2.js → web-ui.js`
- 파일을 바꿨다면 `sw.js` 의 `CACHE` 버전을 올려(현재 `mabinogi-duel-v15`) 방문자 캐시를 갱신하세요.

## PWA (홈 화면에 추가)

- **갤럭시 폴드8 / 안드로이드 Chrome**: 주소창 메뉴 → "앱 설치" 또는 "홈 화면에 추가"
- **iPhone Safari**: 공유 → "홈 화면에 추가"
- 추가하면 주소창 없이 전체화면(standalone)으로 열리고, 한 번 열어 둔 뒤에는 오프라인에서도 앱 셸이 뜹니다.
