# Pawnshop Noir: Chapter Zero · Tripothon S1.5

## Starting point

We began with an empty repository on **21 December 2026** (`2868a3e`). The first playable counter, three appraisals and a balance game followed in `ff13115`. This log uses the repository’s commit dates in Korea Standard Time (UTC+9). The first commit dates the project. Competition eligibility and the official start date are separate matters.

The **27 December voice pass** began at **v4.1, `feat/chapter-zero` / `f0bc6fe`**. This build already contained the three visitors, nine lots, 51 fitted Tripo models, the crime ledger, bilingual writing, five films, the music and effects. The voice pass reuses them. Its new work includes the English performance, voice controls, timed cues, audio editing, case recordings, distribution checks and playback verification.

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
| 2026-12-27 | The audio team supplied Cartesia recordings, then regenerated **Korean v2** using native Korean voices and stronger delivery. This was a listening experiment. Its recordings are archived outside the game. Korean subtitles remain available. | Korean v2 session report |
| 2026-12-27 | The audio team regenerated **English v2** with three levels of tension. High-intensity objections, threats and endings use emotional direction and pauses. The final performance has 263 high, 366 medium and 61 low-intensity lines. | English v2 session report, 690 MP3s |
| 2026-12-27 | Connected the English takes to actor and scene, added independent voice preferences, interruption and resume, and aligned 13 dialogue cues with five film clocks. Edited out the embedded English dialogue in two older films, retaining the picture. Added a post-shift listening room for unused interview exchanges. Measured WebKit startup lag and adjusted three cue windows so each recording can finish. Tested slower connections and prepared just the next film line on the same player to protect the opening syllable. | `feat/chapter-zero-dubbing`, [integration and checks](Dubbing.md) |

## Reuse, tools and credits

- **Team and player input.** The team supplied the story, visual direction, models, films, dialogue list and recordings. Listening feedback determined the final English-only voice direction. The gameplay and both written languages remain usable with voices switched off.
- **Tripo AI.** Characters, counter objects, environments and collection props were generated in advance and fitted for the WebGL counter. The game serves static GLB files. See the [original models](model-manifest.json), [environment](dressing-manifest.json) and [additional props](salon-manifest.json).
- **Cartesia Sonic 3.6.** The audio team generated the takes outside the game. English casting is Clive as the pawnbroker, Quentin as narrator, Henry as Luca, Jolene as Mara, Ronald as Vito and Daniel as Detective Han. The archived Korean v2 test used Jaewon, Ryeowook, Minho, Haeun, Taehyun and Junho in the same role order. No speech service or credentials are needed during play.
- **Film sources.** Three supplied clips are identified as Omni footage in `c3a5d93`. The two newer eight-second films are pre-rendered Tripo scenes with local effects. [Google Flow shot notes](Flow-Shots.md) describe possible replacements. The current build uses the existing five films.
- **OpenAI Codex.** Assisted with implementation, script auditing, editing the two existing soundtracks, packaging and automated browser verification. Three.js, Draco, Meshopt, the local fonts and the existing procedural Web Audio soundtrack are reused. License files travel with the playable ZIP.

## 한국어 기록

2026년 12월 21일 빈 저장소에서 시작했습니다. 12월 22일에는 17개 모델과 물건 9종, 첫 결말 3편을 적용했습니다. 12월 25~26일에는 실내와 거리 소품을 늘리고 비토와 전당포 주인을 새 Tripo 고양이로 교체했습니다. 26일 별도 브랜치에서 선택이 갈라졌다 다시 모이는 다이아몬드 분기를 실험했습니다. 본편은 거래 결과와 증언을 다음 손님과 자정 전화로 이어 가며, 현행범과 입막음을 더해 결말이 5개가 됐습니다.

12월 27일 더빙 작업은 기존 v4.1 `f0bc6fe`의 대사와 장면을 이어받았습니다. 나비가 Cartesia로 만든 한국어 v2는 청취용으로 보관했습니다. 최종 게임에는 긴장 강도를 세 단계로 연출한 영어 v2만 사용합니다. 한국어와 영어 자막을 선택할 수 있고, 대사 넘기기와 영화 탐색은 재생 중인 목소리에도 반영됩니다. 이 기록은 제작 과정과 재사용 범위를 남기기 위한 문서입니다.
