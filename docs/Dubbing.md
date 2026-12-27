# Chapter Zero · 핵심 장면 더빙 / Key scenes

## 플레이 방법

표지의 파형을 누르면 프롤로그를 듣습니다. 바로 영업을 시작하면 루카의 첫인사부터 들립니다. 질문을 고르면 답변은 자막으로 읽고 그 아래 첫 가격 제시에 음성이 나옵니다. 감정을 시작하면 남은 대사가 즉시 멈춥니다.

**설정 → 핵심 장면 영어 더빙**은 목소리만 끄거나 켭니다. 상단 스피커는 게임 전체 소리를 제어합니다. 한국어와 영어 자막을 바꿔도 음성은 영어입니다. 설정을 닫으면 멈춘 대사가 이어집니다. 대화 중 파형을 누르면 건너뛰거나 다시 들을 수 있습니다. 다음 선택은 현재 대사와 대기 중인 대사를 모두 취소합니다.

일반 질문, 단서, 진술 비교, 가격 협상과 **엔딩 → 나의 분기표 → 취조 기록**은 자막으로 읽습니다. 감정 도중에는 성배의 17번 금고 표식, 돌발 사건을 포착하거나 기록을 다시 읽을 때, 손님이 기다리다 시간이 끝났을 때만 음성이 나옵니다.

금고 표식을 찾으면 비토가 반응합니다. 수첩에서 표식을 누르면 내레이션이 나오고, 질문하면 주인과 비토의 대사가 이어집니다. 마지막 대면에서 비토는 장부에 확보한 증언만 읽습니다. 두 건이면 가격을 묻고 세 건이면 총격을 부인합니다.

## Playback list · v4.1.4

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
python3 tools/voices.py /path/to/pawnshop-key-scenes94.zip
python3 tools/voices.py
node tools/voice-audit.mjs
node tools/voice-audit.mjs --scenes /tmp/key-scenes.csv
node tools/voice-audit.mjs --pickup-scope /tmp/pickup-scope.csv
npm ci
npm run build
npm test
npm start
```

The installer compares the IDs, contexts, speakers, cast, both language columns, durations and ordered audio digests against the new session. It rejects the old English and Korean packs. It leaves prior masters with other filenames in place and asks for a clean checkout. A successful installation reports **94 English takes, 5,766,694 bytes**. Keep the active index, recording files, script and CSV exports outside the source PR.

Only the active line loads at the counter. The title makes no MP3 request until a user gesture. The film player may prepare the next cue for the selected ending on the same audio element. Serve `assets/voice/en/pnNNNN_en.mp3` as `audio/mpeg` with byte ranges for WebKit. Each URL carries a recording revision. Old cached indices cannot enable the new player. An update over a previous install can leave unused files on disk. Use a fresh folder for the full web ZIP to keep only the selected recordings.

## Timing

The supplied session totals 474.18 seconds across alternatives, up from 414.79 seconds in the earlier recordings. Keep the recorded pauses at normal speed. [Film windows](../src/subtitles.json) allow at least 400 ms beyond each stated duration. The two arrest lines have 3.30 s and 4.00 s for 2.82 s and 3.46 s of speech. The incident caption stays up while its voice is active. In portrait mode the appraisal bonus sits beside Vito’s reply to the seal discovery. The English MP3 clock drives the highlight and the next line. The player can always advance without waiting for the end.

The [confrontation](../src/game/witness.js) builds the on-screen text and the audio queue from the same sentences. There are 27 distinct two-statement combinations and 27 three-statement combinations. The playing sentence is underlined in the selected language. Choosing an answer cancels every queued sentence. The original 16-second decision window stays in effect.

The [player](../src/voice/player.js) highlights the current line on playback, lowers the background mix, cancels interrupted exchanges and pauses for settings or a hidden tab. A failed or delayed request never locks a choice. Film voices follow the video clock, including pause, seek, buffering, sound and skip. CC controls only text. The sound cue for the final gunshot has no voice. Two existing films, *On the Hook* and *Marked*, use ambience from the same footage under the new dialogue. Their encoded picture streams are unchanged. Three short cue windows allow extra time for decoder startup. The player allows 240 ms of decoder drift before correcting position. A longer cue can absorb up to 320 ms when there is room to finish. A buffering video pauses the current voice and keeps the prepared source. Seeking beyond a take discards it.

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

The five ending routes are `clean`, `hook`, `marked`, `arrested` and `silenced`. Set a different `CAPTURE` directory for each run to retain screens and `play.json`. The observer records native media events, active file, speaker, visible caption, playback position and film time. An uninterrupted viewing must also produce a native `ended` event for every spoken line before the next subtitle. It counts a take only after its unmuted media clock advances beyond 100 ms. Failure injection is isolated in `voice-edge.mjs`. The focused `voice-films.mjs` check uses the actual cinema and voice modules with a real media clock. It checks all five endings for unintended seeks, extra requests and clipped lines. On Chromium, `SPEED` sets the simulated bandwidth in Mbit/s with a 120 ms latency.

### 27 December 2026 · lab checks

We played the exported web game through its normal controls on Chromium (1280 × 720) and touch-enabled Linux WebKit (390 × 844). Across alternative runs, every selected ID produced a playing event, an advancing unmuted clock and a matching localized line. The player loaded zero MP3s at the title. Opening the watch route fetched the 87,189-byte `pn0001_en.mp3`. We also opened the desktop package directly from disk and played through *On the Hook*. These checks do not cover a physical iPhone.

A portrait capture revealed that the bonus notice obscured the Vault 17 reply. The notice now sits to the left. A separate WebKit run exposed non-finite horizontal positions in the decal mesh. We changed the projection calculation and tested the 54 clue surfaces on the nine supplied lots twelve times per browser. All 1,296 projections kept the surface geometry with finite positions and UVs. Invalid geometry uses the existing anchored plane. The tests in [decal.test.mjs](../tests/decal.test.mjs) cover an invalid transform, float32 overflow, malformed indices and an ordinary transformed face.

See also the [dated devlog and casting](DEVLOG.md).
