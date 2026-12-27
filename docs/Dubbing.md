# Chapter Zero · 핵심 장면 더빙 / Key scenes

## 플레이 방법

처음 영업을 시작하면 빗속 전당포에서 루카의 첫인사로 이어집니다. 표지의 파형을 눌러 프롤로그를 먼저 들으면 영업을 시작할 때 반복하지 않습니다. 손님에게 질문하면 답변은 글로 남고 첫 가격 제시에만 목소리가 나옵니다.

**설정 → 핵심 장면 영어 더빙**은 영어 음성만 끕니다. 상단 스피커는 게임 전체 소리를 제어합니다. 화면에 표시할 언어는 한국어와 영어 중에서 고를 수 있습니다. 기기 언어가 한국어로 시작하지 않으면 영어로 시작합니다.

- **다음 구절 / →**는 다음 발화가 시작되는 시점으로 이동합니다. 마지막 구절 뒤에는 **다음 대사**로 녹음을 넘길 수 있습니다. **건너뛰기 / Esc**로 지금 장면의 남은 대사를 모두 멈추세요. **P** 또는 왼쪽 아래 버튼으로 일시정지할 수 있습니다.
- **설정 → 시네마틱 장면**을 끄거나 기기에서 동작 줄이기를 켜면 대화창에서 읽고 바로 선택할 수 있습니다. 기본 연출에서는 컷신을 보는 동안 감정 시간이 멈춥니다. 동작 줄이기에서도 대면·전화의 제한 시간은 대사를 다 듣고 나서 시작합니다.
- 녹음이 없을 때도 같은 시점에 자막이 나옵니다. 영상을 열 수 없으면 그 컷의 첫 프레임을 사용합니다. 일반 거래와 탐색에는 컷신용 미디어를 요청하지 않습니다.

일반 질문, 단서, 진술 비교, 가격 협상과 **엔딩 → 나의 분기표 → 취조 기록**은 자막으로 읽습니다. 감정 도중에는 성배의 17번 금고 표식, 돌발 사건을 포착하거나 기록을 다시 읽을 때, 손님이 기다리다 시간이 끝났을 때만 음성이 나옵니다.

금고 표식을 찾으면 비토가 반응합니다. 수첩에서 표식을 누르면 내레이션이 나오고, 질문하면 주인과 비토의 대사가 이어집니다. 마지막 대면에서 비토는 장부에 확보한 증언만 읽습니다. 두 건이면 가격을 묻고 세 건이면 총격을 부인합니다.

## Playback list · v4.2.0

[Six groups of IDs and the approved cast](../src/voice/key-scenes.json) control [playback](../src/voice/lines.js) and [packaging](../tools/voices.py). The same 94 recordings serve both text languages. The IDs cover alternate paths, all nine lots and five endings. A single shift hears only the choices it reaches.

| Scene | IDs | Lines |
|---|---|---:|
| 도입 · Prologue, nine entrances and nine first prices | pn0001–pn0002, pn0049–pn0050, pn0096–pn0097, pn0143–pn0144, pn0203–pn0204, pn0262–pn0263, pn0322–pn0323, pn0384–pn0385, pn0445–pn0446, pn0626 | 19 |
| 대면·협박 · Confronting Vito, exposed bluffs, witnesses and the outcome of the showdown | pn0379, pn0381, pn0440, pn0442, pn0501, pn0503, pn0582, pn0588, pn0594, pn0627–pn0641 | 24 |
| 17번 금고 · Chalice seal, nine facts and two possible questions | pn0366–pn0369, pn0716–pn0726 | 15 |
| 자정 전화 · Detective Han and the narrator | pn0685–pn0690 | 6 |
| 돌발 사건 · Nine incident reports and three deadlines | pn0596–pn0607 | 12 |
| 엔딩 · Five results and 13 film lines | pn0608–pn0625 | 18 |

The script audit keeps 718 valid mappings from 726 original IDs, including 196 post-shift exchanges. Eight earlier recordings have the wrong actor (pn0656–pn0658 and pn0675–pn0679) and remain unused. Of the 718 mapped IDs, **94 are voiced and 624 are text only**. All 36 pickup IDs are still mapped. The new session voices pn0716–pn0726 and leaves pn0691–pn0715 as subtitles.

## Local installation

The repository has an inactive `assets/voice.js` index. The source build remains playable with captions, music, effects and film ambience. A build with the new session already installed needs no extra steps. To produce one, use a clean working copy, Python 3.10+ and a Node release supporting JSON imports. Keep the ZIP outside the repository.

```sh
python3 tools/voices.py /path/to/pawnshop-key-scenes94-cinematic.zip
python3 tools/voices.py
node tools/voice-audit.mjs
node tools/voice-audit.mjs --scenes /tmp/key-scenes.csv
node tools/voice-audit.mjs --pickup-scope /tmp/pickup-scope.csv
npm ci
npm run build
npm test
npm start
```

The installer uses `key-scenes-cinematic.json`, validates the cast, script, contexts, exact `subtitle_timing` boundaries and recording digests, and reads only `en/pnNNNN_en.mp3`. It ignores comparison WAVs and the six alternate auditions. It rejects the old English and Korean packs. It leaves prior masters with other filenames in place and asks for a clean checkout. A successful installation reports **94 English takes, 10,677,103 bytes**. Keep the active index, recording files, script and CSV exports outside the source PR.

Only the active line loads at the counter. The title makes no MP3 request until a user gesture. The film player may prepare the next cue for the selected ending on the same audio element. Serve `assets/voice/en/pnNNNN_en.mp3` as `audio/mpeg` with byte ranges for WebKit. Each URL carries a recording revision. Old cached indices cannot enable the new player. An update over a previous install can leave unused files on disk. Use a fresh folder for the full web ZIP to keep only the selected recordings.

## Directing to the actors

The 94 takes add up to **660.91 s** across all branches, previously 474.18 s. They do not play consecutively. Muse supplied the English cinematic performances. Sebastian voices the pawnbroker and narrator, Henry voices Luca, Marian voices Mara, Ronald voices Vito and Martin voices Detective Han.

[The cut sheet](../src/direction/score.json) stores each recording's duration and each beat as `[startSeconds, endSeconds, KoreanWordCount, EnglishWordCount, optionalShot]`. It uses the game's own bilingual words. "Three sixty" occupies one printed word, "$360". All 204 subtitle intervals start inclusively and end exclusively. An edit falls halfway through the written gap before its new line. A take that stalls holds the image and text. On a missing or denied recording a silent clock uses the remaining time, and Skip remains available.

[The cutscene player](../src/direction/cutscene.js) uses one muted video at a time. Each of the 81 non-film lines has its own sequence of inserts. The first time Vito says "I fired first" (`pn0627`), he looks down, a switch clicks and focus moves to the live telephone. During `pn0690` the phone rings in the gap after the footsteps. The music and rain have separate gains. A skipped or interrupted take cannot trigger a delayed bell.

The [confrontation](../src/game/witness.js) uses only admissions the player secured. The nine objects map to `pn0716`–`pn0724`. Vito asks a different question depending on whether there are two or three statements. The 16-second decision clock starts once the cut releases the choices. With reduced motion, the transcript remains interactive from the first word. The timer still waits until the voice finishes. The longest sequence of three admissions and a question lasts 16.06 seconds.

The 13 film lines use the original five [ending videos](../src/movies.json). [Dubbed playback](../src/direction/timeline.js) sets the picture rate to 0.89 for Clean Exit, 0.90 for On the Hook, 0.91 for Marked, 0.57 for Caught Red-Handed and 0.69 for Silenced. Each recorded line plays at 1× with at least 400 ms of decoder headroom. The captions follow the MP3, or the matching frame when muted or scrubbing. CC only affects the text. The gunshot stays on the picture clock at 6.5 s. With no pack or with dubbing disabled the original films and full-line captions run at the original speed.

## Regenerating the shots

The runtime already contains [the 26 shots](../src/direction/footage.json). Only regenerate them when changing the models, blocking or lighting. The prop close-ups take a second view from below the counter to calculate the contact shadows. The encoder maps full-range JPEGs to limited-range H.264 with a BT.709 matrix. Use a local Chromium with WebGL 2 and FFmpeg with H.264 and WebP encoding. [Staging](../tools/negative.js) uses the existing Tripo models, camera and lens. No voice or soundtrack is embedded in a cut.

```sh
# Inspect framing at three positions before rendering a shot.
STILLS=.08,.54,.95 ONLY=confession WIDTH=672 CAPTURE=test-results/stills node tools/direct-camera.mjs
# Full-size 24 fps photography. Omit ONLY to render everything.
ONLY=confession CAPTURE=test-results/rushes node tools/direct-camera.mjs
cp test-results/rushes/confession.mp4 test-results/rushes/confession.webp assets/cuts/
```

Review the motion before packaging. Keep the intermediate JPEG frames outside `assets/`. Use a fresh render directory when changing camera settings. `RESUME=1` continues an interrupted run with the same settings.

## Release and verification

```sh
python3 tools/package.py --http-only
python3 tools/package.py
python3 tools/package.py --update-only
python3 tests/archives.py
```

For repeatable browser checks install Playwright Chromium and WebKit with the required media codecs. Point `GAME_ROOT` at the extracted **voiced** web archive. Run the commands below from the repository root. Use `GAME_URL=file:///absolute/path/index.html` for the extracted direct-open edition.

```sh
export GAME_ROOT=/absolute/path/to/extracted-web
node tests/voice.mjs
node tests/voice-cuts.mjs
node tests/cutscene.mjs
BROWSER=webkit IPHONE=1 node tests/cutscene.mjs
CUT_FAILURES=1 node tests/cutscene.mjs
MOTION=1 LINGER=1 DUB=1 PLAY=1 ROUTE=hook node tests/night.mjs
node tests/voice-edge.mjs
DUB=1 ROUTE=pickups SEAL=1 DETAIL=1 PROLOGUE=1 LINGER=1 VARIANT=0 node tests/night.mjs
DUB=1 ROUTE=pickups EVENTS=1 LINGER=sample VARIANT=1 DEALS=report,report,report FORKS=wire,tape,trap node tests/night.mjs
BROWSER=webkit IPHONE=1 DUB=1 ROUTE=pickups VARIANT=2 OMIT=2 DEALS=refuse,report,report FORKS=shut,walk,quiet node tests/night.mjs
node tests/audio.mjs
DUB=1 PLAY=1 TAPES=1 LINGER=1 ROUTE=clean node tests/night.mjs
BROWSER=webkit IPHONE=1 DUB=1 PLAY=1 TAPES=1 LINGER=1 ROUTE=marked VARIANT=2 node tests/night.mjs
DUB=1 PLAY=1 ROUTE=expiry node tests/night.mjs
VOICE_OFF=1 PLAY=1 TAPES=1 ROUTE=hook node tests/night.mjs
DUB=1 SCRUB=1 ROUTE=hook node tests/night.mjs
SPEED=5 node tests/voice-films.mjs
SPEED=2.5 node tests/voice-films.mjs
BROWSER=webkit node tests/voice-films.mjs
```

`PROLOGUE=1` plays the prologue to its natural end before starting. On the five ending routes `LINGER=1` waits for the midnight call and result narration to finish. `SEAL=1` checks the chalice exchange and verifies that the appraisal bonus leaves Vito’s subtitle visible. `EVENTS=1` obtains incident reports by finding evidence. `ROUTE=expiry` lets the actual 60-second timer run out three times.

The [pickup route](../tests/voice-pickups.mjs) checks the English file, speaker, localized caption, advancing media clock and natural end of selected pickups. It also verifies that routine pickup sentences appear in the chosen language without an MP3 request. `LINGER=1` waits for the arrivals, street conversations and midnight call. `LINGER=sample` advances through those scenes after checking the active subtitle and moving audio clock. `DETAIL=1` exercises the serial question, denials and second exhibits. `OMIT=2` with a quiet final choice leaves Vito’s third admission out. `CUT_VAULT=1` selects a response while the first sentence is playing. To stop after Mara’s entrance, set a single `DEALS` action and `FORKS=shut`. Options include `expire` (wait for the real deadline), `bluff`, `buy`, `report` and `refuse`. The warrant and the bluff roll are random. A single shift cannot yield every response.

The [isolated screening](../tests/voice-cuts.mjs) takes about ten minutes. It plays all 81 non-film lines in sequence with the actual player and checks the 188 subtitle intervals against their native playback clocks. The single-shift tests exercise the choices that lead to each scene.

The five ending routes are `clean`, `hook`, `marked`, `arrested` and `silenced`. Set a different `CAPTURE` directory for each run to retain screens and `play.json`. The observer records native media events, active file, speaker, visible caption, playback position and film time. An uninterrupted viewing must also produce a native `ended` event for every spoken line before the next subtitle. It counts a take only after its unmuted media clock advances beyond 100 ms. Failure injection is isolated in `voice-edge.mjs`. The focused `voice-films.mjs` check uses the actual cinema and voice modules with a real media clock. It checks all five endings for unintended seeks, extra requests and clipped lines. On Chromium, `SPEED` sets the simulated bandwidth in Mbit/s with a 120 ms latency.

### Cinematic session · v4.2.0 · 27 December 2026

The two native-speed screenings used Chromium at 1280 × 720 with English text and touch-enabled Linux WebKit at 390 × 844 with Korean text. Each browser decoded every approved English file, reached 81 natural ends in the interactive player and 13 more across the five films. We matched 188 plus 16 caption intervals to the script in each language. The separate gunshot caption has no take. The 169 shot changes used silent 1280 × 720 video.

In portrait, the first GPU upload could hold the last black frame after Luca spoke. We now paint his Tripo portrait and questions before compiling the first frame. Both browsers showed them when leaving the scene, including by Skip. We also verified pause, resume, jumping into a phrase, moving to a new speaker, no caption in the 800 ms gap and a return to text-only investigations. A trace on software WebGL with reduced motion showed a 10.04 s main-thread stall before Mara’s MP3 could start. The player now checks for six separate seconds of stalled loading. A single delayed callback can no longer discard the recording. In a repeat run the first frame blocked for 7.25 s, followed by a native playing event and a successful replay. The tests do not cover a physical iPhone.

For a playthrough, set `?lots=watch,jewel_box,chalice`. Examine the watch back, inspect the box under UV and rub the paper to reveal the erased serials. At the third visit inspect the chalice seal, reopen the entry and question Vito. Take the trap route after collecting three admissions. The last stretch has his reaction to the open line, Detective Han's call, the ending film and a separate narration over the result. Other paths use different recordings.

### Earlier checks on v4.1.4 · 27 December 2026

We played the exported web game through its normal controls on Chromium (1280 × 720) and touch-enabled Linux WebKit (390 × 844). Across alternative runs, every selected ID produced a playing event, an advancing unmuted clock and a matching localized line. The player loaded zero MP3s at the title. Opening the watch route fetched the 87,189-byte `pn0001_en.mp3`. We also opened the desktop package directly from disk and played through *On the Hook*. These checks do not cover a physical iPhone.

A portrait capture revealed that the bonus notice obscured the Vault 17 reply. The notice now sits to the left. A separate WebKit run exposed non-finite horizontal positions in the decal mesh. We changed the projection calculation and tested the 54 clue surfaces on the nine supplied lots twelve times per browser. All 1,296 projections kept the surface geometry with finite positions and UVs. Invalid geometry uses the existing anchored plane. The tests in [decal.test.mjs](../tests/decal.test.mjs) cover an invalid transform, float32 overflow, malformed indices and an ordinary transformed face.

See also the [dated devlog and casting](DEVLOG.md).
