# The Round Tower, Regensen and the paving between them

Daniel, 27 Dec 2026: "in front of the roundtower in that building there's a passage, and a hotdog stand should be there".

Where: Købmagergade between Krystalgade and Store Kannikestræde. The tower's middle is at (-13, -152); Regensen's front on
Købmagergade runs from (-47.7, -153.2) to (-12.7, -135.8).

## Looked at

- A visitor's panorama of Oct 2023, standing between the tower's door and Regensen (five ways round).
- Street view at Købmagergade 52, Jun 2016 (the hot dog wagon and the church's side door).
- Street view at Krystalgade 2, Sep 2024 (Regensen's corner on Krystalgade and the little square by the tower).
- The city's orthophoto of spring 2026, on the game's grid (/home/claude/gtc-out/ortho/rundetaarn-…, positions only).
- The game as it stood: six pictures from the dev build before, eight after.
- Round 53 (28 Dec 2026): street views at Købmagergade 52 (the porch from 8 m, and up the tower) and Købmagergade 49 (tower and church
  from the south-east), both Sep 2024; a visitor's photo sphere from the square, Oct 2023 (tower, porch, the bronze and the blocks).
  The orthophoto has an event tent over the square, so the bronze's place is the city register's and the blocks are set by eye.

## What is there, and what the game has

| In reality | In the game before | Now |
|---|---|---|
| Regensen's whole Købmagergade front stands on nine round arches of red brick over the pavement: piers with granite feet, white plastered vaults, a plain brick wall set back on a grey plinth, a floor of yellow brick | A flat brick wall to the ground with windows in it | A covered walk 38 m long and 3.2 m deep: ten piers of the house's own brick on granite feet, nine round arches, a white ceiling, a plain wall set back, a floor of yellow brick. You walk through it; the piers are solid |
| The walk opens to Krystalgade through two arches with a stone column between them, and to Store Kannikestræde through one | (no walk) | **Not built.** Both ends are walls. The house's side walls leave its corners at a slant, which the cut for an open end does not take yet |
| A hot dog wagon on the paving before the church's gable, south-east of the tower, its counter to the street | None | The sixth stand at (7, -136.5), counter to Købmagergade |
| Trinitatis Church: yellow-brown brick under a long roof of red tiles, tall arched windows | Dark red walls under a copper-green roof; rows of flat house windows on its walls | Yellow-brown brick (round 53: I had written dark red after one shaded street view), red tiles; the house windows gone, the tall arched ones stay |
| The tower: yellow-brown brick; rows of windows one over another, each a pair of round-headed windows in an arched niche over a pale sill; on Købmagergade, facing Regensen's arches, a flat-fronted porch in pale render with a rusticated sandstone arch, a carved coat of arms and two inscription tablets under a curved gable; the gilded rebus high over the porch; on top a pale deck inside an iron railing | A plain dark red cylinder with a church's tall windows painted flat across it (they showed as dark strips) and a copper-green top | Round 53: the brick's colour; six rows of seven niches (`src/copenhagen/round-tower.js`); the porch at 123° from east toward south, solid; the rebus as a dark panel with plain gilt bars (no letters); the deck and a railing. The tablets and the coat of arms are plain shapes |
| The little square north-west of the tower: trees in round grates, rough granite blocks to sit on, a curled bronze form lying on a granite slab, bicycles along the church wall | Trees and bare paving | Round 53: the bronze on its slab where the register has "Vandkunst", three blocks round it, all solid. Bicycles along the church wall: not placed |
| The street: dark grey granite setts laid in a pattern from wall to wall, no kerbs | Pale slabs | **Not done** |
| Regensen's upper floors: white-framed windows with small panes, iron wall anchors, a stone tablet, gables on the roof | The model's shape with guessed windows in stone frames | Left as it is |
| Monuments in the city's register near by: Tycho Brahe (-5.7, -146.6), Wessel og Ewald (11.4, -148.3), Vandkunst (-27.1, -158.9), Claudi Rosset (27.4, -182) | None drawn | Tycho Brahe as a bust on a pillar, his back to the tower's wall; Vandkunst is the bronze above. Wessel og Ewald and Claudi Rosset: **not looked at** |

## How it is built

- `scripts/shops.mjs` `ARCADES`: the row "Regensen on Købmagergade", `look:'brick'`, with `model`: the line of the city model's own wall.
  The mapped outline is not parallel to that wall (0.18 m off at one end, 0.90 m at the other), and a front snapped to the outline found
  only 13 m of wall. The script writes the model part's wall colour into shops.json as `wall`.
- `src/copenhagen/shops.js`: a walk with `look:'brick'` gets piers and arches in that colour with the walls' own brick grain
  (facade-grain.js), granite feet, a plinth along the wall set back, a white ceiling and no lamps (`SHOP.brick`).
- `src/facade-renderer.js` `plainBacks`: the wall set back takes none of the house's guessed ground-floor windows or doors.
- `src/copenhagen/street-food.js`: the stand. Its place satisfies the stands' test (open paving 3 m round, 2.4 m or more from a
  footway line, furniture and trees).
- `public/cities/copenhagen/house-colours.json`: the church's roof.

## Seen wrong on the way

- The model's block `kk--10--156` lies over the church and the tower and takes the church's colours. Its guessed front put rows of flat
  house windows and shop bays on the church's walls beside the tall arched ones. house-colours.json now marks it `windows:false`; seen
  gone from the square and from the church's east end.
- A check picture of a wall needs the car near: houses are built in detail round the car, and 370 m off the wall stood uncut.

## After the helper's walk on ship 214 (28 Dec 2026)

Works on a real GPU: the nine arches walked in and out, ten solid piers, no unseen wall, no hole or flicker; the hot dog stand solid and
clear; no house windows on the church from the square.

- At the walk's south-east end the camera goes into the brick (the whole screen is brick faces). **Not fixed.**
- Pressed against the end wall the player could hardly turn: fixed for every wall (a walker's body no longer turns with him).
- The church's roof shows dark grey on the start-screen map. **Not looked into.**

## Round 53 (28 Dec 2026): the tower itself

- `src/copenhagen/round-tower.js` draws on the model's drum. The drum's middle (-12.87, -152.13) and radius (7.82 m) are measured from
  the model's own walls. The mapped outline's middle is half a metre off: niches set by it floated 0.3 m off the wall on the south
  side and were buried in it on the north-west (seen in my own pictures, no window on that side).
- The model's part is named "Rundetårn", so the rule for churches and towers painted tall church windows on it, flat across the
  curve. house-colours.json marks the tower `windows:false` and `building-detail.js` now leaves such a part alone.
- I first set the door on the west side. The street view at Købmagergade 52 has it at 123° (looking at Regensen's arches), in a porch
  that the model shows as a flat piece of wall 5.5 m wide.
- The model's lesenes stand up to 0.22 m proud at about 60°, 200° and 250°; the rows of niches keep clear of them (the sixth row is at
  264°, not 258°).
- The deck and railing use the model's own heights (deck 36.83 to 37.66, parapet top 38.79; the part's heights are the world's).
- Regensen's walk: the walking camera now keeps out of the walk's piers (`walkPiers` in main.js). The helper on ship 216: still
  brick over most of the screen at two of six headings at the south-east end. The cause is the arches, not the piers: they spring
  1.7 m up and the camera rides at 2.5 m, so on the piers' line it sat in the brick over an arch, and from the street it looked at
  the walker through the arches. Round 54: the whole line of piers and arches is closed to the walking camera (`cameraSolids` from
  copenhagen/shops.js; not to feet). A walker in the walk keeps his camera in the walk. **Not walked yet on a real GPU.**
- The helper on ship 217: mid-walk and in the street the camera now stays where the walker is. At the south-east end, facing
  north, it still backed out through the walk's closed end into Store Kannikestræde (the end wall is thinner than the camera's
  steps). Round 55: a closed end of a covered walk is closed to the walking camera too. At two more headings there the camera is
  inside and close over the walker's head with brick ahead: that is the walk's width, left as it is.
- The helper on ship 216: niches on the wall at every row it saw (five of six), porch solid from three sides, bronze and blocks
  solid, the tower's windows and railing seen from 230 m, no church windows.

Open: the walk's open ends; the street's dark setts; Wessel og Ewald, Claudi Rosset; bicycles along the church wall; the porch's
carving and tablets are plain; the church's roof on the start-screen map.

## Round 57 (28 Dec 2026): the porch as it is, the open door, the stalls, the bookshop and the students' house

Daniel, 28 Dec 2026: "the gates to roundtower should be open and you shouuld see inside, how it goes up"; "in there there's a
library, not a bike shop"; "in here there's a student bar, not nothing"; then: "for roundtower, and the hotdog stand was ok there.
But there are other stands as well in the arches. And can we replicate the details of the roundtower entrance?" (with a photograph
of the portal).

Looked at (nothing copied; shapes and places only):
- A visitor's photo sphere from the square north-west of the tower, Oct 2023 (toward the porch, the arches, the students' house).
- Daniel's photograph of the portal, taken square on.
- The city's 3D model of the tower, its outline at the ground.
- The city's orthophoto of spring 2026: the tower leans over its own foot there, so the porch cannot be placed from it.

What is there:
- **The porch is not on the drum's axis.** The model's wall is one flat face from 116.8 to 151.1 degrees (4.86 m, looking 124.85 degrees),
  flush with the drum at its south-east end and 0.73 m proud of it at the north-west end, where a side wall returns. The photo
  sphere shows the same: seen from the north-west the porch has a deep rendered side, and in Daniel's photograph the brick wall
  runs on in the portal's plane on the left and curves away on the right. The porch of round 53 stood on the axis at 123 degrees,
  1.4 m to the right of the model's face and 0.9 m in front of it. It now stands on that face.
- The portal: a rendered front under a curved gable with a finial and an obelisk on either shoulder. A round arch of rusticated
  sandstone, every other block proud, the ones between with a raised panel; banded jambs on dark feet; a herm (a head on a
  tapering scrolled body) outside either jamb; a keystone with a head. Over the arch a crowned cartouche between two busts; a
  wreathed medallion under a small crown and an inscription tablet at either shoulder; an urn on either haunch; a curved
  band of letters under the peak. Drawn as plain shapes: tablets and band carry lines, not letters; no arms, no monogram.
- The doorway: a dark fanlight with a ring and spokes over a transom; the two dark green leaves stand open, swung in against
  the passage's walls. Inside: whitewashed walls and vault, a floor of dark setts, the ramp rising to the left round the
  core, a tall narrow lit panel standing on it right of the middle, a black handrail on the left wall.
- The drum's foot: a pale rendered plinth about 2.3 m high with a sloped top, all round the wall the street sees.
- Regensen's arches: tall. Their crowns stand well over the passers' heads, level with the porch's arch; inside, a white
  plastered vault, the back wall brick on a grey plinth, a floor of yellow brick. The game had them 3.8 m high and squat.
- Stalls under the arches (panorama of Nov 2023, and Daniel): a roasted-almonds cart with a parasol out before one arch, table
  stalls inside others, strings of small lights. The hot dog wagon stands where it stood, before the church.
- Opposite the tower, in the pale green corner house (Købmagergade 49): a large bookshop along the whole front.
- North-west of the tower, at the back of the small square (Købmagergade 52): the students' house, pale cream render, a café and
  bar on the ground floor under a dark awning, benches with dark cushions and planters outside. The game had it in red brick.
- The corner house west of the square (Købmagergade 50): red-brown brick over a grey stone ground floor of shop windows, tall
  round-headed windows above, a small copper spire. The game had it in pale yellow render.

How it is built:
- `src/copenhagen/round-tower.js`: `TOWER.porch` (`at` the way it looks, `off` its middle beside the drum's axis, `column` the
  row of windows over it). The model's wall behind the doorway is cut out with the covered walks' cut (`towerDoorCut`, written
  onto the part by `doorCuts` in main-parts.js, cut in building-worker.js). That cut exists only in the tower's detailed build,
  so the inside is drawn only while that build is the one shown (main.js hands the door the part's state when it lands);
  otherwise the doorway is dark, as before. Nobody walks in: the porch is solid.
- `src/copenhagen/arcade-stalls.js`: four stalls in four of the nine bays, each solid, a seller behind each.
- `scripts/shops.mjs`: the walk's height 4.6 m; TÅRNETS BØGER (kind `books`), LÆSEFERIEN (kind `bar`); both names made up.
- `public/cities/copenhagen/house-colours.json`: the students' house and the corner house as seen.

Checked in pictures (/home/claude/gtc-out/r80: c, g, j, k): the portal from the front, both sides and below; the doorway dark
where the tower is drawn as its shell; the doorway open with the passage, the core, the lit panel and the ramp where it is drawn
in detail; the stalls from the square and from the street; the bookshop's whole front; the bar; the chairs on Kultorvet.
Seen wrong on the way and put right: the first porch stood 1.4 m beside the model's flat wall; the doorway showed brick (the
shell's uncut wall) once the quality governor had pulled the detail range in; the dark doorway stood behind that wall; the
tower's floor lay under the ground inside (the ground rises 0.1 m to the drum's middle); the far end of the ramp showed as a
brown wall (the ramp now runs on to where the core hides it); the bookshop on half the front left the sign CYKLER beside it.

Open: the model's wall is flat up the whole tower over the porch (the model's own); the notch in the model's wall north-west of the
porch (151 to 160 degrees) is left as the model has it; the copper spire on the corner house; the students' house has the
model's height (four tall floors); Landemærket's end on the square is asphalt between kerbs (cars stand there on the
orthophoto, the photo sphere shows setts with no kerb at the square: not settled); Købmagergade's dark setts; the bust under the tree.
