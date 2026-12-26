# Pawnshop Noir · 추가 Tripo 제작 요청서

**처음 두 개는 비토와 주인입니다.** 지금 게임에 고양이 원본은 네 개 있습니다. 루카와 마라는 이번 장면에 등장하지 않아 다시 만들 필요가 없습니다. 비토는 카메라가 턱까지 다가오고, 주인은 천칭 뒤로 시선과 모자 실루엣이 보입니다. 제작량을 줄이려면 비토부터 확인하세요.

## 이미지와 GLB 준비

1. 각 항목의 영문 한 문단을 통째로 사용합니다. 첫 입력 이미지는 한 인물의 전신 정면 또는 한 소품의 사선 정면을 권합니다. 회색 바탕에 부드러운 중성광을 쓰고 위아래에 여백을 10% 남깁니다.
2. 장면 캡처는 눈 크기, 옷감, 금속과 조명 방향을 비교할 때만 봅니다. 장면 전체를 이미지→3D 입력에 넣으면 저울·인물·책상이 서로 붙을 수 있습니다. 같은 인물의 정면과 측면, 뒷면이 있다면 한 시점씩 따로 넣습니다.
3. 텍스처를 포함한 GLB 2.0, +Y 위, +Z 정면, 한 파일에 한 대상이 좋습니다. 원본 해상도로 보관합니다. 얼굴은 2K 이상의 색상 맵과 별도 노멀·거칠기 맵, 나머지는 1K~2K가 목표입니다. 조명과 심도 효과는 게임이 처리합니다.
4. Drive에 `casting` 같은 새 폴더를 만들고 아래 이름으로 구분하면 기존 스캔과 혼동하지 않습니다. `vito.glb`와 `boss.glb`는 현재 게임의 교체 슬롯과 같은 이름입니다. 새 스캔의 얼굴 축, 관절, 수염과 소매는 납품본에 맞춰 다시 맞춰야 합니다. 도장 등 나머지는 추가 제작 후보로, 현재 빌드에서는 기존 Tripo 원본의 부품을 활용합니다.

### 01 · 필수에 가장 가까운 교체 — 비토 · vito.glb

한 장만 만든다면 이 인물입니다. 영상 2.28초의 신체 비율과 9.25초의 눈매를 기준으로 삼습니다. 모자챙을 제외한 머리 폭이 양어깨 폭의 약 40%입니다. 코 아래 밝은 털과 짙은 줄무늬가 있어야 합니다.

> One adult anthropomorphic charcoal grey tabby cat, a formidable 1940s underworld executive. Single full-body character standing upright in a relaxed neutral A-pose, arms down with a gap beside the torso, empty paws, separate short digits, both shoes visible. Broad adult shoulders, a lean mature feline head two fifths of the shoulder width, strong cheekbones, heavy brow, narrow deep-set amber eyes, dusky leather nose, pale divided muzzle pads, silver goatee fur, dark tabby stripes and fine directional guard hairs. Low asymmetric black felt fedora with a narrow grosgrain band. Tailored charcoal chalk-stripe three-piece suit, waistcoat with dark horn buttons, angular peak lapels, ivory point collar, graphite silk tie, plum pocket square. Matte woven wool and real hair direction. Physically based cinematic game asset, neutral diffuse studio light, plain mid-grey background. No desk, props, backdrop, text, cartoon or oversized eyes.

### 02 · 저울 뒤의 전당포 주인 · boss.glb

이 인물은 머리를 돌렸을 때 윤곽이 잘 보여야 합니다. 기존 주인의 원형 안경은 유지합니다. 빈손으로 만들고 도장은 따로 준비합니다.

> Single adult anthropomorphic black smoke shorthair cat, an elderly pawnbroker with a compact powerful build and a slightly forward neck. A clearly outlined dark felt homburg, short silver cheek tufts, broad muzzle, small round brass spectacles with transparent lenses, skeptical amber eyes visible behind the lenses, individual whiskers, distinct nose in profile. Black double-breasted suit, narrow faded gold chalk stripes, oxblood waistcoat, old ivory cuffs, gold signet on one digit. Forearms separated from torso, both empty paws relaxed by his sides, a clear gap around each thumb. Natural adult proportions. Whole character from crown to leather shoes, one subject, neutral standing pose. Detailed fur flow, fine wool twill, brushed brass and aged leather PBR, neutral soft studio light, plain grey background. No scales, furniture, smoke, cigar, stamp, props or lettering.

### 03 · 도장 쥔 앞발과 한쪽 소매 · stamp_paw.glb

영상 17.50~20.46초. 직접 누르는 순간이 가장 크게 보입니다. 어깨·얼굴·책상을 붙이지 않습니다.

> A single articulated prop for a cinematic game, one right forearm of a mature charcoal tabby cat extending horizontally from the elbow to an empty space below its fist. A tailored black pinstripe sleeve ending in a thin ivory cotton cuff. Four short furred digits and a distinct thumb grip a vertical mahogany wax-seal stamp. Carved knob, worn brass neck, perfectly flat circular brass stamping face pointing straight down, a trace of vermilion wax. Compact anatomically plausible grip, natural fabric compression and stitched cuff seam. Show the entire elbow and stamp base. Isolated object on neutral grey, soft white light, high fidelity physically based textures. No paper, surface, extra limb or torso.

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
clay, claymation, plasticine, painted vinyl, rubber, glossy plastic fur, toy figurine, chibi, oversized head, baby kitten, mascot, plush, doll eyes, rounded gummy corners, muddy melted geometry, fused limbs, extra fingers, floating parts, duplicate subjects, missing extremities, monochrome sculpt, baked spotlight, hard cast shadow, depth of field blur, backdrop scene, letters, watermark, collage, multi-view grid
```

기존 45종의 교체 위치와 제작 문구는 [전체 가이드](Tripo-Guide.md), 컷별 카메라와 손목의 확인 위치는 [촬영 가이드](Cinematic-Assets.md)에 있습니다.
