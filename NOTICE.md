# Third-party data and assets

The code is MIT-licensed (see [LICENSE](LICENSE)). The data and assets below keep their own licences.
Redistributions must keep these attributions. The game also shows them in its Sources panel.

The built game includes [third-party software and font notices](public/THIRD_PARTY_LICENSES.txt),
served at `/THIRD_PARTY_LICENSES.txt`. Keep that file with a redistributed build. After changing
dependencies, run `npm ci` and `node scripts/third-party-licenses.mjs`; the normal test suite checks
that the notices match the locked runtime packages and bundled fonts.

## At a glance

| What | Licence | Files |
| --- | --- | --- |
| Source code, scripts, tests, docs | MIT | `src/`, `scripts/`, `tests/`, `docs/` |
| Original assets made for this project (procedural models, `senate-pavilions` model and source) | MIT | `public/models/senate-pavilions.glb`, `assets/source/` |
| City of Helsinki map, 3D and imagery data | CC BY 4.0 | most of `public/data/` |
| Oulu place and façade notes written from CC0 Wikimedia Commons photos (Estormiz, Leonhard Lenz, Alphaios) and from photographs by zaw-ye-tun; no photos distributed | Contributed under the project's terms; the Commons sources are CC0 (see the Oulu section below) | Descriptive notes in `cities/oulu/*.json` and `public/cities/oulu/facades.json` |
| City of Oulu legacy municipal 3D model, tile 212221 (2017); two building shells converted, clipped and recoloured | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), City of Oulu; [source](https://api.ouka.fi/3d/index_en.html) | `cities/oulu/waterfront-model.json`, municipal mesh data in `public/cities/oulu/places/waterfront.json` |
| City of Oulu legacy municipal 3D model, tile 212221, component 226; converted City Hall height and registration reference | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), City of Oulu; [source](https://api.ouka.fi/3d/Mallit/212221.html) | `cities/oulu/city-hall-model.json`, height reference in `public/cities/oulu/places/city-hall.json`; detailed facade/roof geometry is separately photo-interpreted |
| City of Espoo 3D city model (CityGML LOD2 with 2024 photo textures), street areas, centrelines, trees, park register areas and districts | CC BY 4.0, © Espoon kaupunki | `public/data/extensions/espoo/` (except `osm-water.json`, `osm-landcover.json` and `surfaces/osm-*`) |
| Traffic lights, speed limits and lane counts in the Espoo area from Digiroad (Väylävirasto) | CC BY 4.0 | `public/data/extensions/espoo/mobility.json` |
| Sea and pond outlines in the Espoo area from OpenStreetMap | ODbL 1.0, © OpenStreetMap contributors | `public/data/extensions/espoo/osm-water.json` |
| Land cover (lawns, woods, scrub, pitches) in the Espoo area outside the park register, from OpenStreetMap | ODbL 1.0, © OpenStreetMap contributors | `public/data/extensions/espoo/osm-landcover.json` and its surfaces `public/data/extensions/espoo/surfaces/osm-*` |
| HSL transit data | CC BY 4.0 | `public/data/trams.json`, `buses.json`, `bus-corridors.json` |
| OpenStreetMap-derived route outlines and landmark positions | ODbL 1.0 | `extensions/*/route.json`, `knownFor[].at` in `extensions/*/extension.json` |
| Cities built from OpenStreetMap (`npm run city:build`) | ODbL 1.0, © OpenStreetMap contributors | `public/cities/**`, `cities/*/city.json` |
| Street furniture positions extracted by Mapillary (`npm run city:furniture`) | Mapillary Terms of Use; downstream dataset redistribution rights need confirmation | Mapillary-derived entries in `public/cities/*/furniture.json` |
| Façade descriptions written from Mapillary street-level photos (`npm run facades:photos`) | CC BY-SA 4.0, © Mapillary contributors | `cities/*/facades.json`, `public/cities/*/facades.json` (Oulu: see the Oulu rows) |
| Place descriptions written from current photos on Wikimedia Commons and Mapillary (`npm run photos:fetch`) | CC BY-SA 4.0 (the photos' licences: CC BY-SA 3.0/4.0) | `cities/*/*-reference.json`, `cities/*/*-sources.json` (Oulu: see the Oulu rows) |
| Rectified photo textures of walls and paving (`npm run place:textures`), derived from the CC BY-SA 4.0 photos listed in the sources file | CC BY-SA 4.0, © the photographers (JIP, kallerna, MOs810 on Wikimedia Commons) | `public/cities/*/places/*/*.jpg` |
| City of Tampere open data (3D building parts, street parts, tree register, stops) used by `npm run place:build` | CC BY 4.0 | `public/cities/tampere/places/*.json` |
| Traffic signs, traffic lights, stops and regulation stretches from Digiroad (Finnish Transport Infrastructure Agency, Väylävirasto), used by `npm run city:furniture` for Finnish cities | CC BY 4.0 | `public/cities/*/furniture.json` |
| City of Tampere open data (pedestrian crossings, signalled junctions, public transport stops) used by `npm run city:furniture` | CC BY 4.0 | `public/cities/tampere/furniture.json` |
| Ground elevation (hills, lake and river levels) from the National Land Survey of Finland's Elevation model 2 m, via Mapterhorn terrain tiles, used by `npm run city:terrain` | CC BY 4.0 | `public/cities/*/terrain.pack` |
| København 3D bymodel (2013), © Københavns Kommune; split into houses, clipped and recoloured | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); [source](https://www.opendata.dk/city-of-copenhagen/kobenhavn-3d-bymodel) | `public/cities/copenhagen*/buildings3d*`, `kk-footprints.json`, `duplicates.json`, `insets.json`, `recolour.json` |
| City of Copenhagen open data (street trees, lamp masts, wire-hung lamps, bike racks, bollards, SAVE register of building years) | CC BY 4.0, © Københavns Kommune | `public/cities/copenhagen*/furniture.json`; trees and building years in the Copenhagen city files |
| ambientCG scanned ground textures (Road007, PavingStones150, PaintedPlaster017, Grass005, Bricks104, RoofingTiles014A), used in Copenhagen | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | `public/materials/` |
| Original vehicle, bus, boat, bike, coach and street-furniture models built by `scripts/blender/*.py` (Copenhagen) | MIT | `public/models/{vehicles,buses,bikes}/`, `public/models/player-car.glb`, `public/models/boats/{sail,motor,wooden,tour,havnebus,ship}.glb`, `public/models/carriage/{coach,horse}.glb`, `public/models/furniture/` (except `bin`, `hotdog-stand`, `cargo-bike`) |
| Pedestrian characters and animation clips by Quaternius | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | `public/models/people/M_*`, `W_*` and `anims*.glb.gz`, except the CC BY figures listed in the Copenhagen section |
| Third-party 3D models used in Copenhagen, simplified and recoloured (credited per model in the Copenhagen section) | CC BY 4.0, © their authors | `public/models/{statues,trees,props,animals}/`, `public/models/boats/{hdms-gorm,amphion,schooner,frigate,galleon}.glb`, `public/models/furniture/{bin,hotdog-stand,cargo-bike}.glb`, `public/models/carriage/{brougham,armored-horse}*`, `public/models/people/{W_Victorian,W_Merchant,W_Dress,M_Shipboy,M_Sailor1-6}*` |
| Original worldhood logo artwork and favicon | MIT (font files retain their own licences) | `public/branding/worldhood-*.svg`, `public/favicon.svg` |
| Bundled interface typefaces | SIL Open Font License 1.1; notices alongside each font | `public/fonts/` |
| Helvetiker, Optimer and Gentilis typefaces for 3D signs | MgOpen font licence (Helvetiker/Optimer); SIL OFL 1.1 (Gentilis) | Imported from `three/examples/fonts`; full notices in `public/THIRD_PARTY_LICENSES.txt` |
| Bundled JavaScript libraries | MIT, ISC and Unlicense; individual notices apply | `public/THIRD_PARTY_LICENSES.txt` |
| Third-party marks | Not licensed by this project | `public/branding/bind-logo.svg` |
| Official Mapillary attribution logo | Mapillary Terms of Use; trademark retained by its owner | `public/branding/mapillary-logo.png`; provenance in `mapillary-source.json` |

**Forking for another city?** Keep the MIT notice for the code, replace `public/data` with your own
city's data under its licence, and update this file and the in-game Sources panel.

## Map and city data

- **City of Helsinki open geographic data and Helsinki 3D:** building footprints, textured LOD2 models,
  streets, pavements, parks, trees, coastline, traffic lanes and signals, and 2025 orthophotos.
  © City of Helsinki, City Survey Services / Urban Environment Division, licensed
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  Machine-readable provenance: `public/data/provenance.json` and `public/data/extensions/index.json`.
- **City of Espoo, city model data, fetched 9 October 2026:** © City of Espoo
  (Espoon kaupunki), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  The Espoo extension uses the open aboveground CityGML city model and its façade/roof photographs,
  street areas, centrelines, registered trees, park register areas and district boundaries. Building bases are levelled,
  photo textures are repacked into atlases, and geometry is cropped for the game. See
  [Espoo's data and attribution terms](https://www.espoo.fi/en/open-data-of-the-geographic-information-unit)
  and the per-extension provenance in `public/data/extensions/index.json`.
  The Keilaniemi, Otaniemi and Tapiola coverage uses CityGML 2.0 LOD2 with 2024 oblique-aerial
  façade and orthophoto roof textures (`bldg:building_lod2`), street areas (`tran:road_lod2`),
  centrelines (`GIS:Keskilinjat`), trees (`kanta:Lehtipuu`, `kanta:Havupuu`), park register areas (`GIS:InfPark`) and districts
  (`GIS:Kaupunginosat`) from kartat.espoo.fi/teklaogcweb/wfs.ashx.
  Its traffic lights, speed limits and lane counts come from Digiroad (CC BY 4.0); its coastline and
  water polygons and the land cover outside the park register are derived from © OpenStreetMap
  contributors ([ODbL 1.0](https://www.openstreetmap.org/copyright)), with source geometry retained in
  `public/data/extensions/espoo/osm-water.json` and `osm-landcover.json`.
  Forest trees inside mapped woods are inferred, not surveyed.
- **HSL public transport data** (GTFS routes and stops for trams and buses): © HSL, licensed
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See `public/models/tram-sources.json`
  and `public/models/bus-sources.json`.
- **HSL city-bike station positions:** from the public station feed. See
  `src/parked-micromobility.js`.
- **Digiroad** (traffic signs, traffic lights, public transport stops, speed limits, vehicle
  restrictions and bus lanes; `npm run city:furniture`): © Finnish Transport Infrastructure Agency
  (Väylävirasto), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), from the open
  interface at avoinapi.vaylapilvi.fi. Sign faces are drawn by the game from the sign descriptions; no
  sign artwork is copied.
- **City of Tampere open data** (pedestrian crossings, signalled junctions, bus and tram stops from
  geodata.tampere.fi; `npm run city:furniture`): © City of Tampere, licensed
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Elevation** (`npm run city:terrain`; hills, lake and river levels): Finnish cities use the
  [Elevation model 2 m](https://www.maanmittauslaitos.fi/en/maps-and-spatial-data/datasets-and-interfaces/product-descriptions/elevation-model-2-m)
  © National Land Survey of Finland, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
  read from the keyless [Mapterhorn](https://mapterhorn.com) terrain tiles (terrarium encoding; see
  mapterhorn.com/attribution for the source of each area). Resampled to a 3 m grid, smoothed along
  streets and levelled on water.
- **Extension crop outlines and route centrelines:** derived from OpenStreetMap via OSRM and Nominatim.
  © OpenStreetMap contributors, licensed [ODbL](https://opendatacommons.org/licenses/odbl/).
  Used only to choose which municipal data to include.

- **Mapillary street-level imagery**: photos stay on Mapillary (downloads by `npm run photos:fetch` and
  `facades:photos` go to the git-ignored `data/raw/`). Written observations in `extensions/*/reference-notes.json` credit each image ID
  and photographer. Mapillary imagery is licensed
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- **Mapillary street-level photos for façades** (`npm run facades:photos`): photos are downloaded
  only to the git-ignored `data/raw/mapillary/` for looking at and are never committed. Colours,
  storeys, window rhythm and shop-front types are written in our own words into
  `cities/*/facades.json`, which lists the image ids and capture dates used per building.
  © Mapillary contributors, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/);
  `facades.json` is shared under the same licence. The city's Sources panel credits Mapillary.
- **Mapillary map features** (cities built with a `MAPILLARY_TOKEN`): positions and types of lamp
  posts, traffic lights, road signs, bins, junction boxes and other street furniture that Mapillary's
  computer vision detected in contributors' street-level photos, filtered and moved off the carriageway
  by `scripts/mapillary-features.mjs`. Each object in `public/cities/*/furniture.json` lists the
  Mapillary map feature ids it came from. These extracted features are distinct from user-uploaded
  imagery: the imagery's CC BY-SA licence alone does not establish a redistribution licence for
  Mapillary's extracted data. [Mapillary's Terms of Use](https://www.mapillary.com/terms), sections
  3 and 11, govern this integration and require a visible Mapillary logo linked to its homepage.
  **Before public dataset distribution, confirm the downstream redistribution rights for these
  entries.** Adding the required attribution addresses the credit requirement; it does not by
  itself resolve that licence question. Municipal and OSM entries in the same file retain their
  separately stated licences. [Mapillary's official map-data guidance](https://help.mapillary.com/hc/en-us/articles/4407521157138-Downloading-map-data-via-the-Mapillary-web-app)

- **Reference photos for places** (`npm run photos:fetch`, e.g. Keskustori in Tampere): current
  photos from Wikimedia Commons (each under its own licence, mostly CC BY-SA 4.0) and Mapillary
  (CC BY-SA 4.0) are downloaded only to the git-ignored `data/raw/photos/` for looking at and are
  never committed. A few of them are rectified (perspective-corrected) into wall and paving textures
  (`npm run place:textures`, `public/cities/*/places/<place>/*.jpg`); those textures are derivatives
  of CC BY-SA 4.0 photos and are shared under CC BY-SA 4.0 with the photographer credited (the
  sources file lists which photo each texture comes from). Everything else about the square's paving, trees, tram stop, lamps and landmarks are
  described in our own words in `cities/*/<place>-reference.json`; every photo used is listed with its
  author, licence, capture date and use in `cities/*/<place>-sources.json`. Keskustori credits:
  JIP, Drefer, kallerna, MOs810, Piquito and Tiia Monto (Wikimedia Commons) and jopparn (Mapillary).
  The reference files are shared under CC BY-SA 4.0. Google imagery is never used.
- **City of Tampere open data** for places: 3D building parts (heights), street parts (paving areas),
  the tree register (species, height class, girth) and public transport stops from
  geodata.tampere.fi, © City of Tampere, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

- **Oulu (draft city):**
  - Map data, building footprints and landmark positions: © OpenStreetMap contributors,
    [ODbL 1.0](https://www.openstreetmap.org/copyright).
  - Elevation: © National Land Survey of Finland, Elevation model 2 m,
    [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), via Mapterhorn terrain tiles (see above).
  - Theatre and Central Library Saari shells and the City Hall height reference: City of Oulu legacy
    municipal 3D model, tile 212221 (2017), © City of Oulu,
    [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), from
    [api.ouka.fi/3d](https://api.ouka.fi/3d/index_en.html); converted, clipped and recoloured.
  - Reference photos for the Market Hall, Kauppatori, Torinranta, City Hall, Cathedral, theatre and
    library: Wikimedia Commons photos by Estormiz, Leonhard Lenz and Alphaios, each released under
    [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Every photo used is listed in
    `cities/oulu/*-sources.json`. The photos are not distributed; the geometry and colours are
    described in our own words.
  - Notes derived from photographs by zaw-ye-tun (City Hall, Isokatu 37 and Rantakatu façade colours,
    city bus paint), contributed under the project's terms; the photos are not distributed. See
    `cities/oulu/own-photo-sources.json`.
  - The 56.5 m cathedral tower height comes from the City of Oulu high-rise report (2014); other
    dimensions are estimates. The Toripolliisi sculpture is deliberately not reproduced.

- **Copenhagen and Copenhagen 1760 (draft cities, by Daniel Sfita):**
  - Map data: © OpenStreetMap contributors, [ODbL 1.0](https://www.openstreetmap.org/copyright).
    Copenhagen 1760 is derived from the same data by `scripts/era-1760.py`.
  - Buildings: København 3D bymodel © Københavns Kommune 2013,
    [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), from
    [opendata.dk](https://www.opendata.dk/city-of-copenhagen/kobenhavn-3d-bymodel); split into houses,
    clipped and recoloured (`scripts/kk-buildings.py`).
  - Street trees, lamp masts, wire-hung lamps, bike racks, bollards and the SAVE register of listed
    buildings (construction years): City of Copenhagen open data, © Københavns Kommune, CC BY 4.0.
  - More Copenhagen open data, all [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
    © Københavns Kommune, from the city's WFS (wfs-kbhkort.kk.dk) unless noted: trees (Træer,
    `scripts/kk-trees.py`); road markings (Afmærkning, `scripts/kk-markings.py`); kerb lines
    (Vejkant, with GeoDanmark, `scripts/kk-kerbs.py`); road signs (Skilte, `scripts/kk-signs.py`; the
    sign faces are drawn for the game); current roadworks (Trafikmeldinger, `scripts/kk-roadworks.py`);
    playground equipment (Lege- og aktivitetselementer, Legepladser, `scripts/kk-playgrounds.py`; the
    models are our own); drinking posts, toilets, harbour baths, monument names and park surfaces
    (Vandinstallationer, Toiletter, Svømmehaller og badezoner, Badestationer, Monumenter, Belægninger,
    `scripts/kk-water-toilets.py`, `scripts/kk-surfaces.py`); kerbside parking, bus shelters and stop
    names (Parkeringspladser, AFA byudstyr, Movia stoppesteder, `scripts/parked-cars.py`,
    `scripts/kk-shelters.py`, `scripts/movia-stops.mjs`); speed limits, 30 km/h zones, signals and one-way streets
    (Trafikhastigheder, Hastighedszoner, Trafiksignaler, Ensrettede gader, `scripts/traffic-rules.py`);
    traffic counts (Trafiktal, opendata.dk, `scripts/traffic-counts.py`); houses demolished since 2013
    (Bygninger, k101:bygning, containing data from GeoDanmark, `scripts/kk-demolished.py`) and, for
    1760, the BBR construction years of today's houses (k101:bygning_kk, `scripts/era-1760-years.py`).
  - Frederiksberg: bins, parking machines, toilets, drinking posts, playgrounds and kerbside parking
    from Frederiksberg Kommune open data (opendata.dk/city-of-frederiksberg), CC BY 4.0
    (`scripts/frb-furniture.py`).
  - Elevation: Mapterhorn terrain tiles; the Danish source and its licence are listed at
    [mapterhorn.com/attribution](https://mapterhorn.com/attribution).
  - Façade colours described in our own words from Mapillary street-level photos (CC BY-SA 4.0);
    photo ids in `cities/copenhagen/facades.json`. Street furniture positions partly from Mapillary
    map features (see the Mapillary row above).
  - Car radio: recordings are streamed from the Internet Archive and Wikimedia Commons and are not
    distributed with the game. Each track's title, artist, licence (public domain, CC0, CC BY or
    CC BY-SA) and source are listed in `public/cities/copenhagen/radio-stations.json`, and the radio
    shows the credit while a track plays.
  - 3D models, today: Frederik V statue, "Equestrian Statue in Copenhagen" by alexabhisak, CC BY 4.0, sketchfab.com/3d-models/6575a75ae76f42e5909f93e8fa718445; HDMS Gorm by martyn169, CC BY 4.0, sketchfab.com/3d-models/18abc857c9bf474090ddb1ec772a05db; H.C. Andersen statue by rigsters, CC BY 4.0, sketchfab.com/3d-models/74f1cba24216401b9d843111ebae3737; hot-dog stand, "Assignment 6 - Game Object (Giant Hot Dog Stand)" by Ariel Stull, CC BY 4.0, sketchfab.com/3d-models/3bf2a7b21bc2472a9cacefb97b42b7a9; cargo bike, "Day 249: Babboe cargo bike" by alban, CC BY 4.0, sketchfab.com/3d-models/abf96aa58f734875bcacddf9d01d76b1; trees near the player, "Realistic Tree" by Daniel (danielpetrov), CC BY 4.0, sketchfab.com/3d-models/d989c0f801d847b9a74992ec4ddcfdfc, and "Tree GN" by TechArtBGN, CC BY 4.0, sketchfab.com/3d-models/40da979cb23f492583ec89c4196cff4e (both simplified).
  - 3D models, 1760: cannon, "Pirate Cannon" by maxwellmccurry, CC BY 4.0, sketchfab.com/3d-models/3c84e18c6b24408fa55156a72bf68b57; "Merchant Schooner 3" by agt14032013, CC BY 4.0, sketchfab.com/3d-models/4be7f7564de947a0ad3fb57a54292c3b; "Swedish royal schooner yacht Amphion" by Museovirasto (Finnish Heritage Agency), CC BY 4.0, sketchfab.com/3d-models/751174e48b764e829410cd323144833c; wagons, "Horse Drawn Carriage 16" and "9" by agt14032013, CC BY 4.0, sketchfab.com/3d-models/f122ad113739424cb2960bd9f78d8385 and 911d4dc6d89b48538e04fccfe9c963d1; frigate, "Russian archipelago frigate Svjatoi Nikolai" by Museovirasto (Finnish Heritage Agency), CC BY 4.0, sketchfab.com/3d-models/3e89828a09fa4a7e840a4ab3ce5482e2; galleon, "GA Free_251_Weathered 18th Century Galleon" by Galaxy Abundant, CC BY 4.0, sketchfab.com/3d-models/b097e67c207540628828ebb55afce914; barrels, "Barrels" by RipeR, CC BY 4.0, sketchfab.com/3d-models/71b622c6e4aa4a848d9b6fcdbfc27ad7; crates, "Crate" by SomeKevin, CC BY 4.0, sketchfab.com/3d-models/45a000ef6fda466d997a487b5a9640a1; night watchman, "Augustusburger City Watchman // Stadtwächter" by augustusburg_ger, CC BY 4.0, sketchfab.com/3d-models/91067f369c4f4a6caa3076dfc515005c; spinner, "Пряха крестьянка с пряжей (low poly)" by Department Historical Information Science MSU, CC BY 4.0, sketchfab.com/3d-models/f7dc59b8b7fe4ff692aaa586940f5fd4; market stalls, "Elizabeth's Food Stand" by bpcrews, CC BY 4.0, sketchfab.com/3d-models/2f5369d4ba6448f39ea02d90163b4afa; pigs, "lowpoly pig" by fabiotambone, CC BY 4.0, sketchfab.com/3d-models/26ae14bd0d2b4650b4bf878ca85ad06a; hens, "Chicken" by pooiloui2, CC BY 4.0, sketchfab.com/3d-models/98830a78e8c54354a7fbe5ca8346fbf9; coach, "19th Century Carriage" by Digital Goblin, CC BY 4.0, sketchfab.com/3d-models/db4460e67e164cdcb33b0c3ba31c641d; coach horses, "Armored Horse" by naminoff, CC BY 4.0, sketchfab.com/3d-models/98c3f1c40a6b422dba76bf5403e0a3d8; dogs, "dog" by neighbor, CC BY 4.0, sketchfab.com/3d-models/e395f26615ca445ab32f01ded17ff3bf; geese, "Goose Low Poly" by Atlas, CC BY 4.0, sketchfab.com/3d-models/3318893e41fc4d2f9f497776da95c13a; trees near the player, "Realistic Tree" by Daniel (danielpetrov), CC BY 4.0, sketchfab.com/3d-models/d989c0f801d847b9a74992ec4ddcfdfc, and "Tree GN" by TechArtBGN, CC BY 4.0, sketchfab.com/3d-models/40da979cb23f492583ec89c4196cff4e (both simplified).
  - More models, today: bins: "City Trash Can" by _Tempus_, CC BY 4.0, sketchfab.com/3d-models/f336a10e46084212ab33de0ff811bd78; dogs, "dog" by neighbor, CC BY 4.0, sketchfab.com/3d-models/e395f26615ca445ab32f01ded17ff3bf; geese, "Goose Low Poly" by Atlas, CC BY 4.0, sketchfab.com/3d-models/3318893e41fc4d2f9f497776da95c13a; pant cans, the shape of "Cans!" by Tiago Oliveira, CC BY 4.0, sketchfab.com/3d-models/0db78b8bfcdb4c559b3bc8f63cbb5689; Halloween pumpkins, "Halloween pumpkin" by monsieurmo, CC BY 4.0, sketchfab.com/3d-models/4484260f38114ad0b78da570afc5116c, "Halloween pumpkin" by Nick Kotik, CC BY 4.0, sketchfab.com/3d-models/fc004242f4984d129c6a174ffcf5c0f7, and "Halloween Pumpkin" by Charlie Tinley, CC BY 4.0, sketchfab.com/3d-models/abb8d12f13b44c6686628abde758bf1a (simplified and recoloured).
  - Walkers (rigged and recoloured): "Woman Dress 2" by Ali Şahan Yalçın, CC BY 4.0, sketchfab.com/3d-models/750b068dfbcf4a27932ea3d3f742ab9b. "Victorian Woman dress 3d model" by abauerenator, CC BY 4.0, sketchfab.com/3d-models/36195b0dbc59401aab9c30439055eded; merchant's wife, "Купчиха 18-19 вв. в традиционной одежде" by Department Historical Information Science MSU, CC BY 4.0, sketchfab.com/3d-models/fa6b4c3ce6504ecdb11c66832d6a0924; "Royal Navy Shipboy" by JanPohl, CC BY 4.0, sketchfab.com/3d-models/5dacf3bcbf354273a5d2848cddc42b3c; sailors, "Pirate Crew - 3D Character Pack" by Itom, CC BY 4.0, sketchfab.com/3d-models/2c026c589630421bacc39be55c69c3f0.
  - Pedestrian characters and animation clips: Quaternius ([quaternius.com](https://quaternius.com)), CC0.

## Assets

- **Granite material:** [Poly Haven Granite Tile 03](https://polyhaven.com/a/granite_tile_03), CC0.
- **Route trees:** [EZ-Tree](https://github.com/dgreenheck/ez-tree) by Daniel Greenheck, MIT. See
  `public/models/tree-credits.txt`.
- **Copenhagen ground textures:** ambientCG Road007, PavingStones150, PaintedPlaster017, Grass005,
  Bricks104 and RoofingTiles014A ([ambientcg.com](https://ambientcg.com)), CC0; cropped and resized by
  `scripts/textures/prepare.py`.
- **Copenhagen vehicles, boats, bikes, coach and street furniture:** original models built by the
  scripts in `scripts/blender/`, MIT.
- **Landmark references:** the per-landmark source files in `public/models/*-sources.json` list
  references, licences and what is measured versus interpreted. Reference photographs are not
  embedded in the game.

## Fonts

The interface bundles DM Sans, Manrope and Spectral locally. Their SIL Open Font License notices
are included with the files under `public/fonts/`. Playing the game does not request fonts from Google.

The game's 3D signs also use the Helvetiker, Optimer and Gentilis example typefaces distributed
with three.js. Their original font notices are preserved in `public/THIRD_PARTY_LICENSES.txt`;
they do not become MIT-licensed because the surrounding game code is MIT-licensed.

## Logos

The original worldhood globe, city highlight and wordmark artwork are included under the project’s
MIT licence. Embedded text outlines do not change the licences of the separately distributed fonts.

- `public/branding/bind-logo.svg`: the Bind wordmark ([bindlegal.com](https://bindlegal.com/)), used for
  fictional in-game advertising with permission. It is a trademark of Bind and is not covered by this
  project's licence.
- `public/branding/mapillary-logo.png`: unmodified official artwork from the
  [Mapillary press kit](https://www.mapillary.com/press-kit), displayed with its homepage link to
  attribute integrated Mapillary data as required by section 11 of its Terms of Use. The mark
  remains its owner's trademark; it is not covered by this project's MIT licence.

If you fork this project, replace or remove the Bind logo unless you have your own
permission. Retain the required Mapillary attribution if you retain Mapillary-derived content,
and check the applicable data rights separately.
