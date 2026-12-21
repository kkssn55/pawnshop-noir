# Pawnshop Noir: Chapter Zero

> 비가 그치면 빚쟁이가 온다. 자정 전까지 남은 손님은 셋. 그들의 거짓말에서 300달러를 벌어야 내일도 이 가게 문을 연다.

**Tripothon S1.5 Game Jam · Chapter Zero v2.1 · 한국어 / English · 1인칭 3D 감정 게임**

마피아 고양이 세 명이 차례로 찾아옵니다. 손님마다 물건이 세 가지라 한밤의 조합은 27가지입니다. 출처를 묻고, 물건을 돌리고, 빛을 바꾸고, 말이 맞지 않는 대목을 짚어 보세요. 장부의 잔액과 평판, 마지막 선택에 따라 세 결말 중 하나를 봅니다. 어느 결말에서든 전당포 주인과의 **비밀 거래**로 이어집니다.

![비 오는 골목의 전당포와 오프닝](docs/opening.jpg)

## 바로 실행

- **직접 열기용** `Pawnshop-Noir-Chapter-Zero-v2.1.zip`을 폴더에 모두 풀고 맨 위의 `index.html`을 엽니다. 로컬 파일과 WebGL 2를 허용하는 최신 데스크톱 브라우저를 권장합니다. 외부 서버나 인터넷 연결이 필요 없습니다.
- **웹 배포용** `Pawnshop-Noir-Chapter-Zero-v2.1-web.zip`은 정적 호스팅에 올리거나 HTML 게임으로 업로드하세요. ZIP 루트에 `index.html`이 있습니다. 휴대폰에서는 파일 앱의 미리보기 대신 브라우저로 배포 주소에 접속하세요.
- **Git 저장소**에는 빌드된 번들과 17개 모델이 들어 있습니다. Node.js를 설치한 환경에서 아래 명령을 실행하고 [localhost:3000](http://localhost:3000/)을 엽니다. 서버 실행에 패키지 설치는 필요 없습니다. 저장소나 웹 배포본을 `file://`로 열면 브라우저의 보안 제한 때문에 프로시저럴 모델이 표시됩니다.

```sh
node tools/serve.mjs
```

**English quick start** — Extract the complete offline ZIP and open `index.html`, or run `node tools/serve.mjs` in this repository and visit [localhost:3000](http://localhost:3000/). Use a current WebGL 2 browser. The web ZIP is for static hosting. English is the default unless the browser language starts with `ko`. Use the gear icon to switch languages. Drag to rotate, scroll or pinch to zoom, and tap glints. UV reveals hidden evidence. Negotiate whenever you like. You have 60 seconds of active inspection per item. Finish a shift to unlock the secret deal.

### v2에서 업데이트

기존 v2의 GLB 17개는 그대로 씁니다. 기존에 배포한 폴더에서 `style.css`와 `assets/game.min.js`를 교체한 뒤 `index.html`을 갱신하세요. v2.1의 HTML은 두 파일을 `?v=2.1.0`으로 요청합니다. 웹 호스트가 이전 화면을 계속 보내면 해당 페이지의 HTML 캐시를 갱신하세요. 이전 버전이 v2보다 오래됐다면 전체 웹 배포용 ZIP을 사용하세요.

Safari에서 주인의 얼굴과 천칭이 검은 거울처럼 보이지 않도록 모델의 색상·노멀·금속성 및 거칠기 맵을 RGBA 픽셀로 읽어 올립니다. 터치형 Apple 기기에서는 메모리 사용량을 줄이기 위해 맵의 긴 변을 감정품 1,536px, 인물과 천칭 1,024px, 저울용 소품 512px 이내로 맞춥니다. GLB 파일과 메시, 단서 위치는 유지합니다.

## 한밤의 플레이

![루카와 회중시계를 만나는 1인칭 카운터](docs/counter.jpg)

시작 자금은 **$1,200**, 자정까지 갚아야 할 빚은 **$1,500**입니다. 처음 보는 물건의 사연과 증언을 꼼꼼히 읽으면 비밀 거래를 포함해 약 10분 분량입니다. 협상에 바로 들어가거나 대사를 넘기면 더 짧아집니다. [실측 조건과 완주 기록](docs/QA.md)에서 차이를 확인할 수 있습니다.

1. **손님과 대화** — 두 질문 중 하나를 골라 물건을 받습니다. 모델을 불러오는 동안에는 시계가 가지 않습니다.
2. **60초 감정** — 반짝이는 부분을 눌러 증거를 기록하세요. 처음부터 단서 목록이나 총개수를 보여 주지 않습니다. 마름모 표시는 확대해서 봅니다. 수첩의 단서를 다시 열거나 손님에게 출처와 알리바이를 더 물어볼 수 있습니다.
3. **잇따른 발견** — 표식을 정면으로 맞추면 정밀 감정입니다. 16초 이내에 연속으로 찾으면 감정 수익이 ×1.5, ×2.0까지 올라갑니다. 물건마다 별개의 돌발 사건이 있고 8초 안에 대응하면 추가 증언과 $20을 얻습니다. 놓쳐도 계속 진행됩니다.
4. **협상과 정산** — 물증이 없어도 언제든 협상을 시작할 수 있습니다. 증언의 모순을 짚으면 수익이 늘고, 하자나 증언이 있으면 감가 매입도 가능합니다. 즉시 매입, 거절, 고발에는 각기 다른 비용과 위험이 있습니다. 거래 후에는 손님의 반응과 정산표를 확인하세요.
5. **시간 초과** — 루카는 물건을 낚아채고, 마라는 최종 가격만 받아 주며, 비토는 증언 대가를 막습니다. 시간 초과로 잃은 감정 수익과 협상 기회가 다음 거래에 영향을 줍니다. 감정이 완료되거나 증거 카드·대화창·협상창·설정을 열었을 때, 그리고 탭이 숨겨졌을 때는 감정 시간이 차감되지 않습니다.

![UV 조명으로 보석함의 숨은 문양을 살피는 화면](docs/uv.jpg)

### 조작

| 기능 | 마우스와 터치 | 키보드 |
| --- | --- | --- |
| 회전 · 뒤집기 | 드래그 · 빈 곳 더블탭 또는 뒤집기 | 방향키 · `F` |
| 확대 · 초기화 | 휠, 두 손가락, 확대 버튼 · 회전 버튼 | `+` / `−` · `R` |
| 감정 조명 | 스탠드 / UV 라이트 | `1` / `2` 또는 `U` |
| 단서 · 협상 | 반짝임, 힌트, 수첩, 협상 버튼 | `Tab` 이동 후 `Enter` |
| 설정 · 화면 | 오른쪽 위 소리, 전체화면, 설정 | `Esc` 취소 / 닫기 / 전체화면 종료 |
| 비밀 거래 | 소품을 오른쪽 접시로 드래그하거나 선택 후 접시를 탭 | `1`~`3` 선택 · `Space` 놓기 · `Backspace` 하나 빼기 |

모바일 세로 첫 방문에는 약 2초간 회전 안내가 뜹니다. 시작할 때 지원되는 기기에서 전체화면과 가로 잠금을 요청합니다. iPhone Safari나 임베드된 웹뷰가 제한하면 현재 기기 방향으로 플레이가 시작됩니다. 휴대폰을 돌리면 화면도 따라갑니다. 세로 잠금을 켜 둔 상태라면 오른쪽 위의 휴대폰 회전 버튼을 눌러 가로 보기로 전환하고, 다시 눌러 돌아오세요. 브라우저 주소창이나 시스템 표시줄은 남을 수 있습니다. 화면 확대와 길게 누르기, 텍스트 선택은 게임 안에서 제한합니다. 언어는 새로 열 때마다 `navigator.language`가 `ko`로 시작하면 한국어, 나머지는 영어입니다.

### 비밀 거래 《사기꾼의 저울》

![전당포 주인이 시선을 돌린 순간의 천칭과 소품](docs/after-hours.jpg)

엔딩에서 **비밀 거래**를 누르고 주인과 대화하세요. 주인이 한눈팔 때 가짜 보석, 고장 난 시계, 쇳덩이를 오른쪽 접시로 옮깁니다. 물건을 더하거나 빼서 수평을 잠시 유지하면 봉인 주머니 하나가 넘어갑니다. 주인이 돌아오기 전 경고음이 들리면 손을 떼세요. 주인이 볼 때 물건을 만지거나 손에 들고 있으면 적발됩니다. 60초 안에 주머니 셋을 바꿔치기하면 차기작 예고를 볼 수 있습니다. 실패해도 본편 결말을 유지한 채 다시 도전할 수 있습니다.

## Tripo 모델 17종

파일명은 [src/slots.json](src/slots.json)에 고정되어 있습니다. 대소문자를 지켜 **`assets/models/`**에 넣으세요. 새 모델로 교체해도 실시간 조명과 단서는 게임이 처리합니다. [Tripo 제작 수첩](docs/Tripo-Guide.md)에서 물건별 영문 프롬프트, 공통 네거티브 문구, 재질 설정 예시를 볼 수 있습니다.

| 등장 장면 | 인물 | 물건 |
| --- | --- | --- |
| 1 · 말단 조직원 | `luca.glb` | `watch.glb` 회중시계 · `lighter.glb` 황동 라이터 · `camera.glb` 카메라 |
| 2 · 밀수꾼 | `mara.glb` | `jewel_box.glb` 골동품 보석함 · `dagger.glb` 단검 · `perfume.glb` 향수병 |
| 3 · 마피아 간부 | `vito.glb` | `chalice.glb` 성배 · `ring.glb` 인장 반지 · `mask.glb` 야회 가면 |
| 비밀 거래 | `boss.glb` | `scale.glb` 천칭 · `fake_gem.glb` 가짜 보석 · `broken_watch.glb` 고장 난 손목시계 · `scrap_iron.glb` 쇳덩이 |

- HTTP로 실행 중이면 파일을 바꾸고 새로고침하세요. 직접 열기용 ZIP은 모델을 바꾼 뒤 다시 패키징하세요. 정상적인 파일이 없는 슬롯에는 Three.js로 만든 모델이 나타납니다. 손님, 개인 소장품과 비밀 거래 소품을 따로 교체할 수 있습니다.
- `cat_1.glb`, `cat_2.glb`, `cat_3.glb`는 순서대로 루카, 마라, 비토에 대응합니다. `item_1.glb`, `item_2.glb`, `item_3.glb`는 회중시계, 보석함, 성배에 해당합니다. 반지는 `signet.glb`도 사용할 수 있습니다. 표에 있는 파일을 먼저 읽으므로 구버전 이름으로 교체할 때는 해당 표준 이름의 파일을 다른 곳에 보관하세요.
- GLB 2.0에 메시와 텍스처를 모두 포함하세요. 위쪽은 `+Y`, 정면은 `+Z`입니다. 일반 glTF 메시, Draco와 Meshopt 압축을 지원합니다. 외부 텍스처나 `.bin`을 참조하거나 KTX2 디코더를 필수로 요구하는 파일은 사용할 수 없습니다.
- 제공된 17종은 Tripo 노드 ID를 식별해 [전용 보정](src/scene/tripo.js)을 적용합니다. 예를 들어 보석함의 잠금쇠가 앞을 향하고, 단검은 칼끝이 위를 향하며, 회중시계는 사슬 대신 문자판을 중심으로 돕니다. 원본 주인의 머리와 천칭 접시는 런타임에 관절을 붙여 움직입니다. 다른 모델은 크기를 자동으로 맞추고 광선으로 표면을 찾습니다.
- 교체용 주인은 목 회전축에 `Head`, 천칭은 중심축에 `Beam`과 그 자식 `Pan_L`, `Pan_R`을 두면 각각 움직입니다. 왼쪽 접시의 `CargoAnchor`와 오른쪽 `WeightAnchor`가 물건의 바닥 위치입니다. 이 노드들이 없어도 거래할 수 있지만 단일 메시에서는 몸체 전체가 움직일 수 있습니다.

<details>
<summary>아티스트용 단서 노드 이름과 장면 고정 방법</summary>

새 감정품에서 위치를 직접 잡으려면 표면에 `clue_`로 시작하는 빈 노드를 놓고 로컬 `+Z`가 물체 밖을 향하게 맞추세요. 예를 들어 `clue_crack`은 회중시계 뒷판의 균열입니다. 미세 단서와 UV 여부는 [기본 물건](src/game/cases.js)과 [추가 물건](src/game/lots/)에서 관리합니다.

| 모델 | `clue_` 뒤에 붙일 ID |
| --- | --- |
| watch | seconds, powder, crack, serial |
| lighter | glass, wick, lamp_oil, rota |
| camera | lens, bulb, film, flash |
| jewel_box | port, wax, lock, crest, stolen |
| dagger | plate, blade_crown, cord, manifest, blade_dye |
| perfume | label, stopper, violet, lot, bottle_dye |
| chalice | brine, fiber, sign, vault, blood, time |
| ring | monogram, jade, glove, pass, ring_dye, ring_blood |
| mask | ruby_seal, rouge, cord_end, ball_time, pass_dye, silk_cut |

일반 플레이에서는 무작위로 하나씩 고릅니다. 다시하기를 누르면 각 손님은 직전 방문과 다른 물건을 가져옵니다. 특정 장면을 확인할 때는 주소 끝에 아래와 같이 `lots` 쿼리를 붙이세요.

- [회중시계 → 보석함 → 성배](http://localhost:3000/?lots=watch,jewel_box,chalice)
- [라이터 → 단검 → 반지](http://localhost:3000/?lots=lighter,dagger,ring)
- [카메라 → 향수병 → 가면](http://localhost:3000/?lots=camera,perfume,mask)

</details>

## 빌드와 ZIP 생성

개발에는 Node.js 22 이상과 Python 3.10 이상을 권장합니다. Three.js, 디코더, 글꼴, 배경은 로컬 파일에 포함됩니다. 효과음과 빗소리는 Web Audio API로 합성합니다.

```sh
npm ci
npm run build
npm test
npm run package
python3 tools/package.py --http-only
python3 tools/package.py --update-only
python3 tests/archives.py
```

| 결과물 | 용도 |
| --- | --- |
| `assets/game.min.js` | `src/main.js`와 Three.js, Draco, Meshopt 디코더를 포함하는 정적 번들 |
| `dist/Pawnshop-Noir-Chapter-Zero-v2.1.zip` | 직접 열기 및 정적 서버 겸용. `assets/offline/` 아래에 모델별 사본도 있어 브라우저가 로컬 GLB 접근을 차단해도 실행 가능 |
| `dist/Pawnshop-Noir-Chapter-Zero-v2.1-web.zip` | 정적 웹 서버 전용. 중복 사본을 빼고 GLB만 포함 |
| `dist/Pawnshop-Noir-v2.1-update.zip` | 기존 v2 폴더에 덮어쓰는 세 파일. 단독 실행하려면 위의 전체 ZIP 중 하나를 사용 |

`npm run package`가 번들도 갱신합니다. 일반 웹 요청에서는 오프라인 사본을 받지 않습니다. 첫 손님과 감정품만 미리 읽고 이후 방문의 모델은 앞선 거래를 정산할 때 불러옵니다. `tests/archives.py`는 이 릴리스의 [모델 명세](docs/model-manifest.json)와 압축본을 비교하므로 새 모델을 배포할 때는 명세도 갱신하세요.

### 고화질 원본으로부터 웹 모델 다시 만들기

일반 플레이에는 이 단계가 필요 없습니다. 아래는 같은 구조의 원본 Tripo GLB 17종을 다시 처리하려는 경우입니다. 입력 폴더와 출력 폴더를 분리합니다.

```sh
npm ci --prefix tools/optimize
node tools/optimize/pack.mjs /path/to/originals/assets/models dist/converted
```

원본과 변환본의 SHA-256, 용량, 삼각형 수, 텍스처 폭을 `manifest.json`에 기록합니다. 잘못된 접선 속성만 제거하고 UV, 노멀, 금속성, 거칠기 맵을 유지합니다. 웹용은 Draco와 4:4:4 JPEG를 사용하며 모델 전체에 걸쳐 원본 삼각형 3,345,592개가 남습니다. 천칭과 접시 위 소품은 움직일 때, 저성능 환경에서, 또는 여러 개가 쌓일 때 같은 정점과 재질을 쓰는 별도의 간소화된 삼각형 목록을 사용합니다.

변환 결과를 검토한 뒤 `.glb`는 `assets/models/`, 명세는 `docs/model-manifest.json`에 넣습니다. 아래 도구로 소품 버튼과 참고 이미지도 다시 렌더링할 수 있습니다. 의존성 설치와 테스트 명령은 [검증 기록](docs/QA.md)에 정리했습니다.

```sh
npx playwright install chromium
SPRITES_ONLY=1 node tools/references.mjs
MODELS=/path/to/originals/assets/models OUTPUT=dist/references node tools/references.mjs
```

## 출처와 라이선스

- 고양이 4명, 감정품 9개, 천칭과 비밀 거래용 물건 3개는 이 프로젝트를 위해 제공된 Tripo GLB를 사용했습니다. [모델 명세](docs/model-manifest.json)에서 버전과 파일 해시를 확인할 수 있습니다.
- `assets/rainy-district.png`와 `assets/night-shift.png`는 프로젝트용으로 이미지 생성 도구를 사용해 제작했습니다. 카운터, 스탠드, 단서, 저울의 봉인 주머니와 대체 모델은 코드로 렌더링합니다.
- [Three.js](assets/Three-LICENSE.txt)와 [meshoptimizer](assets/Meshoptimizer-LICENSE.txt)는 MIT, [Draco](assets/Draco-LICENSE.txt)는 Apache 2.0 라이선스를 따릅니다. [Cinzel](assets/fonts/Cinzel-OFL.txt), [Noto Sans KR](assets/fonts/NotoSansKR-OFL.txt), [Noto Serif KR](assets/fonts/NotoSerifKR-OFL.txt)은 SIL Open Font License 1.1로 제공됩니다. 해당 라이선스를 ZIP에 포함합니다.
