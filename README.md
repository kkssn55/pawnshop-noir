# Pawnshop Noir: Chapter Zero

> 비가 그치면 빚쟁이가 온다. 자정 전까지 남은 손님은 셋. 그들의 거짓말에서 300달러를 벌어야 내일도 이 가게 문을 연다.

**Tripothon S1.5 Game Jam · Chapter Zero v3.3.2 · 한국어 / English · 1인칭 3D 감정 게임**

《사기꾼의 저울》의 프롤로그입니다. 손님은 마피아 고양이 셋, 각자 물건 세 가지 중 하나를 들고 옵니다. 물건을 돌려 보고, 빛을 바꾸고, 손님의 말과 증거를 대조하세요. 돈이 모자라면 진품을 가짜라고 우겨도 됩니다. 비토가 마지막 서랍을 열면 전당포 주인이 황동 천칭을 꺼냅니다. 주인이 등을 돌린 틈에 마지막 거래까지 마쳐야 합니다.

![비 오는 골목의 전당포와 오프닝](docs/opening.jpg)

## 바로 실행

v3.3에서는 시작 화면과 세 번째 감정대에 붉은 넥타이의 **비토**가, 비밀 거래에는 금테 안경에 초록 넥타이를 맨 **전당포 주인**이 나옵니다. 주인공 네 명의 얼굴을 같은 조명에서 확인하려면 [원본과 회전 비교표](docs/cast.jpg)를 보세요.

- **직접 열기용** `Pawnshop-Noir-Chapter-Zero-v3.3.2.zip`을 폴더에 모두 풀고 맨 위의 `index.html`을 엽니다. 로컬 파일과 WebGL 2를 허용하는 최신 데스크톱 브라우저를 권장합니다. 외부 서버나 인터넷 연결이 필요 없습니다.
- **웹 배포용** `Pawnshop-Noir-Chapter-Zero-v3.3.2-web.zip`은 정적 호스팅에 올리거나 HTML 게임으로 업로드하세요. ZIP 루트에 `index.html`이 있습니다. 휴대폰에서는 파일 앱의 미리보기 대신 브라우저로 배포 주소에 접속하세요. 모델 51개와 영상·포스터 8개를 모두 포함합니다.
- **Git 저장소**에는 빌드된 번들과 51개 모델이 들어 있습니다. Node.js를 설치한 환경에서 아래 명령을 실행하고 [localhost:3000](http://localhost:3000/)을 엽니다. 서버 실행에 패키지 설치는 필요 없습니다. 저장소나 웹 배포본을 `file://`로 열면 브라우저의 보안 제한 때문에 프로시저럴 모델이 표시됩니다.

```sh
node tools/serve.mjs
```

**English quick start** — Extract the offline ZIP and open `index.html`, or run `node tools/serve.mjs` and visit [localhost:3000](http://localhost:3000/). Upload the web ZIP to static hosting. Play in a WebGL 2 browser. The game starts in English unless the browser language begins with `ko`. Switch languages in Settings.

You owe $1,500 by midnight. Each visitor gives you 60 seconds of active inspection. Drag to rotate, scroll or pinch to zoom and tap glints under the lamp or UV. Try a magnet on rust and acid on flaking metal. Damaging an original costs time and money. Tap a statement, match a piece of evidence and choose **Call out** to lower the ask. Chain precise finds and call out a lie with 30 seconds left to earn a bonus. Identify a genuine part to unlock a risky lowball. After Vito’s visit, switch the goods on the brass scale when the owner looks away. This is the prologue to *Scales of the Swindler*.

**Play the demo** — Use the title screen or visit [localhost:3000/?demo=scales](http://localhost:3000/?demo=scales). Match the rubies on the left with fakes on the right while the owner looks away. Lift your hand before he turns back. Three deals share 60 seconds. Choose one reward between deals and spend your gold in the backroom shop. The demo has its own purse.

### 휴대폰에서 연결이 느릴 때

- 첫 대화에는 해당 손님의 Tripo 모델에서 미리 촬영한 화면이 나옵니다. 손님과 감정품을 먼저 불러오고, 3D 장면을 한 번 그린 뒤 조작을 엽니다. 배경 장식이 도착할 때까지 기다릴 필요가 없습니다.
- 대화 중 **기다리지 않고 진행**을 누르면 준비된 모델로 바로 진행합니다. 누르지 않아도 감정은 6초, 비밀 거래는 10초를 기준으로 대기를 끝냅니다. 이 시간은 감정 제한 시간이나 저울 거래 시간에 포함되지 않습니다. 기기에 따라 첫 화면을 그리는 시간이 추가될 수 있습니다.
- 연결이 끊기면 같은 손님의 사진과 기기에서 생성한 3D 소품을 쓸 수 있습니다. 대화 중에 늦게 도착한 손님과 감정품은 교체하되, 감정을 시작한 물건과 단서 위치는 고정합니다.
- 3D 화면이 끊기면 게임 시계를 멈추고 복구를 기다립니다. 복구가 지연되면 **가벼운 모드로 다시 시작**을 누르세요. [가벼운 모드](http://localhost:3000/?lite=1)는 손님과 감정품을 3D로 유지하면서 배경 스캔을 생략하고 원본 영상을 재생합니다. 모바일 브라우저가 페이지를 비정상 종료했다가 복원하면 이 모드로 열릴 수 있습니다. 다시 시작하면 진행 중 거래는 초기화됩니다.

**Slow connection** — Choose **Continue now** to use the models already available. The inspection and deal clocks stay paused during setup. If the browser loses its graphics context, wait for it to recover or restart with `?lite=1` to keep the interactive lots, use lighter scenery and play the original films. Restarting begins a new shift.

### 이번 빌드에서 먼저 볼 장면

![주인이 황동 천칭과 첫 루비를 내놓는 장면](docs/salon.jpg)

- **사기꾼의 저울 체험판**을 누르거나 [저울로 바로 들어가세요](http://localhost:3000/?demo=scales). 본편에서는 세 번째 손님 비토와 정산한 뒤 서랍을 열면 같은 테이블로 이어집니다.
- 시작 화면에서 보이는 비토는 컷신에서도 같은 모델입니다. 첫 손님은 루카, 두 번째는 마라입니다. 네 고양이가 고개를 돌리면 눈과 코, 수염, 안경이 머리와 함께 움직입니다. [최신 모델과 제작용 프롬프트](docs/Tripo-Casting.md)에서 정면 이미지와 이름을 확인할 수 있습니다.
- 시작 화면의 **3D 진열장**에서 Tripo 51종을 돌려 보세요. 네 고양이는 **얼굴 보기**를 눌러 눈높이에서 돌려 볼 수 있습니다. **전신 보기**로 돌아오면 전체 의상과 들고 있는 소품도 보입니다. 카운터 위 루페 세트의 가느다란 두 도구는 감정 중 자석과 시약 검사에 쓰입니다.
- 손님의 진술이나 기록된 증거를 누르면 실제 물건을 그 각도로 다시 보여줍니다. 반박을 준비하는 동안에는 인내심이 줄지 않고 물리 검사도 반복하지 않습니다.
- 비토가 서랍을 열면 같은 전당포의 황동 저울로 카메라가 다가갑니다. 컷신에서 왼쪽 아래 **일시 정지**를 누르고, 시간 막대를 옮긴 뒤 화면을 드래그하세요. 왼쪽 위 **원본 영상**으로 바꾸면 같은 시각의 영상을 확인할 수 있습니다. **JPG**를 누르면 지금 구도의 3D 장면만 저장합니다.

| 제공 영상 · 2.28초 | 게임 속 3D · 2.28초 |
| --- | --- |
| ![원본 영상 속 비토와 황동 천칭](docs/film-vito.jpg) | ![같은 시각에 게임 카메라로 본 비토와 황동 천칭](docs/on-the-hook.jpg) |

**보스의 거래**에서 카메라는 장부 너머 비토를 향합니다. 모자는 가게 옷걸이에서, 소매와 앞발은 비토의 새 전신 모델에서 가져왔습니다. 발끝의 표면과 UV를 재사용해 발가락 네 개와 짧은 발톱을 만들었습니다. 비토가 표지에 앞발을 얹으면 장부가 미끄러지고 카메라 초점도 함께 이동합니다.

![제작 도구의 앞발과 장부 카메라 · 9.25초](docs/contract.jpg)

위 사진은 제작용 `studio.html`에서 **보스의 거래 → 실시간 3D 열기 → 앞발과 장부**를 누르면 보이는 9.25초의 검수 구도입니다. 7.78초부터 시간 막대를 움직이면 비토가 장부를 잡아 미는 동안 얼굴과 양쪽 소매가 함께 보입니다. **영화 구도**를 누르면 같은 시각의 게임 카메라로 돌아옵니다.

**Explore the set** — Open the 3D collection from the title screen. Rotate and inspect the 51 Tripo scans. The teaser and three endings are filmed live on that same 3D set. Pause to inspect a shot, drag to orbit, or select **Film** to see the supplied clip at the same time. **CC** toggles the captions. While paused in 3D, pinch, scroll or tap the zoom factor. Use **JPG** to save a 1280×720 still without the interface. Replay the teaser or your ending from the final ledger.

### 웹 v2.1·v3.0·v3.1·v3.2·v3.3에서 업데이트

기존 웹 배포 폴더에 `Pawnshop-Noir-v3.3.2-update.zip`을 덮어씁니다. 57개 파일에는 HTML·CSS와 스크립트 등 실행 파일 5개, 인물 2개와 소품·환경 모델 34개, 저울 아이콘 시트, 영상·포스터 8개, 매니페스트와 아이콘 4개, WebP 3개가 들어 있습니다. HTML과 워커가 새 모델 URL을 요청하므로 두 파일도 함께 갱신하세요. 파일로 직접 열 때는 모델 사본까지 포함한 전체 ZIP을 새 폴더에 풉니다.

Safari에서 주인의 얼굴과 천칭이 검은 거울처럼 보이지 않도록 모델의 색상·노멀·금속성 및 거칠기 맵을 RGBA 픽셀로 읽어 올립니다. 터치형 Apple 기기에서는 메모리 사용량을 줄이기 위해 맵의 긴 변을 감정품 1,536px, 인물과 천칭 1,024px, 저울용 소품 512px 이내로 맞춥니다. 감정품 9종의 단서 위치는 그대로입니다. 터치 기기의 환경 모델은 거리에 따라 색상 맵의 긴 변을 384·512·768px로 제한하고, 노멀 및 재질 맵에는 절반 크기를 사용합니다.

## 한밤의 플레이

![루카와 회중시계를 만나는 1인칭 카운터](docs/counter.jpg)

시작 자금은 **$1,200**, 자정까지 갚아야 할 빚은 **$1,500**입니다. 손님 세 명과 저울 한 판까지 일반적인 진행은 **약 7~10분**입니다. 단서 없이 바로 협상할 수도 있습니다. 읽는 속도, 선택한 질문, 단서 수, 기기 성능과 재시도 횟수에 따라 달라집니다. [측정 조건과 완주 기록](docs/QA.md)을 참고하세요.

1. **감정할 물건을 받습니다.** 처음에는 손님에게 던질 질문을 고릅니다. 모델을 준비하고 ‘감정 시작’을 누른 뒤에 60초가 시작됩니다. 반짝임을 누르면 단서가 수첩에 기록됩니다. 미세한 흔적은 확대하고, 보이지 않는 잉크에는 UV를 비춰 보세요.
2. **검사 도구는 부위부터 고릅니다.** 각 물건의 A·B·C 중 하나를 물체 위나 수첩에서 선택합니다. 붉은 녹이 보이는 철심에는 자석이 붙고, 들뜬 도금에는 시약이 초록 거품을 냅니다. 반응이 없으면 4초, 진품을 훼손하면 20초와 물건에 따라 $70~180을 잃습니다. 피해액은 거래를 거절해도 배상합니다. 도구를 내려놓으면 이전의 각도와 줌, 조명으로 돌아갑니다.
3. **거짓말을 들이밉니다.** 단서 발견은 감정료만 줍니다. 손님의 말을 누르고 근거를 골라 ‘들이밀기’를 해야 요구가가 내려갑니다. 수첩 속 증거나 검사 결과에서 먼저 시작해도 됩니다. 틀리면 인내심 6초와 평판 1을 잃고 연속 기록이 끊깁니다.
4. **정밀 감정으로 보너스를 노립니다.** 단서를 정면으로 맞추거나 물리 검사에 성공하면 정밀 감정입니다. 16초 안에 연달아 발견하면 감정료가 ×1.5, ×2.0까지 오릅니다. 인내심이 30초 이상 남았을 때 연속 기록을 유지하며 반박하면 손님당 한 번, 2회 $100, 3회 $150, 4회 이상 $200을 더 받습니다. 물건별 돌발 사건은 8초 안에 대응하면 추가 증언과 $20을 줍니다.
5. **거래를 결정합니다.** 마지막 질문에는 정답 수당 $15이 걸립니다. 감가에 성공하면 낮춘 가격으로 매입할 수 있습니다. 진품 부위를 확인하면 ‘진품을 가짜로 몰기’도 열립니다. 예상 수익과 성공 확률을 보고 결정하세요. 들키면 평판이 2 떨어지고 보스 적대도와 적발 횟수가 각각 1 늘어납니다.
6. **시간을 확인하세요.** 수첩에서 증거를 읽거나 대화·반박·협상·설정 창을 연 동안, 물리 검사 연출 중, 탭이 숨겨진 동안 시계는 멈춥니다. 단서를 전부 찾아도 협상 전에는 시간이 흐릅니다. 15초부터 심장 소리가 빨라집니다. 시간이 다 되면 수당이 사라지고 루카는 물건을 낚아챕니다. 마라는 마지막 제안만 받고 비토는 증언 보상을 막습니다.

![대사와 증거를 짝짓는 화면](docs/call-out.jpg)

![UV 조명으로 보석함의 숨은 문양을 살피는 화면](docs/uv.jpg)

### 조작

| 기능 | 마우스와 터치 | 키보드 |
| --- | --- | --- |
| 회전 · 뒤집기 | 드래그 · 빈 곳 더블탭 또는 뒤집기 | 방향키 · `F` |
| 확대 · 초기화 | 휠, 두 손가락, 확대 버튼 · 회전 버튼 | `+` / `−` · `R` |
| 감정 조명 | 스탠드 / UV 라이트 | `1` / `2` 또는 `U` |
| 물리 검사 | 자석 또는 시약 → 부위 선택 → 검사 버튼 | `3` / `4` · `A` / `B` / `C` · `Enter` · `Esc`로 내려놓기 |
| 거짓말 반박 | 대사 → 증거 → 들이밀기 | `Tab` 이동 후 `Enter` |
| 단서 · 협상 | 반짝임, 힌트, 수첩, 협상 버튼 | `Tab` 이동 후 `Enter` |
| 컷신 | 드래그로 카메라 이동 · 정지 후 시간 막대로 탐색 · CC로 자막 전환 | `P` 일시 정지 / 계속 · `Esc` 건너뛰기 |
| 컷신 정지 중 | 휠 · 두 손가락 · 배율 버튼으로 확대, 원형 화살표로 초기화, JPG로 장면 저장 | `Tab` 이동 후 `Enter` |
| 설정 · 화면 | 오른쪽 위 소리, 전체화면, 설정 | `Esc` 취소 / 닫기 / 전체화면 종료 |
| 비밀 거래 | 소품을 오른쪽 접시로 드래그하거나 선택 후 접시를 탭 | `1`~`5` 선택 · `Space` 놓기 또는 확정 · `Esc` 선택 취소 · `Backspace` 하나 빼기 · `R` 되감기 |

모바일 세로 첫 방문에는 약 2초간 회전 안내가 뜹니다. 시작할 때 지원되는 기기에서 전체화면과 가로 잠금을 요청합니다. iPhone Safari나 임베드된 웹뷰가 제한하면 현재 기기 방향으로 플레이가 시작됩니다. 휴대폰을 돌리면 화면도 따라갑니다. 세로 잠금을 켜 둔 상태라면 오른쪽 위의 휴대폰 회전 버튼을 눌러 가로 보기로 전환하고, 다시 눌러 돌아오세요. 브라우저 주소창이나 시스템 표시줄은 남을 수 있습니다. 화면 확대와 길게 누르기, 텍스트 선택은 게임 안에서 제한합니다. 언어는 새로 열 때마다 `navigator.language`가 `ko`로 시작하면 한국어, 나머지는 영어입니다.

### 실시간 컷신과 엔딩

비토의 마지막 대사를 듣고 서랍을 열면 저울 티저가 자동으로 시작됩니다. 비밀 거래의 결과를 받아들이거나 도전을 거절하면 결말에 맞는 영상이 재생되고 결산 카드가 열립니다. 저울에서 재도전하는 동안은 결말이 확정되지 않습니다.

**3D가 기본입니다.** [카메라와 배우](src/scene/shots.js)는 원본의 시간을 읽어 같은 순간의 동작을 그립니다. 저울에 루비가 떨어지고, 비토가 몸을 기울이고, 빚을 갚으면 가게 문이 열립니다. 창밖에서 보는 장면은 같은 가게의 반대편에 카메라를 둡니다. 소리와 한·영 [자막](src/subtitles.json)은 어느 쪽으로 보든 같은 시각을 따릅니다.

- 영상이 도착하기 전에는 해당 장면의 16:9 포스터를 표시합니다. 새 3D 프레임을 그린 뒤에만 감정대에서 쓰던 캔버스를 보여 줍니다. 이때도 **건너뛰기**를 사용할 수 있습니다.
- 왼쪽 위의 **원본 영상 / 3D**, **CC** 선택은 기기에 저장됩니다. 실시간 컷신과 감정 장면은 하나의 WebGL 캔버스를 공유합니다. 3D 장면에 필요한 모델을 쓸 수 없으면 원본이 재생됩니다.
- 탁자 위에 놓인 것들도 같은 스캔에서 나옵니다. 비토는 옷걸이의 모자를 씁니다. 접시의 금화는 루페 세트에서 떼어낸 다이얼입니다. 영수증의 종이를 펴서 지폐 묶음을 만들고, 열쇠판 가운데 열쇠를 장부에 올렸습니다. [어느 면을 떼어 썼는지](docs/Cinematic-Assets.md)를 정리했습니다.
- **일시 정지** 상태에서 시간 막대를 옮기고 화면을 끌면 피사체 주위를 둘러볼 수 있습니다. 손을 떼면 원본 메시로 멈춥니다. 두 손가락과 휠 또는 배율 버튼으로 2.5배까지 확대하세요. 재생을 이어 가면 원래 구도로 돌아옵니다.
- **JPG**를 누르면 멈춘 시각의 3D 장면을 1280×720으로 렌더링해 저장합니다. 자막과 버튼은 사진에 들어가지 않습니다. 모바일에서 저장 경로는 브라우저 설정에 따릅니다. 파일명에 장면과 초 단위 시각이 남아 `studio.html`에서 같은 순간을 찾을 수 있습니다.
- 결산 화면 아래에서 **저울 예고편**과 이번 회차의 **결말 다시 보기**를 선택할 수 있습니다. 다시 보기로 빚을 또 내거나 도전 기록이 바뀌지 않습니다.

<details>
<summary>게임에서 직접 렌더링한 세 장면 보기 · 결말 스포일러 포함</summary>

| 황동 접시를 때리는 원석과 금화 | 영수증이 남은 새벽의 카운터 | 빗속에서 바라본 전당포 |
| --- | --- | --- |
| ![저울의 왼쪽 접시](docs/stones.jpg) | ![열린 문 너머 상점](docs/dawn.jpg) | ![불 꺼진 골목](docs/alley.jpg) |

위 화면은 영상과 HUD를 빼고 본편의 Three.js 카메라로 촬영했습니다. [촬영 시각과 주요 모델](tools/storyboard.json)을 바꾸고 아래 검수 도구를 실행하면 해당 시점의 이미지가 다시 만들어집니다.

![빚을 청산한 날의 지폐 묶음과 가게 열쇠](docs/settled.jpg)

</details>

| 순서 | 영상 | 대체 포스터 |
| --- | --- | --- |
| 비토 → 비밀 거래 | `teaser-scales.mp4` | `teaser-scales-poster.jpg` |
| 빚 청산 성공 · Clean Exit | `ending-clean-exit.mp4` | `ending-clean-exit-poster.jpg` |
| 보스의 거래 · On the Hook | `ending-on-the-hook.mp4` | `ending-on-the-hook-poster.jpg` |
| 붉은 낙인 · Marked | `ending-marked.mp4` | `ending-marked-poster.jpg` |

[파일 매핑](src/movies.json)은 `assets/video/` 기준입니다. 각 영상은 1280×720 H.264/AAC, 15초입니다. 카운터에서 감정하는 동안에는 영상을 요청하지 않습니다. 화면 비율을 유지하고 남는 공간은 검은색으로 채웁니다. 영상 중에는 재즈와 빗소리를 일시 정지합니다.

- 우상단 **소리**로 음소거를 전환합니다. 브라우저가 소리가 있는 자동 재생을 막으면 해당 영상만 무음으로 다시 시도합니다. 게임에서 음소거를 선택했다면 처음부터 무음으로 시작합니다.
- 우하단 **건너뛰기** 또는 `Esc`로 언제든 다음 장면으로 갑니다. 영상이 끝나거나 건너뛰면 한 번만 전환됩니다.
- 재생에 실패하거나 4.5초간 진행이 없으면 포스터를 약 2초간 보여주고 이어갑니다. 포스터도 열리지 않으면 바로 다음 장면으로 갑니다. HTTP에서 이미 끝까지 버퍼링된 영상이 도중에 멈춘 경우에 한해 원본 MP4를 메모리에서 한 번 더 엽니다. 이때 같은 영상을 다시 요청할 수 있습니다.
- iPhone에서는 `playsinline`, `webkit-playsinline`, `preload="metadata"`로 인라인 재생합니다. 웹 호스트에서 `video/mp4`와 `image/jpeg` MIME 형식 및 바이트 범위 요청(HTTP 206)을 지원하는지 확인하세요. 저장소의 로컬 서버도 이를 지원합니다.

**Movie controls** — The 15-second scale teaser plays after Vito. Your ending film plays before the final ledger. Use **Sound On/Off** in the top right. Select **Skip** in the bottom right or press `Esc` to continue. If a film cannot play, its poster leads to the next scene.

### 비밀 거래 《사기꾼의 저울》

![전당포 주인이 시선을 돌린 순간의 천칭과 소품](docs/after-hours.jpg)

왼쪽은 주인의 진짜 루비입니다. 오른쪽 접시에 모조품을 올려 무게를 맞추세요. **초록색은 한눈파는 중**, 황색은 곧 돌아본다는 뜻입니다. 경고음이 나면 손을 떼세요. 주인이 볼 때 물건을 만지거나 손에 들고 있으면 들킵니다.

| 소품 | 무게와 용도 |
| --- | --- |
| 가짜 보석 · 고장 난 시계 · 쇳덩이 | 0.2 · 0.4 · 0.8 kg |
| 가짜 금괴 | 0.6 kg. 처음에 2개가 있습니다. |
| 붉은 천 | 올린 물건을 덮고 성공 보상에 35G를 더합니다. |

1. 숫자와 저울 위 바늘을 함께 살펴보세요. 수평을 1.65초 유지하면 거래가 자동으로 확정됩니다. 수평일 때 **거래 확정**을 누르면 바로 넘길 수 있습니다. 너무 무거우면 저울이 무너질 수 있습니다.
2. 주인이 올려 둔 물건이나 그 위에 덮은 천을 앞발로 짚고 전당표에 도장을 찍습니다. 첫 두 거래 후 선물 하나를 고르고 상점에서 금괴, 추가 되감기나 보호 효과를 살 수 있습니다. 상점의 G는 게임 안에서만 쓰이며 본편의 달러와 분리됩니다.
3. 세 거래에 주어진 시간은 60초입니다. 도장 연출, 선물 선택과 쇼핑 동안은 시간이 멈춥니다. 한 차례 실수하면 되감기를 쓰거나 판을 다시 시작하세요. 세 거래를 마치면 **Scales of the Swindler — Coming to Steam** 예고가 열립니다. 비밀 거래를 거절하거나 결과를 받아들이면 본편 결산으로 이어집니다.

| 물건을 확인하는 앞발 | 전당표에 닿는 도장 |
| --- | --- |
| ![천 아래의 물건을 살피는 주인](docs/weigh-in.jpg) | ![전당표에 도장을 찍는 주인](docs/ink-stamp.jpg) |

첫 거래를 마치면 루비와 금화가 쏟아집니다. 두 번째 거래의 도금한 알과 마지막 거래의 보물 상자는 각각 다른 Tripo 모델입니다. 본편 자금과 여기서 버는 금화는 따로 계산합니다.

![세 번째 거래의 보물 상자와 금화](docs/house-wins.jpg)

<details>
<summary>세로 화면에서 저울 사용하기</summary>

오른쪽 접시를 손으로 가리지 않으려면 하단의 물건을 한 번 누른 뒤 접시를 한 번 누르세요. 소품을 들고 있는 사이에 주인이 돌아오면 들킬 수 있습니다. 천을 덮을 때도 같은 조작을 사용합니다.

<img src="docs/scale-phone.jpg" width="320" alt="세로 화면에서 시계와 가짜 보석으로 0.6kg을 맞춘 순간">

</details>

<details>
<summary>세 결말과 자정 정산 조건 보기</summary>

- **붉은 낙인 · Marked** — $1,500이 모자라거나, 근거 없이 비토를 고발하거나, 후려치기가 두 번 이상 들키면 낙인이 남습니다. 저울 거래에서 들킨 결과를 받아들여도 이 결말입니다.
- **보스의 거래 · On the Hook** — 빚을 갚았어도 후려치기로 보스의 적대감을 샀거나, 계약에 서명하거나, 침묵을 사거나, 보상 없는 고발을 했다면 조직에 발이 묶입니다. 계약을 고르면 부족한 금액은 비토가 댑니다.
- **빚 청산 성공 · Clean Exit** — 위 위험 없이 빚을 갚습니다. 비토를 정면으로 고발하려면 유효한 반박과 평판 3 이상, 남은 인내심이 필요합니다.

결말 카드의 최종 자금은 빚을 한 번 차감한 잔액입니다. 음수는 갚지 못한 금액입니다. 단서 수에는 성공한 물리 검사도 포함합니다.

</details>

## Tripo 모델 51종

![네 고양이의 Tripo 모델 원형과 게임 속 정면·좌우 회전](docs/cast.jpg)

| 받은 파일 | 배포 슬롯 | 구분 방법 | 원본 → 웹 |
| --- | --- | --- | --- |
| `hd_vito.glb` | `assets/models/vito.glb` | 호박색 눈, 붉은 넥타이, 황동 열쇠 | 4,410,272 → 1,037,872 B |
| `hd_owner.glb` | `assets/models/boss.glb` | 금테 안경, 초록 눈, 장부와 시계 | 4,690,436 → 1,117,176 B |

[제공 파일 명세](docs/model-manifest.json)에 두 모델의 SHA-256이 있습니다. [인물 맞춤 코드](src/scene/silhouette.js)는 두 모델의 T자 자세에서 어깨와 팔을 내리고, 원본 두상은 균일하게 크기와 위치만 맞춥니다. 얼굴 위에 눈을 덧그리지 않습니다. 원본 영화 모드와 포스터는 제공받은 촬영본 그대로입니다.

[환경과 촬영용 28종](src/dressing.json)과 [거래실 소품 6종](src/salon.json)은 `assets/models/hd_*.glb`로 들어 있습니다. [컷별 에셋 가이드](docs/Cinematic-Assets.md)에 파일명과 촬영 시각을 정리했습니다.

### 거래실 소품 6종

| GLB | 사용 장면 |
| --- | --- |
| `hd_balance_scale.glb` | 양쪽 접시와 세 갈래 체인, 티저의 황동 기둥. 기존 `scale.glb`의 관절에 연결 |
| `hd_contract_set.glb` | 원본 서류에서 손잡이와 인장을 분리해 거래 확인에 사용 |
| `hd_telephone_book.glb` · `hd_debt_ledger.glb` | 보스의 거래에서 창가 전화기·전화번호부, 카운터 오른쪽의 녹색 장부 |
| `hd_fake_treasure.glb` · `hd_treasure_pile.glb` | 두 번째·세 번째 거래의 보물. 금화와 루비는 보물 표면을 따라 놓임 |

[거래실 명세](docs/salon-manifest.json)에 원본과 배포본의 해시가 있습니다. 여섯 모델을 104,343,092바이트에서 4,919,216바이트로 줄이고 삼각형 207,102개를 남겼습니다. 세 번째 손님, 저울 체험판, 진열장 또는 촬영실에서 필요할 때 읽습니다. 빠진 모델은 기존 스캔에서 만든 접시와 도장, 전화기, 장부, 금화 더미로 대체합니다.

### 인물과 감정품, 저울 17종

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
npm run package
python3 tools/package.py --http-only
python3 tools/package.py --update-only
python3 tests/archives.py
```

| 결과물 | 용도 |
| --- | --- |
| `assets/game.min.js` | `src/main.js`와 Three.js, Draco, Meshopt 디코더를 포함하는 정적 번들 |
| `dist/Pawnshop-Noir-Chapter-Zero-v3.3.2.zip` | 직접 열기 및 정적 서버 겸용. `assets/offline/` 아래에 모델별 사본도 있어 브라우저가 로컬 GLB 접근을 차단해도 실행 가능 |
| `dist/Pawnshop-Noir-Chapter-Zero-v3.3.2-web.zip` | 정적 웹 서버 전용. 중복 사본을 빼고 GLB만 포함 |
| `dist/Pawnshop-Noir-v3.3.2-update.zip` | 웹 v2.1·v3.0·v3.1·v3.2·v3.3 폴더에 덮어쓰는 57개 파일. 단독 실행하려면 위의 전체 ZIP 중 하나를 사용 |

`npm run package`가 번들도 갱신합니다. 일반 웹 요청에서는 오프라인 사본을 받지 않습니다. 터치 기기는 손님과 감정품을 먼저 받고, 이후 배경 GLB를 2개씩 받습니다. 데스크톱은 최대 3개씩 배경을 준비합니다. 카메라가 움직일 때 쓰는 경량 메시 인덱스는 `assets/motion.js`로 분리했습니다. 이후 방문 모델은 앞선 거래를 정산할 때 준비합니다. `tests/archives.py`는 이 릴리스의 [모델 명세](docs/model-manifest.json)와 압축본을 비교하므로 새 모델을 배포할 때는 명세도 갱신하세요.

### 모바일 로딩과 컷신 전환 테스트

`src/arrivals/`에는 실제 게임 카메라로 촬영한 첫 화면이 있습니다. 인물이나 방의 구도를 바꿨다면 기본 리그와 스캔을 갖춘 작업 폴더에서 `node tools/arrivals.mjs`로 다시 촬영한 뒤 `npm run build`를 실행하세요.

```sh
node tests/mobile-start.mjs
BROWSER=webkit node tests/mobile-start.mjs
BROWSER=webkit node tests/reload.mjs
SPEED=2.5 RTT=160 node tests/cellular.mjs
SPEED=2.5 RTT=160 WAIT_REAL=1 node tests/cellular.mjs
node tests/streaming.mjs
node tests/handoff.mjs
BROWSER=webkit node tests/handoff.mjs
BROWSER=webkit SKIP_PENDING=1 node tests/handoff.mjs
```

- `mobile-start`는 이미지 디코딩 중단, 빈 픽셀, GLB 지연, 대화 중 복구, 감정에 들어간 뒤 도착한 모델, 반박 연출, 재시도와 경량 모드를 검사합니다. Chromium에서는 그래픽 중단과 복구도 재현합니다.
- `cellular`는 WebKit에서 모든 요청이 하나의 회선(`SPEED` Mbps, 요청당 `RTT` ms)을 공유하도록 제한합니다. 기본 동작은 감정이 열리면 바로 시작하는 것이며 `WAIT_REAL=1`이면 대화 중 루카와 시계의 GLB가 모두 도착할 때까지 기다립니다.
- `handoff`는 3단계 거래 후 티저 응답을 지연시키고, 화면에 합성된 픽셀과 포스터를 비교한 뒤 비밀 거래까지 진행합니다. 영상 재생에는 H.264와 AAC를 지원하는 브라우저가 필요합니다.

### 저울 체험판 테스트

`npm run build`를 먼저 실행하세요. Playwright가 조작 시험마다 임시 서버를 열고 닫습니다. 실제 장면에서 화면에 표시된 접시 위치와 물건 무게를 보고 거래합니다. 자세별 접촉 검사는 하단의 `salon.mjs`로 따로 실행합니다.

```sh
npx playwright install chromium webkit
node tests/portraits.mjs
BROWSER=webkit IPHONE=1 CAPTURE=test-results/portrait-iphone node tests/portraits.mjs
CAPTURE=test-results/portrait-iphone node tools/cast.mjs docs/cast.jpg
node tests/swindler.mjs
PHONE=1 TOUCH_DRAG=1 LANG_KO=0 node tests/swindler.mjs
BROWSER=webkit PHONE=1 TITLE=1 RESCUE=1 node tests/swindler.mjs
BROWSER=webkit KEYS=1 RESCUE=1 node tests/swindler.mjs
node tests/swindler-layout.mjs
BROWSER=webkit node tests/swindler-layout.mjs
node tests/salon.mjs
BROWSER=webkit PHONE=1 node tests/salon.mjs
node tests/cinema-clock.mjs
```

### 컷신 검수 도구

Chromium으로 본편의 렌더 코드를 실행해 네 장면을 각 세 시점에서 저장합니다. FFmpeg가 같은 시각의 원본 프레임을 추출합니다. 아래 산출물은 게임 ZIP과 분리되어 있습니다.

```sh
npx playwright install chromium
node tests/dailies.mjs
node tools/compare.mjs
node tools/compare.mjs --studio
METER=1 node tests/studio.mjs
```

움직이는 영상을 비교할 때는 H.264 인코더를 갖춘 FFmpeg와 WebKit이 필요합니다. 게임과 동일한 코드로 네 장면을 1/24초 간격으로 렌더링한 뒤, 60초짜리 세로 비교 영상과 가로 3D 영상을 내보냅니다. 장면마다 제공된 원본의 같은 구간 소리만 사용합니다. 세로 영상에는 한국어와 영어를 함께 표시하고 가로 영상은 플레이어에서 자막 트랙을 고를 수 있습니다. 프레임을 하나씩 저장하는 제작 과정이므로 이 영상으로 기기 성능을 측정할 수는 없습니다.

```sh
npx playwright install webkit
BROWSER=webkit SEQUENCE=1 CAPTURE=test-results/sequence node tests/dailies.mjs
CAPTURE=test-results/sequence node tools/reel.mjs test-results/proof
```

- `test-results/dailies/comparison.html`에서 **나란히** 또는 **겹쳐 보기**로 원본 영상과 게임 캡처를 비교합니다. **나란히** 화면의 두 **JPG ↓** 링크는 같은 시각의 원본과 게임 스틸을 각각 저장합니다. 이 파일은 GPU 없이도 열 수 있습니다.
- `test-results/dailies/studio.html`의 **실시간 3D 열기**를 누르면 같은 조명과 카메라로 3D 화면을 다시 그립니다. **3D 재생** 또는 시간 막대를 누르면 원본 비교를 잠시 닫고 선택한 장면을 자막과 함께 살펴볼 수 있습니다. 이 검수 파일은 무음입니다. 드래그, 휠, **시점 초기화**, **프레임 저장**을 지원합니다.
- `vito.glb`, `boss.glb`, `scale.glb`, `fake_gem.glb`와 환경·거래실 34종의 새 GLB를 끌어 놓아 교체합니다. **배포 모델 보기**와 **교체 모델 보기**로 같은 시점의 외형을 전환합니다. 파일 크기와 삼각형 수는 배포본부터 표시됩니다. **원본 복구**를 누르거나 창을 닫으면 교체가 해제됩니다. 파일은 외부에 전송되지 않습니다.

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

아래 명령은 원본을 수정하지 않고 인물과 거래용 원본 17종, 가게와 거리의 원본 28종, 거래실 소품 6종을 각각 변환합니다. `/path/to/new-cats`에는 새 `hd_owner.glb`와 `hd_vito.glb`를 넣습니다. 이 인자를 생략하면 원본 폴더에 있는 `boss.glb`와 `vito.glb`를 사용합니다. 녹색 장부는 거래실 입력 폴더에서 `hd_debt_ledger.glb`로 구분합니다. 같은 이름의 기존 갈색 장부는 가게 장면에 남습니다.

```sh
npm ci --prefix tools/optimize
node tools/optimize/pack.mjs /path/to/originals/assets/models dist/converted /path/to/new-cats
node tools/optimize/verify-cast.mjs /path/to/originals/assets/models dist/converted /path/to/new-cats
node tools/optimize/dressing.mjs /path/to/hd-originals dist/set
node tools/optimize/dressing.mjs /path/to/salon-originals dist/salon salon
```

네 고양이의 형상은 두 단계로 확인합니다. `verify-cast.mjs`는 압축 전후의 모델 ID를 확인하고, 순서가 달라진 삼각형까지 방향과 각 꼭짓점의 위치·UV·법선으로 짝지어 검사합니다. `node tests/portraits.mjs`는 게임에서 고개를 돌리고 카메라를 움직여도 얼굴이 원형을 유지하는지 확인합니다. [검사 결과와 재현 방법](docs/QA.md)을 참고하세요.

원본과 변환본의 SHA-256, 용량, 삼각형 수, 텍스처 폭을 `manifest.json`에 기록합니다. 잘못된 접선 속성만 제거하고 UV, 노멀, 금속성, 거칠기 맵을 유지합니다. 웹용은 Draco와 4:4:4 JPEG를 사용하며 인물과 거래용 모델 17개에는 원본 삼각형 2,963,108개가 남습니다. 천칭과 접시 위 소품은 움직일 때, 저성능 환경에서, 또는 여러 개가 쌓일 때 같은 정점과 재질을 쓰는 별도의 간소화된 삼각형 목록을 사용합니다.

환경 28종은 원본 394,949,332바이트에서 10,207,848바이트로 줄였습니다. 촬영 거리와 재질에 맞춰 381,118개 삼각형을 남겼습니다. 변환 결과를 검토한 뒤 `.glb`는 `assets/models/`, 명세는 순서대로 `docs/model-manifest.json`, `docs/dressing-manifest.json`, `docs/salon-manifest.json`에 넣습니다. 환경 세트는 원본 좌표와 1m 기준 축척을 사용합니다. 특정 키트의 일부를 분리하는 규칙은 이 버전의 원본에 맞춰져 있습니다.

```sh
node tools/optimize/motion.mjs
node tools/stock.mjs
npm run build
node tools/covers.mjs
```

`src/motion.bin`은 카메라가 움직일 때 사용할 정점 번호 목록입니다. 납품된 GLB를 교체하는 것만으로는 이 파일을 다시 만들 필요가 없습니다. 새 모델에는 노드와 정점 수가 일치할 때만 적용합니다. 배포용 기준 모델을 다시 제작한다면 위 절차로 목록과 오프닝 WebP를 함께 갱신하세요.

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

## 출처와 라이선스

- [엔딩 영상 3종과 저울 티저, 포스터 4종](assets/video/)은 프로젝트에서 제공한 웹용 Omni 파일을 그대로 사용했습니다.
- 고양이 4명, 감정품 9개, 천칭과 비밀 거래용 물건 3개는 이 프로젝트를 위해 제공된 Tripo GLB를 사용했습니다. [모델 명세](docs/model-manifest.json)에서 버전과 파일 해시를 확인할 수 있습니다.
- 가구와 카운터, 거리와 서류도 제공된 [Tripo 환경 28종](docs/dressing-manifest.json)과 [거래실 6종](docs/salon-manifest.json)에서 왔습니다. 비토의 모자는 옷걸이에서, 감정 도구는 루페 세트에서 분리했습니다. 네온 글자, 도장, 단서, 비, 연기와 빛은 렌더링 효과로 더했습니다. WebP 3개는 같은 세트를 게임에서 직접 렌더링한 로딩 화면입니다. 이전 버전의 생성 이미지 `rainy-district.png`와 `night-shift.png`는 이 배포본에 포함되지 않습니다.
- [Three.js](assets/Three-LICENSE.txt)와 [meshoptimizer](assets/Meshoptimizer-LICENSE.txt)는 MIT, [Draco](assets/Draco-LICENSE.txt)는 Apache 2.0 라이선스를 따릅니다. [Cinzel](assets/fonts/Cinzel-OFL.txt), [Noto Sans KR](assets/fonts/NotoSansKR-OFL.txt), [Noto Serif KR](assets/fonts/NotoSerifKR-OFL.txt)은 SIL Open Font License 1.1로 제공됩니다. 해당 라이선스를 ZIP에 포함합니다.
