# The Round Tower, Regensen and the paving between them

Daniel, 27 Dec 2026: "in front of the roundtower in that building there's a passage, and a hotdog stand should be there".

Where: Købmagergade between Krystalgade and Store Kannikestræde. The tower's middle is at (-13, -152); Regensen's front on
Købmagergade runs from (-47.7, -153.2) to (-12.7, -135.8).

## Looked at

- A visitor's panorama of Oct 2023, standing between the tower's door and Regensen (five ways round).
- Street view at Købmagergade 52, Jun 2016 (the hot dog wagon and the church's side door).
- Street view at Krystalgade 2, Sep 2024 (Regensen's corner on Krystalgade and the little square by the tower).
- The city's orthophoto of spring 2026, on the game's grid (/home/claude/gtc-out/ortho/rundetaarn-…, positions only).
- The game as it stood: six pictures from the dev build before, eight after.

## What is there, and what the game has

| In reality | In the game before | Now |
|---|---|---|
| Regensen's whole Købmagergade front stands on nine round arches of red brick over the pavement: piers with granite feet, white plastered vaults, a plain brick wall set back on a grey plinth, a floor of yellow brick | A flat brick wall to the ground with windows in it | A covered walk 38 m long and 3.2 m deep: ten piers of the house's own brick on granite feet, nine round arches, a white ceiling, a plain wall set back, a floor of yellow brick. You walk through it; the piers are solid |
| The walk opens to Krystalgade through two arches with a stone column between them, and to Store Kannikestræde through one | (no walk) | **Not built.** Both ends are walls. The house's side walls leave its corners at a slant, which the cut for an open end does not take yet |
| A hot dog wagon on the paving before the church's gable, south-east of the tower, its counter to the street | None | The sixth stand at (7, -136.5), counter to Købmagergade |
| Trinitatis Church: dark red brick under a long roof of red tiles, tall arched windows | A copper-green roof; rows of flat house windows on its walls | Red tiles; the house windows gone, the tall arched ones stay |
| The tower: yellow and red brick in bands, small arched windows in pairs up its side, a stone doorway with a carved surround on Købmagergade, the gilded rebus high on the wall | A plain dark red cylinder with no window or door | **Not done** |
| The little square north-west of the tower: three trees in round grates, five rough granite blocks to sit on, a bronze sculpture, bicycles along the church wall | Trees and bare paving | **Not done** (the trees are there) |
| The street: dark grey granite setts laid in a pattern from wall to wall, no kerbs | Pale slabs | **Not done** |
| Regensen's upper floors: white-framed windows with small panes, iron wall anchors, a stone tablet, gables on the roof | The model's shape with guessed windows in stone frames | Left as it is |
| Monuments in the city's register near by: Tycho Brahe (-5.7, -146.6), Wessel og Ewald (11.4, -148.3), Vandkunst (-27.1, -158.9), Claudi Rosset (27.4, -182) | None drawn | **Not done** |

## How it is built

- `scripts/shops.mjs` `ARCADES`: the row "Regensen on Købmagergade", `look:'brick'`, with `model`: the line of the city model's own wall.
  The mapped outline is not parallel to that wall (0.18 m off at one end, 0.90 m at the other), and a front snapped to the outline found
  only 13 m of wall. The script writes the model part's wall colour into shops.json as `wall`.
- `src/copenhagen/shops.js`: a walk with `look:'brick'` gets piers and arches in that colour with the walls' own brick grain
  (facade-grain.js), granite feet, a plinth along the wall set back, a white ceiling and no lamps (`SHOP.brick`).
- `src/facade-renderer.js` `plainBacks`: the wall set back takes none of the house's guessed ground-floor windows or doors.
- `src/copenhagen/street-food.js`: the stand. Its place satisfies the stands' test (open paving 3 m round, 2.4 m or more from a
  footway line, furniture and trees).
- `public/cities/copenhagen/house-colours.json`: the church's roof.

## Seen wrong on the way

- The model's block `kk--10--156` lies over the church and the tower and takes the church's colours. Its guessed front put rows of flat
  house windows and shop bays on the church's walls beside the tall arched ones. house-colours.json now marks it `windows:false`; seen
  gone from the square and from the church's east end.
- A check picture of a wall needs the car near: houses are built in detail round the car, and 370 m off the wall stood uncut.

## After the helper's walk on ship 214 (28 Dec 2026)

Works on a real GPU: the nine arches walked in and out, ten solid piers, no unseen wall, no hole or flicker; the hot dog stand solid and
clear; no house windows on the church from the square.

- At the walk's south-east end the camera goes into the brick (the whole screen is brick faces). **Not fixed.**
- Pressed against the end wall the player could hardly turn: fixed for every wall (a walker's body no longer turns with him).
- The church's roof shows dark grey on the start-screen map. **Not looked into.**
