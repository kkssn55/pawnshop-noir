# Pawnshop Noir: Chapter Zero

> 밤 10시 10분에 멈춘 시계. 금고에서 사라진 성배. 자정까지 찾아올 손님은 셋이다.

Tripothon S1.5 Game Jam을 위해 만든 1인칭 전당포 감정 게임입니다. 고양이 손님들의 말을 듣고 물건을 돌려 단서를 모으세요. 가격과 증거를 어떻게 다루느냐에 따라 자금과 평판, 마지막 결말이 달라집니다.

**본편 3~5분 · 엔딩 3종 · 비밀 거래 60초 · 한국어 / English**

![루카가 금빛 회중시계를 내민 전당포 카운터](docs/counter.jpg)

## 바로 플레이

- **배포 ZIP**을 받았다면 폴더 전체를 풀고 최상위 `index.html`을 여세요. 브라우저에 ZIP 자체를 끌어다 놓으면 실행되지 않습니다.
- **소스 저장소**에도 실행용 번들이 들어 있습니다. `index.html`을 바로 열거나 저장소 루트에서 아래 명령을 실행한 후 [localhost:3000](http://localhost:3000/)에 접속하세요. 서버에는 Node.js만 필요합니다.

```sh
node tools/serve.mjs
```

WebGL 2가 활성화된 최신 브라우저를 권장합니다. 첫 클릭, 터치 또는 키 입력 후에 빗소리와 효과음이 시작됩니다. 우측 상단의 스피커로 음소거하고 톱니바퀴에서 언어를 바꾸거나 다시 시작할 수 있습니다. 진행 상황은 새로고침하면 초기화됩니다.

**English** — Extract the ZIP and open `index.html` in a WebGL 2 browser. Select **⚙ → English → Resume**. Drag an item to rotate it, switch to UV and select the glowing clues. Use a notebook entry for help. After the third deal, choose **Secret deal** to unlock a one-minute challenge.

## 조작과 거래

| 동작 | 마우스 · 터치 | 키보드 |
| --- | --- | --- |
| 물건 살펴보기 | 가로로 360° 회전, 위아래로 기울이기 | 방향키 |
| 확대 · 축소 | 휠, 두 손가락 핀치, 확대 버튼 | `+` / `-` |
| 뒷면 · 초기 시점 | 뒤집기 또는 더블 탭, 회전 아이콘으로 초기화 | `F` / `R` |
| 스탠드 · UV | 하단의 조명 버튼 | `1` / `2` 또는 `U` |
| 조사 · 선택 | 빛나는 지점 또는 수첩 항목 누르기 | `Tab`으로 이동 후 `Enter` |
| 설정 · 일시 정지 | 우측 상단 톱니바퀴 | `Esc` |

1. **루카의 금빛 회중시계**를 뒤집어 뒷판을 조사하세요. UV로 일련번호까지 확인한 다음 수리비를 근거로 흥정할 수 있습니다.
2. **마라의 골동품 보석함**은 앞면, 뚜껑, 뒷면에 단서가 있습니다. 위조품을 거절하거나 위험을 감수하고 고철값에 살 수 있습니다.
3. **비토의 성배**를 조사하면 증거로 반박할지, 값을 지불할지 결정할 수 있습니다. 감정 결정 창에서 현재 잔액과 평판을 확인하세요.

손님에게 추가 질문을 하면 단서가 어떻게 이어지는지 들을 수 있습니다. 놓친 단서는 **감정 수첩 → 해당 항목 → 그쪽으로 돌리기**로 올바른 면과 조명을 찾은 뒤 물건 위에서 직접 눌러 기록하세요. 발견한 단서는 수첩에서 다시 읽을 수 있습니다.

<details>
<summary>엔딩 분기와 정산 규칙 보기 · 스포일러</summary>

시작 자금은 1,200달러, 평판은 별 2개입니다. 매입가는 즉시 차감되고 평판은 0~5개 사이로 유지됩니다.

| 거래 | 선택과 평판 변화 |
| --- | --- |
| 회중시계 | 요구가 360달러 유지 · 감가 160달러 +1 · 거절 −1 |
| 보석함 | 요구가 540달러 −2 · 고철값 60달러 −1 · 거절 +1 |
| 성배 | 증거로 정면 반박 0달러 · 눈감고 인수 1,100달러 |

- **조직의 신뢰**는 평판이 별 3개 이상일 때 증거로 반박하면 얻습니다.
- **배신자 낙인**은 평판이 부족한 채 반박하거나 성배를 인수한 뒤 자금이 남았을 때 받습니다.
- **파산**은 비토에게 대금을 지불한 후 자금이 0 이하가 되면 발생합니다.

</details>

## 비밀 거래

세 번째 손님과 정산하고 **결말 확인 → 비밀 거래**를 선택하세요. 어느 엔딩에서도 입장할 수 있습니다. 안내 화면의 **비밀 거래 시작**을 눌러야 제한 시간이 흐릅니다.

![주머니와 황동 추로 균형을 맞추는 밀수꾼의 천칭](docs/after-hours.jpg)

왼쪽 주머니의 무게는 매번 바뀝니다. 오른쪽 접시에 **1, 2, 5, 10g** 추를 올리고 기울기를 살피세요. `1`~`4` 키로 추를 추가하고 `Backspace`로 마지막 추를 뺄 수 있습니다. 60초 안에 세 차례 각각 1.2초간 수평을 유지하면 **Scales of the Swindler — Coming to Steam** 배너가 열립니다. 설정 창을 열거나 탭을 숨기면 시간이 멈춥니다. 실패 후 본편을 다시 플레이할 필요 없이 재도전할 수 있습니다.

## Tripo GLB 교체

기본 배포본은 모든 고양이와 감정품, 천칭을 Three.js로 생성합니다. 교체할 파일만 아래 경로에 넣고 **HTTP로 실행한 게임을 새로고침**하세요. 각 손님이 등장할 때 해당 슬롯을 자동으로 읽습니다. 파일이 없거나 로드에 실패하면 해당 슬롯은 기본 모델을 유지합니다. 이미 생성한 단서와 거래 결과는 모델 교체 때도 유지됩니다.

| 저장소 루트 기준 파일명 | 대상 | 선택 사항인 노드 |
| --- | --- | --- |
| `assets/models/cat_1.glb` | 루카 · 말단 조직원 | — |
| `assets/models/cat_2.glb` | 마라 · 밀수꾼 | — |
| `assets/models/cat_3.glb` | 비토 · 마피아 간부 | — |
| `assets/models/item_1.glb` | 회중시계 | `clue_crack`, `clue_serial` |
| `assets/models/item_2.glb` | 보석함 | `clue_lock`, `clue_crest`, `clue_stolen` |
| `assets/models/item_3.glb` | 성배 | `clue_vault`, `clue_blood`, `clue_time` |
| `assets/models/scale.glb` | 비밀 거래의 천칭 | `Beam`, `Pan_L`, `Pan_R`, `CargoAnchor`, `WeightAnchor` |

- **파일 형식**은 텍스처와 버퍼를 내부에 넣은 glTF 2.0 바이너리입니다. `+Y`가 위, `+Z`가 플레이어를 향하도록 내보내세요. 크기와 중심은 자동 조정합니다. Draco와 Meshopt 메시 압축을 지원합니다. 외부 리소스가 필요하거나 KTX2/BasisU를 필수로 쓰는 모델은 일반 PNG/JPEG 텍스처를 포함한 GLB로 다시 내보내세요.
- **고양이**는 카운터 뒤에 서 있는 상반신 기준으로 맞춥니다. 모자와 앞발을 포함한 포즈로 내보내세요.
- **단서**는 교체한 물건의 표면으로 레이를 쏘아 배치합니다. 위치를 직접 맞추려면 위 표의 이름으로 빈 노드를 만들고 해당 표면 바로 바깥에 두세요. 노드의 로컬 `+Z`를 표면의 바깥 방향으로 맞추세요.
- **천칭**은 `Beam`의 원점을 저울대의 회전축에 맞추고, 그 아래에 `Pan_L`과 `Pan_R`을 양 끝의 매다는 점 기준으로 배치하세요. 각 접시 바닥 중앙에 `CargoAnchor`와 `WeightAnchor`를 두면 주머니와 추가 그 위치에 놓입니다. 이름이 없는 단일 메시도 기울기와 숫자로 플레이할 수 있습니다. 자동 탐색으로 접시가 잡히지 않으면 두 위치 노드를 지정하세요.
- **직접 파일로 열 때**는 브라우저가 `file://` 경로의 GLB 읽기를 제한합니다. 새 모델을 넣었다면 아래 기본 ZIP을 다시 만들고 풀어서 여세요. 배포용 ZIP에는 오프라인 로딩을 위해 GLB의 사본이 `assets/offline-models.js`에 포함됩니다.

## 빌드와 ZIP 패키징

소스를 수정했다면 Node.js 20 이상과 Python 3.9 이상을 준비하고 저장소 루트에서 실행하세요.

```sh
npm ci
npm run package
```

`npm run package`는 `src/main.js`와 Three.js, 디코더를 `assets/game.min.js`로 묶은 다음 **`dist/Pawnshop-Noir-Chapter-Zero.zip`**을 만듭니다. 코드를 수정한 뒤 번들만 갱신하려면 `npm run build`를 실행하세요.

기존 번들을 그대로 쓸 때는 Python 표준 라이브러리만으로도 패키징할 수 있습니다. 두 명령 모두 같은 경로에 ZIP을 씁니다.

```sh
# 직접 열기와 HTTP 배포를 모두 지원
python3 tools/package.py

# HTTP 배포 전용. 대용량 모델의 오프라인 사본 생략
python3 tools/package.py --http-only
```

게임잼의 HTML 게임 업로드에는 ZIP 자체를 사용합니다. ZIP 안의 `index.html`은 최상위에 있고, 모든 실행 리소스는 상대 경로로 연결됩니다. 일반 정적 호스팅에는 압축을 푼 내용을 같은 폴더 구조로 올리세요. 플레이 중 CDN이나 API 키가 필요하지 않습니다.

## 검증

`npm ci` 후 아래 명령을 사용하세요. Playwright가 지원하는 브라우저와 WebGL 2가 필요합니다.

```sh
npm test
npx playwright install chromium
npm run test:browser
```

- 단위 테스트는 18개 거래 조합, UV 조건, 중복 정산 방지, 저울 물리와 제한 시간, 교체 모델의 접시 동작을 검사합니다.
- 브라우저 테스트는 기본적으로 PC, 터치 에뮬레이션, 일곱 GLB 슬롯 교체 경로를 실행합니다. 서로 다른 엔딩에서 비밀 거래, 티저, 재시작까지 검사하고 콘솔 오류와 예외가 있으면 실패합니다. 스크린샷과 `results.json`은 `test-results/<엔진>/`에 생성됩니다. 테스트용 GLB는 실행 중 생성하며 배포 ZIP에는 들어가지 않습니다.
- 아래 실행 예시는 POSIX 셸 기준입니다. 브라우저를 바꿀 때는 해당 Playwright 엔진을 먼저 설치하세요.

```sh
# 60초를 실제로 기다린 뒤 실패, 재도전, 성공 확인
RUNS=mobile REAL_TIMEOUT=1 npm run test:browser

# 손님에게 모두 질문하고 읽는 시간을 넣은 본편
RUNS=desktop PACED=1 npm run test:browser

# 404, HTML 응답, 손상된 파일에서 기본 모델로 완주
RUNS=fallback npm run test:browser

# 풀어 둔 ZIP을 오프라인으로 검사
BROWSER=webkit RUNS=mobile GAME_URL=file:///absolute/path/index.html npm run test:browser
```

## 구성과 크레딧

- `src/game/`에 시나리오, 상태 전이, 입력, 천칭 규칙이 있습니다. `src/scene/`은 Three.js 장면, 절차적 모델, GLB 로더를 담당합니다. `src/ui/`와 `style.css`가 화면을 구성하고 `src/sound.js`가 Web Audio로 소리를 합성합니다.
- 골목과 실내 배경 `assets/rainy-district.png`는 이 프로젝트용으로 AI 이미지 생성 도구를 사용해 제작했습니다. 손님, 카운터, 스탠드, 감정품, 천칭과 단서의 입체 표현은 코드로 구현했습니다.
- [Three.js](assets/Three-LICENSE.txt)와 [meshoptimizer](assets/Meshoptimizer-LICENSE.txt)는 MIT, [Draco](assets/Draco-LICENSE.txt)는 Apache 2.0 라이선스를 따릅니다. [Cinzel](assets/fonts/Cinzel-OFL.txt), [Noto Sans KR](assets/fonts/NotoSansKR-OFL.txt), [Noto Serif KR](assets/fonts/NotoSerifKR-OFL.txt)은 SIL Open Font License 1.1로 제공되며 해당 라이선스를 ZIP에 포함합니다.
