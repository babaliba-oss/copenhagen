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
| Vertical retaining walls drop from the balustrade to the tracks | A smooth bowl of pale paving slabs | Behind the balustrade the top of the wall, a strip of stone 4.6 m wide, then the wall's face down. What slope the height field still has inside the wall is a stone revetment |
| Tracks on brown-grey ballast, overhead wires | Rails and sleepers lying on pale slabs | Ballast over the whole floor; the tracks and their masts as before |
| The tracks leave under Vesterbrogade at the north-west end and under the station at the south-east end | The mapped tracks stopped half way up the bowl's ends | A wall across each end with a dark arched mouth where a track meets it (two and five), and the street's deck beyond the wall. The tracks' last metres under the deck are not drawn |
| A low signal building of yellow brick with a flat grey roof stands between the tracks, its roof about level with the street | The city model's building, 5.1 m high, with a red box 10 m high standing on it (the rest of its mapped outline) | One low yellow building: the outline's own height and colour are given in house-colours.json |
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
- `src/copenhagen/rail-cutting.js` draws the balustrade, the wall's top and face, the ballast and revetment, the end walls with their
  mouths and the decks. The balustrade's six sides go into the world's solids.
- `src/copenhagen/rails.js` `shownStretch`: a track is drawn up to where a deck begins.
- main.js: no tree inside a rim; main-furniture.js: no mapped furniture inside a rim.

## Why the wall's top is 4.6 m wide

The height field has 3 m cells and the height at a point is read between the four samples round it. For the pavement's edge to be
level, every sample of a cell the rim passes through has to be at the street's level, so the ground stays up for as much as a cell
inside the rim and then drops in a sawtooth along the grid. The strip of stone covers that; the balustrade stands at the rim, where
the ground is level and can be walked.
