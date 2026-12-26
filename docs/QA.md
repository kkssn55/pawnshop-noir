# Pawnshop Noir · Chapter Zero v4.1 검수 기록

[플레이 방법](../README.md) · [두 편의 Flow 촬영 요청서](Flow-Shots.md) · [이전 v4.0 검수 기록](https://github.com/kkssn55/pawnshop-noir/blob/3d7984ae244b71c8caa5a1b2ed0c11cac6be8619/docs/QA.md)

Linux에서 Playwright 1.62.1로 Chromium 156과 WebKit 26.5를 구동했습니다. 영어 데스크톱 1280×720과 한국어 터치 세로 390×844를 기본으로 사용했습니다. 모바일 테스트에는 iPhone 15 프로필을 적용한 경우도 있습니다. 실제 iPhone의 발열, 메모리 압박과 iOS Safari의 전체화면 정책은 측정하지 않았습니다.

## 마지막 선택과 재생

최종 ZIP에서 두 화면 크기의 다섯 결말과 WebKit의 직접 열기를 확인했습니다. 영상 장애와 통신 지연은 데스크톱 첫 배경의 렌더링을 조정하기 전에 별도 검사했습니다.

- 카운터의 감정품, 손님과 진열장은 Tripo 모델을 사용합니다. 3D 장면을 겹쳐 그리던 기능을 플레이어에서 제거했습니다. 손님과의 비밀 대화와 마지막 전화는 미리 촬영한 스틸 4장을 사용합니다. 선택 시간과 분기는 그대로 진행됩니다.
- 한 결말이 정해지면 해당 MP4와 JPG만 불러옵니다. 영상은 1280×720, 24fps, H.264 4:2:0과 AAC입니다. 다섯 편 모두 첫 데이터 블록보다 앞에 재생 정보가 있습니다. [서버 검사](../tests/media.test.mjs)에서 시작 2바이트, 끝부분, 잘못된 범위에 대한 206과 416 응답을 모두 확인했습니다.
- [표시 검사](../tests/cinema-layout.mjs)에서 화면 크기 22개, 한국어·영어, 자막 14개를 조합해 브라우저당 616건을 확인했습니다. 영상 비율은 16:9이고, 일시정지 중에도 자막과 버튼이 겹치지 않았습니다. [선택지 배치](../tests/chapter-layout.mjs)는 브라우저당 224건이 통과했습니다.
- [재생 시계](../tests/cinema-clock.mjs)에서 `timeupdate`를 차단해도 두 브라우저 모두 15.04초 영상을 자연 종료했고 자막이 세 번 나왔습니다.
- [동영상 정지 복구 검사](../tests/cinema-retry.mjs)에서 영상이 다 받아졌지만 재생 시각이 멎은 상황을 모의했습니다. 두 브라우저에서 각각 로컬 재생 재개, 응답 전 건너뛰기, 두 번째 정지 후 포스터 전환을 확인했습니다. 세 경우 모두 재요청은 최대 한 번, 정산으로 나가는 호출은 한 번이었습니다. 건너뛰기는 전송을 취소했고, 임시 영상 주소는 해제됐습니다.

## 결말별 완주

[실제 게임 검사](../tests/night.mjs)에서 전당품을 돌려 물증을 찍고, 제보하거나 빼돌린 뒤 마지막 전화에서 행동을 정했습니다. 다섯 경로 모두 지정한 영상의 `ended` 이벤트를 확인한 뒤 결과 카드, 분기표, 다시 시작까지 확인했습니다.

| 결말 | 거래와 선택 | 1280×720 | 390×844 |
| --- | --- | --- | --- |
| 빚 청산 성공 | 수배 번호가 맞는 비공개 탁본을 제출 | 자연 종료 | 자연 종료 |
| 보스의 거래 | 앞선 두 거래를 거절하고 비토의 계약에 서명 | 자연 종료 | 자동 복구 후 자연 종료 |
| 붉은 낙인 | 증거를 남기지 않고 모두 거절 | 자연 종료 | 자연 종료 |
| 현행범 | 카메라, 향수병, 가면 세 건을 빼돌리고 침묵 | 자연 종료 | 자동 복구 후 자연 종료 |
| 입막음 | 라이터, 단검, 인장 반지를 연속 신고하고 침묵 | 자연 종료 | 자동 복구 후 자연 종료 |

- 전화로 되돌아가 정답 탁본 → 다른 탁본 → 원래 탁본을 제출했습니다. 빚 청산 → 현행범 → 빚 청산으로 바뀌었고 처음과 마지막 최종 잔액이 같았습니다. 마라에게 돌아갔을 때 수배 번호는 유지되고 해당 거래의 물증은 비어 있었습니다.
- [WebGL 호출 계측](../tests/media-watch.mjs) 결과 두 브라우저의 다섯 완주 경로에서 선택 장면과 영상 재생 중 그리기 0회, 중첩된 3D 캔버스 0개였습니다. 플레이 중 저울 예고편, 저울용 모델, 과거 실시간 영상 데이터 요청이 없었습니다.
- 같은 웹 ZIP에서 탭과 클릭으로 소리와 CC를 전환했습니다. WebKit의 첫 재생에서 다섯 편 중 세 편이 완전히 전송된 상태에서 멎었다가 한 번씩 자동 복구됐습니다. 전화로 되돌아가 현행범을 재생할 때에도 한 번 복구했습니다. 소리를 조작하지 않는 별도 로컬 HTTP 실험에서도 이 현상이 발생했습니다. HTTP 캐시가 없으면 복구 시 같은 영상을 한 번 더 요청할 수 있습니다.
- 바로 열기용 ZIP을 푼 뒤 `file://`에서 WebKit 한국어 세로 화면으로 입막음, 영어 데스크톱 1280×720으로 현행범을 끝까지 재생해 분기표와 다시 시작을 확인했습니다. 관리형 Chromium에서는 `file://` 탐색 자체를 관리자 정책이 차단했습니다(`ERR_BLOCKED_BY_ADMINISTRATOR`). Chromium은 HTTP에서 검증했습니다.

| 보스의 거래 · 제공 영상 | 현행범 · Tripo 임시본 | 입막음 · Tripo 임시본 |
| --- | --- | --- |
| ![기존 MP4의 비토와 저울](night-hook.jpg) | ![경찰이 전당포에 도착한다](night-arrested.jpg) | ![셔터가 닫히기 직전의 비토](night-silenced.jpg) |

기존 제공 영상 세 편은 유지했습니다. 현행범과 입막음은 기존 Tripo 장면을 오프라인으로 촬영한 8초 임시본입니다. 각 192프레임으로, 입막음은 화면이 어두워진 뒤 6.42초에 효과음이 들립니다. 무음 MP4 두 편으로 [영상 교체 도구](../tools/ending-video.mjs)를 시험해 출력 프레임 수와 기존 효과음 트랙 일치를 확인했습니다.

## 한 판의 시간

**최종 웹 ZIP에서 8분 52.223초**가 걸렸습니다. 데스크톱 배경 최적화 전의 같은 경로는 8분 47.018초였습니다. WebKit 390×844에서 한국어 시작 버튼이 준비된 순간부터 빚 청산 영상을 끝까지 보고 결과 카드를 확인할 때까지 측정했습니다. 아래는 두 번째 판의 기록을 초 단위로 반올림한 결과입니다.

| 경과 | 행동 |
| --- | --- |
| 1:44 | 루카의 회중시계에서 깨진 뒷판과 긁힌 일련번호를 찾아 탁본 판독 |
| 2:53 | 자석 검사와 진술 반박 2회를 마치고 수배 번호 530과 일치한 시계 신고 |
| 3:21 | 조직이 쫓는 루카를 뒷방에 숨김 |
| 5:30 | 마라의 보석함에 남은 밀랍과 망가진 자물쇠를 지적한 뒤 물건을 빼돌림 |
| 5:50 | 마라의 배에 루카를 태움 |
| 7:37 | 성배에서 17번 금고의 흔적을 찾아 비토의 진술을 반박하고 계약에 서명 |
| 7:58 | 세 사람의 진술을 연결해 형사에게 비토의 자백을 들려줌 |
| 8:37 | 마지막 전화에서 비토를 고발해 빚 청산 영상 재생 |
| 8:52 | 최종 자금 $960, 평판 1/5, 적발 0건, 물증 11건 확인 |

마지막 전화 때 루카의 탁본은 이미 신고했고, 마라의 번호 289는 지운 상태였습니다. 비토의 탁본 147은 수배 번호 146과 달랐습니다. 탁본을 넘기는 대신 비토를 고발해 $180을 받았고, $2,460에서 빚 $1,500을 갚았습니다.

| 두 번째 협상 | 비토의 자백 | 마지막 선택 |
| --- | --- | --- |
| ![자물쇠 반박](night-evidence.jpg) | ![17번 금고](night-vito.jpg) | ![마지막 전화](night-phone.jpg) |

`PACED=1`은 화면에 나온 대사와 선택지의 글자 수로 읽는 간격을 계산합니다. 공백 제외 초당 8자 기준으로 이번 경로에서 447.625초를 읽기에 사용했습니다. 감정·선택 타이머는 게임의 정상 속도로 돌고 결말은 건너뛰지 않았습니다. 플레이어가 단서 위치를 알고 있다는 가정으로 진행한 자동 플레이 두 판의 기록입니다. 처음 하는 사람의 플레이 시간은 달라질 수 있습니다.

## 모바일과 장애 대응

| 조건 | 확인한 동작 |
| --- | --- |
| [셀룰러 환경](../tests/cellular.mjs) · 2.5Mbps, 지연 160ms | 세 번의 실행에서 시작 후 0.437~0.657초에 루카가 보이고 6.319~6.895초에 대체 장면으로 진행했습니다. 바로 감정을 시작했을 때 루카와 시계만 요청했고 UV를 쓸 수 있었습니다. `WAIT_REAL=1`로 대화에 머문 판은 시작 후 22.117초에 실제 GLB 두 개가 도착했고 시계를 UV로 확인했습니다. |
| 같은 통신 조건 · `MOVIES=1` | 게임 시작 부하와 분리하여 실제 한국어 플레이어로 5편을 하나씩 골랐습니다. 최초 전송 중 일시적인 버퍼링이 있었고, 모두 MP4 한 번씩만 전송해 자연 종료했습니다. 포스터 전환 0건, 추가 다운로드 0건이었습니다. |
| [모바일 첫 실행](../tests/mobile-start.mjs) | WebKit에서 디코딩 중단, 첫 모델 무응답, 지연 도착, ‘기다리지 않고 진행’, 메모리 복구 모드, 첫 게임 스크립트 지연을 재현했습니다. 모델 응답을 보류해도 6.319초 뒤 대체 화면으로 진행했고 감정 도중에는 도착한 모델로 교체되지 않았습니다. |
| [RGBA 전송](../tests/webkit.mjs) | WebKit에서 이미지가 검게 전송되는 상황을 모의해 RGBA 전송 32회, 검은 전송 0회, 루카의 털 표본 6,844개, 황동 표본 8,327개를 확인했습니다. |
| [늦은 전당포 배경](../tests/streaming.mjs) | 소품 지연, 카운터 지연, 감정 중 도착, 카운터 누락을 각각 검사했습니다. 시작된 감정에서는 배경을 교체하지 않았습니다. 네 경우 모두 손님과 물건을 유지한 채 UV를 켰습니다. |
| [화면 전환](../tests/handoff.mjs) | 마지막 전화 뒤 영상 응답을 보류했습니다. 화면을 128×72로 축소하고 조작부와 가장자리를 제외한 5,546픽셀의 RGB 16,638개 값을 포스터와 비교했습니다. 채널당 평균 절대 차이는 Chromium 1280×720에서 0.965, WebKit 394×652에서 2.429였습니다. 기준은 12 미만입니다. 두 환경 모두 로딩 중 WebGL 그리기 0회였습니다. |
| [첫 실행과 복구](../tests/mobile-start.mjs) · Chromium | WebKit과 같은 6가지 장애 사례와 WebGL 컨텍스트 손실·복구를 통과했습니다. |
| [시작 요청](../tests/loading.mjs) | Chromium에서 첫 대화로 바로 들어갈 때와 4초 뒤 들어갈 때를 비교했습니다. 두 번 모두 루카·시계·가구 28종을 받아 30종을 확인했습니다. 시작 시 결말 MP4, 포스터 또는 실시간 영상용 메시 데이터 요청은 없었습니다. |
| [데스크톱 첫 화면](../tests/loading.mjs) | 소프트웨어 WebGL로 그리는 데스크톱은 첫 손님 뒤의 배경에 기존 Tripo 스틸을 재사용합니다. 인물과 소품, 가림 처리, 램프와 비는 원래 카메라를 씁니다. Chromium 1280×760에서 바로 시작한 한 판은 9.256초에서 4.322초로, 표지에서 4초를 보낸 판은 9.318초에서 2.304초로 첫 대화 대기가 줄었습니다. 기기별 편차가 있습니다. |
| [진열장](../tests/vault.mjs) | 390×844 WebKit에서 51개 슬롯을 돌며 캔버스에 실제 픽셀 차이가 생기는지 검사했습니다. 인물 확대, 회전, 가로 전환, 세로 복귀, 첫 감정대 진입도 확인했습니다. |
| [모델과 영상 손상](../tests/night.mjs) | 모든 GLB와 MP4를 손상된 응답으로 바꿨습니다. 세 거래가 끝난 뒤 보스의 거래 포스터에서 정산 화면으로 진행했습니다. |
| [마우스와 터치](../tests/controls.mjs) | Chromium에서 기본 전체화면과 방향 잠금이 거절된 기기의 가로 보기를 검사했습니다. 첫 세로 안내 2.1초, 더블탭 뒤 확대 배율 1, 선택된 글자 0자였습니다. 회전한 화면에서 탁본을 문지르고 세 자리 번호가 수첩에 기록되는 것을 확인했습니다. |

| 대화 진행 가능 | 같은 대화에서 모델이 도착한 뒤 | 시계 UV 감정 |
| --- | --- | --- |
| ![전송 중인 루카](mobile-ready.jpg) | ![Tripo 루카](mobile-live.jpg) | ![시계](mobile-uv.jpg) |

[장애 재현 검사](../tests/movies.mjs)에서 소리 있는 자동재생을 한 번 거부하도록 설정했습니다. 무음으로 자동 전환된 뒤 소리 버튼을 눌러 다시 켰습니다. 영상 요청을 막은 채 건너뛰고, 탭을 숨겼다 돌아오고, 4.5초보다 길게 일시정지한 뒤 다른 시각으로 이동해 자막과 재생을 확인했습니다. 결과 카드에서 다시 보기를 선택하고 돌아왔을 때 금액도 그대로였습니다.

다음 시간은 영상 요청을 시작한 시점부터 화면 전환이 시작되기까지입니다. 장면을 닫는 페이드 시간은 제외합니다.

| 모의 상황 | Chromium | WebKit | 다음 화면 |
| --- | ---: | ---: | --- |
| MP4 손상 | 2.038초 | 2.139초 | 포스터를 거쳐 결과 카드 |
| MP4와 포스터 모두 손상 | 0.197초 | 0.198초 | 결과 카드 |
| MP4 응답 없음 | 6.503초 | 6.504초 | 포스터를 거쳐 결과 카드 |

완주 및 장애 재현 검사에서 `console.error`와 처리되지 않은 페이지 오류가 없었습니다. 일부 Chromium 검사에서는 소프트웨어 그래픽 드라이버의 `ReadPixels` 성능 경고가 발생했습니다.

## 배포 파일

[게임 코드 커밋](https://github.com/kkssn55/pawnshop-noir/commit/5ac3628489671bfedda895243757d8c3ff4b0ad8)을 빈 폴더에서 `npm ci`로 다시 빌드했습니다. 테스트 61개가 통과했습니다. 27가지 전당품 조합과 수배 배치 6가지마다 다섯 결말이 모두 가능한지 확인했습니다. 두 ZIP과 웹 업데이트 ZIP이 검수에 사용한 배포본과 바이트 단위로 일치했습니다.

[압축 검사](../tests/archives.py)는 공통 파일 87개, GLB 51개의 SHA-256과 크기, 바로 열기 전용 사본 51개의 복원 결과를 확인합니다. 영상·포스터 5쌍과 선택 스틸 4장이 포함됩니다. 번들은 v4.0의 1,712,365 B에서 1,644,933 B로 작아졌습니다. `gzip -9 -n` 기준 676,552 B에서 652,711 B입니다. 과거 실시간 컷신용 `assets/motion.js` 958,402 B는 배포본에서 제거했습니다. 영상 두 편과 포스터가 추가되어 전체 웹 ZIP은 1,574,869 B 커졌습니다.

| v4.1 ZIP | 바이트 | SHA-256 |
| --- | ---: | --- |
| 웹 배포 | 58,207,252 | `fcc3866a56b86a52908edfd6f10024a21fe19a1fccf7f19f34898735c6845bb7` |
| 바로 열기 | 106,159,995 | `5a068f9f159db3a66dd1fa6fbbe13fc40923aebc31db8138e31dfdf40eb4ecda` |

기존 웹 v2.1, v3.0, v3.1, v3.2, v3.3, v3.3.2, v4.0에 `--update-only`의 결과를 겹쳐 적용해 새 버전이 요구하는 파일이 일치하는지 확인했습니다. 업데이트로는 예전 버전에서만 쓰던 파일이 지워지지 않습니다. 게임잼에 제출할 때는 깨끗한 폴더에 웹 ZIP을 푸세요.

## 재현 방법

[빌드 절차](../README.md#빌드와-zip-생성)를 실행하고 두 ZIP을 서로 다른 빈 폴더에 풉니다. Linux WebKit에서 H.264와 AAC를 재생할 수 있는 코덱이 필요합니다.

```sh
python3 -m zipfile -e dist/Pawnshop-Noir-Chapter-Zero-v4.1-web.zip test-results/web
python3 -m zipfile -e dist/Pawnshop-Noir-Chapter-Zero-v4.1.zip test-results/offline
export GAME_ROOT="$PWD/test-results/web"

# 영어 데스크톱과 한국어 모바일에서 각 묶음을 실행
for engine in chromium webkit
do
  export BROWSER="$engine"
  if [ "$engine" = webkit ]; then
    export IPHONE=1 LOCALE=ko-KR
  else
    unset IPHONE
    export LOCALE=en-US
  fi
  PLAY=1 ROUTE=clean REWIND=1 MISREAD=1 node tests/night.mjs
  PLAY=1 ROUTE=hook node tests/night.mjs
  PLAY=1 ROUTE=marked node tests/night.mjs
  PLAY=1 ROUTE=arrested VARIANT=2 node tests/night.mjs
  PLAY=1 ROUTE=silenced VARIANT=1 node tests/night.mjs
  node tests/handoff.mjs
  RUNS=hook,failure,skip,interrupted,slow,stall,compare CINEMA_LAYOUT=1 node tests/movies.mjs
  node tests/cinema-retry.mjs
  node tests/cinema-clock.mjs
  node tests/cinema-layout.mjs
  node tests/chapter-layout.mjs
done

unset IPHONE BROWSER LOCALE
node tests/streaming.mjs
node tests/loading.mjs
REDUCE=1 node tests/controls.mjs
BROWSER=webkit IPHONE=1 node tests/vault.mjs
BROWSER=webkit IPHONE=1 LOCALE=ko-KR ROUTE=hook FAIL_VIDEO=1 FALLBACK=1 node tests/night.mjs
BROWSER=webkit SKIP_PENDING=1 node tests/handoff.mjs
BROWSER=webkit IPHONE=1 LOCALE=ko-KR ROUTE=trap SHOWDOWN=trap PACED=1 node tests/night.mjs
GAME_URL="file://$PWD/test-results/offline/index.html" BROWSER=webkit IPHONE=1 LOCALE=ko-KR ROUTE=silenced VARIANT=1 PLAY=1 node tests/night.mjs
GAME_URL="file://$PWD/test-results/offline/index.html" BROWSER=webkit LOCALE=en-US ROUTE=arrested VARIANT=2 PLAY=1 node tests/night.mjs
node tests/mobile-start.mjs
BROWSER=webkit node tests/mobile-start.mjs
BROWSER=webkit node tests/webkit.mjs
BROWSER=webkit node tests/cellular.mjs
BROWSER=webkit WAIT_REAL=1 node tests/cellular.mjs
BROWSER=webkit MOVIES=1 SPEED=2.5 RTT=160 node tests/cellular.mjs
```
