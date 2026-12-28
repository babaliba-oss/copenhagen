# Højbro Plads

Daniel, 28 Dec 2026 (screenshots): "also the statue in gammel strand, cmon bro... looks like shit" (Absalon on a plain grey
block); "in there there's not a frisor, but a 7eleven" (the corner house at the square's south-east end).

## Looked at

- Street view at 28 Gammel Strand, Apr 2026 (the square's south-west corner, north toward the statue and west along the quay).
- Street view from south of the statue, Oct 2024 (the pedestal from 6 m, looking up).
- Street view at 20 Fortunstræde, Sep 2024 (the south-east corner: the corner house, Ved Stranden, the roundabout, the bridge).
- Street view from the bridge's north-west corner, Aug 2024 (the quay, the palace chapel, the palace).
- A visitor's photo sphere at the statue, Sep 2018 (the square all round; the metro's building site then).
- The city's register of monuments: Absalon at (249.2, 226.6). The game's own map of the square.

## What is there, and what the game had

- **Absalon** (Vilhelm Bissen, 1902): a rider in verdigris-green bronze on a pacing horse, one foreleg lifted, cloak behind, the
  right arm out with an axe; he looks south, to the palace. The pedestal is about 5 m tall and narrow: a wide stepped foot
  of rough granite (people sit on it), a granite block, then a shaft of dark red brick with a bronze plate on its front, a
  patterned granite band and a granite cornice. The game: a grey box 2.2 by 4 m and 3.6 m tall with a capsule horse.
- The square: setts all over with bands of flat stone; a row of trees down either side of its northern half; the roundabout at
  its south end with a round kerbed island; bicycles in rows by the bridge. The game: pale slabs, trees on the west side.
- **The corner house at the south-east end** (Højbro Plads / Fortunstræde / Ved Stranden): pale salmon render with tall fluted
  pilasters through the upper floors. In its ground floor on the corner a convenience shop of a chain, striped band over
  windows full of posters. The game: pale pink brick, the guessed bays' sign FRISØR.
- The bridge (Højbro): a pale balustrade of pierced panels between piers, green cast-iron lamp standards. Not looked at closely.

## How it is built

- `src/copenhagen/hojbro-plads.js`: Absalon on his pedestal at the register's point (the rider in landmarks.js is no longer
  set there), solid as the pedestal's foot.
- `scripts/shops.mjs`: the corner shop as a convenience kiosk under a made-up name and colours (no chain's band, no logo).
- `house-colours.json`: the corner house in pale salmon render.

Open: the square's setts and stone bands; the pilasters on the corner house; the bridge's balustrade and lamps; the round
island's black drum; the bicycles by the bridge; "Moving the World" (register, 255.0, 224.8) not looked at.

## What was built, and the second look (28 Dec 2026)

- **Absalon**: `src/copenhagen/hojbro-plads.js`. The pedestal in six courses (two steps of rough granite, a granite block, a
  shaft of dark red brick with granite at its corners and a bronze plate on each end, a band, a cornice), five metres. The old
  rider on a grey box (`landmarks.js`) is gone.
- **The Stork Fountain** on Amagertorv, at the register's point: a nine-sided granite basin with a broad coping on a low step,
  a bronze foot with frogs, a slender stem, three storks taking wing, a wide bowl with reeds, water off the bowl's rim. The
  cabin the toilets' register put on the square is not drawn: they lie under the ground.
- **The corner shop.** First try: the shop's door in the side wall and the cut corner left blank. Daniel: "that bricked off
  corner should be the entrance to the store. I told you to check maps. Make it 1:1". Street view of Sep 2024 again, from three
  headings: the door is in the cut corner, wide, two wooden leaves folded back, a striped band over it; one window of the shop
  on the square's side, then souvenir shops (racks of postcards and flags, a round red sign with a white cross); three tall
  windows of the shop along Fortunstræde. Built so: the door's front on the cut corner, two fronts of windows only (`windows`
  in `scripts/shops.mjs`: a front with no doorway), the souvenir shop next on the square. Made-up names, no logos.
  The house is pale render (`house-colours.json`); its terracotta pilasters and the balcony over the door are not built.
- **Statues from real shapes.** Daniel: "the statues is good, but make them more realistic pls... not like this playdough
  stuff". `src/statue-cast.js` casts a statue from the game's own models: a character of the crowd put in a pose and given one
  colour, the 1760 coach horse stood with a foreleg lifted. Absalon is that horse, the king of the crowd astride it without
  his crown, a pointed helmet with a nose guard, the reins in his left hand, the axe held out in his right, a cloak over the
  horse's quarters (`castAbsalon`). The storks are shaped from rounded skins and spread wings, no longer balls and boxes. The
  models load once the game is ready; until then, and if they fail, the plain shapes stand.

Open: the house's pilasters and balcony; the other shops up the square's east side; the rest of the square's statues and the
equestrian statue on Kongens Nytorv could be cast the same way.

## Round 59

- The Stork Fountain's water is a thin veil off the bowl's rim with a ring of foam, and its step stands on the highest ground
  round it (the helper on ship 222: nine rods read as a cage, the step showed on one side only).
- The fronts round the square have glass that mirrors the sky and curtains behind the panes (`docs/COPENHAGEN.md`, round 59).
- Open, seen by the helper: the corner house reads grey in the shade (a salmon render turns to brick in the wall shader: it
  needs a way to say "render" for a house); two parked cars stand slanted on the square's setts.

## The east side's houses, one by one (round 60, 28 Dec 2026)

Looked at in street view from three spots on the square's east carriageway (at no. 7, no. 15 and no. 21, all Oct 2024),
looking at each front square on and along the row. Which model part is which house: each part's outline from the pack, its
side on the row's line (from (253.7,144) to (276.5,236)). Written into `house-colours.json`, each with its floors counted,
its windows' number, its colours, and what it is made of. North to south:

| part (kk-osm-way-) | front, z | what was seen | what it was |
|---|---|---|---|
| 132681573 | 141-147 | narrow white house, two windows wide, a coffee bar below | white, guessed floors |
| 132681577 | 147-156 | dark red brick, Dutch Renaissance, sandstone round paired windows, a tall grey ground floor with a round-headed opening | brick guess |
| 132681574 | 156-164 | no. 7: plain white, four windows in near-black frames, a tall glazed ground floor | cream guess |
| 132681578 | 164-175 | no. 9-11, the bank: blue-grey render on two tall floors over a pink-beige ground floor of round-headed windows | grey guess, four floors |
| (Store Kirkestræde) | 175-184 | | |
| 132681344 | 184-200 | no. 13-15: white on three floors, six windows wide, a pale pink high ground floor over a half basement | pale guess |
| 132681341 | 200-208 | no. 17: pale blue-grey, four windows wide, a souvenir shop below | cream guess |
| 132681345 | 208-219 | no. 19: pale grey on three floors, a sand ground floor of four round-headed windows | red brick, a guessed sandwich shop |
| 132681350 | 219-235 | no. 21: pale grey between seven terracotta pilasters, six windows, a salmon ground floor under low arches | salmon all over, five floors, a guessed hairdresser |

New for this, in the front builder:

- A looked-at front can now say the colour of its lower floors (`wallLower`, `lowerStoreys`), of its surrounds, cornice and
  plinth, its `material`, and `pilasters` (`facade-data.js` `seenOver`).
- **Pilasters** (`facade-renderer.js`): a flat fluted shaft either side of every window, from the given floor to under the
  frieze, with a foot and a head. No. 21 has its seven.
- **Render stays render.** The wall shader lays bricks by colour, so a salmon ground floor and terracotta pilasters were pink
  brick. A front with `material: "render"` marks its walls (a fifth in the attribute that marks glass) and the shader keeps
  them plaster whatever the colour.
- No. 21's ground floor has no guessed shops any more (`ground: "windows"`): the hairdresser Daniel pointed at ("in there
  there's not a frisor") was a guess beside the built corner shop.

Not built: no. 5's gable and its sandstone bands, the bank's stone balconies and pediments, the names in letters on no. 13-15
and no. 19 (lettering is not copied), the small iron balconies on no. 7, the basement shops of no. 13-19, the dormers.
The model's walls are lower than the real houses in places (no. 13-15's eaves stand 12.5 m over the ground), so its floors are
low. The west side (the big red house of 1904 and its neighbour) is not looked at yet.

## The west side and the corner of Amagertorv (round 61, 28 Dec 2026)

Street view at 28 Gammel Strand (the square's south-west corner) and at 8 Højbro Plads (both Apr 2026); a visitor's photo
sphere by the Stork Fountain (Jul 2015) for the corner of Amagertorv. All three parts of the west side stood in red brick.

| part (kk-osm-way-) | front, z | what was seen |
|---|---|---|
| 132889936 | 201-235, and 21 m on the quay | the house of 1904: red brick between tall sandstone piers, stone round the windows, a low granite ground floor with small windows, a carved stone doorway |
| 132889956 | 189-201 | white render, four windows wide, a pale grey ground floor cut as stone with four large windows |
| 132889925 | 167-189 | ochre yellow render, dark green frames, a salmon ground floor. The part is 22 m and also holds the white house on tall round arches north of it: the whole part is yellow now, which is wrong for its north half |
| 36918351 | the north-east corner | the corner house of 1896: pale grey-beige stone, wide windows in dark frames, six floors where the guess had nine rows of small windows; a glazed ground floor |

The 1904 house's quay front is in pieces in the model (another volume stands against it), and the corner house's west front
is in slivers. What that took:

- Tried and taken back: laying the windows along each run of real wall wherever a wall has a gap. Over three tiles it left
  more walls bare than it filled (26 houses with fewer windows, 13 with more).
- Kept: the bays are laid over the whole wall as before, and a stretch of real wall that then got no window gets bays of its
  own (`facade-renderer.js` `upperStorey`). Over the same three tiles: 31 houses with more windows, none with fewer, 1.6 %
  more triangles in the fronts.
- A strip of wall too narrow for a window wears the lower floors' cladding too (the granite stood in panels with red brick
  between), and the cladding laps a corner by 2 cm (`LOWER_LAP`: a thin dark line down no. 21's cut corner, the helper on
  ship 224).
- A pilaster stands only beside a bay that takes a window.
- The 1904 house has narrower bays (2.8 m) than the real ones (about 3.3 m), and the corner house of 1896 narrower windows
  than its real ones: at their real width its west front took one window a floor.

Not built: the 1904 house's doorway and the ornament under its windows, the arcade of the white house in part 132889925,
the corner house's bay windows, copper spires (the model has plain points) and awnings.
- No. 17 has its souvenir shop (`scripts/shops.mjs`, a branch of the made-up DANSKE MINDER under a pale awning): the helper on
  ship 224 found four plain windows where this note said a shop.


## The way across the north end (round 63, 28 Dec 2026)

Daniel: "the overflowing road again". The city's ground draws a cycle track from the east carriageway at (243,139)
across the square to Læderstræde's mouth at (224,160), and its registers have kerbs and white lines along it: it stood
as a two-lane asphalt road with kerbs on the square. Street view at 5 and 11 Højbro Plads, Oct 2024: granite setts all
over, flush, a row of black bollards, a hot dog wagon, bicycles; no asphalt, no kerb, no painted line. Now the square's
own slab paving, level with it (`scripts/street-survey.mjs`, the `square` correction; `kerb-edges.mjs` run again, the
kerbs along it gone). Setts were tried first and stood kerbed: to the kerb script setts are carriageway.
NOT DONE: the whole square is setts in the street view and slabs in the game.

## The square's floor (round 64, 28 Dec 2026)

Street view at 5 and 11 Højbro Plads, Oct 2024: granite setts everywhere, the carriageway and the ground under the
trees alike, low kerbs along the carriageway, bicycles in racks on the setts. In the game: one mesh in the setts scan
from front to front (`src/copenhagen/hojbro-floor.js`), from Østergade's mouth and the Stork Fountain's granite down to
the quay street's kerb. NOT DONE: the bands of larger stones across the square, the tree pits' gratings.

