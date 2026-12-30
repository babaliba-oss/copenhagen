# The Central Station: the railway cutting on its north side

Daniel, 27 Dec 2026: "I was curious to see the central station and it is missing in its entirety, what's wup with that? oh no just
now saw, but the area in front of it looks weird. Also we can make it much nicer."

Where: the open cutting between the station hall and Vesterbrogade, with Reventlowsgade on its west side and the street called
Banegårdspladsen on its east. Its rim in the game: (-768.5, 655.5), (-808.5, 679.5), (-806.5, 690.5), (-776.5, 754.5),
(-726.5, 725.5), (-767.5, 661.5). The tracks lie 6.5 m under the street.

## Looked at

- Round 55: street view from the forecourt's east end at local (-718, 731), Apr 2025 (three ways, one close on the pavilion); a
  visitor's photo sphere from the bicycle parking at (-746, 742), Oct 2018. A third look snapped into a restaurant inside the
  station and was not used.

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
| Platforms under the station hall | The tracks end at the south-east wall; the hall stands on level ground | **Not done** |
| The station's north front: red brick, two floors: a tall ground floor of large round-headed windows in white frames, a low floor of small windows over it, steep slate roofs; no shops in it | Thirteen guessed floors of small square windows (its height is the spire's), shop fronts with signs along the ground floor | Round 55: two floors as seen, round-headed windows 2.6 m wide and 5 m high on the ground floor, small ones over them, no shops (house-colours.json `front`) |
| The middle pavilion over the porch: one large half-round window with upright bars in a pale stone arch, a dark display band under it; a small clock on the ridge turret | Rows of guessed windows | Round 55: the window (8.9 m wide), the band and a stone course on a plate of the house's brick (`src/copenhagen/central-station.js`). The band is plain; the turret clock is not drawn |
| The cutting goes on north of Vesterbrogade to Vesterport | Drawn ground at street level there, no cutting | **Not done** |
| The forecourt between the station and the cutting: a road loop with parking bays full of cars, lamp masts with clusters of heads, a small dark green kiosk on the paved island at the loop's east end, bicycle parking on setts along the balustrade | The road loop and its island as mapped, mapped lamps and bicycle racks, no cars, no kiosk | Round 55: the kiosk at (-716.2, 738.6), solid, its name band and poster boards plain. **Not done:** parked cars in the bays (parked.json has none here), the masts' clusters, setts |
| The station's east side on Bernstorffsgade and its west side on Reventlowsgade | The same guessed fronts | The same two floors and windows now; **not looked at in a street view yet** |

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
  and (-734, 725.5)). The game had the balustrade on the rim and the wall 8.5 m inside it, with a strip of deck between that nobody
  could reach. **Built in round 54**, see below.
- The ribbed covers along both side walls are a plain strip of stone here.
- The helper measured Reventlowsgade's pavement 0.23 m lower at the balustrade than in the lane 9 m out. No step is seen.
- The model's parapet tops on the signal building are drawn in the wall's brick.

## Round 54 (28 Dec 2026): the ends

- `PLACES[0].edges`: the rim is cut back to the line read off the orthophoto at the south-east end. The rim's south-east corners are
  now (-777.5, 752.4) and (-728.6, 722.2). The terrain was carved again for the new rim (29 samples up to the street; terrain-pits
  fills nothing; lane-ground.json unchanged).
- `endsOf`: an end wall stands under its side of the rim, 0.45 m in (under the balustrade). With the floor drawn flat the height
  field no longer decides where a train has room, so the search inward for 4.4 m of clearance is gone. Where the map stops a track
  short of the rim (the north-west end, 1.5 m in) the wall stands 0.3 m short of that track end instead and a narrow deck lies
  beyond it (`lid` on the wall, 1.8 m wide here; before, 6 m). cuttings.json has no top-level `lids` any more.
- A track the map stops is carried on 15 m to find where it meets the wall: five mouths south-east, two north-west, as before.
- rail-cutting.js: no top strip along an end side; the ground is left out up to 0.1 m outside the end wall's face (`pitRing`), so
  no ground stands out over the mouths; `innerRing` is what lies inside the walls (tracks are drawn up to the end wall).
- What the cut-back rim leaves outside the balustrade was bare unpainted ground, dark, 2 to 4 m wide, and the drawn ground had left
  a dark wedge at the east corner before (the thirtieth helper's "dark teal triangle"). `aprons` in cuttings.json: the piece cut
  off, grown by 2.2 m, drawn as one pale band of paving on the ground. I first drew it as 1 m cells; that left a sawtooth of dark
  triangles along the slabs' slanted edge.
- Trees and mapped furniture between the old and the new rim are back (bicycle racks and a tree on the forecourt's edge): they stand
  on the forecourt in reality.

What the thirty-first helper saw on ship 216 (real GPU), fixed in the same round:

- **An opening 1.5 m wide between the side walls and the south-east end wall, at both corners** (pale ground and the water plane
  behind it). The side walls' pieces whose middle lay under a deck were left out. The side walls now run from end wall to end wall
  always; a test holds a wall within half a metre of every corner of what lies inside the walls.
- **The signal building's taller block still an open brick box from the balustrade.** The roof was there, 0.7 m under the walls'
  tops: the game lifts a surveyed house whose walls' feet lie more than 0.9 m under the ground, and the height field under this
  one stood at 4.96 m under the street where the drawn floor is 5.79 (the elevation model's bumps under houses, and the game's own
  shaping). The house rose 0.7 m, with a dark gap under its walls; the added roof stayed. `levelCuttings` (rail-cutting.js, called
  in main.js before the cutting is drawn and before any tile loads) makes the height field inside the rim the floor's, a cell in
  from the rim. Seen after: a dark roof just under the parapet with the car 100 m off and near, walls down into the floor.
- No hole in the paving outside the balustrade anywhere (the whole rim walked), flat floor, no peaks, tracks level, no track on the
  pavement, no slab: all held on the real GPU.

Still open here: the forecourt itself, the hall's north front, the platforms, the cutting north of Vesterbrogade, the ribbed covers;
the lowest guessed windows of the small signal building sit half in the floor.

## Round 55 (28 Dec 2026): the north front and the forecourt

- The station's two model parts (`kk-osm-way-91260821`, 50 m to the spire's top, and `kk--649-839`) took their fronts from their
  height: thirteen and seven floors, shops on the ground floor. house-colours.json now has a `front` for a house that was looked
  at: `storeys`, `groundStorey`, `windows`, `storeyWindows` (0 the ground floor), laid over the guess (`seenOver`,
  facade-data.js). A guessed front drew the first floor's windows on the ground floor; with `storeyWindows[0]` given it draws those.
- The pavilion's wall was found with rays in the dev build: through (-733.94, 771.21), along (0.853, -0.521), 18 m wide between its
  corner turrets, from 9.5 to 19.3 m. The plate stands 0.3 m out (the guessed windows' sills reach 0.2 m; the turrets 0.33 m).
- The thirty-second helper on ship 217 (real GPU): the south-east end, its paving band, all corners seen, mouths, the signal
  building's roof and its walls' feet all hold.

## Round 56 (28 Dec 2026): from the thirty-third helper's walk of ship 218

- Held on a real GPU, car near and far: the round-headed windows, the small windows over them, no shop fronts, the pavilion's half-round window and band, the kiosk solid from two sides.
- The porch roof under the pavilion was dark slate with the car within 70 m and paler grey with the car 180 m off. The model gives the station's two parts two roof colours (#5b6064 and #4b4f55). Both now carry one, `roof` #4b4f55 in house-colours.json, so the roofs are alike whichever part draws them. Not confirmed on a real GPU yet.
- Not looked at from near: two pale boards on the station's east wall, seen from (-681, 678).

## Round 86 (30 Dec 2026): the forecourt's floor, cars and bicycles, and the bus roof on Bernstorffsgade

Daniel, 27 Dec: "Central Station front"; 29 Dec: "continue with the areas to make them more nice ... work from maps".

Looked at (looking only, nothing copied or traced): the aerial view over the station; a street view from the forecourt's east
end looking south-west (Sep 2024); a street view on Bernstorffsgade beside the station's east side looking north-west (Sep 2024);
one that landed in the east porch's arcade (Jul 2017, the arcade only). The game before: seven pictures of the forecourt and
three of Bernstorffsgade from the dev build (/home/claude/gtc-out/r109). The game's own data: the forecourt drawn as a letter
map in the front's frame (gtc-tools/forecourtmap.mjs), the island inside the loop (forecourtisland.mjs), the mapped racks,
lamps and parked cars, the footprints on Bernstorffsgade (housesat.mjs).

The frame used here: t along the station's north front from the pavilion's middle, east is plus (along 0.853, -0.521);
s out of the station, minus toward the cutting. The wings' wall stands at s 6.5, the porch reaches s -8, the loop's two legs lie at
s -10 to -16 and s -24 to -28, the island between them is 5 to 6 m deep from t -22 to 24, the balustrade is at s -36.4 from t -28 to 30.

| In reality | In the game before | Ship 254 |
|---|---|---|
| The pavements and islands of the forecourt are small granite setts | Pale concrete slabs, the same as any pavement | Setts: the forecourt between the wings' wall and the balustrade is a sett square (`FORECOURT_SQUARES`, the key Kongens Nytorv has) |
| The middle of the loop is a car park, full | A bare island, two parked cars in the whole forecourt | 14 parked cars in a row across the island (`forecourtCars`, added to the parked cars: they can be pushed and taken like any other) |
| Bicycles stand in long rows along the balustrade and under the wings' windows | Two short groups of mapped racks | 25 racks in rows along the balustrade and along both wings (`forecourtFurniture`: the game's own racks, so bicycles stand in them; five places are left free where a mapped row crosses the east wing's) |
| A tall bare flagpole near the balustrade's east end | Nothing | A flagpole (plain shapes) |
| On Bernstorffsgade, in the middle of the street beside the station: the bus stops' long roof on posts, open underneath | A solid block of red brick 72 m long and 3.2 m high across the middle of the street (the mapped roof drawn as a house) | The block is left out (`hideBusRoof`); a thin roof on 13 posts stands in its place, open underneath, four benches under it (`createForecourt`) |
| The station's east side: the same round-headed windows, a porch on Bernstorffsgade, bicycles along the wall | The windows are there since round 55; mapped racks along the wall | Looked at, left as it is |

Open after this round: the lamp masts with clusters of round heads (the mapped lamps are ordinary street lamps); the round island with
bicycles at the loop's east end; taxis waiting on Bernstorffsgade; the east porch's arcade; marked bays for the cars; the platforms
under the hall and the cutting north of Vesterbrogade (as before).
