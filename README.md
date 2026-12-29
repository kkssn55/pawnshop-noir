# Pawnshop Noir: Chapter Zero

> 자정까지 갚아야 할 돈은 $1,500. 금고에 든 돈은 $1,200. 손님은 셋. 경찰은 물건의 번호를 원하고, 조직은 빈 장부를 원한다.

**Tripothon S1.5 Game Jam · v4.2.3 · 한국어 / English · HTML + Three.js**

[잼 개발 일지 · Devlog](docs/DEVLOG.md) · [영어 더빙과 재생 검수 · English voices](docs/Dubbing.md)

비 오는 밤, 마피아가 찾는 목격자가 금붙이를 맡기러 왔다. 그가 거짓말을 했다는 걸 입증하면 값을 깎을 수 있다. 그런데 그 이야기를 끝까지 듣고도 아침에 문을 열 수 있을까?

![첫 거래 직후, 루카는 자신을 쫓아온 검은 차에 관해 털어놓는다.](docs/night-luca.jpg)

## 열기

- **바로 열기용** `Pawnshop-Noir-Chapter-Zero-v4.2.3.zip`을 전부 풀고 최상위 `index.html`을 여세요. 로컬 파일과 WebGL 2를 허용하는 데스크톱 브라우저가 필요합니다. 조직 정책으로 로컬 HTML 열기가 차단된 환경에서는 웹 버전을 사용하세요.
- **웹 배포용** `Pawnshop-Noir-Chapter-Zero-v4.2.3-web.zip`은 압축을 풀어 정적 호스팅에 올리거나 HTML 게임으로 업로드하세요. 휴대폰에서는 이 버전의 웹 주소를 여세요. 두 ZIP 모두 루트에 `index.html`이 있습니다.
- **저장소에서 실행**할 때는 번들과 모델이 포함되어 있으므로 Node.js로 `node tools/serve.mjs`를 실행하고 [localhost:3000](http://localhost:3000/)을 여세요. 서버가 없는 PC에서는 바로 열기용 ZIP을 사용하세요.

### 목소리와 자막

음성 포함 빌드에서는 도입과 첫 가격 제시, 대면과 협박, 17번 금고, 자정 전화, 돌발 사건, 다섯 결말에만 영어 음성이 나옵니다. **설정 → 핵심 장면 영어 더빙**에서 목소리만 끌 수 있습니다. 한국어와 영어는 자막 및 메뉴 언어입니다. 상단 스피커는 영화와 효과음을 포함한 전체 소리를 제어합니다.

처음 영업을 시작하면 프롤로그에서 루카의 첫인사로 이어집니다. 표지의 파형으로 프롤로그를 먼저 들었다면 첫인사부터 시작합니다. **다음 구절** 또는 →로 다음 발화 시점으로 이동할 수 있습니다. 마지막 구절에서 **다음 대사**를 누르면 다음 녹음이 시작됩니다. **건너뛰기** 또는 Esc는 남은 대사와 영상을 모두 멈추고 거래 화면으로 돌아갑니다. P로 일시정지하거나 다시 재생할 수 있습니다. **설정 → 시네마틱 장면**을 끄거나 기기에서 동작 줄이기를 켜면 원래 대화창에서 읽을 수 있습니다.

감정 중에는 성배의 금고 단서, 돌발 사건과 시간 초과에만 음성이 나옵니다. 17번 금고 대면에서는 비토가 증언을 짚을 때마다 실제로 거래한 소품이 나타납니다. 컷신이 뜨면 감정 시간은 멈추고, 화면을 닫으면 남은 시간부터 이어집니다. 대면과 전화의 선택 시간은 음성이 끝나거나 장면을 건너뛴 뒤에 시작됩니다. 동작 줄이기를 켜면 대사를 듣는 중에도 답을 고를 수 있습니다.

MP3는 별도 관리합니다. 소스만 설치하면 자막과 게임 효과음으로 플레이할 수 있습니다. 새 녹음 ZIP이 있다면 깨끗한 작업 폴더의 저장소 루트에서 다음 명령으로 적용합니다. 음성이 포함된 플레이 ZIP에는 이미 적용돼 있습니다.

```sh
python3 tools/voices.py /path/to/pawnshop-key-scenes94-cinematic.zip
python3 tools/voices.py
```

설치 시 [핵심 장면 목록](src/voice/key-scenes.json)과 녹음본 94개(10,677,103바이트)를 검증합니다. 이전 빌드에 업데이트를 덮어쓰면 이전 MP3가 남을 수 있습니다. 용량을 줄이려면 새 웹 ZIP을 빈 폴더에 푸세요.

### English quick start

Extract the offline ZIP and open `index.html`, or run `node tools/serve.mjs` and open [localhost:3000](http://localhost:3000/). Use the web ZIP for static hosting. Non-Korean browsers start in English. Switch languages in the top-right settings.

English voices play in both text languages for the prologue and first offers, confrontations, Vault 17, the midnight call, incidents and endings. The first shift opens with the prologue. Use Next phrase or Right Arrow to jump to the next recorded beat. Next line advances to the following take. Skip or Esc returns to the counter. P pauses and resumes. Turn off Cinematic scenes in Settings to keep the transcript on screen. Use **Settings → English voices · Key scenes** to mute dialogue independently. Routine conversations, examination, bargaining and **My choices → Interview transcripts** use text only. See the [94 selected IDs](src/voice/key-scenes.json) and [local voice installation](docs/Dubbing.md). A checkout without the recordings remains playable with subtitles.

The room, guest poses and first handoff use pre-rendered views of the Tripo models. The item becomes fully interactive when you rotate, zoom, test it or switch to UV. The collection still shows the original GLBs. The inspection clock starts after preparation. You can press **Continue now** on a slow connection. Your final choice loads one native MP4. Use CC for subtitles, P to pause and scrub, Esc to skip. Caught Red-Handed and Silenced use temporary pre-rendered Tripo clips pending the two [Flow exports](docs/Flow-Shots.md).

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

| 기능 | 마우스와 터치 | 키보드 |
| --- | --- | --- |
| 회전 · 뒤집기 | 드래그 · 빈 곳 더블탭 또는 뒤집기 | 방향키 · `F` |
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

- PC와 모바일에서 카운터 배경, 손님의 두 조명과 표정, 물건을 건네는 첫 자세는 실제 Tripo 모델로 미리 촬영한 이미지를 씁니다. 첫 손님이 시계를 들고 오면 회중시계와 도구 세트 두 개의 GLB만 요청합니다. 진열장에서는 인물과 물건의 원본 GLB를 직접 돌릴 수 있습니다.
- 손님과 대화하는 사이에 실제 회전, 스탠드, UV 화면을 준비합니다. 오래 걸리면 **기다리지 않고 진행**을 누를 수 있습니다. 모델은 6초 안에 도착하지 않으면 내장 대체 모델로 시작합니다. 늦게 도착한 원본은 대화 중에만 교체합니다. **감정 시작**을 눌러 물건을 받은 뒤에 60초가 시작됩니다.
- 드래그, 확대, UV와 검사 도구는 3D로 작동합니다. 단서 위치와 판정은 원본 표면을 따릅니다. 모바일과 느린 기기에서는 손을 뗀 뒤 정밀한 표면을 여러 프레임에 나눠 그립니다. 다시 돌리면 직전 자세의 작업을 즉시 취소합니다.
- WebKit은 RGBA 텍스처 경로를 유지합니다. WebGL 컨텍스트 손실 시 게임 시계를 멈춥니다. 복구가 지연되면 [가벼운 모드](http://localhost:3000/?lite=1)로 다시 시작할 수 있습니다. 진행 중인 거래는 초기화됩니다.
- [촬영 목록](src/direction/footage.json)의 26개 컷은 게임의 Tripo 모델로 촬영했습니다. 발화 중에는 영어 음성의 재생 위치에 맞춰 [204개 구간](src/direction/score.json)으로 자막을 나눕니다. 현재 컷의 무음 MP4와 필요한 스틸만 불러옵니다. 재생할 수 없는 장면에는 해당 스틸이 남습니다. 촬영·검증은 [더빙 문서](docs/Dubbing.md)를 참고하세요.
- 선택 중에는 기존 Tripo 배경 스틸을 사용합니다. 카운터 감정과 진열장에서는 모델을 직접 돌려 볼 수 있습니다.
- 마지막 전화를 끊으면 확정된 결말의 [영상과 포스터 한 쌍](src/movies.json)만 요청합니다. 16:9 영상을 레터박스 안에서 재생하며, 3D 렌더링과 카운터 배경음은 멈춥니다. 영어 더빙이 켜져 있으면 목소리와 쉼은 원래 속도로 두고 영상 재생 속도를 조절합니다. 자동재생이 거부되면 해당 영상만 음소거로 다시 시도합니다.
- 끝까지 버퍼링된 영상이 재생 중 멎으면 브라우저 캐시를 우선 사용해 로컬 Blob으로 한 번만 다시 엽니다. 캐시에 사본이 없으면 같은 영상을 한 번 더 요청할 수 있습니다. 재생이 시작되지 않거나 도중에 4.5초 동안 진행되지 않으면 포스터를 최대 2초 표시하고 기존 결과로 이어집니다. 포스터도 열리지 않으면 바로 정산 화면으로 갑니다. 탭을 숨기거나 직접 일시정지한 시간은 기다린 시간에 포함되지 않습니다.

### 결말 영상 교체

| 결말 | `assets/video/`의 MP4 | v4.2.0에 넣은 소스 |
| --- | --- | --- |
| 빚 청산 성공 | `ending-clean-exit.mp4` | 기존 제공 영상 |
| 보스의 거래 | `ending-on-the-hook.mp4` | 제공 영상, 원본 내장 대사를 같은 장면의 빗소리로 교체 |
| 붉은 낙인 | `ending-marked.mp4` | 제공 영상, 원본 내장 대사를 같은 장면의 빗소리로 교체 |
| 현행범 | `ending-arrested.mp4` | Tripo 장면을 미리 녹화한 임시본 8초 |
| 입막음 | `ending-silenced.mp4` | Tripo 장면을 미리 녹화한 임시본 8초 |

각 포스터 이름은 MP4 확장자를 `-poster.jpg`로 바꾸면 됩니다. 두 새 결말은 [Google Flow 촬영 요청서](docs/Flow-Shots.md)의 구도와 시간에 맞춰 교체할 수 있습니다. 자막은 [src/subtitles.json](src/subtitles.json)에서 한국어·영어를 함께 관리합니다.

FFmpeg와 ffprobe가 있다면 아래 명령으로 새 무음 영상 한 편 또는 두 편을 처리하세요. 8초짜리 가로 16:9 HD 영상을 해당 영문 이름으로 준비합니다. 기존 웹용 MP4에서 동기화된 효과음만 가져와 새 화면에 붙입니다. 결과는 H.264 Main, 1280×720, 24fps, AAC, 빠른 시작용 메타데이터와 JPG입니다. 출력 폴더의 영상과 포스터를 검수한 뒤 해당 쌍만 `assets/video/`에 복사하고 다시 패키징하세요.

```sh
node tools/ending-video.mjs /path/to/flow-exports
```

결과는 `test-results/flow/`에 생성됩니다. Tripo 임시본을 다시 만들 때는 Chromium과 FFmpeg를 설치한 뒤 `node tools/ending-master.mjs`를 실행합니다. 프레임과 효과음, 영상은 `test-results/ending-masters/`에만 저장됩니다.

[검수 방법과 실행 결과](docs/QA.md) · [이전 v3.3.2 문서](https://github.com/kkssn55/pawnshop-noir/blob/7cb3c46346a92527e04e9a0cfe83c9c20330ab87/README.md)

## Tripo 모델 51종

![네 고양이의 Tripo 모델 원형과 게임 속 정면·좌우 회전](docs/cast.jpg)

| 받은 파일 | 배포 슬롯 | 구분 방법 | 원본 → 웹 |
| --- | --- | --- | --- |
| `hd_gangster_cat.glb` | `assets/models/luca.glb` | 회색 줄무늬, 파란 눈, 붉은 모자 띠와 넥타이 | 185,295,116 → 1,616,728 B |
| `hd_black_cat_female.glb` | `assets/models/mara.glb` | 검은 단모, 금빛 눈, 남색 코트와 가죽 가방 | 183,392,100 → 1,376,808 B |
| `hd_vito.glb` | `assets/models/vito.glb` | 호박색 눈, 붉은 넥타이, 황동 열쇠 | 4,410,272 → 1,037,872 B |
| `hd_owner.glb` | `assets/models/boss.glb` | 금테 안경, 초록 눈, 장부와 시계 | 4,690,436 → 1,117,176 B |

[제공 파일 명세](docs/model-manifest.json)에 네 모델의 SHA-256이 있습니다. [루카와 마라의 변환 도구](tools/optimize/callers.mjs)는 얼굴과 옷깃의 곡면을 우선 보존하고 두 눈에 비치는 조명의 선명도를 조절합니다. [인물 맞춤 코드](src/scene/silhouette.js)는 비토와 주인의 T자 자세에서 어깨와 팔을 내리고, 원본 두상은 균일하게 크기와 위치만 맞춥니다. 얼굴 위에 눈을 덧그리지 않습니다. 이번 버전에서 결말 영상 5편과 포스터는 그대로 유지합니다.

[환경과 촬영용 28종](src/dressing.json)과 [거래실 소품 6종](src/salon.json)은 `assets/models/hd_*.glb`로 들어 있습니다. [컷별 에셋 가이드](docs/Cinematic-Assets.md)에 파일명과 촬영 시각을 정리했습니다.

[거래실 명세](docs/salon-manifest.json)에는 함께 보존한 소품들의 해시가 있습니다. 진열장에서는 이전 버전 소품을 포함한 51종을 개별로 살펴볼 수 있습니다. 감정에 필요한 모델을 우선 불러오고 진열장 전용 소품은 관람할 때만 요청합니다.

### 인물과 감정품, 저울 17종

파일명은 [src/slots.json](src/slots.json)에 고정되어 있습니다. 대소문자를 지켜 **`assets/models/`**에 넣으세요. 모델을 바꿨다면 `npm run build`를 실행하세요. 빌드가 원본 GLB와 촬영 당시의 SHA-256을 비교하고, 바뀐 손님과 물건의 기존 사진을 제외합니다. 재촬영 전에는 바꾼 모델이 실시간 3D로 나타납니다. 빌드 전 원본 비교는 `?cast=live`로 할 수 있습니다. [Tripo 제작 수첩](docs/Tripo-Guide.md)에서 물건별 영문 프롬프트, 공통 네거티브 문구, 재질 설정 예시를 볼 수 있습니다.

| 등장 장면 | 인물 | 물건 |
| --- | --- | --- |
| 1 · 말단 조직원 | `luca.glb` | `watch.glb` 회중시계 · `lighter.glb` 황동 라이터 · `camera.glb` 카메라 |
| 2 · 밀수꾼 | `mara.glb` | `jewel_box.glb` 골동품 보석함 · `dagger.glb` 단검 · `perfume.glb` 향수병 |
| 3 · 마피아 간부 | `vito.glb` | `chalice.glb` 성배 · `ring.glb` 인장 반지 · `mask.glb` 야회 가면 |
| 결말·진열장 | `boss.glb` | `scale.glb` 천칭 · `fake_gem.glb` 가짜 보석 · `broken_watch.glb` 고장 난 손목시계 · `scrap_iron.glb` 쇳덩이 |

- HTTP로 실행 중이면 파일을 바꾸고 새로고침하세요. 직접 열기용 ZIP은 모델을 바꾼 뒤 다시 패키징하세요. 정상적인 파일이 없는 슬롯에는 Three.js로 만든 모델이 나타납니다. 손님, 개인 소장품과 진열장 소품을 따로 교체할 수 있습니다.
- `cat_1.glb`, `cat_2.glb`, `cat_3.glb`는 순서대로 루카, 마라, 비토에 대응합니다. `item_1.glb`, `item_2.glb`, `item_3.glb`는 회중시계, 보석함, 성배에 해당합니다. 반지는 `signet.glb`도 사용할 수 있습니다. 표에 있는 파일을 먼저 읽으므로 구버전 이름으로 교체할 때는 해당 표준 이름의 파일을 다른 곳에 보관하세요.
- GLB 2.0에 메시와 텍스처를 모두 포함하세요. 위쪽은 `+Y`, 정면은 `+Z`입니다. 일반 glTF 메시, Draco와 Meshopt 압축을 지원합니다. 외부 텍스처나 `.bin`을 참조하거나 KTX2 디코더를 필수로 요구하는 파일은 사용할 수 없습니다.
- 제공된 17종은 Tripo 노드 ID를 식별해 [전용 보정](src/scene/tripo.js)을 적용합니다. 예를 들어 보석함의 잠금쇠가 앞을 향하고, 단검은 칼끝이 위를 향하며, 회중시계는 사슬 대신 문자판을 중심으로 돕니다. 네 고양이의 머리와 재킷, 주인의 시계와 장부, 천칭 접시는 실행 중에 관절을 붙여 움직입니다. 다른 모델은 크기를 자동으로 맞추고 광선으로 표면을 찾습니다.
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

지워진 등록 번호는 [물건별 기준면](src/game/ledger.js)의 원래 단서에 붙습니다. 예를 들어 회중시계는 뒷판의 균열, 가면은 왼쪽 끈입니다. 해당 단서의 위치를 옮기면 UV 인장도 따라갑니다.

검사 부위도 빈 노드 `site_magnet` 또는 `site_acid`로 지정할 수 있습니다. 검사 도구의 부위와 반박의 근거는 [src/game/testimony.js](src/game/testimony.js)에 있습니다. 부위의 `x`, `y`는 정면을 기준으로 왼쪽 아래가 (0, 0), 오른쪽 위가 (1, 1)인 비율입니다. 이 위치에서 실제 표면으로 광선을 쏘므로 방향과 크기가 크게 다른 모델로 교체했다면 좌표도 확인하세요.

일반 플레이에서는 무작위로 하나씩 고릅니다. 다시하기를 누르면 각 손님은 직전 방문과 다른 물건을 가져옵니다. 특정 장면을 확인할 때는 주소 끝에 아래와 같이 `lots` 쿼리를 붙이세요.

- [회중시계 → 보석함 → 성배](http://localhost:3000/?lots=watch,jewel_box,chalice)
- [라이터 → 단검 → 반지](http://localhost:3000/?lots=lighter,dagger,ring)
- [카메라 → 향수병 → 가면](http://localhost:3000/?lots=camera,perfume,mask)

</details>

## 빌드와 ZIP 생성

개발에는 Node.js 22 이상과 Python 3.10 이상을 권장합니다. Three.js, 디코더, 글꼴, 배경은 로컬 파일에 포함됩니다. 빗소리, 16마디의 재즈 연주, 심장박동과 도구별 효과음을 Web Audio API로 합성합니다. 첫 입력으로 오디오를 열고, 재생이 차단되면 무음으로 진행합니다.

```sh
npm ci
npm run build
npm test
python3 tools/package.py
python3 tools/package.py --http-only
python3 tools/package.py --update-only
python3 tests/archives.py
```

| 결과물 | 용도 |
| --- | --- |
| `assets/game.min.js` | `src/main.js`와 Three.js, Draco, Meshopt 디코더를 포함하는 정적 번들 |
| `dist/Pawnshop-Noir-Chapter-Zero-v4.2.3.zip` | 직접 열기 및 정적 서버 겸용. `assets/offline/` 아래에 모델별 사본도 있어 브라우저가 로컬 GLB 접근을 차단해도 실행 가능 |
| `dist/Pawnshop-Noir-Chapter-Zero-v4.2.3-web.zip` | 정적 웹 서버 전용. 중복 사본을 빼고 GLB만 포함 |
| `dist/Pawnshop-Noir-v4.2.3-update.zip` | 웹 v2.1·v3.0·v3.1·v3.2·v3.3.x·v4.0·v4.1.x·v4.2.0·v4.2.1·v4.2.2 폴더에 덮어쓰는 파일입니다. 단독 실행하려면 위의 전체 ZIP 중 하나를 사용 |

### 브라우저 검수

`npx playwright install chromium webkit`으로 테스트 브라우저를 준비합니다. 일부 Linux 환경에서는 WebKit의 MP4 재생에 GStreamer H.264 플러그인이 필요합니다.

```sh
npm run test:browser
RUNS=trap,second,touch2,touch3,expiry,idle npm run test:browser
BROWSER=webkit IPHONE=1 LOCALE=ko-KR PACED=1 ROUTE=trap SHOWDOWN=trap node tests/night.mjs
node tests/controls.mjs
node tests/covers.mjs
BROWSER=webkit node tests/covers.mjs
node tests/visitor-layer.mjs
node tests/visitor-bounds.mjs
node tests/negotiation.mjs
IPHONE=1 BROWSER=webkit node tests/negotiation.mjs
node tests/turn-layer.mjs
node tests/light-plates.mjs
node tests/lighting-controls.mjs
node tests/surfaces.mjs
node tests/uv-sweep.mjs
TOUCH=1 node tests/uv-sweep.mjs
node tests/inspection-pause.mjs
BROWSER=webkit URGENT=1 EXPIRY=1 node tests/inspection-pause.mjs
ALL=1 node tests/ink-layer.mjs
ALL=1 IPHONE=1 node tests/ink-layer.mjs
ALL=1 IPHONE=1 BROWSER=webkit node tests/ink-layer.mjs
PROFILE=1 node tests/ink-layer.mjs
BROWSER=webkit IPHONE=1 node tests/portraits.mjs
node tests/landscape.mjs
node tests/layout.mjs
node tests/mobile-start.mjs
npm run test:webkit
node tests/movies.mjs
node tests/cinema-layout.mjs
node tests/cinema-clock.mjs
node tests/cinema-retry.mjs
node tests/streaming.mjs
node tests/handoff.mjs
MOVIES=1 SPEED=2.5 RTT=160 node tests/cellular.mjs
IPHONE=1 BROWSER=webkit node tests/movies.mjs
```

영어 시네마틱 음성이 설치된 빌드에서는 [결말 더빙 검사](tests/voice-films.mjs)를 실행할 수 있습니다. `SOUND_RESUME=1`은 ‘빚 청산’ 첫 대사 도중 음소거를 켰다 끈 뒤 세 대사를 모두 끝까지 듣습니다.

```sh
GAME_ROOT=/path/to/web BROWSER=webkit SOUND_RESUME=1 node tests/voice-films.mjs
GAME_ROOT=/path/to/web BROWSER=webkit node tests/voice-films.mjs
```

[v4.2.3 카운터 최적화와 프레임 비교](docs/Release423.md) · [v4.2.2 촬영과 성능 검수](docs/Release422.md) · [v4.2.1 모바일 검수 기록](docs/MobileQA.md)

**PC와 휴대폰에서 직접 측정하기** — 게임 URL 끝에 `?fps=1`을 붙여 열고 가로로 돌린 뒤 측정을 시작하세요. 회중시계를 일반 조명과 UV에서 각 5.2초씩 돌립니다. 결과에는 초당 실제로 그리기를 요청한 3D 프레임 수, 프레임 간격의 95백분위(P95), 진입 중 가장 긴 간격, 화면 크기와 전체화면 상태가 표시됩니다. 화면 패널의 갱신 주기나 GPU 표시 완료 횟수와는 차이가 있습니다. 값은 기기 화면에만 남습니다. 비교할 때 기종과 OS, 브라우저, 절전 모드 여부를 함께 기록하세요.

회전 프레임은 `node tests/device.mjs`로 측정합니다. `node tests/frame-pacing.mjs`는 실제 마우스 입력을 보낸 뒤 드래그 전후에 오래 걸린 프레임을 따로 확인합니다. `node tests/prerender.mjs`는 감정 준비와 인물 사진 누락을, `node tests/desk-lod.mjs`는 정밀 표면을 한 번에 그린 결과와 나눠 그린 결과를 비교합니다. `BROWSER=webkit`을 붙이면 Linux 또는 macOS WebKit으로 검사합니다. `DESKTOP=1`을 붙이면 프레임 측정 창을 1280×720으로 설정합니다. `GAME_ROOT`로 두 빌드의 경로를 바꿔 같은 환경에서 비교할 수 있습니다.

[통신 검사](tests/cellular.mjs)는 `SPEED`로 초당 메가비트, `RTT`로 지연 밀리초를 지정합니다. 기본 모드에서는 첫 손님을 불러오고 UV를 켭니다. `MOVIES=1`로 실행하면 같은 조건에서 한국어 플레이어의 결말 5편을 건너뛰지 않고 재생한 뒤 요청한 용량과 재생 결과를 기록합니다.

[완주 스크립트](tests/night.mjs)는 실제 페이지에서 물건을 돌려 증거를 누르고, 종이에 획을 그은 뒤 거래합니다. `COMPLETE=1`은 세 단계 모든 증거를 수집하고 `VARIANT=0`, `1`, `2`는 전당품 조합을 고릅니다. `PACED=1`은 지정된 텍스트에 한국어 초당 8자 또는 영어 분당 210단어의 읽기 시간을 적용합니다. `CAPTURE=경로`로 스크린샷을 저장할 수 있습니다. `GAME_ROOT=압축을_푼_경로`로 배포본을, `GAME_URL=file:///절대경로/index.html`로 오프라인 실행을 확인합니다.

<details>
<summary>Tripo 아티스트와 개발자를 위한 촬영·최적화 도구</summary>

### 카운터 최적화 자료 갱신

교체 모델의 검수와 슬롯 보정을 끝낸 뒤 저장소 루트에서 실행하세요. `assets/detail/`에는 회전과 중간 거리용 인덱스가 들어갑니다. 배경은 `assets/plates/`와 `assets/plates-hd/`에, 손님과 감정품 사진은 `assets/actors/`와 `assets/present/`에 저장됩니다. `src/scene/`의 조명 자료와 사진별 원본 해시도 함께 갱신하세요. 기존 MP4와 영상용 스틸은 따로 재촬영해야 합니다.

```sh
npm ci --prefix tools/optimize
npx playwright install chromium
node tools/optimize/orbits.mjs
node tools/optimize/counter.mjs
node tools/optimize/counter.mjs --hd
node tools/optimize/actors.mjs
node tools/optimize/lots.mjs
npm run build
```

### HD 5종 교체와 9개 컷 재촬영

[HD 촬영 안내](docs/Retakes.md)에 비토, 금고, 지폐 묶음, 앞발, 전화기의 슬롯과 촬영 경로를 정리했습니다. 원본을 받으면 새 작업 폴더에서 9개 컷을 확인하고 별도 웹·오프라인 ZIP을 만들 수 있습니다. 기본 배포본은 원본 파일을 요구하지 않습니다.

### v4.2.2 클로즈업 촬영

WebKit과 FFmpeg를 준비합니다. 첫 네 컷은 배포용 인물로, 뒤의 네 컷은 원본 전화기·열쇠판·금고·장부로 촬영합니다. 아래의 임시 촬영 폴더는 배포본과 분리됩니다. 원본은 [환경 명세](docs/dressing-manifest.json)에 기록된 파일입니다. 촬영 후 `test-results/retakes/`의 MP4와 WebP만 확인해 `assets/cuts/`에 복사합니다. 촬영 파일을 변경했다면 [컷신 코드](src/direction/cutscene.js)의 캐시 버전도 올린 뒤 번들을 다시 빌드하세요.

```sh
mkdir -p test-results/photography/assets
cp -R assets/models assets/model-worker.js test-results/photography/assets/
for id in telephone key_board safe ledger; do
  cp "/path/to/hd-originals/hd_$id.glb" test-results/photography/assets/models/
done
BROWSER=webkit CAPTURE=test-results/retakes node tools/covers.mjs
BROWSER=webkit CAPTURE=test-results/retakes ONLY=luca,mara,alibi,passage node tools/direct-camera.mjs
BROWSER=webkit GAME_ROOT=test-results/photography CAPTURE=test-results/retakes ONLY=receiver,key,safe,telephone node tools/direct-camera.mjs
BROWSER=webkit GAME_ROOT=test-results/photography CAPTURE=test-results/retakes ONLY=phone node tools/night-camera.mjs
```

### 컷신 검수 도구

Chromium으로 개발 전용 Tripo 촬영 코드를 실행해 세 장면을 각 세 시점에서 저장합니다. FFmpeg가 같은 시각의 원본 프레임을 추출합니다. 아래 산출물은 게임 ZIP과 분리되어 있습니다.

```sh
npx playwright install chromium
node tests/dailies.mjs
node tools/compare.mjs
node tools/compare.mjs --studio
METER=1 node tests/studio.mjs
```

움직이는 영상을 비교할 때는 H.264 인코더를 갖춘 FFmpeg와 WebKit이 필요합니다. 개발용 촬영 도구로 세 장면을 1/24초 간격으로 렌더링한 뒤, 60초짜리 세로 비교 영상과 가로 3D 영상을 내보냅니다. 장면마다 제공된 원본의 같은 구간 소리만 사용합니다. 세로 영상에는 한국어와 영어를 함께 표시하고 가로 영상은 플레이어에서 자막 트랙을 고를 수 있습니다. 프레임을 하나씩 저장하는 제작 과정이므로 이 영상으로 기기 성능을 측정할 수는 없습니다.

```sh
npx playwright install webkit
BROWSER=webkit SEQUENCE=1 CAPTURE=test-results/sequence node tests/dailies.mjs
CAPTURE=test-results/sequence node tools/reel.mjs test-results/proof
```

- `test-results/dailies/comparison.html`에서 **나란히** 또는 **겹쳐 보기**로 원본 영상과 Tripo 캡처를 비교합니다. **나란히** 화면의 두 **JPG ↓** 링크는 같은 시각의 원본과 게임 스틸을 각각 저장합니다. 이 파일은 GPU 없이도 열 수 있습니다.
- `test-results/dailies/studio.html`의 **실시간 3D 열기**를 누르면 같은 조명과 카메라로 3D 화면을 다시 그립니다. **3D 재생** 또는 시간 막대를 누르면 원본 비교를 잠시 닫고 선택한 장면을 자막과 함께 살펴볼 수 있습니다. 이 검수 파일은 무음입니다. 드래그, 휠, **시점 초기화**, **프레임 저장**을 지원합니다.
- `vito.glb`, `boss.glb`, `scale.glb`와 환경·거래실 34종의 새 GLB를 끌어 놓아 교체합니다. **배포 모델 보기**와 **교체 모델 보기**로 같은 시점의 외형을 전환합니다. 파일 크기와 삼각형 수는 배포본부터 표시됩니다. **원본 복구**를 누르거나 창을 닫으면 교체가 해제됩니다. 파일은 외부에 전송되지 않습니다.

### 교체 전후의 렌더링 부담 비교

`studio.html`에서 **실시간 3D 열기**를 누르고 아래의 **이 기기에서 모델 성능 비교**를 펼칩니다. 예를 들어 **보스의 거래**에서 배포 모델을 측정한 다음 새 `vito.glb`를 놓고 다시 측정하세요. 두 결과가 한 표에 쌓입니다. **결과 저장**으로 장면, 해상도, 교체한 슬롯과 측정치를 JSON으로 받습니다.

- 같은 장면의 세 시점을 중심으로 각각 2초씩 카메라를 움직입니다. **경량**은 640×360과 배포용 이동 메시를, **원본 메시**는 1280×720과 배포 GLB의 전체 메시를 씁니다. 별도 이동용 정점 목록이 없는 새 모델은 두 설정에서 모두 전체 메시를 씁니다.
- **완료/초**는 브라우저가 WebGL 처리를 완료했다고 확인한 횟수를 초로 나눈 값입니다. 각 시점에서 한 번 예열한 뒤 측정하며, 화면 갱신 주기와 다른 탭의 부하에 영향을 받습니다. **삼각형**과 **호출**은 기준 시각에서 그림자와 화면 효과를 포함합니다. 게임은 움직임과 기기 성능에 따라 해상도와 모델 정밀도를 조정합니다.
- 다른 탭으로 이동하거나 `Esc`를 누르면 측정을 취소합니다. 같은 기기와 같은 화질에서 전후를 비교하세요.

### GLB를 바꾼 뒤 단서 옮기기

`counter.html`은 게임과 같은 카메라, 조명, UV 단서, 물리 검사와 손님 반응을 사용합니다. 손님의 인내심과 돈은 줄지 않습니다. 검수 도구는 모델을 다른 서버에 보내지 않습니다.

1. 제작 수첩의 **감정대** 링크를 열거나 `counter.html`의 목록에서 전당품을 고릅니다. 예를 들어 `watch.glb`와 `luca.glb`를 함께 끌어 놓으면 새 손님과 시계를 한자리에서 볼 수 있습니다. 새 모델은 표의 파일명으로 불러오세요.
2. 단서를 누르면 그 면을 정면으로 돌리고 스탠드 또는 UV를 켭니다. 물건을 돌리거나 확대한 뒤 **표면에 찍기**를 누르고 원하는 점을 찍습니다. 자석·시약·진품 검사 지점은 게임과 같은 정면에서 잡습니다.
3. **배포본 보기**와 **편집본 보기**로 교체 전후를 비교합니다. **한 번 되돌리기**는 지금 선택한 물건의 마지막 위치 변경만 취소합니다. **화면 저장**은 조명이 비친 장면을 JPG로 저장합니다.
4. **GLB 사본 저장**을 눌러 전당품별로 파일을 받습니다. 수정본을 새 창에서 다시 연 다음, 원본을 보관하고 `assets/models/`에 같은 이름으로 놓으세요. 감정품의 단서·검사 지점만 내보냅니다. 인물과 저울은 연기와 배치를 확인하는 용도입니다.

```sh
node tools/fitting.mjs
node tests/fitting.mjs
BROWSER=webkit node tests/fitting.mjs
```

도구는 새 점의 좌표를 GLB 기본 장면에 기록합니다. 편집한 단서에는 바깥을 향하는 `clue_단서ID` 빈 노드를, 검사 위치에는 `site_magnet`, `site_acid`, `site_original` 노드를 씁니다. 외부 모델에 같은 이름의 노드가 있으면 사본에서 그 노드에 `previous_` 접두어와 번호를 붙여 보존합니다. 정점, UV, 텍스처, 압축 데이터는 그대로 둡니다. 다른 파일로 교체하거나 창을 닫기 전에 편집본을 저장하세요.

### 고화질 원본으로부터 웹 모델 다시 만들기

아래 명령은 원본을 수정하지 않고 인물과 거래용 원본 17종, 가게와 거리의 원본 28종, 거래실 소품 6종을 각각 변환합니다. `/path/to/new-cats`에는 위 표의 원본 고양이 네 파일을 모두 넣습니다. 이 인자를 생략하면 예전 인물 원본을 사용하므로 현재 배포본을 재현할 때는 반드시 지정하세요. 녹색 장부는 거래실 입력 폴더에서 `hd_debt_ledger.glb`로 구분합니다. 같은 이름의 기존 갈색 장부는 가게 장면에 남습니다.

```sh
npm ci --prefix tools/optimize
# 루카와 마라만 새 폴더에 변환
node tools/optimize/pack.mjs --callers /path/to/new-cats dist/callers
# 17종을 재현하고 네 고양이의 형상 확인
node tools/optimize/pack.mjs /path/to/originals/assets/models dist/converted /path/to/new-cats
node tools/optimize/verify-cast.mjs /path/to/originals/assets/models dist/converted /path/to/new-cats
node tools/optimize/dressing.mjs /path/to/hd-originals dist/set
node tools/optimize/dressing.mjs /path/to/salon-originals dist/salon salon
```

네 고양이의 형상은 두 단계로 확인합니다. `verify-cast.mjs`는 루카와 마라의 원본에서 각각 90,000개의 삼각형을 다시 선별합니다. 네 고양이의 압축 전후 모델 ID를 확인하고, 순서가 달라진 삼각형까지 방향과 각 꼭짓점의 위치·UV·법선으로 짝지어 검사합니다. `node tests/portraits.mjs`는 게임에서 고개를 돌리고 카메라를 움직여도 얼굴이 원형을 유지하는지 확인합니다. [검사 결과와 재현 방법](docs/QA.md)을 참고하세요.

원본과 변환본의 SHA-256, 용량, 삼각형 수, 텍스처 폭을 `manifest.json`에 기록합니다. 잘못된 접선 속성만 제거하고 UV, 노멀, 금속성, 거칠기 맵을 유지합니다. 웹용은 Draco와 4:4:4 JPEG를 사용하며 인물과 거래용 모델 17개의 배포본에는 삼각형 2,752,908개가 남습니다. 천칭과 접시 위 소품은 움직일 때, 저성능 환경에서, 또는 여러 개가 쌓일 때 같은 정점과 재질을 쓰는 별도의 간소화된 삼각형 목록을 사용합니다.

환경 28종은 원본 394,949,332바이트에서 10,207,848바이트로 줄였습니다. 촬영 거리와 재질에 맞춰 381,118개 삼각형을 남겼습니다. 변환 결과를 검토한 뒤 `.glb`는 `assets/models/`, 명세는 순서대로 `docs/model-manifest.json`, `docs/dressing-manifest.json`, `docs/salon-manifest.json`에 넣습니다. 환경 세트는 원본 좌표와 1m 기준 축척을 사용합니다. 특정 키트의 일부를 분리하는 규칙은 이 버전의 원본에 맞춰져 있습니다.

```sh
node tools/optimize/motion.mjs
node tools/stock.mjs
npm run build
node tools/covers.mjs
```

`src/motion.bin`은 개발용 촬영 도구가 사용하는 정점 번호 목록입니다. 배포 ZIP에는 포함하지 않습니다. 납품된 GLB를 교체하는 것만으로는 이 파일을 다시 만들 필요가 없습니다. 새 모델에는 노드와 정점 수가 일치할 때만 적용합니다. 배포용 기준 모델을 다시 제작한다면 위 절차로 목록과 오프닝 WebP를 함께 갱신하세요.

### Tripo 제작용 ZIP

`dist/Tripo/index.html`에는 51개 GLB로 렌더링한 PNG 240장, 영문 프롬프트와 네거티브 문구, 성묘 인물 4명의 대체 디자인 제안이 들어갑니다. 기본 형태 224장에 인물 보정 후의 상반신 16장을 추가했습니다. **인게임 상반신**과 **원본 전신**을 전환해 같은 각도의 옷깃, 어깨와 눈높이를 비교할 수 있습니다. 모델 이름이나 파일명을 검색해 원하는 각도의 PNG를 여세요. 위에서 만든 검수 도구를 포함하면 **컷신에서 확인**이 있는 모델은 해당 시각의 3D 장면과 원본 영상 프레임을 직접 비교할 수 있습니다. 예를 들어 비토의 11.40초를 연 다음 새 `vito.glb`를 그 창에 놓으면 모자와 눈매에 드리우는 그림자를 확인할 수 있습니다.

```sh
npx playwright install chromium
SPRITES_ONLY=1 node tools/references.mjs
OUTPUT=dist/Tripo/references node tools/references.mjs
DRESSING=1 OUTPUT=dist/Tripo/references node tools/references.mjs
FITTED=1 OUTPUT=dist/Tripo/references node tools/references.mjs
node tools/lookbook.mjs dist/Tripo test-results/dailies/studio.html test-results/dailies/counter.html
python3 tools/package.py --tripo dist/Tripo
node tests/lookbook.mjs dist/Tripo
```

`studio.html`과 `counter.html` 인수를 모두 빼면 사진과 프롬프트만 담습니다. 게임 ZIP에는 제작용 파일이 들어가지 않습니다.

</details>

## 출처와 라이선스

- [기존 엔딩 영상 3종과 포스터 3종](assets/video/)은 프로젝트에서 제공한 웹용 Omni 파일을 사용했습니다. 보스의 거래와 붉은 낙인은 영상 프레임을 보존하고 기존 목소리가 들어간 구간의 오디오만 편집했습니다.
- Muse가 Cartesia로 영어 v2와 추가 녹음 36개를 제작하고, 최종판에 쓸 핵심 장면 94줄을 새로 녹음했습니다. [개발 일지](docs/DEVLOG.md)에 배역과 제작 과정을 기록했습니다. 음성 파일은 별도 관리합니다.
- 고양이 4명, 감정품 9개, 천칭과 진열장 물건 3개는 이 프로젝트를 위해 제공된 Tripo GLB를 사용했습니다. [모델 명세](docs/model-manifest.json)에서 버전과 파일 해시를 확인할 수 있습니다.
- 가구와 카운터, 거리와 서류도 제공된 [Tripo 환경 28종](docs/dressing-manifest.json)과 [거래실 6종](docs/salon-manifest.json)에서 왔습니다. 비토의 모자는 옷걸이에서, 감정 도구는 루페 세트에서 분리했습니다. 네온 글자, 도장, 단서, 비, 연기와 빛은 렌더링 효과로 더했습니다. WebP 3개는 같은 세트를 게임에서 직접 렌더링한 로딩 화면입니다. 이전 버전의 생성 이미지 `rainy-district.png`와 `night-shift.png`는 이 배포본에 포함되지 않습니다.
- [Three.js](assets/Three-LICENSE.txt), [meshoptimizer](assets/Meshoptimizer-LICENSE.txt), [fflate](assets/fflate-LICENSE.txt)는 MIT, [Draco](assets/Draco-LICENSE.txt)는 Apache 2.0 라이선스를 따릅니다. [Cinzel](assets/fonts/Cinzel-OFL.txt), [Noto Sans KR](assets/fonts/NotoSansKR-OFL.txt), [Noto Serif KR](assets/fonts/NotoSerifKR-OFL.txt)은 SIL Open Font License 1.1로 제공됩니다. 해당 라이선스를 ZIP에 포함합니다.
