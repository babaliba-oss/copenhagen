# Christiansborg: the palace, Slotspladsen, the riding ground

Daniel, 28 Dec 2026, of the view from Gammel Strand: "you need to make the castle in gammel strand look like a castle... now
it looks like shit". 29 Dec: "continue with the areas to make them more nice ... work from maps ... And the main areas".

Where: Slotsholmen. The palace is one footprint (`osm-way-25992657`, 18,643 m2, box 38,358 to 347,610) and one part of the
city's model (`kk-osm-way-25992657`, 308 m across, 98 m to its tower's top). Its long axis runs along (0.84, -0.54). The main
front looks north-east onto Christiansborg Slotsplads, from (280, 378) to (347, 491); the tower stands in the middle of that
wing at (276.8, 420.7). The riding ground lies south-west of the palace, between two long low wings; Marmorbroen with its two
pavilions closes it at (50, 568).

## Looked at (round 87, 30 Dec 2026; looking only, nothing copied or traced)

- The aerial view over Slotsholmen.
- Street view at Christiansborg Slotsplads 1, Oct 2024, looking west-south-west at the main front.
- Street view on Marmorbroen, Oct 2024, looking north-east through the two pavilions to the tower.
- Street view at Christiansborg Ridebane 16, Aug 2024, looking north at the palace's south-west corner block.
- A look meant for Gammel Strand's quay landed inside a restaurant and was not used. A second did: street view across the
  canal from Gammel Strand, Aug 2024 (the chapel's side to the canal, Thorvaldsens Museum beside it).
- Street view at Christiansborg Slotsplads 9, Oct 2024 (the palace's north-east corner, the chapel's front with four
  columns, the boulders); a visitor's photograph on the square, Oct 2019 (the boulders and the setts close up).
- Street view on Vindebrogade under the chapel's side wall, Jun 2017.
- The game before: seven pictures from the dev build (/home/claude/gtc-out/r110/cb-before-*.jpg).
- The game's own data: the footprint's outline (gtc-tools/footprint.mjs), the model part's own triangles for the tower's
  levels (gtc-tools/towerprofile.mjs), the square's and the riding ground's polygons in the pack.

## What is there, and what the game has

| In reality | In the game before | Ship 255 |
|---|---|---|
| Walls of grey-brown granite in courses. A darker rough ground floor of round-headed windows, a tall floor of round-headed windows over it, a floor of upright windows, a low top floor; pale stone frames | Pale grey render with ten floors of small windows, guessed from the part's height (the tower's): an office block | The palace's walls in the stone's colour with dressed courses (house-colours.json `stone`, a new flag: the wall shader's ashlar, until now only on churches and towers without fronts), a darker ground floor, four floors with the windows seen (`front`) |
| A dark copper roof on the palace | Bright green on every roof | Dark copper (`roof`); one colour for the whole part |
| The tower: the same stone to above the roof, then a dark copper spire in stages, gilt crowns near its point | Wall colour with windows to the point | A copper shell round the model's spire from the shaft's top (55 m) to the point, 0.4 m outside the model's own levels, two gilt bands, three gilt crowns, a ball (`spireShell`) |
| The low wings round the riding ground and Marmorbroen's pavilions are pale (yellow-white render, pale sandstone), two floors | The same grey, as many floors as fit | Seven stretches of the part in pale colours with two floors |
| Slotspladsen is setts | Pale concrete slabs | Setts (`slotspladsSquares`: the square's own polygon by its name) |
| A row of big rounded granite boulders along the square's edge to the street, each about 1.8 m long and 1 m high | Nothing | 49 boulders along the outline's north-east edge, one every 3.2 m, each solid, a gap where the way in for cars crosses the edge (`boulderPlaces`) |
| An equestrian statue on a tall plinth before the gateway | **Nothing drawn.** The monument register has the point (monuments.json "Frederik VII") with a name and no kind, and such a monument is named and placed only. Ship 255's table said "as it is": wrong, found in round 88 | Ship 256: an equestrian statue at the register's point, looking away from the palace (landmarks.js). A stand-in: the scan of Frederik V's statue that Amalienborg has, until this king's own is modelled |
| The riding ground is pale gravel | Three lawns (the map has them as fields) | A gravel sheet over each (`ridingGround`) |
| The palace chapel north of the palace, **the house seen across the canal from Gammel Strand**: smooth pale render, two rows of upright windows along its side to the canal, a strong cornice, a low grey-green dome; a portico of four columns on its front to the square | A blank wall 21 m high with thin dark slits (a church by name: no floors) | Pale render with three rows of upright windows and a cornice (the model's wall is taller than the two rows fill; the third row is small). A `front` seen on a church now gives it floors |
| From afar (over 140 m) | Nine rows of small painted windows on the palace | Four rows, one to a floor (`farStorey`) |
| Thorvaldsens Museum: ochre with a painted frieze | Ochre | Not changed |
| Marmorbroen: marble paving, stone balustrades, carved groups on the pavilions' roofs | Setts, black steel railings, plain roofs | Not changed |

## How it is built

- `public/cities/copenhagen/house-colours.json` `kk-osm-way-25992657`: `wall`, `roof`, `ground: windows` (no shops),
  `stone: true`, `front` (four floors; `storeyWindows` 0 and 1 round-headed, 3 small), seven `stretches` with their own
  `depth` (a wing is covered from its middle line: 11 to 15.5 m either side).
- `stone` (main-parts.js `seenColours` -> `part.stone`; building-batches.js, building-loader.js): the part's shell takes
  the wall shader's dressed stone courses and keeps its fronts. `front.material` is `render` so no bricks are laid by colour.
- `farStorey` (seenColours -> `part.farStorey`; shell-colors.js `shellHeightAttribute`): the far shell's painted rows.
- The chapel: house-colours.json `kk-osm-way-25521086`; its `front` clears the index's `noFacade` (seenColours).
- `src/copenhagen/christiansborg.js`: `SLOTSPLADS`, `RIDEBANE`, `TOWER`; `slotspladsSquares`, `boulderPlaces`,
  `ridingGround`, `spireShell`, `createChristiansborg`. main.js: two statements of their own.

## Open

- The roofs of the low wings are bright green copper in reality; the part has one roof colour and it is the palace's dark one.
- The tower's shaft keeps rows of small windows up to the spire; the real shaft has a few tall openings and a balustrade.
- The gateway in the main front, the balcony over it and the front's middle bay are not built; the corner blocks' taller roofs
  are the model's as they are.
- The chapel's portico of four columns on its front to the square, the half-round window in its side, its wall's height (the
  model's is 21 m: a third row of small windows fills it); Thorvaldsens Museum's painted frieze; Marmorbroen's balustrades,
  paving and the pavilions' carved roofs.
- The gravel is one flat colour without grain.
- This file was written while the palace's data was already being tried in the dev build, not before the first change.
- The riding ground's hedges, its statue's surroundings and the track's line.
- The boulders are plain rounded stones; the real ones are joined by nothing but vary more in size.

## Round 90 (30 Dec 2026): the chapel's portico and the palace's gateway

Written before any change to the game. Daniel, 28 Dec: "you need to make the castle in gammel strand look like a
castle". Ship 255 gave the two houses their walls, floors and roofs; their two entrances were left as the model has
them: boxes with windows.

### Looked at (looking only; nothing copied or traced; the tab is closed)

- A visitor's photo sphere before the chapel's front, Jul 2022 (at 55.67737, 12.58014), three zooms.
- A visitor's photo sphere on Slotspladsen beside the statue, Aug 2016 (at 55.67659, 12.58135), three zooms on the
  palace's middle.
- The game before, with the player at each view: `gtc-out/r113/cb2-before-*.jpg` (six pictures).
- The model's own walls: `gtc-tools/wallfeet.mjs` and `roofpts.mjs` on both parts; the chapel's mapped outline
  (`footprint.mjs`); the ground at both fronts (read in the dev build).

### The chapel's front to the square

| In reality | In the model and the game before |
|---|---|
| A tall plain front of smooth pale render with **no window in it**: a moulded band across it at two thirds of its height, a strong cornice at the top | The front wall is 27.6 m wide and 21 m high ((230.78, 300.13) to (245.45, 323.45), top at 19.0). The game puts five columns of windows in three rows on it and a red door at one end |
| In its middle a temple front standing out from the wall: **four tall Ionic columns** (smooth shafts of brownish sandstone, scroll capitals), an entablature, a low **pediment** with a toothed cornice. The pediment's top is at about four fifths of the front's height | The model has the temple front as a solid block 13.4 m wide and 4.1 m deep (front corners (237.77, 303.52) and (244.94, 314.80)) under a low gable roof: ridge 13.7, eaves 12.1 on one side and 10.2 on the other. Drawn as a box with windows; the gable does not read |
| Behind the columns the wall is set back, pale with level joints. In the middle a tall dark door in a brown stone frame under a flat hood; high over it a **half-round window** with bars like a fan; a **round-headed niche** either side | Nothing |
| A flight of about six steps the width of the temple front, people sitting on it; a low stone block at each end | The block stands on the pavement. The mapped outline has it as part of the house: nobody can step in |
| An old lantern on a dark stand either side of the steps | Two ordinary street lamps on the pavement |

### The palace's middle bay to the square

| In reality | In the model and the game before |
|---|---|
| The ground floor is rough granite of many colours as high as the balcony, with a row of low cellar windows under the round-headed windows | The model's middle block is 7.6 m high (top at y 6.0, the ground at -1.56). Ship 255 gave the palace a ground floor of 5.4 m, so the dark stone stops 2 m under the block's top |
| The **gateway**: a round arch about 3 m wide and 6 m high, dark red-brown doors of wood, a dark grille in the arch's head | The model has the bay: 4.2 m wide, set back between two piers (s 7.11 to 11.30 along the front from (293.20, 398.72), 1.06 m before the wall). The game puts a small door and a window in it |
| Either side of it **a pair of round columns** of buff-pink polished stone on tall plinths, dark capitals; a pilaster at each end of the bay | The model has the two piers the pairs stand before: 2.55 m wide, 2.2 m before the wall (s 4.53 to 7.07 and 11.28 to 13.82). Drawn with an arched window each |
| They carry **a balcony** over the whole middle (three window bays): a stone balustrade, its middle part standing out over the gateway, **six dark urns** on its posts | The block's flat top, nothing on it |
| Over the balcony the middle window between two dark columns under a curved pediment with a carved shield | An ordinary window of the row |
| A small arched door of the same red-brown wood in the bay either side of the columns | An arched window |
| On the square: lanterns with green copper heads on dark posts on stone feet | Two ordinary street lamps |
| The statue: a green bronze rider on a red-brown granite plinth with green bronze panels, on a pale stone foot of two steps; the horse looks about north | Ship 256's stand-in looks north-east, on its own plinth |

### What ship 258 is to build

- The chapel: the front without windows (a stretch of the part with `windows: false`, a new setting); the block cut
  open under 9.5 m the way a covered walk is cut (`arcade-cut.js`: a ceiling, the wall set back, both ends open), its
  mapped outline notched so one can step in; a porch floor 1 m over the pavement with six steps, walked as a raised
  deck; four columns with scroll capitals; the entablature and a pediment of its own over the model's lopsided gable;
  the door, the half-round window and the two niches on the wall behind; the moulded band and the top cornice across
  the front; two lanterns.
- The palace: the ground floor as high as the block (`groundStorey` 7.6); the gateway's arch with its doors in the
  middle bay; two columns before each pier; the balcony's slab, balustrade and urns; the frame of the window over it;
  the two small doors.
- Not this round: the lamps on the square, the statue's plinth and which way it looks, the cellar windows, the carved
  hoods over the first floor's windows.

### What ship 258 built, and what the pictures showed

Built as listed, in `src/copenhagen/christiansborg-fronts.js` and two entries of house-colours.json. Pictures with the
player at each view: `gtc-out/r113/cb2-after2-*.jpg`, `cb2-after3-*.jpg`; sheet ship-258-christiansborg-entrances.jpg.

| | In the picture |
|---|---|
| The chapel from the square | A plain pale front without a window; in its middle four columns with capitals under an entablature with teeth and a pediment; behind them the jointed wall, the dark door in its brown frame, the half-round window with its bars, a niche either side; six steps the width of it; a lantern on a stand either side; the band across the front and the cornice at the top |
| The chapel from the side | The temple front stands out from the wall; its roof and sloping cornice read from the side; the porch is open at its end |
| The palace from the square | The rough dark ground floor reaches the balcony; the gateway in the middle with its arch and red-brown doors, two pinkish columns on plinths either side, the balustrade with six dark urns, five windows over it, the middle one between two dark columns under a curved hood; a small door with a window over it either side |
| Along the palace's front | The ground floor's windows are taller (3.6 m) and fill the dark floor better than at first |

Put right on the way: the first pictures showed the game's own windows standing through the gateway's facings (the
block's walls now take none: a stretch with `windows: false`), no windows at all over the balcony (five built), two
street lamps beside the two lanterns (left out), a dark ceiling under the entablature (a pale one put in), a door
that read as a hole (panels).

**Tested in code, not walked:** the porch as a deck (the floor, six steps of 14 cm, the lowest one stepped onto), the
columns holding a walker out, the chapel's outline notched, the cut itself (tests/christiansborg-fronts.test.mjs).
Nobody has walked up the steps in the game yet.

**The statue on Slotspladsen is solid** since this ship (`statueSolid`): the 57th helper walked through its fence and
plinth on ship 257. Checked in code first: nothing made it solid (landmarks.js only draws it; the monument has no
kind). Tested in code, not walked.

Still open here: the lamps on the square (green lanterns on stone feet), the statue (a stand-in of another king, on
the scan's own plinth and railing, looking north-east where the photograph has it looking about north), the cellar
windows, the carved hoods over the first floor's windows, the balcony's own middle part standing further out than
its sides, the half-round window in the chapel's side, the far shells (they still paint rows of windows on the
chapel's front and show the two blocks plain), the low wings' green roofs, the tower's shaft, Marmorbroen.

### Round 91: the 58th helper walked ship 258, and the porch was shut

The helper's walker climbed the six steps, a step at a time with his feet on the treads, and was then **held on the
top step in all three gaps between the columns** (pics/h58-03, h58-09). And **the car drove up onto the steps**: it
stopped with its nose at the top step (h58-23). Ship 258's report said the porch was tested in code and not walked.
The code test was not the game's case:

- The test notched the chapel's outline as city.pack has it. In the game `collision-trim.json` puts a trimmed
  outline in its place some seconds after the boot (main.js), and that step cuts only the covered walks and the
  shops' rooms out again. The porch was solid again. Asked of the dev build itself: the trimmed outline covered the
  whole porch (`gtc-out/r114/porch-solids3.json`).
- A raised deck stops a car when the car's middle comes onto it, 2.3 m after its nose.

Ship 260: the porch's notch goes with the rooms' notches (main-parts.js `setPlaceNotches`, `roomNotches`), so every
step that notches again takes it; the test now notches the trimmed outline. The porch and its upper steps are one
solid for what is on the street (all but the two lowest treads): the car's nose stops two treads in, a walker steps
onto the lowest tread clear of it and is over the street's solids once up. Asked of the dev build after the boot:
no outline on the porch, the solid from the third tread up, the lowest tread free (`porch-solids4.json`).
**Still not walked in the game.**

The helper also found: the statue solid for walker and car; the gateway's doors and plinths solid; the walking
camera, with the walker in the bay between the plinths and the doors, inside a plinth (small, open); the gap in the
boulders at about (277, 322), a ramped band of setts 5 m wide.

## Round 92 (30 Dec 2026): the lanterns on Slotspladsen

Written before any change. No new looking (a helper has the browser): from the Aug 2016 photograph of round 90.

| In reality | In the data and the game |
|---|---|
| Lanterns stand on the square before the palace: a green copper head with a small crown-like top, on a dark post, on a tall stone foot. Two or three are in the photograph, a few metres before the front, either side of the gateway | The city's lighting register (furniture.json, `src: kk-belysning`) has sixteen lamps of the kind `mast-lamp` inside the square's outline. Twelve of them stand in a row 7 to 8.4 m before the line of the palace's main front, about 19 m apart, from (239.0, 301.0) to (351.3, 474.0): the two either side of the gateway are (299.1, 391.5) and (312.0, 412.5). The game draws all sixteen as its plain graphite mast, 5.6 m, with a small dark lantern |
| | Ten more lamps of the kind `lamp` (the tall street lamp with an arm) are on the outline: two from the register at the street's edge, eight from street-level photo detections (2015 to 2024) at places inside the square. What stands at those eight places was not seen on the photograph: left as they are |

To do: the sixteen register lamps keep being the game's own lamps (they light at night and are drawn by the furniture
layer); each gets a stone foot round its base, solid, and a lantern's frame with a green copper roof and a small top
round the mast's own head. The post stays the game's 5.6 m mast: the real lanterns are lower (about 4.5 m).

Built (ship 261): `SQUARE_LAMPS` and `createSquareLanterns` in src/copenhagen/christiansborg-fronts.js, a mesh of its
own. Seen in pictures before the ship (r92-after-lantern-*): the head reads as a lantern with a green roof against the
palace, the foot as a stone drum with a band. Not right: the real lanterns are lower than the game's 5.6 m mast and
their heads and feet are richer; the eight tall street lamps from photo detections still stand on the square.

