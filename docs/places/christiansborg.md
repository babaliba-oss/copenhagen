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
