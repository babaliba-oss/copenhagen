// Hot-dog stands (pølsevogne) in today's Copenhagen: two on Rådhuspladsen, Kongens Nytorv, Amagertorv on Strøget and by
// Torvehallerne. Each stands on open square ground or pavement, [x, z, yaw], the counter (the stand's -z side) turned to
// the square: 3 m of ground that is neither carriageway, cycle track, lawn nor house all round it, 2.4 m or more from the
// lines the walkers follow, clear of the mapped furniture and trees (tests/street-food.test.mjs). Drawn and solid as
// mapped furniture (mapped-furniture.js, kind 'hotdog-stand'); model: Daniel's giant hot-dog stand (CC BY Ariel Stull).
// Placed by hand against the city's first pavement polygons; the cycle tracks and the walkers' paths drawn since had
// left two of them on a cycle track (Rådhuspladsen, Kongens Nytorv: Daniel, 2026-12-23) and four of the five on a
// walkers' path. The second one on Rådhuspladsen now stands where Bent sells from it (game data: 'Pølsevogn, Rådhuspladsen');
// he stood 46 m from the nearest stand.
export const HOTDOG_STANDS=[[-389.6,453.5,.01],[-454.5,433.3,-2.09],[574.9,56.4,-.8],[95.5,145.2,-.22],[-395.9,-379.7,-.86]];
export const hotdogItems=()=>HOTDOG_STANDS.map(([x,z,yaw])=>({k:'hotdog-stand',x,z,yaw,src:'placed'}));
