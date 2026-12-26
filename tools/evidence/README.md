# 단서와 검사 효과 그림 만들기

단서 45개의 그림과 검사 효과 4종은 게임에 들어 있는 3D 스캔을 Blender의 Cycles로 렌더링한 이미지입니다. 일반 플레이나 빌드에는 이 단계가 필요 없습니다. 그림을 고치거나 스캔을 바꾼 뒤에만 사용하세요.

| 결과물 | 쓰이는 곳 |
| --- | --- |
| `src/prints/<단서>.webp` | 물건 표면에 붙는 그림. 배경이 투명하며 `npm run build`가 번들에 넣습니다. |
| `src/prints/{foam,drop,fumes,sparks}.webp` | 시약의 거품(16장면), 방울, 연기와 자석의 불꽃 |
| `assets/clues/<단서>.webp` | 증거 카드의 사진. 실제 스캔 위에 증거를 놓고 찍은 384px 정사각형입니다. |

```sh
npm ci --prefix tools/optimize
python3.13 -m venv .venv && .venv/bin/pip install bpy==5.3.1 numpy scipy pillow fonttools brotli
.venv/bin/python tools/evidence/make.py            # 전부. 4코어에서 약 10분
.venv/bin/python tools/evidence/make.py glass,wax  # 고른 단서만
npm run build
```

- `clues.py`에 단서마다 물체, 잉크, 손상을 만드는 방법이 있습니다. `effects.py`는 검사 효과, `studio.py`는 조명과 카메라, `paper.py`는 도장의 번짐과 마모를 맡습니다.
- `places.json`과 `sizes.json`은 게임이 각 스캔 위에 단서를 놓는 위치와 크기입니다. 스캔이나 [단서 위치](../../src/scene/tripo.js)를 바꾸면 함께 고치세요.
- 도장 글씨에는 Cinzel(저장소에 포함)과 Caladea, Carlito, FreeMono를 씁니다. Debian과 Ubuntu에서는 `fonts-crosextra-caladea`, `fonts-crosextra-carlito`, `fonts-freefont-ttf` 패키지에 있습니다.
