# Højbro Plads

Daniel, 28 Dec 2026 (screenshots): "also the statue in gammel strand, cmon bro... looks like shit" (Absalon on a plain grey
block); "in there there's not a frisor, but a 7eleven" (the corner house at the square's south-east end).

## Looked at

- Street view at 28 Gammel Strand, Apr 2026 (the square's south-west corner, north toward the statue and west along the quay).
- Street view from south of the statue, Oct 2024 (the pedestal from 6 m, looking up).
- Street view at 20 Fortunstræde, Sep 2024 (the south-east corner: the corner house, Ved Stranden, the roundabout, the bridge).
- Street view from the bridge's north-west corner, Aug 2024 (the quay, the palace chapel, the palace).
- A visitor's photo sphere at the statue, Sep 2018 (the square all round; the metro's building site then).
- The city's register of monuments: Absalon at (249.2, 226.6). The game's own map of the square.

## What is there, and what the game had

- **Absalon** (Vilhelm Bissen, 1902): a rider in verdigris-green bronze on a pacing horse, one foreleg lifted, cloak behind, the
  right arm out with an axe; he looks south, to the palace. The pedestal is about 5 m tall and narrow: a wide stepped foot
  of rough granite (people sit on it), a granite block, then a shaft of dark red brick with a bronze plate on its front, a
  patterned granite band and a granite cornice. The game: a grey box 2.2 by 4 m and 3.6 m tall with a capsule horse.
- The square: setts all over with bands of flat stone; a row of trees down either side of its northern half; the roundabout at
  its south end with a round kerbed island; bicycles in rows by the bridge. The game: pale slabs, trees on the west side.
- **The corner house at the south-east end** (Højbro Plads / Fortunstræde / Ved Stranden): pale salmon render with tall fluted
  pilasters through the upper floors. In its ground floor on the corner a convenience shop of a chain, striped band over
  windows full of posters. The game: pale pink brick, the guessed bays' sign FRISØR.
- The bridge (Højbro): a pale balustrade of pierced panels between piers, green cast-iron lamp standards. Not looked at closely.

## How it is built

- `src/copenhagen/hojbro-plads.js`: Absalon on his pedestal at the register's point (the rider in landmarks.js is no longer
  set there), solid as the pedestal's foot.
- `scripts/shops.mjs`: the corner shop as a convenience kiosk under a made-up name and colours (no chain's band, no logo).
- `house-colours.json`: the corner house in pale salmon render.

Open: the square's setts and stone bands; the pilasters on the corner house; the bridge's balustrade and lamps; the round
island's black drum; the bicycles by the bridge; "Moving the World" (register, 255.0, 224.8) not looked at.

## What was built, and the second look (28 Dec 2026)

- **Absalon**: `src/copenhagen/hojbro-plads.js`. The pedestal in six courses (two steps of rough granite, a granite block, a
  shaft of dark red brick with granite at its corners and a bronze plate on each end, a band, a cornice), five metres. The old
  rider on a grey box (`landmarks.js`) is gone.
- **The Stork Fountain** on Amagertorv, at the register's point: a nine-sided granite basin with a broad coping on a low step,
  a bronze foot with frogs, a slender stem, three storks taking wing, a wide bowl with reeds, water off the bowl's rim. The
  cabin the toilets' register put on the square is not drawn: they lie under the ground.
- **The corner shop.** First try: the shop's door in the side wall and the cut corner left blank. Daniel: "that bricked off
  corner should be the entrance to the store. I told you to check maps. Make it 1:1". Street view of Sep 2024 again, from three
  headings: the door is in the cut corner, wide, two wooden leaves folded back, a striped band over it; one window of the shop
  on the square's side, then souvenir shops (racks of postcards and flags, a round red sign with a white cross); three tall
  windows of the shop along Fortunstræde. Built so: the door's front on the cut corner, two fronts of windows only (`windows`
  in `scripts/shops.mjs`: a front with no doorway), the souvenir shop next on the square. Made-up names, no logos.
  The house is pale render (`house-colours.json`); its terracotta pilasters and the balcony over the door are not built.
- **Statues from real shapes.** Daniel: "the statues is good, but make them more realistic pls... not like this playdough
  stuff". `src/statue-cast.js` casts a statue from the game's own models: a character of the crowd put in a pose and given one
  colour, the 1760 coach horse stood with a foreleg lifted. Absalon is that horse, the king of the crowd astride it without
  his crown, a pointed helmet with a nose guard, the reins in his left hand, the axe held out in his right, a cloak over the
  horse's quarters (`castAbsalon`). The storks are shaped from rounded skins and spread wings, no longer balls and boxes. The
  models load once the game is ready; until then, and if they fail, the plain shapes stand.

Open: the house's pilasters and balcony; the other shops up the square's east side; the rest of the square's statues and the
equestrian statue on Kongens Nytorv could be cast the same way.

## Round 59

- The Stork Fountain's water is a thin veil off the bowl's rim with a ring of foam, and its step stands on the highest ground
  round it (the helper on ship 222: nine rods read as a cage, the step showed on one side only).
- The fronts round the square have glass that mirrors the sky and curtains behind the panes (`docs/COPENHAGEN.md`, round 59).
- Open, seen by the helper: the corner house reads grey in the shade (a salmon render turns to brick in the wall shader: it
  needs a way to say "render" for a house); two parked cars stand slanted on the square's setts.
