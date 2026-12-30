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
| 2026-12-29 | Replaced Luca and Mara with two new Tripo scans. Retained their sculpted eyes and distinct silhouettes at the counter. Photographed Luca for the title and rotation guide. The browser now preloads just the photo that fits the viewport. Reframed four character shots, then photographed the telephone, safe and key from the higher resolution prop scans. Indexed the inspection surfaces and reused settled guest lighting. Held the original resolution on a stationary press and skipped unnecessary redraws when the UV light crossed bare felt. After a long drag, give the player 1.5 seconds to read the sharp image before the next idle reaction, unless time is running short. Reuse colour and depth under the moving UV beam when the item is stationary on a slow renderer. Updated the label and lamp icon together so both stay readable during the switch. Kept an exhibit in place while the player compares statements, without another 3D pass for each selection. Fixed an interruption when WebKit resumed the first line of Clean Exit after unmuting. The five endings and Muse’s 94 English takes are unchanged. | [Capture and performance notes](Release422.md) |
| 2026-12-29 | Tested photographed reactions and progressively redrawn turns in an intermediate build. The close-ups lost detail during movement. We replaced that approach in the current build. | [Prior build](https://github.com/kkssn55/pawnshop-noir/tree/a9e1585d635aa039b92ed81d467a4f7d93408317) |
| 2026-12-29 | Rebuilt the 51 scanned slots with the full source triangle counts and original image files. Separated the distant furniture from the native-resolution actors and evidence. Followed Luca from the street through a hinged door, around the telephone and ledger, into the first appraisal. Tied the moving lens, bilingual captions, room tone and five real-time endings to the existing performances. Recorded the limits of the available hardware and the missing replacement sources. | [Source audit](Models430.csv) · [Director](../src/live/director.js) · [Verification](Release430.md) |
| 2026-12-30 | Measured the handoff from the live counter to inspection. Split large transfers for the next customer so the browser can handle input between uploads. Fixed a late decoder event that could silence the rest of a line while the camera caught up. Checked the camera path, lighting, subtitle beats and audio against captured browser frames. The Linux measurements use software rendering. Device sign-off is pending. | [Frame checks](Release430.md) |
| 2026-12-30 | Added a macro view that lets the player follow a scratch from the handoff into a negotiation. Checked both sides of all nine lots. Adjusted the shop entrance and Luca’s wet hat and eye reflections on his own UVs. A stalled model download can resume once if the server confirms the same version. | [Inspection](../tests/macro.mjs) · [Loading](../tests/delivery.mjs) |
| 2026-12-30 | Kept native depth at the doorway while shading the distant room at half width and height. Compared the foreground against a full-size reference. Skipped fitting identical 4×4 tiles only after matching every compressed mip level. | [Coverage test](../tools/check-edges.py), [GPU blocks](../tools/optimize/surface/compare-mips.py) |
| 2026-12-30 | Compared 64 gallery views of the 51 original scans with the same views of the web files. Matched the normal map orientation when a Tripo export supplies a nonstandard tangent. Set the aperture and distance scales into the original lens collar. | [Matched views](Views430.csv) · [Lens test](../tests/lens-ring.mjs) |
| 2026-12-30 | Registered Vito’s pinstripes on the jacket in its fitted pose. Separated the lapel from the silk tie. Kept the original head geometry and the moving catchlights on the eyes. | [Originals to review](Retakes430.csv) · [Coverage test](../tests/vito-fabric.mjs) |
| 2026-12-30 | Processed four adjacent pixels per pass when preparing texture blocks. Compared all 4,210 BC7 and ASTC mip levels with the previous encoder and timed six cold launches on Linux WebKit. | [Encoder](../tools/optimize/surface/blocks.c) · [Output check](../tools/optimize/surface/compare-mips.py) |
| 2026-12-30 | Followed Vito’s hat back to the Tripo coat stand. Loaded the full scan for his close-ups and tested his eyeline through the entire reaction. Adjusted Luca’s fur under the shop lights. |
| 2026-12-30 | Drew a fictional lighthouse on the notes at the till. Reused the Tripo paper mesh. Prepared the magnet and acid bottle before inspection, then checked for stale graphics resources when changing customers after a reset. |
| 2026-12-30 | Compared the lighting on the safe from the same lens. Matched the brass to the desk lamp and window. For Luca and Mara, reused matching texture coordinates in the shader while preserving each original map. Timed both startup orders in Chromium and WebKit. |
| 2026-12-30 | Rebuilt 51 Tripo exports with the studio command. Checked each decoded triangle against its source, including winding, UV seams and normals. All 151 original texture images survived and all 51 new files matched the game files byte for byte. |
| 2026-12-30 | Replayed the first pause in the narration. Luca had turned his back before the pose at the door reached the screen. Gave that pose its own display callback. Traced UV movement without a mouse button and postponed Mara’s uploads until the lamp stopped. |

## Reuse, tools and credits

- **Team and player input.** The team supplied the story, visual direction, models, films, dialogue list and recordings. Listening feedback led to selective English dubbing. The gameplay and both written languages remain usable with voices switched off.
- **Tripo AI.** Characters, counter objects, environments and collection props were generated in advance and fitted for the WebGL counter. The game serves static GLB files. See the [master comparisons](masters.json), [environment](dressing-manifest.json) and [additional props](salon-manifest.json).
- **Cartesia Sonic 3.6.** Muse generated the takes outside the game. In the cinematic recording, Sebastian voices the pawnbroker and narrator, Henry voices Luca, Marian voices Mara, Ronald voices Vito and Martin voices Detective Han. The archived Korean v2 test used Jaewon, Ryeowook, Minho, Haeun, Taehyun and Junho for the pawnbroker, narrator, Luca, Mara, Vito and Detective Han respectively. No speech service or credentials are needed during play.
- **Earlier film sources.** Three supplied clips were identified as Omni footage in `c3a5d93`. Two later films used Tripo set captures. The live build excludes the recordings, posters and any [proposed Flow footage](Flow-Shots.md).
- **OpenAI Codex.** Assisted with implementation, script auditing, editing the two existing soundtracks, packaging and automated browser verification. Three.js, Draco, Meshopt, the local fonts and the existing procedural Web Audio soundtrack are reused. License files travel with the playable ZIP.

## 한국어 기록

2026년 12월 21일 빈 저장소에서 시작했습니다. 12월 22일에는 17개 모델과 물건 9종, 첫 결말 3편을 적용했습니다. 12월 25~26일에는 실내와 거리 소품을 늘리고 비토와 전당포 주인을 새 Tripo 고양이로 교체했습니다. 26일 별도 브랜치에서 선택이 갈라졌다 다시 모이는 다이아몬드 분기를 실험했습니다. 본편은 거래 결과와 증언을 다음 손님과 자정 전화로 이어 가며, 현행범과 입막음을 더해 결말이 5개가 됐습니다.

12월 27일 더빙 작업은 기존 v4.1 `f0bc6fe`의 대사와 장면을 이어받았습니다. Muse가 Cartesia로 만든 한국어 v2는 청취용으로 보관했습니다. 영어 v2에서는 긴장 강도를 세 단계로 나눠 시험했습니다. 한국어와 영어 자막을 선택할 수 있고, 대사 넘기기와 영화 탐색은 재생 중인 목소리에도 반영됩니다. 이 기록은 제작 과정과 재사용 범위를 남기기 위한 문서입니다.

2026년 12월 27일 추가 작업으로 Muse가 영어 v2와 같은 배역과 긴장감으로 Cartesia에서 36개 대사(`pn0691`~`pn0726`)를 더 녹음했습니다. 등록 번호를 추궁하는 주인과 이를 부인하는 손님, 두 번째 증거를 내밀 때의 반응, 신고·허위 신고·장물 세탁 후 작별 인사와 다음 손님의 반응에 연결했습니다. 17번 금고에서는 비토가 장부에 남은 증언만 순서대로 읽고, 증언이 두 건인지 세 건인지에 따라 마지막 질문을 달리합니다.

2026년 12월 27일 전체 더빙을 들어 본 뒤 [핵심 장면 94줄](../src/voice/key-scenes.json)에만 목소리를 남겼습니다. Muse가 Cartesia에서 문장을 나누고 쉼을 배치해 다시 녹음했습니다. 낮고 무게감 있는 목소리로 일부 배역을 바꾸고 저역을 보강했습니다. 도입과 첫 가격 제시 19줄, 대면·협박 24줄, 17번 금고 15줄, 자정 전화 6줄, 돌발 사건과 시간 초과 12줄, 엔딩 18줄에 새 영어 음성을 사용합니다. 녹음 길이에 맞춰 엔딩 자막 시점을 조정했습니다. 추가 녹음 36줄 중 17번 금고의 11줄은 새 음성으로 재생하고, 나머지 25줄과 일반 거래·탐색, 엔딩 뒤 취조 기록은 자막으로만 표시합니다.

2026년 12월 27일 Muse가 같은 94줄을 시네마틱 버전으로 다시 녹음했습니다. 이번에는 손님이 들고 온 물건과 장부에 남긴 증언에 따라 보여 줄 소품을 골랐습니다. 기존 Tripo 세트에서 무음 영상 26개를 촬영하고, 비토가 총격을 자백한 뒤 고개를 돌리면 초점이 연결된 전화기로 옮겨가도록 연출했습니다. 음성 재생 위치에 맞춰 한국어와 영어 자막 204구간을 배치했습니다. 재즈는 대사 때 낮추고 빗소리와 전화벨은 따로 조절합니다. 기존 엔딩 5편은 그림의 재생 속도를 조정해 녹음에 담긴 호흡을 살렸습니다.

2026년 12월 27일 휴대폰에서 손님이 나타나고 감정품을 돌리거나 UV로 전환할 때의 지연을 줄였습니다. 기존 Tripo 세트에서 손님별로 조명 두 가지를 다시 촬영했습니다. 휴대폰을 세로로 들면 진행이 멈추고, 가로에서 게임을 시작하면 전체화면을 요청합니다. 기기에서 직접 프레임을 확인하는 `?fps=1` 모드도 추가했습니다.

2026년 12월 28일 물건을 받을 때 화면 버퍼가 연달아 바뀌던 부분을 수정하고, 컷신과 감정 중 화면을 돌리는 상황을 검증했습니다. [모바일 검수 기록](MobileQA.md)에 클라우드 브라우저 비교 결과와 남은 실기기 확인 항목을 구분해 적었습니다.

2026년 12월 29일 루카와 마라를 새 Tripo 원본으로 교체했습니다. 눈과 주둥이의 형태를 살리면서 모바일용 모델의 용량을 줄였습니다. 시작 화면과 회전 안내에는 새 루카를 촬영해 넣고, 화면 비율에 맞는 표지 한 장만 미리 읽도록 했습니다. 인물 장면 네 컷과 전화기·금고·열쇠가 나오는 네 컷을 다시 촬영했습니다. 감정품의 단서를 찾을 때 검사할 삼각형의 범위를 줄이고, 손님의 자세가 같을 때는 일반 조명과 UV 화면을 다시 사용합니다. 손가락으로 가만히 누를 때 해상도를 유지하고 UV 빛이 빈 곳을 지나는 동안에는 불필요한 그리기를 생략했습니다. 길게 돌린 물건이 선명해지면 1.5초 동안 손님의 재촉 동작을 미뤘습니다. 제한 시간이 얼마 남지 않았을 때는 바로 재촉합니다. 느린 기기에서 물건을 멈추고 UV를 비추면 물건의 색상과 깊이를 그대로 두고 잉크의 밝기만 다시 계산합니다. 조명 전환 중에도 버튼을 읽을 수 있도록 글자와 아이콘 색상을 동시에 바꿨습니다. 협상에서 같은 증거를 놓고 진술만 바꿀 때에는 증거 표시를 유지하고 3D 화면을 다시 그리지 않습니다. WebKit에서 음소거를 풀고 ‘빚 청산’ 영상을 계속 볼 때 첫 대사가 끊기던 문제를 해결했습니다. 기존 결말 다섯 편과 Muse의 영어 핵심 대사 94줄을 유지했습니다. [촬영과 성능 검수](Release422.md)

2026년 12월 29일 중간 버전에서 표정과 가게를 미리 촬영하고 물건의 표면을 여러 프레임에 나눠 그려 보았습니다. 회전하는 동안 디테일이 사라져 이번 빌드에서 이 방식을 걷어냈습니다.

같은 날 원본 51종의 삼각형 수와 이미지 파일을 복구하고, 가게 원경만 별도로 그리도록 바꿨습니다. 문이 열리면 카메라가 루카의 어깨를 지나 전화와 장부를 훑고, 손님이 내민 감정품을 따라갑니다. 손에 넘겨받은 물건에는 같은 메시와 재질을 사용합니다. Muse의 핵심 장면 녹음 94개와 한영 자막에 맞춰 시선, 실내외 빗소리와 조명을 연결했습니다. 다섯 결말까지 같은 가게에서 실시간으로 그립니다. [원본 대조표](Models430.csv)와 [실행 환경 및 검수 한계](Release430.md)를 따로 기록했습니다.

2026년 12월 30일 실시간 컷신에서 직접 물건을 돌리기까지의 전환을 녹화했습니다. 다음 손님의 큰 모델을 전송하는 사이에 지금 감정하는 물건의 회전 입력을 받도록 조정했습니다. 카메라가 느려질 때 이미 끝난 구절의 타이머가 다음 내레이션까지 끄던 문제도 수정했습니다. [카메라와 조명, 자막 및 음성 검수](Release430.md)에 Linux 소프트웨어 렌더링 측정값을 기록했습니다. 휴대폰 실측은 남아 있습니다.

같은 날 감정 수첩에 정밀 보기를 넣었습니다. 처음 손에 받은 물건의 흠집을 확대해서 확인하고 협상에서 꺼낼 수 있습니다. 아홉 물건을 각각 뒤집어 UV로 뒷면까지 확인했습니다. 출입문 주변 벽돌과 젖은 바닥을 손보고 루카의 눈과 중절모에 원래 표면을 따라 반사가 맺히도록 바꿨습니다. 전송 중 끊어진 모델은 서버에서 같은 버전임을 확인하면 한 번 이어받습니다.

문턱에서 루카의 어깨와 문틀이 만나는 부분을 확인했습니다. 원경의 색만 절반 크기로 그리고, 가리는 범위는 전경과 같은 해상도에서 계산합니다. 텍스처는 4×4 픽셀이 모두 같은 곳에서만 색 계산을 줄이고, 원래 구현과 모든 축소 단계의 출력 바이트를 대조했습니다.

원본 51종과 웹용 파일을 같은 진열장에서 64가지 구도로 촬영했습니다. 원본에서 잘못된 접선 속성을 제거한 뒤에도 표면 굴곡의 방향이 배포본과 다르던 문제를 바로잡았습니다. 카메라 경통에는 원래 단추와 나사를 남기고 초점거리와 조리개, 거리 눈금을 넣었습니다. [구도별 비교](Views430.csv)에서 실루엣과 색 차이를 확인할 수 있습니다.

기존 비토는 팔을 내리면 어깨에서 정장 줄무늬가 지그재그로 꺾였습니다. 입힌 옷 위에 줄무늬를 맞추고, 옷깃과 넥타이에 각각 다른 반사를 적용했습니다. 얼굴은 형태를 바꾸지 않고 볼의 털결과 눈의 반사를 조절했습니다. 5종의 HD 교체본은 아직 별도로 검수해야 합니다.

12월 30일에는 네 픽셀의 처리 순서를 바꿔 텍스처 압축 준비 시간을 줄였습니다. 기존 방식과 BC7·ASTC 출력 4,210개를 대조해 모든 바이트가 같은지 확인했습니다. 리눅스 WebKit에서 두 방식을 세 번씩 새로 열어 비교했습니다.

12월 30일에는 가게 안을 따로 돌아다니는 부품에도 원경용 모델이 쓰였는지 확인했습니다. 비토의 모자는 옷걸이 원본에서 가져오도록 고쳤습니다. 모자챙이 눈을 가리는 동작을 찾아 고개를 드는 각도를 조정했습니다. 루카의 볼과 이마에 비치는 빛을 다듬었습니다.

지폐는 Tripo로 만든 종이 모양을 유지하고, 그 위에 가상의 항구와 등대를 새겼습니다. 자석과 시약병은 감정 전에 미리 준비합니다. 그래픽 장치를 초기화한 뒤 다음 손님으로 넘어갈 때 브라우저가 폐기한 버퍼를 다시 지우던 문제도 수정했습니다.

12월 30일에는 창빛과 스탠드가 금고의 황동에 비치는 모양을 같은 시점에서 비교했습니다. 루카와 마라의 색상, 노멀, 거칠기와 금속 맵은 좌표가 일치할 때만 좌표 계산을 공유하도록 했습니다. 시작 화면에서 가게와 검사 도구를 준비하는 순서를 바꿔 양쪽 브라우저에서 네 번씩 측정했습니다.

12월 30일에는 HD 변환기로 51개 원본을 다시 압축했습니다. 삼각형 방향과 UV 경계, 법선을 대조하고, 텍스처 이미지 151개가 그대로인지 확인했습니다. 새로 만든 GLB 51개는 게임 파일과 모두 바이트 단위로 일치했습니다.

도입부에서 첫 대사가 끊길 때 루카가 문을 바라보는 자세 하나가 녹화에서 빠졌습니다. 앞 구절의 마지막 자세를 먼저 화면에 그리도록 고치고, 같은 좌표로 다시 그린 모습과 녹화를 대조했습니다. 마우스 버튼을 누르지 않고 UV를 움직이는 동안에도 다음 손님을 준비하는 작업을 미뤘습니다.
