# Chapter Zero v2.1 검증 기록

## iPhone 화면과 재질

![WebKit의 652×394 가로 화면에서 본 전당포 주인과 황동 저울](iphone-scale.png)

Playwright의 Linux WebKit에서 iPhone 15 프로필로 세로 394×652와 가로 652×394를 시험했습니다. 실제 iPhone의 Safari와 운영 사이트에서 같은 원인으로 발생하는지는 확인되지 않았습니다.

- **재현** · `tests/webkit.mjs`는 테스트 페이지에서만 GLB의 디코딩된 이미지가 GPU에 검게 전달되는 상황을 만듭니다. 이전 v2에서는 주인과 저울의 색이 사라졌지만 콘솔 오류가 없었습니다. 그래서 화면을 캡처해 얼굴과 천칭 영역에 실제로 색이 남아 있는지도 검사합니다.
- **수정** · 같은 조건에서 v2.1은 색상, 노멀, 금속성·거칠기 맵을 RGBA 픽셀로 전달했습니다. 첫 감정부터 저울까지 이 경로에서 로드한 모델 9종의 맵 27개가 모두 이 방식으로 전달됐습니다. 정상 조건으로 오프라인 ZIP을 열었을 때도 같은 검사를 통과했습니다.
- **모델** · 별도의 검사에서 Tripo 17종의 해시, 삼각형, 맵 크기, 색 공간, UV 방향, 회전 중심, 단서 45개 중 UV 전용 24개를 확인했습니다. 로컬 HTTP와 소프트웨어 WebGL에서 감정 9장면의 배치 시간 중앙값은 0.75초, 두 번째 프레임까지는 1.46초였습니다. 주인과 천칭, 소품 3개는 각각 0.70초와 1.30초였습니다. 각 장면을 한 번씩 측정했으며 실제 휴대폰의 속도와 다를 수 있습니다.
- **세로 화면** · 자동 전체화면과 가로 잠금을 거부한 환경에서 게임이 옆으로 눕지 않았습니다. 320×568에서 오프라인 ZIP으로 라이터, 단검, 반지의 단서 15개를 모두 누르고 비밀 거래 3건을 마쳤습니다. 단검 손잡이의 마지막 단서가 수첩에 가려지지 않는 것도 확인했습니다.
- **조작** · Chromium에서 데스크톱 전체화면, 모바일 회전 버튼, 기기 방향 전환, 두 손가락 확대, 휠, 더블탭과 길게 누르기 방지를 확인했습니다. 첫 회전 안내는 2.10초 동안 표시됐습니다.

| 저울 장면에서 센 픽셀 | 주인 털색 | 천칭 황동색 | 세로 시작 시 강제 회전 |
| --- | ---: | ---: | --- |
| v2 · 전송 문제 모의 재현 | 3 | 0 | 발생 |
| v2.1 · 같은 조건 | 3,686 | 1,343 | 없음 |
| v2.1 · 정상 전송 | 3,686 | 1,343 | 없음 |

검사 범위와 색의 기준은 [WebKit 테스트](../tests/webkit.mjs)에 있습니다. 비와 조명 등에 따라 픽셀 수가 달라질 수 있어 정확한 수치 대신 하한을 검사합니다. 테스트를 통과한 실행에서 콘솔 오류와 처리되지 않은 예외는 각각 0건이었습니다. Chromium의 소프트웨어 WebGL에서 `ReadPixels` 성능 경고는 관찰됐습니다.

## v2.1 플레이 시간

기존 v2 웹 배포본에 세 파일을 덮어쓴 뒤 WebKit의 iPhone 15 프로필로 한 번 완주했습니다. 한국어 오프닝을 읽기 시작할 때부터 조직의 신뢰 결말까지 **9분 1초**, 비밀 거래 세 건을 성사시키고 Steam 예고가 뜰 때까지 **9분 39초** 걸렸습니다.

| 감정 경로 | 본편 | 결말을 읽고 비밀 거래 완료까지 | 전체 |
| --- | ---: | ---: | ---: |
| 카메라 → 향수병 → 가면 | 541.32초 | 37.83초 | 579.15초 |

화면의 한국어를 공백 포함 분당 560자로 읽는 시간(502.1초)을 반영했습니다. 단서 15개를 각각 1.28초씩 살펴보고 추가 증언과 협상 8회를 거쳤습니다. 키보드와 터치로 조작했습니다. 게임 시계를 가속하지 않고 자동으로 한 번 완주한 기록입니다. 실제 플레이 시간은 읽는 속도와 조사 범위에 따라 달라집니다.

별도 실행으로 Chromium 웹의 세로 화면에서 파산, 수동 가로 보기에서 조직의 신뢰, WebKit 오프라인에서 단서 없이 협상해 배신자 낙인을 확인했습니다. 세 경로 모두 비밀 거래를 마치고 예고 문구까지 도달했습니다.

## v2.1 배포 파일

Node 단위 테스트 15개를 통과했습니다. 별도 폴더에서 커밋을 풀고 의존성을 다시 설치해 빌드한 결과 아래 압축 파일 3개가 모두 바이트 단위로 일치했습니다. 웹·오프라인 v2에 패치를 덮어쓴 결과도 v2.1의 각 전체 압축본을 풀었을 때와 모든 파일이 일치했습니다.

| 파일 | 바이트 | 포함 항목 |
| --- | ---: | ---: |
| `Pawnshop-Noir-v2.1-update.zip` | 372,439 | 3 |
| `Pawnshop-Noir-Chapter-Zero-v2.1-web.zip` | 40,988,075 | 38 |
| `Pawnshop-Noir-Chapter-Zero-v2.1.zip` | 75,727,916 | 55 |

## 이전 v2 플레이 시간

| 플레이 경로 | 감정품 | 본편 | 비밀 거래와 대화 | 합계 |
| --- | --- | ---: | ---: | ---: |
| KO · 모바일 웹 | 거리계 카메라 → 밀봉 향수병 → 야회 가면 | 9분 41초 | 48초 | 10분 29초 |
| EN · 오프라인 | 금빛 회중시계 → 골동품 보석함 → 대부의 성배 | 9분 48초 | 41초 | 10분 29초 |

- 배포 ZIP을 모두 풀었습니다. 한국어는 390×844 모바일 Chromium에서 가로 회전한 웹 배포본, 영어는 1280×760 WebKit에서 `file://`로 실행한 직접 열기용 배포본입니다. 숫자는 각각 한 번의 실시간 자동 완주 기록이며 모집된 플레이어의 평균이 아닙니다.
- 오프닝을 읽기 시작하면서 측정을 시작했습니다. 1~3단계의 단서 15개와 추가 질문, 돌발 사건, 여덟 차례의 협상과 정산을 거쳐 결말을 읽고, 비밀 거래의 성공 문구가 보일 때 측정을 마쳤습니다. 게임 시계를 가속하거나 내부 상태를 바꾸지 않았습니다.
- 자동 플레이는 표시된 텍스트 길이에 따라 한국어 분당 560자(공백 포함), 영어 분당 230단어로 읽는 시간을 두고, 단서마다 1.28초의 관찰 시간을 더했습니다. 키보드와 마우스, 터치로 화면을 조작했습니다. 감정 시간이 멈추는 증언과 협상에 쓴 시간도 실측에 포함합니다. 게임 자체에는 최소 대기 시간이 없습니다.
- 읽기 시간을 두지 않고 단서를 전혀 수집하지 않은 별도 경로도 본편 결말과 비밀 거래에 도달했습니다. 이 경로는 한국어·영어의 정독 시간에 포함하지 않았습니다.

별도로 무작위 조합을 열고 화면에 나타난 대사와 단서를 보며 브라우저를 단계별로 조작했습니다. 본편 5분 47초, 비밀 거래 포함 6분 49초가 걸렸습니다. 이 기록에는 화면을 읽고 브라우저 도구에 다음 입력을 전달하는 시간이 포함됩니다. 두 자동 플레이의 평균에는 합산하지 않았습니다.

## 이전 v2 확인 범위

| 항목 | 결과 |
| --- | --- |
| 게임 규칙 | Node 테스트 14개 통과. 감정품 조합 27종에서 조사 완료 후 486경로와 단서 없이 216경로, 총 702경로의 정산·엔딩을 확인했습니다. |
| 감정품 9종 | 원본 및 웹용 17종의 SHA-256과 삼각형, 재질 맵을 비교했습니다. 단서 45개 중 24개는 UV 전용입니다. 실제 투영된 면이 있고 정면에서 발견할 수 있으며 360도 회전 후 위치 변화는 0.00001 월드 단위 이하입니다. |
| 브라우저 | Chromium, WebKit, Firefox에서 본편과 비밀 거래 성공. 조직의 신뢰, 배신자 낙인, 파산, 비밀 거래 적발·재도전, 양 언어의 Steam 예고와 재시작을 확인했습니다. |
| 시간 초과 | 세 차례 60초 감정과 60초 비밀 거래를 실시간으로 만료시켰습니다. 물건 회수, 최후통첩, 증언 수당 박탈, 비밀 거래 시간 초과 후 재도전을 확인했습니다. |
| 경계와 저울 | 18가지 목표 조합을 모두 맞출 수 있습니다. 주인의 머리와 접시가 움직이며 받침은 고정됩니다. 감시 중 소품에 손을 대거나 경고를 넘겨 물건을 들고 있으면 적발됩니다. |
| 입력 | 기본 전체화면과 방향 잠금 거부 시의 CSS 가로 회전, 휠, 드래그, 두 손가락 확대, 더블탭, 길게 누르기, 텍스트 선택 방지, 언어 전환과 오디오 재생을 확인했습니다. 첫 세로 안내의 표시 시간은 2.10초였습니다. |
| 교체 | 비어 있는 슬롯, 손상된 GLB, 구버전 이름 및 테스트용 GLB의 단서 노드와 접시 기준점을 확인했습니다. |
| ZIP | 두 패키지 루트에 `index.html`이 있습니다. GLB 17개와 직접 열기용 오프라인 사본이 모두 웹 모델 명세와 일치합니다. |
| 오류 | 위의 통과한 브라우저 실행에서 콘솔 오류와 처리되지 않은 페이지 예외 각각 0건. 소프트웨어 WebGL이 캔버스를 읽을 때 Chromium의 `GPU stall due to ReadPixels` 성능 경고가 있었습니다. |

휴대폰은 브라우저의 모바일 화면 및 터치 입력으로 시험했습니다. 실제 iPhone Safari와 Android 기기, 외부 게임잼 플랫폼의 임베드 권한 및 통신망 속도는 측정하지 않았습니다.

## 이전 v2 크기와 로딩

- Drive에서 받은 원본은 351,417,744바이트, 웹용은 35,741,528바이트로 89.8% 줄었습니다. 원본의 삼각형 3,345,592개를 웹용 GLB에도 유지했습니다. 압축 과정에서 정점·UV를 양자화하고 텍스처를 재인코딩하므로 파일은 원본과 다릅니다. [모델별 결과](model-manifest.json)
- 기본 색상, 노멀, 금속성 및 거칠기 맵의 폭은 원본 4096에서 2048, 1536, 1024로 조정했습니다. 저울에 올리는 세 소품은 그 절반입니다. 3성분이거나 유한하지 않은 접선 속성은 제외하고 UV 기반 접선으로 노멀 맵을 사용합니다.
- Chromium 소프트웨어 WebGL과 로컬 HTTP의 1280×760 화면에서 동일한 방문 순서로 각각 한 번 측정했습니다. 미리 읽기 없이 장면 요청부터 모델을 해석해 배치할 때까지, 이어서 렌더링 요청 뒤 두 번째 애니메이션 프레임까지를 기록했습니다. 실제 하드웨어·회선에서의 속도와 다를 수 있습니다.

| 화면 | 원본 배치 | 웹용 배치 | 원본 표시 | 웹용 표시 |
| --- | ---: | ---: | ---: | ---: |
| 손님과 물건 2개 · 9장면 중앙값 | 1.12초 | 0.34초 | 5.01초 | 2.10초 |
| 주인, 천칭과 소품 5개 · 1장면 | 1.83초 | 0.46초 | 10.61초 | 3.08초 |

- 같은 웹 모델에서 오른쪽 접시에 세 소품을 하나씩 올리고 같은 각도로 흔들었습니다. 각 조건에서 준비 4프레임 이후 20프레임을 측정했습니다. 움직이는 레이어의 삼각형은 796,946개에서 66,894개로, 프레임 간격 중앙값은 859.9ms에서 114.1ms로 줄었습니다. 고정된 배경은 소프트웨어 모드에서 별도로 캐시합니다.
- 실제 배포본의 첫 방문에서는 루카와 시계만 요청했습니다. 새 브라우저 컨텍스트에서 즉시 시작했을 때 제목 화면 표시 / 시작 버튼 입력 후 카운터 표시까지 웹 Chromium은 0.42초 / 2.92초, 오프라인 WebKit은 0.82초 / 2.47초였습니다.

## v2.1에서 테스트 재현

먼저 `npm ci`와 `npm run build`를 실행합니다. 브라우저가 없는 개발 환경에서는 `npx playwright install --with-deps chromium webkit firefox`로 테스트용 브라우저를 준비할 수 있습니다. 시스템 Chromium은 `/usr/bin/chromium`을 자동 탐지하며 다른 위치는 `BROWSER_BIN`으로 지정합니다. Firefox의 헤드리스 모드에서 WebGL이 꺼져 있다면 디스플레이가 있는 환경에서 `HEADLESS=false`를 사용하세요.

```sh
npm test
npm run test:browser
npm run test:webkit
CLEAN_IMAGES=1 CAPTURE=test-results/normal npm run test:webkit
IPHONE=1 CAPTURE=test-results/iphone-scans node tests/scans.mjs
node tests/controls.mjs
node tests/loading.mjs
MOTION=1 node tests/scans.mjs
ORIGINAL_MODELS=/path/to/originals/assets/models CAPTURE=test-results/raw node tests/scans.mjs
RUNS=touch2,touch3 CAUGHT=1 CAPTURE=test-results/touch node tests/browser.mjs
RUNS=fallback,fallback2,fallback3,glb,legacy CAPTURE=test-results/slots node tests/browser.mjs
RUNS=expiry REAL_TIMEOUT=1 CAUGHT=1 CAPTURE=test-results/expiry node tests/browser.mjs
IPHONE=1 RUNS=touch2 VIEWPORT=320x568 CAPTURE=test-results/small node tests/browser.mjs
ROTATED=1 VIEWPORT=394x652 RUNS=touch2 CAPTURE=test-results/rotated node tests/browser.mjs
npm run package
python3 tools/package.py --http-only
python3 tools/package.py --update-only
python3 tests/archives.py
```

압축을 푼 웹용 폴더를 `http://127.0.0.1:3000/`에서 제공하고 직접 열기용 폴더는 절대 경로로 지정합니다. 아래 두 개의 `PACED=1` 테스트는 읽는 시간이 포함되어 각각 약 10분 걸립니다. 게임 내용에 맞게 모델을 고정하는 `?lots=`를 테스트가 자동으로 붙입니다.

```sh
GAME_URL=http://127.0.0.1:3000/ IPHONE=1 VIEWPORT=394x652 RUNS=touch3 PACED=1 SHOTS=0 CAPTURE=test-results/ko node tests/browser.mjs
GAME_URL=file:///absolute/path/to/index.html BROWSER=webkit RUNS=desktop PACED=1 SHOTS=0 CAPTURE=test-results/en node tests/browser.mjs
GAME_URL=file:///absolute/path/to/index.html IPHONE=1 VIEWPORT=320x568 RUNS=touch2 ALL_SHOTS=1 CAPTURE=test-results/small-offline node tests/browser.mjs
GAME_URL=file:///absolute/path/to/index.html BROWSER=webkit RUNS=early SHOTS=0 CAPTURE=test-results/early node tests/browser.mjs
GAME_URL=file:///absolute/path/to/index.html BROWSER=firefox RUNS=second CAPTURE=test-results/firefox node tests/browser.mjs
```

- `RUNS`는 쉼표로 여러 경로를 받습니다. 기본 실행은 `desktop,mobile,second,third,early`입니다. `SHOTS=0`으로 스크린샷을 끄거나 `ALL_SHOTS=1`로 개별 단서를 모두 촬영할 수 있습니다. 결과와 오류는 각 `CAPTURE` 폴더의 `results.json`에 기록됩니다.
- `tests/scans.mjs`는 이 릴리스의 모델 ID와 해시, PBR 맵, 단서의 표면 투영과 회전, 주인과 천칭의 동작을 검증합니다. 직접 만든 파일의 일반 교체 동작은 `glb`와 `legacy` 시나리오를 참고하세요. 별도 카메라와 성능 측정 코드는 플레이용 번들에 포함되지 않습니다.
