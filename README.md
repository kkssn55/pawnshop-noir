# Pawnshop Noir: Chapter Zero

> 자정까지 갚아야 할 돈은 $1,500. 금고에 든 돈은 $1,200. 손님은 셋. 경찰은 물건의 번호를 원하고, 조직은 빈 장부를 원한다.

**Tripothon S1.5 Game Jam · v4.3.0 · 한국어 / English · HTML + Three.js**

[잼 개발 일지 · Devlog](docs/DEVLOG.md) · [영어 더빙과 재생 검수 · English voices](docs/Dubbing.md)

비 오는 밤, 마피아가 찾는 목격자가 금붙이를 맡기러 왔다. 그가 거짓말을 했다는 걸 입증하면 값을 깎을 수 있다. 그런데 그 이야기를 끝까지 듣고도 아침에 문을 열 수 있을까?

[실시간 연출과 검수 기록](docs/Release430.md) · [51개 모델 비교표](docs/Models430.csv) · [교체 후보와 근접 검수 기준](docs/Retakes430.csv)

## 열기

- **바로 열기용** `Pawnshop-Noir-Chapter-Zero-v4.3.0.zip`을 전부 풀고 최상위 `index.html`을 여세요. 로컬 파일과 WebGL 2를 허용하는 데스크톱 브라우저가 필요합니다. 조직 정책으로 로컬 HTML 열기가 차단된 환경에서는 웹 버전을 사용하세요.
- **웹 배포용** `Pawnshop-Noir-Chapter-Zero-v4.3.0-web.zip`은 압축을 풀어 정적 호스팅에 올리거나 HTML 게임으로 업로드하세요. 휴대폰에서는 이 버전의 웹 주소를 여세요. 두 ZIP 모두 루트에 `index.html`이 있습니다.
- **저장소에서 실행**할 때는 번들과 모델이 포함되어 있으므로 Node.js로 `node tools/serve.mjs`를 실행하고 [localhost:3000](http://localhost:3000/)을 여세요. 서버가 없는 PC에서는 바로 열기용 ZIP을 사용하세요.

### 목소리와 자막

음성 포함 빌드에서는 도입과 첫 가격 제시, 대면과 협박, 17번 금고, 자정 전화, 돌발 사건, 다섯 결말에만 영어 음성이 나옵니다. **설정 → 핵심 장면 영어 더빙**에서 목소리만 끌 수 있습니다. 한국어와 영어는 자막 및 메뉴 언어입니다. 상단 스피커는 장면 음악과 효과음을 포함한 전체 소리를 제어합니다.

처음 영업을 시작하면 프롤로그에서 루카의 첫인사로 이어집니다. 표지의 파형으로 프롤로그를 먼저 들었다면 첫인사부터 시작합니다. **다음 구절** 또는 →로 다음 발화 시점으로 이동할 수 있습니다. 마지막 구절에서 **다음 대사**를 누르면 다음 녹음이 시작됩니다. **건너뛰기** 또는 Esc는 남은 대사와 연출을 모두 멈추고 거래 화면으로 돌아갑니다. P로 일시정지하거나 다시 재생할 수 있습니다. **설정 → 시네마틱 장면**을 끄거나 기기에서 동작 줄이기를 켜면 원래 대화창에서 읽을 수 있습니다.

감정 중에는 성배의 금고 단서, 돌발 사건과 시간 초과에만 음성이 나옵니다. 컷신이 뜨면 감정 시간은 멈추고, 화면을 닫으면 남은 시간부터 이어집니다. 대면과 전화의 선택 시간은 음성이 끝나거나 장면을 건너뛴 뒤에 시작됩니다. 동작 줄이기를 켜면 대사를 듣는 중에도 답을 고를 수 있습니다.

MP3는 별도 관리합니다. 소스만 설치하면 자막과 게임 효과음으로 플레이할 수 있습니다. 새 녹음 ZIP이 있다면 깨끗한 작업 폴더의 저장소 루트에서 다음 명령으로 적용합니다. 음성이 포함된 플레이 ZIP에는 이미 적용돼 있습니다.

```sh
python3 tools/voices.py /path/to/pawnshop-key-scenes94-cinematic.zip
python3 tools/voices.py
```

설치 시 [핵심 장면 목록](src/voice/key-scenes.json)과 녹음본 94개(10,677,103바이트)를 검증합니다. 이전 빌드에 업데이트를 덮어쓰면 이전 MP3가 남을 수 있습니다. 용량을 줄이려면 새 웹 ZIP을 빈 폴더에 푸세요.

### English quick start

Extract the offline ZIP and open `index.html`, or run `node tools/serve.mjs` and open [localhost:3000](http://localhost:3000/). Use the web ZIP for static hosting. Non-Korean browsers start in English. Switch languages in the top-right settings.

English voices play in both text languages for the prologue and first offers, confrontations, Vault 17, the midnight call, incidents and endings. The first shift opens with the prologue. Use Next phrase or Right Arrow to jump to the next recorded beat. Next line advances to the following take. Skip or Esc returns to the counter. P pauses and resumes. Turn off Cinematic scenes in Settings to keep the transcript on screen. Use **Settings → English voices · Key scenes** to mute dialogue independently. Routine conversations, examination, bargaining and **My choices → Interview transcripts** use text only. See the [94 selected IDs](src/voice/key-scenes.json) and [local voice installation](docs/Dubbing.md). A checkout without the recordings remains playable with subtitles.

The prologue, three visits, handoffs and five endings use the same real-time WebGL set. Follow Luca through the front door. When he offers the camera, pinch or scroll to read the lens, drag to turn it, and use UV on the back. A first visit decodes the original high-density meshes, prepares the maps and compiles the scene before Start becomes available. The desktop direct-open package loads one script per model. Serve the web package from HTTP(S). A WebGL 2 browser with hardware acceleration is recommended.

**You have three customers to make $300 before midnight.** Drag an item into the light, zoom and look for signs of tampering. Under UV, move the beam over a serial, tap the digits, rub across the paper and read the print. Check all three digits against the police bulletin. At the table, pair a claim with an exhibit or go straight to a deal. Revealing a private print can cost you protection later. Sometimes silence is a decision.

## 한밤의 영업

루카, 마라, 비토가 각각 세 물건 중 하나를 맡깁니다. 첫 질문으로 사연을 듣고, 감정 중엔 물건에 집중하세요. 같은 물건도 다음 밤엔 수배 번호가 달라집니다. 세 손님의 **27가지 물건 조합**마다 최소 한 개의 수배품과 한 자리만 다른 물건이 있습니다.

1. **감정 60초** — 회전하고 확대해 빛이 닿는 각도를 맞춘 뒤 흠집과 각인을 누르세요. 기록을 읽거나 추가 질문을 할 때는 시계가 멈춥니다. 힌트는 4초를 씁니다. 돌발 상황은 8초 동안만 남습니다. 시간이 다 되면 루카는 물건을 낚아채고, 이후 손님은 추가 반박을 거부합니다.
2. **번호 복원** — 경찰 수배 전단에서 번호 위치를 확인합니다. UV로 확대하고, 숫자가 나타나면 눌러 종이를 좌우로 문지르세요. 탁본을 뜰 때도 시계는 갑니다. 숫자를 잘못 읽으면 5초를 잃습니다.
3. **검사** — 자석이나 산성 시약을 고르고 A·B·C 지점의 상태를 살피세요. 철심이나 도금이 드러나면 증거가 됩니다. 멀쩡한 진품을 손상하면 20초와 배상금을 잃습니다.
4. **협상** — 찾은 증거는 감정 기록에만 쌓입니다. 가격은 그대로입니다. 협상에서 손님의 진술과 증거를 짝지어 **반박**을 눌러야 가격이 내려갑니다. 찾지 못한 증거와 근거 없는 진술은 잠깁니다. 틀리면 증거를 잃고 평판이 한 칸 내려갑니다. 두 번 틀리면 거래 결정만 가능합니다. 한 번도 반박하지 않았다면 감정으로 돌아갈 수 있습니다.
5. **거래** — 증거가 없어도 매입하거나 돌려줄 수 있습니다. 진품을 확인하면 허세로 후려칠 수 있습니다. 탁본을 확보하면 신고할 수 있고, 탁본을 비공개로 남겨 뒀다면 조직에 빼돌릴 수도 있습니다. 수배품 매입은 경찰의 주목을 끕니다. 진품임을 확인했다면 가치와 위험이 함께 커집니다.
6. **문밖과 전화** — 거래 뒤에는 목격자의 운명을 결정합니다. 선택 시간은 16초입니다. 먼저 누구를 살렸는지, 어떤 진술을 받았는지가 다음 손님의 말과 선택지를 바꿉니다. 자정에는 기록을 충분히 읽은 뒤 전화를 받으세요. 수화기를 든 순간부터 18초입니다. 침묵해도 다음 장면으로 이어집니다.

| 협상 테이블 | 수배 번호 복원 | 거래 뒤의 선택 |
| --- | --- | --- |
| ![진술과 증거를 맞춰 반박하기](docs/422-evidence.jpg) | ![탁본 읽기](docs/night-rubbing.jpg) | ![비토의 재등장](docs/422-vito.jpg) |

정면에서 16초 안에 연속 정밀 감정하면 ×1.5, ×2 배율로 수당이 늘어납니다. 연속 감정 중 30초 이상을 남기고 반박에 성공하면 손님당 한 번 $100~200을 받습니다.

<details>
<summary>결말을 바꾸는 조건과 다시 플레이할 때 남는 것 · 스포일러</summary>

- **경찰과 조직**의 게이지가 별개입니다. 일치하는 번호를 신고하면 경찰 −2, 조직 +2입니다. 거짓 신고에는 $125 벌금이 있습니다. 번호를 지우고 빼돌리면 경찰 +2, 조직 −1이 되고 조직이 장부 사본을 쥡니다.
- **17번 금고**에 관한 위험한 진술을 두 명 이상에게 받아내면 비토가 돌아섭니다. 세 명 모두 입을 열게 했다면 형사에게 비토의 자백을 들려줄 수 있습니다. 대가를 받고 증거를 넘기면 숨겨 둔 탁본도 잃습니다.
- **마지막 전화**에서 일치하는 비공개 탁본은 보호와 $120으로 바꿀 수 있습니다. 틀린 번호를 읽으면 체포됩니다. 반박에 썼거나 신고·말소·매각한 탁본은 사용할 수 없습니다. 이전 선택에 따라 배표, 도청 기록, 비토의 자백도 쓸 수 있습니다.
- **다섯 결말**은 자정의 선택까지 반영합니다. 조직 4칸은 입막음, 경찰 4칸은 현행범입니다. 두 위험이 모두 가득 차면 조직이 먼저 들어옵니다. 그 외에는 빚이 모자라거나 후려치기를 두 번 들키면 붉은 낙인, 조직에 약점이나 계약이 남으면 보스의 거래, 나머지는 빚 청산 성공입니다.
- **내가 쓴 장부**에서 손님 세 명 중 한 명을 다시 만나거나 마지막 전화로 돌아갑니다. 물건과 수배 번호는 같고 돈·위험·진술·증거는 선택한 시점으로 돌아갑니다. 같은 상대에게 같은 허세를 반복해도 주사위는 한 번만 굴립니다. 다른 증거로 성공 확률을 바꿔 보세요.
- 이 네 시점은 해당 밤을 마치고 새 게임을 시작하기 전까지 사용할 수 있습니다. 이미 본 분기와 결말은 브라우저에 남고, 새로운 밤에는 증거와 해금 조건이 초기화됩니다.

![엔딩 뒤에 펼치는 한밤의 장부](docs/night-chart.jpg)

</details>

### 조작

감정 수첩에서 **정밀 보기**를 켜면 카메라의 앞면·뒷면 각인과 재질을 2.38배로 볼 수 있습니다. 단검은 1.62배, 다른 물건은 1.91배입니다. 같은 전경 렌더와 조명을 유지하고, 확대된 위치에서 단서를 바로 누를 수 있습니다. 감정대로 돌아오면 이전 배율과 마지막으로 돌린 각도가 남습니다. 정밀 보기에서도 60초는 계속 흐릅니다.

| 기능 | 마우스와 터치 | 키보드 |
| --- | --- | --- |
| 회전 · 뒤집기 | 드래그 · 빈 곳 더블탭 또는 뒤집기 | 방향키 · `F` |
| 정밀 보기 · 감정대로 | 수첩의 돋보기 · 감정대로 | `Z` · `Esc` |
| 정밀 보기 중 이동 | `Shift` + 드래그 또는 두 손가락을 함께 이동 | `Shift` + 방향키 |
| 확대 · 초기화 | 휠, 두 손가락, 확대 버튼 · 회전 버튼 | `+` / `−` · `R` |
| 조명 변경 | 스탠드 / UV | `1` / `2` 또는 `U` |
| UV 탐색 · 탁본 | 마우스 이동 또는 꾹 누르고 훑기 · 종이를 좌우로 문지르기 | 탁본 창에서 `Space` |
| 물리 검사 | 자석 또는 시약 → 부위 → 검사 | `3` / `4` · `A` / `B` / `C` · `Enter` · `Esc`로 취소 |
| 증거 · 협상 | 기록이나 진술을 선택하고 반박 | `Tab` 이동 후 `Enter` |
| 장면 재생 | 소리, CC, 건너뛰기. 일시정지 후 막대로 탐색 | `P` 정지·재생 · `Esc` 건너뛰기 |
| 설정 · 화면 | 우상단 소리, 전체화면, 설정 | `Esc` 취소 / 닫기 / 전체화면 종료 |

브라우저 언어가 `ko`로 시작하면 한국어, 그 밖에는 영어로 시작합니다.

### 휴대폰 전체화면

- **가로로 돌린 뒤 시작을 누르세요.** 휴대폰과 터치 태블릿은 세로에서 안내 화면만 보입니다. 세로로 돌리면 감정 시간과 음성, 컷신이 함께 멈춥니다. 가로로 돌아오면 이어집니다. 직접 멈춘 영상은 재생을 눌러야 합니다.
- 지원하는 브라우저에서는 처음 시작할 때 전체화면을 요청한 뒤 가로 방향 잠금을 시도합니다. 화면 상단 버튼으로 전체화면을 종료하거나 다시 요청할 수 있습니다. 다른 사이트 안에서 열 때는 호스트가 iframe에 `allow="fullscreen"`을 허용해야 할 수 있습니다.
- **iPhone Safari에서 주소창이 남으면** 전체화면 버튼을 누르고 안내 영역을 위로 쓸어 올리거나 페이지 메뉴에서 **도구 막대 가리기**를 선택하세요. **공유 → 홈 화면에 추가** 후 아이콘으로 열어도 됩니다. 게임은 주소창 높이와 화면의 안전 영역을 반영합니다. 브라우저가 창 확장이나 방향 잠금을 차단할 때 페이지에서 이를 강제할 수 없습니다.

### 장면과 로딩

- 영업 준비 중에는 외관과 루카부터 불러옵니다. 첫 손님과 감정품, 실내, 그림자와 조명 재질을 준비한 뒤 시작 버튼이 켜집니다. 준비가 끝나고 처음 조작할 수 있을 때부터 감정 시간 60초를 셉니다.
- 큰 모델을 HTTP로 받을 때 파일 크기가 확인되면 전송량을 표시합니다. 수신이 이어지는 동안에는 총 210초를 넘겨도 전송을 계속합니다. 서버가 강한 ETag와 바이트 범위를 지원하면 연결이 끊어진 파일의 남은 부분을 한 번 요청합니다. 다른 버전의 앞뒤를 섞지 않습니다.
- 시작 화면에서 이어지는 [카메라 경로](src/live/rail.js)는 루카를 따라 문을 지나 전화기와 장부를 훑습니다. [연출 제어](src/live/director.js)가 대사와 물건을 건네는 동작을 연결합니다. 결말 다섯 편도 같은 가게에서 렌더합니다.
- 손님과 물건에는 원본 삼각형을 그대로 사용합니다. [가게 원경](src/live/composite.js)은 가로와 세로를 절반으로 렌더링합니다. 문틀과 계산대가 가리는 범위는 기기 해상도에서 원래 모델의 깊이로 계산합니다. 얼굴과 감정품은 기기 픽셀 비율로 그립니다. 멈춘 시점에서 물건만 돌리면 마지막으로 그린 실내를 그대로 유지합니다.
- [전경에서 사용하는 부위](docs/Inserts430.csv)도 원본과 비교했습니다. 비토가 쓰는 모자는 손님을 맞기 전에 원본 옷걸이에서 분리합니다. 가게 뒤에는 원경용 옷걸이를 둡니다. 지폐의 그림은 가상의 도안입니다.
- [다음 손님 준비](src/live/counter.js)는 이번 감정이 시작될 때 진행합니다. 빠르게 넘긴 경우 새 손님이 준비될 때까지 현재 손님에게 시선을 두고, 지폐를 내려다보는 사이 인물을 교대합니다.
- WebKit에서는 RGBA 색을 확인합니다. 지원하는 그래픽 장치에서는 원본 크기의 텍스처를 ASTC 또는 BC7으로 올립니다. 기기에서 그래픽 컨텍스트를 잃으면 게임 시계를 멈추고 모델을 다시 준비합니다.
- 제목, 대사 장면, 감정과 결말은 동영상이나 배경 스틸을 요청하지 않습니다. 구 버전의 촬영 파일은 과거 빌드 기록으로만 보관됩니다.

두 브라우저에서 같은 각도로 그림을 확인하는 방법입니다. `CAPTURE`를 지정하면 PNG와 수치 기록을 그 폴더에 남깁니다. 그래픽 장치 초기화는 이 검사용 브라우저의 탭 안에서만 일어납니다.

```bash
LOSS=1 REVISIT=1 node tests/instruments.mjs
BROWSER=webkit TOUCH=1 LOSS=1 node tests/wardrobe.mjs
node tests/till.mjs
```

## Tripo 모델 51종

| 확인한 원본 | 게임 파일 | 삼각형 | 원본 → 웹 바이트 |
| --- | --- | ---: | ---: |
| `hd_gangster_cat.glb` | `luca.glb` | 4,990,778 | 185,295,116 → 29,291,160 |
| `hd_black_cat_female.glb` | `mara.glb` | 4,995,940 | 183,392,100 → 26,961,684 |
| `hd_vito.glb` | `vito.glb` | 4,812 | 4,410,272 → 4,233,876 |
| `hd_owner.glb` | `boss.glb` | 4,338 | 4,690,436 → 4,508,700 |

원본과 배포본의 [해시와 해상도](docs/masters.json), [이전 버전 및 원경 비교](docs/Models430.csv)를 함께 관리합니다. 환경 28종과 거래실 6종의 슬롯은 [dressing.json](src/dressing.json)과 [salon.json](src/salon.json)의 키입니다. 이 파일에 남아 있는 과거 제작 한도는 현재 근접 렌더 품질과 무관합니다. 진열장은 51종을 하나씩 불러옵니다. 비토와 주인은 보유한 고양이 원본부터 형태가 단순합니다. [교체가 필요한 원본](docs/Release430.md)을 확인하세요.

### 인물과 감정품, 저울 17종

대소문자를 지켜 [표준 파일명](src/slots.json)으로 `assets/models/`에 넣으세요. 동일 슬롯의 원경 사본이 있는 가구는 `assets/distance/`도 확인하세요. 인물이나 감정품을 이 디렉터리에 넣으면 패키징이 중단됩니다. [Tripo 제작 수첩](docs/Tripo-Guide.md)에서 영문 프롬프트와 재질 지침을 볼 수 있습니다.

| 등장 장면 | 인물 | 물건 |
| --- | --- | --- |
| 1 · 말단 조직원 | `luca.glb` | `watch.glb` 회중시계 · `lighter.glb` 황동 라이터 · `camera.glb` 카메라 |
| 2 · 밀수꾼 | `mara.glb` | `jewel_box.glb` 골동품 보석함 · `dagger.glb` 단검 · `perfume.glb` 향수병 |
| 3 · 마피아 간부 | `vito.glb` | `chalice.glb` 성배 · `ring.glb` 인장 반지 · `mask.glb` 야회 가면 |
| 진열장 | `boss.glb` | `scale.glb` 천칭 · `fake_gem.glb` 가짜 보석 · `broken_watch.glb` 고장 난 손목시계 · `scrap_iron.glb` 쇳덩이 |

- 서버에서 모델을 바꾼 후에는 브라우저와 호스팅 캐시를 갱신하세요. 직접 열기용은 ZIP을 다시 만들어야 합니다. 주요 모델이나 맵이 손상되면 장면 진입을 중단하고 재시도 안내를 표시합니다.
- `cat_1.glb`, `cat_2.glb`, `cat_3.glb`는 순서대로 루카, 마라, 비토에 대응합니다. `item_1.glb`, `item_2.glb`, `item_3.glb`는 회중시계, 보석함, 성배에 해당합니다. 반지는 `signet.glb`도 사용할 수 있습니다. 표에 있는 파일을 먼저 읽으므로 구버전 이름으로 교체할 때는 해당 표준 이름의 파일을 다른 곳에 보관하세요.
- GLB 2.0에 메시와 텍스처를 모두 포함하세요. 위쪽은 `+Y`, 정면은 `+Z`입니다. 일반 glTF 메시, Draco와 Meshopt 압축을 지원합니다. 외부 텍스처나 `.bin`을 참조하거나 KTX2 디코더를 필수로 요구하는 파일은 사용할 수 없습니다.
- 제공된 17종은 Tripo 노드 ID를 식별해 [전용 보정](src/scene/tripo.js)을 적용합니다. 예를 들어 보석함의 잠금쇠가 앞을 향하고, 단검은 칼끝이 위를 향하며, 회중시계는 사슬 대신 문자판을 중심으로 돕니다. 네 고양이의 머리와 재킷, 주인의 시계와 장부, 천칭 접시는 실행 중에 관절을 붙여 움직입니다. 다른 모델은 크기를 자동으로 맞추고 광선으로 표면을 찾습니다.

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

지워진 등록 번호는 [물건별 기준면](src/game/ledger.js)의 원래 단서에 붙습니다. 예를 들어 회중시계는 뒷판의 균열, 가면은 왼쪽 끈입니다. 해당 단서의 위치를 옮기면 UV 인장도 따라갑니다.

검사 부위도 빈 노드 `site_magnet` 또는 `site_acid`로 지정할 수 있습니다. 검사 도구의 부위와 반박의 근거는 [src/game/testimony.js](src/game/testimony.js)에 있습니다. 부위의 `x`, `y`는 정면을 기준으로 왼쪽 아래가 (0, 0), 오른쪽 위가 (1, 1)인 비율입니다. 이 위치에서 실제 표면으로 광선을 쏘므로 방향과 크기가 크게 다른 모델로 교체했다면 좌표도 확인하세요.

일반 플레이에서는 무작위로 하나씩 고릅니다. 다시하기를 누르면 각 손님은 직전 방문과 다른 물건을 가져옵니다. 특정 장면을 확인할 때는 주소 끝에 아래와 같이 `lots` 쿼리를 붙이세요.

- [회중시계 → 보석함 → 성배](http://localhost:3000/?lots=watch,jewel_box,chalice)
- [라이터 → 단검 → 반지](http://localhost:3000/?lots=lighter,dagger,ring)
- [카메라 → 향수병 → 가면](http://localhost:3000/?lots=camera,perfume,mask)

</details>

## 빌드와 ZIP 생성

개발에는 Node.js 22 이상과 Python 3.11 이상을 권장합니다. Three.js, 디코더, 글꼴, 배경은 로컬 파일에 포함됩니다. 빗소리, 16마디의 재즈 연주, 심장박동과 도구별 효과음을 Web Audio API로 합성합니다. 첫 입력으로 오디오를 열고, 재생이 차단되면 무음으로 진행합니다.

```sh
npm ci
npm run build
npm test
python3 tools/package.py
python3 tools/package.py --http-only
python3 tests/archives.py
```


| 파일 | 구성 |
| --- | --- |
| `dist/Pawnshop-Noir-Chapter-Zero-v4.3.0.zip` | 데스크톱에서 바로 열기. 69개 모델을 개별 지연 로딩 스크립트로 보관 |
| `dist/Pawnshop-Noir-Chapter-Zero-v4.3.0-web.zip` | 정적 웹 서버. 원본 기준 GLB 51개와 원경 전용 GLB 18개 |

두 패키지 모두 첫 진입에 필요한 모델을 골라 읽습니다. 별도 설치한 더빙만 패키지에 들어갑니다. `python3 tests/archives.py`는 각 슬롯의 바이트와 ZIP 내 전체 파일 목록을 검사합니다.

### 브라우저 검수

로컬에서 `npm start`를 실행하면 일반 플레이와 기기 측정을 같은 서버에서 볼 수 있습니다.

- [회전·UV 성능](http://localhost:3000/?fps=1)에서 측정 시작을 누르면 회전 중 제출한 프레임의 평균 FPS, 가장 긴 프레임의 환산 FPS, P95 소요 시간을 표시합니다.
- [카메라와 도입부 전체](http://localhost:3000/?fps=1&tour=1&lot=camera)는 프롤로그를 생략하지 않습니다. 평균과 최저 FPS는 새 3D 화면을 제출한 간격으로 계산합니다. 배경과 물건이 같은 시점에 갱신되면 한 프레임으로 셉니다. 최대 간격과 해당 구도는 결과 JSON의 `entrance.longestMs`, `longestShot`, `longestAtMs`에서 확인할 수 있습니다. `longestCallbackMs`는 그림이 그대로인 동안에도 호출되는 브라우저 콜백 사이의 최장 시간입니다. 측정 중 세로로 돌리거나 앱을 바꾸면 중단합니다. 결과 JSON은 이 기기에만 저장됩니다.
- 같은 기기에서 [배경 1배](http://localhost:3000/?fps=1&room=full)와 [게임 설정 0.5배](http://localhost:3000/?fps=1)를 비교할 수 있습니다. 측정 뒤 JSON을 저장하고 아래 링크로 배경 크기만 바꿔 재실행하세요. 두 번째 측정은 브라우저 캐시가 따뜻해질 수 있으므로 첫 로딩을 비교할 때는 새 브라우저 프로필을 쓰고 실행 순서도 바꿔 봅니다. `room=full`은 `fps=1`로 연 측정 화면에서만 동작합니다.
- [진열장 검사](tests/vault.mjs)는 3D 모델을 하나씩 열어 화면에 보이는지 확인합니다. `MASTERS=1`을 지정하면 화면 버퍼 크기와 [원본 삼각형 수](docs/masters.json)도 대조합니다. `ALL_SHOTS=1`은 모델별 화면을 저장합니다.
- [진열장 원본 대조](tests/master-views.mjs)는 `ORIGINAL`에 슬롯 이름으로 모은 원본 폴더를 지정하고 실행합니다. `python3 tools/check-views.py test-results/masters`로 [64개 구도의 실루엣과 색 차이](docs/Views430.csv)를 다시 잴 수 있습니다. 이 검사는 실제 조명과 재질을 양쪽에 똑같이 적용합니다.
- [정밀 보기 검사](tests/macro.mjs)는 같은 물건을 확대하고 UV로 뒷면의 시각을 발견해 한 가지 협상 증거만 열리는지 확인합니다. `BROWSER=chromium TOUCH=1`로 실행하면 두 손가락 이동도 검사합니다. [전체 녹화](tests/record.mjs)에 `ORBIT=1`을 지정하면 물건을 360도 돌리면서 시각, 회전각, 버퍼 해상도와 남은 시간을 기록합니다.
- [배경 비교](tests/room-ab.mjs)에 `EDGES=1 LOOPS=3`을 지정하면 속도 측정이 끝난 뒤 배경의 깊이를 유지한 채 색을 흑백으로 바꿔 검사합니다. `python3 tools/check-edges.py test-results/room-ab`로 외곽의 색과 가림 범위를 비교합니다. 전경 내부나 안쪽 외곽선의 RGB, 또는 가림 범위가 바뀌면 실패합니다. `COST=1 LOOPS=4`는 같은 렌더러에서 이전의 원경 깊이 확대 방식과 기기 해상도 깊이 방식을 교대로 측정합니다.
- [GPU 텍스처 비교](tools/optimize/surface/compare-mips.py)는 이전 인코더와 새 인코더를 같은 RGBA 입력에 적용합니다. `git show fa9521e:src/live/blocks.bin > reference.wasm` 실행 후 `python3 tools/optimize/surface/compare-mips.py reference.wasm > mips.csv`로 모든 축소 단계의 바이트를 대조합니다. Python에 Pillow, NumPy, texture2ddecoder 1.0.6이 필요합니다.
- [실시간 도입 장면](tests/record.mjs)의 시각 대조와 별도로 [각 시점의 화면](tests/opening-references.mjs)을 그려 [녹화와 대조](tools/register-opening.py)할 수 있습니다. [검수 방법과 한계](docs/Release430.md)를 참조하세요.
- [모델 재개 시험](tests/delivery.mjs)은 의도적으로 로컬 HTTP 연결을 끊습니다. `SLOW_LINK=1`을 지정하면 224초에 걸쳐 루카 모델을 보냅니다. 이 과정에서 WebKit의 연결 중단 로그가 나옵니다.
- [회전 중 전송 검사](tests/priority.mjs)는 첫 손님의 카메라를 드래그하고 다음 손님이 준비될 때까지 WebGL 호출과 조작 시각을 기록합니다.
- [완주 스크립트](tests/night.mjs)는 실제 조작으로 감정과 협상, 결말을 확인합니다. `SHOWCASE=1`과 `VARIANT=0`, `1`, `2`를 조합해 세 번 실행하면 아홉 물건을 확대하고 UV로 돌려봅니다. `GAME_ROOT`로 웹 ZIP을 푼 폴더를 지정할 수 있습니다. WebKit 테스트에는 Playwright의 Linux 의존성이 필요합니다.

```sh
npx playwright install chromium webkit
DESKTOP=1 node tests/device.mjs
BROWSER=webkit DPR=2 node tests/device.mjs
DESKTOP=1 LOT=camera node tests/device.mjs
MASTERS=1 ALL_SHOTS=1 node tests/vault.mjs
node tests/priority.mjs
ROUTE=clean VARIANT=2 PLAY=1 node tests/night.mjs
BROWSER=webkit IPHONE=1 ROUTE=hook PLAY=1 node tests/night.mjs
```

### 원본 대조와 재현

파일을 표준 슬롯명으로 준비하고 별도 디렉터리에서 변환합니다. [변환기](tools/optimize/masters.mjs)는 Draco를 적용한 뒤 다시 디코딩하여 원본의 모든 삼각형과 정점 순서, UV, 법선, 이미지 해시를 대조한 파일만 씁니다. [검사 도구](tools/model-audit.py)는 기본적으로 Git의 `beece30` 및 현재 체크아웃과 대조합니다. 과거 이력이 없는 작업 폴더에서는 `--base /path/to/old/models`를 사용할 수 있습니다.

```sh
npm ci --prefix tools/optimize
npm --prefix tools/optimize run pack-glbs -- /path/to/originals /path/to/staging
python3 tools/model-audit.py --original /path/to/originals --out comparison.csv
node tools/optimize/compare-masters.mjs /path/to/originals assets/models > geometry.csv
```

[GPU 텍스처 인코더](tools/optimize/surface/blocks.c)는 저장소에 포함된 WebAssembly를 사용합니다. 인코더를 변경할 때는 clang, wasm-ld로 `sh tools/optimize/surface/build.sh`를 실행하고 본편을 다시 빌드합니다. 기존 촬영 도구와 사진 자료의 사용법은 [v4.2.3 당시 README](https://github.com/kkssn55/pawnshop-noir/blob/a9e1585d635aa039b92ed81d467a4f7d93408317/README.md)에 남아 있습니다.

[면별 대조 결과](docs/Geometry430.csv)도 기록했습니다. 압축 전후의 삼각형 순서가 달라져도 같은 방향의 세 꼭짓점을 찾아 한 번씩만 짝지었습니다. 51종에서 15,793,870개가 대응합니다. 메시 최장 축 대비 최대 위치 오차는 3.330 ppm, UV는 4096픽셀 기준 축당 최대 0.03125픽셀, 노멀 각도는 최대 0.01474°입니다. 이 검사는 원본과 디코딩한 GLB의 차이를 측정합니다. 원본 스캔의 완성도나 화면에서의 조명까지 판정하지는 않습니다.

[텍스처 검사표](docs/Surfaces430.csv)는 151장의 원본 이미지 해시와 각각의 GPU 전송 오차를 담았습니다. GLB에 들어 있는 원본 이미지 바이트는 그대로 두고, 게임에 포함된 인코더의 최상위 밉 레벨을 BC7과 ASTC로 각각 압축해 별도로 디코딩했습니다. PSNR은 RGB 기준이며 p99와 peak는 채널 값 0~255 사이의 절대 오차입니다. 이 검사는 화면의 프레임 속도나 기기별 색 변환을 측정하지 않습니다.

```sh
# Python 3, Pillow, NumPy, texture2ddecoder 1.0.6
python3 tools/optimize/surface/audit.py > surfaces.csv
python3 tools/optimize/surface/audit.py camera luca > closeups.csv
```

별도 HD 교체본 5종은 [슬롯 목록](tools/retake-slots.json)에 맞춘 ZIP이나 폴더로 검사할 수 있습니다. Node 변환기와 로컬 모델 검사 도구는 [같은 압축 및 검증 코드](tools/optimize/retake-geometry.mjs)를 씁니다. 게임용과 촬영용 모두 원본 삼각형과 컬러·노멀·금속/거칠기 이미지 세 장을 유지합니다. 스테이징은 게임 파일을 덮어쓰지 않습니다. 아래 마지막 명령은 기존 카메라를 메모리에서 재압축해 검사합니다.

```sh
python3 tools/retakes.py /path/to/new-scans.zip /path/to/new-staging --stage
python3 tests/retakes.py
node tools/optimize/test-preserve.mjs
```

## 출처와 라이선스

- 이전 판의 엔딩 영상과 포스터는 프로젝트 제공 자료로 보관합니다. 이번 게임 ZIP에서는 제외합니다.
- Muse가 Cartesia로 영어 v2와 추가 녹음 36개를 제작하고, 최종판에 쓸 핵심 장면 94줄을 새로 녹음했습니다. [개발 일지](docs/DEVLOG.md)에 배역과 제작 과정을 기록했습니다. 음성 파일은 별도 관리합니다.
- 고양이 4명, 감정품 9개, 천칭과 진열장 물건 3개는 이 프로젝트를 위해 제공된 Tripo GLB를 사용했습니다. [모델 명세](docs/masters.json)에서 버전과 파일 해시를 확인할 수 있습니다.
- 가구, 카운터, 거리와 서류도 프로젝트에 제공된 Tripo 모델입니다. 비토의 모자는 옷걸이에서, 감정 도구는 루페 세트에서, 지폐의 종이는 손 소품에서 분리했습니다. 네온 글씨, 도장, 단서, 빗방울, 먼지와 빛은 런타임 효과입니다.
- [Three.js](assets/Three-LICENSE.txt), [meshoptimizer](assets/Meshoptimizer-LICENSE.txt), [fflate](assets/fflate-LICENSE.txt)는 MIT, [Draco](assets/Draco-LICENSE.txt)는 Apache 2.0 라이선스를 따릅니다. [Cinzel](assets/fonts/Cinzel-OFL.txt), [Noto Sans KR](assets/fonts/NotoSansKR-OFL.txt), [Noto Serif KR](assets/fonts/NotoSerifKR-OFL.txt)은 SIL Open Font License 1.1로 제공됩니다. 해당 라이선스를 ZIP에 포함합니다.
