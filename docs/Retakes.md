# HD 모델 다섯 종으로 컷신 다시 찍기

> **v4.2.2 제작 기록**
> 아래 재촬영 및 영상 설치 절차는 [당시 버전](https://github.com/kkssn55/pawnshop-noir/tree/beece308cc6213eb9fb87c5f150ab06c8f5deaf0)에만 사용합니다. v4.3.0은 [실시간 장면과 모델 대조 절차](Release430.md)를 따릅니다. 교체용 원본을 받을 때에는 아래 다섯 파일의 형태와 좌표계를 새로 확인해야 합니다.

새 스캔을 받았을 때 9개 컷과 대화 화면을 한 세트로 교체하는 절차입니다. 기존 51종 배포본은 그대로 실행됩니다. 웹 모델 3개가 바뀌고 진열장에 2개가 추가되면 총 53종입니다. 슬롯을 덮어쓰기만 하면 이미 촬영된 영상과 입장 사진은 바뀌지 않습니다.

| 제작 원본 | 배포 GLB | 촬영할 컷 | 눈으로 확인할 부분 |
|---|---|---|---|
| `hd_vito.glb` | `vito.glb` | vito, threat, confession | 시선, 눈꺼풀, 수염, 어깨, 열쇠와 앞발 |
| `hd_safe.glb` | `hd_safe.glb` | safe | 다이얼·회전축·손잡이 사이의 틈과 금속 반사 |
| `cash_bundle.glb` | `cash_bundle.glb` | cash, ticket, dawn | 띠지, 지폐의 얇은 단면, 그림자가 나무에 닿는 지점 |
| `hd_receipt_paw.glb` | `hd_receipt_paw.glb` | ticket | 발가락과 영수증의 접점, 종이를 걷을 때 남는 사본 |
| `hd_telephone.glb` | `hd_telephone.glb` | telephone, receiver | 다이얼의 구멍과 정지쇠, 수화기·코드 연결부 |

## 준비

저장소 루트에서 Node.js 22.12 이상과 Python 3.10 이상을 사용합니다. 원본과 결과물은 작업용 비공개 폴더에 둡니다. 원본은 자체 텍스처가 들어 있는 단일 Tripo 메시와 PBR 재질이 필요합니다. 비토는 Y축이 위인 정면 전신 자세, 앞발은 영수증이 붙지 않은 소매와 앞발을 기준으로 맞춥니다.

```sh
npm ci
npm ci --prefix tools/optimize
npm run build
python3 tools/package.py --http-only
```

## 로컬 촬영과 게임 ZIP

```sh
node tools/studio/build.mjs dist/Pawnshop-Noir-Chapter-Zero-v4.2.3-web.zip test-results/hd-studio
```

1. 새로 만든 `test-results/hd-studio/index.html`을 데스크톱 Chrome이나 Edge에서 엽니다. ZIP 안의 파일은 먼저 모두 풉니다. 촬영용 브라우저에 WebGL 2와 H.264 WebCodecs 인코더가 있어야 합니다.
2. 원본 `pawnshop-tripo-5.zip` 또는 GLB 5개를 한 번에 드롭합니다. 로컬에서만 처리합니다. 이전 스캔, 빠진 슬롯, 중복 경로, ZIP 손상 또는 잘못된 재질을 발견하면 중단합니다.
3. 9개 컷을 차례로 누르고 타임라인으로 앞·중간·끝을 확인합니다. **모델 위치 조정**에서 크기, 방향과 위치를 바꾸면 같은 모델이 나오는 모든 컷에 반영됩니다. 영수증 컷에서 지폐와 앞발은 따로 조정합니다. 스틸은 PNG로 저장할 수 있습니다.
4. **전체 촬영**을 누릅니다. 먼저 깊이 검사를 거친 화면에서 각 피사체가 보이는지 확인합니다. 이 검사는 모델의 정체, 표정이나 접지 품질까지 판단하지 않습니다. 1,296프레임을 모두 처리할 때까지 탭을 열어 둡니다.
5. 웹 배포 ZIP과 바로 열기 ZIP을 각각 저장합니다. **9컷 영상**은 1280×720, 24fps, 54초짜리 무음 비교용 영상입니다. 게임에서 자막과 음성은 대사 시계에 맞춰 따로 재생됩니다. 실제 플레이 녹화는 완성된 게임을 실행해서 남겨야 합니다.
6. `shot-report.json`을 따로 저장합니다. 입력·출력 SHA-256, 삼각형과 UV 검사, 자세, 화면에 찍힌 영역, 컷별 프레임 수를 확인할 수 있습니다.

기본 촬영은 원본 메시와 텍스처의 BIN 영역을 그대로 읽습니다. 비토에게는 목과 어깨, 시선 기준점을 JSON에 추가합니다. 메모리 부족 시에만 **촬영용 LOD**를 선택해 폴리곤 수를 줄이고 원본 텍스처를 보존할 수 있습니다. 게임은 별도 웹 LOD와 Draco 압축본을 사용합니다. 얼굴과 UV 경계를 우선 보존하고, 압축 전후에 면 방향과 위치, UV, 법선을 비교합니다.

촬영 도구는 9개 MP4와 포스터, 비토 입장 사진, 전화·대면 사진, 일반광·UV 배경을 다시 만듭니다. 기존 엔딩 영상 5편과 원본 웹 ZIP에 들어 있던 음성은 유지합니다. 음성이 없는 소스 배포본으로 촬영하면 결과도 자막 전용입니다. 음성 포함 도구와 결과물은 비공개로 보관합니다.

## 원본 검증과 별도 카메라 경로

자동 촬영 전 원본만 먼저 검사할 때는 아래 첫 명령에서 `--stage`를 생략합니다. 결과 경로는 기존 폴더와 겹치면 안 됩니다.

```sh
python3 tools/retakes.py /path/to/pawnshop-tripo-5.zip test-results/hd --stage
npx playwright install webkit
BROWSER=webkit GAME_ROOT=test-results/hd/camera \
  RETAKES=test-results/hd/originals/retakes.json \
  ONLY=vito,threat,confession,safe,cash,ticket,dawn,telephone,receiver \
  CAPTURE=test-results/hd/stills STILLS=0,.22,.6,.94 \
  node tools/direct-camera.mjs
```

`originals/`는 원본과 출처 기록, `web/`은 압축 GLB와 `manifest.json`, `camera/`는 원본을 사용하는 별도 촬영 세트입니다. 컷별 `coverage.json`에서 실제로 보이는 픽셀을 확인합니다. FFmpeg가 있으면 `STILLS`를 빼고 새 `CAPTURE` 경로를 지정해 전 프레임을 촬영할 수 있습니다. 기존 영수증 위의 손은 사본까지 분리되므로, 종이 재질과 도장에 사용하는 `hd_hand_closeup.glb`는 유지합니다.

## 검수한 촬영본을 작업 브랜치에 적용하기

Studio에서 내보낸 웹 ZIP과 촬영 기록은 원본 ZIP과 함께 대조할 수 있습니다. 아래 명령은 새 폴더에 GLB 5개, 영상 9편, 스틸 19장과 검증 기록만 추립니다. 스틸에는 비토의 가로·세로 입장 사진 두 장과 세 손님의 일반광·UV 배경이 포함됩니다. 게임 스크립트는 실행하거나 복사하지 않습니다. 음성도 복사하지 않습니다.

```sh
python3 tools/retake_media.py /path/to/pawnshop-tripo-5.zip \
  /path/to/Pawnshop-Noir-HD-web.zip /path/to/shot-report.json test-results/edition
```

장면 검수 후 `test-results/edition/`의 `assets/`, `src/`, `docs/` 아래 파일을 같은 상대 경로에 반영합니다. 직접 카메라로 촬영했다면 검수한 웹 GLB 5개를 `assets/models/`에, 해당 `web/manifest.json`을 `docs/retakes-manifest.json`에 함께 둡니다. 촬영 결과와 입장 사진까지 같은 배치로 바꿉니다.

`build:retakes`는 새 소품의 정점으로 촬영 도구용 이동 인덱스를 다시 만듭니다. 비토의 얼굴과 촬영 원본은 줄이지 않습니다. 패키저는 GLB 크기와 SHA-256, 번들의 배치 번호를 확인합니다. Studio에서 가져온 경우에는 영상과 스틸도 한 파일씩 대조합니다.

같은 버전에서 다시 촬영해도 재촬영 기록의 SHA-256으로 스크립트, CSS, 모델과 컷신의 캐시 주소를 함께 갱신합니다. 웹 호스트가 쿼리 문자열을 캐시 키에 포함하는지 확인하고 `index.html`은 재검증하도록 설정합니다. 브라우저에 구버전이 남은 상황은 웹 ZIP 두 개를 풀어 아래처럼 검사합니다.

```sh
PREVIOUS_ROOT=/path/to/previous-web GAME_ROOT=/path/to/extracted-web node tests/upgrade.mjs
```

```sh
npm run build:retakes
npm test
python3 tests/retakes.py
python3 tools/package.py --http-only
python3 tools/package.py
python3 tools/package.py --update-only
python3 tests/archives.py
GAME_ROOT=/path/to/extracted-web HD_RETAKES=1 node tests/vault.mjs
GAME_ROOT=/path/to/extracted-web HD_RETAKES=1 ROUTE=trap SHOWDOWN=trap \
  COMPLETE=1 ARGUE=1 MOTION=1 PLAY=1 LINGER=1 node tests/night.mjs
```

마지막 명령은 비토의 자백을 녹음하고 자정에 증언하는 경로를 따라갑니다. 더빙 포함 배포본에서는 `DUB=1 PROLOGUE=1`을 더합니다. 모바일 가로 검수는 `BROWSER=webkit IPHONE=1`을 추가하고, 바로 열기용에서는 `GAME_ROOT` 대신 `GAME_URL=file:///absolute/path/index.html`을 지정합니다. 환경별로 다른 `CAPTURE` 폴더를 쓰면 결과를 나란히 볼 수 있습니다.

`HD_RETAKES=1`은 재촬영한 빌드에서만 사용합니다. `retakes.json`에는 대사 ID, 파일명, 배치 번호와 실제로 보인 프레임의 미디어 시각이 기록됩니다. 9종 모두 같은 배치의 1280×720 영상이 노출된 상태로 진행되고 Clean Exit가 끝까지 재생됐는지 검사합니다. 포스터만 표시되거나 같은 프레임만 반복되면 실패합니다. 화면 구성과 접지는 녹화본에서 따로 검수합니다. WebKit 에뮬레이션과 실기기 결과도 구분합니다.

## 교체 전 빗방울 레이어 검수

창문 두 곳과 재떨이 주변의 연기만 포함하도록 캔버스의 경계를 잡습니다. 기존 화면의 픽셀 좌표를 유지하고 조명이나 창 크기가 바뀔 때 다시 계산합니다. 배경 투영이 준비되지 않았을 때는 화면 전체를 사용합니다. 3D 모델, 표면 맵, 빗방울 개수와 조명 설정은 그대로 유지합니다.

```sh
node tests/rain-area.mjs
BROWSER=webkit node tests/rain-area.mjs
BROWSER=webkit SAMPLE=6500 CAPTURE=test-results/weather-turn node tests/frame-pacing.mjs
```

2026년 12월 29일, 기존 51종으로 검증했습니다. Chromium과 WebKit에서 화면 크기와 손님을 바꾸며 각 90장을 전체 캔버스와 대조했습니다. 화면 밖으로 잘린 효과는 없었습니다. 경계선의 안티앨리어싱에 따른 최대 차이는 알파를 곱한 색상 기준 255 중 1.48 미만입니다. 844×390 화면의 최대 날씨 캔버스 면적은 329,160픽셀에서 153,430픽셀로 줄었습니다.

Linux WebKit 26.5에서 844×390, DPR 3으로 각 빌드를 세 번씩 교차 실행했습니다. 회중시계를 6.5초씩 돌리는 동안 실제 WebGL 그리기가 있었던 프레임만 집계한 중앙값입니다.

| 조명 | 변경 직전 f1c2f43 | 영역 축소 후 | 프레임 제출 간격의 95백분위수 변화 |
|---|---:|---:|---:|
| 스탠드 | 12.9 FPS | 14.5 FPS | 119 → 98 ms |
| UV | 13.1 FPS | 14.9 FPS | 125 → 86 ms |

소프트웨어 렌더링 수치는 호스트 부하에 따라 변합니다. 실기기와 HD 5종 적용 후 성능은 별도 측정이 필요합니다.
