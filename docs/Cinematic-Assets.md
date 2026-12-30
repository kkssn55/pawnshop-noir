# Pawnshop Noir · Tripo 촬영용 에셋 가이드

시작 화면의 **3D 진열장**에서 원본 형태를 살펴보세요. 다섯 결말에 MP4를 한 편씩 연결합니다. 현행범과 입막음은 교체 전까지 Tripo 장면을 미리 촬영한 영상입니다. [Flow 촬영 요청서](Flow-Shots.md)에 두 편의 구도와 자막 시각을 정리했습니다. 루카·마라·비토·전화의 선택 장면에는 `node tools/night-camera.mjs`로 촬영한 스틸을 씁니다.

**v4.2.2의 교체 우선순위**는 [비토부터 시작하는 다섯 가지 제작 후보](Release422.md#차기-tripo-제작-후보)에 있습니다. 아래 실시간 3D 카메라와 영상 비교 기능은 별도 제작 도구에서 사용할 수 있습니다. 시각은 초 단위입니다.

## 장면을 깎는 순서

1. 제작 수첩에서 아래 장면의 핵심 모델을 찾아 **컷신** 링크로 이동한다. `studio.html`을 직접 열어도 된다.
2. 원본과 게임을 나란히 놓고 얼굴 높이, 어깨와 모자 폭, 물건이 바닥에 닿는 곳을 먼저 비교한다. **JPG ↓**로 같은 시각의 원본과 게임 화면을 각각 받는다. 영상은 재질과 자세의 참고 자료다. Tripo에는 수첩에서 받은 단일 물체 이미지를 넣어 배경과 인물이 한 덩어리가 되는 것을 피한다. **실시간 3D 열기**를 누르고 옆으로 돌려 카메라에서 가려진 부분도 확인한다.
3. 새 GLB에 같은 파일명을 붙여 **GLB 교체**로 넣는다. 교체본과 배포본을 번갈아 보며 소재의 반사와 눈높이를 맞춘다. 크기와 삼각형 수 변화가 화면 아래에 표시된다. 고해상도 결과를 **프레임 저장**으로 남긴다.
4. **이 기기에서 모델 성능 비교**에서 **측정 시작**을 누른다. **배포 모델 보기**와 **교체 모델 보기**에서 같은 해상도를 선택해 각각 측정한다. 같은 구도의 두 결과를 한 표에서 비교하고 JSON으로 저장할 수 있다. 세 구간을 2초씩 그리며, 로딩과 첫 그리기는 시간에서 제외한다. 새 모델이 예전 모델과 정점 구성이 다르면 기존 이동용 정점 목록을 재사용할 수 없으니 경량 모드에서 특히 살펴본다.
5. 게임에 넣기 전, 원본 파일과 작업 파일을 별도 보관한다. 검수 창을 닫으면 교체 기록은 사라진다. 아래 분리 기준과 관절 좌표를 새 모델에 맞춰 검토한다.

## 인게임에서 먼저 시험하기

- **감정대**에서는 루카·마라·비토·주인, 전당품 9종, 황동 저울과 소품 3종을 불러온다. 수첩에서 파일명을 검색한 뒤 **감정대**를 누르면 해당 물건이 있는 화면이 열린다. 이런 검수에는 손님의 제한 시간이 없다.
- 예를 들어 `watch.glb`를 바꿨다면 뒷판에 금이 간 곳을 확인한다. **깨진 뒷판**을 누른 다음 확대해 **표면에 찍기**로 금이 시작되는 곳을 지정한다. UV를 켜 일련번호를 확인하고, 자석과 시약은 정면에서 손잡이와 닿지 않는 금속 부위에 찍는다. 저장한 사본을 새 창의 감정대에 놓으면 실제 반영 결과를 확인할 수 있다.
- 저장할 때 3D 데이터는 다시 압축하지 않는다. 시각 단서 위치와 방향, 세 물리 검사 위치를 GLB 기본 장면에 빈 노드로 넣는다. 재질, UV와 압축 메시가 들어 있는 바이너리는 그대로 둔다. 이 기능은 감정품에만 적용된다.
- **컷신에서 확인**에서는 촬영에 쓰인 비토·주인·천칭과 가게·거리·거래실 소품 34개를 교체한다. 분리 기준이 원본 전용인 모자, 금화, 지폐, 열쇠는 아래 작업 지침도 확인한다.

## 다음 모델을 만든다면

| 우선순위 | 컷과 시각 | 현 빌드에서 보이는 것 | 다음 Tripo 작업에서 집중할 부분 |
| --- | --- | --- | --- |
| 1 | 검은 세단·마지막 출항·17번 금고 | 대화 상대가 화면 왼편에서 시선을 돌린 순간을 쓴다. 모바일에서는 얼굴과 손님 쪽 창가가 화면 상단에 잡힌다. | 뺨과 모자에 명암이 찍히지 않은 얼굴, 눈꺼풀 선, 모자챙의 두께와 옷깃 사이의 음영을 확인한다. |
| 2 | 보스의 거래 0–15 | 장부와 천칭에서 비토의 얼굴로 다가간다. 6.12초에 소매가 움직인다. 발톱이 표지에 닿으면 7.79–9.25초에 장부를 내민다 | 성묘의 작은 동공과 짧고 거친 회색 털, 코 옆 털 방향, 소매에서 드러난 앞발의 발가락과 발톱, 모직 수트의 어깨와 옷깃. 영상과 기존 캐릭터의 체형 차이가 가장 잘 보이는 컷이다. |
| 3 | 빚 청산 0–4.8, 9.7–15 | 손이 $1,500 영수증을 걷어 간 뒤 지폐 묶음, 열쇠와 사본이 남는다. 초점이 장부에서 열리는 문으로 옮겨간다 | 가죽 바느질, 종이의 얇은 가장자리와 손가락 사이 여백. 종이와 손목을 별도 노드로 내보내면 다음 버전에서 서명과 놓기 동작을 분리할 수 있다. |
| 4 | 마지막 전화·현행범 | 카메라가 검은 전화기와 장부로 다가간다. 체포 시 문틈에서 경광등이 들어온다. | 전화기 손잡이와 본체 사이의 틈, 다이얼의 금속과 무광 베이클라이트의 거칠기 차이, 장부에 꽂힌 펜의 윤곽. |
| 5 | 낙인 0–15 | 창문 너머 두 고양이의 대화에서 네온이 비치는 젖은 골목까지 물러난다 | 외벽과 창문 프레임, 비에 젖는 벽돌, 양쪽에서 보이는 창틀. 골목의 PAWN 글자는 벽 패널 위에 비춘다. 창틀의 아래 면까지 막아 낮은 시점에서 빈틈이 없도록 한다. |

### 고양이 네 명의 의상과 인상

아래 영문 문구는 추가 제작용이다. 루카와 마라는 각각 `hd_gangster_cat.glb`, `hd_black_cat_female.glb`를 사용한다. 주인과 비토는 T자 자세의 전신 GLB를 맞춰 쓴다. 네 고양이 모두 얼굴의 UV, 눈, 안경테와 수염을 보존하고 목 아래의 재킷과 어깨를 맞춘다. 옷걸이의 중절모는 이번 비토 전용이다.

> Vito, a single adult CHARCOAL SHORTHAIR CAT with narrow amber eyes, an angular pale grey whisker pad, a dusky rose nose and strong triangular ears. Match the short dark fur and restrained brow of the reference, with one clearly defined pair of eyes and fine pale whiskers. Broad shoulders in a tailored 1940s coal-coloured worsted wool suit, subtle pinstripes, three brass buttons, ivory shirt, straight burgundy silk tie, folded white pocket square, ecru cuffs. One old brass safe key hanging from the paw on the viewer’s left, the opposite paw relaxed and empty. Front elevation in a clean T-pose, head and both paws fully visible, tail behind the trousers, complete shoes and margin around the figure. Leave the head uncovered for the detachable game fedora. Neutral studio lighting on a grey backdrop. Crisp lapel edges, directional fur, matte cloth, polished brass accents. No labels, lettering, floor or display stand.

### 루카의 다음 인물 시트

> Luca, an adult grey tabby courier from a 1930s crime drama, slim and tense, standing upright with paws clear of the trouser seams, head facing forward. A small alert feline head in proportion to the lean shoulders. Deep blue eyes with narrow vertical pupils, white muzzle, individual short bristles running toward the cheek and a pale scar by one whisker root. Uncovered ear tips above a low charcoal felt fedora with a worn garnet ribbon. Crimson woven silk tie, pressed ivory collar, black pinstriped wool jacket with narrow lapels, chalk-white cuffs, black leather brogues. A slight crease in one lapel from the rain. One full body, centered, all extremities visible, neutral grey studio background and broad neutral lighting. Crisp silhouette, clear material boundaries, no baked shadows, no words or props.

### 마라의 다음 인물 시트

> Mara, an adult black shorthair harbour smuggler in a 1930s crime drama. Self-possessed, narrow almond-shaped amber eyes with dark vertical pupils, a long feline cheek line, fine isolated whiskers, ears alert. Deep charcoal guard hairs with a silver edge and soft black undercoat, natural proportions, a level gaze. A sharply tailored navy wool double-breasted coat, pearl shirt button, folded dark silk tie, worn chestnut leather crossbody strap leading to a small saddle bag with brass clasp. Narrow paws clear of her coat. One complete upright figure, full height visible with margin, head forward, neutral grey background and even soft white lighting. Keep texture detail readable in black fur and in the dark blue wool. No hat, eyepatch, lettering, extra props or cast shadow.

### 주인의 다음 인물 시트

> A single adult SILVER SHORTHAIR CAT, the proprietor of a 1940s pawnshop. Preserve the high pointed ears, apple-green almond eyes, pink nose, pale muzzle, angular cheek tufts and thin hexagonal wire spectacles in aged gold. Clear lenses reveal a single pair of eyes. White cotton collar, deep emerald silk tie, cocoa-black striped wool overcoat, fine brass waistcoat chain. The paw on the viewer’s left clasps the spine of a closed brown debt ledger. The paw on the right suspends one brass pocket watch from its bow. Both shoulders at the same height. Show the complete upright figure in a clean frontal T-pose, paws below the eyes, head upright, no hat. Keep the tail behind the coat. Dark leather brogues. Fine directional fur, quiet textile grain, brushed metal with controlled reflections. Neutral studio illumination, cool grey background, clear silhouette and margin all around. No letters, desk, cigar or other character.

동일한 얼굴을 유지할 수 있는 정면·측면·후면 이미지를 개별로 준비한다. 정적인 눈은 머리와 함께 움직이도록 두고, 상체와 목에 각각 `Jacket`과 `Head` 회전축을 둔다. 직접 제작한 시선 리그에만 `Gaze`를 쓴다. 모자·안경과 귀 사이의 간격을 정면과 양 측면에서 확인한다.

## 환경 28종용 이미지 프롬프트

각 행의 영문에 아래 공통 문장을 붙여 한 장씩 만든다. 얼굴이나 물건을 바꿀 때 쓰는 17종의 긴 프롬프트는 [별도 문서](Tripo-Guide.md)에 있다. 파일 확장자는 모두 `.glb`, 기본 경로는 `assets/models/`이다.

> One isolated, full-object studio reference for a late 1930s pawnshop, physically plausible proportions. Neutral mid-grey backdrop, even white light, readable edges, slight three-quarter angle. Capture real wear, fine material grain, and crisp changes of roughness between surfaces. PBR-ready base colours. Entire object in frame with ten percent margin. No baked coloured lighting, text, watermark, extra props or display plinth.

네거티브 입력란을 지원하는 경우에만 다음을 넣는다.

> clay, plasticine, dough, vinyl toy, resin figurine, inflated rounded edges, fused parts, uniformly matte surface, melted filigree, painted reflections, hard cast shadow, depth of field, bokeh, extra fingers, cropped outline

### 책상과 손

| 슬롯 | 영문 묘사 |
| --- | --- |
| hd_counter | Wide antique walnut jeweller's counter with a solid level wood top, bevelled brass trim, sloped glass display front and tiny brass drawer handles. Worn grain runs lengthwise. |
| hd_desk_lamp | Traditional banker’s lamp with a glossy emerald glass shade, white glass underside, curved slender brass support and a heavy stepped circular base. Lamp switched off. |
| hd_uv_lamp | Narrow upright brass assay lamp with a straight violet glass tube, dark brass cap and compact weighted base, unlit translucent glass. |
| hd_loupe_tools | A laid-out jeweller’s kit, one brass loupe, a pair of fine steel forceps and one acid applicator with a tapered tip. Leave visible clear space between the metal instruments. Overhead view. |
| hd_ledger | Open thick leather pawn ledger with brass corner studs, cream page edges, a black fountain pen at the left, blank flat paper on the right for a receipt. Slightly worn sewn binding. |
| hd_hand_closeup | A single adult hand emerging from a charcoal suit cuff, pinching the far edge of a thin blank ivory receipt. Five distinct fingers, believable knuckles, thumb behind paper. Keep the whole paper and wrist visible. |
| hd_ashtray_cigar | Heavy octagonal cut-glass ashtray on a flat base with one half-smoked brown cigar resting in the groove. Dark ash at one tip. No smoke, no flame. |
| hd_telephone | Black Bakelite desk telephone with seated curved handset, circular ivory number ring and tarnished brass rotary dial, tightly tucked cord. |
| hd_cash_register | A compact pre-war mechanical cash register, dark cast brass relief, precise rows of round ivory keys, narrow glass price window, closed cash drawer. |
| hd_cat_bed | Small circular oxblood velvet cushion with hand-sewn piping, worn brass rim, shallow real fabric creases and one gold-rimmed jeweller’s loupe resting on it. |

### 매장

| 슬롯 | 영문 묘사 |
| --- | --- |
| hd_armchair | Tall, worn oxblood leather club chair with deep button tufting, rounded arms, brass tacks and short dark wooden legs. |
| hd_ceiling_lamp | Hanging factory light, flared green enamel shade, ivory inner enamel, brass cap and a short straight length of suspension rod, unlit. |
| hd_fan | Tabletop electric fan with dark metal blades, open circular brass safety cage with evenly spaced wires, weighted black base. |
| hd_safe | Small heavy black steel combination safe, closed door with aged gold dial and handle, flush hinges, beveled edges, scuffed corners. |
| hd_key_board | Wall-mounted dark oak board with three rows of hanging brass keys. Rigid flat backing, dark spaces between individual hooks, ring-shaped bows. |
| hd_coat_rack | One tall dark bentwood coat stand, closed umbrella hanging by its handle, dark felt fedora resting at a slight angle on the very top. Clearly separate the brim from the hooks below. |
| hd_back_shelf | Tall narrow walnut display cabinet, four straight empty shelves behind fine brass-framed glass doors, solid rear panel. |
| hd_shelf_goods_a | Tall antique radio and clock shelf. A few unique ivory clock faces, mahogany radio grilles and Bakelite knobs, carefully separated objects. |
| hd_shelf_goods_b | Wall shelf with an upright varnished violin, leather folding camera and small brass opera glasses. Slender supports with open spaces. |
| hd_shelf_goods_c | Apothecary cabinet displaying separated glass perfume flasks in amber, blue-green and burgundy glass. Walnut scrollwork and flat back panel. |
| hd_wall_panel | One flush repeatable section of a shop wall. Worn dark teal damask wallpaper above walnut wainscoting, level crown moulding, matching edges. |
| hd_floor | A square flat seamless floor module made of dark walnut boards with subtle scratches and varied grain, edges flush, viewed from above. |
| hd_rug | One flat narrow Persian runner in faded burgundy and deep blue, woven floral border, visible wool pile and straight fringe. |

### 거리와 출입구

| 슬롯 | 영문 묘사 |
| --- | --- |
| hd_window_rain | A complete vintage shop window with slim teal wooden mullions, a burgundy awning, worn stone sill and partly lowered horizontal blinds. Separate glazing and solid frame, no painted city or lettering. |
| hd_door | Single tall walnut door with a rectangular frosted upper pane, brass handle and a tiny shop bell at the top. Keep the hinge side straight. |
| hd_neon_sign | A single circular engagement-ring shaped jeweller’s sign, faceted stone silhouette at top, continuous curved glass tubing held by an aged brass backing, unlit. |
| hd_street_exterior | One cast-iron blue street postbox with a curved top and narrow pedestal, hinged front door, chipped enamel revealing steel, flat base. |
| hd_rain_props | A single half-open dark timber shipping crate with wet wood grain, iron brackets and clearly hinged lid, no loose cargo. |

### 비밀 거래실

`src/salon.json`의 6종은 세 번째 손님, 연습 게임, 진열장 또는 촬영실에서 필요할 때 읽는다. `hd_debt_ledger.glb`의 원본은 새로 받은 녹색 `hd_ledger.glb`다. 기존 장부와 덮어쓰지 않도록 웹 배포용 이름만 바꿨다. 맵과 해시는 [거래실 명세](salon-manifest.json)에 있다.

| 슬롯 | 영문 묘사 |
| --- | --- |
| hd_balance_scale | An antique jeweller’s balance, level beam, sculpted gilt brass pillar and finial on polished burl, two empty shallow circular brass pans suspended from three independent chains each. Small open loops at the pivots. |
| hd_contract_set | One contract folder on a flat worn leather backing, stack of cream cotton rag paper, a vertical hardwood stamp on a vermilion wax pool and a black fountain pen set to one side. A blank heading and no printed text. |
| hd_debt_ledger | A single closed moss-green calfskin debt book, scuffed brass corner plates, tarnished clasp on the right, slightly ragged layered ivory page edges and a crimson ribbon bookmark. |
| hd_telephone_book | A squat black Bakelite rotary telephone, brass dial and coiled cord, accompanied by a slim dark umber telephone directory alongside it. Keep the phone and book physically separated by a small gap. No lettering. |
| hd_treasure_pile | A shallow circular mound of antique minted gold, a small arched mahogany strongbox in the centre, delicate chains, two tiny gold goblets, dark crimson and emerald stones, flat base, sharp hammered relief. |
| hd_fake_treasure | One round, shallow heap of uneven plated coins and trinkets with a gilded egg standing upright at the centre. Chipped plating, copper and lead at the rims, a few small glass jewels and tiny dark crevices. |

### 교체 직후 확인할 점

- 게임의 금속 반사와 연기, 비, UV 발광, 그림자, 단서 잉크와 문서 인쇄는 조명·효과로 처리한다. 원본 표면에 굽지 않는다.
- [props.js](../src/scene/props.js)는 `hd_loupe_tools`의 집게와 검사봉, 금속 다이얼의 면을 떼어 도구와 금화로 쓴다. `hd_key_board` 가운데 열쇠가 장부 위 가게 열쇠다. `hd_hand_closeup`의 종이 부분을 펴고 서로 다른 각도로 15번 찍어 지폐 묶음으로 쓴다.
- [wardrobe.js](../src/scene/wardrobe.js)는 `hd_coat_rack`의 펠트 모자를 비토에게 씌우고 새 비토 스캔의 빈 앞발과 소매를 분리한다. 발끝을 둥글게 감싸는 면과 UV로 발가락과 발톱을 만든다. [silhouette.js](../src/scene/silhouette.js)의 좌표는 명시된 Tripo 노드에만 적용한다. [정면과 회전 검사](../tests/portraits.js)는 착용 전후의 표면과 얼굴 형태를 원본 GLB에 대조한다.
- 장부를 교체할 때는 제작용 `studio.html`에서 **보스의 거래 → 실시간 3D 열기 → 앞발과 장부**를 누른다. 시간 막대를 **7.78초**와 **9.25초**에 놓고 옆으로 돌려 발톱과 표지 사이를 확인한다. **영화 구도**로 돌아가면 같은 시각의 본편 카메라를 확인할 수 있다. 장부를 미는 동안 앞발은 장부의 위치와 회전 변화를 따라간다. [촬영 검사](../tests/dailies.js)는 실제 표면까지의 거리를 재므로 새 장부의 책등과 표지가 더 두꺼워지면 팔의 높이도 맞춘다.
- 실내 배치와 표면 마스크는 [set.js](../src/scene/set.js), 컷별 동선과 초점은 [shots.js](../src/scene/shots.js)에 있다. 창문·손·문·램프를 바꾸면 로컬 축, 유리 영역, 바닥 높이를 다시 맞춘다.
- `hd_street_exterior`와 `hd_rain_props`의 이번 원본은 우편함과 상자 등이 한 파일에 붙어 있는 서로 다른 스캔이다. [배포 변환기](../tools/optimize/dressing.mjs)의 좌표 필터를 새 단일 물체에 적용하기 전에는 분리 기준을 지운다.
- 이 문서의 신규 제작 문구는 제안이며, 이번 웹 빌드는 제공받은 Tripo 파일을 사용한다. 새 생성 작업이나 유료 API 호출이 필요하지 않다.
