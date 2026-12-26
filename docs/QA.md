# Pawnshop Noir · Chapter Zero v3.3.1 검수 결과

[게임 빌드 593df01](https://github.com/kkssn55/pawnshop-noir/commit/593df01c768876ec47b37c58ff3c03f4196ecc7c)에서 생성한 웹 ZIP을 별도 폴더에 풀어 실행했습니다. [이전 v3.0 검증 기록](https://github.com/kkssn55/pawnshop-noir/blob/593df01c768876ec47b37c58ff3c03f4196ecc7c/docs/QA.md)도 남아 있습니다.

## 실제 속도 자동 완주

| 화면과 브라우저 | 언어 | 본편 3스테이지 | 저울과 결산 포함 | 결과 | 콘솔 오류·처리되지 않은 예외 |
| --- | --- | ---: | ---: | --- | ---: |
| 1280×720 Chromium | 영어 | 8분 01초 | 11분 15초 | 비밀 거래 성공 · 빚 청산 | 0 |
| 390×844 WebKit 터치 | 한국어 | 8분 17초 | 10분 58초 | 비밀 거래 성공 · 붉은 낙인 | 0 |

두 경로 모두 회중시계, 보석함, 성배에서 단서를 세 개씩 수집하고 추가 질문과 반박을 진행했습니다. 티저와 엔딩을 건너뛰지 않았으며 저울 세 거래를 모두 마쳤습니다. Playwright가 영어 분당 230단어, 한국어 분당 560자 기준으로 대사를 읽는 시간을 반영했습니다. 각 경로 1회 측정이며 휴대폰 검사는 Linux WebKit의 세로 터치 환경입니다. 실물 iPhone에서 측정한 결과는 없습니다.

Chromium에서 화면을 읽을 때 GPU 대기 경고가 기록됐습니다. 별도로 320×568과 394×652 한국어 화면에서는 일시적인 알림이 진술 하나에 겹칠 수 있습니다. 알림의 ×를 누르면 바로 닫힙니다. 모든 단서를 모으는 별도 자동화는 제한 시간 중 사라진 이벤트 버튼을 기다리다 종료돼 위 완주 기록에서 제외했습니다.

## 고양이와 소품

- 새 주인과 비토, 천칭, 계약서 세트, 장부, 전화기와 책, 보물 더미, 가짜 보물의 원본 및 웹 파일 해시를 [인물 명세](model-manifest.json)와 [소품 명세](salon-manifest.json)에 대조했습니다. 8개 파일은 합계 113,443,800바이트에서 7,074,264바이트로 줄었습니다.
- 주인은 `f63a0eca`, 비토는 `1e907e6f`로 시작하는 Tripo 노드를 사용합니다. 구형 모델 ID 네 가지를 각 슬롯에 넣은 검사에서 모두 거부했습니다.
- [네 고양이 정면과 회전 비교](cast.jpg)에서 원본과 게임 자세를 확인할 수 있습니다. 원본 삼각형 399,350개의 방향·위치·UV·법선을 웹 파일과 대조했습니다. Chromium과 WebKit에서 고개를 돌렸다가 되돌렸을 때 얼굴 정점 184,800개의 최대 위치 오차는 0.00000006 미만이었습니다. 카메라 이동 전과 이동 중 같은 구도에서 촬영한 얼굴 이미지가 일치했습니다. WebKit은 RGBA 경로를 사용했습니다.
- [비밀 거래 데스크톱](salon.jpg) · [WebKit 모바일](iphone-scale.png) · [장부와 앞발](contract.jpg)

## 배포 파일

두 ZIP 모두 최상위에 `index.html`이 있으며 GLB 51개와 MP4 4개, 포스터 JPG 4개를 포함합니다. 직접 열기용에는 로컬 실행에 필요한 GLB 사본도 있습니다. 두 ZIP을 압축 해제한 폴더와 배포 파일을 바이트 단위로 대조했습니다.

| 파일 | 바이트 | SHA-256 |
| --- | ---: | --- |
| `Pawnshop-Noir-Chapter-Zero-v3.3.zip` | 106,477,473 | `0b799a8f3f0d05d61eb374b99cda70cbe1fb04cad0723c38dd96e34a7e47c6f6` |
| `Pawnshop-Noir-Chapter-Zero-v3.3-web.zip` | 58,524,730 | `452c3fef7223c002fbb9bafbcbb561bc1e7204f9cedc1a2423d1f0e52e6dad0b` |

## 재현 방법

Playwright 브라우저와 WebGL 2가 필요한 검사입니다. `GAME_ROOT`에 웹 ZIP을 압축 해제한 폴더의 절대 경로를 지정하세요.

```sh
npm ci
npm run build
npm test
python3 tools/package.py --http-only
python3 tools/package.py
python3 tools/package.py --update-only
python3 tests/archives.py
node tests/portraits.mjs
BROWSER=webkit IPHONE=1 node tests/portraits.mjs
GAME_ROOT=/path/to/web RUNS=desktop SHOTS=0 PACED=1 STORY=1 WATCH=1 node tests/browser.mjs
GAME_ROOT=/path/to/web IPHONE=1 RUNS=mobile SHOTS=0 PACED=1 STORY=1 WATCH=1 node tests/browser.mjs
```

원본 Tripo 파일 대조에는 [README의 모델 변환 절차](../README.md)와 `tools/optimize/verify-cast.mjs`를 사용합니다.
