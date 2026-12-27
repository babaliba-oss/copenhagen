# Israels Plads (the square south of Torvehallerne)

"also work on israel plads, this is not how it looks like irl. It has a football court, some concrete steps, the
benches go in a circle around the trees, etc. Pls check" (Daniel, 27 Dec 2026).

## What was looked at

- From above: GeoDanmark Ortofoto (forår), two crops fetched by the repo's own workflow on 27 Dec 2026, centred on
  (-515,-352) and (-455,-320). Positions below are read from these, to about 1.5 m.
- From the ground, for looking only: street views from Rømersgade (Jan 2021), Vendersgade (Apr 2026) and a visitor's
  panorama in the square and one on Linnésgade (Jul 2018).
- The architects' own description (Cobe, Sweco): a granite floor lifted 25 cm off the ground, folded up at two opposite
  corners into sitting stairs; round holes with a tree and a round bench in each; rounded sunken areas for ball games
  and play; a ball cage; a small skating bowl; a creek with giant stepping stones that runs to the park.

## What is there

| Thing | Where (game x,z) | What it is |
| --- | --- | --- |
| Ball court | the map's pitch `osm-way-370486632`, middle (-461,-328), about 38 by 33 m | pale court with white lines for basketball and football, two hoops on posts, two small goals |
| Dark ring round the court | egg shape, 52 by 62 m, widest to the north-east | dark rubber, dipping gently to the court; people sit on it |
| Ball cage | on the court's edge, an oval 46 by 43 m | slim grey steel bars standing close together, about 3 m high, open in places |
| Skating bowl | the map's pitch `osm-way-370486630`, middle (-499,-307), 17 by 19 m | pale concrete dish with a rim and a round island in the middle |
| Trees | twelve on the square, each where the map has a tree | each in a round hole about 4.5 m across with brown gravel, a low round bench of wooden slats on its rim |
| West fold | tip (-512,-354), crest to (-526,-290), street corner (-548,-303) | the floor rises from Rømersgade's edge to a crest, about 2.6 m over the floor at its south end (the elevation model's ridge: 5.4 m against the floor's 3.0), and comes down to the square in wide sitting steps that fan out from the tip. A rust-coloured steel edge along the street, a railing on the high end, the car park's ramp going in under it from Ahlefeldtsgade. The west stair house stands on it |
| East fold | tip (-427,-343), crest to (-424,-368), street corner (-409,-360) | the same, mirrored and lower (the elevation model's ridge is 1.2 m over the floor after smoothing): the plane rises from Linnésgade, five wide sitting steps face west, people sit on them in the sun |
| Stair houses | the map's four small `parking` buildings | dark steel and glass boxes over the stairs to the car park |
| Creek and stepping stones | the map's water `osm-way-1075550980`: a thin triangle from the west fold's tip (-512,-353) to 6.5 m wide at (-518..-512,-266), then down the bank into the park | a shallow sheet of water along the foot of the west steps, running to the park and down to the lake; round concrete stepping stones of different heights along its east edge |
| Ramp | the round building at (-478,-272) and the ring round it | the car park's spiral ramp under a round lid, a low wall round it |
| Floor | all of it | pale granite slabs about 2.4 m square with darker bands every sixth row |

## What the game had

A flat paved square with the court as a round lawn, four register goals standing in the grass, the register's benches
in ones and twos beside the trees' places, the stair houses as white huts. No steps, no cage, no bowl.

## Built

`src/copenhagen/israels-plads.js`, and the section "Israels Plads" in docs/COPENHAGEN.md: the court with its lines,
baskets and cage, the bowl, twelve round benches, the two folds as walked decks with sitting steps, the creek as a
sheet of water with stepping stones, the four stair houses in glass.

Seen on the live build since (the robot's helper, ship 208, 27 Dec 2026) and changed:

- Black patches on the court from every side, in another pattern each time: the dark ring lay under the whole court,
  a centimetre below it, each sheet cut into its own triangles. The ring now has the court as a hole.
- The west fold's edge along Rømersgade stood 0.8 to 1.2 m over the pavement with no rail (the street lies lower than
  the square's floor). A fold's edge has its rail wherever it stands half a metre or more over the ground beside it,
  along the street too. In reality that side is the wall of the car park's ramp, glass with a steel rail on top.

## Not built

- The dark ring's dip to the court: the ring is flat here.
- The car park's ramp under the west fold: a dark mouth in the fold's end wall stands for it.
- The folds' full height: the west one is 2.2 m here against about 2.6 m, so that no car has headroom under it.
- The round thing by the creek's end at (-511,-278), about 9 by 5 m: not made out.
- The spiral ramp at the south is drawn as the map has it.
- Darker bands in the floor every sixth row of slabs.
