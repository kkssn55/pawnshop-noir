# Chapter Zero v3.0 검증 기록

v2.1 기준점은 [e083bec](https://github.com/kkssn55/pawnshop-noir/commit/e083bec92019be4a48ebb0f6846c44acb9508bb6)입니다. [c3a5d93](https://github.com/kkssn55/pawnshop-noir/commit/c3a5d9304b3cad0f75e275322dad346cf5f59697)의 엔딩과 티저 파일 8개를 그대로 사용했습니다. [v3 감정·협상 구현](https://github.com/kkssn55/pawnshop-noir/commit/2d74b3a65acd26e3bcc6e5b3ac91b68bca33b2b9) 위에 [영상과 패키징 변경](https://github.com/kkssn55/pawnshop-noir/commit/8fd7d0a46851d7690add52649f0039845e53a9af)을 적용한 빌드입니다. [v2.1 당시 기록](https://github.com/kkssn55/pawnshop-noir/blob/e083bec92019be4a48ebb0f6846c44acb9508bb6/docs/QA.md)도 확인할 수 있습니다.

## v3.0.2 첫 방문 안내와 가로 화면

- [화면 검사](../tests/display.mjs)로 iPhone과 Android의 일반 브라우저 및 홈 화면 실행을 Chromium에서 모의했습니다. 기존 회전 애니메이션을 본 사용자도 새 안내를 한 번 볼 수 있으며, 홈 화면에서 실행하면 설치 설명을 생략합니다. 가로 전환 후 다시 열면 안내가 사라진 상태를 유지합니다.
- 320×568, 394×652, 440×360, 844×390, 390×844에서 제목, 안내와 주요 버튼이 화면 안에 있고 누를 수 있는지 확인했습니다. 전체 화면 진입 후 방향 잠금만 거부되는 경우에도 한 번에 가로로 전환됩니다.
- PC에서 800×1080, 1280×720, 768×768로 바꿀 때 가로 화면이 중앙에 유지됩니다. [입력 검사](../tests/controls.mjs)로 닫기와 새로고침, 화면 전환 후 드래그와 확대도 확인했습니다.
- [서버 검사](../tests/media.test.mjs)와 [ZIP 검사](../tests/archives.py)로 매니페스트와 아이콘 3개가 제공되는지 확인했습니다. iPhone 실기와 Safari 설치 과정은 이번 검사에 포함하지 않았습니다.

## v3.0.0 플레이 시간

웹 ZIP을 별도 폴더에 풀고 로컬 HTTP에서 실행했습니다. 오프닝을 읽기 시작한 시점부터 비토의 마지막 대사를 넘기는 시점까지를 본편으로 쟀습니다. 이후 **저울 전환 영상 → 주인과의 대화 → 비밀 거래 한 판(세 주머니) → Steam 예고 → 엔딩 영상 → 결산 카드 읽기**를 포함했습니다. 영상 두 편은 각각 약 15초로 끝까지 재생했습니다.

| 환경 | 언어 | 본편 | 전체 | 결말 | 콘솔 오류 / 처리되지 않은 예외 |
| --- | --- | ---: | ---: | --- | --- |
| Chromium 1280×720 | 영어 | 6분 51초 | 8분 20초 | 빚 청산 성공 | 0 / 0 |
| WebKit 390×844 | 한국어 | 7분 47초 | 9분 26초 | 붉은 낙인 | 0 / 0 |
| WebKit 390×844 | 한국어 · 전수 조사 | 11분 48초 | 13분 29초 | 붉은 낙인 | 0 / 0 |

Playwright로 경로마다 한 번씩 완주 시간을 재고 게임 시계는 실제 속도로 두었습니다. 영어는 분당 230단어, 한국어는 공백 포함 분당 560자로 화면에 나온 문구 길이에 맞춰 읽는 시간을 반영했습니다. 대표 경로의 읽기 시간은 각각 408.5초, 468.0초였습니다. 물증을 향하도록 단축키로 회전하고, 위치마다 1.28초씩 살펴본 뒤 마우스나 터치로 선택했습니다. 이 수치는 사람을 대상으로 한 평균이 아닙니다.

- 대표 두 경로에서는 회중시계, 보석함, 성배에서 각각 일반 단서 1개와 UV 단서 1개를 찾아 추가 증언을 듣고, 물리 검사에 성공한 뒤 거짓말 하나를 반박했습니다. 회차당 총 9개 단서를 기록했습니다. 결말을 나눠 살펴보려고 영어 경로에서는 감가 매입·위조품 거절·정면 반박을, 한국어 경로에서는 두 번의 원가 매입과 비토의 물건 인수를 골랐습니다.
- 전수 조사에서는 같은 물건에서 일반·UV 단서 15개와 검사 결과 6개를 얻었습니다. 각 손님의 세 진술을 모두 반박해 총 9번 가격을 내렸습니다. 각 단서를 발견한 뒤 추가 질문을 했고, 증거 카드는 모두 읽었습니다. 읽기 시간은 670초였습니다. 반복되는 도구 안내는 처음에만 읽었고, 선택이 배타적인 대사는 하나만 골랐습니다.
- 곧바로 협상을 선택하거나 영상을 넘기면 단축됩니다. 세 브라우저가 CPU를 함께 쓴 영상 연결 직후의 영어 시험은 10분 30초였습니다. 표의 기록은 최종 ZIP에서 다른 브라우저 검사와 겹치지 않게 측정했습니다. 15분은 분량 기준입니다. 플레이어가 대화를 천천히 읽거나 저울을 재시도하면 더 오래 걸릴 수 있습니다.

## 영상과 전환

기기별로 시나리오 6개씩, 영상 전환은 합계 24번 실행했습니다. 비토의 마지막 대사 전에는 영상과 포스터를 요청하지 않았습니다. 한 회차에서 요청한 영상과 포스터는 저울 티저와 해당 결말의 두 쌍이었습니다. [영상 테스트](../tests/movies.mjs)는 실제 화면에서 거래를 선택하고 영상의 URL, 해상도, 전환 횟수, 조작 영역, 재시작을 확인합니다.

| 조건 | Chromium 1280×720 | WebKit 390×844 |
| --- | --- | --- |
| `teaser-scales` 종료 → 주인과 천칭 | 통과 | 통과 |
| `ending-clean-exit` 종료 → 빚 청산 성공 | 통과 | 통과 |
| `ending-on-the-hook` 종료 → 보스의 거래 | 통과 | 통과 |
| `ending-marked` 종료 → 붉은 낙인 | 통과 | 통과 |
| 소리 켜기·끄기, 기존 음소거 유지, 건너뛰기 | 통과 | 통과 |
| 소리가 있는 첫 재생 요청 거부 → 무음 재시도 → 직접 켜기 | 통과 | 통과 |
| 응답 멈춤, 손상된 동영상 → 해당 포스터 → 자동 진행 | 통과 | 통과 |
| 탭 숨김·복귀 시 일시 정지와 재개, 재생 중 정지 시 대체 포스터 | 통과 | 통과 |
| 동영상과 포스터 모두 손상 → 결산으로 바로 진행 | 통과 | 통과 |

세로에서 390×219.375 CSS px의 영상이 중앙에 놓입니다. 남는 영역은 검은색이고 우상단 소리 버튼과 우하단 건너뛰기 버튼은 각각 최소 44px 높이입니다. 가로에서는 1280×720 전체를 사용합니다. 소리 정책 거부는 테스트 페이지에서 최초의 소리 재생 한 번만 거부해 재현했습니다. 통신 지연은 MP4 응답을 보류하고, 디코딩 오류는 잘린 데이터를 반환해 재현했습니다. 지연 시 약 4.5초 후 포스터가 나오고 약 2초 뒤 계속됩니다. 재생할 수 없는 파일은 바로 포스터로 넘어갑니다. 이어서 포스터까지 손상시킨 시험에서는 결산까지 2초를 기다리지 않고 다음 화면으로 전환했습니다. 탭 이동은 `visibilitychange`와 숨김 속성으로, 재생 중 정지는 JS로 현재 영상을 일시 정지해 재현했습니다.

| 재생 요청부터 전환을 시작할 때까지 | Chromium | WebKit |
| --- | ---: | ---: |
| 티저 전체 재생 | 15.23초 | 15.33초 |
| Clean Exit 전체 재생 | 15.23초 | 15.15초 |
| On the Hook 전체 재생 | 15.22초 | 16.10초 |
| Marked 전체 재생 | 15.20초 | 15.20초 |
| 응답 없는 티저를 즉시 건너뛰기 | 0.11초 | 0.57초 |
| 응답 없는 티저를 포스터로 자동 전환 후 진행 | 6.50초 | 6.50초 |
| 손상된 Marked를 포스터로 대체 후 진행 | 2.01초 | 2.05초 |

영상 한 편마다 해당 시나리오에서 측정한 값입니다. 브라우저의 준비 시간과 자동 복구는 포함하며, 다음 장면으로 페이드하는 시간은 제외합니다. 로딩 중 건너뛰기는 테스트가 버튼을 확인하고 누르는 시간도 포함합니다.

[서버 테스트](../tests/media.test.mjs)는 네 영상의 파일 크기, JPEG와 MP4 MIME 형식, 첫 2바이트·끝부분 요청에 대한 `206` 본문 및 범위를 벗어난 요청의 `416` 응답을 확인합니다.

## 감정과 협상

- 물건 9개에 반박할 수 있는 대사 27개를 연결했습니다. 단서나 검사 결과만으로는 가격이 변하지 않습니다. 예를 들어 회중시계에 자석과 시약을 모두 써도 요구가는 $360입니다. “통째로 순금이야”에 철심 증거를 들이밀면 $210, 다른 거짓말도 밝히면 $180, $160까지 내려갑니다. 반박 실패는 −6초와 평판 −1, 연속 기록 초기화로 처리합니다.
- 각 물건의 세 부위에 두 도구를 교차 적용했습니다. 철심은 자석, 도금은 시약에 반응합니다. 잘못된 검사에 따른 무반응은 4초, 진품 손상은 20초와 $70~180의 배상입니다. 남은 시간이 20초보다 적어도 한 번만 배상합니다.
- 감정료 배수는 ×1.5, ×2.0으로 올랐습니다. 두 번 이상 정밀 감정을 연달아 성공하고 30초 이상 남겨 반박하면 $100~200을 한 번 받습니다. 정확히 30초, 30초 미만, 연속 기록 만료, 중복 시도를 분리해 검사했습니다.
- 후려치기는 진품을 확인한 경우에만 활성화됩니다. 테스트에서 선택을 확정하는 순간의 난수만 고정해 성공과 적발을 각각 확인했습니다. 적발 시 위협 반응, 평판 −2와 적대도 +1이 다음 거래와 결말에 반영됩니다.
- 27개 물건 조합의 기본 거래 선택과 무단서 경로를 검사했습니다. 60초가 지나 루카가 물건을 회수하고 마라와 비토가 최후통첩을 하는 경로, 저울에서 적발되거나 시간이 끝난 뒤 다시 도전하는 경로도 실행했습니다. 실제 시간 만료 시험에는 게임 시간을 앞당기는 코드를 사용하지 않았습니다.

## 모델과 모바일 조작

![WebKit에서 본 천칭의 황동색과 주인 얼굴](iphone-scale.png)

- [모델 검사](../tests/scans.mjs)에서 17종의 SHA-256과 총 3,345,592개 삼각형, 재질별 맵, 색 공간, UV 방향을 확인했습니다. 단서 45개 중 24개가 UV 전용입니다. 각 단서가 원래 표면에 닿는 삼각형 수가 v2.1과 일치했습니다. 천칭에 세 소품을 올린 장면에서 움직일 때 그리는 삼각형 수가 796,946개에서 66,894개로 줄었습니다. 물리 검사의 27개 접점과 손님별 반응, 땀의 화면 위치, 주인 시선과 천칭 움직임도 검사했습니다.
- [WebKit 색상 검사](../tests/webkit.mjs)는 이미지 전송이 검게 되는 문제를 모의 재현한 실행과 정상 실행을 비교합니다. 웹용에서는 이미지 전송 오류를 유도하고, 직접 열기용에서는 일반 이미지 경로를 유지했습니다. 두 경우 모두 맵 27개(135,266,304바이트)가 RGBA로 올라가고 검은 텍스처는 0개였습니다. 화면 표본에서 주인의 털 색상 3,686픽셀, 황동색 1,343픽셀이 일치했습니다.
- [입력 검사](../tests/controls.mjs)에서 마우스 회전과 휠, 두 손가락 확대, 더블탭·길게 누르기 방지, 언어 전환, 전체화면과 수동 가로 전환을 확인했습니다. 당시 회전 안내는 약 2.10초였습니다. 전체화면이 거부되는 세로 기기에서 화면이 강제로 눕지 않았습니다. 394×652에서 수동 가로 보기로 바꾸고 저울 적발을 받아들인 경로는 티저·Marked 모두 자연 종료됐고 결산 카드에 적발 1회가 표시됐습니다.
- [레이아웃 검사](../tests/layout.mjs)에서 320×568, 390×844, 394×652, 652×394, 844×390의 다섯 크기로 바꿔 가며 물건 9개, 두 언어, 대사와 검사 도구 화면을 확인했습니다. 총 180개 화면에서 2,070개 버튼의 경계와 중앙 지점을 검사했고 부위 표시가 서로 겹치지 않았습니다.
- 전체 단서와 반박을 실행한 세 경로는 데스크톱 1280×720(시계·보석함·성배), 가로 652×394(카메라·향수병·가면), 직접 열기용 ZIP의 세로 320×568(라이터·단검·반지)입니다. 각 경로에서 일반·UV 단서 15개와 물리 검사 결과 3개를 얻고 진술 9개를 반박한 뒤 저울까지 완료했습니다. 320×568 경로에서는 서버 없이 저울 티저와 빚 청산 영상을 끝까지 재생했습니다.
- [오디오 검사](../tests/audio.mjs)에서 빗소리와 재즈 세 코러스, 라이트·시약·자석·반박·도장·심박음의 출력, 연속 단서의 음높이 상승, 첫 입력 후 시작과 재생 거부 시 무음 진행을 확인했습니다. 음소거 시 샘플의 최댓값은 0이었습니다.

### 측정 한계와 수정 사항

- 모바일은 Linux용 Playwright WebKit의 iPhone 15 프로필입니다. 실물 iPhone, Safari의 시스템 UI와 외부 호스팅 환경은 확인하지 않았습니다. Chromium 소프트웨어 렌더러에서 `ReadPixels` 성능 경고가 있었습니다. 오류와 경고를 분리해 기록했습니다.
- 전체 조사 첫 시도에서 자동으로 사라진 검사 알림의 닫기 버튼을 테스트가 계속 기다려 감정 시간이 만료됐습니다. 사라진 알림만 건너뛰도록 테스트를 수정하고 처음부터 다시 쟀습니다. 게임의 60초 제한은 바꾸지 않았습니다.
- 개발 중 WebKit에서 티저와 저울 사이에 페이지 프로세스가 한 차례 종료됐습니다. 그 뒤 최종 ZIP의 두 화면에서 재현되지 않았습니다. 별도로 Linux WebKit에서 일부 MP4가 초반에 멈춰, 전체 버퍼가 있는 경우에만 원본을 메모리에서 한 번 다시 여는 경로를 추가했습니다. 최종 시험에서는 두 화면 모두 네 영상이 끝까지 재생됐습니다.

## v3.0.0 배포 파일 (이전 기록)

| ZIP | 항목 수 | 바이트 | SHA-256 |
| --- | ---: | ---: | --- |
| `Pawnshop-Noir-Chapter-Zero-v3.0-web.zip` | 46 | 48,513,020 | `1266510089e042bcd4717984a02319608f9b417544af75b0f1ec36da3dd42589` |
| `Pawnshop-Noir-Chapter-Zero-v3.0.zip` | 63 | 83,252,861 | `54ec8c1776b2683a412b6b0010988e0a0a40fe6e658a5ece1d10dbb8367ee3e2` |
| `Pawnshop-Noir-v3.0-update.zip` | 11 | 7,897,384 | `6f0ed95f5b50e424b056f1b80275d682a64f0cc01c811f0785ba14cee03105fe` |

인덱스는 ZIP의 최상위에 있습니다. 웹용 GLB 합계는 35,741,528바이트, MP4·JPG 8개는 7,524,543바이트입니다. 웹 ZIP과 직접 열기용 ZIP 모두 압축 검사, 슬롯 수, 라이선스, 원본 데이터와의 일치를 확인했습니다. v2.1에 업데이트 ZIP을 덮어쓴 결과도 두 버전 각각 v3.0의 모든 파일과 일치했습니다.

브라우저 캐시가 비어 있는 Chromium 1280×760의 로컬 HTTP 요청을 두 번 측정했습니다. 시작 버튼 표시까지 362ms와 293ms가 걸렸습니다. 시작 버튼을 누른 뒤 루카와 회중시계가 준비될 때까지 즉시 시작은 3,156ms, 오프닝을 4초 읽은 뒤 시작은 2,442ms였습니다. 첫 감정에 들어갈 때까지 GLB는 이 두 개만 요청했고 영상·포스터·오프라인 사본과 외부 서비스 요청은 0건이었습니다. 네트워크 속도와 기기 성능에 따라 달라집니다.

## 재현 방법

검증 환경은 Linux, Node.js 24, Python 3.12, Playwright의 Chromium 156 및 WebKit 26.5입니다. WebKit은 이 환경에서 MP4를 재생하기 위해 쓰기 가능한 미디어 임시 폴더와 H.264/AAC 디코더가 필요했습니다. 배포본은 기기 브라우저의 디코더를 사용합니다.

```sh
npm ci
npx playwright install chromium webkit
npm run build
npm test
python3 tools/package.py --http-only
python3 tools/package.py
python3 tools/package.py --update-only
python3 tests/archives.py
```

아래 검사들은 기본적으로 로컬 서버를 직접 시작하고 종료합니다. 배포본을 검사할 때는 압축을 푼 폴더를 정적 서버로 열고 `GAME_URL=http://127.0.0.1:3000/`처럼 실제 포트와 마지막 슬래시를 포함해 지정합니다. `CAPTURE`는 캡처 및 결과 파일이 저장될 위치입니다.

```sh
# 세 엔딩과 티저, 음소거 정책, 지연과 손상, 로딩 중 건너뛰기
node tests/movies.mjs
IPHONE=1 node tests/movies.mjs

# 영상 두 편을 끝까지 보는 대표 경로
RUNS=desktop STORY=1 PACED=1 SHOTS=0 CAPTURE=test-results/story-en node tests/browser.mjs
IPHONE=1 RUNS=mobile STORY=1 PACED=1 SHOTS=0 CAPTURE=test-results/story-ko node tests/browser.mjs

# 한 회차의 일반·UV 단서 15개, 자석·시약 검사 6개, 반박 9개
IPHONE=1 RUNS=mobile COMPLETE=1 PACED=1 SHOTS=0 CAPTURE=test-results/full-ko node tests/browser.mjs

# 대사 27개, 물리 검사, 리스크, 손님 반응, 제스처, 타임아웃
BROWSER=webkit RUNS=desktop,second,third ALL_CLAIMS=1 CAPTURE=test-results/all node tests/browser.mjs
RUNS=mouse CAPTURE=test-results/mouse node tests/inquiry.mjs
IPHONE=1 RUNS=touch CAPTURE=test-results/phone node tests/inquiry.mjs
node tests/display.mjs
node tests/controls.mjs
BROWSER=webkit RUNS=expiry REAL_TIMEOUT=1 CAUGHT=1 CAPTURE=test-results/timeouts node tests/browser.mjs
BROWSER=webkit RUNS=fallback,fallback2,fallback3,legacy,glb,early CAPTURE=test-results/slots node tests/browser.mjs

# 모바일 화면, 도구, 재질, 오디오, 로딩과 빠른 재접속
node tests/layout.mjs
LOCALE=ko-KR CAPTURE=test-results/layout-ko node tests/layout.mjs
node tests/webkit.mjs
CLEAN_IMAGES=1 CAPTURE=test-results/normal node tests/webkit.mjs
MOTION=1 node tests/scans.mjs
IPHONE=1 MOTION=1 CAPTURE=test-results/iphone-scans node tests/scans.mjs
node tests/audio.mjs
BROWSER=webkit node tests/audio.mjs
node tests/loading.mjs
node tests/reload.mjs

# 직접 열기용 ZIP과 작은 화면
IPHONE=1 VIEWPORT=394x652 ROTATED=1 ACCEPT_CAUGHT=1 STORY=1 WATCH=1 SHOTS=0 RUNS=touch2 CAPTURE=test-results/turned node tests/browser.mjs
IPHONE=1 VIEWPORT=652x394 RUNS=touch3 ALL_CLAIMS=1 CAPTURE=test-results/landscape node tests/browser.mjs
GAME_URL=file:///absolute/path/to/index.html IPHONE=1 VIEWPORT=320x568 RUNS=touch2 ALL_CLAIMS=1 WATCH=1 CAPTURE=test-results/offline node tests/browser.mjs
```

`STORY=1`을 생략하면 선택 단서까지 모두 조사합니다. `COMPLETE=1`을 사용하면 물건별로 두 검사 도구를 모두 쓰고 세 진술 모두에 반박합니다. `PACED=1`은 대사와 정보를 읽는 시간을 반영하며 `WATCH=1`은 읽기 대기를 추가하지 않고 두 영상을 끝까지 봅니다. 둘 다 생략하면 일반 경로 검사에서 영상을 건너뜁니다. `DOCS=1`은 데스크톱 캡처로 README의 장면을 갱신할 때만 지정합니다.
