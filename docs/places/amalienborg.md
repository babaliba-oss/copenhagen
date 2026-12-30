# Amalienborg: the palace square

Daniel, 29 Dec 2026: "continue with the areas to make them more nice, inspired by what we saw in the other games ... work
from maps to make it better. And the main areas, like we talked."

Where: the eight-sided square at local (1069, -445). Its axes run along (0.94, -0.34) and (0.34, 0.94). Four palaces stand on
its slanted sides, each one footprint and one part of the city's model with its two side pavilions:

| Palace | Footprint | Model part | Box |
|---|---|---|---|
| Christian VII's (west) | `osm-way-106105298` | `kk-osm-way-106105298` | 997,-468 to 1047,-383 |
| Christian VIII's (north) | `osm-way-25524645` | `kk-osm-way-25524645` | 1020,-531 to 1105,-481 |
| Frederik VIII's (east) | `osm-way-106228713` | `kk-osm-way-106228713` | 1118,-508 to 1168,-423 |
| Christian IX's (south) | `osm-way-106105466` | `kk-osm-way-106105466` | 1061,-410 to 1145,-360 |

The colonnade across Amaliegade between the west and the south palace: footprint `osm-way-382352037` (209 m2, box 1043,-393
to 1066,-375), model part `kk-osm-way-382352037`. The statue stands at (1076.2, -438.8) (landmarks.js: a scanned model when it
has loaded). The ground lies at -3 m in the game's heights; the palaces' walls end 16 m over it.

## Looked at (round 88, 30 Dec 2026; looking only, nothing copied or traced)

- The aerial view over the square.
- Four visitors' photographs (there is no street view on the square itself): on the square looking north-east (Aug 2016),
  on Frederiksgade looking east into the square (May 2021), under the colonnade on Amaliegade looking north (Sep 2019), by
  the statue looking west to the Marble Church (Aug 2019).
- The game before: eight pictures from the dev build with the player at each view (/home/claude/gtc-out/r111/am-before-*.jpg).
- The game's own data: footprints and model parts (gtc-tools/housesat.mjs, streethouses.mjs along Frederiksgade and
  Amaliegade), the palaces' and the colonnade's walls in the model (facedump.mjs), the square's surface tile
  (`surfaces/3_-2`: which ground kinds lie where), monuments.json, furniture.json.

## What is there, and what the game has

| In reality | In the game before | Ship 256 |
|---|---|---|
| Four alike palaces of pale grey-beige sandstone: a banded ground floor, a tall main floor of tall windows, a lower floor over it, a middle bay standing forward with columns and a balustrade with carved figures, dark grey-black tiled hipped roofs. No shops anywhere | Beige and grey blocks with five or six floors of small windows guessed from their height, **shop fronts with signs along the ground floor** | The four parts in pale stone with dressed courses, a slightly darker ground floor, three floors with the windows seen, a dark roof, no shops, `farStorey` |
| A colonnade of eight tall columns in two rows across Amaliegade, carrying a closed beam between the two palaces; the street runs through it | **A yellow house three floors high with a wine bar in it, standing across Amaliegade and solid**: nobody could go through (the mapped outline drawn as a house) | The house is left out and not solid; eight columns and a beam stand on its outline, the street open between them |
| The low wings along Frederiksgade and Amaliegade next to the square: plain pale walls, a few small windows, dark roofs | Shop fronts with awnings and signs | The four wings seen: pale render, no shops |
| The whole square is setts in mixed grey and reddish granite, crossed by bands of darker flat stones; no kerbs | Pale concrete slabs. The surface register's bands are there already, as pale granite setts (971 m2 at 7 cm) | The slabs inside the square become Nyhavn's cobbles (`COBBLE_KEY`); the register's bands stay as they are, so the floor keeps two kinds of stone |
| The equestrian statue on a tall pale plinth inside an iron railing; low stone posts with chains round it | The scanned statue on its plinth, a black railing round it | The low stone posts and chains round the railing |
| Tall dark cast-iron lamps with lanterns | 20 mapped mast lamps and 5 lamps, drawn as ordinary street lamps | Not changed |
| Royal guards' red sentry boxes at the palaces | Red boxes stand at two palaces | Not changed |

## Open

- The palaces' middle bays (columns, balcony, the balustrade's figures), their chimneys and the pavilions' own lower roofs are
  the model's as they are; every wall gets the same three floors.
- The lamps are ordinary street lamps.
- The houses further along the four streets still have guessed fronts, some with shops.
- The floor's two stones are the other way round in tone: the real bands are darker than the setts between them.

## Round 91 (30 Dec 2026): the chains hold nobody

The 57th helper walked on ship 257 from outside the ring of posts straight to the statue's fence and out again:
"the walker goes through the chains" (pics/h57-06, h57-07). The car is stopped (by a post). Checked in the code
before any change: `createAmalienborg` makes each of the sixteen posts solid and draws the chains; nothing makes a
chain solid. A chain hangs 0.6 to 0.8 m over the ground between two posts 3.4 m apart: nobody steps through it.

To do: each chain a thin solid between its two posts (the statue's ring is then shut to walkers as it is to cars;
the statue's own fence stays as it is).

