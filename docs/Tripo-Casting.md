# Pawnshop Noir · 고양이 원본과 근접 촬영용 Tripo 프롬프트

게임에 쓰이는 고양이 네 명은 모두 준비됐습니다. 아래의 두 인물 프롬프트는 현재 얼굴과 의상에 맞춘 추가 제작용입니다.

| 역할 | 받은 파일 | 게임 슬롯 | Tripo 노드 앞자리 | 원본에 든 소품 |
| --- | --- | --- | --- | --- |
| 말단 조직원 루카 | `hd_gangster_cat.glb` | `luca.glb` | `ae1643f9` | 붉은 띠 중절모와 넥타이 |
| 밀수꾼 마라 | `hd_black_cat_female.glb` | `mara.glb` | `3093bbc3` | 가죽 가방 |
| 전당포 주인 | `hd_owner.glb` | `boss.glb` | `f63a0eca` | 금테 안경, 갈색 장부, 회중시계 |
| 조직 간부 비토 | `hd_vito.glb` | `vito.glb` | `1e907e6f` | 황동 열쇠 |

루카와 마라의 제작 문구는 [전신 프롬프트 10·11번](Tripo-Guide.md#10--루카--lucaglb)에 있습니다. [두상 비교](cast.jpg)에서 눈동자와 귀, 옷깃을 확인하세요.

## 현재 모델로 확인하기

1. 제작 수첩에서 인물을 찾고 **원본 전신 → 정면**을 엽니다. 아래 문구와 함께 Tripo에 넣을 때는 `references/boss/front.png` 또는 `references/vito/front.png` 한 장을 선택하세요. 한 이미지에 여러 각도를 넣으면 고양이가 여러 마리로 분리될 수 있습니다.
2. **인게임 상반신**으로 전환하면 목 아래의 코트와 접힌 소매를 볼 수 있습니다. 비토의 중절모는 옷걸이 GLB에서 가져옵니다. 주인에게는 원본의 귀와 안경이 보이도록 모자를 씌우지 않습니다.
3. 새 GLB는 먼저 수첩의 **감정대** 또는 **컷신에서 확인**으로 열어 보세요. 받은 파일의 노드 ID와 다르면 기존 고양이의 어깨·손목 위치를 강제로 적용하지 않습니다. 새로운 T자 자세라면 해당 모델용 리깅이 필요합니다. 자체 리그는 `Head`, `Jacket`을 회전축으로 쓸 수 있습니다.
4. 피부와 털을 확인할 때는 광택을 줄이고 털 흐름이 남는지 보세요. 빛이나 눈을 색상 맵 위에 덧칠하지 마세요. 게임이 조명, 비, 담뱃불과 그림자를 처리합니다.

### 01 · 전당포 주인 · boss.glb

황금색 안경 뒤로 초록색 두 눈이 보이고, 장부와 시계는 얼굴에서 떨어져 있어야 합니다. 진열장과 ‘붉은 낙인’의 창 너머 장면에서 모자와 안경의 형태를 확인합니다.

> A single adult SILVER SHORTHAIR CAT, the proprietor of a 1940s pawnshop. Preserve the high pointed ears, apple-green almond eyes, pink nose, pale muzzle, angular cheek tufts and thin hexagonal wire spectacles in aged gold. Clear lenses reveal a single pair of eyes. White cotton collar, deep emerald silk tie, cocoa-black striped wool overcoat, fine brass waistcoat chain. The paw on the viewer’s left clasps the spine of a closed brown debt ledger. The paw on the right suspends one brass pocket watch from its bow. Both shoulders at the same height. Show the complete upright figure in a clean frontal T-pose, paws below the eyes, head upright, no hat. Keep the tail behind the coat. Dark leather brogues. Fine directional fur, quiet textile grain, brushed metal with controlled reflections. Neutral studio illumination, cool grey background, clear silhouette and margin all around. No letters, desk, cigar or other character.

### 02 · 조직 간부 비토 · vito.glb

짧은 회색 털, 가늘고 노란 눈과 붉은 넥타이가 기준입니다. 화면 왼쪽 앞발에 열쇠를 들고 반대쪽 앞발은 비워 두세요. 장부를 미는 자세에 이 빈 앞발을 씁니다.

> Vito, a single adult CHARCOAL SHORTHAIR CAT with narrow amber eyes, an angular pale grey whisker pad, a dusky rose nose and strong triangular ears. Match the short dark fur and restrained brow of the reference, with one clearly defined pair of eyes and fine pale whiskers. Broad shoulders in a tailored 1940s coal-coloured worsted wool suit, subtle pinstripes, three brass buttons, ivory shirt, straight burgundy silk tie, folded white pocket square, ecru cuffs. One old brass safe key hanging from the paw on the viewer’s left, the opposite paw relaxed and empty. Front elevation in a clean T-pose, head and both paws fully visible, tail behind the trousers, complete shoes and margin around the figure. Leave the head uncovered for the detachable game fedora. Neutral studio lighting on a grey backdrop. Crisp lapel edges, directional fur, matte cloth, polished brass accents. No labels, lettering, floor or display stand.

## 선택 소품

아래 03~08은 새 조형을 만들 때 쓸 수 있는 제안입니다. 현재 게임은 이미 받은 GLB에서 필요한 면을 분리해 사용합니다. 자동 교체 파일명은 [모델 명세](model-manifest.json)와 [거래실 명세](salon-manifest.json)를 확인하세요.

### 03 · 도장 쥔 앞발과 한쪽 소매 · stamp_paw.glb

주인이 인장을 찍는 장면의 선택 소품입니다. 소매와 앞발 전체를 한 장에 담고 도장의 평평한 아래쪽을 가리지 마세요.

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
human face, human hands, bald man, bare skin, human ears, extra pupils, duplicated eyes, crossed eyes, warped jaw, detached chin, split cheeks, painted-on fake eyelids, opaque lenses, overlapping whiskers, twisted forelegs, fused toes, floating keys, clay, claymation, plasticine, vinyl toy, glossy plastic fur, rubber, mould seams, low resolution texture, baked spotlight, diffuse shadow on the backdrop, text, watermark, multiple views, cropped paws
```

기존 전당품과 캐릭터의 교체 위치는 [전체 가이드](Tripo-Guide.md), 컷별 카메라와 손목의 확인 위치는 [촬영 가이드](Cinematic-Assets.md)에 있습니다.
