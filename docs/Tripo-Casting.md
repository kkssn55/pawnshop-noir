# Pawnshop Noir · 추가 Tripo 제작 요청서

**체험판 주인 한 명만 먼저 뽑아도 됩니다.** 기존 Tripo 고양이 네 명은 게임에서 움직이고 있습니다. 추가 납품된 `hd_owner.glb`와 `hd_vito.glb`는 사람으로 렌더되어 고양이 자리에 넣지 않았습니다. 다음 작업은 천칭 뒤의 주인, 그다음은 계약서 장면의 비토입니다. 루카와 마라는 이번 추가 작업 대상에서 제외합니다.

## 트리포 입력 방법

1. 이미지→3D에 `inputs/boss.png` 또는 `inputs/vito.png` 중 하나를 넣습니다. 한 번에 한 캐릭터만 생성합니다. 별도 설명 칸이 있으면 해당 영문 문단을 붙입니다. `frames`의 대화 장면은 연출 참고용입니다. 인물과 가구가 붙을 수 있어 3D 변환용으로 쓰지 않습니다.
2. 고양이 얼굴, 모자, 눈, 소매와 몸통 사이의 빈 공간, 빈 앞발을 확인합니다. 금속 광택은 단추와 안경 테에만 남기고 털과 양복은 무광을 유지합니다. 원본 해상도의 색상·노멀·거칠기 맵을 포함한 GLB 2.0을 권장합니다. 모델 기준 +Y가 위, +Z가 정면입니다.
3. Drive의 별도 `casting` 폴더에 `boss.glb`와 `vito.glb`로 구분하면 기존 원본과 충돌하지 않습니다. 게임은 해당 이름을 교체 슬롯으로 사용합니다. 새 스캔은 자세와 눈·입·손 위치에 맞춘 후속 보정이 필요합니다.
4. 천칭, 계약서, 전화기와 전화번호부, 녹색 장부, 진짜·가짜 보물은 이미 받았습니다. 아래 03~08은 근접 촬영 추가 후보입니다. 게임에서는 보유한 스캔을 가공해 사용합니다.

### 01 · 체험판 주인 · boss.glb

`inputs/boss.png`를 사용합니다. 황동 안경, 바랜 금색 줄무늬, 적갈색 조끼가 있는 고양이입니다. 고개를 돌릴 때 두 볼과 모자 윤곽이 구분되어야 합니다. 도장과 시가는 게임에서 붙이므로 두 앞발을 비워 둡니다.

> Reconstruct exactly the ONE adult BLACK SMOKE CAT in the input, a feline pawnbroker in a black homburg. Preserve the actual cat face, triangular ears, silver whisker pads, furred paws, narrowed amber feline eyes, small round brass wire spectacles, and broad shoulders. Keep a separate silhouette around the head and each arm. Matte fur with fine directional guard hairs, a dark wool double-breasted suit with subtle gold chalk stripes, oxblood waistcoat, ivory cuffs and black leather shoes. Front-facing neutral low A-pose, relaxed empty paws separated from jacket, both feet on the ground. Preserve the reference silhouette, realistic anatomy, fine woven fabric texture and PBR roughness. Feline head and paws only, no human skin. No watch, cigar, loupe, furniture, scale, background, extra accessories or lettering.

### 02 · 조직 간부 비토 · vito.glb

`inputs/vito.png`를 사용합니다. 2.28초 컷의 체형과 9.25초 컷의 눈매를 기준으로 삼습니다. 모자가 한쪽으로 살짝 기울고 정장이 주인보다 날렵합니다. 안경을 씌우지 않습니다.

> Reconstruct exactly the ONE adult charcoal grey TABBY CAT from the input, a 1940s underworld executive. Keep the natural feline head, narrow amber eyes, dark leather nose, silver muzzle pads, short striped fur and a low asymmetric charcoal felt fedora. Broad adult shoulders, a lean mature feline head two fifths of shoulder width. Tailored grey chalk-stripe three-piece suit, dark waistcoat and horn buttons, angular peak lapels, ivory point collar, graphite silk tie, plum pocket square. Empty relaxed dark furred paws with short separate digits. Neutral low A-pose from hat to shoes with clear gaps around the sleeves. Maintain the original proportions, fine directional guard hairs, matte woven wool and PBR leather. No human face or skin, no glasses, watch, desk, props, backdrop, lettering, cartoon eyes or exaggerated features.

### 03 · 도장 쥔 앞발과 한쪽 소매 · stamp_paw.glb

`inputs/stamp_paw.png`를 사용합니다. 20.46초에 도장을 직접 누르는 순간을 위한 선택 소품입니다. 얼굴·책상 없이 금색 가는 줄무늬 소매부터 루비 반지, 도장 밑면까지 한 덩어리로 묶습니다. 게임은 현재 `hd_hand_closeup.glb`의 손과 `hd_contract_set.glb`의 도장을 따로 움직입니다. `stamp_paw.glb`는 후속 보정용 후보입니다.

> A single articulated prop for a cinematic game, one right forearm of a mature charcoal tabby cat extending horizontally from a closed sleeve at the elbow, holding a single vertical seal stamp like the reference image. A tailored black pinstripe sleeve ending in a thin ivory cotton cuff. Four short charcoal-furred digits and a distinct thumb grip a vertical mahogany wax-seal stamp. A single gold signet ring with a dark ruby on one finger. Carved knob, worn brass neck, perfectly flat circular brass stamping face pointing straight down, a trace of vermilion wax. Compact anatomically plausible grip, natural fabric compression and stitched cuff seam. Show the entire elbow and stamp base. Isolated object on neutral grey, soft white light, high fidelity physically based textures. No paper, surface, extra limb or torso.

### 04 · 장식 천칭 후보 · scale_ornate.glb

영상 4.96초. 본체와 바늘을 분리할 수 있으면 가장 좋습니다. 글씨와 눈금, 빛은 게임 쪽에서 처리합니다. 기존 `scale.glb`는 계속 보관합니다.

> A single lavish antique jeweller's balance scale, symmetric straight-on studio view. A scalloped fluted bell-shaped brass pedestal on three small feet, turned dark walnut spindle, gold ferrules and one central fulcrum, a level gilt crossbeam with open ornamental S-scrolls, a scroll finial on each end. Two empty matching shallow circular brass pans with thin raised lips, suspended by three taut delicate chains each. Equal height, chain attachments clearly separated. Above the beam a thin upright support with a small crown and blank arched dark enamel dial, no numbers, no pointer. Aged polished gold highlights, subtle patina inside chased grooves, realistic PBR metal. Isolated on grey, even softbox light, no objects on pans, no table, text, bloom or shadow baked into texture.

### 05 · 위조 금괴 · false_ingot.glb

> One small counterfeit gold ingot, narrow trapezoidal cast shape, crisp chamfered edges and an inset cartouche without lettering. Brushed gold plating worn down to blue-grey lead on one nicked corner. Flat base, tight specular reflections, shallow tool marks, real metal PBR surfaces, neutral grey studio background and even white light. No other objects, writing, coins, table, clay or glow.

### 06 · 은폐용 천 · cover_cloth.glb

> One square of dark garnet velvet loosely draped over a short rectangular volume, open underside, four natural hanging corners and a line of short tassels. Small gold stitched selvage, realistic gravity folds, soft directional velvet nap with a varied roughness map. A separate piece of cloth, no contents visible, no support or table. Neutral diffuse studio light and plain grey background.

### 07 · 채권 문서 · debt_note.glb

> A single old cream cotton rag paper promissory note lying flat. Neatly deckled edges, a faint horizontal crease, fine letterpress border, warm ivory fibres, two slightly curling corners and a blank circular area near the bottom for a seal. PBR paper roughness, full sheet, neutral studio lighting. No text, seal, hand, pen, table or cast shadow.

### 08 · 인장이 찍힐 닫힌 계약서 · contract_folio.glb

> Single closed 1940s loan contract folio, dark chestnut calfskin over a thin stack of yellowed paper, rounded spine, leather strap across the middle, taut binding cord, a pressed oxblood wax seal, compressed corners and tiny scuffs. Flat underside with fine layered ivory page edges. High detail leather grain, realistic roughness contrast, no pen, hand, desk, titles, printed letters or background.

## 공통 네거티브

```text
human face, human hands, bald man, bare skin, human ears, clay, claymation, plasticine, painted vinyl, rubber, glossy plastic fur, toy figurine, chibi, oversized head, baby kitten, mascot, plush, doll eyes, rounded gummy corners, muddy melted geometry, fused limbs, extra fingers, floating parts, duplicate subjects, missing extremities, monochrome sculpt, baked spotlight, hard cast shadow, depth of field blur, backdrop scene, letters, watermark, collage, multi-view grid
```

기존 전당품과 캐릭터의 교체 위치는 [전체 가이드](Tripo-Guide.md), 컷별 카메라와 손목의 확인 위치는 [촬영 가이드](Cinematic-Assets.md)에 있습니다.
