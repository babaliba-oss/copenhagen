# Tivoli's main entrance (Vesterbrogade)

Daniel, 29 Dec 2026: "continue with the areas to make them more nice ... the main areas". The game has a job that
says "Pick up at Tivoli main gate".

## Round 93 (30 Dec 2026)

Written before any change to src/, public/ or scripts/.

**Looked at (looking only, nothing copied, no positions taken from the pictures):** Google's aerial of the block; a
Google street view of Vesterbrogade (Sep 2021 or so) from 60 m north-east, looking south-west along the front; three
user photo spheres at the entrance itself (by day Sep 2025, by day in rain, by night in winter). Google has no car
picture square in front of the gate: the photo spheres are what shows it.

| In reality | In the data and the game before this round |
|---|---|
| A symmetric front: **wing, low link, gatehouse, low link, wing**. The two wings stand forward and frame a forecourt about 22 m wide and 9 m deep; the links and the gatehouse stand at its back | The mapped outline `osm-way-28463477` ("retail", 416 m2, 67 corners) has exactly this: the south-west wing's front (-676.0,598.2) to (-666.0,591.9), the north-east wing's (-647.0,580.1) to (-638.1,574.5), the middle 8 to 9.6 m behind them; the gate's piece (-654.6,594.9) to (-648.2,590.4), 7.8 m, with a 4.6 m middle between two piers; links 4.7 and 4.0 m long, 3.4 m deep |
| **The gatehouse**: a round arch about 4.5 m wide right through it (the way in), between two piers with attached columns on high plinths; a cornice; over it a curved top following the arch and a shallow dome roof in patterned tiles, a flagpole with the Danish flag on its top, small ball lamps at the corners; rows of light bulbs along the arch and cornices. Warm ochre stone (terracotta, sandstone) with red brick fields. A name in letters on the arch and on the top (not copied), small statues low on the piers (not copied) | The city model's part `kk-osm-way-28463477`: a plain block 6.5 m wide, 4.7 m deep, walls to 9.6 m, a gable to 11.7 m, no arch, no opening, no dome. Pale sand walls, red roofs. **Nobody can walk through: it is a house** |
| **The links**: one storey, about 5.5 m, a brick parapet with a stone band on top, columns; under each a side way in with ticket gates and screens | The model: blocks 5.3 to 6.0 m high, shut |
| **The wings**: two storeys, red brick with ochre stone bands, pilasters and columns; upstairs round-arched windows in threes, a small balcony rail; below large round-arched shop windows with bulbs round them; a cornice; hipped slate roofs, grey. Flags on poles leaning out | The model: walls to 9.2 m, pyramid roofs to 14.5 m, red. The game's own windows: square, as on any house |
| The forecourt: red tiles with a dark pattern. Two (or more) tall round poster columns, each with a wide round canopy and a large bowl of flowers on top; flower baskets on posts | Plain paving; nothing stands there |
| North-east of the entrance: a row of white round-arched glass roofs (a restaurant's conservatories), then Industriens Hus, all glass with a white diamond grid | The model has the row as red barrel roofs (part `kk-osm-way-698100289`); Industriens Hus (`osm-way-25658852`, from the map, not in the 2013 model) is a cream block with rows of square windows |
| The job's point "Tivoli main gate" | (-554.9, 596.7): inside the garden behind Industriens Hus, 95 m east of the gate. The gate's arch is at about (-651.4, 592.7) |

**To do (ship 262):**

1. The gatehouse built as itself (src/copenhagen/tivoli.js): the model's block is cut away, two piers, the arch right
   through with a barrel vault, columns on plinths, cornice, the curved top and dome, a flagpole with a flag, ball
   lamps, bulbs as plain dots. No lettering, no statues (plain niches).
2. **The arch can be walked through**: the mapped outline is split at the arch, so feet pass and the two halves still
   hold; ticket posts stand across the way so a car does not fit.
3. The links: a front of two columns with a dark way in between them, a parapet with a stone band.
4. The wings and links in brick red with stone bands; round-arched windows upstairs if the front's settings can make
   them; grey roofs.
5. The forecourt: two poster columns with canopy and flower bowl (solid, no posters' pictures or lettering).
6. The job's point moved to the gate.
7. Industriens Hus as a glass house (colour and glass settings only).

Not planned this round: the conservatories' glass roofs, the red tiles' pattern, the garden behind the gate.

**Built (ship 262):** points 1 to 7. Changed on the way: the model's two brick shoulders beside its gate block were
left standing (they read as the gate's brick flanks, front and back); no floor of its own in the way (the paving is
drawn under the gate). Seen in pictures before the ship (gtc-out/r116, t2-* and t3-*): from the street, from the
forecourt, through the arch into the garden, from the garden back out, each link, a poster column, from above.

Not right: no name in letters, no figures, a plain dome; the wings' shop windows are the game's arched windows; plain
paving on the forecourt; the barrel roofs next door are red, not glass; Industriens Hus reads as a blue-grey house with
windows, not as glass; the north-east wing's street front shows its windows only as pieces of their surrounds (the
model has that front in several planes); three pale piers of another part before it are stone-coloured now.

