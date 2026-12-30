# Gammeltorv, Nytorv, Nygade and Vimmelskaftet's west end

Strøget's middle: the two squares it crosses, and the street on to Badstuestræde (east of that it is done:
docs/places/vimmelskaftet.md). Daniel, 28 Dec 2026: "I think stroget also needs to be represented fairly, with
accurate shops"; 29 Dec: "continue with the areas to make them more nice ... work from maps".

## Looked at (round 85, 30 Dec 2026)

The aerial view of both squares; a visitor's photographs on Gammeltorv by the fountain (Aug 2016, two ways) and on
Nytorv (Jan 2020, two ways, a Christmas market); on Nygade a visitor's photograph of Sep 2025 and the street view at
3 Strøget (Apr 2025), each forward-left and forward-right; on Vimmelskaftet the street view at 45 Strøget (Apr 2025),
both ways. Looking only: nothing copied, no names, no lettering. The game before: r108/gn-game-*.jpg.

## What is there

- **Gammeltorv** (north-west of Strøget): grey granite setts all over. In its middle towards Strøget the **Caritas
  fountain**: a broad stepped stone base that people sit on, a stone basin, a pedestal with a wide dark bowl, a
  column with a group of figures, water falling from the bowl. Café tables under pale parasols on the far side.
  Round it: red-brick houses of five floors, a pale grey stone house with round arches, a white house with pilasters
  and a pediment on the Nygade side.
- **Nytorv** (south-east): setts and cobbles all over. On its south-west side the court house: pale, classical, a
  pediment over columns. In the paving between the squares the outline of the old town halls is marked in pale
  stone; a small kiosk stands there. Pale classical houses of four floors along the south-east side.
- **Nygade**: the walking street's grey granite slabs, round planters down its middle.
  North-west side from the squares: a red-brick house with a wrought-iron balcony over a noodle restaurant with a
  red sign and benches outside (Sep 2025); a pale grey stone-clad house of large windows with a menswear shop under
  dark awnings (Apr 2025). South-east side: a big red-brown brick house with pilasters over a pale stone shop floor,
  a chemist chain's shop in it (Sep 2025); a pale plain house with a souvenir chain's shop under a dark red awning
  (Apr 2025); a white house with dormers.
- **Vimmelskaftet's west end**: north side at 45 Strøget: a white rendered house with a two-floor shop front of a
  clothes chain, a salmon-coloured house, a grey gabled house. South side: a house clad in dark polished stone with
  a toy shop behind round signs (Apr 2025).

## What the game had

- Both squares bare: the pale concrete slabs of every pavement, benches, lamps, bicycle racks. **No fountain**: the
  register's point (monuments.json "Caritasspringvandet", (-229.8, 214.4)) was empty paving.
- Nygade and Vimmelskaftet in the same pale slabs; the houses in palette colours with guessed shop floors.
- The streets' middle lines from the pack's polygons (gtc-tools/streetmid.mjs): Nygade from (-200,217) to
  (-140,181); Vimmelskaftet from (-120,163) by (-90,152) and (-75,150) to (-10,155). They bend: houses were listed
  along these pieces, not along a chord (gtc-tools/streethouses.mjs).

## What ship 253 changes

- Both squares' own paving in setts; Nygade's and Vimmelskaftet's in granite slabs across the street
  (copenhagen/stroget.js `SETT_PLACES`, `STROGET`).
- The Caritas fountain as plain shapes at the register's point, solid, the city's walkers go round it
  (copenhagen/gammeltorv.js).
- Houses in the colours seen and shops under made-up names where they could be told (the lists are in
  docs/COPENHAGEN.md's section for round 85).

## Open

The court house's columns and pediment. The old town halls' outline in the paving, the kiosk between the squares.
The café tables on Gammeltorv. The planters down Nygade. Houses round the squares one by one. Nytorv's own cobbles
(drawn as the same setts as Gammeltorv). The figures on the fountain are plain shapes.
