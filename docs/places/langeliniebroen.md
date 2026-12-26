# Langeliniebroen

The foot and cycle bridge over the rail yard north-east of Østerport station, from Østbanegade to Langelinie's park.
Found by the survey robot on 25 Dec 2026 as "a pale crumpled lump on the road" by the yard.

## What is there (looked up 26 Dec 2026, looking only)

- Aerial view: one straight bridge, about 200 m, running south-east from Østbanegade (opposite Stavangergade) over all
  the tracks of the yard and over Folke Bernadottes Allé, to the park's bank by Langelinie. Its deck is red.
- Street View on the deck (June 2016): red asphalt with a white centre line, for walking and cycling. Railings of
  upright dark bars between thicker posts, on both sides. Trains stand in the yard on both sides below. Level, with
  the trees of Østbanegade at the far end.
- Street View from Folke Bernadottes Allé 39 (July 2026): the bridge passes over the street on a broad concrete pier
  (some 4 m wide, a good metre thick, as high as a two-storey house). Its sides are red-brown steel, about a metre
  deep, and the underside is dark. A red picket fence and the yard's low sheds stand under and beside it.
- Street View from the ring road east of it (September 2024), looking west: the same pier, plain pale concrete, beside
  the road; the bridge's side a rust-brown steel girder a metre deep with a railing of fine upright bars over it. Left
  of the pier, under the bridge, low white sheds with dark flat roofs.
- Street View on the deck near its east end (June 2016): over the road and the bank the sides are solid concrete
  parapets, chest high; the red asphalt carries the bridge's name painted along the centre line.
- Street View at Østbanegade 19 (May 2026): the west end comes off the street at street level, between trees, with
  a blue foot-and-cycle sign.

## What the data has

- The pack: pavement `osm-way-25813623`, name "Langeliniebroen", kind "Jalkakäytävä (Silta)" (a footway, a bridge),
  asphalt. A strip 2.2 m wide and 204 m long: the centre line, from (941,-1724) to (1117,-1626).
- The elevation model (3 m samples) holds the bridge as a ridge: +1.8 on the line, the yard at -3.7 to -4.4 some
  12 m to both sides. The west end stands on Østbanegade at +1.9, the east end on the park's bank at +2.1.
- Two streets pass under it: a service road of the yard (132 to 145 m along the line) and Folke Bernadottes Allé
  (165 to 181 m). The ground there is the streets' own, -3.5 to -3.8.
- Under it by the service road the city's 3D model has two houses: `kk-osm-way-652971177` (a yellow shed, 2.6 m) and
  `kk-osm-way-333992240` (white walls, dark roof, built 1920, 14 x 6 m). The second is 6.6 m tall in the model: a low
  house with a door and two windows, and a sliver of the bridge above it scanned in as part of it.
- The pack's generated trees (fill-greenery.py, "open ground") stood in the yard: eleven within 60 m of the bridge,
  seven of them on the rails.

## What the game drew

Paving draped over the ridge: a bank 5.5 m high and 20 m wide across the tracks, in large pale facets, with the
tracks running into it and the three houses standing crumpled on its east slope.

## What it draws now

- The ridge is cut out of the ground under the bridge (src/terrain.js `cutDeckRidges`): the yard runs through under
  it, and the ground climbs to the two ends as banks.
- The bridge is a raised deck (src/quay.js `findDryDecks`, drawn by `buildRaisedDecks`): level from +1.85 to +2.10,
  5.5 to 6.3 m over the yard, 6 m wide (the mapped strip is only its centre line), a red deck, red-brown sides a metre
  deep, railings, and broad concrete piers every 26 m, none on the street.
- The white house under it is drawn as two plain white sheds 3 m high on its footprints; the model's part, with the
  bridge scanned into it, is hidden (quay.js `partsUnderDecks`, main.js `shedsUnderDecks`). Its door and windows went
  with the model.
- No generated trees on railway land any more, here or elsewhere (src/copenhagen/rails.js `onTracks`).
- On foot or on a bicycle the player gets onto it at either end, as onto Cykelslangen. Riders use it (city-cyclists.js
  `linkDeck`). Walkers do not: they stand on the ground, so the footway along the bridge is left out of their graph
  (main.js `offDecks`). Cars cannot drive onto it.

## Not done

- Walkers on the deck.
- The railing is two rails on posts, the cycle deck's, not upright bars.
- The concrete parapets of its east end and the name painted on the deck.
- Other bridges over dry ground stand as ridges too (gtc tool `bridgeprofile.mjs --all`): the three Tietgensgade
  bridges by the Central Station, Vandværksviadukten, Vesterfælledvej, the Langelinie road bridge. Those carry cars,
  which a raised deck does not.
