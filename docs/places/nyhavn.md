# Nyhavn

Looked at 29 and 30 Dec 2026 (round 82): an online map's aerial view and six street views (one on the sunny quay,
five on the south quay; the last two south-quay views after this file was first written). Looking only: nothing
copied, no names, no lettering, no textures.

## What is there

- The canal runs from Kongens Nytorv's corner to the harbour, about 26 m wide, with a bridge across at mid-length.
- **The sunny (north) quay** is a walking street about 15 m deep, house fronts to water:
  - the floor is rounded grey-brown cobbles from the fronts to the edge, with one band of smooth pale granite slabs,
    about a metre wide, running the quay's length between the terraces and the edge;
  - the edge is a heavy dark beam; bikes lean along it;
  - along the fronts, one unbroken band of café terraces from the head to the bridge: pale awnings fixed to the fronts,
    big square pale parasols, small tables with dark wicker chairs in tight rows, dark planter boxes with green shrubs
    closing each terrace towards the walking band, menu stands;
  - the fronts are narrow old houses of three to five floors in yellow, ochre, orange, red, white and blue, red tile
    roofs with dormers.
- **The ships**: old wooden ships with tall masts and rigging lie against both quays, bow to stern, white and dark
  hulls; hardly any small boats between them above the bridge.
- **The south quay** is a street: houses, a pavement, asphalt with parked cars and a blue cycle marking, then a quay
  strip about 3 m wide of small setts with two smooth granite walking bands and a granite edge; old lanterns on dark
  posts stand along the edge.
- At the head: the big memorial anchor, and the canal tours' ticket huts.

## What the game had (pictures r105/ny-game-*.jpg)

- North quay: the pale pavement slabs of every street, from the fronts to the edge. Empty for its first 127 m from the
  head: the 46 tables (cafes.json, scripts/cafes.py) start at x 878 and run past the bridge. No awnings, no planters.
- Fronts: coloured and narrow, with shop fronts. Good from across the water.
- Ships: 50 moored boats between the head and the bridge, half of them small sail and motor boats, the wooden ships
  spread out with gaps, all 3.4 m off the quay wall.
- South quay: a 3.25 m strip of the pale slabs, a red kerb, asphalt. Modern black lamp posts.
- Measured from the pack (gtc-tools/nyhavn_fronts.py): the north edge runs straight from (760.5,-67.3) to (963,25.5),
  222.75 m; the fronts stand 13 to 16 m behind it; one street's mouth opens at 68 to 77 m from the head, and its
  asphalt comes to 3.75 m from the edge. South edge (748.6,-43.6) to (965,58.4): the road is 3.25 m from the edge.

## What ship 250 changes

1. The north quay's floor is cobbles (the tiles' own paving in another key colour: surface-tiles.js `settPaving`,
   `COBBLE_KEY`), with the smooth granite band 6.2 m from the edge. The south quay's strip is cobbles with two narrow
   smooth bands. A dark timber runs along both edges and the head's wall.
2. Terraces from the head to the bridge: 46 more tables in the file's own two rows (cafes.json, appended), an awning
   on the front behind each column of tables in one of eight cloths, a planter box with three shrubs before each
   column. None in the street's mouth.
3. The moored boats between the head and the bridge are 19 wooden ships, bigger, 0.6 m off the quay walls.

## Open

- Lanterns on dark posts along both edges (the lamps are the city's modern posts).
- Bikes along the north edge. The ships are one model in one paint (the real ones have white hulls too).
- The head's own floor (pale slabs between Kongens Nytorv's setts and the quay's cobbles): not looked at.
- White painted lines cross the cobbles at the street's mouth (road markings from the city's data).
- The south strip's real setts are smaller and greyer than the cobbles drawn; it has one smooth band and a pale kerb.
- The memorial anchor and the ticket huts at the head (two red boxes stand there).
- Wicker chairs, menu stands, heaters, blankets; the terraces' glass wind screens.
- The fronts house by house (colours and dormers against the street view), Nyhavn 9's and 17's corner details.
- The quay past the bridge.
