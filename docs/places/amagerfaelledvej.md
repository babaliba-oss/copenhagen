# Amagerfælledvej's west side, numbers 41 to 45 (Bryggehusene)

What is there in reality, side by side with what the game has. Looked at on 27 Dec 2026 after the survey robot's
pictures #643 and #644 (ship194) of a pale hall with a 40 m blank wall along the pavement. Street views are for
looking only. Positions below are read off GeoDanmark's spring orthophoto (two pieces, 90 m square each, centres
(1105,1793) and (1105,1843), fetched by the ortho-photo workflow) and from the game's own pack.
Nothing is built yet: this page is the look before the build.

## Side by side

| | In reality | In the game |
|---|---|---|
| Along the street, from about z 1790 to 1866 | One long housing block of dark brown brick, six floors with the top one set back, windows and recessed balconies in every bay, shops and doors on the ground floor (street views at nos. 41 and 42, Apr 2026) | The city model of 2013: an old hall about 11 m high under one long red roof, its front rising to a point, shop windows at its north end and then 40 m of blank wall (kk-osm-relation-10877871, 1,476 vertices, bbox 1066..1139.5, 1767..1866.6); low red-roofed sheds behind it |
| The block as a whole | A block round a courtyard: the east wing along the street, a south wing along the cross street (outer edge about z 1866), a west wing (outer edge about x 1073.5, from z 1824 to 1866), the south-east corner cut at a slant and rounded. The courtyard is open to the north, where rows of stepped houses with roof terraces run north-west in an S-curve to about (1085,1822) | The hall and its sheds; the yard between them is paving |
| North of it, z 1748 to 1790 | A paved square with a ball court and a curved path, the street's pavement along it | Sheds and paving |
| West of it | More stepped houses of the same kind round a second yard, about (1060..1100,1760..1800) | kk-osm-relation-8865293, a white block under a green roof, 11.5 m |

## The outline, read off the orthophoto

Roofs, in the game's metres, to about a metre. The photograph is not taken from straight above here: the east
wing's street front shows as a strip 3 to 4 m wide east of its roof edge, so the walls' feet lie east of the roof
lines by up to that much, and by less on the lower parts.

- East wing: roof from x 1120.5 to 1128.5, from z 1790.5 to about 1838; a higher part with solar panels at its
  north end, (1119.5..1128, 1791..1799). The street front's foot at about x 1132.
- The slanted south-east corner: the roof's outer edge runs (1128.8,1838), (1124.5,1850), (1120.5,1862) and
  round to (1117,1866.5).
- South wing: outer edge z 1865.5 to 1866.5 from x 1073.5 to 1118; the courtyard's south edge at z 1852.5.
- West wing: outer edge x 1073.5 from z 1824.5 to 1866; the courtyard's west edge at x 1084.5.
- The courtyard: about (1084.5..1113, 1829..1852.5), with a garden north of it to z 1820.
- The stepped houses: a chain of roofs about 8 m square, each a few metres higher or lower than the next, from
  (1113,1800) south-west to (1085,1822).

The pack's footprints for the new houses do not fit this: osm-relation-10877871 is a strip from x 1082 to 1127
between z 1833 and 1861, osm-relation-8865293 and -12906042 are two of the stepped groups further west. The
outline has to come from the orthophoto.

## To build

1. Hide the hall and its sheds (the model's parts of kk-osm-relation-10877871; their footprints in the pack keep
   walkers and cars out, so those go too or are replaced).
2. The block as volumes of its own (model-parts.json): east wing, south wing, west wing as convex rings, six
   floors (about 19 m), dark brown brick, shops on the ground floor of the east wing, no balconies drawn outside
   the wall. The slanted corner as a fourth ring.
3. The ground: what lies under the hall today, and the pavement between the new front and the kerb. The hall's
   front stands at x 1137 to 1139, the new front at about 1132: 5 to 7 m of new pavement.
4. The stepped houses: boxes of three heights along the chain, or left for later.

## Open

- Where exactly the walls' feet are. A second orthophoto piece centred further east would show the street front
  from the other side of the lean; the city's kerb survey (city.pack kerbs) may give the pavement's edge.
- The number of floors of the south and west wings (seen only from above).
