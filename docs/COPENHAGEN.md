# Copenhagen (and Copenhagen 1760)

This fork's site opens on Copenhagen. Press **Y** in the game (or the ⌛ button) to switch between today and
1760 at the same spot.

## Rebuilding the data

The public Overpass servers were unreliable, so OpenStreetMap comes from a local extract
(BBBike: `https://download.bbbike.org/osm/bbbike/Copenhagen/Copenhagen.osm.pbf`).

Today:

```sh
python3 scripts/pbf-to-overpass.py Copenhagen.osm.pbf copenhagen   # raw cache in data/raw/cities/copenhagen
node scripts/city-build.mjs copenhagen                               # move .env.local aside to skip Mapillary here
python3 scripts/kk-buildings.py bymodel3dkobenhavnbygningerdxf.zip copenhagen   # municipal LOD2 buildings, split into houses (see below)
python3 scripts/kk-collision.py copenhagen        # footprints for the model's own houses (no OSM footprint): kk-footprints.json,
                                                  # added to the collision set at load, so the car stops at them
node scripts/terrain-pits.mjs copenhagen --write  # after city:terrain: small closed pits (car-park ramps, sunken yards) filled level;
                                                  # road-walls.mjs after it (walls that now reach the ground)
node scripts/terrain-lanes.mjs copenhagen --write # twice, after terrain-pits: streets that lean sideways benched level across;
                                                  # then terrain-pits.mjs once more (should fill nothing) and road-walls.mjs
node scripts/lane-ground.mjs copenhagen --write   # after anything that changes terrain.pack, the water polygons or the lanes
                                                  # (terrain-pits, terrain-lanes, water-fixes, bike-lines) and after any change
                                                  # to terrain.js raiseDryHollows or levelBanks: what the streets get back
                                                  # after the game has shaped the ground at load (lane-ground.json, review
                                                  # round 3 below). A test fails while the list is not the script's own
node scripts/road-walls.mjs copenhagen            # after kk-collision and collision-trim: the model's walls standing on
                                                  # the roads as solid strips (road-walls.json); traffic routes round them
node scripts/surface-dissolve.mjs copenhagen      # street surfaces layered by road class, trimmed at the water; cycle
                                                  # tracks tagged on roads (cycleway=track) drawn beside them, with a
                                                  # painted bicycle every 40 m (cycle-marks.json)
node scripts/mapillary-features.mjs copenhagen                       # needs MAPILLARY_TOKEN in .env.local
rm -rf data/raw/cities/copenhagen/kk-street-backup
python3 scripts/kk-street.py <kk data dir> copenhagen                # lamps, wires, trees, racks, bollards
python3 scripts/kk-trees.py <kk data dir>/wfs copenhagen            # the current tree register (k101 trae_basis) in place of the
                                                    # street-tree export's trees; then fill-greenery and, once built, kk-kerbs onwards
python3 scripts/add-starts.py copenhagen
python3 scripts/prune-mobility.py copenhagen        # keep the main road/footpath network (no one stuck on islands)
python3 scripts/traffic-counts.py <kk data dir>/trafiktaelling copenhagen   # after prune-mobility: the city's traffic counts
                                                    # (Trafiktal) as a weight per road edge, so busy streets get the cars
python3 scripts/traffic-rules.py <kk data dir>/wfs copenhagen   # after traffic-counts: the city's one-way streets, signalled
                                                    # junctions and speed limits (KK WFS k101 layers ensrettede_gader,
                                                    # trafiksignal_oversigt, trafikhastigheder, hastighedszoner as GeoJSON)
python3 scripts/fill-greenery.py copenhagen
node scripts/movia-stops.mjs <kk data dir>/wfs copenhagen     # bus stop names and poles from Movia's register (k101
                                                    # stoppesteder_movia), over the OSM stops city-build.mjs wrote
python3 scripts/kk-shelters.py <kk data dir>/wfs copenhagen   # the city's bus shelters (KK WFS k101 afa_byudstyr, Læskærm)
python3 scripts/kk-water-toilets.py <kk data dir>/wfs copenhagen   # drinking posts and public toilets (k101 dp_vandinstallationer_p,
                                                    # toilet_puma_agg_tmf_kk); then furniture-ground and indoor-items again
python3 scripts/parked-cars.py copenhagen <kk data dir>/wfs   # after the buildings and shelters: tested against the drawn 3D
                                                    # roofs; cars only on the city's kerbside parking (k101 p_pladser)
node scripts/parked-lanes.mjs copenhagen            # drops parked cars in a traffic lane or overlapping, turns each to face the way of its lane
python3 scripts/boats.py copenhagen
node scripts/tour-route.mjs copenhagen --write        # after boats.py: every leg of the tour boats' loop led round the land, on the water
python3 scripts/havnebus.py copenhagen                   # harbour bus route (after boats.py)
python3 scripts/rails.py Copenhagen.osm.pbf copenhagen
python3 scripts/cafes.py copenhagen
python3 scripts/anchors.py copenhagen
python3 scripts/district-styles.py copenhagen
python3 scripts/save-years.py <kk data dir>/save.json copenhagen   # period window styles (today only)
python3 scripts/nyhavn-facades.py && node scripts/facades.mjs copenhagen
```

1760 (built from today's raw cache):

```sh
python3 scripts/era-1760.py <kk data dir>/save.json
node scripts/city-build.mjs copenhagen-1760
python3 scripts/kk-buildings.py bymodel3dkobenhavnbygningerdxf.zip copenhagen-1760 --era 1760
node scripts/surface-dissolve.mjs copenhagen-1760
python3 scripts/add-starts.py copenhagen-1760
python3 scripts/prune-mobility.py copenhagen-1760
python3 scripts/fill-greenery.py copenhagen-1760
python3 scripts/boats.py copenhagen-1760 --era
python3 scripts/anchors.py copenhagen-1760          # also restores era.json (windmills)
python3 scripts/lanterns-1760.py
python3 scripts/district-styles.py copenhagen-1760
python3 scripts/market-1760.py
python3 scripts/landmark-colours.py                       # both eras, after the building indexes
node scripts/building-duplicates.mjs copenhagen && node scripts/building-duplicates.mjs copenhagen-1760   # stray copies only:
echo '[]' > public/cities/copenhagen/insets.json && echo '{}' > public/cities/copenhagen/recolour.json             # the clean split shares no walls
echo '[]' > public/cities/copenhagen-1760/insets.json && echo '{}' > public/cities/copenhagen-1760/recolour.json
node scripts/building-sweep.mjs copenhagen-1760 --hide     # 1760: shells you see straight through join duplicates.json
python3 scripts/fit-colliders.py copenhagen && python3 scripts/fit-colliders.py copenhagen-1760   # last: footprints = the houses you see
node scripts/shed-colliders.mjs copenhagen-1760 --write   # after fit-colliders: the small drawn sheds, booths and pillars it leaves without one
python3 scripts/era-1760-years.py --again               # after shed-colliders: houses BBR dates to 1760 or earlier in, anachronisms out (below)
python3 scripts/surface-fill.py copenhagen [<kk data dir>/wfs]   # after fit-colliders, and again after any surface-dissolve.mjs:
                                                    # paving for the unmapped strips between the streets and the houses (below)
python3 scripts/kk-surfaces.py <kk data dir>/wfs copenhagen   # after surface-fill: the city's natural stone as setts and its gravel
                                                    # paths as gravel (k101 dp_belaegninger), cut out of roads, houses, water
python3 scripts/kk-markings.py <kk data dir>/wfs copenhagen  # after kk-surfaces, and again after any surface-dissolve.mjs: the city's
                                                    # road markings (k101 afmaerkning_total) painted on the drawn roads and
                                                    # cycle tracks; road-markings.json turns the generated dashes/zebras off there
node scripts/quay-shores.mjs copenhagen             # after anything that redraws the ground by the water (surface-fill,
                                                    # kk-surfaces, kk-kerbs) or changes the water: which banks are quays by the
                                                    # paving drawn behind them (quay-shores.json, 2026-12-23 below)
node scripts/furniture-ground.mjs copenhagen        # after surface-fill and mapillary-features: flags the furniture with no
                                                    # surface under it, set down onto the bare ground or lawn (main.js)
                                                    # and what stands in the drawn carriageway (rd). Mirrors the game's moves
                                                    # (placeBenches, placeBoxes, bringAshore): run it again when those change
node scripts/indoor-items.mjs copenhagen            # after furniture-ground, kk-collision and collision-trim: drops furniture
                                                    # inside the model's drawn houses, lists such trees (indoor-trees.json)
node scripts/furniture-ground.mjs copenhagen-1760   # the 1760 lanterns likewise
python3 scripts/kk-demolished.py --again copenhagen  # last, today only: model houses demolished since 2013 out (below);
python3 scripts/building-trim.py copenhagen           # then the stray roof sheets of the houses named in it (below);
python3 scripts/building-annexes.py copenhagen        # small pieces built onto a house take its colours (annexes.json), low boxes with no
                                                    # collision join duplicates.json (2026-12-23, below); before road-walls and indoor-items
node scripts/building-floaters.mjs copenhagen --write  # after building-annexes and any terrain step: the model's own loose pieces
                                                    # hanging in the air (a roof triangle, a box over the railway cutting) join
                                                    # duplicates.json and lose their collision footprint (review round 4 below)
node scripts/building-slivers.mjs copenhagen --write   # after building-floaters: the model's own pieces made of thin tall slabs
                                                    # (a stair modelled step by step, loose needles) likewise (review round 11 below)
node scripts/road-walls.mjs copenhagen && node scripts/indoor-items.mjs copenhagen && python3 scripts/surface-fill.py copenhagen
python3 scripts/kk-kerbs.py <kk data dir>/wfs copenhagen     # last, today only, and again after any surface-dissolve.mjs: the
                                                    # carriageways out to the city's kerb lines (k101 vejkant, below); then
                                                    # everything that reads the road's width, in this order:
python3 scripts/kerb-fit.py <kk data dir>/wfs copenhagen     # the carriageways cut back where they run on past a kerb (below)
node scripts/stone-strips.mjs copenhagen --write      # after kerb-fit and anything that rewrites the 6.8 cm strips: asphalt-coloured
                                                    # strips that show in a street of setts take the stone's colour (review round 12 below)
node scripts/pedestrian-streets.mjs copenhagen --write # after the surface steps and kk-signs.py: car lanes in a pedestrian street (paved, a sign post E49/E50 at it), traffic keeps off
node scripts/building-pieces.mjs copenhagen --write # after save-years.py and landmark-colours.py: model-only parts that are a piece of a named building take its colours
node scripts/unmodelled-buildings.mjs copenhagen --write # after the building steps: the parts outside the city's 3D model (Frederiksberg) and a height for those OpenStreetMap gives none
node scripts/lawn-holes.mjs copenhagen --write         # landcover.json: lawns the surface map leaves out
node scripts/kerb-join.mjs copenhagen                 # OFF (review round 20): would write the pieces that make the kerb rows one line (kerb-joins.json); not with --write until each kind is looked at
node scripts/station-structures.mjs copenhagen --write # station roofs, pavilions, stair heads and towers (stations.json); the lawns mapped for Nørreport's planted roofs become paving
node scripts/shops.mjs copenhagen --write            # shops looked up in the street, under made-up names, set on the 3D model's wall (shops.json)
node scripts/signal-posts.mjs copenhagen --write     # after the ground steps and traffic-rules.py: one signal post for each way into a signalled junction (signal-posts.json)
node scripts/street-survey.mjs copenhagen --write     # streets set right from the orthophoto (street-survey.json, ground tiles): a cycle track painted, paving that is carriageway, kerb points not laid and rows laid instead, bicycles painted. Then bike-lines.py for the edges beside it
node scripts/unpainted-roads.mjs copenhagen --write   # asphalt carriageways the ground has as paving (a car lane on slab paving): painted; before kerb-pads and kerb-level
node scripts/kerb-pads.mjs copenhagen --write         # last of the ground steps, until it turns 0: asphalt behind a kerb row becomes paving (triangles that run on past the row are parted along it), a kerbed pad gets an island; setts stay
node scripts/kerb-level.mjs copenhagen --write        # after every ground step, kerb-pads included: kerb rows cut to where the ground changes across them (kerb-level.json)
node --max-old-space-size=3200 scripts/kerb-edges.mjs copenhagen --write   # last: the kerbs the game lays, read off the ground itself (kerb-edges.json); after anything that changes the ground tiles, the lanes or street-survey.json
python3 scripts/water-fixes.py copenhagen           # straight quay edges where the water outline zig-zags (Nyhavn's canal head)
node scripts/road-walls.mjs copenhagen
python3 scripts/kk-shelters.py <kk data dir>/wfs copenhagen && python3 scripts/kk-water-toilets.py <kk data dir>/wfs copenhagen
python3 scripts/kk-signs.py <kk data dir>/wfs copenhagen   # the city's road signs (k101 skilte_total, below)
python3 scripts/parked-cars.py copenhagen <kk data dir>/wfs <frb dir> && node scripts/parked-lanes.mjs copenhagen   # <frb dir>: Frederiksberg's parking strips too
python3 scripts/kk-roadworks.py <kk data dir>/wfs copenhagen   # the current roadworks (k101 trafikmelding, below): rebuild for fresh dates
python3 scripts/kk-playgrounds.py <kk data dir>/wfs copenhagen   # play equipment (k101 dp_lege_aktivitetselementer_p, below)
python3 scripts/frb-furniture.py <frb dir> copenhagen   # Frederiksberg's bins, parking machines, toilets, drinking posts and
                                                    # playgrounds (below); after the kk-*.py furniture
python3 scripts/surface-fill.py copenhagen <kk data dir>/wfs && python3 scripts/kk-surfaces.py <kk data dir>/wfs copenhagen
                                                    # with the wfs dir: the street areas (vejflade) paved facade to facade and
                                                    # the carriageway's holes filled as road (below)
python3 scripts/cycle-tidy.py <kk data dir>/wfs copenhagen && python3 scripts/surface-fill.py copenhagen <kk data dir>/wfs
                                                    # the cycle tracks as one layer from the city's track edges (below);
                                                    # the fill again paves what that drops
python3 scripts/kk-markings.py <kk data dir>/wfs copenhagen
python3 scripts/kk-islands.py <kk data dir>/wfs copenhagen  # the traffic islands, over the carriageway (after the markings: it takes the paint off them)
                                                    # pieces under 4 m2 are left out. After it: kerb-rows, bike-lines, furniture-ground,
                                                    # indoor-items and kerb-walks (walkers may stand on an island)
python3 scripts/kerb-rows.py <kk data dir>/wfs copenhagen   # last of the ground steps: the kerbstones' rows (city.pack kerbs, below)
python3 scripts/bike-lines.py copenhagen            # after anything that redraws the tracks or the carriageway: where the cyclists
                                                    # ride on each street (mobility.json bikeLine, bikeKerb; below)
node scripts/furniture-off-tracks.mjs copenhagen     # what stands in a cycle track moves to clear ground beside it (below)
node scripts/furniture-ground.mjs copenhagen && node scripts/indoor-items.mjs copenhagen   # after the islands: what stands on one is not in the road
python3 scripts/bin-spacing.py copenhagen           # one Mapillary bin per 8 m on each side of a street (below)
node scripts/shelter-walks.mjs copenhagen --fix && node scripts/kerb-walks.mjs copenhagen   # footways round the bus shelters, then the walkers' cut
                                                    # (after bike-lines.py: it keeps off the riding lines) and the wide walks (walkWide)
```

Walkers and bus shelters: a shelter is solid, and a footway mapped through one left walkers standing against it until
they were recycled (footways ran through the boxes of 18 of the 125 shelters, within a walker's 1.15 m reach of 29).
`scripts/shelter-walks.mjs copenhagen --fix` moves those footways in mobility.json round the shelter's box: behind it
where both ways are as long, 1.15 m clear where the paving has room, else 0.9, 0.6, 0.45 or 0.3 m, on pavement 0.2 m
off the kerb, 0.6 m off the houses and clear of other solid furniture (27 footways and one junction moved; 9 shelters
on narrow paving are passed closer than 0.9 m, the one at 620,101 at 0.3 m, where walkers with a wide step aside stop
a moment first). Two shelters stand across the only paving (-38,-1022 beside a bench, -2029,1530 on a 2 m path):
`kerb-walks.mjs` ends the walkers' footway 0.6 m short of them, so walkers turn there. Without `--fix` (and with a
margin: `node scripts/shelter-walks.mjs copenhagen 0.3`) it only lists what still crosses and exits 1 if anything does.
Run it again after kk-shelters.py or a new mobility.json; a second run changes nothing.

Most of today's pavements are not mapped as areas (OpenStreetMap draws them as lines or not at all), so the rendered
ground stopped at the carriageway's edge. Beside it lay the bare terrain, half a metre below street level
(terrain-mesh.js): a sunken grey-green strip with a dark trench at the foot of the houses, and the ground under each
building (its mapped outline at 8.5 cm, surfaceChunks) as a pale line beyond it, at the base of every Nyhavn facade in the
trailer's first shot. Walkers on it stood in the air. scripts/surface-fill.py paves whatever lies within 5 m of a road and
is covered by no surface, building or water: 3.4 km², appended to the surface chunks at 4.5 cm (the ground shader's
pavement band, under the mapped pavement; its outline thinned to 4 cm, reaching that far under its neighbours, 3.2 km²
since the carriageways reach the kerbs). It drops its own earlier fill first, so it can be rerun. 1760 keeps its
cobbles and the bare-ground pavements (main.js); `--dry` reports what it would add (0.12 km² there).

### Carriageways as wide as the street (scripts/kk-kerbs.py)

The carriageways are OpenStreetMap centrelines buffered by a width per road class (6.5 m for a residential street), a
median 1.7 m narrower than the street between its kerbs: the parking lane lay on the pavement, so most of the city's
kerbside parking had no room (no cars on Istedgade, Ryesgade or Nørrebrogade) and its edge lines were cut off at the
drawn kerb. `kk-kerbs.py` takes GeoDanmark's road edges (Københavns Kommune's WFS layer `k101:vejkant`, vejtype
`Kørevej` for the carriageway's kerb, `Cykelsti langs vej` for a cycle track's outer edge; GeoJSON, EPSG:4326, as the
other k101 layers, `vejkant.json` in `<kk data dir>/wfs`) and sweeps each kerb line within 4.5 m outside a carriageway onto
it, sampled every metre; a kerb whose way onto the road crosses another kerb (the back of a pavement, the next street) is
not used. The strips stay 1.5 m off the houses (OpenStreetMap, the model's own footprints and GeoDanmark's buildings,
`bygning_kk.json`), 3.8 m where a cycle track runs beside the road, off the water and the traffic islands, and a metre
clear of the street trees (the trees in a parking lane stand in beds of their own). Roads drawn wider than their kerbs
are left as they are, and Frederiksberg has no such data. The cycle tracks are then drawn from the new kerb out to their
own edge (or, without one, 2.3 m wide beside a widened road), and the part of the old track left beyond is paved over.
Street furniture on the new carriageway moves out past the kerb (and past a cycle track), the painted bicycles onto the
track. city.pack carries the strips as roads (`kk-kerb-*`) and the pavements cut back to the new kerb (their uncut
originals in `cities/copenhagen/kerb-pavement.json`, so a rerun starts from them); the surface chunks carry the strips
at 6.8 cm, the tracks at 5.2 cm and the paved-over track at 5.3 cm, all dropped first on a rerun. The traffic lanes
(mobility.json) keep their offsets from the centreline. 2026-11: 586,000 m² more carriageway in 16,700 strips (median
width against the kerbs -1.7 m -> +0.2 m), 273,000 m² of cycle track from the kerb out (58,000 m² of the old one paved
over), 5,200 furniture items moved out of the road and 630 dropped; parked cars 3,025 -> 13,235, the city's road-marking
paint kept 67,500 -> 74,500 m².

### Carriageways cut back to the kerb (scripts/kerb-fit.py)

kk-kerbs.py only widens. Where an OpenStreetMap carriageway lies off the real street its far side ran on over the
kerb (asphalt across corners and round Marmorkirken, on Vesterbrogade and Nørrebrogade) and the widening strips
stopped in odd blobs beside it. `kerb-fit.py` takes GeoDanmark's carriageway kerbs (vejkant, Kørevej) a metre at a
time: the road side is the side nearer the traffic's centrelines (mobility.json), and the band beyond it reaches out
(1-5 m) as far as the way back from it to its nearest centreline still crosses a kerb, so a kerb with traffic on both
sides cuts nothing. What of the band the drawn carriageway covers, less a strip round each lane (lane offset + 1.2 m),
is cut: city.pack's road polygons lose it (originals in `cities/copenhagen/kerb-fit.json`) and it becomes pavement there
(`kerb-fit-*`). Parked cars standing in it are set aside (kept in the side file). 2026-11-24: 220,600 m² in 8,744
pieces, 4,006 road polygons cut, 664 parked cars set aside.

In the surface chunks the cut was first drawn over the road at 7.7 cm. That was 317,000 triangles of pure overdraw,
and on a wide pavement (Kongens Nytorv's east side, Bredgade) it was a pale strip along the road with bare ground
between it and the houses: surface-fill.py measured its 5 m from the narrowed road. Since 2026-12-15 the road triangles
themselves are cut: those the cut reaches (7 cm, and kk-kerbs.py's strips at 6.8 cm) are replaced, chunk by chunk and
colour by colour, by what is left of them, 0.05 mm above their layer so a rerun finds them (the originals are kept in
`cities/copenhagen/kerb-fit-surfaces.npz`). Between a kerb and a cycle track's outer edge the cut is drawn as cycle
track (5.2 cm + 0.05 mm). Nothing is drawn over the road; surface-fill.py paves the ground the cut leaves bare, in one
piece with the pavement beside it. `kerb-fit.py --undo copenhagen` puts everything back (kk-kerbs.py runs it before it
redraws its strips). 41,400 road triangles became 102,600; the surface chunks hold 1.96 M triangles against 2.03 M.

surface-fill.py with the wfs dir (2026-12-15) reads two more of the city's layers. `vejflade.json` (k101 vejflade, the
street areas facade to facade, 5,150 of them without the paths and the streets only laid out on paper): all of a
street's area that nothing else covers is paved, however far from the carriageway, less the mapped lawns and clipped to
the map's extent. And `vejkant.json` again: the fill is split along the kerb lines, and a piece that lies on the
traffic's side of the kerbs (a lane within 4.5 m with no kerb between, or on the centreline's side of its nearest kerb,
or with a kerb following on its far side) is carriageway: drawn as road at 6.8 cm less 0.05 mm, not as paving. Before
that the gaps between road polygons were pale slabs in the asphalt (the mouth of Nyhavn's first side street, the whole
of Jarmers Plads). 348 ha paved, 40 ha of carriageway filled; furniture on bare ground 9,017 -> 4,782 items.
Not a strip along the house fronts, though (`along_houses`, same day): where a narrow street has no kerb mapped on one
side, the strip between the carriageway and the wall passed for carriageway and the asphalt ran up to the houses (the
south side of Lille Kongensgade for 130 m). A piece with 60% of its area within 3 m of a house is pavement: 351 ha
paved, 36.5 ha of carriageway. Whole pieces: cutting them 1.5 m from the walls was tried first and added 50,000
triangles. A rerun also counted the paint (kk-markings.py, 9.5 cm) as cover and left holes in the fill under every
zebra on it, 49,000 more triangles each time: the paint is no longer cover, and kk-markings.py must follow every
surface-fill.py (tests/kk-markings.test.mjs fails on paint over pavement otherwise). 1.95 M surface triangles.

### The cycle tracks as one layer (scripts/cycle-tidy.py)

2026-12-16. The tracks were drawn three times over: surface-dissolve.mjs's 2.2 m strip beside every road tagged
cycleway=track (5 cm, off a carriageway as wide as its road class), kk-kerbs.py's track from the new kerb (5.2 cm, with
paving at 5.3 cm over the old strip where it knew better) and kerb-fit.py's (the carriageway it cuts away, where a track
edge lies beyond the kerb). Side by side they read as broken pavement: two strips with a sliver of paving between them
(Gothersgade), track on the island between a separated track and the road (the west side of Kongens Nytorv), a strip
left inside the carriageway between a road and its widening, loose pieces in junction mouths (Holmens Kanal, Jarmers
Plads) and on wide pavements. 5,400 visible pieces of track inside the map, 2,650 of them under 15 m long.

`cycle-tidy.py` takes the track from the city's own lines (k101 vejkant again): every track edge (`Cykelsti langs vej`),
sampled each metre, looks 4.5 m to both sides. Another track edge there is the track's other side (a track set apart
from the road has two edges); failing that the carriageway's kerb (`Kørevej`) is. The band between is the track: 33 ha.
Of what was drawn before, it drops what lies within 3 m of a band and the far edge of a second strip beside one; what
lies in a traffic lane, or has carriageway nearly all round it (70% of its edge) once cut along the kerbs; and the
pieces under 20 m that those cuts leave or that the kerb scripts made. 12 ha in all, 19 ha stay as drawn. Only where
surface-fill.py repaves the ground (5 m round a road, the street areas), so nothing is left bare: bridges over water,
cycle paths through the parks, mapped cycle streets over 4.5 m wide (Dybbølsbro), Frederiksberg (no edges) and
everything beyond the map's edge are untouched. One layer at 5.2 cm less 0.05 mm replaces the three and the 5.3 cm
paving: 150,000 triangles became 54,000, the surface chunks 1.87 M (1.95 M). 2,660 visible pieces, 430 under 15 m.
The painted bicycles follow (865 moved onto the track beside them, 236 dropped). Trees standing in a track: 1,126 ->
176, the city's edges pass the tree pits; furniture on a track 3,965 -> 3,370 items, though the road signs among them
went from 181 to 484 (kk-signs.py placed them on the 5.3 cm paving; it has not been rerun).

It reads the fill's carriageway holes (6.8 cm less 0.05 mm) to tell a junction mouth, so it runs after a surface-fill.py
and is followed by another, then kk-markings.py. The triangles it replaces are kept in
`cities/copenhagen/cycle-tidy-surfaces.npz`; `cycle-tidy.py --undo copenhagen` puts them back exactly, and kerb-fit.py
(so kk-kerbs.py too) runs that before its own undo. Two GEOS traps on the way: shrinking a buffered multipolygon back
with mitred joins and a mitre limit of 2 dropped whole strips (the closing is rounded now and never returns less than
it was given), and one fill cell threw a topology error on the redrawn tracks (surface-fill.py's differences fall back
to a millimetre grid). tests/cycle-tidy.test.mjs.

Same day, later (Daniel: "still choppy" on the north side of Kongens Nytorv, 60 fps on the meter: the ground, not the
frame rate). Three things were left that read as pieces:
- **Slivers between track and carriageway.** The band ends at the city's kerb line, the drawn road at its own edge, a few
  decimetres apart: a pale wedge of paving along the asphalt, 3,025 of them (1.4 ha). cycle-tidy.py now makes a strip of
  paving under 1 m wide between a track and the carriageway track. 287 left (0.09 ha); 66,300 track triangles.
- **Blobs of paving in the asphalt.** 1,470 pieces under 40 m2 and at least 0.6 m wide with carriageway on 80% of their
  edge. Not traffic islands: 16 of them lie where the city registers one (k101 helle; its 1,014 islands inside the map are
  not drawn at all, a job of its own). They are what kerb-fit.py cut off a road polygon that overran a kerb by a metre,
  the ends of thin dividers, the fill's leftovers. surface-fill.py (second pass, over all cells' fill at once) draws a
  piece under 20 m2 and 10 m long with carriageway or track on 80% of its edge and nothing standing on it (furniture,
  trees) as carriageway: 1,701 pieces, 0.7 ha. A mapped piece is covered at the carriageway fill's height and its
  polygon in city.pack is marked `inRoad` (859), which street-life.js reads: no kerbstones round it (they lay as loose
  bars in the road). Long thin dividers stay whole.
- **The track's shade.** The ground shader drew a track's asphalt at 1.9 against the carriageway's 1.6; on a phone at dusk
  every uneven meeting of the two was a brown patch. Now 1.72: the kerb and the painted bicycles mark the track.

### The ground sweep (scripts/ground-sweep.py)

2026-12-16, evening. Read-only: draws the surface chunks from above as the game shows them (top layer wins, 25 cm a
pixel, paint left out, houses and water from city.pack) and counts, cell by cell, what reads as broken pavement.
`--spots=<file>` writes every find with its place. 3.5 minutes. The whole map, this morning (e0d7215) against now:

| find | what it is | morning | now |
|---|---|---|---|
| blob | paving under 20 m2 with carriageway or track on 80% of its edge | 2,390 | 851 |
| stub | a piece of cycle track under 30 m2 | 3,799 | 410 |
| sliver | paving under 1 m wide with carriageway or track along 60% of its edge | 4,244 (2.2 ha) | 1,938 (1.4 ha) |
| hole | bare ground under 60 m2 shut in by surfaces, half its edge paving or road | 2,454 (3.5 ha) | 731 (1.1 ha) |
| spike | carriageway under 1 m wide reaching into the paving | 2,861 | 2,200 |
| speck | carriageway under 20 m2 with paving on 80% of its edge | 1,201 | 1,406 |
| kerb | kerbstones with carriageway drawn on both sides | 10.8 km | 9.9 km |

What the sweep led to in surface-fill.py, beside the small pieces above:
- **Thin strips**: paving under 0.7 m wide with asphalt along 80% of its edge and nothing standing on it is carriageway,
  whatever its length (3,154 strips): the rim of a road polygon cut back to a kerb, the line between a lane and a lay-by.
- **Holes**: bare ground under 60 m2 beyond the fill's corridor, shut in by surfaces and houses and with paving or road
  (not lawn) along half its edge, is paved: 5,800 patches, 7.7 ha. The terrain showed there, a dark dip between a
  mapped pavement and a house front.
- **inRoad** also marks a pavement polygon of which the fill draws 60% as carriageway: what kerb-fit.py cut off as
  pavement where the fill then finds a lay-by. 1,486 polygons, no kerbstones along them.
What is left is mostly under a metre: a line of asphalt just inside a pavement's edge (the spikes and specks, and most of
the kerb metres: the kerb is in the right place there, the asphalt line behind it is not), blobs with a sign or a lamp
on them, thin dividers kept whole. 1.90 M surface triangles.

**Cyclists on the cycle tracks (2026-12-21).** Daniel, with a screenshot on Grønningen: "bikes are not biking on bike
lane". The rider was in the second car lane, the track empty beside it. src/copenhagen/city-cyclists.js rode every street
at a guessed distance right of its centreline (the car lane's offset plus 3.9, 3.2 or 1.7 m, the first that was on road
or pavement and clear of parked cars). On Grønningen the track is 10.9 to 13.4 m right of the centreline and the first
guess is 6.9 m: a car lane. On a narrow street the same guess is the pavement.

scripts/bike-lines.py now reads the riding line off the drawn ground (scripts/ground_raster.py, the picture the kerb rows
are laid from). Every 5 m along each road edge it looks to the right of the car lane's line for the first strip of cycle
track at least a metre wide with no house or water before it. Where at least 60% of the edge has one, the track's middle
is the line (`mobility.json` `bikeLine`; a track 3.2 m and wider is ridden at 72% of its width). A street with no track
gets `bikeKerb`: 0.9 m in from where the asphalt or setts end on the right, never past that edge at any sample. Both are
decimetres right of the centreline, one number or a value every 10 m, and move sideways by 12 cm per metre at most.
2026-12-21: track lines on 4,693 edges (200 km of street, each direction counted; on 105 km the old guess was more than a
metre off), carriageway-edge lines on 14,112 edges (581 km; on 451 km the old guess was past the kerb). The outer
districts have no drawn ground (847 km): the old guesses stay there.

The game (city-cyclists.js `offset`, `across`): a street with a track line is ridden on it. A street with a
carriageway-edge line is ridden only where a rider fits beside a car, the line at least 1.4 m right of the car lane's
line (166 km), or 2.3 m further in where parked cars fill the kerb strip and there is still that much room. The other
415 km are not ridden: the cars do not wait behind a cyclist, and knocking one down is an offence for the player. The
riders are the same number as before, so more of them are on the tracks and the wide streets.

The lines did not reach the streets at first. src/main.js drops 218 road dead ends at houses when the map loads
(mobility-pack.js trimDeadEndsAtHouses), so every list with one entry per road edge was 218 entries too long and
mobility.js left it out (the length check). trimDeadEndsAtHouses now takes `data` and `keys` and drops the same entries
from the lists named. The same evening it was two names, `bikeLine` and `bikeKerb`; see the next section for the rest.

Measured in the running game (dev server, phone profile, /home/claude/gtc-tools/riders.py: the riders' positions from
`openCityDrive.getState().cyclists` every 3 s, against the drawn ground). Around Grønningen: on a track 13% before, 40 to
44% now; on the pavement 7% before, 1 to 2% now; the rest on the carriageway, 5% of those with a track beside them (junctions).
Around Kongens Nytorv: on a track 10% before, 28 to 40% now; pavement 12% before, 3% now. Around Nørrebrogade now: 75% on a
track. Tests: tests/bike-lines.test.mjs, tests/city-cyclists.test.mjs, tests/city-pack.test.mjs (the lists).

**Furniture out of the cycle tracks (2026-12-22).** The open list had "484 road signs stand in a cycle track". Counted
against the drawn ground it was 3,217 items of every kind (poles 772, signs 501, lamps 459, traffic lights 404, bins
206...): the posts were placed against the ground of their day and the tracks were redrawn on 16 Dec, and since 21 Dec
the cyclists ride there. `scripts/furniture-off-tracks.mjs` moves an item to the nearest point with paving or grass
under it and 0.3 m to each side, within 3 m: 2,956 moved (725 of them more than 2 m), 261 stay (no clear ground that
near: wide two-way tracks, bridges). Hanging lamps, shelters and cones are left. Only x and z change; a second pass
moves nothing. tests/furniture-off-tracks.test.mjs.

**Kerbstones on the drawn road's edge, narrowed islands, junction pieces (2026-12-22).** The rest of the same list.
- **Rows that stopped and started.** 108 km of the register's kerb line (95 km of carriageway edge, 13 km of track edge)
  run through drawn asphalt: the drawn road is wider than the register's there, and those metres got no stones.
  `scripts/kerb-rows.py` now moves such a row to the drawn road's own edge. The ground is looked up every 25 cm out to
  4.5 m on both sides of the line; the stones go where the asphalt ends within 3 m on one side (for half a metre at
  least: not a speck) while it runs on 1.5 m further on the other, so not in a strip with an edge on both sides and not
  across a junction's mouth. A run is neighbouring metres moved to the same side whose edge is within 0.6 m of the metre
  before; its distances are averaged over 5 m (the lookup steps by 25 cm), a hooked end piece is cut off, and what lies
  within 0.9 m of a row already there is left out (the longest run first). Of the 108 km, 78 km have such an edge and
  43 km of that had a row within 0.9 m already (the track's edge line beside the carriageway's): **34.7 km added in
  1,741 rows, 747.8 km of kerb in 13,183 rows.** 96.5% of the added rows have another surface on each side (the
  register's own rows: 98.5%); 0.4% lie in asphalt. Not covered: 30 km with no edge within 3 m on one side, and the
  109 km through drawn paving. Pictures of 28 places from above (/home/claude/gtc-tools/kerbmove_sheet.py) and four
  streets in the game before and after. tests/kerb-rows.test.mjs.
- **Islands mostly under a lane.** Of the 216 left out, the part beside the lane is now drawn where it is still 30% of
  the island once its parts under 0.9 m wide are gone (in pieces of 2 m² and more): 34 islands, 35 pieces, 443 m², a
  narrower median or refuge each (the largest, 137 m², on Amagerfælledvej). The other 179 have a lane right over them: what would be
  left is a strip under 0.9 m or a stub at one end. The narrowed ones come last in the list, so the ids of the 802 pieces
  drawn before are unchanged (checked: identical). 7 traffic lights and signs that stood on them are no longer dropped
  as standing in the road.
- **Riders on short junction pieces.** Found through the islands: a piece of street under 25 m inside a junction got a
  kerb line up to 12 m off its lane (the look to the right for the carriageway's edge ran along the crossing street),
  and a rider swung out that far for those few metres. `bike-lines.py` leaves such a piece without a kerb line when the
  edge is found over 5 m right of the car lane's line (321 pieces, 4 km of 581); the game's own guess rides them.
  Riders simulated round three places for two minutes (gtc-tools/rider_jumps.mjs): no jumps before or after, turns of
  over 0.5 rad in one step 242 before, 231 now. bike-lines.py also keeps mobility.json's key order on a rerun now (it
  put its two lists last).
- Rerun for this, in the pipeline's order: kk-islands, kerb-rows, bike-lines, furniture-off-tracks (moved nothing),
  furniture-ground, indoor-items, shelter-walks, kerb-walks (walkerCut and walkWide came out the same).

**Daniel's phone, the morning after (2026-12-23): roadworks, the square in the junction, kerbs, glued boxes, the loading card.**
Eight screenshots from his Pixel, with the frame-time line: 60 fps in play at 209 to 231 draws, 56 to 60 from above.
- **"whats with the construction cones and barriers?"** They are the city's registered roadworks (Øster Søgade has two
  until the end of January 2027), drawn as a 40 m row of barriers every 100 m. Now a 12 m site every 120 m
  (kk-roadworks.py), rebuilt from today's list: 270 barriers and 48 cones for 26 works (1,058 and 69 on 24 November).
- **"that circulation sign is sitting on a concrete square"** (the junction by Søtorvet). A 3 m² gap between road polygons
  stayed pale because a sign stood on it, and the sign stood there because kk-signs.py had moved it 1.5 m to the nearest
  paving. surface-fill.py no longer counts what a script put on a piece (anything with `moved`, and the roadworks' own
  barriers, which also kept whole thin strips pale): 143 more pieces are carriageway, 568 m². furniture-ground.mjs then
  flags the sign as standing in the road and the game leaves it out.
  **Order matters:** surface-fill.py reads the islands kk-islands.py draws (7.09 cm) as solid ground, so a rerun with the
  islands in place turns the asphalt at their tips pale (three junctions did, in a first try). Rerun it as
  `kk-islands.py --undo`, `surface-fill.py`, `kk-islands.py`, then furniture-ground, indoor-items, kerb-rows, bike-lines,
  shelter-walks --fix and kerb-walks. Checked with a before/after count of the drawn ground by class (25 cm pixels):
  568 m² paving to road, 19 m² road to paving.
- **"some curbs are uneven"**, with two kerb rows lying across a street's mouth on Øster Farimagsgade. Two things in
  kerb-rows.py. (1) The register's lines cover Københavns Kommune's public streets: 38% of the drawn road edge had no
  stones (private common roads, yards, all of Frederiksberg), so kerbs stopped and started. Where no row lies within a
  metre, the row is now the drawn edge itself: the outline of the carriageway against track, paving, setts or lawn, and
  of a track against those, read from the ground raster as one picture of the map (22,016 px a side; pieces under about a
  metre wide are opened away on both sides so a sliver gets no stones), evened over seven pixels and simplified to
  10 cm. 6,536 rows, 347 km. (2) Where a traffic lane's path crosses a row, the row is open 1.7 m to either side:
  720 rows (129 before the edge rows): a pavement drawn across a side street's mouth, asphalt meeting setts.
  In all 19,663 rows, 1,088 km (13,172 rows and 747 km before). city.pack grew by 0.24 MB.
- **"we have to work on the buildings again, some are weird or dont make sense. Like that one glued to a house."**
  scripts/building-annexes.py (above, in the run order): 1,375 small pieces standing against a larger house take its
  wall and roof colours (annexes.json, applied in main-parts.js), and 542 low model-only boxes with no collision
  footprint (the car drove through them: the red box on the end house of the Potato Rows) join duplicates.json.
  Not done: the 1,423 low model-only pieces that do have a collision footprint (taking them out means their footprints
  and ground pads too, as kk-demolished.py does), free-standing small buildings (a blank 2.8 m box on the pavement by
  Kommunehospitalet), and two neighbours in clashing bricks that are both real buildings (its Bygning 33 and 25).
- **"it still looks cheap from above.. sorry"** (the view brought close: Magasin and the Royal Theatre as flat grey
  slabs). Near, the view from above is now the city model itself (main.js `realFromAbove`): when the far corner of the
  picture's lower four fifths lies within `ABOVE_REAL.reach` of its middle (560 m on a phone, 700 m on a computer:
  from the fifth of about eight wheel steps on a phone), the tile streamer's focus follows the point looked at, the
  tiles load that far (range reach + 10 m, in play 430 m) and are drawn as their merged shells (no fronts are built for
  a view that sees roofs), and the stand-ins give way round the same point (`farAt`, a centre of its own for their
  hole: it was the lens, which from above stands 250 m and more off the point looked at) up to where every tile is in.
  Shown only once the whole view is real, so never a patch of real roofs in a field of stand-ins (what the first try of
  22 Dec did). The calming of colour from above (`FROM_ABOVE`, now in facade-grain.js for every house it paints) covers
  the model too and eases out on the flight down. Sandbox, phone profile, Kongens Nytorv at five steps: 66 draws,
  0.40 M triangles (stand-ins at four steps: 23 draws, 0.17 M); 1760: 73 draws, 0.58 M. Leaving, the focus goes back to
  the car and the tiles to the street's levels before the lens is down. Wider views are the stand-ins as before.
- **"loading screen too big?"** On a phone held sideways the loading card was the two-column 600 px card, half empty
  beside the progress line, and shrank to the narrow one when the city appeared. It is the narrow one from the start
  (loading-screen.css, `:not(.ready):not(.failed)`): 300 x 159 px on a 960 x 360 screen.

**Daniel's phone, later that morning (2026-12-23): people the car drove through, hot-dog stands, the city's edge, the opening picture, 30 fps.**
Four screenshots with the frame-time line: 59 fps standing on Kongens Nytorv at 274 draws and 0.90M triangles (cpu 10.3,
q7, x1.25), then 29 fps on the 30 fps cap driving off (267 draws, 0.93M, x1.00).
- **"people do not react to the car anymore? and you can pass through them"** The people standing on the squares
  (createSquareCrowds, period-life.js, since 22 Dec) were scenery: in no list the car collides with, and with no ground
  they were allowed to step onto (`safe` not given, so every step was refused). They are now solid like the market's
  people and run from a car at speed over the ground they were placed on (not buildings, roads or water). main.js keeps
  `squarePeople` (the crowd's own list of who is near) beside `detailPeople` for the collisions and the reaction to a
  crash; not for the police (a standing figure counts as a stopped car there) and not for talking. The 1760 crowds had
  the same gap and got the same fix. Hitting four of them is a five-star chase, as with any pedestrian.
  Only the squares within sight of the player are stepped and drawn now (36 people at Kongens Nytorv, not everyone on
  all 14 squares every frame). tests/square-crowds.test.mjs.
- **"the hot dog stands are placed weird"** src/copenhagen/street-food.js: the five spots were chosen against the city's
  first pavement polygons. With the cycle tracks and walkers' paths drawn since, two stood on a cycle track
  (Rådhuspladsen, Kongens Nytorv) and four of the five within 1.2 m of a walkers' path. Moved 1 to 7 m onto open ground
  (3 m clear of carriageway, track, lawn and house, 2.4 m or more from a path, clear of furniture and trees). The second
  one on Rådhuspladsen went 47 m, to Bent ('Pølsevogn, Rådhuspladsen' in the game's data), who sold from no stand.
  The Christmas tree on Rådhuspladsen stood over the first stand: seasons.js moves a tree 7.5 m clear of a stand
  (`avoid`), and the square crowds keep 2.6 m off them. tests/street-food.test.mjs.
- **"cand we do something about the edges of the city? looks v bad"** From above the point looked at could be the map's
  edge, so half the picture was the sky past the last houses, which end at a cut through streets and blocks.
  clampOverview (start-overview.js) now keeps the picture on the map: the ends of its middle row, its top and its foot
  stay inside the square the houses are drawn on (`extent`), except under the welcome card (or a place at the rim could
  not be brought out from under it). And the last 380 m fade into the sky: `edgeHaze` in main.js, a second sky dome
  drawn over the finished picture where the line of sight meets the ground near or past the edge, with the sky's own
  shader and colours. Only from above, gone a quarter of the way down the landing flight.
- **"opening image looks cut off"** (phone held upright). The pictures drawn tall for phones (public/art/*-portrait.webp)
  were the wide ones with a painted reflection underneath, and the king ended at the seam. boot-art.js and the page's
  own first-picture script no longer ask for them: the wide picture stands at the top, six tenths of the screen high,
  cut to its subject (FOCUS, per picture) and fading into a blurred copy of itself (boot-art.css). The tall files are
  still in public/art, unused. The ?fps line wraps on a narrow screen.
- **"i am experiencing serious lag now, 30fps"** Yesterday's build (a2e00c5) against today's at four spots on the phone
  profile, quality held at 7: within 4% of each other in triangles and draws, and the script time per frame the same
  (median 13.0 against 11.6 ms in the sandbox). So not this morning's changes: Kongens Nytorv and Holmens Kanal are the
  heaviest places there are (0.9M triangles, 250 draws at the last step; The Lakes 0.7M, 220), and a phone that had
  taken every step had nothing left. What changed:
  - an eighth quality step (main.js, after the seventh): six characters instead of eleven and none past 35 m, six in
    ten of a square's crowd, bicycles, bins and benches to 55 m, parked cars and signals to 175 m, no lamp wires, street
    surfaces to 280 m, trees nearer. Kongens Nytorv 962k triangles in 255 draws -> 784k in 233; Holmens Kanal
    723k/243 -> 643k/222; The Lakes 715k/221 -> 605k/196 (phone profile, sandbox, one run each: traffic differs).
    Tried and not kept: the characters only to 27 m (the plain figure in their place costs more triangles up close).
  - a phone starts with the steps it learnt (`learntLevel`), no longer with all of them from six up.
  - looking at another part of town from above no longer drops the tiles round the car (they all loaded again in the
    first seconds of the drive).
  Not measured on a real phone: the sandbox has no GPU. If his phone still sits at 30 fps at q8, the next thing to
  look at is the building shells and street surfaces ("Mesh", 236k triangles in 30 draws at Kongens Nytorv, untouched
  here) and the 41 draws of street furniture.

**Review round 20 (2026-12-25): Nørreport as a station, kerbs as one line, the radio changes station by itself.**

- **What stands at a station is drawn as what it is** (scripts/station-structures.mjs, new; public/cities/copenhagen/
  stations.json, 6 KB; src/station.js, new; src/main-parts.js `markStations`; tests/station-structures.test.mjs, 5 tests).
  Daniel's screenshot at Nørreport (-190,-475): "those buildings are sitting on the road". None of them is a house.
  OpenStreetMap maps a stair down to the trains, a lift, a ventilation tower and a glazed kiosk as building=train_station;
  with no height they got the station default of 12 m, and where the city's 3D model has nothing, the brick box with a
  window grid that every unmodelled house gets. The model holds a station roof as a block from the ground up: a long
  plastered house with arched windows and a tiled roof at the kerb.
  - Every station (29 footprints of kind train_station, station, elevator, stairway): a footprint of up to 150 m2 whose
    model, if it has one, is no taller than 7 m and not older than 1950 is a structure on the street. Round and up to
    5.5 m wide: a glass cylinder. Up to 60 m2: a stair head, a low wall round the way down. Else, and every lift: a
    glass pavilion with a flat roof. An OpenStreetMap box at the default 10 or 12 m says nothing of its height. 3 towers,
    8 stair heads and 1 pavilion outside a roof. Station buildings (Hovedbanegården, Nørrebro, the 1911 one at -677,990)
    stay houses.
  - Nørreport, looked up (photographs of the built station from Daniel and an image search; nothing is copied from them,
    the outlines and places are the map's): its six roofs are mapped in OpenStreetMap as lawns, because their tops are
    planted, and were drawn as six lawns on the plaza. A rounded lawn of 100 to 1,500 m2 within 185 m of the place is a
    roof: a white slab, 22 cm at the edge and 75 cm deep toward the middle, planted on top, 4.6 m over the plaza on slim
    steel columns (36 of them, 2.2 m in from the edge, about 9 m apart, none in the carriageway or in a pavilion). The
    lawn's 267 triangles (2,043 m2, three ground tiles) took the paving beside them. Low parts of the 3D model standing
    mostly under a roof are not drawn (the model's blocks for the roofs, what it holds of the pavilions: 18 parts with the
    station footprints' own), and the blocks' outlines are no walls any more (`gone`). Every mapped footprint under a
    roof is a glass pavilion up to it (5); a round hole in a roof (3) and a thin part of the model under it (3) are
    cylinders through it. The name stands in red letters on the largest roof's north-east end (`signRoof`, `signFaces`:
    first set on another roof's long side, where Daniel read it "as if you are looking at the street").
  - Not there yet: the plaza's dark paving with its grid of pale lines, the bicycle beds, and most of the ventilation
    towers (2 of about 9 are mapped as footprints).
  - Views: gtc-out/r30/st-b (before), st-a and st-c (after).
- **Kerb rows are one line** (src/kerb-join.js, new; scripts/kerb-join.mjs, new; public/cities/copenhagen/
  kerb-joins.json, 222 KB; tests/kerb-join.test.mjs, 8 tests). Daniel on the kerb by Marmorkirken (832,-594): "make it a
  continuous line, like what is that even? and the one on the left is shit, like it extends into what?". The register's
  kerb lines are many short features and kerb-rows.py looks each up on its own, so the stones stopped for a metre or two
  where one ends and the next begins: 8,610 pairs of row ends faced each other within 3 m, 6,387 of them 1 to 2 m apart.
  On the ends that touch no other row: a last piece of up to 2.5 m after a turn of 57 degrees or more that ends in
  nothing goes (937 stubs); two loose ends within 2.6 m, neither turning more than 66 degrees to reach the other, are one
  row (4,427 pairs, the nearest first), a row's own ends within 3 m close it (203 rings); an end that points at another
  row's side within 2.6 m runs on to it (4,213). 19,400 rows are 15,012; 1,086.4 km of stones are 1,097.8 km. A cycle
  track's mouth stays open (its two kerb ends lie side by side).
  - The search takes 3 s in node, so the game does not make it: kerb-joins.json holds the stubs' points to drop and the
    pieces to lay, `applyKerbJoins` applies them where the rows enter the world (main.js). Runs are told by shared ends
    (`keepLongKerbs`), so a piece between two rows makes them one run.
  - scripts/kerb-pads.mjs takes the joined rows: 7 kerbed pads more (172 m2, 81 island triangles) and 2,584 carriageway
    triangles (626 m2, 238 tiles) behind a now closed row turned to paving; run to 0 (2,579, 5, 0). Then
    scripts/stone-strips.mjs again (170 strip triangles in 40 tiles showed asphalt in streets of setts after the parting:
    the first ship failed on tests/stone-strips.test.mjs). Order: kerb-join, kerb-pads to 0, stone-strips to 0.
  - Views: gtc-out/r30/kb (before), ka (after); ground maps kj-church.jpg, kj-c616.jpg.
  - **Off again the same day** (kerb-joins.json is `{"cut":[],"add":[]}`; the ground is back to what it was before the
    joins: 238 tiles; pinned in tests/kerb-join.test.mjs). Daniel on the before/after picture: "this is bad bro btw...
    wtf" (the piece cut straight across the corner by Marmorkirken, the hook stayed, the ground did not follow), and at a
    street's end by Nørreport (-156,-457): "stop adding random curbs... like what is that?" (the register has an arc and
    a chord of kerb round a half-disc of asphalt there; two pieces closed the ring). The rules had gone out without each
    kind of join being looked at. What is kept for the next try, none of it laid by the game:
    - src/kerb-join.js: an end is tried with and without its hook (`unhook`, `ways`); the piece between two ends is a
      cubic that leaves each end the way its row runs (`bridge`); `through` lets the caller say where no piece belongs;
      `chainRows` strings the laid rows for scripts/kerb-pads.mjs.
    - scripts/kerb-join.mjs reads the ground (`throughTest`): no piece where paving, or road, lies on both sides of its
      line (a paved way across, a mouth): 1,689 of the pieces fell to that.
    - scripts/ground-paint.mjs (`paintConvex`, `groundReader`) and scripts/kerb-sides.mjs (road up to a laid piece,
      paving behind it), with tests/ground-paint.test.mjs and tests/kerb-sides.test.mjs.
    - `groundReader` looked a point up in its own tile only (99,193 of the city's 1,961,298 ground triangles reach
      out of their tile, by up to 161 m); mended with the station's plaza, below.
    - Before any of it goes out again: a sheet of pictures for each kind (pair in line, pair round a corner, ring, an
      end run on to a row), and the two places above looked up as they are in the street.
    - scripts/stone-strips.mjs after the ground went back: 120 strip triangles in 36 tiles recoloured, then 0.
- **Signal posts by rule** (25 Dec; Daniel at Nørreport's metro island, four posts within three metres: "review
  traffic lights there and in general... they are too many and dont make sense. we should have one for bikes one for
  cars"). The heads found in street photographs (2,821 traffic lights and 1,525 walk signals in furniture.json) are
  left out in Copenhagen (main-furniture.js, where signal-posts.json is there): one real post seen in several photos
  stood as two to four, and none belonged to a lane. `scripts/signal-posts.mjs` sets one post for each way into a
  signalled junction (ways in whose headings fall in one 1.6 rad bucket share it): beside the stop, on the first
  paving past the carriageway and the cycle track on the right, else on the left (a median), read off the ground
  tiles; where the tiles and the road polygons tell nothing, past the cycle track or the carriageway's edge as
  mobility.json has them (`bikeLine`, `bikeKerb`). 1,386 posts for 1,435 ways into 457 junctions (the game's own
  footway-polygon rule, road-safety.js `signalAnchor`, finds 631: the pack's footways do not follow every street; a
  first version built on it left 195 junctions with no light and was not shipped). street-life.js builds them
  (`signalPosts`): the cars' head and, lower on the same post, a small head for the cycle track over a blue plate
  (`bikeSignals`, `BIKE_HEAD`), both showing the approach's own phase. No separate walk signals.
- **A covered walk under a building's front** (25 Dec; Daniel in Frederiksborggade: "On the right, there's a
  passageway at the edge of a building and a store there"). The city's 3D model has every wall standing to the
  ground. `src/arcade-cut.js` `cutArcades` cuts the ground storey out of a part's wall along a front and puts in a
  ceiling, a wall set back and two ends, wound as the wall was; it is done where the houses are built
  (building-worker.js), on the walk the part carries (`part.arcades`, main-parts.js `shopParts`). `notchArcades`
  notches the walk out of the house's mapped outline, so feet and walkers pass under the building. shops.json
  `arcades` (scripts/shops.mjs `ARCADES`: two points on the named house's outline, depth, height; `top` is the
  ceiling over the highest ground along the walk, read from terrain.pack: the model's wall stands 1.1 m into the
  ground at Frederiksborggade 15, and a ceiling measured from its foot left 2.8 m of headroom and the columns
  through it). copenhagen/shops.js lays a pale floor, square stone-clad columns at the building line (solid) and
  round lamps in the ceiling. The walk's shops are given by their stretch along it and stand on the wall set back:
  KVIKKØB, BØNNE (the coffee shop, tables in the walk), KURVEN. A walk marked `open` in `ARCADES` is open at its
  ends (Daniel, 25 Dec: "the back of the passageway is empty in real life, so you could walk out"): the data step
  finds the model's own wall across the walk at each end (`sideWall`: the house's corner, up to 2.5 m past the
  front's end), moves the walk's ends there and writes `ends`, how far back each is open (the walk's depth, or less
  where the front steps back: 3.4 m and 2.09 m at Frederiksborggade 15). `cutArcades` cuts that wall out under the
  ceiling as far back as the end is open and leaves an end wall behind it; `notchOpenRing` (main-parts.js) takes
  the walk and what stands before an open end out of the mapped outline with polygon-clipping (the mapped corner
  lies up to a metre outside the model's: left in, it was an unseen wall across the way out). The far-away shell of the tile still has the wall
  whole.
- **The stores across the street** (25 Dec; "also build the stores from accross the street... we need the whole
  area mapped"): ten more fronts from the survey in docs/places/norreport.md, on the north-west side of Nørre
  Voldgade and Frederiksborggade's north-east side (KANDEN, SMÅT & GODT, HJØRNEKØB, PORTENS CYKLER, PORTBAGEREN,
  HUD & HELSE, VEKSEL, STUEN, STRIBEN, KLARSYN). A shop may carry its own colours (`band`, `ink`) and its own
  awning (`awning`, whatever it sells), and a corner shop a second front round the corner under the same name
  (`second`): the chemist's front on Frederiksborggade under its long blue awning, and beside it the small coffee
  bar KRUMME (Daniel's street-view screenshot, 25 Dec). A lift is a glass tower with a thin top (no canopy).
- **A shop front and the house it stands in** (25 Dec; Daniel on the check pictures: "the brick wall goes through
  the sign", "windows over the sign... dont you quality check after you build smth?"). Four things were wrong, each
  now a rule: (1) a front is as high as a shop is (band to 3.4 m over the pavement), while the house's ground floor
  was counted from the foot of the model's wall, up to a metre in the ground: the first floor's windows began
  inside the sign bands. shops.json gives each front its `top` (the height its band ends at; in a covered walk the
  ceiling) and facade-renderer.js `overShops` starts the house's first floor `SHOP_CLEAR` 0.2 m over the highest
  front on its own walls (`onFace`: along the wall, not only in its plane). (2) A house with windows on its ground
  floor kept them in front of the shop's glass: `upperStorey` skips the bays a front takes, and the street door
  stands clear of the shops. (3) What a shop leaves of a guessed shop run, if it holds no bay, gets no sign band
  of the house's own (a black board over bare wall). (4) The wall along a front is not always one plane: scripts/
  shops.mjs lays the front on the outermost of the planes taken as one and stops it where the ground storey's
  wall stands 3 cm and more further out (`WALL.step`; 3.3 m of VOLDENS KAFFE lay inside a brick pier), or where a
  wall at any angle stands in front of it (`behindWall`, a ray from the band and the glass: PORTBAGEREN's sign read
  "PORTBA" where the model's corner leaves the mapped outline). (5) A front stands level on sloping ground: its
  base (`y` in shops.json, `baseOf`) is the highest ground along it and its plinth and doorway reach down to the
  lowest; with one height taken in front of the middle an end stood 37 cm in the ground, another 29 cm over it.
  Crates, tables and chairs stand on the ground where they are. (6) The plinth stops at the doorway (it ran
  across it: the door began half a metre up). Every front is looked at in a picture of its own before a ship
  (gtc-out views `f-*`), and gtc-tools/shopground.mjs prints the ground along each.
- **A covered walk is walked** only if every copy of the outline is notched: the house is in the list as its
  mapped outline and as pieces of the model, and collision-trim.json replaces outlines after the houses are
  prepared (main.js notches again there). The walk has a pale ceiling of its own (the cut's is the roof's colour).
- **Buses at rest** (25 Dec, Nørre Voldgade south-west of the station: "in reality there's a bus stop there, I mean
  make a few busses that are resting"). bus-corridors.json `stationBays` (empty for Copenhagen until now): four
  city buses, "IKKE I DRIFT" on their screens, in the layover's saw-tooth bays, where buses stood on GeoDanmark's
  orthophoto and between the city's mapped finger islands (gtc-tools/bayfit.mjs finds the nearest pose that stands
  on the road and on no island), noses to the north-west as the bays are left. `radius` 6000 so they stand whatever
  street the game starts in. No bus route runs through the bays. Not done there: the cycle track between the
  roadway and the bays (the game has carriageway and a wide pale strip instead; "on the left there's a bike lane,
  the pedestrian way is too wide").
- **Recorded voices** (25 Dec; "the voice is mega creepy robotic, can we find some voice packs?", then of four Piper
  voices "they are all too robotic", then of Kokoro "heart sounds the nicest, and michael maybe"). What people say is
  a short fixed list, so every sentence is spoken ahead of time and kept as a small mp3 under `public/voice/<voice>/`
  (mono, 24 kHz, 40 kbit/s; some 500 files, under 6 MB). conversation-voice.js: a line is cut into its sentences
  (`speechParts`), a sentence's file is named by its key (`speechKey`), and `createRecordedVoice` plays the line
  sentence by sentence with 180 ms between; `voiceFor` gives a woman a woman's voice and a man a man's (the figure
  of a street walker comes from street-life.js `figureOf`, of anyone else from their own look) and a named character
  their own (`VOICE_OF`). A line with a sentence that has no file (another city's market seller) is spoken by the
  browser as before. scripts/voice-lines.mjs lists the sentences by trying every answer of every talk (four kinds
  of passer-by, today and 1760, the twelve named characters, every name, every place on the map); the place line
  is said in whole sentences for it ("How about Rosenborg? It's northeast of us. About 400 metres in a straight
  line."). scripts/voice-record.py speaks them with Kokoro-82M (Apache 2.0; the engine and its 326 MB of weights
  are not in the repo), `--index` writes `public/voice/index.json` from the files that exist. After a change to
  what people say: list, record (only the new sentences are spoken), index; tests/conversation-voice.test.mjs fails
  until every sentence has its file. Not done: a second voice of each kind; the voices of Helsinki's sellers.
- **The foot of a stair** (25 Dec, "I dont want to see that wall at the end. Make them seem like they go left and
  right, and add some billboards on the walls under in front"): station.js lays a hall across the foot, open to the
  left and right (floor, guide strip and lamps running on into the dim), poster boards with made-up adverts
  (`ADVERTS`, one picture, one mesh) on the pale wall faced, within the metre and a half of it that is seen from
  the street, and the board that points both ways on the wall over the way on. Under the metro's hall too.
- **A jam near the player does not stay for good** (25 Dec, "this is stuck horribly again": the robot wedged in the
  box of a junction at Stormgade, a car in contact with it, the lead of each way in giving way at every green; the
  first had stood 9,454 s). Stalled cars were recycled only 60 m and more from the player, and the gridlock rule
  knows only closed loops of cars. mobility.js, within `NEAR_PLAYER` 60 m: a car `STARVED` 45 s without 2 m of
  progress, held by a give-way or a refused step (not queued, not at red, not by the player), goes through the
  cars in its way for `SQUEEZE` 6 s, one such car every 3 s (`squeezing`); a car `WEDGED` 120 s without progress and
  not queued, or `WEDGED_BY_PLAYER` 30 s with its every step refused by the player's standing car, is taken off
  the street in sight or not (`wedged`). A car waiting its turn behind the player waits as before.
- **Setts are a shimmer, not a tremble** (25 Dec, "the car is trembling on this type of road", the cobbled strip at
  Nørreport at 18 km/h): the rumble is a third of what it was (road-surface.js RUMBLE: 3 mm at 20 km/h, 6.6 mm at
  most, a twentieth of a degree of tilt, a twentieth to the camera).
- **Bicycles in racks cast no shadow** (25 Dec, "bikes shadows are glitching"): knockables.js `shadow:false` for the
  parked bicycles; hundreds of tubes thinner than a texel of the shadow map crawled as the view moved.
- **A lamp's wire ends on something** (25 Dec, "one of the wires ends in mid air"): any mapped footprint counted as
  a wall, so a wire ended 9 m up over a station roof or a kiosk. mapped-furniture.js `wireWall`: a house that is
  drawn (not a station's part) and as high as the wire's end; `wireEnds`: where there is none, the pole stands
  0.4 m clear of every footprint (not in a kiosk, not through a roof).
- **What Daniel found on foot at Nørreport** (25 Dec, nine pictures):
    - "you extended the checkered patters on the street": at Frederiksborggade's mouth the kerb between plaza and
      cycle track stops, the city's ground has the track there as paving level with the plaza, and the plaza's dark
      slabs and pale lines ran out over it to the carriageway. `plazaOf` carries the kerb's line straight across a
      mouth (`PLAZA.street`, `mouth`); paving beyond it is cycle track again (`onStreet`, `PLAZA.track`). The three
      tiles were taken back to their state before the plaza paint (875f592a) and the ground steps run again: 236
      lines, 133 m2 less plaza. A piece of carriageway with cycle track in it is never an orphan.
    - "I cannot enter this store": a kiosk's mapped footprint stayed solid under the outline with the way in.
      `markStations` marks kiosks `gone` (not solid as a house); station.js's ring with its slot is what stops feet.
    - "not a block of concrete", then his photograph of the stair: "this goes down lower btw". A way down is drawn
      as it is at Nørreport: some five metres (`WELL.deep` 5.1, up to 30 steps) in two flights with a landing
      between, a dark strip along each tread's nose (looking down a flight only the treads show: it read as a ramp),
      walls of dark stone under a pale band, square warm lamps let into them along the steps, two handrails on each
      wall and a double one down the middle, a tactile strip at each landing, and the way on a dark opening under a
      pale wall with a floor running on, lamps in its ceiling and a lit sign (TOG under a roof, METRO at the metro).
      Past the opening the ground carries on over it (`lid`). To look into, not to walk. The bicycle beds are 28 cm
      deep over 2.2 m now (40 cm over 3 m: from across the plaza the rim hid the wheels, "the bikes sync into the
      ground").
    - "people change avatars when you speak with them": a walker drawn as a character model went over to the plain
      figure for the talk. `talkAsModel` (people-interaction.js) keeps the rigged few and the baked crowd
      (skinned-people.js) drawing them. "the voice is mega creepy robotic": a Mac lists its novelty voices (Zarvox,
      Trinoids, Bad News, Whisper) and old robotic ones as installed English voices; conversation-voice.js
      `voicePool` leaves them out and takes a voice marked natural first.
- **Frederiksborggade's middle is the metro's** (25 Dec; Daniel: "there are 2 buildings from the metro. One
  elevator and the stairs"). The game drew a small stair where a low box of concrete stands, and a bare island
  behind it. From the street views and GeoDanmark's orthophoto (docs/places/norreport.md): the box, the glass lift
  that was there, the stair's mouth open between concrete walls going down toward the north-west, a hall 43 m long
  (the same walls carrying a ridged glass roof on steel ribs; stations.json `halls`, solid), and a second glass lift
  by Linnésgade (a pavilion given by its outline). `survey.metro` in scripts/station-structures.mjs.
- **Shops in house fronts** (25 Dec; Daniel at Nørreport: "also the shops there, like in real life... mcdonalds, 365.
  Just change the names. And we can have people going inside, eating, doing groceries"). `scripts/shops.mjs` holds
  the shops that were looked up in the street (docs/places/<place>.md), each as two points along a named house's
  outline, a kind and a made-up name; it moves the front onto the 3D model's wall (`wallOffset`: the plane holding
  the most ground-storey wall that looks the front's way; 10 to 20 cm off the outline at Nørreport, and the first
  fronts lay inside the wall) and writes shops.json. `src/copenhagen/shops.js` draws a front on the wall: a band
  with the name, a doorway, windows showing a lit room drawn per kind (shelves, a counter, tables, devices), and
  outside what the kind has: a grocer's stands of fruit under an awning with customers and someone working, tables
  with seated guests, a bench, a sign on a bracket. The house's guessed ground storey (facade-renderer.js
  `groundStorey`: bays, band, awnings, a sign from the shared atlas) leaves those stretches alone (`setShopFronts`,
  `shopSpans`, `cutRuns`; main-parts.js reads shops.json before the houses are drawn). Walkers go in: the door is a
  spur of the walk graph as at the station kiosks, marked `through` so the way passes the house wall (mobility.js
  `walkable` and the step's house test), which hides whoever is inside. The first six shops round Nørreport: BOBLE TE,
  HVERDAG (ALLE DAGE with a green band since 26 Dec 2026), BØFHUSET, SKÆRM & LYD, SAFT & KRAFT, VOLDENS KAFFE; the
  rest of the square's south-east side on 26 Dec (docs/places/norreport.md has every front). A chain with two shops
  has one made-up name (`branch`), a shop round its house's corner a second front (`second`). A front in the middle
  of a long plain wall found no wall at first: the model draws such a wall as two triangles with their corners at
  the house's ends, and the script took only triangles with a corner near the front (`wallsNear` takes every
  triangle that reaches into the front's box now; the shops set before did not move). A shop's own `awning`
  colour is the cloth on a grocer's and a café's awnings too (they kept their kind's pale cloth). The house's own
  sign band is left off a stretch where none of its guessed bays is on the wall (`groundStorey` `fits`): beside
  BOBLE TE 14 m of black board hung over a blank wall, beside FAD & GAFFEL a guessed sign over bare brick. In the dev server a module edited after start can
  be loaded twice (the shop fronts were set in one copy of facade-renderer.js and read in the other): restart vite
  before judging a picture.
- **Nørreport, the second look** (25 Dec): the south-west roof and the fifth one shelter bicycles only, so they
  get racks in rows under them, clear of the columns (`shelterRacks`, stations.json `shelters`; 44 racks; the
  register's own racks under them go, as in the beds). Beside the south-west roof a low box of concrete along the
  kerb, read off GeoDanmark's orthophoto (`survey.boxes`, stations.json `boxes`, solid).
- **Nørreport a third time, roof by roof** (25 Dec, after Daniel walked the second version: "people go through the
  building there.. metro entrance shouldb e there, you did not make it true to reality.... pls check real life closely").
  What stands under each roof had been set by rule from map footprints and checked against one photograph. It is now
  looked up roof by roof from the street and written down first: `docs/places/norreport.md` (one such file per place
  from here on). `survey.under` in scripts/station-structures.mjs: the big roof has a 20 m stair in a rail of steel
  bars along its north-west half (where the city model has its block; the glass box drawn at its head is gone), the
  lift in a dark box, the round toilets and a round kiosk; the fourth roof a kiosk, three ventilation ducts through it
  and a stair; the first and the fifth only bicycles. Pavilions are solid now (walkers and the car went through the
  glass). **A kiosk is fitted out** (src/station.js): posters low on the glass, a band with its name, a door, an aisle
  to the counter, shelves, fridges at the back, staff behind the counter and customers (`createInstancedPeople`); its
  solid outline has a slot from the door to the counter, so you can walk in. Walkers do too: `shopSpurs`
  (mobility-pack.js) adds a spur from the walk graph to the counter, mobility.js takes it now and then (`SHOP_TURN`)
  and lets them stand there (`SHOP_STAY`). The name DØGNEREN and its colours are made up (the real kiosks are a
  chain's). The old telephone kiosk at the Fiolstræde corner (the city model's white box with a pointed roof) is an
  eight-sided bar with hatches, an awning, a copper roof, staff, two guests and two café tables: TÅRNBAREN.
  **The old road stone** before Frederiksborggade 18 (the survey's `stones`; the "statue" Daniel meant, 25 Dec) is a
  square sandstone pillar 2.45 m high under a low pointed cap, solid, with a cut face to the street and one to the
  houses (a canvas: two round crests, the towns' names; no distances, which could not be read on the picture).
  **The towers' benches**: a ring of 44 timber slats in two tones over a dark foot, the glass in four rings with a
  steel band at each joint and a door in the lowest; people sit on some (station.js `BENCH_SEAT`).
  **The bicycle beds** are sunk 40 cm (terrain.js `sinkBeds`, before anything is laid on the ground) and full of racks
  in rows 2.4 m apart (`bedRacks`: 309 racks where the city's register has 185 in single lines; the register's racks
  inside a bed are left out). Kerbside-class paving inside the plaza is slab paving now: the game draws the two
  classes differently, and a pale patch lay round the big stair. The orphan patch at Tornebuskegade likewise.
  A steel post with a pale cap stands between the bicycles (three to a rack, station.js `stand`), as in Daniel's own
  photograph of a bed.
  The second roof's stair has a low wall of concrete round it (`walled`; street view of Oct 2024), the metro's lift
  stays glass.
- **Nørreport again, from a survey** (scripts/station-structures.mjs `survey`, `plazaOf`, `paintPlaza`; src/station.js;
  src/ground-pits.js, new; stations.json, 14.9 KB; 4 ground tiles). Daniel walked the first version the same morning:
  "that barrier should not be there, why didnt you do in depth research on google images? to see from every angle",
  "people can pass through that wall which in reality is not there, you get the entry to metro and train there",
  "that house is on the bike path", "pls do it well and inspect google images".
  - What was wrong, found by laying the game's data over GeoDanmark's spring orthophoto (the new workflow
    .github/workflows/ortho-photo.yml hands it back, 10 cm a pixel; gtc-tools/ortholay.py draws the overlay):
    OpenStreetMap's small station footprints are the station's rooms under the ground, not things on the street. The
    "stair head" Daniel called a barrier (osm-way-642816853) lies in the bus lane, another in the carriageway at
    Frederiksborggade, the two "towers" on open paving. None of the eleven real ventilation towers is in the map or in
    the city's 3D model (which is of 2013, mid-rebuild): two of its blocks (kk--168--476, the "house on the bike path",
    and kk--161--483, 5.4 m squares 5.6 and 6.3 m high: site huts by their size) stand on what is open paving now.
  - Looked up first (aerial views, Street View and photographs in Daniel's browser; nothing copied, no position taken
    from them): the towers are frosted glass cylinders on round timber benches; a way down is an open well with granite
    steps and a rail (glass at the metro, steel bars under the north roof); the pavilions are glass with shops behind;
    the plaza is dark paving with a grid of pale lines; the bicycle stands are in sunken beds of pale concrete, some of
    them under the roofs.
  - What is built now, where surveyed: the eleven towers (centres from the orthophoto; heights 9.6 to 12 m from their
    shadows, 10.0 to 11.3 m long where a roof's rim throws 4.15 m); the five mapped rooms make nothing and are not
    solid (`gone`); the two blocks are hidden; ways down are wells (the ground's two materials leave their rectangles
    out, `cutPits`; steps, landing, a dark way on, a rail round three sides): the metro's stair on its island (the 3D
    model's 1.5 m block kk--273--404) with its lift as a glass box, and one under each of three roofs with no pavilion
    where no bicycle stand or other street furniture stands (seen under the north roof only; the fourth such roof is all
    stands); a well is closed to feet and wheels (the ground keeps its height) and walkers' paths through wells, towers
    and the lift are dropped; a pavilion has a counter inside, not a wall to the roof.
  - The plaza: 11,991 m2 of paving joined to the roofs within the survey's corridor is dark with 233 pale lines
    (5.1 km; one family along the station every 3.4 m, one turned 66 degrees every 4.4 m; the real grid bends along
    the plaza, this one does not); eight of the nine bicycle beds are pale (outlines read off the orthophoto to about a
    metre; the register of stands has only a line or two a bed). The 16 m2 half-disc of asphalt at Tornebuskegade's end
    that no lane reaches is paving, and 13 kerb points with the plaza on both sides are not laid (`noKerb`,
    `dropKerbPoints`): "stop adding random curbs... like what is that?".
  - Not there: the small trees in tubs along the road, the oval benches, the beds' 40 cm drop (the stands would float),
    the hoods and solar panels on the roofs, walking down a stair, the ninth bed. Rådhuspladsen's two mapped stairs and
    one at Frederiksberg are wells by the footprint's own rectangle, not looked up yet.
  - Views: gtc-out/r31/before and after; overlays r31/lay-*.jpg; the plaza as painted beside the photograph
    r31/plaza-ne2.jpg.
- **The drill ground by Rosenborg is a lawn** (scripts/lawn-holes.mjs, new; landcover.json, 9,387 m2;
  tests/lawn-holes.test.mjs). Daniel: "for kings castle nearby, in reality there are military barracks there and it's a
  park not concrete". The city's surface map has nothing inside the barracks' service road and the game lays paving
  where nothing is mapped. The outline is the hole in the mapped ground round a seed point, traced, straightened and
  grown 1.2 m under the paving. The 2026 orthophoto shows a building site there; the game draws the lawn it is otherwise.
  The barracks' yards between the long building and the road are still paving.
- **The ground reader looks in the neighbouring tiles** (scripts/ground-paint.mjs `groundReader`): 99,193 of the city's
  1,961,298 ground triangles reach out of their tile, by up to 161 m.
- **The radio moves to the next station by itself** after two songs (src/copenhagen/radio.js `AUTO`; tests/radio.test.mjs).
  The coverage drive played one station for a day (Daniel: "I see nyhavn jazz ever since we started"; it should be the
  default "so we have more genres"). A station tuned by hand (L, Shift+L, the card) stays for the visit; "Radio off"
  stays off; a station with no signal is passed over.
- **A computer's picture never goes below x1.0** (src/main.js `createAdaptiveResolution` min; was x0.75). Daniel's Mac
  sat at x0.75 for two thirds of a 22 minute drive, a blur on a x2 screen. At x1.0 the quality steps take over, the
  soft corner shadows first. His answer to the open question: "just do what you think is best". The other one, the white
  crosses in three junction boxes (-701,179; 264,-1749; 568,-1458): kept, they are the city's own paint in its register.
- **An aerial photograph of a place by workflow** (scripts/ortho-photo.mjs, .github/workflows/ortho-photo.yml: started by
  hand): GeoDanmark's spring orthophoto of a square round a point of the game's map, with the box and projection beside
  it, to read off what no dataset here holds (Nørreport's ventilation towers, its bicycle beds). Same secret, same care.
- **The building register by workflow** (scripts/bbr-buildings.mjs, .github/workflows/bbr-buildings.yml: started by hand).
  Storeys, year, use and place of a municipality's buildings from BBR's GraphQL service, with the repository secret
  DATAFORDELER_API_KEY (read from the environment, sent as `apiKey`, cut out of every line the script prints), handed
  back as a file. For Frederiksberg's heights (unmodelled.json holds estimates). Not run yet when this was written.

**Review round 19 (2026-12-25): one set of floors a building, the Black Diamond, cars round a car standing across.**
- **A made-up front has one set of floor levels** (facade-renderer.js `buildingLevels`, `faceBands`, `LEVELS`;
  tests/facade-levels.test.mjs). Each wall divided its own height into the front's storeys, from its own foot. A wall
  half a metre lower than the one beside it had lower storeys, a gable end taller ones, and the rows of windows
  stepped where two walls meet (the brick front at -341,1011: three rows either side of a wall with five). Over every
  eighth such front, two in three had walls making up 15% and more of their length with other storey heights or
  another foot than the widest wall (gtc-tools/bandstat.mjs). And a wall standing on a lower roof (a penthouse, a stair
  tower) began with a ground floor of its own: shop fronts and a street door up on the roof.
  - The building's floors run from the level most of its walls stand on (the middle of the walls' feet, weighed by
    width) to where most of the walls standing there end, divided as before. The strips of wall above a set-back
    do not count for the top: the brick block at -341,1011 has walls to 14.1 m and its set-back top floor as strips
    from 14.1 to 16.7 m, and counted in, the floors came out 3.6 m high with nothing fitting the 2.3 m left on the
    lower walls. A wall on the ground has its ground floor from its own foot up to the building's first floor, then
    the building's floors as far as it reaches (a floor may end over the wall's top as long as its windows sit under
    the edge); a gable or a tower has further floors of the same height above, and an attic floor in what is left
    under its cornice from 1.9 m. A wall that begins 2 m and more above the foot has the upper floors only, or an
    attic floor of its own where none fits. A wall on higher or lower ground, where the building's first floor would
    squeeze or stretch its ground floor (under 2.6 m, over 6 m), keeps floors of its own.
  - Only fronts the game makes up with two storeys and more; a measured front and a one-wall part are laid out as
    they were. Over every tenth front: 152,299 windows before, 156,412 after, 6.99 to 7.07 million triangles of glass
    and relief; 349 fronts gain windows, 232 lose some (a wing of 12 m had five storeys of 2 m: now three).
- **A black building of our own time is stone and glass** (facade-data.js `estimatedFacade`, `BLACK`). Den Sorte
  Diamant, the one part with walls this dark, stood with pale window surrounds, brown shop shutters and balconies on
  its black walls. Walls darker than 0.25 in every channel on a building from 1950 on: bands of glazing in dark
  frames, a glazed ground floor, no cornice, plinth or balconies.
- **A piece of a named building takes its colours** (scripts/building-pieces.mjs, new;
  public/cities/copenhagen/pieces.json; main-parts.js `paintPieces`; tests/building-pieces.test.mjs). The model is cut
  by OpenStreetMap's footprints: the part under a named footprint has the name and, for the landmarks, the
  building's own colours; what the footprint does not cover (a wing, a tower, the block over the street) is a
  model-only part with colours picked by its id. The Black Diamond's middle stood as a cream slab against its black
  walls. A model-only part with the same construction year in the register (5 years either way) that stands against
  a named part (4 cells of contact on a 1 m raster seen from above) takes its wall and roof colours: 97 parts of 96
  buildings, among them Rigshospitalet's tower, the Glyptotek, Børsen, Rosenborg, Marmorkirken, the central station.
- **A car held by the player's car standing across its lane goes round it** (mobility.js `ACROSS`, in the
  PLAYER_WAIT rule; tests/mobility.test.mjs). Across a lane the player's car is 4.6 m of obstacle: no sideways shift
  of the list cleared it (3.4 m at most), the car backed off and stood for as long as the player did, on a
  carriageway 20 m wide too, and everything queued behind it. More than 45 degrees off the car's own heading, the
  player's car is gone round with the wider shifts a wreck across the lane gets (4.6 m), where the carriageway has
  the room (past it after 12 s in the test); on a street without it the car backs off as before.
  - **Not solved: the junction.** With the player's car standing in the middle of the signalled junction at
    247,-1788, 25 cars stand within 40 s and 28 to 33 after 90 s, none moving, with this rule as without it (the
    game in the sandbox, and scripts/traffic-harness.mjs headless in 13 s). Of the four cars the player holds there,
    one has no shift that stays on the carriageway beside it (an island), the others would need 4 to 4.6 m, and the
    queues behind them stand on `follow` and `keep clear`. Daniel's "everyone just stands still" of 24 Dec is this.
- **Going round the player: on once across, and not into a car coming the other way** (26 Dec; mobility.js `roomAround`,
  `ROUND_AHEAD`, the `round` hold; tests/mobility.test.mjs). Two faults, seen where the survey robot stood in the lane at
  (-1737,-29) with three streets queued round it:
  - "Sideways first, on once clear of it" held the car until the player was a car's width off its axis, measured across
    the car's own heading. Where the lane bends towards the side the car moves to, that never came true: the car behind
    the robot moved 2.8 m left in the junction's mouth, stood there the 12 s a pass lasts, eased back, waited 25 s and
    began again, with 10 and 7 cars standing over 20 s behind it after four minutes (harness, two of three seeds). The
    hold now ends when the car has reached its passing offset; `roomAround` has already checked that line against the
    player's car. Same place after: none standing but the queue at the red light.
  - `roomAround` looked at the carriageway and the player's car only. A car pulled out with one coming the other way
    30 m off; they met nose to nose on the centre line (bodies in one another in the model street) and the oncoming car
    stood 4 to 6 s. It now takes no shift whose line an oncoming car stands in or will be in during the next
    `ROUND_AHEAD` 8 s (its place every half second at its speed), and looks again a second later (`roundBusy`) instead of
    backing off. Cars of its own direction are not counted: a queue held by the player still backs off from the rear.
  - Standing at a junction's mouth, the player's car has the car behind find no room: the way round and on into its turn
    crosses the player's nose. It stood for as long as the player did, the street queued behind it. `roomAroundOtherWay`
    tries the junction's other ways out (as a car held by a standing police unit does) and changes the car's plan to
    the first with room. With the player's car in a lane at four places where the robot met jams (gtc-tools
    `roundtest.mjs`, two runs of 240 s each, cars standing over 20 s at the end): (-1279,854) 15 before, 10 after;
    (-1666,796) 12 and 6; (759,79) 11 and 11; (1068,-1603) 5 and 5. Tried with it and left out: letting a car that
    arrives behind a long-standing player go round after 3 s instead of 25 (the second place went to 0, the first to
    23: more cars in the junction at once, and they lock it). Not solved: (759,79), where no way out has room, and
    cars that touch other traffic while going round at (1068,-1603) (229 s of it in two runs, before and after).

**Review round 18 (2026-12-25): Frederiksberg's houses.**
- **The buildings outside the 3D model are not newer buildings** (scripts/unmodelled-buildings.mjs, new;
  public/cities/copenhagen/unmodelled.json; main-parts.js `markUnmodelled`; shell-colors.js `BLOCK_WALLS`,
  `BLOCK_ROOFS`; main.js: period roofs for them). The coverage drive's frames from Frederiksberg (329 to 520) showed
  brick blocks three storeys high with dark glazed bands under flat grey roofs, street after street. The city's 3D
  model stops at the municipal border. Frederiksberg, a municipality of its own inside the map, comes from
  OpenStreetMap: flat boxes with no roof colour, four in five with no height or storey count (city-build's default
  10 m). `ensurePartColours` took every such box for a newer building "kept from OpenStreetMap": the contemporary
  greys, `modern` (glazed bands on 45% of them), and a street house with a small outline came down to 3.4 m with the
  kiosks.
  - **Which parts**: no roof colour, fewer than 4 modelled parts within about 150 m, and 20 such parts within 300 m
    (a lone new house is not a district). That leaves a strip of 150 m along the border out, where the model's houses
    stand across the street; it is taken in house by house: a box joins when 4 of its 6 nearest parts (within 60 m,
    by the gap between their boxes) have no roof colour either and one of them is in. 3,486 parts, 3,480 buildings,
    all west of the lakes; 1,583 inside the map. Vesterbro's new blocks south of the border and the new houses
    among the model's own stay as they were (675 parts). The street-lamp register, the city's carriageway polygons
    and the model's own footprints were tried as a marker of the border and do not tell one side of a border street
    from the other.
  - **How tall**, for the 2,777 at the default 10 m: the eaves height measured on the model's houses with the same
    kind of footprint. Measured: 5,779 whole modelled buildings (kk-osm-way-N, cut by the OpenStreetMap footprint
    osm-way-N) in the squares of 1 km round the district, eaves = the middle wall top above the foot, wall triangles
    weighed by area. Sorted by the footprint's area (under 40, 40 to 100, 100 to 200, 200 to 400, 400 m2 and more),
    its distance to a traffic lane (under 9 m, under 16 m, behind) and whether 3 m of its outline lie along another
    building's: a block's street house of 200 to 400 m2 has its eaves at 15.0/16.8/17.7 m (25th, middle, 75th
    percentile of 646), a free-standing house of 100 to 200 m2 at the street at 4.2/7.1/10.4 (35), a box under 40 m2
    in a yard at 2.6/2.8/3.1 (658); sheds, garages, kiosks and the like by kind: 2.8/3.2/3.5. A part takes a value
    between the 35th and 65th percentile of its class, by its id; a class measured on fewer than 20 houses falls
    back on the footprint without the shared wall. Given: 1,663 under 6 m, 444 from 6 to 13 m, 665 of 13 m and more.
    The 709 with a height or storeys in OpenStreetMap keep theirs.
  - **In the game**: `unmodelled`, a part takes the walls and roofs the model's own blocks were given
    (kk-buildings.py's 14 and 7) and is not `modern`: windows in the wall, a cornice, hoods. Its flat top gets the
    pitched roof of period-roofs.js (the 1760 map's: up to 4.2 m at 0.95, a low plateau on a deep block), as the
    measured houses have a roof above their eaves.
  - **A small piece built onto a house takes its colours** (`like` in the file, 198 pieces): under 200 m2, eaves to
    6.5 m, 3 m of its outline along a house no smaller than it and 2 m taller. Each part takes its colours by its
    id, and a lean-to came out as a box of another brick glued to the house (what annexes.json does for the model's
    own parts).
  - These heights are estimates. Real ones are in Denmark's height model and in the building register (BBR); neither
    is in the repo, and both sit behind an account.
  - tests/unmodelled-buildings.test.mjs (7 tests): the district, the lone house, the border strip, the footprint's
    class, the eaves of a house with a ridge, the estimate and its fall-back, what a marked part and a piece built
    onto it look like, and Copenhagen's file against the rule.

**Review round 17 (2026-12-25): windows round a curved front.**
- **A curved wall gets its windows** (facade-renderer.js `curvedWalls`, `CURVE`, and the pass at the end of
  `createFacade`). A wall under 2.5 m wide is not laid out at all, and a curved front comes as a chain of such
  facets, most of them narrower than one window: the rounded ends and corners of blocks stood blank (the corner block
  at -1673,-610, the round end at -1176,-218). Facets that share an end (8 cm) and turn 0.03 to 0.5 rad from one to
  the next are one wall. From four facets and 6 m on, bays are laid along the chain at the front's window pitch, each
  on the facet its middle falls on and as wide as that facet lets it be, on every storey above the ground and on the
  ground floor of a front that has windows there (not across shop fronts); a glazed band (`ribbon`) runs over
  every facet. `upperStorey` takes the bay
  centres it is given (`only`) and keeps 4 cm of wall either side of the pane there, not 20.
  - Not a curve: pilasters and fins (they meet the wall square on), a rounded street corner under 6 m, and a **drum**:
    a chain that turns more than 200 degrees stays plain (a tank, a ramp, a silo, the Planetarium; the round end at
    -204,1128 that the coverage drive's frame 122 showed is one, and nothing in the data says what it is).
  - Only fronts the game makes up (`estimated`); a measured front is laid out as it is described.
  - Of 14,799 fronts the game makes up, 309 have such a wall (211 inside the map): 6,738 facets, 5,346 m, 1,914
    bays, 5,081 windows more (193,028 triangles of glass and relief over them all; a front is built when the car is
    near). Fisketorvet's 227 m, Christiansborg's wings, Axel Towers, Cirkusbygningen among them.
  - tests/facades.test.mjs: a quarter round of twenty 0.8 m facets between two straight walls (a bay every pitch, on
    each floor; over shop fronts on the upper floors only), a rounded corner of 4 m, pilasters, a measured front.
- Looked into and left: bollards within 0.95 m of a lane's line (134 inside the map, on 72 lanes) are kerbside
  bollards in narrow streets, not rows across the street (views of eight places); the repo's robot driver finds no
  lane the traffic drives shut (11,293 lanes, 386.7 km); Marmorbroen is wide enough for its two lanes (the coverage
  car wedged itself against its railing turning round).

**Review round 16 (2026-12-25): the dark band behind the kerb stones, and no cars down Blågårdsgade.**
- **Carriageway that runs on past a kerb row is parted along the row** (scripts/kerb-pads.mjs `partAlong` and the
  parting pass). Round 14 turned whole triangles only and left 2,035 pieces (1,295 m2): the carriageway's own large
  triangles run on 0.3 to 0.7 m past the kerb row, a dark band behind the kerb stones (round the paved square at
  -1065,-1641, inside the kerb ring on the quay at 354,1501). A carriageway triangle that shows in a piece and also in
  driven road or under the row is parted along the kerb segments that touch the piece, their neighbours in the row,
  and across at the end of a row that ends there. The parts take the triangle's place with its height and colour
  (every tile triangle has one of each: checked over all 1,916,144), so nothing changes to the eye until the parts
  behind the row are turned.
- **What counts as reached changed**: the fill from the lanes passes only through openings of three cells (0.75 m).
  A sliver behind a row that ends was "reached" through its open end and stayed. A sliver (nowhere three cells wide)
  now counts at any length when paving lies along 30% and more of its edge; with kerb on both sides it is the tip of a
  taper or a kerbed strip and stays.
- **A triangle may show in several pieces and in crumbs** under 0.3 m2 (the raster breaks a 0.2 m sliver into bits):
  it takes what the piece it shows most in becomes.
- **Only asphalt is turned** (the tiles' red under 0.35, as the ground shader tells asphalt from setts). The first
  full run would have turned strips of setts along the kerb into slabs (-414,542 by a cycle track, 1237,1607): the
  sett strip along the kerb belongs to a Copenhagen pavement. 167 pieces (441 m2) fell out with this rule.
- **The triangles beside a parted one are parted too** (`mend`). A part's new corner lies inside an edge its
  neighbour still has whole (a T-junction), and the seam showed as a pale hairline: along the road's middle line at
  -1065,-1641 in the first after picture. Every triangle in the nine tiles round with such a corner within 2 mm of
  one of its edges is parted at it, from the corner to its far corner.
- Written until it turns 0 (three runs: 9,639 triangles, 59, 0): 4,840 m2 of triangles in 338 tiles; 4,226 triangles
  parted and 15,165 more made by the mending in the first run; of its 4,830 m2, 3,290 became slabs at 4.5 cm, 779
  cycle track, 372 slabs at 5 cm, 318 island, 57 pavement, 13 gravel. The area is larger than the pieces' 3,273 m2: a
  triangle's parts under a pavement or an island go with it, unseen. Tiles: 1,916,144 to 1,961,298 triangles (after the setts below), 22.41
  to 22.87 MB. **Left: 338 pieces, 289 m2**, mostly where no kerb segment lies between the piece and the road its
  triangle runs into (a wedge between a row and the carriageway's edge that widens into a side road, 727,-863: half
  of it turned; the asphalt outside the kerb ring on the quay at 354,1501).
- **Round 14's setts are back.** It turned whole triangles whatever their surface: 287 of its 3,118 (117 m2 of 936,
  in 28 tiles) were setts or stone flags, a sett pad across the verge at -272,-1507 among them. They have the height
  and colour again that the tiles of f5b5402 give them (matched by their corners; none had been parted since). The
  kerb script then turned 4 triangles more beside them and nothing after that. 340 tiles differ from the last push.
- tests/kk-surfaces.test.mjs looked at every seventh triangle of stone and gravel for one whose middle lies on a road,
  a house or the water, and found none; with the tiles' new order it found five. Counted in full: 12 before (2.8 m2),
  37 now (7.4 m2): 25 slivers of asphalt behind a kerb row took the gravel beside them and lie inside the carriageway's
  own polygon. The test now counts every triangle and allows 15 m2 a layer and no piece of 3 m2.
- **Traffic keeps off the pedestrian streets** (scripts/pedestrian-streets.mjs, new;
  public/cities/copenhagen/pedestrian-streets.json; mobility.js `pedestrianLanes`). The coverage drive went 350 m down
  Blågårdsgade on its stone flags: the lane graph is made of OpenStreetMap's car streets and has lanes there, and the
  game's cars drove them. What the city's data says of such a street: stone flags, slabs, pavement or gravel lie on top
  along 70% of the lane, and a pedestrian-street sign post (E49 begins, E50 ends: 72 posts in the sign register) stands
  within 30 m of it. Neither is enough alone: 573 car lanes (21.6 km) lie on such paving, Blegdamsvej and Øster Søgade
  among them, and a post stands at the mouth, beside the car street too. The register has no bearing for a post (the
  game turns it to the nearest lane), so the paving tells which side of the post the street is on. From there it runs
  on through a paved link of up to 20 m and through an edge between two stretches. 14 lanes: Blågårdsgade from
  -1187,-611 to -998,-900 (346 m, past the asphalt street that crosses it) and 120 m on Holmen at 1629,-188. The file
  holds one spot on each lane's own line and is read like shut-lanes.json (`markShutLanes`): traffic and the police
  route round, the player drives where he likes. tests/pedestrian-streets.test.mjs.
- tests/kerb-pads.test.mjs: `partAlong`; a road that runs 0.6 m past a kerb row that ends (behind the row paving, past
  its end road, setts on top as they were, no corner left inside a neighbour's edge, a rerun changes nothing); `mend`;
  the synthetic scene compares what lies on top at a grid of 18,600 points before and after; Copenhagen: within 12 m of -1065,-1641 asphalt lies on one side of the kerb only.

**Review round 15 (2026-12-25): blank gables, a way into the pavilions, riders in a row.**
- **One wall, one face** (building-detail.js `analyseBuilding`). Wall triangles are sorted into faces by bins of their
  normal and their offset, then by plane. A wall whose triangles fall either side of a bin's edge came out as two
  faces: the gable end of the park pavilion at 439,-611 is three triangles, one of them 4 cm off the others' plane,
  and neither face was whole under the window in the middle of the wall, so the gable facing the street stood blank.
  On a part with an estimated front a face now joins the largest face in the bins round its own whose plane all its
  corners lie on (15 cm, normals within 1.8 degrees). Over every tenth part of the city: 51,870 faces before, 46,543
  after, 148,233 windows before, 152,331 after. The measured fronts of Helsinki's named buildings are chosen face
  by face and keep their faces.
- **A one-storey front of 4 m and more gets a street door** (facade-renderer.js `createFacade`, `lone`): one for the
  whole part, in the middle of its widest run of wall that takes the doorway whole, and the window row on the other
  walls. It had windows and no way in (a front of two storeys and more has a door a wall; under 4 m the small front
  has its own).
- **Riders queue** (copenhagen/city-cyclists.js `held`, `GAP`). A rider stops for the player right ahead, and each
  one behind stopped on the same spot: three and more on one point behind a standing car (-147,-510). A rider
  standing on the line ahead, the same way round, now holds the next one 1.9 m behind it; they ride on when the first
  does. The riders waiting at a dead end in sight queue the same way.

**Review round 14 (2026-12-25): asphalt behind a kerb row, and tour boats that sailed over land.**
- **Kerb rings in the road hold a paved island, and asphalt on the pavement side of a kerb is paving**
  (scripts/kerb-pads.mjs, new). A kerb row parts small pieces of carriageway from every lane. Two kinds, both seen in
  the coverage drive's frames: kerb rings lying in the road with the road's own surface inside (eight in the
  streets between 497,-503 and 568,-439, the largest 11 m2 at 540,-439), and wedges of asphalt beyond the kerb on the
  pavement (834,-595 by a church; 11 m2 with benches on it at 896,-1404). On a 0.25 m raster of what lies on top, the carriageway
  is filled from the lanes without crossing a kerb row; what the fill does not reach, in pieces of 0.3 to 12 m2 that
  touch a kerb row within 6 m of the driven road, is such a piece.
  - 137 closed kerb rows of up to 40 m2 with such carriageway over 60% of their inside (1,122 m2) get an island of
    their own, cut to the row (1,351 triangles added at the end of their tiles, at the island's 7.09 cm, so
    `liftIslands` paves and lifts them). Their asphalt is part of triangles that run on under the kerb into the road,
    so nothing whole could be turned.
  - 3,118 whole triangles (936 m2) of the other pieces take the paving the piece lies against (slabs, a cycle track,
    gravel: its height and colour), or the island's where kerb runs along 70% and more of the piece's edge (a ring
    with a gap: 987,-1498) or no paving is near. Run three times: 3,107 triangles, then 11, then 0.
  - Left: 2,035 pieces (1,295 m2) whose triangles reach into the driven road, where a kerb row crosses large
    carriageway triangles. They need the triangles cut along the kerb.
  286 tiles changed; no corner of an old triangle moved. Four corners of the new islands lie up to 4 cm outside their
  tile's box in surface-index.json (the box is for streaming; left).
- **The canal tour boats' loop stays on the water** (scripts/tour-route.mjs, new; copenhagen/boats.js). Two frames
  showed a tour boat on land: its bow over a building's roof at 1468,-1148 and its hull beside the car on the quay
  road at 1461,-1078. boats.py snaps the loop's eleven waypoints to open water and joins them with straight legs;
  1,497 m of the 5,593 m lay off the mapped water in 13 stretches (200 m across the quay at x 1475 twice, two legs
  across a block to the waypoint in the canal at 918,30, the quays of the south-west). Every leg that leaves the
  water or comes within 3 m of land is replaced by the shortest way over water 8 m off the land (A* on a 2 m raster of
  `inWaterPolygons`, dearer near the shore), pulled straight where the line is clear; a short trip into a dead end
  and straight back out is cut (the north end lay in a basin behind the quay). 21 points now, 5,851 m, 0 m off the
  water; a second run changes nothing. Only the loop is rewritten in boats.json, as text. A boat comes round at a
  bend and where the loop turns back (its heading eased, as the harbour buses': it snapped to each leg's).

**Review round 13 (2026-12-24, late night): parked cars face the way of their lane.**
- **A parked car leaves a passing car room** (scripts/parked-lanes.mjs `ROOM`). The script dropped a parked car whose
  box touched a moving car's on any lane, to the centimetre: 210 stood within 0.2 m of a passing car's side. One at the
  inside of a bend south of Nyhavn (747,87) was struck by the survey robot, which steers a lane to a few decimetres: it
  stood wedged in the junction for 35 minutes with the traffic jammed round it. Now 0.3 m of room is asked, on the
  straight and through bends (the moving car's box that much wider): 13,065 -> 11,874 parked cars.
  Round 40: the cars a street tree of the pack stands in go too (the trunk's middle inside the car's box, 0.2 m added;
  parked-cars.py keeps off furniture.json, and the trees are not in it): 7 cars, 11,874 -> 11,867. The robot's helper
  saw one on the sett lane at (-844,1017).
- **A parked car stands nose forward at its kerb** (scripts/parked-lanes.mjs, parked-cars.py). 10,753 of the 13,065
  parked cars faced the oncoming traffic of their own side: every row at the right kerb showed its headlamps to the
  car driving past. parked-cars.py picked the right way to face (the traffic of that side) and wrote it as
  `atan2(ux, uz)`, but a car's front is its -Z, as the moving cars': the yaw is a heading as `routePoint` gives it,
  `atan2(-dx, -dz)`, half a turn off. parked-lanes.mjs now turns each car to the nearest lane that runs along it
  within 9 m (on a one-way street both kerbs face the way of travel), and parked-cars.py writes the heading. Only
  the yaw of those cars changed in parked.json; places, paints and count are the same. Seen in the coverage drive's
  frames, which are kept at 848 x 410 from this round on (424 x 205 before).

**Review round 12 (2026-12-24, night): dark strips in stone streets, and a frame drawn in a hidden tab.**
- **Asphalt-coloured strips in stone-paved streets take the stone's colour** (scripts/stone-strips.mjs, new). The
  carriageway strips at 6.8 cm (kk-kerbs.py, kerb-fit.py's cuts) are asphalt-coloured in places where the carriageway
  mapped beside them is setts: dark strips between the setts and the kerb, and the island at 1370,-933 sat in a dark
  frame. A strip triangle that shows is recoloured where the carriageway within 3.5 m is 60% and more setts mapped at
  7 cm and under 5% asphalt mapped at 7 cm. 1,945 triangles in 104 tiles, 2,679 m2 of them to be seen. Only colours
  change. A wide asphalt-coloured piece stays (a first try that judged by the mapped paving alone turned 17,000 m2 to
  setts and spread from strip to strip: recoloured strips count for nothing now, and the strips themselves count as
  carriageway that is not setts).
- **A hidden tab draws one frame when asked** (main.js `bgDrawOnce`). `?bg` steps the game in a hidden tab without
  drawing. The coverage drive's script keeps a small picture of the game every 35 m to be looked through afterwards
  and saw nothing with the tab behind another. It sets `openCityDrive.drawHidden`; the next hidden step is drawn,
  once, and the flag cleared; the script reads the canvas in `afterFrame`.

**Review round 11 (2026-12-24, evening): what Daniel saw while the car drove itself.**
- **A traffic island shows its paving** (surface-tiles.js `liftIslands`). In the surface tiles an island lies 0.9 mm over
  the carriageway (kk-islands.py: inside the road band, where the ground shader paves it). Both are draped over the
  terrain triangle by triangle, each to within 3 cm of it, so on a cambered street the asphalt came up through the
  paving along its own triangles' edges: the island at -710,636 had asphalt inside its kerb for 3 m from its nose, cut
  off on a slant; a 47 m2 one at -582,-1557 was all asphalt; a large one at -280,-1227 was dark jagged patches. After
  draping, an island's vertices are set `ISLAND_LIFT` 4 cm higher and their `terrainY` with them, so the shader still
  reads 7.09 cm. Its kerbstones (16 cm) ring it. 21,800 m2 of island paving in the tiles.
- **Riders ride on through a junction** (copenhagen/city-cyclists.js `extend`). A rider's way on was a street over 4 m
  long. Where a junction offers only a stub (1.6 m between two of its nodes) there was none: the rider stood at the
  end of its street for as long as the camera saw it, and the next one stood on the same spot. Ten stood on one point
  in the junction at -602,-1513 with the traffic locked up round them. 77 street ends in the playable area were such
  dead ends. A stub is now the way on when it is the only one.
- **One walker, one look** (copenhagen/people-looks.js `lookLike`; street-life.js and cyclists.js `dress`). The walkers
  nearest the camera are character models; one who runs, falls, talks or is far off is the plain figure, whose sex,
  hair and clothes came from a draw of its own: a woman who ran from the car turned into a man as she set off. The
  plain figure is now dressed as the walker's character (the models' own colours, `MODEL_LOOKS`), riders too. The near
  and the far crowd also pick the same character on the last quality step (main.js `pick`: both wrap at
  `PEOPLE_RANGE.kinds`; the near ones did not).
- **Three pieces of the model that are no building are not drawn** (scripts/building-slivers.mjs, new). The model has
  a stair modelled step by step along the west end of Sølvgades Kaserne (kk-190--834: 66 slabs 20 cm wide and 8.7 m
  tall); the game drew it as a paper-thin yellow brick house with a door and windows. The script finds the model's own
  parts (no mapped footprint) whose walls are mostly thin tall slabs standing one behind the other: that one and two
  sets of loose needles up to 20 m tall (kk--603--1197, kk-941-566). They join duplicates.json, their fitted
  footprints are switched off in collision-trim.json and their camera walls cut out of kk-footprints.json. Mapped
  buildings with pilasters, round towers and barrel-roofed sheds have thin faces too and stay.

**Review round 10 (2026-12-24): a wreck is turned back into its lane.**
- Round 9 let cars go round a wreck that cannot pull back into its lane; on a one-lane street there is no way round,
  and pulling in as it lies meant a jump (`rejoinLane` took a car up to 63 degrees off the lane's heading and set it
  straight in one step). A wreck in the way is now driven back by hand (mobility.js `straighten`): after
  `WRECK_IN_THE_WAY` 20 s it turns towards the lane's heading at `STRAIGHTEN_TURN` 0.7 rad/s and, when it lies over
  3 m off, edges towards the lane at `STRAIGHTEN_CREEP` 0.9 m/s, until it is within `STRAIGHT_ENOUGH` 0.06 rad and
  pulls in. It never turns into the player, a car or a police unit: it waits for them, and meanwhile the cars behind
  go round where there is room (round 9). Not for one over 12 m off its lane, nor for 1760's coaches (they pull in
  as before). A wreck in nobody's way still stays where it lies.

**Review round 9 (2026-12-24): wrecks nobody went round, one sign listed twice, a campus in one brick.**
- **Cars held behind a wreck go round it** (mobility.js `behindWait`, `AROUND_WRECK`). Round 6 let a wreck with traffic
  behind it drive on after 20 s, where it lies near enough its lane to pull back in (`rejoinLane`: within 4 m and
  within 63 degrees of the lane's heading). One lying across the lane, or further off, stayed, and so did every car
  behind it for as long as the player was near: four of the five jams the coverage drive noted that evening had a
  wreck in them. After `BEHIND_WAIT` 25 s behind a wreck at rest a car now goes round it where the street leaves
  room, up to 4.6 m to the side (a car across the lane is 5.4 m of obstacle; round the player and police units the
  shifts stay at 3.4 m). With no room it goes on waiting: a wreck across a one-lane street still holds it.
- **One sign listed twice** (mapped-furniture.js `dropClashing`): of the 69 pairs of sign posts within 0.35 m, 43
  carry a plate both have, facing the same way (the register lists the sign twice: two no-left-turn discs half over
  each other, two keep-right arrows on one island). The second post loses the plates the first already shows and
  goes when none is left; plates the first does not show move onto its post, stacked under the others, where the
  lowest still hangs 0.8 m up (`LOWEST_PLATE`; two different discs 17 cm apart stood half over each other on Vester
  Voldgade). Signs beside a signal or a lamp post were looked at in pictures and left: they read as a sign on or by
  that post.
- **A campus in one wall colour** (main-parts.js `campusPalette`): the model's wall colours are drawn per building,
  so the 16 numbered buildings of Kommunehospitalet ("Bygning 25", "Bygning 33") stood in six bricks and renders
  side by side. Numbered buildings with under 100 m between them, three and more, take the wall colour of the
  largest of them; roofs stay their own. Before the annexes are painted, so a piece built onto one follows it.

**Review round 8 (2026-12-24): small buildings get a front, and furniture standing in furniture.**
- **A building under 4 m had no front at all.** `estimateFacades` gave one from 4 m up, so a shed, a garage, a kiosk
  or a small house of unknown height stood as a blank box: 2,327 parts inside today's playable circle (1,792 of 1.6
  to 3.2 m, 535 of 3.2 to 4 m), 366 in 1760. They now get a quiet front of their own (facade-data.js `smallFacade`,
  `SMALL_FRONT`; facade-renderer.js `smallFront`): a plain door in the longest stretch of wall that can take it
  whole, a board along every level roof edge, a base, and from 3.2 m one row of windows. 3.2 m is where the far
  shell's shader already painted one row (facade-grain.js), so those windows no longer vanish as you come near.
  Under 1.6 m (a wall, a bin box, a stair) nothing; a wall too low for a 1.5 m door gets none.
- **Furniture standing in furniture** (mapped-furniture.js `dropClashing`, the last of main-furniture.js's tidy-ups).
  The game's own list after all its tidy-ups still had 416 pairs of pieces within 0.35 m of each other inside the
  circle. 135 of them were a loose piece in something else: 16 pairs of bollards, bins on sign posts, signal posts
  and lamp posts, benches through bicycle racks, racks with a post through them, cabinets on a post. Of two such
  pieces the looser one goes (a bin before a bench before a rack before a bollard, a hydrant, a drinking post, a
  cabinet), of two of a kind the second: 131 pieces (53 bins, 24 bollards, 20 racks, 19 benches, 7 cabinets, 4
  hydrants, 2 lamps, a shelter, a drinking post). The 281 pairs left are posts on or beside one spot. A walk signal
  beside a traffic light (118 pairs, 73 of them 15 to 35 cm apart: one real post seen in two photos, drawn as two
  posts side by side) now takes the traffic light's spot, and so do two heads of one kind: one post carrying both.
  Signs beside a signal or a lamp, and two sign posts (69), stay where they are: a plate set on a signal's post
  would hang in its head. Nothing moves further than 35 cm, so furniture-ground.mjs needs no rerun.
- How it was looked at: the dev game kept open in headless Chrome, the car set down with `openCityDrive.teleport`
  and a free camera with `openCityDrive.inspectCamera` (tools outside the repo). Software GL draws a frame in
  seconds; with one frame every 0.6 s the page stays free to load tiles, and a picture is read off the canvas right
  after the game's own frame.

**Review round 6 (2026-12-24): three ways the traffic stood for good.** All three read off the live game with the
new `hold`/`why` fields at the places the coverage driver noted as jams, and reproduced in node (the traffic harness).
- **A bus at the end of its run** stood in its lane for as long as the player was within 60 m and looking: a 14 and
  a 23 by Sortedams Sø (256,-1799) with thirty cars standing round them, a 26 at Peter Bangs Vej. 275 of the path
  ends lie inside the playable circle. Now a bus goes (back to its start, or off the street) after `END_STAND` 20 s
  at its end whatever the distance, and likewise after `STREET_HOLD` 20 s held by the street itself (it does not fit
  ahead), should a path ever misfit again (bus-simulation.js).
- **A wreck** (a car the player knocked, at rest) stays while the player is near and looking, and nothing goes round
  it: six cars stood behind two wrecks on Prinsessegade for a quarter of an hour. A wreck with a car held behind it
  now drives on after `WRECK_IN_THE_WAY` 20 s at rest, where it lies near enough its lane to pull back into it
  (mobility.js stepKnocked, as coaches do in 1760 after 4 s); a wreck in nobody's way stays where it is.
- **Behind a player who stands in the lane** a car waited its turn for good, as behind one at a red light, and so
  did every car behind it. After `BEHIND_WAIT` 25 s (a red light lasts 19 s) it goes round where the street leaves
  room; with no room it goes on waiting.
- Kept as it is: kerb-fit-2070 and kerb-fit-1602 on Nørrebrogade are the pavement the city's kerb register draws
  across side-street mouths and round a refuge; the bus route line (OpenStreetMap's) runs over them, and the paths
  are cut there. kerb-fit.py was not rerun: a dry run today gives 8,580 pieces against the 7,169 in city.pack (the
  lanes and islands have changed since 15 Dec), so a rerun is not a local change. Most path ends inside the map
  have no other stretch of their route beginning within 40 m, so stitching the stretches together would not help.

**Review round 5 (2026-12-24): steep lanes, and a computer's resolution.**
- **No lane steeper than 6 degrees where there is room** (lane-ground.mjs `GRADE`): along the smooth line the heights
  give way to their neighbours for 36 m to either side of a steep step; a lane is smoothed with 36 m of the lanes it
  meets (`NEXT` 24, so a ramp shared by two lanes is spread over both: with 15 m the ramp at Langebro's city end went
  from 8 to 11 degrees); four passes; beside a house the ground may rise 0.7 m (`BY_HOUSE_UP`) but drop only 0.25.
  The list has 13,949 samples. As loaded: 4 kinks of 5 degrees and more (8), 0.31 km steeper than 6 degrees (0.46),
  lean of 4 degrees and more in 8 places (11). What stays steep: Dybbølsbro's ramps (8 to 9.7 degrees), 736,613 at
  Knippelsbro (8.9), a ramp on a building at -450,1244 (8.7).
- **Computers get their resolution back** (frame-pacer.js `measure`, main.js `SHARP`): the adaptive resolution steps
  down when frames take over 18 ms and back up only when they take under 13, and a 60 Hz screen never shows a frame
  under 16.7 ms. So what a computer gave up in its first heavy seconds never came back: Daniel's MacBook sat at
  x0.75 on a x2 screen at a steady 60 fps. The sharpener (adaptive-quality.js, until now phones with `?sharp`) is on
  for computers unless `?nosharp`: once the screen's rate has been held for 10 s it tries a quarter step up and
  takes it back within a second or two if frames come late (a scale that failed twice is not tried again that
  visit). For that the pacer watches a computer's frames without pacing them (`measure`: `calm`, `late`, `frames`
  as on phones; no refresh is skipped, no rate is held). Whether his Mac holds x1.0 is read off his `?fps` line.

- **Buses fit their streets again** (scripts/bus-lanes.mjs, bus-corridors.json). A bus that does not fit somewhere on
  its path stops there for as long as the player is near (bus-simulation.js: held by the street) and the traffic
  queues behind it. The coverage drive stood behind such a queue on Børsgade for twenty minutes: a 31 at 536,476, its
  lane offset right for the carriageway of November and its side now over the kerb kerb-fit.py had cut since. The
  lanes had not been worked out again after any of the kerb, island and road-wall steps: 178 of the 431 paths had a
  place a bus did not fit, 20.9 km in all. Now: the lanes worked out again (the model's road walls count, as in the
  game), which left 425 m where the route line itself no longer fits; there the paths are cut (`cutAtMisfits`: clear
  stretches of 60 m and more become paths of their own, 431 paths are 497, 688 m of path left out). The script ends
  with a check the way the game checks (`misfits`: the whole body every metre and the sweep between): 0 places.
  `--check` only checks. tests/bus-lanes.test.mjs: no pose of any path misfits. **Run it after any step that changes
  the drawn carriageway** (kk-kerbs, kerb-fit, kk-islands, road-walls).
  Open: on bus-only stretches kerb-fit.py has no car lane to tell the road side by and drew pavement across the
  carriageway (Nørrebrogade at -1125,-985: kerb-fit-2070; -1266,-882: kerb-fit-1602; the places busleft finds with
  no way either side). kerb-fit.py should count the bus route lines as traffic; that is a rerun of the ground steps.
- **Reading a jam off the live game**: `openCityDrive.getState()` gives each car its `hold` (what the model says holds
  it), `waiting` (s) and `knocked`, each bus `held` (s) and `why` ('street': it does not fit ahead; 'signal',
  'traffic').
- **`?bg`**: the world keeps going while the tab is hidden: a worker ticks 30 times a second (src/tick-worker.js: a
  hidden page gets no animation frame and its own timers run once a second), nothing is drawn, nothing pauses, and
  `openCityDrive.afterFrame` (if set) is called after each such step. For test drives that must not stop whenever
  another tab is in front.
- **The coverage driver** (kept outside the repo, pasted into the page) had three faults of its own, all found by
  Daniel watching it: it pushed into queues (and so froze a bus it touched), it waited 75 s behind standing traffic,
  and turning round it circled a point it could not reach. It now waits 14 s (a red light), goes round standing
  traffic left or right, turns round forward-and-back, backs up when its target stays off the nose, and calls
  anything under 20 m in 45 s a jam.

**Review round 4 (2026-12-24): the map's edge, loose pieces, the lane's whole width.** Daniel, 12:11: "We need to
cover ALL the map, modern and 1700s", "fix everything you see. No things like: Looked at and left", "Continue until
done even if it takes 30 days". A coverage driver now runs in his browser (gtc-tools/autopilot2.js: every street
once, nearest undriven first; 197 km of through streets inside the playable circle on today's map, 46 km in 1760).
- **A car at the map's edge stood for good.** The playable area is a circle (city.radius, 2,200 m); physics.js stops
  the car 3 m inside it. R (`recoverCar`, main.js `clearLaneSpot`) picked a clear lane spot with no look at the edge,
  so a car that pressed R near it was set down inside those 3 m, where every step, forwards or back, counted as
  driving out: pedal down, speed 0, and R gave the same spot again. Hit three times on drives of the live game
  (2044,-808 on Krudtløbsvej; 2164,-377; -439,2154 on Islands Brygge, the "trap" of rounds 1 and 2). Now a car past
  the margin may move wherever that brings it nearer the middle, and a reset or a picked start keeps `EDGE_ROOM`
  (12 m) from the edge.
- **Loose pieces of the model in the air** (scripts/building-floaters.mjs, new): four of the model's own pieces hung
  with nothing under them (a roof triangle 16 m up in a block at -1384,-571; a 6.5 m box 4 m over the railway cutting
  at -511,1058; a beacon over the sea; a box on a wall). They join duplicates.json, lose their footprints in
  kk-footprints.json (cut out as text) and two leave annexes.json. Two hanging pieces that are mapped buildings (a
  footbridge between two houses at 1155,-2638 and a canopy at 1234,-2665, both 700 m outside the playable circle) are
  as built and stay.
- **Streets level over the lane's whole width** (terrain-lanes.mjs `WIDE`, `RAMP` 15): the first version levelled the
  wheel track; a car a metre off the lane's line still sat 4 to 5 degrees tilted along the rampart. By the lane's
  width 8.45 km leaned; two passes level 13,900 samples and leave 4.13 km (beside water and between houses).
- **lane-ground.mjs is the last word on how a street runs along**: every bend counts now (not only those the load
  steps made), a lane is smoothed together with the lanes it meets most nearly straight on (`NEXT`), and a causeway's
  unraised middle between two raised ends is filled first (`GAP`, `GAP_UP`: 86 samples; Refshaleøen's is level within
  0.2 m, it was a 1.4 m pit and then a 0.65 m dip). As loaded: kinks of 5 degrees and more 8 (182 before round 3),
  6 degrees and steeper 0.46 km (0.94), lean of 4 degrees and more on the wheel track 0.1 km in 11 places.
- Left for the next rounds: lanes steeper than 6 degrees (0.46 km: ramps on buildings at -443,1248, the side street
  up to Torvegade at 731,631, Dybbølsbro's ramps), the kinks at 694,574 and 730,631, -513,-1288, 1488,-1736,
  -1119,1664, 1214,-1106.

**Review round 3 (2026-12-24): the bumps were the game's own.** terrain.pack is smooth along the traffic lanes: 4
kinks of 5 degrees and more between two 2.5 m steps on 710 km of lane (gtc-tools/pitchscan.mjs). The ground the car
drives on had 182, in 149 places (the same scan on `openCityDrive.terrain()` in Daniel's browser, and the same
number from the load steps run in node, gtc-tools/shape.mjs: 4 from the file, 39 after `raiseDryHollows`, 179 after
`levelBanks`, 182 with the bridge decks). Both steps move the ground sample by sample. A low street came out of the
first as a row of steps (a sample under 1.2 m over the water is lifted, its neighbour at 1.25 m is not). The second
raises dry ground within 12 m of water to the land behind it, and a street that passes through that band climbs a
step where it enters it: at Langebro's Amager end the bank stood at -3.9 across a street at -4.6 (the car pitched 4
degrees up, then 8.5 down: the "bump at the bridge" of round 2), and a causeway on Refshaleøen (2079,-650) had both
ends raised 1.4 m and its middle not, a pit 24 degrees steep. The steps also tilted streets: 4 degrees and more
across the car's track on 0.5 km in 94 places as loaded, 0.2 km in 26 in the file.
- **scripts/lane-ground.mjs** (see its header) runs the same steps, walks every lane at its own offset and, where the
  shaped ground bends, lays a smoothing spline through the lane's heights (ramps stay, a step becomes a ramp of
  about 30 m, a short pit a shallow dip) and sets the street level on that line. Three passes: 202 lanes, then 17,
  then 23. It writes **lane-ground.json**: 10,104 grid samples with what to add in cm (8,707 of land, 7.8 ha: mean
  7.7, capped at 150, 30 held to 25 cm beside a house; and 1,397 water samples that carry the quay's height,
  `levelBanks`' shelf, following the land beside them), 52 kB, 13 kB zipped, and the checksum of the height file it
  was made for. main.js adds it right after `levelBanks`, before the ground mesh is built (terrain.js `smoothLaneGround`), and
  leaves it out if the checksum is another file's (`groundChecksum`, taken before any shaping).
- Kinks of 5 degrees and more as loaded: **182 to 8**. Slope of 6 degrees and more: 0.94 to 0.65 km. Lean of 4 degrees
  and more: 0.5 km in 94 places to 0.1 km in 13. The crease sweep's count under streets and pavements went from 3,436
  to 3,330 samples (it applies the list too now). Left: three kinks the file has itself (303,1096; 1512,-1776;
  -1000,1785) and three at Knippelsbro's Christianshavn end, where two lanes meet on a ramp (each lane is smoothed
  on its own). The causeway is a dip of 0.65 m over 40 m now, not level: filling it would be a change to
  `levelBanks` (a strip with no land "behind" it in reach gets no target), which also runs on the 1760 map.
- Not done for 1760 (its lanes were not scanned). Not tried: a slope limit along lanes (round 2 tried one in
  terrain-lanes.mjs on a scratch copy: two lanes meeting on a ramp at Dybbølsbro got a 15 degree step between them).

**Review round 2 (2026-12-24): streets that lean.** A drive on the live site in Daniel's browser (an autopilot on the
traffic lanes, logging the car's roll and pitch) had the car leaning 5 to 10.7 degrees along the foot of
Christianshavns Vold: the street lies on the rampart's flank in the height field. A scan of every lane
(gtc-tools/crossfall.mjs) found the ground 3 degrees and more off level across the car's track on 4.37 km, 4 degrees
and more on 2.2 km in 197 places. New step scripts/terrain-lanes.mjs (see its header) benches those streets level
across, both directions on the street's middle line: 6,595 samples in two passes (5.9 ha, mean 0.11 m, most 0.84 m),
held to 0.25 m beside a house (50 samples: the walls' feet reach 0.3 m into the ground they were built on). Left: 4
degrees and more on 0.2 km in 26 places, lanes beside water (the game levels the banks at load) and a few steep
junctions. Not solved: Langebro's Amager end (267..348, 1108..1192), where the bridge ramp, the rampart and the low
street between them are one height field: the car pitches 7 to 10 degrees there.
Furniture in the same round, from a scan of the game's own list (gtc-tools/clashes.mjs): the city's rack register
lists several racks at one address on one point, drawn through each other (`dropDoubledRacks`: 183 of 9,071 racks
go), and 93 posts, racks, bins and bollards stood within 0.45 m of a tree's trunk (`outOfTrunks`: 91 step 0.9 m out
of it, 2 go). Both in mapped-furniture.js, after `placeBoxes`, mirrored in furniture-ground.mjs.

**"yes" to the two left open, and "keep reviewing" (2026-12-24).**
- **Traffic islands under 4 m2 are left out** (kk-islands.py `SMALL`): 340 of 836 pieces, 793 of 22,621 m2. 496
  islands stay. kk-islands.py, kerb-rows.py, bike-lines.py and kerb-walks.mjs each give the committed files back
  when rerun on the committed data (checked in a scratch copy), so only the islands changed: 111 surface tiles,
  263 kerb rows less (1.6 km), bikeKerb, the walkers' cut, and 62 more pieces of furniture flagged `rd` (29 signs, 15
  traffic lights, 13 crossing lights, 4 lamps, a rack: they stood on a small island). kk-markings.py was not rerun
  (it does not give the committed paint back: the road band has changed since); the paint that lay on the small
  islands is 4.7 m2 in all.
- **Small closed pits in the ground are filled** (new step scripts/terrain-pits.mjs, see its header): 253 pits up to
  1,000 m2 and 0.25 to 3 m deep, 10.7 ha, 30,370 m3, the deepest 2.33 m. The hairpin on Applebys Plads was a bowl
  1.4 m deep (819 m2) and is level. 367 pits under houses and 22 park hollows stay as measured, and so does every pit
  over 1,000 m2 (296). road-walls.json after it: 30 runs new, 25 gone (walls at a ramp's foot now reach the ground).
  Not done for 1760: its dry ditches are closed hollows too.

**Daniel on a computer, 19:11 (2026-12-23): thirteen screenshots from Rådhuspladsen over Langebro to Christianshavn.**
- **A person hit at walking pace did not fall.** `impactSeverity` knocked a walker down from 160 J; a car that pulls
  away 3.6 m from someone reaches 1.4 to 1.8 m/s and brings 80 to 120 J, so the hit was a "stumble": a gesture, and
  the car stopped. The player's car now knocks a person down from 45 J (`SEVERITY.playerCar`: from 1.2 m/s, the speed
  a hit is counted from). Traffic, the police and the bus keep 160 J. In the sandbox the same hit is "down" at 82 J:
  the person falls, lies and gets up.
- **Hygge Folk left the radio** (see the radio paragraph below): four stations, Nyhavn Jazz first.
- **Striped patches of shade.** One 2048 x 2048 shadow map over a box 400 m wide gave texels of 20 cm, and a shadow's
  edge across a pavement came out as a row of scallops. In play the box is 240 m wide now (`SHADOW_HALF.drive`; 400 m
  from above and in the start flight), and a computer that can takes a 4096 map with a softer edge (radius 1.6).
  Texels: 6 cm on a computer, 23 cm on a phone (1024 map, was 39 cm). Building shells cast within 95 m as before.
- **Four cargo bikes in a lane.** 219 bicycle racks stood on drawn carriageway or cycle track. furniture-ground.mjs
  now flags a rack `rd` like the posts and bins: asphalt a metre all round, or placed from a street photo with asphalt
  under its own spot. 526 flagged, 116 of them racks the game still drew. The corrals in old parking bays, within a
  metre of the kerb, stay.
- **Cabinets in the middle of the pavement.** The 1,411 junction boxes come from street photos, a few metres off and
  with no heading. `placeBoxes` (mapped-furniture.js, after `placeBenches`) sets each against a house wall within 8 m
  (665) or 0.7 m behind the kerb within 6 m (375), long side along it, and drops the rest (312: in a square or park,
  in a house or road, at a tree, or a second photo of the same cabinet within 3 m). Median move 2.0 m.
- **A bench in a tree, a person in a tree.** A bench within 1.1 m of a trunk slides along its own seat to 1.7 m from
  it, or goes (`placeBenches`, `trunk`). The square crowds do not stand within 1.1 m of a trunk (`createSquareCrowds`,
  `trees`). `trunksNear` (geo.js) is the lookup both use.
- **A bright blue band across a junction** was src/copenhagen/cycle-crossings.js: a blue quad wherever a cycle track
  met a road, up to 30 m long, guessed from the lanes. The city's own markings are painted from its register
  (kk-markings.py). The file is gone.
- **A brick box in the sky** over a shed by Langebro was a roof dormer. building-detail.js groups roof triangles into
  planes by a key (bins of the normal and the distance from the world origin to the metre), lays a row of dormers
  along a plane's whole range and set each on the first triangle's plane. One key can hold the roofs of two wings in
  line and roofs metres apart behind one another. Each dormer is now set on the roof triangle that holds its spot,
  and left out where its middle or a cheek has no roof under it (tests/dormers.test.mjs: a made-up house with a yard,
  and the real block).
- **Looked at and left.** The two small slabs in the junction east of Lille Langebro are traffic islands from the
  city's register (2.2 and 2.7 m2, kk-helle-661 and -571; 339 of the 836 drawn islands are under 4 m2). Leaving the
  small ones out needs kk-islands.py and the paint under them back (kk-markings.py), and a rerun of kk-markings.py
  today does not give the committed paint (2,955 paint triangles gone, 2,680 new in 119 tiles): find out why first.
  The stepped asphalt patches by Applebys Plads are the surveyed kerb lines of a parking bay (kerb-fit.py pieces of
  osm-way-130333948, kk-kerb-10379). The dip in the hairpin road there is the ramp to the underground car park in the
  elevation model: 1.4 m in terrain.pack, 0.8 m in the game after raiseDryHollows, with a rough floor. The bollards
  along the lawn are surveyed positions.

**"more checks, around the water and in general" (2026-12-23, afternoon).** Daniel was away; the sandbox looked.
- **Checked and found in order.** The running game on today's map: 58,077 pieces of furniture, none in open water;
  45,743 trees, 22 on a bank's edge and none in the water; no start place in water; no lane over open water (the one
  footway over it is Cykelslangen's deck); none of the 366 parked cars drawn there in water. All 14 start places of
  today's map and the 8 of 1760 in a phone profile: no page error, no console error, the pictures in order.
- **Paved quays drawn as rock banks: 31 km of them, both sides of Nyhavn among them.** The game called a bank a quay
  when a mapped road, pavement or house stood within 2 m of the water. The map's pavement polygons stop 3 to 6 m short
  of most of Copenhagen's quay edges (Nyhavn: 4 m); the paving up to the edge is the fill (surface-fill.py), which the
  game's map data does not hold. So 46.4 km of shore was "bare": a rock slope under a wavy paving edge, with no
  granite and no coping. `scripts/quay-shores.mjs` now marks the shore pieces (the 6 m pieces quay.js cuts) with drawn
  paving, carriageway or cycle track within 2 m (scripts/drawn-ground.mjs) and writes their keys to
  `quay-shores.json` (8,405 pieces, 33 kB zipped); main.js loads it, `extractQuayEdges` reads it as
  `land.hardShores`, and those banks are quays. Parks keep their banks. Quay walls 26.0 -> 57.0 km, bare banks 46.4 ->
  15.4 km, park banks 26.7 km as before. Run the script again when the ground by the water or the water changes.
- **The wall's foot folded up over its face, and wedges of the face were missing.** The wall mesh was cut by the
  drape, triangle by triangle. A vertex it put on a strip's diagonal was neither a foot nor a waterline vertex, so it
  stayed at its own height under the street while its neighbours went down to the water: on a quay 3.5 m over the
  water (Frederiksholms Kanal) the dark foot strip stood up over the face in the same plane and flickered, and where
  only one of a strip's two triangles had been cut, a wedge of the face was open to the water. `fitEdgesToGround`
  (quay.js) now cuts the wall's edges where the ground along them bends by more than 10 cm, the pieces share their end
  points, and the mesh is lifted without being cut (`drapeGeometry(..., {maxEdge:0})`). 191,548 triangles in the walls.
- **Paving hung out past the water's edge.** Draped surface triangles were kept or dropped whole. Along both sides of
  Christian IV's Bro the kept ones stood out past the railings as a row of teeth up to 4 m long; on quays the paving
  hung over the wall as a pale ledge under the coping. `clipToShore` (terrain-mesh.js) cuts every triangle with one or
  two corners over open water (in a water polygon, on no bridge plate) at the water's edge and sets the new corners on
  the ground there. Bicycle symbols painted on a track's cut-off part are left out (5 of 6,219).
- **A wedge of open water in the middle of Christian IV's Bro.** The island between its two carriageways is mapped
  as pavement without the bridge tag and has paving on every side, so it had no railing and got no deck plate: its
  paving was dropped as "over water". Paving enclosed like that, with a fifth of it over the water, now gets a plate
  (20 polygons on today's map, 7 in 1760; `userData.enclosed` lists them).
- **Bare banks on terrain take the park bank's profile.** Their own rim stops half a metre under the street (Helsinki's
  flat bare ground lies there). With the paving ending at the water's edge the sea showed through that slot as a thin
  blue line, on both maps.
- **Not done:** the ground under a coping can show as a hairline where the water mask's 2 m cells cut a few cm outside
  the wall face; 146 wall runs under 6 m stand alone at jetty corners and pier ends (looked at eight: none looked
  wrong); the cycle tracks of Christian IV's Bro are drawn a metre wider than the bridge's polygons and are now cut
  to the plates.
- A dev-server trap met on the way: the surface worker kept running the old terrain-mesh.js after an edit until vite
  was restarted. Restart it before judging a change to anything the worker imports.

**Daniel's phone, 13:25 (2026-12-23): back from another app at 30 fps, the phone turned mid-load, a bank with no wall.**
- **"when i switch screens and come back i get lag"** Before: "60 FPS, 217 draws, 0.60M tris, cpu 10.1, 60 cap, x1.25,
  q7". After switching apps and back: "29 FPS, cpu 15.7, 30 cap, x1.00, q8" in the same streets. The frames right after
  a return (and those drawn through the pause card's blur, which is up when he comes back) were counted as the rate the
  streets run at: the pacer halved the rate, the resolution went and the new eighth step was taken and stored for a
  week. main.js `settle()`: for 4 s after the page shows again (2.5 s after a resize or focus, 1.5 s after the pause
  card closes), and while paused or under a menu, no frame is counted and no resolution, rate or quality step is taken.
  A level 8 stored before 23 Dec 17:00 is read as 7 (`learntLevel`). Not reproduced in the sandbox (it cannot put a
  page in the background as a phone does): his next visit says. tests/resume-and-loading.test.mjs.
- **"when you open game portrait and switch to landscape, it takes awhile to stretch"** His screenshot: mid-load, the
  picture still in the upright shape on the left, the rest the page's pale paper. The page is laid out again only when
  the loading code gives it a turn (`await breathe()`), and the longest stretches without one were seconds. Measured
  with gtc-tools/boottasks.py (phone profile, processor slowed 3x, dev build; the line numbers of the yields round each
  long block): 8.5 s createSea, 7.0 s createStreetLife, 4.5 s the terrain's steps, 3.7 and 3.1 s after the trees.
  - Eight more turns between heavy steps (24 in all).
  - quay.js `waterGrid`: an 8 m map of where water is. The bridge railings walked every edge of all 44,000 road and
    pavement polygons with a water test every 1.8 m; now only polygons and edges near water. 1.2 s to 0.65 s here, the
    same railings to the vertex. The quay pass skips the same polygons.
  - crossing-markings.js `kerbSegments`: a kerb row with no crossing beside it is one piece, not a look every 60 cm
    (1,088 km of rows since the morning: 0.7 s).
  - Longest blocks after: 5.2 s createSea, 3.2, 3.0, 2.6 (same slowed profile); loading 65 to 72 s before, 51 s after.
    Still seconds on a slow phone: createSea, createStreetLife, levelBanks and dropWalksThroughBuildings are single
    calls of 0.6 to 1.7 s (unslowed) that would have to be made to work in steps.
  - Meanwhile the page behind the picture is the picture's dark (`html:has(body.booting)`), not paper.
- **"theres a problem with the water there"** (the bridge east of Christiansborg, looking at Børsgraven's south bank:
  17 m of pavement ending in the water with no wall, and a block of wall alone by the bridge). The bank is one straight
  160 m side of the water polygon, a shore was judged once at its middle, and at the middle a road polygon lies over
  the water's edge ("under a paved quay": that polygon's own edge gets the wall), which it does not for the first 17 m.
  quay.js `extractQuayEdges`: a shore is judged every 6 m (`SHORE_STEP`) and joined into panels again; under 12 m of
  bare bank between two quay walls is wall (`BARE_GAP`). About 700 m more wall in the city. And a shore mapped twice
  (the canals are polygons of their own inside the harbour's: 42 of 142 km) gets one wall, not two on top of each
  other: 100 km of wall. Not touched: 46 km of shore are a rock bank ('bare') although the street's own paving reaches
  the edge there (the map's pavement polygons do not); gtc-tools/shore.mjs counts them. tests/quay.test.mjs.

**The start from above, third round: roofs, windows, a sharp map (2026-12-22, night).** Daniel, of the start on a
computer: "Starting still looks cheap, very cheap" (his screenshot: zoomed in on Kongens Nytorv, the ground a blur,
the houses flat-lidded boxes with their courtyards covered).
- **Roofs on the stand-in houses** (`src/far-roofs.js`, tests/far-roofs.test.mjs). A footprint is moved inward (a mitre
  at each corner, `insetRing`) and lifted: the strip between the two rings is the roof's slopes, each lit by its own
  angle to the sun, the inner ring its ridge. How far in: 92% of the way to the middle of a house as deep as the
  footprint's narrow side, at most 7 m, at about 32 degrees (`roofShape`). Footprints lose their steps under 0.6 m
  first (`simplerRing`); the full inset is tried, then a half and a quarter (`roofFor`). **89% of the 16,843 houses
  big enough take a roof**; sheds, low wings and what is left keep a flat lid.
- **Courtyards are open.** The lid used to cover them (only the outline was built). A yard of 12 m² and more is now cut
  out of the lid, has walls of its own, and a house round a yard slopes to the street and to the yard (the yard's ring
  is moved outward, into the house; 235 of the 431 such houses come out sound).
- **Windows on the stand-ins' walls** (`FAR_WINDOWS` in main.js): the plain shells' 2.7 m bays and 3.1 m storeys, a
  casing and dark glass, soft edges, gone with distance (`aWall`: a wall point's height and its wall's height).
- **Built with shared corners** (indexed): four points a corner where there were nine loose ones. With roofs and yards
  the far city is 671,160 triangles on 602,756 points in 63 chunks (read from the running page): 23 MB of buffers. The
  flat-lidded one was about 0.58 M triangles on 1.73 M loose points, 36 MB (worked out from the footprints, not measured).
- **A sharp map for the part in view** (`paintOverviewMap`, `sharpenOverview`; `groundView` and `detailServes` in
  start-overview.js). The whole city in 2048 points is 2.7 m a point. When the view covers under 62% of the map across
  and has stood still for 120 ms (or 0.4 s have passed since the last repaint), the square of ground in view is painted
  again into a second canvas (2048, phones 1536) laid a hand over the first: 0.4 m a point at the zoom of his
  screenshot. Only what lies in the square is drawn. Both maps are freed when the drive starts.
- The map itself: a house's shadow is now exact (the strips its walls sweep along the shadow, filled as one shape; it
  was the footprint stepped every 5 m), trees cast shadows and have a lighter top from near.
- Labels that fall under the welcome card are hidden (they showed through its glass).
- Numbers, test machine: the whole city's map paints in 0.64 s during loading (0.57 before), the far city builds in
  0.16 s; from above a phone profile draws 43 draws and 0.26 M triangles (0.22 M before).
- **Not done:** the real city model from above. Seen from a rooftop the real tiles look far better than any stand-in
  (gtc-out/r10/sky_roof.png). Showing them when the view is near needs the tile streamer to follow the point looked
  at and the stand-ins hidden where a tile has arrived.
- The robot driver, run after this round: one new stop, on a 22 degree bridge ramp on Refshalevej where the car, set
  down from standstill with the softer pull, first rolls back. Not a fault of the street: `ROBOT.stall` 1.2 s to 2 s.
  `driveLanes({only:[i],trace:true})` returns the car's trace on one lane (gtc-tools/robot1.py).

**Daniel's first evening on a computer (2026-12-22, late): camera, shade, pull.** "on computer, the car is way too close
to the screen", "it looks too dark in some areas", "the car maybe starts accelerating super mega fast so things turn
chaotic quick, maybe have a more smooth progression?".
- **Camera.** Not the rig: the wheel. The view from above and the chase camera's zoom listen on the same element, so
  zooming in on the city before the start ran `desiredSpan` down to its closest (36), and the drive began 4.5 m behind
  the car, its tail under the bottom edge. `zoom()` does nothing while the view from above is up. At the default zoom
  the picture is the one of the "lower chase camera" round: the car about 15% of a wide screen's width.
- **Shade.** In the midday look a street in the shade was black: asphalt at 1 to 26 of 255 on screen, parked cars as
  silhouettes. Sky fill 1.12 to 1.3 (the shared value), sun 2.55 to 2.5, grade contrast 1.06 to 1.02 and a slightly
  higher, less blue lift; asphalt 1.3 to 1.38 times the scan (cycle track 1.49, the same ratio as before). Measured on
  the same two frames (Nyhavn start, Store Strandstræde; desktop, shadows on): shaded asphalt 17 and 26 before, 50 and
  56 after (taken with the sky fill at 1.32); sunlit asphalt 63 to 79; shaded wall 111 to 128. Tried first and too much: sky fill 1.55 (shaded and
  sunlit asphalt 71 against 88: the shadows no longer read).
- **Pull.** A keyboard car reached 50 km/h in 1.6 s and 100 in 3.7 s (true speeds; the dial shows 0.7 of them). It now
  pulls like the touch buttons (`PULL` .6 of the engine's 10.2 m/s² off the line; the 140 km/h top stays) and the
  pedal goes down over 0.9 s (`PEDAL`, `car.pedal`; a third of the pull is there at once, so a tap still moves the
  car 0.2 m): 10 km/h after 0.8 s, 50 after 3.0 s, 100 after 6.9 s. Touch: 50 km/h after 3.0 s (2.7 before).
  `gtc-tools/accel.mjs` prints the table. Not retuned for it: job clocks, the police.

**The robot driver (2026-12-22, evening).** Daniel, of bikenyc.netlify.app's "robot cyclist that rode around looking
for places to get stuck": "how do we mimic this?", and "proceed with the rest". `src/robot-driver.js` drives every
traffic lane inside the map with the car's own driving step (`driveStep`) and the colliders the player's car meets,
keeping to the line a car keeps on that lane (`routePoint` with the lane's offset), at 7 m/s with a point 4.5 m ahead
to steer at. Where it makes no way for 2 s it notes the place, what stands there (`world.objects.overlap`, the
footprints), whether the lane's own line runs into a house or only the car's side meets it, and whether the game's
traffic drives that lane (`trafficDrives`: the traffic's own fit test). Then it is set down on the line past the thing
and drives on. It sees the solid world only: no traffic, parked cars or people.
- Run it: `npm run robot:drive` (scripts/robot-drive.mjs; the dev server must be up), or in the game's console
  `await openCityDrive.robotDrive()` (loaded only when called: no player downloads it). tests/robot-driver.test.mjs.
- First run, today's map: **11,293 lanes, 386.7 km, 47 to 66 s** on the test machine. 682 places where a lane is shut
  (661 by a house footprint: courtyard lanes and gateways), **672 of them on lanes the traffic's own test already
  rejects**, so no car drives there. 77 more where the robot ran wide in a bend tighter than the car turns. Furniture:
  none (the earlier furniture rounds hold); trees: 3.
- **Ten places where the game's cars drove through what stops the player**: a house in the lane on Wildersgade (five
  lanes meet it) and on Blegdamsvej, house corners on Alléen, Danas Plads, Henrik Gerners Plads and one unnamed lane,
  the city model's own footprints on Skindergade and Mandalsgade (a 3 m piece 24.6 m high), a tree on Kanonbådsvej
  and on Sjællandsgade. Why traffic took them: its test is a narrower outline every 2 m against the footprints traffic
  knows; the player's car is wider and also meets the city model's footprints and the trees.
- What is done about them: `public/cities/copenhagen/shut-lanes.json` holds the ten spots (on the lane's own line), and
  a lane that passes within 0.8 m of one is marked as not fitting, like a lane through a drawn wall
  (`markShutLanes` in road-safety.js, called beside `markWalledLanes`; the police route round it too): 10 lanes. The
  run after it finds none. To write the list again: `npm run robot:drive -- copenhagen --write` (boots with `?noshut`,
  so the list itself does not hide what it lists), then once more without `--write`.
- Not done: whether each of the ten is a fault of the footprint (a gateway that should be open) or of the lane was
  not judged one by one; shutting the lane is right either way for what is drawn. The job route's own graph
  (game.js) judges walls by itself and was not changed: in the picture taken at Wildersgade the purple line runs up
  to the house's wall, which was not looked into. The 1760 map has not been driven.

**A patch under the cars, the view from above made one picture, and windows on the plain shells (2026-12-22,
evening).** Daniel, from his phone, of the round below: "shadow looks like a spoiler", "can we make the top view nicer?
it looks unfinished, comic", "some buildings are just... sad" (Christiansborg, a grey slab with black rectangles).
- **Cars** (`src/car-shadows.js`, tests/car-shadows.test.mjs). A phone draws no sun shadows, so a car had nothing
  under it, and from the low camera the black rear bumper, the tyres and the bright skid plate read as a slab hung
  behind it. Now a soft dark patch lies on the road under the player's car, the traffic drawn in detail and the parked
  cars near the player (one shared material, one instanced draw for each group), a little larger than the body and
  fading out at its edge. `CAR_SHADOWS.on` is set by main.js each frame: on where the sun casts no shadows (today's
  map), off where it does. The modelled car's rear bumper takes the body paint and its skid plate is left out
  (`upgradeBody`, by node name: Blender is not on the build machine, the model file is as it was).
- **The view from above.** It drew the street as well as the map: the tiles round the start showed as a patch of real
  roofs in a field of plain ones, and Daniel's phone ran it at 43 fps (330 draws, 1.34 M triangles, cpu 19 ms) at the
  street's low resolution. Now, for the draw alone, everything is hidden but the far city's stand-in houses, the houses
  with no model, the map and the sky (`overviewUnder`, called round the render call: the frame's own code shows and
  hides what it always does), and the street's traffic does not move under it. On the test phone profile: 42 to 60
  draws, 0.22 M triangles. The picture is drawn at twice the points a side (`min(devicePixelRatio, 2)`) and goes back
  to the street's own at the start; no resolution or quality step is taken or remembered from above or on the way down.
  The map (2048 px on every device now, drawn in 0.6 s on the test machine during loading) carries each house's shadow
  (its footprint stepped away from the sun the game starts under, as long as the house is tall; laid on once at 34%),
  the 45,000 trees as crowns, a pale quay line round the water, and calmer colours (the look's grade shows a colour
  darker and stronger than asked: the water asked as #4a7890 came out #2b7394). Roofs: the stand-ins and the houses
  with no model take a third less colour and a third of their colour whatever the sun does while `farAbove` is 1
  (`FROM_ABOVE`; a flat roof under a low sun was near black, a tiled one blood red).
- **The card on a short screen** (loading-screen.css, `max-height:400px`). In Brave on his phone held sideways the card
  was taller than the screen and scrolled (363 px of card in 340 px). There the label over the picker and the three
  links are left out and the rows are a little lower: 265 px. Upright phones and desktop keep the whole card.
- **Windows on the plain shells** (`src/facade-grain.js`, tests/shell-windows.test.mjs). What a phone shows on the 89
  big parts that never get window geometry, and on every house past 95 m; a desktop shows them past its detail range.
  A window was one near-black rectangle with stair-stepped edges. Now: a casing, a sill with its shadow line, glass that
  is dark at the sill and carries the sky at the head, a mullion and a transom, the wall's depth in shade along the top
  and left, a blind in a third of them, a darker base course on the house and a string course over the ground floor.
  Edges are a screen point soft (`gBox`, `gBar`); the fine parts fade out with distance before they can shimmer.
- **Storeys from the street** (`shellHeightAttribute` in src/shell-colors.js). The grid counted storeys from each
  part's lowest point, and the city model's walls run on below the ground (4 to 5 m at Christiansborg): the ground
  floor's windows were slivers along the pavement and every part's rows sat at a height of their own. The base is now
  the mean ground under the part (every fourth point; a part that starts above the ground keeps its own), so the
  ground floor has whole windows 1.2 m over the pavement.
- Not done here: window geometry on the big buildings on phones, a new car model, new people.

**The start from above (2026-12-22).** Daniel, after bikenyc.netlify.app (opens with a flight over Manhattan) and
tinyoslo.com (the city from above is the home screen): "You see the map from above and you click where you'd want to
start." Once the city has loaded, the title art steps aside and the welcome card stands beside the whole city seen from
the air. A click or tap on it picks the street to start in, the starting points are labels on it, a drag moves the view,
the wheel or a pinch brings it nearer, and Let's explore flies the camera down to the car in 2.2 s.
- `src/start-overview.js`: the camera's pose (the lens south of the place, 54 degrees down, 320 to 2,700 m from it, a 40
  degree lens), the point of the ground under a point of the screen, the gestures (a press that neither moved 8 px nor
  lasted half a second is a pick), the labels, and the framing of a place in the middle of what the card leaves free.
  tests/start-overview.test.mjs.
- What is drawn (main.js, "The start from above"): the far city's stand-in houses, all of them (`farStart` 0: none cut
  out round the camera; `farCityNow()` builds what is left of them, and before the start they are built 30 ms at a
  time on a timer, no longer waiting for idle callbacks that hardly come while the city loads). Their roofs are tile
  reds and slate greys by house now (one brown-grey for all read as mud from above). Under them a map drawn once from
  the city's own polygons into a canvas (2048 px: water, parks, paving, streets, each house's ground), laid
  0.6 m over the ground; drawn during loading (a third of a second on the test machine), let go with its picture once
  in play. Nothing of the street is drawn meanwhile (see the round above; at first only what lay under the map
  was left out, and a phone's view from above was 1.4 million triangles in 320 draws). The fog stands past the map's far corner (`OVERVIEW_FOG`, set after the look sets its own, every frame)
  and comes back to the look's on the way down.
- A pick: `pickFromAbove` takes the nearest clear spot in a traffic lane within 160 m (`clearLaneSpot`, as R does),
  names it after its street (18,359 of the 25,384 road polygons carry a name), and loads it the way the ‹ › picker
  loads a starting point (`previewStart`). Within 45 m of a starting point it is that starting point. The address still
  names the nearest starting point: a link to the exact spot is not built.
- The card: `#intro.choosing` while the view is open. On a phone held sideways it is one narrow column, not two (it
  covered the city it now stands beside). A hint line under the picker ("Or tap anywhere on the city to start there").
- Not for: an arrival from the other century (it starts by itself), the trailer and frame-by-frame captures,
  `?nooverview`. Both maps have it. Helsinki and Tampere do not (not deployed).
- Checked in the test browser, desktop and phone profile: the view, a pick by click and by tap (Toldbodgade,
  Amaliegade), a drag, the wheel, the ‹ › picker, Enter, the flight down, 1760. A pinch only in the unit test. On this
  machine (software graphics) a starting point 300 m away took 42 s to load beside the view from above; not measured on
  a real phone or GPU.

**A lower chase camera, and the phone's controls as glass (2026-12-22).** Daniel said yes to both after looking at two
other browser cities (notes in the project's status doc). driving-camera.js has the chase rig as data: `DRIVE_RIG` is the
engine's (8.3 m back and 3.3 m up at the default zoom, aiming 3 m ahead of the car at 1.15 m: the car in the middle of
the picture) and stays the default, so the other cities, the 1760 coach and the engine's tests are untouched. `LOW_RIG`
is passed for today's Copenhagen only, and not on an upright phone, where the car would fill the screen's width
(main.js): 6.8 m back, 2.75 m up, aiming 7 m ahead at 1.4 m. The car is a fifth
larger and sits in the lower half; the street and its houses fill the rest. Zoomed right in (desktop, the + button) the
rear bumper is under the bottom edge, as it was with the engine's rig. tests/camera-feel.test.mjs.
On phones the steering buttons, pedals, speed and Get out were cream slabs, 91% opaque, the brightest things in the
picture. mobile-controls.css (last block): a dark tint at 34% with pale signs, no shadow, 10 px lower; Go keeps its
orange at 76%. No backdrop blur (a pass over the canvas every frame on a phone). The top row (money, Menu, the JOB and
RADIO tabs) and the minimap are as they were. Checked on a phone profile at Bredgade, Kongens Nytorv and Nyhavn
(gtc-tools/phoneshot.py) and at the Amalienborg start on desktop; not on a real phone.

**The posts' sets, and what a phone remembers (2026-12-22, afternoon).** Daniel's phone with the test link
`?quality=4&fps` (sun shadows on): "40 FPS, 25.0 ms (worst 25), 268 draws, 0.96M tris, cpu 13.5, 40 cap, x1.00, q5" on
Bredgade. It gave the shadows up again (q5) and still ran at a 40 cap, so sun shadows stay off on phones.
- That visit overwrote the level his phone had learnt (7, where it held 60 on 16 Dec) with 5: a step taken from a start
  the link asked for was stored like any other. Now a start with `?quality=` stores nothing (`QUALITY_ASKED`,
  `rememberLevel` in main.js; tests/adaptive-quality.test.mjs). His phone learns its level again on its next plain visit.
- Profile of the game's own code per frame (gtc-tools/prof.py: iPhone 14 Pro profile, draws stubbed, `?quality=7`, 50 s
  of driving in two places, 2.3 GHz Xeon; the median of a pass swings between 10 and 13 ms with the machine, so only
  the per-file shares are compared). Today's walker, cyclist and traffic changes did not add to it: mobility.js 1.19 ms
  a frame on 15f4d90 (21 Dec, before them), 0.95 on 2f18fb4; city-cyclists.js 0.10.
- The largest piece of the game's own code after three.js itself was the knockable posts: breakable-signs.js 1.36 to
  1.53 ms a frame. A phone has 1,505 sets of them (one per 125 m chunk since 17 Dec, 29,283 posts) and every set was
  stepped and updated every frame, each only to find the car out of reach. Now `breakableSigns.step` steps a set only
  when the car is within 16 m of its box or one of its posts is in motion (`active`), and `update` only the sets with a
  pose to send (`PENDING`): 0.29 and 0.31 ms a frame in two passes (the same passes of 2f18fb4: 1.53 and 0.76).
  tests/breakable-signs.test.mjs.
- What the rest of a phone frame's own code is at that level, for the next cut: three.js drawing 3.5 ms (scene walk,
  programs, buffer state: with the draw calls), mobility 0.95, point-in-polygon lookups 0.86 (the cars' road tests),
  matrices of what moves 0.74, people 0.45, the minimap's redraw 0.34.

**Memory on phones: vertex formats and detailed tiles left behind (2026-12-22).** iPhones still crash and reload
(the page is too heavy), so the first of the three memory steps noted on 15 Dec is in, and a cheap form of the second.

Measured with /home/claude/gtc-tools/geomem.py: phone profile (Pixel 7, landscape), lowest tier (`?quality=7`), dev
server, the bytes live in WebGL buffers (bufferData and deleteBuffer counted) plus the vertex arrays the page still
holds; a start at Nyhavn, then a straight 750 m up Bredgade in six teleports, 12 s at each.

| | start | after 750 m | detailed fronts held at the end |
| --- | --- | --- | --- |
| 21 Dec build | 415 MB | 721 MB (peak 742) | 8.0 M vertices |
| now | 313 MB | 435 MB (peak 450) | 5.0 M vertices |

- **Formats** (src/compact-attributes.js): every vertex attribute was 32-bit floats. Normals are a signed byte a
  component, colours 16 bits a channel (8 bits banded dark stone), the glass mask a byte, the batches' part number two
  bytes: a detailed front's vertex is 24 bytes, was 44. Done in the building worker (building-worker.js, so less is
  transferred too), and for the tile shells' normals and colours (shell-normals-worker.js, shell-colors.js), the quay
  walls, bridge railings and rails. The far city's `aFar` (a building's centre and radius) is whole metres in 16 bits.
  Inside the worker the normals stay floats until its merges are done: converted earlier, three's mergeGeometries
  refused the mixed arrays and no building got its fronts at all (caught by the measurement: 0 batches; the ship's boot
  check fails on that console error too). A batch only takes fronts of the same array types (`batchKey`).
- **Quay walls, railings and rails** drop the page's copy once uploaded (release-cpu.js), as the far city does.
- **A detailed tile well behind** (main.js runTilePass, phones only): a tile kept its fronts until it was 700 m away,
  though they show within 45 to 75 m. One that has its fronts, is more than 240 m off and lies wholly behind the camera
  is dropped; it loads again as plain shells while in range. Without this rule the same drive ends at 521 MB with the
  new formats.

Not measured on a real phone, and not known whether it is enough for the iPhones that crash. Still open: the fronts
are built a whole tile at a time (4 to 5 M vertices for the tiles round the car at the lowest tier, where a few
hundred thousand are shown); building them by 32 m cell near the car is the next step. Street surfaces keep their
float colours (the ground shader tells materials apart by exact colour).

**Walkers on squares, walkers off the cycle tracks, riders through junctions (2026-12-22).** Daniel: "do them all"
(the list of 22 Dec). Three things, all found by looking at where people and riders actually are.

*Single file across a square.* At the Amalienborg start a column of walkers came down the middle of Frederiksgade into
the square. The walk graph has one footway there, the pavement polygons are a strip 5 m wide along it, and every walker
keeps within 0.9 m of its footway's line. `scripts/kerb-walks.mjs` now also writes `mobility.json` `walkWide`: the
footways with drawn paving (scripts/drawn-ground.mjs: not lawn, carriageway, cycle track or house) at least 3 m to both
sides all the way along, and the room on their right up to 7 m. 1,080 edges of the full graph, 33 km of the walkers'
graph (each way counted): Amalienborg, Kongens Nytorv, Rådhuspladsen, Strøget, Israels Plads. The game attaches it
(mobility-pack.js attachWalkWide, before any edge is cut) and mobility.js `walkSpread` gives each walker its own share
of the room to the right of the way it walks, none of it within 10 m of the footway's ends, and nearer the line where a
tree or post stands in its place (`world.objects`). On such a footway open ground counts as walkable (`walkable`).

*Walkers on the riding lines.* OpenStreetMap's cycle tracks are footways in the walk graph, and since the riders keep to
the drawn track (21 Dec) walkers and riders shared a line: 60 km of the walkers' 811 km (each way counted) lay within
0.9 m of a riding line. kerb-walks.mjs cuts a footway where it runs along one (not across: that is the way to a
crossing), so it has to run after bike-lines.py. Now 1.6 km of 746 km. The footways on drawn paving are as long as
before (688 km to 685 km): the pavements kept their own lines. tests/bike-lines.test.mjs holds it under 0.5%.

*Riders jumping at junctions.* A rider's place was its street's line, so at the end of a street it jumped to the next
street's line: more than a metre every 16 seconds of riding (three places, 64 riders, two minutes:
/home/claude/gtc-tools/rider_jumps.mjs), 4.8 m on average, 17.5 m at the worst. city-cyclists.js now rides a curve from
6 m before the street's end to 6 m into the next (`LINK`, a cubic with both headings): no jump left in the same run.
With the riders in the junction for two or three seconds they were in the cars' way more, so two rules came with it:
no left turn or turn back where there is another way on (`keepRight`: a cyclist here turns left in two stages), and a
rider on its line waits up to 5 s for a car across its way (`carAt`, the traffic's cars from main.js), never on the
curve. Seconds a car and a rider overlap, flow harness with riders, five places, 150 s each
(/home/claude/gtc-tools/traffic_riders.mjs): 73.7 with yesterday's riders, 48.9 now. Tried and dropped: the riders in the
cars' obstacle list (cars stopping for riders). It changed the overlap little, because the riders rode into the cars,
and it moved stuck cars from 11 to 17 in a three-place run.

Not done: cars still do not give way to a rider, and a rider on a curve does not give way to a car.

**The traffic counts and the speed limits in play (2026-12-21).** Found while the riding lines above would not attach:
`traffic`, `bikeTraffic` and `speedLimit` had never been attached on today's map either, for the same reason (218 dead
ends dropped at load, every list 218 entries too long, the length check in mobility.js). `mobility.weighted` was false in
the running game and no edge had a `speed`: cars appeared evenly over the streets and kept their own pace everywhere.
The tests and scripts/traffic-harness.mjs never saw it, because they build the graph without that trim. Daniel: switch
them on. src/main.js now passes mobility.js `ROAD_EDGE_LISTS` (all five lists) to trimDeadEndsAtHouses, and
tests/city-pack.test.mjs fails if mobility.json gets a per-edge list that is not named there.

In the running game afterwards: weighted, 43,962 edges with a count (4,291 over 8,400 vehicles a day), 20,401 with a limit
(2,943 at 30 km/h). What it changes, from the flow harness with the game's trim applied, seven places, 72 cars, four
minutes each, the same seed with and without the lists (/home/claude/gtc-tools/traffic_ab.mjs): the cars within 250 m of
a parked player stay about as many (25 to 46 either way), more of them on the counted streets (H.C. Andersens Boulevard
44% to 71%, Østerbro's side streets 18% to 53%), and they move slower: 19 to 26 km/h before, 15 to 22 km/h now (limits,
and queues at the lights of the busy streets). Stuck episodes (no progress for 25 s) 51 before, 37 now; no deadlock
either way. On the boulevard alone they go up (1 to 15 per five minutes before by seed, 13 to 17 now): queues at the
signals, with one car or none still waiting when a run ends. The cyclists follow the cycle counts now too (`bikeTraffic`): round Grønningen
50% of the riders on a track, round Nørrebrogade 77%. Not driven by a person since.

**Daylight as the starting look (2026-12-21).** Daniel, on another builder's desktop video of his own Copenhagen
game: "his looks much better". Side by side in Daniel's Chrome (real GPU, full quality), what that video had and ours
did not was light: a high sun, long shadows, near-black asphalt. Ours started in golden evening, where the sun is at
16 degrees and most streets lie in the shade of their own houses: pale and flat.
- **The game starts on a clear afternoon** (`midday`; weather.js `startLook`). `?look=<name>` starts in another
  (golden, whitenight, night, overcast, rain); T cycles them as before. The trailer keeps its own skies (cinematic.js).
- **Deeper shade in that look:** sun 2.55 and sky fill 1.12 (the shared values are 2.25 and 1.3), contrast 1.06,
  saturation 1.04. The ground's share of the fill is a warm grey (`#8d877a`), which is what a wall in the shade gets
  from sunlit paving. Tried and not kept: sun 2.6 with fill 1.0, where a house front in the shade was a dark blue-grey
  slab.
- **Darker road and pavement** (main-ground.js): asphalt 1.3 x the scan (1.6 before), cycle tracks 1.4 (1.72, the same
  ratio), concrete slabs 0.58 (0.66), unmapped paving to match. Both went down together on purpose: asphalt alone
  would have raised the contrast along every uneven edge between road and pavement.
- **Headlights** (player-car-renderer.js): the beam is 34 m of road fading to nothing (it was 16 m, half as bright at
  its far end as at the car, where it stopped: a white trapezoid on the road). Still no real light: houses and people
  ahead are not lit by it. Lamp pools on the road 0.32 (0.2).
- Not touched: the camera, the panels on screen and the purple route strip (they change how it plays: Daniel's call),
  the car and the people (new models).
- Checked on the software GPU: Amalienborg, Kongens Nytorv and Christiansborg by day at full quality, Amalienborg at
  night, Kongens Nytorv in golden evening (the darker asphalt does not read purple-black there), and two phone-profile
  shots (no sun shadows on phones, so there the change is the brighter sky, sunlit fronts and darker road).
- Test tooling: the commands here share 6 GB. A full-quality desktop page sits at about 4.5 GB, and switching the look
  in it (the sky's reflection map is drawn again) takes it past the limit. Start each look with `?look=` instead
  (gtc-tools/look.py).

**Kerbstones along the city's kerb lines (2026-12-17).** Until now street-life.js laid the stones along city.pack's
pavement polygons (an edge with a road polygon on one side). Those exist where OpenStreetMap maps a sidewalk: 126 km of
kerb in a map with 986 km of registered kerb line, half of it in runs under 20 m, and no longer where the surface data
draws the road's edge (rows lay in the asphalt; a stopgap list of places to skip, `kerbSkip`, lasted one day). Now the
rows are data: `scripts/kerb-rows.py` takes every metre of the register's lines (k101 vejkant, already credited: Kørevej,
the carriageway's edge, 811 km inside the map, and Cykelsti langs vej, a cycle track's outer edge, 175 km; none in
Frederiksberg, where Københavns Kommune's copy of the register stops), looks up the drawn ground half a metre to either side (`scripts/ground_raster.py`, the raster the
sweep uses, now shared) and keeps the metres where the two sides differ and one is carriageway or cycle track. Gaps of
up to 2 m are closed, rows under 5 m dropped: **691 km in 10,600 rows, 81% of it in rows of 50 m and more.** Written to
city.pack as `kerbs` (one list per row, whole centimetres: the first point, then the step to each next one; 0.35 MB
zipped). street-life.js lays the stones along them and lowers them at crossings as before (crossings looked up by 60 m
cell: 79,000 straight pieces).
- Frederiksberg gets no kerbstones (the old rule laid 0.3 km there and along the map's rim, now gone).
- What the lines do not get: 95 km of carriageway kerb run through drawn asphalt (the drawn road is wider than the
  register there; in 58 km the pavement begins within 1.5 m) and 109 km through drawn paving (pedestrian streets, pale
  plazas, private roads the fill paved). No stones there, so a row can stop and start again. (Since 2026-12-22 the
  rows through asphalt are moved to the drawn edge: see "Kerbstones on the drawn road's edge" above.) Cutting the road
  back is not done: kerb-fit.py leaves that asphalt on purpose (a traffic lane runs within 1.2 m of it).
- The mesh (street-furniture.js `createGraniteKerbs`): two sides and a top per piece, end faces only where a row stops,
  turns more than 15 degrees or changes height. With the rows as data the chunks are 150 m and built when the player
  comes within range (170 m on phones, 320 m elsewhere; 520 m before) and let go behind: all of them at once were 0.94 M
  triangles. A phone frame on Kongens Nytorv has 13,000 kerb triangles in 11 chunks (59,000 with the old range).
- The sweep's kerb class now measures the rows as laid: 5 km of 691 with asphalt on both sides (closed gaps).
- `ground-sweep.py --mark-kerbs` and `kerbSkip` are gone.

**Traffic islands, and what stood in the road (2026-12-17).** Counted against the drawn ground, 3,600 pieces of street
furniture and trees stood half a metre and more inside the carriageway (after the game's own rule, which drops what
stands on a carriageway polygon of city.pack): 690 traffic lights, 490 signs, 400 posts, 340 crossing lights. Four in
five stood on the fill's carriageway holes (surface-fill.py: the gaps between road polygons in the junctions).
- `scripts/kk-islands.py`: the register's traffic islands (k101 helle, credited in index.json; 1,011 inside the map; their
  outlines are not among the kerb lines) and OpenStreetMap's island areas beside them (city.pack roads, kind
  traffic_island: 145, all drawn as asphalt until now). An island is drawn where the game's traffic does not cross it:
  what lies within 1.2 m of a lane's path (mobility.json, each edge moved out by its lane offset) is cut away, and an
  island that loses more than 40% is left out (216: the game's lanes do not follow the real ones there). 771 islands,
  2.2 ha, 20,000 triangles at 7.09 cm in a pale paving (c8c4ba: inside the road band, over the carriageway, where the
  ground shader draws pale as small setts; no new band). The road paint on them is taken away (548 triangles; a rerun
  of kk-markings.py brings it back, so the islands run after it). Each drawn island is in city.pack roads as
  `kk-helle-<n>`, kind traffic_island: main-furniture.js keeps what stands on one, kerb-rows.py lays stones round them
  (22 km; 712 km of kerb in all now). `--undo` takes it all out.
- `scripts/furniture-ground.mjs` now also flags `rd:1`: a traffic light, sign, post, lamp, bin, bench or the like whose
  spot and eight points a metre round it are all drawn asphalt (the top layer under the paint). 1,627 items; the game
  drops them (main-furniture.js). Most were placed from street photos a few metres off, or stand on an island that is
  not drawn. Bicycle racks (the corrals in old parking bays), bollards, roadworks and the trees of the parking lanes
  stay: 735 trees still stand half a metre and more inside drawn asphalt, most of them in beds between parked cars
  (the game already keeps trees out of the traffic lanes, tree-trunks.js).
- Not done: the 216 islands under a lane; cutting the islands out of the carriageway triangles (they are drawn over
  them: 20,000 triangles of overdraw); zebra stripes that should stop at an island's edge are cut by triangle, not by
  line.

**Performance (2026-12-17).** Measured on the phone profile with the draws stubbed, lowest quality (`?quality=low`), by
family of what is in view (a probe that walks the scene as the renderer does).
- **A detailed building is shown whole or not at all, and a big one is enormous.** building-batches.js puts a part's
  detail in the cell of the part's centre, tile-lod.js shows it when the part's box is within the band: near any wall of
  Christiansborg (one part, 308 m across) all 272,000 triangles of its fronts were drawn. Of 20,547 parts, 35 have over
  100,000 detail triangles (Panum 333k, Rigshospitalet 278k, B&W Hallerne 183k, the Town Hall 125k), 164 have 50-100k,
  541 have 20-50k; estimated fronts are most of it (58 triangles a window). Two changes:
  - facade-renderer.js: a window's jambs without their top and bottom ends and its head without its top (faces
    nothing sees): 10 triangles a window, 16-17% of a detailed front, on every device.
  - Phones only: building-worker.js does not hand over a part whose detail would be over 60,000 triangles (89 parts,
    none with an authored front). It stays in its tile's merged shell, windows painted on (main.js: `shellOver`,
    `shellOnly`). The junction by Christiansborg, same spot, same level: 1.37 M triangles before, 1.09 M after
    (detailed fronts in view 349k -> 65k). On desktops nothing changes.
  The real fix is still open: split big parts so their detail is shown by the stretch of wall that is near.
- **Terrain on phones in 600 m chunks** (1.8 km before): five chunks of bare ground in view were 81,000 triangles,
  nearly all past the fog; now 32,000 in 18 chunks.
- **Sign and lamp posts on phones in 125 m chunks** (250 m): 47,000 -> 15,000 triangles in view.
- Kongens Nytorv at the lowest level, same spot: 720,000 triangles in 189 draws before, 627,000 in 211 after. The draw
  calls went up by 22 (smaller chunks); his phone was short of vertex work, not of draw calls, when last measured.
- What a lowest-level phone frame is made of now (Kongens Nytorv, 627k): merged building shells 95k (64k of it in
  tiles centred past 250 m), street surfaces ~80k, detailed fronts 58k, boats 62k, terrain 32k+10k, far walkers ~50k,
  trees 30k, wire lamp shades 19k, far parked cars 18k, signal posts 17k, posts 15k, kerbstones 9k. The shells past
  250 m are the next thing to cut (a coarser far level; a new asset).

**A railing down the middle of a bridge, and tall buildings without fronts (the same evening).**
- src/quay.js `buildBridgeRailings`: a slot of water up to 4 m wide between a tagged bridge deck (`Silta`) and paving
  mapped beside it was already decked over without a railing on the tagged deck's side. The paving's own edge along the
  slot kept one: on Holmens Bro the two cycle tracks, mapped 2 m off the carriageway, each stood between two railings,
  one of them between the track and the cars. An untagged deck now leaves that edge bare too when what lies across the
  slot is a tagged deck. Two pieces of untagged paving across a slot (a jetty along a quay) keep their railings.
  Checked over the whole map: 9 runs changed, 62 m of railing gone, all at such slots.
- src/facade-data.js `estimateFacades`: a part over 60 m high got no estimated front (meant for masts and chimneys), so
  Christiansborg (one part, 98 m to the top of its tower), the Town Hall, Rigshospitalet and the tall hotels were plain
  walls close up. Now only a slender part (under 14 m across), a church by name or a silo stays plain; 31 parts were
  over 60 m, 18 of them now get a front. On those the guess gives no shop fronts and no balconies, and up to 28 storeys instead of 18.

Also since 2026-11-24: kk-markings.py no longer paints the register's blue cycle fields (`Blå cykelfelt`: drawn solid,
they came out as big blue slabs across junction mouths), surface-fill.py also paves unmapped quays (land within 12 m of
the water and 30 m of a street; Nyhavn's canal head was bare ground), and `bin-spacing.py` keeps one Mapillary bin of
each group within 8 m on the same side of a street (the detector's repeat sightings stood in rows of two and three;
363 of 3,822 dropped).

### Current roadworks (scripts/kk-roadworks.py)

The city's traffic messages (WFS `k101:trafikmelding`, 55 lines on 2026-11-10, with start and end times; CC BY 4.0) list its roadworks.
Each that has not ended by the build date (`--date`, default today; 2026-11-10: 26 of 48 roadworks, demonstrations left
out) gets a row of the knockable red and white barriers (`barrier`, mapped-furniture.js) every 1.3 m in the parking lane
just inside the kerb on the line's side of the road, turned along it, and a cone past each end of a row: a 12 m site at
the start of the stretch and again every 120 m (since 2026-12-23; before, a 40 m site every 100 m, 1,058 barriers, which
read as a fence along the street: "whats with the construction cones and barriers?". 2026-12-23: 26 works, 270 barriers,
48 cones). A barrier is left out within 1.7 m of a traffic lane's
centre line (so no lane, job, race or saga route is ever closed), on a parked car, in a house or the water. Every item
carries the works' `since` and `until` dates and main.js shows it from the day before the first to the day after the
last (`datedNow`), so a build goes stale only as works end and new ones start: rebuild for fresh dates. parked-cars.py
ignores them (the cars come first); then furniture-ground and indoor-items.

### Playgrounds (scripts/kk-playgrounds.py)

The park register's play and activity items (WFS `k101:dp_lege_aktivitetselementer_p`, 1,223 points) and the city's
playgrounds (`k101:legeplads`, 73) put play equipment where the register has it: our own low-poly models in
mapped-furniture.js (`solidParts`), each kind one solid instanced set pooled near the player: a swing's A-frame with two
seats, a slide, a climbing frame, a spring rider, a timber sandbox edge, and a small football goal for the register's
goals. The register says only "play equipment", so the kind comes from a hash of the item's id (a seesaw, 'Vippe', is a
spring rider). An item stands on park or playground ground (a mapped park or lawn, or within 60 m of a playground) clear
of roads, paths, houses, water, tree trunks and furniture, turned or moved up to 3 m if need be (2026-11: 668 placed,
104 with no room, 30 off park ground); fitness and parkour equipment (196) is not drawn.

### Frederiksberg (scripts/frb-furniture.py, parked-cars.py)

The west of the map is Frederiksberg, its own municipality: Københavns Kommune's registers stop at the border, so it had
only the photo detections. Frederiksberg Kommune publishes these on opendata.dk/city-of-frederiksberg, each CC BY 4.0
(the licence is in the portal's catalogue record: `admin.opendata.dk/api/3/action/package_show?id=<dataset>`). Only the
resources of those datasets are used; the same GC2 server has other tables with no licence, which are not.

```sh
mkdir -p <frb dir> && cd <frb dir>        # outside the repo
D=https://admin.opendata.dk/dataset
curl -L -o skraldespande.geojson $D/7015bce7-e225-421d-bb35-d11dcbf3238e/resource/107d6358-7d72-40e4-b05c-6d82c0283b04/download/skraldespande.geojson
curl -L -o parkeringsautomater.geojson $D/9f6d4e71-b587-4e3d-8907-1a81dac1d9c2/resource/4959ebbe-a41d-43d7-a992-ab97c98ac1e7/download/parkeringsautomater.geojson
curl -L -o legepladser.geojson $D/b5e66c0e-8fe7-4454-8130-90d43d8dcd6b/resource/d006897b-df53-4088-beb8-d493ac48b39c/download/friluftstilbud_legepladser.geojson
curl -L -o multibaner.geojson $D/b5e66c0e-8fe7-4454-8130-90d43d8dcd6b/resource/1539c5e1-ee97-42bb-b9a9-53717e3a105b/download/friluftstilbud_multibaner.geojson
curl -L -o vandposter.geojson $D/b5e66c0e-8fe7-4454-8130-90d43d8dcd6b/resource/46047840-6d07-4228-a7ff-057718719beb/download/friluftstilbud_vandposter.geojson
G='https://gc2ekstern.frederiksberg.dk/api/v2/sql/frederiksberg'
curl -o toiletter.geojson "$G?format=geojson&q=select%20*%20from%20byrum.toiletter_offentlige&srs=4326"
curl -o parkeringspladser.geojson "$G?q=select%20gid,%20ogr_geometry,%20pladstype,%20max_tid,%20max_tid_periode%20from%20mobilitet.parkeringspladser_type_view&format=geojson&srs=4326"
```

| dataset (opendata.dk/city-of-frederiksberg/…) | file | in the map | becomes |
|---|---|---|---|
| Skraldespande (`skraldespande-frb`, surveyed 2014) | skraldespande.geojson | 543 of 1,184 | 450 `bin` (src `frb-skrald`) |
| Parkeringsautomater (`parkeringsautomater`) | parkeringsautomater.geojson | 8 of 25 | 7 `parking-meter` (`frb-automat`) |
| Offentlige toiletter (`offentlige-toiletter-frederiksberg`) | toiletter.geojson | 10 of 28 | 3 `toilet` (`frb-toilet`) |
| Friluftstilbud (`friluftstilbud_frederiksberg`): Vandposter | vandposter.geojson | 2 of 8 | 2 `drinking-post` (`frb-vand`) |
| Friluftstilbud: Legepladser, Multibaner | legepladser.geojson, multibaner.geojson | 10 of 20, 2 of 6 | 50 play pieces, 4 `goal` (`frb-leg`) |
| Parkeringspladser (`parkering_frederiksberg`) | parkeringspladser.geojson | 2,369 of 5,230 strips | 533 parked cars (parked.json) |

`frb-furniture.py` only adds: a bin or parking machine with one within 4 m already (the photo detection of the same
one) is left out, as are the bins the register wants taken down and the toilets inside a house (only the
register's free-standing ones, 'fristå.toilet', get a cabin). Items stand at the
register's point, moved up to 1.5 m off the carriageway, cycle tracks, houses and other furniture. The playground and
ball-court sets are one point per place, so the equipment is ours: five pieces round a playground's point, two goals
round a court's, on clear ground. The parking machines' file also carries SIM and PUK numbers; only the position and the
machine's id are read. `parked-cars.py` takes the parking strips (polygons; cars, disabled, shared and electric bays)
as stretches after the city's, a space every 5.4 m along a strip's long axis. Frederiksberg has no kerb data, so most
streets are still drawn at OSM width and 533 cars fit of some 7,200 spaces. Not used: the electric chargers (no model),
the 3D model (DWG), the parking zones and school districts.

### Trees from the current register (scripts/kk-trees.py)

The tree register (WFS `k101:trae_basis`, updated 2026-09; CC BY 4.0) lists the city's street and avenue trees and its
park, square and churchyard trees with species and planting year: 23,976 in the map (private trees left out). They
replace the 8,786 trees kk-street.py took from the older street-tree export (8,781 of which stand within 2 m of a current
one); OpenStreetMap trees within 4 m of one go (11,016 -> 7,691) and fill-greenery.py plants its groves round them
(15,516 -> 14,076). Heights grow from the planting year as before; a tree with no year (mostly old park and churchyard
trees) gets 9-17 m from its id. 35,318 -> 45,743 trees: the parks and churchyards (Assistens Kirkegård had 350
OpenStreetMap trees, now 2,100) cost up to ~1M more triangles of mid and far crowns in a view over them, the draw calls
stay three BatchedMeshes. The kerbs keep a metre off every tree, so kk-kerbs.py and everything after it run again. The
city's trees detected from aerial imagery (`automatisk_detekterede_traeer_kk_beta`, 343,000 with height and crown, courtyards
included) are not used: seven times as many crowns again.

### Road signs from the city's register (scripts/kk-signs.py)

Københavns Kommune's sign register (WFS `k101:skilte_total`, `skilte_total.json` in `<kk data dir>/wfs`; CC BY 4.0) lists
every sign post with its main plates (`hovedtavle_1`, `_2`, the back `hovedtavle_1_bagside`), their supplementary plates
and the text on them (a speed limit, a zone's number). The standing posts (`Opstillet`) become furniture `sign` items
(`src: 'kk-skilte'`) whose faces are our own drawings of the Danish signs (`src/danish-signs.js`, painted into the sign
atlas at load by `mapped-furniture.js`: white prohibitory discs with a red rim, blue mandatory discs, blue information
plates, zone plates, white supplementary plates with an arrow, a cyclist or lines of text). It draws the commonest ~70
codes: 88% of the standing main plates (90% without the bus-stop plates `SO`, which `movia-stops.mjs` draws as the stop
poles); a post with none of them is left out (2026-11: 13,200 posts with 26,300 plates; 1,400 with no drawn face). A
post stands at its register point when that is clear of the drawn carriageway, the cycle tracks, the houses and the water,
else moved out from the road up to 4.5 m (5,200 moved; 840 with no room, mostly on medians drawn as carriageway, left
out). The register has no bearing: a plate faces the drivers on its side of the nearest road edge (on a one-way street
those along it, a no-entry disc the wrong-way ones; a path sign in a park the walkers on its path), a back plate and the
second plate of a post marked double-sided the other way. A speed plate (C55) shows the limit the game keeps on the road
it faces (`mobility.json` `speedLimit`, from the city's speed lines): 26 of 156 said otherwise. The photo-detected signs
(Mapillary) are dropped wherever the register has signs (100 m cells and their neighbours: 16,500), so Frederiksberg keeps
its 700; main.js's clutter filter for photo signs leaves the register's posts alone. Then parked-cars, parked-lanes,
furniture-ground and indoor-items again.

### How the municipal model becomes houses (scripts/kk-buildings.py)

A city block in the model is one closed mesh, mostly single 3DFACE triangles. The script merges coplanar neighbours into
facets (a wall rectangle is one facet even when its two triangles are a little out of plane), gives each roof plane to
the OpenStreetMap footprint under it and cuts a plane that runs over several houses exactly along the footprint edge,
and lets every wall follow the roof just inside its top edge (a facade belongs to the house behind it, a step wall to
the taller house); a facade running past several houses is cut vertically where their roofs meet. Roof edges and
wall bottoms left hanging in the air (a neighbour the era leaves out, a gap in the model) get a wall down to the next
surface or the ground, unless another wall stands just behind or in front (a bay window, an overhang over a recessed
ground floor). Floor faces high over the ground are kept as ceilings (a passage, under an overhang), so a facade over
a passage does not end in the air. A few houses the model has only as roof and eaves on one side (a hall whose glass
walls were never modelled) get walls along their OpenStreetMap outline where no wall stands within 2.5 m; passages
(a road or pavement running in under the house) and houses open on most of their outline (sheds, canopies) are left
open. Small model-only structures standing in a road or pavement (metro lifts, vent shafts, kiosks) are left out.
An OpenStreetMap house is kept wherever the model's roofs cover less than half its footprint (they are the game's
colliders, so a dropped one stood in the street as an invisible wall).
Houses keep the model's surveyed heights (`abs: 1` in the index): they sit on the game terrain
within ~0.2 m, so neighbours' walls meet exactly; the foot of every wall reaches half a metre into the ground.
In 1760, today's street furniture on the period footprints (station entrances, kiosks, toilets) and statues modelled
in detail are left out, and the ramparts are rebuilt as one smooth earthwork per stretch (`embankment: 1`).
Pass `--faces <file>` (written once with `--save-faces <file>`) to skip re-reading the DXF on reruns.
The model is from 2013: `scripts/kk-demolished.py <bygning.json>` takes out the model-only houses pulled down since
(a piece of a house's roof plan of 50 m² or more that today's buildings cover by under 10%: GeoDanmark via Københavns
Kommune's WFS layer `k101:bygning`, downloaded as GeoJSON in EPSG:4326). It edits the built tiles, the footprints
(kk-footprints.json, fit-colliders' `model-` ones in city.pack) and the ground pads under them, and closes the
neighbours that were one mesh with a removed piece where they now hang open. Strips under 3 m wide (bicycle sheds,
canopies, glazed links) and pieces standing open or lifted over a street or the water (skyways, decks, the model's
stray sheets) stay: GeoDanmark does not register those as buildings. The pieces removed are kept in
`cities/copenhagen/demolished.json`, so after a rebuild `--again` takes them out without the download (2026-10:
267 pieces of 240 houses, 63,000 m²; the Botanical Garden's old research glasshouses, Carlsberg's and Nordhavn's
sheds and halls, Sydhavn's quay buildings). 1760 keeps the model as it is.
`python3 scripts/building-strays.py copenhagen [out.json]` lists stray geometry in the drawn houses and changes nothing:
a roof point pulled 15 m or more out of the house or up over it (spike), or a loose group of triangles 4 m or more
outside the mapped footprint (piece; 132 houses, mostly decks, ramps and basements the map leaves out); parts the game
does not draw (duplicates.json) are skipped. Børsen's and Sankt Johannes Kirke's spires are listed as spikes and are right.
`python3 scripts/building-trim.py copenhagen` (after kk-demolished.py, edits the built tiles in place, a second run
changes nothing) cuts the sheets off the houses named in it: every triangle with a corner more than 15 m outside the
house's mapped footprint is cut to the footprint, so the roof keeps no hole (2026-11: kk-osm-way-67528468 Wakeup
Copenhagen at -590,1458 and the pavilion kk-osm-way-253797399 beside it, kk-osm-way-105951035 at 434,-872,
kk-osm-way-133961765 at 355,-304; nine triangles). A house in its `BLOCK` list is drawn as its footprint pushed up to
the height given: kk-osm-way-1103097512, Locke Aparthotel in Postbyen, whose model was pieces of the old post terminal
spread over 60 x 130 m (32 m as before; the real towers are taller). The `model-` footprints fit-colliders.py had given
the sheets go with them (8, with their collision-trim.json entries and ground pads), as kk-demolished.py does; run
road-walls.mjs after it for the camera's walls. The sixth spike, kk-osm-way-587591587, is half of the hall on
Grønlandske Handels Plads, which duplicates.json already hides.
Checks: `scripts/building-sweep.mjs` (rays from inside every house at a third of its height; a ray that gets out into
the street - open sky joined to the map edge - without crossing a wall means you can see into the house).

### 1760 against the buildings' years (scripts/era-1760-years.py)

Københavns Kommune's building layer (WFS `k101:bygning_kk`, GeoDanmark footprints with the BBR fields; CC BY 4.0) dates
every building standing today (`opfoerelse_aar`; years before 1500 are placeholders). Of the 633 it dates 1500-1760,
616 were already drawn in 1760. The script takes the rest from today's model when 60% of a model house stands on such
buildings and 1760 draws nothing there (2026-11: 14 houses, among them Prinsens Palæ, today's National Museum, which
kk-buildings.py's MODERN names left out, the powder house on Frederiks Bastion, Kommandørhuset and back houses in Nyhavn
and Frederiksstaden), in the period palette with a `model-` footprint. Names the game already takes out by hand (GONE,
HIDE_1760, era.json) stay out: BBR dates Masteskurene to 1746 and Thorvaldsens Museum to 1743 (the coach house
Bindesbøll rebuilt). A later BBR year on an old plot is not an anachronism (the 1728 and 1795 fires rebuilt the centre
on the old plots, drawn as period houses); the script's ANACHRONISMS are blocks where 1760 had no house (Halvtolv in
Christiania, the 1870s blocks on the rampart by Nørreport, houses out on Amager, Operaparken's car park and pavilions,
the 2016 kiosks on Kvæsthusbroen): they join era.json's anachronisms and lose their footprints. Operaparken's paths are
laid as its lawn. `<kk data dir>/wfs/bygning_kk.json` in place of `--again` picks the houses again
(cities/copenhagen-1760/bbr-1760.json).

### Footprints are the houses you see (scripts/fit-colliders.py)

The car, walkers, parked cars and street furniture take the city's footprints (`city.pack` buildings) as the solid houses;
what you see is the model. Run last, after the building duplicates: every footprint gets `cover`, the share of it under
the visible roofs. 1760 drops the ones mostly not covered (today's Opera, BLOX, the Black Diamond and 140 others were walls
in open squares). Today keeps them as plain houses where the model has nothing (`cover` < 0.15: main.js draws a box) and cuts a
partly covered one (a courtyard or back lot taken in) to the part you see. Houses no footprint covers get their own
(`kind: 'model'`, the roof plan 0.3 m in from the eaves, minus the carriageway), so Nyboder's rows and thousands of back houses
are no longer drive-through. Checks: `scripts/collider-sweep.mjs <city>` (walls you hit but cannot see, houses you can drive
through) and `scripts/bridge-sweep.mjs <city> [--fix]` (bridge decks drawn over water with no ground under them; the game
raises the ground under every drawn deck, terrain.js `raiseBridgeDecks`) and `scripts/ground-crease-sweep.mjs <city>
[--raw]` (steps and spikes in the ground under streets and pavements, which showed as crumpled paving). The ground fixes
at load (terrain.js) never lift a sample above the dry ground around it (`raiseDryHollows`: a pond or canal level spread
over a square had lifted single samples 2 m out of Højbro Plads and Gråbrødretorv), and a bank deeper than `maxRaise` is
raised by that much with nothing ending above the ground one step inland (`levelBanks`: no cliff where the raise
stopped, no ridge on the ramparts).

`<kk data dir>` holds the City of Copenhagen registers (CC BY 4.0): `wires.gpkg`, `masts.gpkg`,
`streettrees.json`, `furniture_p.json`, `bikeracks.json` and `save.json` (WFS `k101:fredede_bygninger_save`).

Notes:
- Vite caches the list of public files at start-up: restart the dev server after a rebuild.
- File names must not contain commas (Cloudflare's asset server redirect-loops on them).
- Data requests carry `?v=<build id>` (src/cache-bust.js), so a deploy never mixes with cached city files.

### Kerbstones read off the ground (scripts/kerb-edges.mjs, kerb-edges.json)

Until 26 Dec 2026 the kerbstones followed the city's surveyed kerb lines (city.pack `kerbs`, 19,400 rows, 1,086 km)
laid on ground that comes from another map. Where the two disagreed the rows were cut (kerb-level.mjs, below), joined
(kerb-join.mjs) or had ground painted under them (kerb-pads.mjs), and what was left stood in pieces: 3.2 breaks a
kilometre (a row's end with another row's end up to 4 m ahead of it), a bar of stones alone in a junction, an island
kerbed on two of its sides, and no kerb at all along streets the survey has no line for. Daniel at Nørreport: "kerb is
not continuous", "again, kerbs. Can we find a much smarter system for these? So we avoid this fragmented shit?"

Now a kerb is where the drawn ground itself changes level: carriageway (asphalt, setts) | cycle track | everything
raised (paving, an island, a lawn, land nothing is drawn on). The line is the edge of the surface that shows, read
from the tiles' own triangles: on the edge to the centimetre, as long as the edge, and nowhere the ground does not
change. `laidKerbs` (src/kerb-join.js) lays kerb-edges.json's rows in place of the pack's when the file is there
(`edges`), and a surveyed street's own rows (street-survey.json) as before. The steps:

1. Every edge of every triangle that shows on its own side with lower ground, or none, beyond it (an edge is read
   once, from the surface on top; an edge two triangles of one surface share is inside that surface). Sampled every
   0.5 m: the classes 30 cm to each side must be a pair a kerb belongs between (`worthy`; none against water or a house
   wall). Looking 30 cm out, a sliver of paving between a carriageway and its track gives one kerb, not two.
2. Not across a cycle track's end, not between asphalt and stone that cars drive on (the two rules of kerb-level.mjs).
3. Only along a street or where the city has a kerb: across the driven ground from the edge a car lane is met within
   14 m (a strip of anything else up to 1.5 m is stepped over: a track's kerb has the lane beyond the track), or a
   surveyed row lies within 1.2 m. Without this every sett path in a park and every asphalt yard got stones (99 km).
4. The pieces strung into rows (ends that meet to 2 cm; the stubs a thin triangle's inner edge leaves at a corner go
   first), wiggles under 10 cm taken out.
5. Of two rows side by side within 35 cm the longer stays; a ring round less than 3 m2 of anything but a mapped
   island is a scrap of ground and gets none.
6. Rows whose ends face each other within 0.6 m are one row: two pavement polygons that meet with a step of 20 or
   30 cm left the kerb open 10,000 times.
7. Where a car lane crosses a row the kerb is lowered, 1.6 m to each side (2,133 places); pieces under 1.5 m go.

32,060 rows, 1,235 km (the surveyed rows as laid: 20,446 rows, 1,066 km). 989 km has both a lane and a surveyed row
beside it, 125 km a lane only (Meldahlsgade's pavements, most sett streets, islands' other sides), 121 km a surveyed
row only (car parks, yards). 1.5 breaks a kilometre, 0.85 of them the lowered kerbs at lane crossings (gtc-tools
kerbgaps.mjs). The file is 2.3 MB. kerb-level.json and kerb-joins.json are still fetched and are what is laid if
kerb-edges.json is missing.

Two rules added on 26 Dec, later the same day (32,046 rows, 1,237.9 km):

- **An edge on a triangle a few millimetres high** (`EDGE.thin`, 6 cm). Frederiksborggade by the covered walk had no
  kerb between its roadway and its cycle track ("kerb is not continuous in norreport"). It was taken for a track
  drawn as asphalt; the ground has the track. The roadway's 60 m edge there is the base of a triangle 4 mm high (a
  corner of the outline lies almost on the line and beyond it), so the triangle's middle lies on the track's side of
  its own edge: step 1 looked 2 cm "into" the triangle, found track, and did not read the edge. For such a triangle
  the surface's side is the one it shows on. 987 more edge pieces, 2.5 km more kerb, all of it on long straight edges
  (76 m by the Nordhavn basin, 68 m on Rantzausgade, 45 m by the covered walk).
- **A small ring with a car lane through it** (`EDGE.through`, 25 m2) gets no kerb: nothing a car drives over is
  kerbed all round. One ring in the city. The pale scrap in the sett lane over Israels Plads that the robot's helper
  reported is not one: its ring is open and the lane passes 1.4 m beside it, as beside a small refuge.

- **A hook at a row's end** (`EDGE.hook`, 110 degrees; `tidyRows`): a last piece under 0.8 m that turns back on its
  row. The probe 30 cm beside an edge reaches over the far side of an acute corner and reads half a metre of kerb
  along the wrong edge; strung onto the row's end, it left the row pointing back the way it came, and the row that
  goes on from the corner was not joined to it (the robot's "hooked stubs" and "short spurs turned back"). The hook
  goes and the ends are joined again: 1,322 hooks, 526 fewer rows (31,518 rows, 1,237.6 km).

- **Fair lines** (`EDGE.fair`, `tip`, `jog`, `ease`; `tidyRows`). "random curbs again, the bike path is closed by
  curbs" (Daniel, 26 Dec 2026). The ground is polygons drawn one by one. Where two of them meet along a kerb, one
  starts 15 to 80 cm beside where the other stopped, and the kerb read off their edges stepped sideways there: 15,400
  such steps inside the rows, and 17,400 row ends with a last piece of half a metre turned off the row's line (the
  next polygon's corner). On foot each one is a kink or a spur in the stones. So a kerb is true to 20 cm, not to the
  centimetre: a point within `fair` (0.2 m) of the line through its neighbours goes (102,930 points); a last piece
  under `tip` (0.6 m) that leaves the row's line by more than 35 degrees goes, three at most at an end (8,387); ends
  that face each other afterwards are joined; and a bigger step sideways, a piece under `jog` (0.8 m) between two
  pieces that run on the same way, is eased: the kerb leaves the first line `ease` (1.5 m) before the step and meets
  the second 1.5 m after it, a third of either piece at most (6,065). A corner between two long pieces stays where it
  is. Left: 2,554 turned ends of 47,340 (they are longer than 0.6 m) and the steps over 0.8 m.
- **The ground changes at the edge itself** (`EDGE.in`, `EDGE.hair`; `edgeSegments`). The classes are read 30 cm to
  either side of an edge, so that a sliver of paving is looked over. But where two polygons of carriageway lie one over
  the other, the upper one's edge has carriageway on both sides, and with a pavement or a track within those 30 cm it
  was read as that one's kerb: a second row a hand's width beside the true one, 110 km of them, which the twin rule
  then had to tell apart (the spur in the asphalt beside Nørre Voldgade's track). Now the class 2 cm to either side
  of the edge must differ, or the lower surface must be a hair (under 10 cm: its own edge lies under the upper polygon
  and is never read; 33 m of kerb at (1318,-1782) hang on this). Rows beside another row: 179 km before, 98 km now.

- **A kerb that stops and goes on** (`EDGE.bridge`, `bridgeTo`, `bridgeOpp`, `beside`, `tipLong`; `tidyRows`,
  `joinRows` with `joinCos`, `joinOpp` and a `clear` test). After the rules above the robot's helper counted, on
  ship188, 6,612 places where a row ends and another row's end lies 0.4 to 2.5 m on with no row between, and 6,465
  ends whose last piece, under 1.5 m, is turned more than 50 degrees off its row: where the ground's edge is torn for
  a metre or two. A dropped kerb for cars is 3 m and more, and is cut where a lane crosses, after this; a break under
  2.5 m between two ends that face each other is the ground's seam. Ends up to `bridge` (2.5 m) apart are one row
  when each lies within 40 degrees of the other's own direction, the two rows run on the same way (their ends'
  directions more than 130 degrees apart: not round a corner, which a straight piece would cut), no other row passes
  within 0.4 m of the piece between them, and no station or surveyed street wants no kerb there (`skip`: the lifts'
  walls on the island at Nørreport, where a first run laid stones under them): 1,415 breaks closed. Then a last piece
  under `tipLong` (1.5 m) turned more than 50 degrees goes, unless another row is within 0.4 m of its end (a kerb
  that meets another): 2,678. Not closed: breaks round a corner, breaks with a sideways step, and rows that break at
  a ground tile's border (382 row ends lie on one, e.g. (-338,-600), where the two tiles' pavement edges are a metre
  apart).

- **Which rows stand** (rule 9, `standRows`; `EDGE.meet`, `meetEnd`, `run`, `spur`, `spurTurn`, `corner`). The robot's helper
  at (-394,-365) by Torvehallerne, 26 Dec: "both corners bare for 2.7 m and 7 m", and the rows were in the file. The game
  laid only runs of kerb of 5 m and more and told a run by points shared to the decimetre (street-furniture.js
  `keepLongKerbs`, written for kerbs taken from pavement polygons' edges: a bar of stones alone in the road). Rows read
  off the ground meet their neighbours 0.1 to 0.3 m apart at a corner, a row cut by lanes shares no point with the
  next, and so 4,024 of the file's 22,569 rows (11.9 km) were never laid (my count; the helper's 4,015 with the
  crossings taken into account). On the photograph of the Nørreport area the rows not laid are of two sorts. Rows
  that meet a neighbour (an end within 0.5 m of another row's line: 2,756 of them) are nearly all right: the short
  side of a corner, a row going on after a step. Rows alone (1,268) are right about half the time (the sides of the
  island with the metro stairs between two zebras) and wrong the other half: the seven pieces of 3 to 4.5 m along
  the painted side of the track before the bus bays on Nørre Voldgade, cut by the buses' lanes, where there is no
  kerb at all; a piece across a zebra's end; a piece at a house corner. Length does not tell them apart.
  So the file now holds what is laid and the game lays every row of it (street-life.js: `rows?kerbs:keepLongKerbs(kerbs,5)`).
  The rule, last in `tidyRows`: a row's end meets another row when it lies within `meet` (0.5 m) of its line or within
  `meetEnd` (1 m) of one of its ends; a surveyed street's rows count as neighbours. Rows that meet are a run; a run
  under `run` (5 m) in all goes: 998 rows, as before in the game. Of the rows that meet, three shapes under `spur` (3 m) go:
  a spur (one end against another row's side, turned more than 50 degrees off it, the other end free: 107), a bump
  (both ends on the same row, not closing it: 74) and a ring under 3 m round (a post's plinth: 16). A closed row
  of 3 m and more is an island and rule 5's to judge. Then the ends are set on each other, so the stones meet: two
  ends at a corner both go to where their lines cross, each along its own line, when that point is within `corner`
  (1.5 m) of both and leaves neither row under `least` (7,966 corners); an end on a row's side, on a surveyed row or
  on an end it goes on from gets one last short piece to that point (4,487 ends; the end itself stays where it is: moving it
  would turn the whole last piece, 20 cm over 20 m in the first test). Two kerbs side by side that run the same way
  (a strip's two edges) are not tied at their ends. A row whose only neighbour's end went to a corner with a third
  row is sifted once more.
  Against what the game drew on ship191: of 1,217.9 km drawn, 0.02 km goes (31 places, the longest 2.4 m); 6.76 km
  is new in 2,166 places (35 over 10 m: several rows under 5 m that meet each other; four of them looked at from above in the game, (1011,-312), (-346,-1596), (1232,552), (1690,1240): kerbs round tree islands and along pavements with parking pads, nothing out in the road). Still not laid, and right on the
  photograph: lone sides of small islands (the metro stairs' island at Nørreport). Those want a surveyed row.
  In the game before and after (gtc-out/r57/before, after): the corner by Torvehallerne has its kerb round it, the small
  island at Rådhuspladsen (-504,481) is kerbed all round, the bus layover and the path's mouth are as they were.
  Seen there and not this rule's: a wedge of sett ground torn into the pavement at about (-399,-366), with a bar of
  stones along its edge across the pavement.
  The lists and plots of this step: gtc-out/r57 (kerbdrop.json, the contact sheets on the photograph).

- **No kerb inside a station's structures** (rule 2, `structureRects`, `EDGE.wall`). The metro's hall, stairs and box in
  Frederiksborggade stand on an island the city's ground has 3 m wide; the hall is 4.6 m. Until round 37 every register kerb
  point within 2.8 m of the hall's line was listed in stations.json `noKerb` (23 points), and each broke the rows read
  off the ground for a metre to either side: the open stretch of island between the stairs and the box was left with
  four lone pieces, which rule 9 takes out, so the island had no kerb at all there (Daniel: "kerb is not continuous in
  norreport"). Now nothing is listed along the metro, and an edge inside a hall or a stair well (stations.json `halls`,
  `wells`: {at, yaw, half}, grown by 0.3 m) or inside a box (not grown: the kerb passes along a box's wall) is no kerb.
  That took the two rows out that ran inside the hall under its glass roof (18.5 m and 12 m) and gave the island's
  south-west side one row of 12 m from the stairs to the box.

- **Bare edges between two rows' ends: looked at, no rule** (round 37). The robot's helper listed 996 stretches of 2.5 to
  8 m where the ground's edge runs on bare between two kerb rows' ends (gtc-out/robot/bare-ends-ship190.json; 353 of
  them asphalt against paving). Rule 2b lays no kerb on an edge that faces along its street: the lanes run beside it,
  not across from it. Six of the asphalt-against-paving ones from above in the game (gtc-out/r58/bare): the end of a
  parking bay on the water road (2005,343), where a kerb belongs (a spike of paving with a sliver of asphalt behind
  it: set right in round 38, the street survey's eighth entry, Refshalevej at number 14); an alley's end at a house (-892,161) and a drive's last metres
  before a gate (-449,-1575), an inlet between two paved areas by the kiosks at (791,907), a road's end at a garage
  forecourt (-89,-2195), a pavement corner among small houses (-2091,-612): none of the five looks wrong without a
  kerb, and a kerb across a drive's mouth would. Left as they are.

- **Tails out in the roadway (rule 8b, `roadTails`, round 39).** The robot's helper counted 820 row ends lying
  between carriageway on both sides for a metre or more (gtc-out/robot/kerb-ends-in-road-ship193.json), 707 of them
  setts against asphalt, 599 ending free. Seen from above at (32,387) and (-38,466): where a sett street or quay meets
  an asphalt street, the border between the two grounds runs on past the pavement's tip; further on a lane makes the
  stone "driven" and the kerb stops (rule 2), so the pavement corner's kerb went on 1.5 to 5 m into the street's
  mouth and ended there. A row's last stretch that runs between asphalt and setts (the classes 0.3 m to its sides)
  while its end meets no other row within `EDGE.meetEnd` goes, `EDGE.tail` (1 m) to `EDGE.tailMax` (6 m) of it,
  when what is left is `EDGE.run` (5 m) or more (a shorter rest would not stand as a run of its own: such a row
  stays whole). Not a row that is asphalt against setts all along (a sett square's edge), and not a tail with a
  cycle track on one side: the third place the helper showed, a kerb 4.6 m out into the junction at (-28,497) along
  a patch of track, is still there. 342 tails, 912 m. Against ship194's rows 0.82 km goes in 301 places (45 over
  4 m, two over 10 m at (-888,655) and (1018,719), where a row lost a tail at each end) and 10 m is new in 6 places
  (corners made where a tail used to pass). A first version asked for a car lane on both sides of the tail and
  found 75, none of the three places looked at: those sett streets have no lane of the graph on them. The script
  reads the ground tile by tile here (`fresh`), and needs `--max-old-space-size=3200` now: it stood at 2.56 GB
  before this rule began.

After all of these: 21,372 rows, 1,226.6 km (ship194: 21,368 rows, 1,227.5 km; ship193: 21,369; ship192: 21,374; ship190: 22,570 rows, 1,229.9 km; ship188: 23,670 rows, 1,230.0 km; before it 31,518 and 1,237.6 km).
Against ship188's rows: 0.94 km of them has no row within 0.6 m now (1,116 places, none over 10 m: the turned ends),
1.22 km is new (839 places, none over 10 m: the closed breaks).

Before ship188's two rules: 23,670 rows, 1,230.0 km (31,518 and 1,237.6 km before). Checked against the rows as they were
(/tmp kerbdiff: every half metre of the old rows, the nearest new row): 0.74 km of the old rows has no new row within
0.6 m, in 482 places, 464 of them under 4 m (the turned ends); two over 10 m, the track under Nørreport's roof (meant,
below) and a sett street at (-1194,1252) that had two kerbs 1.4 m apart along one edge and has one. The other way
round, 0.39 km of new row has no old one beside it, 29.5 m of that the track's new kerb.

Known: where the ground's edge is ragged over more than 0.8 m the kerb follows the rags (a jog at a ground sliver by
Torvehallerne, (-432,-478); a wavy edge beside a cycle track at (356,1643)): those want the ground set right, not the
kerb.

### Kerbstones only where the ground changes (scripts/kerb-level.mjs)

"weird curbs are killing me... super out of place" (Daniel, 25 Dec 2026, four times in one walk round Nørreport): a
stub of stones out into the asphalt at a pavement's corner, a kerbed box in the road, rows lying on a pavement. The
rows in the city pack were laid on 22 Dec where the ground differed across the register's kerb lines; the ground has
been redrawn since, and one kind was wrong from the start: the register closes a cycle track's end with kerb, and the
game draws a track as asphalt a shade lighter, so a track's end read as a kerbed box in the road.

`kerb-level.mjs` reads the ground as drawn now on both sides of every row, every half metre: 0.3 and 0.6 m out. A
stone lies where carriageway (asphalt or setts) or cycle track meets something else within that reach. Not laid:
- a row with the same ground on both sides (360 m of stubs in asphalt, 470 m in setts, 2.3 km across or along tracks,
  2.2 km in paving);
- a row across a track's end, told by the track running on 3 m square to the row while it is under 5 m across along
  it (4.1 km: some 1,500 track ends; a wide track's side kerbs stay);
- a tab (26 Dec): the row leaves its line, runs out up to 3 m and comes back within 2.2 m of where it left, by a path
  of 2.5 m or more and at least 1.8 times the gap, straying no more than 1.5 m along the gap's line, and what it goes
  round is driven ground (asphalt, setts in the road, a cycle track) with driven ground beyond its tip too (`tabsOf`).
  60 of them, 350 m of kerb: the register's lowered kerbs and ramps, and places where two of its lines run past each
  other. Each was a kerbed box a metre or two across out in the asphalt; the survey robot met one on Islands Brygge at
  (286.5,1101.2), another stood before an island's nose in a zebra crossing at (1191,1516). The stretch round the tab
  is not laid. Where the row is laid up to the tab on both sides it runs straight on across the gap (16 `chords` in
  the file: two-point rows `applyKerbLevel` adds), so an island's nose or a track's kerb is not left open; elsewhere
  the kerb ends at the tab, as at a lowered kerb. A tab holding paving, an island, a tree's bed or a lawn is a
  built-out pavement and keeps its kerb. So does one with a sign, a signal or a bollard standing in it or on its line
  (furniture.json, `standingThings`): an island whose ground is not drawn. The keep-right sign at (-1179,-294) keeps
  its kerbed ring; the one at (-1216,-292) has stood alone in the asphalt all along, which is the look to avoid.
  Twelve places were looked at in the dev build before and after (gtc r50, kerb-tabs-before/after);
- a row between asphalt and stone that cars drive on (`LEVEL.setts`, `settLanes`; 26 Dec 2026). The tiles hold setts,
  flags, concrete pavers and lighter carriageway as one class, stone, and 9.3 km of kerb lay between it and asphalt.
  Where a car lane runs on the stone within 8 m behind the row, the two are one carriageway in two surfaces and
  nothing stands between them. Nearly all of that asphalt (5.9 of 6.1 km measured) is the ground's base layer, 2 mm
  under a carriageway polygon's asphalt: a gap between the mapped surfaces. In a stone carriageway the gap is where
  cars park. GeoDanmark's aerial photograph (14 places, by the orthophoto workflow) shows marked bays and parked cars
  in every one that can be made out: Meldahlsgade's strip down the middle is echelon parking, the boxes at Nordre
  Toldbod and on Kigkurren are parking rows on a sett square, Dronningens Tværgade's band is a car park, Amerika
  Plads and Bodenhoffs Plads have their cars along the houses. A bay is level with its lane, so the kerb on the
  lane's side goes and the one at the bay's back, against the pavement, stays. A raised island is mapped as one
  (class I) and keeps its kerb. A stone band with no lane on it is a pavement's edging and keeps its kerb to the
  asphalt (0.7 km). 7.3 km is not laid for this. An island test (rays from the asphalt: carriageway on every side =
  island, kerbed) was tried and taken out again: it kept Meldahlsgade's kerbs, which the photograph shows are not
  there. Left: a parking row's sides that face stone with no lane within 8 m keep their kerb (rows out on a square);
- what is left of a row in pieces under 2 m.
A row in paving with carriageway or track 0.9 to 1.5 m out on one side only is that pavement's own kerb, drawn a
little inside it, and stays, unless another row lies on the edge beside it (two rows a metre apart on one pavement).
19.87 km of 1,086 km is not laid; 5,366 rows are cut. Sheets of random stretches of each kind were looked at before it
went live, and the spots in Daniel's pictures in the game.

`kerb-level.json` has, for each row not laid whole, its number in the pack and the stretches laid in centimetres along
it, and the chords across tabs as [x1, z1, x2, z2] in centimetres. `laidKerbs` (src/kerb-join.js) is the one order for the game and the tests: the joins, this file (both count rows
as the pack does), the stations' points, a surveyed street's rows. kerb-pads.mjs reads the rows before this cut (the
file says which stones lie on the ground as drawn; it does not redraw the ground). Rows are not moved: where a row
ran a metre out from a pavement in the asphalt, that edge has no kerb now. Tests: tests/kerb-level.test.mjs.

### No café table in a lane's path (src/copenhagen/cafes.js `clearOfLanes`)

The 46 tables of Nyhavn's north quay (scripts/cafes.py) are each solid as a 1.8 m square. The row's last but one, at the
corner of Toldbodgade, stood 1.87 m from the southbound lane's line: its corner was in the path of every car on that lane,
which stopped there for good ("road") with the street queued behind it (the survey robot: eleven cars, one over 60 s). A
table within `CAFE_LANE` (2.4 m) of a lane line is not set out (main.js, once, on the loaded list, so its guests and the
season's decorations go with it): that one table. Found by walking a car's outline along both lanes against what is
solid in the dev build (gtc tools `lanesamples.mjs`, eval `d5-lanehits`).

### No generated trees on railway land (src/copenhagen/rails.js `onTracks`)

fill-greenery.py plants sparse tree groups on "large open ground that is not a park" (`fill: 2`, 660 trees) so the city has
no bare fields. The largest such ground is the rail yards: 261 of the 660 stood within 8 m of a drawn track, 175 of them on
the rails themselves, and four park trees (`fill: 1`) too. At load `createTrees` leaves out a generated tree within
`TRACK_REACH` (2.5 m) of a track's centre line, and an open-ground one within `YARD_REACH` (8 m): 265 trees. Register
trees are measured and stay (none is within 2.5 m of a track). The pack is not rewritten.

### A bridge over dry ground: Langeliniebroen (src/quay.js `findDryDecks`, src/terrain.js `cutDeckRidges`)

docs/places/langeliniebroen.md has what is there. The foot and cycle bridge over the Østerport rail yard is a 2.2 m strip
of pavement in the map, and the elevation model holds it as a ridge: +1.8 on the line, the yard at -4 twelve metres to
both sides. Drawn as ground it was a paved bank across the tracks (the survey robot's "pale crumpled lump").

- `findDryDecks(data, {ground, wet})` finds pavement tagged a bridge (not a carriageway: cars cannot ride a raised deck),
  60 m or longer, not over water (`findRaisedDecks` has those), where the ground on its centre line stands `RIDGE` (3 m)
  over the ground `SIDE` (18 m) to both sides for 45% of its length, and lies within `FIT` (0.8 m, the median) of the
  straight line between the ground at its two ends: a level deck from bank to bank. An arch or a ramp is left as it was.
  Of the 317 bridge strips in the map 14 stand as ridges (gtc tool `bridgeprofile.mjs --all`); only this one is a level
  foot or cycle deck. The others are carriageways (Tietgensgade's three, Vandværksviadukten, Vesterfælledvej, the
  Langelinie road bridge) or short.
- `cutDeckRidges` (terrain.js, a load step after the stations' beds) lowers the samples within `REACH` (14 m) of the line,
  inside the span, to the side ground: in full to 60% of the reach, easing out to it, and easing in over `ABUT` (9 m)
  from the span's ends so the ground climbs to the bridge's ends as banks. Ground that is no ridge (under 0.6 m over the
  side ground: the service road and Folke Bernadottes Allé where they pass under) is not touched. 335 samples.
- The deck is a raised deck like Cykelslangen's (`setRaisedDecks`, so the player walks and cycles onto it at its ends,
  riders use it, cars meet it as a kerb and pass under it where there are 5.5 m of room), `WIDTH` 6 m wide round the
  mapped centre line, drawn by `buildRaisedDecks` in its own look (`DRY_DECK.look`): red asphalt, rust-brown sides a
  metre deep, broad concrete piers every 26 m that keep off the carriageways (`clear`). Where it lies on its banks it
  stands `LIE` (0.1 m) over the ground, above the paving beside it.
- Walkers stand on the ground (`groundAt`), so the footway along the bridge is left out of their graph (main.js
  `offDecks`): they would cross the yard under it.
- The city's 3D model has the bridge scanned in with the house under it: the white shed by the service road stood 6.6 m
  tall, a fin of it up through the railing and its south side a wedge. `partsUnderDecks` finds a model part whose centre
  is within `UNDER` (1 m) of the deck's edge, where the deck is 3 m or more over the ground, and which is taller than the
  room under the deck. main.js `shedsUnderDecks` hides that part and draws the footprints it covered as plain sheds 3 m
  high in the part's wall colour. A low shed under the bridge (the yellow one, 2.6 m) keeps its model.

### Streets read off the orthophoto (scripts/street-survey.mjs)

Where the city's ground or kerb rows do not agree with what lies in the street, the street is surveyed in its own frame
(s metres along it, t to its right) on GeoDanmark's orthophoto with the game's ground and kerb rows drawn over it
(docs/places/norreport.md has the first one, Nørre Voldgade by the bus layover). `STREETS` holds what was read: the
track's two edges at each cut across it, the true edge of paving that was drawn too wide, the kerb points that are not
laid and the rows laid instead, and the painted bicycles. `--write` repaints the ground tiles (carriageway to track,
slab paving to carriageway; nothing else is turned, and a second run paints nothing) and writes `street-survey.json`.
The game lays its kerbs over the city's after the stations' own (`applyStreetSurvey`, src/kerb-join.js: dropped points
first, so a new row may start on one) and adds its bicycles to cycle-marks.json's. scripts/kerb-pads.mjs reads the
surveyed rows too, or it would pave the turn lane behind the register's kerb again. After a repaint, bike-lines.py is run and
the lines of the edges beside the street are taken from it (the whole city's lines move by decimetres on a rerun since
the ground changed after 23 Dec: 420 edges, 101 of them by a metre or more; not taken yet, they want looking at).
Tests: tests/street-survey.test.mjs.

**The square's corner at Nørregade's mouth** (second entry of `STREETS`, 26 Dec 2026; "street looks bad there", Daniel
at the junction of Nørre Voldgade and Nørregade). The city's ground had a tongue of paving at the square's corner, 5 m
out into the junction and back along Nørregade to a point, with a notch of asphalt beside it; the kerb followed it,
and a signal post stood in the notch. On the photograph (50 px to the metre round (-327.5,-315)) the kerb is a thin
line that runs straight north from the end of Nørregade's stop line, 0.3 m east of the lanes' white edge line, and
turns into the square's north-west edge in an arc; people stand and cross west of it. `road` turns the 41 m2 of slab
paving west of that line to carriageway (the arc is left as a corner: 3 m2 more paving than the photograph shows). An
entry needs no `track`; `raised` turns the raised pavement (8.5 cm in the tiles) as well as the slabs. Afterwards:
station-structures.mjs (the square's outline and its pale lines), kerb-pads, kerb-level, kerb-edges, signal-posts
(the post that stood in the notch stands on the square's paving beside the stop now).

The square's pale lines stop where the paving does, to a quarter of a metre (station-structures.mjs `onPaving`): the
square is known in cells of a metre, and a line laid by the cells ran up to half a metre out over the kerb onto the
asphalt. 233 lines, 4,885 m (235 and 4,939 m before).

A third entry, **Nørre Voldgade under the station roof** ("random curbs again, the bike path is closed by curbs",
Daniel, 26 Dec 2026, on the cycle track along the square at about (-213,-440)). The track runs under the overhang of
the station's big roof there. The city's ground is drawn from the air, so it stops the track at the roof's edge: a
metre of track beside the kerb for 20 m, then none for 8 m (paving out to the carriageway), the kerbs of the two
closed over it in a point, and a bar of stones left alone in the asphalt. From the street (Street View, May 2026) the
track runs through between two kerbs, a bus stop on the carriageway beside it. `track` (with `mouth` over its whole
length: it is paving in the ground) is 68 m2: the street side is the kerb the city has south-west of where it turns
12 degrees and the line on the photograph north-east of that (the kerb row's own line 10 m on, drawn back); the
square's side runs from the track's own edge where the roof begins (3.4 m wide) to the kerb the photograph shows
where the roof ends (2.2 m). `road` with `track: true` (new: a track drawn out past its kerb is turned too) takes the
corner of paving and the tip of the track that reached a metre out over the true line, 3.2 m2. The square's pale
lines are cut back again by station-structures (229 lines). Not known: the track's width under the roof itself (the
photograph shows the roof); it is drawn straight between the two widths seen.

A fourth, **the corner before the Botanical Garden's gate** (Gothersgade and Øster Voldgade; his second picture, the
kerb turning out into the junction by the crossing). The ground had a tongue of paving 2.2 m wide and 2.5 m out into
the junction, kerbed all round, with the signal post on it. From the street the corner is one round kerb. `road`
turns its 6.3 m2 to carriageway along the line from Gothersgade's kerb to Øster Voldgade's; one kerb row runs round
the corner now and the post stands on the pavement.

A fifth, **the island's nose on Nørre Voldgade by Ørstedsparken** ((-449,-173), where the parking lane begins; the
robot's helper on ship188: "a torn, stepped edge about 6 m across", the kerbs hooked and stopping, 3 m with no kerb).
On the photograph (a new one of this spot, 8 px to the metre) the island ends in a tapered, hatched nose before the
first parked car. `road` turns the torn end, 11.8 m2, to carriageway along a straight cut across the island between
its two kerbs; `kerbs` lays the nose's own row, because no car lane lies square to that edge and the ground's rule
(a street's edge) lays none there. The taper and its hatching are not drawn.

A sixth, **the metro's island in Frederiksborggade, from the stairs to its nose** (`paved`, new: carriageway that is
paving, convex rings in the street's frame; only asphalt is turned, with `stone` setts too). The frame is the metro's
own (station-structures.mjs `metro`: s along from the hall's middle, t to the south-west). The city's ground has the
island at t -0.8 to +2.2; the stair is 4 m wide and the box reaches t -1.8, so both stood out over the roadway. Three
things agree on where the north-east edge is. The photograph: the dark roof beside the lift reaches t -2.9. The street
views (Oct 2018 from Frederiksborggade's side, May 2026 from the south-east; looked at, nothing copied): setts as wide
as the structures, a low granite kerb down both sides and round the nose. And the city's own paint, which is in the
ground tiles: the north-east zebra's first stripe begins at t -2.9 (gtc tool stripes.mjs: asphalt from -0.5 to -2.9,
paint from -2.9 to -3.35, then every half metre). So the island is set out to t -2.75 from the stairs' mouth (s 31)
to the nose (s 49.4): 34.4 m2 of asphalt to paving in tile -1_-2, and a surveyed kerb row along it (no car lane runs
there, only buses at t -5 to -6, so the ground's rule 2b lays none). The south-west side is the ground's own (paving
to t +2.55; the first stripe there at +3.55, a metre out: the kerb may lie further out than drawn, not changed).
Beside the hall and the stairs the walls stand at the roadway (street view from the arcade of Frederiksborggade 13):
nothing is set out there. Not built: the island's setts (it is slab paving), the dark roof beside the lift.

A seventh, **Linnésgade's pavement corner at Frederiksborggade**, by Torvehallerne ((-395.2,-356.0), `paved` with
`stone`). The sett street's polygon lay over the pavement's corner in a triangle 3.4 m along the kerb and 2.8 m deep,
and the kerb row followed it in and stopped: a wedge of setts in the pavement and a bar of stones across the pavement
(seen in round 36's pictures of the corner). A street view of Linnésgade (Jul 2018) has the edge straight. 3.7 m2 of
setts in tile -2_-2 are paving; the kerb is one row past the corner to Frederiksborggade's.

An eighth, **Refshalevej at number 14: the notch in the pavement** ((2005,343), `paved`; frame s east, t south). One
of the six bare paving edges of round 37, seen from above. The pavement's edge jogs 3.5 m there, and at the jog a
notch of asphalt 3 m wide and 2.5 m deep was cut into the paving behind a spike of paving, kerbed on one side only.
In a street view (Apr 2026) a gravel drive to Christiania's houses leaves the road there; the game has no drive and
the notch led nowhere. 5.5 m2 of asphalt in tiles 6_0 and 6_1 are paving, the edge steps square and one kerb row goes
round the step (it was two rows ending in the notch). Refshalevej itself has gravel verges and no kerbs at all in
reality: the game's slab pavements along it are the city's surface map, left as they are.

A ninth, **Stormbroen's junction: the cycle track's end pad** ((-31.9,496.4), `road` with `track`; frame s south, t
west). The cycle track along the pavement ended in a pad of track 6 m square, set on its corner, out in the junction
beyond the pavement's tip. The ground has track 2 cm under asphalt, so its outline showed as a thin square on the
road, and a kerb row followed its north-west edge 4.6 m out from the pavement's corner (the robot helper's picture of
26 Dec 2026). East of the pavement's line the pad is carriageway now: 21.2 m2 in tile -1_1.

A tenth, **Vesterbrogade at number 42: the gap between two cycle tracks** ((-1269.2,856.8), `track`). The track from
the south ends in a point at a zebra crossing and goes on 2.5 m further east; a sliver of carriageway lay between,
and kerb row 19215 (5.4 m) went round it, out in the roadway (the robot helper's picture of 27 Dec 2026, checked by
it in a street view of May 2026). 5.9 m2 of it is cycle track now, tile -5_2.

An eleventh, **Banegårdspladsen: a strip of cycle track at the island's tip** ((-677.3,693.2), `road` with `track`).
Kerb rows 13552 and 20232 ran side by side at the north tip of the paved island before the main station, round a
strip of cycle track 1.5 m wide and 4 m long: a kerbed box in the junction (top view of 27 Dec 2026). In a street
view (Sep 2024) the cyclists' crossing there is blue paint on the asphalt and passes the island with no kerb.
4.1 m2 to carriageway, tile -3_2; the island's kerb is one closed row now (21,369 rows; against ship196 one place
differs, 7.5 m gone at (-678,695)). The island's own paving has no kind in the ground reader (it is not `paving`):
a `road` entry cannot turn it, and the test asks only that it is neither road nor track.

Round 42, four more entries, all from the robot helper's pictures:
- **Nørrebrogade at number 9** ((-937.3,-868.4), `road` with `track`): a remnant of the street's cycle track, 2.5
  by 3 m, lay inside the mouth of the sett side street with kerb rows 7178 and 19793 round it, a kerbed triangle
  in the mouth. 5.2 m2 to carriageway, tile -4_-3; asphalt against driven setts takes no kerb.
- **Ved Vesterport** ((-909.3,541.6), `road`): one slab of paving half a metre across between the setts and the
  cycle track; kerb row 15401 began with a hook round it. 0.2 m2, tile -4_1. Left: 1.7 m of kerb along the
  setts' edge to the asphalt at (-908.6,541.2), a row of its own now (a `noKerb` mark needs a kerb point of the
  pack within 35 cm, and the nearest is 1.2 m off).
- **Ingerslevsgade at Krusågade** ((-1218.6,1665.3), along the kerb's own line, s west; `track` and `road` with
  `track`): east of the side street's mouth the cycle track's first 5 m stood back half a metre from the kerb's
  line, with a blob of track up to 0.9 m beyond it. Up to the line is track, beyond it carriageway (the city's
  surveyed kerb, pack row 2922, starts at (-1221.0,1665.6) and runs straight on east). Tile -5_5.
  Not touched: the bulge west of the mouth, which the helper saw end in three steps. It is real. The city's
  surveyed kerb (pack rows 13545 and 2756) goes round it, 0.9 m out between x -1234.3 and -1228.5 with slanted
  ends; the game's kerb follows the ground's raster of it within 0.3 m. An entry that cut it straight was taken
  out again: scripts/kerb-pads.mjs reads the surveyed rows and laid half a square metre of it back on every run.
  Lesson: before a kerb is called wrong, read the pack's surveyed rows at the place (they are the city's own).

### Riders and the player's standing car (src/copenhagen/city-cyclists.js)

A rider waits behind the player's car while it moves. Once the car has stood three seconds (`PASS.wait`) the riders go
round it: 0.6 m clear of its side, the shorter way, at 0.6 of their speed, and back onto their line behind it. A car
they would have to leave their line by more than 3.5 m for is waited for as before. (The test car stood on a pavement
beside a track for 47 minutes on 25 Dec with riders standing at its nose.) Tests: tests/city-cyclists.test.mjs.

### Riders and red lights (src/copenhagen/city-cyclists.js)

A rider stops for a red light where the cars do: its front wheel at the stop line of the street's end (`stopAt`:
lane-model.js `stopGap`, and before the curve into the next street starts). It brakes from the distance it needs
(`STOP`), stands until green, and the riders behind it queue a bicycle's length apart as they do behind the player's
car. A rider already over the stop when the light turns rides on. The light is the cars' own (`signalGreen` on the
street's edge, given as `red` by main.js), so the small bicycle heads on the posts show what the riders obey.
(Daniel, 25 Dec: "can we make them follow the red/green light?") Tests: tests/city-cyclists.test.mjs.

### No bus appears in view (src/bus-simulation.js)

A bus is brought in only where the camera does not look: within 300 m of the player (`BUS_VIEW.near`) a place in the
picture gets none. That held for the buses on their runs; a bus at rest in its bay (`stationBays`) was put in the
moment its bay was free, in front of the camera ("a bus spawned out of thin air there", Daniel at Nørreport, 25 Dec).
Both ask the view test with a bus's reach now (9 m: with a car's 4 m a bus's end stood in the picture as it
appeared); main.js `trafficInView(a,r)` takes the reach. At the start of a game the bays are filled wherever the
camera looks. Test: tests/buses.test.mjs.

### Fronts that are no shops: a gate, a house door (src/copenhagen/shops.js kinds `gate`, `door`)

Between the shops of a street stand gates and house doors; left out, the house's wall is blank there ("in norreport
avoid blank bases", Daniel, 25 Dec 2026, about a wall that in reality is a gate and a stone house with a door). They
are entries of scripts/shops.mjs `SHOPS` like a shop (house, two points, what is there in reality, where it was seen)
with `kind:'gate'` or `'door'` and, where the house shows it, `plate`: its number. A gate is the opening over the whole
front, dark behind upright steel bars between two posts under a lintel. A door is a timber door of two leaves in a
stone frame with a pane over it, in the front's middle. No band, no name, nothing outside, and no way in for the
walkers. The house's guessed ground storey leaves the stretch alone as at a shop. Four so far, all on Nørreport's
south-east side: the gates of no. 80, no. 92 and no. 96, the door of no. 76. A front takes 3 m of one wall
(`WALL.front`), so a house door between two shops with less room than that is not set (no. 92's, no. 94's).

### Torvehallerne's market halls (src/copenhagen/market-halls.js, docs/places/torvehallerne.md)

"Torvehallerne the same, inspect and build" (Daniel, 25 Dec 2026). The city model has each of the two halls as a plain
block 8.9 m high, which the game dressed as a two-storey office with chimneys; the four small sales huts were brick
houses with painted windows; the trees were park trees with crowns over the roofs. Looked at from all four streets
and from between and inside the halls first (the place's page), then built:

- A hall is drawn from its mapped outline (`MARKET_HALLS`, the pack's two buildings): `hallFrame` gives its long axis
  and size. Posts every 5 m, clear glass to 2.7 m with the stall behind each bay built (below), a sign band with a
  made-up stall name a bay (`HALL.names`; `board` of shops.js), grey panels to the eaves at 5 m, doors that stand
  open (below), a roof slab with three glazed lanterns. The model's parts of the same ids are not drawn
  (`placeHidden`, set before any tile is loaded); the mapped footprints stay solid: the halls are not walked into.
- A pale parasol with a picnic table under it every 6.4 m along all eight walls; each table is solid.
- The sign column at the open market's mouth on Vendersgade, square to the halls, a red disc on two faces.
- The four huts (`MARKET_HUTS`): their mapped footprints are marked `gone` before the houses are built
  (`hideMarketHuts`), and each is drawn as a dark kiosk with an open lit counter and a green awning on every side,
  solid. They are the flower shops at the Israels Plads end ("at the israel plads end there's some flower shops",
  Daniel, 26 Dec 2026): "BLOMSTER" over each long side, and two tiers of buckets before it, a bunch in each that opens
  upward (`MARKET.flowers`, eight colours).
- `hallTrees`: the unnamed mapped trees within 16 m of a hall get a plane's name and 5.4 m of height, a pollard's.
- The fruit and vegetable market between the halls ("in the middle at torvehallerne there's a fruit and veggie market,
  a huge one between the two halls"; `MARKET`, `marketPlan`). Two rows of stalls back to back down the middle of the
  22 m, the sellers in the spine between them, each stall facing a hall across an aisle. The stalls stand side by
  side (3 m wide every 3.14 m) from 5 m inside one end of the halls to 5 m inside the other, with one stall's place
  left open in the middle as the way across: 24 places, 22 stalls (a stall with a mapped tree in it is left out). A
  stall is a table of twelve crates sloping toward the buyer, three more crates on the ground before it, a cloth to
  the ground, four posts and an awning with a valance, cream and green by turns; a seller at every stall and a buyer
  at every other (the shop people's instanced figures). Each stall is solid. A mapped bench, bin or bicycle rack on
  the island of stalls is left out (main-furniture.js, `inMarket`). Positions come from the halls' outlines alone.
  Not seen: the market's real layout, stall by stall (the visitors' panorama between the halls is of January 2016,
  with no stalls out).

**Fruit and vegetables piece by piece (src/copenhagen/market-produce.js).** "add vegetables and fruits for real.. not
this roblox shit" (Daniel, 27 Dec 2026): a crate's content was one flat coloured square. A crate now holds a heap of
single pieces of one of 29 kinds (`KINDS`): apples, oranges, clementines, lemons, pears, tomatoes, potatoes, onions,
peppers in a pile with a second layer on the first; cucumbers, courgettes, aubergines and leeks lying side by side;
carrots with their tops, the tips to the buyer; hands of bananas; heads of lettuce, cabbage, cauliflower in its
leaves, broccoli; melons and pumpkins; punnets of berries. The three crates on the ground before a stall hold the
large things (`MARKET.big`). The crate's floor is drawn in the shade of its kind (`fillColour`), 8 cm under the rim,
so the heap stands over the rim.

- Every piece is an instance of one of eleven small shapes (`produceShapes`: a round piece is 80 triangles, a small
  or lying one 32, a carrot 12, a banana 50, a head 80 with its points pushed in and out and shaded by its faces),
  one draw call a shape, a colour an instance (`produceBatch`: `heap` lays a crate's worth, `piece` one thing).
  Heaps come from a seed, so they are the same on every load.
- Cost: about 7,100 pieces and 350,000 triangles for the 22 stalls' 330 crates. The market is in four parts and each hall's
  goods in four more, each part a `THREE.LOD` with an empty far level: produce is drawn within 75 m (`MARKET.range`),
  a hall's goods within 50 m (`INSIDE.range`), and a part out of sight is culled. On a phone (`coarse`) the pieces
  are a third larger and the second layers thinner: about half the pieces. Nothing here casts a shadow.

**Open doors and the halls' insides.** "doors should be open to the halls and you should be able to see inside, but
not enter. See the stalls" (Daniel, 27 Dec 2026): each bay was a painted room on the pane and the doors were closed
blue glass, with walkers stepping into them.

- Doors (`hallDoors`, `doorAt`): the walkers' network ends at the halls' walls in twelve places, which are the real
  doors: one in the middle of each end, and two in each long wall, 11.6 to 12.2 m and 40.4 to 40.9 m along the 51 m.
  The doors are there now: the third and the eighth bay of a long wall, each door 1.1 m towards the wall's nearer end
  within its bay (`HALL.door.out`), and the middle bay of an end. A door stands open: no glass across the way in,
  its two leaves folded back into the hall. The parasols keep clear of the doors as before.
- Glass: the panes are clear (`HALL.glassClear`, 20%), drawn after everything else, no shadow.
- Inside (`INSIDE`, `GOODS`): a floor 11 cm over the ground (over the pad the ground tiles lay under a house), one
  aisle 3.2 m wide down the middle from end door to end door, a way across between each pair of side doors, and a
  stall behind every bay of the long walls that is not a door: 16 a hall. A stall has a counter on the aisle with
  three displays on it and a dark beam over it with the stall's name (the same name as on the band outside that
  bay), a table in the middle with two displays, a low counter against the glass with two (what shows from the
  street), a counter along a way across or an end wall, a wall with three shelves of boxes towards the next stall,
  six lamps on cords, a seller, at every other stall a buyer in the aisle. What a stall shows goes by its name:
  cheeses in wheels, fish on ice, loaves, bottles, bowls of spices and olives, trays, tins, cakes, pots, buckets of
  flowers, heaps of fruit. All made-up goods, no real stall's.
- Inside is lit by its lamps as well as the day (`INSIDE.lit`: the materials glow a little) and takes no shadow from
  the roof. Nothing inside is solid: the hall's footprint is, so nobody walks in, the player neither.

Not built yet: setts (the ground between the halls is slab paving), the planters, people at the tables.

### Israels Plads (src/copenhagen/israels-plads.js, docs/places/israels-plads.md)

"also work on israel plads, this is not how it looks like irl. It has a football court, some concrete steps, the
benches go in a circle around the trees, etc. Pls check" (Daniel, 27 Dec 2026). The game had a flat paved square with
the court as a round lawn, four goals in the grass, single benches by the trees' places, four white huts, and a wide
blue pool where the creek is. Looked at first (the place's page: two orthophotos, street views, a visitor's panorama,
the architects' description), then built:

- **The ball court.** The map's own pitch outline (`PLADS.court`) is the pale court; the dark rubber ring round it and
  the cage's line are read off the orthophoto (`PLADS.ring`, `PLADS.cage`). White lines: the edge, a halfway line, a
  middle circle, and at each of the two register goals on the court's long line a lane, its half circle and a
  three-point line, with a basket on a post over the goal. The cage is slim bars 3.2 m high on a smooth line through
  the read points (one quad a metre, a bar every 20 cm from a small texture, a rail at head and foot, a stouter post
  every 3.2 m), open at three ways in: where the map's footway crosses the line, across the court from it, and towards
  the halls. The cage is solid between the ways in.
- **The skating bowl.** The map's second pitch (`PLADS.bowl`): pale concrete with a rim, a ring and a round island.
- **Round benches.** At each of the twelve trees (`PLADS.planters`, each the map's own tree to half a metre): brown
  gravel in the round hole and a wooden bench on its rim, 45 cm high, solid.
- **The two folds** (`PLADS.folds`, `foldFrame`). The floor rises from the street's edge to a crest and comes down to
  the floor again in wide sitting steps that fan out from the fold's tip: west along Rømersgade towards the park (2.2 m
  at its end, six steps), east towards Vendersgade (1.8 m, five steps). The crests are the elevation model's own
  ridges. A rust-coloured wall closes the far end, with a railing where it is over half a metre.
  - A fold is walked. Its top is a raised deck (`pladsDecks`, terrain.js `addRaisedDecks`): the player comes onto it at
    the foot of the steps or at its tip, goes up step by step (each under 45 cm), over the crest and down the plane,
    and cannot step off the high end. No car gets onto a fold, and nothing passes under one (none is over 2.25 m).
  - The elevation model holds both folds as smooth mounds 9 m wider than the folds. `levelGround` (terrain.js) brings
    the ground under and round each fold down to the floor's level before anything is built on it, so the floor's own
    paving lies flat under the fold.
  - The walkers' graph has no footway across a fold but a spur to the west stair house; the folds' outlines are added
    to the houses that `dropWalksThroughBuildings` clears, so no walker walks inside one.
- **The creek.** The map has the creek as water: a thin triangle from the west fold's tip along the foot of its steps
  to the park, and on down the bank to the lake. As water it was a pool 6 m wide that the player swam in.
  `takePladsCreek` takes it out of the waters before the sea and the ground are made, and it is drawn as a sheet of
  water on the floor, with eleven stepping stones beside it.
- **The four stair houses** (`PLADS.houses`): the mapped footprints are marked `gone` and the city model's parts
  hidden; each is drawn as dark steel and glass with a core and a flat roof, solid, the west one on the fold.
- **Furniture** (`pladsFurniture`, main-furniture.js): a mapped bench by a round bench, on the court's ring or in the
  bowl is left out (10 on the day); a loose piece on a fold stands on the fold (4).

Checked: tests/israels-plads.test.mjs (six), and on foot in the dev page: up the east steps and over the crest
(0.34, 0.64, 0.96, 1.31 m, then the plane), up the west steps to the crest and along it to the high end, where the
walk stops at the edge.

Not built: the dark ring's dip to the court, the car park's ramp under the west fold (a dark mouth in the end wall
stands for it), the round thing at (-511,-278) by the creek's end, slab bands in the floor.

### Ørstedsparken: the lake, the bridge and the monuments

(src/copenhagen/orstedsparken.js, src/copenhagen/monuments.js, scripts/kk-monuments.py, docs/places/ørstedsparken.md)

"fix the bridge in the park / water looks bad there / in the park there's some statues and stuff, pls make accurate"
(Daniel, 27 Dec 2026).

**The lake.** The elevation model blurs the lake's steep banks into a slope some 20 m long, half of it inside the mapped
shore, and holds the footbridge as a ridge from bank to bank. The lawn under the surfaces (`Mapped lawns`) is one sheet
over the whole park, lake and all, so it lay over that slope: the water showed only where the model itself is flat,
9 m short of the shore all round, with a saw-toothed edge where the lawn's 10 m triangles came up through the water's
sheet, and a dam of lawn under the bridge cut the lake in two. (It was not the bare ground: that is cut away over mapped
water. Found by hiding one named mesh after another in the page.)

`sinkLakeBed(rings, level, {shallow, fall, deep})` (terrain.js) lowers the samples inside the outline to a bed under the
water: `shallow` (0.35 m) under the surface at the shore, `fall` (0.5 m) deeper for every metre in, to `deep` (1.2 m).
Nothing outside the outline moves, so the paths along the shore keep their level, and the bank is the drop within the 3 m
of ground the shore runs through: on the real lake 1 m of dry ground is left inside the outline on average, 2.3 m at
worst. It runs after the banks are levelled for the quays and before the bare ground and the lawns are made. The bare
ground's builder is told the lake is not water (`softShore`): by a quay it holds the ground level to the water's edge,
and beside this lake that stood out of the sloping lawn as a band of pale slabs along the shore.

The lake has no quay edge (`soft`: no wall, no bank of stones), and the landing at its north end keeps its ground (`keep`).
`createLakeBushes` plants its banks, which in reality are grown with trees and bushes down to the water: a bush every
2.3 m of the outline, 0.3 to 1.7 m back from the water, none on or beside a path, at the bridge's ends or the landing
(295 on the real lake, one instanced mesh). Where each stands was not measured.

**The bridge.** The mapped strip (`PARK.bridge`, a footway tagged as a bridge) had the treatment of every bridge: a deck
plate, black handrails, and the ground raised under it. `parkBridge(data, groundAt)` makes it a raised deck instead
(terrain.js, as Israels Plads' folds): its top runs from the ground at one end to the ground at the other, never less
than 24 cm over the bank it lies on, and down to 11 cm at its two end lines, where the planks meet the path; the player
comes on at an end and cannot step off a side (`rideDeck`, `deckBlocks`), and swims under it. It is registered before the sea is built, so the strip gets no plate, no handrails
and no ground under it, and is no paving at ground level.

The city's walkers cross it. They do not ride decks: a deck with `walk` set is their ground where they stand on it
(`footAt(x,z)` in terrain.js: the deck's top inside its outline, `groundAt` everywhere else). The two people renderers
import it in `groundAt`'s place (person-model.js, skinned-people.js), so a walker on the bridge is drawn on its planks
and not on the lake's bed.

`createParkBridge` draws it at its own heights: 126 planks, each a shade off the next; two beams under them; two
lattice girders that are its parapets (chords, a post every 1.9 m, 356 flat bars crossing both ways); two trestles in the
water 4.5 m from each shore; a pale stone pier at each corner of its ends (solid); a stone sill under each end line and a stone abutment under each
end. 8,300 triangles.

What the player rides (`rings`) is the planks between the girders, 30 cm in from each; the mapped strip, 4 m wide, stays
the city's walkers' ground (`foot`) and the outline that keeps paving off the ground. A deck with `ends(x,z)` is
stepped onto and off only where that is true, here past its two end lines: `deckBlocks` refuses a step off a side also
where the deck lies within a step of its bank, and a step onto it from beside it. At ground level each abutment and,
from each end to it, each girder is solid (`obstacles`: they stop the player only; one who rides a deck is above the
solid things, and the city's walkers do not ask them). And nobody is held under a deck: `deckBlocks` refused every step
to a place under a deck with less than standing room, also for one who already stood in such a place, so the player
who had got in under the east end by its bank could not take a step in any direction (seen on the live build, 27 Dec).
Now a body already under a deck without room may step on.

**The monuments.** `scripts/kk-monuments.py <monumenter.json> copenhagen` writes `monuments.json` from the city's register
(k101 monumenter, CC BY 4.0): every monument inside the map by name and place (315), projected with the pack's own
projection (a straight scale from degrees was 1.4 m off at the park). The register does not say what a monument looks
like. The script's `KINDS` table gives a kind, by the register's id, to those that were looked at (17 of the 18 in
Ørstedsparken; the park's page says how each was seen), and the turn that faces the nearest footpath. A monument
without a kind is not drawn.

`createMonuments(items, groundAt)` builds a stone plinth for each (solid) and, when the walkers' character models have
loaded (`setModels(lib)`), its figures: a character model set in a pose by the same bone-turning that seats the café
guests (people-poses.js `pose()`), its skinned vertices taken once as plain geometry (`bakeFigure`), welded so it shades
smooth, thinned to 42% of its triangles and drawn in one weathered bronze. Poses: standing with the arms down, out, up,
at the mouth, before the chest or on the hip; seated; chin on a hand; on the ground; crouching; lying; the two
wrestlers; a bust is the top of a standing figure (`bustOf`). 26 figures on 17 plinths, 64,000 triangles in all, each
monument's figures shown within 170 m (`THREE.LOD`). No skeleton is worked after the casting.

### Fences along the edges of parks (scripts/fences.mjs, fences.json, src/copenhagen/fences.js)

The pack has no fences: every park was open lawn to the kerb ("there's like a fence there in reality, at the entrance
to botanical garden. And fences in general do them more accurate where they should be", Daniel, 26 Dec 2026). A fence
is not guessed from the map. Each is an entry of `FENCES` in scripts/fences.mjs, written after the place was walked
round in street views and written down in docs/places/<place>.md: the park's id in the pack, the runs (a kind, two
points of the park's outline, what was seen), the gates (a kind, a point of the outline, the gateway's width). The
positions are the pack's own: the park's outline and the footways that cross it.

A run follows the outline between its two points, the shorter way round. It is left open at a gate, where one of the
game's footways crosses the outline (`FENCE.gap`, 2.4 m: a walker does not go through bars; the script lists these
crossings, so a way in that reality does not have can be seen), and where a house stands on the line (`FENCE.house`,
1 m; a run's own `clear` where houses stand back a little with no fence before them). What is left under 1.5 m is
dropped. The file holds rows `{place, kind, pts}` and gates `{place, kind, posts, piers}`.

Kinds (`FENCE_LOOK`): `railing` (upright iron bars between two rails, a post every 2.5 m, weathered grey, 1.5 m),
`low-railing` (the same, dark, 1.15 m), `hedge` (clipped, 1.3 m high, 0.8 m through). Gates: `pillars` (two stone
pillars 3.2 m high with an urn each, and a lower pier further out on either side with a way through on foot), `piers`
(two short piers), `gap`. Everything stands on the ground where it is, post by post. Each stretch and each pillar is
solid for the car and the player on foot (`addSolids`).

The gates' leaves ("you didnt add the gates to the botanical garden", Daniel, 26 Dec 2026: the pillars stood with
nothing between them). fences.mjs writes which way is in for each gate (`in`, the unit normal into the park, by a
point-in-outline test: `inward`). A gate that has it gets its iron leaves, standing open into the park as they do by
day, swung 78 degrees from shut (`FENCE_LOOK.leaf`): two between the pillars, 2.1 m high, a wicket of 1.55 m between
each pillar and its pier, hinged on the pier, and two of 1.2 m between short piers. A leaf is a frame of two stiles
and three rails with bars every 13 cm. They are not solid: they stand along the sides of the way in. The pillars at
the corner gate also carry the garden's dark green notice boards on their street faces (`FENCE_LOOK.board`; no text
on them).

So far: the Botanical Garden (13 stretches: 560 m of railing on Gothersgade and Øster Voldgade, 289 m of hedge round
the Geological Museum's forecourt and along Sølvgade, 215 m of low railing between the houses on Øster Farimagsgade;
the corner gate with its pillars, the gate at Øster Farimagsgade 2B; four openings at the game's own footways).
Ørstedsparken (27 Dec 2026, from the survey robot's pictures of Nørre Farimagsgade; docs/places/ørstedsparken.md):
9 stretches, 781 m of low railing along Nørre Farimagsgade, the first 50 m of Ahlefeldtsgade and Nørre Voldgade, a
gate between piers at each of the four corners, three openings at the game's own footways. Its gates carry their
own stone and pier height in the file (`stone`, `high`: pale stone, 2.2 m; a `piers` gate without them is short and
dark as before). Not built: the corner gateways' pale stone walls and big end piers; no fence at the south-west end (houses) or the north-east end
(not seen).

Street furniture and the railings (src/copenhagen/fences.js `clearOfFences`, called at the end of main-furniture.js
`tidyFurniture`; round 41). The mapped benches and bins along a park's edge stand where a photograph put them, a
metre either way: in the check pictures of the new railing its bars went through a bin on Nørre Farimagsgade, and
a bench stood in the way through the north gate. A bench, bin or rack within 35 cm of a railing's line
(`FENCE_CLEAR.row`) is set 55 cm out from it on the street's side, which is the side away from the middle of the
place's railings (a park is fenced round its edge); one within 1.6 m of the line between a gate's posts is left
out. The same for what else has a body (`FENCE_KINDS`: a cabinet, a parking meter, a hydrant, a drinking post; a
grey cabinet stood astride the bars beside that bin); a lamp's or a sign's post may stand at the bars. Of the
file's pieces in Copenhagen 13 are set clear (4 benches, 7 bins, 2 cabinets, most of them along the Botanical
Garden) and one bench is left out. furniture.json is not changed. tests/fences.test.mjs.
To add a park: look at it from every side, write its page, add its entry, `node scripts/fences.mjs copenhagen --write`.

Walls, pillar railings and lines of their own (round 44, 27 Dec 2026; the robot helper's pictures of Larslejsstræde
and Kronprinsessegade). Two more kinds: `wall` (brick, 3 m, 0.38 m thick, under a little ridge of tiles; laid in
4 m pieces so foot and top follow the ground; a corner's wedge is filled) and `pillar-railing` (iron bars on a low
stone base between square stone pillars 2.1 m high, 3.6 m apart). A run may say how it was seen to differ from its
kind, and the script writes that into the row: `high`, `colour`, `coping`, `stone`, `every` (`ROW_LOOK`). `abut`
on a run that was seen to meet the houses at its ends walks it in 10 cm steps right up to them (`FENCE.fine`,
`FENCE.touch`); without it a run keeps a metre off a house as before. Two more gate looks: `arch`, an arched
doorway in a wall (the wall goes on over it, the underside half a circle, the leaves up to where it springs; with
`side` the gateway has a thicker piece of wall of its own to either side, `clear` is the crown's height), and a
`top` on a `piers` gate (`ball`, `urn`).

An enclosure that is not a park's outline is an entry with a `line` instead of a `park`: its own points, each a
point of the pack, and `inside`, a point on the side its gates open to (`openLine`, `inwardTo`). Everything else
is the same. Sankt Petri's wall on Larslejsstræde is one: the lawn's outline ends 13 m short of the house at
number 2 and lies on the carriageway's edge, so the wall stands on the line between the corner of that house's
footprint and the corner of the burial chapel's.

Kongens Have (docs/places/kongens-have.md): 574 m of railing between pillars on Gothersgade (pillars 7 m apart)
and Kronprinsessegade (from pavilion to pavilion), 319 m of yellow brick wall on Sølvgade, three gates between
piers at the game's footways (the tall one on Kronprinsessegade with urns). Kongeporten at the corner is the city
model's own part. Sankt Petri (docs/places/sankt-petri.md): the churchyard's red brick wall on Sankt Peders Stræde
(2.3 m), Nørregade (2.8 m) and Larslejsstræde (3.5 m), an arched doorway on Larslejsstræde, a gateway between
ball-topped brick piers across the corner of Nørregade, a brick gateway with an arch on Nørregade's north end.
Not built: a board fence kind (Øster Søgade 18 to 24 was not looked at yet), hedges that are not a park's edge.

### Cycle lanes through junction mouths (scripts/bike-lines.py, cycle-lanes.json, src/copenhagen/cycle-lanes.js; round 45)

"bike path is not respected here in norreport.. can't you do some smart shit to make these all make sense?" (Daniel,
27 Dec 2026: a rider on Nørre Voldgade along the station plaza's corner, wheels at the kerb stones, plain asphalt
round him). The riders follow the drawn ground (bike-lines.py): on a track where an edge has one, along the
carriageway's edge where it has none. A track is not drawn across a junction's mouth, and a street's last metres
before a junction are an edge of their own. So at every junction a rider left his track and was a rider on the road.
In reality (street view at Nørre Voldgade 72, Oct 2024) a wide white line runs along the riders' lane from the plaza's
corner to where the track begins. Three rules, all in bike-lines.py:

- In a mouth (a sample of a track edge where no track was found) the line took the track's value from beside it.
  Where the carriageway's edge is nearer than that, up to `MOUTH_REACH` (2.5 m), the rider keeps `MOUTH_IN` (1.2 m)
  off it, by `MOUTH_MOST` (1.2 m) at most and never steeper than the line may swerve. 734 samples.
- A piece ridden along the kerb, up to `LINK` (60 m), that leads straight (within 30 degrees) into a piece with a
  track or comes straight out of one is part of the riders' lane: the rider keeps 1.2 m off the kerb there instead of
  0.9 m. 599 pieces.
- Along both, a white line is painted `LANE_LEFT` (1.25 m) left of the riders' line, never nearer than 0.9 m to the
  car lane's middle and left out where that leaves the rider under 0.7 m; a piece that leads into a track gets its
  line only when it runs along a kerb for most of its length. Then the trim below.

The trim (round 46). That first version (ship201: 791 stretches, 10.6 km, "solid where the kerb is within 4 m,
dashed out in the open junction") drew solid lines right across Nørreport's junction and across each other: one
sample near a kerb made a whole stretch solid. It shipped after a look at the plaza's line only. The robot's
helper saw it in the robot's pictures (#6 and #13 on that build) and counted on the drawn ground: 34 pairs of
crossing lines, 133 lines (1.7 km) with no carriageway edge near, 12 partly on a pavement, 11 partly on a drawn
track, 9 down a car's driving line. A street view in the junction (Aug 2011) has no line across the open asphalt:
the riders' way across is a row of white squares, and the white crosses that lie there in the game are real (the
city's register paints them). Now every stretch is looked at each half metre on the picture of the ground
(ground_raster.py) and kept only where

- the line is on asphalt (not on setts: one lay along 35 m of a cobbled street at (741,-1195));
- the carriageway ends `LANE_EDGE` (1.75 to 5.25 m) to its right, the riders' side: nearer is no lane for a rider,
  further is the open junction; and the stretch comes within `LANE_CLOSE` (3 m) of that edge somewhere, or it is
  the kerb of a rounded corner seen across a mouth, not a lane along a kerb;
- that edge is not a drawn cycle track (the riders have their track there);
- no car's driving line runs along it within `LANE_CARS` (0.8 m);
- none of the city's own white paint lies within `LANE_PAINT` (2 m) to either side. kk-markings.py paints the
  city's marking register into the ground, and where the city has the lane's line ours lay beside it as a double
  line (40 cm from a hatched strip's border at (-318,631), 1.3 m from the city's line along the parked cars at
  (-1081,546)); along 5 km of the 10.6 km the register had paint there already. A line also ends at a zebra this
  way.

A gap of up to `LANE_GAP` (3 m) in the edge rule alone is bridged, a stretch is cut where it turns more than
`LANE_KINK` (20 degrees) at a point (one doubled back on itself), nothing under `LANE_SHORT` (6 m) is left, and of
two stretches that still cross the shorter goes. No line is dashed. cycle-lanes.json: 73 stretches, 1.1 km, a point
every 2.5 m, in centimetres. The helper's count on the result (its tools/lane-lines-audit.mjs, kept outside the
repo): no crossing pair, none in the open, none on a pavement, a track or a car's line; 2 with under 1.9 m to the
pavement; 21 whose ends meet neither a track nor a kerb (the track's end is across a zebra or a mouth from them).
Seen from above after the trim: Nørreport's junction (only the plaza's line left of ours), (-318,631), (-695,1697),
and four of the lines that stay, each a short line beside a kerb in a junction's mouth. Not solved: where cars
park along the kerb the line lies at their outer side and reads as the parking strip's line.

The game draws them as one mesh of strips 0.25 m wide, 9.7 cm over the terrain (the carriageway is at 7 cm, the
city's own paint at 9.5), in pieces of 2.5 m so they lie on a slope. Paint only. Not done: the blue fields the city
paints across some junctions (its register has them; they were left out of kk-markings.py as too big), and a lane
line on streets that have a painted lane and no track at all (not known from the ground). Rerun bike-lines.py after
anything that redraws the ground; it writes both files. tests/cycle-lanes.test.mjs.

### Bicycles in the beds stand on the beds' paving (round 45)

"bikes still sync in the ground" (Daniel, 27 Dec 2026, the third time; close views of the bed at Nørreport's west
end: the first rows' wheels up to 18 cm in the pale paving). Two causes. A bed's own slab lies 8.5 cm over the terrain
in the tiles, and a placed rack's bicycles stood on the terrain: a rack in a bed now has `drop` `BED_FLOOR` (0.08 m,
station.js; main.js where the stations' racks join the furniture). And the paving is drawn in triangles up to 4 m
long, split only where the ground bends more than 3 cm over an edge longer than that, so it cut the corner of a dish
28 cm deep at its rim: the beds are 12 cm deep now (`BED.depth` in scripts/station-structures.mjs, `bedDepth` in
stations.json, changed in both by hand; the next run of the script writes the same). tests/bicycle-beds.test.mjs.

### Moored boats lie at a quay (scripts/boats.py `at_a_quay`; round 44)

"there's a lot of boats aligned there" (Daniel, 27 Dec 2026, from a boat off Langelinie). boats.py walks every edge
of the navigable water and moors a boat where the water beside it is open. The harbour is several water polygons in
the pack, and the edge two of them share is no quay: boats lay along such edges in straight rows across open water,
one 480 m long from Langelinie toward Refshaleøen. A boat now keeps its place only with dry ground within 7 m of its
middle on one side (it is moored 3.4 m off its edge). 85 of 1,151 went in today's city, 51 of 818 in 1760. The rule
was laid over the two files as they were (the list's text rewritten, routes and ferries untouched), and it is in
the script for the next run. tests/boats-quay.test.mjs.

### Low pieces of the model on a car lane (scripts/lane-stubs.mjs, model-sunk.json, src/model-sunk.js)

The city model holds more than houses: quay walls, the walls of a bridge's ramp, the top of an abutment. Where such a
piece crosses a carriageway its top stood a hand above the asphalt: a red-brick line across every lane of Langebro's
Amager end, which the car drove through (the robot's picture 246, 26 Dec 2026; parts kk-269-1196 and
kk-osm-way-653218014, both of which also hold real houses, so neither can be hidden whole). scripts/road-walls.mjs
makes the model's walls on a road solid from 1.5 m up. This is the other half: a triangle of the model with a point
within 0.5 m of a car lane's middle (across the lane, not beside it), on a mapped carriageway that is no bridge and
not over water, inside the city's radius, whose highest corner is under 0.5 m over the road at that point and over it
at all, is listed in model-sunk.json (tile by tile, runs of vertices). main-parts.js puts the runs on the tiles
(`markSunk`), and the tile loader sinks them 6 m right after the parts are set on the ground (`sinkModelStubs` after
`liftBuildings`; the script measures heights the same way). 36 triangles of 5 parts in 4 tiles. Tried wider and
dropped: at 1.4 m from the lane's middle it took the door steps of a warehouse on a narrow quay street; at 1.5 m of
height it took podiums and garage roofs a lane is mapped across south of the Central Station, which are a conflict
between the lanes and the model, not junk on the road. Run it again after the lanes or the terrain change:
`node scripts/lane-stubs.mjs copenhagen --write`.

### White crosses in open junctions: the city's own paint

The robot's helper flagged white crosses on the asphalt in the middle of junctions, at (530,307), (545,483),
(1151,850) and (568,1766), as centre-line dashes of two edges lying across each other. They are not: a street view
of the junction of Bremerholm and Havnegade (Oct 2024) has the same crosses painted on the road, and the city's
marking register holds each as a shape of its own (scripts/kk-markings.py paints the register into the ground). The
game's own generated centre-line dashes (street-life.js, only where the register has no paint) never cross: of
61,138 dash places on 12,002 edges none meets a dash of another edge (gtc-tools/dashcross.mjs, 26 Dec 2026). Left as
they are.

### A shed on the cycle track at Værftsbroen: as in reality

The robot's helper flagged the low brick shed kk-osm-way-104481606 at (1622,337): it stands on the cycle track, the
track stops for 6 m and its wall is at the car lane's edge. A street view of Værftsbroen (Apr 2026) has the old low
buildings standing right at the roadway there with no pavement or track between. Left as it is. (Theirs are yellow
plaster; the game's is brick.)

### Footprints outside the model that are no house (src/copenhagen/stand-ins.js)

The 3D model covers 19,636 of today's 21,146 footprints. main.js draws the other 1,423 itself ("Unmodelled houses"):
a box on the footprint in a town-house colour, with the wall shader's windows. 809 of them are under 40 m2 and 688
of those have no height of their own (OpenStreetMap's 10 m default). Two kinds are no house:

- **A column.** The Liberty Column in the middle of Vesterbrogade (Frihedsstøtten, osm-way-27226058, a footprint 9 m
  square) stood as a grey house 10 m high with windows (the robot helper's picture, 27 Dec 2026). A footprint whose
  name ends in column or obelisk (`COLUMN.names`: støtte, søjle, obelisk) is drawn as one, `columnGeometry`: three
  steps on the footprint, a pedestal, a square shaft that tapers to a point, 20 m unless the footprint has a height
  (street view, Oct 2024: red sandstone on a pale stone base inside a railing; the four statues at its foot are not
  drawn). It is the only one in the data. The footprint stays solid.
- **A shed.** A footprint under 40 m2 with no name, a kind that says nothing more than building, shed, hut or garage,
  and no house's height (`isShed`) is `SHED.height` 2.6 m high, under the 3.2 m from which the shader paints a row
  of windows, in a shed's colours (tarred and weathered boards, grey, dark green). 700 and more. They stood 3.5 m
  high in ochre, cream and brick red with windows: two at the school yard's corner on Bådsmandsstræde, where a street
  view (Aug 2021) has a brick wall and nothing showing over it. Kiosks, toilets and the other pavilion kinds keep
  their look. Not in 1760 (small footprints are not drawn there at all).

tests/stand-ins.test.mjs; gtc-tools/standins.mjs counts them by kind, size and name.

A footprint that was looked at (house-colours.json `footprints`, by the pack's id; `seenFootprints`, set where the
seen colours are; round 42): what stands there is a wall or a shed in its `wall` colour with a `roof` coloured top,
`height` metres high, with nothing in it (the wall shader gets no storey for it). Sankt Petri's churchyard wall on
Sankt Peders Stræde, old red brick about 3 m high under a coping of red pantiles (street view, Oct 2024), has a
shed's footprint along the pavement in the pack (osm-way-653420530) and stood as a pale grey box. The two small
footprints at the corner of Christianshavns Gymnasium's yard (osm-way-653464604, -605) are its red brick yard
wall, 2.2 m (street view, Aug 2021). The school's main building (kk-osm-way-104495409) stood grey and is red
brick, in the houses' list. Not built: a wall where the pack has no footprint (both walls run on beyond theirs).

### Volumes the 3D model lacks (model-parts.json, src/model-parts.js)

The city's model holds the hotel on Torvegade (kk-osm-way-25658909, the former bank head office on Christianshavn) as
its tall block only, standing 11 to 15 m back from the street. The house's footprint reaches the pavement, and that
part of it lay flat at the block's foot (y 0.2) with one corner at roof height: two triangles sloping from the roof
down to the street, 1,290 and 490 m², drawn in the roof's blue-black with no window (the robot helper's pictures of
26 Dec 2026). In street views (Oct 2024) the house stands upright at the pavement along the whole street: a stone
base, a glazed ground floor, rows of windows.

`model-parts.json` lists such volumes: `{id, tile, of, ring, top, street, open?, lower?, what, seen}`. Each becomes a
part of its own: a flat-roofed box on its footprint ring (convex), appended behind its tile's vertices when the tile
loads (`markAddedParts` in prepareParts, after the seen colours and before the fronts are guessed; `addModelParts`
in main.js on the loaded tile; the pack and the index on disk stay as they are). So every step that takes a part
takes it: the far shell, the guessed front with its windows, the colours. It takes its house's colours, name and
year, and its front is guessed from the house's seed (`frontOf`), so both get the same windows. `lower` sets right
the model's own triangles (index in the house's part, the height a corner has, the height it gets): the two sloping
triangles lie flat again under the box. `open` names ring edges without a wall, where the box stands against its
house. The ring is grown 6 cm (`ADDED.grow`) so its walls stand in front of the model's low walls on the same line.

A street that falls along the house (Torvegade drops 2 m from Knippelsbro's ramp to the canal): the walls stand
level from the ground at the ring's highest corner, as built, and a base under them follows the ground down, 20 cm
proud of the wall (`ADDED.base`, more than the 15 cm within which the detailed house takes two wall pieces for one
face). With one wall on a sloping foot the front took its floors from the lowest point and no ground-floor window
fitted anywhere. tests/model-parts.test.mjs. Not looked at: the block opposite, about (700..740,590..630).

A piece of a part as a part of its own (`pieces` in the same file, round 41). What stands in a block without a
footprint of its own, garden walls, sheds, loose pieces of roofs, the model holds as one part (`kk-<x>-<z>`): one
colour, one guessed front. The old garden wall at Larslejsstræde 11 (red-brown brick under a coping of red
pantiles, a gate, a big tree behind it; a street view of Oct 2024) stood as a tan block with a door and windows:
19 triangles of kk--355--80, a part 26 m high that reaches 230 m through its block, its triangles in 14 runs
among the part's 516. A piece is named by a box and a height (`box`, `under`): a triangle is the piece's when its
middle lies in the box and none of its corners is over the height. Before anything reads the parts, the part gets
`count` vertices shorter (it keeps its start, so every file that names a part by tile and start still finds it)
and the piece becomes a part behind it, with its own `wall`, `roof`, `height` and `windows: false`. When the tile
loads, the piece's triangles are moved behind the part's others, which keep their order (`gatherPiece`, in place;
twice is once). `count` and `bbox` stand in the file because the parts' table is made before any tile is there;
tests/model-parts.test.mjs holds them to the tile, and refuses a piece in a tile with sunk vertex runs or a
`lower` of the same part (both count vertices as the model has them). gtc-tools/pieceruns.mjs lists a piece's
vertex runs, count and box for a part, a box and a height.

### Houses in the wall colour they were seen in (house-colours.json, src/main-parts.js `seenColours`)

The city model's blocks have no colours of their own: each got a wall and a roof from a palette by its id
(scripts/kk-buildings.py). On Nørreport's south-east side the red-brick house no. 92 stood white, the pale grey
office house beside it tan and the pale yellow house next to that red brick (Daniel's picture of 26 Dec 2026 against
street views of Sep 2024). `house-colours.json` names a part of the model and the wall it was seen with:
`{houses:{<part id>:{wall:'#rrggbb', roof?, what, seen}}}`. The colour is picked by eye for the brick, render or
stone (red brick, cream sandstone, pale grey render), never sampled from a photograph. `seenColours` sets it on the
part before the campus and annex steps, so whatever follows a house's colour follows the one seen. Five houses so
far. Edit the file as text; a new house needs its part id (buildings3d-index.json), what was seen and where.
tests/house-colours.test.mjs.

A house in the file can also say `"ground": "windows"`: it was looked at and has no shop on its ground floor. The
fronts are guessed (facade-data.js `estimatedFacade`), and two houses of three storeys in three get shop windows; the
gardener's house at the Botanical Garden's Farimagsgade gate, a brick villa, stood with a row of them and lit shop
rooms behind (seen in the check picture of the gate's leaves, 26 Dec 2026). `seenColours` marks the part `noShops`
before the fronts are guessed, and the guess then gives it a wall with windows.

And `"lean": true`: it was looked at and has walls that lean back from the ground. The model's faces are split into
wall and roof by slope (a face tilted more than 20 degrees off upright is roof: shell-colors.js, the same split as
the wall shader's). The stage school and the film school on Kanonbådsvej (Holmen) have board-clad fronts that lean
back 22 degrees, so each stood with a flat face in its roof's near-black along the pavement, 300 m² on the stage
school (the robot helper's pictures of 26 Dec 2026 at (1965,-200); street views of Apr 2026). On a part marked
`leanWalls`, a face up to `LEAN.slope` (.55) that rises `LEAN.rise` (3 m) or more and starts within `LEAN.foot`
(2.5 m) of the part's lowest point is a wall: `leanWall` in shell-colors.js, used by the far shell's colours and by
the detailed house. There (building-detail.js `analyseBuilding`) such a triangle is not roof but a face like any other
wall's; the faces carry `lean` already (a wall leaning a few degrees), and facade-renderer.js `FaceFrame` places things
at the wall's offset for their height. The front the game guesses puts nothing on it (one storey of 4 m, the ground
floor solid), so a leaning board front gets its own (`LEAN_FRONT`, round 39): the boards' joints as thin dark lines
along the wall every 0.42 m of height, counted from one level for the whole house (counted from each face's own foot
they stepped at the diagonal between a wall's two triangles: lines in dashes) and each laid on its own triangle's
plane, and a row of upright windows 0.85 m over the street (`part.street`, the ground under the part, set in
main.js where the tile is prepared), every 4.4 m where a whole one fits, each in a box flush with the wall at its sill
and standing out of the slope at its head. Not a rule for every house: 25 parts of 20,547 have 20 m² or more of such
faces, and from above two of them are something else (a glazed slope inside a block at (571,-202), low roofs over a
yard at (-48,-202)), so only houses that were looked at get it.

A house in the file can also say `"ground": "glass"` (seen with a glazed ground floor: the guessed front's shop fronts
with signs and awnings become plain glazing, `part.groundGlass`) and `"balconies": false` (seen to have none,
`part.noBalconies`). The hotel on Torvegade has both.

The yard north of Nordre Toldbod, under the Langelinie promenade (the survey robot's pictures #447 to #449 of the
ship195 run, 27 Dec 2026): its west range (kk-osm-way-501019916) stood in red-brown brick and the range across its
end and along its east side (kk-osm-way-136545934) in grey render. In a street view at 18 Nordre Toldbod (Sep 2024)
both are one storey of yellow brick with large white-framed windows, garage doors in the end range. Both have their
wall in the file, and no shops. Not put right: the yard's ground, setts on its west half and asphalt on its east
half in the game, all setts with painted bays in reality.

The barracks on Sølvgade (the two wings kk-osm-way-40743268 and -40743292 and the gate between them, kk-190--834,
whose low roofs the model holds in all three parts) stood in cream with shop fronts and awnings under near-black
roofs; the robot's helper took the gate's roof for a sloping slab. In a street view (Aug 2011) and a visitor's
panorama at the gate (May 2018) it is yellow-brown brick under red tile mansard roofs, the gate a 5 m wall with an
arched portal. All three have their wall and roof in the file since round 40, and no shops. Not built: the gate's
wall and arch as such (the model has a low building there).

The same round set the three rows of gunboat sheds across the street (kk-osm-way-28476594, -28476579, -28476565)
in what they are: black-tarred boards under red tile roofs, no shops (they stood in brick, red-brown and pale green,
one under a green roof). A wall this dark on a house older than 1950 stays an ordinary front with pale frames;
only a black house of our own time is glass (facade-data.js `BLACK`).

Round 44 (27 Dec 2026): `"is": "shelter"` with `"yaw"`. The part is no house but a bus stop's glass shelter, which
the city model holds as a solid block: `seenColours` leaves the part out (`duplicate`) and notes where it stood
(`part.shelter`, the middle of its box and the yaw of its open side); prepareParts gathers these in
`data.seenShelters`, and main-furniture.js `seenShelters` puts a mapped-furniture shelter there before the pieces
standing in one another are sorted out. One so far: the stop Rigshospitalets Hovedindgang on Blegdamsvej
(kk-osm-way-653271491, a red brick box 4 m long on the stop's island in the robot helper's picture; street view
at Blegdamsvej 70, May 2026: a glass shelter open to the carriageway). The other small named parts of the model were
gone through: seven with numbers for names are utility buildings (the pack's kind `service`), the rest kiosks and
pavilions; none of them is a shelter. St. Petri Skole on Larslejsstræde (kk-osm-way-133137606) has no shop.

The public toilet at the taxi rank by Vester Søgade 2 (osm-way-653182358, an OpenStreetMap box 2.7 m by 3.8 m; the
survey robot's picture #605 of the ship199 run, 27 Dec 2026, at (-1081,572)) stood as a red brick house with a
white-framed window and a door. In a street view (Oct 2024) it is a grey cabin about 2.6 m high with WC signs on its
door. It has its wall, roof and height in the file and `windows: false`.

Round 41 (27 Dec 2026), four more keys, each for something the robot's helper saw and a street view confirmed:
- `windows: false`: a wall with nothing in it. Jarmers Tårn on Jarmers Plads (osm-way-26435422, the stump of a
  tower of the medieval town wall: old red brick grown over with ivy, no window, door or roof; street view, May
  2026) stood as a pale grey house with five windows and a door. `part.blank`: facade-data.js `blankFacade` gives
  it its colours and nothing else, building-detail.js builds no front for it, and the far shell gets no storey
  to paint a window on (shell-colors.js `shellHeightAttribute`: a height of 0). Model-parts pieces use the same.
- `height`: metres over the street, for a part that stands much higher than what was seen (the tower's box had
  OpenStreetMap's default 10 m, which the small-house rule made 3.4 m; 4.5 now). It sets `measuredHeight`, and
  `applyFacadeHeights` stretches the part from its own foot as it does for every other measured height.
- `built`: the year the house seen is of. The house at Langebro's Amager end (kk-osm-relation-8779547, its corner
  kk-osm-way-653218014 and its two towers kk-269-1196) is one red-brown brick house of about 1907 with corner
  towers under copper spires (street view from the bridge, Oct 2024). The register's year for the body is 1999,
  so it stood in yellow brick with ribbon windows and balconies between two red towers. One brick for the three
  parts, windows of 1907, no balconies, the spires in copper green.
- `lean: "plain"`: a leaning piece of an upright house's wall takes the wall's colour, with no boards or windows
  set on it (`part.leanPlain`). The narrow set-back at Nørre Voldgade 62 (kk-osm-relation-1328234; real, street
  view of Apr 2025) had a near-black back face: three triangles of the model, 79 m², leaning from the ground to
  16.8 m, which the split by slope painted as roof. The same house has no shops (`ground: "windows"`) and is red
  brick.
Not done: Sankt Petri's churchyard wall on Sankt Peders Stræde is a stand-in shed (osm-way-653420530), not a
wall; Amagerfælledvej 41 (new brown brick blocks where the model of 2013 has an old hall) wants new volumes.

The robot's fourteenth helper, 27 Dec 2026 (street views; not looked at in a picture of the changed game):
Vesterport on Meldahlsgade in copper gone green (it stood in yellow brick) and Buen across the street white and
without balconies; the block between Istedgade and Abel Cathrines Gade as houses of the 1880s (`built`, it stood
as a tan block of 2012 with ribbon windows); Istedgade's north side and Mariakirken in red brick; the 1975 block
on Korsgade in red-brown brick, and its stair towers, which the model holds as the part kk--1126--528, in the
same brick (they stood pale yellow against a pale green house). The towers showed a kind: a model-only part's
pieces standing against a house in another colour. Where the towers are real, as here, they want their house's
colour; places not yet looked up are in the robot's findings (passes 221 to 225).

The robot's fifteenth helper, 27 Dec 2026 (street views of Apr 2026; put in the file by the sixteenth, not looked
at in a picture of the changed game), twelve houses in Vesterbro: the white Meatpacking district's halls and its
two ranges by the yard (kk-osm-way-1121937977, -289827109, -1121937976) white under grey roofs, with windows and
no shop displays (they stood grey-beige under red roofs); Halmtorvet 28 in grey stone with windows on its ground
floor, and Halmtorvet 36 with its neighbours as houses of about 1890 without balconies (`built`; a block of 1999
in the register); Absalonsgade 40 in yellow brick and the house across in pale beige brick, both with windows on
the ground floor; the two blocks on Sønder Boulevard's south side in red brick (they stood tan); the long range of
1934 on Staldgade in weathered yellow-brown brick with windows below; Istedgade 30 with its neighbours as old
houses in yellow render (`built` 1885, no balconies) and the blue-grey house east of it. Not put right by the
file: the house across from Absalonsgade 40 keeps its ribbon bands (the guessed style of a house after 1995), and
a blank ground floor under a shop band on a street that rises along the house (the shop bays start at the wall's
lowest point; the fifteenth's draft for src/facade-renderer.js is with the main chat).

The sixteenth helper, the same day: Kongens Have's eleven pavilions along Kronprinsessegade (kk-osm-way-40745799,
-40743318 and -40745801 to -40745809; the survey robot's pictures #507 to #511 of the ship197 run). They are alike:
one storey of pale cream render under a low grey roof with a gable to the street (street views at
Kronprinsessegade 9, Jul 2026, and 46, Sep 2024). The palette by id had given each its own colour, from white over
yellow and tan to red brick, under red, grey and green roofs. One wall and one roof for the eleven. Not built: the
iron railing between sandstone pillars that runs from pavilion to pavilion along the garden (the garden's outline
in the pack is osm-way-118353598; a job for scripts/fences.mjs with a look at the garden's other sides).
The garden's two pavilions on Gothersgade by its corner gate (kk-osm-way-40745811, -40745810; street view from
Landemærket 26, Sep 2024) are the same and take the same wall and roof. The small house on the corner of
Herholdtsgade by Vesterport station (kk-osm-way-653183159; the robot's picture #440) stood in red-brown brick under
a green hipped roof with a door and windows: a pale grey technical box with no window (street view, Oct 2024),
`windows: false`. Its hipped roof is the model's and stays.
On Nørre Voldgade's lawn island by Nørreport (-388,-212; the robot's picture #28 of the ship198 run) a red brick
house with large windows stood on the pavement side: the pack's oval footprint of a station service building
(osm-way-305868536, kind service). Street views (Nørre Voldgade 52, Oct 2024; from the pavement south of it, Apr
2026) show a clump of hedge about 3 m high there and nothing of a building over it. It is a `footprints` entry in
the hedges' green, 2.8 m high, with nothing in it.
Nørre Voldgade 24 to 28 (the robot's picture #35, at (-506,-36)): the two rendered houses at 24 and 26
(kk-osm-way-133137624) stood in ochre yellow brick and are pale, one blue-grey and one white (street view, Apr
2026): one pale grey for the part. The low block between them and the red brick house at 28 (kk--471--39, 4.4 m in
the model) stood in yellow brick: a red brick garage wall with a white garage door, `windows: false`.
Sankt Petri Church (kk-osm-way-114181289; the robot's pictures #55 and #75 on Larslejsstræde) stood with shop
windows full of goods along its ground floor: `ground: "windows"`, no shop on a church. It still takes a house's
four floors of square windows, and the churchyard's brick wall along Larslejsstræde (about 4 m high under a tile
coping, an arched gateway with an iron gate; street view at Larslejsstræde 5, Oct 2024) is not built: the lawn
lies open to the street there. The pack has no footprint for it.
Øster Søgade 18 to 24, the old Kommunehospital on the lake (the robot's pictures #121 to #123): the long wing on
the pavement (kk-osm-way-135506978, "Bygning 33") stood in red brick under a red roof with a blank ground floor.
Street views (Sep 2024): two floors of round-arched windows in buff brick striped with red, a slate roof:
wall, roof and `ground: "windows"`. Beside it a bright red house 10 m high stood on a footprint of 27 m2
(osm-way-653278495; main.js gives OpenStreetMap's default 10 m to a footprint whose box is over 60 m2): a low
outbuilding behind the yard's fence, a `footprints` entry 3 m high. Not built: the dark green board fence, about
2 m high, that runs along the pavement from the wing's ends.
Kartoffelrækkerne on Øster Søgade (the robot's pictures #136 to #143): the sixteen terraces between the lake and
Øster Farimagsgade (kk-osm-way-134655271 to -134655329, one part a row) and the house at Øster Søgade 62
(kk-osm-way-134655290) stood each in its own colour, from white over grey-green and ochre to red brick, under red,
green and dark roofs, some with a shop front guessed on. They are alike: yellow brick under slate roofs with
dormers, front gardens behind picket fences, no shop (street views at Øster Søgade 62, 72 and 78, Apr 2026; in
the rows at Abildgaardsgade 45, Aug 2024, and Wiedeweltsgade 55, Sep 2024). One wall, one roof and
`ground: "windows"` for the seventeen. A few houses in the rows are painted white or grey; a row is one part, so
they take the row's brick.
The university library on Nørre Allé, KUB Nord (the robot's pictures #401 to #403 and #411 to #413 of the ship198
run): kk-osm-way-88535944 stood in pink with shop windows on its ground floor. It is white plaster, three floors
under a flat roof with a wide cornice on Nørre Allé and a low white wing with bands of windows towards Tagensvej; a
library has no shop (street views at Nørre Allé 49 and on Tagensvej, Sep 2024). White and `ground: "windows"`. Not
built: its forecourt is lawn behind clipped hedges; the game has pale paving there.
The garden shed on Wesselsgade beside no. 23 (picture #334): the pack's footprint osm-way-653466082 stood as a pale
tan box on open paving. It is a low shed of dark brown boards under grey-brown tiles (street views at Wesselsgade
23, Sep 2024): a `footprints` entry 2.6 m high. Not built: the garden's grey board fence along the pavement, about
1.7 m high, and the garden's green.
The way down to the car park under Israels Plads (picture #136 of the ship199 run): kk-osm-way-160725802, a box of
6 m by 7 m at the square's corner on Rømersgade, stood as a pale grey house with white-framed windows. It is a dark
glazed front with a red door under the lifted corner of the square's paving (street view at Rømersgade 3, Jan
2021): dark walls with nothing in them (`windows: false`; a part under 4 m takes no glazed ground floor), a roof
in the paving's grey.

### A shop bay on a wall whose foot rises (src/facade-renderer.js `shopRise`)

A blank wall under a shop's band and sign, 40 m of it on Halmtorvet's north-west side and by Det Ny Teater (the
survey robot's pictures of 27 Dec 2026; the fifteenth helper found the cause and wrote the patch). A bay's front is
a rectangle on the wall, and it began 0.25 m over the wall's lowest point. Along a street that rises the wall's
foot rises with it, so over the higher part every bay's lower corners hung under the wall's bottom edge, the bay
failed its test and was left out: 4 bays of 15 stood on kk-osm-way-115134088's long face, where the foot rises
0.8 m in 61 m. A bay now begins at the wall's own foot under it: its foot steps up 10 cm at a time, 1.5 m at
most, as long as 1.2 m of glass is left (`SHOP_RISE`); the pane, the display, the transom and the sill follow.
Over every tenth part with a shop or glazed ground floor (844 parts, gtc-tools/shopcount.mjs): 110,684 windows
and bays before, 113,800 after; 445 parts gain bays, none loses one. tests/shops.test.mjs.

### Shop windows show something (src/facade-renderer.js `display`)

A guessed shop window was dark glass with a warm glow at its foot, and a street of them read as shut shops ("in
norreport avoid blank bases, make shops", Daniel, 25 Dec; the test car's pictures showed the same on most streets).
A lit window now shows one of three things, drawn from the window's place: goods on two shelves, clothes on figures,
or a counter under lamps with the menu on a board. They are flat coloured pieces a few millimetres before the glass,
in the houses' own batch (vertex colours, no texture, no draw call), about seven a window; a window that is dark
(18 in 100, the same draw as its light) shows nothing. Shops with a front of their own (shops.json) are not touched.
Test: tests/facades.test.mjs.

### A knocked-down person lies clear of the houses (src/impacts.js `clearLie`)

Only the pelvis of a thrown person was kept out of the houses, so one thrown against a wall came to lie with the
body in it and the feet sticking out (the check pictures of 25 Dec, seen once people kept their own figure). Settling
on the ground and lying, the body is turned to the nearest heading at which its whole length lies outside the houses
(`lieAxis`: where the transform of impact-pose.js puts the head), and where no turn is enough the pelvis slides off
the wall. It comes to rest only once it lies clear (or after 6 s). Test: tests/impacts.test.mjs.

### A wire lamp hangs between houses (src/mapped-furniture.js `wireAim`)

The city's register gives a wire lamp as a point. scripts/kk-street.py strung its wire square to the nearest street
and looked for a wall each way; where none was found the lamp got a pole 7 m to that side. 2,375 of the 10,192 lamps
have a pole at both ends. In a walking street the nearest street is the next one over, the wire lay along the
street's own middle and the two poles stood in it: seven lamps in a row down Frederiksborggade from Nørreport
("you dont have those 2 poles in reality", Daniel, 26 Dec 2026). `wireAim` turns such a lamp to where houses stand on
both sides, the shortest way across: 12 directions, a wall (`wireWall`: a drawn house as high as the wire) from 2 to
24 m each way, the whole wire 40 m at most. It then hangs between the two walls with no pole. With no such pair (a
square) it keeps its poles, one pole-hung lamp per 24 m as before. Lamps mapped with a wall at one end are not turned.

### Litter bins stand on paving (scripts/bin-spot.mjs, scripts/furniture-ground.mjs `st`)

Bins come from street photographs, a metre or two off. 90 of 3,454 stood on driven ground (a cycle track, setts, base
asphalt that no carriageway polygon covers, so the lane test let them through) and 338 within 0.4 m of it, in the
kerb stones, the paving's lines running through them ("bin in the middle of the bike path", "bins are going into the
texture and the line is going through them", Daniel at Nørreport, 26 Dec 2026). `binSpot` reads the ground tiles'
classes: a bin with driven ground within 0.7 m is set on the nearest paving or island that has 0.8 m to driven ground
all round (the bin's 0.3 m, half a kerb stone, half a metre in from the kerb), at most 2.5 m away. 762 bins are
moved, half a metre at the median; 40 on driven ground with no such spot are left out (`rd`). The spot is written to
furniture.json as `st:[x,z]` and the game takes it before any other furniture rule (main-furniture.js). Run
furniture-ground.mjs again after the ground tiles change (it needs `--max-old-space-size=5200`).

Bicycle racks the same way (`RACK`): the city's register has 1,791 of its 9,962 racks on the pavement within a metre
of driven ground, and a rack's bicycles stand across it, 0.9 m to each side, so their back wheels stood in the kerb
stones with a third of each wheel hidden ("bikes still sync in the pavement", Daniel on Linnésgade by Torvehallerne,
26 Dec 2026; the model's wheels are on the ground, the stones are 12 cm over it). A rack on paving or an island is
set where it has 1.1 m to driven ground and 0.9 m to anything not drawn (a house wall), at most 2.5 m away: 1,768
racks, 0.75 m at the median. A rack on the carriageway is a corral in an old parking bay and stays; one in a pavement
too narrow for both distances stays where the register has it.

### Bicycles in the beds only, and nobody walks through them (src/station.js `bedRings`, `inBeds`; src/mobility-pack.js `walksRound`)

Daniel on Nørreport's square, 26 Dec 2026: "people are walking through the bikes, and bikes and bike racks should only
be inside the gray circles, not outside. That's how it is in reality". The grey circles are the sunken bicycle beds
(stations.json `beds`, eight of them) and the two roofs that only shelter bicycles (`shelters`); the station fills
them with its own rows of racks.

- **Racks.** The city's rack register has single lines of racks through the beds, and their ends overshoot the
  surveyed outlines by up to 6.5 m: 49 racks stood on the dark paving round the beds with their bicycles, one of them
  bare in the gap between two beds. A register rack within `BED_ROUND` (10 m) of a bed or bicycle roof and outside it
  is not drawn (main.js, before the station's own racks are added). The racks before the office house 23 m from the
  north-east bed stay.
- **Walkers' places.** `world.noWalk(x,z)` is true in a bed or under a bicycle roof, and `Mobility.groundKind` counts
  such a place like a house (0): a walker spreading over the square's paving (`walkSpread`) or stepping aside is
  halved back toward its footway until it stands on walkable ground, as at a wall.
- **Footways.** Six mapped footways ran straight through a bed or under a bicycle roof (107 m of them inside), and
  three met 3 m inside a bed. `walksRound(walks, rings)` takes the walkers' graph after it is cut at the kerbs: a
  meeting place inside moves out to the nearest point of the line round the bed, and the stretch of a footway inside
  goes round the outline 0.9 m out, the shorter way (both ways of a footway get the same line). The detours add 4 m in
  all. It runs before the footways through houses are dropped, so a detour bent into a tower or the lift would go like
  any other (none is within half a metre of one). The on-foot GPS keeps the mapped footways.

Checked in the dev build: 185 people within 160 m of the station, none in a bed; the paving round the beds clear of
racks and bicycles (pictures of beds 2 and 4 and the gap between beds 6 and 7). tests/bicycle-beds.test.mjs.

### Loose furniture stands on the drawn ground (src/main-furniture.js, mapped-furniture.js `GROUND_LIFT`; round 47)

"Bikes still sync in the ground" (Daniel, 26 Dec, and twice on 27 Dec). The first fix (ship201) reached the bicycle
beds at the stations only; his third picture was at Torvehallerne. The cause is general: a knockable piece stands at
the height field's level (`groundAt`), and the street is drawn over that. Read from the ground tiles under all 9,962
racks of furniture.json: 7,037 on paving drawn 4.5 or 5 cm over the field, 784 on asphalt at 7, 688 on the pad under
a roof at 8.5, 196 on setts at 7, 933 on bare ground (their own rule, main.js `bare`). A rack bicycle's tyres reach
another 2.8 cm under its origin, so 7 to 11 cm of every wheel was in the ground, and a rack's low rail (7 cm up) lay
under the paving.

Now the tidy step gives every loose piece (`LOOSE`: racks, bins, benches, bollards, hydrants, drinking posts,
cabinets) that has no height of its own a `drop` (the name is old: it is a height over the field): 7 cm on a
carriageway (the pack's, or the file's `rd`), 4.5 on the pack's paving, 6.5 on a building's footprint (the pad;
paving covers some), and a rack on none of these 4.5 cm too, since the pack's paving polygons cover a third of the
drawn paving only and 7 racks in 10 stand on paving. Bicycles stand their rack's height plus `RACK_BIKE_LIFT`.
The beds' racks keep `BED_FLOOR`.

Measured: the heights the running game gives its 8,937 racks (dumped from the dev page) against the tiles under
them: 6,662 within 1 cm of the drawn ground, 835 within 2, 139 up to 4 cm deep (setts, asphalt the pack does not
know), 894 on bare ground by their own rule, 116 with nothing drawn under them. Of the other loose pieces only
those on ground the pack knows are lifted (1,547); 4,756 still stand 4.5 cm deep in paving the pack does not know,
which does not show on a bin or a bench. Seen at Torvehallerne and on a random pavement: tyres on the paving, the
racks' rails over it. Not done: the lift read from the tiles themselves at build time (furniture-ground.mjs),
which would make every piece exact. Tests: tests/furniture-lift.test.mjs.

### Lamp wire masts break away (src/mapped-furniture.js `WIRE_MAST`)

The masts that carry a lamp's wire where no house stands are breakable posts of their chunk, as lamp posts and
signals are (breakable-signs.js: bent over under 75 km/h, snapped off and thrown over it, back after a minute out
of sight). `WIRE_MAST`: 8.2 m, 12 cm, as hard to knock over as a street lamp (`POSTS.lamp`, strength 2.6).
Their story. Placement only at first, with no body, since the day a 20 cm square among the houses' footprints
wedged the car: "you can drive through poles with the car" (Daniel, 25 Dec). Then solid round posts among the
world's objects, as tree trunks are: "poles in the middle of the road cannot be driven into, they stop the car"
(27 Dec). Counted on the ground tiles that day: of 3,110 masts, 417 stand on a cycle track, 338 on asphalt and 18
on setts (a quarter), because the wire's end is set where the register has it and the pack's carriageway polygons
do not know every lane. Seen in the sandbox: the car at 43 km/h into five masts on asphalt, from four sides each;
every mast it reached went over and the car drove on, slower. Not done: moving those 773 masts onto paving along
their wire. Test: tests/world-objects.test.mjs.

### Rings of short streets do not lock (src/mobility.js)

Found by the survey robot and confirmed with the traffic alone (scripts/traffic-harness.mjs): the triangle at Dag
Hammarskjölds Allé / Øster Farimagsgade in Østerbro (three one-way links of 30, 17 and 21 m round an island, each ending
at a junction of its own, two of them at a signal) and Oslo Plads stood for good. Every link was full and each first car
was bound for the next link, so each waited for room that only its own moving would make. The loop detection
(`inGridlock`) never saw it, because one of the first cars always stood at red and a red light holds a car by no one.
Three rules:

- **Not round the block.** A car remembers the last `TRAIL` corners it came by (`cameBy`). When its plan is extended
  (`plan`, `pickNext(edge, seen)`), a way that leads back to one of them, or to a corner already on the plan, is left out
  while another way leads on. Cars no longer circle an island and queue up behind themselves.
- **Another way out.** A car that has stood `EXIT_PATIENCE` seconds at its line because the way out is full (`hold`
  "keep clear"; seconds at red are not counted) takes another way out of that junction whose exit is free (`otherWay`,
  among `ways(edge)`: the same ways `pickNext` chooses from). If there is none it stays, and tries again.
- **Not behind a car at another way in.** A car inside a junction is not queued behind a car waiting behind its line at
  another approach of the same junction, though its nose points at it for a moment of the turn (the "follow" test looks
  along the heading). It used to stand in the junction for that car's whole red.

Stuck cars over eight places, five seeds and 200 s each (gtc tool `flowmany.mjs`, a car that makes no 2 m in 25 s):
433 before, 290 with the first rule, 168 with the first two. tests/traffic-ring.test.mjs builds the full ring out of the
real junction and fails without the second rule; it also holds a car turning in the junction beside one at red.

### A kerb in a lane's path (src/mobility.js `pinches`, `PINCH`)

A lane counts as one cars can drive when a car's outline (nine points, road-safety.js `vehicleFitsRoad`) is on the
carriageway every 2 m along it (`fits`). The traffic itself tests every step. Between the 2 m places a kerb can step
into the lane's path: a pavement built out for bicycle racks or a crossing, the corner of a side street's pavement, or
a hole between two carriageway polygons. A car stopped there for good ("road"), the street queued behind it, and near
the player it was never taken off: the survey robot met two cars standing like that at (696,1522), and the dev build
showed five queued before the bicycle racks at (329,-229). 77 lanes in the loaded middle of the city had such a place
(gtc eval `lanefits2.js`: half-metre steps, the lane's ends left out), all but one with the car's right side off the
carriageway by a few decimetres for 0.5 to 2.5 m.

- `kerbSide(pose, world)` (road-safety.js) says how a pose fails: only its right or only its left side off the
  carriageway (middle, nose and tail on it, nothing in a house or on an island), or anything else.
- `pinches(e)` runs once a lane, after `fits` has passed it, every `STEP` (0.5 m) between its ends (2.5 m of corner
  blend and a metre more from each: `kerbCorner` has the ends). For each stretch with one side off it takes the first of
  `SHIFTS` (0.3, 0.6, 0.9, 1.2 m) away from that side with which the outline fits from `LEAD` (10 m) before to `TAIL`
  (2 m) after; on a two-way street no shift that would bring the car within `CENTRE` (0.15 m) of the middle line. The
  stretches are kept as `e.pinch` = [from, to, shift]. `position` moves a car's lane by the shift there (it eases
  across at 1.4 m/s like any other change of lane offset).
- No shift fits and nothing is mapped where the side is (no pavement, no water): a hole in the carriageway's polygons,
  asphalt in the picture. Kept with shift 0 and driven over as it is (`overHole`).
- Anything else in the path (a house corner, an island, the lane's middle off the carriageway, pavement with no shift
  that fits): `e.fits = false`. The lane is a trap like any lane off the carriageway and cars are not sent into it.
- Copenhagen (harness world): 80 lanes get a shift (97 stretches, every one 0.3 m, one of them to the right), no holes,
  21 lanes are closed (a house corner at (46,14) among them). tests/kerb-pinch.test.mjs walks every fitting lane with
  its shifts: none is left with a place a car cannot pass between its ends.
- A lane's ends (`kerbCorner`): through a corner the outline may leave the carriageway, and a car took it only after
  standing there half a second. 329 lane ends in the middle of the city have such a corner, and every car on them
  stopped dead and set off again. Since 26 Dec a pose with only one side off (`kerbSide` 1 or -1: middle, nose and tail
  on the carriageway, nothing in a house or on an island) is taken at once; anything else still waits the half second.
- The fit of a lane costs about five times the tests it did (the budget a step is the same: `FIT_WARM.samples`,
  `SPAWN_WORK.fitSamples`, so lanes near the player are known a little later, not at a higher cost a frame).

### Carriageways the ground had as paving (scripts/unpainted-roads.mjs)

The survey robot drove 150 m of Lindevej in Frederiksberg on pale paving, from house wall to house wall (26 Dec 2026).
The pack has the street's carriageway (OpenStreetMap, 6.4 m wide, asphalt); the ground tiles had slab paving there and
no carriageway at all. 10.6 km of the car lanes' points lay on slab paving in all (gtc-tools `lanepaving.mjs`): half of
it in no carriageway polygon (yards, forecourts, the map's rim), and 1.3 km in asphalt carriageways of a few streets
west of Sankt Thomas Plads that the surface bake had left out: Bülowsvej (366 m of its 492 m of lane), Allégade,
Henrik Steffens Vej, Lindevej (all of it), Bianco Lunos Allé, Grundtvigsvej, Amicisvej, Hostrups Vænge.

The rule goes by what is seen, a car on paving: an asphalt carriageway polygon of the pack with 10 m or more of car lane
inside it on slab paving, that being 60% or more of the lane inside it, and no pedestrian street
(pedestrian-streets.json). Its slab paving becomes carriageway, triangle by triangle of the polygon (`paintConvex`);
setts, cycle tracks, islands, lawns and the yard ground of a block of houses in it are left. A polygon that lies beside
its painted street (William Wains Gade's, 8 m off) has no lane in it and is left alone; so are car-park aisles without
lanes (a car park by Vasbygade at (-930,2030) is still one paved plain with eleven unpainted aisles).

12 polygons, 5,931 m2 in 8 tiles. kerb-pads then turned 1 m2 behind kerb rows back to paving, and kerb-level cut 20
kerb rows that ran on a metre or two across the mouths of the newly painted streets. A second run finds nothing;
tests/unpainted-roads.test.mjs holds that, and that every lane point on Lindevej is on carriageway with paving to both
sides. Allégade and Henrik Steffens Vej lie beyond where the picture camera goes; Lindevej and Bülowsvej were looked
at in the dev build before and after.

### The harness without the S-trains (scripts/traffic-harness.mjs `loadCity`)

Copenhagen's trams.json holds the S-train routes of the Boulevard tunnel, and main.js drops them: there are no trams in
the street. The harness loaded them. Its Copenhagen had rails along Nørre Voldgade, so cars there kept 3.2 m to the
right of their lane to be clear of a track, stood beside the cars that kept the lane, and Nørreport's figures were not
the game's: 6 to 16 overlapping pairs in ten runs, every one at (-276,-377), which is how it was found (26 Dec, after
a change to lane ends seemed to double them). `loadCity` now drops the paths and stops for Copenhagen as the game
does; tests/traffic-flow.test.mjs holds the two to each other. Flow figures from before that day (Nørreport above
all) are not comparable with later ones: on the same code Nørreport went from 54 stuck and 6 overlaps to 78 and 1.

### Pockets: a few lanes with no way on (src/mobility.js `pocket`)

At Christianshavns Torv the robot met a "standing queue": seven cars on 29 m of lanes, turning back and forth. The lanes
beyond did not fit the street (`fits`: a wall, a build-out of the kerb, a shut lane), on the way out only. A car could
drive in, or be put there, and found no way on: it turned at the end (a dead end is no trap), came back, and turned
again. `pocket(edge)` follows the lanes a car can drive on from an edge (not into a trap, back at a dead end) and
says whether they add up to less than `POCKET` metres; the answer is kept on the edge and forgotten when an extension
adds lanes. No car is put on a pocket's lanes (`outOfPockets` in the spawn filter; where every lane near is one, a
network of a few streets, they all stay), and `ways(edge)` leaves a pocket's lane out while another way leads on. In the whole city about 300 lanes in 160 places are pockets, most of them at the rim of the map.
At the square the flow run went from 11 to 22 stuck cars in 200 s to none.

## Engine entry (src/main.js and src/main-*.js)

`src/main.js` holds boot, the frame loop, input, the HUD wiring and the state they share. Pieces that need little
of that state live beside it and are imported by main.js only (none of them imports main.js back):

| File | Holds |
| --- | --- |
| `main-ground.js` | water mask, perched pools, ground patches, the scanned ground textures and the street-surface shader (`surfaceShader`), 1760's pavements off the cobbles |
| `main-parts.js` | `prepareParts`: what boot does to the model's building parts (duplicates, skyways, recolours, houseboats, default heights; 1760: `GONE`, `NEWER`, period heights). The scripts that need `GONE` read it from here |
| `main-furniture.js` | `tidyFurniture`: Copenhagen's mapped furniture filtered before it is built (lanes, water, benches, duplicate signs, signal heads, poles) |
| `main-page.js` | `cityDialogs`, `helpTexts`: the texts boot writes into the map, sources and help dialogs, 1760 wording |
| `main-occlusion.js` | `fadeOccluders`: fading the buildings between camera and player, once a frame |
| `main-util.js` | `json`, `unpack`, `geometry`, `pool` |

Tests that read main.js as text read all of these joined: `mainSource` in `tests/helpers/main-source.mjs`.

### R out of the car, and the gauge on foot (src/main.js recoverCar, src/speedometer.js)

In the car R is the recovery it was: the nearest clear lane spot, upright, repaired. On foot or on a ride R used to be
the reset to the starting point, the player with it ("there is no way to call the car to you", Daniel, 25 Dec). Now it
brings the car: to the nearest clear lane spot within 45 m of the player, parked; the player stays. Not during a chase,
and a car that already stands nearer than that spot stays. Taking a stopped car, bicycle or scooter from traffic was
there already (F beside it). On foot the speedometer card is hidden; a bicycle and a scooter keep it.
Tests: tests/recover-car.test.mjs, tests/speedometer.test.mjs.

### Nørreport and the Central Station on the map (src/copenhagen/landmarks.js `STATION_STARTS`)

The places named on the minimap and offered as starts are the pack's 14 landmarks. The two stations everybody steers
by were not among them ("I want Norreport, Central Station marked on the map too", Daniel, 26 Dec 2026). They are
added in the game for today's map (`city.id==='copenhagen'`; the 1760 map has its own Nørreport, the gate): a spot
in a car lane of Nørre Voldgade beside the station's bicycle beds, and one on Banegårdspladsen before the station's
front, each heading along its lane. `?start=norreport` and `?start=central-station` work like the others; the
Danish name of the second is Hovedbanegården.

The two starts are points in a car lane, not squares: `place:false`. The crowds at the squares and the season's
decorations take the list through `squares()` (landmarks.js), which leaves them out. For one ship (182, 183) they
were in it, and a crowd stood within 44 m of the point on Nørre Voldgade, some of its people in the station's
bicycle beds (seen in a check picture of the shops on 26 Dec 2026).

### Taking a car parked at the kerb (src/copenhagen/parked-cars.js `sources`)

On foot, any stopped car the player stands beside can be taken with F (player-travel.js `choices`); the prompt over the
dashboard reads "F · Enter car". That covered traffic that had stopped and a few placed cars. The 11,874 cars parked along
the kerbs were scenery. Now each of them within reach is offered too (`parkedCars.sources(x, z)`, one source a car, made
when first asked for, as the station's taxis are: parked-car-sources.js). Taken, the car leaves the kerb with its box
and the player drives it in its own body type and paint. It is back at its kerb spot when it is given up: left 300 m
behind once another car has been taken (`forgetFar`), or at a new start. The car's own box is among the walker's
obstacles, so the source says which one is its own (`covers`) and the way to its door is not blocked by it.

### A jump on foot (src/player-travel.js `jump`, `JUMP`)

"can you make it so the character can jump as well?" (Daniel, 26 Dec 2026). Space on foot (it was the brake there
too, which a walker does not need: letting go of W stops). Up at 4.4 m/s, down by 13 m/s2: 0.74 m high, 0.68 s in the
air, at the pace the walker had when the feet left the ground (no speeding up or stopping in the air; steering
stays). One jump a press: `step` jumps when Space is down and was not the step before, so the keyboard, a pad (the
left stick pressed in, L3) and the phone's Jump button (beside Run, player-travel-ui.js) all reach it. Not while
stepping out of the car, knocked down, or already in the air. The figure is drawn `actor.air` over the ground
(player-travel-renderer.js); the camera does not follow the hop. It is a hop, not a way over things: what stops a
walker stops a jumping one (a fence, a bench, a wall). On a bicycle or scooter Space is the brake as before.

The pose in the air (people-poses.js `JUMP_POSE`, `jumpOffsets`, `jumpSpecFrom`; round 46). "Jumping feels weird,
the characters should throw it's lets ahead of him, you know like a regular jumping motion" (Daniel, 27 Dec): the
walk or idle clip went on playing in the air, so the figure rose and sank standing. Now the figure is told how far
through the jump it is (`jumpPhase`: 0 as the feet leave the ground, a half at the top, 1 at the landing, from the
speed upward) and takes a pose made of offsets from standing: the feet up (30 and 22 cm at the top) and ahead (36
and 24 cm, one leg leading), reaching a further 18 cm ahead on the way down and back under him at the landing; the
wrists 46 cm up and 30 cm forward, down again by the landing; a lean of 5 to 17 degrees; knees that give 6 cm at
the landing. The rigged player is posed bone by bone from its own Idle stance (`pose`, as on a bicycle, with
`grip:false`: its trunk leans by the pose's lean and no more; the loop that leans a rider until the hands reach the
bars bent the jumper double, since hanging arms are at full stretch). The procedural figure (the player while he
carries something, and before the rig has loaded) gets the same offsets in posePerson. No footfalls in the air.
Seen in the dev page from the side at five moments (standing, 0.15, 0.5, 0.8, 0.97). Not done: a blend from the
landing pose into the walk clip (it starts at its first frame), a running jump that reaches further.
Tests: tests/jump-pose.test.mjs.

### Taking a bicycle from a rack (src/ride-sources.js `createNearRideSources`, mapped-furniture.js `rideSourcesNear`)

"make it so you can steal bikes and busses and boats as well" (Daniel, 26 Dec 2026). On foot the player could take a
stopped cyclist's bicycle or a scooter; the bicycles in the racks, the ones everybody sees, were scenery. They are
knockable sets, one per frame colour (`bikeSet`, "Parked bicycles k"), tens of thousands of bodies. A flat list of
sources would be walked by the travel system every frame on foot, so a source is made only for the bicycles round the
walker: the bodies are sorted once into 8 m cells by where they stand, a cell's sources are made when the walker first
comes by, and they are kept (the travel system holds on to the one it claimed). main.js adds them to the rides it
offers while the player is on foot. Taken, the bicycle leaves its rack and is ridden in its own frame colour
(`RACK_BIKE_COLOURS`, the list main.js bakes the scanned bicycle in); it is back in its rack when it is given up, as a
parked car is. A cargo bike beside a rack is not taken (the player's own is one). Buses: below. Boats: not yet.

### Taking a bus (src/bus-rides.js `createBusRideSources`)

The second part of "make it so you can steal bikes and busses and boats as well". On foot beside a bus that stands
(at a stop, at a red light, in a queue, resting at the layover on Nørre Voldgade), the prompt says "Take the bus" and
F takes it. The bus leaves the bus service: its source marks it `done`, the simulation drops it at its next step and
sends another along the line later, out of sight (bus-simulation.js, the rule under "No bus appears in view"). From
then on it is the player's car: `PlayerTravel.interact` gives the new car the source's `size` (front and back 6 m
for a 12 m bus, 7.5 m for an articulated one: physics.js `carSamples` feels its nose and tail there, as with the 1760
coach), and player-car-renderer.js draws it with the bus service's own model (`createBusModel`, its line number and
destination on it) instead of a car body: no dents, no steered wheels. The camera stands further back and higher
(driving-camera.js `BUS_RIG`: 14 m behind the bus's middle and 6 m up at the default zoom; the car's rig would sit
inside the bus). It drives with the car's engine and brakes (not slowed down to a bus's). Left behind, it stands
where it was left like any car the player took. A source is made once per bus and kept (a `WeakMap`), since the
travel system holds on to the one it claimed. A bus under way cannot be taken (over 1.2 m/s, as for a car).
Not built: passengers, doors that open for the player, the bus's own width in the physics (it is felt 2 m wide, the
model is 2.55 m).

### Shoving a bus (src/bus-simulation.js `knockBus`, `BUS_KNOCK`, `slide`, `busWayOut`)

"You cannot push other busses, I wanted to collide into one and I was stopped" (Daniel, 27 Dec, driving a bus). The
player's speed was set to 0 at the first touch of a bus, in a car and in a bus alike. Now a hit at 4 m/s (14 km/h)
or more shoves the bus off its route: it takes a share of the player's way by how long the player's vehicle is
(`share`: a car .21, a 12 m bus .545, times `boost` 1.5), slides with friction (`friction` 5.5 m/s2, at most 14
m/s), turns by where along its side the blow fell, and stops dead at a house, at another bus and at any vehicle in
its way. The player keeps most of the rest (`keep` .7 of what the share leaves) and drives on, and the hit counts
as a crash (main.js: damage and the finale's transit impact, from `knockSpeed`). A shoved bus leaves its route for
good: it stands as a wreck where it came to rest until the player is 150 m away, or 40 m and not looking, and at
least 8 s have gone; the supply sends another along the line. Wedged against what stopped it, it is a wall to a
second ram that way (`wall`), and can be shoved back off it from the other end.
Under 4 m/s it is a touch and the old rule holds: the player stops. The way out of a touch is now the shorter of
sideways and along the bus (`busWayOut`): a crawl into the rear set the car 2.6 m aside, as if it had come from
the side. In the frames after a shove, while the bus still slides away faster than the player comes, no rule
applies (the touch rule stopped the player dead there).
Seen in the sandbox, frame by frame: a car at 50 km/h into the rear of a city bus on Frederiksborggade: the bus
5.4 m on and at rest, the car behind it, 3 cm aside at most, 16% damage; a bus-sized player with the throttle
held: seven shoves over 65 m, then the bus stood against a vehicle and the player stopped behind it.
Not built: a shoved bus does not knock people, bicycles or posts over, and does not push the vehicle it stops at.
Tests: tests/buses.test.mjs (the last two).

### The starter rides keep clear of kerbs (src/player-travel.js `starterRides`, `kerbsRound`, `RIDE_KERB`)

The robot's helper at the Nørreport start, 26 Dec: the cargo bike stood on the kerb of the cycle track under the
roof, 1.8 m right of the car. The starter bicycle and scooter are put on the pavement nearest the car, and the
pavement was told by the pack's polygons, which know nothing of a track the survey cut into the ground. Now the
first choice is a spot on the pavement where neither the ride's middle nor its two ends are within 1.2 m of a kerb
row (`world.kerbs`, the rows as laid; read once a start, those within 45 m): not astride a kerb, and not on a track
(2.2 m between its kerbs). Where the pavement is too narrow for that the ride stands where it stood before.

### Taking a boat (src/boat-rides.js `createBoatRideSources`, src/player-travel.js mode `boat`)

The third part of "make it so you can steal bikes and busses and boats as well". On foot on a quay within 3.5 m of a
moored boat's hull (`BOAT.board`), the prompt says "Take the boat" and F takes it. The boat leaves its mooring
(boats.js `take`: its instance is drawn with scale 0) and is the player's ride, a fourth travel mode beside walking,
the bicycle and the scooter. Left more than 300 m behind it goes back to its mooring (`PlayerTravel.forgetFar` ->
`release` -> boats.js `putBack`); so does every taken boat at a new start.

- **Which boats.** The moored motor boats, sailing boats and wooden two-masters of boats.json (1,151 today, less the
  ones thinned and the ones that do not float free; the wooden ones in 1760 too). Hull sizes are boats.js's hulls
  times the mooring's scale (motor 6.5 x 2.2 m, sail 8 x 2.4 m, wooden 13 x 3.6 m; checked against the loaded models'
  bounding boxes in the page: sail 8.0 x 2.5, wooden 13.1 x 3.7 without its bowsprit). Top speeds: 6.5, 4.2 and
  3.6 m/s. The 1760 harbour's ships (26 m and more) and the tour boats and harbour buses are not for taking.
- **Where a boat can be** (`boatCollision`): ten points round the hull, every one on mapped water with no road or
  paving over it, inside the play area, in no house and in no other hull (the boats moored within 45 m, and the tour
  boats and harbour buses where they are now: `bodies`). That is the walker's water rule turned round. A bridge is a
  road or paving over the water, and the game's bridges are ground raised to the deck (terrain.js `raiseBridgeDecks`),
  so no boat goes under one: a taken boat stays in the basin between two bridges. Not built: going under bridges.
- **How it moves** (`PlayerTravel.step`): W to its top speed at 1.5 m/s2, no power and it loses its way at 1.6 m/s2,
  Space the same, S backs at 1.3 m/s. It turns at up to 0.8 rad/s, less under 2.5 m/s and hardly at all standing. A
  hull turns about its middle, so beside a quay its stern swings into the quay: the quay shoves it off, up to 10 cm a
  step, to whichever side is clear (without this a boat alongside could not turn away at all: the first test in
  tests/boat-rides.test.mjs sat at 1.7 m from the quay for six seconds). Head on, it stops; it never throws the
  player off.
- **Getting off** (`exitPosition` mode `boat`): F when it lies still, onto the nearest spot a walker can stand within
  0.7 to 3.1 m of the hull (`BOAT.ashore`), beside it first, then off the bow and the stern, with no house between.
  Mid-water: "No quay within reach. Bring the boat alongside one." The boat lies where it was left, to take again.
- **How it is drawn**: the fleet's own geometry and material for that kind (boats.js `model`: the Blender model
  where loaded), sunk and bobbing as at the mooring (player-ride-models.js `createRideVehicle`), at the water's
  level under it (`floatBoat`: terrain.js `waterAt` less the 10 cm the sea is drawn under it; the actor's `afloat`,
  read by the renderer and the camera where a raised deck's `deckY` is). The player stands at the helm, still
  (`stand` per kind: the cockpit of the motor boat and the sailing boat; on the two-master the stern quarter beside
  the mizzen boom, because amidships the furled sails hang at head height and the deckhouse hid the figure in the
  first check picture). The camera stands back by 2.4 times the hull's half length and up by 0.75 times
  (`travelCameraPose`). The gear box reads BOAT; the hint "W / up to sail, Space to brake, F to get off".
- Checked in the dev page with the game's own keys (26 Dec): at Frederiksholms Kanal (619,488) the prompt read
  "F · Take the boat", F took the motor boat, W and D took it off the quay and round; F mid-canal gave the message;
  back alongside, F put the walker on the quay and the prompt offered the boat again. A sailing boat at (579,446)
  and a two-master in Nyhavn (783,-53) were taken the same way.
- Speed (round 46). "Boats should also pickup speed" (Daniel, 27 Dec): a motor boat was at its 6.5 m/s (23 km/h)
  four seconds after W and stayed there. Top speeds are now 13 m/s for a motor boat (47 km/h), 7 for a sailing
  boat under engine, 5.5 for a wooden two-master, and a boat picks up speed: `TRAVEL_MODES.boat.ease` (.7) takes
  the pull from its full 1.6 m/s2 at rest down to 30% of that at top speed, so each second adds less than the one
  before: a motor boat is at 5.4 m/s after four seconds, 9.3 after eight and at its top after fourteen.
  Turning is as before (0.8 rad/s), so the circle is wider at speed. Unit-tested (tests/boat-rides.test.mjs); not
  sailed in the dev page this round.
- Not built: a wake, an engine sound, sails that set, mooring lines, the R key bringing the boat, people aboard,
  boats on the lakes (no boats are moored there).

### Swimming (src/player-travel.js `SWIM`, `swimCollision`, `swimSpot`; people-poses.js `SWIM_POSE`; round 47)

"And is it difficult to add swimming? so you can just jump out" (Daniel, 27 Dec). Mid-water F answered "No quay
within reach". A swimmer is a walker in the water: `actor.swim`, with `actor.afloat` the water's level as a boat
has it. The travel mode stays `walk`, so everything that asks "on foot?" still gets its answer, and nothing new
has to know about a fifth mode.

- In: F on a boat with no quay in reach puts him in beside the hull (`swimSpot`: 0.6 to 1.5 m off either side,
  then off the stern and the bow); the boat stays where it lies. A jump at the water's edge takes a walker in where
  there is water to swim in within 1.7 m ahead (walking at the edge still stops: "Jump to go in for a swim.").
- Swimming: where a boat may float (mapped water with no road or paving over it, so not under a bridge), a house
  or a hull in the way; 1.3 m/s, 2 m/s with Shift, slowly backwards; no jump; the sea bed's slope is nothing to him.
- Out: at a bank, where ground a walker may stand on lies within 1.8 m ahead, he stands there at once (no climbing
  animation: a slide over the water would draw him on the sea bed, and the camera with him). Not into a house.
  F beside a hull boards the boat, as from the quay. A car or a bicycle ashore cannot be taken from the water.
- The figure: its feet `SWIM.sink` (1.3 m for a 1.75 m figure) under the water's level, so the water stands at the
  shoulders; a breast stroke at the surface that turns with time and with the way he makes, a lean of 29 degrees
  (the rig by `pose` with `grip:false`, as the jump; the procedural figure in posePerson). No footfalls, no Jump
  button on a phone, the dial hidden as on foot, its own hint the first time.
- Played in the dev page at Frederiksholms Kanal: F on the quay took the motor boat; F in mid-canal put the player
  in beside the hull; W swam at 1.3 m/s; turned to the nearest bank he stood on the quay after 9 m; a run and a
  jump from the quay took him in again. Pictures from the side, the front and the game's own camera.
- Not built: a splash, a swimming sound, ripples, getting out of a car that drove into the water, drowning,
  swimming under bridges, the police following into the water.
Tests: tests/swimming.test.mjs; tests/boat-rides.test.mjs (F in mid-basin).

### Nørreport, 27 Dec 2026: the unseen wall, the metro's stair in the pedestrian street, the letters at the stairs, the kerb across the walk

(src/main-parts.js `drawnRoadWalls`; scripts/station-structures.mjs `survey.open`, `survey.signs`, `SIGNS`; src/station.js
`SIGN_PLATES`, `plate`; scripts/street-survey.mjs "Rosenborggade's mouth"; docs/places/norreport.md)

"in norreport I am blocked by something invisible there / you need to make the other entry to the metro, going on
stroget. And you also forgot to add the S train symbol and the M from metro in all the entries / weird curb that should
not exist there" (Daniel).

**The wall.** road-walls.json makes solid the walls the city model draws down to a mapped road. main.js left out those
of a place's hidden blocks (`placeHidden`) but not those of the blocks the station file switches off (stations.json
`off`: the roofs' and stairs' blocks, which station.js draws itself). The fourth roof's block left a strip 3.9 m long
and 3.5 m high at the kerb of the cycle track, (-213.1,-440.4) to (-210.5,-443.3), with nothing drawn there. Found by
listing every solid thing round the station from the running page (the world's solids and its collision footprints,
each with how many of its corners lie on a carriageway). `drawnRoadWalls(walls, hidden, off)` leaves both kinds out.
Three more strips of the same kind stood inside the metro's glass lift on the island.

**The stair.** A way down in the open street: `survey.open: [{at, down, half, rail, sign}]` becomes a well like the
others (`down` is the way the steps go; `yaw` is its angle). The ground's shader leaves the well out (ground-pits.js,
at most 12 wells: there are 9), the well is solid to feet and wheels, and the walkers' footways are led round it with
the other station solids. Read off the orthophoto in the street's own frame; which end is deep was read from the
shadow of the house opposite, which falls further into the opening where its floor is lower.

**The letters.** Every well has `signs`: the lines its stair leads to, a letter each (`survey.signs` for a surveyed
place, `SIGNS` = 'M' for a way down that belongs to none: Rådhuspladsen's two and Aksel Møllers Have's). station.js
stands a steel post on the rail's corner at the stair's head and hangs a square plate for each letter, a face to each
side, one over the other. `SIGN_PLATES`: a white S on red, a white M on slate, in the game's own lettering. They are
not the operators' marks (the S in its red hexagon, the metro's M): the repo is public and carries no brand marks.

**The kerb.** The city's ground ran Rosenborggade's carriageway out across the pedestrian Frederiksborggade (a turning
head and a stub to the far fronts, 99 m2), and the kerbs, which are read off the ground, went down both its sides.
street-survey.mjs `paved` turns it to slab paving from the line of the east corner's front; unpainted-roads and
kerb-pads had nothing to add, kerb-level and kerb-edges were run after it (five rows gone, two shorter).

The lane graph runs Rosenborggade on to that turning head, which now lies in the walk's paving: the game's cars would
have driven out among the walkers to turn. scripts/pedestrian-streets.mjs `deadEndsInPaving` adds to its list a street
that ends in a pedestrian street: a lane whose far node no other street leaves, whose last 8 m lie on paving, with a
pedestrian-street post within 30 m of that end. One street in the map is such a one; traffic and the police keep off
its two lanes (pedestrian-streets.json, 16 spots), the player drives where he likes.

### Kultorvet (src/copenhagen/kultorvet.js; docs/places/kultorvet.md)

"work on that market next, before the round tower. In reality looks v different now. There's a flower shop, statue,
etc" (Daniel, 27 Dec 2026). The square was bare pale paving with the city model's round tower on it.

`createKultorvet(data, groundAt, {coarse})` builds what the photograph shows: the fountain (a floor of rings in two
stones, 14 small jets, a rim a metre wide that is a seat, the line in the paving round it), the flower and fruit stall
(six parasols, four tables of crates filled from the market's own pieces by `produceBatch`, 56 buckets of flowers on
steps), a tall mast with two tiers of lamps, and a round bench at the mapped tree nearest each place in
`KULTORVET.benches`. It returns `{group, obstacles, people, rings, count}`: the people (13 on the rim, a seller, the
buyers, one on each round bench) go into the list the market's sellers are in (one instanced crowd), the obstacles
are solid, and `rings` are what the walkers' footways are led round (`walksRound`, with the station's bicycle beds)
and what `kultorvetFurniture` clears of mapped street furniture.

Three things are other modules' work with a line of data each: the old kiosk is a bar in stations.json (`bars`, by the
city model's block where the pack has no footprint: `{part, name, at, r, front, clock}`; station.js draws a clock face
on four sides of the lantern, and a name board for each bar: both bars carried the first one's name until the list was
grouped by text); the statue is a monument (kk-monuments.py gives "Hyldemor" the kind `bench` and a turn by hand;
monuments.js `KINDS.bench` is `flat`: a thin slab for a plinth, the bench's own outline solid); the cafés' eighteen
tables are in cafes.json.

### What a drive on ship 212 turned up at Nørreport (27 Dec 2026)

- **Footways go round the stairs.** A footway that clipped the head of the metro's stair in the pedestrian Frederiksborggade by half a metre was
  walked as mapped (the walkers' line itself is never tested against houses). `wellRings(solids)` (station.js) gives every stair's outline and
  main.js hands them to `walksRound` with the bicycle beds.
- **A café's tables keep off a stair.** `createShops(file, groundAt, {clear})`: a table whose middle is within `SHOP.clear` (1.7 m) of one of the
  outlines is left out with its chairs and guests. The corner café's last two tables stood 26 cm from the stair's glass and held the player.
- **The car shoves the player's own bicycle or kick scooter.** `shoveRide(ride, from, to, free)` (player-travel.js) moves it along the car's step
  and to the side it stands on, where it can stand; the car keeps `SHOVE.keeps` of its speed a step. A car left standing still stops the car, and
  so does a ride with a wall behind it.
- **A walker held on every side steps clear.** `PlayerTravel.squeeze(obstacles)`: when no step of 35 cm is open in any of eight ways, the walker
  is put on the nearest clear spot within 3 m, ahead first: past cars and rides, past street furniture only when there is no other spot, never
  through a house, a stair's well or water. main.js asks after two seconds of walking on the spot (`footWatch`, the car's stuck watch again).
  Somebody pressed to a wall or a fence can still step back, so is not held and stays.

### The Round Tower: Regensen's arcade, the hot dog stand (docs/places/rundetaarn.md)

"in front of the roundtower in that building there's a passage, and a hotdog stand should be there" (Daniel, 27 Dec 2026).

- **A covered walk in brick.** shops.json `arcades` rows may carry `look:'brick'` and `wall` (the model part's wall colour, written by
  scripts/shops.mjs). copenhagen/shops.js then builds piers on granite feet and round arches from pier to pier in that colour with the walls'
  own brick grain (`brickOf`: facade-grain.js on a plain material), a white ceiling, a yellow brick floor, a plinth along the wall set back,
  and no lamps (`SHOP.brick`). An arch springs no lower than `spring` over the ground and leaves `crown` of brick under the ceiling; where the
  bay is too narrow for a half circle at that height it is an ellipse.
- **`model` in an `ARCADES` row**: the line of the model's own wall, for a house whose mapped outline is not parallel to it. A front snapped to
  the outline assumes one offset along the whole front (`wallOffset`), and on Regensen that found 13 m of 39. With `model` the script takes the
  line as given and `modelOut` gives the way it looks.
- **The wall set back is plain** (facade-renderer.js `plainBacks`): the walk's back line is handed to `setShopFronts` with the shops, so the
  house's guessed ground-floor windows and doors give way there as they do behind a shop front. `shopParts` carries `look` to the part.
- **Not built:** the walk's open ends. `cutArcades` opens a side wall that stands square to the front (`ARCADE.turn`, all three corners of a
  triangle within `ARCADE.reach` of the end). Regensen's side walls leave at 57 and 73 degrees in triangles up to 60 m long.
- **Seeing a cut wall in a check picture:** houses are built in detail round the car, not round the camera. With the car 370 m off the wall
  stood uncut with painted windows, and the piers were drawn in it.

### The railway cutting by the Central Station (docs/places/hovedbanegaarden.md)

"the area in front of it looks weird. Also we can make it much nicer" (Daniel, 27 Dec 2026). The cutting stood as a pale paved bowl with
rails on it, open to walk and drive into, and the streets round it tilted down to its rim.

- **scripts/rail-cuttings.mjs** reads a cutting off the game's own data and writes cuttings.json: `ring` (the rim: the outline of the
  unpainted ground round a seed, `rowOutline` then `simplifyRing`), `floor`, `walls` (one across each end, where the mapped tracks stop on
  the slope and a train has `CUT.clear` under the street: `endsOf`; a mapped stretch's end that another stretch shares is a joint, not an
  end) with their tunnel `mouths`, and `lids` (the rim's outline beyond each wall).
- **It carves terrain.pack** (`carve`): every sample outside the rim within `CUT.street`, and every sample inside that has the rim in one
  of its four cells, comes up to the street's level, read `CUT.far` further out square to the rim's nearest side. A sample on the rim
  itself has to come up too (left low it was a pit 9 m2 wide and 4 m deep, and terrain-pits.mjs filled one of the three). After it:
  `lane-ground.mjs --write` (its checksum is the terrain's). Tiles, kerbs, furniture and trees take their heights from the terrain at load.
- **copenhagen/rail-cutting.js** `createRailCuttings(file, groundAt)`: the balustrade on the rim (instanced balusters and piers; one solid
  a side, pushed into `streetObstacles` because the world is made after the rails are), the wall's top (`CUTTING.ledge`: 4.6 m, see the
  place file for why) and face straight down, the floor as one flat sheet at the floor's level, the end walls, mouths and decks. **The terrain's ground is
  not drawn inside the rim** (`pits`: a convex outline `CUTTING.pit` inside it, to `ground-pits.js` `setCuts`); until round 53 the
  ballast lay on the terrain and its slopes came through as pale peaks. `hidden(x,z)` (`trackHidden`): under a deck, under the
  wall's top strip and within `CUTTING.track` outside the rim, where rails.js (`shownStretch`) draws no track; `level(x,z)`
  (`trackLevel`): the floor's height inside a rim, which rails.js takes instead of the ground's. `cuttingFurniture` and main.js's
  tree filter keep the floor clear.

### Round 71 (29 Dec 2026): a door to every house in Nyboder, what a shop shows, no bricks behind shop glass

- **Row doors** (`front.doorEvery`, `ROW_DOOR`, facade-renderer.js): Nyboder's rows had one street door to a wall piece,
  the town-house door with a stone surround and a fanlight, 2.9 m on a floor 2 m high. A front with `doorEvery: n` and
  floors counted from the eaves has a plain board door in every n-th bay in place of that bay's window, by the wall's
  own foot there, a light over it where the floor above leaves room; where the wall is too low for both, the window over
  the door gives way. No level plinth on a front counted from the eaves (it ran from the wall's lowest point).
- **Windows by the street's level** (`rowGrounds` in main-parts.js, `facade.rowGround`, `eavesAt`): the helper on ship
  236 found the rows "drawn at three heights": ground-floor windows at the pavement on Suensonsgade's north row, a
  window's height up on its south row, over the parked cars' roofs on Haregade's. The model's walls are 3.3 to 5.2 m
  over the street from row to row (`gtc-tools/walltop.mjs`), and round 70 counted both floors down from the eaves. Once
  the ground is known the game samples the street's level at five places along each long side of a row's mapped outline
  and gives it to the row's front (the fronts are made in a worker, which has no ground). A ground-floor window then
  stands 0.9 m over the street and the upper one 0.28 m under the eaves (a wall's top is read in 5 cm steps: at 0.2 m
  the frame reached past it on some bays, which were then left without a window: 8 of 13 on the south row's check
  picture). A wall less than 3.7 m over the street anywhere along it takes the ground floor's windows alone
  (`rowFloors`, `EAVES.two`): two floors squeezed into 3.3 m stood 12 cm apart on three bays and one alone on the
  rest (Suensonsgade's north row). From 3.7 m both, at least 0.5 m apart, lower than 1.15 m under 4 m. A door stands
  on the street's level. A row's gable end has no street door (the
  town-house door stood on a ledge half a door's height over the pavement at Suensonsgade's east end).
- **What a shop shows** (`scripts/shops.mjs` `SHOW`, shops.json `show`, `copenhagen/shops.js` `room(kind:show)`): 29
  clothes shops showed one rail and three figures (ten of fifteen fronts on Østergade alike, the helper on ship 234), and
  the jewellers, the homeware shops and the bicycle shop showed the electronics shop's tables of screens. By the
  made-up name: `men` (dark jackets, two suits), `dresses`, `shoes` (four shelves of them, a bench), `folded` (stacks
  on shelves and a table), `jewels` (glass cases, boards on the wall), `home` (vases, bowls, bottles), `bikes`,
  `counter`. The walk-in room's back wall and shelves follow (`walkIn.goods`; no clothes rails in a shoe shop).
- **No bricks behind shop glass** (`facade-grain.js`): the wall shader lays bricks by colour on every upright face but
  plaster (aGlass 0.2). What stands behind a guessed shop window (`display`) is in the glass's batch (aGlass 1), and
  its red and yellow goods were laid in the scanned brick since 28 Dec ("brick-patterned squares and posts as goods",
  the helper on ship 235). Anything flagged from 0.1 up is no brick now.

### Painted shop pictures (round 72, 29 Dec 2026; src/copenhagen/shop-pictures.js)

"is there a way to make these more convincing? they looks like the utmost shit.. even if it's just an image, like to
look more real.. why are you going only for the roblox cheap ass boxy look?" (Daniel, of KAPPEN's window and room).
A shop window was one 512 by 256 canvas of flat rectangles (`room()` in shops.js: a white wall, silhouettes of suits),
stretched over the whole front, a strip of it to each pane, and the same picture again on the wall behind the counter.

- **Displays** (`paintDisplay`, `DISPLAYS` by key `kind` or `kind:show`): a picture is four square bays, one to a pane.
  Each bay is a dressed window: the shop beyond it out of focus (`beyond`: painted on a small canvas and drawn large),
  boards running back (`boards`), dummies or goods on blocks, lamps with their pools (`lit`), the street's light on
  the glass (`glass`), a fine speckle (`grain`). What makes a thing look round is `solid`: its colour, then a shaded
  left and right side, a lit band off the middle, and darker towards its foot, all clipped to its outline; where it
  stands, `contact` lays a soft dark patch. `dummy` draws a shop dummy in a jacket, a coat, a knit, a shirt, a dress or
  a blouse with trousers or a skirt; `turned` a vase, a bottle, a jar; `bust`, `watch`, `ringBox` a jeweller's things;
  `screen`, `headphones`, `phones` an electronics shop's.
  Painted kinds (`PAINTED`): clothes, clothes:men, clothes:dresses, clothes:folded, clothes:shoes, gadgets,
  gadgets:home, gadgets:jewels: 54 of the 93 fronts. The food shops, bars, the bookshop and the bicycle shop keep
  `room()`'s flat picture for now.
- **A pane shows one bay** (`bayOf`, `SHOP.paneMost` 2.6 m): a front of a painted kind is cut into panes of 2.6 m at
  the most, each takes the next bay (another start for each shop), and a pane narrower than it is high shows the
  middle of its bay, as much as it is wide. Nothing is squeezed and the widest pane stretches its bay by a quarter. So
  nothing that matters stands in a bay's outer fifth.
- **The wall behind the counter** (`paintWall`, `WALLS`, `roomWall`, `wallOf`): a picture of its own, two squares
  wide, floor to ceiling: a shelf, a rail of garments or rows of goods, drawers along its foot.
- **The room's own surfaces** (`tquad` in shops.js: a quad with a place on a picture): boards on the floor
  (`paintBoards`, 2 m of picture repeated, running in from the door), plaster on the side walls and the front's
  inside (`paintPlaster`: lighter where the lamps fall, shade under the ceiling, at the floor and in the corners), a
  panelled front on the counter (`paintCounter`), a till and a card reader on it, four lamps let into the ceiling.
  They are room materials like the rest (unlit, no ambient occlusion). Without a canvas (the tests) they are the flat
  colours.
- **The side walls of a painted kind** carry the wall picture too (a room 2.9 m deep or more), 1.2 cm inside the
  plaster, with a low cabinet under it (0.85 m, a panelled front, a top). The box garments on rails and the box goods
  on shelves are gone from these rooms; the kinds not painted yet keep them.
- **The plaster of the front's inside ends inside the door's jambs and head.** With its edge in a jamb's own face it
  showed as a dashed pale line down the black frame (KAPPEN, seen from the room).
- Wall pictures are room materials ('Shop wall'), the window panes stay plain pictures ('Shop window').

### Pictured people: a test behind `?people=real` (round 74)

Daniel, 29 Dec, of a Barcelona city game (github.com/jcllobet/volta): "Why does their looks os good?" Looked at in his
browser: its houses are made by rule like ours; what is better stands in front of them, and people first. To "fetch a
first set of Rocketbox people ... and try them as walkers on Strøget?": "yes".

- **Source:** the Microsoft Rocketbox avatar library, github.com/microsoft/Microsoft-Rocketbox, MIT (Copyright (c) 2020
  Microsoft; the licence text is public/models/people/rocketbox-LICENSE.txt). Fetched: ten adults' models and colour
  pictures (40 MB an avatar: a 0.6 MB FBX and three 2048 px TGAs) and twelve motion-capture clips, 427 MB in all, into
  the workspace only. The avatars: Female_Adult_01, 04, 07, 09, 14 and Male_Adult_03, 04, 07, 12, 17 (everyday clothes,
  jackets, a mixed street).
- **Built** by scripts/people/rocketbox_build.py from FBX2glTF's output (npm fbx2gltf): X_F01 ... X_M20 (thirty since round 80), each ONE skinned
  mesh on the library's own skeleton (3ds Max Biped, 80 bones, "Bip01 ...") with ONE picture: body, head and the hair
  cards laid into a 1024 px sheet (WebP with alpha; the head gets 320 by 512 of it). 6,700 to 9,300 triangles,
  217 to 376 kB a person gzipped, 3.4 MB for the ten and their clips. Nothing of the mesh is moved and no bone renamed.
- **Clips** (anims_xf, anims_xm: every woman has one skeleton, every man another, so a clip fits all of its sex): Walk,
  Run, Idle, Wave from the library's motion capture. The library's walk carries the walker 1.5 m forward on Bip01: here
  it plays in place, and lasts as long as the game's speed for it takes (1.25 m/s walking, 3.4 m/s running), so the feet
  do not slide. A bone the clip holds still in another pose than the character's (the fingers) gets that pose.
- **In the game** (skinned-people.js): a pictured person keeps the material of its file (`model.pictured`); the baked
  crowd draws it smooth with its picture (normals from its standing frame, summed over the picture's seams) and not
  flat shaded in vertex colours. With `?people=real` the street's walkers, near and far, are these ten
  (main.js `walkLib`, `walkPick`); café guests, riders, market crowds, statues and the player keep the others, and so
  does 1760. Who runs, falls or pushes a pram is the plain figure dressed in the person's own colours
  (people-looks.js, printed by the build script).
- **The far version** (past 32 m, a third of the triangles): thinned to a third all over, lips and eyelids folded in
  and the dark inside of the mouth lay on the face. Daniel saw it in the check picture: "why is their face diformed on
  the bottom row?" Now (a) the build script finds the hollows of the head by rays (the mouth behind the lips, the
  nostrils, the backs of the eyeballs: about 350 triangles), puts them last and counts them (`extras.inner`), and the
  far version leaves them out; (b) the face keeps every triangle (the front half of the head from chin to hairline:
  locked vertices); (c) the rest is thinned with an eye on the picture (meshoptimizer `simplifyWithAttributes`). A far
  walker is 3,000 to 4,200 triangles (2,000 to 2,800 without the face).
- **Not done:** sitting and riding poses for them (people-poses.js does not know the Biped's bone names yet), a talking
  clip (fetched, not built in), relief for the cloth (the library's normal maps were not fetched), phones (not
  measured: the switch is off by default everywhere), and whether ten are enough for a street.

### A game left behind kept its graphics memory; a loss switched the shadows off for 30 days (round 75)

Two findings about "game is blocked" (Daniel, 29 Dec) and about how the game looks on his own computer.

- **A page the browser keeps for the Back button kept everything.** Measured in Chrome with the back/forward cache on
  (gtc-tools/bfcache.mjs): with the game left for a text page, `pagehide` says `persisted` and the GPU process still
  holds 1,594 MB; 382 MB with the fix. Travelling in time was such a navigation (`location.href=`), so was any link
  and back, and any new address typed or sent into the tab (the robot's helpers did that all day). Each left a frozen
  game with its graphics memory behind, and the one in view can pay for them with its own graphics.
  - game-resilience.js: a page put aside (`pagehide` with `persisted`) gives its graphics back (`onPark`; main.js
    loses the renderer's context on purpose). That loss is not shown and not recorded. Back on the page, it starts
    again: that reload is no recovery, nothing failed; a real loss still waits for the player.
  - main.js: travelling in time uses `location.replace`: the era left is not kept behind.
  - Not proven that this caused the two losses of 29 Dec (both about 111 minutes after a load). Also seen: in one
    tab the JS heap read 1,273 MB after a first load, 2,708 after a second, 3,238 after a third (limit 4,192),
    2,114 a minute later: the page before is not collected at once.
- **After a recorded graphics loss every start ran without shadow maps for 30 days** (`gpu-lost`, main.js
  `gpuLostRecently`), on any device. The rule was made for phones whose GPU cannot draw them. Daniel's Brave had a
  loss recorded at 10:01 UTC on 29 Dec (and others in the days before, most of them in the robot's tabs): his own
  play there has had no sun shadows since. Now: on a computer only a start within ten minutes of a loss is careful
  (no shadow maps once); a phone keeps the 30 days.
- The quality level that fell from 0 to 8 in the helper's tab (status part 35): the governor steps down when frames
  stay over 24 ms for 4 s and never steps up in a session (quality-governor.js, as designed). In the helper's tab
  the window lay behind others while the tool made the page count as visible: frames came slowly and counted. A
  computer stores no level between visits (a phone does, for a week). Nothing changed here.

### The pictured people are the rule on a computer (round 75)

Daniel, 29 Dec, to "Want the new people on by default?": "yes". Measured on his laptop first: 60 fps at the top
quality level with them round the car at the Round Tower.

- main.js: the street's walkers are the ten pictured people unless `?people=old`; on a touch screen only with
  `?people=real` (not measured on a phone). 1760, café guests, riders, market crowds, statues and the player: as
  before.
- people-looks.js `REAL_PEOPLE` is a woman and a man by turns: the last quality step draws only the first six kinds,
  and five of the first six were women.
- Ten are few: the same person twice in one view is common. More avatars need Daniel's yes (40 MB each to fetch).

### Rooms: what a shop has once is on its back wall alone (round 75)

The 51st helper in SPYD & DEJ: three spits in one small room and the same red menu strip round every wall. shops.js
`ONE_WALL`: for cafés, coffee bars, bubble tea, the kebab bar, burger places, bars, the juice bar and the money
exchanges the wall picture is the back wall's; the side walls are plaster over their low drawers. Rails of clothes
and shelves of books, bread or goods still run round the room. And the homeware shelves' ninth colour was a near
black that read as a hole at room distance ('#2a2f3a'): a blue grey now.

### Gammeltorv, Nytorv, Nygade, Vimmelskaftet's west end: setts, the Caritas fountain, granite, six shops (round 85)

docs/places/gammeltorv-nytorv.md has what was looked at (the aerial view, visitors' photographs of 2016, 2020 and
2025, street views of Apr 2025) and what the game had: two bare squares of pale slabs, no fountain.

- **The squares in setts.** copenhagen/stroget.js `SETT_PLACES` = Gammeltorv, Nytorv: `strogetSquares` gives the
  pack's own paving of those names to `settPaving` with no key of its own (the setts'). About 8,000 m2. "Kongens
  Nytorv" is another name and has its own ring.
- **Nygade and Vimmelskaftet in granite slabs** (`STROGET`, two more lines with each street's way). Vimmelskaftet
  bends: its way is its long middle part's, and the rows lie up to 18 degrees off square at its west end. The middle
  lines come from the polygons (gtc-tools/streetmid.mjs), not from a chord: a chord through Nygade ran through
  houses. Vimmelskaftet's polygon runs on east of Badstuestræde to Amagertorv's west end, so that stretch has the
  granite too.
- **The Caritas fountain** (copenhagen/gammeltorv.js `createGammeltorv`): at the monument register's point
  (-229.8, 214.4), on the lowest ground under it: three octagonal steps (5.6 m out), a stone basin, a pedestal with a
  wide dark bowl, a column with three plain figures, water in the bowl and the basin and six thin falls between.
  One solid (the base's octagon); the city's walkers go round it (`caritasRing` in main.js); mapped furniture under
  the base is left out (`gammeltorvFurniture`). Plain shapes: no likeness of the figures.
- **Eight houses in the colours seen** (house-colours.json, "Strøget (Nygade ..." and "Strøget (Vimmelskaftet's
  west end ..."): the red-brick house by Gammeltorv, the big brick house by Nytorv, the pale grey stone-clad house,
  a pale plain house, two white rendered parts of one shop front, a salmon house, the house in dark polished stone.
- **Six shops** (scripts/shops.mjs places 'Nygade' and 'Vimmelskaftet'): NUDELHUSET (a noodle restaurant, red),
  HUD & HELSE (the chemist chain's made-up name, a branch), SKJORTEN (menswear, dark awnings), DANSKE MINDER (the
  souvenir chain's made-up name, a branch), GARDEROBEN (a clothes chain's two-floor front), LEGEKASSEN (a toy shop:
  its window shows the souvenir shops' small bright goods, the nearest picture there is).
- Not done: the court house's columns and pediment, the old town halls' outline in the paving, the kiosk between
  the squares, café tables on Gammeltorv, the planters down Nygade, the houses round the squares, most houses of
  Vimmelskaftet's west end.

### The Central Station's forecourt in setts, its cars and bicycles; the bus roof on Bernstorffsgade (round 86)

docs/places/hovedbanegaarden.md "Round 86". Module: `src/copenhagen/banegaardspladsen.js`. Tests: tests/banegaardspladsen.test.mjs.

- **The frame.** `FORECOURT`: t along the station's north front from the pavilion's middle (east is plus), s out of the
  station (minus toward the cutting); `forecourtPoint(t, s)`. gtc-tools/forecourtmap.mjs draws the place as a letter map in
  that frame (roadway, mapped pavement, house, cutting), forecourtisland.mjs measures the island inside the loop.
- **The floor in setts.** `FORECOURT_SQUARES`: one ring from the wings' wall (s 8, inside the houses) to the balustrade
  (s -37), t -58 to 57. It is added beside the squares already set: surface-tiles.js `addSettSquares(list)` (main.js, a
  statement of its own after `setSettSquares(...)`, which three tests pin whole). No key: Kongens Nytorv's pale setts.
- **The car park.** `forecourtCars()` gives 14 cars in parked.json's shape, a row across the island inside the loop (5 to
  6 m deep), three bays empty, noses in from either leg. main.js pushes them into the loaded parked.json once
  (`pd.forecourt`), before `createParkedCars`: they are ordinary parked cars (pushed, taken, tidied). No register has
  them: the forecourt is the railway's ground, not the city's.
- **The bicycles.** `forecourtFurniture(items)` (main-furniture.js) adds the game's own `bike-rack` items in four rows:
  along the balustrade either side of the mapped racks, and along both wings 1.4 m from the wall. A rack lies along the
  front, so its bicycles stand across it. None within 3.2 m of a mapped rack: 25 of 30 places on today's data.
- **The bus roof.** The mapped outline `osm-way-679148877` (72 m by 3.3 m in the middle of Bernstorffsgade, the bus
  stops' roof) was drawn by the city model as a block of brick 3.2 m high and was solid. `hideBusRoof(buildings)` marks
  the footprint gone and returns the model part for `placeHidden`. `createForecourt(groundAt)` builds a thin roof on 13
  posts along the outline's middle line (`BUS_ROOF`), bay by bay at the ground under its posts, four benches under it;
  each post and bench is a small solid, the space under the roof is open. It also builds the forecourt's flagpole.
- Not built: see the place file's open list (lamp masts with clusters of heads, the round island's bicycles, taxis).

### Christiansborg as a palace; the chapel seen from Gammel Strand; three new settings for seen houses (round 87)

docs/places/christiansborg.md. Module: `src/copenhagen/christiansborg.js`. Tests: tests/christiansborg.test.mjs.

- **The palace is data.** house-colours.json `kk-osm-way-25992657` (one part, 308 m across): stone colour, dark copper
  roof, `front` with four floors (0 and 1 round-headed, 3 low), `ground: windows`, and seven `stretches` with their own
  `depth` that make the low wings round the riding ground and Marmorbroen's pavilions pale with two floors. A stretch
  takes a wall only if the wall reaches in between its two ends (shell-colors.js `stretchOf`): a pavilion's nose beyond
  the line's end stayed in the palace's stone until the line was drawn past it.
- **`stone: true`** (new): the part's shell takes the wall shader's dressed stone courses (facade-grain.js GRAIN_STONE)
  and keeps its fronts. Until now only churches and towers without fronts had them (`noFacade`). main-parts.js
  `seenColours` -> `part.stone`; building-batches.js (its own batch) and building-loader.js. Give it with
  `front.material: render`, or the shader lays bricks by the wall's colour.
- **A church with floors** (new): a `front` seen on a part the index has as `noFacade` clears that flag
  (`seenColours`). The palace chapel `kk-osm-way-25521086`, the house across the canal from Gammel Strand, was a blank
  wall 21 m high with thin slits; it has three rows of upright windows and a cornice in pale render.
- **`farStorey: metres`** (new): beyond 140 m a house is its tile's merged shell with a window grid painted by the
  shader, one row every 3.1 m of the height it is told (shell-colors.js `shellHeightAttribute`, `FAR_STOREY`). A
  house seen to have tall floors has both heights shrunk by 3.1/farStorey, so the rows stand one to a floor.
  Christiansborg was nine rows of small windows from afar, the Central Station thirteen. Set on the palace (6), the
  chapel (7) and the station's two parts (7.2).
- **The spire.** `TOWER`: the model's own levels round the tower's axis at (276.84, 420.69), read with
  gtc-tools/towerprofile.mjs (height, half width). `spireShell()` builds a square frustum between each two levels,
  0.4 m outside the model, in dark copper, with two gilt bands, three gilt crowns on the needle and a ball. The model's
  spire stays inside it (it takes the wall's colour and the fronts' windows; a part has one roof colour and no rule
  for "roof from this height up").
- **Slotspladsen.** `slotspladsSquares(pavement)`: the square's own polygon by its name, added with `addSettSquares`.
  `boulderPlaces(pavement, S, roads)`: along the outline's north-east edge between two named corners, one boulder every
  3.2 m, 1.6 m inside, none where a roadway crosses the edge (the way in for cars) or within 1.8 m of it. Each is solid.
- **The riding ground.** The map has it as three fields (`RIDEBANE.parks`) and the surface tiles draw them as lawn.
  `ridingGround(parks)` gives their rings; a flat sheet per ring 7.5 cm up, settled on the ground with
  terrain-mesh.js `settleObject` (4 m edges, 3 cm), in pale sand. A sheet sunk with the mapped lawns (22 cm down) lay
  under the tiles' grass and showed only from afar.
- **The picture daemon, a lesson.** A views job with `"keep": true` leaves the player where the eval job put them and
  moves only the camera. Houses are detailed by their distance to the player: a view 150 m from the player shows far
  shells. Two sets of pictures of the palace as an "office block" came from that, on the shipped build too. Leave
  `keep` out when the views are in different places (the daemon then moves the player for each: about a minute a view).

### Amalienborg: four palaces, the colonnade, the square's floor; a statue on Slotspladsen (round 88)

docs/places/amalienborg.md. Module: `src/copenhagen/amalienborg.js`. Tests: tests/amalienborg.test.mjs.

- **The four palaces are data**, one entry each and all alike (house-colours.json `kk-osm-way-106105298`,
  `-25524645`, `-106228713`, `-106105466`): pale stone with `stone: true`, a darker banded ground floor, three floors
  with a tall main floor, a dark roof, `ground: windows`, `farStorey` 5.3. They stood as blocks of flats with shops.
  Four low wings on Frederiksgade and Amaliegade lose their shop fronts the same way (`ground: windows`).
- **The colonnade.** The mapped outline `osm-way-382352037` lies across Amaliegade; the city's model drew it as a house
  and it was solid: the street was shut. `hideColonnade(buildings)` marks the footprint gone and gives the model part to
  `placeHidden` (as `hideBusRoof` does). `createAmalienborg(groundAt)` stands eight columns in two rows of four on the
  outline (`COLONNADE.corners` are the outline's own corners; `colonnadeFrame` its axes) under a closed beam, with a
  4.3 m opening in the middle on the street's line. Only the columns are solid.
- **The floor.** The surface tile already has the register's sett bands across the square (7 cm up, the setts' key);
  the rest was pale slabs. `AMALIENBORG_SQUARES`: a ring 66 m round the middle with `COBBLE_KEY`, added with
  `addSettSquares`: `settPaving` takes slab paving only, so the bands stay and the floor is two stones.
- **Round the statue**: 16 low stone posts on a ring 8.6 m out, a chain from each to the next (`statuePosts`).
  The statue itself and its railing are landmarks.js's (a scanned model once loaded).
- **Christiansborg Slotsplads has its equestrian statue** (landmarks.js, a statement after the `scans` line): the
  monument register's "Frederik VII" has no kind and nothing was drawn there. The same scan as Amalienborg's stands in
  (the hand-built rider until the scan arrives). A monument in monuments.json is drawn only if it has a `kind`.

### Strøget from the City Hall Square to Gammeltorv: granite floor, nine houses, eight shops (round 84)

docs/places/frederiksberggade.md has the street house by house (two street views of 2024, photo spheres of 2018 and
2025, looked at only). The street's line in the game runs from (-422,396) to (-200,218).

- **The floor** (copenhagen/stroget.js, surface-tiles.js `paveKey`). A walking street's paving takes a key colour that
  carries the way the street runs: red and green are .44 plus 6 thousandths of the way's x and z, blue .43
  (`PAVE_KEY`). `strogetSquares(pavement)` turns the pack's own polygons named after a stretch in `STROGET` into
  squares for `settPaving` with that key; main-ground.js `walkGranite` reads the way back from the colour and lays
  rows of grey granite slabs across the street (45 cm deep, 90 cm wide, half a slab on from row to row, each its own
  shade). One shader branch serves every stretch: the next one (Nygade, Vimmelskaftet's west end, Østergade) is one
  more line in `STROGET` with its name and its way. 2,450 m2 here.
- **Nine houses in the colours seen** (house-colours.json, each "Strøget (Frederiksberggade) ..."): red brick with a
  money exchange and an amber shop, the white house with large dark panes, the light brick house, the corner house at
  the square, a white house, the cream corner house with a dark mansard, the anthracite house, the blue-grey house,
  the red-brick house with round-headed windows. Which house is which is good to one house.
- **Eight shops** (scripts/shops.mjs, place 'Frederiksberggade'; shops.json written by the script: the 93 fronts of
  before are unchanged): KVIKKØB (the convenience chain's made-up name, a branch), GLØD & BØF (a burger chain's red
  front), KAKAOBØNNEN (a chocolate shop under a black awning), VEKSELKONTORET (a money exchange, blue), HAVETS GULD
  (an amber shop, dark green), TRÅD & SØM (a clothes chain, black), MINDER FRA BYEN (souvenirs, black awning), PYNT &
  PAPIR (a gift chain in pale stone). Their windows' shows are in `SHOW`. Names and colours are made up.
- Not done: a grill bar in the white house (the model has no wall along its front there: the script leaves it out),
  the setts strips along the street's sides, twelve houses not told apart or not seen, the dark glass front at 31 m.

### The City Hall Square: slabs that follow the zigzag, the Palace Hotel in brick (round 83)

The third pass (docs/places/raadhuspladsen.md, "Round 83"). Looked at again on street views of Aug 2024, Apr 2026
and July 2022.

- **The floor.** The square's own stone is one colour in the tiles (.5,.495,.48, painted by scripts/street-survey.mjs
  `plaza`; it occurs nowhere else: gtc-tools/colourwhere.mjs). main-ground.js `plazaStone` draws it in the stripes'
  own frame (copenhagen/raadhuspladsen.js SQUARE.floor.stripes: along .208,-.978, a stripe every 1.1 m swinging 0.3 m
  every 1.5 m): rows of grey granite slabs between two stripes, a joint every 0.75 m that turns with the zigzag, each
  slab its own shade, the slab scan for grain. Before, the city's square 62 cm concrete slabs lay under the stripes
  in one tone, cut across by every stripe. If the stripes' frame changes, the shader's numbers change with it (a test
  holds them together).
- **The Palace Hotel** is the part kk-osm-way-638965060 (the 66 m tower is its own): red-brown brick, a dark slate
  roof (house-colours.json). It stood pale with a green roof. The block behind it (kk-osm-relation-1795947) was not
  looked at and keeps its colours.
- Not built: the three low steps along the boulevard side (the height model has a smooth 0.3 m rise over 10 m there;
  steps need the ground stepped, a raised deck like the terrace), the lamps' disc heads, the grove's gravel.

### Nyhavn: cobbled quays, terraces from the head to the bridge, ships against the quays (round 82)

Daniel, 29 Dec 2026: "continue with the areas to make them more nice, inspired by what we saw in the other games ...
work from maps". docs/places/nyhavn.md has what the quays are (an online map's aerial and street views, looked at
only) and what the game had: pale slabs from the fronts to the edge, tables on the last 95 m only, small boats between
the wooden ships, all 3.4 m off the wall. Everything is in copenhagen/nyhavn.js; the places are the pack's own (the
canal's polygon and the house fronts).

- **Cobbles.** `NYHAVN_SQUARES`: the north quay (16.4 m behind the canal's north edge, head to bridge) and the south
  quay's strip (to its kerb) are two more squares for surface-tiles.js `settPaving`, with a key of their own:
  `COBBLE_KEY` (.35,.33,.3). A square's `key` is the colour its slab paving takes (none named: `SETT_KEY`); the tile
  worker is told the key with the ring. main-ground.js `cobbleQuay`: the setts scan laid along the canal, stones 1.4
  times as big, browner and patchier than Kongens Nytorv's pale granite. 3,800 m2. The city's tiles hold six paving
  colours and neither key is within .08 of one (gtc-tools/pavingcolours.mjs).
- **The quays' lines.** `quay(side)`, `quayPoint(q,t,out)`, `quayCoords(q,x,z)`: t metres from the head along the
  edge, `out` metres behind it. The north edge is one straight piece; the south edge bows up to 1.1 m towards the houses,
  so it is the polygon's own six corners (a straight chord put the first bands and the timber over the water).
- **Tables.** cafes.json had 46 tables on the quay, in two rows from 124.6 m to 207 m from the head. `nyhavnTables()`
  carries the same two rows, column by column (4.32 m), back to 8 m from the head: 46 more, none in the mouth of the
  street that opens on the quay (64 to 81 m). They are appended to cafes.json as a text edit (the file's 64 keep their
  places; Kultorvet's 18 are rows 46 to 63), so guests sit at them and the seasons know them. A test holds the file's
  rows 64 to 109 equal to `nyhavnTables()`.
- **Awnings and planters.** `createNyhavn(groundAt,{tables,houseAt})`: `terraceColumns` groups the tables as they
  stand (after the lanes' check) into columns; behind each column an awning hangs on the house front (`frontBehind`
  finds the front: the nearest across the awning's 4 m, 12 cm clear of the wall), 3.05 m high at the wall and 2.5 m at
  its edge, in one of eight cloths by terrace (two columns), one striped; before each column a dark planter box with
  three shrubs, solid, between the walking band and the tables. Built once the world's houses exist (main.js, after
  `world.objects`).
- **The bands and the timber.** One band of smooth pale granite slabs 6.2 m behind the north edge (not over the street's
  asphalt), two narrow ones on the south strip; a dark timber along both edges and the head's wall.
- **Ships.** `nyhavnShips(boats)`: the 43 moorings between the head and the bridge go; two rows of wooden ships come,
  one every 19.5 m, scales 1.1 to 1.25, the hull's side 0.6 m off the wall, 11 on the north side and 8 on the south
  (none in the last 60 m of the south side, where the canal tours pass 7.5 m off the wall and turn). They come first in
  the list, so boats.js `thinMoorings` keeps them; `floatMoorings` leaves them where they are. Today's Copenhagen only.

### Kongens Nytorv: setts, Krinsen's railing and benches, no trees on the lawn (round 81)

Daniel, 29 Dec 2026: "You are in kongens now, work from maps to make it better." The place file,
docs/places/kongens-nytorv.md, has what the square is (the aerial and street views of an online map, looked at only)
and what the game had: the pale slabs of every pavement from the kerbs to the lawn, fifteen made-up trees on the lawn
hiding the statue, no railing.

- **A square laid in setts** (surface-tiles.js `settPaving`, `setSettSquares`): inside a square's ring, through the
  middles of the roads round it, the tiles' slab paving (the paving's level, not a cycle track's red-beige) takes
  `SETT_KEY` as its colour, the stone carriageways' own (aaa99e), which no pavement has. Only the colour changes, so the
  geometry is the tiles' own and gravel, islands, kerbs and tracks lie as before. main-ground.js: in the pavement
  branch that colour is drawn with the scanned granite setts, paler and greyer than the carriageways' mix (the square
  is light granite). The ring for Kongens Nytorv is `SETT_SQUARES` in copenhagen/kongens-nytorv.js: 759 triangles,
  12,100 m2 in four tiles. main.js sets it for today's Copenhagen before a tile is built and the tile worker is told;
  another city clears it. To lay another square in setts: one more ring in that list.
- `noKrinsenTrees`: a tree with no source inside the park named Krinsen is not planted (15). The register's 80 limes
  round it stay.
- `createKongensNytorv`: three bands of darker setts round the lawn (ellipses 2.5, 5 and 7.5 m outside the lawn's
  own ellipse, a metre wide, in the setts scan, 5.8 cm over the ground); a low iron railing 35 cm outside the lawn's
  own outline (`ringOutside`), a post every 2.1 m, each piece a solid; twelve benches along it, backs to the lawn,
  each a solid.

### Thirty pictured people (round 80)

Daniel, 29 Dec 2026: "Twenty more people from the same Microsoft library: yes". With ten, a helper met the same
walker twice in one view.

- Twenty more adults of the Rocketbox library (MIT), built by scripts/people/rocketbox_build.py exactly as the first
  ten: X_F02, 03, 05, 06, 08, 11, 12, 13, 15, 17 and X_M02, 05, 06, 08, 10, 11, 13, 14, 18, 20. Everyday clothes; the
  prints on two tops are the library's own ornaments, no lettering and no brand. All on the library's two skeletons,
  so the clips (anims_xf, anims_xm) are unchanged, and the first ten files come out byte for byte as they were.
- people-looks.js: `REAL_PEOPLE` lists thirty, a woman and a man by turns (the first ten in their old order: the last
  quality step still draws the first six). Each has a stand-in look in `MODEL_LOOKS`, fitted as in round 78
  (gtc-tools/peopleshot.mjs with plain:true, gtc-tools/lookfit.py); skin under a headscarf, a fringe or a hood, a top
  with bare shoulders, a dress and all the hair by eye.
- Cost: the thirty files are 8.7 MB to fetch on a computer (the ten were 3.3 MB); phones still get the old figures.
  Frame times in the picture runs on Købmagergade are as before (16 to 24 ms a frame in the sandbox).

### Trees on the asphalt stand in beds (round 80)

The 54th helper at (775,-1606): "three trees stand on the asphalt at the lane's left". Counted in round 79: 1,289 of
the pack's 45,743 trees stand on what the surface tiles draw as carriageway or cycle track. They are the register's
trees in parking strips, medians and kerb build-outs; the ground data has no bed for them. main.js and tree-trunks.js
already move or drop the ones in a lane or deep in the pack's own carriageway; of the 45,178 trees left to draw, 690
stand on drawn carriageway and 255 on a cycle track.

- `scripts/tree-beds.mjs copenhagen --write` goes through the trees as the game draws them and writes
  `tree-beds.json`: a bed for each trunk on drawn carriageway, 1.6 by 2.4 m, its long side along the nearest lane (in
  a car park: along the parked car beside it). Narrower where the lane's line is near (a car's half width and 15 cm
  clear of it, down to 0.9 m), shorter where a parked car stands beside it. **642 beds.** None for 40 trees with no
  room beside a lane, 1 under a parked car, 1 between two parked cars, 6 second trunks in a bed already made, and none
  on cycle tracks (the riders' way).
- copenhagen/tree-beds.js draws them: a frame of four granite stones 14 cm wide and 15 cm over the ground (the
  street's kerbs stand 16), dark earth inside at 11.5 cm, each corner at its own ground. In 160 m cells (201 of them,
  27,000 triangles in the city). A bed is drawn only where the game has drawn the tree. Nothing solid: the trunk is.
- Run the script again after a new city.pack, new surface tiles, new lanes or new parked cars.

### Slots between two houses are shut (round 79)

The 54th helper at Nyhavn's head, (756.9,-86.5): "a walker can get into a slot between two shop fronts at the house
corner with the KIOSK sign, and the walking camera then looks at the inside of a wall". The collision footprints
there: the kiosk's house (osm-way-133913939), and half a metre from its wall a piece of the next house that only the
city's model has (kk-800--88). Someone on foot is 0.56 m wide.

- `scripts/house-slots.mjs copenhagen --write` goes along every edge of every collision footprint (city.pack's as
  collision-trim.json leaves them, and kk-footprints.json's less `stations.off`) and looks straight across for another
  house 0.5 to 1 m off. A run of 1.5 m or more is a slot; its plug is the four-cornered gap. Narrower, nobody gets in.
  A slot that a mapped footpath or lane runs through or across is a way, and stays open.
- Copenhagen: 2,038 slots in 25,052 footprints (1,416 between two mapped houses, 579 between a mapped house and a
  piece of the model, 43 between two pieces); 77 have a way through; **1,961 are plugged, 11.3 km** in all.
  `house-slots.json` (127 kB) holds the rings. main.js adds them to the houses' index, which is the collisions' and
  the camera's (`world.collisionBuildings` is `world.cameraBuildings`): feet, cars and the lens stop at a plug.
- Nothing is drawn: a slot still shows as a dark slit between two houses.
- Run it again after kk-collision.py, collision-trim.py or a new city.pack.

### The car's start on Kongens Nytorv is behind the stop line (round 79)

The pack's point for Kongens Nytorv is on a zebra, 9 m before the signal where three lanes meet; the 54th helper:
"the start place is on the zebra in a traffic lane and the queue stands a hand behind it". `START_SPOTS` in
landmarks.js gives a start's car a place of its own: (599.38, 46.28), 14 m back in the same lane, behind the painted
stop line, heading 0.18 at the square. main.js `setStart` uses it on today's map. The landmark is not moved: the
square's people, the Christmas tree's spot and the races' ring are placed from it. Notes: docs/places/kongens-nytorv.md.

### A bus behind the car is a wall to the chase camera (round 79)

Same start, same helper: getting into the car, "the picture is the dark inside of a yellow bus that stands right
behind the car". The lens rides 6.8 m behind the car at 2.75 m; a bus is 3.3 m high and 12 m long. driving-camera.js
`withBodies(buildings,bodies)` puts the boxes of the buses and trams within 24 m of the car (main.js `tallBehind`)
with the houses the boom is kept clear of: with a bus a hand behind, the boom swings to an open side or shortens and
rises, as it does when the car is backed up against a wall. A bus 6 m behind leaves the boom its length. Cars are
lower than the lens and do not count. On foot nothing changes.

### The route line lies under the soles (round 79)

The 54th helper: "a purple rim is still drawn on the sole's edge of shoes that stand on it". At 16.5 cm (round 77) the
line cut through the soles: people stand 13 cm over the ground, the player 12. `ROUTE_LIFT` is 11.5 cm now: over the
highest paint on the ground (the cycle lanes' lines at 9.7 cm), under every sole. The material has a polygon offset,
so 2 cm over the paint holds at a distance. A kerb stone (16 cm) stands over the line where it crosses one.

### Slivers of paving in a carriageway are drawn as carriageway (round 78)

The other way round from round 77. Counted first (gtc-tools/paveislands.mjs): 976 pieces of paving under 3 m2 wholly
inside carriageway. Six were looked at from above before any rule was written (pictures pa to pf in gtc-out/r101):

- real, and kept: two round slab discs in a square's sett pattern at (-24,-306), a kerbed plinth by a give-way line
  at (-392,-191), an eight-sided island with a post at (563,-464);
- slivers: a pale wedge 2.5 m long beyond a kerb's corner at (-507,-662), a hair line 13 m down a street at
  (-305,-438), a sliver across a cycle crossing's white squares at (-155,-522).

So the rule takes only the thin ones: surface-tiles.js `fillPavingSlivers`, under `SLIVER` = 0.3 m wide on average
(twice the area over the length of the edge), carriageway beyond nine tenths of the edge, no pavement beside. A mapped
island's class is left alone whatever its shape. 915 filled in the 593 tiles, 132 in the centre's 36.

Both rules now leave alone what does not show: the map's polygons overlap, and a thousand pieces of paving lie
under a carriageway. Raised into it they would have been two surfaces in one plane. With that test round 77's rule
fills 4,539 (it was 4,575). Both rules together: 13.9 ms a tile on average, 74 ms the worst, in the worker.

### Whoever stands drifts between three moments of standing (round 78)

Seen in round 76's pictures of the squares' people: one frame of standing held for good, a group like shop dummies
beside the walkers.

- skinned-people.js: the walk set holds three moments of the Idle clip, a third of it apart (`IDLES`; frames 12, 13,
  14), where it held one. Between two moments a pictured woman's head moves up to 17 cm, a man's 5.5 cm, an old
  character's 3 cm; the feet stay.
- `idleBlend(time, seed)`: which two frames and how much of each; 4.5 s from one moment to the next (`IDLE_HOLD`),
  eased, each person in their own time. Used for the street's walkers who stand (createBakedCrowd) and for every
  crowd's standing people (market-life.js: squares, shops, stalls).
- The moment is stepped four times a second, a step of under a tenth of a pose: a batch of people who only stand is
  sent to the graphics card four times a second, not every frame (it was never, while nothing changed).
- Cost: two more frames a character, about 150 kB each in graphics memory for a pictured person, twice with its far
  version: about 3 MB for the ten.
- Seated guests and riders are as before.

### The stand-ins' colours are fitted to the people (round 78)

The 52nd helper: a new person knocked by the car became the blocky figure "in darker colours than its own". Pictured
side by side (gtc-tools/peopleshot.mjs with plain:true; the batch must be made with `shared:false` or it draws
nothing by itself): the clothes were a little dark, and **the skin was brown for the fair**: a fair grey-haired man
fell down as a brown-skinned one with brown hair. The colours were the averages of the pictures, folds, brows and
hair included.

- gtc-tools/lookfit.py reads skin (the brightest third of the head), top and trousers off the person as rendered and
  divides by what the renderer makes of a flat colour (0.68, 0.62, 0.58 of it, measured on all the stand-ins).
- people-looks.js `MODEL_LOOKS` X_*: those values; the fair skins taken down 14 % by eye after a second render; hair
  by eye (grey for X_M03); X_M12's top is his denim jacket, not the average with his white shirt.
- The stand-in is still what runs: a walker who flees the car is drawn as the blocky figure (the baked sets have no
  running frames). Not changed.

### Scraps of carriageway in the paving are drawn as the paving (round 77)

Seen in a check picture by the Round Tower's corner, (-52.4,-152.8): a dark sliver of asphalt 2.5 m long on the walking
street's slabs, with hair lines along its two long edges and two more a few metres off. The city's surface map has
slivers of the carriageway's class inside pavements and walking streets, nearly all under 1 m2.

- surface-tiles.js `fillRoadScraps`, run on a tile's triangles before it is built (in the worker): carriageway
  triangles joined by their corners, and the groups that lie against them, under `SCRAP` = 3 m2 in all, with paving
  20 cm beyond at least nine tenths of their edge and the street's own carriageway beyond none of it, take the level
  and colour of the paving round them. 3 m2 is the kerbs' own measure of a scrap (kerb-edges.mjs `EDGE.loop`), so no
  kerb stands round one.
- Counted over the 593 tiles (gtc-tools/scrapcount.mjs): 4,575 scraps filled; 7.4 ms a tile on average, 53 ms the
  worst. In the centre (x -700..900, z -700..700) about 630, seven of them over 1 m2.
- Kept: a piece at a tile's edge whose other side is in the next file; setts in a lawn; anything of 3 m2 or more.
- The scripts read the files as they are (drawn-ground.mjs, ground_raster.py, the kerb scripts): to them a scrap is
  still carriageway, and kerb-edges.json and kerb-level.json are unchanged.
- Not looked at: the other way round, scraps of paving in a carriageway.

### The route line lies close over the ground (round 77)

Three helpers: "the purple route line is drawn over shoes: lilac feet to the ankle". game.js `createRouteLine` laid
it 22 cm over the ground at the route's own points, tens of metres apart; people stand 13 cm over the ground. Now it
follows the ground every `ROUTE_STEP` = 2 m at `ROUTE_LIFT` = 16.5 cm. Pictured low over Købmagergade's slabs: whole,
and shoes show over it.

### Christmas trees: solid, and on the square's most open spot (round 77)

The 53rd helper at Kongens Nytorv's corner: the walking camera stood inside the tree. A picture from above showed
why: the tree stood on a pavement's corner with a third of its branches over the junction.

- seasons.js: each tree is a solid ring of `TREE_SOLID` = 4.3 m (its lowest branches reach 4.2 m). main.js
  `seasonSolids` gives the rings to the collisions (car, walker) and to the walking camera, and takes anyone of the
  squares' crowds out of them. A season that ends disables its rings.
- The spot: on a 4 m grid within 44 m of the square's landmark, the freest ground: no road, house or water on rings
  out to 13 m (the wider, the better), no café table, street tree's crown, hot-dog stand or piece of street furniture
  under the branches, and no house between the spot and the landmark. No chance in it: the same spot every time.
- What came of it (pictures d0 to d3 in gtc-out/r100): Kongens Nytorv's stands on the square itself at (599,-3), the
  City Hall Square's on the square at (-414,457). **Nyhavn and Torvehallerne have no tree now**: no spot there has
  room for one clear of tables, racks and lamps. On the way two wrong rules were tried and pictured: clearing only
  the roads put Nyhavn's in the canal, and the freest ground without the sight line put it in a closed yard.

### White crosses in junctions (round 77, asked again by a helper)

They are the city's own paint in its register, decided on 25 Dec to stay (see "A computer's picture never goes below
x1.0"). Seen again from above at Kongens Nytorv's corner in this round's pictures. Helpers are told from now on.

### The squares' people, café guests, shop assistants and riders are the pictured people too (round 76)

The 52nd helper, on ship 241: beside the new walkers the shop staff and café guests "look like toys".

- people-poses.js `NAMES`: the third name of each bone is the pictured people's skeleton (3ds Max Biped: `Bip01 L Thigh`
  …); `key` drops underscores. The lean starts at `Bip01 Spine1`: the Biped's legs hang from `Bip01 Spine`, and leaning
  that bone swung the hips off the saddle (tests/baked-people.test.mjs, hips within 1 cm).
- main.js: `setBakedPeople(walkLib,…)` and the cyclists' ride set take the same library as the street's walkers
  (`rideAs` picks a rider's character). So where the new people are on, everyone who stands, sits or rides is one of
  them; the player and the statues are not.
- Pictured before the ship (gtc-out/r99): seated at a table and with hands on thighs, the ride pose, a kebab bar's
  assistant, a terrace at Nyhavn, three riders on Dronning Louises Bro.

### People on the squares: nobody inside another, nobody left where a flight ended (round 76)

The 53rd helper, 29 Dec, Krystalgade before the flower shop: five figures in a clump, two of them the same man and two
more the same hoodie, standing from the start, with the old people and the new alike. (The 52nd had taken them for
stand-ins left behind by the new walkers.) Checked in the game: they are the squares' crowd (period-life.js
`createSquareCrowds`), `square-119`, `-120`, `-131`, `-132`, `-133`: two groups drawn at one spot, half a metre apart.

- period-life.js: a group whose middle lies within 2.6 m of an earlier group's is not placed (`taken`). The random
  draws are as before, so everyone else stands where they stood.
- market-life.js, the character of each: by the person's place in the list times seven (eleven where the characters
  count a multiple of seven) instead of a hash of the id. The two to five of a group follow each other in the list,
  so they are different people. Holds for every crowd made by `createInstancedPeople` (squares, shops, cafés, stalls).
- market-life.js, home again: whoever ran from a car walks back at 1.15 m/s to where they stood and turns the way
  they stood (`away`, `homeHeading`). Before, they stood for good where the flight ended, facing the way they had run.
  Someone shut in on the way stands 12 s and tries again (`stuckFor`), and steps round whoever stands in the way.
- market-life.js `setBakedPeople(…,{dress})`: main.js gives each crowd person the plain look of the character they
  are drawn as (people-looks.js `lookLike`), sex included. The far figure and a knocked-down one are that person, and
  the voice in a chat is a woman's for a woman (it went by a random look before). Not in 1760: its people keep the
  dress they were given. Height, build and age stay the person's own. Dressed again when the last quality step
  leaves six characters (`models.kinds`).
- Not done: the standing pose is one frame; people who stand do not shift their weight.

### A walker inside a shop's room is a customer (round 76, looked at, no fault)

Seen in a check picture of BOLIG & FORM: a street walker in the room. Watched 300 walkers for 75 s round Amagertorv
(gtc-out/r99/zzk9a.out): every walker inside a room came in on a walk edge through the shop's door (LØBESKO, KYSTEN,
HVERDAG), walked 1.4 to 2.2 m in and stood. That is the shop visit, as built.

### A start on Strøget (round 76)

landmarks.js `STREET_STARTS`: "Strøget", the middle of the walking street on Amagertorv (162,132.95) heading east,
`?start=stroget`. On the map and in the list of starts, today's map only; `place:false`, so no second crowd round it.
The shops with rooms and painted windows stand here, and the nearest start was the Round Tower.

### Lamps over paving hang from house to house (round 74)

Seen in a check picture of the new walkers on Amagertorv: a black mast in the middle of the square, 7 m off BOLIG &
FORM's front (wire-pole at (157.6,134.6)). The lamp's one wire had its anchor mapped on a house 16 m off along the
length of the square; the other side had none, and its mast stood 7 m along the same line.

- mapped-furniture.js `wireLines`, with `afoot(x,z)` (no traffic lane there; main.js passes `mapped.poleAllowed`):
  a lamp that hangs over paving is strung on to the house while only paving lies between (up to `WALK_REACH` = 14 m
  past its anchor), and a side with no anchor mapped goes to the nearest house on its side (within 80 degrees of its
  line, 20 m, paving all the way) instead of to a mast. The two wires pull against each other: the second is not
  strung to the house the first ends on.
- A lamp over a lane, or with a lane between it and the houses, is as before (a kerb-side mast by a road stands).
- Counted over the city (gtc-tools/walkmasts.mjs): 4,396 masts before, 4,194 now; 207 gone, 5 new (a lamp that shared
  a mast now gone). On Amagertorv's east half and Højbro Plads masts still stand where no house is in reach.
- Pictured: Amagertorv from above and from the street, before (r97 v1) and after (w1 to w3). The other 206 places
  were not looked at one by one.

### Every shop painted; real shelves in the homeware shops (round 73, ship 240)

Daniel chose paint over photographs ("kjolen I prefer painted", "Bla denim I prefer painted too ... super good!!!",
"so maybe painted is the way?"). Ship 238 had painted 54 of the 93 fronts; the other 33 shops follow (the six
fronts left are gates and house doors).

- **New displays and walls** in shop-pictures.js, keyed `kind` or `kind:show` as before: `cafe` (a table, chairs,
  hanging lamps, the counter beyond), `cafe:bakery` (loaves on shelves, a basket of sticks, cakes on stands),
  `coffee` (the machine on the counter, bags of beans), `tea` (cups of bubble tea), `tea:kebab` (a tiled wall, the
  spit, pizzas on the counter, a fridge of cans), `market` (packets, a fridge, a crate), `market:chemist` (bottles
  and boxes in pale green), `grocer` (crates of fruit), `burger` (a dark room, a set table, plants), `bar` (bottles
  on lit shelves, stools), `juice`, `books` (spines on shelves, covers facing out), `gadgets:bikes` (a bicycle,
  helmets, wheels on the wall), `gadgets:counter` and `tea:counter` (a money exchange: a board of bars, little
  flags, a screen behind glass), `gadgets:glasses`, `gadgets:leather`, `gadgets:soap`, `gadgets:souvenirs`.
  The things: `loaf`, `sticks`, `cake`, `cup`, `spines`, `cover`, `wheel`, `bicycle`, `crate`, `packets`, `fridge`,
  `table`, `chair`, `pendant`, `board`, `bottles`, `bar`, `machine`, `spit`, `pizza`, `helmet`, `flags`, `specs`,
  `bag`, `soapStack`, `cards`, `mug`. A board is a dark panel with pale bars where words would be: there is no
  lettering in any picture.
- **`SHOW` grew** (scripts/shops.mjs): glasses (KLARSYN), leather (LÆDERHUSET), soap (SÆBE & DUFT), souvenirs
  (DANSKE MINDER, SMÅ MINDER), bakery (BRØD & KAGE, PORTBAGEREN, KONDITORIET), chemist (HUD & HELSE), kebab (SPYD &
  DEJ), counter (MØNT & SEDDEL, VEKSEL). Before, an optician and a leather shop showed vases. 13 fronts changed in
  shops.json, their `show` alone.
- **Real shelves with turned goods** (shops.js `REAL`, `turn`, `goods`; shop-pictures.js `SHELF`, `TURNED`), in the
  homeware shops' rooms (BOLIG & FORM and four more). "Just bolig & form looks weird and blocky": from inside, looking
  along the wall behind the counter, the painted vases lay smeared along it, as anything painted on a wall does seen
  from the side. Now the wall's picture is the wall alone (plaster, the boards' shadows, the drawers, the lamps),
  real boards hang on it at 1.0, 1.42, 1.9 and 2.36 m, and on them stand vases, bottles, jars, urns and bowls turned
  on a lathe from the painters' own outlines: ten sides each, a thing every 27 cm or so. The rooms are unlit, so the
  light is laid into the corners' colours: a lit side towards the door, a shaded one, a streak of glaze, darker
  towards the foot, a dark mouth. All rooms' goods are one mesh ('Shop goods'), about 11,000 triangles a room.
  The same would suit the bakeries (loaves), the bars and the chemist (bottles): their walls are pictures still, and
  the nearest loaves on KONDITORIET's side wall look stretched from inside.
- Pictured before the ship (r96): every new kind from the street, six rooms from inside, BOLIG & FORM's room four
  ways. The bookshop, the bars and the bakeries gain most. One thing seen and left: a kebab bar shows a spit on its
  back wall and one more on a side wall beside it.

### The game "blocked" on 29 Dec: what was measured (round 73)

Daniel, 11:18: "game is blocked", with the card "Ready to restart: Graphics is available again". The robot tab had
lost its graphics connection at 11:01:44, about 112 minutes after its load; the same had happened at 08:43:25,
110.6 minutes after that load. Both times frames were slow for 70 to 80 s before.

- Counted in a fresh robot tab in Daniel's Brave (wrappers round the page's WebGL calls, createImageBitmap, canvas
  creation; a line a minute): after the first minutes textures (364 to 389, about 345 MB by size), buffers (8,450
  to 9,160, about 700 MB), programs (109), framebuffers and canvases move with the streets the car drives and do not
  pile up. Tile pictures are closed when a tile is dropped (main.js `dropTile`).
- The robot's eyes take `createImageBitmap(canvas)` for every picture (1710 by 826, 5.6 MB) and hand it to a worker.
  Suspected first; checked: the worker frees every one. A safety net was put before the robot's stored source all
  the same (`gtc-ap2:src` now begins with an "eyefix" prelude, 48,267 characters; the old text is `gtc-ap2:src:bak4`).
- The robot only drives while its tab is in view (a hidden tab draws no frames). A tab hidden for 17 minutes did
  not lose its graphics.
- **Not found: the cause.** What is left: the machine at that moment (a second copy of the game opened in the same
  browser, memory running short), or something that needs the two hours to show. Asked Daniel what he did just
  before each time.
- So that the next time explains itself, the card and the record (`last-failure`, `gpu-lost-at` in localStorage)
  now say what it looked like (game-resilience.js `circumstances`, main.js `__gfx`): "112 min after the load · tab
  hidden for 3 min · level 2, 445 textures, 2947 geometries, 123 programs · heap 1075 MB". Recovery stays the
  player's choice, as the engine has it: no automatic reload.

### Photographs in shop windows: tried and dropped (29 Dec 2026, ships 239 and 240)

"I mean free to use resources, AI gneerated will take too much time.. this is also ok but can we test a few with
copyright free images?" (Daniel). Ship 239 showed three kinds of shop (dresses, homeware, folded shirts) with strips
made of six CC0 photographs from the WordPress Photo Directory (wordpress.org/photos), behind `?photos=1`. Seen side
by side with the painted bays (r95 t1 to t6, shop-windows-painted-vs-free-photos.jpg): real cloth and clay, but a
pane read as a photograph stuck on the glass: no depth, the photograph's own wall and angle, the same two pictures
by turns, a grid of squares for the shelves. Daniel: "kjolen I prefer painted", "Bla denim I prefer painted too",
"so maybe painted is the way?" The switch, the strips and their script went out again in ship 240; the code is in
the history at 262684b9 (shops.js `PHOTO_STRIPS`, scripts/shop-photos.py). What is worth keeping from it: the
directory is all CC0 and its image host answers; a photograph has to be looked at before use (names, marks, faces;
one looked like a stock photograph uploaded again); nothing free was found for a men's outfitter.

### Three faults the 49th helper found on ship 237, mended in ship 238

- **A lamp mast in GULDSMEDEN's doorway** (311.1, 94.3). The street lamps hang on wires strung between houses
  (mapped-furniture.js `wireLines`): a wire ends on a wall, and where no wall is in reach on a mast. Since the shops
  got rooms, a house's outline is notched for each room (`notchArcades`, so that feet get in). A wire that ended on
  such a front found no wall within 3 m and no footprint at its end, and stood an 8 m mast in the wall's own line:
  hidden by the wall everywhere but in the door. `wireEnds(index, poleAllowed, indoors)` now takes `inNotch(notches)`
  (main-parts.js): a point in a shop's room or under a covered walk is a wall to a wire and no place for a mast.
  Two masts stood so (the other at -254, -334); none do now (gtc-tools/roommasts.mjs counts them).
  Finding it took a while: the masts are one merged mesh whose numbers are released after upload, so the dev `ray`
  does not see them. `openCityDrive.mappedFurniture.chunks` → `signs.bodies` lists every post with its id.
- **The shop people were all moved every frame, wherever the player was**, since their range grew to the whole
  centre in ship 237. They are in cells now (`crowdCells`, market-life.js: a 120 m grid) and only the cells near the
  player are moved and drawn, as the squares' crowd is.
- **KONDITORIET, facing the counter: the lens stood outside above the canopy.** A walker's boom runs out through his
  own shop's door (`opens`). Under a cloth over the door (a shop's `awning`, a grocer, a café) the room's body no
  longer opens: the front is a wall to the walker's own lens too and the camera stays in the room.
- Sizes: a bay is 512 points on a side, 256 on a touch screen (`paintedCanvas`): a display 2048 by 512, a wall 1024 by
  512. Painting takes 30 to 110 ms a picture on the sandbox's machine, once, at load.
- Painted in code: no photograph, no name, no mark. tests/shop-pictures.test.mjs runs every painter on a canvas that
  takes every call; what they draw is looked at with `gtc-tools/paintshot.mjs` (a plain page, the pictures saved).

### What the helper found in the rooms on ship 236, and what was done (round 71)

- **Nobody behind five counters of six** (all on Østergade; KAPPEN and BOLIG & FORM on Amagertorv had theirs). The
  shops' people are one crowd, drawn while the player is within `range` of the middle of them all; the range was the
  crowd's default 650 m, from when the shops were Nørreport's alone, and Østergade's east end is 700 m from that middle.
  So nobody had stood at a table or a stand there either since round 67. main.js: the farthest of them plus 300 m.
- **The person behind a counter could not be talked to**: only the walking crowd, the characters and Torvehallerne's
  sellers were in the list (`nearbyPeople`). `shopStaff` (the crowd's records with `staff`) are in it now. Checked in
  the game with capture off, on foot before KAPPEN's counter: the conversation offers the person behind it. They are a
  "Shop assistant" who "Works in the shop" (conversation-dialogue.js `characterFor`; the lines are a passer-by's).
- **Grey smudges round every shelf and the walker** on the rooms' pale walls: the ambient occlusion pass (post.js; the
  sandbox's pictures are taken with it off). A room's surfaces are unlit and now marked as taking none: `roomMaterial`
  writes alpha `uRoomMark`, the last pass reads it (`step(0.5, scene.a)`; every other opaque thing writes 1). Rain's sky
  mirror leaves them alone too. The mark is 0 only while the post pass draws (`ROOM_MARK.value=post?0:1` before each of
  main.js's two draws): written always, a build without post effects showed the counters black, alpha 0 on the page.
- **Backed against a window the walker stood 0.26 m off the wall**, inside the front's camera solid (0.3 m out), which
  was then his own place and was passed. Every front's solid is two now: behind the wall's line (he is never in it) and
  before it. **Walking along the window at 0.26 m** the boom kept its length and the near plane cut the front: the near
  plane also comes in when a wall is within 0.3 m of the lens (`WALK_LENS.tight`).
- **Inside KONDITORIET the lens left the room through its side wall** (no mapped outline round the room there) and
  **sat in the goods on a shelf**: the room's three walls are camera solids, and the shelves and rails are solids to
  feet and lens.
- **The second camera (C) inside a room showed the house from above**: in a room the Follow and High cameras are the
  walking camera (`shopRooms`).
- **Walking along a front the wall was a third of the picture** (SMYKKESKRINET's east end; first read as "the lens
  behind the next house's wall"). Measured in the game: the boom runs beside the wall as near to it as the walker is,
  the lens was 0.2 m before the drawn wall. The drawn walls of the house east of the shop also stand 0.37 to 0.48 m
  before the footprint the camera knows (`gtc-out/r94/probe-e2b.json`: ray hits against `travelCameraBuildings.at`
  along x 492 to 504), so a lens that near a footprint may as well be in the wall. `travelCameraPose`: once the boom's
  length is settled the lens steps aside, across the boom and away from what is near, until nothing is within
  `WALK_LENS.clear` (0.9 m, two rings of eight points) of it, 1 m at the most (`side`); with something that near on
  both sides (a passage, a room's corner) it stays behind the walker. Not on a short boom.
- **Beside a room's door, along the window, the boom was 0.5 m long** and the picture the window's glass: the solid
  before a front's wall was in four pieces (either side of the room, either side of its door), and the boom of a walker
  in one piece stopped where the next began. One strip along the whole front now (`strip`), the doorway too; the
  room's body `opens` it, so the boom of a walker in the room still runs out through the door (`travelCameraPose`).
- **A room in one tone**: its surfaces are unlit, and with the walls and the ceiling nearly the same white the corners
  could not be seen (the check picture from inside SMYKKESKRINET, post effects on). The side walls are a shade under
  the front's and the ceiling's (`walkIn.side`), and a skirting board runs along them and the front's inside (`skirt`).
- **With his back on a wall the picture was the paving before his feet**: the boom is a hand long there and the lens
  0.7 m over his head, looking at a point 2 m ahead. On a boom under 1.2 m the look's target moves ahead, up to 4 m
  further (`WALK_LENS.flat`), so he looks out over the street. He is not in that picture himself.
- **Not done:** a walker between two parked cars has the lens over the roof of the one behind him (the camera knows
  houses, not cars); the Follow and bird views of a faded house still show its shop fronts whole.

### Shops one can walk into (round 70, 29 Dec 2026)

"I cannot enter this store" (Daniel, 25 Dec 2026). A shop front's door was a dark panel on the house's wall; only the
station kiosks had a way in. A shop with a `room` in shops.json is walked into (73 of the 93 fronts):

- **Data** (`scripts/shops.mjs` `shopRoom`, `ROOM`): a room behind the door, up to 2.6 m either side of it, 4 m deep or
  as deep as the house's outline has room for (down to 2.5 m), clear of the rooms already given. None for a front with
  no doorway, a gate, a shop's second front, or where the room would leave its house's outline. `room: {t0, t1, depth,
  door}`, along the front from its `a`.
- **The model** (`main-parts.js` `shopRoomCut`; a part's `rooms`; `arcade-cut.js` `box`; `building-worker.js`): the
  room's box is cut out of every part it reaches, where the houses are built: the wall behind the shop front, and
  whatever else of the model stood in the room. On Amagertorv's black house two parts' walls stand a hand apart, and
  with only a door-sized hole the second one stood black inside the room, in front of the room's own wall. The cut runs
  5 cm past the room's walls (`SHOP_ROOM.grow`): a wall of the model that ended in a room wall's plane showed as a thin
  dark line down the corner.
- **The outline** (`roomNotches`, with the covered walks in both `notchArcades` calls): the room is notched out of every
  outline that has the front, so feet get in and the room's three walls hold them.
- **The room** (`copenhagen/shops.js`, `SHOP.walkIn`): a floor, side walls, a ceiling, the front wall's inside, the
  kind's picture of shelves on the back wall, a counter with someone behind it (talkable), garments on two rails in a
  clothes shop, and in the others shelves with the kind's goods on them (`walkIn.goods`: books, boxes, pots). Unlit
  colours (`room:` keys): the sun does not reach in. The doorway has sides and a head from the shop front to the room's
  wall, and a step the floor's height. The front wall either side of the door is a solid to feet and cars.
- **The floor** lies 12.5 cm (`walkIn.lift`) over the highest ground within 0.8 m (`walkIn.reach`), in cells. The
  street's paving is laid 4 to 9.5 cm over the ground and runs a metre and more in under a house; an island's paving
  (a kerb's pad) lies 11.1 cm over it; and the ground under a house is no level plane (KAPPEN's rises 7 cm in 4 m). At
  3 cm over the front's level the square's flags lay on KAPPEN's floor; at 10 cm an island's pale paving lay on half of
  LINJE's at Østergade's corner. The paving's meshes keep no positions after upload, so the page's ray helper does not
  see them: the height is from the layers' own numbers (surface-tiles.js).
- **The camera** (`travelCameraPose`): the footprints the walker stands in no longer stop the boom (the model's own
  footprints are whole, and in a room every place on the boom was "in a building"); `world.travelCameraBuildings.at`
  takes the skip set.

Measured on foot in KAPPEN (keys sent to the game, 29 Dec): in through the door from 1.5 m outside to 2.16 m inside,
held by the counter; to either side held 2.25 m from the door's line by the room's walls; out again through the door;
walking at the shop window from outside, held 0.36 m before it. Walkers of the street come in and stand at the counter.

Known: from far off (the far houses are not cut) a walk-in shop's doorway shows the wall's colour, not a dark door. The
second camera (8 to 13 m up) looks at the room's ceiling from above.

### Every shop front is a wall to the walking camera (round 70)

The helper on ship 235: at Østergade's south corner block (378,63) the follow camera still showed the shop front's
inside, and backed against SMYKKESKRINET the walker was not in the picture. The camera keeps out of the mapped
outlines; the model's wall, with the shop front on it, stands up to a metre before the outline, and the lens went in
between. `copenhagen/shops.js` `lens`: every shop front (not a gate or a house door) is a solid to the walking camera
alone, from `SHOP.lensOut` (0.3 m) before the wall to `SHOP.lens` (1.5 m) behind it; a room's stretch is as thick as
its front wall, and the room itself is a solid too: to a walker inside it it is his own place and is passed, to one
outside it is shut (from 1 m beside LINJE's door the boom went in through the doorway, and the picture was the room
with the walker outside in the door). 0.3 m before the wall: the boom stops 0.3 m short of what it hits, and with the solid's face on the
glass a boom meeting a front at a shallow angle left the lens on the glass. A walker pressed on a front stands 0.36 m
and more off the wall, outside the solid (inside it, it would count as his own place and be passed through).

`travelCameraPose`: the boom may be as short as 0.1 m (`WALK_LENS.back`, it was 0.35): with his back on a shop window
the least boom put the lens 5 cm from the wall, behind the glass that stands 7 cm before it. The lens is 0.7 m over his
head, it need not stand behind him. While the boom is under 1.2 m the pose asks for a near plane of 8 cm
(`WALK_LENS.near`, main.js sets it and puts 25 cm back): at 25 cm, as wide again, the near plane cut a wall a hand
away open along the picture's edge.

### A shop's sign band and the house's string course (round 70)

The helper on ship 235: SKRÆDDEREN's name does not show. `overShops` raises a house's ground floor over its shops from
the house's middle foot; the mint green house on Østergade is a part whose walls mostly begin on its lower roofs (the
middle foot 8 m over the street), so nothing was raised, and on the street wall, which counts its floors from its own
foot, the string course at 3.4 m lay across the sign band. `overShops` now also checks the ground floor's top on every
wall that carries a shop and raises by what is short (not on a wall no higher than its shop). `gtc-tools/overshopall.mjs`:
54 parts with shops, none short.

### Nyboder's rows in render (round 70)

docs/places/nyboder.md. The eight long rows were drawn in yellow brick (the wall shader lays bricks by colour, and the
district's ochres are brick to it), with one floor of windows in stone surrounds under a tall blank wall and a row of
dormers. house-colours.json gives each row what was seen from its street: orange ochre render, two floors, grey-green
frames flush in the wall, dark red shutters on the ground floor only, grey-green doors, red tile roofs, no dormers. New
for this:

- `front.storeyHeight`: the floors are counted down from the eaves, each that high (`faceBands`, `EAVES`). The rows
  stand on sloping streets and the model has their walls' feet 0.1 to 1.4 m in the ground, in pieces: counted from the
  foot, the ground floor's windows lay in the ground and the upper floor's stood at 3 m on one piece and were missing on
  the next. The walls' tops slope too (1.5 m in 126 m on Suensonsgade's north side, `gtc-tools/walltop.mjs`), so every
  window and the door are set by the wall's own top and foot where they stand (`eavesAt`, `FaceFrame.topAt`/`footAt`):
  the upper window 1.1 m under the eaves, the lower one 3.1 m under them or a sill's height over the foot where the
  wall is lower than that. No string course on such a front (a level one ran through the windows at a row's low end).
  A gable takes the house's eaves and level floors.
- `windows.surround: false` now also takes shutters (flat frames had none); `storeyWindows[n].shutters: false` leaves
  a floor without them.
- `front.door`: the doors' colour. A house's `dormers: false` (`noDormers`, building-detail.js).

Not done: chimneys at the party walls, roof lights. (A door to every house: round 71, above.)

### Østergade east of the cross street; the walking cameras kept out of houses (round 69, 29 Dec 2026)

**Østergade's east stretch** (docs/places/ostergade.md): houses and twelve shop fronts where street view of Google's
own shows them square-on. Here most houses are parts of their own (house entries); the pale blue house is a stretch of
the long south part. Two places where the model has a second wall a few centimetres behind the front (parts
175357031 and, on Amagertorv, 133104501): the hidden part is `windows: false` in the front's colour, or two sets of
window frames stand through one another. Slivers of a block part between the houses' own walls (kk-430--29: a red
brick stripe 0.4 m wide up a front) take their neighbours' colour as stretches.

**`insideOut`** (house-colours.json; `building-detail.js` analyseBuilding): the near build turns every wall outward by
the sign of the part's volume, which is no guide for a mesh that is not closed. The glove shop's house on Østergade
(kk-osm-way-133096644) had its street wall taken to look into the house: blank from the shop floor to the eaves, the
windows inside the wall. `gtc-tools/seenface.mjs <part> nx nz` shows which way a wall is taken to look.

**The walking cameras** (`player-travel-renderer.js` travelCameraPose, `driving-camera.js` overviewCameraPose):
- behind the walker: the boom was tested along its own line only. The lens now keeps `WALK_LENS.r` (0.55 m) off the
  footprints all round and comes in until it does (not when the walker himself is that close to a wall);
- the Follow camera (13 to 22 m behind, 8 to 13 m up) on foot: shortened to before the first footprint behind the
  walker, `CAMERA_CLEARANCE` off it, `FOLLOW_CLEAR.least` (3 m) at the least. In the car it keeps its length and the
  houses between are faded.
Tested in code (tests/walk-camera.test.mjs); the picture programme has no walker.

### Østergade's shops; a rendered stretch in a brick-toned row (round 68, 29 Dec 2026)

**Shops** (docs/places/ostergade.md): fifteen fronts under made-up names, each on its house's own wall piece
(`onModel`). A stretch with a named shop over its front carries `ground: windows`, so no guessed shop floor is laid
beside it. One shop over two houses or two wall pieces is two entries, the second with `second: true` (and
`windows: true` where it is only a window).

**A rendered stretch** (`building-detail.js` `stretchPlaster`): the wall shader lays bricks by colour, and the `plaster`
flag that stops it was the whole building's. A stretch whose `front` says `material: 'render'` now marks its own wall
triangles (the travertine house at Østergade's cross street stood in beige brick). The far houses still go by colour
alone.

**The cross street.** A road with cars crosses Østergade at x 395 to 415 (Kristen Bernikows Gade in the game's data).
Rounds 67 and 68 took it for Kongens Nytorv; the square is 135 m further east, at about (555,-30). That last stretch
is not looked at.

**What the helper's readers cost** (the helper on ship 233): an untouched tab that is not in front goes at 30 steps a
second and draws nothing, and the meter then shows game 17 to 21 ms. A reader that reads the whole page's text once a
second makes a 70 to 80 ms frame every second. Neither is the game. A helper's reader reads one small element, every
5 s or slower, and says so in its notes.

**Quality steps** on ship 233, all seven seen live: programs 119 before and after every step. The 4-to-5 step makes no
programs any more.

### Stretches end upright and are houses of their own; Østergade house by house (round 67, 29 Dec 2026)

**The slanting edge.** Round 66 coloured a stretch by each wall triangle's middle. Where a stretch began inside one wall
of the model (two big triangles), one triangle took the colour and the other kept the part's: a slanting edge up the
front (Østergade's north side, first picture of this round). Both builds now end a stretch at an upright line:

- Near build (`shell-colors.js` `stretchPieces`, used in `building-detail.js` analyseBuilding): a wall triangle on a
  stretch is cut at the stretch's two ends; the piece between takes the colour, the pieces beyond are looked at again for
  the part's other stretches. Each stretch's walls are faces of their own (the face key carries the stretch).
- Far shell (`shellStretchAttributes`, `stretchShader`, `shellStretches`; called in `tile-lod.js` and
  `building-loader.js`): its triangles are the tile's own and cannot be cut, so every corner of a wall triangle on a
  stretch carries how far along the stretch it stands (`aStT`, 0 at one end, 1 at the other, on beyond both) and the
  stretch's colour (`aStC`); the shader colours a point where 0 <= aStT <= 1. Only ranges with a part in stretches get
  the two attributes and the shader's lines (one more program).
- `stretchOf`: a triangle is a stretch's when all three corners stand within the stretch's `depth` of its line and it
  reaches in between the ends. A side wall running back from the front is not.
- **Give a stretch's ends at the model's own wall corners** (gtc-tools `wallfeet.mjs <part> x0 z0 x1 z1`,
  `shopwall.mjs ax az bx bz`). The black house's stretch ended 27 cm short of its wall: a strip of the block's
  grey-green up the front, once the edge was exact.

**A front per stretch** (`facade-data.js` `stretchFacade`, `building-detail.js` `fronts`): every stretch gets its own
estimated front from its own colour (brick or render, surrounds, cornice, floors, bays, shop floor) and `createFacade`
runs once for the part's own faces and once for each stretch's. Before, a pale rendered house in a brick part wore brick
sills and a brick cornice. A stretch may carry `ground` ('glass' | 'windows') and `front` (the keys of a house's `front`).
Not done: a rendered stretch in a brick-coloured tone still gets bricks from the wall shader (the `plaster` flag is the
part's, one for the building).

**Østergade** (docs/places/ostergade.md): the model has a wall piece for every house on the north side east of the side
street (their eaves differ), so the houses' ends are the model's own corners, not read off a picture.

**Shops on the model's own wall** (`scripts/shops.mjs` `modelFront`, entry field `onModel: true`): a front is given on
the model's wall line instead of the mapped outline. Round 66's note on the black house was wrong (its own part's wall
is not 5.7 m behind): the block's wall and the house's own stand a few centimetres apart and cross, the front was laid
on the one behind, and the script found the other before it all the way. The brick house's west arch is a wing set back
0.4 to 0.9 m and turned 6 degrees off the outline. Amagertorv now has KAPPEN and the passage (a gate) in the black
house and SMÅ MINDER in the brick house's west arch.

### A part seen in stretches; shop names in their plates' shape (round 66, 28 Dec 2026)

**`stretches`** (house-colours.json; `main-parts.js` seenColours, `shell-colors.js` stretchTint, `building-detail.js`).
The city model has whole rows of houses as one part (Østergade's north side is three parts over 240 m), and a part has
one wall colour. A house entry may now carry `stretches`: lines along the street front, `from` and `to` on the map,
each with the `wall` colour seen there and `what` stands in it. A wall triangle whose middle lies within 1.5 m of a
stretch's line, between its ends, takes that colour: in the far shell (shellColourAttribute) and in the detailed build
(the triangle's tint, the way recolour.json's block walls take theirs; faces part by tint, so a stretch is a face of
its own). Roofs keep the part's roof. Windows and floors are still the part's own: NOT DONE, a front per stretch.
First two: the black house on Amagertorv's north side (its front is a wall of the block behind, part kk-157-69, and
stood pale grey-green) and the greyish white corner house east of the yellow one by the Church of the Holy Ghost (one
part with it, and stood yellow). Østergade waits for this: its houses can now be coloured one by one.

**Shop names** (`shops.js` board): every name was drawn on an 8-to-1 picture and squeezed or stretched to its plate, a
four-letter name to two thirds its width. The picture now has the plate's own shape; a name too long for its plate is
drawn smaller.

NOT DONE: the black house's shop (scripts/shops.mjs looks for the wall in the outline's own part, kk-osm-way-133104501,
whose wall stands 5.7 m behind the front; the guessed SMØRREBRØD stays).

### Lille Triangel's knot, the Stork Fountain's water (round 65, 28 Dec 2026)

**Lille Triangel** (250,-1790): the forty-first helper found the robot held there eight minutes, 42 cars standing, the
longest 118 s. In the harness (gtc-tools/jamspot1.mjs, jamdump.mjs, jamcycles.mjs, junctionjam.mjs):
- the traffic alone, six minutes, two seeds: cars wait at the triangle's three signals (25 to 45 s) and move on; at
  five minutes eight stood, the longest 29 s. The harness's "deadlocks" there are chains of who-waited-for-whom over
  the whole run, not cars locked at one moment;
- with a car standing in the middle of the junction (the place the robot stood): 2 cars standing after 10 s, 16 after
  90 s, 25 of 27 after 150 s. The car behind it has no way round: every offset to the left meets the standing car, every
  one to the right is off the road within 1.5 m (the island).
So the knot is the queue behind a car that stands in a one-lane link of the junction; it was the robot's own car, held
by a traffic car touching it. A longer keep-clear block (mobility.js zoneLimit, 30 m to 45 and 60) changed nothing in
either run and was not kept. NOT DONE: the robot's junction guard standing there; cars behind a standing car have
nowhere to go by design (a car behind the player waits, goes round where there is room, never backs off).

**The Stork Fountain's water** ("reads as a glass box round the stem", the helper on ship 226): the water off the
bowl's rim was one even translucent veil. A picture of some ninety broken streaks (hojbro-plads.js `fallStrands`) now
lies on the veil and runs down it (`onBeforeRender`, no hook in the game loop): strands with clear gaps between them.

### Højbro Plads in setts, a start without shadows, Amagertorv's last guessed shops (round 64, 28 Dec 2026)

**Højbro Plads' floor** (`src/copenhagen/hojbro-floor.js`, docs/places/hojbro-plads.md). The square is granite setts
from wall to wall in the street view (5 and 11 Højbro Plads, Oct 2024); it stood in the pale slabs of every pavement,
with a hole in the drawn ground east of the Stork Fountain. One mesh in the setts scan, 8.5 cm over the terrain (the
tiles' own setts lie at 7), from front to front: its sides are the two rows' fronts from the pack's outlines, half a
metre inside the walls, and straight across the mouths of Østergade, Store Kirkestræde, Læderstræde and the lane by
the bank. It takes the wedge east of Amagertorv's granite too, and ends at the quay street's kerb (z 235). The sides are
lists of pieces [z0, x0, z1, x1]; rows every 2 m, a point on every whole 2 m line across, so rows share their points.
About 4,700 m2 in some 2,600 triangles, one draw call. Kerbs, trees, bollards and Absalon's steps stand through it.

**The 2.2 s freeze at the shadow step** (the helper on ship 226: 59 programs made in one frame as the quality went
from level 4 to 5). Only at a start without shadows (after a crash or a lost graphics context the game starts without
them for 30 days, `gpuLostRecently`): the renderer drew no shadow map, but the sun still cast, so every lit program
carried the shadow code; the governor's shadow step, finding no map, then switched the casting off mid-game and three
compiled every program again. Now the sun casts only where shadows are drawn from the first frame
(`sun.castShadow=renderer.shadowMap.enabled`), and the step has nothing to switch.

**Amagertorv's guessed shops** (the helper: "FRISØR in the pilastered brick house, and a second opposite"). Street view
at 16 Strøget, Sep 2024: the brick house has a sports shoe shop in two of its three arches and a souvenir shop in the
third; the black house opposite a shop and a passage door; the corner house west of it (red-brown stone piers, now in
house-colours.json) a clothes shop. Two shops under made-up names: LØBESKO in the brick house, KYSTEN in the corner
house. NOT DONE: the souvenir shop in the brick house's west arch and the black house's shop: the 3D model has no wall
along those fronts where the outline has them (`scripts/shops.mjs` refuses them).

### Strøget west of Amagertorv, the City Hall in dots, the road on Højbro Plads, lanes beside a red band (round 63, 28 Dec 2026)

**The City Hall as a net of dots** (the helper on ship 226: robot pictures #80 to #116, and the High camera). The
detailed model stood half see-through, a small plain hall whole inside it. Cause: `main-occlusion.js` fades what stands
between the camera and the car, the Drive camera fades nothing in Copenhagen, and the loop over the detail batches was
skipped altogether on the Drive camera. A part faded under the High or Follow camera kept its 28 % for as long as its
tile stayed loaded once the player went back to Drive. Now the loop always runs and only the fading is switched off, so
a faded part comes back within a second. `tests/occlusion-fade.test.mjs` fails on the old code with 0.28.

**"The overflowing road"** (Daniel, 28 Dec; found by the same helper): a two-lane asphalt road with kerbs, white edge
lines and a dashed middle line across the north end of Højbro Plads, from the east carriageway at (243,139) to
Læderstræde's mouth at (224,160). The city's ground has a cycle track there and its register kerbs and lines along it.
Street view at 5 and 11 Højbro Plads, Oct 2024: the whole north end is granite setts, flush, with bollards; no asphalt,
no kerb, no line. `scripts/street-survey.mjs` has a new kind of correction, `square` (cycle track, asphalt and the paint
on them turned to slab paving), and the entry "Højbro Plads: the way across to Læderstræde" on the track's own outline.
Setts were tried first: to `kerb-edges.mjs` setts are carriageway, and the way stood kerbed on both sides as before. The
game's square is slab paving, so the way is too, level with it. `kerb-edges.mjs` run again: seven rows gone, two new
(the east carriageway's kerb now runs past the old mouth), nothing else in the city moved. The lanes stay: the way is
open to bicycles and deliveries. `bike-lines.py` was not run again: the riders keep their line, now on paving.
NOT DONE: the square's own floor is setts all over in the street view, slabs in the game.

**Lanes beside a red middle band** (`scripts/red-band-lanes.mjs`, new). The helper on ship 224 saw the robot drive 350 m
"on a red cycle strip" on Amager Fælledvej. It is not a cycle strip: the city's marking register has a band of red
surfacing down the middle of the carriageway there (and in four other streets), one lane either side. The lane graph's
line, from OpenStreetMap, lies a metre to one side of the band, so one direction drove with its left wheels on the red
and the other a hand from its kerb. The script measures across the street where the red ends and where the carriageway
ends, and moves the lane (its `lane` offset in mobility.json, a text edit; the points stay) to the middle of its own
side: 20 lanes, 560 m on the red before, 12 m after. Two lanes are left where the red is the lane itself (a bus lane
at (773,1821)). `bus-lanes.mjs` run after it (5 bus paths follow), `parked-lanes.mjs` found no parked car in the way.

Two places the helper read as walking streets are car streets: Vendersgade by Torvehallerne (street view at 9 Nørre
Voldgade, Oct 2024: asphalt, signed as a cycle street where driving is allowed) and Nytorv's east side. Nothing changed.

**Strøget west of Amagertorv** (docs/places/vimmelskaftet.md): fourteen houses from street view, ten shops under
made-up names, a new shop kind `clothes` (a rail of garments and three dressed figures; ten shops showed the gadget
shop's tables). The cladding's lap at a corner is 8 mm (was 2 cm: it stood out of a cut corner's wall as a pale sliver).

**What the helper measured on ship 226** (52 minutes on one load): heap 1.07 to 1.23 GB, textures 284 to 335,
geometries 2056 to 2637, flat after ten minutes; programs 115, then 177 in one frame of 2.2 s when the quality stepped
from level 4 to 5. The quality level only fell (0, 3, 4, 5, 7, 8) though the meter read 60 fps at most looks. The
graphics were lost once more on ship 225, 1 min 50 s after a street-view tab in the same window was closed (the first
loss, on ship 224, also followed one). NOT DONE: the stall at the quality step, a level that never climbs back, the
card's "restart without shadows" that restarted with them.

### Amagertorv: ten houses, seven shops, patterned granite; a car pinned against another comes free (round 62, 28 Dec 2026)

- **Amagertorv** (`docs/places/amagertorv.md`): ten houses from street view (`house-colours.json`), seven shops under made-up
  names (`scripts/shops.mjs`), and the square's granite in a pattern of our own (`src/copenhagen/amagertorv.js`,
  `scan-materials.js` kind `granite`: the granite scan laid larger, for a floor of cut stones).
- **Standing against a car, driving at it rolls it off** (`crash-physics.js` `LEAN`). A player standing against another car
  has no speed at the contact on any step, so nothing closed and nothing gave: nose to a wall with a car stopped behind,
  neither forwards nor reverse moved the car (the robot on ship 224 at (248.7,136.2), "W and S dead"). From rest the other
  car is now rolled off at 0.6 m/s and the gap opens.
- **The graphics were lost once**: the helper found the robot's tab on the game's own "Graphics is available again" card. The
  context went at 16:49:12 UTC, 50 minutes and 14 km after the load of ship 224, at (-865,-336); the meter's last lines were
  27 fps with eleven frames of 75 to 109 ms, heap 1361 MB, 111 programs, 304 textures, 2290 geometries. A Google Maps tab on
  the same machine had been closed minutes before. One event, cause not known. The next helper writes the heap and the
  renderer's counts down every five minutes.

### Six more houses; walls in pieces; the quay's benches hold a walker (round 61, 28 Dec 2026)

- **Six houses from street view** (`house-colours.json`; tables in `docs/places`): the west side of Højbro Plads (the house of
  1904 in red brick between sandstone piers over granite; a white house; an ochre one: all three stood in red brick), the
  two westmost on Gammel Strand (no. 44 light red brick, no. 46 white), the corner house of 1896 at Amagertorv (six or seven
  floors of windows where the guess had nine rows).
- **Front builder** (`facade-renderer.js`): a stretch of real wall that got no window gets bays of its own (only looked for
  where a bay was dropped; 1.6 % more front triangles over three tiles, no house with fewer windows); a strip of wall too
  narrow for a window wears the lower floors' cladding; the cladding laps a corner by 2 cm (`LOWER_LAP`); a pilaster stands
  only beside a bay that takes a window.
- **The helper on ship 224**: 60 fps at Højbro Plads at quality level 8 and at level 0 (3.68 M triangles there). The
  pilasters, the plaster ground floors, the glass close up and the quay wall hold. Its finds, fixed here: the lower quay's
  benches and mooring posts did not hold a walker (`gammel-strand.js` `quayStands`); no. 17 had no shop; a thin dark line
  down no. 21's cut corner.
- **The two traffic knots** at (-233,705) and (-186,620): the traffic alone runs clean there (five minutes, two seeds each,
  `gtc-tools/jamspot1.mjs`), and on ship 224 the robot passed both without a jam. At (-186,620) the "van across the
  junction" stood at its own stop line: the north-east arm's lies 4 m into a 10 m stub (`10426>5199`). What knotted on ships
  222 and 223 was round the robot's car standing in the crossing; what held the robot there is not known. No change.

### Fourteen houses looked at one by one; pilasters; render that stays render (round 60, 28 Dec 2026)

- **Højbro Plads' east side (8 houses) and Gammel Strand's north side (6)**: each looked at in street view, matched to its
  model part by the part's outline, and written into `house-colours.json` with its floors, windows, colours and material.
  Tables in `docs/places/hojbro-plads.md` and `docs/places/gammel-strand.md`. Four houses stood in a wrong colour (the 1937
  office house pale yellow for red brick, no. 38 white for red brick, no. 40 pale green and no. 42 pink for yellow brick,
  no. 19 on the square red brick for pale grey).
- **A looked-at front says more** (`facade-data.js` `SEEN_FRONT`, `seenOver`): `wallLower`/`lowerStoreys`, `surround`,
  `cornice`, `plinth`, `material`, `pilasters`.
- **Pilasters** (`facade-renderer.js` `PILASTER`): shafts either side of every window from a given floor to the frieze, three
  flutes, a foot and a head; one front's two faces in a line share the shaft at their joint. About 30 triangles each.
- **`material: "render"`** marks the house `plaster`: its walls and relief carry `PLASTER_FLAG` (.2) in `aGlass`
  (`building-detail.js`), and the wall shader (`facade-grain.js`, `GRAIN_PLASTER`) lays no bricks there. One `step` pair in
  the shader, only in the programme of combined fronts. A house nobody looked at is untouched: salmon and pale yellow guesses
  are still brick to the shader. Whether those should all be render is open (it would change thousands of houses).
- **The glass's mirror** (`night-windows.js`) is taken off the pane's own normal (`nonPerturbedNormal`), not the shaded one
  the wall's grain turns, and the far fronts' window rows in it fade to their mean where a screen point holds half a row.
  The helper on ship 223: "close up the mirror is coarse-grained, like frosted glass", from 8 m at a low drawing size.
- **Frame rate, ship 222 against 223** (the helper, on Daniel's GPU, the car standing at (257.5,239) looking at Absalon):
  60 fps on both at the same quality level (8) and 2.06 M triangles. 60 is the screen's rate, so a cost smaller than the
  spare room under it does not show; none was seen.

### "Slanted parked cars": looked into, no fault in the rows (round 60, 28 Dec 2026)

The robot's helpers listed slanted parked cars in every report (110 pictures on ship 219, 35 on ship 221; "reads as angled
parking" at (-647,232)). Checked three ways:

- The data (`parked.json`, 11,867 cars): of the 10,191 with a neighbour within 9 m, 9,803 stand within 10 degrees of their
  row's line; at every place the helpers named ((-647,232), (-601,54), (67,1557), (717,1432), (-59,-612)) the cars' headings
  are their row's to a degree.
- The lanes (`mobility.json`): no parked car stands nearer than 2.25 m to a driven line (median 4.6 m), so a car on its lane
  does not touch them.
- Straight-down pictures of three of the rows, untouched (r83/b): the cars lie along the kerb. In a slanting view from behind
  the car, and in a twelfth-size thumbnail, a row seen at an angle reads as slanted: I read it so myself in r83/a/01 until the
  straight-down picture.

What is left is real but small: cars the robot itself knocks when it leaves its lane (a jam, a way round). They stay askew
until the player is 120 m off for a minute (`TIDY`). No change made. The helper's brief now asks for a straight-down look
before a row is called slanted.

### Built fronts, first step: glass that mirrors the sky, curtains behind the panes (round 59, 28 Dec 2026)

Daniel sent a page with one street of Zürich built in the same library ("this is also in browser, how did they make it so
qualitative?") and said yes to a test on Gammel Strand and Højbro Plads. Looked at the page and its files: every window is
built (surround, sill, recessed frame, glass that mirrors the sky, a curtain or blind behind it), every surface is a photograph
with relief, one sun throws soft shadows, and it is one street. Our detailed fronts already had the built parts (surrounds
16 cm proud, sills, hoods, string courses, cornices, plinths: `facade-renderer.js`) and scanned brick and plaster
(`facade-grain.js`); what they lacked was the glass and what is behind it.

- **Glass** (`src/night-windows.js`, in `litWindows`, the patch every detailed front's material already takes): each pane
  mirrors the sky where its mirror image looks up, a row of house fronts under a changing skyline where it looks across, the
  street below, and the sun's glint; little of it square on (`GLASS_MIRROR.least`), nearly all along the glass; a bright room,
  a curtain or a shop's display shows through (`through`); dimmed after dark. The sky's colours and the sun's place are the
  sky's own objects (`linkGlassSky(sky.uniforms)` in `main.js`), so the glass follows weather and hour. No texture, no pass,
  no draw call more: a dozen lines of arithmetic on glass pixels.
- **Behind the panes** (`facade-renderer.js` `DRESS`, `dressOf`, `dressedPane`): of ten flat windows about four have curtains
  drawn back, one a blind part down, one nets. The pane is cut in pieces in its own plane (no layer before the glass, nothing
  to flicker); about two triangles more a window on a window of 58.
- **Frame cost**: not measured. The sandbox draws in software at a fixed pace (600 ms a frame before and after), and a direct
  loop of draws there timed nothing usable. By construction: no new texture, pass or draw call. To be measured on a real GPU.
- Also, from the thirty-sixth helper's walk on ship 222: the lower quay's wall face stands 0.34 m out (at two bends the
  quay's own coping showed through it), the walked outline keeps 0.3 m from the wall, the rim and the rails (a walker stood
  half in the wall, and with the rail through him), the Stork Fountain's water is a thin veil with foam (nine rods read as a
  cage) and its step shows all round.
- Not done of the test: the ten houses one by one (pilasters and the balcony on the corner house, each front's own window
  rows and colours from street view), stone grain of its own on surrounds, real shadows checked on a GPU.
- Tests: `tests/glass-mirror.test.mjs`.

### Højbro Plads, Gammel Strand, the Stork Fountain; statues cast from the game's models (round 58, 28 Dec 2026)

Daniel's list of 28 Dec: "also the statue in gammel strand, cmon bro... looks like shit / that building does not exist there in
gammel strand, there's a metro entry / And on that street at the end there's a statue / in there there's not a frisor, but a
7eleven / In there there's a big statue / also in gammel strand you can go down on some stairs closer to the water". And of the
first build's pictures, the same day: "it's not like this, check maps. It goes on the whole length / that bricked off corner
should be the entrance to the store. I told you to check maps. Make it 1:1 / the statues is good, but make them more realistic
pls... not like this playdough stuff". Places: `docs/places/hojbro-plads.md`, `docs/places/gammel-strand.md`.

- `src/copenhagen/gammel-strand.js`. `quayMetro(stations)` adds the metro's stair (an open well, 13 steps) and lift to the
  stations file as it is read and marks the map's two outlines there as not houses (`main-parts.js`, before `markStations`);
  the place is not in `scripts/station-structures.mjs`, which would repaint its ground tiles. `STRAND.quay`: the lower quay
  along the whole street, a raised deck out from the game's water line (`quayFrame`: along and out, mitred at the corners;
  `quayLevels`: the two flights; `quayRing`; `strandDecks`), its wall a solid, benches, buoys, mooring posts. `onQuaySteps`
  keeps moored boats (`main.js`) and the registers' furniture (`strandFurniture`, `main-furniture.js`) out of it.
- `src/copenhagen/hojbro-plads.js`: Absalon's pedestal and the Stork Fountain (`createHojbroPlads`), `hojbroFurniture` (the
  toilets' cabin on Amagertorv, whatever stands in the basin or on the pedestal's steps), `skin` (a rounded skin through
  sections, for the storks), `castAbsalon`.
- `src/statue-cast.js`: `castFigure(model, {spec, keep})` poses a character (people-poses.js) and takes its skin as a plain
  geometry with creased normals and marks at the wrists, shoulders, head and hips; `castHorse(horse, {swing, knee})` turns the
  armoured horse's legs about the pivots its model carries (the same turns its trot's shader makes); `saddleOf`; `patina`
  (lighter where a face looks up, darker under). `main.js` loads `M_King`, `W_Casual` and the horse behind the ready gate
  (`blenderLoads.casts`) and calls `cast(models)` on both places; before that, and without models, plain shapes stand.
- Shops: `windows:true` in `scripts/shops.mjs` and `shops.js` is a front of windows with no doorway (a corner shop's sides).
- **Scanned stone on what is built by hand** (`src/scan-materials.js`). Daniel, of the lower quay's first picture, built in
  flat colours: "this pattern is just killing me, looks so bland. Can we find better more realistic patterns? And in general
  in everything we do, can we make it more realistic, more convincing? This looks like roblox shitty texture. And, in general,
  more details, more textures. Ofc without compromising on speed and fluidity". The game already holds photographs of stone
  for its streets and houses (`public/materials`, ambientCG, CC0); the places built by hand did not use them. `scanMaterial(kind)`
  is a plain material with the scan's colour picture, relief and gloss under the faces' own colours (the scan's hue mostly
  taken out, its mean brought to one, so a face keeps the colour its builder gave it); kinds `setts`, `slab` (the granite as
  paving slabs), `ashlar` (the same granite turned a quarter: blocks 0.93 m long in courses of 0.62 m), `brick`, `plaster`.
  `uvMetres(geometry)` lays any flat-faced geometry in metres; the quay lays its own along the water. On it now: the lower
  quay's walk (setts), its wall, coping, edge and steps, the fishwife's plinth, Absalon's pedestal (granite and brick), the
  fountain's basin. Three texture lookups a pixel, as a street: nothing new is loaded. **A rule from here on: nothing built
  by hand ships in a flat colour where a scan fits.** Open: the same for what earlier rounds built (Rådhuspladsen's terrace,
  Israels Plads, Nørreport's benches and wells, the Round Tower's plinth, Kultorvet); wood, concrete, copper and sandstone have
  no scan yet (a download, to be asked for).
- Checked in sandbox pictures (r81/a before; c, d, g, h after) and off-line drawings of the casts; tests
  `tests/gammel-strand.test.mjs`, `tests/statue-cast.test.mjs` (the casts are made from the real model files),
  `tests/scan-materials.test.mjs`.

### The Round Tower's open door, stalls under the arches, the bookshop and the students' house (round 57, second ship, 28 Dec 2026)

Daniel, 28 Dec 2026: "chairs are levitating here"; "the gates to roundtower should be open and you shouuld see inside, how it goes
up"; "in there there's a library, not a bike shop"; "in here there's a student bar, not nothing"; then "the hotdog stand was ok
there. But there are other stands as well in the arches. And can we replicate the details of the roundtower entrance?"
The place's notes: docs/places/rundetaarn.md ("Round 57").

- **Café chairs** (`copenhagen/cafes.js`): four legs under each seat. A chair was a seat and a back in the air.
- **The Round Tower's porch** (`copenhagen/round-tower.js`): moved onto the model's own flat wall (it is not on the drum's axis: flush
  with the drum on the right, 0.7 m proud on the left), and drawn in relief: gable with finial and obelisks, rusticated arch and
  jambs, herms, keystone, cartouche with crown between two busts, wreaths, tablets, urns, a band under the peak. Plain shapes; no
  letters, no arms. A pale plinth round the drum's foot, wider under the model's lesenes.
- **The open door**: fanlight, transom, two leaves swung in. Behind them a passage and the spiral ramp rising to the left round
  the core, whitewashed and lit, a lit panel standing on it. The model's wall behind the doorway is cut out with the covered
  walks' cut (`towerDoorCut`; `doorCuts` in main-parts.js writes it onto the part after `shopParts`). That cut exists only in a
  part's detailed build. main.js hands the door the part's state when it lands (`roundTowerDoor.state`), and the door shows
  its inside only while `state.detailed` is true; otherwise a dark doorway stands before the uncut wall. Lesson: a part is drawn
  as its plain shell beyond `TILE_LOD.building` from the player (140 m; 45 m once the quality governor has taken every step),
  and whatever is cut out of a part is cut only in the detailed build.
- **Regensen's arches**: 4.6 m high, not 3.8 (`scripts/shops.mjs`); they spring at 2.7 m now. Four stalls in four of the nine
  bays (`copenhagen/arcade-stalls.js`): a roasted-almonds cart out before one arch, tables of scarves, prints and knitwear in
  others, a seller at each, small lights. The hot dog wagon stays before the church.
- **Shops** (`scripts/shops.mjs`, `copenhagen/shops.js`): kinds `books` (shelves in the windows, tables of books outside) and `bar`
  (a dim room with bottles, benches with cushions outside). TÅRNETS BØGER along the corner house's whole front (the guessed
  bays' sign CYKLER is gone with them); LÆSEFERIEN in the students' house. Both names are made up.
- **Seen houses** (`house-colours.json`): the students' house pale render, the corner house beside it red-brown brick.

Seen on the way, not done: where a house is drawn as its plain shell, a covered walk under it is not cut out and its arches
stand bricked up (Regensen from beyond the detail range; this is what Daniel's screenshot of the arches shows). The door's way
(a part's state handed to what stands in its wall) would serve the walks too. Landemærket's end on the tower's square is asphalt
between kerbs; the photo sphere shows setts and no kerb at the square. In the picture daemon the car is put on the nearest
road node (88 m from the tower) and the governor takes every step, so the tower is drawn as its shell there: pictures of the
open door are taken with capture mode on (key V), which holds the governor.

### Rådhuspladsen's floor, the Lur Blowers, the terrace's edge (round 57, 28 Dec 2026)

- **scripts/street-survey.mjs** `plaza` (a square's own stone): `rings` (convex, [s, t]), `colour`, `lay` (cell size), `under` (height).
  Slab paving inside the rings is turned to the colour; ground with nothing drawn is laid as slab paving, a cell at a time (any of
  nine points in the cell bare). `plazaRings(st)`; `paintStreet` returns `{plaza, laid}` too for such an entry. Rådhuspladsen is the
  first: 3,496 m2 turned, 3,740 m2 laid, tile -2_1. A second run paints and lays nothing.
- **copenhagen/raadhuspladsen.js** `floorStripes()` (the zigzag stripes as straights on `SQUARE.floor.ring`, the same ring as the
  script's; a test holds them equal) drawn in 60 m cells over the ground; the Lur Blowers' column (`SQUARE.column`).
- **terrain.js** `deckBlocks`: a step between two points of a deck asks the deck's own `bars(x0,z0,x1,z1)`. **copenhagen/city-hall.js**
  `terraceBars` (the balustrade's line beside the opening, the lamp columns); `stepAt` counts a step only within the steps' foot.

### Rådhuspladsen: the City Hall's front and terrace, the Dragon Fountain, the metro's glass (round 56, 28 Dec 2026)

Looked at first and written down in docs/places/raadhuspladsen.md.

- **house-colours.json** `kk-osm-relation-52142`: the City Hall's `front` (three floors: round-headed windows, narrow ones, the large
  ones on top) and a slate roof. Its tower's 98 m had made the guess 25 floors under a copper-green roof. The station's two parts
  now carry one `roof` colour (the thirty-third helper: the porch roof changed colour with the car's distance).
- **copenhagen/city-hall.js** `createCityHall(buildings, groundAt)` -> `{group, obstacles, decks, level, count}`: on the model's own
  front wall the battlements, two bay windows with copper caps, a granite plinth, the door's arch, the balcony and a plain gilt
  figure under a gilt canopy; before it the terrace in brick courses, the balustrade, two lamp columns (the lighting register's
  masts) and five fanned steps. `HALL` holds the front's frame and every measure. `terraceRing`, `inTerrace`, `terraceLevel`,
  `stepAt`, `terraceHeight`, `hallDecks` (the terrace as a raised deck: `addRaisedDecks`), `hallFurniture` (the registers'
  pieces on the terrace left out). Tests: tests/city-hall.test.mjs.
- **copenhagen/raadhuspladsen.js** `createRaadhuspladsen(groundAt, buildings)`: the Dragon Fountain (pool, rim with six small
  creatures, basin, a group of plain shapes; solid) where the monument register has it; the metro's three roof lights as glass
  wedges (`lightCorners`: the pointed corner low, the broad end 2.3 m) and its two lift houses as glass boxes, on the pack's
  outlines. `hideSquareHouses` takes the model's huts on those outlines out (main.js, beside `hidePladsHouses`);
  `squareWalkRings` keeps the city's walkers' footways out of them and the pool; `raadhusFurniture` leaves out the lamp the
  photo detections put in the pool. Tests: tests/raadhuspladsen.test.mjs.
- **main.js**: the two modules after Israels Plads; the walkers' `houses` get the terrace's outline and the square's rings.
- Not built yet: the paving's zigzag bands, the metro's two open stairs, the Lur Blowers' column, the roof turrets, the flagpole.

### The Central Station's front, and what the thirty-second helper's walk turned up (round 55, 28 Dec 2026)

- **house-colours.json `front`** (main-parts.js `seenColours` -> `p.seenFront`; facade-data.js `seenOver`, `SEEN_FRONT`): what was seen
  of a house's floors and windows, laid over the guessed front: `storeys`, `groundStorey`, `windows` (its fields over the guessed
  ones), `storeyWindows` (0 the ground floor, -1 the top). For a house whose height says nothing about its floors (the station:
  50 m to the spire). Not in 1760.
- **facade-renderer.js**: a guessed front with no shops draws its ground floor's windows from `storeyWindows[0]` when that is given;
  otherwise the first floor's, as before.
- **copenhagen/central-station.js** `createCentralStation(buildings, groundAt)`: the pavilion's half-round window, band and stone course
  on a plate of the house's brick over the guessed windows; the forecourt's kiosk (solid). Tests: tests/central-station.test.mjs.
- **copenhagen/shops.js** `cameraSolids`: also a strip across each closed end of a covered walk.
- **copenhagen/parked-cars.js** `SIDESWIPE` (a blow across a parked car's side turns it by three tenths of what an end-on one does) and
  `TIDY` (a knocked car is back at its kerb after 60 s at rest with the player 120 m off; it was 440 m, so the robot's loops kept
  photographing its own knocked cars: slanted ones in 60 of 355 pictures on ship 216).

### The cutting's ends (round 54, 28 Dec 2026)

- **scripts/rail-cuttings.mjs** `PLACES[].edges`: lines the rim is cut back to (the seed's side kept); what is cut off, grown by
  `CUT.simplify`, is written as `aprons` (paving outside the balustrade). `endsOf` now puts each end wall under its side of the rim
  (`CUT.end` in, or `CUT.past` short of a track end the map stops inside the rim, then with a `lid` on the wall), writes the wall's
  `side`, and finds mouths where a track (carried on `CUT.reach` past where the map stops) meets the wall, `CUT.side` clear of its ends.
  No top-level `lids`; no search for clearance in the height field.
- **copenhagen/rail-cutting.js** `innerRing(c)` (the rim in by the top strip along the sides, to the wall's face at the ends),
  `pitRing(c)` (the convex outline the ground is left out in: `CUTTING.pit` in along the sides, `CUTTING.end` outside an end wall's
  face), `lidsOf(c)`, `insetRing(ring, d)` with a distance a side. Sides with an end wall get no top strip.

- **copenhagen/rail-cutting.js** `levelCuttings(field, cuttings)`: the height field inside a rim made the floor's (every sample with the
  rim in none of its four cells), in main.js before the cutting is drawn and before any tile loads. Houses down in a cutting settle
  on the ground under them (terrain.js `settleSurveyed` lifts one whose feet are buried), so the field there has to be what is drawn.
- **copenhagen/shops.js** `cameraSolids`: a brick-arched walk's whole line of piers and arches, for the walking camera only
  (main.js `walkPiers`); the arches spring lower than the camera rides.
- The side walls of a cutting are drawn from end wall to end wall whatever lies over them.

### The Round Tower, and what the thirtieth helper's walk turned up (round 53, 28 Dec 2026)

- **copenhagen/round-tower.js** `createRoundTower(buildings, groundAt)`: on the model's plain drum six rows of seven window niches, the
  porch on Købmagergade (solid), the rebus as plain gilt bars, a pale deck and an iron railing on top; on the square the bronze on its
  slab and three granite blocks (solid). `TOWER.drum` is measured from the model's walls, not the mapped outline (half a metre off).
  Tests: tests/round-tower.test.mjs. Place file: docs/places/rundetaarn.md.
- **A part seen to have no windows gets no church windows** (building-detail.js): the rule for parts named kirke, kapel or tårn painted
  tall windows flat across the Round Tower's curve. house-colours.json `windows:false` now stops it for such parts too.
- **house-colours.json `is:"none"`** (main-parts.js `seenColours`): a part of the model that is nothing in reality is left out.
- **ground-pits.js `setCuts(outlines)`**: the ground's materials leave out up to `MAX_CUTS` convex outlines of up to `CUT_EDGES` corners
  (`inCut` is the same test in JS). The stair wells' rectangles (`setPits`) are as before; the two can be on together.
- **rails.js `createRails(data, {hidden, level})`**: `level(x,z)` gives a track's height where the ground's is not it.
- **A covered walk's piers and the walking camera** (main.js `walkPiers`): an index of its own, filled when the shops are built (which
  can be before the world is), read by `world.travelCameraBuildings`.
- **A parked car clipped at a corner** (copenhagen/parked-cars.js `GLANCE`, `SCRAPE`): the contact test took a clipped corner for an
  end-on hit, so the passing car stopped dead and the parked one was spun into the lane. A shallow overlap across the car's side is
  now a scrape along it, and the parked car is only turned by a blow faster than `SCRAPE`. The robot's pictures had parked cars
  slanting into the lane at some twenty spots; the data has all but 22 of 11,867 parallel to their lanes.
- model-parts.json `gtc-signal-building-roof`: a part with every edge `open` is a roof alone.

### What the twenty-ninth helper's walk turned up (28 Dec 2026)

- **A walker's body does not turn with him** (player-travel.js `travelCollision`): tried square to the map whichever way he faces. Turned
  with him, its corners swung into what he stood against and the turn was refused: pressed to a wall he turned 0.1 rad a second.
- **Sitting without a table** (people-poses.js `REST`): the rigged figures had one seated pose, forearms on a table top. People with
  `bench:true` (a fountain's rim, a round bench, a tower's bench) now take the second frame of the `sit` set, hands on the thighs.
- **No walker's place** (`noWalkRings`): the stairs' outlines and Kultorvet's fountain, stall and flowers join the bicycle beds in the
  world's `noWalk`, so a walker stepping aside does not go into them. Listed at the first asking: they are built after the world is made.

## Game layer (src/copenhagen)

- `game.js`: delivery jobs, sagas, journal (J), treasure map (K), hidden nisser, the morning paper, GPS line.
- `characters.js` / `data.js`: authored characters and their dialogue, for both eras.
- Jobs and ranks: `JOBS` (20, today) and `JOBS_1760` (13) in `data.js` run in order and start again after the last
  (`save.job` counts on, so a longer list needs no migration). New jobs go at the end, with both ends on a road of that
  map (`tests/copenhagen-progress.test.mjs`; the lines, clocks and pay are played in `copenhagen-game.test.mjs`).
  Deliveries move you up seven ranks (`RANKS` in `game.js`, the last at 30), each worth 10% more pay. On top of that a
  rank gives: today a paint for your own car (`PAINTS`, at ranks 1-4 and 6, picked in the journal, stored as the
  optional `save.paint`; unlocked by the delivery count, so old saves have them), in 1760 a purse paid at the promotion
  (`PURSES`). The journal and the money panel (desktop) say what the next rank is and what it gives (`nextUp`).
- `carriage.js` + `gait.js`: the 1760 coach (player) and NPC coaches (traffic spaces them by their 6.6 m length,
  `COACH_HALF_LENGTH`, not as cars). With the models below loaded, a coach and its pair are one merged geometry animated
  in the vertex shader (`gait.js`): per-vertex `anim`/`pivot` mark the horses' legs (swing about the shoulder/hip, the knee
  folds while a leg swings forward, diagonal pairs in a trot) and the wheels (turn about their axles), one per-instance
  `motion` (gait phase, swing, distance rolled) drives them; shadows use the same patch. Models (Daniel's downloads, his
  licences; scripts in `scripts/models/`): `carriage/brougham.glb.gz` + `brougham.jpg` (19th-century-carriage.zip, the
  black coach with the crown; `brougham.py`, wheels and box seat in the mesh extras), `carriage/armored-horse.glb.gz`
  (armored-horse.zip; `armored_horse.py` bakes the textures into vertex colours and writes the `_leg` weights),
  `carriage/coachman.glb.gz` (the 18th-century costume from mans-1-costume…zip with the cool-man's head, powdered hair
  and a tricorne, seated; `coachman.py`), `nisse.glb.gz` (Daniel's pick, "Gnome (Female) (Pig Tails)" by David Wigforss, textured: the hidden
  nisser and Nissefar; `nisse.py`. CC BY-NC 4.0, so fine while the game is free; the earlier scan's licence did not allow
  redistribution). All gzipped (unzipped in the browser). Missing files fall back to the Blender coach and horse.
- `radio.js`: the car radio (L, Shift+L back, or click/tap the now-playing card at the top right; the last station is
  remembered, station 1 on the first drive): stations from `radio-stations.json` stream public-domain / CC0 / CC BY
  recordings from the library that hosts them; each station loops on its own clock like a broadcast. The library
  takes 5-10 s to answer: the station of the first drive is connected to while the start card is up (`prime`), and
  while a station tunes in the game's own generated tune (soundscape.js) stays silent for up to 12 s (`tuning`),
  where every drive used to open with those seconds of it before the song cut in. Four stations, Nyhavn Jazz first.
  Hygge Folk (five Danish folk songs from one album) left on 2026-12-23: Daniel found its music weird on 15 Dec and
  again on 23 Dec, when his screenshot named the track.
- `landmarks.js`: Vor Frelsers stair, Børsen spire, Tivoli rides, statues, flags, 1760 windmills and the first palace chapel.
- `parked-cars.js`, `boats.js`, `rails.js`, `trains.js`, `city-cyclists.js`, `cafes.js`: street life.
- `boats.js` in 1760: among the big moorings, the merchant schooner and Amphion, then Daniel's frigate (Svjatoi Nikolai,
  furled sails) and weathered galleon, about 50 m bow to bowsprit: picked by a hash of the mooring's position, and only
  where no neighbour's hull overlaps theirs and the whole hull is open water clear of bridges (`bridge(x,z)` from main.js:
  the city's road and footway areas). Models: `public/models/boats/frigate.glb`, `galleon.glb`.
- `street-food.js`: five hot-dog stands today (Rådhuspladsen twice, Kongens Nytorv, Amagertorv, Torvehallerne), spots
  picked on open pavement, the counter to the square; drawn and solid as mapped furniture (`hotdog-stand`). Cargo bikes:
  `mapped-furniture.js` puts one at a third of the racks left without bicycles (`furniture/cargo-bike.glb`). The bins are
  Daniel's "City Trash Can" (`furniture/bin.glb`, in place of the one `scripts/blender/furniture.py` made).
- `harbour-bath.js`: Havnebadet Islands Brygge (decks, diving tower, bathers); `inHarbourBath()` keeps boats out.
- `pant.js` (today): empty cans by the benches, bins, bus shelters and hot-dog stands, worth their deposit (1 kr each) to
  whoever picks them up, as plenty of Copenhageners do: about a quarter of the benches, a third of the bins, nearly half
  the shelters and two at every stand, seven on each of the quays where people sit with a beer and by the eight harbour baths
  on the map (Københavns Kommune's bathing register, `HARBOUR_BATHS` in game.js), picked by a hash of the spot (the same spots every visit), never on a road, in a
  house or in the water; walk, ride or drive within 1.9 m. A can picked up is back after five minutes. Only the cans
  within 90 m are drawn (one instanced mesh, refilled four times a second), with a slow glint; the count shows next to
  the money and titles come at 10, 50, 150 and 400 cans (game.js). Can: the regular can of Daniel's "Cans!" pack (Tiago Oliveira, CC BY
  4.0) as a clean lathe of its measured profile, painted like a lemon-lime soda (green, a white wave over a thin lemon
  line, no name or logo): `scripts/models/can.py <scene.gltf> public/models/props/can.glb`, drawn half as big again.
- `park-geese.js`: flocks of three to seven geese on the lawns of the biggest parks (14 today, 6 in 1760; not the
  cemeteries), most within 25 m of a lake or moat, grazing about their spot and waddling off when someone comes within
  5 m. Model: Daniel's goose ("Goose Low Poly" by Atlas, CC BY 4.0), also the 1760 squares' geese (`animals/goose.glb`):
  `scripts/models/plain_model.py <scene.gltf> public/models/animals/goose.glb height=0.62 yaw=132` (its body points 42
  degrees off its axes; turned to face +X like the other animals).
- Dogs on leads (`person-model.js`): Daniel's Labrador ("dog" by neighbor, CC BY 4.0) in place of the capsule dog where
  it loads: `flatten_model.py <scene.gltf> /tmp/dog_flat.glb tris=1800 k=6 length=0.8 yaw=180`, then
  `scripts/models/dog.py /tmp/dog_flat.glb public/models/animals/dog.glb` cuts it into a body and four legs (pivots and the
  collar in the extras) and greys the coat; the legs swing in diagonal pairs at the walker's trot and each dog's coat
  takes its colour from the palette; a rigged or baked walker with a dog gets the model dog at heel (`drawLooseDog`).
  Walkers with a pram stay procedural figures.
- Halloween pumpkins (`src/copenhagen/seasons.js`, `pumpkinPools`): Daniel's three models in place of the procedural
  pumpkin, shared 45/35/20 across the doorsteps and café tables: A, "Halloween pumpkin" by monsieurmo (its grin and eyes
  painted on to glow); B, "Halloween pumpkin" by Nick Kotik, and C, "Halloween Pumpkin" by Charlie Tinley (both carved
  through and hollow: the inside walls glow as if a candle burned in them), all CC BY 4.0.
  `npm i --no-save meshoptimizer@0.22.0`, then `scripts/models/pumpkins.py public/models/props/pumpkins.glb A=<dir> B=<dir>
  C=<dir>` (each the unzipped Sketchfab folder) writes `<model><level>_<body|glow>` meshes with vertex colours sampled
  from the textures: level 0 (1,500-1,900 triangles) is meshoptimizer's attribute-aware simplification
  (`scripts/models/simplify.mjs`), so body and glow share their seam; level 1 (about 200) is a sphere shrink-wrapped onto
  the model by rays from its middle, the carving closed over and glowing. Within 40 m of the player the pumpkins are
  level 0, out to 260 m level 1: one instanced pool per model, level and part, refilled four times a second.
- Trees (`src/tree-species.js`, `src/ez-trees.js`): within 95 m of the player the broadleaf trees are Daniel's tree models
  (`public/models/trees/linden.glb`, "Realistic Tree": limes, maples, ash, chestnuts and the smaller street trees;
  `oak.glb`, "Tree GN" without its vines: oaks, elms, willows), one BatchedMesh per model and part, scaled per tree to the
  register's height and the family's crown width. Birches and conifers keep the procedural EZ-Tree crowns, as does every
  family when the models do not load (`?car=classic`; `?eztrees` keeps EZ-Tree for all, to compare). `spaceTrees`
  keeps trees at least 3.5 m apart (the register lists some twice, 1-2 m apart: Rådhuspladsen's cherry grove, 77 trees
  within 40 m, read as one wall; 29 stay, 4% fewer trees in all) and caps each crown at 1.8 times the distance to its nearest neighbour. Build: `python3 scripts/models/tree_build.py <scene.gltf> <out.glb>
  leaves=<leaf materials> bark=<bark materials> [drop=] keep= grow= twigs= bark_tris= bark_tex= leaf_tex=` (Blender):
  a share of the leaf cards kept and grown so the crown stays closed, twig pieces dropped and the bark decimated, the
  textures cut to 512 px (leaf materials packed into one atlas), the trunk base at the origin. linden: `leaves=normal_leaves
  bark=trunk keep=0.24 grow=1.42 twigs=6 bark_tris=1500 leaf_tex=256` (4.4k triangles); oak: `leaves=ClusterB,ClusterB2
  bark=BarkB drop=VinesB,PruneB,CortexB keep=0.5 grow=1.22 bark_tris=1800 leaf_tex=1024` (4.9k).
- Frederik V at Amalienborg (`statues/frederik-v.glb`): `scripts/models/frederik_v.py` colours alexabhisak's untextured CC BY
  upload by zone (green bronze rider, pale stone plinth, black railing), 12k triangles.
- `period-life.js`: 1760 crowds on squares, quays and gates, carts and animals; the quays' cargo uses Daniel's barrel and
  crate (`props/barrel.glb`, `crate.glb`), and the squares get his night watchman (half of them) and a spinner at her
  distaff (most), placed from each square's position so the rest keeps its layout. Pigs and hens are his too
  (`animals/pig.glb`, `hen.glb`, in place of the `scripts/blender/animals.py` ones, which would overwrite them; head along
  +X), and the market stalls his food stand (`props/market-stall.glb`, passed to `stalls.js` as `model`; the old stall
  with its coloured awnings is the fallback). `soundscape.js`: engine, tyres, bells, hooves,
  and generative Danish folk tunes (fiddle over accordion oom-pah-pah; a cittern in 1760) as background music (U).
- `big-map.js`: the full-screen map (M) with click-to-travel.
- `../gamepad.js`: a standard-mapping gamepad feeds the same `keys` set and `keys.tilt` as the keyboard and the touch
  controls (RT/LT, left stick, A handbrake or run); the other buttons act as their keys (`PAD_KEYS`; A, B and Start by
  context in `padTap`, main.js). Polled only once a pad has connected. While the pad is the last thing used,
  `body.gamepad` is set and hints show pad buttons: `data-pad` attributes in index.html, `keyLabel()` in generated text.
- `../prompts.js`: the basics as one-time toasts (drive, get out, talk, map and journal, era), each remembered in
  localStorage as `hint-<id>`; one at a time, never over a race, a conversation or a chase. The help dialog is the reference.

### Sharing (src/copenhagen/share.js)

Text and a link, no pictures. A race medal, a finished saga and a promotion put up a small result card (`#cph-share`,
game.js) with a Share button (`O` on a keyboard); it goes by itself after 16 s. The pause card ("Share the game") and
the phone menu ("Share") share the plain link. `navigator.share` where the browser has it, else the line and the link
are copied and a toast says so.

- Race: `Lakes Loop in 2:01.4 (gold) in Grand Tour Copenhagen. Can you beat it?` + `https://gtcopenhagen.com/?race=lakes-loop`.
  `?race=<id>` (ids in `RACES`, game.js) puts the player at that race's start; nothing starts by itself (a race is
  armed once you have driven 30 m off its beam). 1760 links also carry `?city=copenhagen-1760`.
- Saga: the link starts at the place nearest to whoever tells the saga (`?start=`). Promotion: the map only.

### The Marble Church (round 94)

Place file: docs/places/marmorkirken.md (written first). Code: src/copenhagen/marmorkirken.js,
tests/marmorkirken.test.mjs. Tool: gtc-tools/domeprofile.mjs (a round building's rings from the model).

The city model's part `kk-osm-way-25524833` has the church measured (8,536 triangles, 70 m): rotunda, drum, dome,
lantern, spire. Three things were wrong in what the game made of it:

- **The dome read as a stone drum with a green cap**: a part's steep faces are painted as walls, and the dome's lower
  third is steep. A copper-green skin is laid 22 cm outside the model's own rings (a lathe over the eleven rings from
  31.4 to 50.6 m, taken from the model and held by a test), with twelve ribs between the bays, twelve round windows in
  gilded rims on the bays, a gilded band at the dome's foot and at the lantern's, the lantern's little dome in gold,
  a ball and a plain cross on the spire. The first bay is on the church's axis (25.5 degrees), which is the way the
  temple front looks.
- **The drum had no glass.** The model's drum has twelve recessed bays 18.38 m from the middle and piers of 18.9 m
  between them (measured by rays, not by corners: the first panes stood at 17.82 m, inside the wall, and showed only
  their bars). Each bay gets an upright pane with a half round over it and pale bars, 7 cm before the bay's wall.
- **The front towards Amalienborg was a flat wall** with three of the game's narrow windows. The temple front is
  built before it: three steps, two corner piers, four columns with bases and capitals, entablature, cornice, a
  pediment under a copper roof as high as the model's gable, three doors on the wall behind. The steps are a raised
  deck (`churchDecks`): each 14 cm, so the floor is stepped onto from the street; columns, piers and the wall are the
  deck's bars. For what is on the street the steps from the second tread in are one solid: a car's nose stops there.
  house-colours.json gives the church `windows:false`.

About 7,200 triangles. Asked of the dev build (r117/church-solids.json): a car's box 5.6 m before the wall meets
the solid; the place beside the steps is free. **Not walked in the game**: whether a walker climbs the steps and
passes between the columns is for a helper.

Not right: the real front has a gilded inscription and figures on the roof's edge, the dome has gilded garlands and
smaller ornaments, the lantern has columns, the rotunda's lower wall has niches and pilasters, balustrades with
figures stand on the rotunda and the drum, bronze figures stand round the church: none built. The columns are plain
shafts with a flared capital, not Corinthian. The front stands before the model's wall, so the church is 3.4 m longer
towards Frederiksgade than it is. The doors are flat dark panels.

### Tivoli's main entrance (round 93)

Place file: docs/places/tivoli.md (written first). Code: src/copenhagen/tivoli.js, tests/tivoli.test.mjs.

The front on Vesterbrogade is wing, low link, gatehouse, low link, wing. The mapped outline `osm-way-28463477` has it
so (the gate's piece 7.8 m, a 4.6 m middle between two piers); the city model's part `kk-osm-way-28463477` had the
gatehouse as a shut block with a gable, pale sand brick, red roofs, and nobody could walk in.

- **The model's block is cut away** with a box cut (`gateCut`, `openGate`; arcade-cut.js `box:true`: everything of the
  part inside the box goes, nothing is put in), appended after the shops' step in main-parts.js like the chapel's
  porch. The model's two brick shoulders beside the block stay: they read as the gate's brick flanks.
- **The gatehouse** (`createTivoliGate`): two piers with a brick field, four columns on plinths before them, the arch
  as one extruded block whose cut-out half round is the vault, an archivolt and keystone, entablature and cornice
  with ball lamps, an attic, a curved front with a plain boss, a ribbed dome, a flagpole with the Danish flag, 54
  bulbs as plain dots. About 5,500 triangles with the links' dressings and the poster columns. No lettering, no
  statues, no posters: looked at on photographs only.
- **The way in is walked.** `splitGateOutline` (main-parts.js, the same step) clips the mapped ring at the arch: the
  house keeps the half south-west of the opening, the half north-east becomes a house of its own (`<id>-ne`). The
  house has no entry in collision-trim.json, so nothing puts the whole outline back after the boot. Three ticket posts
  stand across the way (solids): gaps of 0.9 to 1.0 m, feet pass, a car (1.96 m) does not. Asked of the dev build
  (r116/gate-solids.json): no outline at seven points along the way from 3 m before the arch to 7.5 m behind it; a
  walker's box free between the posts and held on one; a car's box held by a post everywhere inside; piers and links
  held by the two halves; column plinths and poster columns solid.
- **The links** get a way in between two columns (a dark recess with three ticket gates and two dark screens, shut), a
  lintel and a stone band on the parapet. **Two poster columns** with canopy, bulbs and a bowl of flowers stand before
  the forecourt (solid).
- **Colours** (house-colours.json): the entrance in brick red with ochre surrounds, round-arched windows on both
  floors, slate-grey roofs; Industriens Hus (`osm-way-25658852`) as a glass house, bands of glass in pale frames.
- **The job's point** "Tivoli main gate" (copenhagen/data.js) is on the forecourt now; it was 95 m east, inside the
  garden behind Industriens Hus.
- **The pause card**: `start()` sets `paused=false` and left `#pause-overlay` shown when called while paused (the
  59th helper saw the card over the running game). A click listener of its own on `#start-btn`, after start's, hides
  it.

Not right: the real gate carries a name in letters, figures in niches and a patterned dome (none built); the wings'
shop windows are the game's arched windows, not the real large arches with bulbs; the forecourt's red tiles with
their dark pattern are plain paving; the model's row of barrel roofs north-east of the entrance is red where the real
conservatories are white-framed glass; Industriens Hus reads as a blue-grey house with rows of windows, not as a glass
house, and has no diamond grid; the north-east wing's street front is in several planes in the model and its windows
show only as pieces of their surrounds; three piers of another part (`kk--650-608`) before that front were pale grey
and are stone now; the garden behind the gate is as it was. Seen on the way and not looked into: one face of the
tall hotel across Bernstorffsgade is black with white dots by day.

### A trunk beside a lane leaves a passing car half a metre; lanterns on Slotspladsen (round 92)

**The trunk rule (src/tree-trunks.js `TRUNK_ROOM`, `setRoom`).** The 58th helper's robot stood two minutes in Peder
Skrams Gade: "could not pass at 815,239", no vehicle near. A lime stands there on the tip of a kerb build-out at
(815.5, 241.59), trunk radius 0.2 m, 1.45 m from the lane's line: a car on the line had 27 cm between its side and the
trunk, and the robot steers a lane to a few decimetres. The trunk rule kept a trunk 1.05 m (a car's half width and
7 cm) from a lane's line and no more; 145 of the city's 45,088 solid trunks left a car less than 30 cm (7 under 7 cm,
65 under 17 cm, 73 under 30 cm). Parked cars have kept 30 cm since parked-lanes.mjs.

Now a trunk that stays beside a lane is moved away from the nearest point of a lane's line until a car on the line has
`room` (0.5 m) beside it, by `most` (0.5 m) at the most; not into a house, not off the pavement it stood on, not
towards another lane (a tree between two lanes stays), not up to a cycle track's line where the street's edge has one
(`bikeLine`); where the whole way is not free, 70% or 40% of it. The tree is drawn where its trunk is solid. Counted
on the pack (gtc-tools/trunklanes.mjs): 294 trunks moved (16 of them by 0.4 m or more), 8 could not; after it no trunk
leaves a car under 30 cm (31 leave 30 to 42 cm). The lime: to (815.3, 241.67), 1.68 m from the line. Asked of the dev
build: the solid is at the new place, and a car's box on the lane's line and one 0.45 m towards the tree pass it from
z 232 to 250 with no overlap. `createTreeTrunks(...)` alone still builds without the rule (the older tests); main.js
calls `treeTrunks.setRoom()` in a statement of its own, scripts/tree-beds.mjs the same, so the beds are made for the
trees as drawn: tree-beds.json written again, 658 beds (642 before: trees that had no room for a bed beside a lane now
have it; 29 of the moved trees have a bed).

Not right: five trees at the map's edge that stood on the last decimetres of the carriageway beside a cycle track now
stand 0.1 to 0.5 m onto the track (those tracks have no line in the data to keep off). The robot's other three jams
of that run (the junction at (650,264), Holbergsgade, Nyhavn's head) were standing files of traffic with the 26 and 23
buses; pictures from above of all three show nothing standing in a lane. Not found, nothing changed there.

**The lanterns (src/copenhagen/christiansborg-fronts.js `SQUARE_LAMPS`, `createSquareLanterns`).** The lighting
register's sixteen masts on Christiansborg Slotsplads, twelve of them in a row before the palace's front, were the
game's plain graphite mast. Each keeps that mast and its light, and gets what the photograph of Aug 2016 shows of the
real ones: a stone foot 1.25 m high with a band (solid, 60 cm), an iron sleeve over the mast's foot, and round the
mast's lit head a lantern's frame under a green copper roof with a small top. A mesh of its own, about 6,600 triangles.
Not right: the real lanterns are lower than the 5.6 m mast, their feet and heads are richer than these, and the eight
tall street lamps that street-level photo detections put on the square still stand there.

### Three things a helper saw (round 91)

The 57th helper's open points on ship 257, each checked before it was touched.

- **Amalienborg's chains hold a walker** (src/copenhagen/amalienborg.js): only the sixteen posts were solid, 3.4 m
  apart, and a walker went through the chains to the statue's fence. Each chain is a solid 12 cm thick between its
  two posts (`CHAIN_SOLID`, kind `chain`). tests/amalienborg.test.mjs steps a walker across the ring at 32 places.
- **No lit pane over a room's open doorway** (src/copenhagen/shops.js): every shop front draws a lit pane from the
  door's head (2.3 m) to the glass head (2.6 m). Over a shut door that is a fanlight; over the open doorway of a
  shop with a room it hung in the opening as a flat cream panel, and from the walking camera it hid the heads in
  the room. It is left out where the shop has a room, and the room's own front wall over the door begins at the
  glass head. The first guess (that wall alone) was wrong: the picture after it still had the panel.
- **A plinth under the dark modern house on Østergade** (src/copenhagen/ostergade.js, a new small module): the
  mapped outline of a house and the model's wall do not agree everywhere; the paving ends at the mapped line, so
  where the wall stands back, bare pale ground shows. Against a pale wall nobody sees it. Under this dark, faceted
  front it was a pale ragged line: a plinth 24 cm high in the wall's colour stands on the line, either side of the
  shop, to where the house ends. The same bare ground lies before the brown house next door (0.9 m) and elsewhere
  in the city: a rule for all houses would be to draw the ground under a house in its neighbours' paving.

### Christiansborg's two entrances (round 90)

`src/copenhagen/christiansborg-fronts.js`, docs/places/christiansborg.md "Round 90". The city's model has the palace
chapel's temple front and the palace's gateway as solid blocks; the game drew them as boxes with windows.

- **The chapel's temple front** (`PORTICO`). The model's block (13.4 m wide, 4.1 m deep) is cut open under 9.5 m the
  way a covered walk is: `porticoCut()` gives an entry for the part's `arcades` (arcade-cut.js: the front and, with
  `ends`, both sides go; a ceiling and the wall set back are put in), `openPortico` adds it to the part **after** the
  shops' step in main-parts.js (that step sets every part's covered walks anew), and `notchArcades` takes the same
  shape out of the chapel's mapped outline. Built on it: a porch floor 1 m up with six steps, four columns with
  scroll capitals, an entablature and pediment standing 15 cm off the block (the model's gable is lopsided: eaves at
  12.1 and 10.2), the door, a half-round window and two niches on the wall behind, the moulded band and top cornice
  across the front, two lanterns.
- **A place's notch must go through `setPlaceNotches`** (main-parts.js). The mapped outlines are replaced some seconds
  after the boot by the trimmed ones (`collision-trim.json`, main.js), and that step cuts out again only what
  `data.arcades` and `roomNotches(data.shops)` give. Ship 258 notched the porch at the boot only: in the game it was
  solid again and the walker stood held on the top step (the 58th helper). `roomNotches` now returns the places'
  notches with the rooms'. Test a notch on the outline `collision-trim.json` has for the house, not on city.pack's.
- **A deck stops a car by its middle**, 2.3 m after its nose: the car drove up onto the steps. The porch and its
  upper steps are one solid for what is on the street (`steps.car`: all but the two lowest treads); one who is up
  on the deck is over the street's solids.
- **The porch is a raised deck** (`porchDecks`, terrain.js `addRaisedDecks`): `heightAt` is the floor or the step under
  a point; the lowest step is under 45 cm, so a walker steps on there and nowhere else; a car meets it as a kerb. One
  who is up on a deck is over the street's solids, so the columns hold him out through the deck's own `bars`.
- **A stretch without windows.** house-colours.json: a stretch with `"windows": false` builds no front on its walls
  (main-parts.js `seenColours` -> `blank` on the stretch; facade-data.js `stretchFacade`; building-detail.js skips
  it). The chapel's whole front is one (line along the wall, `depth` 4.6 to take the temple front in); the palace's
  block under the balcony is another (line 1.6 m before the wall, `depth` 0.75: the wall behind keeps its windows).
  Beyond 140 m the far shell still paints its rows of windows there.
- **The gateway** (`GATEWAY`, a frame along the palace's wall: `s` along it, `out` before it, read off the model's
  walls with gtc-tools/wallfeet.mjs): the middle bay faced plain with a round arch, red-brown doors and a grille; two
  columns on plinths before each pier under a beam; the balcony's slab, balustrade and six urns; the middle window
  between two dark columns under a curved hood; a small door and a window in the bay either side; five first-floor
  windows over the balcony (the game builds none on a wall that begins at the block's top).
- The palace's `front.groundStorey` is 7.6, the block's height: the rough dark floor reaches the balcony.
- gtc-tools: `cutpart.mjs <part>` builds a part in node with its covered walks cut; `roofpts.mjs` lists a part's roof
  triangles in a box (how the gable was read).
- Not built: the lamps on the square, the statue's plinth and which way it looks, the palace's cellar windows and
  the carved hoods over its first floor, anything carved on the pediment or the hood (a plain boss stands for the
  shield).

### Østergade's east end (round 89)

Østergade's last 60 m before Kongens Nytorv, house by house (docs/places/ostergade.md, round 89). Data only, but for
one rule in `src/main-parts.js`:

- **house-colours.json**: six parts get the colours seen (the white house with the fashion shop, the narrow modern
  house in dark blue glass with `ground: glass`, the narrow dark house, the two white houses to the square, the south
  corner house); the south row's part `kk-osm-way-132682013` gets two more `stretches` (the sandstone house and the
  stone-clad house, each with its own windows through `front`); `kk-486-22` gets one stretch for the two slivers of
  it that stand in the sandstone house's front.
- **Shops** (scripts/shops.mjs): SALONEN, SILKEVEJEN, TIDEN on the north side, TASKEN and SADELMAGEREN (two fronts)
  on the south. A north-side front is written east to west: the outward side is on the left of `from`→`to`.
- **A piece that was looked at keeps what was seen.** `annexes.json` paints a small piece in the colours of the house
  it stands against. It did so after the seen colours were read, so a narrow house listed as a piece of its big
  neighbour lost its own entry (four entries in all). The annex step now skips the wall, or the roof, that
  house-colours.json holds for the piece itself.
- **Whose wall is that strip?** A row can hold walls of a second model part a hand's width before the first: they keep
  their own colour and show as strips down a front. `gtc-tools/whoswall.mjs x0 z0 x1 z1` lists every part with a wall
  in a box; `wallruns.mjs <part> x0 z0 x1 z1` joins one part's walls into runs; `stretchcheck.mjs` says which stretch
  each wall triangle falls to. Give the second part a stretch along the same line.
- A stretch must reach the end pier of its house: a pier that is higher than the wall beside it is a wall run of its
  own, and one past the line's end keeps the part's colour.
- Not built: the modern house's curve and glazing (its model front is narrow facets), the narrow house's balconies and
  the watchmaker's clock, the sandstone house's granite front over its full width, the houses from x 492 to 505 on the
  south side.

### Analytics (src/track.js)

Off by default. `track(event, props)` reads one setting, `<meta name="analytics" content="…">` in `index.html`:

| content | what happens |
| --- | --- |
| `none` | Nothing. No network calls. |
| `goatcounter https://CODE.goatcounter.com/count` | GoatCounter's count endpoint. A page view per load (the path keeps `?city=`), each event as `name/value/value` (GoatCounter has no properties). |
| `plausible gtcopenhagen.com` | Plausible's events API (`https://plausible.io/api/event`; a third word sets another API URL for a self-hosted one). Values go as custom properties. |

To switch it on: make the site at the provider, put its line in the meta tag, deploy. Both work from a static page:
no Worker, no script tag from the provider.

Privacy: no cookies, no ids kept in the browser, nothing the player typed, no position. Sent are the event name, the
values below and, on the page view, the referrer. Do Not Track and Global Privacy Control turn it off, as do localhost
and `?cinematic`. A failed call is dropped without a word. Either provider sees the visitor's IP address and user
agent, as any server does; both say they do not store them.

| event | values | where |
| --- | --- | --- |
| `pageview` | `city`, `era` (today / 1760), `device` (phone / desktop) | main.js, once the map is known |
| `ready` | `seconds` to the start button: under 5 s, 5-10 s, 10-20 s, 20-40 s, 40-80 s, over 80 s | main.js |
| `start` | `lang` (en / da) | main.js `start()` |
| `job_pickup` | | game.js, the first pick-up after each page load |
| `job_delivered` | `index` (the job's number in the list) | game.js |
| `saga_start`, `saga_finish` | `id` | game.js |
| `race_finish` | `id`, `medal` (gold / silver / bronze / none) | game.js |
| `era_switch` | `to` (today / 1760) | main.js `eraJump()` |
| `share` | `what` (race / saga / rank / game), `how` (shared / copied / failed) | game.js, main.js |
| `busted` | | main.js `setBusted()` |

A new event: call `track()` and add it to this table.

### Language: English and Danish (src/i18n.js, src/i18n-da.js)

The code and `index.html` are English. With Danish chosen, the page's text is translated where it is shown: one
`MutationObserver` (i18n.js) looks every text the game puts on the page up in one dictionary, `src/i18n-da.js`
(English: Danish), and writes the Danish in its place. A text with no entry stays English. English players load
neither the dictionary (its own file, about 40 kB, 16 kB gzipped) nor the observer.

- Which language: `?lang=da` or `?lang=en`, else the choice saved by the EN / DA switch (`localStorage` `cph-lang`),
  else Danish for a Danish browser (`navigator.language` starts with `da`), else English. Copenhagen and 1760 only.
- The switch is on the start card (top right) and at the foot of the pause card. It saves the choice and loads the
  page again.
- **A new or reworded string:** write it in English in the code as before, then add `'English': 'Dansk'` to
  `src/i18n-da.js`. `tests/i18n.test.mjs` fails when a key is no longer in the English source, so a reworded
  string is found there. Keep the Danish short and plain; place names stay as they are.
- Keys follow the text as the page gets it:
  - `'Car recovered.'`: a whole text. Parts joined with ` · ` are looked up one by one, and so are two sentences
    with no entry of their own.
  - `'Promoted: {}'`, `'{n} cans'`, `'Press {k}'`: `{}` is anything (a name, looked up in turn), `{n}` a number,
    `{k}` a key's name. The Danish side says `{1}`, `{2}`. Numbers come out the Danish way (1.500 kr, 1,2 km).
  - `'Deliver to <1> in {n} s'`: `<1>`, `<2>` stand for the elements inside a sentence (`<b>`, `<kbd>`); they are
    kept and put where the Danish has them.
- To see what is still English: open `?lang=da`, play, and run `__i18nMissed()` in the console.
- 21 Dec 2026: a player's Danish trip summary had 9 of 14 lines in English. Houses, roadside obstacles and buses had no entry, and no line with a count was looked up (`Hit a pedestrian × 3`). The count rule `'{} × {n}'` is the dictionary's first entry on purpose: templates are tried in order, and `'Rammed a police {}'` would otherwise take `car × 2` for the thing that was hit. tests/i18n.test.mjs lists every offence line finale.js can write.
- Code that reads text back from the page must use `english(el)` (i18n.js), not `textContent`: main.js does for the
  1760 help rows and the phone's card tabs. `aria-label`s are not translated (the code reads some back).
- `t('English')` gives the Danish for text that never reaches the page as text (the shared line, share.js).
- Still English: the sagas' stories and lore cards, what the characters and passers-by say (their voices are English
  too), the morning paper, text drawn on a canvas (the big map's "click to travel here", the treasure map's
  "Part 1 of 3"), the sources list, error pages and screen-reader labels.

### Trailer footage (src/cinematic.js, src/cine-drive.js)

`?cinematic` runs the trailer shots by themselves with the interface hidden and no music. Most shots follow the
player's car (the coach in 1760), which drives itself along the road graph towards a target with a tracking camera
(chase, bumper, front, side, wheel, helicopter, from above, pass-by). The same routes run in both eras, so the two
recordings cut together mid-drive. The screen goes black between shots while the next place loads.
- Record on a machine with a real GPU: open `?cinematic` (and `?city=copenhagen-1760&cinematic`) full screen and record
  the screen until it stays black. `?shots=Nyhavn,Bredgade` (name prefixes or indices) runs only those shots;
  `?dur=2.4` shortens every shot.
- `?fixed=30` steps each shot frame by frame for a capture script (`window.__cineFrame()`, the dev server's
  `window.__renderer`) at full quality; without a GPU (SwiftShader) that costs 10–18 s a frame. `__cineFrame(n, false)`
  steps without drawing (checks), `__cine.hold(i, u)` parks on shot i at fraction u (contact sheets).
- The self-driving car keeps behind whatever is on its route ahead (traffic, buses, a coach crossing at a junction,
  parked rides, people within 7 m): `cineObstacles()` in main.js, `blocked()` in cine-drive.js. Buses and trams do not
  push it (`car.cinematic`), and the body does not rumble on setts.
- The camera never goes into a house: `clearEye()` walks from the subject out to the planned eye and stops short of the
  first wall in the way, with a metre of air around the lens (`solid()`: footprint and height of the mapped buildings).
- Nor into a sign, lamp post or tree trunk: `near()` in main.js (world.objects, indexed between shots) keeps the lens
  0.9 m from them, a side/wheel/pass camera picks the side of the car with fewer of them within 2 m over the whole shot
  (`pickSide`), and the pass camera stands where none is within 2 m. A chase camera still swings across the inside of
  a sharp corner (a camera on the car's path behind it was tried: it ended up beside the car, looking at its flank), so
  the drive shots avoid sharp turns. The car's own heading is the road's over 2.5 m either side of it and a lane-offset
  change is eased over 14 m, so it never snaps at a junction.
- Order in the frame: the trailer moves the car before the car model and the camera are placed for the frame. Placed
  after, the model trailed the camera by a frame and shook whenever frame times varied (Daniel's first recording).
- Shots can set the sky (`sky:'night'`), switch today's seasonal decorations mid-run (`season:'halloween'|'christmas'`,
  Christmas comes last so the snow stays), follow a character live (`orbit.follow:'hca'|'nisse'`), or show part of the
  interface: `hud:'radio'` (the now-playing card tuning through the stations) and `hud:'quest'` (a saga starting: banner,
  red beam and route; game.js `trailer` shows it without touching the save).

### Rigged people (src/skinned-people.js)

The ten walkers nearest the camera within 45 m (five within 30 m on phones) and the player on foot are low-poly characters by Quaternius (CC0),
one skinned mesh each with the material colours in its vertex colours. The walkers beyond them, out to 140 m (70 m on
phones), are the same characters baked (`createBakedCrowd`): each model's Walk clip is sampled at 12 frames (plus one
Idle frame) into absolute morph targets, and one InstancedMesh per model blends the two frames either side of each
walker's phase through a per-instance morph texture, so a crowd of 80 costs a dozen draw calls and no skinning. The
models bake one at a time after load (30 ms apart), so the first frames are not held up. Anyone with a pose (phone,
chat, bike) of their own, a suitcase, a pram or running beyond the rigged range stays the procedural instanced figure
(person-model.js), as does everyone beyond the baked range. Riding, falling and carrying, the player is the procedural
figure too. `?procedural` turns the rigged and baked ones off.

A walker who was a character stays that character through what happens to it (`ownPose`; Daniel, 25 Dec: "they turn
into this roblox blocky character, can they keep their skin?"). A reaction's pose (flinch, wave, the phone that films
a crash, bending to help) is not the walker's own pose: the rigged figure plays its Wave clip for the wave and
HitRecieve for the flinch, and stands or walks otherwise; in the baked crowd it stands. Knocked by a car, the rigged
figure is placed where the knock has it (`placeKnocked`, the transform the procedural figure gets in impact-pose.js):
staggering, thrown, lying, getting up and walking back. The knocked and the reacting take the rigged figures before
nearer walkers do, so they do not change for want of a free one. Someone you talk to stays what they were
(`talkAsModel`). Tests: tests/skinned-people.test.mjs.
- The other crowds are the characters as well: the cyclists (cyclists.js, set `ride`: 8 frames round the crank, two
  blended at each rider's crank angle, out to 140 m) and every crowd made by `createInstancedPeople` (market-life.js:
  the café guests, seated, set `sit`; the squares, the market, the game's people and the 1760 crowd, walking or
  standing, set `walk`; out to 90 m, 45 m on phones). The fallen, the far and the tiny keep the procedural figure.
- The seated and cycling poses (src/people-poses.js) are made from each model's Idle pose by turning bones in world
  space, so one description serves both rigs: hips onto the saddle or chair, a lean in the back, two-bone IK for the
  legs (the pedals round the crank, or the feet under the table) and the arms (the bike's swept-back grips, or the
  table top). `node scripts/people/pose-preview.mjs <name> <out.json>` writes the posed vertices for a software render;
  tests/baked-people.test.mjs checks the feet stay on the pedals all the way round, for both rigs.
- The player rides as the rigged character too: on the bike, the ladcykel and the e-scooter, the Idle pose is put back
  each frame and posed on the ride's own anchors (player-ride-models.js; `rideSpec`, `standSpec`), the feet going round
  on the drawn pedals. The bike's cranks now turn forward (the top pedal moving ahead, as the wheels' tops do), and the
  procedural rider's feet with them.
- Far versions: each baked model also gets a version with about a third of its triangles (meshoptimizer's `simplify`,
  which keeps the vertices it uses, so the frames and colours are shared), drawn for the baked people beyond 32 m.
- Files: `public/models/people/<name>.glb.gz` (gzipped GLB, unzipped in the browser: Cloudflare serves .glb uncompressed).
  Today uses twelve characters (with Daniel's cool-man, pmariano and a woman in a party dress); 1760 his Victorian woman, the merchant's wife and
  `W_Medieval` for the women, his costumes for the men in town and the ship boy and six sailors (below); the player is
  `M_Casual_Hoodie` today and `R_Coat_Blue` in 1760 (main.js, where the street life is created).
- Two rigs: the men (M_*) and the women (W_*) share bone names, but the women's bones are turned differently, so each
  has its own copy of the 9 clips (Walk, Run, Idle, Idle_Neutral, Wave, Interact, Punch_Right, HitRecieve, Death):
  `anims.glb.gz` for M_*, `anims_w.glb.gz` for W_* (retargeted, feet planted). Clips play in place (Root never moves).
- R_* (Daniel's models): `R_CoolMan` today (cool-man.zip, a Ready Player Me avatar on a Mixamo skeleton) and in 1760
  `R_Coat_Red`, `R_Domostroj` (his 18th-century costumes, Man's #1 and #3, dressed on the cool-man's skeleton: the
  avatar's head and hands with powdered hair and a tricorne, the costume's skin weights from the nearest avatar vertex with
  the arms first lowered to the costume's pose, inner clothes taking the weights of the coat over them so they do not poke
  through). Clips: the Quaternius set retargeted onto that skeleton (`anims_r.glb.gz`: world rotation deltas from the
  Quaternius bind applied to the avatar's bind turned into the same T-pose; the spine keeps the avatar's own rest).
  Build: `python3 scripts/people/rpm_build.py scripts/people <dhana.gltf> <anims.glb unzipped> <out>` (R_CoolMan + anims_r),
  then `costume_build.py scripts/people <dhana.gltf> <costume .glb (FBX2glTF) or scene.usdc> <textures dir> <R_name> <out>
  [collar=1.30 neckz=-0.065 for the red coat] [coat= vest= drawers= hose= shoes= cravat=#hex] [hat=top] [hair=keep]
  [detail=2.5]`, gzip -9 -n into public/models/people. `R_Coat_Blue` (the 1760 player), `R_Coat_Brown`, `R_Coat_Green` are
  the red coat recoloured (blue with a buff waistcoat: `coat=#26365e vest=#cdbf98`; brown: `coat=#5b4330 vest=#8a7a5c
  drawers=#4a3a2c`; green: `coat=#33473a vest=#d8d0bc`). `R_HCA` is H.C. Andersen at Nyhavn (main.js draws him rigged in
  place of his generic figure): the red coat in black with dark trousers, a white cravat, a top hat and his own hair
  (`coat=#17181f vest=#3b3430 drawers=#1b1b21 hose=#1b1b21 shoes=#141414 cravat=#ece9e2 hat=top hair=keep detail=2.5`). Another Ready Player Me
  avatar (same skeleton) can go through rpm_build.py the same way. Mix: `TODAY_MIX` / `PERIOD_MIX` in main.js.
  `R_Mysli` (Man's #4) is built from Moskvin's CC BY "Textiles: Man's costume #4" (the earlier upload is CC BY-NC-ND):
  `costume_build.py scripts/people <dhana.gltf> <its scene.gltf> <its textures> R_Mysli <out> parts=Farn_shoe,Man_hose,blouse,coat,trousers`. Ready Player Me avatars (the cool-man, pmariano)
  come with Ready Player Me's terms, which allow non-commercial use: fine while the game is free.
- Figures without a skeleton of their own (a scan or sculpt in one pose) go onto the Quaternius rigs with
  `scripts/people/figure_build.py <template M_/W_ .glb, gunzipped> <figure> <out.glb> name=M_X [arm=deg] [hips=f] [crop=x0:x1]`:
  the figure is stretched onto the template's heights and arm span, the template's arms lowered to the figure's (`arm`,
  degrees below horizontal) and its skin weights copied from the nearest template vertex facing the same way, then the
  figure is turned back into the template's T-pose by inverse skinning. Colours: the texture per triangle, k flat colours
  in the vertex colours. It keeps the template's skeleton, so the M_/W_ clips play on it unchanged. Built this way:
  `W_Victorian` (template W_Medieval, arm=72), `W_Merchant` (the merchant's wife, W_Medieval, arm=80), `M_Shipboy` (the
  Royal Navy ship boy, M_Suit, T-pose, `skip=Gun_low,Sword_`), `M_Sailor1`–`6` (the pirate crew, M_Suit, one `crop` per
  figure, arm 66–85, `hips=0.5`) for 1760, and `M_Pmariano` (M_Casual_2, arm=67) today (`W_Dress`, built the same way, was taken out in 2026-11: a bikini top and a short skirt on the street). Check a build by posing it with
  a clip before shipping it (hands, hips): a wrong arm angle bends the arms, a wrong hip height the legs.
- Static models (ships, props, standing figures) go through `scripts/models/flatten_model.py <in> <out.glb> [tris=]
  [k=] [length=|height=|scale=] [yaw=] [base=] [thin=] [minpart=] [tex=|matex=|colors=] [predecimate=]`: texture
  colours per triangle, k flat colours, simplified, one mesh per colour for `loadColouredModel(s)` (it keeps position and
  normal only, so every vertex needs a normal). Shared reader: `scripts/models/model_io.py` (Blender as a Python module,
  `pip install bpy`). Sketchfab "source" downloads carry no licence file: check the model's page before using it (the
  repo is public: CC0 or CC BY only), and credit it in the era's `attribution` in `public/cities/index.json`.
- Rebuild from the Quaternius sources (the grand-theft-ladcykel assets: M_*.glb, W_*.glb, anims_h.glb):
  `python3 scripts/people/ppl_build.py scripts/people <assets> <out>` (numpy only), check with `ppl_verify.py`, then
  `gzip -9 -n` each output into public/models/people. The rest pose is rebuilt as the true T-pose (the sources store an
  animation frame), Root on the ground between the feet, facing +Z; hand-held weapons go to `<out>/props` (not used).

## Performance knobs

- `?quality=low` (or `?quality=1..3`) starts with the quality governor's steps applied: AO off, then bloom off
  and a 1024 shadow map, then no MSAA. On weak GPUs the governor (src/quality-governor.js) takes the same steps
  by itself once the lowest render scale (.75) is still too slow.
- The governor's steps, in order: AO, bloom and the 1024 shadow map, MSAA, the LOD bands with the far skyline
  hidden, the sun's shadows (phones start past these five, and at x1.25), then detailed fronts and tiles only close
  by, then the small and far things nearer still (the seventh, see "2026-12-15, late" below). Taken mid-game the shadow step keeps the light's shadow slot (the map is left undrawn, intensity 0):
  `sun.castShadow=false` made three compile every lit program again in one frame. Taken before a shadow map exists it
  must be `castShadow=false`: a shadow-casting light without a map leaves every lit mesh undrawn, with no error on the
  page (2026-12-15; the ship script's boots now ask `gl.getError()` and include `?quality=low`). A CPU-bound phone
  takes the last three too. A phone remembers for a week how far it had to step (`localStorage quality-level`) and
  starts there. A step takes 4.5 s on a phone, 7 s elsewhere. `?quality=` overrides all of it.
- A phone that is stepped down a frame rate gives something up so that the next try at the rate above can hold: the
  resolution to its lowest (not when the processor is the limit: fewer pixels would only blur the picture), then
  the governor's next step, and the rate above is tried again 15 s later. (Held at the lower rate the frame looks
  fast enough to the resolution and the governor: Daniel's phone (Android, Brave) sat at 30 with full phone
  quality and went back and forth between 30 and 60.)
- Phones, and anyone past the skyline step: the camera's far plane sits 40 m past the fog's end (everything beyond
  is the fog's colour; 40-60 of a frame's 300 draw calls were lawns, quays, lane dashes and rails out to 1.5 km).
- The frame pacer (src/frame-pacer.js, phones only) draws on every n-th screen refresh, the smallest n the game
  keeps up with: 60 or 30 fps on a 60 Hz screen; 120, 60, 40 or 30 on a 120 Hz one; 90, 45 or 30 at 90 Hz. A frame
  that is late for its slot is shown a whole refresh later, so a game a little too slow for 60 mixes frame lengths
  (17, 25 and 33 ms at 120 Hz), which reads as stutter at any average. Daniel's phone has a 120 Hz screen: it
  read "63 FPS, 15.9 ms (worst 17)" with frames of 8 and 17 ms mixed, and after the first fix (an even 60 when it is
  held) "58 FPS, 17.2 ms (worst 25)" and "43 FPS, 23.1 ms (worst 33)" on heavier streets, the same thing one step
  down. It steps down when more than a quarter of the last 3 s of frames missed their slot where the step halves
  the rate, more than a twentieth where it does not (60 to 40, 40 to 30), tries the rate above after 15 s and
  doubles that wait (to 2 min) each time the trial fails. Late frames are counted, and a frame three refreshes
  over or more is left out as a one-off (see 2026-12-16 below). The screen's rate is read from the intervals between
  callbacks (not multiples of 16.7 ms on a faster screen); callback times that jitter by more than a millisecond
  are taken for a 60 Hz screen. `?fps` shows the rate held ("40 cap") and "cpu": the game's own milliseconds per
  frame, and "gpu": the graphics chip's milliseconds for it where the browser gives them
  (EXT_disjoint_timer_query_webgl2, src/fps-meter.js). `?fps60` turns the pacer off. Fast desktop screens get no
  pacing: nothing was measured there.
- Shaders are compiled ahead for the target the scene is drawn into (`compileWhenReady(..., renderTarget)`,
  src/render-stability.js; main.js passes the post pipeline's scene target). three keys a program on the bound
  target (linear and untoned for a render target, sRGB and tone-mapped for the screen): compiled with the screen
  bound, as it was until 2026-12-15, the warm-up, the tile compiles and the camera-fade variants all made programs
  that were never used, and the real one was linked in the frame that first drew the object (six in the first 25 s
  of a phone drive, none now; 139 programs at "ready", now 86). Character models that arrive after the start are
  compiled before they take anyone (`setShaderWarmer`, src/skinned-people.js). To check: count the programs whose
  first `useProgram` falls in the frame of their `linkProgram`.
- src/instance-upload.js (`flagInstances`, `flagRange`): pooled instance buffers send only the instances in use.
  Flagged without a range three sends the whole pool, and so does an empty range (WebGL2 reads a length of 0 as
  "to the end"): the parked cars' ten batches (0.84 MB each), the furniture pools and the signal lenses went up
  whole every half second of driving, about 13 MB a time, and every empty person and tram batch every frame. A
  phone frame handed the GPU 0.5-1 MB in ~100 buffer calls; now ~0.27 MB in ~60, nearly all of it the people.
  New pooled batches should use it. The snow falls in its vertex shader (it was 2,500 positions rewritten and sent
  a frame), and a baked-people batch that wrote what it wrote last frame (seated guests) sends nothing.
- Phones drop a building tile 700 m away (1000 m elsewhere), load street surfaces to 520 m before a start and
  stream them to 600 m (900 and 1000 m), and with the camera at street level do not draw what lies flat on the
  ground more than 400 m off (`trimGround` in main.js: surfaces from 450 m, lawns, lane dashes, rails, kerbstones,
  quay walls and their shade). From four metres up that ground is five rows of a phone's pixels; it was a third of
  the 1,900 objects walked a frame and 70 of 270 draws at Bredgade (1.53 M triangles in 267 draws -> 1.24 M in 192
  with the next point).
- The phone bands for detailed tiles and fronts (110 m and 95 m) were assigned after the governor's starting steps
  had run and undid the last step's (75 m and 60 m) on every phone that starts past it; they are a minimum now.
  At that step a phone also draws nobody past 130 m (`PEOPLE_RANGE`, person-model.js). Without the detailed fronts
  altogether the same frame is 0.98 M triangles in 174 draws, but the houses are plain boxes beside the car: tried
  and not kept.
- Memory is the open problem (2026-12-15, phone profile at Nyhavn): ~590 MB of vertex data on the GPU ten seconds
  after the start, 246 MB of it building tiles. The detailed fronts are 181 MB for the six tiles within 75 m
  (4.1 million vertices at 44 bytes: every attribute is a Float32, colours and normals included), of which ten of
  56 batches are drawn at phone settings; they stay until the tile is dropped, so the total grows along a drive.
  Next: bytes for colours and normals, and letting go of a tile's detail once it is well behind.
- The test drives' "graphics lost" after 20-30 s is this sandbox, not memory: every buffer update is a memory
  mapping in the software GPU's process, and it dies at the kernel's 65,530 (`vm.max_map_count`; watch
  `wc -l /proc/<gpu pid>/maps`). `sysctl -w vm.max_map_count=1048576` before a test drive. Runs cut short by it
  give a benchmark a few hundred frames instead of two thousand.
- src/still-matrices.js replaces three's per-frame matrix walk: an object whose position, rotation, scale and parent
  are unchanged keeps its matrices, and `still(root)` families (street furniture, rails, lawns, quays, terrain,
  kerbstones; flagged by name at the end of boot) are passed by until a child is added below them. An object with
  matrixAutoUpdate off whose `.matrix` is written by hand must set `matrixWorldNeedsUpdate`: nothing forces it any more.
- src/batched-cull.js culls the tree batches from the list of shown trees, not all 45,000 a level (three's own way);
  it reads BatchedMesh internals, and tests/batched-cull.test.mjs holds it against three's result (run it after a three
  upgrade).
- Per-frame code uses a local `hypot` (a square root), not `Math.hypot`, which allocates in optimised code. Doubles
  stored in closure variables or in object fields that once held `undefined` allocate too: person-model.js still
  makes ~15 MB of garbage a second that way (2026-12), the largest share of 50 MB/s while driving.
- Measuring a phone's frame without a phone: a Playwright phone profile with the WebGL draw calls stubbed out, so the
  frame is the game's own code (the software GPU is otherwise 2 fps), a CPU profile and the time inside each
  requestAnimationFrame callback while holding the accelerator. 2026-12-15, lowest tier, on a 2.3 GHz Xeon core, old
  against new in turn: median 19 -> 13 ms a frame, 90th percentile 36 -> 27 ms, frames over 33 ms 12% -> 6%.
  Where those 14 ms go (same day, evening): drawing 5.7 (draw calls 3.2, the walk over the scene 1.6, matrices
  0.7), traffic and walkers 2.4, people 1.9, buses, cyclists and knockable furniture 1.4, HUD 0.5. His phone needs
  17-23 ms for the same frame. That read as the processor being the limit and was wrong: his `?fps` line later
  showed "cpu 11.8-12.7" against 25 ms frames and "cpu 15.1" against 33 ms, so the graphics chip is what runs out
  (a frame was 1.4-1.8 M triangles at 840x412: vertex work, not pixels). See the next point.
- 2026-12-15, late: his phone, every step taken, fell to "30 cap" and below at Kongens Have with 1.56 M triangles.
  What a frame there was made of (the renderer's own list by family; tree batches from their multi-draw counts):
  trees 191k, street surfaces 150k, parked bicycles and racks 102k, detailed fronts 113k (222k at Bredgade, and
  280k drawn at Nyhavn to show 110k), people 80k, traffic 55k, and four city-wide meshes drawn whole on every
  street: the sea 44k, the bridge plates 39k, the bicycles of cyclists nowhere near 39k, the unmodelled houses
  26k. Since then: the sea, the bridge plates and the unmodelled houses are cut into 500 m cells (frustum-culled,
  and the water's cells follow `trimGround` on a phone); cyclists' bicycles are packed like every other pool and
  drawn as far as their riders are; phones batch detailed fronts in 32 m cells (64 m elsewhere,
  src/building-batches.js); and the governor has a seventh step for a phone (or anything else) still too slow
  with the six: fronts within 45 m, tiles detailed within 60 m, full tree crowns within 45 m, middle ones to
  140 m and none past 500 m, bins, racks, benches and parked bicycles at 0.6 of their range, parked cars to 225 m,
  signals and post chunks to 210 m, walkers as far figures from 35 m and none past 100 m, street surfaces to 340 m
  (`REACH`, `KNOCKABLE_RANGE`, `PARKED_REACH`, `SIGNAL_REACH`, `PEOPLE_RANGE` and the tree bands, all set in that
  step in main.js). Phone profile, every step taken, before and after: Kongens Have 1.27 M -> 0.73 M triangles,
  Bredgade 1.19 M -> 0.71 M, Nyhavn 1.43 M -> 0.97 M, in about the same number of draws. A phone whose stored level
  was 6 (every step there was) starts with the seventh. What is left at Nyhavn: far building tiles 112k, street
  surfaces 114k, terrain 97k (indexed), post chunks 87k, moored boats 75k, far parked cars 47k. Not measured on a
  real phone here; the next thing to cut, if this is not enough, is the processor's share (traffic and walkers on
  alternate frames with their positions carried forward in between).
- 2026-12-16: with that his phone held 60 at Kongens Have ("60 FPS, 16.7 ms (worst 17), 175 draws, 0.73M tris,
  cpu 9.1, 60 cap, x1.00, q7"), and an hour later sat at "40 FPS, 25.0 ms (worst 25), 209 draws, 0.97M tris,
  cpu 12.2, 40 cap" in Lille Kongensgade: "laggy again". The phone is a Pixel 10 Pro XL, which the day before had
  drawn 1.7M triangles at 63 fps and 1.8M at 58. **The pacer was holding it down** (own bug, in since b3d890e on
  the evening of the 15th, and the likelier cause of that evening's "30 cap" than the triangles): it compared the
  mean lateness of a window, so one 45-70 ms frame (a tile landing, a collection) weighed as much as six that each
  slipped a refresh. Two such frames in 3 s stepped 60 down to 40, one early in a trial of 60 ended the trial, and
  the wait doubled to ten minutes. Simulated, a phone that draws its frames in 11-14 ms with one long frame every
  6 s spent 81% of ten minutes below 60 fps (every 3 s: 95%); with late frames counted and one-offs left out, 0%.
  Waits are 15 s doubling to 2 min. Tests: tests/frame-pacer.test.mjs ("long one-off frames ...").
- Same day. `?sharp` (phones): the resolution comes back while the rate holds. Under a frame cap no frame is
  shorter than the cap, so the resolution governor (which climbs on frames under 13 ms) never climbs: a phone
  that gave its resolution up in its first heavy seconds stays at x1.00, about 840 x 400 pixels on a 2400 x 1080
  screen (true of any 60 Hz screen, desktops too). The sharpener (`createSharpener`, src/adaptive-quality.js)
  tries: rate held on time for 10 s and the game's code under 75% of the frame, then +0.25 (to x2); frames late
  within 6 s (the pacer's `late`, from 0.6 s after the resize), back at once and twice the wait before the next
  try; a scale that failed twice is left alone for the visit. It was the default for an hour, at the same time as
  the pacer bug, and is asked for with `?sharp` until a phone's gpu time has been seen. On phones one long frame
  no longer costs the old governor's 0.125 step (`downAfter` 1.5 s).
- Same day, phones: moored boats are drawn to 420 m (650), and HDMS Gorm to 600 m at street level (`reachProps`):
  85k and 37k triangles that every street pointing at Nyhavn or the Opera drew with houses between. A 25-60 ms
  buzz on a hard knock (`navigator.vibrate`). What a phone frame in Lille Kongensgade is otherwise made of, every
  step taken (1.19M): detailed fronts 300k (397k drawn, a third of it tops and undersides, and half of the rest
  facing away from the camera: courtyard sides and far reveals), far tiles 108k, street surfaces 91k, post chunks
  and pooled furniture 108k, terrain 66k; at Kongens Nytorv the square's crowd 86k and character models 80k.
  `?keeparrays` (dev) keeps vertex arrays readable for such probes.
- Near tiles draw waiting buildings from the merged shell with a per-part mask (src/tile-lod.js); a tile holds at
  most 256 parts for that to work.
- Dev helpers (vite dev only): `openCityDrive.pick(nx,ny)` names what is under a screen point,
  `openCityDrive.inspectCamera({eye,target})` freezes a reference view, `getState().quality` shows the governor level.
- First visit: the build ships smaller copies of four data files (vite.config.js `compactPacks`; `public/` keeps
  the plain ones for scripts and tests): city.pack and mobility.json (src/city-pack.js, src/mobility-pack.js),
  furniture.json without the provenance fields and bus-corridors.json with its points as centimetre steps
  (src/wire-pack.js). The two scanned statues, Andersen in Nyhavn and the nisse load once the start button is up
  (`readyGate` in main.js); the pumpkins only in their season. Measure against a production build served with
  compression (the dev server sends everything plain): today 28.8 MB / 205 requests before the button -> 25.9 MB / 198.
- `boot()` yields between its long building steps (`await breathe()`), so the loading bar and the page stay
  responsive; the half-built city is not drawn in those gaps.
- Helsinki (`?city=helsinki`, linked from /about) still works, but its hand-built scenery modules are a separate
  chunk (src/helsinki-scenery.js, imported inside `buildHelsinkiScenery`), so Copenhagen does not download them:
  main script 1,779 kB -> 1,575 kB (675 -> 594 kB gzipped). A scenery module only Helsinki uses goes in that file,
  not in main.js's imports. index.html holds Copenhagen's text; `helsinkiPage()` in the same file puts Helsinki's back.

Shared changes: `facade-grain.js` (brick, plaster, roof courses, window grid on far shells),
`night-windows.js` and the Night look in `weather.js`, lamp light in `mapped-furniture.js`,
the relaxed police mode in `police.js`, 1760 clothes in `person-model.js`.

## Android app (Google Play)

The app is this site opened full screen by a Trusted Web Activity, packaged from `public/manifest.webmanifest` (pwabuilder.com). A push to main updates the app too; a new package is only needed when the name, icons or start address change.

- Icons: `public/icons`. The maskable ones keep the compass inside the circle Android may cut to.
- Privacy policy: `public/privacy/index.html`, linked from the map data dialog. Change it in the same commit as anything that stores data, turns analytics on or connects to a new host.
- Still to add, once the app exists in Play Console: `public/.well-known/assetlinks.json` with the package name and the SHA-256 fingerprints of the app signing key and the upload key. Without it the app shows a browser address bar. Check that the file is served after the deploy.
