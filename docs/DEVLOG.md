# Pawnshop Noir: Chapter Zero · Tripothon S1.5

## Starting point

We began with an empty repository on **21 December 2026** (`2868a3e`). The first playable counter, three appraisals and a balance game followed in `ff13115`. This log uses the repository’s commit dates in Korea Standard Time (UTC+9). The first commit dates the project. Competition eligibility and the official start date are separate matters.

The **27 December voice pass** began at **v4.1, `feat/chapter-zero` / `f0bc6fe`**. This build already contained the three visitors, nine lots, 51 fitted Tripo models, the crime ledger, bilingual writing, five films, the music and effects. The voice pass reuses them. Its new work includes selective English performances, independent voice controls, timed film cues, audio editing, distribution checks and playback verification.

## Development record

| Date (KST) | What changed | Evidence |
|---|---|---|
| 2026-12-21 | The player could rotate an object, use two lights, question a customer and settle a deal at the pawn counter. | `ff13115`, `9cdd4fa` |
| 2026-12-22 | Fitted the first 17 Tripo models, expanded to nine possible lots and corrected WebKit texture colour. Added evidence-based bargaining, the first three ending films and bilingual subtitles. | `e0cd9f4`, `6edec04`, `2d74b3a`, `8fd7d0a`, `5537759` |
| 2026-12-25 | Added 28 interior and street scans, staged the cast and tuned the silhouettes, eyes and hands against the counter. | `410b9cc`, `cdcc630`, `eaf821b` |
| 2026-12-26 | Prototyped diamond branching on the separate `feat/chapter-zero-diamond` line. Choices split at the counter and rejoined at the next arrival, carrying earlier decisions into the ending. That prototype had four outcomes. Its changes were kept on their own branch. | `42a8136`, `0926988` |
| 2026-12-26 | On Chapter Zero, added six more scans and replaced **Vito and the pawnbroker** with new feline Tripo models. Retained Luca and Mara and checked all four faces at eye level and during object rotation. | `3e5421d`, `96255eb`, `593df01` |
| 2026-12-26 | Implemented the current ledger and witness decisions, Vault 17 confrontation and midnight call. Deals converge on the next visitor with different testimony, cash and risk. Added **Caught Red-Handed** and **Silenced**, bringing this branch to **five endings**. Removed the scales teaser from the playable route. | `bf3abbe`, `3d7984a`, `d123e9c` |
| 2026-12-27 | Verified the v4.1 mobile and desktop distributions. Locked the dialogue source to `f0bc6fe`. The 18 superseded pairs from Draft PR #2 were excluded. | `f0bc6fe`, 690 bilingual script entries |
| 2026-12-27 | Muse supplied Cartesia recordings, then regenerated **Korean v2** using native Korean voices and stronger delivery. This was a listening experiment. Its recordings are archived outside the game. Korean subtitles remain available. | Korean v2 session report |
| 2026-12-27 | Muse regenerated **English v2** with three levels of tension. High-intensity objections, threats and endings use emotional direction and pauses. The source session has 263 high, 366 medium and 61 low-intensity lines. | English v2 session report, 690 MP3s |
| 2026-12-27 | Connected the English takes to actor and scene, added independent voice preferences, interruption and resume, and aligned 13 dialogue cues with five film clocks. Edited out the embedded English dialogue in two older films, retaining the picture. The first pass included recorded post-shift interviews. Measured WebKit startup lag and adjusted three cue windows so each recording can finish. Tested slower connections and prepared just the next film line on the same player to protect the opening syllable. | `feat/chapter-zero-dubbing`, [integration and checks](Dubbing.md) |
| 2026-12-27 | Muse recorded 36 more English takes in Cartesia with the same casting and tension direction as English v2. Connected the serial question, denials, second exhibits, parting threats and reactions to the last deal. Vito now voices only the admissions in the ledger, then asks a different question for two or three statements. | `pn0691`–`pn0726`, [pickup checks](../tests/voice-pickups.mjs) |
| 2026-12-27 | Listening to a fully voiced shift led us to keep speech for 94 key lines. Muse regenerated the English session in Cartesia with shorter segments, deliberate pauses, deeper casting and bass EQ. The recordings cover introductions and first prices (19), confrontations (24), Vault 17 (15), the midnight call (6), incidents and timeouts (12), and endings (18). We retimed the film captions and kept interruption tied to player actions. All 36 pickups remain mapped. Only the 11 vault lines among them use the new recordings. | [94 IDs and cast](../src/voice/key-scenes.json), [playback checks](Dubbing.md) |
| 2026-12-27 | Muse supplied a cinematic Cartesia session for the same 94 IDs. We cut the existing Tripo set into 26 silent shots, timed 204 bilingual subtitle beats to the English performances and lowered the jazz separately from rain and effects. Vito's confession shifts focus from his face to the live telephone. The five ending films now leave room for the longer voices at their recorded speed. | [Shot direction](../tools/negative.js), [beat sheet](../src/direction/score.json), [controls](Dubbing.md) |
| 2026-12-27 | Reduced frame stalls when customers arrive, lots turn and the UV lamp switches on. Reused the original Tripo set for six counter views. Added a landscape-only mobile interface, gesture-triggered fullscreen, and a local frame measurement mode. | [Counter](../src/scene/room.js), [mobile checks](../tests/landscape.mjs), [frame tracing](../tests/frame-pacing.mjs) |
| 2026-12-28 | Ran repeated drag tests against v4.2.0, kept the drawing buffer stable during the handoff and checked rotation during speech and films. Recorded the limits of the browser tests and how to measure a physical device. | [v4.2.1 mobile checks](MobileQA.md) |

## Reuse, tools and credits

- **Team and player input.** The team supplied the story, visual direction, models, films, dialogue list and recordings. Listening feedback led to selective English dubbing. The gameplay and both written languages remain usable with voices switched off.
- **Tripo AI.** Characters, counter objects, environments and collection props were generated in advance and fitted for the WebGL counter. The game serves static GLB files. See the [original models](model-manifest.json), [environment](dressing-manifest.json) and [additional props](salon-manifest.json).
- **Cartesia Sonic 3.6.** Muse generated the takes outside the game. In the cinematic recording, Sebastian voices the pawnbroker and narrator, Henry voices Luca, Marian voices Mara, Ronald voices Vito and Martin voices Detective Han. The archived Korean v2 test used Jaewon, Ryeowook, Minho, Haeun, Taehyun and Junho for the pawnbroker, narrator, Luca, Mara, Vito and Detective Han respectively. No speech service or credentials are needed during play.
- **Film sources.** Three supplied clips are identified as Omni footage in `c3a5d93`. The two newer eight-second films are pre-rendered Tripo scenes with local effects. [Google Flow shot notes](Flow-Shots.md) describe possible replacements. The current build uses the existing five films.
- **OpenAI Codex.** Assisted with implementation, script auditing, editing the two existing soundtracks, packaging and automated browser verification. Three.js, Draco, Meshopt, the local fonts and the existing procedural Web Audio soundtrack are reused. License files travel with the playable ZIP.

## 한국어 기록

2026년 12월 21일 빈 저장소에서 시작했습니다. 12월 22일에는 17개 모델과 물건 9종, 첫 결말 3편을 적용했습니다. 12월 25~26일에는 실내와 거리 소품을 늘리고 비토와 전당포 주인을 새 Tripo 고양이로 교체했습니다. 26일 별도 브랜치에서 선택이 갈라졌다 다시 모이는 다이아몬드 분기를 실험했습니다. 본편은 거래 결과와 증언을 다음 손님과 자정 전화로 이어 가며, 현행범과 입막음을 더해 결말이 5개가 됐습니다.

12월 27일 더빙 작업은 기존 v4.1 `f0bc6fe`의 대사와 장면을 이어받았습니다. Muse가 Cartesia로 만든 한국어 v2는 청취용으로 보관했습니다. 영어 v2에서는 긴장 강도를 세 단계로 나눠 시험했습니다. 한국어와 영어 자막을 선택할 수 있고, 대사 넘기기와 영화 탐색은 재생 중인 목소리에도 반영됩니다. 이 기록은 제작 과정과 재사용 범위를 남기기 위한 문서입니다.

2026년 12월 27일 추가 작업으로 Muse가 영어 v2와 같은 배역과 긴장감으로 Cartesia에서 36개 대사(`pn0691`~`pn0726`)를 더 녹음했습니다. 등록 번호를 추궁하는 주인과 이를 부인하는 손님, 두 번째 증거를 내밀 때의 반응, 신고·허위 신고·장물 세탁 후 작별 인사와 다음 손님의 반응에 연결했습니다. 17번 금고에서는 비토가 장부에 남은 증언만 순서대로 읽고, 증언이 두 건인지 세 건인지에 따라 마지막 질문을 달리합니다.

2026년 12월 27일 전체 더빙을 들어 본 뒤 [핵심 장면 94줄](../src/voice/key-scenes.json)에만 목소리를 남겼습니다. Muse가 Cartesia에서 문장을 나누고 쉼을 배치해 다시 녹음했습니다. 낮고 무게감 있는 목소리로 일부 배역을 바꾸고 저역을 보강했습니다. 도입과 첫 가격 제시 19줄, 대면·협박 24줄, 17번 금고 15줄, 자정 전화 6줄, 돌발 사건과 시간 초과 12줄, 엔딩 18줄에 새 영어 음성을 사용합니다. 녹음 길이에 맞춰 엔딩 자막 시점을 조정했습니다. 추가 녹음 36줄 중 17번 금고의 11줄은 새 음성으로 재생하고, 나머지 25줄과 일반 거래·탐색, 엔딩 뒤 취조 기록은 자막으로만 표시합니다.

2026년 12월 27일 Muse가 같은 94줄을 시네마틱 버전으로 다시 녹음했습니다. 이번에는 손님이 들고 온 물건과 장부에 남긴 증언에 따라 보여 줄 소품을 골랐습니다. 기존 Tripo 세트에서 무음 영상 26개를 촬영하고, 비토가 총격을 자백한 뒤 고개를 돌리면 초점이 연결된 전화기로 옮겨가도록 연출했습니다. 음성 재생 위치에 맞춰 한국어와 영어 자막 204구간을 배치했습니다. 재즈는 대사 때 낮추고 빗소리와 전화벨은 따로 조절합니다. 기존 엔딩 5편은 그림의 재생 속도를 조정해 녹음에 담긴 호흡을 살렸습니다.

2026년 12월 27일 휴대폰에서 손님이 나타나고 감정품을 돌리거나 UV로 전환할 때의 지연을 줄였습니다. 기존 Tripo 세트에서 손님별로 조명 두 가지를 다시 촬영했습니다. 휴대폰을 세로로 들면 진행이 멈추고, 가로에서 게임을 시작하면 전체화면을 요청합니다. 기기에서 직접 프레임을 확인하는 `?fps=1` 모드도 추가했습니다.

2026년 12월 28일 물건을 받을 때 화면 버퍼가 연달아 바뀌던 부분을 수정하고, 컷신과 감정 중 화면을 돌리는 상황을 검증했습니다. [모바일 검수 기록](MobileQA.md)에 클라우드 브라우저 비교 결과와 남은 실기기 확인 항목을 구분해 적었습니다.
