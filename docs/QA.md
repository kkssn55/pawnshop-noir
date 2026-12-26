# Pawnshop Noir · Chapter Zero v3.3.2 검수 결과

[게임 빌드 4f93766](https://github.com/kkssn55/pawnshop-noir/commit/4f9376685a8ee07dab68d5a9230fb7527584807a)에서 만든 웹 ZIP을 별도 폴더에 풀어 검사했습니다. 모바일 검사는 Linux용 Playwright WebKit에서 iPhone 15의 터치 입력과 화면 크기를 사용했습니다. 실물 iPhone의 메모리 한도나 실제 이동통신망은 측정하지 않았습니다.

## 모바일에서 신고된 두 장면

| 첫 대화 · 루카 | 비토 정산 직후 · 티저 응답 지연 | 전당포 주인과 비밀 거래 |
| --- | --- | --- |
| ![루카와 기다리지 않고 진행 버튼](phone-arrival.jpg) | ![이전 카운터가 비치지 않는 포스터](phone-teaser.jpg) | ![비밀 거래 대화](phone-deal.jpg) |

### 첫 감정이 열리지 않는 문제

이전 빌드에서 이미지 디코딩 응답 하나를 보류하자 시작을 누르고 19초가 지나도 대기 상태가 유지됐습니다. 새 빌드는 터치 기기에서 루카와 이번 물건을 먼저 요청합니다. 첫 화면에 같은 Tripo 모델로 촬영한 사진을 사용하고, 감정 중에는 늦게 도착한 물건으로 교체하지 않습니다. 최초 실행에 필요한 스크립트 크기는 2,396,001바이트에서 1,882,008바이트로 줄었습니다.

394×652에서 게임을 새로 열고 글꼴, 스크립트, GLB를 포함한 요청이 하나의 회선을 나눠 쓰도록 했습니다. 표의 첫 화면은 시작 버튼을 누른 뒤 사진의 `load` 이벤트까지, 감정 가능은 같은 버튼을 누른 뒤 `aria-busy=false`로 바뀔 때까지의 시간입니다. 캐시가 없는 환경에서 각 조건을 한 번씩 측정했고 UV 조작까지 확인했습니다. 주소에 접속한 뒤 시작 버튼을 만들기까지 걸린 시간은 2.5Mbps에서 3.74~4.14초, 12Mbps에서 1.345초였습니다. 이 시간은 아래 표에 포함되지 않습니다.

| 회선 · 요청당 지연 | 첫 화면 | 감정 가능 | 확인한 동작 |
| --- | ---: | ---: | --- |
| 2.5Mbps · 160ms | 185ms | 6.33초 | 손님 사진과 로컬 3D 시계로 즉시 감정 |
| 2.5Mbps · 160ms | 339ms | 6.22초 | 대화 중 19.11초에 실제 모델 두 개로 교체 |
| 12Mbps · 90ms | 250ms | 4.68초 | 감정을 열 때 두 모델 모두 준비됨 |

다운로드와 이미지 디코딩 정지, 검은 픽셀, 늦은 복구, 시작 스크립트 재시도 등을 검사했습니다. WebKit 6개와 Chromium 7개 경로를 통과했습니다. GLB를 받기 전에 **기다리지 않고 진행**을 선택한 뒤 자석 검사로 거짓말을 반박해 요청가가 $360에서 $210으로 내려갔습니다. Chromium에서 그래픽 컨텍스트를 중단하고 복구하는 동안 인내심은 줄지 않았습니다.

[늦게 도착한 루카](phone-live.jpg) · [실제 Tripo 시계 감정](phone-inspect.jpg) · [GLB 지연 중 로컬 시계로 반박 성공](phone-reaction.jpg)

### 정산 화면이 저울에 눌려 나타나는 문제

394×652에서 비토와 성배를 실제로 표시한 뒤 저울 티저 MP4의 응답을 보류했습니다. 이전 빌드는 788×1304인 카운터의 그림을 16:9로 늘렸고, 한 번의 재현 검사에서 이전 버퍼가 16프레임 동안 보였습니다. 수정본은 포스터를 먼저 그립니다. 영상 재생이 시작되고 새 3D 화면을 그린 뒤에만 컷신에 캔버스를 표시합니다.

| 환경 | 첫 장면 이전에 보인 캔버스 | 비율이 잘못된 프레임 | 포스터 픽셀의 평균 절대 오차 |
| --- | ---: | ---: | ---: |
| WebKit 394×652 | 0회 | 0회 | 2.12 |
| Chromium 1280×720 | 0회 | 0회 | 0.87 |

포스터 중앙과 실제 화면의 RGB 값 16,638개를 비교했습니다. 각 값의 범위는 0~255입니다. 재생, 정지, 원본 영상과 3D 사이 전환, 건너뛰기를 거쳐 천칭과 새 주인이 나타나는지 확인했습니다. 영상이 도착하기 전에 건너뛰는 별도 경로에서도 플레이 화면에는 캔버스가 하나만 남았습니다.

## 실제 속도 자동 완주

| 화면과 브라우저 | 언어 | 본편 3스테이지 | 저울과 결산 포함 | 결말 | 콘솔 오류·처리되지 않은 예외 |
| --- | --- | ---: | ---: | --- | ---: |
| 1280×720 Chromium | 영어 | 7분 36초 | 10분 32초 | 빚 청산 | 0 |
| 390×844 WebKit 터치 | 한국어 | 8분 04초 | 10분 48초 | 붉은 낙인 | 0 |

회중시계, 보석함, 성배에서 단서를 세 개씩 수집하고 추가 질문과 반박을 진행했습니다. 티저와 엔딩 모두 영상 종료 이벤트를 확인했습니다. 저울 세 거래와 재시작까지 검사했습니다. 시간은 시작 화면에서 대사를 읽기 시작한 때부터 결말 통계를 읽은 시점까지이며, 재시작 시간은 제외했습니다. 각 경로는 한 번씩 실행했고 대사는 영어 분당 230단어, 한국어 분당 560자를 기준으로 읽는 시간을 반영했습니다.

Chromium의 소프트웨어 WebGL에서 픽셀을 읽을 때 `GPU stall due to ReadPixels` 성능 경고가 있었습니다. WebKit 완주에서는 경고가 없었습니다.

## 추가 확인

- **컷신 16개 시나리오** — WebKit과 Chromium에서 각각 8가지 경로, 티저와 결말 전환 총 32건을 확인했습니다. 세 엔딩과 티저의 실제 재생, 오디오 자동 재생 차단과 수동 전환, 자막, 로딩 중 건너뛰기, 영상 중단과 포스터 전환, 포스터까지 손상됐을 때 결과 화면 복귀, 3D 소품 누락 시 원본 영상 재생을 통과했습니다. 각 브라우저에서 엔딩과 티저를 다시 보아도 정산 결과는 유지됐습니다. 콘솔 오류는 0건이었습니다.
- **바로 열기용 ZIP** — 로컬 HTTP 서버 없이 `file://`로 열어 WebKit 데스크톱 1280×720과 세로 터치 390×844에서 저울 세 거래, 티저와 엔딩 영상 종료, 재시작까지 확인했습니다. 관리형 Chromium은 이 환경에서 로컬 파일 접근을 차단해 웹 버전으로 검사했습니다.
- **제한된 환경** — 390×844 WebKit에서 `?lite=1`로 시작한 경우와 모델 51개를 제공하지 않는 경우를 별도로 끝까지 진행했습니다. 두 실행 모두 엔딩과 재시작까지 콘솔 오류가 없었습니다. 경량 모드의 504×1090 렌더링 버퍼와 뷰포트 폭이 1픽셀 달랐던 문제를 수정하고 120개 크기·배율 조합을 단위 테스트로 확인했습니다.
- **색상과 회전** — WebKit에서 이미지 비트맵의 색상이 사라지는 상황을 재현하고 394×652에서 652×394로 돌렸습니다. RGBA 업로드 43개 중 검은 맵은 0개였습니다. 저울 접시에 가짜 보석을 올릴 수 있었습니다. 디코딩 도중 5회 연속 새로고침 후에도 감정이 열렸습니다.
- **진열장** — 두 브라우저에서 각각 51개 모델을 차례로 열고 화면에 그려진 픽셀의 명암차를 검사했습니다. 고양이 네 마리의 얼굴과 전신 보기를 전환하고, 진열장을 닫아 첫 감정까지 진행했습니다. 모바일에서는 세로와 가로 전환도 확인했습니다.

## 고양이와 소품

캐릭터와 모델 파일은 [v3.3.1 검수본](https://github.com/kkssn55/pawnshop-noir/blob/9231b1b0d44e39051e8ceb404dab40d53cb18d61/docs/QA.md)과 같습니다. 주인은 `f63a0eca`, 비토는 `1e907e6f`로 시작하는 Tripo 노드를 사용합니다. [네 고양이의 정면과 회전 비교](cast.jpg) · [인물 명세](model-manifest.json) · [소품 명세](salon-manifest.json)

## 배포 파일

두 ZIP 모두 최상위에 `index.html`이 있으며 GLB 51개, MP4 4개, 포스터 JPG 4개를 포함합니다. 바로 열기용에는 로컬 실행에 필요한 GLB 사본도 있습니다. 게임 빌드 커밋을 새 폴더에 풀고 의존성을 다시 설치한 뒤 두 ZIP을 재생성해 바이트 단위로 대조했습니다.

| 파일 | 바이트 | SHA-256 |
| --- | ---: | --- |
| `Pawnshop-Noir-Chapter-Zero-v3.3.2-web.zip` | 58,855,781 | `7a24ef63f500533ea496b7c8c857b89cca0d11860214445e5d536147776aca50` |
| `Pawnshop-Noir-Chapter-Zero-v3.3.2.zip` | 106,808,524 | `d39da447ef4a8fb256d64b278ee0debc5fcb3368aeb4b86573b80a4912e96d6a` |

단위 테스트 53개를 통과했습니다. 웹용 업데이트 ZIP을 기존 v2.1·v3.0·v3.1·v3.2·v3.3에 각각 적용하면 전체 웹용 ZIP의 87개 항목과 일치합니다.

## 재현 방법

WebGL 2와 H.264·AAC를 지원하는 Playwright 브라우저가 필요합니다. `GAME_ROOT`에는 웹 ZIP을 푼 폴더의 절대 경로를 지정합니다.

```sh
npm ci
npm run build
npm test
python3 tools/package.py --http-only
python3 tools/package.py
python3 tools/package.py --update-only
python3 tests/archives.py
export GAME_ROOT=/path/to/web
SPEED=2.5 RTT=160 node tests/cellular.mjs
SPEED=2.5 RTT=160 WAIT_REAL=1 node tests/cellular.mjs
SPEED=12 RTT=90 node tests/cellular.mjs
BROWSER=webkit node tests/mobile-start.mjs
node tests/mobile-start.mjs
node tests/reload.mjs
node tests/webkit.mjs
node tests/streaming.mjs
node tests/vault.mjs
IPHONE=1 node tests/vault.mjs
node tests/movies.mjs
IPHONE=1 node tests/movies.mjs
BROWSER=webkit node tests/handoff.mjs
BROWSER=webkit SKIP_PENDING=1 node tests/handoff.mjs
node tests/handoff.mjs
RUNS=desktop SHOTS=0 PACED=1 STORY=1 WATCH=1 node tests/browser.mjs
IPHONE=1 RUNS=mobile SHOTS=0 PACED=1 STORY=1 WATCH=1 node tests/browser.mjs
IPHONE=1 RUNS=mobile LITE=1 SHOTS=0 STORY=1 WATCH=1 node tests/browser.mjs
IPHONE=1 RUNS=mobile NO_SCANS=1 SHOTS=0 STORY=1 WATCH=1 node tests/browser.mjs
BROWSER=webkit GAME_URL=file:///path/to/offline/index.html RUNS=desktop SHOTS=0 STORY=1 WATCH=1 node tests/browser.mjs
IPHONE=1 GAME_URL=file:///path/to/offline/index.html RUNS=mobile SHOTS=0 STORY=1 WATCH=1 node tests/browser.mjs
```
