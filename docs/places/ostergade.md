# Østergade (Strøget from Amagertorv to Kongens Nytorv)

The walking street's east end: 315 m in the game, from Amagertorv's east end (x 240) to Kongens Nytorv at about
(555,-30). A road with cars crosses it at x 395 to 415 (Kristen Bernikows Gade in the game's data). **Rounds 67 and 68
looked at the 160 m west of that road only** and took the road for the square, until the helper on ship 233 walked it. Daniel,
28 Dec 2026: "I think stroget also needs to be represented fairly, with accurate shops".

## Looked at (round 67, 29 Dec 2026)

Street view of Google's own: 69 Strøget (247,110) and 50 Østergade (314,87.5), Jul 2022; 46 Østergade (342,76),
40 Østergade (364,66.5) and 36 Østergade (about 385,58), May 2016. Both sides from each. Round 68: square-on views
at 46, 44, 40, 35, 34 and 32 Østergade (May 2016) and at 50 and 55 Østergade (Jul 2022) for the shop floors. Points between them returned a
restaurant's indoor pictures, which were not used. 

The houses' ends on the north side east of the side street are the model's own wall corners (a wall piece a house,
each with its own eaves height): `gtc-tools/wallfeet.mjs kk-osm-relation-6357767 330 40 402 78`.

## North side, west to east

| part, piece (x) | what is there | in the game |
|---|---|---|
| 1806193, 240 to 259 | the department store's west corner: pale stone, black box windows | the part's ivory |
| 1806193, 259 to 285 | its modern middle: dark anthracite piers, tall strips of glass | stretch, anthracite |
| 1806193, 285 to 322 | its old front: ivory stone, piers between large dark-framed windows, a black shop floor of show windows, flags | the part's ivory |
| side street, 322 to 333 | | |
| 6357767, 333 to 341 | dark red corner house, four floors and a red-tiled mansard with dormers, white frames; a dark grey shop floor, a fashion house's shop (a narrow door between two windows) that goes round the corner | the part's red; MODEHUSET |
| 6357767, 341 to 350 | white to pale grey render; pale smooth stone shop floor of three arches, the same shop, its door in the middle arch | stretch, pale grey; MODEHUSET's second front |
| 6357767, 350 to 358 | cream, tall windows; a clothes chain's dark front two floors high, red letters, a glass door at the west end | stretch, cream; BYENS TØJ |
| 6357767, 358 to 365 | charcoal grey render, four white-framed small-paned windows a floor; a black-framed glass front two floors high, a double door in the middle | stretch, charcoal; HERRE & DAME |
| 6357767, 365 to 383 | one house (same eaves, a bend in its wall at 372): grey-blue render, wide windows in pale surrounds; a cream stone shop floor, a furrier's name twice on the fascia | two stretches, grey-blue; PELS & SKIND, two fronts |
| 6357767, 383 to 394 | red-brown brick and sandstone, large round-arched windows; a pale stone shop floor, two clothes chains | stretch, red-brown brick; STORBY, RØD TRÅD |
| 6357767, 394 to 398 | the same house's corner to the cross street | stretch, the same brick, glass below |

Round 67 had 365 to 372 as a cream stone house with a bay, read off a slanting view from 40 Østergade. Square-on from 35
Østergade it is the west half of the grey-blue house.

## South side, west to east

| part, piece (x) | what is there | in the game |
|---|---|---|
| 36918351, 242 to 290 | the corner house of 1896: grey granite and sandstone, a bay, big shop windows | seen in round 62 |
| side street, 296 to 302 | | |
| 36918350, 298 to 305 | a plain pale house, three wide windows a floor; three large show windows of the shoe shop | stretch, white; SÅLEN |
| 36918350, 305 to 314 | white classical house of five windows, flower boxes and iron rails on the first floor; white shop floor: the shoe shop's door up two steps, a jeweller's door and window at the east end | stretch, white; SÅLEN, GULDSMEDEN |
| 36918350, 315 to 366 | a long modern front: pale beige stone panels, groups of tall windows; black polished stone shop floor under a green copper fascia: a fashion house (four bays, double door in the third from the west), then an electronics chain | the part's beige, glass below; SORT SILKE, STRØM |
| side street, 366 to 376 | | |
| 6357766, 376 to 383 | corner house: cream upper floors over a black shop front two floors high, fluted columns between large panes (clothes) | stretch, cream; LINJE |
| 6357766, 383 to 391 | white render, tall windows; a white shop floor, a cosmetics shop: glass doors between two windows | stretch, white; SÆBE & DUFT |
| 6357766, 391 to 400 | the tall house at the corner of the cross street: beige travertine panels; a clothes shop with a tall glass door near the corner and a glazed corner; a narrow house door at the west end | stretch, travertine beige; KJOLEN |

East of the cross street (x 420 to 555) nothing has been looked at: the helper's list of what stands there now is
in findings.md ("Østergade east of the cross street"): guessed fronts, no named shop.

## Shops (round 68)

Fifteen fronts under made-up names, each on its house's own wall piece (`onModel: true` in scripts/shops.mjs, place
'Østergade'). Doors where they were seen; not seen (shutters down, or out of the picture): PELS & SKIND, STRØM, LINJE.
Kinds: a jeweller, a cosmetics shop and an electronics shop are `gadgets` (shelves of small goods); shoes are `clothes`.
The shop fronts are one floor high; the real two-floor glass fronts (BYENS TØJ, HERRE & DAME, LINJE) are not built.

## Not done

- **Østergade east of the cross street, x 420 to 555, both sides.**
- The two side streets and the cross street's own fronts.
- No shop can be walked into: a shop front's door is a dark panel on the house's wall (the helper on ship 233 stopped
  at KAPPEN's, KYSTEN's and SMÅ MINDER's thresholds).
- The department store's fronts are colours only: its windows are the part's guessed ones. No shop on its shop floor.
- The red corner house's mansard; the pale house's three arches; the two-floor glass shop fronts.
- The electronics shop's real extent east of x 337 (in 2016 its shutters ran on past x 356).
- The camera goes inside the south corner house's wall at (378.5,63.2) (the helper on ship 230).
