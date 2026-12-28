# The Central Station: the railway cutting on its north side

Daniel, 27 Dec 2026: "I was curious to see the central station and it is missing in its entirety, what's wup with that? oh no just
now saw, but the area in front of it looks weird. Also we can make it much nicer."

Where: the open cutting between the station hall and Vesterbrogade, with Reventlowsgade on its west side and the street called
Banegårdspladsen on its east. Its rim in the game: (-768.5, 655.5), (-808.5, 679.5), (-806.5, 690.5), (-776.5, 754.5),
(-726.5, 725.5), (-767.5, 661.5). The tracks lie 6.5 m under the street.

## Looked at

- Daniel's picture from the station's side (the cutting ahead of the car).
- Street view at Banegårdspladsen 2, Apr 2026, and at Vesterbrogade 7, Oct 2024 (the rim from two streets).
- The city's orthophoto of spring 2026 on the game's grid (/home/claude/gtc-out/ortho/hovedbanen-nord-…; looking only).
- The game as it stood: seven pictures from the dev build before, three sets after.
- The game's own data: the ground's kinds at 1 m, the height field, rails.json, the city model's parts.

## What is there, and what the game has

| In reality | In the game before | Now |
|---|---|---|
| A pale stone balustrade about 1.1 m high runs round the whole rim: piers every few metres, short balusters between a base and a rail. Bicycle racks stand along it on the pavement | Nothing on the rim: you walked and drove down onto the tracks | A balustrade all round (81 piers, 814 balusters), solid. The bicycle racks on the pavement stay |
| The streets and pavements round it are level up to the balustrade | The pavement, the cycle track and a lane of the street tilted up to 2.3 m down to the rim (the elevation model spreads the drop over 20 m) | Level: the height field is raised to the street's level round the rim (460 samples) |
| Vertical retaining walls drop from the balustrade to the tracks | A smooth bowl of pale paving slabs | Behind the balustrade the top of the wall, a strip of stone 4.6 m wide, then the wall's face straight down to the floor (round 53; before, what slope the height field had inside the wall was drawn as a stone revetment, and stood as pale pointed peaks along both walls) |
| Tracks on brown-grey ballast, overhead wires | Rails and sleepers lying on pale slabs | One flat floor of ballast (round 53); the tracks lie level on it and run level into the mouths (before, two of them climbed to the end wall's top) |
| The tracks leave under Vesterbrogade at the north-west end and under the station at the south-east end | The mapped tracks stopped half way up the bowl's ends | A wall across each end with a dark arched mouth where a track meets it (two and five), and the street's deck beyond the wall. The tracks' last metres under the deck are not drawn |
| A low signal building of yellow brick with a flat grey roof stands between the tracks, its roof about level with the street | The city model's building, 5.1 m high, with a red box 10 m high standing on it (the rest of its mapped outline) | One low yellow building: the outline's own height and colour are given in house-colours.json. Round 53: a flat grey roof on its taller block (the model has that block's walls and no roof: model-parts.json `gtc-signal-building-roof`) |
| No trees, no bicycles down on the tracks | Three trees and five mapped pieces of street furniture stood in the bowl | Left out |
| Platforms under the station hall, the hall's north front with its arches over the tracks | The tracks end at the south-east wall; the hall stands on level ground | **Not done** |
| The cutting goes on north of Vesterbrogade to Vesterport | Drawn ground at street level there, no cutting | **Not done** |
| Banegårdspladsen itself (the forecourt on the east side by Tivoli): taxis, the entrance, bicycle parking | Streets and paving as mapped | **Not looked at yet** |

## How it is built

- `scripts/rail-cuttings.mjs` (`PLACES`: a seed point down in the cutting). It reads the rim off the drawn ground (the outline of the
  unpainted ground round the seed, simplified to six corners), the floor off the height field, and the ends off rails.json (where the
  mapped tracks stop on the slope). It writes `public/cities/copenhagen/cuttings.json` and **carves terrain.pack**: every sample
  outside the rim within 16 m, and every sample inside that has the rim in one of its four cells, comes up to the street's level read
  15 m further out. Run it after `city:terrain` and `terrain-pits.mjs`; then `lane-ground.mjs --write`. Running it again changes nothing.
- `src/copenhagen/rail-cutting.js` draws the balustrade, the wall's top and face, the floor, the end walls with their mouths and
  the decks. The balustrade's six sides go into the world's solids. Since round 53 the height field's ground is not drawn inside
  the rim at all (`pits`: a convex outline 2.6 m inside the rim, handed to `ground-pits.js` `setCuts`), the floor is one flat
  sheet at the floor's level and the tracks take that level (`level`).
- `src/copenhagen/rails.js` `shownStretch`: a track is drawn up to where a deck begins. Not drawn either: under the wall's top strip,
  and within 6 m outside the rim (`trackHidden`).
- main.js: no tree inside a rim; main-furniture.js: no mapped furniture inside a rim.

## Why the wall's top is 4.6 m wide

The height field has 3 m cells and the height at a point is read between the four samples round it. For the pavement's edge to be
level, every sample of a cell the rim passes through has to be at the street's level, so the ground stays up for as much as a cell
inside the rim and then drops in a sawtooth along the grid. The strip of stone covers that; the balustrade stands at the rim, where
the ground is level and can be walked.

## Round 53 (28 Dec 2026): what the helper saw on the live build, and what the photograph says

The thirtieth helper walked ship 215 on a real GPU. The balustrade held at 17 places, the car was stopped on both sides, nobody
walked in. Three things failed, all from drawing the cutting on the height field:

- **Pale pointed peaks along both side walls.** The height field's floor is 8 to 10 m narrower than the mapped cutting on each side
  (at z 700 its floor runs from x -794 to -752; the rim is at -802 and -743). My ballast was laid on that ground in 1.5 m cells and
  the ground itself (3 m cells) came through it in points. Now the ground is left out inside the rim and the floor is flat.
- **Two tracks climbed to the south-east wall's top.** A stretch cut at a deck's edge took its end height from the ground under the
  deck, which is the street. Tracks inside the rim now lie at the floor's level.
- **A track lay on the pavement outside the east balustrade.** The easternmost mapped tracks run along the rim's outer foot. The
  orthophoto has a ribbed cover 6 to 8 m wide along the east wall (and a narrower one along the west): those tracks are under it.
  Not drawn now: within 6 m outside the rim and under the wall's top strip.
- A grey slab 4 m high leaned over the pavement at the north corner: the model's part `kk-osm-way-1319644670`, a broken scrap of 13
  triangles. The street view at Banegårdspladsen 4 (Sep 2024) has nothing there. Left out (house-colours.json `is:"none"`).
- The signal building's taller block was an open brick box seen from the rim: roof added.

Read off the orthophoto again (positions only), **not built**:

- The south-east end: the deck's edge with its balustrade lies 3 to 4 m inside my rim's south-east side (through about (-776, 751.5)
  and (-734, 725.5)). The game has the balustrade on the rim and the wall 8.5 m inside it, with a strip of deck between that nobody
  can reach. To move it the script has to place the end walls at the rim again and carve the terrain anew.
- The ribbed covers along both side walls are a plain strip of stone here.
- The helper measured Reventlowsgade's pavement 0.23 m lower at the balustrade than in the lane 9 m out. No step is seen.
- The model's parapet tops on the signal building are drawn in the wall's brick.
