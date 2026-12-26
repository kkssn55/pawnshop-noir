# 사기꾼의 저울 · 전당포의 밤

> 비가 그치면 빚쟁이가 온다. 자정 전까지 남은 손님은 셋. 그들의 거짓말에서 300달러를 벌어야 내일도 이 가게 문을 연다.

**Scales of the Swindler · Pawnshop Noir Chapter Zero v3.4 · 한국어 / English · 1인칭 3D 감정 게임**

22시 10분, 항구에서 총성이 울린 순간 멈춘 시계가 들어옵니다. UV로 흔적을 찾고 손님의 거짓말을 반박하세요. 마지막 손님이 떠나면 이번에는 당신이 저울을 속여야 합니다.

[컴투스 컴:온 요강과 검증 기록](docs/ComOn.md) · [세 손님과 네 결말](docs/diamond-branch.md) · [Tripo 모델 명세](docs/Tripo-Casting.md)

![비 오는 골목의 전당포와 오프닝](docs/opening.jpg)

## 바로 실행

- **작은 로컬판** `Pawnshop-Noir-Chapter-Zero-v3.4-local.zip`은 PC에서 압축을 모두 풀고 `index.html`을 여세요. 51개 모델은 파일 열기용 사본으로만 넣었습니다. 웹 서버에 올리려면 웹용을 고르세요.
- **직접 열기용** `Pawnshop-Noir-Chapter-Zero-v3.4.zip`을 폴더에 모두 풀고 맨 위의 `index.html`을 엽니다. 로컬 파일과 WebGL 2를 허용하는 최신 데스크톱 브라우저를 권장합니다. 외부 서버나 인터넷 연결이 필요 없습니다.
- **웹 배포용** `Pawnshop-Noir-Chapter-Zero-v3.4-web.zip`은 정적 호스팅에 올리거나 HTML 게임으로 업로드하세요. ZIP 루트에 `index.html`이 있습니다. 휴대폰에서는 파일 앱의 미리보기 대신 브라우저로 배포 주소에 접속하세요. 모델 45개와 영상·포스터 9개를 모두 포함합니다.
- **Git 저장소**에는 빌드된 번들과 51개 모델이 들어 있습니다. Node.js를 설치한 환경에서 아래 명령을 실행하고 [localhost:3000](http://localhost:3000/)을 엽니다. 서버 실행에 패키지 설치는 필요 없습니다. 저장소나 웹 배포본을 `file://`로 열면 브라우저의 보안 제한 때문에 프로시저럴 모델이 표시됩니다.

```sh
node tools/serve.mjs
```

**English quick start** — Extract the offline ZIP and open `index.html`, or run `node tools/serve.mjs` and visit [localhost:3000](http://localhost:3000/). Upload the web ZIP to static hosting. Play in a WebGL 2 browser. The game starts in English unless the browser language begins with `ko`. Switch languages in Settings.

You owe $1,500 by midnight. Your first inspection lasts 60 seconds. The next visitors allow 52, 60 or 68 seconds depending on your deals. Drag to rotate, scroll or pinch to zoom and tap glints under the lamp or UV. Try a magnet on rust and acid on flaking metal. Damaging an original costs time and money. Tap a statement, match a piece of evidence and choose **Call out** to lower the ask. Chain precise finds and call out a lie with 30 seconds left to earn a bonus. Identify a genuine part to unlock a risky lowball. After Vito’s visit, switch the goods on the brass scale when the owner looks away. Find a hidden UV mark to **Press for truth** during the offer. At the end, select a node on the neon chart for a clue. **Routes** on the title screen opens your completed runs. This is the prologue to *Scales of the Swindler*.

### 분기와 회차 기록

매입과 거절의 결과는 다음 손님에게 소문으로 전해집니다. 루카와 어떻게 거래했느냐에 따라 마라의 첫마디가 달라지고, 마라에게서 제보를 받으면 비토의 사건 기록이 미리 열립니다. 마라는 신고 포상금 $100과 맞바꿔 유리창을 두드려 줍니다. 주인이 한눈파는 시간은 매번 1.5초 늘어납니다.

1. **진실 추궁**은 손님의 물건에서 UV 흔적을 하나 이상 발견하면 감정 결정 창에서 열립니다. 버튼 오른쪽의 UV 숫자는 숨은 흔적을 찾은 손님 수입니다. 세 손님에게서 하나씩 모으면 3/3입니다.
2. **분기표**는 결말 영상 뒤에 열립니다. 이번 회차는 민트색 선, 지난 회차에서 발견한 선택은 금색 체크, 아직 가지 않은 곳은 회색 자물쇠로 표시합니다. 각 칸을 누르면 다음 회차에 시도할 방법을 알려 줍니다. 정직한 거래가 더 많으면 양심, 매정한 거래가 더 많으면 탐욕 쪽에 차이만큼 표시합니다.
3. **분기 기록**은 타이틀과 결말 화면에서 엽니다. 화살표 버튼이나 ← / →로 회차를 넘길 수 있습니다. 같은 브라우저와 주소에 저장됩니다. 저장이 차단된 환경에서는 창을 닫거나 새로고침하면 기록이 사라집니다.
4. 첫째와 둘째 거래 뒤에는 다음 손님부터, 셋째 영수증부터는 **저울부터 이어하기**로 돌아옵니다. 저울 진행 중 새로고침하면 저울 첫 거래부터 다시 시작합니다. 빚은 한 번만 차감합니다. **처음부터**는 진행 중인 회차만 지웁니다. 저울 연습, 재도전, 영상 다시 보기는 완주 횟수를 늘리지 않습니다.

[네 가지 결말과 선택별 조건 보기](docs/diamond-branch.md) · 스포일러 포함

### 이번 빌드에서 먼저 볼 장면

- 시작 화면의 **3D 진열장**에서 Tripo 51종을 돌려 보세요. 카운터 위 루페 세트의 가느다란 두 도구는 감정 중 자석과 시약 검사에 쓰입니다.
- 손님의 진술이나 기록된 증거를 누르면 실제 물건을 그 각도로 다시 보여줍니다. 반박을 준비하는 동안에는 인내심이 줄지 않고 물리 검사도 반복하지 않습니다.
- 비토가 서랍을 열면 같은 전당포의 황동 저울로 카메라가 다가갑니다. 컷신에서 왼쪽 아래 **일시 정지**를 누르고, 시간 막대를 옮긴 뒤 화면을 드래그하세요. 왼쪽 위 **원본 영상**으로 바꾸면 같은 시각의 영상을 확인할 수 있습니다. **JPG**를 누르면 지금 구도의 3D 장면만 저장합니다.

| 제공 영상 · 2.28초 | 게임 속 3D · 2.28초 |
| --- | --- |
| ![원본 영상 속 비토와 황동 천칭](docs/film-vito.jpg) | ![같은 시각에 게임 카메라로 본 비토와 황동 천칭](docs/on-the-hook.jpg) |

**보스의 거래**에서 카메라는 장부 너머 비토를 향합니다. 위 두 사진은 검수 도구의 같은 시점에서 각각 **JPG ↓**를 눌러 받은 파일입니다. 우측 장면에서 모자의 챙은 가게 옷걸이에서, 앞발은 비토의 기존 전신 모델에서 가져왔습니다. 수염 아래의 털과 앞발의 발가락은 영상보다 단순합니다. [다음 인물 시트](docs/Cinematic-Assets.md)에서 이 부분을 먼저 다룹니다.

**Explore the set** — Open the 3D collection from the title screen. Rotate and inspect the 51 Tripo scans. The teaser and four endings use that 3D set. Each ending has its own film, poster and bilingual captions. Look for the UV marks on the receipt in the true ending. Pause to inspect a shot, drag to orbit, or select **Film** to see the supplied clip at the same time. **CC** toggles the captions. While paused in 3D, pinch, scroll or tap the zoom factor. Use **JPG** to save a 1280×720 still without the interface. Replay the teaser or your ending from the final ledger.

### 이전 버전에서 업데이트

**v3.2** 직접 열기용에는 `Pawnshop-Noir-v3.4-from-v3.2.zip`, 웹용에는 `Pawnshop-Noir-v3.4-from-v3.2-web.zip`을 게임 폴더에 덮어쓰세요. 기존 GLB 45개와 영상 4편은 그대로 쓰고, HD 소품 6개와 장부 영상, 포스터, 새 코드와 화면을 추가합니다. 직접 열기용에는 새 소품의 오프라인 사본도 들어 있습니다.

**웹 v2.1, v3.0, v3.1**

기존 웹 폴더에 `Pawnshop-Noir-v3.4-update.zip`을 풉니다. 17개 기본 GLB는 그대로 두고 환경과 소품 34종, 영상과 포스터 각 5개, 앱 매니페스트와 아이콘, 배경 및 제어 파일을 갱신합니다. 구버전이 보이면 호스트의 HTML 캐시를 갱신하세요. 첫 설치에는 전체 ZIP이 필요합니다.

Safari에서 주인의 얼굴과 천칭이 검은 거울처럼 보이지 않도록 모델의 색상·노멀·금속성 및 거칠기 맵을 RGBA 픽셀로 읽어 올립니다. 터치형 Apple 기기에서는 메모리 사용량을 줄이기 위해 맵의 긴 변을 감정품 1,536px, 인물과 천칭 1,024px, 저울용 소품 512px 이내로 맞춥니다. 기존 GLB 파일과 단서 위치를 유지합니다. 터치 기기의 환경 모델은 거리에 따라 색상 맵의 긴 변을 384·512·768px로 제한하고, 노멀 및 재질 맵에는 절반 크기를 사용합니다.

## 한밤의 플레이

![루카와 회중시계를 만나는 1인칭 카운터](docs/counter.jpg)

시작 자금은 **$1,200**, 자정까지 갚아야 할 빚은 **$1,500**입니다. 첫날에는 회중시계, 보석함, 성배 순으로 사건을 만납니다. 다음 회차는 손님별로 다른 물건을 가져옵니다. 단서 없이 바로 협상할 수도 있습니다. 플레이 시간은 읽는 속도, 질문, 단서 수와 재시도에 따라 달라집니다.

1. **감정할 물건을 받습니다.** 처음에는 손님에게 던질 질문을 고릅니다. ‘감정 시작’을 누르면 첫 손님은 60초, 이후 손님은 앞선 거래에 따라 52초, 60초 또는 68초를 줍니다. 반짝임을 누르면 단서가 수첩에 기록됩니다. 미세한 흔적은 확대하고, **UV 추적**은 물건의 해당 면을 보여 줍니다. 빛나는 흔적을 직접 눌러야 증거가 됩니다.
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
| 비밀 거래 | 소품을 오른쪽 접시로 드래그하거나 선택 후 접시를 탭 | `1`~`3` 선택 · `Space` 놓기 · `Backspace` 하나 빼기 |

모바일 세로 첫 방문에는 약 2초간 회전 안내가 뜹니다. 시작할 때 지원되는 기기에서 전체화면과 가로 잠금을 요청합니다. iPhone Safari나 임베드된 웹뷰가 제한하면 현재 기기 방향으로 플레이가 시작됩니다. 휴대폰을 돌리면 화면도 따라갑니다. 세로 잠금을 켜 둔 상태라면 오른쪽 위의 휴대폰 회전 버튼을 눌러 가로 보기로 전환하고, 다시 눌러 돌아오세요. 브라우저 주소창이나 시스템 표시줄은 남을 수 있습니다. 화면 확대와 길게 누르기, 텍스트 선택은 게임 안에서 제한합니다. 언어는 새로 열 때마다 `navigator.language`가 `ko`로 시작하면 한국어, 나머지는 영어입니다.

### 실시간 컷신과 엔딩

비토의 마지막 대사를 듣고 서랍을 열면 저울 티저가 자동으로 시작됩니다. 비밀 거래의 결과를 받아들이거나 도전을 거절하면 결말에 맞는 영상이 재생되고 결산 카드가 열립니다. 저울에서 재도전하는 동안은 결말이 확정되지 않습니다.

보통은 3D로 시작합니다. 동작 줄이기나 소프트웨어 렌더링을 사용하면 영상부터 재생합니다. 직접 고른 방식은 다음 영상에도 적용됩니다. [카메라와 배우](src/scene/shots.js)는 원본의 시간을 읽어 같은 순간의 동작을 그립니다. 저울에 루비가 떨어지고, 비토가 몸을 기울이고, 빚을 갚으면 가게 문이 열립니다. 창밖에서 보는 장면은 같은 가게의 반대편에 카메라를 둡니다. 소리와 한·영 [자막](src/subtitles.json)은 어느 쪽으로 보든 같은 시각을 따릅니다.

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

비토와 정산하고 서랍을 열면 전당포 주인이 황동 천칭을 내밉니다. 초록색으로 바뀌면 가짜 보석, 고장 난 시계, 쇳덩이를 오른쪽 접시로 옮기세요. 물건을 더하거나 빼서 수평을 잠시 유지하면 한 거래가 성사됩니다. 주인이 돌아오기 전 경고음이 들리면 손을 떼세요. 주인이 볼 때 물건을 만지거나 손에 들고 있으면 적발됩니다.

60초 안에 왼쪽 붉은 원석의 무게에 맞춰 세 거래를 끝내면 **Scales of the Swindler — Coming to Steam** 예고가 나옵니다. 저울에 도전하기 전 거래를 거절해도 결산할 수 있습니다. 실패한 판은 다시 도전하면 지워집니다. 적발된 상태로 결산하면 적발 횟수와 평판에 반영됩니다.

<details>
<summary>네 결말과 자정 정산 조건 보기</summary>

- **붉은 낙인 · Marked** — $1,500이 모자라거나, 근거 없이 비토를 고발하거나, 후려치기가 두 번 이상 들키면 낙인이 남습니다. 저울 거래에서 들킨 결과를 받아들여도 이 결말입니다.
- **보스의 거래 · On the Hook** — 빚을 갚았어도 후려치기로 보스의 적대감을 샀거나, 계약에 서명하거나, 침묵을 사거나, 보상 없는 고발을 했다면 조직에 발이 묶입니다. 계약을 고르면 부족한 금액은 비토가 댑니다.
- **빚 청산 성공 · Clean Exit** — 위 위험 없이 빚을 갚습니다. 비토를 정면으로 고발하려면 유효한 반박과 평판 3 이상, 남은 인내심이 필요합니다.
- **진실의 장부 · The True Ledger** — 세 손님 모두와 정직하게 거래하고 빚을 갚은 뒤 저울에서 세 번 성공해야 합니다. 각 손님의 UV 흔적을 찾고 한 번 이상 반박해 마라의 제보와 비토의 장부를 받거나, 표면·UV 단서 15개를 모두 수집하세요. 전용 영상과 3D 장면 모두 사본에 숨은 이름을 보여 줍니다.

결말 카드의 최종 자금은 빚을 한 번 차감한 잔액입니다. 음수는 갚지 못한 금액입니다. 물증·검사 수에는 성공한 물리 검사도 포함합니다.

</details>

## Tripo 모델 51종

[추가 소품 6종](docs/salon-manifest.json)은 세 번째 손님부터 저울과 계약, 정산 장면을 위해 준비합니다. 첫 방문에는 첫 손님과 감정품, 매장 소품을 우선합니다.

[환경과 촬영용 28종](src/dressing.json)은 `assets/models/hd_*.glb`로 들어 있습니다. [컷별 에셋 가이드](docs/Cinematic-Assets.md)에 28개 파일명과 프롬프트, 촬영 시각, 다음 제작 우선순위를 정리했습니다. 실제 GLB를 같은 카메라 아래에서 비교하려면 아래의 **컷신 검수 도구**를 사용하세요.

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
- 제공된 17종은 Tripo 노드 ID를 식별해 [전용 보정](src/scene/tripo.js)을 적용합니다. 예를 들어 보석함의 잠금쇠가 앞을 향하고, 단검은 칼끝이 위를 향하며, 회중시계는 사슬 대신 문자판을 중심으로 돕니다. 세 손님의 재킷과 머리, 시선, 전당포 주인의 머리와 천칭 접시는 실행 중에 관절을 붙여 움직입니다. 다른 모델은 크기를 자동으로 맞추고 광선으로 표면을 찾습니다.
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
npm run test:contest
npm run package
python3 tools/package.py --http-only
python3 tools/package.py --file-only
python3 tools/package.py --update-only
python3 tests/archives.py
```

| 결과물 | 용도 |
| --- | --- |
| `assets/game.min.js` | `src/main.js`와 Three.js, Draco, Meshopt 디코더를 포함하는 정적 번들 |
| `dist/Pawnshop-Noir-Chapter-Zero-v3.4.zip` | 직접 열기 및 정적 서버 겸용. `assets/offline/` 아래에 모델별 사본도 있어 브라우저가 로컬 GLB 접근을 차단해도 실행 가능 |
| `dist/Pawnshop-Noir-Chapter-Zero-v3.4-local.zip` | PC에서 파일로 열기 전용. 웹 서버용 중복 모델을 뺀 전체 게임 |
| `dist/Pawnshop-Noir-Chapter-Zero-v3.4-web.zip` | 정적 웹 서버 전용. 중복 사본을 빼고 GLB만 포함 |
| `dist/Pawnshop-Noir-v3.4-update.zip` | 웹 v2.1, v3.0, v3.1 폴더에 덮어쓰는 웹 패치. 단독 실행하려면 위의 전체 ZIP 중 하나를 사용 |
| `dist/Pawnshop-Noir-v3.4-from-v3.2.zip` | v3.2 직접 열기용에 적용하는 패치 |
| `dist/Pawnshop-Noir-v3.4-from-v3.2-web.zip` | v3.2 웹용에 적용하는 패치 |

`npm run package`가 번들도 갱신합니다. 일반 웹 요청에서는 오프라인 사본을 받지 않습니다. 첫 손님과 감정품에 우선권을 주고, 환경 GLB는 최대 3개씩 불러옵니다. 이후 방문 모델은 앞선 거래를 정산할 때 준비합니다. `tests/archives.py`는 이 릴리스의 [모델 명세](docs/model-manifest.json)와 압축본을 비교하므로 새 모델을 배포할 때는 명세도 갱신하세요.

### 컷신 검수 도구

Chromium으로 본편의 렌더 코드를 실행해 네 장면을 각 세 시점에서 저장합니다. FFmpeg가 같은 시각의 원본 프레임을 추출합니다. 아래 산출물은 게임 ZIP과 분리되어 있습니다.

```sh
npx playwright install chromium
node tests/dailies.mjs
node tools/compare.mjs
node tools/compare.mjs --studio
node tests/studio.mjs
```

움직이는 영상을 비교할 때는 H.264 인코더를 갖춘 FFmpeg와 WebKit이 필요합니다. 게임과 동일한 코드로 네 장면을 1/24초 간격으로 렌더링한 뒤, 60초짜리 세로 비교 영상과 가로 3D 영상을 내보냅니다. 장면마다 제공된 원본의 같은 구간 소리만 사용합니다. 세로 영상에는 한국어와 영어를 함께 표시하고 가로 영상은 플레이어에서 자막 트랙을 고를 수 있습니다. 프레임을 하나씩 저장하는 제작 과정이므로 이 영상으로 기기 성능을 측정할 수는 없습니다.

```sh
npx playwright install webkit
BROWSER=webkit SEQUENCE=1 CAPTURE=test-results/sequence node tests/dailies.mjs
CAPTURE=test-results/sequence node tools/reel.mjs test-results/proof
```

- `test-results/dailies/comparison.html`에서 **나란히** 또는 **겹쳐 보기**로 원본 영상과 게임 캡처를 비교합니다. **나란히** 화면의 두 **JPG ↓** 링크는 같은 시각의 원본과 게임 스틸을 각각 저장합니다. 이 파일은 GPU 없이도 열 수 있습니다.
- `test-results/dailies/studio.html`의 **실시간 3D 열기**를 누르면 같은 조명과 카메라로 3D 화면을 다시 그립니다. **3D 재생** 또는 시간 막대를 누르면 원본 비교를 잠시 닫고 선택한 장면을 자막과 함께 살펴볼 수 있습니다. 이 검수 파일은 무음입니다. 드래그, 휠, **시점 초기화**, **프레임 저장**을 지원합니다.
- `vito.glb`, `boss.glb`, `scale.glb`, `fake_gem.glb`와 환경 28종의 새 GLB를 끌어 놓아 교체합니다. **배포 모델 보기**와 **교체 모델 보기**로 같은 시점의 외형을 전환합니다. 파일 크기와 삼각형 수는 배포본부터 표시됩니다. **원본 복구**를 누르거나 창을 닫으면 교체가 해제됩니다. 파일은 외부에 전송되지 않습니다.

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

일반 플레이에는 이 단계가 필요 없습니다. 아래 명령은 인물과 거래용 원본 17종, 가게와 거리의 원본 28종을 각각 변환합니다. 입력 폴더와 출력 폴더를 분리합니다.

```sh
npm ci --prefix tools/optimize
node tools/optimize/pack.mjs /path/to/originals/assets/models dist/converted
node tools/optimize/dressing.mjs /path/to/hd-originals dist/set
```

원본과 변환본의 SHA-256, 용량, 삼각형 수, 텍스처 폭을 `manifest.json`에 기록합니다. 잘못된 접선 속성만 제거하고 UV, 노멀, 금속성, 거칠기 맵을 유지합니다. 웹용은 Draco와 4:4:4 JPEG를 사용하며 기존 17개 모델에는 원본 삼각형 3,345,592개가 남습니다. 천칭과 접시 위 소품은 움직일 때, 저성능 환경에서, 또는 여러 개가 쌓일 때 같은 정점과 재질을 쓰는 별도의 간소화된 삼각형 목록을 사용합니다.

환경 28종은 원본 394,949,332바이트에서 10,207,848바이트로 줄였습니다. 촬영 거리와 재질에 맞춰 381,118개 삼각형을 남겼습니다. 변환 결과를 검토한 뒤 `.glb`는 `assets/models/`, 명세는 각각 `docs/model-manifest.json`과 `docs/dressing-manifest.json`에 넣습니다. 환경 세트는 원본 좌표와 1m 기준 축척을 사용합니다. 특정 키트의 일부를 분리하는 규칙은 이 버전의 원본에 맞춰져 있습니다.

```sh
node tools/optimize/motion.mjs
npm run build
node tools/covers.mjs
```

`src/motion.bin`은 카메라가 움직일 때 사용할 정점 번호 목록입니다. 납품된 GLB를 교체하는 것만으로는 이 파일을 다시 만들 필요가 없습니다. 새 모델에는 노드와 정점 수가 일치할 때만 적용합니다. 배포용 기준 모델을 다시 제작한다면 위 절차로 목록과 오프닝 WebP를 함께 갱신하세요.

### Tripo 제작용 ZIP

`dist/Tripo/index.html`에는 51개 GLB의 PNG, 영문 프롬프트와 네거티브 문구, 성묘 인물 4명의 대체 디자인 제안이 들어갑니다. **인게임 상반신**과 **원본 전신**을 전환해 같은 각도의 옷깃, 어깨와 눈높이를 비교할 수 있습니다. 모델 이름이나 파일명을 검색해 원하는 각도의 PNG를 여세요. 위에서 만든 검수 도구를 포함하면 **컷신에서 확인**이 있는 모델은 해당 시각의 3D 장면과 원본 영상 프레임을 직접 비교할 수 있습니다. 예를 들어 비토의 11.40초를 연 다음 새 `vito.glb`를 그 창에 놓으면 모자와 눈매에 드리우는 그림자를 확인할 수 있습니다.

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

- [엔딩 영상 3종과 저울 티저, 포스터 4종](assets/video/)은 프로젝트에서 제공한 웹용 Omni 파일을 그대로 사용했습니다. [진실의 장부 포스터](assets/video/ending-ledger-poster.jpg)는 게임의 실시간 3D 장면에서 추출했습니다. [장부 전용 영상](assets/video/ending-ledger.mp4)은 같은 세트에서 360프레임을 촬영하고 게임의 효과음을 입혔습니다. [제작 도구](tools/ledger.mjs)에 재생성 절차가 있습니다.
- 고양이 4명, 감정품 9개, 천칭과 비밀 거래용 물건 3개는 이 프로젝트를 위해 제공된 Tripo GLB를 사용했습니다. [모델 명세](docs/model-manifest.json)에서 버전과 파일 해시를 확인할 수 있습니다.
- 가구와 카운터, 거리와 서류도 제공된 [Tripo 환경 28종](docs/dressing-manifest.json)에서 왔습니다. 비토의 모자는 옷걸이에서, 감정 도구는 루페 세트에서 분리했습니다. 네온 글자, 도장, 단서, 비, 연기와 빛은 렌더링 효과로 더했습니다. WebP 3개는 같은 세트를 게임에서 직접 렌더링한 로딩 화면입니다. 이전 버전의 생성 이미지 `rainy-district.png`와 `night-shift.png`는 이 배포본에 포함되지 않습니다. 최신 저울과 인장 등 [Tripo 추가 소품 6종](docs/salon-manifest.json)도 게임 안에서 사용합니다.
- [Three.js](assets/Three-LICENSE.txt)와 [meshoptimizer](assets/Meshoptimizer-LICENSE.txt)는 MIT, [Draco](assets/Draco-LICENSE.txt)는 Apache 2.0 라이선스를 따릅니다. [Cinzel](assets/fonts/Cinzel-OFL.txt), [Noto Sans KR](assets/fonts/NotoSansKR-OFL.txt), [Noto Serif KR](assets/fonts/NotoSerifKR-OFL.txt)은 SIL Open Font License 1.1로 제공됩니다. 해당 라이선스를 ZIP에 포함합니다.
