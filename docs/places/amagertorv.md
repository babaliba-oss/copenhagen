# Amagertorv

The square on Strøget with the Stork Fountain at its east end. Daniel, 28 Dec 2026: "I think stroget also needs to be
represented fairly, with accurate shops", "there arent any trees on stroget I think", "the overflowing road again".

## Looked at (round 62, 28 Dec 2026)

- Street view at 8 Strøget, Sep 2024, from the middle of the square: north-west, north-east, east, south and west.
- The game from above over the square, over Strøget west of it (the Church of the Holy Ghost) and over Østergade.

What is there: no trees on the square or in the street. The whole square is granite laid in a pattern, in greys and a
red-grey, round the fountain too. Benches, lamps hung on wires across the street. Houses of four or five floors with shops
in every ground floor.

In the game before: plain pale paving, guessed fronts (most in red brick) with guessed shops, no trees on the square. West of
the square six trees stand along the street before the Church of the Holy Ghost: they are the city's register's and the
churchyard's real ones. I found no road surface on the walking street in the three views from above; which stretch "the
overflowing road" is I do not know.

## The houses (by each part's outline on the square's two rows of fronts)

South side, east to west (fronts at z about 146):

| part (kk-osm-way-) | x | what was seen | what it was |
|---|---|---|---|
| 132889958 | 201-213 | pale pink render, plain | grey |
| 132889963 | 191-201 | painted black, white window frames, a fashion shop | cream |
| 132889931 | 176-191 | pale grey, wide windows, an Irish pub over the whole ground floor | red brick |
| 132889961 | 165-176 | pale grey, four windows wide, a jeans shop | red brick |
| 132889946 | 154-165 | ochre, a shop under a red awning | grey |
| 132889915 | 137-154 | red brick between white pilasters, a white ground floor | cream |

North side, west to east (fronts from (144.7,130.8) to (224.5,112.1)):

| part (kk-osm-way-) | x | what was seen | what it was |
|---|---|---|---|
| 133104501 | 145-158 | a dark grey house with awnings (seen at a slant from 40 m: colour and floors only) | cream |
| 133104519 | 158-175 | the design store's white house, round-headed windows on its top floor | red brick |
| 133104590 | 175-184 | behind a scaffold and a tarpaulin in 2024: not looked at | red brick (left) |
| 133104545 | 184-201 | no. 6, the Dutch Renaissance house of 1616: red brick and sandstone, two curved gables | white |
| 133104510 | 201-224 | a white house with tall narrow dark windows, and a cream one east of it (one part) | grey |

The four houses west of 132889915 on the south side are not looked at.

## Built

- `house-colours.json`: the ten houses above, with their floors, windows, colours and material.
- `scripts/shops.mjs`: seven shops under made-up names and colours, no logos: KLØVEREN (the pub), BLÅ DENIM, KØKKEN & GAVE,
  SILKE on the south side; BOLIG & FORM, BLÅ PORCELÆN, SØLVSMEDEN on the north side.
- `src/copenhagen/amagertorv.js`: the square's granite in a pattern. A pattern of our own, not the artist's: lozenges three
  to a hexagon in three greys, every fourth hexagon's pale one red-grey, cut clean at the square's four edges, its long sides
  half a metre inside the houses' fronts. 4,000 triangles in one mesh, in the granite scan.

Not built: the brick house's two gables and stone bands (the model has its own roof), the pediment over the pilastered house,
the pub's awnings and tables beyond what a bar front sets out, the scaffolded house, benches where the real ones stand.

## Round 67 (29 Dec 2026): the black house and the brick house's west arch

Street view at 16 Strøget (145.7,140), Sep 2024, north and south-south-west.

- The black house (133104501; its front is a wall of the block part kk-157-69): black from the shop floor to the eaves,
  its name in pale letters on a band over the first floor, awnings on the upper windows. Ground floor, west to east: a
  passage (a dark opening the height of the shop floor, glass doors set back in it, a white board beside it), then a
  rainwear shop between polished granite piers, a show window and a door. In the game: an open passage (`kind: 'gate'`,
  `open: true`) and KAPPEN. The house's name is not written on it.
- The pilastered brick house (132889915): three arches with fan-lights in a white ground floor. A sports shoe shop in
  the middle and east arches (LØBESKO, round 64), a house door, a souvenir shop under a black awning in the west arch
  (SMÅ MINDER). The west arch is a wing of the model set back 0.4 to 0.9 m behind the mapped outline and turned 6
  degrees off it.
- Both fronts are given on the model's own wall (`onModel: true` in scripts/shops.mjs).
- Not done: the house door between the two shops in the brick house; the fan-lights over the arches.

## A start (round 76)

"Strøget" is a start of its own: the middle of the walking street at (162,132.95), heading east towards the Stork
Fountain, before BOLIG & FORM (`?start=stroget`; landmarks.js `STREET_STARTS`).
