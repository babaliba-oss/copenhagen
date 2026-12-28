# Gammel Strand

Daniel, 28 Dec 2026 (screenshots): "that building does not exist there in gammel strand, there's a metro entry"; "And on that
street at the end there's a statue"; "also in gammel strand you can go down on some stairs closer to the water"; "yoiu need to
make the castle in gammel strand look like a castle... now it looks like shit" (Christiansborg, across the canal).

## Looked at

- A visitor's photo sphere beside the metro's lift, Aug 2024 (east to the stair and Absalon, south over the canal, west along
  the quay).
- Street view at 28 Gammel Strand, Apr 2026, and from the bridge, Aug 2024.
- GeoDanmark's orthophoto of spring 2026 (fetched 28 Dec 2026, centre (215, 250)): the stair's opening, the lift, the bicycle
  rows, the stepped edge along the water.
- The city's register of monuments: Fiskerkone at (206.1, 258.2). The map's two outlines on the quay (ways 729998643 and
  729998647). The game's own ground and water there.

## What is there, and what the game had

- **The metro's stair**: an open well in the quay's paving, about 12 m by 4.5 m, lying along the quay; glass balustrades in
  steel frames on three sides, the stair going down from its west end; a bench and bins at its head. On the orthophoto it
  lies where the map has way 729998643. The game drew that outline as a brick house 10 m tall.
- **The lift**: a glass box in a steel frame, about 3 m square and 3 m to its roof, a taller open steel frame over it carrying
  the metro's sign (a red letter) and a dark band with the two lines' badges. It stands just west of the stair, where the map
  has way 729998647. The game: a brown box.
- **Fiskerkone** (the fishwife, 1940): a stout woman in grey granite, headscarf, shawl and apron, hands before her, about 2 m,
  on a square granite plinth about 1.2 m tall, at the quay's edge just west of the lift, looking at the street. Not drawn.
- **The edge to the water**: along the quay from the statue to the bridge the edge is stepped: broad granite steps down to a
  ledge near the water, where people sit; a steel railing at the steps' head by the statue. On the orthophoto a pale band 2 to
  3 m wide from about (201, 263) to (238, 256). The game: a plain kerb, the water a metre below. The game's water edge lies 2
  to 4 m south of the real one at the statue and on it at the bridge, so the steps are built out from the game's edge.
- Bicycles in long rows west of the statue; a modern lamp with a disc head; cafés with parasols along the houses.
- Across the canal: the palace chapel (a domed block with a portico), Christiansborg behind it with its tower. Not built here.

## How it is built

- `src/copenhagen/gammel-strand.js`: the two map outlines are not drawn as houses; the stair's well with its balustrade and
  steps down into the dark, the lift, the bench, the fishwife on her plinth, the stepped edge as a deck one walks down
  (rebuilt the same day as a lower quay along the whole street: see below).
  The metro's sign is a plain letter on a plain plate, not the operator's.

Open: Christiansborg as a palace (its own place); the cafés' parasols; the bicycle rows as the register has them; the bridge.

## Second look, the same day (28 Dec 2026)

Daniel, of the first build's pictures: "it's not like this, check maps. It goes on the whole length" (the stepped edge had been
built as a block of steps 27 m long) and "the statues is good, but make them more realistic pls... not like this playdough
stuff" (the fishwife was a cone under a ball).

Looked at again: a street view of Aug 2024 taken down on the lower quay itself, looking east and west from about (187, 267),
and the orthophoto along the whole street.

- It is not a run of steps. It is a **lower quay**: a walk some three metres wide in setts with a granite edge, close over the
  water, along the whole street from its west end to the bridge. A wall of large granite blocks, a good metre high, holds the
  street above it; its coping is broad and people sit on it. Black iron benches with green slats stand against the wall, a red
  life buoy hangs on it, mooring posts stand at the edge. Flights of steps the width of the walk lead down to it along the wall.
- Built: `STRAND.quay` in `src/copenhagen/gammel-strand.js`. The game's water line was read off the page from x 134 to 234
  (109 m, eight points); the walk lies out from it over the water at -5.12 (the water at -6, the street about -3.9), 3.2 m
  wide; the wall stands on the water line with its coping 0.45 m over the street and is a solid, so nobody walks or drives off
  the street; a landing at street level at each end, eight steps down along the wall. It is a raised deck: stepped onto at the
  two landings only, its rim and the wall hold a walker. The registers' furniture and the moored boats in its way are left out.
- Not as in reality: the real lower quay lies inside the real quay line and has more than two ways down (one opposite the
  statue); the game's lies outside its own water line, because the ground there is one height field.
- The metro's stair goes 13 steps down, not 27: deeper, its foot lay under the canal's level and the plane of water that is
  kept under the harbour showed in the well.
- The fishwife is cast from one of the game's own figures (`castFishwife`, `src/statue-cast.js`): a woman of the crowd made
  stout, hands together before her with a fish, and over her a long skirt in folds, an apron, a shawl and a head scarf shaped
  for her. Plain shapes stand in until the model is in, and stay if it does not load.
- **Surfaces** (Daniel, of the lower quay's first picture: "this pattern is just killing me, looks so bland ... This looks like
  roblox shitty texture"): the walk is laid in the scanned setts the streets use, the wall in scanned granite blocks, the
  coping, edge stones and steps in granite slabs (`src/scan-materials.js`), each with its relief. The landings are a low sill
  over the street (the quay's own edge stone stood up through them). The metro hall under the street reaches 3.6 m to either
  side of its stair, not 6: its dark end stood out of the wall onto the lower quay as a black box (seen in the same picture).
- **After the helper's walk on the live site** (ship 222, round 59): the walk works on foot from both landings, the wall holds
  from the street and by car. Fixed: the wall's face 0.34 m out over the water line (the quay's own coping showed through it
  at two bends), the walked outline 0.3 m clear of wall, rim and rails.

## The north side's houses (round 60, 28 Dec 2026)

Street view at no. 36 (Apr 2026) and no. 40 (Aug 2024), and a visitor's photo sphere at the quay's east end (Jul 2024).
Which part is which: each part's side on the row's line, from (123.4,266.9) to (227.2,235.3), measured from the west end;
matched to the houses by their order and their widths (the house with seven windows is the 14 m part, the house of 1937
the 23 m one). East to west:

| part (kk-osm-way-) | along the row | what was seen | what it was |
|---|---|---|---|
| 132889936 | 89-110 | the corner house of 1904: red brick and stone; under scaffolding in 2024 | brick (left as it is) |
| 132889939 | 66-89 | the office house of 1937: red brick, five floors of wide white windows over a grey stone ground floor of shop windows | pale yellow |
| 132889935 | 52-66 | no. 34: red-brown brick, seven wide windows a floor, a dark blue restaurant front | brick guess |
| 132889953 | 44-52 | no. 36: plain grey-cream render, dark frames | cream |
| 132889907 | 36-44 | no. 38: red brick, three windows wide, a white ground floor with a fish restaurant | white all over |
| 132889944 | 27-36 | no. 40: tan yellow brick, four windows, a white ground floor | pale green |
| 132889911 | 16-27 | no. 42: yellow-brown brick, large white windows, a white ground floor with a gateway | salmon pink |

The two houses west of these (132889947, 132889919) are not done: from where the street views stand I could not tell
which of the fronts further west is which part. Not built: the restaurants' awnings and terraces, the names on the fronts.

- The quay wall's face stands 0.40 m out now (0.34): the helper on ship 223 found a pale hairline 0.6 m long on the wall at the
  bend by (176.3,276.3), the game's own coping again. Not seen in a picture after the change: for the next helper to look at.
- No. 38's wall in the model is 18.5 m high: with four floors its windows stood 4.7 m apart. Five floors.

## The two westmost houses of the row (round 61)

Street view at 46 Gammel Strand, Aug 2024, square on. Which is which by the house numbers: the art society's brick house with
the curved gable is no. 48, so the white house east of it is no. 46 and the brick house with a name across it no. 44.

| part (kk-osm-way-) | along the row | what was seen | what it was |
|---|---|---|---|
| 132889947 | 1-16 | no. 44: light red brick, six windows wide, a white ground floor with green doors | cream |
| 132889919 | -12-1 | no. 46: white render, seven windows wide, a white ground floor cut as stone with a tall dark blue gateway | cream |

- The benches and the rim's mooring posts on the lower walk hold a walker (`quayStands`: holes in the walked outline, a
  body's half width wider than what stands there). On a deck the street's solids are not looked at, so he walked into them
  (the helper on ship 224, at (176.5,275.3) and (177.3,277.4)). Where a post stands right across from a bench (the third
  bench) 0.88 m is left for a walker's middle.

