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

## Open

- "Two cars in one" in the northbound lane before the signal (the 54th helper, twice within a minute; the 53rd saw "a
  long white car" here). Not reproduced headless in round 79: three seeds of 300 to 400 s with the player on foot, with
  and without the player's car left at the start, gave one overlap of half a second at the merge. The 55th helper was
  asked to watch for it with the car left at the start.
- The traffic's stop places against the painted stop lines (above).
