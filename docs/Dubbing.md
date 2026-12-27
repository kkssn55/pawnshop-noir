# Chapter Zero · English voices

## 플레이 방법

음성 포함 ZIP을 풀어 시작하면 루카가 먼저 말을 겁니다. 타이틀에서 파형을 누르면 프롤로그를 먼저 들을 수 있습니다. **설정 → 영어 더빙**은 목소리만 제어합니다. 스피커는 게임 전체 소리를 끕니다. 영어 음성은 한국어·영어 자막을 바꿔도 유지됩니다. 설정을 닫으면 멈춰 둔 대사부터 이어집니다.

주인의 질문을 고르면 화면 위에 질문 자막이 나타납니다. 손님이 대답하면 해당 대사가 강조됩니다. 말하는 동안 파형 자리에 뜨는 건너뛰기 버튼을 누르거나 다음 선택을 하면 대사와 대기 중이던 답변이 끝납니다. 끝까지 듣기를 강제하지 않습니다.

감정 중 단서를 누르면 손님이 반응합니다. 수첩의 단서를 다시 열면 해설을 들을 수 있습니다. 손님이 떠난 뒤에는 선택에 따라 다른 대사와 결말이 나옵니다. **엔딩 → 나의 분기표 → 취조 녹음**에서 그날 등장한 물건의 초기 문답도 들을 수 있습니다. 이 기록은 점수와 거래 내역에 영향을 주지 않습니다.

**17번 금고**에서는 거래 때 들은 증언만 비토의 목소리로 이어집니다. 지금 말하는 문장에 밑줄이 표시됩니다. 두 건이면 가격을 묻고, 세 건이면 총격을 부인합니다. 16초 동안 언제든 선택하면 다음 대사로 넘어갑니다.

## Installing English v2 and the 36 pickups

The source checkout includes a compact cue index with a null revision. It plays with text, music, effects and film ambience. No recording URLs are requested in that state. The separately delivered play builds already have English v2 installed.

Use Python 3.10+ for the installer. Run these commands from a local copy of `feat/chapter-zero-dubbing`. Keep both recording ZIPs outside the repository.

```sh
python3 tools/voices.py /path/to/pawnshop-dubbing-en-v2.zip /path/to/pawnshop-dubbing-pickups36.zip
python3 tools/voices.py
node tools/voice-audit.mjs
npm ci
npm run build
npm test
npm start
```

- The installer checks 690 IDs, both subtitle columns, speakers and contexts against the `f0bc6fe` script. It checks the extra 36 IDs, assigned voices, actors, contexts and both subtitles against the pickup CSV. Both sets of MP3s must match the approved ordered digests. A failed verification leaves the previous installation intact. The old English pack has identical filenames but fails this check. The Korean packs stay outside the game.
- A successful import puts the MP3s in `assets/voice/en/` and the script in `assets/voice/dialogue.json`. These paths are ignored by Git. It also activates the local `assets/voice.js` index. Keep that local change and the recordings out of source-only PRs.
- `python3 tools/voices.py` should print `726 English takes, 29,849,836 bytes`. On a fresh checkout the first ZIP alone installs the original 690-take v2 session. The release script rejects incomplete sessions. The private script, CSV and recording reports never enter the playable archives.
- Every file keeps its original `pnNNNN_en.mp3` name. The counter loads the current take on demand. Once an ending has been chosen, the same player can prepare the next line of that film during a pause in dialogue. Each URL carries a session revision for caching. Serve MP3s as `audio/mpeg` and support byte ranges for WebKit. Voice playback uses one HTML audio element with `preload="none"` by default. It switches to `auto` only to prepare a film cue and returns to `none` on release. No account, credentials or external voice API are needed.

## What plays

[Scene selection](../src/voice/lines.js) uses the English line and the actor together. The compact keys map to the IDs in the supplied script. The [audit](../tools/voice-audit.mjs) and [tests](../tests/voice.test.mjs) compare each mapped ID with every source context and both written languages. Identical lines spoken by different characters have separate keys.

| Track group | Takes | Where to hear them |
|---|---:|---|
| Current story | 522 | Prologue, nine lots, evidence, objections, transactions, street choices, phone, five films and results |
| Interview tapes | 196 | Eight optional interviews per night for that night's three lots, including the alternate answers and early estimates |
| Superseded | 8 | Preserved in the original pack but never requested by the game |

The 36 new performances bring the total to **718 distinct playable takes**. The owner now asks the serial question in `pn0691`, replacing three incorrectly cast originals (`pn0656`–`pn0658`). Vito and Mara deliver their own responses to prior choices instead of the miscast `pn0675`–`pn0679`. Generated serial numbers and tool readouts remain text.

| IDs | Cue |
|---|---|
| `pn0691` | Ask the pawnbroker’s question from the lifted serial in the notebook |
| `pn0692`–`pn0696`, `pn0697`–`pn0701`, `pn0708`–`pn0712` | Luca, Mara and Vito each deny the serial, react to a report, fencing or a false tip, and concede a second exhibit |
| `pn0702`–`pn0707`, `pn0713`–`pn0715` | Mara and Vito recall what happened at the previous transaction |
| `pn0716`–`pn0724` | Vito names the admitted facts from the nine lots in receipt order |
| `pn0725`, `pn0726` | Two admissions lead to an offer. Three lead to a challenge about the shooting. |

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
DUB=1 ROUTE=pickups DETAIL=1 VARIANT=0 node tests/night.mjs
DUB=1 ROUTE=pickups VARIANT=1 DEALS=report,report,report FORKS=wire,tape,trap node tests/night.mjs
BROWSER=webkit IPHONE=1 DUB=1 ROUTE=pickups VARIANT=2 OMIT=2 DEALS=refuse,report,report FORKS=shut,walk,quiet node tests/night.mjs
node tests/audio.mjs
DUB=1 PLAY=1 TAPES=1 ROUTE=clean node tests/night.mjs
BROWSER=webkit IPHONE=1 DUB=1 PLAY=1 TAPES=1 ROUTE=marked VARIANT=2 node tests/night.mjs
DUB=1 SCRUB=1 ROUTE=hook node tests/night.mjs
SPEED=5 node tests/voice-films.mjs
SPEED=2.5 node tests/voice-films.mjs
BROWSER=webkit node tests/voice-films.mjs
```

The [pickup route](../tests/voice-pickups.mjs) checks the English file, speaker, live localized caption, advancing media clock and natural end of each expected pickup. `DETAIL=1` exercises the serial question, denials and second exhibits. `OMIT=2` with a quiet final choice leaves Vito’s third admission out. `CUT_VAULT=1` selects a response while the first sentence is playing. To stop after Mara’s entrance, set a single `DEALS` action and `FORKS=shut`. Options include `expire` (wait for the real deadline), `bluff`, `buy`, `report` and `refuse`. The warrant and the bluff roll are random. A single shift cannot yield every response.

The five ending routes are `clean`, `hook`, `marked`, `arrested` and `silenced`. Set a different `CAPTURE` directory for each run to retain screens and `play.json`. The observer records native media events, active file, speaker, visible caption, playback position and film time. An uninterrupted viewing must also produce a native `ended` event for every spoken line before the next subtitle. It counts a take only after its unmuted media clock advances beyond 100 ms. Failure injection is isolated in `voice-edge.mjs`. The focused `voice-films.mjs` check uses the actual cinema and voice modules with a real media clock. It checks all five endings for unintended seeks, extra requests and clipped lines. On Chromium, `SPEED` sets the simulated bandwidth in Mbit/s with a 120 ms latency.

### v4.1.2 pickup verification · 27 December 2026

- The two English ZIPs supply 726 files. The 36 new clips add 1,338,549 bytes. The full voice pack occupies 28.47 MiB. The enabled cue index is 7,860 bytes. Both title screens requested **zero MP3 bytes**. The first click on the watch route requested a single 72,769-byte Luca clip.
- On the extracted web release, Chromium at 1280 × 720 with English text and touch WebKit at 390 × 844 with Korean text each reached the natural end of all 36 pickups across multiple shifts. For each of the **72 observations** we checked the English filename, actor, advancing unmuted media clock, visible subtitle and native `ended` event. These include one pawnbroker line, five Luca lines, eleven Mara lines and nineteen Vito lines per browser.
- Both browsers heard the response to an actual 60-second expiry and the consequences of a failed bluff. Selecting a reply during the first vault statement discarded the unsaid facts and tail. The direct-open ZIP played the serial question, Luca’s denial, the second exhibit, the fencing farewell and Mara’s next arrival in desktop WebKit without an HTTP server.
- All three archives include byte-identical copies of both supplied English sessions. No Korean recordings or script files ship in them. Both browser decoders accepted all 726 MP3s in a separate inventory test. The touch runs used Linux WebKit emulation. Physical iPhone playback remains unverified.

### Earlier film and network checks

The original v4.1.1 checks on 27 December 2026 used Chromium at 1280 × 720 and touch WebKit at 390 × 844. All five films reached their native end event on both engines. All 13 spoken film captions had moving audio clocks in both subtitle languages. In the focused cinema check each voice reached its natural end without a seek on WebKit and on Chromium at 2.5 and 5 Mbit/s with 120 ms simulated latency. Both engines played the question and its reply in order and kept the voice opt-out after reload. The settings test uses Replay when loading the models or taking a screenshot has already consumed most of the first line. It checks that the same recording was paused and resumed. The direct-open edition also completed *On the Hook* with the HTTP server disabled. The WebKit run used Linux media libraries. It does not establish physical iPhone performance.

The original v4.1.1 pack added 27.19 MiB of MP3s on disk. Both title screens requested **zero MP3 bytes** before the first gesture. Its active index was 7,474 bytes. The fixed watch route starts with a single 72,769-byte Luca clip. The optional title narration is 162,108 bytes when requested. Three.js, fonts and the existing scene warm-up have their own network costs. In a cold Chromium run throttled to 5 Mbit/s and 120 ms latency, starting as soon as the button was available yielded a first `playing` event 511 ms after the click. With touch WebKit and a loopback server sharing the bandwidth across scene and media requests, it took 1.34 s at 5 Mbit/s and 2.27 s at 2.5 Mbit/s. Both server runs added 120 ms of response latency and played Luca, the owner and Luca again through their native end events. These are single measurements using different emulation methods. Device and connection speeds vary.

See also the [dated devlog and casting](DEVLOG.md).
