// Streets set right from GeoDanmark's orthophoto, where the city's ground or its kerb rows do not agree with what
// lies there (docs/places/norreport.md, "The bus layover": "on the left there's a bike lane, the pedestrian way is too
// wide", Daniel, 25 Dec 2026). A street is surveyed in its own frame: s metres along it from `at`, t metres to its right.
//   track   a cycle track where the ground has carriageway: [s, t of its left edge, t of its right edge] across it at
//           each s. Only carriageway is turned (never an island, a pavement, a lawn); between the two s of `mouth`,
//           slab paving too.
//   road    paving that is carriageway: the paving's true edge [s, t] in rising s, the wrongly paved ground on its left
//           (the -t side), `reach` metres out. Only slab paving is turned; with `raised`, the raised pavement too; with
//           `track`, cycle track too (a track drawn out past its kerb).
//   paved   carriageway that is paving: convex rings of [s, t]. Only asphalt is turned, to slab paving (an island the
//           city's ground draws too narrow); with `stone`, setts too (a sett street's polygon lying over a pavement's corner)
//   square  cycle track or asphalt that is a square's own floor, and the paint on it: convex rings of [s, t], turned to
//           slab paving (a way across a square that the city's ground draws as a cycle track with lines along it:
//           Højbro Plads); with `stone`, setts too. The kerbs along it go when kerb-edges.mjs is run again: the ground no longer changes level.
//   noKerb  kerb points that are not laid: [s, t] of each, the row's own point nearest it (within SNAP, or the run fails)
//   kerbs   rows laid instead. A point within SNAP of a row's own point is that point, to the centimetre: rows are one
//           run by shared ends (street-furniture.js keepLongKerbs). Dropped points go first, so a new row may use one.
//   marks   bicycles painted on the track: [s, t] of each, read by those riding toward +s along the track
//   plaza   slab paving that is a square's own stone: convex `rings` of [s, t] and its `colour`. Only slab paving is
//           turned, its height kept. With `lay` (a cell's size in metres), ground with nothing drawn inside the rings
//           is laid as slab paving in that colour at height `under` (a square the map leaves a hole in).
//
//   node scripts/street-survey.mjs [copenhagen] [--write]
//
// --write repaints the ground tiles (public/cities/<city>/surfaces) and writes street-survey.json {noKerb, kerbs, marks},
// which main.js lays over the city's kerb rows and cycle-marks.json. A second run paints nothing. Run scripts/bike-lines.py
// afterwards: the riders take the drawn track.
import fs from 'node:fs';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {paintConvex,groundReader,TILE} from './ground-paint.mjs';

export const SNAP=.35;
export const TRACK=[.05195,.578,.479,.376],ROAD=[.0701,.283,.337,.314],SLABS=[.044,.051],RAISED=[.084,.086],PAVING=[.05,.7379,.7157,.6376],PAINT_Y=.095; // a class of ground is a height and a colour (kk-surfaces.py; station-structures.mjs PLAZA.track, PAVED)
export const STREETS=[{
 name:'Nørre Voldgade by the bus layover',at:[-381,-246],along:[.541,-.841],
 // the cycle track in front of the bays, pale with white bicycles on the photograph, between the track that ends behind
 // the pavement to the south-west and the kerbed track before Frederiksborggade's crossing
 // (its street side read off the photograph every few metres, 2.7 m wide; where it comes out from behind the pavement
 // the whole pale wedge is track, from the pavement's kerb line to the layover's corner)
 track:[[-14.76,2.37,4.62],[-14.27,2.08,4.42],[-13.6,1.68,4.9],[-13.38,1.55,4.75],[-13.26,.07,4.62],[-12,-.3,3.6],[-10,-1.1,2.5],[-8,-1.6,1.7],[-6,-1.85,1.2],[-4,-2.2,.9],[-1.5,-2.25,.45],[9,-2.35,.35],[16,-2.3,.4],[22.3,-2.05,.65],[29,-1.8,.9],[33,-1.6,1.05],[35,-1.3,1.3],[38,-1,1.55],[41,-.8,1.6],[42.6,-.8,1.6]],
 mouth:[-14.76,-12], // the track's way out from behind the pavement: the register has paving across it there, and a kerb
 marks:[[-4,-.1],[3,-.9],[9,-1],[16,-.95],[22.3,-.75],[29,-.45]], // the six on the photograph, 6.5 m apart
 // the island between the roadway and the bus lane: 2.2 m wide on the photograph, a left-turn lane with arrows beside it.
 // The register's kerb row ran through that lane and the ground was paved out to it (4.3 m at the island's nose)
 road:{edge:[[-42.6,-7.3],[-41.6,-7.35],[-39.9,-7.2],[-25.4,-6.5],[-18,-6.15],[-16,-6.35],[-14,-6.75],[-11.86,-7.16],[-8.64,-8.13],[-4.36,-8.7]],reach:3.4},
 noKerb:[[-41.4,-7.6],[-41,-9.2],[-40.7,-9.5],[-40.2,-9.5],[-13.1,-7.7], // the row through the turn lane
  [-13.3,.1], // the corner whose row went on across the track's mouth
  [42.3,-.8],[64.3,2.1]], // the kerbed track's two ends: no stones across a track
 kerbs:[
  [[-11.86,-7.16],[-14,-6.75],[-16,-6.35],[-18,-6.15],[-25.4,-6.5],[-39.9,-7.2],[-41.6,-7.35],[-42.2,-7],[-42.5,-6.3],[-42.5,-5.7],[-42.16,-5.16]], // the island's true side and its nose
  [[-13.47,-.33],[-13.26,.07],[-13.38,1.55],[-14.76,2.37]], // the pavement's end beside the track
  [[-14.27,4.42],[-13.6,4.9],[-13.86,11.22]], // the layover's west kerb, from the track's other side
  [[42.3,-.8],[64.9,.9]]], // the kerbed track's street side
},{
 // "street looks bad there" (Daniel at the junction of Nørre Voldgade and Nørregade, 26 Dec 2026): the square's corner at Nørregade's mouth. The
 // city's ground has a tongue of paving there, 5 m out into the junction and back along Nørregade to a point, with a notch of asphalt beside it;
 // the kerb followed it and a signal post stood in the notch. On the photograph the kerb runs straight from the stop of Nørregade's lanes to the
 // square's north-west edge (a thin line 0.3 m east of the lanes' white edge line, an arc at its north end), and what lies west of it is the
 // junction: people cross there. The frame runs north along that kerb from the stop line's end.
 name:'Nørregade\'s mouth at Nørreport',at:[-327.6,-309.5],along:[.0848,-.9964],
 road:{edge:[[-1.6,0],[11.8,0]],reach:6,raised:true}, // raised: the band of pavement along the square's side too (8.5 cm in the tiles), or half a metre of it stays as a hook at the corner
},{
 // "random curbs again, the bike path is closed by curbs" (Daniel on Nørre Voldgade by the station, 26 Dec 2026). The cycle track along the
 // square runs under the overhang of the station's big roof there, so the city's ground, drawn from the air, stops it at the roof's edge: a
 // metre of track beside the kerb for 20 m, then none for 8 m (paving out to the carriageway), and the kerbs of the two closed over it in a
 // point with a bar of stones left alone in the asphalt. From the street (Street View, May 2026) the track runs through between two kerbs,
 // as wide as before and after. The frame runs north-east along the carriageway's kerb from where that kerb turns 12 degrees toward the
 // square. The street side is the kerb the city has south-west of the turn and the line on the photograph north-east of it (it is the
 // kerb row's own line 10 m on); the square's side runs from the track's own edge where the roof begins (3.4 m) to the kerb the photograph
 // shows where the roof ends (the row further on, drawn back to the turn).
 name:'Nørre Voldgade under the station roof',at:[-216.13,-438.8],along:[.685,-.728],
 track:[[-23.5,0,3.38],[0,0,2.15],[3.46,.76,2.88],[11.03,2.2,4.48],[12.5,2.47,4.79]],
 mouth:[-23.5,12.5], // paved over in the city's ground all the way
 road:{edge:[[0,0],[3.46,.76],[11.03,2.2]],reach:1.6,track:true}, // the paving's corner that reaches past the kerb's true line (0.8 m of it where the bar of stones stood), and the tip of the track further on, drawn a metre out into the carriageway
},{
 // The pavement's corner before the Botanical Garden's gate (Gothersgade and Øster Voldgade; Daniel's second picture of 26 Dec 2026, the
 // kerb turning out into the junction by the crossing). The city's ground has a tongue of paving there, 2.2 m wide and 2.5 m out into
 // the junction, with crumbs of paving at its root. From the street the corner is one round kerb (Street View, May 2026), and on the
 // photograph the pavement's edge runs straight on from Gothersgade's kerb to Øster Voldgade's. The frame runs west along that edge.
 name:'The corner before the Botanical Garden\'s gate',at:[-157.6,-523.4],along:[-.974,.229],
 road:{edge:[[0,0],[3.5,0]],reach:4.2},
},{
 // The nose of the paved island between Nørre Voldgade's carriageway and the cycle track along Ørstedsparken, where the parking lane
 // begins (the robot's helper, 26 Dec 2026, picture run188-011: "the paving's near end is a torn, stepped edge about 6 m across", the
 // island's kerb hooked round one corner, the track's kerb stopping in a separate piece, 3 m of the edge with no kerb). On the
 // photograph the island ends in a clean nose before the first parked car. The torn metre and a half is carriageway; the nose is cut
 // straight across the island between its two kerbs (the photograph's nose is tapered and hatched: not drawn). The frame runs east
 // along the cut from the track's kerb to the carriageway's.
 name:'The island\'s nose on Nørre Voldgade by Ørstedsparken',at:[-450.6,-172.6],along:[.970,.243],
 road:{edge:[[0,0],[5.77,0]],reach:4},
 kerbs:[[[0,0],[5.77,0]]], // the nose's own kerb: no car lane lies square to it, so the ground's rule (a street's edge) lays none there
},{
 // "kerb is not continuous in norreport" (Daniel, 26 Dec 2026), and the island in Frederiksborggade with the metro's stairs, between the two zebras: its
 // sides had no kerb at all (gtc-out/r57/before/v5). The frame is the metro's own (station-structures.mjs `metro`: s from the
 // hall's middle, t to the south-west). The city's ground has the island 3 m wide, t -0.8 to +2.2; the stair is 4 m wide and
 // the lift's box reaches t -1.8, so both stood out over the roadway on the north-east side. On the photograph and in the
 // street views (Oct 2018 from Frederiksborggade's side, May 2026 from the south-east) the island past the stairs is setts
 // as wide as the structures and a little more, with a low granite kerb down both sides and round its nose, level with the
 // road at the two zebras. The city's own paint says the same: the north-east zebra's first stripe begins at t -2.9, two
 // metres short of the ground's island (stripes.mjs over the tile: paint from -2.9 to -3.35, asphalt from -0.5 to -2.9), and
 // the dark roof beside the lift on the photograph reaches t -2.9. The north-east side is set out to t -2.75 from the
 // stairs' mouth to the nose and given its kerb (no car lane runs there, only buses at t -5 to -6, so the ground's rule
 // lays none); the south-west side is the ground's own (paving to t +2.55, the first stripe there at +3.55).
 name:'The metro\'s island in Frederiksborggade, from the stairs to its nose',at:[-310.2,-430.6],along:[.823,.57],
 paved:[[[31,-2.75],[48.2,-2.75],[48.9,-2.4],[49.4,-1.7],[49.4,-.6],[31,-.6]]],
 kerbs:[[[31,-2.05],[31,-2.75],[48.2,-2.75],[48.9,-2.4],[49.4,-1.7]]], // from the stair's parapet out to the edge, along it, and round to the nose's own kerb
},{
 // The pavement's corner where Linnésgade meets Frederiksborggade, by Torvehallerne (seen in the check pictures of the
 // corner, 26 Dec 2026: a wedge of setts torn into the pavement and a bar of stones across the pavement along its edge).
 // The sett street's polygon lies over the pavement's corner in a triangle 3.4 m along the kerb and 2.8 m deep; the kerb
 // row followed it in. A street view of Linnésgade (Jul 2018) has the pavement's edge straight. The triangle is paving.
 name:'Linnésgade\'s pavement corner at Frederiksborggade',at:[-395.2,-356],along:[.351,-.936],stone:true,
 paved:[[[-.4,0],[3.8,0],[3.1,3.3],[2.4,3.3]]],
},{
 // Refshalevej at number 14, by Christiania (one of six bare paving edges looked at from above, 26 Dec 2026). The
 // pavement's edge jogs 3.5 m here, and at the jog a notch of asphalt 3 m wide and 2.5 m deep was cut into the paving
 // behind a spike of paving, kerbed on one side only. In a street view (Apr 2026) a gravel drive to Christiania's
 // houses leaves the road here; the game has no drive there and the notch led nowhere. It is paving: the edge steps
 // square and the kerb goes round the step. Frame: s east, t south.
 name:'Refshalevej at number 14: the notch in the pavement',at:[2005,343],along:[1,0],
 paved:[[[-2,-1.4],[2.2,-1.4],[2.2,1.8],[1,1.8]]],
},{
 // The junction at Stormbroen (the robot helper's picture of 26 Dec 2026 at (-27,496): a kerb 4.6 m out into the junction
 // from the pavement's corner). The cycle track along the pavement ends in a pad of track 6 m square, set on its corner,
 // lying out in the junction beyond the pavement's tip; the ground has it 2 cm under the asphalt, so its outline showed
 // as a thin square on the road and the kerb followed its north-west edge. In a visitor's panorama of Sep 2019 the
 // junction is plain asphalt with zebra crossings. East of the pavement's line the pad is carriageway. Frame: s south,
 // t west; the edge runs down the pavement's line and then off along the track's end.
 name:'Stormbroen\'s junction: the cycle track\'s end pad',at:[-31.9,496.4],along:[0,1],
 road:{edge:[[0,0],[3.2,0],[7.4,-2.3]],reach:7,track:true},
},{
 // Vesterbrogade at number 42 (the robot helper's picture of 27 Dec 2026 at (-1270,853), checked by it in a street view of
 // May 2026): the cycle track from the south ends in a point at a zebra crossing and the track goes on 2.5 m to the east
 // of it; between the two lay a sliver of carriageway, and kerb row 19215 (5.4 m) went round it, out in the roadway and
 // across the track's approach. The sliver is cycle track. Frame: s south, t west.
 name:'Vesterbrogade at number 42: the gap between two cycle tracks',at:[-1269.2,856.8],along:[0,1],
 track:[[-1.6,-1.6,1.6],[1.6,-1.6,1.6]],
},{
 // Banegårdspladsen, the paved island before the main station (kerb rows 13552 and 20232 side by side at its north
 // tip, (-677,695); a top view of 27 Dec 2026): a strip of cycle track 1.5 m wide and 4 m long lay along the island's
 // north-east edge and 2 m on past its tip, with a kerb round it: a kerbed box in the junction. In a street view
 // (Sep 2024) the cyclists' crossing there is blue paint on the asphalt, passing the island, with no kerb. The strip
 // is carriageway. Frame: s south, t west; the edge runs down the strip's west side and then along the island's edge.
 name:'Banegårdspladsen: a strip of cycle track at the island\'s tip',at:[-677.3,693.2],along:[0,1],
 road:{edge:[[0,0],[2.8,0],[4.1,-1.16]],reach:1.9,track:true},
},{
 // Nørrebrogade at number 9, the mouth of the sett side street (the robot helper, 27 Dec 2026: kerb rows 7178 and 19793, a
 // kerbed triangle 3 m across in the mouth): a remnant of the street's cycle track, 2.5 by 3 m, lay inside the setts where
 // the track is broken for the side street, with a kerb round it. It is carriageway like the rest of the gap; asphalt
 // against driven setts takes no kerb. Frame: s east, t south; the edge is the remnant's south side.
 name:'Nørrebrogade at number 9: a remnant of cycle track in the sett street\'s mouth',at:[-937.3,-868.4],along:[1,0],
 road:{edge:[[0,3.2],[3.4,3.2]],reach:3.2,track:true},
},{
 // Ved Vesterport, the corner of the sett side street (the robot helper's picture 252 of ship195 and its reading of the
 // files): kerb row 15401 began with a hook of 1.6 m and 1 m round one slab of paving, half a metre across, lying
 // between the setts and the cycle track. The slab is carriageway. Frame: s south, t west.
 name:'Ved Vesterport: one slab between the setts and the cycle track',at:[-909.3,541.6],along:[0,1],
 road:{edge:[[0,0],[.9,0]],reach:.6},
},{
 // Ingerslevsgade at Krusågade, east of the side street's mouth (the robot helper's picture 124 of ship195; street view at
 // Ingerslevsgade 108, Sep 2024: the cycle track runs along the pavement and is broken for the side street). The
 // track's first 5 m stood back half a metre from the kerb's line (the city's own surveyed kerb, pack row 2922 from
 // (-1221.0,1665.6) straight on east; the game's row 2923 through (-1214.6,1664.5) and (-1218.6,1665.3)) with a blob of
 // track up to 0.9 m beyond it at (-1219.5,1666) (row 19150, seven points in 6 m). Up to the line it is track, beyond it
 // carriageway. Frame: s west along the line, t north.
 // Not touched: the bulge west of the mouth with its stepped east end. It is real: the city's surveyed kerb (pack rows
 // 13545 and 2756) goes round it, out to 0.9 m between x -1234.3 and -1228.5. An entry that cut it straight was taken
 // out again: scripts/kerb-pads.mjs, which reads the surveyed rows, laid half a square metre of it back on every run.
 name:'Ingerslevsgade at Krusågade: the track\'s start east of the mouth',at:[-1218.6,1665.3],along:[-.9864,.1643],
 track:[[0,0,1.9],[4.5,0,1.9]], // the track's own width from the line: what is carriageway in it is track
 road:{edge:[[-.5,0],[2.6,0]],reach:1.2,track:true},
},{
 // "weird curb that should not exist there" (Daniel on the pedestrian Frederiksborggade, 27 Dec 2026). The city's ground runs Rosenborggade's
 // carriageway out across the pedestrian street, a turning head and a stub beyond it, to the fronts on the far side: a band of asphalt with a
 // kerb down both sides across the walk between Nørreport and Kultorvet. In the street (photo sphere of Nov 2023 at the mouth, street view of
 // Sep 2024 from Rosenborggade) the pedestrian street's stone runs through from wall to wall with no kerb, and Rosenborggade's asphalt stops at
 // the line of the pedestrian street's north-east fronts. The frame runs south-east along the pedestrian street from its mouth at Nørre
 // Voldgade (the metro's stair in scripts/station-structures.mjs is read in the same frame); its north-east fronts are 6.2 m to the left at
 // the west corner of the mouth (57.4 m along) and 8.6 m at the east corner (70.5 m along), which stands back.
 name:'Rosenborggade\'s mouth in the pedestrian Frederiksborggade',at:[-218,-368],along:[.778,.628],
 paved:[[[56,-8],[72,-8.7],[72,9.8],[56,9.8]]], // from the east corner's line, which stands back: a nib of asphalt 1 m by 2 m beside the west corner stayed with the
 // line drawn from corner to corner, and the kerb went round it in a hook (seen)
},{
 // Rådhuspladsen's floor (docs/places/raadhuspladsen.md): grey granite slabs with pale zigzag stripes (street view, June 2017; photo
 // sphere, Oct 2026). The city's ground had it as pale slab paving, and nothing at all before the City Hall, where the map leaves a hole
 // between two footways (grey patches in the game). The ring: the square between the two cycle tracks, the metro's corner and the City
 // Hall's front, read off the game's own ground; s east, t south (the game's metres). The stripes are drawn by the game
 // (src/copenhagen/raadhuspladsen.js), on this ring.
 // "the overflowing road again" (Daniel, 28 Dec 2026): a two-lane asphalt road with kerbs, edge lines and a dashed middle
 // line across the north end of Højbro Plads, from the east carriageway to Læderstræde's mouth (the helper on ship 226).
 // The city's ground has a cycle track there, its registers kerbs and lines along it. Street view at 5 and 11 Højbro
 // Plads, Oct 2024: granite setts all over, flush, bollards; no asphalt, no kerb, no painted line. The game's square is
 // slab paving, so the way is too, level with it (setts would be carriageway to kerb-edges.mjs, kerbed both sides: tried). s east, t south.
 name:'Højbro Plads: the way across to Læderstræde',at:[0,0],along:[1,0],stone:true,
 square:[[[242.1,138],[242.9,140.8],[238.3,142],[239.3,139.8],[240.5,138.5]], // the mouth's flare of setts at the east carriageway: left alone it stood as a kerbed notch 4 m into the square
  [[222.49,154.98],[223.74,153.38],[225.18,151.83],[236.35,141.18],[240.24,138.01],[240.73,137.71],[241.52,138.25],[242.87,140.64],[243.39,142.67],[228.7,158.97],[226.54,160.84],[225.88,160.94],[222.6,157.65],[222.56,157.55]]], // the track's own outline in the ground, 20 cm out
},{
 name:'Rådhuspladsen: the square\'s floor',at:[0,0],along:[1,0],
 plaza:{colour:[.5,.495,.48],lay:1.5,under:.0442,rings:[[[-497,441],[-492,433],[-444,403],[-438,402],[-402,438],[-385,456],[-384.5,459],[-430.5,511.5],[-444,508]]]},
}];

const frame=st=>{const l=Math.hypot(...st.along),ux=st.along[0]/l,uz=st.along[1]/l;return {ux,uz,nx:-uz,nz:ux};};
export const toXZ=(st,s,t)=>{const f=frame(st);return [st.at[0]+f.ux*s+f.nx*t,st.at[1]+f.uz*s+f.nz*t];};
const area2=p=>{let a=0;for(let i=0;i<p.length;i++){const q=p[(i+1)%p.length];a+=p[i][0]*q[1]-q[0]*p[i][1];}return a;};
const convex=p=>{let sign=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],c=p[(i+2)%p.length],x=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);if(Math.abs(x)<1e-9)continue;if(sign&&Math.sign(x)!==sign)return false;sign=Math.sign(x);}return true;};
// the right-hand normal at each point of a line (the mean of its two pieces' at a bend)
const normals=pts=>pts.map((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [-(b[1]-a[1])/l,(b[0]-a[0])/l];});
// The track as quads that share their ends (a trapezoid between two cuts across it): [[x,z] x 4, ...]
export function trackQuads(st){
 const out=[],T=st.track||[];for(let i=0;i+1<T.length;i++){const [s0,a0,b0]=T[i],[s1,a1,b1]=T[i+1];if(!(s1>s0&&b0>a0&&b1>a1))throw new Error(`${st.name}: the track's cut ${i} is out of order`);out.push([toXZ(st,s0,a0),toXZ(st,s1,a1),toXZ(st,s1,b1),toXZ(st,s0,b0)]);}
 return out;
}
// The wrongly paved ground beside the paving's true edge, as quads that share their ends
export function roadQuads(st){
 if(!st.road)return [];const pts=st.road.edge.map(([s,t])=>toXZ(st,s,t)),n=normals(pts),far=pts.map((p,i)=>[p[0]-n[i][0]*st.road.reach,p[1]-n[i][1]*st.road.reach]),out=[];
 for(let i=0;i+1<pts.length;i++){const q=[pts[i],pts[i+1],far[i+1],far[i]];if(!convex(q))throw new Error(`${st.name}: the road's piece ${i} is not convex`);out.push(q);}
 return out;
}
// The carriageway that is paving, as rings in the world
export function pavedRings(st){
 return (st.paved||[]).map((ring,i)=>{const q=ring.map(([s,t])=>toXZ(st,s,t));if(q.length<3||!convex(q))throw new Error(`${st.name}: the paved ring ${i} is not convex`);return q;});
}
// A square's floor where the ground has a cycle track or asphalt, as rings in the world
export function squareRings(st){
 return (st.square||[]).map((ring,i)=>{const q=ring.map(([s,t])=>toXZ(st,s,t));if(q.length<3||!convex(q))throw new Error(`${st.name}: the square's ring ${i} is not convex`);return q;});
}
// a bicycle painted at [s, t]: [x, z, yaw of a rider toward +s along the track's middle there]; it has to lie on the track
export function onTrack(st,s,t){
 const l=st.track;for(let i=0;i+1<l.length;i++){if(s<l[i][0]||s>l[i+1][0])continue;const k=(s-l[i][0])/(l[i+1][0]-l[i][0]),lo=l[i][1]+(l[i+1][1]-l[i][1])*k,hi=l[i][2]+(l[i+1][2]-l[i][2])*k;if(t<lo+.6||t>hi-.6)break;
  const a=toXZ(st,l[i][0],(l[i][1]+l[i][2])/2),b=toXZ(st,l[i+1][0],(l[i+1][1]+l[i+1][2])/2),[x,z]=toXZ(st,s,t);return [x,z,Math.atan2(-(b[0]-a[0]),-(b[1]-a[1]))];}
 throw new Error(`${st.name}: no track under the bicycle at s ${s}, t ${t}`);
}
// A square's own stone, as rings in the world
export function plazaRings(st){
 return (st.plaza?.rings||[]).map((ring,i)=>{const q=ring.map(([s,t])=>toXZ(st,s,t));if(q.length<3||!convex(q))throw new Error(`${st.name}: the plaza's ring ${i} is not convex`);return q;});
}
const inRing=(ring,x,z)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xa,za]=ring[i],[xb,zb]=ring[j];if((za>z)!==(zb>z)&&x<(xb-xa)*(z-za)/(zb-za)+xa)c=!c;}return c;};
// The street's ground painted onto the tiles. get/set: key => tile (Float32Array). -> {track, road, paved} m2 turned (a square: also {plaza, laid})
export function paintStreet(st,get,set,keys){
 const done={track:0,road:0,paved:0,...(st.square?{square:0}:{}),...(st.plaza?{plaza:0,laid:0}:{})},isRoad=(y,r)=>y>=.0675&&y<=.0755&&!(y>.0705&&y<.0712)&&r<.35,isSlab=y=>y>=SLABS[0]&&y<=SLABS[1],isTrack=y=>Math.abs(y-TRACK[0])<.0006,isStone=(y,r)=>y>=.0675&&y<=.0705&&r>.38&&r<.43; // setts: 6.8 cm, grey-brown (kk-surfaces.py)
 for(const k of keys){let a=get(k);if(!a)continue;let changed=false;
  const run=(shape,pick,what)=>{const r=paintConvex(a,shape,pick);if(r.painted){a=r.array;changed=true;done[what]+=r.m2;}};
  for(const q of roadQuads(st))run(q,(t,i)=>isSlab(t[i+1])||st.road.raised&&t[i+1]>=RAISED[0]&&t[i+1]<=RAISED[1]||st.road.track&&isTrack(t[i+1])?ROAD:null,'road'); // first: what the track crosses is carriageway by then
  for(const q of squareRings(st))run(q,(t,i)=>isTrack(t[i+1])||isRoad(t[i+1],t[i+3])||st.stone&&isStone(t[i+1],t[i+3])||Math.abs(t[i+1]-PAINT_Y)<1e-3?PAVING:null,'square'); // the paint on it too; with `stone`, setts
  for(const q of pavedRings(st))run(q,(t,i)=>isRoad(t[i+1],t[i+3])||st.stone&&isStone(t[i+1],t[i+3])?PAVING:null,'paved');
  trackQuads(st).forEach((q,j)=>{const mouth=st.mouth&&st.track[j][0]>=st.mouth[0]-1e-9&&st.track[j+1][0]<=st.mouth[1]+1e-9;run(q,(t,i)=>isRoad(t[i+1],t[i+3])||mouth&&isSlab(t[i+1])?TRACK:null,'track');});
  if(st.plaza){const c=st.plaza.colour,same=(t,i)=>Math.abs(t[i+3]-c[0])<.004&&Math.abs(t[i+4]-c[1])<.004&&Math.abs(t[i+5]-c[2])<.004;for(const q of plazaRings(st))run(q,(t,i)=>isSlab(t[i+1])&&!same(t,i)?[t[i+1],...c]:null,'plaza');}
  if(changed)set(k,a);}
 // a square's bare ground: new slab paving, two triangles a cell, into the tile the cell's middle lies in (after the turning: the reader sees the tiles as they are now)
 if(st.plaza?.lay){const C=st.plaza.lay,c=st.plaza.colour,y=st.plaza.under,at=groundReader(get).at,add=new Map();
  for(const ring of plazaRings(st)){const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);for(let x=Math.floor(Math.min(...xs)/C)*C;x<Math.max(...xs);x+=C)for(let z=Math.floor(Math.min(...zs)/C)*C;z<Math.max(...zs);z+=C){const cx=x+C/2,cz=z+C/2;let bare=false;for(const fx of [.1,.5,.9])for(const fz of [.1,.5,.9]){const px=x+C*fx,pz=z+C*fz;if(inRing(ring,px,pz)&&!at(px,pz))bare=true;} /* any of nine points: a cell half over the old paving's edge is laid too (it lies just under the slabs), or a sliver of bare ground shows along that edge */if(!bare)continue;const k=Math.floor(cx/TILE)+'_'+Math.floor(cz/TILE);if(!keys.includes(k))continue;(add.get(k)||add.set(k,[]).get(k)).push([x,z]);}}
  for(const [k,cells] of add){const a=get(k);if(!a)continue;const out=new Float32Array(a.length+cells.length*36);out.set(a);let o=a.length;const put=(x,z)=>{out[o++]=x;out[o++]=y;out[o++]=z;out[o++]=c[0];out[o++]=c[1];out[o++]=c[2];},e=C*.02;
   for(const [x,z] of cells){const x0=x-e,z0=z-e,x1=x+C+e,z1=z+C+e;put(x0,z0);put(x1,z1);put(x1,z0);put(x0,z0);put(x0,z1);put(x1,z1);done.laid+=C*C;}set(k,out);}}
 return done;
}
const round2=v=>Math.round(v*100)/100;
// What the game lays over the kerb rows and the painted bicycles. rows: the city's kerb rows as lists of [x,z].
export function streetFile(streets,rows){
 const out={note:'Streets set right from the orthophoto (scripts/street-survey.mjs): kerb points not laid, rows laid instead (packed like the city pack\'s), bicycles painted on the track [x, z, yaw]',source:'Read off the photograph: contains data from Klimadatastyrelsen, GeoDanmark Ortofoto (forår), December 2026 (datafordeler.dk)',noKerb:[],kerbs:[],marks:[]};
 const nearest=(x,z)=>{let best=null,bd=SNAP;for(const row of rows)for(const p of row){const d=Math.hypot(p[0]-x,p[1]-z);if(d<bd){bd=d;best=p;}}return best;};
 for(const st of streets){
  for(const [s,t] of st.noKerb||[]){const [x,z]=toXZ(st,s,t),p=nearest(x,z);if(!p)throw new Error(`${st.name}: no kerb point within ${SNAP} m of s ${s}, t ${t}`);out.noKerb.push([round2(p[0]),round2(p[1])]);}
  for(const row of st.kerbs||[]){const pts=row.map(([s,t])=>{const [x,z]=toXZ(st,s,t),p=nearest(x,z);return p?[round2(p[0]),round2(p[1])]:[round2(x),round2(z)];});const packed=[];let px=0,pz=0;for(const p of pts){const cx=Math.round(p[0]*100),cz=Math.round(p[1]*100);packed.push(cx-px,cz-pz);px=cx;pz=cz;}out.kerbs.push(packed);}
  for(const [s,t] of st.marks||[]){const [x,z,yaw]=onTrack(st,s,t);out.marks.push([round2(x),round2(z),round2(yaw)]);}}
 return out;
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2).filter(a=>!a.startsWith('--')),city=args[0]||'copenhagen',WRITE=process.argv.includes('--write'),root=`public/cities/${city}`,dir=`${root}/surfaces`;
 const gz=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
 const {expandCity}=await import('../src/city-pack.js'),{unpackRow}=await import('../src/kerb-join.js'),data=expandCity(JSON.parse(gz(`${root}/city.pack`))),rows=(data.kerbs||[]).map(unpackRow);
 const cache=new Map(),dirty=new Set(),load=k=>{if(!cache.has(k)){const f=`${dir}/${k}.bin.pack`;let a=null;if(fs.existsSync(f)){const b=gz(f);a=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}cache.set(k,a);}return cache.get(k);},store=(k,a)=>{cache.set(k,a);dirty.add(k);};
 for(const st of STREETS){const pts=[...trackQuads(st),...roadQuads(st),...pavedRings(st),...squareRings(st),...plazaRings(st)].flat(),keys=new Set();for(const [x,z] of pts)for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)keys.add((Math.floor(x/TILE)+dx)+'_'+(Math.floor(z/TILE)+dz)); // a tile's triangles reach out of it
  const r=paintStreet(st,load,store,[...keys].sort());console.log(`${st.name}: ${r.track.toFixed(1)} m2 of carriageway ${WRITE?'turned':'to turn'} to cycle track, ${r.road.toFixed(1)} m2 of paving to carriageway${r.paved?`, ${r.paved.toFixed(1)} m2 of carriageway to paving`:''}${r.square?`, ${r.square.toFixed(1)} m2 of cycle track, asphalt and paint to the square's paving`:''}${st.plaza?`, ${r.plaza.toFixed(0)} m2 of slab paving to the square's stone, ${r.laid.toFixed(0)} m2 laid where nothing was drawn`:''}`);}
 const file=streetFile(STREETS,rows);console.log(`${file.noKerb.length} kerb points not laid, ${file.kerbs.length} rows laid (${file.kerbs.reduce((s,r)=>s+r.length/2,0)} points), ${file.marks.length} bicycles painted`);
 if(WRITE){fs.writeFileSync(`${root}/street-survey.json`,JSON.stringify(file));for(const k of dirty){const a=cache.get(k);fs.writeFileSync(`${dir}/${k}.bin.pack`,zlib.gzipSync(Buffer.from(a.buffer,a.byteOffset,a.byteLength),{level:9}));}console.log('written',`${root}/street-survey.json`,fs.statSync(`${root}/street-survey.json`).size,'bytes;',dirty.size,'ground tiles:',[...dirty].join(' '));}
}
