# The Marble Church (Frederiks Kirke) and Frederiksgade

Daniel, 29 Dec 2026: "continue with the areas to make them more nice ... the main areas". The church closes the
axis from Amalienborg's square; two of the game's jobs and a race go to it ("look for the green dome").

## Round 94 (30 Dec 2026)

Written before any change to src/, public/ or scripts/.

**Looked at (looking only, nothing copied):** two user photo spheres on Frederiksgade east of the church (one from
the crossing with Bredgade, Aug 2024), looking at the front. Google has no car picture at the front itself.

| In reality | In the data and the game before this round |
|---|---|
| A round church: a rotunda, a drum with twelve tall round-arched windows, a large copper-green dome, a lantern with a small gilded dome and a cross | The city model's part `kk-osm-way-25524833` (8,536 triangles, 70 m) has all of it, measured: the rotunda's wall 22 to 23 m from the middle (852.2, -554.2), the drum 18 m from it from 18.5 to 33.5 m over the ground with twelve arched niches (at 25.5 degrees and every 30 from there; the church's axis is at 25.5), the dome from 33.5 to 52 m, the lantern and spire to 70 m. The ground is at -2.5 |
| The dome is copper green from the drum's cornice up, with ribs, a row of round windows in gilded frames and gilded bands | The game paints the dome's steep lower third in the wall's pale stone (a part's steep faces are walls) and only its top in green: it reads as a stone drum with a green cap. No ribs, no round windows, no gold |
| **The front towards Amalienborg**: a temple front 18.7 m wide: four tall columns between two corner piers on a few steps, a recessed porch with doors behind them, an entablature with a gilded inscription (not copied), a pediment, figures on the roof's edge (not copied) | The model has the block (front (883.3,-549.8) to (875.3,-532.9), eaves 16.3 m over the ground, gable to 20 m) as a flat wall; the game put three narrow windows on it. No columns, no steps, no doors |
| Pale grey marble below, lighter limestone above | One pale stone tone, as it is |
| Bronze figures on plinths round the church | None (not built: figures are not copied) |

**To do (ship 263), src/copenhagen/marmorkirken.js:**

1. The dome's skin: a copper-green surface of revolution a hand outside the model's dome from the drum's cornice to
   the lantern's foot, twelve ribs, twelve round windows in gilded rims, a gilded band at its foot and at the
   lantern's foot; a gilded ball and a plain cross on the spire.
2. The drum's twelve niches get dark glass.
3. The temple front built before the model's flat wall: steps (walked as a raised deck), two corner piers, four
   columns, entablature, pediment, three dark doors on the wall behind. No lettering, no figures.
4. No ordinary windows on the church (house-colours.json).

Not planned this round: the rotunda's lower wall (niches, pilasters), the balustrades and their figures, the lantern's
columns, the houses round the square, the figures on plinths.

**Built (ship 263):** points 1 to 4. Changed on the way: the drum's bays are not niches but recessed curved panels
18.38 m from the middle with piers of 18.9 m between them (measured by rays); the glass stands 7 cm before them.
Seen in pictures before the ship (gtc-out/r117, m1-* and m2-*, m3-*): from Bredgade's crossing, from above, the dome
and the drum close, the front, the columns and steps close, along Frederiksgade.

Not right: no inscription, no figures, plain columns, no garlands on the dome, no columns on the lantern, the
rotunda's lower wall as the model has it; the front stands 3.4 m before the real line. **Not walked in the game.**

