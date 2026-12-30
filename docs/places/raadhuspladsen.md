# Rådhuspladsen

The City Hall square. Looked at on 28 Dec 2026, before anything was built (round 56).

## Looked at

| From | What | When |
|---|---|---|
| Street view, the City Hall's steps | The front straight on, the steps, the lamp columns, the door | June 2017 (metro works on the square) |
| Photo sphere, the middle of the square | The front and the roof whole, the paving's bands, the Palace Hotel side | Aug 2017 |
| Street view, H.C. Andersens Boulevard | The west corner, the long side to the boulevard, the trees and racks along it | Sep 2024 |
| Photo sphere by the Dragon Fountain | The fountain in its pool, the front behind it | Oct 2026 (event tents and a stage) |
| Photo sphere, the metro corner | The glass roof lights on the setts | Jan 2021, at night |
| Photo sphere, the grove by the Palace Hotel | Trees on gravel, the Lur Blowers' brick column | July 2018 |
| GeoDanmark orthophoto (spring), 170 m square round (-432, 448) | Every position below | fetched 28 Dec 2026 |
| The city's monument register, the lighting register, the 3D model | Positions and heights | in the pack |

Photos are for the look only. Positions come from the orthophoto, the registers and the model.

## The City Hall's front (north-west, to the square)

- 71 m wide, 24 m to the top of the wall, dark red brick on a grey granite plinth with small square windows.
- Three floors of windows. Ground: round-headed windows in pale frames. Middle: narrow windows in pairs. Top: the large ones, three panes wide and three high, dark frames.
- Battlements along the top with small figures; a slate roof, dark grey (the game had it copper green). Two copper-capped turrets on the roof's ends.
- A bay window with a copper cap on the top floor near each end.
- The door in the middle under a round granite arch. A balcony over it. Over the balcony a gilt figure under a gilt canopy.
- The tower stands back on the Vester Voldgade side, copper spire.

In the model the front wall stands 0.25 to 0.5 m behind the mapped outline, from 0.6 to 71.6 m along it (west corner (-430.4, 511.8) to north corner (-381.1, 456.2)), top at 23.5 m. The door's middle is 36.1 m along.

## The terrace and steps

A terrace paved in red-brown brick lies in front of the whole front, about a metre over the square in the middle (the elevation model: +0.3 at the door, -0.9 at the steps' foot) and level with it at the corners. A low granite balustrade bounds it on a shallow curve: 14.7 m out by the door, about 9 m out at the corners. In the middle the balustrade opens 19.7 m wide between two tall granite lamp columns with copper lanterns (the lighting register has them at (-424.3, 482.6) and (-411.1, 468.0)). Five broad granite steps fan out from the opening in arcs down to the square; their foot is 19.6 m out on the door's axis and they die into the balustrade about 19 m to each side.

In 2017 a bronze bowl with flowers stood in the middle of the steps (the register's "Bronzekumme"). It is not built: by 2026 the fountain has its outer basin back, and the stage hid the steps in the newest picture.

## The Dragon Fountain

The register has it at (-464.7, 433.8); the orthophoto's pool is round, 6.6 m in radius, middle at (-465.3, 434.0). A low wide granite rim with small bronze creatures on blocks round it, pale water, a large bronze basin on a granite foot in the middle, and on its middle the bull and the dragon, about 6.5 m up.

## The square's floor

Pale grey slabs all over with darker zigzag bands across (seen 2017 and 2026). The game has plain slabs with a few grey patches in front of the terrace.

## The metro corner (north-west)

- Three glass roof lights, wedges with metal frames, on dark setts: the pack's footprints osm-way-827602448, -449 and -450.
- A glass lift house at (-476, 378) (osm-relation-21034838) and a small one at (-470, 404) (osm-way-827602443).
- The main stair: an open pit at (-463..-452, 396..407). A second stair at (-511..-501, 421..432) by the boulevard.
- Bicycle racks in rows between the roof lights and the stair. Trees with round seats to the north-west.

The game has the roof lights and lifts as pale boxes with doors and no stairs.

## Round the square

- The Lur Blowers' column: register (-367.7, 443.1), in the tree grove on gravel in front of the Palace Hotel.
- H.C. Andersen: register (-433.4, 521.1), on the boulevard side of the City Hall. The game has him.
- Hot dog stands: the game has two, at (-454.5, 433.3) and (-389.6, 453.5).
- A zebra to Strøget at (-426, 404) and one across the boulevard at (-510, 447).

## Built

Round 56:
- The front's floors and windows as seen (house-colours.json `front`), the roof slate grey.
- On the front: battlements, the two bay windows with copper caps, the door's arch, the balcony, the gilt figure as plain gilt shapes (src/copenhagen/city-hall.js).
- The terrace as a raised deck with its balustrade, the two lamp columns and the five fanned steps. Walked on foot; a car meets it as a kerb. The city's walkers keep off it.
- The Dragon Fountain: pool, rim, basin, and the group as plain bronze shapes (src/copenhagen/raadhuspladsen.js). Solid.
- The metro's three roof lights as wedges of glass in dark frames and its two lift houses as boxes of glass, on the map's outlines (same file). The model's pale huts on those outlines are left out (`hideSquareHouses`). Solid; the city's walkers go round them and the pool.

## Not looked at yet

The City Hall's long sides and back, the tower close up, the garden. The Palace Hotel's side and Vester Voldgade. The north end by Strøget. Vesterbrogade's mouth. The buildings on the boulevard's far side.

## Not built yet

The paving's zigzag bands and the grey patches before the terrace. The metro's two open stairs and the bicycle racks between them. The Lur Blowers' column. The small figures on the battlements, the roof turrets, the flagpole. Sitters on the steps.

## How it is built (round 56)

- `HALL` (city-hall.js) holds the front's frame: the mapped west corner, the direction along the front, the direction out. Everything on the wall and the terrace is placed in metres along and out of that line. The wall's place is the model's: its two halves stand 0.5 and 0.25 m behind the mapped line, which leaves a thin seam 2.7 m north of the door.
- The balustrade's line is a circle's arc: 15.1 m out on the door's axis, radius 110 m. At 9.85 m either side that is 14.66 m out, where the lighting register has its two masts (within 0.4 m). The steps are arcs round a point 12.3 m behind the front: top edge at radius 29, foot at 31.9, five treads. The foot meets the balustrade 19 m from the axis.
- The terrace's level is the highest ground under it plus 6 cm (about +0.4 m). Its floor covers the elevation model's smooth rise. A step is never lower than the ground it dies into.
- As a raised deck (terrain.js `addRaisedDecks`) it is stepped onto where the deck is under 0.45 m over the ground: at the steps' foot only. Elsewhere its edge is 0.8 to 1.2 m up and closed both ways. The balustrade is solid as well, in 3 m pieces, so nobody crosses from the floor to the steps beside the opening.
- The registers' five pieces on the terrace are left out (`hallFurniture`): the two masts, which are the lamp columns, a bin and two more. One lamp the photo detections put in the fountain's pool is left out (`raadhusFurniture`).
- The fountain's group is plain shapes (a body, a head with horns, a curled neck, two wings). It is not a likeness of the bull and the dragon.

## Round 57 (28 Dec 2026): the second pass

Looked at again: street view on the square (June 2017, looking down at the paving), from Vester Voldgade at the Lur Blowers (Apr 2026), the City Hall's side to Vester Voldgade (July 2022), the Strøget end (July 2018).

- **The floor.** Grey granite slabs with pale zigzag stripes side by side all over the square. On the orthophoto the stripes lie 1.05 to 1.15 m apart and run 12 degrees east of north (measured as the strongest wave in two clean patches). `scripts/street-survey.mjs` got a square's own stone (`plaza`): the slab paving inside the ring is turned grey, and where nothing was drawn (the map's hole before the City Hall, 3,700 m2 of grey patches in the game) slab paving is laid, in cells of 1.5 m, also the cells that straddle the old paving's edge. The stripes are a mesh over the ground (raadhuspladsen.js `floorStripes`): 1.1 m apart, a zigzag of 3 m, 0.26 m wide, on the ring, off the terrace and the pool.
- **The Lur Blowers' column** at the register's point: granite steps and foot, a brick shaft 13.2 m, a granite capital, two bronze figures with lurs, about 20 m in all. Solid. The grove round it is still drawn as lawn; in reality gravel under cherry trees.
- **The terrace's edge.** The thirty-fourth helper ran out over the balustrade at two places on ship 219. Cause: the deck's outline reaches the balustrade's outer face, and that outer strip counted as the lowest step, so a walker stepped down onto it and off. Now only what lies within the steps' foot is a step. One who is up on a deck is not held by the street's solids (player-travel.js), so the balustrade and the lamp columns are also the deck's own barrier (`terraceBars`, terrain.js `deckBlocks` asks a deck's `bars`): no step from the floor or from the steps into the balustrade's line.
- Held on ship 219 (the helper, in Chrome): up the steps a step at a time, on the brick at the door, the camera behind; in through the balustrade from the square refused; a car at the steps' foot stopped, no climbing; the fountain's rim solid from two sides, nothing in the pool; no pale huts at the metro, both lift houses solid.
- The City Hall's side to Vester Voldgade has the same three floors as the front. Nothing changed there.

Still not built: the metro's two open stairs, the tower's clock, the flagpole, the roof turrets' copper, sitters on the steps. The Palace Hotel is pale with a green roof in the game; in reality red-brown brick with a tower.

## Round 83 (30 Dec 2026): the third pass

Daniel, 29 Dec: "continue with the areas to make them more nice ... work from maps". Looked at again, looking only:
the aerial view; street views on the square of Aug 2024 (to the City Hall, to the north-east side, to the fountain,
across the north-west part), Apr 2026 (the Vester Voldgade side) and a photo sphere of July 2022 (the boulevard side).

What is there that the game lacked or had wrong (pictures r106/rh-game-*.jpg):

- **The floor's slabs follow the zigzag.** Between two stripes the grey granite slabs are laid as slanted pieces that
  turn with every arm of the zigzag, each slab its own shade. The game drew the city's square 62 cm concrete slabs
  under the stripes, in one flat tone, their joints cut across by every stripe.
- **The Palace Hotel** on the east side is red-brown brick with a dark roof and a tall brick tower. The game had it
  pale with a green roof. The whole north-east side of the square is red-brown brick.
- **Three low granite steps run along the boulevard side** in the north-west part: the square lies higher than the
  strip of setts with the bicycle racks beside the boulevard, and people sit on the steps. The game's ground rises
  there 0.3 m over 10 m with no step (the height model's smooth slope).
- Tall dark lamp posts with wide disc heads stand on the square. Rows of bicycle racks, full, on the Vester Voldgade
  side and the north-west strip.
- The stripes read pale against the slabs with the sun behind the camera and dark against them into the sun.

What ship 251 changes:

- The square's own stone (the tiles' colour .5,.495,.48, painted by scripts/street-survey.mjs `plaza`) is drawn by the
  ground shader as granite slabs in the stripes' own frame: rows between the stripes, joints every 0.75 m that follow
  the zigzag, each slab its own shade (main-ground.js `plazaStone`; the frame is SQUARE.floor.stripes').
- The Palace Hotel (kk-osm-way-638965060, the part with the 66 m tower) in red-brown brick with a dark slate roof
  (house-colours.json). The block behind it (kk-osm-relation-1795947) was not looked at.

Still not built: the three steps along the boulevard side (the ground would have to be stepped: a raised deck like
the terrace), the lamp posts' disc heads, the grove's gravel, the metro's two open stairs, sitters on the steps, the
tower's clock, the flagpole. The other houses of the north-east side were not told apart house by house.

