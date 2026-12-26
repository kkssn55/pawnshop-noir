# 다이아몬드 분기 구조 · Diamond Branching & Four Endings

《사기꾼의 저울 · 전당포의 밤》는 세 명의 손님이 순차로 방문하며 **공통 도입 → 손님별 감정·협상 분기(벌어짐) → 다음 손님 입장 시 골목 소문·신뢰·제보가 반영된 합류(모임) → 재분기 → 자정 저울 심판과 4개 결말**로 이어지는 2단 다이아몬드 구조를 따릅니다. 모든 판정 로직은 [`src/game/session.js`](../src/game/session.js)와 [`src/game/cases.js`](../src/game/cases.js)에 구현되어 있으며 [`tests/diamond.test.mjs`](../tests/diamond.test.mjs)가 코드와 이 문서의 일치를 자동 검증합니다.

## 게임에서 분기 찾기

감정 단계에서 UV 흔적을 직접 찾아야 **진실 추궁**이 열립니다. 조명을 켜거나 일반 단서를 살피는 것만으로는 부족합니다. 물리 검사와 반박은 별도 판정입니다. UV 수치는 손님당 한 번씩 최대 3까지 오릅니다. 감정 결정 창에서 추궁하면 해당 물건의 흔적과 앞선 거래에 따라 손님의 증언을 볼 수 있습니다. 질문을 다시 읽어도 감정료나 평판은 바뀌지 않습니다. 시간이 끝나 최후통첩을 받으면 추궁이나 추가 협상을 할 수 없습니다.

[분기표](../src/ui/route-chart.js)의 22개 칸은 세 번의 거래, 저울 결과, 최종 결말을 보여 줍니다. 민트색은 선택한 회차, 금색은 다른 회차에서 이미 지난 경로입니다. 회색 자물쇠를 누르면 아직 보지 못한 결말의 제목을 숨긴 채 조건을 알려 줍니다.

장부의 성향 값은 정직한 거래 횟수에서 매정한 거래 횟수를 뺀 값입니다. 양수는 양심, 음수는 탐욕, 0은 중립으로 표시합니다. 과거 기록에 선택 정보가 빠졌다면 성향을 표시하지 않습니다. 평판과 자금은 별도로 계산합니다.

![비토가 증언하고 장부 압박이 열린 감정 결정 화면](diamond-uv.jpg)

## 전체 분기 플로우차트 (Mermaid)

```mermaid
flowchart TD
  Start["공통 도입 (Opening)\n초기 자금 $1,200 · 평판 2/5 · 자정 빚 $1,500"] --> V1["1단계 손님: 루카 (말단 조직원)\n품목: 회중시계 / 황동 라이터 / 카메라 (단서 4개 + 자석·시약)"]

  V1 -->|"buy: 원가 매입 ($360→$280, 평판 0)"| L_H["루카 태도: 정직 (honest)"]
  V1 -->|"cut: 하자 감가 ($160~210→$280, 평판 +1, 반박 필요)"| L_H
  V1 -->|"refuse: 거래 거절 ($0, 평판 -1)"| L_R["루카 태도: 매정 (ruthless)"]
  V1 -->|"bluff: 허세 후려치기 ($30→$310, 적발 시 평판 -2·적대도 +1)"| L_R

  L_H --> M1["1차 합류 → 2단계 손님: 마라 (밀수꾼)\n품목: 보석함 / 단검 / 향수병 (단서 5개 + 자석·시약)\n합류 반영: 우호·경계 입장 대사(echo), 감정 시간 68s/52s, 허세 확률, 전용 선택지 tip 해금"]
  L_R --> M1

  M1 -->|"refuse: 위조품 신고 (반박 시 +$100, 평판 +1)"| M_H["마라 태도: 정직 (honest)"]
  M1 -->|"tip: 신고 포상금 대신 제보 확보 (저울 빈틈 +1.5초, 평판 +1, informant=true)\n[루카 honest + 마라 UV 흔적 + 반박 증명 시 해금]"| M_TIP["마라 태도: 정직 (honest) + 비토 제보 단서 선확보"]
  M1 -->|"buy: 원가 매입 ($540→$0, 평판 -2)"| M_N["마라 태도: 중립 (neutral)"]
  M1 -->|"cut: 고철값 매입 ($60~140→$95, 평판 -1) / bluff: 후려치기"| M_R["마라 태도: 매정 (ruthless)"]

  M_H --> M2["2차 합류 → 3단계 손님: 비토 (마피아 간부)\n품목: 성배 / 인장 반지 / 야회 가면 (단서 6개 + 자석·시약)\n합류 반영: 3갈래 소문 대사(정직2/혼합/매정2), 감정 시간 68s/60s/52s,\ninformant 제보 시 사건 목격 단서(witness) 자동 확보,\n우군 증언 수당(+$60×allies), 악명 입막음 할증(+$120), 전용 선택지 expose 해금"]
  M_TIP --> M2
  M_N --> M2
  M_R --> M2

  M2 -->|"confront: 증거로 정면 반박 ($150 + $60×allies, proof·평판≥3)"| V_H["비토 태도: 정직 (honest)"]
  M2 -->|"expose: 두 증인과 물증으로 장부 압박 ($210 + $120 = $330, 평판 +1)\n[정직 2회 + 비토 UV 흔적 + 반박 증명 + 평판≥3 해금]"| V_H
  M2 -->|"blind: 눈감고 인수 (지불 price + 악명 할증 $120, 평판 -2)"| V_HOOK["조직 연루 (blind / contract / 적대도)"]
  M2 -->|"contract: 비토의 계약 서명 (부족 빚 $1,500 차액 대납, 평판 -1)"| V_HOOK
  M2 -->|"bluff: 허세 후려치기 ($125→$750, 적발 시 적대도 +1·적발 +1)"| V_BLUFF["허세 판정 (성공 / 적발)"]

  V_H --> Scale["최종 합류: 자정 정산 (-$1,500) 및 황동 저울 비밀 거래\n결과: won (3회 성사) / timeout (마감) / left (거절·도중 정산) / caught (주인에게 적발)"]
  V_HOOK --> Scale
  V_BLUFF --> Scale

  Scale -->|"cash < $1,500 또는 무증거 고발\n또는 exposed ≥ 2 또는 저울 caught"| E3["결말 III · 붉은 낙인 (Marked)"]
  Scale -->|"빚 청산 & (contract / blind / hostility ≥ 1 / 무보수 고발)\n& 저울 ≠ caught"| E2["결말 II · 보스의 거래 (On the Hook)"]
  Scale -->|"clean 정산 & 정직 3회 (honesty=3) & exposed=0\n& (전 단서 15개 또는 각 손님 UV·반박 + 제보 + 장부 압박) & 저울 won"| E4["결말 IV · 진실의 장부 (The True Ledger)"]
  Scale -->|"clean 정산 & 저울 ≠ caught\n& 진실의 장부 요건 미달"| E1["결말 I · 빚 청산 성공 (Clean Exit)"]
```

## 손님 3명 · 선택지 · 누적 플래그 설계

기존 [`Session`](../src/game/session.js) 상태(`cash`, `rep`, `exposed`, `hostility`, `found`, `witness`, `history`)를 그대로 재사용하고, 완료된 거래 이력(`history`)으로부터 태도와 합류 효과를 파생합니다.

| 순서 · 손님 | 감정 물건 (단서 수) | 선택지 ID · 내용 | 태도 (`stances`) | 다음 합류 지점에 미치는 실제 영향 |
| --- | --- | --- | --- | --- |
| **1 · 루카**<br>말단 조직원 | `watch` 회중시계 (4)<br>`lighter` 라이터 (4)<br>`camera` 카메라 (4) | `buy` 처음 부른 값 매입<br>`cut` 하자 지적 후 감가 *(반박 필요)*<br>`refuse` 거래 거절<br>`bluff` 진품을 가짜로 몰기 *(진품 확인 필요)* | `buy`/`cut` → `honest`<br>`refuse`/`bluff` → `ruthless` | **마라 입장 대사(`echo`)** 분기, **감정 시간** `68s`(`+8s`) vs `52s`(`-8s`), **마라 전용 선택지 `tip` 해금**, 허세 확률(`rep`/`hostility`) 변동 |
| **2 · 마라**<br>밀수꾼 | `jewel_box` 보석함 (5)<br>`dagger` 단검 (5)<br>`perfume` 향수병 (5) | `refuse` 위조품 거절 *(반박 시 +$100)*<br>`tip` **신고 대신 제보 받기** *(포상금 $100 포기, 저울 빈틈 +1.5초, 루카 `honest`+마라 UV 발견+반박 시 해금)*<br>`buy` 원가 매입 *(회수 $0, 평판 −2)*<br>`cut` 고철값 매입 *(반박 필요)*<br>`bluff` 진품 부품 후려치기 | `refuse`/`tip` → `honest`<br>`buy` → `neutral`<br>`cut`/`bluff` → `ruthless` | **비토 입장 대사 3갈래**(`honest` 2회 / `mixed` / `ruthless` 2회), **감정 시간** `68s`/`60s`/`52s`, `tip` 선택 시 **비토 사건 목격 단서(`witness`) 자동 선확보(`informant`)**, **우군 증언 수당** `+$60×allies`, `ruthless` 2회 시 **비토 인수 가격 `+$120` 할증**, `honest` 2회 시 **비토 전용 선택지 `expose`의 선행 조건 충족** |
| **3 · 비토**<br>마피아 간부 | `chalice` 성배 (6)<br>`ring` 인장 반지 (6)<br>`mask` 야회 가면 (6) | `confront` 증거로 정면 반박 *($150 + $60×allies)*<br>`expose` **두 증인과 물증으로 장부 압박** *($210 + $120 = $330, 정직 2회+비토 UV 발견+반박+평판≥3 해금)*<br>`blind` 눈감고 인수 *(price + 악명 할증 $120)*<br>`contract` 비토의 계약 서명 *(부족 빚 대납)*<br>`bluff` 진품을 가짜로 몰기 | `confront`/`expose` → `honest`<br>`blind`/`contract`/`bluff` → `ruthless` | 자정 정산(`settlement`: `marked` / `hook` / `clean`) 확정 후 `$1,500` 빚 차감 및 황동 저울 비밀 거래(`secret`)로 진입 |

## 엔딩 4개와 도달 조건 표

자정 정산(`settle`)과 황동 저울 거래(`leaveSecret`)가 끝나면 아래 우선순위(위에서 아래 순서로 상호 배타 판정)로 4개 결말 중 하나가 확정됩니다. 모든 결말 화면에는 `다시하기`(`data-action="restart"`) 버튼이 제공되어 완주 기록을 남긴 채 새 판을 시작할 수 있습니다.

| 우선순위 | 결말 ID · 번호 | 제목 (한국어 / English) | 정확한 도달 조건 | 대표 도달 경로 |
| :---: | --- | --- | --- | --- |
| 1 | `marked` · **결말 III** | **붉은 낙인** / *Marked* | 정산 전 보유 자금 `< $1,500` **또는** 반박 증거 없이(`!proof`) 비토 고발(`confront`/`expose`) **또는** 허세 적발 `exposed ≥ 2` **또는** 황동 저울 거래 현행범 적발(`scaleResult === 'caught'`) | 단서 없이 `refuse → refuse → blind`, 또는 저울 거래 `caught` |
| 2 | `hook` · **결말 II** | **보스의 거래** / *On the Hook* | `marked`가 아니면서: 비토와 계약(`contract`) **또는** 눈감고 인수(`blind`) **또는** 보스 적대도 `hostility ≥ 1` **또는** 평판 미달(`rep < 3`)·시간 초과(`rushed`)로 보상 없는 고발(`!quote.income`) | `buy → refuse → contract` (모자란 빚 대납) 또는 허세 1회 적발 후 빚 상환 |
| 3 | `ledger` · **결말 IV** | **진실의 장부** / *The True Ledger* | `settlement === 'clean'`이면서 **세 손님 모두 정직한 거래(`honesty === 3`)** + **허세 적발 0회(`exposed === 0`)** + **전 단서 15개(`cluesComplete`) 또는 각 손님 UV·반박 1회 이상 + 제보와 장부 압박(`linkedCase`)** + **황동 저울 승리(`scaleResult === 'won'`)** | 각 손님 UV 및 반박 후 `cut → tip → expose → won` |
| 4 | `clean` · **결말 I** | **빚 청산 성공** / *Clean Exit* | `marked`·`hook` 없이 자력으로 `$1,500` 이상을 벌어 정산(`settlement === 'clean'`, `scaleResult !== 'caught'`)했으나 `ledger`의 완전 진실 요건(정직 3회·사건 연결 또는 전 단서 수집·저울 승리) 중 하나 이상이 빠진 경우 | 정직 경로에서 일부 단서 미수집 또는 저울 거래 거절(`left`)/시간 초과(`timeout`), 혹은 적발 없는 허세 성공 경로 |

## 저장 및 복원 호환성

- 각 거래 영수증을 받거나 다음 손님으로 넘어갈 때 `localStorage['pawnshop.save']`에 `{ v: 1, lots, index, cash, rep, exposed, hostility, history }` JSON을 기록합니다.
- 새로고침 후 타이틀 화면에서 **이어서 앉기**(현재 손님 번호·자금·평판 표시) 또는 **처음부터**를 선택할 수 있으며, 복원된 `history`로부터 `stances`·`goodwill`·`informant`·`echo`·해금 선택지가 동일하게 재계산됩니다.
- 버전 필드(`v`)나 `history`가 없는 구버전 세이브는 안전한 중립 기본값(`cash = $1,200`, `rep = 2`, `exposed = 0`, `hostility = 0`, 중립 이력)으로 복원하고, 손상되었거나 품목 구성이 다른 데이터는 무시하고 1단계부터 새로 시작합니다.
- 비토의 영수증에는 빚을 차감한 잔액과 `drawer`가 들어갑니다. 새로고침하면 저울 시작 전으로 복원합니다. 저울에서 결과를 받아들이거나 거래를 거절하면 영상 재생 직전에 [RouteBook](../src/game/routes.js)이 `pawnshop.routes`에 다섯 가지 선택 ID를 한 줄로 저장합니다. 완주한 회차의 진행 기록은 지웁니다. 저울 진행 중에 창을 닫으면 저울 첫 거래부터 다시 시작하며 빚을 두 번 빼지 않습니다.
- 저울 연습을 해도 진행 중인 본편을 덮어쓰지 않습니다. 저울 재도전, 결말 영상 다시 보기, 언어 변경도 새 회차로 세지 않습니다. 회차는 브라우저별로 관리합니다. 저장을 차단한 브라우저에서는 현재 페이지 안에서만 유지됩니다.

## 재현 검사

```sh
npm test
npm run test:routes
node tests/routes-storage.mjs
npm run test:contest
BROWSER=webkit PHONE=1 npm run test:contest
RUNS=diamond ROUTES=1 KEYBOARD=1 node tests/browser.mjs
RUNS=diamond ROUTES=1 NO_BONUS=1 node tests/browser.mjs
RUNS=clean,ledger node tests/dailies.mjs
```

Playwright 브라우저 설치가 필요합니다. 출품 검사에서는 네 결말을 모두 엽니다. 추가 브라우저 플레이로 루카 감가 → 마라 제보 → 비토 장부 압박 경로에서 각각 저울 승리와 거절을 확인합니다. 마지막 명령은 두 새벽 장면의 3D 모델과 영수증, 카메라 동작을 검사합니다. 전용 포스터는 `ledger-1.jpg`를 1280×720으로 렌더링한 파일입니다.
