# Kongens Nytorv

Looked at in round 79 (29 Dec 2026) from the game's own pictures and data (no outside photographs): the junction at
the square's south-west corner, where the start is. Coordinates are the game's metres, x east, z south.

## The start and the junction south of the square

- The pack's landmark "Kongens Nytorv" is the point (599.32, 32.63), heading -0.18. It lies **on a zebra** (the
  zebra spans about z 33.3 to 39.5 across the northbound carriageway), 9 m before the node where three lanes meet
  (15104 at (600.9, 24.6): lanes 15103>15104 from the south, 15863>15104 and 21321>15104 from the west). The one lane
  out, 15104>14980, runs east-north-east along the square's south side.
- Northbound, two painted lanes with arrows lead to a painted stop line at about z 43.4. The traffic's one lane line
  (15657>15102>15103, lane offset 0.35) runs in the right-hand painted lane: (599.4, 46.3) at the stop line's back,
  (597.8, 36.4) on the zebra.
- The signals of the lane graph stand at the lanes' ends (nodes 15103 and 15104), not at the painted line: traffic
  queues at (598, 29), (597, 35), (597, 41), (598, 47), (601, 52). The car at (597, 35) stands on the zebra. Not
  changed in round 79 (a matter of where a lane's signal stops its cars, for every junction).
- Southbound the lane runs at x 587 (14953>14954>14818).
- The Christmas tree stands on the square at (599.3, -3.4), 36 m north of the landmark (round 77).
- A group of four of the square's people stands at about (612, 12).

## What round 79 changed here

- **The car's start**: 14 m back in the same lane, at (599.38, 46.28) heading 0.18, behind the painted stop line,
  facing the square and the tree (`START_SPOTS` in landmarks.js). The landmark itself is not moved: the square's
  people and the tree are placed from it, and the races' ring is there.
- The chase camera takes a bus for a wall (driving-camera.js `withBodies`): the 54th helper's picture at this start was
  the inside of a bus that had stopped a hand behind the car.

## The square itself (round 81, looked at 29 Dec 2026)

Looked at: the game's own pictures from above and from four sides (gtc-out/r104/kn-game-*.jpg), the pack's data
(gtc-tools/squaredata.mjs), and the real square in the aerial view and two street-level views of an online map
(looking only: nothing copied, no picture kept, no position taken from it; every position below is the game's own
data). Read besides: the square was laid anew in 2019 after the metro works with about 900,000 granite setts and 80
lime trees in a double oval.

**What is there**

- The whole square, from the roads' kerbs in to Krinsen, is small grey granite setts. No slabs.
- Krinsen: an oval lawn round the statue, with curved beds and paths in it. A low dark iron railing runs round the
  lawn, and benches stand along it, facing out.
- Between the lawn and the trees the setts carry concentric oval bands of a darker stone, about a metre wide.
- Round that, two oval rows of lime trees, tall and slender, evenly spaced. No trees inside the oval.
- The statue: the king on horseback on a high plinth, four figures seated at its foot.
- On the square besides: a small kiosk of 1913 with a copper roof, a sales stand near the west side, the metro's
  stairs by Strøget's mouth and at the south-west corner, bicycles.

**What the game had (ship 248)**

- The pack's lawn "Krinsen": 25 points, centre (624.6, -57.9), half axes 29.5 and 22.9 m, its long axis turned
  -1.065 rad from x. The statue stands at its centre (landmarks.js `rider`), on a plain block.
- The register's 80 limes (Tilia 'Pallida', 6 m) in the double oval, at 1.4 to 1.8 times the lawn's ellipse: right.
- **15 trees inside the lawn**: oaks, maples, beeches, birches, chestnuts, planes, ashes with no source: the made-up
  trees a lawn gets. They hid the statue.
- **The ground: the same pale 62 cm slabs as every pavement**, from the kerbs to the lawn. No bands.
- No railing, one bench.
- Roads and cycle tracks round the square as mapped; the paving inside them comes from the city's surface tiles,
  not from polygons of the pack (the pack's largest pavement polygon there is the 4,383 m2 ring round the lawn).

**What ship 249 changes**

1. The square's paving is drawn as setts: the ground tiles' slab triangles inside the ring of roads take a key
   colour (surface-tiles.js `settPaving`, the ring in copenhagen/kongens-nytorv.js) and the ground shader lays the
   scanned granite setts there, the same scan the stone carriageways have. The geometry is the tiles' own: kerbs,
   cycle tracks, gravel and islands are untouched.
2. The 15 made-up trees inside Krinsen are not planted (`noKrinsenTrees`).
3. Three bands of darker setts round the lawn, 2.5, 5 and 7.5 m out, a metre wide, inside the inner row of limes
   (which stands 9.4 m out at the oval's sides).
4. A low iron railing round the lawn (solid: one does not walk onto the lawn) and twelve benches along it, facing out.

## Open

- "Two cars in one" in the northbound lane before the signal (the 54th helper, twice within a minute; the 53rd saw "a
  long white car" here). Not reproduced headless in round 79: three seeds of 300 to 400 s with the player on foot, with
  and without the player's car left at the start, gave one overlap of half a second at the merge. The 55th helper was
  asked to watch for it with the car left at the start.
- The traffic's stop places against the painted stop lines (above).
- The statue's plinth and its four figures; the kiosk of 1913; the limes' shape (tall and slender: they are drawn as
  small round trees); the lawn's beds and paths; the metro's stairs; the stand by the west side. Not built in round 81.
