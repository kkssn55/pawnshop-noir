# Pawnshop Noir: Chapter Zero

> **한 줄 훅:** 비가 그치면 빚쟁이가 온다 — 자정 전까지 찾아오는 마피아 고양이 손님 3명의 유물을 60초 안에 감정하고 거짓말을 꿰뚫어 **$1,500의 빚**과 목숨을 건지는 **1인칭 3D 누아르 감정·심문 스릴러**.

**Tripothon S1.5 Game Jam · Chapter Zero v3.0 · 한국어 / English · 무설치 WebGL 2 · 평균 7~10분 완주**

| 오프닝 & 즉시 진입 | 3D 전당포 카운터 & 60초 감정 |
| :---: | :---: |
| ![비 오는 골목의 전당포와 오프닝](docs/opening.jpg) | ![루카와 회중시계를 만나는 1인칭 카운터](docs/counter.jpg) |
| **UV 형광 단서 & 거짓말 반박** | **다이아몬드 선택 파급 & 4종 결말 도감** |
| ![UV 조명으로 보석함의 숨은 문양을 살피는 화면](docs/uv.jpg) | ![네 가지 결말 도감과 진실의 장부 결산](docs/ending-4-true-ledger.jpg) |

## 30초 즉시 실행 (Quick Run)

외부 패키지 설치나 빌드 없이 Node.js 기본 내장 모듈만으로 즉시 실행됩니다.

```sh
node tools/serve.mjs
# 브라우저에서 http://localhost:3000 접속 (Enter 키로 즉시 시작)
```

- **오프라인 직접 열기 (`file://`)**: `Pawnshop-Noir-Chapter-Zero-v3.0.zip` 압축 해제 → `index.html` 더블클릭 (서버·인터넷 불필요)
- **정적 웹 호스팅**: `Pawnshop-Noir-Chapter-Zero-v3.0-web.zip` 업로드 (17종 인물·유물 + 28종 3D 실내 GLB + 영상 4편 포함)
- **English Quick Start**: Run `node tools/serve.mjs` → open [http://localhost:3000](http://localhost:3000/) (or extract the offline ZIP and open `index.html`). You owe **$1,500** by midnight across 3 mafia feline visitors. Inspect 3D relics in 60s under lamp/UV/magnet/acid, pair clues with lies to slash the ask, weigh alley rumors across a diamond-branching narrative toward 4 endings, and survive the owner’s after-hours brass scale. Switch **한국어 / English** anytime in Settings (`Esc`).

## 플레이 방법 (4단계 핵심 루프)

1. **관찰·감정 (60초)**: 유물을 드래그해 돌리고 확대해 반짝이는 흔적을 찾습니다. **UV 라이트(`U`)**로 숨은 형광 각인을 비추고, 의심 부위(A·B·C)에 **자석(`3`)·산성 시약(`4`)**을 시험합니다(진품 훼손 시 인내심 `−20s` 및 배상금 차감).
2. **거짓말 반박 (`들이밀기`)**: 단서만 찾으면 감정 수당만 받습니다. 좌측 **손님의 대사**를 누르고 모순되는 증거를 들이밀어야 요구 매입가가 내려갑니다(`30s` 이상 남기고 `16s` 내 정밀 연속 발견 후 반박 시 `$100~$200` 콤보 보너스).
3. **협상과 골목 소문**: 정직하게 감가 매입할지, 진품을 위조품이라 속여 후려칠지(허세 확률·적발 리스크), 밀수꾼의 제보를 살지 결정합니다. 모든 선택은 **평판과 골목 소문**으로 남아 다음 손님의 인내심(`±8~10초`), 악명 할증(`+$120`), 전용 선택지(`마라의 제보`, `비토 정면 추궁`)를 바꿉니다.
4. **자정 비밀 거래와 4종 결말**: 마지막 손님 비토가 떠난 뒤 전당포 주인이 등을 돌린 틈(`초록 눈`)에 **황동 천칭**의 수평을 맞춰 위조품 3건을 바꿔치기하고, 누적 자금·평판·단서·소문 조합에 따라 **4가지 결말 도감**을 해금합니다.

## 핵심 차별점 (Key Differentiators)

- **풀 3D 전당포 실내 & 4단계 시네마틱 카메라**: 28종 Tripo HD 실내 소품(Draco+Meshopt 2단 LOD, `376.7MB → 9.46MB` 경량화)과 창밖 빗줄기·네온 역광 속에서 `입장 돌리 → 카운터 클로즈업 → 감정 줌 → 플레이 고정점`으로 끊김 없이 이어지는 1인칭 원근 연출 ([컷씬 스틸컷 5종](docs/cutscene-2-counter-closeup.jpg)).
- **손끝으로 검증하는 포렌식 감정**: 단순 클릭 찾기가 아니라 유물 회전 각도에 반응하는 표면 반짝임, UV 자외선 형광 투사, 진품 훼손 리스크가 걸린 자석·시약 물리 검사, 8초 돌발 사건 제지가 맞물리는 밀도 높은 60초.
- **겉보기가 아닌 실질적 다이아몬드 분기**: 손님 3명(루카 → 마라 → 비토)의 선택이 합류 지점마다 대사·인내심·할증·증언 보상으로 돌아오며 4개의 고유 결말로 수렴 ([다이아몬드 분기 Mermaid 플로우차트](docs/diamond-branch.md)).
- **외부 에셋 의존 0% 실시간 합성 사운드 & 다중 폴백**: 16마디 누아르 재즈, 빗소리, 심장박동, 도구 효과음을 Web Audio API로 실시간 합성하며, 무음 플레이 시각 경고·WebGL 2 안내 카드·비디오 포스터 폴백·프로시저럴 3D 대체 모델을 모두 내장.
- **데스크톱·모바일 세로/가로·풀 키보드 완주**: `320×568`부터 와이드 모니터까지 겹침 없는 반응형 UI와 마우스 없이 타이틀부터 엔딩까지 완주 가능한 키보드 단축키 지원 ([공모전 3라운드 심사·검증 기록](docs/contest-audit.md) · [QA 완주 계측](docs/QA.md)).

<details>
<summary>v2.1에서 v3.0 업데이트 안내 및 Safari 메모리 최적화 세부 사항</summary>

기존 웹 배포 폴더에 `Pawnshop-Noir-v3.0-update.zip`을 풀면 `index.html`, `style.css`, `assets/game.min.js`, 3D 실내 GLB 28종(`assets/interior/`), `assets/video/`의 MP4 4개와 JPG 4개를 갱신합니다. 홈 화면용 `manifest.webmanifest`와 `assets/icons/`의 아이콘 3개를 포함해 폴더 구조를 모두 유지하세요. 새 HTML에서 CSS와 JS 주소가 `?v=3.0.7`로 끝나는지 확인하세요. 첫 설치에는 전체 ZIP이 필요합니다.

Safari에서 주인의 얼굴과 천칭이 검은 거울처럼 보이지 않도록 모델의 색상·노멀·금속성 및 거칠기 맵을 RGBA 픽셀로 읽어 올립니다. 터치형 Apple 기기에서는 메모리 사용량을 줄이기 위해 맵의 긴 변을 감정품 1,536px, 인물과 천칭 1,024px, 저울용 소품 512px 이내로 맞춥니다. GLB 파일과 메시, 단서 위치는 유지합니다.

</details>

## 한밤의 플레이 상세 가이드

![대사와 증거를 짝짓는 화면](docs/call-out.jpg)

시작 자금은 **$1,200**, 자정까지 갚아야 할 빚은 **$1,500**입니다. 손님 세 명과 저울 한 판까지 일반적인 진행은 **약 7~10분**입니다. 단서 없이 바로 협상할 수도 있습니다. 한국어 자동 플레이에서 세 물건의 증거 21개를 모두 모으고 아홉 진술을 반박한 경로는 영상 두 편과 결산까지 13분 29초가 걸렸습니다. 읽는 속도와 재시도 횟수에 따라 달라집니다. [측정 조건과 완주 기록](docs/QA.md)을 참고하세요.

1. **감정할 물건을 받습니다.** 처음에는 손님에게 던질 질문을 고릅니다. 모델을 준비하고 ‘감정 시작’을 누른 뒤에 60초가 시작됩니다. 반짝임을 누르면 단서가 수첩에 기록됩니다. 미세한 흔적은 확대하고, 보이지 않는 잉크에는 UV를 비춰 보세요.
2. **검사 도구는 부위부터 고릅니다.** 각 물건의 A·B·C 중 하나를 물체 위나 수첩에서 선택합니다. 붉은 녹이 보이는 철심에는 자석이 붙고, 들뜬 도금에는 시약이 초록 거품을 냅니다. 반응이 없으면 4초, 진품을 훼손하면 20초와 물건에 따라 $70~180을 잃습니다. 피해액은 거래를 거절해도 배상합니다. 도구를 내려놓으면 이전의 각도와 줌, 조명으로 돌아갑니다.
3. **거짓말을 들이밉니다.** 단서 발견은 감정료만 줍니다. 손님의 말을 누르고 근거를 골라 ‘들이밀기’를 해야 요구가가 내려갑니다. 수첩 속 증거나 검사 결과에서 먼저 시작해도 됩니다. 틀리면 인내심 6초와 평판 1을 잃고 연속 기록이 끊깁니다.
4. **정밀 감정으로 보너스를 노립니다.** 단서를 정면으로 맞추거나 물리 검사에 성공하면 정밀 감정입니다. 16초 안에 연달아 발견하면 감정료가 ×1.5, ×2.0까지 오릅니다. 인내심이 30초 이상 남았을 때 연속 기록을 유지하며 반박하면 손님당 한 번, 2회 $100, 3회 $150, 4회 이상 $200을 더 받습니다. 물건별 돌발 사건은 8초 안에 대응하면 추가 증언과 $20을 줍니다.
5. **거래를 결정합니다.** 마지막 질문에는 정답 수당 $15이 걸립니다. 감가에 성공하면 낮춘 가격으로 매입할 수 있습니다. 진품 부위를 확인하면 ‘진품을 가짜로 몰기’도 열립니다. 예상 수익과 성공 확률을 보고 결정하세요. 들키면 평판이 2 떨어지고 보스 적대도와 적발 횟수가 각각 1 늘어납니다.
6. **시간을 확인하세요.** 수첩에서 증거를 읽거나 대화·반박·협상·설정 창을 연 동안, 물리 검사 연출 중, 탭이 숨겨진 동안 시계는 멈춥니다. 단서를 전부 찾아도 협상 전에는 시간이 흐릅니다. 15초부터 심장 소리가 빨라집니다. 시간이 다 되면 수당이 사라지고 루카는 물건을 낚아챕니다. 마라는 마지막 제안만 받고 비토는 증언 보상을 막습니다.

### 조작

| 기능 | 마우스와 터치 | 키보드 |
| --- | --- | --- |
| 진행 · 대화 선택 | 시작 / 감정 시작 / 다음 손님 / 선택지 클릭 | `Enter` 또는 `Space` 진행 · `1`~`5` 선택지 즉시 선택 |
| 회전 · 뒤집기 | 드래그 · 빈 곳 더블탭 또는 뒤집기 | 방향키 · `F` |
| 확대 · 초기화 | 휠, 두 손가락, 확대 버튼 · 회전 버튼 | `+` / `−` · `R` |
| 감정 조명 | 스탠드 / UV 라이트 | `1` / `2` 또는 `U` |
| 물리 검사 | 자석 또는 시약 → 부위 선택 → 검사 버튼 | `3` / `4` · `A` / `B` / `C` · `Enter` · `Esc`로 내려놓기 |
| 거짓말 반박 | 대사 → 증거 → 들이밀기 | `Tab` 이동 후 `Enter` |
| 힌트 · 협상 · 돌발 | 반짝임, 힌트, 수첩, 협상, 돌발 제지 버튼 | `H` 힌트 · `N` 협상 · `I` 돌발 제지 |
| 설정 · 화면 | 오른쪽 위 소리, 전체화면, 설정 | `Esc` 취소 / 닫기 / 전체화면 종료 |
| 비밀 거래 | 소품을 오른쪽 접시로 드래그하거나 선택 후 접시를 탭 | `1`~`3` 선택 · `Space` 놓기 · `Backspace` 하나 빼기 |

### 화면 방향과 홈 화면 추가

**PC**에서는 창을 좁히거나 세로 모니터를 써도 가로형 게임 화면을 유지합니다. 화면이 좁으면 위아래에 여백이 생깁니다.

**모바일**에서는 [게임](https://studioashbell.com/pawnshop-noir/)을 처음 열면 오른쪽 위의 화면 전환 버튼과 홈 화면 추가 방법을 안내합니다. 세로 화면에서 소리와 설정 사이의 버튼을 탭하면 가로로 전환되고, 다시 누르면 돌아갑니다. 게임 시작 시 지원하는 기기에서는 전체 화면과 가로 잠금을 요청합니다. 브라우저가 제한해도 화면 전환 버튼은 사용할 수 있습니다.

- **iPhone·iPad**에서 Safari의 공유 → **홈 화면에 추가** → 추가를 누릅니다. ‘웹 앱으로 열기’ 옵션이 보이면 켜세요.
- **Android**에서 Chrome의 ⋮ 메뉴 → **앱 설치** 또는 **홈 화면에 추가**를 누릅니다.
- 홈 화면 아이콘으로 열면 앱처럼 플레이할 수 있습니다. 브라우저와 OS에 따라 일부 시스템 표시줄이 남을 수 있습니다.

안내는 닫기, 화면 전환, 설정 열기 또는 게임 시작으로 닫힙니다. 표시 기록은 브라우저의 로컬 저장소에 남습니다. 사이트 데이터를 지우거나 저장 공간이 분리된 앱으로 실행하면 다시 표시될 수 있습니다. 이미 웹 앱으로 실행 중이면 설치 안내는 생략합니다. 언어는 새로 열 때마다 `navigator.language`가 `ko`로 시작하면 한국어, 나머지는 영어입니다.

### 전환 영상과 엔딩

비토의 마지막 대사를 듣고 서랍을 열면 저울 티저가 자동으로 시작됩니다. 비밀 거래의 결과를 받아들이거나 도전을 거절하면 결말에 맞는 영상이 재생되고 결산 카드가 열립니다. 저울에서 재도전하는 동안은 결말이 확정되지 않습니다.

| 순서 | 영상 | 대체 포스터 |
| --- | --- | --- |
| 비토 → 비밀 거래 | `teaser-scales.mp4` | `teaser-scales-poster.jpg` |
| 빚 청산 성공 · Clean Exit | `ending-clean-exit.mp4` | `ending-clean-exit-poster.jpg` |
| 진실의 장부 · The True Ledger | `ending-clean-exit.mp4` *(전용 자막)* | `ending-clean-exit-poster.jpg` |
| 보스의 거래 · On the Hook | `ending-on-the-hook.mp4` | `ending-on-the-hook-poster.jpg` |
| 붉은 낙인 · Marked | `ending-marked.mp4` | `ending-marked-poster.jpg` |

[파일 매핑](src/movies.json)은 `assets/video/` 기준입니다. 각 영상은 1280×720 H.264/AAC, 15초입니다. 카운터에서 감정하는 동안에는 영상을 요청하지 않습니다. 화면 비율을 유지하고 남는 공간은 검은색으로 채웁니다. 영상 중에는 재즈와 빗소리를 일시 정지합니다.

- 우상단 **소리**로 음소거를 전환합니다. 브라우저가 소리가 있는 자동 재생을 막으면 해당 영상만 무음으로 다시 시도합니다. 게임에서 음소거를 선택했다면 처음부터 무음으로 시작합니다.
- 우하단 **건너뛰기** 또는 `Esc`로 언제든 다음 장면으로 갑니다. 영상이 끝나거나 건너뛰면 한 번만 전환됩니다.
- 자막에는 말하는 인물의 이름이 하늘색으로 붙고, 내레이션에는 이름이 없습니다. 글자 크기는 영상 크기를 따르며, 세로로 든 휴대폰에서는 영상 바로 아래에 나옵니다. 대사와 시간, 화자 이름은 [자막 파일](src/subtitles.json)에서 고친 뒤 `npm run build`로 반영합니다.
- 재생에 실패하거나 4.5초간 진행이 없으면 포스터를 약 2초간 보여주고 이어갑니다. 포스터도 열리지 않으면 바로 다음 장면으로 갑니다. HTTP에서 이미 끝까지 버퍼링된 영상이 도중에 멈춘 경우에 한해 원본 MP4를 메모리에서 한 번 더 엽니다. 이때 같은 영상을 다시 요청할 수 있습니다.
- iPhone에서는 `playsinline`, `webkit-playsinline`, `preload="metadata"`로 인라인 재생합니다. 웹 호스트에서 `video/mp4`와 `image/jpeg` MIME 형식 및 바이트 범위 요청(HTTP 206)을 지원하는지 확인하세요. 저장소의 로컬 서버도 이를 지원합니다.

**Movie controls** — The 15-second scale teaser plays after Vito. Your ending film plays before the final ledger. Use **Sound On/Off** in the top right. Select **Skip** in the bottom right or press `Esc` to continue. Subtitles name the speaker in light blue. Narration has no name. If a film cannot play, its poster leads to the next scene.

### 비밀 거래 《사기꾼의 저울》

![전당포 주인이 시선을 돌린 순간의 천칭과 소품](docs/after-hours.jpg)

비토와 정산하고 서랍을 열면 전당포 주인이 황동 천칭을 내밉니다. 초록색으로 바뀌면 가짜 보석, 고장 난 시계, 쇳덩이를 오른쪽 접시로 옮기세요. 물건을 더하거나 빼서 수평을 잠시 유지하면 한 거래가 성사됩니다. 주인이 돌아오기 전 경고음이 들리면 손을 떼세요. 주인이 볼 때 물건을 만지거나 손에 들고 있으면 적발됩니다.

60초 안에 세 거래를 끝내면 **Scales of the Swindler — Coming to Steam** 예고가 나옵니다. 저울에 도전하기 전 거래를 거절해도 결산할 수 있습니다. 실패한 판은 다시 도전하면 지워집니다. 적발된 상태로 결산하면 적발 횟수와 평판에 반영됩니다.

<details>
<summary>네 결말과 다이아몬드 분기 · 자정 정산 조건 보기</summary>

손님 3명(루카 → 마라 → 비토)의 선택과 합류 효과가 이어지는 전체 Mermaid 플로우차트와 조건 표는 **[다이아몬드 분기 구조](docs/diamond-branch.md)** 문서에서 확인할 수 있습니다.

- **붉은 낙인 · Marked** — $1,500이 모자라거나, 근거 없이 비토를 고발하거나, 후려치기가 두 번 이상 들키면 낙인이 남습니다. 저울 거래에서 들킨 결과를 받아들여도 이 결말입니다.
- **보스의 거래 · On the Hook** — 빚을 갚았어도 후려치기로 보스의 적대감을 샀거나, 계약에 서명하거나, 침묵을 사거나, 보상 없는 고발을 했다면 조직에 발이 묶입니다. 계약을 고르면 부족한 금액은 비토가 댑니다.
- **진실의 장부 · The True Ledger** — 세 손님 모두 정직하게 거래하고(루카 매입/감가, 마라 위조 거절/제보 거래, 비토 증거 반박/장부 압박), 허세 적발 없이 표면·UV 단서 15개를 모두 수집한 뒤 황동 저울 거래까지 성공하면 도달합니다.
- **빚 청산 성공 · Clean Exit** — 위 위험 없이 자력으로 빚을 갚았으나 단서 일부를 놓쳤거나 중립·허세 거래를 섞었거나 저울 도전을 건너뛴 경우 도달합니다. 비토를 정면으로 고발하려면 유효한 반박과 평판 3 이상, 남은 인내심이 필요합니다.

결말 카드의 최종 자금은 빚을 한 번 차감한 잔액입니다. 음수는 갚지 못한 금액입니다. 단서 수에는 성공한 물리 검사도 포함합니다. 진행 중인 거래 상태는 손님이 바뀔 때마다 로컬 저장소에 자동 저장되어 새로고침 후 이어할 수 있습니다.

</details>

## Tripo 모델 17종

파일명은 [src/slots.json](src/slots.json)에 고정되어 있습니다. 대소문자를 지켜 **`assets/models/`**에 넣으세요. 새 모델로 교체해도 실시간 조명과 단서는 게임이 처리합니다. [Tripo 제작 수첩](docs/Tripo-Guide.md)에서 물건별 영문 프롬프트, 공통 네거티브 문구, 재질 설정 예시를 볼 수 있습니다.

| 등장 장면 | 인물 | 물건 |
| --- | --- | --- |
| 1 · 말단 조직원 | `luca.glb` | `watch.glb` 회중시계 · `lighter.glb` 황동 라이터 · `camera.glb` 카메라 |
| 2 · 밀수꾼 | `mara.glb` | `jewel_box.glb` 골동품 보석함 · `dagger.glb` 단검 · `perfume.glb` 향수병 |
| 3 · 마피아 간부 | `vito.glb` | `chalice.glb` 성배 · `ring.glb` 인장 반지 · `mask.glb` 야회 가면 |
| 비밀 거래 | `boss.glb` | `scale.glb` 천칭 · `fake_gem.glb` 가짜 보석 · `broken_watch.glb` 고장 난 손목시계 · `scrap_iron.glb` 쇳덩이 |

- HTTP로 실행 중이면 파일을 바꾸고 새로고침하세요. 직접 열기용 ZIP은 모델을 바꾼 뒤 다시 패키징하세요. 정상적인 파일이 없는 슬롯에는 Three.js로 만든 모델이 나타납니다. 브라우저가 압축된 모델을 풀지 못할 때도 같은 모델로 진행합니다. 손님, 개인 소장품과 비밀 거래 소품을 따로 교체할 수 있습니다.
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

검사 도구의 부위와 반박의 근거는 [src/game/testimony.js](src/game/testimony.js)에 있습니다. 부위의 `x`, `y`는 정면을 기준으로 왼쪽 아래가 (0, 0), 오른쪽 위가 (1, 1)인 비율입니다. 이 위치에서 실제 표면으로 광선을 쏘므로 방향과 크기가 크게 다른 모델로 교체했다면 좌표도 확인하세요.

일반 플레이에서는 무작위로 하나씩 고릅니다. 다시하기를 누르면 각 손님은 직전 방문과 다른 물건을 가져옵니다. 특정 장면을 확인할 때는 주소 끝에 아래와 같이 `lots` 쿼리를 붙이세요.

- [회중시계 → 보석함 → 성배](http://localhost:3000/?lots=watch,jewel_box,chalice)
- [라이터 → 단검 → 반지](http://localhost:3000/?lots=lighter,dagger,ring)
- [카메라 → 향수병 → 가면](http://localhost:3000/?lots=camera,perfume,mask)

</details>

## 빌드와 ZIP 생성

개발에는 Node.js 22 이상과 Python 3.10 이상을 권장합니다. Three.js, 디코더, 글꼴, 배경은 로컬 파일에 포함됩니다. 단서 잉크와 책상 표면처럼 게임이 직접 그리는 그림은 기기가 그래픽 메모리를 회수해도 원래대로 다시 그립니다. 빗소리, 16마디의 재즈 연주, 심장박동과 도구별 효과음을 Web Audio API로 합성합니다. 첫 입력으로 오디오를 엽니다. 통화 중이거나 다른 앱이 스피커를 쓰고 있어 재생이 거부되면 무음으로 진행하다가 다음 입력에서 다시 시도합니다.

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
| `dist/Pawnshop-Noir-Chapter-Zero-v3.0.zip` | 직접 열기 및 정적 서버 겸용. `assets/offline/` 아래에 모델별 사본도 있어 브라우저가 로컬 GLB 접근을 차단해도 실행 가능 |
| `dist/Pawnshop-Noir-Chapter-Zero-v3.0-web.zip` | 정적 웹 서버 전용. 중복 오프라인 사본을 빼고 인물·유물 17종 및 실내 28종 GLB 포함 |
| `dist/Pawnshop-Noir-v3.0-update.zip` | 기존 v2.1 폴더에 덮어쓰는 43개 파일(번들·PWA·영상 4편·실내 GLB 28종). 단독 실행하려면 위의 전체 ZIP 중 하나를 사용 |

`npm run package`가 번들도 갱신합니다. 일반 웹 요청에서는 오프라인 사본을 받지 않습니다. 첫 손님·감정품과 실내 소품을 타이틀 화면에서 백그라운드로 미리 준비하고, 이후 방문의 인물·유물 모델은 앞선 거래를 정산할 때 불러옵니다. `tests/archives.py`는 이 릴리스의 [모델 명세](docs/model-manifest.json) 및 [실내 모델 명세](docs/interior-manifest.json)와 압축본을 비교하므로 새 모델을 배포할 때는 명세도 갱신하세요.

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

- [엔딩 영상 3종과 저울 티저, 포스터 4종](assets/video/)은 프로젝트에서 제공한 웹용 Omni 파일을 그대로 사용했습니다.
- 고양이 4명, 감정품 9개, 천칭과 비밀 거래용 물건 3개, 그리고 전당포 실내 소품 28종은 이 프로젝트를 위해 제공된 Tripo GLB를 사용했습니다. [모델 명세](docs/model-manifest.json)와 [실내 모델 명세](docs/interior-manifest.json)에서 버전과 파일 해시를 확인할 수 있습니다.
- `assets/rainy-district.png`와 `assets/night-shift.png`는 프로젝트용으로 이미지 생성 도구를 사용해 제작했습니다. 카운터, 스탠드, 단서, 저울의 봉인 주머니와 대체 모델은 코드로 렌더링합니다.
- [Three.js](assets/Three-LICENSE.txt)와 [meshoptimizer](assets/Meshoptimizer-LICENSE.txt)는 MIT, [Draco](assets/Draco-LICENSE.txt)는 Apache 2.0 라이선스를 따릅니다. [Cinzel](assets/fonts/Cinzel-OFL.txt), [Noto Sans KR](assets/fonts/NotoSansKR-OFL.txt), [Noto Serif KR](assets/fonts/NotoSerifKR-OFL.txt)은 SIL Open Font License 1.1로 제공됩니다. 해당 라이선스를 ZIP에 포함합니다.
