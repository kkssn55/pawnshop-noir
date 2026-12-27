# Chapter Zero · English voices

## 플레이 방법

음성 포함 ZIP을 풀어 시작하면 루카가 먼저 말을 겁니다. 타이틀에서 파형을 누르면 프롤로그를 먼저 들을 수 있습니다. **설정 → 영어 더빙**은 목소리만 제어합니다. 스피커는 게임 전체 소리를 끕니다. 영어 음성은 한국어·영어 자막을 바꿔도 유지됩니다. 설정을 닫으면 멈춰 둔 대사부터 이어집니다.

주인의 질문을 고르면 화면 위에 질문 자막이 나타납니다. 손님이 대답하면 해당 대사가 강조됩니다. 말하는 동안 파형 자리에 뜨는 건너뛰기 버튼을 누르거나 다음 선택을 하면 대사와 대기 중이던 답변이 끝납니다. 끝까지 듣기를 강제하지 않습니다.

감정 중 단서를 누르면 손님이 반응합니다. 수첩의 단서를 다시 열면 해설을 들을 수 있습니다. 손님이 떠난 뒤에는 선택에 따라 다른 대사와 결말이 나옵니다. **엔딩 → 나의 분기표 → 취조 녹음**에서 그날 등장한 물건의 초기 문답도 들을 수 있습니다. 이 기록은 점수와 거래 내역에 영향을 주지 않습니다.

## Installing the optional English v2 pack

The source checkout includes a compact cue index with a null revision. It plays with text, music, effects and film ambience. No recording URLs are requested in that state. The separately delivered play builds already have English v2 installed.

Use Python 3.10+ for the installer. Run these commands from a local copy of `feat/chapter-zero-dubbing`. Keep the recording ZIP outside the repository.

```sh
python3 tools/voices.py /path/to/pawnshop-dubbing-en-v2.zip
python3 tools/voices.py
node tools/voice-audit.mjs
npm ci
npm run build
npm test
npm start
```

- The installer checks 690 IDs, both subtitle columns, speakers and contexts against the `f0bc6fe` script. It checks the ordered MP3 digests against the approved session. The old English pack has identical filenames but fails this check. The Korean packs stay outside the game.
- A successful import puts the MP3s in `assets/voice/en/` and the script in `assets/voice/dialogue.json`. These paths are ignored by Git. It also activates the local `assets/voice.js` index. Keep that local change and the recordings out of source-only PRs.
- `python3 tools/voices.py` should print `690 English takes, 28,511,287 bytes`. The release script rejects incomplete sessions. The private script, CSV and recording reports never enter the playable archives.
- Every file keeps its original `pnNNNN_en.mp3` name. The counter loads the current take on demand. Once an ending has been chosen, the same player can prepare the next line of that film during a pause in dialogue. Each URL carries a session revision for caching. Serve MP3s as `audio/mpeg` and support byte ranges for WebKit. Voice playback uses one HTML audio element with `preload="none"` by default. It switches to `auto` only to prepare a film cue and returns to `none` on release. No account, credentials or external voice API are needed.

## What plays

[Scene selection](../src/voice/lines.js) uses the English line and the actor together. The compact keys map to the IDs in the supplied script. The [audit](../tools/voice-audit.mjs) and [tests](../tests/voice.test.mjs) compare each mapped ID with every source context and both written languages. Identical lines spoken by different characters have separate keys.

| Track group | Takes | Where to hear them |
|---|---:|---|
| Current story | 486 | Prologue, nine lots, evidence, objections, transactions, street choices, phone, five films and results |
| Interview tapes | 196 | Eight optional interviews per night for that night's three lots, including the alternate answers and early estimates |
| Held for recasting | 8 | Kept in the supplied session, never selected for an incorrect speaker |

The recordings for `pn0656`–`pn0658` assign the owner's serial question to the guests. The callbacks `pn0675`–`pn0677` require Vito and `pn0678`–`pn0679` require Mara. These appear as written dialogue. The team can export the 36 proposed pickups, including speaker corrections, additional replies and fragments for the variable Vault 17 accusation. Generated serial numbers and tool readouts are written UI. The audit generates a list only.

```sh
node tools/voice-audit.mjs /tmp/Pawnshop-Noir-EN-pickups.csv
```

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
node tests/audio.mjs
DUB=1 PLAY=1 TAPES=1 ROUTE=clean node tests/night.mjs
BROWSER=webkit IPHONE=1 DUB=1 PLAY=1 TAPES=1 ROUTE=marked VARIANT=2 node tests/night.mjs
DUB=1 SCRUB=1 ROUTE=hook node tests/night.mjs
SPEED=5 node tests/voice-films.mjs
SPEED=2.5 node tests/voice-films.mjs
BROWSER=webkit node tests/voice-films.mjs
```

The five routes are `clean`, `hook`, `marked`, `arrested` and `silenced`. Set a different `CAPTURE` directory for each run to retain screens and `play.json`. The observer records native media events, active file, speaker, visible caption, playback position and film time. An uninterrupted viewing must also produce a native `ended` event for every spoken line before the next subtitle. It counts a take only after its unmuted media clock advances beyond 100 ms. Failure injection is isolated in `voice-edge.mjs`. The focused `voice-films.mjs` check uses the actual cinema and voice modules with a real media clock. It checks all five endings for unintended seeks, extra requests and clipped lines. On Chromium, `SPEED` sets the simulated bandwidth in Mbit/s with a 120 ms latency.

The 27 December 2026 local release checks used Chromium at 1280 × 720 and touch WebKit at 390 × 844. All five films reached their native end event on both engines. All 13 spoken film captions had moving audio clocks in both subtitle languages. In the focused cinema check each voice reached its natural end without a seek on WebKit and on Chromium at 2.5 and 5 Mbit/s with 120 ms simulated latency. Both engines played the question and its reply in order and kept the voice opt-out after reload. The settings test uses Replay when loading the models or taking a screenshot has already consumed most of the first line. It checks that the same recording was paused and resumed. The direct-open edition also completed *On the Hook* with the HTTP server disabled. The WebKit run used Linux media libraries. It does not establish physical iPhone performance.

The pack adds 27.19 MiB of MP3s on disk. Both title screens requested **zero MP3 bytes** before the first gesture. The active index is 7,474 bytes. The fixed watch route starts with a single 72,769-byte Luca clip. The optional title narration is 162,108 bytes when requested. Three.js, fonts and the existing scene warm-up have their own network costs. In a cold Chromium run throttled to 5 Mbit/s and 120 ms latency, starting as soon as the button was available yielded a first `playing` event 511 ms after the click. With touch WebKit and a loopback server sharing the bandwidth across scene and media requests, it took 1.34 s at 5 Mbit/s and 2.27 s at 2.5 Mbit/s. Both server runs added 120 ms of response latency and played Luca, the owner and Luca again through their native end events. These are single measurements using different emulation methods. Device and connection speeds vary.

See also the [dated devlog and casting](DEVLOG.md).
