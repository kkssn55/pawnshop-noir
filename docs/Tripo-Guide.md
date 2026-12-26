# Pawnshop Noir v3.2 · Tripo 제작 가이드

v3.2의 시작 화면에서 **3D 진열장**을 누르면 51종의 실제 배포 모델을 회전하고 확대할 수 있습니다. 이 문서는 인물 4명, 감정품 9개, 천칭과 바꿔치기 소품 3개의 제작용 프롬프트입니다. 가게 공간과 촬영 소품 28종, 거래실 소품 6종, 컷신별 재제작 우선순위는 [촬영용 Tripo 에셋 가이드](Cinematic-Assets.md)에 정리했습니다. 왼쪽 접시에 놓이는 루비는 `fake_gem.glb`의 형태와 UV를 공유합니다. 광학 재질과 수량이 다릅니다.

참고 이미지 ZIP은 PNG 240장입니다. 제공받은 인물과 소품 17종에서 78장, 공간과 촬영 소품 28종에서 117장, 거래실 소품 6종에서 29장을 렌더링했습니다. 나머지 16장은 루카, 마라, 비토, 주인에게 실제 게임의 보정을 적용해 정면·사선·측면·후면으로 촬영한 상반신입니다. `references/캐릭터명/fitted` 폴더에서 열 수 있습니다. 전신의 균형은 `front.png`로 잡고, 털결과 모자·안경·옷감은 `fitted/front.png`를 참고하세요. 정면과 회전축을 정리해 게임 안 물건과 방향을 맞췄습니다. 영문 문장은 같은 분위기로 새 에셋을 만들 수 있도록 작성한 제안입니다.

**주인과 비토를 새로 뽑을 때**는 [고양이 제작 요청서](Tripo-Casting.md)의 01번과 02번을 사용하세요. 제작 수첩에선 주인 또는 비토를 고른 뒤 **이미지 → 3D**를 누르면 전용 영문 문구를 복사할 수 있습니다. 수첩의 PNG는 기존 GLB를 렌더링한 자료입니다. 새 의상과 체형은 별도의 캐릭터 입력 이미지 묶음에서 확인하세요.

## 이미지부터 GLB까지

1. 원하는 물건 하나의 영문 문단을 통째로 복사하세요. 이미지 생성 후 Tripo의 이미지→3D 입력에 사용하거나 텍스트→3D의 출발점으로 쓸 수 있습니다. 글자 수 제한이 있으면 앞쪽의 물체 묘사를 우선하세요.
2. 정사각형 한 장에 물건 하나, 가장자리 여백은 10% 정도로 두세요. 배경은 중간 회색, 조명은 흰색이 좋습니다. 게임이 따뜻한 스탠드와 청록색 역광을 실시간으로 비춥니다. 네온을 텍스처에 미리 그리면 물건을 돌릴 때 반사가 따라 붙습니다.
3. 여러 각도를 사용할 수 있다면 한 모델의 정면·측면·후면을 **개별 이미지**로 넣으세요. 한 장에 여러 시점을 붙이면 물체가 여럿 생성될 수 있습니다. 뚜껑과 받침은 위·아래도 확인하세요.
4. 텍스처가 포함된 GLB 2.0으로 내보내고 `+Y`를 위, `+Z`를 정면으로 맞추세요. 아래의 소문자 파일명으로 `assets/models/`에 저장한 뒤 HTTP 실행 화면을 새로고침하세요. 직접 열기용 ZIP은 모델을 넣고 다시 패키징합니다.
5. Tripo의 출력에 노드 분리나 특정 이름이 보장되지는 않습니다. 천칭은 가능하면 편집기에서 `Beam`과 그 아래의 `Pan_L`, `Pan_R`을 분리하세요. 접시 안쪽에 `CargoAnchor`와 `WeightAnchor`를 두면 배치가 정확합니다. 주인은 목 회전축에 `Head` 노드를 두세요. 새 모델에 동작 노드가 없으면 전체 모델이 기울거나 회전합니다. 제공된 주인과 천칭은 게임이 런타임에 관절을 붙입니다.
6. 새 감정품에 `clue_단서ID` 빈 노드를 두면 단서 위치를 지정할 수 있습니다. 로컬 `+Z`가 표면 밖을 향하게 두세요. 노드가 없으면 표면을 자동으로 찾습니다. 원본 17종을 임의로 회전하거나 노드 이름을 바꾸면 전용 보정 결과가 달라질 수 있습니다.

교체용 인물은 신발까지 있는 전신, 양팔을 몸 가까이 내린 자세가 좋습니다. 원본과 크기나 원점이 달라도 모자 끝에서 아래로 재서 허리가 카운터 아래로 들어갑니다. 캐릭터 위에 따로 떠 있는 물체나 바닥판은 제거하세요. 파일을 배포하기 전 `counter.html`의 카운터와 `studio.html`의 해당 컷을 모두 확인하세요.

## 찰흙 느낌을 줄이는 방법

금속은 주변을 비추는 얇고 또렷한 반사선, 유리는 각 면마다 다른 명암, 모직은 직조 결, 털은 방향성 있는 가닥이 핵심입니다. 무광 단색 조형 대신 텍스처가 입혀진 실물 비례의 재질을 요청하세요. 이미지 한 장만으로 재질이 보장되지 않으므로 내보낸 GLB도 확인합니다.

| 부위 | Metalness 시작값 | Roughness 시작값 | 확인할 점 |
| --- | --- | --- | --- |
| 금·황동 | 0.85~1 | 0.18~0.36 | 테두리는 밝고 홈은 어두운가 |
| 산화된 철 | 0.65~0.95 | 0.38~0.62 | 녹 부분은 금속성을 낮췄는가 |
| 루비·유리 | 0 | 0.06~0.19 | 면을 평평하게 분리했는가 |
| 칠기·에나멜 | 0~0.12 | 0.18~0.34 | 완만한 광택과 재료의 무늬가 있는가 |
| 모직·털 | 0 | 0.65~0.92 | 반사 대신 실과 털의 결이 보이는가 |

수치는 재질 편집을 위한 출발점입니다. 선택한 생성 도구에 네거티브 입력란이 있으면 아래 공통 문구를 넣으세요. 일반 프롬프트에 이 목록을 그대로 붙이지 마세요.

```text
clay, claymation, plasticine, putty, Play-Doh, wax, rubber, vinyl figure, toy, chibi, plush, bobblehead, mascot, pillow-like bevels, monochrome grey sculpt, untextured base mesh, chalky surface, doughy edges, smeared detail, plastic fur, fused geometry, extra limbs, human hands, display plinth, painted shadows, neon spill, text overlay, collage
```

## 감정품을 다시 만들 때

v3.2은 `hd_loupe_tools.glb`에서 두 금속 도구의 면을 분리해 자석과 시약 검사에 씁니다. 초록 거품과 연기는 실시간 효과입니다. 도구가 닿을 곳이 정면에서 보이도록 아래 표를 확인하세요. 같은 물건에 철심과 도금, 손상시키면 안 되는 진품 부위가 하나씩 있습니다.

<details>
<summary>감정 도구가 닿는 27곳 확인하기 · 게임 단서 포함</summary>

| 모델 | 자석이 붙는 곳 | 시약이 반응하는 곳 | 진품 부위 |
| --- | --- | --- | --- |
| `watch` | 케이스 | 아래 금테 | 초침 축 |
| `lighter` | 경첩 | 뚜껑 무늬 | 황동 몸통 |
| `camera` | 상판 | 하단 띠 | 렌즈 |
| `jewel_box` | 모서리 | 왼쪽 발 | 자물쇠 |
| `dagger` | 손막이 | 칼날 | 손잡이 |
| `perfume` | 마개 심 | 목걸이 띠 | 유리병 |
| `chalice` | 기둥 | 윗테 | 받침 |
| `ring` | 왼쪽 밴드 | 오른쪽 밴드 | 인장 |
| `mask` | 오른쪽 고리 | 왼쪽 테 | 야회 문장 |

형태가 바뀌면 `src/game/testimony.js`의 해당 `sites` 좌표도 확인하세요. 정면에서 물체 왼쪽 아래는 (0, 0), 오른쪽 위는 (1, 1)입니다. `clue_` 노드는 일반·UV 단서를 배치할 때 사용합니다. 검사 위치는 빈 노드 `site_magnet`(자석), `site_acid`(시약), `site_original`(진품)으로 따로 지정합니다. 게임이 정면에서 이 노드의 X, Y를 표면에 투영합니다. 해당 노드가 없거나 표면을 맞히지 못하면 기존 좌표를 사용합니다. `review.html`이 있는 검수용 ZIP에서는 자유 회전 → 위치 조정으로 이 위치를 직접 지정할 수도 있습니다.

</details>

## 파일별 복사용 프롬프트

### 01 · 금빛 회중시계 — `watch.glb`

12시가 위로 오게 두고 문자판은 10시 10분, 뒷판은 평평하게 둡니다. 케이스 우측 상단 이음새에는 미세한 갈색 녹, 6시 방향 금테에는 들뜬 금박, 초침 축에는 푸른 강철 나사를 남기세요. 균열과 일련번호는 게임이 입힙니다.

```text
Front elevation of a single upright antique pocket watch with a round mirror-polished yellow gold case, thin raised concentric bezels, ivory enamel dial, black Roman indices and two fine blued steel hands set to 10:10. Fluted crown at twelve, a short loop of chunky linked gold chain draped to the right edge. Flat gold-plated back plate with no digits or cracks. A tiny patch of red rust in the case seam at two o’clock, a fine lifted edge of gold leaf at six, and one blued steel screw at the hand pivot. Hairline scratches, narrow brushed grooves and crisp rim reflections. Pawnshop Noir, late 1930s to 1940s crime drama, richly textured PBR game asset. One isolated object, centered, entire silhouette visible, generous margin, neutral mid-grey background, soft white studio key and thin rim light. Square image, no surrounding scene, display plinth, human hands, labels or watermark. Preserve crisp material boundaries, realistic highlights and fine wear.
```

### 02 · 황동 라이터 — `lighter.glb`

왼쪽으로 열린 뚜껑과 오른쪽 휠을 구분하세요. 보석처럼 보이는 장식과 기포는 게임 속 단서로 따로 붙습니다.

```text
One highly detailed vintage engraved brass petrol lighter, upright front elevation. The hinged rectangular lid opens 125 degrees toward the left. Hollow metal chimney with two rows of small round vent holes, flint wheel on the right. Flat wide body covered in crisp floral relief with a reserved center area, very thin beveled edges, aged brass with dark recesses and bright clean relief ridges. No flame, initials or gems. Use a dusting of brown rust around the exposed hinge pin, slightly peeling gold leaf on the lid relief and a deep, wordless maker’s punch in the solid brass body. Pawnshop Noir, late 1930s to 1940s crime drama, richly textured PBR game asset. One isolated object, centered, entire silhouette visible, generous margin, neutral mid-grey background, soft white studio key and thin rim light. Square image, no surrounding scene, display plinth, human hands, labels or watermark. Preserve crisp material boundaries, realistic highlights and fine wear.
```

### 03 · 거리계 카메라 — `camera.glb`

렌즈, 다이얼, 뒷면 메모판을 각각 구분하세요. 카메라 본체만 만들고 스트랩과 플래시는 빼세요.

```text
One classic 35 mm rangefinder camera, viewed straight on. Brushed silver steel top and bottom, narrow black leatherette body, one large offset circular collapsible lens with knurled focus rings, blue-violet optical reflections, rectangular rangefinder windows and small rewind dials. Plain rear door with inset rectangular film memo holder. No lens cap, strap, flash attachment, lettering or brand. The left corner of the top plate carries a pinhead of red oxide. Lift a hairline strip of silver finish at the right end of the lower trim. Leave a narrow clean machined rim around the real glass lens. Pawnshop Noir, late 1930s to 1940s crime drama, richly textured PBR game asset. One isolated object, centered, entire silhouette visible, generous margin, neutral mid-grey background, soft white studio key and thin rim light. Square image, no surrounding scene, display plinth, human hands, labels or watermark. Preserve crisp material boundaries, realistic highlights and fine wear.
```

### 04 · 골동품 보석함 — `jewel_box.glb`

열린 뚜껑의 붉은 안감과 앞 잠금쇠가 동시에 보여야 합니다. 왕관이나 장물 표식은 비워 두세요.

```text
One open rectangular antique jewelry box facing straight forward. Glossy dark walnut with visible grain, thin gold corner protectors, four chunky gilded feet and a centered front latch. Hinged lid stands almost vertical. Deep crimson crushed velvet lining with a plain center. A few inset jewel accents inside the lower compartment, no loose objects. True hard edges, visible seams, separate brass hinge pins. No insignia. Set hand-cut brass inlay into the central lock, leave one edge of the gilding loose on the left front foot and tint the right corner nail with dark red rust. Pawnshop Noir, late 1930s to 1940s crime drama, richly textured PBR game asset. One isolated object, centered, entire silhouette visible, generous margin, neutral mid-grey background, soft white studio key and thin rim light. Square image, no surrounding scene, display plinth, human hands, labels or watermark. Preserve crisp material boundaries, realistic highlights and fine wear.
```

### 05 · 의전용 단검 — `dagger.glb`

칼끝이 위, 자루가 아래입니다. 양쪽 면을 비교하므로 칼집을 빼고 날과 손막이를 분리해 보이게 합니다.

```text
One symmetrical ceremonial dagger standing vertical, POINT UP. Straight double-edged silver blade with a central ridge, light directional honing scratches and narrow reflective bevels. Short gilt crossguard with engraved metal scrolls, a turned reddish rosewood grip with fine grooves and a small ornate brass pommel. Clean continuous silhouette, no sheath, stand, blood, chips, engraved text or crest. Keep the edge intact. Use only a fine lifting silver film beside the central ridge and a small rust spot where the steel tang meets the guard. Retain the grip’s dense natural rosewood grain. Pawnshop Noir, late 1930s to 1940s crime drama, richly textured PBR game asset. One isolated object, centered, entire silhouette visible, generous margin, neutral mid-grey background, soft white studio key and thin rim light. Square image, no surrounding scene, display plinth, human hands, labels or watermark. Preserve crisp material boundaries, realistic highlights and fine wear.
```

### 06 · 밀봉 향수병 — `perfume.glb`

평평한 앞뒷면과 두꺼운 밑면, 컷이 분명한 마개가 중요합니다. 잉크와 번호는 미리 그리지 마세요.

```text
One rectangular Art Deco perfume flacon in front view. Thick clear glass with narrow bevels, a heavy flat crystal base and a rich honey amber liquid core. Flat blank front and back panels. A short mirror gold neck, precise black collar line and wide colorless faceted crystal stopper. Hard specular highlights along edges, realistic variations in glass thickness. No pump, bow, label, text or logo. Add a trace of rust at the tiny metal pin inside the stopper and subtle creases in the gilded neck band. Keep a thick clear polished heel below the liquid for the authentic maker’s mark. Pawnshop Noir, late 1930s to 1940s crime drama, richly textured PBR game asset. One isolated object, centered, entire silhouette visible, generous margin, neutral mid-grey background, soft white studio key and thin rim light. Square image, no surrounding scene, display plinth, human hands, labels or watermark. Preserve crisp material boundaries, realistic highlights and fine wear.
```

### 07 · 대부의 성배 — `chalice.glb`

잔 안쪽까지 파인 구조가 필요합니다. 정면과 양옆의 붉은 보석, 원형 받침 아래를 확인하세요.

```text
One upright ceremonial chalice with no handles. Rich polished yellow gold, rolled lip, open hollow bowl with a visible interior. Ornate crisp raised vegetal filigree framing one large oval faceted crimson ruby in front, smaller red stones at the sides. Slender turned stem with two narrow collars, circular flared foot with a flat plain underside. Deep red transparent reflections, dark etched recesses. No liquid, blood, initials or stamps. Show an almost invisible lifted edge of gold foil at the front left lip, a single rusted fastening screw on the stem and a crisp small cast crown on the top of the foot. Pawnshop Noir, late 1930s to 1940s crime drama, richly textured PBR game asset. One isolated object, centered, entire silhouette visible, generous margin, neutral mid-grey background, soft white studio key and thin rim light. Square image, no surrounding scene, display plinth, human hands, labels or watermark. Preserve crisp material boundaries, realistic highlights and fine wear.
```

### 08 · 황금 인장 반지 — `ring.glb`

인장면이 카메라 쪽을 향하고 고리 안쪽이 뚫려 있어야 합니다. 윗면 참고 이미지에서 고리 두께를 확인하세요.

```text
One solid antique gold signet ring, presented with its circular seal facing the camera and the hollow band curving back horizontally. Thick rounded shoulders, small round raised seal face bordered by a finely engraved heraldic ornament. Reserve space in its center. Broad smooth gold band with fine hand polishing scratches, bright gold edges and precise reflections. Real circular opening through the band, no hand, gems, monogram or lettering. Use one tiny dark rust spot on the left shoulder, a shallow gold flake on the right and a fine, genuine repair cut on the polished outer rim of the seal. Pawnshop Noir, late 1930s to 1940s crime drama, richly textured PBR game asset. One isolated object, centered, entire silhouette visible, generous margin, neutral mid-grey background, soft white studio key and thin rim light. Square image, no surrounding scene, display plinth, human hands, labels or watermark. Preserve crisp material boundaries, realistic highlights and fine wear.
```

### 09 · 야회 가면 — `mask.glb`

눈 구멍 두 곳을 뚫고 속을 비워 주세요. 뒤쪽을 막으면 안쪽 화장 자국 단서를 읽기 어렵습니다.

```text
One rigid black Venetian half mask facing straight forward. Two fully open almond-shaped eye holes and a narrow sculpted nose bridge, raised pointed outer edges. Thin curved black lacquered shell with delicate raised gold scrollwork outlining both eyes, a five-point gold crest over the brow. Two narrow black satin ties curve downward at the temples. Empty hollow reverse. No face, eyes, feathers, makeup or words. Leave a five-point gilded crest above the bridge. Interrupt the left rim with a tiny lifted metal leaf. Show the rusted join in the right tie loop against black lacquer. Pawnshop Noir, late 1930s to 1940s crime drama, richly textured PBR game asset. One isolated object, centered, entire silhouette visible, generous margin, neutral mid-grey background, soft white studio key and thin rim light. Square image, no surrounding scene, display plinth, human hands, labels or watermark. Preserve crisp material boundaries, realistic highlights and fine wear.
```

### 10 · 루카 — `luca.glb`

회색 줄무늬, 붉은 모자 띠와 넥타이, 짙은 정장으로 읽혀야 합니다. 양쪽 귀를 가리지 마세요.

```text
Luca, a wary grey tabby mob courier with a white muzzle and paws, pink nose and warm dark eyes. Charcoal felt fedora with a garnet hatband between the ears, nearly black fine pinstripe suit, white shirt, bright crimson silk necktie, dark dress shoes. Arms relaxed at his sides. One adult anthropomorphic cat in a full-body standing pose facing straight forward. Slightly enlarged expressive feline head, natural muzzle, deep reflective eyes, separate whiskers and triangular ears, real directional guard hairs over short fine fur. Art-directed game character with tailored woven cloth, clean lapel seams, silk tie and subtle variation in roughness. No human skin, no counter. Pawnshop Noir, late 1930s to 1940s crime drama, richly textured PBR game asset. One isolated object, centered, entire silhouette visible, generous margin, neutral mid-grey background, soft white studio key and thin rim light. Square image, no surrounding scene, display plinth, human hands, labels or watermark. Preserve crisp material boundaries, realistic highlights and fine wear.
```

### 11 · 마라 — `mara.glb`

짧은 검정 털과 남색 코트의 명암을 나눕니다. 모자와 안대는 없고 갈색 가죽 가방을 멥니다.

```text
Mara, a watchful black shorthair harbor smuggler with large dark eyes, fine black whiskers and upright uncovered ears. Midnight navy double-breasted fitted coat with tiny brass buttons, white shirt and dark silk necktie. Narrow worn chestnut leather strap diagonally across the chest leading to a small saddle bag with a gold clasp. No hat or eyepatch. One adult anthropomorphic cat in a full-body standing pose facing straight forward. Slightly enlarged expressive feline head, natural muzzle, deep reflective eyes, separate whiskers and triangular ears, real directional guard hairs over short fine fur. Art-directed game character with tailored woven cloth, clean lapel seams, silk tie and subtle variation in roughness. No human skin, no counter. Pawnshop Noir, late 1930s to 1940s crime drama, richly textured PBR game asset. One isolated object, centered, entire silhouette visible, generous margin, neutral mid-grey background, soft white studio key and thin rim light. Square image, no surrounding scene, display plinth, human hands, labels or watermark. Preserve crisp material boundaries, realistic highlights and fine wear.
```

### 12 · 비토 — `vito.glb`

루카보다 넓은 얼굴, 짙은 회색 털과 낮게 깔린 눈썹, 작은 금색 장식이 특징입니다. 기존 비토는 게임에서 옷걸이의 모자를 씁니다. 새 캐릭터에 중절모까지 포함하려면 [성묘 전신 프롬프트](Cinematic-Assets.md)를 쓰세요.

```text
Vito, a stern charcoal-grey shorthair mafia captain with a broad whiskered muzzle, narrowed amber eyes and sharply downturned brows. Crisp tailored black three-piece suit and waistcoat, white shirt, black tie, tiny gold signet on one paw, grey tail to the side. Upright dominant posture, no hat, eyewear or cigar. One adult anthropomorphic cat in a full-body standing pose facing straight forward. Slightly enlarged expressive feline head, natural muzzle, deep reflective eyes, separate whiskers and triangular ears, real directional guard hairs over short fine fur. Art-directed game character with tailored woven cloth, clean lapel seams, silk tie and subtle variation in roughness. No human skin, no counter. Pawnshop Noir, late 1930s to 1940s crime drama, richly textured PBR game asset. One isolated object, centered, entire silhouette visible, generous margin, neutral mid-grey background, soft white studio key and thin rim light. Square image, no surrounding scene, display plinth, human hands, labels or watermark. Preserve crisp material boundaries, realistic highlights and fine wear.
```

### 13 · 전당포 주인 — `boss.glb`

앞에서 볼 때 왼쪽 앞발에 돋보기를 들고 있습니다. 돋보기가 얼굴과 붙지 않게 하고 목을 움직일 수 있게 구분하세요.

```text
The pawnshop owner, a suspicious cream-white cat in a fitted chestnut brown three-piece suit, white shirt, dark tie, brown felt fedora with a copper band and small circular pin. Large circular black spectacles over both eyes. Holding a single small black-rimmed magnifying glass with a short wooden handle in the raised paw on the viewer’s LEFT. A clear air gap between the loupe and his glasses. Visible collar for a turning head. One adult anthropomorphic cat in a full-body standing pose facing straight forward. Slightly enlarged expressive feline head, natural muzzle, deep reflective eyes, separate whiskers and triangular ears, real directional guard hairs over short fine fur. Art-directed game character with tailored woven cloth, clean lapel seams, silk tie and subtle variation in roughness. No human skin, no counter. Pawnshop Noir, late 1930s to 1940s crime drama, richly textured PBR game asset. One isolated object, centered, entire silhouette visible, generous margin, neutral mid-grey background, soft white studio key and thin rim light. Square image, no surrounding scene, display plinth, human hands, labels or watermark. Preserve crisp material boundaries, realistic highlights and fine wear.
```

### 14 · 천칭 저울 — `scale.glb`

수평 막대와 양쪽 접시를 따로 움직여야 합니다. 루비와 위조품은 게임에서 올리므로 접시는 비워 둡니다.

```text
Exact front elevation of a symmetrical antique brass balance scale. A dark polished stepped walnut base supports a turned slender brass pillar with an ornate pointed finial, central pivot and a single gently bowed balance beam at rest. Two equal shallow brass pans at exactly the same height, suspended from three separate taut fine gold chains per pan. Clear air gaps, crisp machined joints and controlled patina. Empty pans, no weights, cargo, objects or numbers. Pawnshop Noir, late 1930s to 1940s crime drama, richly textured PBR game asset. One isolated object, centered, entire silhouette visible, generous margin, neutral mid-grey background, soft white studio key and thin rim light. Square image, no surrounding scene, display plinth, human hands, labels or watermark. Preserve crisp material boundaries, realistic highlights and fine wear.
```

### 15 · 가짜 보석 — `fake_gem.glb`

고채도의 푸른색을 사용하고 작은 크기에서도 큰 패싯이 살아 있어야 합니다.

```text
One loose counterfeit aquamarine, brilliant vivid cyan-blue glass. Wide squat oval brilliant cut with a flat table and broad triangular crystal facets, sharply contrasting internal reflections, thin white specular lines and a small imperfect chip on one edge. Strong tinted core so it remains visible at thumbnail scale. No metal setting, band, stand or chain. Pawnshop Noir, late 1930s to 1940s crime drama, richly textured PBR game asset. One isolated object, centered, entire silhouette visible, generous margin, neutral mid-grey background, soft white studio key and thin rim light. Square image, no surrounding scene, display plinth, human hands, labels or watermark. Preserve crisp material boundaries, realistic highlights and fine wear.
```

### 16 · 고장 난 손목시계 — `broken_watch.glb`

은색 테와 갈색 가죽 줄을 사용해 회중시계와 구분합니다. 버클까지 길게 펼치지 마세요.

```text
One damaged mid-century wristwatch standing upright, worn russet brown leather strap curved into a closed loop with short stitched lugs. Round tarnished silver case, scratched ivory dial with fine baton hour markers, thin stopped black hands and a chipped crystal. Hard steel reflections, grain and worn seams in the leather. Single compact object, no branding. Pawnshop Noir, late 1930s to 1940s crime drama, richly textured PBR game asset. One isolated object, centered, entire silhouette visible, generous margin, neutral mid-grey background, soft white studio key and thin rim light. Square image, no surrounding scene, display plinth, human hands, labels or watermark. Preserve crisp material boundaries, realistic highlights and fine wear.
```

### 17 · 쇳덩이 — `scrap_iron.glb`

녹이 슨 부분과 막 잘려 금속이 보이는 부분의 반사 강도를 나눕니다.

```text
One heavy compact chunk of scrap iron, roughly cuboid with irregular battered edges, broken steel planes, deep pitting and black gunmetal recesses with flakes of orange rust. Areas of freshly sheared shiny metal contrast with matte oxidized patches. Dense industrial steel, hard edges, no loose pieces, no lettering or chains. Pawnshop Noir, late 1930s to 1940s crime drama, richly textured PBR game asset. One isolated object, centered, entire silhouette visible, generous margin, neutral mid-grey background, soft white studio key and thin rim light. Square image, no surrounding scene, display plinth, human hands, labels or watermark. Preserve crisp material boundaries, realistic highlights and fine wear.
```
